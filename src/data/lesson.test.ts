import { describe, expect, it } from 'vitest';
import { CONNECTIONS } from './connections';
import { lessonFrames, lessonSteps } from './lesson';

describe.each(['EVC_TO_ZAAD', 'ZAAD_TO_EVC'] as const)('step-by-step lesson %s', (d) => {
  const steps = lessonSteps(d);
  const frames = lessonFrames(d);
  it('shows on the model exactly what each step says is moving', () => {
    const known = new Set(CONNECTIONS.map((c) => c.id));
    steps.forEach((s, i) => {
      const e = frames[i].event;
      expect([s.title, e.info.length > 0, e.funds.length > 0]).toEqual([s.title, ['message', 'both'].includes(s.moving), ['money', 'both'].includes(s.moving)]);
      for (const h of [...e.info, ...e.funds]) expect(known.has(h.id)).toBe(true);
    });
  });
  it('pays the friend from the drawer on their own side', () => {
    const dst = d === 'EVC_TO_ZAAD' ? 'zaad' : 'evc';
    const at = (t: string) => frames[steps.findIndex((s) => s.title.startsWith(t))].world.pools[dst];
    expect(at('OneTap checks') - at('The other side')).toBe(20_00);
  });
});
