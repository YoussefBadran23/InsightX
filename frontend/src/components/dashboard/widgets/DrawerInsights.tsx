'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DrawerInsights — the standard "AI Insights" 3-block section at the bottom of
// every drill-down drawer. Renders the module's Gemini-generated insights when
// present; otherwise synthesizes 3 dynamic fallback blocks (win / opportunity /
// watch) from the module's live data so the section never disappears.
// ─────────────────────────────────────────────────────────────────────────────

import React from 'react';
import { ShieldCheck, TrendingUp, Lightbulb, AlertTriangle } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { useCurrency } from '@/lib/currency';

export interface Insight {
  type: 'win' | 'opportunity' | 'watch';
  en: string;
  ar: string;
}

interface DrawerInsightsProps {
  insights?: Insight[];
  /** Raw module output — used to synthesize 3 fallback blocks when no AI insights exist. */
  data?: any;
}

// Bold the figures that matter (money, percentages, plain numbers) so the takeaway pops.
const NUM = /(\$\s?\d[\d,]*(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?%)/g;
const isNum = (s: string) => /^(\$\s?\d[\d,]*(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?%)$/.test(s);
function emphasise(text: string) {
  if (!text) return null;
  return text.split(NUM).map((part, i) => (isNum(part)
    ? <strong key={i} className="font-semibold text-gray-900 dark:text-white">{part}</strong>
    : <span key={i}>{part}</span>));
}

// The model bakes USD amounts straight into the bullet text ("$1,234" in English,
// "1,234 دولار" in Arabic). Module data is base-USD, so we re-run those amounts
// through formatMoney — converting + formatting to the user's selected currency —
// so insights stay consistent with the charts and react to the currency switcher.
const MONEY_USD = /\$\s?(\d[\d,]*(?:\.\d+)?)|(\d[\d,]*(?:\.\d+)?)\s*دولار[ً-ْا]*/g;
function convertCurrency(text: string, fmt: (v: number) => string): string {
  if (!text) return text;
  return text.replace(MONEY_USD, (m, usd, arabic) => {
    const raw = (usd ?? arabic ?? '').replace(/,/g, '');
    const n = parseFloat(raw);
    return Number.isFinite(n) ? fmt(n) : m;
  });
}

const humanize = (key: string) =>
  key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

const fmtVal = (v: number) =>
  v.toLocaleString(undefined, { maximumFractionDigits: Math.abs(v) < 10 ? 2 : 0 });

/**
 * Build 3 generic-but-data-driven blocks from the module output:
 *   win         → the largest numeric metric in the summary,
 *   opportunity → the biggest detail table (points at the CSV export),
 *   watch       → the module's warning, or the smallest numeric metric.
 */
function synthesizeFallback(data: any): Insight[] | null {
  if (!data || typeof data !== 'object') return null;

  const metrics: { key: string; value: number }[] = [];
  const tables: { name: string; rows: number }[] = [];

  const collect = (obj: any, prefix: string) => {
    for (const [key, value] of Object.entries(obj)) {
      if (key === 'insights' || key === 'status' || key === 'warning' || key === 'warning_type') continue;
      if (typeof value === 'number' && Number.isFinite(value)) {
        metrics.push({ key: prefix ? `${prefix} ${key}` : key, value });
      } else if (Array.isArray(value)) {
        if (!prefix && value.length > 0) tables.push({ name: key, rows: value.length });
      } else if (value !== null && typeof value === 'object' && !prefix) {
        collect(value, key);
      }
    }
  };
  collect(data, '');

  if (metrics.length === 0 && tables.length === 0) return null;

  const byMagnitude = [...metrics].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const top = byMagnitude[0];
  const low = byMagnitude.length > 1 ? byMagnitude[byMagnitude.length - 1] : null;
  const bigTable = tables.sort((a, b) => b.rows - a.rows)[0];
  const warning = typeof data.warning === 'string' && data.warning ? data.warning : null;

  const blocks: Insight[] = [];

  if (top) {
    blocks.push({
      type: 'win',
      en: `Strongest figure in this analysis: ${humanize(top.key)} at ${fmtVal(top.value)}.`,
      ar: `أقوى رقم في هذا التحليل: ${humanize(top.key)} بقيمة ${fmtVal(top.value)}.`,
    });
  }
  if (bigTable) {
    blocks.push({
      type: 'opportunity',
      en: `${bigTable.rows.toLocaleString()} rows of detail are available in ${humanize(bigTable.name)} — use Download CSV for the full breakdown.`,
      ar: `يتوفر ${bigTable.rows.toLocaleString()} صفًا من التفاصيل في ${humanize(bigTable.name)} — استخدم "تنزيل CSV" للاطلاع على التفصيل الكامل.`,
    });
  } else if (low) {
    blocks.push({
      type: 'opportunity',
      en: `${humanize(low.key)} sits at ${fmtVal(low.value)} — a candidate to improve next.`,
      ar: `${humanize(low.key)} عند ${fmtVal(low.value)} — مرشح للتحسين لاحقًا.`,
    });
  }
  blocks.push(
    warning
      ? { type: 'watch', en: warning, ar: warning }
      : {
          type: 'watch',
          en: 'Figures refresh with every CSV upload — re-check after your next import.',
          ar: 'تتحدث الأرقام مع كل رفع لملف CSV — راجعها بعد الاستيراد القادم.',
        },
  );

  // Pad to exactly 3 blocks if the data was too thin for all three templates.
  while (blocks.length < 3 && top) {
    blocks.splice(1, 0, {
      type: 'opportunity',
      en: 'Explore the detail table above to spot where the biggest gains hide.',
      ar: 'استكشف جدول التفاصيل أعلاه لاكتشاف مواضع أكبر المكاسب.',
    });
  }

  return blocks.slice(0, 3);
}

export function DrawerInsights({ insights, data }: DrawerInsightsProps) {
  const language = useUiStore((s) => s.language);
  const { formatMoney } = useCurrency();
  const ar = language === 'ar';

  const blocks = insights && insights.length > 0 ? insights : synthesizeFallback(data);
  if (!blocks || blocks.length === 0) return null;

  const L = ar
    ? {
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        win: 'إنجاز',
        opportunity: 'فرصة',
        watch: 'مراقبة',
      }
    : {
        aiInsightsTitle: 'AI Insights',
        win: 'Win',
        opportunity: 'Opportunity',
        watch: 'Watch',
      };

  return (
    // Gapless drawer rule: the drawer body separates sections with dividers,
    // so this block carries no outer margin — just its own border + padding.
    <div className="rounded-xl border border-gray-100 bg-gradient-to-br from-indigo-50/50 to-white p-3 dark:border-white/5 dark:from-[#1c222e]/50 dark:to-transparent">
      <div className="flex items-center gap-2 mb-2">
        <ShieldCheck className="h-4 w-4 text-indigo-500" />
        <h3 className="text-sm font-bold text-gray-900 dark:text-white">{L.aiInsightsTitle}</h3>
      </div>
      {/* auto-fit keeps every block at a readable >=220px and reflows the
          column count with the viewport instead of squishing 3 fixed columns */}
      <div className="grid gap-2 grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
        {blocks.map((insight, idx) => {
          let Icon = TrendingUp;
          let colorClass = 'text-emerald-500';
          let label = L.win;

          if (insight.type === 'opportunity') {
            Icon = Lightbulb;
            colorClass = 'text-primary';
            label = L.opportunity;
          } else if (insight.type === 'watch') {
            Icon = AlertTriangle;
            colorClass = 'text-amber-500';
            label = L.watch;
          }

          const text = convertCurrency(ar ? insight.ar : insight.en, formatMoney);

          return (
            <div key={idx} className="min-w-0 rounded-lg bg-white p-2.5 shadow-sm border border-gray-100/50 dark:bg-slate-900/50 dark:border-white/5">
              <div className={`flex items-center gap-1 text-[10px] font-bold uppercase mb-1 ${colorClass}`}>
                <Icon className="h-3 w-3 shrink-0" />
                {label}
              </div>
              <div className="text-xs font-medium text-gray-800 dark:text-gray-200 leading-snug break-words">
                {emphasise(text)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
