// ─────────────────────────────────────────────────────────────────────────────
// WidgetSkeleton — the Phase 3 placeholder body.
//
// One polished sample mini-chart per chart family, drawn with plain SVG/divs from
// fixed arrays. It takes no props beyond the chart type, makes no network calls,
// and reads no data, so it physically cannot break — which is what lets the whole
// dashboard render end-to-end before any real chart exists. In Phase 4 each real
// widget replaces this body one module at a time (see WidgetRenderer).
// ─────────────────────────────────────────────────────────────────────────────
import type { WidgetChartType } from '@/lib/widgets/catalog';

const PRIMARY = '#137fec';
const PALETTE = ['#137fec', '#8b5cf6', '#10b981', '#f59e0b', '#f43f5e', '#38bdf8'];

const W = 320;
const H = 120;
const PAD = 10;

type Pt = readonly [number, number];

function points(values: number[]): Pt[] {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const innerW = W - PAD * 2;
  const innerH = H - PAD * 2;
  return values.map((v, i) => {
    const x = PAD + (i / (values.length - 1)) * innerW;
    const y = PAD + innerH - ((v - min) / range) * innerH;
    return [x, y] as const;
  });
}

const linePath = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
const areaPath = (pts: Pt[]) => `${linePath(pts)} L${pts[pts.length - 1][0].toFixed(1)} ${H - PAD} L${pts[0][0].toFixed(1)} ${H - PAD} Z`;

/** SVG wrapper with a faint baseline so charts read as "real". */
function Chart({ children, stretch = true }: { children: React.ReactNode; stretch?: boolean }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'}
      className="w-full h-full overflow-visible"
      role="presentation"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function AreaChart({ stacked = false }: { stacked?: boolean }) {
  const top = points([22, 30, 26, 40, 35, 50, 46, 60, 56, 72, 68, 86]);
  const id = stacked ? 'wsk-area2' : 'wsk-area1';
  return (
    <Chart>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.35} />
          <stop offset="100%" stopColor={PRIMARY} stopOpacity={0.02} />
        </linearGradient>
      </defs>
      {stacked && (
        <path
          d={areaPath(points([10, 14, 12, 18, 16, 22, 20, 26, 24, 30, 28, 34]))}
          fill={PALETTE[2]}
          fillOpacity={0.18}
          stroke={PALETTE[2]}
          strokeOpacity={0.5}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      )}
      <path d={areaPath(top)} fill={`url(#${id})`} />
      <path d={linePath(top)} fill="none" stroke={PRIMARY} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
    </Chart>
  );
}

function LineChart() {
  const pts = points([30, 42, 36, 50, 44, 58, 52, 64, 60, 70]);
  const split = Math.ceil(pts.length * 0.6);
  const solid = pts.slice(0, split);
  const dashed = pts.slice(split - 1); // overlap one point so the line is continuous
  return (
    <Chart>
      <path d={linePath(solid)} fill="none" stroke={PRIMARY} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
      <path
        d={linePath(dashed)}
        fill="none"
        stroke={PALETTE[1]}
        strokeWidth={2.5}
        strokeDasharray="4 4"
        vectorEffect="non-scaling-stroke"
      />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2.4} fill={i < split ? PRIMARY : PALETTE[1]} />
      ))}
    </Chart>
  );
}

function Bars() {
  const vals = [40, 66, 50, 82, 58, 92, 72];
  const max = Math.max(...vals);
  const slot = (W - PAD * 2) / vals.length;
  const bw = slot * 0.55;
  return (
    <Chart>
      {vals.map((v, i) => {
        const h = ((v / max) * (H - PAD * 2));
        const x = PAD + i * slot + (slot - bw) / 2;
        const y = H - PAD - h;
        return <rect key={i} x={x} y={y} width={bw} height={h} rx={3} fill={PRIMARY} fillOpacity={i === 5 ? 1 : 0.55} />;
      })}
    </Chart>
  );
}

function Pareto() {
  const vals = [92, 70, 52, 38, 26, 16, 9];
  const max = Math.max(...vals);
  const slot = (W - PAD * 2) / vals.length;
  const bw = slot * 0.55;
  // Cumulative curve rising to the top-right.
  let cum = 0;
  const total = vals.reduce((a, b) => a + b, 0);
  const cumPts = vals.map((v, i) => {
    cum += v;
    const x = PAD + i * slot + slot / 2;
    const y = PAD + (1 - cum / total) * (H - PAD * 2);
    return [x, y] as const;
  });
  return (
    <Chart>
      {vals.map((v, i) => {
        const h = (v / max) * (H - PAD * 2);
        const x = PAD + i * slot + (slot - bw) / 2;
        return <rect key={i} x={x} y={H - PAD - h} width={bw} height={h} rx={3} fill={PRIMARY} fillOpacity={0.5} />;
      })}
      <path d={linePath(cumPts)} fill="none" stroke={PALETTE[3]} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
      {cumPts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.4} fill={PALETTE[3]} />)}
    </Chart>
  );
}

function HBars() {
  const vals = [0.95, 0.74, 0.58, 0.4, 0.25];
  const rowH = H / vals.length;
  const bh = rowH * 0.5;
  return (
    <Chart>
      {vals.map((v, i) => {
        const y = i * rowH + (rowH - bh) / 2;
        return (
          <g key={i}>
            <rect x={PAD} y={y} width={W - PAD * 2} height={bh} rx={3} fill={PRIMARY} fillOpacity={0.08} />
            <rect x={PAD} y={y} width={(W - PAD * 2) * v} height={bh} rx={3} fill={PRIMARY} fillOpacity={i === 0 ? 1 : 0.55} />
          </g>
        );
      })}
    </Chart>
  );
}

function Donut({ pie = false }: { pie?: boolean }) {
  const segs = [38, 27, 20, 15];
  const total = segs.reduce((a, b) => a + b, 0);
  const r = 42;
  const cx = W / 2;
  const cy = H / 2;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  return (
    <Chart stretch={false}>
      <g transform={`rotate(-90 ${cx} ${cy})`}>
        {segs.map((s, i) => {
          const len = (s / total) * circ;
          const el = (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={PALETTE[i % PALETTE.length]}
              strokeWidth={pie ? r : 16}
              strokeDasharray={`${len} ${circ - len}`}
              strokeDashoffset={-offset}
            />
          );
          offset += len;
          return el;
        })}
      </g>
    </Chart>
  );
}

function Scatter() {
  const dots: Pt[] = [
    [40, 86], [70, 70], [95, 78], [120, 54], [140, 62],
    [165, 44], [190, 52], [215, 33], [240, 40], [270, 24], [292, 30],
    [60, 60], [150, 90], [205, 70], [255, 58],
  ];
  return (
    <Chart stretch={false}>
      {dots.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={4} fill={PALETTE[i % PALETTE.length]} fillOpacity={0.65} />
      ))}
    </Chart>
  );
}

function Heatmap() {
  const cols = 8;
  const rows = 4;
  return (
    <div className="grid h-full w-full gap-1" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {Array.from({ length: cols * rows }).map((_, i) => {
        // Deterministic pseudo-intensity — brighter toward the top-left.
        const r = Math.floor(i / cols);
        const c = i % cols;
        const intensity = Math.max(0.06, 1 - (r * 0.18 + c * 0.07) + ((i * 37) % 11) / 40);
        return <div key={i} className="rounded-sm" style={{ backgroundColor: PRIMARY, opacity: Math.min(0.9, intensity) }} />;
      })}
    </div>
  );
}

function TableRows({ ranked = false }: { ranked?: boolean }) {
  const rows = [0.95, 0.78, 0.62, 0.48, 0.34];
  return (
    <div className="flex h-full w-full flex-col justify-center gap-2.5">
      {rows.map((v, i) => (
        <div key={i} className="flex items-center gap-3">
          {ranked && (
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
              {i + 1}
            </span>
          )}
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-primary/10">
            <div className="h-full rounded-full" style={{ width: `${v * 100}%`, backgroundColor: PRIMARY, opacity: i === 0 ? 1 : 0.55 }} />
          </div>
          <div className="h-2.5 w-10 rounded-full bg-slate-200 dark:bg-white/10" />
        </div>
      ))}
    </div>
  );
}

export function WidgetSkeleton({ chart }: { chart: WidgetChartType }) {
  switch (chart) {
    case 'area':         return <AreaChart />;
    case 'stacked-area': return <AreaChart stacked />;
    case 'line':         return <LineChart />;
    case 'bar':          return <Bars />;
    case 'pareto':       return <Pareto />;
    case 'hbar':         return <HBars />;
    case 'donut':        return <Donut />;
    case 'pie':          return <Donut pie />;
    case 'scatter':      return <Scatter />;
    case 'heatmap':      return <Heatmap />;
    case 'table':        return <TableRows />;
    case 'leaderboard':  return <TableRows ranked />;
    default:             return <Bars />;
  }
}

export default WidgetSkeleton;
