import type { Evidence } from './status';

export type InstitutionId =
  | 'evc' | 'edahab' | 'mycash' | 'ebesa' | 'zaad'
  | 'salaam' | 'dahabshiil' | 'amal' | 'ibs' | 'zbank'
  | 'sips' | 'slnps' | 'onetap';

export interface Institution {
  id: InstitutionId;
  name: string;
  kind: string;
  evidence: Evidence;
  jurisdiction: 'Somalia' | 'Somaliland' | 'OneTap';
  role: string;
  known: string[];
  unknown: string[];
  x: number;
  y: number;
}

/** Facts come from Research 110. Anything it does not state sits under `unknown`. */
export const INSTITUTIONS: Institution[] = [
  { id: 'evc', name: 'EVC Plus', kind: 'Mobile wallet', evidence: 'confirmed', jurisdiction: 'Somalia', x: 90, y: 160, role: 'The Somalia side of the EVC Plus to ZAAD demonstration.', known: ['Regulated by the Central Bank of Somalia', 'Partner bank: Salaam Somali Bank', 'In daily use in Mogadishu and Kismaayo'], unknown: ['Whether Hormuud would give a third party access', 'Technical method for collections and payouts'] },
  { id: 'edahab', name: 'eDahab', kind: 'Mobile wallet', evidence: 'confirmed', jurisdiction: 'Somalia', x: 90, y: 270, role: 'A likely early integration in the research’s recommended order.', known: ['Partner bank: Dahabshiil Bank', 'Independent developer packages show collection and payout functions'], unknown: ['Official confirmation that an eDahab API is offered', 'Terms, limits and test access'] },
  { id: 'mycash', name: 'MyCash', kind: 'Mobile wallet', evidence: 'confirmed', jurisdiction: 'Somalia', x: 90, y: 380, role: 'Evidence that a wallet can reach SIPS through its bank.', known: ['Partner bank: Amal Bank', 'The app shows a “SIPS Transfer” feature'], unknown: ['No public API was found', 'How the SIPS Transfer feature works in detail'] },
  { id: 'ebesa', name: 'eBesa', kind: 'Mobile wallet', evidence: 'confirmed', jurisdiction: 'Somalia', x: 90, y: 490, role: 'Part of the research’s recommended first group of four wallets.', known: ['Partner bank: IBS Bank', 'In daily use in Mogadishu'], unknown: ['No public API was found', 'Interest in third-party integration'] },
  { id: 'salaam', name: 'Salaam Somali Bank', kind: 'Bank', evidence: 'confirmed', jurisdiction: 'Somalia', x: 305, y: 160, role: 'Holds the money behind EVC Plus balances. Source-side partner in the demonstration.', known: ['Partner bank of EVC Plus', 'Can reach the other three banks through SIPS'], unknown: ['No public developer API was identified', 'Willingness to support a bridge service'] },
  { id: 'dahabshiil', name: 'Dahabshiil Bank', kind: 'Bank', evidence: 'confirmed', jurisdiction: 'Somalia', x: 305, y: 270, role: 'Holds the money behind eDahab balances.', known: ['Partner bank of eDahab', 'Can reach the other three banks through SIPS'], unknown: ['No public developer API was identified'] },
  { id: 'amal', name: 'Amal Bank', kind: 'Bank', evidence: 'confirmed', jurisdiction: 'Somalia', x: 305, y: 380, role: 'Holds the money behind MyCash balances.', known: ['Partner bank of MyCash', 'Can reach the other three banks through SIPS'], unknown: ['No public developer API was identified'] },
  { id: 'ibs', name: 'IBS Bank', kind: 'Bank', evidence: 'confirmed', jurisdiction: 'Somalia', x: 305, y: 490, role: 'Holds the money behind eBesa balances.', known: ['Partner bank of eBesa', 'Can reach the other three banks through SIPS'], unknown: ['No public developer API was identified'] },
  { id: 'sips', name: 'SIPS', kind: 'Instant payment system', evidence: 'confirmed', jurisdiction: 'Somalia', x: 520, y: 380, role: 'Moves money between banks inside Somalia. The realistic route: wallet, its bank, SIPS, other bank, other wallet.', known: ['Connects banks in Somalia', 'The Central Bank named mobile money operators as its next priority'], unknown: ['Whether a third party can start payments through it', 'Any connection to Somaliland’s system'] },
  { id: 'onetap', name: 'OneTap', kind: 'Proposed bridge', evidence: 'proposed', jurisdiction: 'OneTap', x: 633, y: 40, role: 'Would carry instructions and status between approved partners. It would not hold or move the money.', known: ['A concept shown here as a local simulation'], unknown: ['Licence needed, in one or both jurisdictions', 'Which partners would agree to take part'] },
  { id: 'slnps', name: 'Somaliland payment system', kind: 'Separate national system', evidence: 'confirmed', jurisdiction: 'Somaliland', x: 745, y: 380, role: 'The payment system on ZAAD’s side.', known: ['Separate from SIPS', 'Described in the research as Mojaloop-based'], unknown: ['Whether it can exchange payments with SIPS', 'Its participants and access rules'] },
  { id: 'zaad', name: 'ZAAD', kind: 'Mobile wallet', evidence: 'confirmed', jurisdiction: 'Somaliland', x: 745, y: 160, role: 'The Somaliland side of the demonstration. The research recommends adding it at a later stage.', known: ['Run by Telesom', 'Supervised by the Central Bank of Somaliland'], unknown: ['Its banking partner', 'Whether Telesom would allow third-party access'] },
  { id: 'zbank', name: 'ZAAD banking partner', kind: 'Unidentified institution', evidence: 'unverified', jurisdiction: 'Somaliland', x: 745, y: 270, role: 'Stands for the institution that holds the money behind ZAAD balances.', known: ['No bank is publicly linked to both EVC Plus and ZAAD'], unknown: ['The name of the institution', 'Its agreement with ZAAD', 'Whether it can settle with a bank in Somalia'] },
];

export interface Link { from: InstitutionId; to: InstitutionId; evidence: Evidence; kind: 'funds' | 'information'; note: string }
export const LINKS: Link[] = [
  { from: 'evc', to: 'salaam', evidence: 'confirmed', kind: 'funds', note: 'Wallet and partner bank' },
  { from: 'edahab', to: 'dahabshiil', evidence: 'confirmed', kind: 'funds', note: 'Wallet and partner bank' },
  { from: 'mycash', to: 'amal', evidence: 'confirmed', kind: 'funds', note: 'Wallet and partner bank' },
  { from: 'ebesa', to: 'ibs', evidence: 'confirmed', kind: 'funds', note: 'Wallet and partner bank' },
  { from: 'salaam', to: 'sips', evidence: 'confirmed', kind: 'funds', note: 'Interbank payments' },
  { from: 'dahabshiil', to: 'sips', evidence: 'confirmed', kind: 'funds', note: 'Interbank payments' },
  { from: 'amal', to: 'sips', evidence: 'confirmed', kind: 'funds', note: 'Interbank payments' },
  { from: 'ibs', to: 'sips', evidence: 'confirmed', kind: 'funds', note: 'Interbank payments' },
  { from: 'zaad', to: 'zbank', evidence: 'unverified', kind: 'funds', note: 'Wallet and an unidentified bank' },
  { from: 'zbank', to: 'slnps', evidence: 'unverified', kind: 'funds', note: 'Participation not confirmed' },
  { from: 'sips', to: 'slnps', evidence: 'unverified', kind: 'funds', note: 'No interoperability established' },
  { from: 'salaam', to: 'onetap', evidence: 'proposed', kind: 'information', note: 'Payment instructions, if agreed' },
  { from: 'onetap', to: 'zbank', evidence: 'proposed', kind: 'information', note: 'Payment instructions, if agreed' },
];
