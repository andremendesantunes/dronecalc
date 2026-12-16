// Propeller geometry and mass. Coefficients are merged in props.ts from fits to bench data.
export interface PropGeometry { id: string; name: string; brand: string; d: number; p: number; b: number; m: number; url?: string; massEst?: boolean }

export const PROP_GEOMETRY: PropGeometry[] = [
  { id: 'tm-p11x3.7', name: 'P11×3.7 carbon', brand: 'T-Motor', d: 11, p: 3.7, b: 2, m: 9, massEst: true },
  { id: 'tm-p12x4', name: 'P12×4 carbon', brand: 'T-Motor', d: 12, p: 4, b: 2, m: 11, massEst: true },
  { id: 'tm-p13x4.4', name: 'P13×4.4 carbon', brand: 'T-Motor', d: 13, p: 4.4, b: 2, m: 13, massEst: true },
  { id: 'tm-p14x4.8', name: 'P14×4.8 carbon', brand: 'T-Motor', d: 14, p: 4.8, b: 2, m: 15, massEst: true },
  { id: 'tm-p15x5', name: 'P15×5 carbon', brand: 'T-Motor', d: 15, p: 5, b: 2, m: 17, massEst: true },
  { id: 'tm-p16x5.4', name: 'P16×5.4 carbon', brand: 'T-Motor', d: 16, p: 5.4, b: 2, m: 19, massEst: true },
  { id: 'tm-p17x5.8', name: 'P17×5.8 carbon', brand: 'T-Motor', d: 17, p: 5.8, b: 2, m: 22, massEst: true },
  { id: 'tm-p18x6.1', name: 'P18×6.1 carbon', brand: 'T-Motor', d: 18, p: 6.1, b: 2, m: 25, massEst: true },
  { id: 'tm-p21x6.3', name: 'P21×6.3 carbon', brand: 'T-Motor', d: 21, p: 6.3, b: 2, m: 38, massEst: true },
  { id: 'tm-p22x6.6', name: 'P22×6.6 carbon', brand: 'T-Motor', d: 22, p: 6.6, b: 2, m: 44, massEst: true },
  { id: 'dji-9450', name: '9450 self-tightening', brand: 'DJI', d: 9.4, p: 5, b: 2, m: 13, massEst: true },
  { id: 'gf-1045', name: '1045 plastic', brand: 'Gemfan', d: 10, p: 4.5, b: 2, m: 11, massEst: true },
  { id: 'apc-10x4.5mr', name: '10×4.5 MR', brand: 'APC', d: 10, p: 4.5, b: 2, m: 14, massEst: true },
  { id: 'hq-7x4x3', name: '7×4×3', brand: 'HQProp', d: 7, p: 4, b: 3, m: 7.4, massEst: true },
  { id: 'gf-7042', name: '7042 two-blade', brand: 'Gemfan', d: 7, p: 4.2, b: 2, m: 5.3, massEst: true },
  { id: 'tm-t5147', name: 'T5147 tri-blade', brand: 'T-Motor', d: 5.1, p: 4.7, b: 3, m: 4.2, massEst: true },
  { id: 'gf-51466', name: 'Hurricane 51466', brand: 'Gemfan', d: 5.1, p: 4.66, b: 3, m: 4.4, massEst: true },
  { id: 'tm-t5143s', name: 'T5143S tri-blade', brand: 'T-Motor', d: 5.1, p: 4.3, b: 3, m: 4.6, massEst: true },
  { id: 'hq-5x4.3x3', name: '5×4.3×3 V1S', brand: 'HQProp', d: 5, p: 4.3, b: 3, m: 4.3, massEst: true },
];
