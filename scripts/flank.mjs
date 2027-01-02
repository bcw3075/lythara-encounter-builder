/* Flanking (0.44.0, F-10): which squares a monster can reach that flank a foe with an ally, how dangerous standing there is, whether it is flanked
   itself and where it could get out. Pure: no Foundry globals; fight.mjs gathers the live values and hands in the world. Everything here is worked
   out from what the monster perceives: only creatures it knows of are passed in, and nothing off a foe's sheet but what shows (its size, how far
   the weapon in its hand reaches). Rules: Flanking https://2e.aonprd.com/Rules.aspx?ID=2375 ; PF2e itself decides whether off-guard applies
   (`isFlanking` on the token, PF2e 8.7.0), this file only copies its test so the thinker can be told ahead of the move.
   A creature here is { label, square: [x, y] (top-left), size (squares a side), reach (feet, 0 when it has no melee attack), able }. */
import { distanceBetween, footprintAt } from "./move.mjs";

/** What a mind makes of flanking (Rhea, 2026-11-24: "work out squares, by mind"). mind and discipline are the picks of its profile; a creature with
    no Mind written (a party member Angel plays) counts as Cunning, as its notebook does.
    Out: null for a Mindless creature (it is told nothing), or { seeks, guesses }: seeks = it looks for flanks itself (a pack by instinct, a trained
    or drilled band by training, a cunning or trained mind by wit); every other thinking creature only guards its own back. guesses = it may count a
    foe's reaction it has not seen yet, as a guess (a trained tactician, or a trained or drilled band: "smarter or better trained"). compares = it sets the
    squares it could stand in side by side, where it stands now among them, and minds who could still walk round behind it (0.86.0; Rhea, 2026-12-29:
    the clever and the drilled want a flank and avoid being flanked; an animal goes by instinct). */
export function flankUse(mind = null, discipline = null, { compare = true } = {}) {
  if (mind === "mindless") return null;
  const m = mind ?? "cunning";
  const drill = ["trained", "drilled"].includes(discipline), wit = ["cunning", "tactician"].includes(m);
  return { seeks: discipline === "pack" || drill || wit, guesses: m === "tactician" || drill, compares: compare && (drill || wit) };
}

const centre = c => [c.square[0] + c.size / 2, c.square[1] + c.size / 2];
/* Foundry's `orient2dFast` and `lineSegmentIntersects` (14.370), which PF2e's `onOppositeSides` uses: touching counts, two collinear segments don't */
const orient = (a, b, c) => (a[1] - c[1]) * (b[0] - c[0]) - (a[0] - c[0]) * (b[1] - c[1]);
const crosses = (a, b, c, d) => { const xa = orient(a, b, c), xb = orient(a, b, d); if (!xa && !xb) return false; return xa * xb <= 0 && orient(c, d, a) * orient(c, d, b) <= 0; };
/** PF2e's test (`TokenPF2e#onOppositeSides`): the line between the two flankers' centres crosses two opposite sides of the creature between them
    (a line through opposite corners touches all four). */
export function oppositeSides(a, b, mid) {
  const p = centre(a), q = centre(b), [x0, y0] = mid.square, x1 = x0 + mid.size, y1 = y0 + mid.size;
  const side = (c, d) => crosses(p, q, c, d);
  return (side([x0, y0], [x0, y1]) && side([x1, y0], [x1, y1])) || (side([x0, y0], [x1, y0]) && side([x0, y1], [x1, y1]));
}
const box = c => ({ x: c.square[0], y: c.square[1], size: c.size });
/** Is `to` within this creature's melee reach, as PF2e measures it? */
export const reaches = (from, to) => !!from.able && from.reach > 0 && distanceBetween(box(from), box(to), { reach: from.reach }) <= from.reach;
const at = (me, square) => ({ ...me, square });
const sameSq = (a, b) => a[0] === b[0] && a[1] === b[1];

/** Which foes flank a creature standing at `square`: the labels of every foe that is one of a pair on opposite sides, both with it in reach. */
export function flankedAt(me, square, foes = []) {
  if (me.flankable === false) return [];
  const here = at(me, square), near = foes.filter(f => reaches(f, here)), out = new Set();
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) if (oppositeSides(near[i], near[j], here)) { out.add(near[i].label); out.add(near[j].label); }
  return [...out];
}
/** Where one Step does it the most good (0.76.0, Goblin Scuttle), or null when it is as well off where it stands. A foe in its reach beats none, flanking one
    beats that, and of equal squares the one fewest foes reach, then the nearest straight one. me: { square, size, reach, able }; squares: those it can Step to. */
export function stepPick({ me, allies = [], foes = [], squares = [], clear = () => true }) {   /* clear(a, b): no wall between two creatures (0.79.0) */
  const worth = sq => { const here = { ...at(me, sq), label: "\u0000me" }, near = foes.filter(f => reaches(here, f) && clear(here, f)); return near.some(f => flankedAt(f, f.square, [here, ...allies]).includes(here.label)) ? 2 : near.length ? 1 : 0; };
  const now = worth(me.square), risk = sq => foes.filter(f => reaches(f, at(me, sq))).length, slant = sq => (sq[0] !== me.square[0] && sq[1] !== me.square[1] ? 1 : 0);
  return squares.map(sq => ({ sq, w: worth(sq) })).filter(x => x.w > now).sort((a, b) => b.w - a.w || risk(a.sq) - risk(b.sq) || slant(a.sq) - slant(b.sq))[0]?.sq ?? null;
}
/** The squares around a footprint, one square out. */
function ring(square, size) { const out = []; for (let j = -1; j <= size; j++) for (let i = -1; i <= size; i++) if (i < 0 || j < 0 || i >= size || j >= size) out.push([square[0] + i, square[1] + j]); return out; }
/** Is its back covered at `square`? For each foe that reaches it there: is any free square beside it one from which a second foe would flank it
    with that one? "covered" when no foe that reaches it has such an opening (a wall, a tree or an ally stands there); "open" when one has; null
    when no foe reaches the square at all. Only the squares right beside it are looked at: a second foe with a long weapon could still flank from
    further off. free(i, j): a Medium creature could stand there, as far as this monster knows. */
export function backAt(me, square, foes = [], free = () => true) {
  const here = at(me, square), near = foes.filter(f => reaches(f, here)); if (!near.length) return null; if (me.flankable === false) return "covered";
  const open = ring(square, me.size).filter(([i, j]) => free(i, j));
  return near.some(f => open.some(t => oppositeSides(f, { square: t, size: 1 }, here))) ? "open" : "covered";
}
/** Who may strike as it moves along a route (a Stride leaves each square but the last; a Step provokes nothing): the foes whose reach covers a
    square it moves out of. Sure only for a foe it has seen do that (`seenReact`: its notebook); a guess for one that looks the part
    (`looksMartial`: a melee weapon in hand) when its mind may guess; anyone else it knows nothing of, so nothing is said. */
export function provokedBy(me, route = [], foes = [], { guesses = false } = {}) {
  const sure = [], maybe = [];
  for (const f of foes) { if (!route.slice(0, -1).some(sq => reaches(f, at(me, sq)))) continue;
    if (f.seenReact) sure.push(f.label); else if (guesses && f.looksMartial) maybe.push(f.label); }
  return { sure, maybe };
}

/** Feet one move is taken to be for a foe whose Speed it can't know: an ordinary walk (0.86.0; never read off a sheet). */
export const WALK = 25;
/** Which foes could close a flank on a creature standing at `square` with one move each (0.86.0): one that isn't down or held, whom it sees, that could walk
    to a free square from which it reaches the creature with another foe, who reaches it there already, on the opposite side. Labels. Nothing for a
    square where it is flanked as things stand, or that no foe reaches: there is no pair to close. Its own friends stand in the way, a foe's friends
    are walked past, and difficult ground costs double.
    world: { free(i, j) (nobody stands there, as far as this monster knows), rough(i, j)? → 0, 1, 2 or null, open(a, b, size)? (no wall stops a step), clear(a, b)? (no wall stands between two creatures) } */
export function closersAt(me, square, foes = [], world = {}) {
  if (me.flankable === false) return [];
  const clear = world.clear ?? (() => true), here = at(me, square), near = foes.filter(f => reaches(f, here) && clear(f, here)); if (!near.length || flankedAt(me, square, near).length) return [];   /* across a wall nobody reaches it (0.87.0) */
  const key = (i, j) => `${i},${j}`, mine = new Set(footprintAt(square, me.size).map(([i, j]) => key(i, j))), left = new Set(footprintAt(me.square, me.size).map(([i, j]) => key(i, j)));
  const pals = new Set(foes.flatMap(f => footprintAt(f.square, f.size).map(([i, j]) => key(i, j))));
  return foes.filter(g => g.seen && g.able && !g.stuck && g.reach > 0 && near.some(f => f !== g)).filter(g => {
    const own = new Set(footprintAt(g.square, g.size).map(([i, j]) => key(i, j))), empty = (i, j) => (left.has(key(i, j)) || own.has(key(i, j)) || !!world.free?.(i, j));
    const off = sq => footprintAt(sq, g.size).every(([i, j]) => !mine.has(key(i, j))), end = sq => footprintAt(sq, g.size).every(([i, j]) => !mine.has(key(i, j)) && empty(i, j)), pass = sq => footprintAt(sq, g.size).every(([i, j]) => empty(i, j) || pals.has(key(i, j)));
    const closes = sq => { const there = at(g, sq); return reaches(there, here) && clear(there, here) && near.some(f => f !== g && oppositeSides(there, f, here)); };
    /* where it could walk with nobody at `square` is the same for every square asked about, so it is worked out once a packet (world.walks); only a way that
       leads through the square itself is looked for again */
    const walks = world.walks ?? new Map(), all = walks.get(g.label) ?? walkField(g, pass, world); walks.set(g.label, all);
    const ends = [...all.values()].filter(n => n.from && closes(n.sq) && end(n.sq)); if (!ends.length) return false;
    const around = n => { for (let p = n; p; p = p.from) if (!off(p.sq)) return false; return true; }; if (ends.some(around)) return true;
    return [...walkField(g, sq => off(sq) && pass(sq), world).values()].some(n => n.from && closes(n.sq) && end(n.sq));
  }).map(g => g.label);
}
/** Every place a creature could walk to within `WALK` feet: "x,y|odd diagonals so far" → { sq, odd, cost, from }. */
function walkField(g, pass, world) {
  const best = new Map([[`${g.square[0]},${g.square[1]}|0`, { sq: g.square, odd: 0, cost: 0, from: null }]]), rows = [[best.values().next().value]];   /* rows: by cost, 5 ft apart */
  for (let r = 0; r < rows.length; r++) for (const n of rows[r] ?? []) { if (best.get(`${n.sq[0]},${n.sq[1]}|${n.odd}`) !== n) continue;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue;
      const to = [n.sq[0] + dx, n.sq[1] + dy], slant = !!(dx && dy), odd = slant ? 1 - n.odd : n.odd, plain = n.cost + 5 + (slant && n.odd ? 5 : 0), k = `${to[0]},${to[1]}|${odd}`; if (plain > WALK || plain >= (best.get(k)?.cost ?? Infinity)) continue;
      const cost = plain + 5 * Math.max(0, ...footprintAt(to, g.size).filter(([i, j]) => !(i >= n.sq[0] && i < n.sq[0] + g.size && j >= n.sq[1] && j < n.sq[1] + g.size)).map(([i, j]) => world.rough?.(i, j) ?? 0));   /* only the squares it enters, as a real move is charged */
      if (cost > WALK || cost >= (best.get(k)?.cost ?? Infinity) || !pass(to) || (world.open && !world.open(n.sq, to, g.size))) continue;
      const m = { sq: to, odd, cost, from: n }; best.set(k, m); (rows[cost / 5] ??= []).push(m); } }
  return best;
}

export const STEP_MAX = 2;
const VIA_TRIES = 12;
export const FLANK_MAX = 4, OUT_MAX = 3, OUT_TRIES = 30, OUT_RADIUS = 4;
/** The flanking part of a packet, or null when there is nothing to say.
    o: { me: { ...creature, flankable, speed, actions, canMove, canStep }, allies: [creature], foes: [{ ...creature, seen (observed or concealed: it
         can be flanked for a Strike), seenReact, looksMartial }], use: flankUse(...), world: { route(from, to) → { ok, cost, route } (a Stride, looked
         for within two Speeds), step(from, to) → the same for a Step, free(i, j), clear(a, b)? (no wall that stops a blow stands between
         two creatures, 0.79.0) } }
    Out: { block (what the thinker is sent), open (how many flank squares there were, whether or not its mind is told of them: the card's line) }.
    block: { habit: "seeks" | "guards", flankedBy?: [labels], flanking?: [{ foe, with }], squares?: [{ to, foe, with, by, feet, reach?, flanked?,
             provokes?, mayProvoke?, draws?, canClose?, back?, allyNear, via? }], out?: [{ to, by, feet, reach?, provokes?, mayProvoke?, canClose?, back? }],
             here?: { strikes?, reach?, draws?, canClose? }, steps?: [{ to, by, feet, strikes?, keepsFlank?, reach?, draws?, canClose?, back? }] } (here and steps: 0.86.0, only for a
             mind that compares, when a foe reaches it and there is something to weigh) */
export function flankView({ me, allies = [], foes = [], use = null, world }) {
  world = { ...world, walks: new Map() }; const clear = world.clear ?? (() => true), told = !!use; use = use ?? { seeks: false, guesses: false };   /* a Mindless creature is told nothing, but the card still says a flank was open */
  const speed = me.speed ?? 0, here = me.square, able = foes.filter(f => f.able);
  /* one answer a square (review 9): a square near two foes, or opposite two allies, is routed to once; and nothing further than two Speeds is tried */
  const moves = new Map(), moveTo = to => { const k = `${to[0]},${to[1]}`; if (!moves.has(k)) moves.set(k, Math.max(Math.abs(to[0] - here[0]), Math.abs(to[1] - here[1])) * 5 > speed * 2 + 5 ? null : moveNow(to)); return moves.get(k); };
  const moveNow = to => {
    if (!me.canMove) return null;
    if (me.canStep && Math.max(Math.abs(to[0] - here[0]), Math.abs(to[1] - here[1])) === 1) { const s = world.step(here, to); if (s?.ok && (s.cost ?? 5) <= 5) return { by: "step", feet: s.cost, route: s.route }; }   /* 0.54.0 (EB-10): a 10-ft diagonal is no Step; a Stride is offered instead */
    const r = world.route(here, to); if (!r?.ok || !(speed > 0)) return null;
    return r.cost <= speed ? { by: "stride", feet: r.cost, route: r.route } : r.cost <= speed * 2 && (me.actions ?? 3) >= 2 ? twoStrides(r) : null;
  };
  /* 0.86.0: two Strides need a square between them that it can stop on, within one Speed of both ends; the thinker is told which ("via") */
  const twoStrides = r => { const half = r.within ? r.within(speed) : undefined; return half === undefined ? { by: "two strides", feet: r.cost, route: r.route } : half && r.cost - half.cost <= speed ? { by: "two strides", feet: r.cost, route: r.route, via: half.square } : world.leg ? { by: "two strides", feet: r.cost, route: r.route, via: null } : null; };   /* null: this way has no stop; viaFor looks for another */
  /* the stop has to pass as the plan is checked: two Strides, each routed by itself with one Speed, the second after the first (a way of its own to the same
     square can have another count of diagonals), and a friend may stand on the one the cheapest way names. So the likeliest others are tried, nearest to the
     straight way first, before the flank is given up. */
  const viaFor = s => { if (s.by !== "two strides" || !world.leg) return s;
    const good = v => { const one = world.leg(here, v, []), two = one?.ok && one.cost <= speed ? world.leg(v, s.to, [one.route]) : null; return two?.ok && two.cost <= speed ? { via: v, feet: one.cost + two.cost, route: [...(one.route ?? []), ...(two.route ?? []).slice(1)] } : null; };
    /* what it is told of the way is of the two Strides it will make, not of the way first found (0.86.0, the last outside read): the feet, and who may strike at it leaving */
    const told = g => { const { provokes: _p, mayProvoke: _m, ...rest } = s; const p = g.route.length > 1 ? provokedBy(me, g.route, able, use) : { sure: [], maybe: [] }; return { ...rest, via: g.via, feet: g.feet, ...(p.sure.length ? { provokes: p.sure } : {}), ...(p.maybe.length ? { mayProvoke: p.maybe } : {}) }; };
    const first = s.via ? good(s.via) : null; if (first) return told(first);
    const n = Math.floor(speed / 5), far = (p, q) => { const dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]); return Math.max(dx, dy) + Math.min(dx, dy) / 2; }, cand = [];
    for (let dy = -n; dy <= n; dy++) for (let dx = -n; dx <= n; dx++) { const v = [here[0] + dx, here[1] + dy]; if (sameSq(v, here) || sameSq(v, s.to) || (s.via && sameSq(v, s.via)) || far(here, v) > n + .5 || far(v, s.to) > n + .5) continue;
      if (footprintAt(v, me.size).every(([i, j]) => world.free(i, j) || footprintAt(here, me.size).some(([a, b]) => a === i && b === j))) cand.push([v, far(here, v) + far(v, s.to), Math.abs(far(here, v) - far(v, s.to))]); }
    for (const [v] of cand.sort((p, q) => p[1] - q[1] || p[2] - q[2]).slice(0, VIA_TRIES)) { const g = good(v); if (g) return told(g); }
    return null; };
  const closing = new Map(), closers = to => { const k = `${to[0]},${to[1]}`; if (!closing.has(k)) closing.set(k, use.compares ? closersAt(me, to, foes, world) : []); return closing.get(k); };
  /* for one that shoots or casts: the foes it has seen strike at such a thing, who reach it there (0.86.0; an archer stayed beside one and shot) */
  const drawsAt = there => use.compares && me.shoots ? able.filter(f => f.seenReact && reaches(f, there)).map(f => f.label) : [];
  const danger = (to, m, skip = null) => {
    const there = at(me, to), reach = able.filter(f => f.label !== skip && reaches(f, there)).map(f => f.label), fl = flankedAt(me, to, able), p = m.by === "step" ? { sure: [], maybe: [] } : provokedBy(me, m.route, able, use), back = backAt(me, to, able, world.free);
    return { ...(reach.length ? { reach } : {}), ...(fl.length ? { flanked: true } : {}), ...(p.sure.length ? { provokes: p.sure } : {}), ...(p.maybe.length ? { mayProvoke: p.maybe } : {}), ...(drawsAt(there).length ? { draws: drawsAt(there) } : {}), ...(closers(to).length ? { canClose: closers(to) } : {}), ...(back === "covered" ? { back: "covered" } : {}) };
  };
  const weight = s => (s.flanked ? 3 : 0) + (s.reach?.length ?? 0) + 2 * (s.provokes?.length ?? 0) + (s.mayProvoke?.length ?? 0) + (s.draws?.length ?? 0) + (s.canClose ? 0.5 : 0) + (s.by === "two strides" ? 1 : 0) - (s.back ? 0.5 : 0) - (s.outOfReach ? 1 : 0);   /* outOfReach: the flanked foe can't hit it there (0.77.1) */
  /* flanking: for each foe it sees and each ally that has that foe in reach, the squares from which its own melee reach covers the foe and the
     foe stands between the two */
  const flanking = [], spots = new Map();
  if (me.able && me.reach > 0) for (const f of foes) { if (!f.seen || f.flankable === false) continue;
    for (const a of allies) { if (!reaches(a, f)) continue;
      if (reaches(me, f) && oppositeSides(me, a, f) && clear(me, f)) { if (!flanking.some(x => x.foe === f.label)) flanking.push({ foe: f.label, with: a.label }); continue; }
      const r = Math.ceil(me.reach / 5);
      for (let y = f.square[1] - r - me.size + 1; y <= f.square[1] + f.size - 1 + r; y++) for (let x = f.square[0] - r - me.size + 1; x <= f.square[0] + f.size - 1 + r; x++) {
        const to = [x, y], k = `${x},${y},${f.label}`; if (spots.has(k) || sameSq(to, here)) continue; const there = at(me, to);
        if (footprintAt(to, me.size).some(([i, j]) => i >= f.square[0] && i < f.square[0] + f.size && j >= f.square[1] && j < f.square[1] + f.size)) continue;
        if (!reaches(there, f) || !oppositeSides(there, a, f) || !clear(there, f)) continue;   /* across a wall no Strike reaches it, so it is no flank square (0.79.0) */
        const m = moveTo(to); if (!m) continue;
        const near = Math.min(...allies.map(al => distanceBetween(box(there), box(al))));
        spots.set(k, { to, foe: f.label, with: a.label, by: m.by, feet: m.feet, ...(m.via !== undefined ? { via: m.via } : {}), ...danger(to, m, f.label), ...(f.able && !reaches(f, there) ? { outOfReach: true } : {}), allyNear: near }); } } }
  const already = new Set(flanking.map(x => x.foe)), sorted = [...spots.values()].filter(s => !already.has(s.foe)).sort((p, q) => weight(p) - weight(q) || p.feet - q.feet), walked = [], rest = [], first = new Set();
  /* only those it will be told of are walked through: the first four, and the first for each foe (withFlank takes that one) */
  for (const s of sorted) { if (walked.length >= FLANK_MAX && first.has(s.foe)) { rest.push(s); continue; } const ok = viaFor(s); if (ok) { walked.push(ok); first.add(s.foe); } }
  /* a square not walked through is never told of, however the others weigh once they are (its feet and warnings are of the way first found) */
  const squares = walked.sort((p, q) => weight(p) - weight(q) || p.feet - q.feet).slice(0, FLANK_MAX), all = [...walked, ...rest];
  /* its own back: who flanks it now, and where it could go to be out of it (a Step first, then a short Stride), least threatened first */
  const flankedBy = flankedAt(me, here, able), out = [];
  if (flankedBy.length && me.canMove) {
    const cand = []; for (let dy = -OUT_RADIUS; dy <= OUT_RADIUS; dy++) for (let dx = -OUT_RADIUS; dx <= OUT_RADIUS; dx++) { if (!dx && !dy) continue; const to = [here[0] + dx, here[1] + dy];
      if (!footprintAt(to, me.size).every(([i, j]) => world.free(i, j) || footprintAt(here, me.size).some(([a, b]) => a === i && b === j))) continue;
      if (flankedAt(me, to, able).length) continue;
      cand.push({ to, far: Math.max(Math.abs(dx), Math.abs(dy)), n: able.filter(f => reaches(f, at(me, to))).length }); }
    cand.sort((p, q) => (p.far === 1 ? 0 : 1) - (q.far === 1 ? 0 : 1) || p.n - q.n || p.far - q.far);
    const found = []; let tries = 0;
    for (const c of cand) { if (tries++ >= OUT_TRIES || found.length >= OUT_MAX * 3) break; const m = moveTo(c.to); if (!m || m.by === "two strides") continue; found.push({ to: c.to, by: m.by, feet: m.feet, ...danger(c.to, m) }); }
    /* a Step never draws a reaction, so the two best Steps come first, then the best Stride (which can get it clear of everyone), then whatever is left */
    const rank = (p, q) => weight(p) - weight(q) || p.feet - q.feet, steps = found.filter(x => x.by === "step").sort(rank), strides = found.filter(x => x.by !== "step").sort(rank);
    const pick = [...steps.slice(0, OUT_MAX - 1), ...strides.slice(0, 1)]; pick.push(...[...steps.slice(OUT_MAX - 1), ...strides.slice(1)].sort(rank).slice(0, OUT_MAX - pick.length));
    out.push(...pick);
  }
  /* where it stands against a single Step (0.86.0): only squares from which it can still strike somebody it can strike now, and only those that spare it
     something (one foe less that reaches it, or nobody who could close a flank); one it is told of as a flank square isn't told twice */
  const hits = sq => me.able && me.reach > 0 ? foes.filter(f => f.seen && f.flankable !== false && reaches(at(me, sq), f) && clear(at(me, sq), f)).map(f => f.label) : [];
  const keeps = to => flanking.every(x => { const f = foes.find(y => y.label === x.foe), me2 = at(me, to); return reaches(me2, f) && clear(me2, f) && allies.some(a => reaches(a, f) && oppositeSides(me2, a, f)); });   /* a Step that would give up a flank it holds isn't offered */
  const steps = [], mine = hits(here), nowReach = able.filter(f => reaches(f, me)).map(f => f.label), nowClose = flankedBy.length ? [] : closers(here), told2 = new Set(squares.map(s => s.to.join()));
  if (use.compares && !flankedBy.length && nowReach.length && me.canMove && me.canStep) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const to = [here[0] + dx, here[1] + dy]; if (told2.has(to.join())) continue;
      const strikes = hits(to); if (me.reach > 0 && me.able ? !strikes.some(l => mine.includes(l)) : !me.shoots) continue; if (!keeps(to)) continue;
      const m = moveTo(to); if (m?.by !== "step") continue; const d = danger(to, m); if (d.flanked) continue;
      const fewer = (d.reach?.length ?? 0) < nowReach.length, safer = nowClose.length > 0 && !d.canClose; if (!fewer && !safer || (d.reach?.length ?? 0) > nowReach.length || (d.canClose && !nowClose.length)) continue;
      steps.push({ to, by: m.by, feet: m.feet, ...(strikes.length ? { strikes } : {}), ...(use.seeks && flanking.length ? { keepsFlank: true } : {}), ...d }); }
    steps.sort((p, q) => weight(p) - weight(q) || (q.strikes?.length ?? 0) - (p.strikes?.length ?? 0) || p.feet - q.feet); steps.splice(STEP_MAX); }
  const stay = use.compares && nowReach.length && (nowClose.length || steps.length || drawsAt(me).length || flankedBy.length && out.length) ? { ...(mine.length ? { strikes: mine } : {}), reach: nowReach, ...(drawsAt(me).length ? { draws: drawsAt(me) } : {}), ...(nowClose.length ? { canClose: nowClose } : {}) } : null;
  /* what the decision matrix weighs beside the packet (0.87.0, matrix.mjs; never sent to the thinker): whom it can strike and who reaches it from here, and every single Step with who reaches it there */
  const now = { strikes: mine, reach: nowReach, away: [] };
  if (me.canMove && me.canStep) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const to = [here[0] + dx, here[1] + dy], m = moveTo(to); if (m?.by !== "step") continue;
    now.away.push({ to, reach: able.filter(f => reaches(f, at(me, to))).map(f => f.label), flanked: flankedAt(me, to, able).length > 0, keepsFlank: flanking.length > 0 && keeps(to) }); }
  const block = { habit: use.seeks ? "seeks" : "guards", ...(flankedBy.length ? { flankedBy } : {}), ...(use.seeks && flanking.length ? { flanking } : {}), ...(use.seeks && squares.length ? { squares } : {}), ...(out.length ? { out } : {}), ...(stay ? { here: stay } : {}), ...(steps.length ? { steps } : {}) };
  return { block: told && Object.keys(block).length > 1 ? block : null, open: all.length, flanking: flanking.length, all, now };   /* all: every flank square, safest first (0.82.0: withFlank) */
}
/** Did a plan take one of the flank squares it was shown (its last move ends on one)? */
export const tookFlank = (block, steps = []) => { const last = steps.filter(st => Array.isArray(st.to) && st.do !== "command-animal").at(-1); return !!last && !!block?.squares?.some(s => sameSq(last.to, s.to)); };   /* where its last move ends (review 12) */
/** The card's line for the GM when a flank was open and the plan didn't take it (F-10: "the card says why when it doesn't flank"), or null.
    o: { use, open, has (how many flanks it holds already), block, steps, noFlank (the thinker's own words), mind, discipline (labels, for a mind that doesn't seek) } */
export function flankNote({ use, open = 0, has = 0, block = null, steps = [], noFlank = null, mind = "", discipline = "" } = {}) {
  if (!open || has) return null;   /* has: the flanks it already holds, which a mind that doesn't seek is never told of (live test, 0.44.0) */
  if (!use) return "A flank was open and not taken: a Mindless creature never thinks to flank.";
  if (!use.seeks) return `A flank was open and not taken: this mind doesn't look for flanks (Mind ${mind || "not set"}, Discipline ${discipline || "not set"}); only being flanked is guarded against.`;
  if (block?.flanking?.length || tookFlank(block, steps)) return null;
  return `A flank was open and not taken: ${String(noFlank ?? "").trim().replace(/[.!?\s]+$/, "") || "Angel gave no reason"}.`;   /* the thinker's own full stop would make two (live test) */
}
