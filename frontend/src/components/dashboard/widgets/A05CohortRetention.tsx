'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A05 · Cohort Retention — "Do customers come back?"
//
// Two-part layout inside a single card body:
//   1. Triangular CSS-table heatmap — rows = acquisition cohorts (YYYY-MM),
//      cols = month offsets M0–M12.  Cell opacity ∝ retention %; platform blue.
//      null cells (unobservable future months) render as slate-100.
//      Clicking a cohort row highlights it and overlays its curve on the chart.
//
//   2. Recharts ComposedChart avg retention curve + optional selected-cohort
//      dashed overlay — sits below the heatmap in the remaining card height.
//
// Hero: avg M1 % · avg M3 % (the two most critical early-stickiness milestones).
// Tooltip: portal <div> on cell hover so it's never clipped by overflow containers.
//
// Data precomputed from the sales CSV by scripts/build_a05_cohort_retention.py →
// a05_cohort_retention.json (no platform / API / pandas in the loop).
//
// DRILL-DOWN DRAWER (added):
//   "Cohort Deep Dive: Churn Risk Ledger" — slides from right (max-w-5xl).
//   Shows Dec 2024 cohort lifecycle comparison chart vs store avg, plus a
//   full scrollable churn-risk ledger table with re-engagement callout.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer, ComposedChart, Area, Line,
  XAxis, YAxis, Tooltip as RTooltip,
} from 'recharts';
import { Users, AlertTriangle, ArrowUpRight, X, Sparkles, Download } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
// Static mock removed in favor of live module output
export function A05CohortRetention() {
  const storeData = useAnalyticsStore((s) => s.modules['a05']) || {};
  const data = storeData;
  const drilldown = storeData;

const PRIMARY    = '#3b82f6'; // blue-500 — platform primary
const PRIMARY_DK = '#1d4ed8'; // blue-700 — selected-cohort overlay line
const CHURN_RED  = '#ef4444'; // red-500 — Dec 2024 dashed line in drawer

// ── Data shapes ───────────────────────────────────────────────────────────────
interface RetentionCell { month_offset: number; active: number; rate: number | null }
interface CohortEntry   { cohort: string; label: string; size: number; retention: RetentionCell[] }
interface CurvePoint    { month_offset: number; label: string; cohorts_observed: number; rate: number }
interface BestCohort    { cohort: string; label: string; size: number; rate: number }

interface RosterEntry {
  customer_id: string;
  name: string;
  first_order: string;
  last_order: string;
  recency_days: number;
  orders: number;
  spend: number;
  risk: 'high' | 'medium';
}

const summary  = data.summary  as {
  n_cohorts: number; n_customers: number; max_month_offset: number;
  avg_retention_m1: number; avg_retention_m3: number;
  avg_retention_m6: number; avg_retention_m12: number;
};

// Derive a human-readable label from YYYY-MM (live data has no pre-built label field)
const cohortLabelHelper = (ym: string) => {
  const [y, m] = ym.split('-');
  if (!y || !m) return ym;
  return new Date(Number(y), Number(m) - 1, 1)
    .toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
};

const matrix = ((data.cohort_matrix ?? []) as CohortEntry[]).map(row => ({
  ...row,
  label: row.label && row.label !== 'undefined' ? row.label : cohortLabelHelper(row.cohort)
}));
const avgCurve = (data.avg_retention_curve ?? []) as CurvePoint[];
const bestM3   = data.best_cohort_m3  as BestCohort | null;
const worstM3  = data.worst_cohort_m3 as BestCohort | null;

// Churn roster data from live module output
const churnLedger       = (data as any).churn_roster || {};
const churnRoster       = (churnLedger.roster ?? []) as RosterEntry[];
const churnCohortLabel  = churnLedger.cohort_label ?? '';
const churnCohortKey    = churnLedger.cohort ?? '';
const churnCohortSize   = churnLedger.cohort_size ?? 0;
const churnedCount      = churnLedger.churned_90d ?? 0;
const churnPct          = churnLedger.churn_pct ?? 0;
const churnShown        = churnLedger.shown ?? 0;

// Show M0–M12 in the heatmap (industry standard 1-year window).
const TABLE_MAX     = Math.min(12, summary.max_month_offset);
const TABLE_OFFSETS = Array.from({ length: TABLE_MAX + 1 }, (_, i) => i);

// ── Heatmap colour helpers ────────────────────────────────────────────────────
// Compute the global maximum retention across ALL non-M0 cells so the gradient
// scales against the real data range rather than a fixed 0-100 axis.
// M0 is always 100 % and is styled separately as the anchor.
const globalMax = (() => {
  let m = 0;
  for (const row of matrix) {
    for (const cell of row.retention) {
      if (cell.month_offset > 0 && cell.rate !== null && cell.rate > m) m = cell.rate;
    }
  }
  return m || 100; // fallback to 100 if no data yet
})();

// Returns inline background style for a heatmap cell.
function cellBg(rate: number | null, offset: number): React.CSSProperties {
  if (rate === null) return {};
  if (rate === 0)    return { background: 'transparent' };
  // M0 column always gets the saturated anchor colour.
  if (offset === 0)  return { background: 'rgba(59,130,246,1)' };
  // All other columns scale from 10 % opacity (lowest) → 90 % (= globalMax).
  const intensity = Math.max(0.10, Math.min(0.90, (rate / globalMax) * 0.90));
  return { background: `rgba(59,130,246,${intensity.toFixed(3)})` };
}

// Returns Tailwind text classes for a heatmap cell.
// Rule: any visible background → white text (high contrast both modes).
//       zero / null → muted, invisible.
function cellText(rate: number | null, offset: number): string {
  if (rate === null) return 'text-transparent select-none';
  if (rate === 0)    return 'text-slate-300 dark:text-slate-700';
  // Cells with a coloured background always get white text.
  if (offset === 0)  return 'text-white font-bold';
  // For non-M0: above 20 % intensity the background is dark enough for white.
  const intensity = (rate / globalMax) * 0.90;
  if (intensity >= 0.20) return 'text-white font-semibold';
  // Very faint backgrounds: use dark text in light mode, lighter text in dark.
  return 'text-blue-900 dark:text-slate-100 font-medium';
}

// ── Tooltip state ──────────────────────────────────────────────────────────────
interface TipState {
  x: number; y: number;
  cohort: string; offset: number; active: number; rate: number | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: '2-digit' });
  } catch {
    return iso;
  }
}

function fmtMoneyCompact(v: number): string {
  return formatMoney(v, true);
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [selectedCohort, setSelectedCohort] = useState<string | null>(null);
  const [tip, setTip] = useState<TipState | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        m1: 'M1 احتفاظ', m3: 'M3 احتفاظ',
        cohort: 'الفوج', size: 'العدد',
        customers: 'عملاء', retained: '% محتفظ',
        unobserved: 'غير مُلاحَظ',
        avgLine: 'المتوسط', selLine: 'الفوج المحدد',
        best: 'الأفضل عند M3', worst: 'الأسوأ عند M3',
        viewChurn: 'عرض سجل مخاطر الإيقاف',
        drawerTitle: 'تحليل معمّق للفوج: سجل مخاطر الإيقاف',
        exportCsv: 'تصدير CSV',
        cohortStr: 'فوج',
        haveNotPurchased: 'لم يشتروا منذ 90+ يومًا.',
        worstChurnSignal: 'هذا الفوج يظهر أسوأ إشارة فقدان عبر جميع فترات الاستحواذ.',
        lifecycleComparison: 'مقارنة دورة حياة الفوج',
        storeAvg: 'متوسط المتجر',
        cohortSize: 'حجم الفوج:',
        m1Retention: 'الاحتفاظ في M1:',
        churnRisk: 'خطر الفقدان:',
        churnLedger: 'سجل مخاطر الإيقاف',
        shownOf: 'معروض من',
        atRisk: 'في خطر',
        colId: 'معرف العميل', colName: 'الاسم', colLastOrder: 'آخر طلب', colDays: 'أيام الانقطاع', colOrders: 'الطلبات', colSpend: 'إجمالي الإنفاق', colRisk: 'المخاطرة',
        high: 'عالي', medium: 'متوسط',
      }
    : {
        m1: 'avg M1 retention', m3: 'avg M3 retention',
        cohort: 'Cohort', size: 'Size',
        customers: 'customers', retained: '% retained',
        unobserved: 'Unobserved',
        avgLine: 'Store avg', selLine: 'Selected cohort',
        best: 'Best M3', worst: 'Worst M3',
        viewChurn: 'View Churn Risk Ledger',
        drawerTitle: 'Cohort Deep Dive: Churn Risk Ledger',
        exportCsv: 'Export CSV',
        cohortStr: 'cohort',
        haveNotPurchased: 'have not purchased in 90+ days.',
        worstChurnSignal: 'This is the cohort with the worst churn signal across all acquisition periods.',
        lifecycleComparison: 'Cohort Lifecycle Comparison',
        storeAvg: 'Store avg',
        cohortSize: 'Cohort Size:',
        m1Retention: 'M1 Retention:',
        churnRisk: 'Churn Risk:',
        churnLedger: 'Churn Risk Ledger',
        shownOf: 'shown of',
        atRisk: 'at-risk',
        colId: 'Customer ID', colName: 'Name', colLastOrder: 'Last Order', colDays: 'Days Silent', colOrders: 'Orders', colSpend: 'Lifetime Spend', colRisk: 'Risk',
        high: 'High', medium: 'Medium',
      };

  const selectedRow = matrix.find((r) => r.cohort === selectedCohort) ?? null;

  // Chart dataset: avg curve + optional selected-cohort overlay
  const chartData = avgCurve.map((pt) => {
    const selCell = selectedRow?.retention[pt.month_offset];
    return {
      label:    pt.label,
      avg:      pt.rate,
      selected: selCell?.rate ?? null,
    };
  });

  // ── Drawer: Dec 2024 cohort lifecycle data ─────────────────────────────────
  const dec2024Row = matrix.find((r) => r.cohort === churnCohortKey) ?? null;

  // Build drawer chart data: avg curve + Dec 2024 dashed line, M0–M12
  const drawerChartData = avgCurve
    .filter((pt) => pt.month_offset <= 12)
    .map((pt) => {
      const dec = dec2024Row?.retention.find((c) => c.month_offset === pt.month_offset);
      return {
        label: `M${pt.month_offset}`,
        avg:   pt.rate,
        dec24: dec?.rate ?? null,
      };
    });

  // M1 retention for the Dec 2024 cohort
  const dec24M1 = dec2024Row?.retention.find((c) => c.month_offset === 1)?.rate ?? null;

  const avgSpend = churnRoster.length > 0
    ? churnRoster.reduce((sum, r) => sum + r.spend, 0) / churnRoster.length
    : 0;

  function downloadCsv(filename: string, csv: string) {
    // Prefix a UTF-8 BOM (utf-8-sig) so Excel renders Arabic names correctly.
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  // Export the full at-risk roster (all rows the module returned).
  const exportRoster = () => {
    const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;
    const header = 'customer_id,name,first_order,last_order,days_silent,orders,lifetime_spend,risk';
    const rows = churnRoster.map((r) =>
      [q(r.customer_id), q(r.name), q(r.first_order), q(r.last_order), r.recency_days, r.orders, r.spend, q(r.risk)].join(','));
    downloadCsv(`a05_churn_roster_${churnCohortKey || 'cohort'}.csv`, [header, ...rows].join('\n'));
  };

  // ── Cell hover → portal tooltip ────────────────────────────────────────────
  function handleCellEnter(e: React.MouseEvent, row: CohortEntry, cell: RetentionCell) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setTip({
      x: rect.left + rect.width / 2,
      y: rect.top - 6,
      cohort: row.label,
      offset: cell.month_offset,
      active: cell.active,
      rate:   cell.rate,
    });
  }

  // ── Recency color helper ───────────────────────────────────────────────────
  function recencyColor(days: number): string {
    if (days > 500) return 'text-red-600 dark:text-red-400 font-bold';
    if (days >= 400) return 'text-amber-600 dark:text-amber-400 font-semibold';
    return 'text-yellow-600 dark:text-yellow-400 font-medium';
  }

  // ── Recharts curve tooltip (main widget) ──────────────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const CurveTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;
    const avg  = payload.find((p: any) => p.dataKey === 'avg');
    const sel  = payload.find((p: any) => p.dataKey === 'selected');
    return (
      <div className="rounded-lg border border-gray-200 bg-white/95 px-2.5 py-1.5 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
        {avg && (
          <div style={{ color: PRIMARY }}>
            {L.avgLine}: <b>{avg.value?.toFixed(1)}%</b>
          </div>
        )}
        {sel && sel.value !== null && (
          <div style={{ color: PRIMARY_DK }}>
            {selectedRow?.label}: <b>{sel.value?.toFixed(1)}%</b>
          </div>
        )}
      </div>
    );
  };

  // ── Drawer lifecycle tooltip ──────────────────────────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const DrawerCurveTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;
    const avg  = payload.find((p: any) => p.dataKey === 'avg');
    const dec  = payload.find((p: any) => p.dataKey === 'dec24');
    return (
      <div className="rounded-lg border border-gray-200 bg-white/95 px-2.5 py-1.5 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
        {avg && (
          <div style={{ color: PRIMARY }}>
            Store avg: <b>{avg.value?.toFixed(1)}%</b>
          </div>
        )}
        {dec && dec.value !== null && (
          <div style={{ color: CHURN_RED }}>
            {churnCohortLabel}: <b>{dec.value?.toFixed(1)}%</b>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full w-full flex-col gap-2">

      {/* ── Hero row ──────────────────────────────────────────────────────── */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1">
        {/* Primary hero: M1 retention */}
        <div className="flex items-baseline gap-1.5">
          <span className="text-2xl font-bold leading-none text-gray-900 dark:text-white">
            {summary.avg_retention_m1.toFixed(1)}%
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">{L.m1}</span>
        </div>
        {/* Secondary: M3 retention */}
        <div className="flex items-baseline gap-1.5">
          <span className="text-xl font-bold leading-none text-blue-600 dark:text-blue-400">
            {summary.avg_retention_m3.toFixed(1)}%
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">{L.m3}</span>
        </div>
        {/* Best cohort badge */}
        {bestM3 && (
          <div className="ml-auto flex items-center gap-1.5">
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              {L.best}
            </span>
            <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
              {bestM3.label} · {bestM3.rate.toFixed(1)}%
            </span>
          </div>
        )}
      </div>

      {/* ── Heatmap table ─────────────────────────────────────────────────── */}
      {/* min-h floor + flex-1 lets it fill whatever remains after hero + chart */}
      <div className="min-h-[160px] flex-1 overflow-hidden overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
        <table className="border-collapse" style={{ fontSize: '11px', lineHeight: 1.3, minWidth: 'max-content', width: '100%' }}>

          {/* Column header: Cohort | Size | M0 M1 M2 ... M12 */}
          <thead className="sticky top-0 z-20">
            <tr className="bg-gray-50 dark:bg-[#1e2535]">
              <th className="sticky left-0 z-30 bg-gray-50 px-2 py-[6px] text-start font-semibold text-slate-500 dark:bg-[#1e2535] dark:text-slate-400"
                  style={{ minWidth: 72 }}>
                {L.cohort}
              </th>
              <th className="px-2 py-[6px] text-center font-semibold text-slate-500 dark:text-slate-400"
                  style={{ minWidth: 36 }}>
                {L.size}
              </th>
              {TABLE_OFFSETS.map((off) => (
                <th
                  key={off}
                  className="py-[6px] text-center font-semibold"
                  style={{ minWidth: 38, color: off === 0 ? PRIMARY : '#94a3b8' }}
                >
                  M{off}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {matrix.map((row) => {
              const isSelected = row.cohort === selectedCohort;
              return (
                <tr
                  key={row.cohort}
                  onClick={() => setSelectedCohort((s) => (s === row.cohort ? null : row.cohort))}
                  className={[
                    'cursor-pointer border-b border-gray-100 transition-colors last:border-0 dark:border-white/5',
                    isSelected
                      ? 'ring-1 ring-inset ring-blue-400 dark:ring-blue-500'
                      : 'hover:bg-blue-50/40 dark:hover:bg-white/5',
                  ].join(' ')}
                >
                  {/* Cohort label — sticky so it's always visible on x-scroll */}
                  <td
                    className={`sticky left-0 z-10 whitespace-nowrap px-2 py-[5px] font-semibold text-slate-700 dark:text-slate-200 ${
                      isSelected ? 'bg-blue-50/80 dark:bg-blue-500/15' : 'bg-white dark:bg-[#1e2535]'
                    }`}
                  >
                    {row.label}
                  </td>

                  {/* Cohort size */}
                  <td className="px-2 py-[5px] text-center tabular-nums text-slate-500 dark:text-slate-400">
                    {row.size}
                  </td>

                  {/* Retention cells */}
                  {TABLE_OFFSETS.map((off) => {
                    const cell = row.retention[off];
                    const rate = cell?.rate ?? null;
                    return (
                      <td
                        key={off}
                        className={[
                          'py-[5px] px-[3px] text-center tabular-nums transition-all duration-150',
                          rate === null ? 'bg-slate-100/80 dark:bg-white/[0.03]' : '',
                          cellText(rate, off),
                        ].join(' ')}
                        style={rate !== null ? cellBg(rate, off) : undefined}
                        onMouseEnter={(e) => cell && handleCellEnter(e, row, cell)}
                        onMouseLeave={() => setTip(null)}
                      >
                        {/* Show blank for null (unobservable) and for 0 % (no returnees) */}
                        {rate !== null && rate > 0 ? `${Math.round(rate)}%` : ''}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>


      {/* ── Churn Risk Ledger trigger button ─────────────────────────────── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 shadow-sm transition-all hover:bg-red-100 dark:border-red-900/40 dark:bg-red-950/20 dark:text-red-400 dark:hover:bg-red-950/40"
      >
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>{L.viewChurn}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* ── Cell hover tooltip (portal — never clipped by overflow) ──────── */}
      {tip && typeof document !== 'undefined' &&
        createPortal(
          <div
            className="pointer-events-none fixed z-50 rounded-lg border border-gray-200 bg-white/95 px-2.5 py-1.5 text-xs shadow-lg backdrop-blur dark:border-white/10 dark:bg-surface-card/95"
            style={{ left: tip.x, top: tip.y, transform: 'translate(-50%, -100%)' }}
          >
            <p className="font-semibold text-gray-900 dark:text-white">{tip.cohort}</p>
            <p className="text-slate-400">
              M{tip.offset} · {tip.active} {L.customers}
            </p>
            {tip.rate !== null ? (
              <p className="font-bold" style={{ color: PRIMARY }}>
                {tip.rate.toFixed(1)}% {L.retained}
              </p>
            ) : (
              <p className="italic text-slate-400">{L.unobserved}</p>
            )}
          
              
              
              
              </div>
          ,document.body,
        )}

      {/* ── Slide-out Portal Drawer: Churn Risk Ledger ───────────────────── */}
      {isDrawerOpen && typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex overflow-hidden">
            {/* Backdrop */}
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
              onClick={() => setIsDrawerOpen(false)}
            />

            <div
              className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ml-auto animate-slide-in-right`}
            >
              <div dir="ltr" className="flex h-full flex-col overflow-hidden">

              {/* ── Drawer Header ─────────────────────────────────────────── */}
              <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Users className="h-5 w-5 shrink-0 text-red-500" />
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
                  <h2 className="truncate text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    onClick={exportRoster}
                    className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                  >
                    <Download className="h-3.5 w-3.5" /> {L.exportCsv}
                  </button>
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* ── Drawer Body ───────────────────────────────────────────── */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">

                {/* ── Alert Banner ─────────────────────────────────────────── */}
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900/40 dark:bg-red-950/20">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
                  <div>
                    <p className="text-sm font-bold text-red-700 dark:text-red-400">
                      {ar ? `${L.cohortStr} ${churnCohortLabel}` : `${churnCohortLabel} ${L.cohortStr}`} ({churnCohortSize.toLocaleString()} {L.customers}):{' '}
                      <span className="text-red-600 dark:text-red-300">
                        {churnedCount} {L.customers} ({churnPct}%)
                      </span>{' '}
                      {L.haveNotPurchased}
                    </p>
                    <p className="mt-1 text-xs font-medium text-red-600/80 dark:text-red-400/70">
                      {L.worstChurnSignal}
                    </p>
                  </div>
                </div>

                {/* ── Main 2-col grid ──────────────────────────────────────── */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">

                  {/* ── Left Panel: Lifecycle Comparison Chart (span 2) ───── */}
                  <div className="lg:col-span-2 flex flex-col gap-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {L.lifecycleComparison}
                    </h3>

                    {/* Legend */}
                    <div className="flex items-center gap-3 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-block h-0.5 w-5 rounded" style={{ backgroundColor: PRIMARY }} />
                        <span className="text-slate-500 dark:text-slate-400">{L.storeAvg}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="inline-block h-0.5 w-5 rounded"
                          style={{
                            backgroundColor: CHURN_RED,
                            backgroundImage: `repeating-linear-gradient(90deg, ${CHURN_RED} 0 5px, transparent 5px 8px)`,
                          }}
                        />
                        <span className="text-slate-500 dark:text-slate-400">{churnCohortLabel}</span>
                      </div>
                    </div>

                    <div className="rounded-lg border border-gray-100 bg-gray-50/50 p-3 dark:border-white/5 dark:bg-slate-800/10" style={{ height: 280 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={drawerChartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                          <defs>
                            <linearGradient id="a05-drawer-avg-fill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%"  stopColor={PRIMARY} stopOpacity={0.15} />
                              <stop offset="95%" stopColor={PRIMARY} stopOpacity={0.01} />
                            </linearGradient>
                          </defs>
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 9, fill: '#94a3b8' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            domain={[0, 100]}
                            ticks={[25, 50, 75, 100]}
                            tickFormatter={(v) => `${v}%`}
                            tick={{ fontSize: 9, fill: '#94a3b8' }}
                            axisLine={false}
                            tickLine={false}
                            width={44}
                          />
                          <RTooltip
                            content={<DrawerCurveTooltip />}
                            cursor={{ stroke: '#94a3b8', strokeOpacity: 0.2, strokeWidth: 1 }}
                          />
                          {/* Store avg area */}
                          <Area
                            type="monotone"
                            dataKey="avg"
                            stroke={PRIMARY}
                            strokeWidth={2}
                            fill="url(#a05-drawer-avg-fill)"
                            dot={false}
                            activeDot={{ r: 4, fill: PRIMARY, stroke: '#fff', strokeWidth: 1.5 }}
                            isAnimationActive={false}
                          />
                          {/* Dec 2024 dashed red line */}
                          <Line
                            type="monotone"
                            dataKey="dec24"
                            stroke={CHURN_RED}
                            strokeWidth={2}
                            strokeDasharray="6 3"
                            dot={false}
                            activeDot={{ r: 4, fill: CHURN_RED, stroke: '#fff', strokeWidth: 1.5 }}
                            connectNulls={false}
                            isAnimationActive={false}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Summary chips */}
                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:bg-white/5 dark:text-slate-300">
                        <Users className="h-3 w-3" />
                        {L.cohortSize} {churnCohortSize.toLocaleString()}
                      </span>
                      {dec24M1 !== null && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-600 dark:bg-blue-500/10 dark:text-blue-400">
                          {L.m1Retention} {dec24M1.toFixed(1)}%
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-600 dark:bg-red-950/20 dark:text-red-400">
                        <AlertTriangle className="h-3 w-3" />
                        {L.churnRisk} {churnPct}%
                      </span>
                    </div>
                  </div>

                  {/* ── Right Panel: Churn Risk Ledger Table (span 3) ─────── */}
                  <div className="lg:col-span-3 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {L.churnLedger}
                      </h3>
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:bg-red-950/30 dark:text-red-400">
                        {churnShown} {L.shownOf} {churnedCount} {L.atRisk}
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-[#1c222e]">
                          <tr className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                            <th className="px-2.5 py-1.5 text-start">{L.colId}</th>
                            <th className="px-2.5 py-1.5 text-start">{L.colName}</th>
                            <th className="px-2.5 py-1.5 text-start">{L.colLastOrder}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.colDays}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.colOrders}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.colSpend}</th>
                            <th className="px-2.5 py-1.5 text-center">{L.colRisk}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(churnRoster).map((r) => (
                            <tr
                              key={r.customer_id}
                              className="group transition-colors hover:bg-red-50/40 dark:hover:bg-white/[0.03]"
                            >
                              {/* Customer ID — monospace */}
                              <td className="px-2.5 py-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                {r.customer_id}
                              </td>
                              {/* Name */}
                              <td className="px-2.5 py-1.5 font-medium text-gray-900 dark:text-white">
                                {r.name}
                              </td>
                              {/* Last order */}
                              <td className="px-2.5 py-1.5 tabular-nums text-slate-500 dark:text-slate-400">
                                {fmtDate(r.last_order)}
                              </td>
                              {/* Days Silent — color-coded */}
                              <td className={`px-2.5 py-1.5 text-right tabular-nums ${recencyColor(r.recency_days)}`}>
                                {r.recency_days.toLocaleString()}d
                              </td>
                              {/* Orders */}
                              <td className="px-2.5 py-1.5 text-right tabular-nums text-slate-600 dark:text-slate-300">
                                {r.orders}
                              </td>
                              {/* Lifetime spend */}
                              <td className="px-2.5 py-1.5 text-right tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                                {fmtMoneyCompact(r.spend)}
                              </td>
                              {/* Risk badge */}
                              <td className="px-2.5 py-1.5 text-center">
                                {r.risk === 'high' ? (
                                  <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-600 dark:bg-red-950/30 dark:text-red-400">
                                    {L.high}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-600 dark:bg-amber-950/30 dark:text-amber-400">
                                    {L.medium}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={churnRoster.length} />
                      </table>
                    </div>

                  </div>
                </div>

                {/* ── AI Insights ── */}
                <div className="rounded-xl border border-gray-100 bg-gray-50/40 p-4 dark:border-white/5 dark:bg-white/[0.02]">
                  <DrawerInsights insights={storeData.insights} data={storeData} />
                              
              </div>
              </div>
            </div>{/* /drawer-content */}
          </div>{/* /panel */}
        </div>,
        document.body,
        )
      }
    </div>
  );
}

export default A05CohortRetention;
