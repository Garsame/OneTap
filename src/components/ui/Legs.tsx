import type { Legs, Outcome, SimEvent, Transaction } from '@/simulation/engine/types';
import { auditTrail, formatElapsed, LEG_NAME, LEG_VALUE, legsOf, legTone, type LegTone } from '@/simulation/transaction-state/legs';

const TONE: Record<LegTone, [text: string, mark: string]> = {
  idle: ['text-quiet', 'border border-line-strong bg-surface'],
  busy: ['text-orange-deep', 'bg-orange'],
  good: ['text-good', 'bg-good'],
  wait: ['text-wait', 'bg-wait'],
  bad: ['text-bad', 'bg-bad'],
};

/** Seven parts that can each be in a different state at the same moment. */
export function LegBoard({ events, narrow }: { events: SimEvent[]; narrow?: boolean }) {
  const legs = legsOf(events);
  return (
    <dl aria-label="State of each part of the transfer" className={`grid gap-px overflow-hidden rounded-lg border border-line bg-line ${narrow ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4 2xl:grid-cols-7'}`}>
      {(Object.keys(LEG_NAME) as (keyof Legs)[]).map((k, i) => {
        const [text, mark] = TONE[legTone(legs[k])];
        return (
          <div key={k} className={`bg-surface px-3 py-2.5 ${i === 6 ? `col-span-2 ${narrow ? '' : '2xl:col-span-1'}` : ''}`}>
            <dt className="text-xs text-quiet">{LEG_NAME[k]}</dt>
            <dd className={`mt-0.5 flex items-center gap-1.5 text-sm font-medium ${text}`}><span aria-hidden className={`size-2 shrink-0 rounded-full ${mark}`} />{LEG_VALUE[legs[k]]}</dd>
          </div>
        );
      })}
    </dl>
  );
}

const DOT: Record<Outcome, string> = { ok: 'bg-good', error: 'bg-bad', wait: 'bg-wait', duplicate: 'bg-wait' };

/** The ledger's own record: numbered, timed and never edited. Times are simulated. */
export function AuditTimeline({ tx, narrow }: { tx: Pick<Transaction, 'events'>; narrow?: boolean }) {
  return (
    <ol className="relative before:absolute before:top-3 before:bottom-3 before:left-[5px] before:w-px before:bg-line-strong">
      {auditTrail(tx).map(({ n, t, event, changes }) => (
        <li key={n} className={`relative grid gap-x-5 gap-y-0.5 py-2 pl-6 text-sm ${narrow ? '' : 'md:grid-cols-[minmax(0,1fr)_minmax(0,300px)]'}`}>
          <span aria-hidden className={`absolute top-3.5 left-0 size-[11px] rounded-full ring-4 ring-surface ${DOT[event.outcome]}`} />
          <div>
            <div className="flex flex-wrap items-baseline gap-x-2.5"><span className="font-medium text-ink">{event.title}</span><span className="font-mono text-xs text-quiet">#{n} {formatElapsed(t)}</span></div>
            <p>{event.detail}</p>
            {event.funds.length > 0 && <p className="text-[13px] text-teal-deep">Funds move at this step (simulated)</p>}
          </div>
          {changes.length > 0 && (
            <ul className="space-y-0.5 text-[13px] text-quiet">
              {changes.map((c) => <li key={c.leg}>{LEG_NAME[c.leg]}: {LEG_VALUE[c.from].toLowerCase()} <span aria-label="becomes">→</span> <span className={`font-medium ${TONE[legTone(c.to)][0]}`}>{LEG_VALUE[c.to].toLowerCase()}</span></li>)}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}
