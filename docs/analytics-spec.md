# InsightX — Analytics Spec (inputs, outputs, questions, charts)

This is the working contract for the dashboard build. It maps the **seeded input
columns** to the **39 analytics modules**, and for each module states the **one
business question** it answers, the **headline answer** to surface, the **chart**
that answers it most directly, and the **SMB priority tier** (= build order).

Data source: `scripts/seed_data.py` → `datasets/output/sales_global.csv` +
`datasets/output/sales_mena.csv`. Validation: `worker/run_matrix.py` → **78/78 OK**.

---

## 1. Input data dictionary

Grain: **one row per order line item**. `req` = required by ≥1 module ·
`opt` = optional enrichment · `extra` = realism only (no module reads it).

| Internal column | Meaning | Example | CSV header alias | Used by |
|---|---|---|---|---|
| `order_id` | Order grouping key (multi-line) | `ORD-200001` | Order ID | A03, A24 (req) |
| `order_date` | Order timestamp | `2025-09-17 15:22:00` | Order Date / تاريخ الطلب | A01, A05, A08, A13, A15, A16… (req) |
| `customer_id` | Stable customer key | `C100000` | Customer ID | A02, A10, C-series… (req) |
| `customer_name` | Full name (EN/AR mix) | `Sara Al-Otaibi` | Customer Name / اسم العميل | C02 (opt) |
| `customer_email` | Email derived from name | `sara.otaibi40@gmail.com` | Email | C02 (opt) |
| `customer_phone` | Country-correct phone | `+966 53••••••` | Phone | extra |
| `gender` | Male/Female | `Female` | Gender | C01 (opt) |
| `age` | Age in years | `34` | Age | C01 (opt) |
| `birth_date` | DOB | `1991-04-02` | Birth Date | C01 (opt) |
| `customer_city` | City | `Jeddah` | City | C03, A06 (opt) |
| `region` | Sales region | `Makkah Region` / `EU` | Region / المنطقة | A06 (req), C03 |
| `country` | Country | `Saudi Arabia` | Country | A06, C03 (opt) |
| `country_code` | ISO code | `SA` | Country Code | A06 (opt) |
| `customer_segment` | Tier label | `VIP` | Segment | C05 (req) |
| `loyalty_points` | Points accrued | `239` | Loyalty Points | extra |
| `registration_date` | Signup date | `2025-03-28` | Registration Date | A05, C04 (opt) |
| `acquisition_channel` | Marketing source | `Instagram Ads` | Acquisition Channel | A14 (req) |
| `product_id` | SKU | `SKU-10207` | SKU | A07, A09, P-series… (req) |
| `product_name` | Product title | `Puma Heritage Tee` | Product Name | A09, P01 (opt) |
| `category` | Top category | `Fashion` | Category / الفئة | P02 (req), A04 |
| `subcategory` | Sub-category | `T-Shirts` | Subcategory | P02 (opt) |
| `brand` | Brand | `Puma` | Brand | P03 (req) |
| `product_description` | Short blurb | `…tee by Puma.` | Description | extra |
| `product_status` | Listing state | `active` | Product Status | A23 (opt) |
| `stock_qty` | On-hand units | `415` | Stock Qty | P05 (req), A25 |
| `reorder_level` | Reorder point | `89` | Reorder Level | P05, A25 (opt) |
| `supplier` | Vendor | `Apex Trading` | Supplier | extra |
| `unit_price` | Price per unit | `49.16` | Unit Price | P07 (req) |
| `quantity` | Units in line | `2` | Qty / الكمية | A03, P07 (req) |
| `total_amount` | Gross line total | `98.32` | Total Amount / المبلغ الإجمالي | almost all (req) |
| `discount_amount` | Discount on line | `12.00` | Discount | A12 (req) |
| `net_amount` | total − discount | `86.32` | Net Amount | A01, A12 (opt) |
| `cost_amount` | COGS for line | `47.94` | Cost | A04 (req) |
| `currency` | ISO 4217 | `SAR` | Currency | A01 (opt) |
| `status` | Order status | `delivered` | Order Status / حالة الطلب | A11 (req) |
| `return_flag` | Returned? | `Yes`/`No` | Returned | A21, P06 (req) |
| `delivery_days` | Days to deliver | `3` | Delivery Days | A22 (req) |
| `payment_method` | Pay method | `mada` | Payment Method | extra |
| `comment_text` | Review (EN/AR, ~order-level) | `منتج ممتاز…` | Review / التعليق | A18, A26 (req) |

---

## 2. Output map — question → answer → chart (by SMB tier)

For each module: the **question** it answers, the **headline answer** (KPI to show
big), the **primary chart**, and the **key output fields** that feed it.

### Tier 1 — core (build first; default home widgets)

| Module | Question it answers | Headline answer | Primary chart | Key output fields |
|---|---|---|---|---|
| **A01** Revenue Summary | How much are we making and when? | Total revenue + daily avg | Area line over time | `summary.total`, `by_period.daily[]` |
| **A08** AOV Trends | Are baskets getting bigger or smaller? | Current AOV + trend arrow | Line w/ 30d vs prior | `summary.overall_aov`, `by_period`, `aov_change_pct` |
| **A13** Growth Rates | Are we growing month over month? | MoM % + CMGR | Bar (MoM%) + line | `monthly[].mom_pct`, `summary.cmgr_pct` |
| **A09** Top-N Products | What sells best? | #1 product + its revenue | Horizontal bar (top 10) | `top_by_revenue[]` |
| **A02** RFM Scoring | Who are my best/at-risk customers? | # Champions, # At-Risk | Segment treemap/bars | `segments[]`, `top_customers[]` |
| **A10** Customer Lifetime | What's a customer worth? | Avg LTV + repeat % | Spend distribution bars | `summary.avg_lifetime_value`, `spend_distribution[]` |
| **A15** Forecast | What will revenue be next 30–90d? | 90-day forecast total | Line: history + forecast band | `forecast[]`, `history[]`, `summary.*_forecast` |
| **C04** New vs Returning | Am I acquiring or retaining? | New vs returning split | Stacked area over months | `summary`, `monthly_trend[]` |
| **A11** Order Status | How healthy is fulfillment? | Success rate %, revenue at risk | Donut by status | `by_status[]`, `summary.success_rate_pct` |
| **P01** Product Ranking | Best & worst products? | Top/bottom performer | Ranked table + bars | `top_products[]`, `bottom_products[]` |

### Tier 2 — operational

| Module | Question | Headline answer | Primary chart | Key fields |
|---|---|---|---|---|
| **A04** Gross Margin | Are we actually profitable? | Gross margin % | Margin distribution + by-category bars | `summary.gross_margin_pct`, `by_category[]` |
| **A07** ABC Classification | Which products drive 80%? | % products = A tier | Pareto curve | `pareto_curve[]`, `by_tier[]` |
| **A06** Geographic Revenue | Where does revenue come from? | Top region + share | Map / region bars | `by_region[]`, `by_country[]` |
| **A12** Discount Impact | Do discounts pay off? | Discounted vs full-price AOV | Comparison bars | `comparison`, `summary.discount_pct_of_gross` |
| **A21** Return Rate | What's getting returned? | Overall return rate % | Bars by product/category | `summary.overall_return_rate_pct`, `highest_return_products[]` |
| **A22** Fulfillment SLA | Are we delivering on time? | SLA compliance %, p90 days | Delivery-time histogram | `summary.sla_compliance_pct`, `distribution[]` |
| **P05** Stock Health | What needs reordering? | # out-of-stock + # low | Traffic-light status bars | `by_status[]`, `critical[]` |
| **A25** Stockout Risk | What runs out next? | # critical SKUs | Risk-tier bars + table | `by_tier[]`, `critical_products[]` |
| **C02** Top Customers | Who spends the most? | Top customer + top-10 share | Leaderboard table | `top_customers[]`, `summary.top_10_pct_share` |
| **A20** Churn Prediction | Who's about to leave? | Avg churn risk, # critical | Risk-bucket bars | `risk_buckets[]`, `top_at_risk[]` |

### Tier 3 — advanced / ML / niche

| Module | Question | Headline answer | Primary chart | Key fields |
|---|---|---|---|---|
| **A03** Market Basket | What's bought together? | Top product pair | Network / pair bars | `top_pairs[]` (lift, confidence) |
| **A24** Basket Recommendations | What to recommend? | "Customers also bought…" | Per-product reco list | `recommendations[]` |
| **A05** Cohort Retention | Do customers come back? | M1/M3 retention % | Cohort heatmap | `cohort_matrix[]` |
| **A14** Acquisition Channel | Which channel is best? | Best channel by LTV | Channel bars (rev/AOV/LTV) | `by_channel[]` |
| **A16** Anomaly Detection | Any unusual days? | # anomalies, most extreme | Line w/ flagged points | `anomalies[]` |
| **A17** CLV Prediction | Predicted future value? | Total predicted CLV (90/180/365) | Horizon bars + top table | `horizons{}`, `top_customers[]` |
| **A18** Sentiment Analysis | How do customers feel? | Positive % | Sentiment donut + samples | `summary.positive_pct`, `top_positive/negative[]` |
| **A19** Customer Segmentation | Natural customer groups? | # clusters + labels | RFM scatter / cluster cards | `clusters[]` (centroid) |
| **A23** Product Lifecycle | Which products are dying? | # in decline | Stage breakdown bars | `by_stage[]`, `top_by_revenue[]` |
| **A26** Sentiment × LTV | Do happy customers spend more? | Correlation + lift % | Scatter sentiment vs LTV | `summary.pearson_correlation`, `by_sentiment[]` |
| **C01** Demographics | Who are my customers? | Age/gender split | Age histogram + gender donut | `age_distribution`, `gender_distribution` |
| **C03** Geo Distribution | Where are customers located? | Top city/region | Map / region bars | `by_region[]`, `by_city[]` |
| **C05** Segment Breakdown | Segment mix? | Largest segment | Pie of segments | `segments[]` |
| **C06** Activity Timeline | Purchase cadence? | Repeat rate, inter-purchase days | Orders-per-customer bars | `orders_per_customer_distribution[]` |
| **P02** Category Performance | Best categories? | Top category + top-3 share | Category bars + trend | `by_category[]`, `monthly_trend[]` |
| **P03** Brand Performance | Best brands? | Top brand + concentration | Brand bars | `by_brand[]`, `summary.herfindahl_index` |
| **P04** Product Sales Trend | Per-product trajectory? | # products charted | Multi-line weekly | `series[]` |
| **P06** Return Heatmap | Where do returns cluster? | Highest-return product | Category×month heatmap | `hot_products[]`, `heatmap` |
| **P07** Price vs Volume | Price sensitivity? | Elasticity correlation | Scatter price vs qty | `summary.elasticity_correlation`, `products[]` |

---

## 3. Chart build loop (Phase 4)

For each module, one at a time, in tier order:
1. Read its **real output JSON** from the seeded data.
2. Confirm **question + headline answer**.
3. Build the widget (replace its placeholder), wire to `analyticsApi.get(key)`.
4. Verify against seeded data **and** the empty/warning state.
5. Review → next module.
