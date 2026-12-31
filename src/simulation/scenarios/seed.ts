import { rebalance, runInstant, settle } from '../engine/run';
import type { Direction, ScenarioId, World } from '../engine/types';
import { createWorld } from '../engine/world';

/** Demo history. Every row is produced by running the engine, so balances always agree with it. */
const SEED: [minutesAgo: number, dir: Direction, dollars: number, scenario: ScenarioId][] = [
  [412, 'EVC_TO_ZAAD', 120, 'success'],
  [398, 'EVC_TO_ZAAD', 45, 'success'],
  [371, 'ZAAD_TO_EVC', 260, 'success'],
  [352, 'EVC_TO_ZAAD', 80, 'source_rejected'],
  [340, 'EVC_TO_ZAAD', 610, 'success'],
  [318, 'ZAAD_TO_EVC', 35, 'success'],
  [287, 'EVC_TO_ZAAD', 940, 'success'],
  [251, 'EVC_TO_ZAAD', 150, 'reversal'],
  [226, 'ZAAD_TO_EVC', 75, 'success'],
  [190, 'EVC_TO_ZAAD', 480, 'success'],
  [154, 'EVC_TO_ZAAD', 720, 'success'],
  [121, 'ZAAD_TO_EVC', 310, 'success'],
  [96, 'EVC_TO_ZAAD', 25, 'auth_failure'],
  [68, 'EVC_TO_ZAAD', 560, 'success'],
  [41, 'ZAAD_TO_EVC', 90, 'success'],
  [17, 'EVC_TO_ZAAD', 200, 'api_timeout'],
];

export function createSeededWorld(now: number): World {
  let w = createWorld();
  SEED.forEach(([ago, direction, dollars, scenario], i) => {
    const at = now - ago * 60_000;
    w = runInstant(w, { direction, amount: dollars * 100, fee: 20, scenario, idempotencyKey: `seed-${i + 1}` }, at);
    if (i === 8) w = rebalance(settle(w, at + 60_000), at + 120_000);
  });
  return w;
}

