import { ChevronLeft, ChevronRight, Expand, ExternalLink, Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { shownAt, LENGTH, PEOPLE, sceneAt, SCENES, STARTS, type Transfer, TRANSFERS, wallet, WALLETS } from '@/film/data';
import { fadeAt } from '@/film/camera';
import type { Player } from '@/film/Stage';
import { drawSign } from '@/film/screens';
import { Voice } from '@/film/voice';
import { useReducedMotion } from '@/hooks/useMedia';
import { hasWebGL } from '@/utils/webgl';

// Signs in the film are drawn once, so the typeface has to be there first. Three seconds is the most we wait for it.
const lettering = () => Promise.race([document.fonts?.load('600 40px "IBM Plex Sans Variable"'), new Promise((r) => setTimeout(r, 3000))]).catch(() => undefined);
const Stage = lazy(() => Promise.all([import('@/film/Stage'), lettering()]).then(([m]) => m));
// Browsers allow sound once the visitor has clicked something. Until then the film waits for a click.
const maySound = () => navigator.userActivation?.hasBeenActive ?? false;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The story as words, for browsers that cannot draw 3D. */
const Storyboard = () => (
  <div className="scroll-slim h-full overflow-y-auto bg-panel p-5 text-white sm:p-8">
    <p className="text-sm text-panel-text">3D is not available in this browser, so here is the story in words. Turn on hardware acceleration to watch the film.</p>
    <ol className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{SCENES.map((s, i) => <li key={s.id}><h2 className="font-semibold text-white">{i + 1}. {s.title}</h2>{s.captions.map((c) => <p key={c.at} className="mt-1 text-[15px] text-panel-text">{c.text}</p>)}</li>)}</ol>
  </div>
);

function Film() {
  const [params] = useSearchParams();
  const still = useReducedMotion();
  const from = Number(params.get('t')) || 0;
  const player = useRef<Player>({ t: Math.min(LENGTH, Math.max(0, from)), playing: !still && !params.has('t') && maySound(), voice: new Voice() });
  const [fresh, setFresh] = useState(!player.current.playing);
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(player.current.playing);
  const [index, setIndex] = useState(sceneAt(from).index);
  const [caption, setCaption] = useState(() => { const { scene, local } = sceneAt(from); return shownAt(scene, local); });
  const [waiting, setWaiting] = useState(true);
  const invalidator = useRef(() => {});
  const root = useRef<HTMLDivElement>(null), fade = useRef<HTMLDivElement>(null), bars = useRef<(HTMLSpanElement | null)[]>([]), time = useRef<HTMLSpanElement>(null);
  const ended = index === SCENES.length - 1 && !playing && player.current.t >= LENGTH - 0.05;

  const onTick = useCallback((t: number) => {
    const { index: i, scene, local } = sceneAt(t);
    setIndex(i); setCaption(shownAt(scene, local));
    if (fade.current) fade.current.style.opacity = String(fadeAt(t));
    bars.current.forEach((b, n) => { if (b) b.style.width = `${n < i ? 100 : n > i ? 0 : (local / scene.seconds) * 100}%`; });
    if (time.current) time.current.textContent = `${clock(t)} / ${clock(LENGTH)}`;
    if (!player.current.playing) setPlaying(false);
  }, []);
  const play = (on: boolean) => { if (on && player.current.t >= LENGTH - 0.05) player.current.t = 0; player.current.playing = on; setPlaying(on); if (on) { setFresh(false); void player.current.voice?.start(); } else player.current.voice?.stop(); };
  const sound = () => { player.current.voice?.mute(!muted); setMuted(!muted); };
  const seek = (t: number) => { player.current.voice?.stop(); player.current.t = Math.min(LENGTH - 0.02, Math.max(0, t)); onTick(player.current.t); invalidator.current(); };
  const jump = (step: number) => {
    const { index: i, local } = sceneAt(player.current.t);
    // Back returns to the start of this scene first, as people expect from a video player.
    const n = step < 0 && local > 2 ? i : i + step;
    if (n >= SCENES.length) return;
    // While paused, land a little way in, past the fade.
    seek(STARTS[Math.max(0, n)] + (player.current.playing ? 0.02 : 0.7));
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(el.tagName)) return;
      if (e.key === ' ' && !/BUTTON|A|SUMMARY/.test(el.tagName)) { e.preventDefault(); play(!player.current.playing); }
      if (e.key === 'm' || e.key === 'M') sound();
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); jump(1); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); jump(-1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  useEffect(() => { const { voice, playing: on } = player.current; if (on) void voice?.start(); return () => voice?.dispose(); }, []);
  // A film nobody can see should not run on.
  useEffect(() => { const f = () => { if (document.hidden) play(false); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); });

  const round = 'grid size-11 shrink-0 place-items-center rounded-full text-white transition-colors hover:bg-white/15 disabled:opacity-40';
  return (
    <div ref={root} className="relative h-full overflow-hidden bg-[#0f1c34] select-none">
      <button type="button" tabIndex={-1} aria-hidden onClick={() => play(!playing)} className="absolute inset-0 cursor-default">
        <Suspense fallback={null}><Stage player={player} playing={playing} onTick={onTick} onWait={setWaiting} invalidator={invalidator} /></Suspense>
      </button>
      <div ref={fade} className="pointer-events-none absolute inset-0 bg-[#0f1c34]" style={{ opacity: 0 }} />
      {waiting && <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center bg-[#0f1c34] text-[17px] text-white">Preparing the scene</div>}

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 sm:p-5">
        <h2 className="rounded-lg bg-[#0f1c34]/80 px-3.5 py-2 text-[15px] font-semibold text-white sm:text-[17px]">{index + 1}. {SCENES[index].title}</h2>
        <p className="shrink-0 rounded-lg bg-[#0f1c34]/80 px-3 py-2 text-[13px] text-white sm:text-sm">Simulation</p>
      </div>

      {fresh && !waiting && <div className="pointer-events-none absolute inset-0 grid place-items-center pb-24"><button type="button" onClick={() => play(true)} className="pointer-events-auto flex items-center gap-3 rounded-full bg-orange py-3.5 pr-7 pl-5 text-[19px] font-semibold text-white shadow-lg transition-colors hover:bg-orange-deep"><Play size={26} fill="currentColor" />Watch with sound</button></div>}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0f1c34] from-35% via-[#0f1c34]/75 to-transparent px-3 pt-20 pb-3 sm:px-6 sm:pb-4">
        <p aria-live="polite" className="mx-auto flex min-h-[4.2em] max-w-[1000px] items-end justify-center text-center text-[19px] leading-snug font-medium text-balance text-white sm:min-h-[2.8em] sm:text-[27px]"><span key={caption} className="anim-rise">{caption}</span></p>
        <div className="pointer-events-auto mx-auto mt-3 max-w-[1100px]">
          <div className="flex gap-1" role="group" aria-label="Scenes">
            {SCENES.map((s, i) => (
              <button key={s.id} type="button" aria-label={`Scene ${i + 1}: ${s.title}`} title={`${i + 1}. ${s.title}`} aria-current={i === index ? 'step' : undefined} style={{ flexGrow: s.seconds }} onClick={() => seek(STARTS[i] + (player.current.playing ? 0.02 : 0.7))} className="group basis-0 py-2.5">
                <span className="block h-1.5 overflow-hidden rounded-full bg-white/30 group-hover:bg-white/50"><span ref={(e) => { bars.current[i] = e; }} className="block h-full rounded-full bg-orange" style={{ width: i < index ? '100%' : 0 }} /></span>
              </button>
            ))}
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span ref={time} className="w-24 text-sm text-white tabular-nums max-sm:w-[88px] max-sm:text-[13px]">{clock(from)} / {clock(LENGTH)}</span>
            <div className="flex items-center gap-2">
              <button type="button" className={round} aria-label="Previous scene" title="Previous scene" onClick={() => jump(-1)}><ChevronLeft size={24} /></button>
              <button type="button" aria-label={ended ? 'Watch again' : playing ? 'Pause' : 'Play'} title={ended ? 'Watch again' : playing ? 'Pause' : 'Play'} onClick={() => play(!playing)} className="grid size-13 place-items-center rounded-full bg-orange text-white transition-colors hover:bg-orange-deep">{ended ? <RotateCcw size={22} /> : playing ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-0.5" />}</button>
              <button type="button" className={round} aria-label="Next scene" title="Next scene" disabled={index === SCENES.length - 1} onClick={() => jump(1)}><ChevronRight size={24} /></button>
            </div>
            <span className="flex w-24 justify-end max-sm:w-[88px]"><button type="button" className={round} aria-label={muted ? 'Turn sound on' : 'Turn sound off'} title={muted ? 'Turn sound on (M)' : 'Turn sound off (M)'} onClick={sound}>{muted ? <VolumeX size={21} /> : <Volume2 size={21} />}</button>{document.fullscreenEnabled && <button type="button" className={round} aria-label="Full screen" title="Full screen" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void root.current?.requestFullscreen(); }}><Expand size={20} /></button>}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Sign({ id }: { id: (typeof WALLETS)[number]['id'] }) {
  return <canvas width={88} height={88} aria-hidden className="size-11 shrink-0" ref={(el) => { const c = el?.getContext('2d'); if (c) { c.clearRect(0, 0, 88, 88); drawSign(c, id, 44, 44, 42); } }} />;
}

export default function FilmPage() {
  return (
    <>
      <h1 className="sr-only">Film: sending money between Somali wallets</h1>
      <div className="h-full min-h-[480px]">{hasWebGL() ? <ErrorBoundary fallback={() => <Storyboard />}><Film /></ErrorBoundary> : <Storyboard />}</div>
      <section className="mx-auto max-w-[1240px] px-4 py-8 sm:px-8 sm:py-10">
        <h2 className="text-[22px] font-semibold">What is real and what is proposed</h2>
        <p className="mt-1.5 max-w-3xl">The seven wallets are real services. The people, numbers, balances and phone screens in the film are invented, and the voices are made by a computer. The signs and buildings are our own drawings, not the companies’ logos or offices. No transfer in the film works through OneTap today.</p>
        <div className="mt-6 grid gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div>
            <h3 className="font-semibold">The seven wallets</h3>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {WALLETS.map((w) => (
                <li key={w.id} className="flex gap-4 py-3.5">
                  <Sign id={w.id} />
                  <div className="min-w-0"><p className="font-semibold text-ink">{w.name}<span className="font-normal text-quiet">, {w.operator}</span></p><p className="text-sm">{w.found} <a href={w.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink">{w.source.label}<ExternalLink size={12} aria-hidden /></a></p><p className="mt-0.5 text-sm text-quiet">In the film: {w.landmark.charAt(0).toLowerCase() + w.landmark.slice(1)}.</p></div>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="font-semibold">The four transfers</h3>
            <ul className="mt-2 divide-y divide-line border-y border-line">
              {(Object.values(TRANSFERS) as Transfer[]).map((t) => (
                <li key={t.from + t.to} className="flex flex-wrap items-center justify-between gap-2 py-3.5"><span className="font-medium text-ink">{wallet(PEOPLE[t.from].wallet).name} to {wallet(PEOPLE[t.to].wallet).name}</span><span className="rounded-md border border-dashed border-line-strong px-2 py-0.5 text-[13px]">Proposed, not verified</span></li>
              ))}
            </ul>
            <h3 className="mt-7 font-semibold">What must be agreed first</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>Each company must agree to collect from its customers and to pay them when OneTap asks.</li>
              <li>Each side needs money waiting, held by a licensed partner, so it can pay at once.</li>
              <li>Regulators in Somalia, Somaliland and Puntland may each have their own rules. This needs confirmation.</li>
              <li>USSD access and fingerprint approval need each company’s support. In the film they show the idea only.</li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
