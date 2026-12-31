import type { NodeId } from '@/simulation/engine/types';
import type { Evidence } from './status';

export type Layer = 'information' | 'funds' | 'wallet' | 'oversight';

export interface InfraNode {
  id: NodeId;
  name: string;
  short: string;
  role: string;
  layer: Layer;
  /** Whether the component itself is established. Each connection carries its own status. */
  evidence: Evidence;
  currentStatus: string;
  /** Status of the component's link to OneTap or, for internal modules, of the design. */
  connection: Evidence;
  connectionNote: string;
  purpose: string;
  receives: string[];
  sends: string[];
  dependsOn: NodeId[];
  transferRole: string;
  technical: string[];
  /** x, y (ground of its level), z. */
  position: [number, number, number];
  /** Height at which the label floats, and lines attach. */
  height: number;
  /** Footprint radius, for the plinth and the selection ring. */
  radius: number;
  /** Model to draw, when it is not the one for this id. */
  shape?: string;
  scale?: number;
}

export const DECK_Y = 1.5;

export const NODES: InfraNode[] = [
  {
    id: 'evc', name: 'EVC Plus', short: 'EVC Plus', role: 'Wallet network, Somalia', layer: 'wallet',
    evidence: 'confirmed', currentStatus: 'Operating wallet run by Hormuud and regulated by the Central Bank of Somalia.',
    connection: 'unverified', connectionNote: 'No OneTap agreement or API access exists. Access must be requested from the operator.',
    purpose: 'Holds customers’ mobile money accounts and lets them approve payments from their phone.',
    receives: ['Collection requests to approve', 'Payout instructions for its customers', 'Final transfer status'],
    sends: ['Transfer requests', 'Approval or rejection of a collection', 'Payout confirmation'],
    dependsOn: ['salaam', 'gateway'],
    transferRole: 'The sender’s wallet when money goes to ZAAD, and the recipient’s wallet when it comes back.',
    technical: [
      'Each wallet balance is backed by real money at the operator’s bank. The balance on the phone is a claim on that money.',
      'The customer approves with a PIN in their own wallet. OneTap would never see or store it.',
      'How a third party may request a collection from EVC Plus is unknown until the operator confirms it.',
    ],
    position: [-11.4, 0, 0.6], height: 4.3, radius: 1.45,
  },
  {
    id: 'zaad', name: 'ZAAD', short: 'ZAAD', role: 'Wallet network, Somaliland', layer: 'wallet',
    evidence: 'confirmed', currentStatus: 'Operating wallet run by Telesom and supervised by the Central Bank of Somaliland.',
    connection: 'unverified', connectionNote: 'No OneTap agreement or API access exists. ZAAD is under a different regulator from EVC Plus.',
    purpose: 'Holds customers’ mobile money accounts in Somaliland and lets them approve payments from their phone.',
    receives: ['Collection requests to approve', 'Payout instructions for its customers', 'Final transfer status'],
    sends: ['Transfer requests', 'Approval or rejection of a collection', 'Payout confirmation'],
    dependsOn: ['zbank', 'gateway'],
    transferRole: 'The recipient’s wallet when money comes from EVC Plus, and the sender’s wallet in the other direction.',
    technical: [
      'Research 110 recommends adding ZAAD at a later stage, because it brings a second regulator and a second payment system.',
      'No bank is publicly linked to both EVC Plus and ZAAD.',
      'Telesom and the Somaliland authorities would both need to agree before any integration.',
    ],
    position: [11.4, 0, 0.6], height: 4.3, radius: 1.45,
  },
  {
    id: 'core', name: 'OneTap Core', short: 'OneTap Core', role: 'Transfer orchestration', layer: 'information',
    evidence: 'proposed', currentStatus: 'Concept only. It runs here as a local simulation.',
    connection: 'proposed', connectionNote: 'Designed to sit between approved integrations. None are in place.',
    purpose: 'Coordinates each transfer: what has happened, what must happen next and what to do when something fails.',
    receives: ['Authenticated requests from the gateway', 'Results from validator, routing and partners'],
    sends: ['Collection and payout instructions', 'Events to the ledger', 'Status changes to notifications'],
    dependsOn: ['gateway', 'validator', 'routing', 'ledger'],
    transferRole: 'Moves the transfer from one stage to the next. It carries instructions and never holds the money.',
    technical: [
      'Collection and payout are separate steps with separate outcomes. The core tracks both and never assumes they succeed together.',
      'It is a state machine: processing, completed, pending, failed, reversal required, refunded. Any other change is refused.',
      'An unknown payout result is held as unknown until the destination answers.',
    ],
    position: [0, DECK_Y, -5.3], height: 2.3, radius: 1.75,
  },
  {
    id: 'gateway', name: 'API Gateway', short: 'API Gateway', role: 'Entry point', layer: 'information',
    evidence: 'proposed', currentStatus: 'Proposed OneTap module. Not deployed.',
    connection: 'proposed', connectionNote: 'Internal design. Its links out to each wallet are unverified.',
    purpose: 'The single door into OneTap. It accepts transfer requests and passes on only those that are well formed and authorised.',
    receives: ['Transfer requests', 'Collection and payout results'],
    sends: ['Credentials to authentication', 'Accepted requests to the core', 'Instructions and status to wallets'],
    dependsOn: ['auth', 'core'],
    transferRole: 'Stage 1. Gives the request a reference and reads its idempotency key.',
    technical: [
      'Would enforce encrypted transport, request size limits and rate limits per client.',
      'Every request must carry an idempotency key so a retry can be recognised.',
      'No public endpoint exists, so none is shown in this application.',
    ],
    position: [0, DECK_Y, -2.0], height: 1.75, radius: 1.15,
  },
  {
    id: 'auth', name: 'Authentication Service', short: 'Authentication', role: 'Identity and permissions', layer: 'information',
    evidence: 'proposed', currentStatus: 'Proposed OneTap module. Not deployed.',
    connection: 'proposed', connectionNote: 'Internal design.',
    purpose: 'Confirms which system is calling and what it is allowed to do.',
    receives: ['Caller credentials from the gateway'],
    sends: ['Verified identity and permissions, or a rejection'],
    dependsOn: ['gateway'],
    transferRole: 'Stage 2. If it fails, the transfer stops before any money is collected.',
    technical: [
      'Authenticates systems, not wallet customers. Customers approve payments inside their own wallet.',
      'Would use short-lived credentials limited to specific actions, such as creating transfers.',
    ],
    position: [-4.9, DECK_Y, -3.0], height: 2.0, radius: 1.1,
  },
  {
    id: 'validator', name: 'Transaction Validator', short: 'Validator', role: 'Rules and limits', layer: 'information',
    evidence: 'proposed', currentStatus: 'Proposed OneTap module. Not deployed.',
    connection: 'proposed', connectionNote: 'Internal design. Real limits would come from regulators and partners.',
    purpose: 'Checks the amount, destination, required fields and rules before money is touched.',
    receives: ['Transfer details from the core'],
    sends: ['Pass, or a specific reason for rejection'],
    dependsOn: ['core', 'ledger'],
    transferRole: 'Stage 3. Rejecting here costs the sender nothing.',
    technical: [
      'Looks up the idempotency key. A repeat returns the original result; a reused key with changed details is refused.',
      'This demo uses invented limits of $1 to $1,000 per transfer.',
      'Fraud and sanctions checks would also belong here in a licensed service.',
    ],
    position: [-4.9, DECK_Y, -7.7], height: 2.0, radius: 1.1,
  },
  {
    id: 'routing', name: 'Routing Engine', short: 'Routing', role: 'Route selection', layer: 'information',
    evidence: 'proposed', currentStatus: 'Proposed OneTap module. Not deployed.',
    connection: 'proposed', connectionNote: 'Internal design. No verified route from EVC Plus to ZAAD exists to select.',
    purpose: 'Decides which integration and destination route should handle a transfer.',
    receives: ['Destination wallet and amount', 'Available destination liquidity'],
    sends: ['Chosen route, or a hold when no route can pay'],
    dependsOn: ['core', 'liquidity'],
    transferRole: 'Stage 6. Checks that the destination side can pay before an instruction is sent.',
    technical: [
      'Each partner would sit behind an adapter with the same interface, so adding a wallet does not change the core.',
      'Research 110 suggests a realistic route inside Somalia: wallet, its bank, SIPS, the other bank, the other wallet.',
    ],
    position: [4.9, DECK_Y, -7.7], height: 2.0, radius: 1.1,
  },
  {
    id: 'ledger', name: 'Transaction Ledger', short: 'Ledger', role: 'Record of events', layer: 'information',
    evidence: 'proposed', currentStatus: 'Proposed OneTap module. Simulated locally.',
    connection: 'proposed', connectionNote: 'Internal design.',
    purpose: 'Keeps the permanent record of every event, status and obligation.',
    receives: ['Collection and payout results', 'Refund results'],
    sends: ['Obligations to the settlement layer', 'Original results for repeated requests'],
    dependsOn: ['core'],
    transferRole: 'Stages 8 and 9. Records both legs, then the amount one side now owes the other.',
    technical: [
      'Append-only: a refund adds new entries and never edits the old ones.',
      'It records money held elsewhere. It is not an account and holds no funds.',
      'Would be compared daily with partner records to find differences.',
    ],
    position: [4.9, DECK_Y, -3.0], height: 1.8, radius: 1.1,
  },
  {
    id: 'notify', name: 'Notification Service', short: 'Notifications', role: 'Status updates', layer: 'information',
    evidence: 'proposed', currentStatus: 'Proposed OneTap module. Not deployed.',
    connection: 'proposed', connectionNote: 'Internal design.',
    purpose: 'Tells both sides what happened, including when a transfer is waiting.',
    receives: ['Status changes from the core'],
    sends: ['Status updates through the gateway'],
    dependsOn: ['core', 'gateway'],
    transferRole: 'Stage 10. Sends the final status.',
    technical: ['Failed deliveries would be retried. A missed notification never changes the transaction itself.'],
    position: [0, DECK_Y, -9.1], height: 2.5, radius: 0.95,
  },
  {
    id: 'salaam', name: 'Salaam Somali Bank', short: 'Salaam Somali Bank', role: 'Banking partner, EVC Plus side', layer: 'funds',
    evidence: 'confirmed', currentStatus: 'Partner bank of EVC Plus according to Research 110.',
    connection: 'unverified', connectionNote: 'Its relationship with EVC Plus is confirmed in research. A link to OneTap does not exist.',
    purpose: 'Holds the real money behind EVC Plus balances and moves it between institutions.',
    receives: ['Collected funds from the EVC Plus side', 'Settlement from the other side'],
    sends: ['Payout funds for EVC Plus customers', 'Settlement to the other side'],
    dependsOn: ['evc', 'settlement'],
    transferRole: 'Source-side bank for EVC Plus to ZAAD. Destination-side bank in the other direction.',
    technical: [
      'Research found no public developer APIs at Somali banks. Bank and wallet links exist through private, one-to-one agreements.',
      'Any instruction channel to the bank would need a contract and regulatory approval.',
    ],
    position: [-6.2, 0, 3.4], height: 2.7, radius: 1.6,
  },
  {
    id: 'zbank', name: 'ZAAD banking partner — unverified', short: 'ZAAD bank (unverified)', role: 'Banking partner, ZAAD side', layer: 'funds',
    evidence: 'unverified', currentStatus: 'Unknown. The research does not identify ZAAD’s banking partner.',
    connection: 'unverified', connectionNote: 'A placeholder for whichever licensed institution holds ZAAD’s funds.',
    purpose: 'Stands for the institution that would hold the real money behind ZAAD balances.',
    receives: ['Collected funds from the ZAAD side', 'Settlement from the other side'],
    sends: ['Payout funds for ZAAD customers', 'Settlement to the other side'],
    dependsOn: ['zaad', 'settlement'],
    transferRole: 'Destination-side bank for EVC Plus to ZAAD. Source-side bank in the other direction.',
    technical: [
      'The name stays generic until a real relationship is confirmed.',
      'Questions to answer: which bank, under which agreement, and whether it can settle with a bank in Somalia.',
    ],
    position: [6.2, 0, 3.4], height: 2.7, radius: 1.6,
  },
  {
    id: 'liquidity', name: 'Liquidity Pools', short: 'Liquidity pools', role: 'Two drawers, one per side', layer: 'funds',
    evidence: 'proposed', currentStatus: 'Illustrative balances only. The levels follow the simulator.',
    connection: 'proposed', connectionNote: 'Depends on partners agreeing to prefund each side.',
    purpose: 'Money prepared in advance on each side, so a recipient can be paid at once.',
    receives: ['Collected funds on the source side', 'Rebalancing after settlement'],
    sends: ['Payouts on the destination side'],
    dependsOn: ['salaam', 'zbank', 'settlement'],
    transferRole: 'Stages 5 and 7. One drawer fills as the sender pays; the other empties as the recipient is paid.',
    technical: [
      'The funds would sit at regulated partners. OneTap would see balances and would not own them.',
      'Money collected from a sender is not available for other payouts until that transfer is resolved.',
      'When traffic runs mostly one way, one drawer empties and payouts must wait for rebalancing.',
    ],
    position: [0, 0, 3.4], height: 2.6, radius: 1.75,
  },
  {
    id: 'settlement', name: 'Settlement Layer', short: 'Settlement', role: 'Clearing obligations', layer: 'funds',
    evidence: 'proposed', currentStatus: 'Concept only. The beam tilts with the simulated net obligation.',
    connection: 'proposed', connectionNote: 'No settlement arrangement between the two sides is known.',
    purpose: 'Works out what one side owes the other and has partners pay the difference.',
    receives: ['Obligations from the ledger', 'Settlement funds from the side that owes'],
    sends: ['Settlement funds to the side that is owed'],
    dependsOn: ['ledger', 'salaam', 'zbank'],
    transferRole: 'After stage 9. The customer is already finished; partners square up later.',
    technical: [
      'Netting: $900 one way and $400 the other settles as a single $500 payment.',
      'Timing, currency, accounts and dispute rules would be set by contract and by both regulators.',
    ],
    position: [0, 0, 6.9], height: 2.1, radius: 1.35,
  },
  {
    id: 'sips', name: 'SIPS', short: 'SIPS', role: 'Somalia’s instant payment system', layer: 'funds',
    evidence: 'confirmed', currentStatus: 'Operating. Connects banks in Somalia; mobile money operators are the next stated priority.',
    connection: 'unverified', connectionNote: 'Whether OneTap or a wallet operator could use it for this route is not established.',
    purpose: 'Somalia’s national instant payment system, which moves money between participating banks.',
    receives: ['Interbank payments from member banks'],
    sends: ['Interbank payments to member banks'],
    dependsOn: ['salaam'],
    transferRole: 'A possible settlement route inside Somalia. It does not reach ZAAD.',
    technical: [
      'Research 110 describes a realistic route between southern wallets: wallet, its bank, SIPS, other bank, other wallet.',
      'The MyCash app already shows a “SIPS Transfer” feature.',
    ],
    position: [-4.4, 0, 9.7], height: 1.35, radius: 1.25,
  },
  {
    id: 'slnps', name: 'Somaliland payment system', short: 'Somaliland payment system', role: 'Separate national system', layer: 'funds',
    evidence: 'confirmed', currentStatus: 'Described in the research as a separate, Mojaloop-based system.',
    connection: 'unverified', connectionNote: 'Interoperability with SIPS is not established. The gap between the two is real.',
    purpose: 'The payment system on ZAAD’s side, supervised by the Central Bank of Somaliland.',
    receives: ['Payments from its own participants'],
    sends: ['Payments to its own participants'],
    dependsOn: ['zbank'],
    transferRole: 'A possible route on the ZAAD side. Its participants and access rules need confirmation.',
    technical: [
      'Two systems and two regulators make this a legal question before it is a technical one.',
      'Part of the research evidence for this system is an opinion article, so its details should be checked directly.',
    ],
    position: [4.4, 0, 9.7], height: 1.35, radius: 1.25,
  },
];

export const NODE = Object.fromEntries(NODES.map((n) => [n.id, n])) as Record<NodeId, InfraNode>;
