import { useEffect, useRef, useState } from 'react';

export interface Series {
  name: string;
  color: string;
  pts: [number, number][];
  axis?: 'l' | 'r';
  dash?: boolean;
}

interface Props {
  series: Series[];
  xLabel: string;
  yLabel: string;
  rLabel?: string;
  height?: number;
  xFmt?: (x: number) => string;
  marks?: { x: number; label: string }[];
  zero?: boolean; // start the left axis at zero
}

const nice = (lo: number, hi: number, n = 5) => {
  const span = hi - lo || 1;
  const step0 = span / n;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((s) => span / s <= n) ?? 10 * mag;
  const a = Math.floor(lo / step) * step;
  const b = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = a; v <= b + step / 2; v += step) ticks.push(+v.toFixed(10));
  return { a, b, ticks };
};
const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : +v.toFixed(2) + '');

/** Small dependency-free SVG line chart; each series is labelled at its end instead of a legend. */
export function LineChart({ series, xLabel, yLabel, rLabel, height = 240, xFmt = fmt, marks = [], zero = true }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const all = series.flatMap((s) => s.pts);
  if (!all.length) return <div ref={ref} className="chart empty">No data for this setup.</div>;
  const side = (ax: 'l' | 'r') => series.filter((s) => (s.axis ?? 'l') === ax).flatMap((s) => s.pts.map((p) => p[1]));
  const X = nice(Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])), Math.max(3, Math.floor(w / 110)));
  const yl = side('l'), yr = side('r');
  const L = nice(zero ? Math.min(0, ...yl) : Math.min(...yl), Math.max(...yl), 4);
  const R = yr.length ? nice(Math.min(...yr) > 0 && Math.min(...yr) > Math.max(...yr) * 0.5 ? Math.min(...yr) * 0.95 : Math.min(0, ...yr), Math.max(...yr), 4) : null;
  const pad = { l: 46, r: R ? 40 : 14, t: R ? 22 : 14, b: 38 };
  const labelRoom = 96;
  const iw = Math.max(80, w - pad.l - pad.r - labelRoom);
  const ih = height - pad.t - pad.b;
  const sx = (x: number) => pad.l + ((x - X.a) / (X.b - X.a || 1)) * iw;
  const syL = (y: number) => pad.t + ih - ((y - L.a) / (L.b - L.a || 1)) * ih;
  const syR = (y: number) => (R ? pad.t + ih - ((y - R.a) / (R.b - R.a || 1)) * ih : 0);
  // Keep end labels apart.
  const ends = series
    .filter((s) => s.pts.length)
    .map((s) => { const p = s.pts[s.pts.length - 1]; return { s, x: sx(p[0]), y: (s.axis === 'r' ? syR : syL)(p[1]) }; })
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;
  return (
    <div ref={ref} className="chart">
      <svg width={w} height={height} role="img" aria-label={`${yLabel} against ${xLabel}`}>
        {L.ticks.map((t) => (
          <g key={'l' + t}>
            <line x1={pad.l} x2={pad.l + iw} y1={syL(t)} y2={syL(t)} className="grid" />
            <text x={pad.l - 6} y={syL(t) + 4} textAnchor="end" className="tick">{fmt(t)}</text>
          </g>
        ))}
        {R?.ticks.map((t) => (
          <text key={'r' + t} x={w - 4} y={syR(t) + 4} textAnchor="end" className="tick">{fmt(t)}</text>
        ))}
        {X.ticks.map((t) => (
          <text key={'x' + t} x={sx(t)} y={pad.t + ih + 16} textAnchor="middle" className="tick">{xFmt(t)}</text>
        ))}
        {marks.map((m) => (
          <g key={m.label}>
            <line x1={sx(m.x)} x2={sx(m.x)} y1={pad.t} y2={pad.t + ih} className="mark" />
            <text x={sx(m.x) + 4} y={pad.t + 10} className="tick">{m.label}</text>
          </g>
        ))}
        {series.map((s) => (
          <polyline
            key={s.name}
            fill="none"
            stroke={s.color}
            strokeWidth={2.2}
            strokeDasharray={s.dash ? '5 4' : undefined}
            points={s.pts.map(([x, y]) => `${sx(x)},${(s.axis === 'r' ? syR : syL)(y)}`).join(' ')}
          />
        ))}
        {ends.map((e) => (
          <text key={e.s.name} x={e.x + 6} y={e.y + 4} fill={e.s.color} className="end">{e.s.name}</text>
        ))}
        <text x={pad.l + iw / 2} y={height - 4} textAnchor="middle" className="axis">{xLabel}</text>
        <text x={12} y={pad.t + ih / 2} transform={`rotate(-90 12 ${pad.t + ih / 2})`} textAnchor="middle" className="axis">{yLabel}</text>
        {R && rLabel && <text x={w - 4} y={10} textAnchor="end" className="axis">{rLabel}</text>}
        <text x={pad.l} y={10} className="axis">{R ? `left: ${yLabel}` : ''}</text>
      </svg>
    </div>
  );
}
