/* The simulator's own plain minds, one a side (not the module's file of the same idea, scripts/minds.mjs). THEY ARE STAND-INS: they keep a fight sensible enough to test the rules, and are no picture
   of how these creatures, or real players, would play. Each looks at the state and writes a whole turn as a plan; the engine plays it step by step and asks again when a step has become impossible
   (its target fell, a Strike missed and its Knockdown can't follow), as the module does.
   THE NUMBERS A MONSTER WEIGHS WITH ARE NOT HERE but in brain.table.mjs, by Mind and by Discipline; `useTable` puts another table in their place. What stands below is what the default table gives. A mind knows its own card, how hurt a foe LOOKS, where
   everybody is and who has shown Reactive Strike; without --packet it reads more than it should (leaks.mjs counts it). With --packet `st` holds, while a monster thinks, only what packet.mjs makes of its packet and its notebook. What each does, in order (the README says the same):
     everyone               Stands first when prone (Crawls clear first when someone is in its square). "Nearest" is by the way it has to walk. Fleeing: runs. Restrained: Escapes. Grabbed or immobilized: fights whom it
                            reaches, else Escapes; the healer and the caster Escape first, once. Follows a hit with what the Strike lists (Grab, Knockdown), squeezes whom it holds (Constrict), and stays with it.
     Mindless               walks to the nearest foe and Strikes until its actions are gone, third Strike and all. A fallen hero is a foe like any other; of two as near, the one standing. Uses only follow-ups that are free, and an area
                            power whenever it catches one foe, friends or no.
     Animal (Pack)          the foe the pack hurt last while it is up, else the nearest, a fallen one too; flanks (below). Squeezes a fallen one only while nobody who stands is in its reach.
     Simple                 the foe in front of it (the nearest standing), with its biggest attack every time. Doesn't look for flanks.
     Cunning                the foe most likely to drop: one below half its HP before one that is scratched before a fresh one, less what it costs to get there; flanks; Steps out of the reach of a foe seen to use Reactive Strike; Demoralizes; Trips with a weapon made for it.
     Trained tactician      as Cunning, but its side shares one target, and a healer or caster it can get at without provoking comes first; its whole way keeps clear of a known Reactive Strike when there is such a way.
     every monster above Mindless   when it can't Strike this turn and a friend is still on the way too, stops 30 feet short of the foes instead of arriving alone with nothing left, so they arrive together. With a friend in the
                            fight already, or no way to get on but closer, it goes. Alone, it goes only so far as leaves it two moves for the turn in which it Strikes.
     whoever can shoot      shoots or walks in, whichever is worth more; first makes one move to within the first range increment when that leaves two attacks; takes no shot at -11 or worse while something better is open.
     hero who thinks ahead  (skill "sharp", not the default) Steps out of a known Reactive Strike's reach as Cunning does.
     an area power          when it catches two foes or more and no friend, from where it stands or one Stride away; on a single foe when its likely damage beats the best Strikes the same actions buy.
     a power at one foe     (a spell, a gaze) by its likely worth against the best Strikes the same actions buy, from where it stands or one Stride nearer; Cunning and Tactician keep a limited one from a foe under a quarter of its HP, and Step out of a
                            known Reactive Strike before a spell that would be answered. Heals a friend under half its HP; helps those with a foe within 30 feet. Right after a hit: what only follows a hit, when worth more than the next Strike.
     with three actions     and somebody in reach: names its prey or casts Sure Strike in place of a third Strike. Nobody in reach: a charge that brings it there. Trample over two or more, or one when that is worth more (Mindless: always).
     in place of a third attack, the first of these that is open   keeping a hold, Raising a Shield, Demoralize (Cunning, Trained tactician, and the hero up with the best Intimidation; a foe who shares a language first, the others at -4), Retching, a Push it has just earned; a third Strike when none is.
     front-liner            the nearest foe, if it can get there and still Strike; else ONE Stride toward it and no more, so the others keep up. Flanks.
     skirmisher             the same, but goes up to two Strides for a flank, and never ends more than one Stride (its Speed) nearer to the foes than the nearest front-liner,
                            unless a foe is in its reach already.
     healer                 heals first (below). Goes in only once a front-liner is next to a foe, or at a foe within one Stride of it that is as near to it as to the front-liner; else follows one Stride at a time, behind the front-liner.
     caster                 keeps 30 feet away when it can, casts; with nobody to see it follows one Stride at a time, behind the front-liner.
   With no front-liner up, the first of skirmisher, healer, caster who is up leads in that place.
   Flanks: of the ways to get at a foe it takes one that flanks when that costs no action more, in moves as they are really laid, and leaves the Strike; standing in reach already, it Steps into a flank while that leaves it two Strikes, or in place of a third
   Strike at -10. Otherwise nothing better is open to it, and it takes that third Strike. They don't think of cover.
   A plan never says a target's real AC: the minds guess it from their own level. */
import { dangerOf } from "./layers.mjs";
import { reach } from "./boards/geometry.mjs";
import { rendable, shrugged, leaps, alight, inWater, ranksAt, AIM, AREAS, C, DO, GOAL, MAX, POOLS, STRIKES, coverOf, flanks, flankedAt, backOpen, sheltered, areaReady, armsReach, aims, canDemoralize, canHold, canRaise, caught, cornerOk, escapable, fleesFrom, has, holderOf, stuck, caughtIds, atk, attackNumbers, canHit, canStand, chargeReady, clearPlan, dist, flood, foeGap, gap, gapTo, hitWith, inHand, leg, left as uses, loe, movesTo, oneOk, open, pace, runs, trod, put, putWay, st, standable, stepCost, up } from "./engine.mjs";
import { MODULE, modulesOf, handToHand, shieldLine } from "./modules.mjs";
import { gifted } from "./abilities.mjs";
import { aimCandidates } from "../../scripts/area.mjs";
import { Dice, attackPenalty, canTrip, degreeOf, gapFt, rangePenalty } from "./rules.mjs";
import { BOUND, CELLS, H, MAXCELLS, TRUNK, W } from "./maps.mjs";
import { LADDERS, READS, SQUARES, THIRD, THREATS, tableFrom } from "./brain.table.mjs";
import { INTENT } from "./intents.mjs";
import { act, behindThem, breaks, NATURES_OF } from "./intent.mjs";   /* --natures: what a creature with a written nature is about, and what it does about it */
import { mark } from "./natures/marks.mjs";   /* which picks of a nature are played: counted, never read */
import { bent, err, errs, temperOf } from "./mistakes.mjs";   /* --mistakes: what a creature does wrong, and why */
import { commands, heed, holding } from "./bands.mjs";   /* --bands: a leader's order, and what a member makes of it */
import { climber, onRock } from "./climbing.mjs";   /* what a climb Speed opens to it */
import { onWing, wings } from "./flying.mjs";   /* --flying: what its wings open to it */
import { hero } from "./party.mjs";   /* the real heroes' minds; the heroes written of below are the plain stand-ins of the tests */

const STAND = INTENT.STAND, casts = new Int8Array(POOLS) /* what the plan leaves of each store of spells */, load = new Int8Array(STRIKES), stock = new Int8Array(STRIKES), FAR = 400;

/* ---- the table (brain.table.mjs) ---- */
/* A creature's weights: its Mind's and its Discipline's numbers in one object, made once for each pair. The stand-in heroes always play by the defaults: a Cunning monster's guesses, and of its caution only what a "sharp" one has */
const DEFAULT = tableFrom(), plain = { ...DEFAULT.disciplines.loose, ...DEFAULT.minds.cunning, sharePull: 0, followUps: 0, trips: 0, fallen: 0, spareUnder: 0, wary: 0 }, PLAIN = { ordinary: plain, sharp: { ...plain, spareUnder: DEFAULT.minds.cunning.spareUnder, wary: DEFAULT.minds.cunning.wary } };
const thirdsOf = w => [["thirdPush", 0], ["thirdShield", 1], ["thirdScare", 2], ["thirdRetch", 3]].map(([k, o]) => [w[k], o]).filter(t => t[0] > 0).sort((p, q) => q[0] - p[0] || p[1] - q[1]);
/* a creature with a nature: its Mind's and its Discipline's numbers, and over them its nature's own */
const mixNature = (table, n, row) => { const w = { ...table.minds[n.mind.is], ...table.disciplines[n.discipline.is] }; for (const [k, v] of Object.entries(row)) if (v !== null || !(k in w)) w[k] = v ?? 0; w.thirds = thirdsOf(w); return w; };
const mixNatures = table => Object.fromEntries(Object.entries(NATURES_OF).map(([name, n]) => [name, mixNature(table, n, table.natures[name])]));
/* a nature out of its own file (--natures-all) carries its numbers with it (brain.table.mjs: numbersOf); made when first asked for, once for each table */
const ofFile = (n, last) => { let w = WRITTEN.get(n); if (!w) WRITTEN.set(n, w = { now: mixNature(TABLE, n, n.numbers), last: null }); return last ? w.last ??= lastStand(w.now) : w.now; };
const mix = table => Object.fromEntries(Object.entries(table.minds).map(([m, a]) => [m, Object.fromEntries(Object.entries(table.disciplines).map(([d, b]) => { const w = { ...a, ...b }; w.thirds = [["thirdPush", 0], ["thirdShield", 1], ["thirdScare", 2], ["thirdRetch", 3]].map(([k, o]) => [w[k], o]).filter(t => t[0] > 0).sort((p, q) => q[0] - p[0] || p[1] - q[1]); return [d, w]; }))]));
/* A LAST STAND (N5): cornered, it goes for the nearest with all it has: it waits for nobody, saves nothing up and minds no reaction */
const lastStand = w => ({ ...w, picks: 0, follows: 0, waits: 0, wary: 0, keepsClear: 0, spareUnder: 0, pNear: 1, pSmall: 0, pAlone: 0, pHurt: 0, pShared: 0, pSame: 0, pStung: 0, pPrize: 0 }), each = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)])), atBay = () => { MIXED_LAST = each(MIXED, d => each(d, lastStand)); NATURAL_LAST = each(NATURAL ??= mixNatures(DEFAULT), lastStand); };
let MIXED = mix(DEFAULT), NATURAL = null, MIXED_LAST = null, NATURAL_LAST = null, TABLE = DEFAULT, WRITTEN = new WeakMap(); for (const w of Object.values(PLAIN)) w.thirds = MIXED.cunning.loose.thirds;
const BYHAND = process.env.SIM_LAYERS && !process.env.SIM_NO_BYHAND;
/** The table the monsters play by from now on: what `tableFrom` makes; none: the defaults. */
export function useTable(table = null) { MIXED = table ? mix(table) : mix(DEFAULT); NATURAL = mixNatures(TABLE = table ?? DEFAULT); WRITTEN = new WeakMap(); MIXED_LAST = NATURAL_LAST = null; }
const weigh = i => err.row === null ? weighs(i) : bent(weighs(i), err.row, thirdsOf);
const weighs = i => { const c = st.card[i]; if (st.will !== null) { if (c.nature?.written) return ofFile(c.nature, st.will.intent === STAND); if (st.will.intent === STAND) { if (!NATURAL_LAST) atBay(); return NATURAL_LAST[c.name]; } return (NATURAL ??= mixNatures(DEFAULT))[c.name]; } if (st.mood !== null && st.mood.intent === STAND) { if (!MIXED_LAST) atBay(); return MIXED_LAST[c.mind][c.discipline] ?? MIXED_LAST[c.mind].none; } return c.role ? PLAIN[c.skill] ?? PLAIN.ordinary : MIXED[c.mind][c.discipline] ?? MIXED[c.mind].none; };
/* a toss between what lies within a margin: dice of its own, made of the fight's seed, the turn and what is tossed for, so the fight's own dice are not moved and the same fight tosses the same */
const toss = (i, n, what) => new Dice(Math.imul(st.seed, 0x1B873593) ^ Math.imul(st.turns * 64 + st.left * 8 + what, 0x2D51ED27) ^ i).int(n);

/** What a Strike is worth at a foe `feet` away: its average damage by the chance to hit, a critical hit counted twice. AC is a guess (acBase, acLevel), under --packet made higher by what it remembers of missing this one (acMore). */
/* R5a, in a real place: how much harder to hit a foe looks than the usual guess. A raised shield shows to anyone with a mind: 2. Who reads its foes (READS.minds) also goes by what he wears: mail 2 more, robes 2 less (FIRST GUESSES) */
export const hard = (i, t) => { if (!st.walks || st.card[i].mind === "mindless" || st.card[i].mind === "animal") return 0; const w = !st.card[i].role && READS.minds.includes(st.card[i].mind) ? st.card[t].wears : null; return (st.raised[t] ? 2 : 0) + (w === "mail" ? 2 : w === "robes" ? -2 : 0); };
function worth(i, s, feet, attacks, t) {
  const far = s.ranged ? rangePenalty(feet, s.inc, s.max) : 0; if (far === null) return -1;
  const w = weigh(i), need = w.acBase + w.acLevel * Math.max(0, st.card[i].level) + (st.acMore === null ? 0 : st.acMore[t]) + hard(i, t) - s.bonus - far + (s.volley && feet <= s.volley ? 2 : 0) - attackPenalty(attacks, s.agile) + (st.prone[i] ? 2 : 0), hit = Math.min(.95, Math.max(.05, (21 - need) / 20)), crit = Math.min(.95, Math.max(.05, (11 - need) / 20));
  return s.avg * (hit + crit) / s.cost;
}
/** Would it use this Strike, with `left` of the weapon still there (-1: no limit)? The last one of a weapon it also fights with hand to hand is never thrown away, nor one whose number the data doesn't give. */
const usable = (s, left) => left !== 0 && (!s.kept || (left < 0 ? s.returning : left > 1));
const ready = (i, s) => usable(s, s.pool < 0 ? -1 : st.stock[i * STRIKES + s.pool]);
const reachOf = i => { let m = st.card[i].slips && st.card[i].areas.some(a => !a.size && a.type === "emanation") ? 0 : -1; for (const s of st.card[i].strikes) if (!s.ranged && !s.spell && inHand(i, s)) m = Math.max(m, s.reach); return m; };
const farOf = i => { let m = 0; for (const s of st.card[i].strikes) if (s.ranged && ready(i, s) && inHand(i, s)) m = Math.max(m, s.inc || s.max); return m; };

/* which: 1 melee, 2 ranged, 3 either. A shot at -11 or worse (attack penalty and range together) is none, unless `anyShot` is set: nothing better is open */
let anyShot = false;
/* A spear or javelin thrown past twice its range increment (-4 and worse) is a wasted action to one who could be running in: no monster in a real place throws one (2026-12-30, the night camp: 25 of 37 far javelins). SIM_FAR_THROWS puts them back */
const FAR_THROW = !process.env.SIM_FAR_THROWS;
function best(i, t, x, y, attacks, left, which) {
  const list = st.card[i].strikes, W_ = weigh(i), big = W_.biggest; let b = -1, w = 0;
  for (let k = 0; k < list.length; k++) { const s = list[k]; if (!(which & (s.ranged ? 2 : 1)) || !usable(s, s.pool < 0 ? -1 : stock[s.pool]) || s.armed && st.grip[i] === 2 || s.spell && s.cast !== null && (casts[s.cast] <= 0 || sparing(i, t)) || s.cost + load[k] > left || st.will !== null && st.will.only !== null && !st.will.only(s) || !canHit(i, s, t, x, y)) continue;
    const feet = s.ranged ? gapTo(i, x, y, t) : 0; if (FAR_THROW && st.walks && st.side[i] === 1 && !anyShot && s.ranged && s.thrown && rangePenalty(feet, s.inc, s.max) <= -4) continue; if (s.ranged && !anyShot && attackPenalty(attacks, s.agile) + rangePenalty(feet, s.inc, s.max) <= W_.worstShot) continue;
    const v = worth(i, s, feet, attacks, t) / (1 + load[k]) * (big && !s.ranged ? big * s.avg : 1); if (v > w) { w = v; b = k; } }
  return b;
}
/** ALL A MONSTER KNOWS OF A FOE'S HP: how hurt it looks, as a share: unhurt 1, hurt .75, under half .375, nearly down (under a quarter) .125. One it can't see from where it stands looks unhurt (it hears where that one is, and no more). */
const looks = (i, t) => { const p = st.hp[t] / st.mx[t]; return p >= 1 || !loe(st.x[i], st.y[i], st.sz[i], st.x[t], st.y[t], st.sz[t]) ? 1 : p >= .5 ? .75 : p >= .25 ? .375 : .125; };
/* spareUnder: it keeps what it has only so many of for a foe who isn't nearly down */
const sparing = (i, t) => { const w = weigh(i).spareUnder; return w > 0 && looks(i, t) < w; };
const arm = i => { for (let k = st.card[i].pools.length - 1; k >= 0; k--) casts[k] = st.uses[i * POOLS + k]; load.set(st.load.subarray(i * STRIKES, (i + 1) * STRIKES)); stock.set(st.stock.subarray(i * STRIKES, (i + 1) * STRIKES)); };
/** What a run of Strikes at t from (x, y) is worth with so many actions, the damage it expects: { all, n: how many } in `run`. */
const run = { all: 0, n: 0 };
function runOf(i, t, x, y, left, which) {
  arm(i); run.all = run.n = 0; let attacks = st.attacks;
  while (left > 0) { const k = best(i, t, x, y, attacks, left, which); if (k < 0) break; const s = st.card[i].strikes[k]; left -= s.cost + load[k]; load[k] = s.reload; if (s.thrown && s.pool >= 0) stock[s.pool]--; if (s.spell && s.cast !== null) casts[s.cast]--; run.all += s.cost * worth(i, s, s.ranged ? gapTo(i, x, y, t) : 0, attacks, t); run.n++; attacks++; }
  return run.all;
}
/* wary: does it keep out of a Reactive Strike it has seen? When so many blows (a guess, by its own level) would bring it down */
const avoids = i => { const w = weigh(i); return w.wary * (w.blowBase + w.blowLevel * Math.max(0, st.card[i].level)) >= st.hp[i]; };
/* who Demoralizes: whose table says so (thirdScare); of the heroes the one up with the best Intimidation, the first of two as good */
const bully = i => { const c = st.card[i]; if (!c.role) return true; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && st.card[j].intimidation !== null && (st.card[j].intimidation > c.intimidation || st.card[j].intimidation === c.intimidation && j < i)) return false; return true; };
/* someone it holds whose hold runs out at the end of this turn, or -1 */
const slipping = i => { if (st.holds[i]) for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && st.holdLeft[v * MAX + i] === 1 && up(v) && st.card[i].strikes[st.holdBy[v * MAX + i]]?.grab) return v; return -1; };
/** Something better than a third Strike (`than`: how much it likes that), or for an action left over (0): the highest of the table's that is open. Writes it and returns true. `used`: what this plan has already done with such actions. `earned`: a Push at `t` with Strike `earned` can follow, or -1. */
const used = { shield: false, scare: false, retch: false };
function filler(i, x, y, than = 0, earned = -1, t = -1) {
  const c = st.card[i], w = weigh(i), here = x === st.x[i] && y === st.y[i];
  for (const [v, what] of w.thirds) { if (v <= than) return false;
    if (what === 0) { if (earned >= 0) { put(DO.PUSH, earned, t); return "push"; } }
    else if (what === 1) { if (!used.shield && canRaise(i) && foeGap(i, x, y) <= w.shieldFeet) { used.shield = true; put(DO.RAISE); return true; } }
    else if (what === 2) { if (!used.scare && here && c.intimidation !== null && bully(i)) { let b = -1, d = 1e9; for (let j = 0; j < st.n; j++) if (canDemoralize(i, j) && !st.gave[j] && !has(j, C.FRIGHTENED)) { const g = gap(i, j) + (c.langs.some(l => st.card[j].langs.includes(l)) ? 0 : w.muteFeet);   /* one who understands it first: the others are at -4 */ if (g < d) { d = g; b = j; } } if (b >= 0) { used.scare = true; put(DO.DEMORALIZE, b); return true; } } }
    else if (!used.retch && has(i, C.SICKENED)) { used.retch = true; put(DO.RETCH); return true; } }
  return false;
}
const spare = (i, left, x, y) => { while (left > 0 && st.pn < 10 && filler(i, x, y)) left--; };
/* R3b, in a real place: actions over after a walk that ends short of the foes go to a shot, when it has one; only then to what `spare` knows */
const HUSH = 30, KEEPS = .85;   /* a FIRST GUESS: a Stride and a reach */
const rest = (i, left, x, y) => { if (st.walks && left > 0 && !st.card[i].role) { const f = nearestHit(i, x, y, 2); if (f >= 0) return void strikes(i, f, x, y, left, 2, 0); } spare(i, left, x, y); };
/** Fills what is left of the turn with Strikes at t from (x, y), and with what follows from them. knock: 0 nothing, 1 only what is free, 2 all of it. Returns the actions still left. */
function strikes(i, t, x, y, left, which, knock) {
  const c = st.card[i], W_ = weigh(i); let here = x === st.x[i] && y === st.y[i], attacks = st.attacks, down = st.prone[t] === 1 || !!st.card[t].immune?.has("prone"), squeezed = false; arm(i); anyShot = false;
  if (BYHAND && which === 2 && st.walks && st.side[i] === 1 && gapTo(i, x, y, t) <= 5) which = 3;   /* at one right beside it, it takes the better of hand and bow (2026-12-31: a frightened orc threw javelins at the rogue beside it, its club in hand; a bowstring drawn there invites the blow besides) */
  const slip = here && knock === 2 ? slipping(i) : -1;
  /* it bit at the end of a charge, and thinks again only now: the Grab (or the Knockdown) its bite is listed with comes next, as after any other bite (N8h; only a creature with a nature: without one a fight is what it was) */
  if (st.will !== null && here && knock === 2 && left > 0 && st.pn === 0 && st.lastDo === DO.STRIKE && st.lastHit && st.lastTarget === t && up(t)) { const k = st.lastStrike, s = c.strikes[k]; if (s.grab === 1 && !st.hold[t * MAX + i] && canHold(i, t) && canTrip(c.rank, st.card[t].rank)) { put(DO.GRAB, k, t); return left - 1; } if (s.knock === 1 && !down && canTrip(c.rank, st.card[t].rank)) { put(DO.KNOCKDOWN, k, t); left--; down = true; } }
  while (left > 0 && st.pn < 10) {
    if (slip >= 0 && left === 1) { put(DO.HOLD, st.holdBy[slip * MAX + i], slip); left--; break; }
    if (here && c.constrict && st.holds[i] && !squeezed && (grip(i) >= 0 || W_.fallen > 1 || W_.fallen === 1 && !standing(i, x, y)) && attacks > 0 && left >= c.constrict.cost && st.lastDo !== DO.CONSTRICT) { squeezed = true; put(DO.CONSTRICT); left -= c.constrict.cost; continue; }
    if (attacks >= 2 || st.walks && attacks === 1 && st.thirds && !c.role && c.mind !== "mindless" && c.mind !== "animal" && process.env.SIM_POOR && weakThird(i, t, x, y, attacks, left, which) === 1) {
      /* N11b, a TRIAL (off unless the fight is begun with `thirds`), the owner's rule: "That 3rd action should almost never be used to make a 3rd attack until their + to hit is really good. The 3rd action is almost always a defence or utility action or one that doesn't have a penalty". weak: 0 no (or the rule is off), 1 yes */
      const weak = st.thirds && c.mind !== "mindless" ? weakThird(i, t, x, y, attacks, left, which) : -1;
      const l = st.lastStrike, may = st.pn === 0 && st.lastDo === DO.STRIKE && st.lastHit && st.lastTarget === t && knock === 2 && c.strikes[l].push === 1 && up(t) && canTrip(c.rank, st.card[t].rank), did = filler(i, x, y, weak === 1 ? 0 : W_.third, may ? l : -1, t);
      if (did) { if (weak === 1) st.third[1]++; left--; if (did === "push") break; continue; }
      if (weak === 1 && left === 1 && which & 2 && !st.holds[i] && (c.strikes[best(i, t, x, y, attacks, left, which)]?.ranged ?? true) && shelter(i, t, x, y, here ? st.diag : leg.par, here)) { st.third[2]++; left--; if (st.pk[st.pn - 1] !== DO.COVER) { x = leg.x; y = leg.y; } break; }
      if (weak === 1 && left === 1 && which & 2 && !st.holds[i] && drawBack(i, t, x, y, here ? st.diag : leg.par)) { st.third[2]++; left--; x = leg.x; y = leg.y; break; }
      if (weak === 1 && left === 1 && !st.holds[i] && !stuck(i) && better(i, t, x, y, here ? st.diag : leg.par)) { st.third[2]++; left--; x = leg.x; y = leg.y; break; }
      /* R5b, in a real place: nothing better was found for a weak last blow hand to hand. One with a mind (not a beast) Steps out of their reach rather than swing at -8 or -10 */
      if (st.walks && weak === 1 && left === 1 && !(which & 2) && c.mind !== "animal" && !st.holds[i] && !stuck(i) && backOff(i, x, y, here ? st.diag : leg.par)) { st.third[2]++; left--; x = leg.x; y = leg.y; break; }
      if (weak >= 0) st.third[weak === 1 ? 0 : 3]++; }
    /* N11a, a TRIAL (off unless the fight is begun with `backs`): its third Strike would be at the full penalty; it Steps out of everybody's reach instead, so that whoever wants it must spend an action to come after it */
    if (st.backs && left === 1 && attacks >= 2 && !st.holds[i] && !stuck(i) && wiseOf(c) && backOff(i, x, y, here ? st.diag : leg.par)) { left--; x = leg.x; y = leg.y; st.backed++; break; }
    /* N11b, the owner: "you can move at any point in your 3 actions ... Attack, move, attack". One Strike made, two actions left, and the last would be a weak Strike: a clever one (a hero too) Steps into a flank on its foe first, and strikes from there */
    if (st.thirds && attacks === 1 && left === 2 && !(which & 2) && (c.role || wiseOf(c)) && !st.holds[i] && !stuck(i) && up(t) && flankStep(i, t, x, y, here ? st.diag : leg.par)) { st.third[2]++; left--; x = leg.x; y = leg.y; here = false; continue; }
    /* "Trip" with a weapon that has the trait, when a friend is at the same foe to use it, and it is likelier than not */
    if (attacks === 0 && !down && left >= 2 && here && W_.trips && tripPays(i, t) && !c.strikes.some(s => s.knock) && tripper(i, t) >= 0 && !(st.will !== null && (st.held[t] || flanks(i, x, y, t))) /* N12a: one who is held, or whom it flanks, is off-guard already: the action goes to a blow */ && canTrip(c.rank, st.card[t].rank) && c.athletics >= W_.tripEdge + Math.max(0, c.level) && (st.will !== null && W_.tripsAlone > 0 || helped(i, t))) { mark(i, "ways", "trips them"); put(DO.TRIP, tripper(i, t), t); left--; attacks++; down = true; continue; }
    let k = best(i, t, x, y, attacks, left, which);
    if (k < 0 && which & 2) { anyShot = true; k = best(i, t, x, y, attacks, left, which); if (k >= 0 && nearer(i, t, x, y, c.strikes[k].inc)) { anyShot = false; left--; x = leg.x; y = leg.y; break; } }   /* only a shot at `worstShot` or worse is left: walk nearer, or, when it can't, shoot */
    if (k < 0) break; const s = c.strikes[k]; if (st.segs !== null && !canHit(i, s, t, x, y)) break;   /* a real place: a move toward a shot can end behind a wall, with no line to the foe yet */
    for (; load[k] > 0; load[k]--) { put(DO.RELOAD, k); left--; }
    put(DO.STRIKE, k, t); left -= s.cost; attacks++; load[k] = s.reload; if (s.thrown && s.pool >= 0) stock[s.pool]--; if (s.spell && s.cast !== null) casts[s.cast]--;
    const then = here && knock ? followUp(i, s, t, left) : -1; if (then >= 0) { put(DO.AREA, then, t); left -= c.areas[then].cost; break; }   /* a power that asks for a Strike that has hit: if it misses, it thinks again */
    const may = kind => kind === 2 ? knock > 0 : kind === 1 && knock === 2 && left > 0;
    if (may(s.grab) && !(st.hold[t * MAX + i]) && canHold(i, t)) { put(DO.GRAB, k, t); if (s.grab === 1) left--; break; }   /* what comes next hangs on it: it thinks again */
    if (may(s.knock) && !down && canTrip(c.rank, st.card[t].rank)) { put(DO.KNOCKDOWN, k, t); if (s.knock === 1) left--; down = true; }
    else if (s.push === 2 && knock > 0 && left === 0 && canTrip(c.rank, st.card[t].rank)) put(DO.PUSH, k, t);
  }
  anyShot = false;
  /* nothing it can finish this turn, but a shot to load for the next */
  if (left > 0 && which & 2) { for (let k = 0; k < c.strikes.length; k++) if (load[k] > 0) { for (; load[k] > 0 && left > 0; load[k]--, left--) put(DO.RELOAD, k); break; } }
  if (left > 0 && st.pk[st.pn - 1] !== DO.GRAB) spare(i, left, x, y);
  return left;
}
/* the weapon made to Trip that it has in hand and that reaches t, or -1 */
/** With the layers on, a monster in a real place trips for its friends' sake: only when one of them, up and near enough to strike the one it trips, still has its turn before that one gets up. In round 1 nobody knows yet who acts when: a friend near is enough. */
export const tripPays = (i, t) => { if (!process.env.SIM_LAYERS || !st.walks || st.side[i] !== 1) return true; const o = st.order, near = k => k !== i && st.side[k] === 1 && up(k) && !st.gave[k] && !st.nap[k] && gap(k, t) <= (st.card[k].speed ?? 25) + st.card[k].reach;   /* in its head it holds no numbers of others: 25 feet is its guess */ if (st.round < 2) { for (let k = 0; k < st.n; k++) if (near(k)) return true; return false; } let q = 0; while (q < st.n && o[q] !== i) q++; for (let s = 1; s < st.n; s++) { const k = o[(q + s) % st.n]; if (k === t) return false; if (near(k)) return true; } return false; };
const tripper = (i, t) => st.card[i].strikes.findIndex((s, k) => !s.ranged && s.traits.includes("trip") && inHand(i, s) && gap(i, t, armsReach(i, DO.TRIP, k)) <= armsReach(i, DO.TRIP, k));
/* a foe that stands is in its melee reach from here */
const standing = (i, x, y) => { for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && reaches(i, j, x, y)) return true; return false; };
/** Writes one move from (x, y) toward a place within so many feet of t; false when there is none to make. */
function nearer(i, t, x, y, feet) {
  if (stuck(i) || !feet || st.prone[i] && !(st.pn && (st.pk[0] === DO.STAND || st.pk[0] === DO.CRAWL))) return false; const to = flood(i, x, y, x === st.x[i] && y === st.y[i] ? st.diag : leg.par, FAR, GOAL.RANGE, t, feet); if (to < 0 || dist[to] === 0) return false; putWay(i, to, 1); return leg.used > 0;
}
/** Shoots at t from (x, y). Beyond the first range increment of the shot it would take it first makes one move nearer when that brings it within it and leaves two attacks, or when the shots left are worth more from there. */
function shoot(i, t, x, y, left) {
  arm(i); anyShot = true; const k = best(i, t, x, y, st.attacks, left, 2); anyShot = false; const s = k < 0 ? null : st.card[i].strikes[k]; let moved = false;
  if (st.squares && left === 3 && !st.holds[i] && !stuck(i) && perch(i, t, x, y, s)) { x = leg.x; y = leg.y; left--; moved = true; }   /* N10c, a trial: a better place to shoot from, one Stride off, for its third and worst shot */
  if (!moved && s?.inc && left > 1 && gapTo(i, x, y, t) > s.inc) { const now = runOf(i, t, x, y, left, 2), pn = st.pn, pathN = st.pathN, par = leg.par;
    if (nearer(i, t, x, y, s.inc)) { const then = runOf(i, t, leg.x, leg.y, left - 1, 2); if (leg.there && run.n >= weigh(i).shotsLeft || then > now) { x = leg.x; y = leg.y; left--; } else { st.pn = pn; st.pathN = pathN; leg.par = par; } } }
  strikes(i, t, x, y, left, 2, 0);
}
/** The foe it can hit from (x, y) with a melee (1) or ranged (2) Strike and that is nearest (as near: one that stands before one that lies), or -1. */
function nearestHit(i, x, y, which) {
  if (err.t >= 0 && canStrike(i, err.t, x, y, which)) return err.t; let b = -1, d = 1e9;
  /* R5c, in a real place, for a shot by one with a mind: not simply the nearest (the one in front, behind the shield). The one its nature is after, when it can be shot from here; else the one a shot is worth most at (range, a raised shield, what it remembers of missing), the nearer of equals */
  if (st.walks && which === 2 && !st.card[i].role && st.card[i].mind !== "mindless" && st.card[i].mind !== "animal") { const aim = st.will?.aim ?? -1, of = j => { const g = gapTo(i, x, y, j); let w = 0; for (const s of st.card[i].strikes) if (s.ranged && ready(i, s) && inHand(i, s) && canHit(i, s, j, x, y)) w = Math.max(w, worth(i, s, g, st.attacks, j)); return w; }, mine = aim >= 0 && st.side[aim] !== st.side[i] && !st.gave[aim] && canStrike(i, aim, x, y, 2) ? of(aim) : 0; let v = 0;
    for (let j = 0; j < st.n; j++) { if (!aims(i, j) || !up(j)) continue; const g = gapTo(i, x, y, j); let w = 0; for (const s of st.card[i].strikes) if (s.ranged && ready(i, s) && inHand(i, s) && canHit(i, s, j, x, y)) w = Math.max(w, worth(i, s, g, st.attacks, j)); if (w > v + 1e-9 || w > 0 && Math.abs(w - v) <= 1e-9 && g < d) { v = w; b = j; d = g; } } if (mine > 0 && mine >= KEEPS * v) return aim; /* the one its nature is after, unless another is plainly the better mark */ if (b >= 0) return b; d = 1e9; } for (let j = 0; j < st.n; j++) { if (!aims(i, j)) continue; const g = gapTo(i, x, y, j) + (up(j) ? 0 : 1); if (g >= d) continue;
    for (const s of st.card[i].strikes) if (which & (s.ranged ? 2 : 1) && ready(i, s) && inHand(i, s) && (s.ranged || !s.spell) && canHit(i, s, j, x, y)) { b = j; d = g; break; } }
  return b;
}
const canStrike = (i, t, x, y, which) => up(t) && st.card[i].strikes.some(s => which & (s.ranged ? 2 : 1) && ready(i, s) && inHand(i, s) && (s.ranged || !s.spell) && canHit(i, s, t, x, y));
/** Can't get to anyone: the place it can get to that is nearest to a foe, or -1 when it stands as near as it gets. Call right after a flood that found nothing. */
function closest(i, x0, y0) {
  let b = -1, d = foeGap(i, x0, y0), c = 0;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] === 0) continue; const q = s >> 1, x = q % W, y = (q - x) / W; if (!standable(i, x, y)) continue; const g = foeGap(i, x, y); if (g < d || (g === d && b >= 0 && dist[s] < c)) { b = s; d = g; c = dist[s]; } }
  return b;
}
/** Up off the floor. Someone in its square ("Prone and Incapacitated Creatures") means a Crawl to a free square next to it first. Writes the steps and leaves where it is then in
    `leg` (par -1: it has to stay down). Returns the actions left. */
function rise(i, left) {
  leg.x = st.x[i]; leg.y = st.y[i]; leg.par = st.diag; if (stuck(i)) { leg.par = -1; return left; } if (canStand(i)) { put(DO.STAND); return left - 1; }
  for (let d = 0; d < 9; d++) { const x = st.x[i] + d % 3 - 1, y = st.y[i] + Math.floor(d / 3) - 1; if (d === 4 || pace(i) < 2 || stepCost(i, st.x[i], st.y[i], x, y, st.diag) !== 1 || !standable(i, x, y) || !empty(i, x, y)) continue;
    put(DO.CRAWL, x, y); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = st.y[i] * W + st.x[i]; st.path[st.pathN++] = y * W + x; leg.x = x; leg.y = y; if (x !== st.x[i] && y !== st.y[i]) leg.par = 1 - leg.par;
    if (left > 1) put(DO.STAND); return Math.max(0, left - 2); }
  leg.par = -1; return left;
}
function empty(i, x, y) { const n = st.sz[i]; for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { const f = st.low[v * W + u]; if (f >= 0 && f !== i) return false; } return true; }
/** Where i starts from this turn, once up: { x, y, par, left } in `me`; false when the turn is used up (it had to stay down and hit whom it could, or getting up took it all). */
export const me = { x: 0, y: 0, par: 0, left: 0 };
export function start(i, left) {
  me.x = st.x[i]; me.y = st.y[i]; me.par = st.diag; me.left = left; if (!st.prone[i]) return true;
  me.left = left = rise(i, left); if (!left) return false;
  if (leg.par < 0) { let w = 1, f = nearestHit(i, me.x, me.y, 1); if (f < 0) f = nearestHit(i, me.x, me.y, w = 2); if (f >= 0) strikes(i, f, me.x, me.y, left, w, 0); return false; }
  me.x = leg.x; me.y = leg.y; me.par = leg.par; return true;
}

/** Takes back what was planned since then, and no more: `clearPlan` would take the Stand or the Crawl a turn begins with too, and leave a prone creature Striding (what stopped seeds 2736, 7462, 8130, 17658, 50824 and 58275 with every setting on). */
const back = (pn, pathN) => { st.pn = pn; st.pathN = pathN; };

/* ---- walking and Striking ---- */
/* a friend of i who is up has a foe in its reach, so there may be a flank to find (saves looking for one) */
function helped(i, on = -1) { for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && st.card[j].reach) for (let t = 0; t < st.n; t++) if (st.side[t] !== st.side[i] && up(t) && (on < 0 || on === t) && st.card[t].flankable && gap(j, t, st.card[j].reach) <= st.card[j].reach) return true; return false; }
/** Melee when in reach; from farther off whichever is worth more, its shots or a walk and a blow (shots = false: never shoots while it has a melee Strike). Starts from `me`. want: the foe it is after. dash: up to two Strides for a flank.
    team: a hero, who goes in only if it can still Strike, and else takes one Stride; back: no nearer to the foes than this (st.back). */
function fighter(i, { want = -1, shots = true, knock = 0, flank = true, dash = false, team = false, back = 0, wait = false } = {}) {
  const c = st.card[i], W_ = weigh(i), reach = reachOf(i), far = farOf(i), most = pace(i); if (reach < 0) return shooter(i, far);
  if (st.holds[i]) { const v = grip(i); if (v >= 0) { want = v; flank = false; } }   /* it stays with whom it holds */
  let { x, y, left, par } = me, t = -1, to = -1, steps = 99; const known = W_.keepsClear && avoids(i) ? dreaded(i) : bladed(i);
  /* steps: how many moves the way takes as they are really laid. A tactician looks for a way that sets off no known Reactive Strike first */
  const find = () => { st.back = back; t = to = -1; if (want >= 0 && up(want)) { if (known) { st.shun = known; to = flood(i, x, y, par, FAR, GOAL.REACH, want, reach); st.shun = null; if (to >= 0 && movesTo(i, to) >= left) to = -1; } if (to < 0) to = flood(i, x, y, par, FAR, GOAL.REACH, want, reach); if (to >= 0) t = want; } if (to < 0) to = flood(i, x, y, par, FAR, GOAL.REACH, -1, reach); st.back = 0; steps = to < 0 ? 99 : movesTo(i, to); };
  find();
  /* a foe that has shown Reactive Strike has it in reach: a Step out first, or it stays and fights whom it can */
  if (to >= 0 && dist[to] > 1 && avoids(i) && left > 1 && watched(i, x, y)) { const x0 = x, y0 = y, par0 = par, pn = st.pn, pathN = st.pathN, q = stepOut(i, x, y, par, to); if (q) { x = q.x; y = q.y; par = q.par; left--; find(); }
    if (!q || steps >= left) { const f = nearestHit(i, x0, y0, 1); if (f >= 0) { if (q) { st.pn = pn; st.pathN = pathN; left++; x = x0; y = y0; leg.par = par0; } return void strikes(i, f, x, y, left, 1, knock); } } }
  /* N10f, a trial: one aware of flanking begins its turn flanked, with a foe in reach and all its actions: a Step to where it isn't, for its third and worst blow. With fewer actions the blow is worth more, and it stays */
  if (st.squares && to >= 0 && steps === 0 && left >= SQUARES.stepWith && !st.holds[i] && !team && wiseOf(c) && flankedAt(i, x, y)) { const q = stepClear(i, t, x, y, par); if (q) { x = q.x; y = q.y; par = q.par; left--; find(); flank = false; } }
  let flanking = false;
  if (flank && steps < left + (st.attacks > 1 ? 1 : 0) && helped(i)) {
    /* squares it may walk for a flank: as many Strides as it takes anyway; from where it stands, a Step */
    const room = dash && left > 1 ? most * Math.max(left - 1, steps) : steps > 0 ? most * steps : left > 2 || st.attacks > 1 && !agile(i) ? 1 : 0;
    st.back = back; st.shun = known; const f = flood(i, x, y, par, room, GOAL.FLANK, t, reach); st.back = 0; st.shun = null;
    /* only with a Strike left once it is there, and (but for the skirmisher) for no move more; a Step in place of a third Strike is the one exception. `to` is looked for again, because this search has written over its way */
    if (f >= 0) { const n = movesTo(i, f); if (n < left && (dash || n <= Math.max(1, steps)) || steps === 0 && left === 1 && n === 1) { to = f; steps = n; flanking = true; } } if (!flanking) find();
  }
  if (st.squares && to >= 0 && steps > 0 && steps < left && !st.holds[i] && !team) { const b = compare(i, t, x, y, par, most * steps, steps, to, known); if (b >= 0) { to = b; flanking = flanking || t >= 0 && flanks(i, (b >> 1) % W, ((b >> 1) - (b >> 1) % W) / W, t); } }
  const near = to >= 0 && (steps < left || flanking);
  /* with both kinds of Strike: shooting from here (or one move nearer) against walking in, by the damage each expects; as good: it shoots */
  if (shots && far && (!near || steps > 0 && !st.holds[i])) { const f = nearestHit(i, x, y, 2);
    if (f >= 0) { let go = !near; if (near) { const a = runOf(i, f, x, y, left, 2), q = to >> 1, u = q % W, v = (q - u) / W, g = t >= 0 && reaches(i, t, u, v) ? t : nearestHit(i, u, v, 1); go = g < 0 || a * W_.shotPull >= runOf(i, g, u, v, left - steps, 1); mark(i, "shoots"); } if (go) return shoot(i, f, x, y, left); } }
  if (team && !near) { leg.used = 0; leg.x = x; leg.y = y; if (to >= 0 && !back) putWay(i, to, 1); else advance(i, back); return spare(i, left - leg.used, leg.x, leg.y); }
  if (wait && to >= 0 && !near && friendsComing(i)) {   /* nothing to gain by arriving now: up to 30 feet from the nearest foe (less for the slow, who couldn't Strike from there next turn), and no nearer */
    const keep = Math.min(W_.keepOff, W_.keepMoves * c.speed + reach); if (foeGap(i, x, y) > keep) { putWay(i, to, left, (u, v) => foeGap(i, u, v) >= keep); if (leg.used) return rest(i, left - leg.used, leg.x, leg.y); } }
  if (st.squares && to >= 0 && !near && steps < 99 && !team && !st.holds[i] && !back) { if (halt(i, t, x, y, par, left, to, most, reach)) return spare(i, left - leg.used, leg.x, leg.y); find(); }
  /* alone: no farther than leaves it two moves for the turn in which it Strikes; the actions over go to what `spare` knows, or to waiting */
  if (wait && to >= 0 && !near && steps < 99 && steps - W_.arriveWith < left && alone(i)) { leg.used = 0; leg.x = x; leg.y = y; if (steps > W_.arriveWith) putWay(i, to, steps - W_.arriveWith); return spare(i, left - leg.used, leg.x, leg.y); }
  /* R3c, in a real place: it can Strike nobody this turn. One with a mind doesn't spend the whole turn running into their reach to stand there with nothing left: it stops a Stride short of them (keepOff) and shoots if it can. Animals and the mindless run on */
  if (st.walks && to >= 0 && !near && steps < 99 && !team && !st.holds[i] && !back && c.mind !== "mindless" && c.mind !== "animal") { const pn = st.pn, pathN = st.pathN; putWay(i, to, left, (u, v) => foeGap(i, u, v) >= W_.keepOff); if (leg.used) return rest(i, left - leg.used, leg.x, leg.y); st.pn = pn; st.pathN = pathN; if (foeGap(i, x, y) >= W_.keepOff / 2 && nearestHit(i, x, y, 2) >= 0) return rest(i, left, x, y); find(); }
  if (to < 0) { to = closest(i, x, y);
    if (to < 0) { if (st.maul || team || st.will !== null && W_.spares) return spare(i, left, x, y); st.maul = 1; find(); if (to < 0) return spare(i, left, x, y); } }   /* no way nearer to anyone standing: the fallen */
  if (dist[to] > 0) {
    putWay(i, to, left); if (!leg.used) { const f = nearestHit(i, x, y, 1); if (f >= 0) strikes(i, f, x, y, left, 1, knock); else spare(i, left, x, y); return; }   /* the way is there but friends stand all along it: whoever is in reach will do */
    left -= leg.used; x = leg.x; y = leg.y; if (!left) return; if (!leg.there) return spare(i, left, x, y); }
  if (t < 0 || !reaches(i, t, x, y)) t = flanking ? flanked(i, x, y) : nearestHit(i, x, y, 1); if (t >= 0) strikes(i, t, x, y, left, 1, knock); else spare(i, left, x, y);
}
/* N10a, a trial: the squares it could strike t (or anybody, t < 0) from for as many moves as the nearest takes, each weighed (SQUARES); the best, or the nearest (`was`) unless another beats it by the margin. Leaves the flood that holds the way there. -1: nothing to compare */
function compare(i, t, x, y, par, room, steps, was, known) {
  const c = st.card[i], k = SQUARES.minds[c.mind] ?? 0, wise = wiseOf(c); if (!k) return -1; const pick = shun => { st.shun = shun; flood(i, x, y, par, room); st.shun = null; const l = [];
    for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] <= 0 || dist[s] > room) continue; const q = s >> 1, u = q % W, v = (q - u) / W; if (!standable(i, u, v) || !(t >= 0 ? reaches(i, t, u, v) : nearestHit(i, u, v, 1) >= 0)) continue; const f = t >= 0 ? t : nearestHit(i, u, v, 1); let exposed = 0, shots = 0;
      for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || j === f || !up(j) || st.gave[j]) continue; const r = st.card[j].reach; if (r && gapTo(i, u, v, j, r) <= r) exposed++; else if (st.card[j].strikes.some(z => z.ranged) && open(u + st.sz[i] / 2, v + st.sz[i] / 2, st.x[j] + st.sz[j] / 2, st.y[j] + st.sz[j] / 2)) shots += coverOf(i, u, v, j) ? .5 : 1; }
      const flank = flanks(i, u, v, f) ? 1 : 0, flanked = wise && exposed > 0 && flankedAt(i, u, v) ? 1 : 0, back = wise && !flanked && backOpen(i, u, v, SQUARES.stride) ? 1 : 0; l.push({ s, u, v, flank, flanked, back, exposed, shots, walk: dist[s], score: k * (SQUARES.flank * flank - SQUARES.flanked * flanked - SQUARES.back * back - SQUARES.exposed * exposed - SQUARES.shots * shots) - SQUARES.walk * dist[s] }); }
    return l; };
  let l = pick(known); if (!l.some(e => e.s === was) && known) l = pick(null); const old = l.find(e => e.s === was); if (!old) return -1; l.sort((a, b) => b.score - a.score || a.s - b.s);
  let best = old; for (const e of l) { if (e.score < old.score + SQUARES.margin) break; if (e === old || movesTo(i, e.s) <= steps) { best = e; break; } }
  if (st.sqLog) st.sqLog.push({ i, t, from: [x, y], squares: l.slice(0, 12).map(({ s, ...e }) => e), old: { u: old.u, v: old.v, score: old.score }, pick: { u: best.u, v: best.v, score: best.score }, turn: st.turns }); return best.s;
}
/* N10b, a trial: it can reach nobody this turn. Of the squares it can get to, the best to end on (SQUARES), unless that is where it would have ended anyway or beats that by less than the margin. True: the way there is laid (leg) */
function halt(i, t, x, y, par, left, to, most, reach) {
  const c = st.card[i], k = SQUARES.minds[c.mind] ?? 0; if (!k) return false; const pn = st.pn, pathN = st.pathN; putWay(i, to, left); const ox = leg.x, oy = leg.y, used = leg.used; st.pn = pn; st.pathN = pathN; if (!used) return false;
  let f = t; if (f < 0) { let d = 1e9; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && !st.gave[j] && gap(i, j) < d) { d = gap(i, j); f = j; } } if (f < 0) return false;
  flood(i, x, y, par, most * left); const l = [];
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] <= 0 || dist[s] > most * left) continue; const q = s >> 1, u = q % W, v = (q - u) / W; if (!standable(i, u, v)) continue; const g = gapTo(i, u, v, f), next = g <= c.speed + reach ? 1 : g <= 2 * c.speed + reach ? .5 : 0, inReach = [], inStride = []; let shots = 0;
    for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j) || st.gave[j]) continue; const r = st.card[j].reach, d = r ? gapTo(i, u, v, j, r) : 1e9; if (d <= r) inReach.push(j); else if (d <= SQUARES.stride + r) inStride.push(j); if (st.card[j].strikes.some(z => z.ranged) && d > r && open(u + st.sz[i] / 2, v + st.sz[i] / 2, st.x[j] + st.sz[j] / 2, st.y[j] + st.sz[j] / 2)) shots += coverOf(i, u, v, j) ? .5 : 1; }
    const flanked = wiseOf(c) && inReach.length > 1 && flankedAt(i, u, v) ? 1 : 0, back = wiseOf(c) && !flanked && inReach.length > 0 && backOpen(i, u, v, SQUARES.stride) ? 1 : 0; l.push({ s, u, v, next, inReach, inStride, flanked, back, shots, gap: g, score: k * (SQUARES.next * next - SQUARES.flanked * flanked - SQUARES.back * back - SQUARES.exposed * inReach.length - SQUARES.charge * inStride.length - SQUARES.shots * shots) - SQUARES.far * g / 5 }); }
  const old = l.find(e => e.u === ox && e.v === oy); if (!old) return false; l.sort((a, b) => b.score - a.score || a.s - b.s); let best = old; for (const e of l) { if (e.score < old.score + SQUARES.margin) break; if (e.u === ox && e.v === oy) break; if (movesTo(i, e.s) <= left) { best = e; break; } }
  if (st.sqLog) st.sqLog.push({ kind: "stop", i, t: f, from: [x, y], left, n: l.length, old: (({ s, ...e }) => e)(old), pick: (({ s, ...e }) => e)(best), turn: st.turns }); if (best === old) return false;
  putWay(i, best.s, left); return leg.used > 0;
}
/* N10c, a trial: the shooter's square. Of the squares one Stride off from which it can still shoot t, the best to shoot from (SQUARES: who reaches it there, who gets to it with one Stride, who has a line on it and whether there is cover), when that beats where it stands by `perch`: the move costs it its third shot. True: the way is laid (leg) */
const CLEAR = 1;   /* a FIRST GUESS: as bad as standing in one foe's reach */
function perch(i, t, x, y, shot) {
  /* A goblin will wriggle past a body in the way. It counts the cost in range too.
     It expects a raised shield to give as much protection as ordinary cover. */
  const wriggle = process.env.SIM_LAYERS && !process.env.SIM_NO_WRIGGLE && st.walks && st.side[i] === 1 &&
    st.card[i].traits?.includes("goblin") && shot?.inc && !shot.thrown && !shot.spell;
  const c = st.card[i], k = SQUARES.minds[c.mind] ?? 0; if (!k) return false; const at = (u, v, walk) => { const inReach = [], inStride = []; let shots = 0;
    for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j) || st.gave[j]) continue; const r = st.card[j].reach, d = r ? gapTo(i, u, v, j, r) : 1e9; if (d <= r) inReach.push(j); else if (d <= SQUARES.stride + r) inStride.push(j); if (st.card[j].strikes.some(z => z.ranged) && d > r && open(u + st.sz[i] / 2, v + st.sz[i] / 2, st.x[j] + st.sz[j] / 2, st.y[j] + st.sz[j] / 2)) shots += coverOf(i, u, v, j) ? .5 : 1; }
    const flanked = wiseOf(c) && inReach.length > 1 && flankedAt(i, u, v) ? 1 : 0;
    const cover = st.walks && !process.env.SIM_NO_CLEAR ? coverOf(i, u, v, t) : 0;
    let walled = cover >= 2 ? CLEAR : 0;   /* in a real place: its own mark sits behind cover from here (2026-12-30: half the camp's shots went at heroes behind the camp's own crates; +2 to hit all round would make that camp win 44 fights in 100 instead of 20) */
    if (wriggle) {
      const range = rangePenalty(gapTo(i, u, v, t), shot.inc, shot.max);
      walled = range === null ? Infinity : (st.raised[t] ? 0 : cover) - range;
    }
    return { u, v, inReach, inStride, flanked, shots, walk, walled, score: k * (-SQUARES.flanked * flanked - SQUARES.exposed * inReach.length - SQUARES.charge * inStride.length - SQUARES.shots * shots - walled) - SQUARES.walk * walk }; };
  const old = at(x, y, 0); if (old.score > -SQUARES.perch) return false; const par = leg.par; flood(i, x, y, st.diag, pace(i)); let best = null, bs = -1;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] <= 0 || dist[s] > pace(i)) continue; const q = s >> 1, u = q % W, v = (q - u) / W; if (!standable(i, u, v) || !canStrike(i, t, u, v, 2)) continue; const e = at(u, v, dist[s]); if (!best || e.score > best.score) { best = e; bs = s; } }
  const go = !!best && best.score >= old.score + SQUARES.perch; if (st.sqLog) st.sqLog.push({ kind: "shot", i, t, from: [x, y], old, pick: go ? best : old, turn: st.turns }); if (!go) { leg.par = par; return false; }
  const pn = st.pn, pathN = st.pathN; putWay(i, bs, 1); if (!leg.used || !leg.there) { st.pn = pn; st.pathN = pathN; leg.par = par; return false; } return true;
}
/* N10f: the Step out of a flank. Of the squares a Step away where it isn't flanked and still has a foe in reach: the one with its own foe in reach, the fewest others, its back covered. Lays the Step, or null */
function stepClear(i, t, x, y, par) {
  if (pace(i) < 2) return null; let b = null, w = -1e9; for (let d = 0; d < 9; d++) { if (d === 4) continue; const u = x + d % 3 - 1, v = y + Math.floor(d / 3) - 1; if (stepCost(i, x, y, u, v, par) !== 1 || !standable(i, u, v) || watched(i, u, v) || flankedAt(i, u, v)) continue; const own = t >= 0 && reaches(i, t, u, v); if (!own && nearestHit(i, u, v, 1) < 0) continue;
    let exposed = 0; for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j) || st.gave[j]) continue; const r = st.card[j].reach; if (r && gapTo(i, u, v, j, r) <= r) exposed++; } const g = (own ? 1 : 0) - SQUARES.exposed * exposed - (backOpen(i, u, v, SQUARES.stride) ? SQUARES.back : 0) + (flanks(i, u, v, own ? t : nearestHit(i, u, v, 1)) ? SQUARES.flank : 0); if (g > w) { w = g; b = { x: u, y: v, par: u !== x && v !== y ? 1 - par : par }; } }
  if (st.sqLog) st.sqLog.push({ kind: "step", i, t, from: [x, y], old: { u: x, v: y }, pick: b ? { u: b.x, v: b.y } : { u: x, v: y }, turn: st.turns });
  if (b) { put(DO.STEP, b.x, b.y); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = y * W + x; st.path[st.pathN++] = b.y * W + b.x; leg.par = b.par; } return b;
}
/* N11a: a Step from (x, y) to a square no foe on its feet has in melee reach (N12a: or fewer foes than here, when none is free), when one has (x, y) in reach now; of several the one with most friends within 10 feet, then the farthest from the foes. Sets leg. */
function backOff(i, x, y, par) {
  if (pace(i) < 2) return false; const reached = (u, v) => { let n = 0; for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j) || st.gave[j] || st.nap[j] === 1) continue; const r = st.card[j].reach; if (r && gapTo(i, u, v, j, r) <= r) n++; } return n; }, now = reached(x, y); if (!now) return false;
  let b = null, w = -1e9; for (let d = 0; d < 9; d++) { if (d === 4) continue; const u = x + d % 3 - 1, v = y + Math.floor(d / 3) - 1; const r = reached(u, v); if (stepCost(i, x, y, u, v, par) !== 1 || !standable(i, u, v) || r >= now) continue; let pals = 0; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && gapFt(u, v, st.sz[i], st.x[j], st.y[j], st.sz[j]) <= 10) pals++; const g = pals + foeGap(i, u, v) / 100 - 10 * r /* N12a: out of every reach if it can, else into fewer */; if (g > w) { w = g; b = { x: u, y: v, par: u !== x && v !== y ? 1 - par : par }; } }
  if (!b) return false; put(DO.STEP, b.x, b.y); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = y * W + x; st.path[st.pathN++] = b.y * W + b.x; leg.par = b.par; leg.x = b.x; leg.y = b.y; return true;
}
/* N11b: is the Strike it would make now, at this attack penalty, a weak one: one that hits less than half the time (THIRD.good) against the AC it guesses (never the target's own)? 1 yes, 0 no, -1 no Strike is open */
function weakThird(i, t, x, y, attacks, left, which) {
  let k = best(i, t, x, y, attacks, left, which); if (k < 0 && st.walks && which & 2) { const was = anyShot; anyShot = true; k = best(i, t, x, y, attacks, left, which); anyShot = was; }   /* a shot so poor that it is only taken for want of a better one is the weakest of all (2026-12-30: until then it slipped past this rule, and the far lookout shot three times every turn) */
  if (k < 0) return -1; const s = st.card[i].strikes[k], feet = s.ranged ? gapTo(i, x, y, t) : 0, far = s.ranged ? rangePenalty(feet, s.inc, s.max) ?? 0 : 0, w = weigh(i);
  const need = w.acBase + w.acLevel * Math.max(0, st.card[i].level) + (st.acMore === null ? 0 : st.acMore[t]) + hard(i, t) - s.bonus - far + (s.volley && feet <= s.volley ? 2 : 0) - attackPenalty(attacks, s.agile) + (st.prone[i] ? 2 : 0); return (21 - need) / 20 < (attacks >= 2 ? THIRD.good : POOR) ? 1 : 0;
}
/* A TRIAL, OFF (env SIM_POOR turns it on): measured 2026-12-30 in the goblin camp, it made the goblins no more dangerous (20.5% to 17.8% of fights won, inside the luck). In a real place the same holds for a SECOND Strike that will hardly ever land (under POOR, a FIRST GUESS; 2026-12-30: in the goblin camp 31 of 59 goblin Strikes were at a penalty and 4 of them hit): something better instead, as for a weak third. Not a hero, not the mindless. */
const POOR = .3;
/* N11b: a better square a Step away for its last action, in place of a weak Strike. One whose nature says it strikes and slips back (the sneaky and the cowardly, the owner's pick): out of every foe's reach, always. A clever one (a hero too), for a reason: out of a flank; into a flank on its foe; out of every reach when it is under half its health or two foes have it in reach, unless its blood is up or it charges in. Sets leg. */
function better(i, t, x, y, par) {
  const c = st.card[i], n = c.nature; if (n?.fights?.is.slipsBack) return backOff(i, x, y, par); if (!c.role && !wiseOf(c)) return false; let b = null;
  if (flankedAt(i, x, y)) b = stepClear(i, t, x, y, par);
  if (b) { leg.par = b.par; leg.x = b.x; leg.y = b.y; return true; } if (flankStep(i, t, x, y, par)) return true;
  if (c.role || n?.picks?.temper === "wild" || n?.fights?.is.rush) return false; let reach = 0; for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j) || st.gave[j] || st.nap[j] === 1) continue; const r = st.card[j].reach; if (r && gapTo(i, x, y, j, r) <= r) reach++; }
  return (reach >= 2 || st.hp[i] * 2 < st.mx[i]) && backOff(i, x, y, par);
}
/* N11c: a shooter's last action in place of a weak shot. A foe has it in reach: a Step out of every reach. It stands in cover from somebody: Take Cover. Else one Stride to the square from which it can still shoot t, no foe reaches it, and it has cover from the most foes (more than here); the nearest of several. Sets leg when it moves. */
const planned = kind => { for (let k = 0; k < st.pn; k++) if (st.pk[k] === kind) return true; return false; };   /* the cover it took last turn is over once this turn's shots are made: it has to be taken again (2026-12-30: until then every archer who stayed put wasted each second last action on a shot at -10) */
/* After shooting, make them chase it. Only leave for more than a Step of extra room
   from the nearest foe. Keep the mark within the first increment, or no farther
   away if already beyond it. Of equal escapes the shorter walk wins. */
function scatter(i, t, x, y, par) {
  if (st.will?.post || st.prone[i] || stuck(i) || !st.pn || st.pk[st.pn - 1] !== DO.STRIKE) return false;
  const s = st.card[i].strikes[st.pa[st.pn - 1]], near = foeGap(i, x, y);
  if (!s.ranged || !s.inc || s.thrown || s.spell || near <= 5 || near >= s.inc || watched(i, x, y)) return false;
  const far = Math.max(s.inc, gapTo(i, x, y, t));
  const speed = pace(i);
  flood(i, x, y, par, speed);
  let to = -1, best = near + 5;
  for (let z = 0; z < CELLS * 2; z++) {
    if (!dist[z] || dist[z] > speed) continue;
    const q = z >> 1, u = q % W, v = (q - u) / W, score = foeGap(i, u, v) - dist[z] / 10;
    if (score <= best || gapTo(i, u, v, t) > far || !standable(i, u, v) || !canHit(i, s, t, u, v)) continue;
    to = z; best = score;
  }
  if (to < 0) return false;
  putWay(i, to, 1); return leg.used > 0;
}
function shelter(i, t, x, y, par, here) {
  if (process.env.SIM_LAYERS && !process.env.SIM_NO_HARE && st.walks && here && st.side[i] === 1 && st.card[i].traits?.includes("goblin") && scatter(i, t, x, y, par)) return true;
  let reach = 0; for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j) || st.gave[j] || st.nap[j] === 1) continue; const r = st.card[j].reach; if (r && gapTo(i, x, y, j, r) <= r) reach++; }
  if (reach) return !stuck(i) && backOff(i, x, y, par); const now = sheltered(i, x, y); if (now && here && (!st.took[i] || planned(DO.STRIKE))) { put(DO.COVER); return true; } if (stuck(i) || st.prone[i]) return false;
  const p0 = leg.par; flood(i, x, y, par, pace(i)); let b = -1, w = now, d = 0;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] <= 0 || dist[s] > pace(i)) continue; const q = s >> 1, u = q % W, v = (q - u) / W; if (!standable(i, u, v) || watched(i, u, v) || !canStrike(i, t, u, v, 2)) continue; const n = sheltered(i, u, v); if (n < w || n === w && (b < 0 || dist[s] >= d)) continue;
    let hit = false; for (let j = 0; j < st.n && !hit; j++) { if (st.side[j] === st.side[i] || !up(j) || st.gave[j]) continue; const r = st.card[j].reach; if (r && gapTo(i, u, v, j, r) <= r) hit = true; } if (hit) continue; b = s; w = n; d = dist[s]; }
  if (b < 0) { leg.par = p0; return false; } const pn = st.pn, pathN = st.pathN; putWay(i, b, 1); if (!leg.used || !leg.there) { st.pn = pn; st.pathN = pathN; leg.par = p0; return false; } return true;
}
/* One that keeps a post, in a real place, with a weak shot left and no cover where it stands (2026-12-30: such lookouts shot a third time in two turns of three). Calm, it moves its post to cover within DRAWN feet of it from which it can still shoot t.
   Badly hurt, afraid or without its leader it gives the spot up: a Stride to where it is no nearer the foes and has cover from more of them, or a friend within 15 feet it hadn't. The post goes with it once it stands there (intent.mjs: atPost). Its bounds are lifted for the search. Sets leg. */
const DRAWN = 15;   /* a FIRST GUESS: the next tree */
function drawBack(i, t, x, y, par) {
  const w = st.will, p = w?.post; if (!st.walks || !p || !st.unfenced || stuck(i) || st.prone[i] || process.env.SIM_STAYS || nearestHit(i, x, y, 1) >= 0) return false; const pals = (u, v) => { let n = 0; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && !st.gave[j] && gapFt(u, v, st.sz[i], st.x[j], st.y[j], st.sz[j]) <= 15) n++; return n; };
  const shaken = st.hp[i] * 2 <= st.mx[i] || has(i, C.FRIGHTENED) || w.boss >= 0 && !w.bossUp, fenced = st.cells.slice(0, CELLS); st.cells.set(st.unfenced); const p0 = leg.par, now = sheltered(i, x, y), own = pals(x, y), g0 = foeGap(i, x, y); flood(i, x, y, par, pace(i)); let b = -1, best = 0;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] <= 0 || dist[s] > pace(i)) continue; const q = s >> 1, u = q % W, v = (q - u) / W; if (!standable(i, u, v) || watched(i, u, v)) continue; const more = sheltered(i, u, v) - now, near = Math.min(1, pals(u, v)) - Math.min(1, own), g = foeGap(i, u, v);
    if (shaken ? g < g0 || more < 0 || more + near <= 0 : more <= 0 || g < g0 - 5 || gapFt(p.hx, p.hy, 1, u, v, 1) > DRAWN || !canStrike(i, t, u, v, 2)) continue; const e = more + (shaken ? 2 * near : 0) - dist[s] / 100; if (b < 0 || e > best) { b = s; best = e; } }
  let went = false; if (b >= 0) { const pn = st.pn, pathN = st.pathN; putWay(i, b, 1); went = leg.used > 0 && leg.there; if (went) p.next = [leg.x, leg.y]; else { st.pn = pn; st.pathN = pathN; } } if (!went) leg.par = p0; st.cells.set(fenced); return went;
}
/* N11b: a Step from (x, y) to a square from which it reaches t and flanks t with a friend, when it doesn't flank t now; never into a flank on itself, nor into the reach of a Reactive Strike it has seen. Sets leg. */
function flankStep(i, t, x, y, par) {
  if (pace(i) < 2 || reaches(i, t, x, y) && flanks(i, x, y, t)) return false;
  for (let d = 0; d < 9; d++) { if (d === 4) continue; const u = x + d % 3 - 1, v = y + Math.floor(d / 3) - 1; if (stepCost(i, x, y, u, v, par) !== 1 || !standable(i, u, v) || !reaches(i, t, u, v) || !flanks(i, u, v, t) || flankedAt(i, u, v) || watched(i, u, v) && !watched(i, x, y)) continue;
    put(DO.STEP, u, v); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = y * W + x; st.path[st.pathN++] = v * W + u; leg.par = u !== x && v !== y ? 1 - par : par; leg.x = u; leg.y = v; return true; }
  return false;
}
/* N10d: who is aware of flanking (the owner, with the Runner's thread: Intelligence -1 and up, and trained bands) */
const wiseOf = c => SQUARES.wise.includes(c.mind) || SQUARES.drilled.includes(c.discipline);
const grip = i => { for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && up(v)) return v; return -1; };
const alone = i => { for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j)) return false; return true; };
/* the squares i would be in reach of such a foe in (`watched`), or null when no foe is one */
const fear = new Uint8Array(MAXCELLS);
/* a pack hunter, layers on (the owner, 2026-12-30: "doesn't the fighter still just cut down the wolf that ran in?"): it can't know who strikes at what runs by, but it sees who stands there in heavy gear; it goes round him, in and out, when there is a way it can still walk. Not when he is the one it is after: the way there ends beside him all the same */
const shy = new Uint8Array(MAXCELLS), LAYERS = !!process.env.SIM_LAYERS && !process.env.SIM_BOLD_PACK;
export function bladed(i) { const c = st.card[i]; if (!LAYERS || !c.pack || c.mind !== "animal") return null; let any = false; shy.fill(0, 0, CELLS); for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j) || st.gave[j] || st.card[j].wears !== "mail" && !st.raised[j]) continue; any = true; for (let v = Math.max(0, st.y[j] - 1); v <= Math.min(H - 1, st.y[j] + 1); v++) for (let u = Math.max(0, st.x[j] - 1); u <= Math.min(W - 1, st.x[j] + 1); u++) shy[v * W + u] = 1; } return any ? shy : null; }
function dreaded(i) { let any = false; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && st.seen[j] && st.react[j] && up(j)) any = true; if (!any) return null; for (let q = 0; q < CELLS; q++) fear[q] = watched(i, q % W, Math.floor(q / W)) ? 1 : 0; return fear; }
/* a friend is up, and none has a foe in reach yet */
function friendsComing(i) { let any = false; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j)) { any = true; if (foeGap(j, st.x[j], st.y[j]) <= Math.max(5, st.card[j].reach)) return false; } return any; }
/** Standing at (x, y), is it in reach of a foe that has been seen to use Reactive Strike and has a reaction left? */
export function watched(i, x, y) {
  for (let j = 0; j < st.n; j++) {
    if (st.side[j] === st.side[i] || !st.seen[j] || !st.react[j] || !up(j)) continue;
    for (const k of st.card[j].reactive) { const r = st.card[j].strikes[k].reach; if (gapTo(i, x, y, j, r) <= r && !looksUnable(i, j)) return true; }
  }
  return false;
}
/* A monster remembers the blow even while it can see that its foe cannot give it. Under --packet only what it knows is in st. */
function looksUnable(i, j) {
  if (!st.side[i] || process.env.SIM_NO_LIMP) return false;
  if (!st.packet && !loe(st.x[i], st.y[i], st.sz[i], st.x[j], st.y[j], st.sz[j])) return false;
  return has(j, C.PARALYZED) || st.held[j] === 2 || has(j, C.FLEEING);
}
/** Writes a Step to a square out of such a foe's reach, the one nearest to where `to` (a flooded state) lies: { x, y, par }, or null when there is none. */
function stepOut(i, x, y, par, to = -1) {
  if (pace(i) < 2) return null;
  const q = to >= 0 ? to >> 1 : -1, gx = q % W, gy = Math.floor(q / W); let b = null, w = 1e9; for (let d = 0; d < 9; d++) { if (d === 4) continue; const u = x + d % 3 - 1, v = y + Math.floor(d / 3) - 1; if (stepCost(i, x, y, u, v, par) !== 1 || !standable(i, u, v) || watched(i, u, v)) continue; const g = q >= 0 ? Math.max(Math.abs(u - gx), Math.abs(v - gy)) + (u !== x && v !== y ? .1 : 0) : -foeGap(i, u, v); if (g < w) { w = g; b = { x: u, y: v, par: u !== x && v !== y ? 1 - par : par }; } }
  if (b) { put(DO.STEP, b.x, b.y); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = y * W + x; st.path[st.pathN++] = b.y * W + b.x; leg.par = b.par; } return b;
}
const pulls = [];
/** Whom a Cunning monster or a Trained tactician goes for (the file's head says how), or -1 for the nearest. */
function choose(i) {
  const W_ = weigh(i), share = W_.sharePull * W_.plan, reach = reachOf(i), most = pace(i), known = W_.keepsClear && avoids(i) ? dreaded(i) : bladed(i); if (reach < 0) return -1; let b = -1, w = -1e9; pulls.length = 0; const wary = watched(i, me.x, me.y) ? 1 : 0;
  for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j)) continue; let n = 0, safe = true;   /* safe: it gets there without leaving a square in reach of a known Reactive Strike (but by the Step out it begins with) */
    if (!reaches(i, j, me.x, me.y)) { const way = () => { const s = flood(i, me.x, me.y, me.par, most * (me.left - 1), GOAL.REACH, j, reach); return s < 0 ? 99 : movesTo(i, s) + wary; }; if (known) { st.shun = known; n = way(); st.shun = null; safe = n < me.left; } if (!known || !safe) n = way(); if (n >= me.left) continue; }
    const part = looks(i, j), v = (part < W_.half ? W_.halfPull : part < 1 ? W_.hurtPull : 0) + ((j === st.mark[st.side[i]] ? share : 0) + (safe && (st.card[j].role === "caster" || st.card[j].role === "healer") ? W_.softPull : 0)) - W_.walkPull * n; if (W_.tossFoe) pulls.push([v, j]); if (v > w) { w = v; b = j; } }
  if (W_.tossFoe && b >= 0) { const near = pulls.filter(p => p[0] >= w - W_.tossFoe); if (near.length > 1) b = near[toss(i, near.length, 1)][1]; }
  if (share && b >= 0) st.mark[st.side[i]] = b; return b;
}
/* ---- areas ---- */
const foeList = [], fillFoes = i => { foeList.length = 0; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) foeList.push({ square: [st.x[j], st.y[j]], size: st.sz[j] }); };
/* "uses a power ... on the frightened / the not frightened": so it is never spent on another either, whoever chooses it */
const same = (a, name) => a.name === name || a.name.replace(/ \(.*/, "") === name, meant = (i, a, t) => { for (const [name, on] of st.card[i].nature?.fights?.is.powers ?? []) if (on !== "anyone" && same(a, name)) return has(t, C.FRIGHTENED) > 0 === (on === "frightened"); return true; };
let ONLY = null;   /* while a nature's own power is looked at (named): { ks: its places among the areas, fits(t): is that one whom it is meant for } */
/** The best use of an area power from (x, y): { k, aim, foes } or null. many: the fewest foes it must catch; anyone: friends caught don't matter. */
function areaFrom(i, x, y, left, many, anyone, cap) {
  let b = null; const c = st.card[i];
  for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (ONLY !== null && !ONLY.ks.includes(k)) continue; if (AIMED.has(a.type) || !areaReady(i, k) || a.cost > left || a.cost > 1 && a.pool != null && avoids(i) && a.traits.includes("manipulate") && watched(i, x, y)) continue; if (foeGap(i, x, y) > a.size + (a.range ?? 0)) continue;
    for (const s of aimCandidates(a, { square: [x, y], size: st.sz[i] }, foeList, { range: a.range, cap })) { const p = s.at ?? s.toward ?? [0, 0]; if (p[0] < 0 || p[1] < 0 || p[0] >= AIM) continue; const aim = p[1] * AIM + p[0]; if (a.type === "burst" && !cornerOk(i, k, aim, x, y)) continue; const g = caught(i, k, aim, x, y); if (g.friends) mark(i, "ownSide"); if (g.friends && !anyone || err.t >= 0 && !caughtIds.includes(err.t) || ONLY !== null && !caughtIds.some(t => st.side[t] !== st.side[i] && up(t) && ONLY.fits(t))) continue;
      let n = g.foes; if (!a.parts.length && n) for (const t of caughtIds) if (st.side[t] !== st.side[i] && up(t) && (a.res[1].conds.length || LAYERS && a.res[1].prone) && (a.res[1].conds.every(q => has(t, q.k) >= q.v) || shrugged(i, k, t) /* he has heard one of them croak this round and shrugged it off */) && (!a.res[1].prone || st.prone[t] || st.z[t])) n--;   /* nothing new for that one */
      if (n >= many && (!b || n > b.foes || n === b.foes && a.parts.length && !b.hurts)) b = { k, aim, foes: n, hurts: a.parts.length > 0 }; } }
  return b;
}
const AIMED = new Set(["one", "mend", "boon"]);   /* aimed at someone, not at a place */
function area(i) {
  const c = st.card[i]; if (!c.areas.length || c.role) return false; fillFoes(i);
  const { x, y, par, left } = me, pn = st.pn, pathN = st.pathN, W_ = weigh(i), dull = !W_.powerEdge, many = W_.areaFoes; if (!foeList.length || left < 1) return false; let b = foeList.length < many ? null : areaFrom(i, x, y, left, many, W_.areaFriends > 0, 72); if (b) { put(DO.AREA, b.k, b.aim); return true; } if (dull) { b = pick(i, x, y, left); if (b) { put(DO.AREA, b.k, b.aim); return true; } return false; }
  let cheap = 9; c.areas.forEach((a, k) => { if (areaReady(i, k)) cheap = Math.min(cheap, a.cost); }); if (c.areas.every(a => AIMED.has(a.type)) || foeList.length < many || left <= cheap || st.holds[i] || avoids(i) && watched(i, x, y)) return onOne(i);
  /* one Stride away: a few of the places it can get to, the nearest to walk first */
  flood(i, x, y, par, pace(i)); const at = []; for (let s = 0; s < CELLS * 2; s++) if (dist[s] !== 32767 && dist[s] > 0 && dist[s] <= dist[s ^ 1] && (!st.packet || dist[s] <= pace(i))) {   /* the flood goes up to three squares past `most`: without --packet such a place is still looked at, and the power is then given up for want of a way there */
     const q = s >> 1, u = q % W, v = (q - u) / W; if ((u + v) % 2 === 0 && standable(i, u, v)) at.push(s); } at.sort((p, q) => dist[p] - dist[q]);
  let w = -1; for (let z = 0; z < at.length; z += Math.max(1, Math.floor(at.length / 16))) { const q = at[z] >> 1, u = q % W, v = (q - u) / W, f = areaFrom(i, u, v, left - 1, many, false, 24); if (f && (!b || f.foes > b.foes)) { b = f; w = at[z]; } }
  if (!b) return onOne(i); putWay(i, w, 1); if (!leg.there) { back(pn, pathN); return false; } put(DO.AREA, b.k, b.aim); return true;
}
/** On a single foe, from where it stands: when the damage it expects beats the best Strikes the same actions could make (walking up to a foe included). The save is a guess (saveBase, saveLevel), as the AC is. */
function onOne(i) {
  const c = st.card[i], edge = weigh(i).powerEdge; let { x, y, par, left } = me, b = areaFrom(i, x, y, left, 1, false, 72), all = -1, steps = 0; if (b) { const t = foeOf(i); all = t < 0 || rare(i, c.areas[b.k]) && sparing(i, t) ? -1 : gain(i, c.areas[b.k], t); }
  const p = pick(i, x, y, left); if (p && p.worth > all) { b = p; all = p.worth; }
  /* a spell in reach of a known Reactive Strike: a Step out first, when that leaves the actions for it; without them it does something else */
  if (b && avoids(i) && c.areas[b.k].traits.includes("manipulate") && watched(i, x, y)) { const pn = st.pn, pathN = st.pathN, q = left > c.areas[b.k].cost && !stuck(i) ? stepOut(i, x, y, par) : null, n = q && AIMED.has(c.areas[b.k].type) ? pick(i, q.x, q.y, left - 1) : null; st.pn = pn; if (!n) { st.pathN = pathN; b = null; } else { st.pn = pn + 1; if (n.worth <= edge * strikesFor(i, x, y, par, c.areas[n.k].cost + 1)) { st.pn = pn; st.pathN = pathN; return false; } put(DO.AREA, n.k, n.aim); return true; } }
  /* nobody in range of any: one Stride nearer, when that leaves the actions for it */
  if (!b && left > 1 && !stuck(i) && !(avoids(i) && watched(i, x, y))) { let far = 0; c.areas.forEach((a, k) => { if (a.type === "one" && !a.needs && a.cost < left && areaReady(i, k)) far = Math.max(far, a.range ?? c.reach); }); const to = far && foeGap(i, x, y) > far ? flood(i, x, y, par, pace(i), GOAL.RANGE, -1, far) : -1;
    if (to >= 0) { const q = to >> 1, u = q % W, v = (q - u) / W, n = pick(i, u, v, left - 1); if (n && n.worth > edge * strikesFor(i, x, y, par, c.areas[n.k].cost + 1)) { const pn = st.pn, pathN = st.pathN; flood(i, x, y, par, pace(i), GOAL.RANGE, -1, far); putWay(i, to, 1); if (leg.there) { put(DO.AREA, n.k, n.aim); return true; } back(pn, pathN); } } }
  if (!b || all <= 0 || all <= edge * strikesFor(i, x, y, par, c.areas[b.k].cost)) return false; put(DO.AREA, b.k, b.aim); return true;
}
/* the one foe the area just looked at catches (areaFrom's last word isn't its best aim, so: the nearest standing one it could mean) */
const foeOf = i => { let b = -1, d = 1e9; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && gap(i, j) < d) { d = gap(i, j); b = j; } return b; };
/** A threat before the blow (THREATS): does it Demoralize the one it goes for, rather than strike or shoot once more? Once at each foe. Too far off to be heard: it walks up to where it is heard, and thinks again there. True when written. */
export function threatens(i, whom) {
  const c = st.card[i], { x, y, par, left } = me; if (c.intimidation === null || c.intimidation === undefined || st.attacks || !left || x !== st.x[i] || y !== st.y[i] || st.holds[i] || stuck(i) || err.t >= 0 || c.mind === "animal" || c.mind === "mindless") return false;
  const t = whom(); if (t < 0 || !up(t) || st.demo[t * MAX + i] || has(t, C.FRIGHTENED) || st.gave[t]) return false; const now = canDemoralize(i, t); if (!now && (gap(i, t) <= 30 || left < 2)) return false;
  const W_ = weigh(i), own = strikeOf(W_, c.level), one = strikeOf(W_, st.card[t].level), dc = 10 + W_.saveBase + W_.saveLevel * Math.max(0, c.level), mod = c.intimidation - (c.langs.includes("common") /* it doesn't know what they speak; who has the common tongue takes them to have it too */ || c.langs.some(l => st.card[t].langs.includes(l)) ? 0 : 4), odds = Math.min(.95, Math.max(.05, (21 + mod - dc) / 20)), most = Math.min(.95, Math.max(.05, (11 + mod - dc) / 20));
  let said = 0; for (let j = 0; j < st.n; j++) said += st.demo[j * MAX + i] ? 1 : 0;
  const gains = 1 / (1 + THREATS.again * said) * (W_.frightened * one * (odds + most) * 2 /* on its blows, and on what saves and guards it */ + (c.offTo?.includes(C.FRIGHTENED) ? THREATS.off * own * odds : 0) + own * THREATS.likes.reduce((v, r) => v + (r.is(c, temperOf(c)) ? r.by : 0), 0) * Math.min(1, 2 * odds));
  /* what the action would have been: the last of its blows, walking up to that one included; or a shot, where nobody can be struck this turn */
  let u = x, v = y, n = 0; if (!reaches(i, t, x, y)) { const to = flood(i, x, y, par, FAR, GOAL.REACH, t, reachOf(i)); n = to < 0 ? 99 : movesTo(i, to); if (to >= 0) { u = (to >> 1) % W; v = ((to >> 1) - u) / W; } }
  const loses = (a, b, k, which) => runOf(i, t, a, b, k, which) - (k > 1 ? runOf(i, t, a, b, k - 1, which) : 0); if (now) { const cost = n < left ? loses(u, v, left - n, 1) : Math.max(THREATS.late * own, loses(x, y, left, 2)); if (gains <= cost) return false; used.scare = true; put(DO.DEMORALIZE, t); return st.anew = true; }
  const to = flood(i, x, y, par, FAR, GOAL.RANGE, t, 30), far = to < 0 ? 99 : movesTo(i, to); if (!far || far >= left || gains <= (n < left ? loses(u, v, left - n, 1) : THREATS.late * own + THREATS.shots * runOf(i, t, x, y, left, 2))) return false; flood(i, x, y, par, FAR, GOAL.RANGE, t, 30); putWay(i, to, far); return st.anew = leg.used > 0;
}
/* there are only so many of it: a spell from a slot, or a power that has to come back */
const rare = (i, a) => a.pool != null || !!a.wait;
/* what a condition is worth for each point of it, in Strikes of the one who has it: the table's number of that name. The heroes (party.mjs) read the defaults, whatever the monsters play by */
const ILL_NAME = Object.fromEntries(["FRIGHTENED", "SICKENED", "CLUMSY", "ENFEEBLED", "STUPEFIED", "DRAINED", "SLOWED", "STUNNED", "OFFGUARD", "IMMOBILIZED", "FLEEING", "DAZZLED", "PARALYZED", "FATIGUED", "SPEED"].map(k => [C[k], k.toLowerCase()]));
export const ILLS = Object.fromEntries(Object.entries(ILL_NAME).map(([k, n]) => [k, DEFAULT.minds.cunning[n]]));
const strikeOf = (w, level) => w.blowBase + w.blowLevel * Math.max(0, level); export const meanOf = parts => parts.reduce((s, p) => s + p.n * (p.d + 1) / 2 + p.flat, 0);
/** What a power is worth at foe t, in damage: what it deals on the average (lasting damage counted `burns` times) and what its conditions are worth. The save is a guess (saveBase, saveLevel), as the AC is. */
/* one who reads its foes guesses a save by what that one wears (READS); the words are in its packet only with --mistakes */
const worn = (i, a, t) => !st.packet || !READS.minds.includes(st.card[i].mind) ? 0 : READS.edge * (READS[st.card[t].wears]?.[a.save] ?? 0);
function gain(i, a, t) {
  const hurt = meanOf(a.parts.filter(p => !p.pers)), W_ = weigh(i), burns = W_.burns * meanOf(a.parts.filter(p => p.pers)), one = strikeOf(W_, st.card[t].level), mod = W_.saveBase + W_.saveLevel * Math.max(0, st.card[i].level) + (st.saveMore === null ? 0 : st.saveMore[t]) + worn(i, a, t), of = r => { let v = r.mult * (hurt + burns) + W_.burns * meanOf(r.pers) + (r.prone && !st.prone[t] ? W_.prone * one : 0) + (r.push ? W_.pushed * one : 0); for (const c of r.conds) if (has(t, c.k) < c.v) v += (W_[ILL_NAME[c.k]] ?? 0) * (c.v - has(t, c.k)) * one * (c.rounds ? Math.min(W_.rounds, c.rounds.n * (c.rounds.d + 1) / 2 + c.rounds.flat) : 1); return v; };
  if (!a.save) return of(a.res[1]); let all = 0; for (let f = 1; f <= 20; f++) all += of(a.res[degreeOf(f + mod, a.dc, f)]); return all / 20;
}
/* the nearest standing foe this power can be thrown at: whom a blind one takes (mistakes.mjs) */
function inFront(i, k, x, y) { let b = -1, d = 1e9; for (let t = 0; t < st.n; t++) if (st.side[t] !== st.side[i] && up(t) && !st.gave[t] && !err.skip?.includes(t) && oneOk(i, k, t, x, y)) { const g = gapTo(i, x, y, t); if (g < d) { d = g; b = t; } } return b; }
/** The best use, from (x, y), of what is aimed at someone: { k, aim, worth } or null. A foe for a power at one creature, a friend (or itself) for healing or help. */
function pick(i, x, y, left) {
  const c = st.card[i], W_ = weigh(i); let b = null; const his = c.nature?.written && ONLY === null ? st.will?.aim ?? -1 : -1; const offer = (k, aim, w) => { if (w <= 0) return; const more = b ? w / c.areas[k].cost - b.worth / c.areas[b.k].cost : 1; if (more > 1e-9 || more > -1e-9 && rare(i, c.areas[k]) && w > b.worth) b = { k, aim, worth: w }; };   /* worth an action; of a day's spell that is worth as much each way, the biggest */
  for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (ONLY !== null && !ONLY.ks.includes(k)) continue; if (!AIMED.has(a.type) || a.cost > left || !areaReady(i, k)) continue;
    if (a.type === "one") { for (let t = 0; t < st.n; t++) if (st.side[t] !== st.side[i] && up(t) && (err.t < 0 || err.t === t) && (!err.blind || t === inFront(i, k, x, y)) && (ONLY === null ? meant(i, a, t) : ONLY.fits(t)) && oneOk(i, k, t, x, y) && !(rare(i, a) && sparing(i, t))) { caught(i, k, t, x, y); let w = 0; for (const v of caughtIds) w += gain(i, a, v); if (caughtIds[0] === t) offer(k, t, his >= 0 && t !== his && up(his) && meant(i, a, his) && oneOk(i, k, his, x, y) ? w / LADDERS.sticks : w); } }
    else if (a.type === "mend") { const one = meanOf(a.parts); if (a.size) { caught(i, k, i, x, y); let w = 0; for (const t of caughtIds) w += st.side[t] === st.side[i] ? Math.min(one, st.mx[t] - st.hp[t]) : looks(i, t) < 1 ? -one : 0; if (caughtIds.some(t => st.side[t] === st.side[i] && st.hp[t] < W_.healUnder * st.mx[t])) /* not a day's spell for a scratch */ offer(k, i, w); } else for (let t = 0; t < st.n; t++) if (st.side[t] === st.side[i] && !st.dead[t] && st.hp[t] < W_.healUnder * st.mx[t]) { caught(i, k, t, x, y); if (caughtIds.length) offer(k, t, W_.healPull * Math.min(one, st.mx[t] - st.hp[t])); } }
    else { const good = t => { if (foeGap(t, st.x[t], st.y[t]) > W_.helpFeet && !(st.walks && !process.env.SIM_NO_SONG && st.card[t].strikes.some(z => z.ranged && !z.spell) && nearestHit(t, st.x[t], st.y[t], 2) >= 0)) return 0;   /* in a real place a friend who has a shot from where it stands is helped as much as one in the melee (2026-12-30: the war chanter sang on 41 of 77 turns, because its archers stood far from the foes) */ let w = 0; for (const q of a.conds) { if (has(t, q.k) >= q.v) return 0; const s = strikeOf(W_, st.card[t].level); w += q.v * (q.k === C.HEARTENED ? W_.heartened * s * (a.next ? 1 : 2) : q.k === C.STRONGER ? W_.stronger : q.k === C.GUARDED ? W_.guarded * s : W_.steadier * s) * Math.min(W_.rounds, q.rounds.flat); } return w; };
      if (a.size) { caught(i, k, i, x, y); let w = 0; for (const t of caughtIds) w += good(t); offer(k, i, w); } else for (let t = 0; t < st.n; t++) if (st.side[t] === st.side[i] && up(t)) { caught(i, k, t, x, y); if (caughtIds.length) offer(k, t, good(t)); } } }
  return b;
}
/** A power its nature wants to use first (natures/schema.mjs: "uses a power"), at one who fits: from where it stands (`me`), else, when it may move, at the end of one Stride toward them. It asks neither whether Strikes were worth more nor how many it catches: that is what "wants" means. Whether it does anything at all it does ask. True when written. */
/** How far the named power reaches, in feet, when it is ready; 0 when it isn't, or it is one for its own side. */
export function namedFar(i, name) { const c = st.card[i]; let far = 0; c.areas.forEach((a, k) => { if (same(a, name) && !a.needs && areaReady(i, k) && a.type !== "mend" && a.type !== "boon") far = Math.max(far, a.type === "one" ? a.range ?? c.reach : a.type === "burst" ? a.range + a.size : a.size); }); return far; }
export function named(i, name, fits, move = true) {
  const c = st.card[i], { x, y, par, left } = me, ks = c.areas.flatMap((a, k) => same(a, name) && !a.needs && areaReady(i, k) && a.cost <= left ? [k] : []); if (!ks.length) return false; const shy = (u, v) => ks.some(k => c.areas[k].traits.includes("manipulate")) && avoids(i) && watched(i, u, v); if (shy(x, y)) return false;
  fillFoes(i); const look = (u, v, n) => { const p = pick(i, u, v, n), a = areaFrom(i, u, v, n, 1, weigh(i).areaFriends > 0, 72); return p ?? a; }; ONLY = { ks, fits };
  try { let b = look(x, y, left); if (b) { put(DO.AREA, b.k, b.aim); return true; } if (!move || left < 2 || stuck(i)) return false; let far = 0; for (const k of ks) { const a = c.areas[k]; if (a.cost < left && a.type !== "mend" && a.type !== "boon") far = Math.max(far, a.type === "one" ? a.range ?? c.reach : a.type === "burst" ? a.range + a.size : a.size); } if (!far || foeGap(i, x, y) <= far) return false;
    const to = flood(i, x, y, par, pace(i), GOAL.RANGE, -1, far); if (to < 0 || !dist[to]) return false; const q = to >> 1, u = q % W, v = (q - u) / W; b = shy(u, v) ? null : look(u, v, left - 1); if (!b) return false; const pn = st.pn, pathN = st.pathN; flood(i, x, y, par, pace(i), GOAL.RANGE, -1, far); putWay(i, to, 1); if (leg.there) { put(DO.AREA, b.k, b.aim); return true; } back(pn, pathN); return false;
  } finally { ONLY = null; }
}
/** Has it anything to send from afar: a shot it would make now (now), or a power for its foes that is ready (now) or comes back in a while (later)? */
export function afar(i) { const c = st.card[i]; if (farOf(i) || c.strikes.some(s => s.spell && s.ranged && (s.cast === null || st.uses[i * POOLS + s.cast] > 0))) return "now"; let later = false; for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (a.needs || a.type === "mend" || a.type === "boon" || uses(i, a.pool) <= 0) continue; if (areaReady(i, k)) return "now"; later = true; } return later ? "later" : "never"; }
/** What so many actions would buy in Strikes from (x, y), walking up to someone included. */
function strikesFor(i, x, y, par, cost) {
  let t = nearestHit(i, x, y, 3), w = t < 0 ? 0 : runOf(i, t, x, y, cost, 3); const reach = reachOf(i);
  if (reach >= 0 && cost > 1 && !stuck(i)) { const to = flood(i, x, y, par, pace(i) * (cost - 1), GOAL.REACH, -1, reach), n = to < 0 ? 99 : movesTo(i, to); if (n > 0 && n < cost) { const q = to >> 1, u = q % W, v = (q - u) / W; t = nearestHit(i, u, v, 1); if (t >= 0) w = Math.max(w, runOf(i, t, u, v, cost - n, 1)); } }
  return w;
}
/** A power that may only follow a Strike that hit ("The creature hit with a jaws Strike on its last action ..."), ready and worth its actions: more than Strikes at the penalty it has by then. */
function followUp(i, s, t, left) {
  const c = st.card[i]; let b = -1, w = 0; for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (a.needs !== "hit" || a.cost > left || !areaReady(i, k) || !hitWith(a, s) || !up(t) || rare(i, a) && sparing(i, t) || gap(i, t, Math.max(5, c.reach)) > (a.range ?? Math.max(5, c.reach))) continue; const v = gain(i, a, t); if (v > w) { w = v; b = k; } } return b;
}
/** It flees: each Stride to where it is farthest from what it fears. */
function flee(i) {
  const g = fleesFrom(i); if (stuck(i)) return void escape(i); if (!start(i, st.left) || g < 0) return; let { x, y, par, left } = me; const far = (u, v) => gapTo(i, u, v, g);
  for (; left > 0; left--) { flood(i, x, y, par, pace(i)); let b = -1, w = far(x, y), n = 0; for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s]) continue; const q = s >> 1, u = q % W, v = (q - u) / W, d = far(u, v); if (d < w || d === w && (b < 0 || dist[s] >= n) || !standable(i, u, v)) continue; b = s; w = d; n = dist[s]; }
    if (b < 0) return; const pn = st.pn, pathN = st.pathN; putWay(i, b, 1); if (!leg.used) return; if (far(leg.x, leg.y) < far(x, y)) { st.pn = pn; st.pathN = pathN; return; }   /* the way there ends short, nearer to what it fears: it stays */
    x = leg.x; y = leg.y; par = leg.par; }
}
/** One try to get free, when there is something to get free of. */
export function escape(i) { if (st.noEsc[i]) return false; const g = holderOf(i); if (g < 0 && !escapable(i)) return false; put(DO.ESCAPE, g); return true; }
/** Held, or fixed where it is: true when that settles the turn. */
function heldFast(i) {
  const c = st.card[i]; if (st.held[i] === 2) { escape(i); return true; } if ((c.role === "healer" || c.role === "caster") && st.left === 3 && escape(i)) return true;
  if (c.role === "healer" && st.left >= 2 && st.heals[i] > 0) { const t = neediest(i); if (t >= 0 && gap(i, t) <= c.heal.range && loe(st.x[i], st.y[i], 1, st.x[t], st.y[t], st.sz[t])) { put(DO.HEAL, 0, t); return true; } }
  me.x = st.x[i]; me.y = st.y[i]; me.par = st.diag; me.left = st.left; if (area(i)) return true; let w = 1, f = grip(i); if (f < 0 || !reaches(i, f, me.x, me.y)) f = nearestHit(i, me.x, me.y, 1); if (f < 0) f = nearestHit(i, me.x, me.y, w = 2);
  if (f >= 0) { strikes(i, f, me.x, me.y, st.left, w, weigh(i).followUps); if (st.pn) return true; } if (!escape(i)) spare(i, st.left, me.x, me.y); return true;
}
const agile = i => st.card[i].strikes.some(s => !s.ranged && s.agile);   /* its third Strike is at -8, not -10 */
const reaches = (i, t, x, y) => st.card[i].strikes.some(s => !s.ranged && inHand(i, s) && canHit(i, s, t, x, y));
/* of the foes it reaches from here, one it flanks (attackNumbers knows), the most hurt first */
function flanked(i, x, y) { let b = -1; for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j)) continue; const s = st.card[i].strikes.find(q => !q.ranged && inHand(i, q) && canHit(i, q, j, x, y)); if (!s) continue; if (b < 0) { b = j; continue; } const off = isOff(i, s, j, x, y); if (off && (!isOff(i, s, b, x, y) || looks(i, j) < looks(i, b))) b = j; } return b; }
const isOff = (i, s, t, x, y) => { attackNumbers(i, s, t, x, y, 0); return atk.off; };
/** Nothing to swing: shoot the nearest it can see, or walk to where it can. */
function shooter(i, far) {
  let { x, y, left } = me; if (!far) return; if (left > 1 && avoids(i) && watched(i, x, y)) { const q = stepOut(i, x, y, me.par); if (q) { me.x = x = q.x; me.y = y = q.y; me.par = q.par; left--; } } let t = nearestHit(i, x, y, 2);
  if (t < 0) { const to = flood(i, x, y, me.par, FAR, GOAL.RANGE, -1, far); if (to < 0) { const c = closest(i, x, y); if (c >= 0) putWay(i, c, left); return; } putWay(i, to, left); left -= leg.used; x = leg.x; y = leg.y; if (!left || !leg.there) return; t = nearestHit(i, x, y, 2); }
  if (t >= 0) shoot(i, t, x, y, left);
}

/* ---- the heroes: approaching together ---- */
/** How far the front is from the foes, for i: the gap of the nearest other front-liner who is up; with none, of whoever leads in that place. 0: i is a front-liner or leads itself, and nothing holds it back. */
const LEADS = ["front-liner", "skirmisher", "healer", "caster"];
export function frontGap(i) {
  let role = LEADS.length; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j)) role = Math.min(role, LEADS.indexOf(st.card[j].role)); if (st.card[i].role === LEADS[role]) return 0;
  let d = 1e9; for (let j = 0; j < st.n; j++) if (st.side[j] === 0 && up(j) && st.card[j].role === LEADS[role]) d = Math.min(d, foeGap(j, st.x[j], st.y[j])); return d;
}
/** One Stride along the way to the nearest foe (or to where it is nearest to one), ending no nearer to the foes than `back` feet. */
export function advance(i, back, goal = GOAL.REACH, feet = reachOf(i)) {
  leg.used = 0; let to = flood(i, me.x, me.y, me.par, FAR, goal, -1, feet); if (to < 0) to = closest(i, me.x, me.y); if (to >= 0) putWay(i, to, 1, back ? (x, y) => foeGap(i, x, y) >= back : null);
}
/* a friend who is dying, else the most hurt one below half its HP, or -1 */
function neediest(i) { let t = -1, low = .5; for (let j = 0; j < st.n; j++) { if (st.side[j] !== st.side[i] || st.dead[j]) continue; const part = st.out[j] ? -1 - st.dying[j] : st.hp[j] / st.card[j].hp; if (part < low) { low = part; t = j; } } return t; }
/** The healer: a friend who is dying, else the most hurt one below half its HP, gets the two-action heal while it has any left; else it fights. */
function healer(i, left) {
  const h = st.card[i].heal, t = st.heals[i] > 0 ? neediest(i) : -1;
  if (t >= 0 && left >= 2) {
    if (gap(i, t) <= h.range && loe(st.x[i], st.y[i], 1, st.x[t], st.y[t], st.sz[t])) { put(DO.HEAL, 0, t); left -= 2; if (!left) return; return void (canStand(i) ? put(DO.STAND) : after(i)); }
    if (left === 3 && !st.prone[i]) { const to = flood(i, st.x[i], st.y[i], st.diag, pace(i), GOAL.RANGE, t, h.range); if (to >= 0) { putWay(i, to, 1); if (leg.there) return void put(DO.HEAL, 0, t); clearPlan(); } }
  }
  if (!start(i, left)) return; const front = frontGap(i);
  const near = foeGap(i, me.x, me.y);
  if (front <= 5 || near <= front && near <= st.card[i].speed) fighter(i, { team: true }); else advance(i, front + 5);
}
/* one action left after the heal: swing if someone is there */
function after(i) { const t = nearestHit(i, st.x[i], st.y[i], 1); if (t >= 0) strikes(i, t, st.x[i], st.y[i], 1, 1, 0); }
/** The caster: keeps 30 feet away when it can, and casts from there. */
function caster(i, left) {
  if (!start(i, left)) return; let { x, y } = me; left = me.left; const KEEP = 30, g = foeGap(i, x, y), front = frontGap(i);
  if (left === 3 && avoids(i) && watched(i, x, y)) { const q = stepOut(i, x, y, me.par); if (q) { x = q.x; y = q.y; left--; const f = nearestHit(i, x, y, 2); if (f >= 0) return void strikes(i, f, x, y, left, 2, 0); return; } }
  if (g < KEEP && left !== 2) {   /* with two actions left the spell comes first */
    flood(i, x, y, me.par, pace(i)); let b = -1, bg = g, bc = 0;
    for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] === 0) continue; const q = s >> 1, u = q % W, v = (q - u) / W; const d = Math.min(KEEP, foeGap(i, u, v)); if (d < bg || (d === bg && (b < 0 || dist[s] >= bc)) || !standable(i, u, v) || nearestHit(i, u, v, 2) < 0) continue; b = s; bg = d; bc = dist[s]; }
    if (b >= 0) { putWay(i, b, 1); left -= leg.used; x = leg.x; y = leg.y; if (leg.used && left < 2) return; }
  }
  let t = nearestHit(i, x, y, 2);
  if (t < 0 && x === me.x && y === me.y) { advance(i, front ? front + 5 : 0, GOAL.RANGE, farOf(i)); if (leg.used) { left--; x = leg.x; y = leg.y; t = nearestHit(i, x, y, 2); } }
  if (t >= 0 && left >= 2) strikes(i, t, x, y, left, 2, 0);
}

/* A pounce (a move and a blow for one action) from one move too far off: it steps up and thinks again there, in place of walking the whole way and striking once (N8i; only with a nature) */
function stalks(i, q, want, reach) { if (st.will === null || q.cost > q.moves || me.left < 1 + q.cost) return false; const to = flood(i, me.x, me.y, me.par, (q.moves + 1) * pace(i), GOAL.REACH, want, reach); if (to < 0 || movesTo(i, to) !== q.moves + 1) return false; const pn = st.pn, pathN = st.pathN; putWay(i, to, 1); if (!leg.used) { back(pn, pathN); return false; } return st.anew = true; }
/** A charge: a Stride and a Strike in one, first thing in a turn with three actions, at the foe it would go for, when nobody is in reach and the charge's moves bring it there. */
function charges(i) {
  const c = st.card[i], picks = weigh(i).picks; if (me.left < (st.will !== null ? 1 : 3) || st.attacks || stuck(i) || (err.t >= 0 ? reaches(i, err.t, me.x, me.y) : nearestHit(i, me.x, me.y, 1) >= 0)) return false;
  for (let k = 0; k < c.charges.length; k++) { const q = c.charges[k]; if (!chargeReady(i, k) || q.cost > me.left || me.left < 3 && q.cost > q.moves) continue; const s = q.only.find(n => inHand(i, c.strikes[n])); if (s === undefined) continue; const aim = st.will?.how?.want ?? -1, want = err.t >= 0 ? err.t : aim >= 0 && up(aim) ? aim : picks ? choose(i) : -1; let t = want, to = flood(i, me.x, me.y, me.par, q.moves * pace(i), GOAL.REACH, want, c.strikes[s].reach); if (q.feet && to >= 0 && 5 * dist[to] > q.feet || q.half && to >= 0 && 2 * dist[to] > pace(i)) continue; if (to < 0 && stalks(i, q, want, c.strikes[s].reach)) return true; if (to < 0 || !dist[to] || movesTo(i, to) > q.moves) continue;
    const u = (to >> 1) % W, v = Math.floor((to >> 1) / W); if (t < 0) for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && canHit(i, c.strikes[s], j, u, v)) { t = j; break; } if (t < 0) continue; const pn = st.pn, pathN = st.pathN; put(DO.CHARGE, k); putWay(i, to, q.moves); if (!leg.there) { back(pn, pathN); continue; } put(DO.STRIKE, s, t); if (q.then) put(DO.STRIKE, s, t); return true; }
  return false;
}
/** What makes its Strikes better, first thing in a turn with three actions: it names its prey (the foe it would go for), or casts Sure Strike when it has someone in reach. Both in place of a third Strike. */
function readies(i) {
  const c = st.card[i]; if (me.left < 3 || st.attacks) return; const near = nearestHit(i, me.x, me.y, 1);
  if (c.prey && (st.prey[i] < 0 || !up(st.prey[i]))) { let t = near >= 0 && up(near) ? near : foeOf(i); if (t >= 0 && loe(me.x, me.y, st.sz[i], st.x[t], st.y[t], st.sz[t])) { put(DO.PREY, t); me.left--; return; } }
  if (c.sure && near >= 0 && uses(i, c.sure.pool) > 0 && !(rareSure(c) && sparing(i, near))) { put(DO.SURE); me.left--; }
}
/* "Trample": the straight run that goes over most; over two foes or more, or over one when what it is likely to do beats the Strikes the same actions make. The mindless always do */
function tramples(i) {
  const c = st.card[i], W_ = weigh(i), q = c.trample; if (err.t >= 0 || me.left < q.cost || stuck(i) || st.prone[i] || st.holds[i] || avoids(i) && watched(i, me.x, me.y)) return false; let b = 0, w = 0, d = 0; for (let a = 0; a < 8; a++) for (let n = 1; n <= 2 * pace(i); n++) if (runs(i, a, n)) { let v = 0; for (const t of trod) if (up(t)) v++; if (v > w) { w = v; b = n; d = a; } }
  if (!w) return false; if (w < W_.trampleFoes) { let all = 0; for (let f = 1; f <= 20; f++) all += [2, 1, .5, 0][degreeOf(f + W_.saveBase + W_.saveLevel * Math.max(0, c.level), q.dc, f)]; if (all / 20 * meanOf(q.parts) <= W_.powerEdge * strikesFor(i, me.x, me.y, me.par, q.cost)) return false; } put(DO.TRAMPLE, d, b); return true;
}
const rareSure = c => c.sure.pool != null;
/* heroes who hold an opening (a scenario's party.cork): ground off their place can't be stood on while they think. The front-liner has the opening, the others what lies behind it */
function corked(i) { const all = st.cells.slice(0, CELLS), { at, behind: [bx, by, bw, bh] } = st.cork, front = st.card[i].role === "front-liner"; for (let q = 0; q < CELLS; q++) if (st.cells[q] < TRUNK) { const u = q % W, v = (q - u) / W; if (u === st.x[i] && v === st.y[i] || (front ? u === at[0] && v === at[1] : u >= bx && u < bx + bw && v >= by && v < by + bh)) continue; st.cells[q] = BOUND; } try { onFoot(i); } finally { st.cells.set(all); } }
/** The mind of creature i, whoever it is: writes st's plan. */
/* OUT OF THE FIRE: whoever has a mind to lose, a beast too, first gets out of flames it stands in, to the nearest square that doesn't burn, one from which it can still strike somebody if there is one as near; and hemmed in, runs for the open. Then it thinks again */
function outOfFire(i) {
  if (st.blaze === null || st.card[i].mind === "mindless" || stuck(i) || st.prone[i] || st.left < 1) return false; const x = st.x[i], y = st.y[i], in_ = alight(i, x, y); if (!in_ && !st.brave) return false;
  flood(i, x, y, st.diag, pace(i) * st.left); const r = Math.max(5, reachOf(i)); let b = -1, w = 1e9; for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s]) continue; const q = s >> 1, u = q % W, v = (q - u) / W; if (!standable(i, u, v) || alight(i, u, v) || st.brave && st.fuel[q]) continue; const g = Math.ceil(dist[s] / pace(i)) * 10 + dist[s] / 2 + (foeGap(i, u, v) <= r ? 0 : 1); if (g < w) { w = g; b = s; } }
  if (b < 0) return false; putWay(i, b, st.left); if (!leg.used) { st.pn = 0; st.pathN = 0; return false; } st.anew = true; return true;
}
/* creatures of the river (cards.mjs: bank): while they think, dry ground farther from the water than that is no ground. One that is already farther off thinks as it always did */
const shore = { of: null, far: null };
function bankOf() { if (shore.of === st.wet) return shore.far; const far = new Uint16Array(CELLS).fill(9999), wet = []; for (let q = 0; q < CELLS; q++) if (st.wet[q]) wet.push(q); for (let q = 0; q < CELLS; q++) { const u = q % W, v = (q - u) / W; for (const z of wet) { const x = z % W, d = gapFt(u, v, 1, x, (z - x) / W, 1); if (d < far[q]) far[q] = d; if (!d) break; } } shore.of = st.wet; return shore.far = far; }
function banked(i) { const far = bankOf(), feet = st.card[i].bank, all = st.cells.slice(0, CELLS); for (let q = 0; q < CELLS; q++) if (st.cells[q] < TRUNK && !st.wet[q] && far[q] > feet) st.cells[q] = BOUND; try { onFoot(i); if (!st.pn || forNothing(i)) sinksBack(i); } finally { st.cells.set(all); } }
/* a turn of nothing but walking that ends on dry ground, with nobody in reach there: it doesn't come out of the water for that (it went up the bank and back again, turn after turn, 2026-12-30) */
function forNothing(i) { if (st.will?.intent === INTENT.FLEE) return false; if (st.will?.driven && foeGap(i, st.x[i], st.y[i]) > 30) return !st.pn || [...st.pk.slice(0, st.pn)].every(k => k === DO.STRIDE || k === DO.STEP); let x = st.x[i], y = st.y[i]; for (let k = 0; k < st.pn; k++) { if (st.pk[k] !== DO.STRIDE && st.pk[k] !== DO.STEP) return false; const q = st.path[st.ps[k] + st.pl[k] - 1]; x = q % W; y = (q - x) / W; } return !inWater(i, x, y) && foeGap(i, x, y) > Math.max(5, reachOf(i)); }
/* nobody it can get at from here: it doesn't lie on the bank to be shot at, it goes back into the water, as far from them as it comes in one turn */
function sinksBack(i) { st.pn = 0; st.pathN = 0; const w0 = st.will; if (w0) { if (w0.lay > st.hp[i]) w0.driven = true; w0.lay = st.hp[i]; } if (inWater(i) && !w0?.driven /* it lies in the water and waits; hurt while it lay there, it goes off, and stays off until somebody comes within 30 feet */ || st.left < 1 || stuck(i) || st.prone[i] || st.holds[i]) return; const most = pace(i) * st.left, x = st.x[i], y = st.y[i], out = (u, v) => Math.min(120, foeGap(i, u, v)) + (inWater(i, u, v) ? 40 : 0); flood(i, x, y, st.diag, most); let b = -1, w = out(x, y) + 5; for (let z = 0; z < CELLS * 2; z++) { if (dist[z] === 32767 || !dist[z] || dist[z] > most) continue; const u = (z >> 1) % W, v = ((z >> 1) - u) / W; if (!standable(i, u, v)) continue; const n = out(u, v) - dist[z] / 50; if (n > w) { w = n; b = z; } } if (b >= 0) { putWay(i, b, st.left); if (!leg.there) st.pn = 0; } }
const atBank = i => { if (!LAYERS || st.wet === null || !st.card[i].bank) return false; const far = bankOf(); for (let v = st.y[i]; v < st.y[i] + st.sz[i]; v++) for (let u = st.x[i]; u < st.x[i] + st.sz[i]; u++) if (!st.wet[v * W + u] && far[v * W + u] > st.card[i].bank) return false; return true; };
/* "Rend": both claws have hold of him, and the tearing needs no roll: nothing its last action could do is worth more (unless it is running) */
const tears = i => { if (!rendable(i) || has(i, C.FLEEING) || st.will?.intent === INTENT.FLEE || st.will?.intent === INTENT.YIELD) return false; put(DO.USE, 5, st.pairAt); return true; };
/* SEVERAL STRIKES IN ONE GO (shapes.mjs, 2027-01-02): a dragon's frenzy, a flurry of fists, a swipe at two. The mind has laid its turn with Strikes one by one; where the same actions, or those it has left, hold an activity of its own that comes to more, that goes in their place. So it works for every mind alike, the mindless too: nobody has to like it, it is what the creature does. Afterwards there is no fourth blow: what it meant to do besides, a threat, or what `spare` knows */
function combine(i) {
  const c = st.card[i]; if (!c.combos || st.freeHit || has(i, C.FLEEING) || st.sky) return; let k0 = 0, x = st.x[i], y = st.y[i], had = st.left; for (; k0 < st.pn && st.pk[k0] !== DO.STRIKE; k0++) { const d = st.pk[k0]; if (d !== DO.STRIDE && d !== DO.STEP && d !== DO.STAND && d !== DO.DEMORALIZE) return; if (d !== DO.STAND && d !== DO.DEMORALIZE) { x = st.pa[k0]; y = st.pb[k0]; } had--; } if (k0 >= st.pn) return;
  const t0 = st.pb[k0]; let end = k0, run = [], top = 0; for (; end < st.pn && st.pk[end] === DO.STRIKE && c.strikes[st.pa[end]].cost === 1; end++) run.push([st.pa[end], st.pb[end]]); if (!run.length) return; for (const s of c.strikes) if (inHand(i, s)) top = Math.max(top, s.avg * .5 / s.cost);
  let best = null, gain = 0; for (let q = 0; q < c.combos.length; q++) { const u = c.combos[q]; if (u.cost > had || u.once && st.comboed >> q & 1 || u.need === "held" && !st.hold[t0 * MAX + i] || u.need === "off" && !offNow(i, t0, x, y)) continue;
    const at = new Set(), lay = []; let n = st.attacks, v = 0; for (const h of u.hits) { let k = -1, t = -1, w = 0; for (let j = 0; j < st.n; j++) { if (!aims(i, j) || !up(j) || u.same && j !== t0 || u.apart && at.has(j) || u.beside && at.size && ![...at].some(z => gap(z, j) <= 5)) continue; for (const z of h.only) { const s = c.strikes[z]; if (!inHand(i, s) || !canHit(i, s, j, x, y)) continue; const e = worth(i, { ...s, bonus: s.bonus + u.adj }, gapTo(i, x, y, j), u.late ? st.attacks : n, j) * (j === t0 ? TURN.aim : 1); if (e > w) { w = e; k = z; t = j; } } } if (k < 0) break; at.add(t); lay.push([k, t]); n += c.strikes[k].counts ?? 1; v += w; }
    if (lay.length < 2 || !u.upTo && lay.length < u.hits.length) continue; let other = 0; for (let z = 0; z < u.cost; z++) other += z < run.length ? Math.max(0, worth(i, c.strikes[run[z][0]], gapTo(i, x, y, run[z][1]), st.attacks + z, run[z][1])) * (run[z][1] === t0 ? TURN.aim : 1) : .5 * top; if (v - other > gain) { gain = v - other; best = { q, lay, cost: u.cost }; } }
  if (!best) return; const tail = []; for (let k = end; k < st.pn; k++) tail.push([st.pk[k], st.pa[k], st.pb[k], st.ps[k], st.pl[k]]); st.pn = k0; put(DO.USE, 9, best.q); for (const [k, t] of best.lay) put(DO.STRIKE, k, t); let left = had - best.cost; for (const [k, a, b, s, l] of tail) { if (left < 1 || k !== DO.STEP && k !== DO.RAISE && k !== DO.DEMORALIZE && k !== DO.STRIDE) break; put(k, a, b); st.ps[st.pn - 1] = s; st.pl[st.pn - 1] = l; left--; }
  if (left > 0 && st.attacks + best.lay.length < 2) strikes(i, t0, x, y, left, 1, 0); else if (left > 0 && c.intimidation != null && c.mind !== "mindless" && !st.demo[t0 * MAX + i] && !has(t0, C.FRIGHTENED)) put(DO.DEMORALIZE, t0); else if (left > 0) spare(i, left, x, y);
}
const offNow = (i, t, x, y) => st.prone[t] === 1 || !!st.held[t] || has(t, C.OFFGUARD) > 0 || flanks(i, x, y, t);
export function think(i) { thinks(i); if (st.card[i].combos && st.pn) combine(i); if (st.card[i].preys) { if (!st.holds[i]) reachesFor(i); else feeds(i); } }
/* ... and to hold somebody it must take hold first: whoever has such a power begins with the limb that grabs, or with its bare arms (Grapple) when no Strike of its grabs and it has the actions for both */
function reachesFor(i) {
  const c = st.card[i]; if (has(i, C.FLEEING) || st.attacks > 1 || c.preys.every(q => q.quick && st.fed[i] > st.round)) return; let k = 0, x = st.x[i], y = st.y[i]; for (; k < st.pn && st.pk[k] !== DO.STRIKE; k++) { if (st.pk[k] !== DO.STRIDE && st.pk[k] !== DO.STEP && st.pk[k] !== DO.DEMORALIZE) return; if (st.pk[k] !== DO.DEMORALIZE) { x = st.pa[k]; y = st.pb[k]; } } if (k >= st.pn) return;
  const t = st.pb[k], left = st.left - k; if (left < 2 || !aims(i, t) || !canHold(i, t) || st.held[t]) return; const z = c.strikes.findIndex(s => s.grab === 1 && s.cost === 1 && inHand(i, s) && canHit(i, s, t, x, y));
  if (z >= 0) { if (k + 1 < st.pn && st.pk[k + 1] === DO.GRAB) return; st.pn = k; put(DO.STRIKE, z, t); put(DO.GRAB, z, t); return; }
  if (c.strikes.some(s => s.grab) || c.athletics == null || c.athletics < c.level + 7 /* not one who is no wrestler: it would only fall over */ || gapTo(i, x, y, t) > 5 || c.preys.some(q => q.tight)) return; st.pn = k; put(DO.GRAPPLE, -1, t);
}
/* HURTING WHOM IT HOLDS: when that is worth more than the blow (or the threat, or nothing) it stands in for. Never the way out of a hold: a turn with a move in it stays as it was */
const mean = p => p.flat + p.n * (p.d + 1) / 2;
function feeds(i) {
  const c = st.card[i], F = DO.STRIKE; for (let k = 0; k < st.pn; k++) if (st.pk[k] !== F && st.pk[k] !== DO.HOLD && st.pk[k] !== DO.DEMORALIZE && st.pk[k] !== DO.RAISE) return; if (has(i, C.FLEEING)) return;
  let n = st.attacks, used = 0; const pay = []; for (let k = 0; k < st.pn; k++) { const s = st.pk[k] === F ? c.strikes[st.pa[k]] : null; if (s && s.cost !== 1) return; pay.push(st.pk[k] === DO.HOLD ? 1e3 : s ? Math.max(0, worth(i, s, gapTo(i, st.x[i], st.y[i], st.pb[k]), n++, st.pb[k])) : 1); used++; }
  let best = null, gain = .5; c.preys.forEach((q, z) => { if (q.once && st.preyed >> z & 1 || q.quick && st.fed[i] > st.round || q.cost > st.left) return; for (let t = 0; t < st.n; t++) { if (!st.hold[t * MAX + i] || !aims(i, t) || !up(t) || q.tight && st.held[t] !== 2) continue; const had = has(t, C.DRAINED), drained = !q.drain ? 0 : had ? q.more && had < 4 ? 1 : 0 : q.drain, back = q.fresh && had ? 0 : q.heal || (q.leech ? 10 : 0);
      const v = (q.wrests && st.held[t] !== 2 ? .6 : 1) * (q.parts.reduce((a, p) => a + mean(p), 0) * (q.save ? .7 : 1) + drained * (q.wrests ? 9 : 6) /* drinkers want the blood before the blow */ + Math.min(back, st.mx[i] - st.hp[i]) + (q.ill.length ? 2 : 0) + (q.quick ? 8 : 0)); const free = st.left - used, out = Math.max(0, q.cost - free), lose = pay.slice(pay.length - out).reduce((a, b) => a + b, 0); if (out <= pay.length && v - lose > gain) { gain = v - lose; best = { z, t, out }; } } });
  if (best) { st.pn -= best.out; put(DO.USE, 10 + best.z, best.t); }
}
function thinks(i) { if (tears(i)) return; if (outOfFire(i)) return; if (st.cork && st.card[i].role) return corked(i); if (atBank(i)) return banked(i); if (wings(i)) return onWing(i, () => onFoot(i)); if (climber(i)) return onRock(i, () => onFoot(i)); onFoot(i); }
function onFoot(i) { mindOf(i); if (st.walks && !process.env.SIM_NO_REVIEW /* for places.test.mjs: the check must be seen to fail without it */) review(i); if (st.card[i].slips && st.pn && (st.pk[st.pn - 1] === DO.STRIDE || st.pk[st.pn - 1] === DO.STEP) && st.pn < st.left) bites(i, st.pa[st.pn - 1], st.pb[st.pn - 1], st.left - st.pn, true); }   /* a plan of moves alone, one action each: it ends on a foe, and bites */
/* R7, in a real place: THE WHOLE TURN WEIGHED. The mind above lays a turn by its rules, one branch at a time, and no branch asks what the turn as a whole comes to: so one runs three moves into four foes with no blow left, another arrives with a loaded crossbow and stops. Here one with a mind (not a beast, not the mindless, not a hero) lays a few other whole turns beside that one and takes the one that comes to most:
   what its blows expect (worth: damage an action), 2 for any other act, less 1.5 for each action it does nothing with, less the danger where the turn ends.
   Danger: the foes that would be at it there (beside it 1, within a Stride of it a half), shared out among itself and the friends within 15 feet, times how much of it one of them takes in a turn (a guess by his level against its own Hit Points), times what a turn of its own is worth. A kind that rushes in counts it at 0.4; one afraid at 1.5.
   The others: shoot from where it stands; strike whoever is in reach from where it stands; go toward them but stop a Stride short, and shoot or ready itself with what is left (not one that holds a post). The mind's own turn stays unless another beats it by `margin`. All FIRST GUESSES, Angel's. */
export const TURN = { other: 1.3, cover: .3, idle: 1, near: 30, pals: 15, bold: .4, afraid: 1.5, margin: .65, dared: .6, aim: 1.3 };   /* other, idle, margin: in blows of its own (`top`), so they grow with it. cover: Take Cover, two more AC, about a fifth fewer hits: far less than a blow. Counted as any other act (1.3) it kept archers from moving to a better shot (2026-12-30: 7 fights in 100) */
const kept = { pn: 0, pathN: 0, k: new Int32Array(60), path: new Int16Array(4 * MAXCELLS) };
const keepPlan = () => { kept.pn = st.pn; kept.pathN = st.pathN; for (let k = 0; k < st.pn; k++) { kept.k[5 * k] = st.pk[k]; kept.k[5 * k + 1] = st.pa[k]; kept.k[5 * k + 2] = st.pb[k]; kept.k[5 * k + 3] = st.ps[k]; kept.k[5 * k + 4] = st.pl[k]; } kept.path.set(st.path.subarray(0, st.pathN)); };
const layKept = () => { st.pn = kept.pn; st.pathN = kept.pathN; for (let k = 0; k < kept.pn; k++) { st.pk[k] = kept.k[5 * k]; st.pa[k] = kept.k[5 * k + 1]; st.pb[k] = kept.k[5 * k + 2]; st.ps[k] = kept.k[5 * k + 3]; st.pl[k] = kept.k[5 * k + 4]; } st.path.set(kept.path.subarray(0, kept.pathN)); };
/* A grenade splashes everybody within 5 feet of whom it is thrown at (SIM_LAYERS=1, 2026-12-31): more foes there is better, one of its own or itself is worse, by half again (OWN_SPLASH, a FIRST GUESS: it cares more for its own skin and its friends') */
const SPLASHES = process.env.SIM_LAYERS && !process.env.SIM_NO_SPLASH_CARE, OWN_SPLASH = 1.5;
export function splashed(i, s, t, x, y) { const each = s.splash.reduce((n, p) => n + p.n * (p.d + 1) / 2 + p.flat, 0); let v = 0; for (let j = 0; j < st.n; j++) { if (j === t || st.dead[j] || !up(j)) continue; const g = j === i ? gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) : gap(t, j); if (g <= 5) v += st.side[j] === st.side[i] ? -OWN_SPLASH * each : each; } return v; }
function turnWorth(i, x0, y0) {
  const c = st.card[i]; let x = x0, y = y0, v = 0, cost = 0, attacks = st.attacks, top = 0, dared = false;
  for (const s of c.strikes) if (inHand(i, s)) top = Math.max(top, s.avg * .5 / s.cost);
  for (let k = 0; k < st.pn; k++) { const d = st.pk[k]; cost += d === DO.RELOAD && c.runLoads && k && (st.pk[k - 1] === DO.STRIDE || st.pk[k - 1] === DO.STEP) || d === DO.FEINT ? 0 : d === DO.STRIDE || d === DO.STEP || d === DO.TUMBLE ? 1 : d === DO.STRIKE ? c.strikes[st.pa[k]].cost : 1;
    const light = d === DO.STRIDE && leaps(i, st.pl[k] - 1); if (!light && (d === DO.STRIDE || d === DO.TUMBLE || d === DO.RELOAD || d === DO.STRIKE && c.strikes[st.pa[k]].ranged) && watched(i, x, y)) dared = true; if (!light && (d === DO.STRIDE || d === DO.TUMBLE) && !dared) for (let q = st.ps[k]; q < st.ps[k] + st.pl[k] - 1; q++) { const u = st.path[q] % W; if (watched(i, u, (st.path[q] - u) / W)) { dared = true; break; } }   /* R8: under the eye of one it has seen strike at whoever moves off, shoots or loads beside him */
    if (d === DO.STRIDE || d === DO.STEP || d === DO.TUMBLE) { x = st.pa[k]; y = st.pb[k]; } else if (d === DO.STRIKE) { const s = c.strikes[st.pa[k]], t = st.pb[k]; v += Math.max(0, worth(i, s, gapTo(i, x, y, t), attacks, t)) * s.cost * (t === (st.will?.aim ?? -1) ? TURN.aim : 1) /* the one its nature or its order is after counts for more */; if (SPLASHES && s.splash.length && st.walks) v += splashed(i, s, t, x, y); attacks += s.counts ?? 1; } else v += (d === DO.COVER ? TURN.cover : d === DO.GUARD || d === DO.FEINT || d === DO.USE && st.pa[k] >= 2 ? 0 : TURN.other) * top; }
  if (c.formation && ranksAt(i, x, y) >= 2) v += MODULE.ranks * top;   /* "Formation" */
  v -= TURN.idle * top * Math.max(0, st.left - cost);
  let foes = 0, pals = 0, lvl = 0; for (let j = 0; j < st.n; j++) { if (j === i || !up(j) || st.gave[j]) continue; if (st.side[j] !== st.side[i]) { const g = gapTo(i, x, y, j); if (g <= 2 * TURN.near) { foes += g <= 5 ? 1 : g <= TURN.near ? .5 : .25; lvl = Math.max(lvl, st.card[j].level); } } else if (gapFt(x, y, st.sz[i], st.x[j], st.y[j], st.sz[j]) <= TURN.pals) pals++; }
  const w = st.will, bold = dangerOf(i, c.nature?.fights?.is?.rush ? TURN.bold : has(i, C.FRIGHTENED) ? TURN.afraid : 1);
  const takes = Math.min(1, (4 + 2 * Math.max(0, lvl)) / Math.max(1, st.hp[i])) * 2 * top; if (dared) { let l = 0; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && st.react[j]) l = Math.max(l, st.card[j].level); v -= TURN.dared * Math.min(1, (4 + 2 * Math.max(0, l)) / Math.max(1, st.hp[i])) * 2 * top; }
  turnWorth.top = top; return v - bold * foes / (1 + pals) * takes;
}
function review(i) {
  const c = st.card[i], w = st.will ?? { intent: -1, post: null };
  /* "Ghoul Whispers" ("holding on to whisper", its own page): at the one it holds, once, instead of a second or third blow at a poor chance (2026-12-31) */
  if (c.whispers && st.holds[i] && st.pn && st.pk[st.pn - 1] === DO.STRIKE) { let n = st.attacks, t = -1; for (let k = 0; k < st.pn - 1; k++) if (st.pk[k] === DO.STRIKE || st.pk[k] === DO.GRAB) n++; for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && up(v) && !st.cursed.has(v * MAX + i)) t = v; if (n && t >= 0) { st.pk[st.pn - 1] = DO.USE; st.pa[st.pn - 1] = 1; st.pb[st.pn - 1] = t; } }
  /* "Spear Parry" in place of a third blow (the owner, 2026-12-29: a third action "should almost never be used to make a 3rd attack") */
  if (c.parries && !st.parry[i] && st.pn && st.pk[st.pn - 1] === DO.STRIKE && c.strikes[st.pa[st.pn - 1]].cost === 1) { let n = st.attacks; for (let k = 0; k < st.pn - 1; k++) if (st.pk[k] === DO.STRIKE) n++; if (n >= 2) { st.pk[st.pn - 1] = DO.USE; st.pa[st.pn - 1] = 4; st.pb[st.pn - 1] = 0; } }
  if (c.role || c.build || c.mind === "mindless" || c.mind === "animal" && !gifted(c) || st.left <= 0 || st.holds[i] || stuck(i) || st.prone[i] || st.sky || wings(i)) return;
  /* R8: whatever it is about, flight too: it doesn't Stride off from beside one it has seen strike at whoever does. A Step out first, and then it thinks again */
  if (st.left >= 2 && st.pn && st.pk[0] === DO.STRIDE && !c.nature?.fights?.is?.rush && !c.scampers && watched(i, st.x[i], st.y[i])) { let k = 0; while (k + 1 < st.pn && (st.pk[k + 1] === DO.STRIDE || st.pk[k + 1] === DO.STEP)) k++; const to = (st.pb[k] * W + st.pa[k]) << 1; keepPlan(); st.pn = 0; st.pathN = 0; if (stepOut(i, st.x[i], st.y[i], st.diag, to)) { st.anew = true; return; } layKept(); }
  if (has(i, C.FLEEING)) return;
  if (w.intent === INTENT.FLEE || w.intent === INTENT.FETCH || w.intent === INTENT.YIELD) return; const posted = w.intent === INTENT.LURK; if (posted && (!w.post || st.hp[i] >= st.mx[i]) && !c.strikes.some(s => s.web) /* a web is thrown from where it waits */) return;   /* R8: one that keeps a post and waits there goes on waiting, until it is hurt: then it at least strikes or shoots back from where it stands */
  for (let k = 0; k < st.pn; k++) { const d = st.pk[k]; if (d !== DO.STRIDE && d !== DO.STEP && d !== DO.STRIKE && d !== DO.RAISE && d !== DO.COVER && d !== DO.DEMORALIZE && d !== DO.RELOAD) return; }   /* a power, a hold, a charge: the mind's own business */
  if (st.anew || err.row !== null) return;   /* a turn it means to think on again, or a mistake it is making on purpose: not weighed */
  const x = st.x[i], y = st.y[i], left = st.left, par = st.diag; let bestV = turnWorth(i, x, y), got = false; bestV += TURN.margin * turnWorth.top; keepPlan();
  /* what its own entry says outweighs the count: one that shoots "only when it can reach nobody" and has laid a blow hand to hand this turn doesn't stand off with a sling instead, however much safer (2026-12-30: bandits in a roadside ambush never came out of the brush) */
  const blow = () => { for (let k = 0; k < st.pn; k++) if (st.pk[k] === DO.STRIKE && !c.strikes[st.pa[k]].ranged) return true; return false; }, closes = (c.nature?.picks?.shoots === "only when it can reach nobody" || (handToHand(c) || shieldLine(c)) && foeGap(i, x, y) <= 5 && !has(i, C.FRIGHTENED)) && blow();   /* and a guard with a hero beside him doesn't shoot past that one at somebody far away */
  let tell = null; const tryIt = (lay, pay = 0, sure = 1, says = null) => { st.pn = 0; st.pathN = 0; lay(); if (!st.pn || closes && !blow() && !says) return; let v = turnWorth(i, x, y); v = (v + pay * turnWorth.top) * (v > 0 ? sure : 1); if (v > bestV) { bestV = v; got = true; tell = says; keepPlan(); } };
  if (c.mind !== "animal") {   /* a beast weighs only what its own abilities are for */
  tryIt(() => { const f = nearestHit(i, x, y, 2); if (f >= 0) strikes(i, f, x, y, left, 2, 0); });
  tryIt(() => { const f = nearestHit(i, x, y, 1); if (f >= 0) strikes(i, f, x, y, left, 1, 0); });
  if (!posted && watched(i, x, y)) tryIt(() => { const q = stepOut(i, x, y, par); if (!q) return; const f = nearestHit(i, q.x, q.y, 1); if (f >= 0) strikes(i, f, q.x, q.y, left - 1, 1, 0); else rest(i, left - 1, q.x, q.y); });   /* R8: a Step out from under that eye first */
  if (!posted && !w.post && st.stand < 0 && (farOf(i) > 0 || friendsComing(i))) tryIt(() => { const r = reachOf(i); if (r < 0) return; const to = flood(i, x, y, par, FAR, GOAL.REACH, -1, r); if (to < 0 || dist[to] <= 0) return; const keep = Math.max(weigh(i).keepOff, behindThem(i)); putWay(i, to, left, (u, v) => foeGap(i, u, v) >= keep); if (leg.used) rest(i, left - leg.used, leg.x, leg.y); });
  }
  for (const m of modulesOf(c)) if ((m.stays || !posted && !w.post) && m.when(i)) m.turns(i, Math.max(5, reachOf(i)), tryIt, { bladed, worth, strikes, rest, nearestHit, backOff, watched, tripper, keeps: (u, v) => !w.post || gapFt(u, v, st.sz[i], w.post.x, w.post.y, 1) <= w.post.feet });   /* the mind modules' turns (modules.mjs) */
  layKept(); if (got) tell?.(); if (got) st.weighed = (st.weighed ?? 0) + 1;
}
/** A swarm's bites at all in its space: when it stands on a foe, or will at the end of its moves, and its Strikes are worth less. */
function bites(i, x, y, left, moved = false) {
  const c = st.card[i]; let any = false; for (let k = 0; k < c.areas.length; k++) { const a = c.areas[k]; if (a.type !== "emanation" || a.size || a.cost > left || !areaReady(i, k)) continue; const g = caught(i, k, y * AIM + x, x, y); if (!g.foes) continue; let w = 0; for (const t of caughtIds) if (st.side[t] !== st.side[i]) w += gain(i, a, t); if (w <= strikesFor(i, x, y, moved ? 0 : me.par, a.cost)) continue; put(DO.AREA, k, y * AIM + x); any = true; break; } return any;
}
/* ---- the kinds of turn it could take, and which it takes ---- */
/* Each looks for the best turn of its kind the creature's card and the table allow, writes it as the plan and answers whether it found one. In the order they are looked at */
const KINDS_OF_TURN = [
  ["turnSwarm", c => c.slips, i => bites(i, me.x, me.y, me.left)],
  ["turnPower", c => c.areas.length > 0, area],
  ["turnTrample", c => !!c.trample, tramples],
  ["turnCharge", c => c.charges.length > 0, charges],
  ["turnFight", () => true, i => { const W_ = weigh(i); if (st.will !== null) { fighter(i, st.will.how); return true; } if (W_.readies) readies(i); fighter(i, { want: err.t >= 0 ? err.t : W_.picks ? choose(i) : W_.follows && W_.focus ? st.focus[st.side[i]] : -1, shots: W_.shoots > 0, flank: W_.flanks > 0, knock: W_.followUps, wait: W_.waits > 0 && W_.together > 0 }); return true; }]
];
/** The damage the plan as written is likely to do: its Strikes from where each is made, its powers at whom they catch. What scores one kind of turn against another. */
function worthOf(i) {
  const c = st.card[i]; let x = st.x[i], y = st.y[i], attacks = st.attacks, v = 0; for (let k = 0; k < st.pn; k++) { const kind = st.pk[k], a = st.pa[k], b = st.pb[k];
    if (kind === DO.STRIDE || kind === DO.STEP || kind === DO.CRAWL) { x = a; y = b; } else if (kind === DO.STRIKE) { const s = c.strikes[a]; v += Math.max(0, s.cost * worth(i, s, s.ranged ? gapTo(i, x, y, b) : 0, attacks++, b)); }
    else if (kind === DO.AREA) { const q = c.areas[a]; if (q.type === "mend" || q.type === "boon") v += pick(i, x, y, q.cost)?.worth ?? 0; else { caught(i, a, b, x, y); for (const t of caughtIds) if (st.side[t] !== st.side[i] && up(t)) v += gain(i, q, t); } }
    else if (kind === DO.TRAMPLE && runs(i, a, b)) v += trod.length * meanOf(c.trample.parts) / 2; }
  return v;
}
const keep = () => ({ k: st.pk.slice(0, st.pn), a: st.pa.slice(0, st.pn), b: st.pb.slice(0, st.pn), s: st.ps.slice(0, st.pn), l: st.pl.slice(0, st.pn), n: st.pn, path: st.path.slice(0, st.pathN), high: st.flying ? st.pathZ.slice(0, st.pathN) : null, pathN: st.pathN, mark: st.mark[1], maul: st.maul });
const lay = p => { st.pn = p.n; st.pathN = p.pathN; st.pk.set(p.k); st.pa.set(p.a); st.pb.set(p.b); st.ps.set(p.s); st.pl.set(p.l); st.path.set(p.path); if (p.high !== null) st.pathZ.set(p.high); st.mark[1] = p.mark; st.maul = p.maul; };
/** Scores a turn of each kind (100 for each point of the kind, and up to 99 for the damage it expects) and writes the best. A kind that can't come near what is already found, margin and all, isn't looked for: by the default table that is every kind after the first. */
function pickTurn(i) {
  const c = st.card[i], W_ = weigh(i), kinds = KINDS_OF_TURN.filter(k => k[1](c)).map(k => [W_[k[0]], k[2]]).sort((p, q) => q[0] - p[0]), from = { ...me }, pn = st.pn, pathN = st.pathN, mark = st.mark[1], maul = st.maul, found = []; let top = -1;
  for (let k = 0; k < kinds.length; k++) { const [v, make] = kinds[k]; if (100 * v + 99 < top - W_.tossTurn) break; if (found.length) { Object.assign(me, from); back(pn, pathN); st.mark[1] = mark; st.maul = maul; used.shield = used.scare = used.retch = false; }
    if (!make(i)) continue; if (!found.length && !(k + 1 < kinds.length && 100 * kinds[k + 1][0] + 99 >= 100 * v - W_.tossTurn)) return; const score = 100 * v + Math.min(99, worthOf(i)); found.push({ score, ...keep() }); top = Math.max(top, score); }
  const near = found.filter(p => p.score >= top - W_.tossTurn); if (near.length) lay(near.length > 1 ? near[W_.tossTurn ? toss(i, near.length, 2) : 0] : near[0]);
}
const anyFoe = i => { for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) return true; return false; };
/** Under --packet: it perceives no foe who is up. To where it last knew of one, or to a friend who is seen fighting somebody (st.seek: squares, the best first), as near as it can get; from there on (-1) to where it can see the most ground it can't see from here; with nothing to go by it waits. */
function looksRound(i) {
  const n = st.sz[i] / 2, dark = [], { x, y, par, left } = me; for (let q = 0; q < CELLS; q += 5) { const u = q % W, v = (q - u) / W; if (st.cells[q] < 2 && !open(x + n, y + n, u + .5, v + .5)) dark.push(u + .5, v + .5); } if (!dark.length || stuck(i)) return false;
  flood(i, x, y, par, pace(i) * left); let b = -1, w = 0; for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s] || dist[s] > pace(i) * left) continue; const c = s >> 1, u = c % W, v = (c - u) / W; if ((u + v) % 2 || !standable(i, u, v)) continue; let m = 0; for (let k = 0; k < dark.length; k += 2) if (open(u + n, v + n, dark[k], dark[k + 1])) m++; if (m > w || m === w && b >= 0 && dist[s] < dist[b]) { b = s; w = m; } }
  if (b < 0) return false; putWay(i, b, left); return leg.used > 0;
}
function search(i) {
  for (const q of st.seek) { if (q < 0) { if (looksRound(i)) return; continue; } const gx = q % W, gy = (q - gx) / W, walk = st.walks ? reach(st.cells, st.segs ?? [], [q]) : null, far = walk ? (x, y) => 5 * walk[y * W + x] /* R3a, in a real place: by the way there on foot, not as the crow flies: a nook nearer through the rock is no nearer */ : (x, y) => gapFt(x, y, st.sz[i], gx, gy, 1); if (!far(me.x, me.y)) continue; flood(i, me.x, me.y, me.par, FAR); let b = -1, d = far(me.x, me.y), n = 0;
    for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s]) continue; const c = s >> 1, x = c % W, y = (c - x) / W, g = far(x, y); if (g > d || g === d && (b < 0 || dist[s] >= n) || !standable(i, x, y)) continue; b = s; d = g; n = dist[s]; }
    /* R3d, in a real place. One with a mind doesn't run blind into a noise: while it is more than HUSH feet from it by the way there, it stops that far short and looks (next turn it sees who is there, and is its own creature). And one that has come to where it was going with actions left goes on to the next thing it knows of */
    if (b >= 0) { const wary = st.walks && st.card[i].mind !== "mindless" && st.card[i].mind !== "animal" && far(me.x, me.y) > HUSH; putWay(i, b, st.walks ? 1 : me.left, wary ? (u, v) => far(u, v) >= HUSH : null);   /* R7, in a real place: one move at a time, and it looks again after each: who comes into sight on the way is met as a foe in sight, with what is left of the turn */
      /* R7 takes the place of R3d's stop within the turn, on purpose: it looks after every move, so going on while it still sees nobody is not going in blind (the second reader's point 1, weighed and left: stopping at 30 feet with two actions over read as a wasted turn) */
      if (leg.used && st.walks && me.left > leg.used && !(!wary && far(leg.x, leg.y) <= 10)) { st.anew = true; return; }
      if (leg.used) { if (st.walks && !wary && me.left > leg.used && far(leg.x, leg.y) <= 10) { me.left -= leg.used; me.x = leg.x; me.y = leg.y; me.par = leg.par; continue; } return rest(i, me.left - leg.used, leg.x, leg.y); } } }
  rest(i, me.left, me.x, me.y);
}
function mindOf(i) {
  const c = st.card[i], left = st.left; if (left <= 0) return; st.back = 0; st.maul = weigh(i).fallen > 0 ? 1 : 0; used.shield = used.scare = used.retch = false;
  if (st.band !== null) commands(i); if (has(i, C.FLEEING)) return flee(i); if (st.will !== null) return act(i); if (st.mood !== null && breaks(i)) return; if (c.build) return hero(i); if (stuck(i) && heldFast(i)) return;
  if (c.role === "healer") return healer(i, left); if (c.role === "caster") return caster(i, left); if (!start(i, left)) return;
  if (c.role) { const front = c.role === "skirmisher" && nearestHit(i, me.x, me.y, 1) < 0 ? frontGap(i) : 0; return fighter(i, { team: true, dash: c.role === "skirmisher", back: Math.max(0, front - c.speed) }); }
  if (st.seek !== null && !anyFoe(i)) return holding() ? heed(i, st.mood, () => search(i)) : search(i); if (st.mood !== null && st.mood.mk !== null) return errs(i, st.mood, st.band === null ? () => pickTurn(i) : () => heed(i, st.mood, () => pickTurn(i))); if (st.band !== null) return heed(i, st.mood, () => pickTurn(i)); pickTurn(i);
}
/* what intent.mjs builds its turns from */
export { gain as gainOf, alone, area, best, escape as tryEscape, fighter, grip, heldFast, looks, nearestHit, pickTurn, reachOf, reaches, runOf, search, shoot, spare, strikes, toss, weigh, used, arm, worthOf, keep, lay, strikeOf, turnWorth };
