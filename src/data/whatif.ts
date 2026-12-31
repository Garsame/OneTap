import type { Inputs, ModelId } from '@/features/business-model/model';
import type { FaultId, NodeId } from '@/simulation/engine/types';
import type { SceneId } from './architectures';

export interface WhatIf {
  id: string;
  question: string;
  answer: string;
  scene: SceneId;
  /** Components that are missing or failing in this scenario. */
  failed?: NodeId[];
  /** Components that are new or under pressure. */
  focus?: NodeId[];
  model: ModelId;
  architecture: string[];
  systems: string[];
  agreements: string[];
  risks: string[];
  easier: string[];
  harder: string[];
  next: string;
  /** Changes to the chosen model's assumptions. Shown as editable fields. */
  change: (i: Inputs) => Partial<Inputs>;
  /** Fields worth editing for this question. */
  fields: (keyof Inputs)[];
  faults?: FaultId[];
}

export const WHATIFS: WhatIf[] = [
  {
    id: 'no-bank', question: 'What if we cannot get a bank partner?', scene: 'single', failed: ['salaam', 'zbank'], model: 'partner', faults: ['bank_rejects'],
    answer: 'The service cannot open. Someone licensed has to hold the prepared money, and software cannot replace that.',
    architecture: ['The funds layer has nobody to hold or move money', 'The information layer still works, with nothing to instruct'],
    systems: ['A demonstration mode with no live money', 'Security and compliance documents a bank can review'],
    agreements: ['A letter of intent from any licensed institution', 'A legal opinion on what OneTap may do without a licence'],
    risks: ['Money runs out while waiting', 'Pressure to start informally, which could end the company'],
    easier: ['Time to talk to customers and wallets', 'No regulated money to look after yet'], harder: ['Every other agreement, because wallets will ask who the bank is', 'Raising money'],
    next: 'Ask three banks for the exact reason they would refuse, and what evidence would change the answer.',
    change: () => ({ tx: 0, float: 0 }), fields: ['tx', 'staff', 'infrastructure', 'reserveMonths'],
  },
  {
    id: 'own-bank', question: 'What if we have our own bank?', scene: 'bank', focus: ['ownbank', 'd-core', 'd-treasury', 'd-compliance', 'd-risk', 'd-accounts', 'd-recon'], model: 'bank',
    answer: 'One dependency goes away and several new duties arrive. EVC Plus and ZAAD can still say no.',
    architecture: ['A bank with eight departments appears in the funds layer', 'Prepared money moves to OneTap’s own treasury', 'Both wallets and both wallet banks stay outside'],
    systems: ['Core banking', 'Treasury and liquidity management', 'Risk, compliance and regulatory reporting', 'Reconciliation between bank and transfer ledger'],
    agreements: ['Banking licence or approval to buy a bank', 'SIPS membership', 'The same wallet agreements as before', 'Separate permission for Somaliland'],
    risks: ['Capital committed before demand is known', 'Depositors depend on you', 'Wallets may treat you as a competitor'],
    easier: ['Holding and moving your own prepared money', 'Being taken seriously by other banks'], harder: ['Launching soon', 'Staying focused on transfers', 'Reaching break-even'],
    next: 'Ask the Central Bank of Somalia for the capital, deposit and ownership rules in force today, in writing.',
    change: (i) => i, fields: ['capital', 'setup', 'staff', 'compliance', 'infrastructure'], faults: ['licence_rejected'],
  },
  {
    id: 'three-banks', question: 'What if we have three bank partners?', scene: 'multi', focus: ['bank2', 'bank3', 'routing'], model: 'partner',
    answer: 'One bank can fail without stopping everything. You pay for that with three contracts and three smaller drawers.',
    architecture: ['Three banks on the EVC Plus side and a second on the ZAAD side', 'The routing engine checks health and picks a bank'],
    systems: ['Health checks and automatic switching', 'A separate connector and statement format for each bank', 'Reconciliation across all of them'],
    agreements: ['Three bank contracts', 'The wallet’s permission to be paid from a second bank', 'Regulator’s view on splitting customer money'],
    risks: ['The backup is never tested and fails when needed', 'Money sits at the wrong bank'],
    easier: ['Negotiating charges', 'Surviving maintenance and outages'], harder: ['Keeping every drawer full', 'Finding out where a payment went'],
    next: 'Find out whether EVC Plus and ZAAD accept payouts funded from a bank other than their own partner.',
    change: (i) => ({ float: i.float * 1.5, infrastructure: i.infrastructure * 1.6, compliance: i.compliance * 1.3, bankCharge: i.bankCharge * 0.9 }), fields: ['float', 'floatCost', 'infrastructure', 'bankCharge'], faults: ['bank_unavailable'],
  },
  {
    id: 'evc-refuses', question: 'What if EVC Plus refuses to integrate?', scene: 'wallets', failed: ['evc'], focus: ['edahab', 'mycash', 'ebesa'], model: 'partner', faults: ['evc_down'],
    answer: 'The EVC Plus to ZAAD route is gone. A smaller service between other wallets may still be possible.',
    architecture: ['EVC Plus is cut off', 'eDahab, MyCash and eBesa become the possible starting group'],
    systems: ['Connectors for the other wallets', 'A design where one wallet can be missing'],
    agreements: ['eDahab, MyCash and eBesa operators', 'Their partner banks'],
    risks: ['Without EVC Plus the service may be too small to matter', 'The operator may build its own version'],
    easier: ['Research 110 found signs of an eDahab API, still to be confirmed'], harder: ['Reaching enough customers', 'Explaining the value to banks'],
    next: 'Ask Hormuud what it would require, and whether the interoperability rule in the 2019 mobile money regulation applies to third parties.',
    change: (i) => ({ tx: i.tx * 0.3 }), fields: ['tx', 'fee', 'walletCharge'],
  },
  {
    id: 'zaad-refuses', question: 'What if ZAAD refuses to integrate?', scene: 'wallets', failed: ['zaad'], focus: ['edahab', 'mycash', 'ebesa', 'evc'], model: 'partner', faults: ['zaad_down'],
    answer: 'The service becomes a Somalia-only bridge first. That is the order Research 110 recommends anyway.',
    architecture: ['ZAAD and its unknown bank fall away for now', 'Everything runs under one regulator and one national system'],
    systems: ['Connectors for eDahab, MyCash and eBesa', 'Settlement through banks that can reach each other'],
    agreements: ['Four wallet operators in Somalia', 'Their partner banks'],
    risks: ['Losing the feature that made the idea different', 'A later request to Telesom may be refused again'],
    easier: ['One regulator', 'Settlement inside Somalia'], harder: ['Serving families split between Somalia and Somaliland'],
    next: 'Test demand between EVC Plus and eDahab users with a short interview study.',
    change: (i) => ({ tx: i.tx * 0.6, oneWay: i.oneWay * 0.75, settleDays: 1 }), fields: ['tx', 'oneWay', 'settleDays', 'walletCharge'],
  },
  {
    id: 'no-liquidity', question: 'What if the destination has no liquidity?', scene: 'single', failed: ['liquidity'], model: 'partner', faults: ['dest_empty', 'no_rebalance'],
    answer: 'Senders have paid and recipients wait. The money exists, on the wrong side.',
    architecture: ['The destination drawer is empty', 'Settlement becomes urgent instead of routine'],
    systems: ['Destination check before collection', 'Alerts by days of cover left', 'Forecast by direction'],
    agreements: ['Fast refill terms with banks on both sides', 'A credit line or partner prefunding'],
    risks: ['Refund queues', 'Loss of trust in one bad day'], easier: ['Seeing which direction customers really need'], harder: ['Promising instant payouts'],
    next: 'Find out how long a transfer between the two sides’ banks really takes, on a normal day and at the weekend.',
    change: (i) => ({ float: i.float * 2, settleDays: i.settleDays + 1 }), fields: ['float', 'floatCost', 'oneWay', 'settleDays'],
  },
  {
    id: 'ten-times', question: 'What if transactions increase ten times?', scene: 'multi', focus: ['liquidity', 'settlement', 'ledger', 'gateway'], model: 'partner', faults: ['one_way'],
    answer: 'Revenue grows in step. So does the money that must be ready every morning, which is usually the first thing to run out.',
    architecture: ['More prepared money or faster settlement', 'Backup copies of OneTap’s own systems', 'More than one bank'],
    systems: ['Automatic refill proposals', 'Load testing and a second site', 'More automatic fraud checks'],
    agreements: ['Higher limits at banks and wallets', 'Volume pricing', 'Several settlements a day'],
    risks: ['Drawers empty faster than people can refill them', 'Small error rates become many customers'], easier: ['Negotiating charges', 'Covering fixed costs'], harder: ['Finding prepared money', 'Support and fraud control'],
    next: 'Ask each bank for its daily limits and what they would be at ten times the volume.',
    change: (i) => ({ tx: i.tx * 10, float: Math.max(i.float, (i.tx * 10 * i.amount * i.oneWay * i.settleDays) / 100), staff: i.staff * 3, infrastructure: i.infrastructure * 4, compliance: i.compliance * 3 }), fields: ['tx', 'float', 'oneWay', 'settleDays', 'staff'],
  },
  {
    id: 'more-wallets', question: 'What if we expand to other Somali wallets?', scene: 'wallets', focus: ['edahab', 'mycash', 'ebesa'], model: 'hybrid', faults: ['wallet_api_change'],
    answer: 'More routes for customers, and one more drawer to fill for every wallet.',
    architecture: ['eDahab, MyCash and eBesa connect through the same gateway', 'Each needs its own prepared money'],
    systems: ['One adapter per wallet with the same inner interface', 'A liquidity view for many drawers'],
    agreements: ['Each operator', 'Dahabshiil Bank, Amal Bank and IBS Bank, or a route through SIPS'],
    risks: ['Prepared money is spread too thin', 'One wallet’s change breaks its connector'], easier: ['Staying under one regulator', 'Return traffic that refills drawers'], harder: ['Keeping five connections current'],
    next: 'Get official confirmation of eDahab’s API, then ask when SIPS will accept wallet operators. No date had been published in December 2026.',
    change: (i) => ({ tx: i.tx * 2, float: i.float * 1.6, setup: i.setup * 1.8, infrastructure: i.infrastructure * 1.5, oneWay: i.oneWay * 0.8 }), fields: ['tx', 'float', 'setup', 'oneWay'],
  },
  {
    id: 'countries', question: 'What if we expand to other countries?', scene: 'countries', focus: ['newwallet', 'newbank', 'newreg'], model: 'institution', faults: ['cross_border', 'aml'],
    answer: 'It becomes a cross-border payment business: a new regulator, a new currency and stricter identity rules.',
    architecture: ['A new wallet, bank and regulator for each country', 'Currency conversion enters the flow'],
    systems: ['Exchange rates and exposure tracking', 'Sanctions screening', 'Reports for each country'],
    agreements: ['A licence or licensed partner in each country', 'A correspondent or settlement bank', 'Local wallet operators'],
    risks: ['Exchange rate losses', 'Banks abroad may refuse the relationship', 'Strong existing competitors'], easier: ['A larger market', 'A possible conversion margin'], harder: ['Compliance', 'Settlement across currencies'],
    next: 'Choose one country and write down its licence categories before building anything.',
    change: (i) => ({ tx: i.tx * 1.5, fxShare: 40, fxMargin: 1.5, compliance: i.compliance * 2.5, regulatory: i.regulatory * 3, float: i.float * 1.8, setup: i.setup * 2.5 }), fields: ['tx', 'fxShare', 'fxMargin', 'compliance', 'float'],
  },
  {
    id: 'regulator-no', question: 'What if the regulator does not approve our model?', scene: 'single', failed: ['core'], focus: ['regso', 'regsl'], model: 'partner', faults: ['licence_rejected', 'different_structure'],
    answer: 'The technology may stay the same while the legal roles change: who holds money, who instructs and who reports.',
    architecture: ['OneTap may have to move behind a licensed partner, or become the licensed party itself'],
    systems: ['Roles that can be reassigned without a rewrite', 'Reports in the regulator’s format'],
    agreements: ['A sponsor bank or licensed provider', 'Written conditions from the regulator'],
    risks: ['Months without revenue', 'Approval on one side only'], easier: ['Knowing the rules before spending more'], harder: ['Keeping partners interested while waiting'],
    next: 'Request a meeting with each central bank and take the open questions from Regulation & Research.',
    change: (i) => ({ tx: 0, compliance: i.compliance * 2, regulatory: i.regulatory * 2 }), fields: ['tx', 'compliance', 'regulatory', 'reserveMonths'],
  },
];
