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
