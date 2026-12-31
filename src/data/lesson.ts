import { MAP, planTransfer } from '@/simulation/engine/plan';
import type { Pose } from '@/three/camera/CameraRig';
import type { Direction, SimEvent, World } from '@/simulation/engine/types';
import { addTransaction, applyEvent, createWorld } from '@/simulation/engine/world';

/** Obviously invented numbers and balances for the two demonstration phones. */
export const LESSON = { amount: 20_00, fee: 20, senderStart: 50_00, recipientStart: 5_00 };
export const PEOPLE = {
  evc: { wallet: 'EVC Plus', number: '0610000000', code: '*712*', operator: 'Hormuud' },
  zaad: { wallet: 'ZAAD', number: '0630000000', code: '*880*', operator: 'Telesom' },
} as const;
export type Side2 = keyof typeof PEOPLE;

export type PhoneScreen = 'idle' | 'dial' | 'confirm' | 'waiting' | 'taken' | 'received' | 'delivered';
export type Moving = 'nothing' | 'message' | 'money' | 'both';
type Focus = 'sender' | 'recipient' | 'all' | 'deck' | 'sender-bank' | 'recipient-bank' | 'settlement';

export interface LessonStep {
  title: string;
  body: string;
  /** What is real and what is assumed at this step. */
  note?: string;
  moving: Moving;
  sender: PhoneScreen;
  recipient: PhoneScreen;
  /** The phone everyone should look at. */
  spotlight?: 'sender' | 'recipient';
  focus: Focus;
  /** Engine events shown together at this step. */
  events: string[];
}

export function lessonSteps(d: Direction): LessonStep[] {
  const s = PEOPLE[d === 'EVC_TO_ZAAD' ? 'evc' : 'zaad'];
  const r = PEOPLE[d === 'EVC_TO_ZAAD' ? 'zaad' : 'evc'];
  const bank = d === 'EVC_TO_ZAAD' ? 'Salaam Somali Bank' : 'ZAAD’s bank, which is not known yet,';
  return [
    { title: 'The sender dials the code', body: `The sender uses ${s.wallet} and wants to send $20 to a friend on ${r.wallet}. They dial ${s.code}, the friend’s number and the amount.`, note: `${s.code} is ${s.operator}’s own code for sending money. Reaching ${r.wallet} with it does not work today. It would need an agreement with ${s.operator}.`, moving: 'nothing', sender: 'dial', recipient: 'idle', spotlight: 'sender', focus: 'sender', events: [] },
    { title: 'The sender confirms with a PIN', body: 'The phone shows who will receive the money, the amount and the fee. The sender approves with their own wallet PIN. OneTap never sees the PIN.', moving: 'nothing', sender: 'confirm', recipient: 'idle', spotlight: 'sender', focus: 'sender', events: [] },
    { title: 'The request goes to OneTap', body: `${s.wallet} sends OneTap a message: “send $20 to this ${r.wallet} number”. It is only a message, like a letter. No money has moved.`, moving: 'message', sender: 'waiting', recipient: 'idle', focus: 'all', events: ['received'] },
    { title: 'OneTap checks the request', body: 'Is it really from the wallet company? Is the amount allowed? Has this same request been sent before? If anything is wrong, it stops here and nobody loses money.', moving: 'message', sender: 'waiting', recipient: 'idle', focus: 'deck', events: ['auth', 'validated'] },
    { title: 'The sender’s money is collected', body: `$20.20 leaves the sender’s wallet. ${bank} holds it on the ${s.wallet} side. OneTap does not hold the money. It only gets a message that says “collected”.`, moving: 'both', sender: 'taken', recipient: 'idle', focus: 'sender-bank', events: ['collect-requested', 'collected'] },
    { title: 'OneTap asks the other side to pay', body: `OneTap finds the route to ${r.wallet} and sends an instruction: “please pay $20 to this number”.`, moving: 'message', sender: 'taken', recipient: 'idle', focus: 'all', events: ['payout-requested'] },
    { title: 'The other side pays the friend', body: `The friend is paid from money that was already waiting on the ${r.wallet} side. The sender’s own $20 did not travel across. That is why it can be fast.`, moving: 'both', sender: 'taken', recipient: 'waiting', focus: 'recipient-bank', events: ['payout-confirmed'] },
    { title: 'The friend receives $20', body: `A message arrives on the friend’s phone. It shows the amount, and that it came from an ${s.wallet} number. The sender is told too.`.replace('an ZAAD', 'a ZAAD'), moving: 'message', sender: 'delivered', recipient: 'received', spotlight: 'recipient', focus: 'recipient', events: ['completed'] },
    { title: 'OneTap writes it down', body: `The ledger records what was collected, what was paid and the $0.20 fee. It also records that the ${s.wallet} side now owes the ${r.wallet} side $20.`, moving: 'message', sender: 'delivered', recipient: 'received', focus: 'deck', events: ['ledger', 'obligation'] },
    { title: 'Later, the banks settle', body: `After many transfers in both directions, the banks pay only the difference. For $20 one way and $15 back, one payment of $5 is enough.`, note: 'No settlement route between the two sides has been confirmed. EVC Plus and ZAAD are not connected today. Everything here is a simulation.', moving: 'money', sender: 'delivered', recipient: 'received', focus: 'settlement', events: ['settle'] },
  ];
}

export function poseOf(focus: Focus, d: Direction): Pose {
  const x = d === 'EVC_TO_ZAAD' ? 1 : -1;
  switch (focus) {
    case 'sender': return { target: [-9.5 * x, 1.8, 0.6], distance: 15, azimuth: 0.2 * x, polar: 1.15 };
    case 'recipient': return { target: [9.5 * x, 1.8, 0.6], distance: 15, azimuth: -0.2 * x, polar: 1.15 };
    case 'sender-bank': return { target: [-5.6 * x, 0.8, 2], distance: 21, azimuth: 0, polar: 0.98 };
    case 'recipient-bank': return { target: [5.6 * x, 0.8, 2], distance: 21, azimuth: 0, polar: 0.98 };
    case 'deck': return { target: [0, 1.6, -4.6], distance: 22, azimuth: -0.1, polar: 0.9 };
    case 'settlement': return { target: [0, 0.5, 5.4], distance: 23, azimuth: 0, polar: 0.92 };
    case 'all': return { target: [0, 0.4, 0.4], distance: 36, azimuth: -0.08, polar: 0.9 };
  }
}

/** The picture for every step, taken from the same engine as the simulator. The simulator's own history is not touched. */
export function lessonFrames(d: Direction): { event: SimEvent; world: World }[] {
  let world = createWorld();
  const plan = planTransfer({ direction: d, amount: LESSON.amount, fee: LESSON.fee, scenario: 'success', idempotencyKey: 'lesson' }, world, 0);
  if (plan.kind !== 'transfer') throw new Error('The lesson plan must be a transfer');
  world = addTransaction(world, plan.tx);
  const worldAfter = new Map<string, World>();
  for (const e of plan.events) worldAfter.set(e.key, (world = applyEvent(world, plan.tx.id, e, 0)));
  let shown = createWorld();
  return lessonSteps(d).map((step) => {
    // Before the request leaves the phone, only the sender's wallet is lit.
    if (!step.events.length) return { event: { ...plan.events[0], key: 'phone', info: [], funds: [], nodes: [d === 'EVC_TO_ZAAD' ? 'evc' : 'zaad'] }, world: shown };
    const picked = plan.events.filter((e) => step.events.includes(e.key));
    if (!picked.length) {
      const settle: SimEvent = { ...plan.events[0], key: 'settle', funds: [{ id: MAP.evc.bankSettle, rev: d !== 'EVC_TO_ZAAD' }, { id: MAP.zaad.bankSettle, rev: d === 'EVC_TO_ZAAD' }], info: [], nodes: ['salaam', 'settlement', 'zbank'], effects: [] };
      return { event: settle, world: shown };
    }
    // The engine records the ledger before it reports completion. The lesson shows the friend's phone first.
    const latest = worldAfter.get(picked.at(-1)!.key === 'completed' ? 'payout-confirmed' : picked.at(-1)!.key)!;
    shown = latest;
    return {
      event: { ...picked.at(-1)!, info: picked.flatMap((e) => e.info), funds: picked.flatMap((e) => e.funds), nodes: [...new Set(picked.flatMap((e) => e.nodes))] },
      world: shown,
    };
  });
}
