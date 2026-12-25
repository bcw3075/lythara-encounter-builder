/* The fight itself: one fight is one function of (line-up, map, minds, seed). Tier 1 rules only (the README lists them). The state is flat arrays,
   used again for every fight, so a fast run makes next to no garbage; a recording (`rec`) is written only when asked for. The rules' numbers are in
   rules.mjs; what a creature chooses is in brains.mjs; what must never happen is in referee.mjs. */
import { oppositeSides } from "../../scripts/flank.mjs";   /* "Flanking": the module's own copy of PF2e's test */
import { CELLS, H, HARD, SOLID, TRUNK, W } from "./maps.mjs";
import { DEAD_AT, Dice, attackPenalty, canTrip, damageMask, degreeOf, dyingFrom, gapFt, massive, rangePenalty, recovery, rollStrike, throughIwr } from "./rules.mjs";
import { refereeAct, refereeState } from "./referee.mjs";

export const MAX = 24, STRIKES = 24, ROUNDS = 40;
/* the kinds of step a mind can plan; a and b are a Strike's index and its target, a square, or a friend */
export const DO = { STRIKE: 0, STRIDE: 1, STEP: 2, STAND: 3, KNOCKDOWN: 4, RELOAD: 5, HEAL: 6, CRAWL: 7 };
export const DO_NAME = ["strike", "stride", "step", "stand", "knockdown", "reload", "heal", "crawl"];
/* what is counted, for each Mind and each hero's role */
export const COUNT = ["turns", "stride", "step", "stand", "first attack", "second attack", "third attack or later", "of those, ranged", "hits", "critical hits", "knockdown tried", "knockdown landed", "reload", "heal", "no action open", "actions unused", "actions unused with a foe in reach", "crawl"];
export const WHO = ["mindless", "animal", "simple", "cunning", "tactician", "front-liner", "healer", "caster", "skirmisher"];
const N = Object.fromEntries(["turns", "stride", "step", "stand", "a1", "a2", "a3", "ranged", "hits", "crits", "kdTry", "kdDone", "reload", "heal", "idle", "unused", "unusedReach", "crawl"].map((k, i) => [k, i]));
export const newCounts = () => new Int32Array(WHO.length * COUNT.length);

const i8 = n => new Int8Array(n), i16 = n => new Int16Array(n), i32 = n => new Int32Array(n);
/** The fight's state. One fight at a time in a process. */
export const st = {
  n: 0, round: 0, turns: 0, seed: 0, card: [], label: [], cells: new Uint8Array(CELLS), solid: false, occ: i8(CELLS), low: i8(CELLS), focus: i32(2), up: i32(2),
  /* occ: who is awake in a square; low: the biggest one lying unconscious in it (the dead hold no square). woke: came round where it fell and has not left that square or stood up */
  side: i8(MAX), rk: i8(MAX), woke: i8(MAX), hp: i16(MAX), x: i16(MAX), y: i16(MAX), sz: i8(MAX), dying: i8(MAX), wounded: i8(MAX), prone: i8(MAX), out: i8(MAX), dead: i8(MAX), heals: i8(MAX), who: i8(MAX), load: i8(MAX * STRIKES), stock: i8(MAX * STRIKES) /* thrown weapons left, by the Strike that holds the count; -1: no limit */, order: i32(MAX), cur: 0,
  /* the turn being played */
  left: 0, budget: 0, attacks: 0, diag: 0, fell: 0, died: 0, maul: 0, back: 0, lastDo: -1, lastStrike: -1, lastTarget: -1, lastHit: false, pen: 0,
  /* the plan being played: kind, a, b, and for a move where its squares are in `path` */
  pn: 0, pk: i32(12), pa: i32(12), pb: i32(12), ps: i32(12), pl: i32(12), path: i16(4 * CELLS), pathN: 0
};
const outThen = i8(MAX);   /* who lay unconscious when the plan being played was made */
const dice = new Dice(), amt = i32(8), mask = i32(8), BLUDGEON = damageMask("bludgeoning");
let rec = null, tally = null;
const A = { square: [0, 0], size: 1 }, B = { square: [0, 0], size: 1 }, M = { square: [0, 0], size: 1 };   /* handed to the module's oppositeSides */

export const nameOf = i => st.label[i];
const say = text => { if (rec) rec.push(text); };
const spot = i => `[${st.x[i]}, ${st.y[i]}]`;
const count = (i, k, by = 1) => { if (tally) tally[st.who[i] * COUNT.length + k] += by; };

/** Is this one up: alive and awake? */
export const up = i => !st.dead[i] && !st.out[i];
export const gap = (i, j, reach = 0) => gapFt(st.x[i], st.y[i], st.sz[i], st.x[j], st.y[j], st.sz[j], reach);

/** Would i go for j? A foe that is up; a fallen one too while st.maul is set (the mind sets it at the start of each turn it thinks). */
export const aims = (i, j) => st.side[j] !== st.side[i] && !st.dead[j] && (st.maul === 1 || up(j));
/** Feet from i, standing at (x, y), to the nearest foe that is up. */
export function foeGap(i, x, y) { let d = 1e9; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) { const g = gapFt(x, y, st.sz[i], st.x[j], st.y[j], st.sz[j]); if (g < d) d = g; } return d; }

/* ---- the map ---- */
/** "Line of Effect": is there a straight line from inside one creature's space to inside the other's that meets no wall? The module asks the same
    of the same points (each square's middle and four points near its corners: `effectBetween`, scripts/area.mjs), but walks wall segments; this walks solid
    squares, so each checks the other. Trunks don't stop it. */
const AT = [.5, .5, .2, .2, .8, .2, .2, .8, .8, .8];
export function loe(ax, ay, as, bx, by, bs) {
  if (!st.solid) return true;
  const x0 = Math.min(ax, bx), y0 = Math.min(ay, by), x1 = Math.max(ax + as, bx + bs) - 1, y1 = Math.max(ay + as, by + bs) - 1; let any = false;
  for (let y = y0; y <= y1 && !any; y++) for (let x = x0; x <= x1; x++) if (st.cells[y * W + x] === SOLID) { any = true; break; }
  if (!any) return true;
  if (clear(ax + as / 2, ay + as / 2, bx + bs / 2, by + bs / 2, x0, y0, x1, y1)) return true;
  for (let i = 0; i < as * as; i++) for (let j = 0; j < bs * bs; j++) for (let p = 0; p < 10; p += 2) for (let q = 0; q < 10; q += 2)
    if (clear(ax + i % as + AT[p], ay + Math.floor(i / as) + AT[p + 1], bx + j % bs + AT[q], by + Math.floor(j / bs) + AT[q + 1], x0, y0, x1, y1)) return true;
  return false;
}
function clear(px, py, qx, qy, x0, y0, x1, y1) {
  const dx = qx - px, dy = qy - py;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (st.cells[y * W + x] !== SOLID) continue;
    /* does the line touch this square? (the slab test; its edge counts, so a line can't slip along the seam between two walls) */
    let t0 = 0, t1 = 1;
    if (dx === 0) { if (px < x || px > x + 1) continue; } else { const a = (x - px) / dx, b = (x + 1 - px) / dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (dy === 0) { if (py < y || py > y + 1) continue; } else { const a = (y - py) / dy, b = (y + 1 - py) / dy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (t0 <= t1 + 1e-9) return false; }
  return true;
}
/** "Cover" (Player Core): draw a line from the middle of the attacker's space to the middle of the target's. Through something that blocks: standard cover, +2 AC. Through a creature: lesser, +1, or
    standard when that creature is two or more sizes bigger than both. Only the best counts. THE TEST HERE, an approximation (Foundry's own cover comes from its walls and from modules, and may differ):
      blocked ground (a wall's square or a trunk's): the line touches the closed 5-foot square; its edge or a corner is enough ("grazes")
      a creature: the line runs through the inside of its space; along an edge or over a corner is not enough. The fallen give none, nor does anyone who shares the attacker's or the target's space
    A target with no line of effect at all can't be attacked (`loe`), so greater cover never comes up. */
export function coverOf(i, x, y, t) {
  const n = st.sz[i], m = st.sz[t], bx = st.x[t], by = st.y[t], px = x + n / 2, py = y + n / 2, qx = bx + m / 2, qy = by + m / 2;
  const x0 = Math.max(0, Math.ceil(Math.min(px, qx)) - 1), x1 = Math.min(W - 1, Math.floor(Math.max(px, qx))), y0 = Math.max(0, Math.ceil(Math.min(py, qy)) - 1), y1 = Math.min(H - 1, Math.floor(Math.max(py, qy)));
  for (let v = y0; v <= y1; v++) for (let u = x0; u <= x1; u++) if (st.cells[v * W + u] >= TRUNK && inLine(px, py, qx, qy, u, v, 1) >= -1e-9) return 2;
  let best = 0;
  for (let j = 0; j < st.n; j++) { if (j === i || j === t || !up(j)) continue; const s = st.sz[j], u = st.x[j], v = st.y[j];
    if (u < x + n && x < u + s && v < y + n && y < v + s || u < bx + m && bx < u + s && v < by + m && by < v + s) continue;
    if (inLine(px, py, qx, qy, u, v, s) > 1e-9) { if (st.rk[j] >= Math.max(st.rk[i], st.rk[t]) + 2) return 2; best = 1; } }
  return best;
}
/* how much of the line lies in the square block at (u, v), s wide: over 0 inside it, 0 a mere touch, under 0 not at all. A line that only runs along an edge is a touch. */
function inLine(px, py, qx, qy, u, v, s) {
  let t0 = 0, t1 = 1, edge = false; const dx = qx - px, dy = qy - py;
  if (dx === 0) { if (px < u || px > u + s) return -1; if (px === u || px === u + s) edge = true; } else { const a = (u - px) / dx, b = (u + s - px) / dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  if (dy === 0) { if (py < v || py > v + s) return -1; if (py === v || py === v + s) edge = true; } else { const a = (v - py) / dy, b = (v + s - py) / dy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  return edge ? Math.min(0, t1 - t0) : t1 - t0;
}
/** Could creature i end a move at (x, y)? "Moving Through a Creature's Space": never in a square someone awake is in. "Prone and Incapacitated Creatures": it can share
    the space of one that is unconscious or dead, if that one is its size or smaller. (The dead hold no square here, whatever their size: for a bigger body that is the GM's choice.) */
export function standable(i, x, y) {
  const n = st.sz[i]; if (x < 0 || y < 0 || x + n > W || y + n > H) return false;
  for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { const q = v * W + u; if (st.cells[q] >= TRUNK) return false; const o = st.occ[q], f = st.low[q]; if (o >= 0 && o !== i || f >= 0 && f !== i && st.rk[f] > st.rk[i]) return false; }
  return true;
}
/** One square of a move: its cost in squares, or 0 when it can't be made. par: an odd number of diagonals taken so far this turn.
    "Grid Movement": 5 feet a square, every second diagonal 10, counted over the whole turn. "Difficult Terrain": 5 feet more for a square of it entered (a
    big creature pays for the worst square it enters). "Moving Through a Creature's Space": a friend's yes, a foe's no,
    but for a fallen one of its own size or smaller ("Prone and Incapacitated Creatures"; the module itself still counts every fallen one as in the way). A diagonal can't cut the corner of a solid wall (how this map's walls are defined: Foundry stops a token at a wall's corner). */
export function stepCost(i, x, y, nx, ny, par) {
  const n = st.sz[i], diag = nx !== x && ny !== y; let hard = 0;
  if (nx < 0 || ny < 0 || nx + n > W || ny + n > H) return 0;
  for (let v = ny; v < ny + n; v++) for (let u = nx; u < nx + n; u++) { const q = v * W + u, c = st.cells[q]; if (c >= TRUNK) return 0; const o = st.occ[q], f = st.low[q]; if (o >= 0 && o !== i && st.side[o] !== st.side[i] || f >= 0 && f !== i && st.side[f] !== st.side[i] && st.rk[f] > st.rk[i]) return 0;
    if (c === HARD && (u < x || u >= x + n || v < y || v >= y + n)) hard = 1; }
  if (diag && st.solid) for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) if (st.cells[(y + v) * W + nx + u] === SOLID || st.cells[(ny + v) * W + x + u] === SOLID) return 0;
  return (diag ? 1 + par : 1) + hard;
}
/* The cheapest way over the map (Dijkstra over square and parity, buckets by cost: no step costs more than 3). The module's `findRoute`
   (scripts/move.mjs) finds the same costs and is what the plan check uses; test.mjs holds the two together. This one exists for speed. */
export const dist = i16(CELLS * 2); const prev = i16(CELLS * 2), bucket = [i32(CELLS * 16), i32(CELLS * 16), i32(CELLS * 16), i32(CELLS * 16)], fillN = i32(4);
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
export const GOAL = { NONE: 0, REACH: 1, RANGE: 2, FLANK: 3 };
/** Spread out from (sx, sy) up to `most` squares of cost. Stops at the first place that meets the goal and returns its state (square * 2 + parity), or -1.
    REACH: target t (or any foe that is up, t = -1) within `feet` of reach; RANGE: the same at a distance; FLANK: in reach and flanking it. While st.back is set, only places at least so many feet from every foe
    that is up will do. */
export function flood(i, sx, sy, par, most, goal = GOAL.NONE, t = -1, feet = 5) {
  dist.fill(32767); fillN.fill(0); const { cells, occ, low, side, rk } = st, mine = side[i], small = st.sz[i] === 1, walls = st.solid;
  const s0 = (sy * W + sx) * 2 + par; dist[s0] = 0; prev[s0] = -1; bucket[0][fillN[0]++] = s0; let open = 1;
  for (let c = 0; open > 0 && c <= most; c++) { const b = bucket[c & 3], m = fillN[c & 3];
    for (let k = 0; k < m; k++) { const s = b[k]; open--; if (dist[s] !== c || dist[s ^ 1] < c) continue;   /* the same square cheaper with the other parity is never worse later: parity is worth one square at most */
      const q = s >> 1, p = s & 1, x = q % W, y = (q - x) / W;
      if (goal && meets(i, x, y, goal, t, feet) && standable(i, x, y) && (!st.back || foeGap(i, x, y) >= st.back)) return s;
      for (let d = 0; d < 8; d++) { const nx = x + DX[d], ny = y + DY[d]; let e;
        if (small) { if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const nq = ny * W + nx, cell = cells[nq]; if (cell >= TRUNK) continue;   /* stepCost for one square, written out for speed */
          const o = occ[nq], f = low[nq]; if (o >= 0 && side[o] !== mine || f >= 0 && side[f] !== mine && rk[f] > rk[i]) continue; if (d > 3 && walls && (cells[y * W + nx] === SOLID || cells[ny * W + x] === SOLID)) continue; e = (d > 3 ? 1 + p : 1) + (cell === HARD ? 1 : 0);
        } else { e = stepCost(i, x, y, nx, ny, p); if (!e) continue; }
        const nc = c + e, ns = (ny * W + nx) * 2 + (d > 3 ? 1 - p : p); if (nc < dist[ns] && nc <= dist[ns ^ 1]) { dist[ns] = nc; prev[ns] = s; bucket[nc & 3][fillN[nc & 3]++] = ns; open++; } }
    }
    fillN[c & 3] = 0; }
  return -1;
}
function meets(i, x, y, goal, t, feet) {
  if (t >= 0) return meetsOne(i, x, y, goal, t, feet);
  for (let j = 0; j < st.n; j++) if (aims(i, j) && (goal !== GOAL.FLANK || up(j)) && meetsOne(i, x, y, goal, j, feet)) return true;
  return false;
}
const meetsOne = (i, x, y, goal, t, feet) => gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t], goal === GOAL.RANGE ? 0 : feet) <= feet && loe(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) && (goal !== GOAL.FLANK || flanks(i, x, y, t));
/** "Flanking": i, standing at (x, y), and a friend who is up and has it in melee reach are on opposite sides of t. (That i itself reaches it is the caller's to know.) */
export function flanks(i, x, y, t) {
  if (!st.card[t].flankable) return false;
  for (let j = 0; j < st.n; j++) { if (j === i || st.side[j] !== st.side[i] || !up(j) || !st.card[j].reach || gap(j, t, st.card[j].reach) > st.card[j].reach || !loe(st.x[j], st.y[j], st.sz[j], st.x[t], st.y[t], st.sz[t])) continue;
    A.square[0] = x; A.square[1] = y; A.size = st.sz[i]; B.square[0] = st.x[j]; B.square[1] = st.y[j]; B.size = st.sz[j]; M.square[0] = st.x[t]; M.square[1] = st.y[t]; M.size = st.sz[t]; if (oppositeSides(A, B, M)) return true; }
  return false;
}

/* ---- planning helpers for the minds ---- */
export const clearPlan = () => { st.pn = 0; st.pathN = 0; };
export function put(kind, a = 0, b = 0) { const k = st.pn++; st.pk[k] = kind; st.pa[k] = a; st.pb[k] = b; st.ps[k] = 0; st.pl[k] = 0; }
export const costOf = (i, k) => st.pk[k] === DO.STRIKE ? st.card[i].strikes[st.pa[k]].cost : st.pk[k] === DO.HEAL ? 2 : st.pk[k] === DO.KNOCKDOWN ? (st.card[i].strikes[st.pa[k]].knock === 2 ? 0 : 1) : 1;
const way = i16(CELLS * 2);
/** Writes the way to a flooded state into the plan as moves, each no longer than its Speed and ending where it may stand; at most `most` of them.
    Out: { x, y, used, there } in `leg`: where that leaves it, the actions taken, and whether it got all the way. fits(x, y): only places it says yes to will do to end a move on. */
export const leg = { x: 0, y: 0, par: 0, used: 0, there: false };
export function putWay(i, state, most, fits = null) {
  let n = 0; for (let s = state; s >= 0; s = prev[s]) way[n++] = s;   /* way is last first */
  let k = n - 1; leg.used = 0;
  while (k > 0 && leg.used < most) {
    let e = k; for (let q = k - 1; q >= 0 && dist[way[q]] - dist[way[k]] <= st.card[i].squares; q--) { const c = way[q] >> 1; const u = c % W, v = Math.floor(c / W); if (standable(i, u, v) && (!fits || fits(u, v))) e = q; }
    if (e === k) break;
    const c = way[e] >> 1, start = st.pathN; for (let q = k; q >= e; q--) st.path[st.pathN++] = way[q] >> 1;
    /* "Step": 5 feet, never into difficult ground, and never as a diagonal that counts 10 */
    put(k - e === 1 && dist[way[e]] - dist[way[k]] === 1 ? DO.STEP : DO.STRIDE, c % W, Math.floor(c / W)); st.ps[st.pn - 1] = start; st.pl[st.pn - 1] = st.pathN - start; k = e; leg.used++;
  }
  const c = way[k] >> 1; leg.x = c % W; leg.y = Math.floor(c / W); leg.par = way[k] & 1; leg.there = k === 0;
}

/* ---- what happens ---- */
/** The numbers of one attack roll, in `atk`: the bonus with every penalty, and the target's AC. (x, y): where the attacker stands. */
export const atk = { bonus: 0, ac: 0, pen: 0, range: 0, off: false, why: "", cover: 0 };
export function attackNumbers(i, s, t, x, y, attacks) {
  const feet = s.ranged ? gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) : 0;
  atk.pen = attackPenalty(attacks, s.agile); atk.range = s.ranged ? rangePenalty(feet, s.inc, s.max) ?? -99 : 0;
  atk.bonus = s.bonus + atk.pen + atk.range - (st.prone[i] ? 2 : 0);   /* "Prone": -2 to attack rolls */
  /* "Off-Guard": -2 AC, once however many reasons. "Prone" and "Unconscious" are off-guard to everyone; "Flanking" to the flankers' melee attacks only */
  atk.why = st.out[t] ? "unconscious" : st.prone[t] ? "prone" : !s.ranged && flanks(i, x, y, t) ? "flanked" : ""; atk.off = atk.why !== "";
  atk.ac = st.card[t].ac - (atk.off ? 2 : 0) - (st.out[t] ? 4 : 0) + (atk.cover = coverOf(i, x, y, t));   /* "Unconscious": -4 AC besides. "Cover" */
}
/** Can this Strike be made at t from (x, y)? In reach ("Reach") or in range, with line of effect. */
export function canHit(i, s, t, x, y) {
  const d = gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t], s.ranged ? 0 : s.reach); return d <= (s.ranged ? s.max : s.reach) && loe(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]);
}
const over = (i, j) => st.x[i] < st.x[j] + st.sz[j] && st.x[j] < st.x[i] + st.sz[i] && st.y[i] < st.y[j] + st.sz[j] && st.y[j] < st.y[i] + st.sz[i];
/** Whether another living creature is in any of i's squares. */
export function shared(i) { for (let j = 0; j < st.n; j++) if (j !== i && !st.dead[j] && over(i, j)) return true; return false; }
/** "Prone and Incapacitated Creatures": a prone creature can't stand up while someone else is in its space. */
export const canStand = i => st.prone[i] === 1 && !shared(i);
function setSquares(i) { const n = st.sz[i], out = st.out[i]; for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const q = (st.y[i] + v) * W + st.x[i] + u;
  if (out) { if (st.low[q] < 0 || st.rk[st.low[q]] < st.rk[i]) st.low[q] = i; } else if (st.occ[q] < 0 || !st.prone[i]) st.occ[q] = i; } }
/* i lets go of its squares; whoever else is in them holds them again */
function clearSquares(i) { const n = st.sz[i]; for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const q = (st.y[i] + v) * W + st.x[i] + u; st.occ[q] = -1; st.low[q] = -1; } for (let j = 0; j < st.n; j++) if (j !== i && !st.dead[j] && over(i, j)) setSquares(j); }
/* it fell or came round where it is */
function settle(i) { clearSquares(i); setSquares(i); st.woke[i] = st.out[i] ? 0 : 1; }
const die = i => { if (!st.side[i]) st.died++; st.dead[i] = 1; st.out[i] = 1; clearSquares(i); say(`    ${nameOf(i)} ${st.side[i] ? "dies" : "dies (dying 4, or one massive blow)"}.`); };

/** The weapon behind this Strike is still there (thrown weapons are counted, and one that is also swung is gone from the hand once thrown). */
export const inHand = (i, s) => s.pool < 0 || st.stock[i * STRIKES + s.pool] !== 0;

/** Damage lands on t. by: whose turn it is. Exported for the tests. */
export function hurt(t, n, crit, by, gentle = false) {
  if (n <= 0 || st.dead[t]) return;
  const was = up(t); if (was && st.hp[t] <= n && !st.side[t]) st.fell++; st.hp[t] = Math.max(0, st.hp[t] - n);
  if (st.side[t] === 1) { if (st.hp[t] === 0) { die(t); st.up[1]--; } return; }   /* "Hit Points, Healing, and Dying": a monster at 0 HP dies */
  if (massive(n, st.card[t].hp)) { if (was) st.up[0]--; return die(t); }
  if (st.hp[t] > 0) return;
  /* "Nonlethal Attacks": brought to 0 HP by one, it is unconscious and not dying */
  if (was && gentle) { st.up[0]--; st.out[t] = 1; st.prone[t] = 1; settle(t); moveBefore(t, by); say(`    ${nameOf(t)} is knocked out, not dying.`); return; }
  if (gentle && !st.dying[t] && !was) return;   /* already out cold: another nonlethal blow doesn't start it dying */
  if (was) { st.up[0]--; st.out[t] = 1; st.prone[t] = 1; settle(t); st.dying[t] = dyingFrom(st.wounded[t], crit); moveBefore(t, by); }   /* "Unconscious": it falls prone */
  else if (st.dying[t]) st.dying[t] = Math.min(DEAD_AT, st.dying[t] + (crit ? 2 : 1));   /* "Taking Damage While Dying" */
  else st.dying[t] = dyingFrom(st.wounded[t], crit);
  if (st.dying[t] >= DEAD_AT) { st.dying[t] = DEAD_AT; die(t); } else say(`    ${nameOf(t)} falls: dying ${st.dying[t]}${st.wounded[t] ? `, wounded ${st.wounded[t]}` : ""}.`);
}
/** "Knocked Out and Dying": the fallen one's place in the initiative order moves to just before the turn in which it fell. */
function moveBefore(t, by) {
  const o = st.order; let a = -1, b = -1; for (let k = 0; k < st.n; k++) { if (o[k] === t) a = k; if (o[k] === by) b = k; } if (a < 0 || b < 0 || a === b) return;
  if (a < b) { for (let k = a; k < b - 1; k++) o[k] = o[k + 1]; o[b - 1] = t; } else { for (let k = a; k > b; k--) o[k] = o[k - 1]; o[b] = t; if (b <= st.cur) st.cur++; }
}
/** Healing: HP back up to its most. "Dying" ends at 1 HP or more and leaves the creature "Wounded" 1, or 1 worse; it wakes, still prone. */
export function mend(t, n) {
  if (st.dead[t]) return; const was = up(t); st.hp[t] = Math.min(st.card[t].hp, st.hp[t] + n);
  if (st.dying[t]) { st.dying[t] = 0; st.wounded[t]++; } if (!was && st.hp[t] > 0) { st.out[t] = 0; settle(t); st.up[st.side[t]]++; }
}

/** Plays step k of the plan. Returns true, or false when it can't be made as things stand (the mind is asked again). Nothing is spent then. */
function act(i, k) {
  const kind = st.pk[k], a = st.pa[k], b = st.pb[k], cost = costOf(i, k), c = st.card[i]; if (cost > st.left) return false;
  if (kind === DO.STRIKE) {
    const s = c.strikes[a]; if (st.dead[b] || st.side[b] === st.side[i] || !inHand(i, s) || st.load[i * STRIKES + a] > 0 || !canHit(i, s, b, st.x[i], st.y[i])) return false;
    attackNumbers(i, s, b, st.x[i], st.y[i], st.attacks); st.pen = atk.pen;
    const face = dice.d20(), total = face + atk.bonus, deg = degreeOf(total, atk.ac, face), crit = deg === 3, n = st.attacks;
    st.left -= cost; st.attacks++; st.lastDo = kind; st.lastStrike = a; st.lastTarget = b; st.lastHit = deg >= 2; if (s.reload) st.load[i * STRIKES + a] = s.reload; if (s.thrown && s.pool >= 0) st.stock[i * STRIKES + s.pool]--;
    count(i, n === 0 ? N.a1 : n === 1 ? N.a2 : N.a3); if (s.ranged) count(i, N.ranged);
    if (rec) say(`  ${nameOf(i)} ${s.cost > 1 ? "casts" : "Strikes with"} ${s.name}${s.ranged ? ` at range (${gap(i, b)} ft)` : ""} at ${nameOf(b)}: rolls ${face} ${atk.bonus < 0 ? "-" : "+"} ${Math.abs(atk.bonus)} = ${total} against AC ${atk.ac}${notes()}: ${["critical miss", "miss", "hit", "critical hit"][deg]}.`);
    if (deg >= 2) { count(i, N.hits); if (crit) count(i, N.crits);
      const T = st.card[b], hard = crit && !T.iwr.immCrit;   /* "Immunity" to critical hits: the damage of a hit */
      const sneak = c.sneak && atk.off && !T.iwr.immPrecision, pack = c.pack && packed(i, b), m = rollStrike(dice, s, hard, sneak ? c.sneak[0] : 0, sneak ? c.sneak[1] : 0, pack ? c.pack[0] : 0, pack ? c.pack[1] : 0, amt, mask), d = throughIwr(amt, mask, m, T.iwr);
      if (rec) { let rolled = 0; for (let q = 0; q < m; q++) rolled += amt[q]; say(`    ${d} damage${d !== rolled ? ` (${rolled} before its immunities, weaknesses and resistances)` : ""}${sneak ? ", with Sneak Attack" : ""}${pack ? ", with Pack Attack" : ""}: ${nameOf(b)} ${st.hp[b]} -> ${Math.max(0, st.hp[b] - d)} HP.`); }
      if (c.discipline === "pack" && d > 0) st.focus[st.side[i]] = b;   /* whom the pack hurt last */
      hurt(b, d, crit, i, s.gentle); }
    return true;
  }
  if (kind === DO.STRIDE || kind === DO.STEP || kind === DO.CRAWL) {
    if (!!st.prone[i] !== (kind === DO.CRAWL)) return false;   /* "Prone": the only move actions are Crawl and Stand. "Crawl": 5 feet, still prone, and only when prone */
    const s0 = st.ps[k], m = st.pl[k], far = kind === DO.STRIDE ? c.squares : 1; let cost_ = 0, par = st.diag, x = st.x[i], y = st.y[i];
    if (m < 2 || st.path[s0] !== y * W + x) return false;
    for (let q = 1; q < m; q++) { const p = st.path[s0 + q], nx = p % W, ny = Math.floor(p / W), e = Math.max(Math.abs(nx - x), Math.abs(ny - y)) === 1 ? stepCost(i, x, y, nx, ny, par) : 0; if (!e) return false; cost_ += e; if (nx !== x && ny !== y) par = 1 - par; x = nx; y = ny; }
    if (cost_ > far || !standable(i, x, y) || kind !== DO.STRIDE && m !== 2) return false;
    if (rec) say(`  ${nameOf(i)} ${kind === DO.STEP ? "Steps" : kind === DO.CRAWL ? "Crawls" : "Strides"} ${cost_ * 5} ft from ${spot(i)} to [${x}, ${y}].`);
    clearSquares(i); st.x[i] = x; st.y[i] = y; setSquares(i); st.woke[i] = 0; st.diag = par; st.left--; st.lastDo = kind; count(i, kind === DO.STEP ? N.step : kind === DO.CRAWL ? N.crawl : N.stride); return true;
  }
  if (kind === DO.STAND) { if (!canStand(i)) return false; st.prone[i] = 0; st.woke[i] = 0; st.left--; st.lastDo = kind; count(i, N.stand); say(`  ${nameOf(i)} Stands up.`); return true; }
  if (kind === DO.RELOAD) { const q = i * STRIKES + a; if (!(st.load[q] > 0)) return false; st.load[q]--; st.left--; st.lastDo = kind; count(i, N.reload); say(`  ${nameOf(i)} reloads ${c.strikes[a].name}.`); return true; }
  if (kind === DO.KNOCKDOWN) {
    /* "Knockdown" (monster ability): its last action was a Strike that hit and lists it; it tries to Trip that creature, and the try neither takes nor adds to
       the multiple attack penalty. "Trip": Athletics against the target's Reflex DC; success prone; critical success 1d6 bludgeoning too; critical failure it falls itself. */
    if (st.lastDo !== DO.STRIKE || st.lastStrike !== a || st.lastTarget !== b || !st.lastHit || !up(b) || !canHit(i, c.strikes[a], b, st.x[i], st.y[i]) || !canTrip(c.rank, st.card[b].rank)) return false;
    const face = dice.d20(), dc = 10 + st.card[b].saves.reflex, deg = degreeOf(face + c.athletics, dc, face); st.left -= cost; st.lastDo = kind; count(i, N.kdTry);
    if (rec) say(`  ${nameOf(i)} tries to knock ${nameOf(b)} down: rolls ${face} + ${c.athletics} = ${face + c.athletics} against Reflex DC ${dc}: ${["critical failure, and falls prone itself", "failure", "success, prone", "critical success, prone and hurt"][deg]}.`);
    if (deg >= 2) { st.prone[b] = 1; count(i, N.kdDone); } else if (deg === 0) { st.prone[i] = 1; st.pn = k + 1; }   /* on the floor: the rest of the plan is thought through again */
    if (deg === 3) { amt[0] = dice.die(6); mask[0] = BLUDGEON; const d = throughIwr(amt, mask, 1, st.card[b].iwr); say(`    ${d} damage: ${nameOf(b)} ${st.hp[b]} -> ${Math.max(0, st.hp[b] - d)} HP.`); hurt(b, d, false, i); }
    return true;
  }
  if (kind === DO.HEAL) {   /* the stand-in healer's "Heal", two actions, 30 feet */
    const h = c.heal; if (!h || st.heals[i] <= 0 || st.dead[b] || gap(i, b) > h.range || !loe(st.x[i], st.y[i], st.sz[i], st.x[b], st.y[b], st.sz[b])) return false;
    let n = h.flat; for (let q = 0; q < h.n; q++) n += dice.die(h.d); st.heals[i]--; st.left -= 2; st.lastDo = kind; count(i, N.heal); const was = st.hp[b]; mend(b, n); say(`  ${nameOf(i)} heals ${b === i ? "itself" : nameOf(b)} for ${n}: ${was} -> ${st.hp[b]} HP${was === 0 ? ", awake and still prone" : ""}.`); return true;
  }
  return false;
}
/** "Pack Attack": at least two of the attacker's allies have the target within reach. */
function packed(i, t) { let n = 0; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && st.card[j].reach && gap(j, t, st.card[j].reach) <= st.card[j].reach) n++; return n >= 2; }
const notes = () => { const o = []; if (atk.pen) o.push(`attack penalty ${atk.pen}`); if (atk.range) o.push(`range ${atk.range}`); if (atk.why) o.push(`target off-guard: ${atk.why}`); if (atk.cover) o.push(`${atk.cover === 2 ? "standard" : "lesser"} cover`); return o.length ? ` (${o.join("; ")})` : ""; };

/** Can i strike anyone from where it stands (for the count of wasted actions)? */
function foeInReach(i) { for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) for (const s of st.card[i].strikes) if (!s.ranged && inHand(i, s) && canHit(i, s, j, st.x[i], st.y[i])) return true; return false; }

function turn(i, think, check) {
  const c = st.card[i]; st.budget = st.left = c.actions; st.attacks = 0; st.diag = 0; st.lastDo = -1; st.lastHit = false; st.turns++; count(i, N.turns);
  let asked = 0, did = 0, seenAttacks = 0;
  for (;;) {
    if (++asked > 8) return "the mind was asked more than eight times in one turn"; clearPlan(); think(i); outThen.set(st.out); if (!st.pn) break; if (check && st.side[i] === 1) check(i);
    let again = false;
    for (let k = 0; k < st.pn; k++) {
      const bad0 = refereeAct(st, i); if (bad0) return bad0;
      if (st.pk[k] === DO.STRIKE && st.out[st.pb[k]] && !outThen[st.pb[k]]) { again = true; break; }   /* its target fell since: whether to go on with the fallen is for the mind to say */
      const ok = act(i, k); if (!ok) { if (k === 0) return `the mind chose a ${DO_NAME[st.pk[0]]} the rules don't allow`; again = true; break; }
      did++; if (st.pk[k] === DO.STRIKE) { const s = c.strikes[st.pa[k]], want = seenAttacks === 0 ? 0 : seenAttacks === 1 ? (s.agile ? -4 : -5) : (s.agile ? -8 : -10); if (st.pen !== want) return `attack ${seenAttacks + 1} took a penalty of ${st.pen}, not ${want}`; seenAttacks++; }
      const bad = refereeState(st, i); if (bad) return bad;
      if (!st.up[0] || !st.up[1]) return null; if (!up(i)) return null;
      if (st.prone[i] && st.pk[k] === DO.KNOCKDOWN) { again = true; break; }
    }
    if (!again || st.left <= 0) break;
  }
  if (!did) count(i, N.idle); if (st.left > 0) { count(i, N.unused, st.left); if (foeInReach(i)) count(i, N.unusedReach, st.left); }
  return null;
}

/** Plays one fight. set: a line-up (lineup.mjs). opts: { think(i) (brains.mjs), check(i) (plancheck.mjs) or null, counts (newCounts()) or null, rec (an array the
    plain-words record goes into) or null, faces and damageFaces (dice to use instead of the seed's), rounds }.
    Out: { won: "heroes" | "monsters" | "neither", rounds, turns, broke: null or why the referee stopped it, ranDry, fell and died (how often a hero dropped, how many died) }. */
export function playFight(set, { think, check = null, counts = null, rec: r = null, faces = null, damageFaces = null, rounds = ROUNDS }) {
  rec = r; tally = counts; dice.reset(Math.imul(set.seed, 0x85EBCA6B) ^ 0x2545F491, faces, damageFaces); begin(set);
  let broke = null; const n = st.n;
  /* "Roll Initiative": Perception; on a tie the foes of the player characters go first */
  const init = set.cards.map((c, i) => { const f = dice.d20(); if (rec) say(`${st.label[i]} at ${spot(i)}: initiative ${f} + ${c.perception} = ${f + c.perception}.`); return f + c.perception; });
  const seq = init.map((_, i) => i).sort((a, b) => init[b] - init[a] || st.side[b] - st.side[a] || a - b); for (let k = 0; k < n; k++) st.order[k] = seq[k];
  for (st.round = 1; st.round <= rounds && st.up[0] && st.up[1] && !broke; st.round++) { say(`Round ${st.round}`);
    for (st.cur = 0; st.cur < n && st.up[0] && st.up[1] && !broke; st.cur++) { const i = st.order[st.cur]; if (st.dead[i]) continue;
      if (st.dying[i]) { const f = dice.d20(), was = st.dying[i]; st.dying[i] = Math.min(DEAD_AT, recovery(was, f)); say(`  ${nameOf(i)} makes a recovery check: ${f} against DC ${10 + was}: dying ${was} -> ${st.dying[i]}.`); if (st.dying[i] >= DEAD_AT) die(i); else if (!st.dying[i]) st.wounded[i]++; }   /* "Wounded": gained when dying ends */
      if (!up(i)) continue;
      if (rec) say(`${nameOf(i)}'s turn (${st.hp[i]} of ${st.card[i].hp} HP, at ${spot(i)}${st.prone[i] ? ", prone" : ""}).`);
      broke = turn(i, think, check); if (broke) say(`REFEREE: ${broke}.`); } }
  const won = broke ? "neither" : !st.up[1] ? "heroes" : !st.up[0] ? "monsters" : "neither";
  say(broke ? "The fight was stopped." : won === "neither" ? `No one had won after ${rounds} rounds.` : `The ${won} win in round ${st.round - 1}.`); const out = { won, rounds: Math.min(st.round - 1, rounds), turns: st.turns, broke, ranDry: dice.ranDry, fell: st.fell, died: st.died }; rec = null; tally = null; return out;
}
/** Lays a line-up out in the state arrays. Exported for the tests, which look at one rule at a time. */
export function begin(set) {
  const n = set.cards.length; if (n > MAX) throw new Error(`${n} creatures: ${MAX} at most`);
  st.n = n; st.seed = set.seed; st.turns = 0; st.round = 0; st.cur = 0; st.cells.set(set.map.cells); st.solid = set.map.solid; st.occ.fill(-1); st.low.fill(-1); st.focus.fill(-1); st.up.fill(0); st.card = set.cards; st.label = []; st.load.fill(0); st.stock.fill(-1); st.fell = st.died = st.maul = st.back = 0; clearPlan();
  st.attacks = st.diag = 0; st.lastDo = st.lastStrike = st.lastTarget = -1; st.lastHit = false; let e = 0, m = 0;
  for (let i = 0; i < n; i++) { const c = set.cards[i], side = c.role ? 0 : 1; if (c.strikes.length > STRIKES) throw new Error(`${c.name} has too many Strikes`);
    st.side[i] = side; st.hp[i] = c.hp; st.x[i] = set.at[i][0]; st.y[i] = set.at[i][1]; st.sz[i] = c.side; st.rk[i] = c.rank; st.woke[i] = 0; st.dying[i] = st.wounded[i] = st.prone[i] = st.out[i] = st.dead[i] = 0; st.heals[i] = c.heal?.uses ?? 0; st.who[i] = WHO.indexOf(c.role ?? c.mind); st.up[side]++; setSquares(i); c.strikes.forEach((s, k) => { if (s.pool === k) st.stock[i * STRIKES + k] = s.stock; });
    st.label.push(side ? `${c.name} (M${++m})` : `${c.name} (E${++e})`); }
}
