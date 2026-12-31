import { Fingerprint, type LucideIcon, Bell, BookText, ListChecks, Play, Route, Square, DoorOpen } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Page } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/ui';
import { EvidenceBadge } from '@/components/ui/Evidence';
import { MessageView } from '@/components/ui/Json';
import { MODULES } from '@/data/modules';
import type { NodeId, ScenarioId } from '@/simulation/engine/types';
import { isBusy, useSim } from '@/store/simulation';

const ICONS: Partial<Record<NodeId, LucideIcon>> = { gateway: DoorOpen, auth: Fingerprint, validator: ListChecks, routing: Route, ledger: BookText, notify: Bell };

const List = ({ title, items }: { title: string; items: string[] }) => (
  <div>
    <h3 className="text-sm font-semibold">{title}</h3>
    <ul className="mt-1.5 space-y-1 text-sm">{items.map((i) => <li key={i} className="relative pl-3.5 before:absolute before:top-[0.65em] before:left-0 before:size-1 before:rounded-full before:bg-quiet">{i}</li>)}</ul>
  </div>
);

function ModuleButton({ index, selected, tracing, onSelect, below }: { index: number; selected: boolean; tracing: boolean; onSelect: () => void; below?: boolean }) {
  const m = MODULES[index];
  const Icon = ICONS[m.id]!;
  const line = (
    <svg aria-hidden className="mx-auto hidden h-9 w-4 md:block" viewBox="0 0 16 36"><path d="M8 0v36" stroke="var(--color-orange)" strokeWidth={tracing ? 4 : 2} className={tracing ? 'flow' : ''} opacity={tracing ? 1 : 0.55} /></svg>
  );
  return (
    <div>
      {below && line}
      <button
        type="button" onClick={onSelect} aria-pressed={selected}
        className={`flex h-full min-h-[104px] w-full flex-col items-start gap-2 rounded-xl border p-4 text-left transition-colors md:h-[104px] ${selected ? 'border-ink bg-ink text-panel-text' : 'border-line-strong bg-surface hover:border-ink'} ${tracing ? 'ring-3 ring-orange/50' : ''}`}
      >
        <span className={`flex items-center gap-2.5 font-semibold ${selected ? 'text-white' : 'text-ink'}`}><Icon size={18} strokeWidth={1.9} aria-hidden className="shrink-0" />{m.name}</span>
        <span className="text-[13px] leading-snug">{m.summary}</span>
      </button>
      {!below && line}
    </div>
  );
}

export default function ApiPage() {
  const [index, setIndex] = useState(0);
  const [trace, setTrace] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const setDraft = useSim((s) => s.setDraft);
  const busy = useSim(isBusy);
  const navigate = useNavigate();
  const m = MODULES[index];

  useEffect(() => {
    if (trace === null) return;
    timer.current = setTimeout(() => {
      if (trace === MODULES.length - 1) { setTrace(null); return; }
      setTrace(trace + 1);
      setIndex(trace + 1);
    }, 1700);
    return () => clearTimeout(timer.current);
  }, [trace]);

  const pick = (i: number) => { setTrace(null); setIndex(i); };
  const tryScenario = (scenario: ScenarioId) => { setDraft({ scenario }); navigate('/simulator'); };

  return (
    <Page>
      <PageHeader title="API architecture" lead="The six modules a OneTap service would need, and how they pass a request along. These are proposed components, not live integrations.">
        <EvidenceBadge evidence="proposed" />
        <button type="button" className="btn-dark" onClick={() => { if (trace !== null) setTrace(null); else { setIndex(0); setTrace(0); } }}>
          {trace === null ? <><Play size={15} fill="currentColor" /> Trace a request</> : <><Square size={14} fill="currentColor" /> Stop trace</>}
        </button>
      </PageHeader>

      <section aria-label="Module map">
        <div className="grid gap-3 md:grid-cols-3 md:gap-x-5 md:gap-y-0">
          {[0, 1, 2].map((i) => <ModuleButton key={i} index={i} selected={index === i} tracing={trace === i} onSelect={() => pick(i)} />)}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-lg bg-panel px-5 py-3.5 text-sm text-panel-text md:col-span-3">
            <span><strong className="font-semibold text-white">OneTap Core</strong> connects the modules and decides the next step</span>
            <span className="min-h-[1.5em] text-white" aria-live="polite">{trace !== null ? `${trace + 1}. ${MODULES[trace].trace}` : 'Messages only. No funds pass through here.'}</span>
          </div>
          {[3, 4, 5].map((i) => <ModuleButton key={i} index={i} below selected={index === i} tracing={trace === i} onSelect={() => pick(i)} />)}
        </div>
      </section>

      <section aria-label={`${m.name} details`} className="panel p-6 sm:p-7">
        <div key={m.id} className="anim-rise">
          <h2 className="text-xl font-semibold">{m.name}</h2>
          <p className="mt-1 max-w-3xl">{m.what}</p>
          <div className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-3">
            <List title="Input data" items={m.input} />
            <List title="Output data" items={m.output} />
            <List title="Dependencies" items={m.dependsOn} />
          </div>
          <div className="mt-7 grid gap-x-10 gap-y-7 border-t border-line pt-6 lg:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold">Possible errors</h3>
              <ul className="mt-2 divide-y divide-line">
                {m.errors.map((e) => (
                  <li key={e.name} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                    <span><span className="font-medium text-ink">{e.name}.</span> {e.meaning}</span>
                    {e.scenario && <button type="button" disabled={busy} onClick={() => tryScenario(e.scenario!)} className="btn-line min-h-8 shrink-0 px-2.5 text-[13px]">Simulate</button>}
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-semibold">How it communicates</h3>
                <dl className="mt-2 space-y-2 text-sm">{m.talksTo.map((t) => <div key={t.module}><dt className="inline font-medium text-ink">{t.module}: </dt><dd className="inline">{t.how}</dd></div>)}</dl>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold">Example message <span className="font-normal text-quiet">(illustrative format, no endpoint exists)</span></h3>
                <MessageView {...m.message} />
              </div>
            </div>
          </div>
        </div>
      </section>
    </Page>
  );
}
