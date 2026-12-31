import { CircleAlert, CircleCheck, Clock, CopyX, LoaderCircle, Lock, SearchAlert, Undo2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { TxStatus } from '@/simulation/engine/types';
import { STATUS_LABEL } from '@/simulation/transaction-state/machine';

export function PageHeader({ title, lead, children }: { title: string; lead: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="max-w-2xl">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.015em]">{title}</h1>
        <p className="mt-1.5 text-body">{lead}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** Marks figures that come from the simulator or from invented inputs. */
export const DemoTag = ({ children = 'Simulated', dark }: { children?: ReactNode; dark?: boolean }) => (
  <span className={`inline-block rounded px-1.5 py-px text-[11px] font-medium whitespace-nowrap ${dark ? 'bg-panel-raised text-panel-text' : 'bg-mist text-quiet'}`}>{children}</span>
);

const STATUS_STYLE: Record<TxStatus, [string, typeof Clock]> = {
  processing: ['bg-orange-wash text-orange-deep', LoaderCircle],
  completed: ['bg-good-wash text-good', CircleCheck],
  pending: ['bg-wait-wash text-wait', Clock],
  failed: ['bg-bad-wash text-bad', CircleAlert],
  reversal_required: ['bg-bad-wash text-bad', Undo2],
  held: ['bg-wait-wash text-wait', Lock],
  investigation: ['bg-bad-wash text-bad', SearchAlert],
  refunded: ['bg-blue-wash text-blue', Undo2],
};
export function StatusPill({ status, duplicate }: { status: TxStatus; duplicate?: boolean }) {
  const [cls, Icon] = duplicate ? (['bg-wait-wash text-wait', CopyX] as const) : STATUS_STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[13px] font-medium whitespace-nowrap ${cls}`}>
      <Icon size={13} aria-hidden className={status === 'processing' && !duplicate ? 'animate-spin' : ''} />
      {duplicate ? 'Duplicate blocked' : STATUS_LABEL[status]}
    </span>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange, label, disabled }: {
  value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string; disabled?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-lg bg-mist p-1">
      {options.map((o) => (
        <button
          key={o.value} type="button" role="radio" aria-checked={o.value === value} disabled={disabled} onClick={() => onChange(o.value)}
          className={`min-h-9 flex-1 rounded-md px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors disabled:opacity-60 ${o.value === value ? 'bg-surface text-ink shadow-[0_1px_3px_rgb(15_28_52/0.16)]' : 'text-quiet hover:text-ink'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Disclosure({ title, children, dark, open }: { title: ReactNode; children: ReactNode; dark?: boolean; open?: boolean }) {
  // Only the starting state. After that it is the reader's choice, whatever else changes around it.
  const [shown, setShown] = useState(!!open);
  return (
    <details open={shown} onToggle={(e) => setShown(e.currentTarget.open)} className={`group border-t ${dark ? 'border-panel-line' : 'border-line'}`}>
      <summary className={`flex list-none items-center justify-between gap-3 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden ${dark ? 'text-white' : 'text-ink'}`}>
        {title}
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="shrink-0 transition-transform group-open:rotate-180"><path d="M2 4.2 6 8.2l4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

/** Which colour means what. Shown wherever flows are drawn. */
export function FlowKey({ dark }: { dark?: boolean }) {
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] ${dark ? 'text-panel-text' : 'text-body'}`}>
      <li className="flex items-center gap-2"><svg width="26" height="8" aria-hidden><path d="M1 4h24" stroke="var(--color-orange)" strokeWidth="2" /></svg>Information: API messages</li>
      <li className="flex items-center gap-2"><svg width="26" height="8" aria-hidden><path d="M2 4h22" stroke="var(--color-teal)" strokeWidth="5" strokeLinecap="round" /></svg>Funds and liquidity</li>
    </ul>
  );
}
