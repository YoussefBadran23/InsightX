// ─────────────────────────────────────────────────────────────────────────────
// Dashboard layout store.
//
// The home page *is* the dashboard. This store holds which widgets are on it and
// how wide each is. "Customize" works on a throwaway `draft` copy so edits are
// live-previewed in place, then either committed (Save) or discarded (Cancel) —
// there is no separate "custom dashboard", just this one editable home layout.
//
// Only `layout` is persisted (localStorage). Unknown widget ids are filtered out
// on every read/commit so a saved layout can never reference a module that no
// longer exists — the dashboard stays unbreakable across catalog changes.
// ─────────────────────────────────────────────────────────────────────────────
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DEFAULT_LAYOUT, WIDGET_MAP, type LayoutItem, type WidgetSpan,
} from '@/lib/widgets/catalog';

const SPANS: WidgetSpan[] = [1, 2, 3];
const clampSpan = (s: number): WidgetSpan => (SPANS.includes(s as WidgetSpan) ? (s as WidgetSpan) : 1);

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

interface DashboardState {
  /** Committed, persisted layout. */
  layout: LayoutItem[];
  /** Working copy while customizing; null when not in edit mode. */
  draft: LayoutItem[] | null;
  isCustomizing: boolean;
  paletteDraggingId: string | null;

  beginCustomize: () => void;
  saveCustomize: () => void;
  cancelCustomize: () => void;
  resetDraft: () => void;
  setPaletteDraggingId: (id: string | null) => void;

  // ── Draft mutations (no-op unless customizing) ──
  addWidget: (id: string) => void;
  insertWidgetBefore: (id: string, beforeId: string) => void;
  removeWidget: (id: string) => void;
  setSpan: (id: string, span: WidgetSpan) => void;
  cycleSpan: (id: string) => void;
  /** Move `fromId` to the slot currently held by `toId` (drag-and-drop). */
  reorder: (fromId: string, toId: string) => void;
  /** Nudge a widget one slot earlier (-1) or later (+1) — keyboard/buttons. */
  moveBy: (id: string, dir: -1 | 1) => void;
}

export const useDashboardStore = create<DashboardState>()(
  persist(
    (set, get) => ({
      layout: clone(DEFAULT_LAYOUT),
      draft: null,
      isCustomizing: false,
      paletteDraggingId: null,

      beginCustomize: () => set({ draft: sanitize(clone(get().layout)), isCustomizing: true }),

      saveCustomize: () => {
        const { draft } = get();
        set({
          layout: draft ? sanitize(draft) : get().layout,
          draft: null,
          isCustomizing: false,
          paletteDraggingId: null,
        });
      },

      cancelCustomize: () => set({ draft: null, isCustomizing: false, paletteDraggingId: null }),

      resetDraft: () => set({ draft: clone(DEFAULT_LAYOUT) }),

      setPaletteDraggingId: (id) => set({ paletteDraggingId: id }),

      addWidget: (id) => {
        const { draft } = get();
        if (!draft || !WIDGET_MAP[id] || draft.some((d) => d.id === id)) return;
        set({ draft: [...draft, { id, span: WIDGET_MAP[id].defaultSpan }] });
      },

      insertWidgetBefore: (id, beforeId) => {
        const { draft } = get();
        if (!draft || !WIDGET_MAP[id] || draft.some((d) => d.id === id)) return;
        const targetIdx = draft.findIndex((d) => d.id === beforeId);
        if (targetIdx === -1) return;
        const next = clone(draft);
        next.splice(targetIdx, 0, { id, span: WIDGET_MAP[id].defaultSpan });
        set({ draft: next });
      },

      removeWidget: (id) => {
        const { draft } = get();
        if (!draft) return;
        set({ draft: draft.filter((d) => d.id !== id) });
      },

      setSpan: (id, span) => {
        const { draft } = get();
        if (!draft) return;
        set({ draft: draft.map((d) => (d.id === id ? { ...d, span: clampSpan(span) } : d)) });
      },

      cycleSpan: (id) => {
        const { draft } = get();
        if (!draft) return;
        set({
          draft: draft.map((d) =>
            d.id === id ? { ...d, span: (((d.span % 3) + 1) as WidgetSpan) } : d,
          ),
        });
      },

      reorder: (fromId, toId) => {
        const { draft } = get();
        if (!draft || fromId === toId) return;
        const from = draft.findIndex((d) => d.id === fromId);
        const to = draft.findIndex((d) => d.id === toId);
        if (from === -1 || to === -1) return;
        const next = clone(draft);
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        set({ draft: next });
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
      name: 'insightx-dashboard',
      // Persist only the committed layout — never the transient draft/edit flag.
      partialize: (state) => ({ layout: state.layout }),
      // Sanitize whatever came back from storage so a stale id can't crash render.
      merge: (persisted, current) => {
        const saved = (persisted as Partial<DashboardState> | undefined)?.layout;
        const layout = Array.isArray(saved) && saved.length > 0
          ? sanitize(saved as LayoutItem[])
          : clone(DEFAULT_LAYOUT);
        return { ...current, layout: layout.length > 0 ? layout : clone(DEFAULT_LAYOUT) };
      },
    },
  ),
);
