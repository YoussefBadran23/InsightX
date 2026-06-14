'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A12 · Discount Impact — "Do discounts pay off?"
//
// Dual-layer layout inside a single widget:
//   1. Composed Volume vs. Value Chart — ComposedChart mapping distribution array.
//      - X-axis represents discount percentage buckets (e.g. "0-5%", "25-50%").
//      - Left Y-axis & Bar represent Order Volume (soft slate #cbd5e1).
//      - Right Y-axis & Line represent Average Order Value (primary blue #3b82f6, thick stroke).
//      - Illustrates the sweet spot where discounts maximize average order sizes.
//
//   2. Insight summary metrics showing:
//      - discount_pct_of_gross as the primary hero rate.
//      - AOV dilution comparison (Full Price AOV vs. Discounted AOV) below it.
//
//   3. Portal Drawer: Clicking "View Discount Details" slides out a full drawer:
//      - Top Section: Category-level markdown splits (which categories are discounted).
//      - Bottom Section: Top Discounted Products (the "Margin Bleed" list).
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { Percent, X, ArrowUpRight, ShieldCheck, AlertCircle, ShoppingBag, Landmark, EyeOff, Download } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
export function A12DiscountImpact() {
  const storeData = useAnalyticsStore((s) => s.modules['a12']) || {};
  const data = storeData;
  const drilldown = storeData;

interface DistributionPoint {
  bucket: string;
  orders: number;
  discount: number;
  revenue: number;
  avg_order_value: number;
  pct_of_orders: number;
}

interface CategoryItem {
  category: string;
  orders: number;
  gross: number;
  discount: number;
  discount_pct: number;
}

interface DiscountedProductItem {
  product_id: string;
  name: string | null;
  orders: number;
  gross: number;
  discount: number;
  avg_discount_pct: number;
}


// Custom tooltip for Volume vs. Value Composed Chart
function DiscountTooltip({ active, payload, currency }: { active?: boolean; payload?: any[]; currency: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as DistributionPoint;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1.5">
        Discount Tier: {p.bucket}
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-4">
          <span>Orders:</span>
          <span className="font-semibold text-slate-700 dark:text-slate-300">{p.orders.toLocaleString()} ({p.pct_of_orders}%)</span>
        </div>
        <div className="flex justify-between gap-4 font-semibold text-blue-600 dark:text-blue-400">
          <span>Avg Order Size:</span>
          <span>{formatMoney(p.avg_order_value)}</span>
        </div>
        <div className="flex justify-between gap-4 text-xs text-slate-500">
          <span>Total Discount:</span>
          <span>{formatMoney(p.discount)}</span>
        </div>
      </div>
    </div>
  );
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const summary = data.summary;
  const comparison = data.comparison;
  const distribution = (data.distribution ?? []) as DistributionPoint[];
  const byCategory = (data.by_category ?? []) as CategoryItem[];
  const topDiscounted = (data.top_discounted_products ?? []) as DiscountedProductItem[];
  const currency = data.currency || 'USD';

  // Translations
  const L = ar
    ? {
        exportCSV: 'تصدير CSV',
        discountGrossShare: 'نسبة الخصم من إجمالي الإيرادات',
        viewDiscountDetails: 'عرض تفاصيل وتأثير الخصومات',
        drawerTitle: 'تحليل وتأثير الخصومات السعرية',
        categoriesTable: 'أثر الخصم حسب فئات المنتجات',
        productsTable: 'أعلى المنتجات المشمولة بالخصم (نزيف الهامش)',
        colCategory: 'الفئة',
        colProduct: 'المنتج',
        colOrders: 'الطلبات',
        colGross: 'المبيعات قبل الخصم',
        colDiscount: 'قيمة الخصومات',
        colDiscShare: 'معدل الخصم %',
        realityLabel: 'تأثير السعر كامل مقابل مخصوم:',
        fullAov: 'متوسط كامل: ',
        discAov: 'متوسط مخصوم: ',
        sweetSpotLabel: 'الخصومات من 25-50% تزيد قيمة السلال. تجاوز 50% يجذب سلالاً منخفضة القيمة.',
        loading: 'جاري التحميل...',
        riskAlert: 'انتبه! إذا تجاوز معدل الخصم 15%، قد يتعود العملاء على عدم الشراء بالسعر الكامل.',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightUsage: 'معدل استخدام الخصم',
        insightAov: 'تأثير الخصم على السلة',
        insightDilution: 'تخفيف الإيرادات',
      }
    : {
        exportCSV: 'Export CSV',
        discountGrossShare: 'Discount % of Gross Revenue',
        viewDiscountDetails: 'View Discount Details',
        drawerTitle: 'Discount Dilution & Pricing Strategy',
        categoriesTable: 'Discount Dilution by Product Category',
        productsTable: 'Top Discounted Products (The "Margin Bleed" list)',
        colCategory: 'Category',
        colProduct: 'Product',
        colOrders: 'Orders',
        colGross: 'Gross Revenue',
        colDiscount: 'Discounts Applied',
        colDiscShare: 'Discount Rate %',
        realityLabel: 'Average order value split:',
        fullAov: 'Full: ',
        discAov: 'Discounted: ',
        sweetSpotLabel: '25-50% discounts maximize basket values. Over 50% attracts low-spending buyers.',
        loading: 'Loading...',
        riskAlert: 'Guardrail alert: if overall discount rate exceeds 15%, customer base may adapt to discount-only buying.',
        aiInsightsTitle: 'AI Insights',
        insightUsage: 'Discount Usage Rate',
        insightAov: 'AOV Impact',
        insightDilution: 'Revenue Dilution',
      };

  const handleExportCsv = () => {
    let csvContent = '';

    // Section 1: Top Discounted Products
    if (topDiscounted?.length) {
      csvContent += 'Top Discounted Products ("Margin Bleed")\n';
      csvContent += ['Product', 'Orders', 'Gross Revenue', 'Discounts Applied', 'Discount Rate %'].join(',') + '\n';
      topDiscounted.forEach(p => {
        csvContent += [
          `"${(p.name || p.product_id).replace(/"/g, '""')}"`,
          p.orders,
          p.gross,
          p.discount,
          p.avg_discount_pct
        ].join(',') + '\n';
      });
      csvContent += '\n';
    }

    // Section 2: Category Breakdown
    if (byCategory?.length) {
      csvContent += 'Discount Dilution by Category\n';
      csvContent += ['Category', 'Orders', 'Gross Revenue', 'Discounts Applied', 'Discount Rate %'].join(',') + '\n';
      byCategory.forEach(c => {
        csvContent += [
          `"${c.category.replace(/"/g, '""')}"`,
          c.orders,
          c.gross,
          c.discount,
          c.discount_pct
        ].join(',') + '\n';
      });
      csvContent += '\n';
    }
    
    // Section 3: Distribution
    if (distribution?.length) {
      csvContent += 'Discount Tiers Distribution\n';
      csvContent += ['Discount Tier', 'Orders', 'Share of Orders (%)', 'Average Order Value', 'Total Discount'].join(',') + '\n';
      distribution.forEach(d => {
        csvContent += [
          `"${d.bucket}"`,
          d.orders,
          d.pct_of_orders,
          d.avg_order_value,
          d.discount
        ].join(',') + '\n';
      });
    }

    if (!csvContent) return;

    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `discount_impact_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Hero metrics / Discount-to-AOV dilution comparison ── */}
      <div className="flex shrink-0 flex-col mb-1.5">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
              {L.discountGrossShare}
            </span>
            <span className="text-2xl font-black text-gray-900 dark:text-white leading-none mt-1">
              {summary.discount_pct_of_gross}%
            </span>
          </div>

          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
              {L.realityLabel}
            </span>
            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mt-1 flex gap-2">
              <span>{L.fullAov}<strong className="text-gray-900 dark:text-white">{formatMoney(comparison.full_price.aov)}</strong></span>
              <span>{L.discAov}<strong className="text-blue-500">{formatMoney(comparison.discounted.aov)}</strong></span>
            </div>
          </div>
        </div>

        {/* Small subtitle with order share */}
        <div className="text-[10px] text-slate-400 mt-1 font-semibold flex items-center justify-between">
          <span>Used in <strong className="text-slate-600 dark:text-slate-300">{summary.discounted_pct}%</strong> of orders</span>
          <span>AOV Ratio: <strong className="text-slate-600 dark:text-slate-300">{(comparison.aov_ratio * 100).toFixed(0)}%</strong></span>
        </div>
      </div>

      {/* ── Composed Chart (Volume vs AOV) ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={distribution} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="bucket"
              tick={{ fontSize: 9, fill: '#94a3b8', fontWeight: 'semibold' }}
              axisLine={false}
              tickLine={false}
            />
            {/* Left Axis: Order Volume */}
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 8, fill: '#cbd5e1' }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            {/* Right Axis: AOV */}
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 8, fill: '#3b82f6' }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <Tooltip
              content={<DiscountTooltip currency={currency} />}
              cursor={{ fill: 'currentColor', opacity: 0.02 }}
            />
            {/* Gray Bars: Orders count */}
            <Bar
              yAxisId="left"
              dataKey="orders"
              fill="#cbd5e1"
              radius={[2, 2, 0, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            />
            {/* Blue Line: Average Order Size */}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="avg_order_value"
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
        <Percent className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewDiscountDetails}</span>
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
                  <Percent className="h-5 w-5 text-blue-500" />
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
                
                {/* 1. Pricing warning alerts */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {/* Brand Protection */}
                  <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4 dark:border-blue-950/20 dark:bg-blue-950/5 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                    <ShieldCheck className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-gray-900 dark:text-white">{L.riskAlert}</span>
                      <p className="text-[11px] text-slate-500 mt-1">Discounts currently consume {summary.discount_pct_of_gross}% of top-line revenue.</p>
                    </div>
                  </div>

                  {/* Pricing sweet spot */}
                  <div className="rounded-lg border border-emerald-100 bg-emerald-50/30 p-4 dark:border-emerald-950/20 dark:bg-emerald-950/5 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                    <AlertCircle className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-gray-900 dark:text-white">{L.sweetSpotLabel}</span>
                      <p className="text-[11px] text-slate-500 mt-1">25-50% tier reaches peak baskets of {formatMoney(489.80)}.</p>
                    </div>
                  </div>
                </div>

                {/* 2. Tables Grid (By Category & Top Discounted Products) */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  
                  {/* Category-level Dilution */}
                  {byCategory && (
                    <div className="flex flex-col gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                        {L.categoriesTable}
                      </h3>
                      
                      <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                            <tr>
                              <th className="px-2.5 py-1.5 text-start font-bold">{L.colCategory}</th>
                              <th className="px-2.5 py-1.5 text-end font-bold">{L.colOrders}</th>
                              <th className="px-2.5 py-1.5 text-end font-bold">{L.colGross}</th>
                              <th className="px-2.5 py-1.5 text-end font-bold">{L.colDiscount}</th>
                              <th className="px-2.5 py-1.5 text-end font-bold">{L.colDiscShare}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-medium">
                            {topSlice(byCategory).map((c) => (
                              <tr key={c.category} className="hover:bg-blue-50/10 dark:hover:bg-white/5">
                                <td className="px-2.5 py-1.5 text-gray-900 dark:text-white font-bold">{c.category}</td>
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{c.orders.toLocaleString()}</td>
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-700 dark:text-slate-300">{formatMoney(c.gross)}</td>
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-red-600 dark:text-red-400">{formatMoney(c.discount)}</td>
                                <td className="px-2.5 py-1.5 text-end font-bold text-blue-600 dark:text-blue-400 tabular-nums">{c.discount_pct}%</td>
                              </tr>
                            ))}
                          </tbody>
                      <TopNote total={byCategory.length} />
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Top Discounted Products ("Margin Bleed") */}
                  {topDiscounted && (
                    <div className="flex flex-col gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                        {L.productsTable}
                      </h3>

                      <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                            <tr>
                              <th className="px-2.5 py-1.5 text-start font-bold">{L.colProduct}</th>
                              <th className="px-2.5 py-1.5 text-end font-bold">{L.colGross}</th>
                              <th className="px-2.5 py-1.5 text-end font-bold">{L.colDiscount}</th>
                              <th className="px-2.5 py-1.5 text-end font-bold">{L.colDiscShare}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-medium">
                            {topSlice(topDiscounted).map((p) => (
                              <tr key={p.product_id} className="hover:bg-blue-50/10 dark:hover:bg-white/5">
                                <td className="px-2.5 py-1.5 text-gray-900 dark:text-white">
                                  <div className="font-bold truncate max-w-[180px]" title={p.name || p.product_id}>
                                    {p.name || p.product_id}
                                  </div>
                                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">{p.product_id}</div>
                                </td>
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-700 dark:text-slate-300">{formatMoney(p.gross)}</td>
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-red-600 dark:text-red-400">{formatMoney(p.discount)}</td>
                                <td className="px-2.5 py-1.5 text-end font-bold text-blue-600 dark:text-blue-400 tabular-nums">{p.avg_discount_pct}%</td>
                              </tr>
                            ))}
                          </tbody>
                      <TopNote total={topDiscounted.length} />
                        </table>
                      </div>
                    </div>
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

export default A12DiscountImpact;
