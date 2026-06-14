# C01 Test Report
**Analysis Model**: `C01_demographics`
**Description**: Age + gender demographic distribution.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `C01_demographics` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Customers**: 420
- **Has Gender**: True
- **Has Age**: True
- **Age Source**: age column

### Egypt Brand Dataset
- **N Customers**: 420
- **Has Gender**: True
- **Has Age**: True
- **Age Source**: age column

### Saudi Brand Dataset
- **N Customers**: 420
- **Has Gender**: True
- **Has Age**: True
- **Age Source**: age column


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`C01_demographics.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
C01 — Customer Demographics.

Distribution of gender / age / age-bracket from any combination of those
columns. Eligible if at least one of (gender, age, birth_date) is present.

Required columns:  (none — dynamic OR-condition handled by schema.check_eligibility)
Optional columns:  gender, age, birth_date, customer_id, total_amount
```
