import { SIDE_NAME } from '@/simulation/engine/plan';
import type { Side } from '@/simulation/engine/types';
import { LOW_DRAWER, OPENING_BALANCE, spendable } from '@/simulation/engine/world';
import { useSim } from '@/store/simulation';
import { formatUsd } from '@/utils/format';

const COLOR: Record<Side, string> = { evc: '#00919c', zaad: '#2f55c8' };
const FULL = OPENING_BALANCE * 2;
const COLS = 10;
const ROWS = 4;

/** An exchange-shop counter with two drawers. Each note stands for a fixed share of the money in the model. */
export function DrawerScene({ role }: { role: Record<Side, string> }) {
  const world = useSim((s) => s.world);
  const per = FULL / (COLS * ROWS);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(['evc', 'zaad'] as const).map((side) => {
        const free = Math.max(0, spendable(world, side));
        const reserved = world.pending[side];
        const notes = Math.ceil(free / per);
        const held = Math.ceil(reserved / per);
        const low = free < LOW_DRAWER;
        return (
          <div key={side} className="overflow-hidden rounded-xl border border-line-strong bg-surface">
            <div className="flex items-start justify-between gap-3 px-5 pt-4">
              <div>
                <h3 className="font-semibold">{SIDE_NAME[side]} drawer</h3>
                <p className="text-[13px] text-quiet">{role[side]}</p>
              </div>
              <div className="text-right"><div className="text-xl font-semibold text-ink tabular-nums">{formatUsd(free)}</div><div className={`text-[13px] whitespace-nowrap ${low ? 'font-medium text-bad' : 'text-quiet'}`}>{low ? 'Low, refill needed' : 'Available'}</div></div>
            </div>
            <div className="px-5 pt-3 pb-4">
              <div className="rounded-lg border border-line-strong bg-mist p-2 shadow-[inset_0_3px_6px_rgb(15_28_52/0.1)]" role="img" aria-label={`${formatUsd(free)} available, ${formatUsd(reserved)} reserved`}>
                <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
                  {Array.from({ length: COLS * ROWS }, (_, i) => {
                    const on = i < notes;
                    const wait = !on && i < notes + held;
                    return <span key={i} className="h-5 rounded-[3px] border transition-colors duration-300" style={{ background: on ? COLOR[side] : 'transparent', borderColor: on ? COLOR[side] : wait ? COLOR[side] : 'transparent', borderStyle: wait ? 'dashed' : 'solid' }} />;
                  })}
                </div>
              </div>
              <div className="mx-auto -mt-px h-2 w-16 rounded-b-md bg-ink" aria-hidden />
            </div>
          </div>
        );
      })}
    </div>
  );
}
