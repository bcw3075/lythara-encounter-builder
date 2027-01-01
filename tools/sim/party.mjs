/* The heroes' minds: how the four real builds (heroes.data.mjs) choose a turn. brains.mjs hands them their turn once fleeing is dealt with; it also holds the monsters' minds and the plain stand-ins the tests use.
   A TABLE OF MOVES WITH NUMBERS (`TABLE`, below): every move open to a hero is weighed in damage: what it deals on the average, or what it is worth in damage dealt or spared. The hero looks at the places it could act from
   (where it stands, a Step or Stride or two away), adds up the best use of the actions left at each, takes off for the danger of standing there, and plays the best sum. When the plan is played out, or something falls or fails, it thinks again.
   WHAT A HERO KNOWS: what a player at the table would. Its friends' HP exactly. Of a foe: where it is, its size, its conditions, whether it has a shield up, and how hurt it LOOKS (`looks`: unhurt, hurt, under half, nearly down).
   Never its HP, AC, saves, level or resistances: those are guessed from the hero's own level (AC 15 + 1.5 a level, saves 5 + level), the same for every foe. That the undead, constructs and the mindless shrug some things off is
   plain to see; any other immunity is learnt by wasting something on it (st.learnt). A "sharp" hero also remembers how a foe's saves have come out in this fight (st.saw).
   "ordinary" and "sharp": the README says exactly what differs; here it is every place that reads `sharp`. */
import { AIM, C, DO, GOAL, MAX, POOLS, STRIKES, areaReady, atk, attackNumbers, canHit, canLift, canRaise, caught, caughtIds, clearPlan, cornerOk, dist, flanks, flood, foeGap, gap, gapTo, has, holderOf, inHand, leg, loe, movesTo, oneOk, pace, plainToSee, put, putWay, st, sheltered, standable, stepCost, stuck, up } from "./engine.mjs";
import { ILLS, advance, escape, frontGap, me, meanOf, start, watched } from "./brains.mjs";
import { aimCandidates } from "../../scripts/area.mjs";
import { Dice, attackPenalty, degreeOf, rangePenalty } from "./rules.mjs";
import { CELLS, MAXCELLS, W } from "./maps.mjs";
import { P, acOf, coming, everHurt, fair, falls, getsOut, grudge, landed, leftOf, look, lowSince, note, planNow, fetching, running, shotLeft, strong, turnOf, wayOut, weights } from "./plan.mjs";

/** The numbers. "blows" are in a foe's usual blow, 5 + 1.5 x the hero's level; the rest are shares of the damage a move deals. */
export const TABLE = {
  hurt: [0, .1, .25, .5],   /* focus fire: a blow at a foe that is unhurt, hurt, under half, nearly down is worth so much more */
  same: .15,                /* ... and at the one a hero struck last */
  peel: .25,                /* ... and at one next to the caster or the healer */
  ally: 1.5,                /* damage a fighter's place is worth more when it gives the rogue its flank */
  fear: { "front-liner": .1, skirmisher: .25, healer: .3, caster: .8 },   /* how much each minds the danger of a place, in blows for each foe near it */
  near: 1, far: .4,         /* that danger: a foe within 5 feet, and one within 30 */
  behind: .5,               /* ... halved when a front-liner stands nearer to that foe */
  guard: .7,                /* a point of damage spared, against one dealt */
  fright: .5,               /* blows for frightened 1, and for each step it takes to wear off, while friends are at that foe (.6 of it when none is) */
  slot: 3, font: 1.5,       /* damage a slot must be worth more than a cantrip, for each rank; and a font's Heal */
  won: 3, hard: .6,         /* ... times 3 when one foe is left and it is under half; times .6 when a friend is down or under half */
  drain: 1.5,               /* ... and times 1.5 for the bonded item, which has one use: it goes to the best spell */
  alone: .7,                /* blows for each foe within 30 feet of a place more than there are friends within 30 */
  apart: .5, close: 10,     /* --flying: blows for a place more than so many feet from every friend while a foe is in the air (an ordinary hero minds it half as much): first guesses */
  leave: 1,                 /* blows a front-liner loses by walking away from a foe beside it that no other front-liner holds */
  throw: 30,                /* no dagger is thrown farther */
  overkill: 1.3,            /* a foe nearly down has no more than so many blows left in it */
  rescue: 2.2,              /* blows: getting up a friend who is dying */
  save: 1.2,                /* blows: healing one likely to drop before the healer's next turn */
  turn: 1.3,                /* blows a foe next to a friend is likely to land on it by then; one within a Stride .35 of that */
  half: .5,                 /* the worth of a point healed on a friend under half its HP who isn't in such danger */
  bless: .37,               /* blows for each friend who fights with an attack roll, in the first two rounds */
  answered: 1,              /* blows a known Reactive Strike costs */
  walk: .3,                 /* damage a move must be worth */
  mad: 1                    /* --party-plan, the mistake "splits": a blow at the one who just hurt it is worth so much more to it */
};
const usual = i => 5 + 1.5 * st.card[i].level, sharp = i => st.card[i].skill === "sharp";
/** How hurt a foe looks: 0 not at all, 1 hurt, 2 under half its HP, 3 under a quarter ("nearly down"). All a hero knows of its HP. */
export const looks = t => { const p = st.hp[t] / st.mx[t]; return p >= 1 ? 0 : p >= .5 ? 1 : p >= .25 ? 2 : 3; };
/* under a party plan (--party-plan): N holds this hero's numbers (hero.table.mjs), else null and every line below that reads it falls away */
let N = null, thrift = 1, stake = 0, weak = 0, nerve = 1, chasing = false, eager = false, pose = "press", goIn = false, lull = false; const runners = [];
let price = 1; const more = new Float64Array(MAX), foes = [];   /* what a blow at each foe is worth, and who is up */
function size(i) {
  foes.length = runners.length = 0; for (let t = 0; t < st.n; t++) { if (st.side[t] === 0 || !up(t) || st.gave[t] || N && !fair(t)) continue; if (N && running(t)) { runners.push(t); more[t] = 1; continue; } foes.push(t); let m = 1 + TABLE.hurt[looks(t)] + (st.mark[0] === t ? TABLE.same : 0);
    for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && j !== i && up(j) && (st.card[j].role === "caster" || st.card[j].role === "healer") && gap(j, t) <= 5) { m += TABLE.peel; break; } more[t] = m; }
  thrift = 1; if (N) planned(i);
  price = 1; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && !st.dead[j] && 2 * st.hp[j] < st.mx[j]) price = TABLE.hard; if (foes.length === 1 && looks(foes[0]) > 1) price = TABLE.won;
}
/* what the plan and this hero's own failings make of it: which foe a blow is worth most at, how dear spells are, how much it minds being dropped */
function planned(i) {
  const c = st.card[i], first = st.left === st.budget && !st.attacks; pose = P.posture; lull = P.quiet >= N.patience - 1 && P.quiet > 0; goIn = P.quiet >= N.patience; const mad = N.splits ? grudge(i) : -1; look(i);
  for (const t of foes) { let m = 1 + TABLE.hurt[looks(t)] + (t === P.focus ? N.focusPull : 0) + N.focusPull * fetching(t); for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && j !== i && up(j) && (st.card[j].role === "caster" || st.card[j].role === "healer" || 3 * st.hp[j] < st.mx[j]) && gap(j, t) <= 5) { m += N.peel; break; } if (t === mad && t !== P.focus) { m += TABLE.mad; if (first) note("splits"); } more[t] = m; }
  thrift = P.race < .5 && P.posture !== "fall back" ? N.sparesSpells : 1; nerve = c.role === "caster" && N.tooClose < 1 && !everHurt(i) ? N.tooClose : 1; if (nerve < 1 && first) note("tooClose");
  chasing = N.chases === 1 && foes.some(t => looks(t) === 3 && gap(i, t) <= c.speed + 5); if (chasing && first) note("chases"); stake = chasing || goIn ? 0 : N.stake * usual(i) * nerve; weak = !chasing && !goIn && 3 * st.hp[i] < st.mx[i] ? N.care : 0;
  eager = N.forgetsShield === 1 && canRaise(i) && (landed(i) || foes.some(t => looks(t) === 3 && gap(i, t) <= 5)); if (eager && st.attacks) note("forgetsShield");
  if (c.role === "healer") for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && !st.dead[j] && lowSince(j) === st.round && N.healsLate && up(j) && j !== i && first) note("healsLate");
}
/* what it costs to stand there: the danger as ever, and the chance to be dropped before its next turn */
const stand = (i, x, y) => { const d = coming(i, x, y); return danger(i, x, y) * nerve + stake * falls(st.hp[i], d) + weak * d; };
/* a blow's damage under the plan: none past what they think is left of it, and more for bringing it down */
const part = (t, d) => { const l = leftOf(t), w = Math.min(d, l); return w * more[t] + N.finish * turnOf(t) * w / l; };
const friendAt = (i, t) => { for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && j !== i && up(j) && gap(j, t) <= 5) return true; return false; };
/** The danger of a place, in damage. */
function danger(i, x, y) {
  let v = 0, m = -1; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && up(j) && gapTo(i, x, y, j) <= 30) m--; for (const t of foes) { const g = gapTo(i, x, y, t); if (g > 30) continue; m++; let w = g <= 5 ? TABLE.near : TABLE.far; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && up(j) && st.card[j].role === "front-liner" && gap(j, t) < g) { w *= TABLE.behind; break; } v += w; }
  if (st.aloft) { let d = 1e9, over = false; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && up(j)) d = Math.min(d, gapTo(i, x, y, j)); for (const t of foes) if (st.z[t]) over = true; if (over && d > TABLE.close) v += (sharp(i) ? 1 : .5) * TABLE.apart / TABLE.fear[st.card[i].role]; }   /* something in the air picks off whoever stands apart */
  return (v * TABLE.fear[st.card[i].role] + Math.max(0, m) * TABLE.alone) * usual(i);
}
/** The likely damage of a Strike: a guessed AC, and what can be seen (off-guard, cover, a shield up, the range). `chance`: to hit at all. */
let chance = 0;
function blow(i, s, o, attacks, off = o.off) {
  const far = s.ranged ? rangePenalty(o.feet, s.inc, s.max) : 0; if (far === null) return 0; const need = (N ? acOf(o.t, 15 + 1.5 * st.card[i].level, N.readsAc) : 15 + 1.5 * st.card[i].level) + o.cover - (off ? 2 : 0) - s.bonus - far - attackPenalty(attacks, s.agile) - has(i, C.HEARTENED) + (st.prone[i] ? 2 : 0), of = d => Math.min(.95, Math.max(.05, (d - need) / 20)), c = st.card[i];
  chance = of(21); if (N) { const d = s.avg + (off && c.sneak && !s.spell ? c.sneak[0] * (c.sneak[1] + 1) / 2 : 0), top = of(11); return (chance - top) * part(o.t, d) + top * part(o.t, 2 * d); }
  const v = (s.avg + (off && c.sneak && !s.spell ? c.sneak[0] * (c.sneak[1] + 1) / 2 : 0)) * (chance + of(11)); return (looks(o.t) === 3 ? Math.min(v, TABLE.overkill * usual(i)) : v) * more[o.t];
}
const fright = (i, t, v) => { let w = 0; for (let k = has(t, C.FRIGHTENED) + 1; k <= v; k++) w += k; return w * TABLE.fright * usual(i) * (friendAt(i, t) ? 1 : .6); };
/* A HERO WHO HAS SEEN ITS WOUNDS CLOSE (2026-12-31) reaches for what stops that, fire above all, once each round: worth the healing it takes away, no more than there is to heal, and what he has seen the burn do besides. Only after it has been seen (engine.mjs: closes, sears): what everybody has heard at the hearth of trolls and fire */
const quells = (a, t) => { const g = st.card[t].regrows; if (!g || process.env.SIM_NO_QUELL || !st.closes.has(st.card[t].name) || !a.parts.some(p => p.mask & g.off)) return 0; return (st.scald[t] ? 0 : Math.min(g.n, st.mx[t] - st.hp[t] + meanOf(a.parts))) + (st.sears.has(st.card[t].name) ? st.card[t].iwr.weak.reduce((m, w) => w.m & g.off ? Math.max(m, w.v) : m, 0) : 0); };
/** What a power is likely to do to one foe, in damage. */
function does(i, a, t) {
  const stops = quells(a, t);
  const one = usual(i), hurt = meanOf(a.parts.filter(p => !p.pers)), burns = meanOf(a.parts.filter(p => p.pers)), mod = 5 + st.card[i].level + (sharp(i) && a.save ? Math.max(-4, Math.min(4, 1.5 * st.saw[t * 3 + ["fortitude", "reflex", "will"].indexOf(a.save)])) : 0);
  const of = r => { let d = (r.mult ? stops : 0) + r.mult * (hurt + 1.5 * burns) + 1.5 * meanOf(r.pers), v = r.prone && !st.prone[t] ? .35 * one : 0; if (!N && looks(t) === 3) d = Math.min(d, TABLE.overkill * one); for (const q of r.conds) if (has(t, q.k) < q.v) v += q.k === C.FRIGHTENED ? fright(i, t, q.v) : (ILLS[q.k] ?? 0) * (q.v - has(t, q.k)) * one * (q.rounds ? Math.min(3, q.rounds.flat) : 1); return (N ? part(t, d) : d * more[t]) + v; };
  if (!a.save) return of(a.res[1]); let all = 0; for (let f = 1; f <= 20; f++) all += of(a.res[degreeOf(f + mod, a.dc, f)]); return all / 20;
}
/** What healing `n` is worth to friend t. */
function heals(i, t, n) {
  const one = usual(i), h = Math.min(n, st.mx[t] - st.hp[t]); if (h <= 0) return 0; if (N) return mends(i, t, h); if (st.out[t]) return (TABLE.rescue + (st.dying[t] > 1 ? .7 : 0)) * one + h * TABLE.half;
  let hit = 0; for (const f of foes) { const g = gap(f, t); hit += g <= 5 ? 1 : g <= 30 ? .35 : 0; } hit = Math.min(2.5, hit) * TABLE.turn * one; return st.hp[t] <= hit && 3 * st.hp[t] < 2 * st.mx[t] ? h * TABLE.half + Math.min(1, h / (.7 * one)) * TABLE.save * one : 2 * st.hp[t] < st.mx[t] ? h * TABLE.half : 0;
}
/* ... under a plan: what it changes. For one who is down: the chance that he still stands when his turn comes, by the foes who act before it (he lies prone: they hit him more). For one who is up: by how much less likely he is to be dropped before the healer's next turn */
function mends(i, t, h) {
  const one = usual(i); if (st.out[t]) { const w = 1 - falls(h, lying(t)); return one * (N.mend * w - (1 - w) + (st.dying[t] >= 3 ? N.last : 0)) + TABLE.half * h * w; }   /* down again before he acts, he is only wounded deeper */
  if (N.healsLate && 2 * st.hp[t] < st.mx[t] && t !== i && lowSince(t) === st.round) { return 0; }
  if (3 * st.hp[t] >= 2 * st.mx[t]) return 0; const d = coming(t, st.x[t], st.y[t]); return one * N.mend * (falls(st.hp[t], d) - falls(st.hp[t] + h, d)) + ((d > 0 || lull) && 2 * st.hp[t] < st.mx[t] ? TABLE.half * h : 0);
}
/* what one who is down is likely to take before he is on his feet: he lies prone, and to stand up in reach of a Reactive Strike they have seen sets it off */
function lying(t) { let d = N.prone * coming(t, st.x[t], st.y[t], before(t)); for (const f of foes) if (st.seen[f] && gap(f, t, st.card[f].reach) <= st.card[f].reach) d += turnOf(f) / 2; return d; }
/* does f act before t's next turn? */
const before = t => { const n = st.n; let a = 0; const at = k => (st.order.indexOf(k) - st.cur + n) % n || n; a = at(t); return f => at(f) < a; };
/** The best aim for one spell from a place: { v, aim } or null. */
const spots = [], spoils = () => caughtIds.some(t => st.gave[t] === 1);   /* no spell over one who has yielded */
function cast(i, k, p) {
  const c = st.card[i], a = c.areas[k]; const kind = a.pool == null ? null : c.stores[a.pool].kind; if (!areaReady(i, k) || kind === "slot" && a.cost < 2 && a.type !== "mend") return null; const rank = a.spell?.rank ?? 1; let b = null; const offer = (aim, v) => { if (!b || v > b.v + 1e-9) b = { v, aim }; };
  if (a.type === "one") { for (const t of foes) { if (!oneOk(i, k, t, p.x, p.y) || kind === "slot" && looks(t) === 3 && a.many < 2) continue; caught(i, k, t, p.x, p.y); if (caughtIds[0] !== t || spoils()) continue; let v = 0, fresh = 0; for (const u of caughtIds) { v += does(i, a, u); if (looks(u) < 3) fresh++; } if ((N ? !kind : kind !== "slot") || fresh) offer(t, v); } }
  else if (a.type === "mend") { if (st.held[i] === 2) return null; const n = meanOf(a.parts); if (a.size) { caught(i, k, i, p.x, p.y); let v = 0, m = 0; for (const t of caughtIds) if (st.side[t] === 0) { const w = heals(i, t, n); v += w; if (w > 0) m++; } else v -= looks(t) ? Math.min(n, usual(i)) * .7 : 0; if (m > 1 && !spoils()) offer(i, v); } else for (let t = 0; t < st.n; t++) if (st.side[t] === 0 && !st.dead[t] && st.hp[t] < st.mx[t]) { const v = heals(i, t, n); if (v <= 0) continue; caught(i, k, t, p.x, p.y); if (caughtIds.length) offer(t, v); } }
  else if (a.type === "boon") { if (a.next) { for (let t = 0; t < st.n; t++) if (st.side[t] === 0 && t !== i && up(t) && !has(t, C.HEARTENED) && foeGap(t, st.x[t], st.y[t]) <= 30) { caught(i, k, t, p.x, p.y); if (caughtIds.length) offer(t, .1 * usual(i)); } }
    else if (a.conds[0].k === C.HEARTENED && st.round <= 2 && foeGap(i, p.x, p.y) <= 90) { caught(i, k, i, p.x, p.y); let n = 0; for (const t of caughtIds) if (!has(t, C.HEARTENED)) n += st.card[t].role === "caster" ? .2 : st.card[t].role === "healer" ? .5 : 1; if (n >= 2) offer(i, n * TABLE.bless * usual(i)); } }
  else {   /* an area: no friend in it; a slot for it only when it catches two who aren't both nearly down, or when one foe is all that is left */
    if (foeGap(i, p.x, p.y) > a.size + (a.range ?? 0)) return null; if (a.type === "emanation") { const g = caught(i, k, p.y * AIM + p.x, p.x, p.y); if (g.foes && !g.friends && !spoils() && !(N && kind && !caughtIds.some(t => looks(t) < 3))) { let v = 0; for (const t of caughtIds) v += does(i, a, t); if (g.foes > 1 || foes.length < 2) offer(p.y * AIM + p.x, v); } }
    else { spots.length = 0; for (const t of foes) spots.push({ square: [st.x[t], st.y[t]], size: st.sz[t] }); const seen = new Set();
      for (const s of aimCandidates(a, { square: [p.x, p.y], size: 1 }, spots, { range: a.range, cap: 24 })) { const q = s.at ?? s.toward ?? [0, 0]; if (q[0] < 0 || q[1] < 0 || q[0] >= AIM) continue; const aim = q[1] * AIM + q[0]; if (seen.has(aim) || a.type === "burst" && !cornerOk(i, k, aim, p.x, p.y)) continue; seen.add(aim);
        const g = caught(i, k, aim, p.x, p.y); if (!g.foes || g.friends || spoils()) continue; let v = 0, fresh = 0; for (const t of caughtIds) if (up(t)) { v += does(i, a, t); if (looks(t) < 3) fresh++; } if (kind && (!fresh || g.foes < 2 && foes.length > 1)) continue; offer(aim, v); } } }
  if (!b) return null; if (a.traits.includes("manipulate")) { if (st.held[i]) b.v *= .8; if (p.watched) b.v = .85 * b.v - TABLE.answered * usual(i); } b.v -= kind === "slot" ? TABLE.slot * rank * (a.type === "mend" ? .5 : thrift * price * (st.uses[i * POOLS + a.pool] ? 1 : TABLE.drain)) : kind === "font" ? TABLE.font * thrift : 0; return b.v > 0 ? b : null;
}

/* ---- the moves open at a place ---- */
const BIT = { FLOURISH: 1, RAISE: 2, SCARE: 4, THROW: 8, CAST: 16, RETCH: 32, CAST1: 64, MEND: 256, PART: 512 };
/** Every move open to i at place p, each { cost, v(attacks made before it), counts, bit (once a turn), real (does something to someone, not only for itself), write() }. */
function moves(i, p) {
  const c = st.card[i], out = [], one = usual(i), here = p.x === st.x[i] && p.y === st.y[i];
  for (const o of p.foes) c.strikes.forEach((s, k) => {
    if (s.ranged || s.spell || !inHand(i, s)) return; const base = { cost: s.cost, counts: s.counts ?? 1, bit: s.flourish ? BIT.FLOURISH : 0, real: true, t: o.t, write: () => put(DO.STRIKE, k, o.t) };
    if (!s.act || s.act === "vicious") out.push({ ...base, v: n => blow(i, s, o, n) }); else if (s.act === "scare") { if (!has(o.t, C.FRIGHTENED)) out.push({ ...base, v: n => blow(i, s, o, n) + chance * fright(i, o.t, 1) }); }
    else if (s.act === "swipe") for (const q of p.foes) if (q.t > o.t && gap(o.t, q.t) <= 5) out.push({ ...base, v: n => blow(i, s, o, n) + blow(i, s, q, n), write: () => { put(DO.STRIKE, k, o.t); st.ps[st.pn - 1] = q.t + 1; } }); });
  /* one who runs from them: one blow in passing, from where he stands */
  if (N && here) for (const t of runners) if (shotLeft(i, t)) c.strikes.forEach((s, k) => { const feet = gapTo(i, p.x, p.y, t); if (s.act || s.spell || !inHand(i, s) || s.ranged && (s.kept && st.stock[i * STRIKES + s.pool] < 2 || st.held[i] === 2 || st.load[i * STRIKES + k] > 0 || feet > Math.min(s.max, N.throwTo)) || !canHit(i, s, t, p.x, p.y)) return; attackNumbers(i, s, t, p.x, p.y, 0); const o = { t, off: atk.off, cover: Math.max(atk.cover, atk.shield), feet }; out.push({ cost: s.cost, counts: 1, bit: BIT.PART, real: true, v: n => blow(i, s, o, n), write: () => put(DO.STRIKE, k, t) }); });
  if (c.feint && inHand(i, c.strikes[c.feint[1]])) for (const o of p.foes) { const [a, b] = c.feint; out.push({ cost: 2, counts: 2, twin: 1, bit: 0, real: true, v: n => blow(i, c.strikes[a], o, n) + blow(i, c.strikes[b], o, n + 1, true), write: () => { put(DO.FEINT, 0, o.t); put(DO.STRIKE, a, o.t); put(DO.STRIKE, b, o.t); } }); }
  /* what flies: a thrown dagger (never the last), a spell attack. At the best target only */
  c.strikes.forEach((s, k) => { if (!s.ranged) return; if (!s.spell && p.foes.length || s.kept && st.stock[i * STRIKES + s.pool] < 2 || st.held[i] === 2) return; const draw = st.load[i * STRIKES + k]; let b = null, w = 0; for (const t of foes) { const feet = gapTo(i, p.x, p.y, t); if (feet > Math.min(s.max, s.spell ? 60 : N ? N.throwTo : TABLE.throw) || !canHit(i, s, t, p.x, p.y)) continue; attackNumbers(i, s, t, p.x, p.y, 0); const o = { t, off: atk.off, cover: Math.max(atk.cover, atk.shield), feet }, v = blow(i, s, o, 0); if (v > w) { w = v; b = o; } }
    if (b) out.push({ cost: s.cost + draw, counts: 1, bit: BIT.THROW, real: true, v: n => blow(i, s, b, n) * (s.spell && st.held[i] ? .8 : 1) - (p.watched ? TABLE.answered * one : 0), write: () => { for (let q = 0; q < draw; q++) put(DO.RELOAD, k); put(DO.STRIKE, k, b.t); } }); });
  /* spells: of those that cost as much, only the best (two of one action) */
  if (c.areas.length && st.held[i] !== 2) { const by = [null, [], [], []]; for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (a.cost > p.left) continue; const b = cast(i, k, p); if (b) by[a.cost].push({ cost: a.cost, counts: 0, mend: a.type === "mend" ? BIT.MEND : 0, bit: BIT.CAST, real: !a.next, slug: a.spell.slug, w: b.v, v: () => b.v, write: () => put(DO.AREA, k, b.aim) }); }
    for (const l of by) if (l?.length) { l.sort((a, b) => b.w - a.w); out.push(l[0]); const q = l[0].cost === 1 && l.find(x => x.slug !== l[0].slug); if (l[0].cost === 1) l[0].bit = BIT.RETCH << 2; l[0].bit |= l[0].mend; if (q) out.push({ ...q, bit: BIT.CAST1 | q.mend }); } }   /* one Heal in a plan: whether there is need of another is seen when it has worked */
  /* a shield up: the blows it is likely to turn, and what it blocks */
  if (N) { if (canRaise(i) && !eager) { const q = c.shield ?? c.ward, less = p.d * (1 - Math.min(.5, .13 * q.ac)) - (st.react[i] ? .6 * Math.min(q.hardness, p.d / 2) : 0), v = TABLE.guard * (p.d - less) + stake * (falls(st.hp[i], p.d) - falls(st.hp[i], less)); if (v > 0) out.push({ cost: 1, counts: 0, bit: BIT.RAISE, v: () => v, write: () => put(DO.RAISE) }); } }
  else if (canRaise(i)) { let n = 0; for (const t of foes) { const g = gapTo(i, p.x, p.y, t); n += g <= 5 ? 1.6 : g <= 30 ? .6 : g <= 60 ? .2 : 0; } if (n) { const q = c.shield ?? c.ward, v = TABLE.guard * (.1 * q.ac * one * Math.min(3, n) + (st.react[i] ? .5 * Math.min(1, n) * Math.min(q.hardness, one) : 0)); out.push({ cost: 1, counts: 0, bit: BIT.RAISE, v: () => v, write: () => put(DO.RAISE) }); } }
  if (c.intimidation !== null && st.held[i] !== 2) { let b = -1, w = 0; for (const t of foes) { if (st.demo[t * MAX + i] || has(t, C.FRIGHTENED) || plainToSee(t) && ["mental", "fear", "emotion", "auditory", "frightened"].some(k => st.card[t].immune?.has(k)) || gapTo(i, p.x, p.y, t) > 30 || !loe(p.x, p.y, 1, st.x[t], st.y[t], st.sz[t])) continue;
      const need = 15 + c.level - c.intimidation + (c.langs.some(l => st.card[t].langs.includes(l)) ? 0 : 4), of = d => Math.min(.95, Math.max(0, (d - need) / 20)), v = of(21) * fright(i, t, 1) + of(11) * (fright(i, t, 2) - fright(i, t, 1)); if (v > w) { w = v; b = t; } }
    if (b >= 0) out.push({ cost: 1, counts: 0, bit: BIT.SCARE, v: n => w + (n ? 0 : .3), write: () => put(DO.DEMORALIZE, b) }); }
  if (here && has(i, C.SICKENED)) out.push({ cost: 1, counts: 0, bit: BIT.RETCH, v: () => .3 * one, write: () => put(DO.RETCH) });
  return out;
}
/** The best use of so many actions among these moves: { v, list (the moves in order), real }. */
const SPARE = !process.env.SIM_NO_SPARE, GOOD = .5, CLOSE = .25;   /* in a real place: no third attack that is likelier to miss than to hit, but at one nearly down, where one chance in four will do (2026-12-30) */
const NONE = { v: 0, list: null, real: false };
function best(list, left, attacks, used) {
  let b = NONE; if (left < 1) return b; for (const m of list) { if (m.cost > left || m.bit & used) continue; const v = m.v(attacks); if (v <= 0 || SPARE && st.walks && attacks + (m.twin ?? 0) > 1 && m.real && m.counts && chance < (m.t !== undefined && looks(m.t) === 3 ? CLOSE : GOOD)) continue; const r = best(list, left - m.cost, Math.min(2, attacks + m.counts), used | m.bit); if (v + r.v > b.v + 1e-9) b = { v: v + r.v, move: m, next: r, real: !!m.real || r.real }; }
  return b;
}
const write = b => { for (; b.move && st.pn < 9; b = b.next) b.move.write(); };
/** A place to act from: whom it reaches there, and the rest that is seen from it. */
function place(i, x, y, left, state, n) {
  const c = st.card[i], p = { x, y, left, state, n, foes: [], watched: watched(i, x, y), pos: N ? 0 : -danger(i, x, y), d: 0 }, s = c.strikes.find(q => !q.ranged && !q.spell && !q.act && inHand(i, q)) ?? c.strikes[0];
  if (N) { p.d = coming(i, x, y); p.risk = falls(st.hp[i], p.d); p.pos = -danger(i, x, y) * nerve - stake * p.risk - weak * p.d - (p.watched && state >= 0 && 3 * st.hp[i] < st.mx[i] ? N.reaction * usual(i) : 0); }
  for (const t of foes) if (gapTo(i, x, y, t, s.reach) <= s.reach && canHit(i, s, t, x, y)) { attackNumbers(i, s, t, x, y, 0); p.foes.push({ t, off: atk.off, cover: Math.max(atk.cover, atk.shield), feet: 5 }); if (c.role === "front-liner" && atk.off && atk.why === "flanked" && rogueAt(i, t)) p.pos += TABLE.ally; }
  if (c.role === "front-liner" && state >= 0) for (const t of foes) if (gap(i, t) <= 5 && looks(t) < 3 && !p.foes.some(o => o.t === t) && !holds(i, t)) p.pos -= TABLE.leave * usual(i) * (N ? stays(i) : 1);
  return p;
}
/* how much it is the fighter's business to stay beside a foe: the less, the likelier he is to be dropped there; under a third of his HP not at all */
const stays = i => 3 * st.hp[i] < st.mx[i] ? 0 : 1 - falls(st.hp[i], coming(i, st.x[i], st.y[i]));
const holds = (i, t) => { for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && up(j) && st.card[j].role === "front-liner" && gap(j, t) <= 5) return true; return false; };
const rogueAt = (i, t) => { for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && up(j) && st.card[j].sneak && gap(j, t) <= 5) return true; return false; };

/* ---- a turn ---- */
/* THE ONE ON THE GROUND WHOSE WOUNDS STILL CLOSE (2026-12-31): whoever has fire or lightning ready and can reach it sees to that first, or it gets up again. From where he stands; a cantrip before a day's spell, and somebody else caught in it too when the spell takes two */
function burnsIt(i) {
  if (process.env.SIM_NO_QUELL || !st.closes.size) return false; const c = st.card[i]; let b = null;
  for (let t = 0; t < st.n; t++) { const g = st.card[t].regrows; if (!g || !st.side[t] || st.dead[t] || !st.out[t] || st.scald[t] || !st.closes.has(st.card[t].name)) continue;
    c.areas.forEach((a, k) => { if (a.type !== "one" || a.cost > st.left || !areaReady(i, k) || !a.parts.some(p => p.mask & g.off) || !oneOk(i, k, t, st.x[i], st.y[i])) return; const w = (a.pool == null ? 10 : 0) + (a.many ?? 1); if (!b || w > b.w) b = { w, k, t }; }); }
  if (!b) return false; put(DO.AREA, b.k, b.t); note("burns it"); return true;
}
/** The turn of hero i, or what is left of it: writes the plan. In a real place it doesn't stand about with what is left over. */
export function hero(i) { if (burnsIt(i)) return; turn(i); if (SPARE && st.walks && !st.pn && st.left > 0 && foes.length) spare(i); }
/* actions left and nothing worth doing with them: whoever isn't there to hold the line gets out of a foe's reach (a Step when a Reactive Strike it knows of would answer a Stride); then everyone takes cover where it has some, or walks to some first, no farther from the foes than it was or than 30 feet */
function spare(i) {
  const c = st.card[i], x = st.x[i], y = st.y[i], left = st.left, open = st.thirds && !st.prone[i], near = foes.some(t => gapTo(i, x, y, t) <= Math.max(5, st.card[t].reach)); if (c.role === "front-liner" && near) return;
  if (!near && open && sheltered(i, x, y)) { if (!st.took[i]) put(DO.COVER); return; } if (stuck(i) || st.prone[i] || !near && (left < 2 || !open)) return;
  const wary = near && watched(i, x, y), most = wary ? 1 : pace(i), g0 = Math.max(30, foeGap(i, x, y)); st.shun = shunned(i); flood(i, x, y, st.diag, most); st.shun = null; const now = stand(i, x, y); let b = -1, w = near ? now - TABLE.walk : 1e9;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] <= 0 || dist[s] > most) continue; const q = s >> 1, u = q % W, v = (q - u) / W; if (!standable(i, u, v) || foeGap(i, u, v) > g0) continue; const hid = sheltered(i, u, v); if (!near && !hid) continue; const d = stand(i, u, v) - (hid ? .2 * usual(i) : 0) + .01 * dist[s]; if (!near && d > now) continue; if (d < w) { w = d; b = s; } }
  if (b < 0) return; st.walked = 1; putWay(i, b, 1);
}
function turn(i) {
  const c = st.card[i], left0 = st.left, back_ = c.role === "caster" || c.role === "healer"; N = weights(i); if (N) planNow(); size(i); if (!foes.length && !(N && runners.length || c.role === "healer")) return;   /* nobody left to fight: the healer sees to the others still (help may be on its way) */
  if (N && pose === "fall back") { if (leaves(i)) return; pose = "press"; }   /* he stays, so he fights like any other */
  if (st.held[i] === 2) return void escape(i); const fast = stuck(i); if ((fast || st.held[i]) && back_ && left0 === 3 && escape(i)) return;
  if (fast) { me.x = st.x[i]; me.y = st.y[i]; me.par = st.diag; me.left = left0; } else if (!start(i, left0)) return;
  const { x, y, par, left } = me, used0 = st.flour ? BIT.FLOURISH : 0, seen = new Map();
  /* the same foes in reach, seen the same way, with as many actions left: the same moves (only for those without spells, whose worth hangs on the very square) */
  const value = (p, n, attacks = st.attacks, used = used0) => { if (c.areas.length) return best(p.moves ??= moves(i, p), n, attacks, used); const key = `${n}|${attacks}|${used}|${p.x === st.x[i] && p.y === st.y[i] ? 1 : 0}|${p.foes.map(o => `${o.t},${o.off ? 1 : 0},${o.cover}`)}${p.foes.length && !N ? "" : `|${p.x},${p.y}`}`; let b = seen.get(key); if (!b) seen.set(key, b = best(moves(i, p), n, attacks, used)); return b; };
  let top = null; const offer = (p, b, v, how = 0, end = null) => { if (b.real && (!top || v > top.v + 1e-9)) top = { p, b, v, how, end }; };   /* how: 1 with a Sudden Charge. end: a place to go to afterwards */
  const here = place(i, x, y, left, -1, 0), now = value(here, left); offer(here, now, now.v + here.pos);
  if (N) { if (!fast && foes.length) options(); } else if (!fast && left > 1) options();
  function options() {
    const sq = pace(i), front = frontGap(i), held_ = N !== null && pose !== "press", holding = N !== null && pose === "hold", wary = here.watched && (N !== null || sharp(i) || c.areas.length > 0)   /* a caster always minds a Reactive Strike it has seen; the other two only when sharp */, rushes = !held_ && c.charges.length && !st.flour && (!st.walked || foes.some(t => friendAt(i, t))),   /* no arriving alone with its last actions: it waits, shield up */
       mayGo = c.role !== "healer" || front <= 5 || foeGap(i, x, y) <= front && foeGap(i, x, y) <= c.speed, least = c.role === "skirmisher" && !here.foes.length ? Math.max(0, front - c.speed) : 0, done = new Set(), risky = N !== null && !goIn && here.risk > .25; if (N && left < 2 && !risky && !c.areas.length) return;
    if (N) st.shun = shunned(i); flood(i, x, y, par, sq * 2); st.shun = null;
    const at = q => { const s = dist[q * 2] <= dist[q * 2 + 1] ? q * 2 : q * 2 + 1; return dist[s] === 32767 || !dist[s] ? -1 : s; }, toll = s => TABLE.walk + (wary && dist[s] > 1 ? (N ? N.reaction + N.stake * falls(st.hp[i], usual(i)) : TABLE.answered) * usual(i) : 0);
    /* next to a foe */
    if (c.role !== "caster" && mayGo && left > 1 && !holding) for (const t of foes) for (let v = st.y[t] - 1; v <= st.y[t] + st.sz[t]; v++) for (let u = st.x[t] - 1; u <= st.x[t] + st.sz[t]; u++) { if (u < 0 || v < 0 || u >= W || v * W + u >= CELLS || done.has(v * W + u)) continue; done.add(v * W + u); const s = at(v * W + u); if (s < 0 || !standable(i, u, v) || least && foeGap(i, u, v) < least) continue; const n = movesTo(i, s); if (n > 2 || n >= left || held_ && n > 1) { if (n > 2 || !rushes || left < 2) continue; }
      const p = place(i, u, v, left - n, s, n); if (!p.foes.length) continue; if (n < left) { const b = value(p, left - n); offer(p, b, b.v + p.pos - toll(s) * n); }
      if (rushes && n === 2) { let w = 0, f = null; for (const o of p.foes) { const d = blow(i, c.strikes[0], o, st.attacks); if (d > w) { w = d; f = o; } } const b = value(p, left - 2, Math.min(2, st.attacks + 1), used0 | BIT.FLOURISH); if (f) offer({ ...p, rush: f.t }, { ...b, real: true }, w + b.v + p.pos - toll(s), 1); } }
    /* those with spells: a few places one Stride away: the safest with a foe in 30 feet, in 60, one from which the hurt friend can be healed, one with foes in a cone's reach, a Step out of a known Reactive Strike's reach */
    if (c.areas.length || risky || N && !here.foes.length && left > 1) { const all = [], cost = N ? stand : danger; for (let q = 0; q < CELLS; q++) { const s = at(q); if (s < 0 || dist[s] > sq) continue; const u = q % W, v = (q - u) / W; if (standable(i, u, v)) all.push({ s, u, v, d: cost(i, u, v) + TABLE.walk * dist[s] / sq }); } all.sort((a, b) => a.d - b.d || dist[a.s] - dist[b.s]);
      const sees = (z, feet) => foes.some(t => gapTo(i, z.u, z.v, t) <= feet && loe(z.u, z.v, 1, st.x[t], st.y[t], st.sz[t])), pick = new Set(), add = z => { if (z) pick.add(z); };
      if (holding); else if (left > 1 && c.areas.length) { add(all.find(z => sees(z, 30))); add(all.find(z => sees(z, 60))); } else if (left > 1 && !here.foes.length) add(all.find(z => sees(z, N.throwTo))); if (here.watched && left > 1) add(all.find(z => dist[z.s] === 1 && !watched(i, z.u, z.v)));
      if (left > 1 && c.areas.some((a, k) => a.type === "cone" && areaReady(i, k)) && foes.length > 1) { let b = null, w = 1; for (const z of all) { let n = 0; for (const t of foes) if (gapTo(i, z.u, z.v, t) <= 15) n++; if (n > w) { w = n; b = z; } } add(b); }
      if (c.role === "healer" && left > 1) { let t = -1, w = 0; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && !st.dead[j]) { const v = heals(i, j, 2 * usual(i)); if (v > w) { w = v; t = j; } } if (t >= 0) { add(all.find(z => gapTo(i, z.u, z.v, t) <= 30 && loe(z.u, z.v, 1, st.x[t], st.y[t], 1))); add(all.find(z => gapTo(i, z.u, z.v, t) <= 5)); } }
      for (const z of pick) { const p = place(i, z.u, z.v, left - 1, z.s, 1), b = value(p, left - 1); offer(p, b, b.v + p.pos - toll(z.s)); }
      /* act first, then away from the foes */
      const away = goIn && N ? null : all[0]; if (away && N && !(c.areas.length || risky)); else if (away && N) { const b = left > 1 ? best(here.moves ??= moves(i, here), left - 1, st.attacks, used0 | BIT.RAISE) : NONE, v = b.v - away.d - toll(away.s) - (c.role === "front-liner" ? TABLE.leave * usual(i) * (here.foes.length ? stays(i) : 0) : 0); if ((b.real || risky) && v > now.v + here.pos + 1e-9) offer(here, { ...b, real: true }, v, 0, away.s); } else if (away && left > 1) { const b = best(here.moves, left - 1, st.attacks, used0); offer(here, b, b.v - away.d - toll(away.s), 0, away.s); } }
  }
  if (top && N) st.walked = top.p.state >= 0 || top.end !== null ? 1 : st.walked;
  if (top) { if (top.p.state >= 0) st.walked = 1; if (top.how) put(DO.CHARGE, 0); if (top.p.state >= 0) { putWay(i, top.p.state, top.p.n); if (!leg.there) return; } if (top.how) put(DO.STRIKE, 0, top.p.rush); write(top.b); if (top.end !== null) putWay(i, top.end, 1); return; }
  /* --flying: whoever is left to fight is up in the air, out of his reach, and he has nothing to send there. Running about under it helps nobody: he goes to his friends, or stays by them, shield up ("stay together"). A sharp one always; an ordinary one runs after it all the same half the time */
  if (st.aloft && !fast && !st.walked && foes.length && foes.every(t => overhead(i, t)) && (sharp(i) || new Dice(Math.imul(st.seed, 0x1B873593) ^ Math.imul(st.turns * 8 + i, 0x2D51ED27)).int(2))) { st.walked = 1; if (joins(i, x, y, par)) return; return void write(now); }
  /* nobody to do anything to: held, it tries to get free; else one Stride on, the front-liner first and the others behind it; then whatever is of use with the rest */
  if (fast && escape(i)) return;
  if (!fast && !st.walked && !(N && (!foes.length || pose !== "press" || 3 * st.hp[i] < st.mx[i] && !(goIn && nobodyFitter(i))))) { st.walked = 1; const front = N && goIn ? 0 : frontGap(i), pn = st.pn; if (c.role === "caster") advance(i, front ? front + 5 : 0, GOAL.RANGE, 30); else advance(i, c.role === "healer" && front ? front + 5 : c.role === "skirmisher" ? Math.max(0, front - 15) : 0, GOAL.REACH, 5); if (st.pn > pn) return; }
  write(now);
}
/* is t in the air, higher than his arm and his weapon go wherever he stands? */
const overhead = (i, t) => st.z[t] > 0 && 5 * (st.z[t] - st.sz[i] + 1) > st.card[i].reach;
/* one Stride to within TABLE.close feet of a friend who is up, the nearest; false: he is there, or there is nobody */
function joins(i, x, y, par) {
  const near = (u, v) => { let d = 1e9; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && up(j)) d = Math.min(d, gapTo(i, u, v, j)); return d; }, d0 = near(x, y); if (d0 <= TABLE.close || d0 === 1e9) return false; flood(i, x, y, par, 400); let b = -1, w = d0, n = 0;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s]) continue; const q = s >> 1, u = q % W, v = (q - u) / W, d = Math.max(TABLE.close, near(u, v)); if (d > w || d === w && (b < 0 || dist[s] >= n) || !standable(i, u, v)) continue; b = s; w = d; n = dist[s]; } if (b < 0) return false; putWay(i, b, 1); return leg.used > 0;
}
/* going in: is there no friend up in better shape, who should go first? */
const nobodyFitter = i => { for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && up(j) && 3 * st.hp[j] >= st.mx[j]) return false; return true; };
/* squares a hero doesn't walk on from: in reach of a Reactive Strike it has seen (null: there is none) */
const shy = new Uint8Array(MAXCELLS);
function shunned(i) { let any = false; for (const t of foes) if (st.seen[t] && st.react[t]) any = true; if (!any) return null; for (let q = 0; q < CELLS; q++) shy[q] = watched(i, q % W, Math.floor(q / W)) ? 1 : 0; return shy; }

/* ---- falling back ---- */
/* who fetches whom, as they would share it out between them: the nearest pair first, and so on; the fighter, who has to cover, last. Not one who is held or carries someone already, nor one badly hurt, unless he stands beside him. Out: the friend hero i goes for, or -1 */
function fetches(i, down) {
  const free = [], left = [...down]; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j) && st.bears[j] < 0 && !st.held[j]) free.push(j);
  while (free.length && left.length) { let a = -1, b = -1, w = 1e9; for (let p = 0; p < free.length; p++) for (let q = 0; q < left.length; q++) { const j = free[p], f = left[q], g = gap(j, f); if (!strong(j) || st.rk[f] > st.rk[j] || g > 5 && 3 * st.hp[j] < st.mx[j]) continue; const v = g + (st.card[j].role === "front-liner" ? 10 : 0); if (v < w) { w = v; a = p; b = q; } } if (a < 0) return -1; if (free[a] === i) return left[b]; free.splice(a, 1); left.splice(b, 1); }
  return -1;
}
/* the healer: whom to get on his feet (or, of those up, keep on them) before anyone goes, from where she stands or a Stride away. True when it is written */
function raises(i, down, x, y, par, left) {
  const c = st.card[i]; let b = null; const all = []; for (let f = 0; f < st.n; f++) { const low = st.side[f] === 0 && up(f) && 3 * st.hp[f] < st.mx[f]; if (low || down.includes(f)) all.push([f, low, low ? coming(f, st.x[f], st.y[f]) : lying(f)]); } if (!all.length) return false;
  const kinds = []; for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (a.type === "mend" && !a.size && a.cost <= left && areaReady(i, k)) kinds.push([k, a, meanOf(a.parts)]); } if (!kinds.length) return false;
  const from = (u, v, s, risk, far_ = 0) => { for (const [k, a, n] of kinds) { if (s >= 0 && a.cost >= left) continue; for (const [f, low, d] of all) { if (s >= 0 && f === i) continue; const w = (low ? falls(st.hp[f], d) : 1) - falls(st.hp[f] + n, d) - a.cost * .01 - risk; if (w <= (low ? .3 : N.raises) || b && (w < b.w - 1e-9 || w < b.w + 1e-9 && far_ >= b.far)) continue; caught(i, k, f, u, v); if (caughtIds.length) b = { w, k, f, s, far: far_ }; } } };
  from(x, y, -1, 0); if (!b && !stuck(i) && left > 1) { flood(i, x, y, par, pace(i)); for (let q = 0; q < CELLS; q++) { const s = dist[q * 2] <= dist[q * 2 + 1] ? q * 2 : q * 2 + 1; if (dist[s] === 32767 || !dist[s]) continue; const u = q % W, v = (q - u) / W; if (!standable(i, u, v) || !all.some(([f]) => f !== i && gapTo(i, u, v, f) <= 30)) continue; from(u, v, s, N.ownRisk * falls(st.hp[i], coming(i, u, v)), dist[s]); } }
  if (!b) return false; if (b.s >= 0) { putWay(i, b.s, 1); if (!leg.there) return true; } put(DO.AREA, b.k, b.f); return true;
}
/** A turn of one who is getting out: true when it is written. In order: free itself; the healer gets a fallen friend on his feet, if he is likely to live to use them, or heals one who would hardly get out; whoever is nearest and strong enough picks a fallen one up;
    the fighter stays between while others are still leaving, unless he has been down himself or is under a third of his HP (or it has gone on for four rounds); the rest make for the nearest way out, and leave. false: it fights this turn like any other (there is no way it can reach, or it covers). */
function leaves(i) {
  const c = st.card[i]; if (stuck(i)) return escape(i); const n0 = st.pn; if (!start(i, st.left)) return true; const { x, y, par, left } = me, rises = st.pn > n0, no = () => { if (rises) return true; clearPlan(); return false; };
  const down = []; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && st.out[j] && !st.dead[j] && st.borne[j] < 0) down.push(j); const load = st.bears[i] >= 0;
  if (c.role === "healer" && !load && !rises && raises(i, down, x, y, par, left)) return true;
  if (!load && down.length) { const f = fetches(i, down);
    if (f >= 0) { if (!rises && canLift(i, f)) { put(DO.LIFT, 0, f); return true; }
      flood(i, x, y, par, 3 * pace(i)); let s = -1; for (let v = st.y[f] - 1; v <= st.y[f] + 1; v++) for (let u = st.x[f] - 1; u <= st.x[f] + 1; u++) { if (u < 0 || v < 0 || u >= W || v * W + u >= CELLS || !standable(i, u, v)) continue; const q = v * W + u, z = dist[q * 2] <= dist[q * 2 + 1] ? q * 2 : q * 2 + 1; if (dist[z] < 32767 && (s < 0 || dist[z] < dist[s]) && falls(st.hp[i], coming(i, u, v)) < N.dares) s = z; } if (s >= 0) { if (dist[s] > 0) putWay(i, s, left); if (st.pn > n0) return true; } } }
  if (c.role === "front-liner" && !load && !st.wounded[i] && 3 * st.hp[i] >= st.mx[i] && st.round < P.since + 4) for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && up(j)) return no();
  if (!load && getsOut(i) < N.stands) for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === 0 && up(j)) return no();   /* he won't get away: he covers those who may */
  /* beside one whose Reactive Strike they know: a Step out of its reach first, if there is one, by the square nearest to the way out */
  if (left > 1 && !rises && watched(i, x, y)) { let b = -1, w = 1e9; for (let d = 0; d < 9; d++) { const u = x + d % 3 - 1, v = y + Math.floor(d / 3) - 1; if (d === 4 || pace(i) < 2 || stepCost(i, x, y, u, v, par) !== 1 || !standable(i, u, v) || watched(i, u, v)) continue; const e = wayOut(i, u, v, par); if (e >= 0 && dist[e] < w) { w = dist[e]; b = v * W + u; } } if (b >= 0) { flood(i, x, y, par, 1); putWay(i, dist[b * 2] <= dist[b * 2 + 1] ? b * 2 : b * 2 + 1, 1); return true; } }
  let s = wayOut(i, x, y, par, shunned(i)); if (s < 0 && watched(i, x, y)) s = wayOut(i, x, y, par); if (s < 0) return no();   /* the only way leads past such a one: he fights on, unless he stands in its reach already */ if (dist[s] > 0) putWay(i, s, left); else leg.there = true; if (leg.there && (dist[s] > 0 || left > 0)) put(DO.LEAVE); return st.pn > n0 || no();
}
