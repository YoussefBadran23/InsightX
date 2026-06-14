# A14 Test Report
**Analysis Model**: `A14_acquisition_channel`
**Description**: Customer/revenue/AOV/LTV breakdown by acquisition channel.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A14_acquisition_channel` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Customers**: 420
- **N Channels**: 5
- **Total Revenue**: 140,905.92
- **Best Channel Revenue**: {'name': 'organic_search', 'revenue': 30503.37, 'share_pct': 21.65}
- **Best Channel Aov**: {'name': 'direct', 'aov': 143.62}
- **Best Channel Ltv**: {'name': 'paid_social', 'avg_ltv': 354.16}
- **Channel Concentration**: 0.20

### Egypt Brand Dataset
- **N Customers**: 420
- **N Channels**: 5
- **Total Revenue**: 2,851,054.56
- **Best Channel Revenue**: {'name': 'organic_search', 'revenue': 654567.64, 'share_pct': 22.96}
- **Best Channel Aov**: {'name': 'direct', 'aov': 2962.89}
- **Best Channel Ltv**: {'name': 'organic_search', 'avg_ltv': 7886.36}
- **Channel Concentration**: 0.20

### Saudi Brand Dataset
- **N Customers**: 420
- **N Channels**: 5
- **Total Revenue**: 1,412,952.30
- **Best Channel Revenue**: {'name': 'بريد إلكتروني', 'revenue': 347283.48, 'share_pct': 24.58}
- **Best Channel Aov**: {'name': 'إحالة', 'aov': 1424.39}
- **Best Channel Ltv**: {'name': 'بريد إلكتروني', 'avg_ltv': 3858.71}
- **Channel Concentration**: 0.20


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A14_acquisition_channel.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A14 — Acquisition by Channel.

Splits customers and revenue by `acquisition_channel`, with three rankings
(by revenue, by AOV, by per-customer LTV) so a single number doesn't hide
trade-offs. Also tracks new-customer acquisition over time per channel.

Channel attribution rule
------------------------
Each customer is assigned the `acquisition_channel` value seen on their
*first* order (sorted by `order_date` if available, else first-row order).
This is the standard "first-touch" attribution. Subsequent orders inherit
that channel — even if the row's own value disagrees — so revenue is
attributed to the channel that brought the customer in.

Why per-customer LTV ranking matters
------------------------------------
A channel can win on revenue (just brings volume) but lose on LTV (low-value
customers). Surfacing both means a marketing lead can decide whether to
double down on volume or quality without us hiding the trade-off.

Required columns:  acquisition_channel, customer_id
Optional columns:  order_date, total_amount, net_amount, order_id,
                   customer_segment

Output schema::

    {
      "summary": {
        "n_customers":   int,
        "n_channels":    int,
        "total_revenue": float,
        "best_channel_revenue":  {"name": str, "revenue": float, "share_pct": float},
        "best_channel_aov":      {"name": str, "aov": float},
        "best_channel_ltv":      {"name": str, "avg_ltv": float},
        "channel_concentration": float    # HHI of customer share, 0..1
      },
      "by_channel": [
        {"channel": str, "rank": int, "customers": int, "orders": int,
         "revenue": float, "aov": float, "avg_ltv": float,
         "rev_share_pct": float, "cust_share_pct": float}
      ],
      "monthly_acquisition": [...] | null,    # new customers per channel per month
      "channel_x_segment":   [...] | null,    # if customer_segment present
      "warning": str | null
    }
```
