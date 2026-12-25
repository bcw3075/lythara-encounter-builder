/* The simulator's own never-events, looked at before and after every action of every fight. They guard the simulator, not the module. Each answers in words,
   or null when all is well; the engine stops the fight and hands back its seed. The attack penalty is worked out a second time in the engine's turn loop. */
import { H, HARD, W } from "./maps.mjs";

/** Before an action: may this one act at all? */
export function refereeAct(st, i) {
  if (st.dead[i]) return "a dead creature acted"; if (st.out[i] || st.hp[i] <= 0) return "an unconscious creature acted"; return null;
}
/** After an action: is the whole state still possible? */
export function refereeState(st, i) {
  if (st.left < 0 || st.left > st.budget) return `more actions than it has (${st.budget - st.left} of ${st.budget})`;
  if (st.pathN > st.path.length) return "a path ran over its room";
  let squares = 0, up0 = 0, up1 = 0;
  for (let k = 0; k < st.n; k++) {
    if (st.hp[k] < 0 || st.hp[k] > st.card[k].hp) return `HP out of bounds (${st.hp[k]} of ${st.card[k].hp})`;
    if (st.dead[k]) continue; const n = st.sz[k], x = st.x[k], y = st.y[k];
    if (st.hp[k] === 0 && !st.out[k]) return "a creature at 0 HP is up"; if (st.dying[k] < 0 || st.dying[k] >= 4) return `dying ${st.dying[k]} on a living creature`; if (st.dying[k] && st.hp[k] > 0) return "a dying creature has HP"; if (st.side[k] === 1 && st.out[k]) return "a monster is unconscious, not dead";
    if (!st.out[k]) { if (st.side[k]) up1++; else up0++; }
    if (x < 0 || y < 0 || x + n > W || y + n > H) return "a creature is off the map";
    for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { if (st.occ[v * W + u] !== k) return "two creatures share a square"; if (st.cells[v * W + u] > HARD) return "a creature stands in something solid"; }
    squares += n * n;
  }
  if (up0 !== st.up[0] || up1 !== st.up[1]) return "the count of who is up is wrong";
  let held = 0; for (let q = 0; q < W * H; q++) if (st.occ[q] >= 0) held++;
  return held === squares ? null : "a square is held by no one";
}
