'use client';
// ─────────────────────────────────────────────────────────────────────────────
// KpiStrip — the always-on, real KPI header above the customizable widget grid.
//
// These four headline numbers come straight from /kpi/summary and are not part of
// the customizable layout: they are the dashboard's fixed top-line summary. The
// page owns the fetch (it also drives the first-run redirect); this component is
// pure presentation with its own loading skeleton.
// ─────────────────────────────────────────────────────────────────────────────
import { DollarSign, Users, ShoppingCart, CreditCard, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { t, type TranslationKey } from '@/lib/i18n';
import { useCurrency } from '@/lib/currency';
import type { KpiSummary, KpiDelta } from '@/types';


function DeltaPill({ delta }: { delta: KpiDelta | null | undefined }) {
  if (!delta || delta.change_pct === null || delta.direction === 'flat') return null;
  const up = delta.direction === 'up';
  return (
    <div
      className={`flex items-center gap-1 rounded px-2 py-0.5 text-sm font-medium ${
        up
          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500'
          : 'bg-red-500/10 text-red-600 dark:text-red-500'
      }`}
    >
      {up ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
      <span>{Math.abs(delta.change_pct)}%</span>
    </div>
  );
}

function KpiCard({
  labelKey, value, fullValue, icon: Icon, delta,
}: {
  labelKey: TranslationKey;
  value: string;
  fullValue?: string;
  icon: typeof DollarSign;
  delta?: KpiDelta | null;
}) {
  const language = useUiStore((s) => s.language);
  return (
    <div className="group relative flex flex-col gap-2 rounded-xl border border-gray-200 bg-white p-4 sm:p-6 shadow-sm dark:border-white/5 dark:bg-surface-card">
      {fullValue && fullValue !== value && (
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 z-50 whitespace-nowrap rounded-lg bg-gray-900 dark:bg-black px-3 py-1.5 text-sm font-medium text-white opacity-0 shadow-xl transition-all duration-200 group-hover:-top-10 group-hover:opacity-100 pointer-events-none">
          {fullValue}
          <div className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 border-4 border-transparent border-t-gray-900 dark:border-t-black" />
        </div>
      )}
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{t(labelKey, language)}</p>
        <Icon className="h-6 w-6 text-primary" />
      </div>
      <div className="mt-1 flex items-baseline gap-3">
        <p className="text-2xl sm:text-3xl font-bold leading-tight tracking-tight text-gray-900 dark:text-white truncate">{value}</p>
        <DeltaPill delta={delta} />
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-6 shadow-sm dark:border-white/5 dark:bg-surface-card">
      <div className="skeleton h-4 w-24" />
      <div className="skeleton mt-2 h-8 w-32" />
    </div>
  );
}

export function KpiStrip({ summary, loading }: { summary: KpiSummary | null; loading: boolean }) {
  const { formatMoney } = useCurrency();

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
      </div>
    );
  }

  const k = summary;
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      <KpiCard
        labelKey="kpi_totalRevenue"
        icon={DollarSign}
        value={k ? formatMoney(k.total_revenue, true) : formatMoney(0, true)}
        fullValue={k ? formatMoney(k.total_revenue, false) : formatMoney(0, false)}
        delta={k?.revenue_delta}
      />
      <KpiCard
        labelKey="kpi_activeCustomers"
        icon={Users}
        value={k ? (k.active_customers ?? 0).toLocaleString() : '0'}
        fullValue={k ? (k.active_customers ?? 0).toLocaleString() : '0'}
        delta={k?.customers_delta}
      />
      <KpiCard
        labelKey="kpi_totalOrders"
        icon={ShoppingCart}
        value={k ? (k.total_orders ?? 0).toLocaleString() : '0'}
        fullValue={k ? (k.total_orders ?? 0).toLocaleString() : '0'}
        delta={k?.orders_delta}
      />
      <KpiCard
        labelKey="kpi_aov"
        icon={CreditCard}
        value={k ? formatMoney(k.avg_order_value, true) : formatMoney(0, true)}
        fullValue={k ? formatMoney(k.avg_order_value, false) : formatMoney(0, false)}
        delta={k?.aov_delta}
      />
    </div>
  );
}

export default KpiStrip;
