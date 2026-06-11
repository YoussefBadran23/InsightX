# InsightX-Core — Whole-Project Audit

**Date:** 2026-06-06
**Method:** Evidence-based read of backend (`backend/app`), worker (`worker/tasks`), frontend (`frontend/src`), infra/config, and repo hygiene. Citations are `file:line` where given.
**Frame:** Academic (passing) → Enterprise (perfect), per the 5-pillar rubric.

> ⚠️ Memory/handoff note that was **out of date**: it said "only A01 wired." Reality: **all 39 widgets** (a01–p07) are built React/Recharts components registered in `WidgetRenderer.tsx:61` `REAL_WIDGETS`. They render from **committed JSON fixtures** (`frontend/src/lib/widgets/data/*.json`) produced by `scripts/build_*.py` — **not** the live backend. "Making it real" = swapping each widget's data source from fixture → API.

---

## 0. Scorecard (where we are)

| Pillar | Level today | One-line gap to Enterprise |
|--------|-------------|-----------------------------|
| **Architecture & Scalability** | 🟢 Near-Enterprise (design) | No automated ingestion (Shopify/ERP); cloud deploy not proven/autoscaled |
| **Data Integrity & Pipelines** | 🟡 Developing+ | Manual CSV only; no transient-failure retry/backoff; 1 real regional bug |
| **Security & Access Control** | 🟡 Solid auth, shallow RBAC | Roles exist but only admin is enforced; leaked key must rotate; no token revocation |
| **Actionability (UX/UI)** | 🟢 Near-Enterprise (design), 🟡 execution | Question-first + AI insights are excellent, but fed by fixtures, not live data |
| **DevOps & Documentation** | 🔴 Academic+ (weakest) | No CI, ~no tests, binary/junk files committed, two schema sources of truth |

**Net:** The *design and backend engineering* are well above academic — this is not a toy. The product is held back from "enterprise" by **(1) DevOps/testing**, **(2) live-data wiring of the dashboard**, and **(3) automated ingestion**. None are architectural rewrites.

---

## 1. Architecture & Scalability — 🟢 Near-Enterprise (design)

**What's there (strong):**
- Clean service split: **FastAPI gateway** + **Celery worker** + **Redis** (broker/result) + **PostgreSQL**. Containerized with `Dockerfile` (backend & worker), `docker-compose.yml` (dev) **and** `docker-compose.prod.yml`, plus `infrastructure/redis.conf`.
- **ML isolation done right:** Celery routes heavy modules to a dedicated `ml` queue, standard modules to `analytics`, pipeline stages to `celery` (`worker/celery_app.py:56-73`). This is exactly the "ML inference runs independently to prevent bottlenecks" enterprise trait.
- Reliability config: `task_acks_late`, `worker_prefetch_multiplier=1`, `broker_connection_retry_on_startup`, `result_expires` (`celery_app.py:47-53`).
- Observability baked in: **Sentry** + **Datadog** tracing (`main.py:34-50`), request-timing middleware, `/health` liveness probe with DB check, lifespan DB pre-warm.
- Perf-aware data layer: batched inserts under PG's 65,535-param cap, vectorized pandas (no `iterrows`) (`stage4_upsert.py:60-77`).

**Missing for Enterprise:**
- **Automated ingestion** — only manual CSV upload exists. No Shopify/ERP/storefront API connectors.
- **Proven cloud deployment + autoscaling** — prod compose exists; a live, load-tested, horizontally-scaled deploy is not demonstrated (DigitalOcean droplet noted in handoff, single node).
- Large-history performance untested (no load/volume benchmarks).

---

## 2. Data Integrity & Pipelines — 🟡 Developing+

**What's there (strong):**
- Real staged ETL: `stage3_preprocess → stage4_upsert → chord(stage5_run_module × N) → stage6_finalize` (`stage4_upsert.py:418-431`).
- **Idempotent**: `ON CONFLICT DO NOTHING`, deterministic synthetic `order_id`s, dedupe, re-upload clears prior status rows (`stage4_upsert.py:171-307,371-374`).
- **Fault-tolerant finalize**: `stage6` reads true pass/fail from the `analytics_module_status` table rather than trusting the chord result list — survives failed/retried children (`stage6_finalize.py:1-18,208-227`). KPI snapshot + denormalization are wrapped non-fatal (`stage6_finalize.py:231-245`).
- Eligibility gating: a module runs only if required columns present **and** `fn` registered; otherwise marked `skipped`/`not implemented` for a clean UI state (`stage4_upsert.py:380-412`).

**Bugs / risks (see §6 for the bug list):**
- **No per-task retry/backoff** on module failures (no `autoretry_for`/`max_retries`/backoff seen). The rubric wants "if an API rate limit is hit, queue and retry without dropping data" — today a transient failure = permanent module failure.
- **Manual upload only** — brittle vs an automated, retrying ETL.
- **MENA regional revenue is silently dropped** in the KPI snapshot (real bug, §6.1).
- **Customer re-upload never refreshes attributes** (`ON CONFLICT DO NOTHING`, no target) — documented trade-off, but a data-staleness source (`stage4_upsert.py:248-274`).
- **`order_items` modeled but never inserted** — stage4 writes orders only; line-item-grain modules (A03 market basket, A24 basket rec) can't source real data from the DB (§6.2).

---

## 3. Security & Access Control — 🟡 Solid auth, shallow RBAC

**What's there (strong):**
- **bcrypt** password hashing, **JWT** (type-checked, expiry-checked), reset tokens hashed (sha256) + TTL (`core/security.py`).
- Auth enforced everywhere: every router depends on `get_current_user`; **multi-tenant isolation** — all data scoped by `user_id` (`dependencies.py:15-64`, grep: 23 guard usages across 9 routers).
- `require_admin` dependency exists and is used (`dependencies.py:67-74`).
- **Rate limiting** (slowapi, `main.py:24,82-83`), restricted CORS origins (not wildcard) (`main.py:86-99`), soft-delete + `is_active` gating.

**Missing for Enterprise:**
- **RBAC is effectively binary** (admin vs everyone). Roles `admin|analyst|user` exist on the model (`models/user.py:34-38`) but there's no distinct privilege set for "Media Buyer" vs "Analyst" vs "Developer" as the rubric wants.
- **Leaked secret**: the Google/Gemini API key was pasted in chat (per handoff) — **must rotate**. Verify `SECRET_KEY` is strong and env-injected.
- **No token revocation / refresh rotation** — `logout` is client-side only; a stolen JWT stays valid until expiry (`authStore.ts:80-90`).
- CORS `allow_methods=["*"]`, `allow_headers=["*"]` — acceptable but broad.
- HTTPS/DNS/domain hardening is a deployment task, not yet evidenced.

---

## 4. Actionability (UX/UI) — 🟢 Near-Enterprise design, 🟡 execution

**What's there (strong — this is a differentiator):**
- **Question-first widgets**: every card leads with a business question (`catalog.ts` `question{en,ar}`), not raw metrics.
- **Per-chart AI Insights**: Gemini-generated, typed `win|opportunity|watch`, **bilingual EN/AR**, figures bolded (`scripts/build_insights.py` → `insights_by_widget.json`). A dashboard-wide panel was deliberately rejected in favor of per-chart insight.
- All **39 widgets built** with per-widget **error boundaries** (one bad widget can't crash the board, `WidgetRenderer.tsx:114-160`), CSV export per card, full **light/dark + LTR/RTL** theming.

**Missing for Enterprise:**
- **Fed by fixtures, not live data.** The dashboard answers questions from committed CSV snapshots; it isn't yet reacting to a user's uploaded data through the API.
- Forecasting/scenario ("projected ROI of ad spend") and stockout ("when will we run out of this SKU?") endpoints exist (`forecastsApi`, A15/A25) but need live wiring + validation.
- Pages that already call the API (KPI strip, Products, Customers) show `$0` / Network Error when backend is off — expected, but they need the real pipeline to be meaningful.

---

## 5. DevOps & Documentation — 🔴 Academic+ (weakest pillar)

**What's there:**
- Good **docs**: `docs/phase4-handoff.md`, `docs/analytics-spec.md`, `backend/README.md`, `infrastructure/README.md`, plus a graphify knowledge graph (`graphify-out/`).
- **Alembic** migrations, **auto OpenAPI** (`/docs`, `/redoc`), Docker images + dev/prod compose, version control.

**Missing for Enterprise (the real gap):**
- **No CI/CD** — `.github/` is empty. No automated lint/type/test/build/deploy gates.
- **Almost no tests** — `backend/tests/test_e2e.py` only; **0 frontend tests, 0 worker tests**. The 39 analytics modules are untested.
- **Repo hygiene problems** (see §6.6): committed junk + binaries.
- **Two schema sources of truth**: Alembic vs `backend/fix_schema.sql` + `backend/schema.py` + `worker/schema.py` → drift risk. (Note: `worker/schema.py` is **live** — imported by `stage4_upsert.py:41` for eligibility/registry — so it is *not* dead; the backend `schema.py`/`fix_schema.sql` need a "keep or kill" decision.)

---

## 6. Concrete bugs & issues (actionable)

| # | Severity | Issue | Evidence |
|---|----------|-------|----------|
| 6.1 | **High (data)** | **MENA revenue dropped** in KPI snapshot — INSERT lists `revenue_na/eu/apac/latam` and the `CASE WHEN` omits `MENA`, though the docstring says regions include MENA. The SAR/MENA dataset undercounts regional revenue. | `stage6_finalize.py:153-191` |
| 6.2 | **High (arch)** | **`order_items` never populated** — stage4 inserts customers/products/orders only. Line-item modules (A03, A24) can't get real DB data; they only work off parquet/CSV. | `stage4_upsert.py:295-307` (no order_items write); model `models/order_item.py` exists |
| 6.3 | Med | **Customer attributes never refresh on re-upload** (`ON CONFLICT DO NOTHING`, no target) → stale customer data over time. | `stage4_upsert.py:248-274` |
| 6.4 | Med (sec) | **No token revocation** — logout is client-only; JWT valid until expiry. | `authStore.ts:80-90` |
| 6.5 | Med (sec) | **Leaked Gemini key** must be rotated (pasted in chat per handoff). | `docs/phase4-handoff.md:100` |
| 6.6 | Med (hygiene) | **Junk/binaries committed**: `cd` (0 B) + `git` (0 B) shell-spill files at root; `ruvector.db` (1.5 MB) at root **and** `worker/ruvector.db` — none are in `.gitignore`. | repo root listing; `.gitignore` |
| 6.7 | Low | `stage6` uses deprecated `datetime.utcnow()` via `__import__("datetime")` hack. | `stage6_finalize.py:227` |
| 6.8 | Low | No retry/backoff on analytics modules (transient failure = permanent skip/fail). | `celery_app.py`, `stage4_upsert.py` (no `autoretry_for`) |
| 6.9 | Low (perf) | Product-stats denorm uses `itertuples` Python loop (others are vectorized). | `stage4_upsert.py:349-357` |

---

## 7. Dead-code / cruft candidates (verify before deleting)

- **Delete (safe):** root `cd`, `git` (0-byte junk).
- **Untrack + gitignore:** `ruvector.db` (root + `worker/`) — binary DB artifacts don't belong in VCS.
- **Decide keep/kill:** `backend/fix_schema.sql`, `backend/schema.py` (manual schema vs Alembic — likely legacy). ⚠️ **Do NOT remove `worker/schema.py`** — it's imported and live.
- **Latent:** `models/order_item.py` (modeled, never written) — either wire it (fixes 6.2) or document why it's deferred.
- `worker/run_matrix.py`, `worker/run_analytics.py` — confirm if dev-only harnesses vs used by the pipeline.

---

## 8. Prioritized roadmap (academic → enterprise)

**P0 — correctness & hygiene (fast wins):**
1. Fix MENA revenue (6.1). 2. Rotate the leaked key (6.5). 3. Remove junk + gitignore binaries (6.6).

**P1 — make it "live" (the thing you asked for):**
4. Stand up Postgres+Redis+backend+worker locally; verify upload → 100% with `RUN_ANALYTICS_MODULES=0`.
5. Turn modules on **in stages** (light first, then ML) — add `autoretry_for`/backoff while doing so (fixes 6.8).
6. Wire dashboard widgets from CSV fixtures → analytics API, one category at a time (A → C → P).
7. Insert `order_items` so A03/A24 are real (6.2).

**P2 — enterprise hardening:**
8. CI (GitHub Actions: lint, type-check, pytest, `npm test`, build). 9. Real test coverage (worker modules first). 10. Broaden RBAC (per-role privileges). 11. Token revocation/refresh. 12. Automated ingestion connector (Shopify/CSV-from-API) with queue+retry. 13. Single schema source of truth (Alembic only).

---

## 9. Open questions for you
- Keep `backend/schema.py` + `fix_schema.sql`, or commit fully to Alembic?
- Is `worker/run_matrix.py` / `run_analytics.py` part of the pipeline or a dev harness?
- For "live wiring," do you want widgets to call the API directly, or keep the CSV-fixture fallback for offline demos?
