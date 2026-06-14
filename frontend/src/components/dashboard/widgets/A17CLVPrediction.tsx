'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { TrendingUp, X, Activity, Target, Sparkles, Trophy, Download, ShieldCheck } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth, moneyAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';

interface ClvBucket {
  bucket: string;
  count: number;
  pct: number;
  predicted_clv: number;
}

interface TopCustomer {
  customer_id: string;
  historical_orders: number;
  historical_value: number;
  predicted_orders_90d: number;
  predicted_value_per_order: number;
  predicted_clv_90d: number;
  predicted_clv_180d: number;
  predicted_clv_365d: number;
  alive_probability: number;
}

export function A17CLVPrediction() {
  const storeData = useAnalyticsStore((s) => s.modules['a17']) || {};
  const data = storeData;

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  if (!data || !data.summary || !data.top_customers) {
    return (
      <div className="flex h-full min-h-[300px] items-center justify-center text-sm text-slate-400">
        Loading prediction data...
      </div>
    );
  }

  const summary = data.summary || {};
  const clvDistribution = (data.clv_distribution ?? []) as ClvBucket[];
  const topCustomers = (data.top_customers ?? []) as TopCustomer[];
  const horizons = data.horizons || {};
  const clv90d = horizons['90']?.total_clv || 0;
  const avgClv365 = summary.avg_predicted_clv || 0;

  // Translations
  const L = ar
    ? {
        heroLabel: 'إجمالي القيمة العمرية المتوقعة (90 يوم)',
        mapeLabel: 'متوسط القيمة (365 يوم)',
        viewRoster: 'عرض قائمة CLV',
        drawerTitle: 'توقعات القيمة العمرية للعميل (CLV)',
        ladderTitle: 'توزيع القيمة العمرية',
        rosterTitle: 'قائمة كبار العملاء المتوقعين (VIP)',
        id: 'المعرف',
        orders: 'الطلبات',
        histClv: 'التاريخية',
        predClv: 'المتوقعة (90 يوم)',
        histLegend: 'القيمة التاريخية',
        predLegend: 'متوقع 90 يوم',
        exportCSV: 'تصدير CSV',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightValue: 'القيمة الكلية المتوقعة',
        insightTopSegment: 'أعلى شريحة نمواً',
        insightLoyalty: 'فرص الولاء',
      }
    : {
        heroLabel: 'Predicted Total CLV (90D)',
        mapeLabel: 'Avg CLV (365d)',
        viewRoster: 'View CLV Roster',
        drawerTitle: 'CLV Prediction Matrix',
        ladderTitle: 'CLV Distribution',
        rosterTitle: 'VIP Customers Roster',
        id: 'ID',
        orders: 'Orders',
        histClv: 'Historical',
        predClv: 'Predicted 90D',
        histLegend: 'Avg Historical',
        predLegend: 'Avg Predicted 90D',
        exportCSV: 'Export CSV',
        aiInsightsTitle: 'AI Insights',
        insightValue: 'Overall Predicted Value',
        insightTopSegment: 'Top Growth Bucket',
        insightLoyalty: 'Loyalty Opportunities',
      };

  const handleExportCsv = () => {
    let csvContent = '';

    // Distribution
    if (clvDistribution?.length) {
      csvContent += 'CLV Distribution\n';
      csvContent += ['Bucket', 'Customers', 'Percent', 'Predicted CLV'].join(',') + '\n';
      clvDistribution.forEach(s => {
        csvContent += [
          s.bucket, s.count, s.pct, s.predicted_clv
        ].join(',') + '\n';
      });
      csvContent += '\n';
    }

    // VIP Customers
    if (topCustomers?.length) {
      csvContent += 'VIP Customers Roster\n';
      csvContent += ['Customer ID', 'Historical Orders', 'Historical Value', 'Predicted Orders 90D', 'Predicted Value Per Order', 'Predicted CLV 90D', 'Predicted CLV 365D', 'Alive Probability'].join(',') + '\n';
      topCustomers.forEach(v => {
        csvContent += [
          v.customer_id, v.historical_orders, v.historical_value, v.predicted_orders_90d, v.predicted_value_per_order, v.predicted_clv_90d, v.predicted_clv_365d, v.alive_probability
        ].join(',') + '\n';
      });
    }

    if (!csvContent) return;
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `clv_prediction_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Hero section ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <TrendingUp className="h-3 w-3" />
            {L.heroLabel}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 leading-none tracking-tight">
              {formatMoney(clv90d, true)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <Activity className="h-3 w-3" />
            {L.mapeLabel}
          </span>
          <span className="text-xs font-extrabold text-blue-600 dark:text-blue-400 mt-1 flex gap-1">
            {formatMoney(avgClv365, true)}
          </span>
        </div>
      </div>

      {/* ── Bar Chart (Distribution) ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={clvDistribution} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.05} />
            <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} tickFormatter={(v) => formatMoney(v, true)} width={moneyAxisWidth((clvDistribution ?? []).map((d: any) => d?.predicted_clv))} />
            <Tooltip
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as ClvBucket;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-1.5">{p.bucket}</div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">Customers:</span>
                      <span className="font-semibold">{p.count} ({p.pct}%)</span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-500">Predicted CLV:</span>
                      <span className="font-semibold text-emerald-600">{formatMoney(p.predicted_clv)}</span>
                    </div>
                  </div>
                );
              }}
            />
            <Bar dataKey="predicted_clv" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Target className="h-3.5 w-3.5 text-indigo-500" />
        <span>{L.viewRoster}</span>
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
                  <Sparkles className="h-5 w-5 text-indigo-500" />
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
                
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  
                  {/* Left Column: Distribution */}
                  <div className="flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.ladderTitle}
                    </h3>
                    <div className="rounded-lg border border-gray-100 dark:border-white/5 p-4 bg-gray-50/50 dark:bg-slate-800/10 h-[clamp(140px,30vh,320px)]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={clvDistribution}
                          layout="vertical"
                          margin={{ top: 10, right: 10, left: 10, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="currentColor" strokeOpacity={0.05} />
                          <XAxis type="number" tick={{ fontSize: 10, fill: '#94a3b8' }} tickLine={false} axisLine={false} tickFormatter={(v) => formatMoney(v, true)} />
                          <YAxis dataKey="bucket" type="category" tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 'bold' }} tickLine={false} axisLine={false} width={yAxisWidth((clvDistribution ?? []).map((r: any) => r?.bucket))} />
                          <Tooltip
                            cursor={{ fill: 'currentColor', opacity: 0.04 }}
                            formatter={(val: any, name: any) => [formatMoney(Number(val) || 0), name === 'predicted_clv' ? 'Predicted CLV' : String(name)]}
                          />
                          <Bar dataKey="predicted_clv" fill="#10b981" radius={[0, 4, 4, 0]} barSize={16} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Right Column: VIP Roster Table */}
                  <div className="flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1 flex items-center gap-1.5">
                      <Trophy className="h-4 w-4 text-yellow-500" />
                      {L.rosterTitle}
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5 flex-1 flex flex-col bg-white dark:bg-[#1c222e]">
                      <div className="overflow-hidden flex-1">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase border-b border-gray-100 dark:border-white/5 sticky top-0 z-10">
                            <tr>
                              <th className="px-2.5 py-1.5 text-start font-bold">{L.id}</th>
                              <th className="px-2.5 py-1.5 text-start font-bold">{L.orders}</th>
                              <th className="px-2.5 py-1.5 text-end font-bold">{L.histClv}</th>
                              <th className="px-2.5 py-1.5 text-end font-bold text-emerald-600 dark:text-emerald-500">{L.predClv}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                            {topSlice(topCustomers).map((vip) => (
                              <tr key={vip.customer_id} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium transition-colors">
                                <td className="px-2.5 py-1.5 text-gray-900 dark:text-white font-bold">
                                  {vip.customer_id}
                                </td>
                                <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-400">
                                  {vip.historical_orders}
                                </td>
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                  {formatMoney(vip.historical_value)}
                                </td>
                                <td className="px-2.5 py-1.5 text-end font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  {formatMoney(vip.predicted_clv_90d)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                      <TopNote total={topCustomers.length} />
                        </table>
                      </div>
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

export default A17CLVPrediction;
