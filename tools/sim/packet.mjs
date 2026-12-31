/* WHAT A MONSTER KNOWS (--packet). The design's rule: a mind knows only its packet, in the module's own shape, and its fight memory. This file
     1. builds the packet, with the module's own `packetOf`, `groundAround`, `perceiveOne`, `healthWord`, `visibleConditions`, `remember` and notebook (`witnessLines`, `render`, `forPacket`, `evict`: scripts/memory.mjs), out of the engine's state;
     2. makes of the packet, the notebook and the creature's own card and state a second set of the engine's lists: the fight as this one creature knows it. While it thinks, `st` holds THAT and nothing else, so brains.mjs and the engine's helpers it calls can't reach anything more;
     3. keeps the fight memory: the engine tells it what happens (playFight's `memory`), and it writes the lines each creature that perceived it would write.
   The heroes' minds are not touched: they think on the engine's own state, as before.
   WHAT THE PACKET HERE LEAVES OUT, because the simulator has no such thing (or, marked *, because working it out for every turn costs too much and the brain finds the same from the same facts):
     you: swimming, speeds other than land (its own card says how fast it flies), holding, dropped, swallowed, climb, burrow, sustaining, takeCover, stealth, noFlee, changedSides, risks; an ability's and a spell's whole text; bestAims*
     others: gear but for a shield (the heroes' cards name no weapon in hand), being, yielded comes with the settings' third step, alliesLost, pointed
     packet: band, bandNow and orders without --bands (with it they are the module's own words, but no band plan: none is written for a line-up), speech, command, barriers, note, done, flank*
   HOW THE WORDS ARE READ BACK. How hurt someone looks: the middle of what the word covers. Out of what it remembers only what its Mind may use is read (memory.mjs: `render`), and no more lines than the module sends.
   WHAT IT KNOWS BESIDES: what it did itself (whom it holds, whom it has Demoralized, whose fear is its doing, what it has named its prey, whom its power has spared for now): the module's packet has no field for that yet. */
import { C, DO, MAX, POOLS, STRIKES, AREAS, breaksNow, coverOf, errsNow, gap, heedsNow, fearsNow, fetchesNow, findsNow, keptNow, leadsNow, nameOf, ordersNow, intends, sendsNow, open, st, up, sparesDown } from "./engine.mjs";
import { leaderOf } from "./lineup.mjs";
import { firm, moraleOf, newWill } from "./intent.mjs";
import { judged, newErrs, stood } from "./mistakes.mjs";
import { HEAR_WHY, HEED_WHY, carry, joins, newBand, send, orderWords, packetParts, partOf, reckon, settle, viewOf } from "./bands.mjs";
import { BOUND, CELLS, H, HARD, MAXCELLS, SOLID, TRUNK, W } from "./maps.mjs";
import { wallSegments } from "./plancheck.mjs";
import { gapFt } from "./rules.mjs";
import { BACK, FLIGHT, NEAR_DEN, afterOf, tableFrom } from "./brain.table.mjs";
import { CAUSE, INTENT } from "./intents.mjs";
import { FINDS_WORDS } from "./events.mjs";
import { canTarget, groundAround, healthEntries, healthWord, packetOf, perceiveOne, remember, selfFacts, sensesOf, visibleConditions } from "../../scripts/perceive.mjs";
import { STORE_MAX, evict, forPacket, lineKey, render, rungOf, spellWords, witnessLines } from "../../scripts/memory.mjs";
import { mark } from "./natures/marks.mjs";
import { quailsOf } from "./fear.mjs";
import { assemble, forPacket as mindWords } from "../../scripts/minds.mjs";
import { startWords } from "../../scripts/start.mjs";
import { DX, DY, reach } from "./boards/geometry.mjs";
const EAR = 150, EAR_WILD = 40, GATHER = 2, NEAR = 20, KILL = { out: 7, room: 10, near: 4, far: 9, best: 6 };   /* KILL (squares, FIRST GUESSES): the way in is watched from where it is `out` from the leader; each stands within `room` of the leader and `near` to `far` from that spot by walking, `best` if it can */
import { IT } from "../../scripts/pronoun.mjs";

/** PF2e HUD's words for how hurt someone looks, as the module asks for them; and what each is read as: a share of its HP. */
const WORDS = healthEntries(null, "Dead, At Death's Door, Not Feeling Good, Seen Better Days, Barely Hurt, Perfectly Fine"), SHARE = { [WORDS.full]: 8, "Barely Hurt": 7, "Seen Better Days": 5, "Not Feeling Good": 3, "At Death's Door": 1 }, EIGHTHS = 8;   /* in eighths */
const SIZE = { tiny: [1, 0], sm: [1, 1], med: [1, 2], lg: [2, 3], huge: [3, 4], grg: [4, 5] }, RADIUS = 10, NOBODY = new Set(), NONE = [], bright = { light: "bright" };
const GUESS = tableFrom().minds;   /* missMore, savedMore, moreMost: owned, so the defaults always hold */

const AT_A = new Set([DO.DEMORALIZE, DO.PREY]), AT_B = new Set([DO.TRIP, DO.GRAPPLE, DO.SHOVE, DO.DISARM, DO.STRIKE, DO.PUSH, DO.GRAB, DO.KNOCKDOWN, DO.HOLD]);   /* where a step names whom it is aimed at */

/* ---- the lists a mind thinks with ---- */
/* every list of st that says something about a creature, and how a place in it names one. KNOWN: may be read of others too, since the packet or the notebook fills it (or because "nothing known" is the answer); the rest are a creature's own */
const one = q => q, by = n => q => Math.floor(q / n), last = q => q % MAX;
const LISTS = { side: one, rk: one, woke: one, hp: one, x: one, y: one, sz: one, dying: one, wounded: one, prone: one, out: one, dead: one, heals: one, who: one, sl: one, load: by(STRIKES), stock: by(STRIKES), cv: last, mx: one, inside: by(MAX), reeks: one, hold: by(MAX), holdLeft: by(MAX), holdBy: by(MAX), held: one, holds: one, react: one, raised: one, shHp: one, seen: one, noEsc: one, demo: last, grip: one, prey: one, acted: one, first: one, areaAt: by(AREAS), uses: by(POOLS), noWard: one, sure: one, drained: one, saw: by(3), learnt: one, away: one, gave: one, gaveOnce: one, nap: one, sheath: one, hid: one, bears: one, borne: one, z: one, flew: one };
const KNOWN = new Set("side rk hp x y sz prone out dead sl cv mx hold holdLeft held react seen acted away gave nap raised learnt z".split(" ")), OWN = Object.keys(LISTS).filter(k => LISTS[k] === one), WHOLE = ["occ", "low", "slip", "cells", "order", "focus", "mark", "efWho", "efKind", "efVal", "efSrc", "efLeft", "efAt", "efDc", "efEnd", "efTag"], ALONE = ["card", "pers", "ills", "slips", "solid", "efN"];
const blank = a => new a.constructor(a.length), K = Object.fromEntries([...Object.keys(LISTS), ...WHOLE].map(k => [k, blank(st[k])])); K.card = []; K.pers = Array.from({ length: MAX }, () => NONE); K.ills = Array.from({ length: MAX }, () => NONE); K.slips = 0; K.solid = false; K.efN = 0;
const NAMES = [...Object.keys(LISTS), ...WHOLE, ...ALONE], REAL = {}, ACMORE = new Int8Array(MAX), SAVEMORE = new Int8Array(MAX), SEEK = [];
const stop = (what, i, j) => { throw new Error(`creature ${i} doesn't know ${what} of ${j}`); };
/* test mode: the same lists behind a watchman */
function watched(name, list, i) {
  const of = LISTS[name]; if (!of || KNOWN.has(name)) return list; return new Proxy(list, { get(a, k) { if (typeof k === "string" && k.charCodeAt(0) < 58) { const j = of(Number(k)); if (j !== i && name !== "holdBy") stop(name, i, j); return a[k]; } const v = a[k]; return typeof v === "function" ? v.bind(a) : v; } });
}
const strict = (card, i, j) => new Proxy(card, { get(c, k) { if (!(k in c) && typeof k === "string") stop(`card.${k}`, i, j); return c[k]; } });

/* ---- what of a card never changes ---- */
const fixed = new Map();
const mods = s => [0, 1, 2].map(n => s.bonus - n * (s.agile ? 4 : 5));
function fixedOf(c) {
  let f = fixed.get(c); if (f) return f; const spell = a => ({ id: a.spell.id, name: a.name, traits: a.traits, actions: a.cost, range: a.range ?? null, ...(a.size ? { area: `${a.size}-foot ${a.type}` } : {}), ...(a.save ? { save: a.save, dc: a.dc } : {}) }), once = l => [...new Map(l.map(x => [x.id, x])).values()];
  const spells = once([...c.areas.filter(a => a.spell).map(spell), ...c.strikes.filter(s => s.spell).map(s => ({ id: s.spell.id, name: s.name, traits: s.traits, actions: s.cost, range: s.max || null, attack: true }))]);
  f = { senses: sensesOf(c.senses ?? NONE), rung: rungOf(c.mind), spells: spells.map(s => c.areas.find(a => a.spell?.id === s.id)?.spell.slug ?? c.strikes.find(x => x.spell?.id === s.id)?.spell.slug), shares: c.discipline !== "none",
    mind: c.lines ? mindWords(assemble([{ from: "kind", lines: c.lines }])).mind : mindWords(assemble([{ from: "statblock", lines: { mind: { pick: c.mind, text: "", by: "module" }, discipline: { pick: c.discipline, text: "", by: "module" } } }])).mind,
    you: { ...selfFacts({ attributes: c.body ?? {}, system: { perception: { senses: c.senses ?? NONE } }, traits: c.traits }), ...being(c), strikes: c.strikes.filter(s => !s.spell).map(s => ({ id: s.id, name: s.name, mod: mods(s), reach: s.reach, ...(s.ranged ? { range: s.inc || null, maxRange: s.max } : {}), traits: s.traits, effects: s.effects })), abilities: c.areas.filter(a => !a.spell).map(a => ({ name: a.name, cost: a.cost, ...(a.size ? { area: `${a.size}-foot ${a.type}` } : {}), ...(a.save ? { save: a.save, dc: a.dc } : {}) })), ...(spells.length ? { spells } : {}) } };
  fixed.set(c, f); return f;
}
const natureFeet = c => c.nature.written ? c.nature.numbers.postFeet : tableFrom().natures[c.name].postFeet;
/* what shows of a foe's arms: the weapons it is known by and its shield (the module's gearOf reads the same off the token's actor) */
const gears = new Map(), gearOf = j => { const c = st.card[j]; let g = gears.get(c); if (!g) gears.set(c, g = [...new Set(c.strikes.filter(s => !s.spell && !s.act && s.name !== "Fist").map(s => s.name.replace(/ \(.*/, "")))].concat(c.shield ? ["shield"] : [])); return st.raised[j] ? g.map(x => x === "shield" ? "shield (raised)" : x) : g; };
const being = c => c.undead ? { being: "undead" } : c.construct ? { being: "construct" } : {};
/* how far a melee weapon in its hand goes: what shows of a foe */
const WORN = ["mail", "leather", "robes"], FOE = new Map();   /* the stubs, made once for each guess of a level and each reach */
/** Everything a mind may ask of a foe's card, with what it takes the answer to be: a level like its own, nothing it is immune to, no trick of its own. */
function foeCard(level, reach, role, reacts, wears = null) {
  const key = `${level}|${reach}|${role}|${reacts}|${wears}`; let c = FOE.get(key); if (!c) FOE.set(key, c = { name: "a foe", level, reach, role, wears, size: "med", rank: 2, side: 1, traits: NONE, langs: NONE, immune: NOBODY, flankable: true, denies: undefined, undead: false, construct: false, slips: false, shield: null, ward: null, reactive: reacts ? [0] : null, strikes: reacts ? [{ reach }] : NONE }); return c;
}
const FRIEND = new Map();
/** A friend's: its name, size, reach and what kind of being it is show; its level is guessed to be its own. Of its own kind it knows the body it has itself. */
function friendCard(me, c) { let m = FRIEND.get(me); if (!m) FRIEND.set(me, m = new Map()); let f = m.get(c); if (!f) { const kin = c.name === me.name; m.set(c, f = { name: c.name, level: me.level, reach: c.reach, role: null, wears: null, size: c.size, rank: c.rank, side: c.side, traits: c.traits, langs: NONE, immune: kin ? me.immune : NOBODY, flankable: true, denies: undefined, undead: !!c.undead, construct: !!c.construct, slips: c.slips, intimidation: null, mind: kin ? me.mind : null, shield: null, ward: null, reactive: null, strikes: NONE }); } return f; }

/* the same square of one map always shows the same ground */
let groundFor = null, segs = null; const grounds = new Map(), model = { get cols() { return W; }, get rows() { return H; }, idx: (x, y) => y * W + x, blocked: new Uint8Array(MAXCELLS), costs: new Uint8Array(MAXCELLS), cover: new Uint8Array(MAXCELLS), wallsIn: (x0, y0, x1, y1) => (segs ??= groundFor.solid ? wallSegments(st.cells) : NONE).filter(([[ax, ay], [bx, by]]) => ax <= x1 + 1 && bx >= x0 && ay <= y1 + 1 && by >= y0).map(([a, b]) => [...a, ...b]) };
function groundOf(x, y) { let g = grounds.get(y * W + x); if (!g) { const block = groundAround(model, [x, y], RADIUS, undefined, (u, v) => st.cells[v * W + u] === TRUNK), cells = new Uint8Array(CELLS), [x0, y0] = block.from; let solid = false;
  block.rows.forEach((row, v) => { for (let u = 0; u < row.length; u++) { const k = row[u] === "T" ? TRUNK : row[u] === "#" ? SOLID : row[u] === "d" ? HARD : st.cells[(y0 + v) * W + x0 + u] === BOUND ? BOUND /* a gorge is plain to see */ : 0; cells[(y0 + v) * W + x0 + u] = k; if (k === SOLID) solid = true; } }); grounds.set(y * W + x, g = { block, cells, solid }); } return g; }

/** A fight's worth of minds: { think, memory, packet(i), known(i), book(i), senses(i, j), keep(i), back(i, kept) }. think and memory go to playFight. think: the mind that chooses (brains.mjs), for whoever it is. guard: test mode, in which a monster's mind that reads what it doesn't know is stopped. */
export function knowing(mind, { guard = false, natures = false, mistakes = false, bands = false } = {}) {
  if (bands && !natures) throw new Error("bands needs natures: a member weighs an order against its own nature and its own fight memory.");
  if (mistakes && !natures) throw new Error("mistakes needs natures: a mistake is made in a creature's own fight memory.");
  let books = [], seenAt = [], clock = 0, labels = [], nE = 0, nM = 0, turnAt = new Float64Array(MAX), turnWas = new Float64Array(MAX), playing = -1, start = "alert", starts = null, atPost = null, ears = false, rally = false, holds = false, standAt = null, home = false, dinOf = -1, dinWay = null, dinFirst = -1; const met = new Int8Array(MAX * MAX) /* i * MAX + j: i has seen j act */, bumped = new Int32Array(MAX * MAX), learnt = [], silent = new Uint8Array(MAX * MAX) /* one it only hears, found to be down */, ownMark = new Int8Array(MAX), ownHit = Array.from({ length: MAX }, () => ({ t: -1, at: 0 })), stale = new Uint8Array(MAX), words = [], absent = new Uint8Array(MAX) /* of this side, but not here yet (the setting `help`): nobody misses it */; let help = null /* { at, who, called } */, took = [] /* what a runner knew as it left: { seen, lost, exits } */, came = [] /* who fetched it */, fresh = [] /* how one who has just come came, until it has weighed what it finds (for one with no morale; the others keep it in `came` of their own memory) */, withHelp = new Uint8Array(MAX) /* it came with the help, or brought it */, found = [] /* what came of that check */; let band = null /* --bands: the side's band (bands.mjs) */, nobodys = [], wills = [], moods = [] /* the same for those without a written nature: only their morale is kept */, ways = NONE, boss = -1, chief = false /* that leader stands above the rest: the first of several equals is nobody whose fall would shake them (seed 94: two dwarf smiths, one fell) */;   /* --natures: each creature's own memory of what it is about (intent.mjs) */
  const labelOf = j => labels[j] ??= st.side[j] ? `M${++nM}` : `E${++nE}`, idOf = l => labels.indexOf(l);
  /** How i perceives j: { state, looks }. By the module's `perceiveOne`; in bright light with a clear line and eyes that aren't dazzled the answer is always the same, so it isn't asked. A wall between their middles stops sight and hearing both. */
  const PLAIN = { state: "observed", looks: true }, HEARD = { state: "hidden", looks: false };
  function perceive(i, j) {
    const line = open(st.x[i] + st.sz[i] / 2, st.y[i] + st.sz[i] / 2, st.x[j] + st.sz[j] / 2, st.y[j] + st.sz[j] / 2), dazzled = st.cv[C.DAZZLED * MAX + i] > 0; if (line && !dazzled) return PLAIN;
    const r = perceiveOne({ ...bright, senses: fixedOf(st.card[i]).senses, dazzled, sees: line, heard: line, distance: gap(i, j), known: !!seenAt[i][j] }); return !canTarget(r.state) && bumped[i * MAX + j] === st.turns + 1 ? HEARD : r;
  }
  const senses = (i, j) => canTarget(perceive(i, j).state), awake = i => up(i) && !st.nap[i];

  /* ---- the notebook ---- */
  const write = (w, line, n) => { const b = books[w]; b[lineKey(line.at, n)] = line; stale[w] = 1; const over = evict(b, STORE_MAX, turnAt[w]); for (const k of over) delete b[k]; };
  const about = (w, j) => j < 0 ? { is: null, who: {} } : j === w ? { is: "self", who: { state: "self", label: labelOf(j) } } : { is: st.side[j] === st.side[w] ? "ally" : "enemy", who: { state: perceive(w, j).state, label: labelOf(j) } };
  /* everyone in `who` writes down what the event is to it */
  function tell(event, who, a, t) {
    const list = []; for (const w of who) { if (!awake(w) || !fixedOf(st.card[w]).rung) continue; const A = about(w, a), T = about(w, t); list.push({ id: w, isActor: w === a, isTarget: w === t, actorIs: A.is, targetIs: T.is, actor: A.who, target: T.who, knows: fixedOf(st.card[w]).spells }); } if (!list.length) return; const stamp = { round: st.round, at: ++clock };
    witnessLines(event, list, stamp).forEach(({ id, line }) => write(id, line, 0));
  }
  const side = s => { const o = []; for (let j = 0; j < st.n; j++) if (st.side[j] === s) o.push(j); return o; };
  /* where each foe was when last perceived, looked at as each turn begins (the module does it when the turn changes) */
  function look(i) { if (!st.side[i] || !awake(i)) return; const all = []; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && !st.dead[j]) all.push({ id: j, state: perceive(i, j).state, square: [st.x[j], st.y[j]] }); Object.assign(seenAt[i], remember(seenAt[i], all, st.round)); }
  /* HEARING THE FIGHT (a scenario's setting `hears`; off everywhere else). Blows and spells are loud. An awake creature that has perceived nobody hears them when the noise has no more than EAR feet
     to walk to it: sound goes where the air goes, round corners and through open doors, not through rock or walls. No distance is in the rules for this; EAR is a FIRST GUESS. */
  function hearsIt(i) { if (st.din < 0 || !awake(i)) return false; if (dinOf !== st.din) { dinOf = st.din; dinWay = reach(st.cells, st.segs ?? [], [st.din]); } return dinWay[st.y[i] * W + st.x[i]] * 5 <= (wild(i) ? EAR_WILD : EAR); }
  /* A beast or a mindless thing that belongs to nobody (no creature with a mind on its side is alive) does not cross a ruin to a far noise as a band's dog would: only a noise next door (EAR_WILD feet to walk, a FIRST GUESS) draws it. */
  function wild(i) { const m = st.card[i].mind; if (m !== "animal" && m !== "mindless") return false; for (let j = 0; j < st.n; j++) if (st.side[j] === st.side[i] && !st.dead[j] && st.card[j].mind !== "animal" && st.card[j].mind !== "mindless") return false; return true; }
  /* GATHERING FIRST (a scenario's setting `gathers`). Those who only hear the fight and follow a leader do not run at the noise one by one: they make for their leader, and go on together
     when half of those who are coming stand by him (within NEAR feet), or GATHER rounds after the first noise, whichever is first. The leader waits for them that long. An animal or a mindless thing,
     and anybody whose leader is down or not there, goes straight to the noise. -1: it waits where it is. GATHER and NEAR are FIRST GUESSES. */
  /* THE KILL GROUND (a scenario's setting `holds`; a TRIAL). The lair does not go out to the noise and does not die at its posts one by one: everybody with a mind falls back to its leader's room and stands where it can see
     the way the foes must come in by, far enough off to shoot first. D: the square the foes were heard or seen at. Each one's square, or null when there is no leader or no way. Worked out once a fight: the band's drill, not a creature's guess. */
  function ground(D) {
    const b = boss; if (b < 0 || st.dead[b] || st.out[b] || absent[b] || D < 0) return null; const segs_ = st.segs ?? [], L = st.y[b] * W + st.x[b], fromL = reach(st.cells, segs_, [L]); if (fromL[D] >= 999) return null;
    let P = D; while (fromL[P] > KILL.out) { const x = P % W, y = (P - x) / W; let n = -1; for (let w = 0; w < 8; w++) { const u = x + DX[w], v = y + DY[w]; if (u < 0 || v < 0 || u >= W || v >= H) continue; const q = v * W + u; if (fromL[q] < fromL[P] && (n < 0 || fromL[q] < fromL[n])) n = q; } if (n < 0) break; P = n; }
    const fromP = reach(st.cells, segs_, [P]), px = P % W + .5, py = (P - P % W) / W + .5, list = [];
    for (let q = 0; q < CELLS; q++) { if (st.cells[q] > HARD || fromL[q] > KILL.room || fromP[q] < KILL.near || fromP[q] > KILL.far) continue; const x = q % W, y = (q - x) / W; if (!open(x + .5, y + .5, px, py)) continue; list.push([Math.abs(fromP[q] - KILL.best) + (st.cells[q] === HARD ? .5 : 0), q]); }
    list.sort((a, c) => a[0] - c[0] || a[1] - c[1]); const at = new Int16Array(MAX).fill(-1); let k = 0; for (let j = 0; j < st.n && k < list.length; j++) if (st.side[j] === st.side[b] && !st.dead[j] && !absent[j] && st.card[j].mind !== "mindless") at[j] = list[k++][1]; at.way = P; return at;
  }
  function muster(i) {
    if (holds) { standAt ??= ground(st.din); if (standAt && standAt[i] >= 0) return standAt[i]; }
    if (dinFirst < 0) dinFirst = st.round; const b = boss, c = st.card[i]; if (b < 0 || st.dead[b] || st.out[b] || absent[b] || c.mind === "animal" || c.mind === "mindless" || !["loose", "trained", "drilled"].includes(c.discipline)) return st.din;
    const by = j => gapFt(st.x[j], st.y[j], 1, st.x[b], st.y[b], 1) <= NEAR; let n = 0, all = 0; for (let j = 0; j < st.n; j++) if (j !== b && st.side[j] === st.side[b] && !st.dead[j] && !st.out[j] && !absent[j] && awake(j) && !atPost?.[j] && st.card[j].mind !== "animal" && st.card[j].mind !== "mindless") { all++; if (by(j)) n++; }
    const goes = !holds && (2 * n >= all || st.round >= dinFirst + GATHER);   /* `holds`: they never go out to the noise; whoever wants them comes to their ground */ if (goes && (i === b ? !atPost?.[b] : by(i) || atPost?.[b] || st.round >= dinFirst + GATHER)) return st.din; if (holds && atPost?.[b]) return st.din; return i === b ? -1 : by(i) ? -1 : st.y[b] * W + st.x[b];
  }
  /* --natures. The post: the guarded square of the setting when it stands within its reach, else its own spot; the packet says it in the notes, as a GM would write it there. The leader: the module's guess, told to the banded (bands.mjs: band.leader) */
  function prepare(set) {
    const g = set.setting?.guard ?? null; ways = set.setting?.exit?.at ?? NONE; const S = set.setting?.help ?? null, here = i => !absent[i], on = set.cards.filter((o, k) => !o.role && here(k)).length; help = S && { at: new Set(S.at), who: S.who, rounds: S.rounds, called: false, due: 0, came: false }; boss = leaderOf(set.cards, here); if (boss >= 0 && !set.cards.some((c, i) => i !== boss && here(i) && !c.role && ["loose", "trained", "drilled"].includes(c.discipline))) boss = -1;
    if (bands) { band = newBand(set); boss = band?.base ?? -1; }
    chief = boss >= 0 && !set.cards.some((c, i) => i !== boss && here(i) && !c.role && c.level >= set.cards[boss].level); set.cards.forEach((c, i) => { if (!c.nature) { if (!c.role && c.mind !== "mindless" && !c.construct) moods[i] = newWill(null, on - 1); return; } let post = null; if (atPost ? atPost[i] || c.mind === "mindless" && c.nature.post.is /* a mindless guard no scenario gave a post guards the spot it stands on */ : c.nature.post.is) {   /* a scenario says who stands at a post; else its nature does */ const feet = atPost && typeof atPost[i] === "number" ? atPost[i] : natureFeet(c), [hx, hy] = set.at[i], at = g && gapFt(g.at % W, Math.floor(g.at / W), 1, hx, hy, 1) <= feet; post = at ? { x: g.at % W, y: Math.floor(g.at / W), feet, hx, hy } : { x: hx, y: hy, feet, hx, hy }; if (atPost?.[i]) post.told = true; } wills[i] = newWill(post, on - 1); });
    if (mistakes) set.cards.forEach((c, i) => { if (own_(i)) own_(i).mk = newErrs(); });
    set.cards.forEach((c, i) => { const w = own_(i); if (!w) return; w.den = !!g && gapFt(g.at % W, Math.floor(g.at / W), 1, ...set.at[i], c.side) <= NEAR_DEN && here(i); if (help) w.helpAt = help.at; /* its own place: it knows that the others are there, and which way */ else if (set.setting?.help === null) w.nobody = 1; /* ... or that there is nobody */ });
  }
  /* what its packet and its notebook hold that only a nature asks for. The ways out: those on the ground its packet shows, and those it has seen before (the live map's edge is one everywhere; here only where the setting says so) */
  function told(i, p) {
    const w = own_(i); w.leads = band ? !!band.mem[i] && band.mem[i].follows === i : chief && p.band?.leader === "you"; const [x0, y0] = p.ground.from, h = p.ground.rows.length, l = p.ground.rows[0].length; for (const q of ways) { const x = q % W, y = (q - x) / W; if (home || x >= x0 && y >= y0 && x < x0 + l && y < y0 + h) w.exits.add(q); }   /* R4a, `home`: a scenario is where they live or stand guard: they know its ways out without having to see them */
    w.gear.fill(0); for (const o of p.perceived) if (o.gear) w.gear[idOf(o.label)] = o.gear.filter(g => !WORN.includes(g)).length; if (band) { const mine = !!band.mem[i]; w.boss = chief && mine && i !== boss ? boss : -1;   /* whose fall shakes it: the leader it came with, also once another leads */ w.led = mine && !!p.band?.leader; if (w.mk) w.mk.leads = false; } else { w.boss = chief && p.band?.leader && p.band.leader !== "you" ? idOf(p.band.leader) : -1; if (w.mk) w.mk.leads = chief && p.band?.leader === "you"; } w.hurts = noted(i).lines.filter(n => n.k === "hurt").map(n => ({ by: n.a ? idOf(n.a) : -1, s: n.s, at: n.at })).sort((a, b) => a.at - b.at); return w;
  }
  const own_ = i => wills[i] ?? moods[i] ?? null;
  /* WHOM OF ITS SIDE IT KNOWS TO BE LOST (down, yielded or gone): it saw that or sees the body; whoever left, it knows only if it perceived the place at once; or it was told. Everybody else, out of sight or not, is as good as standing to it */
  const mindOf_ = i => own_(i) ?? (nobodys[i] ??= { lost: new Int8Array(MAX), missed: new Int8Array(MAX) }), lostTo = i => mindOf_(i).lost;
  function learn(i) { if (!awake(i)) return; const { lost: l, missed } = mindOf_(i); for (let j = 0; j < st.n; j++) { if (j === i || !st.side[j] || absent[j]) continue; const fine = up(j) && !st.gave[j] && !st.away[j]; if (fine === !l[j]) continue; if (st.away[j]) { if (missed[j]) continue; missed[j] = 1; } if (senses(i, j)) l[j] = fine ? 0 : 1; } }
  /* as its turn begins, one who follows a leader calls out to those of its kind of company who understand it and whom a sound from it reaches (the module's rule for an order: orders.mjs, hearing; it names no distance) */
  const FOLLOWERS = ["loose", "trained", "drilled"], speaks = (i, j) => FOLLOWERS.includes(st.card[j].discipline) && awake(j) && st.card[i].langs.some(l => st.card[j].langs.includes(l)) && (open(st.x[i] + st.sz[i] / 2, st.y[i] + st.sz[i] / 2, st.x[j] + st.sz[j] / 2, st.y[j] + st.sz[j] / 2));
  const pass = (i, j) => { const l = lostTo(i), m = lostTo(j); for (let k = 0; k < st.n; k++) if (l[k] && k !== j) m[k] = 1; };
  function calls(i) { if (!awake(i) || st.gave[i] || !FOLLOWERS.includes(st.card[i].discipline) || !lostTo(i).includes(1)) return; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && speaks(i, j)) pass(i, j); }
  const knowsLost = (j, k) => lostTo(j)[k] === 1;
  /* fear (fear.mjs): what each perceives as it happens. Asked before the blow is taken off. A friend falls: how far off, by whom, whether it was hardly hurt before, whether it was the one they looked to or stood a size over the rest. One's own wounds; and one's own blow that brings a foe down */
  const whole = t => st.hp[t] >= .5 * st.mx[t], biggest = t => { for (let j = 0; j < st.n; j++) if (j !== t && st.side[j] && !absent[j] && st.rk[j] >= st.rk[t]) return false; return true; };
  function dreads(t, by_, n, kind) {
    if (st.side[t] && by_ >= 0 && !st.side[by_] && !fixedOf(st.card[t]).rung) from_[t] = senses(t, by_) ? -1 : st.y[by_] * W + st.x[by_];
    const falls = up(t) && n >= st.hp[t]; if (!st.side[t]) { if (falls && by_ >= 0 && own_(by_)) own_(by_).dread.push({ k: "felled" }); return; }
    if (!falls) { if (own_(t) && awake(t) && !kind) own_(t).dread.push({ k: "struck", by: by_, share: n / st.mx[t] }); return; }
    for (let w = 0; w < st.n; w++) if (w !== t && st.side[w] && !absent[w] && own_(w) && awake(w) && !st.gave[w] && quailsOf(st.card[w]).by && senses(w, t)) own_(w).dread.push({ k: "fell", by: by_ >= 0 && senses(w, by_) ? by_ : -1, far: gap(w, t), whole: whole(t), chief: chief && t === boss || biggest(t) });
  }
  const from_ = new Int32Array(MAX) /* N8g: where the harm came from that a mindless one took from somebody it doesn't perceive (-1: none). It keeps no notebook, but it goes that way until it is there or somebody stands before it */;
  const memory = {
    begin(set) { atPost = set.setting?.posts ?? null;   /* before the wills are made */ absent.fill(0); from_.fill(-1); for (const i of set.setting?.help?.who ?? []) absent[i] = 1; help = null; took = []; came = []; fresh = []; found = []; withHelp.fill(0); books = Array.from({ length: st.n }, () => ({})); seenAt = Array.from({ length: st.n }, () => ({})); labels = []; clock = nE = nM = 0; playing = -1; turnAt.fill(0); turnWas.fill(0); met.fill(0); bumped.fill(0); silent.fill(0); nobodys = []; for (let i = 0; i < st.n; i++) { learnt[i] = null; ownMark[i] = -1; ownHit[i].t = -1; ownHit[i].at = 0; words[i] = null; } stale.fill(1); wills = []; moods = []; ways = NONE; boss = -1; band = null; if (natures) prepare(set); start = set.setting?.start ?? "alert"; ears = !!set.setting?.hears; rally = !!set.setting?.gathers; holds = !!set.setting?.holds; standAt = null; home = !!set.scenario; dinOf = -1; dinWay = null; dinFirst = -1; starts = set.setting?.starts ?? null; atPost = set.setting?.posts ?? null; groundFor = set.map; segs = null; grounds.clear(); for (let q = 0; q < CELLS; q++) { model.blocked[q] = st.cells[q] >= TRUNK ? 1 : 0; model.costs[q] = st.cells[q] === HARD ? 1 : 0; } },
    turn(i) { if (natures) { for (let j = 0; j < st.n; j++) if (st.side[j]) learn(j); if (st.side[i]) calls(i); } if (band) { const f = settle(band, knowsLost); if (f) leadsNow(...f); } if (playing >= 0 && own_(playing)?.mk && !st.dead[playing]) stood(playing, own_(playing).mk, senses); playing = i; clock++; if (st.solid || clock === 1) for (let j = 0; j < st.n; j++) look(j); if (st.round <= 1) for (let j = 0; j < st.n; j++) if (st.side[j] && awake(j) && senses(j, i)) met[j * MAX + i] = 1; turnWas[i] = turnAt[i]; turnAt[i] = clock; stale[i] = 1; },
    hurt(t, by_, n, kind) { if (natures) dreads(t, by_, n, kind); if (by_ >= 0 && !kind && st.side[t] !== st.side[by_] && own_(by_)) own_(by_).worked = 1; if (!st.side[t]) return; tell({ kind: "damage", target: t, actor: by_ < 0 || kind ? null : labelOf(by_), amount: n, max: st.mx[t], types: [], iwr: [], ...(kind ? { persistent: kind } : by_ < 0 ? { sure: false } : {}) }, [t], by_, t); },
    attack(a, t, degree) { if (degree === 3 && own_(t) && awake(t) && st.side[a] !== st.side[t]) own_(t).dread.push({ k: "crit", by: a }); if (own_(a)) own_(a).tried = 1; if (wills[t]?.post) wills[t].attacked = 1; if (!st.side[a]) return; if (degree >= 2) { ownHit[a].t = t; ownHit[a].at = clock + 1; } tell({ kind: "attack", actor: a, target: t, degree }, side(1), a, t); },
    did(kind, a) { if (!st.side[a]) tell({ kind, actor: a }, side(1), a, -1); },
    saved(a, t, item) { if (own_(a)) own_(a).tried = 1; if (own_(a)?.mk && !st.side[t] && senses(a, t)) own_(a).mk.shrugs.push([t, item, st.round]); if (st.side[a] && !st.side[t]) tell({ kind: "saved", actor: a, target: t, item }, [a], a, t); },
    cast(a, t, s) { if (AIMED && t >= 0 && st.side[a] !== st.side[t] && wills[t]?.post) wills[t].attacked = 1;   /* a spell at it is an attack on it, whether it does anything or not: a suit of armor stood for twenty rounds under a wizard's frost, for only blows and lost health counted (2026-12-30, the second reader) */
      if (st.side[a]) return memory.deed(a, `cast ${s.name}`, t); tell({ kind: "cast", actor: a, slug: s.spell?.slug ?? null, words: spellWords({ traits: s.traits, area: s.size ? { type: s.type, value: s.size } : null, attack: s.res === undefined && s.type === undefined && !!s.parts, save: s.save ?? null }) }, side(1), a, t); },
    healed(t, a) { if (!st.side[a]) tell({ kind: "heal", actor: a, target: t }, side(1), a, t); },
    deed(a, pre, t = -1) { if (st.side[a]) tell({ kind: "deed", actor: a, target: t < 0 ? undefined : t, pre, hasTarget: t >= 0 }, side(1).filter(w => w !== a), a, t); },
    /** i is about to leave the map on its own feet: what becomes of it (AFTER, brain.table.mjs, or its nature's own word)? { how, rounds, help: the others are fetched, back: it comes with them }. */
    leaves(i) {
      const w = own_(i); if (!w || !st.side[i]) return null; mark(i, "afterFleeing"); const kind = afterOf(st.card[i], { fed: w.fed || w.meal >= 0, den: w.den }), sent = w.intent === INTENT.FETCH, ordered = !sent && w.cause === CAUSE.ORDER, calls = sent || ordered && w.forHelp, back = calls && st.hp[i] / st.mx[i] > FLIGHT.late /* one at 15% or less has had enough: it sends them and stays away */; let how = calls ? "fetches others" : ordered || w.returned && kind === "comes back when it can" || w.wentBack && kind !== "lurks and follows" ? "gone for good" /* they go together; and nobody comes back twice, nor fetches others once it has come and turned back */ : kind;
      if (how === "fetches others") { if (calls && help?.called && !help.came) return { how: back ? how : "gone for good", rounds: Math.max(1, help.due - st.round), help: false, back }; /* the others are on their way: it comes with them */ if (!w.forHelp || !help || help.called) return { how: help ? how : "gone for good" /* nobody there */, rounds: 0 }; help.called = true; help.due = st.round + help.rounds; took[i] = { seen: structuredClone(seenAt[i]), lost: lostTo(i).slice(), exits: new Set(w.exits) }; return { how, rounds: help.rounds, help: true, back }; }
      return { how, rounds: how === "comes back when it can" ? BACK.rounds : 0 };
    },
    /** i is on the map, fetched by `from`, or (from: -1) back again. Whoever comes calls out, so its side knows. Help knows of the heroes what the runner knew when it left, and nothing else. */
    arrives(i, from, how = from < 0 ? 1 : 0) {
      const w = own_(i), new_ = absent[i] === 1; absent[i] = 0; const mine = side(1).filter(j => j !== i && !absent[j] && !st.away[j]);
      if (new_) { help.came = true; came[i] = from; const t = took[from]; seenAt[i] = structuredClone(t.seen); const m = mindOf_(i); m.lost.set(t.lost); m.lost[i] = 0; if (w) { w.exits = new Set(t.exits); w.before = t.lost.reduce((a, v, j) => a + (v && j !== i ? 1 : 0), 0); w.began = w.pals = mine.filter(j => !t.lost[j]).length; w.helpAt = null; w.nobody = 1; } if (band) joins(band, i); }
      else if (w) { w.returned = true; w.intent = INTENT.NONE; w.cause = 0; w.forHelp = false; w.happened.length = 0; w.hp = st.hp[i]; w.turnHp = -1; w.prize = w.aim = w.meal = -1; w.clung = w.stood = -1; w.runner = -1; if (help?.called) { w.helpAt = null; w.nobody = 1; } if (help && band?.mem[i]) band.mem[i].standing = { jobs: {} }; /* the call to go to the others is done with */ }
      /* it looks round for itself now (think): who left while it was away it may miss as well as anybody */
      if (natures) { if (how !== 1) withHelp[i] = 1; mindOf_(i).missed.fill(0); if (w) w.came = { how, all: 0 }; else fresh[i] = how; }
      for (const j of mine) { const m = mindOf_(j); m.missed[i] = m.lost[i] = 0; const o = own_(j); if (!o) continue; if (new_) { o.began++; o.pals++; o.helpAt = null; o.nobody = 1; /* they are here: nobody is left to fetch */ } if (o.runner === i || o.runner === from) o.runner = -1; }
    },
    /** A step it had planned couldn't be made. Was that because of something it didn't know: somebody in the way, ground it hadn't seen? Then it knows now, and thinks again. False: it knew all there was, so its mind chose what the rules forbid. */
    stumbles(i) {
      const kind = st.pk[0], g = learnt[i] ??= new Uint8Array(CELLS), at = groundOf(st.x[i], st.y[i]).cells; let any = false; const n = st.sz[i], look_ = (x, y) => { for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { if (u < 0 || v < 0 || u >= W || v >= H) continue; const q = v * W + u; if (st.cells[q] !== (at[q] || g[q])) { g[q] = st.cells[q]; any = true; } for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && !st.dead[j] && u >= st.x[j] && u < st.x[j] + st.sz[j] && v >= st.y[j] && v < st.y[j] + st.sz[j] && !senses(i, j)) { bumped[i * MAX + j] = st.turns + 1; any = true; } else if (st.side[j] !== st.side[i] && silent[i * MAX + j] && up(j) && u >= st.x[j] && u < st.x[j] + st.sz[j] && v >= st.y[j] && v < st.y[j] + st.sz[j]) { silent[i * MAX + j] = 0; any = true; } } };
      if (kind === DO.STRIDE || kind === DO.STEP || kind === DO.CRAWL || kind === DO.FLY) { for (let k = 0; k < st.pl[0]; k++) { const q = st.path[st.ps[0] + k], x = q % W, y = (q - x) / W; look_(x, y); if (k) { const p = st.path[st.ps[0] + k - 1], a = p % W, b = (p - a) / W; look_(a, y); look_(x, b); } } }
      else { let x1 = st.x[i], y1 = st.y[i]; if (kind === DO.AREA) { const T = st.card[i].areas[st.pa[0]].type; if (["one", "mend", "boon"].includes(T)) { x1 = st.x[st.pb[0]]; y1 = st.y[st.pb[0]]; } else { x1 = st.pb[0] % 32; y1 = Math.floor(st.pb[0] / 32); } } else if (kind === DO.STRIKE) { x1 = st.x[st.pb[0]]; y1 = st.y[st.pb[0]]; } else if (kind === DO.TRAMPLE) { const d = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]][st.pa[0]]; x1 += d[0] * st.pb[0]; y1 += d[1] * st.pb[0]; }
        for (let y = Math.min(st.y[i], y1) - 1; y <= Math.max(st.y[i], y1) + 1; y++) for (let x = Math.min(st.x[i], x1) - 1; x <= Math.max(st.x[i], x1) + 1; x++) look_(x, y); }
      const t = AT_A.has(kind) ? st.pa[0] : AT_B.has(kind) ? st.pb[0] : -1; if (t >= 0 && st.side[t] !== st.side[i] && st.out[t] && !silent[i * MAX + t] && !perceive(i, t).looks) { silent[i * MAX + t] = 1; any = true; }
      if (st.cv[C.FLEEING * MAX + i]) for (let e = 0; e < st.efN; e++) { const j = st.efSrc[e]; if (st.efWho[e] === i && st.efKind[e] === C.FLEEING && j >= 0 && !st.dead[j] && !senses(i, j)) { bumped[i * MAX + j] = st.turns + 1; any = true; } }
      return any;
    }
  };

  /* ---- the packet ---- */
  const CONDS = [];
  /* what is on it that the module's list lets show (perceive.mjs: VISIBLE_CONDITIONS) */
  function conditionsOn(j) { CONDS.length = 0; if (st.prone[j]) CONDS.push("prone"); if (st.out[j] || st.nap[j]) CONDS.push("unconscious"); if (st.dying[j]) CONDS.push("dying"); if (st.held[j]) CONDS.push(st.held[j] === 2 ? "restrained" : "grabbed"); if (st.cv[C.IMMOBILIZED * MAX + j]) CONDS.push("immobilized"); if (st.cv[C.PARALYZED * MAX + j]) CONDS.push("paralyzed"); if (st.cv[C.FLEEING * MAX + j]) CONDS.push("fleeing"); return CONDS.length ? visibleConditions(CONDS) : NONE; }
  const NAME = ["frightened", "sickened", "clumsy", "enfeebled", "stupefied", "drained", "slowed", "stunned", "off-guard", "immobilized", "fleeing", "dazzled", "paralyzed", "fatigued"];
  const wordFor = j => healthWord({ value: st.hp[j], max: st.mx[j] }, WORDS, { dead: st.dead[j] === 1 });
  /* the notebook, in the module's words and as the lines behind them: worked out again only when something was written or its turn has changed */
  function noted(i) {
    if (!stale[i] && words[i]) return words[i]; const f = fixedOf(st.card[i]), since = playing === i ? turnWas[i] : turnAt[i], tally = { started: 0, standing: 0, down: 0, fled: 0, yielded: 0 }; for (let j = 0; j < st.n; j++) if (st.side[j] === st.side[i] && !absent[j]) { tally.started++; if (st.away[j]) tally.fled++; else if (st.dead[j]) tally.down++; else if (st.gave[j]) tally.yielded++; else tally.standing++; }
    const b = books[i]; stale[i] = 0; if (!f.rung) return words[i] = { words: null, lines: NONE, deeds: NONE }; const r = render(b, { rung: f.rung, since });
    return words[i] = { words: forPacket(b, { rung: f.rung, since, side: tally, shares: f.shares, forms: IT }), lines: r.remembers.flatMap(x => x.keys.map(k => b[k])), deeds: f.shares ? r.allies.flatMap(x => x.keys.slice(-2)).sort().map(k => b[k]) : NONE };
  }
  function packet(i) {
    const c = st.card[i], f = fixedOf(c), others = [], allies = [], own = labelOf(i);
    for (let j = 0; j < st.n; j++) { if (j === i || st.dead[j]) continue; if (st.side[j] === st.side[i]) { allies.push({ label: labelOf(j), name: st.card[j].name, square: [st.x[j], st.y[j]], ...(st.z[j] ? { height: 5 * st.z[j] } : {}), healthWord: wordFor(j), ...being(st.card[j]), conditions: conditionsOn(j), ...(st.gave[j] ? { yielded: true } : {}) }); continue; }
      const s = perceive(i, j), sensed = canTarget(s.state); if (!sensed && !seenAt[i][j]) continue;
      others.push({ id: j, state: s.state, label: labelOf(j), square: [st.x[j], st.y[j]], ...(st.z[j] ? { height: 5 * st.z[j] } : {}), size: st.card[j].size, distance: gap(i, j), ...(s.looks ? { gear: st.raised[j] ? [st.raised[j] === 2 ? "magical shield (raised)" : "shield (raised)"] : NONE, ...(natures && st.card[i].nature ? { gear: gearOf(j) } : {}), ...(mistakes && st.card[j].wears ? { gear: [...(natures && st.card[i].nature ? gearOf(j) : st.raised[j] ? ["shield (raised)"] : NONE), st.card[j].wears] } : {}), conditions: conditionsOn(j), healthWord: wordFor(j) } : { gear: NONE, conditions: NONE }), ...being(st.card[j]), cover: sensed ? ["none", "lesser", "standard"][coverOf(i, st.x[i], st.y[i], j)] : "none", ...(st.gave[j] ? { yielded: true } : {}) }); }
    const conditions = [...conditionsOn(i)]; for (let k = 0; k < NAME.length; k++) { const v = st.cv[k * MAX + i]; if (v && k !== C.IMMOBILIZED && k !== C.PARALYZED && k !== C.FLEEING) conditions.push(k === C.OFFGUARD || k === C.DAZZLED || k === C.FATIGUED ? NAME[k] : `${NAME[k]} ${v}`); } const g = holderIn(i), from = fleeFrom(i);
    const B = band ? packetParts(band, i, labelOf, idOf, l => others.some(o => o.label === l)) : null;
    return packetOf({ you: { label: own, name: c.name, square: [st.x[i], st.y[i]], ...(st.z[i] ? { height: 5 * st.z[i] } : {}), size: c.size, nextDiagonal: st.diag ? 10 : 5, actionsLeft: st.left, attacksMade: st.attacks, hp: `${st.hp[i]}/${st.mx[i]}`, speed: c.speed, conditions, ...(from >= 0 ? { fleeing: { from: canTarget(perceive(i, from).state) ? labelOf(from) : null } } : {}), ...(g >= 0 ? { heldBy: labelOf(g) } : {}), ...f.you },
      mind: (starts?.[i] ?? start) === "alert" && !wills[i]?.post ? f.mind : { ...f.mind, ...(wills[i]?.post ? { notes: `${f.mind.notes ?? ""} Its post: ${wills[i].post.feet} feet round [${wills[i].post.x}, ${wills[i].post.y}].`.trim() } : {}), ...((starts?.[i] ?? start) === "alert" ? {} : { started: startWords(starts?.[i] ?? start, IT, { asleepNow: st.nap[i] === 1 }) }) }, ...(band ? B ?? {} : natures && boss >= 0 && ["loose", "trained", "drilled"].includes(c.discipline) ? { band: { leader: boss === i ? "you" : labelOf(boss) } } : {}), notebook: noted(i).words, round: st.round, memory: seenAt[i], ground: groundOf(st.x[i], st.y[i]).block, allies, others });
  }
  const holderIn = i => { if (st.held[i]) for (let g = 0; g < st.n; g++) if (st.hold[i * MAX + g]) return g; return -1; }, fleeFrom = i => { for (let e = 0; e < st.efN; e++) if (st.efWho[e] === i && st.efKind[e] === C.FLEEING) return st.efSrc[e]; return -1; };

  /* ---- and back: the fight as it knows it ---- */
  const squares = (n, x, y, f) => { for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) f(v * W + u); };
  function place(j) { const n = K.sz[j]; if (K.z[j]) return; /* in the air it takes up nothing on the ground */ if (K.sl[j]) { K.slips++; squares(n, K.x[j], K.y[j], q => { K.slip[q] = j; }); } else if (K.out[j]) squares(n, K.x[j], K.y[j], q => { if (K.low[q] < 0 || K.rk[K.low[q]] < K.rk[j]) K.low[q] = j; }); else squares(n, K.x[j], K.y[j], q => { if (K.occ[q] < 0 || !K.prone[j]) K.occ[q] = j; }); }
  const AIMED = !!process.env.SIM_LAYERS;
  /** Fills K for i out of its packet, its notebook and its own card and state. */
  function known(i, p = packet(i)) {
    const c = st.card[i], book = noted(i), w = GUESS[c.mind];
    for (const k of OWN) K[k].fill(0); K.dead.fill(1); K.bears.fill(-1); K.borne.fill(-1); K.prey.fill(-1); for (let j = 0; j < st.n; j++) { K.side[j] = st.side[j]; K.pers[j] = NONE; K.ills[j] = NONE; K.x[j] = K.y[j] = -9; K.sz[j] = 1; K.rk[j] = 2; } for (const k of OWN) K[k][i] = st[k][i]; K.pers[i] = st.pers[i]; K.ills[i] = st.ills[i];
    for (const [k, n] of [["load", STRIKES], ["stock", STRIKES], ["areaAt", AREAS], ["uses", POOLS]]) { const a = K[k], b = st[k]; for (let z = i * n; z < (i + 1) * n; z++) a[z] = b[z]; }
    K.occ.fill(-1); K.low.fill(-1); K.slip.fill(-1); K.slips = 0; K.cv.fill(0); K.hold.fill(0); K.holdLeft.fill(0); K.holdBy.fill(0); K.demo.fill(0); K.order.fill(-1); K.order[st.cur] = st.order[st.cur]; K.focus.fill(-1); K.mark.fill(-1); ACMORE.fill(0); SAVEMORE.fill(0);
    for (let j = 0; j < st.n; j++) { K.demo[j * MAX + i] = st.demo[j * MAX + i]; for (const q of [j * MAX + i, i * MAX + j]) if (st.hold[q]) { K.hold[q] = st.hold[q]; K.holdLeft[q] = st.holdLeft[q]; K.holdBy[q] = st.holdBy[q]; } } for (let q = i; q < K.cv.length; q += MAX) K.cv[q] = st.cv[q];
    /* what is on it, and what it has put on others */
    let e = 0; for (let z = 0; z < st.efN; z++) if (st.efWho[z] === i || st.efSrc[z] === i) { for (const k of ["efWho", "efKind", "efVal", "efSrc", "efLeft", "efAt", "efDc", "efEnd", "efTag"]) K[k][e] = st[k][z]; const q = st.efKind[z] * MAX + st.efWho[z]; if (st.efWho[z] !== i && st.efVal[z] > K.cv[q]) K.cv[q] = st.efVal[z]; e++; } K.efN = e;
    const g = groundOf(...p.you.square), more = learnt[i]; if (home) { K.cells.set(st.cells); K.solid = st.solid; }   /* R4b: at home it knows the whole place, rock and floor, not only what lies about it */ else if (more) { K.solid = false; for (let q = 0; q < CELLS; q++) if ((K.cells[q] = g.cells[q] || more[q]) === SOLID) K.solid = true; } else { K.cells.set(g.cells); K.solid = g.solid; }
    const show = (j, o) => { K.x[j] = o.square[0]; K.y[j] = o.square[1]; K.z[j] = (o.height ?? 0) / 5; K.dead[j] = 0; for (const s of o.conditions ?? NONE) if (s === "prone") K.prone[j] = 1; else if (s === "unconscious") { if (o.healthWord === "Down" || o.label[0] === "E") K.out[j] = 1; else K.nap[j] = 1; } else if (s === "grabbed") K.held[j] = Math.max(K.held[j], 1); else if (s === "restrained") K.held[j] = 2; else if (s === "immobilized") K.cv[C.IMMOBILIZED * MAX + j] = 1; else if (s === "paralyzed") K.cv[C.PARALYZED * MAX + j] = 1; else if (s === "fleeing") K.cv[C.FLEEING * MAX + j] = 1; if (o.yielded) K.gave[j] = 1; };
    K.card.length = 0; for (let j = 0; j < st.n; j++) K.card.push(j === i ? c : null);
    const share = o => o.healthWord ? SHARE[o.healthWord] ?? 0 : EIGHTHS;   /* one it only hears looks as good as unhurt */
    const casts_ = new Set(), heals_ = new Set(), reacts = new Map(); for (const l of book.lines) if (l.k === "heal") heals_.add(l.a); else if (l.k === "cast") casts_.add(l.a); else if (l.k === "reactive" || l.k === "block") { const r = reacts.get(l.a) ?? { shown: false, at: 0 }; if (l.k === "reactive") r.shown = true; r.at = Math.max(r.at, l.at); reacts.set(l.a, r); }
    for (const o of p.perceived) { const j = idOf(o.label), sz = SIZE[o.size] ?? SIZE.med; K.sz[j] = sz[0]; K.rk[j] = sz[1]; show(j, o); K.mx[j] = EIGHTHS; K.hp[j] = share(o); const r = reacts.get(o.label), reach = o.state === "hidden" ? 5 : Math.max(0, st.card[j].reach);   /* its weapon's reach: "what shows" (flankFor in fight.mjs) */
      if (r?.shown) K.seen[j] = 1; K.react[j] = r && r.at > turnAt[i] ? 0 : 1; if (o.healthWord) silent[i * MAX + j] = 0; else if (sparesDown(i) ? st.out[j] : silent[i * MAX + j] /* the owner's rule holds in the dark too: one that can't see its foe went down is told, or it would go on striking; and told when that foe is up again */) K.out[j] = K.prone[j] = 1;   /* not seen, only heard or sensed (lifesense): that it is down it found out by touch, and keeps in mind (seed 9485 with --party-plan asked itself for ever) */
      K.acted[j] = st.round > 1 ? 1 : met[i * MAX + j]; const role = heals_.has(o.label) ? "healer" : casts_.has(o.label) ? "caster" : null, card = foeCard(c.level, reach, role, !!r?.shown, o.gear?.find(g => WORN.includes(g)) ?? null); K.card[j] = guard ? strict(card, i, j) : card; }
    for (const o of p.allies) { const j = idOf(o.label), a = st.card[j], card = friendCard(c, a); show(j, o); K.sz[j] = a.side; K.rk[j] = a.rank; K.sl[j] = a.slips ? 1 : 0; const mx = c.hp; /* how much it can take is guessed by itself */ K.mx[j] = mx; K.hp[j] = Math.max(1, Math.round(mx * share(o) / EIGHTHS)); K.card[j] = guard ? strict(card, i, j) : card; }
    for (let j = 0; j < st.n; j++) if (!K.card[j]) { const card = foeCard(c.level, 5, null, false); K.card[j] = guard ? strict(card, i, j) : card; }
    for (const o of p.memory) { const j = idOf(o.label); K.x[j] = o.lastSeen[0]; K.y[j] = o.lastSeen[1]; }   /* where it was: it isn't there to be aimed at (dead to the mind), but one flees from there */
    for (let j = 0; j < st.n; j++) if (!K.dead[j]) place(j);
    /* what it makes of its misses: "It keeps missing E1", "E1 keeps shrugging off its ..." */
    if (w.missMore || w.savedMore) { const n = {}; for (const l of book.lines) if (l.k === "miss" || l.k === "saved") n[l.k + l.t] = (n[l.k + l.t] ?? 0) + 1; for (const [k, v] of Object.entries(n)) { const miss = k.startsWith("miss"), j = idOf(k.slice(miss ? 4 : 5)); if (j >= 0) (miss ? ACMORE : SAVEMORE)[j] = Math.min(w.moreMost, (v - 1) * (miss ? w.missMore : w.savedMore)); } }
    /* whom its friends are on: the last of their deeds it saw; its own last blow when that came later */
    let hit = ownHit[i].t, hitAt = ownHit[i].at, aim = -1; const fights = []; for (const l of book.deeds) { const m = /^(critically hit|hit|missed) (E\d+)$/.exec(l.w); if (/^(critically hit|hit|missed) /.test(l.w)) fights.push(idOf(l.a)); if (!m) continue; const t = idOf(m[2]); aim = t; if (m[1] !== "missed" && l.at > hitAt) { hit = t; hitAt = l.at; } }
    const s = st.side[i]; K.focus[s] = hit; K.mark[s] = aim >= 0 ? aim : ownMark[i]; SEEK.length = 0; for (const o of [...p.memory].sort((a, b) => b.round - a.round || gapFt(...p.you.square, 1, ...a.lastSeen, 1) - gapFt(...p.you.square, 1, ...b.lastSeen, 1))) SEEK.push(o.lastSeen[1] * W + o.lastSeen[0]); for (const j of fights.reverse()) if (j >= 0 && !K.dead[j]) SEEK.push(K.y[j] * W + K.x[j]); if (p.memory.length || book.lines.some(l => l.k === "hurt")) SEEK.push(-1); SEEK.heard = false; if (ears && hearsIt(i)) { const q = rally ? muster(i) : st.din; if (q >= 0) SEEK.push(q); SEEK.heard = true; }   /* R3a: also one that remembers where it last saw somebody: where it remembers first, then the noise */   /* it has perceived nobody yet, but the fight is within earshot: it knows where the noise comes from */ if (from_[i] >= 0) { if (from_[i] === st.y[i] * W + st.x[i] || p.perceived.some(o => o.conditions === undefined || !o.conditions.includes("unconscious"))) from_[i] = -1; else SEEK.unshift(from_[i]); }
    return K;
  }
  /* what the leader said, carried to those who hear it, and what a member made of the order it had: told before the turn is played */
  function spoken(i, b, tells) {
    if (b.given) { const o = b.given, k = partOf(o), t = b.t; carry(band, i, o); for (const [j, h] of band.heard) if (!h) pass(i, j); ordersNow(i, k === 0 ? t : k === 1 ? o.at[1] * W + o.at[0] : -1, k, k === 0 ? `everyone on ${nameOf(t)}` : orderWords(o, { fallBack: own_(i)?.helpAt ? "to the others" : "off the map" }), band.heard, HEAR_WHY); } if (b.broken) band.broken = true; const m = b.m; if (tells) heedsNow(i, m.how, m.why, HEED_WHY[m.why]); if (m.kept) { m.kept = false; keptNow(i); }
  }
  /* WHAT ONE FINDS WHO HAS JUST COME, as far as it perceives it: of its side, who still fights, who came with it, who lies there, has yielded or is gone; and its foes. For the words, and for "joins"; the weighing itself is intent.mjs's (doubts) */
  function looksRound(i, how) {
    const l = lostTo(i), o = { stand: 0, lie: 0, gave: 0, gone: 0, foes: 0, hurt: 0, down: 0 }; for (let j = 0; j < st.n; j++) { if (j === i || absent[j]) continue; if (st.side[j] !== st.side[i]) { if (K.dead[j]) continue; if (K.out[j]) o.down++; else { o.foes++; if (K.hp[j] / K.mx[j] < .5) o.hurt++; } } else if (l[j]) o[st.away[j] ? "gone" : up(j) && st.gave[j] ? "gave" : "lie"]++; else if (how === 1 || !withHelp[j]) o.stand++; }
    const rest = [o.lie && `${o.lie} lie there`, o.gave && `${o.gave} yielded`, o.gone && `${o.gone} gone`].filter(Boolean).join(", "), foes = [o.hurt && `${o.hurt} of them badly hurt`, o.down && `${o.down} more down`].filter(Boolean).join(", "); return { stand: o.stand, words: `${o.stand ? `${o.stand} of its side still fighting` : "none of its side standing"}${rest ? ` (${rest})` : ""}, and ${o.foes} foe${o.foes === 1 ? "" : "s"} on their feet${foes ? ` (${foes})` : ""}` };
  }
  function think(i) {
    if (!st.side[i]) return mind(i); if (natures) learn(i); if (band) band.given = null; const p = packet(i), w = own_(i) ? told(i, p) : null; if (w && w.runner >= 0 && lostTo(i)[w.runner] && !st.away[w.runner]) w.runner = -1; /* it saw that one fall: another may go */ known(i, p); const sight = band ? viewOf(band, i, idOf, lostTo(i)) : null; if (sight) sight.name = labelOf; if (w && w.boss >= 0 && st.card[w.boss].name === st.card[i].name) w.boss = -1;   /* one of its own kind is no leader to be afraid of */
    /* its first turn since it came: its own side is counted anew, as it finds it. One whose turn is fear's (fleeing) weighs it once it can */
    const how = st.cv[C.FLEEING * MAX + i] ? -1 : w ? w.came?.how ?? -1 : fresh[i] ?? -1, sees = how >= 0 ? looksRound(i, how) : null; if (sees && w) { let n = 0; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && !absent[j]) n++; w.began = w.pals = n; w.before = 0; w.came.stand = sees.stand; }
    if (holds && !standAt) { const o = p.perceived.find(o => o.square && !st.side[idOf(o.label)]); standAt = ground(st.din >= 0 ? st.din : o ? o.square[1] * W + o.square[0] : -1); } const stand = holds && standAt ? standAt[i] : -1;
    for (const k of NAMES) { REAL[k] = st[k]; st[k] = guard && LISTS[k] ? watched(k, K[k], i) : K[k]; } st.packet = true; st.acMore = ACMORE; st.saveMore = SAVEMORE; st.seek = SEEK; st.stand = stand; st.will = wills[i] ?? null; st.mood = moods[i] ?? null; const s = REAL.side[i], b = band?.mem[i] ? sight : null; let tells = false; if (b) st.band = b;
    try { mind(i); if (b) tells = reckon(i, w); } finally { ownMark[i] = K.mark[s]; for (const k of NAMES) st[k] = REAL[k]; st.packet = false; st.stand = -1; st.acMore = st.saveMore = st.seek = st.will = st.mood = st.band = null; if (w) { w.only = w.how = null; } }
    if (b) spoken(i, b, tells);
    if (sees) { const all = w?.came?.all ?? 0, what = w?.intent === INTENT.FLEE ? 2 : w?.intent === INTENT.YIELD ? 3 : sees.stand ? 0 : 1; if (w) { w.came = null; if (what === 2) w.wentBack = true; } else fresh[i] = -1; found[i] = { what: FINDS_WORDS[what], words: sees.words }; findsNow(i, what, how, sees.words, w?.broke ? -1 : w?.intent || INTENT.DOWN, all); }
    if (w && wills[i] && (w.news || w.post && !w.posted)) { intends(i, w.news ? w.intent : -1, w.cause, w.posted ? null : w.post); w.posted = true; }
    if (b && b.send >= 0) { const j = b.send, ok = send(band, i, j); b.send = -1; sendsNow(i, j, ok); }
    if (w?.told) { const [why, how] = w.told; w.told = null; if (how !== 1) for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && own_(j) && awake(j) && senses(j, i)) own_(j).runner = i; fetchesNow(i, why, how); }
    if (w?.broke) { breaksNow(i, w.intent, w.cause, w.broke, w.news && !!wills[i]); w.broke = 0; } if (w) w.news = false;
    if (w?.fear.tell.length) for (const [act, bits] of w.fear.tell.splice(0)) fearsNow(i, act, bits);
    if (w?.mk) for (const [k, how, text] of judged(i, w.mk)) errsNow(i, k, how, text);
  }
  return { think, memory, packet, known, senses, seen: i => Object.keys(seenAt[i]).map(Number), cameFor: i => came[i] ?? -1, found: i => found[i] ?? null, book: i => Object.values(books[i]), labelOf, band: () => band, keep: i => ownMark[i], back: (i, k) => { ownMark[i] = k; }, will: own_, keepWill: i => own_(i) ? structuredClone({ ...own_(i), only: null, how: null, bandThen: band }) : null, backWill: (i, w) => { if (w) { const { bandThen, ...own } = structuredClone(w); band = bandThen; (wills[i] ? wills : moods)[i] = own; } } };
}
