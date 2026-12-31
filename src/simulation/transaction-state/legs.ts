import type { Legs, SimEvent, Transaction } from '../engine/types';

export const NO_LEGS: Legs = {
  collection: 'not_started', payout: 'not_started', ledger: 'empty', confirmation: 'none',
  settlement: 'none', reconciliation: 'not_due', reversal: 'not_needed',
};

/** What each event of the basic journey changes. Resilient plans add their own on the event. */
const BY_KEY: Record<string, Partial<Legs>> = {
  received: { ledger: 'open' },
  'auth-failed': { ledger: 'closed' },
  invalid: { ledger: 'closed' },
  'collect-requested': { collection: 'requested', confirmation: 'awaiting' },
  'collect-rejected': { collection: 'rejected', confirmation: 'received', ledger: 'closed' },
  collected: { collection: 'collected', confirmation: 'received' },
  'payout-short': { payout: 'waiting', reversal: 'not_needed' },
  'payout-requested': { payout: 'requested', confirmation: 'awaiting', reversal: 'not_needed' },
  'payout-timeout': { payout: 'unknown', confirmation: 'timed_out' },
  'payout-confirmed': { payout: 'paid', confirmation: 'received' },
  'payout-rejected': { payout: 'failed', confirmation: 'received', reversal: 'required' },
  ledger: { ledger: 'posted' },
  obligation: { settlement: 'recorded', reconciliation: 'pending' },
  'refund-requested': { reversal: 'requested' },
  'refund-confirmed': { reversal: 'completed', ledger: 'posted', settlement: 'none', reconciliation: 'pending' },
  'manual-refund': { reversal: 'completed', ledger: 'posted', settlement: 'none', reconciliation: 'pending' },
};
/** Simulated seconds before events that are not almost instant. */
const DELAY: Record<string, number> = { collected: 8, 'payout-confirmed': 2, 'payout-timeout': 30, 'refund-confirmed': 5, 'manual-refund': 7200, settled: 3600, rebalanced: 1800 };

export const legsOfEvent = (e: SimEvent): Partial<Legs> => ({ ...BY_KEY[e.key], ...e.legs });
export const secondsOf = (e: SimEvent) => e.dt ?? DELAY[e.key] ?? 1;

/** The current state of all seven legs, rebuilt from the recorded events. */
export const legsOf = (events: SimEvent[]): Legs => events.reduce((l, e) => ({ ...l, ...legsOfEvent(e) }), NO_LEGS);

export const LEG_NAME: Record<keyof Legs, string> = {
  collection: 'Source collection', payout: 'Destination payout', ledger: 'Ledger record', confirmation: 'Partner confirmation',
  settlement: 'Settlement obligation', reconciliation: 'Reconciliation', reversal: 'Reversal',
};
export const LEG_VALUE: Record<string, string> = {
  not_started: 'Not started', requested: 'Requested', collected: 'Collected', rejected: 'Rejected', refused: 'Not accepted',
  retrying: 'Retrying', waiting: 'Waiting', unknown: 'Unknown', paid: 'Paid', failed: 'Failed', cancelled: 'Cancelled',
  empty: 'Empty', open: 'Open entry', posted: 'Posted', closed: 'Closed, no money', flagged: 'Flagged',
  none: 'None', awaiting: 'Awaiting', timed_out: 'Timed out', received: 'Received',
  recorded: 'Recorded', delayed: 'Delayed', shortfall: 'Part unpaid', settled: 'Settled',
  not_due: 'Not due', pending: 'Pending', matched: 'Matched', mismatch: 'Mismatch',
  not_needed: 'Not needed', required: 'Required', completed: 'Completed',
};
export type LegTone = 'idle' | 'busy' | 'good' | 'wait' | 'bad';
const TONE: Record<string, LegTone> = {
  not_started: 'idle', empty: 'idle', none: 'idle', not_due: 'idle', not_needed: 'idle', closed: 'idle', cancelled: 'idle',
  requested: 'busy', open: 'busy', awaiting: 'busy', recorded: 'busy', pending: 'busy',
  retrying: 'wait', waiting: 'wait', unknown: 'wait', timed_out: 'wait', delayed: 'wait', required: 'wait',
  rejected: 'bad', refused: 'bad', failed: 'bad', flagged: 'bad', shortfall: 'bad', mismatch: 'bad',
};
export const legTone = (value: string): LegTone => TONE[value] ?? 'good';

export interface AuditEntry {
  n: number;
  /** Simulated seconds since the request arrived. */
  t: number;
  event: SimEvent;
  changes: { leg: keyof Legs; from: string; to: string }[];
}
/** One numbered entry per event, with every leg that changed. Nothing is ever edited or removed. */
export function auditTrail(tx: Pick<Transaction, 'events'>): AuditEntry[] {
  let legs = NO_LEGS;
  let t = 0;
  return tx.events.map((event, i) => {
    if (i) t += secondsOf(event);
    const patch = legsOfEvent(event);
    const changes = (Object.keys(patch) as (keyof Legs)[]).filter((k) => patch[k] !== legs[k]).map((leg) => ({ leg, from: legs[leg] as string, to: patch[leg] as string }));
    legs = { ...legs, ...patch };
    return { n: i + 1, t, event, changes };
  });
}

export function formatElapsed(s: number) {
  if (s < 60) return `+${s}s`;
  if (s < 3600) return `+${Math.floor(s / 60)}m ${s % 60}s`;
  if (s < 86_400) return `+${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return `+${Math.floor(s / 86_400)}d ${Math.floor((s % 86_400) / 3600)}h`;
}
