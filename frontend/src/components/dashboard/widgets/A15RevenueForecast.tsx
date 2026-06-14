'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A15 · Revenue Forecast — "What will revenue be over the next 30–90 days?"
//
// Features:
//   1. Fan Chart (ComposedChart) — the classic predictive visualisation:
//      · Last 90 days of actuals as solid bars
//      · Forecast line (dashed) continuing seamlessly into the future
//      · Shaded confidence-interval cone (semi-transparent Area)
//      · A seamless "stitching point" where the last historical date connects
//        to the first forecast date so the visual feels continuous.
//
//   2. Insight summary metrics:
//      · 30-day / 90-day forecast totals
//      · Trend label + daily slope
//      · MAPE trust score with colour coding (green / amber / red)
//
//   3. Horizon toggle — 30 / 60 / 90 day view selector
//
//   4. Portal Drawer (createPortal → document.body):
//      · Left panel: Prediction Ledger (weekly forecast table)
//      · Right panel: Weekly Seasonality bar chart + full trend line chart
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  BarChart,
} from 'recharts';
import {
  TrendingUp,
  X,
  ArrowUpRight,
  Radio,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CalendarDays,
  Download,
} from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
export function A15RevenueForecast() {
  const storeData = useAnalyticsStore((s) => s.modules['a15']) || {};
  const data = storeData;
  const drilldown = storeData;

// ── Type definitions ───────────────────────────────────────────────────────

interface HistoryPoint {
  date: string;
  actual: number;
  fitted: number;
  lower: number;
  upper: number;
}

interface ForecastPoint {
  date: string;
  yhat: number;
  lower: number;
  upper: number;
  horizon: number;
}

interface WeeklySeasonality {
  day_idx: number;
  day: string;
  value: number;
}

interface TrendPoint {
  date: string;
  value: number;
}

interface A15Data {
  summary: {
    n_train_days: number;
    first_date: string;
    last_date: string;
    total_revenue_30d_forecast: number;
    total_revenue_60d_forecast: number;
    total_revenue_90d_forecast: number;
    total_revenue_180d_forecast: number;
    trend_label: string;
    trend_slope_pct_per_day: number;
    backtest_mae: number;
    backtest_mape: number;
    model_engine: string;
  };
  history: HistoryPoint[];
  forecast: ForecastPoint[];
  decomposition: {
    trend: TrendPoint[] | null;
    weekly: WeeklySeasonality[] | null;
    yearly: null;
  };
  warning: string | null;
  currency: string;
}


// ── Helpers ────────────────────────────────────────────────────────────────

// Delegates to the global formatter so the value is converted to and labelled
// with the USER'S preferred currency. The old local Intl call formatted the
// base-USD number with the dataset's currency code — no conversion, and it
// ignored a currency change in Settings. The `currency` param is kept so the
// 11 call sites don't need touching, but it's intentionally unused.
function fmtCurrency(value: number, _currency: string, compact = false): string {
  return formatMoney(value, compact);
}

function fmtDate(dateStr: string): string {
  try {
    return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function fmtDateShort(dateStr: string): string {
  try {
    return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

// ── Merged chart point: history side has `actual`, forecast side has `yhat`
interface ChartPoint {
  date: string;
  label: string;
  actual?: number;       // historical bar
  yhat?: number;         // forecast line
  lower?: number;        // CI lower
  upper?: number;        // CI upper (used as range: [lower, upper])
  ciBand?: [number, number]; // For Recharts Area range
  isTransition?: boolean; // the bridge point
}

// ── Custom Tooltip ─────────────────────────────────────────────────────────

function FanChartTooltip({ active, payload, label, currency }: {
  active?: boolean;
  payload?: any[];
  label?: string;
  currency: string;
}) {
  if (!active || !payload?.length || !label) return null;

  const dataPoint = payload[0]?.payload as ChartPoint;
  const isForecast = dataPoint.yhat !== undefined && dataPoint.actual === undefined;
  const isTransition = dataPoint.isTransition;

  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2.5 text-xs shadow-lg backdrop-blur dark:border-white/10 dark:bg-surface-card/95 min-w-[170px]">
      <div className="mb-2 font-bold text-gray-900 dark:text-white flex items-center gap-1.5">
        {isForecast ? (
          <span className="w-2 h-2 rounded-full bg-violet-500 shrink-0" />
        ) : (
          <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
        )}
        {fmtDate(dataPoint.date)}
        {isForecast && (
          <span className="text-[9px] font-semibold uppercase tracking-wide text-violet-500 bg-violet-50 dark:bg-violet-950/30 px-1.5 py-0.5 rounded-full ml-1">
            Forecast
          </span>
        )}
        {isTransition && (
          <span className="text-[9px] font-semibold uppercase tracking-wide text-amber-500 bg-amber-50 dark:bg-amber-950/30 px-1.5 py-0.5 rounded-full ml-1">
            Today
          </span>
        )}
      </div>
      <div className="space-y-1 text-slate-600 dark:text-slate-300">
        {dataPoint.actual !== undefined && (
          <div className="flex justify-between gap-4">
            <span>Actual:</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {fmtCurrency(dataPoint.actual, currency)}
            </span>
          </div>
        )}
        {dataPoint.yhat !== undefined && (
          <div className="flex justify-between gap-4">
            <span>Predicted:</span>
            <span className="font-semibold text-violet-700 dark:text-violet-400">
              {fmtCurrency(dataPoint.yhat, currency)}
            </span>
          </div>
        )}
        {dataPoint.lower !== undefined && dataPoint.upper !== undefined && (
          <div className="flex justify-between gap-4 text-[10px] text-slate-400">
            <span>90% CI:</span>
            <span>
              {fmtCurrency(Math.max(0, dataPoint.lower), currency)} – {fmtCurrency(dataPoint.upper, currency)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [horizon, setHorizon] = useState<30 | 60 | 90>(30);

  const summary = data.summary;
  const currency = data.currency || 'USD';
  const history = data.history as HistoryPoint[];
  const forecast = data.forecast as ForecastPoint[];
  const weekly = data.decomposition?.weekly as WeeklySeasonality[] | null;
  const trend = data.decomposition?.trend as TrendPoint[] | null;

  // ── Build chart dataset ────────────────────────────────────────────────
  // Show last 60 days of history + selected horizon of forecast
  const HISTORY_DISPLAY = 60;

  const chartData = useMemo((): ChartPoint[] => {
    const recentHistory = history.slice(-HISTORY_DISPLAY);
    const forecastSlice = forecast.slice(0, horizon);

    // Historical points: bar = actual
    const histPoints: ChartPoint[] = recentHistory.map((h) => ({
      date: h.date,
      label: fmtDateShort(h.date),
      actual: Math.max(0, h.actual),
      yhat: undefined,
      lower: undefined,
      upper: undefined,
    }));

    // Transition point: last historical day bridges into forecast
    // We carry the last actual as a ghost for visual continuity
    const lastH = recentHistory[recentHistory.length - 1];
    const firstF = forecastSlice[0];

    // Add a "bridge" point at the last historical date with both actual and forecast start
    const bridgePoint: ChartPoint = {
      date: lastH.date,
      label: fmtDateShort(lastH.date),
      actual: Math.max(0, lastH.actual),
      yhat: firstF ? firstF.yhat : undefined,
      lower: firstF ? Math.max(0, firstF.lower) : undefined,
      upper: firstF ? firstF.upper : undefined,
      isTransition: true,
    };

    // Replace the last history point with the bridge
    histPoints[histPoints.length - 1] = bridgePoint;

    // Forecast points
    const fPoints: ChartPoint[] = forecastSlice.map((f) => ({
      date: f.date,
      label: fmtDateShort(f.date),
      actual: undefined,
      yhat: Math.max(0, f.yhat),
      lower: Math.max(0, f.lower),
      upper: f.upper,
    }));

    return [...histPoints, ...fPoints];
  }, [history, forecast, horizon]);

  // X-axis tick sampler: show every ~14 labels
  const xAxisTicks = useMemo(() => {
    const step = Math.max(1, Math.floor(chartData.length / 8));
    return chartData
      .filter((_, i) => i % step === 0 || i === chartData.length - 1)
      .map((d) => d.date);
  }, [chartData]);

  // ── MAPE badge colour ──────────────────────────────────────────────────
  const mape = summary.backtest_mape;
  const mapeColor =
    mape < 15
      ? { text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-900/20', label: 'High Confidence' }
      : mape < 25
      ? { text: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-900/20', label: 'Moderate Confidence' }
      : { text: 'text-red-500 dark:text-red-400', bg: 'bg-red-50 dark:bg-red-900/20', label: 'Low Confidence' };

  const MapeIcon = mape < 15 ? ShieldCheck : mape < 25 ? ShieldAlert : AlertTriangle;

  // ── Forecast horizon metric ────────────────────────────────────────────
  const forecastTotal =
    horizon === 30
      ? summary.total_revenue_30d_forecast
      : horizon === 60
      ? summary.total_revenue_60d_forecast
      : summary.total_revenue_90d_forecast;

  // ── Translations ───────────────────────────────────────────────────────
  const L = ar
    ? {
        forecastLabel: 'الإيرادات المتوقعة',
        trendLabel: 'اتجاه النمو',
        drillBtn: 'استكشاف تفاصيل التوقعات',
        drawerTitle: 'تحليل عمق التوقعات: النموذج التنبؤي',
        ledgerTitle: 'جدول الإيرادات التنبؤية الأسبوعية',
        seasonTitle: 'الموسمية الأسبوعية',
        trendChartTitle: 'الاتجاه العام للإيرادات',
        close: 'إغلاق',
        week: 'الأسبوع',
        predicted: 'متوقع',
        confInterval: 'نطاق الثقة 90%',
        model: 'المحرك التنبؤي',
        day: 'اليوم',
        effect: 'التأثير الموسمي',
        exportCSV: 'تصدير CSV',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightTrend: 'الزخم التنبؤي',
        insightHorizon: 'آفاق الإيرادات',
        insightReliability: 'موثوقية النموذج',
      }
    : {
        forecastLabel: 'Revenue Forecast',
        trendLabel: 'Growth Trend',
        drillBtn: 'Explore Forecast Details',
        drawerTitle: 'Revenue Forecast & Model Decomposition',
        ledgerTitle: 'Weekly Prediction Ledger',
        seasonTitle: 'Weekly Seasonality Effect',
        trendChartTitle: 'Underlying Revenue Trend',
        close: 'Close',
        week: 'Week',
        predicted: 'Predicted',
        confInterval: '90% Confidence Interval',
        model: 'Prediction Engine',
        day: 'Day',
        effect: 'Seasonal Effect',
        exportCSV: 'Export CSV',
        aiInsightsTitle: 'AI Insights',
        insightTrend: 'Predictive Momentum',
        insightHorizon: 'Revenue Horizon',
        insightReliability: 'Model Reliability',
      };

  // ── Drawer: weekly forecast table (grouped by week) ───────────────────
  const weeklyLedger = useMemo(() => {
    const weeks: { weekLabel: string; days: ForecastPoint[] }[] = [];
    let current: ForecastPoint[] = [];
    forecast.slice(0, 90).forEach((f, i) => {
      current.push(f);
      if (current.length === 7 || i === forecast.slice(0, 90).length - 1) {
        weeks.push({
          weekLabel: `${fmtDate(current[0].date)} – ${fmtDate(current[current.length - 1].date)}`,
          days: [...current],
        });
        current = [];
      }
    });
    return weeks;
  }, [forecast]);

  // ── Colour palette for weekly bars ────────────────────────────────────
  const weeklyBarFill = (value: number) => (value >= 0 ? '#8b5cf6' : '#f87171');

  const handleExportCsv = () => {
    let csvContent = '';

    if (forecast?.length) {
      csvContent += 'Daily Revenue Forecast\n';
      csvContent += ['Date', 'Predicted Revenue', 'Lower Bound (90% CI)', 'Upper Bound (90% CI)'].join(',') + '\n';
      forecast.slice(0, 90).forEach(r => {
        csvContent += [
          r.date, r.yhat, r.lower, r.upper
        ].join(',') + '\n';
      });
    }

    if (!csvContent) return;
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `revenue_forecast_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">

      {/* ── Hero metrics row ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {horizon}-Day {L.forecastLabel}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {fmtCurrency(forecastTotal, currency, true)}
            </span>
            <span className="text-xs font-semibold text-violet-500">
              {summary.trend_label === 'growing' ? '▲' : '▼'} {summary.trend_label}
            </span>
          </div>
        </div>

        <div className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${mapeColor.bg} ${mapeColor.text}`}>
          <MapeIcon className="h-3.5 w-3.5 shrink-0" />
          <div className="flex flex-col leading-tight">
            <span className="text-[9px] uppercase tracking-wider opacity-70">MAPE</span>
            <span className="text-xs font-black">{mape.toFixed(1)}%</span>
          </div>
        </div>
      </div>

      {/* ── Horizon selector ── */}
      <div className="flex shrink-0 gap-1 mb-2">
        {([30, 60, 90] as const).map((h) => (
          <button
            key={h}
            onClick={() => setHorizon(h)}
            className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold transition-all ${
              horizon === h
                ? 'bg-violet-600 text-white shadow-sm'
                : 'bg-gray-100 text-slate-500 hover:bg-gray-200 dark:bg-white/5 dark:text-slate-400 dark:hover:bg-white/10'
            }`}
          >
            {h}d
          </button>
        ))}
      </div>

      {/* ── Fan Chart ── */}
      <div className="relative min-h-[160px] flex-1 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 5, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id="coneGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.03} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.05} />

            <XAxis
              dataKey="date"
              ticks={xAxisTicks}
              tickFormatter={(v) => fmtDateShort(v)}
              tick={{ fontSize: 9, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tickFormatter={(v) => fmtCurrency(v, currency, true)}
              tick={{ fontSize: 9, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              width={52}
            />

            <Tooltip content={<FanChartTooltip currency={currency} />} />

            {/* Historical actuals — solid blue bars */}
            <Bar
              dataKey="actual"
              fill="#3b82f6"
              radius={[2, 2, 0, 0]}
              isAnimationActive={false}
              maxBarSize={14}
              opacity={0.85}
            />

            {/* Confidence interval cone — shaded area between lower and upper */}
            <Area
              dataKey="upper"
              stroke="none"
              fill="url(#coneGrad)"
              isAnimationActive={false}
              connectNulls
            />
            <Area
              dataKey="lower"
              stroke="none"
              fill="#ffffff"
              isAnimationActive={false}
              connectNulls
            />

            {/* Forecast line — dashed violet */}
            <Line
              dataKey="yhat"
              stroke="#8b5cf6"
              strokeWidth={2}
              strokeDasharray="5 3"
              dot={false}
              isAnimationActive={false}
              connectNulls
            />

            {/* Reference line at the transition point */}
            <ReferenceLine
              x={history[history.length - 1]?.date}
              stroke="#8b5cf6"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              opacity={0.5}
              label={{
                value: 'Today',
                position: 'insideTopRight',
                fontSize: 9,
                fill: '#8b5cf6',
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* ── Legend row ── */}
      <div className="flex shrink-0 items-center gap-4 mt-1.5 text-[10px] text-slate-400 dark:text-slate-500 font-medium">
        <div className="flex items-center gap-1">
          <span className="w-3 h-2 rounded-sm bg-blue-500 opacity-80 block" />
          Actuals
        </div>
        <div className="flex items-center gap-1">
          <svg width="16" height="8" className="shrink-0">
            <line x1="0" y1="4" x2="16" y2="4" stroke="#8b5cf6" strokeWidth="2" strokeDasharray="5 3" />
          </svg>
          Forecast
        </div>
        <div className="flex items-center gap-1">
          <span className="w-3 h-2 rounded-sm bg-violet-400/25 block" />
          90% CI
        </div>
      </div>

      {/* ── Drill down button ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Radio className="h-3.5 w-3.5 text-violet-500" />
        <span>{L.drillBtn}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* ── Portal Drawer ── */}
      {isDrawerOpen && typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex overflow-hidden">
            {/* Backdrop */}
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
              onClick={() => setIsDrawerOpen(false)}
            />

            {/* Slide-out Panel */}
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ml-auto animate-slide-in-right`}>

              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-violet-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportCsv}
                    className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{L.exportCSV}</span>
                  </button>
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">

                {/* 1. Model info bar */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${mapeColor.bg} ${mapeColor.text}`}>
                    <MapeIcon className="h-4 w-4 shrink-0" />
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider opacity-70">
                        {ar ? 'مستوى الدقة التنبؤية (MAPE)' : 'Backtest MAPE'}
                      </span>
                      <span>{mape.toFixed(1)}% — {mapeColor.label}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300">
                    <CalendarDays className="h-4 w-4 shrink-0 text-slate-400" />
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-slate-400">
                        {L.model}
                      </span>
                      <span className="font-mono text-[10px]">{summary.model_engine}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-violet-50 dark:bg-violet-900/10 text-violet-700 dark:text-violet-300">
                    <TrendingUp className="h-4 w-4 shrink-0" />
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider opacity-70">
                        {ar ? 'الميل اليومي' : 'Daily Slope'}
                      </span>
                      <span>+{summary.trend_slope_pct_per_day}%/day</span>
                    </div>
                  </div>
                </div>

                {/* 2. Main grid: Ledger + Seasonality */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">

                  {/* Left: Weekly Prediction Ledger */}
                  <div className="lg:col-span-2 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.ledgerTitle}
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start">{L.week}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.predicted}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.confInterval}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(weeklyLedger).map((week, i) => {
                            const weekTotal = week.days.reduce((s, d) => s + d.yhat, 0);
                            const weekLower = week.days.reduce((s, d) => s + d.lower, 0);
                            const weekUpper = week.days.reduce((s, d) => s + d.upper, 0);
                            return (
                              <tr key={i} className="hover:bg-violet-50/10 dark:hover:bg-white/5">
                                <td className="px-2.5 py-1.5 font-medium text-slate-700 dark:text-slate-300 text-[10px]">
                                  {week.weekLabel}
                                </td>
                                <td className="px-2.5 py-1.5 text-end font-bold text-violet-600 dark:text-violet-400 tabular-nums">
                                  {fmtCurrency(weekTotal, currency, true)}
                                </td>
                                <td className="px-2.5 py-1.5 text-end text-[9px] text-slate-400 tabular-nums">
                                  {fmtCurrency(Math.max(0, weekLower), currency, true)}–{fmtCurrency(weekUpper, currency, true)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      <TopNote total={weeklyLedger.length} />
                      </table>
                    </div>
                  </div>

                  {/* Right: Seasonality + Trend */}
                  <div className="lg:col-span-3 flex flex-col gap-3">

                    {/* Weekly Seasonality bar chart */}
                    {weekly && weekly.length > 0 && (
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                          {L.seasonTitle}
                        </h3>
                        <div className="rounded-lg border border-gray-100 dark:border-white/5 p-4 bg-gray-50/50 dark:bg-slate-800/10 h-[clamp(120px,22vh,200px)]">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                              data={weekly}
                              margin={{ top: 5, right: 10, bottom: 5, left: 0 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.06} />
                              <XAxis
                                dataKey="day"
                                tick={{ fontSize: 10, fill: '#94a3b8' }}
                                axisLine={false}
                                tickLine={false}
                              />
                              <YAxis
                                tickFormatter={(v) => fmtCurrency(v, currency, true)}
                                tick={{ fontSize: 9, fill: '#94a3b8' }}
                                axisLine={false}
                                tickLine={false}
                                width={48}
                              />
                              <Tooltip
                                content={({ active, payload }) => {
                                  if (!active || !payload?.length) return null;
                                  const d = payload[0].payload as WeeklySeasonality;
                                  return (
                                    <div className="rounded-lg border border-gray-200 bg-white/95 px-2.5 py-1.5 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                                      <div className="font-bold text-gray-900 dark:text-white">{d.day}</div>
                                      <div className={`font-semibold mt-0.5 ${d.value >= 0 ? 'text-violet-600 dark:text-violet-400' : 'text-red-500 dark:text-red-400'}`}>
                                        {d.value >= 0 ? '+' : ''}{fmtCurrency(d.value, currency)}
                                      </div>
                                    </div>
                                  );
                                }}
                              />
                              <ReferenceLine y={0} stroke="#94a3b8" strokeOpacity={0.4} />
                              <Bar
                                dataKey="value"
                                radius={[3, 3, 0, 0]}
                                isAnimationActive={false}
                                fill="#8b5cf6"
                                // Cell-level colours handled via explicit mapping
                                shape={(props: any) => {
                                  const { x, y, width, height, value } = props;
                                  const fill = value >= 0 ? '#8b5cf6' : '#f87171';
                                  // For negative bars, Recharts places y at baseline
                                  const rectY = height < 0 ? y + height : y;
                                  const rectH = Math.abs(height);
                                  return (
                                    <rect
                                      x={x}
                                      y={rectY}
                                      width={width}
                                      height={rectH}
                                      fill={fill}
                                      rx={3}
                                      opacity={0.85}
                                    />
                                  );
                                }}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1.5 text-center">
                          {ar
                            ? 'يُظهر متوسط الانحراف اليومي عن اتجاه الإيرادات الأساسي'
                            : 'Average daily deviation from the baseline revenue trend.  Sat/Sun show highest lift.'}
                        </p>
                      </div>
                    )}

                    {/* Forecast summary cards */}
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { label: '30d', value: summary.total_revenue_30d_forecast },
                        { label: '60d', value: summary.total_revenue_60d_forecast },
                        { label: '90d', value: summary.total_revenue_90d_forecast },
                      ].map((card) => (
                        <div
                          key={card.label}
                          className="rounded-xl border border-violet-100 dark:border-violet-900/30 bg-violet-50 dark:bg-violet-900/10 p-3 text-center"
                        >
                          <div className="text-[10px] font-bold uppercase tracking-wider text-violet-400 mb-0.5">
                            {card.label} {ar ? 'توقع' : 'Forecast'}
                          </div>
                          <div className="text-sm font-black text-violet-700 dark:text-violet-300">
                            {fmtCurrency(card.value, currency, true)}
                          </div>
                        </div>
                      ))}
                    </div>

                  </div>
                </div>

                {/* ── AI Insights ── */}
                <div className="mt-8 rounded-xl border border-gray-100 bg-gray-50/40 p-4 dark:border-white/5 dark:bg-white/[0.02]">
                  <DrawerInsights insights={storeData.insights} data={storeData} />
                </div>

              </div>
            </div>
          </div>,
          document.body
        )
      }
    </div>
  );
}

export default A15RevenueForecast;
