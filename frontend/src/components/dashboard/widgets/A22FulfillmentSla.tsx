'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ReferenceLine } from 'recharts';
import { PackageX, X, ArrowUpRight, AlertTriangle, Clock, Download, ShieldCheck } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';

interface DistributionBucket {
  bucket: string;
  orders: number;
  pct: number;
}

interface WorstOrder {
  delivery_days: number;
  order_date?: string;
  region?: string;
  country?: string;
  product_id?: string;
  name?: string;
  status?: string;
}

const A22FulfillmentSla = () => {
  const storeData = useAnalyticsStore((s) => s.modules['a22']) || {};
  const data = storeData;

  const { language } = useUiStore();
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  if (!data || !data.summary) {
    return (
      <div className="flex h-full min-h-[300px] items-center justify-center text-sm text-slate-400">
        Loading fulfillment data...
      </div>
    );
  }

  const summary = data.summary;
  const distribution = (data.distribution || []) as DistributionBucket[];
  const worstOrders = (data.worst_orders || []) as WorstOrder[];

  const L = ar
    ? {
        title: 'اتفاقية مستوى خدمة الإيفاء',
        onTimeRate: 'نسبة التسليم في الموعد',
        avgDelivery: 'متوسط وقت التوصيل',
        viewRoster: 'عرض أسوأ الطلبات تأخيراً',
        drawerTitle: 'الطلبات المتأخرة',
        drawerSubtitle: 'الطلبات التي استغرقت أطول فترة توصيل.',
        bucket: 'المدة',
        ordersCount: 'عدد الطلبات',
        product: 'المنتج',
        region: 'المنطقة',
        status: 'الحالة',
        orderDate: 'تاريخ الطلب',
        deliveryDays: 'أيام التوصيل',
        distributionChart: 'توزيع فترات التوصيل',
        exportCSV: 'تصدير CSV',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightSla: 'الامتثال للخدمة',
        insightAvg: 'متوسط الأداء',
        insightOutliers: 'الحالات الشاذة',
      }
    : {
        title: 'Fulfillment SLA',
        onTimeRate: 'SLA Compliance',
        avgDelivery: 'Avg Delivery Time',
        viewRoster: 'View Worst Delays',
        drawerTitle: 'Delivery Delays',
        drawerSubtitle: 'Orders with the longest fulfillment times.',
        bucket: 'Duration',
        ordersCount: 'Orders',
        product: 'Product',
        region: 'Region',
        status: 'Status',
        orderDate: 'Order Date',
        deliveryDays: 'Delivery Days',
        distributionChart: 'Delivery Time Distribution',
        exportCSV: 'Export CSV',
        aiInsightsTitle: 'AI Insights',
        insightSla: 'SLA Compliance',
        insightAvg: 'Average Performance',
        insightOutliers: 'Outliers',
      };

  const handleExportCsv = () => {
    let csvContent = '';

    if (distribution.length) {
      csvContent += 'Delivery Distribution\n';
      csvContent += ['Bucket', 'Orders', 'Percent'].join(',') + '\n';
      distribution.forEach(b => {
        csvContent += `"${b.bucket}",${b.orders},${b.pct}\n`;
      });
      csvContent += '\n';
    }

    if (worstOrders.length) {
      csvContent += 'Worst Delays\n';
      csvContent += ['Delivery Days', 'Order Date', 'Region', 'Country', 'Product', 'Product ID', 'Status'].join(',') + '\n';
      worstOrders.forEach(w => {
        csvContent += `${w.delivery_days},"${w.order_date || ''}","${w.region || ''}","${w.country || ''}","${w.name || w.product_id || ''}","${w.product_id || ''}","${w.status || ''}"\n`;
      });
    }

    if (!csvContent) return;
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `fulfillment_sla_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* --- Summary section --- */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.onTimeRate}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 leading-none">
              {summary.sla_compliance_pct}%
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.avgDelivery}
          </span>
          <span className="text-lg font-black text-blue-600 dark:text-blue-400 leading-none mt-0.5">
            {summary.avg_delivery_days} {ar ? 'أيام' : 'days'}
          </span>
        </div>
      </div>

      {/* --- Distribution Bar Chart --- */}
      <div className="relative min-h-[160px] flex-1 w-full my-1 rounded-lg border border-gray-100 dark:border-white/5 p-2 bg-gray-50/50 dark:bg-slate-800/10">
        <span className="text-[9px] uppercase font-bold text-slate-400 dark:text-slate-500 mb-2 block text-center">
          {L.distributionChart}
        </span>
        <ResponsiveContainer width="100%" height="85%">
          <BarChart
            data={distribution}
            margin={{ top: 10, right: 0, bottom: 0, left: 0 }}
          >
            <XAxis 
              dataKey="bucket" 
              tick={{ fontSize: 10, fill: '#94a3b8' }} 
              axisLine={false} 
              tickLine={false} 
            />
            <YAxis 
              tick={{ fontSize: 10, fill: '#94a3b8' }} 
              axisLine={false} 
              tickLine={false} 
            />
            <Tooltip 
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as DistributionBucket;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-1.5">{p.bucket}</div>
                    <div className="space-y-1 text-slate-600 dark:text-slate-300">
                      <div className="flex justify-between gap-4">
                        <span>{L.ordersCount}:</span>
                        <span className="font-semibold text-gray-900 dark:text-white">{p.orders.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span>Percent:</span>
                        <span className="font-semibold text-gray-900 dark:text-white">{p.pct}%</span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            <Bar dataKey="orders" radius={[2, 2, 0, 0]} isAnimationActive={false}>
              {distribution.map((entry, index) => {
                // Color items > 7 days red, <= 7 days green. (SLA Threshold)
                const isLate = entry.bucket.includes('week') || entry.bucket.includes('month');
                return <Cell key={`cell-${index}`} fill={isLate ? '#f43f5e' : '#10b981'} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* --- Action Trigger --- */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
        <span>{L.viewRoster}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* --- Slide-out Portal Drawer --- */}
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
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 dark:bg-red-500/10">
                    <AlertTriangle className="h-5 w-5 text-red-500" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-900 dark:text-white">
                      {L.drawerTitle}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {L.drawerSubtitle}
                    </p>
                  </div>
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

              {/* Content */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0 bg-slate-50/50 dark:bg-transparent">
                <div className="rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#1c222e] overflow-hidden">
                  <div className="overflow-hidden">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-gray-50 dark:bg-white/5 text-xs uppercase text-slate-500 dark:text-slate-400 font-bold border-b border-gray-200 dark:border-white/10">
                        <tr>
                          <th className="px-2.5 py-1.5 text-center">{L.deliveryDays}</th>
                          <th className="px-2.5 py-1.5">{L.orderDate}</th>
                          <th className="px-2.5 py-1.5">{L.product}</th>
                          <th className="px-2.5 py-1.5">{L.region}</th>
                          <th className="px-2.5 py-1.5 text-right">{L.status}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(worstOrders).map((order, idx) => (
                          <tr key={idx} className="hover:bg-red-50/30 dark:hover:bg-red-500/5 transition-colors">
                            <td className="px-2.5 py-1.5 text-center">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700 dark:bg-red-500/20 dark:text-red-400">
                                <Clock className="w-3 h-3" />
                                {order.delivery_days} {ar ? 'أيام' : 'days'}
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300 tabular-nums">
                              {order.order_date || 'N/A'}
                            </td>
                            <td className="px-2.5 py-1.5">
                              <span className="block font-medium text-gray-900 dark:text-white">
                                {order.name || order.product_id || 'N/A'}
                              </span>
                              {order.name && order.product_id && order.name !== order.product_id && (
                                <span className="block text-[10px] text-slate-400 dark:text-slate-500">{order.product_id}</span>
                              )}
                            </td>
                            <td className="px-2.5 py-1.5">
                              <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-[11px] font-bold tracking-wide uppercase text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                {order.region || 'N/A'}
                                {order.country ? `, ${order.country}` : ''}
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 text-right text-slate-600 dark:text-slate-400">
                              {order.status || 'N/A'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={worstOrders.length} />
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
};

export default A22FulfillmentSla;
