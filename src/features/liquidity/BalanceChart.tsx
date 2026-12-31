import { useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LOW_DRAWER } from '@/simulation/engine/world';
import { useSim } from '@/store/simulation';
import { compactDollars, formatUsd } from '@/utils/format';

const SERIES = [{ key: 'evc', name: 'EVC Plus side', color: '#00919c' }, { key: 'zaad', name: 'ZAAD side', color: '#2f55c8' }] as const;

export function BalanceChart() {
  const history = useSim((s) => s.world.history);
  const [table, setTable] = useState(false);
  const data = history.map((h) => ({ ...h, evc: h.evc / 100, zaad: h.zaad / 100 }));
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <ul className="flex gap-5">{SERIES.map((s) => <li key={s.key} className="flex items-center gap-2"><span aria-hidden className="h-0.5 w-5 rounded" style={{ background: s.color }} />{s.name}</li>)}</ul>
        <button type="button" className="btn-ghost min-h-8 px-2 text-[13px]" aria-pressed={table} onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show as table'}</button>
      </div>
      {table ? (
        <div className="scroll-slim h-[260px] overflow-auto rounded-lg border border-line">
          <table className="w-full text-left text-sm tabular-nums">
            <thead className="sticky top-0 bg-surface text-[13px] text-quiet"><tr><th className="px-3 py-2 font-medium">Event</th><th className="px-3 py-2 text-right font-medium">EVC Plus side</th><th className="px-3 py-2 text-right font-medium">ZAAD side</th></tr></thead>
            <tbody className="divide-y divide-line">{[...history].reverse().map((h) => <tr key={h.n}><td className="px-3 py-1.5">{h.label}</td><td className="px-3 py-1.5 text-right">{formatUsd(h.evc)}</td><td className="px-3 py-1.5 text-right">{formatUsd(h.zaad)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="h-[260px]" role="img" aria-label="Line chart of simulated balances on each side after every event. The same figures are available as a table.">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
              <CartesianGrid stroke="#e3e1dc" vertical={false} />
              <XAxis dataKey="n" type="number" domain={['dataMin', 'dataMax']} allowDecimals={false} tick={{ fill: '#5d687c', fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#cbc9c3' }} label={{ value: 'Simulated events, oldest to newest', position: 'insideBottom', offset: -2, fill: '#5d687c', fontSize: 12 }} height={38} />
              <YAxis domain={[0, 'auto']} tickFormatter={compactDollars} width={54} tick={{ fill: '#5d687c', fontSize: 12 }} tickLine={false} axisLine={false} />
              <ReferenceLine y={LOW_DRAWER / 100} stroke="#5d687c" strokeWidth={1.5} strokeDasharray="6 4" label={{ value: `Low drawer ${compactDollars(LOW_DRAWER / 100)}`, position: 'insideBottomRight', fill: '#3e4a61', fontSize: 12 }} />
              <Tooltip
                cursor={{ stroke: '#0f1c34', strokeWidth: 1 }}
                content={({ active, payload }) => {
                  const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
                  return active && p ? (
                    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-[13px] shadow-soft">
                      <div className="mb-1 font-medium text-ink">{p.label}</div>
                      {SERIES.map((s) => <div key={s.key} className="flex justify-between gap-5 tabular-nums"><span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: s.color }} />{s.name}</span><span className="text-ink">{formatUsd(p[s.key] * 100)}</span></div>)}
                    </div>
                  ) : null;
                }}
              />
              {SERIES.map((s) => <Line key={s.key} dataKey={s.key} name={s.name} type="stepAfter" stroke={s.color} strokeWidth={2} dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false} />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
