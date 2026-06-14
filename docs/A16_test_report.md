# A16 Test Report
**Analysis Model**: `A16_anomaly_detection`
**Description**: Daily revenue anomaly detection (rolling Z-score + IQR fences).
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A16_anomaly_detection` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `anomalies`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Days Analyzed**: 361
- **Anomalies Detected**: 15
- **N Anomalies**: 15
- **N High Anomalies**: 15
- **N Low Anomalies**: 0
- **Anomaly Rate Pct**: 4.16
- **Most Extreme**: {'date': '2025-11-28', 'revenue': 3032.0, 'z_score': 11.321, 'deviation_pct': 768.0, 'type': 'high'}
- **Worst Spike**: {'revenue': 3032.0, 'date': '2025-11-28'}
- **Worst Dip**: {'revenue': 0, 'date': 'N/A'}
- **Lower Bound**: -519.00
- **Upper Bound**: 1,233.00
- **Method**: rolling_zscore_30d + iqr_cross_check
- **Z Threshold**: 3.00
- **Iqr Multiplier**: 1.50

### Egypt Brand Dataset
- **N Days Analyzed**: 361
- **Anomalies Detected**: 13
- **N Anomalies**: 13
- **N High Anomalies**: 13
- **N Low Anomalies**: 0
- **Anomaly Rate Pct**: 3.60
- **Most Extreme**: {'date': '2025-11-28', 'revenue': 31350.0, 'z_score': 5.048, 'deviation_pct': 275.54, 'type': 'high'}
- **Worst Spike**: {'revenue': 31350.0, 'date': '2025-11-28'}
- **Worst Dip**: {'revenue': 0, 'date': 'N/A'}
- **Lower Bound**: -11,195.00
- **Upper Bound**: 25,485.00
- **Method**: rolling_zscore_30d + iqr_cross_check
- **Z Threshold**: 3.00
- **Iqr Multiplier**: 1.50

### Saudi Brand Dataset
- **N Days Analyzed**: 361
- **Anomalies Detected**: 16
- **N Anomalies**: 16
- **N High Anomalies**: 16
- **N Low Anomalies**: 0
- **Anomaly Rate Pct**: 4.43
- **Most Extreme**: {'date': '2026-03-20', 'revenue': 27820.0, 'z_score': 7.205, 'deviation_pct': 429.57, 'type': 'high'}
- **Worst Spike**: {'revenue': 27820.0, 'date': '2026-03-20'}
- **Worst Dip**: {'revenue': 0, 'date': 'N/A'}
- **Lower Bound**: -4,560.00
- **Upper Bound**: 11,440.00
- **Method**: rolling_zscore_30d + iqr_cross_check
- **Z Threshold**: 3.00
- **Iqr Multiplier**: 1.50


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A16_anomaly_detection.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A16 — Anomaly Detection on Daily Revenue.

Surfaces days where revenue (and optionally order count) deviated unusually
far from recent context. Two methods combined:

1. **Rolling Z-score (30-day window)** — primary signal. For each day:

       z = (actual - rolling_mean_excluding_self) / rolling_std

   We exclude the day itself from its own rolling stats (otherwise a true
   spike masks itself by inflating the mean and stdev). |z| ≥ 3.0 flags an
   anomaly. The rolling window adapts to seasonality: a day that's "normal
   for that week of June" but spiking in October will still trigger.

2. **IQR cross-check** — secondary signal. Days outside
   [Q1 - 1.5×IQR, Q3 + 1.5×IQR] across the full series are also flagged.
   Catches dataset-wide outliers that rolling Z misses (e.g. a day in month 1
   that has no rolling history yet).

The output emits anomalies ordered by |z| descending so the dashboard can
show the most surprising days first.

Why not Isolation Forest / ARIMA-residual?
------------------------------------------
Both work but require sklearn / statsmodels at scale. Rolling Z + IQR cover
~95% of the "wow look at that day" signal humans care about, with two
fewer dependencies. If a more sophisticated method becomes warranted, we
can swap the engine here without touching the API.

Required columns:  order_date, total_amount
Optional columns:  net_amount, order_id

Output schema::

    {
      "summary": {
        "n_days_analyzed":     int,
        "n_anomalies":         int,
        "n_high_anomalies":    int,    # spikes
        "n_low_anomalies":     int,    # drops
        "anomaly_rate_pct":    float,
        "most_extreme":        {"date": str, "revenue": float, "z_score": float,
                                "deviation_pct": float, "type": "high"|"low"} | null,
        "method":              "rolling_zscore_30d + iqr_cross_check",
        "z_threshold":         float,
        "iqr_multiplier":      float
      },
      "anomalies": [
        {"date": str, "revenue": float, "orders": int,
         "expected_revenue": float, "deviation_pct": float,
         "z_score": float, "type": "high"|"low",
         "flagged_by": ["zscore"|"iqr", ...]}
      ],
      "monthly_anomaly_counts": [
        {"period": "YYYY-MM", "n_high": int, "n_low": int, "total_days": int}
      ],
      "iqr_bounds": {"lower": float, "upper": float, "q1": float, "q3": float},
      "warning": str | null
    }
```
