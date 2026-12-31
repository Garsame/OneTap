import { ArrowLeft, ArrowRight, Compass, List as ListIcon, Maximize, Minus, Play, Presentation, Plus, RotateCcw, RotateCw, SquareDashed, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { FlowKey, StatusPill } from '@/components/ui';
import { EvidenceKey, EvidenceMark } from '@/components/ui/Evidence';
import { NODES } from '@/data/nodes';
import { TOUR } from '@/data/tour';
import { useMedia } from '@/hooks/useMedia';
import { currentEvent, isBusy, useSim } from '@/store/simulation';
import { useUi } from '@/store/ui';
import { SceneView } from '@/three/scene/SceneView';
import { hasWebGL } from '@/utils/webgl';
import { Lesson } from './Lesson';
import { NodeInspector } from './NodeInspector';

const LAYER_TITLE = { wallet: 'Wallet networks', information: 'Information layer', funds: 'Funds layer' } as const;

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} aria-label={label} title={label} className="grid size-10 place-items-center text-ink hover:bg-mist">{children}</button>;
}

function CameraControls() {
  const send = useUi((s) => s.send);
  const select = useUi((s) => s.select);
  return (
    <div className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface shadow-soft">
      <IconButton label="Zoom in" onClick={() => send('zoom-in')}><Plus size={18} /></IconButton>
      <IconButton label="Zoom out" onClick={() => send('zoom-out')}><Minus size={18} /></IconButton>
      <IconButton label="Rotate left" onClick={() => send('left')}><RotateCw size={16} /></IconButton>
      <IconButton label="Rotate right" onClick={() => send('right')}><RotateCcw size={16} /></IconButton>
      <IconButton label="View from above" onClick={() => send('top')}><SquareDashed size={17} /></IconButton>
      <IconButton label="Full infrastructure view" onClick={() => { select(null); send('overview'); }}><Maximize size={17} /></IconButton>
    </div>
  );
}

function ComponentList({ onClose }: { onClose: () => void }) {
  const select = useUi((s) => s.select);
  return (
    <div className="anim-rise scroll-slim absolute top-full left-0 z-30 mt-2 max-h-[62vh] w-72 overflow-y-auto rounded-xl border border-line bg-surface p-2 shadow-float">
      {(['wallet', 'information', 'funds'] as const).map((layer) => (
        <div key={layer} className="mb-1">
          <h3 className="px-2.5 pt-2 pb-1 text-[13px] font-medium text-quiet">{LAYER_TITLE[layer]}</h3>
          {NODES.filter((n) => n.layer === layer).map((n) => (
            <button key={n.id} type="button" onClick={() => { select(n.id); onClose(); }} className="flex min-h-9 w-full items-center gap-2 rounded-md px-2.5 py-1 text-left text-sm text-ink hover:bg-mist">
              <EvidenceMark evidence={n.evidence} size={10} />{n.name}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function TourCard({ step }: { step: number }) {
  const set = useUi((s) => s.set);
  const stop = TOUR[step];
  const last = step === TOUR.length - 1;
  const go = (n: number) => set({ tourStep: n < 0 ? 0 : n });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set({ tourStep: null });
      if (e.key === 'ArrowRight' && !last) set({ tourStep: step + 1 });
      if (e.key === 'ArrowLeft' && step > 0) set({ tourStep: step - 1 });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, last, set]);
  return (
    <section aria-label="Guided tour" aria-live="polite" className="w-full max-w-[560px] rounded-xl bg-panel p-5 text-panel-text shadow-float">
      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-1.5" role="group" aria-label={`Stop ${step + 1} of ${TOUR.length}`}>
          {TOUR.map((t, i) => (
            <button key={t.title} type="button" onClick={() => go(i)} aria-label={`Go to ${t.title}`} aria-current={i === step || undefined} className="group py-2"><span className={`block h-1 rounded-full transition-all ${i === step ? 'w-7 bg-white' : 'w-4 bg-panel-line group-hover:bg-panel-quiet'}`} /></button>
          ))}
        </div>
        <button type="button" onClick={() => set({ tourStep: null })} className="flex min-h-8 items-center gap-1 rounded-md px-2 text-[13px] text-panel-text hover:bg-panel-raised hover:text-white">Skip tour <X size={14} /></button>
      </div>
      <h2 className="mt-2 text-lg font-semibold text-white">{stop.title}</h2>
      <p className="mt-1 min-h-[4.6em] text-[15px]">{stop.body}</p>
      <div className="mt-4 flex justify-between gap-2">
        <button type="button" className="btn-panel" disabled={step === 0} onClick={() => go(step - 1)}><ArrowLeft size={16} /> Back</button>
        {last ? (
          <div className="flex gap-2">
            <Link to="/business" className="btn-panel max-sm:hidden">Open business model</Link>
            <button type="button" className="btn-primary" onClick={() => set({ tourStep: null })}>Explore freely</button>
          </div>
        ) : (
          <button type="button" className="btn-primary" onClick={() => go(step + 1)}>Next <ArrowRight size={16} /></button>
        )}
      </div>
    </section>
  );
}

export default function InfrastructurePage() {
  const { selected, tourStep, lessonStep, showInfo, showFunds, set, send } = useUi();
  const active = useSim((s) => s.active);
  const run = useSim((s) => s.run);
  const busy = useSim(isBusy);
  const event = currentEvent(active);
  const wide = useMedia('(min-width: 900px)');
  const [list, setList] = useState(false);
  const [params, setParams] = useSearchParams();
  const touring = tourStep !== null;

  useEffect(() => {
    if (!params.has('tour') && !params.has('lesson')) return;
    set(params.has('lesson') ? { lessonStep: 0, tourStep: null, selected: null } : { tourStep: 0, selected: null });
    setParams({}, { replace: true });
  }, [params, set, setParams]);

  const inspecting = selected && !touring;
  const inset = { right: inspecting && wide ? 404 : 0, bottom: inspecting && !wide ? 300 : touring ? (wide ? 150 : 250) : 0 };

  if (lessonStep !== null) return <Lesson step={lessonStep} />;

  return (
    <div className="relative h-full min-h-[480px] overflow-hidden">
      <h1 className="sr-only">3D infrastructure explorer</h1>
      <div className="absolute inset-0"><SceneView inset={inset} compact={!wide} /></div>

      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start gap-2 sm:inset-x-4 sm:top-4 [&>*]:pointer-events-auto">
        <div className="relative">
          <button type="button" className="btn-line shadow-soft" aria-expanded={list} onClick={() => setList(!list)}><ListIcon size={16} /> Components</button>
          {list && <><button type="button" aria-label="Close component list" className="fixed inset-0 z-20 cursor-default" onClick={() => setList(false)} /><ComponentList onClose={() => setList(false)} /></>}
        </div>
        {!touring && <button type="button" className="btn-primary shadow-soft" onClick={() => set({ lessonStep: 0, selected: null })}><Presentation size={16} /> Show step by step</button>}
        {!touring && <button type="button" className="btn-line shadow-soft" onClick={() => set({ tourStep: 0, selected: null })}><Compass size={16} /> Guided tour</button>}
        {!touring && !busy && <button type="button" className="btn-line shadow-soft max-sm:hidden" onClick={() => { set({ selected: null }); run(); }}><Play size={15} /> Play a transfer</button>}
        <div className="flex overflow-hidden rounded-lg border border-line-strong bg-surface shadow-soft" role="group" aria-label="Visible layers">
          {([['showInfo', showInfo, 'Information', 'h-0.5 bg-orange'], ['showFunds', showFunds, 'Funds', 'h-1.5 rounded-full bg-teal']] as const).map(([key, on, label, mark]) => (
            <button key={key} type="button" aria-pressed={on} onClick={() => set({ [key]: !on })} className={`flex h-10 items-center gap-2 px-3 text-sm font-medium not-first:border-l not-first:border-line hover:bg-mist ${on ? 'text-ink' : 'text-quiet line-through'}`}>
              <span aria-hidden className={`w-4 ${mark} ${on ? '' : 'opacity-30'}`} />{label}
            </button>
          ))}
        </div>
        {active && event && !touring && (
          <Link to="/simulator" className="flex min-h-10 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm shadow-soft hover:bg-mist">
            <StatusPill status={event.status} duplicate={event.outcome === 'duplicate'} /><span className="max-w-56 truncate text-ink max-md:hidden">{event.title}</span>
          </Link>
        )}
      </div>

      {hasWebGL() && (
        <div className={`absolute left-3 z-10 sm:left-4 ${wide ? 'top-1/2 -translate-y-1/2' : inspecting ? 'hidden' : 'top-32 sm:top-20'}`}><CameraControls /></div>
      )}

      {!touring && (wide || !inspecting) && (
        <div className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-1.5rem)] space-y-2 rounded-xl border border-line bg-surface/95 px-4 py-3 shadow-soft sm:bottom-4 sm:left-4">
          <FlowKey />
          <EvidenceKey />
          {hasWebGL() && (
            <p className="flex flex-wrap items-center gap-x-3 border-t border-line pt-2 text-[13px] text-quiet">
              {wide ? 'Drag to rotate, scroll to zoom, right-drag to pan, click to inspect.' : 'Drag to rotate, pinch to zoom, two fingers to pan, tap to inspect.'}
              <button type="button" onClick={() => send('reset')} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">Reset camera</button>
            </p>
          )}
        </div>
      )}

      {inspecting && (
        <div className={wide ? 'absolute top-4 right-4 bottom-4 z-20 w-[388px]' : 'absolute inset-x-3 bottom-3 z-20 h-[min(54%,460px)]'}><NodeInspector key={selected} id={selected} /></div>
      )}
      {touring && <div className="absolute inset-x-3 bottom-3 z-20 flex justify-center sm:bottom-5"><TourCard step={tourStep} /></div>}
    </div>
  );
}
