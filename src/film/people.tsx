import { use, useMemo, useRef } from 'react';
import { type Group, Matrix4, type Mesh, type MeshStandardMaterial, TextureLoader, Vector3 } from 'three';
import { type GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { PersonId } from './data';
import { clamp, PHONE, PhoneModel, ramp, useScene } from './kit';
import { type BodyPose, hang, type HandGoal, heartHand, holdPhone, mixHand, type PhoneGoal, Rig, STEP, talkHand, waveHand } from './rig';
import type { Screen } from './screens';
import { speech } from './voice';

// The people travel inside the app's own scripts, one script each. Some hosts do not hand out .glb files to every visitor.
const FILES: Record<PersonId, () => Promise<{ default: string }>> = {
  axmed: () => import('@/assets/people/axmed.glb?inline'), hodan: () => import('@/assets/people/hodan.glb?inline'), cabdi: () => import('@/assets/people/cabdi.glb?inline'),
  sahra: () => import('@/assets/people/sahra.glb?inline'), yuusuf: () => import('@/assets/people/yuusuf.glb?inline'),
};
const loader = new GLTFLoader();
// Pictures inside the model load through an <img>, which works in frames that do not allow fetching blobs.
loader.register((parser) => { (parser as unknown as { textureLoader: TextureLoader }).textureLoader = new TextureLoader(parser.options.manager); return { name: 'images' }; });
const loaded = new Map<PersonId, Promise<GLTF>>();
const load = (id: PersonId) => {
  let p = loaded.get(id);
  if (!p) {
    p = FILES[id]().then(({ default: url }) => loader.parseAsync(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer, ''));
    // After a lost connection the next visit to the scene tries again.
    p.catch(() => loaded.delete(id));
    loaded.set(id, p);
  }
  return p;
};
export const preloadPeople = (ids: PersonId[]) => ids.forEach((i) => void load(i));

export interface Tap { at: number; u: number; v: number }
export interface Act {
  x: number; z: number; yaw: number;
  /** 0 = arms down, 1 = phone up in front. */
  raise?: number;
  /** Height and distance of the phone, for showing it to the audience or holding it closer. */
  reach?: number;
  /** 1 = tipped back and away from the chest, so the audience can read it over the shoulder. */
  flat?: number;
  taps?: Tap[]; hold?: { from: number; to: number; u: number; v: number };
  walk?: { distance: number; amount: number };
  look?: Vector3; lookAtPhone?: number; smile?: number; brow?: number; talk?: number;
  /** How much the free hand joins in while speaking, 0..1. */
  hands?: number;
  /** Hand on the chest, and a waving hand, 0..1. */
  thanks?: number; wave?: number;
  nod?: number;
  /** 0 = stand evenly on both feet. */
  settle?: number;
  /** Small steps on the spot, 0..1. */
  pace?: number;
}

/** The hand the grip was designed for. Smaller hands sit closer, so the fingers still reach round the edge. */
const HAND = 0.183;
const ease = (k: number) => k * k * (3 - 2 * k);
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const pointing: Omit<HandGoal, 'wrist'> = { dir: v(0.58, 0.4, 0.6).normalize(), palm: v(0.5, -0.72, 0.2).normalize(), curl: 0.62, point: 1, thumb: 0.5 };

/** Which part of the glass the finger is over, and how close it is. */
function finger(t: number, taps: Tap[] = [], hold?: Act['hold']) {
  const all = [...taps.map((p) => ({ from: p.at - 0.1, to: p.at + 0.14, u: p.u, v: p.v })), ...(hold ? [hold] : [])].sort((a, b) => a.from - b.from);
  if (!all.length) return null;
  const up = ramp(t, all[0].from - 1, all[0].from - 0.3) * (1 - ramp(t, all.at(-1)!.to + 0.35, all.at(-1)!.to + 1));
  if (up <= 0) return null;
  let i = 0; while (i < all.length - 1 && t > (all[i].to + all[i + 1].from) / 2) i++;
  const prev = all[i], next = all[Math.min(all.length - 1, i + 1)], before = all[Math.max(0, i - 1)];
  const k = t > prev.to ? ramp(t, prev.to, next.from) : 1 - ramp(t, before.to, prev.from);
  const other = t > prev.to ? next : before;
  return { up, u: prev.u + (other.u - prev.u) * k, v: prev.v + (other.v - prev.v) * k, press: ramp(t, prev.from - 0.16, prev.from) * (1 - ramp(t, prev.to, prev.to + 0.16)) };
}

export function Person({ id, act, screen, phoneFrom = 0 }: { id: PersonId; act: (t: number) => Act; screen: (t: number) => Screen; /** `raise` at which the phone is in the hand. */ phoneFrom?: number }) {
  const gltf = use(load(id));
  const root = useRef<Group>(null), phone = useRef<Group>(null);
  const { body, rig } = useMemo(() => {
    const body = clone(gltf.scene) as Group;
    body.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; const mat = m.material as MeshStandardMaterial; if (mat.transparent) { m.castShadow = false; mat.depthWrite = false; m.renderOrder = /eyes/.test(mat.name) ? 1 : 2; } });
    const rig = new Rig(body); return { body, rig };
  }, [gltf]);

  useScene((t, film) => {
    const g = root.current; if (!g) return;
    const a = act(t), raise = a.raise ?? 0, reach = a.reach ?? 0, flat = a.flat ?? 0, eye = rig.eye.y, seed = id.charCodeAt(0) + id.length * 3;
    g.position.set(a.x, 0, a.z); g.rotation.y = a.yaw;
    const words = speech(id, film), beat = words.open * words.talking;
    const amount = a.walk?.amount ?? 0, still = 1 - amount;
    // Four seconds a breath, in faster than out.
    const b = ((t + seed) / 4.1) % 1, breath = b < 0.4 ? -Math.cos((b / 0.4) * Math.PI) : Math.cos(((b - 0.4) / 0.6) * Math.PI);
    const drift = (f: number, o: number) => Math.sin(t * f + seed + o) * 0.6 + Math.sin(t * f * 2.17 + seed * 1.7 + o) * 0.4;
    const hold = 1 - flat;
    const centre = v(0.035 + drift(0.5, 0) * 0.008 * hold, eye - 0.43 + (breath * 0.004 + drift(0.7, 2) * 0.007) * hold + reach * 0.12, 0.31 + reach * 0.1 + flat * 0.07 + drift(0.43, 4) * 0.006 * hold);
    const normal = v((-0.04 + drift(0.6, 1) * 0.05) * hold, 0.5 - reach * 0.12 + flat * 0.24, -0.84 + flat * 0.17).normalize(), upright = v(0, 1, 0).addScaledVector(normal, -normal.y).normalize();
    const goal: PhoneGoal = { centre, normal, up: upright };
    const phase = a.walk ? a.walk.distance / (STEP * 2) : 0, swing = Math.cos(phase * Math.PI * 2 - 0.25) * amount;
    const left = mixHand(hang(rig, 'Left', -swing, drift(0.8, 0) * still), holdPhone(goal, Math.max(0, HAND - rig.reach) * 0.9, flat * (id === 'hodan' ? 0.055 : 0.043)), raise);
    let right = hang(rig, 'Right', swing, drift(0.7, 3) * still);
    const talk = words.talking * (a.hands ?? 1);
    if (talk > 0) right = mixHand(right, talkHand(rig, t, beat), ease(talk));
    if (a.thanks) right = mixHand(right, heartHand(rig), a.thanks);
    if (a.wave) right = mixHand(right, waveHand(rig, t), a.wave);
    const f = finger(t, a.taps, a.hold);
    const X = new Vector3().crossVectors(upright, normal).normalize();
    if (f) {
      const at = centre.clone().addScaledVector(X, (f.u - 0.5) * PHONE.w).addScaledVector(upright, (0.5 - f.v) * PHONE.h).addScaledVector(normal, 0.009 + (1 - f.press) * 0.024);
      right = mixHand(right, { ...pointing, wrist: rig.wristFor('Right', at, pointing) }, f.up);
    }
    const every = (t + seed * 0.37) % 3.7, twice = seed % 2 ? (t + seed * 0.37) % 11.1 - 0.3 : -1;
    const shut = (x: number) => (x > 0 && x < 0.18 ? Math.sin((x / 0.18) * Math.PI) : 0), blink = Math.max(shut(every), shut(twice)), down = a.lookAtPhone ?? raise;
    // People rarely stare: the eyes hop between points close to what they look at, and the head follows only a little.
    const hop = (o: number) => { const n = (t + o) / 1.3, i = Math.floor(n), r = (k: number) => { const q = Math.sin((k + seed + o * 7) * 127.1) * 43758.5; return (q - Math.floor(q)) * 2 - 1; }; const k = Math.min(1, (n - i) * 1.3 / 0.09); return r(i - 1) + (r(i) - r(i - 1)) * k * k * (3 - 2 * k); };
    const leg = Math.tanh(2.6 * Math.sin((t + seed * 1.3) * (Math.PI * 2 / 11))) * (a.settle ?? 1) * hold;
    const pose: BodyPose = {
      left, right, lean: 0.02 + down * 0.06 + amount * 0.035 + words.talking * 0.02, sway: drift(0.55, 5) * 0.005 * still, turn: (drift(0.35, 6) * 0.04 + words.talking * drift(1.1, 7) * 0.05) * still * hold,
      shift: leg * 0.85, breath, tilt: (drift(0.6, 8) * 0.03 + words.talking * drift(1.5, 9) * 0.05) * hold, nod: (a.nod ?? 0) + beat * 0.07 - words.talking * 0.02,
      look: (a.look ?? v(0, eye, 4)).clone().lerp(centre.clone().add(v(0, 0.04, 0)), down), lookWeight: 0.95,
      gaze: [hop(0) * (0.05 + 0.05 * (1 - down)), hop(3) * 0.03 + down * 0.16],
      walk: a.walk ? { phase, amount } : undefined, pace: a.pace, paceAt: a.pace ? t * 0.9 : 0,
      face: { blink: clamp(Math.max(blink, down * 0.42 - (a.brow ?? 0) * 0.2)), smile: clamp((a.smile ?? 0.15) + drift(0.4, 2) * 0.05) * (1 - beat * 0.35), browUp: clamp((a.brow ?? 0) + words.talking * (0.15 + beat * 0.3)), jawOpen: words.open * 0.5 + (a.talk ?? 0), round: words.round * 0.55 * words.talking },
    };
    rig.apply(pose);
    if (phone.current) {
      // The phone sits in the hand, wherever the hand is on its way up.
      const p = phone.current, h = left.palm.clone(), along = raise > 0.98 ? upright : left.dir.clone().lerp(upright, raise).normalize();
      const n = raise > 0.98 ? normal : h.lerp(normal, raise).normalize(), y = along.clone().addScaledVector(n, -along.dot(n)).normalize(), x = new Vector3().crossVectors(y, n);
      p.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(x, y, n));
      p.position.copy(raise > 0.98 ? centre : left.wrist.clone().addScaledVector(left.dir, 0.1).addScaledVector(left.palm, 0.04).lerp(centre, ramp(raise, 0.3, 1)));
      p.visible = raise >= phoneFrom;
    }
  });
  return (
    <group ref={root}>
      <primitive object={body} />
      <group ref={phone}><PhoneModel screen={screen} /></group>
    </group>
  );
}
