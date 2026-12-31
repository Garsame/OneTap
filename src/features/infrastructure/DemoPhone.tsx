import { Delete, MessageSquareText, Phone, Signal, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LESSON, PEOPLE, type PhoneScreen, type Side2 } from '@/data/lesson';
import { useReducedMotion } from '@/hooks/useMedia';
import { formatUsd } from '@/utils/format';

const spaced = (n: string) => `${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;

/** Counts up to `length`, so text appears key by key. */
function useTyping(length: number, ms: number, wait = 500) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduced) return;
    let i = 0;
    let t = setTimeout(function next() {
      setN(++i);
      if (i < length) t = setTimeout(next, ms);
    }, wait);
    return () => clearTimeout(t);
  }, [length, ms, wait, reduced]);
  return reduced ? length : n;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
function Dial({ code }: { code: string }) {
  const n = useTyping(code.length + 1, 190, 900);
  const last = n > 0 && n <= code.length ? code[n - 1] : null;
  const calling = n > code.length;
  return (
    <div className="flex h-full flex-col px-4 pb-4">
      <p aria-label={`Dialled ${code}`} className="flex min-h-[74px] flex-1 items-center justify-center text-center font-mono text-[19px] leading-snug font-medium break-all text-ink">
        <span aria-hidden>{code.slice(0, n)}<span className={`ml-px inline-block h-5 w-0.5 translate-y-0.5 bg-orange ${calling ? 'opacity-0' : 'animate-pulse'}`} /></span>
      </p>
      <div aria-hidden className="grid grid-cols-3 gap-1.5">
        {KEYS.map((k) => <span key={k} className={`grid h-10 place-items-center rounded-lg text-lg font-medium transition-colors duration-100 ${k === last ? 'bg-ink text-white' : 'bg-mist text-ink'}`}>{k}</span>)}
        <span />
        <span className={`grid h-11 place-items-center rounded-full text-white transition-transform ${calling ? 'scale-110 bg-good ring-4 ring-good/25' : 'bg-good'}`}><Phone size={18} fill="currentColor" /></span>
        <span className="grid place-items-center text-quiet"><Delete size={18} /></span>
      </div>
      <p className="mt-2 h-5 text-center text-[13px] text-quiet">{calling ? 'Sending the code' : ''}</p>
    </div>
  );
}

function Confirm({ to }: { to: Side2 }) {
  const n = useTyping(5, 420, 1300);
  return (
    <div className="flex h-full items-center bg-ink/45 px-3">
      <div className="anim-rise w-full rounded-xl bg-surface p-4 text-[15px] text-ink shadow-float">
        <p className="font-semibold">Send {formatUsd(LESSON.amount)}</p>
        <p className="mt-1 leading-snug">To {PEOPLE[to].wallet}<br /><span className="font-mono text-sm">{spaced(PEOPLE[to].number)}</span></p>
        <p className="mt-1 text-sm text-body">Fee {formatUsd(LESSON.fee)}. Total {formatUsd(LESSON.amount + LESSON.fee)}.</p>
        <p className="mt-3 text-sm">Enter your PIN</p>
        <p aria-label="PIN hidden" className="mt-1 flex h-9 items-center gap-2 rounded-md border border-line-strong px-3">{[1, 2, 3, 4].map((i) => <span key={i} aria-hidden className={`size-2.5 rounded-full ${n >= i ? 'bg-ink' : 'bg-line'}`} />)}</p>
        <p className="mt-3 flex justify-between text-sm font-medium"><span className="py-1 text-quiet">Cancel</span><span className={`rounded-md px-3 py-1 ${n >= 5 ? 'bg-ink text-white' : 'text-ink'}`}>Send</span></p>
      </div>
    </div>
  );
}

function Home({ side, balance, message, tone, note }: { side: Side2; balance: number; message?: React.ReactNode; tone?: 'good' | 'wait'; note?: string }) {
  return (
    <div className="flex h-full flex-col px-3.5 pb-4">
      <div className={`rounded-xl p-3.5 text-white ${side === 'evc' ? 'bg-teal-deep' : 'bg-blue'}`}>
        <p className="text-sm font-semibold">{PEOPLE[side].wallet}</p>
        <p className="mt-2 text-xs">Balance</p>
        <p className="text-[26px] leading-none font-semibold tabular-nums">{formatUsd(balance)}</p>
      </div>
      {message ? (
        <div key={String(tone) + balance} className="anim-rise mt-3 rounded-xl border border-line bg-surface p-3 shadow-soft">
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink"><MessageSquareText size={14} className={tone === 'good' ? 'text-good' : 'text-wait'} aria-hidden />{PEOPLE[side].wallet}</p>
          <p className="mt-1 text-[15px] leading-snug text-ink">{message}</p>
        </div>
      ) : <p className="m-auto text-center text-sm text-quiet">{note}</p>}
    </div>
  );
}

/** A picture of a phone. It has no inputs, so nobody can type a real PIN or number into it. */
export function DemoPhone({ role, side, screen, active }: { role: 'sender' | 'recipient'; side: Side2; screen: PhoneScreen; active: boolean }) {
  const other: Side2 = side === 'evc' ? 'zaad' : 'evc';
  const o = PEOPLE[other];
  const total = LESSON.amount + LESSON.fee;
  const body = screen === 'dial' ? <Dial code={`${PEOPLE[side].code}${o.number}*20#`} />
    : screen === 'confirm' ? <Confirm to={other} />
    : screen === 'taken' ? <Home side={side} balance={LESSON.senderStart - total} tone="wait" message={<>{formatUsd(total)} was taken for {o.wallet} {spaced(o.number)}. Waiting for delivery.</>} />
    : screen === 'delivered' ? <Home side={side} balance={LESSON.senderStart - total} tone="good" message={<>Delivered: {formatUsd(LESSON.amount)} to {o.wallet} {spaced(o.number)}.</>} />
    : screen === 'received' ? <Home side={side} balance={LESSON.recipientStart + LESSON.amount} tone="good" message={<>You received <strong>{formatUsd(LESSON.amount)}</strong> from {o.wallet} {spaced(o.number)}.</>} />
    : <Home side={side} balance={role === 'sender' ? LESSON.senderStart : LESSON.recipientStart} note={screen === 'waiting' ? (role === 'sender' ? 'Request sent. Please wait.' : 'A payment is arriving.') : 'No new messages'} />;
  return (
    <figure className={`w-[232px] max-sm:[zoom:0.76] transition-opacity duration-300 ${active ? '' : 'opacity-95'}`}>
      <figcaption className="mb-2 text-center text-sm font-semibold text-ink">{role === 'sender' ? 'Sender’s phone' : 'Friend’s phone'} <span className="font-normal text-quiet">{spaced(PEOPLE[side].number)}</span></figcaption>
      <div className={`rounded-[30px] bg-ink p-2 shadow-float transition-shadow duration-300 ${active ? 'ring-4 ring-orange/70' : ''}`}>
        <div className="flex h-[404px] flex-col overflow-hidden rounded-[23px] bg-paper">
          <div aria-hidden className="flex shrink-0 items-center justify-between px-5 pt-2.5 pb-2 text-xs font-medium text-ink"><span>9:41</span><span className="flex gap-1"><Signal size={13} /><Wifi size={13} /></span></div>
          <div key={screen} className="min-h-0 flex-1">{body}</div>
        </div>
      </div>
      <p className="mt-2 text-center text-[13px] text-quiet">Simulated screen</p>
    </figure>
  );
}
