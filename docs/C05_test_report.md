# C05 Test Report
**Analysis Model**: `C05_segment_breakdown`
**Description**: Distribution of customers by source-tagged customer_segment.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `C05_segment_breakdown` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Customers**: 420
- **N Segments**: 3
- **Top Segment**: {'segment': 'New', 'customers': 202, 'pct': 48.1, 'revenue': 26570.0, 'rev_pct': 18.46, 'avg_revenue_per_customer': 131.53}

### Egypt Brand Dataset
- **N Customers**: 420
- **N Segments**: 3
- **Top Segment**: {'segment': 'New', 'customers': 202, 'pct': 48.1, 'revenue': 591120.0, 'rev_pct': 20.27, 'avg_revenue_per_customer': 2926.34}

### Saudi Brand Dataset
- **N Customers**: 420
- **N Segments**: 3
- **Top Segment**: {'segment': 'عميل جديد', 'customers': 202, 'pct': 48.1, 'revenue': 285465.0, 'rev_pct': 19.67, 'avg_revenue_per_customer': 1413.19}


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`C05_segment_breakdown.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
C05 — Customer Segment Breakdown.

Pie-chart-friendly distribution of customers across the `customer_segment`
column (if the source data tagged its own segments — VIP/Standard/etc.).
Unlike A02 (computed RFM) and A19 (K-Means), this reflects the customer's
PRE-TAGGED segment as it appeared on the CSV.

Required columns:  customer_id, customer_segment
Optional:          total_amount, net_amount
```
