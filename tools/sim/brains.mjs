/* The simulator's own plain minds, one a side (not the module's file of the same idea, scripts/minds.mjs). THEY ARE STAND-INS: they keep a fight sensible enough to test the rules, and are no picture
   of how these creatures, or real players, would play. Each looks at the state and writes a whole turn as a plan; the engine plays it step by step and asks again when a step has become impossible
   (its target fell, a Strike missed and its Knockdown can't follow), as the module does. What each does, in order (the README says the same):
     everyone               Stands first when prone (Crawls clear first when someone is in its square). "Nearest" is by the way it has to walk. Fleeing: runs. Restrained: Escapes. Grabbed or immobilized: fights whom it
                            reaches, else Escapes; the healer and the caster Escape first, once. Follows a hit with what the Strike lists (Grab, Knockdown), squeezes whom it holds (Constrict), and stays with it.
     Mindless               walks to the nearest foe and Strikes until its actions are gone, third Strike and all. A fallen hero is a foe like any other; of two as near, the one standing. Uses only follow-ups that are free, and an area
                            power whenever it catches one foe, friends or no.
     Animal (Pack)          the foe the pack hurt last while it is up, else the nearest, a fallen one too; flanks (below). Squeezes a fallen one only while nobody who stands is in its reach.
     Simple                 the foe in front of it (the nearest standing), with its biggest attack every time. Doesn't look for flanks.
     Cunning                the foe most likely to drop: one below half its HP before one that is scratched before a fresh one, less what it costs to get there; flanks; Steps out of the reach of a foe seen to use Reactive Strike; Demoralizes; Trips with a weapon made for it.
     Trained tactician      as Cunning, but its side shares one target, and a healer or caster it can get at without provoking comes first; its whole way keeps clear of a known Reactive Strike when there is such a way.
     every monster above Mindless   when it can't Strike this turn and a friend is still on the way too, stops 30 feet short of the foes instead of arriving alone with nothing left, so they arrive together. With a friend in the
                            fight already, or no way to get on but closer, it goes. Alone, it goes only so far as leaves it two moves for the turn in which it Strikes.
     whoever can shoot      shoots or walks in, whichever is worth more; first makes one move to within the first range increment when that leaves two attacks; takes no shot at -11 or worse while something better is open.
     hero who thinks ahead  (skill "sharp", not the default) Steps out of a known Reactive Strike's reach as Cunning does.
     an area power          when it catches two foes or more and no friend, from where it stands or one Stride away; on a single foe when its likely damage beats the best Strikes the same actions buy.
     a power at one foe     (a spell, a gaze) by its likely worth against the best Strikes the same actions buy, from where it stands or one Stride nearer; Cunning and Tactician keep a limited one from a foe under a quarter of its HP, and Step out of a
                            known Reactive Strike before a spell that would be answered. Heals a friend under half its HP; helps those with a foe within 30 feet. Right after a hit: what only follows a hit, when worth more than the next Strike.
     with three actions     and somebody in reach: names its prey or casts Sure Strike in place of a third Strike. Nobody in reach: a charge that brings it there. Trample over two or more, or one when that is worth more (Mindless: always).
     in place of a third attack, the first of these that is open   keeping a hold, Raising a Shield, Demoralize (Cunning, Trained tactician, and the hero up with the best Intimidation; a foe who shares a language first, the others at -4), Retching, a Push it has just earned; a third Strike when none is.
     front-liner            the nearest foe, if it can get there and still Strike; else ONE Stride toward it and no more, so the others keep up. Flanks.
     skirmisher             the same, but goes up to two Strides for a flank, and never ends more than one Stride (its Speed) nearer to the foes than the nearest front-liner,
                            unless a foe is in its reach already.
     healer                 heals first (below). Goes in only once a front-liner is next to a foe, or at a foe within one Stride of it that is as near to it as to the front-liner; else follows one Stride at a time, behind the front-liner.
     caster                 keeps 30 feet away when it can, casts; with nobody to see it follows one Stride at a time, behind the front-liner.
   With no front-liner up, the first of skirmisher, healer, caster who is up leads in that place.
   Flanks: of the ways to get at a foe it takes one that flanks when that costs no action more, in moves as they are really laid, and leaves the Strike; standing in reach already, it Steps into a flank while that leaves it two Strikes, or in place of a third
   Strike at -10. Otherwise nothing better is open to it, and it takes that third Strike. They don't think of cover.
   A plan never says a target's real AC: the minds guess it from their own level. */
import { AIM, AREAS, C, DO, GOAL, MAX, POOLS, STRIKES, areaReady, armsReach, aims, canDemoralize, canHold, canRaise, caught, cornerOk, escapable, fleesFrom, has, holderOf, stuck, caughtIds, atk, attackNumbers, canHit, canStand, chargeReady, clearPlan, dist, flood, foeGap, gap, hitWith, inHand, leg, left as uses, loe, movesTo, oneOk, pace, runs, trod, put, putWay, st, standable, stepCost, up } from "./engine.mjs";
import { aimCandidates } from "../../scripts/area.mjs";
import { attackPenalty, canTrip, degreeOf, gapFt, rangePenalty } from "./rules.mjs";
import { CELLS, W } from "./maps.mjs";
import { hero } from "./party.mjs";   /* the real heroes' minds; the heroes written of below are the plain stand-ins of the tests */

const casts = new Int8Array(POOLS) /* what the plan leaves of each store of spells */, load = new Int8Array(STRIKES), stock = new Int8Array(STRIKES), FAR = 400;

/** What a Strike is worth at a foe `feet` away: its average damage by the chance to hit, a critical hit counted twice. AC is a guess: 15 + 1.5 a level. */
function worth(i, s, feet, attacks) {
  const far = s.ranged ? rangePenalty(feet, s.inc, s.max) : 0; if (far === null) return -1;
  const need = 15 + 1.5 * Math.max(0, st.card[i].level) - s.bonus - far + (s.volley && feet <= s.volley ? 2 : 0) - attackPenalty(attacks, s.agile) + (st.prone[i] ? 2 : 0), hit = Math.min(.95, Math.max(.05, (21 - need) / 20)), crit = Math.min(.95, Math.max(.05, (11 - need) / 20));
  return s.avg * (hit + crit) / s.cost;
}
/** Would it use this Strike, with `left` of the weapon still there (-1: no limit)? The last one of a weapon it also fights with hand to hand is never thrown away, nor one whose number the data doesn't give. */
const usable = (s, left) => left !== 0 && (!s.kept || (left < 0 ? s.returning : left > 1));
const ready = (i, s) => usable(s, s.pool < 0 ? -1 : st.stock[i * STRIKES + s.pool]);
const reachOf = i => { let m = st.card[i].slips && st.card[i].areas.some(a => !a.size && a.type === "emanation") ? 0 : -1; for (const s of st.card[i].strikes) if (!s.ranged && !s.spell && inHand(i, s)) m = Math.max(m, s.reach); return m; };
const farOf = i => { let m = 0; for (const s of st.card[i].strikes) if (s.ranged && ready(i, s) && inHand(i, s)) m = Math.max(m, s.inc || s.max); return m; };

/* which: 1 melee, 2 ranged, 3 either. A shot at -11 or worse (attack penalty and range together) is none, unless `anyShot` is set: nothing better is open */
let anyShot = false;
function best(i, t, x, y, attacks, left, which) {
  const list = st.card[i].strikes, big = st.card[i].mind === "simple"; let b = -1, w = 0;
  for (let k = 0; k < list.length; k++) { const s = list[k]; if (!(which & (s.ranged ? 2 : 1)) || !usable(s, s.pool < 0 ? -1 : stock[s.pool]) || s.armed && st.grip[i] === 2 || s.spell && s.cast !== null && (casts[s.cast] <= 0 || sparing(i, t)) || s.cost + load[k] > left || !canHit(i, s, t, x, y)) continue;
    const feet = s.ranged ? gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) : 0; if (s.ranged && !anyShot && attackPenalty(attacks, s.agile) + rangePenalty(feet, s.inc, s.max) <= -11) continue;
    const v = worth(i, s, feet, attacks) / (1 + load[k]) * (big && !s.ranged ? 1e3 * s.avg : 1); if (v > w) { w = v; b = k; } }
  return b;
}
/* Cunning and above keep what they have only so many of for a foe who isn't nearly down (under a quarter of its HP) */
const sparing = (i, t) => clever(st.card[i]) && st.hp[t] * 4 < st.mx[t];
const arm = i => { for (let k = st.card[i].pools.length - 1; k >= 0; k--) casts[k] = st.uses[i * POOLS + k]; load.set(st.load.subarray(i * STRIKES, (i + 1) * STRIKES)); stock.set(st.stock.subarray(i * STRIKES, (i + 1) * STRIKES)); };
/** What a run of Strikes at t from (x, y) is worth with so many actions, the damage it expects: { all, n: how many } in `run`. */
const run = { all: 0, n: 0 };
function runOf(i, t, x, y, left, which) {
  arm(i); run.all = run.n = 0; let attacks = st.attacks;
  while (left > 0) { const k = best(i, t, x, y, attacks, left, which); if (k < 0) break; const s = st.card[i].strikes[k]; left -= s.cost + load[k]; load[k] = s.reload; if (s.thrown && s.pool >= 0) stock[s.pool]--; if (s.spell && s.cast !== null) casts[s.cast]--; run.all += s.cost * worth(i, s, s.ranged ? gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) : 0, attacks); run.n++; attacks++; }
  return run.all;
}
/* who thinks ahead: Cunning and above, and a hero of the "sharp" kind (the stand-ins are "ordinary" unless asked for otherwise) */
const clever = c => c.role ? c.skill === "sharp" : c.mind === "cunning" || c.mind === "tactician";
/* who Demoralizes: Cunning and above; of the heroes the one up with the best Intimidation, the first of two as good */
const bully = i => { const c = st.card[i]; if (!c.role) return clever(c); for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && st.card[j].intimidation !== null && (st.card[j].intimidation > c.intimidation || st.card[j].intimidation === c.intimidation && j < i)) return false; return true; };
/* someone it holds whose hold runs out at the end of this turn, or -1 */
const slipping = i => { if (st.holds[i]) for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && st.holdLeft[v * MAX + i] === 1 && up(v) && st.card[i].strikes[st.holdBy[v * MAX + i]]?.grab) return v; return -1; };
/** Something better than a third Strike, or for an action left over: writes it and returns true. used: what this plan has already done with such actions. */
const used = { shield: false, scare: false, retch: false };
function filler(i, x, y) {
  const c = st.card[i]; if (!c.role && (c.mind === "mindless" || c.mind === "animal")) return false; const here = x === st.x[i] && y === st.y[i];
  if (!used.shield && canRaise(i) && foeGap(i, x, y) <= 60) { used.shield = true; put(DO.RAISE); return true; }
  if (!used.scare && here && c.intimidation !== null && bully(i)) { let b = -1, d = 1e9; for (let j = 0; j < st.n; j++) if (canDemoralize(i, j) && !has(j, C.FRIGHTENED)) { const g = gap(i, j) + (c.langs.some(l => st.card[j].langs.includes(l)) ? 0 : 100);   /* one who understands it first: the others are at -4 */ if (g < d) { d = g; b = j; } } if (b >= 0) { used.scare = true; put(DO.DEMORALIZE, b); return true; } }
  if (!used.retch && has(i, C.SICKENED)) { used.retch = true; put(DO.RETCH); return true; }
  return false;
}
const spare = (i, left, x, y) => { while (left > 0 && st.pn < 10 && filler(i, x, y)) left--; };
/** Fills what is left of the turn with Strikes at t from (x, y), and with what follows from them. knock: 0 nothing, 1 only what is free, 2 all of it. Returns the actions still left. */
function strikes(i, t, x, y, left, which, knock) {
  const c = st.card[i], here = x === st.x[i] && y === st.y[i]; let attacks = st.attacks, down = st.prone[t] === 1 || !!st.card[t].immune?.has("prone"), squeezed = false; arm(i); anyShot = false;
  const slip = here && knock === 2 ? slipping(i) : -1;
  while (left > 0 && st.pn < 10) {
    if (slip >= 0 && left === 1) { put(DO.HOLD, st.holdBy[slip * MAX + i], slip); left--; break; }
    if (here && c.constrict && st.holds[i] && !squeezed && (c.mind === "mindless" || grip(i) >= 0 || c.mind === "animal" && !standing(i, x, y)) && attacks > 0 && left >= c.constrict.cost && st.lastDo !== DO.CONSTRICT) { squeezed = true; put(DO.CONSTRICT); left -= c.constrict.cost; continue; }
    if (attacks >= 2) {
      const l = st.lastStrike; if (st.pn === 0 && st.lastDo === DO.STRIKE && st.lastHit && st.lastTarget === t && knock === 2 && c.strikes[l].push === 1 && up(t) && canTrip(c.rank, st.card[t].rank)) { put(DO.PUSH, l, t); left--; break; }
      if (filler(i, x, y)) { left--; continue; } }
    /* "Trip" with a weapon that has the trait, when a friend is at the same foe to use it, and it is likelier than not */
    if (attacks === 0 && !down && left >= 2 && here && !c.role && clever(c) && !c.strikes.some(s => s.knock) && tripper(i, t) >= 0 && canTrip(c.rank, st.card[t].rank) && c.athletics >= 6 + Math.max(0, c.level) && helped(i, t)) { put(DO.TRIP, tripper(i, t), t); left--; attacks++; down = true; continue; }
    let k = best(i, t, x, y, attacks, left, which);
    if (k < 0 && which & 2) { anyShot = true; k = best(i, t, x, y, attacks, left, which); if (k >= 0 && nearer(i, t, x, y, c.strikes[k].inc)) { anyShot = false; left--; x = leg.x; y = leg.y; break; } }   /* only a shot at -11 or worse is left: walk nearer, or, when it can't, shoot */
    if (k < 0) break; const s = c.strikes[k];
    for (; load[k] > 0; load[k]--) { put(DO.RELOAD, k); left--; }
    put(DO.STRIKE, k, t); left -= s.cost; attacks++; load[k] = s.reload; if (s.thrown && s.pool >= 0) stock[s.pool]--; if (s.spell && s.cast !== null) casts[s.cast]--;
    const then = here && knock ? followUp(i, s, t, left) : -1; if (then >= 0) { put(DO.AREA, then, t); left -= c.areas[then].cost; break; }   /* a power that asks for a Strike that has hit: if it misses, it thinks again */
    const may = kind => kind === 2 ? knock > 0 : kind === 1 && knock === 2 && left > 0;
    if (may(s.grab) && !(st.hold[t * MAX + i]) && canHold(i, t)) { put(DO.GRAB, k, t); if (s.grab === 1) left--; break; }   /* what comes next hangs on it: it thinks again */
    if (may(s.knock) && !down && canTrip(c.rank, st.card[t].rank)) { put(DO.KNOCKDOWN, k, t); if (s.knock === 1) left--; down = true; }
    else if (s.push === 2 && knock > 0 && left === 0 && canTrip(c.rank, st.card[t].rank)) put(DO.PUSH, k, t);
  }
  anyShot = false;
  /* nothing it can finish this turn, but a shot to load for the next */
  if (left > 0 && which & 2) { for (let k = 0; k < c.strikes.length; k++) if (load[k] > 0) { for (; load[k] > 0 && left > 0; load[k]--, left--) put(DO.RELOAD, k); break; } }
  if (left > 0 && st.pk[st.pn - 1] !== DO.GRAB) spare(i, left, x, y);
  return left;
}
/* the weapon made to Trip that it has in hand and that reaches t, or -1 */
const tripper = (i, t) => st.card[i].strikes.findIndex((s, k) => !s.ranged && s.traits.includes("trip") && inHand(i, s) && gap(i, t, armsReach(i, DO.TRIP, k)) <= armsReach(i, DO.TRIP, k));
/* a foe that stands is in its melee reach from here */
const standing = (i, x, y) => { for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && reaches(i, j, x, y)) return true; return false; };
/** Writes one move from (x, y) toward a place within so many feet of t; false when there is none to make. */
function nearer(i, t, x, y, feet) {
  if (stuck(i) || !feet || st.prone[i] && !(st.pn && (st.pk[0] === DO.STAND || st.pk[0] === DO.CRAWL))) return false; const to = flood(i, x, y, x === st.x[i] && y === st.y[i] ? st.diag : leg.par, FAR, GOAL.RANGE, t, feet); if (to < 0 || dist[to] === 0) return false; putWay(i, to, 1); return leg.used > 0;
}
/** Shoots at t from (x, y). Beyond the first range increment of the shot it would take it first makes one move nearer when that brings it within it and leaves two attacks, or when the shots left are worth more from there. */
function shoot(i, t, x, y, left) {
  arm(i); anyShot = true; const k = best(i, t, x, y, st.attacks, left, 2); anyShot = false; const s = k < 0 ? null : st.card[i].strikes[k];
  if (s?.inc && left > 1 && gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) > s.inc) { const now = runOf(i, t, x, y, left, 2), pn = st.pn, pathN = st.pathN, par = leg.par;
    if (nearer(i, t, x, y, s.inc)) { const then = runOf(i, t, leg.x, leg.y, left - 1, 2); if (leg.there && run.n >= 2 || then > now) { x = leg.x; y = leg.y; left--; } else { st.pn = pn; st.pathN = pathN; leg.par = par; } } }
  strikes(i, t, x, y, left, 2, 0);
}
/** The foe it can hit from (x, y) with a melee (1) or ranged (2) Strike and that is nearest (as near: one that stands before one that lies), or -1. */
function nearestHit(i, x, y, which) {
  let b = -1, d = 1e9; for (let j = 0; j < st.n; j++) { if (!aims(i, j)) continue; const g = gapFt(x, y, st.sz[i], st.x[j], st.y[j], st.sz[j]) + (up(j) ? 0 : 1); if (g >= d) continue;
    for (const s of st.card[i].strikes) if (which & (s.ranged ? 2 : 1) && ready(i, s) && inHand(i, s) && (s.ranged || !s.spell) && canHit(i, s, j, x, y)) { b = j; d = g; break; } }
  return b;
}
/** Can't get to anyone: the place it can get to that is nearest to a foe, or -1 when it stands as near as it gets. Call right after a flood that found nothing. */
function closest(i, x0, y0) {
  let b = -1, d = foeGap(i, x0, y0), c = 0;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] === 0) continue; const q = s >> 1, x = q % W, y = (q - x) / W; if (!standable(i, x, y)) continue; const g = foeGap(i, x, y); if (g < d || (g === d && b >= 0 && dist[s] < c)) { b = s; d = g; c = dist[s]; } }
  return b;
}
/** Up off the floor. Someone in its square ("Prone and Incapacitated Creatures") means a Crawl to a free square next to it first. Writes the steps and leaves where it is then in
    `leg` (par -1: it has to stay down). Returns the actions left. */
function rise(i, left) {
  leg.x = st.x[i]; leg.y = st.y[i]; leg.par = st.diag; if (stuck(i)) { leg.par = -1; return left; } if (canStand(i)) { put(DO.STAND); return left - 1; }
  for (let d = 0; d < 9; d++) { const x = st.x[i] + d % 3 - 1, y = st.y[i] + Math.floor(d / 3) - 1; if (d === 4 || pace(i) < 2 || stepCost(i, st.x[i], st.y[i], x, y, st.diag) !== 1 || !standable(i, x, y) || !empty(i, x, y)) continue;
    put(DO.CRAWL, x, y); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = st.y[i] * W + st.x[i]; st.path[st.pathN++] = y * W + x; leg.x = x; leg.y = y; if (x !== st.x[i] && y !== st.y[i]) leg.par = 1 - leg.par;
    if (left > 1) put(DO.STAND); return Math.max(0, left - 2); }
  leg.par = -1; return left;
}
function empty(i, x, y) { const n = st.sz[i]; for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { const f = st.low[v * W + u]; if (f >= 0 && f !== i) return false; } return true; }
/** Where i starts from this turn, once up: { x, y, par, left } in `me`; false when the turn is used up (it had to stay down and hit whom it could, or getting up took it all). */
export const me = { x: 0, y: 0, par: 0, left: 0 };
export function start(i, left) {
  me.x = st.x[i]; me.y = st.y[i]; me.par = st.diag; me.left = left; if (!st.prone[i]) return true;
  me.left = left = rise(i, left); if (!left) return false;
  if (leg.par < 0) { let w = 1, f = nearestHit(i, me.x, me.y, 1); if (f < 0) f = nearestHit(i, me.x, me.y, w = 2); if (f >= 0) strikes(i, f, me.x, me.y, left, w, 0); return false; }
  me.x = leg.x; me.y = leg.y; me.par = leg.par; return true;
}

/* ---- walking and Striking ---- */
/* a friend of i who is up has a foe in its reach, so there may be a flank to find (saves looking for one) */
function helped(i, on = -1) { for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && st.card[j].reach) for (let t = 0; t < st.n; t++) if (st.side[t] !== st.side[i] && up(t) && (on < 0 || on === t) && st.card[t].flankable && gap(j, t, st.card[j].reach) <= st.card[j].reach) return true; return false; }
/** Melee when in reach; from farther off whichever is worth more, its shots or a walk and a blow (shots = false: never shoots while it has a melee Strike). Starts from `me`. want: the foe it is after. dash: up to two Strides for a flank.
    team: a hero, who goes in only if it can still Strike, and else takes one Stride; back: no nearer to the foes than this (st.back). */
function fighter(i, { want = -1, shots = true, knock = 0, flank = true, dash = false, team = false, back = 0, wait = false } = {}) {
  const c = st.card[i], reach = reachOf(i), far = farOf(i), most = pace(i); if (reach < 0) return shooter(i, far);
  if (st.holds[i]) { const v = grip(i); if (v >= 0) { want = v; flank = false; } }   /* it stays with whom it holds */
  let { x, y, left, par } = me, t = -1, to = -1, steps = 99; const known = c.mind === "tactician" ? dreaded(i) : null;
  /* steps: how many moves the way takes as they are really laid. A tactician looks for a way that sets off no known Reactive Strike first */
  const find = () => { st.back = back; t = to = -1; if (want >= 0 && up(want)) { if (known) { st.shun = known; to = flood(i, x, y, par, FAR, GOAL.REACH, want, reach); st.shun = null; if (to >= 0 && movesTo(i, to) >= left) to = -1; } if (to < 0) to = flood(i, x, y, par, FAR, GOAL.REACH, want, reach); if (to >= 0) t = want; } if (to < 0) to = flood(i, x, y, par, FAR, GOAL.REACH, -1, reach); st.back = 0; steps = to < 0 ? 99 : movesTo(i, to); };
  find();
  /* a foe that has shown Reactive Strike has it in reach: a Step out first, or it stays and fights whom it can */
  if (to >= 0 && dist[to] > 1 && clever(c) && left > 1 && watched(i, x, y)) { const x0 = x, y0 = y, par0 = par, pn = st.pn, pathN = st.pathN, q = stepOut(i, x, y, par, to); if (q) { x = q.x; y = q.y; par = q.par; left--; find(); }
    if (!q || steps >= left) { const f = nearestHit(i, x0, y0, 1); if (f >= 0) { if (q) { st.pn = pn; st.pathN = pathN; left++; x = x0; y = y0; leg.par = par0; } return void strikes(i, f, x, y, left, 1, knock); } } }
  let flanking = false;
  if (flank && steps < left + (st.attacks > 1 ? 1 : 0) && helped(i)) {
    /* squares it may walk for a flank: as many Strides as it takes anyway; from where it stands, a Step */
    const room = dash && left > 1 ? most * Math.max(left - 1, steps) : steps > 0 ? most * steps : left > 2 || st.attacks > 1 && !agile(i) ? 1 : 0;
    st.back = back; st.shun = known; const f = flood(i, x, y, par, room, GOAL.FLANK, t, reach); st.back = 0; st.shun = null;
    /* only with a Strike left once it is there, and (but for the skirmisher) for no move more; a Step in place of a third Strike is the one exception. `to` is looked for again, because this search has written over its way */
    if (f >= 0) { const n = movesTo(i, f); if (n < left && (dash || n <= Math.max(1, steps)) || steps === 0 && left === 1 && n === 1) { to = f; steps = n; flanking = true; } } if (!flanking) find();
  }
  const near = to >= 0 && (steps < left || flanking);
  /* with both kinds of Strike: shooting from here (or one move nearer) against walking in, by the damage each expects; as good: it shoots */
  if (shots && far && (!near || steps > 0 && !st.holds[i])) { const f = nearestHit(i, x, y, 2);
    if (f >= 0) { let go = !near; if (near) { const a = runOf(i, f, x, y, left, 2), q = to >> 1, u = q % W, v = (q - u) / W, g = t >= 0 && reaches(i, t, u, v) ? t : nearestHit(i, u, v, 1); go = g < 0 || a >= runOf(i, g, u, v, left - steps, 1); } if (go) return shoot(i, f, x, y, left); } }
  if (team && !near) { leg.used = 0; leg.x = x; leg.y = y; if (to >= 0 && !back) putWay(i, to, 1); else advance(i, back); return spare(i, left - leg.used, leg.x, leg.y); }
  if (wait && to >= 0 && !near && friendsComing(i)) {   /* nothing to gain by arriving now: up to 30 feet from the nearest foe (less for the slow, who couldn't Strike from there next turn), and no nearer */
    const keep = Math.min(30, 2 * c.speed + reach); if (foeGap(i, x, y) > keep) { putWay(i, to, left, (u, v) => foeGap(i, u, v) >= keep); if (leg.used) return spare(i, left - leg.used, leg.x, leg.y); } }
  /* alone: no farther than leaves it two moves for the turn in which it Strikes; the actions over go to what `spare` knows, or to waiting */
  if (wait && to >= 0 && !near && steps < 99 && steps - 2 < left && alone(i)) { leg.used = 0; leg.x = x; leg.y = y; if (steps > 2) putWay(i, to, steps - 2); return spare(i, left - leg.used, leg.x, leg.y); }
  if (to < 0) { to = closest(i, x, y);
    if (to < 0) { if (st.maul || team) return spare(i, left, x, y); st.maul = 1; find(); if (to < 0) return spare(i, left, x, y); } }   /* no way nearer to anyone standing: the fallen */
  if (dist[to] > 0) {
    putWay(i, to, left); if (!leg.used) { const f = nearestHit(i, x, y, 1); if (f >= 0) strikes(i, f, x, y, left, 1, knock); else spare(i, left, x, y); return; }   /* the way is there but friends stand all along it: whoever is in reach will do */
    left -= leg.used; x = leg.x; y = leg.y; if (!left) return; if (!leg.there) return spare(i, left, x, y); }
  if (t < 0 || !reaches(i, t, x, y)) t = flanking ? flanked(i, x, y) : nearestHit(i, x, y, 1); if (t >= 0) strikes(i, t, x, y, left, 1, knock); else spare(i, left, x, y);
}
const grip = i => { for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && up(v)) return v; return -1; };
const alone = i => { for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j)) return false; return true; };
/* the squares i would be in reach of such a foe in (`watched`), or null when no foe is one */
const fear = new Uint8Array(CELLS);
function dreaded(i) { let any = false; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && st.seen[j] && st.react[j] && up(j)) any = true; if (!any) return null; for (let q = 0; q < CELLS; q++) fear[q] = watched(i, q % W, Math.floor(q / W)) ? 1 : 0; return fear; }
/* a friend is up, and none has a foe in reach yet */
function friendsComing(i) { let any = false; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j)) { any = true; if (foeGap(j, st.x[j], st.y[j]) <= Math.max(5, st.card[j].reach)) return false; } return any; }
/** Standing at (x, y), is it in reach of a foe that has been seen to use Reactive Strike and has a reaction left? */
export function watched(i, x, y) { for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !st.seen[j] || !st.react[j] || !up(j)) continue; for (const k of st.card[j].reactive) { const r = st.card[j].strikes[k].reach; if (gapFt(st.x[j], st.y[j], st.sz[j], x, y, st.sz[i], r) <= r) return true; } } return false; }
/** Writes a Step to a square out of such a foe's reach, the one nearest to where `to` (a flooded state) lies: { x, y, par }, or null when there is none. */
function stepOut(i, x, y, par, to = -1) {
  if (pace(i) < 2) return null;
  const q = to >= 0 ? to >> 1 : -1, gx = q % W, gy = Math.floor(q / W); let b = null, w = 1e9; for (let d = 0; d < 9; d++) { if (d === 4) continue; const u = x + d % 3 - 1, v = y + Math.floor(d / 3) - 1; if (stepCost(i, x, y, u, v, par) !== 1 || !standable(i, u, v) || watched(i, u, v)) continue; const g = q >= 0 ? Math.max(Math.abs(u - gx), Math.abs(v - gy)) + (u !== x && v !== y ? .1 : 0) : -foeGap(i, u, v); if (g < w) { w = g; b = { x: u, y: v, par: u !== x && v !== y ? 1 - par : par }; } }
  if (b) { put(DO.STEP, b.x, b.y); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = y * W + x; st.path[st.pathN++] = b.y * W + b.x; leg.par = b.par; } return b;
}
/** Whom a Cunning monster or a Trained tactician goes for (the file's head says how), or -1 for the nearest. */
function choose(i) {
  const c = st.card[i], team = c.mind === "tactician", reach = reachOf(i), most = pace(i), known = team ? dreaded(i) : null; if (reach < 0) return -1; let b = -1, w = -1e9; const wary = watched(i, me.x, me.y) ? 1 : 0;
  for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j)) continue; let n = 0, safe = true;   /* safe: it gets there without leaving a square in reach of a known Reactive Strike (but by the Step out it begins with) */
    if (!reaches(i, j, me.x, me.y)) { const way = () => { const s = flood(i, me.x, me.y, me.par, most * (me.left - 1), GOAL.REACH, j, reach); return s < 0 ? 99 : movesTo(i, s) + wary; }; if (known) { st.shun = known; n = way(); st.shun = null; safe = n < me.left; } if (!known || !safe) n = way(); if (n >= me.left) continue; }
    const part = st.hp[j] / st.mx[j], v = (part < .5 ? 2 : part < 1 ? .5 : 0) + (team ? (j === st.mark[st.side[i]] ? 1.5 : 0) + (safe && (st.card[j].role === "caster" || st.card[j].role === "healer") ? 2 : 0) : 0) - .9 * n; if (v > w) { w = v; b = j; } }
  if (team && b >= 0) st.mark[st.side[i]] = b; return b;
}
/* ---- areas ---- */
const foeList = [];
/** The best use of an area power from (x, y): { k, aim, foes } or null. many: the fewest foes it must catch; anyone: friends caught don't matter. */
function areaFrom(i, x, y, left, many, anyone, cap) {
  let b = null; const c = st.card[i];
  for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (AIMED.has(a.type) || !areaReady(i, k) || a.cost > left || a.cost > 1 && a.pool != null && clever(c) && a.traits.includes("manipulate") && watched(i, x, y)) continue; if (foeGap(i, x, y) > a.size + (a.range ?? 0)) continue;
    for (const s of aimCandidates(a, { square: [x, y], size: st.sz[i] }, foeList, { range: a.range, cap })) { const p = s.at ?? s.toward ?? [0, 0]; if (p[0] < 0 || p[1] < 0 || p[0] >= AIM) continue; const aim = p[1] * AIM + p[0]; if (a.type === "burst" && !cornerOk(i, k, aim, x, y)) continue; const g = caught(i, k, aim, x, y); if (g.friends && !anyone) continue;
      let n = g.foes; if (!a.parts.length && n) for (const t of caughtIds) if (st.side[t] !== st.side[i] && up(t) && a.res[1].conds.length && a.res[1].conds.every(q => has(t, q.k) >= q.v)) n--;   /* nothing new for that one */
      if (n >= many && (!b || n > b.foes || n === b.foes && a.parts.length && !b.hurts)) b = { k, aim, foes: n, hurts: a.parts.length > 0 }; } }
  return b;
}
const AIMED = new Set(["one", "mend", "boon"]);   /* aimed at someone, not at a place */
function area(i) {
  const c = st.card[i]; if (!c.areas.length || c.role) return false; foeList.length = 0; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) foeList.push({ square: [st.x[j], st.y[j]], size: st.sz[j] });
  const { x, y, par, left } = me, dull = c.mind === "mindless", many = dull ? 1 : 2; if (!foeList.length || left < 1) return false; let b = foeList.length < many ? null : areaFrom(i, x, y, left, many, dull, 72); if (b) { put(DO.AREA, b.k, b.aim); return true; } if (dull) { b = pick(i, x, y, left); if (b) { put(DO.AREA, b.k, b.aim); return true; } return false; }
  let cheap = 9; c.areas.forEach((a, k) => { if (areaReady(i, k)) cheap = Math.min(cheap, a.cost); }); if (dull) return false; if (c.areas.every(a => AIMED.has(a.type)) || foeList.length < many || left <= cheap || st.holds[i] || clever(c) && watched(i, x, y)) return onOne(i);
  /* one Stride away: a few of the places it can get to, the nearest to walk first */
  flood(i, x, y, par, pace(i)); const at = []; for (let s = 0; s < CELLS * 2; s++) if (dist[s] !== 32767 && dist[s] > 0 && dist[s] <= dist[s ^ 1]) { const q = s >> 1, u = q % W, v = (q - u) / W; if ((u + v) % 2 === 0 && standable(i, u, v)) at.push(s); } at.sort((p, q) => dist[p] - dist[q]);
  let w = -1; for (let z = 0; z < at.length; z += Math.max(1, Math.floor(at.length / 16))) { const q = at[z] >> 1, u = q % W, v = (q - u) / W, f = areaFrom(i, u, v, left - 1, many, false, 24); if (f && (!b || f.foes > b.foes)) { b = f; w = at[z]; } }
  if (!b) return onOne(i); putWay(i, w, 1); if (!leg.there) { clearPlan(); return false; } put(DO.AREA, b.k, b.aim); return true;
}
/** On a single foe, from where it stands: when the damage it expects beats the best Strikes the same actions could make (walking up to a foe included). The save is a guess, 5 + its own level, as the AC is. */
function onOne(i) {
  const c = st.card[i]; let { x, y, par, left } = me, b = areaFrom(i, x, y, left, 1, false, 72), all = -1, steps = 0; if (b) { const t = foeOf(i); all = t < 0 || rare(i, c.areas[b.k]) && sparing(i, t) ? -1 : gain(i, c.areas[b.k], t); }
  const p = pick(i, x, y, left); if (p && p.worth > all) { b = p; all = p.worth; }
  /* a spell in reach of a known Reactive Strike: a Step out first, when that leaves the actions for it; without them it does something else */
  if (b && clever(c) && c.areas[b.k].traits.includes("manipulate") && watched(i, x, y)) { const pn = st.pn, pathN = st.pathN, q = left > c.areas[b.k].cost && !stuck(i) ? stepOut(i, x, y, par) : null, n = q && AIMED.has(c.areas[b.k].type) ? pick(i, q.x, q.y, left - 1) : null; st.pn = pn; if (!n) { st.pathN = pathN; b = null; } else { st.pn = pn + 1; if (n.worth <= strikesFor(i, x, y, par, c.areas[n.k].cost + 1)) { st.pn = pn; st.pathN = pathN; return false; } put(DO.AREA, n.k, n.aim); return true; } }
  /* nobody in range of any: one Stride nearer, when that leaves the actions for it */
  if (!b && left > 1 && !stuck(i) && !(clever(c) && watched(i, x, y))) { let far = 0; c.areas.forEach((a, k) => { if (a.type === "one" && !a.needs && a.cost < left && areaReady(i, k)) far = Math.max(far, a.range ?? c.reach); }); const to = far && foeGap(i, x, y) > far ? flood(i, x, y, par, pace(i), GOAL.RANGE, -1, far) : -1;
    if (to >= 0) { const q = to >> 1, u = q % W, v = (q - u) / W, n = pick(i, u, v, left - 1); if (n && n.worth > strikesFor(i, x, y, par, c.areas[n.k].cost + 1)) { flood(i, x, y, par, pace(i), GOAL.RANGE, -1, far); putWay(i, to, 1); if (leg.there) { put(DO.AREA, n.k, n.aim); return true; } clearPlan(); } } }
  if (!b || all <= 0 || all <= strikesFor(i, x, y, par, c.areas[b.k].cost)) return false; put(DO.AREA, b.k, b.aim); return true;
}
/* the one foe the area just looked at catches (areaFrom's last word isn't its best aim, so: the nearest standing one it could mean) */
const foeOf = i => { let b = -1, d = 1e9; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && gap(i, j) < d) { d = gap(i, j); b = j; } return b; };
/* there are only so many of it: a spell from a slot, or a power that has to come back */
const rare = (i, a) => a.pool != null || !!a.wait;
/* what a condition is worth for each point of it, in Strikes of the one who has it (a guess); a length counts up to three rounds */
export const ILLS = { [C.FRIGHTENED]: .25, [C.SICKENED]: .35, [C.CLUMSY]: .15, [C.ENFEEBLED]: .15, [C.STUPEFIED]: .1, [C.DRAINED]: .3, [C.SLOWED]: .5, [C.STUNNED]: .5, [C.OFFGUARD]: .25, [C.IMMOBILIZED]: .3, [C.FLEEING]: .8, [C.DAZZLED]: .15, [C.PARALYZED]: 1.5, [C.FATIGUED]: .15, [C.SPEED]: .01 };
const strikeOf = level => 5 + 1.5 * Math.max(0, level); export const meanOf = parts => parts.reduce((s, p) => s + p.n * (p.d + 1) / 2 + p.flat, 0);
/** What a power is worth at foe t, in damage: what it deals on the average (lasting damage counted twice) and what its conditions are worth. The save is a guess, 5 + its own level, as the AC is. */
function gain(i, a, t) {
  const hurt = meanOf(a.parts.filter(p => !p.pers)), burns = 2 * meanOf(a.parts.filter(p => p.pers)), one = strikeOf(st.card[t].level), mod = 5 + Math.max(0, st.card[i].level), of = r => { let v = r.mult * (hurt + burns) + 2 * meanOf(r.pers) + (r.prone && !st.prone[t] ? .35 * one : 0) + (r.push ? .1 * one : 0); for (const c of r.conds) if (has(t, c.k) < c.v) v += (ILLS[c.k] ?? 0) * (c.v - has(t, c.k)) * one * (c.rounds ? Math.min(3, c.rounds.n * (c.rounds.d + 1) / 2 + c.rounds.flat) : 1); return v; };
  if (!a.save) return of(a.res[1]); let all = 0; for (let f = 1; f <= 20; f++) all += of(a.res[degreeOf(f + mod, a.dc, f)]); return all / 20;
}
/** The best use, from (x, y), of what is aimed at someone: { k, aim, worth } or null. A foe for a power at one creature, a friend (or itself) for healing or help. */
function pick(i, x, y, left) {
  const c = st.card[i]; let b = null; const offer = (k, aim, w) => { if (w <= 0) return; const more = b ? w / c.areas[k].cost - b.worth / c.areas[b.k].cost : 1; if (more > 1e-9 || more > -1e-9 && rare(i, c.areas[k]) && w > b.worth) b = { k, aim, worth: w }; };   /* worth an action; of a day's spell that is worth as much each way, the biggest */
  for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (!AIMED.has(a.type) || a.cost > left || !areaReady(i, k)) continue;
    if (a.type === "one") { for (let t = 0; t < st.n; t++) if (st.side[t] !== st.side[i] && up(t) && oneOk(i, k, t, x, y) && !(rare(i, a) && sparing(i, t))) { caught(i, k, t, x, y); let w = 0; for (const v of caughtIds) w += gain(i, a, v); if (caughtIds[0] === t) offer(k, t, w); } }
    else if (a.type === "mend") { const one = meanOf(a.parts); if (a.size) { caught(i, k, i, x, y); let w = 0; for (const t of caughtIds) w += (st.side[t] === st.side[i] ? 1 : -1) * Math.min(one, st.mx[t] - st.hp[t]); if (caughtIds.some(t => st.side[t] === st.side[i] && 2 * st.hp[t] < st.mx[t])) /* not a day's spell for a scratch */ offer(k, i, w); } else for (let t = 0; t < st.n; t++) if (st.side[t] === st.side[i] && !st.dead[t] && 2 * st.hp[t] < st.mx[t]) { caught(i, k, t, x, y); if (caughtIds.length) offer(k, t, 1.2 * Math.min(one, st.mx[t] - st.hp[t])); } }
    else { const good = t => { if (foeGap(t, st.x[t], st.y[t]) > 30) return 0; let w = 0; for (const q of a.conds) { if (has(t, q.k) >= q.v) return 0; const s = strikeOf(st.card[t].level); w += q.v * (q.k === C.HEARTENED ? .1 * s * (a.next ? 1 : 2) : q.k === C.STRONGER ? 1.2 : q.k === C.GUARDED ? .15 * s : .05 * s) * Math.min(3, q.rounds.flat); } return w; };
      if (a.size) { caught(i, k, i, x, y); let w = 0; for (const t of caughtIds) w += good(t); offer(k, i, w); } else for (let t = 0; t < st.n; t++) if (st.side[t] === st.side[i] && up(t)) { caught(i, k, t, x, y); if (caughtIds.length) offer(k, t, good(t)); } } }
  return b;
}
/** What so many actions would buy in Strikes from (x, y), walking up to someone included. */
function strikesFor(i, x, y, par, cost) {
  let t = nearestHit(i, x, y, 3), w = t < 0 ? 0 : runOf(i, t, x, y, cost, 3); const reach = reachOf(i);
  if (reach >= 0 && cost > 1 && !stuck(i)) { const to = flood(i, x, y, par, pace(i) * (cost - 1), GOAL.REACH, -1, reach), n = to < 0 ? 99 : movesTo(i, to); if (n > 0 && n < cost) { const q = to >> 1, u = q % W, v = (q - u) / W; t = nearestHit(i, u, v, 1); if (t >= 0) w = Math.max(w, runOf(i, t, u, v, cost - n, 1)); } }
  return w;
}
/** A power that may only follow a Strike that hit ("The creature hit with a jaws Strike on its last action ..."), ready and worth its actions: more than Strikes at the penalty it has by then. */
function followUp(i, s, t, left) {
  const c = st.card[i]; let b = -1, w = 0; for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (a.needs !== "hit" || a.cost > left || !areaReady(i, k) || !hitWith(a, s) || !up(t) || rare(i, a) && sparing(i, t) || gap(i, t, Math.max(5, c.reach)) > (a.range ?? Math.max(5, c.reach))) continue; const v = gain(i, a, t); if (v > w) { w = v; b = k; } } return b;
}
/** It flees: each Stride to where it is farthest from what it fears. */
function flee(i) {
  const g = fleesFrom(i); if (stuck(i)) return void escape(i); if (!start(i, st.left) || g < 0) return; let { x, y, par, left } = me; const far = (u, v) => gapFt(u, v, st.sz[i], st.x[g], st.y[g], st.sz[g]);
  for (; left > 0; left--) { flood(i, x, y, par, pace(i)); let b = -1, w = far(x, y), n = 0; for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s]) continue; const q = s >> 1, u = q % W, v = (q - u) / W, d = far(u, v); if (d < w || d === w && (b < 0 || dist[s] >= n) || !standable(i, u, v)) continue; b = s; w = d; n = dist[s]; }
    if (b < 0) return; const pn = st.pn, pathN = st.pathN; putWay(i, b, 1); if (!leg.used) return; if (far(leg.x, leg.y) < far(x, y)) { st.pn = pn; st.pathN = pathN; return; }   /* the way there ends short, nearer to what it fears: it stays */
    x = leg.x; y = leg.y; par = leg.par; }
}
/** One try to get free, when there is something to get free of. */
export function escape(i) { if (st.noEsc[i]) return false; const g = holderOf(i); if (g < 0 && !escapable(i)) return false; put(DO.ESCAPE, g); return true; }
/** Held, or fixed where it is: true when that settles the turn. */
function heldFast(i) {
  const c = st.card[i]; if (st.held[i] === 2) { escape(i); return true; } if ((c.role === "healer" || c.role === "caster") && st.left === 3 && escape(i)) return true;
  if (c.role === "healer" && st.left >= 2 && st.heals[i] > 0) { const t = neediest(i); if (t >= 0 && gap(i, t) <= c.heal.range && loe(st.x[i], st.y[i], 1, st.x[t], st.y[t], st.sz[t])) { put(DO.HEAL, 0, t); return true; } }
  me.x = st.x[i]; me.y = st.y[i]; me.par = st.diag; me.left = st.left; if (area(i)) return true; let w = 1, f = grip(i); if (f < 0 || !reaches(i, f, me.x, me.y)) f = nearestHit(i, me.x, me.y, 1); if (f < 0) f = nearestHit(i, me.x, me.y, w = 2);
  if (f >= 0) { strikes(i, f, me.x, me.y, st.left, w, c.role ? 0 : c.mind === "mindless" ? 1 : 2); if (st.pn) return true; } if (!escape(i)) spare(i, st.left, me.x, me.y); return true;
}
const agile = i => st.card[i].strikes.some(s => !s.ranged && s.agile);   /* its third Strike is at -8, not -10 */
const reaches = (i, t, x, y) => st.card[i].strikes.some(s => !s.ranged && inHand(i, s) && canHit(i, s, t, x, y));
/* of the foes it reaches from here, one it flanks (attackNumbers knows), the most hurt first */
function flanked(i, x, y) { let b = -1; for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j)) continue; const s = st.card[i].strikes.find(q => !q.ranged && inHand(i, q) && canHit(i, q, j, x, y)); if (!s) continue; if (b < 0) { b = j; continue; } const off = isOff(i, s, j, x, y); if (off && (!isOff(i, s, b, x, y) || st.hp[j] < st.hp[b])) b = j; } return b; }
const isOff = (i, s, t, x, y) => { attackNumbers(i, s, t, x, y, 0); return atk.off; };
/** Nothing to swing: shoot the nearest it can see, or walk to where it can. */
function shooter(i, far) {
  let { x, y, left } = me; if (!far) return; if (left > 1 && clever(st.card[i]) && watched(i, x, y)) { const q = stepOut(i, x, y, me.par); if (q) { me.x = x = q.x; me.y = y = q.y; me.par = q.par; left--; } } let t = nearestHit(i, x, y, 2);
  if (t < 0) { const to = flood(i, x, y, me.par, FAR, GOAL.RANGE, -1, far); if (to < 0) { const c = closest(i, x, y); if (c >= 0) putWay(i, c, left); return; } putWay(i, to, left); left -= leg.used; x = leg.x; y = leg.y; if (!left || !leg.there) return; t = nearestHit(i, x, y, 2); }
  if (t >= 0) shoot(i, t, x, y, left);
}

/* ---- the heroes: approaching together ---- */
/** How far the front is from the foes, for i: the gap of the nearest other front-liner who is up; with none, of whoever leads in that place. 0: i is a front-liner or leads itself, and nothing holds it back. */
const LEADS = ["front-liner", "skirmisher", "healer", "caster"];
export function frontGap(i) {
  let role = LEADS.length; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j)) role = Math.min(role, LEADS.indexOf(st.card[j].role)); if (st.card[i].role === LEADS[role]) return 0;
  let d = 1e9; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j) && st.card[j].role === LEADS[role]) d = Math.min(d, foeGap(j, st.x[j], st.y[j])); return d;
}
/** One Stride along the way to the nearest foe (or to where it is nearest to one), ending no nearer to the foes than `back` feet. */
export function advance(i, back, goal = GOAL.REACH, feet = reachOf(i)) {
  leg.used = 0; let to = flood(i, me.x, me.y, me.par, FAR, goal, -1, feet); if (to < 0) to = closest(i, me.x, me.y); if (to >= 0) putWay(i, to, 1, back ? (x, y) => foeGap(i, x, y) >= back : null);
}
/* a friend who is dying, else the most hurt one below half its HP, or -1 */
function neediest(i) { let t = -1, low = .5; for (let j = 0; j < st.n; j++) { if (st.side[j] !== st.side[i] || st.dead[j]) continue; const part = st.out[j] ? -1 - st.dying[j] : st.hp[j] / st.card[j].hp; if (part < low) { low = part; t = j; } } return t; }
/** The healer: a friend who is dying, else the most hurt one below half its HP, gets the two-action heal while it has any left; else it fights. */
function healer(i, left) {
  const h = st.card[i].heal, t = st.heals[i] > 0 ? neediest(i) : -1;
  if (t >= 0 && left >= 2) {
    if (gap(i, t) <= h.range && loe(st.x[i], st.y[i], 1, st.x[t], st.y[t], st.sz[t])) { put(DO.HEAL, 0, t); left -= 2; if (!left) return; return void (canStand(i) ? put(DO.STAND) : after(i)); }
    if (left === 3 && !st.prone[i]) { const to = flood(i, st.x[i], st.y[i], st.diag, pace(i), GOAL.RANGE, t, h.range); if (to >= 0) { putWay(i, to, 1); if (leg.there) return void put(DO.HEAL, 0, t); clearPlan(); } }
  }
  if (!start(i, left)) return; const front = frontGap(i);
  const near = foeGap(i, me.x, me.y);
  if (front <= 5 || near <= front && near <= st.card[i].speed) fighter(i, { team: true }); else advance(i, front + 5);
}
/* one action left after the heal: swing if someone is there */
function after(i) { const t = nearestHit(i, st.x[i], st.y[i], 1); if (t >= 0) strikes(i, t, st.x[i], st.y[i], 1, 1, 0); }
/** The caster: keeps 30 feet away when it can, and casts from there. */
function caster(i, left) {
  if (!start(i, left)) return; let { x, y } = me; left = me.left; const KEEP = 30, g = foeGap(i, x, y), front = frontGap(i);
  if (left === 3 && clever(st.card[i]) && watched(i, x, y)) { const q = stepOut(i, x, y, me.par); if (q) { x = q.x; y = q.y; left--; const f = nearestHit(i, x, y, 2); if (f >= 0) return void strikes(i, f, x, y, left, 2, 0); return; } }
  if (g < KEEP && left !== 2) {   /* with two actions left the spell comes first */
    flood(i, x, y, me.par, pace(i)); let b = -1, bg = g, bc = 0;
    for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] === 0) continue; const q = s >> 1, u = q % W, v = (q - u) / W; const d = Math.min(KEEP, foeGap(i, u, v)); if (d < bg || (d === bg && (b < 0 || dist[s] >= bc)) || !standable(i, u, v) || nearestHit(i, u, v, 2) < 0) continue; b = s; bg = d; bc = dist[s]; }
    if (b >= 0) { putWay(i, b, 1); left -= leg.used; x = leg.x; y = leg.y; if (leg.used && left < 2) return; }
  }
  let t = nearestHit(i, x, y, 2);
  if (t < 0 && x === me.x && y === me.y) { advance(i, front ? front + 5 : 0, GOAL.RANGE, farOf(i)); if (leg.used) { left--; x = leg.x; y = leg.y; t = nearestHit(i, x, y, 2); } }
  if (t >= 0 && left >= 2) strikes(i, t, x, y, left, 2, 0);
}

/** What makes its Strikes better, first thing in a turn with three actions: it names its prey (the foe it would go for), or casts Sure Strike when it has someone in reach. Both in place of a third Strike. */
function ready_(i) {
  const c = st.card[i]; if (me.left < 3 || st.attacks) return; const near = nearestHit(i, me.x, me.y, 1);
  /* a Stride and a Strike in one: at the foe it would go for, when that is out of reach and the charge's moves bring it there */
  if (near < 0 && !stuck(i)) for (let k = 0; k < c.charges.length; k++) { const q = c.charges[k]; if (!chargeReady(i, k) || q.cost > me.left) continue; const s = q.only.find(n => inHand(i, c.strikes[n])); if (s === undefined) continue; const want = c.mind === "animal" || c.mind === "simple" ? -1 : choose(i); let t = want, to = flood(i, me.x, me.y, me.par, q.moves * pace(i), GOAL.REACH, want, c.strikes[s].reach); if (to < 0 || !dist[to] || movesTo(i, to) > q.moves) continue;
    const u = (to >> 1) % W, v = Math.floor((to >> 1) / W); if (t < 0) for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && canHit(i, c.strikes[s], j, u, v)) { t = j; break; } if (t < 0) continue; put(DO.CHARGE, k); putWay(i, to, q.moves); if (!leg.there) { clearPlan(); continue; } put(DO.STRIKE, s, t); me.left = -1; return; }
  if (c.prey && (st.prey[i] < 0 || !up(st.prey[i]))) { let t = near >= 0 && up(near) ? near : foeOf(i); if (t >= 0 && loe(me.x, me.y, st.sz[i], st.x[t], st.y[t], st.sz[t])) { put(DO.PREY, t); me.left--; return; } }
  if (c.sure && near >= 0 && uses(i, c.sure.pool) > 0 && !(rareSure(c) && sparing(i, near))) { put(DO.SURE); me.left--; }
}
/* "Trample": the straight run that goes over most; over two foes or more, or over one when what it is likely to do beats the Strikes the same actions make. The mindless always do */
function tramples(i) {
  const c = st.card[i], q = c.trample; if (me.left < q.cost || stuck(i) || st.prone[i] || st.holds[i] || clever(c) && watched(i, me.x, me.y)) return false; let b = 0, w = 0, d = 0; for (let a = 0; a < 8; a++) for (let n = 1; n <= 2 * pace(i); n++) if (runs(i, a, n)) { let v = 0; for (const t of trod) if (up(t)) v++; if (v > w) { w = v; b = n; d = a; } }
  if (!w) return false; if (w < 2 && c.mind !== "mindless") { let all = 0; for (let f = 1; f <= 20; f++) all += [2, 1, .5, 0][degreeOf(f + 5 + Math.max(0, c.level), q.dc, f)]; if (all / 20 * meanOf(q.parts) <= strikesFor(i, me.x, me.y, me.par, q.cost)) return false; } put(DO.TRAMPLE, d, b); return true;
}
const rareSure = c => c.sure.pool != null;
/** The mind of creature i, whoever it is: writes st's plan. */
export function think(i) { mindOf(i); if (st.card[i].slips && st.pn && (st.pk[st.pn - 1] === DO.STRIDE || st.pk[st.pn - 1] === DO.STEP) && st.pn < st.left) bites(i, st.pa[st.pn - 1], st.pb[st.pn - 1], st.left - st.pn, true); }   /* a plan of moves alone, one action each: it ends on a foe, and bites */
/** A swarm's bites at all in its space: when it stands on a foe, or will at the end of its moves, and its Strikes are worth less. */
function bites(i, x, y, left, moved = false) {
  const c = st.card[i]; let any = false; for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (a.type !== "emanation" || a.size || a.cost > left || !areaReady(i, k)) continue; const g = caught(i, k, y * AIM + x, x, y); if (!g.foes) continue; let w = 0; for (const t of caughtIds) if (st.side[t] !== st.side[i]) w += gain(i, a, t); if (w <= strikesFor(i, x, y, moved ? 0 : me.par, a.cost)) continue; put(DO.AREA, k, y * AIM + x); any = true; break; } return any;
}
function mindOf(i) {
  const c = st.card[i], left = st.left; if (left <= 0) return; st.back = 0; st.maul = !c.role && (c.mind === "mindless" || c.mind === "animal") ? 1 : 0; used.shield = used.scare = used.retch = false;
  if (has(i, C.FLEEING)) return flee(i); if (c.build) return hero(i); if (stuck(i) && heldFast(i)) return;
  if (c.role === "healer") return healer(i, left); if (c.role === "caster") return caster(i, left); if (!start(i, left)) return;
  if (c.role) { const front = c.role === "skirmisher" && nearestHit(i, me.x, me.y, 1) < 0 ? frontGap(i) : 0; return fighter(i, { team: true, dash: c.role === "skirmisher", back: Math.max(0, front - c.speed) }); }
  if (c.slips && bites(i, me.x, me.y, me.left)) return; if (c.areas.length && area(i)) return; if (c.trample && tramples(i)) return; if (c.mind !== "mindless" || c.charges.length) ready_(i); if (me.left < 0) return;
  if (c.mind === "mindless") return fighter(i, { shots: false, flank: false, knock: 1 });
  if (c.mind === "animal") return fighter(i, { want: c.discipline === "pack" ? st.focus[st.side[i]] : -1, knock: 2, wait: true });
  if (c.mind === "simple") return fighter(i, { flank: false, knock: 2, wait: true });
  fighter(i, { want: choose(i), knock: 2, wait: true });
}
