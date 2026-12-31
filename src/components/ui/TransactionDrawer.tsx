import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { directionLabel, RECOVERY_LABEL, recoveryActions } from '@/simulation/engine/plan';
import type { Transaction } from '@/simulation/engine/types';
import { scenarioById } from '@/simulation/scenarios/scenarios';
import { isBusy, useSim } from '@/store/simulation';
import { formatTime, formatUsd } from '@/utils/format';
import { DemoTag, StatusPill } from '.';
import { AuditTimeline, LegBoard } from './Legs';

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between gap-4 py-1.5"><dt className="text-quiet">{k}</dt><dd className="text-right break-all text-ink tabular-nums">{v}</dd></div>
);

export function TransactionDrawer({ tx, onClose }: { tx: Transaction; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const busy = useSim(isBusy);
  const recover = useSim((s) => s.recover);
  const navigate = useNavigate();
  useEffect(() => { ref.current?.showModal(); }, []);
  const actions = recoveryActions(tx);
  return (
    <dialog
      ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-label={`Transaction ${tx.id}`}
      className="anim-slide fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[460px] max-w-full bg-surface text-body shadow-float backdrop:bg-ink/35"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-5">
          <div>
            <h2 className="font-mono text-base font-medium">{tx.id}</h2>
            <p className="mt-0.5 mb-2 text-sm">{directionLabel(tx.direction)}</p>
            <div className="flex flex-wrap gap-2"><StatusPill status={tx.status} /><DemoTag>Simulated transaction</DemoTag></div>
          </div>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="-mr-2 grid size-9 place-items-center rounded-lg hover:bg-mist"><X size={18} /></button>
        </div>
        <div className="scroll-slim min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {tx.explanation && <p className="rounded-lg bg-mist p-4 text-sm text-ink">{tx.explanation}</p>}
          {actions.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold">This transfer needs a decision</h3>
              {actions.map((a) => (
                <button key={a} type="button" disabled={busy} className="btn-line w-full justify-start" onClick={() => { recover(tx.id, a); ref.current?.close(); navigate('/simulator'); }}>{RECOVERY_LABEL[a]}</button>
              ))}
              {busy && <p className="text-[13px] text-quiet">Wait for the running simulation to finish first.</p>}
            </div>
          )}
          <dl className="divide-y divide-line text-sm">
            <Row k="Amount" v={formatUsd(tx.amount)} />
            <Row k="Illustrative fee" v={formatUsd(tx.fee)} />
            {tx.fx && <Row k="FX margin" v={`${tx.fx.marginPct}% (${formatUsd(tx.amount - tx.payoutUsd)})`} />}
            <Row k="Paid out on the other side" v={tx.payout === 'confirmed' ? formatUsd(tx.payoutUsd) : 'Not paid out'} />
            <Row k="Scenario" v={scenarioById(tx.scenario).name} />
            <Row k="Started" v={formatTime(tx.createdAt)} />
            <Row k="Idempotency key" v={<span className="font-mono text-[13px]">{tx.idempotencyKey}</span>} />
          </dl>
          <div><h3 className="mb-3 text-sm font-semibold">Seven independent states</h3><LegBoard events={tx.events} narrow /></div>
          <div><h3 className="mb-3 text-sm font-semibold">Audit timeline</h3><AuditTimeline tx={tx} narrow /></div>
        </div>
      </div>
    </dialog>
  );
}
