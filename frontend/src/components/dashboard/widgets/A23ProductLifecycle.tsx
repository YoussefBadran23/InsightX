'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A23 · Product Lifecycle — wired to A23_product_lifecycle live output.
// Module shape: { summary{n_products,snapshot_date,metric,by_stage{}},
//                 by_stage[{stage,count,pct}],
//                 top_by_revenue[{product_id,name,category,stage,weeks_alive,
//                                 weeks_since_last_sale,current_velocity,
//                                 peak_velocity,total_units,total_revenue}],
//                 examples_per_stage{stage:[products]}, warning }
// Re-mapped to the module's STAGE model (plan §5 Tier-C default):
// the scatter plots days-active × velocity-vs-peak %, and the drawer lists
// declining / end-of-life products. mom_growth / revenue_loss / stock_qty /
// recommendation are not emitted and were dropped.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import { Archive, X, ArrowUpRight, AlertCircle } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { money, num, pct, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

const STAGE_COLORS: Record<string, string> = {
  introduction: '#3b82f6', // blue
  growth: '#10b981',       // emerald
  maturity: '#f59e0b',     // amber
  decline: '#ef4444',      // red
  end_of_life: '#64748b',  // slate
};

interface ScatterPoint {
  product_id: string;
  name: string;
  days_active: number;
  velocity_vs_peak_pct: number;
  stage: string;
  total_revenue: number | null;
}

interface DecliningProduct {
  product_id: string;
  name: string;
  category: string | null;
  stage: string;
  current_velocity: number | null;
  peak_velocity: number | null;
  velocity_vs_peak_pct: number | null;
  total_revenue: number | null;
}

interface A23VM {
  totalProducts: number;
  inDecline: number;
  metricLabel: string | null;
  scatter: ScatterPoint[];
  declining: DecliningProduct[];
}

const DECLINING_STAGES = new Set(['decline', 'end_of_life']);

/** % distance of current velocity from peak (0 = at peak, negative = decaying). */
function velocityVsPeak(p: any): number | null {
  const cur = asNum(p.current_velocity);
  const peak = asNum(p.peak_velocity);
  if (cur === null || peak === null || peak <= 0) return null;
  return Math.round((cur / peak - 1) * 1000) / 10;
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): A23VM | null {
  const products: any[] = Array.isArray(raw?.top_by_revenue) ? raw.top_by_revenue : [];
  if (products.length === 0) return null;
  const summary = raw.summary ?? {};

  const label = (p: any) => (p.name ? String(p.name) : String(p.product_id));
  const stageCounts: Record<string, number> = summary.by_stage ?? {};
  const inDecline = Object.entries(stageCounts)
    .filter(([stage]) => DECLINING_STAGES.has(stage))
    .reduce((acc, [, c]) => acc + (asNum(c) ?? 0), 0);

  const toDeclining = (p: any): DecliningProduct => ({
    product_id: String(p.product_id),
    name: label(p),
    category: p.category ? String(p.category) : null,
    stage: String(p.stage),
    current_velocity: asNum(p.current_velocity),
    peak_velocity: asNum(p.peak_velocity),
    velocity_vs_peak_pct: velocityVsPeak(p),
    total_revenue: asNum(p.total_revenue),
  });

  // Declining list: top-revenue products in a declining stage, topped up from
  // examples_per_stage so the drawer isn't empty when decliners are small.
  const seen = new Set<string>();
  const declining: DecliningProduct[] = [];
  const pushIfDeclining = (p: any) => {
    if (!DECLINING_STAGES.has(String(p.stage))) return;
    const id = String(p.product_id);
    if (seen.has(id)) return;
    seen.add(id);
    declining.push(toDeclining(p));
  };
  products.forEach(pushIfDeclining);
  const examples = raw.examples_per_stage ?? {};
  for (const stage of Array.from(DECLINING_STAGES)) {
    (Array.isArray(examples[stage]) ? examples[stage] : []).forEach(pushIfDeclining);
  }

  return {
    totalProducts: asNum(summary.n_products) ?? products.length,
    inDecline,
    metricLabel: summary.metric ? String(summary.metric) : null,
    scatter: products.map((p) => ({
      product_id: String(p.product_id),
      name: label(p),
      days_active: (asNum(p.weeks_alive) ?? 0) * 7,
      velocity_vs_peak_pct: velocityVsPeak(p) ?? 0,
      stage: String(p.stage),
      total_revenue: asNum(p.total_revenue),
    })),
    declining,
  };
}

function ScatterTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as ScatterPoint;

  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="font-bold text-gray-900 dark:text-white mb-1.5">
        {p.name} <span className="text-slate-500 font-normal">({p.product_id})</span>
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-4">
          <span>Days Active:</span>
          <span className="font-semibold text-slate-900 dark:text-white">{p.days_active}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Velocity vs Peak:</span>
          <span className={`font-semibold ${p.velocity_vs_peak_pct < 0 ? 'text-red-500' : 'text-emerald-500'}`}>
            {p.velocity_vs_peak_pct > 0 ? '+' : ''}{p.velocity_vs_peak_pct}%
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Total Revenue:</span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {money(p.total_revenue)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Lifecycle Stage:</span>
          <span className="font-semibold capitalize" style={{ color: STAGE_COLORS[p.stage] || '#94a3b8' }}>
            {p.stage.replace(/_/g, ' ')}
          </span>
        </div>
      </div>
    </div>
  );
}

export function A23ProductLifecycle() {
  const raw = useAnalyticsStore((s) => s.modules['a23']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        heroMetric: 'منتجات في مرحلة الانحدار',
        totalProducts: 'إجمالي',
        viewLedger: 'عرض المنتجات المتراجعة',
        drawerTitle: 'دورة حياة المنتج',
        decliningLedger: 'المنتجات المتراجعة / المنتهية',
        productName: 'اسم المنتج',
        category: 'الفئة',
        currentVelocity: 'السرعة الحالية',
        peakVelocity: 'سرعة الذروة',
        vsPeak: 'مقابل الذروة',
        revenue: 'الإيرادات',
        stage: 'المرحلة',
        close: 'إغلاق',
        alertTitle: 'تنبيه التراجع:',
        alertDesc: 'هذه المنتجات تبيع أبطأ بكثير من ذروتها أو توقفت مبيعاتها. يوصى بمراجعتها لتحرير رأس المال العامل.',
        daysActive: 'أيام النشاط',
        vsPeakAxis: 'السرعة مقابل الذروة %',
      }
    : {
        heroMetric: 'Products in Decline',
        totalProducts: 'Total',
        viewLedger: 'View Declining Products',
        drawerTitle: 'Product Lifecycle',
        decliningLedger: 'Declining / End-of-Life Products',
        productName: 'Product Name',
        category: 'Category',
        currentVelocity: 'Current Velocity',
        peakVelocity: 'Peak Velocity',
        vsPeak: 'Vs Peak',
        revenue: 'Revenue',
        stage: 'Stage',
        close: 'Close',
        alertTitle: 'Decline Alert:',
        alertDesc: 'These products sell far below their peak velocity or have stopped selling. Review them to free up working capital.',
        daysActive: 'Days Active',
        vsPeakAxis: 'Velocity vs Peak %',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Summary section ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.heroMetric}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-xl font-black text-red-600 dark:text-red-500 leading-none">
              {num(vm.inDecline)}
            </span>
            <span className="text-xs font-semibold text-slate-500">
              / {num(vm.totalProducts)} {L.totalProducts}
            </span>
          </div>
        </div>
        {vm.metricLabel && (
          <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500 text-end">
            {vm.metricLabel}
          </span>
        )}
      </div>

      {/* ── Scatter Chart (Product Lifecycle Quadrants) ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 10, right: 10, bottom: 5, left: 0 }}>
            <XAxis
              dataKey="days_active"
              type="number"
              name={L.daysActive}
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              tickFormatter={(v) => `${v}d`}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              dataKey="velocity_vs_peak_pct"
              type="number"
              name={L.vsPeakAxis}
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              tickFormatter={(v) => `${v}%`}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<ScatterTooltip />}
              cursor={{ strokeDasharray: '3 3', stroke: '#94a3b8', strokeOpacity: 0.2 }}
            />

            {/* Quadrant dividing lines */}
            <ReferenceLine x={180} stroke="#cbd5e1" strokeOpacity={0.3} strokeDasharray="4 4" className="dark:stroke-slate-700" />
            <ReferenceLine y={-50} stroke="#cbd5e1" strokeOpacity={0.3} strokeDasharray="4 4" className="dark:stroke-slate-700" />

            <Scatter data={vm.scatter} isAnimationActive={false}>
              {vm.scatter.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={STAGE_COLORS[entry.stage] || '#94a3b8'} />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Archive className="h-3.5 w-3.5 text-red-500" />
        <span>{L.viewLedger}</span>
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
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${
              'ml-auto animate-slide-in-right'
            }`}>

              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Archive className="h-5 w-5 text-red-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a23" data={raw} />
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

                {/* Alert Guardrail */}
                <div className="rounded-lg p-4 text-xs font-semibold flex items-start gap-2.5 border text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/20 border-red-100 dark:border-red-900/30">
                  <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <span>{L.alertTitle} <strong className="text-gray-900 dark:text-white">{num(vm.inDecline)}</strong> {L.heroMetric}</span>
                    <p className="text-[11px] font-normal text-slate-500 mt-1">
                      {L.alertDesc}
                    </p>
                  </div>
                </div>

                {/* Declining Products Table */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.decliningLedger}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.productName}</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.category}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.currentVelocity}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.peakVelocity}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.vsPeak}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.revenue}</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.stage}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(vm.declining).map((p) => (
                          <tr key={p.product_id} className="hover:bg-red-50/10 dark:hover:bg-white/5 font-medium transition-colors">
                            <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold">
                              <div className="flex flex-col">
                                <span className="truncate max-w-[250px]" title={p.name}>{p.name}</span>
                                <span className="text-[10px] text-slate-500 font-normal">{p.product_id}</span>
                              </div>
                            </td>
                            <td className="px-2.5 py-1.5 text-slate-600 dark:text-slate-400">
                              {p.category ?? '—'}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-700 dark:text-slate-300">
                              {num(p.current_velocity, 1)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-700 dark:text-slate-300">
                              {num(p.peak_velocity, 1)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums font-bold text-red-600 dark:text-red-400">
                              {pct(p.velocity_vs_peak_pct)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">
                              {money(p.total_revenue)}
                            </td>
                            <td className="px-2.5 py-1.5 text-start">
                              <span
                                className="inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold capitalize"
                                style={{
                                  color: STAGE_COLORS[p.stage] || '#64748b',
                                  backgroundColor: `${STAGE_COLORS[p.stage] || '#64748b'}1a`,
                                }}
                              >
                                {p.stage.replace(/_/g, ' ')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={vm.declining.length} />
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

export default A23ProductLifecycle;
