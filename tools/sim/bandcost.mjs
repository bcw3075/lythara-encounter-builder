/* WHAT BANDS COST, and what they change: node tools/sim/bandcost.mjs --fights 20000 [--seed 1] [--procs 4] [--blocks 4] [--no-mistakes]
   The same seeds with --bands off and on (--packet --settings all --natures --mistakes in both). THE LUCK beside each number: the most any two of --blocks ranges of seeds of that size, bands off, differ in it.
   Nothing is tuned to who wins. */
import { availableParallelism } from "node:os";
import { MINDS } from "./brain.table.mjs";
import { bandWords } from "./bandscore.mjs";
import { ALL_THREATS, settingsFrom } from "./lineup.mjs";
import { openPool } from "./procs.mjs";

const arg = (k, or) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? or : Number(process.argv[i + 1]); };
const n = arg("fights", 5000), seed = arg("seed", 1), procs = arg("procs", availableParallelism()), blocks = arg("blocks", 4), mistakes = !process.argv.includes("--no-mistakes"), pool = await openPool(procs), play = async (from, bands) => (await pool.play({ from, n, check: false, score: false, settings: settingsFrom("all"), packet: true, natures: true, mistakes, bands, orders: true })).total;
const off = await play(seed, false), on = await play(seed, true), offs = [off]; for (let k = 1; k < blocks; k++) offs.push(await play(seed + k * n, false)); pool.close();
console.log(`${n} fights, seeds ${seed} to ${seed + n - 1}, bands off and on; the luck from ${blocks} ranges with them off.\n`); for (const [k, r] of Object.entries(bandWords(on.bands))) console.log(`${k}\n${Object.entries(r).map(([q, v]) => `    ${q.padEnd(40)} ${v}`).join("\n")}`);
const line = (name, f) => { const v = offs.map(s => f(s.bands)), a = v[0], b = f(on.bands), l = Math.max(...v) - Math.min(...v); console.log(`  ${name.padEnd(46)} off ${a.toFixed(3).padStart(7)}  on ${b.toFixed(3).padStart(7)}  luck ${l.toFixed(3).padStart(6)}${Math.abs(b - a) > l ? "  *" : ""}`); };
console.log("\nWhat it changes (* more than luck)"); for (const d of ["loose", "trained", "drilled"]) { line(`${d}: Strikes on the band's focus, %`, s => { const r = s.disciplines[d]; return 100 * r.focus / Math.max(1, r.strikes); }); line(`${d}: melee Strikes with a flank, %`, s => { const r = s.disciplines[d]; return 100 * r.flanks / Math.max(1, r.melee); }); }
console.log("\nWhat it costs (* more than luck)"); for (const m of MINDS) { line(`${m}: damage a monster's turn`, s => s.minds[m].damage / s.minds[m].turns); line(`${m}: rounds a fight`, s => s.minds[m].rounds / s.minds[m].fights); } for (const t of ALL_THREATS) { line(`${t}: party beaten, %`, s => 100 * s.threats[t].beaten / s.threats[t].fights); line(`${t}: heroes dropped a fight`, s => s.threats[t].dropped / s.threats[t].fights); line(`${t}: no winner, %`, s => 100 * s.threats[t].neither / s.threats[t].fights); }
for (const [w, s] of [["off", off], ["on", on]]) console.log(`the referee stopped, ${w}: ${Object.values(s.breaks).reduce((a, b) => a + b.n, 0)}`);
