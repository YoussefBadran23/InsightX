'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DashboardGrid — renders the home layout and, while customizing, the add-panel
// plus drag-to-reorder. Drag uses the native HTML5 API (zero dependencies);
// keyboard/touch users reorder with the move buttons on each card instead.
//
// Unknown ids are filtered before render, so even a corrupted saved layout yields
// a valid grid rather than a crash.
// ─────────────────────────────────────────────────────────────────────────────
import { useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { t } from '@/lib/i18n';
import { WIDGET_MAP, type LayoutItem, type WidgetSpan } from '@/lib/widgets/catalog';
import { useDashboardStore } from '@/stores/dashboardStore';
import { WidgetCard } from './WidgetCard';
import { WidgetPalette } from './WidgetPalette';

/** Span → grid column classes. Literal strings keep Tailwind's JIT happy. */
function spanClass(span: WidgetSpan): string {
  if (span === 3) return 'sm:col-span-2 lg:col-span-3';
  if (span === 2) return 'sm:col-span-2 lg:col-span-2';
  return 'sm:col-span-1 lg:col-span-1';
}

export function DashboardGrid() {
  const language = useUiStore((s) => s.language);
  const { layout, draft, isCustomizing, reorder, insertWidgetBefore, addWidget } = useDashboardStore();

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  // Render the draft while editing; filter to known widgets either way.
  const source: LayoutItem[] = (isCustomizing ? draft ?? [] : layout).filter((it) => WIDGET_MAP[it.id]);

  const endDrag = () => {
    setDraggingId(null);
    setDragOverId(null);
  };

  return (
    <div className="flex flex-col gap-6">
      {isCustomizing && <WidgetPalette />}

      {source.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-gray-300 py-16 text-center dark:border-white/10">
          <LayoutGrid className="h-8 w-8 text-slate-400" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isCustomizing ? t('dash_emptyEditing', language) : t('dash_empty', language)}
          </p>
        </div>
      ) : (
        <div 
          className="grid grid-flow-dense grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 min-h-[200px]"
          onDragOver={(e) => {
            if (!isCustomizing) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = draggingId ? 'move' : 'copy';
          }}
          onDrop={(e) => {
            if (!isCustomizing) return;
            e.preventDefault();
            // Only handle if dropped directly on grid background, not a child card
            if (e.target !== e.currentTarget) return;
            
            const paletteId = useDashboardStore.getState().paletteDraggingId;
            const droppedId = e.dataTransfer.getData('text/plain') || paletteId;
            
            if (droppedId && !draggingId) {
              addWidget(droppedId);
            }
          }}
        >
          {source.map((item, index) => {
            const widget = WIDGET_MAP[item.id];
            return (
              <div
                key={item.id}
                className={spanClass(item.span)}
                draggable={isCustomizing}
                onDragStart={(e) => {
                  if (!isCustomizing) return;
                  setDraggingId(item.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', item.id);
                }}
                onDragEnter={(e) => {
                  if (!isCustomizing) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = draggingId ? 'move' : 'copy';
                  if (dragOverId !== item.id) setDragOverId(item.id);
                }}
                onDragOver={(e) => {
                  if (!isCustomizing) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = draggingId ? 'move' : 'copy';
                }}
                onDrop={(e) => {
                  if (!isCustomizing) return;
                  e.preventDefault();
                  e.stopPropagation();
                  
                  const paletteId = useDashboardStore.getState().paletteDraggingId;
                  const droppedId = e.dataTransfer.getData('text/plain') || paletteId;
                  if (!droppedId) return;

                  if (draggingId) {
                    if (draggingId !== item.id) reorder(draggingId, item.id);
                  } else {
                    insertWidgetBefore(droppedId, item.id);
                  }
                  endDrag();
                }}
                onDragEnd={endDrag}
              >
                <WidgetCard
                  widget={widget}
                  span={item.span}
                  editing={isCustomizing}
                  index={index}
                  total={source.length}
                  dragging={draggingId === item.id}
                  dragOver={Boolean(draggingId) && dragOverId === item.id && draggingId !== item.id}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default DashboardGrid;
