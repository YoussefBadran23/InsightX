'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A07 · ABC Classification — "Which products drive 80% of revenue?"
//
// Dual-layer layout inside a single widget:
//   1. 3-Bar Contrast Chart — ComposedChart mapping by_tier array.
//      - X-axis represents Tiers A, B, and C.
//      - Thick Bar represents Revenue (mapped to left Y-axis, platform blue).
//      - Contrasting Line represents products_pct (mapped to right Y-axis, dark slate).
//
//   2. Insight summary hero blocks showing:
//      - Tier A Revenue Share & Tier A Product Share.
//      - Conditional badge: green "Optimal Pareto" badge if follows_pareto is true.
//
//   3. Portal Drawer: Clicking "View Inventory Breakdown" slides out a drawer:
//      - VIP List: Top 10 Tier A products (never let these go out of stock).
//      - Dead Stock List: Bottom 10 Tier C products (liquidate or bundle to recoup cash).
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { ClipboardList, X, ShieldCheck, Flame, Trash2, ArrowUpRight, Sparkles, TrendingUp, Lightbulb, AlertTriangle } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, moneyAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';
export function A07AbcClassification() {
  const storeData = useAnalyticsStore((s) => s.modules['a07']) || {};
  const data = storeData;
  const drilldown = storeData;

const PRIMARY_BLUE = '#3b82f6';
const CONTRAST_NAVY = '#1e293b';

interface TierItem {
  tier: string;
  products: number;
  products_pct: number;
  revenue: number;
  revenue_pct: number;
  avg_revenue_per_product: number;
}

interface ProductItem {
  product_id: string;
  name: string | null;
  category: string | null;
  revenue: number;
  orders: number;
  quantity: number;
  rank: number;
  cumulative_pct: number;
  tier: string;
}


// Custom tooltip for ComposedChart
function AbcTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as TierItem;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1.5 border-b border-gray-100 pb-1 dark:border-white/5">
        Tier {p.tier} Products
      </div>
      <div className="space-y-1 text-slate-600 dark:text-slate-300">
        <div>Revenue: <span className="font-semibold text-gray-900 dark:text-white">{formatMoney(p.revenue)} ({p.revenue_pct}%)</span></div>
        <div>Products Count: <span className="font-semibold text-gray-900 dark:text-white">{p.products.toLocaleString()} ({p.products_pct}%)</span></div>
        <div>Avg Revenue/Product: <span className="font-semibold text-blue-600 dark:text-blue-400">{formatMoney(p.avg_revenue_per_product)}</span></div>
      </div>
    </div>
  );
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const summary = data.summary;
  const byTier = (data.by_tier ?? []) as TierItem[];
  const products = (data.products ?? []) as ProductItem[];
  const aiInsights = (data.insights ?? []) as any[];

  // Lists for Drawer
  const vipList = products.filter((p) => p.tier === 'A').slice(0, 10);
  const deadStock = products.filter((p) => p.tier === 'C').slice(-10).reverse();

  // Translations
  const L = ar
    ? {
        revenueShare: 'من الإيرادات',
        productShare: 'من المنتجات',
        optimalPareto: 'باريتو الأمثل',
        viewInventory: 'عرض تفاصيل المخزون',
        vipList: 'قائمة الـ VIP (الفئة A)',
        vipSub: 'أعلى 10 منتجات تحقق 80% من الأرباح - حافظ على توفرها في المخازن دائماً.',
        deadStock: 'المخزون الراكد (الفئة C)',
        deadSub: 'أقل 10 منتجات مبيعاً - قم بتصفيتها أو تجميعها مع منتجات أخرى لاستعادة السيولة.',
        sku: 'رمز المنتج',
        name: 'اسم المنتج',
        category: 'الفئة',
        revenue: 'الإيرادات',
        orders: 'الطلبات',
        rank: 'الترتيب',
        drawerTitle: 'تحليل المخزون ABC وتصفية الراكد',
        close: 'إغلاق',
        from: 'من',
        aiInsights: 'رؤى الذكاء الاصطناعي',
      }
    : {
        revenueShare: 'of Revenue',
        productShare: 'from of Products',
        optimalPareto: 'Optimal Pareto',
        viewInventory: 'View Inventory Breakdown',
        vipList: 'The VIP List (Tier A)',
        vipSub: 'Top 10 Tier A hero products — never let these go out of stock.',
        deadStock: 'The Dead Stock (Tier C)',
        deadSub: 'Bottom 10 Tier C products — liquidate or bundle to recoup cash.',
        sku: 'SKU',
        name: 'Product Name',
        category: 'Category',
        revenue: 'Revenue',
        orders: 'Orders',
        rank: 'Rank',
        drawerTitle: 'ABC Inventory & Dead Stock Breakdown',
        close: 'Close',
        from: 'from',
        aiInsights: 'AI Insights',
      };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Hero metrics / Insight summary ── */}
      <div className="flex shrink-0 flex-wrap gap-x-4 gap-y-2 mb-2 items-center justify-between">
        {/* Left: Tier A Shares */}
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            Tier A Contribution
          </span>
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 mt-0.5">
            <span className="text-xl font-black text-gray-900 dark:text-white leading-none">
              {summary.tier_a?.revenue_pct ? `${summary.tier_a.revenue_pct.toFixed(1)}%` : '80.0%'}
            </span>
            <span className="text-[11px] font-bold text-blue-500">
              {L.revenueShare}
            </span>
            <span className="text-xs text-slate-400 dark:text-slate-500">
              {L.from} {summary.tier_a?.products_pct ? `${summary.tier_a.products_pct.toFixed(1)}%` : '20%'} {L.productShare}
            </span>
          </div>
        </div>

        {/* Right: Optimal Pareto Check Badge */}
        {!!summary.pareto_check?.follows_pareto && (
          <div className="flex flex-col items-end">
            <span className="flex items-center gap-1 text-[11px] px-2 py-0.5 font-bold rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400">
              <ShieldCheck className="h-3 w-3" />
              {L.optimalPareto}
            </span>
          </div>
        )}
      </div>

      {/* ── Composed Chart (Tier Revenue Bar vs Products Share Line) ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={byTier}
            margin={{ top: 10, right: 10, bottom: 0, left: 10 }}
          >
            <XAxis
              dataKey="tier"
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `Tier ${v}`}
              tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }}
            />
            {/* Left Y-Axis for Revenue */}
            <YAxis
              yAxisId="left"
              tickFormatter={(v) => formatMoney(v, true)}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 9, fill: '#94a3b8' }}
              width={moneyAxisWidth((byTier ?? []).map((d: any) => d?.revenue))}
            />
            {/* Right Y-Axis for Product Share */}
            <YAxis
              yAxisId="right"
              orientation="right"
              tickFormatter={(v) => `${v}%`}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 9, fill: '#94a3b8' }}
              width={44}
            />
            <Tooltip
              content={<AbcTooltip />}
              cursor={{ fill: 'currentColor', opacity: 0.03 }}
            />
            {/* Bar: Revenue Share (left axis) */}
            <Bar
              yAxisId="left"
              dataKey="revenue"
              fill={PRIMARY_BLUE}
              radius={[4, 4, 0, 0]}
              maxBarSize={40}
              isAnimationActive={false}
            />
            {/* Line: Products Share % (right axis) */}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="products_pct"
              stroke={CONTRAST_NAVY}
              strokeWidth={2}
              dot={{ r: 3, fill: '#ffffff', stroke: CONTRAST_NAVY, strokeWidth: 1.5 }}
              activeDot={{ r: 5 }}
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
        <ClipboardList className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewInventory}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* ── Slide-out Portal Drawer: VIP & Dead Stock ── */}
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
                  <ClipboardList className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a07" data={storeData} />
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
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                  
                  {/* Left Column: The VIP List (Tier A) */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                      <Flame className="h-4.5 w-4.5" />
                      <h3 className="text-sm font-bold">{L.vipList}</h3>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                      {L.vipSub}
                    </p>
                    <div className="overflow-hidden rounded-lg border border-emerald-100 dark:border-emerald-950/20">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="sticky top-0 bg-emerald-50/50 dark:bg-emerald-950/10 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start">{L.rank}</th>
                            <th className="px-2.5 py-1.5 text-start">{L.sku}</th>
                            <th className="px-2.5 py-1.5 text-start">{L.name}</th>
                            <th className="px-2.5 py-1.5 text-start">{L.category}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.revenue}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-emerald-100/30 dark:divide-emerald-950/10">
                          {topSlice(vipList).map((p) => (
                            <tr key={p.product_id} className="hover:bg-emerald-50/5 dark:hover:bg-emerald-950/5">
                              <td className="px-2.5 py-1.5 font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">#{p.rank}</td>
                              <td className="px-2.5 py-1.5 font-mono text-slate-500 dark:text-slate-400 text-[11px]">{p.product_id}</td>
                              <td className="px-2.5 py-1.5 font-semibold text-gray-800 dark:text-gray-200 truncate max-w-[150px]" title={p.name || ''}>{p.name}</td>
                              <td className="px-2.5 py-1.5 text-slate-500 dark:text-slate-400">{p.category}</td>
                              <td className="px-2.5 py-1.5 text-end font-bold tabular-nums text-gray-900 dark:text-white">
                                {formatMoney(p.revenue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={vipList.length} />
                      </table>
                    </div>
                  </div>

                  {/* Right Column: Dead Stock (Tier C) */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                      <Trash2 className="h-4.5 w-4.5" />
                      <h3 className="text-sm font-bold">{L.deadStock}</h3>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                      {L.deadSub}
                    </p>
                    <div className="overflow-hidden rounded-lg border border-rose-100 dark:border-rose-950/20">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="sticky top-0 bg-rose-50/50 dark:bg-rose-950/10 text-[10px] font-bold text-rose-700 dark:text-rose-400">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start">{L.rank}</th>
                            <th className="px-2.5 py-1.5 text-start">{L.sku}</th>
                            <th className="px-2.5 py-1.5 text-start">{L.name}</th>
                            <th className="px-2.5 py-1.5 text-start">{L.category}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.revenue}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-rose-100/30 dark:divide-rose-950/10">
                          {topSlice(deadStock).map((p) => (
                            <tr key={p.product_id} className="hover:bg-rose-50/5 dark:hover:bg-rose-950/5">
                              <td className="px-2.5 py-1.5 font-bold text-rose-600 dark:text-rose-400 tabular-nums">#{p.rank}</td>
                              <td className="px-2.5 py-1.5 font-mono text-slate-500 dark:text-slate-400 text-[11px]">{p.product_id}</td>
                              <td className="px-2.5 py-1.5 font-semibold text-gray-800 dark:text-gray-200 truncate max-w-[150px]" title={p.name || ''}>{p.name}</td>
                              <td className="px-2.5 py-1.5 text-slate-500 dark:text-slate-400">{p.category}</td>
                              <td className="px-2.5 py-1.5 text-end font-bold tabular-nums text-gray-900 dark:text-white">
                                {formatMoney(p.revenue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={deadStock.length} />
                      </table>
                    </div>
                  </div>

                </div>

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

export default A07AbcClassification;
