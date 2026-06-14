'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// C06 · Activity Timeline — wired to C06_activity_timeline live output.
// Module shape: { summary{n_customers,n_orders,one_timer_pct,
//                         repeat_customer_pct},
//                 orders_per_customer_distribution[{bucket,customers,pct}],
//                 inter_purchase_stats{n_repeat_customers,mean_days,
//                                      median_days,p90_days}|null,
//                 top_customer_timelines[{customer_id,n_orders,total_spend,
//                                         history[{date,amount,product_id?,
//                                                  status?}]}], warning }
// Re-skinned per plan §5 Tier-C default as a PURCHASE-CADENCE view: the
// module computes orders-per-customer + inter-purchase intervals, not a
// day×hour heatmap (most CSVs carry date only, no timestamp).
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Clock, X, ArrowUpRight, Repeat, Calendar } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { money, num, pct, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

interface DistributionItem {
  bucket: string;
  customers: number;
  pct: number | null;
}

interface TimelineRow {
  customer_id: string;
  name: string;
  n_orders: number | null;
  total_spend: number | null;
  first_date: string | null;
  last_date: string | null;
}

interface C06VM {
  repeatCustomerPct: number | null;
  oneTimerPct: number | null;
  medianDays: number | null;
  meanDays: number | null;
  p90Days: number | null;
  distribution: DistributionItem[];
  timelines: TimelineRow[];
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): C06VM | null {
  const dist: any[] = Array.isArray(raw?.orders_per_customer_distribution)
    ? raw.orders_per_customer_distribution
    : [];
  if (dist.length === 0) return null;
  const summary = raw.summary ?? {};
  const stats = raw.inter_purchase_stats ?? null;

  const timelines: TimelineRow[] = (
    Array.isArray(raw.top_customer_timelines) ? raw.top_customer_timelines : []
  ).map((t: any) => {
    const history: any[] = Array.isArray(t.history) ? t.history : [];
    return {
      customer_id: String(t.customer_id),
      name: t.name ? String(t.name) : String(t.customer_id),
      n_orders: asNum(t.n_orders),
      total_spend: asNum(t.total_spend),
      first_date: history.length > 0 ? String(history[0].date) : null,
      last_date: history.length > 0 ? String(history[history.length - 1].date) : null,
    };
  });

  return {
    repeatCustomerPct: asNum(summary.repeat_customer_pct),
    oneTimerPct: asNum(summary.one_timer_pct),
    medianDays: asNum(stats?.median_days),
    meanDays: asNum(stats?.mean_days),
    p90Days: asNum(stats?.p90_days),
    distribution: dist.map((d) => ({
      bucket: String(d.bucket),
      customers: asNum(d.customers) ?? 0,
      pct: asNum(d.pct),
    })),
    timelines,
  };
}

export function C06ActivityTimeline() {
  const raw = useAnalyticsStore((s) => s.modules['c06']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        repeatRate: 'العملاء المتكررون',
        medianGap: 'وسيط الأيام بين الطلبات',
        viewLedger: 'عرض تفاصيل النشاط',
        drawerTitle: 'إيقاع الشراء وسجل كبار العملاء',
        distributionTitle: 'توزيع الطلبات لكل عميل',
        statsTitle: 'الفترة بين الطلبات (للعملاء المتكررين)',
        meanDays: 'متوسط الأيام',
        medianDays: 'وسيط الأيام',
        p90Days: 'الشريحة 90%',
        timelineTable: 'كبار العملاء حسب الإنفاق',
        customer: 'العميل',
        orders: 'الطلبات',
        totalSpend: 'إجمالي الإنفاق',
        firstOrder: 'أول طلب',
        lastOrder: 'آخر طلب',
        customers: 'العملاء',
        close: 'إغلاق',
        days: 'يوم',
      }
    : {
        repeatRate: 'Repeat Customers',
        medianGap: 'Median Days Between Orders',
        viewLedger: 'View Cadence Detail',
        drawerTitle: 'Purchase Cadence & Top Customer Activity',
        distributionTitle: 'Orders-per-Customer Distribution',
        statsTitle: 'Time Between Orders (repeat buyers)',
        meanDays: 'Mean Days',
        medianDays: 'Median Days',
        p90Days: '90th Percentile',
        timelineTable: 'Top Customers by Spend',
        customer: 'Customer',
        orders: 'Orders',
        totalSpend: 'Total Spend',
        firstOrder: 'First Order',
        lastOrder: 'Last Order',
        customers: 'Customers',
        close: 'Close',
        days: 'days',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Summary Section ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.repeatRate}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <Repeat className="h-4 w-4 text-blue-500" />
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {pct(vm.repeatCustomerPct)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.medianGap}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {vm.medianDays !== null ? `${num(vm.medianDays, 1)}` : '—'}
            </span>
            <Clock className="h-4 w-4 text-emerald-500" />
          </div>
        </div>
      </div>

      {/* ── Orders-per-Customer Distribution ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1 rounded-lg border border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-slate-800/10 p-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={vm.distribution} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#94a3b8" strokeOpacity={0.15} />
            <XAxis
              dataKey="bucket"
              tick={{ fontSize: 9, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              interval={0}
              angle={-45}
              textAnchor="end"
              height={42}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as DistributionItem;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-1">{label}</div>
                    <div className="flex justify-between gap-4 text-slate-600 dark:text-slate-300">
                      <span>{L.customers}:</span>
                      <span className="font-bold text-gray-900 dark:text-white">
                        {num(p.customers)} ({pct(p.pct)})
                      </span>
                    </div>
                  </div>
                );
              }}
            />
            <Bar dataKey="customers" fill="#3b82f6" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Clock className="h-3.5 w-3.5 text-blue-500" />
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
            <div className={`relative flex w-full max-w-3xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${
              'ml-auto animate-slide-in-right'
            }`}>
              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="c06" data={raw} />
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

                {/* Inter-purchase stats */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.statsTitle}
                  </h3>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: L.meanDays, value: vm.meanDays },
                      { label: L.medianDays, value: vm.medianDays },
                      { label: L.p90Days, value: vm.p90Days },
                    ].map((s) => (
                      <div key={s.label} className="rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-white/5 dark:bg-white/5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{s.label}</p>
                        <p className="text-lg font-black text-gray-900 dark:text-white">
                          {s.value !== null ? `${num(s.value, 1)} ${L.days}` : '—'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top customer activity table */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.timelineTable}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start">{L.customer}</th>
                          <th className="px-2.5 py-1.5 text-end">{L.orders}</th>
                          <th className="px-2.5 py-1.5 text-end">{L.totalSpend}</th>
                          <th className="px-2.5 py-1.5 text-end">{L.firstOrder}</th>
                          <th className="px-2.5 py-1.5 text-end">{L.lastOrder}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(vm.timelines).map((row) => (
                          <tr key={row.customer_id} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium transition-colors">
                            <td className="px-2.5 py-1.5 flex items-center gap-2">
                              <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span>
                                <span className="block text-gray-900 dark:text-white font-bold">{row.name}</span>
                                {row.name !== row.customer_id && (
                                  <span className="block text-[10px] text-slate-400 dark:text-slate-500">{row.customer_id}</span>
                                )}
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-900 dark:text-slate-200 font-semibold">
                              {num(row.n_orders)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-blue-600 dark:text-blue-400 font-bold">
                              {money(row.total_spend)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-300">
                              {row.first_date ?? '—'}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-300">
                              {row.last_date ?? '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={vm.timelines.length} />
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

export default C06ActivityTimeline;
