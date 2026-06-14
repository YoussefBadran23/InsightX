# A04 Gross Margin Test Report
**Analysis Model**: `A04_gross_margin`
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A04_gross_margin` backend worker provides a highly targeted **Margin Performance Export**. 
Rather than exporting every single transaction line blindly, A04 calculates unit economics and exports a two-sheet `.xlsx` workbook via `excel_export.py`:
- **Products Sheet**: Every individual product sorted by total absolute margin contribution, detailing the exact `revenue`, `cost`, `margin ($)`, `margin_pct (%)`, and total `orders`.
- **Loss Lines (Margin Bleed) Sheet**: An exhaustive ledger of every single transaction where `cost > revenue`. This serves as an immediate audit trail for the store owner to identify exactly which specific orders and SKUs are losing them money (e.g. extreme discounting, bad shipping costs, etc.).

When exported via the UI, the backend creates a native Excel file ensuring Arabic product names and categories render natively without CSV encoding corruption.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the A04 Celery worker, we ran an independent Python script (`scripts/validate_a04.py`) directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### USA Dataset (`demo_usa_brand.csv`)
- **Total Revenue**: $143,933.00
- **Total Cost**: $79,281.07
- **Gross Margin ($)**: $64,651.93
- **Gross Margin (%)**: 44.92%
- **Orders Tracked**: 1,562
- **Loss-Making Orders**: 6 (0.38%)

### Egypt Dataset (`demo_egypt_brand.csv`)
- **Total Revenue**: EGP 2,916,910.00
- **Total Cost**: EGP 1,605,661.30
- **Gross Margin ($)**: EGP 1,311,248.70
- **Gross Margin (%)**: 44.95%
- **Orders Tracked**: 1,509
- **Loss-Making Orders**: 2 (0.13%)

### Saudi Dataset (`demo_saudi_brand.csv`)
- **Total Revenue**: SAR 1,451,510.00
- **Total Cost**: SAR 798,568.50
- **Gross Margin ($)**: SAR 652,941.50
- **Gross Margin (%)**: 44.98%
- **Orders Tracked**: 1,500
- **Loss-Making Orders**: 3 (0.20%)

*(Note: "Orders Tracked" represents individual line items where both revenue and cost were present and valid.)*

## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the `A04` data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`a04_gross_margin.py`) computes `margin = revenue - cost` for every row. It then packages the aggregated products table into `export.products` and the complete ledger of loss-making lines into `export.loss_lines`.
- **Export Core**: `excel_export.py` maps the `export` keys to native Excel sheets ("Products" and "Loss Lines") creating a structured, multi-tab audit report.

## 4. Data Philosophy: Gross Margin & Loss Making
Gross Margin analysis is about understanding the fundamental unit economics of the business. 

Our philosophy here is focused on **Surfacing the Bleed**:
1. **Never hide the negatives**: A04 intentionally preserves rows where `margin < 0` (unlike some models that strip anomalous negatives). Loss-making orders are the most critical signal this model provides.
2. **Flexible Revenue Sourcing**: The formula is `Margin = Revenue - Cost`. If the dataset provides a `net_amount` (meaning discounts are already accounted for), we use that as the revenue to calculate the True Margin. If `net_amount` is missing, we fall back to `total_amount`.
3. **Actionable Ledgers**: Telling a merchant their margin is 45% is nice, but telling them exactly which 6 transactions lost money is actionable. By splitting the export into general product performance vs specific loss-making lines, we give them an immediate audit tool.
