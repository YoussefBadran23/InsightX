'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WidgetPalette — the "Add a widget" panel shown while customizing.
//
// Lists every catalog widget that is NOT already on the dashboard, grouped by
// spec tier (Core / Operational / Advanced). Clicking one appends it to the draft
// layout. Once every widget is on the board, it shows an empty-state line.
// ─────────────────────────────────────────────────────────────────────────────
import { Plus, X } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { t } from '@/lib/i18n';
import {
  WIDGET_CATALOG, TIER_LABEL, loc, type WidgetTier,
} from '@/lib/widgets/catalog';
import { useDashboardStore } from '@/stores/dashboardStore';

const TIERS: WidgetTier[] = [1, 2, 3];

export function WidgetPalette() {
  const language = useUiStore((s) => s.language);
  const draft = useDashboardStore((s) => s.draft);
  const addWidget = useDashboardStore((s) => s.addWidget);
  const cancelCustomize = useDashboardStore((s) => s.cancelCustomize);

  const present = new Set((draft ?? []).map((d) => d.id));
  const available = WIDGET_CATALOG.filter((w) => !present.has(w.id));

  return (
    <aside className="fixed inset-y-0 left-0 z-[200] flex h-screen w-80 sm:w-96 flex-col overflow-y-auto border-r border-gray-200 bg-white/95 backdrop-blur-xl p-6 shadow-2xl transition-transform dark:border-white/10 dark:bg-[#16162a]/95">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">{t('dash_palette_title', language)}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">{available.length} available</p>
        </div>
        <button onClick={cancelCustomize} className="rounded-full p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors">
          <X className="h-5 w-5" />
        </button>
      </div>

      {available.length === 0 ? (
        <p className="py-2 text-sm text-slate-500 dark:text-slate-400">{t('dash_palette_empty', language)}</p>
      ) : (
        <div className="flex flex-col gap-6">
          {TIERS.map((tier) => {
            const items = available.filter((w) => w.tier === tier);
            if (items.length === 0) return null;
            return (
              <div key={tier}>
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {loc(TIER_LABEL[tier], language)}
                </p>
                <div className="flex flex-col gap-2">
                  {items.map((w) => {
                    const Icon = w.icon;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'copy';
                          e.dataTransfer.setData('text/plain', w.id);
                          useDashboardStore.getState().setPaletteDraggingId(w.id);
                        }}
                        onDragEnd={() => {
                          useDashboardStore.getState().setPaletteDraggingId(null);
                        }}
                        onClick={() => addWidget(w.id)}
                        className="group flex w-full items-center gap-3 rounded-lg border border-gray-200 bg-white px-3 py-3 text-left transition-colors hover:border-primary/40 hover:bg-primary/5 dark:border-white/10 dark:bg-surface-card dark:hover:border-primary/40 cursor-grab active:cursor-grabbing"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                              {loc(w.title, language)}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-slate-400">{w.moduleKey}</span>
                          </span>
                        </span>
                        <Plus className="h-4 w-4 shrink-0 text-slate-400 transition-colors group-hover:text-primary" />
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}

export default WidgetPalette;
