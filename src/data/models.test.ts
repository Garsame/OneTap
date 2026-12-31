import { expect, it } from 'vitest';
import { ASPECT_GROUPS, MODELS, PRIORITIES, rank, RATINGS } from './models';

it('no model wins under every priority, so none is declared best', () => {
  const winners = PRIORITIES.map((p) => rank(RATINGS, p.weights)[0].model.id);
  expect(new Set(winners).size).toBeGreaterThan(1);
});
it('changing a rating or a weight changes the ranking', () => {
  const p = PRIORITIES[0].weights;
  const before = rank(RATINGS, p);
  const loser = before.at(-1)!.model.id;
  const all = Object.fromEntries(Object.keys(p).map((k) => [k, ['control', 'scale', 'revenue'].includes(k) ? 5 : 1])) as (typeof RATINGS)['bank'];
  expect(rank({ ...RATINGS, [loser]: all }, p)[0]).toMatchObject({ model: { id: loser }, score: 100 });
});
it('each model answers all twelve points', () => {
  expect(ASPECT_GROUPS.flatMap((g) => g.aspects)).toHaveLength(12);
  for (const m of MODELS) for (const a of ASPECT_GROUPS.flatMap((g) => g.aspects)) expect(m.aspects[a].length).toBeGreaterThan(0);
});
