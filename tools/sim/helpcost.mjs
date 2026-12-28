/* WHAT HELP NEAR BY COSTS THE PARTY: node tools/sim/helpcost.mjs --fights 40000 [--seed 1] [--procs 4] [--party-plan [--sharp]] [--natures-all]
   Every seed with --settings all+help (--packet --natures --mistakes --bands), and each that has others near by once more with nobody there: the very same fight, on the same dice, until somebody goes for them. So "without" beside each row is what those same fights come to when nobody can be fetched.
   Rows: the danger the encounter was built for, by what became of the help (fleescore.mjs: place); "all" together is --settings all+help against --settings all. LUCK: play other seeds too, and hold the tables side by side. Nothing is tuned to who wins. */
import { availableParallelism } from "node:os";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { playFight } from "./engine.mjs";
import { think } from "./brains.mjs";
import { knowing } from "./packet.mjs";
import { firm, natured } from "./intent.mjs";
import { folderFrom, loadAll } from "./natures/all.mjs";
import { heroCards, loadCards } from "./cards.mjs";
import { ALL_HELP, ALL_THREATS, setUp, tables } from "./lineup.mjs";
import { makeFlights, metWords } from "./fleescore.mjs";
import { talk, useParty } from "./plan.mjs";
import { heroTable } from "./hero.table.mjs";
import { ARRIVES } from "./brain.table.mjs";
import { E } from "./events.mjs";
import { st } from "./engine.mjs";

const CLASSES = ["none", "unsent", "ran", "arrived"], row = () => ({ n: 0, won: 0, was: 0, fell: 0, fellWas: 0, died: 0, diedWas: 0, xp: 0, faced: 0, rounds: 0, roundsWas: 0, turned: 0 }), nums = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === "number") a[k] = (a[k] ?? 0) + v; else nums(a[k] ??= {}, v); return a; };
/* the kinds of ARRIVES, and those a written nature or their kind never lets give up */
const kindOf = c => firm(c) ? "never gives up" : ARRIVES.bears.find(r => r.is(c)).kind;
export function countHelp({ from, n, cards, by, partyPlan = false, naturesAll = false }) {
  const k = knowing(think, { natures: true, mistakes: true, bands: true }), out = { rows: {}, near: {}, met: {}, finds: {}, kinds: {}, stops: 0 }, written = naturesAll ? loadAll(naturesAll) : null, play = (set, log = null) => playFight(set, { think: k.think, memory: k.memory, party: partyPlan ? talk : null, log }); if (partyPlan) useParty(heroTable());
  for (let seed = from; seed < from + n; seed++) {
    const set = natured(setUp(seed, cards, by, null, ALL_HELP), written), H = set.setting.help, f = makeFlights(), live = [], log = { ...f.log, note(...e) { f.log.note(...e); if (e[0] === E.FINDS && /^\d+ of its side still fighting/.test(k.found(e[1])?.words ?? "")) { let hurt = false; for (let j = 0; j < st.n; j++) if (!st.side[j] && !st.dead[j] && (st.out[j] || st.hp[j] < .5 * st.mx[j])) hurt = true; live.push([st.card[e[1]], e[2], hurt, e[3]]); } } }, r = play(set, log), m = set.cards.length - (H?.who.length ?? 0), w = H ? play({ ...set, cards: set.cards.slice(0, m), at: set.at.slice(0, m), setting: { ...set.setting, help: null } }) : r, what = Object.keys(f.out.place.threats[set.threat])[0]; if (r.broke || w.broke) { out.stops++; continue; } nums(out.near, f.out.place.near); for (const [c, what, hurt, how] of live) for (const q of [...(how ? [] : [kindOf(c)]), how ? "those who had run for it, or run off, themselves" : "all who were fetched"]) { const o = out.kinds[q] ??= { joined: 0, left: 0, yielded: 0, joinedHurt: 0, leftHurt: 0 }; o[what === 2 ? "left" : what === 3 ? "yielded" : "joined"]++; if (hurt && what < 3) o[what === 2 ? "leftHurt" : "joinedHurt"]++; } nums(out.met, f.out.place.met ?? {}); for (const [k, l] of Object.entries(f.out.finds ?? {})) nums(out.finds, { [k]: { ...l } });
    const add = q => { q.n++; q.won += r.won === "monsters" ? 1 : 0; q.was += w.won === "monsters" ? 1 : 0; q.fell += r.fell; q.fellWas += w.fell; q.died += r.died; q.diedWas += w.died; q.xp += set.xp; q.faced += set.xp + (what === "arrived" ? H.xp : 0); q.rounds += r.rounds; q.roundsWas += w.rounds; q.turned += r.won === "monsters" && w.won !== "monsters" ? 1 : 0; };
    const t = out.rows[set.threat] ??= {}; add(t[what] ??= row()); add(t.all ??= row()); if (what === "arrived") add(t[`arrived, ${H.near}`] ??= row());
  }
  useParty(null); return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : Number(process.argv[i + 1]); }, has = name => process.argv.includes(`--${name}`);
  if (process.send) { const cards = loadCards(), by = tables(cards, l => heroCards(has("sharp") ? "sharp" : "ordinary", l)); process.on("message", m => { process.send(countHelp({ ...m, cards, by, partyPlan: has("party-plan"), naturesAll: folderFrom() })); process.disconnect(); }); process.send("ready"); }
  else {
    const n = arg("fights", 4000), seed = arg("seed", 1), procs = arg("procs", availableParallelism()), size = Math.ceil(n / procs), all = { rows: {}, near: {}, met: {}, finds: {}, kinds: {}, stops: 0 };
    for (const g of await Promise.all(Array.from({ length: procs }, (_, k) => new Promise((ok, no) => { const w = fork(fileURLToPath(import.meta.url), process.argv.slice(2)); w.once("message", () => { w.once("message", ok); w.send({ from: seed + k * size, n: Math.max(0, Math.min(size, n - k * size)) }); }); w.once("exit", c => c && no(new Error(`a process ended early (${c})`))); })))) nums(all, g);
    const pc = (a, b) => `${(100 * a / Math.max(1, b)).toFixed(1)}%`; console.log(`${n} fights, seeds ${seed} to ${seed + n - 1}, ${has("party-plan") ? `${has("sharp") ? "sharp" : "ordinary"} party plan` : `no party plan${has("sharp") ? ", sharp heroes" : ""}`}; stopped by the referee: ${all.stops}${has("natures-all") ? `; natures/all: ${loadAll(folderFrom()).size} files` : ""}`);
    for (const [k, r] of Object.entries(all.near)) { const set = r.runners + r.back; console.log(`${k}: ${r.fights} fights, a runner in ${r.ran} (${pc(r.ran, r.fights)}); of ${set} who set out stopped ${pc(r.stopped, set)}, out ${pc(r.off + r.joined, set)}; help arrived in ${r.arrived}, to friends still fighting in ${r.among}`); }
    for (const [k, v] of Object.entries(metWords(all.met))) console.log(`help came ${k}: ${v}`); for (const [k, r] of Object.entries(all.finds)) console.log(`${{ fetched: "of the help", runner: "of who fetched it", alone: "of who came back alone" }[k]}: joined ${r[0]}, attacked a lost field ${r[1]}, turned back ${r[2]}, yielded ${r[3]}`);
    for (const [k, o] of Object.entries(all.kinds)) console.log(`who found friends still fighting, ${k}: joined ${o.joined}, left ${o.left}${o.yielded ? `, yielded ${o.yielded}` : ""} (${pc(o.left, o.joined + o.left + o.yielded)} left); with a hero badly hurt or down: joined ${o.joinedHurt}, left ${o.leftHurt}`);
    console.log(`${"built for".padEnd(10)}${"what became of the help".padEnd(28)}${"fights".padStart(7)}  ${"party beaten".padEnd(24)}${"heroes dropped".padEnd(16)}${"heroes died".padEnd(18)}${"rounds".padEnd(12)}XP built, faced`);
    for (const t of ALL_THREATS) for (const c of [...CLASSES, "arrived, next room", "arrived, a short way off", "all"]) { const q = all.rows[t]?.[c]; if (!q) continue; const two = (a, b) => c === "none" ? a : `${a} was ${b}`; console.log(`${t.padEnd(10)}${({ none: "nobody near by", unsent: "near by, nobody ran", ran: "ran, no help came" })[c]?.padEnd(28) ?? c.padEnd(28)}${String(q.n).padStart(7)}  ${two(pc(q.won, q.n), pc(q.was, q.n)).padEnd(24)}${two((q.fell / q.n).toFixed(2), (q.fellWas / q.n).toFixed(2)).padEnd(16)}${two((q.died / q.n).toFixed(3), (q.diedWas / q.n).toFixed(3)).padEnd(18)}${two((q.rounds / q.n).toFixed(1), (q.roundsWas / q.n).toFixed(1)).padEnd(12)}${(q.xp / q.n).toFixed(0)}, ${(q.faced / q.n).toFixed(0)}`); }
  }
}
