'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WidgetEmpty — clean empty state for widgets whose module returned its
// `_empty` shape (missing CSV columns / not enough rows). Shows the module's
// `warning` string when present so the user knows WHY the widget is empty.
// ─────────────────────────────────────────────────────────────────────────────
import React from 'react';
import { Inbox } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';

export function WidgetEmpty({ message }: { message?: string | null }) {
  const language = useUiStore((s) => s.language);
  const fallback =
    language === 'ar'
      ? 'لا توجد بيانات كافية — قد تفتقد بيانات CSV الأعمدة المطلوبة لهذه الأداة.'
      : 'Not enough data — the uploaded CSV may be missing the columns this widget needs.';

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
      <Inbox className="h-7 w-7 text-slate-300 dark:text-slate-600" />
      <p className="max-w-[280px] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {message || fallback}
      </p>
    </div>
  );
}

export default WidgetEmpty;
