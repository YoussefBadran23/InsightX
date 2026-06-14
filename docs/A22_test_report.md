# A22 Test Report
**Analysis Model**: `A22_fulfillment_sla`
**Description**: Delivery time distribution + SLA-compliance rate.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A22_fulfillment_sla` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `orders`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Orders**: 1562
- **Sla Threshold Days**: 7
- **Sla Compliance Pct**: 52.62
- **Avg Delivery Days**: 6.92
- **Median Delivery Days**: 7.00
- **P90 Delivery Days**: 13.00
- **P99 Delivery Days**: 14.00
- **Max Delivery Days**: 14

### Egypt Brand Dataset
- **N Orders**: 1509
- **Sla Threshold Days**: 7
- **Sla Compliance Pct**: 58.38
- **Avg Delivery Days**: 6.69
- **Median Delivery Days**: 6.00
- **P90 Delivery Days**: 13.00
- **P99 Delivery Days**: 14.00
- **Max Delivery Days**: 14

### Saudi Brand Dataset
- **N Orders**: 1500
- **Sla Threshold Days**: 7
- **Sla Compliance Pct**: 56.47
- **Avg Delivery Days**: 6.79
- **Median Delivery Days**: 7.00
- **P90 Delivery Days**: 13.00
- **P99 Delivery Days**: 14.00
- **Max Delivery Days**: 14


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A22_fulfillment_sla.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A22 — Fulfillment SLA Analysis.

Distribution of `delivery_days` plus SLA-compliance rate. Default SLA is 7
days; the dashboard can pass a custom threshold via env or future param.

Required columns:  delivery_days
Optional columns:  status, order_date, region, country, product_id, product_name, category
```
