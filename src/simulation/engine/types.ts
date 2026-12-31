/**
 * All money is held as integer US cents. Nothing here talks to a network:
 * the engine is a pure, deterministic model of a proposed transfer flow.
 */
export type Side = 'evc' | 'zaad';
export type Direction = 'EVC_TO_ZAAD' | 'ZAAD_TO_EVC';

export type TxStatus =
  | 'processing'
  | 'completed'
  | 'pending'
  | 'failed'
  | 'reversal_required'
  | 'held'
  | 'investigation'
  | 'refunded';

/** The seven parts of a transfer that succeed or fail on their own. Two providers never commit together. */
export interface Legs {
  collection: 'not_started' | 'requested' | 'collected' | 'rejected' | 'refused';
  payout: 'not_started' | 'requested' | 'retrying' | 'waiting' | 'unknown' | 'paid' | 'failed' | 'cancelled';
  ledger: 'empty' | 'open' | 'posted' | 'closed' | 'flagged';
  confirmation: 'none' | 'awaiting' | 'timed_out' | 'received';
  settlement: 'none' | 'recorded' | 'delayed' | 'shortfall' | 'settled';
  reconciliation: 'not_due' | 'pending' | 'matched' | 'mismatch';
  reversal: 'not_needed' | 'required' | 'requested' | 'failed' | 'completed';
}

/** Rules the simulated engine follows when a partner does not answer or refuses. */
export interface Policy {
  /** Extra attempts after the first. */
  maxRetries: number;
  timeoutS: number;
  /** First wait between attempts. It doubles each time. */
  backoffS: number;
  /** Ask the destination what happened after a timeout, instead of leaving it to a person. */
  statusCheck: boolean;
  /** Check that the destination can pay before collecting from the sender. */
  preflight: boolean;
  onExhaust: 'refund' | 'hold';
}

export type FaultId =
  | 'bank_rejects' | 'bank_api_down' | 'bank_delay' | 'bank_block' | 'settlement_delay' | 'bank_unavailable'
  | 'evc_down' | 'zaad_down' | 'source_rejects' | 'dest_rejects' | 'wallet_insufficient' | 'wallet_api_change'
  | 'dest_empty' | 'source_empty' | 'one_way' | 'no_rebalance' | 'obligation_exceeds'
  | 'duplicate' | 'timeout' | 'pending_long' | 'payout_fails' | 'confirm_lost' | 'reversal_fails' | 'fraud'
  | 'fee_high' | 'partner_charges' | 'low_demand' | 'opex_up' | 'liquidity_cost' | 'partner_terminates'
  | 'licence_rejected' | 'different_structure' | 'cross_border' | 'aml' | 'partnership_unauthorised';

export type CollectionState =
  | 'not_started'
  | 'requested'
  | 'collected'
  | 'rejected'
  | 'refund_requested'
  | 'refunded';
export type PayoutState = 'not_started' | 'requested' | 'confirmed' | 'rejected' | 'unknown' | 'waiting';

export type ScenarioId =
  | 'success'
  | 'auth_failure'
  | 'invalid_transaction'
  | 'source_rejected'
  | 'insufficient_liquidity'
  | 'api_timeout'
  | 'duplicate'
  | 'payout_failure'
  | 'reversal'
  | 'retry_success'
  | 'retry_exhausted'
  | 'lost_confirmation'
  | 'long_pending'
  | 'reversal_failed'
  | 'account_blocked';

export type RecoveryAction =
  | 'rebalance_retry'
  | 'retry_payout'
  | 'refund'
  | 'status_paid'
  | 'status_unpaid'
  | 'retry_reversal'
  | 'manual_refund'
  | 'release_hold'
  | 'clear_fraud'
  | 'decline_fraud';

export interface FxTerms {
  currency: string;
  /** Units of the payout currency per 1 USD. Entered by the user, never a market rate. */
  rate: number;
  marginPct: number;
}

export interface TransferRequest {
  direction: Direction;
  amount: number;
  fee: number;
  fx?: FxTerms;
  scenario: ScenarioId;
  idempotencyKey: string;
  policy?: Policy;
}

/** Components that only appear when another operating model is shown. */
export type LabNodeId =
  | 'regso' | 'regsl'
  | 'bank2' | 'bank3' | 'zbank2'
  | 'ownbank' | 'd-accounts' | 'd-core' | 'd-treasury' | 'd-compliance' | 'd-risk' | 'd-recon'
  | 'institution' | 'safeguard' | 'i-compliance'
  | 'recon' | 'part1' | 'part2'
  | 'edahab' | 'mycash' | 'ebesa'
  | 'newwallet' | 'newbank' | 'newreg';

export type NodeId =
  | LabNodeId
  | 'evc'
  | 'zaad'
  | 'core'
  | 'salaam'
  | 'zbank'
  | 'gateway'
  | 'auth'
  | 'validator'
  | 'routing'
  | 'ledger'
  | 'notify'
  | 'liquidity'
  | 'settlement'
  | 'sips'
  | 'slnps';

export type ConnectionId =
  | `x-${string}`
  | 'i-evc-gw'
  | 'i-zaad-gw'
  | 'i-gw-auth'
  | 'i-gw-core'
  | 'i-core-val'
  | 'i-core-route'
  | 'i-core-ledger'
  | 'i-core-notify'
  | 'i-core-salaam'
  | 'i-core-zbank'
  | 'i-ledger-settle'
  | 'f-evc-salaam'
  | 'f-zaad-zbank'
  | 'f-salaam-liq'
  | 'f-zbank-liq'
  | 'f-salaam-settle'
  | 'f-zbank-settle'
  | 'f-salaam-sips'
  | 'f-zbank-slnps'
  | 'f-sips-slnps';

/** A connection used by an event; `rev` means traffic runs to -> from. */
export interface Hop {
  id: ConnectionId;
  rev?: boolean;
}

export type Effect =
  | { type: 'collect'; side: Side; amount: number }
  | { type: 'reserve'; side: Side; amount: number }
  | { type: 'release'; side: Side; amount: number }
  | { type: 'payout'; side: Side; amount: number }
  | { type: 'refund'; side: Side; amount: number }
  | { type: 'obligation'; owedBy: Side; amount: number }
  | { type: 'revenue'; amount: number }
  | { type: 'settle' }
  | { type: 'rebalance' };

export type Outcome = 'ok' | 'error' | 'wait' | 'duplicate';

export interface SimEvent {
  key: string;
  /** 1 to 10 for the main journey; undefined for recovery steps. */
  stage?: number;
  title: string;
  detail: string;
  outcome: Outcome;
  status: TxStatus;
  collection?: CollectionState;
  payout?: PayoutState;
  obligationRecorded?: boolean;
  /** Set when this event ends the run with something the reader should understand. */
  explanation?: string;
  info: Hop[];
  funds: Hop[];
  nodes: NodeId[];
  message?: { name: string; body: Record<string, string | number | boolean | null> };
  effects: Effect[];
  /** State changes for the seven legs. Events of the basic journey get theirs from `legs.ts`. */
  legs?: Partial<Legs>;
  /** Simulated seconds since the previous event. */
  dt?: number;
  attempt?: number;
}

export interface Transaction {
  id: string;
  idempotencyKey: string;
  fingerprint: string;
  direction: Direction;
  amount: number;
  fee: number;
  fx?: FxTerms;
  /** USD value the destination side pays out (amount less any FX margin). */
  payoutUsd: number;
  scenario: ScenarioId;
  policy?: Policy;
  status: TxStatus;
  collection: CollectionState;
  payout: PayoutState;
  obligationRecorded: boolean;
  /** Last journey stage reached successfully. */
  stage: number;
  explanation?: string;
  waitingFor?: 'liquidity' | 'status';
  createdAt: number;
  updatedAt: number;
  events: SimEvent[];
}

export interface LiquidityPoint {
  n: number;
  label: string;
  evc: number;
  zaad: number;
}

export interface OperationEntry {
  id: number;
  at: number;
  type: 'settlement' | 'rebalance';
  text: string;
  amount: number;
}

export interface World {
  seq: number;
  transactions: Transaction[];
  /** Illustrative balances available in each side's drawer. */
  pools: Record<Side, number>;
  /** Reserved on a side for payouts not yet confirmed. */
  pending: Record<Side, number>;
  /** Customer money collected on a side and not yet paid out or refunded. */
  customerHeld: Record<Side, number>;
  /** Gross amount each side's partners owe the other side. */
  owes: Record<Side, number>;
  /** Settled between partners, waiting to be credited to a side's drawer. */
  settlement: Record<Side, number>;
  revenue: number;
  duplicatesBlocked: number;
  idempotency: Record<string, { txId: string; fingerprint: string }>;
  history: LiquidityPoint[];
  operations: OperationEntry[];
}
