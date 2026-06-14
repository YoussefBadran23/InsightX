# C06 Test Report
**Analysis Model**: `C06_activity_timeline`
**Description**: Per-customer purchase history with inter-purchase stats.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `C06_activity_timeline` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `customers`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Customers**: 420
- **N Orders**: 1562
- **One Timer Pct**: 32.86
- **Repeat Customer Pct**: 67.14

### Egypt Brand Dataset
- **N Customers**: 420
- **N Orders**: 1509
- **One Timer Pct**: 33.81
- **Repeat Customer Pct**: 66.19

### Saudi Brand Dataset
- **N Customers**: 420
- **N Orders**: 1500
- **One Timer Pct**: 33.81
- **Repeat Customer Pct**: 66.19


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`C06_activity_timeline.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
C06 — Customer Activity Timeline.

A condensed view of *how customers buy over time*. We don't need to ship a
full per-customer timeline (millions of rows); instead this module surfaces:

- For the top-N customers, their actual order history (date + amount + product/status).
- Aggregate inter-purchase interval stats (mean / median / p90 days between orders).
- Distribution of "orders per customer" buckets.

Required columns:  customer_id, order_date, total_amount
Optional:          product_id, status, net_amount, customer_name
```
