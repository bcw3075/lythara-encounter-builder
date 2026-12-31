/* Maps made from a seed. A map is a grid of 5-foot squares in one byte array: OPEN, HARD (difficult ground), TRUNK (nothing can stand there, but it
   doesn't stop a blow or a shot: the module's own rule for trees, `solidWalls` in scripts/fight.mjs) and SOLID (a wall: stops both). */
export const OPEN = 0, HARD = 1, TRUNK = 2, SOLID = 3, BOUND = 4 /* on a map a gorge or a pit (boards/cave.mjs, "gap"); and ground a creature won't stand on because its post doesn't reach there (intent.mjs: fence). Nothing to hide behind */, KINDS = ["open", "woods", "rooms"];
/* The board is 24 by 16 unless a real place (boards/) says otherwise: `resize` sets it for the fight at hand, and whoever imports W, H and CELLS sees the new numbers.
   Arrays that live as long as the program are made for the biggest board, MAXCELLS. */
export const MAXW = 48, MAXH = 36, MAXCELLS = MAXW * MAXH;
export let W = 24, H = 16, CELLS = W * H;
export function resize(w = 24, h = 16) { if (!(w > 0 && h > 0 && w <= MAXW && h <= MAXH)) throw new Error(`a board of ${w} by ${h}: ${MAXW} by ${MAXH} at most`); W = w; H = h; CELLS = w * h; }

/** kind: one of KINDS; dice: a seeded Dice; most: the side in squares of the biggest creature that must be able to get through.
    Out: { kind, cells, solid (any SOLID square), heroes: [x0, y0, x1, y1], monsters: the same } (the two starting areas, ends included). */
export function makeMap(kind, dice, most = 1) {
  const cells = new Uint8Array(CELLS), at = (x, y) => y * W + x, between = (a, b) => a + dice.int(b - a + 1);
  const patch = (x, y, r) => { for (let j = Math.max(0, y - r); j <= Math.min(H - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(W - 1, x + r); i++) if (cells[at(i, j)] === OPEN && dice.next() < 0.75) cells[at(i, j)] = HARD; };
  if (kind === "rooms") {
    /* two rooms, a corridor between them, and a doorway narrower than the corridor where it meets one of the rooms */
    cells.fill(SOLID); const dig = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells[at(x, y)] = OPEN; };
    const a = [1, between(1, 2), between(7, 8), between(12, 14)], b = [between(15, 16), between(1, 2), 22, between(12, 14)], door = Math.max(1, most), wide = Math.min(door + 1, 5), y0 = between(4, 11 - wide);
    dig(...a); dig(...b); dig(a[2] + 1, y0, b[0] - 1, y0 + wide - 1);
    const dx = dice.int(2) ? a[2] + 1 : b[0] - 1, dy = y0 + dice.int(wide - door + 1); for (let y = y0; y < y0 + wide; y++) if (y < dy || y >= dy + door) cells[at(dx, y)] = SOLID;
    for (let k = dice.int(3); k > 0; k--) { const r = dice.int(2) ? a : b; patch(between(r[0], r[2]), between(r[1], r[3]), 0); }
    return { kind, cells, solid: true, heroes: a, monsters: b };
  }
  for (let k = kind === "woods" ? 2 + dice.int(4) : dice.int(3); k > 0; k--) patch(dice.int(W), dice.int(H), 1);
  /* trunks stand far enough apart that the biggest creature here gets between any two, so no one is ever walled in by trees */
  if (kind === "woods") for (let k = 0; k < 60; k++) { const x = dice.int(W), y = dice.int(H); let near = false;
    for (let j = Math.max(0, y - most); j <= Math.min(H - 1, y + most) && !near; j++) for (let i = Math.max(0, x - most); i <= Math.min(W - 1, x + most); i++) if (cells[at(i, j)] === TRUNK) { near = true; break; }
    if (!near) cells[at(x, y)] = TRUNK; }
  return { kind, cells, solid: false, heroes: [1, 2, 6, H - 3], monsters: [W - 9, 1, W - 2, H - 2] };
}
/** The two maps with a gap between the sides (the settings' "gap"): "pass", a wall of rock, and "hedge", a belt of trees that stops a creature but not a shot. */
export const GAPS = ["pass", "hedge"];
/** One of them, for creatures no wider than two squares: the belt is one or two squares deep and runs from edge to edge, the gap in it one or two squares wide. gap: [x0, y0, x1, y1], ends included. */
export function makeGap(kind, dice, most = 1) {
  if (most > 2) throw new Error("a gap of two squares lets nothing wider through"); const cells = new Uint8Array(CELLS), deep = 1 + dice.int(2), wide = Math.max(most, 1 + dice.int(2)), x0 = 9 + dice.int(4), y0 = 2 + dice.int(H - 3 - wide);
  for (let k = dice.int(3); k > 0; k--) { const u = dice.int(W), v = dice.int(H); for (let y = Math.max(0, v - 1); y <= Math.min(H - 1, v + 1); y++) for (let x = Math.max(0, u - 1); x <= Math.min(W - 1, u + 1); x++) if (dice.next() < .75) cells[y * W + x] = HARD; }
  for (let y = 0; y < H; y++) if (y < y0 || y >= y0 + wide) for (let x = x0; x < x0 + deep; x++) cells[y * W + x] = kind === "pass" ? SOLID : TRUNK;
  return { kind, cells, solid: kind === "pass", heroes: [1, 2, 6, H - 3], monsters: [W - 9, 1, W - 2, H - 2], gap: [x0, y0, x0 + deep - 1, y0 + wide - 1] };
}
/** The ways out of a map by these sides ("west" is behind the heroes, "east" behind the monsters): the squares of that edge one can stand on. Rooms have their walls there: a doorway is broken through the outer wall, wide enough for the biggest. Out: the squares (y * W + x). */
export function openEdge(map, sides, dice, most = 1) {
  const at = [], take = (x, y) => { if (map.cells[y * W + x] <= HARD) at.push(y * W + x); };
  for (const s of sides) { if (map.kind === "rooms") { const r = s === "west" ? map.heroes : map.monsters, x = s === "west" ? 0 : W - 1, y0 = r[1] + dice.int(r[3] - r[1] + 2 - most); for (let y = y0; y < y0 + most; y++) map.cells[y * W + x] = OPEN; for (let y = y0; y < y0 + most; y++) take(x, y); continue; }
    if (s === "west" || s === "east") for (let y = 0; y < H; y++) take(s === "west" ? 0 : W - 1, y); else for (let x = 0; x < W; x++) take(x, s === "north" ? 0 : H - 1); }
  return [...new Set(at)];
}
/** The map as text, one row a line, for the replay. who(x, y): a character for a creature there, or null. */
export const drawMap = (cells, who = () => null) => Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) => who(x, y) ?? ".,T#~"[cells[y * W + x]]).join("")).join("\n");
