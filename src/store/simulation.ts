import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { planRecovery, planTransfer, recoveryActions } from '@/simulation/engine/plan';
import { rebalance, recoverInstant, runInstant, settle } from '@/simulation/engine/run';
import { DEFAULT_POLICY } from '@/simulation/engine/resilient';
import type { Direction, Policy, RecoveryAction, ScenarioId, SimEvent, TransferRequest, World } from '@/simulation/engine/types';
import { addTransaction, applyEvent, recordHistory } from '@/simulation/engine/world';
import { createSeededWorld } from '@/simulation/scenarios/seed';

export interface ActiveRun {
  /** Null for a blocked duplicate: the engine creates no transaction for it. */
  txId: string | null;
  originalId?: string;
  kind: 'transfer' | 'duplicate' | 'recovery';
  direction: Direction;
  events: SimEvent[];
  index: number;
  done: boolean;
}

export interface Draft {
  direction: Direction;
  /** Kept as text so a half-typed number is never rewritten under the cursor. */
  amount: string;
  fee: string;
  fxOn: boolean;
  fxRate: string;
  fxMargin: string;
  scenario: ScenarioId;
  reuseKey: boolean;
  policy: Policy;
}

export const DEFAULT_DRAFT: Draft = {
  direction: 'EVC_TO_ZAAD', amount: '100', fee: '0.20', fxOn: false, fxRate: '10000', fxMargin: '1', scenario: 'success', reuseKey: false, policy: DEFAULT_POLICY,
};
export const payoutCurrency = (d: Direction) => (d === 'EVC_TO_ZAAD' ? 'SLSH' : 'SOS');

export interface BatchResult { sent: number; completed: number; pending: number; failed: number; retried?: boolean }

interface SimStore {
  world: World;
  active: ActiveRun | null;
  lastRequest: TransferRequest | null;
  draft: Draft;
  speed: number;
  paused: boolean;
  batch: BatchResult | null;
  setDraft: (d: Partial<Draft>) => void;
  setSpeed: (s: number) => void;
  /** Returns an error message, or null when the run started. */
  run: () => string | null;
  resend: () => void;
  recover: (txId: string, action: RecoveryAction) => void;
  togglePause: () => void;
  step: () => void;
  finish: () => void;
  clearActive: () => void;
  runBatch: (direction: Direction, count: number, amount: number) => void;
  settleNow: () => void;
  rebalanceNow: () => void;
  retryPending: () => void;
  reset: () => void;
}

const STEP_MS = 1900;
let timer: ReturnType<typeof setTimeout> | undefined;
const newKey = () => `idem-${Date.now().toString(36)}-${Math.floor(Math.random() * 46656).toString(36).padStart(3, '0')}`;
export const isBusy = (s: { active: ActiveRun | null }) => !!s.active && !s.active.done;

function applyAt(world: World, run: ActiveRun, index: number): World {
  const next = applyEvent(world, run.txId, run.events[index], Date.now());
  const isLast = index === run.events.length - 1;
  return isLast && run.txId ? recordHistory(next, `${run.txId}${run.kind === 'recovery' ? ' recovery' : ''}`) : next;
}

const cents = (s: string) => Math.round(Number(s) * 100);

export function parseDraft(d: Draft): { error: string } | { amount: number; fee: number; fx?: TransferRequest['fx'] } {
  const amount = cents(d.amount);
  const fee = cents(d.fee);
  if (!d.amount.trim() || !Number.isFinite(amount) || amount <= 0) return { error: 'Enter an amount above $0.' };
  if (amount > 100_000_00) return { error: 'Enter an amount up to $100,000. Anything over $1,000 is rejected by the simulated validator.' };
  if (!d.fee.trim() || !Number.isFinite(fee) || fee < 0) return { error: 'Enter a fee of $0 or more.' };
  if (!d.fxOn) return { amount, fee };
  const rate = Number(d.fxRate);
  const marginPct = Number(d.fxMargin);
  if (!Number.isFinite(rate) || rate <= 0) return { error: 'Enter an exchange rate above 0.' };
  if (!d.fxMargin.trim() || !Number.isFinite(marginPct) || marginPct < 0 || marginPct > 20) return { error: 'Enter an FX margin between 0 and 20%.' };
  return { amount, fee, fx: { currency: payoutCurrency(d.direction), rate, marginPct } };
}

export const useSim = create<SimStore>()(
  persist(
    (set, get) => {
      const schedule = () => {
        clearTimeout(timer);
        const s = get();
        if (!isBusy(s) || s.paused) return;
        timer = setTimeout(advance, STEP_MS / s.speed);
      };
      const advance = () => {
        const { active, world } = get();
        if (!active || active.done) return;
        const index = active.index + 1;
        if (index >= active.events.length) {
          set({ active: { ...active, done: true } });
          return;
        }
        set({ world: applyAt(world, active, index), active: { ...active, index, done: index === active.events.length - 1 } });
        schedule();
      };
      const begin = (run: Omit<ActiveRun, 'index' | 'done'>, world: World) => {
        const active: ActiveRun = { ...run, index: 0, done: run.events.length === 1 };
        set({ active, world: applyAt(world, active, 0), paused: false });
        schedule();
      };
      const submit = (request: TransferRequest) => {
        const { world } = get();
        const plan = planTransfer(request, world, Date.now());
        if (plan.kind === 'duplicate') {
          begin({ txId: null, originalId: plan.originalId, kind: 'duplicate', direction: request.direction, events: plan.events }, world);
        } else {
          set({ lastRequest: request });
          begin({ txId: plan.tx.id, kind: 'transfer', direction: request.direction, events: plan.events }, addTransaction(world, plan.tx));
        }
      };

      return {
        world: createSeededWorld(Date.now()),
        active: null,
        lastRequest: null,
        draft: DEFAULT_DRAFT,
        speed: 1,
        paused: false,
        batch: null,
        setDraft: (d) => set({ draft: { ...get().draft, ...d } }),
        setSpeed: (speed) => { set({ speed }); schedule(); },

        run: () => {
          const s = get();
          if (isBusy(s)) return 'A simulation is already running.';
          const parsed = parseDraft(s.draft);
          if ('error' in parsed) return parsed.error;
          const latest = s.world.transactions[0];
          if (s.draft.scenario === 'duplicate' && latest) {
            // Replays the newest transaction exactly, key included.
            submit({ direction: latest.direction, amount: latest.amount, fee: latest.fee, fx: latest.fx, scenario: 'success', idempotencyKey: latest.idempotencyKey });
            return null;
          }
          const idempotencyKey = s.draft.reuseKey && latest ? latest.idempotencyKey : newKey();
          const scenario = s.draft.scenario === 'duplicate' ? 'success' : s.draft.scenario;
          submit({ direction: s.draft.direction, ...parsed, scenario, idempotencyKey, policy: s.draft.policy });
          return null;
        },
        resend: () => { const r = get().lastRequest; if (r && !isBusy(get())) submit(r); },
        recover: (txId, action) => {
          const { world } = get();
          const tx = world.transactions.find((t) => t.id === txId);
          if (!tx || isBusy(get()) || !recoveryActions(tx).includes(action)) return;
          begin({ txId, kind: 'recovery', direction: tx.direction, events: planRecovery(tx, action, world) }, world);
        },
        togglePause: () => { set({ paused: !get().paused }); schedule(); },
        step: () => { set({ paused: true }); clearTimeout(timer); advance(); },
        finish: () => {
          clearTimeout(timer);
          const { active } = get();
          let { world } = get();
          if (!active || active.done) return;
          for (let i = active.index + 1; i < active.events.length; i++) world = applyAt(world, active, i);
          set({ world, active: { ...active, index: active.events.length - 1, done: true }, paused: false });
        },
        clearActive: () => { if (!isBusy(get())) set({ active: null }); },

        runBatch: (direction, count, amount) => {
          if (isBusy(get())) return;
          let { world } = get();
          const before = world.seq;
          for (let i = 0; i < count; i++) {
            world = runInstant(world, { direction, amount, fee: 20, scenario: 'success', idempotencyKey: `${newKey()}-${i}` }, Date.now());
          }
          const added = world.transactions.slice(0, world.seq - before);
          const n = (st: string) => added.filter((t) => t.status === st).length;
          set({ world, batch: { sent: count, completed: n('completed'), pending: n('pending'), failed: n('failed') } });
        },
        settleNow: () => { if (!isBusy(get())) set({ world: settle(get().world, Date.now()), batch: null }); },
        rebalanceNow: () => { if (!isBusy(get())) set({ world: rebalance(get().world, Date.now()), batch: null }); },
        retryPending: () => {
          if (isBusy(get())) return;
          let { world } = get();
          const waiting = world.transactions.filter((t) => t.status === 'pending' && t.payout === 'waiting').reverse();
          for (const t of waiting) world = recoverInstant(world, t.id, 'rebalance_retry', Date.now());
          const now = waiting.map((t) => world.transactions.find((x) => x.id === t.id)!);
          set({
            world,
            batch: { sent: waiting.length, completed: now.filter((t) => t.status === 'completed').length, pending: now.filter((t) => t.status === 'pending').length, failed: 0, retried: true },
          });
        },
        reset: () => {
          clearTimeout(timer);
          set({ world: createSeededWorld(Date.now()), active: null, lastRequest: null, draft: DEFAULT_DRAFT, batch: null, paused: false });
        },
      };
    },
    {
      name: 'onetap-sim',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ world, active, draft, lastRequest }) => ({ world, active, draft, lastRequest }),
      // Drafts saved before retry rules existed get the defaults.
      merge: (saved, current) => { const s = saved as Partial<SimStore> | undefined; return { ...current, ...s, draft: { ...current.draft, ...s?.draft } }; },
      // A run cut off by closing the tab is completed, so no transaction is ever left half-applied.
      onRehydrateStorage: () => (state) => { if (state && isBusy(state)) state.finish(); },
    },
  ),
);

export const currentEvent = (a: ActiveRun | null) => (a ? a.events[a.index] : undefined);
