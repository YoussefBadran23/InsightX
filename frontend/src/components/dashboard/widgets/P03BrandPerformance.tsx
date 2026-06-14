'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// P03 · Brand Performance — wired to P03_brand_performance live output.
// Module shape: { summary{n_brands,total_revenue,top_brand{brand,rev_pct,...},
//                         top_3_share,herfindahl_index,herfindahl_label},
//                 by_brand[{brand,rank,revenue,orders,rev_pct,unique_products?}],
//                 monthly_trend|null, warning }
// The module emits orders (not units) per brand, so the ledger shows Orders
// and a derived Avg Order Value (revenue / orders).
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip } from 'recharts';
import { Tag, X, ArrowUpRight } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { money, num, pct, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerCsvButton } from './DrawerCsvButton';

interface BrandChartItem {
  brand: string;
  revenue: number;
  rank: number;
}

interface BrandLedgerItem {
  brand: string;
  revenue: number | null;
  orders: number | null;
  avg_order_value: number | null;
}

interface P03VM {
  topBrand: string;
  topBrandContributionPct: number | null;
  brandChart: BrandChartItem[];
  brandLedger: BrandLedgerItem[];
}

const PALETTE = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899', '#64748b'];

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): P03VM | null {
  const brands: any[] = Array.isArray(raw?.by_brand) ? raw.by_brand : [];
  if (brands.length === 0) return null;
  const top = raw.summary?.top_brand;

  return {
    topBrand: top?.brand ? String(top.brand) : String(brands[0].brand),
    topBrandContributionPct: asNum(top?.rev_pct ?? brands[0].rev_pct),
    brandChart: brands.slice(0, 8).map((b) => ({
      brand: String(b.brand),
      revenue: asNum(b.revenue) ?? 0,
      rank: b.rank,
    })),
    brandLedger: brands.map((b) => {
      const revenue = asNum(b.revenue);
      const orders = asNum(b.orders);
      return {
        brand: String(b.brand),
        revenue,
        orders,
        avg_order_value:
          revenue !== null && orders !== null && orders > 0
            ? Math.round((revenue / orders) * 100) / 100
            : null,
      };
    }),
  };
}

export function P03BrandPerformance() {
  const raw = useAnalyticsStore((s) => s.modules['p03']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Stable color per brand (live brand names are dataset-specific).
  const colorOf = useMemo(() => {
    const map = new Map<string, string>();
    (vm?.brandChart ?? []).forEach((b, i) => map.set(b.brand, PALETTE[i % PALETTE.length]));
    return (brand: string) => map.get(brand) || '#64748b';
  }, [vm]);

  const L = ar
    ? {
        topBrand: 'أفضل علامة تجارية',
        contribution: 'المساهمة',
        viewLedger: 'عرض سجل العلامات التجارية',
        drawerTitle: 'سجل أداء العلامات التجارية',
        ledgerTable: 'تفاصيل أداء العلامات التجارية',
        brand: 'العلامة التجارية',
        rank: 'التصنيف',
        revenue: 'الإيرادات',
        orders: 'الطلبات',
        avgOrderValue: 'متوسط قيمة الطلب',
      }
    : {
        topBrand: 'Top Brand',
        contribution: 'Contribution',
        viewLedger: 'View Brand Ledger',
        drawerTitle: 'Brand Performance Ledger',
        ledgerTable: 'Brand Performance Details',
        brand: 'Brand',
        rank: 'Rank',
        revenue: 'Revenue',
        orders: 'Orders',
        avgOrderValue: 'Avg Order Value',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">

      {/* Summary section */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.topBrand}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {vm.topBrand}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.contribution}
          </span>
          <span className="text-xs font-extrabold text-blue-600 dark:text-blue-400 mt-1 flex gap-1">
            {pct(vm.topBrandContributionPct)}
          </span>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={vm.brandChart}
            layout="vertical"
            margin={{ top: 10, right: 20, bottom: 0, left: 10 }}
          >
            <XAxis type="number" hide />
            <YAxis
              dataKey="brand"
              type="category"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }}
              width={yAxisWidth((vm.brandChart ?? []).map((r: any) => r?.brand))}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as BrandChartItem;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white mb-1.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colorOf(p.brand) }} />
                      {p.brand} ({L.rank} #{p.rank})
                    </div>
                    <div className="flex justify-between gap-4 font-semibold text-slate-900 dark:text-white">
                      <span className="text-slate-600 dark:text-slate-300">{L.revenue}:</span>
                      <span>{formatMoney(p.revenue)}</span>
                    </div>
                  </div>
                );
              }}
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
            />
            <Bar
              dataKey="revenue"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            >
              {vm.brandChart.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={colorOf(entry.brand)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Action Trigger */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Tag className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewLedger}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* Slide-out Portal Drawer */}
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
                  <Tag className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="p03" data={raw} />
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
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.ledgerTable}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.brand}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.orders}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.revenue}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.avgOrderValue}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(vm.brandLedger).map((row) => (
                          <tr key={row.brand} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium">
                            <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colorOf(row.brand) }} />
                              <span className="truncate max-w-[150px]" title={row.brand}>{row.brand}</span>
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{num(row.orders)}</td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-900 dark:text-slate-200">{money(row.revenue)}</td>
                            <td className="px-2.5 py-1.5 text-end font-bold text-blue-600 dark:text-blue-400 tabular-nums">{money(row.avg_order_value)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={vm.brandLedger.length} />
                    </table>
                  </div>
                </div>
                {/* ── AI Insights ── */}
                <DrawerInsights insights={raw.insights} data={raw} />
              </div>

            </div>
          </div>,
          document.body
        )
      }
    </div>
  );
}

export default P03BrandPerformance;
