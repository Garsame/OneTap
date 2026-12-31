import { RotateCcw } from 'lucide-react';
import { DemoTag } from '@/components/ui';
import { CRITERIA, MODELS, PRIORITIES, rank, type Rating, RATING, RATINGS } from '@/data/models';
import type { ModelId } from '@/features/business-model/model';
import { useCompare } from '@/store/compare';

/** Darker means more favourable, whichever way the criterion runs. */
const SHADE = ['', 'bg-surface', 'bg-[#f0f3f8]', 'bg-[#dfe6f0]', 'bg-[#c8d4e5]', 'bg-[#aebfd8]'];

export function Comparison({ current, onPick }: { current: ModelId; onPick: (m: ModelId) => void }) {
  const { ratings, weights, setRating, setWeight, setWeights, reset } = useCompare();
  const order = rank(ratings, weights);
  const active = PRIORITIES.find((p) => CRITERIA.every((c) => p.weights[c.id] === weights[c.id]));
  const firsts = PRIORITIES.map((p) => ({ label: p.label, winner: rank(ratings, p.weights)[0].model }));
  const nothing = CRITERIA.every((c) => weights[c.id] === 0);
  const changed = JSON.stringify(ratings) !== JSON.stringify(RATINGS) || active?.id !== 'balanced';
  return (
    <section aria-labelledby="compare-title" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 id="compare-title" className="text-xl font-semibold">Compare the five models</h2>
          <p className="mt-1">No reliable figures exist for most of this, so each cell is a judgement you can change. Say what matters to you and the order follows.</p>
        </div>
        <button type="button" className="btn-line" disabled={!changed} onClick={reset}><RotateCcw size={15} /> Restore judgements</button>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_296px]">
        <div className="scroll-slim panel overflow-x-auto">
          <table className="w-full min-w-[740px] text-sm">
            <caption className="sr-only">Qualitative comparison of five operating models. Every cell can be changed.</caption>
            <thead>
              <tr className="border-b border-line text-left text-[13px]">
                <th scope="col" className="px-4 py-3 font-medium text-quiet">Criterion</th>
                <th scope="col" className="w-28 px-2 py-3 font-medium text-quiet">Importance</th>
                {MODELS.map((m) => <th key={m.id} scope="col" className={`px-1 py-3 font-medium ${m.id === current ? 'text-ink' : 'text-quiet'}`}>{m.short}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {CRITERIA.map((c) => (
                <tr key={c.id}>
                  <th scope="row" className="px-4 py-2 text-left font-normal"><span className="font-medium text-ink">{c.name}</span><span className="block text-xs text-quiet">{c.note}. {c.good === 'low' ? 'Lower' : 'Higher'} is better.</span></th>
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-2"><input type="range" min={0} max={5} step={1} value={weights[c.id]} onChange={(e) => setWeight(c.id, +e.target.value)} aria-label={`Importance of ${c.name.toLowerCase()}`} style={{ '--pos': `${weights[c.id] * 20}%` } as React.CSSProperties} /><span className="w-3 text-ink tabular-nums">{weights[c.id]}</span></div>
                  </td>
                  {MODELS.map((m) => {
                    const r = ratings[m.id][c.id];
                    return (
                      <td key={m.id} className="p-1">
                        <select value={r} onChange={(e) => setRating(m.id, c.id, +e.target.value as Rating)} aria-label={`${c.name}, ${m.name}`} className={`h-9 w-full min-w-[86px] rounded-md border border-line px-1 text-[13px] text-ink hover:border-quiet ${SHADE[c.good === 'high' ? r : 6 - r]}`}>
                          {([1, 2, 3, 4, 5] as const).map((v) => <option key={v} value={v}>{RATING[v]}</option>)}
                        </select>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-line px-4 py-2.5 text-[13px] text-quiet">Darker cells are more favourable. Ratings are relative to each other.</p>
        </div>

        <div className="space-y-5">
          <div className="panel p-5">
            <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Order for your priorities</h3><DemoTag>Judgement</DemoTag></div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {PRIORITIES.map((p) => <button key={p.id} type="button" aria-pressed={active?.id === p.id} onClick={() => setWeights(p.weights)} className={`min-h-8 rounded-md border px-2.5 text-[13px] font-medium ${active?.id === p.id ? 'border-ink bg-ink text-white' : 'border-line-strong text-ink hover:bg-mist'}`}>{p.label}</button>)}
            </div>
            {nothing ? <p className="mt-4 text-sm">Give at least one criterion some importance to see an order.</p> : (
              <ol className="mt-4 space-y-2.5" aria-live="polite">
                {order.map(({ model, score }, i) => (
                  <li key={model.id}>
                    <button type="button" onClick={() => onPick(model.id)} className="block w-full rounded text-left hover:bg-paper">
                      <span className="flex justify-between gap-3 text-sm"><span className={i === 0 ? 'font-semibold text-ink' : 'text-ink'}>{i + 1}. {model.name}</span><span className="tabular-nums">{Math.round(score)}</span></span>
                      <span className="mt-1 block h-2 rounded-full bg-mist"><span className="block h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${score}%` }} /></span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-3 text-[13px] text-quiet">100 would be the best answer on everything you marked as important.</p>
          </div>
          <div className="px-1 text-sm">
            <h3 className="font-semibold">First place depends on the question</h3>
            <dl className="mt-1.5 space-y-1">{firsts.map((f) => <div key={f.label} className="flex justify-between gap-3"><dt>{f.label}</dt><dd className="text-right font-medium text-ink">{f.winner.short}</dd></div>)}</dl>
            <p className="mt-2 text-[13px] text-quiet">A high score is a reason to investigate a model. It does not say a regulator, bank or wallet will allow it.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
