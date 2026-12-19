import type { Analysis } from '../engine/physics';
import { LAYOUTS, packOf, type Build } from '../state';

/** Top view drawn from the build: arm count, prop size, battery, and motor temperature in hover. */
export function DroneView({ b, a }: { b: Build; a: Analysis | null }) {
  const L = LAYOUTS[b.layout];
  const size = 400, c = size / 2;
  const arms = L.arms;
  const propR = 70 * Math.min(1, 6 / arms + 0.15);
  const armLen = Math.max((propR / Math.sin(Math.PI / arms)) * 1.06, 96);
  const scale = Math.min(1, (c - 10) / (armLen + propR));
  const R = armLen * scale, pr = propR * scale;
  const tw = a?.hoverTw ?? b.tamb;
  const hot = Math.max(0, Math.min(1, (tw - 35) / 65));
  const pack = packOf(b);
  const off = arms === 4 ? Math.PI / 4 : -Math.PI / 2;
  const angles = Array.from({ length: arms }, (_, i) => (Math.PI * 2 * i) / arms + off);
  const blades = Math.max(2, Math.min(4, b.prop.b));
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="drone" role="img" aria-label={`${L.name} seen from above, ${b.prop.d} inch props, motors ${Math.round(tw)} °C in hover`}>
      <defs>
        <linearGradient id="arm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--carbon-hi)" />
          <stop offset="100%" stopColor="var(--carbon)" />
        </linearGradient>
        <linearGradient id="alu" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--alu-hi)" />
          <stop offset="100%" stopColor="var(--alu-lo)" />
        </linearGradient>
      </defs>
      <g transform="translate(9 12)" className="shade">
        {angles.map((t, i) => <line key={i} x1={c} y1={c} x2={c + R * Math.cos(t)} y2={c + R * Math.sin(t)} strokeWidth={14} strokeLinecap="round" />)}
        <rect x={c - 54} y={c - 42} width={108} height={84} rx={16} />
      </g>
      {angles.map((t, i) => {
        const x = c + R * Math.cos(t), y = c + R * Math.sin(t);
        const spin = (i * 37 + t * 57) % 180;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={pr} className="disc" />
            {L.coax && <circle cx={x} cy={y} r={pr * 0.9} className="disc coax" />}
            <line x1={c} y1={c} x2={x} y2={y} stroke="url(#arm)" strokeWidth={14} strokeLinecap="round" />
            <g transform={`rotate(${spin} ${x} ${y})`}>
              {Array.from({ length: blades }, (_, k) => {
                const a2 = (k * 360) / blades;
                return (
                  <g key={k} transform={`rotate(${a2} ${x} ${y})`}>
                    <path d={`M ${x} ${y - 3} L ${x + pr * 0.96} ${y - 1.6} Q ${x + pr} ${y} ${x + pr * 0.96} ${y + 1.6} L ${x} ${y + 3} Z`} className="blade" />
                    <rect x={x + pr * 0.8} y={y - 2.4} width={pr * 0.16} height={4.8} rx={1.5} className="tip" />
                  </g>
                );
              })}
            </g>
            <circle cx={x} cy={y} r={Math.max(9, 5 + b.motor.m / 13) * scale} fill="url(#alu)" className="bell" />
            <circle cx={x} cy={y} r={Math.max(9, 5 + b.motor.m / 13) * scale * 0.55} className="cap" style={{ fillOpacity: 0.25 + hot * 0.75 }} />
          </g>
        );
      })}
      <rect x={c - 54} y={c - 42} width={108} height={84} rx={16} className="plate" />
      <rect x={c - 42} y={c - 28} width={84} height={56} rx={7} className="pack" />
      <text x={c} y={c - 3} textAnchor="middle" className="pk1">{pack.s}S{pack.p > 1 ? `${pack.p}P` : ''}</text>
      <text x={c} y={c + 16} textAnchor="middle" className="pk2">{(pack.mah / 1000).toFixed(1)} Ah</text>
    </svg>
  );
}
