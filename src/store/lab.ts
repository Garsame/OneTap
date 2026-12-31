import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { adaptEvent, type ArchId, SCENES, WORKAROUND } from '@/data/architectures';
import { withNeeds } from '@/data/failures';
import { planRecovery, recoveryActions } from '@/simulation/engine/plan';
import { DEFAULT_POLICY, type FaultResult, planResilient } from '@/simulation/engine/resilient';
import type { Direction, FaultId, NodeId, Policy, RecoveryAction, SimEvent, Transaction, World } from '@/simulation/engine/types';
import { addTransaction, applyEvent, createWorld, OPENING_BALANCE } from '@/simulation/engine/world';

export interface LabRun {
  tx: Transaction;
  /** Events as planned, written for the basic scene. */
  events: SimEvent[];
  index: number;
  done: boolean;
  results: Partial<Record<FaultId, FaultResult>>;
  faults: FaultId[];
  arch: ArchId;
  /** Backup bank already in use when a recovery begins. */
  swap: Partial<Record<NodeId, NodeId>>;
}
interface LabStore {
  arch: ArchId;
  /** Components switched off in the infrastructure builder. */
  down: NodeId[];
  faults: FaultId[];
  policy: Policy;
  direction: Direction;
  amount: number;
  outageHours: number;
  run: LabRun | null;
  world: World;
  paused: boolean;
  setArch: (a: ArchId) => void;
  toggleDown: (id: NodeId) => void;
  clearDown: () => void;
  toggleFault: (id: FaultId) => void;
  setFaults: (ids: FaultId[]) => void;
  setPolicy: (p: Partial<Policy>) => void;
  set: (p: Partial<Pick<LabStore, 'direction' | 'amount' | 'outageHours'>>) => void;
  start: () => void;
  recover: (a: RecoveryAction) => void;
  togglePause: () => void;
  step: () => void;
  finish: () => void;
  clearRun: () => void;
}
export const LAB_FEE = 20;
const STEP_MS = 1700;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Opening balances that make the liquidity failures happen by themselves, instead of being announced. */
export function labWorld(faults: readonly FaultId[], direction: Direction, amount: number): World {
  const w = createWorld();
  const src = direction === 'EVC_TO_ZAAD' ? 'evc' : 'zaad';
  const dst = src === 'evc' ? 'zaad' : 'evc';
  const pools = { ...w.pools };
  const owes = { ...w.owes };
  if (faults.includes('one_way')) { pools[dst] = Math.floor(amount / 2); pools[src] = OPENING_BALANCE * 2 - pools[dst]; owes[src] = OPENING_BALANCE - pools[dst]; }
  if (faults.includes('dest_empty')) pools[dst] = 0;
  if (faults.includes('obligation_exceeds')) { owes[src] = 15_000_00; pools[src] = 5_000_00; }
  if (faults.includes('source_empty')) pools[src] = 0;
  return { ...w, pools, owes, history: [{ n: 0, label: 'Opening balances', ...pools }] };
}

export function planLab(s: Pick<LabStore, 'faults' | 'policy' | 'direction' | 'amount' | 'arch'>, at: number) {
  const faults = withNeeds(s.faults);
  const world = labWorld(faults, s.direction, s.amount);
  const plan = planResilient({ direction: s.direction, amount: s.amount, fee: LAB_FEE, scenario: 'success', idempotencyKey: `lab-${at.toString(36)}` }, world, at, { faults, policy: s.policy, workaround: WORKAROUND[s.arch], settleAfter: true });
  return { faults, world: addTransaction(world, plan.tx), plan };
}

export const useLab = create<LabStore>()(
  persist(
    (set, get) => {
      const schedule = () => {
        clearTimeout(timer);
        const { run, paused } = get();
        if (run && !run.done && !paused) timer = setTimeout(advance, STEP_MS);
      };
      const advance = () => {
        const { run, world } = get();
        if (!run || run.done) return;
        const index = run.index + 1;
        set({ world: applyEvent(world, run.tx.id, run.events[index], Date.now()), run: { ...run, index, done: index === run.events.length - 1 } });
        schedule();
      };
      const begin = (run: Omit<LabRun, 'index' | 'done'>, world: World) => {
        set({ run: { ...run, index: 0, done: run.events.length === 1 }, world: applyEvent(world, run.tx.id, run.events[0], Date.now()), paused: false });
        schedule();
      };
      // Any change to the experiment ends the run it no longer describes.
      const change = (p: Partial<LabStore>) => { clearTimeout(timer); set({ ...p, run: null, world: createWorld() }); };
      return {
        arch: 'single', down: [], faults: [], policy: DEFAULT_POLICY, direction: 'EVC_TO_ZAAD', amount: 100_00, outageHours: 8, run: null, world: createWorld(), paused: false,
        setArch: (arch) => { if (arch !== get().arch) change({ arch, down: [] }); },
        toggleDown: (id) => set({ down: get().down.includes(id) ? get().down.filter((x) => x !== id) : [...get().down, id] }),
        clearDown: () => set({ down: [] }),
        toggleFault: (id) => change({ faults: get().faults.includes(id) ? get().faults.filter((x) => x !== id) : [...get().faults, id] }),
        setFaults: (faults) => change({ faults }),
        setPolicy: (p) => change({ policy: { ...get().policy, ...p } }),
        set: (p) => ('outageHours' in p ? set(p) : change(p)),
        start: () => {
          const { plan, world, faults } = planLab(get(), Date.now());
          begin({ tx: plan.tx, events: plan.events, results: plan.results, faults, arch: get().arch, swap: {} }, world);
        },
        recover: (a) => {
          const { run, world } = get();
          const tx = world.transactions[0];
          if (!run?.done || !tx || !recoveryActions(tx).includes(a)) return;
          begin({ ...run, tx, swap: labSwap(run), events: planRecovery(tx, a, world) }, world);
        },
        togglePause: () => { set({ paused: !get().paused }); schedule(); },
        step: () => { set({ paused: true }); clearTimeout(timer); advance(); },
        finish: () => {
          clearTimeout(timer);
          const { run } = get();
          let { world } = get();
          if (!run || run.done) return;
          for (let i = run.index + 1; i < run.events.length; i++) world = applyEvent(world, run.tx.id, run.events[i], Date.now());
          set({ world, run: { ...run, index: run.events.length - 1, done: true }, paused: false });
        },
        clearRun: () => { clearTimeout(timer); set({ run: null, world: createWorld() }); },
      };
    },
    { name: 'onetap-lab', version: 1, partialize: ({ arch, faults, policy, direction, amount, outageHours }) => ({ arch, faults, policy, direction, amount, outageHours }) },
  ),
);

/** The bank that actually carries the transfer once a workaround is in use. */
export function labSwap(run: LabRun): Partial<Record<NodeId, NodeId>> {
  const moved = run.events.findIndex((e) => e.key === 'failover' || e.key === 'around-bank_rejects' || e.key === 'around-partner_terminates');
  if (moved < 0 || run.index <= moved) return run.swap;
  if (run.arch !== 'multi' && run.arch !== 'hybrid') return {};
  // Workarounds concern the destination-side bank, which is where the engine aims bank failures.
  return run.tx.direction === 'EVC_TO_ZAAD' ? { zbank: 'zbank2' } : { salaam: 'bank2' };
}
export const labEvent = (run: LabRun) => adaptEvent(run.events[run.index], SCENES[run.arch], labSwap(run));
