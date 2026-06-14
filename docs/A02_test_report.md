# A02 RFM Scoring Test Report
**Analysis Model**: `A02_rfm_scoring`
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A02_rfm_scoring` backend worker provides a highly detailed **Full Customer Roster Export**. 
Instead of just exporting raw transactions (which A01 handles), A02 mathematically scores every individual customer and exports a structured dataset containing:
- `customer_id` and `name`
- `recency_days` (Days since last purchase)
- `frequency` (Total distinct orders)
- `monetary` (Total lifetime spend)
- `R`, `F`, `M` (Individual 1-5 quintile scores)
- `RFM_score` (The concatenated score, e.g., "555")
- `segment` (The assigned behavioral segment label, e.g., "Champions", "At Risk")

When exported via the UI, `excel_export.py` translates this data into a clean, multi-sheet `.xlsx` file. Because it uses native Excel serialization, it handles Arabic names and segments flawlessly.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the A02 Celery worker, we ran an independent Python script (`scripts/validate_a02.py`) directly against the 3 raw demo CSVs to group customers and calculate their core metrics. The baseline aggregations match the backend logic perfectly.

### USA Dataset (`demo_usa_brand.csv`)
- **Customers**: 420
- **Snapshot Date**: 2026-06-10
- **Total Revenue**: $140,905.92
- **Avg Recency**: 122.4 days
- **Avg Frequency**: 2.5 orders
- **Avg Monetary**: $335.49

### Egypt Dataset (`demo_egypt_brand.csv`)
- **Customers**: 420
- **Snapshot Date**: 2026-06-10
- **Total Revenue**: EGP 2,851,054.56
- **Avg Recency**: 111.24 days
- **Avg Frequency**: 2.46 orders
- **Avg Monetary**: EGP 6,788.23

### Saudi Dataset (`demo_saudi_brand.csv`)
- **Customers**: 420
- **Snapshot Date**: 2026-06-10
- **Total Revenue**: SAR 1,412,952.30
- **Avg Recency**: 107.96 days
- **Avg Frequency**: 2.5 orders
- **Avg Monetary**: SAR 3,364.17

*(Note: The demographic count of 420 distinct customers across all three regions is consistent due to the procedural generation of the demo datasets).*

## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the `A02` live data. When the Export ⋮ menu is clicked, it calls `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`a02_rfm_scoring.py`) calculates the quintiles using `pd.qcut` and packages the exhaustive per-customer roster under the `export.customers` key.
- **Export Core**: `excel_export.py` converts this dict of arrays into a formatted multi-sheet `.xlsx` file, ensuring the dataset is fully separated into clear readable tables.

## 4. Data Philosophy: RFM Segmentation
RFM is a behavioral scoring methodology used to segment customers based on their purchasing habits.

1. **Recency (R)**: Days between the snapshot date (the newest transaction in the dataset) and the customer's last order. *Lower days = higher score (5).*
2. **Frequency (F)**: Total number of distinct orders placed. *Higher orders = higher score (5).*
3. **Monetary (M)**: Total net spend (or gross if net is unavailable). *Higher spend = higher score (5).*

**Robust Scoring Strategy**:
InsightX calculates the RFM score dynamically for *every* uploaded dataset. Customers are ranked and distributed into **quintiles (1 to 5)**. This means a "Champion" (score 555) in a new store might only spend $500, while a "Champion" in a luxury enterprise store might spend $50,000. The system dynamically scales to the specific store's financial reality rather than using hardcoded threshold dollars, ensuring the insights are always relative and mathematically accurate to that specific business.
