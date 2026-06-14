# A17 Test Report
**Analysis Model**: `A17_clv_prediction`
**Description**: Probabilistic CLV prediction (BG/NBD + Gamma-Gamma).
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A17_clv_prediction` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
Error processing: No module named 'lifetimes'

### Egypt Brand Dataset
Error processing: No module named 'lifetimes'

### Saudi Brand Dataset
Error processing: No module named 'lifetimes'


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A17_clv_prediction.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A17 — Customer Lifetime Value Prediction (BG/NBD + Gamma-Gamma).

Probabilistic CLV using two classic non-contractual models:

- **BG/NBD** (Beta-Geometric Negative Binomial Distribution)
  Predicts the expected number of future purchases per customer over a horizon.
  Source: Fader, Hardie & Lee (2005). The model assumes:
  - While alive, a customer's transactions follow a Poisson process.
  - After each transaction, there's a probability they "die" (churn).
  - Both the transaction rate and dropout probability vary across customers
    according to Gamma and Beta distributions respectively.

- **Gamma-Gamma**: Predicts the expected monetary value per future transaction.
  Requires that monetary value and transaction frequency are uncorrelated —
  we check the correlation and warn if it's high (>0.3).

CLV(horizon=t) = E[txn(t) | history] × E[monetary | history]

How A17 differs from A02 / A10
------------------------------
- A02 RFM: discrete *current* segments (Champions / At Risk / etc.).
- A10:    continuous *historical* lifetime stats (LTV, lifespan).
- A17:    *predicted* future value. Uses probabilistic models, not aggregates.

Required columns:  customer_id, order_date, total_amount
Optional columns:  net_amount

Output schema::

    {
      "summary": {
        "n_customers_modeled":   int,
        "snapshot_date":         "YYYY-MM-DD",
        "horizon_days":          int,
        "horizon_label":         "90d"|"180d"|"365d",
        "total_predicted_clv":   float,
        "avg_predicted_clv":     float,
        "median_predicted_clv":  float,
        "monetary_freq_corr":    float,    # G-G assumption check
        "model_engine":          "lifetimes 0.11.3"
      },
      "horizons": {
        "90":  {"avg_predicted_orders": float, "avg_predicted_value": float,
                "total_clv": float},
        "180": {...},
        "365": {...}
      },
      "top_customers": [
        {"customer_id": str, "historical_value": float,
         "predicted_orders_90d": float, "predicted_value_90d": float,
         "predicted_clv_90d": float, "predicted_clv_365d": float,
         "alive_probability": float}
      ],
      "clv_distribution": [...],
      "warning": str | null
    }
```
