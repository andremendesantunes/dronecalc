import type { Esc } from '../engine/types';

const est = (note: string) => ({ verified: false, note });
const rating = 'Current rating and cell range from the maker; on-resistance and mass are typical estimates.';

export const ESCS: Esc[] = [
  { id: 'tm-air20', name: 'Air 20A', brand: 'T-Motor', ch: 1, imax: 20, m: 11, r: 4, cells: [3, 4], src: est(rating) },
  { id: 'tm-air40', name: 'Air 40A', brand: 'T-Motor', ch: 1, imax: 40, m: 24, r: 3, cells: [3, 6], src: est(rating) },
  { id: 'tm-flame60', name: 'Flame 60A 12S', brand: 'T-Motor', ch: 1, imax: 60, m: 74, r: 2.5, cells: [6, 12], src: est(rating) },
  { id: 'hw-xrotor40', name: 'XRotor 40A', brand: 'Hobbywing', ch: 1, imax: 40, m: 26, r: 3, cells: [3, 6], src: est(rating) },
  { id: 'hw-platinum60', name: 'Platinum 60A V4', brand: 'Hobbywing', ch: 1, imax: 60, m: 63, r: 2, cells: [3, 6], src: est(rating) },
  { id: 'tm-f55a4in1', name: 'F55A Pro II 4-in-1', brand: 'T-Motor', ch: 4, imax: 55, m: 16, r: 2, cells: [3, 6], src: est(rating) },
  { id: 'sb-bls50a', name: 'BLS 50A 4-in-1', brand: 'SpeedyBee', ch: 4, imax: 50, m: 13, r: 2.5, cells: [3, 6], src: est(rating) },
  { id: 'generic-30a', name: 'Generic 30A', brand: 'Generic', ch: 1, imax: 30, m: 25, r: 5, cells: [2, 4], src: est('Typical BLHeli 30A single ESC.') },
];
