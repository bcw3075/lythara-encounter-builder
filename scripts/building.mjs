/* A place with rooms and floors, for the builder. One record of every room on every floor: what it is, how big, who gets in, its ways, the party's
   walking feet to it (over the stairs too). On a place Angel's Map Generator built, the rooms and what they are come from its fight read
   (`api.fight.read`, its docs/features/fight.md) and its plan of the place; on any other scene with several floors they are found from the walls and
   doors. Walls, ground and tokens always come from the scene's own documents (`mapread.mjs`), so what a GM changed counts. Pure: no Foundry globals. */

/** A room needs this many free squares to be offered. */
export const MIN_FREE = 2;
/** Feet a flight of stairs adds to a walk: its run is on the map, its climb is difficult ground (Rules ID 2805). */
export const CLIMB = 10;
export const SIZE_RANK = { none: 0, Medium: 1, Large: 2, Huge: 3, Gargantuan: 4 };

/* what a room is for, in the few kinds that placing asks about, by the Map Generator's word for it (its rooms' `purpose`) */
const USES = {
  sleep: ["bedroom", "bunkroom", "priestroom", "chamber", "sleeploft"],
  hall: ["commonroom", "taproom", "greathall", "living", "nave", "crypthall", "sanctuary", "chapel", "sidechapel", "tombhouse"],
  den: ["parlour", "dining", "study", "vestry"],
  guard: ["guardroom", "gatenook", "lodge", "watchroom", "winchroom", "gatechamber", "gate"],
  high: ["walk", "towerwalk", "thwalk", "gateplatform", "rooftop", "caphouse"],
  work: ["kitchen", "dairy", "bakehouse", "brewhouse", "smithy", "shop", "millroom", "stonefloor", "binfloor"],
  store: ["store", "cellar", "closet", "shed", "barn", "haybarn", "loft", "granary"],
  beast: ["stable", "byre", "cowhouse", "kennels"],
  pass: ["corridor", "passage", "landing", "entrance", "lobby", "stairway", "stairroom", "stairhead", "wallpass", "undergallery", "cartway"],
  tomb: ["tomb"],
  /* nobody is put here unless the GM picks it */
  shut: ["cell", "pit", "garderobe", "embrasure", "murderhole", "wallstone", "curtain"]
};
export const USE_OF = new Map(Object.entries(USES).flatMap(([use, list]) => list.map(p => [p, use])));
const BEDS = new Set(["bed", "bunk", "pallet", "straw"]), SEATS = new Set(["table", "desk", "bench", "tablebench", "seat", "chair", "pew", "stool", "counter", "bar", "hearth", "forge", "oven"]), CHAIRS = new Set(["seat", "chair", "bench", "pew", "stool"]), FOCUS = new Set(["altar", "dais", "sarcophagus"]), CHESTS = new Set(["chest", "strongbox", "casks", "crate", "shelves", "barrel"]);
const HURTS = new Set(["hearth", "forge", "oven", "brazier", "cauldron", "well", "wellhead", "trapdoor", "race", "spillway"]);
/** What a room is for: "sleep", "hall", ... or null when nothing says. A closet with a bed in it is a bedroom. */
export function useOf(purpose, beds = 0) {
  const use = USE_OF.get(purpose) ?? null;
  return beds && ["store", "pass", null].includes(use) ? "sleep" : use;
}
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
/** A room's name for the GM: "The common room", with its floor when the place has several. */
export const roomName = (b, r) => cap(r.name);
export const roomPlace = (b, r) => b.floors.length > 1 ? `${roomName(b, r)}, ${lower(b.floors[r.floor].name)}` : roomName(b, r);
const lower = s => s ? s[0].toLowerCase() + s.slice(1) : s;

/* the squares a piece of furniture stands on: those whose middle is on it, or the one its middle is in */
function squaresUnder(model, p) {
  const out = []; for (let j = Math.floor(p.y); j < p.y + p.h; j++) for (let i = Math.floor(p.x); i < p.x + p.w; i++) if (i + .5 >= p.x && i + .5 <= p.x + p.w && j + .5 >= p.y && j + .5 <= p.y + p.h && model.inMap(i, j)) out.push(model.idx(i, j));
  const i = Math.floor(p.x + p.w / 2), j = Math.floor(p.y + p.h / 2); return out.length ? out : model.inMap(i, j) ? [model.idx(i, j)] : [];
}
/* the squares a piece reaches into at all: nobody starts with a foot in the fire */
function squaresTouched(model, p) { const out = []; for (let j = Math.floor(p.y + .1); j < p.y + p.h - .1; j++) for (let i = Math.floor(p.x + .1); i < p.x + p.w - .1; i++) if (model.inMap(i, j)) out.push(model.idx(i, j)); return out; }

/** Whether each square is in a room of the Map Generator's plan: -1 none, else the read room's place in `list`. */
function planRooms(model, plan, list, yard) {
  const n = model.cols * model.rows, of = new Array(n).fill(-1), owner = new Map();
  /* two rooms of a floor can share one id in the plan (a castle's pantry and buttery): the read calls the second "<id>-2", and its box tells which */
  for (const m of plan.rooms) { const x = m.x + m.w / 2, y = m.y + m.h / 2, k = list.findIndex(r => r.box && [...(r.ids ?? []), r.id, r.id.replace(/-\d+$/, "")].includes(m.id) && x > r.box.x && x < r.box.x + r.box.w && y > r.box.y && y < r.box.y + r.box.h && !(r.id !== m.id && !r.ids && list.some(q => q.id === m.id && q.box?.x === m.x && q.box?.y === m.y)));
    if (k >= 0) owner.set(m, k); }
  const owned = new Set(owner.values()), open = list.map((r, k) => k).filter(k => !owned.has(k) && list[k].box);
  const rects = [...plan.rooms].sort((a, b) => a.w * a.h - b.w * b.h);
  const outside = list.findIndex(r => r.outside);
  for (let k = 0; k < n; k++) { if (model.blocked[k]) continue; const x = k % model.cols + .5, y = Math.floor(k / model.cols) + .5, inside = q => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h;
    const m = rects.find(inside); if (m) { of[k] = owner.get(m) ?? -1; continue; }
    /* open ground: a castle's ward (a read room with no room of the plan), else outside, only on a floor that stands on the ground */
    if (!yard) continue; const w = open.find(q => inside(list[q].box)); of[k] = w ?? outside; }
  /* a rectangle round a round room, or one a wall cuts, takes in squares past the wall: keep the room's own part, the space most of its squares are in
     or join by an open way */
  list.forEach((r, k) => { if (r.outside || open.includes(k)) return; const by = new Map(); for (let q = 0; q < n; q++) if (of[q] === k) by.set(model.roomOf[q], (by.get(model.roomOf[q]) ?? 0) + 1);
    const most = Math.max(0, ...by.values()); for (let q = 0; q < n; q++) if (of[q] === k && by.get(model.roomOf[q]) < Math.min(4, most)) of[q] = -1; });
  return { of, purpose: k => [...owner].find(([, q]) => q === k)?.[0].purpose ?? null, open: new Set(open) };
}

/* is at least half the map's edge a wall? */
function edgeWalled(m) {
  let n = 0; for (let i = 0; i < m.cols; i++) for (const [j, to] of [[0, -.5], [m.rows - 1, m.rows + .5]]) n += m.blocked[m.idx(i, j)] || m.walkBlocked([i + .5, j + .5], [i + .5, to]);
  for (let j = 0; j < m.rows; j++) for (const [i, to] of [[0, -.5], [m.cols - 1, m.cols + .5]]) n += m.blocked[m.idx(i, j)] || m.walkBlocked([i + .5, j + .5], [to, j + .5]);
  return n >= m.cols + m.rows;
}

/** Everything about the place. floors, the ground floor first: { id, name, level (its Foundry level's id, or null), elev, model (mapread's), stairs:
    [{ squares: [k], to: [floor index] }], plan (the Map Generator's floor) and read (its fight read of it), or neither, yard (is there ground outside
    the rooms), paths (that ground's, [{ x, y, w, h }]), sees: [floor index] this floor is looked down on from }; at: the floor most of the party is on; each floor's model has the party's squares on that
    floor as its entry, none where nobody of it is. */
export function buildingOf(floors, { at = 0 } = {}) {
  const b = { floors: floors.map((f, k) => ({ ...f, index: k, roomOf: null, bad: new Set(), beds: [], seats: [], chests: [], focus: [], path: new Set(), panes: new Set(), hearths: [] })), rooms: [], at, known: floors.some(f => f.read) };
  /* the party's walk over every floor: a floor's walk starts again from each stair somebody has reached */
  const feet = walkOver(b, b.floors.map(f => f.model.entry.squares));
  b.floors.forEach((f, k) => { f.feet = feet[k]; });
  for (const f of b.floors) { const m = f.model, n = m.cols * m.rows;
    /* what the party sees where it starts: its own floor by sight, and a floor it looks down on wherever that lies open */
    const start = m.entry.squares; f.seen = start.length ? m.exposure.slice() : new Array(n).fill(0);
    for (const s of f.stairs ?? []) for (const k of s.squares) f.bad.add(k);
    let list, of, purpose = () => null, open = new Set();
    if (f.read && f.plan) {
      list = [...f.read.rooms, ...(f.read.outside && f.yard ? [{ ...f.read.outside, id: "outside", name: "outside", outside: true }] : [])]; ({ of, purpose, open } = planRooms(m, f.plan, list, f.yard));
      for (const p of f.plan.pieces ?? []) { const lit = !(p.lit === false || /\bcold\b|\bshut\b/.test(p.label ?? "")); if (HURTS.has(p.kind) && lit) for (const k of squaresTouched(m, p)) f.bad.add(k);
        if (BEDS.has(p.kind)) f.beds.push({ squares: squaresUnder(m, p), at: [p.x + p.w / 2, p.y + p.h / 2] }); if (SEATS.has(p.kind)) f.seats.push({ at: [p.x + p.w / 2, p.y + p.h / 2], w: p.w, h: p.h, sit: CHAIRS.has(p.kind) }); if (p.kind === "hearth" || p.kind === "dais") f.hearths.push({ at: [p.x + p.w / 2, p.y + p.h / 2], w: p.w, h: p.h }); if (FOCUS.has(p.kind)) f.focus.push({ kind: p.kind, at: [p.x + p.w / 2, p.y + p.h / 2], w: p.w, h: p.h }); if (CHESTS.has(p.kind)) f.chests.push([p.x + p.w / 2, p.y + p.h / 2]); }
      /* squares right at a window onto the ground outside: anyone coming up sees who stands there */
      if (f.yard) for (const o of f.plan.openings ?? []) if (o.kind === "window") { const [x0, x1] = [Math.min(o.a[0], o.b[0]), Math.max(o.a[0], o.b[0])], [y0, y1] = [Math.min(o.a[1], o.b[1]), Math.max(o.a[1], o.b[1])];
        for (let j = Math.floor(y0 - 1); j <= y1; j++) for (let i = Math.floor(x0 - 1); i <= x1; i++) { const x = i + .5, y = j + .5; if (m.inMap(i, j) && Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, y0 - y, y - y1)) <= .8) f.panes.add(m.idx(i, j)); } }
      if (f.yard) for (const p of f.paths ?? []) for (let j = p.y; j < p.y + p.h; j++) for (let i = p.x; i < p.x + p.w; i++) if (m.inMap(i, j)) f.path.add(m.idx(i, j));
      if (!start.length && (f.sees ?? []).includes(at)) for (let k = 0; k < n; k++) if (of[k] >= 0 && (list[of[k]].outside || open.has(of[k]))) f.seen[k] = 1;
    } else {
      list = m.rooms.map(r => ({ id: `${f.id}-${r.id}`, name: null, space: r.id })); of = m.roomOf.slice();
    }
    const by = list.map(() => []); of.forEach((q, k) => { if (q >= 0 && by[q]) by[q].push(k); });
    f.roomOf = new Array(n).fill(-1);
    list.forEach((r, q) => { const squares = by[q]; if (!squares.length) return;
      const free = squares.filter(k => !m.occupied[k] && !f.bad.has(k) && !m.isWater(k)); let near = Infinity, sx = 0, sy = 0; for (const k of squares) { near = Math.min(near, f.feet[k]); sx += k % m.cols; sy += Math.floor(k / m.cols); }
      const reach = Number.isFinite(near), doors = m.doorsAt.filter(d => d.beside.some(k => k >= 0 && of[k] === q));
      if (!f.read && !reach && !doors.length && !(f.stairs ?? []).some(s => s.squares.some(k => of[k] === q))) return;   /* the rock round a dungeon, the air round an upper floor */
      if (free.length < MIN_FREE) return;
      const mx = sx / squares.length, my = sy / squares.length, d2 = k => Math.hypot(k % m.cols - mx, Math.floor(k / m.cols) - my), from = free.filter(k => !reach || Number.isFinite(f.feet[k])), centre = (from.length ? from : free).reduce((a, k) => d2(k) < d2(a) ? k : a);
      const beds = f.beds.filter(x => x.squares.some(k => of[k] === q));
      /* a scene somebody drew: the space along much of the map's edge is the open ground, on its lowest floor above the cellars (the first of the list);
         but a map cut to the building has walls along its edge, and nothing outside them */
      const walled = !f.read && f.index === 0 && edgeWalled(m); const ground = !f.read && f.index === 0 && !walled && squares.filter(k => { const i = k % m.cols, j = Math.floor(k / m.cols); return !i || !j || i === m.cols - 1 || j === m.rows - 1; }).length >= (m.cols + m.rows) / 2;
      const room = { n: b.rooms.length + 1, key: `${f.id}/${r.id}`, floor: f.index, name: r.name ?? (ground ? "outside" : null), outside: !!r.outside || open.has(q) || ground, ward: open.has(q), use: null, squares, size: squares.length, free: free.length, clear: free.filter(k => !m.costs[k]).length, near: reach ? Math.round(near) : null,
        seen: +(squares.reduce((a, k) => a + f.seen[k], 0) / squares.length).toFixed(2), centre: [centre % m.cols, Math.floor(centre / m.cols)], beds: beds.length, party: start.some(([i, j]) => m.inMap(i, j) && of[m.idx(i, j)] === q), light: r.light ?? null, hold: (r.hold ?? []).filter(h => h.at), holds: r.holds ?? null, comesIn: r.comesIn ?? null, high: false };
      room.use = room.outside ? "outside" : useOf(purpose(q), beds.length); room.purpose = room.outside ? null : purpose(q); room.high = room.use === "high"; room.name ??= `room ${room.n}`;
      room.ways = f.read ? (r.ways ?? []).map(w => ({ at: w.at, to: w.floor ? null : w.to, stair: !!w.floor, shut: !!w.locked, takes: w.takes ?? null })) : doors.map(d => ({ at: d.at, to: d.beside.map(k => k < 0 ? -1 : of[k]).find(x => x !== q && x >= 0) ?? null, stair: false, shut: d.shut }));
      if (!f.read) for (const s of f.stairs ?? []) if (s.squares.some(k => of[k] === q)) { const k = s.squares[0]; room.ways.push({ at: [k % m.cols + .5, Math.floor(k / m.cols) + .5], to: null, stair: true, shut: false }); }
      room.raw = f.read ? r.id : q; b.rooms.push(room); for (const k of squares) f.roomOf[k] = room.n; }); }
  /* the ways by the rooms' numbers; a way to nowhere we know (open ground on a floor with none listed) stays null */
  for (const r of b.rooms) for (const w of r.ways) if (!w.stair) w.to = b.rooms.find(x => x.floor === r.floor && x.raw === w.to)?.n ?? null;
  for (const r of b.rooms) delete r.raw;
  return b;
}
/** Walking feet from squares ([[i, j, feet]] for each floor) to every square of every floor: [floor][square]. */
export function walkOver(b, starts) {
  const from = b.floors.map((f, k) => (starts[k] ?? []).map(([i, j, d = 0]) => [i, j, d]));
  const feet = b.floors.map(f => new Array(f.model.cols * f.model.rows).fill(Infinity)); let todo = new Set(from.flatMap((s, k) => s.length ? [k] : []));
  for (let turn = 0; todo.size && turn < b.floors.length * 3; turn++) { const next = new Set();
    for (const k of todo) { const f = b.floors[k]; feet[k] = f.model.walk(from[k]);
      for (const s of f.stairs ?? []) { const d = Math.min(...s.squares.map(q => feet[k][q])); if (!Number.isFinite(d)) continue;
        for (const to of s.to) { const g = b.floors[to], up = Math.abs((g.elev ?? 0) - (f.elev ?? 0)), v = d + (up ? CLIMB * Math.max(1, Math.round(up / 10)) : 0); if (v >= Math.min(...s.squares.map(q => feet[to][q])) - .01) continue;
          for (const q of s.squares) from[to].push([q % g.model.cols, Math.floor(q / g.model.cols), v]); next.add(to); } } }
    todo = next; }
  return feet;
}

/** Which way the party comes into a room: the way whose far or near side it reaches first ({ at, stair, ... }), or null. */
export function wayIn(b, r) {
  const f = b.floors[r.floor], m = f.model; let best = null, low = Infinity;
  for (const w of r.ways) { if (w.shut) continue; let d = Infinity; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const i = Math.floor(w.at[0] + a * .6), j = Math.floor(w.at[1] + c * .6); if (m.inMap(i, j)) d = Math.min(d, f.feet[m.idx(i, j)]); }
    if (d < low) { low = d; best = w; } }
  return best;
}
/** Does a creature `n` squares wide get into the room and have room there? Where nothing says, by its free squares. */
export function takes(r, n = 1) {
  if (r.comesIn != null) return SIZE_RANK[r.comesIn] >= n && SIZE_RANK[r.holds] >= n;
  return r.free >= n * n;
}
/** Where the party comes in when it isn't on the map ([i, j]): on the path before the gate, or before the front door; with neither, open ground by the
    south edge. */
export function comesInAt(model, plan = null, paths = []) {
  const indoors = (x, y) => (plan?.rooms ?? []).some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h), onPath = (i, j) => paths.some(p => i >= p.x && i < p.x + p.w && j >= p.y && j < p.y + p.h), mid = [model.cols / 2, model.rows / 2];
  let want = [model.cols / 2, model.rows - 1.5], door = null;
  for (const o of plan?.openings ?? []) { if (!o.front) continue; const at = [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2], up = o.a[0] === o.b[0], [p, q] = [-1, 1].map(s => [up ? s : 0, up ? 0 : s]), [ip, iq] = [p, q].map(d => indoors(at[0] + d[0] * .5, at[1] + d[1] * .5));
    if (ip && iq) continue; const far = d => Math.hypot(at[0] + d[0] - mid[0], at[1] + d[1] - mid[1]), out = ip ? q : iq ? p : far(p) > far(q) ? p : q, name = o.label ?? "";
    /* the way in from the road: a gate before a front door, a front door before a barn's; of two, the one nearer the map's south */
    const s = (/\bgate(way)?\b/.test(name) && !/\b(inner|ward|guardroom|lodge)\b/.test(name) ? 200 : /\bfront door\b|\btomb house/.test(name) ? 100 : 0) + at[1] - Math.abs(at[0] - mid[0]) * .2;
    if (!door || s > door.s) door = { s, at, out }; }
  if (door) want = [door.at[0] + door.out[0] * 3.5, door.at[1] + door.out[1] * 3.5];
  let best = [Math.floor(model.cols / 2), Math.max(0, model.rows - 3)], low = Infinity;
  for (let j = 0; j < model.rows; j++) for (let i = 0; i < model.cols; i++) { if (!model.fits(i, j) || indoors(i + .5, j + .5)) continue;
    const v = [i + .5 - (door?.at[0] ?? 0), j + .5 - (door?.at[1] ?? 0)]; if (door && v[0] * door.out[0] + v[1] * door.out[1] < 1) continue;   /* on the road's side of the gate */
    const d = Math.hypot(i + .5 - want[0], (j + .5 - want[1]) * (door ? 1 : 2)) + (onPath(i, j) ? 0 : 1); if (d < low) { low = d; best = [i, j]; } }
  return best;
}
/** Would someone about to come through this door see the point? The door stands open and they stand a square back from it. */
export function seenThrough(model, way, inward, [x, y]) {
  const ox = way.at[0] - inward[0], oy = way.at[1] - inward[1], along = (x - ox) * inward[0] + (y - oy) * inward[1]; if (along <= 1) return false;
  const hx = ox + (x - ox) / along, hy = oy + (y - oy) / along, off = Math.abs((hx - way.at[0]) * inward[1]) + Math.abs((hy - way.at[1]) * inward[0]);
  return off <= .5 && model.sees([hx + inward[0] * .05, hy + inward[1] * .05], [x, y]);
}
/** The way a door opens into a room, as a step of one square: [dx, dy]. */
export function inwardOf(room, way, cols) {
  const inside = new Set(room.squares), has = (x, y) => inside.has(Math.floor(y) * cols + Math.floor(x));
  /* a door lies on a line of the grid: across that line first, so a corner or a shelf beside it can't turn it round */
  const whole = v => Math.abs(v - Math.round(v)) < .1, dirs = whole(way.at[0]) && !whole(way.at[1]) ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 1], [0, -1], [1, 0], [-1, 0]];
  for (const [a, c] of dirs) if (has(way.at[0] + a * .5 + (a ? 0 : .01), way.at[1] + c * .5 + (c ? 0 : .01)) && !has(way.at[0] - a * .5 + (a ? 0 : .01), way.at[1] - c * .5 + (c ? 0 : .01))) return [a, c];
  const dx = room.centre[0] + .5 - way.at[0], dy = room.centre[1] + .5 - way.at[1]; return Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy) || 1];
}
/** How many can lie in wait in a room without being seen by whoever opens its door: flat to the door's own wall, or where something hides them,
    a square and a half apart, away from the windows. */
export function hides(b, r) {
  const f = b.floors[r.floor], m = f.model, door = wayIn(b, r); if (!door?.at) return Infinity; const inward = inwardOf(r, door, m.cols), eye = [door.at[0] + inward[0] * .5, door.at[1] + inward[1] * .5], got = [];
  for (const k of r.squares) { const i = k % m.cols, j = Math.floor(k / m.cols), x = i + .5, y = j + .5; if (!m.fits(i, j) || f.bad.has(k) || f.panes.has(k) || f.feet[k] < 15 || Math.max(Math.abs(x - door.at[0]), Math.abs(y - door.at[1])) < .9 || seenThrough(m, door, inward, [x, y])) continue;
    if (m.sees(eye, [x, y]) && (x - door.at[0]) * inward[0] + (y - door.at[1]) * inward[1] > 1.1) continue;
    if (got.every(q => Math.hypot(q[0] - x, q[1] - y) >= 1.5)) got.push([x, y]); }
  return got.length;
}
