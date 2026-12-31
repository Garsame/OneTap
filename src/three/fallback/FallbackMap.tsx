import { useUi } from '@/store/ui';
import type { Inset } from '../camera/CameraRig';
import { type SceneData, useSceneState } from '../scene/useSceneState';

const X = (x: number) => (x + 15) * 32;
const Y = (z: number) => (z + 11.5) * 27;
/** Wide name boxes stand closer together than the 3D departments, so every other one sits lower. */
const LOWER = new Set(['d-core', 'liquidity', 'd-risk', 'settlement']);

/** Flat plan of the same model, for browsers without WebGL. Same data, same selection, same simulation. */
export default function FallbackMap({ inset, data }: { inset?: Inset; data?: SceneData }) {
  const { select, showInfo, showFunds } = useUi();
  const state = useSceneState(data);
  const { nodes, connections, id: scene } = state.scene;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const fill = { none: '#fff', selected: '#0f1c34', active: '#0f1c34', error: '#bf2c2c', wait: '#8f5a05', success: '#17794a' } as const;
  return (
    <div className="flex h-full flex-col bg-[#f4f3f0] pt-16 pb-20" style={{ paddingRight: inset?.right }}>
      <p className="px-4 text-[13px] text-quiet">3D is not available in this browser, so this is a flat plan of the same system. Turn on hardware acceleration to see the 3D model.</p>
      <svg viewBox="0 0 960 620" className="min-h-0 w-full flex-1" role="group" aria-label="Infrastructure plan">
        <rect x={X(-7.6)} y={Y(-10.6)} width={X(7.6) - X(-7.6)} height={Y(-0.6) - Y(-10.6)} rx="10" fill="#fff" stroke="#e3e1dc" />
        <text x={X(-7.3)} y={Y(-9.9)} fontSize="13" fontWeight="600" fill="#c2470a">Information layer</text>
        {connections.filter((c) => (c.kind === 'funds' ? showFunds : showInfo)).map((c) => {
          const a = byId.get(c.from)!.position;
          const b = byId.get(c.to)!.position;
          const pts: [number, number][] = c.route ?? [[a[0], a[2]], [b[0], b[2]]];
          const hop = state.hop(c);
          return (
            <polyline
              key={c.id} points={pts.map(([x, z]) => `${X(x)},${Y(z)}`).join(' ')} fill="none"
              stroke={state.broken(c) ? '#bf2c2c' : c.kind === 'funds' ? '#00919c' : c.kind === 'oversight' ? '#5d6b84' : '#ec5b0b'} strokeWidth={c.kind === 'funds' ? 5 : 2}
              strokeDasharray={c.evidence === 'unverified' ? '3 6' : c.evidence === 'proposed' ? '10 5' : undefined}
              className={hop ? `flow ${hop.rev ? 'flow-rev' : ''}` : ''} opacity={Math.max(0.15, state.emphasis(c) * 0.95)}
            />
          );
        })}
        {nodes.map((n) => {
          const w = Math.max(92, n.short.length * 7.2 + 20);
          return (
            <g
              key={n.id} transform={`translate(${Math.min(956 - w / 2, Math.max(4 + w / 2, X(n.position[0])))} ${Y(n.position[2]) + (scene === 'bank' && LOWER.has(n.id) ? 36 : 0)})`} role="button" tabIndex={0} aria-label={`Inspect ${n.name}`}
              onClick={() => select(n.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(n.id); } }} className="cursor-pointer"
            >
              <rect x={-w / 2} y="-17" width={w} height="34" rx="7" fill={fill[state.tone(n.id)]} stroke="#0f1c34" strokeWidth="1.3" strokeDasharray={n.evidence === 'unverified' ? '4 3' : undefined} />
              <text textAnchor="middle" y="4.5" fontSize="12.5" fontWeight="500" fill={state.tone(n.id) !== 'none' ? '#fff' : '#0f1c34'}>{n.short}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
