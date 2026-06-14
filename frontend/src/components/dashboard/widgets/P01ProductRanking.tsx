'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// P01 · Product Ranking — wired to P01_product_ranking live output.
// Module shape: { summary{n_products,total_revenue,top_rev_share},
//                 top_products[{rank,product_id,name,category,revenue,orders,
//                               rev_pct,avg_order_value,units?}],
//                 bottom_products[...same], warning }
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip } from 'recharts';
import { Package, X, ArrowUpRight, TrendingUp, TrendingDown } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { money, num, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerCsvButton } from './DrawerCsvButton';

interface RankingItem {
  product: string;
  revenue: number;
  type: 'top' | 'bottom';
  rank: number;
}

interface LedgerItem {
  sku: string;
  name: string;
  revenue: number | null;
  units: number | null;
  rank: number;
}

interface P01VM {
  topProduct: string;
  worstProduct: string;
  rankingChart: RankingItem[];
  catalogLedger: LedgerItem[];
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): P01VM | null {
  const top: any[] = Array.isArray(raw?.top_products) ? raw.top_products : [];
  const bottom: any[] = Array.isArray(raw?.bottom_products) ? raw.bottom_products : [];
  if (top.length === 0) return null;

  const label = (p: any) => (p.name ? String(p.name) : String(p.product_id));

  // On small catalogs the bottom list overlaps the tail of the top list —
  // drop duplicates or the ledger echoes rows and the chart's category axis
  // collapses duplicate keys.
  const topIds = new Set(top.map((p) => String(p.product_id)));
  const bottomOnly = bottom.filter((p) => !topIds.has(String(p.product_id)));

  const chartOf = (rows: any[], type: 'top' | 'bottom'): RankingItem[] =>
    rows.map((p) => ({
      product: label(p),
      revenue: asNum(p.revenue) ?? 0,
      type,
      rank: p.rank,
    }));

  const ledgerOf = (rows: any[]): LedgerItem[] =>
    rows.map((p) => ({
      sku: String(p.product_id),
      name: label(p),
      revenue: asNum(p.revenue),
      // `units` only exists when the CSV has a quantity column.
      units: asNum(p.units),
      rank: p.rank,
    }));

  return {
    topProduct: label(top[0]),
    worstProduct: bottom.length > 0 ? label(bottom[0]) : label(top[top.length - 1]),
    rankingChart: [...chartOf(top.slice(0, 5), 'top'), ...chartOf(bottomOnly.slice(0, 5), 'bottom')],
    catalogLedger: [...ledgerOf(top), ...ledgerOf(bottomOnly)],
  };
}

function ProductTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as RankingItem;
  const isTop = p.type === 'top';

  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white mb-1.5">
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: isTop ? '#10b981' : '#ef4444' }} />
        {p.product} (Rank #{p.rank})
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-4">
          <span>Revenue:</span>
          <span className="font-semibold text-slate-900 dark:text-white">{formatMoney(p.revenue)}</span>
        </div>
      </div>
    </div>
  );
}

export function P01ProductRanking() {
  const raw = useAnalyticsStore((s) => s.modules['p01']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        topProduct: 'أفضل منتج',
        worstProduct: 'أسوأ منتج',
        viewLedger: 'عرض سجل الكتالوج',
        drawerTitle: 'سجل الكتالوج: ترتيب المنتجات',
        sku: 'رمز المنتج (SKU)',
        productName: 'اسم المنتج',
        revenue: 'الإيرادات',
        units: 'الوحدات المبيعة',
        rank: 'الترتيب',
        ledgerTable: 'قائمة ترتيب المنتجات (سجل الكتالوج)',
        close: 'إغلاق',
      }
    : {
        topProduct: 'Top Product',
        worstProduct: 'Worst Product',
        viewLedger: 'View Catalog Ledger',
        drawerTitle: 'Catalog Ledger: Product Rankings',
        sku: 'SKU',
        productName: 'Product Name',
        revenue: 'Revenue',
        units: 'Units Sold',
        rank: 'Rank',
        ledgerTable: 'Product Ranking List (Catalog Ledger)',
        close: 'Close',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col p-4">
      {/* Insight Summary Row */}
      <div className="flex items-center justify-between rounded-lg bg-gray-50/50 p-3 dark:bg-slate-800/20 mb-2 border border-gray-100 dark:border-white/5">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-emerald-500" />
            {L.topProduct}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {vm.topProduct}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <TrendingDown className="w-3 h-3 text-red-500" />
            {L.worstProduct}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
             <span className="text-sm font-bold text-gray-900 dark:text-white leading-none">
              {vm.worstProduct}
            </span>
          </div>
        </div>
      </div>

      {/* Vertical Bar Chart */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={vm.rankingChart}
            layout="vertical"
            margin={{ top: 10, right: 20, bottom: 0, left: 10 }}
          >
            <XAxis type="number" hide />
            <YAxis
              dataKey="product"
              type="category"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }}
              width={yAxisWidth((vm.rankingChart ?? []).map((r: any) => r?.product))}
            />
            <Tooltip
              content={<ProductTooltip />}
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
            />
            <Bar
              dataKey="revenue"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            >
              {vm.rankingChart.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.type === 'top' ? '#10b981' : '#ef4444'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Action Trigger Seam */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Package className="h-3.5 w-3.5 text-blue-500" />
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
                  <Package className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="p01" data={raw} />
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0 bg-gray-50/50 dark:bg-[#0b0f17]">

                <div className="flex flex-col gap-2 bg-white dark:bg-[#111622] rounded-xl p-4 border border-gray-100 dark:border-white/5 shadow-sm">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.ledgerTable}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase sticky top-0 z-10">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.rank}</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.sku}</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.productName}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.revenue}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.units}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(vm.catalogLedger).map((item) => (
                          <tr key={item.sku + item.rank} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium transition-colors">
                            <td className="px-3 py-3 text-slate-500 dark:text-slate-400 font-bold w-12">
                              #{item.rank}
                            </td>
                            <td className="px-3 py-3 text-slate-400 dark:text-slate-500 font-mono text-[10px]">
                              {item.sku}
                            </td>
                            <td className="px-3 py-3 text-gray-950 dark:text-white font-bold">
                              {item.name}
                            </td>
                            <td className="px-3 py-3 text-end tabular-nums text-slate-900 dark:text-slate-200">
                              {money(item.revenue)}
                            </td>
                            <td className="px-3 py-3 text-end tabular-nums text-slate-600 dark:text-slate-400">
                              {num(item.units)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={vm.catalogLedger.length} />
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

export default P01ProductRanking;
