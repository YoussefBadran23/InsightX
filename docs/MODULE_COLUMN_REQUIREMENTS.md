# InsightX — Per-Module Column Requirements

For every analytics module: the **Required** columns (must be mapped or the module won't run) and **Optional** columns (enrich the output if present). Each column is shown as `internal_name (Field)`.


## A-Series · Transaction

### A01_revenue_summary — Revenue Summary

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `total_amount` | Total Amount |
| Optional | `net_amount` | Net Amount |
| Optional | `discount_amount` | Discount Amount |
| Optional | `currency` | Currency |
| Optional | `region` | Region |

### A02_rfm_scoring — RFM Scoring

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `customer_id` | Customer ID |
| **Required** | `total_amount` | Total Amount |
| Optional | `order_id` | Order ID |
| Optional | `net_amount` | Net Amount |

### A03_market_basket — Market Basket Analysis

| Role | Column | Field |
|---|---|---|
| **Required** | `order_id` | Order ID |
| **Required** | `product_id` | Product ID |
| Optional | `total_amount` | Total Amount |
| Optional | `net_amount` | Net Amount |
| Optional | `quantity` | Quantity |
| Optional | `product_name` | Product Name |

### A04_gross_margin — Gross Margin Analysis

| Role | Column | Field |
|---|---|---|
| **Required** | `total_amount` | Total Amount |
| **Required** | `cost_amount` | Cost / COGS |
| Optional | `product_id` | Product ID |
| Optional | `category` | Category |

### A05_cohort_retention — Cohort Retention

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `customer_id` | Customer ID |
| Optional | `registration_date` | Registration Date |

### A06_geographic_revenue — Geographic Revenue

| Role | Column | Field |
|---|---|---|
| **Required** | `total_amount` | Total Amount |
| **Required** | `region` | Region |
| Optional | `customer_city` | City |
| Optional | `country` | Country |
| Optional | `country_code` | Country Code |

### A07_abc_classification — ABC Tier Classification

| Role | Column | Field |
|---|---|---|
| **Required** | `total_amount` | Total Amount |
| **Required** | `product_id` | Product ID |
| Optional | `category` | Category |

### A08_aov_trends — Average Order Value Trends

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `total_amount` | Total Amount |
| Optional | _(none)_ | |

### A09_top_n_products — Top N Products

| Role | Column | Field |
|---|---|---|
| **Required** | `total_amount` | Total Amount |
| **Required** | `product_id` | Product ID |
| Optional | `quantity` | Quantity |
| Optional | `product_name` | Product Name |
| Optional | `category` | Category |

### A10_customer_lifetime — Customer Lifetime Stats

| Role | Column | Field |
|---|---|---|
| **Required** | `customer_id` | Customer ID |
| **Required** | `total_amount` | Total Amount |
| Optional | `order_date` | Order Date |

### A11_order_status — Order Status Distribution

| Role | Column | Field |
|---|---|---|
| **Required** | `status` | Order Status |
| Optional | _(none)_ | |

### A12_discount_impact — Discount Impact Analysis

| Role | Column | Field |
|---|---|---|
| **Required** | `total_amount` | Total Amount |
| **Required** | `discount_amount` | Discount Amount |
| Optional | `net_amount` | Net Amount |

### A13_growth_rates — Period Growth Rates

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `total_amount` | Total Amount |
| Optional | `net_amount` | Net Amount |

### A14_acquisition_channel — Acquisition by Channel

| Role | Column | Field |
|---|---|---|
| **Required** | `customer_id` | Customer ID |
| **Required** | `acquisition_channel` | Acquisition Channel |
| Optional | `total_amount` | Total Amount |

### A15_prophet_forecast — Revenue Forecasting (Prophet)

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `total_amount` | Total Amount |
| Optional | _(none)_ | |

### A16_anomaly_detection — Anomaly Detection

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `total_amount` | Total Amount |
| Optional | _(none)_ | |

### A17_clv_prediction — CLV Prediction (BG/NBD)

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `customer_id` | Customer ID |
| **Required** | `total_amount` | Total Amount |
| Optional | _(none)_ | |

### A18_sentiment_analysis — Sentiment Analysis (BERT)

| Role | Column | Field |
|---|---|---|
| **Required** | `comment_text` | Review / Comment |
| Optional | _(none)_ | |

### A19_customer_segmentation — Customer Segmentation

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `customer_id` | Customer ID |
| **Required** | `total_amount` | Total Amount |
| Optional | `customer_segment` | Customer Segment |

### A20_churn_prediction — Churn Risk Prediction

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `customer_id` | Customer ID |
| **Required** | `total_amount` | Total Amount |
| Optional | _(none)_ | |

### A21_return_rate — Return Rate Analysis

| Role | Column | Field |
|---|---|---|
| **Required** | `product_id` | Product ID |
| **Required** | `return_flag` | Return Flag |
| Optional | `total_amount` | Total Amount |

### A22_fulfillment_sla — Fulfillment SLA Analysis

| Role | Column | Field |
|---|---|---|
| **Required** | `delivery_days` | Delivery Days |
| Optional | `status` | Order Status |

### A23_product_lifecycle — Product Life-Cycle Decay

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `total_amount` | Total Amount |
| **Required** | `product_id` | Product ID |
| Optional | `quantity` | Quantity |
| Optional | `product_status` | Product Status |

### A24_basket_recommendations — Market Basket Recommendations

| Role | Column | Field |
|---|---|---|
| **Required** | `order_id` | Order ID |
| **Required** | `product_id` | Product ID |
| **Required** | `quantity` | Quantity |
| Optional | `product_name` | Product Name |

### A25_stockout_risk — Stock-Out Risk

| Role | Column | Field |
|---|---|---|
| **Required** | `product_id` | Product ID |
| **Required** | `quantity` | Quantity |
| **Required** | `stock_qty` | Stock Quantity |
| Optional | `order_date` | Order Date |
| Optional | `reorder_level` | Reorder Level |

### A26_sentiment_ltv — Sentiment vs. LTV Correlation

| Role | Column | Field |
|---|---|---|
| **Required** | `customer_id` | Customer ID |
| **Required** | `total_amount` | Total Amount |
| **Required** | `comment_text` | Review / Comment |
| Optional | `order_date` | Order Date |


## C-Series · Customer

### C01_demographics — Customer Demographics
> ⚠️ Requires at least ONE of: gender, age, birth_date

| Role | Column | Field |
|---|---|---|
| **Required** | _(none — see note)_ | |
| Optional | `gender` | Gender |
| Optional | `age` | Age |
| Optional | `birth_date` | Birth Date |

### C02_top_customers — Top Customers by Revenue

| Role | Column | Field |
|---|---|---|
| **Required** | `customer_id` | Customer ID |
| **Required** | `total_amount` | Total Amount |
| Optional | `customer_name` | Customer Name |
| Optional | `customer_email` | Customer Email |

### C03_geo_distribution — Customer Geographic Distribution
> ⚠️ Requires customer_id AND (customer_city OR region)

| Role | Column | Field |
|---|---|---|
| **Required** | `customer_id` | Customer ID |
| Optional | `customer_city` | City |
| Optional | `region` | Region |
| Optional | `country` | Country |

### C04_new_vs_returning — New vs Returning Customers

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `customer_id` | Customer ID |
| Optional | `registration_date` | Registration Date |

### C05_segment_breakdown — Customer Segment Breakdown

| Role | Column | Field |
|---|---|---|
| **Required** | `customer_id` | Customer ID |
| **Required** | `customer_segment` | Customer Segment |
| Optional | `total_amount` | Total Amount |

### C06_activity_timeline — Customer Activity Timeline

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `customer_id` | Customer ID |
| **Required** | `total_amount` | Total Amount |
| Optional | `product_id` | Product ID |
| Optional | `status` | Order Status |


## P-Series · Product

### P01_product_ranking — Product Revenue Ranking

| Role | Column | Field |
|---|---|---|
| **Required** | `total_amount` | Total Amount |
| **Required** | `product_id` | Product ID |
| Optional | `product_name` | Product Name |
| Optional | `category` | Category |

### P02_category_performance — Category Performance

| Role | Column | Field |
|---|---|---|
| **Required** | `total_amount` | Total Amount |
| **Required** | `category` | Category |
| Optional | `order_date` | Order Date |
| Optional | `subcategory` | Subcategory |

### P03_brand_performance — Brand Performance

| Role | Column | Field |
|---|---|---|
| **Required** | `total_amount` | Total Amount |
| **Required** | `brand` | Brand |
| Optional | `product_id` | Product ID |

### P04_product_sales_trend — Product Sales Trend

| Role | Column | Field |
|---|---|---|
| **Required** | `order_date` | Order Date |
| **Required** | `total_amount` | Total Amount |
| **Required** | `product_id` | Product ID |
| Optional | `product_name` | Product Name |

### P05_stock_health — Stock Health Dashboard

| Role | Column | Field |
|---|---|---|
| **Required** | `product_id` | Product ID |
| **Required** | `stock_qty` | Stock Quantity |
| Optional | `product_name` | Product Name |
| Optional | `reorder_level` | Reorder Level |

### P06_return_heatmap — Product Return Heatmap

| Role | Column | Field |
|---|---|---|
| **Required** | `product_id` | Product ID |
| **Required** | `return_flag` | Return Flag |
| Optional | `product_name` | Product Name |
| Optional | `category` | Category |

### P07_price_volume — Price vs Volume Analysis

| Role | Column | Field |
|---|---|---|
| **Required** | `product_id` | Product ID |
| **Required** | `quantity` | Quantity |
| **Required** | `unit_price` | Unit Price |
| Optional | `product_name` | Product Name |
| Optional | `category` | Category |
