import { MeshStandardMaterial } from 'three';

/** Scene colours. Orange is only ever information; teal is only ever funds. */
export const C = {
  background: '#f4f3f0',
  ground: '#eceae5',
  deck: '#ffffff',
  funds: '#e3e8ea',
  navy: '#14233f',
  navySoft: '#2b3d5e',
  white: '#fbfbfa',
  stone: '#d3d6da',
  ghost: '#c3c8cf',
  orange: '#ec5b0b',
  teal: '#00919c',
  blue: '#2f55c8',
  green: '#1b8a55',
  red: '#cf3434',
  amber: '#b67308',
};

const std = (color: string, o: Partial<ConstructorParameters<typeof MeshStandardMaterial>[0]> = {}) =>
  new MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.04, ...o });

/** Shared across every node, so the whole scene uses a handful of materials. */
export const M = {
  ground: std(C.ground, { roughness: 0.95 }),
  deck: std(C.deck, { roughness: 0.85 }),
  funds: std(C.funds, { roughness: 0.9 }),
  navy: std(C.navy, { roughness: 0.45 }),
  navySoft: std(C.navySoft, { roughness: 0.5 }),
  white: std(C.white),
  stone: std(C.stone),
  orange: std(C.orange, { roughness: 0.5 }),
  teal: std(C.teal, { roughness: 0.5 }),
  blue: std(C.blue, { roughness: 0.5 }),
  glass: std('#ffffff', { transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false }),
  ghost: std(C.ghost, { transparent: true, opacity: 0.5, depthWrite: false }),
  ghostSolid: std('#dfe2e6', { transparent: true, opacity: 0.8 }),
};
