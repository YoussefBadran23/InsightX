'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DrawerCsvButton — the standard "Download CSV" action in every drill-down
// drawer header. Packages the widget's full live breakdown (via the shared
// buildWidgetCsv flattener) into a downloadable file. Renders nothing when
// the module has no exportable data.
// ─────────────────────────────────────────────────────────────────────────────
import React from 'react';
import { Download } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { buildWidgetCsv, downloadCsv } from '@/lib/widgets/exportCsv';

export function DrawerCsvButton({ moduleKey, data }: { moduleKey: string; data: any }) {
  const language = useUiStore((s) => s.language);
  const label = language === 'ar' ? 'تنزيل CSV' : 'Download CSV';

  const exportable = buildWidgetCsv(moduleKey, data);
  if (!exportable) return null;

  return (
    <button
      type="button"
      onClick={() => downloadCsv(exportable.filename, exportable.csv)}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 shadow-sm transition-colors hover:bg-gray-50 hover:text-gray-900 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10"
    >
      <Download className="h-3.5 w-3.5" />
      <span>{label}</span>
    </button>
  );
}

export default DrawerCsvButton;
