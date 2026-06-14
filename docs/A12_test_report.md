# A12 Test Report
**Analysis Model**: `A12_discount_impact`
**Description**: Discount usage, AOV impact, and tier distribution.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A12_discount_impact` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`, `categories`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Orders**: 1052
- **Total Gross Revenue**: 143,933.00
- **Total Discount**: 3,027.08
- **Discount Pct Of Gross**: 2.10
- **N Discounted**: 210
- **N Full Price**: 842
- **Discounted Pct**: 19.96
- **Avg Discount Amount**: 14.41
- **Avg Discount Pct**: 10.15

### Egypt Brand Dataset
- **N Orders**: 1033
- **Total Gross Revenue**: 2,916,910.00
- **Total Discount**: 65,855.44
- **Discount Pct Of Gross**: 2.26
- **N Discounted**: 224
- **N Full Price**: 809
- **Discounted Pct**: 21.68
- **Avg Discount Amount**: 294.00
- **Avg Discount Pct**: 10.02

### Saudi Brand Dataset
- **N Orders**: 1049
- **Total Gross Revenue**: 1,451,510.00
- **Total Discount**: 38,557.70
- **Discount Pct Of Gross**: 2.66
- **N Discounted**: 243
- **N Full Price**: 806
- **Discounted Pct**: 23.16
- **Avg Discount Amount**: 158.67
- **Avg Discount Pct**: 10.48


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A12_discount_impact.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A12 — Discount Impact Analysis.

How much revenue is given away in discounts, where it lands, and whether
discounted orders behave differently from full-price orders.

Output framing
--------------
- Headline: total discount $, % of gross, % of orders that used a discount
- Comparison: AOV / order count for discounted vs non-discounted orders
- Distribution: discount-percent buckets (0-5%, 5-10%, …, 50%+)
- Drilldowns: top products/categories receiving the heaviest discounts

A note on "lift"
----------------
We deliberately do *not* claim a causal "discounts caused +X% revenue" number.
That requires either a controlled experiment or an uplift model (which lives
in A15/A23). What we *can* report:

- AOV ratio (discounted vs non-discounted)
- The discounted-order share of total revenue

…both of which let an operator judge whether the discount program looks
healthy without overclaiming.

Required columns:  discount_amount, total_amount
Optional columns:  net_amount, order_id, order_date, product_id, product_name,
                   category, customer_id, quantity

Output schema::

    {
      "summary": {
        "n_orders":              int,
        "total_gross_revenue":   float,
        "total_discount":        float,
        "discount_pct_of_gross": float,
        "n_discounted":          int,
        "n_full_price":          int,
        "discounted_pct":        float,
        "avg_discount_amount":   float,
        "avg_discount_pct":      float
      },
      "comparison": {
        "discounted":   {"orders": int, "revenue": float, "aov": float,
                         "discount": float, "avg_discount_pct": float},
        "full_price":   {"orders": int, "revenue": float, "aov": float},
        "aov_ratio":    float    # discounted_aov / full_price_aov
      },
      "distribution": [
        {"bucket": "0-5%", "orders": int, "discount": float,
         "avg_order_value": float, "pct_of_orders": float}
      ],
      "by_category":  [...] | null,
      "top_discounted_products": [...] | null,
      "monthly_trend": [...] | null,
      "warning": str | null
    }
```
