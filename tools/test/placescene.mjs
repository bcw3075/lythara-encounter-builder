/* A stand-in for a scene Angel's Map Generator built, made from its real generator (MAPGEN_REPO, default ../angel-map-generator): the walls, difficult
   ground and stairs as its writer makes them, on Foundry-shaped documents, so the builder's own reading (`readBuilding`, `prepare`) runs on real
   places without Foundry. */
/* in a browser (the window pictures) the test server serves the generator under /mapgen/ */
const inNode = typeof process !== "undefined" && !!process.versions?.node;
export const MAPGEN_REPO = !inNode ? new URL("/mapgen/", import.meta.url).href : process.env.MAPGEN_REPO ? new URL(`file://${process.env.MAPGEN_REPO.replace(/\/?$/, "/")}`).href : new URL("../../../angel-map-generator/", import.meta.url).href;
const from = f => import(new URL(`scripts/${f}`, MAPGEN_REPO).href);
const MG = "angel-map-generator", LEB = "lythara-encounter-builder", PX = 100, OX = 200, OY = 300;
const { placeFromBrief, BUILDINGS } = await from("brief.mjs"), { foundryWalls } = await from("place.mjs"), { furnitureWalls, slowRegion } = await from("fight.mjs"), { fightRead } = await from("fightread.mjs"), { levelsSeen } = await from("castle.mjs");
export { placeFromBrief, BUILDINGS, fightRead };
/* Foundry's own numbers (14.371, CONST) */
export const C = { GRID_TYPES: { SQUARE: 1 }, EDGE_SENSE_TYPES: { NONE: 0, LIMITED: 10, NORMAL: 20 }, WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_TYPES: { NONE: 0, DOOR: 1, SECRET: 2 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 } };
/* the writer's own stair regions need its page's modules, so they are made here the same way: a flight on its two floors, a spiral on all it serves,
   a trapdoor over a pit on both */
function stairs(place) {
  const out = [], spirals = new Map(), box = s => [{ x: OX + s.x * PX, y: OY + s.y * PX, width: s.w * PX, height: s.h * PX }], has = id => place.floors.some(f => f.id === id);
  for (const st of place.stairs ?? []) { if (!st.spiral) { out.push({ levels: [st.lower, st.upper], shapes: box(st) }); continue; } const k = `${st.bld ?? ""}|${st.x},${st.y},${st.w},${st.h}`; (spirals.get(k) ?? spirals.set(k, []).get(k)).push(st); }
  for (const f of place.floors) for (const p of f.pieces.filter(q => q.over && has(q.over.floor))) out.push({ levels: [p.over.floor, f.id], shapes: box({ x: Math.floor(p.x + p.w / 2), y: Math.floor(p.y + p.h / 2), w: 1, h: 1 }) });
  for (const l of spirals.values()) out.push({ levels: [...new Set(l.flatMap(s => [s.lower, s.upper]))], shapes: box(l[0]) });
  return out.map(r => ({ ...r, name: "Stairs", behaviors: [{ type: "changeLevel", system: {} }] }));
}
/** The scene of a place. party: [[floor id, i, j]] puts party tokens there; plain: true takes the Map Generator's marks off (a scene somebody drew). */
export function sceneOf(place, { party = [], plain = false, tokens = [] } = {}) {
  const many = place.floors.length > 1, low = [...place.floors].sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0)), lid = id => `L-${id}`;
  const levels = many ? low.map((f, i) => ({ id: lid(f.id), name: f.name ?? f.id, elevation: { bottom: f.elev ?? 0, base: f.elev ?? 0, top: (f.elev ?? 0) + (f.height ?? 10) }, visibility: { levels: new Set((place.castle || place.keep) ? levelsSeen(low, i).map(g => lid(g.id)) : []) } })) : [{ id: "only", name: "", elevation: {} }];
  const levelMap = new Map(levels.map(l => [l.id, l])), walls = [], regions = [], on = f => new Set(many ? [lid(f.id)] : []), at = f => ({ px: PX, ox: OX, oy: OY, S: C, scope: MG, gen: f.id });
  const region = r => ({ ...r, levels: new Set(many ? r.levels.map(lid) : []), testPoint: p => r.shapes.some(s => p.x >= s.x && p.x < s.x + s.width && p.y >= s.y && p.y < s.y + s.height) });
  for (const f of place.floors) { for (const w of [...foundryWalls(f, at(f)), ...furnitureWalls(f, at(f))]) walls.push({ dir: 0, door: 0, ds: 0, ...w, levels: on(f) }); const s = slowRegion(f, { ...at(f), cols: place.cols, rows: place.rows }); if (s) regions.push(region({ ...s, levels: [f.id] })); }
  if (many) for (const s of stairs(place)) regions.push(region(s));
  const scene = { id: "scene", name: place.name, grid: { type: 1, size: PX }, dimensions: { sceneX: OX, sceneY: OY, sceneWidth: place.cols * PX, sceneHeight: place.rows * PX, size: PX }, levels: Object.assign(levelMap, { contents: levels }), initialLevel: levels.find(l => l.id === lid(place.floors[0].id)) ?? levels[0],
    walls, regions, notes: [], flags: plain ? {} : { [MG]: { place: { model: place, floors: Object.fromEntries(place.floors.map(f => [f.id, many ? { level: lid(f.id) } : {}])) } } }, getFlag(m, k) { return this.flags[m]?.[k]; } };
  const token = (id, floor, i, j, w = 1, more = {}) => ({ id, actorId: more.actorId ?? id, x: OX + i * PX, y: OY + j * PX, width: w, height: w, level: many ? lid(floor) : null, parent: scene, getFlag: () => undefined, ...more });
  scene.tokens = [...party.map(([f, i, j], k) => token(`pc${k}`, f, i, j)), ...tokens.map(([f, i, j, w], k) => token(`x${k}`, f, i, j, w))];
  return scene;
}
/** Foundry's globals as the builder's reading and planning use them. */
export function globals({ scene, settings = {}, creatures = {} } = {}) {
  globalThis.CONST = C; globalThis.canvas = { scene: null };
  class Actor { constructor(o) { Object.assign(this, o); } } globalThis.Actor = Actor;
  globalThis.fromUuid = async u => creatures[u] ? new Actor({ type: "npc", system: { traits: { value: [] }, movement: { speeds: {} }, ...creatures[u].system }, itemTypes: {}, ...creatures[u] }) : null;
  globalThis.game = { user: { isGM: true, id: "gm" }, scenes: new Map([[scene.id, scene]]), settings: { get: (m, k) => ({ partySize: 4, treasure: { manual: {}, builds: {} }, ...settings })[k] }, packs: Object.assign([], { get: () => null }), actors: { party: { members: Array.from({ length: 4 }, (_, k) => ({ id: `pc${k}`, type: "character", level: 1, name: `PC ${k}` })) } },
    pf2e: { gm: { calculateXP: () => ({ totalXP: 80, rating: "moderate", encounterBudgets: {} }) } }, modules: new Map([[MG, { active: true, api: { fight: { read: () => { const m = scene.flags[MG]?.place?.model; return m ? fightRead(m) : null; } } } }]]) };
}
export const LEVEL = id => `L-${id}`;
/** Foundry's documents as placing, moving and clearing a build use them: writes land late, what is handed in is copied, an update merges, and a token
    can't stand on a level the scene doesn't have. fail: { type, after }: that many documents of the type are made, then making one is refused. */
export function live(scene, { fail = null } = {}) {
  const wait = () => new Promise(r => setTimeout(r, 1)), copy = v => v && typeof v === "object" ? v.op ? v : Array.isArray(v) ? v.map(copy) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)])) : v;
  let n = 0, left = fail?.after ?? 0; const log = [], refuse = type => { if (fail?.type === type && left-- <= 0) throw new Error(`${type} refused`); };
  const put = (o, key, v) => { const ks = key.split("."), l = ks.pop(); for (const k of ks) o = o[k] ??= {}; if (v?.op === "gone") delete o[l]; else if (v?.op === "whole") o[l] = copy(v.v); else if (v && typeof v === "object" && !Array.isArray(v)) { o[l] ??= {}; for (const [k, x] of Object.entries(v)) put(o[l], k, x); } else o[l] = v; };
  class List extends Map { get contents() { return [...this.values()]; } [Symbol.iterator]() { return this.values(); } filter(f) { return this.contents.filter(f); } find(f) { return this.contents.find(f); } map(f) { return this.contents.map(f); } some(f) { return this.contents.some(f); } }
  const flagged = d => Object.assign(d, { flags: d.flags ?? {}, getFlag(m, k) { return copy(this.flags[m]?.[k]); }, async setFlag(m, k, v) { await wait(); put(this.flags, `${m}.${k}`, copy(v)); }, async update(u) { await wait(); for (const [k, v] of Object.entries(u)) put(this, k, copy(v)); return this; } });
  const actors = new List(), journal = new List(), folders = [];
  const make = data => { const conditions = [], items = [], coins = [], a = flagged({ ...copy(data), id: `a${++n}`, conditions, coins, made: items, level: data.level ?? 0 }); a.uuid = `Actor.${a.id}`; a.toObject = () => copy(data); a.increaseCondition = async c => conditions.push(c); a.inventory = { addCoins: async c => coins.push(copy(c)) };
    a.createEmbeddedDocuments = async (t, l) => { items.push(...copy(l)); }; a.applyAdjustment = async x => { a.name = `${x[0].toUpperCase()}${x.slice(1)} ${a.name}`; }; a.getTokenDocument = async more => ({ toObject: () => ({ actorId: a.id, name: a.name, width: { lg: 2, huge: 3 }[data.size] ?? 1, height: { lg: 2, huge: 3 }[data.size] ?? 1, elevation: 0, level: scene.initialLevel?.id ?? null, flags: {}, ...more }) }); return a; };
  const Actor = globalThis.Actor; Actor.create = async d => { await wait(); refuse("Actor"); const a = make(d); actors.set(a.id, a); return a; }; Actor.deleteDocuments = async ids => { await wait(); for (const i of ids) actors.delete(i); };
  globalThis.Folder = { create: async d => { const f = flagged({ ...copy(d), id: `f${++n}` }); folders.push(f); return f; } };
  globalThis.JournalEntry = { create: async d => { await wait(); refuse("JournalEntry"); const pages = new List(), e = flagged({ ...copy(d), id: `j${++n}`, pages }); const page = q => { const x = flagged({ ...copy(q), id: `p${++n}` }); pages.set(x.id, x); return x; }; (d.pages ?? []).forEach(page); e.createEmbeddedDocuments = async (t, l) => l.map(page); e.delete = async () => { await wait(); journal.delete(e.id); }; journal.set(e.id, e); return e; } };
  const kinds = { Token: new List(scene.tokens.map(t => [t.id, t])), Note: new List(), Drawing: new List(), Region: new List() }; scene.tokens = kinds.Token; flagged(scene); scene.journal = null;
  const base = scene.update.bind(scene); scene.update = async u => { log.push(Object.keys(u).join()); await base(u); if ("journal" in u) scene.journal = u.journal ? journal.get(u.journal) : null; return scene; };
  scene.getEmbeddedCollection = t => kinds[t];
  scene.createEmbeddedDocuments = async (type, l) => { await wait(); const out = []; for (const d of copy(l)) { refuse(type); if (scene.levels.size > 1 && type === "Token" && !scene.levels.has(d.level)) throw new Error(`no level ${d.level}`); if (d.levels?.some(x => !scene.levels.has(x))) throw new Error("no such level"); const x = flagged({ ...d, id: `${type[0]}${++n}`, parent: scene });
    if (type === "Token") { const own = actors.get(d.actorId); x.actor = d.actorLink ? own : make(own.toObject()); x.actor.name = d.name; } kinds[type].set(x.id, x); out.push(x); } return out; };
  scene.updateEmbeddedDocuments = async (type, l, o) => { await wait(); log.push(`move ${JSON.stringify(o)}`); for (const u of copy(l)) { const { _id, ...rest } = u, d = kinds[type].get(_id); for (const [k, v] of Object.entries(rest)) put(d, k, v); } };
  scene.deleteEmbeddedDocuments = async (type, ids) => { await wait(); for (const i of ids) if (!kinds[type].delete(i)) throw new Error(`${type} ${i} is not there`); };
  const store = { treasure: { manual: {}, builds: {} } }, get = game.settings.get, party = game.actors.party, find = globalThis.fromUuid;
  globalThis.fromUuid = async u => { const a = await find(u); if (a) { const data = { type: "npc", name: a.name, level: a.level, size: a.size, system: a.system }; a.toObject = () => copy(data); } return a ?? (u.startsWith("Item.") ? { name: u.slice(5), system: { price: { value: { gp: 5 } }, quantity: 1 }, toObject() { return copy({ name: this.name, system: this.system }); } } : null); };
  Object.assign(game, { actors: Object.assign(actors, { party }), journal, folders, scenes: Object.assign(new List([[scene.id, scene]])), settings: { get: (m, k) => k in store ? copy(store[k]) : get(m, k), set: async (m, k, v) => { await wait(); store[k] = copy(v); } } });
  Object.assign(CONST, { DOCUMENT_OWNERSHIP_LEVELS: { INHERIT: -1, NONE: 0, OBSERVER: 2 }, TOKEN_DISPOSITIONS: { HOSTILE: -1 }, DRAWING_FILL_TYPES: { NONE: 0, SOLID: 1 }, JOURNAL_ENTRY_PAGE_FORMATS: { HTML: 1 }, REGION_VISIBILITY: { GAMEMASTER: 1 } });
  globalThis.foundry = { utils: { randomID: () => `b${++n}`, deepClone: copy, setProperty: (o, k, v) => put(o, k, { op: "whole", v }) }, data: { operators: { ForcedDeletion: { create: () => ({ op: "gone" }) }, ForcedReplacement: { create: v => ({ op: "whole", v }) } } } };
  globalThis.ui = { notifications: { info() {}, warn() {}, error() {} } };
  return { log, store, actors, journal, kinds, heal: () => { fail = null; } };
}
