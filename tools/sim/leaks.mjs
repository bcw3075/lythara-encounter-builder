/* What the monsters' brain read, without --packet, that it could not have known, and how much hung on it: node tools/sim/leaks.mjs --fights 20000 [--seed 1] [--procs 4] [--settings all] [--natures [--natures-all] [--mistakes] [--bands] [--flying]]
   The fights are played by the brain as it was, on the engine's state. At each turn of a monster it is also asked what it would do with ONE thing it couldn't know taken away and everything else left as it is; a turn whose plan is another one is counted under that thing.
   "everything": the turns that change when the whole of its knowledge is what packet.mjs makes of its packet and its notebook. (One turn can hang on several things, and two things can hide each other, so the rows don't add up to it.) Nothing here changes a fight.
   With --natures the other question: does a creature that plays by its nature, or only gives up by the table for its kind (--packet --natures, intent.mjs), lean on anything it can't know? The fights are played by that brain behind the watchman (packet.mjs: guard), which stops a mind that reads a number of somebody else's; and at each turn of a monster something it couldn't know
   is made another in the engine's state. Every row must be 0: a turn whose plan or intent changed leaned on it.
   With --bands the order it gives counts as part of its plan, and more is asked: is an order's target always one its giver perceives; does an order that a member did NOT hear change its turn (it is made another, in the band's own books); and does it act on one it never heard? */
import { availableParallelism } from "node:os";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { C, DO, MAX, clearPlan, playFight, st, up } from "./engine.mjs";
import { CELLS } from "./maps.mjs";
import { think } from "./brains.mjs";
import { knowing } from "./packet.mjs";
import { natured } from "./intent.mjs";
import { folderFrom, loadAll } from "./natures/all.mjs";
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
/* what a creature couldn't know, made another. K: what it knows as things are, so that what shows (how hurt someone looks) stays the same */
const HIDDEN = {   /* every one a row of its own */
  "a hero's HP, looking as hurt as before": (i, k) => others(i, j => { if (!foe(i, j) || !up(j)) return; const was = k.known(i).hp[j], hp = own("hp"), v = hp[j]; for (const w of [v - 3, v + 3, v - 1, v + 1]) if (w > 0 && w < st.mx[j] && v < st.mx[j]) { hp[j] = w; if (k.known(i).hp[j] === was) return; } hp[j] = v; }),
  "a friend's HP, looking as hurt as before": (i, k) => others(i, j => { if (foe(i, j) || !up(j)) return; const was = k.known(i).hp[j], hp = own("hp"), v = hp[j]; for (const w of [v - 3, v + 3, v - 1, v + 1]) if (w > 0 && w < st.mx[j] && v < st.mx[j]) { hp[j] = w; if (k.known(i).hp[j] === was) return; } hp[j] = v; }),
  "a hero's AC, saves, level and role": i => cardWith(i, () => ({ ac: 40, saves: { fortitude: 30, reflex: 30, will: 30 }, level: 20, role: "nobody", denies: 25 })),
  "a hero's spells left, healing and shield's HP": i => others(i, j => { if (foe(i, j)) { own("heals")[j] = 0; own("shHp")[j] = 1; own("wounded")[j] = 3; } }),
  "what doesn't show on a hero": i => { const cv = own("cv"); others(i, j => { if (foe(i, j)) for (const k of [C.CLUMSY, C.STUPEFIED, C.DRAINED, C.STRONGER, C.STEADIER]) cv[k * MAX + j] = 2; }); },
  /* fleeing (N8b): who is off the map, where and how whole; and, for one that came as help or is back, a foe it neither sees nor hears */
  "who is off the map, and how whole": i => others(i, j => { if (pal(i, j) && st.away[j]) { own("hp")[j] = 1; own("x")[j] = 3; own("y")[j] = 3; } }),
  "help that has come: a hero it neither sees nor hears": (i, k) => { if (k.cameFor(i) < 0) return; const K = k.known(i), y = own("hp"), c = own("card"); others(i, j => { if (foe(i, j) && !st.dead[j] && K.dead[j]) { y[j] = 1; c[j] = { ...c[j], level: 20, role: "healer" }; } }); }
};
/* --bands: what is asked of the orders. Each answers in the engine's state or the band's books what this creature could not know */
const BACK_ = () => ({ goal: { r: st.round, o: { part: "fallBack" } }, jobs: {} }), missed = (b, i) => { const m = b?.mem[i], o = b && b.leader >= 0 && b.leader !== i ? b.mem[b.leader].standing.goal : null; return !!m && !!o && JSON.stringify(o.o) !== JSON.stringify(m.standing.goal?.o); };
const UNHEARD = {
  "the leader's order, one that this member did NOT hear": (i, k) => { const b = k.band(); if (missed(b, i)) b.mem[b.leader].standing = BACK_(); },
  "what the others of its band were told": (i, k) => { const b = k.band(); if (b) for (const j of b.ids) if (j !== i) b.mem[j].standing = BACK_(); },
  "anything of a hero whom it neither sees nor hears": (i, k) => { const K = k.known(i), dark = j => foe(i, j) && !st.dead[j] && K.dead[j]; others(i, j => { if (!dark(j)) return; own("hp")[j] = 1; own("cv")[C.FRIGHTENED * MAX + j] = 2; const c = own("card"); c[j] = { ...c[j], role: "healer", level: 20, ac: 5 }; }); }
};
export function countNatureLeaks({ from, n, cards, by, settings, mistakes = false, bands = false, naturesAll = false, flying = false }) {
  const out = { fights: n, turns: 0, "stopped by the watchman, or by the referee": 0, ...Object.fromEntries(Object.keys(HIDDEN).map(k => [k, 0])), ...bands ? { "orders given": 0, "turns asked with an order it had missed": 0, "an order at one its giver doesn't perceive": 0, "a member that leans to an order it never heard": 0, ...Object.fromEntries(Object.keys(UNHEARD).map(k => [k, 0])) } : {} }, k = knowing(think, { guard: true, natures: true, mistakes, bands }), says = () => { const b = bands ? k.band() : null, o = b?.given; return o ? `${o.part} ${o.target ?? ""} ${o.at ?? ""}` : ""; };
  const plan = i => { clearPlan(); k.think(i); const o = [st.pn, k.will(i).intent, k.will(i).aim, says()]; for (let q = 0; q < st.pn; q++) o.push(st.pk[q], st.pa[q], st.pb[q], st.pk[q] === DO.FLY ? st.pathZ[st.ps[q] + st.pl[q] - 1] : 0); return o.join(); };
  for (let seed = from; seed < from + n; seed++) { let turn = -1, told = new Set(), r = null; const ears = new Set() /* who heard what, and when */, heard = (j, o) => `${j} ${o.r} ${JSON.stringify(o.o)}`;
    const books = i => { if (!k.band() || !st.side[i]) return; const b = k.band(), o = b.given, m = b.mem[i]; if (o) { out["orders given"]++; if (o.target && !st.card.some((_, j) => k.labelOf(j) === o.target && k.senses(i, j))) out["an order at one its giver doesn't perceive"]++; for (const j of [i, ...b.heard.filter(h => !h[1]).map(h => h[0])]) ears.add(heard(j, { r: st.round, o })); }
      if (m && m.turn === st.turns && m.how >= 0 && m.standing.goal && !ears.has(heard(i, m.standing.goal))) out["a member that leans to an order it never heard"]++; };
    try { r = playFight(natured(setUp(seed, cards, by, null, settings), naturesAll ? loadAll(naturesAll) : null), { flying, memory: k.memory, think: i => { if (!k.will(i)) { k.think(i); return books(i); } if (st.turns !== turn) { turn = st.turns; told = new Set(); out.turns++; }
    const w = k.keepWill(i), kept = k.keep(i), maul = st.maul, mark = st.mark.slice(), again = () => { k.backWill(i, w); k.back(i, kept); st.maul = maul; st.mark.set(mark); }, real = plan(i); again(); if (bands && missed(k.band(), i) && !told.has("missed")) { told.add("missed"); out["turns asked with an order it had missed"]++; }
    for (const [name, take] of Object.entries(bands ? { ...HIDDEN, ...UNHEARD } : HIDDEN)) { take(i, k); const p = plan(i); back(); again(); if (p !== real && !told.has(name)) { told.add(name); out[name]++; } } clearPlan(); k.think(i);
    books(i); } }); } catch (e) { back(); if (!/doesn't know/.test(e.message)) throw e; (out.why ??= []).push(`${seed}: ${e.message}`); out["stopped by the watchman, or by the referee"]++; } if (r?.broke) out["stopped by the watchman, or by the referee"]++; }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name, or) => { const k = process.argv.indexOf(`--${name}`); return k < 0 ? or : process.argv[k + 1]; };
  if (process.send) { const cards = loadCards(), by = tables(cards, l => heroCards("ordinary", l)); process.on("message", m => { process.send((m.natures ? countNatureLeaks : countLeaks)({ ...m, cards, by })); process.disconnect(); }); process.send("ready"); }
  else { const n = Number(arg("fights", 2000)), seed = Number(arg("seed", 1)), procs = Math.min(n, Number(arg("procs", availableParallelism()))), settings = arg("settings", null) ? settingsFrom(arg("settings")) : null, size = Math.ceil(n / procs), got = await Promise.all(Array.from({ length: procs }, (_, k) => new Promise((ok, no) => { const w = fork(fileURLToPath(import.meta.url)); w.once("message", () => { w.once("message", ok); w.send({ from: seed + k * size, n: Math.max(0, Math.min(size, n - k * size)), settings, natures: process.argv.includes("--natures"), mistakes: process.argv.includes("--mistakes"), bands: process.argv.includes("--bands"), flying: process.argv.includes("--flying"), naturesAll: folderFrom() }); }); w.once("exit", c => c && no(new Error(`a process ended early (${c})`))); })));
    const all = {}; for (const g of got) for (const [k, v] of Object.entries(g)) if (k === "why") console.log(v.join("\n")); else all[k] = (all[k] ?? 0) + v; for (const [k, v] of Object.entries(all)) console.log(`${String(v).padStart(8)}  ${k}${["fights", "turns", "orders given", "turns asked with an order it had missed"].includes(k) ? "" : ` (${(100 * v / all.turns).toFixed(2)}% of turns)`}`); }
}
