/* THE PARTY PLAN (--party-plan): what the four heroes have between them made of the fight, and what they mean to do about it. party.mjs asks it at every hero's turn; without the switch nothing here is used.
   ONE PICTURE. The heroes share what each has seen: they talk at the table. The engine tells `talk` what happens (playFight's `party`), and it keeps only what a player could have noted down: how much has been dealt to each foe, how much each foe has done and in how many
   turns, who cast and who shot, which totals hit and which missed, who ran. Never a foe's HP number, AC, saves or level: those are guessed by the party's own level (hpBase, hpLevel, turnBlows in hero.table.mjs) until what was seen says better.
   REMADE at the start of each round, and when a hero falls or the focus is out of it: somebody says so and all look again. It holds
     focus     the foe they mean to bring down: the one with the most harm still to do for each point of damage it will take (what it does in a turn, over what is left of it and the way to it); a caster seen casting counts for more. The old one is kept unless another is
               clearly better (staysOn).
     guards    who needs protecting: the healer and the caster, whoever is under a third of his HP.
     posture   "hold"       they let the foes come, for up to holdRounds rounds: nobody has met yet, the foes are awake, none has shot or cast, and (from the second round on) they do come. Who arrives has spent actions on it: better they than we.
               "fall back"  it looks lost, there is a way out and going saves more of them (`reckon`).
               "press"      everything else.
   WHEN THEY FALL BACK (`reckon`): two questions, and both must say so.
     does it look lost?   The chance to win, from the share of the party's HP still on its feet and how the race stands: the rounds they still need to bring the foes down over the rounds the foes need to bring them down (the Heals the healer has left count as HP),
                          both from what each side has been seen to do. Under giveUp it looks lost.
     would going help?    How many are likely to get out: for each who is up the chance to reach the nearest way out alive, for each who is down the chance that a friend carries him or the healer gets him up first. Against: the chance to win, for everyone still alive.
                          The more of those alive they would have to leave lying, the worse it must look (loyal).
   So nobody walks off from a fight that hangs in the balance, nor from friends lying among the foes while staying gives them more. Once they fall back they keep to it when somebody has left; before that they turn and fight again if the chance to win is over turnsBack.
   A LULL: when no hero has struck at a foe for `patience` rounds, both sides are waiting for each other out of sight, or a lone shot is wearing them down: then they go in (P.quiet; party.mjs does it). */
import { C, MAX, POOLS, atk, dist, flood, foeGap, gap, has, idle, pace, st, standable, stuck, up } from "./engine.mjs";
import { gapFt } from "./rules.mjs";
import { CELLS, W } from "./maps.mjs";

let tables = null, may = true; const f64 = () => new Float64Array(MAX), i32 = () => new Int32Array(MAX);
/** The heroes' numbers for the fights that follow (heroTable of hero.table.mjs), or null: no party plan. */
export function useParty(t = null) { tables = t; P.round = -1; }
/** For the same-seed comparison (duel.mjs --fall-back): may they fall back at all? */
export const mayFallBack = v => { may = v; };
/** Hero i's numbers, or null when there is no party plan. */
export const weights = i => tables ? tables[st.card[i].skill] ?? tables.ordinary : null;

/* ---- what they have seen ---- */
const dealt = f64(), did = f64(), turns = i32(), shoots = i32(), casts = i32(), acLow = i32(), acHigh = i32(), harm = f64() /* the worst single blow it took since its last turn */, by = i32() /* and whose */, aimed = i32() /* whom each foe went for last */, wounded = i32() /* a hero ever hurt in this fight */, low = i32() /* the round in which the healer first saw him under half */, runs = i32(), shotAt = new Int8Array(MAX * MAX), gap0 = i32(), acted = i32(), crit = i32(), goes = i32() /* who called out that it runs for help */; let heeds = 0;
const ALL = [dealt, did, turns, shoots, casts, acLow, acHigh, harm, by, aimed, wounded, low, runs, shotAt, gap0, acted, crit, goes];
let done = 0, last = -1, struck = 0;   /* done: all the party has dealt */
/** How often each posture was taken and each mistake made, for the record: sum.mjs reads it. */
export const tally = {}; let tellIt = null; export const note = k => { tally[k] = (tally[k] ?? 0) + 1; tellIt?.(`  [mistake: ${st.label[st.order[st.cur]]}: ${k}]`); };
/** For replay.mjs: the plan and the mistakes in words. */
export const listen = f => { tellIt = f; };
export const talk = {
  begin() { for (const a of ALL) a.fill(0); let h = 0; while (h < st.n - 1 && st.side[h]) h++; heeds = tables ? weights(h).stopsHelp : 0; by.fill(-1); aimed.fill(-1); done = 0; struck = 0; last = -1; Object.assign(P, { round: -1, focus: -1, posture: "", since: 0, race: 1, fell: 0, met: 0, went: 0, win: 1, quiet: 0 }); },
  /* i's place in the order has come, or has gone by */
  turn(i) { this.end(); last = i; acted[i] = 0; crit[i] = 0; if (st.side[i] === 1 && up(i)) { gap0[i] = foeGap(i, st.x[i], st.y[i]); } },
  end() { const i = last; last = -1; if (i < 0) return; if (st.side[i] === 0) { harm[i] = 0; by[i] = -1; return; } if (!up(i) || idle(i)) return; const g = foeGap(i, st.x[i], st.y[i]); if (acted[i] || g <= 10) turns[i]++; runs[i] = !acted[i] && g >= gap0[i] + 10 ? 1 : 0; if (!runs[i]) for (let h = 0; h < MAX; h++) shotAt[i * MAX + h] = 0; },
  hurt(t, who, n) { if (st.side[t] === 1) { dealt[t] += n; done += n; if (who >= 0 && st.side[who] === 0) struck = st.round; return; } wounded[t] = 1; if (who >= 0) { did[who] += n; acted[who] = 1; if (n > harm[t]) { harm[t] = n; by[t] = who; } } },
  healed(t, n) { if (st.side[t] === 1) dealt[t] = Math.max(0, dealt[t] - n); },
  /* an attack roll: the heroes hear their own totals; what cover, a shield and conditions did to the AC they know, so they reckon back to the plain one */
  attack(i, t, deg, total, face) { if (st.side[i] === 1) { aimed[i] = t; acted[i] = 1; return; } struck = st.round; if (deg === 3) crit[i] = 1; if (face === 1 || face === 20) return; const plain = total - (atk.ac - st.card[t].ac); if (deg === 3) seenHigh(t, plain - 10); else if (deg === 2) { seenHigh(t, plain); seenLow(t, plain - 9); } else if (deg === 1) { seenLow(t, plain + 1); seenHigh(t, plain + 9); } else seenLow(t, plain + 10); },
  cast(i) { acted[i] = 1; if (st.side[i] === 1) casts[i]++; }, shot(i) { if (st.side[i] === 1) shoots[i]++; }, does(i) { acted[i] = 1; }, /* it calls to the others as it turns and runs: everybody hears that, whatever the tongue */ goes(i) { goes[i] = 1; }, parting(i, t) { shotAt[t * MAX + i] = 1; }
};
const seenHigh = (t, v) => { if (!acHigh[t] || v < acHigh[t]) acHigh[t] = v; }, seenLow = (t, v) => { if (v > acLow[t]) acLow[t] = v; };
/** The AC they take it to have: the guess, moved as far as the hits and misses seen so far say. */
export const acOf = (t, guess, reads) => !reads ? guess : acHigh[t] && guess > acHigh[t] ? acHigh[t] : Math.max(guess, acLow[t]);
export const grudge = i => harm[i] * 4 >= st.mx[i] ? by[i] : -1, everHurt = i => wounded[i] === 1, landed = i => crit[i] === 1, casters = t => casts[t] > 0;
/** The healer looks round: since which of her turns has this one been under half? */
export const lowSince = t => { if (up(t) && 2 * st.hp[t] >= st.mx[t]) low[t] = 0; else if (!low[t]) low[t] = st.round; return low[t]; };
/** May hero i still take a shot at one who is running: one each, from where he stands. */
/** Does it plainly run for help, and do they mind (stopsHelp)? Then it is no runner to let go: it stays a foe like the others, and stopping it is weighed against bringing down another. */
export const fetching = t => heeds > 0 && goes[t] === 1 ? heeds : 0;
export const running = t => !fetching(t) && (runs[t] === 1 && st.exits || has(t, C.FLEEING) > 0 && runs[t] === 1), shotLeft = (i, t) => !shotAt[t * MAX + i];
/** Is j strong enough to carry a friend? A Medium body is 6 Bulk: canLift in engine.mjs says the rest. */
export const strong = j => 6 <= 5 + (st.card[j].str ?? 0);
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
export const P = { round: -1, focus: -1, posture: "", since: 0, race: 1, fell: 0, met: 0, went: 0 /* did they ever fall back in this fight */, win: 1, quiet: 0 /* rounds over since a hero struck at a foe */ };
/* what the healer can still put back in the time it would take: two Heals of the font at most, of about two blows each */
function reserve(j) { const c = st.card[j]; let n = 0; if (c.role === "healer") c.stores?.forEach((s, k) => { if (s.kind === "font") n += st.uses[j * POOLS + k]; }); return Math.min(2, n) * N.healBlows * usual(level); }
/** What they make of their chances: P.race and P.win. */
export function reckon() {
  let hp = 0, had = 0, stand_ = 0, n = 0, left = 0, harmed = 0; for (let j = 0; j < st.n; j++) { if (st.side[j] === 0) { if (st.away[j]) continue; had += st.mx[j]; if (!up(j)) continue; n++; stand_ += st.hp[j]; hp += st.hp[j] + reserve(j); } else if (fair(j) && !running(j)) { left += leftOf(j); harmed += turnOf(j) * .8; } }
  const rounds = Math.max(0, st.round - 1), rate = (n * usual(level) * .8 + done) / (1 + rounds); P.race = harmed > 0 && hp > 0 ? left / rate / (hp / harmed) : 0;
  P.win = 1 / (1 + Math.exp(N.winRace * Math.log(Math.max(N.raceLeast, P.race)) - N.winBase - N.winHp * stand_ / had));
}
/* is getting out likely to save more of them than fighting on, and does it look bad enough to leave those lying whom nobody can fetch? */
function better() {
  look(st.order[st.cur]); let alive = 0, out = 0; const free = [], chance = []; let healer = -1; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j)) { alive++; out += getsOut(j); if (st.card[j].role === "healer" && reserve(j)) healer = j; if (strong(j) && st.bears[j] < 0 && !st.held[j]) free.push(j); }
  for (let f = 0; f < st.n; f++) if (st.side[f] === 0 && st.out[f] && !st.dead[f]) { alive++; let c = 0; if (healer >= 0) c = 1 - falls(N.healBlows * usual(level), N.prone * coming(f, st.x[f], st.y[f])); let b = -1; for (const j of free) { if (st.rk[f] > st.rk[j] || gap(j, f) > 5 && 3 * st.hp[j] < st.mx[j]) continue; const w = getsOut(j, Math.ceil(gap(j, f) / (15 * pace(j))))   /* three Strides a round */; if (w > c) { c = w; b = j; } } if (b >= 0) free.splice(free.indexOf(b), 1); else if (c > 0) healer = -1; chance.push(c); }
  const saved = chance.reduce((a, b) => a + b, 0); P.goes = out + saved; P.stays = P.win * alive; return P.goes > P.stays && P.win < N.giveUp * (1 - N.loyal * (chance.length - saved) / alive);
}
function make() {
  let who = -1, fell = 0; for (let j = 0; j < st.n; j++) if (st.side[j] === 0) { level = st.card[j].level; if (!up(j) && !st.away[j]) fell++; else if (who < 0) who = j; } if (who < 0) return; N = weights(who);
  const old = P.focus, was = P.posture; let b = -1, w = 0, met = 1e9, awake = false, shot = false;
  for (let t = 0; t < st.n; t++) { if (st.side[t] === 1 && up(t)) for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j)) met = Math.min(met, gap(j, t)); if (!fair(t) || running(t)) continue; let walk = 0, n = 0; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j)) { const g = gap(j, t); if (st.card[j].role === "front-liner" || st.card[j].role === "skirmisher") { walk += Math.min(3, Math.max(0, Math.ceil((g - 5) / Math.max(5, st.card[j].speed)))); n++; } }
    if (!st.nap[t]) awake = true; if (far(t)) shot = true; const v = (Math.max(1, turnOf(t)) + fetching(t) * usual(level)) * (casts[t] ? 1.4 : 1) * (t === old ? 1 + N.staysOn : 1) / (leftOf(t) + (n ? walk / n : 0) * usual(level)); if (v > w + 1e-12) { w = v; b = t; } }
  reckon(); P.focus = b; const came = P.met; P.met = met; P.round = st.round; P.fell = fell; P.quiet = st.round - 1 - struck; let left = false; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && st.away[j]) left = true;
  P.posture = st.exits && may && (was === "fall back" ? left || P.win <= N.turnsBack : (st.round > 1 || fell > 0) && P.win < N.giveUp && better()) ? "fall back" : N.holdRounds >= st.round && awake && !shot && met > 10 && (st.round < 2 || met < came) ? "hold" : "press"; if (P.posture !== was) tally[P.posture] = (tally[P.posture] ?? 0) + 1; if (tellIt && (b !== old || P.posture !== was)) tellIt(`  [party plan: ${P.posture}${b < 0 ? "" : `, on ${st.label[b]}`}; the chance to win ${P.win.toFixed(2)}, the race ${P.race.toFixed(2)}]`); if (P.posture === "fall back" && was !== "fall back") { P.since = st.round; P.went = 1; }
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
/** The chance they give hero j to get out, were all to go now: 0 with no way he can walk; else by the damage he is likely to take in the rounds it takes him: half a round where he stands (some foes act before he does), and each round more as at the edge he makes for. more: rounds more, for what he does first. */
export function getsOut(j, more = 0) {
  const s = wayOut(j, st.x[j], st.y[j], 0); if (s < 0) return 0; const q = s >> 1, r = Math.max(0, Math.ceil(dist[s] / (3 * pace(j))) - 1) + more, here = coming(j, st.x[j], st.y[j]), there = coming(j, q % W, Math.floor(q / W)); return 1 - falls(st.hp[j], N.halfRound * here + r * Math.max(here, there) + (stuck(j) ? here : 0));
}
