'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Cell
} from 'recharts';
import { PackageOpen, X, ArrowUpRight, AlertTriangle, Download, ShieldCheck } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';

interface MonthlyTrendItem {
  period: string;
  orders: number;
  returns: number;
  return_rate_pct: number;
}

interface ProductItem {
  product_id: string;
  name?: string;
  orders: number;
  returns: number;
  return_rate_pct: number;
  revenue?: number | null;
  revenue_lost?: number | null;
}

interface CategoryItem {
  category: string;
  orders: number;
  returns: number;
  return_rate_pct: number;
}

export function A21ReturnRate() {
  const storeData = useAnalyticsStore((s) => s.modules['a21']) || {};
  const data = storeData;

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  if (!data || !data.summary) {
    return (
      <div className="flex h-full min-h-[300px] items-center justify-center text-sm text-slate-400">
        Loading return rate data...
      </div>
    );
  }

  const summary = data.summary;
  const monthlyTrend = (data.monthly_trend || []) as MonthlyTrendItem[];
  const topReturned = (data.highest_return_products || []) as ProductItem[];
  const byCategory = (data.by_category || []) as CategoryItem[];

  const worstCategoryData = byCategory.length > 0 ? byCategory[0] : null;

  const L = ar
    ? {
        overallRate: 'معدل الإرجاع الإجمالي',
        lostRevenue: 'الإيرادات المفقودة',
        viewLedger: 'عرض سجل المرتجعات',
        drawerTitle: 'سجل المرتجعات',
        worstCategory: 'أسوأ فئة (معدل إرجاع)',
        tableTitle: 'أكثر المنتجات إرجاعاً',
        chartTitle: 'أسوأ المنتجات (حسب نسبة الإرجاع)',
        product: 'المنتج',
        category: 'الفئة',
        returns: 'المرتجعات',
        rate: 'معدل الإرجاع',
        lost: 'الخسارة',
        close: 'إغلاق',
        returnsCount: 'عدد المرتجعات',
        returnRatePct: 'نسبة الإرجاع (%)',
        worstCategoryDesc: 'تشير هذه الفئة إلى أعلى معدل إرجاع بين جميع فئات المنتجات، مما يستدعي مراجعة جودة التصنيع أو الوصف التفصيلي.',
        exportCSV: 'تصدير CSV',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightOverall: 'الأداء العام',
        insightImpact: 'تأثير المرتجعات',
        insightCategories: 'الفئات عالية المخاطر',
      }
    : {
        overallRate: 'Overall Return Rate',
        lostRevenue: 'Lost Revenue',
        viewLedger: 'View Return Ledger',
        drawerTitle: 'Returns & SKU Ledger',
        worstCategory: 'Worst Category (Rate)',
        tableTitle: 'Top Returned Products',
        chartTitle: 'Worst Offenders by Return Rate (%)',
        product: 'Product',
        category: 'Category',
        returns: 'Returns',
        rate: 'Return Rate',
        lost: 'Lost Rev',
        close: 'Close',
        returnsCount: 'Returns Count',
        returnRatePct: 'Return Rate (%)',
        worstCategoryDesc: 'This category exhibits the highest return rate. Consider reviewing product quality, sizing guides, or listing accuracy to reduce friction.',
        exportCSV: 'Export CSV',
        aiInsightsTitle: 'AI Insights',
        insightOverall: 'Overall Performance',
        insightImpact: 'Returns Impact',
        insightCategories: 'High-Risk Categories',
      };

  const handleExportCsv = () => {
    let csvContent = '';

    if (topReturned.length) {
      csvContent += 'Top Returned Products\n';
      csvContent += ['Product ID', 'Name', 'Orders', 'Returns', 'Return Rate %', 'Lost Revenue'].join(',') + '\n';
      topReturned.forEach(p => {
        csvContent += `"${p.product_id}","${p.name || ''}",${p.orders},${p.returns},${p.return_rate_pct},${p.revenue_lost || 0}\n`;
      });
      csvContent += '\n';
    }

    if (byCategory.length) {
      csvContent += 'Returns By Category\n';
      csvContent += ['Category', 'Orders', 'Returns', 'Return Rate %'].join(',') + '\n';
      byCategory.forEach(c => {
        csvContent += `"${c.category}",${c.orders},${c.returns},${c.return_rate_pct}\n`;
      });
      csvContent += '\n';
    }

    if (monthlyTrend.length) {
      csvContent += 'Monthly Trend\n';
      csvContent += ['Period', 'Orders', 'Returns', 'Return Rate %'].join(',') + '\n';
      monthlyTrend.forEach(m => {
        csvContent += `"${m.period}",${m.orders},${m.returns},${m.return_rate_pct}\n`;
      });
    }

    if (!csvContent) return;
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `returns_analysis_export_${new Date().toISOString().split('T')[0]}.csv`);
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
            {L.overallRate}
          </span>
          <span className="text-lg font-black text-red-500 leading-none mt-0.5">
            {summary.overall_return_rate_pct}%
          </span>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.lostRevenue}
          </span>
          <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300 mt-1">
            {summary.revenue_lost_to_returns !== null ? formatMoney(summary.revenue_lost_to_returns, true) : 'N/A'}
          </span>
        </div>
      </div>

      {/* ── Main Chart: ComposedChart ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={monthlyTrend} margin={{ top: 10, right: 0, bottom: 0, left: 0 }}>
            <XAxis dataKey="period" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
            <YAxis yAxisId="left" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
            <Tooltip 
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-1.5">{label}</div>
                    <div className="space-y-1">
                      {payload.map((item) => (
                        <div key={String(item.dataKey)} className="flex justify-between gap-4">
                          <span className="text-slate-600 dark:text-slate-300 font-medium">{item.name}:</span>
                          <span className="font-semibold text-gray-900 dark:text-white">
                            {item.dataKey === 'return_rate_pct' ? `${item.value}%` : item.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }}
            />
            <Bar yAxisId="left" dataKey="returns" name={L.returnsCount} fill="#64748b" radius={[2, 2, 0, 0]} isAnimationActive={false} />
            <Line yAxisId="right" type="monotone" dataKey="return_rate_pct" name={L.returnRatePct} stroke="#ef4444" strokeWidth={2} dot={{ r: 3, fill: '#ef4444' }} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <PackageOpen className="h-3.5 w-3.5 text-red-500" />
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
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${
              'ml-auto animate-slide-in-right'
            }`}>
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <PackageOpen className="h-5 w-5 text-red-500" />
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
                
                {/* Worst Category Alert */}
                {worstCategoryData && (
                  <div className="rounded-lg p-4 text-xs font-semibold flex items-start gap-2.5 border text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/20 border-red-100 dark:border-red-900/30">
                    <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                    <div>
                      <span>{L.worstCategory}: <strong className="text-gray-900 dark:text-white">{worstCategoryData.category}</strong> ({worstCategoryData.return_rate_pct}%)</span>
                      <p className="text-[11px] font-normal text-slate-500 mt-1">
                        {L.worstCategoryDesc}
                      </p>
                    </div>
                  </div>
                )}

                {/* Main Grid: Table & BarChart */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">
                  
                  {/* Left Column: Table (span 3) */}
                  <div className="lg:col-span-3 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.tableTitle}
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5 bg-white dark:bg-surface-card">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase sticky top-0 z-10">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.product}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.returns}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.rate}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.lost}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(topReturned).map((p) => (
                            <tr key={p.product_id} className="hover:bg-red-50/10 dark:hover:bg-white/5 font-medium transition-colors">
                              <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold">
                                <span className="truncate max-w-[200px] block" title={p.name}>{p.name || 'Unknown Product'}</span>
                                <span className="text-[10px] text-slate-500 font-normal">{p.product_id}</span>
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-700 dark:text-slate-300">
                                {p.returns} / {p.orders}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums font-bold text-red-600 dark:text-red-400">
                                <div className="flex items-center justify-end gap-1.5">
                                  <span>{p.return_rate_pct}%</span>
                                  {/* Mini Visual Bar in table */}
                                  <div className="w-12 h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden flex-shrink-0 hidden sm:block">
                                    <div className="h-full bg-red-500 rounded-full" style={{ width: `${Math.min(p.return_rate_pct, 100)}%` }} />
                                  </div>
                                </div>
                              </td>
                              <td className="px-2.5 py-1.5 text-end font-bold text-slate-900 dark:text-slate-200 tabular-nums">
                                {p.revenue_lost != null ? formatMoney(p.revenue_lost, true) : 'N/A'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={topReturned.length} />
                      </table>
                    </div>
                  </div>

                  {/* Right Column: Mini BarChart (span 2) */}
                  <div className="lg:col-span-2 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.chartTitle}
                    </h3>
                    <div className="rounded-lg border border-gray-100 dark:border-white/5 p-4 bg-gray-50/50 dark:bg-slate-800/10 h-[clamp(140px,30vh,320px)]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={topReturned.slice(0, 6)}
                          layout="vertical"
                          margin={{ top: 0, right: 20, left: 0, bottom: 0 }}
                        >
                          <XAxis type="number" hide />
                          {/* 6 bars + ellipsized ticks — 10 full-length product
                              names stacked onto each other in this height */}
                          <YAxis
                            dataKey="name"
                            type="category"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 10, fill: '#94a3b8' }}
                            tickFormatter={(v: string) => (String(v).length > 16 ? String(v).slice(0, 15) + '…' : String(v))}
                            width={yAxisWidth((topReturned.slice(0, 6) ?? []).map((r: any) => String(r?.name ?? '').slice(0, 16)))}
                          />
                          <Tooltip 
                            cursor={{ fill: 'currentColor', opacity: 0.04 }}
                            content={({ active, payload }) => {
                              if (!active || !payload?.length) return null;
                              const d = payload[0].payload as ProductItem;
                              return (
                                <div className="rounded-lg border border-gray-200 bg-white/95 px-2.5 py-1.5 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                                  <div className="font-bold text-gray-900 dark:text-white mb-1">{d.name}</div>
                                  <div className="text-slate-500">{d.product_id}</div>
                                  <div className="mt-2 space-y-1">
                                    <div className="flex justify-between gap-3">
                                      <span className="text-slate-600 dark:text-slate-400">{L.rate}:</span>
                                      <span className="font-bold text-red-500">{d.return_rate_pct}%</span>
                                    </div>
                                    <div className="flex justify-between gap-3">
                                      <span className="text-slate-600 dark:text-slate-400">{L.returns}:</span>
                                      <span className="font-semibold text-slate-900 dark:text-white">{d.returns}</span>
                                    </div>
                                  </div>
                                </div>
                              );
                            }}
                          />
                          <Bar 
                            dataKey="return_rate_pct" 
                            fill="#ef4444" 
                            radius={[0, 4, 4, 0]}
                            isAnimationActive={false}
                          >
                            {topReturned.slice(0, 10).map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.return_rate_pct > 20 ? '#dc2626' : '#ef4444'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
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

export default A21ReturnRate;
