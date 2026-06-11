'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A13 · Growth Rates — "Are we growing month over month?"
//
// Features:
//   1. Composed Chart representing Monthly Revenue vs. Underlying Rolling Trend.
//      - X-axis maps period (YYYY-MM).
//      - Left Y-axis & Bar represent raw monthly revenue (soft primary blue #3b82f6 with opacity 0.4).
//      - Left Y-axis & Line represent 3-month rolling average (emerald green #10b981, strokeWidth 3).
//      - Dotted line extending from the last actual month into 3 future periods based on CMGR.
//
//   2. Insight summary metrics:
//      - Compound Monthly Growth Rate (CMGR) as the hero metric with a trend badge.
//      - Year-over-Year (YoY) revenue comparison and growth rate.
//
//   3. Portal Drawer:
//      - Toggles between Monthly Ledger and Quarterly Ledger.
//      - Spreadsheet-like table listing Period, Revenue, Orders, AOV, MoM %, and YoY %.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { TrendingUp, X, ArrowUpRight, Calendar, Calculator, Sparkles, TrendingDown, DollarSign, Download, ShieldCheck } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
export function A13GrowthRates() {
  const storeData = useAnalyticsStore((s) => s.modules['a13']) || {};
  const data = storeData;
  const drilldown = storeData;

interface MonthlyRecord {
  period: string;
  revenue: number;
  orders: number;
  aov: number;
  rolling_3mo_revenue: number;
  mom_pct: number | null;
  yoy_pct: number | null;
}

interface QuarterlyRecord {
  period: string;
  revenue: number;
  orders: number;
  aov: number;
  qoq_pct: number | null;
}


// Increment YYYY-MM period by one month
function nextPeriod(p: string): string {
  const [y, m] = p.split('-').map(Number);
  const nm = m === 12 ? 1 : m + 1;
  const ny = m === 12 ? y + 1 : y;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'monthly' | 'quarterly'>('monthly');

  const summary = data.summary;
  const monthly = (data.monthly ?? []) as MonthlyRecord[];
  const quarterly = (data.quarterly ?? []) as QuarterlyRecord[];
  const yoySummary = data.yoy_summary;
  const currency = data.currency || 'USD';

  // 1. Prepare forecast projection data points
  const chartData: any[] = [];
  if (monthly.length > 0) {
    // Add existing months
    monthly.forEach((m, idx) => {
      chartData.push({
        ...m,
        projected_revenue: idx === monthly.length - 1 ? m.revenue : null,
      });
    });

    // Project 3 future months using CMGR
    const lastMonth = monthly[monthly.length - 1];
    const cmgr = summary.cmgr_pct / 100;
    let tempRev = lastMonth.revenue;
    let currentP = lastMonth.period;

    for (let i = 1; i <= 3; i++) {
      tempRev = tempRev * (1 + cmgr);
      currentP = nextPeriod(currentP);
      chartData.push({
        period: currentP,
        isForecast: true,
        projected_revenue: tempRev,
      });
    }
  }

  // Custom Tooltip for Composed Chart
  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: any[] }) => {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload;
    const isForecast = p.isForecast;

    return (
      <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
        <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white mb-1.5">
          <Calendar className="h-3.5 w-3.5 text-slate-400" />
          <span>{p.period}</span>
          {isForecast && (
            <span className="rounded bg-blue-100 dark:bg-blue-900/40 px-1 py-0.2 text-[9px] font-semibold text-blue-600 dark:text-blue-400">
              {ar ? 'متوقع' : 'Forecast'}
            </span>
          )}
        </div>
        <div className="space-y-1 text-slate-600 dark:text-slate-300">
          {!isForecast ? (
            <>
              <div className="flex justify-between gap-6 font-semibold">
                <span>{ar ? 'الإيرادات:' : 'Revenue:'}</span>
                <span className="text-gray-950 dark:text-white">{formatMoney(p.revenue)}</span>
              </div>
              {p.rolling_3mo_revenue && (
                <div className="flex justify-between gap-6 text-[10px] text-emerald-600 dark:text-emerald-400">
                  <span>{ar ? 'متوسط 3 أشهر:' : '3mo Trend:'}</span>
                  <span>{formatMoney(p.rolling_3mo_revenue)}</span>
                </div>
              )}
              {p.mom_pct !== null && (
                <div className={`flex justify-between gap-6 text-[10px] font-bold ${p.mom_pct >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                  <span>{ar ? 'النمو الشهري (MoM):' : 'MoM Growth:'}</span>
                  <span>{p.mom_pct >= 0 ? `+${p.mom_pct}` : p.mom_pct}%</span>
                </div>
              )}
            </>
          ) : (
            <div className="flex justify-between gap-6 font-bold text-blue-600 dark:text-blue-400">
              <span>{ar ? 'الإيرادات المتوقعة:' : 'Projected Revenue:'}</span>
              <span>{formatMoney(p.projected_revenue)}</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Translations
  const L = ar
    ? {
        exportCSV: 'تصدير CSV',
        cmgrLabel: 'معدل النمو الشهري المركب',
        yoyLabel: 'النمو السنوي المقارن',
        viewLedger: 'عرض سجل النمو المالي',
        drawerTitle: 'سجل الأداء المالي ومعدلات النمو',
        monthlyTab: 'السجل الشهري',
        quarterlyTab: 'السجل الربع سنوي',
        colPeriod: 'الفترة',
        colRevenue: 'الإيرادات',
        colOrders: 'الطلبات',
        colAov: 'متوسط الطلب (AOV)',
        colGrowth: 'النمو الشهري (MoM)',
        colQoqGrowth: 'النمو الربع سنوي (QoQ)',
        colYoYGrowth: 'النمو السنوي (YoY)',
        forecastPitch: 'تنبؤ افتراضي: يوضح الخط المتقطع الإيرادات المتوقعة للأشهر الـ 3 القادمة بناءً على معدل النمو الحالي.',
        trendGrowing: 'في نمو مستمر',
        trendStable: 'مستقر',
        trendShrinking: 'متراجع',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightGrowth: 'وتيرة النمو',
        insightYoY: 'المقارنة السنوية',
        insightQuarterly: 'الزخم الربع سنوي',
      }
    : {
        exportCSV: 'Export CSV',
        cmgrLabel: 'Compound Monthly Growth Rate (CMGR)',
        yoyLabel: 'Year-over-Year Growth',
        viewLedger: 'View Growth Ledger',
        drawerTitle: 'Financial Ledger & Growth Metrics',
        monthlyTab: 'Monthly Ledger',
        quarterlyTab: 'Quarterly Ledger',
        colPeriod: 'Period',
        colRevenue: 'Revenue',
        colOrders: 'Orders',
        colAov: 'Average Order Value (AOV)',
        colGrowth: 'MoM Growth',
        colQoqGrowth: 'QoQ Growth',
        colYoYGrowth: 'YoY Growth',
        forecastPitch: 'Projection: The dotted line models where revenue will be in 3 months if the current CMGR continues.',
        trendGrowing: 'Growing',
        trendStable: 'Stable',
        trendShrinking: 'Shrinking',
        aiInsightsTitle: 'AI Insights',
        insightGrowth: 'Growth Pace',
        insightYoY: 'Annual Comparison',
        insightQuarterly: 'Quarterly Momentum',
      };

  const trendText = summary.trend_label === 'growing' ? L.trendGrowing : summary.trend_label === 'shrinking' ? L.trendShrinking : L.trendStable;

  const handleExportCsv = () => {
    let csvContent = '';

    // Monthly Data
    if (monthly?.length) {
      csvContent += 'Monthly Growth Ledger\n';
      csvContent += ['Period', 'Revenue', 'Orders', 'AOV', 'MoM Growth %', 'YoY Growth %'].join(',') + '\n';
      monthly.forEach(r => {
        csvContent += [
          r.period,
          r.revenue,
          r.orders,
          r.aov,
          r.mom_pct || '',
          r.yoy_pct || ''
        ].join(',') + '\n';
      });
      csvContent += '\n';
    }

    // Quarterly Data
    if (quarterly?.length) {
      csvContent += 'Quarterly Growth Ledger\n';
      csvContent += ['Period', 'Revenue', 'Orders', 'AOV', 'QoQ Growth %'].join(',') + '\n';
      quarterly.forEach(r => {
        csvContent += [
          r.period,
          r.revenue,
          r.orders,
          r.aov,
          r.qoq_pct || ''
        ].join(',') + '\n';
      });
    }

    if (!csvContent) return;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `growth_rates_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Headline Summary Section ── */}
      <div className="flex shrink-0 flex-col mb-1.5">
        <div className="flex items-start justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
              {L.cmgrLabel}
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-2xl font-black text-gray-900 dark:text-white leading-none">
                {summary.cmgr_pct >= 0 ? '+' : ''}{summary.cmgr_pct}%
              </span>
              <span className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                summary.cmgr_pct >= 1.0 
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400'
                  : summary.cmgr_pct < -1.0
                  ? 'bg-red-100 text-red-700 dark:bg-red-950/30 dark:text-red-400'
                  : 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-400'
              }`}>
                {summary.cmgr_pct >= 1.0 ? <TrendingUp className="h-3 w-3" /> : summary.cmgr_pct < -1.0 ? <TrendingDown className="h-3 w-3" /> : null}
                <span>{trendText}</span>
              </span>
            </div>
          </div>

          {yoySummary && (
            <div className="flex flex-col items-end">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
                {L.yoyLabel}
              </span>
              <span className="text-sm font-extrabold text-blue-600 dark:text-blue-400 mt-1.5">
                {yoySummary.yoy_pct >= 0 ? '+' : ''}{yoySummary.yoy_pct}%
              </span>
            </div>
          )}
        </div>

        {/* Sub-summary descriptive stats */}
        <div className="text-[10px] text-slate-400 mt-1 font-semibold flex items-center justify-between">
          <span>{ar ? 'مجموع الإيرادات:' : 'Total Sales:'} <strong className="text-slate-600 dark:text-slate-300">{formatMoney(summary.total_revenue, true)}</strong></span>
          <span>{ar ? 'النمو الكلي:' : 'Simple Growth:'} <strong className="text-slate-600 dark:text-slate-300">+{summary.total_growth_pct}%</strong></span>
        </div>
      </div>

      {/* ── Composed Chart Area ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: -5, left: -25, bottom: 0 }}>
            <XAxis
              dataKey="period"
              tick={{ fontSize: 9, fill: '#94a3b8', fontWeight: 'semibold' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(v) => formatMoney(v, true)}
              tick={{ fontSize: 8, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              width={35}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'currentColor', opacity: 0.02 }} />
            
            {/* Raw revenue bars (soft blue) */}
            <Bar
              dataKey="revenue"
              fill="#3b82f6"
              opacity={0.35}
              radius={[2, 2, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            />
            
            {/* 3-month rolling trendline (thick emerald green) */}
            <Line
              type="monotone"
              dataKey="rolling_3mo_revenue"
              stroke="#10b981"
              strokeWidth={3}
              dot={{ r: 2, strokeWidth: 1, fill: '#fff' }}
              activeDot={{ r: 4, fill: '#10b981' }}
              isAnimationActive={false}
            />

            {/* Dotted projection trendline (dashed blue) */}
            <Line
              type="monotone"
              dataKey="projected_revenue"
              stroke="#3b82f6"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={{ r: 3, strokeWidth: 1.5, fill: '#3b82f6' }}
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
        <TrendingUp className="h-3.5 w-3.5 text-blue-500" />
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
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${ar ? 'mr-auto animate-slide-in-left' : 'ml-auto animate-slide-in-right'}`}>
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportCsv}
                    className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{L.exportCSV}</span>
                  </button>
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Tabs navigation */}
              <div className="flex border-b border-gray-100 px-6 dark:border-white/5">
                <button
                  onClick={() => setActiveTab('monthly')}
                  className={`border-b-2 px-4 py-3 text-sm font-bold transition-all ${
                    activeTab === 'monthly'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  {L.monthlyTab}
                </button>
                <button
                  onClick={() => setActiveTab('quarterly')}
                  className={`border-b-2 px-4 py-3 text-sm font-bold transition-all ${
                    activeTab === 'quarterly'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                  }`}
                >
                  {L.quarterlyTab}
                </button>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* Forecast explanation pitch */}
                <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4 dark:border-blue-950/20 dark:bg-blue-950/5 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                  <Sparkles className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-gray-900 dark:text-white">
                      {ar ? 'توقعات النمو والتخطيط المالي' : 'Growth Forecasting & Financial Planning'}
                    </span>
                    <p className="text-[11px] text-slate-500 mt-1">{L.forecastPitch}</p>
                  </div>
                </div>

                {/* Spreadsheet ledger table */}
                <div className="overflow-x-auto rounded-lg border border-gray-100 dark:border-white/5">
                  {activeTab === 'monthly' ? (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-4 py-2.5 text-start font-bold">{L.colPeriod}</th>
                          <th className="px-4 py-2.5 text-end font-bold">{L.colRevenue}</th>
                          <th className="px-4 py-2.5 text-end font-bold">{L.colOrders}</th>
                          <th className="px-4 py-2.5 text-end font-bold">{L.colAov}</th>
                          <th className="px-4 py-2.5 text-end font-bold">{L.colGrowth}</th>
                          <th className="px-4 py-2.5 text-end font-bold">{L.colYoYGrowth}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-medium">
                        {monthly.map((r) => (
                          <tr key={r.period} className="hover:bg-blue-50/10 dark:hover:bg-white/5">
                            <td className="px-4 py-3 text-gray-900 dark:text-white font-bold">{r.period}</td>
                            <td className="px-4 py-3 text-end tabular-nums text-slate-700 dark:text-slate-300 font-bold">{formatMoney(r.revenue)}</td>
                            <td className="px-4 py-3 text-end tabular-nums text-slate-600 dark:text-slate-400">{r.orders.toLocaleString()}</td>
                            <td className="px-4 py-3 text-end tabular-nums text-slate-600 dark:text-slate-400">{formatMoney(r.aov)}</td>
                            <td className={`px-4 py-3 text-end font-extrabold tabular-nums ${
                              r.mom_pct === null ? 'text-slate-400' : r.mom_pct >= 0 ? 'text-emerald-500' : 'text-red-500'
                            }`}>
                              {r.mom_pct !== null ? `${r.mom_pct >= 0 ? '+' : ''}${r.mom_pct}%` : '—'}
                            </td>
                            <td className={`px-4 py-3 text-end font-extrabold tabular-nums ${
                              r.yoy_pct === null ? 'text-slate-400' : r.yoy_pct >= 0 ? 'text-blue-500' : 'text-red-400'
                            }`}>
                              {r.yoy_pct !== null ? `${r.yoy_pct >= 0 ? '+' : ''}${r.yoy_pct}%` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-4 py-2.5 text-start font-bold">{L.colPeriod}</th>
                          <th className="px-4 py-2.5 text-end font-bold">{L.colRevenue}</th>
                          <th className="px-4 py-2.5 text-end font-bold">{L.colOrders}</th>
                          <th className="px-4 py-2.5 text-end font-bold">{L.colAov}</th>
                          <th className="px-4 py-2.5 text-end font-bold">{L.colQoqGrowth}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-medium">
                        {quarterly.map((r) => (
                          <tr key={r.period} className="hover:bg-blue-50/10 dark:hover:bg-white/5">
                            <td className="px-4 py-3 text-gray-900 dark:text-white font-bold">{r.period}</td>
                            <td className="px-4 py-3 text-end tabular-nums text-slate-700 dark:text-slate-300 font-bold">{formatMoney(r.revenue)}</td>
                            <td className="px-4 py-3 text-end tabular-nums text-slate-600 dark:text-slate-400">{r.orders.toLocaleString()}</td>
                            <td className="px-4 py-3 text-end tabular-nums text-slate-600 dark:text-slate-400">{formatMoney(r.aov)}</td>
                            <td className={`px-4 py-3 text-end font-extrabold tabular-nums ${
                              r.qoq_pct === null ? 'text-slate-400' : r.qoq_pct >= 0 ? 'text-emerald-500' : 'text-red-500'
                            }`}>
                              {r.qoq_pct !== null ? `${r.qoq_pct >= 0 ? '+' : ''}${r.qoq_pct}%` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* ── AI Insights ── */}
                <div className="mt-8 rounded-xl border border-gray-100 bg-gray-50/40 p-4 dark:border-white/5 dark:bg-white/[0.02]">
                  <DrawerInsights insights={storeData.insights} data={storeData} />
                </div>

              </div>

            </div>
          </div>,
          document.body
        )
      }
    </div>
  );
}

export default A13GrowthRates;
