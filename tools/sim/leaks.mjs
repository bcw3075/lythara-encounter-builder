/* What the monsters' brain read, without --packet, that it could not have known, and how much hung on it: node tools/sim/leaks.mjs --fights 20000 [--seed 1] [--procs 4] [--settings all]
   The fights are played by the brain as it was, on the engine's state. At each turn of a monster it is also asked what it would do with ONE thing it couldn't know taken away and everything else left as it is; a turn whose plan is another one is counted under that thing.
   "everything": the turns that change when the whole of its knowledge is what packet.mjs makes of its packet and its notebook. (One turn can hang on several things, and two things can hide each other, so the rows don't add up to it.) Nothing here changes a fight. */
import { availableParallelism } from "node:os";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { C, MAX, clearPlan, playFight, st, up } from "./engine.mjs";
import { CELLS } from "./maps.mjs";
import { think } from "./brains.mjs";
import { knowing } from "./packet.mjs";
import { heroCards, loadCards } from "./cards.mjs";
import { settingsFrom, setUp, tables } from "./lineup.mjs";

const foe = (i, j) => st.side[j] !== st.side[i], pal = (i, j) => j !== i && !foe(i, j), others = (i, f) => { for (let j = 0; j < st.n; j++) if (j !== i) f(j); };
/* st's lists as they are, with some of them copied and changed; back() puts the engine's own in their place again */
let had = {}; const own = k => { if (!(k in had)) { had[k] = st[k]; st[k] = Array.isArray(st[k]) ? [...st[k]] : st[k].slice?.() ?? st[k]; } return st[k]; }, back = () => { for (const k in had) st[k] = had[k]; had = {}; };
const cardWith = (i, change, who = foe) => { const c = own("card"); others(i, j => { if (who(i, j)) c[j] = { ...c[j], ...change(c[j], j) }; }); }, HIDES = [C.FRIGHTENED, C.SICKENED, C.CLUMSY, C.ENFEEBLED, C.STUPEFIED, C.DRAINED, C.SLOWED, C.STUNNED, C.OFFGUARD, C.DAZZLED, C.FATIGUED, C.SPEED, C.HEARTENED, C.STRONGER, C.GUARDED, C.STEADIER];
/** Each: what it is, and how it is taken away from creature i (K: what packet.mjs says it knows). */
const LEAKS = {
  "a hero's level": i => cardWith(i, () => ({ level: st.card[i].level })),
  "Deny Advantage": i => cardWith(i, () => ({ denies: undefined })),
  "who is a healer or a caster, before it healed or cast": (i, K) => cardWith(i, (c, j) => ({ role: K.card[j].role ?? "nobody" })),
  "which languages a hero speaks": i => cardWith(i, () => ({ langs: [] })),
  "where a hero is whom it neither sees nor hears": (i, K) => { let any = false; others(i, j => { if (foe(i, j) && !st.dead[j] && K.dead[j]) { own("dead")[j] = 1; any = true; } }); if (any) for (const k of ["occ", "low"]) { const a = own(k); for (let q = 0; q < CELLS; q++) if (a[q] >= 0 && foe(i, a[q]) && st.dead[a[q]]) a[q] = -1; } },
  "how hurt a hero is whom it only hears": (i, K) => others(i, j => { if (foe(i, j) && up(j) && !K.dead[j] && K.hp[j] === K.mx[j]) own("hp")[j] = st.mx[j]; }),
  "what doesn't show on others (frightened, clumsy, slowed ...)": (i, K) => { const cv = own("cv"); others(i, j => { for (const k of HIDES) cv[k * MAX + j] = K.cv[k * MAX + j]; }); },
  "who can use Reactive Strike, below Trained tactician": (i, K) => { if (st.card[i].mind !== "tactician") others(i, j => { if (foe(i, j) && st.seen[j]) own("seen")[j] = K.seen[j]; }); },
  "the same, a tactician that didn't see it": (i, K) => { if (st.card[i].mind === "tactician") others(i, j => { if (foe(i, j) && st.seen[j]) own("seen")[j] = K.seen[j]; }); },
  "whether that reaction is spent": (i, K) => others(i, j => { if (foe(i, j) && st.seen[j]) own("react")[j] = K.react[j]; }),
  "a friend's Hit Points as numbers": (i, K) => others(i, j => { if (pal(i, j) && !st.dead[j]) { own("hp")[j] = K.hp[j]; own("mx")[j] = K.mx[j]; } }),
  "a friend's level and what it is immune to": (i, K) => cardWith(i, (c, j) => ({ level: st.card[i].level, immune: K.card[j].immune }), pal),
  "whom the pack last hurt, unseen": (i, K) => { own("focus")[1] = K.focus[1]; },
  "whom its side has agreed on, untold": (i, K) => { own("mark")[1] = K.mark[1]; },
  "the ground beyond ten squares": (i, K) => { own("cells").set(K.cells); own("solid"); st.solid = K.solid; }
};
export function countLeaks({ from, n, cards, by, settings }) {
  const out = { fights: n, turns: 0, everything: 0, "the search for a place to use a power (a fault, not a leak)": 0, ...Object.fromEntries(Object.keys(LEAKS).map(k => [k, 0])) }, k = knowing(think);
  const plan = f => { clearPlan(); f(); const o = [st.pn]; for (let q = 0; q < st.pn; q++) { o.push(st.pk[q], st.pa[q], st.pb[q]); } return o.join(); };
  for (let seed = from; seed < from + n; seed++) { let turn = -1, told = new Set(); playFight(setUp(seed, cards, by, null, settings), { memory: k.memory, think: i => { if (!st.side[i]) return think(i); if (st.turns !== turn) { turn = st.turns; told = new Set(); out.turns++; }
    const mark = st.mark.slice(), kept = k.keep(i), maul = st.maul, note = (name, p) => { if (p !== real && !told.has(name)) { told.add(name); out[name]++; } }, again = () => { st.mark.set(mark); st.maul = maul; k.back(i, kept); }, real = plan(() => think(i)); again();
    for (const [name, take] of Object.entries(LEAKS)) { const K = k.known(i); take(i, K); const p = plan(() => think(i)); back(); again(); note(name, p); }
    st.packet = true; const p = plan(() => think(i)); st.packet = false; again(); note("the search for a place to use a power (a fault, not a leak)", p); note("everything", plan(() => k.think(i))); again(); clearPlan(); think(i); k.back(i, st.mark[1]); } }); }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, or) => { const k = process.argv.indexOf(`--${name}`); return k < 0 ? or : process.argv[k + 1]; };
  if (process.send) { const cards = loadCards(), by = tables(cards, l => heroCards("ordinary", l)); process.on("message", m => { process.send(countLeaks({ ...m, cards, by })); process.disconnect(); }); process.send("ready"); }
  else { const n = Number(arg("fights", 2000)), seed = Number(arg("seed", 1)), procs = Math.min(n, Number(arg("procs", availableParallelism()))), settings = arg("settings", null) ? settingsFrom(arg("settings")) : null, size = Math.ceil(n / procs), got = await Promise.all(Array.from({ length: procs }, (_, k) => new Promise((ok, no) => { const w = fork(fileURLToPath(import.meta.url)); w.once("message", () => { w.once("message", ok); w.send({ from: seed + k * size, n: Math.max(0, Math.min(size, n - k * size)), settings }); }); w.once("exit", c => c && no(new Error(`a process ended early (${c})`))); })));
    const all = {}; for (const g of got) for (const [k, v] of Object.entries(g)) all[k] = (all[k] ?? 0) + v; for (const [k, v] of Object.entries(all)) console.log(`${String(v).padStart(8)}  ${k}${k === "fights" || k === "turns" ? "" : ` (${(100 * v / all.turns).toFixed(2)}% of turns)`}`); }
}
