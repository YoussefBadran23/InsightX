# Analysis & Widget Bug-Fix Plan (pre-seeder) — Coder Hand-off

**Author:** planner pass · **Date:** 2026-06-11
**Goal:** Fix the analytics/display bugs found while documenting all 39 widgets,
**against the current uploaded data** (no seeder needed). Do this **before** the
seeder so the seeded demo lands on a correct platform.
**Decisions (locked by user):** full scope (backend + roster render + chart bugs);
**A08 AOV order-grain fix APPROVED**.

> Companion specs: `docs/dashboard_kpis.md` (per-widget behavior) and
> `docs/SEEDER_IMPLEMENTATION_PLAN.md` (the bug register B1–B6, D1–D3 these tasks
> come from). This file is the actionable task list.

---

## 0. How to verify (the stack runs natively, no Docker)

Services already used this session: **Postgres :5432, Redis :6379** (running).
Start the app:
```
# backend           (cwd backend/)
.venv/Scripts/python.exe -m uvicorn app.main:app --port 8000
# worker            (cwd worker/) — solo pool is required on Windows
.venv/Scripts/python.exe -m celery -A celery_app worker -Q celery,analytics,ml -P solo -l info
# frontend          (cwd frontend/)
npm run dev          # http://localhost:3000
```
Data owner: **versecairo@gmail.com** (latest job has all 39 cache rows).

**Two ways to re-test a changed module** (modules are pure `run(df)`):
1. **Unit (fast):** load the job's parquet and call the function directly —
   `uploads/cleaned/{job_id}.parquet` → `df = pd.read_parquet(...)` →
   `from tasks.analytics.aXX import run; run(df)`. Or use `worker/run_analytics.py`.
2. **End-to-end:** re-upload the same CSV through the UI (re-runs the pipeline and
   refreshes `analysis_results_cache`), then reload the dashboard.
   Remember **F2** (`stage5_run_module._load_parquet:107`): a module only receives
   columns declared in `schema.MODULES[key]` — so any new column a fix reads
   **must be added to `schema.py` first** or the parquet won't expose it.

---

## PART A — Backend analysis fixes (`worker/`)

### A1 · B1 — A08 AOV: count orders, not line-item rows ✅approved
**Files:** `worker/schema.py:275`, `worker/tasks/analytics/a08_aov_trends.py`
1. **Declare the column (F2/F3).** `schema.py:275` →
   `optional_cols=frozenset({"customer_id", "order_id"})`. Mirror in the
   `@register` decorator (a08:80) → `optional_cols=["net_amount", "customer_id", "order_id"]`.
2. **Collapse to order grain in `run()`.** After the existing coercion + dropna,
   if `has_col(df, "order_id")`, build an order-grain frame once and reuse it for
   **every** aggregate:
   ```
   orders = (df.groupby("order_id")
               .agg(_revenue=("_revenue","sum"),
                    order_date=("order_date","first"),
                    customer_id=("customer_id","first"))   # if present
               .reset_index())
   ```
   Then point `n_orders`, `daily/weekly/monthly`, `by_dow`, `by_month_of_year`,
   `recent/prior 30d`, and `new_vs_returning` at `orders` instead of `df`.
   Keep the current row-based path as the `else` (no `order_id`).
3. **Acceptance:** on current data, `summary.overall_aov ≈ 2892` (matches Home
   `/kpi/summary` AOV), not 1811; `summary.n_orders == COUNT(DISTINCT order_id)`.

### A2 · B4/B5/B6 — roster "name" family (3 modules)
Pattern (identical for all three): **declare name col in `schema.py` → build a
`name_map` in the module (copy the A02 pattern, a02:204-212) → emit a `name`
field on each roster row.**

| Bug | Module | `schema.py` line | Roster array | Name col |
|---|---|---|---|---|
| **B4** | `a20_churn_prediction.py` (rows 234 & 315) | 352 | `top_at_risk[]` | `customer_name` |
| **B5** | `a22_fulfillment_sla.py` (row 140, `worst_orders`) | 365 | `worst_orders[]` | `product_name` |
| **B6** | `c06_activity_timeline.py` (top-customers list) | 438 | top-customers timeline | `customer_name` |

- B4: `schema.py:352` add `optional_cols=frozenset({"net_amount", "customer_name"})`
  (currently none); mirror in `@register` (a20:106). Add `"name": name_map.get(cid, cid)`
  to `top_at_risk` in **both** `run()` and `_heuristic_score()`.
- B5: add `product_name` to A22 `optional_cols` (schema.py:365 + a22:35); build a
  product `name_map`; add `"name"` to each `worst_orders` record.
- B6: add `customer_name` to C06 `optional_cols` (schema.py:438) + `@register`;
  build a `name_map`; emit `name` on the top-customers rows.
- **Acceptance:** each roster row carries a non-null `name` when `customer_name`/
  `product_name` is present in the CSV.

### A3 · B2 — schema column-declaration audit (sweep)
**Why:** `_load_parquet` only loads declared columns. Modules that *read* a column
not in their `schema.MODULES` `required∪optional` silently get empty sections.
- For each module, diff "columns referenced via `has_col(df, …)` / `df[…]`" against
  its `schema.py` `required_cols ∪ optional_cols`. Add any gaps.
- Cross-check `docs/MODULE_FULL_AUDIT.md`. Known additions already noted: A08
  `order_id` (A1), A20 `customer_name`+`net_amount`, A22 `product_name`,
  C06 `customer_name`.
- **Acceptance:** every column a module reads is declared; no module loses a
  section purely because the column wasn't passed.

### A4 · B3 — row-vs-order counting audit (consistency)
- Grep modules for `len(df)`, `.count()`, `"orders"`; confirm whether each
  "orders" denominator should be `nunique("order_id")` on a line-item CSV.
- A08 fixed in A1. **A12** `discounted_pct` is row-based but the KPI is phrased as
  "% of orders" — fix to order-grain **or** rely on order-level discount seeding
  (see seeder B3). A03/A09/A02/A11 already use `order_id` — leave them.
- **Acceptance:** a short table "module → counts rows? → action"; A12 decision recorded.

#### ✅ A4 results (2026-06-11)

**A12 decision: fixed in code (order-grain).** Summary, discounted-vs-full
comparison, distribution buckets, and monthly trend now collapse to one row
per `order_id` (discount summed across line items; order is "discounted" if
its summed discount > 0). Category/product drilldowns intentionally stay at
line-item grain (one order can span several categories). Verified on current
data: `n_orders=3146` (= distinct orders), `discounted_pct=27.97`.

| Module | "orders" counts rows? | Action |
|---|---|---|
| A03 / A24 | No — basket grain (`groupby(order_id)`) | leave |
| A08 | Was rows → **fixed (A1)**: order grain everywhere | done |
| A11 | No — collapses to order grain when `order_id` present | leave |
| A12 | Was rows → **fixed (A4)**, see decision above | done |
| A04 | `summary.n_orders = len(df)` — line items, but margin math is grain-independent | leave; label only |
| A21 / P06 | Rows — correct: return rate is per line item / product | leave |
| A22 | Rows with `delivery_days` — delivery is constant within an order, pct ≈ unbiased | leave (seeder emits per-order delivery) |
| C04 | Rows — `new_orders_pct` weighted by line items, small skew | leave; revisit post-seeder if visible |
| C06 | `n_orders` per customer = line-item count — inflates cadence buckets | leave for now; seeder keeps ~1.6 lines/order so skew is modest; flag for post-seeder review |
| C02 | `n_orders = count(amount)` per customer — line items | leave; same note as C06 |

---

## PART B — Frontend roster render (names with fallback)

After A2 emits `name`, render it. Widgets:
`frontend/src/components/dashboard/widgets/{A20ChurnPrediction, A22FulfillmentSla,
C06ActivityTimeline}.tsx`
- In each roster row, show `row.name ?? row.customer_id/​product_id` (short id
  fallback). Keep the short id as a secondary/muted line if the design shows both
  (A20/C06 already render an avatar initial — feed it from `name`).
- **Acceptance:** the three rosters show human/product names; raw 8-char ids only
  appear as the fallback when no name exists.

---

## PART C — Frontend chart-rendering bugs

Symptom across these: the **ledger/table renders but the chart is blank, mis-sized,
or placeholder**. Cause is per-widget (normalizer maps the table arrays but not the
chart array, or a stale string). Investigate each against the live module output in
the store (`useAnalyticsStore.modules[id]`). Files under
`frontend/src/components/dashboard/widgets/`.

| Widget | Symptom | Likely cause / action |
|---|---|---|
| **P07** PriceVsVolume | "doesn't match the other 38 / Widget P07" | **Cosmetic** — subtitle string `Widget P07` at `P07PriceVsVolume.tsx:176`. Replace with a real description (e.g. "How sensitive is volume to price?"). Chart already works. |
| **P01** ProductRanking | no chart + ledger rows **duplicated/mirrored** | The ranking chart array likely concatenates `top_products ∪ bottom_products` and the ledger re-renders both → echoes. De-dupe by `product_id`; ensure the chart `data` prop is the deduped ranked list. |
| **C05** SegmentBreakdown | pie "small / not right" | Chart container sizing (ResponsiveContainer height / parent flex). Verify `segment_chart[]` maps `{segment, customers, pct}`. |
| **C06** ActivityTimeline | cadence chart "blank" | Map `orders_per_customer_distribution[]` (1/2/3-5/6-10/11-20/20+ buckets) to the bar chart `data`; it's likely reading a key the module doesn't emit. |
| **P02** CategoryPerformance | radar "small/weird" | Radar `data` mapping from `by_category[]` + container sizing. |
| **P06** ReturnHeatmap | heatmap "blank" | The `heatmap[]` (category×period) array may be `null` on current data; render the product table as the fallback and only draw the heatmap when present (use `WidgetEmpty`/partial state instead of a blank canvas). |

- **Acceptance:** each widget shows a populated chart on current data, or a clean
  empty-state where the module genuinely emits no array (not a blank canvas).
- **Note:** some charts (P06 heatmap, A26) only fully populate once data is richer
  (seeder). Make them degrade to a labeled empty-state, not a blank box.

---

## PART D — Data-layer issues (DO NOT fix in code — seeder will)

List so the coder doesn't chase these in module/frontend code:
- **D1 — C01 gender = sentiment labels** (`none/positive/negative/neutral` in the
  `gender` column of the current CSV). Real fix is data (seeder emits real gender).
  Code is correct.
- **D2 — C03 region "—" + US cities.** Current CSV has no `region`. Seeder §9 fixes.
- **D3 — A26 empty / A18 "0% positivity".** Sentiment-free comments. Seeder §18/§4
  decision (generate real sentiment). Code is correct.

---

## Suggested execution order
1. **A1 (A08 AOV)** — isolated, high-visibility, approved.
2. **A2 + B (roster names)** — B4/B5/B6 backend then the 3 frontend renders.
3. **A3 (B2 audit)** — catch any other under-declared columns while in `schema.py`.
4. **A4 (B3 audit)** — record the A12 decision.
5. **C (chart bugs)** — P07 cosmetic first, then P01, then C05/C06/P02/P06.
6. Re-run analytics (re-upload) and eyeball all 39 widgets on the running stack.

## Out of scope here
The seeder build, A01–A26 math rework, and the D-series data generation — those
live in `SEEDER_IMPLEMENTATION_PLAN.md`.
