# P07 Test Report
**Analysis Model**: `P07_price_volume`
**Description**: Per-product price-vs-volume scatter + naive elasticity hint.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `P07_price_volume` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Products**: 20
- **Elasticity Correlation**: 0.70
- **Elasticity Interpretation**: positive correlation — higher prices coincide with higher quantity (likely a confounder, e.g. premium category)
- **Avg Unit Price**: 50.85
- **Median Unit Price**: 43.00

### Egypt Brand Dataset
- **N Products**: 20
- **Elasticity Correlation**: 0.56
- **Elasticity Interpretation**: positive correlation — higher prices coincide with higher quantity (likely a confounder, e.g. premium category)
- **Avg Unit Price**: 1,115.00
- **Median Unit Price**: 865.00

### Saudi Brand Dataset
- **N Products**: 20
- **Elasticity Correlation**: 0.88
- **Elasticity Interpretation**: positive correlation — higher prices coincide with higher quantity (likely a confounder, e.g. premium category)
- **Avg Unit Price**: 501.00
- **Median Unit Price**: 360.00


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`P07_price_volume.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
P07 — Price vs Volume Analysis.

Scatter-style aggregation: each product is a point with (avg_unit_price,
total_units, total_revenue, n_orders). Plus a price-elasticity estimate
(naive Pearson correlation between log(price) and log(quantity) across
products) — useful as a hint, not as a causal claim.

Required columns:  product_id, unit_price, quantity
Optional:          product_name, category, total_amount, order_date
```
