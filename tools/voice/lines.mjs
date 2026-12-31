// Prints every spoken line of the film, with its place on the film's clock, for narrate.py.
import { SCENES, STARTS } from '../../src/film/data.ts';
console.log(JSON.stringify(SCENES.flatMap((s, i) => s.captions.map((c, n) => ({ from: STARTS[i] + c.at, to: STARTS[i] + (s.captions[n + 1]?.at ?? s.seconds), text: c.text, say: c.say ?? c.text, by: c.by ?? 'narrator' })))));
