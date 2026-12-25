/* Playing a range of seeds and adding the results up. A range split over processes adds up to the same as one played whole: every number is a sum, and the
   seeds kept as examples are always the lowest. */
import { COUNT, WHO, newCounts, playFight } from "./engine.mjs";
import { think } from "./brains.mjs";
import { makeChecker } from "./plancheck.mjs";
import { lineup } from "./lineup.mjs";

/** The simulator's own version: raised by hand whenever a change can alter a fight or a count, and written into every summary. */
export const VERSION = "S2.1 (2026-12-25)";
const KEEP = 3, row = () => ({ fights: 0, heroes: 0, monsters: 0, neither: 0, rounds: 0, fell: 0, died: 0 });
const tell = (r, how) => { r.fights++; r[how.won]++; r.rounds += how.rounds; r.fell += how.fell; r.died += how.died; };
export const empty = () => ({ fights: 0, turns: 0, rounds: 0, won: { heroes: 0, monsters: 0, neither: 0 }, maps: {}, threats: {}, fell: 0, died: 0, xp: 0, breaks: {}, stalls: {}, counts: Array(WHO.length * COUNT.length).fill(0), plan: { plans: 0, checked: 0, accepted: 0, steps: {}, notBuilt: {}, refused: {}, spoiled: 0, spoiledTaken: {} }, fielded: {} });
const addBag = (a, b) => { for (const [k, v] of Object.entries(b)) { const r = a[k] ??= { n: 0, seeds: [], sample: v.sample }; if (r.seeds.length && v.seeds[0] < r.seeds[0]) r.sample = v.sample; r.n += v.n; r.seeds = [...new Set([...r.seeds, ...v.seeds])].sort((p, q) => p - q).slice(0, KEEP); } };
const addNums = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v; };
export function add(a, b) {
  for (const k of ["fights", "turns", "rounds", "fell", "died", "xp"]) a[k] += b[k]; addNums(a.won, b.won); addNums(a.fielded, b.fielded); addBag(a.breaks, b.breaks); addBag(a.stalls, b.stalls); b.counts.forEach((v, k) => { a.counts[k] += v; });
  for (const by of ["maps", "threats"]) for (const [k, v] of Object.entries(b[by])) addNums(a[by][k] ??= row(), v);
  for (const k of ["plans", "checked", "accepted", "spoiled"]) a.plan[k] += b.plan[k]; addNums(a.plan.steps, b.plan.steps); for (const k of ["notBuilt", "refused", "spoiledTaken"]) addBag(a.plan[k], b.plan[k]);
  return a;
}
/** Seeds from to from + n - 1. check: put every monster's plan through the module's check. */
export function playRange({ from, n, cards, pool, heroes, check = true, creatureCover = false }) {
  const s = empty(), counts = newCounts(), checker = check ? makeChecker() : null, met = new Int32Array(cards.length);
  for (let seed = from; seed < from + n; seed++) {
    const set = lineup(seed, cards, pool, heroes); checker?.reset(); const r = playFight(set, { think, check: checker?.check ?? null, counts, creatureCover });
    s.fights++; s.turns += r.turns; s.rounds += r.rounds; s.won[r.won]++; s.xp += set.xp; s.fell += r.fell; s.died += r.died; tell(s.maps[set.map.kind] ??= row(), r); tell(s.threats[set.threat] ??= row(), r);
    if (r.won === "neither" && !r.broke) { const b = s.stalls[set.map.kind] ??= { n: 0, seeds: [], sample: "" }; b.n++; if (b.seeds.length < KEEP) b.seeds.push(seed); }
    if (r.broke) { const b = s.breaks[r.broke] ??= { n: 0, seeds: [], sample: "" }; b.n++; if (b.seeds.length < KEEP) b.seeds.push(seed); }
    for (const k of set.index) if (k >= 0) met[k]++;
  }
  s.counts = Array.from(counts); if (checker) s.plan = checker.out; met.forEach((v, k) => { if (v) s.fielded[k] = v; }); return s;
}
