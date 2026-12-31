import { describe, expect, it } from 'vitest';
import { SCENARIOS } from '../scenarios/scenarios';
import { createSeededWorld } from '../scenarios/seed';
import { isTerminal } from '../transaction-state/machine';
import { planTransfer, recoveryActions } from './plan';
import { rebalance, recoverInstant, runInstant, settle } from './run';
import type { Direction, ScenarioId, TransferRequest, World } from './types';
import { applyEvent, createWorld, netObligation, OPENING_BALANCE, partnerCapital, spendable } from './world';

const T = 1_700_000_000_000;
let k = 0;
const req = (o: Partial<TransferRequest> = {}): TransferRequest => ({
  direction: 'EVC_TO_ZAAD', amount: 100_00, fee: 20, scenario: 'success', idempotencyKey: `t-${++k}`, ...o,
});
const run = (w: World, o: Partial<TransferRequest> = {}) => runInstant(w, req(o), T);
const last = (w: World) => w.transactions[0];
const CAPITAL = OPENING_BALANCE * 2;

describe('happy path', () => {
  it.each<Direction>(['EVC_TO_ZAAD', 'ZAAD_TO_EVC'])('%s runs ten stages and leaves an obligation', (direction) => {
    const w = run(createWorld(), { direction });
    const [src, dst] = direction === 'EVC_TO_ZAAD' ? (['evc', 'zaad'] as const) : (['zaad', 'evc'] as const);
    expect(last(w).events.map((e) => e.stage)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(last(w)).toMatchObject({ status: 'completed', collection: 'collected', payout: 'confirmed', obligationRecorded: true });
    expect(w.pools[src]).toBe(OPENING_BALANCE + 100_00);
    expect(w.pools[dst]).toBe(OPENING_BALANCE - 100_00);
    expect(w.owes[src]).toBe(100_00);
    expect(w.revenue).toBe(20);
  });

  it('is deterministic', () => {
    const r = req();
    expect(planTransfer(r, createWorld(), T)).toEqual(planTransfer(r, createWorld(), T));
  });

  it('keeps the FX margin as revenue and pays out the rest', () => {
    const w = run(createWorld(), { fx: { currency: 'SLSH', rate: 10_000, marginPct: 1.5 } });
    expect(last(w).payoutUsd).toBe(98_50);
    expect(w.revenue).toBe(20 + 1_50);
    expect(partnerCapital(w)).toBe(CAPITAL);
  });
});

describe('failure scenarios', () => {
  const expected: [ScenarioId, string, string, string][] = [
    ['auth_failure', 'failed', 'not_started', 'not_started'],
    ['invalid_transaction', 'failed', 'not_started', 'not_started'],
    ['source_rejected', 'failed', 'rejected', 'not_started'],
    ['insufficient_liquidity', 'pending', 'collected', 'waiting'],
    ['api_timeout', 'pending', 'collected', 'unknown'],
    ['payout_failure', 'reversal_required', 'collected', 'rejected'],
    ['reversal', 'refunded', 'refunded', 'rejected'],
  ];
  it.each(expected)('%s ends %s', (scenario, status, collection, payout) => {
    const w = run(createWorld(), { scenario });
    expect(last(w)).toMatchObject({ status, collection, payout });
    expect(last(w).explanation).toBeTruthy();
    expect(w.revenue).toBe(0);
    expect(partnerCapital(w)).toBe(CAPITAL);
  });

  it('failures before collection move no money', () => {
    for (const scenario of ['auth_failure', 'invalid_transaction', 'source_rejected'] as const) {
      const w = run(createWorld(), { scenario });
      expect(w.pools).toEqual(createWorld().pools);
      expect(last(w).events.every((e) => e.funds.length === 0)).toBe(true);
    }
  });

  it('enforces amount rules without a scenario', () => {
    expect(last(run(createWorld(), { amount: 1_500_00 })).status).toBe('failed');
    expect(last(run(createWorld(), { amount: 50 })).status).toBe('failed');
    expect(last(run(createWorld(), { fee: 200_00 })).status).toBe('failed');
  });

  it('a timeout keeps the payout reserved', () => {
    const w = run(createWorld(), { scenario: 'api_timeout' });
    expect(w.pending.zaad).toBe(100_00);
    expect(w.customerHeld.evc).toBe(100_00);
  });
});

describe('recovery', () => {
  it('every offered action from every scenario and direction reaches a consistent end', () => {
    for (const direction of ['EVC_TO_ZAAD', 'ZAAD_TO_EVC'] as const) {
      for (const { id: scenario } of SCENARIOS.filter((s) => s.id !== 'duplicate')) {
        const start = run(createWorld(), { direction, scenario });
        const walk = (w: World, depth: number) => {
          expect(partnerCapital(w)).toBe(CAPITAL);
          const actions = recoveryActions(last(w));
          if (!actions.length) {
            expect(isTerminal(last(w).status)).toBe(true);
            expect([w.pending.evc, w.pending.zaad, w.customerHeld.evc, w.customerHeld.zaad]).toEqual([0, 0, 0, 0]);
            return;
          }
          expect(depth).toBeLessThan(5);
          actions.forEach((a) => walk(recoverInstant(w, last(w).id, a, T), depth + 1));
        };
        walk(start, 0);
      }
    }
  });

  it('a refund restores the original balances', () => {
    let w = run(createWorld(), { scenario: 'payout_failure' });
    w = recoverInstant(w, last(w).id, 'refund', T);
    expect(w.pools).toEqual(createWorld().pools);
    expect(netObligation(w)).toBe(0);
  });

  it('refuses actions that do not apply', () => {
    const w = run(createWorld());
    expect(() => recoverInstant(w, last(w).id, 'refund', T)).toThrow();
  });
});

describe('idempotency', () => {
  it('repeating a request creates nothing and moves nothing', () => {
    const r = req();
    const once = runInstant(createWorld(), r, T);
    const twice = runInstant(once, r, T);
    expect(twice.transactions).toHaveLength(1);
    expect(twice.pools).toEqual(once.pools);
    expect(twice.revenue).toBe(once.revenue);
    expect(twice.duplicatesBlocked).toBe(1);
  });

  it('refuses a reused key with different details', () => {
    const r = req();
    const w = runInstant(createWorld(), r, T);
    const plan = planTransfer({ ...r, amount: 999 }, w, T);
    expect(plan).toMatchObject({ kind: 'duplicate', conflict: true });
  });
});

describe('liquidity', () => {
  it('drains the destination, holds payouts, then recovers after settlement and rebalancing', () => {
    let w = createWorld();
    for (let i = 0; i < 12; i++) w = run(w, { amount: 1_000_00 });
    expect(w.transactions.filter((t) => t.status === 'pending')).toHaveLength(2);
    expect(spendable(w, 'zaad')).toBe(0);
    expect(partnerCapital(w)).toBe(CAPITAL);
    w = rebalance(settle(w, T), T);
    expect(netObligation(w)).toBe(0);
    expect(spendable(w, 'zaad')).toBe(OPENING_BALANCE);
    w = recoverInstant(w, last(w).id, 'rebalance_retry', T);
    expect(last(w).status).toBe('completed');
  });

  it('opposite flows net off', () => {
    let w = run(createWorld());
    w = run(w, { direction: 'ZAAD_TO_EVC' });
    expect(netObligation(w)).toBe(0);
    expect(w.pools).toEqual(createWorld().pools);
  });

  it('never goes negative under a long mixed load', () => {
    let w = createWorld();
    let x = 7;
    const all = SCENARIOS.map((s) => s.id).filter((s) => s !== 'duplicate');
    for (let i = 0; i < 400; i++) {
      x = (x * 1103515245 + 12345) % 2147483648;
      w = run(w, { amount: 100 + (x % 100_000), direction: x % 3 ? 'EVC_TO_ZAAD' : 'ZAAD_TO_EVC', scenario: all[x % all.length] });
      if (i % 25 === 0) w = settle(w, T);
      if (i % 40 === 0) w = rebalance(w, T);
      const open = w.transactions.find((t) => recoveryActions(t).length);
      if (open && i % 2) w = recoverInstant(w, open.id, recoveryActions(open)[x % 2], T);
      expect(partnerCapital(w)).toBe(CAPITAL);
      for (const r of [w.pools, w.pending, w.customerHeld, w.owes, w.settlement]) {
        expect(Math.min(r.evc, r.zaad)).toBeGreaterThanOrEqual(0);
      }
      expect(Math.min(spendable(w, 'evc'), spendable(w, 'zaad'))).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('state machine and seed', () => {
  it('rejects illegal transitions', () => {
    const w = run(createWorld());
    expect(() => applyEvent(w, last(w).id, last(w).events[0], T)).toThrow(/Illegal/);
  });
  it('seeded history agrees with its balances', () => {
    const w = createSeededWorld(T);
    expect(w.transactions).toHaveLength(16);
    expect(partnerCapital(w)).toBe(CAPITAL);
  });
});
