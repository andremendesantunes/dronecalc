import { useEffect, useMemo, useRef, useState } from 'react';
import { DroneView } from './components/DroneView';
import { Num, PartRow, Pick, SourceNote } from './components/Fields';
import { LineChart, type Series } from './components/LineChart';
import { BATTERIES } from './data/batteries';
import { ESCS } from './data/escs';
import { MOTORS } from './data/motors';
import { PROPS } from './data/props';
import { escCount, PROFILES, type Analysis, pct } from './engine/physics';
import type { Chem, OperatingPoint, ProfileId } from './engine/types';
import { replayBench } from './engine/validate';
import { fromPreset, LAYOUTS, packOf, PRESETS, type Build, type Layout } from './state';

type Temps = { T: number; time: number; tw: number; reason: string; maxTw: number }[];
interface Saved { id: number; build: Build; a: Analysis }

const KEY = 'dronecalc.build.v1';
const SAVED_KEY = 'dronecalc.saved.v1';
const load = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const store = (k: string, v: unknown) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ }
};

const min = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${(s / 60).toFixed(1)} min`);
const g = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(2)} kg` : `${Math.round(n)} g`);
const N2g = (n: number) => (n / 9.80665) * 1000;
const CHEM: Record<Chem, string> = { lipo: 'LiPo', lihv: 'LiHV', liion: 'Li-ion' };

/** Analysis runs in a worker; the latest request wins. */
function useAnalysis(build: Build) {
  const [a, setA] = useState<Analysis | null>(null);
  const [curve, setCurve] = useState<OperatingPoint[]>([]);
  const [temps, setTemps] = useState<Temps | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const w = useRef<Worker | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.current = worker;
    worker.onmessage = (e) => {
      const m = e.data;
      if (m.id !== seq.current) return;
      if (m.kind === 'main') { setA(m.a); setCurve(m.curve); setError(''); }
      if (m.kind === 'temps') { setTemps(m.temps); setBusy(false); }
      if (m.kind === 'error') { setError(m.message); setBusy(false); }
    };
    return () => worker.terminate();
  }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      seq.current += 1;
      setBusy(true);
      w.current?.postMessage({ id: seq.current, build });
    }, 120);
    return () => clearTimeout(t);
  }, [build]);
  return { a, curve, temps, error, busy };
}

type ChartId = 'flight' | 'throttle' | 'weather' | 'speed';
const CHARTS: { id: ChartId; name: string }[] = [
  { id: 'flight', name: 'Through the flight' },
  { id: 'throttle', name: 'Throttle' },
  { id: 'weather', name: 'Weather' },
  { id: 'speed', name: 'Speed' },
];

export default function App() {
  const [build, setBuildRaw] = useState<Build>(() => load(KEY, fromPreset(0)));
  const [history, setHistory] = useState<Build[]>([]);
  const [saved, setSaved] = useState<Saved[]>(() => load(SAVED_KEY, []));
  const [chart, setChart] = useState<ChartId>('flight');
  const { a, curve, temps, error, busy } = useAnalysis(build);

  const setBuild = (next: Build) => {
    setHistory((h) => [...h.slice(-49), build]);
    setBuildRaw(next);
  };
  const set = <K extends keyof Build>(k: K, v: Build[K]) => setBuild({ ...build, [k]: v });
  useEffect(() => store(KEY, build), [build]);
  useEffect(() => store(SAVED_KEY, saved), [saved]);

  const undo = () => {
    const prev = history[history.length - 1];
    if (prev) { setBuildRaw(prev); setHistory(history.slice(0, -1)); }
  };
  const saveCompare = () => {
    if (!a) return;
    setSaved([...saved.filter((s) => s.build.name !== build.name), { id: Date.now(), build, a }].slice(-8));
  };

  const L = LAYOUTS[build.layout];
  const pack = packOf(build);
  const bat = build.battery;
  const edited = (name: string) => name.replace(/ \(edited\)$/, '') + ' (edited)';
  const editMotor = (k: keyof Build['motor'], v: number) => set('motor', { ...build.motor, [k]: v, id: 'custom', name: edited(build.motor.name) });
  const editProp = (k: 'd' | 'p' | 'b' | 'm', v: number) => {
    const geometry = k !== 'm';
    const { ct, cp, ex, ey, ...rest } = build.prop;
    const keep = geometry ? {} : { ct, cp, ex, ey };
    set('prop', {
      ...rest, ...keep, [k]: v, id: 'custom', name: edited(build.prop.name),
      src: geometry ? { verified: false, note: 'Edited geometry: thrust and power estimated from diameter, pitch and blades.' } : build.prop.src,
    });
  };
  const editEsc = (k: keyof Build['esc'], v: number) => set('esc', { ...build.esc, [k]: v, id: 'custom', name: edited(build.esc.name) });
  const editBat = (k: keyof Build['battery'], v: number | string) => set('battery', { ...build.battery, [k]: v, id: 'custom', name: edited(build.battery.name) } as Build['battery']);
  const flag = (p: { id: string; src: { verified: boolean } }) => (p.id === 'custom' ? 'edit' : p.src.verified ? undefined : 'est');

  const sim = a?.sim;
  const hover = a?.hover;
  // Range at the best-range speed, using the energy this flight profile drew before landing.
  const range = a?.best && sim ? (a.best.V * (sim.wh * 3600)) / a.best.pbat / 1000 : 0;
  const cannotFly = sim?.reason === 'cannot fly this profile';
  const ending = sim ? (sim.reason === 'reserve reached' ? `landing with ${build.reserve}% left` : `ending on ${sim.reason}`) : '';

  const series: Record<ChartId, { s: Series[]; x: string; y: string; r?: string; marks?: { x: number; label: string }[]; zero?: boolean; note: string }> | null = a && sim ? {
    flight: {
      x: 'minutes', y: 'cell volts under load', r: '°C', zero: false,
      note: `Loaded cell voltage, motor winding and battery temperature, ${PROFILES[build.profile].name.toLowerCase()}.`,
      s: [
        { name: 'Cell volts', color: 'var(--blue)', pts: sim.t.map((t, i) => [t / 60, sim.vcell[i]]) },
        { name: 'Motor °C', color: 'var(--orange)', axis: 'r', pts: sim.t.map((t, i) => [t / 60, sim.tw[i]]) },
        { name: 'Battery °C', color: 'var(--amber)', axis: 'r', dash: true, pts: sim.t.map((t, i) => [t / 60, sim.tb[i]]) },
      ],
    },
    throttle: {
      x: 'throttle %', y: 'total thrust, kg', r: 'battery A',
      note: 'Half-charged pack. Where thrust crosses the weight line is the hover point.',
      marks: hover?.ok ? [{ x: hover.d * 100, label: 'hover' }] : [],
      s: [
        { name: 'Thrust kg', color: 'var(--blue)', pts: curve.map((p) => [p.d * 100, (N2g(p.thrust) * L.n * (L.coax ? 0.86 : 1)) / 1000]) },
        { name: 'Weight', color: 'var(--muted)', dash: true, pts: [[5, a.mass.g / 1000], [100, a.mass.g / 1000]] },
        { name: 'Current A', color: 'var(--orange)', axis: 'r', pts: curve.map((p) => [p.d * 100, p.itot]) },
      ],
    },
    weather: {
      x: 'air temperature °C', y: 'flight time, min', r: 'thrust-to-weight',
      note: build.warmBattery ? 'Pack kept at 20 °C until take-off.' : 'Pack starts at air temperature. Tick “Battery kept warm” to compare.',
      marks: [{ x: build.tamb, label: 'now' }],
      s: temps ? [
        { name: 'Flight min', color: 'var(--blue)', pts: temps.map((t) => [t.T, t.time / 60]) },
        { name: 'Thrust/weight', color: 'var(--orange)', axis: 'r', pts: temps.map((t) => [t.T, t.tw]) },
      ] : [],
    },
    speed: {
      x: 'speed, km/h', y: 'battery power, W',
      note: 'Battery power in level flight. The best-range speed covers the most distance per watt-hour.',
      marks: a.best ? [{ x: a.best.V * 3.6, label: 'best range' }] : [],
      s: [{ name: 'Power W', color: 'var(--blue)', pts: a.speeds.map((s) => [s.V * 3.6, s.pbat]) }],
    },
  } : null;
  const cur = series?.[chart];

  return (
    <>
      <header className="topbar">
        <div className="bar-in">
          <a className="mark" href="#top" aria-label="Drone sizing calculator">
            <svg viewBox="0 0 32 32" aria-hidden="true"><g className="m-arm"><line x1="8" y1="8" x2="24" y2="24" /><line x1="24" y1="8" x2="8" y2="24" /></g><g className="m-prop"><circle cx="7" cy="7" r="5" /><circle cx="25" cy="7" r="5" /><circle cx="7" cy="25" r="5" /><circle cx="25" cy="25" r="5" /></g></svg>
            <span>Drone sizing calculator</span>
          </a>
          <div className="bar-actions">
            <label className="preset" htmlFor="preset">
              <span className="sr">Start from a preset</span>
              <select id="preset" value="" onChange={(e) => e.target.value !== '' && setBuild(fromPreset(+e.target.value))}>
                <option value="">Load a preset build…</option>
                {PRESETS.map((p, i) => <option key={p.name} value={i}>{p.name}</option>)}
              </select>
            </label>
            <button onClick={saveCompare} disabled={!a}>Save to compare</button>
            <button onClick={undo} disabled={!history.length} className="quiet">Undo</button>
          </div>
        </div>
      </header>

      <main className="bench" id="top">
        <aside className="sheet" aria-label="Build sheet">
          <div className="sheet-head">
            <label htmlFor="bname" className="sr">Build name</label>
            <input id="bname" className="bname" value={build.name} onChange={(e) => set('name', e.target.value)} />
            <p>Open a line to change the part or edit its numbers.</p>
          </div>

          <PartRow kind="Frame" name={L.name} spec={`${g(build.frame)} frame, ${g(build.payload)} payload`} open>
            <label className="pick" htmlFor="layout">
              <span className="lbl">Layout</span>
              <select id="layout" value={build.layout} onChange={(e) => set('layout', e.target.value as Layout)}>
                {Object.entries(LAYOUTS).map(([k, v]) => <option key={k} value={k}>{v.name}, {v.n} motors</option>)}
              </select>
            </label>
            <Num label="Frame" unit="g" value={build.frame} onChange={(v) => set('frame', v)} min={0} />
            <Num label="Payload" unit="g" value={build.payload} onChange={(v) => set('payload', v)} min={0} hint="Camera, gimbal, sensors or cargo" />
            <Num label="Avionics and wiring" unit="g" value={build.avionics} onChange={(v) => set('avionics', v)} min={0} hint="Flight controller, GPS, receiver, video, cables, mounts" />
            <Num label="Avionics power" unit="W" value={build.paux} onChange={(v) => set('paux', v)} min={0} />
            <Num label="Drag area Cd·A" unit="m²" value={build.cda} step={0.005} onChange={(v) => set('cda', v)} min={0.001} hint="About 0.012 for a 5-inch FPV, 0.05–0.1 for a camera quad, 0.2 or more for heavy lift" />
            <Num label="Max tilt" unit="°" value={build.maxTilt} onChange={(v) => set('maxTilt', v)} min={10} max={85} />
          </PartRow>

          <PartRow kind="Motor" qty={`${L.n}×`} name={`${build.motor.brand} ${build.motor.name}`} spec={`${build.motor.kv} KV, ${g(build.motor.m)}, ${Math.round(build.motor.rm * 1000)} mΩ`} flag={flag(build.motor)}>
            <Pick label="Model" items={MOTORS} value={build.motor} onPick={(m) => set('motor', m)} describe={(m) => `${m.kv} KV, ${m.m} g`} />
            <Num label="KV" unit="rpm/V" value={build.motor.kv} onChange={(v) => editMotor('kv', v)} min={10} />
            <Num label="Resistance" unit="mΩ" value={build.motor.rm * 1000} onChange={(v) => editMotor('rm', v / 1000)} min={1} digits={1} />
            <Num label="No-load current" unit="A" value={build.motor.i0} step={0.1} onChange={(v) => editMotor('i0', v)} min={0} />
            <Num label="Measured at" unit="V" value={build.motor.v0} onChange={(v) => editMotor('v0', v)} min={1} />
            <Num label="Mass" unit="g" value={build.motor.m} onChange={(v) => editMotor('m', v)} min={1} />
            <Num label="Peak current" unit="A" value={build.motor.imax} onChange={(v) => editMotor('imax', v)} min={1} />
            <SourceNote src={build.motor.src} />
          </PartRow>

          <PartRow kind="Propeller" qty={`${L.n}×`} name={`${build.prop.brand} ${build.prop.name}`} spec={`${build.prop.d}×${build.prop.p} in, ${build.prop.b} blades, ${g(build.prop.m)}`} flag={flag(build.prop)}>
            <Pick label="Model" items={PROPS} value={build.prop} onPick={(p) => set('prop', p)} describe={(p) => `${p.d}×${p.p}${p.b > 2 ? `×${p.b}` : ''}`} />
            <Num label="Diameter" unit="in" value={build.prop.d} step={0.5} onChange={(v) => editProp('d', v)} min={1} />
            <Num label="Pitch" unit="in" value={build.prop.p} step={0.1} onChange={(v) => editProp('p', v)} min={0.5} />
            <Num label="Blades" value={build.prop.b} onChange={(v) => editProp('b', Math.round(v))} min={2} max={6} />
            <Num label="Mass each" unit="g" value={build.prop.m} onChange={(v) => editProp('m', v)} min={0} />
            <SourceNote src={build.prop.src} />
          </PartRow>

          <PartRow kind="ESC" qty={`${escCount({ n: L.n, esc: build.esc })}×`} name={`${build.esc.brand} ${build.esc.name}`} spec={`${build.esc.imax} A per motor, up to ${build.esc.cells[1]}S`} flag={flag(build.esc)}>
            <Pick label="Model" items={ESCS} value={build.esc} onPick={(e) => set('esc', e)} describe={(e) => `${e.imax} A${e.ch > 1 ? ', 4 in 1' : ''}`} />
            <Num label="Continuous current" unit="A" value={build.esc.imax} onChange={(v) => editEsc('imax', v)} min={1} />
            <Num label="On-resistance" unit="mΩ" value={build.esc.r} step={0.5} onChange={(v) => editEsc('r', v)} min={0} />
            <Num label="Mass per board" unit="g" value={build.esc.m} onChange={(v) => editEsc('m', v)} min={0} />
            <Num label="Max cells" unit="S" value={build.esc.cells[1]} onChange={(v) => set('esc', { ...build.esc, id: 'custom', name: edited(build.esc.name), cells: [build.esc.cells[0], v] })} min={1} />
            <SourceNote src={build.esc.src} />
          </PartRow>

          <PartRow
            kind="Battery"
            qty={bat.cellOnly ? `${pack.s * pack.p}×` : `${pack.p}×`}
            name={`${bat.brand} ${bat.name}`}
            spec={`${pack.s}S${pack.p > 1 ? `${pack.p}P` : ''} ${CHEM[bat.chem]}, ${(pack.mah / 1000).toFixed(1)} Ah, ${g(pack.m)}`}
            flag={flag(bat)}
          >
            <Pick
              label="Pack or cell"
              items={BATTERIES}
              value={bat}
              onPick={(x) => setBuild({ ...build, battery: x, s: x.s, p: x.cellOnly ? x.p : 1, cutoff: x.chem === 'liion' ? 2.9 : 3.3 })}
              describe={(x) => (x.cellOnly ? `${x.mah} mAh cell` : `${x.m} g`)}
            />
            <label className="pick" htmlFor="chem">
              <span className="lbl">Chemistry</span>
              <select id="chem" value={bat.chem} onChange={(e) => editBat('chem', e.target.value as Chem)}>
                <option value="lipo">LiPo</option><option value="lihv">LiHV</option><option value="liion">Li-ion</option>
              </select>
            </label>
            {bat.cellOnly
              ? <Num label="Cells in series" unit="S" value={build.s} onChange={(v) => set('s', Math.round(v))} min={1} max={14} />
              : <Num label="Cells in series" unit="S" value={bat.s} onChange={(v) => editBat('s', Math.round(v))} min={1} max={14} />}
            <Num label={bat.cellOnly ? 'Cells in parallel' : 'Packs in parallel'} unit="P" value={build.p} onChange={(v) => set('p', Math.max(1, Math.round(v)))} min={1} max={8} />
            <Num label={bat.cellOnly ? 'Cell capacity' : 'Capacity'} unit="mAh" value={bat.mah} step={100} onChange={(v) => editBat('mah', v)} min={50} />
            <Num label="Resistance per cell" unit="mΩ" value={bat.ir} step={0.5} onChange={(v) => editBat('ir', v)} min={0.5} />
            <Num label={bat.cellOnly ? 'Cell mass' : 'Mass'} unit="g" value={bat.m} onChange={(v) => editBat('m', v)} min={1} />
            <Num label={bat.cellOnly ? 'Max current per cell' : 'C rating'} unit={bat.cellOnly ? 'A' : 'C'} value={bat.c} onChange={(v) => editBat('c', v)} min={1} />
            <p className="note">This pack delivers {Math.round(pack.imax)} A continuous with {((pack.s / pack.p) * pack.ir).toFixed(0)} mΩ total resistance.</p>
            <SourceNote src={bat.src} />
          </PartRow>

          <PartRow kind="Flight" name={PROFILES[build.profile].name} spec={`${build.cruiseV} m/s cruise, ${build.tamb} °C, ${build.alt} m altitude`}>
            <label className="pick" htmlFor="profile">
              <span className="lbl">Flight profile</span>
              <select id="profile" value={build.profile} onChange={(e) => set('profile', e.target.value as ProfileId)}>
                {Object.entries(PROFILES).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
              </select>
            </label>
            <Num label="Cruise speed" unit="m/s" value={build.cruiseV} onChange={(v) => set('cruiseV', v)} min={0.5} max={60} />
            <Num label="Land with" unit="% left" value={build.reserve} onChange={(v) => set('reserve', v)} min={0} max={60} />
            <Num label="Low-voltage limit" unit="V/cell" value={build.cutoff} step={0.05} onChange={(v) => set('cutoff', v)} min={2.5} max={3.8} />
            <Num label="Air temperature" unit="°C" value={build.tamb} onChange={(v) => set('tamb', v)} min={-40} max={55} />
            <Num label="Altitude" unit="m" value={build.alt} step={100} onChange={(v) => set('alt', v)} min={-400} max={6000} />
            <label className="check" htmlFor="warm">
              <input id="warm" type="checkbox" checked={build.warmBattery} onChange={(e) => set('warmBattery', e.target.checked)} />
              <span>Battery kept warm (20 °C) until take-off</span>
            </label>
          </PartRow>

          {a && (
            <div className="weight">
              <div className="weight-total"><span>All-up weight</span><b>{g(a.mass.g)}</b></div>
              <div className="stackbar" role="img" aria-label="Weight breakdown">
                {Object.entries(a.mass.parts).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).map(([k, v]) => (
                  <i key={k} className={`w-${k}`} style={{ flexGrow: v }} title={`${k} ${g(v)}`} />
                ))}
              </div>
              <ul className="weight-key">
                {Object.entries(a.mass.parts).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).map(([k, v]) => (
                  <li key={k}><i className={`w-${k}`} />{k} <b>{g(v)}</b></li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        <section className="readout" aria-live="polite" aria-busy={busy}>
          {error && <p className="fault">The model could not solve this build: {error}</p>}
          {!a && !error && <p className="wait">Working out the first numbers…</p>}
          {a && sim && hover && (
            <>
              <div className="hero">
                <div className="plane"><DroneView b={build} a={a} /></div>
                <div className="headline">
                  <p className="ft">{cannotFly ? 'Cannot fly' : min(sim.time)}</p>
                  <p className="ft-sub">{cannotFly ? 'This build cannot fly the chosen profile.' : `of flight, ${PROFILES[build.profile].name.toLowerCase()}, ${ending}.`}</p>
                  <dl className="figs">
                    <div><dt>Thrust-to-weight</dt><dd>{a.tw.toFixed(2)}</dd><dd className="sub">{a.twNom.toFixed(2)} at half charge</dd></div>
                    <div><dt>Hover throttle</dt><dd>{hover.ok ? pct(hover.d) : 'n/a'}</dd><dd className="sub">{hover.ok ? `${Math.round(hover.pbat)} W, ${hover.itot.toFixed(1)} A` : 'not enough thrust'}</dd></div>
                    <div><dt>Hover efficiency</dt><dd>{a.hoverEff.toFixed(1)} g/W</dd><dd className="sub">from the battery</dd></div>
                    <div><dt>Top speed</dt><dd>{a.vmax ? `${Math.round(a.vmax * 3.6)} km/h` : 'n/a'}</dd><dd className="sub">at up to {build.maxTilt}° tilt</dd></div>
                    <div><dt>Best range</dt><dd>{range ? `${range.toFixed(1)} km` : 'n/a'}</dd><dd className="sub">{a.best ? `cruising at ${Math.round(a.best.V * 3.6)} km/h` : ''}</dd></div>
                    <div><dt>Motors</dt><dd>{Math.round(a.hoverTw)} °C</dd><dd className="sub">in hover, peak {Math.round(sim.maxTw)} °C</dd></div>
                  </dl>
                </div>
              </div>

              {a.warnings.length > 0 ? (
                <ul className="checks">{a.warnings.map((w) => <li key={w.text} className={w.level}>{w.text}</li>)}</ul>
              ) : (
                <p className="checks-ok">Every part is within its rating for current, voltage and temperature.</p>
              )}

              <div className="charts">
                <div className="tabs" role="tablist" aria-label="Charts">
                  {CHARTS.map((c) => (
                    <button key={c.id} role="tab" aria-selected={chart === c.id} className={chart === c.id ? 'on' : ''} onClick={() => setChart(c.id)}>{c.name}</button>
                  ))}
                </div>
                {cur && (
                  <figure role="tabpanel">
                    <figcaption>{cur.note}</figcaption>
                    {chart === 'weather' && !temps
                      ? <div className="chart empty">Running the weather sweep…</div>
                      : <LineChart series={cur.s} xLabel={cur.x} yLabel={cur.y} rLabel={cur.r} marks={cur.marks} zero={cur.zero} height={280} />}
                  </figure>
                )}
              </div>

              <div className="ops">
                <h2>Operating points</h2>
                <div className="scroll"><OpsTable a={a} /></div>
                <p className="foot">Battery peaks at {Math.round(sim.maxTb)} °C and averages {sim.avgI.toFixed(1)} A over the flight.</p>
              </div>
            </>
          )}
        </section>
      </main>

      {a && sim && (
        <div className="dock" aria-hidden="true">
          <span><b>{cannotFly ? 'Cannot fly' : min(sim.time)}</b> flight</span>
          <span><b>{a.tw.toFixed(2)}</b> T/W</span>
          <span><b>{hover?.ok ? pct(hover.d) : 'n/a'}</b> hover</span>
          <span><b>{g(a.mass.g)}</b></span>
        </div>
      )}

      <Compare saved={saved} current={build.name} onLoad={(b) => setBuild(b)} onRemove={(id) => setSaved(saved.filter((s) => s.id !== id))} />
      <Method />
    </>
  );
}

function OpsTable({ a }: { a: Analysis }) {
  const rows: [string, OperatingPoint | null][] = [
    ['Hover', a.hover.ok ? a.hover : null],
    ['Full throttle, full pack', a.full],
    ['Full throttle, half pack', a.fullNom],
  ];
  return (
    <table className="stack">
      <thead>
        <tr><th>Condition</th><th>Throttle</th><th>RPM</th><th>Thrust per motor</th><th>Motor A</th><th>Battery A</th><th>Power</th><th>Cell V</th><th>Tip Mach</th></tr>
      </thead>
      <tbody>
        {rows.map(([name, p]) => p && (
          <tr key={name}>
            <td>{name}</td><td>{pct(p.d)}</td><td>{Math.round(p.rpm)}</td><td>{g(N2g(p.thrust))}</td><td>{p.im.toFixed(1)}</td>
            <td>{p.itot.toFixed(1)}</td><td>{Math.round(p.pbat)} W</td><td>{p.vcell.toFixed(2)}</td><td>{p.tipMach.toFixed(2)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Compare({ saved, current, onLoad, onRemove }: { saved: Saved[]; current: string; onLoad: (b: Build) => void; onRemove: (id: number) => void }) {
  const metrics: { name: string; get: (a: Analysis) => number; fmt: (v: number) => string; higherBetter: boolean }[] = [
    { name: 'Flight time', get: (a) => a.sim.time, fmt: min, higherBetter: true },
    { name: 'Thrust-to-weight', get: (a) => a.tw, fmt: (v) => v.toFixed(2), higherBetter: true },
    { name: 'All-up weight', get: (a) => a.mass.g, fmt: g, higherBetter: false },
    { name: 'Hover power', get: (a) => (a.hover.ok ? a.hover.pbat : 0), fmt: (v) => `${Math.round(v)} W`, higherBetter: false },
    { name: 'Top speed', get: (a) => a.vmax * 3.6, fmt: (v) => `${Math.round(v)} km/h`, higherBetter: true },
  ];
  return (
    <section className="band compare" id="compare">
      <div className="wrap">
        <h2>Compare builds</h2>
        {saved.length === 0 ? (
          <p className="lede">Save a few builds to see them side by side, for example the same frame with two motor and prop pairs. Use “Save to compare” at the top.</p>
        ) : (
          <>
            <div className="cmpgrid">
              {metrics.map((m) => {
                const vals = saved.map((s) => m.get(s.a));
                const max = Math.max(...vals, 1e-9);
                const best = m.higherBetter ? Math.max(...vals) : Math.min(...vals.filter((v) => v > 0));
                return (
                  <div key={m.name} className="metric">
                    <h3>{m.name}</h3>
                    {saved.map((s, i) => (
                      <div key={s.id} className={`bar ${vals[i] === best && saved.length > 1 ? 'best' : ''}`}>
                        <span>{s.build.name}</span>
                        <i style={{ width: `${(vals[i] / max) * 100}%` }} />
                        <b>{m.fmt(vals[i])}</b>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            <ul className="savedlist">
              {saved.map((s) => (
                <li key={s.id}>
                  <span>{s.build.name}{s.build.name === current ? ' (open)' : ''}: {s.build.motor.name}, {s.build.prop.name}, {packOf(s.build).s}S {(packOf(s.build).mah / 1000).toFixed(1)} Ah</span>
                  <button className="quiet" onClick={() => onLoad(structuredClone(s.build))}>Open</button>
                  <button className="quiet" onClick={() => onRemove(s.id)}>Remove</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

function Method() {
  const rows = useMemo(() => replayBench(), []);
  const full = rows.filter((r) => r.thr === 100);
  const part = rows.filter((r) => r.thr < 100);
  const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
  const partErr = mean(part.map((r) => Math.abs(r.modelA / r.measA - 1)));
  const fullErr = mean(full.map((r) => Math.abs(r.modelG / r.measG - 1)));
  return (
    <section className="band method" id="method">
      <div className="wrap">
        <h2>How accurate is it?</h2>
        <p className="lede">
          Across {part.length} part-throttle rows from {full.length} published thrust tests, the model predicts current at a given thrust within{' '}
          <b>{(partErr * 100).toFixed(1)}%</b> on average. Full-throttle thrust is within <b>{(fullErr * 100).toFixed(1)}%</b>, and it tends to read high for 5-inch tri-blade props.
          Treat parts marked “Estimated” as starting points and replace their values with your own measurements when you have them.
        </p>
        <details className="bench-table">
          <summary>Show the {full.length} full-throttle bench tests next to the model</summary>
        <div className="scroll">
          <table className="stack">
            <thead><tr><th>Bench test at 100% throttle</th><th>Measured thrust</th><th>Model thrust</th><th>Measured A</th><th>Model A</th></tr></thead>
            <tbody>
              {full.map((r) => (
                <tr key={r.set}>
                  <td><a href={r.url} target="_blank" rel="noreferrer">{r.set}</a></td>
                  <td>{g(r.measG)}</td><td>{g(r.modelG)}</td><td>{r.measA.toFixed(1)}</td><td>{r.modelA.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </details>
        <div className="how">
          <div><h3>Propellers</h3><p>Thrust and power coefficients fitted to bench data, varying with tip speed. Props without data use a pitch-to-diameter estimate.</p></div>
          <div><h3>Motors and ESCs</h3><p>KV, winding resistance (rising 0.39% per °C) and speed-dependent no-load current, with drive losses calibrated on tests that published shaft torque.</p></div>
          <div><h3>Batteries</h3><p>Voltage-versus-charge curves for LiPo, LiHV and Li-ion. Resistance more than doubles near 0 °C, usable capacity drops in the cold, and the pack heats itself as it discharges.</p></div>
          <div><h3>Flight</h3><p>Hover from static thrust. Forward flight uses momentum theory with body drag. Flight time comes from a time-stepped discharge that stops at the reserve or the voltage limit.</p></div>
        </div>
      </div>
    </section>
  );
}
