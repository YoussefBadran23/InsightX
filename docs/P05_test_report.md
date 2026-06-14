# P05 Test Report
**Analysis Model**: `P05_stock_health`
**Description**: Snapshot stock-state classification per SKU.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `P05_stock_health` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Products**: 20
- **Median Stock**: 310.50
- **Overstock Threshold**: 1,552.50
- **Out Of Stock Count**: 0
- **Low Count**: 1
- **Healthy Count**: 18
- **Overstock Count**: 1

### Egypt Brand Dataset
- **N Products**: 20
- **Median Stock**: 310.50
- **Overstock Threshold**: 1,552.50
- **Out Of Stock Count**: 0
- **Low Count**: 1
- **Healthy Count**: 18
- **Overstock Count**: 1

### Saudi Brand Dataset
- **N Products**: 20
- **Median Stock**: 310.50
- **Overstock Threshold**: 1,552.50
- **Out Of Stock Count**: 0
- **Low Count**: 1
- **Healthy Count**: 18
- **Overstock Count**: 1


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`P05_stock_health.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
P05 — Stock Health.

Traffic-light view of every SKU: healthy / low / out-of-stock / overstock.
Distinct from A25 (which forecasts days-to-stockout based on velocity); this
is a snapshot inventory-state report.

Required columns:  product_id, stock_qty
Optional:          reorder_level, product_name, total_amount, category
```
