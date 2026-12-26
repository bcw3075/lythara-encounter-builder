/* THE PARTY PLAN (--party-plan): what the four heroes have between them made of the fight, and what they mean to do about it. party.mjs asks it at every hero's turn; without the switch nothing here is used.
   ONE PICTURE. The heroes share what each has seen: they talk at the table. The engine tells `talk` what happens (playFight's `party`), and it keeps only what a player could have noted down: how much has been dealt to each foe, how much each foe has done and in how many
   turns, who cast and who shot, which totals hit and which missed, who ran. Never a foe's HP number, AC, saves or level: those are guessed by the party's own level (hpBase, hpLevel, turnBlows in hero.table.mjs) until what was seen says better.
   REMADE at the start of each round, and when a hero falls or the focus is out of it: somebody says so and all look again. It holds
     focus     the foe they mean to bring down: the one with the most harm still to do for each point of damage it will take (what it does in a turn, over what is left of it and the way to it); a caster seen casting counts for more. The old one is kept unless another is
               clearly better (staysOn).
     guards    who needs protecting: the healer and the caster, whoever is under a third of his HP.
     posture   "hold"       they let the foes come, for up to holdRounds rounds: nobody has met yet, the foes are awake, none has shot or cast, and (from the second round on) they do come. Who arrives has spent actions on it: better they than we.
               "fall back"  it looks lost and there is a way out (`signs`).
               "press"      everything else.
   WHEN IT LOOKS LOST (`signs`): several things weighed and added up, no single cut-off; at giveUp or more they go, unless it is nearly won all the same (the race under a half).
     + 1    for each hero down or dead;                     + half     more when the healer is one of them
     + half for each hero up but under a third of his HP
     + how the race stands: the rounds they still need to bring the foes down, over the rounds the foes need to bring them down (the Heals the healer has left count as HP), less 1: from - 1.5 (nearly won) to + 2 (nothing they do works). Both are reckoned from what each side has been seen to do.
   So: two of four down is 2, and they go when the race is even or worse and stay when the last foe is reeling. Healer down and another near it is 2 as well. Nobody down but nothing works: 2 for the race, and it takes a badly hurt hero more.
   Once they fall back they keep to it, unless the race turns clearly their way (under .3). */
import { C, MAX, POOLS, atk, dist, flood, foeGap, gap, has, idle, st, standable, up } from "./engine.mjs";
import { gapFt } from "./rules.mjs";
import { CELLS, W } from "./maps.mjs";

let tables = null; const f64 = () => new Float64Array(MAX), i32 = () => new Int32Array(MAX);
/** The heroes' numbers for the fights that follow (heroTable of hero.table.mjs), or null: no party plan. */
export function useParty(t = null) { tables = t; P.round = -1; }
/** Hero i's numbers, or null when there is no party plan. */
export const weights = i => tables ? tables[st.card[i].skill] ?? tables.ordinary : null;

/* ---- what they have seen ---- */
const dealt = f64(), did = f64(), turns = i32(), shoots = i32(), casts = i32(), acLow = i32(), acHigh = i32(), harm = f64() /* the worst single blow it took since its last turn */, by = i32() /* and whose */, aimed = i32() /* whom each foe went for last */, wounded = i32() /* a hero ever hurt in this fight */, low = i32() /* the round in which the healer first saw him under half */, runs = i32(), shotAt = new Int8Array(MAX * MAX), gap0 = i32(), acted = i32(), crit = i32();
const ALL = [dealt, did, turns, shoots, casts, acLow, acHigh, harm, by, aimed, wounded, low, runs, shotAt, gap0, acted, crit];
let done = 0, last = -1;   /* done: all the party has dealt */
/** How often each posture was taken and each mistake made, for the record: sum.mjs reads it. */
export const tally = {}; let tellIt = null; export const note = k => { tally[k] = (tally[k] ?? 0) + 1; tellIt?.(`  [mistake: ${st.label[st.order[st.cur]]}: ${k}]`); };
/** For replay.mjs: the plan and the mistakes in words. */
export const listen = f => { tellIt = f; };
export const talk = {
  begin() { for (const a of ALL) a.fill(0); by.fill(-1); aimed.fill(-1); done = 0; last = -1; Object.assign(P, { round: -1, focus: -1, posture: "", since: 0, race: 1, fell: 0, met: 0 }); },
  /* i's place in the order has come, or has gone by */
  turn(i) { this.end(); last = i; acted[i] = 0; crit[i] = 0; if (st.side[i] === 1 && up(i)) { gap0[i] = foeGap(i, st.x[i], st.y[i]); } },
  end() { const i = last; last = -1; if (i < 0) return; if (st.side[i] === 0) { harm[i] = 0; by[i] = -1; return; } if (!up(i) || idle(i)) return; const g = foeGap(i, st.x[i], st.y[i]); if (acted[i] || g <= 10) turns[i]++; runs[i] = !acted[i] && g >= gap0[i] + 10 ? 1 : 0; if (!runs[i]) for (let h = 0; h < MAX; h++) shotAt[i * MAX + h] = 0; },
  hurt(t, who, n) { if (st.side[t] === 1) { dealt[t] += n; done += n; return; } wounded[t] = 1; if (who >= 0) { did[who] += n; acted[who] = 1; if (n > harm[t]) { harm[t] = n; by[t] = who; } } },
  healed(t, n) { if (st.side[t] === 1) dealt[t] = Math.max(0, dealt[t] - n); },
  /* an attack roll: the heroes hear their own totals; what cover, a shield and conditions did to the AC they know, so they reckon back to the plain one */
  attack(i, t, deg, total, face) { if (st.side[i] === 1) { aimed[i] = t; acted[i] = 1; return; } if (deg === 3) crit[i] = 1; if (face === 1 || face === 20) return; const plain = total - (atk.ac - st.card[t].ac); if (deg === 3) seenHigh(t, plain - 10); else if (deg === 2) { seenHigh(t, plain); seenLow(t, plain - 9); } else if (deg === 1) { seenLow(t, plain + 1); seenHigh(t, plain + 9); } else seenLow(t, plain + 10); },
  cast(i) { acted[i] = 1; if (st.side[i] === 1) casts[i]++; }, shot(i) { if (st.side[i] === 1) shoots[i]++; }, does(i) { acted[i] = 1; }, parting(i, t) { shotAt[t * MAX + i] = 1; }
};
const seenHigh = (t, v) => { if (!acHigh[t] || v < acHigh[t]) acHigh[t] = v; }, seenLow = (t, v) => { if (v > acLow[t]) acLow[t] = v; };
/** The AC they take it to have: the guess, moved as far as the hits and misses seen so far say. */
export const acOf = (t, guess, reads) => !reads ? guess : acHigh[t] && guess > acHigh[t] ? acHigh[t] : Math.max(guess, acLow[t]);
export const grudge = i => harm[i] * 4 >= st.mx[i] ? by[i] : -1, everHurt = i => wounded[i] === 1, landed = i => crit[i] === 1, casters = t => casts[t] > 0;
/** The healer looks round: since which of her turns has this one been under half? */
export const lowSince = t => { if (up(t) && 2 * st.hp[t] >= st.mx[t]) low[t] = 0; else if (!low[t]) low[t] = st.round; return low[t]; };
/** May hero i still take a shot at one who is running: one each, from where he stands. */
export const running = t => (runs[t] === 1 && st.exits || has(t, C.FLEEING) > 0 && runs[t] === 1), shotLeft = (i, t) => !shotAt[t * MAX + i];
/** Whom the heroes may still aim at: up, and not yielded. */
export const fair = t => st.side[t] === 1 && up(t) && !st.gave[t];

/* ---- what they make of it ---- */
const usual = l => 5 + 1.5 * l;
let level = 1, N = null;   /* the party's level, and the numbers of whoever speaks (what is guessed is the same in both) */
/** What is left of a foe, in HP, by how much was dealt to it and how hurt it looks: with d dealt and under half its HP left but not nearly down, it had between 4/3 d and 2 d. */
export function leftOf(t) {
  const p = st.hp[t] / st.mx[t], d = dealt[t], guess = (N.hpBase + N.hpLevel * level) * (st.sz[t] > 2 ? 1.5 : 1); if (d <= 0) return p >= 1 ? guess : guess * (p >= .5 ? .75 : p >= .25 ? .375 : .125);
  const [a, b] = p >= .5 ? [2 * d, 1e9] : p >= .25 ? [d * 4 / 3, 2 * d] : [d, d * 4 / 3]; return Math.max(2 + level, Math.min(b, Math.max(a, guess)) - d);
}
/** What it does in a turn: the guess counted as one turn's worth, and what it has done in the turns it was at them. */
export const turnOf = t => st.nap[t] ? 0 : (N.turnBlows * usual(level) + did[t]) / (1 + Math.max(turns[t], did[t] > 0 ? 1 : 0));
/** Does it hurt from afar? */
export const far = t => shoots[t] > 0 || casts[t] > 0;
export const P = { round: -1, focus: -1, posture: "", since: 0, race: 1, fell: 0, met: 0 };
/* what the healer can still put back in the time it would take: two Heals of the font at most, of about two blows each */
function reserve(j) { const c = st.card[j]; let n = 0; if (c.role === "healer") c.stores?.forEach((s, k) => { if (s.kind === "font") n += st.uses[j * POOLS + k]; }); return Math.min(2, n) * 2 * usual(level); }
/** What speaks for its being lost, added up (the list at the head of this file). */
export function signs() {
  let v = 0, hp = 0, n = 0, left = 0, harmed = 0; for (let j = 0; j < st.n; j++) { if (st.side[j] === 0) { if (st.away[j]) continue; if (!up(j)) { v += st.card[j].role === "healer" ? 1.5 : 1; continue; } n++; hp += st.hp[j] + reserve(j); if (3 * st.hp[j] < st.mx[j]) v += .5; } else if (fair(j) && !running(j)) { left += leftOf(j); harmed += turnOf(j) * .8; } }
  const rounds = Math.max(0, st.round - 1), rate = (n * usual(level) * .8 + done) / (1 + rounds); P.race = harmed > 0 && hp > 0 ? left / rate / (hp / harmed) : 0; return v + Math.max(-1.5, Math.min(2, P.race - 1));
}
function make() {
  let who = -1, fell = 0; for (let j = 0; j < st.n; j++) if (st.side[j] === 0) { level = st.card[j].level; if (!up(j) && !st.away[j]) fell++; else if (who < 0) who = j; } if (who < 0) return; N = weights(who);
  const old = P.focus, was = P.posture; let b = -1, w = 0, met = 1e9, awake = false, shot = false;
  for (let t = 0; t < st.n; t++) { if (st.side[t] === 1 && up(t)) for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j)) met = Math.min(met, gap(j, t)); if (!fair(t) || running(t)) continue; let walk = 0, n = 0; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j)) { const g = gap(j, t); if (st.card[j].role === "front-liner" || st.card[j].role === "skirmisher") { walk += Math.min(3, Math.max(0, Math.ceil((g - 5) / Math.max(5, st.card[j].speed)))); n++; } }
    if (!st.nap[t]) awake = true; if (far(t)) shot = true; const v = Math.max(1, turnOf(t)) * (casts[t] ? 1.4 : 1) * (t === old ? 1 + N.staysOn : 1) / (leftOf(t) + (n ? walk / n : 0) * usual(level)); if (v > w + 1e-12) { w = v; b = t; } }
  const s = signs(); P.focus = b; const came = P.met; P.met = met; P.round = st.round; P.fell = fell; P.signs = s;
  P.posture = st.exits && (was === "fall back" ? P.race > .3 : (st.round > 1 || fell > 0) && s >= N.giveUp && P.race > .5) ? "fall back" : N.holdRounds >= st.round && awake && !shot && met > 10 && (st.round < 2 || met < came) ? "hold" : "press"; if (P.posture !== was) tally[P.posture] = (tally[P.posture] ?? 0) + 1; if (tellIt && (b !== old || P.posture !== was)) tellIt(`  [party plan: ${P.posture}${b < 0 ? "" : `, on ${st.label[b]}`}; signs that it is lost ${s.toFixed(1)}, the race ${P.race.toFixed(2)}]`); if (P.posture === "fall back" && was !== "fall back") P.since = st.round;
}
/** The plan as it stands now, remade when it is time: a new round, a hero more on the floor, the focus out of it. */
export function planNow() { let fell = 0; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && !up(j) && !st.away[j]) fell++; if (P.round !== st.round || fell > P.fell || P.focus >= 0 && (!fair(P.focus) || running(P.focus))) make(); P.fell = fell; return P; }
/** For the tests: they have made up their minds to go. */
export function fallBack() { make(); P.posture = "fall back"; }
export const keep = () => ({ p: { ...P }, low: low.slice(), tally: { ...tally } }), back = k => { Object.assign(P, k.p); low.set(k.low); for (const q in tally) delete tally[q]; Object.assign(tally, k.tally); };

/* ---- how near a hero is to being dropped ---- */
const beside = new Float64Array(MAX), within = new Float64Array(MAX), does = f64(); let me = -1;
/** Once a turn, before places are weighed: for each foe, how many other heroes it has beside it and within a Stride. */
export function look(i) { N = weights(i); level = st.card[i].level; me = i; for (let t = 0; t < st.n; t++) { beside[t] = within[t] = 0; if (!fair(t) || st.nap[t]) { does[t] = 0; continue; } does[t] = running(t) ? 0 : turnOf(t); for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && up(j)) { const g = gap(j, t); if (g <= 5) beside[t]++; else if (g <= 30) within[t]++; } } }
/** The damage hero j (or i, were he at (x, y)) is likely to take before his next turn, when these foes act: `when(t)` says whether t does. By the foe: beside him all of its turn, a Stride off three quarters, two Strides off a third; one that shoots or casts all of it from wherever. Shared out over those it could as well go for; the one it went for last draws it twice as much. */
export function coming(j, x, y, when = null) {
  let d = 0; for (let t = 0; t < st.n; t++) { if (!does[t] || when && !when(t)) continue; const g = gapFt(x, y, 1, st.x[t], st.y[t], st.sz[t]); let part, others; const here = beside[t] - (j !== me && gap(j, t) <= 5 && up(j) ? 1 : 0) + (j !== me && up(me) && gap(me, t) <= 5 ? 1 : 0), near = within[t];
    if (g <= 5 || g <= 10 && st.sz[t] > 1) { part = 1; others = here; } else if (far(t) && g <= 120) { part = 1; others = here + near; } else if (g <= 35) { part = here ? .3 : .75; others = here ? 0 : near; } else if (g <= 65) { part = here || near ? .1 : .33; others = 0; } else continue;
    const drawn = aimed[t] === j ? 2 : 1; d += does[t] * part * drawn / (drawn + others); }
  return d;
}
/** The chance to be dropped with so many HP before that much damage: even when they are the same, one in nine with twice as many. */
export const falls = (hp, d) => d <= 0 ? 0 : hp <= 0 ? 1 : 1 / (1 + (hp / d) ** 3);

/* ---- the way out ---- */
/** The nearest way out that i can walk to: the flooded state it ends in, or -1, right after a flood of the whole map from (x, y). Past foes costs more. shun: squares not to walk on from (in reach of a Reactive Strike they have seen). */
export function wayOut(i, x, y, par, shun = null) {
  if (!st.exits) return -1; st.shun = shun; flood(i, x, y, par, 400); st.shun = null; let b = -1, w = 1e9; for (let q = 0; q < CELLS; q++) { if (!st.exitAt[q]) continue; const s = dist[q * 2] <= dist[q * 2 + 1] ? q * 2 : q * 2 + 1; if (dist[s] === 32767) continue; const u = q % W, v = (q - u) / W; if (!standable(i, u, v)) continue; let c = dist[s]; for (let t = 0; t < st.n; t++) if (fair(t) && gapFt(u, v, 1, st.x[t], st.y[t], st.sz[t]) <= 10) c += 6; if (c < w) { w = c; b = s; } }
  return b;
}
