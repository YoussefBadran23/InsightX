'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A26 · Sentiment × LTV — wired to A26_sentiment_ltv live output.
// Module shape: { summary{n_customers,n_comments_total,pearson_correlation,
//                         interpretation,lift_pos_vs_neg_pct,
//                         avg_ltv_positive,avg_ltv_negative},
//                 by_sentiment[{sentiment,customers,pct,avg_ltv,median_ltv,
//                               total_revenue,avg_orders}],
//                 happy_high_value[]/angry_high_value[]
//                   {customer_id,avg_sentiment,n_comments,lifetime_value,
//                    n_orders}, warning }
// Sentiment scores are -1..1 (not 0..100). repeat/return rate are NOT emitted
// → the cohort table shows the emitted avg-orders and median-LTV instead.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer,
  ComposedChart,
  Scatter,
  Line,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  CartesianGrid,
  Cell
} from 'recharts';
import { HeartPulse, X, ArrowUpRight, TrendingUp, Sparkles } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth, moneyAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { money, num, pct, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerCsvButton } from './DrawerCsvButton';

const TIER_COLORS: Record<string, string> = {
  positive: '#10b981', // emerald
  neutral: '#fbbf24',  // amber
  negative: '#ef4444', // red
};
const getTierColor = (tier: string) => TIER_COLORS[tier.toLowerCase()] || '#3b82f6';

interface ScatterPoint {
  customer_id: string;
  sentiment_score: number;
  ltv: number;
  trendLtv?: number;
}

interface TierItem {
  tier: string;
  key: string;
  customers: number;
  customers_pct: number | null;
  avg_ltv: number | null;
  median_ltv: number | null;
  avg_orders: number | null;
}

interface A26VM {
  avgLtvHappy: number | null;
  avgLtvUnhappy: number | null;
  ltvMultiplier: number | null;
  correlationR: number | null;
  interpretation: string | null;
  scatter: ScatterPoint[];
  tiers: TierItem[];
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): A26VM | null {
  const buckets: any[] = Array.isArray(raw?.by_sentiment) ? raw.by_sentiment : [];
  if (buckets.length === 0) return null;
  const summary = raw.summary ?? {};

  const pos = asNum(summary.avg_ltv_positive);
  const neg = asNum(summary.avg_ltv_negative);

  const points: any[] = [
    ...(Array.isArray(raw.happy_high_value) ? raw.happy_high_value : []),
    ...(Array.isArray(raw.angry_high_value) ? raw.angry_high_value : []),
  ];

  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  return {
    avgLtvHappy: pos,
    avgLtvUnhappy: neg,
    ltvMultiplier: pos !== null && neg !== null && neg > 0 ? Math.round((pos / neg) * 100) / 100 : null,
    correlationR: asNum(summary.pearson_correlation),
    interpretation: summary.interpretation ? String(summary.interpretation) : null,
    scatter: points.map((p) => ({
      customer_id: String(p.customer_id),
      sentiment_score: asNum(p.avg_sentiment) ?? 0,
      ltv: asNum(p.lifetime_value) ?? 0,
    })),
    tiers: buckets.map((b) => ({
      tier: cap(String(b.sentiment)),
      key: String(b.sentiment),
      customers: asNum(b.customers) ?? 0,
      customers_pct: asNum(b.pct),
      avg_ltv: asNum(b.avg_ltv),
      median_ltv: asNum(b.median_ltv),
      avg_orders: asNum(b.avg_orders),
    })),
  };
}

export function A26SentimentLtv() {
  const raw = useAnalyticsStore((s) => s.modules['a26']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Linear-regression trendline over the high-value scatter points.
  const composedData = useMemo(() => {
    const pts = vm?.scatter ?? [];
    const n = pts.length;
    if (n === 0) return [];

    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    pts.forEach(p => {
      sumX += p.sentiment_score;
      sumY += p.ltv;
      sumXY += p.sentiment_score * p.ltv;
      sumX2 += p.sentiment_score * p.sentiment_score;
    });

    const denominator = n * sumX2 - sumX * sumX;
    if (denominator === 0) return [...pts].sort((a, b) => a.sentiment_score - b.sentiment_score);

    const slope = (n * sumXY - sumX * sumY) / denominator;
    const intercept = (sumY - slope * sumX) / n;

    return pts.map(p => ({
      ...p,
      trendLtv: slope * p.sentiment_score + intercept
    })).sort((a, b) => a.sentiment_score - b.sentiment_score);
  }, [vm]);

  const L = ar
    ? {
        ltvMultiplier: 'مضاعف القيمة (سعيد/غير سعيد)',
        happyVsUnhappy: 'متوسط LTV (سعيد مقابل غير سعيد)',
        viewMatrix: 'عرض مصفوفة الرضا',
        drawerTitle: 'تحليل الرضا مقابل القيمة العمرية',
        matrixChartTitle: 'الفوارق في القيمة العمرية للعملاء حسب فئة الرضا',
        cohortBreakdown: 'تفصيل فئات الرضا',
        sentimentScore: 'مؤشر الرضا',
        ltv: 'القيمة العمرية (LTV)',
        customers: 'العملاء',
        avgOrders: 'متوسط الطلبات',
        medianLtv: 'وسيط LTV',
        cohort: 'الفئة',
      }
    : {
        ltvMultiplier: 'LTV Multiplier',
        happyVsUnhappy: 'Happy vs Unhappy LTV',
        viewMatrix: 'View Satisfaction Matrix',
        drawerTitle: 'Satisfaction vs. Lifetime Value',
        matrixChartTitle: 'LTV Variance by Customer Satisfaction Cohort',
        cohortBreakdown: 'Satisfaction Cohort Breakdown',
        sentimentScore: 'Sentiment Score',
        ltv: 'Lifetime Value (LTV)',
        customers: 'Customers',
        avgOrders: 'Avg Orders',
        medianLtv: 'Median LTV',
        cohort: 'Cohort',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">

      {/* ── Summary section showing LTV Multiplier vs LTV happy/unhappy ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.ltvMultiplier}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-emerald-600 dark:text-emerald-500 leading-none">
              {vm.ltvMultiplier !== null ? `${vm.ltvMultiplier}x` : '—'}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.happyVsUnhappy}
          </span>
          <span className="text-xs font-extrabold mt-1 flex gap-1.5">
            <span className="text-emerald-600 dark:text-emerald-400">{money(vm.avgLtvHappy)}</span>
            <span className="text-slate-300 dark:text-slate-600 font-medium text-[10px] self-center">vs</span>
            <span className="text-red-500 dark:text-red-400">{money(vm.avgLtvUnhappy)}</span>
          </span>
        </div>
      </div>

      {/* ── Scatter Chart with Trendline ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={composedData}
            margin={{ top: 10, right: 10, bottom: 0, left: 0 }}
          >
            <XAxis
              dataKey="sentiment_score"
              type="number"
              domain={[-1, 1]}
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              dataKey="ltv"
              type="number"
              tickFormatter={(v) => formatMoney(v, true)}
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              width={moneyAxisWidth((composedData ?? []).map((d: any) => d?.ltv))}
            />
            <RechartsTooltip
              cursor={{ strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                // Find the scatter payload which has the customer_id
                const p = payload.find(x => x.dataKey === 'ltv')?.payload || payload[0].payload;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-1">Customer {p.customer_id}</div>
                    <div className="flex justify-between gap-4 text-slate-600 dark:text-slate-300">
                      <span>{L.sentimentScore}:</span>
                      <span className="font-semibold text-gray-900 dark:text-white">{p.sentiment_score}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-slate-600 dark:text-slate-300">
                      <span>{L.ltv}:</span>
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatMoney(p.ltv)}</span>
                    </div>
                  </div>
                );
              }}
            />
            <Line
              dataKey="trendLtv"
              type="linear"
              dot={false}
              stroke="#94a3b8"
              strokeDasharray="4 4"
              strokeWidth={2}
              isAnimationActive={false}
              activeDot={false}
            />
            <Scatter
              dataKey="ltv"
              fill="#10b981"
              shape="circle"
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
        <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
        <span>{L.viewMatrix}</span>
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
                  <HeartPulse className="h-5 w-5 text-emerald-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a26" data={raw} />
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

                {/* Correlation Alert */}
                <div className="rounded-lg p-4 text-xs font-semibold flex items-start gap-2.5 border text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/30">
                  <Sparkles className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <span>Correlation R = {vm.correlationR ?? '—'}</span>
                    {vm.interpretation && (
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        {vm.interpretation}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-5 gap-3">

                  {/* Left: Tiers Chart (span 3) */}
                  <div className="lg:col-span-3 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.matrixChartTitle}
                    </h3>
                    <div className="rounded-lg border border-gray-100 dark:border-white/5 p-4 bg-gray-50/50 dark:bg-slate-800/10 h-[clamp(140px,30vh,320px)]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={vm.tiers} layout="vertical" margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="currentColor" className="text-gray-200 dark:text-white/10" />
                          <XAxis type="number" tickFormatter={(v) => formatMoney(v, true)} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                          <YAxis type="category" dataKey="tier" tick={{ fontSize: 11, fill: '#94a3b8', fontWeight: 600 }} axisLine={false} tickLine={false} width={yAxisWidth((vm.tiers ?? []).map((r: any) => r?.tier))} />
                          <RechartsTooltip
                            cursor={{ fill: 'currentColor', opacity: 0.04 }}
                            content={({ active, payload }) => {
                              if (!active || !payload?.length) return null;
                              const p = payload[0].payload as TierItem;
                              return (
                                <div className="rounded-lg border border-gray-200 bg-white/95 px-2.5 py-1.5 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                                  <div className="font-bold text-gray-900 dark:text-white mb-2 flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getTierColor(p.key) }} />
                                    {p.tier}
                                  </div>
                                  <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                                    <span className="text-slate-500">{L.ltv}:</span>
                                    <span className="text-end font-semibold text-emerald-600 dark:text-emerald-400">{money(p.avg_ltv)}</span>
                                    <span className="text-slate-500">{L.customers}:</span>
                                    <span className="text-end font-medium text-slate-700 dark:text-slate-300">{num(p.customers)}</span>
                                    <span className="text-slate-500">{L.avgOrders}:</span>
                                    <span className="text-end font-medium text-slate-700 dark:text-slate-300">{num(p.avg_orders, 1)}</span>
                                    <span className="text-slate-500">{L.medianLtv}:</span>
                                    <span className="text-end font-medium text-slate-700 dark:text-slate-300">{money(p.median_ltv)}</span>
                                  </div>
                                </div>
                              );
                            }}
                          />
                          <Bar dataKey="avg_ltv" radius={[0, 4, 4, 0]} barSize={24} isAnimationActive={false}>
                            {vm.tiers.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={getTierColor(entry.key)} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Right: Matrix Table (span 2) */}
                  <div className="lg:col-span-2 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.cohortBreakdown}
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start">{L.cohort}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.customers}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.ltv}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.medianLtv}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.avgOrders}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(vm.tiers).map((t, i) => (
                            <tr key={i} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium">
                              <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: getTierColor(t.key) }} />
                                {t.tier}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{num(t.customers)} ({pct(t.customers_pct, 0)})</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-gray-900 dark:text-white font-semibold">{money(t.avg_ltv, true)}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{money(t.median_ltv, true)}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{num(t.avg_orders, 1)}</td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={vm.tiers.length} />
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
        )
      }
    </div>
  );
}

export default A26SentimentLtv;
