import type { Battery } from '../engine/types';

const est = (note: string) => ({ verified: false, note });
const pack = 'Capacity and C rating from the maker; mass and resistance are typical values, check your pack.';
const cell = 'Capacity and rated current from the cell maker; resistance and mass from independent cell tests (approximate).';

// LiPo packs first (fixed S/P), then single cells used to build Li-ion packs.
export const BATTERIES: Battery[] = [
  { id: 'tattu-6s-10000', name: '6S 10000mAh 25C', brand: 'Tattu', chem: 'lipo', cellOnly: false, s: 6, p: 1, mah: 10000, ir: 3, m: 1350, c: 25, src: est(pack) },
  { id: 'tattu-6s-16000', name: '6S 16000mAh 15C', brand: 'Tattu', chem: 'lipo', cellOnly: false, s: 6, p: 1, mah: 16000, ir: 2.5, m: 1950, c: 15, src: est(pack) },
  { id: 'tattu-6s-22000', name: '6S 22000mAh 25C', brand: 'Tattu', chem: 'lipo', cellOnly: false, s: 6, p: 1, mah: 22000, ir: 2, m: 2600, c: 25, src: est(pack) },
  { id: 'tattu-12s-16000', name: '12S 16000mAh 15C', brand: 'Tattu', chem: 'lipo', cellOnly: false, s: 12, p: 1, mah: 16000, ir: 2.5, m: 3900, c: 15, src: est(pack) },
  { id: 'tattu-4s-5200', name: '4S 5200mAh 35C', brand: 'Tattu', chem: 'lipo', cellOnly: false, s: 4, p: 1, mah: 5200, ir: 4, m: 470, c: 35, src: est(pack) },
  { id: 'gens-6s-5000', name: '6S 5000mAh 45C', brand: 'Gens Ace', chem: 'lipo', cellOnly: false, s: 6, p: 1, mah: 5000, ir: 4, m: 740, c: 45, src: est(pack) },
  { id: 'gens-3s-2200', name: '3S 2200mAh 25C', brand: 'Gens Ace', chem: 'lipo', cellOnly: false, s: 3, p: 1, mah: 2200, ir: 9, m: 185, c: 25, src: est(pack) },
  { id: 'gens-4s-3300', name: '4S 3300mAh 45C', brand: 'Gens Ace', chem: 'lipo', cellOnly: false, s: 4, p: 1, mah: 3300, ir: 6, m: 350, c: 45, src: est(pack) },
  { id: 'tattu-rline-6s-1300', name: 'R-Line 6S 1300mAh 150C', brand: 'Tattu', chem: 'lipo', cellOnly: false, s: 6, p: 1, mah: 1300, ir: 6, m: 215, c: 150, src: est(pack) },
  { id: 'cnhl-6s-1300', name: 'Black 6S 1300mAh 100C', brand: 'CNHL', chem: 'lipo', cellOnly: false, s: 6, p: 1, mah: 1300, ir: 7, m: 225, c: 100, src: est(pack) },
  { id: 'molicel-p42a', name: 'P42A 21700 cell', brand: 'Molicel', chem: 'liion', cellOnly: true, s: 6, p: 2, mah: 4200, ir: 16, m: 70, c: 45, src: est(cell) },
  { id: 'molicel-p45b', name: 'P45B 21700 cell', brand: 'Molicel', chem: 'liion', cellOnly: true, s: 6, p: 2, mah: 4500, ir: 13, m: 70, c: 50, src: est(cell) },
  { id: 'samsung-40t', name: 'INR21700-40T cell', brand: 'Samsung', chem: 'liion', cellOnly: true, s: 6, p: 2, mah: 4000, ir: 16, m: 67, c: 35, src: est(cell) },
  { id: 'sony-vtc6', name: 'VTC6 18650 cell', brand: 'Sony/Murata', chem: 'liion', cellOnly: true, s: 4, p: 2, mah: 3000, ir: 24, m: 46.5, c: 20, src: est(cell) },
];
