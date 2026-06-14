'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A11 · Order Status — "How healthy is fulfillment?"
//
// Dual-layer layout inside a single widget:
//   1. Stacked Monthly Health Chart — Recharts BarChart mapping monthly_trend.
//      - X-axis represents periods (e.g. "2025-09").
//      - Stacked bars (stackId="a") representing success, in_progress, and failure.
//      - Color-coded: success = blue (#3b82f6), in_progress = amber (#f59e0b), failure = red (#ef4444).
//
//   2. Insight summary metrics showing:
//      - success_rate_pct as the headline hero rate.
//      - revenue_at_risk as the urgency hook (cash not yet secured).
//
//   3. Portal Drawer: Clicking "View Status Breakdown" slides out a full drawer:
//      - Renders the raw status table mapping by_status array.
//      - Details exact counts, percentage shares, categories, and revenue risks.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { ClipboardCheck, X, ArrowUpRight, ShieldCheck, AlertCircle, RefreshCw, BarChart2, Download } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
export function A11OrderStatus() {
  const storeData = useAnalyticsStore((s) => s.modules['a11']) || {};
  const data = storeData;
  const drilldown = storeData;

interface StatusItem {
  status: string;
  count: number;
  pct: number;
  category: string;
  revenue?: number;
  revenue_pct?: number;
}

interface TrendPoint {
  period: string;
  success: number;
  in_progress: number;
  failure: number;
  unknown: number;
  total: number;
  success_rate_pct: number;
}


// Custom tooltip for Stacked Chart
function TrendTooltip({ active, payload, currency }: { active?: boolean; payload?: any[]; currency: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as TrendPoint;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1.5">{p.period}</div>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4 text-blue-600 dark:text-blue-400 font-semibold">
          <span>Success Rate:</span>
          <span>{p.success_rate_pct}%</span>
        </div>
        <div className="flex items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-blue-500" />Completed:</span>
          <span>{p.success.toLocaleString()}</span>
        </div>
        <div className="flex items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-amber-500" />In Progress:</span>
          <span>{p.in_progress.toLocaleString()}</span>
        </div>
        <div className="flex items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-red-500" />Failure:</span>
          <span>{p.failure.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const summary = data.summary;
  const byStatus = (data.by_status ?? []) as StatusItem[];
  const monthlyTrend = (data.monthly_trend ?? []) as TrendPoint[];
  const currency = data.currency || 'USD';

  // Translations
  const L = ar
    ? {
        exportCSV: 'تصدير CSV',
        successRate: 'معدل نجاح تنفيذ الطلبات',
        revenueAtRisk: 'الإيرادات المعرضة للخطر',
        viewStatusBreakdown: 'عرض تفاصيل الحالات',
        drawerTitle: 'تنفيذ وصحة الطلبات التشغيلية',
        statusTableTitle: 'توزيع الحالات الدقيقة والإيرادات المرتبطة',
        colStatus: 'الحالة',
        colCount: 'الطلبات',
        colShare: 'الحصة %',
        colCategory: 'التصنيف',
        colRevenue: 'الإيرادات المتأثرة',
        colRevShare: 'حصة الإيراد %',
        catSuccess: 'ناجح',
        catProgress: 'قيد التنفيذ',
        catFailure: 'فشل / مسترد',
        cancellationRate: 'معدل الإلغاء:',
        refundRate: 'معدل الاسترداد:',
        riskWarning: 'مؤشر النقد المعلق: إيرادات بانتظار الشحن والتسليم لمنع إلغاء المعاملات.',
        riskWarningDesc: 'متأخرات التنفيذ تحتجز',
        riskWarningDescEnd: 'تتطلب معالجة فورية.',
        backlogLabel: 'متأخرات في المستودع',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightSuccess: 'معدل النجاح الأساسي',
        insightRisk: 'الخطر التشغيلي',
        insightBacklog: 'حجم المتأخرات',
      }
    : {
        exportCSV: 'Export CSV',
        successRate: 'Fulfillment Success Rate',
        revenueAtRisk: 'Revenue at Risk',
        viewStatusBreakdown: 'View Status Breakdown',
        drawerTitle: 'Fulfillment Health & Backlog Operations',
        statusTableTitle: 'Detailed Status Log & Financial Exposure',
        colStatus: 'Order Status',
        colCount: 'Orders',
        colShare: 'Share %',
        colCategory: 'Operational Category',
        colRevenue: 'Revenue Exposure',
        colRevShare: 'Revenue Share %',
        catSuccess: 'Success',
        catProgress: 'In Progress',
        catFailure: 'Failure',
        cancellationRate: 'Cancellation Rate:',
        refundRate: 'Refund Rate:',
        riskWarning: 'Backlog cash alert: revenue pending final delivery. Risk of cancellations if fulfillment lags.',
        riskWarningDesc: 'Fulfillment backlog holds',
        riskWarningDescEnd: 'that requires immediate processing.',
        backlogLabel: 'unfulfilled backlog',
        aiInsightsTitle: 'AI Insights',
        insightSuccess: 'Core Success Rate',
        insightRisk: 'Operational Risk',
        insightBacklog: 'Backlog Volume',
      };
  const handleExportCsv = () => {
    if (!byStatus.length) return;
    
    // Create CSV headers
    const headers = ['Order Status', 'Orders Count', 'Share (%)', 'Operational Category', 'Revenue Exposure', 'Revenue Share (%)'];
    
    // Create CSV rows
    const rows = byStatus.map(s => [
      s.status,
      s.count,
      s.pct,
      s.category,
      s.revenue !== undefined ? s.revenue : 'N/A',
      s.revenue_pct !== undefined ? s.revenue_pct : 'N/A'
    ]);
    
    // Combine headers and rows
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    
    // Trigger download
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `order_status_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Hero numbers / Backlog cash exposure ── */}
      <div className="flex shrink-0 items-center justify-between flex-wrap gap-x-4 gap-y-2 mb-1.5">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.successRate}
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="text-2xl font-black text-gray-900 dark:text-white leading-none">
              {summary.success_rate_pct}%
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              ({summary.n_orders.toLocaleString()} orders)
            </span>
          </div>
        </div>

        {/* Urgency Hook: Revenue at Risk */}
        {summary.revenue_at_risk !== null && (
          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase font-bold tracking-wider text-rose-500 dark:text-rose-400">
              {L.revenueAtRisk}
            </span>
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] px-2 py-0.5 font-bold rounded-full bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400 leading-none">
              {formatMoney(summary.revenue_at_risk)}
            </span>
          </div>
        )}
      </div>

      {/* ── Stacked Trend Chart (Monthly Health) ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={monthlyTrend} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="period"
              tick={{ fontSize: 9, fill: '#94a3b8', fontWeight: 'semibold' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => {
                const parts = v.split('-');
                return parts.length > 1 ? `${parts[1]}/${parts[0].slice(2)}` : v;
              }}
            />
            <YAxis
              tick={{ fontSize: 8, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <Tooltip
              content={<TrendTooltip currency={currency} />}
              cursor={{ fill: 'currentColor', opacity: 0.02 }}
            />
            {/* Stacked Bars representing operational categories */}
            <Bar dataKey="success" stackId="a" fill="#3b82f6" isAnimationActive={false} />
            <Bar dataKey="in_progress" stackId="a" fill="#f59e0b" isAnimationActive={false} />
            <Bar dataKey="failure" stackId="a" fill="#ef4444" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <ClipboardCheck className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewStatusBreakdown}</span>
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
              
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-blue-500" />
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
                
                {/* Statistics Cards */}
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {/* Success Rate */}
                  <div className="rounded-lg border border-gray-100 p-4 dark:border-white/5 bg-gray-50/20 dark:bg-slate-900/10">
                    <span className="text-[10px] font-bold uppercase text-blue-500 tracking-wider">{L.successRate}</span>
                    <div className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                      {summary.success_rate_pct}%
                    </div>
                  </div>

                  {/* Backlog */}
                  <div className="rounded-lg border border-gray-100 p-4 dark:border-white/5 bg-gray-50/20 dark:bg-slate-900/10">
                    <span className="text-[10px] font-bold uppercase text-amber-500 tracking-wider">{L.backlogLabel}</span>
                    <div className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                      {summary.in_progress_pct}%
                    </div>
                  </div>

                  {/* Cancellation */}
                  <div className="rounded-lg border border-gray-100 p-4 dark:border-white/5 bg-gray-50/20 dark:bg-slate-900/10">
                    <span className="text-[10px] font-bold uppercase text-rose-500 tracking-wider">{L.cancellationRate}</span>
                    <div className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                      {summary.cancellation_rate_pct}%
                    </div>
                  </div>

                  {/* Refund Rate */}
                  <div className="rounded-lg border border-gray-100 p-4 dark:border-white/5 bg-gray-50/20 dark:bg-slate-900/10">
                    <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">{L.refundRate}</span>
                    <div className="text-2xl font-black text-gray-900 dark:text-white mt-1">
                      {summary.refund_rate_pct}%
                    </div>
                  </div>
                </div>

                {/* Risk Warning Alert Box */}
                {summary.revenue_at_risk && (
                  <div className="rounded-lg border border-rose-100 bg-rose-50/50 p-4 dark:border-rose-950/20 dark:bg-rose-950/5 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2">
                    <AlertCircle className="h-5 w-5 shrink-0 text-rose-500" />
                    <div>
                      <span className="font-bold">{L.riskWarning}</span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {L.riskWarningDesc} <strong className="text-rose-600 dark:text-rose-400">{formatMoney(summary.revenue_at_risk)}</strong> {L.riskWarningDescEnd}
                      </p>
                    </div>
                  </div>
                )}

                {/* Raw Status table */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.statusTableTitle}
                  </h3>

                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.colStatus}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colCount}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colShare}</th>
                          <th className="px-2.5 py-1.5 text-center font-bold">{L.colCategory}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colRevenue}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colRevShare}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-medium">
                        {topSlice(byStatus).map((s) => {
                          let badgeClass = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
                          let categoryText = s.category;

                          if (s.category === 'success') {
                            badgeClass = 'bg-blue-50 border border-blue-200 text-blue-700 dark:bg-blue-950/20 dark:border-blue-900/30 dark:text-blue-400';
                            categoryText = L.catSuccess;
                          } else if (s.category === 'in_progress') {
                            badgeClass = 'bg-amber-50 border border-amber-200 text-amber-700 dark:bg-amber-950/20 dark:border-amber-900/30 dark:text-amber-400';
                            categoryText = L.catProgress;
                          } else if (s.category === 'failure') {
                            badgeClass = 'bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400';
                            categoryText = L.catFailure;
                          }

                          return (
                            <tr key={s.status} className="hover:bg-blue-50/10 dark:hover:bg-white/5">
                              <td className="px-2.5 py-1.5 text-gray-900 dark:text-white font-bold capitalize">
                                {s.status}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-700 dark:text-slate-300">
                                {s.count.toLocaleString()}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-500">
                                {s.pct}%
                              </td>
                              <td className="px-2.5 py-1.5 text-center">
                                <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold leading-none capitalize ${badgeClass}`}>
                                  {categoryText}
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-gray-900 dark:text-white font-semibold">
                                {s.revenue !== undefined ? formatMoney(s.revenue) : 'N/A'}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-500">
                                {s.revenue_pct !== undefined ? `${s.revenue_pct}%` : 'N/A'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <TopNote total={byStatus.length} />
                    </table>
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

export default A11OrderStatus;
