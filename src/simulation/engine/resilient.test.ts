import { describe, expect, it } from 'vitest';
import { adaptEvent, type ArchId, assess, SCENES, WORKAROUND } from '@/data/architectures';
import { FAILURES, impactOf } from '@/data/failures';
import { DEFAULTS } from '@/features/business-model/model';
import { labEvent, type LabRun, labWorld, planLab } from '@/store/lab';
import { auditTrail, legsOf } from '../transaction-state/legs';
import { isTerminal } from '../transaction-state/machine';
import { planRecovery, recoveryActions } from './plan';
import { DEFAULT_POLICY, planResilient } from './resilient';
import type { Direction, FaultId, NodeId, Policy, Transaction, World } from './types';
import { applyEvent, partnerCapital } from './world';

const T = 1_700_000_000_000;
const ARCHS: ArchId[] = ['single', 'multi', 'bank', 'institution', 'network', 'hybrid'];
const DIRECTIONS: Direction[] = ['EVC_TO_ZAAD', 'ZAAD_TO_EVC'];
const ALL = FAILURES.map((f) => f.id);

function play(faults: FaultId[], o: { arch?: ArchId; direction?: Direction; policy?: Partial<Policy> } = {}) {
  const arch = o.arch ?? 'single';
  const { plan, world, faults: on } = planLab({ faults, arch, direction: o.direction ?? 'EVC_TO_ZAAD', amount: 100_00, policy: { ...DEFAULT_POLICY, ...o.policy } }, T);
  const capital = partnerCapital(world);
  const end = plan.events.reduce((w, e) => applyEvent(w, plan.tx.id, e, T), world);
  return { plan, end, tx: end.transactions[0], capital, on, arch, legs: legsOf(end.transactions[0].events) };
}
function sound(w: World, capital: number) {
  expect(partnerCapital(w)).toBe(capital);
  for (const r of [w.pools, w.pending, w.customerHeld, w.owes, w.settlement]) expect(Math.min(r.evc, r.zaad)).toBeGreaterThanOrEqual(0);
}
function walk(w: World, capital: number, depth = 0) {
  sound(w, capital);
  const tx = w.transactions[0];
  const actions = recoveryActions(tx);
  if (!actions.length) {
    expect(isTerminal(tx.status)).toBe(true);
    expect([w.pending.evc, w.pending.zaad, w.customerHeld.evc, w.customerHeld.zaad]).toEqual([0, 0, 0, 0]);
    return;
  }
  expect(depth).toBeLessThan(6);
  for (const a of actions) {
    // A refill cannot help when no debt is owed to the empty side, so stop that branch once it repeats.
    if (a === 'rebalance_retry' && depth > 1) continue;
    walk(planRecovery(tx, a, w).reduce((acc, e) => applyEvent(acc, tx.id, e, T), w), capital, depth + 1);
  }
}

describe('every failure', () => {
  it('covers the 35 failures in the brief', () => expect(new Set(ALL).size).toBe(35));

  it.each(ALL)('%s is visible, sound and recoverable in every model and direction', (id) => {
    for (const arch of ARCHS) for (const direction of DIRECTIONS) for (const policy of [{}, { onExhaust: 'hold' as const, statusCheck: false, maxRetries: 0 }, { preflight: true }]) {
      const r = play([id], { arch, direction, policy });
      walk(r.end, r.capital);
      if (id === 'evc_down' || id === 'zaad_down') continue;
      const seen = r.on.map((f) => r.plan.results[f]);
      expect(seen.some((x) => x && x !== 'not_reached'), `${id} ${arch} ${direction} ${JSON.stringify(policy)}`).toBe(true);
    }
  });
  it('a wallet outage always stops the transfer, whichever side it is on', () => {
    for (const id of ['evc_down', 'zaad_down'] as const) for (const direction of DIRECTIONS) expect(play([id], { direction }).plan.results[id]).toBe('stopped');
  });
});

describe('several failures at once', () => {
  it('800 random combinations stay sound and report a result for each failure', () => {
    let x = 11;
    const next = (n: number) => { x = (x * 1103515245 + 12345) % 2147483648; return x % n; };
    for (let i = 0; i < 800; i++) {
      const faults = [...new Set(Array.from({ length: 1 + next(5) }, () => ALL[next(ALL.length)]))];
      const r = play(faults, { arch: ARCHS[next(6)], direction: DIRECTIONS[next(2)], policy: { maxRetries: next(6), preflight: !next(2), statusCheck: !next(2), onExhaust: next(2) ? 'refund' : 'hold' } });
      sound(r.end, r.capital);
      r.on.forEach((f) => expect(r.plan.results[f]).toBeTruthy());
    }
  });
});

describe('recovery rules', () => {
  it('stops at the retry limit and never retries without one', () => {
    for (const maxRetries of [0, 1, 4]) {
      const r = play(['payout_fails'], { policy: { maxRetries } });
      expect(r.plan.events.filter((e) => e.key.startsWith('payout-attempt'))).toHaveLength(maxRetries + 1);
      expect(r.tx.status).toBe('refunded');
    }
  });
  it('uses one payout reference for every attempt, and pays once', () => {
    const { plan } = planOnly(['payout_fails'], 2);
    const refs = plan.events.filter((e) => e.message?.name === 'payout.requested').map((e) => e.message!.body.payout_reference);
    expect(new Set(refs).size).toBe(1);
    expect(plan.events.flatMap((e) => e.effects).filter((e) => e.type === 'payout')).toHaveLength(1);
  });
  it('succeeds only if the limit allows enough attempts', () => {
    expect(planOnly(['payout_fails'], 2, 2).plan.events.at(-1)!.status).toBe('completed');
    expect(planOnly(['payout_fails'], 2, 1).plan.events.at(-1)!.status).toBe('refunded');
  });
  it('a lost confirmation never leads to a second payout or a refund', () => {
    const r = play(['confirm_lost']);
    expect(r.legs).toMatchObject({ payout: 'paid', reversal: 'not_needed', reconciliation: 'matched' });
    expect(r.end.revenue).toBe(20);
  });
  it('a failed reversal leaves collection, payout and reversal in three different states', () => {
    const r = play(['reversal_fails']);
    expect(r.legs).toMatchObject({ collection: 'collected', payout: 'failed', reversal: 'failed', reconciliation: 'mismatch' });
    expect(r.tx.status).toBe('investigation');
    expect(r.end.customerHeld.evc).toBe(100_00);
  });
  it('looking ahead stops before collection', () => {
    for (const f of ['dest_empty', 'bank_api_down', 'zaad_down'] as const) {
      const r = play([f], { policy: { preflight: true } });
      expect(r.legs.collection).toBe('not_started');
      expect(r.tx.status).toBe('failed');
    }
  });
  it('several banks survive a bank outage, one bank does not', () => {
    expect(play(['bank_api_down'], { arch: 'multi' }).tx.status).toBe('completed');
    expect(play(['bank_api_down'], { arch: 'single' }).tx.status).toBe('refunded');
  });
  it('no design routes around a wallet, a regulator or an unpaid debt', () => {
    for (const a of ARCHS) for (const f of ['evc_down', 'zaad_down', 'cross_border', 'licence_rejected', 'obligation_exceeds'] as const) expect(WORKAROUND[a][f]).toBeUndefined();
  });
  it('a debt larger than the balance is part paid', () => {
    const r = play(['obligation_exceeds']);
    expect(r.legs.settlement).toBe('shortfall');
    expect(r.end.owes.evc).toBe(15_100_00 - 5_100_00);
  });
  it('the audit trail numbers every event and time only moves forward', () => {
    const t = auditTrail(play(['timeout', 'duplicate']).tx);
    expect(t.map((x) => x.n)).toEqual(t.map((_, i) => i + 1));
    expect(t.every((x, i) => !i || x.t >= t[i - 1].t)).toBe(true);
    expect(t.flatMap((x) => x.changes).some((c) => c.leg === 'payout' && c.to === 'unknown')).toBe(true);
  });
});
function planOnly(faults: FaultId[], failAttempts: number, maxRetries = 3) {
  const plan = planResilient({ direction: 'EVC_TO_ZAAD', amount: 100_00, fee: 20, scenario: 'success', idempotencyKey: 'k' }, labWorld([], 'EVC_TO_ZAAD', 100_00), T, { faults, policy: { ...DEFAULT_POLICY, maxRetries }, failAttempts });
  return { plan };
}

describe('scenes', () => {
  it.each(Object.values(SCENES).map((s) => [s.id, s] as const))('%s is drawable', (_, s) => {
    const ids = s.nodes.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(s.connections.map((c) => c.id)).size).toBe(s.connections.length);
    for (const n of s.nodes) { expect(Math.abs(n.position[0])).toBeLessThanOrEqual(13.2); expect(Math.abs(n.position[2] - 0.6)).toBeLessThanOrEqual(11.2); }
    // Two components never share the same ground.
    s.nodes.forEach((a, i) => s.nodes.slice(i + 1).forEach((b) => {
      const d = Math.hypot(a.position[0] - b.position[0], a.position[2] - b.position[2]);
      if (Math.abs(a.position[1] - b.position[1]) < 0.5) expect(d, `${a.id}/${b.id}`).toBeGreaterThan((a.radius + b.radius) * 0.85);
    }));
    for (const c of s.connections) {
      if (c.kind === 'funds') expect(c.route).toBeTruthy();
      c.route?.slice(1).forEach((p, i) => { if (c.route!.length > 2) expect(Math.hypot(p[0] - c.route![i][0], p[1] - c.route![i][1]), c.id).toBeGreaterThanOrEqual(i === 0 || i === c.route!.length - 2 ? 0.7 : 1.4); });
    }
  });
  it('no funds line enters the OneTap information layer', () => {
    for (const s of Object.values(SCENES)) for (const c of s.connections) if (c.kind === 'funds') for (const id of [c.from, c.to]) expect(s.nodes.find((n) => n.id === id)!.layer).not.toBe('information');
  });
  it('every step of a transfer still has a path in every model', () => {
    for (const arch of ARCHS) for (const direction of DIRECTIONS) {
      const { plan, on } = play(arch === 'multi' || arch === 'hybrid' ? ['bank_api_down'] : [], { arch, direction });
      plan.events.forEach((e, index) => {
        const run: LabRun = { tx: {} as Transaction, events: plan.events, index, done: false, results: {}, faults: on, arch, swap: {} };
        run.tx = plan.tx;
        const a = labEvent(run);
        if (e.funds.length) expect(a.funds.length, `${arch} ${e.key} funds`).toBeGreaterThan(0);
        if (e.info.length) expect(a.info.length, `${arch} ${e.key} info`).toBeGreaterThan(0);
        if (e.nodes.some((n) => n !== 'notify')) expect(a.nodes.length, `${arch} ${e.key} nodes`).toBeGreaterThan(0);
      });
    }
  });
  it('switching parts off gives the right answer', () => {
    const off = (a: ArchId, ...n: NodeId[]) => assess(SCENES[a], new Set(n));
    expect(off('single').works).toBe(true);
    expect(off('single', 'salaam').works).toBe(false);
    expect(off('multi', 'salaam', 'bank2')).toMatchObject({ works: true, swap: { salaam: 'bank3' } });
    expect(off('multi', 'zbank', 'zbank2').works).toBe(false);
    expect(off('bank', 'ownbank').works).toBe(false);
    expect(off('bank', 'zbank').works).toBe(false);
    for (const a of ARCHS) { expect(off(a, 'evc').works).toBe(false); expect(off(a, 'settlement')).toMatchObject({ works: true, settlement: false }); expect(off(a).event.funds.length).toBeGreaterThan(2); }
  });
  it('adapting to the basic scene changes nothing', () => {
    const e = play([]).plan.events[4];
    expect(adaptEvent(e, SCENES.single).funds).toEqual(e.funds.map((h) => ({ id: h.id, rev: !!h.rev })));
  });
});
it('every failure has a financial estimate and at least one response of each kind', () => {
  for (const f of FAILURES) {
    expect(impactOf(f, DEFAULTS, { hours: 8, amount: 100_00, fee: 20 }).headline).not.toMatch(/NaN|undefined/);
    expect(f.engineering.length * f.business.length).toBeGreaterThan(0);
  }
});
