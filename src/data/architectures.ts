import type { FaultId, Hop, NodeId, SimEvent } from '@/simulation/engine/types';
import type { ModelId } from '@/features/business-model/model';
import { type Connection, CONNECTION, CONNECTIONS } from './connections';
import { DECK_Y, type InfraNode, NODE, NODES } from './nodes';
import type { Evidence } from './status';

/** Six ways to build it. Five are business models; "several banks" is the partner model with redundancy. */
export type ArchId = 'single' | 'multi' | 'bank' | 'institution' | 'network' | 'hybrid';
export type SceneId = ArchId | 'wallets' | 'countries';

export interface Plate { text: string; at: [number, number]; width: number; tone: 'funds' | 'information' | 'navy'; y?: number }
export interface SceneModel {
  id: SceneId;
  nodes: InfraNode[];
  connections: Connection[];
  plates: Plate[];
  /** A raised area that groups what one institution would run. */
  slab?: { at: [number, number]; size: [number, number] };
}

type Draft = Omit<InfraNode, 'receives' | 'sends' | 'dependsOn' | 'transferRole' | 'technical' | 'connection' | 'connectionNote'> &
  Partial<Pick<InfraNode, 'receives' | 'sends' | 'dependsOn' | 'transferRole' | 'technical' | 'connection' | 'connectionNote'>>;
const node = (d: Draft): InfraNode => ({
  receives: [], sends: [], dependsOn: [], transferRole: '', technical: [], connection: 'unverified', connectionNote: 'No agreement exists.', ...d,
});
const HYPOTHETICAL = 'Hypothetical. Nothing here exists, and all of it is subject to licensing.';
const dept = (id: NodeId, name: string, role: string, purpose: string, position: [number, number, number], technical: string[], receives: string[], sends: string[]) =>
  node({ id, name, short: name, role, layer: 'funds', evidence: 'proposed', currentStatus: HYPOTHETICAL, connection: 'proposed', connectionNote: 'A department inside a bank OneTap does not have.', purpose, position, height: 1.75, radius: 1.05, technical, receives, sends, transferRole: 'Part of running a bank, whether or not a transfer is in progress.', dependsOn: ['ownbank'] });

const LAB: InfraNode[] = [
  node({
    id: 'regso', name: 'Central Bank of Somalia', short: 'Central Bank of Somalia', role: 'Regulator, EVC Plus side', layer: 'oversight', shape: 'regulator', evidence: 'confirmed',
    currentStatus: 'Regulates EVC Plus, licenses banks, money transfer businesses and mobile money providers.', connectionNote: 'OneTap has not asked it anything yet. Which licence would apply is an open question.',
    purpose: 'Decides who may offer financial services in Somalia and on what terms.', receives: ['Licence applications', 'Reports from licensed institutions'], sends: ['Approval, conditions or refusal', 'Directions to licensed institutions'],
    dependsOn: ['evc', 'salaam'], transferRole: 'None in a single transfer. Without its permission there may be no service at all.', position: [-11.4, 0, -7.6], height: 2.7, radius: 1.35,
    technical: ['Its permission covers Somalia. Nothing in the research says it is accepted in Somaliland.', 'Published rules are listed with links in Regulation & Research.'],
  }),
  node({
    id: 'regsl', name: 'Central Bank of Somaliland', short: 'Central Bank of Somaliland', role: 'Regulator, ZAAD side', layer: 'oversight', shape: 'regulator', evidence: 'confirmed',
    currentStatus: 'Supervises ZAAD according to Research 110 and GSMA.', connectionNote: 'OneTap has not asked it anything yet. Its current licensing rules need to be requested directly.',
    purpose: 'Decides who may offer financial services in Somaliland and on what terms.', receives: ['Licence applications', 'Reports from supervised providers'], sends: ['Approval, conditions or refusal'],
    dependsOn: ['zaad', 'zbank'], transferRole: 'None in a single transfer. Without its permission the ZAAD side may stay closed.', position: [11.4, 0, -7.6], height: 2.7, radius: 1.35,
    technical: ['Its permission is separate from Somalia’s.', 'The public legal material found is old or second-hand, so current rules are marked unverified.'],
  }),
  ...([['bank2', 'Second partner bank (not identified)', 'Second bank', 'Somalia'], ['bank3', 'Third partner bank (not identified)', 'Third bank', 'Somalia'], ['zbank2', 'Second ZAAD-side bank (not identified)', 'Second ZAAD-side bank', 'Somaliland']] as const).map(([id, name, short, place]) => node({
    id, name, short, role: `Backup partner, ${place}`, layer: 'funds', shape: 'ghostbank', evidence: 'unverified', currentStatus: 'Unknown. No candidate has been approached.',
    connectionNote: 'Needs its own contract, technical connection, prefunded money and regulatory permission.', purpose: 'Holds part of the prepared money and takes over when the first bank cannot act.',
    receives: ['Prefunding', 'Payment instructions when it is chosen'], sends: ['Payout funds', 'Confirmations'], dependsOn: ['routing', 'liquidity'], transferRole: 'Idle until the routing engine picks it.',
    position: [0, 0, 6.6], height: 2.2, radius: 1.3, scale: 0.8,
    technical: ['Whether the wallet operator would accept payments through a second bank is unknown.', 'Money split across banks means each drawer is smaller, so total prefunding usually rises.'],
  })),
  node({
    id: 'ownbank', name: 'OneTap bank (hypothetical)', short: 'OneTap bank', role: 'Licensed commercial bank', layer: 'funds', evidence: 'proposed', currentStatus: HYPOTHETICAL, connection: 'proposed', connectionNote: 'Would need a banking licence, or approval to buy a bank that has one.',
    purpose: 'Would let OneTap hold accounts, keep its own liquidity and settle directly with other institutions.', receives: ['Deposits, only once licensed', 'Prefunded money', 'Instructions from OneTap Core'], sends: ['Settlement to other banks', 'Regulatory reports'],
    dependsOn: ['d-core', 'd-treasury', 'd-compliance', 'regso'], transferRole: 'Replaces the partner that holds OneTap’s own liquidity. Wallet money still sits at each wallet’s own bank.', position: [0, 0, 2.3], height: 3.2, radius: 1.75,
    technical: ['A bank licence gives no right to connect to EVC Plus or ZAAD. Both operators would still have to agree.', 'A licence in Somalia would not by itself allow banking in Somaliland.', 'Customer deposits are a debt to customers. They are not money OneTap can spend.'],
  }),
  dept('d-accounts', 'Customer accounts', 'Deposits and records', 'Opens accounts, checks identity and keeps each customer’s balance.', [-4.9, 0, 5.6], ['Taking deposits is banking business and needs a banking licence.'], ['Applications', 'Deposits'], ['Balances to core banking']),
  dept('d-core', 'Core banking system', 'System of record', 'Holds the official balance of every account and posts every entry.', [-1.6, 0, 5.6], ['Separate from the OneTap transaction ledger. The two are compared every day.'], ['Postings from every department'], ['Balances and entries']),
  dept('d-treasury', 'Treasury', 'The bank’s own money', 'Decides where money is kept and makes sure payments can be met each day.', [1.6, 0, 5.6], ['Has to meet capital and liquidity rules set by the regulator, not by OneTap.'], ['Positions from liquidity'], ['Funding decisions']),
  dept('d-compliance', 'Compliance', 'Rules, AML and KYC', 'Checks customers, screens payments and reports to the authorities.', [-4.9, 0, 8.7], ['Needs qualified people with the power to stop a payment.'], ['Alerts', 'Customer files'], ['Reports', 'Stops and approvals']),
  dept('d-risk', 'Risk management', 'Limits and exposure', 'Sets limits on partners, customers and systems, and reports to the board.', [-1.6, 0, 8.7], ['Reports separately from the people who sell the service.'], ['Exposure data'], ['Limits']),
  dept('d-recon', 'Reconciliation', 'Comparing records', 'Compares ledger, bank and wallet records and chases every difference.', [1.6, 0, 8.7], ['An unexplained difference is treated as a loss until it is explained.'], ['Ledger entries', 'Partner statements'], ['Matched items', 'Open items']),
  node({
    id: 'institution', name: 'OneTap payment institution (hypothetical)', short: 'OneTap payment institution', role: 'Licensed payment services, not a bank', layer: 'funds', evidence: 'proposed', currentStatus: HYPOTHETICAL, connection: 'proposed', connectionNote: 'Which licence category fits must be confirmed by each regulator.',
    purpose: 'Would run payment operations under its own authorisation, with its own compliance and ledger.', receives: ['Permission from a regulator', 'Transfer events from OneTap Core'], sends: ['Instructions to the safeguarding bank', 'Regulatory reports'], dependsOn: ['safeguard', 'i-compliance', 'regso'],
    transferRole: 'Responsible for the transfer in law. The money still sits at a bank.', position: [-2.3, 0, 1.9], height: 2.6, radius: 1.3, technical: ['It is not a commercial bank. It may not take deposits or lend customers’ money.', 'It still depends on a bank for the customer-money account.'],
  }),
  node({
    id: 'safeguard', name: 'Safeguarded customer-money account', short: 'Safeguarded account', role: 'Held at a partner bank', layer: 'funds', evidence: 'proposed', currentStatus: HYPOTHETICAL, connection: 'proposed', connectionNote: 'Needs a bank willing to open it.',
    purpose: 'Keeps customers’ money apart from OneTap’s own money, in a bank.', receives: ['Collected funds'], sends: ['Payout cover'], dependsOn: ['salaam', 'institution'], transferRole: 'Holds collected money until the transfer is finished or refunded.', position: [-2.3, 0, 5.2], height: 1.9, radius: 1.15,
    technical: ['Somalia’s 2019 mobile money regulation requires consumer funds in a commercial bank account, apart from the provider’s own money. Whether that rule would apply to OneTap depends on its category.'],
  }),
  node({ ...dept('i-compliance', 'Compliance team', 'AML, KYC and reporting', 'Runs identity checks, screening and reports for the payment service.', [2.3, 0, 1.9], ['A payment licence brings its own reporting duties. They cannot be passed to the partner bank.'], ['Alerts'], ['Reports', 'Stops']), shape: 'd-compliance', dependsOn: ['institution'] }),
  node({
    id: 'recon', name: 'Reconciliation Engine', short: 'Reconciliation', role: 'Comparing records', layer: 'information', shape: 'd-recon', evidence: 'proposed', currentStatus: 'Proposed OneTap module. Simulated locally.', connection: 'proposed', connectionNote: 'Internal design. Needs statements from each partner.',
    purpose: 'Compares the ledger with each partner’s own records and lists every difference.', receives: ['Ledger entries', 'Partner statements'], sends: ['Matched and open items'], dependsOn: ['ledger'], transferRole: 'After completion, usually the next day.', position: [-4.9, DECK_Y, -7.7], height: 1.8, radius: 1.05,
    technical: ['It finds payouts whose confirmation was lost, and refunds that never arrived.'],
  }),
  ...(['part1', 'part2'] as const).map((id, i) => node({
    id, name: 'Future network participant', short: 'Future participant', role: 'Wallet, bank or business', layer: 'wallet', shape: 'participant', evidence: 'unverified', currentStatus: 'Nobody has agreed to join.', purpose: 'Stands for any licensed institution that might connect to the network later.',
    receives: ['Instructions and status'], sends: ['Requests and confirmations'], dependsOn: ['gateway'], transferRole: 'Would use the same connection standard as everyone else.', position: [i ? 11.4 : -11.4, 0, -3.5] as [number, number, number], height: 1.9, radius: 1, technical: ['A network is worth little with two members. Its value depends on others joining.'],
  })),
  ...([['edahab', 'eDahab', 'Dahabshiil Bank', [-12.6, 0, -3.6]], ['mycash', 'MyCash', 'Amal Bank', [-9.4, 0, -3.6]], ['ebesa', 'eBesa', 'IBS Bank', [-12.9, 0, 5.4]]] as const).map(([id, name, bank, position]) => node({
    id, name, short: name, role: `Wallet, Somalia. Partner bank: ${bank}`, layer: 'wallet', evidence: 'confirmed', currentStatus: `Operating wallet. Research 110 names ${bank} as its partner bank.`,
    connectionNote: id === 'edahab' ? 'Independent packages suggest an API. The operator has not confirmed it.' : 'No public API was found.', purpose: 'One of the four wallets Research 110 recommends starting with.', receives: ['Collection and payout requests'], sends: ['Results'], dependsOn: ['gateway'],
    transferRole: 'Same steps as EVC Plus, under the same regulator.', position: position as unknown as [number, number, number], height: 2.9, radius: 1, scale: 0.65, technical: ['Each wallet needs its own agreement, connector, test period and prefunded drawer.'],
  })),
  node({ id: 'newwallet', name: 'Wallet in a new country (not chosen)', short: 'New country wallet', role: 'Unknown operator', layer: 'wallet', shape: 'participant', evidence: 'unverified', currentStatus: 'No country has been chosen.', purpose: 'Stands for a wallet in whichever country comes next.', position: [12.4, 0, 4.6], height: 1.9, radius: 1, receives: ['Requests'], sends: ['Results'], dependsOn: ['newbank', 'newreg'], transferRole: 'Same steps, with a currency conversion.', technical: ['Adds foreign exchange risk and another language of rules.'] }),
  node({ id: 'newbank', name: 'Bank in a new country (not chosen)', short: 'New country bank', role: 'Unknown institution', layer: 'funds', shape: 'ghostbank', evidence: 'unverified', currentStatus: 'No country has been chosen.', purpose: 'Would hold prepared money in the new country.', position: [9.2, 0, 7.4], height: 2, radius: 1.1, scale: 0.65, receives: ['Prefunding'], sends: ['Payout funds'], dependsOn: ['newreg'], transferRole: 'Pays out locally.', technical: ['International settlement usually runs through correspondent banks, which can refuse the relationship.'] }),
  node({ id: 'newreg', name: 'Regulator in a new country', short: 'New country regulator', role: 'A third set of rules', layer: 'oversight', shape: 'regulator', evidence: 'unverified', currentStatus: 'Unknown until a country is chosen.', purpose: 'Decides whether the service may operate there.', position: [12.4, 0, 8.6], height: 2.7, radius: 1.35, scale: 0.85, receives: ['Applications'], sends: ['Decisions'], dependsOn: ['newwallet'], transferRole: 'None in a single transfer.', technical: ['Cross-border payments usually bring stricter identity and reporting rules.'] }),
];
export const ANY_NODE = { ...NODE, ...Object.fromEntries(LAB.map((n) => [n.id, n])) } as Record<NodeId, InfraNode>;

type P = [number, number];
const F = (from: NodeId, to: NodeId, evidence: Evidence, carries: string, route: P[], id?: string): Connection => ({ id: (id ?? `x-f-${from}-${to}`) as Connection['id'], from, to, kind: 'funds', evidence, carries, route });
const I = (from: NodeId, to: NodeId, evidence: Evidence, carries: string, lift = 0.35): Connection => ({ id: `x-i-${from}-${to}`, from, to, kind: 'information', evidence, carries, lift });
const O = (from: NodeId, to: NodeId, evidence: Evidence, carries: string): Connection => ({ id: `x-o-${from}-${to}`, from, to, kind: 'oversight', evidence, carries, lift: 0.8 });
const flip = (r: P[]): P[] => r.map(([x, z]) => [-x, z]);

const BASE_IDS = NODES.map((n) => n.id);
const OVERSIGHT = [
  O('regso', 'evc', 'confirmed', 'Licence and supervision'), O('regsl', 'zaad', 'confirmed', 'Supervision'),
  O('regso', 'core', 'unverified', 'Whatever permission OneTap would need in Somalia'), O('regsl', 'core', 'unverified', 'Whatever permission OneTap would need in Somaliland'),
];

function build(id: SceneId, o: { use?: NodeId[]; drop?: NodeId[]; move?: Partial<Record<NodeId, Partial<InfraNode>>>; links?: Connection[]; without?: string[]; plates?: Plate[]; slab?: SceneModel['slab'] }): SceneModel {
  const ids = [...BASE_IDS, 'regso', 'regsl', ...(o.use ?? [])].filter((n) => !o.drop?.includes(n as NodeId)) as NodeId[];
  const has = new Set(ids);
  const own = new Set(o.links?.map((l) => l.id));
  return {
    id,
    nodes: ids.map((n) => ({ ...ANY_NODE[n], ...o.move?.[n] })),
    connections: [...CONNECTIONS.filter((c) => !own.has(c.id) && !o.without?.includes(c.id)), ...OVERSIGHT, ...(o.links ?? [])].filter((c) => has.has(c.from) && has.has(c.to)),
    plates: o.plates ?? [], slab: o.slab,
  };
}

const small = { scale: 0.8, radius: 1.3, height: 2.2 };
const at = (x: number, z: number): [number, number, number] => [x, 0, z];
const TWO_SIDED = {
  move: {
    salaam: small, zbank: small, bank2: { position: at(-6.2, 6.6) }, bank3: { position: at(-6.2, 10.2) }, zbank2: { position: at(6.2, 6.6) },
    settlement: { position: at(0, 6.6) }, sips: { position: at(-9.9, 10.2) }, slnps: { position: at(9.9, 10.2) },
  } as Partial<Record<NodeId, Partial<InfraNode>>>,
  without: ['f-salaam-settle', 'f-zbank-settle', 'f-salaam-sips', 'f-zbank-slnps', 'f-sips-slnps'],
  links: [
    F('evc', 'bank2', 'unverified', 'Second route to the wallet’s money, if the operator allows it', [[-11.9, 1.9], [-11.9, 6.2], [-7.3, 6.2]]),
    F('zaad', 'zbank2', 'unverified', 'Second route to the wallet’s money, if the operator allows it', flip([[-11.9, 1.9], [-11.9, 6.2], [-7.3, 6.2]])),
    F('bank2', 'liquidity', 'proposed', 'Part of the prepared money', [[-5.1, 6.0], [-3.1, 6.0], [-3.1, 4.1], [-1.8, 4.1]]),
    F('zbank2', 'liquidity', 'proposed', 'Part of the prepared money', flip([[-5.1, 6.0], [-3.1, 6.0], [-3.1, 4.1], [-1.8, 4.1]])),
    F('bank2', 'settlement', 'proposed', 'Net settlement', [[-5.1, 6.9], [-1.4, 6.9]]),
    F('zbank2', 'settlement', 'proposed', 'Net settlement', [[5.1, 6.9], [1.4, 6.9]]),
    F('salaam', 'settlement', 'proposed', 'Net settlement', [[-5.3, 4.5], [-4.0, 4.5], [-4.0, 7.5], [-1.4, 7.5]]),
    F('zbank', 'settlement', 'proposed', 'Net settlement', flip([[-5.3, 4.5], [-4.0, 4.5], [-4.0, 7.5], [-1.4, 7.5]])),
    F('bank2', 'sips', 'unverified', 'Interbank payments, if the bank is a member', [[-7.3, 7.2], [-9.6, 7.2], [-9.6, 8.9]]),
    F('zbank2', 'slnps', 'unverified', 'Payments inside Somaliland', flip([[-7.3, 7.2], [-9.6, 7.2], [-9.6, 8.9]])),
    I('routing', 'bank2', 'unverified', 'Health checks and instructions to the backup', 1), I('routing', 'zbank2', 'unverified', 'Health checks and instructions to the backup', 1),
  ],
};

export const SCENES: Record<SceneId, SceneModel> = {
  single: build('single', { plates: [{ text: 'One bank per side: no spare route', at: [-1.2, 11.9], width: 6.2, tone: 'navy' }], move: { sips: {}, slnps: {} } }),
  multi: build('multi', {
    use: ['bank2', 'bank3', 'zbank2'], move: TWO_SIDED.move, without: TWO_SIDED.without,
    links: [...TWO_SIDED.links,
      F('bank3', 'settlement', 'proposed', 'Net settlement', [[-5.1, 10.2], [0, 10.2], [0, 7.8]]), F('bank3', 'sips', 'unverified', 'Interbank payments, if the bank is a member', [[-7.3, 10.2], [-8.6, 10.2]]),
      I('routing', 'bank3', 'unverified', 'Health checks and instructions to the backup', 1),
    ],
    plates: [{ text: 'Several banks: the router can switch', at: [-0.4, 11.9], width: 6.2, tone: 'navy' }],
  }),
  bank: build('bank', {
    use: ['ownbank', 'd-accounts', 'd-core', 'd-treasury', 'd-compliance', 'd-risk', 'd-recon'],
    move: {
      salaam: { position: at(-11.4, 5.5), ...small }, zbank: { position: at(11.4, 5.5), ...small }, sips: { position: at(-11.4, 9.9) }, slnps: { position: at(11.4, 9.9) },
      liquidity: { position: at(4.9, 5.6), scale: 0.78, radius: 1.35, height: 2.1, name: 'Liquidity management', short: 'Liquidity management', role: 'Prepared money, now at OneTap’s own bank' },
      settlement: { position: at(4.9, 8.7), scale: 0.9, radius: 1.2, height: 1.9, role: 'Settlement department' },
    },
    without: ['f-salaam-settle', 'f-zbank-settle', 'f-sips-slnps', 'f-zbank-liq', 'i-ledger-settle'],
    links: [
      F('evc', 'salaam', 'confirmed', 'Money behind EVC Plus balances', [[-11.4, 1.9], [-11.4, 4.3]], 'f-evc-salaam'), F('zaad', 'zbank', 'unverified', 'Money behind ZAAD balances', [[11.4, 1.9], [11.4, 4.3]], 'f-zaad-zbank'),
      F('salaam', 'sips', 'confirmed', 'Interbank payments inside Somalia', [[-11.4, 6.7], [-11.4, 8.7]], 'f-salaam-sips'), F('zbank', 'slnps', 'unverified', 'Payments inside Somaliland', [[11.4, 6.7], [11.4, 8.7]], 'f-zbank-slnps'),
      F('salaam', 'ownbank', 'unverified', 'Interbank transfers between EVC Plus’s bank and the OneTap bank', [[-10.2, 5.2], [-8.1, 5.2], [-8.1, 2.3], [-1.7, 2.3]], 'f-salaam-liq'),
      F('zbank', 'ownbank', 'unverified', 'Interbank transfers with ZAAD’s bank. No route is known', [[10.2, 5.2], [8.1, 5.2], [8.1, 2.3], [1.7, 2.3]]),
      F('ownbank', 'd-treasury', 'proposed', 'The bank’s own money', [[1.0, 3.6], [1.0, 4.6]]), F('d-treasury', 'liquidity', 'proposed', 'Prepared money', [[2.7, 5.6], [3.5, 5.6]]),
      F('ownbank', 'd-accounts', 'proposed', 'Customer deposits, only with a licence', [[-1.7, 2.9], [-4.9, 2.9], [-4.9, 4.5]]), F('liquidity', 'settlement', 'proposed', 'Settlement cover', [[4.9, 6.7], [4.9, 7.6]]),
      F('settlement', 'sips', 'unverified', 'Direct membership, if SIPS admits the bank', [[4.9, 9.9], [4.9, 11.4], [-9.0, 11.4], [-9.0, 9.9], [-10.1, 9.9]]),
      I('core', 'ownbank', 'proposed', 'Instructions to OneTap’s own bank', 0.8), I('d-core', 'd-accounts', 'proposed', 'Balances'), I('d-core', 'd-risk', 'proposed', 'Exposure'), I('d-core', 'd-compliance', 'proposed', 'Alerts'), I('d-core', 'd-recon', 'proposed', 'Entries'),
      I('ledger', 'settlement', 'proposed', 'Recorded obligations', 1.2), O('regso', 'ownbank', 'unverified', 'A banking licence, not granted'),
    ],
    slab: { at: [0, 5.75], size: [13.9, 9.7] },
    plates: [{ text: 'OneTap bank: hypothetical, subject to licensing', at: [-1.9, 10.2], width: 8, tone: 'navy', y: 0.16 }],
  }),
  institution: build('institution', {
    use: ['institution', 'safeguard', 'i-compliance'],
    move: { salaam: { position: at(-6.4, 5.2) }, zbank: { position: at(6.4, 5.2) }, liquidity: { position: at(2.1, 5.2), scale: 0.88, radius: 1.55, height: 2.3 }, settlement: { position: at(0, 8.8) }, sips: { position: at(-4.2, 10.4) }, slnps: { position: at(4.2, 10.4) } },
    without: ['f-sips-slnps', 'f-salaam-liq'],
    links: [
      F('evc', 'salaam', 'confirmed', 'Money behind EVC Plus balances', [[-11.4, 1.9], [-11.4, 5.2], [-7.9, 5.2]], 'f-evc-salaam'), F('zaad', 'zbank', 'unverified', 'Money behind ZAAD balances', [[11.4, 1.9], [11.4, 5.2], [7.9, 5.2]], 'f-zaad-zbank'),
      F('salaam', 'safeguard', 'proposed', 'Collected customer money', [[-4.9, 5.2], [-3.4, 5.2]]), F('safeguard', 'liquidity', 'proposed', 'Cover for payouts', [[-1.2, 5.2], [0.6, 5.2]]),
      F('zbank', 'liquidity', 'proposed', 'Collections, payouts and rebalancing', [[4.9, 5.2], [3.7, 5.2]], 'f-zbank-liq'),
      F('salaam', 'settlement', 'proposed', 'Net settlement between partners', [[-6.0, 6.5], [-6.0, 8.6], [-1.4, 8.6]], 'f-salaam-settle'), F('zbank', 'settlement', 'proposed', 'Net settlement between partners', [[6.0, 6.5], [6.0, 8.6], [1.4, 8.6]], 'f-zbank-settle'),
      F('salaam', 'sips', 'confirmed', 'Interbank payments inside Somalia', [[-7.3, 6.5], [-7.3, 10.4], [-5.4, 10.4]], 'f-salaam-sips'), F('zbank', 'slnps', 'unverified', 'Payments inside Somaliland', [[7.3, 6.5], [7.3, 10.4], [5.4, 10.4]], 'f-zbank-slnps'),
      I('core', 'institution', 'proposed', 'Transfers under the institution’s responsibility', 0.8), I('institution', 'safeguard', 'proposed', 'Instructions and daily balance checks'), I('institution', 'i-compliance', 'proposed', 'Alerts and reports'), O('regso', 'institution', 'unverified', 'A payment licence, not granted'),
    ],
    slab: { at: [0, 1.9], size: [7.4, 3.1] },
    plates: [{ text: 'A payment licence is not a banking licence', at: [-1.5, 12.1], width: 6.4, tone: 'navy' }],
  }),
  network: build('network', {
    use: ['recon', 'part1', 'part2'], drop: ['notify'],
    move: {
      core: { name: 'OneTap network switch', short: 'OneTap network switch', role: 'Connects every participant', shape: 'switch', purpose: 'Receives a message from one participant and passes it to another under shared rules.', transferRole: 'Moves instructions between participants. It is a technology network and never holds their money.' },
      validator: { position: [0, DECK_Y, -9.0] }, regso: { position: at(-11.4, -8.4) }, regsl: { position: at(11.4, -8.4) },
    },
    links: [I('ledger', 'recon', 'proposed', 'Entries to compare', 1.6), I('core', 'recon', 'proposed', 'Partner statements'), I('part1', 'gateway', 'unverified', 'The same connection standard as everyone else', 1.2), I('part2', 'gateway', 'unverified', 'The same connection standard as everyone else', 1.2)],
    plates: [{ text: 'Settlement stays outside the network, at licensed institutions', at: [0, 11.5], width: 8.6, tone: 'navy' }],
  }),
  hybrid: build('hybrid', {
    use: ['bank2', 'zbank2', 'institution', 'recon'], drop: ['notify'],
    move: { ...TWO_SIDED.move, recon: { position: [0, DECK_Y, -9.0] }, institution: { position: at(0, 10), name: 'Payment institution (possible later step)', short: 'Possible later licence', scale: 0.85, height: 2.2, radius: 1.15 } },
    without: TWO_SIDED.without,
    links: [...TWO_SIDED.links, I('core', 'recon', 'proposed', 'Partner statements'), I('settlement', 'institution', 'proposed', 'A possible later step, subject to licensing')],
    plates: [{ text: 'Own technology, several partners, licences later', at: [0, 11.65], width: 7, tone: 'navy' }],
  }),
  wallets: build('wallets', {
    use: ['edahab', 'mycash', 'ebesa'], move: { regso: { position: at(-11.4, -8.4) } },
    links: [I('edahab', 'gateway', 'unverified', 'Requests, approvals and status', 1.6), I('mycash', 'gateway', 'unverified', 'Requests, approvals and status', 1.4), I('ebesa', 'gateway', 'unverified', 'Requests, approvals and status', 1.8), F('ebesa', 'sips', 'unverified', 'Through IBS Bank', [[-12.9, 6.4], [-12.9, 9.7], [-5.7, 9.7]])],
    plates: [{ text: 'Every wallet needs its own drawer', at: [-1.2, 11.9], width: 5.8, tone: 'navy' }],
  }),
  countries: build('countries', {
    use: ['newwallet', 'newbank', 'newreg'],
    links: [I('newwallet', 'gateway', 'unverified', 'Requests, approvals and status', 1.6), I('core', 'newbank', 'unverified', 'Payment instructions', 1), F('newwallet', 'newbank', 'unverified', 'Money behind balances in another currency', [[11.3, 4.6], [9.2, 4.6], [9.2, 6.5]]), O('newreg', 'core', 'unverified', 'A third permission')],
    plates: [{ text: 'A new country adds a regulator, a bank and a currency', at: [-1.6, 11.9], width: 7.6, tone: 'navy' }],
  }),
};

/* Routing over whichever scene is shown --------------------------------------------- */

/** Shortest path of one kind of line. Empty when the two are not connected that way. */
export function path(scene: SceneModel, kind: Connection['kind'], from: NodeId, to: NodeId, avoid: ReadonlySet<NodeId> = new Set()): Hop[] {
  const seen = new Map<NodeId, { prev: NodeId; hop: Hop } | null>([[from, null]]);
  const queue: NodeId[] = [from];
  while (queue.length) {
    const here = queue.shift()!;
    if (here === to) break;
    for (const c of scene.connections) {
      if (c.kind !== kind) continue;
      const next = c.from === here ? c.to : c.to === here ? c.from : null;
      if (!next || seen.has(next) || (avoid.has(next) && next !== to)) continue;
      seen.set(next, { prev: here, hop: { id: c.id, rev: c.to === here } });
      queue.push(next);
    }
  }
  const out: Hop[] = [];
  for (let n: NodeId | undefined = to; n && n !== from; ) {
    const step = seen.get(n);
    if (!step) return [];
    out.unshift(step.hop);
    n = step.prev;
  }
  return out;
}

/** Translate an event written for the basic scene into another one, swapping components where a backup is in use. */
export function adaptEvent(e: SimEvent, scene: SceneModel, swap: Partial<Record<NodeId, NodeId>> = {}): SimEvent {
  const has = new Set(scene.nodes.map((n) => n.id));
  const to = (n: NodeId) => swap[n] ?? n;
  const hops = (list: Hop[], kind: Connection['kind']) => {
    const out = list.flatMap((h) => {
      const c = CONNECTION[h.id];
      if (!c) return [h];
      const [a, b] = h.rev ? [c.to, c.from] : [c.from, c.to];
      return has.has(to(a)) && has.has(to(b)) ? path(scene, kind, to(a), to(b)) : [];
    });
    return out.filter((h, i) => out.findIndex((x) => x.id === h.id && !!x.rev === !!h.rev) === i);
  };
  return { ...e, info: hops(e.info, 'information'), funds: hops(e.funds, 'funds'), nodes: [...new Set(e.nodes.map(to))].filter((n) => has.has(n)) };
}

const SECOND = 'This only works if the second bank already has a signed agreement, a tested connection and its own prepared money.';
/** Faults a design can route around. Everything else hits every design equally. */
export const WORKAROUND: Record<ArchId, Partial<Record<FaultId, string>>> = {
  single: {}, institution: {}, network: {},
  multi: { bank_rejects: `The next bank is asked instead. ${SECOND}`, partner_terminates: `Transfers move to the remaining banks. ${SECOND}`, bank_api_down: `The router marks the bank as down and picks the next. ${SECOND}`, bank_unavailable: `The router marks the bank as down and picks the next. ${SECOND}` },
  hybrid: { bank_rejects: `The next bank is asked instead. ${SECOND}`, partner_terminates: `Transfers move to the other bank. ${SECOND}`, bank_api_down: `The router marks the bank as down and picks the next. ${SECOND}`, bank_unavailable: `The router marks the bank as down and picks the next. ${SECOND}` },
  bank: {
    bank_rejects: 'OneTap’s own bank holds the prepared money instead. This assumes it is licensed and can reach the wallet’s bank, and neither is established.',
    partner_terminates: 'OneTap’s own bank takes over the account. The wallet operators and their banks still have to cooperate.',
  },
};

export const ARCH_OF: Record<ModelId, ArchId> = { partner: 'single', bank: 'bank', institution: 'institution', network: 'network', hybrid: 'hybrid' };
export const MODEL_OF: Record<ArchId, ModelId> = { single: 'partner', multi: 'partner', bank: 'bank', institution: 'institution', network: 'network', hybrid: 'hybrid' };

/* What still works when something is switched off ------------------------------------ */
const SIDE_BANKS: Record<'evc' | 'zaad', NodeId[]> = { evc: ['salaam', 'bank2', 'bank3'], zaad: ['zbank', 'zbank2'] };
export interface Assessment { works: boolean; headline: string; reasons: string[]; settlement: boolean; event: SimEvent; swap: Partial<Record<NodeId, NodeId>> }

export function assess(scene: SceneModel, down: ReadonlySet<NodeId>): Assessment {
  const has = (id: NodeId) => scene.nodes.some((n) => n.id === id);
  const label = (id: NodeId) => scene.nodes.find((n) => n.id === id)?.short ?? id;
  const reasons: string[] = [];
  let works = true;
  const chosen: Record<'evc' | 'zaad', NodeId> = { evc: 'salaam', zaad: 'zbank' };
  for (const side of ['evc', 'zaad'] as const) {
    const banks = SIDE_BANKS[side].filter(has);
    const up = banks.filter((b) => !down.has(b));
    const name = side === 'evc' ? 'EVC Plus' : 'ZAAD';
    if (!up.length) {
      works = false;
      reasons.push(banks.length > 1 ? `Every bank on the ${name} side is down.` : `The only bank on the ${name} side is down, and there is no second route.`);
    } else {
      chosen[side] = up[0];
      if (up[0] !== banks[0]) reasons.push(`${label(banks[0])} is down, so the router uses ${label(up[0])}. That bank needs an agreement and its own prepared money first.`);
    }
    if (down.has(side)) { works = false; reasons.push(`${name} does not answer. No design can replace the wallet the customer uses.`); }
  }
  for (const id of ['gateway', 'core', 'auth', 'validator', 'routing', 'ledger'] as const) if (has(id) && down.has(id)) { works = false; reasons.push(`${label(id)} is down. This is OneTap’s own system, so OneTap has to keep a second copy ready.`); }
  if (down.has('liquidity')) { works = false; reasons.push('The prepared money cannot be reached, so payouts wait.'); }
  if (down.has('ownbank')) { works = false; reasons.push('OneTap’s own bank is down. Owning the bank moves the single point of failure in-house. It does not remove it.'); }
  for (const id of ['d-core', 'd-treasury'] as const) if (down.has(id)) { works = false; reasons.push(`${label(id)} is down, so the OneTap bank cannot release money.`); }
  if (down.has('safeguard')) { works = false; reasons.push('The safeguarded account cannot be reached. The licence does not help, because the money is at a bank.'); }
  if (down.has('institution') && scene.id === 'institution') { works = false; reasons.push('The licensed entity cannot operate, so nobody is authorised to run the transfer.'); }
  const settlement = !['settlement', 'sips', 'slnps'].some((id) => down.has(id as NodeId));
  if (!settlement) reasons.push(works ? 'Customers can still be paid from prepared money. Partners cannot settle, so the drawers run down until this is fixed.' : 'Settlement is also stopped.');
  for (const id of ['recon', 'd-recon', 'd-compliance', 'd-risk', 'd-accounts', 'i-compliance', 'notify'] as const) if (down.has(id)) reasons.push(`${label(id)} is down. Transfers continue for now, with ${id === 'notify' ? 'customers not being told the result' : id.includes('recon') ? 'differences going unnoticed' : 'checks missing. A licensed firm would normally have to stop'}.`);
  if (!down.size) reasons.push('Every component is up. Switch one off to see what depends on it.');
  const swap = { salaam: chosen.evc, zbank: chosen.zaad };
  const hop = (id: string, rev?: boolean) => ({ id: id as Hop['id'], rev });
  const event = adaptEvent({
    key: 'probe', title: 'Test transfer', detail: '', outcome: works ? 'ok' : 'error', status: works ? 'processing' : 'failed', effects: [],
    info: [hop('i-evc-gw'), hop('i-gw-core'), hop('i-core-route'), hop('i-core-zbank'), hop('i-core-ledger')], funds: [hop('f-evc-salaam'), hop('f-salaam-liq'), hop('f-zbank-liq', true), hop('f-zaad-zbank', true)], nodes: [],
  }, scene, swap);
  const dead = (h: Hop) => { const c = scene.connections.find((x) => x.id === h.id); return !!c && (down.has(c.from) || down.has(c.to)); };
  return { works, settlement, reasons, swap, headline: works ? (settlement ? 'A transfer would go through' : 'Transfers work, settlement does not') : 'A transfer would stop', event: { ...event, info: event.info.filter((h) => !dead(h)), funds: works ? event.funds.filter((h) => !dead(h)) : [] } };
}
