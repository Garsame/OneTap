import { useMemo, useRef, type ReactNode } from 'react';
import { CatmullRomCurve3, type Group, type Mesh, type MeshStandardMaterial, Plane, TubeGeometry, Vector3 } from 'three';
import { money, PEOPLE, type PersonId, SCENES, type SceneId, STARTS, TRANSFERS, type Transfer, type TransferId, wallet, WALLETS } from './data';
import { Coins, lerp, Link, Message, PhoneModel, ramp, Tag, useScene, type V3 } from './kit';
import { Hub, Landmark } from './landmarks';
import { type Act, Person } from './people';
import { Acacia, Boat, Courtyard, Ground, Mountains, Palm, Plaza, Room, Sea, Sky, Stall, Town } from './props';
import { SPOT, type Screen } from './screens';

/** One stretch of film in one place. Scenes that share a place run on without a cut. */
export interface SetDef { id: string; scenes: SceneId[]; start: number; look: Look; View: () => ReactNode; people: PersonId[] }
export interface Look { fog: [string, number, number]; sun: { at: V3; colour: string; power: number; reach: number }; fill: number; exposure?: number }

const len = (id: SceneId) => SCENES.find((s) => s.id === id)!.seconds;
const APP = len('walk'), FINGER = APP + len('app');
/** When the picture dives from the glass into the fingerprint, in room time. */
export const DIVE = FINGER + 5;
export const MATCH = FINGER + 7.2;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

/* Axmed at home: walking in, opening the app, confirming. */
const T = { open: APP + 2.6, pick: APP + 6.6, number: APP + 8.9, amount: APP + 10.4, next: FINGER + 1.1, hold: FINGER + 3.4 };
const axmedAtHome = (t: number): Act => {
  const k = ramp(t, 0.1, 3.5), total = 2.72;
  const turned = ramp(t, 3, 3.9);
  return {
    x: lerp(-2.05, 0, k), z: lerp(-1.75, 0.05, k), yaw: lerp(0.85, 0, turned),
    walk: { distance: k * total, amount: ramp(t, 0, 0.5) * (1 - ramp(t, 2.8, 3.4)) }, pace: ramp(t, 3, 3.3) - ramp(t, 3.8, 4.1),
    raise: ramp(t, 7, 8.1), flat: ramp(t, 9.2, 10.6), lookAtPhone: ramp(t, 8.1, 8.7), settle: 1 - ramp(t, 8.6, 9.4),
    look: V(0.55, 1.6, 2.4), smile: 0.2 + 0.45 * (ramp(t, 3.2, 3.8) - ramp(t, 8, 8.6)), brow: 0.35 * (ramp(t, 5.9, 6.2) - ramp(t, 7.2, 7.8)),
    taps: [{ at: T.open, u: SPOT.oneTap[0], v: SPOT.oneTap[1] }, { at: T.pick, u: SPOT.row('edahab')[0], v: SPOT.row('edahab')[1] }, { at: T.number, u: SPOT.number[0], v: SPOT.number[1] }, { at: T.amount, u: SPOT.amount[0], v: SPOT.amount[1] }, { at: T.next, u: SPOT.next[0], v: SPOT.next[1] }],
    hold: { from: T.hold, to: FINGER + 9, u: SPOT.finger[0], v: SPOT.finger[1] },
  };
};
const axmedScreen = (t: number): Screen => {
  if (t < 5) return { kind: 'off' };
  if (t < T.open + 0.3) return { kind: 'home', press: t > T.open - 0.05 };
  if (t < T.pick + 0.7) return { kind: 'pick', chosen: t > T.pick ? 'edahab' : undefined };
  if (t < T.next + 0.25) return { kind: 'form', digits: Math.round(12 * ramp(t, T.number + 0.05, T.number + 0.9)), amount: t < T.amount + 0.1 ? 0 : t < T.amount + 0.35 ? 2 : 20, press: t > T.next - 0.05 };
  return { kind: 'finger', scan: Math.round(40 * ramp(t, T.hold + 0.1, MATCH - 0.5)) / 40, done: t > MATCH };
};

function Print() {
  const scan = useRef<Group>(null), tick = useRef<Group>(null), lit = useRef<Group>(null);
  const clip = useMemo(() => new Plane(new Vector3(0, -1, 0), 0), []);
  const ridges = useMemo(() => {
    const out: TubeGeometry[] = [];
    // Arches with long legs that end on an oval, like the loops of a real print.
    for (let i = 1; i <= 9; i++) {
      const a = 0.128 * i - 0.05, w = a * 0.94, lean = 0.1 * (1 - i / 10), z = 0.2 * (1 - (i / 10.5) ** 2);
      const foot = (side: number) => -1.42 * Math.sqrt(Math.max(0.02, 1 - (w / 1.16) ** 2)) + (((i * 5 + side) % 4) * 0.07);
      const pts: Vector3[] = [], y0 = 0.12;
      for (let k = 0; k <= 9; k++) { const y = foot(0) + ((y0 - foot(0)) * k) / 9; pts.push(V(-w + lean * (y0 - y) * 0.5, y, z * (0.5 + (0.5 * k) / 9))); }
      for (let k = 1; k < 16; k++) { const q = Math.PI - (k / 16) * Math.PI; pts.push(V(Math.cos(q) * w, y0 + Math.sin(q) * a * 1.12, z)); }
      for (let k = 0; k <= 9; k++) { const y = y0 - ((y0 - foot(1)) * k) / 9; pts.push(V(w + lean * (y0 - y) * 0.5, y, z * (1 - (0.5 * k) / 9))); }
      const c = new CatmullRomCurve3(pts);
      // Small breaks in some ridges.
      if (i % 3 === 0) { const cut = 0.2 + 0.07 * i; out.push(new TubeGeometry(new CatmullRomCurve3(c.getPoints(120).filter((_, k) => k / 120 < cut)), 60, 0.034, 10), new TubeGeometry(new CatmullRomCurve3(c.getPoints(120).filter((_, k) => k / 120 > cut + 0.045)), 60, 0.034, 10)); }
      else out.push(new TubeGeometry(c, 110, 0.034, 10));
    }
    return out;
  }, []);
  const tickShape = useMemo(() => new TubeGeometry(new CatmullRomCurve3([V(-0.34, 0.02, 0), V(-0.1, -0.24, 0), V(0.38, 0.32, 0)], false, 'catmullrom', 0.02), 40, 0.075, 14), []);
  useScene((t) => {
    const k = ramp(t, DIVE - 0.2, MATCH - 0.1), y = -1.55 + 3.1 * k, done = ramp(t, MATCH, MATCH + 0.4);
    clip.constant = y + 1.6;
    if (scan.current) { scan.current.position.y = y; scan.current.visible = k < 0.995; }
    lit.current?.traverse((o) => { const m = (o as Mesh).material as MeshStandardMaterial | undefined; if (m) { m.color.set('#ff7a2a').lerp(GREEN, done); m.emissive.copy(m.color); } });
    if (tick.current) { tick.current.scale.setScalar(Math.max(0.001, 0.72 * done * (1 + 0.18 * Math.sin(Math.PI * done)))); tick.current.position.z = 0.62; }
  });
  return (
    <group position={[0, 1.6, 0]}>
      <mesh position-z={-0.2} rotation-x={Math.PI / 2}><cylinderGeometry args={[1.95, 1.95, 0.14, 90]} /><meshStandardMaterial color="#16274a" metalness={0.4} roughness={0.25} /></mesh>
      <mesh position-z={-0.1}><torusGeometry args={[1.95, 0.035, 12, 120]} /><meshStandardMaterial color="#ec5b0b" emissive="#ec5b0b" emissiveIntensity={0.35} /></mesh>
      <group>{ridges.map((g, i) => <mesh key={i} geometry={g} castShadow><meshStandardMaterial color="#7f95bd" roughness={0.45} metalness={0.3} /></mesh>)}</group>
      <group ref={lit} scale={1.004}>{ridges.map((g, i) => <mesh key={i} geometry={g} position-z={0.012}><meshStandardMaterial emissiveIntensity={0.35} clippingPlanes={[clip]} /></mesh>)}</group>
      <group ref={scan} position-z={0.28}><mesh><boxGeometry args={[3.5, 0.025, 0.02]} /><meshBasicMaterial color="#ffb27d" toneMapped={false} /></mesh><mesh position-y={-0.16}><planeGeometry args={[3.5, 0.34]} /><meshBasicMaterial color="#ff7a2a" transparent opacity={0.2} depthWrite={false} toneMapped={false} /></mesh></group>
      <group ref={tick}><mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[0.68, 0.68, 0.12, 60]} /><meshStandardMaterial color="#17794a" emissive="#17794a" emissiveIntensity={0.35} roughness={0.35} /></mesh><mesh geometry={tickShape} position-z={0.1}><meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.4} /></mesh></group>
    </group>
  );
}
import { Color } from 'three';
const GREEN = new Color('#2fae6c');

function Home() {
  const room = useRef<Group>(null), print = useRef<Group>(null);
  useScene((t) => { const inside = t >= DIVE; if (room.current) room.current.visible = !inside; if (print.current) print.current.visible = inside; });
  return (
    <>
      <group ref={room}><Sky top="#5b8fc7" middle="#f3c795" low="#f7dcb8" /><Room /><Person id="axmed" act={axmedAtHome} screen={axmedScreen} /></group>
      <group ref={print}><Sky top="#0a1428" middle="#13244a" low="#1c3260" /><Print /></group>
    </>
  );
}

/* The message, at dusk over a small town. */
const BIG = 11;
const phoneAt: V3 = [-5, 1.15, 0.6], mastTop: V3 = [-2.3, 3.55, -0.7], hubTop: V3 = [0.7, 1.95, 0], evcAt: V3 = [4.1, 0, -2.1], dahabAt: V3 = [4.5, 0, 1.7];
function Ussd() {
  const t0 = TRANSFERS.main;
  return (
    <>
      <Sky top="#14264d" middle="#4d5f95" low="#e39c78" /><Ground colour="#76675c" spot="#4d4038" /><Town count={90} inner={8.5} outer={24} from={Math.PI * 0.86} to={Math.PI * 2.14} night seed={11} tints={['#8f8a92', '#a39a98', '#7d7c8c', '#b0a49c']} /><Mountains colour="#4a4a70" far={36} high={6} />
      {[[-3.6, -2.6], [-1, -3], [1.2, -3.4], [-3.4, 2.6], [2.4, 3.6]].map(([x, z], i) => <House key={i} at={[x, 0, z]} yaw={i} />)}
      <group position={phoneAt} rotation={[-0.08, 0.42, 0]}><PhoneModel scale={BIG} screen={(t) => ({ kind: 'sending', step: t > 0.8 ? 1 : 0 })} /></group>
      <mesh position={[-5, 0.12, 0.55]} castShadow receiveShadow><cylinderGeometry args={[0.8, 0.9, 0.22, 48]} /><meshStandardMaterial color="#101e38" roughness={0.4} metalness={0.3} /></mesh>
      <group position={[-2.3, 0, -0.6]} scale={1.35}><RadioMast /></group>
      <Hub at={[0.7, 0, 0]} scale={1.1} pulse={(t) => ramp(t, 5, 5.6) * (1 - 0.6 * ramp(t, 11, 13))} />
      <Landmark id="evc" at={evcAt} yaw={-0.45} /><Landmark id="edahab" at={dahabAt} yaw={-0.6} />
      <Link a={hubTop} b={[4.1, 2.3, -2.1]} lift={0.5} lit={(t) => ramp(t, 8.6, 9.2)} /><Link a={hubTop} b={[4.5, 1.7, 1.7]} lift={0.6} lit={(t) => ramp(t, 10, 10.6)} />
      <Message lines={[`Send ${money(t0.amount)}`, `To Hodan, eDahab`, PEOPLE.hodan.number]} a={[-4.7, 1.9, 0.9]} b={mastTop} from={0.8} to={3} lift={0.4} size={0.72} />
      <Message lines={[`Send ${money(t0.amount)}`, `To Hodan, eDahab`, PEOPLE.hodan.number]} a={mastTop} b={hubTop} from={3.15} to={5.4} lift={0.6} size={0.72} />
      <Message lines={['Collect $20.20', 'From Axmed']} a={hubTop} b={[4.1, 2.3, -2.1]} from={8.5} to={10.8} lift={0.6} size={0.68} />
      <Message lines={['Pay $20.00', 'To Hodan']} a={hubTop} b={[4.5, 1.7, 1.7]} from={10} to={12.4} lift={0.7} size={0.68} />
      <Tag lines={['Phone network']} at={[-2.3, 4.25, -0.6]} size={0.3} tone="dark" show={(t) => ramp(t, 1.4, 1.9) * (1 - ramp(t, 5, 5.6))} />
      <Tag lines={['Only a message', 'The money has not moved']} at={[0.7, 3.1, 0]} size={0.3} tone="orange" show={(t) => ramp(t, 5.8, 6.3) * (1 - ramp(t, 8, 8.5))} />
      <Tag lines={['Proposed link']} at={[2.7, 2.9, -1.2]} size={0.24} show={(t) => ramp(t, 11, 11.5)} />
    </>
  );
}
function House({ at, yaw }: { at: V3; yaw: number }) {
  return <group position={at} rotation-y={yaw * 0.4}><mesh position-y={0.4} castShadow receiveShadow><boxGeometry args={[1.1, 0.8, 0.9]} /><meshStandardMaterial color={['#d8c6b0', '#c9b9ad', '#d5cdc4'][yaw % 3]} /></mesh><mesh position-y={0.84} castShadow><boxGeometry args={[1.2, 0.08, 1]} /><meshStandardMaterial color="#8a6a55" /></mesh>{[-0.27, 0.27].map((x) => <mesh key={x} position={[x, 0.45, 0.455]}><planeGeometry args={[0.24, 0.28]} /><meshStandardMaterial color="#ffd98c" emissive="#ffc560" emissiveIntensity={1.3} /></mesh>)}</group>;
}
function RadioMast() {
  return <>{[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => <mesh key={i} position={[a * 0.17, 1.3, b * 0.17]} rotation={[-b * 0.055, 0, a * 0.055]} castShadow><cylinderGeometry args={[0.022, 0.03, 2.6, 8]} /><meshStandardMaterial color="#d8dde6" metalness={0.5} roughness={0.4} /></mesh>)}{Array.from({ length: 8 }, (_, i) => <group key={i} position-y={0.25 + i * 0.3}>{[0, 1].map((k) => <mesh key={k} rotation={[0, (k * Math.PI) / 2, i % 2 ? 0.5 : -0.5]}><boxGeometry args={[0.5 - i * 0.035, 0.02, 0.02]} /><meshStandardMaterial color={i % 2 ? '#c93a2c' : '#e8ebf0'} /></mesh>)}</group>)}{[0, 2.1, 4.2].map((a) => <mesh key={a} position={[Math.sin(a) * 0.14, 2.5, Math.cos(a) * 0.14]} rotation-y={a}><boxGeometry args={[0.1, 0.42, 0.04]} /><meshStandardMaterial color="#ffffff" /></mesh>)}<mesh position-y={2.8}><sphereGeometry args={[0.05, 14, 10]} /><meshStandardMaterial color="#ff5a3c" emissive="#ff3b1f" emissiveIntensity={2} /></mesh></>;
}

/* A transfer between two people, each standing by their own wallet company. */
export type Place = 'coast' | 'hargeisa' | 'bosaso' | 'market';
const SENDER_X = -2.75;
function Scenery({ place }: { place: Place }) {
  if (place === 'coast') return <><Sky top="#4f95cf" middle="#bfe0ee" low="#fbf1dd" /><Ground colour="#e6d4b2" spot="#c4a87c" /><Sea at={[0, 0, -34]} /><Town count={52} inner={13} outer={19} seed={6} /><Palm at={[-6.4, 0, -4]} height={4.8} /><Palm at={[6.6, 0, -4.4]} height={5.3} lean={-0.6} seed={3} /></>;
  if (place === 'hargeisa') return <><Sky top="#4a87c4" middle="#cfe2ec" low="#f6e3c5" /><Ground colour="#d6b083" spot="#a97c50" /><group position={[0, 0, -24]}>{[-5.5, 4.5].map((x) => <mesh key={x} position={[x, 4.4, 0]} castShadow><coneGeometry args={[5.4, 9.2, 9]} /><meshStandardMaterial color="#b57f53" flatShading roughness={1} /></mesh>)}</group><Town count={64} inner={11} outer={20} seed={15} tints={['#f0e3cf', '#e3cdb0', '#c9dbe6', '#f7efe2']} /><Acacia at={[-6.3, 0, -3]} scale={1.4} /><Acacia at={[6.4, 0, -3.6]} scale={1.7} /></>;
  if (place === 'bosaso') return <><Sky top="#3d4f96" middle="#e79a7e" low="#ffd9a3" /><Ground colour="#d9b896" spot="#a57f63" /><Sea at={[0, 0, -28]} colour="#4d6fa8" size={[120, 32]} /><Mountains colour="#7b5f7c" far={40} high={10} seed={7} /><Boat at={[-4, 0, -15]} yaw={0.4} /><Boat at={[4.6, 0, -17]} yaw={-0.5} colour="#d8b98c" /><Boat at={[0.4, 0, -21]} yaw={0.2} /><Palm at={[-6.6, 0, -4]} height={5} /><Palm at={[6.6, 0, -4]} height={4.6} lean={-0.5} seed={8} /></>;
  return <><Sky top="#5f9ccf" middle="#dcebee" low="#fbeed6" /><Ground colour="#dcc39c" spot="#b18f63" /><Town count={64} inner={10} outer={18} seed={21} tints={['#f6ead6', '#e9c9a4', '#f3d9c2', '#d6e2dc']} /><Stall at={[-6.2, 0, -2.6]} yaw={0.5} awning={['#c9463a', '#fff3e0']} goods={['#e9a23b', '#c93a2c', '#7aa845', '#e9c53b']} /><Stall at={[6.3, 0, -2.2]} yaw={-0.55} awning={['#2f7f83', '#fff3e0']} goods={['#f0c23a', '#8a3b6b', '#e07a34', '#5e9a48']} /><Stall at={[-3, 0, -6.4]} yaw={0.15} awning={['#d99a2b', '#fff3e0']} goods={['#7aa845', '#c93a2c', '#e9a23b']} /><Stall at={[3.2, 0, -6.6]} yaw={-0.15} awning={['#3d6fa8', '#fff3e0']} goods={['#e07a34', '#f0c23a', '#c93a2c']} /></>;
}
function TransferSet({ id, place }: { id: TransferId; place: Place }) {
  const t: Transfer = TRANSFERS[id], a = PEOPLE[t.from], b = PEOPLE[t.to], main = id === 'main';
  // The main story showed the messages in the scene before, so its money starts at once.
  const K = main ? { ask: [-3, -2], out: [2.8, 6.6], pay: [7.8, 11.4] } : { ask: [2.9, 3.9], out: [5, 7.6], pay: [8.2, 10.9] };
  const paid = (x: number) => ramp(x, K.pay[0] + 1.4, K.pay[1]), taken = (x: number) => ramp(x, K.out[0], K.out[1] - 1);
  const cents = (from: number, to: number, k: number) => (k >= 1 ? to : Math.round(lerp(from, to, k) / 20) * 20);
  const sendScreen = (x: number): Screen => ({ kind: 'wallet', id: a.wallet, owner: a.name, balance: cents(t.before.from, t.before.from - t.amount - t.fee, taken(x)), row: taken(x) > 0.05 ? { text: `To ${b.name}, ${wallet(b.wallet).name}`, amount: -(t.amount + t.fee) } : undefined });
  const getScreen = (x: number): Screen => ({ kind: 'wallet', id: b.wallet, owner: b.name, balance: cents(t.before.to, t.before.to + t.amount, paid(x)), row: paid(x) > 0.5 ? { text: `From ${a.name}, ${wallet(a.wallet).name}`, amount: t.amount } : undefined, glow: paid(x) > 0.5 ? Math.round(10 * (1 - ramp(x, K.pay[1] + 1, K.pay[1] + 2))) / 10 : 0 });
  const bump = (x: number, at: number, long: number) => (x > at && x < at + long ? Math.sin(((x - at) / long) * Math.PI) : 0);
  const happy = (x: number) => ramp(x, K.pay[1] - 0.3, K.pay[1] + 0.4);
  const A: V3 = [-4.35, 0, -2.5], B: V3 = [4.35, 0, -2.5], hub: V3 = [0, 1.9, -3.1];
  const handA: V3 = [SENDER_X + 0.12, 1.25, 0.95], handB: V3 = [-SENDER_X - 0.12, 1.2, 0.95], bankA: V3 = [-4.35, 1.7, -2], bankB: V3 = [4.35, 1.7, -2];
  return (
    <>
      <Scenery place={place} /><Plaza r={6.4} />
      <Landmark id={a.wallet} at={A} yaw={0.42} scale={1.15} /><Landmark id={b.wallet} at={B} yaw={-0.42} scale={1.15} />
      <Hub at={[0, 0, -3.1]} scale={0.95} pulse={(x) => ramp(x, K.ask[1], K.ask[1] + 0.4) * (1 - 0.7 * ramp(x, K.out[0] + 1, K.out[0] + 2))} />
      <Link a={hub} b={[-4.35, 2.2, -2.5]} lift={0.6} lit={(x) => (main ? 0 : ramp(x, 3.7, 4.2) * (1 - ramp(x, 6, 7)))} /><Link a={hub} b={[4.35, 2.2, -2.5]} lift={0.6} lit={(x) => (main ? ramp(x, 6.4, 7) * (1 - ramp(x, 9, 10)) : ramp(x, 6.6, 7.2) * (1 - ramp(x, 9, 10)))} />
      <Person id={t.from} act={(x) => ({ x: SENDER_X, z: 0.7, yaw: 0.42, raise: 1 - 0.999 * ramp(x, K.pay[1] + 0.6, K.pay[1] + 1.7), lookAtPhone: (main ? 1 : ramp(x, 2, 2.5)) * (1 - ramp(x, K.out[1] - 0.6, K.out[1])), look: x < 4 ? V(-0.5, 1.6, 4.5) : V(1.4, 1.45, 2.4), smile: 0.25 + 0.6 * happy(x) + (main ? 0 : 0.3 * (1 - ramp(x, 2, 2.6))), nod: 0.1 * bump(x, K.pay[1] + 0.8, 0.7), taps: main ? undefined : [{ at: K.ask[0], u: SPOT.next[0], v: SPOT.next[1] }] })} screen={sendScreen} />
      <Person id={t.to} act={(x) => ({ x: -SENDER_X, z: 0.7, yaw: -0.42, raise: ramp(x, K.pay[0] - 1.8, K.pay[0] - 0.9), lookAtPhone: ramp(x, K.pay[0] - 1.7, K.pay[0] - 1) * (1 - 0.9 * ramp(x, K.pay[1] + 0.7, K.pay[1] + 1.3)), look: V(-1.4, 1.45, 2.4), smile: 0.15 + 0.75 * happy(x), nod: -0.07 * bump(x, K.pay[0] - 1.9, 0.5) + 0.12 * bump(x, K.pay[1] + 1.4, 0.8), [t.to === 'cabdi' ? 'wave' : 'thanks']: ramp(x, K.pay[1] + 0.9, K.pay[1] + 1.5) * (1 - ramp(x, K.pay[1] + 3.2, K.pay[1] + 3.8)), brow: 0.5 * (ramp(x, K.pay[0] - 1.8, K.pay[0] - 1.2) - ramp(x, K.pay[0], K.pay[0] + 0.6)) })} screen={getScreen} />
      <group position={[-1.42, 1.3, 0.75]} rotation={[-0.05, 0.16, 0]}><PhoneModel scale={7.4} screen={sendScreen} /></group><group position={[1.42, 1.3, 0.75]} rotation={[-0.05, -0.16, 0]}><PhoneModel scale={7.4} screen={getScreen} /></group>
      {!main && <><Message lines={[`Send ${money(t.amount)}`, `To ${b.name}`, wallet(b.wallet).name]} a={[SENDER_X + 0.85, 1.75, 0.95]} b={hub} from={K.ask[0]} to={K.ask[1]} lift={0.7} size={0.62} /><Message lines={[`Collect ${money(t.amount + t.fee)}`, `From ${a.name}`]} a={hub} b={[-4.35, 2.2, -2.5]} from={3.95} to={5} lift={0.5} size={0.55} /></>}
      <Message lines={[`Pay ${money(t.amount)}`, `To ${b.name}`]} a={hub} b={[4.35, 2.2, -2.5]} from={main ? 6.4 : 6.9} to={main ? 7.8 : 8.2} lift={0.5} size={0.58} />
      <Coins a={handA} b={bankA} from={K.out[0]} to={K.out[1]} lift={0.75} /><Coins a={bankB} b={handB} from={K.pay[0]} to={K.pay[1]} lift={0.75} />
      <Tag lines={[`−${money(t.amount + t.fee)}`, `Kept on the ${wallet(a.wallet).name} side`]} at={[-3.75, 3.42, -2.3]} size={0.34} tone="teal" show={(x) => ramp(x, K.out[1] - 0.6, K.out[1])} />
      <Tag lines={[`${wallet(b.wallet).name} pays`, 'From money already here']} at={[3.75, 3.42, -2.3]} size={0.34} tone="teal" show={(x) => ramp(x, K.pay[0] - 0.4, K.pay[0] + 0.1)} />
      <Tag lines={[`+${money(t.amount)}`]} at={[-SENDER_X, 2.2, 0.7]} size={0.34} tone="good" show={(x) => ramp(x, K.pay[1] - 0.5, K.pay[1])} />
      <Tag lines={[a.name, wallet(a.wallet).name]} at={[SENDER_X, 2.16, 0.7]} size={0.2} tone="dark" show={(x) => 1 - ramp(x, K.out[1], K.out[1] + 0.5)} /><Tag lines={[b.name, wallet(b.wallet).name]} at={[-SENDER_X, 2.16, 0.7]} size={0.2} tone="dark" show={(x) => 1 - ramp(x, K.pay[1] - 1, K.pay[1] - 0.5)} />
      <Tag lines={main ? ['OneTap', 'Messages only, no money'] : ['Proposed link', 'Not connected today']} at={[0, 3.15, -3.1]} size={0.3} tone={main ? 'orange' : 'light'} show={(x) => (main ? ramp(x, 11.8, 12.4) : ramp(x, 2.4, 2.9) * (1 - ramp(x, 8.4, 8.9)) + ramp(x, 13, 13.5))} />
    </>
  );
}

/* Hodan receives the money. */
export const H = { ring: 0.7, up: 1.7, tap: 4.6, open: 4.95, add: 7.2 };
function Receive() {
  const t0: Transfer = TRANSFERS.main, waves = useRef<Group>(null);
  useScene((t) => waves.current?.children.forEach((r, i) => { const k = (t * 1.3 + i / 3) % 1; r.scale.setScalar(0.09 + k * 0.26); ((r as Mesh).material as MeshStandardMaterial).opacity = (ramp(t, H.ring, H.ring + 0.2) - ramp(t, 2.6, 3.2)) * (1 - k); }));
  return (
    <>
      <Sky top="#4c93cf" middle="#cbe6ef" low="#fdf0d8" /><Courtyard />
      <Person id="hodan" act={(t) => ({ x: 0, z: 0, yaw: 0, raise: ramp(t, H.up, H.up + 1.1), flat: ramp(t, 3.4, 4.8) - ramp(t, 9.3, 10.3), lookAtPhone: ramp(t, H.ring + 0.4, H.up + 0.5) * (1 - 0.95 * ramp(t, 10.6, 11.2)), look: V(t < H.ring + 0.3 ? -1.2 : 0.25, 1.45, 3), smile: 0.12 + 0.88 * ramp(t, 7.8, 8.8), hands: 0, thanks: ramp(t, 10.9, 11.5), nod: -0.08 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - H.ring) / 0.5)) * Math.PI)) + 0.13 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - 11.5) / 0.9)) * Math.PI)), settle: 1 - ramp(t, 3, 3.6) + ramp(t, 9.8, 10.6), brow: 0.8 * (ramp(t, H.ring, H.ring + 0.4) - ramp(t, 3.4, 4)) + 0.4 * ramp(t, 7.6, 8.2), taps: [{ at: H.tap, u: SPOT.alert[0], v: SPOT.alert[1] }] })}
        screen={(t) => (t < H.ring ? { kind: 'off' } : t < H.open ? { kind: 'alert', owner: 'hodan', from: 'axmed', amount: t0.amount, drop: Math.round(20 * ramp(t, H.ring, H.ring + 0.5)) / 20 } : { kind: 'wallet', id: 'edahab', owner: 'Hodan', balance: t < H.add ? t0.before.to : t > H.add + 0.9 ? t0.before.to + t0.amount : t0.before.to + Math.round((t0.amount * ramp(t, H.add, H.add + 0.9)) / 50) * 50, row: t > H.add ? { text: 'From Axmed, EVC Plus', amount: t0.amount } : undefined, glow: t > H.add ? Math.round(10 * (1 - ramp(t, 9.4, 10.2))) / 10 : 0 })} />
      <group ref={waves} position={[0.3, 0.86, 0.14]}>{[0, 1, 2].map((i) => <mesh key={i}><torusGeometry args={[1, 0.03, 8, 40]} /><meshBasicMaterial color="#ec5b0b" transparent depthTest={false} depthWrite={false} toneMapped={false} /></mesh>)}</group>
      <Tag lines={['+$20.00', 'From Axmed, EVC Plus']} at={[0.5, 1.53, 0.1]} size={0.095} tone="good" show={(t) => ramp(t, 10.4, 10.9)} />
    </>
  );
}

/* Seven wallets around OneTap. */
export const RING = 5.4;
export const angleOf = (i: number) => Math.PI / 2 - (i / 7) * Math.PI * 2;
export const visit = (i: number) => 3 + i * 2.8;
const onRing = (i: number, r: number, y = 0): V3 => [Math.cos(angleOf(i)) * r, y, Math.sin(angleOf(i)) * r];
const sample = [29_80, 25_00, 12_00, 18_50, 48_00, 9_40, 31_00];
/** When each of the five waves, and the short looks they give each other before that. */
const WAVES = [0.5, 1, 0, 0.8, 0.3];
const glance = (t: number, i: number): V3 => { const side = [1, -1, 1, 1, -1][i], k = ramp(t, 6 + i * 0.2, 6.5 + i * 0.2) - ramp(t, 7.6 + i * 0.2, 8.2 + i * 0.2); return [lerp((2 - i) * 0.4, side * 3, k), 1.6, lerp(4, 1.6, k)]; };
function Ring({ finale }: { finale?: boolean }) {
  // At the end the circle is turned by half a place, so nothing stands in front of OneTap.
  const half = finale ? 0.5 : 0;
  return (
    <>
      {finale ? <Sky top="#3b6fae" middle="#f0c39d" low="#ffe3bb" /> : <Sky top="#5b9bd3" middle="#d9e9ef" low="#f9efdc" />}
      <Ground colour="#dcc7a2" spot="#b4976b" /><Plaza r={9.6} /><Town count={110} inner={17} outer={32} from={0} to={Math.PI * 2} seed={31} />
      <Hub scale={1.35} pulse={() => 0.8} />
      {WALLETS.map((w, i) => {
        const yaw = Math.PI / 2 - angleOf(i + half), seen = (t: number) => (finale ? 0.8 : ramp(t, visit(i) - 0.5, visit(i)) * (1 - 0.75 * ramp(t, visit(i) + 2.8, visit(i) + 3.4)) + 0.75 * ramp(t, 22, 23) * 0.9);
        const p = onRing(i + 0.32, RING + 1.35, 1.12);
        return (
          <group key={w.id}>
            <Landmark id={w.id} at={onRing(i + half, RING)} yaw={yaw} />
            {!finale && <group position={p} rotation={[-0.06, yaw - 0.24, 0]}><PhoneModel scale={9.4} screen={() => ({ kind: 'wallet', id: w.id, owner: 'Demo user', balance: sample[i] })} /></group>}
            <Link a={[0, 2.3, 0]} b={onRing(i + half, RING - 0.2, 2.1)} lift={0.9} lit={(t) => Math.min(1, seen(t))} size={1.3} />
            {!finale && <Tag lines={['Proposed link']} at={onRing(i + 0.32, RING + 1.35, 2.13)} size={0.2} show={(t) => ramp(t, visit(i) + 0.4, visit(i) + 0.8) * (1 - ramp(t, visit(i) + 2.4, visit(i) + 2.7))} />}
          </group>
        );
      })}
      {finale && (['axmed', 'cabdi', 'hodan', 'yuusuf', 'sahra'] as const).map((id, i) => <Person key={id} id={id} act={(t) => { const go = ramp(t, 0, 2.6), up = ramp(t, 2.6 + i * 0.15, 3.5 + i * 0.15), back = ramp(t, 5.2 + i * 0.3, 5.9 + i * 0.3); return { x: (i - 2) * 0.98, z: RING + 3 - Math.abs(i - 2) * 0.34 - 1.9 * (1 - go), yaw: (2 - i) * 0.1, walk: { distance: 1.9 * go + i * 0.4, amount: ramp(t, -0.4, 0.3) * (1 - ramp(t, 2, 2.6)) }, raise: up * (1 - 0.999 * ramp(t, 7.4 + i * 0.2, 8.4 + i * 0.2)), lookAtPhone: up * (1 - back), look: V(...glance(t, i)), smile: 0.35 + 0.55 * back, wave: ramp(t, 8.9 + WAVES[i], 9.5 + WAVES[i]) * (1 - ramp(t, 11.6 + WAVES[i], 12.4 + WAVES[i])) }; }} screen={() => ({ kind: 'home' })} />)}
      {finale && <Tag lines={['No live connections', 'All links are proposed']} at={[0, 3.35, 0]} size={0.42} show={(t) => ramp(t, 8.2, 8.8)} />}
    </>
  );
}

const day = (at: V3, reach = 8): Look['sun'] => ({ at, colour: '#fff0d6', power: 3.1, reach });
const start = (id: SceneId) => STARTS[SCENES.findIndex((s) => s.id === id)];
const def = (id: string, scenes: SceneId[], look: Look, people: PersonId[], View: () => ReactNode): SetDef => ({ id, scenes, start: start(scenes[0]), look, people, View });
export const SETS: SetDef[] = [
  def('home', ['walk', 'app', 'finger'], { fog: ['#f7dcb8', 14, 40], sun: { at: [2.6, 4.4, 4.6], colour: '#ffe3bd', power: 2.7, reach: 5 }, fill: 0.62 }, ['axmed'], Home),
  def('ussd', ['ussd'], { fog: ['#c08a7c', 16, 46], sun: { at: [-6, 6, 5], colour: '#ffc79c', power: 1.9, reach: 9 }, fill: 0.5 }, [], Ussd),
  def('money', ['money'], { fog: ['#fbf1dd', 24, 62], sun: day([4, 8, 7], 9), fill: 0.6 }, ['axmed', 'hodan'], () => <TransferSet id="main" place="coast" />),
  def('receive', ['receive'], { fog: ['#fdf0d8', 18, 50], sun: day([3, 5.5, 5], 5), fill: 0.6 }, ['hodan'], Receive),
  def('seven', ['seven'], { fog: ['#f9efdc', 26, 64], sun: day([8, 13, 9], 12), fill: 0.62 }, [], () => <Ring />),
  def('to-zaad', ['to-zaad'], { fog: ['#f6e3c5', 24, 60], sun: day([-4, 8, 7], 9), fill: 0.6 }, ['axmed', 'cabdi'], () => <TransferSet id="zaad" place="hargeisa" />),
  def('to-sahal', ['to-sahal'], { fog: ['#ffd9a3', 24, 66], sun: { at: [5, 6, 7], colour: '#ffcb94', power: 2.9, reach: 9 }, fill: 0.55 }, ['cabdi', 'sahra'], () => <TransferSet id="sahal" place="bosaso" />),
  def('to-premier', ['to-premier'], { fog: ['#fbeed6', 22, 56], sun: day([4, 8, 7], 9), fill: 0.6 }, ['hodan', 'yuusuf'], () => <TransferSet id="premier" place="market" />),
  def('together', ['together'], { fog: ['#ffe3bb', 26, 64], sun: { at: [6, 11, 14], colour: '#ffdcb0', power: 3, reach: 13 }, fill: 0.58 }, ['axmed', 'cabdi', 'hodan', 'yuusuf', 'sahra'], () => <Ring finale />),
];
export const setAt = (t: number) => { let i = SETS.length - 1; while (i > 0 && SETS[i].start > t) i--; return i; };
