/* The Foundry side of a build: gathers the map, imports creatures, places tokens, treasure, journal and notes, and removes them again.
   Every document made here carries flags[ID].built = the build id, and Rebuild and Clear delete only those, by id. */
import { readyGear } from "./start.mjs";
import { cleanBrief, expandCreatures } from "./brief.mjs";
import { mergeBrief, stampBrief } from "./minds.mjs";
import { carriesTreasure, adjustedLevel, chooseTreasure, claimDiffers, ledgerLine, levelTotal, toGp, treasureFor } from "./budget.mjs";
import { journalPages, movedLines, paragraphs } from "./journal.mjs";
import { SIZE_SQUARES, buildModel, summarise } from "./mapread.mjs";
import { gridSquares, hiddenNextTo, layout, nearestFree } from "./place.mjs";
import { roomList, roomRects, suggestRoom } from "./room.mjs";
import { buildingOf, comesInAt, roomPlace } from "./building.mjs";
import { pieceNamed, postAll, roomNamed } from "./posts.mjs";
import { cacheSpot, standAll } from "./stand.mjs";
import { baseOfLevel, levelOf, regionsOn, severalFloors, wallsOn } from "./level.mjs";

export const ID = "lythara-encounter-builder";
/** A key's deletion in an update: one way for the whole module (0.57.0, EB-25), the form v14 wants (`-=key` warns there). A fresh one per write. */
export const gone = () => foundry.data.operators.ForcedDeletion.create();
/** The token a combatant plays (0.67.1, EB-88): PF2e adds a troop to a fight as a combatant with no token of its own, only the troop's id, and its
    `token` is then the troop's first. Never read `tokenId` off a combatant: it is null for a troop. */
export const tidOf = c => c?.tokenId ?? c?.token?.id ?? null;
/* 0.67.0 (EB-85, seen live): PF2e puts a troop on the map as several tokens (its segments: four 2 by 2 squares for a full one), each its own token
   document with one shared Hit Point pool. They are one creature: never its own allies, never in its way, never caught by its own area. */
/** A troop's other tokens. Here since 0.67.2, so a band can count a troop as one member too. */
export const partsOf = tok => Array.from(tok?.segments ?? []);
/** The one token that stands for a troop wherever creatures are listed, counted, saved or hurt (0.67.1, EB-87): the one its combatant plays, else the
    first on the scene, which is the one its combatant would play. */
export function leadOf(t) {
  const parts = partsOf(t); if (!parts.length) return t;
  const ids = new Set([t.id, ...parts.map(x => x.id)]);
  for (const c of [...game.combats].sort((a, b) => b.started - a.started)) for (const x of c.combatants) { const id = tidOf(x); if (id && ids.has(id)) return t.parent.tokens.get(id); }
  return t.parent.tokens.find(x => ids.has(x.id)) ?? t;
}
export const isLead = t => leadOf(t) === t;
/** A whole value in an update, replacing what is stored instead of merging into it (0.60.0): the form v14 wants (`==key` warns in 14.371). Not an object: the value itself. A fresh one per write. */
export const whole = v => v && typeof v === "object" ? foundry.data.operators.ForcedReplacement.create(v) : v;
const SURVEY = "lythara-survey-sheet", READ_SCHEMA = 1, FOLDER = "Encounter Builder";
const ROLE_COLOR = { ambusher: "#a03030", brute: "#b06020", ranged: "#3060a0", caster: "#7030a0", guard: "#808020", beast: "#306030" };
const gmOnly = () => { if (!game.user.isGM) throw new Error("Only a GM can do this."); };
const isSquare = scene => scene.grid.type === CONST.GRID_TYPES.SQUARE;

/* ---------- reading the map ---------- */
const reads = new Map(), redrawing = new Set();
export function markDrawn(scene) { reads.delete(scene.id); redrawing.add(scene.id); }
export const markReady = id => redrawing.delete(id);
/* placeables must never be created while a client redraws (DEVELOPING.md), so a build right after Fight Here waits for it */
async function canvasSettled(scene) {
  if (canvas.scene?.id !== scene.id || (canvas.ready && !redrawing.has(scene.id))) return;
  await new Promise(res => { const id = Hooks.once("canvasReady", () => { clearTimeout(t); res(); }), t = setTimeout(() => { Hooks.off("canvasReady", id); res(); }, 20000); });
}
/** The Survey Sheet read, or null with the reason this map can only be read in part. An unknown schema is refused. */
async function surveyRead(scene) {
  const mod = game.modules.get(SURVEY);
  if (!mod?.active || !mod.api?.readEncounterMap) return { read: null, why: "Lythara Survey Sheet isn't active or is too old, so this read comes from walls and regions alone." };
  const st = scene.flags?.[SURVEY]?.encounter;   /* 0.48.1: getFlag throws while the Survey Sheet is off */ if (!st) return { read: null, why: "This scene isn't a Survey Sheet encounter map, so the read comes from walls and regions alone." };
  const key = `${st.rev}|${JSON.stringify(game.settings.get(SURVEY, "heading"))}`, hit = reads.get(scene.id);
  if (hit?.key === key) return { read: hit.read, why: "" };
  const read = await mod.api.readEncounterMap(scene);
  if (read?.schema !== READ_SCHEMA) throw new Error(`This Survey Sheet gives a map read this builder doesn't know (version ${read?.schema}). Update the Encounter Builder.`);
  reads.set(scene.id, { key, read });
  return { read, why: "" };
}
function footprint(t, ox, oy, px) { const i = Math.round((t.x - ox) / px), j = Math.round((t.y - oy) / px), n = Math.max(1, Math.ceil(t.width)), m = Math.max(1, Math.ceil(t.height)), out = []; for (let a = 0; a < n; a++) for (let b = 0; b < m; b++) out.push([i + a, j + b]); return out; }
function partyTokens(scene) { const ids = new Set(game.actors.party?.members.map(m => m.id) ?? []); return scene.tokens.filter(t => ids.has(t.actorId)); }
/** The per-square model from the scene's documents and the read. except: token ids that don't count as in the way. level: only this floor of the scene
    (its walls, its ground and the creatures on it; `model.level` keeps it), null for all of them (0.68.2). entry: the squares
    the party starts on, when the caller knows better (a floor of several: none where nobody of the party is). */
export async function readMap(scene, { except = new Set(), level = null, entry = null } = {}) {
  gmOnly(); if (!isSquare(scene)) throw new Error("The builder needs a square grid.");
  const { read, why } = await surveyRead(scene), d = scene.dimensions, px = scene.grid.size, ox = d.sceneX, oy = d.sceneY, [cols, rows] = gridSquares(d, px);   /* whole squares only (0.61.0, EB-52) */
  const WS = CONST.EDGE_SENSE_TYPES, open = CONST.WALL_DOOR_STATES.OPEN;
  /* a door: open, it is no wall at all; closed (not locked), the party walks through it, so it stops no approach, but it still hides what is behind
     it (0.39.11: closed doors read as solid walls left every room behind one unreachable, so ambush and lair layouts fell back to the party's own
     room and patrol and standoff had almost nowhere to vary); locked, it is a wall */
  /* an open door stays in the list as no wall at all (it stops nothing and hides nothing) only so that it still bounds a room (0.42.0, F-6) */
  const regions = regionsOn(scene, level), elevation = baseOfLevel(level), walls = wallsOn(scene, level).map(w => { const opened = !!w.door && w.ds === open; return { ax: (w.c[0] - ox) / px, ay: (w.c[1] - oy) / px, bx: (w.c[2] - ox) / px, by: (w.c[3] - oy) / px, move: !opened && w.move !== CONST.WALL_MOVEMENT_TYPES.NONE && !(w.door === CONST.WALL_DOOR_TYPES.DOOR && w.ds === CONST.WALL_DOOR_STATES.CLOSED), sight: opened || w.sight === WS.NONE ? 0 : w.sight === WS.LIMITED ? 1 : 2, dir: w.dir ?? 0, door: !!w.door, closed: w.door === CONST.WALL_DOOR_TYPES.DOOR && w.ds === CONST.WALL_DOOR_STATES.CLOSED && w.move !== CONST.WALL_MOVEMENT_TYPES.NONE };   /* closed (0.47.1, F1): a plain closed door, listed in the packet's walls as a door */ });
  const costs = new Array(cols * rows).fill(0);
  for (const r of regions) for (const b of r.behaviors) { if (b.type !== "modifyMovementCost" || b.disabled) continue; const walk = Number(b.system?.difficulties?.walk) || 1, c = Math.max(0, Math.min(2, walk - 1)); if (!c) continue;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (costs[j * cols + i] < c && r.testPoint({ x: ox + (i + .5) * px, y: oy + (j + .5) * px, elevation })) costs[j * cols + i] = c; }
  /* 0.57.0 (EB-19): deep water by its region's name, as the fight side tells it (fight.mjs `DEEP`); other greater difficult ground is only slow */
  const water = new Array(cols * rows).fill(false);
  for (const r of regions) { if (!/deep water/i.test(r.name ?? "") || !r.behaviors.some(b => b.type === "modifyMovementCost" && !b.disabled)) continue;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (!water[j * cols + i] && r.testPoint({ x: ox + (i + .5) * px, y: oy + (j + .5) * px, elevation })) water[j * cols + i] = true; }
  const occupied = new Array(cols * rows).fill(false);
  for (const t of scene.tokens) { if (except.has(t.id) || (level && levelOf(t)?.id !== level.id)) continue; for (const [i, j] of footprint(t, ox, oy, px)) if (i >= 0 && j >= 0 && i < cols && j < rows) occupied[j * cols + i] = true; }
  const party = entry ? [] : partyTokens(scene), partySquares = party.map(t => footprint(t, ox, oy, px)[0]);
  /* 0.54.0 (EB-14): a party token past the map's edge, or the default square on a map of two rows, counts from the nearest square on the map */
  const onMap = ([i, j]) => [Math.max(0, Math.min(cols - 1, i)), Math.max(0, Math.min(rows - 1, j))];
  const entrySource = entry ? "given" : party.length ? "tokens" : read ? "read" : "default", entrySquares = (entry ?? (party.length ? partySquares : read ? [read.entry.square] : [[Math.floor(cols / 2), rows - 3]])).map(onMap);
  const model = buildModel({ cols, rows, walls, costs, occupied, entrySquares, entrySource, entryEdge: read?.entry?.edge ?? "south", read, water });
  model.level = level;
  return { read, why, model, px, ox, oy };
}
const MAPGEN = "angel-map-generator";
/* on a tall piece: the square is walled up, or alone in its walls, or a piece stands on it and nothing leads off (prisoners in a cell are none of these) */
function stuckAt(model, plan, [i, j]) {
  const k = model.idx(i, j); if (model.blocked[k] || model.roomOf.filter(r => r === model.roomOf[k]).length <= 1) return true;
  const on = (plan?.pieces ?? []).find(p => i + .5 > p.x && i + .5 < p.x + p.w && j + .5 > p.y && j + .5 < p.y + p.h); return !!on && model.roomOf.filter(r => r === model.roomOf[k]).length <= Math.ceil(on.w) * Math.ceil(on.h);
}
/* the nearest free square beside it, in the same room where the plan says which that is */
function besidePiece(model, plan, [i, j]) {
  const has = (q, x, y) => x + .5 > q.x && x + .5 < q.x + q.w && y + .5 > q.y && y + .5 < q.y + q.h, room = (plan?.rooms ?? []).filter(q => has(q, i, j)).sort((a, c) => a.w * a.h - c.w * c.h)[0]; let best = null, low = Infinity;
  for (let k = 0; k < model.cols * model.rows; k++) { const x = k % model.cols, y = Math.floor(k / model.cols), d = Math.hypot(x - i, y - j); if (d >= low || !model.fits(x, y, 1) || stuckAt(model, plan, [x, y])) continue; if (plan && (room ? !has(room, x, y) : plan.rooms.some(q => has(q, x, y)))) continue; low = d; best = [x, y]; }
  return best ?? nearestFree(model, [i, j], 1, new Set());
}
/** The place on this scene as rooms on floors (building.mjs), or null for a map the builder reads as one open map: one floor, and not built by Angel's
    Map Generator. With several floors each is read on its own; what a room is comes from the Map Generator's fight read where it built the scene. */
export async function readBuilding(scene, { except = new Set() } = {}) {
  gmOnly(); if (!isSquare(scene)) throw new Error("The builder needs a square grid.");
  const kept = scene.flags?.[MAPGEN]?.place, mod = game.modules.get(MAPGEN); let fight = null;
  if (kept?.model && mod?.active) try { fight = mod.api?.fight?.read?.(scene.id) ?? null; } catch (e) { console.warn(`${ID} | the Map Generator's read of this place`, e); }
  if (!fight && !severalFloors(scene)) return null;
  const d = scene.dimensions, px = scene.grid.size, ox = d.sceneX, oy = d.sceneY, [cols, rows] = gridSquares(d, px), elevOf = l => baseOfLevel(l);
  const levels = severalFloors(scene) ? [...(scene.levels.contents ?? scene.levels)] : [null], first = scene.initialLevel?.id ?? levels[0]?.id;
  /* the ground floor first, then up, then down: the order the rooms are numbered in */
  const zero = elevOf(levels.find(l => l?.id === first)), rank = l => { const e = elevOf(l) - zero; return e >= 0 ? e : 1e6 - e; };
  levels.sort((a, b) => rank(a) - rank(b));
  const planOf = l => fight ? kept.model.floors.find(f => l ? kept.floors?.[f.id]?.level === l.id : true) ?? null : null;
  const party = partyTokens(scene), floorsOf = levels.map(l => party.filter(t => !l || levelOf(t)?.id === l.id).map(t => footprint(t, ox, oy, px)[0]));
  const given = party.length ? "tokens" : "default"; let at = floorsOf.reduce((a, s, k) => s.length > floorsOf[a].length ? k : a, 0);
  const inside = ([i, j]) => [Math.max(0, Math.min(cols - 1, i)), Math.max(0, Math.min(rows - 1, j))];
  if (!party.length) { at = 0; const plan = planOf(levels[0]), probe = (await readMap(scene, { except, level: levels[0], entry: [] })).model; floorsOf[0] = [comesInAt(probe, plan, kept?.model?.yard?.paths)]; }
  const floors = [];
  for (const [k, l] of levels.entries()) {
    let { model } = await readMap(scene, { except, level: l, entry: floorsOf[k].map(inside) }); const plan = planOf(l);
    /* a party token on a pillar or a tall piece can't walk off it: counted from the nearest free square, or nobody would seem reachable */
    if (floorsOf[k].length && floorsOf[k].every(s => stuckAt(model, plan, inside(s)))) { const near = floorsOf[k].map(s => besidePiece(model, plan, inside(s))).filter(Boolean); if (near.length) ({ model } = await readMap(scene, { except, level: l, entry: near })); }
    model.entry.source = given;
    const stairs = regionsOn(scene, l).filter(r => r.behaviors.some(b => b.type === "changeLevel" && !b.disabled)).map(r => ({ squares: model.costs.flatMap((_, q) => r.testPoint({ x: ox + (q % cols + .5) * px, y: oy + (Math.floor(q / cols) + .5) * px, elevation: elevOf(l) }) ? [q] : []), to: levels.flatMap((o, z) => o && z !== k && (!r.levels?.size || r.levels.has(o.id)) ? [z] : []) })).filter(s => s.squares.length && s.to.length);
    floors.push({ id: plan?.id ?? l?.id ?? "map", name: l?.name ?? plan?.name ?? "The map", level: l?.id ?? null, elev: elevOf(l), model, stairs, plan, read: plan ? fight[plan.id] ?? null : null, yard: !plan || plan.outside === "yard", paths: plan ? kept.model.yard?.paths ?? [] : [], sees: levels.flatMap((o, z) => o?.visibility?.levels?.has?.(l?.id) ? [z] : []) });
  }
  return { ...buildingOf(floors, { at }), px, ox, oy };
}
export async function summary(scene) {
  const b = await readBuilding(scene);
  if (b) return { why: "", cols: b.floors[0].model.cols, rows: b.floors[0].model.rows, floors: b.floors.map(f => f.name), entry: { floor: b.floors[b.at].name, ...b.floors[b.at].model.entry }, rooms: roomFacts(b) };
  const { read, why, model } = await readMap(scene); return { why, ...summarise(model, read) };
}

/** The rooms of a place in the few facts a thinker or a chat weighs. */
export const roomFacts = b => b.rooms.map(r => ({ room: r.n, name: r.name, floor: b.floors[r.floor].name, squares: r.size, clear: r.clear, ...(r.comesIn && r.comesIn !== "Gargantuan" ? { biggestThatGetsIn: r.comesIn } : {}), walkFt: r.near, seenByParty: r.seen, beds: r.beds, doorsTo: r.ways.map(w => w.stair ? "stairs" : w.to).filter(x => x != null), ...(r.ways.some(w => w.shut) ? { locked: true } : {}), ...(r.light?.night ? { atNight: r.light.night.word } : {}), partyStartsHere: r.party }));

/* ---------- creatures ---------- */
let creatureIndex = null;
const FIRST = ["pf2e.pathfinder-monster-core", "pf2e.pathfinder-monster-core-2", "pf2e.pathfinder-npc-core"];
async function allCreatures() {
  if (creatureIndex) return creatureIndex;
  const out = [], fields = ["system.details.level.value", "system.traits.size.value", "system.traits.value", "system.traits.rarity"];
  await Promise.all(game.packs.filter(p => p.documentName === "Actor").map(async p => { const ix = await p.getIndex({ fields }); const rank = FIRST.includes(p.collection) ? 1 : 2;
    for (const e of ix) if (e.type === "npc") out.push({ uuid: e.uuid, name: e.name, level: e.system?.details?.level?.value ?? 0, size: e.system?.traits?.size?.value ?? "med", rarity: e.system?.traits?.rarity ?? "common", traits: e.system?.traits?.value ?? [], pack: p.title, rank }); }));
  return creatureIndex = out;
}
/** Creatures by name, best match first: world actors, then Monster Core and NPC Core, then every other pack. Names repeat, so a brief keeps the UUID. */
export async function findCreatures(query, limit = 30) {
  gmOnly(); const q = String(query ?? "").trim().toLowerCase(); if (q.length < 2) return [];
  const world = game.actors.filter(a => a.type === "npc" && !a.getFlag(ID, "built")).map(a => ({ uuid: a.uuid, name: a.name, level: a.level, size: a.size, rarity: a.rarity ?? "common", traits: [...(a.system?.traits?.value ?? [])], pack: "This world", rank: 0 }));
  const score = c => { const n = c.name.toLowerCase(); return n === q ? 0 : n.startsWith(q) ? 1 : 2; };
  return [...world, ...await allCreatures()].filter(c => c.name.toLowerCase().includes(q)).sort((a, b) => score(a) - score(b) || a.rank - b.rank || a.name.localeCompare(b.name) || a.level - b.level).slice(0, limit);
}
const GEAR = ["weapon", "armor", "shield", "equipment", "consumable", "treasure", "backpack", "ammo"];
async function resolveCreatures(brief) {
  const out = new Map();
  for (const c of brief.creatures) {
    if (!c.uuid) { const hits = (await findCreatures(c.name, 50)).filter(h => h.name.toLowerCase() === c.name.toLowerCase()); if (hits.length !== 1) throw new Error(hits.length ? `Several creatures are called ${c.name}: ${hits.slice(0, 6).map(h => `${h.pack} level ${h.level}`).join("; ")}. Pick one.` : `No creature is called ${c.name}.`); c.uuid = hits[0].uuid; }
    if (out.has(c.uuid)) continue;
    const a = await fromUuid(c.uuid); if (!(a instanceof Actor) || a.type !== "npc") throw new Error(`${c.name || c.uuid} isn't a creature.`);
    const speed = k => Number(a.system.movement?.speeds?.[k]?.value) || 0;
    out.set(c.uuid, { uuid: c.uuid, name: a.name, level: a.level, n: SIZE_SQUARES[a.size] ?? 1, swim: !!speed("swim"), animal: !!a.system.traits.value?.includes("animal"), waterOnly: !!speed("swim") && !["land", "fly", "climb", "burrow"].some(speed), carries: carriesTreasure(a.system.traits.value, GEAR.some(k => a.itemTypes?.[k]?.length)) });
  }
  for (const c of brief.creatures) c.name ||= out.get(c.uuid).name;
  return out;
}

/* ---------- threat ---------- */
export const partySize = () => game.settings.get(ID, "partySize");
export const partyLevels = () => (game.actors.party?.members ?? []).filter(a => a.type === "character").map(a => ({ name: a.name, level: a.level }));
/** The party level a brief is worked out for (0.46.0): the level a GM set for this fight, otherwise the party's sheets now (suggestedLevel). */
export const fightLevel = b => b?.partyLevelSet && Number.isFinite(b.partyLevel) ? b.partyLevel : suggestedLevel();
/** The level the sheets suggest: the most common, the lowest on a tie. Never taken silently: the dialog shows it and asks. */
export function suggestedLevel() { const n = new Map(); for (const { level } of partyLevels()) n.set(level, (n.get(level) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 1; }
export function threatOf(levels, level, claimed = null) {
  const size = partySize(), r = game.pf2e.gm.calculateXP(level, size, levels, [], {});
  return { level, size, xp: r.totalXP, rating: r.rating, budgets: r.encounterBudgets, claimed, claimNote: claimDiffers(claimed, r.totalXP) ? `The notes say ${claimed} XP; the calculation says ${r.totalXP}.` : "" };
}
const levelsOf = (brief, info) => brief.creatures.flatMap(c => Array(c.count).fill(adjustedLevel(info.get(c.uuid).level, c.adjust)));

/* ---------- treasure ---------- */
const ledger = () => game.settings.get(ID, "treasure") ?? { manual: {}, builds: {} };
export const ledgerFor = level => ledgerLine(ledger(), level);
export async function setManualTreasure(level, gp) { gmOnly(); const l = foundry.utils.deepClone(ledger()); l.manual[level] = Math.max(0, Number(gp) || 0); await game.settings.set(ID, "treasure", l); }
let itemIndex = null;
/** Drop the compendium indexes (0.61.0, EB-52): main.mjs calls it when a compendium's creature or item is made, changed or deleted, so a homebrew
    creature or item added to a pack mid-session is found without a reload. */
export function dropIndexes(doc) { if (!doc?.pack) return; if (doc.documentName === "Actor") creatureIndex = null; if (doc.documentName === "Item") itemIndex = null; }
async function treasureCandidates() {
  if (itemIndex) return itemIndex;
  const fields = ["system.level.value", "system.price.value", "system.traits.rarity", "system.traits.value", "system.category"], row = e => ({ uuid: e.uuid, name: e.name, level: e.system?.level?.value ?? 0, gp: toGp(e.system?.price?.value), rarity: e.system?.traits?.rarity ?? "common", category: e.system?.category ?? "", healing: !!e.system?.traits?.value?.includes("healing") });
  const eq = await game.packs.get("pf2e.equipment-srd")?.getIndex({ fields }), goods = game.modules.get("kctg-2e")?.active ? await game.packs.get("kctg-2e.kctg-2e")?.getIndex({ fields }) : null;
  return itemIndex = { items: eq ? [...eq].filter(e => e.type === "consumable").map(row) : [], goods: [...(goods ?? []), ...(eq ?? [])].filter(e => e.type === "treasure" && ["gem", "art-object"].includes(e.system?.category)).map(row) };   /* gems and art, not trade goods: no chickens in a cache */
}
async function listedTreasure(brief, carriers) {
  const lines = [];
  for (const t of brief.treasure) {
    const to = t.on === "cache" || !carriers.length ? "cache" : carriers.includes(t.on) ? t.on : carriers[0];
    if (t.coins) { lines.push({ kind: "coins", coins: t.coins, gp: toGp(t.coins), to }); continue; }
    let uuid = t.uuid, name = t.name;
    if (!uuid) { const c = await treasureCandidates(), eq = await game.packs.get("pf2e.equipment-srd")?.getIndex(), hit = eq?.find(e => e.name.toLowerCase() === name.toLowerCase()) ?? [...c.goods, ...c.items].find(e => e.name.toLowerCase() === name.toLowerCase()); if (!hit) throw new Error(`No item is called ${name}.`); uuid = hit.uuid; name = hit.name; }
    const it = await fromUuid(uuid); if (!it) throw new Error(`No item at ${uuid}.`);
    lines.push({ kind: "item", uuid, name: it.name, gp: toGp(it.system?.price?.value), qty: t.qty, to });
  }
  return { lines, value: Math.round(lines.reduce((a, l) => a + l.gp * (l.qty ?? 1), 0) * 100) / 100, note: "" };
}

/* ---------- planning a build (nothing is created) ---------- */
/** Everything a build will do. Nothing is written until place(). On a place with rooms and floors (readBuilding) each creature gets a room of its own
    choosing (posts.mjs): room is then a room for everyone, or null, and pins the rooms already chosen, { creature key: room number or { n, by, why } }. Elsewhere room (0.42.0, F-6): left out, the builder's own pick by the numbers; null, the
    whole map; { n, by, why }, that room (by "angel" or "gm"). only: the keys of the creatures to plan for, all when null. */
export async function prepare(scene, rawBrief, { seed = null, except = null, room, pins = {}, only = null, heartWas = null } = {}) {
  gmOnly();
  /* placing replaces this map's build, so what it placed isn't in the way and its treasure doesn't count against the new one */
  const old = scene.getFlag(ID, "build"); except ??= new Set(old ? scene.tokens.filter(t => t.getFlag(ID, "built") === old.id).map(t => t.id) : []);
  const brief = cleanBrief(rawBrief); if (!brief.creatures.length) throw new Error("The brief has no creatures.");
  const building = await readBuilding(scene, { except });
  const info = await resolveCreatures(brief), { read, why, model, px, ox, oy } = building ? { read: null, why: "", model: building.floors[building.at].model, px: building.px, ox: building.ox, oy: building.oy } : await readMap(scene, { except });
  const level = fightLevel(brief); brief.partyLevel = level;
  const threat = threatOf(levelsOf(brief, info), level, brief.claimedXP);
  const s = seed ?? (Math.floor(Math.random() * 1e6) + 1); let list = expandCreatures(brief, c => info.get(c.uuid));
  const early = [], rooms = building ? building.rooms : roomList(model), roomAuto = building ? null : suggestRoom(rooms, list, brief.mood); let post = null;
  for (const c of list) c.leader = brief.bands.some(x => x.key === brief.creatures[c.group].band && x.leader?.row === c.group && x.leader.n === Number(c.key.split("-")[1]));
  let chosen = room === undefined ? (roomAuto ? { ...roomAuto, by: "builder" } : null) : room;
  const inRoom = chosen ? rooms.find(r => r.n === chosen.n) : null; if (chosen && !inRoom) { early.push(building ? `This place has no room ${chosen.n} now, so the builder chose.` : `This map has no room ${chosen.n} now, so they stand anywhere on it.`); chosen = null; }
  /* on a place every creature has its own line in the Preview, so it has there the number its token will have */
  if (building) { const kind = c => `${c.label}|${brief.creatures[c.group].adjust}`, all = Map.groupBy(list, kind), seen = new Map();
    for (const c of list) { const k = kind(c), n = (seen.get(k) ?? 0) + 1; seen.set(k, n); if (all.get(k).length > 1) c.num = n; }
    for (const c of list) { const a = brief.creatures[c.group].adjust; c.label = `${a ? `${a[0].toUpperCase()}${a.slice(1)} ` : ""}${c.label}${c.num ? ` ${c.num}` : ""}`; } }
  if (only) list = list.filter(c => only.has(c.key));
  if (building) post = postAll(building, list, { mood: brief.mood, seed: s, text: `${brief.doing} ${brief.beat}`, pins, all: chosen?.n ?? null, heartWas });
  const plan = building ? standAll(building, list, post, { seed: s }) : layout(model, list, { seed: s, mood: brief.mood, room: inRoom?.id ?? null }), warnings = [...early, ...(post?.warnings ?? []), ...plan.warnings];
  if (why) warnings.unshift(why);
  /* 0.54.0 (EB-14): nothing placed is no encounter: the Preview says so, and `place` refuses it (no cache, ledger line or journal) */
  if (!plan.placed.length) warnings.unshift(chosen ? building ? "Nothing fits in this room: pick another one." : "Nothing fits in this room: pick another room or the whole map." : "Nothing could be placed on this map.");   /* review 1: the Preview stays open to pick another room */
  if (building && model.entry.source !== "tokens") warnings.push("The party isn't on this map yet, so I took the open ground in front of the place as where they come in.");
  else if (model.entry.source !== "tokens") warnings.push(model.entry.source === "read" ? `The party isn't on this map yet, so I took the ${model.entry.edge} edge as where they come in (their last heading).` : "The party isn't on this map, and the read has no heading, so I took the south edge as where they come in.");
  if (threat.claimNote) warnings.push(threat.claimNote);
  const carriers = brief.creatures.flatMap((c, g) => info.get(c.uuid).carries ? plan.placed.filter(p => p.group === g).map(p => p.key) : []);
  const treasure = brief.treasureMode === "none" ? { lines: [], value: 0, note: "No treasure asked for." } : brief.treasureMode === "list" ? await listedTreasure(brief, carriers)
    : chooseTreasure({ gp: treasureFor(level, threat.rating), level, carriers, lair: brief.mood === "lair", candidates: await treasureCandidates(), seed: s });
  const line = ledgerFor(level), refund = old && ledger().builds?.[old.id]?.level === level ? ledger().builds[old.id].gp : 0, left = line.left + refund; if (treasure.value > left) warnings.push(`This treasure (${treasure.value} gp) goes over what's left for level ${level}: ${Math.max(0, left)} of ${levelTotal(level)} gp.`);
  return { scene, brief, info, read, model, px, ox, oy, level, threat, plan, treasure, warnings, seed: s, rooms, room: chosen, roomAuto, list, building, post, pins };
}
/* where a cache goes: its anchor if the brief or the map has one */
function cacheSquare(prep, taken) {
  if (prep.building) return cacheSpot(prep.building, prep.post, prep.plan.placed);
  const pick = prep.room ? prep.rooms?.find(r => r.n === prep.room.n) : null, m = prep.model, inside = x => !pick || (m.inMap(x.at[0], x.at[1]) && m.roomOf[m.idx(x.at[0], x.at[1])] === pick.id);   /* in the chosen room (0.42.0) */
  const a = m.anchors.find(x => ["cave", "camp", "ruins", "fallen", "stones"].includes(x.kind) && inside(x)); const at = a?.at ?? pick?.centre ?? [Math.floor(m.cols / 2), Math.floor(m.rows / 2)]; return nearestFree(m, at, 1, taken); }
const planTaken = prep => { const t = new Set(); for (const p of prep.plan.placed) for (let a = 0; a < p.n; a++) for (let b = 0; b < p.n; b++) t.add(prep.model.idx(p.i + a, p.j + b)); return t; };

/* ---------- the preview: GM-only drawings, gone on confirm or cancel ---------- */
export async function showPreview(prep) {
  gmOnly();   /* 0.55.0 (EBS-17) */
  const { scene, px, ox, oy, plan, model } = prep; await canvasSettled(scene);
  const at = floor => prep.building?.floors[floor]?.level ? { levels: [prep.building.floors[floor].level], elevation: prep.building.floors[floor].elev } : {};
  const rect = (i, j, n, color, text, fill = .45, floor = 0) => ({ ...at(floor), author: game.user.id, x: ox + i * px, y: oy + j * px, hidden: true, shape: { type: "r", width: n * px, height: n * px }, fillType: CONST.DRAWING_FILL_TYPES.SOLID, fillColor: color, fillAlpha: fill, strokeColor: color, strokeAlpha: 1, strokeWidth: 6, text, fontSize: 22, textColor: "#ffffff", flags: { [ID]: { preview: true } } });
  const data = plan.placed.map(p => rect(p.i, p.j, p.n, ROLE_COLOR[p.role] ?? "#606060", `${p.label}\n${p.role}`, .45, p.floor));
  if (prep.treasure.lines.some(l => l.to === "cache")) { const at = cacheSquare(prep, prep.building ? null : planTaken(prep)); if (at) data.push(rect(at[0], at[1], 1, "#c0a000", "Cache", .45, at[2])); }
  if (model.entry.source !== "tokens") for (const [i, j] of model.entry.squares) data.push(rect(i, j, 1, "#2080c0", "Party comes in here", .3, prep.building?.at));
  /* the chosen room (0.42.0, F-6): a GM-only region over its squares, and its number and who picked it at its middle */
  const pick = prep.room && !prep.building ? prep.rooms?.find(r => r.n === prep.room.n) : null;
  if (pick) { const sq = model.rooms[pick.id].squares;
    await scene.createEmbeddedDocuments("Region", [{ name: `Room ${pick.n} (preview)`, color: "#e0b020", visibility: CONST.REGION_VISIBILITY.GAMEMASTER, levels: [], flags: { [ID]: { preview: true } },
      shapes: roomRects(sq, model.cols).map(([i, j, w, h]) => ({ type: "rectangle", x: ox + i * px, y: oy + j * px, width: w * px, height: h * px, rotation: 0 })) }]);
    data.push({ author: game.user.id, x: ox + (pick.centre[0] - 2) * px, y: oy + pick.centre[1] * px, hidden: true, shape: { type: "r", width: 5 * px, height: px }, fillType: CONST.DRAWING_FILL_TYPES.NONE, strokeAlpha: 0, text: `Room ${pick.n}: ${ROOM_BY[prep.room.by] ?? "picked"}`, fontSize: 30, textColor: "#ffe080", flags: { [ID]: { preview: true } } }); }
  const docs = await scene.createEmbeddedDocuments("Drawing", data);
  return docs.map(d => d.id);
}
export const ROOM_BY = { builder: "the builder's pick", angel: "Angel's pick", gm: "your pick" };
export async function clearPreview(scene) { gmOnly(); for (const type of ["Drawing", "Region"]) { const ids = scene.getEmbeddedCollection(type).filter(d => d.getFlag(ID, "preview")).map(d => d.id); if (ids.length) await scene.deleteEmbeddedDocuments(type, ids); } }

/* ---------- placing ---------- */
async function folderFor(type) { return game.folders.find(f => f.type === type && f.name === FOLDER && f.getFlag(ID, "own")) ?? Folder.create({ name: FOLDER, type, flags: { [ID]: { own: true } } }); }
async function importCreature(uuid, adjust, buildId, folder) {
  const src = await fromUuid(uuid), data = src.toObject(); delete data._id;
  data.folder = folder.id; data.ownership = { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE };
  foundry.utils.setProperty(data, `flags.${ID}`, { built: buildId, source: uuid, adjust });
  if (uuid.startsWith("Compendium.")) foundry.utils.setProperty(data, "_stats.compendiumSource", uuid);
  const a = await Actor.create(data); if (adjust) await a.applyAdjustment(adjust);
  return a;
}
/** Make it real. Removes this map's earlier build first. Returns a report. */
/* 0.59.0 (EB-52): one build per map at a time on this page: a second place() while one runs would leave documents Clear can never find */
const building = new Set();
export async function place(prep) {
  gmOnly();
  const id = prep?.scene?.id; if (building.has(id)) throw new Error("This map is already being built: wait for that build to finish, then build again.");
  building.add(id); try { return await placeNow(prep); } finally { building.delete(id); }
}
/* the floor something stands on, for its document: its level and that floor's height (nothing on a scene with one floor) */
const onFloor = p => p?.level ? { level: p.level, elevation: p.elev ?? 0 } : {};
/* each creature's room for a later Re-place: its key, which stays the same while the Map Generator's place does, and the square and floor they were
   given, which finds the room again where the keys don't (walls changed by hand, the Map Generator switched off) */
/* the room the fight was planned in, so moving them doesn't plan it anew */
const heartKey = prep => prep.rooms.find(r => r.n === prep.post?.heart?.n)?.key ?? null;
const postKeys = prep => Object.fromEntries(prep.plan.placed.map(p => [p.key, { key: prep.rooms.find(r => r.n === p.room).key, level: p.level ?? null, at: [p.i, p.j] }]));
async function placeNow(prep) {
  const { scene, brief, plan, treasure, px, ox, oy, level, seed } = prep;
  if (!plan.placed.length) throw new Error("Nothing could be placed, so nothing was built: no cache, treasure or journal for an empty encounter.");   /* 0.54.0 (EB-14) */
  /* 0.60.0 (EB-52): what can fail on bad input is looked up before the old build is cleared, so a creature or an item deleted since Preview
     leaves the old encounter as it was */
  const missing = [];
  for (const c of brief.creatures) if (!(await fromUuid(c.uuid).catch(() => null))) missing.push(c.name || c.uuid);
  for (const l of treasure.lines) if (l.kind !== "coins" && !(await fromUuid(l.uuid).catch(() => null))) missing.push(l.name || l.uuid);
  if (missing.length) throw new Error(`Nothing was changed: ${[...new Set(missing)].join(", ")} can't be found any more (deleted since Preview?). Preview again.`);
  await canvasSettled(scene); await clear(scene, { quiet: true, brief }); await clearPreview(scene);
  const buildId = foundry.utils.randomID(8), flag = { [ID]: { built: buildId } }, actorFolder = await folderFor("Actor");
  /* the build's id first (0.33.1, review): cut off half way, Clear still finds and removes what was made; the full record replaces it at the end */
  await scene.update({ [`flags.${ID}.build`]: { id: buildId, partial: true, at: Date.now() } });
  /* one world actor per creature and adjustment, never the compendium's own */
  const actors = new Map();
  for (const c of brief.creatures) { const k = `${c.uuid}|${c.adjust}`; if (!actors.has(k)) actors.set(k, await importCreature(c.uuid, c.adjust, buildId, actorFolder)); }
  const tokenData = [];
  /* one number per kind across the whole build (0.33.2, Rhea's pick from the live test): three rows of the same creature were three "Goblin Warrior"s
     the GM couldn't tell apart; a kind that appears once keeps its plain name */
  const nameOfRow = p => { const c = brief.creatures[p.group]; return actors.get(`${c.uuid}|${c.adjust}`).name; };
  const kindCount = new Map(); for (const p of plan.placed) kindCount.set(nameOfRow(p), (kindCount.get(nameOfRow(p)) ?? 0) + 1);
  const kindSeen = new Map(), numberOf = p => { const n = nameOfRow(p); if (prep.building) return p.num ? `${n} ${p.num}` : n; if ((kindCount.get(n) ?? 0) < 2) return n; const k = (kindSeen.get(n) ?? 0) + 1; kindSeen.set(n, k); return `${n} ${k}`; };
  for (const p of plan.placed) { const c = brief.creatures[p.group], a = actors.get(`${c.uuid}|${c.adjust}`), idx = Number(p.key.split("-")[1]);
    const t = (await a.getTokenDocument({ x: ox + p.i * px, y: oy + p.j * px })).toObject();
    Object.assign(t, { x: ox + p.i * px, y: oy + p.j * px, actorLink: false, hidden: p.state === "hidden", disposition: CONST.TOKEN_DISPOSITIONS.HOSTILE, name: numberOf(p), ...onFloor(p) });
    foundry.utils.setProperty(t, `flags.${ID}`, { built: buildId, key: p.key, group: p.group, role: p.role, run: c.run, auto: false, model: null, opus: c.opus, band: c.band || null, leader: brief.bands.some(b => b.key === c.band && b.leader?.row === p.group && b.leader.n === idx) });   /* band and leader: a copy for the eye; the brief is what is read (0.26.0). Was: stored for the group releases, nothing acts on them yet (0.24.0) */
    tokenData.push(t); }
  const made = await scene.createEmbeddedDocuments("Token", tokenData), byKey = new Map(made.map(t => [t.getFlag(ID, "key"), t]));
  /* the treasure ledger's line right after the tokens (0.60.0, EB-52): a build cut off later still counts its treasure, and Clear takes the line off */
  { const l = foundry.utils.deepClone(ledger()); l.builds[buildId] = { level, gp: treasure.value }; await game.settings.set(ID, "treasure", l); }
  /* how each starts (0.41.0, F-3, Rhea's "A for sure"): Alert or Hidden hold their main weapon (a ranged row its ranged weapon, as since 0.33.2: a hidden
     lookout that had to draw came out of hiding before it could shoot); Unaware and Asleep hold nothing, so they must Draw; then Asleep is Unconscious.
     The start goes on the token (`start`, `readied`), so the fight's start knows it and leaves the gear alone */
  for (const t of made) { const p = plan.placed.find(x => x.key === t.getFlag(ID, "key")); if (!p) continue;
    try { await readyGear(t.actor, p.state, p.role); } catch (e) { console.warn(`${ID} | gear at the start`, e); }
    if (p.state === "asleep") await t.actor.increaseCondition("unconscious");
    await t.update({ [`flags.${ID}.start`]: p.state, [`flags.${ID}.readied`]: true }); }
  /* hidden at the start (B-7, 0.33.2): its initiative is rolled on Stealth, and the fight's start hides it in Visioner by that roll (fight.mjs hiddenAtStart) */
  for (const t of made) if (plan.placed.find(p => p.key === t.getFlag(ID, "key"))?.state === "hidden") { await t.setFlag(ID, "startHidden", true); await t.actor.update({ "system.initiative.statistic": "stealth" }); }
  /* treasure on who carries it, or in a cache */
  const lootText = []; let cache = null, cacheLost = false;
  if (treasure.lines.some(l => l.to === "cache")) { const found = cacheSquare(prep, prep.building ? null : planTaken(prep)), at = found ?? [0, 0], floor = prep.building?.floors[at[2] ?? 0], folder = actorFolder;
    if (!found) cacheLost = true;   /* 0.59.0 (EB-52): said in the warnings, never silent */
    const loot = await Actor.create({ name: "Cache", type: "loot", folder: folder.id, flags: flag });
    const t = (await loot.getTokenDocument({ x: ox + at[0] * px, y: oy + at[1] * px })).toObject(); Object.assign(t, { x: ox + at[0] * px, y: oy + at[1] * px, hidden: true, actorLink: true, ...onFloor(floor) }); foundry.utils.setProperty(t, `flags.${ID}`, { built: buildId, cache: true });
    [cache] = await scene.createEmbeddedDocuments("Token", [t]); }
  for (const l of treasure.lines) { const tok = l.to === "cache" ? cache : byKey.get(l.to), who = l.to === "cache" ? "in the cache" : `on ${tok?.name}`; if (!tok) continue; const actor = tok.actor;
    if (l.kind === "coins") { await actor.inventory.addCoins(l.coins); lootText.push(`${[l.coins.gp && `${l.coins.gp} gp`, l.coins.sp && `${l.coins.sp} sp`, l.coins.cp && `${l.coins.cp} cp`].filter(Boolean).join(", ")} ${who}`); }
    else { const d = (await fromUuid(l.uuid)).toObject(); delete d._id; foundry.utils.setProperty(d, "system.quantity", l.qty ?? 1); await actor.createEmbeddedDocuments("Item", [d]); lootText.push(`${l.qty > 1 ? `${l.qty} × ` : ""}${l.name} ${who}`); } }
  /* the threat again, from the real tokens */
  const threat = threatOf(made.map(t => t.actor.level), level, brief.claimedXP);
  /* the journal */
  const setup = plan.placed.map(p => `${byKey.get(p.key)?.name}: ${standLine(prep, p)}`);
  if (prep.room && !prep.building) setup.unshift(`They start in room ${prep.room.n} of the map's ${prep.rooms.length} (${ROOM_BY[prep.room.by] ?? "picked"}): ${prep.room.why}`);
  if (cache) { const at = prep.building && cacheSpot(prep.building, prep.post, plan.placed), r = at && prep.building.rooms.find(x => x.n === at[3]); setup.push(`A hidden cache${r ? ` (${roomPlace(prep.building, r)})` : ""}. Reveal the token when they find it.`); }
  const folder = await folderFor("JournalEntry"), entry = await JournalEntry.create({ name: brief.name || `Encounter: ${scene.name}`, folder: folder.id, ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE }, flags: flag,
    pages: journalPages(brief, { threat, setup, treasure: lootText, treasureNote: treasure.note }).map((p, i) => ({ name: p.name, type: "text", sort: (i + 1) * 100000, text: { content: p.content, format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML } })) });
  /* map notes only where the brief asks; a clue players may find needs OBSERVER on its own page (DEVELOPING.md) */
  const noteData = [], warnings = [];
  if (cacheLost) warnings.push("No free square was found for the cache, so it was put in the map's top-left corner: move it where it belongs.");
  for (const n of brief.notes) { const named = prep.building && !n.at ? roomNamed(prep.building, n.anchor, { loose: true }) : null, piece = prep.building && !n.at && !named ? pieceNamed(prep.building, n.anchor) : null, a = n.at || named || piece ? null : prep.model.anchors.find(x => x.kind === n.anchor), at = n.at ?? named?.centre ?? piece?.at.map(Math.floor) ?? a?.at, lv = named || piece ? prep.building.floors[(named ?? piece.room).floor] : prep.building?.floors[0]; if (!at) { warnings.push(`Note "${n.title}": no ${n.anchor} on this map.`); continue; }
    const [page] = await entry.createEmbeddedDocuments("JournalEntryPage", [{ name: n.title, type: "text", sort: 900000 + noteData.length, ownership: { default: n.player ? CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER : CONST.DOCUMENT_OWNERSHIP_LEVELS.INHERIT }, text: { content: paragraphs(n.text), format: CONST.JOURNAL_ENTRY_PAGE_FORMATS.HTML } }]);
    noteData.push({ ...(lv?.level ? { levels: [lv.level], elevation: lv.elev } : {}), x: ox + (at[0] + .5) * px, y: oy + (at[1] + .5) * px, entryId: entry.id, pageId: page.id, text: n.title, iconSize: 40, texture: { src: "icons/svg/book.svg" }, flags: flag }); }
  if (noteData.length) await scene.createEmbeddedDocuments("Note", noteData);
  /* records (the ledger line went in right after the tokens, 0.60.0) */
  const update = { [`flags.${ID}.build`]: whole({ id: buildId, seed, threat, rev: prep.read?.rev ?? null, at: Date.now(), entry: entry.id, room: prep.room ? { n: prep.room.n, by: prep.room.by, why: prep.room.why } : null, ...(prep.building ? { posts: postKeys(prep), heart: heartKey(prep) } : {}), lines: Object.fromEntries(plan.placed.map((p, i) => [p.key, setup[i]])), brief }), [`flags.${ID}.brief`]: whole(brief) };   /* whole (0.60.0, EB-52); the brief as built (0.57.0, EB-18): Re-place lays out what was built, not a brief handed in since */
  if (!scene.journal) { update.journal = entry.id; update.journalEntryPage = entry.pages.contents.find(p => p.name === "Overview")?.id ?? null; }
  await scene.update(update);
  if (threat.rating !== prep.threat.rating) warnings.push(`Threat changed once the real tokens were counted: ${prep.threat.rating} became ${threat.rating}.`);
  warnings.push(...nextToParty(scene));
  return { buildId, seed, threat, tokens: made.length, cache: !!cache, journal: entry.id, treasure: treasure.value, loot: lootText, warnings: [...prep.warnings, ...warnings] };
}
/** Hidden monsters a party token landed on or next to. Rhea decides what to do; nothing moves on its own. */
export function nextToParty(scene) {
  const d = scene.dimensions, px = scene.grid.size, floorOf = t => levelOf(t)?.id ?? null, party = partyTokens(scene);
  const hidden = scene.tokens.filter(t => t.getFlag(ID, "built") && !t.getFlag(ID, "cache")).map(t => { const [i, j] = footprint(t, d.sceneX, d.sceneY, px)[0]; return { name: t.name, i, j, n: Math.ceil(t.width), hidden: t.hidden, floor: floorOf(t) }; });
  return [...new Set([null, ...hidden.map(m => m.floor)])].flatMap(f => hiddenNextTo(party.filter(t => floorOf(t) === f).flatMap(t => footprint(t, d.sceneX, d.sceneY, px)), hidden.filter(m => m.floor === f))).map(m => `The party is next to hidden ${m.name}.`);
}
/** One step: prepare and place with no preview, for scripts and tests. */
export async function build(scene, brief, opts = {}) { return place(await prepare(scene, brief, opts)); }

/* ---------- Rebuild, Clear, Re-place ---------- */
/** Delete what the current build made, by id. Hand-placed things and Survey Sheet's documents have no such flag and stay. */
/** 0.85.0 (ER 36/01): the creatures of the Actors sidebar a brief is built from: one dragged into Build out of this module's own folder is a build's actor, and
    clearing that build deleted it, so the new build stopped half way with nothing on the map. brief: one not saved on its scene yet. */
const sources = brief => new Set([brief, ...game.scenes.map(s => [s.getFlag(ID, "brief"), s.getFlag(ID, "build")?.brief]).flat()].flatMap(b => Object.values(b?.creatures ?? {})).map(c => c?.uuid).filter(Boolean));
export async function clear(scene, { quiet = false, brief = null } = {}) {
  gmOnly();
  const b = scene.getFlag(ID, "build"); if (!b) { if (!quiet) ui.notifications.info("This map has no build to clear."); return { removed: 0 }; }
  const of = doc => doc.getFlag(ID, "built") === b.id; let removed = 0;
  for (const type of ["Token", "Note", "Drawing"]) { const ids = scene.getEmbeddedCollection(type).filter(of).map(d => d.id); if (ids.length) { await scene.deleteEmbeddedDocuments(type, ids); removed += ids.length; } }
  const entry = game.journal.find(of), wasScene = entry && scene.journal?.id === entry.id;
  if (wasScene) await scene.update({ journal: null, journalEntryPage: null });
  if (entry) await entry.delete();
  /* a build's actors go too, unless a token someone placed by hand still uses one */
  const inUse = id => game.scenes.some(s => s.tokens.some(t => t.actorId === id));
  const named = sources(brief), kept = game.actors.filter(a => of(a) && named.has(a.uuid)); for (const a of kept) await a.update({ [`flags.${ID}.built`]: gone() });   /* the GM's own from here on */
  const dropped = game.actors.filter(a => of(a) && !named.has(a.uuid) && !inUse(a.id)).map(a => a.id); if (dropped.length) await Actor.deleteDocuments(dropped);
  const l = foundry.utils.deepClone(ledger()); delete l.builds[b.id]; await game.settings.set(ID, "treasure", l);
  await scene.update({ [`flags.${ID}.build`]: gone() });
  return { removed, actors: dropped.length };
}
/* a creature's line in the journal: its room, its part, how it starts and how far the party walks to it */
const standLine = (prep, p) => `${prep.building ? `${roomPlace(prep.building, prep.rooms.find(r => r.n === p.room))}, ` : ""}${p.role}, ${p.state}, ${Number.isFinite(p.approach) ? `${p.approach} ft of walking from the party's way in` : "no walking way in from the party"}`;
/** A new layout around where the party is now, for the tokens the build already placed. */
export async function prepareReplace(scene, seed = null, { pins = {}, room = null } = {}) {
  /* 0.57.0 (EB-18): the brief the build was made from; a build from before 0.57.0 has none stored and uses the map's brief, as it did */
  const b = scene.getFlag(ID, "build"), brief = b?.brief ?? scene.getFlag(ID, "brief"); if (!b || !brief) throw new Error("This map has no build to move.");
  const mine = new Set(scene.tokens.filter(t => t.getFlag(ID, "built") === b.id && !t.getFlag(ID, "cache")).map(t => t.id));   /* the cache stays where it is, so nobody is moved onto it */
  const moving = { ...brief, treasureMode: "none" }; const now = await readBuilding(scene, { except: mine });
  if (!now) { const prep = await prepare(scene, moving, { seed, except: mine, room: b.room ?? null }); if (b.posts) prep.warnings.unshift("This map no longer reads as a place with rooms (is the Map Generator off?), so nobody's room could be kept."); return prep; }   /* the room it was built in (0.42.0); none before */
  /* on a place with rooms everyone keeps their room and finds another square in it, round where the party is now */
  const roomAt = (level, [i, j]) => { const f = now.floors.find(x => (x.level ?? null) === level); return f?.model.inMap(i, j) ? now.rooms.find(r => r.n === f.roomOf[f.model.idx(i, j)]) : null; }, kept = {}, lost = [], tokens = scene.tokens.filter(t => mine.has(t.id)), there = new Set(tokens.map(t => t.getFlag(ID, "key")));
  /* a build from before rooms were kept has none: the room each stands in now */
  for (const t of tokens) { const k = t.getFlag(ID, "key"), was = Array.isArray(b.posts?.[k]?.at) ? b.posts[k] : { level: levelOf(t)?.id ?? null, at: footprint(t, now.ox, now.oy, now.px)[0] }, r = (was.key && now.known ? now.rooms.find(x => x.key === was.key) : null) ?? roomAt(was.level, was.at);
    if (r) kept[k] = { n: r.n, by: "kept", why: "where they were" }; else if (!room && !pins[k]) lost.push(t.name); }
   if (!there.size) throw new Error("None of this build's creatures are on the map any more.");   /* one deleted since has no line and takes nobody's square */
  const prep = await prepare(scene, moving, { seed, except: mine, room, pins: room ? pins : { ...kept, ...pins }, only: there, heartWas: now.known && !room ? now.rooms.find(r => r.key === b.heart)?.n ?? null : null });
  if (lost.length) prep.warnings.unshift(`${lost.join(", ")}: the room they were in isn't there any more, so the builder chose.`);
  return prep;
}
export async function applyReplace(prep) {
  gmOnly();   /* 0.55.0 (EBS-17) */
  const { scene, plan, px, ox, oy } = prep; await clearPreview(scene); await canvasSettled(scene);
  const b = scene.getFlag(ID, "build"), ups = [], movement = {};
  for (const p of plan.placed) { const t = scene.tokens.find(x => x.getFlag(ID, "built") === b.id && x.getFlag(ID, "key") === p.key); if (!t) continue; ups.push({ _id: t.id, x: ox + p.i * px, y: oy + p.j * px, ...onFloor(p) }); movement[t.id] = { constrainOptions: { ignoreWalls: true, ignoreCost: true } }; }
  if (ups.length) await scene.updateEmbeddedDocuments("Token", ups, prep.building ? { animate: false, teleport: true } : { animate: false, movement });
  await scene.update({ [`flags.${ID}.build.seed`]: plan.seed, ...(prep.building ? { [`flags.${ID}.build.posts`]: postKeys(prep), [`flags.${ID}.build.heart`]: heartKey(prep) } : {}) });
  /* the journal says where they are now */
  /* the journal says where they are now; a build from before 0.71.0 kept no lines, and its page stays as it is */
  const page = game.journal.get(b.entry)?.pages.contents.find(p => p.name === "Overview"), notes = [];
  if (page && b.lines) {
    const lines = plan.placed.flatMap(p => { const t = scene.tokens.find(x => x.getFlag(ID, "built") === b.id && x.getFlag(ID, "key") === p.key); return t && b.lines[p.key] ? [{ key: p.key, name: t.name, was: b.lines[p.key], now: `${t.name}: ${standLine(prep, p)}` }] : []; });
    const { html, done } = movedLines(page.text?.content, lines), byHand = lines.filter(l => !done.includes(l.key)).map(l => l.name);
    if (done.length) { await page.update({ "text.content": html }); await scene.update({ [`flags.${ID}.build.lines`]: Object.fromEntries(lines.filter(l => done.includes(l.key)).map(l => [l.key, l.now])) }); }
    if (byHand.length) notes.push(`The journal's line was changed by hand, so it still says where they were: ${byHand.join(", ")}.`);
  }
  return { moved: ups.length, warnings: [...prep.warnings, ...nextToParty(scene), ...notes] };
}
/** Store a brief on the map for the Build dialog to pick up, written in a chat. Nothing is placed. */
/* a chat's door: mind lines in the brief are Angel's unless they say they are the GM's own words (minds.mjs `stampBrief`, 0.24.0) */
export async function submitBrief(scene, brief, { by = "angel", force = false } = {}) {
  gmOnly(); const { brief: merged, skipped } = mergeBrief(scene.getFlag(ID, "brief"), stampBrief(brief, by), { by, force });   /* the GM's own lines stay (0.33.1, review) */
  const clean = cleanBrief(merged); await scene.update({ [`flags.${ID}.brief`]: whole(clean) });   /* whole (0.60.0, EB-52): setFlag merges */ if (skipped.length) clean.skipped = skipped; return clean;
}
