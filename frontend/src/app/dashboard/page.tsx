'use client';
// ─────────────────────────────────────────────────────────────────────────────
// Dashboard home — the home page *is* the dashboard.
//
// A fixed KPI strip (real, from /kpi/summary) sits above a customizable widget
// grid. "Customize" edits this same home layout in place via the dashboard store's
// draft, then Save commits or Cancel discards. Phase 3 widgets are placeholders;
// Phase 4 swaps in real charts one module at a time (see WidgetRenderer). Each
// card carries its own ⋮ Export-CSV menu + AI-Insights bullets (see WidgetCard).
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sliders, Save, X, RotateCcw, Info } from 'lucide-react';
import { kpiApi, analyticsApi } from '@/lib/api';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
import { useUiStore } from '@/stores/uiStore';
import { t } from '@/lib/i18n';
import type { KpiSummary } from '@/types';
import { useDashboardStore } from '@/stores/dashboardStore';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { DashboardGrid } from '@/components/dashboard/DashboardGrid';

function GridSkeleton() {
  // Mirrors the default layout's rough shape until the store has hydrated.
  const spans = ['lg:col-span-2', 'lg:col-span-1', 'lg:col-span-1', 'lg:col-span-2', 'lg:col-span-1', 'lg:col-span-1'];
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {spans.map((s, i) => (
        <div key={i} className={`${s} rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-white/5 dark:bg-surface-card`}>
          <div className="skeleton h-5 w-40" />
          <div className="skeleton mt-3 h-[150px] w-full" />
        </div>
      ))}
    </div>
  );
}

export default function DashboardHome() {
  const language = useUiStore((s) => s.language);
  const router = useRouter();

  const [summary, setSummary] = useState<KpiSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  const { isCustomizing, beginCustomize, saveCustomize, cancelCustomize, resetDraft } = useDashboardStore();

  // Mark mounted so we only render the persisted layout client-side (avoids a
  // server/client hydration mismatch from the localStorage-backed store).
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await kpiApi.summary();
        if (cancelled) return;
        const k = res.data as KpiSummary;
        // First-run account with no data → funnel to upload (unchanged behavior).
        if (k && Number(k.total_revenue) === 0 && Number(k.active_customers) === 0) {
          router.push('/dashboard/upload');
          return; // keep the skeleton up during navigation
        }
        // Load analytics modules and set to store
        try {
          const analyticsRes = await analyticsApi.summary();
          if (!cancelled) {
            useAnalyticsStore.getState().setModules(analyticsRes.data.modules);
            useAnalyticsStore.getState().setJobId(analyticsRes.data.job_id);
            useAnalyticsStore.getState().setIsLoading(false);
          }
        } catch (e) {
          if (!cancelled) {
            useAnalyticsStore.getState().setError("Failed to load analytics");
            useAnalyticsStore.getState().setIsLoading(false);
          }
        }

        setSummary(k);
        setLoading(false);
      } catch {
        // Network/auth hiccup: still show the dashboard (placeholders + $0 KPIs)
        // rather than trapping the user on a spinner.
        if (!cancelled) {
          setLoading(false);
          useAnalyticsStore.getState().setIsLoading(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  return (
    <div className="flex-1 p-4 sm:p-6 md:p-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 animate-fade-in">
        {/* ── Toolbar ── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-slate-500 dark:text-slate-400">{t('dash_subtitle', language)}</p>

          <div className="flex items-center gap-2">
            {isCustomizing ? (
              <>
                <button
                  type="button"
                  onClick={resetDraft}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-white/10"
                >
                  <RotateCcw className="h-4 w-4" /> {t('dash_reset', language)}
                </button>
                <button
                  type="button"
                  onClick={cancelCustomize}
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" /> {t('dash_cancel', language)}
                </button>
                <button
                  type="button"
                  onClick={saveCustomize}
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary/90"
                >
                  <Save className="h-4 w-4" /> {t('dash_save', language)}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={beginCustomize}
                disabled={!mounted}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50 dark:border-white/10 dark:bg-surface-card dark:text-slate-200 dark:hover:text-primary"
              >
                <Sliders className="h-4 w-4" /> {t('dash_customize', language)}
              </button>
            )}
          </div>
        </div>

        {/* ── Customizing hint ── */}
        {isCustomizing && (
          <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-2.5 text-sm text-primary">
            <Info className="h-4 w-4 shrink-0" />
            <span>{t('dash_customizingHint', language)}</span>
          </div>
        )}

        {/* ── Real KPI strip ── */}
        <KpiStrip summary={summary} loading={loading} />

        {/* ── Customizable widget grid (each card has its own AI Insights) ── */}
        {mounted && !loading ? <DashboardGrid /> : <GridSkeleton />}
      </div>
    </div>
  );
}
