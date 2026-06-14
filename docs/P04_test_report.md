# P04 Test Report
**Analysis Model**: `P04_product_sales_trend`
**Description**: Weekly revenue + units for top-N products.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `P04_product_sales_trend` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Products Charted**: 15
- **Total Products**: 20
- **Weeks Max**: 52

### Egypt Brand Dataset
- **N Products Charted**: 15
- **Total Products**: 20
- **Weeks Max**: 52

### Saudi Brand Dataset
- **N Products Charted**: 15
- **Total Products**: 20
- **Weeks Max**: 52


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`P04_product_sales_trend.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
P04 — Per-Product Sales Trend.

Weekly time-series for each of the top-N products by revenue. Used for
small-multiples charts on the product detail page.

Required columns:  product_id, total_amount, order_date
Optional:          product_name, net_amount, quantity
```
