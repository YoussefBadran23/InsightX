# P06 Test Report
**Analysis Model**: `P06_return_heatmap`
**Description**: Category × month return-rate heatmap.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `P06_return_heatmap` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Orders**: 1562
- **N Returns**: 104
- **Overall Return Rate Pct**: 6.66
- **N Categories**: 5
- **Has Heatmap**: True

### Egypt Brand Dataset
- **N Orders**: 1509
- **N Returns**: 101
- **Overall Return Rate Pct**: 6.69
- **N Categories**: 6
- **Has Heatmap**: True

### Saudi Brand Dataset
- **N Orders**: 1500
- **N Returns**: 91
- **Overall Return Rate Pct**: 6.07
- **N Categories**: 5
- **Has Heatmap**: True


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`P06_return_heatmap.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
P06 — Product Return Heatmap.

A 2-D matrix of return rates: category (rows) × month (columns). Highlights
where return rates are spiking by category over time. Companion to A21
(return_rate) which gives the headline numbers; P06 is the visual heatmap.

Required columns:  product_id, return_flag
Optional:          product_name, category, order_date, total_amount
```
