import { ArrowLeft, ArrowRight, ArrowRightLeft, Expand, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { lessonFrames, lessonSteps, type Moving, poseOf, type Side2 } from '@/data/lesson';
import { useMedia } from '@/hooks/useMedia';
import type { Direction } from '@/simulation/engine/types';
import { useUi } from '@/store/ui';
import { BASE, type SceneData } from '@/three/scene/useSceneState';
import { SceneView } from '@/three/scene/SceneView';
import { DemoPhone } from './DemoPhone';

const AUTO_MS = 9000;
function MovingNow({ what }: { what: Moving }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-white">
      <span className="text-panel-quiet">Moving now:</span>
      {what === 'nothing' && <span>Nothing yet</span>}
      {(what === 'message' || what === 'both') && <span className="flex items-center gap-2"><svg width="26" height="8" aria-hidden><path d="M1 4h24" stroke="#ff8a4c" strokeWidth="2.5" strokeDasharray="5 3" /></svg>A message</span>}
      {(what === 'money' || what === 'both') && <span className="flex items-center gap-2"><svg width="26" height="8" aria-hidden><path d="M3 4h20" stroke="#35c4cf" strokeWidth="6" strokeLinecap="round" /></svg>Money</span>}
    </p>
  );
}

/** One transfer, told slowly enough to explain to a class: the sender's phone, the system, the friend's phone. */
export function Lesson({ step }: { step: number }) {
  const set = useUi((s) => s.set);
  const [direction, setDirection] = useState<Direction>('EVC_TO_ZAAD');
  const [auto, setAuto] = useState(false);
  const roomy = useMedia('(min-width: 1080px)');
  const root = useRef<HTMLDivElement>(null);
  const steps = useMemo(() => lessonSteps(direction), [direction]);
  const frames = useMemo(() => lessonFrames(direction), [direction]);
  const s = steps[step];
  const last = step === steps.length - 1;
  const data = useMemo<SceneData>(() => ({ scene: BASE, direction, event: frames[step].event, world: frames[step].world, done: false, pose: poseOf(steps[step].focus, direction) }), [direction, frames, step, steps]);
  const from: Side2 = direction === 'EVC_TO_ZAAD' ? 'evc' : 'zaad';
  const to: Side2 = from === 'evc' ? 'zaad' : 'evc';
  const go = (n: number) => set({ lessonStep: Math.min(steps.length - 1, Math.max(0, n)), selected: null });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) set({ lessonStep: null });
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { setAuto(false); go(step + 1); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { setAuto(false); go(step - 1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => {
    if (!auto) return;
    if (last) { setAuto(false); return; }
    const t = setTimeout(() => go(step + 1), AUTO_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, step, last]);

  const phone = (role: 'sender' | 'recipient') => <DemoPhone key={`${role}-${direction}`} role={role} side={role === 'sender' ? from : to} screen={s[role]} active={s.spotlight === role} />;
  return (
    <div ref={root} className="flex h-full min-h-[600px] flex-col bg-[#f4f3f0]">
      <h1 className="sr-only">One transfer, step by step</h1>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2 sm:px-4">
        <button type="button" className="btn-line min-h-9 px-3" onClick={() => { setAuto(false); set({ lessonStep: 0 }); setDirection(direction === 'EVC_TO_ZAAD' ? 'ZAAD_TO_EVC' : 'EVC_TO_ZAAD'); }}><ArrowRightLeft size={15} /> {from === 'evc' ? 'EVC Plus to ZAAD' : 'ZAAD to EVC Plus'}</button>
        <div className="flex gap-1">
          {document.fullscreenEnabled && <button type="button" className="btn-ghost min-h-9 max-sm:hidden" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void root.current?.requestFullscreen(); }}><Expand size={15} /> Full screen</button>}
          <button type="button" className="btn-ghost min-h-9" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); set({ lessonStep: null }); }}><X size={16} /> Close</button>
        </div>
      </div>

      <div className={`relative min-h-0 flex-1 overflow-hidden ${roomy ? 'grid grid-cols-[256px_minmax(0,1fr)_256px]' : ''}`}>
        {roomy && <div className="grid place-items-center overflow-hidden">{phone('sender')}</div>}
        <div className={roomy ? 'relative my-3 min-w-0 overflow-hidden rounded-xl border border-line' : 'absolute inset-0'}><SceneView compact data={data} /></div>
        {roomy && <div className="grid place-items-center overflow-hidden">{phone('recipient')}</div>}
        {!roomy && s.spotlight && <div key={s.spotlight} className="anim-rise absolute inset-0 grid place-items-center overflow-y-auto bg-[#f4f3f0]/85 py-2">{phone(s.spotlight)}</div>}
      </div>

      <section aria-live="polite" className="shrink-0 bg-panel px-4 py-4 text-panel-text sm:px-6">
        <div className="mx-auto grid max-w-[1180px] items-end gap-x-10 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto]">
          <div key={step} className="anim-rise md:min-h-[158px]">
            <p className="text-[15px]">Step {step + 1} of {steps.length}</p>
            <h2 className="mt-0.5 text-[22px] leading-tight font-semibold text-white">{s.title}</h2>
            <p className="mt-1.5 max-w-3xl text-[17px] leading-snug text-white">{s.body}</p>
            {s.note && <p className="mt-1.5 max-w-3xl text-sm">{s.note}</p>}
          </div>
          <div className="space-y-3 md:w-[320px]">
            <MovingNow what={s.moving} />
            <div className="flex gap-1" role="group" aria-label="Steps">
              {steps.map((x, i) => <button key={x.title} type="button" aria-label={`Step ${i + 1}: ${x.title}`} title={x.title} aria-current={i === step ? 'step' : undefined} onClick={() => { setAuto(false); go(i); }} className="group flex-1 py-2"><span className={`block h-1.5 rounded-full ${i <= step ? 'bg-white' : 'bg-panel-line group-hover:bg-panel-quiet'}`} /></button>)}
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn-panel px-3" disabled={step === 0} onClick={() => { setAuto(false); go(step - 1); }}><ArrowLeft size={16} /> Back</button>
              {!last && <button type="button" className="btn-panel px-3" onClick={() => setAuto(!auto)}>{auto ? <Pause size={15} /> : <Play size={15} />}{auto ? 'Pause' : 'Auto'}</button>}
              {last ? <button type="button" className="btn-primary flex-1" onClick={() => go(0)}><RotateCcw size={15} /> Start again</button> : <button type="button" className="btn-primary flex-1" onClick={() => { setAuto(false); go(step + 1); }}>Next step <ArrowRight size={16} /></button>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
