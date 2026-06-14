# A23 Test Report
**Analysis Model**: `A23_product_lifecycle`
**Description**: Product life-cycle stages from weekly sales-velocity decay.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A23_product_lifecycle` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `products`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Products**: 20
- **Snapshot Date**: 2026-06-10
- **Metric**: units sold per week
- **By Stage**: {'maturity': 16, 'decline': 4}

### Egypt Brand Dataset
- **N Products**: 20
- **Snapshot Date**: 2026-06-10
- **Metric**: units sold per week
- **By Stage**: {'maturity': 13, 'decline': 6, 'end_of_life': 1}

### Saudi Brand Dataset
- **N Products**: 20
- **Snapshot Date**: 2026-06-10
- **Metric**: units sold per week
- **By Stage**: {'maturity': 11, 'decline': 8, 'end_of_life': 1}


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A23_product_lifecycle.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A23 — Product Life-Cycle / Sales Velocity Decay.

For each product, computes weekly sales velocity (units sold per week if
quantity is available, else orders per week). Classifies products into
lifecycle stages by comparing recent velocity to peak velocity:

- introduction:   <8 weeks since first sale
- growth:         current velocity is 80%+ of peak, peak is recent
- maturity:       current velocity is 50-100% of peak, plateau
- decline:        current velocity < 50% of peak AND peak was >8 weeks ago
- end-of-life:    no sales in last 4 weeks AND product has history

Required columns:  product_id, total_amount, order_date
Optional:          quantity, product_name, category, product_status
```
