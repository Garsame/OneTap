import { useState } from 'react';
import { Page } from '@/components/layout/AppShell';
import { FlowKey, PageHeader } from '@/components/ui';
import { EvidenceBadge, EvidenceMark } from '@/components/ui/Evidence';
import { INSTITUTIONS, type Institution, type InstitutionId, LINKS } from '@/data/banking';
import { EVIDENCE, type Evidence } from '@/data/status';

const BY_ID = Object.fromEntries(INSTITUTIONS.map((i) => [i.id, i])) as Record<InstitutionId, Institution>;
const DASH: Record<Evidence, string | undefined> = { confirmed: undefined, proposed: '11 6', unverified: '2 7' };
const W = 176;
const H = 58;

function linkPath(a: Institution, b: Institution) {
  // OneTap sits outside both jurisdictions, so its line drops down between them.
  if (a.id === 'onetap') return `M${a.x} ${a.y + H / 2} C${a.x} ${b.y - 60} ${a.x - 4} ${b.y} ${b.x - W / 2} ${b.y}`;
  if (a.x === b.x) return `M${a.x} ${a.y + Math.sign(b.y - a.y) * (H / 2)} V${b.y - Math.sign(b.y - a.y) * (H / 2)}`;
  const s = Math.sign(b.x - a.x);
  const x1 = a.x + (s * W) / 2;
  const x2 = b.x - (s * W) / 2;
  const mid = (x1 + x2) / 2;
  return `M${x1} ${a.y} C${mid} ${a.y} ${mid} ${b.y} ${x2} ${b.y}`;
}

export default function BankingPage() {
  const [selected, setSelected] = useState<InstitutionId>('salaam');
  const [filter, setFilter] = useState<Evidence | null>(null);
  const inst = BY_ID[selected];
  const links = LINKS.filter((l) => l.from === selected || l.to === selected);
  const near = new Set<InstitutionId>([selected, ...links.flatMap((l) => [l.from, l.to])]);
  const lit = (e: Evidence, related: boolean) => (filter ? e === filter : related);

  return (
    <Page>
      <PageHeader title="Banking network" lead="Who holds the money behind each wallet, and what is actually known about the links between them. EVC Plus and ZAAD are not connected today." />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="group" aria-label="Highlight by evidence" className="flex flex-wrap gap-2">
          {(Object.keys(EVIDENCE) as Evidence[]).map((e) => (
            <button key={e} type="button" aria-pressed={filter === e} title={EVIDENCE[e].meaning} onClick={() => setFilter(filter === e ? null : e)} className={`btn min-h-9 border px-3 ${filter === e ? 'border-ink bg-ink text-white' : 'border-line-strong bg-surface text-ink hover:bg-mist'}`}>
              <EvidenceMark evidence={e} />{EVIDENCE[e].label}
            </button>
          ))}
        </div>
        <FlowKey />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="panel scroll-slim overflow-x-auto p-3">
          <svg viewBox="-8 0 856 566" className="min-w-[720px]" role="group" aria-label="Network map">
            <rect x="-7" y="92" width="622" height="468" rx="12" fill="#f8f7f5" />
            <rect x="651" y="92" width="196" height="468" rx="12" fill="#f8f7f5" />
            <text x="4" y="118" fontSize="12.5" fill="#5d687c">Regulated by the Central Bank of Somalia</text>
            <text x="745" y="118" textAnchor="middle" fontSize="12.5" fill="#5d687c">Central Bank of Somaliland</text>
            <path d="M633 300V556" stroke="#0f1c34" strokeWidth="1.5" strokeDasharray="1 6" strokeLinecap="round" />
            <text transform="translate(628 500) rotate(-90)" fontSize="12.5" fill="#0f1c34">Two regulators</text>
            {LINKS.map((l) => (
              <path
                key={`${l.from}-${l.to}`} d={linkPath(BY_ID[l.from], BY_ID[l.to])} fill="none"
                stroke={l.kind === 'funds' ? '#00919c' : '#ec5b0b'} strokeWidth={l.kind === 'funds' ? 4 : 2.25} strokeDasharray={DASH[l.evidence]} strokeLinecap={l.evidence === 'unverified' ? 'round' : 'butt'}
                opacity={lit(l.evidence, l.from === selected || l.to === selected) ? 1 : 0.28} className="transition-opacity"
              />
            ))}
            {INSTITUTIONS.map((i) => {
              const on = i.id === selected;
              return (
                <g
                  key={i.id} transform={`translate(${i.x - W / 2} ${i.y - H / 2})`} role="button" tabIndex={0} aria-pressed={on} aria-label={`${i.name}, ${i.kind}, ${EVIDENCE[i.evidence].label}`}
                  onClick={() => setSelected(i.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(i.id); } }}
                  opacity={lit(i.evidence, true) ? (filter || near.has(i.id) ? 1 : 0.75) : 0.35} className="cursor-pointer transition-opacity"
                >
                  <rect width={W} height={H} rx="9" fill={on ? '#0f1c34' : '#fff'} stroke="#0f1c34" strokeOpacity={on ? 1 : 0.45} strokeWidth="1.4" strokeDasharray={i.evidence === 'confirmed' ? undefined : i.evidence === 'proposed' ? '9 4' : '3 4'} />
                  <g transform="translate(12 13)" color={on ? '#fff' : '#0f1c34'}><EvidenceMark evidence={i.evidence} size={10} /></g>
                  <text x="28" y="23" fontSize={i.name.length > 22 ? 10.8 : i.name.length > 19 ? 12.4 : 13.5} fontWeight="600" fill={on ? '#fff' : '#0f1c34'}>{i.name}</text>
                  <text x="28" y="42" fontSize={11.5} fill={on ? '#c9d2e2' : '#5d687c'}>{i.kind}</text>
                </g>
              );
            })}
          </svg>
        </div>

        <section key={inst.id} aria-label={`${inst.name} details`} className="anim-rise rounded-xl bg-panel p-5 text-sm text-panel-text">
          <h2 className="text-lg font-semibold text-white">{inst.name}</h2>
          <p className="text-panel-quiet">{inst.kind}{inst.jurisdiction !== 'OneTap' && `, ${inst.jurisdiction}`}</p>
          <div className="mt-3"><EvidenceBadge evidence={inst.evidence} dark /></div>
          <p className="mt-4 text-[15px] text-white">{inst.role}</p>
          <h3 className="mt-5 font-medium text-white">{inst.evidence === 'confirmed' ? 'What the research states' : 'What can be said'}</h3>
          <ul className="mt-1.5 space-y-1.5">{inst.known.map((k) => <li key={k} className="flex gap-2"><span className="pt-1.5"><EvidenceMark evidence={inst.evidence === 'proposed' ? 'proposed' : 'confirmed'} size={9} /></span>{k}</li>)}</ul>
          <h3 className="mt-4 font-medium text-white">What is not known</h3>
          <ul className="mt-1.5 space-y-1.5">{inst.unknown.map((k) => <li key={k} className="flex gap-2"><span className="pt-1.5"><EvidenceMark evidence="unverified" size={9} /></span>{k}</li>)}</ul>
          <h3 className="mt-4 font-medium text-white">Links</h3>
          <ul className="mt-1.5 divide-y divide-panel-line">
            {links.map((l) => {
              const other = l.from === inst.id ? l.to : l.from;
              return (
                <li key={other}><button type="button" onClick={() => setSelected(other)} className="flex w-full items-center justify-between gap-3 rounded py-2 text-left hover:text-white"><span><span className="text-white">{BY_ID[other].name}</span><span className="block text-[13px] text-panel-quiet">{l.note}</span></span><span className="flex items-center gap-1.5 text-xs"><EvidenceMark evidence={l.evidence} size={9} />{EVIDENCE[l.evidence].short}</span></button></li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="grid gap-x-10 gap-y-6 border-t border-line pt-7 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold">What the research recommends first</h2>
          <p className="mt-1.5">Research 110 decided to start inside Somalia with EVC Plus, eDahab, MyCash and eBesa, and to add ZAAD at a later stage. Those four share one regulator, and their banks can already reach each other through SIPS.</p>
        </div>
        <div>
          <h2 className="text-lg font-semibold">Why EVC Plus to ZAAD is harder</h2>
          <p className="mt-1.5">It crosses two regulators and two payment systems with no established link. The research calls this a legal problem before it is a technical one. This demonstration shows how it might work, not that it can be done today.</p>
        </div>
      </section>
    </Page>
  );
}
