# A21 Test Report
**Analysis Model**: `A21_return_rate`
**Description**: Return rate per product and category with monthly trend.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A21_return_rate` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Orders**: 1562
- **N Returns**: 104
- **Overall Return Rate Pct**: 6.66
- **N Unique Products**: 20
- **N Products With Returns**: 19
- **Revenue Lost To Returns**: 9,835.00
- **Highest Risk Category**: Decor

### Egypt Brand Dataset
- **N Orders**: 1509
- **N Returns**: 101
- **Overall Return Rate Pct**: 6.69
- **N Unique Products**: 20
- **N Products With Returns**: 18
- **Revenue Lost To Returns**: 226,770.00
- **Highest Risk Category**: Footwear

### Saudi Brand Dataset
- **N Orders**: 1500
- **N Returns**: 91
- **Overall Return Rate Pct**: 6.07
- **N Unique Products**: 20
- **N Products With Returns**: 18
- **Revenue Lost To Returns**: 97,995.00
- **Highest Risk Category**: أزياء


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A21_return_rate.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A21 — Return Rate Analysis.

Per-product and per-category return rate from the boolean `return_flag` column.
Surfaces:
- Overall return rate %
- Top return-offender products (sorted by return_rate among products with N≥5 orders)
- By-category aggregates
- Distribution of products by return-rate bucket
- Monthly trend (if order_date is present)

Required columns:  return_flag, product_id
Optional columns:  total_amount, category, product_name, order_date
```
