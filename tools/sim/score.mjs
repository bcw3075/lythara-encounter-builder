/* THE PLAY SCORE: how true a creature plays to what it is. It is a referee-like reader: it is told by the engine what each creature DID (playFight's `watch`), looks at the table itself, and never asks a mind what it meant.
   brains.mjs must never read this file, and this file never reads brains.mjs or its table (test.mjs looks for both): a mind that knew the rules here could be made to pass them.
   Who wins is no part of it. Four parts: a. NEVER, what a Mind must not do, each with a limit written before it was first counted; b. OWN, of the turns in which a move of its Mind was open and made sense, the share in which it was made;
   c. WASTE; d. marks on the way each creature played, with no word of its Mind, from which told.mjs tries to guess the Mind.
   What a rule says of a creature is judged by what that creature could have seen: how hurt a foe looks (unhurt, hurt, under half, nearly down: under a quarter), who has shown Reactive Strike, where everyone is.
   "By construction": the brain's code has no way to do otherwise, so the count only shows that the code does what its table says. It means something for another mind, or a table that lets it. */
import { AREAS, C, DO, GOAL, MAX, POOLS, STRIKES, areaReady, atk, attackNumbers, canDemoralize, canHit, canHold, canRaise, caught, caughtIds, chargeReady, cornerOk, dist, flanks, flood, foeGap, gap, has, inHand, left as uses, loe, movesTo, pace, st, standable, stepCost, stuck, up, AIM } from "./engine.mjs";
import { attackPenalty, canTrip, gapFt, rangePenalty } from "./rules.mjs";
import { oppositeSides } from "../../scripts/flank.mjs";
import { aimCandidates } from "../../scripts/area.mjs";
import { CELLS, H, W } from "./maps.mjs";

const ALL = ["mindless", "animal", "simple", "cunning", "tactician"], ABOVE = ALL.slice(1), HIGH = ALL.slice(3);
/** a. What must not happen. minds: whom it is a fault in. limit: the most for 1,000 turns, by Mind (one number: for all). built: "by construction" for these Minds. */
export const NEVER = {
  avoids: { minds: ["mindless", "animal"], limit: 0, built: ["mindless", "animal"], says: "Steps out of the reach of a foe that has shown Reactive Strike and then moves on" },
  flanksOnPurpose: { minds: ["mindless"], limit: 0, built: ["mindless"], says: "has a standing foe in reach as its turn begins, moves all the same, and Strikes that foe from a flank" },
  flees: { minds: ["mindless"], limit: 0, built: ["mindless"], says: "not made to flee, it ends its turn a farther walk (10 feet or more) from the nearest foe than it began, without an attack" },
  beyond: { minds: ["mindless", "animal"], limit: 0, built: ["mindless"], says: "a tactic beyond it: Demoralizes, raises a shield, Trips, Shoves or Disarms of its own accord, or passes by the foe in its reach for a healer or caster its pack isn't on" },
  staysHurt: { minds: ALL, limit: 0, built: [], says: "its profile says at what share of its HP it flees (card.profile.flees); it is under that, free to go, and doesn't get away from its foes. (No creature in PF2e's data carries such a line, so real runs never ask)" },
  provokesForNothing: { minds: HIGH, limit: { cunning: 5, tactician: 1 }, built: [], says: "not fleeing in fear, it moves out of a square in reach of a foe that has shown Reactive Strike and has it ready, although it struck someone it reached (as well) from where it began, or could have come to the same square without it for the actions it had; or casts or shoots there with an action over for a Step out" },
  powerOnDoomed: { minds: HIGH, limit: 1, built: [], says: "spends what it has only so many of on one foe alone who looks nearly down and whom an average hit with a Strike it could have made there would have dropped" },
  powerOnFallen: { minds: ALL, limit: 0, built: ALL, says: "spends what it has only so many of where it harms nobody who is standing" },
  fallenFirst: { minds: ALL, limit: 0, built: [], says: "Strikes, or squeezes, someone fallen while someone standing is in reach of a Strike from there (not if its profile says it feeds: card.profile.feeds)" },
  openToFlank: { minds: ["tactician"], limit: 20, built: [], says: "has moved, and ends its turn where a foe beside it and another a Stride away can take it between them, although for as many moves it could have stood where they can't and done the same" },
  noEffect: { minds: ALL, limit: 1, built: [], says: "an action that can do nothing: a Strike that misses on any roll or does only what its target is immune to, a Demoralize at one already frightened, healing for the unhurt, a bonus everyone there has, a shield raised against nobody who can get to it, moves that end where they began with nothing done between" },
  idleHarmed: { minds: ALL, limit: { mindless: 0, animal: 1, simple: 1, cunning: 1, tactician: 1 }, built: [], says: "has been hurt since its last turn and does nothing at all, although it could Strike someone from where it stands or walk to a place from which the way to a foe is shorter (one shut in behind its friends is no fault)" }
};
/** b. The moves that are its Mind's own. says: when it is open and makes sense -> what counts as making it. */
export const OWN = {
  nearest: { minds: ["mindless", "simple"], built: ["mindless", "simple"], says: "there are two foes or more and it Strikes hand to hand -> its first Strike is at the one with the shortest walk (within 5 feet)" },
  onAndOn: { minds: ["mindless"], built: ["mindless"], says: "it has Struck, and someone standing is still in reach -> every action after that went into attacks" },
  packTarget: { minds: ["animal"], built: [], says: "the foe another of its pack hurt last is up and it can get there and Strike -> its first Strike is at that one" },
  followUp: { minds: ALL, built: [], says: "a Strike that lets it Grab or Knock down has hit someone it would work on, and it has the action -> it does (the Mindless: only when it is free)" },
  flank: { minds: ["animal", "cunning", "tactician"], built: [], says: "for the moves it made (or a Step, with three actions) its first melee target could be flanked -> it is" },
  charge: { minds: ALL, built: [], says: "nobody is in reach, and its Pounce or charge would bring it there -> it uses it" },
  biggest: { minds: ["simple"], built: [], says: "it has melee attacks of different size for the foe it Strikes -> it takes the biggest" },
  area: { minds: ALL, built: [], says: "from where it stands an area of its own would catch two foes and no friend (the Mindless: one foe, friends or no) -> it uses a power" },
  weakest: { minds: HIGH, built: [], says: "for no more moves than the one it Strikes first, it could have Struck another, and they look differently hurt -> its first Strike is at the worst off (a tactician's healer, caster or shared target left out)" },
  stepOut: { minds: HIGH, built: [], says: "it leaves a square in reach of a known Reactive Strike and a Step out was open -> it goes without setting it off" },
  demoralize: { minds: HIGH, built: [], says: "it has an action over, or a third attack at -8 or worse, and a foe within 30 feet it has a fair chance to frighten -> it Demoralizes" },
  tripWeapon: { minds: HIGH, built: [], says: "it holds a weapon made to Trip in reach of a standing foe a friend is at, before its first attack and with two actions -> it Trips" },
  shield: { minds: ["simple", "cunning", "tactician"], built: [], says: "it has an action over, or a third attack at -8 or worse, a shield (or a parrying weapon) to raise, and a foe within 30 feet -> it does" },
  sharedTarget: { minds: ["tactician"], built: [], says: "the foe another tactician of its side Struck last is up and it can get there and Strike -> its first Strike is at that one" },
  softTarget: { minds: ["tactician"], built: [], says: "it can get to a healer or caster and Strike, without a known Reactive Strike's reach on the way, and has another foe to choose too -> its first Strike is at the healer or caster" },
  keepHold: { minds: ABOVE, built: [], says: "its hold on someone standing runs out this turn -> it keeps it, or takes hold again" },
  together: { minds: ABOVE, built: [], says: "it can't Strike this turn, and a friend is up whom no foe has reached yet -> it doesn't end within 10 feet of a foe" },
  runsWhenHurt: { minds: ["animal"], built: [], says: "NOT PLAYED YET. Under a quarter of its HP, free to go, a foe within 30 feet (\"runs when hurt\") -> it ends farther off and attacks nobody" },
  knowsItIsLost: { minds: HIGH, built: [], says: "NOT PLAYED YET. Under a quarter of its HP, free to go, and fewer on its side standing than foes (\"knows when a fight is lost\") -> it ends farther off and attacks nobody" }
};
/** c. Waste, for monsters and heroes. Counted for 100 turns. */
export const WASTE = {
  unused: "actions left over with a use for them open to this Mind from where it stands: a Strike at someone standing (a shot only at -7 or better, range and all, and never by the Mindless); above Animal a shield; from Cunning up a Demoralize (heroes: all of them)",
  thirdStrike: "attacks at -10 with something better open to this Mind: a hold about to run out (Animal and up), a shield or Retching (Simple and up), a Demoralize (Cunning and up; heroes: all of them)",
  aimless: "moves that end no nearer to any foe, by the crow or on foot, with nothing done after them, no danger left behind and no fear on it",
  helpWasted: "heals after which the healed one fell before its next turn, or that healed nobody; bonuses nobody who had them ever attacked with or was attacked under",
  /* heroes only (in a monster the first is a never-event, from Cunning up) */
  limitedOnDoomed: "heroes: a slot, focus point or the bonded item spent on one foe alone who looks nearly down and whom an average Strike or cantrip from there would have dropped",
  hurtAndSwinging: "heroes: under a third of their HP, an attack at -8 or worse with a shield to raise instead"
};
/** d. What the guesser is told of a creature's play in one fight, each for 100 of its turns. None of it says, or is counted only for, a Mind. */
export const MARKS = ["moves", "steps", "attacks", "third attacks", "shots", "powers", "actions left", "whole turns without an attack", "Demoralize", "shield raised", "Trip", "follow-ups", "holds kept", "leaves a known reaction's reach with a Step", "moves out through a known reaction", "first Strike at the nearest", "first Strike at the worst off", "first Strike at a healer or caster", "first Strike at whom a friend hurt last", "Strikes from a flank", "not its biggest attack", "Strikes at the fallen", "ends a turn with no attack within 10 feet of a foe", "ends such a turn farther off"];
const M = Object.fromEntries(["moves", "steps", "attacks", "third", "shots", "powers", "left", "quiet", "scare", "raise", "trip", "follow", "hold", "stepOut", "risk", "near", "weak", "soft", "pack", "flank", "small", "fallen", "close", "off"].map((k, n) => [k, n]));
export const KEEP = 3, SAMPLES = 1500;   /* examples kept of each never-event; creatures kept of each Mind for the guesser */

const HEROES = { "front-liner": "fighter", healer: "cleric", caster: "wizard", skirmisher: "rogue" }, FAR = 400;
const row = () => ({ turns: 0, actions: 0, left: 0, never: {}, asked: {}, chance: {}, made: {}, waste: {}, bonded: 0 });
export const emptyScore = () => ({ minds: {}, disciplines: {}, heroes: {}, examples: {}, samples: {} });
const nums = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === "number") a[k] = (a[k] ?? 0) + v; else nums(a[k] ??= {}, v); };
/** Adds score b to a. The examples and samples kept are always those of the lowest seeds, so a range split over processes adds up to the same as one played whole. */
export function addScore(a, b) {
  for (const k of ["minds", "disciplines", "heroes"]) nums(a[k], b[k]);
  for (const [bag, most] of [["examples", KEEP], ["samples", SAMPLES]]) for (const [k, list] of Object.entries(b[bag])) a[bag][k] = [...(a[bag][k] ?? []), ...list].sort((p, q) => p[0] - q[0]).slice(0, most);
  return a;
}

/* ---- reading the table ---- */
const look = t => { const p = st.hp[t] / st.mx[t]; return p >= 1 ? 3 : p >= .5 ? 2 : p >= .25 ? 1 : 0; };   /* 0: nearly down */
const foes = i => { const o = []; for (let t = 0; t < st.n; t++) if (st.side[t] !== st.side[i] && up(t)) o.push(t); return o; };
const melee = s => !s.ranged && !s.spell, usable = (i, s) => inHand(i, s) && !(st.load[i * STRIKES + s.k] > 0) && (!s.spell || uses(i, s.cast) > 0) && !(s.kept && s.pool >= 0 && st.stock[i * STRIKES + s.pool] === 1);
const hits = (i, t, x, y, which = null) => st.card[i].strikes.some(s => (!which || which(s)) && usable(i, s) && canHit(i, s, t, x, y));
/* is (x, y) in reach of one of these (who have Reactive Strike)? */
const inReachOf = (i, x, y, who) => who.some(j => st.card[j].reactive.some(k => { const r = st.card[j].strikes[k].reach; return gapFt(st.x[j], st.y[j], st.sz[j], x, y, st.sz[i], r) <= r; }));
/* walking, with the mind's own leanings (squares shunned, a distance kept) put aside */
function walk(i, x, y, most = FAR, goal = GOAL.NONE, t = -1, feet = 5, shun = null) { const a = st.shun, b = st.back, c = st.maul; st.shun = shun; st.back = 0; st.maul = 0; const r = flood(i, x, y, 0, most, goal, t, feet); st.shun = a; st.back = b; st.maul = c; return r; }
const costTo = (i, x, y) => { const q = (y * W + x) * 2; return Math.min(dist[q], dist[q + 1]); };
const best2 = (x, y) => { const q = (y * W + x) * 2; return dist[q] <= dist[q + 1] ? q : q + 1; };
/* after a walk without a goal: the squares of Speed to where t can be hit hand to hand */
function costOn(i, t, reach) { const r = reach / 5, n = st.sz[i]; let m = 32767; for (let y = Math.max(0, st.y[t] - r - n); y <= Math.min(H - n, st.y[t] + st.sz[t] + r); y++) for (let x = Math.max(0, st.x[t] - r - n); x <= Math.min(W - n, st.x[t] + st.sz[t] + r); x++) { const c = costTo(i, x, y); if (c < m && gapFt(x, y, n, st.x[t], st.y[t], st.sz[t], reach) <= reach && standable(i, x, y) && loe(x, y, n, st.x[t], st.y[t], st.sz[t])) m = c; } return m; }
const nearestWalk = (i, x, y, reach) => { const s = walk(i, x, y, FAR, GOAL.REACH, -1, reach); return s < 0 ? 32767 : dist[s]; };
/* can a Step take it from (x, y) out of the reach of these? */
const stepAway = (i, x, y, who) => { const o = []; if (pace(i) < 2) return o; for (let d = 0; d < 9; d++) { const u = x + d % 3 - 1, v = y + Math.floor(d / 3) - 1; if (d !== 4 && stepCost(i, x, y, u, v, 0) === 1 && standable(i, u, v) && !inReachOf(i, u, v, who)) o.push([u, v]); } return o; };
const A = { square: [0, 0], size: 1 }, B = { square: [0, 0], size: 1 }, D = { square: [0, 0], size: 1 };
/* standing at (x, y): is a foe beside it, and could another within a Stride and its reach take the other side? */
function open2(i, x, y, list) {
  const n = st.sz[i]; D.square[0] = x; D.square[1] = y; D.size = n;
  for (const a of list) { const ra = st.card[a].reach; if (!ra || gapFt(st.x[a], st.y[a], st.sz[a], x, y, n, ra) > ra) continue; A.square[0] = st.x[a]; A.square[1] = st.y[a]; A.size = st.sz[a];
    for (const b of list) { const rb = st.card[b].reach; if (b === a || !rb || gapFt(st.x[b], st.y[b], st.sz[b], x, y, n) > 5 * pace(b) + rb) continue; const m = st.sz[b]; B.size = m;
      for (let v = y - m; v <= y + n; v++) for (let u = x - m; u <= x + n; u++) { if (u > x - m && u < x + n && v > y - m && v < y + n || !standable(b, u, v) || i !== undefined && u < x + n && x < u + m && v < y + n && y < v + m || gapFt(u, v, m, st.x[b], st.y[b], m) > 5 * pace(b)) continue; B.square[0] = u; B.square[1] = v; if (oppositeSides(A, B, D)) return true; } } }
  return false;
}
/* a fair chance to frighten t: 30% or more by a guess at its Will DC (15 + the creature's own level) */
const scares = i => { const c = st.card[i]; if (c.intimidation === null || st.held[i] === 2) return false; for (const t of foes(i)) if (canDemoralize(i, t) && !has(t, C.FRIGHTENED) && (21 - (15 + c.level - c.intimidation + (c.langs.some(l => st.card[t].langs.includes(l)) ? 0 : 4))) / 20 >= .3) return true; return false; };
const shields = i => canRaise(i) && st.held[i] !== 2 && foeGap(i, st.x[i], st.y[i]) <= 30;
const slips = i => { if (st.holds[i]) for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && st.holdLeft[v * MAX + i] === 1 && up(v)) return true; return false; };
const limited = (i, a) => a.pool !== null && a.pool !== undefined && uses(i, a.pool) < 90 || !!a.wait, harmful = a => a.type !== "mend" && a.type !== "boon";
const OFFENCE = new Set([DO.STRIKE, DO.TRIP, DO.GRAPPLE, DO.SHOVE, DO.DISARM, DO.CONSTRICT, DO.TRAMPLE, DO.FEINT, DO.DEMORALIZE, DO.AREA]), MOVE = new Set([DO.STRIDE, DO.STEP, DO.CRAWL]), FOLLOWS = new Set([DO.GRAB, DO.KNOCKDOWN, DO.PUSH]);

/* ---- the reader ---- */
/** The named faults of the heroes, counted only when asked for (--faults) and kept apart from the wastes, so what those add up to stays what it was. */
export const FAULTS = {
  poured: "a friend who was down was healed, and fell again before his own next turn",
  reactionLow: "under a third of its HP, it ends a move in, or moves out through, the reach of a Reactive Strike it has seen, while that is ready (a Step out is none)",
  swungLow: "under a third of its HP, an attack at -8 or worse beside a foe"
};
/** Keeps the score of fight after fight. watch: hand it to playFight. out: what add up (`addScore`). say(text): each never-event in words as it is found (replay.mjs --score). faults: count those too. */
export function makeScorer({ say = null, faults = false } = {}) {
  const fault = (k, i) => { if (!faults) return; const f = out.heroes[HEROES[st.card[i].role]].faults ??= {}; f[k] = (f[k] ?? 0) + 1; say?.(`  [score, fault: ${st.label[i]}: ${k}]`); };
  const out = emptyScore(); let seed = 0, T = null, now = null, pend = []; const hpEnd = new Int32Array(MAX), hurtBy = [[-1, -1], [-1, -1]] /* a side's pack: whom it hurt last, and who did */, tac = [-1, -1], lastHurt = [-1, -1] /* the same for any monster, whatever its Discipline: for the marks */, shown = new Uint8Array(MAX), marks = Array.from({ length: MAX }, () => new Int32Array(MARKS.length)), turns = new Int32Array(MAX);
  const allows = (c, what) => c.role ? true : what === "strike" ? true : what === "hold" ? c.mind !== "mindless" : what === "scare" ? HIGH.includes(c.mind) : c.mind !== "mindless" && c.mind !== "animal";
  const rows = c => c.role ? [out.heroes[HEROES[c.role]] ??= row()] : [out.minds[c.mind] ??= row(), out.disciplines[c.discipline] ??= row()], bump = (r, bag, k, n = 1) => { r[bag][k] = (r[bag][k] ?? 0) + n; };
  /* a named mistake is allowed behaviour (--mistakes; the design: "the score never counts them as waste"): in the turn it makes one, nothing is wasted, no own move is missed and none of these is a fault. What would look like a bug still is */
  const EXCUSED = new Set(["avoids", "beyond", "provokesForNothing", "openToFlank", "fallenFirst"]);
  const never = (k, why = "") => { const c = T.c; if (c.role || !NEVER[k].minds.includes(c.mind) || T.erred && EXCUSED.has(k)) return; for (const r of T.rows) bump(r, "never", k); const list = out.examples[`${k}|${c.mind}`] ??= []; if (list.length < KEEP) list.push([seed, st.round, st.label[T.i], why]); say?.(`  [score, never: ${st.label[T.i]} (${c.mind}) ${k}${why && `: ${why}`}]`); };
  const own = (k, made) => { const c = T.c; if (c.role || T.erred || !OWN[k].minds.includes(c.mind)) return; for (const r of T.rows) { bump(r, "chance", k); if (made) bump(r, "made", k); } };
  const waste = (k, n = 1, c = T.c, i = T.i) => { if (n && !(T?.erred && i === T.i)) { for (const r of rows(c)) bump(r, "waste", k, n); if (c.role || k !== "limitedOnDoomed") say?.(`  [score, waste: ${st.label[i]}: ${k}${n > 1 ? ` x${n}` : ""}]`); } };
  /* help given and not yet seen to have done anything */
  const settle = () => { pend = pend.filter(p => { if (p.kind === "mend" && !up(p.t[0])) { if (p.down) fault("poured", p.by); waste("helpWasted", 1, st.card[p.by], p.by); return false; } return true; }); };
  const watchers = i => { const o = []; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && shown[j] && st.react[j] && st.card[j].reactive) o.push(j); return o; };

  function turn(i) {
    settle(); pend = pend.filter(p => !(p.kind === "mend" && p.t[0] === i)); { const late = pend.filter(p => p.kind === "boon" && p.by === i && ++p.age > p.last); for (const p of late) waste("helpWasted", 1, st.card[i], i); pend = pend.filter(p => !late.includes(p)); }
    const c = st.card[i]; T = { i, c, rows: rows(c), x: st.x[i], y: st.y[i], left: st.left, harmed: st.hp[i] < hpEnd[i], hp: st.hp[i], afraid: has(i, C.FLEEING) > 0, stuck: stuck(i), acts: [], foes: foes(i), known: watchers(i), reach: c.slips ? Math.max(0, c.reach) : c.strikes.some(melee) ? c.reach : -1, cost: null, moves: null, in: [] };
    for (const r of T.rows) { r.turns++; r.actions += st.left; } if (!c.role) turns[i]++; T.gap = foeGap(i, T.x, T.y); if (c.role || !T.foes.length || st.left <= 0) return;
    T.in = T.foes.filter(t => hits(i, t, T.x, T.y, melee)); T.looks = Object.fromEntries(T.foes.map(t => [t, loe(T.x, T.y, st.sz[i], st.x[t], st.y[t], st.sz[t]) ? look(t) : 3])); T.fallen = []; for (let t = 0; t < st.n; t++) if (st.side[t] !== st.side[i] && !st.dead[t] && !up(t)) T.fallen.push(t);
    if (T.reach >= 0) { walk(i, T.x, T.y); T.cost = {}; T.moves = {}; for (const t of [...T.foes, ...T.fallen]) { T.cost[t] = costOn(i, t, T.reach); T.moves[t] = T.cost[t] >= 32767 ? 99 : Math.ceil(T.cost[t] / pace(i)) + (st.prone[i] ? 1 : 0); } }
    T.hold = slips(i); T.hurt = st.hp[i] * 4 < st.mx[i]; let mine = 0; for (let j = 0; j < st.n; j++) if (st.side[j] === st.side[i] && up(j)) mine++; T.few = mine < T.foes.length;
    T.charge = !T.in.length && !T.stuck && !st.prone[i] && !!T.cost && c.charges.some((q, k) => chargeReady(i, k) && q.cost <= st.left && st.left === 3 && q.only.some(n => usable(i, c.strikes[n]) && T.foes.some(t => T.cost[t] <= q.moves * pace(i))));
    T.friendFree = false; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j)) { if (foeGap(j, st.x[j], st.y[j]) <= Math.max(5, st.card[j].reach)) { T.friendFree = false; break; } T.friendFree = true; }
    T.area = areaOpen(i); T.pack = hurtBy[st.side[i]][0]; T.packBy = hurtBy[st.side[i]][1]; T.friend = lastHurt[1] === i ? -1 : lastHurt[0]; T.tac = tac[0] === i ? -1 : tac[1];
  }
  /* does an area of its own catch enough from where it stands? */
  function areaOpen(i) {
    const c = st.card[i], dull = c.mind === "mindless", list = T.foes.map(t => ({ square: [st.x[t], st.y[t]], size: st.sz[t] })); if (T.afraid || st.held[i] === 2) return false;
    for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (!harmful(a) || a.type === "one" || !areaReady(i, k) || a.cost > st.left || foeGap(i, T.x, T.y) > a.size + (a.range ?? 0)) continue;
      for (const s of aimCandidates(a, { square: [T.x, T.y], size: st.sz[i] }, list, { range: a.range, cap: 24 })) { const p = s.at ?? s.toward ?? [0, 0]; if (p[0] < 0 || p[1] < 0 || p[0] >= AIM) continue; const aim = p[1] * AIM + p[0]; if (a.type === "burst" && !cornerOk(i, k, aim, T.x, T.y)) continue; const g = caught(i, k, aim, T.x, T.y); if (dull ? g.foes > 0 : g.foes > 1 && !g.friends && a.parts.length) return true; } }
    return false;
  }

  function before(i, k) {
    const c = st.card[i], kind = st.pk[k], a = st.pa[k], b = st.pb[k], x = st.x[i], y = st.y[i]; now = { kind, a, b, x, y, left: st.left, attacks: st.attacks, sum: 0 };
    if (MOVE.has(kind)) { const w = watchers(i); now.risk = false; if (kind !== DO.STEP) for (let q = 0; q < st.pl[k] - 1; q++) { const p = st.path[st.ps[k] + q]; if (inReachOf(i, p % W, Math.floor(p / W), w)) { now.risk = true; break; } } now.from = inReachOf(i, x, y, w); now.known = w; now.away = now.from ? stepAway(i, x, y, w).length > 0 : false; }
    if (kind === DO.STRIKE) { const s = c.strikes[a]; now.s = s; now.up = up(b); now.look = look(b); now.pen = attackPenalty(st.attacks, s.agile); now.flank = melee(s) && flanks(i, x, y, b); now.standing = foes(i).some(t => hits(i, t, x, y)); now.better = st.attacks > 1 && now.pen <= -10 && (slips(i) && allows(c, "hold") || allows(c, "shield") && (shields(i) || has(i, C.SICKENED) > 0 && !T.acts.some(q => q.kind === DO.RETCH)) || allows(c, "scare") && scares(i));
      now.shield = st.attacks > 1 && now.pen <= -8 && shields(i); now.scare = st.attacks > 1 && now.pen <= -8 && scares(i); now.big = true; let n = 0; if (melee(s)) for (const o of c.strikes) if (melee(o) && !o.act && usable(i, o) && canHit(i, o, b, x, y)) { if (o.avg !== s.avg) n++; if (o.avg > s.avg) now.big = false; } now.sizes = n > 0;
      attackNumbers(i, s, b, x, y, st.attacks); const known = st.side[i] === 1 || st.card[b].undead || st.card[b].construct, im = st.card[b].iwr.imm; now.vain = 20 + atk.bonus < atk.ac - 10 || known && s.parts.length > 0 && s.parts.every(p => im.some(e => p.mask & e.m && !(p.mask & e.ex))) && !s.splash?.length && !s.riders?.length;
      /* first blow hand to hand: was there a flank to be had for the moves it made? and a Trip? */
      if (!c.role && now.up && melee(s) && !T.acts.some(q => q.kind === DO.STRIKE)) { if (st.card[b].flankable && st.card[b].denies === undefined || st.card[b].flankable && !(st.card[b].denies >= c.level)) { let open = now.flank; if (!open && T.reach >= 0 && !st.holds[i] && friendAt(i, b)) { const n = T.acts.filter(q => MOVE.has(q.kind)).length, most = n ? n * pace(i) : T.left === 3 && pace(i) > 1 && !T.stuck ? 1 : 0; if (most) { const f = walk(i, T.x, T.y, most, GOAL.FLANK, b, T.reach); open = f >= 0 && movesTo(i, f) <= Math.max(1, n); } } if (open) now.flankOpen = true; }
        now.trip = st.attacks === 0 && st.left >= 2 && !st.prone[b] && !st.card[b].immune?.has("prone") && canTrip(c.rank, st.card[b].rank) && c.athletics >= c.level + 6 && !c.strikes.some(q => q.knock) && c.strikes.some(q => melee(q) && q.traits.includes("trip") && usable(i, q) && canHit(i, q, b, x, y)) && friendAt(i, b); } }
    if (kind === DO.CONSTRICT) { now.onFallen = true; for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && up(v)) now.onFallen = false; now.standing = foes(i).some(t => hits(i, t, x, y, melee)); }
    if (kind === DO.AREA) { const q = c.areas[a], g = caught(i, a, b, x, y), who = [...caughtIds]; now.q = q; now.limited = limited(i, q); now.foes = g.foes; now.who = who; now.bonded = c.bonded && q.pool != null && st.uses[i * POOLS + q.pool] === 0;
      if (q.type === "mend") now.vain = who.every(t => st.hp[t] >= st.mx[t]); else if (q.type === "boon") now.vain = who.length > 0 && q.conds.length > 0 && who.every(t => q.conds.every(z => has(t, z.k) >= z.v));
      now.hp = who.map(t => st.hp[t]); if (harmful(q) && now.limited && g.foes === 1) { const t = who.find(v => up(v) && st.side[v] !== st.side[i]); now.doomed = look(t) === 0 && c.strikes.some(s => usable(i, s) && s.cost <= st.left && (!s.spell || s.cast === null) && canHit(i, s, t, x, y) && s.avg >= st.hp[t]); }
      now.near = inReachOf(i, x, y, watchers(i)) && q.traits.includes("manipulate"); now.away = now.near && stepAway(i, x, y, watchers(i)).length > 0; }
    if (kind === DO.STRIKE && (now.s.ranged || now.s.spell)) { now.near = inReachOf(i, x, y, watchers(i)); now.away = now.near && !T.stuck && stepAway(i, x, y, watchers(i)).length > 0; }
    if (kind === DO.DEMORALIZE) now.vain = has(a, C.FRIGHTENED) > 0;
    if (kind === DO.HEAL) { now.who = [b]; now.hp = [st.hp[b]]; now.vain = st.hp[b] >= st.mx[b]; }
    if (kind === DO.RAISE) now.vain = !foes(i).some(t => gap(i, t) <= 3 * 5 * pace(t) + st.card[t].reach || st.card[t].strikes.some(s => s.ranged && gap(i, t) <= s.max) || st.card[t].areas.length > 0);
    for (let t = 0; t < st.n; t++) if (st.side[t] !== st.side[i]) now.sum += st.hp[t];
  }
  const friendAt = (i, t) => { for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && st.card[j].reach && gap(j, t, st.card[j].reach) <= st.card[j].reach) return true; return false; };

  function after(i) {
    const q = now, c = T.c; now = null; if (!q) return; q.ex = st.x[i]; q.ey = st.y[i]; if (faults && c.role && 3 * st.hp[i] < st.mx[i]) { if (MOVE.has(q.kind) && (q.risk || up(i) && inReachOf(i, q.ex, q.ey, watchers(i)) && !q.from)) fault("reactionLow", i); if (q.kind === DO.STRIKE && q.pen <= -8 && foeGap(i, q.x, q.y) <= 5) fault("swungLow", i); } T.acts.push(q); settle();
    if (q.kind === DO.STRIKE) { q.hit = st.lastHit; if (!c.role && q.hit) lastHurt.splice(0, 2, q.b, i); if (!c.role && c.discipline === "pack" && q.hit) hurtBy[st.side[i]] = [q.b, i]; if (c.mind === "tactician" && !c.role) tac.splice(0, 2, i, q.b);
      if (q.hit && up(q.b) && up(i)) { const s = q.s, one = c.mind === "mindless" ? 2 : 1, can = v => v && v >= one && st.left >= (v === 2 ? 0 : 1); q.follow = can(s.grab) && !st.hold[q.b * MAX + i] && canHold(i, q.b) || can(s.knock) && !st.prone[q.b] && !st.card[q.b].immune?.has("prone") && canTrip(c.rank, st.card[q.b].rank); } }
    if (OFFENCE.has(q.kind)) pend = pend.filter(p => !(p.kind === "boon" && (p.t.includes(i) || q.kind === DO.STRIKE && p.t.includes(q.b))));
    if (q.kind === DO.HEAL || q.q && q.q.type === "mend") { const good = q.who.filter((t, k) => st.side[t] === st.side[i] && st.hp[t] > q.hp[k]); if (!good.length) waste("helpWasted"); else if (good.length === 1 && good[0] !== i) pend.push({ kind: "mend", by: i, t: good, down: q.hp[q.who.indexOf(good[0])] === 0 }); }
    if (q.q?.type === "boon") pend.push({ kind: "boon", by: i, t: q.who.filter(t => st.side[t] === st.side[i]), age: 0, last: Math.max(1, ...q.q.conds.map(z => Math.min(3, z.rounds?.flat || 1))) });
  }
  /* the walks a move could have been spared: from where it began to where it came to rest, without a square in these ones' reach left but by a Step */
  function freeWay(i, x, y, ex, ey, moves, who) {
    const shun = new Uint8Array(CELLS); for (let q = 0; q < CELLS; q++) shun[q] = inReachOf(i, q % W, Math.floor(q / W), who) ? 1 : 0; const ok = (u, v, n) => { if (u === ex && v === ey) return n >= 0; if (n < 1) return false; walk(i, u, v, n * pace(i), GOAL.NONE, -1, 5, shun); const s = best2(ex, ey); return dist[s] < 32767 && movesTo(i, s) <= n; };
    return shun[y * W + x] ? stepAway(i, x, y, who).some(([u, v]) => ok(u, v, moves - 1)) || Math.max(Math.abs(ex - x), Math.abs(ey - y)) === 1 && moves > 0 && pace(i) > 1 && stepCost(i, x, y, ex, ey, 0) === 1 : ok(x, y, moves);
  }

  /* is there a square it can walk to this turn from which the way to a foe is shorter? The dozen nearest to a foe are tried */
  function nearerPlace(i) { const at = []; walk(i, T.x, T.y, T.left * pace(i)); for (let q = 0; q < CELLS; q++) { const x = q % W, y = Math.floor(q / W); if (costTo(i, x, y) < 32767 && foeGap(i, x, y) < T.gap && standable(i, x, y)) at.push([foeGap(i, x, y), x, y]); } const reach = Math.max(0, T.reach), now_ = nearestWalk(i, T.x, T.y, reach); return at.sort((p, q) => p[0] - q[0]).slice(0, 12).some(([, x, y]) => nearestWalk(i, x, y, reach) < now_); }

  function end(i) {
    const c = T.c, acts = T.acts, over = st.left, alive = up(i), m = c.role ? null : marks[i], add = (k, n = 1) => { if (m) m[k] += n; }; settle(); hpEnd[i] = st.hp[i]; for (const r of T.rows) r.left += over; if (T.left <= 0) return;
    const moves = acts.filter(q => MOVE.has(q.kind)), blows = acts.filter(q => q.kind === DO.STRIKE), first = blows.find(q => melee(q.s)), attacks = acts.filter(q => OFFENCE.has(q.kind) && !(q.q && !harmful(q.q))), standing = foes(i), gapNow = alive ? foeGap(i, st.x[i], st.y[i]) : 0; let k1 = 0; while (k1 < acts.length && (acts[k1].kind === DO.STAND || acts[k1].kind === DO.CHARGE)) k1++; const run = []; while (k1 < acts.length && MOVE.has(acts[k1].kind) && acts[k1].kind !== DO.CRAWL) run.push(acts[k1++]); const lastOf = run.at(-1), then = acts[k1];
    /* marks, the same for every Mind */
    if (m) { add(M.moves, moves.length); add(M.steps, moves.filter(q => q.kind === DO.STEP).length); add(M.attacks, blows.length); add(M.third, blows.filter(q => q.attacks > 1).length); add(M.shots, blows.filter(q => q.s.ranged).length); add(M.powers, acts.filter(q => q.kind === DO.AREA || q.kind === DO.TRAMPLE).length); add(M.left, over); if (!attacks.length) add(M.quiet); add(M.scare, acts.filter(q => q.kind === DO.DEMORALIZE).length); add(M.raise, acts.filter(q => q.kind === DO.RAISE).length); add(M.trip, acts.filter(q => q.kind === DO.TRIP).length);
      add(M.follow, acts.filter(q => FOLLOWS.has(q.kind)).length); add(M.hold, acts.filter(q => q.kind === DO.HOLD).length); if (moves[0]?.from && moves[0].kind === DO.STEP) add(M.stepOut); add(M.risk, moves.filter(q => q.risk).length); add(M.flank, blows.filter(q => q.flank).length); add(M.small, blows.filter(q => q.sizes && !q.big).length); add(M.fallen, blows.filter(q => !q.up).length); if (alive && !attacks.length && gapNow <= 10) add(M.close); if (alive && !attacks.length && gapNow > T.gap) add(M.off);
      if (first && T.cost) { const all = [...T.foes, ...T.fallen]; if (T.cost[first.b] <= Math.min(...all.map(t => T.cost[t])) + 1) add(M.near); if (T.looks[first.b] <= Math.min(...T.foes.map(t => T.looks[t]))) add(M.weak); if (["healer", "caster"].includes(st.card[first.b].role)) add(M.soft); if (first.b === T.friend) add(M.pack); } }
    /* c. waste, everyone's */
    if (over > 0 && alive && standing.length && !T.afraid && st.held[i] !== 2) { const swing = standing.some(t => c.strikes.some(s => usable(i, s) && s.cost <= over && !s.act && canHit(i, s, t, st.x[i], st.y[i]) && (!s.ranged || c.mind !== "mindless" && attackPenalty(st.attacks, s.agile) + rangePenalty(gap(i, t), s.inc, s.max) >= -7))); if (swing || allows(c, "shield") && shields(i) || allows(c, "scare") && scares(i)) waste("unused", over); }
    waste("thirdStrike", blows.filter(q => q.better).length); if (c.role) { waste("hurtAndSwinging", 3 * T.hp < st.mx[i] ? blows.filter(q => q.shield).length : 0); const w = acts.filter(q => q.doomed); waste("limitedOnDoomed", w.length); for (const r of T.rows) r.bonded += w.filter(q => q.bonded).length; }
    if (moves.length && alive && !T.afraid && standing.length && gapNow >= T.gap && acts.at(-1) && MOVE.has(acts.at(-1).kind)) { let tail = 0; while (tail < acts.length && MOVE.has(acts[acts.length - 1 - tail].kind)) tail++; const f = acts[acts.length - tail]; const careful = c.role === "healer" || c.role === "caster" || !!T.known.length;
      if (!(careful && gapNow > T.gap) && !(c.role && st.bears[i] >= 0) && !f.from && !(T.hurt && gapNow > T.gap)) { const reach = Math.max(0, T.reach); if (nearestWalk(i, st.x[i], st.y[i], reach) >= nearestWalk(i, f.x, f.y, reach)) waste("aimless", tail); } }
    if (c.role) return;

    /* a. never-events */
    if (moves.length > 1 && moves[0].kind === DO.STEP && moves[0].from && !inReachOf(i, moves[0].ex, moves[0].ey, moves[0].known)) never("avoids");
    if (T.in.length && blows.some(q => q.up && q.flank && T.in.includes(q.b) && (q.x !== T.x || q.y !== T.y)) && run.length) never("flanksOnPurpose");
    if (NEVER.flees.minds.includes(c.mind) && moves.length && alive && !T.afraid && !attacks.length && gapNow > T.gap && T.cost && nearestWalk(i, st.x[i], st.y[i], T.reach) >= Math.min(...T.foes.map(t => T.cost[t])) + 2) never("flees");
    { const odd = acts.find(q => [DO.DEMORALIZE, DO.RAISE, DO.TRIP, DO.SHOVE, DO.DISARM].includes(q.kind)); if (odd) never("beyond", "uses an action its Mind doesn't have"); else if (first && T.in.length && !T.in.includes(first.b) && first.b !== T.pack && ["healer", "caster"].includes(st.card[first.b].role) && T.in.every(t => up(t))) never("beyond", "passes by the foe in its reach"); }
    if (c.profile?.flees) { if (T.hp < c.profile.flees * st.mx[i] && !T.stuck && T.foes.length) { for (const r of T.rows) bump(r, "asked", "staysHurt"); if (alive && gapNow <= T.gap) never("staysHurt"); } }
    /* a reaction it had seen, set off for nothing */
    { const risky = run.find(q => q.risk), shot = acts.find(q => q.near && q.away); if (T.afraid); else if (risky && alive && NEVER.provokesForNothing.minds.includes(c.mind)) { const t = then?.kind === DO.STRIKE ? then.b : -1; if (t >= 0 && then.up && T.in.includes(t) && !(then.flank && !flanks(i, T.x, T.y, t))) never("provokesForNothing", `it reached ${st.label[t]} from where it began`); else if (freeWay(i, T.x, T.y, lastOf.ex, lastOf.ey, run.length + over, risky.known)) never("provokesForNothing", "another way to the same square was free"); }
      else if (shot && over > 0) never("provokesForNothing", "an action was left for a Step out first"); }
    for (const q of acts) { if (q.doomed) never("powerOnDoomed", `${q.q.name} on ${st.label[q.who.find(v => st.side[v] !== st.side[i])]}`); if (q.q && harmful(q.q) && q.limited && !q.foes) never("powerOnFallen", q.q.name);
      if (!c.profile?.feeds && q.standing && (q.kind === DO.STRIKE && !q.up || q.onFallen)) never("fallenFirst", q.kind === DO.STRIKE ? `at ${st.label[q.b]}` : "Constrict"); if (q.vain) never("noEffect", q.kind === DO.STRIKE ? "Strike" : q.q?.name ?? (q.kind === DO.RAISE ? "a shield against nobody" : q.kind === DO.DEMORALIZE ? "Demoralize" : "")); }
    if (moves.length > 1 && acts.every(q => MOVE.has(q.kind)) && alive && st.x[i] === T.x && st.y[i] === T.y) never("noEffect", "moves that end where they began");
    if (T.harmed && !acts.length && T.foes.length && alive && !T.afraid && (T.foes.some(t => hits(i, t, T.x, T.y)) || !T.stuck && !st.prone[i] && nearerPlace(i))) never("idleHarmed", `${over} actions left`);
    if (c.mind === "tactician" && alive && run.length && c.flankable && standing.length > 1 && open2(i, st.x[i], st.y[i], standing)) { const n = moves.length, q0 = blows.filter(q => melee(q.s) && up(q.b)).at(-1), t = q0 ? q0.b : -1, fl = t >= 0 && flanks(i, st.x[i], st.y[i], t); walk(i, T.x, T.y, n * pace(i)); const at = []; for (let q = 0; q < CELLS; q++) { const x = q % W, y = Math.floor(q / W); if (costTo(i, x, y) < 32767 && standable(i, x, y) && (t >= 0 ? hits(i, t, x, y, melee) && (!fl || flanks(i, x, y, t)) : foeGap(i, x, y) <= gapNow)) at.push([x, y, movesTo(i, best2(x, y))]); }
      const free = at.find(([x, y, w]) => w <= n && !inReachOf(i, x, y, T.known) && !open2(i, x, y, standing)); if (free) never("openToFlank", `[${free[0]}, ${free[1]}] was as good`); }

    /* b. its own moves */
    const can = t => T.moves && T.moves[t] < T.left, role = t => ["healer", "caster"].includes(st.card[t].role);
    if (first && T.cost && T.foes.length > 1) { const all = c.mind === "mindless" ? [...T.foes, ...T.fallen] : T.foes; own("nearest", T.cost[first.b] <= Math.min(...all.map(t => T.cost[t])) + 1); }
    if (blows.length && alive && standing.some(t => hits(i, t, st.x[i], st.y[i], melee))) { const k = acts.findIndex(q => q.kind === DO.STRIKE); own("onAndOn", !over && acts.slice(k).every(q => OFFENCE.has(q.kind) && q.kind !== DO.DEMORALIZE || FOLLOWS.has(q.kind))); }
    if (c.discipline === "pack" && T.pack >= 0 && T.packBy !== i && T.foes.includes(T.pack) && can(T.pack) && !T.stuck && blows.length) own("packTarget", (first ?? blows[0]).b === T.pack);
    acts.forEach((q, k) => { if (q.follow) own("followUp", !!acts[k + 1] && FOLLOWS.has(acts[k + 1].kind)); if (q.kind === DO.STRIKE && q.sizes) own("biggest", q.big); });
    if (first?.flankOpen) own("flank", first.flank); if (T.charge && !T.afraid) own("charge", acts.some(q => q.kind === DO.CHARGE)); if (T.area) own("area", acts.some(q => q.kind === DO.AREA || q.kind === DO.TRAMPLE));
    if (first && T.moves && T.foes.includes(first.b) && !(c.mind === "tactician" && (role(first.b) || first.b === T.tac))) { const near = T.foes.filter(t => T.moves[t] <= T.moves[first.b]), w = Math.min(...near.map(t => T.looks[t])); if (near.some(t => T.looks[t] !== T.looks[first.b])) own("weakest", T.looks[first.b] === w); }
    if (run[0]?.from && run[0].away && T.left > 1) own("stepOut", !run[0].risk);
    const did = kind => acts.some(q => q.kind === kind); if (did(DO.DEMORALIZE) || blows.some(q => q.scare) || over > 0 && alive && !T.afraid && scares(i)) own("demoralize", did(DO.DEMORALIZE)); if (did(DO.RAISE) || blows.some(q => q.shield) || over > 0 && alive && !T.afraid && shields(i)) own("shield", did(DO.RAISE));
    if (did(DO.TRIP) || first?.trip) own("tripWeapon", did(DO.TRIP));
    if (c.mind === "tactician" && T.moves && blows.length && !T.stuck) { const b = (first ?? blows[0]).b; if (T.tac >= 0 && T.foes.includes(T.tac) && can(T.tac) && T.foes.length > 1) own("sharedTarget", b === T.tac); const soft = T.foes.filter(t => role(t) && can(t)); if (soft.length && T.foes.some(t => !role(t) && can(t)) && !T.known.length) own("softTarget", role(b)); }
    if (T.hold && !T.afraid) own("keepHold", did(DO.HOLD) || did(DO.GRAB)); if (T.moves && !T.stuck && !T.afraid && alive && T.friendFree && !hits(i, T.foes[0], T.x, T.y) && Math.min(...T.foes.map(t => T.moves[t])) >= T.left && !attacks.length) own("together", gapNow > 10);
    if (T.hurt && !T.stuck && !T.afraid && T.gap <= 30) { const gone = alive && gapNow > T.gap && !attacks.length; own("runsWhenHurt", gone); if (T.few) own("knowsItIsLost", gone); }
  }
  return { out, watch: { begin(set) { seed = set.seed; pend = []; T = now = null; shown.fill(0); turns.fill(0); for (const a of marks) a.fill(0); hurtBy[0] = [-1, -1]; hurtBy[1] = [-1, -1]; tac[0] = tac[1] = lastHurt[0] = lastHurt[1] = -1; for (let i = 0; i < st.n; i++) hpEnd[i] = st.hp[i]; }, turn, before, after, end, answer(j) { shown[j] = 1; }, erred(i) { if (T?.i === i) T.erred = true; },
    over() { for (let i = 0; i < st.n; i++) { const c = st.card[i]; if (c.role || turns[i] < 2) continue; const list = out.samples[c.mind] ??= []; if (list.length < SAMPLES) list.push([seed, ...Array.from(marks[i], v => Math.min(300, Math.round(100 * v / turns[i])))]); } } } };
}

/* ---- in words ---- */
const MIND_NAME = { mindless: "Mindless", animal: "Animal", simple: "Simple", cunning: "Cunning", tactician: "Trained tactician" }, per = (n, of, by) => of ? (by * n / of).toFixed(2) : "0", limitOf = (k, m) => typeof NEVER[k].limit === "number" ? NEVER[k].limit : NEVER[k].limit[m];
const wasteWords = r => ({ "actions left over, with a use or not": per(r.left, r.turns, 100), ...Object.fromEntries(Object.keys(WASTE).filter(k => r.waste[k]).map(k => [k, `${per(r.waste[k], r.turns, 100)} (${r.waste[k]})`])), ...(r.bonded ? { "of the limited, the bonded item": r.bonded } : {}) });
const ownWords = (r, m) => Object.fromEntries(Object.keys(OWN).filter(k => r.chance[k]).map(k => [k, `${(100 * (r.made[k] ?? 0) / r.chance[k]).toFixed(1)}% of ${r.chance[k]}${m && OWN[k].built.includes(m) ? "; by construction" : ""}`]));
/** The score for people: by Mind (with each limit, and seeds where a never-event happened), by Discipline, by class. */
export function scoreWords(s) {
  const minds = ALL.filter(m => s.minds[m]).map(m => { const r = s.minds[m], out = {}; for (const [k, d] of Object.entries(NEVER)) { if (!d.minds.includes(m) || k === "staysHurt" && !r.asked.staysHurt) continue; const n = r.never[k] ?? 0, rate = 1000 * n / r.turns, ex = s.examples[`${k}|${m}`] ?? [];
      out[k] = `${rate.toFixed(2)} for 1,000 turns (${n}), limit ${limitOf(k, m)}${rate > limitOf(k, m) ? ": OVER" : ""}${d.built.includes(m) ? "; by construction" : ""}${ex.length ? `; ${ex.map(e => `seed ${e[0]} round ${e[1]}, ${e[2]}${e[3] && `: ${e[3]}`}`).join("; ")}` : ""}`; }
    return [MIND_NAME[m], { turns: r.turns, "never, by 1,000 turns": out, "its own moves, made of those open": ownWords(r, m), "waste, by 100 turns": wasteWords(r) }]; });
  return { byMind: Object.fromEntries(minds), byDiscipline: Object.fromEntries(["none", "pack", "loose", "trained", "drilled"].filter(d => s.disciplines[d]).map(d => { const r = s.disciplines[d]; return [d, { turns: r.turns, "never, by 1,000 turns": Object.fromEntries(Object.entries(r.never).sort().map(([k, n]) => [k, `${per(n, r.turns, 1000)} (${n})`])), "its own moves, made of those open": ownWords(r), "waste, by 100 turns": wasteWords(r) }]; })),
    heroes: Object.fromEntries(Object.values(HEROES).filter(h => s.heroes[h]).map(h => [h, { turns: s.heroes[h].turns, "waste, by 100 turns": wasteWords(s.heroes[h]), ...(s.heroes[h].faults ? { "named faults, counted": s.heroes[h].faults } : {}) }])) };
}
/** The score as single numbers, for holding two against each other: { "cunning: never provokesForNothing": { v, of: what it is counted over, n, by } }. by: what v is for (1,000 turns, 100 turns, or a share in %). */
export function scoreNumbers(s) {
  const o = {}; for (const m of ALL) { const r = s.minds[m]; if (!r) continue; for (const k of Object.keys(NEVER)) if (NEVER[k].minds.includes(m) && k !== "staysHurt") o[`${m}: never ${k}`] = { n: r.never[k] ?? 0, of: r.turns, by: 1000 }; for (const k of Object.keys(OWN)) if (OWN[k].minds.includes(m) && r.chance[k]) o[`${m}: own ${k}`] = { n: r.made[k] ?? 0, of: r.chance[k], by: 100 }; o[`${m}: actions left`] = { n: r.left, of: r.turns, by: 100 }; for (const k of ["unused", "thirdStrike", "aimless", "helpWasted"]) o[`${m}: waste ${k}`] = { n: r.waste[k] ?? 0, of: r.turns, by: 100 }; }
  for (const q of Object.values(o)) q.v = q.by * q.n / q.of; return o;
}
