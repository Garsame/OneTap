import { RoundedBox } from '@react-three/drei';
import { useMemo, useRef } from 'react';
import { type Group, LatheGeometry, Shape, Vector2 } from 'three';
import { wallet, type WalletId } from './data';
import { signTexture, tiled, useScene, type V3 } from './kit';

/** One building for each wallet, each from an idea a Somali audience knows. All stand on the same 2 x 2 base. */
const Mat = ({ c, r = 0.65, m = 0, e }: { c: string; r?: number; m?: number; e?: number }) => <meshStandardMaterial color={c} roughness={r} metalness={m} emissive={c} emissiveIntensity={e ?? 0} />;
const Box = ({ s, p, c, r, m, e, rot }: { s: V3; p: V3; c: string; r?: number; m?: number; e?: number; rot?: V3 }) => <mesh position={p} rotation={rot} castShadow receiveShadow><boxGeometry args={s} /><Mat c={c} r={r} m={m} e={e} /></mesh>;

function Windows({ w, h, x, y, z, cols, rows }: { w: number; h: number; x: number; y: number; z: number; cols: number; rows: number }) {
  const tex = useMemo(() => tiled(128, 128, cols, rows, (c) => { c.fillStyle = '#33475f'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#ffe2ab'; c.fillRect(20, 18, 88, 84); c.fillStyle = '#f7cf86'; c.fillRect(20, 64, 88, 38); }), [cols, rows]);
  return <mesh position={[x, y, z]}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.35} roughness={0.25} /></mesh>;
}

function Mast({ colour }: { colour: string }) {
  const rings = useRef<Group>(null);
  useScene((t) => rings.current?.children.forEach((r, i) => { const k = (t * 0.55 + i / 3) % 1; r.scale.setScalar(0.15 + k * 0.6); ((r as unknown as { material: { opacity: number } }).material).opacity = 0.75 * (1 - k); }));
  return (
    <>
      <Box s={[1.25, 0.62, 0.85]} p={[0, 0.31, -0.1]} c="#e9ece8" /><Windows w={1.05} h={0.28} x={0} y={0.36} z={0.327} cols={5} rows={1} /><Box s={[1.33, 0.07, 0.93]} p={[0, 0.65, -0.1]} c={colour} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => <mesh key={i} position={[a * 0.13, 1.5, -0.1 + b * 0.13]} rotation={[-b * 0.055, 0, a * 0.055]} castShadow><cylinderGeometry args={[0.018, 0.024, 1.75, 8]} /><Mat c="#c93a2c" m={0.4} r={0.4} /></mesh>)}
      {[0.85, 1.15, 1.45, 1.75, 2.05, 2.3].map((y, i) => <group key={y}>{[0, 1].map((k) => <mesh key={k} position={[0, y, -0.1]} rotation={[0, (k * Math.PI) / 2, i % 2 ? 0.45 : -0.45]} castShadow><boxGeometry args={[0.42 - i * 0.05, 0.022, 0.022]} /><Mat c={i % 2 ? '#f4f4f0' : '#c93a2c'} /></mesh>)}</group>)}
      {[0, 2.1, 4.2].map((a) => <mesh key={a} position={[Math.sin(a) * 0.14, 2.28, -0.1 + Math.cos(a) * 0.14]} rotation-y={a} castShadow><boxGeometry args={[0.09, 0.36, 0.035]} /><Mat c="#fafaf7" /></mesh>)}
      <mesh position={[0, 2.62, -0.1]}><sphereGeometry args={[0.045, 16, 12]} /><Mat c={colour} e={1.4} /></mesh>
      <group ref={rings} position={[0, 2.35, -0.1]}>{[0, 1, 2].map((i) => <mesh key={i} rotation-x={Math.PI / 2}><torusGeometry args={[1, 0.018, 8, 48]} /><meshBasicMaterial color={colour} transparent depthWrite={false} /></mesh>)}</group>
    </>
  );
}

function Gold() {
  const bar = useMemo(() => { const s = new Shape(); s.moveTo(-0.17, 0); s.lineTo(0.17, 0); s.lineTo(0.12, 0.19); s.lineTo(-0.12, 0.19); return s; }, []);
  const spots: V3[] = [];
  for (let l = 0; l < 4; l++) for (let i = 0; i < 4 - l; i++) for (const z of [0, 1]) spots.push([(i - (3 - l) / 2) * 0.37, 0.42 + l * 0.2, 0.33 - z * 0.62]);
  return (
    <>
      <RoundedBox args={[1.75, 0.4, 1.45]} radius={0.05} position={[0, 0.2, 0]} castShadow receiveShadow><Mat c="#2b2312" r={0.35} m={0.3} /></RoundedBox>
      <Windows w={1.4} h={0.2} x={0} y={0.18} z={0.731} cols={7} rows={1} />
      {spots.map((p, i) => <mesh key={i} position={[p[0], p[1], p[2] - 0.28]} castShadow receiveShadow><extrudeGeometry args={[bar, { depth: 0.56, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }]} /><Mat c="#e8b339" m={0.92} r={0.24} /></mesh>)}
    </>
  );
}

function Hills({ colour }: { colour: string }) {
  const hill = useMemo(() => new LatheGeometry([[0, 1.5], [0.06, 1.48], [0.14, 1.32], [0.28, 0.92], [0.46, 0.48], [0.72, 0.14], [0.84, 0]].map(([x, y]) => new Vector2(x, y)), 11), []);
  return (
    <>
      {[[-0.42, 1], [0.45, 0.94]].map(([x, s]) => <mesh key={x} geometry={hill} position={[x, 0, -0.35]} scale={[s * 0.82, s * 1.18, s * 0.82]} castShadow receiveShadow><meshStandardMaterial color="#b98357" roughness={0.95} flatShading /></mesh>)}
      <RoundedBox args={[1.5, 0.62, 0.55]} radius={0.04} position={[0, 0.31, 0.5]} castShadow receiveShadow><Mat c="#f3f6fa" /></RoundedBox>
      <Windows w={1.3} h={0.3} x={0} y={0.36} z={0.777} cols={6} rows={1} /><Box s={[1.58, 0.07, 0.62]} p={[0, 0.65, 0.5]} c={colour} />
      {[-0.55, 0.55].map((x) => <mesh key={x} position={[x, 0.83, 0.5]} castShadow><cylinderGeometry args={[0.02, 0.02, 0.32, 8]} /><Mat c="#d6dde6" /></mesh>)}
    </>
  );
}

function Lighthouse({ colour }: { colour: string }) {
  const beam = useRef<Group>(null);
  useScene((t) => { if (beam.current) beam.current.rotation.y = t * 0.9; });
  return (
    <>
      {([[-0.5, 1.75, 0.62], [0.05, 1.25, 0.5], [-0.85, 1.05, 0.4]] as const).map(([x, h, r]) => <mesh key={x} position={[x, h / 2, -0.4]} rotation-y={x * 3} castShadow receiveShadow><coneGeometry args={[r, h, 7]} /><meshStandardMaterial color="#7f7a96" roughness={0.95} flatShading /></mesh>)}
      <mesh position={[-0.5, 1.6, -0.4]} rotation-y={-1.5}><coneGeometry args={[0.13, 0.34, 7]} /><meshStandardMaterial color="#f5f5fa" flatShading /></mesh>
      <Box s={[1.1, 0.48, 0.55]} p={[-0.3, 0.24, 0.5]} c="#f1f0f8" /><Windows w={0.95} h={0.24} x={-0.3} y={0.27} z={0.777} cols={4} rows={1} /><Box s={[1.17, 0.06, 0.62]} p={[-0.3, 0.5, 0.5]} c={colour} />
      {[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[0.62, 0.16 + i * 0.3, 0.45]} castShadow><cylinderGeometry args={[0.175 - i * 0.016, 0.19 - i * 0.016, 0.3, 24]} /><Mat c={i % 2 ? '#fbfbff' : colour} /></mesh>)}
      <mesh position={[0.62, 1.62, 0.45]}><cylinderGeometry args={[0.09, 0.09, 0.18, 20]} /><Mat c="#ffe9a8" e={1.6} /></mesh><mesh position={[0.62, 1.79, 0.45]} castShadow><coneGeometry args={[0.15, 0.16, 20]} /><Mat c={colour} /></mesh>
      <group ref={beam} position={[0.62, 1.62, 0.45]}><mesh position={[0.65, 0, 0]} rotation-z={Math.PI / 2}><coneGeometry args={[0.2, 1.2, 20, 1, true]} /><meshBasicMaterial color="#ffeeb8" transparent opacity={0.22} depthWrite={false} side={2} /></mesh></group>
    </>
  );
}

function Bank({ colour, deep }: { colour: string; deep: string }) {
  const roof = useMemo(() => { const s = new Shape(); s.moveTo(-0.98, 0); s.lineTo(0.98, 0); s.lineTo(0, 0.44); return s; }, []);
  return (
    <>
      {[0, 1, 2].map((i) => <Box key={i} s={[1.95 - i * 0.12, 0.08, 1.35 - i * 0.12]} p={[0, 0.04 + i * 0.08, 0]} c="#ece4dc" />)}
      <Box s={[1.45, 1.05, 0.75]} p={[0, 0.76, -0.12]} c={deep} /><Box s={[0.34, 0.68, 0.04]} p={[0, 0.58, 0.27]} c="#e0b86b" m={0.7} r={0.3} />
      {[-0.72, -0.43, 0.43, 0.72].map((x) => <group key={x} position={[x, 0, 0.42]}><mesh position-y={0.76} castShadow><cylinderGeometry args={[0.075, 0.09, 1.0, 20]} /><Mat c="#fbf7f2" /></mesh><Box s={[0.23, 0.05, 0.23]} p={[0, 0.27, 0]} c="#fbf7f2" /><Box s={[0.23, 0.05, 0.23]} p={[0, 1.27, 0]} c="#fbf7f2" /></group>)}
      <Box s={[1.95, 0.13, 1.25]} p={[0, 1.36, 0]} c="#ece4dc" /><mesh position={[0, 1.43, -0.6]} castShadow><extrudeGeometry args={[roof, { depth: 1.2, bevelEnabled: false }]} /><Mat c={colour} /></mesh>
      <mesh position={[0, 1.58, 0.62]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.1, 0.1, 0.03, 28]} /><Mat c="#e0b86b" m={0.8} r={0.25} /></mesh>
    </>
  );
}

function Pocket({ colour, deep }: { colour: string; deep: string }) {
  const { shape, cloth, seam } = useMemo(() => {
    const draw = (k: number) => { const s = new Shape(); s.moveTo(-0.86 * k, 1.45 * k); s.lineTo(0.86 * k, 1.45 * k); s.lineTo(0.86 * k, 0.5); s.quadraticCurveTo(0.8 * k, 0.16, 0, 0.02); s.quadraticCurveTo(-0.8 * k, 0.16, -0.86 * k, 0.5); return s; };
    const cloth = tiled(128, 128, 3.2, 3.2, (c) => { c.fillStyle = colour; c.fillRect(0, 0, 128, 128); for (let i = -128; i < 256; i += 6) { c.strokeStyle = i % 12 ? 'rgb(255 255 255 / .13)' : 'rgb(10 25 50 / .2)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 128, 128); c.stroke(); } });
    const pts = draw(0.92).getPoints(20), seam: [number, number, number][] = [];
    for (let i = 1; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], len = a.distanceTo(b), n = Math.max(1, Math.round(len / 0.09)); for (let j = 0; j < n; j++) seam.push([a.x + ((b.x - a.x) * (j + 0.5)) / n, a.y + ((b.y - a.y) * (j + 0.5)) / n, Math.atan2(b.y - a.y, b.x - a.x)]); }
    return { shape: draw(1), cloth, seam };
  }, [colour]);
  return (
    <>
      <mesh position={[0, 0.03, -0.02]} castShadow receiveShadow><extrudeGeometry args={[shape, { depth: 0.4, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 4 }]} /><meshStandardMaterial map={cloth} roughness={0.95} /></mesh>
      <Box s={[1.55, 0.03, 0.26]} p={[0, 1.52, 0.18]} c="#0f1b2b" />
      <RoundedBox args={[1.9, 0.24, 0.6]} radius={0.05} position={[0, 1.38, 0.18]} castShadow><meshStandardMaterial map={cloth} color="#cddcf0" roughness={0.95} /></RoundedBox>
      {seam.map(([x, y, a], i) => <mesh key={i} position={[x, y + 0.03, 0.445]} rotation-z={a}><boxGeometry args={[0.055, 0.016, 0.012]} /><Mat c="#f0b45c" /></mesh>)}
      {[-0.8, 0.8].map((x) => <mesh key={x} position={[x, 1.38, 0.49]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.055, 0.055, 0.04, 20]} /><Mat c="#d08a4a" m={0.85} r={0.3} /></mesh>)}
      <group position={[0.2, 1.78, 0.14]} rotation-z={-0.13}><RoundedBox args={[0.52, 0.95, 0.07]} radius={0.03} castShadow><Mat c="#161c28" r={0.3} m={0.6} /></RoundedBox><mesh position={[0, 0, 0.038]}><planeGeometry args={[0.46, 0.87]} /><Mat c={deep} e={0.9} /></mesh></group>
      {[[-0.42, 1.68], [-0.62, 1.62]].map(([x, y]) => <mesh key={x} position={[x, y, 0.16]} rotation={[Math.PI / 2, 0, x]} castShadow><cylinderGeometry args={[0.2, 0.2, 0.05, 32]} /><Mat c="#1fa9b4" m={0.5} r={0.3} /></mesh>)}
    </>
  );
}

function CoinTower({ colour }: { colour: string }) {
  const stacks: [number, number, number, number][] = [[-0.36, -0.12, 0.42, 13], [0.42, -0.3, 0.38, 9], [0.36, 0.42, 0.34, 5]];
  const edge = useMemo(() => tiled(128, 32, 10, 1, (c) => { c.fillStyle = '#d9925a'; c.fillRect(0, 0, 128, 32); c.fillStyle = '#a8602f'; for (let i = 0; i < 128; i += 16) c.fillRect(i, 0, 6, 32); }), []);
  return (
    <>
      {stacks.map(([x, z, r, n]) => Array.from({ length: n }, (_, i) => <mesh key={`${x}${i}`} position={[x + Math.sin(i * 2.3 + x) * 0.018, 0.07 + i * 0.135, z + Math.cos(i * 1.7) * 0.018]} castShadow receiveShadow><cylinderGeometry args={[r, r, 0.122, 40]} /><meshStandardMaterial attach="material-0" map={edge} metalness={0.75} roughness={0.35} /><Mat2 c={i === n - 1 ? colour : '#d9925a'} i={1} /><Mat2 c="#b06c3a" i={2} /></mesh>))}
      {stacks.map(([x, z, r, n]) => <mesh key={x} position={[x, 0.07 + n * 0.135 - 0.07, z]} rotation-x={Math.PI / 2}><torusGeometry args={[r * 0.78, 0.016, 8, 40]} /><Mat c="#f7d9c2" m={0.6} r={0.3} /></mesh>)}
      <Box s={[0.72, 0.44, 0.42]} p={[-0.5, 0.22, 0.66]} c="#fbf0f6" /><Windows w={0.6} h={0.22} x={-0.5} y={0.25} z={0.876} cols={3} rows={1} /><Box s={[0.78, 0.05, 0.48]} p={[-0.5, 0.46, 0.66]} c={colour} />
    </>
  );
}
const Mat2 = ({ c, i }: { c: string; i: number }) => <meshStandardMaterial attach={`material-${i}`} color={c} metalness={0.7} roughness={0.32} />;

export function Landmark({ id, at = [0, 0, 0], yaw = 0, scale = 1, sign = true }: { id: WalletId; at?: V3; yaw?: number; scale?: number; sign?: boolean }) {
  const { colour, deep } = wallet(id);
  return (
    <group position={at} rotation-y={yaw} scale={scale}>
      <mesh position-y={0.03} receiveShadow castShadow><cylinderGeometry args={[1.32, 1.4, 0.1, 48]} /><Mat c="#f2efe9" /></mesh>
      <mesh position-y={0.085}><torusGeometry args={[1.3, 0.02, 8, 64]} /><Mat c={colour} e={0.5} /></mesh>
      <group position-y={0.08}>
        {id === 'evc' && <Mast colour={colour} />}{id === 'edahab' && <Gold />}{id === 'zaad' && <Hills colour={colour} />}{id === 'sahal' && <Lighthouse colour={colour} />}
        {id === 'premier' && <Bank colour={colour} deep={deep} />}{id === 'jeeb' && <Pocket colour={colour} deep={deep} />}{id === 'ebesa' && <CoinTower colour={colour} />}
      </group>
      {sign && <group position={[0, 0.22, 1.32]}><Box s={[1.36, 0.36, 0.06]} p={[0, 0, 0]} c={deep} /><mesh position-z={0.032}><planeGeometry args={[1.3, 0.325]} /><meshBasicMaterial map={signTexture(id)} toneMapped={false} /></mesh></group>}
    </group>
  );
}

/** OneTap: a round desk with a ring that answers a tap. It handles messages, so it is orange and holds no coins. */
export function Hub({ at = [0, 0, 0], scale = 1, pulse }: { at?: V3; scale?: number; pulse?: (t: number) => number }) {
  const rings = useRef<Group>(null), top = useRef<Group>(null);
  useScene((t) => {
    const p = pulse?.(t) ?? 0;
    rings.current?.children.forEach((r, i) => { const k = (t * 0.5 + i / 3) % 1; r.scale.setScalar(0.35 + k * 0.9); ((r as unknown as { material: { opacity: number } }).material).opacity = (1 - k) * (0.25 + 0.65 * p); });
    if (top.current) { top.current.rotation.y = Math.sin(t * 0.5) * 0.25; top.current.position.y = 1.5 + Math.sin(t * 1.3) * 0.03; }
  });
  return (
    <group position={at} scale={scale}>
      <mesh position-y={0.06} receiveShadow castShadow><cylinderGeometry args={[1.25, 1.35, 0.14, 64]} /><Mat c="#101e38" r={0.35} m={0.25} /></mesh>
      <mesh position-y={0.32} castShadow><cylinderGeometry args={[0.72, 0.95, 0.42, 64]} /><Mat c="#1a2b4a" r={0.3} m={0.35} /></mesh>
      <mesh position-y={0.535} rotation-x={Math.PI / 2}><torusGeometry args={[0.7, 0.03, 12, 80]} /><Mat c="#ff6a1a" e={1.1} /></mesh>
      <group ref={rings} position-y={0.6}>{[0, 1, 2].map((i) => <mesh key={i} rotation-x={Math.PI / 2}><torusGeometry args={[1, 0.02, 8, 64]} /><meshBasicMaterial color="#ff7a2a" transparent depthWrite={false} toneMapped={false} /></mesh>)}</group>
      <group ref={top} position-y={1.5}><RoundedBox args={[1.5, 0.42, 0.1]} radius={0.05} castShadow><Mat c="#101e38" r={0.35} m={0.3} /></RoundedBox>{[0, Math.PI].map((r) => <mesh key={r} rotation-y={r} position-z={r ? -0.054 : 0.054}><planeGeometry args={[1.42, 0.355]} /><meshBasicMaterial map={signTexture('onetap')} toneMapped={false} /></mesh>)}</group>
      <mesh position-y={0.95} castShadow><cylinderGeometry args={[0.035, 0.05, 0.75, 16]} /><Mat c="#8d97a8" m={0.8} r={0.3} /></mesh>
    </group>
  );
}
