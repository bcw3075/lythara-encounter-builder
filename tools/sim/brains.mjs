/* The simulator's own plain minds, one a side (not the module's file of the same idea, scripts/minds.mjs). Each looks at the state and writes a whole turn as
   a plan; the engine plays it step by step and asks again when a step has become impossible (its target fell, a Strike missed and its Knockdown can't
   follow), as the module does. They are plain on purpose: S1 proves the rules and the speed, S4 builds the real brain.
     Mindless               the nearest foe: walk to it, Strike it, stand up when down. Never anything else.
     Animal (Pack)          the foe the pack hurt last while it is up, else the nearest; follows a Strike with Knockdown when it has it.
     Simple, Cunning, Trained tactician   the nearest foe for now; shoots when it can't get there, or when its shot is as good.
     front-liner            as those. healer, caster, skirmisher: below.
   "Nearest" is by the way it has to walk. A plan never says a target's real AC: the minds guess it from their own level. */
import { DO, GOAL, STRIKES, atk, attackNumbers, canHit, clearPlan, dist, flood, gap, leg, loe, put, putWay, st, standable, up } from "./engine.mjs";
import { attackPenalty, canTrip, gapFt, rangePenalty } from "./rules.mjs";
import { CELLS, W } from "./maps.mjs";

const load = new Int8Array(STRIKES);

/** What a Strike is worth at a foe `feet` away: its average damage by the chance to hit, a critical hit counted twice. AC is a guess: 15 + 1.5 a level. */
function worth(i, s, feet, attacks) {
  const far = s.ranged ? rangePenalty(feet, s.inc, s.max) : 0; if (far === null) return -1;
  const need = 15 + 1.5 * Math.max(0, st.card[i].level) - s.bonus - far - attackPenalty(attacks, s.agile) + (st.prone[i] ? 2 : 0), hit = Math.min(.95, Math.max(.05, (21 - need) / 20)), crit = Math.min(.95, Math.max(.05, (11 - need) / 20));
  return s.avg * (hit + crit) / s.cost;
}
/* which: 1 melee, 2 ranged, 3 either. A weapon it also fights with hand to hand is never thrown away. */
function best(i, t, x, y, attacks, left, which) {
  const list = st.card[i].strikes; let b = -1, w = 0;
  for (let k = 0; k < list.length; k++) { const s = list[k]; if (!(which & (s.ranged ? 2 : 1)) || s.thrownToo || s.cost + load[k] > left || !canHit(i, s, t, x, y)) continue;
    const v = worth(i, s, s.ranged ? gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) : 0, attacks) / (1 + load[k]); if (v > w) { w = v; b = k; } }
  return b;
}
/** Fills what is left of the turn with Strikes at t from (x, y). Returns the actions still left. */
function strikes(i, t, x, y, left, which, knock) {
  const c = st.card[i]; let attacks = st.attacks, down = st.prone[t] === 1; load.set(st.load.subarray(i * STRIKES, (i + 1) * STRIKES));
  while (left > 0 && st.pn < 10) {
    const k = best(i, t, x, y, attacks, left, which); if (k < 0) break; const s = c.strikes[k];
    for (; load[k] > 0; load[k]--) { put(DO.RELOAD, k); left--; }
    put(DO.STRIKE, k, t); left -= s.cost; attacks++; load[k] = s.reload;
    if (knock && s.knock && !down && canTrip(c.rank, st.card[t].rank) && (s.knock === 2 || left > 0)) { put(DO.KNOCKDOWN, k, t); if (s.knock === 1) left--; down = true; }
  }
  /* nothing it can finish this turn, but a shot to load for the next */
  if (left > 0) { for (let k = 0; k < c.strikes.length; k++) if (load[k] > 0 && which & 2) { for (; load[k] > 0 && left > 0; load[k]--, left--) put(DO.RELOAD, k); break; } }
  return left;
}
/** The foe it can hit now with a melee (1) or ranged (2) Strike and that is nearest, or -1. */
function nearestHit(i, x, y, which) {
  let b = -1, d = 1e9; for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j)) continue; const g = gapFt(x, y, st.sz[i], st.x[j], st.y[j], st.sz[j]); if (g >= d) continue;
    for (const s of st.card[i].strikes) if (which & (s.ranged ? 2 : 1) && !s.thrownToo && canHit(i, s, j, x, y)) { b = j; d = g; break; } }
  return b;
}
function nearestGap(i, x, y) { let d = 1e9; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) { const g = gapFt(x, y, st.sz[i], st.x[j], st.y[j], st.sz[j]); if (g < d) d = g; } return d; }
/** Can't get to anyone: the place it can get to that is nearest to a foe, or -1 when it stands as near as it gets. Call right after a flood that found nothing. */
function closest(i) {
  let b = -1, d = nearestGap(i, st.x[i], st.y[i]), c = 0;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] === 0) continue; const q = s >> 1, x = q % W, y = (q - x) / W; if (!standable(i, x, y)) continue; const g = nearestGap(i, x, y); if (g < d || (g === d && b >= 0 && dist[s] < c)) { b = s; d = g; c = dist[s]; } }
  return b;
}
const reachOf = i => st.card[i].reach, farOf = i => { let m = 0; for (const s of st.card[i].strikes) if (s.ranged && !s.thrownToo) m = Math.max(m, s.inc || s.max); return m; };
const FAR = 400;

/** Melee first: at `want` if it can be reached, else at the nearest foe; shoots when that is all it can do (shoot = false: never while it has a melee Strike). */
function fighter(i, left, { want = -1, shoot = true, knock = false, flank = false } = {}) {
  let x = st.x[i], y = st.y[i]; const reach = reachOf(i), far = farOf(i);
  if (st.prone[i]) { put(DO.STAND); left--; if (!left) return; }
  if (!reach) return shooter(i, left, far);
  const most = st.card[i].squares;
  /* a flank it can get to with an action left to use it */
  let to = flank ? flood(i, x, y, st.diag, most * (left - 1), GOAL.FLANK, -1, reach) : -1, t = -1; const flanking = to >= 0;
  if (to < 0 && want >= 0 && up(want)) { to = flood(i, x, y, st.diag, FAR, GOAL.REACH, want, reach); if (to >= 0) t = want; }
  if (to < 0) to = flood(i, x, y, st.diag, FAR, GOAL.REACH, -1, reach);
  if (shoot && far && !(to >= 0 && dist[to] <= most * (left - 1))) { const f = nearestHit(i, x, y, 2); if (f >= 0) return void strikes(i, f, x, y, left, 2, false); }
  if (to < 0) { const c = closest(i); if (c < 0) return; to = c; }
  if (dist[to] > 0) {
    putWay(i, to, left); if (!leg.used) { const f = nearestHit(i, x, y, 1); if (f >= 0) strikes(i, f, x, y, left, 1, knock); return; }   /* the way is there but friends stand all along it: whoever is in reach will do */
    left -= leg.used; x = leg.x; y = leg.y; if (!leg.there || !left) return; }
  if (t < 0 || !reaches(i, t, x, y)) t = flanking ? flanked(i, x, y) : nearestHit(i, x, y, 1); if (t >= 0) strikes(i, t, x, y, left, 1, knock);
}
const reaches = (i, t, x, y) => st.card[i].strikes.some(s => !s.ranged && canHit(i, s, t, x, y));
/* of the foes it reaches from here, one it flanks (attackNumbers knows), the most hurt first */
function flanked(i, x, y) { const s = st.card[i].strikes.find(q => !q.ranged); let b = -1; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && canHit(i, s, j, x, y)) { if (b < 0) b = j; const off = isOff(i, s, j, x, y); if (off && (!isOff(i, s, b, x, y) || st.hp[j] < st.hp[b])) b = j; } return b; }

const isOff = (i, s, t, x, y) => { attackNumbers(i, s, t, x, y, 0); return atk.off; };
/** Nothing to swing: shoot the nearest it can see, or walk to where it can. */
function shooter(i, left, far) {
  if (!far) return; let x = st.x[i], y = st.y[i], t = nearestHit(i, x, y, 2);
  if (t < 0) { const to = flood(i, x, y, st.diag, FAR, GOAL.RANGE, -1, far); if (to < 0) { const c = closest(i); if (c >= 0) putWay(i, c, left); return; } putWay(i, to, left); left -= leg.used; x = leg.x; y = leg.y; if (!left || !leg.there) return; t = nearestHit(i, x, y, 2); }
  if (t >= 0) strikes(i, t, x, y, left, 2, false);
}
/** The healer: a friend who is dying, else the most hurt one below half its HP, gets the two-action heal while it has any left; else it fights. */
function healer(i, left) {
  const h = st.card[i].heal; let t = -1, low = .5;
  if (st.heals[i] > 0) for (let j = 0; j < st.n; j++) { if (st.side[j] !== st.side[i] || st.dead[j]) continue; const part = st.out[j] ? -1 - st.dying[j] : st.hp[j] / st.card[j].hp; if (part < low) { low = part; t = j; } }
  if (t >= 0 && left >= 2) {
    if (gap(i, t) <= h.range && loe(st.x[i], st.y[i], 1, st.x[t], st.y[t], st.sz[t])) { put(DO.HEAL, 0, t); left -= 2; if (!left) return; return void (st.prone[i] ? put(DO.STAND) : after(i)); }
    if (left === 3 && !st.prone[i]) { const to = flood(i, st.x[i], st.y[i], st.diag, st.card[i].squares, GOAL.RANGE, t, h.range); if (to >= 0) { putWay(i, to, 1); if (leg.there) return void put(DO.HEAL, 0, t); clearPlan(); } }
  }
  fighter(i, left);
}
/* one action left after the heal: swing if someone is there */
function after(i) { const t = nearestHit(i, st.x[i], st.y[i], 1); if (t >= 0) strikes(i, t, st.x[i], st.y[i], 1, 1, false); }
/** The caster: keeps 30 feet away when it can, and casts from there. */
function caster(i, left) {
  let x = st.x[i], y = st.y[i]; const far = farOf(i), KEEP = 30; if (st.prone[i]) { put(DO.STAND); left--; }
  const g = nearestGap(i, x, y); let moved = false;
  if (g < KEEP && left !== 2) {   /* with two actions left the spell comes first */
    flood(i, x, y, st.diag, st.card[i].squares); let b = -1, bg = g, bc = 0;
    for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] === 0) continue; const q = s >> 1, u = q % W, v = (q - u) / W; const d = Math.min(KEEP, nearestGap(i, u, v)); if (d < bg || (d === bg && (b < 0 || dist[s] >= bc)) || !standable(i, u, v) || nearestHit(i, u, v, 2) < 0) continue; b = s; bg = d; bc = dist[s]; }
    if (b >= 0) { putWay(i, b, 1); left -= leg.used; x = leg.x; y = leg.y; moved = leg.used > 0; }
  }
  if (left < 2) return; const t = nearestHit(i, x, y, 2); if (t >= 0) return void strikes(i, t, x, y, left, 2, false);
  if (!moved) shooter(i, left, far);
}

/** The mind of creature i, whoever it is: writes st's plan. */
export function think(i) {
  const c = st.card[i], left = st.left; if (left <= 0) return;
  if (c.role) return c.role === "healer" ? healer(i, left) : c.role === "caster" ? caster(i, left) : fighter(i, left, { flank: c.role === "skirmisher" });
  if (c.mind === "mindless") return fighter(i, left, { shoot: false });
  if (c.mind === "animal") return fighter(i, left, { want: c.discipline === "pack" ? st.focus[st.side[i]] : -1, knock: true });
  fighter(i, left);
}
