/* A FLYER'S MIND (--flying). A layer over the minds of brains.mjs and intent.mjs: the ordinary mind of a creature thinks first (its nature, its morale, its aim, its leader's order), and writes the turn it would take on its feet; then this file weighs that turn against what its wings open to it, and writes the better one.
   No rule for all flyers: "each monster behaves as that monster should"; "There is no simple, always do this or always do that"; "many creatures don't always fight smart" (the owner). What is weighed, in damage as the creature itself guesses it (brains.mjs: runOf, worthOf):
     ground   its ordinary turn
     lands    it flies up beside a foe and comes down there; what is left of its turn is an ordinary one, on the ground
     swoops   Fly in, Strike, Fly out of reach; or, already beside a foe, Strike and Fly off
     dives    the same with an ability that has the blow in the Fly (card.dives, read out of its text: powers.mjs, readDive)
     rises    one that shoots or casts: up out of reach first, and then its ordinary turn from there
     comes    nobody it could get at in this turn, or none it would be worth it for: nearer; the careful above everybody's reach, the others low
   Each is worth the damage it does (more for whom its nature picks, and for one who stands apart), less the blows it lays itself open to by where it ends, by how much a creature of its nature minds that (FLYING in brain.table.mjs: caution). Then a toss, since no beast works out sums.
   So Fly-Strike-Fly (one Strike, safe) against landing for two or three isn't settled here: it comes out one way for the timid, another for the wild or the hungry, and another again when it is hurt or has friends down there. The mindless know nothing of danger: they never swoop, they come down in the thick of it.
   WHAT IT KNOWS. Everything here is read from the creature's own copy of the fight (packet.mjs). How high is out of reach: a thinking one sees how long its foes' weapons are; an animal takes every foe for one with a short reach, until it has been hurt up there (`reached` in its fight memory).
   Up in the air nothing holds itself up: whatever is planned, a turn that ends in the air without a Fly gets a hover (a Fly of 0 feet) as its last action, in place of what it had there. */
import { AIM, C, DO, areaReady, canHit, caught, caughtIds, clearPlan, costOf, fleesFrom, flown, gap, gapTo, has, highest, inHand, openSky, put, rests3, runsTo, st, soars, stuck, up, wing } from "./engine.mjs";
import { arm, gainOf, keep, lay, me, runOf, strikeOf, toss, weigh, worthOf } from "./brains.mjs";
import { FLYING } from "./brain.table.mjs";
import { ACT } from "./fear.mjs";
import { strikesOnly } from "./intent.mjs";
import { INTENT } from "./intents.mjs";
import { temperOf } from "./mistakes.mjs";
import { CELLS, MAXCELLS, SOLID, TRUNK, W, H } from "./maps.mjs";
import { climbCost, gapFt } from "./rules.mjs";

const foe = (i, j) => st.side[i] !== st.side[j], stands = (i, j) => foe(i, j) && !st.dead[j] && up(j) && !st.gave[j];
/** Does this creature think of its wings: has it any it can use now, and is it none of the heroes? */
export const wings = i => st.flying && st.side[i] === 1 && soars(i) && wing(i) > 0;

/* ---- the ways through the air ---- */
const sweepOf = () => ({ cost: new Int16Array(MAXCELLS * 2), prev: new Int16Array(MAXCELLS * 2), hops: new Int16Array(MAXCELLS * 2), par: 0 }), HERE = sweepOf(), THERE = sweepOf(), MOST = 80, bucket = Array.from({ length: MOST + 3 }, () => []);
const holds = (n, x, y, wall) => { if (x < 0 || y < 0 || x + n > W || y + n > H) return false; for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) if (st.cells[v * W + u] >= wall) return false; return true; };
/* what every square costs from (x, y) by air, on the flat: only rock and trunks are in the way, and foes when it goes low */
function sweep(i, S, x, y, par, most, low) {
  const n = st.sz[i], { cost, prev, hops } = S; S.par = par; cost.fill(32767); for (let k = 0; k <= MOST + 2; k++) bucket[k].length = 0; const s0 = (y * W + x) * 2 + par; cost[s0] = 0; prev[s0] = -1; hops[s0] = 0; bucket[0].push(s0); most = Math.min(most, MOST);
  const met = (u, v) => { for (let j = 0; j < st.n; j++) if (stands(i, j) && !st.sl[i] && st.z[j] < 2 && st.x[j] < u + n && u < st.x[j] + st.sz[j] && st.y[j] < v + n && v < st.y[j] + st.sz[j]) return true; return false; };
  for (let c = 0; c <= most; c++) for (let k = 0; k < bucket[c].length; k++) { const s = bucket[c][k]; if (cost[s] !== c) continue; const q = s >> 1, p = s & 1, a = q % W, b = (q - a) / W;
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dy) continue; const u = a + dx, v = b + dy, diag = dx && dy, d = c + (diag ? 1 + p : 1); if (d > most) continue; if (u < 0 || v < 0) continue; const to = (v * W + u) * 2 + (diag ? 1 - p : p); if (u >= W || v >= H || cost[to] <= d || !holds(n, u, v, TRUNK)) continue;
      if (diag && st.solid) { let shut = false; for (let e = 0; e < n && !shut; e++) for (let f = 0; f < n; f++) if (st.cells[(b + e) * W + u + f] === SOLID || st.cells[(v + e) * W + a + f] === SOLID) { shut = true; break; } if (shut) continue; }
      if (low && met(u, v)) continue; cost[to] = d; prev[to] = s; hops[to] = S.hops[s] + 1; bucket[d].push(to); } }
}
/* the diagonals behind it at state s, those from before the way began among them: what the way cost over its squares is every second one of them, and the state says whether there is an odd one */
const slants = (S, s) => 2 * (S.cost[s] - S.hops[s]) + (s & 1), kept = S => ({ cost: S.cost.slice(), prev: S.prev.slice(), hops: S.hops.slice(), par: S.par });
/* the cheaper of the two ways to a square, counting the height; and what it costs */
const far = { s: -1, all: 1e9 };
function cheapest(S, q, dz) { far.s = -1; far.all = 1e9; for (const s of [q * 2, q * 2 + 1]) if (S.cost[s] < 32767) { const a = S.cost[s] + climbCost(S.hops[s], dz, slants(S, s) - S.par, S.par); if (a < far.all) { far.all = a; far.s = s; } } return far; }
/* the odd diagonal behind it when it has come to state s, dz squares higher */
const after = (S, s, dz) => { climbCost(S.hops[s], dz, slants(S, s) - S.par, S.par); return climbCost.par; };
/* one Fly along so many squares from place k of the way to place e, up or down to z: it climbs as it sets out and comes down as it arrives */
function leg(way, k, e, z0, z) {
  const c = way[e] >> 1; put(DO.FLY, c % W, Math.floor(c / W)); const p = st.pn - 1, n = Math.max(1, e - k); st.ps[p] = st.pathN; const note = (s, h) => { st.path[st.pathN] = s >> 1; st.pathZ[st.pathN++] = h; }; note(way[k], z0);
  if (e > k || z !== z0) for (let q = 1; q <= n; q++) note(way[Math.min(e, k + q)], z > z0 ? Math.max(z0, z - (n - q)) : z < z0 ? Math.min(z0, Math.max(z, z + (n - q))) : z0); st.pl[p] = st.pathN - st.ps[p];
}
/** Writes the way to state s of S, from z0 to z1, in as many Flys as it takes and `most` at the most, each of `far` squares; between them it goes as high as `cruise`. Returns how many it took; there: it arrives. */
const laid = { n: 0, there: false, x: 0, y: 0, z: 0, par: 0 };
function fly(i, S, s, z0, z1, each, most, cruise) {
  const way = []; for (let q = s; q >= 0; q = S.prev[q]) way.push(q); way.reverse(); const m = way.length - 1; let k = 0, z = z0, par = plans(DO.FLY) ? laid.par : S.par; laid.n = 0; laid.there = false;
  const price = (e, h) => { const n = e - k, d = slants(S, way[e]) - slants(S, way[k]); return n + (d + par >> 1) + climbCost(n, h - z, d, par); };   /* of one Fly from where it is now; climbCost.par: the odd diagonal after it */
  while (laid.n < most) { if (price(m, z1) <= each) { par = climbCost.par; leg(way, k, m, z, z1); k = m; z = z1; laid.n++; laid.there = true; break; }
    let e = -1, h = z; for (let q = Math.min(m, k + each); q >= k && e < 0; q--) { const c = way[q] >> 1; for (const t of new Set([Math.max(z, cruise), z])) if ((q > k || t > z) && price(q, t) <= each && rests3(i, c % W, Math.floor(c / W), t)) { e = q; h = t; break; } }
    if (e < 0) break; price(e, h); par = climbCost.par; leg(way, k, e, z, h); k = e; z = h; laid.n++; }
  const c = way[k] >> 1; laid.x = c % W; laid.y = Math.floor(c / W); laid.z = z; laid.par = par; return laid.n;
}
/* would the engine let it fly so? The plan's Flys are measured with the engine's own rule, one after the other */
function holdsGood(i) {
  const { [i]: x } = st.x, y = st.y[i], z = st.z[i], par = st.diag; let ok = true, sky = 0; const on = { x, y, z, par };
  for (let k = 0; k < st.pn && ok; k++) { if (st.pk[k] === DO.DIVE) { sky = wing(i) * st.card[i].dives[st.pa[k]].times; continue; } if (st.pk[k] !== DO.FLY) continue; const s0 = st.ps[k], m = st.pl[k], spent = flown(i, s0, m), h = st.pathZ[s0 + m - 1]; if (spent < 0 || spent > (sky > 0 ? sky : wing(i)) || !rests3(i, st.pa[k], st.pb[k], h) || m > 1 && has(i, C.FLEEING) && runsTo(i, st.pa[k], st.pb[k])) ok = false; else { if (sky > 0) sky -= spent; st.diag = flown.par; st.x[i] = st.pa[k]; st.y[i] = st.pb[k]; st.z[i] = h; } }
  st.x[i] = on.x; st.y[i] = on.y; st.z[i] = on.z; st.diag = on.par; return ok;
}
/* the same creature, were it so high */
export const at = (i, z, f) => { const was = st.z[i]; st.z[i] = z; try { return f(); } finally { st.z[i] = was; } };

/* ---- how high is out of reach ---- */
/** So many squares up nobody who stands below reaches it. reach: how far its foes' weapons go, in feet, as they show. An animal knows nothing of long weapons until it was hurt up there (w.reached: how often) */
export function clearOf(c, reach, w) { const most = Math.max(5, ...reach); return (c.mind === "animal" || c.mind === "mindless" ? 5 + (w?.reached ? Math.max(5, most - 5) + 5 * (Math.min(FLYING.learns, w.reached) - 1) : 0) : most) / 5 + 1; }
export const clear = (i, w) => { const r = []; let tall = 1; for (let j = 0; j < st.n; j++) if (stands(i, j)) { r.push(st.card[j].reach); tall = Math.max(tall, st.sz[j]); } return clearOf(st.card[i], r, w) + tall - 1; };
/** The blows it lays itself open to at (x, y), z up, until its next turn: of each foe who could reach it there, on foot or not at all. A foe who has others of its side to strike at strikes at them too */
export function exposed(i, x, y, z) {
  const W_ = weigh(i); let v = 0, mates = 0; for (let j = 0; j < st.n; j++) if (j !== i && !foe(i, j) && !st.dead[j] && up(j) && !st.z[j]) mates++;
  for (let j = 0; j < st.n; j++) { if (!stands(i, j)) continue; const r = st.card[j].reach || 5, h = z <= st.z[j] ? 0 : z - st.z[j] - st.sz[j] + 1; if (5 * h > r) continue; const g = gapFt(x, y, st.sz[i], st.x[j], st.y[j], st.sz[j]); v += g <= r ? FLYING.beside : g <= r + FLYING.strides ? FLYING.near : g <= r + 2 * FLYING.strides ? FLYING.far : 0; }
  return v * strikeOf(W_, st.card[i].level) / (1 + FLYING.shares * mates);
}
/* how much a creature of its nature minds being struck back at, in its own damage: 0 not at all */
export function cautionOf(i, w) {
  const c = st.card[i]; if (c.mind === "mindless" || w?.intent === INTENT.STAND) return 0; const wants = c.nature?.picks?.wants ?? c.nature?.wants.is; let v = FLYING.caution[temperOf(c)] + (FLYING.wants[wants] ?? 0); if (c.mind === "simple") v *= FLYING.simple; return Math.max(0, v) * (1 + FLYING.hurt * (1 - st.hp[i] / st.mx[i]));
}
/** Does nobody of its side stand by it (10 feet)? */
export const apart = (i, j) => { for (let k = 0; k < st.n; k++) if (k !== j && stands(i, k) && gap(j, k) <= 10) return false; return true; };

/* ---- places ---- */
/* where it could stand or hang to strike t: the cheapest, and of two as cheap the one fewer foes reach. air: hanging in the air, as high as its reach lets it; else on the ground */
function spot(i, S, t, z0, air, most) {
  const n = st.sz[i], m = st.sz[t], r = reachNow(i) / 5; let b = null; const top = Math.min(highest(i), st.z[t] + m + r - 1), heights = air ? [] : [0]; if (air) for (let z = top; z > 0 && heights.length < 3; z--) heights.push(z);
  for (let y = st.y[t] - n - r + 1; y < st.y[t] + m + r; y++) for (let x = st.x[t] - n - r + 1; x < st.x[t] + m + r; x++) { if (x < 0 || y < 0 || x + n > W || y + n > H) continue; const q = y * W + x; if (S.cost[q * 2] === 32767 && S.cost[q * 2 + 1] === 32767) continue;
    for (const z of heights) { cheapest(S, q, z - z0); if (far.all > most || b && far.all > b.all + 2) continue; const { s, all } = far; if (!rests3(i, x, y, z) || !(at(i, z, () => bitesAt(i, t, x, y)))) continue; let by = 0; for (let j = 0; j < st.n; j++) if (j !== t && stands(i, j) && gapFt(x, y, n, st.x[j], st.y[j], st.sz[j]) <= 5) by++; const v = all + 2 * by; if (!b || v < b.v) b = { s, all, x, y, z, v }; } }
  return b;
}
/* its Strikes hand to hand: those it means to use now (one that opens with its claws: only them), and how far they go */
const meant = (i, s) => !s.ranged && !s.spell && inHand(i, s) && !(st.will?.only && !st.will.only(s)), reachNow = i => { let m = 0; for (const s of st.card[i].strikes) if (meant(i, s)) m = Math.max(m, s.reach); return m; };
const bitesAt = (i, t, x, y) => st.card[i].strikes.some(s => meant(i, s) && canHit(i, s, t, x, y)) || st.card[i].slips && x < st.x[t] + st.sz[t] && st.x[t] < x + st.sz[i] && y < st.y[t] + st.sz[t] && st.y[t] < y + st.sz[i];
/* out of everybody's reach, and rather farther off than nearer: where it goes when it has struck. null: there is no such place (a low ceiling) */
function refuge(i, S, z0, zc, most) {
  const n = st.sz[i], top = highest(i); if (zc > top) return null; let b = null; for (let q = 0; q < CELLS; q++) { if (S.cost[q * 2] === 32767 && S.cost[q * 2 + 1] === 32767) continue; const x = q % W, y = (q - x) / W; let d = 1e9; for (let j = 0; j < st.n; j++) if (stands(i, j)) d = Math.min(d, gapFt(x, y, n, st.x[j], st.y[j], st.sz[j]));
    for (let z = zc; z <= Math.min(top, zc + 2); z++) { cheapest(S, q, z - z0); if (far.all > most) continue; const v = Math.min(FLYING.off, d) / 5 + (z - zc) * .5 - far.all * .05; if (b && v <= b.v) continue; const { s, all } = far; if (rests3(i, x, y, z)) b = { s, all, x, y, z, v }; } } return b;
}

/* ---- the damage of a turn ---- */
const harm = (i, t, b, left) => left <= 0 ? 0 : at(i, b.z, () => { let v = runOf(i, t, b.x, b.y, left, 1); const c = st.card[i]; for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (a.type !== "emanation" || a.cost > left || !areaReady(i, k)) continue; caught(i, k, b.y * AIM + b.x, b.x, b.y); let g = 0; for (const f of caughtIds) if (stands(i, f)) g += gainOf(i, a, f); v = Math.max(v, g); } return v; });
/* A swarm has no Strike: what it does in the middle of its swoop is its bite at all who share its space. Without this it came down, did nothing, and flew up again (2027-01-02: 54 of 62 turns of bats) */
const SWARMS = !!process.env.SIM_LAYERS && !process.env.SIM_NO_SWOOPBITE;
function feasts(i, b, left) { const c = st.card[i], k = c.areas.findIndex((a, k) => a.type === "emanation" && !a.size && a.cost <= left && areaReady(i, k)); if (k < 0) return; const on = b.y * AIM + b.x; caught(i, k, on, b.x, b.y); if (!caughtIds.some(f => stands(i, f))) return; for (let n = Math.floor(left / c.areas[k].cost); n > 0; n--) put(DO.AREA, k, on); }
/* the best Strike of a dive at t from there */
const stabs = (i, d, t, b) => at(i, b.z, () => { arm(i); const was = st.will?.only; let k = -1, v = 0; for (const s of d.only) if (canHit(i, st.card[i].strikes[s], t, b.x, b.y) && st.card[i].strikes[s].avg > v) { v = st.card[i].strikes[s].avg; k = s; } void was; return k; });
/* a straight way, for a dive that asks for one: as states of its own small sweep, or null */
function line(i, x0, y0, x1, y1, S) {
  const l = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); if (!l) return null; S.par = st.diag; S.cost.fill(32767); let x = x0, y = y0, p = st.diag, c = 0, s = (y0 * W + x0) * 2 + p; S.cost[s] = 0; S.prev[s] = -1; S.hops[s] = 0;
  for (let q = 1; q <= l; q++) { const u = Math.round(x0 + (x1 - x0) * q / l), v = Math.round(y0 + (y1 - y0) * q / l), diag = u !== x && v !== y; if (!holds(st.sz[i], u, v, TRUNK)) return null; c += diag ? 1 + p : 1; if (diag) p = 1 - p; const to = (v * W + u) * 2 + p; S.cost[to] = c; S.prev[to] = s; S.hops[to] = q; s = to; x = u; y = v; } return s;
}

/* ---- the turn ---- */
/** The turn of one with wings: `ground` is its ordinary mind. */
export function onWing(i, ground) {
  const w = st.will ?? st.mood; if (w) { if (w.airHp > st.hp[i] && st.z[i]) w.reached = (w.reached ?? 0) + 1; w.airHp = 0; }
  if (st.left > 0) { ground(); weighs(i, w); glides(i); } steady(i); if (w) w.airHp = ends(i) ? st.hp[i] : 0;
}
/* It means to walk after all (an order, a place it keeps to, a low ceiling): where that takes more Strides than Flys it flies there, close over the ground, and thinks again when it is there */
function glides(i) {
  let m = 0; while (m < st.pn && st.pk[m] === DO.STRIDE) m++; if (m < 2 || st.z[i] || stuck(i) || st.prone[i]) return; const x = st.pa[m - 1], y = st.pb[m - 1], v = wing(i); sweep(i, HERE, st.x[i], st.y[i], st.diag, v * (m - 1), true); cheapest(HERE, y * W + x, 0); const { s, all } = far; if (s < 0 || all > v * (m - 1) || !rests3(i, x, y, 0)) return;
  const own = keep(); clearPlan(); fly(i, HERE, s, 0, 0, v, m - 1, 0); if (!laid.there || !holdsGood(i)) lay(own);
}
/* how high the plan leaves it */
function ends(i) { let z = st.z[i]; for (let k = 0; k < st.pn; k++) if (st.pk[k] === DO.FLY) z = st.pathZ[st.ps[k] + st.pl[k] - 1]; return z; }
const plans = k => { for (let q = 0; q < st.pn; q++) if (st.pk[q] === k) return true; return false; };
const shoots = i => { for (let k = 0; k < st.pn; k++) if (st.pk[k] === DO.STRIKE && st.card[i].strikes[st.pa[k]].ranged) return true; return false; };
const HOLDS_ON = new Set([DO.GRAB, DO.KNOCKDOWN, DO.PUSH, DO.HOLD, DO.CONSTRICT]);   /* its last blow has hit, and it means to make something of it: it stays */
function weighs(i, w) {
  if (st.z[i] && !stuck(i) && !st.nap[i] && plans(DO.YIELD)) { comeDown(i, st.x[i], st.y[i]); return void put(DO.YIELD); }   /* it lands to lay down its arms */
  if (st.prone[i] && st.pn > 1 && st.pk[0] === DO.STAND && st.left > 1 && !plans(DO.YIELD)) return void (st.pn = 1);   /* on its feet first; then it thinks again, of its wings too */
  if (st.nap[i] || stuck(i) || st.prone[i] || plans(DO.FLY) || plans(DO.LEAVE) || plans(DO.YIELD) || w?.intent === INTENT.YIELD) return;
  const c = st.card[i], z0 = st.z[i], L = st.left, v = wing(i), x0 = st.x[i], y0 = st.y[i], intent = w?.intent ?? 0; if (has(i, C.FLEEING)) return void flit(i, w); if (w?.goesIn === st.turns && !z0) return;   /* N9d: on its way in to use the power it wants first (intent.mjs: croaks): it keeps to that, low */ if (st.holds[i] || st.pn && HOLDS_ON.has(st.pk[0])) return;
  let any = false; for (let j = 0; j < st.n; j++) if (stands(i, j)) any = true; const lands = () => { if (z0) comeDown(i, x0, y0); };
  /* one that guards a place does it on the ground; when it shoots from there, right above it will do too */
  const home = intent === INTENT.GUARD && (st.will?.post || w.meal >= 0);
  if (!any || intent === INTENT.FLEE || intent === INTENT.FETCH || intent === INTENT.LURK || intent === INTENT.LINE || home && !shoots(i) || w?.letsGo && z0 < 2) return lands(); if (w?.letsGo) return;
  if (w && w.meal >= 0 && intent === INTENT.SEIZE && st.out[w.meal] && !st.dead[w.meal]) return z0 ? comeDown(i, w.mealX, w.mealY) : undefined;
  /* its leader's order, or a mistake of its own: a place it keeps to, or the one foe it goes for */
  const b = st.band, told = b !== null && b.m.turn === st.turns && b.m.how === 1, slip = w?.mk && w.mk.turn === st.turns && w.mk.on >= 0; if ((slip && w.mk.t < 0 || told && b.m.standing.goal?.o.at) && !z0) return; const only = slip && w.mk.t >= 0 ? w.mk.t : told && b.t >= 0 && up(b.t) ? b.t : -1;
  const zc = clear(i, w), high = zc <= highest(i), afraid = w?.fear && w.fear.at === st.turns && w.fear.act; if (afraid === ACT.FREEZE || afraid === ACT.DOOR || afraid === ACT.HELP || afraid === ACT.LEAVES) return z0 && afraid !== ACT.FREEZE ? lands() : undefined;
  if ((afraid === ACT.BACK || afraid === ACT.HANGS) && high) { sweep(i, HERE, x0, y0, st.diag, v, z0 < 2); const r = refuge(i, HERE, z0, zc, v); if (r && (z0 < zc || r.v > 3)) { clearPlan(); fly(i, HERE, r.s, z0, r.z, v, 1, zc); if (!holdsGood(i)) clearPlan(); } return; }
  const care = cautionOf(i, w), own = keep(), found = [], put_ = (score, kind, write, t = -1) => found.push({ score: score * (1 + (toss(i, 2 * FLYING.toss + 1, 7 + found.length) - FLYING.toss) / 100), kind, write, t }), flew = st.flew[i] === 1;
  /* its ordinary turn: from the air one action of it goes into staying there */
  let ex = x0, ey = y0, shots = 0, blows = 0; for (let k = 0; k < st.pn; k++) { const d = st.pk[k]; if (d === DO.STRIDE || d === DO.STEP || d === DO.CRAWL) { ex = st.pa[k]; ey = st.pb[k]; } else if (d === DO.STRIKE) c.strikes[st.pa[k]].ranged ? shots++ : blows++; else if (d === DO.AREA && !(c.areas[st.pa[k]].type === "emanation" && !c.areas[st.pa[k]].size)) shots++; }
  const does = worthOf(i) * (z0 && !flew ? (L - 1) / L : 1), aims = intent === INTENT.SHOOT || intent === INTENT.HINDER || shots > 0 && !blows && c.mind !== "mindless"; put_(does > 0 || st.pn && !blows && c.areas.length && plans(DO.AREA) ? does - care * exposed(i, ex, ey, z0) : -1e3 /* to sit there is no way of being careful: they come to it */, "ground", () => lay(own));
  /* one that shoots or casts goes up first, over the place it shoots from */
  if (aims && high && z0 < zc && L > 1 && !flew && c.mind !== "mindless" && (shots || !blows)) { sweep(i, HERE, x0, y0, st.diag, v * (L - 1), z0 < 2); let r = null; for (let q = 0; q < CELLS; q++) { cheapest(HERE, q, zc - z0); if (far.all > v * (L - 1) || r && far.all >= r.all) continue; const x = q % W, y = (q - x) / W, { s, all } = far; if (home && (x !== x0 || y !== y0)) continue; if (rests3(i, x, y, zc)) r = { s, all, x, y, z: zc }; }
    const n = r ? Math.ceil(r.all / v) : 0; if (r) put_(does * (L - n) / L - care * exposed(i, r.x, r.y, r.z) + FLYING.shooter * strikeOf(weigh(i), c.level), "rises", () => { fly(i, HERE, r.s, z0, r.z, v, L - 1, zc); if (!laid.there) st.pn = 0; }); }
  if (home || aims && does > 0) return choose(i, w, found, own);
  /* one that opens with its claws or coils round somebody means to hold on, not to fly off */
  const grabs = c.nature?.fights.is.opens === "grabbing" ? FLYING.grabs : 1, targets = []; for (let t = 0; t < st.n; t++) if (stands(i, t) && (only < 0 || t === only)) targets.push(t);
  const lean = t => (1 + (t === w?.aim ? FLYING.picked : 0) + (c.mind !== "mindless" && apart(i, t) ? FLYING.apart : 0)); sweep(i, HERE, x0, y0, st.diag, Math.min(MOST, v * Math.max(1, L - 1)), z0 < 2);
  const swoops = c.mind !== "mindless" && high && !(intent === INTENT.STAND);
  /* it has struck and has one action left: be off with it? */
  if (swoops && st.attacks && !flew && z0 < zc && L === 1) { const r = refuge(i, HERE, z0, zc, v); if (r) put_(-care * exposed(i, r.x, r.y, r.z) - .01, "swoops", () => { fly(i, HERE, r.s, z0, r.z, v, 1, zc); }); }
  for (const t of targets) {
    const here = bitesAt(i, t, x0, y0) ? { x: x0, y: y0, z: z0, s: -1, all: 0 } : null;
    if (!here || z0) { const b_ = L > 1 ? spot(i, HERE, t, z0, false, v * (L - 1)) : null; if (b_) { const n = Math.max(1, Math.ceil(b_.all / v)), d = harm(i, t, b_, L - n); if (d > 0) put_(d * lean(t) - care * exposed(i, b_.x, b_.y, 0), "lands", () => { const n_ = fly(i, HERE, b_.s, z0, 0, v, L - 1, z0); if (!laid.there) st.pn = 0; void n_; }, t); } }
    if (!swoops) continue;
    /* in, a blow, and out */
    const b_ = here ?? (L > 2 ? spot(i, HERE, t, z0, true, v * (L - 2)) ?? spot(i, HERE, t, z0, false, v * (L - 2)) : null), n = here ? 0 : b_ ? Math.max(1, Math.ceil(b_.all / v)) : 9;
    if (b_ && L - n >= 2) { sweep(i, THERE, b_.x, b_.y, b_.s < 0 ? st.diag : after(HERE, b_.s, b_.z - z0), v, b_.z < 2); const r = refuge(i, THERE, b_.z, zc, v); if (r) { const d = harm(i, t, b_, L - n - 1), out = { ...r, way: kept(THERE) }; if (d > 0) put_((d * lean(t) - care * exposed(i, r.x, r.y, r.z)) * grabs, "swoops", () => { if (!here) { fly(i, HERE, b_.s, z0, b_.z, v, L - 2, z0); if (!laid.there) return void (st.pn = 0); } at(i, b_.z, () => { me.x = b_.x; me.y = b_.y; me.left = L - n - 1; const pn = st.pn; strikesOnly(i, t, L - n - 1, 1); if (SWARMS && st.pn === pn) feasts(i, b_, L - n - 1); }); if (grabs === 1) /* the one that holds on sees first whether it has hit */ fly(i, out.way, out.s, b_.z, out.z, v, 1, zc); }, t); } }
    dive(i, w, t, { put_, lean, care, v, L, z0, x0, y0, zc, grabs });
  }
  if (does <= 0 && !found.some(f => f.score > 0 && (f.kind === "swoops" || f.kind === "dives" || f.kind === "lands" && !(high && care > FLYING.low)))) comes(i, w, targets, { put_, care, v, L, z0, x0, y0, zc, high });
  choose(i, w, found, own);
}
/* the abilities with a blow in the Fly */
function dive(i, w, t, { put_, lean, care, v, L, z0, x0, y0, zc, grabs }) {
  const c = st.card[i]; for (let a = 0; a < c.dives.length; a++) { const d = c.dives[a]; if (d.cost > L) continue; const most = v * d.times;
    if (d.through) { const b = spot(i, HERE, t, z0, true, most) ?? spot(i, HERE, t, z0, false, most), k = b ? stabs(i, d, t, b) : -1; if (k < 0) continue; const s = c.strikes[k], rest = Math.max(most - b.all, 0); sweep(i, THERE, b.x, b.y, after(HERE, b.s, b.z - z0), Math.max(rest, L > d.cost ? v : 0), b.z < 2); const r = refuge(i, THERE, b.z, zc, rest) ?? (L > d.cost ? refuge(i, THERE, b.z, zc, v) : null), extra = r && r.all > rest, way = r && kept(THERE);
      const other = d.hits > 1 ? st.card.findIndex((_, j) => j !== t && j < st.n && stands(i, j) && at(i, b.z, () => canHit(i, s, j, b.x, b.y))) : -1, h = one(i, k, t, b) + (other >= 0 ? .8 * one(i, k, other, b) : 0), end = r ?? b;
      /* what is left of the turn: from the ground beside it, more blows; from the air, nothing */
      put_((h * lean(t) * FLYING.own - care * exposed(i, end.x, end.y, end.z)) * (r ? grabs : 1), "dives", () => { put(DO.DIVE, a); fly(i, HERE, b.s, z0, b.z, most, 1, z0); if (!laid.there) return void (st.pn = 0); put(DO.STRIKE, k, t); if (other >= 0) put(DO.STRIKE, k, other); if (r) { if (extra && rest > 0) return void (st.pn = 0); fly(i, way, r.s, b.z, r.z, extra ? v : rest, 1, zc); } }, t); continue; }
    /* down on it out of the height, and it ends there. From the ground it would have to climb first */
    const drop = Math.max(d.drops / 5, 1), climbs = z0 < drop, h0 = climbs ? Math.min(highest(i), Math.floor(v / 2), drop + 1) : z0; if (h0 < drop || climbs && L <= d.cost || climbs && !rests3(i, x0, y0, h0)) continue; let b = null, way = null;
    if (d.straight) { const n = st.sz[i], m = st.sz[t]; for (let y = st.y[t] - n; y <= st.y[t] + m; y++) for (let x = st.x[t] - n; x <= st.x[t] + m; x++) { if (x < 0 || y < 0 || x + n > W || y + n > H || !rests3(i, x, y, 0) || !at(i, 0, () => bitesAt(i, t, x, y))) continue; const s = line(i, x0, y0, x, y, THERE); if (s === null || THERE.cost[s] + climbCost(THERE.hops[s], -h0, slants(THERE, s) - THERE.par, THERE.par) > most || b && THERE.cost[s] >= b.all) continue; b = { s, x, y, z: 0, all: THERE.cost[s] }; way = kept(THERE); } }
    else { sweep(i, THERE, x0, y0, st.diag, most, h0 < 2); b = spot(i, THERE, t, h0, false, most); way = b && kept(THERE); } if (!b || 5 * way.hops[b.s] < d.forward) continue;
    const k = stabs(i, d, t, b), left = L - d.cost - (climbs ? 1 : 0); if (k < 0) continue; let r = null, out = null; if (left > 0 && !d.takes) { sweep(i, THERE, b.x, b.y, after(way, b.s, -h0), v, true); r = refuge(i, THERE, 0, zc, v); out = r && kept(THERE); } const end = r ?? b, h = one(i, k, t, b) * (d.takes ? FLYING.takes : 1);
    put_(h * lean(t) * FLYING.own - care * exposed(i, end.x, end.y, end.z), "dives", () => { if (climbs) { const s = (y0 * W + x0) * 2 + st.diag; leg([s], 0, 0, z0, h0); laid.par = st.diag; } put(DO.DIVE, a); fly(i, way, b.s, h0, 0, most, 1, h0); if (!laid.there) return void (st.pn = 0); put(DO.STRIKE, k, t); if (r) fly(i, out, r.s, 0, r.z, v, 1, zc); }, t); }
}
/* one Strike's worth from there */
const one = (i, k, t, b) => { const w = st.will, was = w?.only, s = st.card[i].strikes[k]; if (!w) return at(i, b.z, () => runOf(i, t, b.x, b.y, 1, 1)); w.only = q => q === s; try { return at(i, b.z, () => runOf(i, t, b.x, b.y, 1, 1)); } finally { w.only = was; } };
/* nobody in its reach this turn: it comes nearer, as its nature has it */
function comes(i, w, targets, { put_, care, v, L, z0, x0, y0, zc, high }) {
  if (!targets.length || st.flew[i] && z0) return; const c = st.card[i], shy = high && care > FLYING.low, z1 = shy ? Math.max(zc, 1) : 0, t = targets.includes(w?.aim) ? w.aim : targets.reduce((b, j) => gap(i, j) < gap(i, b) ? j : b); sweep(i, HERE, x0, y0, st.diag, v * L, z0 < 2); let b = null; const want = shy ? Math.min(5 * v * FLYING.waits, 40) : 5;
  for (let q = 0; q < CELLS; q++) { cheapest(HERE, q, z1 - z0); if (far.all > v * L) continue; const x = q % W, y = (q - x) / W, { s, all } = far, d = Math.max(want, gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t])), m = d + all * .05; if (b && m >= b.m || !rests3(i, x, y, z1)) continue; b = { s, all, x, y, m }; }
  if (b && (b.x !== x0 || b.y !== y0)) put_(FLYING.nearer * strikeOf(weigh(i), c.level) - care * exposed(i, b.x, b.y, z1), "comes", () => { fly(i, HERE, b.s, z0, z1, v, L, zc); }, t);
}
/* the best of them that the rules allow */
function choose(i, w, found, own) {
  found.sort((p, q) => q.score - p.score); onWing.found = found.map(f => [f.kind, +f.score.toFixed(1), f.t]); for (const f of found) { if (f.kind === "ground") { lay(own); break; } clearPlan(); f.write(); if (st.pn && holdsGood(i)) { if (w && f.t >= 0 && st.will) w.aim = f.t; onWing.did = f.kind; return; } lay(own); } onWing.did = "ground";
}
onWing.did = "";
/* down to the ground, as near to (x, y) as may be */
function comeDown(i, x, y) {
  const z0 = st.z[i], v = wing(i); clearPlan(); sweep(i, HERE, st.x[i], st.y[i], st.diag, v, false); let b = null; for (let q = 0; q < CELLS; q++) { cheapest(HERE, q, -z0); if (far.all > v) continue; const u = q % W, t = (q - u) / W, { s, all } = far, m = (u - x) ** 2 + (t - y) ** 2 + all * .01; if (b && m >= b.m || !rests3(i, u, t, 0)) continue; b = { s, m }; } if (b) { fly(i, HERE, b.s, z0, 0, v, 1, 0); if (!holdsGood(i)) clearPlan(); }
}
/** Fear drives it (the condition): away from what it fears, and up. */
function flit(i, w) {
  const g = fleesFrom(i), z0 = st.z[i], v = wing(i), L = st.left; if (g < 0) return; sweep(i, HERE, st.x[i], st.y[i], st.diag, v * L, z0 < 2); const zc = Math.min(highest(i), Math.max(z0, clear(i, w))), d0 = gapTo(i, st.x[i], st.y[i], g); let b = null;
  for (let q = 0; q < CELLS; q++) { cheapest(HERE, q, zc - z0); if (far.all > v * L) continue; const x = q % W, y = (q - x) / W, { s, all } = far, m = gapTo(i, x, y, g) - all * .1; if (gapTo(i, x, y, g) < d0 || b && m <= b.m || !rests3(i, x, y, zc)) continue; b = { s, m }; } if (!b) return; const own = keep(); clearPlan(); fly(i, HERE, b.s, z0, zc, v, L, zc); if (!st.pn || !holdsGood(i)) lay(own);
}
/** May it leave by air: over the edge of open ground, or, up in the air already, to a way out it knows of? */
export const airWay = (i, w) => wings(i) && !stuck(i) && !st.nap[i] && !w.forHelp && (openSky() || st.z[i] > 0 && w.exits?.size > 0);
/** It makes off by air (intent.mjs: bolt). onFoot: in so many moves it is out on its feet: a poor flyer runs. High up where nobody reaches it, or low when that is sooner. True: that is its turn. */
export function fliesOff(i, w, onFoot = 99) {
  if (!airWay(i, w) || me.left < 1) return false; const n = st.sz[i], z0 = st.z[i], v = wing(i), L = me.left, open = openSky(), edge = (x, y) => x === 0 || y === 0 || x + n === W || y + n === H, door = (x, y) => { for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) if (w.exits.has((y + b) * W + x + a)) return true; return false; };
  if (open && z0 && edge(me.x, me.y)) { put(DO.LEAVE); return true; } const zc = Math.min(highest(i), Math.max(z0, clear(i, w))), pn = st.pn, pathN = st.pathN; sweep(i, HERE, me.x, me.y, me.par, MOST, z0 < 2); let b = null;
  for (let q = 0; q < CELLS; q++) { const x = q % W, y = (q - x) / W; if (!(open ? edge(x, y) : door(x, y))) continue; for (const z1 of open ? new Set([Math.max(1, zc), Math.max(1, z0)]) : [0]) { cheapest(HERE, q, z1 - z0); const { s, all } = far, m = 100 * Math.ceil(all / v) + all - 20 * (z1 >= zc ? 1 : 0); if (s < 0 || b && m >= b.m || !rests3(i, x, y, z1)) continue; b = { s, all, z: z1, m }; } }
  if (!b || Math.ceil(b.all / v) > onFoot) return false; fly(i, HERE, b.s, z0, b.z, v, L, b.z); if (st.pn === pn || !holdsGood(i)) { st.pn = pn; st.pathN = pathN; return false; } if (laid.there) put(DO.LEAVE); return true;
}
/** Whatever it does: up in the air it keeps itself there, or it falls. The last of its turn goes into a hover when no Fly is in it; and nothing one does on one's feet is done up there. */
function steady(i) {
  if (!st.z[i]) return; for (let k = 0; k < st.pn; k++) if ([DO.STRIDE, DO.STEP, DO.CRAWL, DO.CHARGE, DO.TRAMPLE].includes(st.pk[k])) { st.pn = k; break; } if (st.flew[i] || plans(DO.FLY) || plans(DO.LEAVE) || stuck(i) || st.left < 1) return;
  const price = k => st.pk[k] === DO.STRIKE ? st.card[i].strikes[st.pa[k]].cost : costOf(i, k); let used = 0, n = 0; while (n < st.pn && used + price(n) < st.left) used += price(n++); st.pn = n; leg([(st.y[i] * W + st.x[i]) * 2 + st.diag], 0, 0, st.z[i], st.z[i]);
}
