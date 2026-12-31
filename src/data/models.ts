import type { ModelId } from '@/features/business-model/model';

export type Aspect =
  | 'infrastructure' | 'owns' | 'partners' | 'licensing' | 'capital' | 'opex' | 'complexity' | 'risks' | 'advantages' | 'disadvantages' | 'revenue' | 'blockers';
export const ASPECT: Record<Aspect, string> = {
  infrastructure: 'Infrastructure required', owns: 'What OneTap owns', partners: 'What partners control', licensing: 'Licensing dependencies',
  capital: 'Capital to investigate', opex: 'Operating costs', complexity: 'Technical complexity', risks: 'Major risks',
  advantages: 'Advantages', disadvantages: 'Disadvantages', revenue: 'Revenue opportunities', blockers: 'What could block launch',
};
/** Tabs, so twelve lists never appear at once. */
export const ASPECT_GROUPS: { id: string; label: string; aspects: Aspect[] }[] = [
  { id: 'control', label: 'Who controls what', aspects: ['owns', 'partners', 'infrastructure'] },
  { id: 'permission', label: 'Permission and capital', aspects: ['licensing', 'capital', 'blockers'] },
  { id: 'cost', label: 'Cost and revenue', aspects: ['opex', 'complexity', 'revenue'] },
  { id: 'judgement', label: 'For and against', aspects: ['advantages', 'disadvantages', 'risks'] },
];

export interface OperatingModel { id: ModelId; letter: string; name: string; short: string; summary: string; warning: string; aspects: Record<Aspect, string[]> }

const BOTH = 'Separate agreements with Hormuud for EVC Plus and Telesom for ZAAD';
export const MODELS: OperatingModel[] = [
  {
    id: 'partner', letter: 'A', name: 'Partner-dependent', short: 'Partner-dependent',
    summary: 'OneTap builds the technology. Existing banks hold and move all money under contract.',
    warning: 'Whether a technology provider needs its own permission is a question for each regulator, not an assumption.',
    aspects: {
      owns: ['The app, API gateway, routing, ledger and support', 'Customer experience, but not customer accounts'],
      partners: ['All customer money and prepared money', 'Settlement times and charges', 'Whether the connection stays open'],
      infrastructure: ['OneTap core modules', 'One bank connection on each side', 'Wallet connectors for EVC Plus and ZAAD'],
      licensing: ['The partner’s licence would have to cover the service', 'Whether OneTap must register as an agent, a money transfer business or something else is unknown'],
      capital: ['Prepared money on both sides, supplied by OneTap or by partners', 'Any deposit the partner bank asks for', 'Whether OneTap needs capital of its own: unknown'],
      blockers: ['No bank agrees', BOTH, 'The regulator does not accept a third party in this role'],
      opex: ['Lowest fixed cost of the five in this model', 'A bank charge on every transfer', 'A small compliance team, because partners will ask for one'],
      complexity: ['Moderate. The difficult part is that every bank connects differently', 'No core banking system to run'],
      revenue: ['A fee on each transfer, shared with partners', 'Selling the connection to businesses later'],
      advantages: ['Cheapest way to learn whether customers want it', 'Regulated institutions hold the money from the first day', 'Can move to another model later'],
      disadvantages: ['A partner can end it', 'Partners see the customers and could copy the service', 'Thin margin after bank and wallet charges'],
      risks: ['One bank per side is a single point of failure', 'Partner changes price or terms', 'Settlement speed is out of OneTap’s hands'],
    },
  },
  {
    id: 'bank', letter: 'B', name: 'OneTap-owned bank', short: 'Own bank',
    summary: 'OneTap establishes or buys a licensed commercial bank and runs its own accounts, treasury and settlement.',
    warning: 'A banking licence gives no right to connect to EVC Plus or ZAAD. A licence in Somalia does not allow banking in Somaliland, or the reverse.',
    aspects: {
      owns: ['A bank: capital, board, staff and systems', 'The technology and the customer relationship', 'Its own prepared money'],
      partners: ['EVC Plus and ZAAD, including who may connect', 'The wallets’ own customer funds, held at the wallets’ own banks', 'Admission to SIPS or Somaliland’s system'],
      infrastructure: ['Core banking, treasury, compliance, risk, customer accounts, liquidity, settlement and reconciliation', 'Branches or agents, if the licence requires them', 'Everything in model A as well'],
      licensing: ['A commercial banking licence, or approval to acquire a bank', 'Approval of owners, directors and senior managers', 'A separate licence for Somaliland'],
      capital: ['Paid-up capital. The Central Bank of Somalia’s 2022 regulation says more than $7 million', 'A security deposit. The same regulation says $1.5 million', 'Whether the 2025 law changed these figures: confirm with the Central Bank', 'Somaliland’s requirement: unknown'],
      blockers: ['Licence refused or slow', BOTH, 'No route to settle between Somalia and Somaliland', 'Capital cannot be raised'],
      opex: ['Highest of the five in this model', 'Board, audit, risk, compliance and branches cost money before the first customer'],
      complexity: ['Very high. A core banking system plus the whole OneTap platform', 'Strict rules for backups, security and reporting'],
      revenue: ['Transfer fees with lower bank charges', 'Accounts, cards and business payments, if licensed', 'Lending, only under banking rules and with real credit risk'],
      advantages: ['No partner bank can end the service', 'Direct settlement with other banks, if admitted', 'A wider business than transfers'],
      disadvantages: ['Slow and expensive to start', 'The wallets may see a bank as a competitor', 'Attention moves from transfers to running a bank'],
      risks: ['Credit, liquidity and reputation risk land on OneTap', 'A failure harms depositors as well as transfers', 'Large capital committed before demand is proved'],
    },
  },
  {
    id: 'institution', letter: 'C', name: 'Licensed payment institution', short: 'Payment institution',
    summary: 'OneTap holds its own payment authorisation and is responsible for the service, while customers’ money stays in a bank account kept apart.',
    warning: 'This is not a bank. It may not take deposits or lend. Which category would apply, such as money transfer business or mobile money provider, has to be confirmed.',
    aspects: {
      owns: ['Payment operations, compliance and the ledger', 'The customer relationship and complaints', 'The licence and its duties'],
      partners: ['The bank that keeps the safeguarded account', 'EVC Plus and ZAAD', 'Access to national payment systems'],
      infrastructure: ['OneTap core modules', 'A safeguarded customer-money account at a bank', 'Compliance, reporting and daily reconciliation'],
      licensing: ['The category must be chosen with the regulator', 'Somalia published separate rules for money transfer businesses and for mobile money', 'Somaliland’s current categories are unverified'],
      capital: ['Depends on the category', 'Published for mobile money providers in Somalia: $2 million minimum capital (2019 regulation)', 'Published for money transfer businesses in Somalia: $60,000 performance security', 'Confirm both are current'],
      blockers: ['No category fits a wallet-to-wallet bridge', 'No bank will open the safeguarded account', BOTH],
      opex: ['Compliance officer, audits, reporting and licence fees', 'Bank charges remain'],
      complexity: ['High. Customer money must match the ledger every day'],
      revenue: ['Transfer fees, with less shared', 'Payment services for businesses, inside the licence'],
      advantages: ['Speaks to regulators and wallets in its own name', 'Changing banks does not end the business', 'Much smaller than becoming a bank'],
      disadvantages: ['Still needs a bank', 'Full legal duties with a small company’s budget', 'Permission in one jurisdiction does not reach the other'],
      risks: ['Licence conditions change', 'A mismatch in customer money is a legal breach', 'AML failures fall on OneTap directly'],
    },
  },
  {
    id: 'network', letter: 'D', name: 'Own payment network', short: 'Own network',
    summary: 'OneTap runs the connections, routing, ledger and reconciliation that link institutions. The institutions hold and move the money.',
    warning: 'Owning a network is not owning the money in it. Balances and settlement stay with licensed participants.',
    aspects: {
      owns: ['API infrastructure, routing engine, ledger and reconciliation engine', 'The rules and technical standard participants follow'],
      partners: ['Every balance', 'Settlement between participants', 'Whether they join at all'],
      infrastructure: ['Network switch with backup site', 'Connection standard, test environment and monitoring', 'Settlement arrangements outside the network'],
      licensing: ['It may count as a payment system, which usually needs its own approval', 'Somalia’s parliament passed a National Payment System Law, reported as in force since March 2026', 'How SIPS and a private network would fit together is unknown'],
      capital: ['Mostly technology and security spending', 'Any capital or guarantee for a system operator: unknown'],
      blockers: ['Too few participants', 'The Central Bank prefers everyone to use SIPS', 'No agreed settlement method', BOTH],
      opex: ['Engineers, security and round-the-clock operations', 'Lower money costs, if participants prefund themselves'],
      complexity: ['Very high. Others depend on it being up at all times'],
      revenue: ['A charge per message or per participant', 'Reconciliation and reporting services'],
      advantages: ['Each new participant makes it more useful', 'OneTap does not need to hold customer money', 'Less tied to one bank'],
      disadvantages: ['Worth little until several institutions join', 'Competes with national systems that have legal backing'],
      risks: ['Becomes critical infrastructure with matching scrutiny', 'One participant’s failure can spread', 'Long sales process with large institutions'],
    },
  },
  {
    id: 'hybrid', letter: 'E', name: 'Hybrid', short: 'Hybrid',
    summary: 'OneTap owns its technology, works with more than one financial partner and adds licences only when volume and regulators support it.',
    warning: 'A hybrid still starts with partners. Each later step needs its own permission.',
    aspects: {
      owns: ['Technology, ledger, routing and reconciliation', 'The plan for which licence comes next'],
      partners: ['Customer money, spread across institutions', 'Settlement', 'Access to EVC Plus and ZAAD'],
      infrastructure: ['Everything in model A', 'A second bank connection on each side with automatic switching', 'Reconciliation across several partners'],
      licensing: ['Starts under partners’ licences, if regulators accept that', 'A payment licence as a possible later step', 'Each jurisdiction separately'],
      capital: ['Prepared money at each partner, so more in total', 'Licence capital later: unknown until the category is known'],
      blockers: ['The first bank is hard to win, and this needs two', BOTH, 'Regulators may not accept customer money split across banks'],
      opex: ['Higher than model A because everything is done twice', 'Grows in steps, not all at once'],
      complexity: ['High. Routing, balances and statements differ for each partner'],
      revenue: ['Transfer fees', 'Room to negotiate, because there is an alternative', 'Business services later'],
      advantages: ['One bank’s outage does not stop everything', 'Spending follows evidence', 'Keeps several futures open'],
      disadvantages: ['Money is spread thin across drawers', 'More contracts and more reconciliation', 'Easy to stay in the middle and finish nothing'],
      risks: ['Backup partner is not really ready when needed', 'Costs creep up without a clear next step'],
    },
  },
];
export const MODEL = Object.fromEntries(MODELS.map((m) => [m.id, m])) as Record<ModelId, OperatingModel>;

/* Comparison ------------------------------------------------------------------------ */
export type Criterion = 'capital' | 'opex' | 'time' | 'regulation' | 'dependency' | 'technical' | 'control' | 'liquidity' | 'scale' | 'revenue';
/** 1 very low to 5 very high. */
export type Rating = 1 | 2 | 3 | 4 | 5;
export const RATING = ['', 'Very low', 'Low', 'Medium', 'High', 'Very high'] as const;
export const CRITERIA: { id: Criterion; name: string; good: 'high' | 'low'; note: string }[] = [
  { id: 'capital', name: 'Startup capital', good: 'low', note: 'Money needed before opening' },
  { id: 'opex', name: 'Operating costs', good: 'low', note: 'Monthly cost of running it' },
  { id: 'time', name: 'Time to launch', good: 'low', note: 'No timeline is known, so this is relative' },
  { id: 'regulation', name: 'Regulatory complexity', good: 'low', note: 'Permissions and ongoing duties' },
  { id: 'dependency', name: 'Partner dependency', good: 'low', note: 'Who can stop you' },
  { id: 'technical', name: 'Technical complexity', good: 'low', note: 'How hard it is to build and run' },
  { id: 'control', name: 'Control over infrastructure', good: 'high', note: 'What you can decide alone' },
  { id: 'liquidity', name: 'Liquidity requirements', good: 'low', note: 'Prepared money tied up' },
  { id: 'scale', name: 'Scalability', good: 'high', note: 'How easily it grows' },
  { id: 'revenue', name: 'Revenue potential', good: 'high', note: 'Possible, not forecast' },
];
export type Ratings = Record<ModelId, Record<Criterion, Rating>>;
/** Starting judgements. They are opinions to argue with, and every one can be changed. */
export const RATINGS: Ratings = {
  partner: { capital: 1, opex: 1, time: 2, regulation: 2, dependency: 5, technical: 2, control: 1, liquidity: 3, scale: 2, revenue: 2 },
  bank: { capital: 5, opex: 5, time: 5, regulation: 5, dependency: 3, technical: 5, control: 4, liquidity: 4, scale: 3, revenue: 5 },
  institution: { capital: 3, opex: 3, time: 4, regulation: 4, dependency: 3, technical: 3, control: 3, liquidity: 3, scale: 3, revenue: 3 },
  network: { capital: 3, opex: 4, time: 4, regulation: 4, dependency: 4, technical: 5, control: 4, liquidity: 2, scale: 5, revenue: 4 },
  hybrid: { capital: 2, opex: 2, time: 3, regulation: 3, dependency: 3, technical: 4, control: 3, liquidity: 4, scale: 4, revenue: 3 },
};
export type Weights = Record<Criterion, number>;
const w = (d: number, o: Partial<Weights> = {}): Weights => ({ ...(Object.fromEntries(CRITERIA.map((c) => [c.id, d])) as Weights), ...o });
export const PRIORITIES: { id: string; label: string; weights: Weights }[] = [
  { id: 'balanced', label: 'Everything equal', weights: w(3) },
  { id: 'fast', label: 'Launch soon', weights: w(1, { time: 5, regulation: 4, capital: 3 }) },
  { id: 'cheap', label: 'Little money', weights: w(1, { capital: 5, opex: 5, liquidity: 4 }) },
  { id: 'control', label: 'Independence', weights: w(1, { dependency: 5, control: 5 }) },
  { id: 'growth', label: 'Long-term growth', weights: w(1, { scale: 5, revenue: 5, control: 2 }) },
];

export function rank(ratings: Ratings, weights: Weights) {
  const total = CRITERIA.reduce((n, c) => n + weights[c.id], 0);
  return MODELS.map((m) => ({
    model: m,
    /** 0 to 100. Zero weights everywhere means there is nothing to rank by. */
    score: total ? (CRITERIA.reduce((n, c) => { const r = ratings[m.id][c.id]; return n + weights[c.id] * (c.good === 'high' ? r - 1 : 5 - r); }, 0) / (total * 4)) * 100 : 0,
  })).sort((a, b) => b.score - a.score);
}
