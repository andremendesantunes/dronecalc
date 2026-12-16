// Fits the global loss constants (CAL) and per-prop coefficients from published bench data.
// Run: npm run calibrate   (writes src/data/propFits.ts and prints the CAL values to paste into physics.ts)
import { writeFileSync } from 'node:fs';
import { BENCH, BENCH_RHO } from '../src/data/bench.ts';
import { MOTORS } from '../src/data/motors.ts';
import { PROP_GEOMETRY } from '../src/data/propGeometry.ts';
import { CAL, IN, motorPoint } from '../src/engine/physics.ts';
import type { Esc, Motor, Prop } from '../src/engine/types.ts';

const TAU = 2 * Math.PI;
const rho = BENCH_RHO;
const motor = (id: string) => MOTORS.find((m) => m.id === id) as Motor;
const benchEsc: Esc = { id: 'bench', name: 'bench', brand: '', ch: 1, imax: 999, m: 0, r: 2, cells: [1, 14], src: { verified: false, note: '' } };

// 1. Global losses from rows with measured torque: predicted supply current vs measured.
const torqueSets = BENCH.filter((s) => s.rows.every((r) => r[5] !== undefined));
function calError(k: typeof CAL) {
  let e = 0, n = 0;
  for (const s of torqueSets) {
    const m = motor(s.motor);
    for (const [thr, V, A, , rpm, Q] of s.rows) {
      const kt = 60 / (TAU * m.kv);
      const tw = 25 + thr / 2;
      const R = m.rm * k.kR * (1 + 0.00393 * (tw - 25)) + 0.002;
      const i0 = m.i0 * Math.pow(rpm / (m.kv * m.v0), k.ie);
      const im = Q! / kt + i0;
      const d = (rpm / m.kv + im * R) / (V * k.dmax);
      const idc = d * k.dmax * im * 1.015 * (1 + k.kd * (1 - d)) + 0.03;
      const r = (idc - A) / A;
      e += r * r; n++;
    }
  }
  // Full throttle must be reachable: at 100% the implied duty should be 1 for every published table.
  for (const s of BENCH) {
    const m = motor(s.motor);
    for (const [thr, V, A, , rpm] of s.rows) {
      if (thr !== 100) continue;
      const im = (A - 0.03) / (k.dmax * 1.015);
      const R = m.rm * k.kR * (1 + 0.00393 * 50) + 0.002;
      const d = (rpm / m.kv + im * R) / (V * k.dmax);
      e += (d - 1) ** 2; n++;
    }
  }
  return Math.sqrt(e / n);
}
let best = { ...CAL }, bestE = Infinity;
for (let kR = 1; kR <= 4; kR += 0.1)
  for (let ie = 0; ie <= 1.2; ie += 0.05)
    for (let kd = 0; kd <= 0.5; kd += 0.02)
      for (let dmax = 0.8; dmax <= 1.0001; dmax += 0.01) {
        const k = { kR, ie, kd, dmax };
        const e = calError(k);
        if (e < bestE) { bestE = e; best = k; }
      }
const round = (x: number, p = 3) => +x.toFixed(p);
Object.assign(CAL, { kR: round(best.kR, 2), ie: round(best.ie, 2), kd: round(best.kd, 2), dmax: round(best.dmax, 2) });
console.log('CAL', CAL, 'rms error (torque-row current and full-throttle duty)', (bestE * 100).toFixed(1) + '%');

// 2. Props: Ct from thrust and rpm; Cp from torque when published, otherwise by matching supply current.
const fits: Record<string, { ct: number; ex: number; cp: number; ey: number; rows: number }> = {};
const loglin = (pts: [number, number][]) => {
  const N = pts.length;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const [x, y] of pts) { sx += x; sy += y; sxx += x * x; sxy += x * y; }
  const den = N * sxx - sx * sx;
  const b = N > 1 && Math.abs(den) > 1e-9 ? (N * sxy - sx * sy) / den : 0;
  return { a: Math.exp((sy - b * sx) / N), b };
};
const clampE = (x: number) => Math.max(-0.15, Math.min(0.3, x));
for (const g of PROP_GEOMETRY) {
  const sets = BENCH.filter((s) => s.prop === g.id);
  if (!sets.length) continue;
  const D = g.d * IN;
  const ctPts: [number, number][] = [], cpPts: [number, number][] = [];
  for (const s of sets) for (const [, , , grams, rpm, Q] of s.rows) {
    const n = rpm / 60, lv = Math.log((Math.PI * D * n) / 100);
    ctPts.push([lv, Math.log(((grams / 1000) * 9.80665) / (rho * n * n * D ** 4))]);
    if (Q !== undefined) cpPts.push([lv, Math.log((Q * TAU) / (rho * n * n * D ** 5))]);
  }
  const ct = loglin(ctPts);
  const fit = { ct: ct.a, ex: clampE(ct.b), cp: 0, ey: 0, rows: ctPts.length };
  if (cpPts.length === ctPts.length) {
    const cp = loglin(cpPts); fit.cp = cp.a; fit.ey = clampE(cp.b);
  } else {
    const base = { ...g, ct: fit.ct, ex: fit.ex } as Prop;
    const err = (cp: number, ey: number) => {
      let e = 0;
      for (const s of sets) for (const [thr, V, A, , rpm] of s.rows) {
        const drive = { motor: motor(s.motor), prop: { ...base, cp, ey }, esc: benchEsc, rho, tw: 25 + thr / 2 };
        let lo = 0, hi = 1, pt = motorPoint(drive, V, 1);
        for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; pt = motorPoint(drive, V, mid); if (pt.rpm < rpm) lo = mid; else hi = mid; }
        if (pt.rpm < rpm * 0.995) e += ((rpm - pt.rpm) / rpm * 5) ** 2;
        e += ((pt.idc - A) / A) ** 2;
      }
      return e;
    };
    const g0 = 0.02 + 0.11 * (g.p / g.d) ** 2;
    let bE = Infinity;
    for (let cp = g0 * 0.3; cp <= g0 * 4; cp *= 1.01) for (let ey = -0.15; ey <= 0.3; ey += 0.025) {
      const e = err(cp, ey);
      if (e < bE) { bE = e; fit.cp = cp; fit.ey = ey; }
    }
  }
  fits[g.id] = { ct: round(fit.ct, 4), ex: round(fit.ex), cp: round(fit.cp, 4), ey: round(fit.ey), rows: fit.rows };
  console.log(g.id, fits[g.id]);
}
const header = `// Generated by scripts/calibrate.ts from src/data/bench.ts. Do not edit by hand.\n// Global loss constants found: ${JSON.stringify(CAL)}\n`;
writeFileSync(new URL('../src/data/propFits.ts', import.meta.url), `${header}export const PROP_FITS: Record<string, { ct: number; ex: number; cp: number; ey: number; rows: number }> = ${JSON.stringify(fits, null, 2)};\n`);
