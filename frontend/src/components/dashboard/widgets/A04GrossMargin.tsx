'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// A04 · Gross Margin — "Are we actually profitable? Where do we make our money?"
//
// A Recharts ComposedChart over by_category (top 6 by revenue):
//   • stacked bars  = cost (neutral slate, bottom) + margin (green, top); the full
//                     stack height reads as REVENUE, the green slice is the profit,
//   • green line    = margin_pct on a secondary (right) % axis — efficiency, so you
//                     instantly see high-volume/thin-margin vs small/fat-margin
//                     categories (Electronics ~21% vs Beauty ~56%),
//   • hero          = Gross Margin (compact) + blended margin % (green) + PoP arrow,
//   • drawer        = "View Loss Makers" → portal slide-out Margin Bleed Ledger with
//                     KPI summary strip, SKU breakdown panel, and full 40-row table.
//
// Data is precomputed from the sales CSV by scripts/build_a04_gross_margin.py →
// a04_gross_margin.json + a04_loss_makers.json (no platform/API in the loop).
// ─────────────────────────────────────────────────────────────────────────────
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { X, Download, AlertTriangle, ArrowUpRight, ArrowDownRight, Sparkles } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';
import { DrawerCsvButton } from './DrawerCsvButton';
// Static mock removed in favor of live module output
export function A04GrossMargin() {
  const storeData = useAnalyticsStore((s) => s.modules['a04']) || {};
  const data = storeData;
  const drilldown = storeData;

const COST_COLOR   = '#e2e8f0'; // slate-200  — neutral COGS base
const MARGIN_COLOR = '#3b82f6'; // blue-500   — profit slice matches platform primary
const LINE_COLOR   = '#1d4ed8'; // blue-700   — margin% efficiency line
const RED = '#ef4444';

interface Cat { category: string; revenue: number; cost: number; margin: number; margin_pct: number; orders: number; rev_share_pct: number }
interface LossMaker { product_id: string; name: string | null; revenue: number; cost: number; margin: number; margin_pct: number; orders: number }
interface Trend { current_pct: number; previous_pct: number; delta_pts: number; window_days: number }

interface LmRow {
  sku: string;
  name: string;
  category: string;
  brand: string;
  cost: number;
  sale: number;
  bleed: number;
  order_id: string;
  date: string;
}

const summary = (data as {
  summary: { gross_margin: number; gross_margin_pct: number; n_loss_making: number; trend?: Trend };
}).summary;
const categories = ((data as { by_category?: Cat[] }).by_category ?? []);
const lossMakers = ((data as { loss_makers?: LossMaker[] }).loss_makers ?? []);

// New rich loss-maker rows from live module output
const lmLedger = (data as any).loss_makers_ledger;
const lmRows: LmRow[] = lmLedger?.loss_makers ?? [];
const lmMeta = {
  n_loss_making: lmLedger?.n_loss_making ?? 0,
  total_bleed: lmLedger?.total_bleed ?? 0,
  avg_bleed: lmLedger?.avg_bleed ?? 0,
  shown: lmLedger?.shown ?? 0,
};

const fmtInt = (v: number) => new Intl.NumberFormat(undefined).format(v);
function fmtMoney(value: number, compact = true, forceDecimals = false): string {
  return formatMoney(value, compact);
}
const shortCat = (s: string) => (s.length > 14 ? `${s.slice(0, 13)}…` : s);

function fmtDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
  } catch {
    return iso;
  }
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}


  const language = useUiStore((s) => s.language);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const ar = language === 'ar';
  const L = ar
    ? { gm: 'إجمالي الربح', viewLosers: 'عرض الخاسرين', losers: 'سجل نزيف الهامش — الخاسرون',
        product: 'المنتج', revenue: 'الإيراد', cost: 'التكلفة', margin: 'الهامش', export: 'تصدير CSV', close: 'إغلاق',
        vsPrev: 'مقابل الفترة السابقة', empty: 'لا توجد بيانات هامش',
        topSkus: 'أعلى الـ SKU خسارةً', bleedLedger: 'سجل نزيف الهامش',
        sku: 'الكود', name: 'المنتج', brand: 'العلامة', costCol: 'التكلفة', saleCol: 'السعر',
        bleedCol: 'النزيف', orderId: 'رقم الطلب', date: 'التاريخ', lines: 'أسطر' }
    : { gm: 'gross margin', viewLosers: 'View Loss Makers', losers: 'Margin Bleed Ledger — Loss-Makers',
        product: 'Product', revenue: 'Revenue', cost: 'Cost', margin: 'Margin', export: 'Export CSV', close: 'Close',
        vsPrev: 'vs prev 30d', empty: 'No margin data',
        topSkus: 'Top SKUs by Bleed', bleedLedger: 'Bleed Ledger',
        sku: 'SKU', name: 'Product Name', brand: 'Brand', costCol: 'Cost', saleCol: 'Sale Price',
        bleedCol: 'Bleed', orderId: 'Order ID', date: 'Date', lines: 'Lines' };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ChartTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;
    const c = payload[0].payload as Cat;
    return (
      <div className="max-w-[220px] rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
        <div className="font-semibold text-gray-900 dark:text-white">{c.category}</div>
        <div className="mt-1 flex flex-col gap-0.5 text-slate-500 dark:text-slate-400">
          <span>{L.revenue}: <b className="text-gray-900 dark:text-white">{fmtMoney(c.revenue)}</b></span>
          <span>{L.cost}: {fmtMoney(c.cost)}</span>
          <span style={{ color: LINE_COLOR }}>{L.margin}: <b>{fmtMoney(c.margin)}</b> · {c.margin_pct.toFixed(1)}%</span>
        </div>
      </div>
    );
  };

  const trend = summary.trend;
  const up = trend ? trend.delta_pts >= 0 : false;

  // ── SKU grouping for left panel ──────────────────────────────────────────
  const skuGroups = useMemo(() => {
    const map = new Map<string, { sku: string; name: string; lines: number; totalBleed: number }>();
    lmRows.forEach((r) => {
      const key = r.sku;
      if (!map.has(key)) map.set(key, { sku: r.sku, name: r.name, lines: 0, totalBleed: 0 });
      const g = map.get(key)!;
      g.lines += 1;
      g.totalBleed += r.bleed;
    });
    return Array.from(map.values())
      .sort((a, b) => a.totalBleed - b.totalBleed) // worst first (most negative)
      .slice(0, 8);
  }, []);

  const maxAbsBleed = useMemo(() => {
    if (!skuGroups.length) return 1;
    return Math.abs(skuGroups[0].totalBleed);
  }, [skuGroups]);

  // ── CSV export (new data) ────────────────────────────────────────────────
  const lossCsv = () => {
    const q = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
    const header = 'sku,name,category,brand,cost,sale,bleed,order_id,date';
    const rows = lmRows.map((r) =>
      `${q(r.sku)},${q(r.name)},${q(r.category)},${q(r.brand)},${r.cost},${r.sale},${r.bleed},${q(r.order_id)},${q(r.date)}`);
    downloadCsv('a04_loss_makers.csv', [header, ...rows].join('\n'));
  };

  // ── Are there actually any loss-making lines in the live data? ────────────
  const sumAny = summary as unknown as { gross_margin_pct: number; total_revenue?: number; n_loss_making?: number };
  const nLoss = lmMeta.n_loss_making || sumAny.n_loss_making || lmRows.length || lossMakers.length;
  const hasLoss = nLoss > 0;

  return (
    <div className="flex h-full w-full flex-col">
      {/* Hero: gross margin (compact) + blended % + PoP arrow · View Loss Makers */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-2xl font-bold leading-none text-gray-900 dark:text-white">
            {fmtMoney(summary.gross_margin, true, true)}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">{L.gm}</span>
          <span className="text-sm font-bold text-blue-600 dark:text-blue-400">· {summary.gross_margin_pct}%</span>
          {trend && (
            <span
              className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${up ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}
              title={`${trend.previous_pct}% → ${trend.current_pct}% (${L.vsPrev})`}
            >
              {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(trend.delta_pts).toFixed(1)}pts
            </span>
          )}
        </div>
      </div>

      {/* Compact legend — wraps cleanly at any card width */}
      {categories.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: COST_COLOR }} />{L.cost}</span>
          <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm" style={{ background: MARGIN_COLOR }} />{L.margin}</span>
          <span className="inline-flex items-center gap-1"><span className="h-[2px] w-3.5 rounded" style={{ background: LINE_COLOR }} />{ar ? 'الهامش %' : 'Margin %'}</span>
        </div>
      )}
      {/* min-h keeps the plot legible even when the card is short or span=1 */}
      <div className="relative mt-1.5 min-h-[200px] flex-1">
        {categories.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400 dark:text-slate-500">{L.empty}</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={categories} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="18%">
              <XAxis
                dataKey="category"
                angle={-30}
                textAnchor="end"
                height={56}
                interval={0}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
                tickFormatter={shortCat}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="left"
                width={42}
                tick={{ fontSize: 10, fill: '#94a3b8' }}
                tickFormatter={(v: number) => fmtMoney(v, true)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                width={34}
                domain={[0, (max: number) => Math.ceil(max / 10) * 10]}
                tick={{ fontSize: 10, fill: LINE_COLOR }}
                tickFormatter={(v: number) => `${Math.round(v)}%`}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
              <Bar yAxisId="left" dataKey="cost" stackId="a" fill={COST_COLOR} isAnimationActive={false} maxBarSize={56} />
              <Bar yAxisId="left" dataKey="margin" stackId="a" fill={MARGIN_COLOR} radius={[4, 4, 0, 0]} isAnimationActive={false} maxBarSize={56} />
              <Line yAxisId="right" type="monotone" dataKey="margin_pct" stroke={LINE_COLOR} strokeWidth={2.5} dot={false} activeDot={{ r: 6, fill: LINE_COLOR, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Full-width drill-down trigger button ── */}
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
        <span>{ar ? 'عرض سجل نزيف الهامش' : 'View Margin Bleed Ledger'}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* ── Upgraded Margin Bleed Ledger drawer (portal → viewport) ── */}
      {drawerOpen && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-50 flex overflow-hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
            onClick={() => setDrawerOpen(false)}
          />

          {/* Slide-out Panel — anchored at the end of the reading direction:
              right + slide-in-right for LTR, left + slide-in-left for Arabic. */}
          <div
            className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${ar ? 'mr-auto animate-slide-in-left' : 'ml-auto animate-slide-in-right'}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div dir={ar ? 'rtl' : 'ltr'} className="flex h-full flex-col overflow-hidden">
            {/* ── Drawer Header ── */}
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 dark:border-white/5">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
                <div>
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">{L.losers}</h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {fmtInt(lmMeta.n_loss_making)} loss-making order lines · Total bleed: {fmtMoney(lmMeta.total_bleed, false, false)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <DrawerCsvButton moduleKey="a04" data={storeData} />
                <button
                  type="button"
                  onClick={lossCsv}
                  className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-gray-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/10"
                >
                  <Download className="h-3.5 w-3.5" /> {L.export}
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label={L.close}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* ── KPI Summary Strip (only meaningful when there are loss-makers) ── */}
            {hasLoss && (
            <div className="flex shrink-0 items-center gap-3 border-b border-gray-100 bg-gray-50/60 px-6 py-3 dark:border-white/5 dark:bg-white/[0.03]">
              {/* Total Bleed */}
              <div className="flex flex-1 items-center gap-2 rounded-lg border border-red-100 bg-red-50 px-4 py-2.5 dark:border-red-500/20 dark:bg-red-500/10">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-red-400 dark:text-red-300">Total Bleed</div>
                  <div className="mt-0.5 text-base font-black tabular-nums text-red-600 dark:text-red-400">
                    {fmtMoney(lmMeta.total_bleed, false, false)}
                  </div>
                </div>
              </div>
              {/* Avg per line */}
              <div className="flex flex-1 items-center gap-2 rounded-lg border border-amber-100 bg-amber-50 px-4 py-2.5 dark:border-amber-500/20 dark:bg-amber-500/10">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-500 dark:text-amber-400">Avg per Line</div>
                  <div className="mt-0.5 text-base font-black tabular-nums text-amber-600 dark:text-amber-400">
                    {fmtMoney(lmMeta.avg_bleed, false, true)}
                  </div>
                </div>
              </div>
              {/* Loss-making lines */}
              <div className="flex flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-4 py-2.5 dark:border-white/10 dark:bg-white/5">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Loss-Making Lines</div>
                  <div className="mt-0.5 text-base font-black tabular-nums text-slate-700 dark:text-slate-200">
                    {fmtInt(lmMeta.n_loss_making)}
                  </div>
                </div>
              </div>
            </div>
            )}

            {/* ── Two-Panel Body ── */}
            <div className="flex min-h-0 flex-1 overflow-hidden">
              {hasLoss ? (
              <div className="grid w-full min-h-0 grid-cols-1 gap-0 lg:grid-cols-5">

                {/* ── Left Panel: Top SKUs by Bleed ── */}
                <div className="flex flex-col border-r border-gray-100 dark:border-white/5 lg:col-span-2">
                  <div className="shrink-0 border-b border-gray-100 px-5 py-3 dark:border-white/5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {L.topSkus}
                    </h3>
                    <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                      Grouped by SKU · top 8 worst offenders (of {lmMeta.shown} shown)
                    </p>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto">
                    <div className="divide-y divide-gray-100 dark:divide-white/5">
                      {skuGroups.map((g, i) => {
                        const barPct = Math.abs(g.totalBleed) / maxAbsBleed * 100;
                        return (
                          <div key={g.sku} className="group px-5 py-3 hover:bg-red-50/40 dark:hover:bg-red-500/5 transition-colors">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start gap-2 min-w-0">
                                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-slate-100 text-[9px] font-bold text-slate-500 dark:bg-white/10 dark:text-slate-400">
                                  {i + 1}
                                </span>
                                <div className="min-w-0">
                                  <div
                                    className="truncate text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400"
                                    title={g.sku}
                                  >
                                    {g.sku}
                                  </div>
                                  <div
                                    className="truncate text-xs font-semibold text-gray-800 dark:text-gray-200"
                                    title={g.name}
                                  >
                                    {g.name}
                                  </div>
                                  <div className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                                    {g.lines} {g.lines === 1 ? 'line' : 'lines'}
                                  </div>
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                <div className="text-sm font-black tabular-nums" style={{ color: RED }}>
                                  {fmtMoney(g.totalBleed, false, false)}
                                </div>
                              </div>
                            </div>
                            {/* Mini bar */}
                            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-red-100 dark:bg-red-500/10">
                              <div
                                className="h-full rounded-full bg-red-400 dark:bg-red-500 transition-all"
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* ── Right Panel: Bleed Ledger Table ── */}
                <div className="flex flex-col lg:col-span-3">
                  <div className="shrink-0 border-b border-gray-100 px-5 py-3 dark:border-white/5">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {L.bleedLedger}
                    </h3>
                    <p className="mt-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                      Showing {lmMeta.shown} worst order lines · sorted by bleed ↑
                    </p>
                  </div>
                  <div className="min-h-0 flex-1 overflow-auto">
                    <table className="w-full min-w-[520px] table-auto text-[13px] border-collapse">
                      <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-[#1c222e]">
                        <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                          <th className="px-3 py-2.5 text-center font-semibold w-8">#</th>
                          <th className="px-3 py-2.5 text-start font-semibold">{L.sku}</th>
                          <th className="px-3 py-2.5 text-start font-semibold">{L.name}</th>
                          <th className="px-3 py-2.5 text-start font-semibold">{L.brand}</th>
                          <th className="px-3 py-2.5 text-end font-semibold">{L.costCol}</th>
                          <th className="px-3 py-2.5 text-end font-semibold">{L.saleCol}</th>
                          <th className="px-4 py-2.5 text-end font-semibold">{L.bleedCol}</th>
                          <th className="hidden px-3 py-2.5 text-start font-semibold xl:table-cell">{L.orderId}</th>
                          <th className="hidden px-3 py-2.5 text-start font-semibold lg:table-cell">{L.date}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {lmRows.map((r, idx) => {
                          const severe = r.bleed < -300;
                          return (
                            <tr
                              key={`${r.order_id}-${idx}`}
                              className={`group transition-colors hover:bg-red-50/50 dark:hover:bg-red-500/5 ${
                                severe ? 'bg-red-50/60 dark:bg-red-500/[0.06]' : ''
                              }`}
                            >
                              <td className="px-3 py-2 text-center text-[10px] font-bold text-slate-300 dark:text-slate-600">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2">
                                <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                                  {r.sku}
                                </span>
                              </td>
                              <td className="max-w-[220px] px-3 py-2.5">
                                <span
                                  className="block truncate font-medium text-gray-800 dark:text-gray-200"
                                  title={r.name}
                                >
                                  {r.name}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-slate-500 dark:text-slate-400">{r.brand}</td>
                              <td className="px-3 py-2 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                {fmtMoney(r.cost, false, false)}
                              </td>
                              <td className="px-3 py-2 text-end tabular-nums text-slate-600 dark:text-slate-400">
                                {fmtMoney(r.sale, false, false)}
                              </td>
                              <td className="px-4 py-2 text-end tabular-nums font-black" style={{ color: RED }}>
                                {fmtMoney(r.bleed, false, false)}
                              </td>
                              <td className="hidden px-3 py-2.5 font-mono text-[11px] text-slate-400 dark:text-slate-500 xl:table-cell">
                                {r.order_id}
                              </td>
                              <td className="hidden whitespace-nowrap px-3 py-2.5 text-slate-500 dark:text-slate-400 lg:table-cell">
                                {fmtDate(r.date)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 py-12 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-500/10">
                    <ArrowUpRight className="h-7 w-7 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-base font-bold text-gray-900 dark:text-white">
                      {ar ? 'لا توجد أسطر خاسرة' : 'No loss-making lines'}
                    </p>
                    <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                      {ar
                        ? `كل فئة تبيع فوق التكلفة. هامش الربح الإجمالي ${sumAny.gross_margin_pct ?? 0}%.`
                        : `Every category sells above cost. Blended gross margin is ${sumAny.gross_margin_pct ?? 0}%.`}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* ── AI Insights — pinned to the bottom of the drawer ── */}
            <div className="shrink-0 border-t border-gray-100 bg-gray-50/40 px-6 py-3 dark:border-white/5 dark:bg-white/[0.02]">
              <DrawerInsights insights={storeData.insights} data={storeData} />
            
              
              
              </div>
              </div>
              </div>
              </div>
          ,document.body,
      )}
    </div>
  );
}

export default A04GrossMargin;
