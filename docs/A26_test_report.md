# A26 Test Report
**Analysis Model**: `A26_sentiment_ltv`
**Description**: Pearson correlation between per-customer sentiment and LTV.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A26_sentiment_ltv` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `customers`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Customers**: 236
- **N Comments Total**: 381
- **Pearson Correlation**: -0.00
- **Interpretation**: no relationship — sentiment doesn't predict spend
- **Lift Pos Vs Neg Pct**: 25.16
- **Avg Ltv Positive**: 174.23
- **Avg Ltv Negative**: 139.21

### Egypt Brand Dataset
- **N Customers**: 221
- **N Comments Total**: 354
- **Pearson Correlation**: -0.00
- **Interpretation**: no relationship — sentiment doesn't predict spend
- **Lift Pos Vs Neg Pct**: 35.00
- **Avg Ltv Positive**: 3,670.34
- **Avg Ltv Negative**: 2,718.85

### Saudi Brand Dataset
- **N Customers**: 218
- **N Comments Total**: 347
- **Pearson Correlation**: -0.01
- **Interpretation**: no relationship — sentiment doesn't predict spend
- **Lift Pos Vs Neg Pct**: 42.93
- **Avg Ltv Positive**: 1,751.90
- **Avg Ltv Negative**: 1,225.71


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A26_sentiment_ltv.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A26 — Sentiment × LTV Correlation.

Joins per-customer sentiment (from comment_text) with per-customer lifetime
value, then reports the correlation. Surfaces the lift in spend between
positive-sentiment and negative-sentiment customers.

Required columns:  comment_text, customer_id, total_amount
Optional:          order_date, net_amount
```
