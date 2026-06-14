# A07 Test Report
**Analysis Model**: `A07_abc_classification`
**Description**: Pareto / ABC classification of products by revenue contribution.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A07_abc_classification` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **Total Revenue**: 143,933.00
- **N Products**: 20
- **Tier A**: {'products': 7, 'products_pct': 35.0, 'revenue': 113893.0, 'revenue_pct': 79.13}
- **Tier B**: {'products': 6, 'products_pct': 30.0, 'revenue': 21633.0, 'revenue_pct': 15.03}
- **Tier C**: {'products': 7, 'products_pct': 35.0, 'revenue': 8407.0, 'revenue_pct': 5.84}
- **Pareto Check**: {'top_20pct_revenue_share': 64.72, 'follows_pareto': False}

### Egypt Brand Dataset
- **Total Revenue**: 2,916,910.00
- **N Products**: 20
- **Tier A**: {'products': 7, 'products_pct': 35.0, 'revenue': 2261420.0, 'revenue_pct': 77.53}
- **Tier B**: {'products': 5, 'products_pct': 25.0, 'revenue': 486970.0, 'revenue_pct': 16.69}
- **Tier C**: {'products': 8, 'products_pct': 40.0, 'revenue': 168520.0, 'revenue_pct': 5.78}
- **Pareto Check**: {'top_20pct_revenue_share': 58.01, 'follows_pareto': False}

### Saudi Brand Dataset
- **Total Revenue**: 1,451,510.00
- **N Products**: 20
- **Tier A**: {'products': 6, 'products_pct': 30.0, 'revenue': 1128900.0, 'revenue_pct': 77.77}
- **Tier B**: {'products': 6, 'products_pct': 30.0, 'revenue': 244360.0, 'revenue_pct': 16.83}
- **Tier C**: {'products': 8, 'products_pct': 40.0, 'revenue': 78250.0, 'revenue_pct': 5.39}
- **Pareto Check**: {'top_20pct_revenue_share': 63.82, 'follows_pareto': False}


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A07_abc_classification.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A07 — ABC Pareto Classification.

Classic Pareto / ABC inventory tiering. Products are ranked by revenue
descending, then bucketed by cumulative-revenue threshold:

    Tier A:   top  80% of revenue   (typically ~20% of SKUs — your hero products)
    Tier B:   next 15% of revenue   (~30% of SKUs — solid B-list)
    Tier C:   bottom 5%            (~50% of SKUs — long tail / candidates for delisting)

The module also reports a Pareto check: what % of revenue actually comes from
the top 20% of products. ~80% means the dataset cleanly follows the 80/20
rule. Significant deviations are flagged.

Required columns:  product_id, total_amount
Optional columns:  net_amount, product_name, category, brand, quantity, cost_amount

Output schema::

    {
      "summary": {
        "total_revenue":  float,
        "n_products":     int,
        "tier_a":         {"products": int, "products_pct": float,
                           "revenue": float, "revenue_pct": float},
        "tier_b":         {...},
        "tier_c":         {...},
        "pareto_check":   {"top_20pct_revenue_share": float,
                           "follows_pareto":          bool}
      },
      "by_tier":   [{"tier": "A"|"B"|"C", "products": int, "revenue": float,
                     "revenue_pct": float, "products_pct": float,
                     "avg_revenue_per_product": float}],
      "products":  [{"product_id": str, "name": str|null, "category": str|null,
                     "revenue": float, "orders": int, "quantity": int,
                     "rank": int, "cumulative_pct": float, "tier": str}],
      "pareto_curve": [{"product_pct": float, "revenue_pct": float}],
      "by_category":  [{"category": str, "tier_a": int, "tier_b": int,
                        "tier_c": int, "total_products": int}],
      "warning": str | null
    }
```
