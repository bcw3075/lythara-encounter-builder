/* ON THE ROCK: what a climb Speed opens to a creature in a place whose roof is high enough (engine.mjs: st.steep, climbs, clings). Like flying.mjs it is a layer over the ordinary mind: that one thinks first (its nature, its morale, whom it is after), and writes the turn it would take on its feet; here that turn is weighed against what the wall offers.
   Nothing here names a creature. What is weighed, in damage as the creature itself guesses it:
     own      its ordinary turn (up on the wall: only what of it needs no walking)
     up       to the foot of the wall if need be, and up out of reach; what it can throw or spit from there with what is left; or its blows first and then up
     along    along the wall to where it can throw or spit at somebody
     bites    down or along the wall till it can bite who stands beside it; and up again, when there is an action left for it
     down     to the ground, and at somebody
   Each less the blows it lays itself open to by where it ends, by how much its nature minds that (flying.mjs: exposed, cautionOf). One who sticks fast or stands apart is worth more. Whoever has hung there a turn for nothing minds less each time: a beast that only bites can't live on the wall.
   In flight: up out of reach, and along the rock to the way out.
   The mindless know nothing of danger and stay with their ordinary mind. A swarm too. All numbers are FIRST GUESSES. */
import { C, DO, canHit, clearPlan, climbs, clings, dist, flood, flown, foeGap, gap, gapTo, GOAL, has, highest, inHand, leg, pace, put, putWay, rests3, soars, st, standable, stuck, up } from "./engine.mjs";
import { keep, lay, runOf, weigh, worthOf } from "./brains.mjs";
import { apart, at, cautionOf, clear, exposed } from "./flying.mjs";
import { INTENT } from "./intents.mjs";
import { CELLS, MAXCELLS, SOLID, TRUNK, H, W } from "./maps.mjs";

export const ROCK = { caught: 1, web: 1.8, least: .2, lurker: .28 /* the least it minds a blow: the rock at its back is always the safer place; one that lies in wait more */, mate: 1 /* its own is in the fight: it comes along the rock */, shifts: .3 /* its last action, near them: off along the rock to somewhere else */, more: .4 /* a web for another while one sticks already */, apart: .35, aim: .25, near: .25, hung: .5, legs: 3, wary: 1, spring: 20, waits: 5 /* it hangs hidden till somebody is so near (feet), or so many turns */, passes: .6 /* a blow on the way under the eye of one it has seen strike at whoever moves off, in blows of its own */ };
export const climber = i => st.steep && climbs(i) > 0 && !soars(i) && !st.card[i].role && st.card[i].mind !== "mindless" && !st.card[i].slips && st.sz[i] <= 2;
const foes = i => { const l = []; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && !st.dead[j] && up(j) && !st.gave[j]) l.push(j); return l; };
const walks = k => k === DO.STRIDE || k === DO.STEP || k === DO.CRAWL || k === DO.TUMBLE || k === DO.LEAVE;

/* one that hunts in a pack doesn't hang there hidden while its own is in the fight (2026-12-30: one gecko waited four rounds on the rock and watched the other cut down); its kind of nature is the pack's, and a spider that hunts alone waits as before */
export const mateIn = i => { if (st.card[i].discipline !== "pack" || st.card[i].strikes.some(s => s.web)) return false; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && st.card[j].name === st.card[i].name && up(j) && !st.gave[j] && !st.hid[j] && foeGap(j, st.x[j], st.y[j]) <= 15) return true; return false; };
/* ---- the ways over the rock: every place with a hold, by what it costs from (x, y, z) ---- */
const key = (q, z, p) => (q * 16 + z) * 2 + p;
function sweep(i, x0, y0, z0, par, most) {
  const top = highest(i), n = st.sz[i], cost = new Map(), prev = new Map(), rows = Array.from({ length: most + 1 }, () => []); if (!clings(i, x0, y0)) return { cost, prev }; const s0 = key(y0 * W + x0, z0, par); cost.set(s0, 0); prev.set(s0, -1); rows[0].push(s0);
  const met = (x, y, z) => { for (const j of FOES) if (st.x[j] < x + n && x < st.x[j] + st.sz[j] && st.y[j] < y + n && y < st.y[j] + st.sz[j] && st.z[j] < z + n && z < st.z[j] + st.sz[j]) return true; return false; }, FOES = foes(i);
  for (let c = 0; c <= most; c++) for (const s of rows[c]) { if (cost.get(s) !== c) continue; const p = s & 1, z = (s >> 1) % 16, q = (s >> 1) >> 4, x = q % W, y = (q - x) / W;
    const go = (u, v, w, d, r) => { const t = key(v * W + u, w, r); if (d > most || (cost.get(t) ?? 1e9) <= d || met(u, v, w)) return; cost.set(t, d); prev.set(t, s); rows[d].push(t); };
    if (z < top) go(x, y, z + 1, c + 1, p); if (z > 0) go(x, y, z - 1, c + 1, p);
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { if (!dx && !dy) continue; const u = x + dx, v = y + dy, slant = dx && dy; if (u < 0 || v < 0 || u + n > W || v + n > H || !clings(i, u, v)) continue; let bad = false; for (let b = 0; b < n && !bad; b++) for (let a = 0; a < n; a++) if (st.cells[(v + b) * W + u + a] >= TRUNK || slant && st.solid && (st.cells[(y + b) * W + u + a] === SOLID || st.cells[(v + b) * W + x + a] === SOLID)) { bad = true; break; } if (!bad) go(u, v, z, c + (slant ? 1 + p : 1), slant ? 1 - p : p); } }
  return { cost, prev };
}
/* the places it could end a Climb at */
function* ends(i, S) { for (const [s, c] of S.cost) { if (!c) continue; const z = (s >> 1) % 16, q = (s >> 1) >> 4, x = q % W, y = (q - x) / W; if (rests3(i, x, y, z)) yield { s, c, x, y, z }; } }
/* writes the Climb to state s of S */
function climb(S, s) { const way = []; for (let t = s; t >= 0; t = S.prev.get(t)) way.push(t); way.reverse(); const q = (s >> 1) >> 4; put(DO.FLY, q % W, Math.floor(q / W)); const k = st.pn - 1; st.ps[k] = st.pathN; for (const t of way) { st.path[st.pathN] = (t >> 1) >> 4; st.pathZ[st.pathN++] = (t >> 1) % 16; } st.pl[k] = st.pathN - st.ps[k]; }

/* ---- worth ---- */
const shot = (i, t, x, y, z) => at(i, z, () => { for (const s of st.card[i].strikes) if (s.ranged && !s.spell && inHand(i, s) && !(s.web && has(t, C.IMMOBILIZED)) && gapTo(i, x, y, t) <= 2 * (s.inc || s.max || 30) && canHit(i, s, t, x, y)) return s; return null; });
const bite = (i, t, x, y, z) => at(i, z, () => st.card[i].strikes.some(s => !s.ranged && !s.spell && inHand(i, s) && canHit(i, s, t, x, y)));
const dear = (i, t) => 1 + (has(t, C.IMMOBILIZED) || st.held[t] ? ROCK.caught : 0) + (apart(i, t) ? ROCK.apart : 0) + (t === (st.will?.aim ?? -1) ? ROCK.aim : 0);

/** The turn of one that climbs: `ground` is its ordinary mind. */
export function onRock(i, ground) {
  const w = st.will ?? st.mood, hidden = st.hid[i]; st.mute = true; try { at(i, 0, ground); } finally { st.mute = false; } if (st.left <= 0) return;   /* it thinks as if it stood at the foot of the rock: the ways to a foe, or out, begin there */
  if (w && st.left === 3) { if (st.z[i] && w.rockHp > st.hp[i]) w.hung = (w.hung ?? 0) + 1; w.rockHp = st.hp[i]; }   /* shot at up here: it is no shelter after all */
  if (!st.z[i] && (st.nap[i] || st.prone[i])) return; if (stuck(i) || st.holds[i]) { if (st.z[i]) still(i); return; }
  if (st.z[i]) { const gives = plans(DO.YIELD); if (gives) return down(i, null); }
  const intent = w?.intent ?? 0, all = foes(i); if (has(i, C.FLEEING) || intent === INTENT.FLEE) return away(i);
  if (!all.length) { if (st.z[i]) still(i); return; }
  if (st.z[i] && hidden && !mateIn(i) && st.hp[i] >= st.mx[i] && all.every(t => gap(i, t) > ROCK.spring) && (!w || (w.hush ?? 0) < ROCK.waits)) { if (w && st.left === 3) w.hush = (w.hush ?? 0) + 1; return clearPlan(); }
  if (intent === INTENT.LURK && !st.z[i] || intent === INTENT.GUARD) { if (st.z[i]) still(i); if (st.pn || st.hp[i] >= st.mx[i] && !all.some(t => gap(i, t) <= 5)) return; }   /* it waits where it is until it means to act, is hurt, or is found */
  if (!st.z[i] && st.pn && !simple(i)) return;   /* a power, a hold: the mind's own business */
  weighs(i, w, all);
}
/* up here nobody walks: what is left of its turn when the walking is taken out, up to the first of it */
function still(i) { let n = 0; while (n < st.pn && !walks(st.pk[n]) && !(st.pk[n] === DO.STRIKE && (!canHit(i, st.card[i].strikes[st.pa[n]], st.pb[n], st.x[i], st.y[i]) || st.card[i].strikes[st.pa[n]].web && st.attacks + n))) n++; st.pn = n; }
const plans = d => { for (let k = 0; k < st.pn; k++) if (st.pk[k] === d) return true; return false; };
const simple = i => { for (let k = 0; k < st.pn; k++) { const d = st.pk[k]; if (d !== DO.STRIDE && d !== DO.STEP && d !== DO.STRIKE) return false; } return true; };
function weighs(i, w, all) {
  const c = st.card[i], x0 = st.x[i], y0 = st.y[i], z0 = st.z[i], L = st.left, v = climbs(i), zc = Math.min(highest(i), clear(i, w)), high = clear(i, w) <= highest(i), one = Math.max(1, ...c.strikes.filter(s => !s.web && !s.spell).map(s => s.avg * .55)) /* a blow of its own */, hung = w?.hung ?? 0, wt = weigh(i);
  const care = ROCK.wary * Math.max(cautionOf(i, w), c.nature?.fights?.is?.rush ? 0 : wt.patience > 0 && wt.pounceFeet > 0 && (w?.intent === INTENT.LURK || c.powers.some(p => /web|ambush/i.test(p.name))) ? ROCK.lurker : ROCK.least) * ROCK.hung ** hung, risk = (x, y, z) => care * exposed(i, x, y, z);
  if (z0) still(i); const own = keep(); let ex = x0, ey = y0; for (let k = 0; k < st.pn; k++) if (walks(st.pk[k])) { ex = st.pa[k]; ey = st.pb[k]; }
  let best = { v: worthOf(i) - risk(ex, ey, z0) + (st.pn ? .1 * one : 0), kind: "own", write: () => lay(own) }; const tries = (v, kind, write) => { if (v > best.v + 1e-9) best = { v, kind, write }; };
  const dmg = (t, x, y, z, n) => n <= 0 ? 0 : at(i, z, () => runOf(i, t, x, y, n, 1)) * dear(i, t), hit = (t, x, y, z, n) => at(i, z, () => { const s = shot(i, t, x, y, z); if (s) for (let k = 0; k < Math.min(n, s.web ? 1 : 2); k++) put(DO.STRIKE, s.k, t); });
  const jab = (t, x, y, z, n) => { let b = -1; at(i, z, () => { for (const s of c.strikes) if (!s.ranged && !s.spell && inHand(i, s) && canHit(i, s, t, x, y) && (b < 0 || s.avg > c.strikes[b].avg)) b = s.k; }); if (b >= 0) for (let k = 0; k < n; k++) put(DO.STRIKE, b, t); return b >= 0; };
  /* what a thing thrown or spat is worth: its damage, or, of a web, a good blow for each action it costs him to get loose */
  const throwsAt = (x, y, z, n_) => { let b = null; for (const t of all) { const s = shot(i, t, x, y, z); if (!s) continue; const far = at(i, z, () => gapTo(i, x, y, t)), n = (s.web ? ROCK.web * one * (all.some(j => has(j, C.IMMOBILIZED) && gap(i, j) <= 60) ? ROCK.more : 1) : s.avg * .5 * Math.min(2, n_)) * (far > (s.inc || 1e9) ? .7 : 1) * (1 + (apart(i, t) ? ROCK.apart : 0)) * [1, .45, 0][Math.min(2, st.attacks)] * (st.raised[t] ? .7 : 1); if (n > 0 && (!b || n > b.n)) b = { t, n }; } return b; };
  const S = sweep(i, x0, y0, z0, st.diag, v), eyes = all.filter(t => st.seen[t] && st.react[t] && st.card[t].reactive), stung = e => { if (!eyes.length) return 0; for (let t = S.prev.get(e.s); t >= 0; t = S.prev.get(t)) { const q = (t >> 1) >> 4, z = (t >> 1) % 16, x = q % W, y = (q - x) / W; if (eyes.some(j => at(i, z, () => gapTo(i, x, y, j)) <= st.card[j].reach)) return ROCK.passes * one; } return 0; }, tops = (S_, z) => { let b = null; for (const e of ends(i, S_)) { if (e.z < z) continue; const r = exposed(i, e.x, e.y, e.z), m = r * 100 + e.c - .02 * Math.min(30, at(i, e.z, () => foeGap(i, e.x, e.y))); if (!b || m < b.m) b = { ...e, m, r }; } return b; };
  if (high && z0 < zc) {
    const e = tops(S, zc); if (e) { const up_ = care * e.r + stung(e), th = L > 1 ? throwsAt(e.x, e.y, e.z, L - 1) : null; tries((th ? th.n : 0) - up_, "up", () => { climb(S, e.s); if (th) hit(th.t, e.x, e.y, e.z, L - 1); });
      if (L > 1) for (const t of all) if (bite(i, t, x0, y0, z0)) tries(dmg(t, x0, y0, z0, L - 1) - up_, "bites, and up", () => { if (jab(t, x0, y0, z0, L - 1)) climb(S, e.s); else st.pn = 0; }); }
    if (!z0 && L > 1) { /* to the foot of the rock first */ flood(i, x0, y0, st.diag, pace(i)); let b = -1, d = 1e9; for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s] || dist[s] > pace(i)) continue; const q = s >> 1, x = q % W, y = (q - x) / W; if (clings(i, x, y) && standable(i, x, y)) { const m = dist[s] + 3 * exposed(i, x, y, zc) + (foeGap(i, x, y) <= 5 ? 2 : 0); if (m < d) { d = m; b = s; } } }
      if (b >= 0) { const f = keep(); clearPlan(); putWay(i, b, 1); const there = leg.there, x = leg.x, y = leg.y, p = leg.par, go = keep(); lay(f); if (there) { const S2 = sweep(i, x, y, 0, p, v), e2 = tops(S2, zc); if (e2) { const th = L > 2 ? throwsAt(e2.x, e2.y, e2.z, L - 2) : null; tries((th ? .8 * th.n : 0) - care * e2.r - .2 * one, "up", () => { lay(go); climb(S2, e2.s); if (th) hit(th.t, e2.x, e2.y, e2.z, L - 2); }); } } } }
  }
  if (z0) {
    const th = throwsAt(x0, y0, z0, L); if (th) tries(th.n - risk(x0, y0, z0), "throws", () => hit(th.t, x0, y0, z0, L));
    let near = null, foot = null; for (const e of ends(i, S)) { const r = care * exposed(i, e.x, e.y, e.z) + stung(e);
      if (L > 1) { const q = e.z >= zc ? throwsAt(e.x, e.y, e.z, L - 1) : null; if (q) tries(q.n - r - .02 * e.c, "along", () => { climb(S, e.s); hit(q.t, e.x, e.y, e.z, L - 1); });
        for (const t of all) if (gapTo(i, e.x, e.y, t) <= 15 && bite(i, t, e.x, e.y, e.z)) { tries(dmg(t, e.x, e.y, e.z, L - 1) - r - .02 * e.c, "bites", () => { climb(S, e.s); if (!jab(t, e.x, e.y, e.z, L - 1)) st.pn = 0; });
          if (L > 2 && high) tries(dmg(t, e.x, e.y, e.z, L - 2) - risk(x0, y0, Math.max(z0, zc)) - .02 * e.c, "bites, and up", () => { climb(S, e.s); if (!jab(t, e.x, e.y, e.z, 1)) st.pn = 0; }); } }
      for (const t of all) { const g = at(i, 0, () => gapTo(i, e.x, e.y, t)), m = g / dear(i, t) + .1 * e.c; if (!e.z && (!foot || m < foot.m)) foot = { ...e, t, m, g }; if (e.z >= Math.min(zc, z0) && (!near || m < near.m)) near = { ...e, t, m, g }; } }
    if (foot) { const n = 1 + Math.ceil(Math.max(0, foot.g - 5) / 5 / pace(i)), left = L - n, there = at(i, 0, () => { const s = flood(i, foot.x, foot.y, 0, pace(i) * Math.max(1, L - 1), GOAL.REACH, foot.t, 5); return s >= 0 ? { q: s >> 1, n: 1 + Math.ceil(dist[s] / pace(i)) } : null; });
      if (there && L > there.n) { const x = there.q % W, y = (there.q - x) / W; let d = 0; at(i, 0, () => { d = one * [0, 1, 1.5, 1.7][Math.min(3, L - there.n)] * [1, .55, .2][Math.min(2, st.attacks)]; }); tries(d * dear(i, foot.t) - care * exposed(i, x, y, 0) - stung(foot), "down", () => { climb(S, foot.s); if (st.will) st.will.aim = foot.t; }); } void left; void n;
      if (hung > 1) tries(ROCK.near * one * hung - care * exposed(i, foot.x, foot.y, 0), "down", () => climb(S, foot.s)); }
    if (L === 1 && z0 >= zc && foeGap(i, x0, y0) <= 15) { let m = null; for (const e of ends(i, S)) if (e.z >= zc) { const g = Math.min(30, at(i, e.z, () => foeGap(i, e.x, e.y))); if (!m || g > m.g) m = { ...e, g }; } if (m && m.g >= foeGap(i, x0, y0) + 10) tries(ROCK.shifts * one - care * exposed(i, m.x, m.y, m.z), "off along the rock", () => climb(S, m.s)); }
    if (near && near.g < at(i, 0, () => gapTo(i, x0, y0, near.t))) tries((ROCK.near + (mateIn(i) ? ROCK.mate : 0)) * one - care * exposed(i, near.x, near.y, near.z), "nearer", () => climb(S, near.s));
  }
  clearPlan(); best.write(); if (!holds(i)) lay(own); onRock.did = best.kind; if (w) { const acts = plans(DO.STRIKE) || !z0 || st.attacks > 0; w.hung = acts ? 0 : st.left === 3 ? hung + 1 : hung; }
}
onRock.did = "";
/* would the engine let it climb so? */
function holds(i) { const x = st.x[i], y = st.y[i], z = st.z[i], p = st.diag; let ok = true; for (let k = 0; k < st.pn && ok; k++) { if (walks(st.pk[k])) { st.x[i] = st.pa[k]; st.y[i] = st.pb[k]; st.diag = leg.par; continue; } if (st.pk[k] !== DO.FLY) continue; const h = st.pathZ[st.ps[k] + st.pl[k] - 1], n = flown(i, st.ps[k], st.pl[k]); if (n < 0 || n > climbs(i) || !rests3(i, st.pa[k], st.pb[k], h)) ok = false; else { st.x[i] = st.pa[k]; st.y[i] = st.pb[k]; st.z[i] = h; st.diag = flown.par; } } st.x[i] = x; st.y[i] = y; st.z[i] = z; st.diag = p; return ok; }
/* down to the foot of the rock, as near as may be to a square */
function down(i, to) { clearPlan(); const S = sweep(i, st.x[i], st.y[i], st.z[i], st.diag, climbs(i)); let b = null; for (const e of ends(i, S)) { const m = 100 * e.z + e.c + (to === null ? 0 : 4 * Math.hypot(e.x - to % W, e.y - Math.floor(to / W))); if (!b || m < b.m) b = { ...e, m }; } if (b) climb(S, b.s); if (!holds(i)) clearPlan(); }
/* IN FLIGHT. On the ground it runs as it would, unless somebody could cut it down on the way and the wall is right here. Up there it goes along the rock, out of reach, by the way out; there it comes down and is gone */
function away(i) {
  const w = st.will ?? st.mood, zc = clear(i, w), high = zc <= highest(i), z0 = st.z[i]; if (!z0) { if (!high || plans(DO.LEAVE) || foeGap(i, st.x[i], st.y[i]) > 30 || !clings(i, st.x[i], st.y[i])) return; }
  const own = keep(), S = sweep(i, st.x[i], st.y[i], z0, st.diag, climbs(i)), way = outward(i); let b = null; const here = way ? way[st.y[i] * W + st.x[i]] : 0;
  clearPlan(); if (z0 && way && here <= 1) { for (const e of ends(i, S)) if (!e.z && way[e.y * W + e.x] <= 1 && (!b || e.c < b.c)) b = e; if (b) { climb(S, b.s); if (holds(i)) return; clearPlan(); } }
  b = null; for (const e of ends(i, S)) { if (e.z < (high ? zc : 1)) continue; const m = (way ? way[e.y * W + e.x] : 0) * 2 - Math.min(60, at(i, e.z, () => foeGap(i, e.x, e.y))) / 10 + .1 * e.c; if (!b || m < b.m) b = { ...e, m }; }
  if (b && (!z0 || !way || way[b.y * W + b.x] < here || z0 < zc)) { climb(S, b.s); if (holds(i)) return; clearPlan(); }
  if (z0) { if (w && (w.hung = (w.hung ?? 0) + 1) > 3 * 2) down(i, null); } else lay(own);   /* nowhere farther to go up here: it stays, and in the end takes the ground */
}
/* how far each square is from a way out, by the ground, or null: there is none */
const field = new Int16Array(MAXCELLS);
function outward(i) { if (!st.exits) return null; field.fill(999); const l = []; for (let q = 0; q < CELLS; q++) if (st.exitAt[q]) { field[q] = 0; l.push(q); } for (let k = 0; k < l.length; k++) { const q = l[k], x = q % W, y = (q - x) / W; for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { if (u < 0 || v < 0 || u >= W || v >= H) continue; const p = v * W + u; if (st.cells[p] >= TRUNK || field[p] <= field[q] + 1) continue; field[p] = field[q] + 1; l.push(p); } } return l.length ? field : null; }
