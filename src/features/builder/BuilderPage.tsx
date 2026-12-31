import { CircleCheck, CircleX, Power, TriangleAlert } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { DemoTag, FlowKey } from '@/components/ui';
import { SceneFrame } from '@/components/ui/SceneFrame';
import { assess, SCENES } from '@/data/architectures';
import { BUILDS } from '@/data/builds';
import { useLab } from '@/store/lab';
import { useUi } from '@/store/ui';
import type { SceneData } from '@/three/scene/useSceneState';

export default function BuilderPage() {
  const { arch, setArch, down, toggleDown, clearDown } = useLab();
  const select = useUi((s) => s.select);
  const build = BUILDS.find((b) => b.id === arch)!;
  const scene = SCENES[arch];
  const result = useMemo(() => assess(scene, new Set(down)), [scene, down]);
  const data = useMemo<SceneData>(() => ({ scene, direction: 'EVC_TO_ZAAD', event: result.event, done: false, steady: true, failed: new Set(down), cut: new Set(down) }), [scene, down, result]);
  const name = (id: string) => scene.nodes.find((n) => n.id === id)?.short ?? id;
  const Icon = !result.works ? CircleX : result.settlement ? CircleCheck : TriangleAlert;
  return (
    <div className="grid min-h-full grid-cols-[minmax(0,1fr)] lg:h-full lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-h-0 flex-col">
        <div className="border-b border-line bg-surface px-4 pt-4 pb-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3"><h1 className="text-[22px] font-semibold tracking-[-0.01em]">Build our own infrastructure</h1><DemoTag>Simulated</DemoTag></div>
          <div role="radiogroup" aria-label="Infrastructure option" className="scroll-slim mt-3 flex gap-1.5 pb-1 max-sm:overflow-x-auto sm:flex-wrap">
            {BUILDS.map((b) => <button key={b.id} type="button" role="radio" aria-checked={b.id === arch} onClick={() => { select(null); setArch(b.id); }} className={`min-h-9 rounded-lg border px-3 text-sm font-medium whitespace-nowrap ${b.id === arch ? 'border-ink bg-ink text-white' : 'border-line-strong bg-surface text-ink hover:bg-mist'}`}>{b.name}</button>)}
          </div>
        </div>
        <SceneFrame data={data} className="h-[56vh] min-h-[320px] lg:h-auto lg:flex-1">
          <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-line bg-surface/95 px-3 py-2 max-sm:hidden"><FlowKey /></div>
        </SceneFrame>
      </div>

      <aside className="scroll-panel bg-panel p-5 text-panel-text lg:min-h-0 lg:overflow-y-auto">
        <h2 className="text-lg font-semibold text-white">{build.name}</h2>
        <p className="mt-1 text-sm">{build.line}</p>
        {build.hypothetical && <p className="mt-3 rounded-lg border border-dashed border-panel-quiet px-3 py-2 text-sm text-white">{build.hypothetical}</p>}

        <div role="status" className="mt-5 rounded-lg bg-panel-raised p-4">
          <p className="flex items-center gap-2 font-semibold text-white"><Icon size={18} aria-hidden className={!result.works ? 'text-[#ff8a80]' : result.settlement ? 'text-[#6fd3a0]' : 'text-[#f0b95b]'} />{result.headline}</p>
          <ul className="mt-2 space-y-1.5 text-sm">{result.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold text-white">Switch a component off</h3>{down.length > 0 && <button type="button" onClick={clearDown} className="min-h-8 rounded-md px-2 text-[13px] hover:bg-panel-raised hover:text-white">All back on</button>}</div>
        <div className="mt-2 grid gap-1.5">
          {build.test.map((id) => {
            const off = down.includes(id);
            return (
              <button key={id} type="button" role="switch" aria-checked={!off} onClick={() => toggleDown(id)} className={`flex min-h-10 items-center justify-between gap-3 rounded-lg border px-3 text-left text-sm ${off ? 'border-[#e06a61] bg-[#4a2130] text-white' : 'border-panel-line text-white hover:bg-panel-raised'}`}>
                <span>{name(id)}</span><span className="flex items-center gap-1.5 text-[13px]"><Power size={14} aria-hidden />{off ? 'Off' : 'On'}</span>
              </button>
            );
          })}
        </div>

        <h3 className="mt-6 text-sm font-semibold text-white">What changes in the model</h3>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm marker:text-panel-quiet">{build.changes.map((c) => <li key={c}>{c}</li>)}</ul>
        <h3 className="mt-5 text-sm font-semibold text-white">Still needed from others</h3>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm marker:text-panel-quiet">{build.stillNeeded.map((c) => <li key={c}>{c}</li>)}</ul>
        <div className="mt-6 grid gap-2"><Link to="/risk" className="btn-panel">Run failures against this design</Link>{arch !== 'multi' && <Link to="/lab" className="btn-panel">Costs, risks and licences</Link>}</div>
      </aside>
    </div>
  );
}
