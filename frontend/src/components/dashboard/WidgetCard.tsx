'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WidgetCard — the card chrome around a widget body. Matches the per-analysis
// skeleton: [Name] ⋮  /  Question  /  Chart  /  AI Insights (3 bullets).
//
//   • Header ⋮ menu → "Export CSV" of this analysis's results (wired per widget).
//   • AI Insights: three chart-specific bullets, generated from the CSV by Gemini
//     (scripts/build_insights.py → insights_by_widget.json), typed win |
//     opportunity | watch, bilingual (EN/AR), with key figures emphasised.
// The ⋮ menu and AI-Insights block only appear for widgets wired today (A01);
// every other card is unchanged until rollout. The module key (A01…) is dev-only
// metadata and is intentionally NOT shown on the card. Edit mode keeps the
// in-place resize / move / remove controls.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import {
  GripVertical, Maximize2, ChevronUp, ChevronDown, X, MoreVertical, Download,
  Sparkles, TrendingUp, Lightbulb, AlertTriangle, type LucideIcon,
} from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { t } from '@/lib/i18n';
import { loc, type Localized, type WidgetDef, type WidgetSpan } from '@/lib/widgets/catalog';
import { useDashboardStore } from '@/stores/dashboardStore';
import { WidgetRenderer, isWidgetReal } from './WidgetRenderer';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';
import { buildWidgetCsv, downloadCsv } from '@/lib/widgets/exportCsv';

interface Bullet { type: string; en: string; ar: string }

// Visual treatment per insight type — a quick read for an SMB owner:
// what's working (keep doing), an opportunity (act on), a watch (monitor).
const INSIGHT_STYLE: Record<string, { icon: LucideIcon; accent: string; text: string; label: Localized }> = {
  win:         { icon: TrendingUp,    accent: 'border-emerald-400 bg-emerald-50 dark:bg-emerald-500/10', text: 'text-emerald-600 dark:text-emerald-400', label: { en: "What's working", ar: 'ما الذي ينجح' } },
  opportunity: { icon: Lightbulb,     accent: 'border-primary bg-primary/5',                              text: 'text-primary',                          label: { en: 'Opportunity',    ar: 'فرصة' } },
  watch:       { icon: AlertTriangle, accent: 'border-amber-400 bg-amber-50 dark:bg-amber-500/10',        text: 'text-amber-600 dark:text-amber-400',    label: { en: 'Watch',          ar: 'للمتابعة' } },
};

// Bold the figures that matter (money, percentages) so the takeaway pops.
const NUM = /(\$\s?\d[\d,]*(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?%)/g;
const isNum = (s: string) => /^(\$\s?\d[\d,]*(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?%)$/.test(s);
function emphasise(text: string) {
  return text.split(NUM).map((part, i) => (isNum(part)
    ? <strong key={i} className="font-semibold text-gray-900 dark:text-white">{part}</strong>
    : <span key={i}>{part}</span>));
}

interface WidgetCardProps {
  widget: WidgetDef;
  span: WidgetSpan;
  editing: boolean;
  index: number;
  total: number;
  dragging?: boolean;
  dragOver?: boolean;
  /**
   * Show the module-key chip (A01…). Opt-in for the internal Analytics page only,
   * as a build reference; the home dashboard keeps it hidden per the agreed card
   * design (the key is dev-only metadata, not a customer-facing label).
   */
  showModuleKey?: boolean;
  onResize?: () => void;
  onMoveBy?: (dir: -1 | 1) => void;
  disableRemove?: boolean;
  disableDrag?: boolean;
}

function ControlButton({
  label, onClick, disabled, children, danger,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`flex h-7 w-7 items-center justify-center rounded-md border text-slate-500 transition-colors disabled:opacity-30 disabled:pointer-events-none ${
        danger
          ? 'border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-red-500/30 dark:hover:bg-red-500/10'
          : 'border-gray-200 hover:bg-gray-100 hover:text-gray-900 dark:border-white/10 dark:hover:bg-white/10 dark:hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

export function WidgetCard({
  widget, span, editing, index, total, dragging, dragOver, showModuleKey,
  onResize, onMoveBy, disableRemove, disableDrag
}: WidgetCardProps) {
  const language = useUiStore((s) => s.language);
  const { removeWidget, cycleSpan, moveBy } = useDashboardStore();
  const Icon = widget.icon;
  const real = isWidgetReal(widget.id);

  const realData = useAnalyticsStore((s) => s.modules[widget.moduleKey]);
  // A01, A02, A03 and A04 handle their own AI insights inside their respective drilldowns — suppress
  // the generic card-level bullet block for them.
  const bullets = ['a01', 'a02', 'a03', 'a04', 'a05'].includes(widget.id) ? null : (realData?.insights ?? null);
  const exportable = buildWidgetCsv(widget.id, realData);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [menuOpen]);

  const aiLabel = language === 'ar' ? 'رؤى الذكاء الاصطناعي' : 'AI Insights';
  const exportLabel = language === 'ar' ? 'تصدير CSV' : 'Export CSV';

  return (
    <article
      className={`group relative flex h-full flex-col rounded-xl border bg-white p-5 shadow-sm transition-all dark:bg-surface-card ${
        editing
          ? 'border-dashed border-primary/40 ring-1 ring-primary/10'
          : 'border-gray-200 hover:-translate-y-0.5 hover:shadow-md dark:border-white/5'
      } ${dragging ? 'opacity-50' : ''} ${dragOver ? 'ring-2 ring-primary' : ''}`}
    >
      {/* ── Header: icon · title · question · ⋮ export ── */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          {editing && !disableDrag && (
            <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-slate-400" aria-hidden="true" />
          )}
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              {showModuleKey && (
                <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-400">
                  {widget.moduleKey}
                </span>
              )}
              <h3 className="truncate font-bold leading-tight text-gray-900 dark:text-white">
                {loc(widget.title, language)}
              </h3>
            </div>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{loc(widget.question, language)}</p>
          </div>
        </div>

        {editing ? (
          <div className="flex shrink-0 items-center gap-1">
            <ControlButton label={`${t('dash_resize', language)} (${span}/3)`} onClick={() => onResize ? onResize() : cycleSpan(widget.id)}>
              <span className="flex items-center gap-0.5 text-[11px] font-semibold">
                <Maximize2 className="h-3 w-3" />{span}
              </span>
            </ControlButton>
            <ControlButton label={t('dash_moveEarlier', language)} onClick={() => onMoveBy ? onMoveBy(-1) : moveBy(widget.id, -1)} disabled={index === 0}>
              <ChevronUp className="h-4 w-4" />
            </ControlButton>
            <ControlButton label={t('dash_moveLater', language)} onClick={() => onMoveBy ? onMoveBy(1) : moveBy(widget.id, 1)} disabled={index === total - 1}>
              <ChevronDown className="h-4 w-4" />
            </ControlButton>
            {!disableRemove && (
              <ControlButton label={t('dash_remove', language)} onClick={() => removeWidget(widget.id)} danger>
                <X className="h-4 w-4" />
              </ControlButton>
            )}
          </div>
        ) : exportable ? (
          <div className="relative shrink-0" ref={menuRef}>
            <button
              type="button"
              aria-label={exportLabel}
              title={exportLabel}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <MoreVertical className="h-4 w-4" />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute end-0 z-20 mt-1 w-40 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-lg dark:border-white/10 dark:bg-surface-card"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { downloadCsv(exportable.filename, exportable.csv); setMenuOpen(false); }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-600 transition-colors hover:bg-gray-50 hover:text-gray-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <Download className="h-4 w-4" /> {exportLabel}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>

      {/* ── Chart body ── */}
      <div className={`relative mt-4 ${bullets ? 'h-[200px]' : 'min-h-[150px] flex-1'} ${editing ? 'pointer-events-none select-none opacity-90' : ''}`}>
        <WidgetRenderer widget={widget} />

        {!real && (
          <span
            className="pointer-events-none absolute bottom-0 right-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary"
            title={t('dash_phase4', language)}
          >
            {t('dash_sample', language)}
          </span>
        )}
      </div>

      {/* ── AI Insights — 3 chart-specific bullets (Gemini, from the CSV) ── */}
      {bullets && (
        <div className="mt-4 border-t border-gray-100 pt-3 dark:border-white/5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-primary" /> {aiLabel}
          </div>
          <ul className="flex flex-col gap-2">
            {bullets.map((b: Bullet, i: number) => {
              const s = INSIGHT_STYLE[b.type] ?? INSIGHT_STYLE.win;
              const Ic = s.icon;
              return (
                <li key={i} className={`flex gap-2.5 rounded-lg border-s-2 px-3 py-2 ${s.accent}`}>
                  <Ic className={`mt-0.5 h-4 w-4 shrink-0 ${s.text}`} />
                  <div className="min-w-0">
                    <span className={`block text-[10px] font-semibold uppercase tracking-wide ${s.text}`}>
                      {loc(s.label, language)}
                    </span>
                    <p className="mt-0.5 text-sm leading-snug text-slate-600 dark:text-slate-300">
                      {emphasise(language === 'ar' ? b.ar : b.en)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </article>
  );
}

export default WidgetCard;
