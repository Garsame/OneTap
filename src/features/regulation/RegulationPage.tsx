import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { Page } from '@/components/layout/AppShell';
import { Disclosure, PageHeader } from '@/components/ui';
import { ECOSYSTEMS, JURISDICTIONS, LEGAL_FORMS, QUESTIONS, SOURCE_KIND, SOURCES } from '@/data/regulation';
import { QUESTION_STATUS, type QuestionStatus, useResearch } from '@/store/research';

const NUMBER = Object.fromEntries(SOURCES.map((s, i) => [s.id, i + 1]));
const Ref = ({ id }: { id: string }) => (
  <button type="button" onClick={() => document.getElementById(`source-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} aria-label={`Source ${NUMBER[id]}: ${SOURCES[NUMBER[id] - 1].title}`} className="ml-1 inline-grid min-w-5 place-items-center rounded bg-mist px-1 text-[11px] font-medium text-ink hover:bg-line">{NUMBER[id]}</button>
);
const List = ({ items }: { items: string[] }) => <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm marker:text-line-strong">{items.map((x) => <li key={x}>{x}</li>)}</ul>;
const H = ({ children }: { children: React.ReactNode }) => <h4 className="text-[13px] font-medium text-quiet">{children}</h4>;
const MARK: Record<QuestionStatus, string> = { open: 'bg-wait-wash text-wait', asked: 'bg-blue-wash text-blue', answered: 'bg-good-wash text-good' };

function Questions() {
  const { status, notes, setStatus, setNote } = useResearch();
  const answered = QUESTIONS.filter((q) => status[q.id] === 'answered').length;
  return (
    <section aria-labelledby="open-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl"><h2 id="open-title" className="text-xl font-semibold">Open questions</h2><p className="mt-1">These have to be answered by the people named. Track your progress here. It stays in this browser and changes nothing else in the app.</p></div>
        <p className="text-sm"><span className="font-semibold text-ink">{answered}</span> of {QUESTIONS.length} answered</p>
      </div>
      <ol className="panel mt-4 divide-y divide-line">
        {QUESTIONS.map((q) => {
          const s = status[q.id] ?? 'open';
          return (
            <li key={q.id} className="grid gap-x-8 gap-y-3 p-4 md:grid-cols-[minmax(0,1fr)_260px]">
              <div>
                <h3 className="font-medium">{q.ask}</h3>
                <p className="mt-1 text-sm">{q.why}</p>
                <p className="mt-1 text-[13px] text-quiet">Ask: {q.who}. Blocks: {q.blocks.startsWith('A') ? q.blocks[0].toLowerCase() + q.blocks.slice(1) : `models ${q.blocks}`}.</p>
              </div>
              <div className="space-y-2">
                <select aria-label={`Status of: ${q.ask}`} value={s} onChange={(e) => setStatus(q.id, e.target.value as QuestionStatus)} className={`h-9 w-full rounded-lg border border-line px-2.5 text-sm font-medium ${MARK[s]}`}>{(Object.keys(QUESTION_STATUS) as QuestionStatus[]).map((k) => <option key={k} value={k}>{QUESTION_STATUS[k]}</option>)}</select>
                <textarea aria-label={`Notes on: ${q.ask}`} rows={s === 'open' && !notes[q.id] ? 1 : 2} placeholder="Notes" value={notes[q.id] ?? ''} onChange={(e) => setNote(q.id, e.target.value)} className="block w-full resize-y rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-sm text-ink placeholder:text-quiet" />
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function RegulationPage() {
  const [id, setId] = useState(LEGAL_FORMS[0].id);
  const f = LEGAL_FORMS.find((x) => x.id === id)!;
  return (
    <Page>
      <PageHeader title="Regulation & Research" lead="The operating models are not legally equivalent. This page separates what is published from what still has to be asked. It is research, not legal advice." />

      <section aria-labelledby="forms-title">
        <h2 id="forms-title" className="text-xl font-semibold">Five different legal roles</h2>
        <div className="panel mt-4 grid overflow-hidden md:grid-cols-[250px_minmax(0,1fr)]">
          <div role="radiogroup" aria-label="Legal role" className="scroll-slim flex gap-1 overflow-x-auto border-b border-line bg-paper p-2 md:flex-col md:border-r md:border-b-0">
            {LEGAL_FORMS.map((x) => <button key={x.id} type="button" role="radio" aria-checked={x.id === id} onClick={() => setId(x.id)} className={`min-h-10 rounded-lg px-3 text-left text-sm font-medium max-md:whitespace-nowrap ${x.id === id ? 'bg-ink text-white' : 'text-body hover:bg-mist'}`}>{x.name}</button>)}
          </div>
          <div key={id} className="anim-rise p-5 md:min-h-[380px]">
            <h3 className="text-lg font-semibold">{f.name}</h3>
            <p className="mt-0.5">{f.what}</p>
            <div className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <div><H>Can usually</H><List items={f.may} /></div>
              <div><H>Cannot</H><List items={f.mayNot} /></div>
              <div><H>In Somalia</H><p className="mt-1 text-sm">{f.somalia}</p></div>
              <div><H>In Somaliland</H><p className="mt-1 text-sm">{f.somaliland}</p></div>
            </div>
            <p className="mt-5 rounded-lg bg-mist px-4 py-3 text-sm text-ink">{f.onetap}</p>
            <p className="mt-4 text-[13px] text-quiet">Sources{f.sources.map((s) => <Ref key={s} id={s} />)}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="two-title">
        <h2 id="two-title" className="text-xl font-semibold">Two regulators, two wallets</h2>
        <p className="mt-1 max-w-2xl">A licence from one does not authorise anything in the other’s jurisdiction. Nothing found shows the two payment systems working together.</p>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          {JURISDICTIONS.map((j, i) => {
            const e = ECOSYSTEMS[i];
            return (
              <article key={j.name} className="panel divide-y divide-line">
                <div className="p-5">
                  <h3 className="text-lg font-semibold">{j.name}</h3><p className="text-sm text-quiet">{j.regulator}</p>
                  <div className="mt-4 space-y-4"><div><H>Found in the sources</H><List items={j.points} /></div><div><H>Requires confirmation</H><List items={j.unknown} /></div></div>
                </div>
                <div className="p-5">
                  <h3 className="font-semibold">{e.name}</h3><p className="text-sm text-quiet">{e.operator}</p>
                  <div className="mt-4 space-y-4"><div><H>Found in the sources</H><ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm marker:text-line-strong">{e.known.map(([t, s]) => <li key={t}>{t}<Ref id={s} /></li>)}</ul></div><div><H>Requires confirmation</H><List items={e.unknown} /></div></div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <Questions />

      <section aria-labelledby="src-title">
        <h2 id="src-title" className="text-xl font-semibold">Sources</h2>
        <p className="mt-1 max-w-2xl">Checked on 31 December 2026. Official means published by the Central Bank named. It does not mean the rule is still in force.</p>
        <ol className="mt-4 border-b border-line">
          {SOURCES.map((s, i) => (
            <li key={s.id} id={`source-${s.id}`}>
              <Disclosure title={<span className="flex flex-wrap items-baseline gap-x-3"><span className="w-5 text-quiet tabular-nums">{i + 1}</span><span>{s.title}</span><span className="text-[13px] font-normal text-quiet">{SOURCE_KIND[s.kind]}</span></span>}>
                <div className="pl-8 text-sm"><p>{s.publisher}. {s.note}</p>{s.url && <a href={s.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1.5 font-medium text-ink underline">Open the source <ExternalLink size={13} /></a>}</div>
              </Disclosure>
            </li>
          ))}
        </ol>
      </section>
    </Page>
  );
}
