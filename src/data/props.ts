import type { Prop } from '../engine/types';
import { PROP_FITS } from './propFits';
import { PROP_GEOMETRY } from './propGeometry';

export const PROPS: Prop[] = PROP_GEOMETRY.map((g) => {
  const fit = PROP_FITS[g.id];
  const massNote = g.massEst ? ' Mass is an estimate.' : '';
  return {
    id: g.id, name: g.name, brand: g.brand, d: g.d, p: g.p, b: g.b, m: g.m,
    ...(fit ? { ct: fit.ct, cp: fit.cp, ex: fit.ex, ey: fit.ey } : {}),
    src: fit
      ? { verified: true, note: `Thrust and power fitted to ${fit.rows} bench-test rows.${massNote}` }
      : { verified: false, note: `No bench data: thrust and power estimated from diameter, pitch and blade count.${massNote}` },
  };
});
