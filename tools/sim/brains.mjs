/* The simulator's own plain minds, one a side (not the module's file of the same idea, scripts/minds.mjs). THEY ARE STAND-INS: they keep a fight sensible enough to test the rules, and are no picture
   of how these creatures, or real players, would play. Each looks at the state and writes a whole turn as a plan; the engine plays it step by step and asks again when a step has become impossible
   (its target fell, a Strike missed and its Knockdown can't follow), as the module does. What each does, in order (the README says the same):
     everyone               Stands first when prone (Crawls clear first when someone is in its square). "Nearest" is by the way it has to walk.
     Mindless               walks to the nearest foe and Strikes until its actions are gone, third Strike and all. A fallen hero is a foe like any other; of two as near, the one standing.
     Animal (Pack)          the foe the pack hurt last while it is up, else the nearest, a fallen one too; Knockdown after a Strike that has it; flanks (below).
     Simple, Cunning, Trained tactician   the nearest foe standing; flanks; shoots when it can't walk there and still Strike. Goes for the fallen only when it can get no nearer to anyone standing.
     front-liner            the nearest foe, if it can get there and still Strike; else ONE Stride toward it and no more, so the others keep up. Flanks.
     skirmisher             the same, but goes up to two Strides for a flank, and never ends more than one Stride (its Speed) nearer to the foes than the nearest front-liner,
                            unless a foe is in its reach already.
     healer                 heals first (below). Goes in only once a front-liner is next to a foe, or at a foe within one Stride of it that is as near to it as to the front-liner; else follows one Stride at a time, behind the front-liner.
     caster                 keeps 30 feet away when it can, casts; with nobody to see it follows one Stride at a time, behind the front-liner.
   With no front-liner up, the first of skirmisher, healer, caster who is up leads in that place.
   Flanks: of the ways to get at a foe it takes one that flanks when that costs no action more; standing in reach already, it Steps into a flank while that leaves it two Strikes, or in place of a third
   Strike at -10. Otherwise nothing better is open to it, and it takes that third Strike. They don't think of cover, of reactions or of hanging back.
   A plan never says a target's real AC: the minds guess it from their own level. */
import { DO, GOAL, STRIKES, aims, atk, attackNumbers, canHit, canStand, clearPlan, dist, flood, foeGap, gap, inHand, leg, loe, put, putWay, st, standable, stepCost, up } from "./engine.mjs";
import { attackPenalty, canTrip, gapFt, rangePenalty } from "./rules.mjs";
import { CELLS, W } from "./maps.mjs";

const load = new Int8Array(STRIKES), stock = new Int8Array(STRIKES), FAR = 400;

/** What a Strike is worth at a foe `feet` away: its average damage by the chance to hit, a critical hit counted twice. AC is a guess: 15 + 1.5 a level. */
function worth(i, s, feet, attacks) {
  const far = s.ranged ? rangePenalty(feet, s.inc, s.max) : 0; if (far === null) return -1;
  const need = 15 + 1.5 * Math.max(0, st.card[i].level) - s.bonus - far - attackPenalty(attacks, s.agile) + (st.prone[i] ? 2 : 0), hit = Math.min(.95, Math.max(.05, (21 - need) / 20)), crit = Math.min(.95, Math.max(.05, (11 - need) / 20));
  return s.avg * (hit + crit) / s.cost;
}
/** Would it use this Strike, with `left` of the weapon still there (-1: no limit)? The last one of a weapon it also fights with hand to hand is never thrown away, nor one whose number the data doesn't give. */
const usable = (s, left) => left !== 0 && (!s.kept || (left < 0 ? s.returning : left > 1));
const ready = (i, s) => usable(s, s.pool < 0 ? -1 : st.stock[i * STRIKES + s.pool]);
const reachOf = i => { let m = 0; for (const s of st.card[i].strikes) if (!s.ranged && inHand(i, s)) m = Math.max(m, s.reach); return m; };
const farOf = i => { let m = 0; for (const s of st.card[i].strikes) if (s.ranged && ready(i, s)) m = Math.max(m, s.inc || s.max); return m; };

/* which: 1 melee, 2 ranged, 3 either */
function best(i, t, x, y, attacks, left, which) {
  const list = st.card[i].strikes; let b = -1, w = 0;
  for (let k = 0; k < list.length; k++) { const s = list[k]; if (!(which & (s.ranged ? 2 : 1)) || !usable(s, s.pool < 0 ? -1 : stock[s.pool]) || s.cost + load[k] > left || !canHit(i, s, t, x, y)) continue;
    const v = worth(i, s, s.ranged ? gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) : 0, attacks) / (1 + load[k]); if (v > w) { w = v; b = k; } }
  return b;
}
/** Fills what is left of the turn with Strikes at t from (x, y). Returns the actions still left. */
function strikes(i, t, x, y, left, which, knock) {
  const c = st.card[i]; let attacks = st.attacks, down = st.prone[t] === 1; load.set(st.load.subarray(i * STRIKES, (i + 1) * STRIKES)); stock.set(st.stock.subarray(i * STRIKES, (i + 1) * STRIKES));
  while (left > 0 && st.pn < 10) {
    const k = best(i, t, x, y, attacks, left, which); if (k < 0) break; const s = c.strikes[k];
    for (; load[k] > 0; load[k]--) { put(DO.RELOAD, k); left--; }
    put(DO.STRIKE, k, t); left -= s.cost; attacks++; load[k] = s.reload; if (s.thrown && s.pool >= 0) stock[s.pool]--;
    if (knock && s.knock && !down && canTrip(c.rank, st.card[t].rank) && (s.knock === 2 || left > 0)) { put(DO.KNOCKDOWN, k, t); if (s.knock === 1) left--; down = true; }
  }
  /* nothing it can finish this turn, but a shot to load for the next */
  if (left > 0) { for (let k = 0; k < c.strikes.length; k++) if (load[k] > 0 && which & 2) { for (; load[k] > 0 && left > 0; load[k]--, left--) put(DO.RELOAD, k); break; } }
  return left;
}
/** The foe it can hit from (x, y) with a melee (1) or ranged (2) Strike and that is nearest (as near: one that stands before one that lies), or -1. */
function nearestHit(i, x, y, which) {
  let b = -1, d = 1e9; for (let j = 0; j < st.n; j++) { if (!aims(i, j)) continue; const g = gapFt(x, y, st.sz[i], st.x[j], st.y[j], st.sz[j]) + (up(j) ? 0 : 1); if (g >= d) continue;
    for (const s of st.card[i].strikes) if (which & (s.ranged ? 2 : 1) && ready(i, s) && canHit(i, s, j, x, y)) { b = j; d = g; break; } }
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
  leg.x = st.x[i]; leg.y = st.y[i]; leg.par = st.diag; if (canStand(i)) { put(DO.STAND); return left - 1; }
  for (let d = 0; d < 9; d++) { const x = st.x[i] + d % 3 - 1, y = st.y[i] + Math.floor(d / 3) - 1; if (d === 4 || st.card[i].squares < 2 || stepCost(i, st.x[i], st.y[i], x, y, st.diag) !== 1 || !standable(i, x, y) || !empty(i, x, y)) continue;
    put(DO.CRAWL, x, y); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = st.y[i] * W + st.x[i]; st.path[st.pathN++] = y * W + x; leg.x = x; leg.y = y; if (x !== st.x[i] && y !== st.y[i]) leg.par = 1 - leg.par;
    if (left > 1) put(DO.STAND); return Math.max(0, left - 2); }
  leg.par = -1; return left;
}
function empty(i, x, y) { const n = st.sz[i]; for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { const f = st.low[v * W + u]; if (f >= 0 && f !== i) return false; } return true; }
/** Where i starts from this turn, once up: { x, y, par, left } in `me`; false when the turn is used up (it had to stay down and hit whom it could, or getting up took it all). */
const me = { x: 0, y: 0, par: 0, left: 0 };
function start(i, left) {
  me.x = st.x[i]; me.y = st.y[i]; me.par = st.diag; me.left = left; if (!st.prone[i]) return true;
  me.left = left = rise(i, left); if (!left) return false;
  if (leg.par < 0) { let w = 1, f = nearestHit(i, me.x, me.y, 1); if (f < 0) f = nearestHit(i, me.x, me.y, w = 2); if (f >= 0) strikes(i, f, me.x, me.y, left, w, false); return false; }
  me.x = leg.x; me.y = leg.y; me.par = leg.par; return true;
}

/* ---- walking and Striking ---- */
/* a friend of i who is up has a foe in its reach, so there may be a flank to find (saves looking for one) */
function helped(i) { for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && st.card[j].reach) for (let t = 0; t < st.n; t++) if (st.side[t] !== st.side[i] && up(t) && st.card[t].flankable && gap(j, t, st.card[j].reach) <= st.card[j].reach) return true; return false; }
/** Melee first; shoots when that is all it can do (shoot = false: never while it has a melee Strike). Starts from `me`. want: the foe it is after. dash: up to two Strides for a flank.
    team: a hero, who goes in only if it can still Strike, and else takes one Stride; back: no nearer to the foes than this (st.back). */
function fighter(i, { want = -1, shoot = true, knock = false, flank = true, dash = false, team = false, back = 0 } = {}) {
  let { x, y, left } = me; const { par } = me, reach = reachOf(i), far = farOf(i), most = st.card[i].squares; if (!reach) return shooter(i, far);
  let t = -1, to = -1; const find = () => { st.back = back; t = to = -1; if (want >= 0 && up(want)) { to = flood(i, x, y, par, FAR, GOAL.REACH, want, reach); if (to >= 0) t = want; } if (to < 0) to = flood(i, x, y, par, FAR, GOAL.REACH, -1, reach); st.back = 0; };
  find(); const steps = to < 0 ? 99 : Math.ceil(dist[to] / most); let flanking = false;
  if (flank && steps < left + (st.attacks > 1 ? 1 : 0) && helped(i)) {
    /* squares it may walk for a flank: as many Strides as it takes anyway; from where it stands, a Step */
    const room = dash && left > 1 ? most * Math.max(left - 1, steps) : steps > 0 ? most * steps : left > 2 || st.attacks > 1 && !agile(i) ? 1 : 0;
    st.back = back; const f = flood(i, x, y, par, room, GOAL.FLANK, t, reach); st.back = 0; if (f >= 0) { to = f; flanking = true; }   /* none: the way found first still stands, because this search went at least as far and settles the same squares in the same order */
  }
  const near = to >= 0 && (dist[to] <= most * (left - 1) || flanking);
  if (shoot && far && !near) { const f = nearestHit(i, x, y, 2); if (f >= 0) return void strikes(i, f, x, y, left, 2, false); }
  if (team && !near) { leg.used = 0; if (to >= 0 && !back) return putWay(i, to, 1); return advance(i, back); }
  if (to < 0) { to = closest(i, x, y);
    if (to < 0) { if (st.maul || team) return; st.maul = 1; find(); if (to < 0) return; } }   /* no way nearer to anyone standing: the fallen */
  if (dist[to] > 0) {
    putWay(i, to, left); if (!leg.used) { const f = nearestHit(i, x, y, 1); if (f >= 0) strikes(i, f, x, y, left, 1, knock); return; }   /* the way is there but friends stand all along it: whoever is in reach will do */
    left -= leg.used; x = leg.x; y = leg.y; if (!leg.there || !left) return; }
  if (t < 0 || !reaches(i, t, x, y)) t = flanking ? flanked(i, x, y) : nearestHit(i, x, y, 1); if (t >= 0) strikes(i, t, x, y, left, 1, knock);
}
const agile = i => st.card[i].strikes.some(s => !s.ranged && s.agile);   /* its third Strike is at -8, not -10 */
const reaches = (i, t, x, y) => st.card[i].strikes.some(s => !s.ranged && inHand(i, s) && canHit(i, s, t, x, y));
/* of the foes it reaches from here, one it flanks (attackNumbers knows), the most hurt first */
function flanked(i, x, y) { let b = -1; for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j)) continue; const s = st.card[i].strikes.find(q => !q.ranged && inHand(i, q) && canHit(i, q, j, x, y)); if (!s) continue; if (b < 0) { b = j; continue; } const off = isOff(i, s, j, x, y); if (off && (!isOff(i, s, b, x, y) || st.hp[j] < st.hp[b])) b = j; } return b; }
const isOff = (i, s, t, x, y) => { attackNumbers(i, s, t, x, y, 0); return atk.off; };
/** Nothing to swing: shoot the nearest it can see, or walk to where it can. */
function shooter(i, far) {
  let { x, y, left } = me; if (!far) return; let t = nearestHit(i, x, y, 2);
  if (t < 0) { const to = flood(i, x, y, me.par, FAR, GOAL.RANGE, -1, far); if (to < 0) { const c = closest(i, x, y); if (c >= 0) putWay(i, c, left); return; } putWay(i, to, left); left -= leg.used; x = leg.x; y = leg.y; if (!left || !leg.there) return; t = nearestHit(i, x, y, 2); }
  if (t >= 0) strikes(i, t, x, y, left, 2, false);
}

/* ---- the heroes: approaching together ---- */
/** How far the front is from the foes, for i: the gap of the nearest other front-liner who is up; with none, of whoever leads in that place. 0: i is a front-liner or leads itself, and nothing holds it back. */
const LEADS = ["front-liner", "skirmisher", "healer", "caster"];
function frontGap(i) {
  let role = LEADS.length; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j)) role = Math.min(role, LEADS.indexOf(st.card[j].role)); if (st.card[i].role === LEADS[role]) return 0;
  let d = 1e9; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j) && st.card[j].role === LEADS[role]) d = Math.min(d, foeGap(j, st.x[j], st.y[j])); return d;
}
/** One Stride along the way to the nearest foe (or to where it is nearest to one), ending no nearer to the foes than `back` feet. */
function advance(i, back, goal = GOAL.REACH, feet = reachOf(i)) {
  leg.used = 0; let to = flood(i, me.x, me.y, me.par, FAR, goal, -1, feet); if (to < 0) to = closest(i, me.x, me.y); if (to >= 0) putWay(i, to, 1, back ? (x, y) => foeGap(i, x, y) >= back : null);
}
/** The healer: a friend who is dying, else the most hurt one below half its HP, gets the two-action heal while it has any left; else it fights. */
function healer(i, left) {
  const h = st.card[i].heal; let t = -1, low = .5;
  if (st.heals[i] > 0) for (let j = 0; j < st.n; j++) { if (st.side[j] !== st.side[i] || st.dead[j]) continue; const part = st.out[j] ? -1 - st.dying[j] : st.hp[j] / st.card[j].hp; if (part < low) { low = part; t = j; } }
  if (t >= 0 && left >= 2) {
    if (gap(i, t) <= h.range && loe(st.x[i], st.y[i], 1, st.x[t], st.y[t], st.sz[t])) { put(DO.HEAL, 0, t); left -= 2; if (!left) return; return void (canStand(i) ? put(DO.STAND) : after(i)); }
    if (left === 3 && !st.prone[i]) { const to = flood(i, st.x[i], st.y[i], st.diag, st.card[i].squares, GOAL.RANGE, t, h.range); if (to >= 0) { putWay(i, to, 1); if (leg.there) return void put(DO.HEAL, 0, t); clearPlan(); } }
  }
  if (!start(i, left)) return; const front = frontGap(i);
  const near = foeGap(i, me.x, me.y);
  if (front <= 5 || near <= front && near <= st.card[i].speed) fighter(i, { team: true }); else advance(i, front + 5);
}
/* one action left after the heal: swing if someone is there */
function after(i) { const t = nearestHit(i, st.x[i], st.y[i], 1); if (t >= 0) strikes(i, t, st.x[i], st.y[i], 1, 1, false); }
/** The caster: keeps 30 feet away when it can, and casts from there. */
function caster(i, left) {
  if (!start(i, left)) return; let { x, y } = me; left = me.left; const KEEP = 30, g = foeGap(i, x, y), front = frontGap(i);
  if (g < KEEP && left !== 2) {   /* with two actions left the spell comes first */
    flood(i, x, y, me.par, st.card[i].squares); let b = -1, bg = g, bc = 0;
    for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] === 0) continue; const q = s >> 1, u = q % W, v = (q - u) / W; const d = Math.min(KEEP, foeGap(i, u, v)); if (d < bg || (d === bg && (b < 0 || dist[s] >= bc)) || !standable(i, u, v) || nearestHit(i, u, v, 2) < 0) continue; b = s; bg = d; bc = dist[s]; }
    if (b >= 0) { putWay(i, b, 1); left -= leg.used; x = leg.x; y = leg.y; if (leg.used && left < 2) return; }
  }
  let t = nearestHit(i, x, y, 2);
  if (t < 0 && x === me.x && y === me.y) { advance(i, front ? front + 5 : 0, GOAL.RANGE, farOf(i)); if (leg.used) { left--; x = leg.x; y = leg.y; t = nearestHit(i, x, y, 2); } }
  if (t >= 0 && left >= 2) strikes(i, t, x, y, left, 2, false);
}

/** The mind of creature i, whoever it is: writes st's plan. */
export function think(i) {
  const c = st.card[i], left = st.left; if (left <= 0) return; st.back = 0; st.maul = !c.role && (c.mind === "mindless" || c.mind === "animal") ? 1 : 0;
  if (c.role === "healer") return healer(i, left); if (c.role === "caster") return caster(i, left); if (!start(i, left)) return;
  if (c.role) { const front = c.role === "skirmisher" && nearestHit(i, me.x, me.y, 1) < 0 ? frontGap(i) : 0; return fighter(i, { team: true, dash: c.role === "skirmisher", back: Math.max(0, front - c.speed) }); }
  if (c.mind === "mindless") return fighter(i, { shoot: false, flank: false });
  if (c.mind === "animal") return fighter(i, { want: c.discipline === "pack" ? st.focus[st.side[i]] : -1, knock: true });
  fighter(i);
}
