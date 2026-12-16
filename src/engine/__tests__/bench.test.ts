import { describe, expect, it } from 'vitest';
import { BENCH } from '../../data/bench';
import { MOTORS } from '../../data/motors';
import { PROPS } from '../../data/props';
import { replayBench as replay } from '../validate';

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

describe('model vs published bench tests', () => {
  const rows = replay();
  const part = rows.filter((r) => r.thr < 100);
  const full = rows.filter((r) => r.thr === 100);

  it('every motor and prop in the bench data exists in the library', () => {
    for (const s of BENCH) {
      expect(MOTORS.some((m) => m.id === s.motor), s.motor).toBe(true);
      expect(PROPS.some((p) => p.id === s.prop), s.prop).toBe(true);
    }
  });

  it('predicts current at a given thrust within 4% on average', () => {
    const err = mean(part.map((r) => Math.abs(r.modelA / r.measA - 1)));
    console.log(`part-throttle current error: ${(err * 100).toFixed(1)}% over ${part.length} rows`);
    expect(err).toBeLessThan(0.04);
  });

  it('predicts full-throttle thrust within 10% on average', () => {
    const err = mean(full.map((r) => Math.abs(r.modelG / r.measG - 1)));
    const errA = mean(full.map((r) => Math.abs(r.modelA / r.measA - 1)));
    console.log(`full-throttle thrust error: ${(err * 100).toFixed(1)}%, current error ${(errA * 100).toFixed(1)}% over ${full.length} tables`);
    for (const r of full) console.log(`  ${r.set}: ${r.measG} g measured, ${r.modelG.toFixed(0)} g model; ${r.measA} A vs ${r.modelA.toFixed(1)} A`);
    expect(err).toBeLessThan(0.1);
  });
});
