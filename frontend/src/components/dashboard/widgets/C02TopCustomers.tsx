'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// C02 · Top Customers — wired to C02_top_customers live output.
// Module shape: { summary{n_customers,total_revenue,top_10_pct_share,...},
//                 top_customers[{rank,customer_id,name,email,region,
//                                lifetime_value,n_orders,aov,rev_pct,
//                                first_order?,last_order?}], warning }
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { Crown, X, ArrowUpRight, Trophy, Star } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';
import { money, num, pct, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';

interface TopSpenderItem {
  customer_name: string;
  ltv: number;
  rank: number;
}

interface VipLedgerItem {
  customer_id: string;
  name: string;
  orders: number | null;
  ltv: number | null;
  recency_days: number | null;
}

interface C02VM {
  topLtv: number | null;
  top5ContributionPct: number | null;
  topSpendersChart: TopSpenderItem[];
  vipLedger: VipLedgerItem[];
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): C02VM | null {
  const customers: any[] = Array.isArray(raw?.top_customers) ? raw.top_customers : [];
  if (customers.length === 0) return null;

  const today = Date.now();
  const recencyDays = (lastOrder: unknown): number | null => {
    if (typeof lastOrder !== 'string' || !lastOrder) return null;
    const t = new Date(lastOrder).getTime();
    if (Number.isNaN(t)) return null;
    return Math.max(0, Math.round((today - t) / 86_400_000));
  };

  const label = (c: any) => (c.name ? String(c.name) : String(c.customer_id));

  const top5 = customers.slice(0, 5).reduce((acc, c) => acc + (asNum(c.rev_pct) ?? 0), 0);

  return {
    topLtv: asNum(customers[0]?.lifetime_value),
    top5ContributionPct: Math.round(top5 * 10) / 10,
    topSpendersChart: customers.slice(0, 8).map((c) => ({
      customer_name: label(c),
      ltv: asNum(c.lifetime_value) ?? 0,
      rank: c.rank,
    })),
    vipLedger: customers.map((c) => ({
      customer_id: String(c.customer_id),
      name: label(c),
      orders: asNum(c.n_orders),
      ltv: asNum(c.lifetime_value),
      recency_days: recencyDays(c.last_order),
    })),
  };
}

// Custom Tooltip
function TopSpenderTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as TopSpenderItem;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white mb-1.5">
        <Trophy className="w-3.5 h-3.5 text-amber-500" />
        {p.customer_name} (Rank #{p.rank})
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-4">
          <span>LTV:</span>
          <span className="font-semibold text-slate-900 dark:text-white">{formatMoney(p.ltv)}</span>
        </div>
      </div>
    </div>
  );
}

export function C02TopCustomers() {
  const raw = useAnalyticsStore((s) => s.modules['c02']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        topLtv: 'أعلى قيمة عمرية للعميل',
        top5Contribution: 'مساهمة أفضل 5 عملاء',
        viewVipLedger: 'عرض سجل كبار العملاء',
        drawerTitle: 'سجل كبار العملاء (VIP)',
        vipTable: 'قائمة كبار العملاء',
        customer: 'العميل',
        orders: 'الطلبات',
        ltv: 'القيمة العمرية (LTV)',
        recency: 'حداثة العهد (أيام)',
        close: 'إغلاق',
      }
    : {
        topLtv: 'Top Customer LTV',
        top5Contribution: 'Top 5 Contribution %',
        viewVipLedger: 'View VIP Ledger',
        drawerTitle: 'VIP Ledger',
        vipTable: 'VIP Customer List',
        customer: 'Customer',
        orders: 'Orders',
        ltv: 'LTV',
        recency: 'Recency (Days)',
        close: 'Close',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Summary section showing Hero Metrics ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.topLtv}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {money(vm.topLtv)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.top5Contribution}
          </span>
          <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400 mt-1 flex gap-1 items-center">
            <Star className="w-3.5 h-3.5" />
            <span>{pct(vm.top5ContributionPct)}</span>
          </span>
        </div>
      </div>

      {/* ── Horizontal Bar Chart (Top spenders leaderboard) ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={vm.topSpendersChart}
            layout="vertical"
            margin={{ top: 10, right: 20, bottom: 0, left: 10 }}
          >
            <XAxis type="number" hide />
            <YAxis
              dataKey="customer_name"
              type="category"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }}
              width={yAxisWidth((vm.topSpendersChart ?? []).map((r: any) => r?.customer_name))}
            />
            <Tooltip
              content={<TopSpenderTooltip />}
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
            />
            <Bar
              dataKey="ltv"
              fill="#f59e0b"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
              barSize={20}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Crown className="h-3.5 w-3.5 text-amber-500" />
        <span>{L.viewVipLedger}</span>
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
                  <Crown className="h-5 w-5 text-amber-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="c02" data={raw} />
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

                {/* Main Grid: VIP Ledger Table */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.vipTable}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase sticky top-0 z-10">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">ID</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.customer}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.orders}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.ltv}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.recency}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(vm.vipLedger).map((c) => (
                          <tr key={c.customer_id} className="hover:bg-amber-50/10 dark:hover:bg-white/5 font-medium">
                            <td className="px-2.5 py-1.5 text-slate-500 dark:text-slate-400">{c.customer_id}</td>
                            <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold flex items-center gap-1.5">
                              <span className="w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center text-[10px] text-amber-600 dark:text-amber-400 shrink-0">
                                {c.name.charAt(0)}
                              </span>
                              <span className="truncate max-w-[150px]" title={c.name}>{c.name}</span>
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{num(c.orders)}</td>
                            <td className="px-2.5 py-1.5 text-end font-bold text-amber-600 dark:text-amber-400 tabular-nums">{money(c.ltv)}</td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{num(c.recency_days)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={vm.vipLedger.length} />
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

export default C02TopCustomers;
