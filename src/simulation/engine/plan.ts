import { formatUsd } from '@/utils/format';
import { DEFAULT_POLICY, planResilient, SCENARIO_FAULTS } from './resilient';
import { netObligation, otherSide, spendable } from './world';
import type {
  ConnectionId,
  Direction,
  NodeId,
  RecoveryAction,
  Side,
  SimEvent,
  Transaction,
  TransferRequest,
  World,
} from './types';

/** Illustrative rules enforced by the simulated validator. */
export const RULES = { min: 1_00, max: 1_000_00 };

export const sourceOf = (d: Direction): Side => (d === 'EVC_TO_ZAAD' ? 'evc' : 'zaad');
export const destOf = (d: Direction): Side => otherSide(sourceOf(d));

export const SIDE_NAME: Record<Side, string> = { evc: 'EVC Plus', zaad: 'ZAAD' };
export const BANK_NAME: Record<Side, string> = {
  evc: 'Salaam Somali Bank',
  zaad: 'ZAAD banking partner (unverified)',
};
export const directionLabel = (d: Direction) => `${SIDE_NAME[sourceOf(d)]} → ${SIDE_NAME[destOf(d)]}`;

interface SideMap {
  wallet: NodeId;
  bank: NodeId;
  gw: ConnectionId;
  api: ConnectionId;
  walletBank: ConnectionId;
  bankPool: ConnectionId;
  bankSettle: ConnectionId;
}
export const MAP: Record<Side, SideMap> = {
  evc: {
    wallet: 'evc', bank: 'salaam', gw: 'i-evc-gw', api: 'i-core-salaam',
    walletBank: 'f-evc-salaam', bankPool: 'f-salaam-liq', bankSettle: 'f-salaam-settle',
  },
  zaad: {
    wallet: 'zaad', bank: 'zbank', gw: 'i-zaad-gw', api: 'i-core-zbank',
    walletBank: 'f-zaad-zbank', bankPool: 'f-zbank-liq', bankSettle: 'f-zbank-settle',
  },
};

export function fingerprint(r: Pick<TransferRequest, 'direction' | 'amount' | 'fee' | 'fx'>) {
  const fx = r.fx ? `${r.fx.currency}@${r.fx.rate}/${r.fx.marginPct}` : 'none';
  return `${r.direction}|${r.amount}|${r.fee}|${fx}`;
}

export const fxMargin = (amount: number, marginPct = 0) => Math.round((amount * marginPct) / 100);

export type Plan =
  | { kind: 'transfer'; tx: Transaction; events: SimEvent[] }
  | { kind: 'duplicate'; originalId: string; conflict: boolean; events: SimEvent[] };

export function buildTx(req: TransferRequest, w: World, at: number): Transaction {
  return {
    id: `SIM-${String(w.seq + 1).padStart(6, '0')}`,
    idempotencyKey: req.idempotencyKey,
    fingerprint: fingerprint(req),
    direction: req.direction,
    amount: req.amount,
    fee: req.fee,
    fx: req.fx,
    payoutUsd: req.amount - fxMargin(req.amount, req.fx?.marginPct),
    scenario: req.scenario,
    policy: req.policy,
    status: 'processing',
    collection: 'not_started',
    payout: 'not_started',
    obligationRecorded: false,
    stage: 0,
    createdAt: at,
    updatedAt: at,
    events: [],
  };
}

export const receivedEvent = (req: TransferRequest, id: string): SimEvent => {
  const src = MAP[sourceOf(req.direction)];
  return {
    key: 'received', stage: 1, title: 'Transaction request received',
    detail: `The API Gateway accepts a transfer instruction for ${formatUsd(req.amount)}. It is a message only. No money has moved.`,
    outcome: 'ok', status: 'processing',
    info: [{ id: src.gw }], funds: [], nodes: [src.wallet, 'gateway'],
    message: {
      name: 'transfer.requested',
      body: { reference: id, idempotency_key: req.idempotencyKey, direction: req.direction, amount_usd: req.amount / 100, fee_usd: req.fee / 100 },
    },
    effects: [],
  };
};

export const authOk: SimEvent = {
  key: 'auth', stage: 2, title: 'Requesting system authenticated',
  detail: 'The Authentication Service verifies the caller and confirms it may start transfers.',
  outcome: 'ok', status: 'processing',
  info: [{ id: 'i-gw-auth' }, { id: 'i-gw-auth', rev: true }], funds: [], nodes: ['gateway', 'auth'],
  message: { name: 'auth.verified', body: { caller: 'demo-client', scope: 'transfers:create', valid: true } },
  effects: [],
};

/** Stages 4 and 5: ask the source side to collect, then hear that it did. */
export function collectionEvents(tx: Transaction): [SimEvent, SimEvent] {
  const s = sourceOf(tx.direction);
  const src = MAP[s];
  const total = tx.amount + tx.fee;
  return [
    {
    key: 'collect-requested', stage: 4, title: 'Source-side collection requested',
    detail: `OneTap asks the ${SIDE_NAME[s]} side to collect ${formatUsd(total)} from the sender, who must approve it in their own wallet.`,
    outcome: 'ok', status: 'processing', collection: 'requested',
    info: [{ id: 'i-gw-core', rev: true }, { id: src.gw, rev: true }, { id: src.api }], funds: [], nodes: ['core', src.wallet],
    message: { name: 'collection.requested', body: { reference: tx.id, source: SIDE_NAME[s], amount_usd: total / 100 } },
    effects: [],
    },
    {
    key: 'collected', stage: 5, title: 'Collection result verified',
    detail: `${formatUsd(total)} moves from the sender's wallet to the partner side. OneTap receives only the confirmation.`,
    outcome: 'ok', status: 'processing', collection: 'collected',
    info: [{ id: src.gw }, { id: 'i-gw-core' }], funds: [{ id: src.walletBank }, { id: src.bankPool }], nodes: [src.wallet, src.bank, 'liquidity'],
    message: { name: 'collection.confirmed', body: { reference: tx.id, outcome: 'collected', amount_usd: total / 100 } },
    effects: [{ type: 'collect', side: s, amount: tx.payoutUsd }],
    },
  ];
}

/** Stages 6 to 10. Shared by the main journey and by payout retries. */
export function payoutEvents(tx: Transaction, w: World, opts: { forceEmpty?: boolean; retry?: boolean } = {}): SimEvent[] {
  const s = sourceOf(tx.direction);
  const d = destOf(tx.direction);
  const dst = MAP[d];
  const available = opts.forceEmpty ? 0 : spendable(w, d);
  const name = SIDE_NAME[d];
  const out: SimEvent[] = [];

  if (available < tx.payoutUsd) {
    out.push({
      key: 'payout-short', stage: 6, title: 'Payout held: not enough destination liquidity',
      detail: `${name} needs ${formatUsd(tx.payoutUsd)} and the drawer has ${formatUsd(Math.max(0, available))} available.${opts.forceEmpty ? ' This scenario assumes earlier transfers emptied it.' : ''}`,
      outcome: 'wait', status: 'pending', payout: 'waiting',
      explanation: `The sender has already paid on the ${SIDE_NAME[s]} side, but the ${name} drawer cannot cover the payout. The transfer waits. It can continue after partners settle and rebalance, or the sender can be refunded.`,
      info: [{ id: 'i-core-route' }, { id: 'i-core-ledger' }], funds: [], nodes: ['routing', 'liquidity'],
      message: { name: 'payout.held', body: { reference: tx.id, reason: 'destination_liquidity', required_usd: tx.payoutUsd / 100 } },
      effects: [],
    });
    return out;
  }

  const requested: SimEvent = {
    key: 'payout-requested', stage: 6, title: opts.retry ? 'Destination payout requested again' : 'Destination payout requested',
    detail: `The Routing Engine selects the ${name} route. ${formatUsd(tx.payoutUsd)} is reserved in the ${name} drawer and an instruction goes to the destination side.`,
    outcome: 'ok', status: 'processing', payout: 'requested',
    info: [{ id: 'i-core-route' }, { id: 'i-core-route', rev: true }, { id: dst.api }, { id: 'i-gw-core', rev: true }, { id: dst.gw, rev: true }],
    funds: [], nodes: ['routing', 'core', dst.bank],
    message: { name: 'payout.requested', body: { reference: tx.id, destination: name, amount_usd: tx.payoutUsd / 100, attempt: opts.retry ? 2 : 1 } },
    effects: [{ type: 'reserve', side: d, amount: tx.payoutUsd }],
  };
  out.push(requested);

  if (!opts.retry && tx.scenario === 'api_timeout') {
    out.push({
      key: 'payout-timeout', stage: 7, title: 'No answer from the destination',
      detail: `The payout instruction was sent, but no confirmation came back in time. ${formatUsd(tx.payoutUsd)} stays reserved.`,
      outcome: 'wait', status: 'pending', payout: 'unknown',
      explanation: 'A timeout is not a failure. The recipient may already have the money, so paying again could pay twice and refunding could give it away. The only safe step is to ask the destination for the real status.',
      info: [{ id: dst.api }], funds: [], nodes: [dst.bank, dst.wallet],
      message: { name: 'payout.no_response', body: { reference: tx.id, outcome: null, safe_to_retry: false } },
      effects: [],
    });
    return out;
  }

  if (!opts.retry && (tx.scenario === 'payout_failure' || tx.scenario === 'reversal')) {
    out.push(payoutRejected(tx));
    if (tx.scenario === 'reversal') out.push(...refundEvents(tx));
    return out;
  }

  out.push({
    key: 'payout-confirmed', stage: 7, title: 'Destination payout confirmed',
    detail: `The destination side pays ${formatUsd(tx.payoutUsd)} from money it already holds.${tx.fx ? ` Shown to the recipient as ${Math.round((tx.payoutUsd / 100) * tx.fx.rate).toLocaleString('en-US')} ${tx.fx.currency} at the rate you entered.` : ''} The sender's own money did not travel across.`,
    outcome: 'ok', status: 'processing', payout: 'confirmed',
    info: [{ id: dst.api, rev: true }],
    funds: [{ id: dst.bankPool, rev: true }, { id: dst.walletBank, rev: true }], nodes: ['liquidity', dst.bank, dst.wallet],
    message: { name: 'payout.confirmed', body: { reference: tx.id, amount_usd: tx.payoutUsd / 100, outcome: 'paid' } },
    effects: [{ type: 'payout', side: d, amount: tx.payoutUsd }],
  });
  out.push(...closingEvents(tx));
  return out;
}

export function closingEvents(tx: Transaction): SimEvent[] {
  const s = sourceOf(tx.direction);
  const d = destOf(tx.direction);
  const revenue = tx.fee + (tx.amount - tx.payoutUsd);
  return [
    {
      key: 'ledger', stage: 8, title: 'Ledger updated',
      detail: 'The Transaction Ledger records both legs and the fee, so the outcome can be audited and reconciled.',
      outcome: 'ok', status: 'processing',
      info: [{ id: 'i-core-ledger' }], funds: [], nodes: ['core', 'ledger'],
      message: { name: 'ledger.posted', body: { reference: tx.id, collected_usd: (tx.amount + tx.fee) / 100, paid_out_usd: tx.payoutUsd / 100, revenue_usd: revenue / 100 } },
      effects: [{ type: 'revenue', amount: revenue }],
    },
    {
      key: 'obligation', stage: 9, title: 'Obligation recorded for settlement',
      detail: `The ${SIDE_NAME[s]} side now owes the ${SIDE_NAME[d]} side ${formatUsd(tx.payoutUsd)}. Partners settle this later, usually as one net amount.`,
      outcome: 'ok', status: 'processing', obligationRecorded: true,
      info: [{ id: 'i-ledger-settle' }], funds: [], nodes: ['ledger', 'settlement'],
      message: { name: 'obligation.recorded', body: { reference: tx.id, owed_by: SIDE_NAME[s], owed_to: SIDE_NAME[d], amount_usd: tx.payoutUsd / 100 } },
      effects: [{ type: 'obligation', owedBy: s, amount: tx.payoutUsd }],
    },
    {
      key: 'completed', stage: 10, title: 'Transaction completed',
      detail: 'Both sides are told the final status. The customer journey is finished; settlement between partners is still to come.',
      outcome: 'ok', status: 'completed',
      info: [{ id: 'i-core-notify' }, { id: 'i-gw-core', rev: true }, { id: 'i-evc-gw', rev: true }, { id: 'i-zaad-gw', rev: true }],
      funds: [], nodes: ['core', 'notify', 'evc', 'zaad'],
      message: { name: 'transfer.completed', body: { reference: tx.id, status: 'completed' } },
      effects: [],
    },
  ];
}

export function payoutRejected(tx: Transaction): SimEvent {
  const s = sourceOf(tx.direction);
  const d = destOf(tx.direction);
  return {
    key: 'payout-rejected', stage: 7, title: 'Destination payout rejected',
    detail: `The destination side answers that the payout was not made. The reserved ${formatUsd(tx.payoutUsd)} returns to the ${SIDE_NAME[d]} drawer.`,
    outcome: 'error', status: 'reversal_required', payout: 'rejected',
    explanation: `The sender paid on the ${SIDE_NAME[s]} side but the recipient was not paid. Collection and payout are separate steps, so a failure here never undoes itself: the payout must be retried or the sender refunded.`,
    info: [{ id: MAP[d].api, rev: true }], funds: [], nodes: [MAP[d].bank, 'core'],
    message: { name: 'payout.rejected', body: { reference: tx.id, outcome: 'not_paid', retryable: true } },
    effects: [{ type: 'release', side: d, amount: tx.payoutUsd }],
  };
}

export function refundEvents(tx: Transaction): SimEvent[] {
  const s = sourceOf(tx.direction);
  const src = MAP[s];
  const total = tx.amount + tx.fee;
  return [
    {
      key: 'refund-requested', title: 'Refund requested',
      detail: `OneTap instructs the ${SIDE_NAME[s]} side to return ${formatUsd(total)} to the sender, fee included.`,
      outcome: 'wait', status: 'reversal_required', collection: 'refund_requested',
      info: [{ id: src.api }, { id: 'i-gw-core', rev: true }, { id: src.gw, rev: true }], funds: [], nodes: ['core', src.bank],
      message: { name: 'refund.requested', body: { reference: tx.id, amount_usd: total / 100 } },
      effects: [],
    },
    {
      key: 'refund-confirmed', title: 'Refund confirmed',
      detail: `The ${SIDE_NAME[s]} side returns ${formatUsd(total)}. No obligation between partners is created and no fee is earned.`,
      outcome: 'ok', status: 'refunded', collection: 'refunded',
      explanation: 'The sender has their money back in full. The original transaction stays in the ledger with its complete history.',
      info: [{ id: src.gw }, { id: 'i-core-ledger' }],
      funds: [{ id: src.bankPool, rev: true }, { id: src.walletBank, rev: true }], nodes: [src.bank, src.wallet, 'ledger'],
      message: { name: 'refund.confirmed', body: { reference: tx.id, amount_usd: total / 100, status: 'refunded' } },
      effects: [{ type: 'refund', side: s, amount: tx.payoutUsd }],
    },
  ];
}

/** Turn a request into a complete, deterministic list of events. Same request + same world = same plan. */
export function planTransfer(req: TransferRequest, w: World, at: number): Plan {
  const seen = w.idempotency[req.idempotencyKey];
  if (seen) {
    const conflict = seen.fingerprint !== fingerprint(req);
    const original = w.transactions.find((t) => t.id === seen.txId);
    const status = original?.status ?? 'completed';
    return {
      kind: 'duplicate', originalId: seen.txId, conflict,
      events: [
        { ...receivedEvent(req, seen.txId), key: 'dup-received' },
        { ...authOk, key: 'dup-auth' },
        {
          key: 'dup-blocked', stage: 3, outcome: 'duplicate', status,
          title: conflict ? 'Key already used for a different transfer' : 'Duplicate request recognised',
          detail: conflict
            ? `This idempotency key belongs to ${seen.txId}, which had different details. The request is refused.`
            : `This idempotency key belongs to ${seen.txId}. OneTap returns that result and does nothing else.`,
          explanation: conflict
            ? 'Reusing a key with changed details is ambiguous, so it is refused. A new transfer needs a new key.'
            : 'People double-tap and networks retry. Because every request carries a unique key, a repeat never collects or pays out a second time.',
          info: [{ id: 'i-gw-core' }, { id: 'i-core-ledger' }, { id: 'i-core-ledger', rev: true }], funds: [], nodes: ['validator', 'ledger'],
          message: { name: conflict ? 'request.key_conflict' : 'request.duplicate', body: { original_reference: seen.txId, original_status: status, new_transaction: false } },
          effects: [],
        },
      ],
    };
  }

  const scripted = SCENARIO_FAULTS[req.scenario];
  if (scripted) return planResilient(req, w, at, { ...scripted, policy: req.policy ?? DEFAULT_POLICY });

  const tx = buildTx(req, w, at);
  const s = sourceOf(req.direction);
  const src = MAP[s];
  const events: SimEvent[] = [receivedEvent(req, tx.id)];
  const plan = (): Plan => ({ kind: 'transfer', tx, events });

  if (req.scenario === 'auth_failure') {
    events.push({
      ...authOk, key: 'auth-failed', title: 'Authentication failed', outcome: 'error', status: 'failed',
      detail: 'The caller could not prove who it is, so the request stops at the gateway.',
      explanation: 'The credentials were missing, expired or not allowed to start transfers. Nothing was collected, so there is nothing to refund.',
      message: { name: 'auth.rejected', body: { caller: 'unknown', reason: 'invalid_credentials', valid: false } },
    });
    return plan();
  }
  events.push(authOk);

  const ruleBroken =
    req.scenario === 'invalid_transaction'
      ? 'The recipient number is missing.'
      : req.amount < RULES.min
        ? `The amount is below the illustrative minimum of ${formatUsd(RULES.min)}.`
        : req.amount > RULES.max
          ? `The amount is above the illustrative limit of ${formatUsd(RULES.max)}.`
          : req.fee < 0 || req.fee >= req.amount
            ? 'The fee must be smaller than the amount.'
            : null;
  const validate = {
    key: 'validated', stage: 3, title: 'Transaction validated',
    detail: 'Amount, destination, required fields, limits and the idempotency key all pass.',
    outcome: 'ok', status: 'processing',
    info: [{ id: 'i-gw-core' }, { id: 'i-core-val' }, { id: 'i-core-val', rev: true }], funds: [], nodes: ['core', 'validator'],
    message: { name: 'transfer.validated', body: { reference: tx.id, amount_ok: true, destination_ok: true, key_is_new: true } },
    effects: [],
  } satisfies SimEvent;
  if (ruleBroken) {
    events.push({
      ...validate, key: 'invalid', title: 'Transaction rejected by validation', outcome: 'error', status: 'failed', detail: ruleBroken,
      explanation: `${ruleBroken} The validator stops bad requests before any money is collected, so the sender loses nothing.`,
      message: { name: 'transfer.invalid', body: { reference: tx.id, reason: ruleBroken } },
    });
    return plan();
  }
  events.push(validate);

  const [collectRequested, collected] = collectionEvents(tx);
  events.push(collectRequested);
  if (req.scenario === 'source_rejected') {
    events.push({
      key: 'collect-rejected', stage: 5, title: 'Source payment rejected',
      detail: `The ${SIDE_NAME[s]} side reports that the collection did not happen.`,
      outcome: 'error', status: 'failed', collection: 'rejected',
      explanation: 'The sender declined, entered a wrong PIN or did not have enough balance. No money was collected, so no payout is attempted and no refund is needed.',
      info: [{ id: src.gw }, { id: 'i-gw-core' }], funds: [], nodes: [src.wallet, 'core'],
      message: { name: 'collection.rejected', body: { reference: tx.id, outcome: 'not_collected' } },
      effects: [],
    });
    return plan();
  }
  events.push(collected);

  events.push(...payoutEvents(tx, w, { forceEmpty: req.scenario === 'insufficient_liquidity' }));
  return plan();
}

export function recoveryActions(tx: Transaction): RecoveryAction[] {
  if (tx.status === 'pending' && tx.payout === 'waiting') return ['rebalance_retry', 'refund'];
  if ((tx.status === 'pending' || tx.status === 'investigation') && tx.payout === 'unknown') return ['status_paid', 'status_unpaid'];
  if (tx.status === 'investigation' && tx.collection === 'refund_requested') return ['retry_reversal', 'manual_refund'];
  if (tx.status === 'held') return tx.collection === 'collected' ? ['release_hold', 'refund'] : ['clear_fraud', 'decline_fraud'];
  if (tx.status === 'reversal_required' && tx.collection === 'collected') return ['retry_payout', 'refund'];
  return [];
}

export const RECOVERY_LABEL: Record<RecoveryAction, string> = {
  rebalance_retry: 'Settle, rebalance and retry payout',
  retry_payout: 'Retry payout',
  refund: 'Refund the sender',
  status_paid: 'Check status: it was paid',
  status_unpaid: 'Check status: it was not paid',
  retry_reversal: 'Try the reversal again',
  manual_refund: 'Refund by hand, with approval',
  release_hold: 'The bank releases the account',
  clear_fraud: 'Review clears the transfer',
  decline_fraud: 'Review declines the transfer',
};

export function planRecovery(tx: Transaction, action: RecoveryAction, w: World): SimEvent[] {
  if (!recoveryActions(tx).includes(action)) throw new Error(`${action} is not available for ${tx.id}`);
  const d = destOf(tx.direction);
  const dst = MAP[d];

  if (action === 'refund') {
    const events = refundEvents(tx);
    if (tx.status !== 'pending') return events;
    return events.map((e, i) => (i === 0 ? { ...e, detail: `The payout is cancelled. ${e.detail}` } : e));
  }

  if (action === 'retry_reversal') return [{ ...refundEvents(tx)[1], legs: { ledger: 'posted' } }];
  if (action === 'manual_refund') {
    return [{
      ...refundEvents(tx)[1], key: 'manual-refund', title: 'Refunded by hand',
      detail: `Two people approve a manual refund of ${formatUsd(tx.amount + tx.fee)} through the ${SIDE_NAME[sourceOf(tx.direction)]} side. Both names and the reason go in the ledger.`,
    }];
  }
  if (action === 'decline_fraud') {
    return [{
      key: 'fraud-declined', stage: 3, title: 'Review declined the transfer', detail: 'A person confirms the suspicion. The transfer ends before any money is collected.',
      outcome: 'error', status: 'failed', explanation: 'Nothing was collected. Whether a report must be filed, and with whom, depends on the rules that apply to the licensed party.',
      info: [{ id: 'i-core-val' }, { id: 'i-core-ledger' }], funds: [], nodes: ['validator', 'ledger'], effects: [], legs: { ledger: 'closed' }, dt: 1800,
    }];
  }
  if (action === 'clear_fraud') {
    return [
      {
        key: 'fraud-cleared', stage: 3, title: 'Review cleared the transfer', detail: 'A person checks the alert and finds no problem. The decision and the reason are recorded.',
        outcome: 'ok', status: 'processing', info: [{ id: 'i-core-val', rev: true }, { id: 'i-core-ledger' }], funds: [], nodes: ['validator', 'core'], effects: [], dt: 1800,
      },
      ...collectionEvents(tx), ...payoutEvents(tx, w, { retry: true }),
    ];
  }
  if (action === 'release_hold') {
    return [
      {
        key: 'hold-released', stage: 5, title: 'The bank releases the account', detail: 'The source-side bank lifts its block. The collected money can be accounted for again and the payout may go ahead.',
        outcome: 'ok', status: 'processing', info: [{ id: MAP[sourceOf(tx.direction)].api, rev: true }], funds: [], nodes: [MAP[sourceOf(tx.direction)].bank, 'core'], effects: [], dt: 86_400,
      },
      ...payoutEvents(tx, w, { retry: true }),
    ];
  }

  if (action === 'retry_payout') return payoutEvents(tx, w, { retry: true });

  if (action === 'rebalance_retry') {
    // Payment runs from the side that owes to the side that is owed.
    const payer: Side = netObligation(w) >= 0 ? 'evc' : 'zaad';
    const net = Math.abs(netObligation(w));
    const steps: SimEvent[] = [
      {
        key: 'settled', title: 'Partners settle the net obligation',
        detail: net ? `${formatUsd(net)} is due from the ${SIDE_NAME[payer]} side. Partner institutions move it between themselves.` : 'Nothing is owed between the two sides right now.',
        outcome: 'ok', status: 'pending', info: [{ id: 'i-ledger-settle' }],
        funds: net ? [{ id: MAP[payer].bankSettle }, { id: MAP[otherSide(payer)].bankSettle, rev: true }] : [],
        nodes: ['settlement', 'salaam', 'zbank'],
        message: { name: 'settlement.confirmed', body: { net_usd: net / 100, paid_by: SIDE_NAME[payer] } },
        effects: [{ type: 'settle' }],
      },
      {
        key: 'rebalanced', title: `${SIDE_NAME[d]} drawer refilled`,
        detail: 'Settled funds are credited to the drawer that ran low, so payouts can continue.',
        outcome: 'ok', status: 'pending', info: [], funds: [{ id: dst.bankPool }], nodes: [dst.bank, 'liquidity'],
        message: { name: 'liquidity.rebalanced', body: { side: SIDE_NAME[d] } },
        effects: [{ type: 'rebalance' }],
      },
    ];
    // Plan the retry against the balances that will exist once both steps are applied.
    const paid = Math.max(0, Math.min(net, spendable(w, payer)));
    const after: World = {
      ...w,
      pools: {
        evc: w.pools.evc + w.settlement.evc + (payer === 'evc' ? -paid : paid),
        zaad: w.pools.zaad + w.settlement.zaad + (payer === 'zaad' ? -paid : paid),
      },
    };
    return [...steps, ...payoutEvents(tx, after, { retry: true })];
  }

  const query = (paid: boolean): SimEvent => ({
    key: 'status-query', title: 'Destination asked for the real status',
    detail: `OneTap sends a status query with the same reference. The answer: ${paid ? 'the payout was made.' : 'the payout was never made.'}`,
    outcome: 'ok', status: 'pending', info: [{ id: dst.api }, { id: dst.api, rev: true }], funds: [], nodes: ['core', dst.bank],
    message: { name: 'payout.status', body: { reference: tx.id, outcome: paid ? 'paid' : 'not_paid' } },
    effects: [],
  });
  if (action === 'status_unpaid') return [query(false), payoutRejected(tx)];
  return [
    query(true),
    {
      key: 'payout-confirmed', stage: 7, title: 'Destination payout confirmed',
      detail: `The recipient had already received ${formatUsd(tx.payoutUsd)}. Only the confirmation was lost.`,
      outcome: 'ok', status: 'processing', payout: 'confirmed',
      info: [{ id: dst.api, rev: true }], funds: [{ id: dst.bankPool, rev: true }, { id: dst.walletBank, rev: true }],
      nodes: ['liquidity', dst.bank, dst.wallet],
      message: { name: 'payout.confirmed', body: { reference: tx.id, amount_usd: tx.payoutUsd / 100, outcome: 'paid' } },
      effects: [{ type: 'payout', side: d, amount: tx.payoutUsd }],
    },
    ...closingEvents(tx),
  ];
}
