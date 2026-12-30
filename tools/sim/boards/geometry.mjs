/* Wall lines on the edges between squares, and what a board holds besides its squares. Shared by the board maker, the loader and the engine.
   A line is [ax, ay, bx, by, bits] in square-corner units (square [x, y] spans x to x + 1 and y to y + 1): the Runner packet's own `ground.walls` form. */
import { W, H, HARD } from "../maps.mjs";

export const MOVE = 1 /* nobody walks across */, SHOT = 2 /* no blow, shot or spell crosses: no line of effect */;
export const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];   /* the engine's eight ways, in its order */

/** Do the segments p-q and a-b cross or touch? (A line that only touches a wall's end is stopped too: nothing slips through a corner.) */
export function crosses(px, py, qx, qy, ax, ay, bx, by) {
  const d = (qx - px) * (by - ay) - (qy - py) * (bx - ax), e = 1e-9;
  if (Math.abs(d) < e) return false;   /* parallel: running along a wall isn't crossing it */
  const t = ((ax - px) * (by - ay) - (ay - py) * (bx - ax)) / d, u = ((ax - px) * (qy - py) - (ay - py) * (qx - px)) / d;
  return t > e && t < 1 - e && u >= -e && u <= 1 + e;
}
/** Is the straight line p to q cut by a wall line with any of these bits? */
export function cut(segs, px, py, qx, qy, bits) { for (const s of segs) if (s[4] & bits && crosses(px, py, qx, qy, s[0], s[1], s[2], s[3])) return true; return false; }
/** For each square, the ways out of it that a wall line bars: bit d set when the step in direction d, middle to middle, crosses a line nobody walks across. */
const made = new WeakMap();   /* a board's lines are the same in every fight on it: worked out once */
export function barsOf(segs) {
  const old = made.get(segs); if (old && old.length === W * H) return old;
  const bar = new Uint8Array(W * H), walls = segs.filter(s => s[4] & MOVE); made.set(segs, bar); if (!walls.length) return bar;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let d = 0; d < 8; d++) { const nx = x + DX[d], ny = y + DY[d]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    if (cut(walls, x + .5, y + .5, nx + .5, ny + .5, MOVE)) bar[y * W + x] |= 1 << d; }
  return bar;
}
/** Walking distance in squares (diagonals as one) from a set of squares to every square, over ground one can stand on and round the wall lines. */
export function reach(cells, segs, from) {
  const bar = barsOf(segs), d = new Int16Array(W * H).fill(999), list = [...from]; for (const q of from) d[q] = 0;
  for (let k = 0; k < list.length; k++) { const q = list[k], x = q % W, y = (q - x) / W; for (let w = 0; w < 8; w++) { if (bar[q] & 1 << w) continue; const nx = x + DX[w], ny = y + DY[w]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const nq = ny * W + nx; if (cells[nq] > HARD || d[nq] <= d[q] + 1) continue; d[nq] = d[q] + 1; list.push(nq); } }
  return d;
}
/** How much of the line p to q lies inside the rectangle (x, y, w, h): over 0 when it runs through the inside. */
export function through(px, py, qx, qy, x, y, w, h) {
  let t0 = 0, t1 = 1; const dx = qx - px, dy = qy - py;
  if (dx === 0) { if (px <= x || px >= x + w) return -1; } else { const a = (x - px) / dx, b = (x + w - px) / dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  if (dy === 0) { if (py <= y || py >= y + h) return -1; } else { const a = (y - py) / dy, b = (y + h - py) / dy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  return t1 - t0;
}
