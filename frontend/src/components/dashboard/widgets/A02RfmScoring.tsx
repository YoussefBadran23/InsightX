'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A02 · RFM Scoring & Segmentation — "Who are my best and at-risk customers?"
//
// Treemap of customer segments, rendered with @nivo/treemap's ResponsiveTreeMapHtml
// (A02 is the ONLY component on Nivo — A01 and everything else stay on Recharts):
//   • node SIZE  = customers in the segment (`count`),
//   • node COLOR = segment health — green = healthy (Champions/Loyal/Potential),
//                  blue = new/neutral, amber→red = needs attention / at-risk,
//   • hover      = exact count, share of customers, and revenue (custom HTML tooltip).
//
// Rounded corners + a 2px white border aren't built-in TreeMap props, so we render a
// custom `nodeComponent` (plain absolutely-positioned divs that read the node's
// computed geometry and wire Nivo's hover handlers). animate={false} keeps the
// geometry static so we can position from node.x/y/width/height directly.
//
// Data is precomputed from the sales CSV by scripts/build_a02_rfm.py → a02_rfm.json
// (no platform/API in the loop). The hero numbers mirror A01's headline treatment.
//
// Drill-down drawer: "Granular Customer Roster" — segment filter pills, segment
// summary cards grid, and a scrollable customer table with colored RFM score badges.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveTreeMapHtml } from '@nivo/treemap';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney, formatMoney as fmtMoney } from '@/lib/currency';
import { Users, X, ArrowUpRight, Sparkles, TrendingUp, Lightbulb, AlertTriangle } from 'lucide-react';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';
export function A02RfmScoring() {
  const storeData = useAnalyticsStore((s) => s.modules['a02']) || {};
  const data = storeData;
  const drilldown = storeData;

interface Segment {
  segment: string;
  count: number;
  pct: number;
  revenue: number;
  rev_pct: number;
  avg_monetary: number;
}

interface TopCustomer {
  customer_id: string;
  name?: string;
  email?: string;
  recency_days: number;
  frequency: number;
  monetary: number;
  R: number;
  F: number;
  M: number;
  RFM_score: string;
  segment: string;
}

// Segment → soft, professional health colour + group (legend) + Arabic label.
type Health = 'healthy' | 'neutral' | 'risk';
const SEG: Record<string, { color: string; health: Health; ar: string }> = {
  'Champions':           { color: '#059669', health: 'healthy', ar: 'الأبطال' },
  'Loyal Customers':     { color: '#10b981', health: 'healthy', ar: 'العملاء الأوفياء' },
  'Potential Loyalists': { color: '#34d399', health: 'healthy', ar: 'أوفياء محتملون' },
  'New Customers':       { color: '#3b82f6', health: 'neutral', ar: 'عملاء جدد' },
  'Promising':           { color: '#818cf8', health: 'neutral', ar: 'واعدون' },
  'Need Attention':      { color: '#f59e0b', health: 'risk',    ar: 'يحتاجون اهتمامًا' },
  'About to Sleep':      { color: '#fb923c', health: 'risk',    ar: 'على وشك الخمول' },
  'Hibernating':         { color: '#f97316', health: 'risk',    ar: 'خاملون' },
  'At Risk':             { color: '#ef4444', health: 'risk',    ar: 'معرّضون للخطر' },
  'Cannot Lose Them':    { color: '#e11d48', health: 'risk',    ar: 'لا يمكن خسارتهم' },
  'Lost':                { color: '#b91c1c', health: 'risk',    ar: 'مفقودون' },
  'Other':               { color: '#94a3b8', health: 'neutral', ar: 'أخرى' },
};
const FALLBACK = { color: '#94a3b8', health: 'neutral' as Health, ar: '' };
const meta = (s: string) => SEG[s] ?? FALLBACK;

const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

const segments = (data.segments as Segment[]) || [];
const topCustomers = (data as { top_customers: TopCustomer[] }).top_customers ?? [];
const summary = (data as { summary: { n_customers: number; avg_monetary: number; total_revenue: number } }).summary || { n_customers: 0, avg_monetary: 0, total_revenue: 0 };

const fmtInt = (v: number) => new Intl.NumberFormat(undefined).format(v);

// ── Nivo nested data: a root whose children are the segments (largest first) ──
interface Datum {
  name: string;
  nameAr: string;
  color: string;
  loc: number; // value accessor (segment size = customer count)
  count: number;
  pct: number;
  revenue: number;
  rev_pct: number;
}
const treeData = {
  name: 'root',
  color: 'transparent',
  children: [...segments]
    .sort((a, b) => b.count - a.count)
    .map<Datum>((s) => ({
      name: s.segment,
      nameAr: meta(s.segment).ar || s.segment,
      color: meta(s.segment).color,
      loc: s.count,
      count: s.count,
      pct: s.pct,
      revenue: s.revenue,
      rev_pct: s.rev_pct,
    })),
};

// Nivo's ComputedNode type is heavily generic; we only read a known subset.
interface NivoNode {
  data: Datum;
  x: number;
  y: number;
  width: number;
  height: number;
  onMouseEnter?: (e: unknown) => void;
  onMouseMove?: (e: unknown) => void;
  onMouseLeave?: (e: unknown) => void;
}

// ── Custom HTML node: rounded corners + 2px white border + size-gated label ──
function SegNode({ node, lang }: { node: NivoNode; lang: 'en' | 'ar' }) {
  const d = node.data;
  const w = node.width ?? 0;
  const h = node.height ?? 0;
  const showLabel = w > 60 && h > 30;
  const name = lang === 'ar' ? d.nameAr || d.name : d.name;
  return (
    <div
      onMouseEnter={node.onMouseEnter}
      onMouseMove={node.onMouseMove}
      onMouseLeave={node.onMouseLeave}
      className="border-2 border-white dark:border-[#111622]"
      style={{
        position: 'absolute',
        top: node.y,
        left: node.x,
        width: w,
        height: h,
        background: d.color || FALLBACK.color,
        borderRadius: 6,
        boxSizing: 'border-box',
        overflow: 'hidden',
        padding: '6px 8px',
        cursor: 'default',
        fontFamily: SANS,
      }}
    >
      {showLabel && (
        <>
          <div
            style={{
              color: '#ffffff',
              fontSize: 11,
              fontWeight: 700,
              lineHeight: 1.2,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {name}
          </div>
          {h > 44 && (
            <div style={{ color: 'rgba(255,255,255,0.85)', fontSize: 10, fontWeight: 600, marginTop: 2 }}>
              {fmtInt(d.count)}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Custom HTML tooltip: segment · exact count · revenue (currency) ──
function SegTooltip({ node, lang }: { node: NivoNode; lang: 'en' | 'ar' }) {
  const d = node.data;
  const name = lang === 'ar' ? d.nameAr || d.name : d.name;
  const L = lang === 'ar'
    ? { c: 'عميل', share: 'من العملاء', rev: 'الإيراد' }
    : { c: 'customers', share: 'of customers', rev: 'revenue' };
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-[#111622]/95" style={{ fontFamily: SANS }}>
      <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white">
        <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: meta(d.name).color }} />
        {name}
      </div>
      <div className="mt-1 text-slate-600 dark:text-slate-400">
        <b className="text-gray-900 dark:text-white">{fmtInt(d.count)}</b> {L.c} · {d.pct}% {L.share}
      </div>
      <div className="text-slate-600 dark:text-slate-400">
        {L.rev}: <b className="text-gray-900 dark:text-white">{fmtMoney(d.revenue, false)}</b> · {d.rev_pct}%
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className="inline-block h-2 w-2 rounded-sm" style={{ background: color }} />
      {label}
    </span>
  );
}

// ── RFM Score Pill: shows each of R, F, M as a small colored pip ──
function RfmPills({ R, F, M }: { R: number; F: number; M: number }) {
  const color = (v: number) => {
    if (v >= 5) return 'bg-emerald-500';
    if (v >= 3) return 'bg-amber-400';
    return 'bg-red-500';
  };
  return (
    <span className="inline-flex items-center gap-0.5">
      {([['R', R], ['F', F], ['M', M]] as [string, number][]).map(([label, val]) => (
        <span
          key={label}
          className={`inline-flex items-center rounded px-1 py-0.5 text-[10px] font-bold text-white leading-none ${color(val)}`}
          title={`${label}: ${val}`}
        >
          {val}
        </span>
      ))}
    </span>
  );
}

// ── Segment summary row — single compact line per segment (dot · name ·
//    count · revenue); full stats on hover. Replaces the tall stacked cards
//    that pushed the drawer past the viewport. ──
function SegmentCard({ seg }: { seg: Segment }) {
  const color = meta(seg.segment).color;
  return (
    <div
      className="flex items-center justify-between gap-2 px-2.5 py-1.5 transition-colors hover:bg-gray-50/60 dark:hover:bg-white/5"
      title={`${seg.segment} — ${fmtInt(seg.count)} customers · ${fmtMoney(seg.revenue)} revenue · ${fmtMoney(seg.avg_monetary)} avg spend`}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
        <span className="truncate text-[11px] font-semibold text-gray-900 dark:text-white">
          {seg.segment}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2.5 tabular-nums">
        <span className="text-[11px] font-bold text-gray-900 dark:text-white">{fmtInt(seg.count)}</span>
        <span className="w-16 text-end text-[10px] font-medium text-slate-400">{fmtMoney(seg.revenue, true)}</span>
      </div>
    </div>
  );
}


  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeSegment, setActiveSegment] = useState<string | null>(null);

  const L = language === 'ar'
    ? { customers: 'عميل', avg: 'متوسط الإنفاق', healthy: 'صحي', neutral: 'جديد', risk: 'معرّض للخطر', ar: true }
    : { customers: 'customers', avg: 'avg spend', healthy: 'Healthy', neutral: 'New', risk: 'At-risk', ar: false };

  // ── ResizeObserver — compact (<400 px) / wide (>680 px) ──────────────────
  const containerRef = useRef<HTMLDivElement>(null);
  const [cw, setCw]  = useState(400);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    setCw(el.offsetWidth);
    const ro = new ResizeObserver(([entry]) => setCw(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const compact = cw < 400;
  const wide    = cw > 680;

  // Inject the active language into Nivo's node + tooltip renderers.
  // Named inner components so eslint's react/display-name is satisfied.
  const nodeComponent = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const NivoNodeRenderer = (props: any) => <SegNode node={props.node} lang={language} />;
    return NivoNodeRenderer;
  }, [language]);
  const tooltip = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const NivoTooltipRenderer = (props: any) => <SegTooltip node={props.node} lang={language} />;
    return NivoTooltipRenderer;
  }, [language]);

  // Sorted segments for summary cards
  const sortedSegments = useMemo(
    () => [...segments].sort((a, b) => b.count - a.count),
    []
  );

  // Unique segment names (in order of count) for filter pills
  const segmentNames = useMemo(() => sortedSegments.map((s) => s.segment), [sortedSegments]);

  // Filtered top customers
  const filteredCustomers = useMemo(
    () => activeSegment ? topCustomers.filter((c) => c.segment === activeSegment) : topCustomers,
    [activeSegment]
  );

  return (
    <div ref={containerRef} className="flex h-full w-full flex-col">
      {/* Hero numbers (mirrors A01) + a compact health legend. */}
      <div className={`flex items-start justify-between gap-3 ${compact ? 'flex-col' : ''}`}>
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className={`font-bold leading-none text-gray-900 dark:text-white ${compact ? 'text-xl' : 'text-2xl'}`}>{fmtInt(summary.n_customers)}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400">{L.customers}</span>
          <span className="text-xs text-slate-400 dark:text-slate-500">· {L.avg} {fmtMoney(summary.avg_monetary)}</span>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
          <LegendDot color="#10b981" label={L.healthy} />
          <LegendDot color="#3b82f6" label={L.neutral} />
          <LegendDot color="#ef4444" label={L.risk} />
        </div>
      </div>

      <div className="relative mt-2 min-h-[160px] flex-1">
        <ResponsiveTreeMapHtml
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          data={treeData as any}
          identity="name"
          value="loc"
          leavesOnly
          innerPadding={2}
          outerPadding={0}
          enableLabel={false}
          nodeOpacity={1}
          borderWidth={0}
          animate={false}
          isInteractive
          nodeComponent={nodeComponent}
          tooltip={tooltip}
        />
      </div>

      {/* ── Trigger Button ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="mt-2 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Users className="h-3.5 w-3.5 text-emerald-500" />
        <span>{ar ? 'عرض قائمة العملاء' : 'View Customer Roster'}</span>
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
              {/* ── Drawer Header ── */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-emerald-500" />
                  <div>
                    <h2 className="text-base font-bold text-gray-900 dark:text-white">
                      {ar ? 'قائمة العملاء التفصيلية' : 'Granular Customer Roster'}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {ar
                        ? `${fmtInt(summary.n_customers)} عميل موزعون على ${segmentNames.length} شرائح`
                        : `${fmtInt(summary.n_customers)} customers across ${segmentNames.length} segments`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="a02" data={storeData} />
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* ── Segment Filter Pills ── */}
              <div className="flex flex-wrap gap-2 border-b border-gray-100 px-6 py-3 dark:border-white/5">
                <button
                  onClick={() => setActiveSegment(null)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    activeSegment === null
                      ? 'bg-primary text-white'
                      : 'bg-gray-100 text-slate-600 hover:bg-gray-200 dark:bg-white/10 dark:text-slate-300 dark:hover:bg-white/15'
                  }`}
                >
                  {ar ? 'الكل' : 'All'}
                </button>
                {segmentNames.map((name) => (
                  <button
                    key={name}
                    onClick={() => setActiveSegment(activeSegment === name ? null : name)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      activeSegment === name
                        ? 'text-white'
                        : 'bg-gray-100 text-slate-600 hover:bg-gray-200 dark:bg-white/10 dark:text-slate-300 dark:hover:bg-white/15'
                    }`}
                    style={activeSegment === name ? { backgroundColor: meta(name).color } : undefined}
                  >
                    {name}
                  </button>
                ))}
              </div>

              {/* ── Drawer Content ── */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-5">

                  {/* ── Left Panel: Segment Summary (compact list, col-span-2) ── */}
                  <div className="lg:col-span-2">
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {ar ? 'ملخص الشرائح' : 'Segment Summary'}
                    </h3>
                    <div className="divide-y divide-gray-100 overflow-hidden rounded-lg border border-gray-100 bg-white dark:divide-white/5 dark:border-white/5 dark:bg-[#1c222e]">
                      {sortedSegments.map((seg) => (
                        <SegmentCard key={seg.segment} seg={seg} />
                      ))}
                    </div>

                    {/* ── AI Insights — under the segment summary ── */}
                    <div className="mt-3">
                      <DrawerInsights insights={storeData.insights} data={storeData} />
                    </div>
                  </div>

                  {/* ── Right Panel: Customer Roster Table (col-span-3) ── */}
                  <div className="lg:col-span-3 flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {ar ? 'قائمة العملاء' : 'Customer Roster'}
                      </h3>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 italic">
                        {ar
                          ? 'عرض أفضل 20 عميلاً حسب الإنفاق — صدّر CSV للقائمة الكاملة'
                          : 'Showing top 20 customers by spend — export CSV for full list'}
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start font-bold">
                              {ar ? 'رقم العميل' : 'Customer'}
                            </th>
                            <th className="px-2.5 py-1.5 text-start font-bold">
                              {ar ? 'الاسم' : 'Name'}
                            </th>
                            <th className="px-2.5 py-1.5 text-center font-bold">
                              {ar ? 'درجة RFM' : 'RFM Score'}
                            </th>
                            <th className="px-2.5 py-1.5 text-start font-bold">
                              {ar ? 'الشريحة' : 'Segment'}
                            </th>
                            <th className="px-2.5 py-1.5 text-end font-bold">
                              {ar ? 'الأخيرة (أيام)' : 'Recency'}
                            </th>
                            <th className="px-2.5 py-1.5 text-end font-bold">
                              {ar ? 'التكرار' : 'Frequency'}
                            </th>
                            <th className="px-2.5 py-1.5 text-end font-bold">
                              {ar ? 'الإنفاق' : 'Spend'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {filteredCustomers.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="px-3 py-6 text-center text-slate-400 dark:text-slate-500">
                                {ar ? 'لا يوجد عملاء في هذه الشريحة ضمن أفضل 20' : 'No customers in this segment within the top 20'}
                              </td>
                            </tr>
                          ) : (
                            topSlice(filteredCustomers).map((c) => (
                              <tr
                                key={c.customer_id}
                                className="hover:bg-emerald-50/20 dark:hover:bg-white/5 transition-colors"
                              >
                                {/* Customer ID */}
                                <td className="px-2.5 py-1.5 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                  {c.customer_id}
                                </td>
                                <td className="px-2.5 py-1.5 font-semibold text-gray-900 dark:text-white">
                                  {c.name && c.name !== c.customer_id ? c.name : c.customer_id}
                                </td>
                                {/* RFM Score Pills */}
                                <td className="px-2.5 py-1.5 text-center">
                                  <RfmPills R={c.R} F={c.F} M={c.M} />
                                </td>
                                {/* Segment Badge */}
                                <td className="px-2.5 py-1.5">
                                  <span
                                    className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                                    style={{ backgroundColor: meta(c.segment).color }}
                                  >
                                    {c.segment}
                                  </span>
                                </td>
                                {/* Recency */}
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-300">
                                  {c.recency_days}d
                                </td>
                                {/* Frequency */}
                                <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-300">
                                  {fmtInt(c.frequency)}
                                </td>
                                {/* Spend */}
                                <td className="px-2.5 py-1.5 text-end tabular-nums font-bold text-gray-900 dark:text-white">
                                  {fmtMoney(c.monetary, false)}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                        <TopNote total={filteredCustomers.length} />
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>{/* /drawer-content */}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

export default A02RfmScoring;
