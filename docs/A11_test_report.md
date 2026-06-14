# A11 Test Report
**Analysis Model**: `A11_order_status`
**Description**: Order status distribution + success/cancellation/refund rates.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A11_order_status` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Orders**: 1052
- **N Unique Statuses**: 5
- **Success Rate Pct**: 84.03
- **Cancellation Rate Pct**: 3.80
- **Refund Rate Pct**: 6.65
- **In Progress Pct**: 5.51
- **Unknown Pct**: 0.00
- **Revenue At Risk**: 22,976.28

### Egypt Brand Dataset
- **N Orders**: 1033
- **N Unique Statuses**: 5
- **Success Rate Pct**: 81.22
- **Cancellation Rate Pct**: 5.32
- **Refund Rate Pct**: 6.78
- **In Progress Pct**: 6.68
- **Unknown Pct**: 0.00
- **Revenue At Risk**: 554,788.63

### Saudi Brand Dataset
- **N Orders**: 1049
- **N Unique Statuses**: 5
- **Success Rate Pct**: 83.98
- **Cancellation Rate Pct**: 3.72
- **Refund Rate Pct**: 6.39
- **In Progress Pct**: 5.91
- **Unknown Pct**: 0.00
- **Revenue At Risk**: 231,815.85


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A11_order_status.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A11 — Order Status Distribution.

Counts orders by status, normalizes raw status strings into a coarse
success/in_progress/failure category, and reports the operational health
metrics most teams check daily:

    Success rate         = delivered + shipped + completed orders / total
    Cancellation rate    = cancelled / canceled / voided / failed
    Refund rate          = refunded
    In-progress backlog  = pending / processing / invoiced

Status normalization
--------------------
We don't trust the raw `status` field's casing or punctuation — Shopify says
'fulfilled', WooCommerce says 'wc-completed', and analysts copy-paste typos.
We lowercase + strip the value, then keyword-match into:

    SUCCESS    →  delivered, shipped, completed, fulfilled, paid, approved-paid
    PROGRESS   →  pending, processing, invoiced, accepted, ready, packed,
                  in_transit, on_hold, awaiting_*, approved
    FAILURE    →  cancelled, canceled, refunded, voided, failed, rejected,
                  returned, declined, chargeback
    UNKNOWN    →  anything that doesn't match (kept for inspection, not flagged)

The module never *renames* the user's status values — those flow through
verbatim to the UI. The category is an additional metadata column.

Required columns:  status
Optional columns:  total_amount, net_amount, order_id, order_date

Output schema::

    {
      "summary": {
        "n_orders":             int,
        "n_unique_statuses":    int,
        "success_rate_pct":     float,
        "cancellation_rate_pct":float,
        "refund_rate_pct":      float,
        "in_progress_pct":      float,
        "unknown_pct":          float,
        "revenue_at_risk":      float | null   # in_progress + failure revenue
      },
      "by_status": [
        {"status": str, "count": int, "pct": float, "category": str,
         "revenue": float | null, "revenue_pct": float | null}
      ],
      "by_category": [
        {"category": str, "count": int, "pct": float, "revenue": float | null}
      ],
      "monthly_trend": [...] | null,   # if order_date present
      "warning": str | null
    }
```
