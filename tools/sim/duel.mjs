/* Two tables on the same seeds: node tools/sim/duel.mjs --a default --b worse.json --fights 5000 [--seed 1] [--procs 4] [--blocks 6] [--level 1|3|5] [--shuffled] [--all]
   A table is "default" or a file (brain.table.mjs says what it holds). Prints every number of the play score, and beside them who won, for A and for B, with the difference and THE NOISE FLOOR.
   The floor: table A plays --blocks ranges of seeds of that size, the first of them the duel's own; the most any two of these differ in a number is what luck alone does to it (and never less than what three single events would).
   A difference no bigger than the floor is "not shown". The two sides play the same seeds, which takes some luck out, so the floor errs toward "not shown". By default only what is shown, and who won, is listed; --all lists everything. */
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { readTable } from "./brain.table.mjs";
import { levelFrom } from "./lineup.mjs";
import { openPool } from "./procs.mjs";
import { scoreNumbers } from "./score.mjs";

const FEW = 30;   /* a number counted over fewer turns or chances than this in A or B says nothing */
const numbersOf = s => ({ ...scoreNumbers(s.score), "heroes win": { n: s.won.heroes, of: s.fights, by: 100, v: 100 * s.won.heroes / s.fights }, "heroes dropped, by 100 fights": { n: s.fell, of: s.fights, by: 100, v: 100 * s.fell / s.fights } });
/** a, b: the two sums; blocks: A's sums over other ranges. Out: [{ name, a, b, diff, floor, shown, few }]. */
export function compareSums(a, b, blocks) {
  const x = numbersOf(a), y = numbersOf(b), more = blocks.map(numbersOf);
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].map(name => { const p = x[name], q = y[name]; if (!p || !q || p.of < FEW || q.of < FEW) return { name, a: p?.v ?? null, b: q?.v ?? null, few: true, shown: false };
    const all = [p, ...more.map(m => m[name]).filter(m => m && m.of >= FEW)].map(m => m.v), floor = Math.max(Math.max(...all) - Math.min(...all), 3 * p.by / Math.min(p.of, q.of)), diff = q.v - p.v; return { name, a: p.v, b: q.v, diff, floor, shown: Math.abs(diff) > floor, few: false }; });
}
const main = process.argv[1] === fileURLToPath(import.meta.url);
if (main) {
  const text = (name, or) => { const k = process.argv.indexOf(`--${name}`); return k < 0 ? or : process.argv[k + 1]; }, whole = (name, or, least) => { const v = Number(text(name, or)); if (!Number.isSafeInteger(v) || v < least) throw new Error(`--${name} takes a whole number, ${least} or more.`); return v; }, has = name => process.argv.includes(`--${name}`);
  try {
    const n = whole("fights", 5000, 1), seed = whole("seed", 1, 0), procs = Math.min(n, whole("procs", availableParallelism(), 1)), blocks = whole("blocks", 6, 2), level = levelFrom(has("level") ? Number(text("level")) : null), read = f => !f || f === "default" ? null : readTable(f), a = read(text("a")), b = read(text("b"));
    const pool = await openPool(procs), play = async (table, from) => (await pool.play({ from, n, table, level, check: false, score: true, shuffled: has("shuffled") })).total, A = await play(a, seed), B = await play(b, seed), rest = []; for (let k = 1; k < blocks; k++) rest.push(await play(a, seed + k * n)); pool.close();
    const list = compareSums(A, B, rest), f = v => v === null ? "none" : v.toFixed(2), show = list.filter(r => has("all") || r.shown || r.name.startsWith("heroes"));
    console.log(`A: ${a?.name ?? "default"}. B: ${b?.name ?? "default"}. ${n} fights each on seeds ${seed} to ${seed + n - 1}; the floor from ${blocks} ranges of A. Never: for 1,000 turns; own: % of the chances; waste: for 100 turns.`);
    for (const r of show) console.log(`${r.name.padEnd(42)} A ${f(r.a).padStart(8)}  B ${f(r.b).padStart(8)}  ${r.few ? "too few to say" : `difference ${(r.diff > 0 ? "+" : "") + f(r.diff)}, floor ${f(r.floor)}: ${r.shown ? "SHOWN" : "not shown"}`}`);
    console.log(`${list.filter(r => r.shown).length} of ${list.filter(r => !r.few).length} numbers differ by more than luck; ${list.filter(r => r.few).length} had too few turns to say.`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
