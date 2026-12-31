import { EVIDENCE, type Evidence } from '@/data/status';

/** Filled, outlined or dotted circle. Shape carries the meaning; it inherits the text colour. */
export function EvidenceMark({ evidence, size = 11 }: { evidence: Evidence; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden className="shrink-0">
      <circle
        cx="6" cy="6" r="4.8" stroke="currentColor" strokeWidth="1.7"
        fill={evidence === 'confirmed' ? 'currentColor' : 'none'}
        strokeDasharray={evidence === 'unverified' ? '2.2 1.6' : undefined}
      />
    </svg>
  );
}

export function EvidenceBadge({ evidence, dark, short }: { evidence: Evidence; dark?: boolean; short?: boolean }) {
  return (
    <span
      title={EVIDENCE[evidence].meaning}
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${dark ? 'border-panel-line text-white' : 'border-line-strong bg-surface text-ink'} ${evidence === 'unverified' ? 'border-dashed' : ''}`}
    >
      <EvidenceMark evidence={evidence} size={10} />
      {short ? EVIDENCE[evidence].short : EVIDENCE[evidence].label}
    </span>
  );
}

export function EvidenceKey({ dark }: { dark?: boolean }) {
  return (
    <ul className={`flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] ${dark ? 'text-panel-text' : 'text-body'}`}>
      {(Object.keys(EVIDENCE) as Evidence[]).map((e) => (
        <li key={e} className="flex items-center gap-1.5" title={EVIDENCE[e].meaning}>
          <EvidenceMark evidence={e} /> {EVIDENCE[e].label}
        </li>
      ))}
    </ul>
  );
}
