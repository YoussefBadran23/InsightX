'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// P05 · Stock Health — wired to P05_stock_health live output.
// Module shape: { summary{n_products,median_stock,overstock_threshold,
//                         out_of_stock_count,low_count,healthy_count,
//                         overstock_count},
//                 by_status[], critical[], overstocked[]
//                   each item {product_id,name,category,stock_qty,
//                              reorder_level|null,status,total_revenue?},
//                 warning }
// "Overstock value" is approximated as Σ overstocked[].total_revenue (the
// module emits no true inventory valuation), hence the ≈ prefix.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Package, X, ArrowUpRight, AlertTriangle, TrendingDown } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { money, num, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

type StockStatus = 'out_of_stock' | 'low' | 'overstock' | 'healthy';

interface StockChartItem {
  product: string;
  current_stock: number;
  reorder_point: number | null;
}

interface StockLedgerItem {
  sku: string;
  name: string;
  current_stock: number;
  reorder_point: number | null;
  status: StockStatus;
}

interface P05VM {
  belowMinimum: number;
  overstockValue: number | null;
  stockChart: StockChartItem[];
  stockLedger: StockLedgerItem[];
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): P05VM | null {
  const critical: any[] = Array.isArray(raw?.critical) ? raw.critical : [];
  const overstocked: any[] = Array.isArray(raw?.overstocked) ? raw.overstocked : [];
  const summary = raw?.summary;
  if (!summary || (asNum(summary.n_products) ?? 0) === 0) return null;

  const label = (p: any) => (p.name ? String(p.name) : String(p.product_id));
  const all = [...critical, ...overstocked];

  const overstockRevenue = overstocked.reduce(
    (acc: number | null, p: any) => {
      const r = asNum(p.total_revenue);
      if (r === null) return acc;
      return (acc ?? 0) + r;
    },
    null as number | null,
  );

  return {
    belowMinimum: (asNum(summary.low_count) ?? 0) + (asNum(summary.out_of_stock_count) ?? 0),
    overstockValue: overstockRevenue,
    stockChart: all.slice(0, 8).map((p) => ({
      product: label(p),
      current_stock: asNum(p.stock_qty) ?? 0,
      reorder_point: asNum(p.reorder_level),
    })),
    stockLedger: all.map((p) => ({
      sku: String(p.product_id),
      name: label(p),
      current_stock: asNum(p.stock_qty) ?? 0,
      reorder_point: asNum(p.reorder_level),
      status: (p.status ?? 'healthy') as StockStatus,
    })),
  };
}

export function P05StockHealth() {
  const raw = useAnalyticsStore((s) => s.modules['p05']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        belowMinimum: 'تحت الحد الأدنى',
        overstockValue: 'إيرادات المخزون الزائد (تقريبي)',
        viewLedger: 'عرض سجل المخزون',
        drawerTitle: 'تفاصيل صحة المخزون',
        sku: 'رمز المنتج',
        product: 'المنتج',
        currentStock: 'المخزون الحالي',
        reorderPoint: 'نقطة إعادة الطلب',
        status: 'الحالة',
        close: 'إغلاق',
        statusOut: 'نفد المخزون',
        statusLow: 'منخفض',
        statusOverstock: 'مخزون زائد',
        statusHealthy: 'سليم',
      }
    : {
        belowMinimum: 'Below Minimum',
        overstockValue: 'Overstock Revenue (approx.)',
        viewLedger: 'View Stock Ledger',
        drawerTitle: 'Stock Health Ledger',
        sku: 'SKU',
        product: 'Product',
        currentStock: 'Current Stock',
        reorderPoint: 'Reorder Point',
        status: 'Status',
        close: 'Close',
        statusOut: 'Out of Stock',
        statusLow: 'Low',
        statusOverstock: 'Overstock',
        statusHealthy: 'Healthy',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  const statusLabel = (s: StockStatus) =>
    s === 'out_of_stock' ? L.statusOut : s === 'low' ? L.statusLow : s === 'overstock' ? L.statusOverstock : L.statusHealthy;

  const statusBadgeClass = (s: StockStatus) =>
    s === 'out_of_stock'
      ? 'bg-red-50 text-red-600 border border-red-200 dark:bg-red-900/20 dark:border-red-800/30 dark:text-red-400'
      : s === 'low'
        ? 'bg-amber-50 text-amber-600 border border-amber-200 dark:bg-amber-900/20 dark:border-amber-800/30 dark:text-amber-400'
        : s === 'overstock'
          ? 'bg-blue-50 text-blue-600 border border-blue-200 dark:bg-blue-900/20 dark:border-blue-800/30 dark:text-blue-400'
          : 'bg-emerald-50 text-emerald-600 border border-emerald-200 dark:bg-emerald-900/20 dark:border-emerald-800/30 dark:text-emerald-400';

  return (
    <div className="flex h-full w-full flex-col justify-between">

      {/* Summary section */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.belowMinimum}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-red-600 dark:text-red-400 leading-none flex items-center gap-1">
              <AlertTriangle className="h-4 w-4" />
              {num(vm.belowMinimum)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.overstockValue}
          </span>
          <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400 mt-1 flex gap-1 items-center">
            <TrendingDown className="h-3.5 w-3.5" />
            <strong className="text-gray-900 dark:text-white">
              {vm.overstockValue !== null ? `≈ ${money(vm.overstockValue, true)}` : '—'}
            </strong>
          </span>
        </div>
      </div>

      {/* Main Chart */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={vm.stockChart}
            margin={{ top: 10, right: 10, bottom: 0, left: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
            <XAxis
              dataKey="product"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }}
              tickFormatter={(val) => (typeof val === 'string' && val.length > 10 ? val.slice(0, 10) + '...' : val)}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: '#94a3b8' }}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-1.5">{label}</div>
                    {payload.map((entry: any, index: number) => (
                      <div key={index} className="flex justify-between gap-4 space-y-1">
                        <span className="text-slate-600 dark:text-slate-300">
                          {entry.name === 'current_stock' ? L.currentStock : L.reorderPoint}:
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {num(entry.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              }}
            />
            <Bar dataKey="current_stock" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={20} name="current_stock" isAnimationActive={false} />
            <Line type="monotone" dataKey="reorder_point" stroke="#ef4444" strokeWidth={2} dot={{ r: 3, fill: '#ef4444', strokeWidth: 0 }} name="reorder_point" isAnimationActive={false} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Action Trigger */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Package className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewLedger}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* Drawer */}
      {isDrawerOpen && typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
              onClick={() => setIsDrawerOpen(false)}
            />
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${
              'ml-auto animate-slide-in-right'
            }`}>

              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Package className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="p05" data={raw} />
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">

                <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                      <tr>
                        <th className="px-2.5 py-1.5 text-start font-bold">{L.sku}</th>
                        <th className="px-2.5 py-1.5 text-start font-bold">{L.product}</th>
                        <th className="px-2.5 py-1.5 text-end font-bold">{L.currentStock}</th>
                        <th className="px-2.5 py-1.5 text-end font-bold">{L.reorderPoint}</th>
                        <th className="px-2.5 py-1.5 text-start font-bold">{L.status}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {topSlice(vm.stockLedger).map((item, idx) => {
                        const belowReorder = item.reorder_point !== null && item.current_stock < item.reorder_point;
                        return (
                          <tr key={item.sku + idx} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium transition-colors">
                            <td className="px-2.5 py-1.5 text-gray-500 dark:text-gray-400 font-mono text-[11px]">{item.sku}</td>
                            <td className="px-2.5 py-1.5 text-gray-900 dark:text-white font-semibold">{item.name}</td>
                            <td className={`px-2.5 py-1.5 text-end tabular-nums font-bold ${belowReorder ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-slate-200'}`}>
                              {num(item.current_stock)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{num(item.reorder_point)}</td>
                            <td className="px-2.5 py-1.5">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${statusBadgeClass(item.status)}`}>
                                {statusLabel(item.status)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                      <TopNote total={vm.stockLedger.length} />
                  </table>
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

export default P05StockHealth;
