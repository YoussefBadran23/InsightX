# P02 Test Report
**Analysis Model**: `P02_category_performance`
**Description**: Revenue + orders by product category, with subcategory + monthly trend.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `P02_category_performance` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `categories`, `subcategories`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Categories**: 5
- **Total Revenue**: 143,933.00
- **Top Category**: {'category': 'Home Goods', 'rank': 1, 'revenue': 64330.0, 'orders': 590, 'rev_pct': 44.69, 'aov': 109.03, 'units': 832, 'unique_products': 6}
- **Top 3 Share**: 89.03

### Egypt Brand Dataset
- **N Categories**: 6
- **Total Revenue**: 2,916,910.00
- **Top Category**: {'category': 'Home Decor', 'rank': 1, 'revenue': 1383620.0, 'orders': 446, 'rev_pct': 47.43, 'aov': 3102.29, 'units': 617, 'unique_products': 6}
- **Top 3 Share**: 85.23

### Saudi Brand Dataset
- **N Categories**: 5
- **Total Revenue**: 1,451,510.00
- **Top Category**: {'category': 'عطور', 'rank': 1, 'revenue': 620760.0, 'orders': 465, 'rev_pct': 42.77, 'aov': 1334.97, 'units': 627, 'unique_products': 4}
- **Top 3 Share**: 86.10


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`P02_category_performance.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
P02 — Category Performance.

Revenue + order share by category, optionally split by subcategory and with
a monthly trend per category.

Required columns:  category, total_amount
Optional:          subcategory, order_date, net_amount, quantity, product_id
```
