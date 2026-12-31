import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Color, type Curve, DoubleSide, type Mesh, type MeshStandardMaterial, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import type { Connection } from '@/data/connections';
import { useReducedMotion } from '@/hooks/useMedia';
import { C } from '../theme';

/**
 * The gap pattern shows evidence and stays still: solid = confirmed, long dashes = proposed,
 * dots = unverified. The brightness that travels along it shows direction.
 */
const vertex = /* glsl */ `
  varying float vS;
  uniform float uLength;
  void main() {
    vS = uv.x * uLength;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const fragment = /* glsl */ `
  varying float vS;
  uniform vec3 uColor;
  uniform float uTime, uDir, uPeriod, uDuty, uOpacity, uActive;
  void main() {
    float cell = fract(vS / uPeriod);
    float aa = fwidth(vS / uPeriod);
    float mask = uDuty >= 1.0 ? 1.0 : 1.0 - smoothstep(uDuty - aa, uDuty + aa, cell);
    float speed = mix(0.9, 3.2, uActive);
    float p = fract(uDir * vS / 3.4 - uTime * speed / 3.4);
    float pulse = smoothstep(0.55, 0.95, p) * (1.0 - smoothstep(0.95, 1.0, p));
    float a = mask * mix(0.42 + 0.58 * pulse, 0.75 + 0.25 * pulse, uActive) * uOpacity;
    if (a < 0.01) discard;
    gl_FragColor = vec4(uColor, a);
    #include <colorspace_fragment>
  }`;

const LINE = { information: C.orange, funds: C.teal, oversight: '#5d6b84' } as const;
const PATTERN = { confirmed: [1, 1], proposed: [0.62, 0.68], unverified: [0.34, 0.42] } as const;

interface Props { c: Connection; curve: Curve<Vector3>; emphasis: number; active: boolean; rev: boolean; /** Something on this line has failed: it turns red and nothing gets past the middle. */ broken?: boolean; fadeIn?: boolean }

export function ConnectionLine({ c, curve, emphasis, active, rev, broken = false, fadeIn = false }: Props) {
  const reduced = useReducedMotion();
  const funds = c.kind === 'funds';
  const geometry = useMemo(() => new TubeGeometry(curve, 72, funds ? 0.085 : c.kind === 'oversight' ? 0.03 : 0.042, 6), [curve, funds, c.kind]);
  const material = useMemo(() => {
    const [period, duty] = PATTERN[c.evidence];
    return new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: {
        uLength: { value: curve.getLength() }, uColor: { value: new Color(LINE[c.kind]) },
        uTime: { value: 0 }, uDir: { value: 1 }, uPeriod: { value: period }, uDuty: { value: duty },
        uOpacity: { value: fadeIn ? 0 : 1 }, uActive: { value: 0 },
      },
    });
    // fadeIn only matters for the first frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.evidence, c.kind, curve]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);

  useFrame((state, dt) => {
    const u = material.uniforms;
    if (!reduced) u.uTime.value = state.clock.elapsedTime;
    u.uDir.value = rev ? -1 : 1;
    (u.uColor.value as Color).set(broken ? C.red : LINE[c.kind]);
    const k = 1 - Math.exp(-7 * dt);
    u.uOpacity.value += (emphasis - u.uOpacity.value) * k;
    u.uActive.value += ((active ? 1 : 0) - u.uActive.value) * k;
  });
  return (
    <>
      <mesh geometry={geometry} material={material} raycast={() => null} renderOrder={2} />
      {active && !reduced && <Packets c={c} curve={curve} rev={rev} broken={broken} />}
      {broken && <Break curve={curve} />}
    </>
  );
}

const tmp = new Vector3();
const tangent = new Vector3();
/** Small envelopes for messages, discs for funds: the difference never rests on colour alone. */
function Packets({ c, curve, rev, broken }: Pick<Props, 'c' | 'curve' | 'rev' | 'broken'>) {
  const refs = useRef<(Mesh | null)[]>([]);
  const funds = c.kind === 'funds';
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return;
      const t = (clock.elapsedTime * 0.55 + i / 3) % 1;
      // A blocked message runs to the break, stops there and turns red.
      const along = broken ? Math.min(0.44, t * 0.75) : t;
      const s = rev ? 1 - along : along;
      if (broken) (m.material as MeshStandardMaterial).color.set(along > 0.42 ? C.red : funds ? C.teal : C.orange);
      curve.getPointAt(s, tmp);
      m.position.copy(tmp);
      if (funds) m.position.y = 0.2;
      else {
        curve.getTangentAt(s, tangent);
        m.lookAt(tmp.x + tangent.x, tmp.y + tangent.y, tmp.z + tangent.z);
      }
      m.scale.setScalar(Math.min(1, Math.sin(Math.PI * t) * 3));
    });
  });
  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(m) => { refs.current[i] = m; }} raycast={() => null} renderOrder={3}>
          {funds ? <cylinderGeometry args={[0.26, 0.26, 0.12, 24]} /> : <boxGeometry args={[0.26, 0.05, 0.36]} />}
          <meshStandardMaterial color={funds ? C.teal : C.orange} roughness={0.4} />
        </mesh>
      ))}
    </>
  );
}

const UP = new Vector3(0, 1, 0);
/** A red cross at the middle of a line that has failed. */
function Break({ curve }: { curve: Curve<Vector3> }) {
  const at = useMemo(() => curve.getPointAt(0.5).add(UP.clone().multiplyScalar(0.25)), [curve]);
  return (
    <group position={at}>
      {[Math.PI / 4, -Math.PI / 4].map((r) => (
        <mesh key={r} rotation={[-0.6, 0, r]} raycast={() => null} renderOrder={4}>
          <boxGeometry args={[0.95, 0.17, 0.17]} />
          <meshBasicMaterial color={C.red} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
