// Drone sizing physics. Pure functions: no DOM, no React. SI units inside (N, W, A, V, m, s).
import type { BatteryState, Chem, Config, Esc, Motor, OperatingPoint, Prop, ProfileId } from './types';

export const G = 9.80665;
export const IN = 0.0254;
const TAU = 2 * Math.PI;

/**
 * Global loss calibration, fitted to T-Motor MN5008 bench rows that include measured shaft torque
 * (see scripts/calibrate.ts). The bench tests check how well the model reproduces current at a given thrust
 * across 21 published motor/prop tables.
 *  kR   multiplier on the datasheet phase resistance (AC copper, commutation and wiring losses)
 *  ie   exponent of no-load current vs speed (iron + bearing losses)
 *  dmax effective maximum ESC duty at 100% throttle
 *  kd   extra drive loss at part throttle (PWM ripple current)
 */
export const CAL = { kR: 1.4, ie: 0, dmax: 0.9, kd: 0.1 };

export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/**
 * Root of a monotonic function on [lo, hi] by the Illinois (modified regula falsi) method.
 * fLo and fHi must have opposite signs. Converges in ~10 evaluations for smooth functions.
 */
export function illinois(f: (x: number) => number, lo: number, hi: number, fLo: number, fHi: number, tol: number, maxIt = 40) {
  let side = 0;
  for (let i = 0; i < maxIt; i++) {
    const x = (lo * fHi - hi * fLo) / (fHi - fLo);
    const fx = f(x);
    if (Math.abs(hi - lo) < tol || fx === 0) return x;
    if (fx * fHi > 0) {
      hi = x; fHi = fx;
      if (side === -1) fLo /= 2;
      side = -1;
    } else {
      lo = x; fLo = fx;
      if (side === 1) fHi /= 2;
      side = 1;
    }
  }
  return (lo * fHi - hi * fLo) / (fHi - fLo);
}

function lerpTable(t: number[][], x: number): number {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    if (x <= t[i][0]) {
      const [x0, y0] = t[i - 1];
      const [x1, y1] = t[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return t[t.length - 1][1];
}

/** Air density from ISA pressure at altitude and the actual air temperature. */
export function airDensity(altM: number, tC: number): number {
  const p = 101325 * Math.pow(1 - 2.25577e-5 * altM, 5.25588);
  return p / (287.05 * (tC + 273.15));
}

/** Open-circuit voltage per cell vs state of charge. */
const OCV: Record<Chem, number[][]> = {
  lipo: [[0, 3.27], [0.05, 3.5], [0.1, 3.67], [0.2, 3.73], [0.3, 3.77], [0.4, 3.8], [0.5, 3.84], [0.6, 3.88], [0.7, 3.94], [0.8, 4.01], [0.9, 4.09], [1, 4.2]],
  lihv: [[0, 3.3], [0.05, 3.55], [0.1, 3.72], [0.2, 3.79], [0.3, 3.84], [0.4, 3.88], [0.5, 3.93], [0.6, 3.99], [0.7, 4.06], [0.8, 4.14], [0.9, 4.24], [1, 4.35]],
  liion: [[0, 2.9], [0.05, 3.22], [0.1, 3.38], [0.2, 3.49], [0.3, 3.57], [0.4, 3.64], [0.5, 3.71], [0.6, 3.79], [0.7, 3.88], [0.8, 3.97], [0.9, 4.07], [1, 4.2]],
};
export const ocv = (chem: Chem, soc: number) => lerpTable(OCV[chem], clamp(soc, 0, 1));
/** Internal resistance multiplier vs cell temperature (Arrhenius: ~2.2x at 0 C, ~4.4x at -20 C). */
export const irTemp = (tC: number) => Math.exp(2500 * (1 / (tC + 273.15) - 1 / 298.15));
/** Usable capacity fraction vs cell temperature. */
export const capTemp = (tC: number) => (tC >= 25 ? 1 : clamp(1 - 0.0065 * (25 - tC), 0.45, 1));
/** Resistance rises near empty. */
const irSoc = (soc: number) => (soc < 0.2 ? 1 + (1.2 * (0.2 - soc)) / 0.2 : 1);

/** Generic static coefficients from geometry, for props without a bench-data fit. */
export function geomCoef(d: number, p: number, b: number) {
  const pd = p / d;
  const bf = (b || 2) / 2;
  return {
    ct: (0.03 + 0.2 * pd - 0.07 * pd * pd) * Math.pow(bf, 0.7),
    cp: (0.02 + 0.11 * pd * pd) * Math.pow(bf, 0.85),
    ex: 0.05,
    ey: 0.05,
  };
}

/** Ct and Cp at a rotation rate n (rev/s); the tip-speed exponents capture Reynolds and blade-flex trends. */
export function propCoef(pr: Prop, n: number) {
  const g = pr.ct && pr.cp ? { ct: pr.ct, cp: pr.cp, ex: pr.ex ?? 0, ey: pr.ey ?? 0 } : geomCoef(pr.d, pr.p, pr.b);
  const f = Math.max(0.2, (Math.PI * pr.d * IN * n) / 100);
  return { ct: g.ct * Math.pow(f, g.ex), cp: g.cp * Math.pow(f, g.ey) };
}

/** Motor constants at winding temperature tw. Hot magnets lose flux: higher Kv, less torque per amp. */
export function motorAt(m: Motor, tw: number) {
  const rm = m.rm * CAL.kR * (1 + 0.00393 * (tw - 25));
  const kv = m.kv * (1 + 0.0011 * (tw - 25));
  return { rm, kvr: (kv * TAU) / 60, kt: 60 / (TAU * kv) };
}

/** No-load current at a given speed. */
export const idle = (m: Motor, rpm: number) => m.i0 * Math.pow(Math.max(rpm, 1) / (m.kv * (m.v0 || 10)), CAL.ie);

export interface Drive {
  motor: Motor;
  prop: Prop;
  esc: Esc;
  rho: number;
  tw: number;
}

type MotorPoint = Omit<OperatingPoint, 'itot' | 'voc' | 'rp' | 'vcell' | 'pbat' | 'ok'>;

/** One motor + prop + ESC channel at throttle d (0..1) from bus voltage vb. */
export function motorPoint(s: Drive, vb: number, d: number): MotorPoint {
  const { motor: m, prop: pr, esc, rho } = s;
  const mc = motorAt(m, s.tw);
  const D = pr.d * IN;
  const rEsc = (esc.r || 0) / 1000;
  const R = mc.rm + rEsc;
  const vin = d * CAL.dmax * vb;
  const torqueGap = (w: number) => {
    const n = w / TAU;
    const c = propCoef(pr, n);
    const im = (vin - w / mc.kvr) / R;
    return mc.kt * (im - idle(m, (w * 60) / TAU)) - (c.cp * rho * n * n * Math.pow(D, 5)) / TAU;
  };
  const hi = vin * mc.kvr;
  const g0 = hi > 0 ? torqueGap(1e-3) : 0;
  if (hi <= 0 || g0 <= 0) {
    return { d, rpm: 0, n: 0, thrust: 0, pshaft: 0, im: 0, idc: esc.iq ?? 0.03, vb, pcu: 0, pfe: 0, pesc: 0, pin: 0, tipMach: 0 };
  }
  const w = illinois(torqueGap, 1e-3, hi, g0, torqueGap(hi), hi * 1e-6);
  const n = w / TAU;
  const rpm = (w * 60) / TAU;
  const c = propCoef(pr, n);
  const im = (vin - w / mc.kvr) / R;
  const thrust = c.ct * rho * n * n * Math.pow(D, 4);
  const pshaft = c.cp * rho * n * n * n * Math.pow(D, 5);
  const sw = 1 + (esc.sw ?? 0.015);
  const idc = d * CAL.dmax * im * sw * (1 + CAL.kd * (1 - d)) + (esc.iq ?? 0.03);
  return {
    d, rpm, n, thrust, pshaft, im, idc, vb,
    pcu: im * im * mc.rm,
    pfe: (idle(m, rpm) * w) / mc.kvr,
    pesc: im * im * rEsc + d * vb * im * (sw - 1),
    pin: idc * vb,
    tipMach: (Math.PI * D * n) / 343,
  };
}

/** Whole aircraft at throttle d: the bus voltage sags with total current through the pack resistance. */
export function sysPoint(c: Config, st: BatteryState, d: number): OperatingPoint {
  const b = c.batt;
  const drive: Drive = { motor: c.motor, prop: c.prop, esc: c.esc, rho: c.rho, tw: st.tw };
  const voc = b.s * ocv(b.chem, st.soc);
  const rp = ((b.s / b.p) * b.ir) / 1000 * irTemp(st.tb) * irSoc(st.soc) + (c.rwire ?? 0.004);
  // Bus voltage where the pack's sag matches the current the motors draw at that voltage.
  const gap = (v: number) => {
    const p = motorPoint(drive, v, d);
    return voc - (c.n * p.idc + c.paux / v) * rp - v;
  }; // decreasing in v
  const vlo = voc * 0.3;
  const glo = gap(vlo);
  const vb = glo <= 0 ? vlo : illinois(gap, vlo, voc, glo, gap(voc), voc * 1e-5);
  const pt = motorPoint(drive, vb, d);
  const itot = c.n * pt.idc + c.paux / vb;
  return { ...pt, itot, voc, rp, vcell: vb / b.s, pbat: itot * vb, ok: true };
}

/** Throttle that gives a target per-motor thrust (or shaft power). ok=false when full throttle falls short. */
export function solveFor(c: Config, st: BatteryState, target: number, key: 'thrust' | 'pshaft' = 'thrust'): OperatingPoint {
  const full = sysPoint(c, st, 1);
  if (full[key] < target) return { ...full, ok: false };
  const f = (d: number) => sysPoint(c, st, d)[key] - target;
  const d = illinois(f, 0, 1, -target, full[key] - target, 1e-5);
  return sysPoint(c, st, d);
}

export function escCount(c: Pick<Config, 'n' | 'esc'>) {
  return c.esc.ch === 1 ? c.n : Math.ceil(c.n / c.esc.ch);
}

/** Mass breakdown in grams. */
export function massBreakdown(c: Config) {
  const parts = {
    frame: c.frame,
    motors: c.n * c.motor.m,
    props: c.n * c.prop.m,
    esc: c.esc.m * escCount(c),
    battery: c.batt.m,
    avionics: c.avionics,
    payload: c.payload,
  };
  const g = Object.values(parts).reduce((a, x) => a + x, 0);
  return { parts, g, W: (g / 1000) * G };
}

/** Coaxial (X8) lower props lose about 15% thrust; this is the per-motor share factor. */
export const layoutK = (c: Pick<Config, 'coax'>) => (c.coax ? 0.86 : 1);
export const thrustPerMotor = (c: Config, totalN: number) => totalN / (c.n * layoutK(c));

export interface ForwardPoint extends OperatingPoint {
  V: number;
  alpha: number;
  drag: number;
}

/**
 * Forward flight at speed V: thrust tilts to balance drag; induced power from momentum theory (Glauert),
 * profile power grows with advance ratio. Static prop data then sets rpm and current for that shaft power.
 */
export function forward(c: Config, st: BatteryState, V: number, W: number): ForwardPoint {
  const rho = c.rho;
  const drag = 0.5 * rho * c.cda * V * V;
  const Treq = Math.hypot(W, drag);
  const alpha = Math.atan2(drag, W);
  const Tm = thrustPerMotor(c, Treq);
  const A = Math.PI * Math.pow((c.prop.d * IN) / 2, 2);
  const vh = Math.sqrt(Tm / (2 * rho * A));
  let vi = vh;
  for (let i = 0; i < 40; i++) {
    const v2 = (vh * vh) / Math.hypot(V * Math.cos(alpha), V * Math.sin(alpha) + vi);
    vi = 0.5 * (vi + v2);
  }
  const stat = solveFor(c, st, Tm);
  if (!stat.ok) return { ...stat, ok: false, V, alpha, drag };
  const fm = clamp((Tm * vh) / stat.pshaft, 0.2, 0.85);
  const mu = (V * Math.cos(alpha)) / (Math.PI * c.prop.d * IN * stat.n);
  const ratio = (fm * (vi + V * Math.sin(alpha))) / vh + (1 - fm) * (1 + 4.65 * mu * mu);
  const full = sysPoint(c, st, 1);
  const vax = V * Math.sin(alpha);
  const tAvail = full.thrust * Math.max(0, 1 - vax / (1.15 * full.n * c.prop.p * IN));
  const pt = solveFor(c, st, stat.pshaft * ratio, 'pshaft');
  return { ...pt, ok: pt.ok && Tm <= tAvail && alpha < (c.maxTilt * Math.PI) / 180, V, alpha, drag };
}

type Seg = 'hover' | 'cruise' | 'full';
export const PROFILES: Record<ProfileId, { name: string; seg: [Seg, number][] }> = {
  hover: { name: 'Hover', seg: [['hover', 1]] },
  cruise: { name: 'Steady cruise', seg: [['cruise', 1]] },
  mixed: { name: 'Gentle mixed: 60% hover, 40% cruise', seg: [['hover', 0.6], ['cruise', 0.4]] },
  freestyle: { name: 'Freestyle: 45% hover, 45% cruise, 10% full throttle', seg: [['hover', 0.45], ['cruise', 0.45], ['full', 0.1]] },
  race: { name: 'Racing: 25% hover, 50% cruise, 25% full throttle', seg: [['hover', 0.25], ['cruise', 0.5], ['full', 0.25]] },
};

function segPoint(c: Config, st: BatteryState, kind: Seg, W: number): OperatingPoint {
  if (kind === 'hover') return solveFor(c, st, thrustPerMotor(c, W));
  if (kind === 'full') return sysPoint(c, st, 1);
  return forward(c, st, c.cruiseV, W);
}

/** Motor cooling conductance (W/K): still air plus forced convection from prop wash and bell rotation. */
export function motorCooling(c: Config, pt: Pick<OperatingPoint, 'thrust' | 'rpm'>) {
  const A = Math.PI * Math.pow((c.prop.d * IN) / 2, 2);
  const vi = Math.sqrt(Math.max(pt.thrust, 0) / (2 * c.rho * A));
  const bell = (Math.PI * ((c.motor.sd || 22) + 6)) / 1000 * (pt.rpm / 60);
  const vair = vi + 0.3 * bell;
  return Math.pow(c.motor.m, 0.7) * (0.02 + 0.008 * Math.pow(vair, 0.8)) * Math.sqrt(c.rho / 1.2);
}
const motorHeatCap = (m: Motor) => m.m * 0.55; // J/K
function batteryCooling(c: Config) {
  const vol = c.batt.m / 2.1; // cm^3
  return (15 * 7 * Math.pow(vol, 2 / 3)) / 1e4 * (c.profile === 'hover' ? 0.8 : 1.2);
}

export interface SimResult {
  t: number[];
  vcell: number[];
  soc: number[];
  tb: number[];
  tw: number[];
  itot: number[];
  reason: string;
  time: number; // s
  ah: number;
  wh: number;
  dist: number; // m
  maxTw: number;
  maxTb: number;
  avgI: number;
}

/** Time-stepped discharge: sag, cold, self-heating, reserve and cutoff all interact. */
export function simulate(c: Config, opts: { steps?: number } = {}): SimResult {
  const W = massBreakdown(c).W;
  const prof = PROFILES[c.profile] ?? PROFILES.hover;
  const capAh = (c.batt.mah / 1000);
  const st: BatteryState = { soc: 1, tb: c.tbatt0 ?? c.tamb, tw: c.tamb };
  const out: SimResult = { t: [], vcell: [], soc: [], tb: [], tw: [], itot: [], reason: '', time: 0, ah: 0, wh: 0, dist: 0, maxTw: 0, maxTb: 0, avgI: 0 };
  let t = 0;
  let dt = 4;
  const steps = opts.steps ?? 240;
  for (let k = 0; k < 4 * steps; k++) {
    let itot = 0, loss = 0, gsum = 0, pin = 0, vv = 0, vmin = 99, ok = true;
    for (const [kind, w] of prof.seg) {
      const p = segPoint(c, st, kind, W);
      if (!p.ok) ok = false;
      itot += w * p.itot;
      pin += w * p.pbat;
      loss += w * (p.pcu + p.pfe);
      gsum += w * motorCooling(c, p);
      // Full-throttle punches sag briefly; the landing decision follows the voltage in normal flight.
      if (kind !== 'full' || prof.seg.length === 1) vmin = Math.min(vmin, p.vcell);
      if (kind === 'cruise') vv += w * c.cruiseV;
    }
    out.t.push(t); out.vcell.push(vmin); out.soc.push(st.soc); out.tb.push(st.tb); out.tw.push(st.tw); out.itot.push(itot);
    if (!ok) { out.reason = k === 0 ? 'cannot fly this profile' : 'thrust ran out'; break; }
    if (vmin < c.cutoff) { out.reason = 'voltage cutoff'; break; }
    if (st.soc <= c.reserve) { out.reason = 'reserve reached'; break; }
    if (k === 0) dt = clamp(((capAh * (1 - c.reserve)) / Math.max(itot, 0.1)) * 3600 / steps, 0.5, 30);
    const capNow = capAh * capTemp(st.tb);
    st.soc -= (itot * dt) / 3600 / capNow;
    out.ah += (itot * dt) / 3600;
    out.wh += (pin * dt) / 3600;
    out.dist += vv * dt;
    const rp = ((c.batt.s / c.batt.p) * c.batt.ir) / 1000 * irTemp(st.tb) * irSoc(st.soc);
    st.tb += (dt * (itot * itot * rp - batteryCooling(c) * (st.tb - c.tamb))) / (c.batt.m * 1.0);
    const tss = c.tamb + loss / gsum;
    st.tw = tss + (st.tw - tss) * Math.exp((-dt * gsum) / motorHeatCap(c.motor));
    t += dt;
  }
  if (!out.reason) out.reason = 'time limit';
  out.time = t;
  out.maxTw = Math.max(...out.tw);
  out.maxTb = Math.max(...out.tb);
  out.avgI = t > 0 ? (out.ah * 3600) / t : 0;
  return out;
}

/** Steady winding temperature at an operating point, iterating resistance with temperature. */
export function steadyMotorTemp(c: Config, st: BatteryState, fn: (s: BatteryState) => OperatingPoint) {
  let tw = c.tamb;
  let p = fn({ ...st, tw });
  for (let i = 0; i < 8; i++) {
    p = fn({ ...st, tw });
    tw = c.tamb + (p.pcu + p.pfe) / motorCooling(c, p);
  }
  return { tw, p };
}

/** Seconds of continuous full throttle from ambient before the winding reaches its limit (Infinity if never). */
export function fullThrottleSeconds(c: Config, st: BatteryState, limit: number) {
  let tw = c.tamb;
  for (let t = 0; t < 600; t++) {
    const p = sysPoint(c, { ...st, tw }, 1);
    tw += (p.pcu + p.pfe - motorCooling(c, p) * (tw - c.tamb)) / motorHeatCap(c.motor);
    if (tw >= limit) return t;
  }
  return Infinity;
}

export interface Analysis {
  mass: ReturnType<typeof massBreakdown>;
  hover: OperatingPoint;
  hoverTw: number;
  full: OperatingPoint; // full battery
  fullNom: OperatingPoint; // half-discharged battery
  tw: number;
  twNom: number;
  speeds: { V: number; pbat: number; itot: number; d: number }[];
  vmax: number;
  best: { V: number; pbat: number } | null;
  sim: SimResult;
  fullSecs: number;
  hoverEff: number; // g/W at hover (battery power)
  warnings: { level: 'bad' | 'warn'; text: string }[];
}

export function analyze(c: Config): Analysis {
  const mass = massBreakdown(c);
  const W = mass.W;
  const nominal: BatteryState = { soc: 0.6, tb: c.tbatt0 ?? c.tamb, tw: c.tamb + 15 };
  const fresh: BatteryState = { soc: 1, tb: c.tbatt0 ?? c.tamb, tw: c.tamb };
  const hs = steadyMotorTemp(c, nominal, (s) => solveFor(c, s, thrustPerMotor(c, W)));
  const full = sysPoint(c, fresh, 1);
  const fullNom = sysPoint(c, nominal, 1);
  const k = layoutK(c);
  const speeds: Analysis['speeds'] = [];
  let vmax = 0;
  let best: Analysis['best'] = null;
  let bestEff = 0;
  if (hs.p.ok) {
    for (let V = 1; V <= 60; V++) {
      const f = forward(c, nominal, V, W);
      if (!f.ok) break;
      vmax = V;
      speeds.push({ V, pbat: f.pbat, itot: f.itot, d: f.d });
      if (V / f.pbat > bestEff) { bestEff = V / f.pbat; best = { V, pbat: f.pbat }; }
    }
  }
  const sim = simulate(c);
  const a: Analysis = {
    mass, hover: hs.p, hoverTw: hs.tw, full, fullNom,
    tw: (full.thrust * c.n * k) / W, twNom: (fullNom.thrust * c.n * k) / W,
    speeds, vmax, best, sim,
    fullSecs: fullThrottleSeconds(c, fresh, c.motor.tmax ?? 120),
    hoverEff: hs.p.ok ? (mass.g / hs.p.pbat) : 0,
    warnings: [],
  };
  a.warnings = warnings(c, a);
  return a;
}

export function warnings(c: Config, a: Analysis) {
  const w: Analysis['warnings'] = [];
  const add = (level: 'bad' | 'warn', text: string) => w.push({ level, text });
  if (!a.hover.ok) add('bad', 'It cannot hover: full-throttle thrust is below the weight.');
  else if (a.hover.d > 0.7) add('bad', `Hover needs ${pct(a.hover.d)} throttle, which leaves little control margin. Aim for under 50–60%.`);
  if (a.tw < 2) add(a.tw < 1.5 ? 'bad' : 'warn', `Thrust-to-weight of ${a.tw.toFixed(1)} is low. Camera drones want 2 or more, freestyle 6 or more.`);
  if (a.full.im > c.motor.imax) add('warn', `Full throttle pulls ${a.full.im.toFixed(0)} A per motor, above the ${c.motor.name} peak rating of ${c.motor.imax} A.`);
  if (a.full.im > c.esc.imax) add('bad', `Full throttle pulls ${a.full.im.toFixed(0)} A per motor, above the ESC's ${c.esc.imax} A continuous rating.`);
  if (a.full.itot > c.batt.imax) add('warn', `Full throttle draws ${a.full.itot.toFixed(0)} A from the battery, above its ${c.batt.imax.toFixed(0)} A continuous rating.`);
  if (c.batt.s < c.motor.cells[0] || c.batt.s > c.motor.cells[1]) add('warn', `${c.batt.s}S is outside the motor's rated ${c.motor.cells[0]}–${c.motor.cells[1]}S range.`);
  if (c.batt.s > c.esc.cells[1]) add('bad', `${c.batt.s}S exceeds the ESC's ${c.esc.cells[1]}S limit.`);
  if (a.full.tipMach > 0.6) add('warn', `Prop tips reach Mach ${a.full.tipMach.toFixed(2)} at full throttle: noisy and less efficient. Lower Kv or a smaller prop helps.`);
  if (a.hoverTw > (c.motor.tmax ?? 120) - 20) add('bad', `Motors settle near ${a.hoverTw.toFixed(0)} °C in hover, too close to the winding limit.`);
  if (a.sim.reason === 'voltage cutoff' && a.sim.soc[a.sim.soc.length - 1] > c.reserve + 0.1) add('warn', `Voltage sag ends the flight with ${pct(a.sim.soc[a.sim.soc.length - 1])} charge left. A higher C-rated or larger pack, or one more parallel group, uses more of it.`);
  if (c.tamb < 10 && (c.tbatt0 ?? c.tamb) < 15) add('warn', 'Cold battery: internal resistance is high and capacity lower. Keep packs warm before flight.');
  return w;
}

export const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Throttle sweep at a fixed battery state. */
export function throttleSweep(c: Config, st: BatteryState, steps = 20) {
  const pts: OperatingPoint[] = [];
  for (let i = 1; i <= steps; i++) pts.push(sysPoint(c, st, i / steps));
  return pts;
}

/** Flight time and thrust-to-weight across ambient temperatures. */
export function temperatureSweep(c: Config, temps: number[], warmBattery: boolean) {
  return temps.map((T) => {
    const cc: Config = { ...c, tamb: T, tbatt0: warmBattery ? Math.max(T, 20) : T, rho: airDensity(c.alt, T) };
    const sim = simulate(cc, { steps: 80 });
    const full = sysPoint(cc, { soc: 1, tb: cc.tbatt0!, tw: T }, 1);
    return { T, time: sim.time, tw: (full.thrust * cc.n * layoutK(cc)) / massBreakdown(cc).W, reason: sim.reason, maxTw: sim.maxTw };
  });
}
