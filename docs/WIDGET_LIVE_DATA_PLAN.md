# Wiring the Live-Data Tail (A23–A26, C01–C06, P01–P07) — Coder Plan

**Author:** planner pass · **Date:** 2026-06-11
**Scope:** 17 dashboard widgets failing against live CSV data. Make them render
from the real worker module output (`analysis_results_cache.result_json`).
**Out of scope:** A01–A22 (already wired), validation/QA (defined later), any
change to the upload pipeline or analytics correctness.

## 1. How these widgets get their data (confirmed from source)

```
/upload → worker stages → analysis_results_cache (one row per module, result_json JSONB)
frontend: dashboard/page.tsx → analyticsApi.summary()  →  GET /analytics/summary
          → res.data.modules  (keyed by backend module name e.g. "A23_product_lifecycle")
          → useAnalyticsStore.setModules()  (stores/useAnalyticsStore.ts:28-41)
                · aliases key to lowercase + uppercase: modules['a23'] and modules['A23']
widget: const data = useAnalyticsStore(s => s.modules['a23']) || {}
render path + error UI: components/dashboard/WidgetRenderer.tsx
                · REAL_WIDGETS registry maps 'a23'→<A23ProductLifecycle/> (lines 62-102)
                · WidgetErrorBoundary (lines 115-133) renders "This widget hit a snag" + Retry
                · if (!Real || !data) → <WidgetSkeleton/> (line 141)
```

So each widget receives **exactly** the module's `result_json` as `data`. The
fixtures in `frontend/src/lib/widgets/data/*.json` were the build-time shape; the
live module emits a **different** shape. That mismatch is the bug.

## 2. Root causes (every failure is one of these three)

1. **Shape mismatch (dominant).** Widget reads keys/structures the live module
   never emits → `undefined` → `$NaN` / `N/A` / empty `%`, or a throw → "hit a snag".
2. **Genuine missing column.** If the CSV lacks a column a module needs (brand,
   category, stock_qty, comment_text, age/gender, reorder_level, customer_segment),
   the module returns its `_empty` shape **with a populated `warning` string**.
   The widget should show that warning as a clean empty state — not NaN/snag.
3. **Outright frontend bugs.** Undefined `fmt()` is called in **A25** (lines 81,
   203), **C01** (line 248), **C06** (line 248) → throws → "hit a snag". Plus
   missing null-guards before `.toLocaleString()` / `.toFixed()`.

## 3. Approach (recommended: frontend adapter — modules stay untouched)

Do **all 17 in one pass**. For each widget:

**(a) Add a per-widget normalizer.** A small pure function at the top of the
widget file, `normalize(raw): VM`, that maps the real module keys → the
view-model the JSX already expects. Keep the JSX mostly as-is; only repoint it at
the normalized VM. Where a displayed value isn't emitted but is derivable from
the module's arrays/fields, **compute it in the normalizer**.

**(b) Empty/missing-column state.** If `raw` is empty or
`raw.<primary_array>` is empty/`null`, render an empty state using
`raw.warning` (fall back to a generic "Not enough data / missing columns"
message) instead of doing math that yields NaN. This also clears the false
"snags".

**(c) Null-guards.** Never call `.toFixed()/.toLocaleString()` on possibly-
undefined numbers. Add a `num(x, d=0)` and `pct(x)` guard helper (shared util,
see §6) returning "—" when absent.

**(d) Fix the `fmt()` bug.** Replace every `fmt(...)` call with the already-
imported `formatMoney(...)` from `@/lib/currency` (A25, C01, C06).

Why frontend (not changing modules / not a backend shaper): modules are pure,
reused by the `run_analytics` CLI, and validated for the A-series; renaming their
output risks correctness and forces a full pipeline re-run. Centralizing the map
in each widget keeps blast radius small and needs no re-upload. (If you prefer the
contract in the backend instead, the same per-widget mapping tables below apply —
just implement them as a transform in the analytics endpoint.)

## 4. Tiering (so the coder knows the effort per widget)

- **Tier A — clean remap (8):** C02, C03, C04, C05, P01, P02, P03, P05
- **Tier B — remap + derive/pivot (5):** A24, A26, P04, P06, P07
- **Tier C — real gap, needs a product decision (4):** A23, A25, C01, C06
  (module does not compute what the widget shows; see per-widget FLAGs — default
  is "re-map the widget to the module's actual analytics," which slightly shifts
  that widget's UX, vs. the alternative "extend the module").

## 5. Per-widget mapping spec

Notation: `widget.field ← module.source` means read source, render as field.
`DERIVE` = compute in the normalizer. `❌ NOT EMITTED` = module doesn't produce
it → FLAG (decision needed). Empty-state trigger = the required column(s) whose
absence yields the module `_empty`+`warning`.

### Tier A — clean remap

**C02 Top Customers** — module `C02_top_customers`
- `summary.top_ltv ← top_customers[0].lifetime_value`
- `summary.top_5_contribution_pct ← DERIVE` = Σ `top_customers[0..4].rev_pct`
- `top_spenders_chart[] ← top_customers[]` : `customer_name←name, ltv←lifetime_value, rank←rank`
- `vip_ledger[] ← top_customers[]` : `customer_id, name, orders←n_orders, ltv←lifetime_value, recency_days←DERIVE(today − last_order)`
- Empty trigger: needs `customer_id`+`total_amount`.

**C03 Geo Distribution** — `C03_geo_distribution`
- `summary.top_city ← summary.top_city.city`, `top_city_customers ← summary.top_city.customers`
- `geo_chart[] ← by_city[]` : `city←(see note), customers, rank←DERIVE(index+1)`
- `regional_ledger[] ← by_city[]/by_region[]` : `city, region, customers, active_rate_pct ❌ NOT EMITTED` → drop column or show "—"
- NOTE: confirm the city field name in `by_city[]` (builder may store the label under a generic key); read the actual key.
- Empty trigger: needs `customer_id` (+ city/region/country for geography).

**C04 New vs Returning** — `C04_new_vs_returning`
- `summary.returning_rate_pct ← summary.returning_orders_pct`
- `summary.new_revenue ← summary.new_revenue_total`, `returning_revenue ← summary.returning_revenue_total` (only if amount cols present; else "—")
- `retention_chart[] ← monthly_trend[]` : `month←period, new_revenue, returning_revenue`
- `retention_ledger[] ← monthly_trend[]` : `month←period, new_customers←new_orders*, returning_customers←returning_orders*, new_revenue, returning_revenue`
  *(module counts ORDERS, not customers — relabel the column header to "orders" or accept as proxy; FLAG minor.)*
- Empty trigger: needs `customer_id`+`order_date`.

**C05 Segment Breakdown** — `C05_segment_breakdown`
- `summary.largest_segment ← summary.top_segment.segment`, `largest_segment_pct ← summary.top_segment.pct`
- `segment_chart[] ← segments[]` : `segment, customers, pct`
- `segment_roster[] ← ❌ NOT EMITTED` (module is aggregate-only, no per-customer roster) → FLAG: hide the "View Segment Roster" drill-down, or extend module to emit a roster.
- Empty trigger: needs `customer_id`+`customer_segment` (often missing → expect empty state).

**P01 Product Ranking** — `P01_product_ranking`
- `summary.top_product ← top_products[0].name`, `worst_product ← bottom_products[0].name`
- `ranking_chart[] ← top_products[]∪bottom_products[]` : `product←name, revenue, type←('top'|'bottom'), rank`
- `catalog_ledger[] ← top_products[]∪bottom_products[]` : `sku←product_id, name, revenue, units, rank`
- Empty trigger: needs `product_id`+`total_amount`.

**P02 Category Performance** — `P02_category_performance`
- `summary.top_category ← summary.top_category.category`
- `summary.top_growth_category ← DERIVE` from `monthly_trend[]` (category with max latest-vs-prior revenue growth); if `monthly_trend==null` → "—"
- `radar_chart[] ← by_category[]` : `category, revenue, volume←units` (units only if quantity present)
- `category_ledger[] ← by_category[]` : `category, revenue, units, pct_of_total←rev_pct`
- Empty trigger: needs `category`+`total_amount`.

**P03 Brand Performance** — `P03_brand_performance`
- `summary.top_brand ← summary.top_brand.brand`, `top_brand_contribution_pct ← summary.top_brand.rev_pct`
- `brand_chart[] ← by_brand[]` : `brand, revenue, rank`
- `brand_ledger[] ← by_brand[]` : `brand, revenue, units ❌ NOT EMITTED→use orders, avg_item_value ❌ NOT EMITTED→drop or "—"`
- Empty trigger: needs `brand`+`total_amount` (brand often missing → expect empty state).

**P05 Stock Health** — `P05_stock_health`
- `summary.below_minimum ← summary.low_count` (+ optionally `out_of_stock_count`)
- `summary.overstock_value ← DERIVE` = Σ `overstocked[].total_revenue` (proxy; module emits no true value) — FLAG label as approximate, or "—" if total_amount absent
- `stock_chart[] ← critical[]∪overstocked[]` : `product←name, current_stock←stock_qty, reorder_point←reorder_level`
- `stock_ledger[] ← critical[]∪overstocked[]` : `sku←product_id, name, current_stock←stock_qty, reorder_point←reorder_level, status`
- Empty trigger: needs `product_id`+`stock_qty`.

### Tier B — remap + derive/pivot

**A24 Basket Recommendations** — `A24_basket_recommendations`
- `summary.highest_match_rule ← DERIVE` = `anchor_name → recommendations[0].recommendations[0].name`
- `summary.highest_match_pct ← DERIVE` = top rec `confidence*100`
- `summary.catalog_coverage_pct ← DERIVE` = `recommendations_built_for / summary.n_unique_products * 100`
- `summary.est_upsell_value ← ❌ NOT EMITTED` (no bundle value) → FLAG: drop the KPI, or extend module to emit avg bundle value.
- `top_rules[] ← DERIVE from recommendations[]` : `antecedent←anchor_name, consequent←rec.name, probability_pct←rec.confidence*100` (`avg_bundle_value ❌`)
- `recommendation_ledger[] ← FLATTEN recommendations[].recommendations[]` : `trigger_sku←anchor_product_id, recommend_sku←product_id, confidence, lift`
- Empty trigger: needs `order_id`+`product_id`; also empties when no multi-item baskets (`warning` set).

**A26 Sentiment × LTV** — `A26_sentiment_ltv`
- `summary.avg_ltv_happy ← summary.avg_ltv_positive`, `avg_ltv_unhappy ← summary.avg_ltv_negative`
- `summary.ltv_multiplier ← DERIVE` = `avg_ltv_positive / avg_ltv_negative` (guard ÷0)
- `summary.correlation_r ← summary.pearson_correlation`
- `scatter_plot[] ← UNION happy_high_value[]+angry_high_value[]` : `sentiment_score←avg_sentiment, ltv←lifetime_value`
- `tiers[] ← by_sentiment[]` : `tier←sentiment, customers, avg_ltv` (`repeat_rate_pct/return_rate_pct ❌ NOT EMITTED` → drop or "—")
- Empty trigger: needs `comment_text`+`customer_id`+`total_amount` (comment_text often missing → expect empty state).

**P04 Product Sales Trend** — `P04_product_sales_trend`
- `summary.fastest_growing ← DERIVE` (product with max last-vs-prior-period growth from `series[].weekly[]`)
- `summary.mom_growth_pct ← DERIVE` (that product's growth)
- `trend_chart[] ← PIVOT series[].weekly[]` from long→wide: `{ month←week, [productName]: revenue }`
- `velocity_ledger[] ← DERIVE per series[]` : `sku←product_id, name, last_month_units, this_month_units, mom_growth_pct` (units need quantity; else use revenue and relabel)
- Empty trigger: needs `product_id`+`total_amount`+`order_date`.

**P06 Return Heatmap** — `P06_return_heatmap`
- `summary.worst_category ← DERIVE` = category with max `return_rate_pct` in `heatmap[]` (if `heatmap==null` → "—")
- `summary.total_returned_units ← summary.n_returns`
- `heatmap_scatter[] ← AGG heatmap[] by category` : `category, volume←Σorders, return_rate_pct` (fallback to `hot_products[]`)
- `returns_ledger[] ← hot_products[]` : `sku←product_id, name, units_sold←orders, returns, return_rate_pct`
- Empty trigger: needs `product_id`+`return_flag` (+`category`+`order_date` for heatmap; `warning` notes when heatmap unavailable).

**P07 Price vs Volume** — `P07_price_volume`
- `summary.sweet_spot ← DERIVE`, `highest_grossing_band ← DERIVE` (bucket `products[]` into price bands, pick band by best volume / max revenue)
- `elasticity_scatter[] ← products[]` : `product←name, price←avg_unit_price, volume←total_units`
- `elasticity_ledger[] ← DERIVE` (group `products[]` into price bands): `price_band, total_units←Σ, total_revenue←Σ`
- Empty trigger: needs `product_id`+`unit_price`+`quantity`.

### Tier C — real gap (needs your decision; default given)

**A23 Product Lifecycle** — `A23_product_lifecycle`
Module is **stage-oriented** (weeks_alive, velocity, stage); widget wants
growth%/revenue_loss/stock/recommendation.
- `summary.total_products ← summary.n_products`
- `summary.in_decline ← DERIVE` = count in `by_stage[]` where stage is the declining stage
- `scatter_plot[] ← top_by_revenue[]` : `days_active←weeks_alive*7, stage, monthly_revenue←total_revenue (proxy)`; `mom_growth_pct ❌ NOT EMITTED`
- `declining_products[] ← examples_per_stage["Declining"] / filter top_by_revenue by stage` : has `product_id,name,category,velocity` but `stock_qty ❌, mom_growth_pct ❌, revenue_loss ❌, recommendation ❌`
- **DECISION (default):** re-map the widget to the module's stage model
  (show stage distribution + velocity-based "declining" list), dropping the
  4 non-emitted fields. **Alternative:** extend the module to compute MoM
  growth + revenue_loss + join stock_qty.

**A25 Stockout Risk** — `A25_stockout_risk`
- FIX BUG first: `fmt()` → `formatMoney()` (lines 81, 203).
- `summary.high_risk_items ← summary.critical_count`
- `summary.lost_revenue_exposure ← ❌ NOT EMITTED` → FLAG drop KPI or extend module.
- `reorder_ledger[] ← critical_products[]` : `days_to_zero←days_to_stockout, stock_qty, velocity_per_day, reorder_level`; `suggested_reorder_qty ❌, supplier ❌`
- `burn_down_sample[] ← ❌ NOT EMITTED` (no burn-down timeseries) → FLAG drop the burn-down chart, or extend module.
- **DECISION (default):** re-map to days_to_stockout + tier counts; drop
  burn-down chart, lost-revenue KPI, supplier/suggested-qty columns.
- Empty trigger: needs `product_id`+`quantity`+`stock_qty`.

**C01 Demographics** — `C01_demographics`
Module emits **marginal** age & gender distributions only; widget wants an
age×gender **cross-tab** + per-customer roster.
- FIX BUG: `fmt(item.total_spend)` → `formatMoney()` (line 248).
- `summary.avg_age ← age_stats.avg_age` (guard null)
- `summary.top_cohort ← DERIVE` = top bucket of `age_distribution[]` (or gender) → `{name, pct}`
- `demographics_chart[] ← ❌ cross-tab NOT EMITTED` (only marginals exist) → FLAG: render two separate charts (`age_distribution[]` + `gender_distribution[]`) instead of male/female/unknown-by-age, OR extend module to cross-tab.
- `audience_roster[] ← ❌ NOT EMITTED` → FLAG hide roster drill-down or extend module.
- **DECISION (default):** show the two marginal charts; drop the roster.
- Empty trigger: needs `gender` OR `age`/`birth_date` (often missing → expect empty state).

**C06 Activity Timeline** — `C06_activity_timeline`
Module computes **purchase cadence** (orders-per-customer, inter-purchase days);
widget wants a **day-of-week × hour heatmap**.
- FIX BUG: `fmt(row.aov)` → `formatMoney()` (line 248).
- `summary.peak_day / peak_hour ← ❌ NOT EMITTED`
- `heatmap_chart[] ← ❌ NOT EMITTED`, `time_ledger[] ← ❌ NOT EMITTED`
- Available instead: `summary.{one_timer_pct,repeat_customer_pct}`,
  `orders_per_customer_distribution[]`, `inter_purchase_stats{mean_days,median_days,p90_days}`, `top_customer_timelines[]`.
- **DECISION (needed):** EITHER (default) re-skin the widget as a "purchase
  cadence" view (distribution bars + inter-purchase stat + top timelines) — the
  module's real output — OR extend the module to emit a day/hour heatmap (note:
  hour-of-day needs a timestamp; most CSVs carry date only, so a day-of-week
  heatmap is the realistic ceiling).
- Empty trigger: needs `customer_id`+`order_date`.

## 6. Shared/global changes

- **`fmt()` → `formatMoney()`** in A25, C01, C06 (the only "hit a snag" caused by
  a hard bug rather than shape).
- **Guard helpers** — add `num(x,digits=0)`, `pct(x)`, `money(x,ccy)` (wrapping
  `formatMoney`) returning `"—"` for null/NaN. Put in
  `frontend/src/lib/widgets/format.ts` (new) or reuse `@/lib/currency`; import in
  all 17 widgets. No more bare `.toFixed()/.toLocaleString()` on raw fields.
- **Empty-state pattern** — a shared `<WidgetEmpty message={raw.warning ?? default}/>`
  so missing-column modules show a clean reason, not a snag.
- **Normalizer location** — keep each `normalize()` local to its widget file
  (one source of truth per widget); shared helpers only for formatting/guards.
- **No change** to `WidgetRenderer.tsx` registry, the store, the API client, or
  any worker module (unless a Tier-C FLAG is resolved as "extend module").

## 7. Files the coder will touch

- 17 widget components: `frontend/src/components/dashboard/widgets/{A23ProductLifecycle, A24BasketRecommendations, A25StockoutRisk, A26SentimentLtv, C01Demographics, C02TopCustomers, C03GeoDistribution, C04NewVsReturning, C05SegmentBreakdown, C06ActivityTimeline, P01ProductRanking, P02CategoryPerformance, P03BrandPerformance, P04ProductSalesTrend, P05StockHealth, P06ReturnHeatmap, P07PriceVsVolume}.tsx`
- New: `frontend/src/lib/widgets/format.ts` (guard helpers) + a small `WidgetEmpty` component.
- Reference only (do not edit): the module files in `worker/tasks/analytics/` for
  exact output keys; `MODULE_FULL_AUDIT.md` for the column-desync context.

## 8. Decisions to confirm before/while coding (the Tier-C + ❌ FLAGs)

For each "❌ NOT EMITTED" field the default is **drop/derive on the frontend**
(no backend change). If you'd rather keep the richer fixture UX, the alternative
is **extend the specific module** (a separate, larger task). The fields in
question: A23 (mom_growth_pct, revenue_loss, stock_qty, recommendation),
A24 (est_upsell_value, avg_bundle_value), A25 (lost_revenue_exposure,
burn_down_sample, suggested_reorder_qty, supplier), A26 (repeat/return rate),
C01 (age×gender cross-tab, audience_roster), C05 (segment_roster),
C06 (day/hour heatmap), P03 (units, avg_item_value).

## 9. Deferred

- Validation & testing methodology — you will define this; not in this plan.
- Any rework of A01–A22, the pipeline, or analytics math.
