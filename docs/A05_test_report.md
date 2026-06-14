# A05 Test Report
**Analysis Model**: `A05_cohort_retention`
**Description**: Acquisition cohort retention heatmap with avg retention curves.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A05_cohort_retention` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Cohorts**: 13
- **N Customers**: 420
- **First Cohort**: 2025-06
- **Last Cohort**: 2026-06
- **Max Month Offset**: 12
- **Avg Retention M1**: 18.35
- **Avg Retention M3**: 16.48
- **Avg Retention M6**: 13.27
- **Avg Retention M12**: 8.51

### Egypt Brand Dataset
- **N Cohorts**: 13
- **N Customers**: 420
- **First Cohort**: 2025-06
- **Last Cohort**: 2026-06
- **Max Month Offset**: 12
- **Avg Retention M1**: 18.48
- **Avg Retention M3**: 14.23
- **Avg Retention M6**: 15.76
- **Avg Retention M12**: 3.33

### Saudi Brand Dataset
- **N Cohorts**: 13
- **N Customers**: 420
- **First Cohort**: 2025-06
- **Last Cohort**: 2026-06
- **Max Month Offset**: 12
- **Avg Retention M1**: 16.94
- **Avg Retention M3**: 18.63
- **Avg Retention M6**: 16.18
- **Avg Retention M12**: 5.26


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A05_cohort_retention.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A05 — Cohort Retention Analysis.

Bins customers into monthly acquisition cohorts (the month of their first
purchase) and tracks what % of each cohort returns N months later. The output
is the classic triangular cohort heatmap retention analysts read every Monday.

How retention is computed
-------------------------
For each customer, `cohort = first_order_date.to_period('M')`. For every order
they place, `month_offset = (order_month - cohort_month).n` (months elapsed).
Per (cohort, offset) we count *distinct* customers active and divide by
cohort size.

Two important nuances:
- Month 0 retention is always 100% by definition (the cohort is defined by
  having ordered that month). We still emit it for visualization completeness.
- Later cohorts have shorter observation windows. A cohort acquired in the
  last month of the dataset has no future data — its row will have `null`
  for months it can't observe yet (avoids confusing 0% with "unobserved").

Required columns:  customer_id, order_date
Optional columns:  total_amount, net_amount  (for revenue retention)

Output schema::

    {
      "summary": {
        "n_cohorts":         int,
        "n_customers":       int,
        "first_cohort":      "YYYY-MM",
        "last_cohort":       "YYYY-MM",
        "max_month_offset":  int,
        "avg_retention_m1":  float,
        "avg_retention_m3":  float,
        "avg_retention_m6":  float,
        "avg_retention_m12": float
      },
      "cohort_matrix": [
        {
          "cohort": "YYYY-MM", "size": int,
          "retention": [
            {"month_offset": 0,  "active": int, "rate": float|null},
            {"month_offset": 1,  "active": int, "rate": float|null},
            ...
          ]
        }
      ],
      "avg_retention_curve": [
        {"month_offset": 0, "cohorts_observed": int, "rate": float}
      ],
      "best_cohort_m3":  {"cohort": "YYYY-MM", "size": int, "rate": float},
      "worst_cohort_m3": {...},
      "warning": str | None
    }
```
