'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// C03 · Geo Distribution — wired to C03_geo_distribution live output.
// Module shape: { summary{n_customers,top_city,top_region,top_country,...},
//                 by_city[{customer_city,customers,orders,cust_pct,revenue?}],
//                 by_region[{region,...}], by_country[{country,...}], warning }
// The widget picks the most granular available level (city > region > country).
// `active_rate_pct` is not emitted by the module; the ledger shows the
// emitted customer-share % instead.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { Globe, X, ArrowUpRight, MapPin } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { num, pct, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

interface GeoChartItem {
  city: string;
  customers: number;
  rank: number;
}

interface RegionalLedgerItem {
  city: string;
  region: string | null;
  customers: number;
  share_pct: number | null;
}

interface C03VM {
  topCity: string;
  topCityCustomers: number | null;
  geoChart: GeoChartItem[];
  regionalLedger: RegionalLedgerItem[];
}

const PALETTE = ['#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#f43f5e', '#84cc16'];
const colorAt = (i: number) => PALETTE[i % PALETTE.length];

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): C03VM | null {
  // Pick the most granular geography the module produced; the label lives
  // under the grouping column's own key (customer_city / region / country).
  const levels: Array<[string, any[]]> = [
    ['customer_city', raw?.by_city],
    ['region', raw?.by_region],
    ['country', raw?.by_country],
  ];
  const found = levels.find(([, rows]) => Array.isArray(rows) && rows.length > 0);
  if (!found) return null;
  const [labelKey, rows] = found;

  const top = rows[0];

  // Each city row now carries its own `region` (backend attaches it). Prefer
  // that; fall back to the grouping label when we're already at region level.
  const regionOf = (r: any): string | null => {
    if (r.region != null && String(r.region).trim() !== '') return String(r.region);
    return labelKey === 'region' ? String(r[labelKey]) : null;
  };

  return {
    topCity: String(top[labelKey]),
    topCityCustomers: asNum(top.customers),
    geoChart: rows.slice(0, 8).map((r: any, i: number) => ({
      city: String(r[labelKey]),
      customers: asNum(r.customers) ?? 0,
      rank: i + 1,
    })),
    regionalLedger: rows.slice(0, 50).map((r: any) => ({
      city: String(r[labelKey]),
      region: regionOf(r),
      customers: asNum(r.customers) ?? 0,
      share_pct: asNum(r.cust_pct),
    })),
  };
}

function GeoTooltip({ active, payload, ar }: { active?: boolean; payload?: any[]; ar: boolean }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as GeoChartItem;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white mb-1.5">
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colorAt(p.rank - 1) }} />
        {p.city} (#{p.rank})
      </div>
      <div className="flex justify-between gap-4 text-slate-600 dark:text-slate-300">
        <span>{ar ? 'العملاء:' : 'Customers:'}</span>
        <span className="font-semibold text-slate-900 dark:text-white">{p.customers.toLocaleString()}</span>
      </div>
    </div>
  );
}

export default function C03GeoDistribution() {
  const raw = useAnalyticsStore((s) => s.modules['c03']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        topCity: 'المدينة الأبرز',
        customers: 'العملاء',
        viewLedger: 'عرض السجل الإقليمي',
        drawerTitle: 'التوزيع الجغرافي والسجل الإقليمي',
        ledgerTable: 'جدول السجل الإقليمي',
        city: 'المدينة',
        region: 'المنطقة',
        sharePct: 'نسبة العملاء',
        close: 'إغلاق',
      }
    : {
        topCity: 'Top City (Density)',
        customers: 'Customers',
        viewLedger: 'View Regional Ledger',
        drawerTitle: 'Geo Distribution & Regional Ledger',
        ledgerTable: 'Regional Ledger',
        city: 'City',
        region: 'Region',
        sharePct: 'Customer Share (%)',
        close: 'Close',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">

      {/* Summary section */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.topCity}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {vm.topCity}
            </span>
          </div>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.customers}
          </span>
          <span className="text-xs font-extrabold text-blue-600 dark:text-blue-400 mt-1 flex gap-1">
            <strong className="text-gray-900 dark:text-white">{num(vm.topCityCustomers)}</strong>
          </span>
        </div>
      </div>

      {/* Main visual */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={vm.geoChart}
            layout="vertical"
            margin={{ top: 10, right: 20, bottom: 0, left: 10 }}
          >
            <XAxis type="number" hide />
            <YAxis
              dataKey="city"
              type="category"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }}
              width={yAxisWidth((vm.geoChart ?? []).map((r: any) => r?.city))}
            />
            <Tooltip
              content={<GeoTooltip ar={ar} />}
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
            />
            <Bar
              dataKey="customers"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            >
              {vm.geoChart.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={colorAt(index)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Drill-down Drawer Trigger */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Globe className="h-3.5 w-3.5 text-blue-500" />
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
                  <Globe className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="c03" data={raw} />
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

                {/* Drawer Body - Regional Ledger Table */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.ledgerTable}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.city}</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.region}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.customers}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.sharePct}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(vm.regionalLedger).map((row, i) => (
                          <tr key={`${row.city}-${i}`} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium">
                            <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold flex items-center gap-1.5">
                              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colorAt(i) }} />
                              <span className="truncate max-w-[150px]" title={row.city}>{row.city}</span>
                            </td>
                            <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-400">
                              <div className="inline-flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-600 dark:bg-white/10 dark:text-gray-300">
                                <MapPin className="h-3 w-3" />
                                {row.region ?? '—'}
                              </div>
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-900 dark:text-slate-200">
                              {num(row.customers)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                              {pct(row.share_pct)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={vm.regionalLedger.length} />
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
