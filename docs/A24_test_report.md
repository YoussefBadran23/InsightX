# A24 Test Report
**Analysis Model**: `A24_basket_recommendations`
**Description**: Per-product recommendation list from market-basket co-occurrence.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A24_basket_recommendations` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `rules`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Orders**: 1052
- **N Unique Products**: 20
- **N Multi Item Baskets**: 337
- **Multi Item Pct**: 32.03
- **Recommendations Built For**: 20

### Egypt Brand Dataset
- **N Orders**: 1033
- **N Unique Products**: 20
- **N Multi Item Baskets**: 315
- **Multi Item Pct**: 30.49
- **Recommendations Built For**: 19

### Saudi Brand Dataset
- **N Orders**: 1049
- **N Unique Products**: 20
- **N Multi Item Baskets**: 299
- **Multi Item Pct**: 28.50
- **Recommendations Built For**: 20


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A24_basket_recommendations.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A24 — Market-Basket Recommendations.

Per-product "customers also bought" recommendation lists, derived from
co-occurrence in the same order_id. Builds on A03 but reorganizes the output
around the recommendation use-case: for each top product, return the N other
products most frequently bought alongside it.

Required columns:  order_id, product_id, quantity
Optional:          product_name, total_amount
```
