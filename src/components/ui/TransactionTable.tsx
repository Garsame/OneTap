import { useState } from 'react';
import { directionLabel } from '@/simulation/engine/plan';
import type { TxStatus } from '@/simulation/engine/types';
import { STATUS_LABEL } from '@/simulation/transaction-state/machine';
import { useSim } from '@/store/simulation';
import { formatTime, formatUsd } from '@/utils/format';
import { StatusPill } from '.';
import { TransactionDrawer } from './TransactionDrawer';

export function TransactionTable({ limit, filterable }: { limit: number; filterable?: boolean }) {
  const transactions = useSim((s) => s.world.transactions);
  const [open, setOpen] = useState<string | null>(null);
  const [status, setStatus] = useState<TxStatus | 'all'>('all');
  const [count, setCount] = useState(limit);
  const rows = status === 'all' ? transactions : transactions.filter((t) => t.status === status);
  const tx = open ? transactions.find((t) => t.id === open) : undefined;
  return (
    <div>
      {filterable && (
        <div className="mb-3 flex items-center gap-2 text-sm">
          <label htmlFor="status-filter">Status</label>
          <select id="status-filter" value={status} onChange={(e) => { setStatus(e.target.value as TxStatus | 'all'); setCount(limit); }} className="field w-auto">
            <option value="all">All</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      )}
      <div className="scroll-slim panel overflow-x-auto">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Simulated transactions, newest first</caption>
          <thead className="border-b border-line text-[13px] text-quiet">
            <tr>{['Transaction ID', 'Direction', 'Amount', 'Status', 'Time'].map((h) => <th key={h} scope="col" className={`px-4 py-2.5 font-medium whitespace-nowrap ${h === 'Amount' ? 'text-right' : ''}`}>{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.slice(0, count).map((t) => (
              <tr key={t.id} onClick={() => setOpen(t.id)} className="cursor-pointer hover:bg-paper">
                <td className="px-4 py-2.5"><button type="button" className="rounded font-mono text-[13px] text-ink underline decoration-line-strong underline-offset-4" aria-label={`Open ${t.id}`}>{t.id}</button></td>
                <td className="px-4 py-2.5 whitespace-nowrap">{directionLabel(t.direction)}</td>
                <td className="px-4 py-2.5 text-right whitespace-nowrap text-ink tabular-nums">{formatUsd(t.amount)}</td>
                <td className="px-4 py-2.5"><StatusPill status={t.status} /></td>
                <td className="px-4 py-2.5 whitespace-nowrap text-quiet tabular-nums">{formatTime(t.createdAt)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-quiet">No simulated transactions have this status.</td></tr>}
          </tbody>
        </table>
      </div>
      {filterable && rows.length > count && <button type="button" className="btn-ghost mt-2" onClick={() => setCount(count + 20)}>Show more</button>}
      {tx && <TransactionDrawer tx={tx} onClose={() => setOpen(null)} />}
    </div>
  );
}
