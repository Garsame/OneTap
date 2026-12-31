import { ArrowRight, HandCoins, Landmark, RefreshCcw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Page } from '@/components/layout/AppShell';
import { DemoTag, PageHeader, Segmented } from '@/components/ui';
import { EvidenceBadge } from '@/components/ui/Evidence';
import { RULES, SIDE_NAME, destOf, sourceOf } from '@/simulation/engine/plan';
import type { Direction, Side } from '@/simulation/engine/types';
import { netObligation } from '@/simulation/engine/world';
import { isBusy, useSim } from '@/store/simulation';
import { formatTime, formatUsd } from '@/utils/format';
import { BalanceChart } from './BalanceChart';
import { DrawerScene } from './DrawerScene';

export default function LiquidityPage() {
  const { world, batch, runBatch, settleNow, rebalanceNow, retryPending } = useSim();
  const busy = useSim(isBusy);
  const [direction, setDirection] = useState<Direction>('EVC_TO_ZAAD');
  const [count, setCount] = useState(5);
  const [amount, setAmount] = useState(500);
  const net = netObligation(world);
  const waiting = world.transactions.filter((t) => t.status === 'pending' && t.payout === 'waiting').length;
  const inSettlement = world.settlement.evc + world.settlement.zaad;
  const pending = world.pending.evc + world.pending.zaad;
  const held = world.customerHeld.evc + world.customerHeld.zaad;
  const payer = net >= 0 ? 'EVC Plus' : 'ZAAD';
  const payee = net >= 0 ? 'ZAAD' : 'EVC Plus';
  const src = sourceOf(direction);
  const role: Record<Side, string> = {
    evc: src === 'evc' ? 'Source: fills as senders pay' : 'Destination: empties with each payout',
    zaad: src === 'zaad' ? 'Source: fills as senders pay' : 'Destination: empties with each payout',
  };

  const figures: [string, string, string][] = [
    ['Reserved for pending payouts', formatUsd(pending), 'Payout sent, answer not yet known'],
    ['Customer money awaiting an outcome', formatUsd(held), 'Collected, not yet paid out or refunded'],
    ['Outstanding obligation', formatUsd(Math.abs(net)), net === 0 ? 'Neither side owes the other' : `${payer} side owes ${payee} side`],
    ['Settlement balance', formatUsd(inSettlement), inSettlement ? 'Settled, not yet in the drawer' : 'Nothing waiting to be credited'],
  ];

  const step = net !== 0 || world.owes.evc ? 1 : inSettlement ? 2 : waiting ? 3 : 0;
  const Action = ({ n, title, text, onClick, disabled, icon: Icon, label }: { n: number; title: string; text: string; onClick: () => void; disabled: boolean; icon: typeof Landmark; label: string }) => (
    <li className="flex flex-col items-start gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div><h3 className="text-[15px] font-semibold">{title}</h3><p className="text-sm">{text}</p></div>
      <button type="button" disabled={disabled || busy} onClick={onClick} className={`${step === n ? 'btn-dark' : 'btn-line'} shrink-0`}><Icon size={16} />{label}</button>
    </li>
  );

  return (
    <Page>
      <PageHeader title="Liquidity and settlement" lead="How recipients can be paid at once from money that is already on their side, and how partners square up afterwards.">
        <DemoTag>Illustrative balances</DemoTag><EvidenceBadge evidence="proposed" />
      </PageHeader>

      <section aria-labelledby="shop" className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-4">
          <DrawerScene role={role} />
          <dl className="panel grid grid-cols-1 gap-px overflow-hidden bg-line sm:grid-cols-2">
            {figures.map(([k, v, note]) => (
              <div key={k} className="flex items-baseline justify-between gap-4 bg-surface px-5 py-3.5"><div><dt className="text-sm font-medium text-ink">{k}</dt><dd className="text-[13px] text-quiet">{note}</dd></div><dd className="font-semibold text-ink tabular-nums">{v}</dd></div>
            ))}
          </dl>
        </div>

        <form className="panel space-y-5 p-5" onSubmit={(e) => { e.preventDefault(); runBatch(direction, count, amount * 100); }}>
          <h2 id="shop" className="text-lg font-semibold">Send several transfers</h2>
          <div><span className="label">Direction</span><Segmented label="Direction" value={direction} onChange={setDirection} options={[{ value: 'EVC_TO_ZAAD', label: 'EVC → ZAAD' }, { value: 'ZAAD_TO_EVC', label: 'ZAAD → EVC' }]} /></div>
          <div>
            <label className="label flex justify-between" htmlFor="count"><span>Number of transfers</span><span className="tabular-nums">{count}</span></label>
            <input id="count" type="range" min={1} max={20} value={count} style={{ '--pos': `${((count - 1) / 19) * 100}%` } as React.CSSProperties} onChange={(e) => setCount(+e.target.value)} />
          </div>
          <div>
            <label className="label flex justify-between" htmlFor="size"><span>Amount each</span><span className="tabular-nums">${amount}</span></label>
            <input id="size" type="range" min={50} max={RULES.max / 100} step={50} value={amount} style={{ '--pos': `${((amount - 50) / 950) * 100}%` } as React.CSSProperties} onChange={(e) => setAmount(+e.target.value)} />
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full">Simulate {count} {count === 1 ? 'transfer' : 'transfers'} <ArrowRight size={16} /></button>
          <div aria-live="polite" className="min-h-[3.2em] text-sm">
            {busy ? <p>A single transfer is playing in the <Link className="font-medium text-ink underline" to="/simulator">simulator</Link>. Finish it to continue here.</p>
              : batch ? <p className="anim-rise">{batch.retried ? 'Retried' : 'Sent'} {batch.sent}: <strong className="font-medium text-ink">{batch.completed} completed</strong>{batch.pending > 0 && <>, <strong className="font-medium text-bad">{batch.pending} waiting</strong> because the {SIDE_NAME[destOf(direction)]} drawer ran out</>}{batch.failed > 0 && `, ${batch.failed} failed`}.</p>
              : <p className="text-quiet">Send many one way and watch the destination drawer empty. Then send some back.</p>}
          </div>
        </form>
      </section>

      <section aria-labelledby="refill">
        <h2 id="refill" className="text-lg font-semibold">Settle and refill</h2>
        <ol className="mt-1 divide-y divide-line border-y border-line">
          <Action n={1} title="Settle the net obligation" icon={Landmark} label="Settle now" disabled={net === 0 && !world.owes.evc} onClick={settleNow}
            text={net === 0 ? (world.owes.evc ? 'The two sides owe the same amount, so it cancels out with no payment.' : 'Nothing is owed right now. Simulate some transfers to create an obligation.') : `${payer} side partners pay ${formatUsd(Math.abs(net))} to ${payee} side partners. Transfers in opposite directions have already been netted off.`} />
          <Action n={2} title="Rebalance the drawers" icon={RefreshCcw} label="Rebalance" disabled={!inSettlement} onClick={rebalanceNow}
            text={inSettlement ? `Credit ${formatUsd(inSettlement)} from the settlement balance to the ${world.settlement.zaad ? 'ZAAD' : 'EVC Plus'} drawer.` : 'Moves settled funds into the drawer that paid out. Settle first.'} />
          <Action n={3} title="Pay the transfers that are waiting" icon={HandCoins} label="Retry waiting payouts" disabled={!waiting} onClick={retryPending}
            text={waiting ? `${waiting} ${waiting === 1 ? 'transfer is' : 'transfers are'} waiting for destination funds. Retrying settles and refills first if needed.` : 'No transfers are waiting for funds.'} />
        </ol>
      </section>

      <section className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div>
          <div className="mb-3 flex items-center gap-3"><h2 className="text-lg font-semibold">Balance on each side</h2><DemoTag>Simulated</DemoTag></div>
          <div className="panel p-5"><BalanceChart /></div>
        </div>
        <div>
          <div className="mb-3 flex items-center gap-3"><h2 className="text-lg font-semibold">Settlement events</h2><DemoTag>Simulated</DemoTag></div>
          <ul className="scroll-slim max-h-[344px] divide-y divide-line overflow-y-auto">
            {world.operations.length === 0 && <li className="py-3 text-sm text-quiet">No settlement or rebalancing yet.</li>}
            {world.operations.map((o) => (
              <li key={o.id} className="py-3 text-sm"><div className="flex justify-between gap-3 font-medium text-ink"><span>{o.type === 'settlement' ? 'Settlement' : 'Rebalancing'}</span><span className="tabular-nums">{formatUsd(o.amount)}</span></div><p>{o.text}.</p><p className="text-[13px] text-quiet">{formatTime(o.at)}</p></li>
            ))}
          </ul>
        </div>
      </section>

      <section className="grid gap-x-10 gap-y-6 border-t border-line pt-7 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold">The exchange shop with two drawers</h2>
          <p className="mt-1.5">A money exchange shop keeps two drawers, one with dollars and one with shillings. A customer hands over dollars and is paid from the shilling drawer. If everyone brings dollars, the shilling drawer empties, and the shop must refill it before it can serve anyone else.</p>
          <p className="mt-2">Here, each drawer is the money available on one wallet’s side. The bank behind the wallet is where it gets refilled.</p>
        </div>
        <div>
          <h2 className="text-lg font-semibold">Who would own the money</h2>
          <p className="mt-1.5">Not OneTap. The funds would sit with regulated partners, and OneTap could not freely reach into any bank account. Custody, prefunding, settlement and licensing would depend on those partners and on signed agreements. None exist today.</p>
          <p className="mt-2">No route for settlement between a bank in Somalia and ZAAD’s bank has been confirmed.</p>
        </div>
      </section>
    </Page>
  );
}
