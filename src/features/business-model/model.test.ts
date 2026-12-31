import { expect, it } from 'vitest';
import { calculate, DEFAULTS, MODEL_DEFAULTS } from './model';

it('matches the example in the brief', () => {
  const r = calculate(DEFAULTS);
  expect(r.dailyGross).toBeCloseTo(2_000);
  expect(r.monthlyGross).toBeCloseTo(60_000);
  expect(r.revenuePerTx).toBeCloseTo(0.2);
});
it.each(Object.entries(MODEL_DEFAULTS))('%s: net is gross less every cost, and zero at break-even', (_, d) => {
  const i = { ...d, fxShare: 20 };
  const r = calculate(i);
  expect(r.net).toBeCloseTo(r.monthlyGross - Object.values(r.costs).reduce((a, b) => a + b, 0));
  expect(calculate({ ...i, tx: r.breakEven! }).net).toBeCloseTo(0);
});
it('has no break-even when each transfer loses money', () => {
  expect(calculate({ ...DEFAULTS, bankCharge: 0.5 }).breakEven).toBeNull();
  expect(calculate({ ...DEFAULTS, tx: 0 }).netPerTx).toBe(0);
});
it('flags unknown capital instead of counting it as settled', () => {
  expect(calculate(DEFAULTS).cashIncomplete).toBe(true);
  expect(calculate({ ...DEFAULTS, capital: 0 }).cashIncomplete).toBe(false);
  expect(calculate({ ...DEFAULTS, capital: 1_000 }).cash - calculate(DEFAULTS).cash).toBe(1_000);
});
it('needs more prepared money when traffic is one-sided or settlement is slow', () => {
  expect(calculate({ ...DEFAULTS, settleDays: 4 }).liquidityNeed).toBeCloseTo(calculate(DEFAULTS).liquidityNeed * 2);
  expect(calculate({ ...DEFAULTS, oneWay: 100, settleDays: 5 }).liquidityGap).toBeCloseTo(750_000);
});
