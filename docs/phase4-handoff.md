# Phase 4 — Frontend Chart Build (CSV-driven) · Session Handoff

> **Purpose:** let a fresh session continue this work cold. Read this top-to-bottom
> before touching code. Last updated: 2026-06-03.

---

## 1. What this phase is

InsightX-Core is an e-commerce analytics product: a **Next.js** dashboard
(`frontend/`) over a **FastAPI** backend (`backend/`) + **Celery worker**
(`worker/`) with 39 analytics modules (A01–A26, C01–C06, P01–P07).

We are in **Phase 4**: building each dashboard chart/page **for real, one at a
time, directly from the CSV datasets** — **without running the platform**
(no backend / DB / worker). The loop is: *build the visual from CSV → user
reviews it in the browser → confirm or adjust → next chart.*

**Why no platform:** the user runs locally with no Docker; the heavy ML modules
(Prophet/BG-NBD/BERT) are intentionally OFF (`RUN_ANALYTICS_MODULES=0`) and have
hung before. The backend is normally **not running** during this frontend work,
which is why every not-yet-wired page shows "upload a CSV" / Network Error /
infinite loading (those pages call the backend at `:8000`).

---

## 2. The working method (how every chart gets built)

```
datasets/output/sales_global.csv          (USD, English headers)
datasets/output/sales_mena.csv            (SAR, Arabic headers)
        │
        ▼  scripts/build_*.py  (Python, stdlib only; applies the chart's rule)
frontend/src/lib/widgets/data/*.json      (small precomputed fixture, committed)
        │
        ▼  import
frontend/src/components/dashboard/widgets/<Widget>.tsx   (Recharts, no API call)
        │
        ▼  register
REAL_WIDGETS  in  WidgetRenderer.tsx       (Phase 3 → 4 seam)
```

- Charts use **Recharts** (`recharts@^3`). Placeholder bodies are hand-SVG
  (`WidgetSkeleton.tsx`); real bodies live in `components/dashboard/widgets/`.
- **No API in the loop** — components import JSON fixtures, so they render with the
  backend off. Re-run the script to refresh data.
- **Bilingual:** layout stays LTR; only text switches. Use
  `loc(localized, language)` or `language === 'ar' ? ar : en`, with
  `language` from `useUiStore`. Static strings go through `t(key, language)`
  (`frontend/src/lib/i18n.ts`).

---

## 3. DONE so far (confirmed by the user)

### A01 "Revenue Summary" — the approved template
- **Data:** `scripts/build_widget_data.py` → filters `Returned == No` AND
  `Order Status != cancelled`, sums `Net Amount` by month →
  `frontend/src/lib/widgets/data/a01_net_revenue.json`
  (19 months Nov 2024–May 2026, total **$6,040,431.99 USD**).
- **Chart:** `frontend/src/components/dashboard/widgets/A01RevenueSummary.tsx`
  — Recharts area chart, gradient fill + SVG glow on the line, headline total,
  EN/AR caption, hover tooltip. Registered as `a01` in `REAL_WIDGETS`.

### WidgetCard restructured to the agreed per-analysis skeleton
`frontend/src/components/dashboard/WidgetCard.tsx` now renders:
```
[icon] <Name>                                   ⋮  → Export CSV
       <Question>
┌──────────── chart body ────────────┐
└─────────────────────────────────────┘
✦ AI INSIGHTS
  ┃ WHAT'S WORKING (win)         …green,  TrendingUp
  ┃ OPPORTUNITY    (opportunity) …blue,   Lightbulb
  ┃ WATCH          (watch)       …amber,  AlertTriangle
```
- The **module key chip (`A01`…) is intentionally hidden** on the platform
  (dev-only metadata; still in the catalog/code).
- **⋮ menu → Export CSV** downloads the analysis's data (A01 → `a01_net_revenue.csv`).
- **AI Insights**: 3 typed bullets, bilingual, with `$`/`%` figures bolded.
- The ⋮ menu + AI Insights appear **only for wired widgets** (A01 today);
  the other 38 cards are unchanged (placeholder skeleton + "Sample" badge).

### AI Insights are LLM-generated from the CSV (not hardcoded)
- `scripts/build_insights.py` → computes a chart's own metrics, calls **Google
  Gemini** (`generateContent` REST), returns 3 typed bilingual bullets →
  `frontend/src/lib/widgets/data/insights_by_widget.json` (keyed by widget id:
  `{ widgets: { a01: { bullets: [{type, en, ar}] } } }`, `type ∈ win|opportunity|watch`).
- Removed the earlier **global** `AiInsights.tsx` panel + its `insights.json`
  (the user rejected a single dashboard-wide panel — insights belong per-chart).

### Backend config (Gemini + deployment)
- `backend/app/core/config.py`: **removed** the AWS S3 block and the Ollama LLM
  block; **added** `GOOGLE_API_KEY` (empty default) + `GEMINI_MODEL`
  (`gemini-1.5-flash`); added DigitalOcean IPs as comments by `FRONTEND_URL`.
- Real `GOOGLE_API_KEY` lives in gitignored `backend/.env` + `worker/.env`;
  placeholder in `backend/.env.example`.
- **DigitalOcean droplet:** Public IPv4 `167.172.173.239`, Private `10.114.0.2`,
  Public IPv6 `2a03:b0c0:3:f0:0:2:56a6:6000`.
- ⚠️ **Rotate the Google API key** — it was shared in plaintext during the session.

---

## 4. ⚠️ Immediate next action

The insights prompt in `scripts/build_insights.py` was just tightened so the 3
bullets are **distinct** (Opportunity = a *growth* action, not a restated
problem; never reuse the same month/figure across bullets). **This has not been
re-run**, so `insights_by_widget.json` still has the old redundant
Opportunity/Watch pair. Run:

```powershell
cd E:\project\InsightX-Core
python scripts\build_insights.py            # global / USD   (use "mena" for SAR)
```

Then refresh the dashboard and confirm A01's three bullets now differ.

> Note: `GEMINI_MODEL` is set to `gemini-1.5-flash`, but the live call resolves to
> **`gemini-2.5-flash`** (1.5 returns 404; the script falls back automatically).
> Consider setting `GEMINI_MODEL=gemini-2.5-flash` in `.env` to skip the fallback.

---

## 5. TODO punch-list (the user's validation targets)

All of these are **backend-driven today** → they need the A01 treatment
(CSV → JSON fixture → component), OR run the backend (see §6).

| Page | What the user wants |
|---|---|
| `/dashboard/products` | Populate the inventory table from CSV (not "No products found"). **Delete the Import button.** Verify **Export Data** works. |
| `/dashboard/customers` | Populate the customer table **+ the 3 top KPIs**: Average LTV, VIP Champions, At-Risk Accounts. **Delete the Filters button**; keep **Sort by**; **delete Import**; verify **Export Data**. |
| `/dashboard/analytics` | Currently **Network Error** → show **all 39 charts listed in sequence** (a01, a02 … p07). Mostly reuses the existing widget cards + catalog order. |
| `/dashboard/forecasting` | Show a forecast visual. **Delete the Save Forecast button.** |
| `/dashboard/segmentation` | Show RFM visuals (no "No RFM data yet"). |
| `/dashboard/settings` | **Fix the infinite loading** (likely a backend call with no fallback). |
| **Rollout** | Apply the A01 card pattern to the other 38 widgets — each gets a metrics builder in `build_widget_data.py` + an entry in `build_insights.py`'s `WIDGETS` map for its own 3 Gemini bullets + CSV export. |

The user wanted to proceed **one page at a time, confirming each** (not all at
once). Pick the next page with them.

---

## 6. How to run & view (no backend needed for wired pages)

```powershell
cd E:\project\InsightX-Core\frontend
npm run dev            # serves on :3000, or :3001 if 3000 is taken
```

The dashboard is auth-gated (middleware checks an `insightx_token` cookie; the
layout checks the auth store). With the backend off, **bypass login** — on
`http://localhost:<port>/login`, open the console and run:

```js
document.cookie = 'insightx_token=dev; path=/';
localStorage.setItem('insightx-auth', JSON.stringify({state:{token:'dev',user:null,isAuthenticated:true},version:0}));
location.href = '/dashboard';
```

It persists; afterwards `/dashboard` loads directly. The KPI strip shows `$0`
(backend off) — expected. A red "Network Error" overlay is just the offline
backend; dismiss with Esc.

**Alternative (faster for Products/Customers/KPIs):** run the backend + upload one
CSV. With `RUN_ANALYTICS_MODULES=0`, the import still populates
customers/products/orders + the KPI snapshot (no heavy ML), so those pages fill
in for real. Analytics/Forecasting/Segmentation still need the ML modules.

---

## 7. Key files

| Path | Role |
|---|---|
| `frontend/src/lib/widgets/catalog.ts` | **Source of truth** for the 39 widgets (id, moduleKey, title{en,ar}, question{en,ar}, chart type, tier, category, span, icon). |
| `docs/analytics-spec.md` | Per-module spec: input columns, question → headline answer → chart → output fields. |
| `frontend/src/components/dashboard/WidgetRenderer.tsx` | Phase 3→4 **seam**: `REAL_WIDGETS` maps widget id → real chart body. |
| `frontend/src/components/dashboard/WidgetCard.tsx` | Card chrome: header + ⋮ Export-CSV menu + AI-Insights section. |
| `frontend/src/components/dashboard/WidgetSkeleton.tsx` | Placeholder chart bodies (pure SVG). |
| `frontend/src/components/dashboard/widgets/` | Real chart bodies (`A01RevenueSummary.tsx`). |
| `frontend/src/lib/widgets/data/` | Committed JSON fixtures (`a01_net_revenue.json`, `insights_by_widget.json`). |
| `scripts/build_widget_data.py` | CSV → chart-data JSON (A01 today; extend per widget). |
| `scripts/build_insights.py` | CSV → Gemini → per-widget AI bullets JSON. Extend the `WIDGETS` map. |
| `frontend/src/app/dashboard/page.tsx` | Dashboard home (KPI strip + `DashboardGrid`). |
| `frontend/src/lib/api.ts` | Axios backend client (unused by CSV-wired pages). |
| `frontend/src/lib/i18n.ts` | `t(key, lang)` translations (en/ar). |

---

## 8. CSV data reference

Grain: **one row per order line item**. Column aliases (English / Arabic):

- `Order Date` / `تاريخ الطلب` — `YYYY-MM-DD HH:MM:SS`
- `Order Status` / `حالة الطلب` — values: `delivered, processing, shipped, returned, cancelled, refunded` (lowercase)
- `Returned` — `Yes` / `No`
- `Net Amount` (English in both files), `Total Amount` / `المبلغ الإجمالي`, `Discount`, `Cost`
- `Currency` — `USD` (global) / `SAR` (mena)
- `Product Name`, `Category` / `الفئة`, `Brand`, `SKU`, `Stock Qty`, `Reorder Level`, `Unit Price`, `Qty` / `الكمية`
- `Customer ID`, `Customer Name` / `اسم العميل`, `Segment`, `Region` / `المنطقة`, `City` / `المدينة`, `Acquisition Channel`
- `Order ID` (multi-line key), `Delivery Days`, `Review` / `التعليق`

Full dictionary + which module uses what: `docs/analytics-spec.md` §1.

---

## 9. Conventions & gotchas

- **GateGuard hook:** every `Edit`/`Write` and the first `Bash` is blocked once,
  demanding a facts preamble (importers / no-duplicate / data shape / verbatim
  instruction). Present the facts, then **retry the same call**. Disable via env
  `ECC_GATEGUARD=off` or add `pre:edit-write:gateguard-fact-force` /
  `pre:bash:gateguard-fact-force` to `ECC_DISABLED_HOOKS`.
- **Shells:** the `Bash` tool runs real bash; use the **PowerShell tool** for
  PowerShell syntax. Glob can time out on this repo (huge `node_modules` /
  `datasets` / `graphify-out`) — prefer narrow paths or `Get-ChildItem` on a
  specific dir.
- **Cost:** this session ran expensive (~$214); a hook warns at thresholds.
  Be economical — prefer full-file `Write` over many `Edit`s, and let the user
  verify visuals in their own running dev server instead of driving a browser.
- **Browser verification:** the Playwright MCP needs a browser-extension bridge
  (not installed). The **Claude Preview MCP** works (`.claude/launch.json` has a
  `frontend` config on port 3000) — but it manages its own server, so free the
  port first. Easiest is to let the user refresh their own tab.
- **graphify:** `graphify-out/` holds a knowledge graph; per `CLAUDE.md`, use
  `graphify query "<q>"` for codebase questions and `graphify update .` after
  code changes.

---

## 10. Decisions / preferences (do not re-litigate)

- Build **from the CSV, no platform**; show the visual; confirm before moving on.
- **One page/chart at a time.**
- **No module-key chip** (`A01`) shown on the platform — internal only.
- AI Insights must be **LLM-generated from the data**, never hardcoded; **3
  distinct** bullets (win / opportunity / watch), **bilingual EN + AR**, tuned for
  a small/medium e-commerce owner.
- The 3-dot **⋮** on each card = export that analysis's results as **CSV**.
- A standalone, dashboard-wide "AI Insights" panel was **rejected** — insights
  live inside each chart's card.
