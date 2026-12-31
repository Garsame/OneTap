import { directionLabel, planRecovery, planTransfer, SIDE_NAME } from './plan';
import type { RecoveryAction, Side, TransferRequest, World } from './types';
import { addTransaction, applyEffect, applyEvent, netObligation, recordHistory } from './world';

/** Run a whole transfer at once. Used for seeding and batch simulations. */
export function runInstant(w: World, req: TransferRequest, at: number): World {
  const plan = planTransfer(req, w, at);
  if (plan.kind === 'duplicate') return plan.events.reduce((acc, e) => applyEvent(acc, null, e, at), w);
  const done = plan.events.reduce((acc, e) => applyEvent(acc, plan.tx.id, e, at), addTransaction(w, plan.tx));
  return recordHistory(done, `${plan.tx.id} ${directionLabel(req.direction)}`);
}

export function recoverInstant(w: World, txId: string, action: RecoveryAction, at: number): World {
  const tx = w.transactions.find((t) => t.id === txId);
  if (!tx) throw new Error(`Unknown transaction ${txId}`);
  const done = planRecovery(tx, action, w).reduce((acc, e) => applyEvent(acc, txId, e, at), w);
  return recordHistory(done, `${txId} recovery`);
}

export function settle(w: World, at: number): World {
  const net = netObligation(w);
  if (net === 0 && w.owes.evc === 0) return w;
  const next = applyEffect(w, { type: 'settle' });
  const payer: Side = net >= 0 ? 'evc' : 'zaad';
  const paid = Math.abs(net) - Math.abs(netObligation(next));
  const text = net === 0
    ? 'Obligations cancelled out exactly, so no funds needed to move'
    : `${SIDE_NAME[payer]} side paid its net obligation to partners on the other side`;
  return recordHistory(
    { ...next, operations: [{ id: w.operations.length + 1, at, type: 'settlement' as const, text, amount: paid }, ...w.operations] },
    'Net settlement',
  );
}

export function rebalance(w: World, at: number): World {
  const amount = w.settlement.evc + w.settlement.zaad;
  if (!amount) return w;
  const side: Side = w.settlement.zaad >= w.settlement.evc ? 'zaad' : 'evc';
  const next = applyEffect(w, { type: 'rebalance' });
  return recordHistory(
    {
      ...next,
      operations: [
        { id: w.operations.length + 1, at, type: 'rebalance' as const, text: `${SIDE_NAME[side]} drawer refilled from the settlement balance`, amount },
        ...w.operations,
      ],
    },
    'Rebalancing',
  );
}
