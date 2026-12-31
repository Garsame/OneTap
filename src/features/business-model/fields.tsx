import { useState } from 'react';
import { BANK_MINIMUM, type Inputs, type ModelId } from './model';

export interface Field { label: string; min: number; max: number; step: number; prefix?: string; suffix?: string }
const money = (label: string, max: number, step: number): Field => ({ label, min: 0, max, step, prefix: '$' });
const pct = (label: string, max: number, step: number): Field => ({ label, min: 0, max, step, suffix: '%' });
export const FIELD: Record<keyof Inputs, Field> = {
  tx: { label: 'Transactions per day', min: 0, max: 200_000, step: 500 },
  amount: { ...money('Average transfer', 200, 1), min: 1 },
  fee: money('Customer fee per transfer', 2, 0.01),
  fxShare: pct('Volume that needs conversion', 100, 5),
  fxMargin: pct('FX margin on that volume', 5, 0.1),
  bankCharge: money('Partner bank charge per transfer', 1, 0.005),
  walletCharge: money('Wallet integration charge per transfer', 1, 0.005),
  settlementCost: money('Settlement cost per transfer', 0.5, 0.005),
  fraud: pct('Fraud losses, of volume', 1, 0.01),
  reversal: pct('Reversal losses, of volume', 1, 0.01),
  infrastructure: money('Infrastructure per month', 200_000, 500),
  staff: money('Staff per month', 500_000, 1_000),
  compliance: money('Compliance per month', 200_000, 500),
  regulatory: money('Regulatory fees and reporting per month', 100_000, 500),
  float: money('Prepared money (liquidity)', 10_000_000, 25_000),
  floatCost: pct('Yearly cost of that money', 60, 0.5),
  oneWay: pct('Volume not cancelled by return traffic', 100, 5),
  settleDays: { label: 'Days until settlement', min: 0, max: 14, step: 1 },
  setup: money('One-off setup cost', 5_000_000, 10_000),
  capital: money('Licence or regulatory capital', 25_000_000, 100_000),
  reserveMonths: { label: 'Months of fixed costs in reserve', min: 0, max: 36, step: 1 },
};
export const FIELD_GROUPS: { title: string; keys: (keyof Inputs)[] }[] = [
  { title: 'Activity and price', keys: ['tx', 'amount', 'fee'] },
  { title: 'Charges per transfer', keys: ['bankCharge', 'walletCharge', 'settlementCost'] },
  { title: 'Monthly fixed costs', keys: ['staff', 'infrastructure', 'compliance', 'regulatory'] },
  { title: 'Losses', keys: ['fraud', 'reversal'] },
  { title: 'Liquidity', keys: ['float', 'floatCost', 'oneWay', 'settleDays'] },
  { title: 'Cash to open', keys: ['setup', 'capital', 'reserveMonths'] },
  { title: 'Optional currency conversion', keys: ['fxShare', 'fxMargin'] },
];

export type Basis = 'assumption' | 'estimate' | 'verified' | 'unknown';
const BASIS: Record<Basis, [string, string, string]> = {
  assumption: ['Assumption', 'bg-mist text-quiet', 'A number you can change. Nobody has confirmed it.'],
  estimate: ['Estimate', 'bg-blue-wash text-blue', 'Calculated from the assumptions on this page.'],
  verified: ['Verified fact', 'bg-good-wash text-good', 'Published by the Central Bank of Somalia in its 2022 bank licensing regulation. Confirm it is still current.'],
  unknown: ['Unknown', 'bg-wait-wash text-wait', 'Requires regulatory confirmation. Enter a figure only when a regulator gives you one.'],
};
export const BasisTag = ({ basis }: { basis: Basis }) => <span title={BASIS[basis][2]} className={`inline-block rounded px-1.5 py-px text-[11px] font-medium whitespace-nowrap ${BASIS[basis][1]}`}>{BASIS[basis][0]}</span>;
export const basisOf = (key: keyof Inputs, value: number | null, model: ModelId): Basis => (value === null ? 'unknown' : key === 'capital' && model === 'bank' && value === BANK_MINIMUM ? 'verified' : 'assumption');

const tidy = (n: number) => String(+n.toFixed(4));
export function InputRow({ id, name, value, model, onChange, slider = true }: { id: string; name: keyof Inputs; value: number | null; model: ModelId; onChange: (v: number | null) => void; slider?: boolean }) {
  const f = FIELD[name];
  const [text, setText] = useState<string | null>(null);
  const commit = (raw: string) => {
    setText(raw);
    if (!raw.trim()) { if (name === 'capital') onChange(null); return; }
    const n = Number(raw.replace(/,/g, ''));
    if (Number.isFinite(n)) onChange(Math.min(f.max, Math.max(f.min, n)));
  };
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm leading-snug text-ink">{f.label} <BasisTag basis={basisOf(name, value, model)} /></label>
        <span className="flex h-9 w-28 shrink-0 items-center rounded-lg border border-line-strong bg-surface px-2.5 text-sm focus-within:border-ink">
          {f.prefix && <span className="text-quiet">{f.prefix}</span>}
          <input id={id} inputMode="decimal" placeholder={value === null ? 'unknown' : undefined} value={text ?? (value === null ? '' : tidy(value))} onChange={(e) => commit(e.target.value)} onBlur={() => setText(null)} className="w-full min-w-0 bg-transparent px-1 text-right text-ink tabular-nums outline-none placeholder:text-quiet" />
          {f.suffix && <span className="text-quiet">{f.suffix}</span>}
        </span>
      </div>
      {slider && <input type="range" aria-label={`${f.label} slider`} min={f.min} max={f.max} step={f.step} value={value ?? 0} onChange={(e) => { setText(null); onChange(+e.target.value); }} style={{ '--pos': `${(((value ?? 0) - f.min) / (f.max - f.min)) * 100}%` } as React.CSSProperties} />}
    </div>
  );
}
