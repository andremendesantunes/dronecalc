import { describe, expect, it } from 'vitest';
import { fromPreset, PRESETS, toConfig } from '../../state';
import { airDensity, analyze, capTemp, irTemp, ocv, simulate, sysPoint } from '../physics';

describe('physics building blocks', () => {
  it('air density matches the standard atmosphere', () => {
    expect(airDensity(0, 15)).toBeCloseTo(1.225, 2);
    expect(airDensity(2000, 2)).toBeCloseTo(1.007, 2);
  });
  it('cell voltage and cold behaviour are sensible', () => {
    expect(ocv('lipo', 1)).toBe(4.2);
    expect(ocv('lihv', 1)).toBe(4.35);
    expect(ocv('liion', 0.5)).toBeLessThan(ocv('lipo', 0.5));
    expect(irTemp(25)).toBeCloseTo(1, 2);
    expect(irTemp(0)).toBeGreaterThan(2);
    expect(capTemp(-20)).toBeLessThan(capTemp(0));
  });
});

describe('every preset', () => {
  PRESETS.forEach((p, i) => {
    it(`${p.name} hovers, has thrust margin and a plausible flight time`, () => {
      const c = toConfig(fromPreset(i));
      const a = analyze(c);
      expect(a.hover.ok).toBe(true);
      expect(a.hover.d).toBeLessThan(0.7);
      expect(a.tw).toBeGreaterThan(2);
      expect(a.sim.time / 60).toBeGreaterThan(1.5);
      expect(a.sim.time / 60).toBeLessThan(120);
    });
  });

  it('thrust rises with throttle and full battery beats a half-empty one', () => {
    const c = toConfig(fromPreset(0));
    const st = { soc: 1, tb: 20, tw: 20 };
    expect(sysPoint(c, st, 0.8).thrust).toBeGreaterThan(sysPoint(c, st, 0.5).thrust);
    expect(sysPoint(c, st, 1).thrust).toBeGreaterThan(sysPoint(c, { ...st, soc: 0.3 }, 1).thrust);
  });

  it('cold weather shortens flight time, a pre-warmed pack recovers some of it', () => {
    const base = fromPreset(3);
    const warm = simulate(toConfig({ ...base, tamb: 20 })).time;
    const cold = simulate(toConfig({ ...base, tamb: -10 })).time;
    const coldWarmPack = simulate(toConfig({ ...base, tamb: -10, warmBattery: true })).time;
    expect(cold).toBeLessThan(warm);
    expect(coldWarmPack).toBeGreaterThan(cold);
  });

  it('extra payload costs flight time', () => {
    const b = fromPreset(0);
    expect(simulate(toConfig({ ...b, payload: b.payload + 500 })).time).toBeLessThan(simulate(toConfig(b)).time);
  });
});
