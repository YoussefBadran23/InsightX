'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// C05 · Segment Breakdown — wired to C05_segment_breakdown live output.
// Module shape: { summary{n_customers,n_segments,top_segment{segment,pct,...}},
//                 segments[{segment,customers,pct,revenue?,rev_pct?,
//                           avg_revenue_per_customer?}], warning }
// The module is aggregate-only (no per-customer roster), so the drill-down
// shows the per-segment detail table instead of a customer roster.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { Users, X, ArrowUpRight, PieChart as PieChartIcon } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { money, num, pct, asNum } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

interface SegmentItem {
  segment: string;
  customers: number;
  pct: number | null;
  revenue: number | null;
  rev_pct: number | null;
  avg_revenue_per_customer: number | null;
}

interface C05VM {
  largestSegment: string;
  largestSegmentPct: number | null;
  segments: SegmentItem[];
}

const SEGMENT_PALETTE = ['#3b82f6', '#f59e0b', '#8b5cf6', '#10b981', '#ef4444', '#06b6d4', '#ec4899'];

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): C05VM | null {
  const segments: any[] = Array.isArray(raw?.segments) ? raw.segments : [];
  if (segments.length === 0) return null;
  const top = raw.summary?.top_segment;

  return {
    largestSegment: top?.segment ? String(top.segment) : String(segments[0].segment),
    largestSegmentPct: asNum(top?.pct ?? segments[0].pct),
    segments: segments.map((s) => ({
      segment: String(s.segment),
      customers: asNum(s.customers) ?? 0,
      pct: asNum(s.pct),
      revenue: asNum(s.revenue),
      rev_pct: asNum(s.rev_pct),
      avg_revenue_per_customer: asNum(s.avg_revenue_per_customer),
    })),
  };
}

function SegmentTooltip({ active, payload, colorOf }: { active?: boolean; payload?: any[]; colorOf: (seg: string) => string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as SegmentItem;
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white mb-1.5">
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colorOf(p.segment) }} />
        {p.segment}
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-4">
          <span>Customers:</span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {num(p.customers)} ({pct(p.pct)})
          </span>
        </div>
      </div>
    </div>
  );
}

export function C05SegmentBreakdown() {
  const raw = useAnalyticsStore((s) => s.modules['c05']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Stable color per segment (live segment names are dataset-specific).
  const colorOf = useMemo(() => {
    const map = new Map<string, string>();
    (vm?.segments ?? []).forEach((s, i) => map.set(s.segment, SEGMENT_PALETTE[i % SEGMENT_PALETTE.length]));
    return (seg: string) => map.get(seg) || '#3b82f6';
  }, [vm]);

  // Translations
  const L = ar
    ? {
        largestSegment: 'الشريحة الأكبر',
        viewDetails: 'عرض تفاصيل الشرائح',
        drawerTitle: 'تفاصيل الشرائح',
        detailTable: 'تفاصيل الشرائح',
        segment: 'الشريحة',
        customers: 'العملاء',
        pctOfCustomers: 'نسبة العملاء',
        revenue: 'الإيرادات',
        avgPerCustomer: 'متوسط الإيراد لكل عميل',
        close: 'إغلاق',
      }
    : {
        largestSegment: 'Largest Segment',
        viewDetails: 'View Segment Details',
        drawerTitle: 'Segment Details',
        detailTable: 'Per-Segment Breakdown',
        segment: 'Segment',
        customers: 'Customers',
        pctOfCustomers: '% of Customers',
        revenue: 'Revenue',
        avgPerCustomer: 'Avg Revenue / Customer',
        close: 'Close',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Summary section ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.largestSegment}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {vm.largestSegment}
            </span>
            <span className="text-xs font-semibold text-blue-500 bg-blue-50 dark:bg-blue-500/10 px-1.5 py-0.5 rounded">
              {pct(vm.largestSegmentPct)}
            </span>
          </div>
        </div>
      </div>

      {/* ── Donut Chart ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1 flex flex-col">
        <div className="flex-1 min-h-[120px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
              <Pie
                data={vm.segments}
                dataKey="customers"
                nameKey="segment"
                cx="50%"
                cy="50%"
                innerRadius="60%"
                outerRadius="90%"
                stroke="none"
                isAnimationActive={false}
                paddingAngle={2}
              >
                {vm.segments.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={colorOf(entry.segment)} />
                ))}
              </Pie>
              <Tooltip content={<SegmentTooltip colorOf={colorOf} />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 justify-center shrink-0 mt-1">
          {vm.segments.map((entry, index) => (
            <div key={index} className="flex items-center gap-1 text-[10px] font-medium text-slate-600 dark:text-slate-400">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colorOf(entry.segment) }} />
              <span className="truncate">{entry.segment}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Users className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewDetails}</span>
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
                  <PieChartIcon className="h-5 w-5 text-blue-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="c05" data={raw} />
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">

                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                    {L.detailTable}
                  </h3>

                  <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                        <tr>
                          <th className="px-2.5 py-1.5 text-start font-bold">{L.segment}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.customers}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.pctOfCustomers}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.revenue}</th>
                          <th className="px-2.5 py-1.5 text-end font-bold">{L.avgPerCustomer}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {topSlice(vm.segments).map((s, i) => (
                          <tr key={s.segment + i} className="hover:bg-blue-50/10 dark:hover:bg-white/5 font-medium">
                            <td className="px-2.5 py-1.5 text-start">
                              <div className="flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colorOf(s.segment) }} />
                                <span className="text-gray-950 dark:text-white font-bold">{s.segment}</span>
                              </div>
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-700 dark:text-slate-300">
                              {num(s.customers)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-blue-600 dark:text-blue-400 font-bold">
                              {pct(s.pct)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-900 dark:text-slate-200">
                              {money(s.revenue)}
                            </td>
                            <td className="px-2.5 py-1.5 text-end font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                              {money(s.avg_revenue_per_customer)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <TopNote total={vm.segments.length} />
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

export default C05SegmentBreakdown;
