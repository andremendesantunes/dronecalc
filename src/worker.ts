// Runs the heavy physics off the main thread so typing stays smooth.
import { analyze, temperatureSweep, throttleSweep } from './engine/physics';
import { toConfig, type Build } from './state';

export const SWEEP_TEMPS = [-20, -10, 0, 10, 20, 30, 40];

self.onmessage = (e: MessageEvent<{ id: number; build: Build }>) => {
  const { id, build } = e.data;
  try {
    const c = toConfig(build);
    const a = analyze(c);
    const curve = throttleSweep(c, { soc: 0.6, tb: c.tbatt0 ?? c.tamb, tw: c.tamb + 15 }, 20);
    postMessage({ id, kind: 'main', a, curve });
    const temps = temperatureSweep(c, SWEEP_TEMPS, build.warmBattery);
    postMessage({ id, kind: 'temps', temps });
  } catch (err) {
    postMessage({ id, kind: 'error', message: String(err) });
  }
};
