export type Evidence = 'confirmed' | 'proposed' | 'unverified';

export const EVIDENCE: Record<Evidence, { label: string; short: string; meaning: string }> = {
  confirmed: { label: 'Confirmed in research', short: 'Confirmed', meaning: 'Research 110 states this relationship. It does not mean OneTap is connected to it.' },
  proposed: { label: 'Proposed architecture', short: 'Proposed', meaning: 'Part of the OneTap design. Nothing like it is operating today.' },
  unverified: { label: 'Unverified / requires confirmation', short: 'Unverified', meaning: 'Not established by the research. Needs an answer from the institution involved.' },
};
