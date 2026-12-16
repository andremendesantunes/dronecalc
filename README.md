# Drone sizing calculator

A web app for sizing multirotors with real hobby components: pick motors, propellers, ESCs and batteries (or type your own values) and get flight time, thrust-to-weight, hover throttle and efficiency, top and best-range speed, motor and battery temperatures, and how all of it changes with air temperature and altitude. Camera and heavy-lift builds come first, and FPV builds work too.

## Run it

```bash
npm install
npm run dev        # local dev server
npm test           # model tests, including the bench-data replay
npm run build      # production build in dist/
npm run calibrate  # refit loss constants and prop coefficients from src/data/bench.ts
```

## How the model works

- **Propellers**: static thrust and power coefficients (Ct, Cp) that vary with tip speed, fitted to manufacturer bench tests. Props without data fall back to a pitch-to-diameter estimate.
- **Motor and ESC**: KV, phase resistance (with copper temperature coefficient and magnet flux loss when hot), speed-dependent no-load current, ESC on-resistance and switching loss. Four global loss constants (`CAL` in `src/engine/physics.ts`) are fitted on tests that published shaft torque.
- **Battery**: open-circuit voltage curves for LiPo, LiHV and Li-ion, internal resistance rising in the cold (Arrhenius) and near empty, reduced capacity in the cold, and self-heating.
- **Flight**: hover from static thrust; forward flight from momentum theory with body drag (Cd·A) and tilt; a time-stepped discharge that stops at the reserve or the low-voltage limit. Flight profiles mix hover, cruise and full-throttle time.
- **Heat**: motor cooling from prop wash and bell rotation; steady hover temperature and the full-throttle temperature over time.

## Accuracy

`src/engine/__tests__/bench.test.ts` replays 21 published thrust tables (T-Motor MN3508, MN4006, MN4014, MN5008, MN6007 II, F60 Pro V, Velox V2207 V2, F90). Current at a given thrust is within about 3% on average over 81 part-throttle rows. Full-throttle thrust is within about 7%, and reads high for 5-inch tri-blade props.

Parts marked *Estimated* in the app (most ESCs and batteries, some prop masses) use typical values. Replace them with datasheet or measured numbers when you have them.

## Layout

```
src/engine/     physics model, types, bench replay (no React)
src/data/       parts library, bench data, generated prop fits
src/components/ UI pieces (fields, SVG line chart, drone drawing)
src/state.ts    editable build, presets, build -> engine config
src/worker.ts   runs the analysis off the main thread
scripts/        calibration
```
