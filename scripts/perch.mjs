/* For one that shoots and sees somebody: squares a move away with a better shot (cover and range weighed together), and squares to run back to after its
   shots so a foe has to come after it (0.88.0). Facts only; whether it goes is the thinker's choice. Pure: no Foundry here. */
import { shotRange } from "./openings.mjs";
const feet = (a, b) => { const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]); return 5 * (Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2)); };
/** Feet between two footprints, nearest square to nearest square. */
const gap = (at, size, f) => { const off = (p, n, q, m) => p + n <= q ? q - (p + n - 1) : q + m <= p ? p - (q + m - 1) : 0, fs = f.size ?? 1, flat = feet([0, 0], [off(at[0], size, f.square[0], fs), off(at[1], size, f.square[1], fs)]) / 5, up = Math.round(Math.abs(f.rise ?? 0) / 5); return 5 * (Math.max(flat, up) + Math.floor(Math.min(flat, up) / 2)); };   /* rise: how far above or below it the foe is */
export const COVER_AC = { none: 0, lesser: 1, standard: 2, greater: 4 };
/** How many squares of each kind it is told of, and how many better ones are found before the search goes no farther out. */
export const BETTER_MAX = 3, AWAY_MAX = 3, BETTER_FOUND = 12, TRIES = 40;
/** What it has ready to shoot with (a bow, a sling, spines it was born with): { inc, max, volley, load }, the longest increment of them; null with none.
    Thrown weapons aren't counted. volley: feet within which it shoots worse; load: actions to load it before the next shot. */
export function bowOf(strikes = []) {
  const b = strikes.filter(s => Number(s.range) > 0 && !s.sheathed && s.shotsLeft !== 0 && !(s.traits ?? []).some(t => /^thrown/i.test(t))).sort((a, b) => b.range - a.range)[0];
  return b ? { inc: Number(b.range), max: shotRange([b]), volley: Number((b.traits ?? []).map(t => /^volley\D*(\d+)/i.exec(t)?.[1]).find(Boolean)) || 0, load: Number(b.toLoad) || 0 } : null;
}
/** What the place takes off a shot: cover (a raised shield gives the same kind of bonus, so cover up to its own, `raised` 1 or 2, adds nothing), 2 for each
    range increment past the first, 2 within its volley range. null: too far. */
export const shotCost = ({ cover = "none", raised = 0, ft, inc, max, volley = 0 }) => ft > max ? null : Math.max(0, (COVER_AC[cover] ?? 0) - raised) + 2 * Math.max(0, Math.ceil(ft / inc) - 1) + (volley && ft <= volley ? 2 : 0);
/** Whether the line from a to b comes within `room` of a footprint ([x, y], size), all in squares: somebody there could be in the way. */
export function crosses(a, b, [x, y], size = 1, room = .5) {
  let t0 = 0, t1 = 1; for (const k of [0, 1]) { const lo = [x, y][k] - room, hi = [x, y][k] + size + room, d = b[k] - a[k]; if (Math.abs(d) < 1e-9) { if (a[k] < lo || a[k] > hi) return false; continue; } const u = (lo - a[k]) / d, v = (hi - a[k]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } return t0 <= t1;
}
/** me: { square, size, speed, actions, canStep, inc, max, volley, load }, foes: [{ label, square, size, rise, raised, reach }] those it sees, about: [{ square, size,
    rise, reach }] others it only knows are there, world: { step(from, to), route(from, to) → { ok, cost }, free(square), sees(square, foe), cover(square, foe),
    tucked(square) }. Returns { now: { E1: cost }, better?: [{ to, by, feet, shots: { E1: cost }, near, tucked }], away?: [{ to, feet, shots, near, tucked }] } or
    null when neither has anything to offer. better: cheaper to shoot at least one foe than from here, with an action left to shoot. away: one Stride, more
    than a Step farther from its nearest foe, and still a shot at one within the first increment (or no farther than now); never offered from within a foe's
    reach, where going would draw a blow. */
export function perches({ me, foes = [], about = [], world }) {
  const size = me.size ?? 1, all = [...foes, ...about], hits = at => foes.filter(f => gap(at, size, f) <= me.max && world.sees(at, f)), kept = new Map();
  const costsAt = at => { const k = `${at}`; if (!kept.has(k)) kept.set(k, Object.fromEntries(hits(at).map(f => [f.label, shotCost({ cover: world.cover(at, f), raised: f.raised, ft: gap(at, size, f), inc: me.inc, max: me.max, volley: me.volley })]))); return kept.get(k); };
  const nearAt = at => Math.min(...all.map(f => gap(at, size, f))), [x, y] = me.square, n = Math.floor((me.speed || 0) / 5);
  if (!foes.length || !n || !(me.inc > 0)) return null; const now = costsAt(me.square); if (!Object.keys(now).length) return null;
  const close = nearAt(me.square), flee = me.actions >= 1 && close < me.inc && !all.some(f => gap(me.square, size, f) <= (f.reach ?? 5)), look = me.actions >= 2 + (me.load ?? 0) && Object.values(now).some(c => c > 0), better = [], runs = [];
  if (!flee && !look) return null; const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  for (let r = 1; r <= n; r++) { const seek = look && better.length < BETTER_FOUND;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || feet([0, 0], [dx, dy]) > me.speed) continue;
      const to = [x + dx, y + dy], near = nearAt(to), run = flee && near > close + 5; if (near <= 5 || !run && !seek || world.free?.(to) === false) continue;
      const shots = seek ? costsAt(to) : null, same = shots ? Object.keys(shots).filter(k => k in now) : [], gain = Math.max(0, ...same.map(k => now[k] - shots[k]));
      const far = run && hits(to).some(f => gap(to, size, f) <= Math.max(me.inc, f.label in now ? gap(me.square, size, f) : 0)); if (!gain && !far) continue;
      const est = feet([0, 0], [dx, dy]), o = { to, near, est, ...(world.tucked?.(to) ? { tucked: true } : {}) }; if (gain) better.push({ ...o, gain, sum: sum(shots) / same.length }); if (far) runs.push({ ...o, worth: near - est / 10 + (o.tucked ? 5 : 0) }); } }
  /* ways, and the cover of a square to run to, are worked out last and only for the best of them: both cost far more than a look */
  const walk = (o, steps) => { const s = steps && me.canStep && o.est <= 5 ? world.step(me.square, o.to) : null, step = !!s?.ok && (s.cost ?? 5) <= 5, m = step ? s : world.route(me.square, o.to); return m?.ok && m.cost <= me.speed ? { by: step ? "step" : "stride", feet: m.cost ?? 5 } : null; };
  const pick = (list, most, steps) => { const out = []; for (const o of list.slice(0, TRIES)) { if (out.length === most) break; const m = walk(o, steps); if (m) out.push({ to: o.to, ...(steps ? { by: m.by } : {}), feet: m.feet, shots: costsAt(o.to), near: o.near, ...(o.tucked ? { tucked: true } : {}) }); } return out; };
  const good = pick(better.sort((a, b) => b.gain - a.gain || a.sum - b.sum || a.est - b.est || !!b.tucked - !!a.tucked || b.near - a.near), BETTER_MAX, true), away = pick(runs.sort((a, b) => b.worth - a.worth), AWAY_MAX, false);
  return good.length || away.length ? { now, ...(good.length ? { better: good } : {}), ...(away.length ? { away } : {}) } : null;
}
