// Component and configuration types. Component data uses hobby units (g, inch, mAh, mOhm).

export type Source = { verified: boolean; note: string; url?: string };

export interface Motor {
  id: string;
  name: string;
  brand: string;
  kv: number; // rpm per volt
  rm: number; // phase-to-phase resistance, ohm
  i0: number; // no-load current, A
  v0: number; // voltage at which i0 was measured, V
  m: number; // mass incl. leads, g
  imax: number; // peak current, A
  sd: number; // stator diameter, mm (for cooling estimate)
  cells: [number, number]; // rated LiPo cell range
  tmax?: number; // winding temperature limit, C
  src: Source;
}

export interface Prop {
  id: string;
  name: string;
  brand: string;
  d: number; // diameter, inch
  p: number; // pitch, inch
  b: number; // blades
  m: number; // mass per prop, g
  ct?: number; // static thrust coefficient at 100 m/s tip speed
  cp?: number; // static power coefficient at 100 m/s tip speed
  ex?: number; // tip-speed exponent of ct
  ey?: number; // tip-speed exponent of cp
  src: Source;
}

export interface Esc {
  id: string;
  name: string;
  brand: string;
  ch: number; // channels per board (1 or 4)
  imax: number; // continuous current per channel, A
  m: number; // mass per board, g
  r: number; // effective on-resistance per channel, mOhm
  cells: [number, number];
  sw?: number; // switching loss fraction
  iq?: number; // quiescent current per channel, A
  src: Source;
}

export type Chem = 'lipo' | 'lihv' | 'liion';

export interface Battery {
  id: string;
  name: string;
  brand: string;
  chem: Chem;
  cellOnly: boolean; // true: a single cell, pack built from S and P
  s: number; // cells in series (packs) or default S (cells)
  p: number; // parallel groups (packs) or default P (cells)
  mah: number; // capacity of the pack (packs) or of one cell (cells)
  ir: number; // DC internal resistance per cell, mOhm
  m: number; // pack mass (packs) or single cell mass (cells), g
  c: number; // continuous C rating (packs) or max continuous A per cell (cells)
  src: Source;
}

// Battery as used by the engine after S/P are applied.
export interface PackSpec {
  chem: Chem;
  s: number;
  p: number;
  mah: number; // total pack capacity
  ir: number; // per series cell group equivalent: per-cell IR, mOhm
  m: number; // pack mass, g
  imax: number; // continuous current limit, A
}

export type ProfileId = 'hover' | 'cruise' | 'mixed' | 'freestyle' | 'race';

export interface Config {
  name: string;
  n: number; // motors
  coax: boolean;
  frame: number; // g
  avionics: number; // g
  payload: number; // g
  paux: number; // avionics power, W
  cda: number; // drag area, m^2
  maxTilt: number; // deg
  motor: Motor;
  prop: Prop;
  esc: Esc;
  batt: PackSpec;
  tamb: number; // C
  tbatt0?: number; // battery start temperature, C
  alt: number; // m
  rho: number; // kg/m^3, derived from alt and tamb
  profile: ProfileId;
  cruiseV: number; // m/s
  reserve: number; // land at this state of charge (0..1)
  cutoff: number; // minimum loaded cell voltage
  rwire?: number; // wiring + connector resistance, ohm
}

export interface BatteryState {
  soc: number;
  tb: number; // battery temperature, C
  tw: number; // motor winding temperature, C
}

export interface OperatingPoint {
  d: number;
  rpm: number;
  n: number;
  thrust: number; // N per motor
  pshaft: number; // W per motor
  im: number; // motor current, A
  idc: number; // ESC input current per motor, A
  vb: number; // bus voltage
  pcu: number;
  pfe: number;
  pesc: number;
  pin: number;
  tipMach: number;
  itot: number; // battery current, A
  voc: number;
  rp: number; // pack resistance
  vcell: number; // loaded cell voltage
  pbat: number; // battery output power, W
  ok: boolean;
}
