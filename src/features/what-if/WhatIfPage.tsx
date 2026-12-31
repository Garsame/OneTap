import { RotateCcw } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Page } from '@/components/layout/AppShell';
import { DemoTag, PageHeader } from '@/components/ui';
import { SceneFrame } from '@/components/ui/SceneFrame';
import { type ArchId, SCENES } from '@/data/architectures';
import { WHATIFS, type WhatIf } from '@/data/whatif';
import { InputRow } from '@/features/business-model/fields';
import { calculate, type Inputs, type Result } from '@/features/business-model/model';
import { useFinance } from '@/store/finance';
import { useLab } from '@/store/lab';
import { useUi } from '@/store/ui';
import type { SceneData } from '@/three/scene/useSceneState';
import { compactDollars } from '@/utils/format';

const LISTS: [keyof Pick<WhatIf, 'architecture' | 'systems' | 'agreements' | 'risks' | 'easier' | 'harder'>, string][] = [
  ['architecture', 'What changes in the architecture'], ['systems', 'New systems needed'], ['agreements', 'New agreements needed'],
  ['easier', 'What becomes easier'], ['harder', 'What becomes harder'], ['risks', 'New risks'],
];

function Impact({ w }: { w: WhatIf }) {
  const all = useFinance((s) => s.inputs);
  const [edits, setEdits] = useState<Partial<Inputs>>({});
  const before = calculate(all.partner);
  const base = { ...all[w.model], ...w.change(all[w.model]) };
  const after = { ...base, ...edits };
  const r = calculate(after);
  const cash = (x: Result) => `${x.cashIncomplete ? 'At least ' : ''}${compactDollars(x.cash)}`;
  const day = (x: Result) => (x.breakEven === null ? 'None' : Math.ceil(x.breakEven).toLocaleString('en-US'));
  const rows: [string, string, string][] = [
    ['Gross revenue a month', compactDollars(before.monthlyGross), compactDollars(r.monthlyGross)],
    ['Total costs a month', compactDollars(before.totalCosts), compactDollars(r.totalCosts)],
    ['Net operating result', compactDollars(before.net), compactDollars(r.net)],
    ['Break-even transfers a day', day(before), day(r)],
    ['Liquidity needed', compactDollars(before.liquidityNeed), compactDollars(r.liquidityNeed)],
    ['Cash to open', cash(before), cash(r)],
  ];
  return (
    <section aria-labelledby="impact-title" className="panel grid overflow-hidden lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-2"><h2 id="impact-title" className="text-lg font-semibold">Estimated financial impact</h2><DemoTag>Illustrative assumptions</DemoTag></div>
        <table className="mt-3 w-full text-sm">
          <thead><tr className="border-b border-line text-right text-[13px] text-quiet"><th scope="col" className="py-2 text-left font-medium">Estimate</th><th scope="col" className="py-2 pl-3 font-medium">Starting plan</th><th scope="col" className="py-2 pl-3 font-medium">In this scenario</th></tr></thead>
          <tbody className="divide-y divide-line">{rows.map(([k, a, b]) => <tr key={k}><th scope="row" className="py-2 text-left font-normal">{k}</th><td className="py-2 pl-3 text-right text-quiet tabular-nums">{a}</td><td className={`py-2 pl-3 text-right font-medium tabular-nums ${k.startsWith('Net') && r.net < 0 ? 'text-bad' : 'text-ink'}`}>{b}</td></tr>)}</tbody>
        </table>
        <p className="mt-3 text-[13px] text-quiet">The starting plan is one partner bank on each side, with your assumptions from the Business Model page.{r.cashIncomplete && ' Licence capital is unknown and left out.'}</p>
      </div>
      <div className="space-y-2.5 border-t border-line bg-paper p-5 lg:border-t-0 lg:border-l">
        <div className="flex min-h-9 items-center justify-between gap-2"><h3 className="text-sm font-semibold">Change this scenario</h3>{Object.keys(edits).length > 0 && <button type="button" className="btn-ghost min-h-8 px-2 text-[13px]" onClick={() => setEdits({})}><RotateCcw size={13} /> Undo</button>}</div>
        {w.fields.map((k) => <InputRow key={k} id={`wi-${k}`} name={k} model={w.model} value={after[k]} onChange={(v) => setEdits({ ...edits, [k]: v })} />)}
      </div>
    </section>
  );
}

export default function WhatIfPage() {
  const [params, setParams] = useSearchParams();
  const w = WHATIFS.find((x) => x.id === params.get('q')) ?? WHATIFS[0];
  const select = useUi((s) => s.select);
  const go = useNavigate();
  const lab = useLab();
  const arch: ArchId = w.scene === 'wallets' || w.scene === 'countries' ? 'single' : w.scene;
  const data = useMemo<SceneData>(() => ({ scene: SCENES[w.scene], direction: 'EVC_TO_ZAAD', failed: new Set(w.failed), cut: new Set(w.failed), event: undefined, done: false }), [w]);
  const names = (w.focus ?? []).map((id) => SCENES[w.scene].nodes.find((n) => n.id === id)?.short).filter(Boolean);
  const pick = (id: string) => { select(null); setParams({ q: id }, { replace: true }); };
  return (
    <Page>
      <PageHeader title="What If?" lead="Ten questions that could change the plan. Pick one to see the infrastructure, the work and the money change."><DemoTag>Hypothetical</DemoTag></PageHeader>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[290px_minmax(0,1fr)]">
        <div className="lg:hidden"><label htmlFor="whatif" className="label">Question</label><select id="whatif" className="field" value={w.id} onChange={(e) => pick(e.target.value)}>{WHATIFS.map((x) => <option key={x.id} value={x.id}>{x.question}</option>)}</select></div>
        <div role="radiogroup" aria-label="Question" className="space-y-0.5 max-lg:hidden">
          {WHATIFS.map((x) => <button key={x.id} type="button" role="radio" aria-checked={x.id === w.id} onClick={() => pick(x.id)} className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium ${x.id === w.id ? 'bg-ink text-white' : 'text-body hover:bg-mist hover:text-ink'}`}>{x.question}</button>)}
        </div>
        <div className="min-w-0 space-y-6">
          <div className="panel overflow-hidden">
            <SceneFrame data={data} className="h-[clamp(300px,46vh,520px)]" />
            {names.length > 0 && <p className="border-t border-line px-4 py-2.5 text-sm">Look at: <span className="text-ink">{names.join(', ')}</span></p>}
          </div>
          <div aria-live="polite">
            <h2 className="text-xl font-semibold">{w.question}</h2>
            <p className="mt-1 max-w-3xl text-base">{w.answer}</p>
          </div>
          <div key={w.id} className="anim-rise grid gap-x-8 gap-y-6 sm:grid-cols-2 xl:grid-cols-3">
            {LISTS.map(([k, title]) => <div key={k}><h3 className="text-sm font-semibold">{title}</h3><ul className="mt-1.5 list-disc space-y-1.5 pl-4 text-sm marker:text-line-strong">{w[k].map((x) => <li key={x}>{x}</li>)}</ul></div>)}
          </div>
        </div>
      </div>
      <Impact key={w.id} w={w} />
      <section className="flex flex-wrap items-center justify-between gap-x-10 gap-y-4 rounded-xl bg-panel p-5 text-panel-text">
        <div className="max-w-2xl"><h2 className="text-sm font-semibold text-white">Investigate next</h2><p className="mt-1">{w.next}</p></div>
        <div className="flex flex-wrap gap-2">
          {w.faults && <button type="button" className="btn-panel" onClick={() => { lab.setArch(arch); lab.setFaults(w.faults!); go('/risk'); }}>Simulate the failure</button>}
          {arch === w.scene && <button type="button" className="btn-panel" onClick={() => { lab.setArch(arch); lab.clearDown(); go('/build'); }}>Open in the builder</button>}
        </div>
      </section>
    </Page>
  );
}
