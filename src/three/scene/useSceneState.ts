import { useMemo } from 'react';
import { type Connection, CONNECTIONS, connectionsOf } from '@/data/connections';
import { type InfraNode, NODES } from '@/data/nodes';
import type { SceneModel } from '@/data/architectures';
import { TOUR } from '@/data/tour';
import { sourceOf } from '@/simulation/engine/plan';
import type { Direction, NodeId, SimEvent, World } from '@/simulation/engine/types';
import type { Pose } from '../camera/CameraRig';
import { currentEvent, useSim } from '@/store/simulation';
import { useUi } from '@/store/ui';

export type NodeTone = 'none' | 'selected' | 'active' | 'error' | 'wait' | 'success';

/** What to draw and what is happening in it. Without one, the scene shows the main simulator. */
export interface SceneData {
  scene: SceneModel;
  direction: Direction;
  event?: SimEvent;
  done?: boolean;
  /** Components shown as failed, whatever the event says. */
  failed?: ReadonlySet<NodeId>;
  /** Components whose message lines are drawn as cut. */
  cut?: ReadonlySet<NodeId>;
  /** The event shows a steady state, so nothing else fades into the background. */
  steady?: boolean;
  /** Balances for the drawers and the settlement scale. */
  world?: World;
  /** Where the camera should stand. Without one, the visitor decides. */
  pose?: Pose;
}
export const BASE: SceneModel = { id: 'single', nodes: NODES, connections: CONNECTIONS, plates: [] };

/** One reading of "what should stand out now", shared by the 3D nodes, the lines and the labels. */
export function useSceneState(data?: SceneData) {
  const selected = useUi((s) => s.selected);
  const tourStep = useUi((s) => s.tourStep);
  const active = useSim((s) => s.active);
  const simDirection = useSim((s) => s.active?.direction ?? s.draft.direction);

  return useMemo(() => {
    const scene = data?.scene ?? BASE;
    const event = data ? data.event : currentEvent(active);
    const done = data ? !!data.done : !!active?.done;
    const failed = data?.failed;
    const tour = !data && tourStep !== null ? TOUR[tourStep].highlight : null;
    // The last frame of a run stays readable, but its lines stop flowing. A failure keeps showing where it broke.
    const flowing = !!event && (!done || (!!data && event.outcome === 'error')) && !tour;
    const hops = new Map([...(event?.info ?? []), ...(event?.funds ?? [])].map((h) => [h.id, h]));
    const near = selected ? new Set<NodeId>([selected, ...connectionsOf(selected, scene.connections).flatMap((c) => [c.from, c.to])]) : null;
    const source = sourceOf(data?.direction ?? simDirection);
    const isDown = (c: Connection) => !!failed && (failed.has(c.from) || failed.has(c.to));

    return {
      scene,
      hop: (c: Connection) => (flowing ? hops.get(c.id) : undefined),
      broken: (c: Connection) => {
        if (!data) return false;
        // Before a run: every message line of a cut component, and a missing permission. During one: only the lines in use.
        const cut = !!data.cut && (data.cut.has(c.from) || (data.cut.has(c.to) && c.kind !== 'oversight'));
        if (c.kind === 'oversight') return cut && c.evidence === 'unverified';
        if (!flowing) return cut && c.kind === 'information';
        return hops.has(c.id) && c.kind === 'information' && (cut || event.outcome === 'error');
      },
      emphasis: (c: Connection) => {
        if (tour) return tour.includes(c.from) || tour.includes(c.to) ? 1 : 0.16;
        if (flowing) return hops.has(c.id) ? 1 : data?.steady ? 0.45 : isDown(c) ? 0.4 : 0.13;
        if (selected) return c.from === selected || c.to === selected ? 1 : 0.1;
        return 0.85;
      },
      tone: (id: NodeId): NodeTone => {
        if (tour) return tour.includes(id) ? 'selected' : 'none';
        if (failed?.has(id)) return 'error';
        if (event?.nodes.includes(id) && !data?.steady) {
          if (event.outcome === 'error') return 'error';
          if (event.outcome === 'wait' || event.outcome === 'duplicate') return 'wait';
          return done ? 'success' : 'active';
        }
        return selected === id ? 'selected' : 'none';
      },
      dim: (id: NodeId) => (tour ? !tour.includes(id) : failed?.has(id) ? false : flowing && !data?.steady ? !event.nodes.includes(id) : near ? !near.has(id) : false),
      tag: (n: InfraNode) => {
        if (n.id === 'evc' || n.id === 'zaad') return source === n.id ? 'Source' : 'Destination';
        if (n.id === 'salaam') return source === 'evc' ? 'Source bank' : 'Destination bank';
        if (n.id === 'zbank') return source === 'zaad' ? 'Source bank' : 'Destination bank';
        return undefined;
      },
    };
  }, [active, data, simDirection, selected, tourStep]);
}
export type SceneState = ReturnType<typeof useSceneState>;
