/* Boards from real places: node tools/sim/boards/make.mjs --mapgen ../angel-map-generator --out FOLDER
   Builds every kind of place the Map Generator knows, outside Foundry, and writes each ground floor as a board the simulator can fight on (boards.json):
   the squares, the wall lines on the edges between squares, what gives cover, the lights, the rooms with what they are for, and where each side would
   start, with the reason to be there. A board is the whole place with a margin of yard, up to 48 by 36; a bigger place is cut to the window of that size that holds most of
   its rooms, a door to the outside and some of the yard (the cluster a fight spreads through). A place taller than wide is turned.
   The format follows the Runner's packet: wall lines are [ax, ay, bx, by, bits] in square-corner units (square [x, y] spans x to x + 1). */
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { MAXW, MAXH, OPEN, HARD, TRUNK, SOLID, resize } from "../maps.mjs";
import { MOVE, SHOT, reach } from "./geometry.mjs";

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const root = resolve(arg("--mapgen") ?? "../angel-map-generator"), out = resolve(arg("--out") ?? "boards-out"), load = f => import(pathToFileURL(resolve(root, "scripts", f)).href);
const { placeFromBrief, BUILDINGS, SIZES, MEANS } = await load("brief.mjs"), { segments } = await load("place.mjs"), { fightOf, ring, slowSquares } = await load("fight.mjs");

/** One floor of a place as a board, or null with the reason it can't be one. */
export function boardOf(p, f, name) {
  const turn = p.rows > p.cols, cols = turn ? p.rows : p.cols, rows = turn ? p.cols : p.rows, T = (x, y) => turn ? [y, x] : [x, y], R = (x, y, w, h) => turn ? [y, x, h, w] : [x, y, w, h];
  /* the board: the whole place with a margin of yard when that fits the biggest board, else the window of that size */
  const BW = Math.min(MAXW, Math.max(24, cols + 4)), BH = Math.min(MAXH, Math.max(16, rows + 4)); resize(BW, BH);
  const segs = [], covers = [], hard = new Set(), block = new Set(), doors = [], rooms = f.rooms.filter(r => r.w != null).map(r => { const [x, y, w, h] = R(r.x, r.y, r.w, r.h); return { purpose: r.purpose ?? r.id, x, y, w, h }; });
  for (const s of segments(f)) { const a = T(...s.a), b = T(...s.b);
    if (s.type === "wall") segs.push([...a, ...b, s.kind === "parapet" || s.kind === "edge" ? MOVE : MOVE | SHOT]);
    else if (s.type === "window" || s.type === "portcullis") segs.push([...a, ...b, MOVE]);   /* a shot goes through an unglazed window or the bars; nobody walks through */
    else if (s.type === "door") doors.push({ a, b, outer: s.kind === "outer", label: s.opening?.label ?? "a door" }); }   /* R1: doors stand open */
  for (const q of f.pieces) { const fo = fightOf(q); if (!fo.role) continue; const s = fo.shape, [x, y, w, h] = R(s.x, s.y, s.w, s.h);
    if (fo.cover === "standard") covers.push([x, y, w, h].map(v => Math.round(v * 100) / 100));
    if (fo.role === "block" && fo.moves) { for (const [a, b] of ring(s)) segs.push([...T(...a), ...T(...b), MOVE].map((v, i) => i < 4 ? Math.round(v * 100) / 100 : v));
      for (let u = Math.floor(x); u < x + w; u++) for (let v = Math.floor(y); v < y + h; v++) if (u + .5 > x && u + .5 < x + w && v + .5 > y && v + .5 < y + h) block.add(u + "," + v); }
    else if (fo.role === "slow") for (const sq of slowSquares(q, { cols: p.cols, rows: p.rows })) hard.add(T(sq.x ?? sq[0], sq.y ?? sq[1]).join(",")); }
  const inRoom = (x, y) => rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  /* the window: most rooms' floor, a door to the outside, and yard to come from */
  let best = null; for (let oy = Math.min(0, rows - BH); oy <= Math.max(0, rows - BH); oy++) for (let ox = Math.min(0, cols - BW); ox <= Math.max(0, cols - BW); ox++) {
    if (cols <= BW && ox !== Math.floor((cols - BW) / 2) || rows <= BH && oy !== Math.floor((rows - BH) / 2)) continue;
    let ins = 0, yard = 0; for (let y = oy; y < oy + BH; y++) for (let x = ox; x < ox + BW; x++) if (inRoom(x, y)) ins++; else yard++;
    const dn = doors.filter(d => d.outer && d.a[0] > ox && d.b[0] < ox + BW && d.a[1] > oy && d.b[1] < oy + BH).length, score = ins + Math.min(yard, 100) + 40 * Math.min(dn, 2);
    if (!best || score > best.score) best = { ox, oy, score, ins, yard }; }
  const { ox, oy } = best, cells = new Uint8Array(BW * BH), at = (x, y) => y * BW + x, inside = new Uint8Array(BW * BH);
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const k = (x + ox) + "," + (y + oy); cells[at(x, y)] = block.has(k) ? TRUNK : hard.has(k) ? HARD : OPEN; inside[at(x, y)] = inRoom(x + ox, y + oy) ? 1 : 0; }
  const shift = s => [s[0] - ox, s[1] - oy, s[2] - ox, s[3] - oy, s[4]], seen = s => Math.max(s[0], s[2]) >= 0 && Math.min(s[0], s[2]) <= BW && Math.max(s[1], s[3]) >= 0 && Math.min(s[1], s[3]) <= BH;
  const b = { name, kind: p.kind, from: "Map Generator", w: BW, h: BH, cells: Array.from({ length: BH }, (_, y) => Array.from({ length: BW }, (_, x) => cells[at(x, y)]).join("")), segs: segs.map(shift).filter(seen),
    covers: covers.map(c => [c[0] - ox, c[1] - oy, c[2], c[3]]).filter(c => c[0] < BW && c[1] < BH && c[0] + c[2] > 0 && c[1] + c[3] > 0),
    lights: (f.lights ?? []).map(l => { const [x, y] = T(l.x, l.y); return { kind: l.kind, x: x - ox, y: y - oy, bright: l.bright, dim: l.dim }; }).filter(l => l.x >= 0 && l.y >= 0 && l.x < BW && l.y < BH),
    rooms: rooms.map(r => ({ ...r, x: r.x - ox, y: r.y - oy })).filter(r => r.x < BW && r.y < BH && r.x + r.w > 0 && r.y + r.h > 0), doors: doors.map(d => ({ ...d, a: [d.a[0] - ox, d.a[1] - oy], b: [d.b[0] - ox, d.b[1] - oy] })).filter(d => d.a[0] >= 0 && d.a[1] >= 0 && d.b[0] <= BW && d.b[1] <= BH),
    cut: cols > BW || rows > BH ? `a ${BW} by ${BH} window of a place ${cols} by ${rows}` : null };
  /* where each side starts: the residents in their biggest room and the rooms beside it, the callers in the yard 30 to 60 feet's walk from them */
  const big = b.rooms.map(r => ({ ...r, x0: Math.max(0, r.x), y0: Math.max(0, r.y), x1: Math.min(BW, r.x + r.w) - 1, y1: Math.min(BH, r.y + r.h) - 1 })).map(r => ({ ...r, n: (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1) })).sort((a, c) => c.n - a.n)[0];
  if (!big || big.n < 12) return { skip: "no room of 12 squares in the window" };
  const home = [big.x0, big.y0, big.x1, big.y1], from = []; for (let y = big.y0; y <= big.y1; y++) for (let x = big.x0; x <= big.x1; x++) if (cells[at(x, y)] <= HARD) from.push(at(x, y));
  const d = reach(cells, b.segs, from); let spot = null, shut = 0;
  /* a room whose only door lies beyond the window can't be reached on this board: it is closed off (solid), so nobody is put there and nothing is seen through it */
  for (let q = 0; q < BW * BH; q++) if (cells[q] <= HARD && d[q] >= 999) { cells[q] = SOLID; shut++; } b.cells = Array.from({ length: BH }, (_, y) => Array.from({ length: BW }, (_, x) => cells[at(x, y)]).join(""));
  for (let y = 0; y + 3 <= BH; y++) for (let x = 0; x + 5 <= BW; x++) { let free = 0, sum = 0, near = 99; for (let v = y; v < y + 3; v++) for (let u = x; u < x + 5; u++) { const q = at(u, v); if (inside[q] || cells[q] > HARD || d[q] > 200) continue; free++; sum += d[q]; near = Math.min(near, d[q]); }
    if (free < 8 || near < 6) continue; const mean = sum / free, score = -Math.abs(mean - 10) + free / 15; if (!spot || score > spot.score) spot = { score, rect: [x, y, x + 4, y + 2], walk: Math.round(mean) }; }
  if (!spot) return { skip: "no yard in the window within a walk of the rooms" };
  const way = b.doors.filter(q => q.outer).map(q => q.label)[0] ?? "an open side";
  b.scenes = [{ id: "home", reason: `the monsters are at home in the ${big.purpose}; the party comes in from the yard by ${way}`, monsters: home, heroes: spot.rect, walk: spot.walk * 5 },
    { id: "raid", reason: `the party is inside, in the ${big.purpose}; the monsters come at the place from the yard by ${way}`, monsters: spot.rect, heroes: home, walk: spot.walk * 5 }];
  b.counts = { inside: inside.reduce((a, c) => a + c, 0), walls: b.segs.filter(s => s[4] & SHOT).length, cover: b.covers.length, slow: [...cells].filter(c => c === HARD).length, doors: b.doors.length, lights: b.lights.length, shut };
  return b;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const boards = [], skipped = {};
  for (const kind of Object.keys(BUILDINGS)) for (const size of Object.keys(SIZES)) for (const means of Object.keys(MEANS)) for (const seed of [1, 2]) for (const condition of BUILDINGS[kind].crypt ? ["tended"] : ["kept", "crumbling"]) {
    if (condition === "crumbling" && !["keep", "tower", "castle", "farm", "house", "temple"].includes(kind)) continue;
    let p; try { p = placeFromBrief({ kind, size, means, condition, seed }); } catch (e) { skipped["could not be built"] = (skipped["could not be built"] ?? 0) + 1; continue; }
    const f = p.floors.find(f => f.id === "ground") ?? p.floors[0], b = boardOf(p, f, `${kind}-${size}-${means}-${condition}-${seed}`);
    if (b.skip) skipped[b.skip] = (skipped[b.skip] ?? 0) + 1; else boards.push(b); }
  mkdirSync(out, { recursive: true }); writeFileSync(resolve(out, "boards.json"), JSON.stringify(boards));
  const by = {}; for (const b of boards) by[b.kind] = (by[b.kind] ?? 0) + 1;
  console.log(`${boards.length} boards: ${Object.entries(by).map(([k, n]) => `${k} ${n}`).join(", ")}. Skipped: ${JSON.stringify(skipped)}. Cut to a window: ${boards.filter(b => b.cut).length}.`);
}
