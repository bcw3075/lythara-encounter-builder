/* The simulator's own never-events, looked at before and after every action of every fight. They guard the simulator, not the module. Each answers in words,
   or null when all is well; the engine stops the fight and hands back its seed. The attack penalty is worked out a second time in the engine's turn loop.
   ITS OWN RECORD (`book`, below): what comes back, runs out or goes on by itself is worked out here a second time, from what HAPPENED (a reaction was used, a shield raised, a condition given, a flat check rolled, a turn began or
   ended), which the engine only announces; never from the engine's own state. After every action and at every turn's end the two must say the same. */
import { BOUND, H, HARD, W } from "./maps.mjs";
import { AT, C, C_NAME } from "./powers.mjs";
import { gapFt } from "./rules.mjs";
const apart = (st, a, b, reach = 0) => gapFt(st.x[a], st.y[a], st.sz[a], st.x[b], st.y[b], st.sz[b], reach);

const POOLS = 40, MAX = 24;   /* the engine's most stores of spells and most creatures (it can't be asked: it reads this file) */

const KINDS = C_NAME.length, i8 = n => new Int8Array(n), i32 = n => new Int32Array(n);
/* begun, ended: how many of its turns have started and ended (the dead one's go on being counted: a length counted by them does too). used: its reaction is spent. up: its shield is raised. own: conditions that end by their own rule, by
   kind; timed: those with a length: until `by` has begun or ended so many turns. held: { v, g, level, until, and where both stood }. burns: persistent damage by type. due: the actions its turn should have (-1: not known) */
const book = { grip: i8(MAX), back: new Map(), fed: new Map() /* the round in which a power that must come back is ready again */, cast: new Map() /* how often each store of spells was drawn on */, ills: [] /* { who, name, ill, stage, wait, most, good, due } */, immune: new Map() /* until which round, by the engine's name for whom and what */, begun: i32(MAX), ended: i32(MAX), drain: i8(MAX) /* its bonded item is drained */, charge: -1, free: 0 /* the Strikes an activity still holds */, feint: -1, flour: 0, used: i8(MAX), up: i8(MAX), own: i8(KINDS * MAX), timed: [], held: [], burns: Array.from({ length: MAX }, () => new Map()), checked: Array.from({ length: MAX }, () => new Set()), due: -1, bad: null,
  /* the settings: who has left (and with how many HP), who has yielded, who sleeps, who is hidden */
  /* --flying: flew: it used a Fly in the turn that runs; fell: { who, feet, gently, hurt } still to be looked at; high: how high the place lets anybody be, in squares */
  flew: i8(MAX), fell: [], sky: false,
  gone: i8(MAX), goneHp: i32(MAX), gave: i8(MAX), nap: i8(MAX), hid: i8(MAX), ways: new Set() /* the squares one can leave from, as the setting has them */ };
const meanOf = (p, times) => (p.n * (p.d + 1) / 2 + p.flat) * times, spot = (st, k) => (st.z?.[k] ?? 0) * 1000 + st.y[k] * W + st.x[k];
export const record = {
  clear() { book.told = new Set(); book.charge = -1; book.lay = -1; book.free = 0; book.feint = -1; book.flour = 0; for (const a of [book.gone, book.gave, book.nap, book.hid, book.drain, book.grip, book.begun, book.ended, book.used, book.up, book.own]) a.fill(0); book.used.fill(1); /* no reactions before one's first turn */ book.timed.length = book.held.length = book.ills.length = 0; book.immune.clear(); book.cast.clear(); book.back.clear(); book.fed.clear(); for (const m of book.burns) m.clear(); for (const s of book.checked) s.clear(); book.due = -1; book.bad = null; book.ways.clear(); book.flew.fill(0); book.fell.length = 0; },
  ways(at) { for (const q of at) book.ways.add(q); },
  /** A state laid out by hand (compare.mjs) is taken as it is: the record starts from it. */
  adopt(st) { this.clear(); for (let k = 0; k < st.n; k++) { book.used[k] = st.react[k] ? 0 : 1; book.up[k] = st.raised[k]; for (let c = 0; c < KINDS; c++) book.own[c * MAX + k] = st.cv[c * MAX + k]; } this.loose = true; },
  loose: false,
  /** Its place in the order has come. Then "Start Your Turn": the shield down, the reaction back, and what stunned and slowed take. */
  turn(i) { book.charge = -1; book.free = 0; book.feint = -1; book.flour = 0; book.begun[i]++; book.due = -1; for (const s of book.checked) s.clear(); },
  wake(i, actions) { book.lay = book.hid[i] ? i : -1; book.flew[i] = 0; book.used[i] = 0; book.up[i] = 0; const s = book.own[C.STUNNED * MAX + i], stun = Math.min(3, s); let slow = 3 - actions; for (const e of live()) if (e.who === i && e.k === C.SLOWED) slow = Math.max(slow, e.v); else if (e.who === i && e.k === C.PARALYZED) slow = 3; for (const q of book.ills) if (q.who === i) for (const c of q.ill.stages[q.stage - 1].conds) if (!spares(i, c.k)) { if (c.k === C.SLOWED) slow = Math.max(slow, c.v); else if (c.k === C.PARALYZED) slow = 3; } book.own[C.STUNNED * MAX + i] = s - stun; book.due = Math.max(0, 3 - Math.max(stun, slow, book.own[C.SLOWED * MAX + i])); if (book.due && book.fed.has(i) && book.begun[i] - book.fed.get(i) < 10) book.due++; },
  /** "Suck Blood": quickened for a minute, and not again before that is over. */
  feeds(i) { if (book.fed.has(i) && book.begun[i] - book.fed.get(i) < 10) book.bad ??= "a second drink while still quickened"; book.fed.set(i, book.begun[i]); },
  /** "Bellowing Command": told to hurry; the extra action is there once, for a Step or a Stride, and only for one who was told. */
  told(j) { book.told.add(j); }, hurries(i, moves) { if (!book.told.delete(i)) book.bad ??= "an extra action nobody gave it"; else if (!moves) book.bad ??= "an extra action spent on more than a move"; else book.due++; },
  /** Its turn is ending: frightened falls by 1, but no lower than an aura it stands in lets it (least). */
  rest(i, least = 0) { const f = C.FRIGHTENED * MAX + i; if (book.own[f] > least) book.own[f]--; for (const q of book.ills) if (q.who === i) { q.due = 0; if (--q.most <= 0) q.due = 2; else if (--q.wait <= 0) q.due = 1; } },
  end(i, dead) { book.ended[i]++; if (dead) return; for (const q of book.ills) if (q.who === i && q.due === 1) book.bad ??= "an affliction's stage ran out and no save was made"; book.ills = book.ills.filter(q => q.who !== i || q.due !== 2); for (const type of book.burns[i].keys()) if (!book.checked[i].has(type)) book.bad ??= "persistent damage had no flat check at the end of the turn"; },
  /** It leaves the fight: only from a way out, or carried by one who stands on one (it is told of before it is off the map). */
  gone(st, i, by) { const k = by >= 0 ? by : i; let out = false; for (let v = 0; v < st.sz[k]; v++) for (let u = 0; u < st.sz[k]; u++) if (book.ways.has((st.y[k] + v) * W + st.x[k] + u)) out = true; if (!out && by === -2) { for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const x = st.x[i] + u, y = st.y[i] + v; if (x >= 0 && y >= 0 && x < W && y < H && st.cells[y * W + x] === BOUND) out = true; } if (!out) { book.bad ??= "one fell where there is no edge"; out = true; } } if (!out && by < 0 && st.z?.[i] > 0 && st.ceil >= 12 && (!st.x[i] || !st.y[i] || st.x[i] + st.sz[i] === W || st.y[i] + st.sz[i] === H)) out = true; /* by air, over the edge of open ground */ if (!out) book.bad ??= "one left the fight where there is no way out"; book.gone[i] = 1; book.goneHp[i] = st.hp[i]; book.gave[i] = book.nap[i] = 0; },
  /** The setting `help`: it isn't on the map yet. And: one who was away is on the map (again), by a way out, with the HP it left with; no reaction before its own next turn. */
  absent(i, hp) { book.gone[i] = 1; book.goneHp[i] = hp; },
  back(st, i) { if (!book.gone[i]) book.bad ??= "one came back who never left"; if (st.hp[i] !== book.goneHp[i]) book.bad ??= "one who got away was hurt or healed"; book.gone[i] = 0; book.used[i] = 1; book.up[i] = 0; /* what was on it as it left is over (goAway) */ book.timed = book.timed.filter(e => e.who !== i); for (let c = 0; c < KINDS; c++) book.own[c * MAX + i] = 0; book.burns[i].clear(); },
  /** A Fly: its way is measured here a second time. Upward squares count twice, two down go for one, and nobody flies who lies or is held. most: what it may spend, in squares */
  flies(st, i, s0, m, most) { book.flew[i] = 1; if (st.prone[i] || st.held[i]) book.bad ??= "one flew who lies or is held"; let ups = 0, downs = 0, flat = 0, over = 0, odd = null; const rock = !(st.winged && st.card[i].fly); if (rock) { let far = 0, bad = m < 2; for (let q = 0; q < m; q++) { const p = st.path[s0 + q], x = p % W, y = Math.floor(p / W), z = st.pathZ[s0 + q]; let hold = false; for (let v = y - 1; v <= y + st.sz[i]; v++) for (let u = x - 1; u <= x + st.sz[i]; u++) if (u >= 0 && v >= 0 && u < W && v < H && st.cells[v * W + u] > HARD) hold = true; if (!hold) bad = true; if (q) { const o = st.path[s0 + q - 1], dx = Math.abs(o % W - x), dy = Math.abs(Math.floor(o / W) - y), dz = Math.abs(st.pathZ[s0 + q - 1] - z); if (dz && (dx || dy) || dz > 1) bad = true; far += dz || Math.max(dx, dy); if (dx && dy) over++; } } if (bad || !st.steep || !(st.card[i].climbs > 0)) book.bad ??= "one climbed where there is nothing to hold to"; if (far + Math.floor(over / 2) > most) book.bad ??= "a Climb went farther than its Speed"; return; } for (let q = 1; q < m; q++) { const a = st.path[s0 + q - 1], b = st.path[s0 + q], w = st.pathZ[s0 + q] - st.pathZ[s0 + q - 1], dx = Math.abs(a % W - b % W), dy = Math.abs(Math.floor(a / W) - Math.floor(b / W)), step = dx || dy ? 1 : 0; if (dx && dy) over++; flat += step; if (w > 0) ups += 2 * w - step; else downs += Math.max(0, -w - step); } void odd;
    /* every second diagonal counts double: which one of them, the turn so far decides, so one either way is let pass */
    if (flat + ups + downs / 2 + Math.floor(over / 2) > most + 1e-9) book.bad ??= "a Fly went farther than its Speed"; },
  /** A melee Strike: does it reach, height and all? Worked out here from the space between the two */
  reaches3(st, i, t, feet) { if (!st.z || st.z[i] === st.z[t]) return; const far = (a, n, b, m) => Math.max(0, b - a - n + 1, a - b - m + 1), up = far(st.z[i], st.sz[i], st.z[t], st.sz[t]); if (up * 5 > feet || Math.max(far(st.x[i], st.sz[i], st.x[t], st.sz[t]), far(st.y[i], st.sz[i], st.y[t], st.sz[t])) * 5 > feet) book.bad ??= "a melee Strike went beyond its reach in height"; },
  /** Somebody fell so many feet: what it should have taken is half of them, unless it came down gently or fell no more than 5 */
  /** One who fell landed on somebody: that one's share is all, half, a quarter or none of what the faller took */
  landed(took, share) { if (![took, Math.floor(took / 2), Math.floor(took / 4), 0].includes(share)) book.bad ??= "one landed on took the wrong share of a fall"; },
  fell(who, feet, gently, d) { if (d !== (gently || feet <= 5 ? 0 : Math.floor(feet / 2))) book.bad ??= "a fall did the wrong damage"; else book.fell.push({ who, d, gently }); },
  /** i's turn is over: is it still in the air without a Fly? */
  lands(st, i) { if (st.z?.[i] && st.winged && st.card[i].fly && !st.dead[i] && !book.flew[i] && !st.held[i]) book.bad ??= "one is in the air at the end of its turn that used no Fly"; },
  yielded(i) { book.gave[i] = 1; }, resumed(i) { book.gave[i] = 0; }, sleeps(i) { book.nap[i] = 1; }, roused(i) { book.nap[i] = 0; }, hides(i) { book.hid[i] = 1; }, shown(i) { book.hid[i] = 0; },
  reacted(i) { if (book.gave[i]) book.bad ??= "one who has yielded took a reaction"; if (book.nap[i]) book.bad ??= "a sleeper took a reaction"; if (book.used[i]) book.bad ??= "a second reaction before its owner's next turn"; book.used[i] = 1; },
  raised(i, how = 1) { book.up[i] = how; },
  /** The shield of force has stopped a blow and is gone. */
  lowered(i) { book.up[i] = 0; },
  /** A spell was cast out of a store that holds so many a day. */
  spent(i, pool, most) { const k = `${i}|${pool}`, n = (book.cast.get(k) ?? 0) + 1; book.cast.set(k, n); if (n > most) book.bad ??= "a spell or power was used more often than it can be"; },
  /** A power that has to come back is used in a round, and is ready again `wait` rounds later (null: the wait isn't rolled yet). */
  resting(i, name, round, wait) { const key = `${i}|${name}`; if (wait === null) { if ((book.back.get(key) ?? 0) > round) book.bad ??= "a power was used again before it had come back"; } else book.back.set(key, round + wait); },
  /** An activity that holds a Strike has begun (1), or that Strike is made (0). */
  charged(i, on, twin = -1) { if (on) { book.charge = i; book.free = on; book.feint = twin; } else { if (book.charge !== i || book.free < 1) book.bad ??= "a free Strike that no power gave"; if (--book.free < 1) book.charge = -1; } },
  /** "Flourish": one a turn. */
  flourish() { if (book.flour) book.bad ??= "a second flourish in one turn"; book.flour = 1; },
  /** "Drain Bonded Item": once a day. */
  drained(i) { if (book.drain[i]) book.bad ??= "a bonded item was drained twice"; book.drain[i] = 1; },
  /** Sneak Attack was dealt: is there a reason of its own for the target to be off-guard? Worked out again from the table and this record; `why` is only what the engine says it was. */
  sneaks(st, i, t, why) {
    const own = k => st.cv[k * MAX + t] > 0, c = st.card[i], ok = book.nap[t] || book.hid[i] || c.dark && book.lay === i && why === "it came out of the dark" ? true : why === "feinted" ? book.feint === t && book.charge === -1 : st.out[t] || st.prone[t] || own(C.OFFGUARD) || own(C.PARALYZED) || book.held.some(h => h.v === t) || (c.offTo ?? []).some(k => typeof k === "number" ? own(k) : k === "unacted" ? st.round <= 1 && !book.begun[t] : true) || flankedBy(st, i, t);
    if (!ok) book.bad ??= "a Sneak Attack on someone who isn't off-guard";
  },
  /** A bonus for one attack only has been used. */
  used(i, k) { const at = book.timed.findIndex(e => e.who === i && e.k === k && e.next); if (at >= 0) book.timed.splice(at, 1); else book.bad ??= "a bonus was used that nobody gave"; },
  /** "Disarm": 1 a loosened grip, 2 the weapon on the ground, 0 it has it in hand again. */
  grip(i, v) { book.grip[i] = v; },
  /** Exposed to an affliction, or its save at the end of a turn: which stage that leaves is worked out here from the degree alone. */
  exposed(who, ill, deg) { const by = [2, 1, 0, 0][deg], old = book.ills.find(q => q.who === who && q.name === ill.name); if (old && !ill.kinds.includes("poison")) book.bad ??= "a second save against a disease it already has"; if (!by || ill.onset) return; const q = old ?? { who, name: ill.name, ill, stage: 0, wait: 0, most: ill.most || Infinity, good: 0, due: 0 }; if (!old) book.ills.push(q); this.stage(q, q.stage + by); },
  fought(who, ill, deg) { const q = book.ills.find(x => x.who === who && x.name === ill.name); if (!q || q.due !== 1) { book.bad ??= "a save against an affliction that wasn't due"; return; } q.due = 0; let by = [2, 1, -1, -2][deg]; if (ill.virulent) { if (deg === 2) { by = q.good ? -1 : 0; q.good = q.good ? 0 : 1; } else { q.good = 0; by = Math.max(-1, by); } } this.stage(q, q.stage + by); },
  stage(q, n) { if (n < 1) { book.ills = book.ills.filter(x => x !== q); return; } q.stage = Math.min(n, q.ill.stages.length); q.wait = q.ill.stages[q.stage - 1].rounds || Infinity; },
  /** One creature was asked for a save against one power: never while it is immune, and what that save makes it immune to. */
  asked(key, round, deg, power) { if (book.immune.get(key) > round) book.bad ??= "a save against something it is immune to for now"; if (power.immune && power.immuneTo.includes(deg)) book.immune.set(key, round + power.immune); },
  spared(key, until) { book.immune.set(key, until); },
  given(who, k, v, src, left, at, link = 0, next = false, dc = 0) { if (link) book.timed.push({ who, k, v, src, at, until: Infinity, link: link - 1 }); else if (left) book.timed.push({ who, k, v, src, at, next, dc, until: at === AT.MAKER ? book.begun[src] + left : at === AT.OWN_END ? book.ended[who] + left : book.begun[who] + left }); else book.own[k * MAX + who] = Math.max(book.own[k * MAX + who], v); },
  retched(i, by) { const q = C.SICKENED * MAX + i; book.own[q] = Math.max(0, book.own[q] - by); },
  /* "Immobilizing Thrust": over once its maker moves, strikes with the spear again, or falls */
  released(src) { book.timed = book.timed.filter(e => e.src !== src || e.k !== C.IMMOBILIZED); },
  escaped(i) { book.own[C.IMMOBILIZED * MAX + i] = 0; book.timed = book.timed.filter(e => e.who !== i || e.k !== C.IMMOBILIZED && e.k !== C.SPEED || !(e.dc > 0)); },
  grabbed(st, g, v, level, a = -1) { this.freed(g, v); book.held.push({ g, v, level, until: book.ended[g] + 2, a: spot(st, g), b: spot(st, v), tongue: !!st.card[g].strikes[a]?.tongue }); },
  kept(g, v) { for (const h of book.held) if (h.g === g && h.v === v) h.until = book.ended[g] + 2; },
  freed(g, v) { book.held = book.held.filter(h => h.g !== g || h.v !== v); },
  burning(i, type, p, times) { const m = meanOf(p, times), old = book.burns[i].get(type); if (old === undefined || m > old) book.burns[i].set(type, m); },
  flat(i, type, face) { book.checked[i].add(type); if (face >= 15) book.burns[i].delete(type); },
  whole(i) { book.burns[i].delete("bleed"); }
};
let cards = null; const spares = (who, k) => !!cards?.[who]?.immune?.has(C_NAME[k]);
const live = () => { if (book.timed.length) book.timed = book.timed.filter(e => e.link !== undefined ? book.own[e.link * MAX + e.who] > 0 || book.timed.some(o => o !== e && o.who === e.who && o.k === e.link) || book.ills.some(q => q.who === e.who && q.ill.stages[q.stage - 1].conds.some(c => c.k === e.link && c.v > 0)) /* sickened by a disease as well: still sickened, still slowed (seed 535 with --party-plan) */ : (e.at === AT.MAKER ? book.begun[e.src] : e.at === AT.OWN_END ? book.ended[e.who] : book.begun[e.who]) < e.until); return book.timed; };
/* "Flanking", worked out here a second time: some friend who is up and has it in melee reach stands so that a line from the middle of one's space to the middle of the other's goes in and out of the target's space by opposite sides or corners, up and down as well */
export function flankedBy(st, i, t) {
  if (!st.card[t].flankable) return false; const x0 = st.x[t], y0 = st.y[t], x1 = x0 + st.sz[t], y1 = y0 + st.sz[t], z0 = st.z[t], z1 = z0 + st.sz[t], level = j => st.z[i] === z0 && st.z[j] === z0, az = st.z[i] + st.sz[i] / 2, ax = st.x[i] + st.sz[i] / 2, ay = st.y[i] + st.sz[i] / 2, e = 1e-6;
  for (let j = 0; j < st.n; j++) { if (j === i || st.side[j] !== st.side[i] || st.dead[j] || st.out[j] || book.nap[j] || book.gave[j] || !st.card[j].reach) continue; const dx = st.x[j] + st.sz[j] / 2 - ax, dy = st.y[j] + st.sz[j] / 2 - ay, dz = level(j) ? 0 : st.z[j] + st.sz[j] / 2 - az; let a = 0, b = 1, no = false;
    for (const [p, d, lo, hi] of [[ax, dx, x0, x1], [ay, dy, y0, y1], ...(level(j) ? [] : [[az, dz, z0, z1]])]) { if (!d) { if (p < lo - e || p > hi + e) no = true; continue; } const u = (lo - p) / d, v = (hi - p) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
    if (no || a > b + e) continue; const near = (p, q) => Math.abs(p - q) < e, px = ax + a * dx, py = ay + a * dy, qx = ax + b * dx, qy = ay + b * dy, pz = az + a * dz, qz = az + b * dz;
    if (near(px, x0) && near(qx, x1) || near(px, x1) && near(qx, x0) || near(py, y0) && near(qy, y1) || near(py, y1) && near(qy, y0) || !level(j) && (near(pz, z0) && near(qz, z1) || near(pz, z1) && near(qz, z0))) return true; }
  return false;
}
const want = i8(KINDS * MAX), seen = i8(KINDS * MAX);
/* the engine's state against the record */
function compare(st, i) {
  if (book.bad) return book.bad; const n = st.n; cards = st.card; if (book.ills.length) book.ills = book.ills.filter(q => !st.dead[q.who]);
  if (st.ills) { let there = 0; for (let k = 0; k < n; k++) for (const q of st.ills[k]) { there++; if (book.ills.find(x => x.who === k && x.name === q.ill.name)?.stage !== q.stage) return "an affliction isn't at the stage its saves leave"; } if (there !== book.ills.length) return "an affliction isn't at the stage its saves leave"; }
  for (let k = 0; k < n; k++) { if (st.dead[k]) { for (let c = 0; c < KINDS; c++) book.own[c * MAX + k] = 0; book.burns[k].clear(); continue; } if (st.out[k]) book.up[k] = 0;
    if (st.react[k] === book.used[k]) return book.used[k] ? "a reaction came back before its owner's next turn" : "a reaction is gone that wasn't used";
    if (st.grip[k] !== book.grip[k]) return "a grip isn't what Disarm left";
    if (st.raised[k] !== book.up[k]) return book.up[k] ? "a raised shield came down before its bearer's next turn" : "a shield is up that wasn't raised since its bearer's last turn began";
    const list = st.pers[k], own = book.burns[k]; if (list.length !== own.size) return "persistent damage isn't what its flat checks leave"; for (const p of list) if (own.get(p.type) !== meanOf(p, p.times)) return "persistent damage isn't what its flat checks leave"; }
  /* spells and powers left: what the day began with, less what was cast. (A state laid out by hand has no such count) */
  if (!record.loose && st.uses) for (let k = 0; k < n; k++) { const all = st.card[k].pools; if (all?.length) for (let q = 0; q < all.length; q++) if (st.uses[k * POOLS + q] !== Math.min(all[q], 100) - (book.cast.get(`${k}|${q}`) ?? 0)) return `${st.card[k].stores?.[q]?.kind === "font" ? "a font's heals aren't" : st.card[k].stores?.[q]?.kind === "focus" ? "the focus points aren't" : "the spell slots aren't"} what the casting left`; if (st.drained && st.drained[k] !== book.drain[k]) return "a bonded item isn't what the casting left"; }
  want.set(book.own); for (const e of live()) if (!st.dead[e.who] && e.v > want[e.k * MAX + e.who]) want[e.k * MAX + e.who] = e.v;
  for (const q of book.ills) for (const c of q.ill.stages[q.stage - 1].conds) if ((![C.FRIGHTENED, C.SICKENED, C.DRAINED, C.STUNNED].includes(c.k) || q.ill.fixed && c.k === C.SICKENED) && c.v > want[c.k * MAX + q.who] && !spares(q.who, c.k)) want[c.k * MAX + q.who] = c.v;
  /* what the engine counts with (cv), and what stands behind it */
  if (!record.loose) { seen.fill(0); for (let e = 0; e < st.efN; e++) { const q = st.efKind[e] * MAX + st.efWho[e]; if (st.efVal[e] > seen[q]) seen[q] = st.efVal[e]; } }
  for (let c = 0; c < KINDS; c++) for (let k = 0; k < n; k++) { const q = c * MAX + k; if (st.cv[q] !== want[q] || !record.loose && seen[q] !== want[q]) return `${C_NAME[c]} isn't what its own rule leaves`; }
  if (record.loose) return null;
  /* a hold ends when either of the two has left its square, the holder is down or the held one dead, and at the end of the holder's next turn */
  if (book.held.length) book.held = book.held.filter(h => !st.out[h.g] && !st.dead[h.v] && (h.tongue ? apart(st, h.g, h.v, 10) <= 10 : spot(st, h.g) === h.a && spot(st, h.v) === h.b && book.ended[h.g] < h.until));
  let there = 0; for (let g = 0; g < n; g++) if (st.holds[g]) for (let v = 0; v < n; v++) if (st.hold[v * MAX + g]) there++;
  if (there !== book.held.length) return "a hold isn't what its own rule leaves";
  for (const h of book.held) if (st.hold[h.v * MAX + h.g] !== h.level || !h.tongue && st.holdLeft[h.v * MAX + h.g] !== h.until - book.ended[h.g]) return "a hold isn't what its own rule leaves";
  for (let v = 0; v < n; v++) { let m = 0; for (const h of book.held) if (h.v === v && h.level > m) m = h.level; if (st.held[v] !== m) return "a hold isn't what its own rule leaves"; }
  return book.due >= 0 && i === st.order[st.cur] && st.budget !== book.due ? "slowed or stunned took the wrong number of actions" : null;
}

/** Before an action: may this one act at all? */
export function refereeAct(st, i) {
  if (book.gone[i]) return "one who got away acted"; if (book.gave[i]) return "one who has yielded acted"; if (book.nap[i]) return "a sleeper acted";
  if (st.dead[i]) return "a dead creature acted"; if (st.out[i] || st.hp[i] <= 0) return "an unconscious creature acted"; return null;
}
/* the actions aimed at someone, whom they are aimed at being st.pb (Demoralize and naming a prey: st.pa) */
const AT_B = new Set([0, 4, 8, 9, 10, 12, 13, 14, 20, 26]), AT_A = new Set([16, 22]);   /* the engine's DO: Strike, Knockdown, Grab, hold, Push, Trip, Grapple, Shove, Disarm, Twin Feint; Demoralize, prey */
/** Before an action, once someone has yielded: is it aimed at one who has? Only one whose card says it gives no quarter (card.noQuarter) may. inArea: the foes an area would catch: a fault when all of them have yielded. */
export function refereeAim(st, i, k, inArea) { if (st.card[i].noQuarter) return null; const t = AT_B.has(st.pk[k]) ? st.pb[k] : AT_A.has(st.pk[k]) ? st.pa[k] : -1; return t >= 0 && book.gave[t] && st.side[t] !== st.side[i] || inArea?.length && inArea.every(v => book.gave[v]) ? "a mind attacked one who has yielded" : null; }
/* "Prone and Incapacitated Creatures": two may be in one square only when one of them lies where it fell (unconscious, or awake again and not yet up or away) and is the
   other's size or smaller */
const lies = (st, k) => st.out[k] === 1 || (st.woke[k] === 1 && st.prone[k] === 1), mayShare = (st, a, b) => lies(st, a) && st.rk[a] <= st.rk[b] || lies(st, b) && st.rk[b] <= st.rk[a];
/* a Large swarm in a narrow place (the owner's ruling, 2026-12-30: it pours through a one-square passage; only with SIM_LAYERS): some of its block may be wall, if what is left is one piece: a square, or squares side by side. Counted here on its own, not with the engine's own check */
const poured = (st, k, n, x, y) => { if (!process.env.SIM_LAYERS || n !== 2 || !(st.card[k].traits ?? []).includes("swarm") || st.z[k]) return false; const open = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]].filter(([u, v]) => st.cells[v * W + u] <= HARD); return open.length === 1 || open.length === 3 || open.length === 2 && (open[0][0] === open[1][0] || open[0][1] === open[1][1]); };
/** After an action: is the whole state still possible? */
export function refereeState(st, i) {
  if (st.left < 0 || st.left > st.budget) return `more actions than it has (${st.budget - st.left} of ${st.budget})`;
  if (book.fell.length) for (const f of book.fell.splice(0)) if (!st.dead[f.who]) { if (st.z[f.who]) return "one fell and is still in the air"; if (f.d && !st.prone[f.who] && !st.card[f.who].immune?.has("prone") && !st.card[f.who].iwr?.imm.length && !st.card[f.who].iwr?.res.length && !st.card[f.who].crust && !f.gently) return "one fell hard and stands"; }
  if (st.pathN > st.path.length) return "a path ran over its room";
  /* every condition with a length ends in time; those that end by themselves stay in bounds */
  for (let e = 0; e < st.efN; e++) { if (st.dead[st.efWho[e]]) return "a dead creature has a condition"; if (st.round > st.efEnd[e]) return `${C_NAME[st.efKind[e]]} outlasted its time`; if (st.efVal[e] <= 0) return `${C_NAME[st.efKind[e]]} ${st.efVal[e]}`; }
  if (st.held) for (let g = 0; g < st.n; g++) if (st.holds[g]) for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + g]) { if (st.dead[g] || st.out[g]) return "one who is down holds someone"; if (st.dead[v]) return "a dead creature is held"; if (st.side[v] === st.side[g]) return "a creature holds its friend"; if (!(st.holdLeft[v * MAX + g] > 0)) return "a hold outlasted its time"; }
  if (st.away) { let q0 = 0, q1 = 0; for (let k = 0; k < st.n; k++) { if (book.gone[k] && (!st.dead[k] || !st.away[k])) return "one who got away is back in the fight"; if (book.gone[k] && st.hp[k] !== book.goneHp[k]) return "one who got away was hurt or healed"; if (st.away[k] && !book.gone[k]) return "one is away who never left"; if (st.gave[k] !== book.gave[k]) return "who has yielded isn't what was said"; if (st.nap[k] !== book.nap[k]) return "who sleeps isn't what was said";
    if (st.hid[k] !== book.hid[k]) return "who is hidden isn't what was said"; if (st.gave[k]) st.side[k] ? q1++ : q0++; const v = st.bears[k]; if (v >= 0 && (!st.out[v] || st.dead[v] || st.out[k] || st.borne[v] !== k || st.x[v] !== st.x[k] || st.y[v] !== st.y[k])) return "one carries someone who isn't unconscious and with it"; } if (q0 !== st.quit[0] || q1 !== st.quit[1]) return "the count of who has yielded is wrong"; }
  let own = 0, up0 = 0, up1 = 0;
  for (let k = 0; k < st.n; k++) {
    if (st.hp[k] < 0 || st.hp[k] > (st.mx?.[k] ?? st.card[k].hp)) return `HP out of bounds (${st.hp[k]} of ${st.mx[k]})`;
    if (st.dead[k]) continue; const n = st.sz[k], x = st.x[k], y = st.y[k];
    if (st.hp[k] === 0 && !st.out[k]) return "a creature at 0 HP is up"; if (st.dying[k] < 0 || st.dying[k] >= 4) return `dying ${st.dying[k]} on a living creature`; if (st.dying[k] && st.hp[k] > 0) return "a dying creature has HP"; if (st.side[k] === 1 && st.out[k] && !st.card[k].regrows) return "a monster is unconscious, not dead";
    if (!st.out[k]) { if (st.side[k]) up1++; else up0++; }
    if (x < 0 || y < 0 || x + n > W || y + n > H) return "a creature is off the map";
    if (st.z?.[k]) { if (!(st.winged && st.card[k].fly) && !(st.steep && st.card[k].climbs)) return "one is in the air that can't fly"; if (st.z[k] < 0 || st.z[k] + n > Math.max(st.ceil, n)) return "one flies through the ceiling"; if (st.prone[k] || st.out[k]) return "one lies in the air"; for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) if (st.cells[v * W + u] > HARD) return "a creature hangs in something solid"; for (let j = 0; j < st.n; j++) if (j !== k && !st.dead[j] && !st.out[j] && st.x[j] < x + n && x < st.x[j] + st.sz[j] && st.y[j] < y + n && y < st.y[j] + st.sz[j] && st.z[j] < st.z[k] + n && st.z[k] < st.z[j] + st.sz[j]) return "two creatures share a place in the air"; continue; }
    for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { const q = v * W + u, h = st.sl?.[k] ? st.slip[q] : st.occ[q] >= 0 ? st.occ[q] : st.low[q]; if (st.cells[q] > HARD && !poured(st, k, n, x, y)) return "a creature stands in something solid"; if (h === k) { if (!st.sl?.[k]) own++; } else if (st.sl?.[k]) return h < 0 ? "a square is held by no one" : "two creatures share a square"; else if (h < 0) return "a square is held by no one"; else if (!mayShare(st, k, h)) return "two creatures share a square"; }
  }
  if (up0 !== st.up[0] || up1 !== st.up[1]) return "the count of who is up is wrong";
  let held = 0; for (let q = 0; q < W * H; q++) if (st.occ[q] >= 0 || st.low[q] >= 0) held++;
  return held === own ? compare(st, i) : "a square is held by no one";
}
