'use client';
// ─────────────────────────────────────────────────────────────────────────────
// Analytics — the full catalog of all 39 analyses, in module-key sequence.
//
// This is the Phase-4 working view: every module is rendered as its WidgetCard in
// strict catalog-number order (A01 → A26 → C01…C06 → P01…P07), so each chart can
// be built and reviewed one at a time. Unlike the home dashboard — a customizable
// Tier-1 subset — this page always shows ALL modules and is fully offline: each
// card reads committed JSON fixtures, never the backend.
//
// Each card keeps its *designed* width (catalog `defaultSpan`) so every chart
// renders at the size that fits it best: wide (2 of 3 columns) for time-series and
// heatmaps — A01, A05, A15, P04, P06 — and single-column for the rest.
//
// (An earlier version called /jobs + /analytics and showed a red "Network Error"
// whenever the backend was off. That dependency is gone — this page no longer
// touches the API, so it renders with the frontend alone.)
//
// The module-key chip (A01…) is shown here only, as an internal build reference;
// the home dashboard keeps it hidden per the agreed card design.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useState } from 'react';
import { useUiStore } from '@/stores/uiStore';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
import { useAnalyticsLayoutStore } from '@/stores/analyticsLayoutStore';
import { analyticsApi } from '@/lib/api';
import { WIDGET_MAP, type WidgetSpan } from '@/lib/widgets/catalog';
import { WidgetCard } from '@/components/dashboard/WidgetCard';
import { isWidgetReal } from '@/components/dashboard/WidgetRenderer';
import { Loader2, Sliders, Save, X, RotateCcw, Info } from 'lucide-react';
import { t } from '@/lib/i18n';

/** Span → grid column classes. Literal strings keep Tailwind's JIT happy. */
function spanClass(span: WidgetSpan): string {
  if (span === 3) return 'sm:col-span-2 lg:col-span-3';
  if (span === 2) return 'sm:col-span-2 lg:col-span-2';
  return 'sm:col-span-1 lg:col-span-1';
}

export default function AnalyticsPage() {
  const language = useUiStore((s) => s.language);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  const {
    layout, draft, isCustomizing,
    beginCustomize, saveCustomize, cancelCustomize, resetDraft,
    cycleSpan, moveBy
  } = useAnalyticsLayoutStore();

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    let cancelled = false;
    analyticsApi.summary()
      .then(res => {
        if (!cancelled) {
          useAnalyticsStore.getState().setModules(res.data.modules);
          useAnalyticsStore.getState().setJobId(res.data.job_id);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!cancelled) {
          useAnalyticsStore.getState().setError("Failed to load analytics");
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, []);

  const source = isCustomizing ? draft ?? [] : layout;
  const validSource = source.filter((it) => WIDGET_MAP[it.id]);

  const total = validSource.length;
  const wired = validSource.filter((w) => isWidgetReal(w.id)).length;

  const title = language === 'ar' ? 'التحليلات' : 'Analytics';
  const subtitle =
    language === 'ar'
      ? `جميع التحليلات الـ${total} بالترتيب — نبني كل رسم بياني واحدًا تلو الآخر.`
      : `All ${total} analyses, in sequence — building each chart one at a time.`;
  const wiredLabel = language === 'ar' ? `${wired} من ${total} جاهز` : `${wired} of ${total} wired`;

  if (loading || !mounted) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 animate-fade-in">
        {/* ── Header & Toolbar ── */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-3xl font-black tracking-tight text-gray-900 dark:text-white">{title}</h1>
            <p className="text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>
          
          <div className="flex items-center gap-3">
            <span className="shrink-0 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-sm font-semibold text-primary">
              {wiredLabel}
            </span>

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
        </div>

        {/* ── Customizing hint ── */}
        {isCustomizing && (
          <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-2.5 text-sm text-primary">
            <Info className="h-4 w-4 shrink-0" />
            <span>{language === 'ar' ? 'تعديل عرض التحليلات. يتم حفظ هذه الإعدادات هنا فقط.' : 'Editing Analytics catalog layout. These settings are saved specifically for this view.'}</span>
          </div>
        )}

        {/* ── All 39 analyses mapped from the store ── */}
        {mounted ? (
          <div className="grid grid-flow-dense grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {validSource.map((item, index) => {
              const widget = WIDGET_MAP[item.id];
              return (
                <div key={item.id} className={spanClass(item.span)}>
                  <WidgetCard
                    widget={widget}
                    span={item.span}
                    editing={isCustomizing}
                    index={index}
                    total={total}
                    showModuleKey
                    disableDrag
                    disableRemove
                    onResize={() => cycleSpan(item.id)}
                    onMoveBy={(dir) => moveBy(item.id, dir)}
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="lg:col-span-3 skeleton h-[200px] rounded-xl" />
          </div>
        )}
      </div>
    </div>
  );
}
