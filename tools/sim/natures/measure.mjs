/* What the natures change, counted: node tools/sim/natures/measure.mjs --fights 40000 [--seed 1] [--procs 4] [--blocks 6] [--table FILE] [--files]
   --files: another question. Natures, mistakes and bands are on in both; "off" is each of the ten by its hand-made form, "on" by its file under natures/all (--natures-all): what the ladders and vocabularies of the files lose or gain. The luck is then that of the hand-made form.
   The same seeds with --natures off and on (--packet --settings all in both), and THE LUCK beside each number: the most any two of --blocks ranges of seeds of that size, natures off, differ in it (as duel.mjs has it); for what only exists with natures on, the ranges are played with them on.
   --own: a third one. Every creature with a file under --natures-all [FOLDER] against its own nature (own.mjs): what each that was met --least 30 times did, and the worst contradictions; and which picks of the schema were played at all (played.mjs), --write FILE writes that table. [--party-plan]
   For each of the ten, out of the events alone (events.mjs): intent changes a fight and why; how often one fled and got away, yielded, died; how many of its attacks went at one who lay there; how often its first attack went to the nearest; how many turns running it stayed on one target. And how often the party was beaten, by budget: a warning light, nothing is tuned to it. It judges nothing. */
import { availableParallelism } from "node:os";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { playFight } from "../engine.mjs";
import { think, useTable } from "../brains.mjs";
import { readTable, tableFrom } from "../brain.table.mjs";
import { natured } from "../intent.mjs";
import { CAUSE_WORDS, E, INTENT_WORDS } from "../events.mjs";
import { knowing } from "../packet.mjs";
import { heroCards, loadCards } from "../cards.mjs";
import { ALL_THREATS, settingsFrom, setUp, tables } from "../lineup.mjs";
import { gapFt } from "../rules.mjs";
import { W } from "../maps.mjs";
import { STRUCT } from "./first-ten.struct.mjs";
import { folderFrom, loadAll } from "./all.mjs";
import { picks } from "./schema.mjs";
import { count } from "./marks.mjs";
import { against, lineOf, makeOwn } from "./own.mjs";
import { tableOf } from "./played.mjs";
import { talk, useParty } from "../plan.mjs";
import { heroTable } from "../hero.table.mjs";
import fs from "node:fs";

const row = () => ({ n: 0, changes: 0, attacks: 0, fallen: 0, first: 0, firstNearest: 0, runs: 0, runTurns: 0, bolted: 0, away: 0, yielded: 0, died: 0, shots: 0, errs: 0, orders: 0, heeded: 0, why: {}, to: {} }), NAMES = Object.keys(STRUCT);
export function measure({ from, n, natures, table = null, all_ = false /* mistakes and bands too */, files = false }, cards, by) {
  const written = files ? loadAll() : null;
  const out = { fights: 0, rows: Object.fromEntries(NAMES.map(k => [k, row()])), beaten: {} }, k = knowing(think, { natures, mistakes: all_, bands: all_ }), all = settingsFrom("all"); useTable(table ? tableFrom(table) : null);
  for (let seed = from; seed < from + n; seed++) { const set0 = setUp(seed, cards, by, null, all), set = natures ? natured(set0, written) : set0, pos = set.at.map(p => [...p]), down = set.cards.map(() => false), gone = set.cards.map(() => false), M = set.cards.map(c => c.role || !STRUCT[c.name] ? null : { r: out.rows[c.name], first: true, last: -1, run: 0, now: -1, fled: false }), gap = (a, b) => gapFt(...pos[a], set.cards[a].side, ...pos[b], set.cards[b].side);
    for (const m of M) if (m) m.r.n++; const close = m => { if (m.run) { m.r.runs++; m.r.runTurns += m.run; } m.run = 0; };
    const on = { [E.MOVE]: (i, q) => { pos[i] = [q % W, Math.floor(q / W)]; }, [E.TURN]: i => { if (M[i]) M[i].now = -1; }, [E.FALL]: i => { down[i] = true; }, [E.RISE]: i => { down[i] = false; }, [E.DIE]: i => { gone[i] = true; if (M[i]) M[i].r.died++; }, [E.AWAY]: i => { gone[i] = true; if (M[i]) M[i].r.away++; }, [E.MISTAKE]: (i, which, how) => { if (M[i] && (how === 1 || how === 2)) M[i].r.errs++; }, [E.HEED]: (i, how) => { if (M[i]) { M[i].r.orders++; if (how === 1 || how === 2) M[i].r.heeded++; } }, [E.YIELD]: i => { if (M[i]) M[i].r.yielded++; },
      [E.INTENT]: (i, what, why) => { const m = M[i]; if (!m || !why) return; m.r.changes++; m.r.why[CAUSE_WORDS[why]] = (m.r.why[CAUSE_WORDS[why]] ?? 0) + 1; m.r.to[INTENT_WORDS[what]] = (m.r.to[INTENT_WORDS[what]] ?? 0) + 1; if (INTENT_WORDS[what] === "flee" && !m.fled) { m.fled = true; m.r.bolted++; } },
      [E.AIM]: (i, t) => { const m = M[i]; if (!m || !set.cards[t].role) return; m.r.attacks++; if (gap(i, t) > Math.max(5, set.cards[i].reach)) m.r.shots++; if (down[t]) m.r.fallen++; if (m.first) { m.first = false; m.r.first++; let d = 1e9; for (let j = 0; j < set.cards.length; j++) if (set.cards[j].role && !gone[j] && !down[j]) d = Math.min(d, gap(i, j)); if (gap(i, t) <= d) m.r.firstNearest++; } if (m.now < 0) { m.now = t; if (t === m.last) m.run++; else { close(m); m.last = t; m.run = 1; } } } };
    const r = playFight(set, { think: k.think, memory: k.memory, log: { begin() {}, over() {}, note(e, a, b, c) { on[e]?.(a, b, c); } } }); for (const m of M) if (m) close(m); out.fights++; const b = out.beaten[set.threat] ??= { n: 0, lost: 0 }; b.n++; if (r.won === "monsters") b.lost++; if (r.broke) (out.broke ??= []).push(`${seed}: ${r.broke}`); }
  useTable(null); return out;
}
/** --own: so many seeds with everything on. Out: { rows: by creature (own.mjs), tally: by pick (marks.mjs), broke }. */
export function measureOwn({ from, n, folder = true, partyPlan = false }, cards, by) {
  const written = loadAll(folder), k = knowing(think, { natures: true, mistakes: true, bands: true }), own = makeOwn(), tally = {}, on = settingsFrom("all+help"), broke = []; useTable(null); if (partyPlan) useParty(heroTable()); count(tally);
  try { for (let seed = from; seed < from + n; seed++) { const r = playFight(natured(setUp(seed, cards, by, null, on), written), { think: k.think, memory: k.memory, party: partyPlan ? talk : null, log: own.log, watch: own.watch }); if (r.broke) broke.push(`${seed}: ${r.broke}`); } } finally { count(null); useParty(null); } return { rows: own.rows, tally, broke };
}
const sum = (a, b) => { for (const [k, v] of Object.entries(b)) if (Array.isArray(v)) a[k] = [...a[k] ?? [], ...v]; else if (typeof v === "object") sum(a[k] ??= {}, v); else a[k] = (a[k] ?? 0) + v; return a; }, per = (a, b, by = 100) => b ? by * a / b : null;
const NUMBERS = { "intent changes a fight": r => per(r.changes, r.n, 1), "made off, %": r => per(r.bolted, r.n), "got away alive, %": r => per(r.away, r.n), "yielded, %": r => per(r.yielded, r.n), "died, %": r => per(r.died, r.n), "attacks at the fallen, %": r => per(r.fallen, r.attacks), "first attack at the nearest, %": r => per(r.firstNearest, r.first), "turns running on one target": r => per(r.runTurns, r.runs, 1) }, MORE = { "attacks from afar, %": r => per(r.shots, r.attacks), "mistakes shown a fight": r => per(r.errs, r.n, 1), "orders kept, %": r => per(r.heeded, r.orders) }, ONLY_ON = new Set(["intent changes a fight", "made off, %"]);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, or) => { const k = process.argv.indexOf(`--${name}`); return k < 0 ? or : process.argv[k + 1]; };
  if (process.send) { const cards = loadCards(), by = tables(cards, l => heroCards("ordinary", l)); process.on("message", m => { if (!m) return process.disconnect(); process.send(m.own ? measureOwn(m, cards, by) : measure(m, cards, by)); }); process.send("ready"); }
  else { const n = Number(arg("fights", 5000)), seed = Number(arg("seed", 1)), procs = Number(arg("procs", availableParallelism())), blocks = Number(arg("blocks", 6)), table = arg("table", null) ? readTable(arg("table")) : null, files = process.argv.includes("--files");
    const kids = Array.from({ length: procs }, () => fork(fileURLToPath(import.meta.url))), next = k => new Promise((ok, no) => { const bad = c => no(new Error(`a process ended early (${c})`)); k.once("exit", bad); k.once("message", m => { k.off("exit", bad); ok(m); }); }); await Promise.all(kids.map(next));
    if (process.argv.includes("--own")) { const folder = folderFrom(), written = loadAll(folder || true), least = Number(arg("least", 30)), size = Math.ceil(n / procs), got = await Promise.all(kids.map((k, q) => { const r = next(k); k.send({ own: true, folder: folder || true, partyPlan: process.argv.includes("--party-plan"), from: seed + q * size, n: Math.max(0, Math.min(size, n - q * size)) }); return r; })); for (const k of kids) k.send(null); const { rows, tally, broke } = got.reduce(sum, {}), P = Object.fromEntries(written.names.map(x => [x, picks(written.draft(x))])), met = Object.entries(rows).filter(([, r]) => r.n >= least).sort((a, b) => a[0] < b[0] ? -1 : 1);
      const t = tableOf(P, tally, n); if (arg("write", null)) fs.writeFileSync(arg("write"), t.text); if (process.argv.includes("--table-only")) console.log(t.text); else { console.log(`${n} fights, seeds ${seed} to ${seed + n - 1}. ${written.size} natures; ${met.length} of them met ${least} times or more. Picks: ${t.summary}`); if (!process.argv.includes("--brief")) for (const [k, r] of met) console.log(lineOf(k, r)); }
      const bad = met.flatMap(([k, r]) => against(P[k], r).map(b => ({ k, ...b }))).filter(b => b.of >= 10), odd = b => b.bad / b.of * Math.min(1, b.of / 40); bad.sort((a, b) => odd(b) - odd(a) || b.of - a.of); console.log(`\nCONTRADICTIONS (${bad.length}), the worst first:`); for (const b of bad.slice(0, Number(arg("most", 40)))) console.log(`  ${b.k}, ${b.pick} "${b.value}": ${b.did}: ${b.bad} of ${b.of} (${Math.round(100 * b.bad / b.of)}%)`); if (broke?.length) console.log(`the referee stopped: ${broke.join("; ")}`); process.exit(0); }
    const play = async (from, natures) => { const size = Math.ceil(n / procs), t = Date.now(), got = await Promise.all(kids.map((k, q) => { const r = next(k); k.send({ from: from + q * size, n: Math.max(0, Math.min(size, n - q * size)), ...(files ? { natures: true, all_: true, files: natures } : { natures }), table }); return r; })); const all = got.reduce(sum, {}); all.speed = n / (Date.now() - t) * 1000; return all; };
    const off = await play(seed, false), on = await play(seed, true), offs = [off], ons = [on]; for (let b = 1; b < blocks; b++) { offs.push(await play(seed + b * n, false)); if (b < 3) ons.push(await play(seed + b * n, true)); } for (const k of kids) k.send(null);
    const f = v => v === null ? "none" : v.toFixed(2), luck = l => { const v = l.filter(x => x !== null); return v.length > 1 ? Math.max(...v) - Math.min(...v) : null; }, line = (name, a, b, l) => console.log(`  ${name.padEnd(32)} off ${f(a).padStart(7)}  on ${f(b).padStart(7)}  luck ${f(l).padStart(6)}${a !== null && b !== null && Math.abs(b - a) > l ? "  *" : ""}`);
    console.log(`${n} fights, seeds ${seed} to ${seed + n - 1}, ${files ? "off: by hand, on: from natures/all, mistakes and bands in both" : "natures off and on"}; the luck from ${blocks} ranges (of what only natures have: 3). * more than luck. Fights a second: off ${off.speed.toFixed(0)}, on ${on.speed.toFixed(0)} on ${procs} processes.`);
    for (const c of NAMES) { console.log(`${c}: ${on.rows[c].n} of them`); for (const [k, g] of Object.entries(files ? { ...NUMBERS, ...MORE } : NUMBERS)) line(k, !files && ONLY_ON.has(k) ? null : g(off.rows[c]), g(on.rows[c]), luck((!files && ONLY_ON.has(k) ? ons : offs).map(s => g(s.rows[c])))); const list = o => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join("; "); console.log(`  why: ${list(on.rows[c].why)}\n  to: ${list(on.rows[c].to)}`); }
    for (const t of ALL_THREATS) line(`party beaten, ${t}, %`, per(off.beaten[t]?.lost, off.beaten[t]?.n), per(on.beaten[t]?.lost, on.beaten[t]?.n), luck(offs.map(s => per(s.beaten[t]?.lost, s.beaten[t]?.n)))); for (const [w, s] of [["off", off], ["on", on]]) if (s.broke) console.log(`the referee stopped, ${w}: ${s.broke.join("; ")}`); }
}
