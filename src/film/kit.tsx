import { useFrame } from '@react-three/fiber';
import { createContext, use, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { CanvasTexture, Color, type Group, type InstancedMesh, LinearFilter, type Mesh, type MeshStandardMaterial, Object3D, QuadraticBezierCurve3, RepeatWrapping, type Sprite, SRGBColorSpace, Vector3 } from 'three';
import { drawOneTap, drawSign, H, paint, type Screen, W } from './screens';
import { wallet, type WalletId } from './data';

export type V3 = [number, number, number];
export const vec = (p: V3) => new Vector3(...p);
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** 0 before `a`, 1 after `b`, smooth between. */
export const ramp = (t: number, a: number, b: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k); };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** The time inside the current scene. Everything in the film is a function of it. */
export interface Clock { local: number; sceneId: string; /** Time in the whole film. */ film?: number }
const ClockContext = createContext<{ current: Clock }>({ current: { local: 0, sceneId: '' } });
export const ClockProvider = ({ clock, children }: { clock: { current: Clock }; children: ReactNode }) => <ClockContext value={clock}>{children}</ClockContext>;
export function useScene(fn: (t: number, film: number) => void) {
  const clock = use(ClockContext);
  useFrame(() => fn(clock.current.local, clock.current.film ?? 0));
}

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas'); el.width = w; el.height = h;
  const c = el.getContext('2d')!; draw(c);
  const t = new CanvasTexture(el); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** A phone with a working screen. `screen` is read on every frame and repainted only when it changes. */
export const PHONE = { w: 0.078, h: 0.164 };
export function useScreen(screen: (t: number) => Screen) {
  const { tex, c } = useMemo(() => { const el = document.createElement('canvas'); el.width = W; el.height = H; const t = new CanvasTexture(el); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearFilter; t.generateMipmaps = false; return { tex: t, c: el.getContext('2d')! }; }, []);
  const key = useRef('');
  useScene((t) => { const s = screen(t), k = JSON.stringify(s); if (k !== key.current) { key.current = k; paint(c, s); tex.needsUpdate = true; } });
  useEffect(() => { const again = () => { key.current = ''; }; document.fonts?.ready.then(again); return () => tex.dispose(); }, [tex]);
  return tex;
}
const rounded = (w: number, h: number, r: number) => { const s: [number, number][] = []; for (const [cx, cy, a] of [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180], [w / 2 - r, -h / 2 + r, 270]]) for (let i = 0; i <= 6; i++) { const q = ((a + i * 15) * Math.PI) / 180; s.push([cx + Math.cos(q) * r, cy + Math.sin(q) * r]); } return s; };
export function PhoneModel({ screen, scale = 1, brightness = 1 }: { screen: (t: number) => Screen; scale?: number; brightness?: number }) {
  const tex = useScreen(screen);
  const { body, glass } = useMemo(() => phoneShapes(), []);
  return (
    <group scale={scale}>
      <mesh geometry={body} position={[0, 0, -0.0045]} castShadow><meshStandardMaterial color="#1b2130" metalness={0.75} roughness={0.32} /></mesh>
      <mesh geometry={glass} position={[0, 0, 0.0047]}><meshBasicMaterial map={tex} toneMapped={false} color={new Color(brightness, brightness, brightness)} /></mesh>
      <group position={[0.022, 0.058, -0.0062]}>{[0, 1].map((i) => <mesh key={i} position={[0, -i * 0.02, 0]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.0075, 0.0075, 0.003, 20]} /><meshStandardMaterial color="#05070c" metalness={0.6} roughness={0.15} /></mesh>)}</group>
    </group>
  );
}
import { ExtrudeGeometry, Shape, ShapeGeometry } from 'three';
let shapes: { body: ExtrudeGeometry; glass: ShapeGeometry } | undefined;
function phoneShapes() {
  if (shapes) return shapes;
  const make = (w: number, h: number, r: number) => { const s = new Shape(); rounded(w, h, r).forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const body = new ExtrudeGeometry(make(PHONE.w - 0.002, PHONE.h - 0.002, 0.01), { depth: 0.0065, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 2 });
  const gw = PHONE.w - 0.004, gh = PHONE.h - 0.004, glass = new ShapeGeometry(make(gw, gh, 0.0085));
  const p = glass.getAttribute('position'), uv = glass.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / gw + 0.5, p.getY(i) / gh + 0.5);
  return (shapes = { body, glass });
}

/** A flat label that always faces the audience. */
export function Tag({ lines, at, size = 0.32, tone = 'light', show }: { lines: string[]; at: V3; size?: number; tone?: 'light' | 'dark' | 'teal' | 'orange' | 'good'; show?: (t: number) => number }) {
  const ref = useRef<Sprite>(null);
  const text = lines.join('\n');
  const { tex, ratio } = useMemo(() => {
    const ls = text.split('\n'), f = (i: number) => `${i ? 500 : 650} ${i ? 38 : 56}px "IBM Plex Sans Variable", "Segoe UI", sans-serif`;
    const probe = document.createElement('canvas').getContext('2d')!;
    const w = Math.ceil(Math.max(...ls.map((l, i) => { probe.font = f(i); return probe.measureText(l).width; })) + 72), h = 92 + (ls.length - 1) * 50;
    const [bg, a, b] = { light: ['#ffffff', '#0f1c34', '#5d687c'], dark: ['#101e38', '#ffffff', '#c9d2e2'], teal: ['#00828c', '#ffffff', '#d9f3f5'], orange: ['#d14f08', '#ffffff', '#ffe6d6'], good: ['#17794a', '#ffffff', '#dcf3e5'] }[tone];
    const t = canvasTexture(w, h, (c) => { c.fillStyle = bg; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 24); c.fill(); c.textAlign = 'center'; ls.forEach((l, i) => { c.font = f(i); c.fillStyle = i ? b : a; c.fillText(l, w / 2, 64 + i * 50); }); });
    return { tex: t, ratio: w / h };
  }, [text, tone]);
  useEffect(() => () => tex.dispose(), [tex]);
  const height = size * (1 + (lines.length - 1) * 0.55);
  useScene((t) => { const s = ref.current; if (!s) return; const k = show ? show(t) : 1; s.visible = k > 0.01; s.material.opacity = k; s.scale.set(height * ratio * (0.9 + 0.1 * k), height * (0.9 + 0.1 * k), 1); });
  return <sprite ref={ref} position={at} renderOrder={10}><spriteMaterial map={tex} transparent depthTest={false} toneMapped={false} /></sprite>;
}

export const arcOf = (a: V3, b: V3, lift: number) => { const m = vec(a).lerp(vec(b), 0.5); m.y = Math.max(a[1], b[1]) + lift; return new QuadraticBezierCurve3(vec(a), m, vec(b)); };

/** A connection. Dashed, because every one of them is proposed. */
export function Link({ a, b, lift = 0.6, lit, colour = '#ec5b0b', size = 1 }: { a: V3; b: V3; lift?: number; lit?: (t: number) => number; colour?: string; size?: number }) {
  const mesh = useRef<InstancedMesh>(null), mat = useRef<MeshStandardMaterial>(null);
  const key = JSON.stringify([a, b, lift, size]);
  const n = useMemo(() => Math.max(6, Math.round(arcOf(a, b, lift).getLength() / (0.2 * size))), [key]); // eslint-disable-line
  useEffect(() => { const m = mesh.current; if (!m) return; const c = arcOf(a, b, lift), o = new Object3D(); for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; o.position.copy(c.getPointAt(u)); o.lookAt(o.position.clone().add(c.getTangentAt(u))); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }, [key, n]); // eslint-disable-line
  const on = useMemo(() => new Color(colour), [colour]), off = useMemo(() => new Color('#8d97a8'), []);
  useScene((t) => { const k = lit?.(t) ?? 0; mat.current?.color.copy(off).lerp(on, k); mat.current?.emissive.copy(on).multiplyScalar(k * 0.7); });
  return <instancedMesh ref={mesh} args={[undefined, undefined, n]}><boxGeometry args={[0.035 * size, 0.035 * size, 0.11 * size]} /><meshStandardMaterial ref={mat} roughness={0.5} /></instancedMesh>;
}

const coinFace = () => canvasTexture(256, 256, (c) => { c.fillStyle = '#19aab5'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#d8f6f8'; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 100, 0, 7); c.stroke(); c.fillStyle = '#f2feff'; c.font = '700 150px "IBM Plex Sans Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 128, 138); });
let coinTex: CanvasTexture | undefined;
/** Coins flying along an arc. They are the money, so they are teal and never pass through OneTap. */
export function Coins({ a, b, lift = 0.9, from, to, count = 10, size = 0.16 }: { a: V3; b: V3; lift?: number; from: number; to: number; count?: number; size?: number }) {
  const mesh = useRef<InstancedMesh>(null), o = useMemo(() => new Object3D(), []);
  const curve = useMemo(() => arcOf(a, b, lift), [JSON.stringify([a, b, lift])]); // eslint-disable-line
  coinTex ??= coinFace();
  useScene((t) => {
    const m = mesh.current; if (!m) return;
    const span = (to - from) * 0.55, gap = (to - from - span) / Math.max(1, count - 1);
    for (let i = 0; i < count; i++) {
      const k = (t - from - i * gap) / span, on = k > 0 && k < 1, e = clamp(k);
      const u = e * e * (3 - 2 * e);
      o.position.copy(curve.getPoint(u)); o.position.x += Math.sin(i * 2.4) * 0.05; o.position.z += Math.cos(i * 1.7) * 0.05;
      o.rotation.set(Math.PI / 2, 0, i + t * 3.2 + e * 5); o.scale.setScalar(on ? size * Math.min(1, e * 8, (1 - e) * 8) : 0.0001); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true; m.visible = t > from - 0.1 && t < to + 0.1;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false} castShadow>
      <cylinderGeometry args={[1, 1, 0.22, 32]} />
      <meshStandardMaterial attach="material-0" color="#0f8f99" metalness={0.55} roughness={0.3} />
      <meshStandardMaterial attach="material-1" map={coinTex} metalness={0.25} roughness={0.35} emissive="#0a6d75" emissiveIntensity={0.35} />
      <meshStandardMaterial attach="material-2" map={coinTex} metalness={0.25} roughness={0.35} emissive="#0a6d75" emissiveIntensity={0.35} />
    </instancedMesh>
  );
}

/** A message: an orange card that flies and faces the audience. */
export function Message({ lines, a, b, lift = 0.8, from, to, size = 0.5 }: { lines: string[]; a: V3; b: V3; lift?: number; from: number; to: number; size?: number }) {
  const g = useRef<Group>(null), trail = useRef<InstancedMesh>(null), o = useMemo(() => new Object3D(), []);
  const curve = useMemo(() => arcOf(a, b, lift), [JSON.stringify([a, b, lift])]); // eslint-disable-line
  const text = lines.join('\n');
  const tex = useMemo(() => canvasTexture(640, 400, (c) => {
    c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(4, 4, 632, 392, 34); c.fill(); c.fillStyle = '#ec5b0b'; c.beginPath(); c.roundRect(4, 4, 632, 92, [34, 34, 0, 0]); c.fill();
    c.fillStyle = '#fff'; c.font = '650 46px "IBM Plex Sans Variable", sans-serif'; c.fillText('Message', 38, 67); c.lineWidth = 6; c.strokeStyle = '#fff'; c.strokeRect(540, 32, 58, 38); c.beginPath(); c.moveTo(540, 34); c.lineTo(569, 56); c.lineTo(598, 34); c.stroke();
    text.split('\n').forEach((l, i) => { let s = i ? 48 : 62; c.fillStyle = i ? '#3e4a61' : '#0f1c34'; do c.font = `${i ? 500 : 700} ${s--}px "IBM Plex Sans Variable", sans-serif`; while (c.measureText(l).width > 570); c.fillText(l, 38, 184 + i * 72); });
  }), [text]);
  useEffect(() => () => tex.dispose(), [tex]);
  useScene((t) => {
    const k = (t - from) / (to - from), e = ramp(t, from, to);
    if (g.current) { g.current.visible = k > -0.12 && k < 1.06; g.current.position.copy(curve.getPoint(e)); const s = size * ramp(k, -0.12, 0.05) * (1 - ramp(k, 0.97, 1.06)); g.current.scale.setScalar(Math.max(0.001, s)); }
    const m = trail.current; if (!m) return; m.visible = k > 0 && k < 1.2;
    for (let i = 0; i < 14; i++) { const u = clamp(e - i * 0.022); o.position.copy(curve.getPoint(u)); o.scale.setScalar(k > 0 ? size * 0.09 * (1 - i / 14) * (1 - ramp(k, 1, 1.2)) + 0.0001 : 0.0001); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <group ref={g}><sprite renderOrder={11} scale={[1.6, 1, 1]}><spriteMaterial map={tex} transparent toneMapped={false} depthTest={false} /></sprite></group>
      <instancedMesh ref={trail} args={[undefined, undefined, 14]} frustumCulled={false}><sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#ff7a2a" toneMapped={false} /></instancedMesh>
    </>
  );
}

const signs = new Map<string, CanvasTexture>();
export function signTexture(id: WalletId | 'onetap') {
  let t = signs.get(id);
  if (!t) signs.set(id, (t = canvasTexture(1024, 256, (c) => {
    c.fillStyle = id === 'onetap' ? '#101e38' : wallet(id).colour; c.fillRect(0, 0, 1024, 256);
    if (id === 'onetap') drawOneTap(c, 140, 128, 84); else drawSign(c, id, 140, 128, 84, false);
    const name = id === 'onetap' ? 'OneTap' : wallet(id).name; let s = 150; c.fillStyle = '#fff'; do c.font = `700 ${s--}px "IBM Plex Sans Variable", "Segoe UI", sans-serif`; while (c.measureText(name).width > 730); c.textBaseline = 'middle'; c.fillText(name, 262, 136);
  })));
  return t;
}
/** Paint the signs again once the typeface has loaded. */

export const tiled = (w: number, h: number, rx: number, ry: number, draw: (c: CanvasRenderingContext2D) => void) => { const t = canvasTexture(w, h, draw); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); return t; };
export const shadowed = (m: Mesh | Group | null) => { m?.traverse((o) => { if ((o as Mesh).isMesh) { o.castShadow = o.receiveShadow = true; } }); };
