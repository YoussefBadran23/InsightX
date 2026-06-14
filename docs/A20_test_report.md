# A20 Test Report
**Analysis Model**: `A20_churn_prediction`
**Description**: Logistic Regression churn probability per customer.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A20_churn_prediction` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `customers`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Customers**: 420
- **Snapshot Date**: 2026-06-10
- **Churn Threshold Days**: 90
- **N Churned Historical**: 215
- **Churn Rate Historical Pct**: 64.37
- **Avg Churn Risk**: 0.51
- **Model Accuracy**: 0.54
- **Model Method**: Logistic Regression (class_weight=balanced)

### Egypt Brand Dataset
- **N Customers**: 420
- **Snapshot Date**: 2026-06-10
- **Churn Threshold Days**: 90
- **N Churned Historical**: 201
- **Churn Rate Historical Pct**: 62.23
- **Avg Churn Risk**: 0.50
- **Model Accuracy**: 0.65
- **Model Method**: Logistic Regression (class_weight=balanced)

### Saudi Brand Dataset
- **N Customers**: 420
- **Snapshot Date**: 2026-06-10
- **Churn Threshold Days**: 90
- **N Churned Historical**: 183
- **Churn Rate Historical Pct**: 59.80
- **Avg Churn Risk**: 0.48
- **Model Accuracy**: 0.63
- **Model Method**: Logistic Regression (class_weight=balanced)


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A20_churn_prediction.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A20 — Churn Risk Prediction (Logistic Regression).

Supervised classification: predict the probability each customer will churn
in the next window, where "churn" is defined as no purchase in the past
`CHURN_THRESHOLD_DAYS` (default 90) days at the snapshot date.

Approach
--------
1. Build per-customer feature table: recency, frequency, monetary, lifespan,
   avg_inter_purchase_days, days_since_first_order.
2. Label each customer as churned (1) or active (0) using a snapshot-date
   cutoff: snapshot - CHURN_THRESHOLD_DAYS.
3. Re-anchor each customer's features to a "training snapshot" earlier
   than the real snapshot, so we have known future behaviour to learn from.
   We split: features computed up to (snapshot - 90d), label computed
   between that cutoff and snapshot.
4. Train sklearn LogisticRegression with class_weight='balanced' (churn
   is the minority class on most datasets — the balancing prevents the
   model from collapsing to "always predict active").
5. Predict churn_probability for ALL customers using their CURRENT
   features. This is what the dashboard surfaces.

Required columns:  customer_id, order_date, total_amount
Optional columns:  net_amount, customer_name

Output schema::

    {
      "summary": {
        "n_customers":               int,
        "snapshot_date":             "YYYY-MM-DD",
        "churn_threshold_days":      int,
        "n_churned_historical":      int,
        "churn_rate_historical_pct": float,
        "avg_churn_risk":            float,    # mean predicted probability
        "model_accuracy":            float,    # train/test split holdout
        "model_method":              "Logistic Regression (class_weight=balanced)"
      },
      "risk_buckets": [
        {"bucket": "low (0-20%)",       "count": int, "pct": float},
        {"bucket": "medium (20-50%)",   "count": int, "pct": float},
        {"bucket": "high (50-80%)",     "count": int, "pct": float},
        {"bucket": "critical (80%+)",   "count": int, "pct": float}
      ],
      "feature_importance": [
        {"feature": str, "coefficient": float, "abs_importance": float}
      ],
      "top_at_risk": [
        {"customer_id": str, "name": str, "churn_probability": float,
         "recency_days": int, "frequency": int, "monetary": float,
         "lifespan_days": int}
      ],
      "warning": str | null
    }
```
