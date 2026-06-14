'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// P02 · Category Performance — wired to P02_category_performance live output.
// Module shape: { summary{n_categories,total_revenue,top_category{...},
//                         top_3_share},
//                 by_category[{category,rank,revenue,orders,rev_pct,aov,
//                              units?,unique_products?}],
//                 by_subcategory[]|null,
//                 monthly_trend[{period,category,revenue}]|null, warning }
// `top_growth_category` is derived from monthly_trend (latest vs prior month).
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Tooltip } from 'recharts';
import { Layers, X, ArrowUpRight, TrendingUp, Award } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { money, num, pct, asNum, DASH } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerCsvButton } from './DrawerCsvButton';

interface RadarData {
  category: string;
  revenue: number;
  volume: number | null;
}

interface LedgerData {
  category: string;
  revenue: number | null;
  units: number | null;
  pct_of_total: number | null;
}

interface P02VM {
  topCategory: string;
  topGrowthCategory: string;
  radarChart: RadarData[];
  categoryLedger: LedgerData[];
}

/** Latest-vs-prior month revenue growth per category, from monthly_trend. */
function deriveTopGrowth(trend: any[] | null | undefined): string {
  if (!Array.isArray(trend) || trend.length === 0) return DASH;
  const byCat = new Map<string, Array<{ period: string; revenue: number }>>();
  for (const r of trend) {
    const cat = String(r.category);
    if (!byCat.has(cat)) byCat.set(cat, []);
    byCat.get(cat)!.push({ period: String(r.period), revenue: asNum(r.revenue) ?? 0 });
  }
  let best: { cat: string; growth: number } | null = null;
  byCat.forEach((rows, cat) => {
    rows.sort((a, b) => a.period.localeCompare(b.period));
    if (rows.length < 2) return;
    const prev = rows[rows.length - 2].revenue;
    const last = rows[rows.length - 1].revenue;
    if (prev <= 0) return;
    const growth = ((last - prev) / prev) * 100;
    if (!best || growth > best.growth) best = { cat, growth };
  });
  return best ? (best as { cat: string }).cat : DASH;
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): P02VM | null {
  const cats: any[] = Array.isArray(raw?.by_category) ? raw.by_category : [];
  if (cats.length === 0) return null;

  return {
    topCategory: raw.summary?.top_category?.category
      ? String(raw.summary.top_category.category)
      : String(cats[0].category),
    topGrowthCategory: deriveTopGrowth(raw.monthly_trend),
    radarChart: cats.slice(0, 6).map((c) => ({
      category: String(c.category),
      revenue: asNum(c.revenue) ?? 0,
      volume: asNum(c.units) ?? asNum(c.orders),
    })),
    categoryLedger: cats.map((c) => ({
      category: String(c.category),
      revenue: asNum(c.revenue),
      units: asNum(c.units),
      pct_of_total: asNum(c.rev_pct),
    })),
  };
}

// Custom Tooltip for Radar Chart
function RadarTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as RadarData;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1.5">
        {p.category}
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-4">
          <span>Revenue:</span>
          <span className="font-semibold text-slate-900 dark:text-white">{formatMoney(p.revenue)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Volume:</span>
          <span className="font-semibold text-slate-700 dark:text-slate-200">{num(p.volume)}</span>
        </div>
      </div>
    </div>
  );
}

export function P02CategoryPerformance() {
  const raw = useAnalyticsStore((s) => s.modules['p02']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        topCategory: 'أفضل فئة (إيرادات)',
        topGrowth: 'الأعلى نمواً',
        viewLedger: 'عرض سجل الفئات',
        drawerTitle: 'تفاصيل أداء الفئات',
        ledgerTable: 'جدول الفئات',
        category: 'الفئة',
        revenue: 'الإيرادات',
        units: 'الوحدات المباعة',
        pctOfTotal: 'النسبة من الإجمالي',
        close: 'إغلاق',
      }
    : {
        topCategory: 'Top Category (Revenue)',
        topGrowth: 'Top Growth Category',
        viewLedger: 'View Category Ledger',
        drawerTitle: 'Category Performance',
        ledgerTable: 'Category Ledger',
        category: 'Category',
        revenue: 'Revenue',
        units: 'Units Sold',
        pctOfTotal: '% of Total',
        close: 'Close',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* Summary section */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.topCategory}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5 text-gray-900 dark:text-white">
            <Award className="h-4 w-4 text-amber-500" />
            <span className="text-lg font-black leading-none">
              {vm.topCategory}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.topGrowth}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5 text-gray-900 dark:text-white">
            <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
              {vm.topGrowthCategory}
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
        </div>
      </div>

      {/* Radar Chart */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="70%" data={vm.radarChart}>
            <PolarGrid stroke="#e2e8f0" className="dark:stroke-slate-700/50" />
            <PolarAngleAxis
              dataKey="category"
              tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
            />
            <PolarRadiusAxis angle={30} domain={[0, 'auto']} tick={false} axisLine={false} />
            <Tooltip content={<RadarTooltip />} />
            <Radar
              name="Revenue"
              dataKey="revenue"
              stroke="#3b82f6"
              fill="#3b82f6"
              fillOpacity={0.4}
              isAnimationActive={false}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Action Trigger Seam */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Layers className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewLedger}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* Slide-out Portal Drawer */}
      {isDrawerOpen && typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex overflow-hidden">
            {/* Backdrop */}
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
              onClick={() => setIsDrawerOpen(false)}
            />

            {/* Slide-out Panel */}
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${
              'ml-auto animate-slide-in-right'
            }`}>

              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Layers className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="p02" data={raw} />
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

                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.ledgerTable}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.category}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.revenue}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.units}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.pctOfTotal}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(vm.categoryLedger).map((c, i) => (
                          <tr key={c.category} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium transition-colors">
                            <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold flex items-center gap-2">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[10px] text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                                {i + 1}
                              </span>
                              {c.category}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-900 dark:text-slate-200">
                              {money(c.revenue)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                              {num(c.units)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                              {pct(c.pct_of_total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={vm.categoryLedger.length} />
                    </table>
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

export default P02CategoryPerformance;
