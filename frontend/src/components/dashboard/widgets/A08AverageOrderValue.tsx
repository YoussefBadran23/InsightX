'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A08 · Average Order Value — "Are baskets getting bigger or smaller?"
//
// Dual-layer layout inside a single widget:
//   1. Gradient Area Chart — Recharts AreaChart mapping by_period.monthly array.
//      - X-axis represents the monthly periods (e.g. "2025-09").
//      - Y-axis represents the monthly average order value.
//      - Line uses primary blue with a strokeWidth of 3 and smooth monotone curvature.
//      - Area uses platform blue fading to 0 opacity.
//
//   2. Insight summary hero blocks showing:
//      - overall_aov (e.g., "$204.98") as the hero number.
//      - aov_change_pct (e.g., "+0.68%") in a green (positive) or red (negative) badge.
//
//   3. Portal Drawer: Clicking "View AOV Drivers" slides out a full drawer:
//      - New vs. Returning Split Card: Displays New Customer AOV vs. Returning Customer AOV
//        and highlights the lift_pct (e.g., "Returning customers spend 1.3% more").
//      - Day of Week Seasonality: Recharts BarChart mapping by_dow array to show
//        weekly patterns.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, BarChart, Bar } from 'recharts';
import { ArrowUpRight, ShoppingBag, X, Users, CalendarDays, TrendingUp, TrendingDown, Sparkles, Lightbulb, AlertTriangle } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { DrawerCsvButton } from './DrawerCsvButton';
export function A08AverageOrderValue() {
  const storeData = useAnalyticsStore((s) => s.modules['a08']) || {};
  const data = storeData;
  const drilldown = storeData;

const PRIMARY_BLUE = '#3b82f6';

interface MonthlyAovPoint {
  period: string;
  aov: number;
  orders: number;
  revenue: number;
}

interface DowAovPoint {
  day: string;
  day_idx: number;
  aov: number;
  orders: number;
}


// Custom tooltip for Main Area Chart
function AovChartTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as MonthlyAovPoint;
  const [y, m] = p.period.split('-');
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const label = `${months[parseInt(m, 10) - 1]} ${y}`;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white">{label}</div>
      <div className="mt-1 font-semibold text-blue-600 dark:text-blue-400">
        AOV: {formatMoney(p.aov)}
      </div>
      <div className="text-[10px] text-slate-500 dark:text-slate-400">
        Orders: {p.orders.toLocaleString()}
      </div>
    </div>
  );
}

// Custom tooltip for Day of Week BarChart
function DowTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as DowAovPoint;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-0.5">{p.day}</div>
      <div className="font-semibold text-blue-600 dark:text-blue-400">AOV: {formatMoney(p.aov)}</div>
      <div className="text-[10px] text-slate-500 dark:text-slate-400">Orders: {p.orders.toLocaleString()}</div>
    </div>
  );
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const summary = data.summary;
  const monthlyData = (data.by_period?.monthly ?? []) as MonthlyAovPoint[];
  const dowData = (data.by_dow ?? []) as DowAovPoint[];
  const newVsReturning = data.new_vs_returning;
  const aiInsights = (data.insights ?? []) as any[];

  const highestDow = dowData.length > 0 ? [...dowData].sort((a,b) => b.aov - a.aov)[0] : null;
  const changePct = summary.aov_change_pct ?? 0;

  // Translations
  const L = ar
    ? {
        averageOrderValue: 'متوسط قيمة الطلب',
        viewDrivers: 'عرض محركات قيمة الطلب',
        drawerTitle: 'محركات ومتوسط قيمة الطلبات',
        loyaltySplit: 'تقسيم العملاء: عملاء جدد مقابل عائدين',
        dowSeasonality: 'تأثير يوم الأسبوع على قيمة الطلب',
        newCustomers: 'عملاء جدد',
        returningCustomers: 'عملاء عائدون',
        liftLabel: 'معدل زيادة إنفاق العميل العائد',
        orders: 'الطلبات',
        revenue: 'الإجمالي',
        aov: 'متوسط الطلب',
        day: 'اليوم',
        close: 'إغلاق',
        basketTrends: 'اتجاهات سلال التسوق',
        aiInsights: 'رؤى الذكاء الاصطناعي',
      }
    : {
        averageOrderValue: 'Average Order Value',
        viewDrivers: 'View AOV Drivers',
        drawerTitle: 'AOV Drivers & Customer Profiles',
        loyaltySplit: 'Customer Profiles: New vs. Returning Buyers',
        dowSeasonality: 'Weekly Seasonality: AOV by Day of Week',
        newCustomers: 'New Customers',
        returningCustomers: 'Returning Customers',
        liftLabel: 'Repeat customer spending lift',
        orders: 'Orders',
        revenue: 'Revenue',
        aov: 'AOV',
        day: 'Day',
        close: 'Close',
        basketTrends: 'basket trends',
        aiInsights: 'AI Insights',
      };

  const isPositive = changePct >= 0;
  const badgeClass = isPositive
    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/20 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/30'
    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/20 dark:text-rose-400 border border-rose-200 dark:border-rose-900/30';

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Hero section ── */}
      <div className="flex shrink-0 items-baseline gap-2.5">
        <span className="text-2xl font-black leading-none text-gray-900 dark:text-white">
          {formatMoney(summary.overall_aov)}
        </span>
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded transition-all leading-none ${badgeClass}`}>
          {isPositive ? '+' : ''}{changePct}%
        </span>
        <span className="text-xs text-slate-500 dark:text-slate-400 ml-auto leading-none">
          {L.basketTrends}
        </span>
      </div>

      {/* ── Gradient Area Chart (Monthly AOV) ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={monthlyData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="a08-blue-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={PRIMARY_BLUE} stopOpacity={0.2} />
                <stop offset="100%" stopColor={PRIMARY_BLUE} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="period"
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              minTickGap={20}
              tickFormatter={(v) => {
                const parts = v.split('-');
                return parts.length > 1 ? `${parts[1]}/${parts[0].slice(2)}` : v;
              }}
            />
            <YAxis
              hide={true}
              domain={['auto', 'auto']}
            />
            <Tooltip
              content={<AovChartTooltip />}
              cursor={{ stroke: PRIMARY_BLUE, strokeOpacity: 0.15, strokeWidth: 1 }}
            />
            <Area
              type="monotone"
              dataKey="aov"
              stroke={PRIMARY_BLUE}
              strokeWidth={3}
              fill="url(#a08-blue-grad)"
              dot={false}
              activeDot={{ r: 4, fill: PRIMARY_BLUE, stroke: '#fff', strokeWidth: 1.5 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <ShoppingBag className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewDrivers}</span>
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
                  <ShoppingBag className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a08" data={storeData} />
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
                  
                  {/* Left Column: New vs Returning Customers split */}
                  {newVsReturning && (
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 mb-1">
                        <Users className="h-4.5 w-4.5 text-blue-500" />
                        <h3 className="text-sm font-bold">{L.loyaltySplit}</h3>
                      </div>
                      
                      {/* Lift Promo Badge */}
                      <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4 dark:border-blue-950/20 dark:bg-blue-950/5">
                        <span className="text-[10px] font-bold text-blue-500 uppercase tracking-wider">
                          {L.liftLabel}
                        </span>
                        <div className="text-lg font-black text-gray-900 dark:text-white mt-1">
                          Returning customers spend <span className="text-blue-500 font-extrabold">{newVsReturning.lift_pct}%</span> more!
                        </div>
                      </div>

                      {/* Split card stats */}
                      <div className="grid grid-cols-2 gap-3">
                        {/* New Buyers Card */}
                        <div className="rounded-lg border border-gray-100 p-4 dark:border-white/5 bg-gray-50/20 dark:bg-slate-900/10">
                          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">{L.newCustomers}</span>
                          <div className="text-2xl font-black text-gray-900 dark:text-white mt-2">
                            {formatMoney(newVsReturning.new.aov)}
                          </div>
                          <div className="mt-2 space-y-1 text-slate-500 dark:text-slate-400 text-[11px] font-medium">
                            <div>{L.orders}: <span className="font-semibold text-gray-800 dark:text-gray-200">{newVsReturning.new.orders.toLocaleString()}</span></div>
                            <div>{L.revenue}: <span className="font-semibold text-gray-800 dark:text-gray-200">{formatMoney(newVsReturning.new.revenue, true)}</span></div>
                          </div>
                        </div>

                        {/* Returning Buyers Card */}
                        <div className="rounded-lg border border-gray-100 p-4 dark:border-white/5 bg-gray-50/20 dark:bg-slate-900/10">
                          <span className="text-xs font-semibold text-blue-500">{L.returningCustomers}</span>
                          <div className="text-2xl font-black text-gray-900 dark:text-white mt-2">
                            {formatMoney(newVsReturning.returning.aov)}
                          </div>
                          <div className="mt-2 space-y-1 text-slate-500 dark:text-slate-400 text-[11px] font-medium">
                            <div>{L.orders}: <span className="font-semibold text-gray-800 dark:text-gray-200">{newVsReturning.returning.orders.toLocaleString()}</span></div>
                            <div>{L.revenue}: <span className="font-semibold text-gray-800 dark:text-gray-200">{formatMoney(newVsReturning.returning.revenue, true)}</span></div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Right Column: Day of Week Seasonality BarChart */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 mb-1">
                      <CalendarDays className="h-4.5 w-4.5 text-blue-500" />
                      <h3 className="text-sm font-bold">{L.dowSeasonality}</h3>
                    </div>

                    <div className="rounded-lg border border-gray-100 dark:border-white/5 p-4 bg-gray-50/20 dark:bg-slate-900/10 h-[clamp(140px,28vh,300px)]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dowData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                          <XAxis
                            dataKey="day"
                            tick={{ fontSize: 10, fill: '#94a3b8', fontWeight: 'bold' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            hide={true}
                            domain={['auto', 'auto']}
                          />
                          <Tooltip
                            content={<DowTooltip />}
                            cursor={{ fill: 'currentColor', opacity: 0.03 }}
                          />
                          <Bar
                            dataKey="aov"
                            fill={PRIMARY_BLUE}
                            radius={[4, 4, 0, 0]}
                            maxBarSize={32}
                            isAnimationActive={false}
                          />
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
              </div>
              </div>
          ,document.body
        )
      }
    </div>
  );
}

export default A08AverageOrderValue;
