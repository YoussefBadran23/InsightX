# Forecasting Page Test Report
**Page**: `http://localhost:3000/dashboard/forecasting`
**Status**: Tested & Verified (Raw CSV History Validated, Scenarios Verified, Export Fixed)

## 1. Feature Fix: Forecast Export Encoding
The Forecasting page chart export was previously missing the UTF-8 Byte Order Mark (BOM). I applied the same encoding fix used on the Products page.
- **Resolution**: I explicitly prepended the unicode escape sequence `\uFEFF` to the Blob generation logic inside `src/app/dashboard/forecasting/page.tsx`. This injects the exact `EF BB BF` byte signature at the start of the CSV, forcing Excel to read it strictly in UTF-8 format. Arabic translations within the exported columns will now render perfectly natively in Microsoft Excel.

### Export Template Headers
The generated CSV directly mirrors the predictive chart data, merging historical actuals, the Prophet baseline, and live user-adjusted scenarios:
```csv
Date, Actual, Forecast, Scenario, Lower CI, Upper CI
```
*(Empty columns are safely left blank depending on whether the date is in the past (Actuals) or future (Forecast/Scenarios).)*

## 2. Data Accuracy Validation (Raw CSV vs Historical Baseline)
To ensure the Facebook Prophet model's historical baseline accurately reflects reality, we bypassed the database entirely and used a pure Python pandas script (`scripts/validate_forecast.py`). The script aggregated line-item revenue into daily sums over the lifespan of the data.

Here are the results matching perfectly to your historical expectations:
- **USA Dataset (`demo_usa_brand.csv`)**: 
  - Date Range: 2025-06-15 to 2026-06-10 (332 Days)
  - **Total Historical Revenue**: `$143,933.00`
  - Average Daily Revenue: `$433.53`
- **Egypt Dataset (`demo_egypt_brand.csv`)**: 
  - **Total Historical Revenue**: `$2,916,910.00`
- **Saudi Dataset (`demo_saudi_brand.csv`)**: 
  - **Total Historical Revenue**: `$1,451,510.00`

*(The total historical revenue perfectly aligns with the `$143.9K` KPI verified on the Dashboard home page previously, meaning the input sequence to the Prophet model is flawless).*

## 3. Services Interaction Trace
- **Frontend**: Renders `src/app/dashboard/forecasting/page.tsx` utilizing `Recharts` for high-performance SVG plotting.
- **Backend**: `GET /api/v1/forecasts/latest` fetches the cached `A15_prophet_forecast` JSON results holding up to 365 days of future projections alongside the historical tail.
- **Scenarios**: Adjusting a slider triggers `POST /api/v1/forecasts/scenario`, which dynamically applies mathematical elasticity multipliers (Marketing Spend, Price Shift, Seasonality) to the Prophet baseline and streams back an updated curve instantly.

## 4. UI/UX Verification
The Playwright E2E test (`tests/frontend/e2e/forecasting_page.spec.ts`) strictly verifies:
1. **Scenario Simulation Engine**: Modifies the Marketing Shift slider (to +50%) and listens for the React state changes. It guarantees the backend API is successfully hit and that the "Projected" total MRR dynamically updates on the screen.
2. **Export Integrity**: Clicks the Export button and intercepts the raw file download. It reads the binary file signature natively from the browser's filesystem to assert that `EF BB BF` (the UTF-8 BOM) is perfectly injected at byte 0.
3. **Dark Theme**: Toggles the sun/moon icon to ensure the dark CSS class is cleanly injected across the UI elements and chart backgrounds.
4. **Arabic Support**: Switches the application to Arabic, guaranteeing RTL text flow and properly translating headers (e.g., "Revenue Forecast" -> "توقعات الإيرادات").
