# A25 Test Report
**Analysis Model**: `A25_stockout_risk`
**Description**: Days-to-stockout projection per SKU from recent sales velocity.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A25_stockout_risk` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Products**: 20
- **Velocity Window Days**: 30
- **Critical Count**: 0
- **Warning Count**: 2
- **Healthy Count**: 18
- **No Velocity Count**: 0
- **Out Of Stock Count**: 0

### Egypt Brand Dataset
- **N Products**: 20
- **Velocity Window Days**: 30
- **Critical Count**: 1
- **Warning Count**: 1
- **Healthy Count**: 17
- **No Velocity Count**: 1
- **Out Of Stock Count**: 0

### Saudi Brand Dataset
- **N Products**: 20
- **Velocity Window Days**: 30
- **Critical Count**: 0
- **Warning Count**: 2
- **Healthy Count**: 17
- **No Velocity Count**: 1
- **Out Of Stock Count**: 0


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A25_stockout_risk.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A25 — Stock-Out Risk.

For each product, computes recent sales velocity (units/day over the last 30
days) and projects days-to-stockout from `stock_qty`. Flags products by risk
tier: critical (≤7d), warning (8-30d), healthy (>30d), zero-velocity (no
recent sales).

Required columns:  product_id, quantity, stock_qty
Optional:          order_date, reorder_level, product_name, category
```
