import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Page } from '@/components/layout/AppShell';
import { DemoTag, FlowKey, PageHeader, Segmented } from '@/components/ui';
import { EvidenceKey } from '@/components/ui/Evidence';
import { SceneFrame } from '@/components/ui/SceneFrame';
import { ARCH_OF, MODEL_OF, SCENES } from '@/data/architectures';
import { ASPECT, ASPECT_GROUPS, MODEL } from '@/data/models';
import { ModelTabs } from '@/features/business-model/ModelTabs';
import { calculate, type ModelId } from '@/features/business-model/model';
import { useFinance } from '@/store/finance';
import { useLab } from '@/store/lab';
import { useUi } from '@/store/ui';
import type { SceneData } from '@/three/scene/useSceneState';
import { compactDollars } from '@/utils/format';
import { Comparison } from './Comparison';

export default function LabPage() {
  const arch = useLab((s) => s.arch);
  const setArch = useLab((s) => s.setArch);
  const setFinance = useFinance((s) => s.setModel);
  const inputs = useFinance((s) => s.inputs);
  const select = useUi((s) => s.select);
  const id = MODEL_OF[arch];
  const m = MODEL[id];
  const [group, setGroup] = useState(ASPECT_GROUPS[0].id);
  const pick = (x: ModelId) => { select(null); setArch(ARCH_OF[x]); setFinance(x); };
  const data = useMemo<SceneData>(() => ({ scene: SCENES[ARCH_OF[id]], direction: 'EVC_TO_ZAAD' }), [id]);
  const r = calculate(inputs[id]);
  const aspects = ASPECT_GROUPS.find((g) => g.id === group)!.aspects;
  return (
    <Page>
      <PageHeader title="Business Architecture Lab" lead="Five ways OneTap could operate. Choose one and the infrastructure rebuilds itself around that choice."><DemoTag>Hypothetical models</DemoTag></PageHeader>

      <div className="space-y-4">
        <ModelTabs value={id} onChange={pick} />
        <div className="panel overflow-hidden">
          <SceneFrame data={data} className="h-[clamp(320px,54vh,600px)]" />
          <div className="flex flex-wrap justify-between gap-x-8 gap-y-2 border-t border-line px-4 py-2.5"><FlowKey /><EvidenceKey /></div>
        </div>
      </div>

      <section aria-labelledby="model-title" className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <h2 id="model-title" className="text-xl font-semibold">{m.name}</h2>
          <p className="mt-1 max-w-2xl">{m.summary}</p>
          <p className="mt-3 max-w-2xl rounded-lg bg-wait-wash px-4 py-3 text-sm text-ink">{m.warning}</p>
          <div className="mt-6 max-w-2xl max-sm:overflow-x-auto"><Segmented label="What to show" value={group} onChange={setGroup} options={ASPECT_GROUPS.map((g) => ({ value: g.id, label: g.label }))} /></div>
          <div key={`${id}-${group}`} className="anim-rise mt-5 grid gap-x-8 gap-y-6 md:grid-cols-3">
            {aspects.map((a) => (
              <div key={a}>
                <h3 className="text-sm font-semibold">{ASPECT[a]}</h3>
                <ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-sm marker:text-line-strong">{m.aspects[a].map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
        <aside className="self-start rounded-xl bg-panel p-5 text-panel-text">
          <h3 className="flex items-center justify-between gap-2 font-semibold text-white">With your assumptions <DemoTag dark>Estimate</DemoTag></h3>
          <dl className="mt-3 divide-y divide-panel-line text-sm">
            {([['Net result a month', compactDollars(r.net)], ['Break-even a day', r.breakEven === null ? 'None' : Math.ceil(r.breakEven).toLocaleString('en-US')], ['Fixed costs a month', compactDollars(r.fixed)], ['Cash to open', `${r.cashIncomplete ? 'At least ' : ''}${compactDollars(r.cash)}`]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-2"><dt>{k}</dt><dd className="font-medium text-white tabular-nums">{v}</dd></div>)}
          </dl>
          {r.cashIncomplete && <p className="mt-2 text-[13px] text-panel-quiet">Licence capital is unknown and left out.</p>}
          <Link to="/business" className="btn-panel mt-4 w-full">Change the assumptions</Link>
          <Link to="/risk" className="btn-panel mt-2 w-full">Break this model</Link>
        </aside>
      </section>

      <div className="border-t border-line pt-8"><Comparison current={id} onPick={(x) => { pick(x); document.getElementById('main')?.scrollTo({ top: 0, behavior: 'smooth' }); }} /></div>
    </Page>
  );
}
