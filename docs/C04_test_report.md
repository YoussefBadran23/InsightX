# C04 Test Report
**Analysis Model**: `C04_new_vs_returning`
**Description**: Monthly new vs returning customer split with revenue share.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `C04_new_vs_returning` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Orders**: 1562
- **N Customers**: 420
- **N New Customer Orders**: 737
- **N Returning Customer Orders**: 825
- **New Orders Pct**: 47.18
- **Returning Orders Pct**: 52.82
- **New Revenue Total**: 67,487.00
- **Returning Revenue Total**: 76,446.00
- **Returning Revenue Pct**: 53.11

### Egypt Brand Dataset
- **N Orders**: 1509
- **N Customers**: 420
- **N New Customer Orders**: 725
- **N Returning Customer Orders**: 784
- **New Orders Pct**: 48.05
- **Returning Orders Pct**: 51.95
- **New Revenue Total**: 1,417,040.00
- **Returning Revenue Total**: 1,499,870.00
- **Returning Revenue Pct**: 51.42

### Saudi Brand Dataset
- **N Orders**: 1500
- **N Customers**: 420
- **N New Customer Orders**: 704
- **N Returning Customer Orders**: 796
- **New Orders Pct**: 46.93
- **Returning Orders Pct**: 53.07
- **New Revenue Total**: 667,310.00
- **Returning Revenue Total**: 784,200.00
- **Returning Revenue Pct**: 54.03


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`C04_new_vs_returning.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
C04 — New vs Returning Customers.

For each month, splits orders into "from new customers" (first-time buyer
that month) vs "from returning customers" (bought before that month).
Reports monthly trend + overall ratio + revenue contribution per group.

Required columns:  customer_id, order_date
Optional:          total_amount, net_amount, registration_date
```
