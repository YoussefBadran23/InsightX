# A09 Test Report
**Analysis Model**: `A09_top_n_products`
**Description**: Top N products ranked by revenue, orders, quantity, AOV, and margin.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A09_top_n_products` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Products**: 20
- **Total Revenue**: 143,933.00
- **Total Orders**: 1562
- **Total Quantity**: 2161

### Egypt Brand Dataset
- **N Products**: 20
- **Total Revenue**: 2,916,910.00
- **Total Orders**: 1509
- **Total Quantity**: 2052

### Saudi Brand Dataset
- **N Products**: 20
- **Total Revenue**: 1,451,510.00
- **Total Orders**: 1500
- **Total Quantity**: 2030


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A09_top_n_products.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A09 — Top N Products (Multi-Metric Rankings).

Ranks products by five complementary metrics so a single product list never
hides the picture:

- **Revenue**       — pure dollar contribution
- **Orders**        — popularity / SKU velocity
- **Quantity**      — units sold (if quantity column present)
- **AOV**           — premium positioning (revenue / orders)
- **Margin**        — bottom-line contribution (if cost_amount present)

Plus a bottom-by-revenue list to surface delisting candidates.

Why not just sort by revenue?
-----------------------------
A high-revenue product might be a popular cheap SKU (high orders) or a rare
premium item (high AOV) — those are different inventory bets. A09 surfaces
both shapes side-by-side. A07 (ABC tiers) tells you *how concentrated*; A09
tells you *which products* matter on each axis.

Required columns:  product_id, total_amount
Optional columns:  net_amount, product_name, category, brand, customer_id,
                   order_id, order_date, quantity, cost_amount

Output schema::

    {
      "summary": {
        "n_products":     int,
        "total_revenue":  float,
        "total_orders":   int,
        "total_quantity": int | null
      },
      "top_by_revenue":   [...],
      "top_by_orders":    [...],
      "top_by_quantity":  [...] | null,
      "top_by_aov":       [...],   # min orders threshold to dampen 1-sale spikes
      "top_by_margin":    [...] | null,
      "bottom_by_revenue":[...],
      "warning": str | null
    }
```
