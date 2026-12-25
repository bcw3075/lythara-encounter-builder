/* The simulator's own never-events, looked at before and after every action of every fight. They guard the simulator, not the module. Each answers in words,
   or null when all is well; the engine stops the fight and hands back its seed. The attack penalty is worked out a second time in the engine's turn loop.
   ITS OWN RECORD (`book`, below): what comes back, runs out or goes on by itself is worked out here a second time, from what HAPPENED (a reaction was used, a shield raised, a condition given, a flat check rolled, a turn began or
   ended), which the engine only announces; never from the engine's own state. After every action and at every turn's end the two must say the same. */
import { H, HARD, W } from "./maps.mjs";
import { AT, C, C_NAME } from "./powers.mjs";

const MAX = 24;   /* the engine's most creatures (it can't be asked: it reads this file) */

const KINDS = C_NAME.length, i8 = n => new Int8Array(n), i32 = n => new Int32Array(n);
/* begun, ended: how many of its turns have started and ended (the dead one's go on being counted: a length counted by them does too). used: its reaction is spent. up: its shield is raised. own: conditions that end by their own rule, by
   kind; timed: those with a length: until `by` has begun or ended so many turns. held: { v, g, level, until, and where both stood }. burns: persistent damage by type. due: the actions its turn should have (-1: not known) */
const book = { begun: i32(MAX), ended: i32(MAX), used: i8(MAX), up: i8(MAX), own: i8(KINDS * MAX), timed: [], held: [], burns: Array.from({ length: MAX }, () => new Map()), checked: Array.from({ length: MAX }, () => new Set()), due: -1, bad: null };
const meanOf = (p, times) => (p.n * (p.d + 1) / 2 + p.flat) * times, spot = (st, k) => st.y[k] * W + st.x[k];
export const record = {
  clear() { for (const a of [book.begun, book.ended, book.used, book.up, book.own]) a.fill(0); book.used.fill(1); /* no reactions before one's first turn */ book.timed.length = book.held.length = 0; for (const m of book.burns) m.clear(); for (const s of book.checked) s.clear(); book.due = -1; book.bad = null; },
  /** A state laid out by hand (compare.mjs) is taken as it is: the record starts from it. */
  adopt(st) { this.clear(); for (let k = 0; k < st.n; k++) { book.used[k] = st.react[k] ? 0 : 1; book.up[k] = st.raised[k]; for (let c = 0; c < KINDS; c++) book.own[c * MAX + k] = st.cv[c * MAX + k]; } this.loose = true; },
  loose: false,
  /** Its place in the order has come. Then "Start Your Turn": the shield down, the reaction back, and what stunned and slowed take. */
  turn(i) { book.begun[i]++; book.due = -1; for (const s of book.checked) s.clear(); },
  wake(i, actions) { book.used[i] = 0; book.up[i] = 0; const s = book.own[C.STUNNED * MAX + i], stun = Math.min(3, s); let slow = 3 - actions; for (const e of live()) if (e.who === i && e.k === C.SLOWED) slow = Math.max(slow, e.v); book.own[C.STUNNED * MAX + i] = s - stun; book.due = Math.max(0, 3 - Math.max(stun, slow, book.own[C.SLOWED * MAX + i])); },
  end(i, dead) { book.ended[i]++; if (dead) return; const f = C.FRIGHTENED * MAX + i; if (book.own[f] > 0) book.own[f]--; for (const type of book.burns[i].keys()) if (!book.checked[i].has(type)) book.bad ??= "persistent damage had no flat check at the end of the turn"; },
  reacted(i) { if (book.used[i]) book.bad ??= "a second reaction before its owner's next turn"; book.used[i] = 1; },
  raised(i) { book.up[i] = 1; },
  given(who, k, v, src, left, at) { if (left) book.timed.push({ who, k, v, src, at, until: at === AT.MAKER ? book.begun[src] + left : at === AT.OWN_END ? book.ended[who] + left : book.begun[who] + left }); else book.own[k * MAX + who] = Math.max(book.own[k * MAX + who], v); },
  retched(i, by) { const q = C.SICKENED * MAX + i; book.own[q] = Math.max(0, book.own[q] - by); },
  escaped(i) { book.own[C.IMMOBILIZED * MAX + i] = 0; book.timed = book.timed.filter(e => e.who !== i || e.k !== C.IMMOBILIZED); },
  grabbed(st, g, v, level) { this.freed(g, v); book.held.push({ g, v, level, until: book.ended[g] + 2, a: spot(st, g), b: spot(st, v) }); },
  kept(g, v) { for (const h of book.held) if (h.g === g && h.v === v) h.until = book.ended[g] + 2; },
  freed(g, v) { book.held = book.held.filter(h => h.g !== g || h.v !== v); },
  burning(i, type, p, times) { const m = meanOf(p, times), old = book.burns[i].get(type); if (old === undefined || m > old) book.burns[i].set(type, m); },
  flat(i, type, face) { book.checked[i].add(type); if (face >= 15) book.burns[i].delete(type); },
  whole(i) { book.burns[i].delete("bleed"); }
};
const live = () => { if (book.timed.length) book.timed = book.timed.filter(e => (e.at === AT.MAKER ? book.begun[e.src] : e.at === AT.OWN_END ? book.ended[e.who] : book.begun[e.who]) < e.until); return book.timed; };
const want = i8(KINDS * MAX), seen = i8(KINDS * MAX);
/* the engine's state against the record */
function compare(st, i) {
  if (book.bad) return book.bad; const n = st.n;
  for (let k = 0; k < n; k++) { if (st.dead[k]) { for (let c = 0; c < KINDS; c++) book.own[c * MAX + k] = 0; book.burns[k].clear(); continue; } if (st.out[k]) book.up[k] = 0;
    if (st.react[k] === book.used[k]) return book.used[k] ? "a reaction came back before its owner's next turn" : "a reaction is gone that wasn't used";
    if (st.raised[k] !== book.up[k]) return book.up[k] ? "a raised shield came down before its bearer's next turn" : "a shield is up that wasn't raised since its bearer's last turn began";
    const list = st.pers[k], own = book.burns[k]; if (list.length !== own.size) return "persistent damage isn't what its flat checks leave"; for (const p of list) if (own.get(p.type) !== meanOf(p, p.times)) return "persistent damage isn't what its flat checks leave"; }
  want.set(book.own); for (const e of live()) if (!st.dead[e.who] && e.v > want[e.k * MAX + e.who]) want[e.k * MAX + e.who] = e.v;
  /* what the engine counts with (cv), and what stands behind it */
  if (!record.loose) { seen.fill(0); for (let e = 0; e < st.efN; e++) { const q = st.efKind[e] * MAX + st.efWho[e]; if (st.efVal[e] > seen[q]) seen[q] = st.efVal[e]; } }
  for (let c = 0; c < KINDS; c++) for (let k = 0; k < n; k++) { const q = c * MAX + k; if (st.cv[q] !== want[q] || !record.loose && seen[q] !== want[q]) return `${C_NAME[c]} isn't what its own rule leaves`; }
  if (record.loose) return null;
  /* a hold ends when either of the two has left its square, the holder is down or the held one dead, and at the end of the holder's next turn */
  if (book.held.length) book.held = book.held.filter(h => !st.out[h.g] && !st.dead[h.v] && spot(st, h.g) === h.a && spot(st, h.v) === h.b && book.ended[h.g] < h.until);
  let there = 0; for (let g = 0; g < n; g++) if (st.holds[g]) for (let v = 0; v < n; v++) if (st.hold[v * MAX + g]) there++;
  if (there !== book.held.length) return "a hold isn't what its own rule leaves";
  for (const h of book.held) if (st.hold[h.v * MAX + h.g] !== h.level || st.holdLeft[h.v * MAX + h.g] !== h.until - book.ended[h.g]) return "a hold isn't what its own rule leaves";
  for (let v = 0; v < n; v++) { let m = 0; for (const h of book.held) if (h.v === v && h.level > m) m = h.level; if (st.held[v] !== m) return "a hold isn't what its own rule leaves"; }
  return book.due >= 0 && i === st.order[st.cur] && st.budget !== book.due ? "slowed or stunned took the wrong number of actions" : null;
}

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
  /* every condition with a length ends in time; those that end by themselves stay in bounds */
  for (let e = 0; e < st.efN; e++) { if (st.dead[st.efWho[e]]) return "a dead creature has a condition"; if (st.round > st.efEnd[e]) return `${C_NAME[st.efKind[e]]} outlasted its time`; if (st.efVal[e] <= 0) return `${C_NAME[st.efKind[e]]} ${st.efVal[e]}`; }
  if (st.held) for (let g = 0; g < st.n; g++) if (st.holds[g]) for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + g]) { if (st.dead[g] || st.out[g]) return "one who is down holds someone"; if (st.dead[v]) return "a dead creature is held"; if (st.side[v] === st.side[g]) return "a creature holds its friend"; if (!(st.holdLeft[v * MAX + g] > 0)) return "a hold outlasted its time"; }
  let own = 0, up0 = 0, up1 = 0;
  for (let k = 0; k < st.n; k++) {
    if (st.hp[k] < 0 || st.hp[k] > (st.mx?.[k] ?? st.card[k].hp)) return `HP out of bounds (${st.hp[k]} of ${st.mx[k]})`;
    if (st.dead[k]) continue; const n = st.sz[k], x = st.x[k], y = st.y[k];
    if (st.hp[k] === 0 && !st.out[k]) return "a creature at 0 HP is up"; if (st.dying[k] < 0 || st.dying[k] >= 4) return `dying ${st.dying[k]} on a living creature`; if (st.dying[k] && st.hp[k] > 0) return "a dying creature has HP"; if (st.side[k] === 1 && st.out[k]) return "a monster is unconscious, not dead";
    if (!st.out[k]) { if (st.side[k]) up1++; else up0++; }
    if (x < 0 || y < 0 || x + n > W || y + n > H) return "a creature is off the map";
    for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { const q = v * W + u, h = st.occ[q] >= 0 ? st.occ[q] : st.low[q]; if (st.cells[q] > HARD) return "a creature stands in something solid"; if (h === k) own++; else if (h < 0) return "a square is held by no one"; else if (!mayShare(st, k, h)) return "two creatures share a square"; }
  }
  if (up0 !== st.up[0] || up1 !== st.up[1]) return "the count of who is up is wrong";
  let held = 0; for (let q = 0; q < W * H; q++) if (st.occ[q] >= 0 || st.low[q] >= 0) held++;
  return held === own ? compare(st, i) : "a square is held by no one";
}
