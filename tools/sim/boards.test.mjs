/* The tests of real places (boards/): wall lines on the edges between squares, windows, the pieces that give cover, and the board maker's closing off of what can't be reached.
   Each expected answer was worked out by hand from the lines' places, before running.
   NOT TESTED HERE: a creature wider than one square at a wall line, pushes and Trample across one, flying over one, what the monsters' own picture of the ground (--packet) knows of far walls,
   the lights (carried on the board, not played yet), shut doors (R1: every door stands open), and the independent counters, which don't know wall lines. */
import * as engine from "./engine.mjs";
import { HARD, W, H } from "./maps.mjs";
import { MOVE, SHOT, barsOf, cut, reach, through } from "./boards/geometry.mjs";
import { boardMap } from "./boards/load.mjs";
const { st } = engine;

export function boardTests(t) {
  const { is, group, hero, plain1, field, bare } = t, A = () => hero("A", "front-liner"), X = () => plain1("X", { hp: 30 });
  const on = (at, segs, covers = null, cells = bare()) => { const f = field([A(), X()], at, cells); f.map = { ...f.map, solid: true, segs, covers }; engine.begin(f); };
  const dist = (x, y) => { engine.flood(0, st.x[0], st.y[0], 0, 400); return Math.min(engine.dist[(y * W + x) * 2], engine.dist[(y * W + x) * 2 + 1]); };
  /* THE WALL: a line from corner (5, 3) to corner (5, 8), on the edge between columns 4 and 5, rows 3 to 7. A at [4, 5], X at [5, 5]: side by side, the wall between them */
  const wall = [[5, 3, 5, 8, MOVE | SHOT]];
  group("a wall line between two squares", () => {
    on([[4, 5], [5, 5]], wall);
    is("no line of effect to the square beyond it", engine.loe(4, 5, 1, 5, 5, 1), false);
    is("so no Strike across it, though the foe is 5 feet away", engine.canHit(0, st.card[0].strikes[0], 1, 4, 5), false);
    is("the step across is barred, straight (a row up, where nobody stands) and on both diagonals", [engine.stepCost(0, 4, 4, 5, 4, 0), engine.stepCost(0, 4, 5, 5, 4, 0), engine.stepCost(0, 4, 5, 5, 6, 0)], [0, 0, 0]);
    is("a step along it is free", engine.stepCost(0, 4, 5, 4, 4, 0), 1);
    /* the way round: up the wall's west side, [4, 4], [4, 3], [4, 2] (the wall ends at the corner (5, 3), and no diagonal passes that corner), across to [5, 2], then down its east side, [5, 3], [5, 4]: six squares */
    is("the way round its end to the square above X is six squares", dist(5, 4), 6);
    is("past its end the line is open again", engine.loe(4, 2, 1, 5, 2, 1), true);
    is("a diagonal step round the very end of the wall is stopped: nothing slips through a corner", engine.stepCost(0, 4, 2, 5, 3, 0), 0);
  });
  group("a window: a shot goes through, nobody walks through", () => {
    on([[4, 5], [5, 5]], [[5, 3, 5, 8, MOVE]]);
    is("line of effect", engine.loe(4, 5, 1, 5, 5, 1), true); is("the step, a row up", engine.stepCost(0, 4, 4, 5, 4, 0), 0);
  });
  group("without a board nothing is asked of wall lines", () => { const f = field([A(), X()], [[4, 5], [5, 5]]); engine.begin(f); is("no lines", [st.segs, st.bar, st.covers], [null, null, null]); is("the step", engine.stepCost(0, 4, 5, 5, 5, 0), 0 /* X stands there */); is("a free step", engine.stepCost(0, 4, 5, 4, 4, 0), 1); });
  /* THE TABLE: a piece from (6, 5) to (8, 6), two squares long, that gives standard cover. A at [3, 5], X at [10, 5]: the line between their middles, y = 5.5, runs through it */
  group("a piece that gives cover", () => {
    const table = [[6, 5, 2, 1]]; on([[3, 5], [10, 5]], [], table);
    is("standard cover across the table", engine.coverOf(0, 3, 5, 1), 2);
    is("none from two rows down: the line misses it", (() => { on([[3, 8], [10, 8]], [], table); return engine.coverOf(0, 3, 8, 1); })(), 0);
    is("none for one who stands in it and strikes out", (() => { on([[6, 5], [10, 5]], [], table); return engine.coverOf(0, 6, 5, 1); })(), 0);
    is("but the one who stands in it has it", (() => { on([[3, 5], [7, 5]], [], table); return engine.coverOf(0, 3, 5, 1); })(), 2);
  });
  group("the geometry", () => {
    is("a line that crosses", cut(wall, 4.5, 5.5, 5.5, 5.5, SHOT), true); is("one that runs along the wall doesn't", cut(wall, 5, 2, 5, 9, SHOT), false); is("bits are kept apart", cut([[5, 3, 5, 8, MOVE]], 4.5, 5.5, 5.5, 5.5, SHOT), false);
    is("the steps the wall bars from [4, 5]: east, south-east, north-east", barsOf(wall)[5 * W + 4], 1 | 16 | 32);
    is("through a rectangle: the share of the line inside it", through(3.5, 5.5, 10.5, 5.5, 6, 5, 2, 1).toFixed(3), (2 / 7).toFixed(3));
    /* a box of walls round [10, 10]: nothing reaches it */
    const box = [[10, 10, 11, 10, 3], [11, 10, 11, 11, 3], [11, 11, 10, 11, 3], [10, 11, 10, 10, 3]], d = reach(bare(), box, [0]);
    is("a walled-in square can't be reached, its neighbour can", [d[10 * W + 10], d[10 * W + 9] < 999], [999, true]);
    const c = bare(); c[1] = HARD; is("rough ground is walked over", reach(c, [], [0])[2], 2);
  });
  group("a board becomes a fight's map", () => { const b = { name: "b", kind: "a house", cells: Array.from({ length: H }, () => "0".repeat(W)), segs: wall, covers: [], rooms: [], lights: [], doors: [] }, m = boardMap(b, { id: "home", reason: "r", heroes: [0, 0, 4, 2], monsters: [10, 5, 15, 9] });
    is("its kind, scene and sides", [m.kind, m.scene, m.solid, m.heroes, m.monsters, m.segs.length], ["place", "home", true, [0, 0, 4, 2], [10, 5, 15, 9], 1]); });
}
