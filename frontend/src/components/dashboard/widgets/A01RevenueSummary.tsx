'use client';
// ─────────────────────────────────────────────────────────────────────────────
// A01 · Revenue Summary  (live-data rewrite v2)
//
// All data from useAnalyticsStore → analyticsApi.summary() → /analytics/summary
// → A01_revenue_summary cached result.  Zero fixture files at runtime.
//
// Live API shape  (a01_revenue_summary.py output, values in base USD):
//   summary      : { total, order_count, avg_daily, date_range }
//   by_period    : { daily: [{date, revenue, orders}],
//                    monthly: [{period, revenue, orders}] }
//   by_region    : [{region, revenue, pct}]
//   discount_summary: { total_discount, discount_pct, orders_with_disc }
//
// NOTE on order_count: A01 runs on the raw parquet (line-items, pre-stage4),
// so summary.order_count = line items (≠ unique orders in the KPI dashboard).
// We intentionally hide this count in the headline to avoid confusing users.
// The dashboard KPI card (stage6 SQL COUNT) is the authoritative unique-order
// count.  Revenue totals are identical — A01 sums net_amount the same way.
//
// Fixes in this version
//   1. Live data     — chart + headline from by_period.monthly / summary.total
//   2. Daily Ledger  — fully computed from by_period.daily (no fixture fields)
//   3. Month selector— click any monthly row → drills that month
//   4. AI Insights   — 3 dynamic bullets inside drawer, currency-aware
//   5. Responsive    — ResizeObserver: compact (<400px) / wide (>680px)
//   6. No order count in headline (avoids mismatch with dashboard KPI)
//   7. No external AI bullets (handled inside the drawer)
// ─────────────────────────────────────────────────────────────────────────────

import { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, Tooltip,
  ComposedChart, Bar, Line, YAxis, CartesianGrid,
} from 'recharts';
import {
  CalendarDays, X, ArrowUpRight, TrendingDown, TrendingUp,
  Sparkles, Lightbulb, AlertTriangle,
} from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
import { formatMoney } from '@/lib/currency';
import type { WidgetDef } from '@/lib/widgets/catalog';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

// ── Chart tooltips (shared card style) ──────────────────────────────────────
function ChartTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white">{p.label ?? p.month ?? p.date}</div>
      <div className="text-slate-600 dark:text-slate-300">
        {formatMoney(p.revenue ?? 0)}
        {p.orders != null && <> · {Number(p.orders).toLocaleString()} orders</>}
      </div>
    </div>
  );
}

function LedgerTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white">{p.date ?? p.label}</div>
      <div className="text-slate-600 dark:text-slate-300">
        {formatMoney(p.revenue ?? 0)}
        {p.orders != null && <> · {Number(p.orders).toLocaleString()} orders</>}
      </div>
    </div>
  );
}

// ── Palette ───────────────────────────────────────────────────────────────────
const PRIMARY = '#137fec';
const GREEN   = '#10b981';
const SLATE   = '#64748b';

// ── Types ─────────────────────────────────────────────────────────────────────
interface ChartPoint   { label: string; revenue: number }
interface DailyPoint   { date: string; orders: number; revenue: number; aov: number }
interface MonthlyPoint { month: string; revenue: number; orders: number; aov: number }
interface Insight      { type: 'win' | 'opportunity' | 'watch'; en: string; ar: string }

// ── Formatters ────────────────────────────────────────────────────────────────
function shortDate(ds: string): string {
  const d = new Date(ds + 'T12:00:00Z');
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

function monthLabel(m: string): string {
  const [y, mo] = m.split('-');
  if (!y || !mo) return m;
  return new Date(Number(y), Number(mo) - 1, 1)
    .toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

// ── Tooltips ──────────────────────────────────────────────────────────────────

// ── Component ─────────────────────────────────────────────────────────────────
export function A01RevenueSummary(_props: { widget: WidgetDef; span?: number }) {
  const raw      = useAnalyticsStore((s) => s.modules['A01_revenue_summary'] || s.modules['a01']) || {};
  const language = useUiStore((s) => s.language);
  const ar       = language === 'ar';

  // ── ResizeObserver — compact (<400 px) / wide (>680 px) ──────────────────
  const containerRef = useRef<HTMLDivElement>(null);
  const [cw, setCw]  = useState(400);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setCw(el.offsetWidth);
    const ro = new ResizeObserver(([entry]) => setCw(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const compact = cw < 400;
  const wide    = cw > 680;

  // ── Normalise — live API shape + legacy fixture fallback ──────────────────
  const monthlyData: MonthlyPoint[] = useMemo(() => {
    if (raw.by_period?.monthly?.length) {
      return raw.by_period.monthly.map((m: any) => ({
        month:   String(m.period ?? ''),
        revenue: Number(m.revenue ?? 0),
        orders:  Number(m.orders  ?? 0),
        aov:     m.orders > 0 ? m.revenue / m.orders : 0,
      }));
    }
    const src: any[] = raw.monthly ?? raw.series ?? [];
    return src.map((m: any) => ({
      month:   String(m.month ?? m.period ?? ''),
      revenue: Number(m.revenue ?? 0),
      orders:  Number(m.orders  ?? 0),
      aov:     m.aov ?? (m.orders > 0 ? m.revenue / m.orders : 0),
    }));
  }, [raw]);

  const dailyData: DailyPoint[] = useMemo(() => {
    if (raw.by_period?.daily?.length) {
      return raw.by_period.daily.map((d: any) => ({
        date:    String(d.date ?? ''),
        revenue: Number(d.revenue ?? 0),
        orders:  Number(d.orders  ?? 0),
        aov:     d.orders > 0 ? d.revenue / d.orders : 0,
      }));
    }
    return (raw.daily ?? []).map((d: any) => ({
      date:    String(d.date ?? ''),
      revenue: Number(d.revenue ?? 0),
      orders:  Number(d.orders  ?? 0),
      aov:     d.aov ?? (d.orders > 0 ? d.revenue / d.orders : 0),
    }));
  }, [raw]);

  const totalRevenue = Number(raw.summary?.total ?? raw.total ?? 0);
  const dateRange    = raw.summary?.date_range as { start?: string; end?: string } | undefined;
  const discountSum  = raw.discount_summary as { discount_pct?: number } | undefined;

  // Main area chart (monthly)
  const chartSeries: ChartPoint[] = monthlyData.map(m => ({
    label:   monthLabel(m.month),
    revenue: m.revenue,
  }));

  // ── Drawer + month selection ──────────────────────────────────────────────
  const [drawerOpen, setDrawerOpen]       = useState(false);
  const [selectedMonth, setSelectedMonth] = useState('');

  const lastMonth  = monthlyData[monthlyData.length - 1]?.month ?? '';
  const drillMonth = selectedMonth || lastMonth;

  const drillDaily = useMemo(
    () => dailyData
      .filter(d => d.date.startsWith(drillMonth))
      .sort((a, b) => a.date.localeCompare(b.date)),
    [dailyData, drillMonth],
  );

  const drillRow   = monthlyData.find(m => m.month === drillMonth);
  const drillIdx   = monthlyData.findIndex(m => m.month === drillMonth);
  const prevRow    = drillIdx > 0 ? monthlyData[drillIdx - 1] : null;

  const delta      = (drillRow?.revenue ?? 0) - (prevRow?.revenue ?? 0);
  const deltaPct   = prevRow && prevRow.revenue > 0 ? (delta / prevRow.revenue) * 100 : null;
  const deltaPos   = delta >= 0;
  const deltaAbs   = Math.abs(delta);

  const peakDay = drillDaily.length > 0
    ? drillDaily.reduce((b, d) => d.revenue > b.revenue ? d : b, drillDaily[0])
    : null;
  const slowDay = drillDaily.length > 0
    ? drillDaily.reduce((b, d) => d.revenue < b.revenue ? d : b, drillDaily[0])
    : null;

  const drillAov    = drillRow?.aov    ?? 0;
  const drillOrders = drillRow?.orders ?? 0;
  const avgMonthRev = monthlyData.length > 0
    ? monthlyData.reduce((s, m) => s + m.revenue, 0) / monthlyData.length
    : 0;

  const xTickFmt = (_: string, i: number) =>
    i % 5 === 0 && drillDaily[i]?.date ? shortDate(drillDaily[i].date) : '';

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div ref={containerRef} className="flex h-full w-full flex-col">

      {/* ── Headline — net revenue (summary.total prefers net_amount). Two
          fraction digits so it stays visually distinct from the gross Total
          Revenue KPI card — at 1 digit both can round to the same "2.9M". ── */}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span
          className={`font-bold leading-none text-gray-900 dark:text-white ${compact ? 'text-xl' : 'text-2xl'}`}
          title={formatMoney(totalRevenue)}
        >
          {formatMoney(totalRevenue, true, 2)}
        </span>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {ar ? 'صافي الإيرادات' : 'net revenue'}
        </span>
      </div>

      {/* ── Wide-only stats strip (span=3) ── */}
      {wide && (dateRange?.start || discountSum) && (
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-slate-400 dark:text-slate-500">
          {dateRange?.start && (
            <span>📅 {dateRange.start} → {dateRange.end}</span>
          )}
          {discountSum?.discount_pct != null && (
            <span>🏷️ {discountSum.discount_pct.toFixed(1)}% {ar ? 'مخصومة' : 'discounted'}</span>
          )}
          {monthlyData.length > 0 && (
            <span>📈 {monthlyData.length} {ar ? 'أشهر' : 'months'}</span>
          )}
        </div>
      )}

      {/* ── Main AreaChart ── */}
      <div className="relative mt-2 min-h-[160px] flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartSeries} margin={{ top: 8, right: 6, bottom: 0, left: 6 }}>
            <defs>
              <linearGradient id="a01-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"   stopColor={PRIMARY} stopOpacity={0.35} />
                <stop offset="100%" stopColor={PRIMARY} stopOpacity={0.02} />
              </linearGradient>
              <filter id="a01-glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              axisLine={false} tickLine={false}
              interval="preserveStartEnd"
              minTickGap={compact ? 42 : 28}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ stroke: PRIMARY, strokeOpacity: 0.25, strokeWidth: 1 }}
            />
            <Area type="monotone" dataKey="revenue"
              stroke={PRIMARY} strokeWidth={3} fill="none"
              dot={false} activeDot={false} isAnimationActive={false}
              style={{ filter: 'url(#a01-glow)' }}
            />
            <Area type="monotone" dataKey="revenue"
              stroke={PRIMARY} strokeWidth={2.5} fill="url(#a01-fill)"
              dot={false}
              activeDot={{ r: 3.5, fill: PRIMARY, stroke: '#fff', strokeWidth: 1.5 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* ── Drill trigger ── */}
      <button
        onClick={() => setDrawerOpen(true)}
        className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <CalendarDays className="h-3.5 w-3.5 shrink-0 text-blue-500" />
        <span>{ar ? 'عرض السجل اليومي' : compact ? 'Daily Ledger' : 'View Daily Ledger'}</span>
        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
      </button>

      {/* ── Slide-out Drawer ── */}
      {drawerOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-50 flex overflow-hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setDrawerOpen(false)}
          />
          <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ml-auto animate-slide-in-right`}>

            <div dir="ltr" className="flex h-full flex-col overflow-hidden">
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
              <div className="flex items-center gap-3">
                <CalendarDays className="h-5 w-5 text-blue-500" />
                <div>
                  <h2 className="text-base font-bold leading-none text-gray-900 dark:text-white">
                    {ar
                      ? `السجل اليومي — ${monthLabel(drillMonth)}`
                      : `Daily Transaction Ledger — ${monthLabel(drillMonth)}`}
                  </h2>
                  {prevRow && (
                    <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                      {ar ? 'مقارنةً بـ' : 'vs.'} {monthLabel(prevRow.month)}{' — '}
                      <span className={`font-semibold ${deltaPos ? 'text-emerald-500' : 'text-red-500'}`}>
                        {deltaPos ? '+' : '−'}{formatMoney(deltaAbs, true)}
                        {deltaPct !== null && ` (${deltaPos ? '+' : ''}${deltaPct.toFixed(1)}%)`}
                      </span>
                    </p>
                  )}
                </div>
                {prevRow && (
                  <span className={`ml-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                    deltaPos
                      ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/30 dark:text-emerald-400'
                      : 'bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400'
                  }`}>
                    {deltaPos ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                    {deltaPos ? '+' : '−'}{formatMoney(deltaAbs, true)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <DrawerCsvButton moduleKey="a01" data={raw} />
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">

                {/* LEFT: chart + KPI cards + AI insights */}
                <div className="flex flex-col gap-3 lg:col-span-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {ar ? 'الطلبات والإيرادات اليومية' : 'Daily Order Volume & Revenue'}
                  </h3>

                  {/* Legend */}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: SLATE }} />
                      {ar ? 'الطلبات' : 'Orders'}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: GREEN }} />
                      {ar ? 'الإيرادات (محور أيمن)' : 'Revenue (right axis)'}
                    </span>
                  </div>

                  {/* Daily chart */}
                  <div className="h-[clamp(140px,26vh,280px)] rounded-lg border border-gray-100 bg-gray-50/50 p-3 dark:border-white/5 dark:bg-slate-800/10">
                    {drillDaily.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={drillDaily} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" strokeOpacity={0.4} vertical={false} />
                          <XAxis
                            dataKey="date"
                            tickFormatter={xTickFmt}
                            tick={{ fontSize: 10, fill: '#94a3b8' }}
                            axisLine={false} tickLine={false} interval={0}
                          />
                          <YAxis yAxisId="orders" orientation="left"
                            tick={{ fontSize: 10, fill: '#94a3b8' }}
                            axisLine={false} tickLine={false}
                            width={44} allowDecimals={false}
                          />
                          <YAxis yAxisId="revenue" orientation="right"
                            tick={{ fontSize: 10, fill: '#94a3b8' }}
                            axisLine={false} tickLine={false}
                            width={52}
                            tickFormatter={(v: number) => formatMoney(v, true)}
                          />
                          <Tooltip content={<LedgerTooltip />} cursor={{ fill: 'currentColor', opacity: 0.04 }} />
                          <Bar yAxisId="orders" dataKey="orders"
                            fill={SLATE} fillOpacity={0.65}
                            radius={[3, 3, 0, 0]} isAnimationActive={false}
                          />
                          <Line yAxisId="revenue" type="monotone" dataKey="revenue"
                            stroke={GREEN} strokeWidth={2} dot={false}
                            activeDot={{ r: 3.5, fill: GREEN, stroke: '#fff', strokeWidth: 1.5 }}
                            isAnimationActive={false}
                          />
                        </ComposedChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex h-full items-center justify-center text-sm text-slate-400 dark:text-slate-500">
                        {ar ? 'لا توجد بيانات يومية لهذا الشهر' : 'No daily data available for this month'}
                      </div>
                    )}
                  </div>

                  {/* KPI cards */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-2.5 py-1.5 dark:border-emerald-900/30 dark:bg-emerald-950/20">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        {ar ? 'أفضل يوم' : 'Peak Day'}
                      </p>
                      <p className="mt-1 text-lg font-black leading-none text-gray-900 dark:text-white">
                        {peakDay ? formatMoney(peakDay.revenue, true) : '—'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {peakDay ? `${shortDate(peakDay.date)} · ${peakDay.orders} ${ar ? 'طلب' : 'orders'}` : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-red-100 bg-red-50/60 px-2.5 py-1.5 dark:border-red-900/30 dark:bg-red-950/20">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-red-500 dark:text-red-400">
                        {ar ? 'أضعف يوم' : 'Slow Day'}
                      </p>
                      <p className="mt-1 text-lg font-black leading-none text-gray-900 dark:text-white">
                        {slowDay ? formatMoney(slowDay.revenue, true) : '—'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {slowDay ? `${shortDate(slowDay.date)} · ${slowDay.orders} ${ar ? 'طلب' : 'orders'}` : '—'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-2.5 py-1.5 dark:border-blue-900/30 dark:bg-blue-950/20">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        {ar ? 'متوسط الطلب' : 'Avg AOV'}
                      </p>
                      <p className="mt-1 text-lg font-black leading-none text-gray-900 dark:text-white">
                        {drillAov > 0 ? formatMoney(drillAov) : '—'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {drillOrders.toLocaleString()} {ar ? 'طلب' : 'orders'}
                      </p>
                    </div>
                  </div>

                </div>

                {/* RIGHT: monthly table (click = change drill month) */}
                <div className="flex flex-col gap-3 lg:col-span-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {ar ? 'الإيرادات الشهرية الكاملة' : 'Full Monthly Comparison'}
                  </h3>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    {ar
                      ? 'انقر على أي شهر لعرض سجله اليومي ورؤاه'
                      : 'Click any month to drill into its daily data & insights'}
                  </p>

                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-gray-50 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:bg-[#1c222e] dark:text-slate-500">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start">{ar ? 'الشهر' : 'Month'}</th>
                          <th className="px-2.5 py-1.5 text-end">{ar ? 'الطلبات' : 'Orders'}</th>
                          <th className="px-2.5 py-1.5 text-end">{ar ? 'الإيرادات' : 'Revenue'}</th>
                          <th className="px-2.5 py-1.5 text-end">AOV</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(monthlyData).map((m) => {
                          const sel      = m.month === drillMonth;
                          const aboveAvg = m.revenue >= avgMonthRev;
                          return (
                            <tr
                              key={m.month}
                              onClick={() => setSelectedMonth(m.month)}
                              className={`cursor-pointer transition-colors hover:bg-blue-50/30 dark:hover:bg-white/5 ${
                                sel ? 'bg-blue-50/60 dark:bg-blue-950/20' : ''
                              }`}
                            >
                              <td className="px-2.5 py-1.5">
                                <div className="flex items-center gap-1.5">
                                  <span className={`${sel ? 'font-bold' : 'font-medium'} text-gray-900 dark:text-white`}>
                                    {monthLabel(m.month)}
                                  </span>
                                  {sel && (
                                    <span className="rounded-full bg-blue-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-blue-600 dark:bg-blue-900/40 dark:text-blue-400">
                                      {ar ? 'محدد' : 'Viewing'}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                {m.orders.toLocaleString()}
                              </td>
                              <td className={`px-2.5 py-1.5 text-end tabular-nums font-semibold ${
                                aboveAvg
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-500   dark:text-red-400'
                              }`}>
                                {formatMoney(m.revenue, true)}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                {m.aov > 0 ? formatMoney(m.aov) : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <TopNote total={monthlyData.length} />
                    </table>
                  </div>
                </div>
              </div>{/* /grid */}

              {/* ── AI Insights Section (Moved to Bottom) ── */}
              <DrawerInsights insights={raw.insights} data={raw} />
            </div>{/* /body */}
            </div>{/* /drawer-content */}
          </div>{/* /panel */}
        </div>,
        document.body,
      )}
    </div>
  );
}

export default A01RevenueSummary;
