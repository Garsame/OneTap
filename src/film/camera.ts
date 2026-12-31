import { Vector3 } from 'three';
import { clamp, type V3 } from './kit';
import { angleOf, DIVE, MATCH, RING, SETS, visit } from './sets';

/** Where the camera is and what it looks at, for each set, in that set's own time. `cut` starts a new shot. */
export interface Key { t: number; at: V3; to: V3; fov?: number; cut?: boolean }
/** Eye heights of the two people whose phones we look into. */
const AXMED = 1.703, HODAN = 1.4748;
/** Looking straight at the glass from where the holder's eyes would be. */
const glass = (eye: number, d: number, low = 0): Pick<Key, 'at' | 'to'> => { const n = new Vector3(0, 0.74, -0.67).normalize(), c = new Vector3(0.035, eye - 0.43, 0.38), up = new Vector3(0, 0.67, 0.74); c.addScaledVector(up, -low); const p = c.clone().addScaledVector(n, d); return { at: [p.x, p.y, p.z], to: [c.x, c.y, c.z] }; };
const ring = (i: number, r: number, y: number, off = 0): V3 => [Math.cos(angleOf(i) + off) * r, y, Math.sin(angleOf(i) + off) * r];

const transfer = (quick: boolean): Key[] => quick
  ? [
      { t: 0, at: [-1.2, 1.7, 5.6], to: [-2.2, 1.35, 0.4], fov: 32 }, { t: 2.2, at: [-0.7, 1.9, 6.4], to: [-1.5, 1.5, -0.4], fov: 34 },
      { t: 4.6, at: [-1.3, 2.4, 8], to: [-1.9, 1.75, -1.2], fov: 34 }, { t: 7.2, at: [0, 2.5, 9.4], to: [0, 1.7, -1], fov: 34 },
      { t: 9.6, at: [1.4, 2.2, 7.6], to: [2, 1.65, -0.8], fov: 34 }, { t: 11.6, at: [0.9, 1.75, 5.6], to: [2.05, 1.4, 0.4], fov: 32 }, { t: 15, at: [0.1, 2.5, 9.8], to: [0, 1.75, -0.8], fov: 34 },
    ]
  : [
      { t: 0, at: [0, 2.7, 10.6], to: [0, 1.7, -0.8], fov: 34 }, { t: 2.6, at: [-1.1, 2.1, 7.2], to: [-2.2, 1.6, -0.6], fov: 34 }, { t: 6.6, at: [-1.4, 2.3, 7.6], to: [-2.4, 1.8, -1], fov: 34 },
      { t: 8.2, at: [1.2, 2.3, 7.7], to: [2.2, 1.8, -1], fov: 34 }, { t: 11.4, at: [1, 1.95, 6.6], to: [2, 1.55, 0], fov: 33 }, { t: 13, at: [0, 2.6, 10], to: [0, 1.75, -0.8], fov: 34 }, { t: 15, at: [0, 2.6, 9.7], to: [0, 1.75, -0.8], fov: 34 },
    ];

export const KEYS: Record<string, Key[]> = {
  home: [
    { t: 0, at: [2.1, 1.5, 4.2], to: [-0.8, 1.1, -0.6], fov: 34 }, { t: 3.4, at: [1.1, 1.5, 3], to: [0, 1.15, 0], fov: 34 }, { t: 6, at: [0.55, 1.5, 1.95], to: [0.02, 1.36, 0.1], fov: 34 }, { t: 8.2, at: [0.42, 1.5, 1.75], to: [0.02, 1.38, 0.12], fov: 34 },
    { t: 9.6, at: [-0.62, 1.66, 0.62], to: [0.03, AXMED - 0.38, 0.3], fov: 42 }, { t: 11, ...glass(AXMED, 0.37), fov: 44 }, { t: 15.2, ...glass(AXMED, 0.34), fov: 43 }, { t: 21, ...glass(AXMED, 0.35), fov: 43 },
    { t: 24.2, ...glass(AXMED, 0.34, 0.012), fov: 42 }, { t: DIVE, ...glass(AXMED, 0.24, 0.02), fov: 34 },
    { t: DIVE, at: [1.1, 1.3, 4.4], to: [0, 1.5, 0], fov: 40, cut: true }, { t: MATCH + 0.4, at: [-0.8, 1.7, 6], to: [0, 1.5, 0], fov: 40 }, { t: 31.5, at: [0, 1.55, 6.5], to: [0, 1.5, 0], fov: 40 },
  ],
  ussd: [
    { t: 0, at: [-3.6, 1.6, 4.6], to: [-4.8, 1.25, 0.6], fov: 36 }, { t: 1.6, at: [-2.8, 2.2, 6.4], to: [-3.7, 1.9, 0], fov: 38 }, { t: 3.4, at: [-1.2, 2.9, 7.4], to: [-1.8, 2.3, 0], fov: 38 }, { t: 5.6, at: [0.9, 2.4, 6.2], to: [0.7, 1.9, 0], fov: 38 },
    { t: 8.2, at: [1.1, 2.6, 7], to: [1.3, 1.85, 0], fov: 38 }, { t: 10.6, at: [1.7, 3, 9], to: [2.6, 1.7, -0.1], fov: 38 }, { t: 14, at: [0.6, 3.5, 11.8], to: [0.5, 1.6, 0], fov: 38 },
  ],
  money: transfer(false), 'to-zaad': transfer(true), 'to-sahal': transfer(true), 'to-premier': transfer(true),
  receive: [
    { t: 0, at: [1.5, 1.4, 3.9], to: [0, 1.02, 0], fov: 34 }, { t: 1.6, at: [1, 1.38, 2.9], to: [0.05, 1.05, 0], fov: 34 }, { t: 3.2, at: [0.5, 1.4, 1.7], to: [0.04, 1.25, 0.12], fov: 34 },
    { t: 4, at: [-0.5, 1.56, 0.72], to: [0.03, 1.1, 0.33], fov: 41 }, { t: 5, ...glass(HODAN, 0.37), fov: 44 }, { t: 9.2, ...glass(HODAN, 0.34), fov: 43 },
    { t: 10.2, at: [0.75, 1.48, 0.95], to: [0.02, 1.3, 0.12], fov: 38 }, { t: 11, at: [0.62, 1.46, 1.75], to: [0.13, 1.33, 0.08], fov: 34 }, { t: 13, at: [0.55, 1.46, 1.95], to: [0.13, 1.33, 0.08], fov: 34 },
  ],
  seven: [
    { t: 0, at: [3.5, 7.4, 17], to: [0, 1, 0], fov: 36 }, ...Array.from({ length: 7 }, (_, i): Key[] => [
      { t: visit(i), at: ring(i + 0.05, 12.5, 2.2), to: ring(i + 0.14, RING - 0.2, 1.05), fov: 34 }, { t: visit(i) + 1.9, at: ring(i + 0.2, 12.2, 2.1), to: ring(i + 0.17, RING - 0.2, 1.05), fov: 34 },
    ]).flat(), { t: 26.5, at: ring(7.6, 17, 10), to: [0, 0.6, 0], fov: 36 },
  ],
  together: [{ t: 0, at: [0.7, 1.5, 13.4], to: [0, 1.15, 7.4], fov: 34 }, { t: 3.6, at: [0, 1.65, 13.7], to: [0, 1.15, 7.6], fov: 34 }, { t: 8, at: [0, 4.6, 17], to: [0, 1.5, 2.6], fov: 36 }, { t: 10, at: [0, 3.2, 15.2], to: [0, 1.35, 5.4], fov: 35 }, { t: 13, at: [0, 2.9, 14.8], to: [0, 1.3, 5.8], fov: 35 }],
};

/** Moments where the picture changes at once. A short fade covers them. */
export const CUTS = [...SETS.slice(1).map((s) => s.start), DIVE];
export const fadeAt = (t: number) => Math.max(0, ...CUTS.map((c) => 1 - Math.abs(t - c) / (t < c ? 0.4 : 0.55)));

/** While we look over a shoulder, whatever is right against the lens is left out of the picture. */
export const nearAt = (set: string, t: number) => { const [a, b] = set === 'home' ? [10, DIVE - 0.001] : set === 'receive' ? [4.4, 9.7] : [0, 0]; return b && t > a && t < b ? 0.17 : 0.03; };
/** 1 while a phone in a hand fills the picture. */
export const closeAt = (set: string, t: number) => { const r = (a: number, b: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); }; return set === 'home' ? (t < DIVE ? r(9.6, 11) : 0) : set === 'receive' ? r(3.8, 5) - r(9.3, 10.4) : 0; };
const at = new Vector3(), to = new Vector3();
export function shot(set: string, t: number) {
  const keys = KEYS[set];
  let i = 0; while (i < keys.length - 1 && keys[i + 1].t <= t) i++;
  const a = keys[i], b = keys[i + 1];
  if (!b || b.cut) return { at: at.set(...a.at), to: to.set(...a.to), fov: a.fov ?? 36 };
  const k = clamp((t - a.t) / Math.max(0.001, b.t - a.t));
  // Speed is carried through a key when the camera has somewhere to go on both sides, so moves flow into each other.
  const prev = a.cut ? undefined : keys[i - 1], next = keys[i + 2]?.cut ? undefined : keys[i + 2];
  const curve = (p0: number | undefined, p1: number, p2: number, p3: number | undefined) => {
    const span = b.t - a.t;
    const m1 = prev && p0 !== undefined ? tangent(p1 - p0, a.t - prev.t, p2 - p1, span) * span : 0;
    const m2 = next && p3 !== undefined ? tangent(p2 - p1, span, p3 - p2, next.t - b.t) * span : 0;
    const k2 = k * k, k3 = k2 * k;
    return (2 * k3 - 3 * k2 + 1) * p1 + (k3 - 2 * k2 + k) * m1 + (-2 * k3 + 3 * k2) * p2 + (k3 - k2) * m2;
  };
  for (const c of [0, 1, 2] as const) { at.setComponent(c, curve(prev?.at[c], a.at[c], b.at[c], next?.at[c])); to.setComponent(c, curve(prev?.to[c], a.to[c], b.to[c], next?.to[c])); }
  return { at, to, fov: curve(prev?.fov ?? 36, a.fov ?? 36, b.fov ?? 36, next?.fov ?? 36) };
}
/** Slope that never overshoots: zero when the direction turns round, otherwise the gentler average. */
function tangent(d1: number, t1: number, d2: number, t2: number) {
  const s1 = d1 / Math.max(0.001, t1), s2 = d2 / Math.max(0.001, t2);
  return s1 * s2 <= 0 ? 0 : (2 * s1 * s2) / (s1 + s2);
}
