import { ArrowRight, Box, Clapperboard, Play } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { Page } from '@/components/layout/AppShell';
import { DemoTag } from '@/components/ui';
import { DrawerBars } from '@/components/ui/Drawers';
import { TransactionTable } from '@/components/ui/TransactionTable';
import { useSim } from '@/store/simulation';
import { formatUsd } from '@/utils/format';
import { FlowStrip } from './FlowStrip';

export default function OverviewPage() {
  const world = useSim((s) => s.world);
  const m = useMemo(() => {
    const t = world.transactions;
    const done = t.filter((x) => x.status === 'completed');
    return {
      total: t.length,
      completed: done.length,
      volume: done.reduce((n, x) => n + x.amount, 0),
      out: t.filter((x) => x.direction === 'EVC_TO_ZAAD').length,
      back: t.filter((x) => x.direction === 'ZAAD_TO_EVC').length,
    };
  }, [world.transactions]);
  const metrics: [string, string, string][] = [
    ['Total transactions', String(m.total), `${m.completed} completed`],
    ['Completed volume', formatUsd(m.volume), 'Both directions'],
    ['EVC Plus → ZAAD', String(m.out), 'Started'],
    ['ZAAD → EVC Plus', String(m.back), 'Started'],
    ['Estimated gross revenue', formatUsd(world.revenue), 'Fees and FX'],
  ];
  return (
    <Page>
      <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-x-12 gap-y-8 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <h1 className="text-[34px] leading-[1.12] font-semibold tracking-[-0.022em] sm:text-[42px]">Explore the infrastructure behind every transfer.</h1>
          <p className="mt-4 max-w-xl text-base">OneTap is a proposed bridge between mobile wallets, shown first with EVC Plus and ZAAD. Walk through the system in 3D, run a simulated transfer, and see where messages travel and where the money is held.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/infrastructure" className="btn-primary min-h-11 px-5"><Box size={17} /> Explore Infrastructure</Link>
            <Link to="/simulator" className="btn-line min-h-11 px-5"><Play size={16} /> Start Simulation</Link>
          </div>
          <Link to="/film" className="mt-5 flex w-fit items-center gap-2 text-base font-semibold text-orange-deep underline decoration-orange/40 underline-offset-4 hover:decoration-orange"><Clapperboard size={18} aria-hidden /> Watch the film: one app, seven Somali wallets</Link>
          <Link to="/infrastructure?lesson=1" className="mt-4 mr-6 inline-block text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">Show one transfer step by step</Link>
          <Link to="/infrastructure?tour=1" className="mt-4 inline-block text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">Take the guided tour</Link>
        </div>
        <FlowStrip />
      </section>

      <section aria-labelledby="metrics-title">
        <div className="mb-3 flex flex-wrap items-center gap-3"><h2 id="metrics-title" className="text-lg font-semibold">Simulated activity</h2><DemoTag>Demo data, no real transactions</DemoTag></div>
        <dl className="panel grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-3 xl:grid-cols-5">
          {metrics.map(([label, value, note], i) => (
            <div key={label} className={`bg-surface px-5 py-4 ${i === 4 ? 'col-span-2 md:col-span-2 xl:col-span-1' : ''}`}>
              <dt className="flex flex-wrap items-center gap-x-2 text-[13px] text-quiet">{label}</dt>
              <dd className="mt-1 text-2xl font-semibold tracking-[-0.01em] text-ink">{value}</dd>
              <dd className="mt-1 flex items-center gap-2 text-[13px] text-quiet"><DemoTag>Simulated</DemoTag><span className="truncate">{note}</span></dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="lab-title" className="grid gap-x-10 gap-y-5 rounded-xl bg-panel p-6 text-panel-text lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
        <div><h2 id="lab-title" className="text-lg font-semibold text-white">Test the business behind it</h2><p className="mt-1">Change who holds the money, break things, and see what each choice costs.</p></div>
        <ul className="grid gap-x-8 sm:grid-cols-2">
          {([['/lab', 'Compare five operating models'], ['/build', 'Build a different infrastructure'], ['/risk', 'Break the system on purpose'], ['/whatif', 'Ask what happens if a partner says no']] as const).map(([to, t]) => <li key={to} className="border-t border-panel-line"><Link to={to} className="flex min-h-12 items-center justify-between gap-3 text-white hover:underline">{t}<ArrowRight size={16} aria-hidden /></Link></li>)}
        </ul>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 xl:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <section aria-labelledby="recent-title">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3"><h2 id="recent-title" className="text-lg font-semibold">Recent activity</h2><DemoTag>Simulated</DemoTag></div>
            <Link to="/simulator" className="text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">Full history</Link>
          </div>
          <TransactionTable limit={7} />
        </section>
        <section aria-labelledby="liq-title">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3"><h2 id="liq-title" className="text-lg font-semibold">Liquidity</h2><DemoTag>Illustrative balances</DemoTag></div>
            <Link to="/liquidity" className="text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">Details</Link>
          </div>
          <div className="panel p-5">
            <DrawerBars />
            <p className="mt-5 border-t border-line pt-4 text-[13px] text-quiet">Transfers fill one drawer and empty the other. In a real service these funds would belong to regulated partners, not OneTap.</p>
          </div>
        </section>
      </div>
    </Page>
  );
}
