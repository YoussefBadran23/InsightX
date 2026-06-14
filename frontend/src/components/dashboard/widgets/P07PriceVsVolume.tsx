'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// P07 · Price vs Volume — wired to P07_price_volume live output.
// Module shape: { summary{n_products,elasticity_correlation,
//                         elasticity_interpretation,avg_unit_price,
//                         median_unit_price},
//                 products[{product_id,name,category,avg_unit_price,
//                           total_units,orders,total_revenue?}], warning }
// Price bands (sweet spot / highest-grossing / ledger) are derived in the
// normalizer by bucketing products into quartile price bands.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ZAxis } from 'recharts';
import { Tag, X, ArrowUpRight, Target, DollarSign, Activity } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { money, num, asNum, DASH } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerCsvButton } from './DrawerCsvButton';

interface ScatterItem {
  product: string;
  price: number;
  volume: number;
}

interface BandItem {
  price_band: string;
  total_units: number;
  total_revenue: number | null;
}

interface P07VM {
  sweetSpot: string;
  highestGrossingBand: string;
  scatter: ScatterItem[];
  bands: BandItem[];
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): P07VM | null {
  const products: any[] = Array.isArray(raw?.products) ? raw.products : [];
  if (products.length === 0) return null;

  const label = (p: any) => (p.name ? String(p.name) : String(p.product_id));

  const scatter: ScatterItem[] = products.map((p) => ({
    product: label(p),
    price: asNum(p.avg_unit_price) ?? 0,
    volume: asNum(p.total_units) ?? 0,
  }));

  // Quartile price bands across products.
  const prices = products.map((p) => asNum(p.avg_unit_price) ?? 0).sort((a, b) => a - b);
  const q = (f: number) => prices[Math.min(prices.length - 1, Math.floor(f * (prices.length - 1)))];
  const edges = Array.from(new Set([q(0), q(0.25), q(0.5), q(0.75), q(1)]));

  const bandIndex = (price: number) => {
    for (let i = 0; i < edges.length - 1; i++) {
      if (price <= edges[i + 1]) return i;
    }
    return edges.length - 2;
  };

  const hasRevenue = products.some((p) => asNum(p.total_revenue) !== null);
  const bands: BandItem[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    bands.push({
      price_band: `${formatMoney(edges[i], true)} – ${formatMoney(edges[i + 1], true)}`,
      total_units: 0,
      total_revenue: hasRevenue ? 0 : null,
    });
  }
  if (bands.length === 0) return null;

  for (const p of products) {
    const idx = bandIndex(asNum(p.avg_unit_price) ?? 0);
    const band = bands[idx];
    band.total_units += asNum(p.total_units) ?? 0;
    if (band.total_revenue !== null) {
      band.total_revenue += asNum(p.total_revenue) ?? 0;
    }
  }

  const byUnits = bands.slice().sort((a, b) => b.total_units - a.total_units)[0];
  const byRevenue = hasRevenue
    ? bands.slice().sort((a, b) => (b.total_revenue ?? 0) - (a.total_revenue ?? 0))[0]
    : null;

  return {
    sweetSpot: byUnits ? byUnits.price_band : DASH,
    highestGrossingBand: byRevenue ? byRevenue.price_band : DASH,
    scatter,
    bands,
  };
}

function CustomTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as ScatterItem;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1">{p.product}</div>
      <div className="space-y-1 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-4">
          <span>Price:</span>
          <span className="font-semibold text-slate-900 dark:text-white">{formatMoney(p.price)}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Volume:</span>
          <span className="font-semibold text-blue-600 dark:text-blue-400">{num(p.volume)} units</span>
        </div>
      </div>
    </div>
  );
}

const P07PriceVsVolume = () => {
  const raw = useAnalyticsStore((s) => s.modules['p07']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        title: 'السعر مقابل الحجم',
        subtitle: 'ما مدى حساسية الحجم للسعر؟',
        sweetSpot: 'نقطة السعر المثالية',
        highestGrossing: 'نطاق أعلى إيرادات',
        viewLedger: 'عرض سجل المرونة',
        drawerTitle: 'تحليل مرونة السعر والحجم',
        drawerSubtitle: 'تحليل مفصل لكيفية تأثير السعر على حجم المبيعات والإيرادات',
        scatterChartTitle: 'مرونة السعر مقابل الحجم',
        price: 'السعر',
        volume: 'الحجم',
        product: 'المنتج',
        ledgerTableTitle: 'سجل إيرادات نطاق السعر',
        priceBand: 'نطاق السعر',
        totalUnits: 'إجمالي الوحدات',
        totalRevenue: 'إجمالي الإيرادات',
      }
    : {
        title: 'Price vs Volume',
        subtitle: 'How sensitive is volume to price?',
        sweetSpot: 'Sweet Spot',
        highestGrossing: 'Highest Grossing Band',
        viewLedger: 'View Elasticity Ledger',
        drawerTitle: 'Price vs Volume Elasticity',
        drawerSubtitle: 'Detailed analysis of how price impacts volume and revenue',
        scatterChartTitle: 'Price vs Volume Elasticity',
        price: 'Price',
        volume: 'Volume',
        product: 'Product',
        ledgerTableTitle: 'Price Band Revenue Ledger',
        priceBand: 'Price Band',
        totalUnits: 'Total Units',
        totalRevenue: 'Total Revenue',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* Summary Metrics */}
      <div className="grid grid-cols-2 divide-x divide-gray-100 dark:divide-white/5 mb-2 rounded-lg border border-gray-100 dark:border-white/5 bg-slate-50/50 dark:bg-[#1c222e]">
        <div className="px-5 py-3 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Target className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 mb-0.5">{L.sweetSpot}</p>
            <p className="text-sm font-bold text-gray-900 dark:text-white">{vm.sweetSpot}</p>
          </div>
        </div>
        <div className="px-5 py-3 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <DollarSign className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400 mb-0.5">{L.highestGrossing}</p>
            <p className="text-sm font-bold text-gray-900 dark:text-white">{vm.highestGrossingBand}</p>
          </div>
        </div>
      </div>

      {/* Main Chart */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} className="dark:stroke-slate-700" />
            <XAxis
              type="number"
              dataKey="price"
              name={L.price}
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              tickFormatter={(val) => formatMoney(val, true)}
              axisLine={false}
              tickLine={false}
              domain={['auto', 'auto']}
            />
            <YAxis
              type="number"
              dataKey="volume"
              name={L.volume}
              tick={{ fontSize: 11, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
            />
            <ZAxis type="number" range={[100, 400]} />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} content={<CustomTooltip />} />
            <Scatter name={L.product} data={vm.scatter} fill="#3b82f6" isAnimationActive={false} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Tag className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewLedger}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* Drawer Portal */}
      {isDrawerOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex overflow-hidden">
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity dark:bg-slate-900/60"
              onClick={() => setIsDrawerOpen(false)}
            />
            <div
              className={`relative flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#0f1117] ml-auto animate-slide-in-right`}
            >
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/5 px-6 py-5">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {L.drawerSubtitle}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="p07" data={raw} />
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/5 dark:hover:text-slate-300"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
                <div className="flex flex-col gap-3">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {L.ledgerTableTitle}
                  </h3>

                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5 shadow-sm">
                    <table className="w-full text-left text-sm border-collapse">
                      <thead className="bg-slate-50 dark:bg-[#1c222e] sticky top-0">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-semibold text-slate-500 dark:text-slate-400">{L.priceBand}</th>
                          <th className="px-2.5 py-1.5 text-end font-semibold text-slate-500 dark:text-slate-400">{L.totalUnits}</th>
                          <th className="px-2.5 py-1.5 text-end font-semibold text-slate-500 dark:text-slate-400">{L.totalRevenue}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5 bg-white dark:bg-[#0f1117]">
                        {topSlice(vm.bands).map((item, idx) => (
                          <tr key={idx} className="hover:bg-blue-50/10 dark:hover:bg-white/5 transition-colors">
                            <td className="px-2.5 py-1.5 font-medium text-gray-900 dark:text-white flex items-center gap-2">
                              <Activity className="w-3.5 h-3.5 text-slate-400" />
                              {item.price_band}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-300">
                              {num(item.total_units)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                              {money(item.total_revenue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={vm.bands.length} />
                    </table>
                  </div>
                </div>

                {/* ── AI Insights ── */}
                <DrawerInsights insights={raw.insights} data={raw} />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default P07PriceVsVolume;
