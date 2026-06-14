# A06 Test Report
**Analysis Model**: `A06_geographic_revenue`
**Description**: Revenue by region/country/city with concentration metrics.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A06_geographic_revenue` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `cities`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **Total Revenue**: 143,933.00
- **N Regions**: 1
- **N Countries**: 1
- **N Cities**: 12
- **Top Region**: {'name': 'North America', 'revenue': 143933.0, 'pct': 100.0}
- **Top Country**: {'name': 'United States', 'revenue': 143933.0, 'pct': 100.0}
- **Top 3 Share Pct**: 100.00
- **Top 5 Share Pct**: 100.00
- **Top 10 Share Pct**: 100.00
- **Herfindahl Index Region**: 1.00
- **Herfindahl Label**: concentrated

### Egypt Brand Dataset
- **Total Revenue**: 2,916,910.00
- **N Regions**: 1
- **N Countries**: 1
- **N Cities**: 10
- **Top Region**: {'name': 'MENA', 'revenue': 2916910.0, 'pct': 100.0}
- **Top Country**: {'name': 'Egypt', 'revenue': 2916910.0, 'pct': 100.0}
- **Top 3 Share Pct**: 100.00
- **Top 5 Share Pct**: 100.00
- **Top 10 Share Pct**: 100.00
- **Herfindahl Index Region**: 1.00
- **Herfindahl Label**: concentrated

### Saudi Brand Dataset
- **Total Revenue**: 1,451,510.00
- **N Regions**: 1
- **N Countries**: 1
- **N Cities**: 10
- **Top Region**: {'name': 'MENA', 'revenue': 1451510.0, 'pct': 100.0}
- **Top Country**: {'name': 'السعودية', 'revenue': 1451510.0, 'pct': 100.0}
- **Top 3 Share Pct**: 100.00
- **Top 5 Share Pct**: 100.00
- **Top 10 Share Pct**: 100.00
- **Herfindahl Index Region**: 1.00
- **Herfindahl Label**: concentrated


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A06_geographic_revenue.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A06 — Geographic Revenue Analysis.

Slices revenue, orders, customers, and AOV by geography. The module gracefully
degrades through the available hierarchy:

    country  →  region  →  customer_city

…with concentration metrics that flag whether revenue is "Pareto-heavy" (top
3 regions carry >70%) or evenly distributed.

Concentration metrics
---------------------
- **Top-N share**: % of total revenue from the top 1, 3, 5, 10 entities.
- **Herfindahl index** (HHI, 0–1 normalized): sum of squared shares.
  Lower = more diffuse market; higher = concentrated. Standard antitrust
  thresholds: <0.15 unconcentrated, 0.15–0.25 moderate, >0.25 concentrated.

Required columns:  region, total_amount
Optional columns:  net_amount, country, country_code, customer_city,
                   customer_id, order_date, latitude, longitude

Output schema::

    {
      "summary": {
        "total_revenue": float,
        "n_regions":   int,
        "n_countries": int,
        "n_cities":    int,
        "top_region":     {"name": str, "revenue": float, "pct": float},
        "top_country":    {...} | null,
        "top_3_share_pct":  float,
        "top_5_share_pct":  float,
        "top_10_share_pct": float,
        "herfindahl_index_region": float,   # 0..1
        "herfindahl_label":  "diffuse"|"moderate"|"concentrated"
      },
      "by_region":   [{"region": str, "revenue": float, "orders": int,
                       "customers": int, "aov": float, "pct": float, "rank": int}],
      "by_country":  [...],
      "by_city":     [...],            # top 20
      "region_trend": {"monthly": [...]},   # if order_date present
      "geo_points":  [{"lat": float, "lng": float, "revenue": float}],  # if lat/lng
      "warning": str | null
    }
```
