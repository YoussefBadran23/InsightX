# A13 Test Report
**Analysis Model**: `A13_growth_rates`
**Description**: MoM / QoQ / YoY growth rates with CMGR and rolling smoothing.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A13_growth_rates` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Months**: 13
- **First Month**: 2025-06
- **Last Month**: 2026-06
- **Total Revenue**: 143,933.00
- **First Month Revenue**: 6,110.00
- **Last Month Revenue**: 12,784.00
- **Total Growth Pct**: 109.23
- **Cmgr Pct**: 6.34
- **Trend Label**: growing
- **Best Mom Period**: {'period': '2025-09', 'growth_pct': 63.81}
- **Worst Mom Period**: {'period': '2025-08', 'growth_pct': -27.93}
- **Yoy Available**: True

### Egypt Brand Dataset
- **N Months**: 13
- **First Month**: 2025-06
- **Last Month**: 2026-06
- **Total Revenue**: 2,916,910.00
- **First Month Revenue**: 77,770.00
- **Last Month Revenue**: 271,930.00
- **Total Growth Pct**: 249.66
- **Cmgr Pct**: 10.99
- **Trend Label**: growing
- **Best Mom Period**: {'period': '2025-07', 'growth_pct': 86.61}
- **Worst Mom Period**: {'period': '2026-06', 'growth_pct': -33.15}
- **Yoy Available**: True

### Saudi Brand Dataset
- **N Months**: 13
- **First Month**: 2025-06
- **Last Month**: 2026-06
- **Total Revenue**: 1,451,510.00
- **First Month Revenue**: 45,230.00
- **Last Month Revenue**: 97,935.00
- **Total Growth Pct**: 116.53
- **Cmgr Pct**: 6.65
- **Trend Label**: growing
- **Best Mom Period**: {'period': '2026-03', 'growth_pct': 55.23}
- **Worst Mom Period**: {'period': '2026-06', 'growth_pct': -46.05}
- **Yoy Available**: True


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A13_growth_rates.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A13 — Period Growth Rates.

Computes month-over-month, quarter-over-quarter, and year-over-year growth on
revenue, orders, and AOV. Surfaces the best/worst growth periods, the overall
compound monthly growth rate (CMGR), and a 3-month rolling-average smoothed
trend so spiky raw growth doesn't fool the eye.

Headline definitions
--------------------
- **MoM growth %**: (this_month - last_month) / last_month × 100
- **YoY growth %**: (this_month - same_month_last_year) / same_month_last_year × 100
- **QoQ growth %**: like MoM but for calendar quarters
- **CMGR**: ((last / first) ^ (1 / n_months_minus_1)) - 1

CMGR is the geometric mean — what monthly growth rate would carry you from the
first month's revenue to the last month's revenue if growth had been steady.
For a dataset with 24 months and 50% total revenue growth, CMGR ≈ 1.7%/mo.

Required columns:  order_date, total_amount
Optional columns:  net_amount, customer_id, order_id

Output schema::

    {
      "summary": {
        "n_months":    int,
        "first_month": "YYYY-MM",
        "last_month":  "YYYY-MM",
        "total_revenue": float,
        "first_month_revenue": float,
        "last_month_revenue":  float,
        "total_growth_pct":  float,
        "cmgr_pct":          float,    # compound monthly growth rate
        "trend_label":       "growing"|"stable"|"shrinking",
        "best_mom_period":   {"period": str, "growth_pct": float},
        "worst_mom_period":  {"period": str, "growth_pct": float},
        "yoy_available":     bool      # only true with ≥13 months of data
      },
      "monthly":   [{"period": "YYYY-MM", "revenue": float, "orders": int,
                     "aov": float, "mom_pct": float|null, "yoy_pct": float|null,
                     "rolling_3mo_revenue": float}],
      "quarterly": [{"period": "YYYY-Qn", "revenue": float, "orders": int,
                     "aov": float, "qoq_pct": float|null}],
      "yoy_summary": {"current_year_revenue": float, "prior_year_revenue": float,
                      "yoy_pct": float} | null,
      "warning": str | null
    }
```
