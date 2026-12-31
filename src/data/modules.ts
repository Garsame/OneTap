import type { NodeId, ScenarioId } from '@/simulation/engine/types';

export interface ApiModule {
  id: NodeId;
  name: string;
  summary: string;
  what: string;
  input: string[];
  output: string[];
  dependsOn: string[];
  errors: { name: string; meaning: string; scenario?: ScenarioId }[];
  talksTo: { module: string; how: string }[];
  message: { name: string; body: Record<string, string | number | boolean | null> };
  trace: string;
}

/** Proposed modules. Field names are illustrative and no endpoint exists. */
export const MODULES: ApiModule[] = [
  {
    id: 'gateway', name: 'API Gateway', summary: 'Receives authorized transaction requests.',
    what: 'The only entry point. It checks that a request is well formed, gives it a reference and passes it inward.',
    input: ['Transfer request with amount, direction and recipient', 'Idempotency key', 'Caller credentials'],
    output: ['Accepted request with a reference', 'Immediate refusal when the request is malformed', 'Status responses to the caller'],
    dependsOn: ['Authentication Service', 'OneTap Core'],
    errors: [
      { name: 'Malformed request', meaning: 'Required fields are missing, so nothing is created.' },
      { name: 'Too many requests', meaning: 'The caller exceeded its rate limit and must slow down.' },
      { name: 'Repeated request', meaning: 'The key was seen before, so the original result is returned.', scenario: 'duplicate' },
    ],
    talksTo: [
      { module: 'Authentication Service', how: 'Sends credentials and waits for the answer before anything else happens.' },
      { module: 'OneTap Core', how: 'Hands over accepted requests and carries instructions back out.' },
    ],
    message: { name: 'transfer.requested', body: { reference: 'SIM-000001', idempotency_key: 'client-made-key', direction: 'EVC_TO_ZAAD', amount_usd: 100 } },
    trace: 'A request arrives and gets a reference.',
  },
  {
    id: 'auth', name: 'Authentication Service', summary: 'Verifies the identity and permissions of the requesting system.',
    what: 'Confirms which system is calling and whether it may start transfers. Wallet customers are never authenticated here.',
    input: ['Caller credentials', 'The action being attempted'],
    output: ['Verified caller identity', 'The permissions it holds', 'A rejection with a reason'],
    dependsOn: ['A secure store for client credentials'],
    errors: [
      { name: 'Invalid credentials', meaning: 'The caller could not prove who it is.', scenario: 'auth_failure' },
      { name: 'Expired credentials', meaning: 'They were valid once and must be renewed.' },
      { name: 'Missing permission', meaning: 'The caller is known but may not start transfers.' },
    ],
    talksTo: [{ module: 'API Gateway', how: 'Answers each check directly. No other module sees credentials.' }],
    message: { name: 'auth.verified', body: { caller: 'demo-client', scope: 'transfers:create', valid: true } },
    trace: 'The caller proves who it is.',
  },
  {
    id: 'validator', name: 'Transaction Validator', summary: 'Checks amount, destination, required information and transaction rules.',
    what: 'Applies every rule that can be checked before money is touched, because stopping here costs the sender nothing.',
    input: ['Amount and direction', 'Recipient number', 'Limits and rules'],
    output: ['Pass', 'A specific reason for rejection'],
    dependsOn: ['Transaction Ledger, to recognise repeated keys', 'Limits set by partners and regulators'],
    errors: [
      { name: 'Invalid transaction', meaning: 'A required detail is missing or wrong.', scenario: 'invalid_transaction' },
      { name: 'Over the limit', meaning: 'The amount is above what the rules allow.' },
      { name: 'Key conflict', meaning: 'A used key arrived with different details, so the request is refused.' },
    ],
    talksTo: [
      { module: 'OneTap Core', how: 'Receives the transfer details and returns one clear result.' },
      { module: 'Transaction Ledger', how: 'Looks up the idempotency key through the core.' },
    ],
    message: { name: 'transfer.validated', body: { reference: 'SIM-000001', amount_ok: true, destination_ok: true, key_is_new: true } },
    trace: 'The rules are checked before money is touched.',
  },
  {
    id: 'routing', name: 'Routing Engine', summary: 'Determines which integration and destination route should handle the request.',
    what: 'Picks the adapter for the destination wallet and confirms the destination side has funds to pay.',
    input: ['Destination wallet', 'Payout amount', 'Available liquidity on the destination side'],
    output: ['The chosen route', 'A hold when no route can pay'],
    dependsOn: ['Partner adapters: none exist yet', 'Liquidity information from partners'],
    errors: [
      { name: 'Insufficient liquidity', meaning: 'The destination side cannot pay yet, so the transfer waits.', scenario: 'insufficient_liquidity' },
      { name: 'No route', meaning: 'No approved integration reaches that wallet.' },
      { name: 'Partner timeout', meaning: 'The partner did not answer, so the payout result is unknown.', scenario: 'api_timeout' },
    ],
    talksTo: [
      { module: 'OneTap Core', how: 'Returns the route. The core sends the instruction.' },
      { module: 'Partner adapters', how: 'Each partner would have its own adapter behind one shared interface.' },
    ],
    message: { name: 'route.selected', body: { reference: 'SIM-000001', destination: 'ZAAD', adapter: 'not yet available', liquidity_ok: true } },
    trace: 'A destination route is chosen.',
  },
  {
    id: 'ledger', name: 'Transaction Ledger', summary: 'Records transaction events, statuses and obligations.',
    what: 'The permanent record. It stores what each side reported and what one side now owes the other.',
    input: ['Collection and payout results', 'Refund results', 'Fees'],
    output: ['Transaction history', 'Obligations for settlement', 'The original result for a repeated key'],
    dependsOn: ['OneTap Core'],
    errors: [
      { name: 'Unbalanced entry', meaning: 'Amounts do not add up, so the entry is refused.' },
      { name: 'Refund required', meaning: 'Money was collected and not paid out. The record stays open until it is resolved.', scenario: 'payout_failure' },
      { name: 'Reconciliation difference', meaning: 'A partner record disagrees and a person must review it.' },
    ],
    talksTo: [
      { module: 'OneTap Core', how: 'Receives every event in order and never changes old entries.' },
      { module: 'Settlement Layer', how: 'Supplies the obligations that partners settle.' },
    ],
    message: { name: 'obligation.recorded', body: { reference: 'SIM-000001', owed_by: 'EVC Plus side', owed_to: 'ZAAD side', amount_usd: 100 } },
    trace: 'Both legs and the obligation are recorded.',
  },
  {
    id: 'notify', name: 'Notification Service', summary: 'Sends transaction status updates.',
    what: 'Tells the calling system about every change of status, including waiting and refunded.',
    input: ['Status changes from the core'],
    output: ['Status updates to each side', 'Delivery records'],
    dependsOn: ['OneTap Core', 'API Gateway'],
    errors: [
      { name: 'Delivery failed', meaning: 'The receiver was unreachable, so the update is retried.' },
      { name: 'Out of order', meaning: 'Updates carry a sequence so receivers can ignore older ones.' },
    ],
    talksTo: [
      { module: 'OneTap Core', how: 'Listens for status changes and never causes them.' },
      { module: 'API Gateway', how: 'Sends updates out through the same guarded door.' },
    ],
    message: { name: 'transfer.completed', body: { reference: 'SIM-000001', status: 'completed', sequence: 10 } },
    trace: 'Each side hears the final status.',
  },
];
