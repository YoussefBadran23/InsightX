'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';

// ─────────────────────────────────────────────────────────────────────────────
// A16 · Anomaly Detection — "What deviations are happening?"
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, ComposedChart, Area, Scatter, XAxis, YAxis, Tooltip, ReferenceArea, BarChart, Bar, CartesianGrid } from 'recharts';
import { Activity, X, ArrowUpRight, AlertTriangle, Download, ShieldCheck } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, moneyAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
export function A16AnomalyDetection() {
  const storeData = useAnalyticsStore((s) => s.modules['a16']) || {};
  const data = storeData;
  const drilldown = storeData;


// Custom Tooltip for ComposedChart
function ChartTooltip({ active, payload, currency }: { active?: boolean; payload?: any[]; currency: string }) {
  if (!active || !payload?.length) return null;
  // payload[0] usually is the Area, payload[1] might be Scatter if we hovered near it
  // Actually, we just need the raw data from the Area payload
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1">{p.date}</div>
      <div className="flex justify-between gap-4 text-slate-600 dark:text-slate-300">
        <span>Revenue:</span>
        <span className="font-semibold text-slate-900 dark:text-white">{formatMoney(p.revenue)}</span>
      </div>
      {p.is_anomaly && (
        <div className={`mt-1 flex items-center gap-1 font-semibold ${p.type === 'spike' ? 'text-amber-500' : 'text-red-500'}`}>
          <AlertTriangle className="h-3 w-3" />
          <span>Anomaly ({p.type}) Z: {p.z_score}</span>
        </div>
      )}
    </div>
  );
}

// Custom Tooltip for BarChart
function BarTooltip({ active, payload, label }: { active?: boolean; payload?: any[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1.5">{label}</div>
      <div className="space-y-1">
        {payload.map((item: any) => (
          <div key={item.dataKey} className="flex justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.name}:
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const renderCustomDot = (props: any) => {
  const { cx, cy, payload } = props;
  if (!cx || !cy) return null;
  const isSpike = payload.type === 'spike';
  const color = isSpike ? '#f59e0b' : '#ef4444';
  return (
    <circle cx={cx} cy={cy} r={4} fill={color} stroke="#fff" strokeWidth={1.5} className="dark:stroke-slate-900" />
  );
};


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  if (!data || !data.summary || !data.daily) {
    return (
      <div className="flex h-full min-h-[300px] items-center justify-center text-sm text-slate-400">
        Loading anomaly data...
      </div>
    );
  }

  const summary = data.summary;
  const currency = data.currency || 'USD';
  
  // Prepare data for the composed chart
  const chartData = data.daily.map((d: any) => ({
    ...d,
    anomalyRevenue: d.is_anomaly ? d.revenue : null
  }));

  // Translations
  const L = ar
    ? {
        anomaliesDetected: 'حالات شاذة تم اكتشافها',
        worstSpike: 'أعلى ارتفاع',
        worstDip: 'أدنى انخفاض',
        viewLedger: 'عرض سجل الحالات الشاذة',
        drawerTitle: 'سجل الحالات الشاذة',
        date: 'التاريخ',
        revenue: 'الإيرادات',
        expected: 'المتوقع',
        zScore: 'درجة Z',
        severity: 'الخطورة',
        volatileMonths: 'الأشهر الأكثر تقلباً',
        close: 'إغلاق',
        month: 'الشهر',
        spikes: 'الارتفاعات',
        dips: 'الانخفاضات',
        exportCSV: 'تصدير CSV',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightStability: 'استقرار المبيعات',
        insightSpikes: 'تحليل الارتفاعات',
        insightDips: 'تحليل الانخفاضات',
      }
    : {
        anomaliesDetected: 'Anomalies Detected',
        worstSpike: 'Worst Spike',
        worstDip: 'Worst Dip',
        viewLedger: 'View Anomaly Ledger',
        drawerTitle: 'Anomaly Ledger',
        date: 'Date',
        revenue: 'Revenue',
        expected: 'Expected',
        zScore: 'Z-Score',
        severity: 'Severity',
        volatileMonths: 'Most Volatile Months',
        close: 'Close',
        month: 'Month',
        spikes: 'Spikes',
        dips: 'Dips',
        exportCSV: 'Export CSV',
        aiInsightsTitle: 'AI Insights',
        insightStability: 'Sales Stability',
        insightSpikes: 'Spikes Analysis',
        insightDips: 'Dips Analysis',
      };

  const handleExportCsv = () => {
    let csvContent = '';

    if (data?.anomalies?.length) {
      csvContent += 'Anomaly Ledger\n';
      csvContent += ['Date', 'Revenue', 'Expected Revenue', 'Z-Score', 'Severity', 'Type'].join(',') + '\n';
      data.anomalies.forEach((a: any) => {
        csvContent += [
          a.date, a.revenue, a.expected, a.z_score, a.severity, a.type
        ].join(',') + '\n';
      });
    }

    if (!csvContent) return;
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `anomaly_ledger_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Summary section ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.anomaliesDetected}
          </span>
          <span className="text-lg font-black text-gray-900 dark:text-white leading-none mt-0.5">
            {summary.anomalies_detected}
          </span>
        </div>

        <div className="flex flex-col items-end text-right">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 flex gap-1">
            {L.worstSpike}: <span className="text-amber-600 dark:text-amber-500">{formatMoney(summary.worst_spike.revenue, true)}</span>
            <span className="font-normal opacity-60">({summary.worst_spike.date})</span>
          </div>
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 mt-1 flex gap-1">
            {L.worstDip}: <span className="text-red-600 dark:text-red-500">{formatMoney(summary.worst_dip.revenue, true)}</span>
            <span className="font-normal opacity-60">({summary.worst_dip.date})</span>
          </div>
        </div>
      </div>

      {/* ── Main Chart ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 10, right: 5, bottom: 0, left: 0 }}>
            <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} tickFormatter={(v) => formatMoney(v, true)} width={moneyAxisWidth((chartData ?? []).map((d: any) => d?.revenue))} />
            <Tooltip content={<ChartTooltip currency={currency} />} cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '3 3' }} />
            <ReferenceArea y1={summary.lower_bound} y2={summary.upper_bound} fill="#10b981" fillOpacity={0.05} />
            <Area type="monotone" dataKey="revenue" fill="#3b82f6" fillOpacity={0.15} stroke="#3b82f6" strokeWidth={2} isAnimationActive={false} />
            <Scatter dataKey="anomalyRevenue" shape={renderCustomDot} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Activity className="h-3.5 w-3.5 text-blue-500" />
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
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ml-auto animate-slide-in-right`}>
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-blue-500" />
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
                
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
                  
                  {/* Left Column: Ledger Table */}
                  <div className="lg:col-span-3 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.drawerTitle}
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase sticky top-0 z-10">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.date}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.revenue}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.expected}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.zScore}</th>
                            <th className="px-2.5 py-1.5 text-center font-bold">{L.severity}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(data.anomalies).map((a: any, i: number) => (
                            <tr key={i} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium">
                              <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold">{a.date}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-900 dark:text-slate-200">
                                {formatMoney(a.revenue)}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                {formatMoney(a.expected_revenue)}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums">
                                <span className={`inline-flex px-1.5 py-0.5 rounded ${a.z_score > 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                                  {a.z_score.toFixed(2)}
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5 text-center">
                                <span className="inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-800 dark:bg-white/10 dark:text-gray-300 capitalize">
                                  {a.type}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={data.anomalies.length} />
                      </table>
                    </div>
                  </div>

                  {/* Right Column: Monthly Summary */}
                  <div className="lg:col-span-2 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.volatileMonths}
                    </h3>
                    <div className="rounded-lg border border-gray-100 dark:border-white/5 p-4 bg-gray-50/50 dark:bg-slate-800/10 h-[clamp(140px,30vh,320px)]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.monthly_summary} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                          <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                          <Tooltip content={<BarTooltip />} cursor={{ fill: 'currentColor', opacity: 0.04 }} />
                          <Bar dataKey="spikes" stackId="a" fill="#f59e0b" name={L.spikes} isAnimationActive={false} />
                          <Bar dataKey="dips" stackId="a" fill="#ef4444" name={L.dips} isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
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

export default A16AnomalyDetection;
