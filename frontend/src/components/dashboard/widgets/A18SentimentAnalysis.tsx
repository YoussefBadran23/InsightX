'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  RadialBarChart,
  RadialBar,
  PolarAngleAxis
} from 'recharts';
import { X, ArrowUpRight, HeartPulse, Activity, Download, ShieldCheck, MessageCircle } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { DrawerInsights } from './DrawerInsights';
import { topSlice, yAxisWidth } from '@/lib/widgets/layout';
import { TopNote } from './TopNote';

interface CategoryItem {
  category: string;
  comments: number;
  avg_score: number;
  positive_pct: number;
  negative_pct: number;
}

interface CommentItem {
  text: string;
  score: number;
  product_id?: string;
}

const getColor = (score: number) => {
  if (score > 60) return '#10b981';
  if (score >= 40) return '#eab308';
  return '#ef4444';
};

const normalizeScore = (raw: number) => Math.round(((raw + 1) / 2) * 100);

function CategoryTooltip({ active, payload }: { active?: boolean; payload?: any[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as any; // Augmented with normalized score
  return (
    <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
      <div className="flex items-center gap-1.5 font-bold text-gray-900 dark:text-white mb-1.5">
        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: getColor(p.normalizedScore) }} />
        {p.category}
      </div>
      <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
        <div className="flex justify-between gap-4">
          <span>Comments:</span>
          <span className="font-semibold text-slate-900 dark:text-white">{p.comments}</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Avg Score:</span>
          <span className="font-semibold text-slate-900 dark:text-white">{p.normalizedScore}/100</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Positive:</span>
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">{p.positive_pct}%</span>
        </div>
        <div className="flex justify-between gap-4">
          <span>Negative:</span>
          <span className="font-semibold text-red-600 dark:text-red-400">{p.negative_pct}%</span>
        </div>
      </div>
    </div>
  );
}

export function A18SentimentAnalysis() {
  const storeData = useAnalyticsStore((s) => s.modules['a18']) || {};
  const data = storeData;

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  if (!data || !data.summary || !data.score_distribution) {
    return (
      <div className="flex h-full min-h-[300px] items-center justify-center text-sm text-slate-400">
        Loading sentiment data...
      </div>
    );
  }

  const summary = data.summary;
  const byCategoryRaw = (data.by_category ?? []) as CategoryItem[];
  const topPositive = (data.top_positive ?? []) as CommentItem[];
  const topNegative = (data.top_negative ?? []) as CommentItem[];

  // Normalize scores to 0-100 for display
  const overallScore = normalizeScore(summary.avg_score);
  const byCategory = byCategoryRaw.map(c => ({
    ...c,
    normalizedScore: normalizeScore(c.avg_score)
  }));

  const sortedCats = [...byCategory].sort((a, b) => b.normalizedScore - a.normalizedScore);
  const bestCat = sortedCats.length > 0 ? sortedCats[0] : null;
  const worstCat = sortedCats.length > 0 ? sortedCats[sortedCats.length - 1] : null;

  const L = ar
    ? {
        overall: 'التقييم العام',
        bestCategory: 'أفضل فئة',
        worstCategory: 'أسوأ فئة',
        method: 'المنهجية: NLP',
        viewProductSentiment: 'عرض تفاصيل التعليقات',
        drawerTitle: 'تحليل المشاعر',
        topPositive: 'أفضل التعليقات الإيجابية',
        topNegative: 'أبرز التعليقات السلبية',
        text: 'التعليق',
        score: 'التقييم',
        productId: 'رقم المنتج',
        exportCSV: 'تصدير CSV',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightEngine: 'محرك التحليل',
        insightPositive: 'نسبة الإيجابية',
        insightNegative: 'نسبة السلبية',
      }
    : {
        overall: 'Overall Sentiment',
        bestCategory: 'Best Category',
        worstCategory: 'Worst Category',
        method: 'Method: NLP',
        viewProductSentiment: 'View Comment Sentiment',
        drawerTitle: 'Sentiment Analysis',
        topPositive: 'Top Positive Comments',
        topNegative: 'Top Negative Comments',
        text: 'Comment Text',
        score: 'Score',
        productId: 'Product ID',
        exportCSV: 'Export CSV',
        aiInsightsTitle: 'AI Insights',
        insightEngine: 'Analysis Engine',
        insightPositive: 'Positivity Rate',
        insightNegative: 'Negativity Rate',
      };

  const overallColor = getColor(overallScore);
  const gaugeData = [{ name: 'Score', value: overallScore, fill: overallColor }];

  const handleExportCsv = () => {
    let csvContent = '';

    if (byCategory.length) {
      csvContent += 'Category Sentiment\n';
      csvContent += ['Category', 'Comments', 'Avg Score (0-100)', 'Positive %', 'Negative %'].join(',') + '\n';
      byCategory.forEach(c => {
        csvContent += `"${c.category}",${c.comments},${c.normalizedScore},${c.positive_pct},${c.negative_pct}\n`;
      });
      csvContent += '\n';
    }

    if (topPositive.length) {
      csvContent += 'Top Positive Comments\n';
      csvContent += ['Text', 'Score', 'Product ID'].join(',') + '\n';
      topPositive.forEach(c => {
        csvContent += `"${c.text.replace(/"/g, '""')}",${c.score},"${c.product_id || 'N/A'}"\n`;
      });
      csvContent += '\n';
    }

    if (topNegative.length) {
      csvContent += 'Top Negative Comments\n';
      csvContent += ['Text', 'Score', 'Product ID'].join(',') + '\n';
      topNegative.forEach(c => {
        csvContent += `"${c.text.replace(/"/g, '""')}",${c.score},"${c.product_id || 'N/A'}"\n`;
      });
    }

    if (!csvContent) return;
    const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `sentiment_analysis_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Summary / Header ── */}
      <div className="flex shrink-0 items-start justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.overall}
          </span>
          <div className="mt-1">
            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-medium text-slate-500 dark:bg-white/10 dark:text-slate-400">
              <Activity className="w-3 h-3" />
              {L.method}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 text-right">
          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
              {L.bestCategory}
            </span>
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              {bestCat ? `${bestCat.category} (${bestCat.normalizedScore})` : 'N/A'}
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
              {L.worstCategory}
            </span>
            <span className="text-[11px] font-bold text-red-500 dark:text-red-400">
              {worstCat ? `${worstCat.category} (${worstCat.normalizedScore})` : 'N/A'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Gauge & BarChart Container ── */}
      <div className="flex flex-1 min-h-[160px] flex-col gap-2 relative">
        {/* Speedometer (RadialBarChart) */}
        <div className="h-20 w-full relative flex justify-center mt-2">
          <ResponsiveContainer width="100%" height="100%">
            <RadialBarChart
              cx="50%"
              cy="100%"
              innerRadius="70%"
              outerRadius="100%"
              barSize={12}
              data={gaugeData}
              startAngle={180}
              endAngle={0}
            >
              <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
              <RadialBar
                background={{ fill: 'currentColor', opacity: 0.1 }}
                dataKey="value"
                cornerRadius={8}
                isAnimationActive={false}
              />
            </RadialBarChart>
          </ResponsiveContainer>
          <div className="absolute bottom-0 text-2xl font-black text-gray-900 dark:text-white">
            {overallScore}
          </div>
        </div>

        {/* Horizontal BarChart */}
        <div className="flex-1 w-full mt-2 relative min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={byCategory}
              layout="vertical"
              margin={{ top: 0, right: 10, bottom: 0, left: ar ? 10 : 0 }}
            >
              <XAxis type="number" domain={[0, 100]} hide />
              <YAxis
                dataKey="category"
                type="category"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fontWeight: 500, fill: '#94a3b8' }}
                width={yAxisWidth((byCategory ?? []).map((r: any) => r?.category))}
                orientation={ar ? 'right' : 'left'}
              />
              <Tooltip content={<CategoryTooltip />} cursor={{ fill: 'currentColor', opacity: 0.05 }} />
              <Bar dataKey="normalizedScore" radius={ar ? [4, 0, 0, 4] : [0, 4, 4, 0]} isAnimationActive={false}>
                {byCategory.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={getColor(entry.normalizedScore)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <HeartPulse className="h-3.5 w-3.5 text-rose-500" />
        <span>{L.viewProductSentiment}</span>
        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
      </button>

      {/* ── Slide-out Portal Drawer ── */}
      {isDrawerOpen && typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 flex overflow-hidden">
            {/* Backdrop */}
            <div
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity duration-300"
              onClick={() => setIsDrawerOpen(false)}
            />

            {/* Slide-out Panel */}
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ml-auto animate-slide-in-right`}>
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <HeartPulse className="h-5 w-5 text-rose-500" />
                  <h2 className="text-base font-bold text-gray-900 dark:text-white">
                    {L.drawerTitle}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleExportCsv}
                    className="flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{L.exportCSV}</span>
                  </button>
                  <button
                    onClick={() => setIsDrawerOpen(false)}
                    className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto lg:overflow-hidden p-3 flex flex-col divide-y divide-gray-100 dark:divide-white/5 [&>*]:py-2 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {/* Left: Top Positive */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-4 rounded-full bg-emerald-500" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {L.topPositive}
                      </h3>
                    </div>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-emerald-50/50 dark:bg-emerald-950/20 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start">{L.text}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.score}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(topPositive).map((c, i) => (
                            <tr key={i} className="hover:bg-gray-50 dark:hover:bg-white/5 font-medium">
                              <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-medium max-w-[250px]">
                                <div className="line-clamp-2" title={c.text}>{c.text}</div>
                                {c.product_id && <div className="text-[10px] text-slate-500 mt-0.5">{L.productId}: {c.product_id}</div>}
                              </td>
                              <td className="px-2.5 py-1.5 text-end text-emerald-600 dark:text-emerald-400 font-bold">{(c.score * 100).toFixed(0)}%</td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={topPositive.length} />
                      </table>
                    </div>
                  </div>

                  {/* Right: Top Negative */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-4 rounded-full bg-red-500" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {L.topNegative}
                      </h3>
                    </div>
                    <div className="overflow-hidden rounded-lg border border-gray-100 dark:border-white/5">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-red-50/50 dark:bg-red-950/20 text-[10px] font-bold text-red-700 dark:text-red-400 uppercase">
                          <tr>
                            <th className="px-2.5 py-1.5 text-start">{L.text}</th>
                            <th className="px-2.5 py-1.5 text-end">{L.score}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                          {topSlice(topNegative).map((c, i) => (
                            <tr key={i} className="hover:bg-gray-50 dark:hover:bg-white/5 font-medium">
                              <td className="px-2.5 py-1.5 text-gray-950 dark:text-white font-medium max-w-[250px]">
                                <div className="line-clamp-2" title={c.text}>{c.text}</div>
                                {c.product_id && <div className="text-[10px] text-slate-500 mt-0.5">{L.productId}: {c.product_id}</div>}
                              </td>
                              <td className="px-2.5 py-1.5 text-end text-red-600 dark:text-red-400 font-bold">{(c.score * 100).toFixed(0)}%</td>
                            </tr>
                          ))}
                        </tbody>
                      <TopNote total={topNegative.length} />
                      </table>
                    </div>
                  </div>
                </div>

                {/* ── AI Insights ── */}
                <div className="mt-8 rounded-xl border border-gray-100 bg-gray-50/40 p-4 dark:border-white/5 dark:bg-white/[0.02]">
                  <DrawerInsights insights={storeData.insights} data={storeData} />
                </div>

              </div>
            </div>
          </div>,
          document.body
        )
      }
    </div>
  );
}

export default A18SentimentAnalysis;
