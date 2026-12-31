import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Page } from '@/components/layout/AppShell';
import { Disclosure, PageHeader } from '@/components/ui';
import { EvidenceMark } from '@/components/ui/Evidence';
import { DOCS } from '@/data/docs';
import { EVIDENCE, type Evidence } from '@/data/status';

const RELATED: Record<string, [string, string]> = {
  'how-the-bridge-works': ['/infrastructure', 'See it in 3D'],
  'role-of-apis': ['/api', 'Open API architecture'],
  'role-of-banks': ['/banking', 'Open banking network'],
  liquidity: ['/liquidity', 'Try the two drawers'],
  settlement: ['/liquidity', 'Settle a simulated balance'],
  'transaction-processing': ['/simulator', 'Run a transfer'],
  'failure-handling': ['/simulator', 'Simulate a failure'],
};

export default function DocsPage() {
  const { section } = useParams();
  const navigate = useNavigate();
  useEffect(() => {
    if (!section) return;
    const el = document.getElementById(section);
    // After the shell has reset the scroll position for the new route.
    const t = setTimeout(() => el?.scrollIntoView({ block: 'start' }), 0);
    return () => clearTimeout(t);
  }, [section]);
  return (
    <Page>
      <PageHeader title="Documentation" lead="The ideas behind OneTap in plain language. Open the sections marked with an arrow for technical detail." />
      <div className="grid gap-10 lg:grid-cols-[230px_minmax(0,1fr)]">
        <nav aria-label="Documentation contents" className="self-start lg:sticky lg:top-8">
          <ul className="space-y-0.5">
            {DOCS.map((d) => (
              <li key={d.id}>
                <Link to={`/docs/${d.id}`} aria-current={section === d.id ? 'location' : undefined} onClick={(e) => { if (section === d.id) { e.preventDefault(); document.getElementById(d.id)?.scrollIntoView({ block: 'start' }); } }} className={`block rounded-md px-3 py-1.5 text-sm ${section === d.id ? 'bg-ink font-medium text-white' : 'text-body hover:bg-mist hover:text-ink'}`}>{d.title}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="max-w-[720px] min-w-0">
          <dl className="mb-10 space-y-2 rounded-xl border border-line bg-surface p-5 text-sm">
            {(Object.keys(EVIDENCE) as Evidence[]).map((e) => (
              <div key={e} className="grid gap-x-4 sm:grid-cols-[250px_1fr]"><dt className="flex items-center gap-2 font-medium text-ink"><EvidenceMark evidence={e} />{EVIDENCE[e].label}</dt><dd>{EVIDENCE[e].meaning}</dd></div>
            ))}
          </dl>
          {DOCS.map((d) => (
            <section key={d.id} id={d.id} className="scroll-mt-6 pb-11">
              <h2 className="text-[22px] font-semibold tracking-[-0.01em]">{d.title}</h2>
              <div className="mt-2.5 space-y-3 text-base">{d.body}</div>
              {d.technical && <div className="mt-5 border-b border-line">{d.technical.map((t) => <Disclosure key={t.title} title={t.title}><div className="text-[15px]">{t.body}</div></Disclosure>)}</div>}
              {RELATED[d.id] && <button type="button" onClick={() => navigate(RELATED[d.id][0])} className="btn-line mt-4">{RELATED[d.id][1]}</button>}
            </section>
          ))}
          <section className="border-t border-line pt-7 text-sm">
            <h2 className="text-base font-semibold">Sources</h2>
            <p className="mt-1.5">Research 110 (4 November 2026) is the reference for every relationship shown as confirmed. It lists the Central Bank of Somalia’s mobile money regulation and SIPS launch release, operator announcements, GSMA material on ZAAD’s supervision and press coverage among its sources. Part of its evidence on Somaliland’s payment system is an opinion article.</p>
          </section>
        </div>
      </div>
    </Page>
  );
}
