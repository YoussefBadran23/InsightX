'use client';
import { useAnalyticsStore } from '@/stores/useAnalyticsStore';

import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { 
  ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip as RechartsTooltip, CartesianGrid,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend
} from 'recharts';
import { Users, X, ArrowUpRight, Download, ShieldCheck } from 'lucide-react';
import { useUiStore } from '@/stores/uiStore';
import { formatMoney } from '@/lib/currency';
import { DrawerInsights } from './DrawerInsights';

interface Cluster {
  cluster_id: number;
  label: string;
  name: string;
  count: number;
  pct: number;
  total_revenue: number;
  rev_pct: number;
  avg_recency_days: number;
  avg_frequency: number;
  avg_monetary: number;
}

interface ScatterPoint {
  customer_id: string;
  cluster_id: number;
  recency_days: number;
  frequency: number;
  monetary: number;
}

const CLUSTER_COLORS: Record<string, string> = {
  champions: '#10b981',
  loyal: '#3b82f6',
  promising: '#8b5cf6',
  at_risk: '#ef4444',
  default: '#94a3b8'
};

export function A19CustomerSegmentation() {
  const storeData = useAnalyticsStore((s) => s.modules['a19']) || {};
  const data = storeData;

  const language = useUiStore((s) => s.language);
  const ar = language === 'ar';
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  if (!data || !data.summary || !data.clusters) {
    return (
      <div className="flex h-full min-h-[300px] items-center justify-center text-sm text-slate-400">
        Loading segmentation data...
      </div>
    );
  }

  const summary = data.summary;
  const clustersRaw = (data.clusters ?? []) as Cluster[];
  
  // Attach colors
  const clusters = clustersRaw.map(c => ({
    ...c,
    color: CLUSTER_COLORS[c.label] || CLUSTER_COLORS.default
  }));

  // Build scatter sample from top customers
  const scatterSample: ScatterPoint[] = [];
  if (data.top_customers_per_cluster) {
    data.top_customers_per_cluster.forEach((grp: any) => {
      grp.customers.forEach((cust: any) => {
        scatterSample.push({
          ...cust,
          cluster_id: grp.cluster_id
        });
      });
    });
  }

  // Translations
  const L = ar
    ? {
        heroClusters: 'عدد الشرائح',
        heroSilhouette: 'دقة التقسيم',
        heroLargest: 'أكبر شريحة',
        viewProfiles: 'عرض ملفات الشرائح',
        drawerTitle: 'شرائح العملاء',
        profilesTable: 'ملفات الشرائح',
        radarChart: 'مقارنة خصائص الشرائح',
        recency: 'الحداثة (أيام)',
        frequency: 'التكرار',
        monetary: 'القيمة النقدية',
        customers: 'عميل',
        revenue: 'الإيرادات',
        exportCSV: 'تصدير CSV',
        aiInsightsTitle: 'رؤى الذكاء الاصطناعي',
        insightStructure: 'بنية العملاء',
        insightRevenue: 'تركز الإيرادات',
        insightRisk: 'إدارة المخاطر',
        close: 'إغلاق',
      }
    : {
        heroClusters: 'Clusters',
        heroSilhouette: 'Silhouette Score',
        heroLargest: 'Largest Cluster',
        viewProfiles: 'View Cluster Profiles',
        drawerTitle: 'Cluster Profiles',
        profilesTable: 'Cluster Profiles',
        radarChart: 'Feature Averages Comparison',
        recency: 'Recency (Days)',
        frequency: 'Frequency',
        monetary: 'Monetary',
        customers: 'customers',
        revenue: 'Revenue',
        exportCSV: 'Export CSV',
        aiInsightsTitle: 'AI Insights',
        insightStructure: 'Customer Structure',
        insightRevenue: 'Revenue Concentration',
        insightRisk: 'Risk Management',
        close: 'Close',
      };

  const largestCluster = useMemo(() => {
    if (!clusters.length) return null;
    return clusters.reduce((prev, current) => (prev.count > current.count) ? prev : current);
  }, [clusters]);

  const topRevenueCluster = useMemo(() => {
    if (!clusters.length) return null;
    return clusters.reduce((prev, current) => (prev.total_revenue > current.total_revenue) ? prev : current);
  }, [clusters]);

  const atRiskCluster = clusters.find(c => c.label === 'at_risk');

  const radarData = useMemo(() => {
    if (!clusters.length) return [];
    const maxRecency = Math.max(...clusters.map(c => c.avg_recency_days));
    const maxFreq = Math.max(...clusters.map(c => c.avg_frequency));
    const maxMonetary = Math.max(...clusters.map(c => c.avg_monetary));

    return [
      { 
        feature: L.recency, 
        ...clusters.reduce((acc, c) => ({...acc, [c.name]: maxRecency ? (c.avg_recency_days / maxRecency) * 100 : 0}), {}) 
      },
      { 
        feature: L.frequency, 
        ...clusters.reduce((acc, c) => ({...acc, [c.name]: maxFreq ? (c.avg_frequency / maxFreq) * 100 : 0}), {}) 
      },
      { 
        feature: L.monetary, 
        ...clusters.reduce((acc, c) => ({...acc, [c.name]: maxMonetary ? (c.avg_monetary / maxMonetary) * 100 : 0}), {}) 
      }
    ];
  }, [clusters, L]);

  const handleExportCsv = () => {
    let csvContent = '';

    if (clusters.length) {
      csvContent += 'Cluster Profiles\n';
      csvContent += ['Cluster ID', 'Name', 'Label', 'Customers', 'Percent', 'Total Revenue', 'Revenue %', 'Avg Recency', 'Avg Frequency', 'Avg Monetary'].join(',') + '\n';
      clusters.forEach(c => {
        csvContent += `${c.cluster_id},"${c.name}","${c.label}",${c.count},${c.pct},${c.total_revenue},${c.rev_pct},${c.avg_recency_days},${c.avg_frequency},${c.avg_monetary}\n`;
      });
      csvContent += '\n';
    }

    if (scatterSample.length) {
      csvContent += 'Top Customers by Cluster (Sample)\n';
      csvContent += ['Cluster ID', 'Customer ID', 'Recency', 'Frequency', 'Monetary'].join(',') + '\n';
      scatterSample.forEach(c => {
        csvContent += `${c.cluster_id},"${c.customer_id}",${c.recency_days},${c.frequency},${c.monetary}\n`;
      });
    }

    if (!csvContent) return;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `customer_segments_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between">
      
      {/* ── Summary Metrics ── */}
      <div className="flex shrink-0 items-center justify-between gap-2 mb-2">
        <div className="flex flex-col">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.heroClusters}
          </span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-xl font-black text-blue-600 dark:text-blue-400 leading-none">
              {summary.n_clusters}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.heroSilhouette}
          </span>
          <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
            {summary.silhouette_score ?? 'N/A'}
          </span>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
            {L.heroLargest}
          </span>
          <span className="text-xs font-extrabold text-indigo-600 dark:text-indigo-400 mt-1 text-right">
            {largestCluster?.name} ({largestCluster?.pct}%)
          </span>
        </div>
      </div>

      {/* ── Scatter Chart ── */}
      <div className="relative min-h-[160px] flex-1 w-full my-1 rounded-lg border border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-slate-800/10 p-2">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.05} />
            <XAxis 
              type="number" 
              dataKey="recency_days" 
              reversed={true} 
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              name={L.recency}
            />
            <YAxis 
              type="number" 
              dataKey="frequency" 
              tick={{ fontSize: 10, fill: '#94a3b8' }}
              axisLine={false}
              tickLine={false}
              name={L.frequency}
            />
            <RechartsTooltip 
              cursor={{ strokeDasharray: '3 3' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload as ScatterPoint;
                const cluster = clusters.find(c => c.cluster_id === d.cluster_id);
                return (
                  <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                    <div className="font-bold text-gray-900 dark:text-white mb-1">
                      {d.customer_id}
                    </div>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cluster?.color }} />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">{cluster?.name}</span>
                    </div>
                    <div className="space-y-0.5 text-slate-600 dark:text-slate-400">
                      <div>{L.recency}: {d.recency_days}</div>
                      <div>{L.frequency}: {d.frequency}</div>
                      <div>{L.monetary}: {formatMoney(d.monetary)}</div>
                    </div>
                  </div>
                );
              }}
            />
            {clusters.map((c) => (
              <Scatter 
                key={c.cluster_id} 
                name={c.name} 
                data={scatterSample.filter(d => d.cluster_id === c.cluster_id)} 
                fill={c.color}
                isAnimationActive={false}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>

      {/* ── Action Trigger Seam ── */}
      <button
        onClick={() => setIsDrawerOpen(true)}
        className="w-full mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-all hover:bg-gray-50 dark:border-white/10 dark:bg-surface-card dark:text-gray-200 dark:hover:bg-white/5"
      >
        <Users className="h-3.5 w-3.5 text-blue-500" />
        <span>{L.viewProfiles}</span>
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
            <div className={`relative flex w-full max-w-5xl flex-col bg-white shadow-2xl transition-all duration-300 dark:bg-[#111622] ${
              ar ? 'mr-auto animate-slide-in-left' : 'ml-auto animate-slide-in-right'
            }`}>
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-blue-500" />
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
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* Main Grid: Profiles List & RadarChart */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
                  
                  {/* Left Column: Cluster Profiles (span 3) */}
                  <div className="lg:col-span-3 flex flex-col gap-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {L.profilesTable}
                    </h3>
                    <div className="flex flex-col gap-3">
                      {clusters.map(c => (
                        <div key={c.cluster_id} className="rounded-lg border border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-white/[0.02] p-4 flex flex-col gap-2 transition-colors hover:bg-gray-100/50 dark:hover:bg-white/[0.04]">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c.color }} />
                              <span className="font-bold text-gray-900 dark:text-white">{c.name}</span>
                              <span className="px-2 py-0.5 rounded-full bg-white dark:bg-black/20 border border-gray-200 dark:border-white/10 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                {c.pct}%
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {c.count.toLocaleString()} {L.customers}
                            </div>
                          </div>

                          <div className="grid grid-cols-4 gap-2 mt-2 pt-2 border-t border-gray-100 dark:border-white/5">
                            <div>
                              <div className="text-[10px] uppercase text-slate-400 mb-0.5">{L.recency}</div>
                              <div className="text-xs font-semibold text-gray-900 dark:text-white">{c.avg_recency_days}</div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase text-slate-400 mb-0.5">{L.frequency}</div>
                              <div className="text-xs font-semibold text-gray-900 dark:text-white">{c.avg_frequency}</div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase text-slate-400 mb-0.5">{L.monetary}</div>
                              <div className="text-xs font-semibold text-gray-900 dark:text-white">{formatMoney(c.avg_monetary)}</div>
                            </div>
                            <div>
                              <div className="text-[10px] uppercase text-emerald-500 mb-0.5">{L.revenue}</div>
                              <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{formatMoney(c.total_revenue)} ({c.rev_pct}%)</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right Column: RadarChart (span 2) */}
                  <div className="lg:col-span-2 flex flex-col gap-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {L.radarChart}
                    </h3>
                    <div className="rounded-lg border border-gray-100 dark:border-white/5 bg-gray-50/50 dark:bg-white/[0.02] p-4 flex flex-col items-center justify-center h-[450px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart cx="50%" cy="50%" outerRadius="65%" data={radarData}>
                          <PolarGrid stroke="currentColor" strokeOpacity={0.1} />
                          <PolarAngleAxis dataKey="feature" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                          <RechartsTooltip 
                            content={({ active, payload }) => {
                              if (!active || !payload?.length) return null;
                              return (
                                <div className="rounded-lg border border-gray-200 bg-white/95 px-3 py-2 text-xs shadow-md backdrop-blur dark:border-white/10 dark:bg-surface-card/95">
                                  <div className="font-bold text-gray-900 dark:text-white mb-1">
                                    {payload[0].payload.feature} (Relative Scale)
                                  </div>
                                  <div className="space-y-1">
                                    {payload.map((item: any) => {
                                      const clus = clusters.find(c => c.name === item.name);
                                      return (
                                        <div key={item.name} className="flex justify-between gap-4">
                                          <span style={{ color: clus?.color }}>{item.name}</span>
                                          <span className="font-semibold text-slate-700 dark:text-slate-200">{Math.round(item.value)}%</span>
                                        </div>
                                      )
                                    })}
                                  </div>
                                </div>
                              );
                            }}
                          />
                          {clusters.map((c) => (
                            <Radar
                              key={c.cluster_id}
                              name={c.name}
                              dataKey={c.name}
                              stroke={c.color}
                              fill={c.color}
                              fillOpacity={0.2}
                              isAnimationActive={false}
                            />
                          ))}
                          <Legend wrapperStyle={{ fontSize: '10px' }} />
                        </RadarChart>
                      </ResponsiveContainer>
                      <div className="mt-4 text-center text-[10px] text-slate-500 dark:text-slate-400 max-w-xs">
                        {ar ? 'يتم عرض القيم بنسبة مئوية من الحد الأقصى لكل خاصية للمقارنة العادلة.' : 'Values are scaled as a percentage of the maximum for each feature to allow fair visual comparison.'}
                      </div>
                    </div>
                  </div>

                </div>

                {/* ── AI Insights ── */}
                <DrawerInsights insights={storeData.insights} data={storeData} />

              </div>
            </div>
          </div>,
          document.body
        )
      }
    </div>
  );
}

export default A19CustomerSegmentation;
