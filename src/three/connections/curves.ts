import { CubicBezierCurve3, CurvePath, type Curve, LineCurve3, QuadraticBezierCurve3, Vector3 } from 'three';
import type { Connection } from '@/data/connections';
import type { InfraNode } from '@/data/nodes';

const GROUND = 0.07;
const CORNER = 0.7;

/** Straight ground runs joined by rounded corners, like pipework. */
function groundRoute(points: [number, number][]) {
  const pts = points.map(([x, z]) => new Vector3(x, GROUND, z));
  const path = new CurvePath<Vector3>();
  let from = pts[0];
  for (let i = 1; i < pts.length; i++) {
    const corner = pts[i];
    if (i === pts.length - 1) {
      path.add(new LineCurve3(from, corner));
      break;
    }
    const enter = corner.clone().add(pts[i - 1].clone().sub(corner).setLength(CORNER));
    const leave = corner.clone().add(pts[i + 1].clone().sub(corner).setLength(CORNER));
    path.add(new LineCurve3(from, enter));
    path.add(new QuadraticBezierCurve3(enter, corner, leave));
    from = leave;
  }
  return path as Curve<Vector3>;
}

/** Messages arc through the air between component tops. */
function arc(from: InfraNode, to: InfraNode, lift = 0.35) {
  const top = (n: InfraNode) => new Vector3(n.position[0], n.position[1] + n.height * 0.74, n.position[2]);
  const a = top(from);
  const b = top(to);
  const peak = Math.max(a.y, b.y) + lift + a.distanceTo(b) * 0.1;
  const c1 = a.clone().lerp(b, 0.22).setY(peak);
  const c2 = a.clone().lerp(b, 0.78).setY(peak);
  return new CubicBezierCurve3(a, c1, c2, b) as Curve<Vector3>;
}

export type Curves = Map<string, Curve<Vector3>>;
const cache = new WeakMap<Connection[], Curves>();
/** One curve per connection, built once for each scene. */
export function curvesFor(nodes: InfraNode[], connections: Connection[]): Curves {
  let made = cache.get(connections);
  if (!made) {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    made = new Map(connections.map((c) => [c.id, c.route ? groundRoute(c.route) : arc(byId.get(c.from)!, byId.get(c.to)!, c.lift)]));
    cache.set(connections, made);
  }
  return made;
}
