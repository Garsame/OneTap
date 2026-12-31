import { Check, ChevronsRight, CopyX, Hourglass, Pause, Play, StepForward, X as Cross } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Disclosure, Segmented, StatusPill } from '@/components/ui';
import { AuditTimeline, LegBoard } from '@/components/ui/Legs';
import { MessageView } from '@/components/ui/Json';
import { RECOVERY_LABEL, recoveryActions } from '@/simulation/engine/plan';
import type { Outcome, SimEvent } from '@/simulation/engine/types';
import { STAGES } from '@/simulation/transaction-state/machine';
import { currentEvent, isBusy, useSim } from '@/store/simulation';

const ICON: Record<Outcome, typeof Check> = { ok: Check, error: Cross, wait: Hourglass, duplicate: CopyX };
const FILL: Record<Outcome, string> = { ok: 'bg-good text-white', error: 'bg-bad text-white', wait: 'bg-wait text-white', duplicate: 'bg-wait text-white' };

/** Ten stages, always visible. Each keeps the outcome of the most recent event that reached it. */
export function StageTrack() {
  const active = useSim((s) => s.active);
  const world = useSim((s) => s.world);
  const tx = active?.txId ? world.transactions.find((t) => t.id === active.txId) : undefined;
  return <StageLine events={tx ? tx.events : (active?.events.slice(0, active.index + 1) ?? [])} now={active && !active.done ? currentEvent(active)?.stage : undefined} />;
}

export function StageLine({ events, now }: { events: SimEvent[]; now?: number }) {
  const outcome = new Map<number, Outcome>();
  events.forEach((e) => { if (e.stage) outcome.set(e.stage, e.outcome); });
  const list = useRef<HTMLOListElement>(null);
  // On narrow screens the track scrolls sideways, so keep the current stage in view.
  useEffect(() => {
    const el = list.current;
    const item = now ? (el?.children[now - 1] as HTMLElement | undefined) : undefined;
    if (el && item) el.scrollTo({ left: item.offsetLeft - el.clientWidth / 2 + item.clientWidth / 2, behavior: 'smooth' });
  }, [now]);
  return (
    <ol ref={list} className="scroll-slim relative flex overflow-x-auto pb-1" aria-label="Transfer stages">
      {STAGES.map((name, i) => {
        const n = i + 1;
        const o = outcome.get(n);
        const Icon = o ? ICON[o] : null;
        return (
          <li key={name} aria-current={now === n ? 'step' : undefined} className="relative min-w-[62px] flex-1 px-1 text-center">
            {i > 0 && <span aria-hidden className={`absolute top-[13px] right-1/2 h-0.5 w-full ${o ? 'bg-ink' : 'bg-line'}`} />}
            <span className={`relative z-10 mx-auto grid size-7 place-items-center rounded-full text-[13px] font-medium tabular-nums ${now === n && o === 'ok' ? 'bg-orange-deep text-white ring-4 ring-orange-wash' : o ? FILL[o] : 'border border-line-strong bg-surface text-quiet'}`}>
              {Icon && !(now === n && o === 'ok') ? <Icon size={14} strokeWidth={2.6} aria-hidden /> : n}
            </span>
            <span className={`mt-1.5 block text-[11.5px] leading-tight ${o ? 'font-medium text-ink' : 'text-quiet'}`}>{name}{o && <span className="sr-only">: {o}</span>}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function PlaybackControls() {
  const { active, paused, speed, togglePause, step, finish, setSpeed } = useSim();
  const busy = useSim(isBusy);
  if (!active) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button type="button" disabled={!busy} onClick={togglePause} className="btn-line min-h-9 px-3">{paused ? <Play size={15} /> : <Pause size={15} />}{paused ? 'Resume' : 'Pause'}</button>
      <button type="button" disabled={!busy} onClick={step} className="btn-line min-h-9 px-3"><StepForward size={15} /> Step</button>
      <button type="button" disabled={!busy} onClick={finish} className="btn-line min-h-9 px-3"><ChevronsRight size={16} /> Finish</button>
      <div className="w-40"><Segmented label="Playback speed" value={speed} onChange={setSpeed} options={[{ value: 0.5, label: '0.5×' }, { value: 1, label: '1×' }, { value: 2, label: '2×' }]} /></div>
    </div>
  );
}

export function RunDetail() {
  const { active, world, recover } = useSim();
  const busy = useSim(isBusy);
  const event = currentEvent(active);
  if (!active || !event) {
    return (
      <div className="text-sm">
        <h2 className="text-base font-semibold">Ready to run</h2>
        <p className="mt-1 max-w-xl">Choose a direction and amount, then run the simulation. Each stage lights up in the model above and is explained here. Orange shows messages; teal shows money moving at the partners.</p>
      </div>
    );
  }
  const tx = active.txId ? world.transactions.find((t) => t.id === active.txId) : undefined;
  const actions = tx && !busy ? recoveryActions(tx) : [];
  return (
    <div className="grid gap-x-8 gap-y-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div aria-live="polite">
        <div className="flex flex-wrap items-center gap-2.5">
          <StatusPill status={event.status} duplicate={active.kind === 'duplicate' && active.done} />
          <span className="font-mono text-[13px] text-quiet">{tx?.id ?? `Returns ${active.originalId}`}</span>
        </div>
        <h2 className="mt-2.5 text-lg font-semibold">{event.title}</h2>
        <p className="mt-0.5">{event.detail}</p>
        {event.explanation && <p className="anim-rise mt-3 rounded-lg bg-mist p-4 text-ink">{event.explanation}</p>}
        {actions.length > 0 && (
          <div className="anim-rise mt-4">
            <h3 className="text-sm font-semibold">What should happen next?</h3>
            <div className="mt-2 flex flex-wrap gap-2">{actions.map((a) => <button key={a} type="button" className="btn-dark" onClick={() => recover(tx!.id, a)}>{RECOVERY_LABEL[a]}</button>)}</div>
          </div>
        )}
      </div>
      {event.message && (
        <div>
          <h3 className="mb-1.5 text-[13px] font-medium text-quiet">Message at this step (illustrative format)</h3>
          <MessageView {...event.message} />
        </div>
      )}
      {tx && (
        <div className="space-y-5 border-t border-line pt-5 xl:col-span-2">
          <LegBoard events={tx.events} />
          <Disclosure title={`Audit timeline (${tx.events.length} ${tx.events.length === 1 ? 'entry' : 'entries'})`} open><AuditTimeline tx={tx} /></Disclosure>
        </div>
      )}
    </div>
  );
}
