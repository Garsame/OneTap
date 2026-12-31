import { RoundedBox } from '@react-three/drei';
import { useEffect, useMemo, useRef } from 'react';
import { BackSide, CatmullRomCurve3, Color, DoubleSide, type InstancedMesh, Object3D, PlaneGeometry, TubeGeometry, Vector3 } from 'three';
import { canvasTexture, tiled, type V3 } from './kit';

const rand = (seed: number) => { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };

export function Sky({ top, middle, low }: { top: string; middle: string; low: string }) {
  const tex = useMemo(() => canvasTexture(16, 512, (c) => { const g = c.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, top); g.addColorStop(0.36, middle); g.addColorStop(0.5, low); g.addColorStop(1, low); c.fillStyle = g; c.fillRect(0, 0, 16, 512); }), [top, middle, low]);
  useEffect(() => () => tex.dispose(), [tex]);
  return <mesh scale={60}><sphereGeometry args={[1, 32, 24]} /><meshBasicMaterial map={tex} side={BackSide} fog={false} toneMapped={false} depthWrite={false} /></mesh>;
}

export function Ground({ colour, spot, size = 45, rough = 0.95 }: { colour: string; spot?: string; size?: number; rough?: number }) {
  const tex = useMemo(() => tiled(256, 256, size, size, (c) => { c.fillStyle = colour; c.fillRect(0, 0, 256, 256); const r = rand(3), k = new Color(spot ?? colour).getStyle(); for (let i = 0; i < 420; i++) { c.globalAlpha = 0.05 + r() * 0.13; c.fillStyle = i % 2 ? k : '#fff'; c.fillRect(r() * 256, r() * 256, 2 + r() * 10, 2 + r() * 5); } }), [colour, spot, size]);
  return <mesh rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[size, 64]} /><meshStandardMaterial map={tex} roughness={rough} /></mesh>;
}
/** Paving that everyone in a transfer scene stands on. */
export function Plaza({ r = 5, a = '#efe9de', b = '#e3dacb' }: { r?: number; a?: string; b?: string }) {
  const tex = useMemo(() => tiled(256, 256, r * 1.1, r * 1.1, (c) => { c.fillStyle = a; c.fillRect(0, 0, 256, 256); c.fillStyle = b; c.fillRect(0, 0, 128, 128); c.fillRect(128, 128, 128, 128); c.strokeStyle = 'rgb(90 70 50 / .18)'; c.lineWidth = 3; c.strokeRect(0, 0, 128, 128); c.strokeRect(128, 128, 128, 128); }), [r, a, b]);
  return <mesh position-y={0.015} rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[r, 80]} /><meshStandardMaterial map={tex} roughness={0.8} /></mesh>;
}

const leaf = (() => { let g: PlaneGeometry | undefined; return () => { if (g) return g; g = new PlaneGeometry(0.1, 1, 4, 10); const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const u = p.getY(i) + 0.5, w = Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.08)); p.setXYZ(i, p.getX(i) * w * 1.5, u * (1 - 0.18 * u), 0.55 * u * u + Math.abs(p.getX(i)) * -0.5); } g.computeVertexNormals(); return g; }; })();
export function Plant({ at, scale = 1, pot = '#c9724a', leaves = 16, seed = 1 }: { at: V3; scale?: number; pot?: string; leaves?: number; seed?: number }) {
  const list = useMemo(() => { const r = rand(seed); return Array.from({ length: leaves }, (_, i) => ({ yaw: i * 2.4, tilt: 0.1 + r() * 0.65, s: 0.6 + r() * 0.5, c: ['#3f7d45', '#2f6a3b', '#5a9450'][i % 3] })); }, [leaves, seed]);
  return (
    <group position={at} scale={scale}>
      <mesh position-y={0.17} castShadow receiveShadow><cylinderGeometry args={[0.2, 0.14, 0.34, 28]} /><meshStandardMaterial color={pot} roughness={0.85} /></mesh>
      <mesh position-y={0.33}><cylinderGeometry args={[0.18, 0.18, 0.03, 24]} /><meshStandardMaterial color="#4a3527" roughness={1} /></mesh>
      {list.map((l, i) => <group key={i} position-y={0.33} rotation-y={l.yaw}><mesh geometry={leaf()} rotation-x={l.tilt} scale={l.s} castShadow><meshStandardMaterial color={l.c} side={DoubleSide} roughness={0.7} /></mesh></group>)}
    </group>
  );
}
export function Palm({ at, height = 4, lean = 0.4, seed = 1 }: { at: V3; height?: number; lean?: number; seed?: number }) {
  const { trunk, fronds } = useMemo(() => { const c = new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(lean * 0.35, height * 0.45, 0), new Vector3(lean, height, 0)]); const r = rand(seed); return { trunk: new TubeGeometry(c, 14, 0.085, 9), fronds: Array.from({ length: 13 }, (_, i) => ({ yaw: (i / 13) * 6.283 + r() * 0.3, tilt: 0.75 + r() * 0.75, s: 1.5 + r() * 0.5 })) }; }, [height, lean, seed]);
  return (
    <group position={at}>
      <mesh geometry={trunk} castShadow><meshStandardMaterial color="#8a6a4a" roughness={1} flatShading /></mesh>
      <group position={[lean, height, 0]}>{fronds.map((f, i) => <group key={i} rotation-y={f.yaw}><mesh geometry={leaf()} rotation-x={f.tilt} scale={[f.s * 2.3, f.s, f.s]} castShadow><meshStandardMaterial color={i % 2 ? '#4a8648' : '#3a7440'} side={DoubleSide} roughness={0.8} /></mesh></group>)}</group>
    </group>
  );
}
export function Acacia({ at, scale = 1 }: { at: V3; scale?: number }) {
  return (
    <group position={at} scale={scale}>
      {[[0, 0, 0, 1.4, 0], [0.18, 1.25, 0, 0.9, -0.6], [-0.2, 1.25, 0, 0.9, 0.6]].map(([x, y, z, h, r], i) => <mesh key={i} position={[x, y + h / 2, z]} rotation-z={r} castShadow><cylinderGeometry args={[0.045, 0.075, h, 8]} /><meshStandardMaterial color="#6b4d35" roughness={1} /></mesh>)}
      {[[0, 2.25, 0, 1.3], [-0.65, 2.1, 0.2, 0.9], [0.7, 2.12, -0.1, 0.95]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} scale={[r, 0.2, r]} castShadow><icosahedronGeometry args={[1, 2]} /><meshStandardMaterial color="#6f8a45" roughness={1} flatShading /></mesh>)}
    </group>
  );
}

/** A low town of whitewashed houses. */
export function Town({ count = 70, inner = 13, outer = 26, from = Math.PI * 0.9, to = Math.PI * 2.1, seed = 4, night = false, tints = ['#f4efe6', '#e9dcc8', '#f8f5ef', '#dfcdb6', '#cfe0e4'] }: { count?: number; inner?: number; outer?: number; from?: number; to?: number; seed?: number; night?: boolean; tints?: string[] }) {
  const ref = useRef<InstancedMesh>(null);
  const tex = useMemo(() => canvasTexture(128, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.fillStyle = night ? '#ffd98c' : '#6d7f92'; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if (!night || (x + y * 2) % 4) c.fillRect(16 + x * 38, 18 + y * 38, 18, 22); }), [night]);
  const glow = useMemo(() => canvasTexture(128, 128, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#ffce73'; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if ((x + y * 2) % 4) c.fillRect(16 + x * 38, 18 + y * 38, 18, 22); }), []);
  const key = tints.join();
  useEffect(() => {
    const m = ref.current; if (!m) return; const r = rand(seed), o = new Object3D(), c = new Color();
    for (let i = 0; i < count; i++) { const a = from + (to - from) * r(), d = inner + (outer - inner) * r(), h = 0.7 + r() * r() * 3.2, w = 0.9 + r() * 1.4; o.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d); o.rotation.y = -a + (r() - 0.5) * 0.5; o.scale.set(w, h, 0.9 + r() * 1.3); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(key.split(',')[i % tints.length])); }
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [count, inner, outer, from, to, seed, key, tints.length]);
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} receiveShadow><boxGeometry /><meshStandardMaterial map={tex} roughness={0.9} emissiveMap={glow} emissive="#ffffff" emissiveIntensity={night ? 0.9 : 0} /></instancedMesh>;
}
export const Sea = ({ at = [0, -0.02, -30], colour = '#2f9fb5', size = [120, 40] }: { at?: V3; colour?: string; size?: [number, number] }) => <mesh position={[at[0], 0.02, at[2]]} rotation-x={-Math.PI / 2}><planeGeometry args={size} /><meshStandardMaterial color={colour} roughness={0.18} metalness={0.25} /></mesh>;
export const Mountains = ({ colour = '#9b8b86', far = 32, high = 7, seed = 2, n = 13 }: { colour?: string; far?: number; high?: number; seed?: number; n?: number }) => { const r = rand(seed); return <>{Array.from({ length: n }, (_, i) => { const a = Math.PI * (1.02 + (0.96 * i) / (n - 1)), h = high * (0.55 + r() * 0.6), w = 4 + r() * 4; return <mesh key={i} position={[Math.cos(a) * far, h / 2 - 0.2, Math.sin(a) * far]} rotation-y={r() * 6}><coneGeometry args={[w, h, 6]} /><meshStandardMaterial color={colour} flatShading roughness={1} /></mesh>; })}</>; };
export function Boat({ at, yaw = 0, colour = '#e6e9ee' }: { at: V3; yaw?: number; colour?: string }) {
  return <group position={at} rotation-y={yaw}><mesh position-y={0.25} scale={[1.6, 0.4, 0.45]} castShadow><sphereGeometry args={[1, 20, 10, 0, 6.3, Math.PI / 2, Math.PI / 2]} /><meshStandardMaterial color={colour} side={DoubleSide} /></mesh><mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.03, 0.03, 2, 6]} /><meshStandardMaterial color="#6b4d35" /></mesh><mesh position={[0.42, 1.25, 0]} rotation-z={0.12}><coneGeometry args={[0.7, 1.6, 3, 1]} /><meshStandardMaterial color="#fff7ea" side={DoubleSide} /></mesh></group>;
}
export function Stall({ at, yaw = 0, awning, goods }: { at: V3; yaw?: number; awning: [string, string]; goods: string[] }) {
  const tex = useMemo(() => tiled(64, 8, 5, 1, (c) => { c.fillStyle = awning[0]; c.fillRect(0, 0, 32, 8); c.fillStyle = awning[1]; c.fillRect(32, 0, 32, 8); }), [awning]);
  return (
    <group position={at} rotation-y={yaw}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow><boxGeometry args={[2.4, 0.9, 0.8]} /><meshStandardMaterial color="#a87b50" roughness={0.9} /></mesh>
      {[-1.15, 1.15].map((x) => <mesh key={x} position={[x, 1.15, -0.35]} castShadow><boxGeometry args={[0.06, 2.3, 0.06]} /><meshStandardMaterial color="#7d5736" /></mesh>)}
      <mesh position={[0, 2.25, 0.15]} rotation-x={0.32} castShadow><boxGeometry args={[2.7, 0.04, 1.4]} /><meshStandardMaterial map={tex} roughness={0.9} /></mesh>
      {goods.map((g, i) => <group key={i} position={[-0.95 + (i * 1.9) / Math.max(1, goods.length - 1), 0.93, 0.12]}><mesh castShadow><cylinderGeometry args={[0.2, 0.15, 0.1, 18]} /><meshStandardMaterial color="#c9a06a" roughness={1} /></mesh>{[[0, 0], [0.09, 0.03], [-0.09, 0.02], [0.02, -0.09], [0, 0.09], [0.03, 0]].map(([x, z], k) => <mesh key={k} position={[x, k === 5 ? 0.17 : 0.09, z]} castShadow><sphereGeometry args={[0.07, 14, 10]} /><meshStandardMaterial color={g} roughness={0.55} /></mesh>)}</group>)}
    </group>
  );
}

/** Axmed's living room. */
export function Room() {
  const floor = useMemo(() => tiled(512, 512, 3, 3, (c) => { const r = rand(8); for (let i = 0; i < 8; i++) { c.fillStyle = ['#b98a5c', '#b1804f', '#c09466', '#aa7a4c'][Math.floor(r() * 4)]; c.fillRect(0, i * 64, 512, 64); for (let k = 0; k < 14; k++) { c.fillStyle = `rgb(80 45 20 / ${0.04 + r() * 0.08})`; c.fillRect(0, i * 64 + r() * 60, 512, 1 + r() * 2); } c.fillStyle = 'rgb(50 28 12 / .45)'; c.fillRect(0, i * 64, 512, 2); c.fillRect(r() * 512, i * 64, 2, 64); } }), []);
  const rug = useMemo(() => canvasTexture(512, 384, (c) => { c.fillStyle = '#8c2f39'; c.fillRect(0, 0, 512, 384); c.strokeStyle = '#f0d9b0'; c.lineWidth = 8; c.strokeRect(20, 20, 472, 344); c.lineWidth = 3; c.strokeRect(40, 40, 432, 304); for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) { const X = 86 + x * 68, Y = 84 + y * 72; c.fillStyle = (x + y) % 2 ? '#f0d9b0' : '#1f4b66'; c.beginPath(); c.moveTo(X, Y - 24); c.lineTo(X + 24, Y); c.lineTo(X, Y + 24); c.lineTo(X - 24, Y); c.fill(); c.fillStyle = '#8c2f39'; c.fillRect(X - 6, Y - 6, 12, 12); } }), []);
  const art = useMemo(() => canvasTexture(400, 300, (c) => { c.fillStyle = '#f6e6c8'; c.fillRect(0, 0, 400, 300); c.fillStyle = '#f0a050'; c.beginPath(); c.arc(290, 105, 42, 0, 7); c.fill(); c.fillStyle = '#2f8a9b'; c.fillRect(0, 190, 400, 110); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(130, 90); c.lineTo(130, 205); c.lineTo(65, 205); c.fill(); c.beginPath(); c.moveTo(140, 70); c.lineTo(140, 205); c.lineTo(215, 205); c.fill(); c.fillStyle = '#6b3f25'; c.beginPath(); c.moveTo(50, 212); c.lineTo(230, 212); c.lineTo(200, 240); c.lineTo(80, 240); c.fill(); }), []);
  const Wall = ({ s, p }: { s: V3; p: V3 }) => <mesh position={p} receiveShadow><boxGeometry args={s} /><meshStandardMaterial color="#efe3d2" roughness={0.95} /></mesh>;
  const Cushion = ({ p, c }: { p: V3; c: string }) => <RoundedBox args={[0.44, 0.44, 0.15]} radius={0.07} position={p} rotation={[-0.25, 0, 0.12]} castShadow><meshStandardMaterial color={c} roughness={1} /></RoundedBox>;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[14, 12]} /><meshStandardMaterial map={floor} roughness={0.55} /></mesh>
      <mesh position={[-0.1, 0.012, 0.3]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[3.6, 2.6]} /><meshStandardMaterial map={rug} roughness={1} /></mesh>
      <Wall s={[3.2, 3.4, 0.15]} p={[-3.4, 1.7, -2.6]} /><Wall s={[3.2, 0.75, 0.15]} p={[-0.2, 0.375, -2.6]} /><Wall s={[3.2, 0.7, 0.15]} p={[-0.2, 3.05, -2.6]} /><Wall s={[4.6, 3.4, 0.15]} p={[3.7, 1.7, -2.6]} />
      <Wall s={[0.15, 3.4, 9]} p={[-4.95, 1.7, 1.6]} /><Wall s={[0.15, 3.4, 9]} p={[5.4, 1.7, 1.6]} />
      {[[-1.75, 1.72, 0.09, 1.98], [1.35, 1.72, 0.09, 1.98], [-0.2, 1.72, 0.06, 1.98]].map(([x, y, w, h]) => <mesh key={x} position={[x, y, -2.55]} castShadow><boxGeometry args={[w, h, 0.12]} /><meshStandardMaterial color="#6d4a31" roughness={0.7} /></mesh>)}
      {[0.76, 2.69].map((y) => <mesh key={y} position={[-0.2, y, -2.53]} castShadow><boxGeometry args={[3.2, 0.08, 0.2]} /><meshStandardMaterial color="#6d4a31" roughness={0.7} /></mesh>)}
      {[-2.05, 1.65].map((x) => Array.from({ length: 6 }, (_, i) => <mesh key={`${x}${i}`} position={[x + (i - 2.5) * 0.1, 1.55, -2.42 + (i % 2) * 0.05]} castShadow><cylinderGeometry args={[0.055, 0.065, 2.7, 10]} /><meshStandardMaterial color="#f8f1e4" roughness={1} /></mesh>))}
      <group position={[2.75, 0, -1.85]}>
        <RoundedBox args={[2.3, 0.38, 0.9]} radius={0.09} position={[0, 0.32, 0]} castShadow receiveShadow><meshStandardMaterial color="#38616b" roughness={0.95} /></RoundedBox>
        <RoundedBox args={[2.3, 0.72, 0.26]} radius={0.1} position={[0, 0.66, -0.36]} castShadow receiveShadow><meshStandardMaterial color="#325760" roughness={0.95} /></RoundedBox>
        {[-1.1, 1.1].map((x) => <RoundedBox key={x} args={[0.24, 0.58, 0.92]} radius={0.09} position={[x, 0.42, 0]} castShadow><meshStandardMaterial color="#325760" roughness={0.95} /></RoundedBox>)}
        <Cushion p={[-0.65, 0.68, -0.1]} c="#d98a4f" /><Cushion p={[0.62, 0.68, -0.1]} c="#ead9bd" />
      </group>
      <group position={[2.6, 1.95, -2.5]}><mesh castShadow><boxGeometry args={[1.25, 0.95, 0.05]} /><meshStandardMaterial color="#5a3b26" /></mesh><mesh position-z={0.03}><planeGeometry args={[1.12, 0.82]} /><meshStandardMaterial map={art} roughness={0.9} /></mesh></group>
      <group position={[-3.05, 0, -1.75]}><RoundedBox args={[1.2, 0.72, 0.42]} radius={0.02} position={[0, 0.46, 0]} castShadow receiveShadow><meshStandardMaterial color="#8a5e3d" roughness={0.6} /></RoundedBox><group position={[0.3, 0.82, 0]}><mesh position-y={0.16} castShadow><cylinderGeometry args={[0.05, 0.09, 0.32, 20]} /><meshStandardMaterial color="#e9ddc9" /></mesh><mesh position-y={0.44}><cylinderGeometry args={[0.13, 0.2, 0.28, 28, 1, true]} /><meshStandardMaterial color="#ffe6bd" emissive="#ffca7a" emissiveIntensity={0.9} side={DoubleSide} /></mesh><pointLight position={[0, 0.45, 0.2]} intensity={1.6} distance={4} color="#ffcf8a" /></group></group>
      <Plant at={[-4.1, 0, -1.2]} scale={1.5} leaves={20} seed={3} /><Plant at={[1.25, 0, -2.1]} scale={0.9} pot="#e8dfd0" seed={5} />
      <group position={[0, -2.6, -12]}><Town count={46} inner={4} outer={17} seed={9} /></group><Palm at={[-1.4, -2.6, -7.5]} height={4.7} lean={0.5} /><Palm at={[1.3, -2.6, -9]} height={5.2} lean={-0.5} seed={6} />
    </group>
  );
}

/** Hodan's courtyard. */
export function Courtyard() {
  const door = useMemo(() => canvasTexture(256, 512, (c) => { c.fillStyle = '#1f8d8a'; c.fillRect(0, 0, 256, 512); c.strokeStyle = '#0f5f60'; c.lineWidth = 8; for (const x of [22, 138]) for (const y of [28, 188, 348]) { c.strokeRect(x, y, 96, 134); c.beginPath(); c.moveTo(x + 48, y + 22); c.lineTo(x + 78, y + 67); c.lineTo(x + 48, y + 112); c.lineTo(x + 18, y + 67); c.closePath(); c.stroke(); } }), []);
  const flowers = useMemo(() => { const r = rand(12); return Array.from({ length: 90 }, () => { const a = r(); return { p: [-3.7 + a * 2.7 + (r() - 0.5) * 0.5, 2.35 + Math.sin(a * 5) * 0.3 + (r() - 0.4) * 0.75, -1.95 + r() * 0.3] as V3, s: 0.05 + r() * 0.07, c: r() > 0.32 ? (r() > 0.5 ? '#c92f78' : '#e0559a') : '#3f7d45' }; }); }, []);
  return (
    <group>
      <Ground colour="#e2cfae" spot="#b89a70" /><Plaza r={4.6} a="#eadfca" b="#d9c7a8" />
      <mesh position={[0, 1.4, -2.3]} receiveShadow castShadow><boxGeometry args={[11, 2.8, 0.3]} /><meshStandardMaterial color="#fbf6ec" roughness={0.95} /></mesh><mesh position={[0, 2.84, -2.3]} castShadow><boxGeometry args={[11.2, 0.12, 0.44]} /><meshStandardMaterial color="#e6d8c0" /></mesh>
      <mesh position={[1.75, 1.12, -2.13]}><planeGeometry args={[1.1, 2.24]} /><meshStandardMaterial map={door} roughness={0.6} /></mesh><mesh position={[1.75, 1.18, -2.15]}><boxGeometry args={[1.32, 2.42, 0.03]} /><meshStandardMaterial color="#d9b98a" /></mesh>
      {flowers.map((f, i) => <mesh key={i} position={f.p} castShadow={i % 3 === 0}><icosahedronGeometry args={[f.s, 0]} /><meshStandardMaterial color={f.c} roughness={0.9} flatShading /></mesh>)}
      <group position={[-1.9, 0, -1.6]}><mesh position-y={0.42} castShadow receiveShadow><boxGeometry args={[1.7, 0.07, 0.45]} /><meshStandardMaterial color="#8a5e3d" /></mesh>{[-0.7, 0.7].map((x) => <mesh key={x} position={[x, 0.2, 0]} castShadow><boxGeometry args={[0.08, 0.4, 0.4]} /><meshStandardMaterial color="#5f4029" /></mesh>)}</group>
      <Plant at={[0.75, 0, -1.75]} scale={1.15} seed={7} /><Plant at={[3.1, 0, -1.6]} scale={1.6} pot="#2f7f83" leaves={20} seed={4} /><Plant at={[-3.2, 0, -1.5]} scale={1.2} pot="#d9a441" seed={8} />
      <Palm at={[3.8, 0, -4]} height={5} lean={-0.5} /><Palm at={[-3.4, 0, -4.4]} height={5.6} lean={0.6} seed={5} /><Town count={36} inner={9} outer={20} seed={3} />
    </group>
  );
}
