'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A10 · Customer Lifetime Value — "What is a customer worth?"
//
// Dual-layer layout inside a single widget:
//   1. Composed Whale Curve Chart — ComposedChart mapping spend_distribution array.
//      - X-axis represents spend buckets (e.g. "0-50", "5k+").
//      - Left Y-axis & Bar represent % of Customer Base (soft slate #cbd5e1).
//      - Right Y-axis & Line represent % of Total Revenue (primary blue #3b82f6, thick stroke).
//      - Visually demonstrates the "Whale Effect" (skewed Pareto concentration).
//
//   2. Insight summary metrics showing:
//      - avg_lifetime_value as the main hero number.
//      - repeat_customer_pct as a highlighted badge next to it.
//      - median_lifetime_value as a subtitle directly below it.
//
//   3. Portal Drawer: Clicking "View Top Spenders" slides out a full drawer:
//      - Top: 4 summary cards for Lifespan Tiers (New, Active, Veteran, Dormant).
//      - Bottom: CRM-like datatable listing Top Spenders with recency & order volume.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { Users, X, ArrowUpRight, TrendingUp, DollarSign, Award, Clock, AlertTriangle, ShieldCheck, Sparkles, Lightbulb } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';
export function A10CustomerLifetimeValue() {
  const storeData = useAnalyticsStore((s) => s.modules['a10']) || {};
  const data = storeData;
  const drilldown = storeData;

interface SpendPoint {
  bucket: string;
  count: number;
  pct: number;
  revenue_pct: number;
}

interface SpenderItem {
  customer_id: string;
  name?: string;
  lifetime_value: number;
  order_count: number;
  aov: number;
  first_order?: string;
  last_order?: string;
  days_active?: number;
  lifespan_days?: number;
  recency_days?: number;
}

interface TierInfo {
  count: number;
  criteria: string;
}


// Custom Tooltip for Whale Curve
function WhaleTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as SpendPoint;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1">
        Spend Tier: {p.bucket}
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-4">
          <span>Customers:</span>
          <span className="font-semibold text-slate-700 dark:text-slate-300">{p.count.toLocaleString()} ({p.pct}%)</span>
        </div>
        <div className="flex justify-between gap-4 font-bold text-blue-600 dark:text-blue-400">
          <span>Revenue Contribution:</span>
          <span>{p.revenue_pct}%</span>
        </div>
      </div>
    </div>
  );
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const summary = data.summary;
  const spendData = (data.spend_distribution ?? []) as SpendPoint[];
  const topSpenders = (data.top_spenders ?? []) as SpenderItem[];
  const tiers = data.lifespan_tiers as Record<string, TierInfo> | null;
  const aiInsights = (data.insights ?? []) as any[];

  // Translations
  const L = ar
    ? {
        averageLtv: 'متوسط قيمة العميل الدائمة',
        medianLtv: 'الوسيط: ',
        repeatRate: 'معدل الشراء المتكرر',
        viewSpenders: 'عرض كبار المنفقين والعملاء',
        drawerTitle: 'قيمة العميل الدائمة والولاء',
        activeTiers: 'تصنيف العملاء حسب فترة النشاط والولاء',
        topSpendersTable: 'أعلى 20 عميلاً حسب قيمة المشتريات الدائمة',
        customerShare: 'حصة العملاء %',
        revenueShare: 'حصة الإيرادات %',
        colCustomer: 'العميل',
        colLtv: 'القيمة الدائمة',
        colOrders: 'الطلبات',
        colAOV: 'متوسط الطلب',
        colLifespan: 'فترة النشاط',
        colRecency: 'آخر طلب منذ',
        tierNew: 'جديد',
        tierActive: 'نشط',
        tierVeteran: 'مخضرم',
        tierDormant: 'خامل',
        topPercentLabel: 'النخبة (أعلى 10%)',
        oneTimerRescue: 'معدل العميل لمرة واحدة:',
        whalesAlert: 'تأثير عملاء النخبة (Whale Effect) متواجد بشكل كبير في بياناتك.',
        daysLabel: 'يوم',
        aiInsights: 'رؤى الذكاء الاصطناعي',
      }
    : {
        averageLtv: 'Avg Customer Lifetime Value',
        medianLtv: 'Median LTV: ',
        repeatRate: 'Repeat Buyer Rate',
        viewSpenders: 'View Top Spenders',
        drawerTitle: 'Customer Lifetime Value & CRM Tiers',
        activeTiers: 'Lifespan Engagement Profile',
        topSpendersTable: 'Top 20 Whales & High-Value Customers',
        customerShare: 'Customer Share %',
        revenueShare: 'Revenue Share %',
        colCustomer: 'Customer',
        colLtv: 'Lifetime Value',
        colOrders: 'Orders',
        colAOV: 'AOV',
        colLifespan: 'Lifespan',
        colRecency: 'Recency',
        tierNew: 'New',
        tierActive: 'Active',
        tierVeteran: 'Veteran',
        tierDormant: 'Dormant',
        topPercentLabel: 'P90 LTV Threshold',
        oneTimerRescue: 'One-Timer Rate:',
        whalesAlert: 'A high Whale Effect indicates extreme revenue concentration among top tiers.',
        daysLabel: 'days',
        aiInsights: 'AI Insights',
      };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Hero metrics / LTV Summary Gap ── */}
      <div className="flex shrink-0 flex-col mb-1.5">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
              {L.averageLtv}
            </span>
            <span className="text-2xl font-black text-gray-900 dark:text-white leading-none mt-1">
              {formatMoney(summary.avg_lifetime_value)}
            </span>
          </div>

          {/* Repeat Customer Rate Badge */}
          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
              {L.repeatRate}
            </span>
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] px-2 py-0.5 font-bold rounded-full bg-blue-50 border border-blue-200 text-blue-700 dark:bg-blue-950/20 dark:border-blue-900/30 dark:text-blue-400 leading-none">
              <Award className="h-3 w-3" />
              {summary.repeat_customer_pct}%
            </span>
          </div>
        </div>

        {/* Median LTV Reality Check (Average vs Median gap display) */}
        <div className="flex items-center justify-between mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span>
            {L.medianLtv}<strong className="text-gray-900 dark:text-white">{formatMoney(summary.median_lifetime_value)}</strong>
          </span>
          <span>
            {L.topPercentLabel}: <strong className="text-slate-700 dark:text-slate-300">{formatMoney(summary.p90_lifetime_value)}</strong>
          </span>
        </div>
      </div>

      {/* ── Composed Chart: Whale Curve ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={spendData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="bucket"
              tick={{ fontSize: 9, fill: '#94a3b8', fontWeight: 'semibold' }}
              axisLine={false}
              tickLine={false}
            />
            {/* Left Axis: Customer Base Share */}
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 8, fill: '#cbd5e1' }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            {/* Right Axis: Revenue Contribution Share */}
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 8, fill: '#3b82f6' }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <Tooltip
              content={<WhaleTooltip />}
              cursor={{ fill: 'currentColor', opacity: 0.02 }}
            />
            {/* Gray Bars represent Customer count % in each bucket */}
            <Bar
              yAxisId="left"
              dataKey="pct"
              fill="#cbd5e1"
              radius={[2, 2, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            />
            {/* Blue Line represents cumulative Revenue % from each bucket */}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="revenue_pct"
              stroke="#3b82f6"
              strokeWidth={3}
              dot={{ r: 3, strokeWidth: 1.5, fill: '#fff' }}
              activeDot={{ r: 5, fill: '#3b82f6' }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Users className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewSpenders}</span>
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
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ml-auto animate-slide-in-right`}>
              <div dir="ltr" className="flex h-full flex-col overflow-hidden">
              
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a10" data={storeData} />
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
                
                {/* 1. Lifespan Tiers Summary Cards */}
                {tiers && (
                  <div className="flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.activeTiers}
                    </h3>
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                      {/* New */}
                      <div className="rounded-lg border border-gray-100 p-4 dark:border-white/5 bg-gray-50/20 dark:bg-slate-900/10">
                        <span className="text-[10px] font-bold uppercase text-blue-500 tracking-wider">{L.tierNew}</span>
                        <div className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                          {tiers.new.count.toLocaleString()}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 leading-snug">{tiers.new.criteria}</p>
                      </div>

                      {/* Active */}
                      <div className="rounded-lg border border-gray-100 p-4 dark:border-white/5 bg-gray-50/20 dark:bg-slate-900/10">
                        <span className="text-[10px] font-bold uppercase text-emerald-500 tracking-wider">{L.tierActive}</span>
                        <div className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                          {tiers.active.count.toLocaleString()}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 leading-snug">{tiers.active.criteria}</p>
                      </div>

                      {/* Veteran */}
                      <div className="rounded-lg border border-gray-100 p-4 dark:border-white/5 bg-gray-50/20 dark:bg-slate-900/10">
                        <span className="text-[10px] font-bold uppercase text-violet-500 tracking-wider">{L.tierVeteran}</span>
                        <div className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                          {tiers.veteran.count.toLocaleString()}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 leading-snug">{tiers.veteran.criteria}</p>
                      </div>

                      {/* Dormant */}
                      <div className="rounded-lg border border-gray-100 p-4 dark:border-white/5 bg-gray-50/20 dark:bg-slate-900/10">
                        <span className="text-[10px] font-bold uppercase text-rose-500 tracking-wider">{L.tierDormant}</span>
                        <div className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                          {tiers.dormant.count.toLocaleString()}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 leading-snug">{tiers.dormant.criteria}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Info banner on Whale concentration & One-Timer rate */}
                <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4 dark:border-blue-950/20 dark:bg-blue-950/5 text-xs text-slate-700 dark:text-slate-300 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-blue-500 shrink-0" />
                    <div>
                      <span className="font-bold text-gray-900 dark:text-white">{L.whalesAlert}</span>
                      <p className="text-[11px] text-slate-500 mt-0.5">Top 1.3% of users drive 56.8% of net sales.</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 font-semibold uppercase">{L.oneTimerRescue}</span>
                    <div className="text-lg font-black text-blue-600 dark:text-blue-400 mt-0.5">{summary.one_timer_pct}%</div>
                  </div>
                </div>

                {/* 2. Top Spenders CRM Data Table */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.topSpendersTable}
                  </h3>
                  
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="sticky top-0 bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">#</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.colCustomer}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colLtv}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colOrders}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colAOV}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colLifespan}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colRecency}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-medium">
                        {topSpenders.slice(0, 5).map((c, index) => (
                          <tr key={c.customer_id} className="hover:bg-blue-50/10 dark:hover:bg-white/5">
                            <td className="px-2.5 py-1.5 text-slate-400 tabular-nums">{index + 1}</td>
                            <td className="px-2.5 py-1.5">
                              <div className="font-bold text-gray-900 dark:text-white">
                                {c.name && c.name !== c.customer_id ? c.name : c.customer_id}
                              </div>
                              {c.name && c.name !== c.customer_id && (
                                <div className="text-[10px] text-slate-400 font-mono mt-0.5">{c.customer_id}</div>
                              )}
                            </td>
                            <td className="px-2.5 py-1.5 text-end font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
                              {formatMoney(c.lifetime_value)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                              {c.order_count}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                              {formatMoney(c.aov)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                              {c.days_active || c.lifespan_days ? `${c.days_active || c.lifespan_days} ${L.daysLabel}` : '1 ' + L.daysLabel}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums">
                              {c.recency_days !== undefined ? (
                                <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  c.recency_days <= 90 
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400' 
                                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400'
                                }`}>
                                  {c.recency_days} {L.daysLabel}
                                </span>
                              ) : 'N/A'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={topSpenders.length} limit={5} />
                    </table>
                  </div>
                </div>

                {/* ── AI Insights ── */}
                <div className="mt-8 rounded-xl border border-gray-100 bg-gray-50/40 p-4 dark:border-white/5 dark:bg-white/[0.02]">
                  <DrawerInsights insights={storeData.insights} data={storeData} />
                              
              
              
              
              </div>
              </div>
              </div>
              </div>
              </div>
          ,document.body
        )
      }
    </div>
  );
}

export default A10CustomerLifetimeValue;
