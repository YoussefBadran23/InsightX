// ─────────────────────────────────────────────────────────────────────────────
// exportCsv — shared CSV export for analytics widgets.
// Flattens a module's live store output (scalars + summary objects → an
// "overview" section, each array → its own sectioned table) into one CSV.
// Used by the WidgetCard ⋮ menu and the drill-down drawer "Download CSV"
// button so both always export the same, complete breakdown.
// ─────────────────────────────────────────────────────────────────────────────

/** Build the full CSV for a widget from its live module data. */
export function buildWidgetCsv(id: string, realData: any): { filename: string; csv: string } | null {
  if (!realData) return null;

  const lines: string[] = [];
  const q = (s: any) => `"${String(s ?? '').replace(/"/g, '""')}"`;

  const summaryKeys: string[] = [];
  const arrays: { name: string; data: any[] }[] = [];

  for (const [key, value] of Object.entries(realData)) {
    if (key === 'insights' || key === 'status' || key === 'warning' || key === 'warning_type') continue;

    if (Array.isArray(value)) {
      arrays.push({ name: key, data: value });
    } else if (value !== null && typeof value === 'object') {
      for (const [subKey, subVal] of Object.entries(value)) {
        if (typeof subVal !== 'object') {
          summaryKeys.push(`overview,${key}_${subKey},${q(subVal)}`);
        }
      }
    } else {
      summaryKeys.push(`overview,${key},${q(value)}`);
    }
  }

  if (summaryKeys.length > 0) {
    lines.push('section,key,value');
    lines.push(...summaryKeys);
    lines.push('');
  }

  for (const arr of arrays) {
    if (arr.data.length === 0) continue;
    lines.push(`--- ${arr.name} ---`);

    const columns = new Set<string>();
    arr.data.forEach(item => {
      if (typeof item === 'object' && item !== null) {
        Object.keys(item).forEach(k => columns.add(k));
      }
    });

    if (columns.size === 0) {
      lines.push(`${arr.name}_value`);
      arr.data.forEach(item => lines.push(q(item)));
    } else {
      const colArray = Array.from(columns);
      lines.push(colArray.join(','));
      arr.data.forEach(item => {
        const row = colArray.map(col => {
          const val = (item as any)[col];
          return val === null || val === undefined ? '' : q(val);
        });
        lines.push(row.join(','));
      });
    }
    lines.push('');
  }

  if (lines.length === 0) return null;
  return { filename: `${id}_complete_export.csv`, csv: lines.join('\n') };
}

/** Trigger a browser download of a CSV string. */
export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
