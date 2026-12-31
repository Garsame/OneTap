import { RotateCcw } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { CartesianGrid, Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Page } from '@/components/layout/AppShell';
import { DemoTag, Disclosure, PageHeader } from '@/components/ui';
import { compactDollars, formatDollars } from '@/utils/format';
import { MODELS } from '@/data/models';
import { useFinance } from '@/store/finance';
import { ModelTabs } from './ModelTabs';
import { BasisTag, FIELD_GROUPS, InputRow } from './fields';
import { calculate, type Inputs, MODEL_DEFAULTS, type ModelId, type Result } from './model';

const money2 = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(n).toFixed(3).replace(/0$/, '')}`;

const COST_NAME: Record<keyof Result['costs'], string> = {
  bank: 'Partner bank charges', wallet: 'Wallet integration', settlement: 'Settlement', fraud: 'Fraud losses', reversal: 'Reversal losses',
  liquidity: 'Liquidity cost', infrastructure: 'Infrastructure', staff: 'Staff', compliance: 'Compliance', regulatory: 'Regulatory',
};

function Breakdown({ r }: { r: Result }) {
  const costs: [string, number][] = (Object.keys(COST_NAME) as (keyof Result['costs'])[]).map((k) => [COST_NAME[k], r.costs[k]]);
  // The scale runs below zero when costs exceed revenue, so a loss is drawn at its true size.
  const lo = Math.min(0, r.net);
  const span = Math.max(1, r.monthlyGross - lo);
  const at = (v: number) => ((v - lo) / span) * 100;
  let left = r.monthlyGross;
  const Bar = ({ from, to, color }: { from: number; to: number; color: string }) => (
    <div className="relative h-5">
      <div className="absolute inset-y-0 rounded-r transition-all duration-300" style={{ left: `${at(Math.min(from, to))}%`, width: `${(Math.abs(to - from) / span) * 100}%`, background: color }} />
      {lo < 0 && <div className="absolute -inset-y-2 w-px bg-ink" style={{ left: `${at(0)}%` }} />}
    </div>
  );
  const Row = ({ label, value, children, strong }: { label: string; value: string; children: React.ReactNode; strong?: boolean }) => (
    <div className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-1.5 sm:grid-cols-[190px_minmax(0,1fr)_100px] ${strong ? 'font-semibold text-ink' : ''}`}><dt className="text-sm">{label}</dt><div aria-hidden className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">{children}</div><dd className="text-right text-sm text-ink tabular-nums">{value}</dd></div>
  );
  return (
    <dl className="divide-y divide-line">
      <Row label="Gross revenue" value={formatDollars(r.monthlyGross)} strong><Bar from={0} to={r.monthlyGross} color="#0f1c34" /></Row>
      {costs.map(([label, v]) => {
        const from = left;
        left -= v;
        return <Row key={label} label={label} value={v ? `−${formatDollars(v)}` : '$0'}><Bar from={from} to={left} color="#9aa3b2" /></Row>;
      })}
      <Row label="Total costs" value={`−${formatDollars(r.totalCosts)}`} strong><Bar from={r.monthlyGross} to={r.net} color="#5d687c" /></Row>
      <Row label={r.net < 0 ? 'Net operating loss' : 'Net operating result'} value={formatDollars(r.net)} strong><Bar from={0} to={r.net} color={r.net < 0 ? '#bf2c2c' : '#17794a'} /></Row>
    </dl>
  );
}

function NetChart({ inputs }: { inputs: Inputs }) {
  const r = calculate(inputs);
  const top = Math.max(2_000, inputs.tx * 2, Math.min((r.breakEven ?? 0) * 1.5, 300_000));
  const data = useMemo(() => Array.from({ length: 41 }, (_, i) => { const tx = (top * i) / 40; return { tx, net: calculate({ ...inputs, tx }).net }; }), [inputs, top]);
  return (
    <div className="h-[270px]" role="img" aria-label={`Monthly net result by transactions per day. ${r.breakEven ? `Break-even is about ${Math.ceil(r.breakEven).toLocaleString('en-US')} a day.` : 'There is no break-even with these inputs.'}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 22, right: 20, bottom: 4, left: 4 }}>
          <CartesianGrid stroke="#e3e1dc" vertical={false} />
          <XAxis dataKey="tx" type="number" domain={[0, top]} tickFormatter={(v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 0 })} tick={{ fill: '#5d687c', fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#cbc9c3' }} label={{ value: 'Transactions per day', position: 'insideBottom', offset: -2, fill: '#5d687c', fontSize: 12 }} height={40} />
          <YAxis tickFormatter={compactDollars} width={62} tick={{ fill: '#5d687c', fontSize: 12 }} tickLine={false} axisLine={false} />
          <ReferenceLine y={0} stroke="#0f1c34" />
          {r.breakEven !== null && r.breakEven <= top && <ReferenceLine x={r.breakEven} stroke="#5d687c" strokeWidth={1.5} strokeDasharray="6 4" label={{ value: `Break-even ${Math.ceil(r.breakEven).toLocaleString('en-US')}`, position: 'top', fill: '#3e4a61', fontSize: 12 }} />}
          <Tooltip cursor={{ stroke: '#0f1c34' }} content={({ active, payload }) => { const p = payload?.[0]?.payload as { tx: number; net: number } | undefined; return active && p ? <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px] tabular-nums shadow-soft"><div className="font-medium text-ink">{formatDollars(p.net)} net per month</div>{Math.round(p.tx).toLocaleString('en-US')} transactions per day</div> : null; }} />
          <Line dataKey="net" type="linear" stroke="#17794a" strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />
          <ReferenceDot x={inputs.tx} y={r.net} r={5} fill="#0f1c34" stroke="#fff" strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

const SOURCES: [string, string, string][] = [
  ['Transfer fees', 'A small fee on each completed transfer. This is the base case in the model.', 'Needs a fee agreed with partners and allowed by regulators.'],
  ['Merchant and business payment APIs', 'Businesses pay to collect from, or pay out to, several wallets through one connection.', 'Needs working integrations first. Not included in the model.'],
  ['Revenue-sharing arrangements', 'Partners share part of what they earn on traffic the bridge brings them.', 'Set entirely by contract. Not included in the model.'],
  ['FX conversion margin', 'A margin when the payout is in another currency. Off by default, since transfers in US dollars need no conversion.', 'Only where conversion happens, and usually needs its own permission.'],
];

const cash = (r: Result) => `${r.cashIncomplete ? 'At least ' : ''}${compactDollars(r.cash)}`;
const perDay = (r: Result) => (r.breakEven === null ? 'None' : Math.ceil(r.breakEven).toLocaleString('en-US'));

function AllModels({ current }: { current: ModelId }) {
  const all = useFinance((s) => s.inputs);
  const rows: [string, (r: Result) => string][] = [
    ['Gross revenue a month', (r) => compactDollars(r.monthlyGross)], ['Total costs a month', (r) => compactDollars(r.totalCosts)], ['Net operating result', (r) => compactDollars(r.net)],
    ['Break-even transfers a day', perDay], ['Cash to open', cash], ['Liquidity needed', (r) => compactDollars(r.liquidityNeed)],
  ];
  return (
    <div className="scroll-slim panel overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <caption className="sr-only">Results for all five operating models with their current assumptions</caption>
        <thead><tr className="border-b border-line text-left text-[13px] text-quiet"><th scope="col" className="px-4 py-2.5 font-medium">Estimates</th>{MODELS.map((m) => <th key={m.id} scope="col" className={`px-4 py-2.5 text-right font-medium ${m.id === current ? 'text-ink' : ''}`}>{m.short}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">
          {rows.map(([label, get]) => <tr key={label}><th scope="row" className="px-4 py-2.5 text-left font-normal">{label}</th>{MODELS.map((m) => { const v = get(calculate(all[m.id])); return <td key={m.id} className={`px-4 py-2.5 text-right whitespace-nowrap tabular-nums ${m.id === current ? 'bg-paper font-medium' : ''} ${label === 'Net operating result' && v.startsWith('−') ? 'text-bad' : 'text-ink'}`}>{v}</td>; })}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export default function BusinessPage() {
  const { model, setModel, inputs: all, setInput, restore } = useFinance();
  const inputs = all[model];
  const r = calculate(inputs);
  const changed = JSON.stringify(inputs) !== JSON.stringify(MODEL_DEFAULTS[model]);
  return (
    <Page>
      <PageHeader title="Business model" lead="Each operating model has its own costs. Change any assumption and the results update at once. These are illustrative assumptions, not forecasts."><DemoTag>Illustrative assumptions</DemoTag></PageHeader>
      <ModelTabs value={model} onChange={setModel} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <form className="panel px-5 pt-1 pb-5" onSubmit={(e) => e.preventDefault()}>
          {FIELD_GROUPS.map((g, n) => (
            <Disclosure key={g.title} title={g.title} open={n < 3}>
              <div className="space-y-2.5">{g.keys.map((k) => <InputRow key={`${model}-${k}`} id={k} name={k} model={model} value={inputs[k]} onChange={(v) => setInput(model, { [k]: v })} />)}</div>
              {g.title === 'Cash to open' && <p className="mt-2 text-[13px] text-quiet">{inputs.capital === null ? 'Leave capital empty until a regulator gives you a figure. The total then says “at least”.' : model === 'bank' ? 'The published minimum comes from a 2022 regulation, before the 2025 law. A security deposit of $1.5 million is not included.' : 'You entered this capital figure.'} <Link className="font-medium text-ink underline" to="/regulation">Sources</Link></p>}
            </Disclosure>
          ))}
          <button type="button" className="btn-line mt-2 w-full" disabled={!changed} onClick={() => restore(model)}><RotateCcw size={15} /> Restore starting scenario</button>
        </form>

        <div className="min-w-0 space-y-6">
          <section aria-label="Results" className="rounded-xl bg-panel p-6 text-panel-text">
            <p className="text-sm">Daily gross revenue <DemoTag dark>Estimate</DemoTag></p>
            <p className="mt-1 text-[44px] leading-none font-semibold tracking-[-0.02em] text-white">{formatDollars(r.dailyGross)}</p>
            <p className="mt-2 text-sm">{inputs.tx.toLocaleString('en-US')} transactions × {money2(r.revenuePerTx)} revenue each</p>
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-panel-line pt-5 md:grid-cols-3">
              {([
                ['Gross revenue a month', formatDollars(r.monthlyGross)], ['Total costs a month', formatDollars(r.totalCosts)], ['Net operating result', formatDollars(r.net)],
                ['Break-even transfers a day', perDay(r)], ['Cash to open', cash(r)], ['Liquidity needed', formatDollars(r.liquidityNeed)],
              ] as const).map(([k, v]) => <div key={k}><dt className="text-[13px] text-panel-quiet">{k}</dt><dd className="mt-0.5 text-xl font-semibold text-white tabular-nums">{v}</dd></div>)}
            </dl>
            <p className="mt-4 border-t border-panel-line pt-4 text-sm">{r.cashIncomplete ? 'Cash to open leaves out licence capital, because no figure is confirmed for this model. ' : ''}{r.liquidityGap > 0 ? `You planned ${formatDollars(inputs.float)} of prepared money and need ${formatDollars(r.liquidityNeed)}: ${formatDollars(r.liquidityGap)} short.` : `Prepared money of ${formatDollars(inputs.float)} covers the estimated need.`}</p>
          </section>
          <section className="panel p-6">
            <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold">From gross to net, per month <BasisTag basis="estimate" /></h2>
            <Breakdown r={r} />
            {r.fxRevenue > 0 && <p className="mt-3 text-[13px] text-quiet">Gross includes {formatDollars(r.feeRevenue)} in fees and {formatDollars(r.fxRevenue)} in FX margin.</p>}
          </section>
          <section className="panel p-6">
            <h2 className="text-lg font-semibold">How the net result changes with volume</h2>
            <p className="mt-0.5 mb-3 text-sm">{r.breakEven === null ? 'Each transfer costs more than it earns, so growth makes the loss larger.' : `The dot is your current scenario. Below about ${Math.ceil(r.breakEven).toLocaleString('en-US')} transactions a day, fixed costs are not covered.`}</p>
            <NetChart inputs={inputs} />
          </section>
        </div>
      </div>

      <section>
        <h2 className="text-lg font-semibold">The five models side by side</h2>
        <p className="mt-0.5 mb-3 max-w-3xl text-sm">Every model starts from the same customers and fee, so the differences come only from cost, capital and prepared money. The starting costs are placeholders to replace with real quotes.</p>
        <AllModels current={model} />
      </section>

      <section className="border-t border-line pt-7">
        <h2 className="text-lg font-semibold">Possible sources of revenue</h2>
        <dl className="mt-3 divide-y divide-line border-y border-line">
          {SOURCES.map(([name, what, needs]) => <div key={name} className="grid gap-x-8 gap-y-1 py-4 md:grid-cols-[230px_1fr_1fr]"><dt className="font-medium text-ink">{name}</dt><dd className="text-sm">{what}</dd><dd className="text-sm text-quiet">{needs}</dd></div>)}
        </dl>
        <p className="mt-4 max-w-3xl">Actual fees, charges and revenue shares would depend on commercial agreements with wallet operators and banks, and on what the regulators in each jurisdiction permit. The monthly figures assume 30 days.</p>
      </section>
    </Page>
  );
}
