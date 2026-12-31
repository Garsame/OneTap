import type { TxStatus } from '../engine/types';

/** Every status change a transaction may make. Anything else is a bug, so it throws. */
export const TRANSITIONS: Record<TxStatus, readonly TxStatus[]> = {
  processing: ['processing', 'completed', 'pending', 'failed', 'reversal_required', 'held', 'investigation'],
  pending: ['pending', 'processing', 'reversal_required', 'investigation'],
  reversal_required: ['reversal_required', 'pending', 'processing', 'refunded', 'investigation'],
  held: ['held', 'processing', 'reversal_required', 'failed'],
  investigation: ['investigation', 'pending', 'processing', 'reversal_required', 'refunded'],
  // A finished transfer can still gain records, such as settlement and reconciliation. Its outcome never changes.
  completed: ['completed'],
  failed: ['failed'],
  refunded: ['refunded'],
};

export const isTerminal = (s: TxStatus) => TRANSITIONS[s].every((n) => n === s);

export function assertTransition(from: TxStatus, to: TxStatus) {
  if (!TRANSITIONS[from].includes(to)) {
    throw new Error(`Illegal transaction transition: ${from} -> ${to}`);
  }
}

export const STATUS_LABEL: Record<TxStatus, string> = {
  processing: 'Processing',
  completed: 'Completed',
  pending: 'Pending',
  failed: 'Failed',
  reversal_required: 'Reversal or refund required',
  held: 'Held',
  investigation: 'Needs investigation',
  refunded: 'Refunded',
};

export const STAGES = [
  'Request received',
  'Caller verified',
  'Rules checked',
  'Collection requested',
  'Collection verified',
  'Payout requested',
  'Payout confirmed',
  'Ledger updated',
  'Obligation recorded',
  'Completed',
] as const;
