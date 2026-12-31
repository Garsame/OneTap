import { Link } from 'react-router';
import { useSim } from '@/store/simulation';

/**
 * EVC Plus <-> OneTap <-> Banking partners <-> ZAAD, drawn so the two movements separate:
 * messages pass over the top through OneTap; money runs underneath through the banks.
 */
export function FlowStrip() {
  const direction = useSim((s) => s.draft.direction);
  const rev = direction === 'ZAAD_TO_EVC' ? 'flow-rev' : '';
  const Node = ({ x, w, title, sub, dark }: { x: number; w: number; title: string; sub: string; dark?: boolean }) => (
    <g transform={`translate(${x} 84)`}>
      <rect width={w} height="76" rx="11" fill={dark ? '#101e38' : '#fff'} stroke={dark ? '#101e38' : '#cbc9c3'} />
      <text x={w / 2} y="35" textAnchor="middle" fontSize="18.5" fontWeight="600" fill={dark ? '#fff' : '#0f1c34'}>{title}</text>
      <text x={w / 2} y="56" textAnchor="middle" fontSize="14.5" fill={dark ? '#c9d2e2' : '#5d687c'}>{sub}</text>
    </g>
  );
  return (
    <Link to="/infrastructure" className="block rounded-lg" aria-label="Open the 3D infrastructure explorer">
      <svg viewBox="0 0 800 250" className="hidden w-full sm:block" role="img" aria-label="EVC Plus, OneTap, banking partners and ZAAD in a row. Messages pass through OneTap. Money passes through the banks and goes around OneTap.">
        <text x="400" y="20" textAnchor="middle" fontSize="16" fill="#a83c07" fontWeight="500">Information: requests, checks and confirmations</text>
        <g fill="none" stroke="#ec5b0b" strokeWidth="2.5">
          <path className={`flow ${rev}`} d="M75 84 C75 36 275 36 275 84" /><path className={`flow ${rev}`} d="M315 84 C315 36 495 36 495 84" /><path className={`flow ${rev}`} d="M535 84 C535 36 730 36 730 84" />
        </g>
        <g fill="none" stroke="#00919c" strokeWidth="6">
          <path className={`flow ${rev}`} d="M75 160 V188 Q75 202 89 202 H481 Q495 202 495 188 V160" /><path className={`flow ${rev}`} d="M535 160 V188 Q535 202 549 202 H716 Q730 202 730 188 V160" />
        </g>
        <text x="400" y="236" textAnchor="middle" fontSize="16" fill="#00737c" fontWeight="500">Funds: held and moved by regulated partners, never by OneTap</text>
        <Node x={2} w={146} title="EVC Plus" sub="Wallet, Somalia" />
        <Node x={215} w={160} title="OneTap" sub="Carries messages" dark />
        <Node x={426} w={178} title="Banking partners" sub="Hold the money" />
        <Node x={652} w={146} title="ZAAD" sub="Wallet, Somaliland" />
      </svg>
      <ol className="space-y-2 sm:hidden">
        {[['EVC Plus', 'Wallet, Somalia'], ['OneTap', 'Carries messages, never money'], ['Banking partners', 'Hold and move the money'], ['ZAAD', 'Wallet, Somaliland']].map(([t, s], i) => (
          <li key={t} className={`flex items-baseline justify-between rounded-lg border px-4 py-3 ${i === 1 ? 'border-ink bg-ink text-panel-text' : 'border-line-strong bg-surface'}`}><strong className={`font-semibold ${i === 1 ? 'text-white' : 'text-ink'}`}>{t}</strong><span className="text-[13px]">{s}</span></li>
        ))}
      </ol>
    </Link>
  );
}
