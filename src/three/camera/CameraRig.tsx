import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { type ComponentRef, useCallback, useEffect, useRef } from 'react';
import { MathUtils, type PerspectiveCamera, Vector3 } from 'three';
import type { InfraNode } from '@/data/nodes';
import { TOUR } from '@/data/tour';
import { useReducedMotion } from '@/hooks/useMedia';
import { useUi } from '@/store/ui';

export interface Pose { target: [number, number, number]; distance: number; azimuth: number; polar: number }

const HOME: Pose = { target: [0, 0.4, 0.4], distance: 36, azimuth: -0.13, polar: 0.9 };
/** Aspect ratio the poses were composed for. Narrower views step back to keep everything in frame. */
const COMPOSED_ASPECT = 1.75;

export interface Inset { right: number; bottom: number }

export function CameraRig({ inset, nodes, pose }: { inset: Inset; nodes: InfraNode[]; pose?: Pose }) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const reduced = useReducedMotion();
  const selected = useUi((s) => s.selected);
  const tourStep = useUi((s) => s.tourStep);
  const command = useUi((s) => s.command);
  const tween = useRef<gsap.core.Tween | null>(null);
  const offset = useRef({ x: 0, y: 0 });
  const started = useRef(false);

  const fit = useCallback((d: number, wide: boolean) => {
    const usable = Math.max(120, size.width - inset.right) / Math.max(120, size.height - inset.bottom);
    const k = wide ? Math.max(1, COMPOSED_ASPECT / usable) : Math.max(1, 1.1 / usable);
    // The view is narrowed by the panel, so distances are measured against the free area.
    return Math.min(d * k * (size.height / Math.max(120, size.height - inset.bottom)), 88);
  }, [size, inset.right, inset.bottom]);

  const fly = useCallback((pose: Pose, instant = false) => {
    const c = controls.current;
    if (!c) return;
    tween.current?.kill();
    const target = c.target.clone();
    const rel = camera.position.clone().sub(target);
    const from = { t: 0, d: rel.length(), az: Math.atan2(rel.x, rel.z), po: Math.acos(MathUtils.clamp(rel.y / rel.length(), -1, 1)) };
    // Turn the short way round.
    let az = pose.azimuth;
    while (az - from.az > Math.PI) az -= Math.PI * 2;
    while (az - from.az < -Math.PI) az += Math.PI * 2;
    const to = new Vector3(...pose.target);
    const p = { ...from };
    const apply = () => {
      c.target.lerpVectors(target, to, p.t);
      camera.position.setFromSphericalCoords(p.d, p.po, p.az).add(c.target);
      camera.lookAt(c.target);
      c.update();
    };
    const end = { t: 1, d: pose.distance, az, po: pose.polar };
    if (instant || reduced) {
      Object.assign(p, end);
      apply();
      return;
    }
    tween.current = gsap.to(p, { ...end, duration: 1.25, ease: 'power3.inOut', onUpdate: apply });
  }, [camera, reduced]);

  const current = useCallback((): Pose => {
    const c = controls.current!;
    return { target: c.target.toArray() as Pose['target'], distance: c.getDistance(), azimuth: c.getAzimuthalAngle(), polar: c.getPolarAngle() };
  }, []);

  // A tall view looks from higher up, which spreads the model over the free height.
  const home = useCallback((): Pose => ({ ...HOME, distance: fit(HOME.distance, true), polar: size.width / size.height < 1.35 ? 0.62 : HOME.polar }), [fit, size]);

  // Slide the picture away from panels that cover part of the canvas.
  useEffect(() => {
    const to = { x: inset.right / 2, y: inset.bottom / 2 };
    const apply = () => {
      const { x, y } = offset.current;
      if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) camera.clearViewOffset();
      else camera.setViewOffset(size.width, size.height, x, y, size.width, size.height);
      camera.updateProjectionMatrix();
    };
    const t = gsap.to(offset.current, { ...to, duration: reduced || !started.current ? 0 : 0.9, ease: 'power3.out', onUpdate: apply, onComplete: apply });
    return () => { t.kill(); };
  }, [camera, size, inset.right, inset.bottom, reduced]);

  // Tour stops win over a selection; with neither, the first view is the whole system.
  const poseKey = pose ? `pose-${pose.target}-${pose.distance}` : tourStep !== null ? `tour-${tourStep}` : selected;
  const picked = nodes.find((n) => n.id === selected);
  const lastKey = useRef<string | null>(null);
  useEffect(() => {
    const previous = lastKey.current;
    lastKey.current = poseKey;
    if (pose) {
      fly({ ...pose, distance: fit(pose.distance, pose.distance > 18) }, !started.current);
    } else if (tourStep !== null) {
      const s = TOUR[tourStep];
      fly({ target: s.target, distance: fit(s.distance, s.distance > 18), azimuth: s.azimuth, polar: s.polar }, !started.current);
    } else if (picked) {
      const n = picked;
      const now = started.current ? current() : HOME;
      fly({
        target: [n.position[0], n.position[1] + n.height * 0.45, n.position[2]],
        distance: fit(10 + n.radius * 3.6, false),
        // Keep the visitor's angle, within a range that shows the front of the node.
        azimuth: MathUtils.clamp(MathUtils.euclideanModulo(now.azimuth + Math.PI, Math.PI * 2) - Math.PI, -0.75, 0.75),
        polar: MathUtils.clamp(now.polar, 0.85, 1.15),
      }, !started.current);
    } else if (!started.current || previous) {
      fly(home(), !started.current);
    }
    started.current = true;
    // Resizes must not move a camera the visitor has placed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poseKey]);

  // Until the visitor moves the camera, keep the overview framed when the canvas changes size.
  const touched = useRef(false);
  useEffect(() => {
    if (pose) fly({ ...pose, distance: fit(pose.distance, pose.distance > 18) }, true);
    else if (!touched.current && !selected && tourStep === null) fly(home(), true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height]);

  const handled = useRef(command?.n ?? 0);
  useEffect(() => {
    if (!command || command.n === handled.current) return;
    handled.current = command.n;
    const now = current();
    touched.current = command.type !== 'overview' && command.type !== 'reset';
    switch (command.type) {
      case 'overview': fly(home()); break;
      case 'reset': fly(home()); break;
      case 'zoom-in': fly({ ...now, distance: Math.max(6, now.distance * 0.75) }); break;
      case 'zoom-out': fly({ ...now, distance: Math.min(90, now.distance * 1.33) }); break;
      case 'left': fly({ ...now, azimuth: now.azimuth - Math.PI / 6 }); break;
      case 'right': fly({ ...now, azimuth: now.azimuth + Math.PI / 6 }); break;
      case 'top': fly({ ...home(), azimuth: 0, polar: 0.06, distance: home().distance * 1.02 }); break;
    }
  }, [command, current, fly, home]);

  useEffect(() => () => { tween.current?.kill(); }, []);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.09}
      minDistance={6}
      maxDistance={90}
      minPolarAngle={0.05}
      maxPolarAngle={1.42}
      onStart={() => { tween.current?.kill(); touched.current = true; }}
      onChange={() => {
        const c = controls.current;
        if (!c) return;
        // Panning stops at the edge of the model, so it cannot be lost.
        const x = MathUtils.clamp(c.target.x, -14, 14);
        const z = MathUtils.clamp(c.target.z, -11, 12);
        const y = MathUtils.clamp(c.target.y, -1, 6);
        camera.position.x += x - c.target.x;
        camera.position.y += y - c.target.y;
        camera.position.z += z - c.target.z;
        c.target.set(x, y, z);
      }}
    />
  );
}
