# InsightX-Core — 2-Day Launch Plan (Submit: 2026-06-10)

**Goal:** the whole platform *actually working end-to-end and demo-ready* — real auth, real upload, real pipeline, live dashboard core — in **2 focused days**. Today is 2026-06-06, so Days 1–2 = Jun 7–8, **Jun 9 = buffer**, **Jun 10 = submit**.

> **Honest framing:** "enterprise-perfect" (full RBAC, automated Shopify/ERP ingestion, CI, full test suite, all 39 widgets on live API) is **not** a 2-day job. This plan delivers a platform that is **correct, fully working, and demos flawlessly**, then lists what's intentionally deferred.

---

## Strategy (the 3 decisions that make 2 days possible)

1. **Spine first, not breadth.** Make the *backend genuinely drive* the things already API-wired: **auth → upload → Celery pipeline → KPI strip → Products → Customers**. That alone proves "the platform works."
2. **Fixtures are the safety net, not the enemy.** All 39 analytics widgets already render from CSV→JSON fixtures derived from the *real* datasets. We **regenerate them from the exact demo dataset** so they tell one consistent story, and wire **3 flagship widgets to the live API** as proof the pipeline feeds the UI. A flaky ML module therefore can **never** break the demo.
3. **ML behind a hard time-limit.** Turn analytics on in stages with a per-task timeout + retry, so a heavy module (Prophet/BERT) that hangs gets killed and the job still finalizes — the widget falls back to its fixture. This is the single most important risk control (ML hanging was the past failure).

**Assumptions (tell me if wrong):** demo runs **locally** (cloud deploy = optional stretch); Postgres + Redis are already running (you said so).

---

## DAY 1 — Backend live + correctness + real core data

### 1A. Environment & infra (≈1.5 h)
- [ ] `copy backend\.env.example backend\.env` and **fix the Docker hostnames for native local**:
  - `DATABASE_URL=postgresql://insightx_user:insightx_pass@localhost:5432/insightx_db`
  - `REDIS_URL=redis://localhost:6379/0` · `CELERY_BROKER_URL=...localhost...` · `CELERY_RESULT_BACKEND=...localhost...`
  - `SECRET_KEY` / `ADMIN_SECRET_KEY` → `python -c "import secrets; print(secrets.token_hex(32))"`
  - `GOOGLE_API_KEY=<NEW rotated key>` (the old one leaked — **rotate now**), `GEMINI_MODEL=gemini-2.5-flash`
  - Leave SMTP / MONGO_URL / SENTRY_DSN / DD_API_KEY **blank** (optional; app guards on them).
- [ ] `copy worker\.env` with the **same** DATABASE_URL, REDIS_URL, GOOGLE_API_KEY, `UPLOAD_DIR` pointing at `backend/uploads`, and `RUN_ANALYTICS_MODULES=0` (for now).
- [ ] Confirm the DB + user exist; then `cd backend && alembic upgrade head`. **Decision: Alembic is the single source of truth — ignore `fix_schema.sql`/`schema.py`.**

### 1B. Start the stack & kill the console hack (≈1 h)
- [ ] Backend: `cd backend && uvicorn app.main:app --reload --port 8000` → check `http://localhost:8000/health` = ok and `/docs` loads.
- [ ] Worker (**Windows pool fix**): `cd worker && celery -A celery_app worker --pool=solo -Q celery,analytics,ml -l info`
- [ ] Frontend already runs on `:3000`. **Register a real account via the UI**, log in → you should reach the app with **no console hack**. (If signup 500s, fix before moving on — it's the front door.)

### 1C. Real upload → pipeline → core pages (≈2 h)
- [ ] Upload `datasets/output/sales_global.csv` through the onboarding modal. Watch the worker: job must reach **100% / completed**.
- [ ] Verify **for real**: KPI strip shows non-zero revenue; **Products** page lists products + Export works; **Customers** page lists customers + the 3 KPIs (Avg LTV / VIP / At-Risk).

### 1D. P0 correctness + hygiene (≈2 h)
- [ ] **Bug 6.1 — MENA revenue:** `worker/tasks/stage6_finalize.py` `_snapshot_kpis` — add the `MENA` CASE/column so the SAR dataset isn't undercounted. Re-run upload to confirm.
- [ ] Delete junk: root `cd`, `git` (0-byte). Add `ruvector.db` + `worker/ruvector.db` to `.gitignore` and `git rm --cached` them.
- [ ] **Commit checkpoint:** "Day 1: backend live, real upload, MENA fix, hygiene."

**End-of-Day-1 definition of done:** a fresh user can sign up, log in, upload a CSV, and see real KPIs + real Products + real Customers. The backend is demonstrably the engine.

---

## DAY 2 — Analytics live (staged), UX polish, dress rehearsal

### 2A. Turn modules on safely (≈2.5 h)
- [ ] Add a **hard guard** before flipping the flag: in `worker/celery_app.py` set `task_time_limit=120, task_soft_time_limit=90`; for the module task add `autoretry_for=(Exception,), max_retries=1, retry_backoff=True`. (Prevents the historical hang from blocking finalize.)
- [ ] Set `RUN_ANALYTICS_MODULES=1` in `worker/.env`, **restart the worker**, re-upload.
- [ ] Watch the chord: light/standard modules should `completed`. If a heavy ML one times out → job ends `completed_with_errors` (acceptable) and its widget shows the fixture. **Do not chase a hanging module — let the time-limit handle it.**
- [ ] Wire **3 flagship widgets to live API** (cheapest, highest-trust): **A01 Revenue** (KPI/analytics), **A02 RFM** + **A07 ABC** (already denormalized onto customer/product rows by `stage6`). Leave the other 36 on fixtures.

### 2B. Make fixtures match the demo dataset (≈1.5 h)
- [ ] Re-run `python scripts\build_widget_data.py` and `python scripts\build_insights.py` against the **exact** dataset you'll demo so charts + AI insights are consistent with the live numbers. (Run the `mena` variant too if you'll demo Arabic/SAR.)
- [ ] Spot-check EN/AR + light/dark on the dashboard.

### 2C. UX punch-list — makes it look "perfect" for review (≈2 h)
From the handoff TODO (quick, high-visibility):
- [ ] `/dashboard/analytics`: Network Error → render **all 39 widgets** in `a01→p07` order.
- [ ] Delete the **Import** button (Products & Customers), the **Filters** button (Customers), the **Save Forecast** button (Forecasting). Keep **Sort by** + verify **Export Data**.
- [ ] Fix **Settings** infinite loading (add a fallback when the backend call returns nothing).
- [ ] Landing page **LP-1**: remove "No credit card required" / "14-day free trial" (EN + AR) — from the earlier UAT.

### 2D. Final UAT + docs + safety (≈2 h)
- [ ] Full click-through with `docs/frontend-uat.md`: landing → signup → login → onboarding upload → dashboard → products → customers → analytics → forecasting → segmentation → settings. Log + fix blockers only (no gold-plating).
- [ ] Update **root README**: exact run steps (this plan's 1A/1B) → satisfies the "someone else could deploy it" rubric. Point reviewers at `/docs` (OpenAPI) for the API.
- [ ] **Final commit + tag.** Take screenshots/screen-recording of the working flow as a submission backup.

**End-of-Day-2 definition of done:** every page loads with real or consistent data, the pipeline runs live, the demo flow has no dead ends, and a reviewer can run it from the README.

---

## Definition of Done — mapped to the rubric (the bar we're actually hitting)

| Pillar | 2-day target (realistic) |
|---|---|
| Architecture | ✅ Multi-service (API/worker/Redis/PG) running live locally; ML on its own queue. *(Cloud deploy = stretch.)* |
| Data & Pipelines | ✅ Real upload → staged Celery → finalize, **with time-limit + 1 retry**; MENA bug fixed. |
| Security | ✅ Real JWT auth, bcrypt, multi-tenant scoping, rate-limit, **key rotated**. *(Fine-grained RBAC = deferred.)* |
| Actionability | ✅ Question-first widgets + bilingual AI insights; core pages live, 3 flagship widgets live, rest consistent. |
| DevOps/Docs | ✅ README run-book + OpenAPI + clean repo. *(CI + full tests = deferred.)* |

## Explicitly DEFERRED (say so in the submission — shows judgment, not gaps)
Full 39-widget live-API rewire · automated Shopify/ERP ingestion · fine-grained RBAC (media-buyer/analyst) · token revocation/refresh · CI/CD + full test suite · cloud autoscaling.

## If you fall behind — cut in this order
1. Skip wiring the 3 flagship widgets (keep all on fixtures).
2. Keep `RUN_ANALYTICS_MODULES=0` (pipeline still imports data + KPIs; analytics shown from fixtures).
3. Drop the Arabic/SAR variant from the demo; demo English/global only.

The spine (Day 1) is non-negotiable; everything in Day 2 is degradable without breaking the demo.
