import { assertTransition } from '../transaction-state/machine';
import type { Effect, Side, SimEvent, Transaction, World } from './types';

/** Illustrative opening balance per drawer: $10,000. */
export const OPENING_BALANCE = 10_000_00;
export const LOW_DRAWER = 2_500_00;
const HISTORY_LIMIT = 240;
const TX_LIMIT = 400;

export const otherSide = (s: Side): Side => (s === 'evc' ? 'zaad' : 'evc');

export function createWorld(): World {
  return {
    seq: 1000,
    transactions: [],
    pools: { evc: OPENING_BALANCE, zaad: OPENING_BALANCE },
    pending: { evc: 0, zaad: 0 },
    customerHeld: { evc: 0, zaad: 0 },
    owes: { evc: 0, zaad: 0 },
    settlement: { evc: 0, zaad: 0 },
    revenue: 0,
    duplicatesBlocked: 0,
    idempotency: {},
    history: [{ n: 0, label: 'Opening balances', evc: OPENING_BALANCE, zaad: OPENING_BALANCE }],
    operations: [],
  };
}

/** What a side can actually pay out: customer money awaiting an outcome is never lent on. */
export const spendable = (w: World, side: Side) => w.pools[side] - w.customerHeld[side];

/** Positive: EVC Plus side owes the ZAAD side. Negative: the reverse. */
export const netObligation = (w: World) => w.owes.evc - w.owes.zaad;

/** Partner capital in the model. Constant for the life of a world; checked by tests. */
export const partnerCapital = (w: World) =>
  w.pools.evc + w.pools.zaad + w.pending.evc + w.pending.zaad + w.settlement.evc + w.settlement.zaad -
  w.customerHeld.evc - w.customerHeld.zaad;

const bump = (r: Record<Side, number>, side: Side, by: number) => ({ ...r, [side]: r[side] + by });

export function applyEffect(w: World, e: Effect): World {
  switch (e.type) {
    case 'collect':
      return { ...w, pools: bump(w.pools, e.side, e.amount), customerHeld: bump(w.customerHeld, e.side, e.amount) };
    case 'reserve':
      return { ...w, pools: bump(w.pools, e.side, -e.amount), pending: bump(w.pending, e.side, e.amount) };
    case 'release':
      return { ...w, pools: bump(w.pools, e.side, e.amount), pending: bump(w.pending, e.side, -e.amount) };
    case 'payout':
      return {
        ...w,
        pending: bump(w.pending, e.side, -e.amount),
        customerHeld: bump(w.customerHeld, otherSide(e.side), -e.amount),
      };
    case 'refund':
      return { ...w, pools: bump(w.pools, e.side, -e.amount), customerHeld: bump(w.customerHeld, e.side, -e.amount) };
    case 'obligation':
      return { ...w, owes: bump(w.owes, e.owedBy, e.amount) };
    case 'revenue':
      return { ...w, revenue: w.revenue + e.amount };
    case 'settle': {
      const net = netObligation(w);
      if (net === 0) return { ...w, owes: { evc: 0, zaad: 0 } };
      const payer: Side = net > 0 ? 'evc' : 'zaad';
      const paid = Math.max(0, Math.min(Math.abs(net), spendable(w, payer)));
      const left = Math.abs(net) - paid;
      return {
        ...w,
        pools: bump(w.pools, payer, -paid),
        settlement: bump(w.settlement, otherSide(payer), paid),
        owes: { evc: payer === 'evc' ? left : 0, zaad: payer === 'zaad' ? left : 0 },
      };
    }
    case 'rebalance':
      return {
        ...w,
        pools: { evc: w.pools.evc + w.settlement.evc, zaad: w.pools.zaad + w.settlement.zaad },
        settlement: { evc: 0, zaad: 0 },
      };
  }
}

export function recordHistory(w: World, label: string): World {
  const last = w.history[w.history.length - 1];
  if (last && last.evc === w.pools.evc && last.zaad === w.pools.zaad) return w;
  const point = { n: (last?.n ?? -1) + 1, label, evc: w.pools.evc, zaad: w.pools.zaad };
  return { ...w, history: [...w.history, point].slice(-HISTORY_LIMIT) };
}

export function addTransaction(w: World, tx: Transaction): World {
  return {
    ...w,
    seq: w.seq + 1,
    transactions: [tx, ...w.transactions].slice(0, TX_LIMIT),
    idempotency: { ...w.idempotency, [tx.idempotencyKey]: { txId: tx.id, fingerprint: tx.fingerprint } },
  };
}

/** Apply one event to the world. `txId` is null for a blocked duplicate: no transaction exists for it. */
export function applyEvent(w: World, txId: string | null, event: SimEvent, at: number): World {
  let next = event.effects.reduce(applyEffect, w);
  if (event.outcome === 'duplicate') next = { ...next, duplicatesBlocked: next.duplicatesBlocked + 1 };
  if (!txId) return next;
  return {
    ...next,
    transactions: next.transactions.map((tx) => {
      if (tx.id !== txId) return tx;
      assertTransition(tx.status, event.status);
      return {
        ...tx,
        status: event.status,
        collection: event.collection ?? tx.collection,
        payout: event.payout ?? tx.payout,
        obligationRecorded: event.obligationRecorded ?? tx.obligationRecorded,
        stage: event.outcome === 'ok' && event.stage ? Math.max(tx.stage, event.stage) : tx.stage,
        explanation: event.explanation,
        updatedAt: at,
        events: [...tx.events, event],
      };
    }),
  };
}
