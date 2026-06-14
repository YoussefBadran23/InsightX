'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// P06 · Return Heatmap — wired to P06_return_heatmap live output.
// Module shape: { summary{n_orders,n_returns,overall_return_rate_pct,
//                         n_categories,has_heatmap},
//                 hot_products[{product_id,name,orders,returns,
//                               return_rate_pct}],
//                 heatmap[{category,period,orders,returns,return_rate_pct}]
//                   | null (needs category + order_date), warning }
// The scatter aggregates the heatmap by category; when the heatmap is
// unavailable it falls back to per-product hot spots.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Box, X, ArrowUpRight, AlertOctagon, Package } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { num, pct, asNum, DASH } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

interface HeatmapScatterItem {
  category: string;
  volume: number;
  return_rate_pct: number;
}

interface ReturnsLedgerItem {
  sku: string;
  name: string;
  units_sold: number | null;
  returns: number | null;
  return_rate_pct: number | null;
}

interface P06VM {
  worstCategory: string;
  totalReturns: number | null;
  heatmapScatter: HeatmapScatterItem[];
  returnsLedger: ReturnsLedgerItem[];
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): P06VM | null {
  const hot: any[] = Array.isArray(raw?.hot_products) ? raw.hot_products : [];
  const heatmap: any[] | null = Array.isArray(raw?.heatmap) ? raw.heatmap : null;
  if (hot.length === 0 && (!heatmap || heatmap.length === 0)) return null;

  // Aggregate the category × month heatmap down to one point per category.
  let scatter: HeatmapScatterItem[] = [];
  let worstCategory = DASH;
  if (heatmap && heatmap.length > 0) {
    const byCat = new Map<string, { orders: number; returns: number }>();
    for (const cell of heatmap) {
      const cat = String(cell.category);
      const acc = byCat.get(cat) ?? { orders: 0, returns: 0 };
      acc.orders += asNum(cell.orders) ?? 0;
      acc.returns += asNum(cell.returns) ?? 0;
      byCat.set(cat, acc);
    }
    scatter = Array.from(byCat.entries()).map(([category, v]) => ({
      category,
      volume: v.orders,
      return_rate_pct: v.orders > 0 ? Math.round((v.returns / v.orders) * 1000) / 10 : 0,
    }));
    worstCategory =
      scatter.slice().sort((a, b) => b.return_rate_pct - a.return_rate_pct)[0]?.category ?? DASH;
  } else {
    // Fallback: plot the hot products themselves.
    scatter = hot.map((p) => ({
      category: p.name ? String(p.name) : String(p.product_id),
      volume: asNum(p.orders) ?? 0,
      return_rate_pct: asNum(p.return_rate_pct) ?? 0,
    }));
  }

  return {
    worstCategory,
    totalReturns: asNum(raw.summary?.n_returns),
    heatmapScatter: scatter,
    returnsLedger: hot.map((p) => ({
      sku: String(p.product_id),
      name: p.name ? String(p.name) : String(p.product_id),
      units_sold: asNum(p.orders),
      returns: asNum(p.returns),
      return_rate_pct: asNum(p.return_rate_pct),
    })),
  };
}

function ScatterTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as HeatmapScatterItem;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1.5">{p.category}</div>
      <div className="flex justify-between gap-4 text-slate-600 dark:text-slate-300">
        <span>Volume:</span>
        <span className="font-semibold text-slate-900 dark:text-white">
          {num(p.volume)}
        </span>
      </div>
      <div className="flex justify-between gap-4 text-slate-600 dark:text-slate-300 mt-1">
        <span>Return Rate:</span>
        <span className="font-semibold text-red-600 dark:text-red-400">
          {pct(p.return_rate_pct)}
        </span>
      </div>
    </div>
  );
}

export function P06ReturnHeatmap() {
  const raw = useAnalyticsStore((s) => s.modules['p06']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        worstCategory: 'أسوأ فئة',
        totalReturns: 'إجمالي المرتجعات',
        viewLedger: 'عرض سجل المرتجعات',
        drawerTitle: 'تفاصيل سجل المرتجعات',
        tableTitle: 'تفاصيل المرتجعات حسب المنتج',
        sku: 'رمز التخزين',
        product: 'المنتج',
        unitsSold: 'الطلبات',
        returnedUnits: 'المرتجعات',
        returnRate: 'نسبة الإرجاع %',
        close: 'إغلاق',
      }
    : {
        worstCategory: 'Worst Category',
        totalReturns: 'Total Returns',
        viewLedger: 'View Returns Ledger',
        drawerTitle: 'Returns Ledger',
        tableTitle: 'Detailed Returns by Product',
        sku: 'SKU',
        product: 'Product',
        unitsSold: 'Orders',
        returnedUnits: 'Returns',
        returnRate: 'Return Rate %',
        close: 'Close',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Summary Section ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.worstCategory}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <AlertOctagon className="h-4 w-4 text-red-500" />
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {vm.worstCategory}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.totalReturns}
          </span>
          <span className="text-sm font-extrabold text-gray-900 dark:text-white mt-1">
            {num(vm.totalReturns)}
          </span>
        </div>
      </div>

      {/* ── Main Chart: Scatter ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <div className="absolute inset-0 rounded-lg border border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-slate-800/10 p-2">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 15, bottom: 5, left: 0 }}>
              <CartesianGrid stroke="#94a3b8" strokeOpacity={0.15} strokeDasharray="3 3" vertical={false} />
              <XAxis
                type="number"
                dataKey="volume"
                name="Volume"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v)}
              />
              <YAxis
                type="number"
                dataKey="return_rate_pct"
                name="Return Rate %"
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
              />
              <ZAxis type="number" range={[80, 80]} />
              <Tooltip
                content={<ScatterTooltip />}
                cursor={{ strokeDasharray: '3 3', stroke: '#94a3b8', strokeOpacity: 0.4 }}
              />
              <Scatter
                data={vm.heatmapScatter}
                fill="#ef4444"
                shape="circle"
                isAnimationActive={false}
              />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Box className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewLedger}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* ── Slide-out Portal Drawer ── */}
      {isDrawerOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
              onClick={() => setIsDrawerOpen(false)}
            />

            <div
              className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${
                'ml-auto animate-slide-in-right'
              }`}
            >
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Package className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="p06" data={raw} />
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.tableTitle}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <div className="overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase sticky top-0 z-10">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.sku}</th>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.product}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.unitsSold}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.returnedUnits}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.returnRate}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(vm.returnsLedger).map((item, idx) => (
                            <tr
                              key={item.sku || idx}
                              className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium transition-colors"
                            >
                              <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold">
                                {item.sku}
                              </td>
                              <td className="px-2.5 py-1.5 text-gray-700 dark:text-slate-300 min-w-[150px]">
                                {item.name}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                {num(item.units_sold)}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-red-600 dark:text-red-400 font-semibold">
                                {num(item.returns)}
                              </td>
                              <td className="px-2.5 py-1.5 text-end font-bold tabular-nums">
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] ${
                                    (item.return_rate_pct ?? 0) > 15
                                      ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400'
                                      : 'bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-300'
                                  }`}
                                >
                                  {pct(item.return_rate_pct)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={vm.returnsLedger.length} />
                      </table>
                    </div>
                  </div>
                </div>

                {/* ── AI Insights ── */}
                <DrawerInsights insights={raw.insights} data={raw} />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default P06ReturnHeatmap;
