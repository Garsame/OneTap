import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ACESFilmicToneMapping, Color, type DirectionalLight, Fog, type Group, MathUtils, PCFShadowMap, type PerspectiveCamera, PMREMGenerator } from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { closeAt, nearAt, shot } from './camera';
import { LENGTH } from './data';
import { type Clock, ClockProvider } from './kit';
import { preloadPeople } from './people';
import { setAt, SETS } from './sets';
import type { Voice } from './voice';

export interface Player { t: number; playing: boolean; voice?: Voice }

function Ready({ onReady }: { onReady: () => void }) { useEffect(() => { onReady(); }, [onReady]); return null; }

/** One place in the film. The next place is prepared out of sight, so the film never stops to load. */
function Place({ index, current, clocks, onReady }: { index: number; current: boolean; clocks: { current: Clock }[]; onReady: (i: number) => void }) {
  const { View } = SETS[index], group = useRef<Group>(null);
  const ready = useMemo(() => () => onReady(index), [index, onReady]);
  return <group ref={group} visible={current}><ClockProvider clock={clocks[index]}><Suspense fallback={null}><View /><Ready onReady={ready} /></Suspense></ClockProvider></group>;
}

function Director({ player, onTick, onWait }: { player: { current: Player }; onTick: (t: number) => void; onWait: (waiting: boolean) => void }) {
  const clocks = useMemo(() => SETS.map(() => ({ current: { local: 0, sceneId: '' } as Clock })), []);
  const [cur, setCur] = useState(() => setAt(player.current.t));
  const ready = useRef(new Set<number>()), waiting = useRef(true), sun = useRef<DirectionalLight>(null);
  const { scene, gl, camera, size, invalidate } = useThree();
  const [onReady] = useState(() => (i: number) => { ready.current.add(i); invalidate(); });

  useEffect(() => {
    const p = new PMREMGenerator(gl), env = p.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env; gl.localClippingEnabled = true; p.dispose();
    return () => { scene.environment = null; env.dispose(); };
  }, [gl, scene]);
  useEffect(() => {
    const { look } = SETS[cur];
    scene.fog = new Fog(...look.fog); scene.background = new Color(look.fog[0]); scene.environmentIntensity = look.fill;
    const l = sun.current;
    if (l) { l.position.set(...look.sun.at); l.color.set(look.sun.colour); l.intensity = look.sun.power; const c = l.shadow.camera, r = look.sun.reach; c.left = c.bottom = -r; c.right = c.top = r; c.near = 0.5; c.far = 40; c.updateProjectionMatrix(); }
    if (SETS[cur + 1]) preloadPeople(SETS[cur + 1].people);
    invalidate();
  }, [cur, scene, invalidate]);

  // Runs before the people and props move, so everything in a frame shares one time.
  useFrame((_, delta) => {
    const p = player.current, i = setAt(p.t), ok = ready.current.has(i);
    if (i !== cur) setCur(i);
    if (waiting.current !== !ok) { waiting.current = !ok; onWait(!ok); }
    if (ok && p.playing && !p.voice?.loading) {
      // The voice keeps the time while it runs, so the picture always fits the words.
      const heard = p.voice?.now(p.t) ?? null;
      p.t = Math.min(LENGTH, heard === null ? p.t + Math.min(delta, 0.1) : Math.max(p.t, heard));
    } else p.voice?.stop();
    if (p.t >= LENGTH) p.playing = false;
    const k = setAt(p.t);
    SETS.forEach((s, n) => { clocks[n].current.local = n === k ? p.t - s.start : 0; clocks[n].current.film = n === k ? p.t : s.start; });
    const c = camera as PerspectiveCamera, s = shot(SETS[k].id, p.t - SETS[k].start);
    const sway = 0.006; // a hand-held breath
    c.position.copy(s.at); c.position.x += Math.sin(p.t * 0.7) * sway; c.position.y += Math.sin(p.t * 0.9 + 1) * sway; c.lookAt(s.to);
    // On tall screens the picture keeps its width, so nobody is cut off.
    // On a tall screen the view widens to keep the scene in. A phone held in a hand is tall itself, so there it widens less.
    const near = nearAt(SETS[k].id, p.t - SETS[k].start);
    const half = Math.tan(MathUtils.degToRad(s.fov) / 2) * Math.max(1, (1.3 - 0.5 * closeAt(SETS[k].id, p.t - SETS[k].start)) / c.aspect);
    c.fov = MathUtils.radToDeg(Math.atan(Math.min(half, 1.05))) * 2; c.near = near;
    // Lift the picture a little, clear of the caption.
    c.setViewOffset(size.width, size.height, 0, size.height * 0.075, size.width, size.height); c.updateProjectionMatrix();
    onTick(p.t);
  }, -1);

  return (
    <>
      <directionalLight ref={sun} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.025} />
      <hemisphereLight args={['#ffffff', '#b59a7a', 0.35]} />
      {SETS.map((_, i) => (i === cur || i === cur + 1 ? <Place key={i} index={i} current={i === cur} clocks={clocks} onReady={onReady} /> : null))}
    </>
  );
}

export default function Stage(props: { player: { current: Player }; playing: boolean; onTick: (t: number) => void; onWait: (w: boolean) => void; invalidator: { current: () => void } }) {
  return (
    <Canvas
      shadows={{ type: PCFShadowMap }} dpr={[1, 1.75]} frameloop={props.playing ? 'always' : 'demand'} camera={{ near: 0.03, far: 140, fov: 36 }}
      gl={{ antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onCreated={({ invalidate }) => { props.invalidator.current = () => invalidate(); }}
      aria-label="Film picture"
    >
      <Director player={props.player} onTick={props.onTick} onWait={props.onWait} />
    </Canvas>
  );
}
