/* The simulator's own never-events, looked at before and after every action of every fight. They guard the simulator, not the module. Each answers in words,
   or null when all is well; the engine stops the fight and hands back its seed. The attack penalty is worked out a second time in the engine's turn loop. */
import { H, HARD, W } from "./maps.mjs";

/** Before an action: may this one act at all? */
export function refereeAct(st, i) {
  if (st.dead[i]) return "a dead creature acted"; if (st.out[i] || st.hp[i] <= 0) return "an unconscious creature acted"; return null;
}
/* "Prone and Incapacitated Creatures": two may be in one square only when one of them lies where it fell (unconscious, or awake again and not yet up or away) and is the
   other's size or smaller */
const lies = (st, k) => st.out[k] === 1 || (st.woke[k] === 1 && st.prone[k] === 1), mayShare = (st, a, b) => lies(st, a) && st.rk[a] <= st.rk[b] || lies(st, b) && st.rk[b] <= st.rk[a];
/** After an action: is the whole state still possible? */
export function refereeState(st, i) {
  if (st.left < 0 || st.left > st.budget) return `more actions than it has (${st.budget - st.left} of ${st.budget})`;
  if (st.pathN > st.path.length) return "a path ran over its room";
  let own = 0, up0 = 0, up1 = 0;
  for (let k = 0; k < st.n; k++) {
    if (st.hp[k] < 0 || st.hp[k] > st.card[k].hp) return `HP out of bounds (${st.hp[k]} of ${st.card[k].hp})`;
    if (st.dead[k]) continue; const n = st.sz[k], x = st.x[k], y = st.y[k];
    if (st.hp[k] === 0 && !st.out[k]) return "a creature at 0 HP is up"; if (st.dying[k] < 0 || st.dying[k] >= 4) return `dying ${st.dying[k]} on a living creature`; if (st.dying[k] && st.hp[k] > 0) return "a dying creature has HP"; if (st.side[k] === 1 && st.out[k]) return "a monster is unconscious, not dead";
    if (!st.out[k]) { if (st.side[k]) up1++; else up0++; }
    if (x < 0 || y < 0 || x + n > W || y + n > H) return "a creature is off the map";
    for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { const q = v * W + u, h = st.occ[q] >= 0 ? st.occ[q] : st.low[q]; if (st.cells[q] > HARD) return "a creature stands in something solid"; if (h === k) own++; else if (h < 0) return "a square is held by no one"; else if (!mayShare(st, k, h)) return "two creatures share a square"; }
  }
  if (up0 !== st.up[0] || up1 !== st.up[1]) return "the count of who is up is wrong";
  let held = 0; for (let q = 0; q < W * H; q++) if (st.occ[q] >= 0 || st.low[q] >= 0) held++;
  return held === own ? null : "a square is held by no one";
}
