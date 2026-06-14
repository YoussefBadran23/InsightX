'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// C04 · New vs Returning — wired to C04_new_vs_returning live output.
// Module shape: { summary{returning_orders_pct,new_revenue_total?,
//                         returning_revenue_total?,...},
//                 monthly_trend[{period,new_orders,returning_orders,
//                                total_orders,new_pct,new_revenue?,
//                                returning_revenue?}], warning }
// Note: the module counts ORDERS (not unique customers) per month, so the
// ledger columns are labelled "orders".
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Users, X, ArrowUpRight, Repeat } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { money, num, pct, asNum } from '@/lib/widgets/format';
import { formatMoney } from '@/lib/currency';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

interface RetentionRow {
  month: string;
  new_orders: number;
  returning_orders: number;
  new_revenue: number | null;
  returning_revenue: number | null;
}

interface C04VM {
  returningRatePct: number | null;
  newRevenue: number | null;
  returningRevenue: number | null;
  hasRevenue: boolean;
  rows: RetentionRow[];
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): C04VM | null {
  const trend: any[] = Array.isArray(raw?.monthly_trend) ? raw.monthly_trend : [];
  if (trend.length === 0) return null;
  const summary = raw.summary ?? {};

  const rows: RetentionRow[] = trend.map((r) => ({
    month: String(r.period),
    new_orders: asNum(r.new_orders) ?? 0,
    returning_orders: asNum(r.returning_orders) ?? 0,
    new_revenue: asNum(r.new_revenue),
    returning_revenue: asNum(r.returning_revenue),
  }));

  return {
    returningRatePct: asNum(summary.returning_orders_pct),
    newRevenue: asNum(summary.new_revenue_total),
    returningRevenue: asNum(summary.returning_revenue_total),
    hasRevenue: rows.some((r) => r.new_revenue !== null || r.returning_revenue !== null),
    rows,
  };
}

export function C04NewVsReturning() {
  const raw = useAnalyticsStore((s) => s.modules['c04']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Translations
  const L = ar
    ? {
        returningRate: 'معدل العودة',
        newRevenue: 'إيرادات العملاء الجدد',
        returningRevenue: 'إيرادات العملاء العائدين',
        newOrders: 'طلبات جديدة',
        returningOrders: 'طلبات عائدة',
        viewLedger: 'عرض سجل الاحتفاظ بالعملاء',
        drawerTitle: 'سجل الاحتفاظ بالعملاء والمقارنة',
        month: 'الشهر',
        close: 'إغلاق',
        new: 'جديد',
        returning: 'عائد',
      }
    : {
        returningRate: 'Returning Rate',
        newRevenue: 'New Revenue',
        returningRevenue: 'Returning Revenue',
        newOrders: 'New Orders',
        returningOrders: 'Returning Orders',
        viewLedger: 'View Retention Ledger',
        drawerTitle: 'Retention Ledger & Cohorts',
        month: 'Month',
        close: 'Close',
        new: 'New',
        returning: 'Returning',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  // Chart revenue when present, otherwise fall back to order counts.
  const chartKeys = vm.hasRevenue
    ? { newKey: 'new_revenue', retKey: 'returning_revenue' }
    : { newKey: 'new_orders', retKey: 'returning_orders' };
  const fmtChartVal = (v: number) => (vm.hasRevenue ? money(v) : num(v));

  return (
    <div className="flex h-full w-full flex-col justify-between">

      {/* ── Summary section ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <Repeat className="w-3 h-3 text-emerald-500" />
            {L.returningRate}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-xl font-black text-gray-900 dark:text-white leading-none">
              {pct(vm.returningRatePct)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1">
          <span className="text-xs font-semibold flex gap-1">
            <span className="text-slate-500 dark:text-slate-400">{L.newRevenue}:</span>
            <strong className="text-blue-600 dark:text-blue-400">{money(vm.newRevenue, true)}</strong>
          </span>
          <span className="text-xs font-semibold flex gap-1">
            <span className="text-slate-500 dark:text-slate-400">{L.returningRevenue}:</span>
            <strong className="text-emerald-600 dark:text-emerald-400">{money(vm.returningRevenue, true)}</strong>
          </span>
        </div>
      </div>

      {/* ── Stacked Area Chart ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={vm.rows}
            margin={{ top: 10, right: 0, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="colorReturning" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="colorNew" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" opacity={0.5} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              dy={5}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickFormatter={(val) => (vm.hasRevenue ? formatMoney(Number(val), true) : String(val))}
              tick={{ fontSize: 10, fill: '#94a3b8' }}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-2">{label}</div>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                          <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                          {L.new}
                        </div>
                        <span className="font-bold text-blue-600 dark:text-blue-400">
                          {fmtChartVal(payload[1]?.value as number)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                          {L.returning}
                        </div>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">
                          {fmtChartVal(payload[0]?.value as number)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            <Area
              type="monotone"
              dataKey={chartKeys.retKey}
              name={L.returningRevenue}
              stackId="1"
              stroke="#10b981"
              fill="url(#colorReturning)"
              strokeWidth={2}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey={chartKeys.newKey}
              name={L.newRevenue}
              stackId="1"
              stroke="#3b82f6"
              fill="url(#colorNew)"
              strokeWidth={2}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Users className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewLedger}</span>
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
            <div className={`relative flex w-full max-w-4xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${
              'ml-auto animate-slide-in-right'
            }`}>

              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Repeat className="h-5 w-5 text-emerald-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="c04" data={raw} />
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

                <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead className="bg-gray-50 dark:bg-[#1c222e] text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      <tr>
                        <th className="px-2.5 py-1.5 text-start font-bold">{L.month}</th>
                        <th className="px-2.5 py-1.5 text-end font-bold">{L.newOrders}</th>
                        <th className="px-2.5 py-1.5 text-end font-bold">{L.returningOrders}</th>
                        <th className="px-2.5 py-1.5 text-end font-bold">{L.newRevenue}</th>
                        <th className="px-2.5 py-1.5 text-end font-bold">{L.returningRevenue}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                      {topSlice(vm.rows).map((row) => (
                        <tr key={row.month} className="hover:bg-blue-50/10 dark:hover:bg-white/5">
                          <td className="px-2.5 py-1.5 font-semibold text-gray-900 dark:text-white">{row.month}</td>
                          <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-700 dark:text-slate-300">
                            {num(row.new_orders)}
                          </td>
                          <td className="px-2.5 py-1.5 text-end tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                            {num(row.returning_orders)}
                          </td>
                          <td className="px-2.5 py-1.5 text-end tabular-nums text-blue-700 dark:text-blue-400 font-medium">
                            {money(row.new_revenue)}
                          </td>
                          <td className="px-2.5 py-1.5 text-end tabular-nums text-emerald-700 dark:text-emerald-400 font-bold">
                            {money(row.returning_revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                      <TopNote total={vm.rows.length} />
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

export default C04NewVsReturning;
