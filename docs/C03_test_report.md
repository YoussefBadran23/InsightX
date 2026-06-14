# C03 Test Report
**Analysis Model**: `C03_geo_distribution`
**Description**: Customer count + revenue by city/region/country.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `C03_geo_distribution` backend worker exports a natively mapped `.xlsx` workbook containing the following multi-sheet data structures: `cities`. Because it uses native Excel serialization via `excel_export.py`, it perfectly preserves Arabic textual data.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Customers**: 420
- **N Unique Cities**: 12
- **N Unique Regions**: 1
- **N Unique Countries**: 1
- **Top Region**: {'region': 'North America', 'customers': 420, 'orders': 1562, 'cust_pct': 100.0, 'revenue': 143933.0}
- **Top Country**: {'country': 'United States', 'customers': 420, 'orders': 1562, 'cust_pct': 100.0, 'revenue': 143933.0}
- **Top City**: {'customer_city': 'Brooklyn', 'customers': 90, 'orders': 340, 'cust_pct': 21.43, 'revenue': 31967.0, 'region': 'North America'}

### Egypt Brand Dataset
- **N Customers**: 420
- **N Unique Cities**: 10
- **N Unique Regions**: 1
- **N Unique Countries**: 1
- **Top Region**: {'region': 'MENA', 'customers': 420, 'orders': 1509, 'cust_pct': 100.0, 'revenue': 2916910.0}
- **Top Country**: {'country': 'Egypt', 'customers': 420, 'orders': 1509, 'cust_pct': 100.0, 'revenue': 2916910.0}
- **Top City**: {'customer_city': 'Cairo', 'customers': 148, 'orders': 526, 'cust_pct': 35.24, 'revenue': 950780.0, 'region': 'MENA'}

### Saudi Brand Dataset
- **N Customers**: 420
- **N Unique Cities**: 10
- **N Unique Regions**: 1
- **N Unique Countries**: 1
- **Top Region**: {'region': 'MENA', 'customers': 420, 'orders': 1500, 'cust_pct': 100.0, 'revenue': 1451510.0}
- **Top Country**: {'country': 'السعودية', 'customers': 420, 'orders': 1500, 'cust_pct': 100.0, 'revenue': 1451510.0}
- **Top City**: {'customer_city': 'الرياض', 'customers': 146, 'orders': 527, 'cust_pct': 34.76, 'revenue': 510280.0, 'region': 'MENA'}


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`C03_geo_distribution.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
C03 — Customer Geographic Distribution.

Map-friendly per-region / per-city customer counts. Eligible if at least one
of (customer_city, region) is present; country adds an extra level.

Required columns:  customer_id   (city OR region required, OR-condition)
Optional:          customer_city, region, country, country_code, total_amount
```
