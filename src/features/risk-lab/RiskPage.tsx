import { ChevronsRight, Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { useMemo, useRef } from 'react';
import { DemoTag, Disclosure, Segmented, StatusPill } from '@/components/ui';
import { AuditTimeline, LegBoard } from '@/components/ui/Legs';
import { SceneFrame } from '@/components/ui/SceneFrame';
import { MODEL_OF, SCENES } from '@/data/architectures';
import { BUILDS } from '@/data/builds';
import { APPROVER, FAILURE, FAILURE_GROUPS, FAILURES, impactOf, type Response, targetOf, withNeeds } from '@/data/failures';
import { StageLine } from '@/features/simulator/RunPanel';
import { RECOVERY_LABEL, recoveryActions, SIDE_NAME, sourceOf } from '@/simulation/engine/plan';
import { RESULT_LABEL } from '@/simulation/engine/resilient';
import type { FaultId, NodeId, SimEvent, Transaction, TxStatus } from '@/simulation/engine/types';
import { STAGES } from '@/simulation/transaction-state/machine';
import { useFinance } from '@/store/finance';
import { LAB_FEE, labEvent, type LabRun, useLab } from '@/store/lab';
import { useUi } from '@/store/ui';
import type { SceneData } from '@/three/scene/useSceneState';
import { formatUsd } from '@/utils/format';

const MONEY: Record<TxStatus, (tx: Transaction) => string> = {
  processing: () => 'Moving through the steps.',
  completed: (tx) => `Delivered. The recipient has ${formatUsd(tx.payoutUsd)}.`,
  pending: (tx) => `Pending. The sender has paid ${formatUsd(tx.amount + tx.fee)} and the recipient’s side is not confirmed.`,
  held: (tx) => (tx.collection === 'collected' ? `Held. ${formatUsd(tx.amount + tx.fee)} was collected and cannot move.` : 'Held for review. Nothing was collected.'),
  failed: () => 'Nothing was collected. The sender keeps their money.',
  reversal_required: (tx) => `The sender is owed ${formatUsd(tx.amount + tx.fee)}. The reversal has not been made yet.`,
  investigation: (tx) => `Requires investigation. ${formatUsd(tx.amount + tx.fee)} was collected and its final outcome is open.`,
  refunded: (tx) => `Reversed. The sender has ${formatUsd(tx.amount + tx.fee)} back.`,
};

function stopText(events: SimEvent[], tx: Transaction): string {
  const bad = events.filter((e) => e.outcome !== 'ok');
  if (tx.status === 'completed') {
    const n = bad.find((e) => e.stage)?.stage;
    return n ? `It paused at stage ${n} of 10, ${STAGES[n - 1].toLowerCase()}, then completed.` : 'It did not stop. The transfer completed.';
  }
  const at = bad.find((e) => e.outcome === 'error' && e.stage) ?? bad.filter((e) => e.stage).at(-1);
  if (!at?.stage) return 'Before launch. No transfer could start.';
  return `Stage ${at.stage} of 10: ${STAGES[at.stage - 1]}`;
}

function Responses({ title, items }: { title: string; items: Response[] }) {
  return (
    <div>
      <h4 className="text-[13px] font-medium text-quiet">{title}</h4>
      <ul className="mt-1.5 space-y-2.5 text-sm">
        {items.map(([text, approval]) => (
          <li key={text}>
            <span className="text-ink">{text}</span>
            <span className="mt-0.5 flex flex-wrap gap-x-3 text-[13px]">{approval.length ? approval.map((a) => <span key={a} className="text-wait">{APPROVER[a]}</span>) : <span className="text-quiet">OneTap can decide alone</span>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Finding({ id, run, implied }: { id: FaultId; run: LabRun | null; implied: boolean }) {
  const { arch, amount, outageHours, direction } = useLab();
  const inputs = useFinance((s) => s.inputs[MODEL_OF[arch]]);
  const x = FAILURE[id];
  const result = run?.done ? run.results[id] : undefined;
  const impact = impactOf(x, inputs, { hours: outageHours, amount, fee: LAB_FEE, handled: result === 'handled' });
  const scene = SCENES[arch];
  const where = targetOf(id, direction).nodes.map((n) => scene.nodes.find((k) => k.id === n)?.short).filter(Boolean).join(', ');
  const tone = result === 'handled' ? 'bg-good-wash text-good' : result === 'not_reached' ? 'bg-mist text-quiet' : 'bg-bad-wash text-bad';
  return (
    <article className="panel p-5" aria-label={x.name}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div><h3 className="text-base font-semibold">{x.name}</h3><p className="text-[13px] text-quiet">{x.group} failure at {where}{implied && '. Added because the failure you chose only shows after this one'}</p></div>
        {result && <span className={`rounded-md px-2 py-0.5 text-[13px] font-medium ${tone}`}>{RESULT_LABEL[result]}</span>}
      </div>
      {result === 'not_reached' && <p className="mt-2 text-sm">Another failure stopped the transfer first. Switch that one off to see this.</p>}
      <div className="mt-4 grid gap-x-8 gap-y-5 lg:grid-cols-3">
        <div className="space-y-4">
          <div><h4 className="text-[13px] font-medium text-quiet">Why it happens</h4><p className="mt-1 text-sm">{x.why}</p></div>
          <div><h4 className="text-[13px] font-medium text-quiet">State of the funds</h4><p className="mt-1 text-sm">{x.funds}</p></div>
          <div><h4 className="flex items-center gap-2 text-[13px] font-medium text-quiet">Financial impact <DemoTag>Estimate</DemoTag></h4><p className="mt-1 font-semibold text-ink">{impact.headline}</p><p className="text-sm">{impact.detail}</p></div>
        </div>
        <Responses title="Engineering responses" items={x.engineering} />
        <Responses title="Business and operational responses" items={x.business} />
      </div>
    </article>
  );
}

function Controls() {
  const s = useLab();
  const select = useUi((u) => u.select);
  const n = (label: string, key: 'maxRetries' | 'timeoutS', options: number[], unit: string) => (
    <label className="block"><span className="label">{label}</span><select className="field" value={s.policy[key]} onChange={(e) => s.setPolicy({ [key]: +e.target.value })}>{options.map((o) => <option key={o} value={o}>{o} {o === 1 ? unit.replace(/s$/, '') : unit}</option>)}</select></label>
  );
  const tick = (label: string, key: 'preflight' | 'statusCheck') => <label className="flex items-start gap-2.5 text-sm text-ink"><input type="checkbox" checked={s.policy[key]} onChange={(e) => s.setPolicy({ [key]: e.target.checked })} className="mt-1 size-4 shrink-0 accent-ink" />{label}</label>;
  return (
    <div className="space-y-5">
      <label className="block"><span className="label">Infrastructure to test</span><select className="field" value={s.arch} onChange={(e) => { select(null); s.setArch(e.target.value as typeof s.arch); }}>{BUILDS.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
      <div>
        <div className="mb-1 flex items-center justify-between"><h2 className="font-semibold">Failures</h2>{s.faults.length > 0 && <button type="button" className="btn-ghost min-h-8 px-2 text-[13px]" onClick={() => s.setFaults([])}>Clear {s.faults.length}</button>}</div>
        <p className="mb-1 text-[13px] text-quiet">Switch on one or several, then run the transfer.</p>
        {FAILURE_GROUPS.map((g) => {
          const items = FAILURES.filter((f) => f.group === g);
          const on = items.filter((f) => s.faults.includes(f.id)).length;
          return (
            <Disclosure key={g} open={g === 'Bank' || on > 0} title={<span>{g} failures{on > 0 && <span className="ml-2 rounded bg-bad px-1.5 py-px text-xs text-white">{on} on</span>}</span>}>
              <div className="space-y-0.5">
                {items.map((f) => {
                  const active = s.faults.includes(f.id);
                  return (
                    <button key={f.id} type="button" role="switch" aria-checked={active} onClick={() => { select(null); s.toggleFault(f.id); }} className={`flex min-h-9 w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-left text-sm ${active ? 'bg-bad-wash font-medium text-bad' : 'text-ink hover:bg-mist'}`}>
                      {f.name}<span aria-hidden className={`relative h-[18px] w-8 shrink-0 rounded-full transition-colors ${active ? 'bg-bad' : 'bg-line-strong'}`}><span className={`absolute top-0.5 size-3.5 rounded-full bg-white transition-[left] ${active ? 'left-4' : 'left-0.5'}`} /></span>
                    </button>
                  );
                })}
              </div>
            </Disclosure>
          );
        })}
        <Disclosure title="Transfer and recovery rules">
          <div className="space-y-3.5">
            <Segmented label="Direction" value={s.direction} onChange={(direction) => s.set({ direction })} options={[{ value: 'EVC_TO_ZAAD', label: 'EVC Plus → ZAAD' }, { value: 'ZAAD_TO_EVC', label: 'ZAAD → EVC Plus' }]} />
            <label className="block"><span className="label">Amount</span><select className="field" value={s.amount} onChange={(e) => s.set({ amount: +e.target.value })}>{[20, 100, 500, 1000].map((v) => <option key={v} value={v * 100}>${v.toLocaleString('en-US')}</option>)}</select></label>
            <div className="grid grid-cols-2 gap-3">{n('Retry limit', 'maxRetries', [0, 1, 2, 3, 5], 'retries')}{n('Timeout', 'timeoutS', [10, 30, 60, 120], 'seconds')}</div>
            {tick('Check the destination before collecting from the sender', 'preflight')}
            {tick('Ask for the status after a timeout', 'statusCheck')}
            <label className="block"><span className="label">When retries run out</span><select className="field" value={s.policy.onExhaust} onChange={(e) => s.setPolicy({ onExhaust: e.target.value as 'refund' | 'hold' })}><option value="refund">Start a reversal automatically</option><option value="hold">Stop and wait for a person</option></select></label>
            <label className="block"><span className="label">Length of an outage, for the estimate</span><select className="field" value={s.outageHours} onChange={(e) => s.set({ outageHours: +e.target.value })}>{[1, 8, 24, 72].map((v) => <option key={v} value={v}>{v} {v === 1 ? 'hour' : 'hours'}</option>)}</select></label>
          </div>
        </Disclosure>
      </div>
    </div>
  );
}

export default function RiskPage() {
  const s = useLab();
  const { run, world, faults, arch, direction, paused } = s;
  const top = useRef<HTMLDivElement>(null);
  const select = useUi((u) => u.select);
  const all = useMemo(() => withNeeds(faults), [faults]);
  const event = run ? labEvent(run) : undefined;
  const data = useMemo<SceneData>(() => {
    // After a run, only what was not handled stays red.
    const live = run?.done ? all.filter((f) => run.results[f] !== 'handled' && run.results[f] !== 'not_reached') : all;
    const targets = live.map((f) => targetOf(f, direction));
    const settled = run?.done && (run.tx.id === world.transactions[0]?.id) && ['refunded', 'completed'].includes(world.transactions[0].status) && run.swap !== undefined && run.events[0].key !== 'received' && !run.events[0].key.startsWith('around') && !run.events[0].key.startsWith('launch');
    return {
      scene: SCENES[arch], direction, event, done: run?.done,
      failed: new Set<NodeId>(settled ? [] : targets.flatMap((t) => t.nodes)), cut: new Set<NodeId>(settled ? [] : targets.filter((t) => t.cut).flatMap((t) => t.nodes)),
      world: run ? world : undefined,
    };
  }, [arch, direction, event, run, all, world]);
  const tx = run ? world.transactions[0] : undefined;
  const raw = run?.events[run.index];
  const busy = !!run && !run.done;
  const actions = tx && run?.done ? recoveryActions(tx).filter((a) => a !== 'rebalance_retry' || !all.includes('no_rebalance')) : [];
  const start = () => { select(null); s.start(); if (!window.matchMedia('(min-width: 1280px)').matches) top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  return (
    <div className="space-y-6 px-4 py-5 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
        <div>
          <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.015em]">Failure &amp; Risk Lab</h1>
          <p className="mt-1 mb-5 text-sm">Break the system on purpose, and see where the money is when it breaks.</p>
          <Controls />
        </div>
        <div ref={top} className="min-w-0 scroll-mt-4 space-y-6">
          <div className="panel overflow-hidden">
            <SceneFrame data={data} className="h-[clamp(320px,52vh,600px)]" />
            <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-4 py-3">
              {busy ? (
                <>
                  <button type="button" onClick={s.togglePause} className="btn-line min-h-9 px-3">{paused ? <Play size={15} /> : <Pause size={15} />}{paused ? 'Resume' : 'Pause'}</button>
                  <button type="button" onClick={s.step} className="btn-line min-h-9 px-3"><StepForward size={15} /> Step</button>
                  <button type="button" onClick={s.finish} className="btn-line min-h-9 px-3"><ChevronsRight size={16} /> Finish</button>
                </>
              ) : (
                <>
                  <button type="button" onClick={start} className="btn-primary"><Play size={15} fill="currentColor" /> {run ? 'Run again' : faults.length ? `Run a transfer with ${faults.length} ${faults.length === 1 ? 'failure' : 'failures'}` : 'Run a transfer without failures'}</button>
                  {run && <button type="button" onClick={s.clearRun} className="btn-ghost"><RotateCcw size={15} /> Clear</button>}
                </>
              )}
              <span className="ml-auto text-[13px] text-quiet max-sm:hidden">{SIDE_NAME[sourceOf(direction)]} sends {formatUsd(s.amount)}</span>
            </div>
            {run && tx && raw && (
              <>
                <div className="border-t border-line px-3 pt-4 pb-3"><StageLine events={tx.events} now={busy ? raw.stage : undefined} /></div>
                <div className="space-y-5 border-t border-line p-5">
                  <div aria-live="polite">
                    <StatusPill status={tx.status} />
                    <h2 className="mt-2 text-lg font-semibold">{raw.title}</h2>
                    <p>{raw.detail}</p>
                    {raw.explanation && <p className="anim-rise mt-3 rounded-lg bg-mist p-4 text-ink">{raw.explanation}</p>}
                  </div>
                  {run.done && (
                    <dl className="anim-rise grid gap-x-8 gap-y-3 rounded-lg bg-panel p-5 text-sm text-panel-text sm:grid-cols-2">
                      <div><dt className="text-[13px] text-panel-quiet">Where it stopped</dt><dd className="mt-0.5 text-base font-semibold text-white">{stopText(tx.events, tx)}</dd></div>
                      <div><dt className="text-[13px] text-panel-quiet">Where the money is</dt><dd className="mt-0.5 text-base font-semibold text-white">{MONEY[tx.status](tx)}</dd></div>
                    </dl>
                  )}
                  {actions.length > 0 && <div><h3 className="text-sm font-semibold">What should happen next?</h3><div className="mt-2 flex flex-wrap gap-2">{actions.map((a) => <button key={a} type="button" className="btn-dark" onClick={() => s.recover(a)}>{RECOVERY_LABEL[a]}</button>)}</div></div>}
                  <LegBoard events={tx.events} />
                  <Disclosure title={`Audit timeline (${tx.events.length} ${tx.events.length === 1 ? 'entry' : 'entries'})`}><AuditTimeline tx={tx} /></Disclosure>
                </div>
              </>
            )}
          </div>

          {all.length > 0 ? (
            <section aria-label="What each failure means" className="space-y-4">
              <h2 className="text-lg font-semibold">{all.length === 1 ? 'What this failure means' : `What these ${all.length} failures mean`}</h2>
              {all.map((f) => <Finding key={f} id={f} run={run} implied={!faults.includes(f)} />)}
            </section>
          ) : (
            <p className="max-w-2xl text-sm">Nothing is broken yet. Switch on a failure from the list. The affected component turns red in the model, and an explanation with possible responses appears here.</p>
          )}
        </div>
      </div>
    </div>
  );
}
