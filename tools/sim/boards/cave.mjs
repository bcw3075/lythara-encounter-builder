/* A hand-laid place for the simulator, carved out of rock from a short description: chambers (each with a use), tunnels between them, open ground
   outside, and the pieces that stand in it. It gives a board in the same form as boards/make.mjs, so everything that plays a real place plays it.
   The descriptions themselves are not in this repository (they sit beside the other boards). Nothing here throws dice: the uneven edge of a chamber comes
   from a fixed hash of its square, so the same description always gives the same cave.

   { name, kind, w, h,
     chambers: [{ id, use, cx, cy, rx, ry }]            an uneven oval of floor round [cx, cy]
     tunnels:  [{ from, to, width, via: [[x, y]] }]     floor `width` squares wide (1 or 2) from one chamber's middle to the other's, by the points between
     open:     [{ x, y, w, h }]                         open ground (the hillside before the mouth)
     pieces:   [{ type, x, y, w, h }]                   pillar (blocks, a square), rubble and pool (slow ground), crates (slow ground and cover), fire (a light), rock (solid again), fuel (ground that can burn), blaze (ground that burns), water (deep and calm: engine.mjs, IN THE WATER)
   } */
import { BOUND, OPEN, HARD, TRUNK, SOLID } from "../maps.mjs";

const hash = (x, y) => { let h = Math.imul(x * 73856093 ^ y * 19349663, 0x9E3779B1); h ^= h >>> 15; return (h >>> 0) / 4294967296; };
export function caveBoard(d) {
  const W = d.w, H = d.h, cell = new Uint8Array(W * H).fill(SOLID), inside = (x, y) => x >= 1 && y >= 1 && x < W - 1 && y < H - 1, dig = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) cell[y * W + x] = OPEN; };
  const mid = Object.fromEntries(d.chambers.map(c => [c.id, c]));
  for (const c of d.chambers) for (let y = Math.floor(c.cy - c.ry - 1); y <= c.cy + c.ry + 1; y++) for (let x = Math.floor(c.cx - c.rx - 1); x <= c.cx + c.rx + 1; x++) {
    const r = ((x + .5 - c.cx) / c.rx) ** 2 + ((y + .5 - c.cy) / c.ry) ** 2; if (inside(x, y) && r <= .78 + .44 * hash(x, y)) dig(x, y); }
  for (const t of d.tunnels ?? []) { const pts = [[mid[t.from].cx, mid[t.from].cy], ...(t.via ?? []), [mid[t.to].cx, mid[t.to].cy]];
    for (let k = 0; k + 1 < pts.length; k++) { const [ax, ay] = pts[k], [bx, by] = pts[k + 1], n = Math.ceil(2 * Math.hypot(bx - ax, by - ay)); for (let s = 0; s <= n; s++) { const x = Math.floor(ax + (bx - ax) * s / n), y = Math.floor(ay + (by - ay) * s / n); if (!inside(x, y)) continue; dig(x, y); if ((t.width ?? 1) >= 2) { if (inside(x + 1, y)) dig(x + 1, y); if (inside(x, y + 1)) dig(x, y + 1); if (inside(x + 1, y + 1)) dig(x + 1, y + 1); } } } }
  for (const o of d.open ?? []) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) dig(x, y);
  const covers = [], lights = [], wet = (d.pieces ?? []).some(p => p.type === "water") ? new Uint8Array(W * H) : null, burns = (d.pieces ?? []).some(p => p.type === "blaze"), blaze = burns ? new Uint8Array(W * H) : null, fuel = burns ? new Uint8Array(W * H) : null;
  for (const p of d.pieces ?? []) { const w = p.w ?? 1, h = p.h ?? 1; if (p.type === "fire") { lights.push({ kind: "fire", x: p.x + .5, y: p.y + .5, bright: p.bright ?? 20, dim: p.dim ?? 40 }); continue; }
    if (p.type === "blaze" || p.type === "fuel") { for (let y = p.y; y < p.y + h; y++) for (let x = p.x; x < p.x + w; x++) if (cell[y * W + x] < TRUNK) { fuel[y * W + x] = 1; if (p.type === "blaze") blaze[y * W + x] = 1; } continue; }   /* ground that can burn, and what burns already (engine.mjs: HEAT). After the walls and posts in the list */
    if (p.type === "water") { for (let y = Math.max(0, p.y); y < Math.min(H, p.y + h); y++) for (let x = Math.max(0, p.x); x < Math.min(W, p.x + w); x++) if (cell[y * W + x] < TRUNK) { cell[y * W + x] = HARD; wet[y * W + x] = 1; } continue; }
    for (let y = p.y; y < p.y + h; y++) for (let x = p.x; x < p.x + w; x++) { if (x < 0 || y < 0 || x >= W || y >= H) continue; const q = y * W + x; if (p.type === "rock") cell[q] = SOLID; else if (p.type === "gap") cell[q] = BOUND; /* a gorge, a pit, deep water: nobody stands there, everybody sees and shoots across, and it hides nobody */ else if (cell[q] === SOLID) continue; else cell[q] = p.type === "pillar" ? TRUNK : HARD; }
    if (p.type === "crates") covers.push([p.x, p.y, w, h]); }
  const count = v => cell.reduce((n, c) => n + (c === v ? 1 : 0), 0);
  return { name: d.name, kind: d.kind, from: "laid by hand", w: W, h: H, ...(burns ? { blaze, fuel } : {}), ...(wet ? { wet } : {}), ...(d.height ? { height: d.height } : {}), dark: d.dark !== false /* a cave is dark but for its fires and the daylight outside */, daylight: d.open ?? [], covers, lights, doors: [], segs: [], cut: null, pieces: d.pieces ?? [],
    rooms: d.chambers.map(c => ({ id: c.id, purpose: c.use, x: Math.floor(c.cx - c.rx), y: Math.floor(c.cy - c.ry), w: Math.ceil(2 * c.rx), h: Math.ceil(2 * c.ry) })),
    cells: Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => cell[y * W + x]).join("")), counts: { inside: count(OPEN) + count(HARD), walls: 0, cover: covers.length, slow: count(HARD), doors: 0, lights: lights.length, shut: 0 }, scenes: [] };
}
