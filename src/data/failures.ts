import type { Inputs } from '@/features/business-model/model';
import { calculate, DAYS } from '@/features/business-model/model';
import type { Direction, FaultId, NodeId } from '@/simulation/engine/types';
import { compactDollars, formatDollars } from '@/utils/format';

export type Approver = 'bank' | 'wallet' | 'regulator';
export const APPROVER: Record<Approver, string> = { bank: 'Bank must agree', wallet: 'Wallet operator must agree', regulator: 'Regulator must approve' };

/** A response and who has to say yes first. An empty list means OneTap can decide alone. */
export type Response = [text: string, approval: Approver[]];
export type FailureGroup = 'Bank' | 'Wallet' | 'Liquidity' | 'Transaction' | 'Business' | 'Regulatory';

export interface Failure {
  id: FaultId;
  group: FailureGroup;
  name: string;
  why: string;
  /** What the failure means for money already in the system. */
  funds: string;
  engineering: Response[];
  business: Response[];
  /** Another failure that has to be present for this one to show. */
  needs?: FaultId;
  impact: { kind: 'outage' } | { kind: 'launch' } | { kind: 'transfer' } | { kind: 'delay' } | { kind: 'none'; text: string } | { kind: 'inputs'; text: string; change: (i: Inputs) => Partial<Inputs> };
}
const f = (group: FailureGroup, id: FaultId, name: string, x: Omit<Failure, 'group' | 'id' | 'name'>): Failure => ({ group, id, name, ...x });

export const FAILURES: Failure[] = [
  f('Bank', 'bank_rejects', 'Partner bank rejects our request', {
    why: 'A bank carries the regulatory risk of its partners. A young company without a licence, a compliance team or a clear legal opinion is easy to refuse.', funds: 'No customer money is involved. The service cannot open on this side.',
    engineering: [['Build the bank connection as a replaceable adapter, so another bank can be added without changing the core', []], ['Prepare a test environment and security documents a bank can review', []]],
    business: [['Ask the reason in writing and fix what can be fixed', []], ['Approach a second and third bank at the same time', ['bank']], ['Ask the regulator whether another licence category would remove the concern', ['regulator']]],
    impact: { kind: 'launch' },
  }),
  f('Bank', 'bank_api_down', 'Bank API goes offline', {
    why: 'Maintenance, a network fault or an overloaded system. The bank still has the money, but it cannot hear instructions.', funds: 'Collected money waits at the source side. The reserved payout is released and the sender is refunded when retries run out.',
    engineering: [['Stop sending after repeated failures, then test with one request before resuming', []], ['Check the destination before collecting from the sender', []], ['Switch to a second bank automatically', ['bank']]],
    business: [['Agree uptime, notice of maintenance and a contact who answers at night', ['bank']], ['Show customers that the service is paused instead of failing one by one', []]],
    impact: { kind: 'outage' },
  }),
  f('Bank', 'bank_delay', 'Bank delays confirmation', {
    why: 'The bank confirms in batches, or a person reviews the payment. Silence looks the same as failure from outside.', funds: 'The sender may have paid. The payout is not sent until collection is confirmed.',
    engineering: [['Treat no answer as unknown, never as yes or no', []], ['Ask for the status with the same reference at growing intervals', []]],
    business: [['Agree a maximum confirmation time and what happens after it', ['bank']], ['Tell the customer it is waiting, with an honest time', []]],
    impact: { kind: 'delay' },
  }),
  f('Bank', 'bank_block', 'Bank blocks an account', {
    why: 'Unusual volume, a screening match or an instruction from an authority can freeze the collecting account, often without warning.', funds: 'Held. The sender has paid, the recipient has not, and only the bank can release the money.',
    engineering: [['Pause every transfer that uses this account at once', []], ['Produce a full list of affected customers and amounts from the ledger', []]],
    business: [['Give the bank transaction records and customer checks for the period', ['bank']], ['Agree in advance how customers are refunded if a block lasts', ['bank', 'regulator']], ['Spread collections over more than one account', ['bank', 'regulator']]],
    impact: { kind: 'transfer' },
  }),
  f('Bank', 'settlement_delay', 'Settlement is delayed', {
    why: 'Bank holidays, cut-off times or a dispute between partners. The two sides have no known direct route between them.', funds: 'The customer has been paid. One partner owes the other, and the destination drawer is not refilled.',
    engineering: [['Watch how many days of payouts each drawer can still cover', []], ['Lower limits automatically as a drawer runs down', []]],
    business: [['Prefund for the slowest normal settlement, not the average', ['bank']], ['Set a deadline and a charge for late settlement', ['bank']]],
    impact: { kind: 'inputs', text: 'Settlement takes three days longer, so more prepared money is needed.', change: (i) => ({ settleDays: i.settleDays + 3, float: i.float + (i.tx * i.amount * i.oneWay) / 100 * 3 }) },
  }),
  f('Bank', 'bank_unavailable', 'Bank becomes unavailable', {
    why: 'The institution stops operating, loses its licence or cannot be reached at all. Money held there is out of reach, not only its API.', funds: 'Prepared money at that bank cannot be used. The sender can be refunded only if the source side still works.',
    engineering: [['Route to another bank with its own prepared money', ['bank']], ['Keep the ledger independent, so every balance can be proved without the bank', []]],
    business: [['Limit how much is held at any one bank', []], ['Ask what protects customers’ money if the bank fails', ['bank', 'regulator']]],
    impact: { kind: 'outage' },
  }),
  f('Wallet', 'evc_down', 'EVC Plus API unavailable', {
    why: 'The operator’s system is down, or it has closed the connection. No OneTap agreement with Hormuud exists today.', funds: 'If EVC Plus is the sender, nothing was collected. If it is the recipient, the sender is refunded after the retry limit.',
    engineering: [['Check that both wallets answer before collecting', []], ['Show EVC Plus as unavailable in the app', []]],
    business: [['Sign an agreement with notice periods before relying on the connection', ['wallet']], ['Add more wallets, so one operator cannot stop everything', ['wallet', 'regulator']]],
    impact: { kind: 'outage' },
  }),
  f('Wallet', 'zaad_down', 'ZAAD integration unavailable', {
    why: 'Telesom’s system is down, or no integration was ever granted. Research 110 found none.', funds: 'If ZAAD is the recipient, the sender has paid and must be refunded after the retry limit. If it is the sender, nothing was collected.',
    engineering: [['Check that both wallets answer before collecting', []], ['Keep the ZAAD connector separate, so the rest of the service carries on', []]],
    business: [['Start with wallets inside Somalia, as Research 110 recommends', ['wallet', 'regulator']], ['Ask Telesom what it would need to see before talking', ['wallet']]],
    impact: { kind: 'outage' },
  }),
  f('Wallet', 'source_rejects', 'Source wallet rejects payment', {
    why: 'The sender declines, types a wrong PIN or is blocked by the operator’s own rules.', funds: 'Nothing was collected. Nothing has to be returned.',
    engineering: [['Show the operator’s reason in plain language', []]], business: [['Track how often it happens. A high rate means the approval step is confusing', []]],
    impact: { kind: 'none', text: 'One lost fee. A rejected collection costs almost nothing.' },
  }),
  f('Wallet', 'dest_rejects', 'Destination wallet rejects payout', {
    why: 'The recipient’s account is closed, blocked or over its balance limit. Trying again gives the same answer.', funds: 'The sender has paid. The payout is cancelled and a refund starts.',
    engineering: [['Check the recipient’s number and limits before collecting', ['wallet']], ['Separate final refusals from temporary ones and never retry the final kind', []]],
    business: [['Ask for a name check service, so the sender can confirm who will be paid', ['wallet']], ['Decide who pays for the refund', ['wallet']]],
    impact: { kind: 'transfer' },
  }),
  f('Wallet', 'wallet_insufficient', 'Wallet balance is insufficient', {
    why: 'The sender has less than the amount plus the fee.', funds: 'Nothing was collected.',
    engineering: [['Show the full amount including the fee before approval', []]], business: [['None needed. This is a normal ending', []]],
    impact: { kind: 'none', text: 'One lost fee. This is a normal, safe ending.' },
  }),
  f('Wallet', 'wallet_api_change', 'Wallet provider changes its API', {
    why: 'The operator updates its system and the old message format stops working. Without a contract there may be no notice.', funds: 'Nothing was collected, because the request was refused at the door.',
    engineering: [['Test every connector against the live contract each day', []], ['Keep each wallet behind its own adapter, so a change touches one file', []], ['Stop on unknown fields instead of guessing', []]],
    business: [['Put version support and notice periods in the agreement', ['wallet']]],
    impact: { kind: 'outage' },
  }),
  f('Liquidity', 'dest_empty', 'Destination pool is empty', {
    why: 'More was paid out on this side than came back, or the drawer was never filled enough.', funds: 'Pending. The sender has paid, and the payout waits for money on the other side.',
    engineering: [['Reserve destination money before collecting', []], ['Alert at a level that leaves time to refill', []]],
    business: [['Settle and refill more often', ['bank']], ['Prefund more on the side that empties', ['bank']]],
    impact: { kind: 'inputs', text: 'The usual fix is more prepared money. This doubles it.', change: (i) => ({ float: i.float * 2 }) },
  }),
  f('Liquidity', 'source_empty', 'Source pool is empty', {
    why: 'This drawer pays customers going the other way. It can empty while transfers in this direction look healthy.', funds: 'This transfer completes. The next one in the opposite direction would wait.',
    engineering: [['Show both drawers for both directions on one screen', []], ['Set limits per direction', []]], business: [['Move prepared money back through partners', ['bank']]],
    impact: { kind: 'inputs', text: 'Refilling this side needs more prepared money, here half as much again.', change: (i) => ({ float: i.float * 1.5 }) },
  }),
  f('Liquidity', 'one_way', 'One direction has much higher demand', {
    why: 'Salaries, trade or family support often flow one way. Traffic going back does not refill the drawer.', funds: 'Pending. The total is enough, but it is on the wrong side.',
    engineering: [['Forecast each direction by day and hour', []], ['Slow or cap the busy direction before the drawer is empty', []]],
    business: [['Charge less in the quiet direction to attract return traffic', []], ['Schedule refills before known peaks', ['bank']]],
    impact: { kind: 'inputs', text: 'Eighty per cent of volume runs one way, so much more prepared money is tied up.', change: (i) => ({ oneWay: 80, float: Math.max(i.float, i.tx * i.amount * 0.8 * i.settleDays) }) },
  }),
  f('Liquidity', 'no_rebalance', 'Rebalancing cannot happen', {
    needs: 'dest_empty', why: 'No bank route moves money between the two sides. The research found none between Somalia’s and Somaliland’s systems.', funds: 'The payout is cancelled and the sender should be refunded.',
    engineering: [['Stop new transfers in the affected direction', []], ['Report how many days each drawer can last', []]],
    business: [['Agree a rebalancing route before launch, not after', ['bank', 'regulator']], ['Ask whether a licensed money transfer business could move funds between the sides', ['regulator']]],
    impact: { kind: 'outage' },
  }),
  f('Liquidity', 'obligation_exceeds', 'Settlement obligation exceeds available funds', {
    why: 'One side has let its debt to the other grow past what it holds.', funds: 'Customers were paid. Part of the debt between partners stays open.',
    engineering: [['Cap the net amount one side may owe', []], ['Stop the direction that adds to the debt', []]],
    business: [['Hold collateral or a guarantee between partners', ['bank']], ['Settle daily or several times a day', ['bank']]],
    impact: { kind: 'transfer' },
  }),
  f('Transaction', 'duplicate', 'Duplicate transaction', {
    why: 'A customer taps twice, or a network repeats a message it thinks was lost.', funds: 'Collected once and paid once. The second request changes nothing.',
    engineering: [['Require an idempotency key on every request and store its result', []], ['Refuse a key that returns with different details', []]], business: [['Ask partners to honour the same reference on their side', ['bank', 'wallet']]],
    impact: { kind: 'none', text: 'No loss, because the key was recognised. Without it, one full payout could be lost.' },
  }),
  f('Transaction', 'timeout', 'Network timeout', {
    why: 'The instruction or its answer was lost on the way. From OneTap’s side the two look identical.', funds: 'Reserved until the destination says what happened. Then paid once.',
    engineering: [['Query the status before doing anything else', []], ['Retry only with the same payout reference', []]], business: [['Make a status query part of every partner agreement', ['bank', 'wallet']]],
    impact: { kind: 'delay' },
  }),
  f('Transaction', 'pending_long', 'Transaction is pending for too long', {
    why: 'The destination gives no answer to the payout or to the status queries.', funds: 'Requires investigation. The payout is neither paid again nor refunded until the outcome is known.',
    engineering: [['Move to investigation after a fixed time, with an owner', []], ['Match against the partner’s daily file', ['bank', 'wallet']]],
    business: [['Agree a time after which the partner accepts the loss', ['bank', 'wallet']], ['Keep the customer informed each day', []]],
    impact: { kind: 'transfer' },
  }),
  f('Transaction', 'payout_fails', 'Source debit succeeds but destination payout fails', {
    why: 'Collection and payout happen at two companies. One can succeed while the other fails, and nothing undoes the first by itself.', funds: 'Collected at the source. Reversed automatically when the retry limit is reached.',
    engineering: [['Retry a limited number of times with growing waits', []], ['Start a reversal when the limit is reached', []], ['Record every step, so support can see where it stopped', []]],
    business: [['Agree that the source side will accept refunds quickly', ['bank', 'wallet']]],
    impact: { kind: 'transfer' },
  }),
  f('Transaction', 'confirm_lost', 'Payout succeeds but confirmation is lost', {
    why: 'The recipient has the money. The message saying so never arrived.', funds: 'Paid. It looks unknown until the status query or reconciliation finds the payout.',
    engineering: [['Never refund on a timeout alone', []], ['Reconcile against partner records every day', ['bank', 'wallet']]], business: [['Ask partners for a daily statement in a fixed format', ['bank', 'wallet']]],
    impact: { kind: 'delay' },
  }),
  f('Transaction', 'reversal_fails', 'Reversal fails', {
    needs: 'payout_fails', why: 'The source side refuses the refund: the wallet is full, closed or offline, or refunds are not supported.', funds: 'Requires investigation. The sender is owed the full amount and the fee.',
    engineering: [['Keep the refund open with the same reference until it is confirmed', []], ['Alert a person when automatic attempts end', []]],
    business: [['Keep a small reserve to refund customers by another route', ['bank']], ['Set a deadline for paying customers back and publish it', []]],
    impact: { kind: 'transfer' },
  }),
  f('Transaction', 'fraud', 'Fraudulent transaction detected', {
    why: 'Stolen phones, SIM swaps and deceived customers all look like normal senders at first.', funds: 'Held before collection. No money has moved.',
    engineering: [['Score each request before collecting', []], ['Limit new accounts and new recipients', []]],
    business: [['Appoint a person who can decline and report', []], ['Agree how alerts are shared with operators', ['wallet', 'regulator']]],
    impact: { kind: 'inputs', text: 'If fraud got through more often, losses could rise to 0.5% of volume.', change: () => ({ fraud: 0.5 }) },
  }),
  f('Business', 'fee_high', 'Transaction fees are too high', {
    why: 'Customers compare the fee with cash, hawala and asking a friend with the other wallet.', funds: 'No money moves. The customer leaves before sending.',
    engineering: [['Show the fee first, and measure how many leave at that step', []]], business: [['Test lower fees with small groups', ['regulator']], ['Let the recipient or a merchant pay part of it', ['wallet']]],
    impact: { kind: 'inputs', text: 'Half of customers leave.', change: (i) => ({ tx: i.tx * 0.5 }) },
  }),
  f('Business', 'partner_charges', 'Partner charges exceed our revenue', {
    why: 'Each bank and wallet sets its own price. Together they can be more than the customer pays.', funds: 'The transfer completes correctly and loses money.',
    engineering: [['Record the true cost of each transfer in the ledger', []], ['Choose the cheapest working route', ['bank']]],
    business: [['Negotiate a share of the fee instead of a fixed charge', ['bank', 'wallet']], ['Raise the fee or stop this route', []]],
    impact: { kind: 'inputs', text: 'Bank and wallet charges together rise to 120% of the fee.', change: (i) => ({ bankCharge: i.fee * 0.7, walletCharge: i.fee * 0.5 }) },
  }),
  f('Business', 'low_demand', 'Customer demand is too low', {
    why: 'People may already have both wallets, or may not send between them often. No demand figures have been collected.', funds: 'Transfers work. There are too few.',
    engineering: [['Measure how many people start, finish and return', []]], business: [['Interview senders in both places before building more', []], ['Start with businesses that pay many people', ['bank']]],
    impact: { kind: 'inputs', text: 'Volume falls by 80%.', change: (i) => ({ tx: i.tx * 0.2 }) },
  }),
  f('Business', 'opex_up', 'Operating expenses increase', {
    why: 'Support, compliance staff and audits grow faster than expected.', funds: 'Transfers are not affected.',
    engineering: [['Automate reconciliation and common support questions', []]], business: [['Add people only when volume passes set levels', []]],
    impact: { kind: 'inputs', text: 'Staff, infrastructure and compliance costs double.', change: (i) => ({ staff: i.staff * 2, infrastructure: i.infrastructure * 2, compliance: i.compliance * 2 }) },
  }),
  f('Business', 'liquidity_cost', 'Liquidity costs become unsustainable', {
    why: 'Prepared money earns nothing while it waits, and whoever supplies it wants to be paid.', funds: 'Transfers are not affected until the money is withdrawn.',
    engineering: [['Net transfers in both directions as often as possible', ['bank']]], business: [['Ask partners to prefund their own side for a share of the fee', ['bank', 'wallet']], ['Settle more often, so less is needed', ['bank']]],
    impact: { kind: 'inputs', text: 'The yearly cost of prepared money rises to four times the current rate.', change: (i) => ({ floatCost: i.floatCost * 4 }) },
  }),
  f('Business', 'partner_terminates', 'A partner terminates its agreement', {
    why: 'A new owner, a competing product or pressure from a regulator. The partner’s reason may have nothing to do with OneTap.', funds: 'New transfers stop. Transfers already started, prepared money and open debts must be closed out.',
    engineering: [['Export every record and balance on the day notice is given', []], ['Move traffic to another partner', ['bank']]],
    business: [['Negotiate a long notice period and an orderly exit', ['bank', 'wallet']], ['Keep a second partner under contract', ['bank']]],
    impact: { kind: 'launch' },
  }),
  f('Regulatory', 'licence_rejected', 'Licence application is rejected', {
    why: 'Missing documents, unproven owners, too little capital or a business the rules do not cover.', funds: 'No customer money may be taken.',
    engineering: [['Keep the product running as a demonstration only', []]], business: [['Read the written reasons and use the appeal route if there is one', ['regulator']], ['Work under a licensed partner instead', ['bank', 'regulator']]],
    impact: { kind: 'launch' },
  }),
  f('Regulatory', 'different_structure', 'Regulator requires a different operating structure', {
    why: 'The regulator may want a local company, separate customer accounts, or a bank in charge instead of OneTap.', funds: 'No customer money may be taken until the structure changes.',
    engineering: [['Keep roles configurable: who holds money, who instructs, who reports', []]], business: [['Ask for a meeting before applying, not after', ['regulator']], ['Cost the new structure in Business Model before accepting it', []]],
    impact: { kind: 'inputs', text: 'Compliance and regulatory costs triple.', change: (i) => ({ compliance: i.compliance * 3, regulatory: i.regulatory * 3 }) },
  }),
  f('Regulatory', 'cross_border', 'Cross-jurisdiction approval is not obtained', {
    why: 'Two central banks supervise the two wallets. Approval from one does not bind the other.', funds: 'No transfer between EVC Plus and ZAAD can start.',
    engineering: [['Make each route something that can be switched on alone', []]], business: [['Launch inside one jurisdiction first', ['regulator']], ['Get a legal opinion for each side', []]],
    impact: { kind: 'launch' },
  }),
  f('Regulatory', 'aml', 'AML and KYC requirements cannot be met', {
    why: 'Many customers have no formal identity document, and screening needs tools and trained people.', funds: 'No customer money may be taken.',
    engineering: [['Build limits that rise with the level of identity checked', ['regulator']], ['Keep records in a form an authority can inspect', []]], business: [['Rely on checks the wallets already do, if the rules allow it', ['wallet', 'regulator']], ['Hire a compliance officer before applying', []]],
    impact: { kind: 'launch' },
  }),
  f('Regulatory', 'partnership_unauthorised', 'A required partnership is not authorised', {
    why: 'A bank or wallet may need its own regulator’s permission before it can work with a third party.', funds: 'The connection stays off. No customer money is taken.',
    engineering: [['Finish testing without live money', ['bank']]], business: [['Apply together with the partner', ['bank', 'wallet', 'regulator']], ['Ask what evidence the regulator needs from the partner', ['regulator']]],
    impact: { kind: 'launch' },
  }),
];
export const FAILURE = Object.fromEntries(FAILURES.map((x) => [x.id, x])) as Record<FaultId, Failure>;
export const FAILURE_GROUPS: FailureGroup[] = ['Bank', 'Wallet', 'Liquidity', 'Transaction', 'Business', 'Regulatory'];

/** Switching one on brings what it depends on. */
export const withNeeds = (ids: readonly FaultId[]) => [...new Set(ids.flatMap((id) => { const n = FAILURE[id].needs; return n ? [n, id] : [id]; }))];

export interface Impact { headline: string; detail: string }
/** Estimates from the user's own assumptions. `handled` means the design routed around the failure. */
export function impactOf(x: Failure, i: Inputs, o: { hours: number; amount: number; fee: number; handled?: boolean }): Impact {
  const base = calculate(i);
  if (o.handled && (x.impact.kind === 'outage' || x.impact.kind === 'launch')) return { headline: 'Revenue continues', detail: 'The cost is the second partner: another agreement, another connection and more prepared money.' };
  switch (x.impact.kind) {
    case 'outage': {
      const lost = (i.tx / 24) * o.hours;
      return { headline: `${formatDollars(lost * base.revenuePerTx)} revenue lost`, detail: `${Math.round(lost).toLocaleString('en-US')} transfers cannot run in ${o.hours} ${o.hours === 1 ? 'hour' : 'hours'}. Fixed costs carry on.` };
    }
    case 'launch': return { headline: `−${compactDollars(base.fixed)} a month`, detail: 'No revenue while the service is closed. Fixed costs, including the cost of any prepared money, continue.' };
    case 'transfer': return { headline: `$${((o.amount + o.fee) / 100).toFixed(2)} exposed on this transfer`, detail: `At ${formatDollars(base.volume)} a day in volume, one failure in a thousand would put ${formatDollars((base.volume * DAYS) / 1000)} a month into this state.` };
    case 'delay': return { headline: 'No direct loss', detail: 'The cost is support time, and prepared money that stays reserved longer than planned.' };
    case 'none': return { headline: 'Almost none', detail: x.impact.text };
    case 'inputs': {
      const after = calculate({ ...i, ...x.impact.change(i) });
      return { headline: `${compactDollars(base.net)} → ${compactDollars(after.net)} net a month`, detail: `Example assumption: ${x.impact.text}` };
    }
  }
}

/** Which component is at fault, and whether its connection is cut. */
export function targetOf(id: FaultId, direction: Direction): { nodes: NodeId[]; cut: boolean } {
  const out = direction === 'EVC_TO_ZAAD';
  const src = out ? 'evc' : 'zaad';
  const dst = out ? 'zaad' : 'evc';
  const srcBank = out ? 'salaam' : 'zbank';
  const dstBank = out ? 'zbank' : 'salaam';
  const srcReg = out ? 'regso' : 'regsl';
  const dstReg = out ? 'regsl' : 'regso';
  const t = (nodes: NodeId[], cut = false) => ({ nodes, cut });
  switch (id) {
    case 'bank_rejects': case 'bank_api_down': case 'bank_unavailable': case 'partner_terminates': return t([dstBank], true);
    case 'bank_delay': case 'bank_block': return t([srcBank]);
    case 'settlement_delay': case 'obligation_exceeds': return t(['settlement']);
    case 'evc_down': return t(['evc'], true);
    case 'zaad_down': return t(['zaad'], true);
    case 'source_rejects': case 'wallet_insufficient': case 'fee_high': return t([src]);
    case 'wallet_api_change': return t([src], true);
    case 'dest_rejects': case 'payout_fails': case 'timeout': case 'pending_long': case 'confirm_lost': return t([dst]);
    case 'reversal_fails': return t([srcBank, src]);
    case 'dest_empty': case 'source_empty': case 'one_way': case 'liquidity_cost': return t(['liquidity']);
    case 'no_rebalance': return t(['settlement', 'liquidity']);
    case 'duplicate': return t(['gateway']);
    case 'fraud': case 'aml': return t(['validator']);
    case 'partner_charges': return t([srcBank, dstBank]);
    case 'low_demand': return t(['evc', 'zaad']);
    case 'opex_up': return t(['core']);
    case 'licence_rejected': case 'different_structure': return t([srcReg], true);
    case 'cross_border': return t(['regso', 'regsl'], true);
    case 'partnership_unauthorised': return t([dstReg, dstBank], true);
  }
}
