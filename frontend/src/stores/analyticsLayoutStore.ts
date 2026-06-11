import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  WIDGET_CATALOG, WIDGET_MAP, type LayoutItem, type WidgetSpan,
} from '@/lib/widgets/catalog';

const SPANS: WidgetSpan[] = [1, 2, 3];
const clampSpan = (s: number): WidgetSpan => (SPANS.includes(s as WidgetSpan) ? (s as WidgetSpan) : 1);

// Default layout is the full catalog sorted by moduleKey
const DEFAULT_ANALYTICS_LAYOUT: LayoutItem[] = [...WIDGET_CATALOG]
  .sort((a, b) => a.moduleKey.localeCompare(b.moduleKey))
  .map(w => ({ id: w.id, span: w.defaultSpan }));

/** Keep only known widgets, clamp spans, and drop duplicate ids. */
function sanitize(items: LayoutItem[]): LayoutItem[] {
  const seen = new Set<string>();
  const out: LayoutItem[] = [];
  for (const it of items) {
    if (!it || !WIDGET_MAP[it.id] || seen.has(it.id)) continue;
    seen.add(it.id);
    out.push({ id: it.id, span: clampSpan(it.span) });
  }
  return out;
}

const clone = (items: LayoutItem[]): LayoutItem[] => items.map((i) => ({ ...i }));

interface AnalyticsLayoutState {
  /** Committed, persisted layout. */
  layout: LayoutItem[];
  /** Working copy while customizing; null when not in edit mode. */
  draft: LayoutItem[] | null;
  isCustomizing: boolean;

  beginCustomize: () => void;
  saveCustomize: () => void;
  cancelCustomize: () => void;
  resetDraft: () => void;

  // ── Draft mutations (no-op unless customizing) ──
  cycleSpan: (id: string) => void;
  /** Nudge a widget one slot earlier (-1) or later (+1) — keyboard/buttons. */
  moveBy: (id: string, dir: -1 | 1) => void;
}

export const useAnalyticsLayoutStore = create<AnalyticsLayoutState>()(
  persist(
    (set, get) => ({
      layout: clone(DEFAULT_ANALYTICS_LAYOUT),
      draft: null,
      isCustomizing: false,

      beginCustomize: () => set({ draft: sanitize(clone(get().layout)), isCustomizing: true }),

      saveCustomize: () => {
        const { draft } = get();
        set({
          layout: draft ? sanitize(draft) : get().layout,
          draft: null,
          isCustomizing: false,
        });
      },

      cancelCustomize: () => set({ draft: null, isCustomizing: false }),

      resetDraft: () => set({ draft: clone(DEFAULT_ANALYTICS_LAYOUT) }),

      cycleSpan: (id) => {
        const { draft } = get();
        if (!draft) return;
        set({
          draft: draft.map((d) =>
            d.id === id ? { ...d, span: (((d.span % 3) + 1) as WidgetSpan) } : d,
          ),
        });
      },

      moveBy: (id, dir) => {
        const { draft } = get();
        if (!draft) return;
        const i = draft.findIndex((d) => d.id === id);
        const j = i + dir;
        if (i === -1 || j < 0 || j >= draft.length) return;
        const next = clone(draft);
        [next[i], next[j]] = [next[j], next[i]];
        set({ draft: next });
      },
    }),
    {
      name: 'insightx-analytics-layout',
      // Persist only the committed layout — never the transient draft/edit flag.
      partialize: (state) => ({ layout: state.layout }),
      // Sanitize whatever came back from storage so a stale id can't crash render.
      // Also ensure new widgets added to the catalog are included.
      merge: (persisted, current) => {
        const saved = (persisted as Partial<AnalyticsLayoutState> | undefined)?.layout;
        let layout = Array.isArray(saved) && saved.length > 0
          ? sanitize(saved as LayoutItem[])
          : clone(DEFAULT_ANALYTICS_LAYOUT);
          
        // Ensure ALL widgets from the catalog exist in the layout, append missing ones
        const seenIds = new Set(layout.map(it => it.id));
        const missing = DEFAULT_ANALYTICS_LAYOUT.filter(it => !seenIds.has(it.id));
        if (missing.length > 0) {
          layout = [...layout, ...missing];
        }

        return { ...current, layout: layout.length > 0 ? layout : clone(DEFAULT_ANALYTICS_LAYOUT) };
      },
    },
  ),
);
