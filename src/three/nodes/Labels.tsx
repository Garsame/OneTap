import { useFrame } from '@react-three/fiber';
import { type RefObject, useRef } from 'react';
import { MathUtils, Vector3 } from 'three';
import { EvidenceMark } from '@/components/ui/Evidence';
import type { InfraNode } from '@/data/nodes';
import type { NodeId } from '@/simulation/engine/types';
import { useUi } from '@/store/ui';
import type { SceneState } from '../scene/useSceneState';

export type LabelRefs = RefObject<Partial<Record<NodeId, HTMLDivElement | null>>>;

/** Real buttons above the canvas: crisp at any zoom, and every node can be reached from the keyboard. */
export function Labels({ refs, compact, state }: { refs: LabelRefs; compact: boolean; state: SceneState }) {
  const hovered = useUi((s) => s.hovered);
  const select = useUi((s) => s.select);
  const setUi = useUi((s) => s.set);
  return (
    <div className="pointer-events-none absolute inset-0 isolate overflow-hidden">
      {state.scene.nodes.map((n) => {
        const tag = compact ? undefined : state.tag(n);
        return (
          <div key={n.id} ref={(el) => { refs.current[n.id] = el; }} className="absolute top-0 left-0 will-change-transform" style={{ visibility: 'hidden' }}>
            <button
              type="button" className="node-label -translate-1/2" aria-label={`Inspect ${n.name}`}
              data-tone={state.tone(n.id)} data-dim={state.dim(n.id) || undefined} data-compact={compact || undefined} data-hover={hovered === n.id || undefined}
              // Stops here so the canvas does not read it as a click on empty space.
              onClick={(e) => { e.stopPropagation(); select(n.id); }}
              onPointerEnter={() => setUi({ hovered: n.id })}
              onPointerLeave={() => setUi({ hovered: null })}
            >
              <EvidenceMark evidence={n.evidence} size={9} />
              <span>{n.short}</span>
              {tag && <em>{tag}</em>}
            </button>
          </div>
        );
      })}
    </div>
  );
}

const v = new Vector3();
interface Spot { el: HTMLElement; x: number; y: number; w: number; h: number; id: NodeId }
const GAP = 2;
/** Runs inside the canvas and keeps each label over its node. Labels that would cover each other move up. */
export function LabelProjector({ refs, nodes }: { refs: LabelRefs; nodes: InfraNode[] }) {
  const placed = useRef(new Map<NodeId, Vector3>());
  const lift = useRef(new Map<NodeId, number>());
  useFrame(({ camera, size }, dt) => {
    const spots: Spot[] = [];
    for (const { id, position: [x, y, z], height } of nodes) {
      const el = refs.current[id];
      if (!el) continue;
      let at = placed.current.get(id);
      if (!at) placed.current.set(id, (at = new Vector3(x, y + height + 0.3, z)));
      // Same easing as the component it belongs to.
      at.set(MathUtils.damp(at.x, x, 5, dt), MathUtils.damp(at.y, y + height + 0.3, 5, dt), MathUtils.damp(at.z, z, 5, dt));
      const depth = camera.position.distanceTo(at);
      v.copy(at).project(camera);
      const visible = v.z < 1;
      el.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) continue;
      el.style.zIndex = String(1000 - Math.round(depth * 5));
      const b = el.firstElementChild as HTMLElement;
      spots.push({ el, id, x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height, w: b.offsetWidth, h: b.offsetHeight });
    }
    // The lowest label on screen keeps its place. The ones behind it have free space above.
    // On a phone there is not enough of it, so labels that would drift away are left out. Marked ones come first.
    const tight = size.width < 560;
    const marked = (s: Spot) => (tight && (s.el.firstElementChild as HTMLElement).dataset.tone !== 'none' ? 1 : 0);
    spots.sort((a, b) => marked(b) - marked(a) || b.y - a.y);
    const shown: Spot[] = [];
    for (const s of spots) {
      let y = s.y;
      for (let j = 0; j < shown.length; j++) {
        const o = shown[j];
        if (Math.abs(o.x - s.x) < (o.w + s.w) / 2 + GAP && Math.abs(o.y - y) < (o.h + s.h) / 2 + GAP) { y = o.y - (o.h + s.h) / 2 - GAP; j = -1; }
      }
      if (tight && s.y - y > 26) { s.el.style.visibility = 'hidden'; continue; }
      const up = MathUtils.damp(lift.current.get(s.id) ?? 0, s.y - y, 9, dt);
      lift.current.set(s.id, up);
      s.el.style.transform = `translate3d(${s.x}px, ${s.y - up}px, 0)`;
      s.y = y;
      shown.push(s);
    }
  });
  return null;
}
