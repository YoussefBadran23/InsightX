# A10 Test Report
**Analysis Model**: `A10_customer_lifetime`
**Description**: Per-customer lifetime spend, order count, lifespan, and recency.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A10_customer_lifetime` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `customers`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Customers**: 420
- **Total Revenue**: 143,933.00
- **Avg Lifetime Value**: 342.70
- **Median Lifetime Value**: 238.50
- **P90 Lifetime Value**: 764.30
- **Avg Order Count**: 2.50
- **Avg Lifespan Days**: 73.47
- **One Timer Pct**: 48.10
- **Repeat Customer Pct**: 51.90
- **Snapshot Date**: 2026-06-10

### Egypt Brand Dataset
- **N Customers**: 420
- **Total Revenue**: 2,916,910.00
- **Avg Lifetime Value**: 6,945.02
- **Median Lifetime Value**: 4,865.00
- **P90 Lifetime Value**: 15,470.00
- **Avg Order Count**: 2.46
- **Avg Lifespan Days**: 70.36
- **One Timer Pct**: 48.10
- **Repeat Customer Pct**: 51.90
- **Snapshot Date**: 2026-06-10

### Saudi Brand Dataset
- **N Customers**: 420
- **Total Revenue**: 1,451,510.00
- **Avg Lifetime Value**: 3,455.98
- **Median Lifetime Value**: 2,270.00
- **P90 Lifetime Value**: 7,961.00
- **Avg Order Count**: 2.50
- **Avg Lifespan Days**: 72.14
- **One Timer Pct**: 48.10
- **Repeat Customer Pct**: 51.90
- **Snapshot Date**: 2026-06-10


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A10_customer_lifetime.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A10 — Customer Lifetime Stats.

Aggregate per-customer stats: lifetime spend, order count, AOV, lifespan,
and recency. The headline output is the LTV distribution + one-timer vs
repeat split, plus lifespan tiers (new / active / veteran / dormant).

How this differs from A02 RFM and A17 CLV
-----------------------------------------
- A02 RFM: discrete 1–5 quintile scores + segment labels for each customer.
- A10 (this module): continuous lifetime metrics — distributions, percentiles,
  top-spenders. Anchor for dashboards.
- A17 CLV: predicts *future* value via BG/NBD + Gamma-Gamma probabilistic models.

If you're triaging "who are our best customers right now?", reach for A10.
For "who will be best 12 months from now?", reach for A17.

Required columns:  customer_id, total_amount
Optional columns:  net_amount, order_date, order_id

Output schema::

    {
      "summary": {
        "n_customers":           int,
        "total_revenue":         float,
        "avg_lifetime_value":    float,
        "median_lifetime_value": float,
        "p90_lifetime_value":    float,
        "avg_order_count":       float,
        "avg_lifespan_days":     float | null,
        "one_timer_pct":         float,
        "repeat_customer_pct":   float,
        "snapshot_date":         "YYYY-MM-DD" | null
      },
      "spend_distribution": [
        {"bucket": "0-50", "count": int, "pct": float, "revenue_pct": float}
      ],
      "lifespan_distribution": [...] | null,
      "lifespan_tiers": {
        "new":     {"count": int, "criteria": "first order <30d ago"},
        "active":  {...},
        "veteran": {...},
        "dormant": {...}
      } | null,
      "top_spenders": [...],
      "warning": str | null
    }
```
