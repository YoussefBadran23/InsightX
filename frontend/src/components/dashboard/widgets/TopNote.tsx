'use client';

// Footer row for drill-down tables capped at TOP_N rows (lib/widgets/layout).
// Renders nothing when the dataset fits; otherwise a thin "Top 10 of N" note.
// CSV exports are NOT capped — this is a display limit only.

import { useUiStore } from '@/stores/uiStore';
import { TOP_N } from '@/lib/widgets/layout';

export function TopNote({ total, limit = TOP_N }: { total: number; limit?: number }) {
  const ar = useUiStore((s) => s.language === 'ar');
  if (!Number.isFinite(total) || total <= limit) return null;
  return (
    <tfoot>
      <tr>
        <td
          colSpan={99}
          className="border-t border-gray-100 px-3 py-1.5 text-center text-[10px] font-medium text-slate-400 dark:border-white/5 dark:text-slate-500"
        >
          {ar ? `أعلى ${limit} من ${total.toLocaleString()}` : `Top ${limit} of ${total.toLocaleString()}`}
        </td>
      </tr>
    </tfoot>
  );
}
