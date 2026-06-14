'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
// ─────────────────────────────────────────────────────────────────────────────
// C01 · Demographics — wired to C01_demographics live output.
// Module shape: { summary{n_customers,has_gender,has_age,age_source},
//                 age_stats{n_with_age,avg_age,median_age,p10_age,p90_age,
//                           source}|null,
//                 age_distribution[{bucket,count,pct}]|null,
//                 gender_distribution[{gender,count,pct}]|null,
//                 revenue_by_age_bucket[{bucket,revenue}]|null, warning }
// The module emits MARGINAL age & gender distributions only (no age×gender
// cross-tab, no per-customer roster), so per plan §5 Tier-C default the
// widget renders the two marginals and the drawer shows their tables.
// ─────────────────────────────────────────────────────────────────────────────
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { Users, X, ArrowUpRight } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { money, num, pct, asNum, DASH } from '@/lib/widgets/format';
import { WidgetEmpty } from './WidgetEmpty';
import { DrawerInsights } from './DrawerInsights';
import { topSlice } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';
import { DrawerCsvButton } from './DrawerCsvButton';

const GENDER_COLORS: Record<string, string> = {
  male: '#3b82f6',
  female: '#ec4899',
};
const genderColor = (g: string) => GENDER_COLORS[g.toLowerCase()] || '#94a3b8';

interface AgeBucketItem {
  bucket: string;
  count: number;
  pct: number | null;
  revenue: number | null;
}

interface GenderItem {
  gender: string;
  count: number;
  pct: number | null;
}

interface C01VM {
  avgAge: number | null;
  topCohort: { name: string; pct: number | null };
  ageBuckets: AgeBucketItem[];   // [] when the CSV had no age/birth_date
  genders: GenderItem[];         // [] when the CSV had no gender
}

/** Map the live module output → the view-model the JSX renders. */
function normalize(raw: any): C01VM | null {
  const ageDist: any[] = Array.isArray(raw?.age_distribution) ? raw.age_distribution : [];
  const genderDist: any[] = Array.isArray(raw?.gender_distribution) ? raw.gender_distribution : [];
  if (ageDist.length === 0 && genderDist.length === 0) return null;

  const revByBucket = new Map<string, number>(
    (Array.isArray(raw.revenue_by_age_bucket) ? raw.revenue_by_age_bucket : []).map((r: any) => [
      String(r.bucket),
      asNum(r.revenue) ?? 0,
    ]),
  );

  const ageBuckets: AgeBucketItem[] = ageDist.map((b) => ({
    bucket: String(b.bucket),
    count: asNum(b.count) ?? 0,
    pct: asNum(b.pct),
    revenue: revByBucket.has(String(b.bucket)) ? revByBucket.get(String(b.bucket))! : null,
  }));

  const genders: GenderItem[] = genderDist.map((g) => ({
    gender: String(g.gender),
    count: asNum(g.count) ?? 0,
    pct: asNum(g.pct),
  }));

  // Top cohort: biggest age bucket if ages exist, else biggest gender group.
  let topCohort: C01VM['topCohort'] = { name: DASH, pct: null };
  if (ageBuckets.length > 0) {
    const top = ageBuckets.slice().sort((a, b) => b.count - a.count)[0];
    if (top.count > 0) topCohort = { name: top.bucket, pct: top.pct };
  } else if (genders.length > 0) {
    const top = genders[0];
    topCohort = { name: top.gender, pct: top.pct };
  }

  return {
    avgAge: asNum(raw.age_stats?.avg_age),
    topCohort,
    ageBuckets,
    genders,
  };
}

export function C01Demographics() {
  const raw = useAnalyticsStore((s) => s.modules['c01']) || {};
  const vm = useMemo(() => normalize(raw), [raw]);

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const L = ar
    ? {
        topCohort: 'الفئة الأعلى',
        avgAge: 'متوسط العمر',
        viewDetails: 'عرض تفاصيل الديموغرافيا',
        drawerTitle: 'تفاصيل الديموغرافيا',
        ageTable: 'التوزيع العمري',
        genderTable: 'التوزيع حسب الجنس',
        ageBucket: 'الفئة العمرية',
        customers: 'العملاء',
        share: 'النسبة',
        revenue: 'الإيرادات',
        gender: 'الجنس',
        close: 'إغلاق',
        years: 'سنة',
        customersAxis: 'العملاء',
      }
    : {
        topCohort: 'Top Cohort',
        avgAge: 'Avg Age',
        viewDetails: 'View Demographic Detail',
        drawerTitle: 'Demographics Detail',
        ageTable: 'Age Distribution',
        genderTable: 'Gender Distribution',
        ageBucket: 'Age Bracket',
        customers: 'Customers',
        share: 'Share',
        revenue: 'Revenue',
        gender: 'Gender',
        close: 'Close',
        years: 'years',
        customersAxis: 'Customers',
      };

  if (!vm) return <WidgetEmpty message={raw.warning} />;

  // Main chart: age distribution when available, otherwise gender distribution.
  const chartIsAge = vm.ageBuckets.length > 0;
  const chartData = chartIsAge
    ? vm.ageBuckets.map((b) => ({ label: b.bucket, count: b.count, color: '#3b82f6' }))
    : vm.genders.map((g) => ({ label: g.gender, count: g.count, color: genderColor(g.gender) }));

  return (
    <div className="flex h-full w-full flex-col justify-between">
      {/* ── Summary Section ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.topCohort}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-gray-900 dark:text-white leading-none">
              {vm.topCohort.name}
            </span>
            <span className="text-xs font-semibold text-emerald-500">
              {pct(vm.topCohort.pct)}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.avgAge}
          </span>
          <span className="text-sm font-extrabold text-blue-600 dark:text-blue-400 mt-0.5">
            {vm.avgAge !== null ? `${num(vm.avgAge, 1)} ${L.years}` : '—'}
          </span>
        </div>
      </div>

      {/* ── Main Bar Chart (age marginal, or gender when no age data) ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" opacity={0.5} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fontWeight: 'bold', fill: '#94a3b8' }}
              dy={5}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: '#94a3b8' }}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-1.5">{label}</div>
                    <div className="flex justify-between gap-4 text-slate-700 dark:text-slate-200">
                      <span>{L.customersAxis}</span>
                      <span className="font-semibold">{num(payload[0].value as number)}</span>
                    </div>
                  </div>
                );
              }}
              cursor={{ fill: 'currentColor', opacity: 0.04 }}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* ── Gender split legend (when both marginals exist) ── */}
      {vm.genders.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 justify-center mt-2 mb-2">
          {vm.genders.map((g) => (
            <div key={g.gender} className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-700 dark:text-slate-300 capitalize">
              <span className="w-2.5 h-2.5 rounded" style={{ backgroundColor: genderColor(g.gender) }} />
              {g.gender} · {pct(g.pct, 0)}
            </div>
          ))}
        </div>
      )}

      {/* ── Action Trigger ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Users className="h-3.5 w-3.5 text-pink-500" />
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
                  <Users className="h-5 w-5 text-pink-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <DrawerCsvButton moduleKey="c01" data={raw} />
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

                {/* Age distribution table */}
                {vm.ageBuckets.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.ageTable}
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.ageBucket}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.customers}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.share}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.revenue}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(vm.ageBuckets).map((b) => (
                            <tr key={b.bucket} className="hover:bg-pink-50/10 dark:hover:bg-white/5 font-medium">
                              <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-bold">{b.bucket}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{num(b.count)}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-blue-600 dark:text-blue-400 font-bold">{pct(b.pct)}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-900 dark:text-slate-200">{money(b.revenue)}</td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={vm.ageBuckets.length} />
                      </table>
                    </div>
                  </div>
                )}

                {/* Gender distribution table */}
                {vm.genders.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-1">
                      {L.genderTable}
                    </h3>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-gray-50 dark:bg-[#1c222e] text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start font-bold">{L.gender}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.customers}</th>
                            <th className="px-2.5 py-1.5 text-end font-bold">{L.share}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(vm.genders).map((g) => (
                            <tr key={g.gender} className="hover:bg-pink-50/10 dark:hover:bg-white/5 font-medium">
                              <td className="px-2.5 py-1.5 text-start">
                                <span className="inline-flex items-center gap-1.5 capitalize text-gray-950 dark:text-white font-bold">
                                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: genderColor(g.gender) }} />
                                  {g.gender}
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-slate-600 dark:text-slate-400">{num(g.count)}</td>
                              <td className="px-2.5 py-1.5 text-end tabular-nums text-blue-600 dark:text-blue-400 font-bold">{pct(g.pct)}</td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={vm.genders.length} />
                      </table>
                    </div>
                  </div>
                )}


                {/* ── AI Insights ── */}
                <DrawerInsights insights={raw.insights} data={raw} />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export default C01Demographics;
