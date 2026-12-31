import { describe, expect, it } from 'vitest';
import { captionAt, LENGTH, PEOPLE, sceneAt, SCENES, STARTS, TRANSFERS, wallet, WALLETS } from './data';
import { LINES, speech } from './voice';

describe('film', () => {
  it('has all seven wallets, each with an operator and a source', () => {
    expect(WALLETS.map((w) => w.name)).toEqual(['EVC Plus', 'eDahab', 'ZAAD', 'SAHAL', 'Premier Wallet', 'Jeeb', 'eBesa']);
    for (const w of WALLETS) { expect(w.operator).not.toBe(''); expect(w.source.url).toMatch(/^https:/); }
    expect(new Set(WALLETS.map((w) => w.colour)).size).toBe(7);
  });
  it('tells the four requested transfers', () => {
    const pair = (id: keyof typeof TRANSFERS) => [PEOPLE[TRANSFERS[id].from].wallet, PEOPLE[TRANSFERS[id].to].wallet];
    expect([pair('main'), pair('zaad'), pair('sahal'), pair('premier')]).toEqual([['evc', 'edahab'], ['evc', 'zaad'], ['zaad', 'sahal'], ['edahab', 'premier']]);
    for (const t of Object.values(TRANSFERS)) expect(t.before.from).toBeGreaterThanOrEqual(t.amount + t.fee);
  });
  it('finds the right scene for every moment', () => {
    SCENES.forEach((s, i) => { expect(sceneAt(STARTS[i]).index).toBe(i); expect(sceneAt(STARTS[i] + s.seconds - 0.01).index).toBe(i); });
    expect(sceneAt(-5).index).toBe(0);
    expect(sceneAt(LENGTH + 5).index).toBe(SCENES.length - 1);
  });
  it('gives people time to read each caption', () => {
    for (const s of SCENES) s.captions.forEach((c, i) => {
      const shown = (s.captions[i + 1]?.at ?? s.seconds) - c.at;
      expect(c.text.split(' ').length / shown, c.text).toBeLessThan(4.6);
      expect(captionAt(s, c.at)).toBe(c.text);
    });
  });
  it('has a recorded voice for every caption, and each line ends before the next begins', () => {
    const all = SCENES.flatMap((s, i) => s.captions.map((c, n) => ({ ...c, from: STARTS[i] + c.at, to: STARTS[i] + (s.captions[n + 1]?.at ?? s.seconds) })));
    expect(LINES.map((l) => [l.text, l.by])).toEqual(all.map((c) => [c.text, c.by ?? 'narrator']));
    all.forEach((c, i) => { expect(LINES[i].at).toBeCloseTo(c.from + 0.1, 2); expect(LINES[i].at + LINES[i].seconds, c.text).toBeLessThanOrEqual(c.to + 0.01); });
    expect(all.filter((c) => c.by).length).toBeGreaterThanOrEqual(4);
  });
  it('moves a mouth only while that person speaks', () => {
    const l = LINES.find((x) => x.by === 'axmed')!;
    expect(speech('axmed', l.at + 1).talking).toBe(1);
    expect(speech('hodan', l.at + 1)).toEqual({ open: 0, round: 0, talking: 0 });
    expect(speech('axmed', l.at + l.seconds + 1).open).toBe(0);
  });
  it('says that every link outside the main story is proposed', () => {
    for (const s of SCENES.filter((x) => x.transfer && x.transfer !== 'main')) expect(s.captions.at(-1)!.text).toContain('proposed');
    expect(SCENES.at(-1)!.captions.at(-1)!.text).toContain('No wallet is connected to OneTap today');
    expect(wallet('zaad').found).toContain('unverified');
  });
});
