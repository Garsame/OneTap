import type { ReactNode } from 'react';

export interface DocSection { id: string; title: string; body: ReactNode; technical?: { title: string; body: ReactNode }[] }

const Steps = ({ items }: { items: string[] }) => <ol className="list-decimal space-y-1 pl-5 marker:text-quiet">{items.map((i) => <li key={i}>{i}</li>)}</ol>;
const Points = ({ items }: { items: ReactNode[] }) => <ul className="list-disc space-y-1 pl-5 marker:text-quiet">{items.map((i, n) => <li key={n}>{i}</li>)}</ul>;

export const DOCS: DocSection[] = [
  {
    id: 'what-is-onetap', title: 'What OneTap is',
    body: (
      <>
        <p>OneTap is a concept for letting people on different mobile wallets pay each other. This application explains the concept with one pair of wallets, EVC Plus and ZAAD, using a 3D model and a simulator.</p>
        <p>It is a demonstration. It moves no money, holds no customer data and is not connected to any wallet, bank or payment system.</p>
      </>
    ),
    technical: [
      { title: 'What is real and what is simulated', body: <Points items={['The transfer logic is real code: states, idempotency, liquidity and netting all follow fixed rules and are covered by automated tests.', 'Every transaction, balance, fee and message is made up and stays in your browser.', 'Relationships marked “Confirmed in research” come from Research 110. They still need to be checked with the institutions themselves.']} /> },
    ],
  },
  {
    id: 'how-the-bridge-works', title: 'How the proposed bridge works',
    body: (
      <>
        <p>Think of a hawala. Someone in Mogadishu hands over $100 and an office in Kismaayo pays out $100. The banknote never travels. The first office sends a message, the second pays from cash it already has, and the two offices settle later.</p>
        <p>The bridge follows the same pattern. The sender pays on their own side, a message crosses, and the recipient is paid from money already waiting on the other side.</p>
      </>
    ),
    technical: [
      { title: 'The two movements', body: <Points items={['Information: requests, checks, confirmations and status. It moves through OneTap and is drawn in orange.', 'Funds: collections, payouts and settlement. They move between wallets and banks and are drawn in teal.', 'An API request is an instruction to a partner. It is never the money itself.']} /> },
    ],
  },
  {
    id: 'role-of-apis', title: 'The role of APIs',
    body: <p>An API is an agreed way for two systems to talk. OneTap would use APIs to ask a wallet to collect from a sender, to ask the other side to pay a recipient, and to hear the result of both.</p>,
    technical: [
      { title: 'What the research found', body: <Points items={['No public developer APIs were identified at Somali banks. Bank and wallet links exist through private, one-to-one agreements.', 'Independent developer packages suggest eDahab offers collection and payout functions. This still requires official confirmation.', 'No public APIs were found for MyCash or eBesa.']} /> },
      { title: 'Idempotency', body: <p>Each request carries a unique key. If the same request arrives twice, the first result is returned and nothing is collected or paid again. If the key arrives with different details, it is refused.</p> },
    ],
  },
  {
    id: 'role-of-banks', title: 'The role of banks',
    body: (
      <>
        <p>A wallet balance is backed by real money at the operator’s bank. When money needs to move between institutions, banks move it.</p>
        <p>The research names these partner banks: Salaam Somali Bank for EVC Plus, Dahabshiil Bank for eDahab, Amal Bank for MyCash and IBS Bank for eBesa. It does not name ZAAD’s bank, so this application shows an unverified placeholder.</p>
      </>
    ),
    technical: [
      { title: 'SIPS and the Somaliland system', body: <p>SIPS is Somalia’s national instant payment system. It already connects banks, and the Central Bank has named mobile money operators as its next priority. Somaliland runs a separate system. Nothing in the research shows that the two can exchange payments.</p> },
    ],
  },
  {
    id: 'liquidity', title: 'Liquidity and prefunding',
    body: (
      <>
        <p>To pay a recipient at once, money must already be on their side. Preparing it in advance is called prefunding.</p>
        <p>Picture an exchange shop with two drawers. Customers bring money to one and are paid from the other. If everyone goes the same way, one drawer empties and has to be refilled.</p>
      </>
    ),
    technical: [
      { title: 'How the simulator counts funds', body: <Points items={['Each side opens with an illustrative $10,000.', 'A collection adds to the source drawer. A payout is first reserved, then leaves the destination drawer when confirmed.', 'Money collected from a sender is kept apart until the transfer is paid out or refunded.', 'The simulator collects before it checks destination funds, to show why a payout can be left waiting. A real design should check and reserve funds before collecting.']} /> },
    ],
  },
  {
    id: 'settlement', title: 'Settlement',
    body: <p>After each transfer, the side that collected owes the side that paid. Settlement clears that debt. Because traffic runs both ways, partners can pay only the difference.</p>,
    technical: [
      { title: 'Netting and rebalancing', body: <><p>If EVC Plus to ZAAD transfers total $900 and the other direction totals $400, a single payment of $500 settles everything.</p><p className="mt-2">The payment first reaches the settlement balance. Rebalancing then credits it to the drawer that paid out.</p></> },
      { title: 'What is unknown', body: <p>Which institutions would settle, in what currency, how often and under whose rules. No settlement arrangement between the two sides has been confirmed.</p> },
    ],
  },
  {
    id: 'transaction-processing', title: 'Transaction processing',
    body: <><p>A successful transfer goes through ten stages:</p><Steps items={['Request received', 'Requesting system authenticated', 'Amount, destination and rules validated', 'Source-side collection requested', 'Collection result verified', 'Destination-side payout requested', 'Payout confirmed', 'Ledger updated', 'Obligation recorded for settlement', 'Transfer completed']} /></>,
    technical: [
      { title: 'Statuses', body: <Points items={[<><strong className="font-medium text-ink">Processing:</strong> a step is under way.</>, <><strong className="font-medium text-ink">Completed:</strong> collected, paid out and recorded.</>, <><strong className="font-medium text-ink">Pending:</strong> collected, but the payout is waiting for funds or for an answer.</>, <><strong className="font-medium text-ink">Failed:</strong> stopped before any money was collected.</>, <><strong className="font-medium text-ink">Reversal or refund required:</strong> collected but not paid out.</>, <><strong className="font-medium text-ink">Refunded:</strong> the sender has their money back, fee included.</>]} /> },
      { title: 'Why collection and payout are separate', body: <p>They happen in two systems run by two companies, so no single action can make both succeed or both fail. Each has its own result, and the design must handle one succeeding without the other.</p> },
      { title: 'Seven states, not one', body: <><p>The simulator keeps a separate state for seven parts of every transfer:</p><Points items={['Source collection', 'Destination payout', 'Ledger recording', 'Partner confirmation', 'Settlement obligation', 'Reconciliation', 'Reversal']} /><p>The status above is a summary. The audit timeline shows when each part changed.</p></> },
    ],
  },
  {
    id: 'failure-handling', title: 'Failure handling',
    body: <p>What to do depends on whether the sender’s money has been collected. Before that point a transfer can simply stop. After it, the transfer must end in a payout or a refund.</p>,
    technical: [
      { title: 'Each failure and its safe response', body: (
        <div className="scroll-slim overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-[13px] text-quiet"><tr><th className="py-2 pr-4 font-medium">Failure</th><th className="py-2 pr-4 font-medium">Money collected?</th><th className="py-2 font-medium">Safe response</th></tr></thead>
          <tbody className="divide-y divide-line border-t border-line">
            {[['Authentication failure', 'No', 'Stop'], ['Invalid transaction', 'No', 'Stop and explain what is wrong'], ['Source payment rejected', 'No', 'Stop'], ['Duplicate request', 'Not again', 'Return the original result'], ['Insufficient destination liquidity', 'Yes', 'Wait and rebalance, or refund'], ['API timeout', 'Yes', 'Ask for the status before doing anything else'], ['Destination payout failure', 'Yes', 'Retry the payout, or refund']].map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={`py-2 pr-4 align-top ${i === 0 ? 'text-ink' : ''}`}>{c}</td>)}</tr>)}
          </tbody>
        </table></div>
      ) },
      { title: 'Timeouts', body: <p>No answer does not mean no payment. Paying again could pay twice. Refunding could give money away. The transfer stays pending until the destination confirms what happened.</p> },
      { title: 'Retries', body: <Points items={['Every retry uses the same key, so the destination can recognise it.', 'Waiting time grows between attempts.', 'After the retry limit, the transfer is reversed or held for a person, depending on the rule you choose.', 'A retry after a timeout happens only once the destination has said that nothing was paid.']} /> },
    ],
  },
  {
    id: 'operating-models', title: 'Operating models',
    body: <><p>The same technology can sit inside very different businesses. The laboratory compares a partner-dependent service, a bank owned by OneTap, a licensed payment institution, a private payment network and a hybrid.</p><p>None of them removes the need for agreements with EVC Plus and ZAAD. A banking licence does not open a wallet, and permission in Somalia does not count in Somaliland.</p></>,
    technical: [
      { title: 'How the comparison works', body: <p>Each model has a rating from very low to very high on ten criteria. You choose how much each criterion matters. The order is the weighted average, so it changes with your priorities. The ratings are judgements to edit, not measurements.</p> },
      { title: 'How the finances work', body: <Points items={['Revenue is transfers × fee, plus any conversion margin.', 'Costs per transfer cover bank, wallet, settlement, fraud and reversals.', 'Fixed costs cover staff, infrastructure, compliance and regulation.', 'Liquidity needed is the one-way volume during the days before settlement.', 'Cash to open adds setup, prepared money, a reserve and licence capital. Unknown capital is left out and marked.']} /> },
    ],
  },
  {
    id: 'dependencies', title: 'Regulatory and integration dependencies',
    body: (
      <>
        <p>EVC Plus is regulated by the Central Bank of Somalia and ZAAD is supervised by the Central Bank of Somaliland. The research calls connecting them a legal problem before it is a technical one.</p>
        <p>For that reason Research 110 recommends starting inside Somalia with EVC Plus, eDahab, MyCash and eBesa, and adding ZAAD later. This application shows EVC Plus and ZAAD because that pair is the chosen demonstration, not because it is the easiest to launch.</p>
      </>
    ),
    technical: [
      { title: 'What must be confirmed before any real service', body: <Points items={['Which licence OneTap would need, in one or both jurisdictions', 'Agreements and API access with Hormuud and Telesom', 'The identity of ZAAD’s banking partner and its willingness to take part', 'Who holds prefunded money and who bears its risk', 'A legal settlement route between the two sides', 'Customer checks, fraud controls, data protection and dispute handling']} /> },
      { title: 'In favour of the idea', body: <p>According to the research, Central Bank of Somalia mobile money regulations include an interoperability article and require providers to show how they will settle with others.</p> },
    ],
  },
];
