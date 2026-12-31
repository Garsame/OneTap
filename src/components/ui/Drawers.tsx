import { SIDE_NAME } from '@/simulation/engine/plan';
import type { Side } from '@/simulation/engine/types';
import { LOW_DRAWER, OPENING_BALANCE, spendable } from '@/simulation/engine/world';
import { useSim } from '@/store/simulation';
import { formatDollars, formatUsd } from '@/utils/format';

const COLOR: Record<Side, string> = { evc: 'var(--color-teal)', zaad: 'var(--color-blue)' };

/** One bar per side. The tick marks the opening balance. */
export function DrawerBars() {
  const world = useSim((s) => s.world);
  const max = Math.max(OPENING_BALANCE * 1.5, world.pools.evc, world.pools.zaad);
  return (
    <div className="space-y-5">
      {(['evc', 'zaad'] as const).map((side) => {
        const free = spendable(world, side);
        const low = free < LOW_DRAWER;
        return (
          <div key={side}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="font-medium text-ink">{SIDE_NAME[side]} side</span>
              <span className="text-ink tabular-nums">{formatUsd(free)} <span className="text-[13px] text-quiet">available</span></span>
            </div>
            <div className="relative h-3 rounded-full bg-mist">
              <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${Math.max(1.2, (free / max) * 100)}%`, background: COLOR[side] }} />
              <span aria-hidden className="absolute -top-1 -bottom-1 w-0.5 rounded bg-ink" style={{ left: `${(OPENING_BALANCE / max) * 100}%` }} />
            </div>
            <div className="mt-1 flex justify-between gap-3 text-[13px] text-quiet">
              <span>{low ? <strong className="font-medium text-bad">Low: needs rebalancing</strong> : world.pending[side] ? `${formatUsd(world.pending[side])} reserved for pending payouts` : 'No payouts waiting'}</span>
              <span>Opening {formatDollars(OPENING_BALANCE / 100)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
