'use client';

import { useEffect, useMemo, useState, useRef } from 'react';
import { Loader2, AlertCircle, Award, ShieldCheck, AlertOctagon, Sparkles, Target, Maximize, Plus, Minus, Download } from 'lucide-react';
import { analyticsApi } from '@/lib/api';
import { useUiStore } from '@/stores/uiStore';
import { t } from '@/lib/i18n';
import { formatMoney } from '@/lib/currency';

interface SegmentRow {
  segment: string;
  count: number;
  pct: number;
  revenue: number;
  rev_pct: number;
  avg_monetary: number;
}

interface TopCustomer {
  customer_id: string;
  recency_days: number;
  frequency: number;
  monetary: number;
  R: number;
  F: number;
  M: number;
  segment: string;
}

interface RfmResult {
  summary: {
    n_customers: number;
    snapshot_date: string | null;
    total_revenue: number;
    avg_recency: number;
    avg_frequency: number;
    avg_monetary: number;
  };
  segments: SegmentRow[];
  top_customers: TopCustomer[];
}

// Visual Config Map
const SEGMENT_STYLES: Record<string, { color: string; bgClass: string; icon: React.ElementType; family: 'champion' | 'loyal' | 'risk' | 'new' }> = {
  Champions:           { color: '#f59e0b', bgClass: 'bubble-champion', icon: Award,       family: 'champion' },
  'Loyal Customers':   { color: '#137fec', bgClass: 'bubble-loyal',    icon: ShieldCheck, family: 'loyal'    },
  'Potential Loyalists': { color: '#0ea5e9', bgClass: 'bubble-loyal',    icon: ShieldCheck, family: 'loyal'    },
  'New Customers':     { color: '#10b981', bgClass: 'bubble-new',      icon: Sparkles,    family: 'new'      },
  Promising:           { color: '#22c55e', bgClass: 'bubble-new',      icon: Sparkles,    family: 'new'      },
  'Need Attention':    { color: '#a78bfa', bgClass: 'bubble-loyal',    icon: ShieldCheck, family: 'loyal'    },
  'About to Sleep':    { color: '#fb923c', bgClass: 'bubble-risk',     icon: AlertOctagon,family: 'risk'     },
  'At Risk':           { color: '#ef4444', bgClass: 'bubble-risk',     icon: AlertOctagon,family: 'risk'     },
  'Cannot Lose Them':  { color: '#dc2626', bgClass: 'bubble-risk',     icon: AlertOctagon,family: 'risk'     },
  Hibernating:         { color: '#94a3b8', bgClass: 'bubble-risk',     icon: AlertOctagon,family: 'risk'     },
  Lost:                { color: '#64748b', bgClass: 'bubble-risk',     icon: AlertOctagon,family: 'risk'     },
  Other:               { color: '#cbd5e1', bgClass: 'bubble-other',    icon: Sparkles,    family: 'new'      },
};

// Deterministic random generator for bubble placements so they don't jump around on re-renders
function mulberry32(a: number) {
  return function() {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
}

const CLUSTER_POSITIONS = [
  { top: '15%', left: '20%', size: 300, anim: 'animate-float-medium' },
  { top: '30%', left: '60%', size: 350, anim: 'animate-float-slow' },
  { bottom: '15%', right: '25%', size: 280, anim: 'animate-float-fast' },
  { bottom: '25%', left: '15%', size: 320, anim: 'animate-float-medium' },
  { top: '50%', left: '35%', size: 250, anim: 'animate-float-slow' },
  { top: '10%', right: '35%', size: 260, anim: 'animate-float-fast' },
  { bottom: '10%', right: '55%', size: 240, anim: 'animate-float-medium' },
  { top: '40%', right: '10%', size: 240, anim: 'animate-float-slow' },
  { top: '65%', left: '75%', size: 280, anim: 'animate-float-fast' },
  { bottom: '40%', left: '50%', size: 200, anim: 'animate-float-medium' },
];

export default function SegmentationPage() {
  const language = useUiStore((s) => s.language);
  const [data, setData] = useState<RfmResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSegment, setActiveSegment] = useState<string | null>(null);
  
  // Pan and Zoom state
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });

  useEffect(() => {
    setLoading(true);
    analyticsApi
      .get('rfm')
      .then((res) => {
        setData(res.data?.result_json as RfmResult);
        setError(null);
      })
      .catch((e) => {
        setError(e?.response?.data?.detail || t('seg_noData', language));
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragStart.current = { x: e.clientX - position.x, y: e.clientY - position.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.current.x,
      y: e.clientY - dragStart.current.y
    });
  };

  const handleMouseUp = () => setIsDragging(false);

  const handleExport = () => {
    if (!data) return;
    
    // Create CSV header
    let csv = 'Customer ID,Segment,Frequency,Recency (Days),Monetary Value,R_Score,F_Score,M_Score\n';
    
    // Add rows
    data.top_customers.forEach(c => {
      csv += `"${c.customer_id}","${c.segment}",${c.frequency},${c.recency_days},${c.monetary},${c.R},${c.F},${c.M}\n`;
    });
    
    // Create blob and download link
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `InsightX_Customer_Segments.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Group top_customers by segment and limit to top 40 per segment for DOM performance
  const clusteredData = useMemo(() => {
    if (!data) return [];
    
    const bySeg = data.top_customers.reduce<Record<string, TopCustomer[]>>((acc, c) => {
      acc[c.segment] ||= [];
      acc[c.segment].push(c);
      return acc;
    }, {});

    // Sort segments by revenue to place biggest clusters first
    const sortedSegments = Object.entries(bySeg).sort((a, b) => {
      const revA = a[1].reduce((sum, c) => sum + c.monetary, 0);
      const revB = b[1].reduce((sum, c) => sum + c.monetary, 0);
      return revB - revA;
    });

    return sortedSegments.map(([segment, points], idx) => {
      const pos = CLUSTER_POSITIONS[idx % CLUSTER_POSITIONS.length];
      const style = SEGMENT_STYLES[segment] || SEGMENT_STYLES.Other;
      
      // Seed random generator per cluster for stable layouts
      const rand = mulberry32(idx * 1337);
      
      // Limit to 40 max points per cluster so we don't blow up the DOM
      const renderPoints = points.slice(0, 40);
      
      // Calculate max monetary to normalize bubble sizes
      const maxMon = Math.max(...renderPoints.map(p => p.monetary), 1);
      
      const bubbles = renderPoints.map((p) => {
        // Size between 20px and 80px based on monetary
        const size = Math.max(20, (p.monetary / maxMon) * 80);
        // Randomly place inside the cluster size container
        const left = rand() * (pos.size - size);
        const top = rand() * (pos.size - size);
        // Random opacity between 0.6 and 1.0
        const opacity = 0.6 + (rand() * 0.4);
        
        return { ...p, size, left, top, opacity };
      });

      return {
        segment,
        points: bubbles,
        style,
        layout: pos
      };
    });
  }, [data]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-gray-50 dark:bg-[#0f1115]">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 bg-gray-50 dark:bg-[#0f1115]">
        <div className="max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-3" />
          <p className="text-slate-600 dark:text-slate-300">{error || 'No data'}</p>
        </div>
      </div>
    );
  }

  const activeAvgEng = "84%"; // Placeholder for visual consistency with user's HTML

  return (
    <div className="flex flex-col lg:flex-row flex-1 overflow-y-auto lg:overflow-hidden relative h-full bg-slate-50 dark:bg-[#0f1115]">
      <main className="flex-1 flex flex-col min-w-0 relative min-h-[60vh] lg:min-h-0">
        <div 
          className={`absolute inset-0 w-full h-full overflow-hidden bg-[#f0f4f8] dark:bg-[#0f1115] bubble-container group ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
        >
          {/* Background Grid */}
          <div className="absolute inset-0 bg-grid-pattern opacity-60 pointer-events-none mix-blend-multiply dark:mix-blend-screen transition-transform duration-75"
               style={{ transform: `translate(${position.x * 0.1}px, ${position.y * 0.1}px) scale(${scale})` }}></div>
          
          {/* Floating Canvas */}
          <div 
            className="absolute inset-0 origin-center transition-transform duration-75 ease-out"
            style={{ transform: `translate(${position.x}px, ${position.y}px) scale(${scale})` }}
          >
            {clusteredData.map((cluster) => {
              const isFaded = activeSegment && activeSegment !== cluster.segment;
              
              return (
                <div 
                  key={cluster.segment}
                  className={`absolute ${cluster.layout.anim} cluster-group pointer-events-auto transition-opacity duration-500`}
                  style={{
                    width: cluster.layout.size,
                    height: cluster.layout.size,
                    top: cluster.layout.top,
                    left: cluster.layout.left,
                    bottom: cluster.layout.bottom,
                    right: cluster.layout.right,
                    opacity: isFaded ? 0.05 : 1,
                  }}
                  onClick={(e) => { e.stopPropagation(); setActiveSegment(activeSegment === cluster.segment ? null : cluster.segment); }}
                >
                  {/* Fake SVG connection lines for aesthetics */}
                  <svg className="connection-lines" style={{ color: cluster.style.color }}>
                    <path d={`M ${cluster.layout.size/2} ${cluster.layout.size/2} L ${cluster.layout.size*0.2} ${cluster.layout.size*0.2}`} />
                    <path d={`M ${cluster.layout.size/2} ${cluster.layout.size/2} L ${cluster.layout.size*0.8} ${cluster.layout.size*0.3}`} />
                    <path d={`M ${cluster.layout.size/2} ${cluster.layout.size/2} L ${cluster.layout.size*0.4} ${cluster.layout.size*0.8}`} />
                    <path d={`M ${cluster.layout.size/2} ${cluster.layout.size/2} L ${cluster.layout.size*0.9} ${cluster.layout.size*0.7}`} />
                  </svg>
                  
                  {/* Floating Label */}
                  <div 
                    className="absolute -top-10 left-1/2 -translate-x-1/2 text-slate-800 dark:text-slate-100 font-bold text-sm tracking-wide bg-white/90 dark:bg-slate-800/90 px-3 py-1.5 rounded-lg label-badge border shadow-sm backdrop-blur-md flex items-center gap-2 z-20 cursor-pointer"
                    style={{ borderColor: `${cluster.style.color}66` }}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: cluster.style.color }}></span>
                    {t(`seg_name_${cluster.segment.replace(/ /g, '')}` as any, language as 'en')}
                  </div>

                  {/* Dynamic Bubbles */}
                  {cluster.points.map((p, i) => (
                    <div 
                      key={p.customer_id}
                      className={`bubble ${cluster.style.bgClass}`}
                      style={{
                        width: p.size,
                        height: p.size,
                        top: p.top,
                        left: p.left,
                        opacity: p.opacity,
                        animationDelay: `${i * 0.1}s`
                      }}
                      title={`Customer: ${p.customer_id}\nSpend: ${formatMoney(p.monetary, false)}\nFreq: ${p.frequency}\nRecency: ${p.recency_days}d`}
                    ></div>
                  ))}
                </div>
              );
            })}
          </div>

          {/* Floating Controls Overlay */}
          <div className="absolute top-6 left-6 glass-panel rounded-xl p-5 z-30 ring-1 ring-black/5 dark:ring-white/10 shadow-xl pointer-events-auto">
            <h4 className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider mb-4">{t('seg_legend', language as 'en')}</h4>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="relative flex items-center justify-center">
                  <div className="w-3 h-3 rounded-full bg-amber-500 absolute animate-pulse"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-500 relative z-10 border border-white dark:border-slate-800"></div>
                </div>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{t('seg_legend_champ', language as 'en')}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-blue-500 border border-white dark:border-slate-800 shadow-sm"></div>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{t('seg_legend_loyal', language as 'en')}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 rounded-full bg-red-500 border border-white dark:border-slate-800 shadow-sm"></div>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{t('seg_legend_risk', language as 'en')}</span>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-200/50 dark:border-slate-700/50 flex items-center justify-between">
              <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">{t('seg_legend_bubble', language as 'en')}</span>
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">{t('seg_legend_revenue', language as 'en')}</span>
            </div>
          </div>

          {/* Zoom Controls */}
          <div className="absolute bottom-6 left-6 glass-panel rounded-xl flex flex-col p-1.5 z-30 ring-1 ring-black/5 dark:ring-white/10 shadow-lg pointer-events-auto">
            <button 
              onClick={() => setScale(s => Math.min(s + 0.2, 3))}
              className="p-2.5 text-slate-500 hover:text-primary hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-all active:scale-95" title="Zoom In">
              <Plus size={22} />
            </button>
            <button 
              onClick={() => setScale(s => Math.max(s - 0.2, 0.5))}
              className="p-2.5 text-slate-500 hover:text-primary hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-all active:scale-95" title="Zoom Out">
              <Minus size={22} />
            </button>
            <div className="h-px w-full bg-slate-200 dark:bg-slate-700 my-1"></div>
            <button 
              onClick={() => { setScale(1); setPosition({x: 0, y: 0}); setActiveSegment(null); }}
              className="p-2.5 text-slate-500 hover:text-primary hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-all active:scale-95" title="Reset View">
              <Maximize size={22} />
            </button>
          </div>
        </div>
      </main>

          {/* Right Sidebar */}
      <aside className="w-full lg:w-[380px] bg-white dark:bg-[#1a1d21] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-[#282e39] flex flex-col shrink-0 shadow-xl relative transition-all">
        <div className="p-6 border-b border-slate-100 dark:border-[#282e39] bg-white dark:bg-[#1a1d21]">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-slate-900 dark:text-white text-lg font-bold flex items-center gap-2">
              <Target className="w-5 h-5 text-slate-400 dark:text-slate-500" />
              {t('seg_sidebarTitle', language as 'en')}
            </h2>
            <button 
              onClick={handleExport}
              className="p-1.5 text-slate-500 hover:text-primary hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-all active:scale-95" 
              title={t('seg_export_csv', language as 'en')}
            >
              <Download size={20} />
            </button>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-5">
            {t('seg_sidebarSubtitle', language as 'en').replace('customers analyzed', '')} {data.summary.n_customers.toLocaleString()} {t('seg_sidebarSubtitle', language as 'en').includes('عميل') ? 'عميل نشط' : 'Active Users'}
          </p>
          <div className="flex items-center justify-between bg-slate-50 dark:bg-[#22262d] rounded-xl p-4 border border-slate-200 dark:border-[#282e39] shadow-sm">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1 flex items-center gap-1">
                {t('kpi_totalRevenue', language as 'en')}
              </span>
              <span className="text-slate-900 dark:text-white font-display text-2xl font-bold tracking-tight">
                {formatMoney(data.summary.total_revenue, true)}
              </span>
            </div>
            <div className="h-10 w-px bg-slate-200 dark:bg-slate-700 mx-2"></div>
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-1">{t('seg_metrics_engagement', language as 'en')}</span>
              <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-1.5 py-0.5 rounded border border-emerald-100 dark:border-emerald-800/50">
                <span className="font-display text-lg font-bold">{activeAvgEng}</span>
              </div>
            </div>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50/50 dark:bg-[#0f1115]">
          {data.segments.map((s) => {
            const style = SEGMENT_STYLES[s.segment] || SEGMENT_STYLES.Other;
            const Icon = style.icon;
            const isActive = activeSegment === s.segment;
            const isFaded = activeSegment && !isActive;

            return (
              <div
                key={s.segment}
                onClick={() => setActiveSegment(isActive ? null : s.segment)}
                className={`group bg-white dark:bg-[#1a1d21] border ${isActive ? `border-[${style.color}] ring-1 ring-[${style.color}]` : 'border-slate-200 dark:border-[#282e39]'} hover:border-[${style.color}] rounded-xl p-5 cursor-pointer relative overflow-hidden shadow-sm transition-all duration-300 ${isFaded ? 'opacity-40 grayscale-[50%]' : ''}`}
                style={isActive ? { borderColor: style.color } : {}}
              >
                {/* Accent Line */}
                <div 
                  className={`absolute top-0 left-0 w-1 h-full transition-all duration-300 group-hover:w-1.5 ${isActive ? 'w-1.5' : ''}`}
                  style={{ backgroundColor: style.color }}
                ></div>
                
                {/* Background watermark icon */}
                <div className="absolute top-0 right-0 p-4 opacity-0 group-hover:opacity-10 transition-opacity">
                  <Icon className="w-16 h-16 transform -rotate-12" style={{ color: style.color }} />
                </div>
                
                <div className="flex justify-between items-start mb-4 pl-2 relative z-10">
                  <div className="flex items-center gap-2.5">
                    <div className="p-1.5 rounded-lg" style={{ backgroundColor: `${style.color}15`, color: style.color }}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-slate-900 dark:text-white font-bold text-base">{t(`seg_name_${s.segment.replace(/ /g, '')}` as any, language as 'en')}</h3>
                  </div>
                  <span 
                    className="text-[11px] px-2.5 py-1 rounded-full font-semibold border"
                    style={{ backgroundColor: `${style.color}10`, color: style.color, borderColor: `${style.color}30` }}
                  >
                    {s.pct.toFixed(1)}%
                  </span>
                </div>
                
                <div className="pl-2 space-y-4 relative z-10">
                  <div className="flex justify-between items-end">
                    <div>
                      <span className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight block">
                        {s.count.toLocaleString()}
                      </span>
                      <span className="text-xs font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wide">{t('seg_metrics_customers_label', language as 'en')}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-base font-bold text-slate-900 dark:text-white font-mono block">
                        {formatMoney(s.avg_monetary, true)}
                      </span>
                      <span className="text-xs text-slate-400 dark:text-slate-500">{t('seg_metrics_ltv_label', language as 'en')}</span>
                    </div>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden shadow-inner">
                    <div 
                      className="h-full rounded-full transition-all duration-1000 ease-out" 
                      style={{ width: `${Math.min(100, s.rev_pct)}%`, backgroundColor: style.color }}
                    ></div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
