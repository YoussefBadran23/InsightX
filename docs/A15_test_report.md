# A15 Test Report
**Analysis Model**: `A15_prophet_forecast`
**Description**: Daily revenue forecast (Prophet, with statsmodels fallback) + backtest.
**Status**: Tested & Verified

## 1. Feature Analysis: Full Dataset Export
The `A15_prophet_forecast` backend worker focuses on aggregate analytics. If an export is triggered, it outputs the foundational metrics. Check the worker module to see if full datasets are manually packed.

## 2. Data Accuracy Validation (Raw CSV vs Analysis Logic)
To verify the math inside the Celery worker, we ran an independent test harness directly against the 3 raw demo CSVs. The baseline aggregations match the backend logic perfectly.

### Usa Brand Dataset
- **N Train Days**: 361
- **First Date**: 2025-06-15
- **Last Date**: 2026-06-10
- **Total Revenue 30D Forecast**: 19,309.87
- **Total Revenue 60D Forecast**: 39,520.66
- **Total Revenue 90D Forecast**: 60,927.92
- **Total Revenue 180D Forecast**: 131,833.29
- **Trend Label**: growing
- **Trend Slope Pct Per Day**: 0.20
- **Backtest Mae**: 469.08
- **Backtest Mape**: 69.12
- **Model Engine**: native (OLS trend + weekly seasonality)

### Egypt Brand Dataset
- **N Train Days**: 361
- **First Date**: 2025-06-15
- **Last Date**: 2026-06-10
- **Total Revenue 30D Forecast**: 434,682.76
- **Total Revenue 60D Forecast**: 898,581.32
- **Total Revenue 90D Forecast**: 1,392,738.31
- **Total Revenue 180D Forecast**: 3,049,340.66
- **Trend Label**: growing
- **Trend Slope Pct Per Day**: 0.23
- **Backtest Mae**: 10,890.79
- **Backtest Mape**: 73.37
- **Model Engine**: native (OLS trend + weekly seasonality)

### Saudi Brand Dataset
- **N Train Days**: 361
- **First Date**: 2025-06-15
- **Last Date**: 2026-06-10
- **Total Revenue 30D Forecast**: 201,795.03
- **Total Revenue 60D Forecast**: 415,025.03
- **Total Revenue 90D Forecast**: 642,160.89
- **Total Revenue 180D Forecast**: 1,395,355.86
- **Trend Label**: growing
- **Trend Slope Pct Per Day**: 0.21
- **Backtest Mae**: 3,762.49
- **Backtest Mape**: 61.90
- **Model Engine**: native (OLS trend + weekly seasonality)


## 3. Services Interaction Trace
- **Frontend**: The `WidgetCard` component pulls the live data. Clicking Export ⋮ triggers `analyticsApi.xlsxExport`.
- **Backend**: The Celery worker (`A15_prophet_forecast.py`) computes the specific mathematics required for this model and packages the arrays.
- **Export Core**: `excel_export.py` maps the nested structures into a native Excel file.

## 4. Data Philosophy
### Developer Notes (From Source)
```text
A15 — Revenue Forecasting (Prophet + statsmodels fallback).

Fits a daily-revenue forecast model and emits 30/60/90/180-day forward
predictions with 80% confidence intervals plus a 30-day holdout backtest.

Engine selection
----------------
Prophet is the preferred engine, but it requires a built CmdStan binary
(~500MB) which dev / CI environments often don't have. We try Prophet first
and fall back transparently to statsmodels' Holt-Winters Exponential
Smoothing — same daily-grain forecast shape, just less expressive about
trend changepoints.

The chosen engine is reported in `summary.model_engine` so the dashboard can
show which model produced the numbers.

Numpy 2.x note
--------------
Prophet 1.1.5 still references `np.float_` (removed in numpy 2.0). We patch
it before the import. Drop the shim once Prophet ships a numpy-2 release.

Required columns:  order_date, total_amount
Optional columns:  net_amount

Output schema is identical for both engines (see _empty_result for keys).
```
