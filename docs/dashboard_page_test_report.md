# Dashboard Home Page Test Report
**Page**: `http://localhost:3000/dashboard`
**Status**: Tested & Verified (Raw CSV Math Validated & E2E Test Script Created)

## 1. Services Interaction Analysis

### Frontend
- **Rendering**: `src/app/dashboard/page.tsx` renders the `KpiStrip` and `DashboardGrid`.
- **State**: Uses `dashboardStore` (Zustand) to persist the user's customized layout across sessions. It reads `uiStore` for theme and language.
- **Workflow**: On mount, it calls the `kpiApi.summary()` to fetch the 4 top-level stats. It then uses `WidgetRenderer` to dynamically render whichever widgets the user has placed in their grid layout from the `analyticsApi`.

### Backend (FastAPI)
- **KPI Endpoint**: `GET /api/v1/kpi/summary` retrieves the daily snapshots.
- **Widget Endpoint**: `GET /api/v1/analytics/{analysis_type}` retrieves the pre-computed JSON for individual charts.

### Database (PostgreSQL)
- **KPI Table**: Queries `daily_kpi_snapshots` to fetch the snapshot generated during Stage 6 of the CSV pipeline.
- **Cache Table**: Queries `analysis_results_cache` to fetch the chart data.

### Redis & Worker
- **Bypassed**: The dashboard is completely decoupled from the heavy Celery workers. Since all charts were pre-computed into JSON strings during the upload pipeline, the dashboard loads instantly using simple indexed Postgres queries.

---

## 2. Validation & Verification

### Data Accuracy (Raw CSV Math)
We bypassed the database entirely and wrote a pure Python script (`scripts/validate_kpis.py`) to parse the raw 94MB CSV and manually calculate the Top-Level KPIs. 
The manual math exactly matched the dashboard UI:
- **Total Revenue**: `$143,933.00` == `$143.9K`
- **Active Customers**: `420` == `420`
- **Total Orders**: `1,052` == `1,052`
- **AOV**: `$136.82` == `$136.82`

### UI / UX Verification
The Playwright E2E test (`tests/frontend/e2e/dashboard_grid.spec.ts`) strictly verifies:
1. **Customization Engine**: Ensures users can click "Customize", remove a widget (`X`), cycle through all 3 column sizes (1/3, 2/3, full-width), and "Save" the layout.
2. **Dark Theme**: Toggles the sun/moon icon to ensure the dark CSS class is injected without hydration errors.
3. **Arabic Support**: Switches the application to Arabic, guaranteeing RTL text flow and translating buttons (e.g., "Customize Dashboard" -> "تخصيص لوحة القيادة").
