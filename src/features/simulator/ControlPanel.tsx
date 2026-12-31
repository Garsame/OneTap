import { ArrowRight, ArrowRightLeft, Play, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { DemoTag } from '@/components/ui';
import { destOf, fxMargin, SIDE_NAME, sourceOf } from '@/simulation/engine/plan';
import { SCENARIOS, USES_POLICY } from '@/simulation/scenarios/scenarios';
import { isBusy, parseDraft, payoutCurrency, useSim } from '@/store/simulation';
import { formatUsd } from '@/utils/format';

export function ControlPanel({ onRun }: { onRun: () => void }) {
  const { draft, setDraft, run, resend, lastRequest, reset, world } = useSim();
  const busy = useSim(isBusy);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const parsed = parseDraft(draft);
  const ok = !('error' in parsed);
  const replay = draft.scenario === 'duplicate' && world.transactions[0];
  const from = SIDE_NAME[sourceOf(draft.direction)];
  const to = SIDE_NAME[destOf(draft.direction)];
  const payout = ok ? parsed.amount - fxMargin(parsed.amount, parsed.fx?.marginPct) : 0;

  const input = (key: 'amount' | 'fee' | 'fxRate' | 'fxMargin') => ({
    id: key, inputMode: 'decimal' as const, value: draft[key], disabled: busy, className: 'field',
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setDraft({ [key]: e.target.value }); setError(null); },
  });
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = run();
    setError(err);
    if (!err) onRun();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div>
        <span className="label">Direction</span>
        <div className="flex items-center gap-2 rounded-lg border border-line-strong bg-surface p-1.5 pl-3.5">
          <span className="flex flex-1 items-center gap-2 font-medium text-ink">{from} <ArrowRight size={16} className="text-quiet" aria-label="to" /> {to}</span>
          <button type="button" disabled={busy} onClick={() => setDraft({ direction: draft.direction === 'EVC_TO_ZAAD' ? 'ZAAD_TO_EVC' : 'EVC_TO_ZAAD' })} className="btn min-h-9 bg-mist px-3 text-ink hover:bg-line"><ArrowRightLeft size={15} /> Swap</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="amount">Amount (USD)</label><input {...input('amount')} aria-describedby="limits" /></div>
        <div><label className="label" htmlFor="fee">Illustrative fee (USD)</label><input {...input('fee')} /></div>
      </div>
      <p id="limits" className="-mt-3 text-[13px] text-quiet">Demo limits: $1 to $1,000 per transfer.</p>

      <div>
        <label className="flex items-center gap-2.5 text-sm font-medium text-ink"><input type="checkbox" checked={draft.fxOn} disabled={busy} onChange={(e) => setDraft({ fxOn: e.target.checked })} className="size-4 accent-ink" />Convert currency at payout</label>
        {draft.fxOn && (
          <div className="anim-rise mt-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="fxRate">{payoutCurrency(draft.direction)} per USD</label><input {...input('fxRate')} /></div>
              <div><label className="label" htmlFor="fxMargin">FX margin (%)</label><input {...input('fxMargin')} /></div>
            </div>
            <p className="mt-1.5 text-[13px] text-quiet">The rate is a placeholder for you to change. It is not a market rate.</p>
          </div>
        )}
      </div>

      <div>
        <label className="label" htmlFor="scenario">Scenario</label>
        <select id="scenario" value={draft.scenario} disabled={busy} onChange={(e) => setDraft({ scenario: e.target.value as typeof draft.scenario })} className="field">
          {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        {SCENARIOS.filter((s) => s.id === draft.scenario).map((s) => (
          <p key={s.id} className="mt-1.5 text-[13px] text-quiet">{s.summary} <span className="font-medium text-body">{s.stopsAt}.</span></p>
        ))}
        {USES_POLICY.has(draft.scenario) && (
          <fieldset disabled={busy} className="anim-rise mt-3 rounded-lg bg-mist p-3">
            <legend className="sr-only">Recovery rules</legend>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="label">Retry limit</span><select className="field" value={draft.policy.maxRetries} onChange={(e) => setDraft({ policy: { ...draft.policy, maxRetries: +e.target.value } })}>{[0, 1, 2, 3, 5].map((n) => <option key={n} value={n}>{n === 1 ? '1 retry' : `${n} retries`}</option>)}</select></label>
              <label className="block"><span className="label">Timeout</span><select className="field" value={draft.policy.timeoutS} onChange={(e) => setDraft({ policy: { ...draft.policy, timeoutS: +e.target.value } })}>{[10, 30, 60, 120].map((n) => <option key={n} value={n}>{n} seconds</option>)}</select></label>
            </div>
            <label className="mt-3 block"><span className="label">When retries run out</span><select className="field" value={draft.policy.onExhaust} onChange={(e) => setDraft({ policy: { ...draft.policy, onExhaust: e.target.value as 'refund' | 'hold' } })}><option value="refund">Start a reversal automatically</option><option value="hold">Stop and wait for a person</option></select></label>
          </fieldset>
        )}
        {draft.scenario !== 'duplicate' && (
          <label className="mt-3 flex items-start gap-2.5 text-[13px] text-body"><input type="checkbox" checked={draft.reuseKey} disabled={busy} onChange={(e) => setDraft({ reuseKey: e.target.checked })} className="mt-0.5 size-4 shrink-0 accent-ink" />Reuse the last idempotency key, to test how repeats are handled</label>
        )}
      </div>

      <dl className="space-y-1 border-t border-line pt-4 text-sm tabular-nums">
        {replay ? (
          <p>This resends <span className="font-mono text-[13px] text-ink">{replay.id}</span> exactly: {formatUsd(replay.amount)} with the same key. Your amount above is not used.</p>
        ) : ok ? (
          <>
            <div className="flex justify-between"><dt>Sender pays</dt><dd className="font-medium text-ink">{formatUsd(parsed.amount + parsed.fee)}</dd></div>
            <div className="flex justify-between"><dt>Recipient side pays out</dt><dd className="font-medium text-ink">{formatUsd(payout)}</dd></div>
            {parsed.fx && <div className="flex justify-between"><dt>Shown to recipient</dt><dd className="font-medium text-ink">{Math.round((payout / 100) * parsed.fx.rate).toLocaleString('en-US')} {parsed.fx.currency}</dd></div>}
          </>
        ) : <p className="text-bad">{parsed.error}</p>}
      </dl>

      {error && ok && <p role="alert" className="text-sm text-bad">{error}</p>}
      <button type="submit" disabled={busy || !ok} className="btn-primary min-h-12 w-full text-[15px]"><Play size={16} fill="currentColor" /> {busy ? 'Simulation running' : 'Run Simulation'}</button>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <DemoTag>No real money or credentials</DemoTag>
        {confirmReset ? (
          <span className="flex items-center gap-1 text-[13px]">Clear your history?<button type="button" className="btn-ghost min-h-8 px-2 text-bad" onClick={() => { reset(); setConfirmReset(false); }}>Reset</button><button type="button" className="btn-ghost min-h-8 px-2" onClick={() => setConfirmReset(false)}>Keep</button></span>
        ) : (
          <button type="button" className="btn-ghost min-h-8 px-2 text-[13px]" onClick={() => setConfirmReset(true)}>Reset demo data</button>
        )}
      </div>
      {lastRequest && !busy && <button type="button" className="btn-line w-full" onClick={() => { resend(); onRun(); }}><RotateCw size={15} /> Send the last request again</button>}
    </form>
  );
}
