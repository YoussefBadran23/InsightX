'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A06 · Geographic Revenue — "Where does revenue come from?"
//
// Dual-layer layout inside a single widget:
//   1. Horizontal Bar Leaderboard — vertical BarChart mapping by_region array.
//      Displays region codes NA, EU, APAC, MENA, LATAM, sorted by revenue.
//      Adds custom tooltips showing Revenue, Cost, and Margin % per region.
//
//   2. Insight summary hero blocks showing:
//      - Top Region (e.g. "NA: 35.0%")
//      - Geographic HHI Concentration (color-coded by risk level).
//
//   3. Portal Drawer: Clicking "View Cities & Trends" slides out a full-width drawer:
//      - Left side: Top 20 cities data table (logistics optimization targeting).
//      - Right side: Stacked AreaChart mapping region_trend.monthly.
//        (Frontend pivots long-format trend data into wide-format dynamically).
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area } from 'recharts';
import { MapPin, X, ArrowUpRight, BarChart3, HelpCircle, Sparkles, TrendingUp, Lightbulb, AlertTriangle, type LucideIcon } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';
export function A06GeographicRevenue() {
  const storeData = useAnalyticsStore((s) => s.modules['a06']) || {};
  const data = storeData;
  const drilldown = storeData;

const REGION_COLORS: Record<string, string> = {
  NA: '#3b82f6',     // blue-500 (platform primary)
  EU: '#10b981',     // emerald-500
  APAC: '#f59e0b',   // amber-500
  MENA: '#8b5cf6',   // violet-500
  LATAM: '#ec4899',  // pink-500
};

const getRegionColor = (reg: string) => REGION_COLORS[reg] || '#64748b';


interface RegionItem {
  region: string;
  revenue: number;
  cost: number;
  orders: number;
  customers: number;
  aov: number;
  pct: number;
  margin_pct: number;
  rank: number;
}

interface CityItem {
  customer_city: string;
  revenue: number;
  cost: number;
  orders: number;
  customers: number;
  aov: number;
  pct: number;
  margin_pct: number;
  rank: number;
}

interface TrendPoint {
  period: string;
  region: string;
  revenue: number;
}


function RegionTooltip({ active, payload, currency }: { active?: boolean; payload?: any[]; currency: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as RegionItem;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white mb-1">
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getRegionColor(p.region) }} />
        {p.region} (Rank #{p.rank})
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div>Revenue: <span className="font-semibold text-gray-900 dark:text-white">{formatMoney(p.revenue)} ({p.pct}%)</span></div>
        <div>Orders: <span className="font-semibold text-gray-900 dark:text-white">{p.orders.toLocaleString()}</span></div>
        <div>Customers: <span className="font-semibold text-gray-900 dark:text-white">{p.customers.toLocaleString()}</span></div>
        <div>AOV: <span className="font-semibold text-gray-900 dark:text-white">{formatMoney(p.aov)}</span></div>
      </div>
    </div>
  );
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const summary = data.summary;
  const byRegion = (data.by_region ?? []) as RegionItem[];
  const byCity = (data.by_city ?? []) as CityItem[];
  const monthlyTrend = (data.region_trend?.monthly ?? []) as TrendPoint[];
  const currency = data.currency || 'USD';
  const aiInsights = (data.insights ?? []) as any[];

  // Translations
  const L = ar
    ? {
        topRegion: 'المنطقة الأكثر نشاطاً',
        concentration: 'التركيز الجغرافي (HHI)',
        viewDetails: 'عرض المدن والاتجاهات',
        drawerTitle: 'المدن والاتجاهات الإقليمية',
        citiesTable: 'أعلى 20 مدينة حسب الإيرادات',
        trendChart: 'تطور المبيعات حسب المناطق الإقليمية شهرياً',
        city: 'المدينة',
        revenue: 'الإيرادات',
        orders: 'الطلبات',
        share: 'الحصة',
        riskDiffuse: 'انتشار متوازن (مخاطر منخفضة)',
        riskModerate: 'تركيز متوسط',
        riskConcentrated: 'تركيز مرتفع (مخاطر عالية)',
        tooltipRegion: 'المنطقة',
        loading: 'جاري التحميل...',
        close: 'إغلاق',
        aiInsights: 'رؤى الذكاء الاصطناعي',
      }
    : {
        topRegion: 'Top Region',
        concentration: 'Geographic Concentration',
        viewDetails: 'View Cities & Trends',
        drawerTitle: 'Cities & Regional Trends',
        citiesTable: 'Top 20 Cities by Revenue',
        trendChart: 'Monthly Regional Revenue Split (Stacked)',
        city: 'City',
        revenue: 'Revenue',
        orders: 'Orders',
        share: 'Share',
        riskDiffuse: 'Diffuse (Low Risk)',
        riskModerate: 'Moderate Concentration',
        riskConcentrated: 'Concentrated (High Risk)',
        tooltipRegion: 'Region',
        loading: 'Loading...',
        close: 'Close',
        aiInsights: 'AI Insights',
      };

  // Resolve HHI Badge Style & Copy
  const hhiLabel = summary.herfindahl_label;
  let hhiBadgeClass = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  let hhiCopy = L.riskModerate;
  if (hhiLabel === 'diffuse') {
    hhiBadgeClass = 'bg-emerald-50 border border-emerald-200 text-emerald-700 dark:bg-emerald-950/20 dark:border-emerald-900/30 dark:text-emerald-400';
    hhiCopy = L.riskDiffuse;
  } else if (hhiLabel === 'moderate') {
    hhiBadgeClass = 'bg-amber-50 border border-amber-200 text-amber-700 dark:bg-amber-950/20 dark:border-amber-900/30 dark:text-amber-400';
    hhiCopy = L.riskModerate;
  } else if (hhiLabel === 'concentrated') {
    hhiBadgeClass = 'bg-rose-50 border border-rose-200 text-rose-700 dark:bg-rose-950/20 dark:border-rose-900/30 dark:text-rose-400';
    hhiCopy = L.riskConcentrated;
  }

  // Pivot trend monthly split from long to wide format
  // Long: { period: 'YYYY-MM', region: 'NA', revenue: float }
  // Wide: { period: 'YYYY-MM', NA: float, EU: float, ... }
  const pivotTrendData = () => {
    const map: Record<string, Record<string, any>> = {};
    monthlyTrend.forEach((item) => {
      if (!map[item.period]) {
        map[item.period] = { period: item.period };
      }
      map[item.period][item.region] = item.revenue;
    });
    return Object.values(map).sort((a, b) => a.period.localeCompare(b.period));
  };

  const trendWideSeries = pivotTrendData();
  const regionsInTrend = Array.from(new Set(monthlyTrend.map((t) => t.region)));

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Hero metrics / Insight summary ── */}
      <div className="flex shrink-0 flex-wrap gap-x-4 gap-y-2 mb-2 items-center justify-between">
        {/* Left: Top Region */}
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.topRegion}
          </span>
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="text-xl font-black text-gray-900 dark:text-white leading-none">
              {summary.top_region?.name || 'N/A'}
            </span>
            <span className="text-xs font-semibold text-blue-500">
              {summary.top_region?.pct ? `${summary.top_region.pct}%` : ''}
            </span>
          </div>
        </div>

        {/* Right: HHI Concentration Label */}
        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.concentration}
          </span>
          <span className={`mt-1 text-[11px] px-2 py-0.5 font-bold rounded-full transition-colors ${hhiBadgeClass}`}>
            {hhiCopy} ({(summary.herfindahl_index_region ?? 0).toFixed(3)})
          </span>
        </div>
      </div>

      {/* ── Horizontal Bar Chart (Revenue by Region Leaderboard) ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={byRegion}
            layout="vertical"
            margin={{ top: 10, right: 30, bottom: 0, left: 10 }}
          >
            <XAxis type="number" hide />
            <YAxis
              dataKey="region"
              type="category"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fontWeight: 'bold', fill: '#94a3b8' }}
              width={yAxisWidth((byRegion ?? []).map((r: any) => r?.region))}
            />
            <Tooltip
              content={<RegionTooltip currency={currency} />}
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
            />
            {/* Horizontal Leaderboard Bars */}
            <Bar
              dataKey="revenue"
              fill="#3b82f6"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Seam / Drill Down Trigger ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <MapPin className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewDetails}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* ── Slide-out Portal Drawer: Cities & Trends ── */}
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
                  <MapPin className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a06" data={storeData} />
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
                  
                  {/* Left Column: Top 20 Cities Table (span 2) */}
                  <div className="lg:col-span-2 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.citiesTable}
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="sticky top-0 bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start font-bold">#</th>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.city}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.orders}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.revenue}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(byCity).map((c, index) => (
                            <tr key={index} className="hover:bg-blue-50/10 dark:hover:bg-white/5">
                              <td className="px-2.5 py-1.5 text-slate-400 tabular-nums">{index + 1}</td>
                              <td className="px-2.5 py-1.5 font-semibold text-gray-800 dark:text-gray-200 truncate max-w-[120px]">{c.customer_city}</td>
                              <td className="px-2.5 py-1.5 text-end text-slate-600 dark:text-slate-300 tabular-nums">
                                {c.orders?.toLocaleString() ?? 0}
                              </td>
                              <td className="px-2.5 py-1.5 text-end font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                                {formatMoney(c.revenue, true)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={byCity.length} />
                      </table>
                    </div>
                  </div>

                  {/* Right Column: Stacked AreaChart Trends (span 3) */}
                  <div className="lg:col-span-3 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.trendChart}
                    </h3>
                    
                    {/* AreaChart container */}
                    <div className="rounded-lg border border-gray-100 dark:border-white/5 p-4 bg-gray-50/50 dark:bg-slate-800/10 h-[clamp(140px,30vh,320px)]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={trendWideSeries}
                          margin={{ top: 10, right: 10, left: 15, bottom: 5 }}
                        >
                          <defs>
                            {regionsInTrend.map((reg) => (
                              <linearGradient key={`grad-${reg}`} id={`grad-${reg}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={getRegionColor(reg)} stopOpacity={0.25} />
                                <stop offset="95%" stopColor={getRegionColor(reg)} stopOpacity={0.01} />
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
                            tickFormatter={(v) => formatMoney(v, true)}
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
                                          {formatMoney(item.value)}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            }}
                          />
                          {/* Stacked Areas dynamically created for present regions */}
                          {regionsInTrend.map((reg) => (
                            <Area
                              key={reg}
                              type="monotone"
                              dataKey={reg}
                              stackId="1"
                              stroke={getRegionColor(reg)}
                              strokeWidth={2}
                              fill={`url(#grad-${reg})`}
                              isAnimationActive={false}
                            />
                          ))}
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Regional Legend key */}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center mt-2">
                      {regionsInTrend.map((reg) => (
                        <div key={reg} className="flex items-center gap-1.5 text-xs font-semibold text-gray-700 dark:text-slate-300">
                          <span className="w-3 h-3 rounded" style={{ backgroundColor: getRegionColor(reg) }} />
                          {reg}
                        </div>
                      ))}
                    </div>
                  </div>

                </div>

                {/* ── AI Insights ── */}
                <div className="mt-6 rounded-xl border border-gray-100 bg-gray-50/40 p-4 dark:border-white/5 dark:bg-white/[0.02]">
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

export default A06GeographicRevenue;
