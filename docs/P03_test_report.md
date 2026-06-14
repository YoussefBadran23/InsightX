# P03 Test Report
**Analysis Model**: `P03_brand_performance`
**Description**: Revenue + market share + concentration index by brand.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `P03_brand_performance` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Brands**: 4
- **Total Revenue**: 143,933.00
- **Top Brand**: {'brand': 'H&B Essentials', 'rank': 1, 'revenue': 47387.0, 'orders': 399, 'rev_pct': 32.92, 'unique_products': 5}
- **Top 3 Share**: 85.96
- **Herfindahl Index**: 0.27
- **Herfindahl Label**: concentrated

### Egypt Brand Dataset
- **N Brands**: 4
- **Total Revenue**: 2,916,910.00
- **Top Brand**: {'brand': 'N&L Home', 'rank': 1, 'revenue': 1264770.0, 'orders': 397, 'rev_pct': 43.36, 'unique_products': 5}
- **Top 3 Share**: 83.03
- **Herfindahl Index**: 0.30
- **Herfindahl Label**: concentrated

### Saudi Brand Dataset
- **N Brands**: 4
- **Total Revenue**: 1,451,510.00
- **Top Brand**: {'brand': 'دار العود', 'rank': 1, 'revenue': 507940.0, 'orders': 423, 'rev_pct': 34.99, 'unique_products': 5}
- **Top 3 Share**: 84.50
- **Herfindahl Index**: 0.27
- **Herfindahl Label**: concentrated


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`P03_brand_performance.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
P03 — Brand Performance.

Revenue + market share by brand. Surfaces the dominant brands and a Herfindahl
concentration index (0..1) so the dashboard can flag "brand-monopoly" datasets
vs evenly-spread ones.

Required columns:  brand, total_amount
Optional:          product_id, net_amount, order_date
```
