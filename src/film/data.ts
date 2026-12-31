/** Everything the film says and shows. Change names, numbers, order or timing here. */
export type WalletId = 'evc' | 'edahab' | 'zaad' | 'sahal' | 'premier' | 'jeeb' | 'ebesa';
export type PersonId = 'axmed' | 'hodan' | 'cabdi' | 'sahra' | 'yuusuf';

export interface Wallet {
  id: WalletId; name: string;
  /** Who runs it, as far as public pages show. */
  operator: string;
  colour: string; deep: string;
  /** The idea behind its building in the film. */
  landmark: string;
  /** What was found, and where. */
  found: string; source: { label: string; url: string };
}

export const WALLETS: Wallet[] = [
  { id: 'evc', name: 'EVC Plus', operator: 'Hormuud', colour: '#2f9e5b', deep: '#17613a', landmark: 'A telephone mast, because it runs on a phone network', found: 'Mobile money service of Hormuud Telecom.', source: { label: 'Hormuud', url: 'https://hormuud.com/EvcPlus' } },
  { id: 'edahab', name: 'eDahab', operator: 'Somtel', colour: '#d29a1e', deep: '#7d5808', landmark: 'Gold bars, because dahab means gold', found: 'Offered by Somtel, which works with Dahabshiil International Bank.', source: { label: 'Somtel', url: 'https://somtelnetwork.net/edahab.php' } },
  { id: 'zaad', name: 'ZAAD', operator: 'Telesom', colour: '#2b7fd1', deep: '#154a80', landmark: 'The twin hills of Hargeisa, where Telesom is based', found: 'Mobile money service of Telesom, licensed in Somaliland and not by the Central Bank of Somalia. Its partner bank is unverified.', source: { label: 'Telesom', url: 'https://telesom.com/personal/zaad' } },
  { id: 'sahal', name: 'SAHAL', operator: 'Golis', colour: '#5a56c4', deep: '#322f80', landmark: 'A mountain and a lighthouse, for the Golis mountains and the coast', found: 'Mobile money service of Golis Telecom, based in Puntland.', source: { label: 'Wikipedia, Golis Telecom', url: 'https://en.wikipedia.org/wiki/Golis_Telecom_Somalia' } },
  { id: 'premier', name: 'Premier Wallet', operator: 'Premier Bank', colour: '#a3304a', deep: '#5f1527', landmark: 'A bank with columns, because a bank runs it', found: 'A digital wallet published by Premier Bank.', source: { label: 'App Store, Premier Wallet', url: 'https://apps.apple.com/us/app/premier-wallet/id1527270402' } },
  { id: 'jeeb', name: 'Jeeb', operator: 'Somnet', colour: '#4a6f9c', deep: '#27405f', landmark: 'A pocket, because jeeb means pocket', found: 'Listed as the wallet of Somnet Telecom. A public post from 2019 says it could exchange money with some other wallets. This is not confirmed.', source: { label: 'Somali Financial Frontier', url: 'https://somalifinancialfrontier.substack.com/p/somalias-banking-and-mobile-money' } },
  { id: 'ebesa', name: 'eBesa', operator: 'eBesa Limited', colour: '#b8478a', deep: '#6d2450', landmark: 'A tower of coins, because a beesa is a small coin', found: 'Published by eBesa Limited, which says it is regulated by the Central Bank of Somalia. Research 110 links it to IBS Bank. Another source names Somlink.', source: { label: 'App Store, eBesa', url: 'https://apps.apple.com/us/app/ebesa/id1612442108' } },
];
export const wallet = (id: WalletId) => WALLETS.find((w) => w.id === id)!;

export const PEOPLE: Record<PersonId, { name: string; wallet: WalletId; number: string }> = {
  axmed: { name: 'Axmed', wallet: 'evc', number: '061 000 0000' },
  hodan: { name: 'Hodan', wallet: 'edahab', number: '062 000 0000' },
  cabdi: { name: 'Cabdi', wallet: 'zaad', number: '063 000 0000' },
  sahra: { name: 'Sahra', wallet: 'sahal', number: '090 000 0000' },
  yuusuf: { name: 'Yuusuf', wallet: 'premier', number: 'Account 0000' },
};

export interface Transfer { from: PersonId; to: PersonId; amount: number; fee: number; before: { from: number; to: number } }
/** Cents. Invented for the film. */
export const TRANSFERS = {
  main: { from: 'axmed', to: 'hodan', amount: 20_00, fee: 20, before: { from: 50_00, to: 5_00 } },
  zaad: { from: 'axmed', to: 'cabdi', amount: 10_00, fee: 20, before: { from: 29_80, to: 12_00 } },
  sahal: { from: 'cabdi', to: 'sahra', amount: 15_00, fee: 20, before: { from: 22_00, to: 3_50 } },
  premier: { from: 'hodan', to: 'yuusuf', amount: 8_00, fee: 20, before: { from: 25_00, to: 40_00 } },
} satisfies Record<string, Transfer>;
export type TransferId = keyof typeof TRANSFERS;

export const money = (c: number) => `$${(c / 100).toFixed(2)}`;
const short = (c: number) => (c % 100 ? money(c) : `$${c / 100}`);

export type SceneId = 'walk' | 'app' | 'finger' | 'ussd' | 'money' | 'receive' | 'seven' | 'to-zaad' | 'to-sahal' | 'to-premier' | 'together';
/** One line of the film. The voice says `say`, or the text itself. With `by`, that person says it, not the narrator. */
export interface Caption { at: number; text: string; say?: string; by?: PersonId }
export interface Scene { id: SceneId; title: string; seconds: number; captions: Caption[]; transfer?: TransferId }

const link = (id: TransferId) => { const t = TRANSFERS[id]; return `${wallet(PEOPLE[t.from].wallet).name} to ${wallet(PEOPLE[t.to].wallet).name}`; };
const transferScene = (id: TransferId, sceneId: SceneId, first: string): Scene => {
  const t: Transfer = TRANSFERS[id], a = PEOPLE[t.from], b = PEOPLE[t.to], A = wallet(a.wallet).name, B = wallet(b.wallet).name;
  return {
    id: sceneId, title: link(id), seconds: 15, transfer: id,
    captions: [
      { at: 0, by: t.from, text: first },
      { at: 3.6, text: `OneTap asks ${A} to collect ${money(t.amount + t.fee)}, and ${B} to pay.` },
      { at: 8.2, text: `${B} pays ${b.name} from money already waiting there.` },
      { at: 11.2, text: `${b.name} has ${short(t.amount)}. This link is proposed, not live.` },
    ],
  };
};

export const SCENES: Scene[] = [
  { id: 'walk', title: 'Axmed wants to send money', seconds: 9, captions: [
    { at: 0, text: 'This is Axmed. He keeps his money in EVC Plus.' },
    { at: 4.2, by: 'axmed', text: 'I want to send Hodan $20. But she uses a different company, eDahab.' },
  ] },
  { id: 'app', title: 'He opens the app', seconds: 12, captions: [
    { at: 0, text: 'So he opens one app: OneTap.' },
    { at: 4.2, text: 'It shows every wallet. Hodan uses eDahab, so he taps eDahab.' },
    { at: 8.4, text: 'He enters her number and the amount.' },
  ] },
  { id: 'finger', title: 'He confirms with his fingerprint', seconds: 10.5, captions: [
    { at: 0, text: 'The app asks: is it really you?' },
    { at: 3, text: 'Axmed touches the screen. His phone checks his fingerprint.' },
    { at: 7.2, text: 'It matches, so the app can send his request.' },
  ] },
  { id: 'ussd', title: 'The message travels', seconds: 14, captions: [
    { at: 0, text: 'The phone sends a short USSD message. It is like a letter. It is not the money.' },
    { at: 5.4, text: 'The message reaches OneTap in the middle.' },
    { at: 7.9, text: 'OneTap asks EVC Plus to collect $20.20, and asks eDahab to pay Hodan.' },
  ] },
  { id: 'money', title: 'The money moves', seconds: 15, transfer: 'main', captions: [
    { at: 0, text: 'Now the money moves.' },
    { at: 2.6, text: '$20.20 leaves Axmed’s wallet. It stays on the EVC Plus side.' },
    { at: 7.6, text: 'eDahab pays Hodan $20 from money already there. So it is fast.' },
    { at: 12, text: 'OneTap carries messages. It never holds the money.' },
  ] },
  { id: 'receive', title: 'Hodan receives it', seconds: 13, captions: [
    { at: 0, text: 'In another city, Hodan’s phone rings.' },
    { at: 4, text: 'She opens her own eDahab app.' },
    { at: 7.2, text: 'The $20 is there. It came from Axmed.' },
    { at: 10.5, by: 'hodan', text: 'It arrived! Thank you, Axmed.' },
  ] },
  { id: 'seven', title: 'Seven wallets, one app', seconds: 26.5, captions: [
    { at: 0, text: 'This could join seven Somali wallets.' },
    ...WALLETS.map((w, i) => ({ at: 2.5 + i * 2.8, text: `${w.name}, by ${w.operator}.` })),
    { at: 22.4, text: 'The dashed lines are proposed. Each company must still agree.' },
  ] },
  transferScene('zaad', 'to-zaad', 'I am sending $10 to Cabdi. He uses ZAAD.'),
  transferScene('sahal', 'to-sahal', 'I am sending $15 to Sahra. She uses SAHAL.'),
  transferScene('premier', 'to-premier', 'I am paying $8 to Yuusuf. He uses Premier Wallet.'),
  { id: 'together', title: 'One app for everyone', seconds: 13, captions: [
    { at: 0, text: 'Different companies. Different cities. One app.' },
    { at: 4.6, text: 'People send money. The wallets keep the money. OneTap connects them.' },
    { at: 8.6, text: 'This film is a simulation. No wallet is connected to OneTap today.' },
  ] },
];

export const STARTS = SCENES.reduce<number[]>((a, _, i) => [...a, i ? a[i - 1] + SCENES[i - 1].seconds : 0], []);
export const LENGTH = SCENES.reduce((a, s) => a + s.seconds, 0);
export function sceneAt(t: number) {
  const time = Math.max(0, Math.min(LENGTH - 0.001, t));
  let i = SCENES.length - 1;
  while (i > 0 && STARTS[i] > time) i--;
  return { index: i, scene: SCENES[i], local: time - STARTS[i] };
}
/** The caption as shown. When a person speaks, their name goes in front. */
export const shownAt = (s: Scene, local: number) => { const c = s.captions.filter((x) => x.at <= local).at(-1)!; return c.by ? `${PEOPLE[c.by].name}: “${c.text}”` : c.text; };
export const captionAt = (s: Scene, local: number) => s.captions.filter((c) => c.at <= local).at(-1)!.text;
