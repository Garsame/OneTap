import { money, PEOPLE, TRANSFERS, wallet, WALLETS, type PersonId, type WalletId } from './data';

/** Phone screens, painted on a canvas so they can sit on the glass of a 3D phone. Demonstration designs, not the companies' real apps. */
export const W = 540, H = 1136;
type Ctx = CanvasRenderingContext2D;
export type Screen =
  | { kind: 'off' }
  | { kind: 'home'; press?: boolean }
  | { kind: 'pick'; chosen?: WalletId }
  | { kind: 'form'; digits: number; amount: number; press?: boolean }
  | { kind: 'finger'; scan: number; done?: boolean }
  | { kind: 'sending'; step: number }
  | { kind: 'alert'; owner: PersonId; amount: number; from: PersonId; drop: number }
  | { kind: 'wallet'; id: WalletId; owner: string; balance: number; row?: { text: string; amount: number }; glow?: number };

/** Where things are on the glass, as parts of its width and height, so the finger lands on them. */
export const SPOT = {
  oneTap: [0.5, 0.42] as const,
  row: (id: WalletId) => [0.42, (258 + WALLETS.findIndex((w) => w.id === id) * 112 + 48) / H] as const,
  number: [0.5, 372 / H] as const,
  amount: [0.5, 560 / H] as const,
  next: [0.5, 962 / H] as const,
  finger: [0.5, 700 / H] as const,
  alert: [0.5, 250 / H] as const,
};

const FONT = '"IBM Plex Sans Variable", "Segoe UI", system-ui, sans-serif';
const box = (c: Ctx, x: number, y: number, w: number, h: number, r: number, fill?: string | CanvasGradient, stroke?: string, lw = 2) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
const text = (c: Ctx, s: string, x: number, y: number, size: number, colour: string, weight = 500, align: CanvasTextAlign = 'left', max?: number) => {
  c.fillStyle = colour; c.textAlign = align; c.textBaseline = 'alphabetic'; c.font = `${weight} ${size}px ${FONT}`;
  while (max && c.measureText(s).width > max && size > 12) c.font = `${weight} ${--size}px ${FONT}`;
  c.fillText(s, x, y);
};
const grad = (c: Ctx, a: string, b: string, y0 = 0, y1 = H) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
const status = (c: Ctx, colour: string) => {
  text(c, '9:41', 44, 52, 24, colour, 600);
  c.fillStyle = colour; for (let i = 0; i < 4; i++) c.fillRect(418 + i * 9, 50 - (6 + i * 4), 6, 6 + i * 4);
  box(c, 466, 33, 34, 17, 4, undefined, colour, 2); c.fillRect(470, 37, 22, 9);
};
const demo = (c: Ctx, colour: string) => text(c, 'Demo screen', W / 2, H - 26, 19, colour, 500, 'center');

/** A small sign for each wallet, drawn from the same idea as its building. Not the companies' logos. */
export function drawSign(c: Ctx, id: WalletId, x: number, y: number, r: number, plate = true) {
  const w = wallet(id);
  c.save(); c.translate(x, y);
  if (plate) box(c, -r, -r, r * 2, r * 2, r * 0.46, w.colour);
  c.scale(r / 50, r / 50); c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round';
  const line = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const poly = (...p: number[]) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
  const arc = (ax: number, ay: number, ar: number, a: number, b: number, fill = false) => { c.beginPath(); c.arc(ax, ay, ar, a, b); if (fill) c.fill(); else c.stroke(); };
  if (id === 'evc') { line(-15, 30, 0, -12, 15, 30); line(-9, 14, 9, 14); arc(0, -14, 4, 0, 7, true); for (const q of [13, 24]) { arc(0, -14, q, -0.7, 0.7); arc(0, -14, q, Math.PI - 0.7, Math.PI + 0.7); } }
  if (id === 'edahab') { poly(-13, -20, 13, -20, 18, 0, -18, 0); poly(-32, 5, -8, 5, -3, 26, -37, 26); poly(8, 5, 32, 5, 37, 26, 3, 26); }
  if (id === 'zaad') { poly(-34, 24, -16, -20, 2, 24); poly(-2, 24, 17, -20, 35, 24); }
  if (id === 'sahal') { poly(-34, 26, -8, -22, 6, 4, 14, -8, 34, 26); arc(22, -20, 7, 0, 7, true); }
  if (id === 'premier') { poly(-32, -8, 0, -28, 32, -8); for (const k of [-21, 0, 21]) line(k, 0, k, 18); line(-30, 27, 30, 27); }
  if (id === 'jeeb') { c.beginPath(); c.moveTo(-26, -18); c.lineTo(26, -18); c.lineTo(26, 8); c.quadraticCurveTo(24, 24, 0, 32); c.quadraticCurveTo(-24, 24, -26, 8); c.closePath(); c.stroke(); line(-26, -5, 26, -5); }
  if (id === 'ebesa') { for (const k of [20, 6, -8]) { c.beginPath(); c.ellipse(0, k, 26, 10, 0, 0, Math.PI); c.stroke(); } c.beginPath(); c.ellipse(0, -10, 26, 10, 0, 0, 7); c.stroke(); }
  c.restore();
}
export function drawOneTap(c: Ctx, x: number, y: number, r: number) {
  box(c, x - r, y - r, r * 2, r * 2, r * 0.44, '#101e38');
  c.lineCap = 'round'; c.strokeStyle = '#ec5b0b'; c.lineWidth = r * 0.19; c.setLineDash([r * 0.32, r * 0.29]);
  c.beginPath(); c.moveTo(x - r * 0.62, y - r * 0.22); c.lineTo(x + r * 0.62, y - r * 0.22); c.stroke(); c.setLineDash([]);
  c.strokeStyle = '#1fb3bf'; c.lineWidth = r * 0.25; c.beginPath(); c.moveTo(x - r * 0.62, y + r * 0.28); c.lineTo(x + r * 0.62, y + r * 0.28); c.stroke();
}

export function fingerprint(c: Ctx, x: number, y: number, r: number, colour: string, lit: string, k: number) {
  for (const [col, to] of [[colour, 1], [lit, k]] as const) {
    c.save(); c.beginPath(); c.rect(x - r, y + r - 2 * r * to, r * 2, 2 * r * to); c.clip();
    c.strokeStyle = col; c.lineWidth = r * 0.075; c.lineCap = 'round';
    for (let i = 1; i <= 6; i++) { const a = (r * 0.92 * i) / 6; c.beginPath(); c.ellipse(x, y + r * 0.1 - i * 1.2, a * 0.82, a, 0, Math.PI * (0.86 - 0.02 * i), Math.PI * (2.12 + 0.03 * ((i * 7) % 3))); c.stroke(); c.beginPath(); c.moveTo(x + a * 0.8, y + r * 0.2); c.quadraticCurveTo(x + a * 0.82, y + r * 0.55, x + a * 0.52, y + r * 0.86); c.stroke(); }
    c.restore();
  }
}

const header = (c: Ctx, title: string) => { drawOneTap(c, 66, 128, 28); text(c, title, 112, 139, 32, '#0f1c34', 600, 'left', 400); };

function paintWallet(c: Ctx, s: Extract<Screen, { kind: 'wallet' }>) {
  const w = wallet(s.id), sum = money(s.balance);
  const rows = (y: number, ink: string, quiet: string, plate?: string) => {
    if (s.row) {
      if (s.glow) box(c, 24, y - 48, W - 48, 86, 16, undefined, `rgb(31 158 91 / ${s.glow})`, 5);
      if (plate) box(c, 24, y - 48, W - 48, 86, 16, plate);
      text(c, s.row.text, 44, y + 3, 25, ink, 600, 'left', 290); text(c, `${s.row.amount > 0 ? '+' : '−'}${money(Math.abs(s.row.amount))}`, W - 44, y + 3, 29, s.row.amount > 0 ? '#17794a' : ink, 700, 'right');
      text(c, 'Now', 44, y + 28, 19, quiet);
    }
    for (const [i, [a, b]] of ([['Shop', '−$3.50'], ['Airtime', '−$1.00']] as const).entries()) { const yy = y + 112 + i * 84; text(c, a, 44, yy, 24, ink); text(c, b, W - 44, yy, 24, quiet, 500, 'right'); c.fillStyle = 'rgb(128 128 128 / .22)'; c.fillRect(44, yy + 28, W - 88, 2); }
  };
  const top = (ink: string, y = 128) => { drawSign(c, s.id, 68, y, 30, true); text(c, w.name, 114, y + 12, 33, ink, 700); };
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  // Seven clearly different layouts, so an audience can tell the wallets apart at a glance.
  switch (s.id) {
    case 'evc': {
      c.fillStyle = grad(c, w.colour, w.deep, 0, 470); c.fillRect(0, 0, W, 470); status(c, '#fff'); box(c, 34, 94, 68, 68, 30, 'rgb(255 255 255 / .18)'); top('#fff');
      text(c, 'Your balance', W / 2, 262, 25, '#d9f2e2', 500, 'center'); text(c, sum, W / 2, 346, 80, '#fff', 700, 'center');
      ['Send', 'Pay', 'Airtime'].forEach((l, i) => { const x = 98 + i * 172; box(c, x - 66, 400, 132, 128, 24, '#fff', '#dfe7e2'); c.fillStyle = w.colour; c.beginPath(); c.arc(x, 446, 21, 0, 7); c.fill(); text(c, l, x, 508, 22, '#1d3527', 600, 'center'); }); rows(644, '#1d3527', '#6a7c71'); break;
    }
    case 'edahab': {
      c.fillStyle = '#1d1606'; c.fillRect(0, 0, W, H); status(c, '#f8e7bd'); top('#fbeecb');
      const g = c.createLinearGradient(24, 200, W, 520); g.addColorStop(0, '#f4d37a'); g.addColorStop(0.55, '#d29a1e'); g.addColorStop(1, '#a8730d'); box(c, 24, 196, W - 48, 296, 30, g);
      text(c, 'Balance', 60, 262, 26, '#4a3304', 600); text(c, sum, 58, 368, 84, '#2a1c00', 700); text(c, s.owner, 60, 448, 26, '#4a3304', 600);
      if (s.row) box(c, 24, 562, W - 48, 90, 16, '#fff7e2'); if (s.row) rows(610, '#2a1c00', '#7d6a3d'); else rows(610, '#fbeecb', '#b9a469');
      if (s.row) { c.fillStyle = '#1d1606'; c.fillRect(0, 666, W, 250); for (const [i, [a, b]] of ([['Shop', '−$3.50'], ['Airtime', '−$1.00']] as const).entries()) { text(c, a, 44, 728 + i * 84, 24, '#fbeecb'); text(c, b, W - 44, 728 + i * 84, 24, '#b9a469', 500, 'right'); } } break;
    }
    case 'zaad': {
      c.fillStyle = '#eef5fc'; c.fillRect(0, 0, W, H); status(c, '#123'); top('#0f2f50');
      c.fillStyle = w.colour; c.beginPath(); c.arc(W / 2, 376, 172, 0, 7); c.fill(); c.strokeStyle = '#a9cdf0'; c.lineWidth = 12; c.beginPath(); c.arc(W / 2, 376, 194, -1.57, 2.6); c.stroke();
      text(c, 'Balance', W / 2, 324, 26, '#d6e8fa', 500, 'center'); text(c, sum, W / 2, 406, 70, '#fff', 700, 'center', 310); rows(672, '#0f2f50', '#58718b', '#fff'); break;
    }
    case 'sahal': {
      c.fillStyle = '#f3f2fc'; c.fillRect(0, 0, W, H); c.fillStyle = grad(c, '#7c78e0', w.deep, 0, 520); c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, 400); c.lineTo(400, 480); c.lineTo(300, 410); c.lineTo(160, 520); c.lineTo(0, 430); c.fill(); status(c, '#fff'); box(c, 34, 94, 68, 68, 30, 'rgb(255 255 255 / .2)'); top('#fff');
      text(c, sum, 44, 300, 84, '#fff', 700); text(c, `${s.owner}, your balance`, 46, 346, 25, '#dddcfa'); rows(622, '#211f55', '#6b69a0', '#fff'); break;
    }
    case 'premier': {
      c.fillStyle = '#fbf6f4'; c.fillRect(0, 0, W, H); status(c, '#40121d'); top('#40121d');
      box(c, 24, 200, W - 48, 290, 24, w.deep); box(c, 60, 252, 62, 46, 8, '#e0b86b'); text(c, sum, 60, 392, 76, '#fff', 700); text(c, s.owner.toUpperCase(), 60, 452, 23, '#eab9c4', 600); c.globalAlpha = 0.25; drawSign(c, 'premier', 418, 290, 46, false); c.globalAlpha = 1; rows(620, '#40121d', '#8b6a72', '#fff'); break;
    }
    case 'jeeb': {
      c.fillStyle = '#27405f'; c.fillRect(0, 0, W, H); status(c, '#e4edf8'); top('#fff');
      text(c, 'In your pocket', W / 2, 270, 27, '#b9cce4', 500, 'center'); text(c, sum, W / 2, 360, 84, '#fff', 700, 'center');
      c.fillStyle = '#4a6f9c'; c.beginPath(); c.moveTo(30, 430); c.lineTo(W - 30, 430); c.lineTo(W - 30, 960); c.quadraticCurveTo(W / 2, 1110, 30, 960); c.fill(); c.setLineDash([14, 10]); c.strokeStyle = '#f0c987'; c.lineWidth = 4; c.stroke(); c.setLineDash([]); rows(540, '#fff', '#c8d8ec'); break;
    }
    case 'ebesa': {
      c.fillStyle = '#fdf3f8'; c.fillRect(0, 0, W, H); status(c, '#4d1838'); top('#4d1838');
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? w.colour : '#cf6ba6'; c.beginPath(); c.ellipse(410, 470 - i * 38, 86, 28, 0, 0, 7); c.fill(); }
      text(c, 'You have', 44, 290, 26, '#8b4d72'); text(c, sum, 42, 372, 72, '#4d1838', 700, 'left', 270); rows(632, '#4d1838', '#97718a', '#fff'); break;
    }
  }
  const dark = s.id === 'edahab' || s.id === 'jeeb';
  demo(c, dark ? '#cbb' : '#777');
}

export function paint(c: Ctx, s: Screen) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
  c.fillStyle = '#0a0f1a'; c.fillRect(0, 0, W, H);
  if (s.kind === 'off') return;
  if (s.kind === 'wallet') return paintWallet(c, s);
  if (s.kind === 'home' || s.kind === 'alert') {
    c.fillStyle = grad(c, '#23406e', '#0f1c34'); c.fillRect(0, 0, W, H); status(c, '#fff');
    text(c, '9:41', W / 2, s.kind === 'alert' ? 520 : 210, 96, '#fff', 600, 'center'); text(c, 'Thursday 31 December', W / 2, s.kind === 'alert' ? 566 : 256, 25, '#c9d6ee', 500, 'center');
    if (s.kind === 'home') {
      const [x, y] = [W * SPOT.oneTap[0], H * SPOT.oneTap[1]];
      if (s.press) box(c, x - 88, y - 88, 176, 176, 48, 'rgb(255 255 255 / .28)');
      drawOneTap(c, x, y, 70); text(c, 'OneTap', x, y + 112, 27, '#fff', 600, 'center');
      ['#5f7fae', '#6f94c4', '#5f7fae', '#6f94c4', '#5f7fae', '#6f94c4'].forEach((f, i) => box(c, 62 + (i % 3) * 156, 700 + Math.floor(i / 3) * 160, 104, 104, 28, f));
    } else {
      const y = 90 + s.drop * 80 - 200 * (1 - s.drop), w = wallet(PEOPLE[s.owner].wallet);
      box(c, 22, y, W - 44, 176, 30, '#fff'); drawSign(c, w.id, 78, y + 58, 32);
      text(c, w.name, 128, y + 50, 25, '#5d687c', 600); text(c, 'now', W - 50, y + 50, 21, '#8892a4', 500, 'right');
      text(c, `You received ${money(s.amount)}`, 128, y + 92, 33, '#0f1c34', 700, 'left', 350); text(c, `From ${PEOPLE[s.from].name}, ${wallet(PEOPLE[s.from].wallet).name}`, 128, y + 134, 25, '#3e4a61', 500, 'left', 350);
    }
    return demo(c, '#9fb0cd');
  }
  c.fillStyle = '#f8f7f5'; c.fillRect(0, 0, W, H); status(c, '#0f1c34');
  if (s.kind === 'pick') {
    header(c, 'Send money'); text(c, 'Which wallet do they use?', 38, 222, 27, '#5d687c');
    WALLETS.forEach((w, i) => { const y = 258 + i * 112, on = s.chosen === w.id; box(c, 26, y, W - 52, 98, 20, on ? '#fdf0e7' : '#fff', on ? '#ec5b0b' : '#e3e1dc', on ? 5 : 2); drawSign(c, w.id, 80, y + 49, 32); text(c, w.name, 132, y + 46, 30, '#0f1c34', 600); text(c, w.operator, 132, y + 77, 21, '#5d687c'); if (on) { c.fillStyle = '#ec5b0b'; c.beginPath(); c.arc(W - 72, y + 49, 19, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(W - 81, y + 49); c.lineTo(W - 74, y + 57); c.lineTo(W - 62, y + 42); c.stroke(); } });
  }
  const t = TRANSFERS.main, to = PEOPLE[t.to];
  if (s.kind === 'form') {
    header(c, 'Send to eDahab'); drawSign(c, 'edahab', 80, 226, 32); text(c, to.name, 132, 236, 31, '#0f1c34', 600);
    const field = (y: number, label: string, value: string, on: boolean) => { text(c, label, 38, y - 14, 23, '#5d687c'); box(c, 26, y, W - 52, 104, 18, '#fff', on ? '#ec5b0b' : '#cbc9c3', on ? 4 : 2); text(c, value + (on ? '|' : ''), 52, y + 68, 44, '#0f1c34', 600); };
    field(320, 'Phone number', to.number.slice(0, s.digits), s.digits < to.number.length); field(508, 'Amount', s.amount ? `$${s.amount}` : '', s.digits >= to.number.length && s.amount < 20);
    [['Fee', money(t.fee)], ['Leaves your EVC Plus', s.amount >= 20 ? money(t.amount + t.fee) : '']].forEach(([a, b], i) => { text(c, a, 40, 692 + i * 56, 26, '#3e4a61'); text(c, b, W - 40, 692 + i * 56, 28, '#0f1c34', 700, 'right'); });
    box(c, 26, 906, W - 52, 112, 24, s.amount >= 20 ? (s.press ? '#1a2b4a' : '#0f1c34') : '#c9ccd3'); text(c, 'Continue', W / 2, 975, 36, '#fff', 600, 'center');
  }
  if (s.kind === 'finger') {
    header(c, 'Is it you?'); text(c, `Send ${money(t.amount)}`, W / 2, 292, 62, '#0f1c34', 700, 'center'); text(c, `to ${to.name}, eDahab`, W / 2, 342, 30, '#3e4a61', 500, 'center');
    const y = H * SPOT.finger[1]; c.fillStyle = s.done ? '#e6f4ec' : '#fff'; c.beginPath(); c.arc(W / 2, y, 158, 0, 7); c.fill(); c.lineWidth = 9; c.strokeStyle = '#e3e1dc'; c.stroke(); c.strokeStyle = s.done ? '#17794a' : '#ec5b0b'; c.beginPath(); c.arc(W / 2, y, 158, -1.57, -1.57 + 6.283 * s.scan); c.stroke();
    fingerprint(c, W / 2, y, 98, '#aeb6c4', s.done ? '#17794a' : '#ec5b0b', s.scan); text(c, s.done ? 'It is you' : 'Touch and hold', W / 2, 936, 36, s.done ? '#17794a' : '#0f1c34', 600, 'center');
  }
  if (s.kind === 'sending') {
    header(c, 'Sending'); text(c, money(t.amount), W / 2, 340, 88, '#0f1c34', 700, 'center'); text(c, `to ${to.name}, eDahab`, W / 2, 392, 30, '#3e4a61', 500, 'center');
    ['Message sent', 'Money collected', `${to.name} is paid`].forEach((l, i) => { const y = 540 + i * 110, on = s.step > i; c.fillStyle = on ? '#17794a' : '#e3e1dc'; c.beginPath(); c.arc(92, y, 26, 0, 7); c.fill(); if (on) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.moveTo(80, y); c.lineTo(89, y + 10); c.lineTo(105, y - 9); c.stroke(); } text(c, l, 140, y + 12, 32, on ? '#0f1c34' : '#8892a4', 600); });
  }
  demo(c, '#8a93a3');
}
