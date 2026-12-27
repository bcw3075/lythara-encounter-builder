/* Two tables on the same seeds: node tools/sim/duel.mjs --a default --b worse.json --fights 5000 [--seed 1] [--procs 4] [--blocks 6] [--level 1|3|5] [--shuffled] [--all] [--packet [--natures | --natures-b] [--mistakes-b]] [--settings all|...]
   or two parties: node tools/sim/duel.mjs --heroes-a ordinary --heroes-b sharp --party-plan --packet --settings all --fights 40000 [--hero-table-a FILE] [--hero-table-b FILE] (the monsters play by table A in both)
   --natures: the creatures with a written nature play by it in A and in B; --natures-b: only in B, so that B against A is what the natures do. --mistakes-b (with --natures): B makes its named mistakes too, so that B against A is what they do to the play score.
   A table is "default" or a file (brain.table.mjs says what it holds). Prints every number of the play score, and beside them who won, for A and for B, with the difference and THE NOISE FLOOR.
   The floor: table A plays --blocks ranges of seeds of that size, the first of them the duel's own; the most any two of these differ in a number is what luck alone does to it (and never less than what three single events would).
   A difference no bigger than the floor is "not shown". The two sides play the same seeds, which takes some luck out, so the floor errs toward "not shown". By default only what is shown, and who won, is listed; --all lists everything.
   With --fall-back (it needs --party-plan): node tools/sim/duel.mjs --fall-back --party-plan --packet --settings all --fights 40000 [--sharp] [--hero-table-a FILE]: every fight in which the heroes fell back is played again on the same dice with that forbidden (twinRow in sum.mjs), and what became of them is put side by side.
   With --heroes-a or --heroes-b it is the heroes who differ: by threat level and by party level, what became of the party and what it spent, then its wastes and named faults. Everything is listed. */
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { readTable } from "./brain.table.mjs";
import { SKILLS, readHeroTable } from "./hero.table.mjs";
import { ALL_THREATS, LEVELS, levelFrom, settingsFrom } from "./lineup.mjs";
import { openPool } from "./procs.mjs";
import { scoreNumbers } from "./score.mjs";

const FEW = 30;   /* a number counted over fewer turns or chances than this in A or B says nothing */
const numbersOf = s => ({ ...scoreNumbers(s.score), "heroes win": { n: s.won.heroes, of: s.fights, by: 100, v: 100 * s.won.heroes / s.fights }, "heroes dropped, by 100 fights": { n: s.fell, of: s.fights, by: 100, v: 100 * s.fell / s.fights } });
/** What a duel of two parties looks at, of one sum with score2 and the faults: for each threat level and each party level what became of the party and what it spent; over all its wastes and named faults. */
export function heroNumbers(s) {
  const o = {}, put = (k, n, of, by) => { if (of) o[k] = { n, of, by, v: by * n / of }; }, part = (name, test) => { const r = {}; for (const [k, c] of Object.entries(s.score2.cells)) if (test(k)) for (const [q, v] of Object.entries(c)) r[q] = (r[q] ?? 0) + v; if (!r.fights) return; const f = r.fights;
    put(`${name}: fights`, f, f, f); put(`${name}: heroes dropped, by 100 fights`, r.drops, f, 100); put(`${name}: a hero dropped, %`, r.dropped, f, 100); put(`${name}: a hero dead, %`, r.dead, f, 100); put(`${name}: party beaten, %`, r.beaten, f, 100); put(`${name}: fell back, %`, r.fellBack, f, 100); put(`${name}: left behind, for each time they fell back`, r.leftBehind, r.fellBack, 1); put(`${name}: resources spent, by 100 fights`, r.slot + r.font + r.focus + r.bonded, f, 100); put(`${name}: ... slots and the bonded item`, r.slot + r.bonded, f, 100); put(`${name}: ... font`, r.font, f, 100); put(`${name}: HP missing at the end, %`, r.missing, r.hpHad, 100); };
  part("all", () => true); for (const t of ALL_THREATS) part(t, k => k.endsWith(` ${t}`)); for (const l of LEVELS) part(`level ${l}`, k => k.startsWith(`${l} `));
  for (const [h, r] of Object.entries(s.score.heroes)) { for (const k of ["unused", "thirdStrike", "aimless", "helpWasted", "limitedOnDoomed", "hurtAndSwinging"]) if (r.waste[k]) put(`${h}: waste ${k}, by 100 turns`, r.waste[k], r.turns, 100); for (const [k, n] of Object.entries(r.faults ?? {})) put(`${h}: fault ${k}, by 1,000 turns`, n, r.turns, 1000); put(`${h}: actions left, by 100 turns`, r.left, r.turns, 100); }
  put("rounds, by 100 fights", s.rounds, s.fights, 100); return o;
}
/** a, b: the two sums; blocks: A's sums over other ranges. Out: [{ name, a, b, diff, floor, shown, few }]. */
export function compareSums(a, b, blocks, numbers = numbersOf) {
  const x = numbers(a), y = numbers(b), more = blocks.map(numbers);
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].map(name => { const p = x[name], q = y[name]; if (!p || !q || p.of < FEW || q.of < FEW) return { name, a: p?.v ?? null, b: q?.v ?? null, few: true, shown: false };
    const all = [p, ...more.map(m => m[name]).filter(m => m && m.of >= FEW)].map(m => m.v), floor = Math.max(Math.max(...all) - Math.min(...all), 3 * p.by / Math.min(p.of, q.of)), diff = q.v - p.v; return { name, a: p.v, b: q.v, diff, floor, shown: Math.abs(diff) > floor, few: false }; });
}
/** The same-seed comparison in words, by threat level and over all: one line each. The change in heroes alive comes with its 95% interval, from how much it differed from fight to fight. */
export function twinWords(t, fights) {
  const all = {}; for (const r of Object.values(t ?? {})) for (const [k, v] of Object.entries(r)) all[k] = (all[k] ?? 0) + v; if (!all.fights) return ["They never fell back."];
  const line = (name, r) => { const n = r.fights, m = (r.alive - r.wouldLive) / n, w = 1.96 * Math.sqrt(Math.max(0, r.sq / n - m * m) / n), pc = v => `${(100 * v / n).toFixed(0)}%`; return `${name.padEnd(9)} fell back in ${n} fights (of ${r.heroes} heroes); won all the same ${pc(r.wonAnyway)}. Without it: won ${pc(r.wouldWin)}, lost ${pc(r.wouldLose)}${r.wouldNeither ? `, no winner ${pc(r.wouldNeither)}` : ""}. Alive ${(r.alive / n).toFixed(2)} a fight against ${(r.wouldLive / n).toFixed(2)}: ${m > 0 ? "+" : ""}${m.toFixed(2)} (${(m - w).toFixed(2)} to ${(m + w).toFixed(2)}); more alive in ${pc(r.better)}, as many in ${pc(r.same)}, fewer in ${pc(r.worse)}`; };
  return [...ALL_THREATS.filter(k => t[k]).map(k => line(k, t[k])), line("all", all), `${(100 * all.fights / fights).toFixed(2)}% of ${fights} fights.`];
}
const main = process.argv[1] === fileURLToPath(import.meta.url);
if (main) {
  const text = (name, or) => { const k = process.argv.indexOf(`--${name}`); return k < 0 ? or : process.argv[k + 1]; }, whole = (name, or, least) => { const v = Number(text(name, or)); if (!Number.isSafeInteger(v) || v < least) throw new Error(`--${name} takes a whole number, ${least} or more.`); return v; }, has = name => process.argv.includes(`--${name}`);
  try {
    const n = whole("fights", 5000, 1), seed = whole("seed", 1, 0), procs = Math.min(n, whole("procs", availableParallelism(), 1)), blocks = whole("blocks", 6, 2), level = levelFrom(has("level") ? Number(text("level")) : null), read = f => !f || f === "default" ? null : readTable(f), a = read(text("a")), b = read(text("b")), heroes = has("heroes-a") || has("heroes-b"), skill = q => { const v = text(`heroes-${q}`, "ordinary"); if (!SKILLS.includes(v)) throw new Error(`--heroes-${q} takes ${SKILLS.join(" or ")}.`); return { sharp: v === "sharp", heroTable: has(`hero-table-${q}`) ? readHeroTable(text(`hero-table-${q}`)) : null }; }, settings = has("settings") ? settingsFrom(text("settings") ?? "") : null;
    if (heroes && has("b")) throw new Error("One thing at a time: two tables of the monsters (--b), or two parties (--heroes-b)."); if ((has("hero-table-a") || has("hero-table-b")) && !has("party-plan")) throw new Error("A heroes' table is for --party-plan: without it nobody reads it.");
    if (has("fall-back")) { if (!has("party-plan")) throw new Error("--fall-back is for --party-plan: without it nobody falls back."); const pool = await openPool(procs), s = (await pool.play({ from: seed, n, table: a, level, check: false, score: false, twins: true, settings, packet: has("packet"), partyPlan: true, sharp: has("sharp"), heroTable: has("hero-table-a") ? readHeroTable(text("hero-table-a")) : null })).total; pool.close(); console.log(`${has("sharp") ? "Sharp" : "Ordinary"} heroes, ${n} fights on seeds ${seed} to ${seed + n - 1}: each fight in which they fell back, and the same fight had they not.`); for (const l of twinWords(s.twins, n)) console.log(l); process.exit(0); }
    if ((has("natures") || has("natures-b")) && !has("packet")) throw new Error("--natures is for --packet.");
    const same = { settings, packet: has("packet"), partyPlan: has("party-plan") }, one = { ...(heroes ? skill("a") : {}), natures: has("natures") }, two = { ...(heroes ? skill("b") : {}), natures: has("natures") || has("natures-b"), mistakes: has("mistakes-b") }; if (has("mistakes-b") && !has("natures")) throw new Error("--mistakes-b is for --natures.");
    const pool = await openPool(procs), play = async (table, from, who) => (await pool.play({ from, n, table, level, check: false, score: true, shuffled: has("shuffled"), ...same, ...who, ...(heroes ? { score2: true, faults: true } : {}) })).total, A = await play(a, seed, one), B = await play(heroes ? a : b, seed, two), rest = []; for (let k = 1; k < blocks; k++) rest.push(await play(a, seed + k * n, one)); pool.close();
    const list = compareSums(A, B, rest, heroes ? heroNumbers : numbersOf), f = v => v === null ? "none" : v.toFixed(2), show = list.filter(r => heroes || has("all") || r.shown || r.name.startsWith("heroes"));
    console.log(`${heroes ? `A: ${text("heroes-a", "ordinary")} heroes${one.heroTable ? `, table ${one.heroTable.name ?? "of their own"}` : ""}. B: ${text("heroes-b", "ordinary")} heroes${two.heroTable ? `, table ${two.heroTable.name ?? "of their own"}` : ""}${has("party-plan") ? "; both with the party plan" : ""}.` : `A: ${a?.name ?? "default"}. B: ${b?.name ?? "default"}.`} ${n} fights each on seeds ${seed} to ${seed + n - 1}; the floor from ${blocks} ranges of A. Never: for 1,000 turns; own: % of the chances; waste: for 100 turns.`);
    for (const r of show) console.log(`${r.name.padEnd(42)} A ${f(r.a).padStart(8)}  B ${f(r.b).padStart(8)}  ${r.few ? "too few to say" : `difference ${(r.diff > 0 ? "+" : "") + f(r.diff)}, floor ${f(r.floor)}: ${r.shown ? "SHOWN" : "not shown"}`}`);
    console.log(`${list.filter(r => r.shown).length} of ${list.filter(r => !r.few).length} numbers differ by more than luck; ${list.filter(r => r.few).length} had too few turns to say.`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
