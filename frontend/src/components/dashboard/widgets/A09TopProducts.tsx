'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A09 · Top Products — "What sells best?"
//
// Dual-layer layout inside a single widget:
//   1. Interactive Leaderboard — vertical BarChart mapping product performance.
//      - X-axis represents the metric value (Revenue, Margin, or Volume/Qty).
//      - Y-axis represents the product name (truncated to avoid clipping).
//      - Toggling tabs switches the dataset and changes bar colors natively.
//
//   2. Insight summary hero block showing:
//      - #1 Product by Revenue (e.g. "Logitech Pulse Cameras Max")
//      - Total sales and profit margin percentage beneath it.
//
//   3. Portal Drawer: Clicking "View Full Leaderboard" slides out a full drawer:
//      - Contains a rich CRM-like table displaying all products and deep retail metrics.
//      - Has a dedicated tab for the "Delist Candidates" list.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { Package, X, ArrowUpRight, TrendingUp, DollarSign, Percent, BarChart3, HelpCircle, Trash2, Layers, Sparkles, Lightbulb, AlertTriangle } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';
export function A09TopProducts() {
  const storeData = useAnalyticsStore((s) => s.modules['a09']) || {};
  const data = storeData;
  const drilldown = storeData;

interface ProductItem {
  product_id: string;
  name: string;
  category: string;
  brand: string;
  revenue: number;
  orders: number;
  unique_customers: number;
  aov: number;
  quantity?: number;
  avg_unit_price?: number;
  cost?: number;
  margin?: number;
  margin_pct?: number;
  first_sale?: string;
  last_sale?: string;
  days_active?: number;
}


// Custom tooltip for Main Leaderboard
function ProductTooltip({
  active,
  payload,
  currency,
  metric,
}: {
  active?: boolean;
  payload?: any[];
  currency: string;
  metric: 'revenue' | 'margin' | 'volume';
}) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as ProductItem;
  
  const metricLabels = {
    revenue: { label: 'Revenue', val: formatMoney(p.revenue) },
    margin: { 
      label: 'Margin', 
      val: `${formatMoney(p.margin ?? 0)} (${p.margin_pct ?? 0}%)` 
    },
    volume: { label: 'Units Sold', val: (p.quantity ?? 0).toLocaleString() }
  };

  const current = metricLabels[metric];

  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1.5 truncate max-w-[200px]">
        {p.name}
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div>SKU: <span className="font-semibold text-gray-900 dark:text-white">{p.product_id}</span></div>
        <div>Brand: <span className="font-semibold text-gray-900 dark:text-white">{p.brand}</span></div>
        <div>Category: <span className="font-semibold text-gray-900 dark:text-white">{p.category}</span></div>
        <div className="mt-1 border-t border-gray-100 pt-1 dark:border-white/5 font-bold flex items-center justify-between gap-4">
          <span className="text-slate-500">{current.label}:</span>
          <span className="text-blue-600 dark:text-blue-400">{current.val}</span>
        </div>
      </div>
    </div>
  );
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'revenue' | 'margin' | 'volume'>('revenue');
  const [drawerTab, setDrawerTab] = useState<'top' | 'delist'>('top');

  const summary = data.summary;
  const currency = data.currency || 'USD';

  // Metrics lists
  const topByRevenue = (data.top_by_revenue ?? []) as ProductItem[];
  const topByMargin = (data.top_by_margin ?? []) as ProductItem[];
  const topByVolume = (data.top_by_quantity ?? []) as ProductItem[];
  const bottomByRevenue = (data.bottom_by_revenue ?? []) as ProductItem[];
  const aiInsights = (data.insights ?? []) as any[];

  // Select metric config
  const metricConfigs = {
    revenue: {
      data: topByRevenue.slice(0, 10),
      color: '#3b82f6',
      dataKey: 'revenue'
    },
    margin: {
      data: topByMargin.slice(0, 10),
      color: '#10b981',
      dataKey: 'margin'
    },
    volume: {
      data: topByVolume.slice(0, 10),
      color: '#6366f1',
      dataKey: 'quantity'
    }
  };

  const activeConfig = metricConfigs[activeTab];

  // Translations
  const L = ar
    ? {
        revenueLeader: 'متصدر الإيرادات',
        viewLeaderboard: 'عرض جدول الصدارة الكامل',
        drawerTitle: 'أداء كتالوج المنتجات',
        tabRevenue: 'بالإيرادات',
        tabMargin: 'بالهامش',
        tabVolume: 'بالكمية',
        colRank: 'الترتيب',
        colProduct: 'المنتج',
        colCategory: 'الفئة',
        colRevenue: 'الإيرادات',
        colOrders: 'الطلبات',
        colCustomers: 'العملاء',
        colAOV: 'متوسط الطلب',
        colMargin: 'هامش الربح',
        colDaysActive: 'أيام النشاط',
        colVelocity: 'سرعة المبيعات',
        tabTopPerformers: 'أفضل المنتجات أداءً',
        tabDelistCandidates: 'مرشحو الحذف (الراكدة)',
        candidatesIntro: 'المنتجات التي تم إدراجها لفترة طويلة وحققت إيرادات منخفضة جداً. يُنصح بتسييلها لتوفير مساحة التخزين ورأس المال.',
        daysLabel: 'يوم',
        unitDay: 'وحدة/يوم',
        marginLabel: 'هامش',
        loading: 'جاري التحميل...',
        aiInsights: 'رؤى الذكاء الاصطناعي',
      }
    : {
        revenueLeader: 'Revenue Leader',
        viewLeaderboard: 'View Full Leaderboard',
        drawerTitle: 'Product Catalogue Performance',
        tabRevenue: 'By Revenue',
        tabMargin: 'By Margin',
        tabVolume: 'By Volume',
        colRank: '#',
        colProduct: 'Product',
        colCategory: 'Category',
        colRevenue: 'Revenue',
        colOrders: 'Orders',
        colCustomers: 'Buyers',
        colAOV: 'AOV',
        colMargin: 'Margin %',
        colDaysActive: 'Days Active',
        colVelocity: 'Sales Velocity',
        tabTopPerformers: 'Top Performers',
        tabDelistCandidates: 'Delist Candidates',
        candidatesIntro: 'Inactive products generating low revenue relative to active days. Liquidate to clear shelf space and free up working capital.',
        daysLabel: 'days',
        unitDay: 'qty/day',
        marginLabel: 'margin',
        loading: 'Loading...',
        aiInsights: 'AI Insights',
      };

  // Top revenue product for Hero Info
  const topProduct = topByRevenue[0];

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Header Segmented Controls & Hero Info ── */}
      <div className="flex shrink-0 flex-col gap-2.5">
        
        {/* Toggle tabs */}
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 pb-2">
          <div className="flex rounded-lg bg-gray-100/80 p-0.5 dark:bg-white/5">
            {(['revenue', 'margin', 'volume'] as const).map((t) => {
              const isActive = activeTab === t;
              const labels = { revenue: L.tabRevenue, margin: L.tabMargin, volume: L.tabVolume };
              return (
                <button
                  key={t}
                  onClick={() => setActiveTab(t)}
                  className={`rounded-md px-2.5 py-1 text-[10px] font-bold transition-all ${
                    isActive
                      ? 'bg-white text-gray-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-500 hover:text-gray-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {labels[t]}
                </button>
              );
            })}
          </div>

          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
            {activeTab === 'revenue' ? L.tabRevenue : activeTab === 'margin' ? L.tabMargin : L.tabVolume}
          </span>
        </div>

        {/* Hero #1 product */}
        {topProduct && (
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
              {L.revenueLeader}
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5 truncate">
              <span className="text-sm font-extrabold text-gray-900 dark:text-white truncate max-w-[220px]">
                {topProduct.name}
              </span>
              <span className="text-xs font-semibold text-blue-500 whitespace-nowrap">
                {formatMoney(topProduct.revenue, true)}
              </span>
              <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap">
                ({topProduct.margin_pct}% {L.marginLabel})
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── Leaderboard Vertical Bar Chart ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={activeConfig.data}
            layout="vertical"
            margin={{ top: 5, right: 10, bottom: 0, left: 0 }}
          >
            <XAxis type="number" hide />
            <YAxis
              dataKey="name"
              type="category"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 9, fontWeight: 'semibold', fill: '#94a3b8' }}
              tickFormatter={(v) => (v && v.length > 25 ? `${v.slice(0, 23)}...` : v)}
              width={yAxisWidth((activeConfig.data ?? []).map((r: any) => r?.name))}
            />
            <Tooltip
              content={<ProductTooltip currency={currency} metric={activeTab} />}
              cursor={{ fill: 'currentColor', opacity: 0.03 }}
            />
            <Bar
              dataKey={activeConfig.dataKey}
              fill={activeConfig.color}
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            >
              {activeConfig.data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={activeConfig.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── View Full Leaderboard Button ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Package className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewLeaderboard}</span>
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
              <div dir="ltr" className="flex h-full flex-col overflow-hidden">
              
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Package className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a09" data={storeData} />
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
                
                {/* Table Type Tabs */}
                <div className="flex border-b border-gray-100 dark:border-white/5 mb-4 gap-3">
                  <button
                    onClick={() => setDrawerTab('top')}
                    className={`flex items-center gap-1.5 pb-2.5 text-sm font-bold border-b-2 transition-all ${
                      drawerTab === 'top'
                        ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                        : 'border-transparent text-slate-400 hover:text-gray-700 dark:hover:text-white'
                    }`}
                  >
                    <Layers className="h-4 w-4" />
                    <span>{L.tabTopPerformers}</span>
                  </button>
                  <button
                    onClick={() => setDrawerTab('delist')}
                    className={`flex items-center gap-1.5 pb-2.5 text-sm font-bold border-b-2 transition-all ${
                      drawerTab === 'delist'
                        ? 'border-red-500 text-red-600 dark:text-red-400'
                        : 'border-transparent text-slate-400 hover:text-gray-700 dark:hover:text-white'
                    }`}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>{L.tabDelistCandidates}</span>
                  </button>
                </div>

                {/* Main Table view */}
                {drawerTab === 'top' ? (
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.colRank}</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.colProduct}</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.colCategory}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colRevenue}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colOrders}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colCustomers}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colAOV}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colMargin}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colDaysActive}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.colVelocity}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-medium">
                        {topSlice(topByRevenue).map((p, index) => {
                          const velocity = p.quantity && p.days_active && p.days_active > 0
                            ? (p.quantity / p.days_active).toFixed(2)
                            : 'N/A';

                          return (
                            <tr key={p.product_id} className="hover:bg-blue-50/10 dark:hover:bg-white/5">
                              <td className="px-2.5 py-1.5 text-slate-400 tabular-nums">{index + 1}</td>
                              <td className="px-2.5 py-1.5 text-gray-900 dark:text-white font-semibold">
                                <div className="truncate max-w-[200px]" title={p.name}>{p.name}</div>
                                <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">{p.product_id}</div>
                              </td>
                              <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300">{p.category}</td>
                              <td className="px-2.5 py-1.5 text-end font-semibold text-gray-900 dark:text-white tabular-nums">
                                {formatMoney(p.revenue)}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{p.orders.toLocaleString()}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{p.unique_customers.toLocaleString()}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{formatMoney(p.aov)}</td>
                              <td className="px-2.5 py-1.5 text-end font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {p.margin_pct ? `${p.margin_pct}%` : 'N/A'}
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                {p.days_active ? `${p.days_active} ${L.daysLabel}` : 'N/A'}
                              </td>
                              <td className="px-2.5 py-1.5 text-end font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                                {velocity !== 'N/A' ? `${velocity} ${L.unitDay}` : 'N/A'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <TopNote total={topByRevenue.length} />
                    </table>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {/* Intro warnings */}
                    <div className="rounded-lg border border-red-100 bg-red-50/50 p-4 dark:border-red-950/20 dark:bg-red-950/5 text-xs text-red-700 dark:text-red-400">
                      <h4 className="font-bold flex items-center gap-1.5 mb-1 text-sm">
                        <Trash2 className="h-4.5 w-4.5" />
                        {L.tabDelistCandidates}
                      </h4>
                      <p>{L.candidatesIntro}</p>
                    </div>

                    {/* Roster candidate table */}
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.colRank}</th>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.colProduct}</th>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.colCategory}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.colRevenue}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.colOrders}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.colMargin}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.colDaysActive}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.colVelocity}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5 font-medium">
                          {topSlice(bottomByRevenue).map((p, index) => {
                            const velocity = p.quantity && p.days_active && p.days_active > 0
                              ? (p.quantity / p.days_active).toFixed(4)
                              : 'N/A';

                            return (
                              <tr key={p.product_id} className="hover:bg-red-50/10 dark:hover:bg-red-500/5">
                                <td className="px-2.5 py-1.5 text-slate-400 tabular-nums">{index + 1}</td>
                                <td className="px-2.5 py-1.5 text-gray-900 dark:text-white font-semibold">
                                  <div className="truncate max-w-[200px]" title={p.name}>{p.name}</div>
                                  <div className="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">{p.product_id}</div>
                                </td>
                                <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-300">{p.category}</td>
                                <td className="px-2.5 py-1.5 text-end font-bold text-red-600 dark:text-red-400 tabular-nums">
                                  {formatMoney(p.revenue)}
                                </td>
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{p.orders.toLocaleString()}</td>
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{p.margin_pct ? `${p.margin_pct}%` : 'N/A'}</td>
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                  {p.days_active ? `${p.days_active} ${L.daysLabel}` : 'N/A'}
                                </td>
                                <td className="px-2.5 py-1.5 text-end font-semibold text-slate-500 tabular-nums">
                                  {velocity !== 'N/A' ? `${velocity} ${L.unitDay}` : 'N/A'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      <TopNote total={bottomByRevenue.length} />
                      </table>
                    </div>
                  </div>
                )}

                {/* ── AI Insights ── */}
                <div className="mt-8 rounded-xl border border-gray-100 bg-gray-50/40 p-4 dark:border-white/5 dark:bg-white/[0.02]">
                  <DrawerInsights insights={storeData.insights} data={storeData} />
                              
              
              
              
              </div>
              </div>
              </div>
              </div>
              </div>
          ,document.body
        )
      }
    </div>
  );
}

export default A09TopProducts;
