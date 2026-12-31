import { Edges, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { createContext, useContext, useMemo, useRef, type ComponentType, type ReactNode } from 'react';
import { CatmullRomCurve3, ExtrudeGeometry, type Group, MathUtils, type Mesh, type MeshStandardMaterial, Shape, Vector2, Vector3 } from 'three';
import type { World } from '@/simulation/engine/types';
import { netObligation, OPENING_BALANCE } from '@/simulation/engine/world';
import { useSim } from '@/store/simulation';
import { useReducedMotion } from '@/hooks/useMedia';
import { C, M } from '../theme';
import { TextPlate } from '../scene/TextPlate';

/** The laboratory runs its own world, so its drawers and scales must not follow the main simulator. */
export const SceneWorld = createContext<World | null>(null);
function useWorld<T extends number>(pick: (w: World) => T): T {
  const own = useContext(SceneWorld);
  const main = useSim((s) => pick(s.world));
  return own ? pick(own) : main;
}

type V3 = [number, number, number];

function Box({ size, at, mat, r = 0.05, shadow = true }: { size: V3; at: V3; mat: MeshStandardMaterial; r?: number; shadow?: boolean }) {
  return <RoundedBox args={size} radius={Math.min(r, Math.min(...size) / 2.01)} smoothness={2} position={at} material={mat} castShadow={shadow} receiveShadow />;
}

/** A handset large enough to read as a wallet network rather than a single phone. */
function Wallet({ name, accent }: { name: string; accent: MeshStandardMaterial }) {
  return (
    <group>
      <Box size={[2.3, 0.24, 1.7]} at={[0, 0.12, 0]} mat={M.stone} />
      <group position={[0, 0.24, 0]} rotation-x={-0.1}>
        <Box size={[1.8, 3.5, 0.26]} at={[0, 1.78, 0]} mat={M.navy} r={0.13} />
        <mesh position={[0, 1.82, 0.136]} material={M.white}><planeGeometry args={[1.58, 3.05]} /></mesh>
        <mesh position={[0, 2.86, 0.14]} material={accent}><planeGeometry args={[1.58, 0.97]} /></mesh>
        <TextPlate text={name} width={1.4} height={0.44} position={[0, 2.88, 0.146]} color="#ffffff" weight={600} />
        {[1.96, 1.52, 1.08].map((y) => (
          <group key={y} position={[0, y, 0.142]}>
            <mesh position={[-0.56, 0, 0]} material={accent}><circleGeometry args={[0.1, 20]} /></mesh>
            <mesh position={[0.02, 0.05, 0]} material={M.navySoft}><planeGeometry args={[0.8, 0.07]} /></mesh>
            <mesh position={[-0.13, -0.08, 0]} material={M.stone}><planeGeometry args={[0.5, 0.05]} /></mesh>
          </group>
        ))}
        <mesh position={[0, 0.58, 0.142]} material={M.navy}><planeGeometry args={[1.2, 0.27]} /></mesh>
      </group>
    </group>
  );
}

const PEDIMENT = new ExtrudeGeometry(
  new Shape([new Vector2(-1.2, 0), new Vector2(1.2, 0), new Vector2(0, 0.62)]),
  { depth: 1.84, bevelEnabled: false },
);

function Bank({ ghost = false }: { ghost?: boolean }) {
  const wall = ghost ? M.ghostSolid : M.white;
  const trim = ghost ? M.ghost : M.navy;
  return (
    <group>
      <Box size={[2.9, 0.18, 2.3]} at={[0, 0.09, 0]} mat={ghost ? M.ghostSolid : M.stone} r={0.03} />
      <Box size={[2.6, 0.16, 2.0]} at={[0, 0.26, 0]} mat={wall} r={0.03} />
      <Box size={[2.0, 1.25, 1.2]} at={[0, 0.96, -0.2]} mat={ghost ? M.ghost : M.navySoft} r={0.03} />
      {[-0.96, -0.32, 0.32, 0.96].map((x) => (
        <mesh key={x} position={[x, 0.97, 0.68]} material={wall} castShadow={!ghost} receiveShadow>
          <cylinderGeometry args={[0.13, 0.15, 1.26, 14]} />
        </mesh>
      ))}
      <Box size={[2.5, 0.2, 1.95]} at={[0, 1.7, 0]} mat={wall} r={0.03} />
      <mesh geometry={PEDIMENT} position={[0, 1.8, -0.92]} material={trim} castShadow={!ghost} />
      {ghost && (
        <>
          <mesh position={[0, 1.08, 0]}>
            <boxGeometry args={[2.75, 1.85, 2.15]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            <Edges color="#7c8797" />
          </mesh>
          <TextPlate text="?" width={0.7} height={0.9} position={[0, 1.02, 0.84]} color="#46536a" weight={600} />
        </>
      )}
    </group>
  );
}

function Core() {
  return (
    <group>
      <Box size={[3, 0.34, 3]} at={[0, 0.17, 0]} mat={M.stone} r={0.1} />
      <Box size={[2.6, 0.62, 2.6]} at={[0, 0.65, 0]} mat={M.navy} r={0.12} />
      <Box size={[2.32, 0.12, 2.32]} at={[0, 1.02, 0]} mat={M.orange} r={0.05} />
      <Box size={[2.6, 0.62, 2.6]} at={[0, 1.39, 0]} mat={M.navy} r={0.12} />
      <Box size={[2.0, 0.34, 2.0]} at={[0, 1.87, 0]} mat={M.white} r={0.1} />
      <TextPlate text="OneTap" width={1.7} height={0.46} position={[0, 2.05, 0]} rotation={[-Math.PI / 2, 0, 0]} color={C.navy} weight={600} />
      <TextPlate text="OneTap" width={1.5} height={0.4} position={[0, 1.39, 1.306]} color="#ffffff" weight={600} />
    </group>
  );
}

function Gateway() {
  return (
    <group>
      <Box size={[2.1, 0.14, 1.1]} at={[0, 0.07, 0]} mat={M.stone} r={0.03} />
      <Box size={[0.34, 1.16, 0.62]} at={[-0.78, 0.72, 0]} mat={M.navy} />
      <Box size={[0.34, 1.16, 0.62]} at={[0.78, 0.72, 0]} mat={M.navy} />
      <Box size={[1.94, 0.26, 0.68]} at={[0, 1.36, 0]} mat={M.navy} />
      <Box size={[1.18, 0.05, 0.5]} at={[0, 0.17, 0]} mat={M.orange} r={0.02} />
    </group>
  );
}

const Plinth = ({ w = 1.7 }: { w?: number }) => <Box size={[w, 0.16, w]} at={[0, 0.08, 0]} mat={M.stone} r={0.04} />;

function Auth() {
  return (
    <group>
      <Plinth />
      <Box size={[1.12, 0.86, 0.6]} at={[0, 0.62, 0]} mat={M.navy} r={0.1} />
      <mesh position={[0, 1.05, 0]} material={M.white} castShadow><torusGeometry args={[0.35, 0.09, 12, 28, Math.PI]} /></mesh>
      <mesh position={[0, 0.7, 0.31]} material={M.orange}><circleGeometry args={[0.12, 24]} /></mesh>
      <mesh position={[0, 0.53, 0.31]} material={M.orange}><planeGeometry args={[0.09, 0.26]} /></mesh>
    </group>
  );
}

const TICK = new CatmullRomCurve3([new Vector3(-0.17, 0, 0), new Vector3(-0.05, -0.12, 0), new Vector3(0.18, 0.16, 0)], false, 'catmullrom', 0);

function Validator() {
  return (
    <group>
      <Plinth />
      <group rotation-x={-0.22} position={[0, 0.2, 0.08]}>
        <Box size={[1.15, 1.42, 0.14]} at={[0, 0.72, 0]} mat={M.white} />
        <Box size={[0.5, 0.17, 0.2]} at={[0, 1.42, 0.02]} mat={M.navy} />
        {[1.08, 0.68, 0.28].map((y) => (
          <group key={y} position={[-0.3, y, 0.09]}>
            <mesh material={M.orange}><tubeGeometry args={[TICK, 12, 0.032, 6]} /></mesh>
            <mesh position={[0.5, 0, -0.01]} material={M.navySoft}><planeGeometry args={[0.46, 0.08]} /></mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/** One way in, three ways out: only one is lit, because one route is chosen. */
function Routing() {
  return (
    <group>
      <Plinth />
      <mesh position={[0, 0.7, 0]} material={M.navy} castShadow><cylinderGeometry args={[0.13, 0.17, 1.1, 16]} /></mesh>
      <mesh position={[0, 1.32, 0]} material={M.navy} castShadow><sphereGeometry args={[0.27, 24, 16]} /></mesh>
      {[-0.75, 0, 0.75].map((a, i) => (
        <group key={a} position={[0, 1.32, 0]} rotation-y={a}>
          <mesh position={[0, 0, 0.52]} rotation-x={Math.PI / 2} material={i === 2 ? M.orange : M.stone} castShadow><cylinderGeometry args={[0.055, 0.055, 0.6, 10]} /></mesh>
          <mesh position={[0, 0, 0.9]} rotation-x={Math.PI / 2} material={i === 2 ? M.orange : M.stone} castShadow><coneGeometry args={[0.15, 0.26, 16]} /></mesh>
        </group>
      ))}
    </group>
  );
}

/** Grows a sheet with each completed simulation, up to a readable height. */
function Ledger() {
  const completed = useWorld((w) => w.transactions.reduce((n, t) => n + (t.status === 'completed' ? 1 : 0), 0));
  const sheets = 4 + Math.min(8, Math.floor(completed / 3));
  return (
    <group>
      <Plinth />
      {Array.from({ length: sheets }, (_, i) => (
        <Box key={i} size={[1.2, 0.085, 0.95]} at={[(i % 2) * 0.05 - 0.025, 0.22 + i * 0.115, 0]} mat={i % 4 === 3 ? M.orange : i % 2 ? M.navy : M.white} r={0.02} shadow={i > sheets - 3} />
      ))}
    </group>
  );
}

function Notify() {
  return (
    <group>
      <Plinth w={1.4} />
      <mesh position={[0, 0.78, 0]} material={M.navy} castShadow><cylinderGeometry args={[0.05, 0.15, 1.25, 12]} /></mesh>
      <mesh position={[0, 1.48, 0]} material={M.orange} castShadow><sphereGeometry args={[0.13, 20, 14]} /></mesh>
      {[0.32, 0.52].map((r) => (
        <group key={r} position={[0, 1.48, 0]}>
          <mesh rotation-z={-Math.PI / 4} material={M.navySoft}><torusGeometry args={[r, 0.032, 8, 24, Math.PI / 2]} /></mesh>
          <mesh rotation-z={(3 * Math.PI) / 4} material={M.navySoft}><torusGeometry args={[r, 0.032, 8, 24, Math.PI / 2]} /></mesh>
        </group>
      ))}
    </group>
  );
}

const TANK_H = 1.7;
function Tank({ side, x, mat }: { side: 'evc' | 'zaad'; x: number; mat: MeshStandardMaterial }) {
  const fill = useRef<Mesh>(null);
  const reduced = useReducedMotion();
  const level = useWorld((w) => MathUtils.clamp(w.pools[side] / (OPENING_BALANCE * 1.5), 0.012, 1));
  useFrame((_, dt) => {
    const m = fill.current;
    if (!m) return;
    m.scale.y = reduced ? level : MathUtils.damp(m.scale.y, level, 4, dt);
    m.position.y = 0.26 + (m.scale.y * TANK_H) / 2;
  });
  return (
    <group position={[x, 0, 0]}>
      <mesh ref={fill} material={mat} scale-y={level} castShadow><cylinderGeometry args={[0.6, 0.6, TANK_H, 36]} /></mesh>
      <mesh position={[0, 0.26 + TANK_H / 2, 0]} material={M.glass}><cylinderGeometry args={[0.67, 0.67, TANK_H, 36, 1, true]} /></mesh>
      <mesh position={[0, 0.27 + TANK_H, 0]} rotation-x={Math.PI / 2} material={M.navy}><torusGeometry args={[0.67, 0.035, 8, 40]} /></mesh>
      {/* Tick at the opening balance, two thirds of the way up. */}
      <mesh position={[0, 0.26 + TANK_H * (1 / 1.5), 0]} rotation-x={Math.PI / 2} material={M.navySoft}><torusGeometry args={[0.675, 0.014, 6, 40]} /></mesh>
    </group>
  );
}
const Liquidity = () => (
  <group>
    <Box size={[3.4, 0.22, 1.9]} at={[0, 0.11, 0]} mat={M.stone} />
    <Tank side="evc" x={-0.84} mat={M.teal} />
    <Tank side="zaad" x={0.84} mat={M.blue} />
  </group>
);

/** The beam dips toward the side that is owed. */
function Settlement() {
  const beam = useRef<Group>(null);
  const reduced = useReducedMotion();
  const tilt = useWorld((w) => MathUtils.clamp(netObligation(w) / OPENING_BALANCE, -1, 1) * -0.42);
  useFrame((_, dt) => {
    if (beam.current) beam.current.rotation.z = reduced ? tilt : MathUtils.damp(beam.current.rotation.z, tilt, 3, dt);
  });
  return (
    <group>
      <Box size={[2.3, 0.18, 1.3]} at={[0, 0.09, 0]} mat={M.stone} r={0.04} />
      <mesh position={[0, 0.82, 0]} material={M.navy} castShadow><cylinderGeometry args={[0.07, 0.17, 1.32, 16]} /></mesh>
      <group ref={beam} position={[0, 1.46, 0]}>
        <Box size={[2.1, 0.09, 0.14]} at={[0, 0, 0]} mat={M.navy} r={0.03} />
        {[-0.98, 0.98].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, -0.27, 0]} material={M.navySoft}><cylinderGeometry args={[0.015, 0.015, 0.5, 6]} /></mesh>
            <mesh position={[0, -0.53, 0]} material={x < 0 ? M.teal : M.blue} castShadow><cylinderGeometry args={[0.36, 0.28, 0.1, 28]} /></mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function PaymentSystem({ separate = false }: { separate?: boolean }) {
  const spokes = useMemo(() => Array.from({ length: 6 }, (_, i) => (i * Math.PI) / 3), []);
  return (
    <group>
      <mesh position={[0, 0.11, 0]} material={M.stone} receiveShadow><cylinderGeometry args={[1.2, 1.25, 0.22, 48]} /></mesh>
      <mesh position={[0, 0.38, 0]} material={separate ? M.navySoft : M.navy} castShadow><cylinderGeometry args={[0.42, 0.46, 0.36, 6]} /></mesh>
      {spokes.map((a) => (
        <group key={a} rotation-y={a}>
          <mesh position={[0, 0.27, 0.66]} rotation-x={Math.PI / 2} material={M.navySoft}><cylinderGeometry args={[0.03, 0.03, 0.5, 6]} /></mesh>
          <mesh position={[0, 0.33, 0.93]} material={M.white} castShadow><cylinderGeometry args={[0.15, 0.15, 0.2, 16]} /></mesh>
        </group>
      ))}
    </group>
  );
}

/* Laboratory components ------------------------------------------------------------- */

/** Drum and dome: a public institution, unlike any bank or OneTap module. */
function Regulator() {
  return (
    <group>
      <mesh position={[0, 0.1, 0]} material={M.stone} receiveShadow><cylinderGeometry args={[1.3, 1.35, 0.2, 40]} /></mesh>
      <mesh position={[0, 0.28, 0]} material={M.white} receiveShadow><cylinderGeometry args={[1.1, 1.15, 0.18, 40]} /></mesh>
      <mesh position={[0, 0.92, 0]} material={M.navySoft} castShadow><cylinderGeometry args={[0.62, 0.62, 1.1, 32]} /></mesh>
      {Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4).map((a) => <mesh key={a} position={[Math.sin(a) * 0.9, 0.92, Math.cos(a) * 0.9]} material={M.white} castShadow><cylinderGeometry args={[0.085, 0.1, 1.1, 12]} /></mesh>)}
      <mesh position={[0, 1.55, 0]} material={M.white} castShadow><cylinderGeometry args={[1.08, 1.08, 0.16, 40]} /></mesh>
      <mesh position={[0, 1.62, 0]} material={M.navy} castShadow><sphereGeometry args={[0.78, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position={[0, 2.48, 0]} material={M.white}><cylinderGeometry args={[0.05, 0.05, 0.26, 10]} /></mesh>
    </group>
  );
}

/** A bank with an orange band and dashed outline: designed, not real. */
function OwnBank() {
  return (
    <group>
      <Box size={[3.5, 0.2, 2.5]} at={[0, 0.24, 0]} mat={M.stone} r={0.03} />
      <Box size={[3, 1.6, 1.7]} at={[0, 1.14, -0.1]} mat={M.navy} r={0.05} />
      {[-1.25, -0.62, 0.62, 1.25].map((x) => <mesh key={x} position={[x, 1.1, 0.98]} material={M.white} castShadow><cylinderGeometry args={[0.12, 0.14, 1.54, 14]} /></mesh>)}
      <Box size={[3.2, 0.24, 2.3]} at={[0, 2.02, 0]} mat={M.white} r={0.03} />
      <Box size={[2.6, 0.12, 1.8]} at={[0, 2.2, 0]} mat={M.orange} r={0.03} />
      <Box size={[2.1, 0.5, 1.4]} at={[0, 2.5, 0]} mat={M.navy} r={0.05} />
      <TextPlate text="OneTap bank" width={1.9} height={0.36} position={[0, 2.5, 0.71]} color="#ffffff" weight={600} />
      <mesh position={[0, 1.6, 0]}>
        <boxGeometry args={[3.7, 2.9, 2.7]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        <Edges color="#7c8797" />
      </mesh>
    </group>
  );
}

const Desk = ({ children }: { children: ReactNode }) => <group position={[0, 0.12, 0]}><Box size={[1.9, 0.16, 1.7]} at={[0, 0.08, 0]} mat={M.stone} r={0.04} />{children}</group>;
const Accounts = () => <Desk>{[-0.5, 0, 0.5].map((x, i) => <Box key={x} size={[0.4, 0.9, 0.95]} at={[x, 0.62, 0]} mat={i === 1 ? M.teal : M.navy} r={0.04} />)}{[-0.5, 0, 0.5].map((x) => <mesh key={x} position={[x, 0.75, 0.481]} material={M.white}><planeGeometry args={[0.24, 0.14]} /></mesh>)}</Desk>;
const CoreBanking = () => <Desk>{[-0.42, 0.42].map((x) => <group key={x}><Box size={[0.68, 1.35, 0.8]} at={[x, 0.84, 0]} mat={M.navy} r={0.05} />{[0.45, 0.75, 1.05, 1.3].map((y) => <mesh key={y} position={[x, y, 0.405]} material={M.teal}><planeGeometry args={[0.46, 0.07]} /></mesh>)}</group>)}</Desk>;
const Treasury = () => <Desk>{([[-0.42, 0.7], [0.12, 1.15], [0.58, 0.45]] as const).map(([x, h]) => <mesh key={x} position={[x, 0.16 + h / 2, x === 0.12 ? -0.1 : 0.12]} material={M.teal} castShadow><cylinderGeometry args={[0.27, 0.27, h, 28]} /></mesh>)}</Desk>;
const SHIELD = new ExtrudeGeometry(new Shape([new Vector2(-0.5, 0.55), new Vector2(0, 0.72), new Vector2(0.5, 0.55), new Vector2(0.45, -0.1), new Vector2(0, -0.62), new Vector2(-0.45, -0.1)]), { depth: 0.16, bevelEnabled: false });
const Compliance = () => <Desk><mesh geometry={SHIELD} position={[0, 0.86, -0.08]} material={M.navy} castShadow /><mesh position={[-0.02, 0.88, 0.1]} scale={1.7} material={M.white}><tubeGeometry args={[TICK, 12, 0.04, 6]} /></mesh></Desk>;
const Risk = () => (
  <Desk>
    <mesh position={[0, 0.5, 0]} material={M.stone}><ringGeometry args={[0.5, 0.72, 40, 1, 0, Math.PI]} /></mesh>
    <mesh position={[0, 0.5, 0.01]} material={M.orange}><ringGeometry args={[0.5, 0.72, 20, 1, 0, Math.PI / 3]} /></mesh>
    <Box size={[1.6, 0.94, 0.12]} at={[0, 0.72, -0.08]} mat={M.white} r={0.05} />
    <group position={[0, 0.5, 0.06]} rotation-z={-0.35}><Box size={[0.06, 0.56, 0.05]} at={[0, 0.26, 0]} mat={M.navy} r={0.01} /></group>
  </Desk>
);
const Recon = () => <Desk>{[-0.42, 0.42].map((x) => [0, 1, 2, 3].map((i) => <Box key={`${x}${i}`} size={[0.62, 0.13, 0.8]} at={[x, 0.26 + i * 0.19, 0]} mat={i % 2 ? M.white : M.navy} r={0.02} />))}<Box size={[0.3, 0.07, 0.12]} at={[0, 1.04, 0.06]} mat={M.orange} r={0.02} /><Box size={[0.3, 0.07, 0.12]} at={[0, 1.04, -0.14]} mat={M.orange} r={0.02} /></Desk>;

/** An office, deliberately without columns or a pediment: it is not a bank. */
function Institution() {
  return (
    <group position={[0, 0.1, 0]}>
      <Box size={[2.2, 0.14, 1.6]} at={[0, 0.09, 0]} mat={M.stone} r={0.03} />
      <Box size={[1.7, 1.9, 1.15]} at={[0, 1.1, 0]} mat={M.navy} r={0.06} />
      {[0.55, 0.95, 1.35].map((y) => [-0.5, 0, 0.5].map((x) => <mesh key={`${x}${y}`} position={[x, y, 0.581]} material={M.white}><planeGeometry args={[0.32, 0.22]} /></mesh>))}
      <Box size={[1.74, 0.12, 1.2]} at={[0, 1.72, 0]} mat={M.orange} r={0.03} />
      <TextPlate text="OneTap" width={1.1} height={0.26} position={[0, 1.9, 0.585]} color="#ffffff" weight={600} />
      <mesh position={[0, 1.1, 0]}>
        <boxGeometry args={[2.1, 2.3, 1.5]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        <Edges color="#7c8797" />
      </mesh>
    </group>
  );
}
const Safeguard = () => (
  <group>
    <Box size={[2, 0.16, 1.7]} at={[0, 0.08, 0]} mat={M.stone} r={0.03} />
    <Box size={[1.6, 1.4, 1.2]} at={[0, 0.88, 0]} mat={M.teal} r={0.08} />
    <mesh position={[0, 0.9, 0.62]} rotation-x={Math.PI / 2} material={M.white}><cylinderGeometry args={[0.46, 0.46, 0.08, 32]} /></mesh>
    {[0, Math.PI / 3, -Math.PI / 3].map((r) => <group key={r} position={[0, 0.9, 0.69]} rotation-z={r}><Box size={[0.66, 0.06, 0.05]} at={[0, 0, 0]} mat={M.navy} r={0.01} /></group>)}
  </group>
);
/** A hub with a port for each participant. */
function Switch() {
  return (
    <group>
      <mesh position={[0, 0.15, 0]} material={M.stone} receiveShadow><cylinderGeometry args={[1.75, 1.8, 0.3, 6]} /></mesh>
      <mesh position={[0, 0.62, 0]} material={M.navy} castShadow><cylinderGeometry args={[1.35, 1.45, 0.66, 6]} /></mesh>
      <mesh position={[0, 1.0, 0]} material={M.orange}><cylinderGeometry args={[1.22, 1.22, 0.1, 6]} /></mesh>
      <mesh position={[0, 1.36, 0]} material={M.navy} castShadow><cylinderGeometry args={[0.85, 1.05, 0.62, 6]} /></mesh>
      <mesh position={[0, 1.72, 0]} material={M.white}><cylinderGeometry args={[0.7, 0.78, 0.12, 6]} /></mesh>
      <TextPlate text="OneTap" width={1.05} height={0.3} position={[0, 1.785, 0]} rotation={[-Math.PI / 2, 0, 0]} color={C.navy} weight={600} />
      {Array.from({ length: 6 }, (_, i) => (i * Math.PI) / 3 + Math.PI / 6).map((a) => (
        <group key={a} rotation-y={a}>
          <mesh position={[0, 0.42, 1.62]} rotation-x={Math.PI / 2} material={M.orange} castShadow><cylinderGeometry args={[0.13, 0.13, 0.5, 16]} /></mesh>
          <mesh position={[0, 0.42, 1.92]} material={M.white} castShadow><sphereGeometry args={[0.2, 20, 14]} /></mesh>
        </group>
      ))}
    </group>
  );
}
const Participant = () => (
  <group>
    <Box size={[1.7, 0.16, 1.3]} at={[0, 0.08, 0]} mat={M.ghostSolid} r={0.03} />
    <mesh position={[0, 0.98, 0]} material={M.ghost}><boxGeometry args={[1.1, 1.6, 0.4]} /><Edges color="#7c8797" /></mesh>
    <TextPlate text="?" width={0.6} height={0.8} position={[0, 1, 0.22]} color="#46536a" weight={600} />
  </group>
);

export const SHAPES: Record<string, ComponentType> = {
  evc: () => <Wallet name="EVC Plus" accent={M.teal} />,
  zaad: () => <Wallet name="ZAAD" accent={M.blue} />,
  core: Core,
  gateway: Gateway,
  auth: Auth,
  validator: Validator,
  routing: Routing,
  ledger: Ledger,
  notify: Notify,
  salaam: () => <Bank />,
  zbank: () => <Bank ghost />,
  liquidity: Liquidity,
  settlement: Settlement,
  sips: () => <PaymentSystem />,
  slnps: () => <PaymentSystem separate />,
  regulator: Regulator,
  ghostbank: () => <Bank ghost />,
  ownbank: OwnBank,
  'd-accounts': Accounts,
  'd-core': CoreBanking,
  'd-treasury': Treasury,
  'd-compliance': Compliance,
  'd-risk': Risk,
  'd-recon': Recon,
  institution: Institution,
  safeguard: Safeguard,
  switch: Switch,
  participant: Participant,
  edahab: () => <Wallet name="eDahab" accent={M.navySoft} />,
  mycash: () => <Wallet name="MyCash" accent={M.navySoft} />,
  ebesa: () => <Wallet name="eBesa" accent={M.navySoft} />,
};
