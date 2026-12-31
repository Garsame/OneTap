import type { ScenarioId } from '../engine/types';

export interface Scenario {
  id: ScenarioId;
  name: string;
  summary: string;
  stopsAt: string;
}

export const SCENARIOS: Scenario[] = [
  { id: 'success', name: 'Successful transfer', summary: 'Every step succeeds and an obligation is left for settlement.', stopsAt: 'Runs to stage 10' },
  { id: 'auth_failure', name: 'Authentication failure', summary: 'The calling system cannot prove who it is.', stopsAt: 'Fails at stage 2' },
  { id: 'invalid_transaction', name: 'Invalid transaction', summary: 'The recipient number is missing from the request.', stopsAt: 'Fails at stage 3' },
  { id: 'source_rejected', name: 'Source payment rejected', summary: 'The sender declines or has too little balance.', stopsAt: 'Fails at stage 5' },
  { id: 'insufficient_liquidity', name: 'Insufficient destination liquidity', summary: 'The destination drawer is empty after collection.', stopsAt: 'Pending at stage 6' },
  { id: 'api_timeout', name: 'API timeout', summary: 'The payout was sent but no answer came back.', stopsAt: 'Pending at stage 7' },
  { id: 'duplicate', name: 'Duplicate request', summary: 'The latest request is sent again with the same key.', stopsAt: 'Blocked at stage 3' },
  { id: 'payout_failure', name: 'Destination payout failure', summary: 'The destination refuses. You choose to retry or refund.', stopsAt: 'Stops at stage 7' },
  { id: 'reversal', name: 'Reversal or refund required', summary: 'The payout fails and the refund path runs to the end.', stopsAt: 'Ends refunded' },
  { id: 'retry_success', name: 'Payout recovers after safe retries', summary: 'The first two attempts are refused. The same payout reference is used each time.', stopsAt: 'Runs to stage 10 if the retry limit allows it' },
  { id: 'retry_exhausted', name: 'Retry limit reached, then reversal', summary: 'Every payout attempt is refused, so the engine stops and refunds.', stopsAt: 'Ends refunded' },
  { id: 'lost_confirmation', name: 'Paid, but the confirmation is lost', summary: 'The recipient has the money and OneTap does not know it. A status query finds out.', stopsAt: 'Runs to stage 10' },
  { id: 'long_pending', name: 'Pending for too long', summary: 'The destination never answers, even when asked for the status.', stopsAt: 'Needs investigation at stage 7' },
  { id: 'reversal_failed', name: 'Reversal fails', summary: 'The payout fails and so does the refund. The sender is out of pocket until a person acts.', stopsAt: 'Needs investigation' },
  { id: 'account_blocked', name: 'Bank blocks the collecting account', summary: 'The sender has paid and the bank then freezes the account.', stopsAt: 'Held at stage 5' },
];
/** Scenarios where retry and timeout rules make a difference. */
export const USES_POLICY: ReadonlySet<ScenarioId> = new Set(['retry_success', 'retry_exhausted', 'lost_confirmation', 'long_pending', 'reversal_failed']);
export const scenarioById = (id: ScenarioId) => SCENARIOS.find((s) => s.id === id)!;
