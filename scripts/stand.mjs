/* Which square of its room each creature starts on (posts.mjs says which room). Guards beside the way in, brutes between the door and the back line,
   shooters where they see the door from far, ambushers where nobody at the door sees them, sleepers on the beds, the rest by the tables and the fire.
   Never on stairs, in a fire or a well, in a doorway, or within MIN_FEET of the party. Pure and seeded. */
import { inwardOf, seenThrough, takes, wayIn } from "./building.mjs";
import { TOGETHER, noBed, partOf } from "./posts.mjs";
const hashf = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const MIN_FEET = 15;
/** Farther than this from the others is said: three Strides at Speed 25, so they arrive a round late. */
export const FAR = 75;
/** Seen from this share of where the party stands at most: a glimpse past a window's edge, not their first view. */
export const GLIMPSE = .4;
const ORDER = { guard: 0, ambusher: 1, brute: 2, beast: 3, ranged: 4, caster: 5 };
/** Every creature's square: { placed: [{ key, group, role, label, n, i, j, state, floor, level, elev, room, why, by, approach (feet from the party), heart (feet from
    the others), exposure }], warnings }. post: postAll's answer. */
export function standAll(b, creatures, post, { seed = 1 } = {}) {
  const placed = [], warnings = [], moved = new Map(), taken = b.floors.map(() => new Set()), bedUsed = new Set(), H = b.rooms.find(r => r.n === post.heart?.n);
  const order = creatures.map((c, k) => [c, k]).filter(([c]) => post.posts[c.key]).sort((x, y) => (y[0].n ?? 1) - (x[0].n ?? 1) || (x[0].leader ? 9 : ORDER[partOf(x[0])] ?? 6) - (y[0].leader ? 9 : ORDER[partOf(y[0])] ?? 6) || x[1] - y[1]);
  for (const [c, cIndex] of order) {
    const p = post.posts[c.key], n = c.n ?? 1; let r = b.rooms.find(x => x.n === p.n), found = spot(r);
    if (!found) { const next = b.rooms.filter(x => x !== r && x.use !== "shut" && !(x.party && !x.outside)).map(x => [x, Math.min(...x.squares.map(k => post.feet[x.floor][k]))]).filter(([, d]) => Number.isFinite(d)).sort((x, y) => x[1] - y[1]);
      for (const [x] of next) { found = spot(x); if (found) { const w = `no free space in ${r.name}, so they start ${x.outside ? "outside" : `in ${x.name}`}`; moved.set(w, [...moved.get(w) ?? [], c.label]); r = x; break; } } }
    if (!found) { warnings.push(`${c.label}: no space left in this place.`); continue; }
    const f = b.floors[r.floor], m = f.model;
    for (let a = 0; a < n; a++) for (let e = 0; e < n; e++) taken[r.floor].add(m.idx(found.i + a, found.j + e));
    if (found.bed) bedUsed.add(found.bed);
    placed.push({ key: c.key, group: c.group, role: c.role, beast: partOf(c) === "beast", label: c.label, num: c.num ?? null, leader: !!c.leader, n, i: found.i, j: found.j, state: c.state, floor: r.floor, level: f.level, elev: f.elev, room: r.n, why: r.n === p.n ? p.why === "in bed" && !found.bed ? "asleep on the floor" : found.why ?? p.why : "the nearest free space", by: p.by, approach: found.feet, heart: Math.round(post.feet[r.floor][m.idx(found.i, found.j)]), exposure: found.seen });

    function spot(r) {
      const f = b.floors[r.floor], m = f.model, inside = new Set(r.squares), others = placed.filter(q => q.floor === r.floor), here = others.filter(q => q.room === r.n);
      /* on open ground the group stands about its own middle; indoors, and at a ward's gate, by the way in */
      const open = r.outside && r === H && !(r.ward && c.role === "guard"), door = open ? { at: [post.heart.at[0] + .5, post.heart.at[1] + .5] } : guardDoor(b, r, c, post) ?? wayIn(b, r) ?? r.ways[0] ?? null, inward = door ? inwardOf(r, door, m.cols) : [0, 1], eye = door ? [door.at[0] + inward[0] * .5, door.at[1] + inward[1] * .5] : [r.centre[0] + .5, r.centre[1] + .5];
      const watched = post.above.includes(r.n) ? [post.heart.at[0] + .5, post.heart.at[1] + .5] : null;
      let best = null;
      for (const strict of [3, 2, 1, 0]) {
        for (const k of r.squares) { const i = k % m.cols, j = Math.floor(k / m.cols); if (!m.fits(i, j, n, { swim: c.swim, taken: taken[r.floor] })) continue;
          let feet = Infinity, seen = 0, ok = true, slow = 0; for (let a = 0; a < n && ok; a++) for (let e = 0; e < n; e++) { const q = m.idx(i + a, j + e); if (!inside.has(q) || f.bad.has(q)) { ok = false; break; } feet = Math.min(feet, f.feet[q]); seen = Math.max(seen, f.seen[q]); slow = Math.max(slow, m.costs[q] ?? 0); }
          if (!ok || (feet < MIN_FEET)) continue; if (strict && r.near != null && !Number.isFinite(feet)) continue;
          if (strict && c.state === "asleep" && noBed(c) && f.beds.some(q => q.squares.some(b => { const bi = b % m.cols, bj = Math.floor(b / m.cols); return bi >= i && bi < i + n && bj >= j && bj < j + n; }))) continue;   /* a sleeping animal lies beside a bed, not on it */
          const x = i + n / 2, y = j + n / 2, dist = q => Math.hypot(x - q[0], y - q[1]);
          if (strict && r.ways.some(w => w.at && Math.max(Math.abs(x - w.at[0]), Math.abs(y - w.at[1])) < n / 2 + .4)) continue;   /* a doorway is walked through */
          if (strict >= 2 && c.state !== "alert" && seen > (strict === 3 && c.state !== "unaware" ? 0 : GLIMPSE)) continue;
          const dE = door ? dist(door.at) : 0, inDoorway = door && !open ? seenThrough(m, door, inward, [x, y]) : false, sees = door ? m.sees(eye, [x, y]) : true, gap = others.length ? Math.min(...others.map(q => dist([q.i + q.n / 2, q.j + q.n / 2]) - (q.n + n) / 2)) : 9, mates = here.length ? Math.min(...here.map(q => dist([q.i + q.n / 2, q.j + q.n / 2]))) : 0;
          /* one of their own in the line of fire */
          const lane = role(c) === "ranged" && door && others.some(q => { const [ax, ay] = [q.i + q.n / 2 - x, q.j + q.n / 2 - y], [bx, by] = [door.at[0] - x, door.at[1] - y], l = Math.hypot(bx, by) || 1, along = (ax * bx + ay * by) / l; return along > .5 && along < l && Math.abs(ax * by - ay * bx) / l < q.n * .5; });
          let s = hashf(seed, k, cIndex) * .35 - (slow ? .5 : 0), bed = null;
          if (p.at && r.n === p.n) s -= Math.max(0, dist(p.at) - 1.5 - n / 2) * .6;   /* the thing the brief keeps them by */
          if (c.state === "asleep") { s += slow ? .5 : 0; const own = n <= 1 && !noBed(c) ? f.beds.find(q => q.squares.includes(k) && !bedUsed.has(q)) : null; if (own) { s += 6; bed = own; } else s += -Math.min(3, dE * -.05) + m.cover[k] * .5; }
          else { if (gap < .8 && c.state !== "unaware") s -= .7; if (mates > 7) s -= (mates - 7) * .12;
            const job = role(c);
            /* a loose knot, never a file of three side by side */
            if (n === 1 && here.some(q => q.n === 1 && Math.abs(q.i - i) + Math.abs(q.j - j) === 1 && here.some(o => o.n === 1 && (o.i === 2 * q.i - i && o.j === 2 * q.j - j || o.i === 2 * i - q.i && o.j === 2 * j - q.j)))) s -= 1.6;
            /* the one a room is about: a priest at the altar, a dead lord by the tomb */
            const focus = c.leader && f.focus.length ? Math.min(...f.focus.filter(q => post.cue !== "rite" || q.kind === "altar").map(q => reachTo(q, x, y))) : 9; if (focus <= 1.1) s += post.cue === "rite" ? 6 - Math.min(...f.focus.filter(q => q.kind === "altar").map(q => dist(q.at))) * .8 - (focus <= 0 ? 4 : 0) : 1.5;
            if (f.panes.has(k) && !open && job !== "guard") s -= c.state === "hidden" ? 2.6 : c.leader ? 1 : 0;
            if (c.state === "hidden") { s -= inDoorway ? 2.5 : 0; for (const w of r.ways) if (w !== door && !w.shut && !w.stair && w.at && b.rooms.find(q => q.n === w.to)?.outside !== false && seenThrough(m, w, inwardOf(r, w, m.cols), [x, y])) s -= 1.2; if (gap < 1.5) s -= .8;
              /* two wait beside the door, the rest where things hide them */
              if (job !== "ranged" && !open) { const by = here.filter(q => q.state === "hidden" && Math.hypot(q.i + q.n / 2 - door.at[0], q.j + q.n / 2 - door.at[1]) <= 3.5).length; if (dE <= 3.2 && !inDoorway && by < 2) s += 2.2; if (!sees) s += 1; }
              /* in the open of the room they are seen the moment somebody steps in: flat to the door's own wall, or behind something */
              if (!open && door && sees && (x - door.at[0]) * inward[0] + (y - door.at[1]) * inward[1] > n / 2 + .6) s -= 2.6 - Math.min(.8, m.cover[k] * .8); }
            if (open && post.mood === "patrol") { s += (f.path.has(k) ? 1.8 : 0) - Math.max(0, 40 - feet) * .06 - (gap < .8 ? 1.2 : 0) - dE * .2; }
            else if (c.state === "unaware" && !["guard", "beast"].includes(job)) { const seat = f.seats.length ? Math.min(...f.seats.map(q => reachTo(q, x, y) - (q.sit ? .6 : 0))) : 9; s += seat <= -.3 ? 2.6 : seat <= .8 ? 1.4 : -Math.min(1, (seat - .8) * .2);
              if (door && r === H && dE < 3.5 && post.cue !== "rite") s -= (3.5 - dE) * .6;   /* at ease is not on the doormat */
              /* at a rite they fill the pews from the altar back, a little apart */
              if (post.cue === "rite" && !c.leader) { const altar = f.focus.filter(q => q.kind === "altar"); if (altar.length) s -= Math.min(...altar.map(q => reachTo(q, x, y))) * .12; if (gap < .8) s -= .9; }
              const near = here.filter(q => q.state === "unaware" && !q.leader).map(q => dist([q.i + q.n / 2, q.j + q.n / 2])); if (!c.leader && near.length) { const d = Math.min(...near); s += d <= 3 ? .9 : -Math.min(1.4, (d - 3) * .25); } }
            else if (job === "guard") s -= Math.abs(dE - 2) * .55 + (inDoorway && dE < 4 ? .4 : 0);
            else if (job === "ranged") s += (lane ? -1 : 0) - (door && !open ? Math.max(0, 4 - dE) * .6 : 0) + Math.min(dE, 12) * .14 + (sees && !watched ? 1.6 : c.state === "unaware" || watched ? 0 : -1.5) + m.cover[k] * .5;
            else if (job === "caster") { const front = here.filter(q => ["guard", "brute", "beast"].includes(q.role)); s += (open ? -Math.abs(dE - 3) * .25 : Math.min(dE, c.leader ? 12 : 6) * .17) + (sees ? c.leader ? .2 : .6 : 0) - (c.leader && r.ways.some(w => w !== door && w.at && dist(w.at) < 2.5) ? .8 : 0) + m.cover[k] * (c.leader && c.state === "alert" ? .1 : .7)
              - (c.leader && c.state === "alert" && door && !open ? Math.abs((x - door.at[0]) * inward[1] - (y - door.at[1]) * inward[0]) * .3 - (f.hearths.some(q => reachTo(q, x, y) <= 3 && inside.has(m.idx(Math.floor(q.at[0]), Math.floor(q.at[1])))) ? 1 : 0) : 0)   /* a leader who is ready faces the door down the room, from the fire or the dais where there is one */
              - (c.leader && c.state === "alert" && door && !open && front.some(q => Math.hypot(q.i + .5 - door.at[0], q.j + .5 - door.at[1]) > dE - 1) ? 1.8 : 0)   /* and has their people in front */
              + (front.length ? Math.min(3, Math.min(...front.map(q => dist([q.i + .5, q.j + .5])))) * .1 : 0); }
            else if (job === "ambusher") s += m.cover[k] * 1.3 - Math.abs(dE - 3) * .3;
            else if (job === "beast") { const master = here.filter(q => !q.beast).map(q => dist([q.i + q.n / 2, q.j + q.n / 2]) - (q.n + n) / 2); if (master.length) s -= Math.max(0, Math.min(...master) - 1) * .35; else s -= Math.abs(dE - 5) * .15; }
            else s += -Math.abs(dE - 4.5) * .22 + (sees ? .5 : 0) - m.cover[k] * .2; }
          /* on a wall or a roof over the fight: at the edge that looks down on it */
          if (watched) { const [ux, uy] = [watched[0] - x, watched[1] - y], l = Math.hypot(ux, uy) || 1, over = [1, 2].some(t => !inside.has(m.idx(Math.floor(x + ux / l * t), Math.floor(y + uy / l * t)))); s += (over ? 3 : 0) - dist(watched) * .12 - (role(c) === "ranged" ? Math.min(dE, 12) * .14 : 0); }
          if (c.state !== "asleep" && !post.above.includes(r.n) && post.feet[r.floor][k] > TOGETHER) s -= Math.min(4, (post.feet[r.floor][k] - TOGETHER) * .1);
          if (i === 0 || j === 0 || i + n === m.cols || j + n === m.rows) s -= .4;
          s -= seen * (c.state === "alert" ? 0 : c.state === "unaware" ? 1 : 3);
          if (!best || s > best.s) best = { s, i, j, feet, seen, bed, why: door ? trueWhy(p.why, { sees, lane, dE, c, front: open ? [] : here.map(q => Math.hypot(q.i + q.n / 2 - door.at[0], q.j + q.n / 2 - door.at[1])) }) : null }; }
        if (best) return best; }
      return null;
    }
  }
  for (const [w, who] of moved) warnings.push(`${who.join(", ")}: ${w}.`);
  /* "with the others" only where somebody is within 20 feet, now that everyone stands */
  for (const q of placed) if (q.why === "with the others" && !placed.some(o => o !== q && o.floor === q.floor && Math.hypot(o.i + o.n / 2 - q.i - q.n / 2, o.j + o.n / 2 - q.j - q.n / 2) - (o.n + q.n) / 2 < 4)) q.why = placed.length > 1 ? "a little way from the others" : "";
  /* a fight that comes in waves is said, never silent */
  const seen = placed.filter(q => q.exposure > GLIMPSE && q.state !== "alert").map(q => q.label); if (seen.length) warnings.push(`In plain view from where the party comes in, with nowhere better in their room: ${seen.join(", ")}.`);
  const far = placed.filter(q => q.heart > FAR && !post.above.includes(q.room) && q.state !== "asleep"), abed = placed.filter(q => q.heart > FAR && q.state === "asleep");
  const list = a => a.map(q => `${q.label} (${Number.isFinite(q.heart) ? `about ${q.heart} ft` : "no way on foot"})`).join(", ");
  const cut = placed.filter(q => !Number.isFinite(q.approach)).map(q => q.label); if (cut.length) warnings.push(`The party has no way on foot to: ${cut.join(", ")}.`);
  if (far.length) warnings.push(`Far from the others, so the fight may come in waves: ${list(far)}.`);
  if (abed.length) warnings.push(`Asleep well away from the others: ${list(abed)}.`);
  placed.sort((x, y) => x.key < y.key ? -1 : 1);
  return { placed, warnings, seed };
}
/* how far a point is from a piece's edge, in squares; nothing on it */
const reachTo = (q, x, y) => Math.hypot(Math.max(0, Math.abs(x - q.at[0]) - q.w / 2), Math.max(0, Math.abs(y - q.at[1]) - q.h / 2));
/* what a square turned out to be good for, where the room's own reason would promise more than it gives */
function trueWhy(why, { sees, lane, dE, c, front }) {
  if (why === "behind the others" && front.some(d => d > dE)) return "among the others";
  if (why === "with a long view of the way in" && (!sees || lane || dE < 3)) return c.state === "hidden" ? "lying in wait" : "with the others";
  if (why === "in the room beside" && dE <= 3.2) return "in the room beside, by the door";
  return why;
}
const role = c => c.leader ? "caster" : partOf(c);
/* a guard outside stands by the door of the room it keeps; one in the heart by the way the party comes */
function guardDoor(b, r, c, post) { if (!r.outside || c.role !== "guard") return null; const to = b.rooms.find(x => x.n === post.front); return r.ways.find(w => w.to === to?.n && !w.shut) ?? null; }
/** Where a cache lies in a place with rooms: in a store, a cellar or a private room near the others, by a chest where one stands. [i, j, floor, room number], or null. */
export function cacheSpot(b, post, placed) {
  return cacheIn(b, post, placed) ?? cacheIn(b, post, placed.map(q => ({ ...q, n: 1, role: "guard" }))) ?? byThem(b, placed);
}
/* no room for it: on the ground beside them, on the side away from the party */
function byThem(b, placed) {
  const q = placed.reduce((a, x) => !a || (Number.isFinite(x.approach) ? x.approach : -1) > (Number.isFinite(a.approach) ? a.approach : -1) ? x : a, null); if (!q) return null;
  const r = b.rooms.find(x => x.n === q.room), f = b.floors[q.floor], m = f.model, busy = new Set(placed.filter(x => x.floor === q.floor).flatMap(x => Array.from({ length: x.n * x.n }, (_, k) => m.idx(x.i + k % x.n, x.j + Math.floor(k / x.n)))));
  const free = r.squares.filter(k => m.fits(k % m.cols, Math.floor(k / m.cols), 1, { taken: busy }) && !f.bad.has(k)), v = k => Math.hypot(k % m.cols + .5 - q.i - q.n / 2, Math.floor(k / m.cols) + .5 - q.j - q.n / 2) - (Number.isFinite(f.feet[k]) ? f.feet[k] / 40 : 0);
  if (!free.length) return null; const k = free.reduce((a, x) => v(x) < v(a) ? x : a); return [k % m.cols, Math.floor(k / m.cols), q.floor, r.n];
}
function cacheIn(b, post, placed) {
  const worth = { store: 3, den: 1.8, sleep: 1.2, tomb: 1.5, work: .3, hall: .3 }; let best = null;
  /* a leader keeps it close; a beast or a giant keeps it where it lies */
  const chief = placed.find(q => q.leader), big = Math.max(1, ...placed.map(q => q.n)), brute = placed.length && placed.filter(q => q.beast || q.n > 1).length > placed.length / 2;
  for (const r of b.rooms) { const strong = /\b(strong ?room|treasury)\b/.test(r.name); if (r.outside || r.party || r.use === "shut" && !strong) continue; if (brute && !takes(r, big)) continue; const f = b.floors[r.floor], m = f.model, d = strong ? 0 : Math.min(...r.squares.map(k => post?.feet?.[r.floor][k] ?? Infinity)); if (!Number.isFinite(d)) continue;
    const chests = f.chests.filter(q => r.squares.includes(m.idx(Math.floor(q[0]), Math.floor(q[1])))), s = (strong ? 5 : worth[r.use] ?? 0) + (chief && chief.room === r.n && ["den", "sleep", "tomb"].includes(r.use) && (r.use === "sleep" || r.n !== post.heart?.n) ? 2.8 : 0) + (r.use === "sleep" && placed.some(q => q.room === r.n && q.state === "asleep") ? 2.6 : 0) + (brute && r.n === post.heart?.n ? 4 : 0) + (chests.length ? .8 : 0) - Math.max(0, d - TOGETHER) / 80;
    if (best && s <= best.s) continue;
    const busy = new Set(placed.filter(q => q.floor === r.floor).flatMap(q => Array.from({ length: q.n * q.n }, (_, k) => m.idx(q.i + k % q.n, q.j + Math.floor(k / q.n))))), free = r.squares.filter(k => m.fits(k % m.cols, Math.floor(k / m.cols), 1, { taken: busy }) && !f.bad.has(k) && !r.ways.some(w => Math.max(Math.abs(k % m.cols + .5 - w.at[0]), Math.abs(Math.floor(k / m.cols) + .5 - w.at[1])) < 1.6)); if (!free.length) continue;
    const by = k => { const x = k % m.cols + .5, y = Math.floor(k / m.cols) + .5; return chests.length ? Math.min(...chests.map(q => Math.hypot(x - q[0], y - q[1]))) : -Math.min(...r.ways.map(w => Math.hypot(x - w.at[0], y - w.at[1])), 9); }, k = free.reduce((a, q) => by(q) < by(a) ? q : a);
    best = { s, at: [k % m.cols, Math.floor(k / m.cols), r.floor, r.n] }; }
  return best?.at ?? null;
}
