import type { Motor } from '../engine/types';

const TM = 'https://store.tmotor.com';
const tm = (url: string) => ({ verified: true, note: 'T-Motor datasheet', url });
const est = (note: string, url?: string) => ({ verified: false, note, url });

// Camera and heavy-lift motors first, FPV after. "rm" is the published phase-to-phase resistance.
export const MOTORS: Motor[] = [
  { id: 'tm-mn3508-380', name: 'MN3508 380KV', brand: 'T-Motor', kv: 380, rm: 0.205, i0: 0.4, v0: 10, m: 103, imax: 14, sd: 35, cells: [3, 6], src: tm(`${TM}/goods-354-MN3508.html`) },
  { id: 'tm-mn3508-580', name: 'MN3508 580KV', brand: 'T-Motor', kv: 580, rm: 0.11, i0: 0.4, v0: 10, m: 103, imax: 18, sd: 35, cells: [3, 4], src: tm(`${TM}/goods-354-MN3508.html`) },
  { id: 'tm-mn3508-700', name: 'MN3508 700KV', brand: 'T-Motor', kv: 700, rm: 0.072, i0: 0.5, v0: 10, m: 104, imax: 23, sd: 35, cells: [3, 4], src: tm(`${TM}/goods-354-MN3508.html`) },
  { id: 'tm-mn4006-380', name: 'MN4006 380KV Antigravity', brand: 'T-Motor', kv: 380, rm: 0.194, i0: 0.3, v0: 22, m: 68, imax: 16, sd: 40, cells: [4, 6], src: tm(`${TM}/product/mn4006-kv380-motor-antigravity-type.html`) },
  { id: 'tm-mn4014-330', name: 'MN4014 330KV', brand: 'T-Motor', kv: 330, rm: 0.085, i0: 1.1, v0: 10, m: 171, imax: 25, sd: 40, cells: [4, 8], src: tm(`${TM}/product/mn4014-kv330-motor-navigator-type.html`) },
  { id: 'tm-mn5008-170', name: 'MN5008 170KV Antigravity', brand: 'T-Motor', kv: 170, rm: 0.27, i0: 0.4, v0: 22, m: 128, imax: 15, sd: 50, cells: [6, 12], src: tm(`${TM}/goods.php?id=999`) },
  { id: 'tm-mn5008-340', name: 'MN5008 340KV Antigravity', brand: 'T-Motor', kv: 340, rm: 0.055, i0: 0.9, v0: 22, m: 135, imax: 35, sd: 50, cells: [6, 6], src: tm(`${TM}/goods.php?id=999`) },
  { id: 'tm-mn5008-400', name: 'MN5008 400KV Antigravity', brand: 'T-Motor', kv: 400, rm: 0.05, i0: 1.1, v0: 22, m: 132, imax: 35, sd: 50, cells: [6, 6], src: tm(`${TM}/goods.php?id=999`) },
  { id: 'tm-mn6007ii-160', name: 'MN6007 II 160KV Antigravity', brand: 'T-Motor', kv: 160, rm: 0.178, i0: 0.5, v0: 18, m: 159, imax: 23.7, sd: 60, cells: [12, 12], src: tm(`${TM}/goods.php?id=1113`) },
  { id: 'tm-mn6007ii-320', name: 'MN6007 II 320KV Antigravity', brand: 'T-Motor', kv: 320, rm: 0.0475, i0: 1.0, v0: 18, m: 161, imax: 44.2, sd: 60, cells: [6, 6], src: tm(`${TM}/goods.php?id=1113`) },
  { id: 'ss-x2212-980', name: 'X2212 980KV', brand: 'SunnySky', kv: 980, rm: 0.092, i0: 0.6, v0: 10, m: 57, imax: 26, sd: 22, cells: [3, 4], src: { verified: true, note: 'SunnySky spec sheet (via retailer)', url: 'https://rcdrone.top/products/sunnysky-motor' } },
  { id: 'ss-x2212-1250', name: 'X2212 1250KV', brand: 'SunnySky', kv: 1250, rm: 0.054, i0: 0.8, v0: 10, m: 59, imax: 35, sd: 22, cells: [3, 4], src: { verified: true, note: 'SunnySky spec sheet (via retailer)', url: 'https://rcdrone.top/products/sunnysky-motor' } },
  { id: 'tm-f90-1300', name: 'F90 2806.5 1300KV', brand: 'T-Motor', kv: 1300, rm: 0.076, i0: 0.95, v0: 10, m: 46.6, imax: 45.1, sd: 28, cells: [5, 6], src: tm(`${TM}/goods.php?id=1064`) },
  { id: 'tm-f90-1500', name: 'F90 2806.5 1500KV', brand: 'T-Motor', kv: 1500, rm: 0.062, i0: 1.2, v0: 10, m: 46.7, imax: 47.4, sd: 28, cells: [5, 6], src: tm(`${TM}/goods.php?id=1064`) },
  { id: 'tm-v2207v2-1750', name: 'Velox V2207 V2 1750KV', brand: 'T-Motor', kv: 1750, rm: 0.059, i0: 1.1, v0: 10, m: 35.1, imax: 36.6, sd: 22, cells: [5, 6], src: tm('https://www.ligpower.com/product/v2207-v2-fpv-motor.html') },
  { id: 'tm-v2207v2-1950', name: 'Velox V2207 V2 1950KV', brand: 'T-Motor', kv: 1950, rm: 0.05, i0: 1.3, v0: 10, m: 35.2, imax: 45.8, sd: 22, cells: [5, 6], src: tm('https://www.ligpower.com/product/v2207-v2-kv1950-fpv-motor.html') },
  { id: 'tm-v2207v2-2550', name: 'Velox V2207 V2 2550KV', brand: 'T-Motor', kv: 2550, rm: 0.043, i0: 1.9, v0: 10, m: 34.3, imax: 38.6, sd: 22, cells: [4, 4], src: tm('https://www.ligpower.com/product/v2207-v2-fpv-motor.html') },
  { id: 'tm-f60prov-1950', name: 'F60 Pro V 1950KV', brand: 'T-Motor', kv: 1950, rm: 0.052, i0: 1.1, v0: 10, m: 33.9, imax: 49.3, sd: 22, cells: [6, 6], src: est('Kv, idle current, mass and peak current from T-Motor; resistance estimated from the similar Velox V2207 V2', `${TM}/goods.php?id=1217`) },
];
