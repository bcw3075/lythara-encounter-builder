/* Who starts in which room of a place with rooms and floors (building.mjs), and why. One fight stays one fight: the group has a heart, the room most
   of them are in, and everyone awake starts near enough to walk there by the second round. Each creature then goes where it would be: guards by the
   way in, a leader in the room behind, ambushers in the rooms beside, beasts in the stable, sleepers in the beds. The GM's own choice for a creature
   (`pins`) always stands. Pure and seeded. The numbers are starting points judged on pictures of real places (docs/features/places.md). */
import { MOOD_WINDOW } from "./place.mjs";
import { hides, takes, walkOver } from "./building.mjs";
const hashf = (a, b, c) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Walking feet from the heart within which a creature joins the fight in the second round: Speed 25, three actions a round, a door to open. */
export const TOGETHER = 60;
/** The same in a lair, for one not expecting a fight: it is about its own business and comes when it hears. */
export const LAIR_REACH = 120;
/** Clear squares a combatant wants (battle-map-design, section 3: 6 to 10); a room holds the monsters and the party. */
export const EACH = 8;
/** An animal nobody gave another part (the Build window starts every row as a brute) goes where animals do, never into a bed. */
export const partOf = c => c.animal && c.role === "brute" ? "beast" : c.role;
/** Never in a bed: an animal whatever its part is (a guard dog too), and anything given an animal's part. */
export const noBed = c => !!c.animal || c.role === "beast";
/** The party comes into the room too. */
const PARTY = 4;
const ORDER = { guard: 1, ambusher: 2, brute: 3, beast: 4, ranged: 5, caster: 6 };
/* what each mood's fight is about, by what a room is for */
const HEART = {
  ambush: { hall: 3, guard: 2.5, work: 2, outside: .5, beast: 1.5, pass: 1, store: 1, tomb: 1, den: 1.5, sleep: .5, high: 0 },
  lair: { hall: 3, tomb: 2.2, guard: 2, work: 1.5, sleep: 1.2, den: 1.4, store: 1.5, beast: 1, pass: -1, high: -2.5, outside: -1.5 },
  patrol: { outside: 3, pass: 2.5, guard: 1.5, high: 1.5, hall: 1, work: .5, beast: .5, store: 0, tomb: 0, den: 0, sleep: -1 },
  chase: { hall: 2.5, outside: 2, work: 1.5, guard: 1.5, pass: 1, beast: 1, store: .5, tomb: .5, den: 1, sleep: 0, high: 0 },
  standoff: { hall: 3.5, guard: 2, outside: 2, work: 1, beast: 1, tomb: 1, pass: 0, store: 0, den: 1, sleep: -1, high: 0 }
};
/* a room nobody told us the use of: a big one is a hall, a narrow one with many doors a passage, the rest a store */
const useFor = r => r.use ?? (r.clear >= 40 ? "hall" : r.ways.length >= 3 ? "pass" : "store");
/** How much of a room a creature takes: one for Medium, more for the bigger. */
export const weight = n => n <= 1 ? 1 : n * n * .75;
/** How many Medium monsters start in a room before it counts as full. */
export const capacity = r => Math.max(1, Math.floor(r.clear / EACH));
const windowScore = (d, [lo, hi]) => d < lo ? Math.max(-1, 1 - (lo - d) / Math.max(10, lo) * 2) : d > hi ? Math.max(-1, 1 - (d - hi) / 40) : 1;
const plain = s => String(s ?? "").toLowerCase().replace(/^the /, "").trim();
/* what a room may be called: its name, that name without what stands in brackets, and what the brackets say it is ("the main room (kitchen and hearth)") */
const COMPASS = /^(north|south|east|west)([- ](east|west))?( \d+)?$/;
const callings = name => { const full = plain(name), [, main, more] = /^(.*?)\s*\((.*)\)$/.exec(full) ?? [null, full, ""]; return [...new Set([full, main, ...(main === "threshing barn" ? ["barn"] : []), ...more.split(/ and |, /).filter(w => w && !COMPASS.test(w))])]; };   /* a farm's barn by its plain name too (Map Generator 0.21.0 calls it the threshing barn) */
/** The room a text names ("asleep in the wine cellar"), the longest name first, or null; one it only passes ("past the smithy", "outside the barn") is not
    named. loose: the text is only a room's name as somebody typed it, so "kitchen" finds "the lower kitchen" too. */
export function roomNamed(b, text, { loose = false } = {}) {
  const t = plain(text).replace(/[’]/g, "'"); if (!t) return null; const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), rooms = b.rooms.filter(r => r.name && !/^room \d+$/.test(r.name) && r.name !== "outside");
  const hits = rooms.flatMap(r => callings(r.name).filter(w => new RegExp(`(?<!\\b(past|pass(?:es|ed|ing)?(?: by| through)?|(?:walk|go|ride|march)(?:s|es|ing)? by|in front|leav(?:es|ing)|round|around|outside|near|behind|beyond|towards?|from)( of)? (the )?)(?<![a-z])${w === "barn" ? "(?<!threshing )" : ""}${esc(w)}(?![a-z])`).test(t)).map(w => [r, w])).sort((a, c) => c[1].length - a[1].length || a[0].n - c[0].n);
  return hits[0]?.[0] ?? (loose ? rooms.find(r => new RegExp(`(?<![a-z])${esc(t)}(?![a-z])`).test(plain(r.name))) : null) ?? null;
}
/** The piece of furniture (or the well in the yard) a word names, on a place the Map Generator built: { room, at: [x, y] }, or null. */
export function pieceNamed(b, word) {
  const t = plain(word).replace(/^(a|an|by|near|at) (the )?/, ""); if (!t) return null; const re = new RegExp(`(?<![a-z])${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z])`);
  const all = b.floors.flatMap(f => (f.plan?.pieces ?? []).map(p => ({ f, p, own: p.kind === t }))).filter(({ p, own }) => own || re.test(plain(p.label))).sort((x, y) => y.own - x.own);
  const found = all.flatMap(({ f, p }) => { const at = [p.x + p.w / 2, p.y + p.h / 2], room = roomRound(b, f, p, at); return room ? [{ room, at }] : []; });
  /* one people can walk to before one in a cell or behind a locked door */
  return found.find(x => useFor(x.room) !== "shut" && x.room.near != null) ?? found.find(x => useFor(x.room) !== "shut") ?? found[0] ?? null;
}
/* the room a piece stands in: the one whose walls are round its middle (a deep oven's nearest free square can lie on the far side of the wall); in the
   open, the nearest */
function roomRound(b, f, p, at) {
  const m = f.model, here = b.rooms.filter(r => r.floor === f.index), rects = (f.plan?.rooms ?? []).filter(q => at[0] > q.x && at[0] < q.x + q.w && at[1] > q.y && at[1] < q.y + q.h).sort((x, y) => x.w * x.h - y.w * y.h);
  for (const q of rects) { let best = null, most = 0; for (const r of here) { const n = r.squares.filter(k => { const x = k % m.cols + .5, y = Math.floor(k / m.cols) + .5; return x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h; }).length; if (n > most) { most = n; best = r; } } if (best) return best; }
  if (rects.length) return null;
  let best = null, low = Infinity; for (const r of here) if (r.outside || !f.plan?.rooms) for (const k of r.squares) { const d = Math.hypot(k % m.cols + .5 - at[0], Math.floor(k / m.cols) + .5 - at[1]); if (d < low) { low = d; best = r; } }
  return low <= Math.max(p.w, p.h) / 2 + 1.5 ? best : null;
}
/* what the brief's words say is going on, and the rooms it goes on in (the Map Generator's purposes) */
const CUES = [
  ["rite", /\b(rites?|rituals?|pray(s|ing|ers?)?|worship\w*|ceremon\w+|sacrific\w+|chant\w*|congregation)\b/i, ["nave", "sanctuary", "chapel", "sidechapel", "crypthall"]],
  ["goods", /\b(unload\w*|loading|goods|crates?|barrels?|cargo|smuggl\w+|sacks?|stash\w*)\b/i, ["store", "cellar", "barn", "granary", "millroom", "shop"]],
  ["ease", /\b(drink\w*|dice|cards|feast\w*|supper|dinner|eating|revel\w*|carous\w*)\b/i, ["taproom", "commonroom", "greathall", "living", "dining"]],
  ["study", /\b(at study|studying|reading|scrolls?|books?|research\w*)\b/i, ["study", "parlour", "vestry"]],
  ["cooking", /\b(cook(s|ing)?|baking|butchering)\b/i, ["kitchen", "bakehouse"]],
  ["forge", /\b(forging|hammering|at the (forge|anvil))\b/i, ["smithy"]],
  ["dead", /\b(the dead|undead|risen|graves?|coffins?|tombs?)\b/i, ["crypthall", "tomb", "tombhouse"]]
];
/** What the text says they are doing: { kind, rooms: [purpose] }, or null. */
export const cueOf = text => { const c = CUES.find(([, re]) => re.test(text)); return c ? { kind: c[0], rooms: c[2] } : null; };
/** "Indoors", "in the house": nobody of theirs stands outside. "Upstairs": on a floor over the one the party comes in on. */
const INDOORS = /\b(indoors|inside|(in|into|at|over) the \w* ?(house|inn|tavern|keep|tower|manor|temple|mill|crypt|smithy|shop|castle))\b/i, UPSTAIRS = /\bupstairs\b/i;
const beside = (a, b) => a.ways.some(w => w.to === b.n && !w.shut) || b.ways.some(w => w.to === a.n && !w.shut);

/* how well a bedroom suits a chief who takes a room for their own: the best one in the house, not the maid's closet or the children's beds */
const chamberFit = r => /\b(best|great|lord|lady|master|keeper|innkeeper|shopkeeper|captain|guest)/.test(r.name) ? .5 : /\b(child\w*|maid|servants?|apprentices?|farmhands?|closet|stair)\b/.test(r.name) || ["store", "stairroom", "corridor"].includes(r.purpose) ? -1 : r.beds > 1 ? -.4 : 0;

/* does it open into the rest of the place? */
const leads = r => r.near != null || r.ways.some(w => !w.shut);

/** The heart: { room, why }, or null when no room will do. */
export function heartOf(b, creatures, { mood = "ambush", seed = 1, text = "" } = {}) {
  const W = HEART[mood] ?? HEART.ambush, win = MOOD_WINDOW[mood] ?? MOOD_WINDOW.default, awake = creatures.filter(c => c.state !== "asleep"), who = awake.length >= creatures.length / 2 ? awake : creatures, abed = who !== awake;
  const named = roomNamed(b, text), cue = cueOf(text), indoorsSaid = INDOORS.test(text), upSaid = UPSTAIRS.test(text), need = who.reduce((a, c) => a + weight(c.n), 0), beasts = who.filter(c => c.role === "beast").length > who.length / 2, deepest = Math.max(1, ...b.rooms.map(r => r.near ?? 0)), quiet = who.filter(c => c.state !== "alert").length > who.length / 2;
  /* every door in is locked: the party has to break one, and they are inside all the same */
  const shutOut = b.rooms.every(r => r.outside || r.near == null);
  let best = null;
  for (const r of b.rooms) { const use = useFor(r); if (use === "shut" && r !== named) continue;
    let s = W[use] ?? 0; const can = who.filter(c => takes(r, c.n)).length / who.length;
    if (r === named) s += 8; if (cue?.rooms.includes(r.purpose)) s += 2.5; if (r.outside && !r.ward && indoorsSaid) s -= 4; if (upSaid && b.floors[r.floor].elev > b.floors[b.at].elev) s += 3;
    if (r.party) s -= r.outside ? 1 : 6; if (r.near == null) s -= shutOut && leads(r) ? 0 : 8;
    s -= (1 - can) * 6; s += Math.min(1, capacity(r) / (need + PARTY)) * 3.5 - (r.free < need ? 2 : 0);
    if (mood === "lair") s += (r.near ?? 0) / deepest * (abed ? .2 : 1.2); else if (r.outside && r.size >= 100) s += .5; else if (r.near != null) s += windowScore(r.near, win) * 1.2;
    if (r.ways.filter(w => !w.shut).length > 1) s += mood === "chase" ? 1.5 : .3;
    /* a castle's ward has its walls about it; and nobody walks a round, waits or runs up in the bedrooms */
    if (r.ward && ["standoff", "patrol", "ambush"].includes(mood)) s += 2; if (["patrol", "chase", "ambush"].includes(mood) && r.floor !== b.at && !abed) s -= 1.5;
    /* an ambush indoors springs where they step in, not in the passage behind it, where all but one would queue at a door */
    if (mood === "ambush" && !r.outside && !abed) { if (use === "pass") s -= 1.5; if (r.floor === b.at && r.ways.some(w => !w.shut && !w.stair && b.rooms.find(q => q.n === w.to)?.outside) && r.near <= 40) s += 1.5; }
    if (quiet) s -= r.seen * 1.5;
    if (beasts) s += use === "beast" ? 3 : use === "outside" ? 1 : r.use && !["store", "tomb"].includes(use) ? -3 : 0;
    if (abed) s += use === "sleep" ? 3 + Math.min(1, r.beds / creatures.length) * 3 : 0;
    if (/\bsealed\b/.test(r.name)) s -= 1.5;
    s += hashf(seed, r.n, 77) * .5;
    if (!best || s > best.s) best = { s, room: r }; }
  if (!best) return null;
  const r = best.room;
  return { room: r, why: r === named ? "the brief names it" : abed ? "where the beds are" : { lair: "the heart of the place", patrol: "on their round", chase: "with a second way out", standoff: "the room to face someone in", ambush: "where the party must come" }[mood] ?? "" };
}

/* where the heart is in its room: its middle, but on open ground the party is on, a first contact's walk away from it */
function meeting(b, H, mood, quiet) {
  if (!H.outside || !H.party) return H.centre;
  const f = b.floors[H.floor], m = f.model, win = MOOD_WINDOW[mood] ?? MOOD_WINDOW.default, want = Math.min(60, (win[0] + win[1]) / 2); let best = H.centre, low = Infinity;
  for (const k of H.squares) { if (!Number.isFinite(f.feet[k]) || m.occupied[k] || f.bad.has(k)) continue; const i = k % m.cols, j = Math.floor(k / m.cols), road = mood === "patrol" && f.path.has(k) ? 40 : 0, edge = Math.min(i, j, m.cols - 1 - i, m.rows - 1 - j), v = Math.abs(f.feet[k] - want) + Math.max(0, 3 - edge) * 8 + (quiet ? 1 : -1) * f.seen[k] * 25 - road; if (v < low) { low = v; best = [i, j]; } }
  return best;
}
/** A room for each creature. creatures: the expanded list ({ key, group, n, role, state, label, anchor, leader }); pins: { key: room number, or { n, by, why } }: the GM's own, or
    Angel's (by "angel": left aside where the creature doesn't fit); all: a room number for everyone else, or null. Answers { posts: { key: { n, why, by, at: the piece they keep by } }, heart: { n, why }, feet: walking feet from the heart
    [floor][square], warnings }. */
export function postAll(b, creatures, { mood = "ambush", seed = 1, text = "", pins = {}, all = null, heartWas = null } = {}) {
  creatures = creatures.map(c => ({ ...c, role: partOf(c) }));
  const warnings = [], posts = {}, room = n => b.rooms.find(r => r.n === n) ?? null, used = new Map(b.rooms.map(r => [r.n, { w: 0, who: [] }]));
  const forced = all != null ? room(all) : null, pinned = c => { const p = pins[c.key], own = p != null && typeof p === "object" ? p : { n: p, by: "gm", why: "your pick" }, r = p != null ? room(own.n) : null; return r ? { r, own } : null; };
  /* the room the brief keeps one in: by its name, or by a thing that stands in it */
  const keptBy = new Map(creatures.filter(c => c.anchor).map(c => { const r = roomNamed(b, c.anchor, { loose: true }); return [c.key, r ? { room: r } : pieceNamed(b, c.anchor)]; }));
  let heart = forced ? { room: forced, why: "" } : room(heartWas) ? { room: room(heartWas), why: "" } : heartOf(b, creatures, { mood, seed, text });
  /* where the rooms already chosen put more than half of those awake (or of all, when most sleep), and no more than a third stay at the heart, the fight is
     there; never in a room nobody walks out of, unless all of them are in it */
  if (heart && !forced) { const n = new Map([[heart.room, 0]]), put = r => n.set(r, (n.get(r) ?? 0) + 1); const awake = creatures.filter(c => c.state !== "asleep"), who = awake.length >= creatures.length / 2 ? awake : creatures; for (const c of who) { const p = pinned(c), r = p && (p.own.by !== "angel" || takes(p.r, c.n)) ? p.r : keptBy.get(c.key)?.room; put(r ?? heart.room); }
    const [r] = [...n].reduce((a, x) => x[1] > a[1] ? x : a); if (r !== heart.room && (n.get(r) === who.length || n.get(r) > who.length / 2 && n.get(heart.room) <= who.length / 3 && leads(r) && useFor(r) !== "shut")) heart = { room: r, why: "" }; }
  if (!heart) return { posts, heart: null, feet: null, warnings: ["This place has no room anyone can stand in."] };
  const cue = cueOf(text), indoorsSaid = INDOORS.test(text) && (!heart.room.outside || heart.room.ward), upSaid = UPSTAIRS.test(text) && b.floors[heart.room.floor].elev > b.floors[b.at].elev, H = heart.room, middle = meeting(b, H, mood, creatures.filter(c => c.state !== "alert").length > creatures.length / 2), feet = walkOver(b, b.floors.map((_, k) => k === H.floor ? [middle] : [])), from = new Map(b.rooms.map(r => [r.n, Math.min(...r.squares.map(k => feet[r.floor][k]))]));
  /* on the party's way to the heart: no more than a square or two round */
  const route = r => r.near != null && H.near != null && r.near + from.get(r.n) <= Math.max(H.near, 0) + 20;
  const indoors = b.rooms.filter(r => !r.outside && r !== H && route(r) && !r.party && useFor(r) !== "high").sort((x, y) => x.near - y.near), front = H.outside ? (H.ward ? indoors.find(r => useFor(r) === "guard") : null) ?? H : indoors.find(r => from.get(r.n) <= TOGETHER) ?? H;
  /* up on a castle's walls, looking down on the fight: near by eye, however long the walk */
  const above = r => useFor(r) === "high" && H.outside && b.floors[H.floor].sees?.includes(r.floor) && Math.min(...r.squares.map(k => Math.hypot(k % b.floors[r.floor].model.cols - middle[0], Math.floor(k / b.floors[r.floor].model.cols) - middle[1]))) * 5 <= TOGETHER;
  const put = (c, r, why, by) => { posts[c.key] = { n: r.n, why, by }; const u = used.get(r.n); u.w += weight(c.n); u.who.push(c); };
  const order = creatures.map((c, k) => [c, k]).sort((x, y) => (x[0].leader ? 0 : ORDER[x[0].role] ?? 9) - (y[0].leader ? 0 : ORDER[y[0].role] ?? 9) || x[1] - y[1]);
  /* the chosen ones first, so the others fill in round them */
  for (const [c] of order) { const pin = pinned(c); if (!pin) continue; const { r, own } = pin;
    if (own.by === "angel" && !takes(r, c.n)) { warnings.push(`${c.label}: too big for ${r.name}, Angel's pick, so the builder chose.`); continue; }
    put(c, r, own.why ?? "", own.by ?? "gm"); const by = keptBy.get(c.key); if (by?.at && by.room === r) posts[c.key].at = by.at;
    if (!takes(r, c.n)) warnings.push(`${c.label}: ${r.comesIn === "none" ? "nothing gets in there" : `too big for ${r.name}`}, by the ways in and the free ground.`); }
  const masters = order.some(([c]) => !noBed(c)), moved = new Map(), spots = mood === "ambush" && !H.outside ? Math.max(2, hides(b, H)) : Infinity;
  for (const [c, k] of order) { if (posts[c.key]) continue;
    if (forced) { put(c, forced, "", "all"); if (!takes(forced, c.n)) warnings.push(`${c.label}: ${forced.comesIn === "none" ? `nothing gets into ${forced.name}` : `too big for ${forced.name}`}, by the ways in and the free ground.`); continue; }
    const kept = keptBy.get(c.key), named = kept?.room; if (c.anchor && !named && !warnings.some(w => w.includes(`"${c.anchor}"`))) warnings.push(`This place has no "${c.anchor}", so the builder chose a room for whoever the brief puts there.`); if (named) { put(c, named, "the brief puts them there", "brief"); if (kept.at) posts[c.key].at = kept.at; continue; }
    const asleep = c.state === "asleep", easy = c.state === "unaware", reach = asleep ? Infinity : easy && mood === "lair" ? LAIR_REACH : TOGETHER, big = weight(c.n);
    let best = null;
    /* near enough and fitting; then fitting, wherever; then anywhere at all */
    for (const strict of [2, 1, 0]) {
      for (const r of b.rooms) { const use = useFor(r), u = used.get(r.n), up = above(r), d = up ? 0 : from.get(r.n), home = r === H;
        if (strict && !takes(r, c.n) || strict === 2 && (d > reach || (r.party && !r.outside))) continue;
        if (use === "shut" && !home) continue; if (r.free < c.n * c.n || !Number.isFinite(d) && !home) continue;
        const near = home || beside(r, H), deeper = (r.near ?? 0) > (H.near ?? 0) + 5, mates = u.who.filter(x => x.group === c.group).length, watch = u.who.filter(x => x.role === "guard").length, over = u.w + big - capacity(r);
        let s = 0, why = home ? "with the others" : near ? r.outside && H.outside ? "close by" : r.outside ? takes(H, c.n) ? "just outside" : "just outside, too big to get in" : H.outside ? "indoors, close by" : "in the next room" : "close by";
        if (asleep) { const left = r.beds - u.who.filter(x => x.state === "asleep" && x.n <= 1 && !noBed(x)).length;
          if (left > 0 && c.n <= 1 && use !== "shut" && !noBed(c)) { s = 5 - d / 60; why = "in bed"; } else if (noBed(c) && use === "beast") { s = 4 - d / 60; why = "asleep on the straw"; } else { s = (home ? 1.5 : 0) + (["store", "beast", "sleep", "hall", "tomb"].includes(use) ? 1 : -2) - d / 60; why = "asleep on the floor"; }
          if (use === "outside" || use === "high") s -= 3;
        } else if (c.leader) { s = home ? 2 : 0; const fine = { den: 1, hall: .6, sleep: .4, tomb: .6, store: -1.6, work: -1 }[use]; if (["lair", "standoff"].includes(mood) && !home && deeper && d <= (["den", "sleep"].includes(use) ? 90 : 45) && fine != null) { s += (mood === "lair" ? 2.6 : 1) + fine - Math.max(0, d - 45) / 40 + (use === "sleep" ? chamberFit(r) : 0); why = "in a room of their own behind"; } if (home) why = "behind the others"; if (cue?.kind === "rite" && b.floors[r.floor].focus.some(q => q.kind === "altar" && r.squares.includes(b.floors[r.floor].model.idx(Math.floor(q.at[0]), Math.floor(q.at[1])))) && (home || near)) { s += 4; why = "at the altar"; } if (["pass", "outside", "high"].includes(use) && !home) s -= 2;
        } else switch (c.role) {
          case "guard": { s = home ? 1.6 : near ? .8 : 0; if (r === front) { s += 2.2; why = home ? "by the way in" : "between the party and the others"; } if (use === "guard") { s += 1; }
            if (r.outside && !home && ["lair", "standoff", "patrol"].includes(mood) && c.state === "alert") { s += 1.8; why = "on watch outside the door"; }
            if (up && c.state === "alert") { s += 1.8; why = "on watch on the wall"; } if (r.hold.length && near && !home) s += .5; if (deeper && !home) s -= 1; s -= Math.max(0, watch - 1) * 1.4; if (home && r.outside && !r.ward) why = mood === "patrol" ? "on their round" : "with the others"; break; }
          case "ambusher": { s = home ? 2 : 0; const side = !home && !["pass", "outside", "high"].includes(use) && (beside(r, H) || beside(r, front)); if (side) { s += mood === "ambush" || c.state === "hidden" ? 2.8 : 1.5; why = H.outside ? "indoors, close by" : "in the room beside"; } if (home) { why = "lying in wait"; if (spots < Infinity && u.w < spots) s += 1.6; } s -= u.who.filter(x => x.role === "ambusher").length * .7; if (!near && !side) s -= 1; break; }
          case "beast": { s = home ? 3 : near ? .6 : 0; if (home && masters && r.use && !["beast", "store", "outside"].includes(use)) why = "at their masters' feet"; if (use === "beast") { s += 2.6; why = "where the animals are kept"; } else if (r.outside && !home) { s += 1.2; why = "loose outside"; } else if (!home && !["store", "tomb", null].includes(r.use)) s -= 2.5; break; }
          case "ranged": { s = home ? 4 : near && easy ? .4 : -.5; if (up) { s += 5.2; why = "up where they can shoot down"; } if (home) why = "with a long view of the way in"; break; }
          case "caster": { s = home ? 3 : near && deeper ? 1.2 : 0; if (home) why = "at the back"; if (home && r.clear < 24 && u.w >= 2) s -= 1.2; break; }
          default: s = home ? 3 : near ? .8 : 0; if (home && c.state === "hidden") why = "lying in wait"; if (cue?.kind === "dead" && use === "tomb" && !home) { s += 3.9 - u.who.length * .9; why = "by the graves they lay in"; }
        }
        if (cue?.kind === "rite" && !c.leader && !["guard", "beast"].includes(c.role)) { if (home) { s += 1; why = "at the rite"; } }
        else if (easy && !c.leader && c.role !== "guard" && c.role !== "beast") { s += ["hall", "work"].includes(use) ? .9 : use === "sleep" ? .2 : ["pass", "store"].includes(use) ? -.5 : 0; s -= Math.max(0, u.who.length - 1) * (mood === "lair" ? .55 : .25); if (!home && s > 1) why = { hall: "at their ease", work: "at work", sleep: "in their room", store: "fetching something", outside: "out in the yard" }[use] ?? why; }
        /* an ambush spills into the next room once the first has no more places to hide in, and waits by the door between */
        if (c.state === "hidden" && home && !H.outside && u.w >= spots) s -= 3; if (c.state === "hidden" && near && !home && !r.outside && !up && spots < Infinity && d <= 45) { s += .8; if (c.role !== "ambusher") why = "in the next room, by the door between"; }
        if (!home && d > TOGETHER && !asleep) s -= .8;
        if (mates && mates < 4 && !asleep) s += .5; if (asleep && mates) s += .6;
        if (over > 0 && u.w > 0) s -= c.role === "beast" && home ? over * .3 : (c.role === "ranged" && home || cue?.kind === "rite" && home ? .3 : 1.5) + over * (home && cue?.kind === "rite" ? .3 : 1); if (r.party && c.state !== "alert") s -= 1.5; if (c.state === "hidden" || easy) s -= r.seen;
        if (/\bsealed\b/.test(r.name)) s -= 2;
        /* the brief's own words: indoors, upstairs (one who keeps watch may still stand below) */
        if (r.outside && !r.ward && indoorsSaid) s -= 4; if (upSaid && c.role !== "guard" && b.floors[r.floor].elev <= b.floors[b.at].elev) s -= 3;
        s += hashf(seed, r.n, k) * .6;
        if (!best || s > best.s) best = { s, r, why }; }
      if (best) { if (strict < 2) { const k = `${strict ? `no room within ${reach} feet of the others has a place for them` : "too big for every room here"}, so they start ${best.r.outside ? "outside" : `in ${best.r.name}`}`; moved.set(k, [...moved.get(k) ?? [], c.label]); } break; }
    }
    if (best) put(c, best.r, best.why, "builder"); else warnings.push(`${c.label}: no space left in this place.`);
  }
  for (const [k, who] of moved) warnings.push(`${who.join(", ")}: ${k}.`);
  return { posts, cue: cue?.kind ?? null, mood, above: b.rooms.filter(above).map(r => r.n), heart: { n: H.n, why: heart.why, at: middle }, front: front.n, feet, warnings };
}
