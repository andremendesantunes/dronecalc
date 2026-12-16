// Replays published bench tests through the model (used by the tests and the in-app validation table).
import { BENCH, BENCH_RHO } from '../data/bench';
import { MOTORS } from '../data/motors';
import { PROPS } from '../data/props';
import { motorPoint } from './physics';
import type { Esc } from './types';

const benchEsc: Esc = { id: 'bench', name: 'bench', brand: '', ch: 1, imax: 999, m: 0, r: 2, cells: [1, 14], src: { verified: false, note: '' } };

export interface ReplayRow { set: string; motor: string; prop: string; url: string; thr: number; measA: number; modelA: number; measG: number; modelG: number }

/** Part-throttle rows: solve throttle for the measured thrust and compare current. 100% rows: compare thrust and current. */
export function replayBench(): ReplayRow[] {
  const out: ReplayRow[] = [];
  for (const s of BENCH) {
    const motor = MOTORS.find((m) => m.id === s.motor);
    const prop = PROPS.find((p) => p.id === s.prop);
    if (!motor || !prop) continue;
    for (const [thr, V, A, g] of s.rows) {
      const drive = { motor, prop, esc: benchEsc, rho: BENCH_RHO, tw: 25 + thr / 2 };
      let pt = motorPoint(drive, V, 1);
      if (thr < 100) {
        let lo = 0, hi = 1;
        for (let i = 0; i < 40; i++) {
          const mid = (lo + hi) / 2;
          pt = motorPoint(drive, V, mid);
          if ((pt.thrust / 9.80665) * 1000 < g) lo = mid; else hi = mid;
        }
      }
      out.push({ set: `${motor.name} + ${prop.name}`, motor: s.motor, prop: s.prop, url: s.url, thr, measA: A, modelA: pt.idc, measG: g, modelG: (pt.thrust / 9.80665) * 1000 });
    }
  }
  return out;
}
