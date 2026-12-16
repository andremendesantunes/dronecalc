import { BATTERIES } from './data/batteries';
import { ESCS } from './data/escs';
import { MOTORS } from './data/motors';
import { PROPS } from './data/props';
import { airDensity } from './engine/physics';
import type { Battery, Config, Esc, Motor, ProfileId, Prop } from './engine/types';

export type Layout = 'quad' | 'hexa' | 'octo' | 'x8';
export const LAYOUTS: Record<Layout, { name: string; n: number; coax: boolean; arms: number }> = {
  quad: { name: 'Quad', n: 4, coax: false, arms: 4 },
  hexa: { name: 'Hexa', n: 6, coax: false, arms: 6 },
  octo: { name: 'Octo', n: 8, coax: false, arms: 8 },
  x8: { name: 'X8 coaxial quad', n: 8, coax: true, arms: 4 },
};

/** What the user edits. Parts are full copies so any value can be overridden. */
export interface Build {
  name: string;
  layout: Layout;
  frame: number;
  avionics: number;
  payload: number;
  paux: number;
  cda: number;
  maxTilt: number;
  motor: Motor;
  prop: Prop;
  esc: Esc;
  battery: Battery;
  s: number;
  p: number;
  tamb: number;
  alt: number;
  warmBattery: boolean;
  profile: ProfileId;
  cruiseV: number;
  reserve: number; // %
  cutoff: number; // V per cell under load
}

const find = <T extends { id: string }>(list: T[], id: string) => {
  const x = list.find((i) => i.id === id);
  if (!x) throw new Error(`Unknown part ${id}`);
  return structuredClone(x);
};

/** Battery pack actually flown: cells are combined S×P; packs can be paralleled. */
export function packOf(b: Build) {
  const bat = b.battery;
  if (bat.cellOnly) {
    return { chem: bat.chem, s: b.s, p: b.p, mah: bat.mah * b.p, ir: bat.ir, m: bat.m * b.s * b.p * 1.1, imax: bat.c * b.p };
  }
  return { chem: bat.chem, s: bat.s, p: b.p, mah: bat.mah * b.p, ir: bat.ir, m: bat.m * b.p, imax: (bat.c * bat.mah * b.p) / 1000 };
}

export function toConfig(b: Build): Config {
  const L = LAYOUTS[b.layout];
  return {
    name: b.name, n: L.n, coax: L.coax, frame: b.frame, avionics: b.avionics, payload: b.payload, paux: b.paux,
    cda: b.cda, maxTilt: b.maxTilt, motor: b.motor, prop: b.prop, esc: b.esc, batt: packOf(b),
    tamb: b.tamb, tbatt0: b.warmBattery ? Math.max(b.tamb, 20) : b.tamb, alt: b.alt, rho: airDensity(b.alt, b.tamb),
    profile: b.profile, cruiseV: b.cruiseV, reserve: b.reserve / 100, cutoff: b.cutoff,
  };
}

interface PresetSpec {
  name: string; layout: Layout; motor: string; prop: string; esc: string; battery: string; s?: number; p?: number;
  frame: number; avionics: number; payload: number; paux: number; cda: number; maxTilt: number;
  profile: ProfileId; cruiseV: number;
}

export const PRESETS: PresetSpec[] = [
  { name: '15-inch camera quad, 6S 10 Ah', layout: 'quad', motor: 'tm-mn5008-400', prop: 'tm-p15x5', esc: 'tm-air40', battery: 'tattu-6s-10000', frame: 800, avionics: 250, payload: 700, paux: 15, cda: 0.08, maxTilt: 35, profile: 'mixed', cruiseV: 8 },
  { name: '22-inch heavy-lift hexa, 6S 22 Ah', layout: 'hexa', motor: 'tm-mn6007ii-320', prop: 'tm-p22x6.6', esc: 'hw-platinum60', battery: 'tattu-6s-22000', frame: 2500, avionics: 400, payload: 3000, paux: 20, cda: 0.25, maxTilt: 30, profile: 'mixed', cruiseV: 8 },
  { name: '18-inch X8 coaxial lifter, 6S 16 Ah', layout: 'x8', motor: 'tm-mn5008-340', prop: 'tm-p18x6.1', esc: 'tm-air40', battery: 'tattu-6s-16000', frame: 1800, avionics: 350, payload: 2000, paux: 20, cda: 0.18, maxTilt: 30, profile: 'mixed', cruiseV: 8 },
  { name: '15-inch mapping quad, Li-ion 6S3P', layout: 'quad', motor: 'tm-mn4006-380', prop: 'tm-p15x5', esc: 'tm-air40', battery: 'molicel-p45b', s: 6, p: 3, frame: 600, avionics: 200, payload: 250, paux: 12, cda: 0.06, maxTilt: 35, profile: 'cruise', cruiseV: 12 },
  { name: 'F450 classic, 3S 2.2 Ah', layout: 'quad', motor: 'ss-x2212-980', prop: 'gf-1045', esc: 'generic-30a', battery: 'gens-3s-2200', frame: 282, avionics: 100, payload: 0, paux: 6, cda: 0.04, maxTilt: 35, profile: 'mixed', cruiseV: 6 },
  { name: '7-inch FPV long range, Li-ion 6S2P', layout: 'quad', motor: 'tm-f90-1300', prop: 'hq-7x4x3', esc: 'sb-bls50a', battery: 'molicel-p42a', s: 6, p: 2, frame: 160, avionics: 90, payload: 0, paux: 10, cda: 0.016, maxTilt: 60, profile: 'cruise', cruiseV: 13 },
  { name: '5-inch FPV freestyle, 6S 1300', layout: 'quad', motor: 'tm-v2207v2-1950', prop: 'tm-t5143s', esc: 'tm-f55a4in1', battery: 'tattu-rline-6s-1300', frame: 115, avionics: 60, payload: 0, paux: 8, cda: 0.012, maxTilt: 75, profile: 'freestyle', cruiseV: 15 },
];

export function fromPreset(i: number): Build {
  const p = PRESETS[i];
  const battery = find(BATTERIES, p.battery);
  return {
    name: p.name, layout: p.layout, frame: p.frame, avionics: p.avionics, payload: p.payload, paux: p.paux, cda: p.cda, maxTilt: p.maxTilt,
    motor: find(MOTORS, p.motor), prop: find(PROPS, p.prop), esc: find(ESCS, p.esc), battery,
    s: p.s ?? battery.s, p: p.p ?? 1,
    tamb: 20, alt: 100, warmBattery: false, profile: p.profile, cruiseV: p.cruiseV,
    reserve: 20, cutoff: battery.chem === 'liion' ? 2.9 : 3.3,
  };
}
