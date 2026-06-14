'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A24 · Basket Recommendations — wired to A24_basket_recommendations output.
// Module shape: { summary{n_orders,n_unique_products,n_multi_item_baskets,
//                         multi_item_pct,recommendations_built_for},
//                 recommendations[{anchor_product_id,anchor_name,
//                                  anchor_frequency,
//                                  recommendations[{product_id,name,
//                                    co_occurrences,confidence,lift}]}],
//                 warning }
// est_upsell_value / avg_bundle_value are NOT emitted → replaced with the
// emitted multi-item-basket % and lift. Coverage % is derived from
// recommendations_built_for / n_unique_products.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { ShoppingBag, X, ArrowUpRight, Network } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { num, pct, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

interface TopRule {
  ruleName: string;
  antecedent: string;
  consequent: string;
  probability_pct: number;
  lift: number | null;
}

interface RecommendationLedgerRow {
  trigger_sku: string;
  trigger_name: string;
  recommend_sku: string;
  recommend_name: string;
  confidence: number | null;
  lift: number | null;
}

interface A24VM {
  highestMatchRule: string;
  highestMatchPct: number | null;
  catalogCoveragePct: number | null;
  multiItemPct: number | null;
  topRules: TopRule[];
  ledger: RecommendationLedgerRow[];
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): A24VM | null {
  const recos: any[] = Array.isArray(raw?.recommendations) ? raw.recommendations : [];
  if (recos.length === 0) return null;
  const summary = raw.summary ?? {};

  const anchorLabel = (a: any) => (a.anchor_name ? String(a.anchor_name) : String(a.anchor_product_id));
  const recLabel = (r: any) => (r.name ? String(r.name) : String(r.product_id));

  // Best (anchor → rec) pair across all anchors, by confidence.
  let best: { anchor: any; rec: any } | null = null;
  for (const a of recos) {
    for (const r of a.recommendations ?? []) {
      if (!best || (asNum(r.confidence) ?? 0) > (asNum(best.rec.confidence) ?? 0)) {
        best = { anchor: a, rec: r };
      }
    }
  }
  if (!best) return null;

  // One chart row per anchor: its strongest recommendation.
  // ruleName joins TWO product names — far wider than the Y axis can be, so
  // it must be ellipsized for the ticks; the tooltip shows the full pair.
  const truncRule = (s: string, max = 18) => (s.length > max ? s.slice(0, max - 1) + '…' : s);
  const topRules: TopRule[] = recos
    .filter((a) => (a.recommendations ?? []).length > 0)
    .slice(0, 6)
    .map((a) => {
      const r = a.recommendations[0];
      return {
        ruleName: truncRule(`${anchorLabel(a)} → ${recLabel(r)}`),
        antecedent: anchorLabel(a),
        consequent: recLabel(r),
        probability_pct: Math.round((asNum(r.confidence) ?? 0) * 1000) / 10,
        lift: asNum(r.lift),
      };
    });

  const ledger: RecommendationLedgerRow[] = recos.flatMap((a) =>
    (a.recommendations ?? []).map((r: any) => ({
      trigger_sku: String(a.anchor_product_id),
      trigger_name: anchorLabel(a),
      recommend_sku: String(r.product_id),
      recommend_name: recLabel(r),
      confidence: asNum(r.confidence),
      lift: asNum(r.lift),
    })),
  );

  const builtFor = asNum(summary.recommendations_built_for);
  const uniqueProducts = asNum(summary.n_unique_products);

  return {
    highestMatchRule: `${anchorLabel(best.anchor)} → ${recLabel(best.rec)}`,
    highestMatchPct: Math.round((asNum(best.rec.confidence) ?? 0) * 1000) / 10,
    catalogCoveragePct:
      builtFor !== null && uniqueProducts !== null && uniqueProducts > 0
        ? Math.round((builtFor / uniqueProducts) * 1000) / 10
        : null,
    multiItemPct: asNum(summary.multi_item_pct),
    topRules,
    ledger,
  };
}

export function A24BasketRecommendations() {
  const raw = useAnalyticsStore((s) => s.modules['a24']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        highestMatch: 'أعلى نسبة تطابق',
        coverage: 'تغطية الكتالوج',
        multiItem: 'سلال متعددة العناصر',
        viewMatrix: 'عرض مصفوفة التوصيات',
        drawerTitle: 'التوصيات الذكية للسلة',
        matrixTable: 'سجل قواعد التوصيات (Ledger)',
        triggerProduct: 'المنتج الأساسي (Trigger)',
        recommendedProduct: 'المنتج المقترح',
        confidence: 'نسبة الثقة',
        lift: 'معدل الرفع (Lift)',
        close: 'إغلاق',
        probability: 'الاحتمالية',
      }
    : {
        highestMatch: 'Highest Match Rule',
        coverage: 'Catalog Coverage',
        multiItem: 'Multi-Item Baskets',
        viewMatrix: 'View Recommendation Matrix',
        drawerTitle: 'Basket Recommendations Ledger',
        matrixTable: 'Recommendation Ledger Matrix',
        triggerProduct: 'Trigger Product',
        recommendedProduct: 'Recommended Product',
        confidence: 'Confidence',
        lift: 'Lift',
        close: 'Close',
        probability: 'Probability',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Summary section ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col min-w-0">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.highestMatch}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5 min-w-0">
            <span className="text-sm font-black text-gray-900 dark:text-white leading-tight truncate" title={vm.highestMatchRule}>
              {vm.highestMatchRule}
            </span>
            <span className="text-xs font-semibold text-emerald-500 shrink-0">
              {pct(vm.highestMatchPct)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end shrink-0">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.coverage}
          </span>
          <span className="text-sm font-extrabold text-blue-600 dark:text-blue-400 mt-1">
            {pct(vm.catalogCoveragePct)}
          </span>
        </div>
      </div>

      {/* ── Horizontal Bar Chart ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={vm.topRules}
            layout="vertical"
            margin={{ top: 10, right: 20, bottom: 0, left: 10 }}
          >
            <XAxis type="number" hide domain={[0, 100]} />
            <YAxis
              dataKey="ruleName"
              type="category"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }}
              width={yAxisWidth((vm.topRules ?? []).map((r: any) => r?.ruleName))}
            />
            <Tooltip
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as TopRule;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                      <Network className="h-3.5 w-3.5 text-purple-500" />
                      {p.ruleName}
                    </div>
                    <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
                      <div className="flex justify-between gap-4">
                        <span>{L.probability}:</span>
                        <span className="font-semibold text-slate-900 dark:text-white">{pct(p.probability_pct)}</span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span>{L.lift}:</span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {p.lift !== null ? `${p.lift.toFixed(1)}x` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="probability_pct"
              fill="#8b5cf6"
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
              barSize={16}
            >
              {vm.topRules.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={index === 0 ? '#8b5cf6' : '#a78bfa'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <ShoppingBag className="h-3.5 w-3.5 text-purple-500" />
        <span>{L.viewMatrix}</span>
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
                  <Network className="h-5 w-5 text-purple-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a24" data={raw} />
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

                {/* Metrics Summary Row inside Drawer */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-white/5 dark:bg-white/5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{L.highestMatch}</p>
                    <p className="text-sm font-black text-gray-900 dark:text-white break-words">{vm.highestMatchRule}</p>
                  </div>
                  <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-white/5 dark:bg-white/5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{L.coverage}</p>
                    <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">{pct(vm.catalogCoveragePct)}</p>
                  </div>
                  <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-white/5 dark:bg-white/5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{L.multiItem}</p>
                    <p className="text-lg font-black text-blue-600 dark:text-blue-400">{pct(vm.multiItemPct)}</p>
                  </div>
                  <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-white/5 dark:bg-white/5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">{ar ? 'أعلى نسبة تطابق' : 'Highest Match %'}</p>
                    <p className="text-lg font-black text-purple-600 dark:text-purple-400">{pct(vm.highestMatchPct)}</p>
                  </div>
                </div>

                {/* Main Table */}
                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.matrixTable}
                  </h3>
                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.triggerProduct}</th>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.recommendedProduct}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.confidence}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.lift}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5 bg-white dark:bg-transparent">
                        {topSlice(vm.ledger).map((item, i) => (
                          <tr key={i} className="hover:bg-purple-50/30 dark:hover:bg-white/5 font-medium transition-colors">
                            <td className="px-2.5 py-1.5 text-gray-950 dark:text-white">
                              <div className="flex flex-col">
                                <span className="font-bold">{item.trigger_name}</span>
                                <span className="text-[10px] text-slate-400">{item.trigger_sku}</span>
                              </div>
                            </td>
                            <td className="px-2.5 py-1.5 text-gray-950 dark:text-white">
                              <div className="flex flex-col">
                                <span className="font-semibold">{item.recommend_name}</span>
                                <span className="text-[10px] text-slate-400">{item.recommend_sku}</span>
                              </div>
                            </td>
                            <td className="px-2.5 py-1.5 text-end">
                              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                                {item.confidence !== null ? `${(item.confidence * 100).toFixed(0)}%` : '—'}
                              </span>
                            </td>
                            <td className="px-2.5 py-1.5 text-end font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                              {item.lift !== null ? `${item.lift.toFixed(1)}x` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={vm.ledger.length} />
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

export default A24BasketRecommendations;
