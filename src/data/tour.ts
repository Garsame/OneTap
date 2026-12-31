import type { NodeId } from '@/simulation/engine/types';

export interface TourStop {
  title: string;
  body: string;
  highlight: NodeId[];
  /** Camera target and distance from it. */
  target: [number, number, number];
  distance: number;
  azimuth: number;
  polar: number;
}

export const TOUR: TourStop[] = [
  { title: 'The wallet networks', body: 'EVC Plus and ZAAD stand at opposite ends. They are run by different operators, under different regulators, and are not connected today. Everything between them is what a transfer would need.', highlight: ['evc', 'zaad'], target: [0, 1, 0.5], distance: 34, azimuth: 0, polar: 1.12 },
  { title: 'OneTap’s core', body: 'The raised deck is OneTap. Its core decides what happens next in each transfer. It is a proposed design, running here only as a simulation.', highlight: ['core'], target: [0, 2.4, -5.3], distance: 13, azimuth: 0.35, polar: 1.05 },
  { title: 'API communication', body: 'Orange lines are messages: requests, checks, instructions and confirmations. They cross the whole system in seconds. None of them is money.', highlight: ['gateway', 'auth', 'validator', 'routing', 'ledger', 'notify'], target: [0, 1.8, -4.6], distance: 21, azimuth: -0.4, polar: 0.85 },
  { title: 'Banking partners', body: 'Banks hold the real money behind each wallet. Salaam Somali Bank is confirmed in research as EVC Plus’s partner. ZAAD’s partner is not identified, so its building is a labelled placeholder.', highlight: ['salaam', 'zbank'], target: [0, 1, 3.6], distance: 20, azimuth: 0, polar: 1.1 },
  { title: 'Liquidity', body: 'Two drawers, one on each side. The recipient is paid from money already waiting on their side. When one drawer runs low, it has to be refilled.', highlight: ['liquidity'], target: [0, 1.1, 3.4], distance: 10.5, azimuth: 0.3, polar: 1.15 },
  { title: 'Settlement', body: 'After many transfers, one side owes the other. Partners settle the net difference. The beam tilts toward the side that is owed.', highlight: ['settlement', 'sips', 'slnps'], target: [0, 0.6, 7.8], distance: 15, azimuth: -0.25, polar: 1.02 },
  { title: 'Revenue model', body: 'A completed transfer earns a small fee, recorded in the ledger. At an illustrative 10,000 transfers a day and $0.20 each, that is $2,000 gross per day, before partner, operating and liquidity costs.', highlight: ['ledger', 'core'], target: [1.2, 1.6, -3], distance: 24, azimuth: 0.5, polar: 1.0 },
];
