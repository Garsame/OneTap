import type { ConnectionId, NodeId } from '@/simulation/engine/types';
import type { Evidence } from './status';

export interface Connection {
  id: ConnectionId;
  from: NodeId;
  to: NodeId;
  /** Oversight lines only appear in the laboratory scenes. They carry permission, not messages or money. */
  kind: 'information' | 'funds' | 'oversight';
  evidence: Evidence;
  carries: string;
  /** Ground route for funds, as x/z points from one plinth to the other. */
  route?: [number, number][];
  /** Extra arc height for information lines. */
  lift?: number;
}

export const CONNECTIONS: Connection[] = [
  { id: 'i-evc-gw', from: 'evc', to: 'gateway', kind: 'information', evidence: 'unverified', carries: 'Requests, approvals and status', lift: 1.4 },
  { id: 'i-zaad-gw', from: 'zaad', to: 'gateway', kind: 'information', evidence: 'unverified', carries: 'Requests, approvals and status', lift: 1.4 },
  { id: 'i-gw-auth', from: 'gateway', to: 'auth', kind: 'information', evidence: 'proposed', carries: 'Credentials and the verified identity' },
  { id: 'i-gw-core', from: 'gateway', to: 'core', kind: 'information', evidence: 'proposed', carries: 'Accepted requests and results' },
  { id: 'i-core-val', from: 'core', to: 'validator', kind: 'information', evidence: 'proposed', carries: 'Transfer details and the rule check' },
  { id: 'i-core-route', from: 'core', to: 'routing', kind: 'information', evidence: 'proposed', carries: 'Destination and the chosen route' },
  { id: 'i-core-ledger', from: 'core', to: 'ledger', kind: 'information', evidence: 'proposed', carries: 'Events to record' },
  { id: 'i-core-notify', from: 'core', to: 'notify', kind: 'information', evidence: 'proposed', carries: 'Status changes' },
  { id: 'i-core-salaam', from: 'core', to: 'salaam', kind: 'information', evidence: 'unverified', carries: 'Payment instructions and confirmations', lift: 1 },
  { id: 'i-core-zbank', from: 'core', to: 'zbank', kind: 'information', evidence: 'unverified', carries: 'Payment instructions and confirmations', lift: 1 },
  { id: 'i-ledger-settle', from: 'ledger', to: 'settlement', kind: 'information', evidence: 'proposed', carries: 'Recorded obligations', lift: 1.2 },
  { id: 'f-evc-salaam', from: 'evc', to: 'salaam', kind: 'funds', evidence: 'confirmed', carries: 'Money behind EVC Plus balances', route: [[-11.4, 1.9], [-11.4, 3.4], [-7.7, 3.4]] },
  { id: 'f-zaad-zbank', from: 'zaad', to: 'zbank', kind: 'funds', evidence: 'unverified', carries: 'Money behind ZAAD balances', route: [[11.4, 1.9], [11.4, 3.4], [7.7, 3.4]] },
  { id: 'f-salaam-liq', from: 'salaam', to: 'liquidity', kind: 'funds', evidence: 'proposed', carries: 'Collections, payouts and rebalancing', route: [[-4.7, 3.4], [-1.8, 3.4]] },
  { id: 'f-zbank-liq', from: 'zbank', to: 'liquidity', kind: 'funds', evidence: 'proposed', carries: 'Collections, payouts and rebalancing', route: [[4.7, 3.4], [1.8, 3.4]] },
  { id: 'f-salaam-settle', from: 'salaam', to: 'settlement', kind: 'funds', evidence: 'proposed', carries: 'Net settlement between partners', route: [[-5.5, 4.7], [-5.5, 6.9], [-1.4, 6.9]] },
  { id: 'f-zbank-settle', from: 'zbank', to: 'settlement', kind: 'funds', evidence: 'proposed', carries: 'Net settlement between partners', route: [[5.5, 4.7], [5.5, 6.9], [1.4, 6.9]] },
  { id: 'f-salaam-sips', from: 'salaam', to: 'sips', kind: 'funds', evidence: 'confirmed', carries: 'Interbank payments inside Somalia', route: [[-6.9, 4.7], [-6.9, 9.7], [-5.7, 9.7]] },
  { id: 'f-zbank-slnps', from: 'zbank', to: 'slnps', kind: 'funds', evidence: 'unverified', carries: 'Payments inside Somaliland', route: [[6.9, 4.7], [6.9, 9.7], [5.7, 9.7]] },
  { id: 'f-sips-slnps', from: 'sips', to: 'slnps', kind: 'funds', evidence: 'unverified', carries: 'Cross-system payments: not known to exist', route: [[-3.1, 9.7], [3.1, 9.7]] },
];

export const CONNECTION = Object.fromEntries(CONNECTIONS.map((c) => [c.id, c])) as Record<ConnectionId, Connection>;
export const connectionsOf = (id: NodeId, all: Connection[] = CONNECTIONS) => all.filter((c) => c.from === id || c.to === id);
