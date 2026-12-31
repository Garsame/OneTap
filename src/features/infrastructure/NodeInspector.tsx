import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Disclosure } from '@/components/ui';
import { EvidenceBadge, EvidenceMark } from '@/components/ui/Evidence';
import { ANY_NODE, type SceneModel } from '@/data/architectures';
import { connectionsOf } from '@/data/connections';
import { EVIDENCE } from '@/data/status';
import type { NodeId } from '@/simulation/engine/types';
import { useUi } from '@/store/ui';

const List = ({ title, items }: { title: string; items: string[] }) => (
  <div>
    <h3 className="text-[13px] font-medium text-panel-quiet">{title}</h3>
    <ul className="mt-1 space-y-1 text-sm">{items.map((i) => <li key={i}>{i}</li>)}</ul>
  </div>
);

const KIND = { funds: ['Funds', 'h-1.5 bg-[#1fb3bf]'], information: ['Messages', 'h-0.5 bg-orange'], oversight: ['Oversight', 'h-0.5 bg-panel-quiet'] } as const;

export function NodeInspector({ id, scene }: { id: NodeId; scene?: SceneModel }) {
  const NODE = scene ? { ...ANY_NODE, ...Object.fromEntries(scene.nodes.map((x) => [x.id, x])) } as typeof ANY_NODE : ANY_NODE;
  const inScene = (d: NodeId) => !scene || scene.nodes.some((x) => x.id === d);
  const links = connectionsOf(id, scene?.connections);
  const n = NODE[id];
  const select = useUi((s) => s.select);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    top.current?.scrollTo({ top: 0 });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') select(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id, select]);

  return (
    <section aria-label={`${n.name} details`} className="anim-slide flex h-full flex-col overflow-hidden rounded-xl bg-panel text-panel-text shadow-float">
      <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-4">
        <div>
          <h2 className="text-lg leading-snug font-semibold text-white">{n.name}</h2>
          <p className="text-sm text-panel-quiet">{n.role}</p>
        </div>
        <button type="button" onClick={() => select(null)} aria-label="Close details" className="-mt-1 -mr-2 grid size-9 shrink-0 place-items-center rounded-lg text-panel-text hover:bg-panel-raised hover:text-white"><X size={18} /></button>
      </div>
      <div ref={top} className="scroll-panel min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pb-6">
        <p className="text-[15px] text-white">{n.purpose}</p>

        <dl className="space-y-3.5 rounded-lg bg-panel-raised p-4 text-sm">
          <div>
            <dt className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-panel-quiet">Current status <EvidenceBadge evidence={n.evidence} dark short /></dt>
            <dd className="mt-1">{n.currentStatus}</dd>
          </div>
          <div className="border-t border-panel-line pt-3.5">
            <dt className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-panel-quiet">Connection to OneTap <EvidenceBadge evidence={n.connection} dark short /></dt>
            <dd className="mt-1">{n.connectionNote}</dd>
          </div>
        </dl>

        <div className="grid grid-cols-2 gap-5">
          <List title="Receives" items={n.receives} />
          <List title="Sends" items={n.sends} />
        </div>

        <div>
          <h3 className="text-[13px] font-medium text-panel-quiet">Role in a transfer</h3>
          <p className="mt-1 text-sm">{n.transferRole}</p>
        </div>

        <div>
          <h3 className="text-[13px] font-medium text-panel-quiet">Depends on</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {n.dependsOn.filter(inScene).map((d) => (
              <button key={d} type="button" onClick={() => select(d)} className="flex min-h-8 items-center gap-1.5 rounded-md border border-panel-line px-2.5 text-[13px] text-white hover:bg-panel-raised">
                <EvidenceMark evidence={NODE[d].evidence} size={9} />{NODE[d].short}
              </button>
            ))}
          </div>
        </div>

        <div>
          <Disclosure title={`Connections (${links.length})`} dark>
            <ul className="space-y-2.5 text-sm">
              {links.map((c) => (
                <li key={c.id} className="grid grid-cols-[14px_1fr_auto] items-baseline gap-x-2">
                  <span aria-hidden className={`w-3 self-center rounded-full ${KIND[c.kind][1]}`} />
                  <span>
                    <span className="text-white">{NODE[c.from === id ? c.to : c.from].short}</span>
                    <span className="block text-[13px] text-panel-quiet">{KIND[c.kind][0]}: {c.carries}</span>
                  </span>
                  <span className="flex items-center gap-1 text-xs"><EvidenceMark evidence={c.evidence} size={9} />{EVIDENCE[c.evidence].short}</span>
                </li>
              ))}
            </ul>
          </Disclosure>
          <Disclosure title="Technical detail" dark>
            <ul className="space-y-2.5 text-sm">{n.technical.map((t) => <li key={t}>{t}</li>)}</ul>
          </Disclosure>
        </div>
      </div>
    </section>
  );
}
