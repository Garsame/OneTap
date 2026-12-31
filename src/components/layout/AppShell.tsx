import { BookOpen, Box, Building2, ChartNoAxesCombined, CircleQuestionMark, Clapperboard, FlaskConical, Landmark, LayoutDashboard, Menu, Network, PanelLeftClose, PanelLeftOpen, Play, Scale, ShieldAlert, Waves, X, type LucideIcon } from 'lucide-react';
import { Fragment, Suspense, useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { isBusy, useSim } from '@/store/simulation';
import { useUi } from '@/store/ui';

export const SECTIONS: { to: string; label: string; icon: LucideIcon; group?: string }[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/film', label: 'Watch the Film', icon: Clapperboard },
  { to: '/infrastructure', label: '3D Infrastructure', icon: Box },
  { to: '/simulator', label: 'Transaction Simulator', icon: Play },
  { to: '/api', label: 'API Architecture', icon: Network },
  { to: '/banking', label: 'Banking Network', icon: Landmark },
  { to: '/liquidity', label: 'Liquidity & Settlement', icon: Waves },
  { to: '/lab', label: 'Business Architecture Lab', icon: FlaskConical, group: 'Laboratory' },
  { to: '/build', label: 'Build Our Own Infrastructure', icon: Building2 },
  { to: '/risk', label: 'Failure & Risk Lab', icon: ShieldAlert },
  { to: '/whatif', label: 'What If?', icon: CircleQuestionMark },
  { to: '/business', label: 'Business Model', icon: ChartNoAxesCombined, group: 'Business and rules' },
  { to: '/regulation', label: 'Regulation & Research', icon: Scale },
  { to: '/docs', label: 'Documentation', icon: BookOpen },
];

const Logo = ({ small }: { small?: boolean }) => (
  <Link to="/" className="flex items-center gap-2.5 rounded-md" aria-label="OneTap overview">
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="7" fill="#101e38" /><path d="M6 12.5h20" stroke="#ec5b0b" strokeWidth="3" strokeLinecap="round" strokeDasharray="5 4.5" /><path d="M6 20.5h20" stroke="#1fb3bf" strokeWidth="4" strokeLinecap="round" /></svg>
    {!small && <span className="text-[19px] font-semibold tracking-[-0.02em] text-ink">OneTap</span>}
  </Link>
);

function Nav({ rail }: { rail?: boolean }) {
  const busy = useSim(isBusy);
  return (
    <nav aria-label="Sections" className="flex flex-col gap-0.5">
      {SECTIONS.map(({ to, label, icon: Icon, group }) => (
        <Fragment key={to}>
        {group && (rail ? <hr className="my-2 border-line" /> : <p className="mt-4 mb-1 px-3 text-xs font-medium text-quiet">{group}</p>)}
        <NavLink
          to={to} end={to === '/'} title={rail ? label : undefined}
          className={({ isActive }) => `group relative flex h-[38px] shrink-0 items-center gap-3 rounded-lg text-sm font-medium transition-colors ${rail ? 'justify-center' : 'px-3'} ${isActive ? 'bg-ink text-white' : 'text-body hover:bg-mist hover:text-ink'}`}
        >
          <Icon size={18} strokeWidth={1.8} aria-hidden className="shrink-0" />
          <span className={rail ? 'sr-only' : 'whitespace-nowrap'}>{label}</span>
          {to === '/simulator' && busy && <span className={`size-2 rounded-full bg-orange ${rail ? 'absolute top-2 right-3' : 'ml-auto'}`} title="A simulation is running"><span className="sr-only">Simulation running</span></span>}
        </NavLink>
        </Fragment>
      ))}
    </nav>
  );
}

const Notice = () => (
  <p className="rounded-lg border border-line bg-paper p-3 text-[13px] leading-snug text-quiet">
    <strong className="font-medium text-ink">Concept demonstration.</strong> All transactions and balances are simulated. OneTap is not connected to any wallet or bank.
  </p>
);

export function AppShell() {
  const { sidebarCollapsed: rail, mobileNavOpen, set } = useUi();
  const { pathname } = useLocation();
  useEffect(() => {
    set({ mobileNavOpen: false, selected: null });
    if (pathname !== '/infrastructure') set({ tourStep: null, lessonStep: null });
    document.getElementById('main')?.scrollTo({ top: 0 });
    const s = SECTIONS.find((x) => (x.to === '/' ? pathname === '/' : pathname.startsWith(x.to)));
    document.title = s && s.to !== '/' ? `${s.label} | OneTap` : 'OneTap infrastructure explorer';
  }, [pathname, set]);
  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') set({ mobileNavOpen: false }); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen, set]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden lg:flex-row">
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }} className="sr-only z-50 rounded-lg bg-ink px-4 py-2 text-white focus:not-sr-only focus:absolute focus:top-3 focus:left-3">Skip to content</a>

      <aside className={`hidden shrink-0 flex-col border-r border-line bg-surface py-4 transition-[width] duration-200 lg:flex ${rail ? 'w-[68px] px-2.5' : 'w-[266px] px-3'}`}>
        <div className={`mb-4 flex items-center ${rail ? 'justify-center' : 'px-2'}`}><Logo small={rail} /></div>
        <div className="scroll-slim -mx-1 min-h-0 flex-1 overflow-y-auto px-1"><Nav rail={rail} /></div>
        <div className="space-y-2 pt-3">
          {!rail && <Notice />}
          <button
            type="button" onClick={() => set({ sidebarCollapsed: !rail })} aria-expanded={!rail} aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`flex h-10 w-full items-center gap-3 rounded-lg text-sm text-quiet hover:bg-mist hover:text-ink ${rail ? 'justify-center' : 'px-3'}`}
          >
            {rail ? <PanelLeftOpen size={18} strokeWidth={1.8} /> : <><PanelLeftClose size={18} strokeWidth={1.8} /> Collapse</>}
          </button>
        </div>
      </aside>

      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-surface px-4 lg:hidden">
        <Logo />
        <button type="button" onClick={() => set({ mobileNavOpen: true })} aria-label="Open menu" aria-expanded={mobileNavOpen} className="grid size-10 place-items-center rounded-lg text-ink hover:bg-mist"><Menu size={22} /></button>
      </div>
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" onClick={() => set({ mobileNavOpen: false })} className="absolute inset-0 bg-ink/40" />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-5 overflow-y-auto bg-surface p-4 shadow-float">
            <div className="flex items-center justify-between pl-2"><Logo /><button type="button" autoFocus onClick={() => set({ mobileNavOpen: false })} aria-label="Close menu" className="grid size-10 place-items-center rounded-lg hover:bg-mist"><X size={20} /></button></div>
            <Nav />
            <div className="mt-auto"><Notice /></div>
          </div>
        </div>
      )}

      <main id="main" tabIndex={-1} className="scroll-slim relative min-h-0 min-w-0 flex-1 overflow-y-auto outline-none">
        <ErrorBoundary
          key={pathname}
          fallback={(reset) => (
            <div className="grid h-full place-items-center p-8 text-center">
              <div><h1 className="text-xl font-semibold">This section could not be shown</h1><p className="mt-1 mb-4">Your simulated data is safe. Try opening it again.</p><button type="button" className="btn-dark" onClick={reset}>Try again</button></div>
            </div>
          )}
        >
          <Suspense fallback={<div className="p-10 text-sm text-quiet" role="status">Loading section</div>}><Outlet /></Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}

/** Standard page frame for the non-3D sections. */
export const Page = ({ children }: { children: React.ReactNode }) => (
  <div className="mx-auto max-w-[1240px] space-y-8 px-4 py-6 sm:px-8 sm:py-9">{children}</div>
);
