/** Checked 31 December 2026. "Official" means published by the Central Bank named. It does not mean current. */
export type SourceKind = 'official' | 'research' | 'press' | 'archive' | 'industry';
export const SOURCE_KIND: Record<SourceKind, string> = { official: 'Official document', research: 'Your research', press: 'Press report', archive: 'Unofficial archive', industry: 'Industry body' };
export interface Source { id: string; title: string; publisher: string; kind: SourceKind; url?: string; note: string }
export const SOURCES: Source[] = [
  { id: 'r110', title: 'Research 110', publisher: 'OneTap, 4 November 2026', kind: 'research', note: 'The reference for every relationship shown as confirmed in this application.' },
  { id: 'fil', title: 'Financial Institutions Law 2025', publisher: 'Central Bank of Somalia', kind: 'official', url: 'https://centralbank.gov.so/wp-content/uploads/2026/08/Financial-Insitutions-Law-2025.pdf', note: 'The published text is headed as a bill. The Central Bank announced in 2025 that the President had enacted the law. Which older rules it replaced was not confirmed.' },
  { id: 'banklic', title: 'Regulation on Banking Licensing', publisher: 'Central Bank of Somalia, in effect 2 July 2022', kind: 'official', url: 'https://centralbank.gov.so/wp-content/uploads/2025/07/4.-Regulation-on-Banking-Licensing.pdf', note: 'Gives capital, deposit and decision times. It is older than the 2025 law.' },
  { id: 'mm', title: 'Mobile Money Regulation 2019', publisher: 'Central Bank of Somalia', kind: 'official', url: 'https://centralbank.gov.so/wp-content/uploads/2019/08/Mobile-Money-Regulation-2019.pdf', note: 'Later amendments exist and were not reviewed.' },
  { id: 'mtb', title: 'Licensing Regulation for money transfer businesses', publisher: 'Central Bank of Somalia', kind: 'official', url: 'https://centralbank.gov.so/wp-content/uploads/2020/06/Licensing-Regulation.pdf', note: 'Applies to money transfer businesses other than banks.' },
  { id: 'nps', title: 'National Payment System page', publisher: 'Central Bank of Somalia', kind: 'official', url: 'https://centralbank.gov.so/nps/', note: 'Describes the national system and SIPS. It names no licence categories.' },
  { id: 'npslaw', title: 'Parliament approves National Payment System Law', publisher: 'Dawan Africa, November 2025', kind: 'press', url: 'https://dawan.africa/news/somali-parliament-approves-national-payment-system-law', note: 'Lower house vote. The Upper House and the President still had to act at that time.' },
  { id: 'dawan', title: 'Somalia quietly rewired money', publisher: 'Dawan Africa, 21 December 2026', kind: 'press', url: 'https://www.dawan.africa/news/somalia-quietly-rewired-money-now-joins-global-payments', note: 'Dates the payment law to March 2026 and says wallets have no published date for joining SIPS.' },
  { id: 'sl', title: 'Bank supervision page', publisher: 'Archive of the Bank of Somaliland website, data to 2018', kind: 'archive', url: 'https://bankofsomaliland.net/bank-supervision/', note: 'States that it is an independent archive. Treat as history, not current law.' },
  { id: 'gsma', title: 'Somaliland mobile money article', publisher: 'GSMA', kind: 'industry', url: 'https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/country/somaliland/somaliland-pushing-the-mobile-money-cva-frontier/', note: 'Says the Central Bank of Somaliland supervises and regulates mobile financial services.' },
];

export interface LegalForm { id: string; name: string; what: string; may: string[]; mayNot: string[]; onetap: string; somalia: string; somaliland: string; sources: string[] }
export const LEGAL_FORMS: LegalForm[] = [
  {
    id: 'bank', name: 'Commercial bank', what: 'Takes deposits from the public and may lend, under a banking licence.', may: ['Hold customer deposits', 'Lend, within the rules', 'Settle with other banks, once admitted'],
    mayNot: ['Connect to a wallet without the operator’s agreement', 'Operate in another jurisdiction on the same licence'], onetap: 'Would need a banking licence or approval to buy a bank. Model B.',
    somalia: 'Banking business needs a Central Bank licence. The 2022 regulation asks for more than $7 million paid-up capital and a $1.5 million security deposit.', somaliland: 'An archive to 2018 names an Islamic Banking Act (No. 55/2012). Current rules and capital: unverified.', sources: ['fil', 'banklic', 'sl'],
  },
  {
    id: 'mm', name: 'Mobile money service provider', what: 'Issues wallet balances and keeps the same amount in a bank. EVC Plus and ZAAD belong here.', may: ['Issue mobile money to customers', 'Work through agents'],
    mayNot: ['Lend customers’ wallet money', 'Mix customer money with its own'], onetap: 'OneTap does not issue mobile money in any model shown. Doing so would need this authorisation.',
    somalia: 'Licence required under the 2019 regulation, with $2 million minimum capital, customer money in a commercial bank, and arrangements to work with other providers.', somaliland: 'The Central Bank supervises mobile financial services, according to GSMA. The archive says no mobile money regulation existed in 2018. Today’s rules: unverified.', sources: ['mm', 'gsma', 'sl'],
  },
  {
    id: 'mtb', name: 'Money transfer business', what: 'Takes money in one place and pays it out in another. Hawala and remittance firms are the usual examples.', may: ['Send and pay out transfers', 'Use agents'],
    mayNot: ['Take deposits', 'Call itself a bank'], onetap: 'The closest description of what a bridge does. Whether it covers wallet-to-wallet transfers must be asked. Possible form of model C.',
    somalia: 'Licence required. The regulation asks for a $60,000 performance security and an AML programme.', somaliland: 'The archive says remittance firms had no approved law in 2018. Today’s rules: unverified.', sources: ['mtb', 'fil', 'sl'],
  },
  {
    id: 'pso', name: 'Payment system operator', what: 'Runs a system through which institutions exchange payments with each other. Other payment-service categories may exist.', may: ['Set technical rules for participants', 'Pass instructions and calculate what is owed'],
    mayNot: ['Hold customer deposits', 'Settle without licensed institutions'], onetap: 'Model D could fall here. Whether a private network would be allowed beside SIPS is an open question.',
    somalia: 'A National Payment System Law gives the Central Bank power over payment service providers. The law’s text and its categories were not found.', somaliland: 'A national payment system is being developed. The archive mentions a draft act from 2018. Its status: unverified.', sources: ['npslaw', 'dawan', 'nps', 'sl'],
  },
  {
    id: 'tech', name: 'Technology provider', what: 'Supplies software to a licensed institution and never handles customer money.', may: ['Build and run software under contract', 'Pass instructions on behalf of a licensed partner'],
    mayNot: ['Hold or control customer money', 'Present the service as its own licensed service'], onetap: 'What model A assumes. It is an assumption until a regulator confirms that no licence is needed.',
    somalia: 'The 2019 mobile money regulation lets a provider outsource operations with notice to the Central Bank. Whether that fits OneTap: unverified.', somaliland: 'Unverified.', sources: ['mm'],
  },
];

export interface Jurisdiction { name: string; regulator: string; wallet: string; points: string[]; unknown: string[] }
export const JURISDICTIONS: Jurisdiction[] = [
  {
    name: 'Somalia', regulator: 'Central Bank of Somalia', wallet: 'EVC Plus',
    points: ['Publishes laws and regulations for banks, money transfer businesses and mobile money', 'Runs SIPS, live between banks since January 2025', 'Has named wallet operators as the next group to connect. No date was published by December 2026'],
    unknown: ['Which category a wallet-to-wallet bridge falls under', 'Whether older regulations still apply after the 2025 law', 'Whether a third party may start payments through SIPS'],
  },
  {
    name: 'Somaliland', regulator: 'Central Bank of Somaliland', wallet: 'ZAAD',
    points: ['Supervises ZAAD, according to Research 110 and GSMA', 'Has its own separate national payment system programme', 'Banking there is Islamic banking, according to the material found'],
    unknown: ['Current licence categories, capital and fees', 'Whether mobile money rules have been adopted since 2018', 'Who can join its payment system'],
  },
];
export interface Ecosystem { name: string; operator: string; known: [string, 'r110' | 'mm' | 'gsma' | 'dawan'][]; unknown: string[] }
export const ECOSYSTEMS: Ecosystem[] = [
  { name: 'EVC Plus', operator: 'Hormuud, Somalia', known: [['Regulated by the Central Bank of Somalia', 'r110'], ['Partner bank: Salaam Somali Bank', 'r110'], ['The 2019 regulation expects providers to work with each other', 'mm']], unknown: ['Whether a third party can collect or pay out through it', 'Price, limits and notice periods', 'Whether it would join SIPS, and when'] },
  { name: 'ZAAD', operator: 'Telesom, Somaliland', known: [['Supervised by the Central Bank of Somaliland', 'r110'], ['No bank is publicly linked to both ZAAD and EVC Plus', 'r110'], ['Research 110 recommends adding it later', 'r110']], unknown: ['Its banking partner', 'Whether any third-party access exists', 'How it could settle with an institution in Somalia'] },
];

export interface OpenQuestion { id: string; ask: string; who: string; why: string; blocks: string }
export const QUESTIONS: OpenQuestion[] = [
  { id: 'category', ask: 'Which licence, if any, does a wallet-to-wallet bridge need?', who: 'Central Bank of Somalia', why: 'It decides between models A, C and D.', blocks: 'All models' },
  { id: 'category-sl', ask: 'Which licence, if any, would the same service need in Somaliland?', who: 'Central Bank of Somaliland', why: 'Permission in Somalia cannot be assumed to count.', blocks: 'Any transfer with ZAAD' },
  { id: 'capital', ask: 'Do the $7 million, $2 million and $60,000 figures still apply after the 2025 law?', who: 'Central Bank of Somalia', why: 'They set the cash needed for models B and C.', blocks: 'B, C' },
  { id: 'evc', ask: 'Does Hormuud allow third parties to collect and pay out, and on what terms?', who: 'Hormuud', why: 'There is no route without it.', blocks: 'All models' },
  { id: 'zaad', ask: 'Does Telesom allow third-party access, and which bank holds ZAAD’s money?', who: 'Telesom', why: 'The bank is unknown, so settlement cannot be designed.', blocks: 'Any transfer with ZAAD' },
  { id: 'settle', ask: 'Can a bank in Somalia lawfully settle with an institution in Somaliland, and how?', who: 'Both central banks and a partner bank', why: 'Drawers cannot be refilled without a route.', blocks: 'Any transfer with ZAAD' },
  { id: 'sips', ask: 'When will wallets connect to SIPS, and can a third party start a payment?', who: 'Central Bank of Somalia', why: 'It could replace part of the bridge, or compete with it.', blocks: 'D, E' },
  { id: 'kyc', ask: 'May OneTap rely on identity checks already done by a wallet?', who: 'Both central banks', why: 'It decides compliance cost and how many customers can use it.', blocks: 'C, D, E' },
  { id: 'custody', ask: 'Who is responsible for customer money between collection and payout?', who: 'Partner bank and both central banks', why: 'It decides who refunds a failed transfer.', blocks: 'All models' },
  { id: 'npslaw', ask: 'What does the National Payment System Law require of a private network?', who: 'Central Bank of Somalia', why: 'The text was not found in this research.', blocks: 'D' },
];
