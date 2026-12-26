/* "Told apart", the cheap first form: can plain arithmetic guess a creature's Mind from the marks of its play in one fight (score.mjs, MARKS), its Mind not told? Nearest centroid: each mark is put on one scale (how far from the usual,
   in usual spreads), each Mind's middle is worked out from the fights with an even seed, and each creature of the fights with an odd seed goes to the Mind whose middle is nearest. A Mind with few creatures counts as much as one with many. */
import { MARKS } from "./score.mjs";
const MINDS = ["mindless", "animal", "simple", "cunning", "tactician"];
/** samples: score.samples ({ mind: [[seed, ...marks]] }). Out: { table: { its Mind: { guessed: how many } }, right: the share guessed right (the five Minds counted alike), chance, tells: the marks that lie farthest apart } or null when there is too little to go by. */
export function tellApart(samples) {
  const minds = MINDS.filter(m => (samples[m] ?? []).filter(v => v[0] % 2 === 0).length > 4 && samples[m].some(v => v[0] % 2)); if (minds.length < 2) return null; const n = MARKS.length, half = (m, odd) => samples[m].filter(v => (v[0] % 2 !== 0) === odd).map(v => v.slice(1));
  const mean = list => Array.from({ length: n }, (_, k) => list.reduce((s, v) => s + v[k], 0) / list.length), train = Object.fromEntries(minds.map(m => [m, half(m, false)])), mid = Object.fromEntries(minds.map(m => [m, mean(train[m])]));
  const spread = Array.from({ length: n }, (_, k) => Math.sqrt(minds.reduce((s, m) => s + train[m].reduce((t, v) => t + (v[k] - mid[m][k]) ** 2, 0) / train[m].length, 0) / minds.length) + 5);   /* the usual spread inside a Mind; 5 so a mark that hardly ever shows doesn't rule */
  const far = (v, m) => v.reduce((s, x, k) => s + ((x - mid[m][k]) / spread[k]) ** 2, 0), table = {}; let right = 0;
  for (const m of minds) { const list = half(m, true), r = table[m] = Object.fromEntries(minds.map(g => [g, 0])); for (const v of list) r[minds.reduce((b, g) => far(v, g) < far(v, b) ? g : b, minds[0])]++; right += r[m] / list.length / minds.length; }
  const tells = MARKS.map((name, k) => { const v = minds.map(m => mid[m][k]); return { name, apart: (Math.max(...v) - Math.min(...v)) / spread[k] }; }).sort((a, b) => b.apart - a.apart).slice(0, 5).map(t => t.name);
  return { table, right, chance: 1 / minds.length, tells };
}
