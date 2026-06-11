# InsightX — Full Module Audit (logic + frontend visual)

Per module: `schema.py`-declared Required/Optional columns (the list that ACTUALLY drives what gets loaded — the module-file `@register` cols are ignored by the live pipeline, see `_base.py`), each field's meaning/type, columns the **code truly reads**, divergences, live output keys, and the frontend widget.

**Legend:** ⛔ structural desync (code reads it, schema.py doesn't load it → empty/missing section) · 💵 `net_amount` not loaded → silently falls back to gross `total_amount` · 📦 widget renders a static MOCK json, not live data.


---
## A-Series · Transaction

### A01_revenue_summary — Revenue Summary
*Total revenue breakdown by region, period, and category* · widget `A01RevenueSummary.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | `net_amount` | Net Amount | numeric |
| Optional | `discount_amount` | Discount Amount | numeric |
| Optional | `currency` | Currency | string |
| Optional | `region` | Region | string |

- **Live output:** `summary`=obj, `top_days`=10, `by_period`={daily:548,weekly:79,monthly:19}, `by_region`=4, `by_currency`=1, `discount_summary`=obj

### A02_rfm_scoring — RFM Scoring
*Recency, Frequency, Monetary scoring per customer* · widget `A02RfmScoring.tsx` · chart **Nivo**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `customer_id` | Customer ID | string |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | `order_id` | Order ID | string |
| Optional | `net_amount` | Net Amount | numeric |

- **Live output:** `summary`=obj, `segments`=10, `all_segments`=obj, `top_customers`=1500, `score_distribution`=obj

### A03_market_basket — Market Basket Analysis
*Association rules — products bought together* · widget `A03MarketBasket.tsx` · chart **custom/CSS**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_id` | Order ID | string |
| **Required** | `product_id` | Product ID | string |
| Optional | `total_amount` | Total Amount | numeric |
| Optional | `net_amount` | Net Amount | numeric |
| Optional | `quantity` | Quantity | numeric |
| Optional | `product_name` | Product Name | string |

- **Live output:** `summary`=obj, `top_pairs`=25, `top_triples`=EMPTY, `top_products`=20
- **EMPTY sections:** `top_triples`

### A04_gross_margin — Gross Margin Analysis
*Profit margin per product and category* · widget `A04GrossMargin.tsx` · chart **Recharts** · 📦 a04_loss_makers.json

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `cost_amount` | Cost / COGS | numeric |
| Optional | `product_id` | Product ID | string |
| Optional | `category` | Category | string |

- ⛔ **Code reads, schema.py won't load:** `order_date`, `region`, `product_name`, `brand`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `by_brand`=EMPTY, `by_period`={monthly:EMPTY}, `by_region`=EMPTY, `by_category`=6, `loss_makers`=EMPTY, `margin_distribution`=obj, `top_margin_products`=20
- **EMPTY sections:** `by_brand`, `by_period`, `by_region`, `loss_makers`
- 📦 **Frontend MOCK data:** a04_loss_makers.json (ignores live store)

### A05_cohort_retention — Cohort Retention
*Monthly cohort retention heatmap* · widget `A05CohortRetention.tsx` · chart **Recharts** · 📦 a05_churn_roster.json

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `customer_id` | Customer ID | string |
| Optional | `registration_date` | Registration Date | date |

- **Live output:** `summary`=obj, `cohort_matrix`=19, `best_cohort_m3`=obj, `worst_cohort_m3`=obj, `avg_retention_curve`=19
- 📦 **Frontend MOCK data:** a05_churn_roster.json (ignores live store)

### A06_geographic_revenue — Geographic Revenue
*Revenue aggregated by region and country* · widget `A06GeographicRevenue.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `region` | Region | string |
| Optional | `customer_city` | City | string |
| Optional | `country` | Country | string |
| Optional | `country_code` | Country Code | string |

- ⛔ **Code reads, schema.py won't load:** `order_date`, `customer_id`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `by_city`=20, `summary`=obj, `by_region`=4, `by_country`=13, `geo_points`=EMPTY, `region_trend`={monthly:EMPTY}
- **EMPTY sections:** `geo_points`, `region_trend`

### A07_abc_classification — ABC Tier Classification
*Pareto product revenue classification* · widget `A07AbcClassification.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `product_id` | Product ID | string |
| Optional | `category` | Category | string |

- ⛔ **Code reads, schema.py won't load:** `quantity`, `product_name`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `by_tier`=3, `summary`=obj, `products`=54, `all_tiers`=obj, `by_category`=6, `pareto_curve`=100

### A08_aov_trends — Average Order Value Trends
*AOV over time — daily, weekly, monthly* · widget `A08AverageOrderValue.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | _(none)_ | | |

- ⛔ **Code reads, schema.py won't load:** `customer_id`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `by_dow`=7, `summary`=obj, `by_period`={daily:548,weekly:79,monthly:19}, `top_aov_days`=10, `by_month_of_year`=12, `new_vs_returning`=scalar

### A09_top_n_products — Top N Products
*Ranked products and categories by revenue* · widget `A09TopProducts.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `product_id` | Product ID | string |
| Optional | `quantity` | Quantity | numeric |
| Optional | `product_name` | Product Name | string |
| Optional | `category` | Category | string |

- ⛔ **Code reads, schema.py won't load:** `order_id`, `order_date`, `customer_id`, `cost_amount`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `top_by_aov`=20, `top_by_margin`=scalar, `top_by_orders`=20, `top_by_revenue`=20, `top_by_quantity`=20, `bottom_by_revenue`=20

### A10_customer_lifetime — Customer Lifetime Stats
*CLV distribution and average lifetime value* · widget `A10CustomerLifetimeValue.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `customer_id` | Customer ID | string |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | `order_date` | Order Date | date |

- ⛔ **Code reads, schema.py won't load:** `order_id`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `top_spenders`=20, `lifespan_tiers`=obj, `spend_distribution`=8, `lifespan_distribution`=7

### A11_order_status — Order Status Distribution
*Breakdown of orders by status* · widget `A11OrderStatus.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `status` | Order Status | string |
| Optional | _(none)_ | | |

- ⛔ **Code reads, schema.py won't load:** `order_date`, `total_amount`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `by_status`=6, `by_category`=3, `monthly_trend`=scalar

### A12_discount_impact — Discount Impact Analysis
*How discounts affect revenue and volume* · widget `A12DiscountImpact.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `discount_amount` | Discount Amount | numeric |
| Optional | `net_amount` | Net Amount | numeric |

- ⛔ **Code reads, schema.py won't load:** `order_date`, `product_id`, `product_name`, `category`
- **Live output:** `summary`=obj, `comparison`=obj, `by_category`=scalar, `distribution`=5, `monthly_trend`=scalar, `top_discounted_products`=scalar

### A13_growth_rates — Period Growth Rates
*MoM, QoQ, YoY revenue growth rates* · widget `A13GrowthRates.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | `net_amount` | Net Amount | numeric |

- **Live output:** `monthly`=19, `summary`=obj, `quarterly`=7, `yoy_summary`=obj

### A14_acquisition_channel — Acquisition by Channel
*Revenue and customer count by source* · widget `A14AcquisitionChannel.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `customer_id` | Customer ID | string |
| **Required** | `acquisition_channel` | Acquisition Channel | string |
| Optional | `total_amount` | Total Amount | numeric |

- ⛔ **Code reads, schema.py won't load:** `order_id`, `order_date`, `customer_segment`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `by_channel`=8, `channel_x_segment`=scalar, `monthly_acquisition`=scalar

### A15_prophet_forecast — Revenue Forecasting (Prophet)
*30/60/90-day revenue forecast* · widget `A15RevenueForecast.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | _(none)_ | | |

- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `history`=548, `summary`=obj, `forecast`=180, `components`=obj

### A16_anomaly_detection — Anomaly Detection
*Detect outlier orders using Isolation Forest* · widget `A16AnomalyDetection.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | _(none)_ | | |

- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `anomalies`=29, `iqr_bounds`=obj, `monthly_anomaly_counts`=19

### A17_clv_prediction — CLV Prediction (BG/NBD)
*BG/NBD CLV prediction* · widget `A17CLVPrediction.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `customer_id` | Customer ID | string |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | _(none)_ | | |

- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `horizons`=obj, `top_customers`=20, `clv_distribution`=8

### A18_sentiment_analysis — Sentiment Analysis (BERT)
*Comment sentiment classification* · widget `A18SentimentAnalysis.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `comment_text` | Review / Comment | string |
| Optional | _(none)_ | | |

- ⛔ **Code reads, schema.py won't load:** `product_id`, `category`
- **Live output:** `summary`=obj, `by_product`=scalar, `by_category`=scalar, `top_negative`=10, `top_positive`=10, `score_distribution`=5

### A19_customer_segmentation — Customer Segmentation
*K-Means clustering on RFM features* · widget `A19CustomerSegmentation.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `customer_id` | Customer ID | string |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | `customer_segment` | Customer Segment | string |

- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `clusters`=4, `top_customers_per_cluster`=4

### A20_churn_prediction — Churn Risk Prediction
*Logistic regression churn scoring* · widget `A20ChurnPrediction.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `customer_id` | Customer ID | string |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | _(none)_ | | |

- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `top_at_risk`=25, `risk_buckets`=4, `feature_importance`=6

### A21_return_rate — Return Rate Analysis
*Return rates per product and category* · widget `A21ReturnRate.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `product_id` | Product ID | string |
| **Required** | `return_flag` | Return Flag | boolean |
| Optional | `total_amount` | Total Amount | numeric |

- ⛔ **Code reads, schema.py won't load:** `order_date`, `product_name`, `category`
- **Live output:** `summary`=obj, `by_category`=scalar, `distribution`=5, `monthly_trend`=scalar, `highest_return_products`=20, `lowest_eligible_products`=20

### A22_fulfillment_sla — Fulfillment SLA Analysis
*Delivery time distribution and compliance* · widget `A22FulfillmentSla.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `delivery_days` | Delivery Days | numeric |
| Optional | `status` | Order Status | string |

- ⛔ **Code reads, schema.py won't load:** `order_date`, `product_id`, `region`, `country`
- **Live output:** `summary`=obj, `by_region`=scalar, `by_status`=4, `distribution`=6, `worst_orders`=15, `monthly_trend`=scalar

### A23_product_lifecycle — Product Life-Cycle Decay
*Product sales velocity over time* · widget `A23ProductLifecycle.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `product_id` | Product ID | string |
| Optional | `quantity` | Quantity | numeric |
| Optional | `product_status` | Product Status | boolean |

- ⛔ **Code reads, schema.py won't load:** `product_name`, `category`
- **Live output:** `summary`=obj, `by_stage`=3, `top_by_revenue`=20, `examples_per_stage`={growth:2,decline:5,maturity:5}

### A24_basket_recommendations — Market Basket Recommendations
*Product recommendations based on co-occurrence* · widget `A24BasketRecommendations.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_id` | Order ID | string |
| **Required** | `product_id` | Product ID | string |
| **Required** | `quantity` | Quantity | numeric |
| Optional | `product_name` | Product Name | string |

- **Live output:** `summary`=obj, `recommendations`=30

### A25_stockout_risk — Stock-Out Risk
*Predicting when products will run out of stock* · widget `A25StockoutRisk.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `product_id` | Product ID | string |
| **Required** | `quantity` | Quantity | numeric |
| **Required** | `stock_qty` | Stock Quantity | numeric |
| Optional | `order_date` | Order Date | date |
| Optional | `reorder_level` | Reorder Level | numeric |

- ⛔ **Code reads, schema.py won't load:** `product_name`, `category`
- **Live output:** `by_tier`=4, `summary`=obj, `all_products`=100, `critical_products`=25

### A26_sentiment_ltv — Sentiment vs. LTV Correlation
*How sentiment impacts long-term spend* · widget `A26SentimentLtv.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `customer_id` | Customer ID | string |
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `comment_text` | Review / Comment | string |
| Optional | `order_date` | Order Date | date |

- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `by_sentiment`=3, `angry_high_value`=EMPTY, `happy_high_value`=5
- **EMPTY sections:** `angry_high_value`


---
## C-Series · Customer

### C01_demographics — Customer Demographics
*Age and gender distribution* · widget `C01Demographics.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | _(OR-condition)_ | | |
| Optional | `gender` | Gender | string |
| Optional | `age` | Age | numeric |
| Optional | `birth_date` | Birth Date | date |

- ⛔ **Code reads, schema.py won't load:** `customer_id`, `total_amount`
- **Live output:** `summary`=obj, `age_stats`=obj, `age_distribution`=7, `gender_distribution`=2, `revenue_by_age_bucket`=scalar

### C02_top_customers — Top Customers by Revenue
*Ranked leaderboard card with spend* · widget `C02TopCustomers.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `customer_id` | Customer ID | string |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | `customer_name` | Customer Name | string |
| Optional | `customer_email` | Customer Email | string |

- ⛔ **Code reads, schema.py won't load:** `order_date`, `region`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `top_customers`=50

### C03_geo_distribution — Customer Geographic Distribution
*Map of where customers are located* · widget `C03GeoDistribution.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `customer_id` | Customer ID | string |
| Optional | `customer_city` | City | string |
| Optional | `region` | Region | string |
| Optional | `country` | Country | string |

- ⛔ **Code reads, schema.py won't load:** `total_amount`, `country_code`
- **Live output:** `by_city`=49, `summary`=obj, `by_region`=4, `by_country`=15

### C04_new_vs_returning — New vs Returning Customers
*Trend line of new acquisitions* · widget `C04NewVsReturning.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `customer_id` | Customer ID | string |
| Optional | `registration_date` | Registration Date | date |

- ⛔ **Code reads, schema.py won't load:** `total_amount`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `monthly_trend`=19

### C05_segment_breakdown — Customer Segment Breakdown
*Pie chart of customer segments* · widget `C05SegmentBreakdown.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `customer_id` | Customer ID | string |
| **Required** | `customer_segment` | Customer Segment | string |
| Optional | `total_amount` | Total Amount | numeric |

- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `segments`=4

### C06_activity_timeline — Customer Activity Timeline
*Per-customer purchase history* · widget `C06ActivityTimeline.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `customer_id` | Customer ID | string |
| **Required** | `total_amount` | Total Amount | numeric |
| Optional | `product_id` | Product ID | string |
| Optional | `status` | Order Status | string |

- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `inter_purchase_stats`=obj, `top_customer_timelines`=15, `orders_per_customer_distribution`=6


---
## P-Series · Product

### P01_product_ranking — Product Revenue Ranking
*Top/bottom performers table* · widget `P01ProductRanking.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `product_id` | Product ID | string |
| Optional | `product_name` | Product Name | string |
| Optional | `category` | Category | string |

- ⛔ **Code reads, schema.py won't load:** `quantity`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `top_products`=25, `bottom_products`=10

### P02_category_performance — Category Performance
*Revenue by category over time* · widget `P02CategoryPerformance.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `category` | Category | string |
| Optional | `order_date` | Order Date | date |
| Optional | `subcategory` | Subcategory | string |

- ⛔ **Code reads, schema.py won't load:** `product_id`, `quantity`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `by_category`=6, `monthly_trend`=95, `by_subcategory`=28

### P03_brand_performance — Brand Performance
*Revenue by brand bar chart* · widget `P03BrandPerformance.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `brand` | Brand | string |
| Optional | `product_id` | Product ID | string |

- ⛔ **Code reads, schema.py won't load:** `order_date`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `summary`=obj, `by_brand`=43, `monthly_trend`=scalar

### P04_product_sales_trend — Product Sales Trend
*Time-series line per product* · widget `P04ProductSalesTrend.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `order_date` | Order Date | date |
| **Required** | `total_amount` | Total Amount | numeric |
| **Required** | `product_id` | Product ID | string |
| Optional | `product_name` | Product Name | string |

- ⛔ **Code reads, schema.py won't load:** `quantity`
- 💵 `net_amount` not loaded → uses gross `total_amount` fallback
- **Live output:** `series`=15, `summary`=obj

### P05_stock_health — Stock Health Dashboard
*Traffic-light stock status* · widget `P05StockHealth.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `product_id` | Product ID | string |
| **Required** | `stock_qty` | Stock Quantity | numeric |
| Optional | `product_name` | Product Name | string |
| Optional | `reorder_level` | Reorder Level | numeric |

- ⛔ **Code reads, schema.py won't load:** `total_amount`, `category`
- **Live output:** `summary`=obj, `critical`=42, `by_status`=4, `overstocked`=18

### P06_return_heatmap — Product Return Heatmap
*Which products get returned most* · widget `P06ReturnHeatmap.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `product_id` | Product ID | string |
| **Required** | `return_flag` | Return Flag | boolean |
| Optional | `product_name` | Product Name | string |
| Optional | `category` | Category | string |

- ⛔ **Code reads, schema.py won't load:** `order_date`
- **Live output:** `heatmap`=scalar, `summary`=obj, `hot_products`=25

### P07_price_volume — Price vs Volume Analysis
*Price sensitivity scatter plot* · widget `P07PriceVsVolume.tsx` · chart **Recharts**

| Role | Column | Field | Type |
|---|---|---|---|
| **Required** | `product_id` | Product ID | string |
| **Required** | `quantity` | Quantity | numeric |
| **Required** | `unit_price` | Unit Price | numeric |
| Optional | `product_name` | Product Name | string |
| Optional | `category` | Category | string |

- ⛔ **Code reads, schema.py won't load:** `total_amount`
- **Live output:** `summary`=obj, `products`=200
