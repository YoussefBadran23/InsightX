'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// P04 · Product Sales Trend — wired to P04_product_sales_trend live output.
// Module shape: { summary{n_products_charted,total_products,weeks_max},
//                 series[{product_id,name,total_revenue,n_weeks,
//                         weekly[{week,revenue,orders,units?}]}], warning }
// The chart pivots the per-product weekly series long→wide. Granularity is
// WEEKLY (pandas Period "W" → "YYYY-MM-DD/YYYY-MM-DD"), so growth figures
// are week-over-week, and units fall back to revenue when the CSV had no
// quantity column.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Activity, X, ArrowUpRight, TrendingUp, Package } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { money, num, pct, asNum, DASH } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

const PRODUCT_COLORS: string[] = [
  '#3b82f6', // blue
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ec4899', // pink
  '#8b5cf6', // violet
];

const MAX_LINES = 5;

interface TrendRow {
  month: string;
  [productName: string]: string | number;
}

interface VelocityItem {
  sku: string;
  name: string;
  prev_value: number | null;
  latest_value: number | null;
  wow_growth_pct: number | null;
}

interface P04VM {
  fastestGrowing: string;
  wowGrowthPct: number | null;
  hasUnits: boolean;
  trendChart: TrendRow[];
  productKeys: string[];
  velocityLedger: VelocityItem[];
}

/** "2026-01-05/2026-01-11" → "2026-01-05" (week start) for axis labels. */
const weekLabel = (w: unknown) => String(w).split('/')[0];

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): P04VM | null {
  const series: any[] = Array.isArray(raw?.series) ? raw.series : [];
  if (series.length === 0) return null;

  const label = (s: any) => (s.name ? String(s.name) : String(s.product_id));
  const charted = series.slice(0, MAX_LINES);
  const hasUnits = series.some((s) => (s.weekly ?? []).some((w: any) => asNum(w.units) !== null));
  const metric = (w: any) => (hasUnits ? asNum(w.units) : asNum(w.revenue)) ?? 0;

  // Pivot long → wide on the union of all charted weeks.
  const weeks = Array.from(
    new Set(charted.flatMap((s) => (s.weekly ?? []).map((w: any) => String(w.week)))),
  ).sort();
  const trendChart: TrendRow[] = weeks.map((wk) => {
    const row: TrendRow = { month: weekLabel(wk) };
    for (const s of charted) {
      const point = (s.weekly ?? []).find((w: any) => String(w.week) === wk);
      if (point) row[label(s)] = asNum(point.revenue) ?? 0;
    }
    return row;
  });

  // Week-over-week growth per product (latest vs prior week with data).
  const velocityLedger: VelocityItem[] = series.map((s) => {
    const weekly: any[] = Array.isArray(s.weekly) ? s.weekly : [];
    const latest = weekly.length >= 1 ? metric(weekly[weekly.length - 1]) : null;
    const prev = weekly.length >= 2 ? metric(weekly[weekly.length - 2]) : null;
    const growth =
      latest !== null && prev !== null && prev > 0
        ? Math.round(((latest - prev) / prev) * 1000) / 10
        : null;
    return {
      sku: String(s.product_id),
      name: label(s),
      prev_value: prev,
      latest_value: latest,
      wow_growth_pct: growth,
    };
  });

  const best = velocityLedger
    .filter((v) => v.wow_growth_pct !== null)
    .sort((a, b) => (b.wow_growth_pct ?? 0) - (a.wow_growth_pct ?? 0))[0];

  return {
    fastestGrowing: best ? best.name : DASH,
    wowGrowthPct: best ? best.wow_growth_pct : null,
    hasUnits,
    trendChart,
    productKeys: charted.map(label),
    velocityLedger,
  };
}

// Custom Tooltip for Line Chart (lines plot weekly revenue)
function TrendTooltip({ active, payload, label }: { active?: boolean; payload?: any[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1.5">{label}</div>
      <div className="space-y-1">
        {payload.map((item: any, idx: number) => (
          <div key={idx} className="flex justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              {String(item.name)}
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">{money(item.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function P04ProductSalesTrend() {
  const raw = useAnalyticsStore((s) => s.modules['p04']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        fastestGrowing: 'المنتج الأسرع نمواً',
        wowGrowth: 'النمو الأسبوعي',
        viewVelocity: 'عرض سجل المبيعات',
        drawerTitle: 'سجل سرعة مبيعات المنتجات',
        trendChart: 'اتجاه مبيعات المنتجات',
        productName: 'المنتج',
        sku: 'الرمز (SKU)',
        lastWeek: 'الأسبوع السابق',
        thisWeek: 'أحدث أسبوع',
        growthPct: 'نسبة النمو',
        unitsSuffix: '(وحدات)',
        revenueSuffix: '(إيرادات)',
      }
    : {
        fastestGrowing: 'Fastest Growing',
        wowGrowth: 'WoW Growth',
        viewVelocity: 'View Velocity Ledger',
        drawerTitle: 'Product Sales Velocity Ledger',
        trendChart: 'Product Sales Trend',
        productName: 'Product Name',
        sku: 'SKU',
        lastWeek: 'Prev Week',
        thisWeek: 'Latest Week',
        growthPct: 'Growth %',
        unitsSuffix: '(Units)',
        revenueSuffix: '(Revenue)',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  const metricSuffix = vm.hasUnits ? L.unitsSuffix : L.revenueSuffix;
  const fmtMetric = (v: number | null) => (vm.hasUnits ? num(v) : money(v));

  return (
    <div className="flex h-full w-full flex-col justify-between">

      {/* ── Summary Hero Metrics ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.fastestGrowing}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {vm.fastestGrowing}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.wowGrowth}
          </span>
          <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 flex gap-1 items-center">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{pct(vm.wowGrowthPct)}</span>
          </span>
        </div>
      </div>

      {/* ── Main Line Chart ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={vm.trendChart} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.5} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              minTickGap={15}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <Tooltip content={<TrendTooltip />} cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '4 4' }} />
            {vm.productKeys.map((key, index) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                stroke={PRODUCT_COLORS[index % PRODUCT_COLORS.length]}
                strokeWidth={2}
                dot={{ r: 2, fill: PRODUCT_COLORS[index % PRODUCT_COLORS.length], strokeWidth: 0 }}
                activeDot={{ r: 4, strokeWidth: 0 }}
                isAnimationActive={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Activity className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewVelocity}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* ── Slide-out Portal Drawer ── */}
      {isDrawerOpen && typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex overflow-hidden">
            {/* Backdrop */}
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
              onClick={() => setIsDrawerOpen(false)}
            />

            {/* Slide-out Panel */}
            <div className={`relative flex w-full max-w-3xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${
              'ml-auto animate-slide-in-right'
            }`}>

              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="p04" data={raw} />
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

                {/* 1. Velocity Ledger Table */}
                <div className="flex flex-col gap-2">
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.productName}</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.sku}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.lastWeek} {metricSuffix}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.thisWeek} {metricSuffix}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.growthPct}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(vm.velocityLedger).map((item, idx) => {
                          const isPositive = (item.wow_growth_pct ?? 0) >= 0;
                          return (
                            <tr key={idx} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium transition-colors">
                              <td className="px-2.5 py-1.5 text-gray-900 dark:text-white font-bold flex items-center gap-2">
                                <Package className="h-4 w-4 text-slate-400" />
                                {item.name}
                              </td>
                              <td className="px-2.5 py-1.5 text-slate-500 dark:text-slate-400">
                                <span className="rounded bg-gray-100 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-mono">
                                  {item.sku}
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                {fmtMetric(item.prev_value)}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-900 dark:text-slate-200 font-bold">
                                {fmtMetric(item.latest_value)}
                              </td>
                              <td className={`px-2.5 py-1.5 text-end tabular-nums font-bold ${isPositive ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                                {item.wow_growth_pct !== null
                                  ? `${isPositive ? '+' : ''}${item.wow_growth_pct.toFixed(1)}%`
                                  : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <TopNote total={vm.velocityLedger.length} />
                    </table>
                  </div>
                </div>

                {/* 2. Visual legend / extra info (optional) */}
                <div className="flex gap-3 items-center justify-center pt-4 border-t border-gray-100 dark:border-white/5">
                   <div className="text-xs text-slate-500 flex items-center gap-1.5">
                     <TrendingUp className="h-4 w-4 text-emerald-500" />
                     {ar ? 'المنتج الأسرع نمواً هو' : 'The fastest growing product is'}
                     <span className="font-bold text-gray-900 dark:text-white">{vm.fastestGrowing}</span>
                   </div>
                </div>
                {/* ── AI Insights ── */}
                <DrawerInsights insights={raw.insights} data={raw} />

              </div>

            </div>
          </div>,
          document.body
        )
      }
    </div>
  );
}

export default P04ProductSalesTrend;
