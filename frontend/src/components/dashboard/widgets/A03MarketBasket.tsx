'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A03 · Market Basket Analysis — "What's bought together?"
//
// A horizontal (Recharts layout="vertical") "Top pairs" leaderboard. Each bar is a
// product pair; bar length = LIFT (how many× more often the two sell together than
// chance). Horizontal bars swallow long product names without the clipping the A02
// experiment hit, and read top-down like a leaderboard.
//
//   • hero numbers = Multi-Item Baskets + Multi-Item Rate (cross-sell health),
//   • Y label      = antecedent_name + consequent_name (SKUs hidden from the UI),
//   • click a bar  = drill-down modal with the underlying math + a "Create Bundle"
//                    placeholder (product-thinking: turn the rule into an action).
//
// Recharts (not Nivo) on purpose — a standard bar chart is rock-solid here and keeps
// the bundle lean. Data is precomputed from the sales CSV by
// scripts/build_a03_market_basket.py → a03_market_basket.json (no platform/API).
//
// DRAWER: "Product Affinity Matrix & Bundle Estimator"
//   • Left panel  — Full 25-pair affinity table with lift badges, confidence bars,
//                   revenue impact; row click re-uses the existing pair modal.
//   • Right panel — Top-5 bundle opportunity cards sorted by revenue_impact desc.
//   • Summary bar — 4 stat tiles at drawer top.
// ─────────────────────────────────────────────────────────────────────────────
import { useMemo, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Plus, Sparkles, Layers, ArrowUpRight, ShoppingCart, AlertTriangle } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

export function A03MarketBasket({ compact = false }: { compact?: boolean }) {
  const storeData = useAnalyticsStore((s) => s.modules['A03_market_basket'] || s.modules['a03']) || {};
  const data = storeData;
  const drilldown = storeData;
  const ar = useUiStore((s) => s.language === 'ar');

const PRIMARY = '#137fec';
const TOP_N = 5; // top-5 pairs — fits the 200px card body without squishing Y labels

interface Pair {
  antecedent: string;
  consequent: string;
  antecedent_name: string | null;
  consequent_name: string | null;
  co_occurrences: number;
  support: number;
  confidence: number;
  lift: number;
  revenue_impact: number;
}

const currency = (data as { currency?: string }).currency || 'USD';
const rawSummary = (data as any).summary || {};
const summary = {
  n_multi_item_baskets: rawSummary.n_multi_item_baskets || 0,
  multi_item_pct: rawSummary.multi_item_pct || 0,
  avg_basket_size: rawSummary.avg_basket_size || 0,
  max_basket_size: rawSummary.max_basket_size || 0,
};
const allPairs = ((data as { top_pairs?: Pair[] }).top_pairs ?? []);

const fmtInt = (v: number) => new Intl.NumberFormat(undefined).format(v);
function fmtMoney(value: number, compact = true): string {
  if (typeof value !== 'number' || Number.isNaN(value)) value = 0;
  return formatMoney(value, compact);
}
// Blue ramp: #1 (highest lift) strongest, fading down the leaderboard.
function colorFor(i: number, n: number): string {
  const t = n > 1 ? i / (n - 1) : 0;
  return `rgba(19,127,236,${(1 - t * 0.55).toFixed(3)})`;
}

interface Row extends Pair { key: string; antName: string; conName: string }

// ── Lift badge: green > 1.3 | blue 1.0–1.3 | amber < 1.0 ──
function LiftBadge({ lift }: { lift: number }) {
  let cls = '';
  if (lift > 1.3) {
    cls = 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400';
  } else if (lift >= 1.0) {
    cls = 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400';
  } else {
    cls = 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-500';
  }
  return (
    <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${cls}`}>
      {lift.toFixed(2)}×
    </span>
  );
}

// ── Confidence mini-bar ──
function ConfidenceBar({ confidence }: { confidence: number }) {
  const pct = Math.round(confidence * 100);
  return (
    <div className="flex items-center gap-1.5">
      <div className="h-1.5 w-14 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
        <div
          className="h-full rounded-full bg-blue-500"
          style={{ width: `${Math.min(pct * 3, 100)}%` }}
        />
      </div>
      <span className="tabular-nums text-[10px] text-slate-500 dark:text-slate-400">{pct}%</span>
    </div>
  );
}


  const [selected, setSelected] = useState<Row | null>(null);
  const [bundleNote, setBundleNote] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [portalNode, setPortalNode] = useState<HTMLElement | null>(null);

  // Create a stable container for portals to avoid document.body hydration/unmount conflicts
  useEffect(() => {
    const node = document.createElement('div');
    node.id = 'a03-portal-root';
    document.body.appendChild(node);
    setPortalNode(node);
    return () => {
      if (document.body.contains(node)) {
        document.body.removeChild(node);
      }
    };
  }, []);

  const L = ar
    ? { baskets: 'سلة متعددة', rate: 'معدّل التعدد', lift: 'الرفع', empty: 'لا توجد أزواج متكررة بعد',
        soldTogether: 'تُباع معًا', vsChance: 'مقابل الصدفة', confidence: 'الثقة', cooc: 'مرات التكرار',
        revImpact: 'الأثر على الإيراد', math: 'الأساس الحسابي', recommended: 'موصى به',
        exploreMatrix: 'استكشاف مصفوفة التقارب الكاملة',
        drawerTitle: 'مصفوفة تقارب المنتجات',
        topBundles: 'أفضل فرص التجميع',
        aiInsights: 'رؤى الذكاء الاصطناعي',
        avgTx: 'متوسط المعاملة',
        rankCol: 'الترتيب', productPair: 'زوج المنتجات', coocCol: 'التكرار',
        confCol: 'الثقة', liftCol: 'الرفع', revenueCol: 'الأثر الإيرادي',
        totalPairs: 'إجمالي الأزواج', multiItemRate: 'معدّل التعدد', avgBasket: 'متوسط السلة', maxBasket: 'أكبر سلة',
        close: 'إغلاق',
      }
    : { baskets: 'multi-item baskets', rate: 'multi-item rate', lift: 'lift', empty: 'No frequent pairs yet',
        soldTogether: 'sold together', vsChance: '× vs. chance', confidence: 'confidence', cooc: 'co-occurrences',
        revImpact: 'revenue impact', math: 'The math', recommended: 'Recommended',
        exploreMatrix: 'Explore Full Affinity Matrix',
        drawerTitle: 'Product Affinity Matrix',
        topBundles: 'Top Bundle Opportunities',
        aiInsights: 'AI Insights',
        avgTx: 'Avg transaction',
        rankCol: 'Rank', productPair: 'Product Pair', coocCol: 'Co-occ.',
        confCol: 'Confidence', liftCol: 'Lift', revenueCol: 'Revenue Impact',
        totalPairs: 'Total Pairs', multiItemRate: 'Multi-item Rate', avgBasket: 'Avg Basket Size', maxBasket: 'Max Basket',
        close: 'Close',
      };

  const rows: Row[] = useMemo(
    () =>
      allPairs.slice(0, TOP_N).map((p) => ({
        ...p,
        key: `${p.antecedent}__${p.consequent}`,
        antName: p.antecedent_name || p.antecedent,
        conName: p.consequent_name || p.consequent,
      })),
    [],
  );
  // All 25 pairs as Row objects (for the drawer table)
  const allRows: Row[] = useMemo(
    () =>
      allPairs.map((p) => ({
        ...p,
        key: `${p.antecedent}__${p.consequent}`,
        antName: p.antecedent_name || p.antecedent,
        conName: p.consequent_name || p.consequent,
      })),
    [],
  );

  // Top-5 by revenue_impact descending (for bundle cards)
  const topBundleRows: Row[] = useMemo(
    () => [...allRows].sort((a, b) => b.revenue_impact - a.revenue_impact).slice(0, 5),
    [allRows],
  );

  return (
    <div className="flex h-full w-full flex-col">
      {/* Hero numbers (mirrors A01/A02): cross-sell health at a glance. */}
      {!compact && (
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-2xl font-bold leading-none text-gray-900 dark:text-white">
              {fmtInt(summary.n_multi_item_baskets)}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">{L.baskets}</span>
            <span className="text-xs text-slate-400 dark:text-slate-500">· {summary.multi_item_pct}% {L.rate}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1 text-[10px] font-medium text-slate-400 dark:text-slate-500">
            <span className="inline-block h-2 w-2 rounded-sm" style={{ background: PRIMARY }} />
            {L.lift} ({L.vsChance})
          </div>
        </div>
      )}

      {/* Custom CSS leaderboard — fixed row heights + per-line truncation make
          overlap impossible in the small card body (Recharts axis ticks and
          multi-line category labels collided here). Each row drills into the
          same pair modal on click. */}
      <div className={`min-h-[160px] flex-1 ${compact ? 'mt-1' : 'mt-3'}`}>
        {rows.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400 dark:text-slate-500">
            {L.empty}
          </div>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {rows.map((r, i) => {
              const maxLift = rows[0]?.lift || 1;
              const pct = Math.max(10, Math.round((r.lift / maxLift) * 100));
              return (
                <li key={r.key}>
                  <button
                    type="button"
                    onClick={() => { setSelected(r); setBundleNote(false); }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-blue-50/60 dark:hover:bg-white/5"
                  >
                    <span className="w-3.5 shrink-0 text-center text-[10px] font-bold tabular-nums text-slate-300 dark:text-slate-600">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold leading-tight text-gray-900 dark:text-white" title={r.antName}>
                            {r.antName}
                          </p>
                          <p className="truncate text-[11px] leading-tight text-slate-500 dark:text-slate-400" title={r.conName}>
                            + {r.conName}
                          </p>
                        </div>
                        <span className="shrink-0">
                          <LiftBadge lift={r.lift} />
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/[0.06]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, background: colorFor(i, rows.length) }}
                        />
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* ── Drawer trigger button ── */}
      <button
        type="button"
        onClick={() => setIsDrawerOpen(true)}
        className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Layers className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.exploreMatrix}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* ── Drill-down modal: the underlying math + a "Create Bundle" placeholder ── */}
      {/* Portal to <body> so it overlays the viewport, not the 200px card body. */}
      {selected && portalNode && createPortal(
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-gray-200 bg-white p-4 shadow-2xl dark:border-white/10 dark:bg-surface-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-primary" />
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">{selected.lift.toFixed(2)}× {L.lift}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label={L.close}
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 rounded-lg bg-gray-50 p-3 text-sm dark:bg-white/5">
              <div className="font-semibold text-gray-900 dark:text-white">{selected.antName}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">+ {selected.conName}</div>
            </div>

            <div className="mt-3">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">{L.math}</p>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <Stat label={L.cooc} value={fmtInt(selected.co_occurrences)} />
                <Stat label={L.confidence} value={`${Math.round(selected.confidence * 100)}%`} />
                <Stat label={L.lift} value={`${selected.lift.toFixed(2)}×`} />
                <Stat label={L.revImpact} value={fmtMoney(selected.revenue_impact)} />
              </dl>
            </div>

            <div className="mt-4 rounded-lg bg-emerald-50/50 p-2.5 dark:bg-emerald-500/10">
              <div className="flex items-center gap-1.5 justify-center text-emerald-700 dark:text-emerald-400">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-bold uppercase tracking-wide">{L.recommended}</span>
              
              
              
              
              </div>
              </div>
              </div>
              </div>
          ,portalNode,
      )}

      {/* ── Slide-out Drawer: Product Affinity Matrix & Bundle Estimator ── */}
      {isDrawerOpen && portalNode &&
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
                  <Layers className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a03" data={storeData} />
                  <button
                    type="button"
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Content */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">

                {/* ── Global Summary Bar: 4 stat tiles ── */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <SummaryTile label={L.totalPairs} value={String(allRows.length)} />
                  <SummaryTile label={L.multiItemRate} value={`${summary.multi_item_pct}%`} />
                  <SummaryTile label={L.avgBasket} value={summary.avg_basket_size.toFixed(2)} />
                  <SummaryTile label={L.maxBasket} value={String((summary as { max_basket_size?: number }).max_basket_size ?? 6)} />
                </div>

                {/* ── Main Grid: Table (left) + Bundle Cards (right) ── */}
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">

                  {/* LEFT: Full Affinity Matrix Table (col-span-3) */}
                  <div className="lg:col-span-3 flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {ar ? `مصفوفة التقارب الكاملة — جميع الأزواج الـ ${allRows.length}` : `Full Affinity Matrix — All ${allRows.length} Pairs`}
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full table-fixed text-left text-xs border-collapse">
                        <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                          <tr>
                            {/* The two product columns were merged into a single
                                "Product Pair" column: it shows the concatenated
                                names (not raw IDs) and frees the width the fixed
                                numeric columns need so headers no longer crush. */}
                            <th className="px-2 py-2 font-bold w-8 align-middle whitespace-nowrap">{L.rankCol}</th>
                            <th className="px-2 py-2 font-bold align-middle">{L.productPair}</th>
                            <th className="px-2 py-2 text-center font-bold w-12 align-middle whitespace-nowrap">{L.coocCol}</th>
                            <th className="px-2 py-2 font-bold w-20 align-middle whitespace-nowrap">{L.confCol}</th>
                            <th className="px-2 py-2 font-bold w-14 align-middle whitespace-nowrap">{L.liftCol}</th>
                            <th className="px-2 py-2 text-end font-bold w-24 align-middle whitespace-nowrap">{L.revenueCol}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(allRows).map((r, i) => (
                            <tr
                              key={r.key}
                              className="cursor-pointer hover:bg-blue-50/30 dark:hover:bg-white/5 transition-colors"
                              onClick={() => { setSelected(r); setBundleNote(false); }}
                            >
                              <td className="px-2.5 py-2 font-bold text-gray-900 dark:text-white tabular-nums align-middle">
                                {i + 1}
                              </td>
                              <td className="px-2.5 py-2 align-middle">
                                {/* Concatenated product-name pair (e.g. "Product A + Product B"). */}
                                <span
                                  className="block truncate font-medium text-gray-800 dark:text-slate-200"
                                  title={`${r.antName} + ${r.conName}`}
                                >
                                  {r.antName}
                                  <span className="mx-1 font-bold text-slate-400 dark:text-slate-500">+</span>
                                  <span className="text-gray-600 dark:text-slate-400">{r.conName}</span>
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5 text-center tabular-nums text-slate-600 dark:text-slate-400">
                                {fmtInt(r.co_occurrences)}
                              </td>
                              <td className="px-2.5 py-1.5">
                                <ConfidenceBar confidence={r.confidence} />
                              </td>
                              <td className="px-2.5 py-1.5">
                                <LiftBadge lift={r.lift} />
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                                {fmtMoney(r.revenue_impact, false)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={allRows.length} />
                      </table>
                    </div>

                    {/* ── AI Insights — fills the space under the matrix ── */}
                    <DrawerInsights insights={storeData.insights} data={storeData} />
                  </div>

                  {/* RIGHT: Bundle Opportunity Estimator (col-span-2) */}
                  <div className="lg:col-span-2 flex flex-col gap-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {L.topBundles}
                    </h3>
                    <div className="flex flex-col gap-3">
                      {topBundleRows.map((r) => {
                        const avgTx = r.co_occurrences > 0 ? r.revenue_impact / r.co_occurrences : 0;
                        return (
                          <div
                            key={r.key}
                            className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm dark:border-white/5 dark:bg-white/5"
                          >
                            {/* Product names */}
                            <div className="flex items-start gap-1.5 flex-wrap">
                              <ShoppingCart className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
                              <span className="text-xs font-bold text-gray-900 dark:text-white leading-tight">
                                {r.antName}
                              </span>
                              <span className="text-[10px] font-semibold text-slate-400 leading-tight mt-0.5">🛒 +</span>
                              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-tight">
                                {r.conName}
                              </span>
                            </div>

                            {/* Stats row */}
                            <div className="mt-3 grid grid-cols-2 gap-2">
                              <div>
                                <p className="text-[10px] uppercase font-bold tracking-wide text-slate-400">{L.revImpact}</p>
                                <p className="mt-0.5 text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  {fmtMoney(r.revenue_impact, false)}
                                </p>
                              </div>
                              <div>
                                <p className="text-[10px] uppercase font-bold tracking-wide text-slate-400">{L.avgTx}</p>
                                <p className="mt-0.5 text-sm font-bold text-gray-900 dark:text-white tabular-nums">
                                  {fmtMoney(avgTx, false)}
                                </p>
                              </div>
                            </div>

                            {/* Lift badge + Recommendation */}
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <LiftBadge lift={r.lift} />
                              <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
                                <Sparkles className="h-3 w-3" />
                                {L.recommended}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>{/* /drawer-content */}
          </div>{/* /panel */}
        </div>,
        portalNode
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-100 px-2.5 py-1.5 dark:border-white/5">
      <dt className="text-[10px] font-medium uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className="mt-0.5 font-bold text-gray-900 dark:text-white">{value}</dd>
    </div>
  );
}

function SummaryTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col rounded-xl border border-gray-100 bg-gray-50/60 px-2.5 py-1.5 dark:border-white/5 dark:bg-white/5">
      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{label}</span>
      <span className="mt-1 text-xl font-extrabold leading-none text-gray-900 dark:text-white">{value}</span>
    </div>
  );
}

export default A03MarketBasket;
