/* THE BAND'S SHARED FOCUS (--bands, step N7). The mould is the module's: docs/features/bands.md, orders.md and the Disciplines of minds.md; its own rules are called here, not copied (guessLeader, nextInLine, canOrder, orderLanguage, hearing, applyHeard, fallOutcome, orderWords, ordersForPacket).
     newBand(set)     who is a band and who leads it                                             settle(B)   as each turn begins: has the leader fallen, is one back
     commands(i)      the leader's one order of the round, out of what IT perceives              carry(B, i, order)   who hears it, on the engine's state
     heed(i, w, go)   a member's turn with the order it has heard, weighed by its Discipline      calledBack, bound     the call to fall back, and the Drilled who don't give up under orders
   The numbers are in brain.table.mjs (BANDS, BAND_KINDS, LEADS, HOLD, RETREAT), each beside its sentence.
   WHERE THE LINE-UPS LACK WHAT THE MODULE'S RULE NEEDS, and the stand-in:
     "A band exists only where it is named": nobody names one here, so all of a side who follow a leader (Loose, Trained, Drilled), two or more, are one band. No leader is marked and no second named: the module's guess for both.
     "If the leader falls" has no pick: each kind's nature says it, else its Discipline (BANDS.falls), and a mixed band goes by most of those who still stand, a tie to the firmer (as `reformsOnReturn` counts). "Plan stands", "Breaks and runs" and "Fights harder" are never picked: no card says so.
     No plan is written, so nothing binds before the first order. Only the leader knows of a guarded square, and must say "hold" aloud; "fall back" means off the map (no rally spot).
   NOT PLAYED: a kind's own job, "protect", "yield", the GM's box and her calls.
   HONEST: `commands` and `heed` run while `st` holds only what this creature knows (packet.mjs); `st.band` holds its own standing orders, whom it follows and, for the leader, who follows it. An order is data: a label, a square, or the call. */
import { C, DO, has, gap, mobOf, open, st, stuck, up } from "./engine.mjs";
import { grip, hard, keep, lay, looks, me, nearestHit, spare, strikeOf, strikes, used, weigh, worthOf } from "./brains.mjs";
import { BANDS, bandKind, FLIGHT, HOLD, KEEPS, LEADS, RETREAT, over } from "./brain.table.mjs";
import { CAUSE, INTENT } from "./intents.mjs";
import { err, seen, temperOf } from "./mistakes.mjs";
import { pullOf, shrugs } from "./layers.mjs";
import { quailsOf } from "./fear.mjs";
import { SEE, firm, goTo, knowsWay, reachesHelp, turning } from "./intent.mjs";
import { mark } from "./natures/marks.mjs";
import { gapFt } from "./rules.mjs";
import { W } from "./maps.mjs";
import { PLANNED, guessLeader, leaderFell } from "../../scripts/bands.mjs";
import { applyHeard, canOrder, fallOutcome, hearing, labelsIn, orderLanguage, orderWords, ordersForPacket } from "../../scripts/orders.mjs";

/** What came of an order a member had heard, each turn it stood; and why. */
export const HEED = ["ignores", "follows", "agrees", "can't"], IGNORES = 0, FOLLOWS = 1, AGREES = 2, CANT = 3;
export const HEED_WHY = ["it is badly hurt", "a better blow is to be had", "it has hold of someone", "its temper ran away with it", "it goes for whoever stung it", "it has tired of the order", "it gives up", "its blood is up", "it doesn't perceive that one", "it can't get at that one", "it is held fast, or runs in fear", "it knows no way out", "what it is about comes first", "it never gives ground", "it isn't hurt enough to leave"];
const [HURT, BETTER, HOLDS, TEMPER, STUNG, TIRED, QUITS, BLOOD, UNSEEN, REACH, FAST, NOWAY, OWN, NEVER, FIT] = HEED_WHY.keys();
/** Why a member didn't get an order, in the module's words (orders.mjs: hearing). 0: it did. */
export const HEAR_WHY = ["", "is down", "has yielded", "takes no spoken orders", "is unconscious", "doesn't understand the language", "is out of earshot (no sound reaches it from the leader)"];
export const PART = { ON: 0, HOLD: 1, BACK: 2 }, FALL = { NEXT: 0, APART: 1, BACK: 2 };
const partOf = o => o.part === "fallBack" ? PART.BACK : o.at ? PART.HOLD : PART.ON;

/* ---- who is a band, on the engine's state ---- */
const stands = j => up(j) && !st.gave[j];
const member = (B, j) => ({ id: j, level: st.card[j].level, speaks: st.card[j].langs.length > 0, discipline: B.mem[j].discipline, standing: stands(j) });
const fresh = c => ({ standing: { jobs: {} }, discipline: c.discipline, follows: -1 /* whom it takes for the leader, or -1 */, own: null /* the turn its own mind would have laid, where it follows an order instead: { plan, worth } */, turn: -1, how: -1, why: -1, told: -1, kept: false, called: false, sent: false /* its leader sends it for help */ });
/** A side's band, or null. mem: by creature, only for those who follow a leader: { standing (orders.mjs: applyHeard), discipline (Loose once the band has fallen apart), and what came of the order this turn }. */
export function newBand(set) {
  const off = set.setting?.help?.who ?? [], ids = set.cards.flatMap((c, j) => !c.role && PLANNED.includes(c.discipline) && !off.includes(j) ? [j] : []); if (ids.length < 2) return null; const mem = []; for (const j of ids) mem[j] = fresh(set.cards[j]);
  const base = guessLeader(ids.map(j => ({ id: j, level: set.cards[j].level, speaks: set.cards[j].langs.length > 0, discipline: set.cards[j].discipline }))), g = set.setting?.guard;
  for (const j of ids) mem[j].follows = base; return { ids, mem, base, falls: [] /* by who fell: what came of it */, leader: base, fell: null, last: null, given: null, heard: [], size: set.cards.filter((c, j) => !c.role && !off.includes(j)).length, guard: g ? [g.at % W, Math.floor(g.at / W)] : null, broken: false /* somebody has come to the place it was to hold */ };
}
/** One who was off the map and comes in as help: one more of the side, and of the band when it follows a leader. It looks to whoever leads now. */
export function joins(B, j) { B.size++; if (B.mem[j] || !PLANNED.includes(st.card[j].discipline)) return; B.ids.push(j); B.mem[j] = fresh(st.card[j]); B.mem[j].follows = B.leader; }
/** The leader sends one of its own for help. Does that one hear it (the module's rule for an order)? It is the leader's one order of the round. */
export function send(B, i, j) { B.last = st.round; const mid = k => [st.x[k] + st.sz[k] / 2, st.y[k] + st.sz[k] / 2], h = hearing({ member: { fallen: !up(j), yielded: !!st.gave[j], discipline: B.mem[j].discipline, asleep: !!st.nap[j], langs: st.card[j].langs, path: open(...mid(i), ...mid(j)) }, lang: orderLanguage(st.card[i].langs, [st.card[j].langs]) }); if (h.hears) B.mem[j].sent = true; return h.hears; }
/* "Next in line takes over" or "Falls apart": by the nature, else by the Discipline, of most of those who still stand */
function pickOf(B) { let firm = 0, all = 0; for (const j of B.ids) if (j !== B.leader && stands(j)) { all++; mark(j, "leaderFalls"); if ((bandKind(st.card[j])?.falls ?? BANDS[B.mem[j].discipline].falls) === "next") firm++; } return firm && 2 * firm >= all ? "next" : "apart"; }
const stateOf = j => st.away[j] ? "fled" : st.dead[j] ? "dead" : st.gave[j] ? "yielded" : "down";
/* a member learns that whoever it took for the leader has fallen: it looks to the next, or is on its own */
function catchUp(B, j, knows) { const m = B.mem[j]; for (let n = 0; n < B.ids.length && m.follows >= 0 && m.follows !== j && B.falls[m.follows] && !stands(m.follows) && knows(j, m.follows); n++) { const f = B.falls[m.follows]; if (f.loosen.includes(j)) m.discipline = "loose"; if (f.gone) m.standing = { jobs: {} }; m.follows = f.next; } }
/** As a turn begins. The module lets the whole band know at once; here "a member learns of the leader's fall only by seeing it or its body or being told" (the owner's rule for the simulator): knows(j, k) says whether j knows that k is lost. Who is next is settled at once, but each looks to that one only when it knows, and the next in line leads only when it knows itself. Out: [who fell or is back, who leads now or -1, FALL] or null. */
export function settle(B, knows) {
  if (B.leader !== B.base && stands(B.base)) { B.leader = B.base; B.last = null; for (const j of B.ids) B.mem[j].follows = B.base; B.falls = []; if (B.fell?.pick === "next") B.fell = null; return [B.base, B.base, FALL.BACK]; }   /* "the one who takes over leads until the leader that fell is standing again"; what fell apart stays so for a Loose band */
  const was = B.leader, all = () => { for (const j of B.ids) catchUp(B, j, knows); }; if (was < 0 || stands(was)) { all(); return null; } const pick = B.fell?.pick ?? pickOf(B), o = fallOutcome({ pick, state: stateOf(was), members: B.ids.map(j => member(B, j)), leaderId: was });
  B.fell = { state: stateOf(was), pick }; B.leader = o.leader ?? -1; B.last = null; B.falls[was] = { next: B.leader, loosen: [...o.loosen], gone: !!o.planGone }; all(); return !B.ids.some(stands) ? null : [was, B.leader, pick === "next" ? FALL.NEXT : FALL.APART];
}
const followersOf = (B, i) => B.ids.filter(j => j !== i && stands(j));
const may = (B, i) => canOrder({ leads: B.leader === i, followers: followersOf(B, i).length, langs: st.card[i].langs, round: st.round, last: B.last });
/** What creature i has in its head of its band while it thinks. idOf: a label's creature. above: its leader stands above it in level. done: the one its order names is dead or gone (for the record only). */
export function viewOf(B, i, idOf, lost) {
  const m = B.mem[i]; if (!m) return null; const o = m.standing.goal?.o, t = o?.target ? idOf(o.target) : -1; const L = m.follows; let gone = 0; for (let j = 0; j < st.n; j++) if (lost[j]) gone++; return { m, t, leads: L === i, may: L === i && may(B, i).ok, led: L >= 0, others: B.ids.filter(j => j !== i && !lost[j]), above: L >= 0 && L !== i && st.card[L].level > st.card[i].level, side: B.size - gone /* of its side, less those it knows to be lost */, size: B.size, guard: B.guard, broken: B.broken, given: null, send: -1, done: t >= 0 && !up(t) };
}
/** The three parts of its packet: the module's own words. sees(label): does it perceive or remember that one? */
export function packetParts(B, i, labelOf, idOf, sees) {
  const m = B.mem[i]; if (!m) return null; const g = m.standing.goal, live = g?.o.target && st.dead[idOf(g.o.target)] ? { jobs: {} } : m.standing, fell = B.fell && !stands(B.base) && m.follows !== B.base, name = m.follows < 0 ? null : m.follows === i ? "you" : labelOf(m.follows), give = m.follows === i ? may(B, i) : null;
  return { band: name ? { leader: name } : null, bandNow: fell ? leaderFell({ discipline: m.discipline, state: B.fell.state, falls: B.fell.pick, next: name }) : null, orders: ordersForPacket({ standing: live, wordsOf: o => orderWords(o, { fallBack: "off the map" }), unseen: labelsIn(live).filter(l => !sees(l)), give }) };
}
/** The leader has said it: who hears it, by the module's rule. A wall between the two stops the sound, as it does for hearing a foe (packet.mjs). */
export function carry(B, i, order) {
  B.last = st.round; B.given = order; const c = st.card[i], rest = B.ids.filter(j => j !== i), lang = orderLanguage(c.langs, rest.filter(stands).map(j => st.card[j].langs)), mid = j => [st.x[j] + st.sz[j] / 2, st.y[j] + st.sz[j] / 2];
  B.heard = rest.map(j => { const h = hearing({ member: { fallen: !up(j), yielded: !!st.gave[j], discipline: B.mem[j].discipline, asleep: !!st.nap[j], langs: st.card[j].langs, path: open(...mid(i), ...mid(j)) }, lang }); if (h.hears) catchUp(B, j, () => true); /* another gives the orders: then the one before has fallen */ if (h.hears) B.mem[j].standing = applyHeard(B.mem[j].standing, order, st.round); return [j, h.hears ? 0 : HEAR_WHY.indexOf(h.why)]; });
}
export { partOf, orderWords };

/* ---- the leader: whom, where or back ---- */
const foe = (i, j) => st.side[j] !== st.side[i], fair = (i, j) => foe(i, j) && up(j) && !st.gave[j];
/** Its order of this round, into b.given, and into its own ears ("The leader keeps its own orders like any hearer"). Only one that changes something: "repeating the plan is not an order". labelOf: what it calls a foe it perceives. */
export function commands(i) {
  const b = st.band; if (!b.may || b.asked === st.turns) return; b.asked = st.turns; b.may = false; const w = st.will ?? st.mood; if (w && (w.intent === INTENT.FLEE || w.intent === INTENT.YIELD || w.intent === INTENT.FETCH) || has(i, C.FLEEING)) return; if ((b.send = sends(i, b, w)) >= 0) return; const o = wants(i, b, w), s = b.m.standing.goal?.o; if (!o || s && s.part === o.part && s.target === o.target && !s.at === !o.at) return;
  b.t = o.target ? o.id : -1; delete o.id; /* an order is a label */ b.given = o; b.m.said = st.turns; b.m.standing = applyHeard(b.m.standing, o, st.round); b.done = false;
}
/* WHOM IT SENDS FOR HELP, when the fight is turning (FETCH) and it is one that knows when to call them back (LEADS: retreats): of its own whom it sees standing, its freest: the one with the fewest foes beside it, and of those the nearest to the way there. Nobody twice: who didn't go when told had its reasons. -1: nobody */
/** Does a leader of this Mind know when a fight is lost (LEADS)? */
export const callsBack = c => !!LEADS[c.mind]?.retreats;
function sends(i, b, w) {
  if (!LEADS[st.card[i].mind]?.retreats || !w || w.runner >= 0 || !b.others.length || !turning(i, w)) return -1; if (!w.helpAt) { if (!w.nobody) { w.nobody = 1; w.told ??= [CAUSE.TURNS, 1]; } return -1; }
  w.sentOnce ??= []; let t = -1, v = 1e9; for (const j of b.others) { if (w.sentOnce.includes(j) || st.dead[j] || !up(j) || st.gave[j] || st.nap[j] || st.held[j] || st.card[j].undead || st.card[j].construct) continue; let d = 1e9, close = 0; for (const q of w.helpAt) d = Math.min(d, gapFt(q % W, Math.floor(q / W), 1, st.x[j], st.y[j], st.sz[j])); for (let k = 0; k < st.n; k++) if (fair(i, k) && gap(j, k) <= 5) close += 500; if (d + close < v) { v = d + close; t = j; } } if (t >= 0) w.sentOnce.push(t); return t;
}
/** It was sent for help: does it go? As with the call to fall back: a Loose one with someone in its grip, or whose blood is up and who is hardly hurt, won't hear of it. */
export function sentOff(i, w) {
  const b = st.band; if (!b.m.sent) return false; const part = 1 - st.hp[i] / st.mx[i]; if (over(sayOf(i), "call", "temper") || !(st.holds[i] && grip(i) >= 0) && !(part < RETREAT.fresh && ["wild", "proud"].includes(temperOf(st.card[i])))) return true; b.m.sent = false; return false;
}
/* is this leader the sort to have a place held, by its own nature (KEEPS)? */
function keepsPlace(i, foes, own) {
  const p = st.card[i].nature?.picks; if (!p) return true; const K = KEEPS, temper = temperOf(st.card[i]);
  return K.base + (p.wants === "its place kept" ? K.place : p.wants === "its orders" ? K.orders : ["sport", "a meal", "feeding", "loot or trophies"].includes(p.wants) ? K.sport : 0) + (p.about.some(a => a === "guard its place" || a === "hold the line") ? K.line : 0) + (p.ways ?? []).some(x => x.is === "charges in") * K.rush + (temper === "wild" ? K.wild : temper === "steady" || temper === "timid" ? K.cool : 0) + K.more * Math.max(0, (foes - own) / (foes + own)) > 0;
}
/* In a real place (2026-12-30): the one they have SEEN put a fallen foe back on its feet comes first for a leader with the wits to lead. The camp dropped three of four heroes a fight and still lost four fights in five, because the healer stood them up again. A FIRST GUESS, larger than any other pull. */
const MENDER = 4;
function wants(i, b, w) {
  const L = LEADS[st.card[i].mind]; if (!L) return null; const own = b.others.filter(j => !st.dead[j]), s = b.m.standing.goal?.o; let foes = 0; const side = b.side; for (let j = 0; j < st.n; j++) if (fair(i, j)) foes++;
  /* It calls them back when the fight is lost: to the others, when they are near by and it can get there; else off the map, and then only for the sake of one it sees at 30% of its health or less (FLIGHT: the owner's), once for each. Who isn't so hurt stays, and it goes on leading them */
  const lost = L.retreats && w && foes > side && 1 - side / b.size >= RETREAT.gone, toHelp = lost && reachesHelp(i, w); if (toHelp) return s?.part === "fallBack" ? null : { part: "fallBack" };
  if (lost && knowsWay(i, w)) { w.calledFor ??= []; const low = [i, ...own].filter(k => (k === i ? st.hp[i] / st.mx[i] : looks(i, k)) <= FLIGHT.never + 1e-9 && !w.calledFor.includes(k)); if (low.length) { w.calledFor.push(...low); return { part: "fallBack" }; } }
  if (b.guard && L.holds && !b.broken && !s?.at && !keepsPlace(i, foes, side)) b.broken = true;   /* settled once: it doesn't change its mind about that */
  if (b.guard && L.holds && !b.broken) { const [x, y] = b.guard, near = j => gapFt(x, y, 1, st.x[j], st.y[j], st.sz[j]) <= HOLD.near || [i, ...own].some(k => gap(k, j) <= HOLD.near); let come = [i, ...own].some(k => st.hp[k] < st.mx[k]); for (let j = 0; j < st.n && !come; j++) if (fair(i, j) && near(j)) come = true; if (!come) return { part: "objective", at: b.guard }; b.broken = true; }
  if (st.walks && w?.dread?.length && quailsOf(st.card[i]).by && !process.env.SIM_LOOSE_LEADS) { let n = -1, g = 11; for (let j = 0; j < st.n; j++) if (fair(i, j) && gap(i, j) < g) { g = gap(i, j); n = j; } return n < 0 ? null : { part: "objective", target: b.name(n), id: n }; }   /* a shaken leader calls them onto the one at its own throat, or says nothing */
  { const m = mobOf(i); if (m >= 0 && fair(i, m)) return { part: "objective", target: b.name(m), id: m }; }   /* a gang's leader calls out the one the gang has picked: until 2026-12-30 it chose anew, and its order sent them off their own mark */
  let t = -1, v = -1e9; for (let j = 0; j < st.n; j++) { if (!fair(i, j)) continue; let far = 0, on = 0; for (const k of [i, ...own]) { const g = gap(k, j); far += Math.min(4, g / 25); if (k !== i && g <= 5) on++; } const l = looks(i, j), r = st.card[j].role, z = -L.near * far / (own.length + 1) + (l < .5 ? L.hurt : l < 1 ? L.hurt / 4 : 0) + L.on * Math.min(3, on) + (r === "caster" || r === "healer" ? L.soft : 0) + (j === b.t ? L.same : 0) + (w && w.hurts.length && w.hurts.at(-1).by === j ? L.stung : 0) + (st.walks && r === "healer" && !process.env.SIM_NO_MENDER ? MENDER : 0) - .5 * hard(i, j) + (st.walks ? pullOf(i, j, SEE) : 0) /* its people's way of choosing (layers.mjs) */ /* R5a: a leader doesn't call everyone onto the raised shield with a softer one as near */; if (z > v) { v = z; t = j; } }
  return t < 0 ? null : { part: "objective", target: b.name(t), id: t };
}

/* ---- the member ---- */
/** Its row in the order of say (brain.table.mjs: SAY): its Discipline, or that of one who fears the boss above it. */
export const sayOf = i => { const b = st.band; return b === null ? st.card[i].discipline : b.above && bandKind(st.card[i])?.fears !== undefined ? "feared" : b.m.discipline; };
/** For its mistakes: the order it is following this turn, or null. off(t): would going for t be against it? firm: the order wins over its temper (a leader's own, just given, always); own: the turn of its own mind; slips(): its temper took it off. */
export function following(i) { const b = st.band; if (b === null) return null; const m = b.m, s = m.standing.goal; if (m.turn !== st.turns || m.how !== FOLLOWS && m.how !== AGREES || !s || s.o.part === "fallBack") return null; return { off: t => !!s.o.at || t !== b.t, firm: b.given !== null || over(sayOf(i), "order", "temper"), own: m.how === FOLLOWS ? m.own : null, slips: () => out(b, IGNORES, TEMPER) }; }
const rowOf = (i, b) => ({ ...BANDS[b.m.discipline], ...bandKind(st.card[i]) });
const out = (b, how, why = -1) => { mark(st.cur >= 0 ? st.order[st.cur] : 0, "leader"); b.m.how = how; b.m.why = why; };
/* a turn with its eyes on one foe, or at the place it is to hold */
const at = (t, go) => { const was = err.t; err.t = t; try { go(); } finally { err.t = was; } };
/** "Hold at": within HOLD.feet of the square; from there it strikes or shoots at whom it can, and goes to nobody. */
function holdAt(i, [x, y]) {
  if (gapFt(me.x, me.y, st.sz[i], x, y, 1) > HOLD.feet && goTo(i, x, y, HOLD.feet) && !me.left) return; for (const which of [1, 2]) { const f = nearestHit(i, me.x, me.y, which); if (f >= 0) return void strikes(i, f, me.x, me.y, me.left, which, which === 1 ? weigh(i).followUps : 0); } spare(i, me.left, me.x, me.y);
}
const ABOUT = new Set([INTENT.DOWN, INTENT.SHOOT, INTENT.HINDER, INTENT.LINE, INTENT.NONE]);
/** A member's turn. go: how its mind lays its turn from where it is (`me`). It lays its own first; only when that goes elsewhere does it lay the ordered one, and its Discipline says what it gives up for it, in its own usual blows of the damage it expects (as a mistake's `pull` is reckoned). */
export function heed(i, w, go) {
  const b = st.band, m = b.m, s = m.standing.goal, replay = () => m.how !== FOLLOWS ? go() : s?.o.at ? holdAt(i, s.o.at) : b.t >= 0 && up(b.t) ? at(b.t, go) : go();
  if (err.row !== null) return err.blind && m.turn === st.turns ? replay() : st.walks && m.said === st.turns && s?.o.target && b.t >= 0 && up(b.t) && !process.env.SIM_LOOSE_LEADS ? at(b.t, go) : go();   /* in a real place a leader whose order is still in the air goes for the one it named, mistake or not: two blind readers took the other thing for a machine's (2026-12-30) */   /* a mistake's own turn; one that would only throw at the nearest throws at the one it was told */
  if (m.turn === st.turns) return replay(); m.turn = st.turns; m.how = m.why = -1; m.own = null; if (!s || s.o.part === "fallBack" || b.t >= 0 && b.done) return go(); const o = s.o, row = rowOf(i, b), c = st.card[i];
  if (o.target && (b.t < 0 || !up(b.t))) { out(b, CANT, UNSEEN); return go(); }
  const fears = row.fears !== undefined && b.above, g = st.holds[i] ? grip(i) : -1, own = b.given !== null || st.walks && m.said === st.turns && !process.env.SIM_LOOSE_LEADS /* it has only just said it itself, and means it (seed 29) */, gives = own ? null : fears ? row.fears : row.gives, why = g >= 0 && g !== b.t ? HOLDS : over(sayOf(i), "about", "order") && (c.nature && !ABOUT.has(w.intent) || w && w.intent === INTENT.STAND) ? OWN : own ? -1 : st.walks && shrugs(i) ? OWN : row.lasts && st.round - s.r >= row.lasts ? TIRED : row.hurt && 1 - st.hp[i] / st.mx[i] >= row.hurt ? HURT : gives !== null && !fears && c.nature && w.stung >= 0 && w.stung !== b.t && up(w.stung) && weigh(i).pStung > 0 ? STUNG : -1;
  const from = { ...me }, was = w ? { ...w } : null, cells = st.cells.slice(), done = { ...used }, bare = keep(), again = () => { Object.assign(me, from); if (w) Object.assign(w, was); st.cells.set(cells); Object.assign(used, done); lay(bare); };
  go(); const mine = keep(), after = w ? { ...w } : null, stay = (how, y) => { out(b, how, y); if (how === AGREES) return; again(); lay(mine); if (w) Object.assign(w, after); };
  const x = seen(i, b.t); if (o.target && x.aim === b.t) return out(b, AGREES); if (why >= 0) return out(b, IGNORES, why);
  const worth = worthOf(i); again(); if (o.at) holdAt(i, o.at); else at(b.t, go);
  if (st.pn === mine.n && mine.k.every((k, q) => k === st.pk[q] && mine.a[q] === st.pa[q] && mine.b[q] === st.pb[q])) return out(b, AGREES);
  if (o.target) { const y = seen(i, b.t); if (!y.steps || y.aim !== b.t && y.aim !== -2 /* an area with that one in it */ && !(y.aim < 0 && y.near < gap(i, b.t))) return stay(CANT, REACH); }
  if (gives !== null && (worth - worthOf(i)) / strikeOf(weigh(i), c.level) > gives) return stay(IGNORES, BETTER); out(b, FOLLOWS); m.own = { plan: mine, worth };
}
/** The call to fall back, asked before its own morale: true when it goes. In a place with others near by it is a call to them, a tactic ("if they are running for help that's totally different"), and it goes however whole it is; else her two numbers hold for the call as well: over 30% of its health (FLIGHT.never) it stays, and at 30% or less the call is reason enough. */
export function calledBack(i, w) {
  const b = st.band, s = b.m.standing.goal; if (s?.o.part !== "fallBack") return false; const m = b.m; m.turn = st.turns; if (firm(st.card[i])) { out(b, IGNORES, NEVER); return false; } const toHelp = !w.returned && reachesHelp(i, w); if (!toHelp && !knowsWay(i, w)) { out(b, CANT, NOWAY); return false; }
  const part = 1 - st.hp[i] / st.mx[i], fit = !toHelp && 1 - part > FLIGHT.never + 1e-9 ? FIT : -1, why = over(sayOf(i), "call", "temper") ? fit : st.holds[i] && grip(i) >= 0 ? HOLDS : b.given !== null /* its own call: seed 80 */ ? fit : part < RETREAT.fresh && ["wild", "proud"].includes(temperOf(st.card[i])) ? BLOOD : fit; if (why >= 0) { out(b, IGNORES, why); return false; } out(b, FOLLOWS); m.called = true; w.forHelp = toHelp; return true;
}
/** Drilled: "only the plan's own fall-back or its leader falling releases it". */
export const bound = i => { const b = st.band, s = b.m.standing.goal; return !!s && s.o.part !== "fallBack" && over(sayOf(i), "order", "morale") && b.led && b.others.length > 0; };
/** Is it told to hold a place? Then it does so also while it perceives nobody. */
export const holding = () => st.band !== null && !!st.band.m.standing.goal?.o.at;
/** Its turn is thought out: what came of the order, where `heed` was never asked, and where a mistake went off instead. True when there is something to tell, once a turn. */
export function reckon(i, w) {
  const b = st.band, m = b.m, s = m.standing.goal; if (m.told === st.turns) return false; m.told = st.turns; if (!s || s.o.target && b.done) return false;
  if (st.walks && m.turn !== st.turns && st.pn === 1 && st.pk[0] === DO.DEMORALIZE && st.left > 1 && !process.env.SIM_LOOSE_LEADS) { m.told = -1; return false; }   /* only a threat so far: the order is weighed when it thinks again. (It used to count as "held fast", and the whole turn forgot the order.) */
  if (m.turn !== st.turns) { m.turn = st.turns; out(b, CANT, FAST); if (s.o.part === "fallBack") { if (w && w.intent === INTENT.FLEE) out(b, m.called ? FOLLOWS : AGREES); else if (!w) out(b, IGNORES, NEVER); } else if (w && (w.intent === INTENT.FLEE || w.intent === INTENT.YIELD)) { out(b, IGNORES, QUITS); m.standing = { jobs: {} }; if (b.given) { b.given = null; return false; } /* a leader that gives up says nothing on its way out (seeds 122, 317) */ /* that ends it: told once, and never again bound by it */ } else if (!stuck(i) && !has(i, C.FLEEING)) { if (s.o.target && (b.t < 0 || !up(b.t))) out(b, CANT, UNSEEN); else if (c_(w)) out(b, IGNORES, OWN); } }
  return m.how >= 0;
}
const c_ = w => w && !ABOUT.has(w.intent);
