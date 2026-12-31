import { type Bone, Matrix4, type Mesh, type Object3D, Quaternion, Vector3 } from 'three';

/**
 * Poses a person by goals ("this hand holds a phone here", "look there", "the foot stands here") instead
 * of recorded clips, so every frame of the film can be drawn from the time alone and the film can be
 * paused, rewound or jumped through. All positions are in the person's own space: +z is forward, metres.
 */
export interface HandGoal { wrist: Vector3; /** towards the fingertips */ dir: Vector3; /** out of the palm */ palm: Vector3; curl: number; /** 0 = like the others, 1 = stretched out to tap */ point?: number; thumb?: number }
export interface PhoneGoal { centre: Vector3; normal: Vector3; up: Vector3 }
export interface BodyPose {
  /** Height of the hips compared with standing. */
  drop?: number;
  lean?: number; turn?: number; sway?: number;
  look?: Vector3; lookWeight?: number;
  /** Weight on the left leg (1), the right (-1) or both (0). */
  shift?: number;
  /** -1 = breathed out, 1 = breathed in. */
  breath?: number;
  /** Head: forward nod and sideways tilt, in radians. */
  nod?: number; tilt?: number;
  /** Where the eyes point compared with the head: to the person's left and down, in radians. */
  gaze?: [number, number];
  /** Small steps on the spot, for turning round. */
  pace?: number; paceAt?: number;
  left: HandGoal; right: HandGoal;
  /** Position in the walking cycle, or undefined when standing. */
  walk?: { phase: number; amount: number };
  face?: Partial<Record<'blink' | 'smile' | 'browUp' | 'jawOpen' | 'round', number>>;
}

/** The order in which the face shapes are stored in the people files. */
const FACE = ['blink', 'smile', 'browUp', 'jawOpen', 'round'] as const;
const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const basis = (d: Vector3, r: Vector3) => {
  const x = d.clone().normalize(), z = new Vector3().crossVectors(x, r).normalize(), y = new Vector3().crossVectors(z, x);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
};
/** The turn that takes direction d0 (with r0 fixing the roll) onto d1 (with r1). */
const turnTo = (d0: Vector3, r0: Vector3, d1: Vector3, r1: Vector3) => basis(d1, r1).multiply(basis(d0, r0).invert());

interface Rest { pos: Vector3; quat: Quaternion; local: Quaternion; localPos: Vector3 }
type Side = 'Left' | 'Right';

export class Rig {
  private bones = new Map<string, Bone>();
  private rest = new Map<string, Rest>();
  private faces: Mesh[] = [];
  private eyes?: Mesh;
  private inv = new Matrix4();
  /** Fingertip seen from the wrist in hand space, for a pointing hand. */
  private tip = { Left: v(0, 0, 0), Right: v(0, 0, 0) };
  readonly eye = v(0, 1.6, 0.1);
  /** Wrist to the last joint of the middle finger. */
  reach = 0.16;
  /** Left shoulder joint, and the length from there to the wrist. */
  readonly shoulder = v(0, 0, 0);
  armLength = 0.5;

  constructor(readonly root: Object3D) {
    root.traverse((o) => {
      if ((o as Bone).isBone) this.bones.set(o.name, o as Bone);
      const m = o as Mesh;
      if (m.isMesh && m.morphTargetInfluences?.length === FACE.length) this.faces.push(m);
      if (m.isMesh && m.morphTargetInfluences?.length === 2) this.eyes = m;
    });
    root.updateMatrixWorld(true);
    this.inv.copy(root.matrixWorld).invert();
    for (const [n, b] of this.bones) this.rest.set(n, { pos: this.pos(b), quat: this.quat(b), local: b.quaternion.clone(), localPos: b.position.clone() });
    this.eye.copy(this.r('Head').pos).add(v(0, 0.08, 0.1));
    for (const s of ['Left', 'Right'] as const) {
      this.fingers(s, 0.55, 1);
      const hand = this.b(`${s}Hand`);
      hand.updateMatrixWorld(true);
      const i3 = this.b(`${s}HandIndex3`), i2 = this.b(`${s}HandIndex2`);
      const end = this.pos(i3), step = end.clone().sub(this.pos(i2));
      this.tip[s] = end.addScaledVector(step, 0.85).sub(this.pos(hand)).applyQuaternion(this.quat(hand).invert());
    }
    this.reset();
    this.shoulder.copy(this.r('LeftArm').pos); this.shoulder.y -= 0.012;
    this.armLength = this.shoulder.distanceTo(this.r('LeftForeArm').pos) + this.r('LeftForeArm').pos.distanceTo(this.r('LeftHand').pos);
    this.reach = this.r('LeftHand').pos.distanceTo(this.r('LeftHandMiddle3').pos);
  }

  private b(n: string) { const b = this.bones.get(n); if (!b) throw new Error(`No bone ${n}`); return b; }
  private r(n: string) { return this.rest.get(n)!; }
  private pos(o: Object3D) { return new Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(this.inv); }
  private quat(o: Object3D) { const q = new Quaternion(); new Matrix4().multiplyMatrices(this.inv, o.matrixWorld).decompose(new Vector3(), q, new Vector3()); return q; }
  private setQuat(b: Bone, q: Quaternion) { b.quaternion.copy(this.quat(b.parent!).invert().multiply(q)); b.updateMatrixWorld(true); }
  private reset() { for (const [n, b] of this.bones) { b.quaternion.copy(this.r(n).local); b.position.copy(this.r(n).localPos); } }

  private palmRest(s: Side) {
    const h = this.r(`${s}Hand`).pos;
    const n = new Vector3().crossVectors(this.r(`${s}HandIndex1`).pos.clone().sub(h), this.r(`${s}HandPinky1`).pos.clone().sub(h)).normalize();
    return s === 'Left' ? n.negate() : n;
  }

  /** Two-bone reach: upper + lower limb bend so the end lands on the goal, with the joint pushed towards the pole. */
  private limb(upper: string, lower: string, end: string, goal: Vector3, pole: Vector3, restBend: Vector3, endRoll?: { rest: Vector3; want: Vector3 }) {
    const U = this.r(upper), L = this.r(lower), E = this.r(end);
    const a = U.pos.distanceTo(L.pos), c = L.pos.distanceTo(E.pos);
    const from = this.pos(this.b(upper)), to = goal.clone().sub(from);
    const len = Math.min(to.length(), (a + c) * 0.999), dir = to.normalize();
    const along = (a * a - c * c + len * len) / (2 * len), out = Math.sqrt(Math.max(0, a * a - along * along));
    const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const joint = from.clone().addScaledVector(dir, along).addScaledVector(side, out);
    const d1 = joint.clone().sub(from).normalize(), d2 = from.clone().addScaledVector(dir, len).sub(joint).normalize();
    // The joint bends away from the pole, so the bend direction is -side.
    const u0 = L.pos.clone().sub(U.pos), l0 = E.pos.clone().sub(L.pos), bend = side.clone().negate();
    this.setQuat(this.b(upper), turnTo(u0, restBend, d1, bend).multiply(U.quat));
    const straight = turnTo(l0, restBend, d2, bend);
    if (endRoll) {
      // Half of the wrist's roll happens in the forearm, as it does in a real arm.
      const roll = turnTo(l0, endRoll.rest, d2, endRoll.want);
      if (straight.dot(roll) < 0) roll.set(-roll.x, -roll.y, -roll.z, -roll.w);
      straight.slerp(roll, 0.55);
    }
    this.setQuat(this.b(lower), straight.multiply(L.quat));
  }

  private fingers(s: Side, curl: number, point: number, thumb = curl) {
    const palm = this.palmRest(s);
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky'] as const) {
      const k = f === 'Index' ? curl * (1 - point) + 0.06 * point : curl;
      for (const i of [1, 2, 3]) {
        const n = `${s}Hand${f}${i}`, r = this.r(n);
        const d = this.r(`${s}Hand${f}${Math.min(3, i + 1)}`).pos.clone().sub(this.r(`${s}Hand${f}${Math.min(2, i)}`).pos).normalize();
        const axis = new Vector3().crossVectors(d, palm).normalize().applyQuaternion(r.quat.clone().invert());
        this.b(n).quaternion.copy(r.local).multiply(new Quaternion().setFromAxisAngle(axis, k * [1.15, 1.5, 1][i - 1]));
      }
    }
    const t1 = this.r(`${s}HandThumb2`).pos.clone().sub(this.r(`${s}HandThumb1`).pos).normalize();
    const across = this.r(`${s}HandPinky1`).pos.clone().sub(this.r(`${s}HandIndex1`).pos).normalize();
    const swing = new Vector3().crossVectors(t1, across.multiplyScalar(0.6).add(palm.clone().multiplyScalar(0.8))).normalize();
    for (const i of [1, 2, 3]) {
      const n = `${s}HandThumb${i}`, r = this.r(n);
      this.b(n).quaternion.copy(r.local).multiply(new Quaternion().setFromAxisAngle(swing.clone().applyQuaternion(r.quat.clone().invert()), thumb * [0.35, 0.5, 0.6][i - 1]));
    }
  }

  private handTurn(s: Side, g: HandGoal) {
    const h = this.r(`${s}Hand`);
    return turnTo(this.r(`${s}HandMiddle1`).pos.clone().sub(h.pos), this.palmRest(s), g.dir, g.palm);
  }

  private arm(s: Side, g: HandGoal, breath = 0) {
    const sign = s === 'Left' ? 1 : -1;
    // Elbows hang down, slightly out and back.
    const pole = v(sign * 0.45, -0.85, -0.45);
    // The collarbone follows the arm down, otherwise the shoulders look shrugged.
    const low = Math.max(0, Math.min(1, (this.pos(this.b(`${s}Arm`)).y - g.wrist.y) / 0.5));
    const clav = this.b(`${s}Shoulder`);
    this.setQuat(clav, new Quaternion().setFromAxisAngle(Z, -sign * (0.16 * low - breath * 0.018)).multiply(this.quat(clav)));
    this.limb(`${s}Arm`, `${s}ForeArm`, `${s}Hand`, g.wrist, pole, Z, { rest: this.palmRest(s), want: g.palm });
    this.fingers(s, g.curl, g.point ?? 0, g.thumb ?? g.curl);
    this.setQuat(this.b(`${s}Hand`), this.handTurn(s, g).multiply(this.r(`${s}Hand`).quat));
  }

  /** Where the wrist must be so that a pointing finger touches `at`. */
  wristFor(s: Side, at: Vector3, g: Omit<HandGoal, 'wrist'>) {
    const q = this.handTurn(s, { ...g, wrist: at }).multiply(this.r(`${s}Hand`).quat);
    return at.clone().sub(this.tip[s].clone().applyQuaternion(q));
  }

  apply(p: BodyPose) {
    this.root.updateMatrixWorld(true);
    this.inv.copy(this.root.matrixWorld).invert();
    this.reset();
    const hips = this.b('Hips'), stride = p.walk ? p.walk.amount : 0, ph = (p.walk?.phase ?? 0) * Math.PI * 2;
    // The body is lowest when both feet are down and highest over the standing leg, and it leans over that leg.
    const over = Math.cos(ph - 1.88), shift = (p.shift ?? 0) * (1 - stride);
    hips.position.y += (p.drop ?? -0.012) - stride * (0.02 + 0.016 * Math.cos(2 * (ph - 0.31))) - Math.abs(shift) * 0.012;
    hips.position.x += (p.sway ?? 0) + stride * 0.024 * over + shift * 0.042;
    hips.updateMatrixWorld(true);
    const spin = (n: string, x: number, y: number, z = 0) => {
      const b = this.b(n);
      const q = new Quaternion().setFromAxisAngle(Y, y).multiply(new Quaternion().setFromAxisAngle(v(1, 0, 0), x)).multiply(new Quaternion().setFromAxisAngle(Z, z));
      this.setQuat(b, q.multiply(this.quat(b)));
    };
    // The free side of the hips drops, and the shoulders answer the other way.
    const roll = stride * 0.045 * over + shift * 0.07, twist = -stride * 0.12 * Math.cos(ph) + shift * 0.05;
    spin('Hips', 0, twist, roll);
    const lean = (p.lean ?? 0) / 3, turn = ((p.turn ?? 0) - twist + stride * 0.1 * Math.cos(ph)) / 3, breath = p.breath ?? 0;
    for (const n of ['Spine', 'Spine1', 'Spine2']) spin(n, lean - breath * 0.007, turn, -(p.sway ?? 0) * 0.5 - roll * 0.42);
    if (p.look) {
      const eye = this.pos(this.b('Head')).add(v(0, 0.07, 0.08));
      const d = p.look.clone().sub(eye), w = p.lookWeight ?? 1;
      const yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(d.x, d.z))) * w, pitch = Math.max(-0.55, Math.min(0.62, Math.atan2(-d.y, Math.hypot(d.x, d.z)))) * w;
      // A moving chest under a steady head: the neck takes back what the breath and the steps add.
      const tilt = p.tilt ?? 0, nod = (p.nod ?? 0) + breath * 0.012;
      spin('Neck', pitch * 0.35 + nod * 0.4, (yaw - (p.turn ?? 0) - stride * 0.1 * Math.cos(ph)) * 0.35, tilt * 0.4 + roll * 0.15);
      spin('Head', pitch * 0.5 + nod * 0.6, (yaw - (p.turn ?? 0) - stride * 0.1 * Math.cos(ph)) * 0.55, tilt * 0.6 + roll * 0.1);
    }
    for (const [s, sign, off] of [['Left', 1, 0], ['Right', -1, 0.5]] as const) {
      const A = this.r(`${s}Foot`).pos;
      // One full cycle is two steps. For six tenths of it the foot is on the ground, moving back under the body,
      // so for a moment both feet are down. The heel lands first and leaves first.
      const c = ((((p.walk?.phase ?? 0) + off) % 1) + 1) % 1, down = c < DUTY, half = STEP * DUTY;
      const u = down ? c / DUTY : (c - DUTY) / (1 - DUTY);
      const z = down ? half - u * half * 2 : -half + half * 2 * (u * u * u * (u * (6 * u - 15) + 10));
      const pitch = stride * curve(c), push = Math.sin(Math.max(0, curve(DUTY))) * 0.13;
      const lift = down ? Math.sin(Math.max(0, curve(c))) * 0.13 : push * (1 - u) ** 1.3 + 0.045 * Math.sin(Math.PI * u);
      // Standing, the foot on the free side rests a little ahead and outside.
      const free = Math.max(0, -sign * shift), pace = (p.pace ?? 0) * Math.max(0, Math.sin(Math.PI * 2 * ((p.paceAt ?? 0) + off))) * 0.05;
      const foot = v(sign * (0.092 - stride * 0.03 + free * 0.03), A.y + lift * stride + pace, A.z + z * stride + (1 - stride) * ((s === 'Left' ? 0.03 : -0.03) + free * 0.06));
      this.limb(`${s}UpLeg`, `${s}Leg`, `${s}Foot`, foot, v(sign * (0.12 + free * 0.22), 0, 1), v(0, 0, -1));
      const f = this.b(`${s}Foot`);
      this.setQuat(f, new Quaternion().setFromAxisAngle(Y, sign * (0.12 + free * 0.16)).multiply(new Quaternion().setFromAxisAngle(v(1, 0, 0), pitch)).multiply(this.r(`${s}Foot`).quat.clone()));
      if (down && pitch > 0.02) spin(`${s}ToeBase`, -pitch * 0.85, 0);
    }
    this.arm('Left', p.left, breath);
    this.arm('Right', p.right, breath);
    for (const m of this.faces) FACE.forEach((k, i) => { m.morphTargetInfluences![i] = p.face?.[k] ?? 0; });
    if (this.eyes?.morphTargetInfluences) { this.eyes.morphTargetInfluences[0] = (p.gaze?.[0] ?? 0) / 0.3; this.eyes.morphTargetInfluences[1] = (p.gaze?.[1] ?? 0) / 0.2; }
  }
}

/** Part of a cycle that a foot is on the ground. */
const DUTY = 0.6;
/** How the foot tips through a cycle: toes up on landing, flat, heel up to push off, toes up again. */
const TIPS = [[0, -0.3], [0.09, 0], [0.36, 0], [0.6, 0.8], [0.74, 0.45], [0.9, -0.22], [1, -0.3]] as const;
function curve(c: number) { let i = 0; while (i < TIPS.length - 2 && TIPS[i + 1][0] <= c) i++; const [a, x] = TIPS[i], [b, y] = TIPS[i + 1], k = (c - a) / (b - a); return x + (y - x) * k * k * (3 - 2 * k); }
/** Length of one step in metres. A cycle moves the body two steps. */
export const STEP = 0.62;

export const mixV = (a: Vector3, b: Vector3, k: number) => a.clone().lerp(b, k);
export const mixHand = (a: HandGoal, b: HandGoal, k: number): HandGoal => ({
  wrist: mixV(a.wrist, b.wrist, k).add(v(0, 0, 0.1 * Math.sin(Math.PI * k))),
  dir: mixV(a.dir, b.dir, k).normalize(), palm: mixV(a.palm, b.palm, k).normalize(),
  curl: a.curl + (b.curl - a.curl) * k, point: (a.point ?? 0) + ((b.point ?? 0) - (a.point ?? 0)) * k, thumb: (a.thumb ?? a.curl) + ((b.thumb ?? b.curl) - (a.thumb ?? a.curl)) * k,
});

/** An arm hanging beside the body, measured on the person; swing is -1..1 for walking. */
export const hang = (rig: Rig, s: Side, swing = 0, loose = 0): HandGoal => {
  const x = s === 'Left' ? 1 : -1, { shoulder, armLength: arm } = rig, a = 0.08 + swing * 0.32 + loose * 0.03, l = arm * (0.965 - 0.07 * Math.max(0, swing));
  return { wrist: v(x * (shoulder.x + 0.085), shoulder.y - Math.cos(a) * l, shoulder.z + Math.sin(a) * l), dir: v(x * 0.02, -1, 0.2 + Math.max(0, swing) * 0.5 + swing * 0.2).normalize(), palm: v(-x, 0, -0.28).normalize(), curl: 0.3 + loose * 0.03, thumb: 0.25 };
};
/** The free hand while talking: in front of the body, palm half open, moving with the words. */
export const talkHand = (rig: Rig, t: number, beat: number): HandGoal => {
  const { shoulder: s, armLength: arm } = rig, w = Math.sin(t * 2.3) * 0.5 + Math.sin(t * 3.7 + 1) * 0.5;
  return { wrist: v(-(s.x + 0.005 + w * 0.04), s.y - arm * (0.62 - beat * 0.1), s.z + arm * (0.5 + w * 0.05)), dir: v(0.12 + w * 0.22, 0.28 + beat * 0.3, 0.95).normalize(), palm: v(0.9, 0.38 + w * 0.2, -0.2).normalize(), curl: 0.2 - beat * 0.1, thumb: 0.1 };
};
/** A hand laid on the chest, for thanks. */
export const heartHand = (rig: Rig): HandGoal => ({ wrist: v(-rig.shoulder.x * 0.62, rig.shoulder.y - 0.17, rig.shoulder.z + 0.17), dir: v(0.93, 0.36, 0.02).normalize(), palm: v(0.02, 0.05, -1).normalize(), curl: 0.1, thumb: 0.15 });
/** A raised hand, waving. */
export const waveHand = (rig: Rig, t: number): HandGoal => {
  const w = Math.sin(t * 9) * 0.5, { shoulder: s, armLength: arm } = rig;
  return { wrist: v(-(s.x + 0.2 + w * 0.05), s.y + 0.12, s.z + arm * 0.3), dir: v(-w * 0.8, 1, 0.05).normalize(), palm: v(0, 0, 1), curl: 0.08, thumb: 0.05 };
};

/** The left hand under a phone, thumb along its edge. */
export const holdPhone = (p: PhoneGoal, shorter = 0, behind = 0): HandGoal => {
  const right = new Vector3().crossVectors(p.up, p.normal).normalize();
  // For the holder, the phone's right side is on their left (+x), so fingers wrap towards -x.
  const across = p.up.clone().multiplyScalar(0.55 + shorter * 8 + behind * 22).addScaledVector(right, right.x > 0 ? -0.84 : 0.84).normalize();
  return { wrist: p.centre.clone().addScaledVector(across, -0.112 + shorter).addScaledVector(p.normal, -0.04 - behind).addScaledVector(p.up, -behind * 0.5), dir: across, palm: p.normal.clone(), curl: 0.24, thumb: 0.45 };
};
