'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A25 · Stockout Risk — wired to A25_stockout_risk live output.
// Module shape: { summary{n_products,velocity_window_days,critical_count,
//                         warning_count,healthy_count,no_velocity_count,
//                         out_of_stock_count},
//                 by_tier[], critical_products[], all_products[]
//                   each {product_id,name,category,stock_qty,velocity_per_day,
//                         days_to_stockout|null,tier,reorder_level?,
//                         below_reorder?}, warning }
// Re-mapped per plan §5 Tier-C default: the burn-down timeseries and
// lost-revenue / supplier / suggested-qty fields are NOT emitted, so the chart
// now shows days-to-stockout per at-risk SKU and the ledger shows the
// emitted velocity/stock fields.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ReferenceLine } from 'recharts';
import { PackageOpen, X, ArrowUpRight, AlertTriangle, Clock } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { num, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

const TIER_COLORS: Record<string, string> = {
  out_of_stock: '#dc2626',
  critical: '#ef4444',
  warning: '#f59e0b',
  healthy: '#10b981',
  no_velocity: '#94a3b8',
};

interface RiskItem {
  product_id: string;
  name: string;
  tier: string;
  stock_qty: number | null;
  velocity_per_day: number | null;
  days_to_stockout: number | null;
  reorder_level: number | null;
}

interface A25VM {
  highRiskItems: number;
  warningItems: number;
  chart: RiskItem[];
  ledger: RiskItem[];
  hasReorder: boolean;
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): A25VM | null {
  const summary = raw?.summary;
  if (!summary || (asNum(summary.n_products) ?? 0) === 0) return null;

  const critical: any[] = Array.isArray(raw.critical_products) ? raw.critical_products : [];
  const all: any[] = Array.isArray(raw.all_products) ? raw.all_products : [];

  const toItem = (p: any): RiskItem => ({
    product_id: String(p.product_id),
    name: p.name ? String(p.name) : String(p.product_id),
    tier: String(p.tier),
    stock_qty: asNum(p.stock_qty),
    velocity_per_day: asNum(p.velocity_per_day),
    days_to_stockout: asNum(p.days_to_stockout),
    reorder_level: asNum(p.reorder_level),
  });

  // Ledger: everything at risk — critical/out-of-stock first, then warnings.
  const seen = new Set<string>();
  const ledger: RiskItem[] = [];
  for (const p of [...critical, ...all.filter((p) => p.tier === 'warning')]) {
    const id = String(p.product_id);
    if (seen.has(id)) continue;
    seen.add(id);
    ledger.push(toItem(p));
  }

  return {
    highRiskItems: (asNum(summary.critical_count) ?? 0) + (asNum(summary.out_of_stock_count) ?? 0),
    warningItems: asNum(summary.warning_count) ?? 0,
    chart: ledger.filter((p) => p.days_to_stockout !== null).slice(0, 8),
    ledger,
    hasReorder: ledger.some((p) => p.reorder_level !== null),
  };
}

export function A25StockoutRisk() {
  const raw = useAnalyticsStore((s) => s.modules['a25']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        highRiskItems: 'عناصر عالية المخاطر',
        warningItems: 'عناصر تحت المراقبة',
        viewProcurement: 'عرض قائمة المشتريات',
        drawerTitle: 'قائمة المشتريات ومخاطر نفاذ المخزون',
        tableSku: 'المنتج / رمز الصنف',
        tableDays: 'أيام حتى النفاذ',
        tableStock: 'المخزون الحالي',
        tableVelocity: 'السرعة (وحدة/يوم)',
        tableReorder: 'حد إعادة الطلب',
        daysToZero: 'أيام حتى النفاذ',
        days: 'أيام',
        outOfStock: 'نفد المخزون',
      }
    : {
        highRiskItems: 'High-Risk Items',
        warningItems: 'Warning Items',
        viewProcurement: 'View Procurement List',
        drawerTitle: 'Procurement & Reorder Ledger',
        tableSku: 'Product / SKU',
        tableDays: 'Days to Zero',
        tableStock: 'Current Stock',
        tableVelocity: 'Velocity (units/day)',
        tableReorder: 'Reorder Level',
        daysToZero: 'Days to Stockout',
        days: 'days',
        outOfStock: 'Out of Stock',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Summary section ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.highRiskItems}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-red-600 dark:text-red-500 leading-none">
              {num(vm.highRiskItems)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.warningItems}
          </span>
          <span className="text-lg font-black text-amber-600 dark:text-amber-500 mt-0.5 leading-none">
            {num(vm.warningItems)}
          </span>
        </div>
      </div>

      {/* ── Days-to-Stockout Bar Chart ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={vm.chart}
            layout="vertical"
            margin={{ top: 10, right: 20, bottom: 0, left: 10 }}
          >
            <XAxis
              type="number"
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${v}d`}
            />
            <YAxis
              dataKey="name"
              type="category"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }}
              width={yAxisWidth((vm.chart ?? []).map((r: any) => r?.name))}
            />
            <Tooltip
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as RiskItem;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-1.5">{p.name}</div>
                    <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
                      <div className="flex justify-between gap-4">
                        <span>{L.daysToZero}:</span>
                        <span className="font-semibold" style={{ color: TIER_COLORS[p.tier] || '#0f172a' }}>
                          {p.days_to_stockout !== null ? `${p.days_to_stockout} ${L.days}` : L.outOfStock}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span>{L.tableStock}:</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{num(p.stock_qty)}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span>{L.tableVelocity}:</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{num(p.velocity_per_day, 2)}</span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            <ReferenceLine x={7} stroke="#ef4444" strokeWidth={1.5} strokeDasharray="4 4" />
            <Bar
              dataKey="days_to_stockout"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
              barSize={16}
            >
              {vm.chart.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={TIER_COLORS[entry.tier] || '#3b82f6'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <PackageOpen className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewProcurement}</span>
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
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${
              'ml-auto animate-slide-in-right'
            }`}>

              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <PackageOpen className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a25" data={raw} />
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

                {/* Hero Metrics Row in Drawer */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm dark:border-white/5 dark:bg-surface-card">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                      {L.highRiskItems}
                    </div>
                    <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
                      {num(vm.highRiskItems)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm dark:border-white/5 dark:bg-surface-card">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-500 dark:text-slate-400">
                      <Clock className="h-4 w-4 text-amber-500" />
                      {L.warningItems}
                    </div>
                    <div className="mt-2 text-2xl font-bold text-gray-900 dark:text-white">
                      {num(vm.warningItems)}
                    </div>
                  </div>
                </div>

                {/* Table */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.drawerTitle}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-xs font-bold text-slate-400 dark:text-slate-500 uppercase sticky top-0 z-10">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.tableSku}</th>
                          <th className="px-2.5 py-1.5 text-center font-bold">{L.tableDays}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.tableStock}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.tableVelocity}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.tableReorder}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(vm.ledger).map((item, idx) => {
                          const d = item.days_to_stockout;
                          const daysRisk = d === null || d <= 7 ? 'red' : d <= 30 ? 'amber' : 'emerald';
                          return (
                            <tr key={item.product_id + idx} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium transition-colors">
                              <td className="px-2.5 py-1.5">
                                <div className="flex flex-col">
                                  <span className="text-gray-950 dark:text-white font-bold">{item.name}</span>
                                  <span className="text-xs text-slate-500">{item.product_id}</span>
                                </div>
                              </td>
                              <td className="px-2.5 py-1.5 text-center">
                                <span className={`inline-flex items-center justify-center px-2 py-1 rounded-full text-xs font-bold ${
                                  daysRisk === 'red' ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400' :
                                  daysRisk === 'amber' ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400' :
                                  'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400'
                                }`}>
                                  {d !== null ? `${num(d, 1)} ${L.days}` : L.outOfStock}
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-900 dark:text-slate-200 font-bold">
                                {num(item.stock_qty)}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                {num(item.velocity_per_day, 2)}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                {num(item.reorder_level)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <TopNote total={vm.ledger.length} />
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

export default A25StockoutRisk;
