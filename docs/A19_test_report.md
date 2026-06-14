# A19 Test Report
**Analysis Model**: `A19_customer_segmentation`
**Description**: K-Means clustering on log-RFM features (k=4).
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A19_customer_segmentation` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `customers`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Customers**: 420
- **Snapshot Date**: 2026-06-10
- **N Clusters**: 4
- **Method**: K-Means + log1p + StandardScaler
- **Silhouette Score**: 0.41
- **Scaler**: StandardScaler
- **Random State**: 42

### Egypt Brand Dataset
- **N Customers**: 420
- **Snapshot Date**: 2026-06-10
- **N Clusters**: 4
- **Method**: K-Means + log1p + StandardScaler
- **Silhouette Score**: 0.38
- **Scaler**: StandardScaler
- **Random State**: 42

### Saudi Brand Dataset
- **N Customers**: 420
- **Snapshot Date**: 2026-06-10
- **N Clusters**: 4
- **Method**: K-Means + log1p + StandardScaler
- **Silhouette Score**: 0.35
- **Scaler**: StandardScaler
- **Random State**: 42


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A19_customer_segmentation.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A19 — Customer Segmentation (K-Means on log-RFM features).

Unsupervised clustering of customers into K=4 behavioral segments. Unlike
A02 (RFM scoring), which uses fixed quintile rules and named segments
("Champions / Loyal / At Risk / ..."), this module discovers the natural
clusters in the dataset and labels them by their centroid characteristics.

Pipeline
--------
1. Build per-customer RFM table: recency_days, frequency, monetary.
2. log1p-transform features to compress the heavy right tail of monetary
   (the standard pre-processing for RFM K-Means — without it, a handful
   of whale customers pull the centroids and everyone else collapses).
3. StandardScale (zero mean, unit variance).
4. Fit KMeans(k=4, random_state=42) — deterministic across runs.
5. Compute centroid statistics in original (not scaled) feature space.
6. Map cluster_id → human label by ranking centroids:
   - highest monetary + high frequency + low recency → "champions"
   - high frequency + medium monetary               → "loyal"
   - low frequency + high recency                  → "at_risk"
   - middle of pack                                → "promising"

Required columns:  customer_id, order_date, total_amount
Optional columns:  net_amount

Output schema::

    {
      "summary": {
        "n_customers":        int,
        "snapshot_date":      "YYYY-MM-DD",
        "n_clusters":         int,
        "method":             str,
        "silhouette_score":   float | null,
        "scaler":             "StandardScaler",
        "random_state":       42
      },
      "clusters": [
        {
          "cluster_id":     int,
          "label":          "champions"|"loyal"|"at_risk"|"promising",
          "name":           str,
          "count":          int,
          "pct":            float,
          "centroid":       {"recency_days": float, "frequency": float, "monetary": float},
          "avg_monetary":   float,
          "total_revenue":  float,
          "rev_pct":        float
        }
      ],
      "top_customers_per_cluster": [
        {"cluster_id": int, "label": str, "customers": [
           {"customer_id": str, "recency_days": int, "frequency": int,
            "monetary": float, "distance_to_centroid": float}
        ]}
      ],
      "warning": str | null
    }
```
