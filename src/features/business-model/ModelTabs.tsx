import { MODELS } from '@/data/models';
import type { ModelId } from './model';

export function ModelTabs({ value, onChange }: { value: ModelId; onChange: (m: ModelId) => void }) {
  return (
    <div role="radiogroup" aria-label="Operating model" className="scroll-slim flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1">
      {MODELS.map((m) => (
        <button key={m.id} type="button" role="radio" aria-checked={m.id === value} onClick={() => onChange(m.id)} className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium whitespace-nowrap ${m.id === value ? 'bg-ink text-white' : 'text-body hover:bg-mist'}`}>
          <span className={`font-mono text-xs ${m.id === value ? 'text-panel-quiet' : 'text-quiet'}`}>{m.letter}</span>{m.short}
        </button>
      ))}
    </div>
  );
}
