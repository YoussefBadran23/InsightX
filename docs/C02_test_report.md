# C02 Test Report
**Analysis Model**: `C02_top_customers`
**Description**: Top-N customers by total revenue.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `C02_top_customers` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `customers`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Customers**: 420
- **Total Revenue**: 143,933.00
- **Top 10 Pct Share**: 11.78
- **Top 50 Pct Share**: 38.30
- **Top 100 Pct Share**: 58.30

### Egypt Brand Dataset
- **N Customers**: 420
- **Total Revenue**: 2,916,910.00
- **Top 10 Pct Share**: 12.32
- **Top 50 Pct Share**: 38.55
- **Top 100 Pct Share**: 58.31

### Saudi Brand Dataset
- **N Customers**: 420
- **Total Revenue**: 1,451,510.00
- **Top 10 Pct Share**: 13.29
- **Top 50 Pct Share**: 38.81
- **Top 100 Pct Share**: 58.68


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`C02_top_customers.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
C02 — Top Customers by Revenue.

Leaderboard of biggest spenders with their order count and AOV. Lighter
than A10 (lifetime stats with distributions) — this is the at-a-glance
"who are the top 50 customers" view used on the home dashboard.

Required columns:  customer_id, total_amount
Optional:          customer_name, customer_email, order_date, net_amount, region
```
