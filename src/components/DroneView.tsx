import type { Analysis } from '../engine/physics';
import { LAYOUTS, packOf, type Build } from '../state';

/** Top view of the aircraft drawn from the setup: arm count, prop size, battery, and motor temperature. */
export function DroneView({ b, a }: { b: Build; a: Analysis | null }) {
  const L = LAYOUTS[b.layout];
  const size = 420, c = size / 2;
  const arms = L.arms;
  // Prop discs must not overlap: arm length from prop diameter and arm count.
  const propR = 64 * Math.min(1, 6 / arms + 0.15);
  const armLen = Math.max(propR / Math.sin(Math.PI / arms) * 1.08, 92);
  const scale = Math.min(1, (c - 18) / (armLen + propR));
  const R = armLen * scale, pr = propR * scale;
  const tw = a?.hoverTw ?? b.tamb;
  const hot = Math.max(0, Math.min(1, (tw - 30) / 70));
  const motorFill = `color-mix(in oklab, var(--motor) ${100 - hot * 100}%, var(--hot) ${hot * 100}%)`;
  const pack = packOf(b);
  const angles = Array.from({ length: arms }, (_, i) => (Math.PI * 2 * i) / arms + Math.PI / arms + (arms === 4 ? 0 : -Math.PI / arms));
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="drone" role="img" aria-label={`${L.name} top view`}>
      <defs>
        <radialGradient id="disc" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.02" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.16" />
        </radialGradient>
        <linearGradient id="cf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--frame1)" />
          <stop offset="100%" stopColor="var(--frame2)" />
        </linearGradient>
      </defs>
      <ellipse cx={c + 10} cy={c + 16} rx={R * 0.62} ry={R * 0.5} className="shadow" />
      {angles.map((t, i) => {
        const x = c + R * Math.cos(t), y = c + R * Math.sin(t);
        return (
          <g key={i}>
            <line x1={c} y1={c} x2={x} y2={y} stroke="url(#cf)" strokeWidth={Math.max(9, 16 - arms)} strokeLinecap="round" />
            <circle cx={x} cy={y} r={pr} fill="url(#disc)" className="disc" />
            {L.coax && <circle cx={x} cy={y} r={pr * 0.86} className="disc2" />}
            <line x1={x - pr * 0.92 * Math.cos(t + i)} y1={y - pr * 0.92 * Math.sin(t + i)} x2={x + pr * 0.92 * Math.cos(t + i)} y2={y + pr * 0.92 * Math.sin(t + i)} className="blade" />
            <circle cx={x} cy={y} r={Math.max(7, 4 + b.motor.m / 14) * scale} fill={motorFill} className="motor" />
          </g>
        );
      })}
      <rect x={c - 52} y={c - 40} width={104} height={80} rx={14} className="hub" />
      <rect x={c - 40} y={c - 26} width={80} height={52} rx={6} className="pack" />
      <text x={c} y={c - 4} textAnchor="middle" className="packlabel">{pack.s}S{pack.p > 1 ? `${pack.p}P` : ''}</text>
      <text x={c} y={c + 14} textAnchor="middle" className="packsub">{(pack.mah / 1000).toFixed(1)} Ah</text>
      <text x={c} y={size - 8} textAnchor="middle" className="cap">
        {b.prop.d}″ props · {a ? `${(a.mass.g / 1000).toFixed(2)} kg` : ''} · motors {Math.round(tw)} °C in hover
      </text>
    </svg>
  );
}
