# A08 Test Report
**Analysis Model**: `A08_aov_trends`
**Description**: Average Order Value trends with seasonality and new-vs-returning split.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A08_aov_trends` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **Overall Aov**: 136.82
- **N Orders**: 1052
- **N Days**: 361
- **Date Range**: {'start': '2025-06-15', 'end': '2026-06-10'}
- **Recent 30D Aov**: 144.27
- **Prior 30D Aov**: 140.19
- **Aov Change Pct**: 2.91
- **Trend**: growing
- **Monthly Slope Pct**: 0.64

### Egypt Brand Dataset
- **Overall Aov**: 2,823.73
- **N Orders**: 1033
- **N Days**: 361
- **Date Range**: {'start': '2025-06-15', 'end': '2026-06-10'}
- **Recent 30D Aov**: 3,080.49
- **Prior 30D Aov**: 2,520.42
- **Aov Change Pct**: 22.22
- **Trend**: growing
- **Monthly Slope Pct**: 0.73

### Saudi Brand Dataset
- **Overall Aov**: 1,383.71
- **N Orders**: 1049
- **N Days**: 361
- **Date Range**: {'start': '2025-06-15', 'end': '2026-06-10'}
- **Recent 30D Aov**: 1,361.46
- **Prior 30D Aov**: 1,408.28
- **Aov Change Pct**: -3.32
- **Trend**: stable
- **Monthly Slope Pct**: -0.39


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A08_aov_trends.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A08 — Average Order Value (AOV) Trends.

Tracks how AOV evolves over time and surfaces the patterns hiding inside it:
day-of-week effects, monthly seasonality, recent vs prior period drift, and
(when customer_id is available) the new-vs-returning AOV gap.

Trend detection
---------------
We fit a linear regression of monthly AOV against month index to estimate the
month-over-month slope, then express it as a % of the overall mean. Labels:

    >  +0.5% per month  → "growing"
    -0.5% .. +0.5%       → "stable"
    <  -0.5% per month  → "shrinking"

This is intentionally a coarse signal; A13 (growth rates) and A15 (Prophet
forecast) drill deeper. A08 is the at-a-glance "is AOV moving?" view.

Required columns:  order_date, total_amount
Optional columns:  net_amount, customer_id, order_id

Order grain: when ``order_id`` is present the frame is collapsed to one row per
order (revenue summed across line items) before any aggregate is computed, so
"orders" counts and AOV reflect distinct orders rather than line-item rows.

Output schema::

    {
      "summary": {
        "overall_aov":      float,
        "n_orders":         int,
        "n_days":           int,
        "date_range":       {"start": "YYYY-MM-DD", "end": "YYYY-MM-DD"},
        "recent_30d_aov":   float,
        "prior_30d_aov":    float,
        "aov_change_pct":   float,
        "trend":            "growing"|"stable"|"shrinking",
        "monthly_slope_pct": float
      },
      "by_period": {"daily": [...], "weekly": [...], "monthly": [...]},
      "by_dow":            [{"day": str, "day_idx": int, "aov": float, "orders": int}],
      "by_month_of_year":  [{"month": str, "month_idx": int, "aov": float, "orders": int}],
      "new_vs_returning":  {"new": {...}, "returning": {...}, "lift_pct": float} | null,
      "top_aov_days":      [{"date": str, "aov": float, "orders": int, "revenue": float}],
      "warning": str | null
    }
```
