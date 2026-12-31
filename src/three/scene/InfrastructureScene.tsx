import { AdaptiveDpr, PerformanceMonitor, RoundedBox } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { NeutralToneMapping } from 'three';
import type { Plate } from '@/data/architectures';
import { DECK_Y } from '@/data/nodes';
import { useSim } from '@/store/simulation';
import { useUi } from '@/store/ui';
import { CameraRig, type Inset, type Pose } from '../camera/CameraRig';
import { ConnectionLine } from '../connections/ConnectionLine';
import { curvesFor } from '../connections/curves';
import { LabelProjector, type LabelRefs, Labels } from '../nodes/Labels';
import { SceneNode } from '../nodes/SceneNode';
import { SceneWorld } from '../nodes/shapes';
import { C, M } from '../theme';
import { TextPlate } from './TextPlate';
import { type SceneData, type SceneState, useSceneState } from './useSceneState';
import { usePresence } from './usePresence';

function Stage() {
  return (
    <group>
      <RoundedBox args={[29, 0.5, 23.4]} radius={0.22} smoothness={3} position={[0, -0.25, 0.6]} material={M.funds} receiveShadow />
      <RoundedBox args={[14.6, DECK_Y, 10.4]} radius={0.14} smoothness={3} position={[0, DECK_Y / 2, -5.4]} material={M.deck} receiveShadow castShadow />
      <TextPlate text="Information layer: messages only" width={6.4} height={0.42} align="left" position={[-3.75, DECK_Y + 0.012, -0.72]} rotation={[-Math.PI / 2, 0, 0]} color={C.orange} weight={600} />
      <TextPlate text="Funds layer: held and moved by regulated partners" width={9.4} height={0.42} align="right" position={[8.9, 0.012, 11.55]} rotation={[-Math.PI / 2, 0, 0]} color="#00737c" weight={600} />
    </group>
  );
}

/** Shadows come from things that do not move, so they are drawn on demand instead of every frame. */
function StaticShadows({ trigger }: { trigger: unknown }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    // Keep redrawing while components move to a new place, then stop.
    const t = setInterval(() => { gl.shadowMap.needsUpdate = true; }, 60);
    const end = setTimeout(() => clearInterval(t), 1700);
    return () => { clearInterval(t); clearTimeout(end); };
  }, [gl, trigger]);
  return null;
}

const PLATE = { funds: '#00737c', information: C.orange, navy: C.navy } as const;
const GroundPlate = ({ p }: { p: Plate }) => (
  <TextPlate text={p.text} width={p.width} height={0.42} position={[p.at[0], p.y ?? 0.015, p.at[1]]} rotation={[-Math.PI / 2, 0, 0]} color={PLATE[p.tone]} weight={600} />
);

function World({ inset, labels, state, pose }: { inset: Inset; labels: LabelRefs; state: SceneState; pose?: Pose }) {
  const showInfo = useUi((s) => s.showInfo);
  const showFunds = useUi((s) => s.showFunds);
  const count = useSim((s) => s.world.transactions.length);
  const { scene } = state;
  const curves = curvesFor(scene.nodes, scene.connections);
  const nodes = usePresence(scene.nodes, 700);
  const [first] = useState(scene.id);
  const changed = useRef(false);
  if (scene.id !== first) changed.current = true;

  return (
    <>
      <color attach="background" args={[C.background]} />
      <hemisphereLight args={['#ffffff', '#d9d5cb', 1.75]} />
      <directionalLight
        position={[-9, 20, 13]} intensity={2.1} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={5}
        shadow-camera-left={-19} shadow-camera-right={19} shadow-camera-top={17} shadow-camera-bottom={-17} shadow-camera-near={2} shadow-camera-far={52}
      />
      <Stage />
      {scene.slab && <RoundedBox key={scene.id} args={[scene.slab.size[0], 0.14, scene.slab.size[1]]} radius={0.06} smoothness={2} position={[scene.slab.at[0], 0.07, scene.slab.at[1]]} material={M.white} receiveShadow />}
      {scene.plates.map((p) => <GroundPlate key={p.text} p={p} />)}
      {scene.connections.map((c) => {
        if (c.kind === 'funds' ? !showFunds : !showInfo) return null;
        const hop = state.hop(c);
        // The key carries the scene, so a line is redrawn when either end has moved.
        return <ConnectionLine key={`${scene.id}-${c.id}`} c={c} curve={curves.get(c.id)!} emphasis={state.emphasis(c)} active={!!hop} rev={!!hop?.rev} broken={state.broken(c)} fadeIn={changed.current} />;
      })}
      {nodes.map(({ item, present }) => <SceneNode key={item.id} node={item} tone={present ? state.tone(item.id) : 'none'} present={present} enter={changed.current} />)}
      <StaticShadows trigger={`${count}-${scene.id}`} />
      <CameraRig inset={inset} nodes={scene.nodes} pose={pose} />
      <LabelProjector refs={labels} nodes={scene.nodes} />
    </>
  );
}

const NO_INSET: Inset = { right: 0, bottom: 0 };

export default function InfrastructureScene({ inset = NO_INSET, compact = false, data }: { inset?: Inset; compact?: boolean; data?: SceneData }) {
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.75));
  const select = useUi((s) => s.select);
  useEffect(() => () => { document.body.style.cursor = ''; useUi.getState().set({ hovered: null }); }, []);
  const state = useSceneState(data);
  const root = useRef<HTMLDivElement>(null);
  const labels: LabelRefs = useRef({});
  return (
    <div ref={root} className="relative h-full w-full">
    <Canvas
      // Drags and wheel turns that start on a label still move the camera.
      eventSource={root as React.RefObject<HTMLElement>}
      shadows="percentage"
      dpr={dpr}
      camera={{ fov: 34, near: 0.5, far: 220, position: [-6, 21, 30] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping }}
      onPointerMissed={(e) => { if (e.type === 'click' && useUi.getState().tourStep === null) select(null); }}
      aria-label="Interactive 3D model of the proposed transfer infrastructure"
    >
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.9, d - 0.35))} flipflops={3} onFallback={() => setDpr(1)} />
      <AdaptiveDpr />
      <SceneWorld value={data?.world ?? null}><World inset={inset} labels={labels} state={state} pose={data?.pose} /></SceneWorld>
    </Canvas>
    <Labels refs={labels} compact={compact} state={state} />
    </div>
  );
}
