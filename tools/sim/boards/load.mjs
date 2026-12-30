/* Real places for the simulator's fights: reads a folder of boards (boards.json files, made by boards/make.mjs or read off a Foundry scene) once, and
   turns one board and one of its scenes into the map a fight is laid out on. The folder is not in this repository: boards of a campaign's own places are private. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { MAXW, MAXH } from "../maps.mjs";

const cache = new Map();
/** Every board under a folder (boards.json in it or in its sub-folders), in a fixed order. */
export function boardsFrom(folder) {
  if (Array.isArray(folder)) return folder; if (cache.has(folder)) return cache.get(folder);
  const files = [], walk = d => { for (const n of readdirSync(d).sort()) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (n === "boards.json") files.push(p); } }; walk(folder);
  const list = files.flatMap(f => JSON.parse(readFileSync(f, "utf8"))).filter(b => b.w <= MAXW && b.h <= MAXH && b.scenes?.length); if (!list.length) throw new Error(`no boards in ${folder}`);
  cache.set(folder, list); return list;
}
/** The map of a fight on board b in its scene: the squares, the wall lines, the cover, and where each side starts. */
export function boardMap(b, scene) {
  const W = b.w, cells = new Uint8Array(W * b.h); b.cells.forEach((row, y) => { for (let x = 0; x < W; x++) cells[y * W + x] = +row[x]; });
  return { kind: "place", w: b.w, h: b.h, board: b.name, what: b.kind, scene: scene.id, reason: scene.reason, cells, solid: true, heroes: scene.heroes, monsters: scene.monsters, segs: b.segs, covers: b.covers, rooms: b.rooms, lights: b.lights, doors: b.doors, ...(b.blaze ? { blaze: b.blaze, fuel: b.fuel } : {}), ...(b.wet ? { wet: b.wet } : {}), ...(b.height ? { height: b.height } : {}), dark: !!b.dark, daylight: b.daylight ?? [] };
}
