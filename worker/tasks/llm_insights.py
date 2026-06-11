import os
import json
import logging
from celery import shared_task
from sqlalchemy import text
from db import get_db_session

logger = logging.getLogger(__name__)

PROMPT_TEMPLATE = """You advise the owner of a small/medium online store. Based on this JSON data from their '{module_key}' analytics module, write EXACTLY 3 insight bullets that are genuinely useful to act on.

Return ONLY a JSON array of 3 objects, in THIS order and with THESE "type" values:
  1. {{"type": "win",         "en": "...", "ar": "..."}}  -> the single biggest positive: a record, peak, total, or overall growth.
  2. {{"type": "opportunity", "en": "...", "ar": "..."}}  -> a forward-looking action to GROW that builds on a strength or pattern.
  3. {{"type": "watch",       "en": "...", "ar": "..."}}  -> the one risk or anomaly to monitor (a dip, volatility, slowdown).

CRITICAL RULES:
- Each "en" <= 24 words: plain, concrete, no jargon; reference a real number.
- "ar" = natural Modern Standard Arabic of the same point.
- No markdown, no extra keys, no commentary.

DATA:
{data_json}
"""

def generate_with_gemini(prompt: str) -> list[dict]:
    import urllib.request
    import urllib.error
    api_key = os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        logger.info("No GOOGLE_API_KEY found, returning placeholder insights.")
        return []
    
    body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.5, "responseMimeType": "application/json"},
    }
    # Use the configured model first, then fall back across known-good flash
    # models. gemini-1.5-flash was retired and now returns 404, so the old
    # hardcoded 1.5 URL meant this task ALWAYS failed silently and no live AI
    # insights were ever written. Read GEMINI_MODEL and keep working fallbacks.
    configured = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
    models: list[str] = []
    for m in (configured, "gemini-2.5-flash", "gemini-flash-latest", "gemini-2.0-flash"):
        if m and m not in models:
            models.append(m)

    last_err = None
    for model in models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        req = urllib.request.Request(
            url, data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json"}, method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                text_resp = data["candidates"][0]["content"]["parts"][0]["text"]
                text_resp = text_resp.strip().strip("`")
                if text_resp.lower().startswith("json"):
                    text_resp = text_resp[4:].strip()
                return json.loads(text_resp)
        except urllib.error.HTTPError as e:
            last_err = f"HTTP {e.code} on {model}"
            # 404 (retired model) / 400 (bad model name) → try the next candidate.
            if e.code in (404, 400):
                continue
            # Auth / rate-limit errors won't be fixed by switching models.
            break
        except Exception as e:
            last_err = f"{type(e).__name__} on {model}: {e}"
            break
    logger.info(f"Gemini generation skipped: {last_err}")
    return []

@shared_task(name="tasks.llm_insights.generate_widget_insight", max_retries=2)
def generate_widget_insight(job_id: str, module_key: str) -> str:
    db = get_db_session()
    try:
        # Fetch the cached result
        row = db.execute(
            text("SELECT result_json FROM analysis_results_cache WHERE upload_job_id = :jid AND analysis_type = :mk"),
            {"jid": job_id, "mk": module_key}
        ).fetchone()
        
        if not row or not row[0]:
            return "no_data"
            
        data_json = row[0]
        
        # Avoid huge prompts by only sending summary info if possible, or truncate
        str_data = json.dumps(data_json)
        if len(str_data) > 20000:
            # Just send the first part or summary
            str_data = str_data[:20000] + "...(truncated)"
            
        prompt = PROMPT_TEMPLATE.format(module_key=module_key, data_json=str_data)
        
        bullets = generate_with_gemini(prompt)
        
        if not bullets:
            return "failed_or_skipped"
            
        # Ensure correct formatting
        for i, b in enumerate(bullets[:3]):
            types = ["win", "opportunity", "watch"]
            b["type"] = b.get("type", types[i] if i < len(types) else "win")
            b["en"] = b.get("en", "")
            b["ar"] = b.get("ar", "")
            
        # Update the cache to include the insights
        data_json["insights"] = bullets[:3]
        
        db.execute(
            text("""
                UPDATE analysis_results_cache
                SET result_json = CAST(:rjson AS jsonb)
                WHERE upload_job_id = :jid AND analysis_type = :mk
            """),
            {"rjson": json.dumps(data_json), "jid": job_id, "mk": module_key}
        )
        db.commit()
        return f"generated_3_bullets_for_{module_key}"
    finally:
        db.close()
