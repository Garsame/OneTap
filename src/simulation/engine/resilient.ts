import { formatUsd } from '@/utils/format';
import {
  authOk, BANK_NAME, buildTx, closingEvents, collectionEvents, destOf, MAP, payoutRejected, receivedEvent, refundEvents, SIDE_NAME, sourceOf,
} from './plan';
import type { FaultId, Policy, ScenarioId, SimEvent, Transaction, TransferRequest, World } from './types';
import { applyEffect, netObligation, spendable } from './world';

export const DEFAULT_POLICY: Policy = { maxRetries: 3, timeoutS: 30, backoffS: 10, statusCheck: true, preflight: false, onExhaust: 'refund' };

export type FaultResult = 'stopped' | 'handled' | 'hit' | 'business' | 'not_reached';
export const RESULT_LABEL: Record<FaultResult, string> = {
  stopped: 'Stopped the transfer', handled: 'Handled, transfer went on', hit: 'Left a problem behind', business: 'Hurts the business, not this transfer', not_reached: 'Not reached in this run',
};

export interface ResilientOptions {
  faults: readonly FaultId[];
  policy: Policy;
  /** Faults the chosen operating model can route around, with the reason. */
  workaround?: Partial<Record<FaultId, string>>;
  /** Payout attempts that fail before one works. Unset: every attempt fails. */
  failAttempts?: number;
  /** Also run settlement and reconciliation. Only for a world that belongs to this one transfer. */
  settleAfter?: boolean;
}
export interface ResilientPlan { kind: 'transfer'; tx: Transaction; events: SimEvent[]; results: Partial<Record<FaultId, FaultResult>> }

export const SCENARIO_FAULTS: Partial<Record<ScenarioId, Pick<ResilientOptions, 'faults' | 'failAttempts'>>> = {
  retry_success: { faults: ['payout_fails'], failAttempts: 2 },
  retry_exhausted: { faults: ['payout_fails'] },
  lost_confirmation: { faults: ['confirm_lost'] },
  long_pending: { faults: ['pending_long'] },
  reversal_failed: { faults: ['payout_fails', 'reversal_fails'] },
  account_blocked: { faults: ['bank_block'] },
};

/** Blocked before the first customer: no agreement or no permission, so no transfer can exist. */
export const LAUNCH: { id: FaultId; title: string; detail: string }[] = [
  { id: 'licence_rejected', title: 'Licence application rejected', detail: 'The regulator refuses the application. OneTap may not offer the service, so no request is ever accepted.' },
  { id: 'different_structure', title: 'Regulator requires a different structure', detail: 'The service may not open in this form. Company, contracts and system design have to change first.' },
  { id: 'partnership_unauthorised', title: 'Partnership not authorised', detail: 'The partner is willing, but the regulator has not approved the arrangement. The connection stays switched off.' },
  { id: 'cross_border', title: 'Cross-jurisdiction approval not obtained', detail: 'Permission on one side does not reach the other. Transfers between EVC Plus and ZAAD cannot open.' },
  { id: 'aml', title: 'AML and KYC requirements not met', detail: 'Identity checks, screening or reporting fall short, so the service may not open.' },
  { id: 'bank_rejects', title: 'Partner bank declines', detail: 'The bank will not open the accounts or accept instructions. There is nowhere to hold prefunded money on this side.' },
  { id: 'partner_terminates', title: 'Partner ends the agreement', detail: 'The contract ends and the connection is closed. New transfers through this partner stop on the termination date.' },
];
const BUSINESS: { id: FaultId; title: string; detail: string }[] = [
  { id: 'partner_charges', title: 'Partner charges are more than the fee', detail: 'The transfer works, and it loses money. More volume makes the loss larger.' },
  { id: 'low_demand', title: 'Too few customers', detail: 'This transfer works, but there are not enough of them to cover fixed costs.' },
  { id: 'opex_up', title: 'Operating expenses have risen', detail: 'The transfer works. The same fee now has to cover higher monthly costs.' },
  { id: 'liquidity_cost', title: 'Prefunded money costs too much', detail: 'The payout was instant because money was waiting. Keeping it there now costs more than the fees bring in.' },
];

export function planResilient(req: TransferRequest, w: World, at: number, o: ResilientOptions): ResilientPlan {
  const { policy, workaround = {} } = o;
  const tx = buildTx({ ...req, policy }, w, at);
  const s = sourceOf(req.direction);
  const d = destOf(req.direction);
  const src = MAP[s];
  const dst = MAP[d];
  const S = SIDE_NAME[s];
  const D = SIDE_NAME[d];
  const paid = formatUsd(tx.payoutUsd);
  const total = formatUsd(tx.amount + tx.fee);
  const events: SimEvent[] = [];
  const results: Partial<Record<FaultId, FaultResult>> = Object.fromEntries(o.faults.map((f) => [f, 'not_reached']));
  const on = (f: FaultId) => o.faults.includes(f);
  const stops = (f: FaultId) => on(f) && !(f in workaround);
  const mark = (f: FaultId, r: FaultResult) => { if (on(f)) results[f] = r; };
  const ev = (e: Partial<SimEvent> & Pick<SimEvent, 'key' | 'title' | 'detail' | 'outcome' | 'status'>) => {
    events.push({ info: [], funds: [], nodes: [], effects: [], ...e });
  };
  const done = (): ResilientPlan => ({ kind: 'transfer', tx, events, results });
  const wait = (n: number) => policy.backoffS * 2 ** (n - 1);
  const attempts = policy.maxRetries + 1;

  /* Before launch ------------------------------------------------------------------ */
  const bankSide = (id: FaultId) => id === 'bank_rejects' || id === 'partner_terminates';
  const where = (id: FaultId): Pick<SimEvent, 'nodes' | 'info'> => {
    if (bankSide(id)) return { nodes: [dst.bank], info: [{ id: dst.api }] };
    if (id === 'cross_border') return { nodes: ['regso', 'regsl', 'core'], info: [] };
    if (id === 'aml') return { nodes: ['validator', d === 'zaad' ? 'regsl' : 'regso'], info: [] };
    if (id === 'partnership_unauthorised') return { nodes: [dst.bank, d === 'zaad' ? 'regsl' : 'regso'], info: [{ id: dst.api }] };
    return { nodes: ['core', s === 'evc' ? 'regso' : 'regsl'], info: [] };
  };
  let blocked = false;
  for (const f of LAUNCH) {
    if (!on(f.id)) continue;
    const reason = workaround[f.id];
    if (reason) {
      mark(f.id, 'handled');
      ev({ key: `around-${f.id}`, title: `${f.title}: another route is used`, detail: reason, outcome: 'wait', status: 'processing', ...where(f.id) });
    } else {
      blocked = true;
      mark(f.id, 'stopped');
      ev({ key: `launch-${f.id}`, title: f.title, detail: f.detail, outcome: 'error', status: 'failed', legs: { ledger: 'empty' }, ...where(f.id), explanation: 'The service cannot open, so no customer can send and no money is at risk in a transfer. Fixed costs continue.' });
    }
  }
  if (blocked) {
    // Workarounds listed before a blocker would leave the status at "processing"; the blocker decides.
    events.sort((a, b) => Number(a.outcome === 'error') - Number(b.outcome === 'error'));
    return done();
  }

  if (stops('fee_high')) {
    mark('fee_high', 'stopped');
    ev({
      key: 'abandoned', stage: 1, title: 'The customer sees the fee and leaves', detail: `The fee of ${formatUsd(tx.fee)} is shown before sending. The customer chooses cash, hawala or a wallet both people already have.`,
      outcome: 'error', status: 'failed', nodes: [src.wallet], info: [{ id: src.gw }], legs: { ledger: 'empty' },
      explanation: 'Nothing broke technically. No request was sent, so nothing was collected.',
    });
    return done();
  }

  events.push(receivedEvent(req, tx.id), authOk);

  /* Stage 3: rules, risk and an optional look ahead ---------------------------------- */
  if (stops('fraud')) {
    mark('fraud', 'stopped');
    ev({
      key: 'fraud-hold', stage: 3, title: 'Risk check holds the transfer', detail: 'The pattern matches a fraud rule: several new recipients in a few minutes. A person has to look before any money is collected.',
      outcome: 'wait', status: 'held', nodes: ['validator'], info: [{ id: 'i-gw-core' }, { id: 'i-core-val' }],
      message: { name: 'transfer.held', body: { reference: tx.id, reason: 'risk_review', collected: false } },
      explanation: 'The hold comes before collection on purpose. Nothing has to be returned if the review declines it.',
    });
    return done();
  }
  const available = spendable(w, d);
  const short = available < tx.payoutUsd;
  if (policy.preflight) {
    const down: FaultId[] = (['bank_unavailable', 'bank_api_down', d === 'evc' ? 'evc_down' : 'zaad_down'] as const).filter(stops);
    if (short) down.push(...(['dest_empty', 'one_way', 'no_rebalance'] as const).filter(on));
    if (down.length || short) {
      down.forEach((f) => mark(f, 'stopped'));
      ev({
        key: 'preflight-stop', stage: 3, title: 'Stopped before collecting: the destination cannot pay', outcome: 'error', status: 'failed',
        detail: short ? `The ${D} drawer has ${formatUsd(Math.max(0, available))} available and this payout needs ${paid}.` : `A health check finds the ${D} side is not answering.`,
        explanation: 'The sender keeps their money and is told to try later. Checking first turns a refund problem into a simple "not now". It lowers the risk and cannot remove it, because the destination can still fail a second later.',
        nodes: ['routing', short ? 'liquidity' : dst.bank], info: [{ id: 'i-gw-core' }, { id: 'i-core-route' }, { id: dst.api }],
        message: { name: 'preflight.failed', body: { reference: tx.id, destination: D, collected: false } }, legs: { ledger: 'closed' },
      });
      return done();
    }
  }
  ev({
    key: 'validated', stage: 3, title: 'Transaction validated',
    detail: `Amount, destination, limits and the idempotency key pass.${policy.preflight ? ' The destination answers and has enough prepared money.' : ''}`,
    outcome: 'ok', status: 'processing', info: [{ id: 'i-gw-core' }, { id: 'i-core-val' }, { id: 'i-core-val', rev: true }], nodes: ['core', 'validator'],
    message: { name: 'transfer.validated', body: { reference: tx.id, amount_ok: true, destination_ok: true, key_is_new: true } },
  });

  /* Stages 4 and 5: collection ------------------------------------------------------ */
  const [collectRequested, collected] = collectionEvents(tx);
  const srcDown: FaultId = s === 'evc' ? 'evc_down' : 'zaad_down';
  if (stops('wallet_api_change')) {
    mark('wallet_api_change', 'stopped');
    ev({
      key: 'contract-broken', stage: 4, title: 'The wallet no longer understands the message', detail: `${S} has changed its interface. A field OneTap sends is refused, so the collection request is not accepted.`,
      outcome: 'error', status: 'failed', nodes: ['gateway', src.wallet], info: [{ id: src.gw, rev: true }], legs: { collection: 'refused', ledger: 'closed' },
      message: { name: 'collection.refused', body: { reference: tx.id, reason: 'unknown_format', retryable: false } },
      explanation: 'Retrying the same message cannot help. The connector for this wallet has to be changed and tested. Nothing was collected.',
    });
    return done();
  }
  if (stops(srcDown)) {
    mark(srcDown, 'stopped');
    for (let n = 1; n <= attempts; n++) {
      const final = n === attempts;
      ev({
        key: `collect-attempt-${n}`, stage: 4, attempt: n, dt: n === 1 ? 1 : wait(n - 1), title: final ? `${S} does not answer: stopped after ${n} ${n === 1 ? 'attempt' : 'attempts'}` : `${S} does not answer: attempt ${n}`,
        detail: final ? 'The retry limit is reached. The request was refused at the door each time, so it was never accepted and nothing was collected.' : `The connection is refused. The next attempt is in ${wait(n)} seconds with the same reference.`,
        outcome: final ? 'error' : 'wait', status: final ? 'failed' : 'processing', nodes: [src.wallet, 'gateway'], info: [{ id: src.gw, rev: true }],
        legs: final ? { collection: 'refused', ledger: 'closed', confirmation: 'timed_out' } : { collection: 'requested', confirmation: 'awaiting' },
        message: { name: 'collection.requested', body: { reference: tx.id, attempt: n, outcome: 'connection_refused' } },
        explanation: final ? 'The sender keeps their money and sees that the service is unavailable.' : undefined,
      });
    }
    return done();
  }
  events.push(collectRequested);
  const refusal = stops('wallet_insufficient') ? 'wallet_insufficient' : stops('source_rejects') ? 'source_rejects' : null;
  if (refusal) {
    mark(refusal, 'stopped');
    const poor = refusal === 'wallet_insufficient';
    ev({
      key: 'collect-rejected', stage: 5, title: poor ? 'Not enough money in the wallet' : 'Source payment rejected', detail: poor ? `The wallet holds less than ${total}, so ${S} declines.` : `The sender declines, or ${S} refuses the payment.`,
      outcome: 'error', status: 'failed', collection: 'rejected', nodes: [src.wallet, 'core'], info: [{ id: src.gw }, { id: 'i-gw-core' }],
      message: { name: 'collection.rejected', body: { reference: tx.id, reason: poor ? 'insufficient_balance' : 'declined', outcome: 'not_collected' } },
      explanation: 'A clear refusal is a safe ending. Nothing was collected, so no payout is tried and no refund is needed.',
    });
    return done();
  }
  if (on('bank_delay')) {
    mark('bank_delay', 'handled');
    ev({
      key: 'collect-late', stage: 5, dt: policy.timeoutS, title: 'The collection confirmation is late', detail: `The sender may already have paid. ${BANK_NAME[s]} has not confirmed it, so the payout is not sent.`,
      outcome: 'wait', status: 'pending', nodes: [src.bank, 'core'], info: [{ id: src.api }], legs: { confirmation: 'timed_out' },
      message: { name: 'collection.no_response', body: { reference: tx.id, waited_s: policy.timeoutS } },
      explanation: 'Paying out now would use OneTap’s partners’ money on a guess. The engine waits and tells the customer it is waiting.',
    });
    events.push({ ...collected, dt: 2400, title: 'Collection confirmed, 40 minutes late', detail: `${collected.detail} The transfer continues from where it stopped.` });
  } else events.push(collected);

  if (on('duplicate')) {
    mark('duplicate', 'handled');
    ev({
      key: 'dup-mid', stage: 5, title: 'The same request arrives again and is blocked', detail: 'The customer taps twice or the network repeats the message. The idempotency key is already in the ledger, so the first transfer’s status is returned.',
      outcome: 'duplicate', status: 'processing', nodes: ['validator', 'ledger'], info: [{ id: 'i-gw-core' }, { id: 'i-core-ledger' }],
      message: { name: 'request.duplicate', body: { original_reference: tx.id, new_transaction: false } },
    });
  }
  if (stops('bank_block')) {
    mark('bank_block', 'stopped');
    ev({
      key: 'account-blocked', stage: 5, title: 'The bank blocks the collecting account', detail: `${paid} has been collected and is now frozen at ${BANK_NAME[s]}. No payout is sent while its cover is locked.`,
      outcome: 'error', status: 'held', nodes: [src.bank, 'liquidity'], info: [{ id: src.api, rev: true }], legs: { confirmation: 'received', ledger: 'flagged' },
      message: { name: 'account.blocked', body: { reference: tx.id, held_usd: tx.payoutUsd / 100 } },
      explanation: 'The sender has paid and the recipient has not been paid. Only the bank, sometimes with its regulator, can release the account. Every other transfer that uses it stops too.',
    });
    return done();
  }

  /* Stage 6: is there money waiting on the other side? ------------------------------- */
  const reversal = () => {
    const [ask, confirm] = refundEvents(tx);
    events.push(ask);
    if (!stops('reversal_fails')) {
      mark('reversal_fails', 'not_reached');
      events.push(confirm);
      if (o.settleAfter) ev({ key: 'recon-refund', dt: 86_400, title: 'Reconciliation matches', detail: `The next day, partner records on both sides agree with the ledger: ${paid} in, ${paid} back out, nothing owed.`, outcome: 'ok', status: 'refunded', nodes: ['ledger', src.bank], info: [{ id: src.api, rev: true }, { id: 'i-core-ledger' }], legs: { reconciliation: 'matched' } });
      return;
    }
    mark('reversal_fails', 'stopped');
    for (let n = 1; n <= attempts; n++) {
      const final = n === attempts;
      ev({
        key: `refund-attempt-${n}`, attempt: n, dt: wait(n), title: final ? 'The reversal has failed: a person must act' : `Reversal refused: attempt ${n}`,
        detail: final ? `After ${n} ${n === 1 ? 'attempt' : 'attempts'} the ${S} side still has not returned ${total}. Automatic tries stop here.` : `The ${S} side cannot return the money yet. The next attempt is in ${wait(n + 1)} seconds with the same refund reference.`,
        outcome: final ? 'error' : 'wait', status: final ? 'investigation' : 'reversal_required', nodes: [src.bank, src.wallet], info: [{ id: src.api }, { id: src.gw, rev: true }],
        legs: final ? { reversal: 'failed', ledger: 'flagged', reconciliation: 'mismatch' } : { reversal: 'requested' },
        message: { name: 'refund.requested', body: { reference: tx.id, attempt: n, outcome: 'refused' } },
        explanation: final ? `The sender has paid ${total} and has nothing for it. The money sits at the ${S} side and is owed to them. This needs an owner, a deadline and a message to the customer.` : undefined,
      });
    }
  };

  if (short) {
    const cause = (['dest_empty', 'one_way'] as const).find(on);
    if (cause) mark(cause, 'stopped');
    ev({
      key: 'payout-short', stage: 6, title: 'Payout held: the destination drawer cannot cover it', outcome: 'wait', status: 'pending', payout: 'waiting',
      detail: `${D} needs ${paid} and has ${formatUsd(Math.max(0, available))} available.${on('one_way') ? ` Most customers have been sending from ${S} to ${D}, so one drawer filled while the other emptied.` : ''}`,
      explanation: `The money exists, on the wrong side. The sender has paid at ${S}, and that balance cannot be used to pay out at ${D} until partners settle.`,
      nodes: ['routing', 'liquidity'], info: [{ id: 'i-core-route' }, { id: 'i-core-ledger' }],
      message: { name: 'payout.held', body: { reference: tx.id, reason: 'destination_liquidity', required_usd: tx.payoutUsd / 100 } },
    });
    if (on('no_rebalance')) {
      mark('no_rebalance', 'stopped');
      ev({
        key: 'rebalance-blocked', stage: 6, dt: 14_400, title: 'Rebalancing is not possible', detail: 'No partner route can move money to the destination side today. The drawer stays empty.',
        outcome: 'error', status: 'reversal_required', payout: 'rejected', nodes: ['settlement', 'liquidity'], info: [{ id: 'i-ledger-settle' }], legs: { payout: 'cancelled', reversal: 'required' },
        explanation: 'Waiting longer will not help, so the payout is cancelled. The sender should get their money back.',
      });
      if (policy.onExhaust === 'refund') reversal();
    }
    return done();
  }

  /* Stage 7: payout, where "no", "not now" and "no answer" are three different things -- */
  const reroute = (['bank_api_down', 'bank_unavailable'] as const).find((f) => on(f) && f in workaround);
  if (reroute) {
    mark(reroute, 'handled');
    ev({
      key: 'failover', stage: 6, title: 'Primary bank is down: the second bank is used', detail: workaround[reroute]!, outcome: 'wait', status: 'processing',
      nodes: ['routing', dst.bank], info: [{ id: 'i-core-route' }, { id: 'i-core-route', rev: true }],
      message: { name: 'route.changed', body: { reference: tx.id, reason: 'primary_unavailable' } },
    });
  }
  ev({
    key: 'payout-requested', stage: 6, title: 'Destination payout requested', detail: `${paid} is reserved in the ${D} drawer and an instruction goes to the destination side.`,
    outcome: 'ok', status: 'processing', payout: 'requested', attempt: 1,
    info: [{ id: 'i-core-route' }, { id: 'i-core-route', rev: true }, { id: dst.api }, { id: 'i-gw-core', rev: true }, { id: dst.gw, rev: true }], nodes: ['routing', 'core', dst.bank],
    message: { name: 'payout.requested', body: { reference: tx.id, payout_reference: `${tx.id}-P`, destination: D, amount_usd: tx.payoutUsd / 100, attempt: 1 } },
    effects: [{ type: 'reserve', side: d, amount: tx.payoutUsd }],
  });

  const dstDown: FaultId = d === 'evc' ? 'evc_down' : 'zaad_down';
  const refused = (['bank_unavailable', 'bank_api_down', dstDown, 'payout_fails'] as const).filter(stops);
  let payoutOk = true;
  if (stops('dest_rejects')) {
    mark('dest_rejects', 'stopped');
    events.push({ ...payoutRejected(tx), title: `${D} refuses the payout for good`, detail: `The recipient’s account is closed, blocked or over its limit. The reserved ${paid} goes back to the ${D} drawer. Retrying cannot change this answer.` });
    payoutOk = false;
  } else if (refused.length) {
    refused.forEach((f) => mark(f, 'stopped'));
    const failures = Math.min(o.failAttempts ?? Infinity, attempts);
    const atBank = refused[0] === 'bank_unavailable' || refused[0] === 'bank_api_down';
    for (let n = 1; n <= failures; n++) {
      const final = n === attempts;
      ev({
        key: `payout-attempt-${n}`, stage: 7, attempt: n, dt: n === 1 ? 2 : wait(n - 1), title: `Payout attempt ${n} of ${attempts} refused`,
        detail: `${atBank ? BANK_NAME[d] : D} answers "not accepted".${final ? ' The retry limit is reached.' : ` Because the answer is clear, it is safe to try again in ${wait(n)} seconds with payout reference ${tx.id}-P.`}`,
        outcome: 'wait', status: 'processing', nodes: [atBank ? dst.bank : dst.wallet, 'core'], info: [atBank ? { id: dst.api } : { id: dst.gw, rev: true }],
        message: { name: 'payout.requested', body: { payout_reference: `${tx.id}-P`, attempt: n, outcome: 'not_accepted', retry_in_s: final ? null : wait(n) } }, legs: { payout: 'retrying', confirmation: 'awaiting' },
      });
    }
    payoutOk = failures < attempts;
    if (payoutOk) refused.forEach((f) => mark(f, 'handled'));
    else events.push({ ...payoutRejected(tx), title: `Payout stopped after ${attempts} ${attempts === 1 ? 'attempt' : 'attempts'}` });
  } else if (stops('pending_long')) {
    mark('pending_long', 'stopped');
    ev({ key: 'payout-timeout', stage: 7, dt: policy.timeoutS, title: 'No answer from the destination', detail: `Nothing came back in ${policy.timeoutS} seconds. ${paid} stays reserved.`, outcome: 'wait', status: 'pending', payout: 'unknown', nodes: [dst.bank, dst.wallet], info: [{ id: dst.api }], explanation: 'A timeout is not a failure. Paying again could pay twice.' });
    const asks = policy.statusCheck ? attempts : 0;
    for (let n = 1; n <= asks; n++) ev({ key: `status-ask-${n}`, stage: 7, attempt: n, dt: wait(n) * 6, title: `Status query ${n} of ${asks}: no answer`, detail: 'OneTap asks for the outcome of the same payout reference. It does not send the payout again.', outcome: 'wait', status: 'pending', nodes: ['core', dst.bank], info: [{ id: dst.api }], legs: { confirmation: 'timed_out' } });
    ev({
      key: 'pending-too-long', stage: 7, dt: 86_400, title: 'Pending for more than a day: moved to investigation', detail: `Nobody can say yet whether the recipient has the ${paid}. It is not refunded and not paid again until the ${D} side answers.`,
      outcome: 'error', status: 'investigation', nodes: [dst.bank, dst.wallet, 'ledger'], info: [{ id: 'i-core-ledger' }], legs: { ledger: 'flagged', reconciliation: 'mismatch' },
      explanation: 'This is the most dangerous state, because both a refund and a second payout could lose the full amount. The destination’s own record is the only thing that can settle it.',
    });
    return done();
  } else if (stops('confirm_lost') || stops('timeout')) {
    const wasPaid = stops('confirm_lost');
    const f: FaultId = wasPaid ? 'confirm_lost' : 'timeout';
    ev({
      key: 'payout-timeout', stage: 7, dt: policy.timeoutS, title: 'No answer from the destination', detail: `The instruction was sent and nothing came back in ${policy.timeoutS} seconds. ${paid} stays reserved.`,
      outcome: 'wait', status: 'pending', payout: 'unknown', nodes: [dst.bank, dst.wallet], info: [{ id: dst.api }],
      message: { name: 'payout.no_response', body: { payout_reference: `${tx.id}-P`, outcome: null, safe_to_retry: false } },
      explanation: 'A timeout is not a failure. The recipient may already have the money, so paying again could pay twice and refunding could give it away.',
    });
    if (!policy.statusCheck) { mark(f, 'stopped'); return done(); }
    mark(f, 'handled');
    ev({
      key: 'status-answer', stage: 7, dt: policy.backoffS, title: wasPaid ? 'Status query: it was paid' : 'Status query: it was not paid', detail: wasPaid ? 'The destination finds the payout reference and says the money was delivered. Only the message was lost.' : `The destination has no record of ${tx.id}-P, so the instruction never arrived.`,
      outcome: 'ok', status: 'pending', nodes: ['core', dst.bank], info: [{ id: dst.api }, { id: dst.api, rev: true }],
      message: { name: 'payout.status', body: { payout_reference: `${tx.id}-P`, outcome: wasPaid ? 'paid' : 'not_found' } },
    });
    if (!wasPaid) {
      if (policy.maxRetries === 0) {
        events.push({ ...payoutRejected(tx), title: 'Payout cancelled: retries are switched off' });
        payoutOk = false;
      } else ev({ key: 'payout-again', stage: 7, attempt: 2, title: 'Payout sent again, safely', detail: 'The same payout reference is used, so even a late first message could not pay twice.', outcome: 'ok', status: 'processing', payout: 'requested', nodes: ['core', dst.bank], info: [{ id: dst.api }], legs: { payout: 'retrying', confirmation: 'awaiting' }, message: { name: 'payout.requested', body: { payout_reference: `${tx.id}-P`, attempt: 2 } } });
    }
  }
  if (!payoutOk) {
    if (policy.onExhaust === 'refund') reversal();
    return done();
  }

  ev({
    key: 'payout-confirmed', stage: 7, title: 'Destination payout confirmed', detail: `The destination side pays ${paid} from money it already holds. The sender’s own money did not travel across.`,
    outcome: 'ok', status: 'processing', payout: 'confirmed', info: [{ id: dst.api, rev: true }], funds: [{ id: dst.bankPool, rev: true }, { id: dst.walletBank, rev: true }], nodes: ['liquidity', dst.bank, dst.wallet],
    message: { name: 'payout.confirmed', body: { payout_reference: `${tx.id}-P`, amount_usd: tx.payoutUsd / 100, outcome: 'paid' } },
    effects: [{ type: 'payout', side: d, amount: tx.payoutUsd }],
  });
  events.push(...closingEvents(tx));

  /* After the customer is finished ---------------------------------------------------- */
  for (const f of BUSINESS) {
    if (!on(f.id)) continue;
    mark(f.id, 'business');
    ev({ key: `business-${f.id}`, title: f.title, detail: f.detail, outcome: 'error', status: 'completed', nodes: f.id === 'partner_charges' ? [src.bank, dst.bank] : f.id === 'low_demand' ? [src.wallet, dst.wallet] : f.id === 'liquidity_cost' ? ['liquidity'] : ['core'], explanation: 'The customer was served. The problem is in the monthly result, shown under financial impact.' });
  }
  if (!o.settleAfter) return done();

  const end = events.flatMap((e) => e.effects).reduce(applyEffect, w);
  const net = netObligation(end);
  const payer = net >= 0 ? 'evc' : 'zaad';
  const owed = Math.abs(net);
  const canPay = Math.max(0, Math.min(owed, spendable(end, payer)));
  const settleHops: Pick<SimEvent, 'info' | 'funds' | 'nodes'> = {
    info: [{ id: 'i-ledger-settle' }], funds: [{ id: MAP[payer].bankSettle }, { id: MAP[payer === 'evc' ? 'zaad' : 'evc'].bankSettle, rev: true }], nodes: ['settlement', MAP[payer].bank],
  };
  let clean = false;
  if (on('settlement_delay')) {
    mark('settlement_delay', 'hit');
    ev({ key: 'settle-late', dt: 172_800, title: 'Settlement is two days late', detail: `${formatUsd(owed)} is still owed by the ${SIDE_NAME[payer]} side. The customer is not affected, but the ${D} drawer has not been refilled.`, outcome: 'error', status: 'completed', ...settleHops, funds: [], legs: { settlement: 'delayed' }, explanation: 'Every day of delay needs another day of prefunded money. If it goes on, new payouts start to wait.' });
  } else {
    clean = canPay === owed;
    if (!clean) {
      mark('obligation_exceeds', 'hit');
      ev({ key: 'settle-short', dt: 86_400, title: 'The amount owed is more than the money available', detail: `The ${SIDE_NAME[payer]} side owes ${formatUsd(owed)} and can pay ${formatUsd(canPay)}. ${formatUsd(owed - canPay)} stays unpaid.`, outcome: 'error', status: 'completed', ...settleHops, effects: [{ type: 'settle' }, { type: 'rebalance' }], legs: { settlement: 'shortfall' }, explanation: 'One partner is now carrying the other’s debt. New transfers in this direction should stop until it is covered.' });
    } else {
      ev({ key: 'settled-after', dt: 86_400, title: 'Partners settle', detail: `${formatUsd(owed)} moves from the ${SIDE_NAME[payer]} side to the other side, and the drawer is refilled.`, outcome: 'ok', status: 'completed', ...settleHops, effects: [{ type: 'settle' }, { type: 'rebalance' }], legs: { settlement: 'settled' } });
    }
  }
  if (on('source_empty')) {
    mark('source_empty', 'hit');
    ev({ key: 'source-dry', title: 'The source drawer is empty', detail: `This transfer worked because it only needed the ${D} drawer. The next customer sending from ${D} to ${S} cannot be paid.`, outcome: 'error', status: 'completed', nodes: ['liquidity', src.bank], info: [], explanation: 'A drawer is a source for one direction and a destination for the other. Both have to be watched.' });
  }
  if (on('no_rebalance') && results.no_rebalance === 'not_reached') {
    mark('no_rebalance', 'hit');
    ev({ key: 'rebalance-later', title: 'The drawer cannot be refilled', detail: `This payout was covered. With no route to move money back, the ${D} drawer only goes down from here.`, outcome: 'error', status: 'completed', nodes: ['liquidity', 'settlement'], explanation: 'The service can run until the prepared money is used up, then stops in this direction.' });
  }
  ev(clean
    ? { key: 'reconciled', dt: 3600, title: 'Reconciliation matches', detail: 'Ledger, wallet and bank records agree on the reference, the amount and the outcome.', outcome: 'ok', status: 'completed', nodes: ['ledger', src.bank, dst.bank], info: [{ id: src.api, rev: true }, { id: dst.api, rev: true }, { id: 'i-core-ledger' }], legs: { reconciliation: 'matched' } }
    : { key: 'recon-open', dt: 3600, title: 'Reconciliation leaves an open item', detail: 'Both wallet records match. The settlement between partners does not, so the item stays open with an owner and a date.', outcome: 'wait', status: 'completed', nodes: ['ledger', 'settlement'], info: [{ id: 'i-core-ledger' }], legs: { reconciliation: 'mismatch', ledger: 'flagged' } });
  return done();
}
