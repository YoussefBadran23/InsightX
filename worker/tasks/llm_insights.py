import os
import json
import logging
from celery import shared_task
from sqlalchemy import text
from db import get_db_session

logger = logging.getLogger(__name__)

# One batched prompt covers many modules at once. Each upload eligible-runs 39
# modules; generating insights one-call-per-module blows straight through the
# Gemini free-tier daily cap (~20 requests/day/model). Batching ~13 modules per
# call means the whole dashboard's AI insights cost only ~3 requests per upload.
BATCH_PROMPT = """You advise the owner of a small/medium online store. Below is a JSON object where each key is an analytics module and each value is that module's data.

For EVERY module key, write EXACTLY 3 insight bullets the owner can act on, as a JSON array in THIS order and with THESE "type" values:
  1. {{"type":"win",         ...}} -> the single biggest positive: a record, peak, total, or growth.
  2. {{"type":"opportunity", ...}} -> a forward-looking action to GROW, building on a strength or pattern.
  3. {{"type":"watch",       ...}} -> the one risk or anomaly to monitor: a dip, volatility, slowdown.

Each bullet object = {{"type": "...", "en": "...", "ar": "..."}} where:
  - "en" is <= 24 words: plain, concrete, no jargon, and references a real number from that module's data.
  - "ar" is natural Modern Standard Arabic of the same point.

Return ONLY a JSON object mapping each input module key to its array of 3 bullets. Use the EXACT same keys you were given. No markdown, no extra keys, no commentary.

DATA:
{modules_json}
"""


def generate_with_gemini(prompt: str, max_output_tokens: int | None = None):
    """POST a prompt to Gemini and return the parsed JSON (dict or list), or
    None on failure. Retries 429 (rate limit) / 5xx / network errors with
    exponential backoff + jitter, and falls back across known-good flash models
    on 404/400 (gemini-1.5-flash was retired and returns 404)."""
    import urllib.request
    import urllib.error
    import time
    import random

    api_key = os.environ.get("GOOGLE_API_KEY")
    if not api_key:
        logger.info("No GOOGLE_API_KEY found, skipping AI insights.")
        return None

    gen_cfg = {"temperature": 0.5, "responseMimeType": "application/json"}
    if max_output_tokens:
        gen_cfg["maxOutputTokens"] = max_output_tokens
    body = {"contents": [{"parts": [{"text": prompt}]}], "generationConfig": gen_cfg}

    configured = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
    models: list[str] = []
    for m in (configured, "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"):
        if m and m not in models:
            models.append(m)

    max_attempts = int(os.environ.get("GEMINI_MAX_ATTEMPTS", "6"))
    last_err = None
    for model in models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        for attempt in range(max_attempts):
            req = urllib.request.Request(
                url, data=json.dumps(body).encode("utf-8"),
                headers={"Content-Type": "application/json"}, method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=90) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    text_resp = data["candidates"][0]["content"]["parts"][0]["text"]
                    text_resp = text_resp.strip().strip("`")
                    if text_resp.lower().startswith("json"):
                        text_resp = text_resp[4:].strip()
                    return json.loads(text_resp)
            except urllib.error.HTTPError as e:
                last_err = f"HTTP {e.code} on {model}"
                # 404 (retired model) / 400 (bad model name) → try the next model.
                if e.code in (404, 400):
                    break
                # 429 (rate limit) / 5xx (transient) → back off and retry same model.
                if e.code == 429 or 500 <= e.code < 600:
                    wait = min(2 ** attempt, 32) + random.uniform(0, 1.5)
                    logger.info(f"Gemini {e.code} on {model}; retry {attempt + 1}/{max_attempts} in {wait:.1f}s")
                    time.sleep(wait)
                    continue
                # 401 / 403 (auth) won't be fixed by retrying or switching models.
                logger.info(f"Gemini auth/other error, giving up: {last_err}")
                return None
            except Exception as e:
                # Network blip / timeout → back off and retry the same model.
                last_err = f"{type(e).__name__} on {model}: {e}"
                wait = min(2 ** attempt, 32) + random.uniform(0, 1.5)
                time.sleep(wait)
                continue
    logger.info(f"Gemini generation skipped after retries: {last_err}")
    return None


def _compact(data_json, limit: int = 1500) -> str:
    """Shrink one module's cached result for batch prompting: drop the heavy
    `export`/`insights` blocks and cap the JSON string length."""
    if isinstance(data_json, dict):
        slim = {k: v for k, v in data_json.items() if k not in ("export", "insights")}
    else:
        slim = data_json
    s = json.dumps(slim, ensure_ascii=False, default=str)
    if len(s) > limit:
        s = s[:limit] + "...(truncated)"
    return s


def _normalize_bullets(raw) -> list[dict]:
    """Coerce a model's reply for one module into up to 3 typed bullet dicts."""
    types = ["win", "opportunity", "watch"]
    out: list[dict] = []
    if isinstance(raw, list):
        for i, b in enumerate(raw[:3]):
            if not isinstance(b, dict):
                continue
            out.append({
                "type": b.get("type", types[i] if i < len(types) else "win"),
                "en": b.get("en", ""),
                "ar": b.get("ar", ""),
            })
    return out


@shared_task(name="tasks.llm_insights.generate_all_insights", max_retries=1)
def generate_all_insights(job_id: str) -> str:
    """Generate AI insight bullets for ALL of a job's modules in a few batched
    Gemini calls, then write each module's 3 bullets back into its
    `analysis_results_cache.result_json["insights"]`.

    Fired once by stage6_finalize after every module has cached its result.
    """
    db = get_db_session()
    try:
        rows = db.execute(
            text("SELECT analysis_type, result_json FROM analysis_results_cache WHERE upload_job_id = :jid"),
            {"jid": job_id},
        ).fetchall()
        modules = [(r[0], r[1]) for r in rows if r[0] and r[1]]
        if not modules:
            return "no_modules"

        # ~13 modules/call → 3 calls for the full 39-module dashboard.
        batch_size = max(1, int(os.environ.get("GEMINI_BATCH_SIZE", "13")))
        written = 0
        n_batches = (len(modules) + batch_size - 1) // batch_size
        for bi in range(n_batches):
            chunk = modules[bi * batch_size:(bi + 1) * batch_size]
            payload = {key: _compact(data) for key, data in chunk}
            prompt = BATCH_PROMPT.format(modules_json=json.dumps(payload, ensure_ascii=False))
            obj = generate_with_gemini(prompt, max_output_tokens=8192)
            if not isinstance(obj, dict):
                logger.info(f"[insights] job {job_id} batch {bi + 1}/{n_batches}: no usable response, skipping")
                continue

            for key, data in chunk:
                bullets = _normalize_bullets(obj.get(key))
                if len(bullets) < 3 or not isinstance(data, dict):
                    continue
                data["insights"] = bullets[:3]
                db.execute(
                    text("""
                        UPDATE analysis_results_cache
                        SET result_json = CAST(:rj AS jsonb)
                        WHERE upload_job_id = :jid AND analysis_type = :mk
                    """),
                    {"rj": json.dumps(data), "jid": job_id, "mk": key},
                )
                written += 1
            db.commit()

        logger.info(f"[insights] job {job_id}: wrote bullets for {written}/{len(modules)} modules in {n_batches} batch call(s)")
        return f"generated_insights_for_{written}_of_{len(modules)}_modules"
    finally:
        db.close()
