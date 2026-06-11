# Seeder Implementation Plan — `worker/seed_dashboard_target.py`

**Author:** planner pass · **Date:** 2026-06-11
**Goal:** Generate one rich CSV that, after a normal upload through the live
pipeline, drives all 39 analytics widgets (A01–A26, C01–C06, P01–P07) to the
target KPIs captured from the dashboard screenshots. Plus the backend bug fixes
required for those numbers to actually tie out.
**Audience:** the coder agent (build the seeder + fixes) and the tester agent
(validate platform numbers vs the generated CSV).

> This plan supersedes the transcribed target list in the chat doc. The target
> KPI tables there are still the **source of truth for the numbers**; this file
> adds the *engineering reality* — how the pipeline actually consumes the CSV,
> which numbers are deterministic vs emergent, and the exact code changes needed.

---

## 0. Four architecture facts that constrain everything

Read these first — every "to hit X, generate Y" decision below follows from them.
All four are verified against current code.

### F1 — Three different views of the same data
The CSV is **line-item granular**. It then splits into two consumers that count
differently:

| Consumer | Reads from | Grain | Drives |
|---|---|---|---|
| **Home / Customers / Products KPIs** | `orders`/`customers`/`products` **tables** | **aggregated per `order_id`** (money cols summed) | Total Revenue, Active Customers, Total Orders, AOV, per-product/customer denorm counters |
| **Analytics widgets A01–P07** | `uploads/cleaned/{job}.parquet` | **raw line items** (one row per CSV row) | every analytics-cache module |
| (write path) | `stage4_upsert.py` | wipes + re-inserts, **aggregates orders by `order_id`** | see [[revenue-lineitem-aggregation]] |

Consequence: if a basket has 3 items it is **3 parquet rows** but **1 order row**.
So:
- `Total Orders` (table) = distinct `order_id` = **3,146**.
- parquet `len(df)` = total line items ≈ **~5,000** (1,914 single-item + 1,232 multi-item × ~2.5 items).
- Any analytics module that counts **rows** as "orders" is wrong by the basket
  factor — this is the root of the A08 $1,811 vs $2,892 split (see Bug B1).

### F2 — `schema.py` is the column gate (NOT the CSV)
`stage5_run_module._load_parquet` (line 107) loads **only**
`module.required_cols ∪ module.optional_cols` taken from `schema.MODULES`.
A column the seeder writes is **invisible** to a module unless that module's
entry in `worker/schema.py` lists it. This is the [[schema-cols-underdeclared]]
bug. **Generating a column is necessary but not sufficient — it must also be
declared.** Bug B2 is the audit for this.

### F3 — Two registries, only one gates the pipeline
- `worker/schema.py` `MODULES[key]` → authoritative for the **Celery pipeline**
  (eligibility + which columns get loaded). **Edit here for live runs.**
- `@register(...)` in each module file → only fills `ANALYTICS_REGISTRY` for the
  `run_analytics.py` **CLI**, and attaches `.fn` to the schema entry. It does
  **not** override the schema's column lists (`_base.register`, lines 90–92).
- **Fix both** for any column change, so CLI and pipeline agree.

### F4 — Deterministic snapshot date
RFM/recency modules anchor "today" to `max(order_date)` in the data, **not**
`datetime.now()` (A02 line 156). So the dataset's last order date *is* the
reference point. The plan's end date `2026-06-09` becomes the snapshot for all
recency math. Recency targets (e.g. churn ">90 days") are measured from there.

---

## 1. Bug-fix register (do these first; the seeder assumes them)

### B1 — A08 AOV counts rows, not orders ✅ confirmed
`worker/tasks/analytics/a08_aov_trends.py`
- **Bug:** `n_orders = int(len(df))` (line 109); every aggregate (`daily`,
  `weekly`, `monthly`, `by_dow`, `by_month_of_year`, `new_vs_returning`) uses
  `count` of rows. On a line-item CSV this is line-item count, so AOV = rev/rows
  = **$1,811**, not rev/orders = **$2,892**.
- **Fix:**
  1. `schema.py:275` — add `order_id` to A08 `optional_cols`
     (`frozenset({"customer_id", "order_id"})`). Also add it to the `@register`
     `optional_cols` (a08 line 80) for the CLI path. **(F2/F3)**
  2. In `run()`: when `has_col(df, "order_id")`, derive per-order rows first —
     collapse line items to one row per `order_id` (sum `_revenue`, keep first
     `order_date`/`customer_id`) — then every existing aggregate operates on
     that order-grain frame. Fallback to current row behavior when `order_id`
     absent. `n_orders` becomes `df["order_id"].nunique()`.
- **Result:** A08 reports ~$2,892 everywhere, matching Home. ⚠ **needs explicit
  user approval** (changes the demonstrated number).

### B2 — Column-declaration audit (`schema.py` optional_cols)
For each column the seeder emits, confirm every module that *reads* it also
*declares* it (F2). Cross-check `docs/MODULE_FULL_AUDIT.md`. Known live deps the
seeder relies on — verify each is present in `schema.MODULES`:

| Column | Must be declared on | Status in current `schema.py` |
|---|---|---|
| `order_id` | A01✓, A02✓, A03✓(req), A04✓, A09✓, A11✓, **A08 ✗→add (B1)**, A24✓(req) | mostly ok; A08 missing |
| `net_amount` | A01✓, A02✓, A03✓, A04✓, A05✓, A11✓, A12✓, A13✓ | ok |
| `discount_amount` | A01✓, A12✓(req) | ok |
| `cost_amount` | A04✓(req), A09✓ | ok |
| `category` | A04✓, A07✓, A09✓, A12✓, P02✓(req), … | ok |
| `region`/`customer_city` | A06✓, C03✓ | ok |
| `acquisition_channel` | A14✓(req) | ok |
| `comment_text` | A18✓(req), A26✓(req) | ok |
| `stock_qty`/`reorder_level` | P05✓, A25✓ | ok |
| `brand` | A04✓, P03✓(req) | ok |
| `quantity`/`unit_price` | A24✓(req), A25✓(req), P07✓(req) | ok |

Action: a quick grep pass — for each module, diff "columns referenced via
`has_col`/`df[...]`" against its `schema.MODULES` `required∪optional`. Add any
gaps. (This is cheap and prevents silent empty sections.)

### B3 — Row-vs-order counting audit (consistency sweep)
A08 is not the only module that may count line-item rows as "orders". Before
locking seeder targets, grep the modules for `len(df)`, `.count()`,
`"orders"` and confirm whether each should be `nunique(order_id)`:
- **A12** `discounted_pct` = rows-with-discount / rows — target §15 is phrased
  as **% of orders** (19.2%). Decide: fix to order-grain, or seed so the
  row-rate equals the order-rate (give every line in a discounted order the
  same discount flag). **Recommend: seed discounts at the order level** so it's
  consistent without a code change.
- **A11** already groups by `order_id` when present (verified intent in dash
  doc §P) — seed `status` identically across a basket's lines.
- **A03/A09/A02** already use `nunique(order_id)` — fine.
Output of B3: a short table "module → counts rows? → action (fix vs seed-around)".

> **Seeding rule that removes most of B3 risk:** every line item in a given
> `order_id` shares the **same** order-level attributes — `order_date`,
> `customer_id`, `region`, `status`, `acquisition_channel`, `return_flag`, and the
> order's `discount_amount`/`net_amount` semantics. Per-product attributes
> (`product_id`, `category`, `cost_amount`, `quantity`, `unit_price`,
> `total_amount` line value) vary per line. This makes row-grain and order-grain
> agree for every order-level metric.

### B4 — A20 churn roster shows raw Customer ID, not name ✅ confirmed
`worker/tasks/analytics/a20_churn_prediction.py` + `worker/schema.py:352`
- **Bug:** `top_at_risk` rows emit only `customer_id` (a20:234, and the heuristic
  branch a20:315) — **no `name`** and **no name lookup**. Worse, `schema.py`
  declares **no `optional_cols`** for `A20_churn_prediction`, so `customer_name`
  is never loaded into the module (F2). The "Rescue Operation" roster therefore
  shows raw 8-char IDs (`03b89c2f`), unlike the A02/A05/A10 rosters.
- **Fix (3 parts):**
  1. `schema.py:352` — `optional_cols=frozenset({"net_amount", "customer_name"})`
     (also adds `net_amount`, currently only in `@register`); mirror in the
     `@register` decorator (a20:106). **(F2/F3)**
  2. In `run()` and `_heuristic_score()`, build a `name_map` exactly as A02 does
     (a02:204-212) and add `"name": name_map.get(str(cid), str(cid))` to each
     `top_at_risk` row.
  3. Frontend A20 widget renders `name` with short `customer_id` as fallback.
- Low risk, no recompute of math — pure enrichment.

### B5 — A22 worst-delays roster shows raw Product ID, not name ✅ confirmed
`worker/tasks/analytics/a22_fulfillment_sla.py` + `worker/schema.py:365`
- **Bug:** `worst_orders` emits only `product_id` (a22:140); `product_name` is not
  in A22's `optional_cols` (a22:35 / schema.py:365-371), so no name is loadable.
- **Fix (mirror B4):** add `product_name` to A22 `optional_cols` (schema.py +
  `@register`), build a product `name_map`, emit `name` per `worst_orders` row,
  render name with SKU fallback.
- **Related data note:** A22 Region cell shows `"{region}, {country}"` → current
  mock data yields `N/A, USA` (country but no region). The seeded EU/APAC + clean
  countries removes the `N/A`. A22 also **requires `delivery_days`** (see §2 GAP).

> **Roster-name bug family (B4+B5):** any module whose drill-down roster shows a
> raw ID instead of a friendly name follows the same 3-step fix (declare the name
> column in `schema.py` → emit a `name` field via a `name_map` → render with ID
> fallback). Watch for more as widget dumps arrive.

### Seeder invariant (A21/A09 consistency)
A21 counts **rows** (`len(df)`, a21:59) and its per-product denominators
(258, 248, 263 …) must equal the §12 per-product order counts. That holds **iff
a product appears at most once per `order_id`** — so the basket builder (Phase 4)
must pick **distinct** `product_id`s per order. Make this a hard rule.

### B6 — C06 activity-timeline roster shows raw Customer ID, not name
`worker/tasks/analytics/c06_activity_timeline.py` + `worker/schema.py:438`
- **Bug:** "Top Customers by Spend" lists `customer_id` (`9e8b81ad`) — same
  roster-name family as B4/B5. Fix: declare `customer_name` in C06
  `optional_cols`, build a `name_map`, emit `name`, render with ID fallback.

### Data requirements (seeder must generate these correctly)
- **D1 — real `gender` (C01).** Current data has **sentiment labels**
  (`none/positive/negative/neutral`) in the `gender` column → C01's Gender
  Distribution is nonsense. Seed proper values (e.g. male/female/other/none).
- **D2 — consistent `region` + target cities (C03/A06/A22).** Current data leaves
  `region` empty (C03 shows `—`) and uses US cities. Seed `region ∈ {EU, APAC}`
  on every row with matching `customer_city`/`country` per §9 (Sydney/Manchester/
  London top). This also removes A22's `N/A, USA`.
- **D3 — real sentiment `comment_text` (A18/A26)** — see the A18↔A26 conflict in §4.

### Out of scope — frontend chart-rendering bugs (NOT seeder/data)
Several C/P widgets render their **table/ledger** correctly but the **chart is
missing or mis-sized**: C05 (small), C06 (cadence chart blank), P01 (no chart +
duplicated/mirrored ledger rows), P02 (radar small/weird), P06 (heatmap blank),
P07 (outer card shows a raw "Widget P07" placeholder — main chart not wired).
These are **WIDGET_LIVE_DATA_PLAN follow-ups** (normalizer maps the ledger but not
the chart arrays) — a separate frontend pass, independent of the seeder.

*Note from 39-module audit: **C01 Demographics** has a similar UI bug where the bar chart height collapses to 0. The data is present, but `C01Demographics.tsx` needs a `min-h-[120px]` added to the chart container.*

---

## 1.5. Audit-Driven Data Tweaks (The "Missing Richness")
Based on the full 39-module health audit, 7 modules returned empty arrays/blank states because the generated data lacked specific edge-case richness. The seeder **must** inject the following to light them up:

1. **A04 Gross Margin (`loss_makers`)**: Ensure at least one product has a `base_cost_pct > 1.0` (sold at a loss) so the loss-maker ledger isn't empty.
2. **A06 Geographic Revenue (`geo_points`)**: Inject valid `latitude` and `longitude` fields into the customer generation (e.g., between -90/90 and -180/180) so the map scatter chart renders.
3. **A18 / A26 Sentiment Analysis (`donut/scatter empty`)**: Instead of generic random sentences, `comment_text` must contain specific sentiment cue words. E.g., Positive ("Great quality", "Love it"), Neutral ("It is okay"), Negative ("Bad quality", "Terrible", "Refund"). This fixes A18's empty donut and A26's empty scatter chart.
4. **A19 Customer Segmentation (`scatter blank`)**: The KMeans model needs variance in RFM to cluster. Instead of a flat random distribution of orders per customer, heavily skew the frequency: e.g., make 'Wholesale' customers order 10-15x more often than 'Retail' customers to force distinct clusters.
5. **A25 Stockout Risk (`critical_products`)**: Ensure at least one product has `stock_qty` dangerously close to or below `reorder_level` (e.g., stock=5, reorder=20).
6. **P05 Stock Health (`overstocked`)**: Ensure at least one product has massive excess stock compared to velocity (e.g., stock=2500, reorder=10).

---

## 2. Output contract (the CSV)

One file, e.g. `worker/seed_data/dashboard_target.csv`, line-item grain.

**Shape:** ~5,000 rows · 3,146 distinct `order_id` · 1,308 distinct
`customer_id` · 20 distinct `product_id` · dates `2024-06-09 … 2026-06-09`.

**Columns** (per chat-doc §19; all must also pass B2):
`order_id, order_date, customer_id, product_id, total_amount, net_amount,
cost_amount, discount_amount, quantity, unit_price, status, region,
acquisition_channel, comment_text, customer_name, customer_email,
customer_city, country, product_name, category, brand, stock_qty,
reorder_level, return_flag, delivery_days, latitude, longitude`

> **GAP fixed vs chat-doc §19:** `delivery_days` was missing from the original
> column list but is **required** by A22 (the module won't run without it). Added
> above. Seed `delivery_days ∈ [0,14]`, order-grain, shaped so SLA compliance
> (≤7d) ≈ 50.42% and mean ≈ 7.48d. Region/country must always be populated
> (clean EU/APAC + UK/Australia) so A22's worst-delays roster never shows `N/A`.

Notes:
- `total_amount` = **line value** (so order gross = sum of its lines). Home
  Total Revenue (sum over aggregated orders) then equals Σ all line
  `total_amount` = **$9.1M**.
- `net_amount` line = `total_amount − discount_amount` line → Σ = **$8.2M**.
- `cost_amount` line set to hit blended margin (Bug-free A04).
- `comment_text` on exactly **1,258** orders, literal `"{rating}\nProduct ID: {pid}"`
  (no sentiment words → A18 scores 0.0, matching the "0% Positivity" screenshot).
- `stock_qty`/`reorder_level`/`brand`/`category` are **product attributes** —
  identical for every row of the same `product_id`.

---

## 3. Generation algorithm (phased)

`worker/seed_dashboard_target.py`, pandas + numpy, `RANDOM_SEED=42` fixed.

**Phase 1 — Catalog (20 products).** Hard-code the 20 `product_id`s, names,
categories, brands from chat-doc §12. Assign `stock_qty`/`reorder_level` so a
subset (~15%) is below reorder (P05/A25 low-stock). Pre-compute each product's
**target revenue** (the §12 table) — this is the spine that A07/A09/P01 read.

**Phase 2 — Customers (1,308).** Faker-style real names + real-domain emails.
Assign each a **home region/city** (EU/APAC split per §9), an
**acquisition_channel** (first-touch, §17 counts), and a **target RFM profile**
bucket. Inject the named demo customers (Top-20 whales §13; the 5 Mar-2026 churn
names §8).

**Phase 3 — First-purchase cohorts (§8).** Bucket each customer's first order
date into the 25 monthly cohorts with the exact sizes (Jun24=86 … Mar26=20).
This fixes A05 cohort sizes and A05/A10 recency.

**Phase 4 — Orders & baskets (3,146).** Per customer, draw an order count from
their RFM profile (frequency). Distribute order dates across months to hit the
§16 monthly revenue/order curve and the §8 retention shape. Designate exactly
**1,232** orders as multi-item (2–4 lines), biased to the §6 target pairs
(Smartphone+Leather Bag …) so A03 affinity/lift ranks correctly. The remaining
1,914 are single-line. Ensure the 5 Mar-2026 churn customers get **no** orders
after 2026-03-10.

**Phase 5 — Financial scaling.** This is a constrained allocation, solved in
this order (later steps must not break earlier invariants):
1. Allocate per-product revenue to lines so each `product_id` Σ matches §12.
2. Scale per-customer monetary so RFM monetary quintiles land segments near §5.
3. Set `discount_amount` (order-level, B3 rule) → Σ = 2.83% gross, on 19.2% of
   orders; net Σ = $8.2M.
4. Set `cost_amount` → Σ margin = $4.17M (46.04%); inject 15–20 loss-making
   orders (cost>total) for A04 Margin Bleed.
5. Inject the 8 anomaly days (§18 A16) and verify they don't violate §16 totals
   (absorb the spike within that month's budget).

**Phase 6 — Status, comments, returns, enrichment.** Assign `status` mix (§14)
at order grain; pick 1,258 comment orders (§18 A18); set `return_flag` for P06/A21;
fill `quantity`/`unit_price` so `unit_price×quantity ≈ total_amount` line (P07).

---

## 4. Hard vs soft targets (set expectations honestly)

A planner's job is to mark which screenshot numbers the seeder can hit
**exactly** (deterministic from the schema) vs **approximately** (emergent from
ranking/ML — chasing exact values is brittle and not worth it).

### HARD — deterministic, can hit exactly
- A01 gross/net/discount %, date range, 25 months.
- Home: Total Revenue, Total Orders, Active Customers, AOV (after B1).
- A06 region split, cities, HHI (pure sums of a column we control).
- A07/A09/P01 per-product revenue & ranks (we allocate them directly, §12).
- A11 status mix & revenue-at-risk (order-level assignment).
- A12 discount totals/%, category dilution (we set the discount column).
- A13 monthly revenue/orders curve (§16) → CMGR/YoY fall out.
- A14 channel customer counts & revenue (first-touch is a fixed column).
- A03 basket count / multi-item rate / max basket (we choose them).
- A18 comment count + 0% positivity (literal strings).
- A04 blended margin & bleed ledger (we set cost column).
- **A21** overall return rate (6.06%, = A11 Refunded share), lost revenue, and the
  per-product returns/rate/lost-rev leaderboard — all set directly via
  `return_flag` placement (apply at order grain; obey the at-most-once-per-order
  product invariant so denominators match §12).

### SOFT — emergent, target ±, validate don't force
- **A02 RFM segment counts (§5).** Segments come from `qcut` **quintiles** +
  first-match label rules (a02 lines 75–119). Counts are *relative*; ties and
  edge bins drift them. Aim for the §5 split, accept ±5–10 per segment.
- **A19 KMeans segments (§18).** `KMeans(k=4, random_state=42)` on
  `StandardScaler(log1p(RFM))`. Cluster sizes/labels are model output. We can
  *shape* 4 RFM modes to encourage 351/199/478/280, but exact counts +
  silhouette 0.327 are not directly settable.
- **A15 Prophet / A17 BG-NBD / A20 churn / A16 bounds.** Slopes, MAPE, CLV
  totals are model fits over the series. The §16 monthly curve drives them in
  the right direction; treat the exact 88.3% MAPE / $930.1K CLV as *expected
  ranges*, not assertions.
- **A05 retention rates (M1 7.5%, M3 8.7%).** Emergent from how repeat orders
  scatter across offsets; shape toward it, validate.
- **A20 churn (High-Risk 591/45.2%, Avg Risk 49.9%, Accuracy 46.8%).** Output of
  `LogisticRegression` on recency/frequency/monetary features. Shape toward it;
  **hard constraint:** keep labels non-degenerate (≥10 churned *and* ≥10 active
  in the pre-`snapshot−90d` window, ≥50 customers) or A20 drops to the recency
  heuristic and `model_accuracy` → `null`. See B4 for the name fix.
- **A23 lifecycle stage mix (18/20 in decline).** Emergent from weekly velocity
  decay; falls out of the downward §16 curve + partial final period. **Hard req:**
  emit `quantity` (metric label "units sold per week").
- **A24 confidence/lift + "Highest Match" pair.** Emergent from co-occurrence;
  bias §6 pairs. *(Catalog coverage 100% + multi-item 39.2% are HARD.)* Needs
  `quantity` (required col).
- **A25 tier counts (High-Risk 0 / Warning 1).** Data-shaped: set each product's
  `stock_qty` high vs its 30-day velocity, leaving one product (Leather Bag
  `PRD-8851C`) in the 8–30d band. A25 (velocity days) ≠ P05 (static reorder) —
  independent. Needs `quantity`, `stock_qty`, `reorder_level`.

### ⚠ CONFLICT to resolve (§5 vs §18)
A02 and A19 segment the **same 1,308 customers** with **different algorithms**,
so different groupings are correct — but you **cannot independently dial both to
exact targets** from one underlying RFM reality. **Recommendation:** make the
per-customer RFM distribution hit the **A02 (§5)** table precisely (it's the
Segmentation dashboard's headline), and accept A19's KMeans view as
*approximate*. Document the chosen priority in the seeder header.

### ⚠ CONFLICT to resolve (A18 ↔ A26) — comment sentiment
Chat-doc §18 sets `comment_text` to a sentiment-free literal so **A18** reads
"0% positivity". That same choice makes **A26** (Sentiment × LTV) **empty** —
every customer scores neutral, so LTV multiplier/lift are `None` and Pearson R = 0
(confirmed in `a26_sentiment_ltv.py`). One column can't satisfy both.
**Recommendation (D3):** generate **real sentiment** `comment_text` — a mix like
~60% positive / 25% neutral / 15% negative using the A18/A26 cue words
(`good/great/love/…` vs `bad/slow/refund/…`). A26 then lights up (multiplier, lift,
R, happy/angry rosters) **and** A18 shows a genuine positivity %. Accept that the
A18 "0%" screenshot number changes.

---

## 5. Build order & ownership

**Coder agent**
1. B1 (A08 fix + schema decl) — smallest, unblocks AOV.
2. B2 + B3 audits — produce the two tables, apply schema decls / order-level
   seeding decisions.
3. `seed_dashboard_target.py` Phases 1–6, seed=42, writes CSV + a
   `--summary` mode that prints the achieved aggregates for self-check.
4. (optional) a `--upload` helper that posts the CSV through the real upload
   endpoint for an end-to-end run, or documents the manual UI steps.

**Tester agent** (reuse the existing validation harness, see
[[validation-test-phase]] / `tests/validation/*`)
- Add `tests/validation/validate_seed_targets.py`: load the generated CSV, recompute
  each HARD target, assert within tolerance; for SOFT targets, run the actual
  module `run(df)` and assert within a band.
- After a live upload, diff platform `/analytics/summary` against the CSV-derived
  expectations (the pattern already used for dashboard/products/customers KPIs).

---

## 6. Open decisions (need user input)

1. **B1 AOV fix** — approve changing A08 to order-grain (~$2,892 everywhere)?
   *(Recommended: yes — it's the correct definition and matches Home.)*
2. **§5 vs §18 priority** — confirm "hit A02 exactly, A19 approximate"?
3. **B3 strategy** — fix row-counting modules in code, or seed order-level
   uniformity to sidestep? *(Recommended: seed-around for A12; no code change.)*
4. **Where the CSV lives** — `worker/seed_data/dashboard_target.csv` ok?
5. Should the seeder also **auto-upload** (hit the pipeline) or just emit the CSV
   for manual upload through the UI?

---

## 7. Companion doc: `docs/dashboard_kpis.md`
That file is the per-widget "input → calculation → output → metadata" reference,
co-written from the visualization dumps. It stays the **spec** that this seeder
targets. As new widget dumps arrive (e.g. the A19 Cluster-Profiles modal),
append/refine sections there; this plan references it for the exact numbers.
