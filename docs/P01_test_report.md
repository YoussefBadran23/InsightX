# P01 Test Report
**Analysis Model**: `P01_product_ranking`
**Description**: Top-N + Bottom-N products by revenue.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `P01_product_ranking` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Products**: 20
- **Total Revenue**: 143,933.00
- **Top Rev Share**: 88.53

### Egypt Brand Dataset
- **N Products**: 20
- **Total Revenue**: 2,916,910.00
- **Top Rev Share**: 89.93

### Saudi Brand Dataset
- **N Products**: 20
- **Total Revenue**: 1,451,510.00
- **Top Rev Share**: 91.32


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`P01_product_ranking.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
P01 — Product Revenue Ranking.

Top + bottom products by revenue, lighter than A09 (which has 5 different
rank dimensions). Used on the Products dashboard hero card.

Required columns:  product_id, total_amount
Optional:          product_name, category, net_amount, quantity, order_date
```
