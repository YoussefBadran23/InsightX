'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A14 · Acquisition Channel — "Which channel is best?"
//
// Features:
//   1. Horizontal Bar Leaderboard — vertical BarChart mapping by_channel array.
//      Displays acquisition channel names, sorted by revenue contribution.
//      Custom tooltips showing customers, revenue, AOV, and LTV.
//
//   2. Insight summary metrics showing:
//      - Top Channel by Revenue (e.g. "Organic Search: 25.7%")
//      - Highest Quality Channel by LTV (e.g. "Referral: $1,394 LTV")
//
//   3. Portal Drawer: Clicking "View Channel ROI" slides out a full drawer:
//      - Left side (Grid 2/5): Complete matrix table of channels (Revenue, Customers, AOV, LTV).
//      - Right side (Grid 3/5): Stacked AreaChart mapping monthly new-customer acquisition trends
//        (Pivots long-format acquisition data to wide-format dynamically).
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area } from 'recharts';
import { Compass, X, ArrowUpRight, Award, ShieldAlert, Sparkles, TrendingUp, Download, ShieldCheck } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
export function A14AcquisitionChannel() {
  const storeData = useAnalyticsStore((s) => s.modules['a14']) || {};
  const data = storeData;
  const drilldown = storeData;

const CHANNEL_COLORS: Record<string, string> = {
  'Organic Search': '#3b82f6',  // primary blue
  'Instagram Ads': '#ec4899',   // pink
  'Google Ads': '#ef4444',      // red
  'Referral': '#10b981',        // emerald
  'Email': '#8b5cf6',           // violet
  'TikTok Ads': '#06b6d4',      // cyan
  'Direct': '#f59e0b',          // amber
  'Affiliate': '#6366f1',       // indigo
};

const getChannelColor = (chan: string) => CHANNEL_COLORS[chan] || '#64748b';

interface ChannelItem {
  channel: string;
  rank: number;
  customers: number;
  orders: number;
  revenue: number;
  aov: number;
  avg_ltv: number;
  rev_share_pct: number;
  cust_share_pct: number;
}

interface MonthlyAcquisitionItem {
  period: string;
  channel: string;
  new_customers: number;
}


// Custom Tooltip for Leaderboard Chart
function ChannelTooltip({ active, payload, currency }: { active?: boolean; payload?: any[]; currency: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as ChannelItem;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white mb-1.5">
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: getChannelColor(p.channel) }} />
        {p.channel} (Rank #{p.rank})
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-4">
          <span>Revenue:</span>
          <span className="font-semibold text-slate-900 dark:text-white">{formatMoney(p.revenue)} ({p.rev_share_pct}%)</span>
        </div>
        <div className="flex justify-between gap-4 font-semibold text-blue-600 dark:text-blue-400">
          <span>Per-Cust LTV:</span>
          <span>{formatMoney(p.avg_ltv)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Customers:</span>
          <span className="font-semibold text-slate-700 dark:text-slate-200">{p.customers.toLocaleString()} ({p.cust_share_pct}%)</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Avg Order Size (AOV):</span>
          <span className="font-semibold text-slate-700 dark:text-slate-200">{formatMoney(p.aov)}</span>
        </div>
        <div className="flex justify-between gap-4 text-xs text-slate-500">
          <span>Total Orders:</span>
          <span>{p.orders.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const summary = data.summary;
  const byChannel = (data.by_channel ?? []) as ChannelItem[];
  const monthlyAcquisition = (data.monthly_acquisition ?? []) as MonthlyAcquisitionItem[];
  const currency = data.currency || 'USD';

  // Translations
  const L = ar
    ? {
        exportCSV: 'تصدير CSV',
        topVolume: 'القناة الأكثر مبيعاً (الحجم)',
        highestLtv: 'أعلى جودة عملاء (LTV)',
        viewRoi: 'عرض عائد القنوات بالتفصيل',
        drawerTitle: 'تحليل قنوات التسويق وعائد الاستحواذ',
        matrixTable: 'مصفوفة مقارنة القنوات والعائد الاستثماري',
        trendChart: 'معدل الاستحواذ الشهري للعملاء الجدد حسب القناة',
        channel: 'قناة الاستحواذ',
        revenue: 'الإيرادات',
        customers: 'العملاء',
        aov: 'متوسط الطلب',
        ltv: 'القيمة العمرية (LTV)',
        concentrationLabel: 'تركيز الاستحواذ القنوي (HHI): ',
        concentrationRiskHigh: 'اعتمادية مرتفعة (مخاطر عالية!)',
        concentrationRiskLow: 'تنوع تسويقي ممتاز (مخاطر منخفضة)',
        concentrationRiskMed: 'تنوع معتدل',
        close: 'إغلاق',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightBestChannel: 'القناة الأفضل أداءً',
        insightDiversity: 'تنوع القنوات',
        insightLTV: 'قيمة العميل (LTV)',
      }
    : {
        exportCSV: 'Export CSV',
        topVolume: 'Top Channel (Revenue)',
        highestLtv: 'Highest Quality (Avg LTV)',
        viewRoi: 'View Channel ROI',
        drawerTitle: 'Acquisition Channel & ROI Matrix',
        matrixTable: 'Acquisition Channels ROI Matrix',
        trendChart: 'Monthly Customer Acquisition Split (Stacked)',
        channel: 'Channel',
        revenue: 'Revenue',
        customers: 'Customers',
        aov: 'Avg Order (AOV)',
        ltv: 'Avg LTV',
        concentrationLabel: 'Acquisition HHI Concentration: ',
        concentrationRiskHigh: 'Highly Concentrated (High Risk!)',
        concentrationRiskLow: 'Well Diversified (Low Risk)',
        concentrationRiskMed: 'Moderate Concentration',
        close: 'Close',
        aiInsightsTitle: 'AI Insights',
        insightBestChannel: 'Top Performing Channel',
        insightDiversity: 'Channel Diversity',
        insightLTV: 'Customer Lifetime Value (LTV)',
      };

  // Resolve HHI Concentration Risk Status
  const hhi = summary.channel_concentration ?? 0;
  let hhiRiskText = L.concentrationRiskLow;
  let hhiClass = 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20';
  if (hhi > 0.30) {
    hhiRiskText = L.concentrationRiskHigh;
    hhiClass = 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/20 border-red-100 dark:border-red-900/30';
  } else if (hhi > 0.18) {
    hhiRiskText = L.concentrationRiskMed;
    hhiClass = 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20';
  }

  // Pivot monthly acquisition: long to wide
  const pivotAcquisitionData = () => {
    const map: Record<string, Record<string, any>> = {};
    monthlyAcquisition.forEach((item) => {
      if (!map[item.period]) {
        map[item.period] = { period: item.period };
      }
      map[item.period][item.channel] = item.new_customers;
    });
    return Object.values(map).sort((a, b) => a.period.localeCompare(b.period));
  };

  const trendWideSeries = pivotAcquisitionData();
  const channelsInTrend = Array.from(new Set(monthlyAcquisition.map((t) => t.channel)));

  const handleExportCsv = () => {
    let csvContent = '';

    // Matrix
    if (byChannel?.length) {
      csvContent += 'Channel ROI Matrix\n';
      csvContent += ['Channel', 'Rank', 'Customers', 'Orders', 'Revenue', 'AOV', 'Avg LTV', 'Revenue Share %', 'Customer Share %'].join(',') + '\n';
      byChannel.forEach(r => {
        csvContent += [
          r.channel, r.rank, r.customers, r.orders, r.revenue, r.aov, r.avg_ltv, r.rev_share_pct, r.cust_share_pct
        ].join(',') + '\n';
      });
      csvContent += '\n';
    }

    if (!csvContent) return;
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `acquisition_channels_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Summary section showing Revenue vs Quality LTV contrast ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.topVolume}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {summary.best_channel_revenue?.name || 'N/A'}
            </span>
            <span className="text-xs font-semibold text-blue-500">
              {summary.best_channel_revenue?.share_pct}%
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.highestLtv}
          </span>
          <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 flex gap-1">
            <span>{summary.best_channel_ltv?.name}:</span>
            <strong className="text-gray-900 dark:text-white">{formatMoney(summary.best_channel_ltv?.avg_ltv || 0)}</strong>
          </span>
        </div>
      </div>

      {/* ── Horizontal Bar Chart (Channel revenue leaderboard) ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={byChannel}
            layout="vertical"
            margin={{ top: 10, right: 20, bottom: 0, left: 10 }}
          >
            <XAxis type="number" hide />
            <YAxis
              dataKey="channel"
              type="category"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }}
              width={yAxisWidth((byChannel ?? []).map((r: any) => r?.channel))}
            />
            <Tooltip
              content={<ChannelTooltip currency={currency} />}
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
            />
            <Bar
              dataKey="revenue"
              fill="#3b82f6"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Compass className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewRoi}</span>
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
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Compass className="h-5 w-5 text-blue-500" />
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

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
                
                {/* 1. Marketing guardrail HHI alert */}
                <div className={`rounded-lg p-4 text-xs font-semibold flex items-start gap-2.5 border ${hhiClass}`}>
                  <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <span>{L.concentrationLabel}<strong className="text-gray-900 dark:text-white">{hhi.toFixed(3)}</strong> — {hhiRiskText}</span>
                    <p className="text-[11px] font-normal text-slate-500 mt-1">
                      {ar 
                        ? 'يهدف هذا المؤشر إلى تحديد مخاطر التركيز التسويقي. تجنب الاعتماد على قناة وحيدة لتفادي انقطاع المبيعات في حال تغيرت الخوارزميات.'
                        : 'Calculates structural marketing risk. Diversifying channels reduces dependency on single platform algorithms (e.g. ad account bans).'}
                    </p>
                  </div>
                </div>

                {/* 2. Main Grid: Table & AreaChart */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
                  
                  {/* Left Column: Metrics Matrix Table (span 2) */}
                  <div className="lg:col-span-2 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.matrixTable}
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.channel}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.revenue}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.customers}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.aov}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.ltv}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(byChannel).map((c) => (
                            <tr key={c.channel} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium">
                              <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: getChannelColor(c.channel) }} />
                                <span className="truncate max-w-[100px]" title={c.channel}>{c.channel}</span>
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-900 dark:text-slate-200">{formatMoney(c.revenue, true)}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{c.customers.toLocaleString()}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{formatMoney(c.aov)}</td>
                              <td className="px-2.5 py-1.5 text-end font-bold text-blue-600 dark:text-blue-400 tabular-nums">{formatMoney(c.avg_ltv)}</td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={byChannel.length} />
                      </table>
                    </div>
                  </div>

                  {/* Right Column: Stacked Acquisition AreaChart (span 3) */}
                  <div className="lg:col-span-3 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.trendChart}
                    </h3>
                    <div className="rounded-lg border border-gray-100 dark:border-white/5 p-4 bg-gray-50/50 dark:bg-slate-800/10 h-[clamp(140px,30vh,320px)]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={trendWideSeries}
                          margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                        >
                          <defs>
                            {channelsInTrend.map((chan) => (
                              <linearGradient key={`grad-${chan}`} id={`grad-${chan}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={getChannelColor(chan)} stopOpacity={0.25} />
                                <stop offset="95%" stopColor={getChannelColor(chan)} stopOpacity={0.01} />
                              </linearGradient>
                            ))}
                          </defs>
                          <XAxis
                            dataKey="period"
                            tick={{ fontSize: 10, fill: '#94a3b8' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 10, fill: '#94a3b8' }}
                            axisLine={false}
                            tickLine={false}
                            width={44}
                          />
                          <Tooltip
                            content={({ active, payload }) => {
                              if (!active || !payload?.length) return null;
                              return (
                                <div className="rounded-lg border border-gray-200 bg-white/95 px-2.5 py-1.5 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                                  <div className="font-bold text-gray-900 dark:text-white mb-1.5">{payload[0].payload.period}</div>
                                  <div className="space-y-1">
                                    {payload.map((item: any) => (
                                      <div key={item.name} className="flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                                          {item.name}
                                        </div>
                                        <div className="font-semibold text-gray-900 dark:text-white">
                                          {item.value.toLocaleString()} {ar ? 'عميل جديد' : 'new cust'}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            }}
                          />
                          {channelsInTrend.map((chan) => (
                            <Area
                              key={chan}
                              type="monotone"
                              dataKey={chan}
                              stackId="1"
                              stroke={getChannelColor(chan)}
                              strokeWidth={2}
                              fill={`url(#grad-${chan})`}
                              isAnimationActive={false}
                            />
                          ))}
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Regional Legend key */}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center mt-2">
                      {channelsInTrend.map((chan) => (
                        <div key={chan} className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-slate-300">
                          <span className="w-3 h-3 rounded" style={{ backgroundColor: getChannelColor(chan) }} />
                          {chan}
                        </div>
                      ))}
                    </div>
                  </div>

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

export default A14AcquisitionChannel;
