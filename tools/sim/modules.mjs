/* MIND MODULES (2026-12-30, the owner: "build them like modules where different creatures pull the right mods in"). A module is a habit that many kinds share. It says who has it (`has`, from the card and the nature alone), when it speaks (`when`) and which whole turns it adds to those the mind weighs (`turns`); brains.mjs (`review`) counts each against the mind's own turn, `pay` blows better than its numbers for a creature that likes it.
   So a module never orders anything: it puts a move on the list, and the place and the state of the fight decide. Real places only (st.walks). On with SIM_LAYERS=1 (a trial); SIM_NO_MODULES takes them all out, SIM_NO_MODULE=id one. All numbers are FIRST GUESSES. */
import { CELLS, W } from "./maps.mjs";
import { offersOf, payOf } from "./layers.mjs";
import { degreeOf } from "./rules.mjs";
import { DO, GOAL, dist, flood, foeGap, gap, has, C, gapTo, sheltered, standable, MAX, put, leg, letThrough, moduleNow, nameIs, pace, putWay, st, stuck, up, aims } from "./engine.mjs";

const off = new Set((process.env.SIM_NO_MODULE ?? "").split(",").filter(Boolean)), none = !!process.env.SIM_NO_MODULES || !process.env.SIM_LAYERS;
export const MODULE = { nimble: 5, past: 1, relief: 1, fresh: 2 / 3 };

/* SQUEEZE PAST: nimble ones that pick their targets go through the space of the hero in the way to reach the one behind. "Tumble Through" (Actions 2370) */
const past = { id: "squeeze past", has: c => ["cunning", "tactician"].includes(c.mind) && c.acrobatics >= c.level + MODULE.nimble && c.squares * 5 >= 20,
  when: i => st.sz[i] === 1 && !st.slips && !st.aloft && !st.z[i] && st.left >= 2 && !has(i, C.FRIGHTENED) && 3 * st.hp[i] >= st.mx[i],
  turns(i, r, weigh, h) {
    const x = st.x[i], y = st.y[i], par = st.diag, far = pace(i) * (st.left - 1); for (let t = 0; t < st.n; t++) { if (!aims(i, t) || !up(t) || gap(i, t) <= r || gap(i, t) > 5 * far + r) continue; const s = flood(i, x, y, par, far, GOAL.REACH, t, r); if (s >= 0) continue;   /* there is a way round: the mind's own business */
      for (let e = 0; e < st.n; e++) { if (e === t || !aims(i, e) || !up(e) || st.sz[e] !== 1 || gap(i, e) > 5 * far) continue; letThrough(e); const to = flood(i, x, y, par, far, GOAL.REACH, t, r); if (to >= 0) weigh(() => { putWay(i, to, st.left - 1); if (!leg.there || !st.pk.subarray(0, st.pn).includes(DO.TUMBLE)) { st.pn = 0; return; } h.strikes(i, t, leg.x, leg.y, st.left - leg.used, 2, 0); }, payOf(st.card[i], "squeeze past", MODULE.past), odds(i, e)); letThrough(-1); } } } };
/* what it takes the odds to be: a foe's Reflex DC guessed from its level, as saves are guessed elsewhere */
const odds = (i, e) => { let n = 0; const dc = 15 + (st.card[e].level ?? st.card[i].level) + 2, mod = st.card[i].acrobatics - has(i, C.CLUMSY); for (let f = 1; f <= 20; f++) if (degreeOf(f + mod, dc, f) >= 2) n++; return n / 20; };

/* RELIEVE THE FRONT: in a drilled or trained band a badly hurt one who stands in front backs out, and one who is fresh takes the place; the hurt one shoots from behind, or takes cover. Not the wild or the proud, who don't give way */
const relief = { id: "relieve the front", has: c => ["drilled", "trained"].includes(c.discipline) && !["animal", "mindless"].includes(c.mind) && !["wild", "proud"].includes(c.nature?.picks?.temper),
  when: i => 2 * st.hp[i] < st.mx[i] && !stuck(i) && foeGap(i, st.x[i], st.y[i]) <= 5 && fresh(i) >= 0,
  turns(i, r, weigh, h) { const j = fresh(i); weigh(() => { if (!h.backOff(i, st.x[i], st.y[i], st.diag)) return; const f = h.nearestHit(i, leg.x, leg.y, 1), left = st.left - leg.used; if (f >= 0) h.strikes(i, f, leg.x, leg.y, left, 1, 0); else h.rest(i, left, leg.x, leg.y); }, MODULE.relief, 1, () => { st.swaps++; moduleNow(i, `is hurt and gives up its place in front to ${nameIs(j)}`); }); } };
/* a friend near enough to step in, little hurt, with no foe in reach yet: the nearest */
function fresh(i) { let b = -1, w = 1e9; for (let j = 0; j < st.n; j++) { if (j === i || st.side[j] !== st.side[i] || !up(j) || st.gave[j] || st.nap[j] || stuck(j) || st.hp[j] < MODULE.fresh * st.mx[j] || !st.card[j].reach || foeGap(j, st.x[j], st.y[j]) <= st.card[j].reach) continue; const g = gap(i, j); if (g <= (st.card[j].speed ?? 25) && g < w) { w = g; b = j; } } return b; }

/* whom it is about, or the one it can best hit from here; and that one is in reach, or one move away */
const prey = (i, h) => { const a = st.will?.aim ?? -1; return a >= 0 && up(a) && aims(i, a) ? a : h.nearestHit(i, st.x[i], st.y[i], 1); };
/* IN AND OUT: in, one blow or two, and out again to where fewer of them reach it, behind something if it can. */
const inOut = { id: "in and out", asked: true, when: i => st.left >= 2 && !stuck(i) && !st.prone[i] && foeGap(i, st.x[i], st.y[i]) <= 5 * pace(i) + 5,
  turns(i, r, weigh, h) { const t = prey(i, h); if (t < 0) return; for (const blows of [2, 1]) weigh(() => { let x = st.x[i], y = st.y[i], par = st.diag, left = st.left; if (gap(i, t) > r) { const s = flood(i, x, y, par, pace(i), GOAL.REACH, t, r); if (s < 0) return; putWay(i, s, 1); if (!leg.there) { st.pn = 0; return; } ({ x, y, par } = leg); left--; } if (left < blows + 1) { st.pn = 0; return; }
      const n = st.pn; h.strikes(i, t, x, y, blows, 1, 0); if (st.pn === n || st.pn > n + blows || h.watched(i, x, y)) { st.pn = 0; return; }
      flood(i, x, y, par, pace(i)); const reached = (u, v) => { let c = 0; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && !st.gave[j]) { const g = gapTo(i, u, v, j); c += g <= Math.max(5, st.card[j].reach) ? 3 : g <= 5 + (st.card[j].speed ?? 25) ? 1 : 0; } return c; };
      let b = -1, w = reached(x, y) - .5; for (let q = 0; q < CELLS; q++) for (let p = 0; p < 2; p++) { const s = q * 2 + p; if (dist[s] === 32767 || !dist[s] || dist[s] > pace(i)) continue; const u = q % W, v = (q - u) / W; if (!standable(i, u, v)) continue; const d = reached(u, v) - .7 * Math.min(2, sheltered(i, u, v)) + .02 * dist[s]; if (d < w) { w = d; b = s; } } if (b < 0) { st.pn = 0; return; } putWay(i, b, 1); }, payOf(st.card[i], "in and out", 1), 1); } };
/* FACE TO FACE: to the one it has picked, blows, and the last action a dare: Demoralize */
const face = { id: "face to face", asked: true, when: i => st.left >= 2 && !stuck(i) && st.card[i].intimidation !== null,
  turns(i, r, weigh, h) { const t = prey(i, h); if (t < 0 || gap(i, t) > 30 || st.demo[t * MAX + i] || has(t, C.FRIGHTENED)) return; for (const first of [true, false]) weigh(() => { let x = st.x[i], y = st.y[i], left = st.left; if (first) { put(DO.DEMORALIZE, t); left--; } if (gap(i, t) > r) { const s = flood(i, x, y, st.diag, pace(i) * (left - 1), GOAL.REACH, t, r); if (s < 0) { st.pn = 0; return; } putWay(i, s, left - 1); if (!leg.there) { st.pn = 0; return; } ({ x, y } = leg); left -= leg.used; } const b = first ? left : left - 1; if (b < 1) { st.pn = 0; return; } h.strikes(i, t, x, y, b, 1, 0); if (!first) put(DO.DEMORALIZE, t); }, 1, 1); } };

export const MODULES = [past, relief, inOut, face].filter(m => !none && !off.has(m.id)), kept = new Map();
/** The modules a card has. */
export const modulesOf = c => { let l = kept.get(c); if (!l) kept.set(c, l = MODULES.filter(m => m.asked ? offersOf(c).includes(m.id) : m.has(c))); return l; };
