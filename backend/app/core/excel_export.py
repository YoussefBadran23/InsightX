"""Excel (.xlsx) export builders.

Turns the platform's analytics payloads (and flat tabular data) into
professionally formatted, multi-sheet workbooks using ``pandas.ExcelWriter``
(openpyxl engine). Each logical section of a module's result becomes its own
clean sheet — an "Overview" sheet for the scalar/summary fields, then one sheet
per array (top products, monthly trends, top days, …).

Why .xlsx instead of one big CSV
--------------------------------
A single CSV that stacks many differently-shaped tables forces column-mapping
hacks and mangles non-Latin text (e.g. Arabic) when opened in Excel unless a
UTF-8 BOM is present. A native workbook sidesteps both problems: every table is
isolated on its own sheet, and Excel reads the UTF-8 cell text correctly with no
encoding dance. Any *remaining* CSV fallbacks on the platform are written with
``utf-8-sig`` (BOM) for the same Arabic-compatibility reason.
"""

from __future__ import annotations

import io
import json
import re
from typing import Any

import pandas as pd
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

XLSX_MEDIA_TYPE = (
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
)

# Keys that should never become their own sheet/row in an export.
_SKIP_KEYS = {"insights", "status", "warning", "warning_type", "export"}

_HEADER_FILL = PatternFill("solid", fgColor="137FEC")  # platform primary blue
_HEADER_FONT = Font(bold=True, color="FFFFFF")
_INVALID_SHEET_CHARS = re.compile(r"[\[\]:*?/\\]")


def _safe_sheet_name(name: str, used: set[str]) -> str:
    """Excel sheet names: ≤31 chars, no ``[]:*?/\\``, unique within a book."""
    clean = _INVALID_SHEET_CHARS.sub("_", str(name)).strip() or "Sheet"
    clean = clean[:31]
    base, i = clean, 2
    lowered = {u.lower() for u in used}
    while clean.lower() in lowered:
        suffix = f"_{i}"
        clean = base[: 31 - len(suffix)] + suffix
        i += 1
    used.add(clean)
    return clean


def _humanize(name: str) -> str:
    """``by_city`` / ``top_pairs`` → ``By City`` / ``Top Pairs``."""
    return re.sub(r"[._]+", " ", str(name)).strip().title()


def _cellify(value: Any) -> Any:
    """Coerce a value into something a single Excel cell can hold."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    # Nested object/array → compact JSON so the data isn't silently dropped.
    return json.dumps(value, ensure_ascii=False)


def _collect(result: dict) -> tuple[list[tuple[str, Any]], dict[str, list]]:
    """Walk a module result → (overview key/value rows, {section: rows})."""
    overview: list[tuple[str, Any]] = []
    sections: dict[str, list] = {}

    def walk(obj: dict, prefix: str) -> None:
        for key, value in obj.items():
            if key in _SKIP_KEYS:
                continue
            name = f"{prefix}.{key}" if prefix else key
            if isinstance(value, list):
                if value:
                    sections[name] = value
            elif isinstance(value, dict):
                walk(value, name)
            elif value is not None:
                overview.append((name, value))

    walk(result, "")

    # The uncapped `export` block holds the full arrays (every row the analysis
    # covered). Surface them as their own sheets so the workbook is complete.
    export = result.get("export")
    if isinstance(export, dict):
        for key, value in export.items():
            if isinstance(value, list) and value:
                sections[key] = value

    return overview, sections


def _section_to_frame(rows: list) -> pd.DataFrame:
    """A list of dict rows (or scalars) → a tidy DataFrame with nice headers."""
    if rows and isinstance(rows[0], dict):
        df = pd.DataFrame([{k: _cellify(v) for k, v in r.items()} for r in rows])
        df.columns = [_humanize(c) for c in df.columns]
        return df
    return pd.DataFrame({"Value": [_cellify(v) for v in rows]})


def _autoformat(writer: "pd.ExcelWriter", frames: dict[str, pd.DataFrame]) -> None:
    """Bold/coloured header row, frozen header, autofilter, sized columns."""
    for sheet, df in frames.items():
        ws = writer.sheets[sheet]
        for col_idx, col in enumerate(df.columns, start=1):
            cell = ws.cell(row=1, column=col_idx)
            cell.fill = _HEADER_FILL
            cell.font = _HEADER_FONT
            cell.alignment = Alignment(horizontal="center", vertical="center")
            # Width = widest of header / a sample of cell values, capped.
            sample = df[col].astype(str).head(200)
            longest = int(sample.map(len).max()) if len(sample) else 0
            ws.column_dimensions[get_column_letter(col_idx)].width = min(
                max(len(str(col)), longest) + 2, 60
            )
        ws.freeze_panes = "A2"
        if ws.max_row >= 1 and ws.max_column >= 1:
            ws.auto_filter.ref = (
                f"A1:{get_column_letter(ws.max_column)}{ws.max_row}"
            )


def _write(frames: dict[str, pd.DataFrame]) -> bytes:
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        for sheet, df in frames.items():
            df.to_excel(writer, sheet_name=sheet, index=False)
        _autoformat(writer, frames)
    return buf.getvalue()


def build_module_xlsx(result: dict) -> bytes:
    """Multi-sheet workbook from a single analytics module's result payload."""
    overview, sections = _collect(result if isinstance(result, dict) else {})

    frames: dict[str, pd.DataFrame] = {}
    used: set[str] = set()

    if overview:
        name = _safe_sheet_name("Overview", used)
        frames[name] = pd.DataFrame(
            [(_humanize(k), _cellify(v)) for k, v in overview],
            columns=["Field", "Value"],
        )
    for section, rows in sections.items():
        name = _safe_sheet_name(_humanize(section), used)
        frames[name] = _section_to_frame(rows)

    if not frames:
        frames[_safe_sheet_name("Export", used)] = pd.DataFrame(
            {"Note": ["No exportable data for this module yet."]}
        )

    return _write(frames)


def build_table_xlsx(rows: list[dict], sheet_name: str = "Data") -> bytes:
    """Single-sheet workbook from a flat list of dict rows (e.g. customers)."""
    used: set[str] = set()
    name = _safe_sheet_name(sheet_name, used)
    df = _section_to_frame(rows) if rows else pd.DataFrame({"Note": ["No rows."]})
    return _write({name: df})


def dataframe_to_xlsx(df: pd.DataFrame, sheet_name: str = "Dataset") -> bytes:
    """Single-sheet workbook from an existing DataFrame (e.g. the raw dataset)."""
    used: set[str] = set()
    name = _safe_sheet_name(sheet_name, used)
    if df.empty:
        df = pd.DataFrame({"Note": ["No rows."]})
    return _write({name: df})
