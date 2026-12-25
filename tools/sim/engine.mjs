/* The fight itself: one fight is one function of (line-up, map, minds, seed). The rules played are in the README. The state is flat arrays,
   used again for every fight, so a fast run makes next to no garbage; a recording (`rec`) is written only when asked for. The rules' numbers are in
   rules.mjs; what a creature chooses is in brains.mjs; what must never happen is in referee.mjs. */
import { oppositeSides } from "../../scripts/flank.mjs";   /* "Flanking": the module's own copy of PF2e's test */
import { CELLS, H, HARD, SOLID, TRUNK, W } from "./maps.mjs";
import { BIT, DEAD_AT, Dice, attackPenalty, canTrip, damageMask, degreeOf, dyingFrom, gapFt, massive, rangePenalty, recovery, rollStrike, throughIwr } from "./rules.mjs";
import { record, refereeAct, refereeState } from "./referee.mjs";
import { aimArea } from "../../scripts/area.mjs";
import { isSpared } from "../../scripts/wording.mjs";
import { AT, C, C_NAME } from "./powers.mjs";
export { AT, C, C_NAME };

export const MAX = 24, STRIKES = 24, ROUNDS = 40, EFFECTS = 512, AREAS = 8;
/* the kinds of step a mind can plan; a and b are a Strike's index and its target, a square, or a friend */
export const DO = { STRIKE: 0, STRIDE: 1, STEP: 2, STAND: 3, KNOCKDOWN: 4, RELOAD: 5, HEAL: 6, CRAWL: 7, GRAB: 8, HOLD: 9, PUSH: 10, CONSTRICT: 11, TRIP: 12, GRAPPLE: 13, SHOVE: 14, ESCAPE: 15, DEMORALIZE: 16, RAISE: 17, RETCH: 18, AREA: 19 };
export const DO_NAME = ["strike", "stride", "step", "stand", "knockdown", "reload", "heal", "crawl", "grab", "hold", "push", "constrict", "trip", "grapple", "shove", "escape", "demoralize", "raise", "retch", "area"];
/* what is counted, for each Mind and each hero's role */
export const COUNT = ["turns", "stride", "step", "stand", "first attack", "second attack", "third attack or later", "of those, ranged", "hits", "critical hits", "knockdown tried", "knockdown landed", "reload", "heal", "no action open", "actions unused", "actions unused with a foe in reach", "crawl", "grab tried", "grab landed", "hold kept", "push tried", "push landed", "constrict", "trip, grapple or shove", "of those, landed", "escape tried", "escaped", "demoralize", "foe frightened by it", "shield raised", "shield block", "reactive strike", "of those, hit", "retch", "area power", "foes caught by it", "action lost"];
export const WHO = ["mindless", "animal", "simple", "cunning", "tactician", "front-liner", "healer", "caster", "skirmisher"];
const N = Object.fromEntries(["turns", "stride", "step", "stand", "a1", "a2", "a3", "ranged", "hits", "crits", "kdTry", "kdDone", "reload", "heal", "idle", "unused", "unusedReach", "crawl", "grabTry", "grabDone", "hold", "pushTry", "pushDone", "constrict", "manTry", "manDone", "escTry", "escDone", "demo", "demoDone", "raise", "block", "react", "reactHit", "retch", "area", "caught", "lost"].map((k, i) => [k, i]));
export const newCounts = () => new Int32Array(WHO.length * COUNT.length);

/** An aim is one number: y * 32 + x of the square a cone or line points at, or of a burst's corner. */
export const AIM = 32;
const i8 = n => new Int8Array(n), i16 = n => new Int16Array(n), i32 = n => new Int32Array(n);
/** The fight's state. One fight at a time in a process. */
export const st = {
  creatureCover: false, n: 0, round: 0, turns: 0, seed: 0, card: [], label: [], cells: new Uint8Array(CELLS), solid: false, occ: i8(CELLS), low: i8(CELLS), focus: i32(2), mark: i32(2) /* whom a side's tacticians have agreed on */, up: i32(2),
  /* occ: who is awake in a square; low: the biggest one lying unconscious in it (the dead hold no square). woke: came round where it fell and has not left that square or stood up */
  side: i8(MAX), rk: i8(MAX), woke: i8(MAX), hp: i16(MAX), x: i16(MAX), y: i16(MAX), sz: i8(MAX), dying: i8(MAX), wounded: i8(MAX), prone: i8(MAX), out: i8(MAX), dead: i8(MAX), heals: i8(MAX), who: i8(MAX), load: i8(MAX * STRIKES), stock: i8(MAX * STRIKES) /* thrown weapons left, by the Strike that holds the count; -1: no limit */, order: i32(MAX), cur: 0,
  /* the turn being played */
  left: 0, budget: 0, attacks: 0, diag: 0, fell: 0, died: 0, maul: 0, back: 0, shun: null /* squares a way may end in but not go on from (brains.mjs) */, lastDo: -1, lastStrike: -1, lastTarget: -1, lastHit: false, pen: 0,
  /* the plan being played: kind, a, b, and for a move where its squares are in `path` */
  pn: 0, pk: i32(12), pa: i32(12), pb: i32(12), ps: i32(12), pl: i32(12), path: i16(4 * CELLS), pathN: 0,
  /* tier 2. cv: the value of each condition on each creature (condition * MAX + creature), the highest of the effects behind it; mx: its most HP now ("Drained" lowers it) */
  cv: i8(C_NAME.length * MAX), mx: i16(MAX), efN: 0, efWho: i8(EFFECTS), efKind: i8(EFFECTS), efVal: i8(EFFECTS), efSrc: i8(EFFECTS), efLeft: i16(EFFECTS), efAt: i8(EFFECTS), efDc: i8(EFFECTS), efEnd: i32(EFFECTS), pers: Array.from({ length: MAX }, () => []),
  /* holds: hold[victim * MAX + holder] 1 grabbed, 2 restrained; for how many more ends of the holder's turns; by which Strike. held: the worst on each victim; holds: how many it has hold of */
  hold: i8(MAX * MAX), holdLeft: i8(MAX * MAX), holdBy: i8(MAX * MAX), held: i8(MAX), holds: i8(MAX),
  react: i8(MAX), raised: i8(MAX), shHp: i16(MAX), seen: i8(MAX) /* has been seen to use Reactive Strike */, noEsc: i8(MAX), demo: i8(MAX * MAX), areaAt: i32(MAX * AREAS), immune: new Map(), reactors: i32(2)
};
const outThen = i8(MAX);   /* who lay unconscious when the plan being played was made */
const dice = new Dice(), amt = i32(8), mask = i32(8), BLUDGEON = damageMask("bludgeoning"), PHYSICAL = damageMask("bludgeoning") & ~damageMask("fire") & ~BIT.bludgeoning;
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
const POINTS = [.5, .5, .2, .2, .8, .2, .2, .8, .8, .8];
export function loe(ax, ay, as, bx, by, bs) {
  if (!st.solid) return true;
  const x0 = Math.min(ax, bx), y0 = Math.min(ay, by), x1 = Math.max(ax + as, bx + bs) - 1, y1 = Math.max(ay + as, by + bs) - 1; let any = false;
  for (let y = y0; y <= y1 && !any; y++) for (let x = x0; x <= x1; x++) if (st.cells[y * W + x] === SOLID) { any = true; break; }
  if (!any) return true;
  if (clear(ax + as / 2, ay + as / 2, bx + bs / 2, by + bs / 2, x0, y0, x1, y1)) return true;
  for (let i = 0; i < as * as; i++) for (let j = 0; j < bs * bs; j++) for (let p = 0; p < 10; p += 2) for (let q = 0; q < 10; q += 2)
    if (clear(ax + i % as + POINTS[p], ay + Math.floor(i / as) + POINTS[p + 1], bx + j % bs + POINTS[q], by + Math.floor(j / bs) + POINTS[q + 1], x0, y0, x1, y1)) return true;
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
      blocked ground (a wall's square or a trunk's): the line touches the closed 5-foot square; its edge or a corner is enough ("grazes"). Within the attacker's reach (its longest melee Strike's, 5 feet at least) it has to run through the inside
      a creature: none, as in Foundry, where PF2e gives none by itself. With the option `creatureCover`: the line runs through the inside of its space; along an edge or over a corner is not enough. The fallen give none, nor does anyone who shares the attacker's or the target's space
    A target with no line of effect at all can't be attacked (`loe`), so greater cover never comes up. */
export function coverOf(i, x, y, t) {
  const n = st.sz[i], m = st.sz[t], bx = st.x[t], by = st.y[t], px = x + n / 2, py = y + n / 2, qx = bx + m / 2, qy = by + m / 2;
  const x0 = Math.max(0, Math.ceil(Math.min(px, qx)) - 1), x1 = Math.min(W - 1, Math.floor(Math.max(px, qx))), y0 = Math.max(0, Math.ceil(Math.min(py, qy)) - 1), y1 = Math.min(H - 1, Math.floor(Math.max(py, qy)));
  const long = Math.max(5, st.card[i].reach), least = gapFt(x, y, n, bx, by, m, long) <= long ? 1e-9 : -1e-9;
  for (let v = y0; v <= y1; v++) for (let u = x0; u <= x1; u++) if (st.cells[v * W + u] >= TRUNK && inLine(px, py, qx, qy, u, v, 1) >= least) return 2;
  let best = 0; if (!st.creatureCover) return 0;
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
  dist.fill(32767); fillN.fill(0); const { cells, occ, low, side, rk, shun } = st, mine = side[i], small = st.sz[i] === 1, walls = st.solid;
  const s0 = (sy * W + sx) * 2 + par; dist[s0] = 0; prev[s0] = -1; bucket[0][fillN[0]++] = s0; let open = 1;
  for (let c = 0; open > 0 && c <= most; c++) { const b = bucket[c & 3], m = fillN[c & 3];
    for (let k = 0; k < m; k++) { const s = b[k]; open--; if (dist[s] !== c || dist[s ^ 1] < c) continue;   /* the same square cheaper with the other parity is never worse later: parity is worth one square at most */
      const q = s >> 1, p = s & 1, x = q % W, y = (q - x) / W;
      if (goal && meets(i, x, y, goal, t, feet) && standable(i, x, y) && (!st.back || foeGap(i, x, y) >= st.back)) return s; if (shun !== null && c > 0 && shun[q]) continue;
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
export const costOf = (i, k) => st.pk[k] === DO.STRIKE ? st.card[i].strikes[st.pa[k]].cost : st.pk[k] === DO.HEAL ? 2 : st.pk[k] === DO.KNOCKDOWN || st.pk[k] === DO.GRAB || st.pk[k] === DO.PUSH ? (followed(st.card[i].strikes[st.pa[k]], st.pk[k]) === 2 ? 0 : 1) : st.pk[k] === DO.AREA ? st.card[i].areas[st.pa[k]]?.cost ?? 1 : st.pk[k] === DO.CONSTRICT ? st.card[i].constrict?.cost ?? 1 : 1;
const way = i16(CELLS * 2);
/** Writes the way to a flooded state into the plan as moves, each no longer than its Speed and ending where it may stand; at most `most` of them.
    Out: { x, y, used, there } in `leg`: where that leaves it, the actions taken, and whether it got all the way. fits(x, y): only places it says yes to will do to end a move on. */
export const leg = { x: 0, y: 0, par: 0, used: 0, there: false };
const unroll = state => { let n = 0; for (let s = state; s >= 0; s = prev[s]) way[n++] = s; return n - 1; };   /* way is last first */
/* from place k of the way, the farthest one its next move can end on */
function farthest(i, k, fits) { let e = k; for (let q = k - 1; q >= 0 && dist[way[q]] - dist[way[k]] <= st.card[i].squares; q--) { const c = way[q] >> 1; const u = c % W, v = Math.floor(c / W); if (standable(i, u, v) && (!fits || fits(u, v))) e = q; } return e; }
/** How many moves that way takes as `putWay` lays it (a friend or a Speed cut short can make it more than its squares say); 99: it can't get there. Call straight after the flood. */
export function movesTo(i, state) { let k = unroll(state), n = 0; while (k > 0) { const e = farthest(i, k, null); if (e === k) return 99; k = e; n++; } return n; }
export function putWay(i, state, most, fits = null) {
  let k = unroll(state); leg.used = 0;
  while (k > 0 && leg.used < most) {
    const e = farthest(i, k, fits); if (e === k) break;
    const c = way[e] >> 1, start = st.pathN; for (let q = k; q >= e; q--) st.path[st.pathN++] = way[q] >> 1;
    /* "Step": 5 feet, never into difficult ground, and never as a diagonal that counts 10 */
    put(k - e === 1 && dist[way[e]] - dist[way[k]] === 1 ? DO.STEP : DO.STRIDE, c % W, Math.floor(c / W)); st.ps[st.pn - 1] = start; st.pl[st.pn - 1] = st.pathN - start; k = e; leg.used++;
  }
  const c = way[k] >> 1; leg.x = c % W; leg.y = Math.floor(c / W); leg.par = way[k] & 1; leg.there = k === 0;
}

/* ---- conditions ---- */
/** Off-guard for whatever reason but flanking. "Status penalties" don't add up: the worst of frightened, sickened and one more that fits what is rolled. */
export const pen = (i, k = -1) => Math.max(st.cv[C.FRIGHTENED * MAX + i], st.cv[C.SICKENED * MAX + i], k < 0 ? 0 : st.cv[k * MAX + i]);
export const has = (i, k) => st.cv[k * MAX + i];
const broken = i => !st.card[i].shield || st.shHp[i] <= st.card[i].shield.bt;   /* "Broken Threshold" */
export const canRaise = i => !!st.card[i].shield && !st.raised[i] && !broken(i);
/** It can take no move action: grabbed, restrained or immobilized. */
export const stuck = i => st.held[i] > 0 || st.cv[C.IMMOBILIZED * MAX + i] > 0;
const SAVE_ILL = { fortitude: C.DRAINED, reflex: C.CLUMSY, will: C.STUPEFIED };
/** A saving throw's modifier now, and 10 more is the DC ("Fortitude DC"). "Unconscious": -4 to Reflex. */
export const saveMod = (i, k) => st.card[i].saves[k] - Math.max(pen(i, SAVE_ILL[k]), k === "reflex" && st.out[i] ? 4 : 0);
const athletics = i => st.card[i].athletics - pen(i, C.ENFEEBLED), holdDc = g => 10 + athletics(g);
const recount = (i, k) => { let v = 0; for (let e = 0; e < st.efN; e++) if (st.efWho[e] === i && st.efKind[e] === k && st.efVal[e] > v) v = st.efVal[e]; st.cv[k * MAX + i] = v; };
/** Puts a condition on t. src: whose effect; left and at: how long (AT in powers.mjs); left 0: until it ends by its own rule. dc: to Retch or Escape against.
    "Redundant Conditions": of two of a kind only the higher value counts; those that end by themselves are kept as one. */
export function give(t, k, v, { src = -1, left = 0, at = AT.MAKER, dc = 0 } = {}) {
  if (st.dead[t] || v <= 0 || st.card[t].immune?.has(C_NAME[k])) return false; if (st.efN >= EFFECTS) throw new Error("too many effects at once"); record.given(t, k, v, src, left, at);
  if (k === C.DRAINED && v > has(t, k)) {   /* "Drained": lose level x value HP, and as much off the most; an increase takes only the difference. Not damage */
    const lose = Math.max(1, st.card[t].level) * (v - has(t, k)); st.mx[t] = Math.max(1, st.mx[t] - lose); if (st.hp[t] > lose) st.hp[t] -= lose; else hurt(t, st.hp[t], false, st.order[st.cur]); if (st.dead[t]) return true; }
  if (!left) for (let e = 0; e < st.efN; e++) if (st.efWho[e] === t && st.efKind[e] === k && !st.efLeft[e]) { if (v > st.efVal[e]) { st.efVal[e] = v; st.efDc[e] = dc; } recount(t, k); return true; }
  const e = st.efN++; st.efWho[e] = t; st.efKind[e] = k; st.efVal[e] = v; st.efSrc[e] = src; st.efLeft[e] = left; st.efAt[e] = at; st.efDc[e] = dc; st.efEnd[e] = left ? st.round + left : 1e9; recount(t, k); return true;
}
function drop(e) { const t = st.efWho[e], k = st.efKind[e], z = --st.efN; for (const a of [st.efWho, st.efKind, st.efVal, st.efSrc, st.efLeft, st.efAt, st.efDc, st.efEnd]) a[e] = a[z]; recount(t, k); if (rec && !st.dead[t] && !has(t, k)) say(`  ${nameOf(t)} is no longer ${C_NAME[k]}.`); }
/* the lengths that are counted at this moment of i's slot */
function tick(i, at) { for (let e = st.efN - 1; e >= 0; e--) if (st.efLeft[e] && st.efAt[e] === at && (at === AT.MAKER ? st.efSrc[e] : st.efWho[e]) === i && --st.efLeft[e] <= 0) drop(e); }
function lower(i, k, by) { for (let e = st.efN - 1; e >= 0; e--) if (st.efWho[e] === i && st.efKind[e] === k && (st.efVal[e] -= by) <= 0) drop(e); recount(i, k); }
/** "Persistent Damage": of two of one type only the higher counts. times: half or double by a basic save or a critical hit. */
export function burn(t, p, times = 1) {
  if (st.dead[t] || st.card[t].immune?.has(p.type)) return; const mean = q => (q.n * (q.d + 1) / 2 + q.flat) * q.times, one = { ...p, times }, list = st.pers[t], k = list.findIndex(q => q.type === p.type); record.burning(t, p.type, p, times); if (k < 0) list.push(one); else if (mean(one) > mean(list[k])) list[k] = one; else return;
  say(`    ${nameOf(t)} takes persistent ${p.type} damage (${p.n ? `${p.n}d${p.d}` : ""}${p.flat ? `${p.n ? "+" : ""}${p.flat}` : ""}${times === 1 ? "" : `, times ${times}`}).`);
}
/** "Grabbed" and "Restrained": g has hold of v with Strike a, to the end of g's next turn. */
export function grab(g, a, v, level) { record.grabbed(st, g, v, level); const q = v * MAX + g; if (!st.hold[q]) st.holds[g]++; st.hold[q] = level; st.holdLeft[q] = 2; st.holdBy[q] = a; worst(v); }
const worst = v => { let m = 0; for (let g = 0; g < st.n; g++) m = Math.max(m, st.hold[v * MAX + g]); st.held[v] = m; };
export function letGo(g, v) { const q = v * MAX + g; if (!st.hold[q]) return; st.hold[q] = 0; st.holdLeft[q] = 0; st.holds[g]--; worst(v); say(`  ${nameOf(g)} no longer holds ${nameOf(v)}.`); }
/* it moved, fell or was moved: whoever it held, and whoever held it, let go */
function freeAll(i, both) { if (st.holds[i]) for (let v = 0; v < st.n; v++) letGo(i, v); if (both && st.held[i]) for (let g = 0; g < st.n; g++) letGo(g, i); }
/** Who is holding v: the first of them, or -1. */
export const holderOf = v => { if (st.held[v]) for (let g = 0; g < st.n; g++) if (st.hold[v * MAX + g]) return g; return -1; };

/* ---- areas ---- */
export const areaReady = (i, k) => st.areaAt[i * AREAS + k] <= st.round;
/* directions in whole numbers, so every machine agrees on them. WAYS: the eight ways, by eighths of a turn. LINE: every 5 degrees, in millionths. The numbers below are twice the squares, because a square's middle lies on a half */
const WAYS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], UNIT = 1e6, LINE = Array.from({ length: 72 }, (_, k) => [Math.round(Math.cos(k * Math.PI / 36) * UNIT), Math.round(Math.sin(k * Math.PI / 36) * UNIT)]), turnOf = (rotation, step) => { const n = 360 / step; return (Math.round(rotation / step) % n + n) % n; };
/** The nearest of the eight ways to (dx, dy), whole numbers: diagonal when the short side is over tan 22.5 (the root of 2, less 1) of the long one, which is (short + long) squared over twice long squared. */
export const way8 = (dx, dy) => { const a = Math.abs(dx), b = Math.abs(dy), long = Math.max(a, b), diag = (a + b) ** 2 > 2 * long * long; return [diag || a > b ? Math.sign(dx) : 0, diag || b > a ? Math.sign(dy) : 0]; };
const immuneKey = (t, i, k) => (st.card[i].areas[k].shared ? `${t}|${st.card[i].areas[k].name}` : (t * MAX + i) * AREAS + k);
export const caughtIds = []; const meBox = { square: [0, 0], size: 1 }, got = { foes: 0, friends: 0, fallen: 0, immuneFriends: 0 };
/** Whom area power k of i, standing at (x, y), catches with this aim: { foes: standing foes it would do something to, friends: friends (itself too) it doesn't spare, fallen: foes on the floor }, and everyone in `caughtIds`.
    The aim is the module's own (`aimArea`). A square is in when its middle is, as Foundry places PF2e's templates, with line of effect to it from the area's start. */
export function caught(i, k, aim, x, y) {
  const a = st.card[i].areas[k], step = a.type === "emanation" ? {} : a.type === "burst" ? { at: [aim % AIM, Math.floor(aim / AIM)] } : { toward: [aim % AIM, Math.floor(aim / AIM)] }; caughtIds.length = 0; got.foes = got.friends = got.fallen = got.immuneFriends = 0;
  meBox.square[0] = x; meBox.square[1] = y; meBox.size = st.sz[i]; const r = aimArea(a, step, meBox); if (!r.ok) return got; const m = r.aim, from = m.from, far = 2 * a.size / 5, s = st.sz[i], mx = 2 * x + s, my = 2 * y + s, [ux, uy] = a.type === "line" ? LINE[turnOf(m.rotation, 5)] : a.type === "cone" ? WAYS[turnOf(m.rotation, 45)] : [0, 0], most = Math.max(Math.abs(ux), Math.abs(uy));
  const ox = a.type === "burst" ? 2 * m.origin[0] : mx + ux * s, oy = a.type === "burst" ? 2 * m.origin[1] : my + uy * s;   /* where a burst or a cone starts */
  for (let t = 0; t < st.n; t++) { if (st.dead[t] || t === i && a.type !== "burst") continue; const tx = t === i ? x : st.x[t], ty = t === i ? y : st.y[t], n = st.sz[t]; let hit = false;
    for (let q = 0; q < n * n && !hit; q++) { const cx = 2 * (tx + q % n) + 1, cy = 2 * (ty + Math.floor(q / n)) + 1; let inside;
      if (a.type === "emanation") { const dx = Math.max(2 * x - cx, cx - 2 * (x + s), 0), dy = Math.max(2 * y - cy, cy - 2 * (y + s), 0); inside = dx * dx + dy * dy <= far * far; }
      else if (a.type === "line") {   /* it starts where a ray from the middle leaves the space, s / 2 / (most / UNIT) along; both sides below are multiplied by 2 x UNIT x most */
        const l = ((cx - mx) * ux + (cy - my) * uy) * most, start = s * UNIT * UNIT; inside = l >= start && l <= start + far * UNIT * most && Math.abs((cy - my) * ux - (cx - mx) * uy) <= UNIT; }
      else { const dx = cx - ox, dy = cy - oy; inside = dx * dx + dy * dy <= far * far && (a.type === "burst" || (ux && uy ? dx * ux >= 0 && dy * uy >= 0 : Math.abs(dx * uy - dy * ux) <= dx * ux + dy * uy)); }   /* a cone: 45 degrees to either side */
      hit = inside && open(from[0], from[1], cx / 2, cy / 2); }
    if (!hit || isSpared(a.spares, { ally: st.side[t] === st.side[i], self: t === i, undead: st.card[t].undead, notLiving: st.card[t].construct, traits: st.card[t].traits, name: st.card[t].name })) continue;
    if (unmoved(t, i, k)) { if (st.side[t] === st.side[i]) got.immuneFriends++; continue; } caughtIds.push(t); if (st.side[t] === st.side[i]) got.friends++; else if (up(t)) got.foes++; else got.fallen++; }
  return got;
}
/* immune to it: by its traits ("Immunity"), or for a while because it has had it before */
const unmoved = (t, i, k) => { const a = st.card[i].areas[k], im = st.card[t].immune; if (im?.size) for (const w of a.traits) if (im.has(w)) return true; return a.immune > 0 && st.immune.size > 0 && (st.immune.get(immuneKey(t, i, k)) ?? 0) > st.round; };
const open = (px, py, qx, qy) => !st.solid || clear(px, py, qx, qy, Math.max(0, Math.floor(Math.min(px, qx)) - 1), Math.max(0, Math.floor(Math.min(py, qy)) - 1), Math.min(W - 1, Math.floor(Math.max(px, qx))), Math.min(H - 1, Math.floor(Math.max(py, qy))));
/** May a burst's corner be chosen: in range (as the module measures it: the nearest of the four squares round it) and with line of effect to it. */
export function cornerOk(i, k, aim, x, y) {
  const a = st.card[i].areas[k], cx = aim % AIM, cy = Math.floor(aim / AIM); if (cx > W || cy > H) return false; let d = 1e9; for (const [u, v] of [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]]) d = Math.min(d, gapFt(x, y, st.sz[i], u, v, 1));
  const mx = x + st.sz[i] / 2, my = y + st.sz[i] / 2, l = Math.hypot(mx - cx, my - cy) || 1; return d <= a.range && open(mx, my, cx + (mx - cx) / l * 1e-3, cy + (my - cy) / l * 1e-3);
}
/* "Cover": standard cover gives +2 to Reflex saves against areas: something solid or a trunk between where the area starts and the middle of the creature */
function areaCover(ox, oy, t) { const qx = st.x[t] + st.sz[t] / 2, qy = st.y[t] + st.sz[t] / 2;
  for (let v = Math.max(0, Math.ceil(Math.min(oy, qy)) - 1); v <= Math.min(H - 1, Math.floor(Math.max(oy, qy))); v++) for (let u = Math.max(0, Math.ceil(Math.min(ox, qx)) - 1); u <= Math.min(W - 1, Math.floor(Math.max(ox, qx))); u++) if (st.cells[v * W + u] >= TRUNK && inLine(ox, oy, qx, qy, u, v, 1) >= -1e-9) return 2; return 0; }

/* ---- what happens ---- */
/** The numbers of one attack roll, in `atk`: the bonus with every penalty, and the target's AC. (x, y): where the attacker stands. */
export const atk = { bonus: 0, ac: 0, pen: 0, range: 0, off: false, why: "", cover: 0, shield: 0, ill: 0 };
export function attackNumbers(i, s, t, x, y, attacks) {
  const feet = s.ranged ? gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) : 0;
  atk.pen = attackPenalty(attacks, s.agile); atk.range = s.ranged ? rangePenalty(feet, s.inc, s.max) ?? -99 : 0;
  atk.bonus = s.bonus + atk.pen + atk.range - (st.prone[i] ? 2 : 0) - (atk.ill = pen(i, s.attr === "str" ? C.ENFEEBLED : s.attr === "dex" ? C.CLUMSY : C.STUPEFIED));   /* "Prone": -2 to attack rolls */
  /* "Off-Guard": -2 AC, once however many reasons. "Prone" and "Unconscious" are off-guard to everyone; "Flanking" to the flankers' melee attacks only */
  atk.why = st.out[t] ? "unconscious" : st.prone[t] ? "prone" : st.held[t] ? "grabbed" : st.cv[C.OFFGUARD * MAX + t] ? "for now" : !s.ranged && flanks(i, x, y, t) ? "flanked" : ""; atk.off = atk.why !== "";
  /* "Unconscious": -4 AC besides, a status penalty like the conditions', so only the worst counts. "Cover" and a raised shield are both circumstance bonuses: the better one */
  atk.shield = st.raised[t] && !broken(t) ? st.card[t].shield.ac : 0; atk.cover = coverOf(i, x, y, t); atk.ac = st.card[t].ac - (atk.off ? 2 : 0) - Math.max(st.out[t] ? 4 : 0, pen(t, C.CLUMSY)) + Math.max(atk.cover, atk.shield);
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
const die = i => { if (!st.side[i]) st.died++; st.dead[i] = 1; st.out[i] = 1; freeAll(i, true); for (let e = st.efN - 1; e >= 0; e--) if (st.efWho[e] === i) drop(e); st.pers[i].length = 0; clearSquares(i); say(`    ${nameOf(i)} ${st.side[i] ? "dies" : "dies (dying 4, or one massive blow)"}.`); };

/** The weapon behind this Strike is still there (thrown weapons are counted, and one that is also swung is gone from the hand once thrown). */
export const inHand = (i, s) => s.pool < 0 || st.stock[i * STRIKES + s.pool] !== 0;

/** Damage lands on t. by: whose turn it is. Exported for the tests. */
export function hurt(t, n, crit, by, gentle = false) {
  if (n <= 0 || st.dead[t]) return;
  const was = up(t); if (was && st.hp[t] <= n && !st.side[t]) st.fell++; st.hp[t] = Math.max(0, st.hp[t] - n);
  if (st.side[t] === 1) { if (st.hp[t] === 0) { die(t); st.up[1]--; } return; }   /* "Hit Points, Healing, and Dying": a monster at 0 HP dies */
  if (massive(n, st.mx[t])) { if (was) st.up[0]--; return die(t); }
  if (st.hp[t] > 0) return;
  /* "Nonlethal Attacks": brought to 0 HP by one, it is unconscious and not dying */
  if (was) { freeAll(t, false); st.raised[t] = 0; }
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
  if (st.dead[t]) return; const was = up(t); st.hp[t] = Math.min(st.mx[t], st.hp[t] + n); if (st.hp[t] === st.mx[t]) { record.whole(t); st.pers[t] = st.pers[t].filter(p => p.type !== "bleed"); }   /* "Persistent bleed" ends at full HP */
 
  if (st.dying[t]) { st.dying[t] = 0; st.wounded[t]++; } if (!was && st.hp[t] > 0) { st.out[t] = 0; settle(t); st.up[st.side[t]]++; }
}

/** One attack roll and what it does: the Strike itself, or a Reactive Strike (reacting). n: attacks made this turn. Returns the degree of success. */
function swing(i, s, b, n, reacting) {
  const c = st.card[i]; attackNumbers(i, s, b, st.x[i], st.y[i], n);
  const face = dice.d20(), total = face + atk.bonus, deg = degreeOf(total, atk.ac, face), crit = deg === 3;
  if (rec) say(`  ${nameOf(i)}${reacting ? `'s Reactive Strike with ${s.name}` : ` ${s.cost > 1 ? "casts" : "Strikes with"} ${s.name}`}${s.ranged ? ` at range (${gap(i, b)} ft)` : ""} at ${nameOf(b)}: rolls ${face} ${atk.bonus < 0 ? "-" : "+"} ${Math.abs(atk.bonus)} = ${total} against AC ${atk.ac}${notes()}: ${["critical miss", "miss", "hit", "critical hit"][deg]}.`);
  if (deg < 2) return deg;
  const T = st.card[b], hard = crit && !T.iwr.immCrit;   /* "Immunity" to critical hits: the damage of a hit */
  const less = s.attr === "cast" || s.dexDamage || s.ranged && !s.thrown ? 0 : has(i, C.ENFEEBLED);   /* "Enfeebled": Strength-based damage rolls too */
  const sneak = c.sneak && atk.off && !T.iwr.immPrecision, pack = c.pack && packed(i, b), m = rollStrike(dice, s, hard, sneak ? c.sneak[0] : 0, sneak ? c.sneak[1] : 0, pack ? c.pack[0] : 0, pack ? c.pack[1] : 0, amt, mask, less); let phys = false; for (let q = 0; q < m; q++) if (mask[q] & PHYSICAL) phys = true;
  const full = throughIwr(amt, mask, m, T.iwr), d = phys ? block(b, full) : full;   /* "Shield Block" comes before the damage is taken */
  if (rec) { let rolled = 0; for (let q = 0; q < m; q++) rolled += amt[q]; say(`    ${d} damage${full !== rolled ? ` (${rolled} before its immunities, weaknesses and resistances)` : ""}${sneak ? ", with Sneak Attack" : ""}${pack ? ", with Pack Attack" : ""}${d < full ? `, ${full - d} stopped by the shield` : ""}: ${nameOf(b)} ${st.hp[b]} -> ${Math.max(0, st.hp[b] - d)} HP.`); }
  if (c.discipline === "pack" && d > 0) st.focus[st.side[i]] = b;   /* whom the pack hurt last */
  hurt(b, d, crit, st.order[st.cur], s.gentle); for (const p of s.pers) burn(b, p, hard ? 2 : 1); return deg;
}
/** "Shield Block": the raised shield takes its Hardness off a physical blow; the shield and its bearer both take the rest. Its bearer blocks unless that would break the shield, and even then when it keeps it standing. */
function block(t, d) {
  const c = st.card[t]; if (!c.block || !st.raised[t] || !st.react[t] || d <= 0 || !up(t) || broken(t) || has(t, C.STUNNED)) return d; const rest = Math.max(0, d - c.shield.hardness), after = Math.max(0, st.shHp[t] - rest);
  if (after <= c.shield.bt && !(d >= st.hp[t] && rest < st.hp[t])) return d; record.reacted(t); st.react[t] = 0; st.shHp[t] = after; count(t, N.block); say(`    ${nameOf(t)} blocks with its shield (the shield has ${after} HP left${after <= c.shield.bt ? ", broken" : ""}).`); return rest;
}
/* what stops an action before it starts. "Restrained": no attack or manipulate actions but Escape. "Fleeing": it must spend its actions getting away */
const bars = (i, attack, manip) => has(i, C.FLEEING) > 0 || (attack || manip) && st.held[i] === 2;
const ON = { MOVE: 1, MANIPULATE: 2, SHOOT: 3 };
/** "Reactive Strike": every foe of i with the reaction left and i in its reach takes it (they always do). No attack penalty counts or is added. Returns true when a critical hit disrupts i's manipulate action. */
function provoke(i, on) {
  let lost = false; if (!st.reactors[1 - st.side[i]]) return false;
  for (let j = 0; j < st.n && up(i); j++) { if (st.side[j] === st.side[i] || !st.react[j] || !st.card[j].reactive || !up(j) || has(j, C.STUNNED) || st.held[j] === 2 || has(j, C.FLEEING)) continue;
    let s = null; for (const k of st.card[j].reactive) { const q = st.card[j].strikes[k]; if (inHand(j, q) && !(st.load[j * STRIKES + k] > 0) && canHit(j, q, i, st.x[j], st.y[j]) && (!s || q.avg > s.avg)) s = q; } if (!s) continue;
    record.reacted(j); st.react[j] = 0; st.seen[j] = 1; count(j, N.react); const deg = swing(j, s, i, 0, true); if (deg >= 2) count(j, N.reactHit); if (deg === 3 && on === ON.MANIPULATE) { lost = true; say(`    The blow disrupts what ${nameOf(i)} was doing.`); } }
  return lost;
}
/** Does i's action come to nothing? Reactions to it first, then "Grabbed" (a manipulate action needs a DC 5 flat check) and "Stupefied" (a spell needs one against 5 + its value). */
function foils(i, manip, shoots, spell) {
  let lost = manip || shoots ? provoke(i, manip ? ON.MANIPULATE : ON.SHOOT) : false; if (!up(i)) return true;
  if (!lost && manip && st.held[i]) { const f = dice.d20(); if (f < 5) lost = true; say(`  ${nameOf(i)}, held, needs a flat 5 for it: ${f}.`); }
  if (!lost && spell && has(i, C.STUPEFIED)) { const f = dice.d20(), dc = 5 + has(i, C.STUPEFIED); if (f < dc) lost = true; say(`  ${nameOf(i)}, stupefied, needs a flat ${dc} to cast: ${f}.`); }
  if (lost) { count(i, N.lost); say(`  ${nameOf(i)}'s action is lost.`); } return lost;
}
/** Forced movement ("Push", "Shove"): straight away from (fx, fy), up to so many feet, as far as there is room. It sets off no reactions. Someone held by another than the pusher only comes away if the push beats the holder's Fortitude DC. mod: the pusher's check modifier. */
function shove(by, t, feet, fx, fy, mod) {
  for (let g = 0; g < st.n; g++) if (g !== by && st.hold[t * MAX + g]) { const f = dice.d20(), dc = 10 + saveMod(g, "fortitude"); if (degreeOf(f + mod, dc, f) < 2) { say(`    ${nameOf(g)} keeps hold of ${nameOf(t)}.`); return false; } }
  if (has(t, C.IMMOBILIZED)) return false;
  const dx = 2 * st.x[t] + st.sz[t] - 2 * fx, dy = 2 * st.y[t] + st.sz[t] - 2 * fy, [ux, uy] = way8(dx, dy); let left = feet / 5, par = 0, x = st.x[t], y = st.y[t], n = 0; if (!dx && !dy) return false; clearSquares(t);
  for (;;) { const e = ux && uy ? 1 + par : 1; if (e > left || !standable(t, x + ux, y + uy) || !stepCost(t, x, y, x + ux, y + uy, 0)) break; x += ux; y += uy; left -= e; if (ux && uy) par = 1 - par; n++; }
  st.x[t] = x; st.y[t] = y; if (n && !st.out[t]) st.woke[t] = 0; setSquares(t); if (n) { say(`    ${nameOf(t)} is pushed to ${spot(t)}.`); freeAll(t, true); } return n > 0;
}
/* the tries that are Athletics against a DC: what a Strike lets it follow with, and the actions anyone has */
const MOVES = { [DO.KNOCKDOWN]: ["reflex", "tries to knock", "down"], [DO.GRAB]: ["fortitude", "tries to grab", ""], [DO.PUSH]: ["fortitude", "tries to push", ""], [DO.TRIP]: ["reflex", "tries to trip", ""], [DO.GRAPPLE]: ["fortitude", "tries to grapple", ""], [DO.SHOVE]: ["fortitude", "tries to shove", ""] };
export const followed = (s, kind) => kind === DO.KNOCKDOWN ? s.knock : kind === DO.GRAB ? s.grab : s.push;
export const canHold = (i, t) => canTrip(st.card[i].rank, st.card[t].rank) && !st.card[t].immune?.has("grabbed");
function tryIt(i, k, kind, a, b, cost) {
  const c = st.card[i], after = kind === DO.KNOCKDOWN || kind === DO.GRAB || kind === DO.PUSH; if (st.side[b] === st.side[i] || !up(b) || !canTrip(c.rank, st.card[b].rank) || bars(i, true, false)) return false;
  /* the follow-ups: straight after a Strike that hit and lists it; the try neither takes nor adds to the multiple attack penalty. The others are attacks like any other, in 5 feet's reach */
  if (after ? st.lastDo !== DO.STRIKE || st.lastStrike !== a || st.lastTarget !== b || !st.lastHit || !followed(c.strikes[a], kind) || !canHit(i, c.strikes[a], b, st.x[i], st.y[i]) : gap(i, b, 5) > 5 || !loe(st.x[i], st.y[i], st.sz[i], st.x[b], st.y[b], st.sz[b])) return false;
  const [save, word, tail] = MOVES[kind], down = save === "reflex", grips = kind === DO.GRAB || kind === DO.GRAPPLE; if (down ? st.card[b].immune?.has("prone") : grips && !canHold(i, b)) return false;
  if (!after) { st.pen = attackPenalty(st.attacks, false); st.attacks++; } const mod = athletics(i) + (after ? 0 : st.pen), face = dice.d20(), dc = 10 + saveMod(b, save), deg = degreeOf(face + mod, dc, face); st.left -= cost; st.lastDo = kind; st.lastHit = false;
  count(i, after ? kind === DO.GRAB ? N.grabTry : kind === DO.PUSH ? N.pushTry : N.kdTry : N.manTry); if (deg >= 2) count(i, after ? kind === DO.GRAB ? N.grabDone : kind === DO.PUSH ? N.pushDone : N.kdDone : N.manDone);
  if (rec) say(`  ${nameOf(i)} ${word} ${nameOf(b)}${tail && ` ${tail}`}: rolls ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against ${save === "reflex" ? "Reflex" : "Fortitude"} DC ${dc}: ${["critical failure, and falls prone itself", "failure", "success", "critical success"][deg]}${deg < 2 ? "" : down ? ", prone" : grips ? deg === 3 ? ", restrained" : ", grabbed" : ""}.`);
  /* "Trip": prone; 1d6 bludgeoning too on a critical success. "Grapple": grabbed, restrained on a critical success; a failure lets go one already held; on a critical failure the target may put the grappler on the floor (what it always does here). "Shove": 5 feet, 10 on a critical success; a listed distance takes the place of the 5, and is never less than that on a critical one */
  if (grips && deg < 2) record.freed(i, b); if (deg === 0) { if (grips) letGo(i, b); st.prone[i] = 1; st.pn = k + 1; }   /* on the floor: the rest of the plan is thought through again */
  else if (down) { if (deg >= 2) st.prone[b] = 1; if (deg === 3) { amt[0] = dice.die(6); mask[0] = BLUDGEON; const d = throughIwr(amt, mask, 1, st.card[b].iwr); say(`    ${d} damage: ${nameOf(b)} ${st.hp[b]} -> ${Math.max(0, st.hp[b] - d)} HP.`); hurt(b, d, false, i); } }
  else if (grips) { if (deg === 1) letGo(i, b); else { if (kind === DO.GRAB) for (let v = 0; v < st.n; v++) if (v !== b && st.hold[v * MAX + i] && st.holdBy[v * MAX + i] === a) { record.freed(i, v); letGo(i, v); } grab(i, a, b, deg - 1); } }   /* one limb, one hold: it lets go of the first */
  else if (deg >= 2) shove(i, b, deg === 3 ? Math.max(10, after ? c.pushFeet : 0) : after ? c.pushFeet : 5, st.x[i] + st.sz[i] / 2, st.y[i] + st.sz[i] / 2, mod);
  return true;
}
/** One creature's saving throw against damage and what comes with it. parts: the damage rolled once for all, in `rolled`; res: what each degree does. */
const rolled = i32(8);
function suffer(i, t, parts, res, save, dc, cover, incap, times, gentle = false) {
  const mod = saveMod(t, save) + cover, face = dice.d20(); let deg = degreeOf(face + mod, dc, face); if (incap && st.card[t].level > st.card[i].level) deg = Math.min(3, deg + 1);   /* "Incapacitation": a target of a higher level does one better */
  const r = res[deg], m = parts.length; let d = 0, all = 0, half = 0; if (r.mult) { for (let q = 0; q < m; q++) { const p = parts[q].pers ? 0 : rolled[q]; all += p; amt[q] = Math.floor(p * r.mult); half += amt[q]; mask[q] = parts[q].mask; } if (half < Math.floor(all * r.mult)) amt[0] += Math.floor(all * r.mult) - half; d = throughIwr(amt, mask, m, st.card[t].iwr); }
  if (rec) say(`    ${nameOf(t)}: ${save} ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against DC ${dc}${cover ? " (cover +2)" : ""}: ${["critical failure", "failure", "success", "critical success"][deg]}${d ? `, ${d} damage: ${st.hp[t]} -> ${Math.max(0, st.hp[t] - d)} HP` : ""}.`);
  hurt(t, d, deg === 0, i, gentle); if (st.dead[t]) return deg; if (r.mult) for (const p of parts) if (p.pers) burn(t, p, r.mult); for (const p of r.pers) burn(t, p, 1);
  for (const c of r.conds) { const left = c.rounds ? times(c.rounds) : 0; if (give(t, c.k, c.v, { src: i, left, at: c.at, dc })) say(`    ${nameOf(t)} is ${C_NAME[c.k]}${c.k < C.OFFGUARD ? ` ${c.v}` : ""}${left ? c.at === AT.MAKER ? ` for ${left} round${left > 1 ? "s" : ""}` : " until its next turn" : ""}.`); }
  return deg;
}
const once = r => { let n = r.flat; for (let q = 0; q < r.n; q++) n += dice.die(r.d); return n; };

/** Plays step k of the plan. Returns true, or false when it can't be made as things stand (the mind is asked again). Nothing is spent then. */
function act(i, k) {
  const kind = st.pk[k], a = st.pa[k], b = st.pb[k], cost = costOf(i, k), c = st.card[i]; if (cost > st.left) return false;
  if (kind === DO.STRIKE) {
    const s = c.strikes[a]; if (st.dead[b] || st.side[b] === st.side[i] || !inHand(i, s) || st.load[i * STRIKES + a] > 0 || !canHit(i, s, b, st.x[i], st.y[i])) return false;
    if (bars(i, true, s.cost > 1)) return false;
    st.left -= cost; st.lastDo = kind; st.lastStrike = a; st.lastTarget = b; st.lastHit = false; const n = st.attacks++; st.pen = attackPenalty(n, s.agile); if (s.reload) st.load[i * STRIKES + a] = s.reload; if (s.thrown && s.pool >= 0) st.stock[i * STRIKES + s.pool]--;
    if (s.ranged && foils(i, s.cost > 1, true, s.cost > 1) || !up(i)) return true; if (st.dead[b]) return true;
    count(i, n === 0 ? N.a1 : n === 1 ? N.a2 : N.a3); if (s.ranged) count(i, N.ranged);
    const deg = swing(i, s, b, n, false); st.lastHit = deg >= 2; if (deg >= 2) { count(i, N.hits); if (deg === 3) count(i, N.crits); }
    return true;
  }
  if (kind === DO.STRIDE || kind === DO.STEP || kind === DO.CRAWL) {
    if (stuck(i)) return false;   /* "Immobilized", "Grabbed", "Restrained": no move actions */
    if (!!st.prone[i] !== (kind === DO.CRAWL)) return false;   /* "Prone": the only move actions are Crawl and Stand. "Crawl": 5 feet, still prone, and only when prone */
    const s0 = st.ps[k], m = st.pl[k], far = kind === DO.STRIDE ? c.squares : 1; let cost_ = 0, par = st.diag, x = st.x[i], y = st.y[i];
    if (m < 2 || st.path[s0] !== y * W + x) return false;
    for (let q = 1; q < m; q++) { const p = st.path[s0 + q], nx = p % W, ny = Math.floor(p / W), e = Math.max(Math.abs(nx - x), Math.abs(ny - y)) === 1 ? stepCost(i, x, y, nx, ny, par) : 0; if (!e) return false; cost_ += e; if (nx !== x && ny !== y) par = 1 - par; x = nx; y = ny; }
    if (cost_ > far || !standable(i, x, y) || kind !== DO.STRIDE && m !== 2) return false;
    if (has(i, C.FLEEING) && runsTo(i, x, y)) return false;
    if (rec) say(`  ${nameOf(i)} ${kind === DO.STEP ? "Steps" : kind === DO.CRAWL ? "Crawls" : "Strides"} ${cost_ * 5} ft from ${spot(i)} to [${x}, ${y}].`);
    st.diag = par; st.left--; st.lastDo = kind; count(i, kind === DO.STEP ? N.step : kind === DO.CRAWL ? N.crawl : N.stride); freeAll(i, false);   /* who moves lets go of whom it holds */
    /* "Reactive Strike" on leaving a square within reach: a Step sets off none. Whoever drops on the way lies in the last square it could have stopped in */
    if (kind !== DO.STEP && st.reactors[1 - st.side[i]]) { let lx = st.x[i], ly = st.y[i];
      for (let q = 1; q < m; q++) { provoke(i, ON.MOVE); if (!up(i)) { if (st.dead[i]) return true; if (st.x[i] !== lx || st.y[i] !== ly) { clearSquares(i); st.x[i] = lx; st.y[i] = ly; setSquares(i); } return true; }
        const p = st.path[s0 + q]; clearSquares(i); st.x[i] = p % W; st.y[i] = Math.floor(p / W); st.woke[i] = 0; if (standable(i, st.x[i], st.y[i])) { lx = st.x[i]; ly = st.y[i]; setSquares(i); } }
      return true; }
    clearSquares(i); st.x[i] = x; st.y[i] = y; setSquares(i); st.woke[i] = 0; return true;
  }
  if (kind === DO.STAND) { if (!canStand(i) || stuck(i)) return false; st.prone[i] = 0; st.woke[i] = 0; st.left--; st.lastDo = kind; count(i, N.stand); say(`  ${nameOf(i)} Stands up.`); provoke(i, ON.MOVE); return true; }   /* "Move Actions That Trigger Reactions": one that leaves no square is answered once it is done */
  if (kind === DO.RELOAD) { const q = i * STRIKES + a; if (!(st.load[q] > 0) || bars(i, false, true)) return false; st.left--; st.lastDo = kind; if (foils(i, true, false, false)) return true; st.load[q]--; count(i, N.reload); say(`  ${nameOf(i)} reloads ${c.strikes[a].name}.`); return true; }
  if (MOVES[kind]) return tryIt(i, k, kind, a, b, cost);
  if (kind === DO.HOLD) { if (!st.hold[b * MAX + i] || !(c.strikes[a]?.grab) || bars(i, false, false)) return false; record.kept(i, b); st.holdLeft[b * MAX + i] = 2; st.left--; st.lastDo = kind; count(i, N.hold); say(`  ${nameOf(i)} keeps hold of ${nameOf(b)}.`); return true; }   /* "Grab": it extends the hold, with no roll */
  if (kind === DO.CONSTRICT) { const q = c.constrict; if (!q || !st.holds[i] || bars(i, false, false)) return false; st.left -= cost; st.lastDo = kind; count(i, N.constrict); say(`  ${nameOf(i)} constricts.`);
    q.parts.forEach((p, z) => { rolled[z] = once(p); }); for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i]) suffer(i, v, q.parts, BASIC, "fortitude", q.dc - pen(i), 0, false, once); return true; }
  if (kind === DO.ESCAPE) {   /* "Escape": an attack: the best of an unarmed attack, Athletics and Acrobatics against the holder's Athletics DC (or the effect's) */
    if (st.noEsc[i] || (a >= 0 ? !st.hold[i * MAX + a] : !escapable(i))) return false; st.pen = attackPenalty(st.attacks, false); st.attacks++; st.left--; st.lastDo = kind; count(i, N.escTry);
    const mod = escapeMod(i) + st.pen, dc = a >= 0 ? holdDc(a) : escapable(i), face = dice.d20(), deg = degreeOf(face + mod, dc, face); say(`  ${nameOf(i)} tries to Escape${a >= 0 ? ` from ${nameOf(a)}` : ""}: rolls ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against DC ${dc}: ${["critical failure", "failure", "free", "free"][deg]}.`);
    if (deg >= 2) { count(i, N.escDone); if (a >= 0) record.freed(a, i); else record.escaped(i); if (a >= 0) letGo(a, i); else for (let e = st.efN - 1; e >= 0; e--) if (st.efWho[e] === i && st.efKind[e] === C.IMMOBILIZED && st.efDc[e]) drop(e); } else if (deg === 0) st.noEsc[i] = 1; return true; }
  if (kind === DO.DEMORALIZE) {   /* "Demoralize": Intimidation against the Will DC, 30 feet; -4 without a shared language; whatever comes of it, not again on that one for 10 minutes */
    if (!canDemoralize(i, a) || bars(i, false, false)) return false; st.demo[a * MAX + i] = 1; st.left--; st.lastDo = kind; count(i, N.demo); const T = st.card[a], mute = !c.langs.some(l => T.langs.includes(l)), mod = c.intimidation - pen(i, C.STUPEFIED) - (mute ? 4 : 0), dc = 10 + saveMod(a, "will"), face = dice.d20(), deg = degreeOf(face + mod, dc, face);
    say(`  ${nameOf(i)} tries to Demoralize ${nameOf(a)}: rolls ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against Will DC ${dc}${mute ? " (no shared language)" : ""}: ${deg >= 2 ? `frightened ${deg - 1}` : "nothing"}.`); if (deg >= 2 && give(a, C.FRIGHTENED, deg - 1)) count(i, N.demoDone); return true; }
  if (kind === DO.RAISE) { if (!canRaise(i) || bars(i, false, false)) return false; record.raised(i); st.raised[i] = 1; st.left--; st.lastDo = kind; count(i, N.raise); say(`  ${nameOf(i)} raises its shield.`); return true; }
  if (kind === DO.RETCH) { if (!has(i, C.SICKENED) || bars(i, false, false)) return false; let dc = 0; for (let e = 0; e < st.efN; e++) if (st.efWho[e] === i && st.efKind[e] === C.SICKENED) dc = Math.max(dc, st.efDc[e]); const mod = saveMod(i, "fortitude"), face = dice.d20(), deg = degreeOf(face + mod, dc, face); st.left--; st.lastDo = kind; count(i, N.retch);
    say(`  ${nameOf(i)} retches: Fortitude ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against DC ${dc}.`); if (deg >= 2) { record.retched(i, deg - 1); lower(i, C.SICKENED, deg - 1); } return true; }
  if (kind === DO.AREA) {
    const q = c.areas[a], cx = b % AIM, cy = Math.floor(b / AIM); if (!q || !areaReady(i, a) || bars(i, q.traits.includes("attack"), q.traits.includes("manipulate")) || q.type === "burst" && !cornerOk(i, a, b, st.x[i], st.y[i])) return false; caught(i, a, b, st.x[i], st.y[i]); if (!caughtIds.length) return false;
    st.left -= cost; st.lastDo = kind; count(i, N.area); if (q.traits.includes("attack")) st.attacks++; if (q.wait) st.areaAt[i * AREAS + a] = 1e6; say(`  ${nameOf(i)} uses ${q.name} (${q.size}-foot ${q.type}${q.type === "emanation" ? "" : ` ${q.type === "burst" ? "at the corner" : "toward"} [${cx}, ${cy}]`}).`); const lost = foils(i, q.traits.includes("manipulate"), false, false);
    if (!lost) { const who = [...caughtIds]; caught(i, a, b, st.x[i], st.y[i]); const o = q.type === "burst" ? [cx, cy] : [st.x[i] + st.sz[i] / 2, st.y[i] + st.sz[i] / 2]; q.parts.forEach((p, z) => { rolled[z] = p.pers ? 0 : once(p); }); const dc = q.dc - pen(i);
      for (const t of who) { if (st.dead[t]) continue; if (st.side[t] !== st.side[i] && up(t)) count(i, N.caught); const deg = suffer(i, t, q.parts, q.res, q.save, dc, q.save === "reflex" ? areaCover(o[0], o[1], t) : 0, q.traits.includes("incapacitation"), once, q.traits.includes("nonlethal")), r = q.res[deg];
        if (q.immune && q.immuneTo.includes(deg)) st.immune.set(immuneKey(t, i, a), st.round + q.immune); if (st.dead[t]) continue; if (r.push) shove(i, t, r.push, o[0], o[1], q.dc - 10); if (r.prone && !st.prone[t] && !st.card[t].immune?.has("prone")) { st.prone[t] = 1; say(`    ${nameOf(t)} falls prone.`); } } }
    if (q.wait && up(i)) st.areaAt[i * AREAS + a] = st.round + once(q.wait); return true; }
  if (kind === DO.HEAL) {   /* the stand-in healer's "Heal", two actions, 30 feet */
    const h = c.heal; if (!h || bars(i, false, true) || st.heals[i] <= 0 || st.dead[b] || gap(i, b) > h.range || !loe(st.x[i], st.y[i], st.sz[i], st.x[b], st.y[b], st.sz[b])) return false;
    st.heals[i]--; st.left -= 2; st.lastDo = kind; if (foils(i, true, false, true)) return true;
    let n = h.flat; for (let q = 0; q < h.n; q++) n += dice.die(h.d); count(i, N.heal); const was = st.hp[b]; mend(b, n); say(`  ${nameOf(i)} heals ${b === i ? "itself" : nameOf(b)} for ${n}: ${was} -> ${st.hp[b]} HP${was === 0 ? ", awake and still prone" : ""}.`); return true;
  }
  return false;
}
const BASIC = [2, 1, .5, 0].map(mult => ({ mult, conds: [], prone: false, push: 0, pers: [] }));   /* "Basic Saving Throws" */
/* a fleeing one's move may not end nearer to what it flees from */
export const runsTo = (i, x, y) => { for (let e = 0; e < st.efN; e++) { const g = st.efSrc[e]; if (st.efWho[e] === i && st.efKind[e] === C.FLEEING && g >= 0 && !st.dead[g] && gapFt(x, y, st.sz[i], st.x[g], st.y[g], st.sz[g]) < gap(i, g)) return true; } return false; };
export const fleesFrom = i => { for (let e = 0; e < st.efN; e++) if (st.efWho[e] === i && st.efKind[e] === C.FLEEING) return st.efSrc[e]; return -1; };
export const escapeMod = i => { const c = st.card[i]; return Math.max(c.athletics - pen(i, C.ENFEEBLED), c.acrobatics - pen(i, C.CLUMSY), (c.unarmed ?? -99) - pen(i, C.ENFEEBLED)); };
/** The DC to Escape what immobilizes i when nobody holds it, or 0. */
export const escapable = i => { for (let e = 0; e < st.efN; e++) if (st.efWho[e] === i && st.efKind[e] === C.IMMOBILIZED && !st.efLeft[e]) return st.efDc[e]; return 0; };
export const canDemoralize = (i, t) => { const c = st.card[i], T = st.card[t]; return c.intimidation !== null && st.side[t] !== st.side[i] && up(t) && !st.demo[t * MAX + i] && !["mental", "fear", "emotion", "auditory", "frightened"].some(k => T.immune?.has(k)) && gap(i, t) <= 30 && loe(st.x[i], st.y[i], st.sz[i], st.x[t], st.y[t], st.sz[t]); };
/** "Pack Attack": at least two of the attacker's allies have the target within reach. */
function packed(i, t) { let n = 0; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && st.card[j].reach && gap(j, t, st.card[j].reach) <= st.card[j].reach) n++; return n >= 2; }
const notes = () => { const o = []; if (atk.pen) o.push(`attack penalty ${atk.pen}`); if (atk.range) o.push(`range ${atk.range}`); if (atk.why) o.push(`target off-guard: ${atk.why}`); if (atk.cover) o.push(`${atk.cover === 2 ? "standard" : "lesser"} cover`); if (atk.shield) o.push("shield raised"); if (atk.ill) o.push(`condition -${atk.ill}`); return o.length ? ` (${o.join("; ")})` : ""; };

/** Can i strike anyone from where it stands (for the count of wasted actions)? */
function foeInReach(i) { for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) for (const s of st.card[i].strikes) if (!s.ranged && inHand(i, s) && canHit(i, s, j, st.x[i], st.y[i])) return true; return false; }

/* what comes after these hangs on how they went, so the mind is asked again */
const heldFell = i => { for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && st.out[v] && !outThen[v]) return true; return false; };
const THINK_AGAIN = new Set([DO.GRAB, DO.PUSH, DO.ESCAPE, DO.AREA]);
function turn(i, think, check) {
  const c = st.card[i]; st.attacks = 0; st.diag = 0; st.lastDo = -1; st.lastHit = false; st.turns++; count(i, N.turns); if (st.left <= 0) return null;
  let asked = 0, did = 0, seenAttacks = 0;
  for (;;) {
    if (++asked > 8) return "the mind was asked more than eight times in one turn"; clearPlan(); think(i); outThen.set(st.out); if (!st.pn) break; if (check && st.side[i] === 1) check(i);
    let again = false;
    for (let k = 0; k < st.pn; k++) {
      const bad0 = refereeAct(st, i); if (bad0) return bad0;
      if ((st.pk[k] === DO.STRIKE || st.pk[k] === DO.GRAB || st.pk[k] === DO.HOLD) && st.out[st.pb[k]] && !outThen[st.pb[k]] || st.pk[k] === DO.CONSTRICT && heldFell(i)) { again = true; break; }   /* its target fell since: whether to go on with the fallen is for the mind to say */
      const ok = act(i, k); if (!ok) { if (k === 0) return `the mind chose a ${DO_NAME[st.pk[0]]} the rules don't allow`; again = true; break; }
      did++; if (st.pk[k] === DO.STRIKE) { const s = c.strikes[st.pa[k]], want = seenAttacks === 0 ? 0 : seenAttacks === 1 ? (s.agile ? -4 : -5) : (s.agile ? -8 : -10); if (st.pen !== want) return `attack ${seenAttacks + 1} took a penalty of ${st.pen}, not ${want}`; seenAttacks++; }
      else if (st.pk[k] === DO.TRIP || st.pk[k] === DO.GRAPPLE || st.pk[k] === DO.SHOVE || st.pk[k] === DO.ESCAPE) { const want = [0, -5, -10][Math.min(2, seenAttacks)]; if (st.pen !== want) return `attack ${seenAttacks + 1} took a penalty of ${st.pen}, not ${want}`; seenAttacks++; }
      const bad = refereeState(st, i); if (bad) return bad;
      if (!st.up[0] || !st.up[1] || !up(i)) return null;
      if (st.prone[i] && MOVES[st.pk[k]] || k === st.pn - 1 && THINK_AGAIN.has(st.pk[k])) { again = true; break; }
    }
    if (!again || st.left <= 0) break;
  }
  if (!did) count(i, N.idle); if (st.left > 0) { count(i, N.unused, st.left); if (foeInReach(i)) count(i, N.unusedReach, st.left); }
  return null;
}

const ails = i => { const o = []; for (let k = 0; k < C_NAME.length; k++) if (has(i, k)) o.push(k < C.OFFGUARD ? `${C_NAME[k]} ${has(i, k)}` : C_NAME[k]); if (st.held[i]) o.push(st.held[i] === 2 ? "restrained" : "grabbed"); for (const p of st.pers[i]) o.push(`persistent ${p.type}`); return o.length ? `, ${o.join(", ")}` : ""; };
/** "Start Your Turn": the shield comes down, what lasts to this moment ends, a reaction and the actions come back. "Gaining and Losing Actions": stunned takes actions and counts down by as many; slowed takes its value; the two overlap (stunned 1 and slowed 2 cost two). */
function wake(i) { record.wake(i, st.card[i].actions);
  tick(i, AT.OWN_START); st.raised[i] = 0; st.noEsc[i] = 0; const stun = Math.min(3, has(i, C.STUNNED)), slow = Math.max(has(i, C.SLOWED), 3 - st.card[i].actions); st.budget = st.left = Math.max(0, 3 - Math.max(stun, slow)); if (stun) lower(i, C.STUNNED, stun); st.react[i] = 1;
}
/** "End Your Turn": persistent damage, then its DC 15 flat check; frightened falls by 1; lengths that run to the end of its turn; holds it has not kept up. */
function rest(i) {
  const list = st.pers[i]; for (let k = 0; k < list.length && !st.dead[i]; k++) { const p = list[k]; amt[0] = Math.floor(once(p) * p.times); mask[0] = p.mask; const d = throughIwr(amt, mask, 1, st.card[i].iwr); say(`  ${nameOf(i)} takes ${d} persistent ${p.type} damage: ${st.hp[i]} -> ${Math.max(0, st.hp[i] - d)} HP.`); hurt(i, d, false, i); if (st.dead[i]) return; const f = dice.d20(); record.flat(i, p.type, f); say(`    Flat check ${f} against DC 15: ${f >= 15 ? "it ends" : "it goes on"}.`); if (f >= 15) list.splice(k--, 1); }
  if (has(i, C.FRIGHTENED)) lower(i, C.FRIGHTENED, 1); tick(i, AT.OWN_END); if (st.holds[i]) for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && --st.holdLeft[v * MAX + i] <= 0) letGo(i, v);
}

/** Plays one fight. set: a line-up (lineup.mjs). opts: { think(i) (brains.mjs), check(i) (plancheck.mjs) or null, counts (newCounts()) or null, rec (an array the
    plain-words record goes into) or null, faces and damageFaces (dice to use instead of the seed's), rounds, creatureCover (a creature in the way gives lesser cover; off, as in Foundry) }.
    Out: { won: "heroes" | "monsters" | "neither", rounds, turns, broke: null or why the referee stopped it, ranDry, fell and died (how often a hero dropped, how many died) }. */
export function playFight(set, { think, check = null, counts = null, rec: r = null, faces = null, damageFaces = null, rounds = ROUNDS, creatureCover = false }) {
  rec = r; tally = counts; dice.reset(Math.imul(set.seed, 0x85EBCA6B) ^ 0x2545F491, faces, damageFaces); begin(set, { creatureCover });
  let broke = null; const n = st.n;
  /* "Roll Initiative": Perception; on a tie the foes of the player characters go first */
  const init = set.cards.map((c, i) => { const f = dice.d20(); if (rec) say(`${st.label[i]} at ${spot(i)}: initiative ${f} + ${c.perception} = ${f + c.perception}.`); return f + c.perception; });
  const seq = init.map((_, i) => i).sort((a, b) => init[b] - init[a] || st.side[b] - st.side[a] || a - b); for (let k = 0; k < n; k++) st.order[k] = seq[k];
  for (st.round = 1; st.round <= rounds && st.up[0] && st.up[1] && !broke; st.round++) { say(`Round ${st.round}`);
    for (st.cur = 0; st.cur < n && st.up[0] && st.up[1] && !broke; st.cur++) { const i = st.order[st.cur]; record.turn(i); tick(i, AT.MAKER); if (st.dead[i]) continue;   /* a length counted by its maker's turns runs on though the maker is dead */
      if (st.dying[i]) { const f = dice.d20(), was = st.dying[i]; st.dying[i] = Math.min(DEAD_AT, recovery(was, f)); say(`  ${nameOf(i)} makes a recovery check: ${f} against DC ${10 + was}: dying ${was} -> ${st.dying[i]}.`); if (st.dying[i] >= DEAD_AT) { die(i); continue; } if (!st.dying[i]) st.wounded[i]++; }   /* "Wounded": gained when dying ends */
      wake(i);
      if (up(i)) { if (rec) say(`${nameOf(i)}'s turn (${st.hp[i]} of ${st.mx[i]} HP, at ${spot(i)}${st.prone[i] ? ", prone" : ""}${ails(i)}${st.budget === st.card[i].actions ? "" : `; ${st.budget} action${st.budget === 1 ? "" : "s"}`}).`);
        broke = turn(i, think, check); if (broke) { say(`REFEREE: ${broke}.`); break; } }
      if (st.up[0] && st.up[1] && !st.dead[i]) { rest(i); record.end(i, st.dead[i]); broke = refereeState(st, i); if (broke) say(`REFEREE: ${broke}.`); } } }
  const won = broke ? "neither" : !st.up[1] ? "heroes" : !st.up[0] ? "monsters" : "neither";
  say(broke ? "The fight was stopped." : won === "neither" ? `No one had won after ${rounds} rounds.` : `The ${won} win in round ${st.round - 1}.`); const out = { won, rounds: Math.min(st.round - 1, rounds), turns: st.turns, broke, ranDry: dice.ranDry, fell: st.fell, died: st.died }; rec = null; tally = null; return out;
}
/** Lays a line-up out in the state arrays. Exported for the tests, which look at one rule at a time. */
export function begin(set, { creatureCover = false } = {}) { st.creatureCover = creatureCover;
  const n = set.cards.length; if (n > MAX) throw new Error(`${n} creatures: ${MAX} at most`); record.clear(); record.loose = false;
  st.n = n; st.seed = set.seed; st.turns = 0; st.round = 0; st.cur = 0; st.cells.set(set.map.cells); st.solid = set.map.solid; st.occ.fill(-1); st.low.fill(-1); st.focus.fill(-1); st.mark.fill(-1); st.up.fill(0); st.card = set.cards; st.label = []; st.load.fill(0); st.stock.fill(-1); st.fell = st.died = st.maul = st.back = 0; st.shun = null; clearPlan();
  st.cv.fill(0); st.efN = 0; st.hold.fill(0); st.holdLeft.fill(0); st.held.fill(0); st.holds.fill(0); st.react.fill(0); st.raised.fill(0); st.seen.fill(0); st.noEsc.fill(0); st.demo.fill(0); st.areaAt.fill(0); st.immune.clear(); st.reactors[0] = st.reactors[1] = 0;
  st.attacks = st.diag = 0; st.lastDo = st.lastStrike = st.lastTarget = -1; st.lastHit = false; let e = 0, m = 0;
  for (let i = 0; i < n; i++) { const c = set.cards[i], side = c.role ? 0 : 1; if (c.strikes.length > STRIKES) throw new Error(`${c.name} has too many Strikes`);
    st.side[i] = side; st.hp[i] = st.mx[i] = c.hp; st.pers[i].length = 0; st.shHp[i] = c.shield?.hp ?? 0; if (c.reactive) st.reactors[side]++; st.x[i] = set.at[i][0]; st.y[i] = set.at[i][1]; st.sz[i] = c.side; st.rk[i] = c.rank; st.woke[i] = 0; st.dying[i] = st.wounded[i] = st.prone[i] = st.out[i] = st.dead[i] = 0; st.heals[i] = c.heal?.uses ?? 0; st.who[i] = WHO.indexOf(c.role ?? c.mind); st.up[side]++; setSquares(i); c.strikes.forEach((s, k) => { if (s.pool === k) st.stock[i * STRIKES + k] = s.stock; });
    st.label.push(side ? `${c.name} (M${++m})` : `${c.name} (E${++e})`); }
}
