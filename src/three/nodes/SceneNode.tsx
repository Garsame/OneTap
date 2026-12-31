import { type ThreeEvent, useFrame } from '@react-three/fiber';
import { memo, useRef } from 'react';
import { type Group, MathUtils, type Mesh, MeshBasicMaterial } from 'three';
import type { InfraNode } from '@/data/nodes';
import { useReducedMotion } from '@/hooks/useMedia';
import { useUi } from '@/store/ui';
import { C } from '../theme';
import type { NodeTone } from '../scene/useSceneState';
import { SHAPES } from './shapes';

const RING: Record<NodeTone, string> = { none: C.navy, selected: C.navy, active: C.navy, error: C.red, wait: C.amber, success: C.green };

export const SceneNode = memo(function SceneNode({ node, tone, present = true, enter = false }: { node: InfraNode; tone: NodeTone; present?: boolean; /** Rise into place instead of simply being there. */ enter?: boolean }) {
  const Shape = SHAPES[node.shape ?? node.id];
  const root = useRef<Group>(null);
  const start = useRef({ position: node.position, scale: enter ? 0.01 : (node.scale ?? 1) });
  const ring = useRef<Mesh>(null);
  const reduced = useReducedMotion();
  const hovered = useUi((s) => s.hovered === node.id);
  const select = useUi((s) => s.select);
  const setUi = useUi((s) => s.set);

  useFrame(({ clock }, dt) => {
    const g = root.current;
    if (g) {
      // Components travel to their place in the new model, and shrink away when they are not part of it.
      const size = present ? (node.scale ?? 1) : 0.01;
      const [x, y, z] = node.position;
      if (reduced) { g.position.set(x, y, z); g.scale.setScalar(size); }
      else if (Math.abs(g.scale.x - size) > 0.001 || Math.abs(g.position.x - x) + Math.abs(g.position.y - y) + Math.abs(g.position.z - z) > 0.002) {
        g.position.set(MathUtils.damp(g.position.x, x, 5, dt), MathUtils.damp(g.position.y, y, 5, dt), MathUtils.damp(g.position.z, z, 5, dt));
        g.scale.setScalar(MathUtils.damp(g.scale.x, size, 6, dt));
      }
    }
    const m = ring.current;
    if (!m) return;
    const on = tone !== 'none' ? 1 : hovered ? 0.35 : 0;
    const mat = m.material as MeshBasicMaterial;
    mat.opacity += (on - mat.opacity) * (1 - Math.exp(-10 * dt));
    m.visible = mat.opacity > 0.01;
    m.scale.setScalar(tone === 'active' && !reduced ? 1 + Math.sin(clock.elapsedTime * 5) * 0.025 : 1);
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    if (e.pointerType === 'mouse') setUi({ hovered: node.id });
    document.body.style.cursor = 'pointer';
  };
  const out = () => {
    if (useUi.getState().hovered === node.id) setUi({ hovered: null });
    document.body.style.cursor = '';
  };
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // A drag that happens to end on a node is a rotation, not a click.
    if (e.delta > 6) return;
    select(node.id);
  };

  return (
    <group ref={root} position={start.current.position} scale={start.current.scale}>
      {tone === 'error' && <Alarm radius={node.radius / (node.scale ?? 1)} height={node.height / (node.scale ?? 1)} />}
      <group onPointerOver={over} onPointerOut={out} onClick={click}><Shape /></group>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.03} visible={false} raycast={() => null}>
        <ringGeometry args={[(node.radius / (node.scale ?? 1)) * 1.22, (node.radius / (node.scale ?? 1)) * 1.22 + 0.13, 72]} />
        <meshBasicMaterial color={RING[tone]} transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
});

/** A red shell around a failed component. It breathes slowly, and holds still when motion is reduced. */
function Alarm({ radius, height }: { radius: number; height: number }) {
  const mat = useRef<MeshBasicMaterial>(null);
  const reduced = useReducedMotion();
  useFrame(({ clock }) => { if (mat.current && !reduced) mat.current.opacity = 0.24 + Math.sin(clock.elapsedTime * 3.2) * 0.09; });
  return (
    <mesh position-y={height * 0.5} raycast={() => null} renderOrder={5}>
      <cylinderGeometry args={[radius * 1.16, radius * 1.16, height * 1.04, 40, 1, true]} />
      <meshBasicMaterial ref={mat} color={C.red} transparent opacity={0.26} depthWrite={false} toneMapped={false} side={2} />
    </mesh>
  );
}
