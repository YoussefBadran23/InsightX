'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { ShieldAlert, X, ArrowUpRight, Target, LifeBuoy, Download, ShieldCheck } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';

interface RiskBucket {
  bucket: string;
  count: number;
  pct: number;
}

interface FeatureImportance {
  feature: string;
  coefficient: number;
  abs_importance: number;
}

interface RosterItem {
  customer_id: string;
  name?: string;
  churn_probability: number;
  recency_days: number;
  frequency: number;
  monetary: number;
  lifespan_days: number;
}

const RISK_COLORS: Record<string, string> = {
  'low (0-20%)': '#10b981',
  'medium (20-50%)': '#eab308',
  'high (50-80%)': '#f97316',
  'critical (80%+)': '#ef4444'
};

export function A20ChurnPrediction() {
  const storeData = useAnalyticsStore((s) => s.modules['a20']) || {};
  const data = storeData;

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  if (!data || !data.summary || !data.risk_buckets) {
    return (
      <div className="flex h-full min-h-[300px] items-center justify-center text-sm text-slate-400">
        Loading churn prediction data...
      </div>
    );
  }

  const summary = data.summary;
  const riskBuckets = (data.risk_buckets ?? []) as RiskBucket[];
  const featureImportance = (data.feature_importance ?? []) as FeatureImportance[];
  const roster = (data.top_at_risk ?? []) as RosterItem[];

  // Calculate High Risk (high + critical)
  const highRiskCount = riskBuckets.filter(b => b.bucket.includes('high') || b.bucket.includes('critical')).reduce((acc, b) => acc + b.count, 0);
  const highRiskPct = riskBuckets.filter(b => b.bucket.includes('high') || b.bucket.includes('critical')).reduce((acc, b) => acc + b.pct, 0);

  const pieData = riskBuckets.map(b => ({
    label: b.bucket,
    value: b.count,
    pct: b.pct,
    color: RISK_COLORS[b.bucket] || '#94a3b8'
  }));

  // Translations
  const L = ar
    ? {
        highRiskCustomers: 'عملاء عالي الخطورة',
        avgChurnRisk: 'متوسط الخطر',
        modelAccuracy: 'دقة النموذج',
        viewRoster: 'عملية الإنقاذ (المعرضين للخطر)',
        drawerTitle: 'التنبؤ بالانقطاع (Churn)',
        featureImportance: 'أهمية العوامل',
        rosterTitle: 'قائمة العملاء المعرضين للخطر',
        customerId: 'المعرف',
        probability: 'احتمال الانقطاع',
        recency: 'الحداثة (أيام)',
        spend: 'الإنفاق',
        lifespan: 'عمر العميل (أيام)',
        close: 'إغلاق',
        riskDistribution: 'توزيع المخاطر',
        exportCSV: 'تصدير CSV',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightRisk: 'حالة الخطر',
        insightDrivers: 'عوامل الخطر',
        insightAccuracy: 'أداء النموذج',
      }
    : {
        highRiskCustomers: 'High-Risk Cust',
        avgChurnRisk: 'Avg Risk',
        modelAccuracy: 'Model Accuracy',
        viewRoster: 'View At-Risk Roster',
        drawerTitle: 'Churn Prediction',
        featureImportance: 'Feature Importance',
        rosterTitle: 'High-Risk Roster (Rescue Operation)',
        customerId: 'Customer ID',
        probability: 'Churn Prob',
        recency: 'Recency (Days)',
        spend: 'Spend',
        lifespan: 'Lifespan (Days)',
        close: 'Close',
        riskDistribution: 'Risk Dist',
        exportCSV: 'Export CSV',
        aiInsightsTitle: 'AI Insights',
        insightRisk: 'Risk Status',
        insightDrivers: 'Key Drivers',
        insightAccuracy: 'Model Performance',
      };

  const handleExportCsv = () => {
    let csvContent = '';

    if (riskBuckets.length) {
      csvContent += 'Risk Distribution\n';
      csvContent += ['Bucket', 'Count', 'Percent'].join(',') + '\n';
      riskBuckets.forEach(b => {
        csvContent += `"${b.bucket}",${b.count},${b.pct}\n`;
      });
      csvContent += '\n';
    }

    if (roster.length) {
      csvContent += 'Top At-Risk Customers\n';
      csvContent += ['Customer', 'Customer ID', 'Churn Probability', 'Recency Days', 'Frequency', 'Monetary', 'Lifespan Days'].join(',') + '\n';
      roster.forEach(r => {
        csvContent += `"${r.name ?? r.customer_id}","${r.customer_id}",${r.churn_probability},${r.recency_days},${r.frequency},${r.monetary},${r.lifespan_days}\n`;
      });
    }

    if (!csvContent) return;
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `churn_prediction_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Summary Header ── */}
      <div className="flex shrink-0 items-start justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.highRiskCustomers}
          </span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className="text-lg font-black text-red-500 dark:text-red-400 leading-none">
              {highRiskCount.toLocaleString()}
            </span>
            <span className="text-[10px] font-semibold text-red-600 dark:text-red-300 bg-red-100 dark:bg-red-900/30 px-1.5 py-0.5 rounded">
              {highRiskPct.toFixed(1)}%
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.avgChurnRisk}
          </span>
          <span className="text-lg font-black text-gray-900 dark:text-white leading-none mt-0.5">
            {(summary.avg_churn_risk * 100).toFixed(1)}%
          </span>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.modelAccuracy}
          </span>
          <span className="text-sm font-extrabold text-blue-600 dark:text-blue-400 mt-1 flex items-center gap-1">
            <Target className="w-3.5 h-3.5" />
            {summary.model_accuracy !== null ? `${(summary.model_accuracy * 100).toFixed(1)}%` : 'Heuristic'}
          </span>
        </div>
      </div>

      {/* ── Main Charts Content ── */}
      <div className="relative flex-1 flex w-full my-1 items-center justify-between gap-2 min-h-[160px]">
        
        {/* Left: Donut Chart */}
        <div className="w-[45%] h-full flex flex-col items-center justify-center relative">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="label"
                cx="50%"
                cy="50%"
                innerRadius={30}
                outerRadius={50}
                stroke="none"
                paddingAngle={2}
                isAnimationActive={false}
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ borderRadius: '8px', fontSize: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                formatter={(val: any) => Number(val ?? 0).toLocaleString()}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider text-center w-16 leading-tight mt-6">
              {L.riskDistribution}
            </span>
          </div>
        </div>

        {/* Right: Feature Importance */}
        <div className="w-[55%] h-full flex flex-col">
          <span className="text-[9px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-1 block text-center">
            {L.featureImportance}
          </span>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={featureImportance.slice(0, 4)} // Top 4 features
              layout="vertical"
              margin={{ top: 0, right: 10, bottom: 0, left: 10 }}
            >
              <XAxis type="number" hide />
              <YAxis
                dataKey="feature"
                type="category"
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 9, fill: '#94a3b8' }}
                width={yAxisWidth((featureImportance.slice(0, 4) ?? []).map((r: any) => r?.feature))}
              />
              <Tooltip
                cursor={{ fill: 'currentColor', opacity: 0.04 }}
                formatter={(val: any) => Number(val ?? 0).toFixed(2)}
              />
              <Bar
                dataKey="abs_importance"
                fill="#3b82f6"
                radius={[0, 4, 4, 0]}
                barSize={12}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Action Trigger ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 shadow-sm transition-all hover:bg-red-100 dark:border-red-900/30 dark:bg-red-950/20 dark:text-red-400 dark:hover:bg-red-900/40"
      >
        <LifeBuoy className="h-3.5 w-3.5" />
        <span>{L.viewRoster}</span>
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
                  <ShieldAlert className="h-5 w-5 text-red-500" />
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
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
                
                {/* Roster Table */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.rosterTitle}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5 overflow-hidden relative bg-white dark:bg-surface-card">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase sticky top-0 z-10 shadow-sm">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start">{L.customerId}</th>
                          <th className="px-2.5 py-1.5 text-center">{L.probability}</th>
                          <th className="px-2.5 py-1.5 text-end">{L.recency}</th>
                          <th className="px-2.5 py-1.5 text-end">{L.spend}</th>
                          <th className="px-2.5 py-1.5 text-end">{L.lifespan}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(roster).map((r, i) => (
                          <tr key={r.customer_id + i} className="hover:bg-red-50/20 dark:hover:bg-white/5 font-medium transition-colors">
                            <td className="px-2.5 py-1.5">
                              <span className="block text-gray-950 dark:text-white font-bold">{r.name ?? r.customer_id}</span>
                              {r.name && r.name !== r.customer_id && (
                                <span className="block text-[10px] text-slate-400 dark:text-slate-500">{r.customer_id}</span>
                              )}
                            </td>
                            <td className="px-2.5 py-1.5 text-center">
                              <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                r.churn_probability >= 0.8 ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                                'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400'
                              }`}>
                                {(r.churn_probability * 100).toFixed(1)}%
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 text-end text-slate-600 dark:text-slate-400 tabular-nums">
                              {r.recency_days}
                            </td>
                            <td className="px-2.5 py-1.5 text-end font-bold text-slate-900 dark:text-slate-200 tabular-nums">
                              {formatMoney(r.monetary)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end text-slate-600 dark:text-slate-400 tabular-nums">
                              {r.lifespan_days}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={roster.length} />
                    </table>
                  </div>
                </div>

                {/* ── AI Insights ── */}
                <DrawerInsights insights={storeData.insights} data={storeData} />

              </div>

            </div>
          </div>,
          document.body
        )
      }
    </div>
  );
}

export default A20ChurnPrediction;
