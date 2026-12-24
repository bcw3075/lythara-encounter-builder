/* Build Encounter on places with rooms and floors (scripts/building.mjs, posts.mjs, stand.mjs, builder.mjs `prepare`), on real places from Angel's Map
   Generator (a clone beside this repo, or MAPGEN_REPO). First what a GM would expect in places read by eye, then rules that must hold everywhere:
   every kind and size, mood, start and creature size. Run: node tools/test/places.mjs (quick: a sample of the sweep). The sweep
   runs in four processes, each with every fourth kind. */
import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url";
import { BUILDINGS, C, LEVEL, globals, live, placeFromBrief, sceneOf } from "./placescene.mjs";
const { applyReplace, clear, clearPreview, place, prepare, prepareReplace, readBuilding, roomFacts, showPreview, summary } = await import("../../scripts/builder.mjs"), { inwardOf, takes } = await import("../../scripts/building.mjs"), { postAll, roomNamed } = await import("../../scripts/posts.mjs");
const { MIN_FEET, cacheSpot } = await import("../../scripts/stand.mjs"), { PLACE_PROMPT, cleanPlaceAnswer, placeAsk } = await import("../../scripts/postask.mjs"), { MOODS, STATES } = await import("../../scripts/brief.mjs"), { whoHtml } = await import("../../scripts/ui/places.mjs");
let ok = 0, bad = 0; const t = (name, pass, got) => { if (pass) ok++; else { bad++; if (bad <= 40) console.log(`FAIL ${name}${got !== undefined ? `: ${JSON.stringify(got)?.slice(0, 300)}` : ""}`); } };
const quick = process.argv.includes("quick"), SHARDS = 4, shard = process.argv.find(a => /^shard=/.test(a))?.slice(6);
if (shard == null) { const codes = await Promise.all(Array.from({ length: SHARDS }, (_, k) => new Promise(res => spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), `shard=${k}`], { stdio: "inherit" }).on("close", res)))); console.log(`places: ${codes.some(c => c !== 0) ? "failed" : "all passed"}`); process.exit(codes.some(c => c !== 0) ? 1 : 0); }
const creatures = { m: { name: "Bandit", level: 1, size: "med" }, c: { name: "Bandit Mage", level: 3, size: "med" }, g: { name: "Watchman", level: 1, size: "med" }, l: { name: "Ogre", level: 3, size: "lg" }, h: { name: "Giant", level: 7, size: "huge" }, w: { name: "Wolf", level: 1, size: "med" } };
const row = (uuid, count, role, state, more = {}) => ({ uuid, name: creatures[uuid].name, count, role, state, ...more });
const made = new Map(), spec = (kind, size, more = {}) => ({ kind, size, means: "comfortable", seed: 1, upper: 1, cellar: true, ...more });
const sceneFor = (kind, size, opts = {}, more = {}) => { const k = JSON.stringify([kind, size, more]); if (!made.has(k)) made.set(k, placeFromBrief(spec(kind, size, more))); const s = sceneOf(made.get(k), opts); globals({ scene: s, creatures }); return s; };
const roomOf = (p, q) => p.building.rooms.find(r => r.n === q.room), named = (p, key) => { const q = p.plan.placed.find(x => x.key === key); return q ? roomOf(p, q).name : null; };

/* ---------- places read by eye ---------- */
if (shard === "0") {
{ const s = sceneFor("inn", "medium"), b = await readBuilding(s);
  t("inn: three floors, the ground first", b.floors.length === 3 && b.floors[0].id === "ground" && b.at === 0, b.floors.map(f => f.id));
  const by = n => b.rooms.find(r => r.name === n);
  t("inn: the common room is a hall, the kitchen for work, the guest rooms for sleep", by("the common room")?.use === "hall" && by("the kitchen")?.use === "work" && b.rooms.some(r => r.use === "sleep" && r.beds > 0));
  t("inn: every room upstairs is reached by the stairs", b.rooms.filter(r => r.floor === 1 && r.use !== "shut").every(r => Number.isFinite(r.near)), b.rooms.filter(r => r.near == null).map(r => r.name));
  t("inn: numbered without a gap", b.rooms.every((r, k) => r.n === k + 1));
  const p = await prepare(s, { name: "Den", mood: "lair", bands: [{ key: "gang", leader: { row: 1, n: 0 } }], creatures: [row("m", 4, "brute", "unaware", { band: "gang" }), row("c", 1, "caster", "unaware", { band: "gang" })] }, { seed: 1 });
  t("inn lair: the heart is the common room", p.building.rooms.find(r => r.n === p.post.heart.n).name === "the common room");
  t("inn lair: the leader has a room of their own beside it", p.list.find(c => c.key === "c1-0").leader && named(p, "c1-0") !== "the common room" && p.plan.placed.find(q => q.key === "c1-0").heart <= 60, named(p, "c1-0"));
  t("inn lair: numbered as their tokens will be", p.list.map(c => c.label).join() === "Bandit 1,Bandit 2,Bandit 3,Bandit 4,Bandit Mage", p.list.map(c => c.label));
  const q = await prepare(s, { name: "Night", mood: "lair", creatures: [row("m", 5, "brute", "asleep"), row("g", 1, "guard", "alert")] }, { seed: 1 });
  t("inn at night: every sleeper on a bed", q.plan.placed.filter(x => x.state === "asleep").every(x => { const f = q.building.floors[x.floor]; return f.beds.some(z => z.squares.includes(f.model.idx(x.i, x.j))); }));
  const c = await prepare(s, { name: "Cellar", mood: "lair", creatures: [row("m", 2, "brute", "unaware", { anchor: "cellar" })] }, { seed: 1 });
  t("a room the brief names is used", c.plan.placed.every(x => /cellar/.test(roomOf(c, x).name)), c.plan.placed.map(x => roomOf(c, x).name));
  t("the text of the brief can name the heart", (await prepare(s, { name: "K", mood: "lair", doing: "They are cooking in the kitchen", creatures: [row("m", 2, "brute", "unaware")] }, { seed: 1 })).building.rooms.find(r => r.name === "the kitchen").n === (await prepare(s, { name: "K", mood: "lair", doing: "They are cooking in the kitchen", creatures: [row("m", 2, "brute", "unaware")] }, { seed: 1 })).post.heart.n);
  t("a place the brief names that isn't here is said", (await prepare(s, { name: "C", mood: "lair", creatures: [row("m", 2, "brute", "unaware", { anchor: "cave" })] }, { seed: 1 })).warnings.filter(w => /no "cave"/.test(w)).length === 1);
  t("roomNamed: a word inside another word is no room", roomNamed(b, "the cellarer waits") === null);
  const sm = await summary(s); t("summary: rooms by name and floor, JSON-safe", sm.rooms.length === b.rooms.length && sm.floors.length === 3 && JSON.parse(JSON.stringify(sm)).rooms[0].name && roomFacts(b)[0].room === 1);
  /* pins, everyone in one room, Angel's rooms */
  const up = b.rooms.find(r => r.floor === 1 && r.use === "sleep"), pin = await prepare(s, { name: "Den", mood: "lair", creatures: [row("m", 4, "brute", "unaware")] }, { seed: 1, pins: { "c0-2": up.n } });
  t("the GM's own room holds, over any layout", pin.plan.placed.find(x => x.key === "c0-2").room === up.n && (await prepare(s, { name: "Den", mood: "lair", creatures: [row("m", 4, "brute", "unaware")] }, { seed: 77, pins: { "c0-2": up.n } })).plan.placed.find(x => x.key === "c0-2").room === up.n);
  t("a room for everyone holds", (await prepare(s, { name: "Den", mood: "lair", creatures: [row("m", 4, "brute", "unaware")] }, { seed: 1, room: { n: by("the kitchen").n, by: "gm", why: "" } })).plan.placed.every(x => x.room === by("the kitchen").n));
  t("a room that isn't there: the builder chooses, and says so", (r => r.plan.placed.length === 1 && r.warnings.some(w => /no room 99/.test(w)))(await prepare(s, { name: "D", mood: "lair", creatures: [row("m", 1, "brute", "alert")] }, { seed: 1, room: { n: 99, by: "gm", why: "" } })));
  const ask = placeAsk(p.brief, p.building, p.list, p.plan.placed);
  t("Angel's ask: every creature and room, plain data", ask.place && ask.creatures.length === 5 && ask.rooms.length === b.rooms.length && ask.creatures.find(x => x.leader)?.id === "c1-0" && JSON.stringify(ask).length < 16000, JSON.stringify(ask).length);
  t("Angel's answer: unknown rooms and creatures are left out", JSON.stringify(cleanPlaceAnswer('Here: {"rooms":{"c0-0":2,"c0-1":999,"zz":1,"c0-2":"3"},"why":" In  the back. "}', ask)) === '{"posts":{"c0-0":2,"c0-2":3},"why":"In the back."}');
  t("Angel's answer: nothing usable is refused in words", !!cleanPlaceAnswer("no idea", ask).error && !!cleanPlaceAnswer({ rooms: { x: 1 } }, ask).error && !!cleanPlaceAnswer({ rooms: null }, ask).error && !!cleanPlaceAnswer(null, ask).error);
  const big = b.rooms.find(r => !takes(r, 2) && r.use !== "shut"), lg = await prepare(s, { name: "O", mood: "lair", creatures: [row("l", 1, "brute", "alert")] }, { seed: 1, pins: { "c0-0": { n: big.n, by: "angel", why: "Angel's pick" } } });
  t("a room of Angel's too small for the creature is left aside, and said", lg.plan.placed[0]?.room !== big.n && lg.warnings.some(w => /too big/.test(w)), lg.warnings);
  t("Angel's prompt promises only what the ask holds", /holds well/.test(PLACE_PROMPT) && "holds" in ask.rooms[0] && "tooBigFor" in ask.rooms[0] && "builderPick" in ask.creatures[0]);
  const html = whoHtml(p, {}); t("the window: a line a creature, a button a floor, nothing undefined", (html.match(/data-who=/g) ?? []).length === 5 && (html.match(/data-floor=/g) ?? []).length === 3 && !/undefined|null|NaN/.test(html), html.match(/.{30}(undefined|null|NaN).{20}/)?.[0]);
  const at = cacheSpot(p.building, p.post, p.plan.placed); t("a cache: in a store, a cellar or a private room", at && ["store", "den", "sleep"].includes(p.building.rooms.find(r => r.n === at[3]).use), at); }
{ const b = await readBuilding(sceneFor("inn", "medium")), fb = await readBuilding(sceneFor("farm", "medium")), sb = await readBuilding(sceneFor("smithy", "medium")), name = (x, w, o) => roomNamed(x, w, o)?.name ?? null;
    t("a room by what its brackets say, or without them", /^the main room/.test(name(fb, "They cook in the kitchen")) && /^the main room/.test(name(fb, "asleep in the main room")) && /smithy/.test(name(sb, "at work in the workshop")));
    t("a room only passed by isn't named", name(sb, "A patrol goes past the smithy") === null && name(fb, "wolves outside the barn") === null && name(fb, "wolves in the barn") === "the barn");
    t("a room's kind as typed finds one; a text has to name it whole", /bedroom/.test(name(b, "bedroom", { loose: true })) && name(b, "a cave", { loose: true }) === null && name(b, "cellarer", { loose: true }) === null); }
{ const s = sceneFor("castle", "small"), p = await prepare(s, { name: "Gate", mood: "standoff", creatures: [row("m", 4, "brute", "alert"), row("m", 3, "ranged", "alert"), row("g", 2, "guard", "alert")] }, { seed: 1 });
  t("castle: they face the party in the ward", roomOf(p, { room: p.post.heart.n }).ward, roomOf(p, { room: p.post.heart.n }).name);
  t("castle: bowmen on the walls look down on it", p.plan.placed.filter(q => q.group === 1).some(q => roomOf(p, q).use === "high"), p.plan.placed.filter(q => q.group === 1).map(q => roomOf(p, q).name)); }
{ const s = sceneFor("crypt", "medium"), p = await prepare(s, { name: "Crypt", mood: "lair", creatures: [row("m", 5, "brute", "alert"), row("g", 2, "guard", "alert")] }, { seed: 1 });
  t("crypt: below ground, in the hall of the dead", /hall/.test(roomOf(p, { room: p.post.heart.n }).name), roomOf(p, { room: p.post.heart.n }).name);
  t("crypt: the guards stand nearer the way in than the rest", Math.max(...p.plan.placed.filter(q => q.group === 1).map(q => q.approach)) <= Math.min(...p.plan.placed.filter(q => q.group === 0).map(q => q.approach)) + 15); }
{ const s = sceneFor("farm", "medium"), p = await prepare(s, { name: "Pack", mood: "lair", creatures: [row("w", 4, "beast", "unaware")] }, { seed: 1 });
  t("farm: wolves in the barn, never the house", p.plan.placed.every(q => { const r = roomOf(p, q); return r.outside || ["beast", "store"].includes(r.use); }), p.plan.placed.map(q => roomOf(p, q).name)); }
/* what two fresh reviews of twelve pictures asked for (2026-12-24) */
{ const s = sceneFor("temple", "medium"), p = await prepare(s, { name: "Rite", mood: "lair", doing: "A cult at its rite", bands: [{ key: "cult", leader: { row: 1, n: 0 } }], creatures: [row("m", 6, "brute", "unaware", { band: "cult" }), row("c", 1, "caster", "unaware", { band: "cult" })] }, { seed: 1 }), q = p.plan.placed.find(x => x.key === "c1-0"), altar = p.building.floors[q.floor].focus.find(f => f.kind === "altar"), [x, y] = [q.i + .5, q.j + .5], off = Math.hypot(Math.max(0, Math.abs(x - altar.at[0]) - altar.w / 2), Math.max(0, Math.abs(y - altar.at[1]) - altar.h / 2));
  t("a rite: the leader before the altar, not on it", q.why === "at the altar" && off > 0 && off <= 1.1, [q.why, off]);
  t("a rite: the others in the nave", p.plan.placed.filter(z => z !== q).every(z => /nave/.test(roomOf(p, z).name)), p.plan.placed.map(z => roomOf(p, z).name)); }
{ const s = sceneFor("house", "large"), p = await prepare(s, { name: "Trap", mood: "ambush", doing: "Thugs wait in the house", creatures: [row("m", 3, "brute", "hidden"), row("m", 1, "ranged", "hidden")] }, { seed: 1 }), H = p.building.rooms.find(r => r.n === p.post.heart.n);
  t("an ambush in a house: where the party steps in, never the passage", H.use !== "pass" && !H.outside && H.ways.some(w => p.building.rooms.find(r => r.n === w.to)?.outside), H.name);
  const door = H.ways.find(w => p.building.rooms.find(r => r.n === w.to)?.outside), far = q => Math.hypot(q.i + .5 - door.at[0], q.j + .5 - door.at[1]);
  t("an ambush: one at least beside the door, the shooter back from it", p.plan.placed.some(q => q.role === "brute" && far(q) <= 3.5) && far(p.plan.placed.find(q => q.role === "ranged")) >= 3, p.plan.placed.map(q => [q.label, far(q).toFixed(1)])); }
{ const s = sceneFor("mill", "medium"), p = await prepare(s, { name: "Goods", mood: "ambush", doing: "Smugglers unload goods", creatures: [row("m", 4, "brute", "hidden")] }, { seed: 1 }), H = p.building.rooms.find(r => r.n === p.post.heart.n);
  t("words about goods: a store or the meal floor", ["store", "millroom", "barn", "cellar", "granary"].includes(H.purpose), [H.name, H.purpose]); }
{ const s = sceneFor("inn", "medium"), p = await prepare(s, { name: "Way", mood: "lair", creatures: [row("m", 2, "brute", "unaware")] }, { seed: 1 }), f = p.building.floors[p.building.at], front = p.building.rooms.find(r => r.name === "the common room").ways.find(w => p.building.rooms.find(r => r.n === w.to)?.outside), from = f.model.entry.squares[0] ?? null;
  t("the party's way in: on the path, before the front door", !!from && f.path.has(f.model.idx(from[0], from[1])) && Math.hypot(from[0] + .5 - front.at[0], from[1] + .5 - front.at[1]) <= 6, [from, front.at]); }
{ const s = sceneFor("smithy", "medium"), p = await prepare(s, { name: "Round", mood: "patrol", creatures: [row("g", 3, "guard", "alert"), row("w", 1, "beast", "alert")] }, { seed: 1 });
  t("a patrol: outdoors, apart but together, 25 feet off or more", p.plan.placed.every(q => roomOf(p, q).outside && q.heart <= 40) && Math.min(...p.plan.placed.map(q => q.approach)) >= 25, p.plan.placed.map(q => [q.approach, q.heart])); }
{ const wrong = []; for (const [kind, size] of [["manor", "medium"], ["inn", "medium"], ["house", "large"], ["temple", "medium"], ["mill", "medium"]]) { const b = await readBuilding(sceneFor(kind, size));
    for (const r of b.rooms) for (const w of r.ways) { if (!w.at || w.stair || r.outside) continue; const whole = v => Math.abs(v - Math.round(v)) < .1; if (whole(w.at[0]) === whole(w.at[1])) continue;
      const d = inwardOf(r, w, b.floors[r.floor].model.cols); if (whole(w.at[0]) ? !d[0] : !d[1]) wrong.push(`${kind} ${r.name} ${w.at}`); } }
  t("a door opens across its own wall, whatever stands beside it", wrong.length === 0, wrong.slice(0, 5)); }
{ const s = sceneFor("manor", "medium"), p = await prepare(s, { name: "Lord", mood: "standoff", doing: "The lord's household faces the party indoors", bands: [{ key: "h", leader: { row: 1, n: 0 } }], creatures: [row("g", 4, "guard", "alert", { band: "h" }), row("c", 1, "caster", "alert", { band: "h" })] }, { seed: 1 }), lord = p.plan.placed.find(q => q.key === "c1-0"), f = p.building.floors[lord.floor];
  t("a lord facing the party: at the back of the hall, away from the windows", p.plan.placed.filter(q => q.room === lord.room).every(q => q.approach <= lord.approach) && !f.panes.has(f.model.idx(lord.i, lord.j)), p.plan.placed.map(q => [q.label, q.approach])); }
{ let at = 0, n = 0; for (let seed = 1; seed <= 8; seed++) { const p = await prepare(sceneFor("house", "large"), { name: "Trap", mood: "ambush", creatures: [row("m", 4, "brute", "hidden")] }, { seed }); for (const q of p.plan.placed) { n++; const f = p.building.floors[q.floor]; if (f.panes.has(f.model.idx(q.i, q.j))) at++; } }
  t("hidden ones keep from the windows: one in four at most, where the room has nothing better", at <= n / 4, [at, n]); }
/* previewed, placed, moved and cleared, on Foundry-shaped documents */
for (const [kind, size] of [["inn", "medium"], ["keep", "medium"], ["smithy", "small"]]) {
  const s = sceneFor(kind, size), brief = { name: "Den", mood: "lair", notes: [{ title: "A clue", text: "Look here", anchor: "kitchen" }], treasureMode: "list", treasure: [{ coins: { gp: 5 }, on: "cache" }, { uuid: "Item.Ring", name: "Ring", on: "cache" }], bands: [{ key: "g", leader: { row: 1, n: 0 } }],
    creatures: [row("m", 3, "brute", "asleep", { band: "g" }), row("c", 1, "caster", "unaware", { band: "g" }), row("g", 2, "guard", "alert", { adjust: "elite" }), row("m", 1, "ambusher", "hidden"), row("l", 1, "brute", "alert")] };
  const w = live(s), hand = (await s.createEmbeddedDocuments("Drawing", [{ x: 0, y: 0 }]))[0], many = s.levels.size > 1, who = `${kind} placed`;
  const p = await prepare(s, brief, { seed: 3 }), heights = d => !many || d.elevation === s.levels.get(d.level ?? d.levels[0]).elevation.base;
  await showPreview(p); const drawn = w.kinds.Drawing.filter(d => d.id !== hand.id);
  t(`${who}: a drawing for each, the cache and the way in, on its floor`, drawn.length === p.plan.placed.length + 2 && drawn.every(d => d.hidden && (!many || d.levels.length === 1) && heights(d)), drawn.length);
  const r = await place(p), mine = s.tokens.filter(x => x.getFlag("lythara-encounter-builder", "built") === r.buildId), of = q => s.tokens.find(x => x.getFlag("lythara-encounter-builder", "key") === q.key);
  t(`${who}: the preview went, the GM's own drawing stayed`, w.kinds.Drawing.size === 1 && w.kinds.Drawing.has(hand.id));
  t(`${who}: every token where the preview had it, on its floor`, p.plan.placed.every(q => { const x = of(q); return x && x.x === p.ox + q.i * p.px && x.y === p.oy + q.j * p.px && (!many || x.level === q.level) && heights(x); }));
  t(`${who}: named as the preview named them`, p.plan.placed.every(q => of(q).name === p.list.find(c => c.key === q.key).label), p.plan.placed.map(q => [of(q).name, q.label]));
  t(`${who}: the sleepers sleep, the hidden are hidden, the leader leads`, p.plan.placed.every(q => of(q).hidden === (q.state === "hidden") && of(q).actor.conditions.includes("unconscious") === (q.state === "asleep") && of(q).getFlag("lythara-encounter-builder", "leader") === (q.key === "c1-0")));
  const cache = mine.find(x => x.getFlag("lythara-encounter-builder", "cache")), cd = drawn.find(d => d.text === "Cache");
  t(`${who}: the cache where the preview had it, with its treasure`, cache.x === cd.x && cache.y === cd.y && heights(cache) && cache.actor.coins[0].gp === 5 && cache.actor.made[0].name === "Ring");
  t(`${who}: the note on its room's floor`, w.kinds.Note.size === (p.building.rooms.some(x => /kitchen/.test(x.name)) ? 1 : 0) && w.kinds.Note.contents.every(heights), [w.kinds.Note.size, r.warnings]);
  const pages = JSON.stringify([...w.journal.contents[0].pages].map(x => x.text)); t(`${who}: the journal says who starts where`, !/undefined|NaN/.test(pages) && p.plan.placed.every(q => pages.includes(of(q).name)), pages.match(/.{40}(undefined|NaN).{10}/)?.[0]);
  /* moved: the party comes in elsewhere; one of them is gone since */
  const gone = p.plan.placed.find(q => q.role === "guard"); await s.deleteEmbeddedDocuments("Token", [of(gone).id]);
  const again = await prepareReplace(s, 9), keyOf = q => again.building.rooms.find(x => x.n === q.room).key, was = Object.fromEntries(p.plan.placed.map(q => [q.key, p.building.rooms.find(x => x.n === q.room).key]));
  t(`${who}: moving keeps each in its room`, again.plan.placed.every(q => keyOf(q) === was[q.key]), again.plan.placed.filter(q => keyOf(q) !== was[q.key]).map(q => [was[q.key], keyOf(q)]));
  t(`${who}: nobody is moved onto the cache`, again.plan.placed.every(q => !(q.level === (many ? cache.level : null) && (cache.x - p.ox) / p.px >= q.i && (cache.x - p.ox) / p.px < q.i + q.n && (cache.y - p.oy) / p.px >= q.j && (cache.y - p.oy) / p.px < q.j + q.n)));
  const to = again.building.rooms.find(x => !x.outside && x.free > 12 && x.key !== was["c0-0"] && x.use !== "shut"), told = await prepareReplace(s, 9, { pins: { "c0-0": to.n } }), m = await applyReplace(told);
  t(`${who}: her own room for one of them, and the one that is gone stays gone`, told.plan.placed.find(q => q.key === "c0-0").room === to.n && m.moved === p.plan.placed.length - 1 && !of(gone) && !told.list.some(c => c.key === gone.key), m);
  t(`${who}: moved to the square, floor and height the plan says`, told.plan.placed.filter(q => q.key !== gone.key).every(q => { const x = of(q); return x.x === p.ox + q.i * p.px && x.y === p.oy + q.j * p.px && (!many || x.level === q.level) && heights(x); }) && w.log.some(x => /"teleport":true/.test(x)));
  t(`${who}: the next move starts from there`, (z => z.building.rooms.find(x => x.n === z.plan.placed.find(q => q.key === "c0-0").room).key === to.key)(await prepareReplace(s, 21)));
  /* placed again over it, then cleared */
  const p2 = await prepare(s, brief, { seed: 4 }), r2 = await place(p2); t(`${who}: placing again replaces the first`, s.tokens.filter(x => x.getFlag("lythara-encounter-builder", "built") === r.buildId).length === 0 && s.tokens.size === p2.plan.placed.length + 1 && w.journal.size === 1 && Object.keys(w.store.treasure.builds).join() === r2.buildId);
  await clear(s, { quiet: true }); t(`${who}: Clear leaves nothing but what was there`, s.tokens.size === 0 && w.kinds.Note.size === 0 && w.kinds.Drawing.size === 1 && w.journal.size === 0 && w.actors.size === 0 && !Object.keys(w.store.treasure.builds).length && !s.getFlag("lythara-encounter-builder", "build"), [s.tokens.size, w.actors.size]); }
for (const [type, after] of [["Actor", 1], ["Token", 3], ["JournalEntry", 0]]) { const s = sceneFor("inn", "medium"), w = live(s, { fail: { type, after } }), p = await prepare(s, { name: "Den", mood: "lair", treasureMode: "none", creatures: [row("m", 3, "brute", "asleep"), row("c", 1, "caster", "unaware")] }, { seed: 3 });
  const said = await place(p).then(() => null, e => e.message); w.heal(); await clear(s, { quiet: true }); t(`cut off making a ${type}: said, and Clear finds the rest`, /refused/.test(said) && s.tokens.size === 0 && w.actors.size === 0 && w.journal.size === 0 && !Object.keys(w.store.treasure.builds).length, [said, s.tokens.size, w.actors.size]); }
{ const s = sceneFor("temple", "medium", {}, { condition: "fallen", cellar: false }), p = await prepare(s, { name: "Lair", mood: "lair", creatures: [row("h", 1, "beast", "unaware")] }, { seed: 1 }), at = cacheSpot(p.building, p.post, p.plan.placed);
  t("a cache where no room will hold it: on the ground by them", !!at && p.building.floors[at[2]].model.fits(at[0], at[1]), at); }
{ const s = sceneFor("house", "large"), p = await prepare(s, { name: "Night", mood: "lair", creatures: [row("m", 8, "brute", "asleep")] }, { seed: 1 }), f = q => p.building.floors[q.floor];
  t("in bed only on a bed", p.plan.placed.every(q => q.why !== "in bed" || f(q).beds.some(z => z.squares.includes(f(q).model.idx(q.i, q.j)))), p.plan.placed.map(q => q.why)); }
{ const s = sceneFor("tower", "large", { party: [["upper", 3, 5]] }, { upper: 2, cellar: false }), p = await prepare(s, { name: "Cut", mood: "lair", creatures: [row("m", 1, "brute", "alert")] }, { seed: 1 });
  t("nobody can walk to them: said", Number.isFinite(p.plan.placed[0].approach) || p.warnings.some(w => /no way on foot to: Bandit/.test(w)), p.warnings); }
/* what a fresh reviewer with the lists found (2026-12-24) */
{ const s = sceneFor("inn", "medium"), four = { name: "Den", mood: "lair", creatures: [row("m", 4, "brute", "unaware")] }, b = await readBuilding(s), cellar = b.rooms.find(r => /cellar/.test(r.name) && r.clear > 16), pins = Object.fromEntries([0, 1, 2].map(k => [`c0-${k}`, cellar.n])), p = await prepare(s, four, { seed: 1, pins });
  t("three of four put in the cellar: the fight is there, nobody is called far off", p.post.heart.n === cellar.n && p.plan.placed.find(q => q.key === "c0-3").heart <= 120 && !p.warnings.some(w => /Far from/.test(w)), p.warnings);
  const w = whoHtml(await prepare(s, { ...four, creatures: [row("m", 3, "brute", "asleep")] }, { seed: 1 })); t("most of them, only when they are", !/Most of them/.test(w) || (x => Math.max(...x) > 1.5)(Object.values(Object.groupBy((await prepare(s, { ...four, creatures: [row("m", 3, "brute", "asleep")] }, { seed: 1 })).plan.placed, q => q.room)).map(x => x.length)), w.slice(0, 120));
  const h = await prepare(s, { ...four, creatures: [row("m", 4, "brute", "alert", { anchor: "nowhere" })] }, { seed: 1 }); t("a missing anchor is said once", h.warnings.filter(x => /nowhere/.test(x)).length === 1, h.warnings);
  const ask = placeAsk(p.brief, p.building, p.list, p.plan.placed), shut = { ...ask, rooms: ask.rooms.map((r, k) => k === 1 ? { ...r, partyStartsHere: true, outside: undefined } : k === 2 ? { ...r, closedOff: true } : r) };
  t("Angel can't put anyone in the party's own room or a closed-off one", !!cleanPlaceAnswer({ rooms: { "c0-0": shut.rooms[1].room, "c0-1": shut.rooms[2].room } }, shut).error); }
{ const s = sceneFor("temple", "medium"), p = await prepare(s, { name: "A", mood: "standoff", creatures: [row("m", 1, "guard", "alert", { anchor: "altar" })] }, { seed: 1 }), q = p.plan.placed[0], f = p.building.floors[q.floor], a = f.focus.find(x => x.kind === "altar");
  t("a thing in the place as an anchor: by the altar", Math.hypot(q.i + .5 - a.at[0], q.j + .5 - a.at[1]) <= 3 && !p.warnings.some(w => /altar/.test(w)), [q, a, p.warnings]); }
{ const s = sceneFor("castle", "small"), p = await prepare(s, { name: "W", mood: "patrol", doing: "The guards patrol in the castle", creatures: [row("g", 4, "guard", "alert")] }, { seed: 1 }); t("in the castle: its ward is inside it", roomOf(p, { room: p.post.heart.n }).ward, roomOf(p, { room: p.post.heart.n }).name); }
{ const s = sceneFor("smithy", "medium"), p = await prepare(s, { name: "P", mood: "patrol", doing: "A patrol passes the smithy", creatures: [row("g", 3, "guard", "alert")] }, { seed: 1 }); t("a patrol that passes the smithy is outside it", p.plan.placed.every(q => roomOf(p, q).outside)); }
{ const s = sceneFor("inn", "medium", { plain: true }), b = await readBuilding(s), out = b.rooms.filter(r => r.outside); t("several floors somebody drew: the ground round the house is outside, once", out.length === 1 && out[0].floor === 0 && out[0].party, out.map(r => [r.name, r.floor, r.size])); }
{ const s = sceneFor("inn", "medium"), w = live(s), p = await prepare(s, { name: "Den", mood: "lair", creatures: [row("m", 4, "brute", "unaware")] }, { seed: 3 }); await place(p); const ID = "lythara-encounter-builder", spot = b => q => b.rooms.find(r => r.n === q.room), names = z => z.plan.placed.map(q => spot(z.building)(q).name).join();
  const freed = await prepareReplace(s, 9, { pins: { "c0-0": 0 } }), html = whoHtml(freed, { pins: { "c0-0": 0 }, moving: true }); t("moving: one let go is the builder's again, the others keep their rooms", freed.plan.placed.find(q => q.key === "c0-0").by === "builder" && freed.plan.placed.filter(q => q.key !== "c0-0").every(q => q.by === "kept") && (html.match(/value="auto"/g) ?? []).length === 3, freed.plan.placed.map(q => q.by));
  delete s.flags[ID].build.posts; const old = await prepareReplace(s, 9, { pins: { "c0-1": p.building.rooms.find(r => r.name === "the kitchen").n } }); t("moving a build from before rooms were kept: the room each stands in, and her own choice", names(old).split(",").filter((x, k) => k !== 1).join() === names(p).split(",").filter((x, k) => k !== 1).join() && spot(old.building)(old.plan.placed[1]).name === "the kitchen", names(old));
  await applyReplace(await prepareReplace(s, 9)); game.modules.get("angel-map-generator").active = false; const off = await prepareReplace(s, 9); t("moving with the Map Generator off: the same rooms by their squares", !off.building.known && off.plan.placed.every(q => q.by === "kept"), off.plan.placed.map(q => q.by)); void w; }
/* the party on a floor, and drawn scenes */
{ const s0 = sceneFor("inn", "medium"), b0 = await readBuilding(s0), up = b0.rooms.find(r => r.floor === 1 && r.use === "sleep"), [i, j] = up.centre, s = sceneFor("inn", "medium", { party: [["upper", i, j]] }), p = await prepare(s, { name: "D", mood: "ambush", creatures: [row("m", 3, "brute", "alert")] }, { seed: 1 });
  t("the party upstairs: counted from there", p.building.floors[p.building.at].id !== "ground" && p.building.rooms.find(r => r.party)?.floor === p.building.at && p.plan.placed.every(q => q.approach >= MIN_FEET), [p.building.at, p.plan.placed.map(q => q.approach)]);
  const d = await readBuilding(sceneFor("inn", "medium", { plain: true })); t("several floors somebody drew: read by their walls and doors", d.floors.length === 3 && d.rooms.length >= 12 && d.rooms.every(r => r.name), d.rooms.length); }
{ const s = sceneFor("smithy", "small", { plain: true }, { upper: 0, cellar: false }); t("one floor somebody drew: still the builder's one map", s.levels.size > 1 || await readBuilding(s) === null); }
}

/* ---------- what must hold everywhere ---------- */
const lists = [[row("m", 3, "brute", "alert"), row("m", 2, "ranged", "hidden"), row("g", 1, "guard", "alert")], [row("m", 4, "brute", "asleep"), row("c", 1, "caster", "unaware"), row("w", 2, "beast", "asleep")], [row("l", 2, "brute", "alert"), row("m", 2, "ambusher", "hidden")], [row("h", 1, "beast", "unaware"), row("m", 6, "guard", "alert")]];
const kinds = Object.keys(BUILDINGS).filter((_, k) => k % SHARDS === Number(shard)), sizes = quick ? ["medium"] : ["small", "medium", "large"]; let runs = 0, placed = 0, asked = 0, warned = 0, slow = 0; const lost = [];
for (const kind of kinds) for (const size of sizes) {
  let s; try { s = sceneFor(kind, size); } catch (e) { t(`${kind} ${size}: the generator makes it`, false, e.message); continue; }
  for (const [m, mood] of MOODS.entries()) for (const [z, list] of lists.entries()) { if (quick ? (m + z) % 2 : 0) continue;
    const at = Date.now(); let p; try { p = await prepare(s, { name: "x", mood, creatures: structuredClone(list) }, { seed: 1 + m * 7 + z }); } catch (e) { t(`${kind} ${size} ${mood} ${z}: planned`, false, e.stack?.slice(0, 250)); continue; }
    slow = Math.max(slow, Date.now() - at); runs++; asked += p.list.length; placed += p.plan.placed.length; warned += p.warnings.length - 1; const name = `${kind} ${size} ${mood} ${z}`, used = new Set();
    for (const c of p.list) if (!p.plan.placed.some(q => q.key === c.key)) { lost.push(`${name} ${c.label}`); t(`${name}: ${c.label} left out only with a word`, p.warnings.some(w => w.includes(c.label))); }
    for (const q of p.plan.placed) { const f = p.building.floors[q.floor], r = roomOf(p, q), M = f.model, who = `${name} ${q.label} in ${r.name}`;
      if (r.use === "shut") t(`${who}: a shut room`, false); if (!takes(r, q.n)) t(`${who}: too big for it unsaid`, p.warnings.some(w => w.includes(q.label)));
      if (!(q.approach >= MIN_FEET)) t(`${who}: within ${MIN_FEET} ft of the party`, false, q.approach); if ((q.level ?? null) !== f.level || q.elev !== f.elev) t(`${who}: level and height of its floor`, false);
      for (let a = 0; a < q.n; a++) for (let e = 0; e < q.n; e++) { const k = M.idx(q.i + a, q.j + e), id = `${q.floor}|${k}`; if (used.has(id)) t(`${who}: on another`, false); used.add(id); if (!r.squares.includes(k)) t(`${who}: out of its room`, false); if (f.bad.has(k) || M.occupied[k]) t(`${who}: on stairs, a fire, a well or a piece`, false); }
      if (q.why == null || /undefined/.test(q.why)) t(`${who}: a reason`, false, q.why); }
    if (/undefined|NaN|Infinity/.test(whoHtml(p) + p.warnings.join())) t(`${name}: words`, false, p.warnings); ok++; } }
t("nearly everyone finds a place", placed / asked > .97, `${placed} of ${asked}`);
if (process.argv.includes("-v")) console.log(lost.join("\n"));
console.log(`${kinds.length} kinds, ${runs} plans, ${placed} of ${asked} placed, ${(warned / runs).toFixed(1)} warnings a plan, slowest ${slow} ms`);
console.log(`places, part ${shard}: ${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
