/* The fight itself: one fight is one function of (line-up, map, minds, seed). The rules played are in the README. The state is flat arrays,
   used again for every fight, so a fast run makes next to no garbage; a recording (`rec`) is written only when asked for. The rules' numbers are in
   rules.mjs; what a creature chooses is in brains.mjs; what must never happen is in referee.mjs. */
import { oppositeSides } from "../../scripts/flank.mjs";   /* "Flanking": the module's own copy of PF2e's test */
import { BOUND, CELLS, H, HARD, MAXCELLS, SOLID, TRUNK, W, resize } from "./maps.mjs";
import { SHOT, barsOf, cut, through as runsThrough } from "./boards/geometry.mjs";
import { BIT, DEAD_AT, Dice, attackPenalty, canTrip, damageMask, degreeOf, climbCost, HOUSE, dyingFrom, fallDamage, gapFt, gapHigh, oppositeHigh, FLIGHT_RULES, massive, rangePenalty, recovery, rollStrike, throughIwr as pastIwr } from "./rules.mjs";
import { record, refereeAct, refereeAim, refereeState } from "./referee.mjs";
import { aimArea } from "../../scripts/area.mjs";
import { isSpared } from "../../scripts/wording.mjs";
import { AT, C, C_NAME, VALUED_C } from "./powers.mjs";
import { AFTER_WORDS, E, SPENT, FEAR_WORDS, FRIGHT_WORDS } from "./events.mjs";
import { CAUSE, CAUSE_WORDS, INTENT_WORDS } from "./intents.mjs";
export { AT, C, C_NAME };

export const MAX = 24, STRIKES = 24, ROUNDS = 40, EFFECTS = 512, AREAS = 40, POOLS = 40;
/* the kinds of step a mind can plan; a and b are a Strike's index and its target, a square, or a friend */
export const DO = { STRIKE: 0, STRIDE: 1, STEP: 2, STAND: 3, KNOCKDOWN: 4, RELOAD: 5, HEAL: 6, CRAWL: 7, GRAB: 8, HOLD: 9, PUSH: 10, CONSTRICT: 11, TRIP: 12, GRAPPLE: 13, SHOVE: 14, ESCAPE: 15, DEMORALIZE: 16, RAISE: 17, RETCH: 18, AREA: 19, DISARM: 20, REGRIP: 21, PREY: 22, SURE: 23, CHARGE: 24, TRAMPLE: 25, FEINT: 26, LEAVE: 27, YIELD: 28, LIFT: 29, FLY: 30, DIVE: 31, COVER: 32, TUMBLE: 33, GUARD: 34, USE: 35 };
export const DO_NAME = ["strike", "stride", "step", "stand", "knockdown", "reload", "heal", "crawl", "grab", "hold", "push", "constrict", "trip", "grapple", "shove", "escape", "demoralize", "raise", "retch", "area", "disarm", "regrip", "name its prey", "sure strike", "charge", "trample", "twin feint", "leave", "yield", "pick up a body", "fly", "dive", "take cover", "tumble through", "guard a friend", "an ability of its own"];
/* what is counted, for each Mind and each hero's role */
export const COUNT = ["turns", "stride", "step", "stand", "first attack", "second attack", "third attack or later", "of those, ranged", "hits", "critical hits", "knockdown tried", "knockdown landed", "reload", "heal", "no action open", "actions unused", "actions unused with a foe in reach", "crawl", "grab tried", "grab landed", "hold kept", "push tried", "push landed", "constrict", "trip, grapple or shove", "of those, landed", "escape tried", "escaped", "demoralize", "foe frightened by it", "shield raised", "shield block", "reactive strike", "of those, hit", "retch", "area power", "foes caught by it", "action lost", "in a foe's aura", "slot spell", "font heal", "focus spell", "cantrip", "bonded item drained", "sneak attack", "nimble dodge", "sudden charge", "vicious swing", "intimidating strike", "swipe", "twin feint"];
export const WHO = ["mindless", "animal", "simple", "cunning", "tactician", "front-liner", "healer", "caster", "skirmisher"];
const N = Object.fromEntries(["turns", "stride", "step", "stand", "a1", "a2", "a3", "ranged", "hits", "crits", "kdTry", "kdDone", "reload", "heal", "idle", "unused", "unusedReach", "crawl", "grabTry", "grabDone", "hold", "pushTry", "pushDone", "constrict", "manTry", "manDone", "escTry", "escDone", "demo", "demoDone", "raise", "block", "react", "reactHit", "retch", "area", "caught", "lost", "aura", "slot", "font", "focus", "cantrip", "drain", "sneak", "dodge", "charge", "vicious", "scare", "swipe", "feint"].map((k, i) => [k, i]));
export const newCounts = () => new Int32Array(WHO.length * COUNT.length);

/** An aim is one number: y * 32 + x of the square a cone or line points at, or of a burst's corner. */
export const AIM = 32;
const i8 = n => new Int8Array(n), i16 = n => new Int16Array(n), i32 = n => new Int32Array(n);
/** The fight's state. One fight at a time in a process. */
export const st = {
  snares: [], snapped: [0, 0], corpses: [], eaten: new Set(), cursed: new Set(), leapt: 0, opened: new Map(), heard: new Map() /* in which round a hero last heard a cry meant only to frighten */, tongued: 0, parry: new Uint8Array(MAX), captured: 0, barks: 0, barked: 0, spur: new Uint8Array(MAX) /* told to hurry ("Bellowing Command") */, bellows: 0, spurred: 0, swept: 0, sweeps: 0, opens: 0, openUsed: 0, quick: -1, fromX: 0, fromY: 0, backers: 0, gift: null /* what the power it is using adds to this Strike (shapes.mjs) */, comboN: 0, comboOn: 0, comboed: 0, combos: 0, backs: 0, ducks: 0, late: null, blaze: null, fuel: null, wet: null, brave: 0, creatureCover: true, n: 0, round: 0, turns: 0, seed: 0, card: [], label: [], cells: new Uint8Array(MAXCELLS), solid: false, segs: null, bar: null, covers: null /* a real place (boards/): wall lines on the edges between squares, the steps they bar, the pieces that give cover */, occ: i8(MAXCELLS), low: i8(MAXCELLS), slip: i8(MAXCELLS) /* the Tiny one or the swarm in a square: it may share one with anybody but another such */, sl: i8(MAX), slips: 0, free: 0, freeHit: null /* what a charge still gives: moves, and a Strike */, focus: i32(2), mark: i32(2) /* whom a side's tacticians have agreed on */, up: i32(2),
  /* occ: who is awake in a square; low: the biggest one lying unconscious in it (the dead hold no square). woke: came round where it fell and has not left that square or stood up */
  side: i8(MAX), rk: i8(MAX), woke: i8(MAX), hp: i16(MAX), x: i16(MAX), y: i16(MAX), sz: i8(MAX), dying: i8(MAX), wounded: i8(MAX), prone: i8(MAX), out: i8(MAX), dead: i8(MAX), heals: i8(MAX), who: i8(MAX), load: i8(MAX * STRIKES), stock: i8(MAX * STRIKES) /* thrown weapons left, by the Strike that holds the count; -1: no limit */, order: i32(MAX), cur: 0,
  /* the turn being played */
  left: 0, budget: 0, fed: i32(MAX) /* to what round it is quickened (shapes.mjs: feed) */, attacks: 0, diag: 0, tried: i32(STRIKES) /* whom each Strike has been tried at this turn, a bit each */, swung: i8(STRIKES), missed: i8(STRIKES) /* its last try this turn missed */, fell: 0, died: 0, maul: 0, back: 0, shun: null /* squares a way may end in but not go on from (brains.mjs) */, lastDo: -1, lastStrike: -1, lastTarget: -1, lastHit: false, pen: 0,
  /* the plan being played: kind, a, b, and for a move where its squares are in `path` */
  /* what a monster thinks with under --packet (packet.mjs puts it there while it thinks): packet: it is on; acMore, saveMore: how much higher than its table's guess it takes a foe's AC and saves to be; seek: squares to look for a foe in when it perceives none (-1: wherever it can't see from here) */
  packet: false, acMore: null, saveMore: null, seek: null, will: null /* --natures: what it is about, its own fight memory (intent.mjs) */, mood: null /* --natures: the same for one without a written nature, whose morale is all that is kept (intent.mjs: breaks) */, band: null /* --bands: what it has in its head of its band (bands.mjs: viewOf) */,
  /* --flying: flying: it is on. z: how high each is, in squares (0: on the ground, and without the switch everybody always). flew: it has used a Fly this round. aloft: how many are in the air. ceil: how high the place is, in squares. sky: movement a dive still gives. pathZ: the height at each square of `path` */
  thirds: false /* a TRIAL (N11b), the owner's rule: a third Strike is almost never made unless it is likely to hit; a defence, something without the attack penalty or a better square instead (brains.mjs: weakThird) */, feros: 0, scuts: 0, tumbled: [0, 0] /* tries at Tumble Through, failed and passed */, swaps: 0, third: [0, 0, 0, 0] /* in this fight: third Strikes made though weak, given up for something else, for a better square, made because likely */, backs: false /* a TRIAL (N11a): one aware of its danger gives its last action, after two Strikes, to a Step out of every foe's reach (brains.mjs: backOff) */, backed: 0 /* how often in this fight */, squares: false /* a TRIAL (N10a): one with the mind for it compares the squares it could strike from (brains.mjs: compare) */, sqLog: null /* a trial script may put an array here: what was compared */,
  flying: false, winged: false, steep: false, z: i8(MAX), flew: i8(MAX), aloft: 0, ceil: 0, sky: 0, pathZ: i8(4 * MAXCELLS),
  pn: 0, pk: i32(12), pa: i32(12), pb: i32(12), ps: i32(12), pl: i32(12), path: i16(4 * MAXCELLS), pathN: 0,
  /* tier 2. cv: the value of each condition on each creature (condition * MAX + creature), the highest of the effects behind it; mx: its most HP now ("Drained" lowers it) */
  cv: i8(C_NAME.length * MAX), mx: i16(MAX), efN: 0, efWho: i8(EFFECTS), efKind: i8(EFFECTS), efVal: i8(EFFECTS), efSrc: i8(EFFECTS), efLeft: i16(EFFECTS), efAt: i8(EFFECTS), efDc: i8(EFFECTS), efEnd: i32(EFFECTS), efTag: i32(EFFECTS) /* what it hangs on: 0 nothing, 1 + a condition's number (it goes when that one goes), 100 + an affliction's number */,
  /* afflictions: ills[creature]: { id, ill, src, stage, wait (ends of its turns to the next save), most (to its end) } */
  ills: Array.from({ length: MAX }, () => []), illN: 0, auras: 0 /* how many creatures have one */, inside: i8(MAX * MAX) /* creature * MAX + bearer: which of the bearer's auras it is in, a bit each */, reeks: i8(MAX) /* sickened by a stench */, dark: new Int32Array(MAX) /* who hadn't noticed it when its turn began, a bit each ("Hidden Movement") */,
  pers: Array.from({ length: MAX }, () => []),
  /* holds: hold[victim * MAX + holder] 1 grabbed, 2 restrained; for how many more ends of the holder's turns; by which Strike. held: the worst on each victim; holds: how many it has hold of */
  hold: i8(MAX * MAX), holdLeft: i8(MAX * MAX), holdBy: i8(MAX * MAX), held: i8(MAX), holds: i8(MAX),
  sears: new Set() /* ... and burn worse than others */, closes: new Set() /* whose kind the heroes have seen heal by itself */, scald: i8(MAX), flares: [], pairN: 0, pairAt: -1, pairSaid: false, sank: false, regrown: 0, rent: 0, flailed: 0, diedWhole: 0,
  react: i8(MAX), raised: i8(MAX), took: i8(MAX) /* N11c, a TRIAL (only under `thirds`): it has Taken Cover; until it moves or attacks its standard cover is greater cover */, shHp: i16(MAX), seen: i8(MAX) /* has been seen to use Reactive Strike */, noEsc: i8(MAX), demo: i8(MAX * MAX), ward: i8(MAX) /* "Bodyguard's Defense": who guards it, or -1 */, grip: i8(MAX) /* "Disarm": 1 its grip is loosened, 2 its weapon is on the ground */, prey: i8(MAX) /* whom it has named, or -1 */, acted: i8(MAX) /* has begun a turn in this fight */, first: i32(MAX) /* the round in which it last dealt what it deals once a round */, areaAt: i32(MAX * AREAS), uses: i8(MAX * POOLS) /* how often each store of spells can still be drawn on */, noWard: i8(MAX) /* its shield of force has stopped a blow, and is gone for ten minutes */, sure: i8(MAX), immune: new Map(), reactors: i32(2),
  /* the heroes' own. flour: a flourish was used this turn. feint: the Strike being made is the second of a Twin Feint. drained: the bonded item is spent for the day. saw: how a creature's saves have come out so far (creature * 3 + save), all a player at the table knows of them. learnt: it was seen to be immune to something */
  flour: 0, feint: 0, walked: 0 /* a hero has gone its one Stride toward the foes this turn (party.mjs) */, drained: i8(MAX), saw: i8(MAX * 3), learnt: i8(MAX),
  /* the fight's setting (lineup.mjs). exitAt: squares from which one can leave the fight (exits: there are any). away: it has left; to everyone else it is as good as gone, so it is `dead` too, but it didn't die. gave: it has yielded and stands down (quit: how many of a side);
     gaveOnce: one yield a fight. nap: asleep, so it is up to be seen and struck but can do nothing. sheath: its weapon is still put away. hid: hidden until it acts. crept: what its Stealth for initiative came to, spied: a hero has found it since, vain: a hero's turns of finding nobody (all in a scenario only: see `unseen`). noisy: a fight can be heard. bears: whom it carries, or -1; borne: who carries it */
  anew: false, exits: false, exitAt: new Uint8Array(MAXCELLS), away: i8(MAX), gave: i8(MAX), gaveOnce: i8(MAX), quit: i32(2), nap: i8(MAX), sheath: i8(MAX), hid: i8(MAX), crept: new Int16Array(MAX), wary: new Int16Array(MAX), spied: i8(MAX), vain: i8(MAX), cracked: i8(MAX) /* its construct armor has broken */, noisy: false, bears: i8(MAX).fill(-1), borne: i8(MAX).fill(-1)
};
const outThen = i8(MAX);   /* who lay unconscious when the plan being played was made */
const dice = new Dice(), amt = i32(8), mask = i32(8), BLUDGEON = damageMask("bludgeoning"), PHYSICAL = damageMask("bludgeoning") & ~damageMask("fire") & ~BIT.bludgeoning;
let log = null, doer = -1, last = -1;   /* log: playFight's `log`, told of everything in events.mjs. doer: whose blow is falling, when that isn't whose turn it is; last: whose blow fell last */
let ours = null;   /* what the heroes have between them seen (plan.mjs): told of things, never asked */
let mem = null, burnt = null;   /* mem: the monsters' fight memory (packet.mjs), told of what happens and asked one thing only: whether a step that couldn't be made taught it something. burnt: the kind of lasting damage that is falling */
let rec = null, tally = null, eye = null;   /* eye: whoever keeps the event record (playFight's `watch`): told of things, never asked, and it changes nothing */
const A = { square: [0, 0], size: 1 }, B = { square: [0, 0], size: 1 }, M = { square: [0, 0], size: 1 };   /* handed to the module's oppositeSides */

export const nameOf = i => st.label[i];
const d20 = i => { const f = dice.d20(); log?.note(E.D20, i, f, 0); return f; };
const say = text => { if (rec) rec.push(text); };
const spot = i => `[${st.x[i]}, ${st.y[i]}]`;
const count = (i, k, by = 1) => { if (tally) tally[st.who[i] * COUNT.length + k] += by; };

/** Is this one up: alive and awake? */
export const up = i => !st.dead[i] && !st.out[i];
/** Up, but no part of the fight just now: asleep, or it has yielded. */
/** A creature with a nature has taken up another intent, or a post: into the record and the events. The mind says it, the engine only passes it on. */
export function intends(i, intent, cause, post = null) { if (post) { log?.note(E.POST, i, post.y * W + post.x, post.feet); say(`  ${nameOf(i)} guards the ${post.feet} feet round [${post.x}, ${post.y}].`); } if (intent >= 0) { log?.note(E.INTENT, i, intent, cause); say(`  ${nameOf(i)} means to ${INTENT_WORDS[intent]}: ${CAUSE_WORDS[cause]}.`); } }
/** ... and that its morale has turned: what it does about it, the first cause, all causes as bits (E.MORALE). told: `intends` has said the first already. */
export function breaksNow(i, intent, cause, mask, told) { log?.note(E.MORALE, i, intent, mask); if (!rec) return; if (!told) say(`  ${nameOf(i)} means to ${INTENT_WORDS[intent]}: ${CAUSE_WORDS[cause]}.`); const more = CAUSE_WORDS.map((w, k) => k === CAUSE.HURT ? "its own wounds" : w).filter((_, k) => k !== cause && k < CAUSE.SPRUNG /* no bit of its own: a mask has 32 */ && mask >> k & 1); if (more.length) say(`    What weighs on it too: ${more.join("; ")}.`); }
/** ... and that it had the cause for a mistake, and what came of it (E.MISTAKE). text: the mistake in words, when it shows. */
export function errsNow(i, which, how, text) { log?.note(E.MISTAKE, i, which, how); if (how === 1 || how === 2) eye?.erred?.(i); if (text) say(`  ${nameOf(i)}'s mistake, ${text}`); }
/** ... the band's (--bands): an order in words, and who heard it; what a member made of it; who leads now. */
export function ordersNow(i, arg, part, words, heard, why) { log?.note(E.ORDER, i, arg, part); say(`  ${nameOf(i)} orders: ${words}.`); for (const [j, w] of heard) log?.note(E.HEARD, j, i, w); if (!rec) return; const got = heard.filter(h => !h[1]).map(h => nameOf(h[0])), not = heard.filter(h => h[1] > 1).map(h => `${nameOf(h[0])} (${why[h[1]]})`); say(`    ${got.length ? `Heard by ${got.join(", ")}.` : "Nobody heard it."}${not.length ? ` Not by ${not.join(", ")}.` : ""}`); }
export function heedsNow(i, how, why, words) { log?.note(E.HEED, i, how, why); if (how === 1) eye?.erred?.(i);   /* what it does on an order is no fault of its own mind */ if (how === 0 || how === 1 || how === 3) say(`  ${nameOf(i)} ${["ignores the order", "follows the order against its own choice", "", "can't follow the order"][how]}${words ? `: ${words}` : ""}.`); }
export function leadsNow(was, now, how) { log?.note(E.LEADER, was, now, how); say(how === 2 ? `  ${nameOf(was)} is back in the fight and leads the band again.` : `  ${nameOf(was)}, the band's leader, has fallen. ${now >= 0 ? `${nameOf(now)} leads now.` : how ? "The band falls apart: its orders are gone." : "Nobody is left to lead."}`); }
export function fetchesNow(i, why, how) { log?.note(E.FETCH, i, why, how); if (how !== 1) ours?.goes?.(i); say(how === 1 ? `  ${nameOf(i)} would run for help (${CAUSE_WORDS[why]}), but there is no one to fetch.` : how === 3 ? `  ${nameOf(i)} falls back to the others, and calls for them.` : `  ${nameOf(i)} calls out and runs for ${how ? "its life, and for " : ""}help: ${CAUSE_WORDS[why]}.`); }
/** One who has just come has looked round and weighed its morale. what: a place in FINDS_WORDS; how: as E.BACK's; words: what it found; intent and mask: for its MORALE event when it stays (else `breaksNow` tells that). */
export function findsNow(i, what, how, words, intent, mask) { log?.note(E.FINDS, i, what, how); say(`  ${nameOf(i)} ${how === 1 ? "came back" : "arrived"} to find ${words}: ${["it joins them", "it attacks all the same", "it turns back", "it lays down its arms"][what]}.`); if (intent < 0) return; log?.note(E.MORALE, i, intent, mask); if (rec && mask) say(`    What weighs on it: ${CAUSE_WORDS.map((w, k) => k === CAUSE.HURT ? "its own wounds" : w).filter((_, k) => k < 32 && mask >> k & 1).join("; ")}.`); }
/** ... and that it is frightened, and what it does about it (E.FEAR). causes: bits of FRIGHT_WORDS. A turn lost to fear is no waste of its mind's. */
export function fearsNow(i, act, causes) { log?.note(E.FEAR, i, act, causes); if (act < 7) eye?.erred?.(i); if (!rec) return; const why = FRIGHT_WORDS.filter((_, k) => causes >> k & 1).join("; "); say(`  ${nameOf(i)} ${act === 7 ? "" : "is afraid and "}${FEAR_WORDS[act]}${why ? `: ${why}` : ""}.`); }
export function sendsNow(i, j, heard) { say(`  ${nameOf(i)} sends ${nameOf(j)} for help${heard ? "" : ", but it doesn't hear that"}.`); }
export function keptNow(i) { log?.note(E.KEPT, i, 0, 0); say(`  ${nameOf(i)} would give up, but its orders hold it.`); }
export const idle = i => st.nap[i] === 1 || st.gave[i] === 1;
export const gap = (i, j, reach = 0) => st.z[i] !== st.z[j] ? gapHigh(st.x[i], st.y[i], st.sz[i], st.z[i], st.x[j], st.y[j], st.sz[j], st.z[j], reach) : gapFt(st.x[i], st.y[i], st.sz[i], st.x[j], st.y[j], st.sz[j], reach);
/** The same were i at (x, y), at the height it has now (0 for everybody without --flying). */
export const gapTo = (i, x, y, j, reach = 0) => st.z[i] !== st.z[j] ? gapHigh(x, y, st.sz[i], st.z[i], st.x[j], st.y[j], st.sz[j], st.z[j], reach) : gapFt(x, y, st.sz[i], st.x[j], st.y[j], st.sz[j], reach);

/** Would i go for j? A foe that is up and hasn't yielded; a fallen one too while st.maul is set (the mind sets it at the start of each turn it thinks). */
export const aims = (i, j) => st.side[j] !== st.side[i] && !st.dead[j] && !st.gave[j] && (st.maul === 1 && !sparesDown(i) || up(j));
/* THE OWNER'S RULE (2026-12-29): no monster picks a hero who is down. It wins over whatever a nature or a mistake says, in a real place (st.walks); the older boards keep their recorded behaviour. SIM_DOWNED: for measuring what the rule changes */
const DOWNED = !!process.env.SIM_DOWNED; export const sparesDown = i => st.walks && st.side[i] === 1 && !DOWNED;
/** Feet from i, standing at (x, y), to the nearest foe that is up and hasn't yielded. */
export function foeGap(i, x, y) { let d = 1e9; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && !st.gave[j]) { const g = gapTo(i, x, y, j); if (g < d) d = g; } return d; }

/* ---- the map ---- */
/** "Line of Effect": is there a straight line from inside one creature's space to inside the other's that meets no wall? The module asks the same
    of the same points (each square's middle and four points near its corners: `effectBetween`, scripts/area.mjs), but walks wall segments; this walks solid
    squares, so each checks the other. Trunks don't stop it. */
const POINTS = [.5, .5, .2, .2, .8, .2, .2, .8, .8, .8];
st.lit = null; st.bearers = []; st.map = null;
/* LIGHT AND DARK (only on a board that says it is dark: map.dark; st.lit is null everywhere else). Each square is bright (2), dim (1) or dark (0): daylight outside, fires and lamps
   as far as their light reaches with a clear line, and the light two of the heroes carry (bright to 20 feet, dim to 40: a torch, or the Light cantrip). A creature with darkvision sees
   everywhere; with low-light vision dim is as bright. For the others, SIMPLIFIED from "Concealed" and "Hidden": a foe in the dark more than 5 feet off can't be aimed at at all
   (the rules would let one guess at its square with a flat 11), and a Strike or a one-target power at a foe in dim light needs a flat 5. */
/* a precise sense that needs no light (an ooze's motion sense, a mole's tremorsense): within its feet it is as good as sight; and with no eyes at all there is nothing beyond it */
const feels = i => { let v = 0; for (const o of st.card[i].senses ?? []) if (o.acuity === "precise" && !/vision/i.test(o.type)) v = Math.max(v, o.range ?? 1e9); return v; };
const eyesOf = i => { const s = st.card[i].senses; if (!s) return 0; let v = 0; for (const o of s) { const t = o.type ?? o; if (/darkvision/i.test(t)) return 2; if (/low-light/i.test(t)) v = 1; } return v; };
export function lightAt(x, y) { let v = st.lit[y * W + x]; if (v === 2) return 2; for (const j of st.bearers) { if (st.dead[j]) continue; const d = gapFt(x, y, 1, st.x[j], st.y[j], 1); if (d <= 40 && (d <= 20 ? v < 2 : v < 1) && open(x + .5, y + .5, st.x[j] + .5, st.y[j] + .5)) v = d <= 20 ? 2 : 1; if (v === 2) break; } return v; }
/** How the one whose turn it is sees a foe standing at (bx, by) from (ax, ay): 2 plainly, 1 concealed, 0 not at all. */
export function seenFrom(ax, ay, bx, by) { const i = st.order[st.cur]; if (i === undefined) return 2; const far = feels(i); if (far && gapFt(ax, ay, 1, bx, by, 1) <= far) return 2; const e = eyesOf(i); if (e === 2) return 2; const v = lightAt(bx, by); return v === 2 || v === 1 && e === 1 ? 2 : v === 1 ? 1 : gapFt(ax, ay, 1, bx, by, 1) <= 5 ? 1 : 0; }
const foeAt = (x, y) => { const i = st.order[st.cur]; if (i === undefined) return false; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && !st.dead[j] && x >= st.x[j] && x < st.x[j] + st.sz[j] && y >= st.y[j] && y < st.y[j] + st.sz[j]) return true; return false; };
export function loe(ax, ay, as, bx, by, bs) {
  if (st.lit !== null && foeAt(bx, by) && !seenFrom(ax, ay, bx, by)) return false;
  return lines(ax, ay, as, bx, by, bs);
}
/** The same line without the light: does any part of the one square see any part of the other? */
export function lines(ax, ay, as, bx, by, bs) {
  if (!st.solid && st.segs === null) return true;
  const x0 = Math.min(ax, bx), y0 = Math.min(ay, by), x1 = Math.max(ax + as, bx + bs) - 1, y1 = Math.max(ay + as, by + bs) - 1; let any = st.segs !== null;
  for (let y = y0; y <= y1 && !any; y++) for (let x = x0; x <= x1; x++) if (st.cells[y * W + x] === SOLID) { any = true; break; }
  if (!any) return true;
  if (clear(ax + as / 2, ay + as / 2, bx + bs / 2, by + bs / 2, x0, y0, x1, y1)) return true;
  for (let i = 0; i < as * as; i++) for (let j = 0; j < bs * bs; j++) for (let p = 0; p < 10; p += 2) for (let q = 0; q < 10; q += 2)
    if (clear(ax + i % as + POINTS[p], ay + Math.floor(i / as) + POINTS[p + 1], bx + j % bs + POINTS[q], by + Math.floor(j / bs) + POINTS[q + 1], x0, y0, x1, y1)) return true;
  return false;
}
function clear(px, py, qx, qy, x0, y0, x1, y1) {
  const dx = qx - px, dy = qy - py; if (st.segs !== null && cut(st.segs, px, py, qx, qy, SHOT)) return false;   /* a real place: a wall line on the edge between two squares stops it too */
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (st.cells[y * W + x] !== SOLID) continue;
    /* does the line touch this square? (the slab test; its edge counts, so a line can't slip along the seam between two walls) */
    let t0 = 0, t1 = 1;
    if (dx === 0) { if (px < x || px > x + 1) continue; } else { const a = (x - px) / dx, b = (x + 1 - px) / dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (dy === 0) { if (py < y || py > y + 1) continue; } else { const a = (y - py) / dy, b = (y + 1 - py) / dy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
    if (t0 <= t1 + 1e-9) return false; }
  return true;
}
/** "Cover" (Player Core): draw a line from the middle of the attacker's space to the middle of the target's. Through something that blocks: standard cover, +2 AC. Through a creature: lesser, +1, or
    standard when that creature is two or more sizes bigger than both. Only the best counts. THE TEST HERE, an approximation (Foundry's own cover comes from its walls and from modules, and may differ):
      blocked ground (a wall's square or a trunk's): the line touches the closed 5-foot square; its edge or a corner is enough ("grazes"). Within the attacker's reach (its longest melee Strike's, 5 feet at least) it has to run through the inside
      a creature: the line runs through the inside of its space; along an edge or over a corner is not enough. The fallen give none, nor does anyone who shares the attacker's or the target's space. (`creatureCover: false` leaves creatures out.)
    A target with no line of effect at all can't be attacked (`loe`), so greater cover never comes up. */
/** N11c: standing at (x, y), from how many foes on their feet does i have standard cover? The line is the same both ways, so the shooter's test is used the other way round. */
export function sheltered(i, x, y, fallen = false /* count those who went down too: the wall is still there */) { let n = 0; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && (fallen || up(j) && !st.gave[j]) && coverOf(i, x, y, j, true) >= 2) n++; return n; }
const KEEPS_COVER = new Set([32 /* COVER */, 17 /* RAISE */, 5 /* RELOAD */, 18 /* RETCH */, 16 /* DEMORALIZE */]);
export function coverOf(i, x, y, t, back = false /* the other way round: what i has from t */) {
  const n = st.sz[i], m = st.sz[t], bx = st.x[t], by = st.y[t], px = x + n / 2, py = y + n / 2, qx = bx + m / 2, qy = by + m / 2;
  const x0 = Math.max(0, Math.ceil(Math.min(px, qx)) - 1), x1 = Math.min(W - 1, Math.floor(Math.max(px, qx))), y0 = Math.max(0, Math.ceil(Math.min(py, qy)) - 1), y1 = Math.min(H - 1, Math.floor(Math.max(py, qy)));
  const long = Math.max(5, st.card[i].reach), least = gapFt(x, y, n, bx, by, m, long) <= long ? 1e-9 : -1e-9;
  for (let v = y0; v <= y1; v++) for (let u = x0; u <= x1; u++) if (st.cells[v * W + u] >= TRUNK && st.cells[v * W + u] !== BOUND && inLine(px, py, qx, qy, u, v, 1) >= least) return 2;
  if (st.covers !== null && (back ? behind(qx, qy, px, py, m / 2, n / 2) : behind(px, py, qx, qy, n / 2, m / 2))) return 2;
  let best = 0; if (!st.creatureCover || st.z[i] !== st.z[t] /* no cover worked out in height: whoever stands below isn't in the way */) return 0;
  for (let j = 0; j < st.n; j++) { if (j === i || j === t || !up(j) || st.z[j] !== st.z[t]) continue; const s = st.sz[j], u = st.x[j], v = st.y[j];
    if (u < x + n && x < u + s && v < y + n && y < v + s || u < bx + m && bx < u + s && v < by + m && by < v + s) continue;
    if (inLine(px, py, qx, qy, u, v, s) > 1e-9) { if (st.rk[j] >= Math.max(st.rk[i], st.rk[t]) + 2) return 2; best = 1; } }
  return best;
}
/* a real place: the line runs through the inside of a piece that gives standard cover (a table, a bar, casks, a tall cupboard), and the one who strikes isn't standing in it */
/* OVER HIS OWN WALL (the owner's ruling, 2026-12-30: "No, she shoots over it freely"; in real places, st.walks; SIM_OWN_WALL=1 takes it out): who stands right behind a low piece shoots over it, and the one he shoots at far off has nothing from it, unless that one stands at it too. "Special Circumstances" (Player Core 424): "If you're right next to an arrow slit, you can shoot without penalty"; for the rest the GM decides. So cover need not be the same both ways */
const OWN_WALL = !!process.env.SIM_OWN_WALL, at = (c, x, y, h) => x + h >= c[0] - 1e-9 && x - h <= c[0] + c[2] + 1e-9 && y + h >= c[1] - 1e-9 && y - h <= c[1] + c[3] + 1e-9;
function behind(px, py, qx, qy, ph = 0, qh = 0) { for (const c of st.covers) { if (!OWN_WALL && st.walks && ph && at(c, px, py, ph) && !at(c, qx, qy, qh)) continue; if (px > c[0] && px < c[0] + c[2] && py > c[1] && py < c[1] + c[3]) continue; if (runsThrough(px, py, qx, qy, c[0], c[1], c[2], c[3]) > 1e-9) return true; } return false; }
/** a real place: is the step of i, n squares wide, from (x, y) to the neighbour (nx, ny) barred by a wall line? */
export function barred(x, y, nx, ny, n) { const dx = nx - x, dy = ny - y; let d = 0; while (DX[d] !== dx || DY[d] !== dy) d++; for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) if (st.bar[(y + v) * W + x + u] & 1 << d) return true; return false; }
/* how much of the line lies in the square block at (u, v), s wide: over 0 inside it, 0 a mere touch, under 0 not at all. A line that only runs along an edge is a touch. */
function inLine(px, py, qx, qy, u, v, s) {
  let t0 = 0, t1 = 1, edge = false; const dx = qx - px, dy = qy - py;
  if (dx === 0) { if (px < u || px > u + s) return -1; if (px === u || px === u + s) edge = true; } else { const a = (u - px) / dx, b = (u + s - px) / dx; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  if (dy === 0) { if (py < v || py > v + s) return -1; if (py === v || py === v + s) edge = true; } else { const a = (v - py) / dy, b = (v + s - py) / dy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  return edge ? Math.min(0, t1 - t0) : t1 - t0;
}
/** Could creature i end a move at (x, y)? "Moving Through a Creature's Space": never in a square someone awake is in. "Prone and Incapacitated Creatures": it can share
    the space of one that is unconscious or dead, if that one is its size or smaller. (The dead hold no square here, whatever their size: for a bigger body that is the GM's choice.) */
/* A SWARM POURS (a trial, SIM_LAYERS; THE OWNER'S RULING, 2026-12-30: no rule was found that says it either way; GM Core 334: "most swarms, the individual creatures that make up that mass are Tiny"). A mass of tiny things goes where one of them fits: of its square block some may be wall, as long as what is left hangs together and touches what it covered before. Drawn walls between squares (segs) still stop it */
const POURS = !!process.env.SIM_LAYERS, pours = i => POURS && st.sz[i] === 2 && st.card[i].slips && !st.z[i] && (st.card[i].traits ?? []).includes("swarm");
const shows = (x, y) => { let m = 0; for (let k = 0; k < 4; k++) if (st.cells[(y + (k >> 1)) * W + x + (k & 1)] < TRUNK) m |= 1 << k; return m === 6 || m === 9 ? 0 : m; };   /* two squares corner to corner don't hang together */
function flows(x, y, nx, ny) { const a = shows(x, y), b = shows(nx, ny); if (!a || !b) return false; for (let k = 0; k < 4; k++) if (a & 1 << k) for (let l = 0; l < 4; l++) if (b & 1 << l && Math.abs(x + (k & 1) - nx - (l & 1)) + Math.abs(y + (k >> 1) - ny - (l >> 1)) <= 1) return true; return false; }
export function standable(i, x, y) {
  const n = st.sz[i]; if (x < 0 || y < 0 || x + n > W || y + n > H) return false; if (st.aloft || st.z[i]) { for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) if (st.cells[v * W + u] >= TRUNK) return false; if (!clearAt(i, x, y, st.z[i])) return false; if (st.z[i]) return soars(i) || clings(i, x, y); }
  const pour = pours(i); if (pour && !shows(x, y)) return false;
  for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { const q = v * W + u; if (st.cells[q] >= TRUNK) { if (pour) continue; return false; } if (st.slips || st.sl[i] /* up in the air it isn't counted among them */) { const z = st.slip[q]; if (st.sl[i]) { if (z >= 0 && z !== i) return false; continue; } if (z >= 0 && !over(i, z)) return false; } const o = st.occ[q], f = st.low[q]; if (o >= 0 && o !== i || f >= 0 && f !== i && st.rk[f] > st.rk[i]) return false; }
  return true;
}
/** Is the air clear for i at (x, y), z squares up: nobody who is in the air, or whom it would be above, takes up any of that room? (Two on the ground are `occ`'s to say.) */
export function clearAt(i, x, y, z, most = 1e9) { const n = st.sz[i]; for (let j = 0; j < st.n; j++) if (j !== i && !st.dead[j] && (z || st.z[j]) && !(st.out[j] && !z) && st.x[j] < x + n && x < st.x[j] + st.sz[j] && st.y[j] < y + n && y < st.y[j] + st.sz[j] && st.z[j] < z + n && z < st.z[j] + st.sz[j]) return false; return true; }
/* IN THE WATER (real places only; a scenario's pieces "water"): deep, calm water, fought at its surface. st.wet: which squares. "Aquatic Combat" (Player Core 437, and GM Core 30: also when only one side is in the water): off-guard without a swim Speed; -2 to blows that
   bludgeon or slash (not the unarmed ones of the amphibious and the aquatic); resistance 5 to acid and fire. "Swim" (Player Core 235): calm water is an automatic critical success, 15 feet an action, about half of a Stride: slow ground for whoever has no swim Speed, plain for
   whoever has. A creature that breathes only water ("Aquatic") doesn't leave it. Left out: going under (and with it ranges halved, holding one's breath, sinking when no action went into swimming), currents, being hidden by the water */
export const inWater = (i, x = st.x[i], y = st.y[i]) => { if (st.wet === null || st.z[i]) return false; for (let v = y; v < y + st.sz[i]; v++) for (let u = x; u < x + st.sz[i]; u++) if (st.wet[v * W + u]) return true; return false; };
/* it sets out from the water at its swim Speed, and comes ashore on legs hardly worth the name: each dry square counts double (its land Speed is at most two thirds of the other) */
const lame = i => { const c = st.card[i]; return c.swims > 0 && 2 * c.swims >= 3 * c.squares && inWater(i); };
const allWet = (i, x, y) => { for (let v = y; v < y + st.sz[i]; v++) for (let u = x; u < x + st.sz[i]; u++) if (!st.wet[v * W + u]) return false; return true; }, damp = new Map();
const iwrOf = i => { const w = st.card[i].iwr; if (!inWater(i)) return w; let d = damp.get(w); if (!d) damp.set(w, d = { ...w, res: [...w.res, { m: BIT.fire | BIT.acid, ex: 0, v: 5 }] }); return d; };
/** Its blow goes through water: one of the two is in it, and it cuts or crushes. */
const slowed = (i, s, t, x, y) => st.wet !== null && !s.spell && s.parts.length > 0 && !(s.parts[0].mask & BIT.piercing) && (s.parts[0].mask & (BIT.slashing | BIT.bludgeoning)) !== 0 && !(st.card[i].wetborn && s.traits.includes("unarmed")) && (inWater(i, x, y) || inWater(t));
/* A HOUSE ON FIRE (real places only; a scenario's pieces "blaze" and "fuel"). st.blaze: which squares burn; st.fuel: which can. "Hazardous terrain damages you whenever you move through it" (Player Core 423); how much is the GM's: "Minor 1d6-2d6" (GM Core 90): 1d6 for going through flames or being pushed into them, 2d6 for a turn that ends in them.
   Each round every square that can burn beside one that does catches on a d20 of HEAT.catches or less (Angel's). From round HEAT.smoke on the smoke hides: "creatures viewed through significant amounts of smoke" are concealed (GM Core 97): here, when either stands on ground that can burn, more than 5 feet apart.
   LEFT OUT: holding one's breath, burning walls and roofs that fall, clothes that catch, putting it out, a fire set in the fight. */
export const HEAT = { pass: 1, stay: 2, catches: 6, smoke: 2 };
/** Would i, standing at (x, y), stand in flames? */
export const alight = (i, x, y) => { if (st.blaze === null) return false; for (let v = y; v < y + st.sz[i]; v++) for (let u = x; u < x + st.sz[i]; u++) if (st.blaze[v * W + u]) return true; return false; };
function singe(i, n, words) { let d = 0; for (let k = 0; k < n; k++) d += st.sparks.int(6) + 1; amt[0] = d; mask[0] = damageMask("fire"); d = soak(i, throughIwr(amt, mask, 1, iwrOf(i))); say(`    ${nameOf(i)} ${words}: ${d} fire damage: ${st.hp[i]} -> ${Math.max(0, st.hp[i] - d)} HP.`); st.singed[st.side[i]]++; burnt = "fire"; hurt(i, d, false, i); burnt = null; }
function spread() { const was = Uint8Array.from(st.blaze); let n = 0; for (let q = 0; q < CELLS; q++) { if (was[q] || !st.fuel[q]) continue; const x = q % W, y = (q - x) / W; let m = 0; if (x && was[q - 1]) m++; if (x + 1 < W && was[q + 1]) m++; if (y && was[q - W]) m++; if (y + 1 < H && was[q + W]) m++; let hit = false; for (let k = 0; k < m; k++) if (st.sparks.d20() <= HEAT.catches) hit = true; if (hit) { st.blaze[q] = 1; n++; } } if (n) say(`  The fire spreads: ${n} more square${n === 1 ? "" : "s"}.`); }
/* has the fire closed every way out of what can burn? then one goes through it all the same */
function hemmed(i) { if (!st.fuel[st.y[i] * W + st.x[i]]) return false; flood(i, st.x[i], st.y[i], 0, CELLS); for (let s = 0; s < CELLS * 2; s++) if (dist[s] !== 32767 && !st.fuel[s >> 1]) return false; return true; }
/** One square of a move: its cost in squares, or 0 when it can't be made. par: an odd number of diagonals taken so far this turn.
    "Grid Movement": 5 feet a square, every second diagonal 10, counted over the whole turn. "Difficult Terrain": 5 feet more for a square of it entered (a
    big creature pays for the worst square it enters). "Moving Through a Creature's Space": a friend's yes, and a foe's who has yielded ("a willing creature"); any other foe's no,
    but for a fallen one of its own size or smaller ("Prone and Incapacitated Creatures"; the module itself still counts every fallen one as in the way). A diagonal can't cut the corner of a solid wall (how this map's walls are defined: Foundry stops a token at a wall's corner). */
export function stepCost(i, x, y, nx, ny, par) {
  if (st.blaze !== null && !st.brave && alight(i, nx, ny) && !alight(i, x, y)) return 0;   /* nobody walks into the flames of his own will */
  const swims = st.wet !== null && st.card[i].swims > 0, crawls = swims && lame(i) && !inWater(i, nx, ny) ? 1 : 0; if (swims && st.card[i].gills && !allWet(i, nx, ny) && allWet(i, x, y)) return 0;
  const n = st.sz[i], diag = nx !== x && ny !== y; let hard = 0;
  if (nx < 0 || ny < 0 || nx + n > W || ny + n > H) return 0; if (st.bar !== null && barred(x, y, nx, ny, n)) return 0; if (st.z[i]) { for (let v = ny; v < ny + n; v++) for (let u = nx; u < nx + n; u++) if (st.cells[v * W + u] >= TRUNK) return 0; return diag ? 1 + par : 1; } /* pushed in the air */ if (st.aloft && inAir(i, nx, ny)) return 0;
  const pour = pours(i); if (pour && !flows(x, y, nx, ny)) return 0;
  for (let v = ny; v < ny + n; v++) for (let u = nx; u < nx + n; u++) { const q = v * W + u, c = st.cells[q]; if (c >= TRUNK) { if (pour) continue; return 0; } const o = st.sl[i] ? -1 : st.occ[q], f = st.sl[i] ? -1 : st.low[q]; if (st.slips && !st.sl[i] && st.slip[q] >= 0 && st.side[st.slip[q]] !== st.side[i] && !over(i, st.slip[q])) return 0; if (o >= 0 && o !== i && st.side[o] !== st.side[i] && !st.gave[o] || f >= 0 && f !== i && st.side[f] !== st.side[i] && st.rk[f] > st.rk[i]) return 0;
    if (c === HARD && !(swims && st.wet[q]) && (u < x || u >= x + n || v < y || v >= y + n)) hard = 1; }
  if (diag && st.solid && !pour) for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) if (st.cells[(y + v) * W + nx + u] === SOLID || st.cells[(ny + v) * W + x + u] === SOLID) return 0;
  return (diag ? 1 + par : 1) + hard + crawls;
}
/* a foe low enough in the air to be in the way of one who walks there */
const inAir = (i, x, y) => { const n = st.sz[i]; for (let j = 0; j < st.n; j++) if (st.z[j] && !st.dead[j] && st.side[j] !== st.side[i] && st.z[j] < n && st.x[j] < x + n && x < st.x[j] + st.sz[j] && st.y[j] < y + n && y < st.y[j] + st.sz[j]) return true; return false; };
/* The cheapest way over the map (Dijkstra over square and parity, buckets by cost: no step costs more than 3). The module's `findRoute`
   (scripts/move.mjs) finds the same costs and is what the plan check uses; test.mjs holds the two together. This one exists for speed. */
export const dist = i16(MAXCELLS * 2); const prev = i16(MAXCELLS * 2), bucket = [i32(MAXCELLS * 16), i32(MAXCELLS * 16), i32(MAXCELLS * 16), i32(MAXCELLS * 16)], fillN = i32(4);
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
export const GOAL = { NONE: 0, REACH: 1, RANGE: 2, FLANK: 3 };
/** Spread out from (sx, sy) up to `most` squares of cost. Stops at the first place that meets the goal and returns its state (square * 2 + parity), or -1.
    REACH: target t (or any foe that is up, t = -1) within `feet` of reach; RANGE: the same at a distance; FLANK: in reach and flanking it. While st.back is set, only places at least so many feet from every foe
    that is up will do. */
/* whose space a way may go through, by "Tumble Through": one foe, for the search that asks for it (modules.mjs); -1: nobody's */
let throughWho = -1; export const letThrough = t => { throughWho = t; };
export function flood(i, sx, sy, par, most, goal = GOAL.NONE, t = -1, feet = 5) {
  dist.fill(32767, 0, CELLS * 2); fillN.fill(0); const { cells, occ, low, side, rk, shun, gave, bar } = st, blaze = st.brave ? null : st.blaze, mine = side[i], swims = st.wet !== null && st.card[i].swims > 0, small = st.sz[i] === 1 && !st.slips && !st.aloft && !(swims && (st.card[i].gills || lame(i))), walls = st.solid;
  const tied = st.held[i] > 0 && leashed(i); const s0 = (sy * W + sx) * 2 + par; dist[s0] = 0; prev[s0] = -1; if (st.z[i]) return goal && meets(i, sx, sy, goal, t, feet) ? s0 : -1; /* one in the air doesn't walk (flying.mjs moves it) */ bucket[0][fillN[0]++] = s0; let open = 1;
  for (let c = 0; open > 0 && c <= most; c++) { const b = bucket[c & 3], m = fillN[c & 3];
    for (let k = 0; k < m; k++) { const s = b[k]; open--; if (dist[s] !== c || dist[s ^ 1] < c) continue;   /* the same square cheaper with the other parity is never worse later: parity is worth one square at most */
      const q = s >> 1, p = s & 1, x = q % W, y = (q - x) / W;
      if (goal && meets(i, x, y, goal, t, feet) && standable(i, x, y) && (!st.back || foeGap(i, x, y) >= st.back)) return s; if (shun !== null && c > 0 && shun[q]) continue;
      for (let d = 0; d < 8; d++) { const nx = x + DX[d], ny = y + DY[d]; let e; if (tied && beyond_(i, nx, ny)) continue;
        if (small) { if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; if (bar !== null && bar[q] & 1 << d) continue; const nq = ny * W + nx, cell = cells[nq]; if (cell >= TRUNK || blaze !== null && blaze[nq] && !blaze[q]) continue;   /* stepCost for one square, written out for speed */
          const o = occ[nq], f = low[nq]; if (o >= 0 && side[o] !== mine && !gave[o] && o !== throughWho || f >= 0 && side[f] !== mine && rk[f] > rk[i]) continue; if (d > 3 && walls && (cells[y * W + nx] === SOLID || cells[ny * W + x] === SOLID)) continue; e = (d > 3 ? 1 + p : 1) + (cell === HARD && !(swims && st.wet[nq]) || throughWho >= 0 && o === throughWho ? 1 : 0);
        } else { e = stepCost(i, x, y, nx, ny, p); if (!e) continue; }
        const nc = c + e, ns = (ny * W + nx) * 2 + (d > 3 ? 1 - p : p); if (nc < dist[ns] && nc <= dist[ns ^ 1]) { dist[ns] = nc; prev[ns] = s; bucket[nc & 3][fillN[nc & 3]++] = ns; open++; } }
    }
    fillN[c & 3] = 0; }
  return -1;
}
function meets(i, x, y, goal, t, feet) {
  if (t >= 0) return meetsOne(i, x, y, goal, t, feet);
  for (let j = 0; j < st.n; j++) if (aims(i, j) && (goal !== GOAL.FLANK || up(j)) && meetsOne(i, x, y, goal, j, feet)) return true;
  return false;
}
const meetsOne = (i, x, y, goal, t, feet) => gapTo(i, x, y, t, goal === GOAL.RANGE ? 0 : feet) <= feet && loe(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) && (goal !== GOAL.FLANK || flanks(i, x, y, t));
/** N10d, the trial squares: would i, standing at (x, y), be flanked: do two foes who are up, each with that square in melee reach, stand on opposite sides of it? (On the ground; where they stand now.) */
export function flankedAt(i, x, y) {
  if (!st.card[i].flankable) return false; const l = []; for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j) || st.gave[j] || idle(j) || st.z[j] !== st.z[i]) continue; const r = st.card[j].reach; if (r && gapTo(i, x, y, j, r) <= r) l.push(j); }
  for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const j = l[a], k = l[b]; if (st.card[i].denies >= Math.max(st.card[j].level, st.card[k].level)) continue; A.square[0] = st.x[j]; A.square[1] = st.y[j]; A.size = st.sz[j]; B.square[0] = st.x[k]; B.square[1] = st.y[k]; B.size = st.sz[k]; M.square[0] = x; M.square[1] = y; M.size = st.sz[i]; if (oppositeSides(A, B, M)) return true; }
  return false;
}
/** N10e, the trial squares: standing at (x, y), is its back open: is there a free square about it that is on the far side from a foe who has it in reach, and another foe on its feet within `feet` who could step there? (The module's `backAt`, with "somebody is near enough to use it".) */
export function backOpen(i, x, y, feet) {
  if (!st.card[i].flankable) return false; const n = st.sz[i]; let near = 0; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && !st.gave[j] && st.card[j].reach && gapTo(i, x, y, j) <= feet + st.card[j].reach) near++; if (near < 2) return false;
  for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || !up(j) || st.gave[j] || idle(j) || st.z[j] !== st.z[i]) continue; const r = st.card[j].reach; if (!r || gapTo(i, x, y, j, r) > r) continue; A.square[0] = st.x[j]; A.square[1] = st.y[j]; A.size = st.sz[j]; M.square[0] = x; M.square[1] = y; M.size = n; B.size = 1;
    for (let u = x - 1; u <= x + n; u++) for (let v = y - 1; v <= y + n; v++) { if (u >= x && u < x + n && v >= y && v < y + n || u < 0 || v < 0 || u >= W || v >= H || st.cells[v * W + u] >= TRUNK || st.occ[v * W + u] >= 0 && st.occ[v * W + u] !== i) continue; B.square[0] = u; B.square[1] = v; if (oppositeSides(A, B, M)) return true; } }
  return false;
}
/** "Flanking": i, standing at (x, y), and a friend who is up and has it in melee reach are on opposite sides of t. (That i itself reaches it is the caller's to know.) */
export function flanks(i, x, y, t) {
  if (!st.card[t].flankable || st.card[t].denies >= st.card[i].level) return false;   /* "Deny Advantage": not off-guard to flankers of its own level or lower */
  for (let j = 0; j < st.n; j++) { if (j === i || st.side[j] !== st.side[i] || !up(j) || idle(j) || !st.card[j].reach || gap(j, t, st.card[j].reach) > st.card[j].reach || !loe(st.x[j], st.y[j], st.sz[j], st.x[t], st.y[t], st.sz[t])) continue;
    A.square[0] = x; A.square[1] = y; A.size = st.sz[i]; B.square[0] = st.x[j]; B.square[1] = st.y[j]; B.size = st.sz[j]; M.square[0] = st.x[t]; M.square[1] = st.y[t]; M.size = st.sz[t]; if (st.z[i] === st.z[t] && st.z[j] === st.z[t] ? oppositeSides(A, B, M) : oppositeHigh(x, y, st.sz[i], st.z[i], st.x[j], st.y[j], st.sz[j], st.z[j], st.x[t], st.y[t], st.sz[t], st.z[t])) return true; }
  return false;
}

/* ---- planning helpers for the minds ---- */
export const clearPlan = () => { st.pn = 0; st.pathN = 0; };
/** Squares of its fly Speed now, or 0: it has none, or the switch is off. */
export const wing = i => { if (!st.flying) return 0; if (!soars(i)) return climbs(i); const v = st.cv[C.SPEED * MAX + i]; return Math.max(1, Math.floor((st.card[i].fly - v) / 5)); };
/* ON THE ROCK (real places only; a cave's "height", in feet: how high its roof is). Whoever has a climb Speed holds to rock, a wall or a trunk at any height up to the roof, with its head under it: "You automatically succeed at Athletics checks made to Climb" and "aren't off-guard" ("Climb Speed", Player Core 420). It is played with what the flyers have (st.z, DO.FLY, whose way here is a Climb): each square of it beside the rock, straight up or down counted like any other square, and nothing needed to stay there. Climbing is a move of its own: a Stride ends at the foot of the wall, a Climb begins there. Never along the ceiling: no rule was found that says a climb Speed allows it. Heroes don't climb. */
export const soars = i => st.winged && st.card[i].fly > 0;
export const climbs = i => st.steep && st.card[i].climbs > 0 && !st.card[i].role ? Math.max(1, st.card[i].climbs - Math.ceil((st.cv[C.SPEED * MAX + i] || 0) / 5)) : 0;
/** Is there rock, a wall or a trunk beside i's space at (x, y)? */
export function clings(i, x, y) { const n = st.sz[i]; for (let v = Math.max(0, y - 1); v < Math.min(H, y + n + 1); v++) for (let u = Math.max(0, x - 1); u < Math.min(W, x + n + 1); u++) if (st.cells[v * W + u] >= TRUNK) return true; return false; }
/** How high i can get here: its head under the ceiling. */
export const highest = i => Math.max(0, st.ceil - st.sz[i]);
/** Is the sky open: can one leave over the edge of the map by air? */
export const openSky = () => st.winged && st.ceil >= SKY;
/** How high the open sky is played, in squares (60 feet): a FIRST GUESS. */
export const SKY = 12;
export function put(kind, a = 0, b = 0) { const k = st.pn++; st.pk[k] = kind; st.pa[k] = a; st.pb[k] = b; st.ps[k] = 0; st.pl[k] = 0; }
export const costOf = (i, k) => st.pk[k] === DO.RELOAD && st.card[i].runLoads && (st.lastDo === DO.STRIDE || st.lastDo === DO.STEP) ? 0 : st.pk[k] === DO.FLY ? (st.sky > 0 ? 0 : 1) : st.pk[k] === DO.DIVE ? st.card[i].dives[st.pa[k]].cost : st.pk[k] === DO.LEAVE ? (st.lastDo === DO.FLY || st.lastDo === DO.STRIDE || st.lastDo === DO.STEP || st.lastDo === DO.CRAWL ? 0 : 1) : st.free > 0 && (st.pk[k] === DO.STRIDE || st.pk[k] === DO.STEP) || st.pk[k] === DO.STRIKE && st.freeHit && (!st.freeHit.only || st.freeHit.only.includes(st.pa[k])) && (st.freeHit.on === undefined || st.freeHit.on === st.pb[k]) && st.card[i].strikes[st.pa[k]].cost === 1 ? 0 : st.pk[k] === DO.FEINT ? 2 : st.pk[k] === DO.USE && st.pa[k] >= 10 ? st.card[i].preys?.[st.pa[k] - 10]?.cost ?? 1 : st.pk[k] === DO.USE && st.pa[k] === 9 ? st.card[i].combos?.[st.pb[k]]?.cost ?? 1 : st.pk[k] === DO.CHARGE ? st.card[i].charges[st.pa[k]].cost : st.pk[k] === DO.TRAMPLE ? st.card[i].trample.cost : st.pk[k] === DO.STRIKE ? st.card[i].strikes[st.pa[k]].cost : st.pk[k] === DO.HEAL ? 2 : st.pk[k] === DO.KNOCKDOWN || st.pk[k] === DO.GRAB || st.pk[k] === DO.PUSH ? (followed(st.card[i].strikes[st.pa[k]], st.pk[k]) === 2 ? 0 : 1) : st.pk[k] === DO.AREA ? st.card[i].areas[st.pa[k]]?.cost ?? 1 : st.pk[k] === DO.CONSTRICT ? st.card[i].constrict?.cost ?? 1 : 1;
/** Squares of its Speed now: a penalty to its Speeds never takes it under 5 feet. */
export const pace = i => { const v = st.cv[C.SPEED * MAX + i]; if (st.wet !== null && st.card[i].swims > st.card[i].squares && inWater(i)) return Math.max(1, st.card[i].swims - Math.ceil((v || 0) / 5)); return v ? Math.max(1, Math.floor((st.card[i].speed - v) / 5)) : st.card[i].squares; };
const way = i16(MAXCELLS * 2);
/** Writes the way to a flooded state into the plan as moves, each no longer than its Speed and ending where it may stand; at most `most` of them.
    Out: { x, y, used, there } in `leg`: where that leaves it, the actions taken, and whether it got all the way. fits(x, y): only places it says yes to will do to end a move on. */
export const leg = { x: 0, y: 0, par: 0, used: 0, there: false };
const unroll = state => { let n = 0; for (let s = state; s >= 0; s = prev[s]) way[n++] = s; return n - 1; };   /* way is last first */
/* from place k of the way, the farthest one its next move can end on */
function farthest(i, k, fits) { let e = k; for (let q = k - 1; q >= 0 && dist[way[q]] - dist[way[k]] <= pace(i); q--) { const c = way[q] >> 1; const u = c % W, v = Math.floor(c / W); if (standable(i, u, v) && (!fits || fits(u, v))) e = q; } return e; }
/** How many moves that way takes as `putWay` lays it (a friend or a Speed cut short can make it more than its squares say); 99: it can't get there. Call straight after the flood. */
export function movesTo(i, state) { let k = unroll(state), n = 0; while (k > 0) { const e = farthest(i, k, null); if (e === k) return 99; k = e; n++; } return n; }
/** The way to a flooded state as ONE Stride, however long it is (for "Scamper": 5 feet more than its Speed). */
export function putRun(state) { const k = unroll(state), start = st.pathN; for (let q = k; q >= 0; q--) st.path[st.pathN++] = way[q] >> 1; const c = way[0] >> 1; put(DO.STRIDE, c % W, Math.floor(c / W)); st.ps[st.pn - 1] = start; st.pl[st.pn - 1] = k + 1; leg.x = c % W; leg.y = Math.floor(c / W); leg.par = state & 1; leg.used = 1; leg.there = true; }
export function putWay(i, state, most, fits = null) {
  let k = unroll(state); leg.used = 0;
  while (k > 0 && leg.used < most) {
    const e = farthest(i, k, fits); if (e === k) break;
    const c = way[e] >> 1, start = st.pathN; for (let q = k; q >= e; q--) st.path[st.pathN++] = way[q] >> 1;
    /* "Step": 5 feet, never into difficult ground, and never as a diagonal that counts 10 */
    let past = false; if (throughWho >= 0) for (let q = k - 1; q > e; q--) if (st.occ[way[q] >> 1] === throughWho) past = true;
    put(past ? DO.TUMBLE : k - e === 1 && dist[way[e]] - dist[way[k]] === 1 && pace(i) > 1 ? DO.STEP : DO.STRIDE, c % W, Math.floor(c / W)); st.ps[st.pn - 1] = start; st.pl[st.pn - 1] = st.pathN - start; k = e; leg.used++;
  }
  const c = way[k] >> 1; leg.x = c % W; leg.y = Math.floor(c / W); leg.par = way[k] & 1; leg.there = k === 0;
}

/* ---- conditions ---- */
/** Off-guard for whatever reason but flanking. "Status penalties" don't add up: the worst of frightened, sickened and one more that fits what is rolled. */
export const pen = (i, k = -1) => Math.max(st.cv[C.FRIGHTENED * MAX + i], st.cv[C.SICKENED * MAX + i], k < 0 ? 0 : st.cv[k * MAX + i]);
export const has = (i, k) => st.cv[k * MAX + i];
export const broken = i => !st.card[i].shield || st.shHp[i] <= st.card[i].shield.bt;   /* "Broken Threshold" */
export const canRaise = i => !st.raised[i] && (st.card[i].shield && !broken(i) ? true : st.card[i].ward ? !st.noWard[i] && st.held[i] !== 2 : st.card[i].shield ? false : !!st.card[i].parry && st.grip[i] < 2);   /* or a weapon with "Parry" */
/** It can take no move action: grabbed, restrained or immobilized. */
/** "Tongue Grab": "Unlike with a normal Grab, the creature isn't Immobilized, but it can't move beyond the reach of the boggard's tongue." */
export const byTongue = (g, v) => st.hold[v * MAX + g] === 1 && !!st.card[g].strikes[st.holdBy[v * MAX + g]]?.tongue;
export const leashed = v => { if (!st.held[v]) return false; for (let g = 0; g < st.n; g++) if (st.hold[v * MAX + g] && !byTongue(g, v)) return false; return true; };
const beyond_ = (v, x, y) => { for (let g = 0; g < st.n; g++) if (st.hold[v * MAX + g] && gapTo(v, x, y, g, 10) > 10) return true; return false; };
const strays = i => { for (let g = 0; g < st.n; g++) for (let v = 0; v < st.n; v++) if ((g === i || v === i) && st.hold[v * MAX + g] && byTongue(g, v) && gap(g, v, 10) > 10) letGo(g, v); };
export const stuck = i => st.held[i] > 0 && !leashed(i) || st.cv[C.IMMOBILIZED * MAX + i] > 0;
const SAVE_ILL = { fortitude: C.DRAINED, reflex: C.CLUMSY, will: C.STUPEFIED };
/** A saving throw's modifier now, and 10 more is the DC ("Fortitude DC"). "Unconscious": -4 to Reflex. */
export const saveMod = (i, k) => st.card[i].saves[k] + inRanks(i) + has(i, C.STEADIER) - Math.max(pen(i, SAVE_ILL[k]), st.cv[C.FATIGUED * MAX + i], k === "reflex" && (st.out[i] || st.nap[i]) ? 4 : 0);
const athletics = i => st.card[i].athletics - pen(i, C.ENFEEBLED), holdDc = g => 10 + athletics(g);
const recount = (i, k) => { const had = st.cv[k * MAX + i]; let v = 0; for (let e = 0; e < st.efN; e++) if (st.efWho[e] === i && st.efKind[e] === k && st.efVal[e] > v) v = st.efVal[e]; st.cv[k * MAX + i] = v; if (had && !v) for (let e = st.efN - 1; e >= 0; e--) if (e < st.efN && st.efWho[e] === i && st.efTag[e] === k + 1) drop(e); };
/** Puts a condition on t. src: whose effect; left and at: how long (AT in powers.mjs); left 0: until it ends by its own rule. dc: to Retch or Escape against.
    "Redundant Conditions": of two of a kind only the higher value counts; those that end by themselves are kept as one.
    tag: what it hangs on (efTag); such a one has no length of its own. */
export const FOREVER = 9999;
const NEXT = -7;   /* in efDc: a bonus for one attack only */
export function give(t, k, v, { src = -1, left = 0, at = AT.MAKER, dc = 0, tag = 0 } = {}) { if (k === C.FRIGHTENED && st.card[t].brave) v--;
  if (st.dead[t] || v <= 0 || st.card[t].immune?.has(C_NAME[k])) return false; if (st.efN >= EFFECTS) throw new Error("too many effects at once"); if (tag) { left = FOREVER; at = AT.OWN_END; } if (tag < 100) record.given(t, k, v, src, left, at, tag, dc === NEXT, dc);
  if (k === C.DRAINED && v > has(t, k)) {   /* "Drained": lose level x value HP, and as much off the most; an increase takes only the difference. Not damage */
    const lose = Math.max(1, st.card[t].level) * (v - has(t, k)); st.mx[t] = Math.max(1, st.mx[t] - lose); if (st.hp[t] > lose) { st.hp[t] -= lose; log?.note(E.HP, t, st.hp[t], 0); } else hurt(t, st.hp[t], false, st.order[st.cur]); if (st.dead[t]) return true; }
  if (!left) for (let e = 0; e < st.efN; e++) if (st.efWho[e] === t && st.efKind[e] === k && !st.efLeft[e]) { if (v > st.efVal[e]) { st.efVal[e] = v; st.efDc[e] = dc; } recount(t, k); return true; }
  const e = st.efN++; st.efWho[e] = t; st.efKind[e] = k; st.efVal[e] = v; st.efSrc[e] = src; st.efLeft[e] = left; st.efAt[e] = at; st.efDc[e] = dc; st.efEnd[e] = left && left < FOREVER ? st.round + left : 1e9; st.efTag[e] = tag; recount(t, k); return true;
}
function drop(e) { const t = st.efWho[e], k = st.efKind[e], z = --st.efN; for (const a of [st.efWho, st.efKind, st.efVal, st.efSrc, st.efLeft, st.efAt, st.efDc, st.efEnd, st.efTag]) a[e] = a[z]; recount(t, k); if (rec && !st.dead[t] && !has(t, k)) say(`  ${nameOf(t)} is no longer ${C_NAME[k]}.`); }
/* the lengths that are counted at this moment of i's slot */
function tick(i, at) { for (let e = st.efN - 1; e >= 0; e--) if (e < st.efN && st.efLeft[e] && st.efAt[e] === at && (at === AT.MAKER ? st.efSrc[e] : st.efWho[e]) === i && st.efLeft[e] < FOREVER / 2 && --st.efLeft[e] <= 0) drop(e); }
function lower(i, k, by) { for (let e = st.efN - 1; e >= 0; e--) if (e < st.efN && st.efWho[e] === i && st.efLeft[e] < FOREVER / 2 && st.efKind[e] === k && (st.efVal[e] -= by) <= 0) drop(e); recount(i, k); }
/** "Persistent Damage": of two of one type only the higher counts. times: half or double by a basic save or a critical hit. */
export function burn(t, p, times = 1) {
  if (st.dead[t] || st.card[t].immune?.has(p.type)) return; const mean = q => (q.n * (q.d + 1) / 2 + q.flat) * q.times, one = { ...p, times }, list = st.pers[t], k = list.findIndex(q => q.type === p.type); record.burning(t, p.type, p, times); if (k < 0) list.push(one); else if (mean(one) > mean(list[k])) list[k] = one; else return;
  say(`    ${nameOf(t)} takes persistent ${p.type} damage (${p.n ? `${p.n}d${p.d}` : ""}${p.flat ? `${p.n ? "+" : ""}${p.flat}` : ""}${times === 1 ? "" : `, times ${times}`}).`);
}
/** "Grabbed" and "Restrained": g has hold of v with Strike a, to the end of g's next turn. */
export function grab(g, a, v, level) { record.grabbed(st, g, v, level, a); log?.note(E.HOLD, g, v, 0); const q = v * MAX + g; if (!st.hold[q]) st.holds[g]++; st.hold[q] = level; st.holdLeft[q] = 2; st.holdBy[q] = a; worst(v); }
const worst = v => { let m = 0; for (let g = 0; g < st.n; g++) m = Math.max(m, st.hold[v * MAX + g]); st.held[v] = m; };
/** What a mind module did, for the record (modules.mjs). */
export function moduleNow(i, text) { if (rec && !st.mute) say(`  ${nameOf(i)} ${text}.`); }
export const nameIs = i => nameOf(i);
export function letGo(g, v) { const q = v * MAX + g; if (!st.hold[q]) return; st.hold[q] = 0; st.holdLeft[q] = 0; st.holds[g]--; worst(v); log?.note(E.LOOSE, g, v, 0); say(`  ${nameOf(g)} no longer holds ${nameOf(v)}.`); }
/* it moved, fell or was moved: whoever it held, and whoever held it, let go */
function freeAll(i, both) { if (st.holds[i]) for (let v = 0; v < st.n; v++) if (both || !byTongue(i, v)) letGo(i, v); if (both && st.held[i]) for (let g = 0; g < st.n; g++) letGo(g, i); }
/** Who is holding v: the first of them, or -1. */
export const holderOf = v => { if (st.held[v]) for (let g = 0; g < st.n; g++) if (st.hold[v * MAX + g]) return g; return -1; };

/* ---- areas ---- */
export const areaReady = (i, k) => st.areaAt[i * AREAS + k] <= st.round && left(i, st.card[i].areas[k].pool) > 0;
/** How often what draws on this store can still be used (99: at will). */
export const left = (i, pool) => pool === null || pool === undefined ? 99 : st.uses[i * POOLS + pool] || (drainable(i, pool) ? 1 : 0);
/* "Drain Bonded Item": once a day, one prepared spell already cast is cast again without its slot. (Here only once the last such slot is empty: until then it makes no difference which is used.) */
const drainable = (i, pool) => !!st.card[i].bonded && !st.drained[i] && st.card[i].stores[pool]?.kind === "slot";
function spend(i, pool) { const kind = pool === null || pool === undefined ? "cantrip" : st.card[i].stores?.[pool]?.kind; if (kind && st.card[i].role) count(i, N[kind]); if (log && SPENT.includes(kind) && st.uses[i * POOLS + pool]) log.note(E.SPEND, i, SPENT.indexOf(kind), 0); if (pool === null || pool === undefined) return;
  if (!st.uses[i * POOLS + pool]) { record.drained(i); st.drained[i] = 1; log?.note(E.SPEND, i, 3, 0); count(i, N.drain); say(`  ${nameOf(i)} drains its bonded item to cast it again.`); return; } record.spent(i, pool, st.card[i].pools[pool]); st.uses[i * POOLS + pool]--; }
/* directions in whole numbers, so every machine agrees on them. WAYS: the eight ways, by eighths of a turn. LINE: every 5 degrees, in millionths. The numbers below are twice the squares, because a square's middle lies on a half */
const WAYS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], UNIT = 1e6, LINE = Array.from({ length: 72 }, (_, k) => [Math.round(Math.cos(k * Math.PI / 36) * UNIT), Math.round(Math.sin(k * Math.PI / 36) * UNIT)]), turnOf = (rotation, step) => { const n = 360 / step; return (Math.round(rotation / step) % n + n) % n; };
/** The nearest of the eight ways to (dx, dy), whole numbers: diagonal when the short side is over tan 22.5 (the root of 2, less 1) of the long one, which is (short + long) squared over twice long squared. */
export const way8 = (dx, dy) => { const a = Math.abs(dx), b = Math.abs(dy), long = Math.max(a, b), diag = (a + b) ** 2 > 2 * long * long; return [diag || a > b ? Math.sign(dx) : 0, diag || b > a ? Math.sign(dy) : 0]; };
const immuneKey = (t, i, k) => (st.card[i].areas[k].shared ? `${t}|${st.card[i].areas[k].name}` : (t * MAX + i) * AREAS + k);
export const caughtIds = []; const meBox = { square: [0, 0], size: 1 }, got = { foes: 0, friends: 0, fallen: 0, immuneFriends: 0 };
/* how much height lies between two, in half squares, as the areas below count the flat: to the middle of the nearer end */
const rise = (az, as, bz, bs) => az === bz || bz < az + as && az < bz + bs ? 0 : 2 * Math.max(bz - az - as, az - bz - bs) + 1;
/** Is j within an area's reach upward? The module's `caughtBy` is handed squares only. aim: the module's; z0: how high its maker is, in feet */
export const inHeight = (i, aim, j, z0) => { const r = aim.size / 5 * 2, az = aim.type === "burst" ? burstAt(i, aim.origin[0], aim.origin[1]) : z0 / 5; return inVolume(aim, i, j, rise(az, aim.type === "burst" ? 1 : st.sz[i], st.z[j], st.sz[j]), r); };
const inVolume = (aim, i, j, up2, r) => { if (up2 > r) return false; if (!up2) return true; const [ox, oy] = aim.origin, n = aim.type === "emanation" ? st.sz[i] : 0; for (let v = 0; v < st.sz[j]; v++) for (let u = 0; u < st.sz[j]; u++) { const cx = 2 * (st.x[j] + u) + 1 - 2 * ox, cy = 2 * (st.y[j] + v) + 1 - 2 * oy, dx = Math.max(0, Math.abs(cx) - n), dy = Math.max(0, Math.abs(cy) - n); if (dx * dx + dy * dy + up2 * up2 <= r * r) return true; } return false; };
/* at what height a burst goes off: where the foe nearest to its middle is */
function burstAt(i, cx, cy) { if (!st.aloft) return 0; let z = 0, d = 1e9; for (let t = 0; t < st.n; t++) if (st.side[t] !== st.side[i] && !st.dead[t]) { const g = Math.max(Math.abs(st.x[t] + st.sz[t] / 2 - cx), Math.abs(st.y[t] + st.sz[t] / 2 - cy)); if (g < d) { d = g; z = st.z[t]; } } return z; }
/** Whom area power k of i, standing at (x, y), catches with this aim: { foes: standing foes it would do something to, friends: friends (itself too) it doesn't spare, fallen: foes on the floor }, and everyone in `caughtIds`.
    The aim is the module's own (`aimArea`). A square is in when its middle is, as Foundry places PF2e's templates, with line of effect to it from the area's start. */
export function caught(i, k, aim, x, y) {
  const a = st.card[i].areas[k], step = a.type === "emanation" ? {} : a.type === "burst" ? { at: [aim % AIM, Math.floor(aim / AIM)] } : { toward: [aim % AIM, Math.floor(aim / AIM)] }; caughtIds.length = 0; got.foes = got.friends = got.fallen = got.immuneFriends = 0;
  if (a.type === "mend" || a.type === "boon") { for (let t = 0; t < st.n; t++) if (friendOk(i, k, t, x, y) && (a.size || t === aim)) { caughtIds.push(t); if (st.side[t] === st.side[i]) got.friends++; else got.foes++; } return got; }
  if (a.type === "one") { const add = t => { if (!oneOk(i, k, t, x, y)) return; if (unmoved(t, i, k)) { if (st.side[t] === st.side[i]) got.immuneFriends++; return; } caughtIds.push(t); if (st.side[t] === st.side[i]) got.friends++; else if (up(t)) got.foes++; else got.fallen++; };
    add(aim); if (a.many > 1) for (let t = 0; t < st.n && caughtIds.length < a.many; t++) if (t !== aim && st.side[t] !== st.side[i] && up(t)) add(t); return got; }   /* "1 or 2 creatures": any further foes it can reach */
  meBox.square[0] = x; meBox.square[1] = y; meBox.size = st.sz[i]; const r = a.size ? aimArea(a, step, meBox) : { ok: true, aim: { from: [x + st.sz[i] / 2, y + st.sz[i] / 2] } }; if (!r.ok) return got; const m = r.aim, from = m.from, far = 2 * a.size / 5, s = st.sz[i], mx = 2 * x + s, my = 2 * y + s, [ux, uy] = a.type === "line" ? LINE[turnOf(m.rotation, 5)] : a.type === "cone" ? WAYS[turnOf(m.rotation, 45)] : [0, 0], most = Math.max(Math.abs(ux), Math.abs(uy));
  const ox = a.type === "burst" ? 2 * m.origin[0] : mx + ux * s, oy = a.type === "burst" ? 2 * m.origin[1] : my + uy * s;   /* where a burst or a cone starts */
  const az = a.type === "burst" ? burstAt(i, m.origin[0], m.origin[1]) : st.z[i], as = a.type === "burst" ? 1 : s;
  for (let t = 0; t < st.n; t++) { if (st.dead[t] || t === i && a.type !== "burst") continue; const up2 = st.aloft ? rise(az, as, st.z[t], st.sz[t]) ** 2 : 0; if (up2 > far * far) continue; const tx = t === i ? x : st.x[t], ty = t === i ? y : st.y[t], n = st.sz[t]; let hit = false;
    for (let q = 0; q < n * n && !hit; q++) { const cx = 2 * (tx + q % n) + 1, cy = 2 * (ty + Math.floor(q / n)) + 1; let inside;
      if (a.type === "emanation") { const dx = Math.max(2 * x - cx, cx - 2 * (x + s), 0), dy = Math.max(2 * y - cy, cy - 2 * (y + s), 0); inside = dx * dx + dy * dy + up2 <= far * far; }
      else if (a.type === "line") {   /* it starts where a ray from the middle leaves the space, s / 2 / (most / UNIT) along; both sides below are multiplied by 2 x UNIT x most */
        const l = ((cx - mx) * ux + (cy - my) * uy) * most, start = s * UNIT * UNIT; inside = l >= start && l <= start + far * UNIT * most && Math.abs((cy - my) * ux - (cx - mx) * uy) <= UNIT; }
      else { const dx = cx - ox, dy = cy - oy; inside = dx * dx + dy * dy + up2 <= far * far && (a.type === "burst" || (ux && uy ? dx * ux >= 0 && dy * uy >= 0 : Math.abs(dx * uy - dy * ux) <= dx * ux + dy * uy)); }   /* a cone: 45 degrees to either side */
      hit = inside && (open(from[0], from[1], cx / 2, cy / 2) || POURS && !a.size && a.type === "emanation" && pours(i)); }   /* a swarm squeezed in a passage: its middle lies on the wall's edge, but it bites whoever stands in its space */
    if (!hit || isSpared(a.spares, { ally: st.side[t] === st.side[i], self: t === i, undead: st.card[t].undead, notLiving: st.card[t].construct, traits: st.card[t].traits, name: st.card[t].name })) continue;
    if (unmoved(t, i, k)) { if (st.side[t] === st.side[i]) got.immuneFriends++; continue; } caughtIds.push(t); if (st.side[t] === st.side[i]) got.friends++; else if (up(t)) got.foes++; else got.fallen++; }
  return got;
}
/** May i, standing at (x, y), use its one-target power k on t: in range (its reach when the text gives none), with line of effect, and what the power asks: that i holds it, or that i's last action was a Strike that hit it. */
export function oneOk(i, k, t, x, y) {
  const a = st.card[i].areas[k]; if (st.dead[t] || t === i) return false; if (a.needs === "held" && !st.hold[t * MAX + i]) return false; if (a.needs === "hit" && !(st.lastDo === DO.STRIKE && st.lastHit && st.lastTarget === t && hitWith(a, st.card[i].strikes[st.lastStrike]))) return false;
  const far = a.range ?? Math.max(5, st.card[i].reach); return gapTo(i, x, y, t, a.range ? 0 : far) <= far && loe(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]);
}
/** The same for a friend it heals or helps (itself too): alive, in range, of the kind the power is for, and not immune to it for now. */
export function friendOk(i, k, t, x, y) {
  const a = st.card[i].areas[k], T = st.card[t]; if (st.dead[t] || a.kin && t !== i && !(st.card[t].traits ?? []).includes(a.kin) || st.side[t] !== st.side[i] && !a.all || a.type === "boon" && !up(t) || a.who === "undead" && !T.undead || a.who === "living" && (T.undead || T.construct) || a.type === "mend" && T.immune?.has("healing") || a.immune && (st.immune.get(immuneKey(t, i, k)) ?? 0) > st.round) return false; if (t === i) return true;
  const far = a.size || a.range || 5; return gapTo(i, x, y, t, a.size || a.range ? 0 : 5) <= far && loe(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]);
}
/** Is this Strike the one a power like "The beast hit with a jaws Strike on its previous action" speaks of? */
export const hitWith = (a, s) => !a.only || a.only.includes(s.k);
/* immune to it: by its traits ("Immunity"), or for a while because it has had it before */
const unmoved = (t, i, k) => { const a = st.card[i].areas[k], im = st.card[t].immune; if (a.living && (st.card[t].undead || st.card[t].construct) || a.undead && !st.card[t].undead) return true; if (im?.size && !(st.side[i] === 0 && st.side[t] === 1 && !plainToSee(t))) for (const w of a.traits) if (im.has(w)) return true; return a.immune > 0 && st.immune.size > 0 && (st.immune.get(immuneKey(t, i, k)) ?? 0) > st.round; };
/** Would a player know what this one is immune to? The undead, constructs and the mindless show it; of any other, only once it has been seen (or the spell is thrown away finding out). */
export const plainToSee = t => { const T = st.card[t]; return st.learnt[t] === 1 || T.undead || T.construct || T.mind === "mindless"; };
export const open = (px, py, qx, qy) => !st.solid && st.segs === null || clear(px, py, qx, qy, Math.max(0, Math.floor(Math.min(px, qx)) - 1), Math.max(0, Math.floor(Math.min(py, qy)) - 1), Math.min(W - 1, Math.floor(Math.max(px, qx))), Math.min(H - 1, Math.floor(Math.max(py, qy))));
/** May a burst's corner be chosen: in range (as the module measures it: the nearest of the four squares round it) and with line of effect to it. */
export function cornerOk(i, k, aim, x, y) {
  const a = st.card[i].areas[k], cx = aim % AIM, cy = Math.floor(aim / AIM); if (cx > W || cy > H) return false; let d = 1e9; for (const [u, v] of [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]]) d = Math.min(d, gapHigh(x, y, st.sz[i], st.z[i], u, v, 1, st.aloft ? burstAt(i, cx, cy) : 0));
  const mx = x + st.sz[i] / 2, my = y + st.sz[i] / 2, l = Math.hypot(mx - cx, my - cy) || 1; return d <= a.range && open(mx, my, cx + (mx - cx) / l * 1e-3, cy + (my - cy) / l * 1e-3);
}
/* "Cover": standard cover gives +2 to Reflex saves against areas: something solid or a trunk between where the area starts and the middle of the creature */
function areaCover(ox, oy, t) { const qx = st.x[t] + st.sz[t] / 2, qy = st.y[t] + st.sz[t] / 2;
  for (let v = Math.max(0, Math.ceil(Math.min(oy, qy)) - 1); v <= Math.min(H - 1, Math.floor(Math.max(oy, qy))); v++) for (let u = Math.max(0, Math.ceil(Math.min(ox, qx)) - 1); u <= Math.min(W - 1, Math.floor(Math.max(ox, qx))); u++) if (st.cells[v * W + u] >= TRUNK && inLine(ox, oy, qx, qy, u, v, 1) >= -1e-9) return st.took[t] ? 4 /* N11c: it has Taken Cover: greater cover */ : 2; if (st.covers !== null && behind(ox, oy, qx, qy)) return st.took[t] ? 4 : 2; return 0; }

/* ---- what happens ---- */
/** The numbers of one attack roll, in `atk`: the bonus with every penalty, and the target's AC. (x, y): where the attacker stands. */
export const atk = { bonus: 0, ac: 0, pen: 0, range: 0, off: false, why: "", cover: 0, shield: 0, ill: 0 };
export function attackNumbers(i, s, t, x, y, attacks, reacting = false) {
  const feet = s.ranged ? gapTo(i, x, y, t) : 0;
  atk.pen = attackPenalty(attacks, s.agile); atk.range = s.ranged ? rangePenalty(feet, s.inc, s.max) ?? -99 : 0;
  atk.bonus = s.bonus + atk.pen + atk.range - (st.prone[i] ? 2 : 0) + (st.gift && !reacting ? st.gift.hit ?? 0 : 0) + has(i, C.HEARTENED) - (atk.ill = pen(i, s.attr === "str" ? C.ENFEEBLED : s.attr === "dex" ? C.CLUMSY : C.STUPEFIED));   /* "Prone": -2 to attack rolls */
  /* "Off-Guard": -2 AC, once however many reasons. "Prone" and "Unconscious" are off-guard to everyone; "Flanking" to the flankers' melee attacks only */
  atk.why = st.feint ? "feinted" : st.opened.size && !reacting && setUp(i, t) ? "a friend set him up" : st.out[t] || st.nap[t] ? "unconscious" : st.prone[t] ? "prone" : st.held[t] ? "grabbed" : st.cv[C.PARALYZED * MAX + t] ? "paralyzed" : st.cv[C.OFFGUARD * MAX + t] ? "for now" : st.card[i].offTo?.length && against(i, t, st.card[i].offTo) ? "to this one" : !s.ranged && flanks(i, x, y, t) ? "flanked" : st.hid[i] ? "it is hidden" : st.dark[i] >> t & 1 ? "it came out of the dark" : st.wet !== null && !st.card[t].swims && inWater(t) ? "in the water" : ""; atk.off = atk.why !== "";
  /* "Unconscious": -4 AC besides, a status penalty like the conditions', so only the worst counts. "Cover" and a raised shield are both circumstance bonuses: the better one */
  /* "Sweep", "Backswing": +1, a circumstance bonus, so once; "Volley"; a grip that "Disarm" loosened: -2 */
  if (st.order[st.cur] === i && !reacting) atk.lift = s.sweep && st.tried[s.k] & ~(1 << t) || s.backswing && st.missed[s.k] ? 1 : 0; else atk.lift = 0; atk.bad = (s.volley && feet <= s.volley ? 2 : 0) + (s.armed && st.grip[i] === 1 ? 2 : 0) + (slowed(i, s, t, x, y) ? 2 : 0); atk.bonus += atk.lift - atk.bad;
  atk.shield = !st.raised[t] || st.packet ? 0 : st.raised[t] === 2 ? st.card[t].ward.ac : !st.card[t].shield ? st.grip[t] === 2 ? 0 : 1 : broken(t) ? 0 : st.card[t].shield.ac; atk.cover = coverOf(i, x, y, t); if (st.took[t] && atk.cover >= 2) atk.cover = 4; atk.ac = (st.packet ? 0 : st.card[t].ac) /* no monster under --packet knows it: it asks only whether t is off-guard */ + has(t, C.GUARDED) - (st.cracked[t] ? st.card[t].ac - st.card[t].crust.ac : 0) - (atk.off ? 2 : 0) - Math.max(st.out[t] || st.nap[t] ? 4 : 0, pen(t, C.CLUMSY), st.cv[C.FATIGUED * MAX + t]) + Math.max((st.card[i].aimed || s.aims) && s.ranged && atk.cover < 4 ? atk.cover = 0 : s.aims && atk.cover === 4 ? atk.cover = 2 : atk.cover, atk.shield, inRanks(t), warded(t), st.parry[t], reacting && st.quick === t ? 2 : 0);
}
/** "Formation": 1 while it is beside two friends or more. (A circumstance bonus, like cover and a shield: to AC the best one counts.) */
export function ranksAt(i, x, y) { let n = 0; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && !st.gave[j] && gapTo(i, x, y, j) <= 5) n++; return n; }
function inRanks(t) { return !st.packet /* in a creature's head: another's habits are not on its card */ && st.card[t].formation && up(t) && ranksAt(t, st.x[t], st.y[t]) >= 2 ? 1 : 0; }
/** "Bodyguard's Defense": 2 while whoever guards it is up and beside it */
function warded(t) { const g = st.ward[t]; return g >= 0 && up(g) && !st.gave[g] && gap(g, t) <= 5 ? 2 : 0; }
/** Is t one of those an ability of i speaks of ("Bleeding creatures", "creatures it has Grabbed" ...)? codes: any of them will do; a number is a condition. */
export function against(i, t, codes) {
  for (const k of codes) if (typeof k === "number" ? has(t, k) > 0 : k === "held" ? st.hold[t * MAX + i] > 0 : k === "bleed" ? st.pers[t].some(p => p.type === "bleed") : k === "hard" ? inHard(t) : k === "unacted" ? st.round <= 1 && !st.acted[t] : k === "prone" ? st.prone[t] === 1 : k === "off" ? atk.off : k === "prey" ? st.prey[i] === t : false) return true; return false;
}
const inHard = t => { for (let v = 0; v < st.sz[t]; v++) for (let u = 0; u < st.sz[t]; u++) if (st.cells[(st.y[t] + v) * W + st.x[t] + u] === HARD) return true; return false; };
/** Can this Strike be made at t from (x, y)? In reach ("Reach") or in range, with line of effect. */
export function canHit(i, s, t, x, y) { if (s.act === "roll" && !(st.hold[t * MAX + i] > 0) || s.tongue && st.holds[i] > 0) return false;   /* "Death Roll": only with him in its jaws */
  const d = gapTo(i, x, y, t, s.ranged ? 0 : s.reach); return d <= (s.ranged ? s.max : s.reach) && loe(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]);
}
const over = (i, j) => st.x[i] < st.x[j] + st.sz[j] && st.x[j] < st.x[i] + st.sz[i] && st.y[i] < st.y[j] + st.sz[j] && st.y[j] < st.y[i] + st.sz[i];
/** Whether another living creature is in any of i's squares. */
export function shared(i) { for (let j = 0; j < st.n; j++) if (j !== i && !st.dead[j] && !st.sl[j] && over(i, j) && !(st.z[j] >= st.z[i] + st.sz[i])) return true; return false; }
/** "Prone and Incapacitated Creatures": a prone creature can't stand up while someone else is in its space. */
export const canStand = i => st.prone[i] === 1 && !shared(i);
function setSquares(i) { if (st.z[i]) return; const n = st.sz[i], out = st.out[i]; if (st.sl[i]) { for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) st.slip[(st.y[i] + v) * W + st.x[i] + u] = i; return; } for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const q = (st.y[i] + v) * W + st.x[i] + u;
  if (out) { if (st.low[q] < 0 || st.rk[st.low[q]] < st.rk[i]) st.low[q] = i; } else if (st.occ[q] < 0 || !st.prone[i]) st.occ[q] = i; } }
/* i lets go of its squares; whoever else is in them holds them again */
function clearSquares(i) { if (st.z[i]) return; const n = st.sz[i]; if (st.sl[i]) { for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const q = (st.y[i] + v) * W + st.x[i] + u; if (st.slip[q] === i) st.slip[q] = -1; } return; } for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const q = (st.y[i] + v) * W + st.x[i] + u; st.occ[q] = -1; st.low[q] = -1; } for (let j = 0; j < st.n; j++) if (j !== i && !st.dead[j] && over(i, j)) setSquares(j); }
/* it fell or came round where it is */
function settle(i) { clearSquares(i); setSquares(i); st.woke[i] = st.out[i] ? 0 : 1; }
const die = i => { log?.note(E.DIE, i, last, 0); if (!st.side[i]) st.died++; if (st.nap[i]) { st.nap[i] = 0; record.roused(i); } if (st.gave[i]) resume(i, -1); parted(i); st.dead[i] = 1; st.out[i] = 1; freeAll(i, true); for (let e = st.efN - 1; e >= 0; e--) if (e < st.efN && st.efWho[e] === i) drop(e); st.pers[i].length = 0; st.ills[i].length = 0; if (st.z[i]) grounded(i); else clearSquares(i); say(`    ${nameOf(i)} ${st.side[i] ? "dies" : "dies (dying 4, or one massive blow)"}.`); };

/** The weapon behind this Strike is still there (thrown weapons are counted, and one that is also swung is gone from the hand once thrown). */
export const inHand = (i, s) => !(s.hand >= 0 && st.load[i * STRIKES + s.hand] > 0) && !(s.spell && left(i, s.cast) <= 0) && !(s.armed && st.grip[i] === 2) && (s.pool < 0 || st.stock[i * STRIKES + s.pool] !== 0);

/** Damage lands on t. by: whose turn it is. Exported for the tests. */
/** "Construct Armor" (its own text; "Hardness"): its Hardness comes off any damage it takes, after its immunities, weaknesses and resistances, until the armor breaks: when it is under half its HP, or at once when a critical hit damages it. Broken, its AC is the lower one its text gives. */
const soak = (t, d) => { const a = st.card[t].crust; return a && !st.cracked[t] ? Math.max(0, d - a.hardness) : d; };
const crack = t => { if (!st.card[t].crust || st.cracked[t] || st.dead[t]) return; st.cracked[t] = 1; say(`    ${nameOf(t)}'s armor breaks (AC ${st.card[t].crust.ac}).`); };
/* which kinds of damage the last blow was made of: what turns a regeneration off, and what a troll lashes out at (abilities.mjs, 2026-12-31). Read before weaknesses and resistances are counted */
let kinds = 0; const throughIwr = (a, m, n, iwr, as) => { kinds = 0; for (let q = 0; q < n; q++) if (a[q] > 0) kinds |= m[q]; return as === undefined ? pastIwr(a, m, n, iwr) : pastIwr(a, m, n, iwr, as); };
/** "Regeneration": at the start of its turn, unless the damage that turns it off has fallen on it: "until the end of its next turn" (st.scald: 2 when that fell in its own turn, 1 before it; one less at each end of its turn) */
const regrow = i => { const g = st.card[i].regrows; if (!g || st.scald[i] || st.dead[i] || st.hp[i] >= st.mx[i]) return; const was = st.hp[i], down = !up(i); mend(i, g.n); st.regrown += st.hp[i] - was; st.closes.add(st.card[i].name); say(`  ${nameOf(i)}'s wounds close (Regeneration): ${was} -> ${st.hp[i]} HP.${down ? " It gets up again." : ""}`); };
/** "Furious Flailing": a claw at a random creature in its reach, friend or foe, once the blow that burned it is over */
function flails() { while (st.flares.length) { const i = st.flares.shift(), f = st.card[i].flails, s = st.card[i].strikes[f.k]; if (!answers(i) || has(i, C.FLEEING) || st.held[i] === 2) continue; const near = []; for (let j = 0; j < st.n; j++) if (j !== i && up(j) && !st.away[j] && canHit(i, s, j, st.x[i], st.y[i])) near.push(j); const fires = st.pers[i].findIndex(p => p.mask & BIT.fire); if (!near.length) continue;
  record.reacted(i); st.react[i] = 0; st.flailed++; const j = near[dice.die(near.length) - 1]; say(`  ${nameOf(i)} lashes out at whoever is near (Furious Flailing): ${nameOf(j)}.`); swing(i, s, j, 0, "Furious Flailing"); if (fires >= 0 && up(i)) { const v = d20(i); say(`    Flat check ${v} against DC 15: ${v >= 15 ? "the fire is out" : "it burns on"}.`); if (v >= 15) st.pers[i].splice(fires, 1); } } }
/** "Ferocity" (MonsterAbilities 63): a reaction, when it is reduced to 0 HP: it stays at 1 HP and its wounded goes up by 1; not at wounded 3. "Goblin Scuttle" (Feats 4441): a reaction, when an ally (on a monster's sheet: a goblin ally) ends a move action next to it: it Steps. On with the layers. */
const own = new Map(), ownOf = c => { let o = own.get(c); if (!o) own.set(c, o = { fero: !!process.env.SIM_LAYERS && (c.powers ?? []).some(p => /^ferocity$/i.test(p.name)), scuttle: !!process.env.SIM_LAYERS && (c.powers ?? []).some(p => /^goblin scuttle$/i.test(p.name)) }); return o; };
const answers = t => st.react[t] && up(t) && !idle(t) && !st.nap[t] && !has(t, C.STUNNED) && !has(t, C.PARALYZED), refuses = t => ownOf(st.card[t]).fero && st.wounded[t] < 3 && answers(t);
function scuttles(i) {
  if (!st.walks || st.side[i] !== 1 || !up(i) || !(st.card[i].traits ?? []).includes("goblin")) return; for (let j = 0; j < st.n; j++) { if (j === i || st.side[j] !== 1 || !ownOf(st.card[j]).scuttle || !answers(j) || st.gave[j] || stuck(j) || st.prone[j] || st.z[j] || pace(j) < 2 || has(j, C.FLEEING) || gap(i, j) > 5) continue;
    const r = Math.max(5, st.card[j].reach), x = st.x[j], y = st.y[j], worth = (u, v) => { let s = 0; for (let t = 0; t < st.n; t++) { if (st.side[t] === 1 || !up(t) || st.gave[t]) continue; const g = gapTo(j, u, v, t); if (g <= r) s += flanks(j, u, v, t) ? 3 : 1; if (g <= Math.max(5, st.card[t].reach)) s -= 2 * st.hp[j] < st.mx[j] ? 3 : .4; } return s; };
    let b = null, w = worth(x, y) + .9; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, v = y + dy; if (!dx && !dy || u < 0 || v < 0 || u >= W || v >= H || st.cells[v * W + u] >= HARD || !standable(j, u, v) || stepCost(j, x, y, u, v, 0) !== 1) continue; const s = worth(u, v); if (s > w) { w = s; b = [u, v]; } }
    if (!b) continue; record.reacted(j); st.react[j] = 0; st.scuts++; say(`  ${nameOf(j)} scuttles as a friend stops beside it: Steps from ${spot(j)} to [${b[0]}, ${b[1]}] (reaction).`); clearSquares(j); st.x[j] = b[0]; st.y[j] = b[1]; setSquares(j); record.scuttled?.(j); log?.note(E.PASS, j, b[1] * W + b[0], 0); } }
export function hurt(t, n, crit, by, gentle = false) {
  if (n > 0 && !st.dead[t] && kinds) { const q = st.card[t]; if (q.regrows && kinds & q.regrows.off) { st.scald[t] = st.order[st.cur] === t ? 2 : 1; st.sears.add(q.name); } if (q.flails && kinds & q.flails.by && !st.flares.includes(t)) st.flares.push(t); }
  if (n <= 0 || st.dead[t]) return; last = doer >= 0 ? doer : by >= 0 && st.side[by] !== st.side[t] ? by : -1; st.noisy = true; mem?.hurt(t, last, n, burnt); ours?.hurt(t, last, n);
  if (st.side[t] === 1 && n >= st.hp[t] && refuses(t)) { if (log) { log.note(E.HURT, t, last, n); log.note(E.HP, t, 1, 0); } st.hp[t] = 1; st.wounded[t]++; st.react[t] = 0; record.reacted(t); st.feros++; crack(t); say(`    ${nameOf(t)} refuses to fall (Ferocity): 1 HP, wounded ${st.wounded[t]}.`); return; }
  if (log) { log.note(E.HURT, t, last, n); log.note(E.HP, t, Math.max(0, st.hp[t] - n), 0); }
  if (st.gave[t] && last >= 0 && st.side[last] !== st.side[t]) resume(t, last); if (st.nap[t] && st.hp[t] > n) rouse(t);   /* "Unconscious": damage wakes a sleeper, unless it brings it to 0 HP */
  const was = up(t); if (was && st.hp[t] <= n && !st.side[t]) { st.fell++; log?.note(E.FALL, t, last, 0); parted(t); } st.hp[t] = Math.max(0, st.hp[t] - n); if (st.hp[t] > 0 && 2 * st.hp[t] < st.mx[t]) crack(t);
  if (st.side[t] === 1) { if (st.hp[t] === 0) { if (st.card[t].regrows && !process.env.SIM_NO_RISE) { if (!was) { if (st.scald[t]) { say(`    ${nameOf(t)} burns where it lies, and won't get up again.`); die(t); } return; } if (!st.scald[t]) { st.diedWhole++; freeAll(t, false); st.raised[t] = 0; st.took[t] = 0; st.up[1]--; st.out[t] = 1; st.prone[t] = 1; settle(t); say(`    ${nameOf(t)} goes down, but its wounds are still closing.`); st.closes.add(st.card[t].name); st.sank = true; return; } } die(t); st.up[1]--; } return; }   /* "Regeneration": while it works its dying can't go past 3, so it isn't dead */   /* "Hit Points, Healing, and Dying": a monster at 0 HP dies */
  if (massive(n, st.mx[t])) { if (was) st.up[0]--; return die(t); }
  if (st.hp[t] > 0) return;
  /* "Nonlethal Attacks": brought to 0 HP by one, it is unconscious and not dying */
  if (was) { freeAll(t, false); st.raised[t] = 0; st.took[t] = 0; }
  if (was && gentle) { st.up[0]--; st.out[t] = 1; st.prone[t] = 1; settle(t); moveBefore(t, by); say(`    ${nameOf(t)} is knocked out, not dying.`); return; }
  if (gentle && !st.dying[t] && !was) return;   /* already out cold: another nonlethal blow doesn't start it dying */
  if (was) { st.up[0]--; st.out[t] = 1; st.prone[t] = 1; settle(t); st.dying[t] = dyingFrom(st.wounded[t], crit); moveBefore(t, by); }   /* "Unconscious": it falls prone */
  else if (st.dying[t]) st.dying[t] = Math.min(DEAD_AT, st.dying[t] + (crit ? 2 : 1));   /* "Taking Damage While Dying" */
  else st.dying[t] = dyingFrom(st.wounded[t], crit);
  if (st.dying[t] >= DEAD_AT) { st.dying[t] = DEAD_AT; die(t); } else say(`    ${nameOf(t)} falls: dying ${st.dying[t]}${st.wounded[t] ? `, wounded ${st.wounded[t]}` : ""}.`);
}
/* STAND AND DELIVER (2026-12-30; found by the second reader: the bandits never used it). "When the bandit rolls initiative using Deception or Stealth, they can attempt to Demoralize one creature as a free action." At whoever it can reach that is easiest to shake, and not one another bandit has shaken already: a frightened hero is off-guard to them (Dread Striker) */
export function springs(i) {
  const c = st.card[i]; if (!c.springs || !st.hid[i] || !up(i) || st.nap[i] || idle(i)) return; let b = -1, w = 1e9; if (inGang(i)) { oneMark(); if (st.mob >= 0 && canDemoralize(i, st.mob) && !has(st.mob, C.FRIGHTENED)) { b = st.mob; w = -1e9; } } for (let t = 0; t < st.n; t++) { if (!canDemoralize(i, t) || has(t, C.FRIGHTENED)) continue; const v = gap(i, t) /* the nearest: whose nerve is weakest it can't know (until 12-30 it looked at their real Will) */; if (v < w) { w = v; b = t; } } if (b < 0) return;
  const left = st.left, last = st.lastDo; st.left = 1; st.pn = 0; put(DO.DEMORALIZE, b); const did = act(i, 0); st.pn = 0; if (did) say(`    ${nameOf(i)}: Bandit's Ambush, a free action as the fight begins.`); st.left = left; st.lastDo = last;
}
/* ONE MARK FOR THE GANG (2026-12-30; the jobs from the bandits' own sheets, the habit from Pathfinder's first NPC Codex: they start from hiding, all at once, and are poor at anything cleverer). A band that has somebody who grabs ("Combat Grab") and somebody the frightened are off-guard to ("Dread Striker") goes for one hero together: whom most of them can reach this round, who looks worth robbing (arms, shield and mail that show) or walks apart from the others first, who looks easy to hurt second, then who is shaken, held or hurt, and the nearer. Only what shows; how greedy or careful this gang is differs from gang to gang (the owner, 2026-12-30: only what they could know; with robes alone it was the wizard in 200 of 200). They keep to that one until he is down or yields. 200 ambushes each way, robbers of level 2 on a party of level 3: the first round's blows all on one hero in 85 of 197 fights with it and 58 without, heroes brought down 247 and 211, grabs a friend then used 135 and 105. DROPPED: the others waiting ("Delay") for the one who grabs. They gained nothing by it and stood there longer. SIM_NO_GANG=1 takes it out */
const MARK = { purse: .8, apart: .8, soft: .9, far: .4, heavy: 2 }, GANGS = !!process.env.SIM_LAYERS && !process.env.SIM_NO_GANG;
const grabs = c => c.strikes.some(s => s.act === "grab"), dreads = c => (c.offTo ?? []).includes(C.FRIGHTENED), ableOne = j => st.side[j] === 1 && up(j) && !st.gave[j] && !st.nap[j] && !idle(j) && !["mindless", "animal"].includes(st.card[j].mind), rush = (j, t) => gap(j, t) <= 2 * (st.card[j].speed ?? 25) + Math.max(5, st.card[j].reach ?? 5);
export function inGang(i) { if (!GANGS || !st.walks || !ableOne(i)) return false; const c = st.card[i]; if (!grabs(c) && !dreads(c) && !c.prey) return false; let g = 0, d = 0; for (let j = 0; j < st.n; j++) if (st.side[j] === 1 && !["mindless", "animal"].includes(st.card[j].mind)) { if (grabs(st.card[j])) g = 1; if (dreads(st.card[j])) d = 1; } return !!g && !!d; }
export function oneMark() { const good = t => t >= 0 && st.side[t] === 0 && up(t) && !st.gave[t]; const who = []; st.gang = new Set(); for (let j = 0; j < st.n; j++) if (inGang(j)) { st.gang.add(j); if (!st.card[j].prey) who.push(j); } const reach = t => who.filter(j => rush(j, t)).length; if (good(st.mob) && reach(st.mob) > 0) return; let b = -1, w = -1e9, why = ""; const show = t => { const c = st.card[t]; return new Set(c.strikes.filter(s => !s.spell && !s.act && s.name !== "Fist").map(s => s.name.replace(/ \(.*/, ""))).size + (c.shield ? 1 : 0) + (c.wears === "mail" ? 1 : 0); }, mail = t => st.card[t].wears === "mail"; let rich = 1; for (let t = 0; t < st.n; t++) if (good(t) && !mail(t)) rich = Math.max(rich, show(t)); st.greed ??= new Dice(Math.imul(st.seed, 0x5851F42D) ^ 0x4C957F2D).d20() / 20;
  for (let t = 0; t < st.n; t++) { if (!good(t)) continue; const n = reach(t); if (!n) continue; const wears = st.card[t].wears; let far = 0, alone = 1, cut = 1; for (const j of who) far += gap(j, t) / 25 / who.length; for (let k = 0; k < st.n; k++) if (k !== t && good(k)) { const g = gap(k, t); if (g <= 10) alone = 0; if (g <= 25) cut = 0; }
    const parts = { "looks worth robbing": MARK.purse * (.5 + st.greed) * Math.min(1, show(t) / rich), "walks apart from the others": MARK.apart * alone, "looks easy to hurt": MARK.soft * (1.5 - st.greed) * (wears === "robes" ? 1 : wears === "leather" ? .5 : 0) - (st.raised[t] ? .5 : 0), "is in trouble already": (has(t, C.FRIGHTENED) ? .5 : 0) + (st.held[t] ? .7 : 0) + (2 * st.hp[t] <= st.mx[t] ? .5 : 0) }, v = n + Object.values(parts).reduce((x, y) => x + y, 0) - MARK.far * far - (mail(t) && !cut && 2 * st.hp[t] > st.mx[t] ? MARK.heavy : 0) /* heavy armor last, unless a move away from every friend or half dead (the owner, 2026-12-30: drop people quickly, then outnumber the heavy one) */; if (v > w) { w = v; b = t; why = Object.entries(parts).sort((x, y) => y[1] - x[1])[0][0]; } }
  st.mob = b; if (b >= 0) say(`  The gang goes for ${nameOf(b)}: ${why}.`); }
/** Whom i's gang is after, if it can get at him now; else -1. Asked from inside a mind, which doesn't see its friends' cards: so who belongs was noted before (`oneMark`). */
export const mobOf = i => st.mob >= 0 && up(st.mob) && !st.gave[st.mob] && st.gang.has(i) && (st.card[i].prey || rush(i, st.mob)) ? st.mob : -1;
/* THE PACK'S DELAY (2026-12-30). "Delay" (free action, Player Core 416): "You wait for the right moment to act ... You can return to the initiative order as a free action triggered by the end of any other creature's turn. This permanently changes your initiative to the new position. You can't use reactions until you return". One of a pack of beasts that isn't in the fight yet waits for the last of its own who still acts this round and comes right after it, once a fight: from then on they act one behind the other, and no hero stands between the first one's leap and the others'. It knows which of its own have yet to act, nothing of the heroes' turns. Only while nothing is on it or by it that counts by turns, and only a kind without a Reactive Strike to lose, so that what Delay does to effects and reactions never comes up. 120 fights in open woods: the first one in died before another had bitten in 41 without, 14 with it; bites 186 and 340. Orcs tried it too and won nothing by it (they hit less and later): a band goes in on its own temper. SIM_NO_DELAY=1 takes it out */
const BIDES = !!process.env.SIM_LAYERS && !process.env.SIM_NO_DELAY, BIDE = { with: 60, foes: 120 };
export function bides(i) {
  const c = st.card[i]; if (!BIDES || !st.walks || st.side[i] !== 1 || st.waited.has(i) || !up(i) || st.nap[i] || st.gave[i] || st.prone[i] || st.held[i] || idle(i) || c.mind !== "animal" || !c.pack || c.reactive) return false;
  const g = foeGap(i, st.x[i], st.y[i]); if (g <= 10 || g > BIDE.foes) return false; for (let e = 0; e < st.efN; e++) if (st.efWho[e] === i || st.efSrc[e] === i) return false; if (st.pers[i]?.length) return false;
  const kin = j => j !== i && st.side[j] === 1 && up(j) && !st.nap[j] && !st.gave[j] && !idle(j) && st.card[j].mind === "animal" && st.card[j].pack && gap(i, j) <= BIDE.with;
  let last = -1; for (let j = 0; j < st.n; j++) if (kin(j) && foeGap(j, st.x[j], st.y[j]) <= 10) return false; for (let k = st.cur + 1; k < st.n; k++) if (kin(st.order[k])) last = k; if (last < 0) return false;
  let hero = false; for (let k = st.cur + 1; k < last; k++) if (st.side[st.order[k]] === 0 && up(st.order[k])) hero = true; if (!hero) return false;   /* nobody between them: it comes to the same, so nothing is said */
  st.waited.add(i); const o = st.order, by = o[last]; for (let k = st.cur; k < last; k++) o[k] = o[k + 1]; o[last] = i; say(`${nameOf(i)} delays its turn: it waits for ${nameOf(by)}.`); return true;
}
/** "Knocked Out and Dying": the fallen one's place in the initiative order moves to just before the turn in which it fell. */
function moveBefore(t, by) {
  const o = st.order; let a = -1, b = -1; for (let k = 0; k < st.n; k++) { if (o[k] === t) a = k; if (o[k] === by) b = k; } if (a < 0 || b < 0 || a === b) return;
  if (a < b) { for (let k = a; k < b - 1; k++) o[k] = o[k + 1]; o[b - 1] = t; } else { for (let k = a; k > b; k--) o[k] = o[k - 1]; o[b] = t; if (b <= st.cur) st.cur++;
    for (let e = 0; e < st.efN; e++) if ((st.efAt[e] === AT.MAKER ? st.efSrc[e] : st.efWho[e]) === t && st.efLeft[e] && st.efEnd[e] < 1e9) st.efEnd[e]++; }   /* its turn of this round is now the next round's, and what is counted by its turns runs so much longer */
}
/** Healing: HP back up to its most. "Dying" ends at 1 HP or more and leaves the creature "Wounded" 1, or 1 worse; it wakes, still prone. */
export function mend(t, n) {
  if (st.dead[t]) return; const was = up(t); ours?.healed(t, n); st.hp[t] = Math.min(st.mx[t], st.hp[t] + n); log?.note(E.HP, t, st.hp[t], 0); if (st.nap[t]) rouse(t); if (st.hp[t] === st.mx[t]) { record.whole(t); st.pers[t] = st.pers[t].filter(p => p.type !== "bleed"); }   /* "Persistent bleed" ends at full HP */
 
  if (st.dying[t]) { st.dying[t] = 0; st.wounded[t]++; } if (!was && st.hp[t] > 0) { parted(t); st.out[t] = 0; settle(t); st.up[st.side[t]]++; log?.note(E.RISE, t, 0, 0); }
}

/** One attack roll and what it does: the Strike itself, or a Reactive Strike (reacting). n: attacks made this turn. Returns the degree of success. */
function swing(i, s, b, n, reacting) { if (st.aloft && !s.ranged) record.reaches3(st, i, b, s.reach); const had = doer; doer = i; st.noisy = true; st.din = st.y[i] * W + st.x[i];   /* where the fight was last heard from (packet.mjs: hearing) */ const aided = !reacting && st.opened.size > 0 && setUp(i, b); const deg = blow(i, s, b, n, reacting); if (aided) { st.opened.delete(b); st.openUsed++; } doer = had; if (!reacting) reprisal(i, b); if (deg >= 2 && !reacting) captures(i, b); if (!reacting && st.backers) strikesBack(i, b, deg); return deg; }
/** A Strike back (shapes.mjs: back): by the one that was struck or hurt, or by a friend of that one who has the striker in reach. One reaction; each only once for this blow */
function strikesBack(i, b, deg) { const hurtIt = deg >= 2 && st.dealt > 0; for (let j = 0; j < st.n && up(i); j++) { const q = st.card[j].strikesBack; if (!q || st.side[j] === st.side[i] || st.side[j] !== st.side[b] || (q.when === "friend") !== (j !== b) || q.when === "hurt" && !hurtIt || !answers(j) || st.held[j] === 2 || has(j, C.FLEEING) || st.gave[j] || st.nap[j]) continue;
    let s = null; for (const k of q.only) { const z = st.card[j].strikes[k]; if (inHand(j, z) && !(st.load[j * STRIKES + k] > 0) && canHit(j, z, i, st.x[j], st.y[j]) && (!q.far || gap(i, j) >= 20) && (!s || z.avg > s.avg)) s = z; } if (!s) continue;
    record.reacted(j); st.react[j] = 0; st.backs++; say(`  ${nameOf(j)} strikes back${j === b ? "" : ` for ${nameOf(b)}`} (${q.name}, reaction).`); const had = st.gift; st.gift = q.dice ? { dice: q.dice, back: true } : null; swing(j, s, i, 0, q.name); st.gift = had; } }
/** "Bodyguard's Reprisal": whoever attacks the one it guards is struck, if it can be reached. */
/** may it Rend: two blows running of the listed kind have hit the same foe this turn, and he is still up and in reach */
/** "Bushwhack": where it would stand after a Stride of up to 10 feet from which it can reach t, or null: not at one who has noticed it. In a plan as [x, y] */
export function creeps(i, t) { if (st.card[i].bushwhack === undefined || !st.hid[i] || !up(t) || !unseen(t, i) || stuck(i) || st.prone[i] || !canHold(i, t)) return null; if (gap(i, t) <= 5) return [st.x[i], st.y[i]]; if (gap(i, t) > 15) return null; flood(i, st.x[i], st.y[i], st.diag, 2); let b = null, w = 1e9; for (let q = 0; q < CELLS; q++) for (let p = 0; p < 2; p++) { const z = q * 2 + p, u = q % W, v = (q - u) / W; if (dist[z] === 32767 || dist[z] > 2 || dist[z] >= w || gapTo(i, u, v, t) > 5 || !standable(i, u, v)) continue; w = dist[z]; b = [u, v]; } return b; }
/** a cry that only frightens; and has t heard one this round already? (brains.mjs, intent.mjs: nobody croaks again at ears that have just shrugged it off) */
const onlyFear = q => q.type !== "one" && !q.parts.length && !!q.res?.[1]?.conds?.length && q.res[1].conds.every(c => c.k === C.FRIGHTENED);
const planned = i => { for (let q = 0; q < st.pn; q++) if (st.pk[q] === DO.AREA && onlyFear(st.card[i].areas[st.pa[q]])) return true; return false; };   /* one cry a turn is enough */
export const shrugged = (i, k, t) => POURS && !process.env.SIM_NO_HEARD && onlyFear(st.card[i].areas[k]) && (st.heard.get(t) === st.round || planned(i));
export const rendable = i => !!st.card[i].rends && st.pairN >= 2 && st.left >= 1 && up(st.pairAt) && canHit(i, st.card[i].strikes[st.card[i].rends[0]], st.pairAt, st.x[i], st.y[i]);
/** "Quick Capture": whoever hits it, and stands in reach of its leaves, is struck; a hit is a hold, without a check. A leaf that holds somebody else is not free for it. */
function captures(i, b) { const c = st.card[b], k = c.captures; if (k === undefined || !answers(b) || !up(i) || st.held[b] === 2 || has(b, C.FLEEING) || !canHit(b, c.strikes[k], i, st.x[b], st.y[b]) || st.holds[b] >= c.limbs && !st.hold[i * MAX + b]) return; record.reacted(b); st.react[b] = 0; st.captured++; say(`  ${nameOf(b)} snaps shut on ${nameOf(i)} (Quick Capture, reaction).`); const deg = swing(b, c.strikes[k], i, 0, "Quick Capture"); if (deg >= 2 && up(i) && !st.card[i].immune?.has("grabbed") && !st.hold[i * MAX + b]) { say(`    ${nameOf(i)} is caught in the leaf.`); grab(b, k, i, 1); } }
function reprisal(i, b) { const g = st.ward[b]; if (g < 0 || !st.card[g].reprises || !warded(b) || !answers(g) || !up(i) || st.held[g] === 2 || has(g, C.FLEEING)) return; let s = null; for (const q of st.card[g].strikes) if (!q.ranged && !q.spell && !q.act && inHand(g, q) && canHit(g, q, i, st.x[g], st.y[g]) && (!s || q.avg > s.avg)) s = q; if (!s) return; record.reacted(g); st.react[g] = 0; st.reprisals++; say(`  ${nameOf(g)} strikes back for ${nameOf(b)} (Bodyguard's Reprisal).`); swing(g, s, i, 0, "Reprisal"); }
function blow(i, s, b, n, reacting) {
  const c = st.card[i]; attackNumbers(i, s, b, st.x[i], st.y[i], n, reacting); const off = atk.off, why = atk.why; if (st.card[b].dodge) dodge(i, b, n, s);
  let face = d20(i); if (!reacting && st.sure[i]) { const g = d20(i); say(`  ${nameOf(i)} strikes surely: ${face} and ${g}.`); face = Math.max(face, g); st.sure[i] = 0; } const total = face + atk.bonus, deg = degreeOf(total, atk.ac, face), crit = deg === 3; mem?.attack(i, b, deg); ours?.attack(i, b, deg, total, face);
  if (rec) say(`  ${nameOf(i)}${reacting ? `'s ${reacting === true ? "Reactive Strike" : reacting} with ${s.name}` : ` ${s.act ? "uses" : s.cost > 1 ? "casts" : "Strikes with"} ${s.name}`}${s.ranged ? ` at range (${gap(i, b)} ft)` : ""} at ${nameOf(b)}: rolls ${face} ${atk.bonus < 0 ? "-" : "+"} ${Math.abs(atk.bonus)} = ${total} against AC ${atk.ac}${notes(i, s)}: ${["critical miss", "miss", "hit", "critical hit"][deg]}.`);
  for (let e = st.efN - 1; e >= 0; e--) if (e < st.efN && st.efWho[e] === i && st.efDc[e] === NEXT) { record.used(i, st.efKind[e]); drop(e); } const nth = reacting ? 0 : st.swung[s.k]++; if (!reacting) { st.tried[s.k] |= 1 << b; st.missed[s.k] = deg < 2 ? 1 : 0; }
  if (deg < 2) { if (deg === 1 && s.splash.length) splash(i, s, b, true); return deg; }
  const T = st.card[b], hard = crit && !T.iwr.immCrit;   /* "Immunity" to critical hits: the damage of a hit */
  /* "Forceful": the second attack with it deals 1 more for each weapon die, a later one 2. "Backstabber": 1 more precision damage to one off-guard */
  const more = (s.forceful ? Math.min(2, nth) * s.parts[0].n : 0) + (s.stab && atk.off && !T.iwr.immPrecision ? s.stab : 0), less = (s.attr === "cast" || s.dexDamage || s.ranged && !s.thrown ? 0 : has(i, C.ENFEEBLED)) - more - (st.gift && !reacting ? st.gift.dmg ?? 0 : 0) - (s.parts.length ? has(i, C.STRONGER) : 0);   /* "Enfeebled": Strength-based damage rolls too */
  const sneak = c.sneak && atk.off && !s.spell && !T.iwr.immPrecision, pack = c.pack && packed(i, b); let m = rollStrike(dice, s, hard, sneak ? c.sneak[0] : 0, sneak ? c.sneak[1] : 0, pack ? c.pack[0] : 0, pack ? c.pack[1] : 0, amt, mask, less); for (const v of c.versus ?? []) { if (v.once && st.first[i] === st.round || v.only && !v.only.includes(s.k) || v.prec && T.iwr.immPrecision || v.to && !against(i, b, v.to)) continue; if (v.once) st.first[i] = st.round; const x = !hard ? once(v) : HOUSE.dice ? once(v) + once(v) : once(v) * 2; if (v.mask) { amt[m] = x; mask[m++] = v.mask; } else amt[0] += x; } if (st.gift?.dice && m && (!reacting || st.gift.back)) amt[0] += !hard ? once(st.gift.dice) : HOUSE.dice ? once(st.gift.dice) + once(st.gift.dice) : once(st.gift.dice) * 2;
  let phys = false; for (const p of s.splash) { const k = s.parts.findIndex(q => q.mask === p.mask), v = once(p); if (k >= 0) amt[k] += v; else { amt[m] = v; mask[m++] = p.mask; } } for (let q = 0; q < m; q++) if (mask[q] & PHYSICAL) phys = true;
  let full = s.web || s.tongue ? 0 : soak(b, through(s, m, T.iwr)); if (s.alt.length) { const own = mask[0]; let b0 = own; for (const a of s.alt) { mask[0] = a; const v = soak(b, through(s, m, T.iwr)); if (v > full) { full = v; b0 = a; } } mask[0] = b0; }   /* "Versatile": the type that gets most through; its own when as good */
  const d = phys ? block(b, full) : full;   /* "Shield Block" comes before the damage is taken */
  if (rec && !s.web && !s.tongue) { let rolled = 0; for (let q = 0; q < m; q++) rolled += amt[q]; say(`    ${d} damage${full !== rolled ? ` (${rolled} before its immunities, weaknesses${T.crust ? ", Hardness" : ""} and resistances)` : ""}${sneak ? ", with Sneak Attack" : ""}${pack ? ", with Pack Attack" : ""}${d < full ? `, ${full - d} stopped by the shield` : ""}: ${nameOf(b)} ${st.hp[b]} -> ${Math.max(0, st.hp[b] - d)} HP.`); }
  if (sneak) { count(i, N.sneak); record.sneaks(st, i, b, why); } st.dealt = d; if (c.discipline === "pack" && d > 0) st.focus[st.side[i]] = b;   /* whom the pack hurt last */
  hurt(b, d, crit, st.order[st.cur], s.gentle); if (crit && d > 0) crack(b); for (const p of s.pers) if (hard && HOUSE.dice) burn(b, { ...p, n: p.n * 2, flat: p.flat * 2 }); else burn(b, p, hard ? 2 : 1); if (s.splash.length) splash(i, s, b, false); if (s.riders && !st.dead[b]) for (const r of s.riders) if (!r.off || off) follow(i, b, r, deg, d); if (s.tongue && up(b) && !T.immune?.has("grabbed")) { say(`    ${nameOf(b)} is caught by the tongue.`); st.tongued++; grab(i, s.k, b, 1); } return deg;
}
/** "Nimble Dodge": a reaction to being the target of an attack, before the roll: +2 circumstance to AC against it (cover and a raised shield are circumstance bonuses too: the best one counts). It is used on the first attack that comes; one who thinks ahead lets a third attack go by. */
function dodge(i, b, n, s) {
  const T = st.card[b].dodge; if (T !== true) { if (s.ranged ? !T.ranged : !T.melee || T.near && gap(i, b) > 5) return; if (!answers(b) || st.hid[i] || st.card[b].reactive && 2 * st.hp[b] > st.mx[b] || Math.max(atk.cover, atk.shield) >= T.by) return; record.reacted(b); st.react[b] = 0; st.ducks++; atk.ac += T.by - Math.max(atk.cover, atk.shield); say(`  ${nameOf(b)} turns the blow aside (${T.name}, +${T.by} AC).`); return; }   /* a monster's, read from its own text (shapes.mjs); one with a Strike for whoever moves saves its reaction for that until it is hurt */
  const had = Math.max(atk.cover, atk.shield); if (!st.react[b] || !up(b) || had >= 2 || has(b, C.STUNNED) || has(b, C.PARALYZED) || n > 1 && st.card[b].skill === "sharp") return;
  record.reacted(b); st.react[b] = 0; atk.ac += 2 - had; count(b, N.dodge); say(`  ${nameOf(b)} dodges nimbly (+2 AC).`);
}
/** What a Strike brings with it, once it has hit: a save, a condition, damage or an affliction. */
function follow(i, t, r, deg, d) {
  if (st.dead[t] || r.when === "crit" && deg < 3 || r.when === "harm" && d <= 0) return; if (r.ill) return expose(i, t, r.ill); if (r.living && (st.card[t].undead || st.card[t].construct) || shielded(t, r.traits)) return; const key = `${t}|${r.shared ? "" : i}|${r.name}`; if (r.immune && (st.immune.get(key) ?? 0) > st.round) return;
  say(`    ${r.name}:`); r.parts.forEach((p, z) => { rolled[z] = p.pers ? 0 : once(p); }); const got_ = r.save ? suffer(i, t, r.parts, r.res, r.save, r.dc - pen(i), 0, r.traits, once) : land(i, t, r.parts, r.res[deg === 3 ? 0 : 1], deg === 3 ? 0 : 1, 0, once, false, r.dc); if (r.save && got_ >= 2) mem?.saved(i, t, r.name); record.asked(key, st.round, got_, r); if (r.immune && r.immuneTo.includes(got_)) st.immune.set(key, st.round + r.immune); topple(i, t, r.res[got_], st.x[i] + st.sz[i] / 2, st.y[i] + st.sz[i] / 2, st.card[i].athletics);
}
/* "Immunity" to one of a power's traits (poison, disease, mental, fear ...) */
const shielded = (t, traits) => { const im = st.card[t].immune; if (im?.size) for (const w of traits) if (im.has(w)) return true; return false; };
/* pushed and knocked prone, by an area or a hit */
function topple(i, t, r, ox, oy, mod) { if (st.dead[t]) return; if (r.push && !(r.may && (st.left > 0 || st.order[st.cur] !== i))) shove(i, t, r.push, ox, oy, mod); if (r.prone && !st.prone[t] && !st.card[t].immune?.has("prone")) { st.prone[t] = 1; say(`    ${nameOf(t)} falls prone.`); } }

/* ---- "Afflictions" ---- */
/** Does a goblin dog's dander do anything to t? Not to goblins or other such dogs, nor to one who has the pox already. Friends who are neither are not spared. */
export const itchy = (i, t) => t !== i && !st.dead[t] && !st.card[t].itches && !st.card[t].traits?.includes("goblin") && !shielded(t, st.card[i].itches.kinds) && !st.ills[t].some(q => q.ill.name === st.card[i].itches.name);
/** t is exposed: a save; failure stage 1, critical failure stage 2. One it already has: a poison goes on by as much, its longest time unchanged; a disease or curse takes no new hold ("Multiple Exposures"). */
export function expose(i, t, ill) {
  if (st.dead[t] || shielded(t, ill.kinds)) return; const old = st.ills[t].find(q => q.ill.name === ill.name); if (old && !ill.kinds.includes("poison")) return;
  const deg = saves(t, ill, "against"); record.exposed(t, ill, deg); const by = deg === 0 ? 2 : deg === 1 ? 1 : 0; if (!by || ill.onset) return;
  if (old) return void stageTo(t, old, old.stage + by); const q = { id: ++st.illN, ill, src: i, stage: 0, wait: 0, most: ill.most || FOREVER, good: 0 }; st.ills[t].push(q); stageTo(t, q, by);
}
function saves(t, ill, word) { const mod = saveMod(t, ill.save), face = d20(t), deg = degreeOf(face + mod, ill.dc, face); say(`    ${nameOf(t)} ${word} ${ill.name}: ${ill.save} ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against DC ${ill.dc}: ${["critical failure", "failure", "success", "critical success"][deg]}.`); return deg; }
/* it comes to a stage, or stays in one for another while: the stage's damage and conditions. The conditions last as long as the stage; frightened, sickened, drained and stunned end by their own rules ("Conditions from Afflictions") */
function stageTo(t, q, n) {
  for (let e = st.efN - 1; e >= 0; e--) if (e < st.efN && st.efTag[e] === 100 + q.id) drop(e); if (n < 1) { st.ills[t].splice(st.ills[t].indexOf(q), 1); say(`    ${nameOf(t)} is rid of ${q.ill.name}.`); return; }
  q.stage = Math.min(n, q.ill.stages.length); const s = q.ill.stages[q.stage - 1]; q.wait = s.rounds || FOREVER; say(`    ${nameOf(t)} is at stage ${q.stage} of ${q.ill.name}.`);
  for (const c of s.conds) { const own = c.k === C.FRIGHTENED || c.k === C.SICKENED || c.k === C.DRAINED || c.k === C.STUNNED; give(t, c.k, c.v, own && !(q.ill.fixed && c.k === C.SICKENED) ? { src: q.src, dc: q.ill.dc } : { src: q.src, dc: q.ill.dc, tag: 100 + q.id }); if (st.dead[t]) return; }
  if (s.parts.length) { s.parts.forEach((p, k) => { amt[k] = once(p); mask[k] = p.mask; }); const d = soak(t, throughIwr(amt, mask, s.parts.length, iwrOf(t))); say(`    ${d} damage: ${nameOf(t)} ${st.hp[t]} -> ${Math.max(0, st.hp[t] - d)} HP.`); hurt(t, d, false, st.order[st.cur]); } if (!st.dead[t]) for (const p of s.pers) burn(t, p, 1);
}
/* the end of t's turn: its afflictions' time, and the save for each whose stage has run its length: a critical success two stages less, a success one, a failure one more, a critical failure two. "Virulent": two successes in a row for one stage, a critical success one */
function illsOn(t) {
  for (const q of [...st.ills[t]]) { if (st.dead[t]) return; if (q.most < FOREVER && --q.most <= 0) { stageTo(t, q, 0); continue; } if (q.wait >= FOREVER || --q.wait > 0) continue;
    const deg = saves(t, q.ill, "saves against"); record.fought(t, q.ill, deg); let by = [2, 1, -1, -2][deg]; if (q.ill.virulent) { if (deg === 3) by = -1; else if (deg === 2) { q.good = 1 - q.good; by = q.good ? 0 : -1; } if (deg !== 2) q.good = 0; } stageTo(t, q, q.stage + by); }
}

/* ---- auras ---- */
const masked = b => !!st.card[b].masks && st.hid[b] === 1;   /* "Mask Stench": nobody smells it while it lies in wait */
/** Is creature t in a's emanation from b? By the middle of its squares, as any area here, with line of effect. */
function within(b, a, t) { const s = st.sz[b], x = st.x[b], y = st.y[b], n = st.sz[t], far = 2 * a.size / 5; for (let q = 0; q < n * n; q++) { const cx = 2 * (st.x[t] + q % n) + 1, cy = 2 * (st.y[t] + Math.floor(q / n)) + 1, dx = Math.max(2 * x - cx, cx - 2 * (x + s), 0), dy = Math.max(2 * y - cy, cy - 2 * (y + s), 0); if (dx * dx + dy * dy + rise(st.z[b], s, st.z[t], n) ** 2 <= far * far && open(x + s / 2, y + s / 2, cx / 2, cy / 2)) return true; } return false; }
/** Someone has moved: whoever came into an aura by it is asked for its save ("enters": also when the bearer brings the aura). quiet: only take note of who is in what. */
function auraMove(m, quiet = false) {
  if (!st.auras) return; for (let b = 0; b < st.n; b++) { const list = st.card[b].auras; if (!list?.length || !up(b) || masked(b)) continue; for (let t = 0; t < st.n; t++) { if (st.side[t] === st.side[b] || st.dead[t] || m !== b && m !== t && !quiet) continue; let now = 0; for (let k = 0; k < list.length; k++) if (within(b, list[k], t)) now |= 1 << k; const was = st.inside[t * MAX + b]; st.inside[t * MAX + b] = now; if (quiet) continue; for (let k = 0; k < list.length; k++) if (now & ~was & 1 << k) auraOn(b, list[k], t); } }
}
/* one save against one aura */
function auraOn(b, a, t) {
  if (!up(t) || !up(b) || shielded(t, a.traits) || a.spares && isSpared(a.spares, { ally: false, self: false, undead: st.card[t].undead, notLiving: st.card[t].construct, traits: st.card[t].traits, name: st.card[t].name })) return; const key = a.known === "stench" ? `${t}||stench` : `${t}|${b}|${a.name}`; if ((st.immune.get(key) ?? 0) > st.round) return;
  say(`  ${nameOf(t)} is in ${nameOf(b)}'s ${a.name}:`); count(b, N.aura); a.parts.forEach((p, z) => { rolled[z] = p.pers ? 0 : once(p); }); const deg = a.save ? suffer(b, t, a.parts, a.res, a.save, a.dc - pen(b), 0, a.traits, once) : land(b, t, a.parts, a.res[1], 1, 0, once, false, a.dc);
  if (a.known === "stench" && deg < 2 && has(t, C.SICKENED)) st.reeks[t] = 1; if (a.save && deg >= 2) mem?.saved(b, t, a.name); record.asked(key, st.round, deg, a); if (a.immune && a.immuneTo.includes(deg)) st.immune.set(key, st.round + a.immune); topple(b, t, a.res[deg], st.x[b] + st.sz[b] / 2, st.y[b] + st.sz[b] / 2, st.card[b].athletics); if (!st.dead[t]) auraMove(t, true);
}
/* the start of t's turn in someone's aura */
function aurasOn(t) { for (let b = 0; b < st.n; b++) { const list = st.card[b].auras; if (!list?.length || st.side[b] === st.side[t] || !up(b) || masked(b)) continue; for (const a of list) if (a.start && up(t) && within(b, a, t)) auraOn(b, a, t); } }
/* "Concussive": the weaker of the target's resistances (and immunities) to piercing and to bludgeoning */
const through = (s, m, iwr) => s.concussive ? Math.max(throughIwr(amt, mask, m, iwr, BIT.piercing), throughIwr(amt, mask, m, iwr, BIT.bludgeoning)) : throughIwr(amt, mask, m, iwr);
/** "Splash": everyone within 5 feet of the target, friend or foe, and on a miss the target too. */
function splash(i, s, b, itself) {
  const x = st.x[b], y = st.y[b], n = st.sz[b], v = s.splash.map(once); for (let t = 0; t < st.n; t++) { if (st.dead[t] || t === b && !itself || gapHigh(x, y, n, st.z[b], st.x[t], st.y[t], st.sz[t], st.z[t]) > 5) continue; v.forEach((a, k) => { amt[k] = a; mask[k] = s.splash[k].mask; }); const d = soak(t, throughIwr(amt, mask, v.length, st.card[t].iwr)); if (!d) continue;
    say(`    ${d} splash damage: ${nameOf(t)} ${st.hp[t]} -> ${Math.max(0, st.hp[t] - d)} HP.`); hurt(t, d, false, st.order[st.cur], s.gentle); }
}
/** "Shield Block": the raised shield takes its Hardness off a physical blow; the shield and its bearer both take the rest. Its bearer blocks unless that would break the shield, and even then when it keeps it standing. */
function block(t, d) {
  const c = st.card[t]; if (idle(t)) return d; if (st.raised[t] === 2) { if (!st.react[t] || d <= 0 || !up(t) || has(t, C.STUNNED) || has(t, C.PARALYZED) || c.mind === "mindless") return d; record.reacted(t); st.react[t] = 0; record.lowered(t); st.raised[t] = 0; st.noWard[t] = 1; mem?.did("block", t); count(t, N.block); say(`    ${nameOf(t)}'s shield of force stops ${Math.min(d, c.ward.hardness)}, and is gone.`); return Math.max(0, d - c.ward.hardness); }   /* "Shield", the cantrip */
  if (!c.block || !st.raised[t] || !st.react[t] || d <= 0 || !up(t) || broken(t) || has(t, C.STUNNED) || has(t, C.PARALYZED)) return d; const rest = Math.max(0, d - c.shield.hardness), after = Math.max(0, st.shHp[t] - rest);
  if (after <= c.shield.bt && !(d >= st.hp[t] && rest < st.hp[t])) return d; record.reacted(t); st.react[t] = 0; log?.note(E.SHIELD, t, st.shHp[t] - after, 0); st.shHp[t] = after; mem?.did("block", t); count(t, N.block); say(`    ${nameOf(t)} blocks with its shield (the shield has ${after} HP left${after <= c.shield.bt ? ", broken" : ""}).`); return rest;
}
/* what stops an action before it starts. "Restrained": no attack or manipulate actions but Escape. "Fleeing": it must spend its actions getting away */
const bars = (i, attack, manip) => has(i, C.FLEEING) > 0 || (attack || manip) && st.held[i] === 2;
const ON = { MOVE: 1, MANIPULATE: 2, SHOOT: 3 };
/** "Reactive Strike": every foe of i with the reaction left and i in its reach takes it (they always do). No attack penalty counts or is added. Returns true when a critical hit disrupts i's manipulate action. */
function provoke(i, on) {
  let lost = false; if (!st.reactors[1 - st.side[i]]) return false;
  for (let j = 0; j < st.n && up(i); j++) { if (st.side[j] === st.side[i] || !st.react[j] || !st.card[j].reactive || !up(j) || idle(j) || has(j, C.STUNNED) || has(j, C.PARALYZED) || st.held[j] === 2 || has(j, C.FLEEING)) continue;
    let s = null; for (const k of st.card[j].reactive) { const q = st.card[j].strikes[k]; if (inHand(j, q) && !(st.load[j * STRIKES + k] > 0) && canHit(j, q, i, st.x[j], st.y[j]) && (!s || q.avg > s.avg)) s = q; } if (!s) continue;
    record.reacted(j); st.react[j] = 0; st.seen[j] = 1; eye?.answer(j, i); mem?.did("reactive", j); count(j, N.react); const deg = swing(j, s, i, 0, true); if (st.hid[j]) { st.hid[j] = 0; record.shown(j); } if (deg >= 2) count(j, N.reactHit); if (deg === 3 && on === ON.MANIPULATE) { lost = true; say(`    The blow disrupts what ${nameOf(i)} was doing.`); } }
  return lost;
}
/** Does i's action come to nothing? Reactions to it first, then "Grabbed" (a manipulate action needs a DC 5 flat check) and "Stupefied" (a spell needs one against 5 + its value). */
function foils(i, manip, shoots, spell) {
  let lost = manip || shoots ? provoke(i, manip ? ON.MANIPULATE : ON.SHOOT) : false; if (!up(i)) return true;
  if (!lost && manip && st.held[i]) { const f = d20(i); if (f < 5) lost = true; say(`  ${nameOf(i)}, held, needs a flat 5 for it: ${f}.`); }
  if (!lost && spell && has(i, C.STUPEFIED)) { const f = d20(i), dc = 5 + has(i, C.STUPEFIED); if (f < dc) lost = true; say(`  ${nameOf(i)}, stupefied, needs a flat ${dc} to cast: ${f}.`); }
  if (lost) { count(i, N.lost); say(`  ${nameOf(i)}'s action is lost.`); } return lost;
}
/** "Tumble Through" (Player Core, Actions 2370): a Stride through the space of one foe, which counts as difficult ground: Acrobatics against its Reflex DC on entering it. A failure ends the move there, and is answered as if it had moved out of the square it started in.
    The way is laid as a Stride's is (putWay, with `letThrough`). */
function tumble(i, k) {
  const c = st.card[i], s0 = st.ps[k], m = st.pl[k]; if (st.z[i] || st.sz[i] !== 1 || stuck(i) || st.prone[i] || m < 3 || st.path[s0] !== st.y[i] * W + st.x[i]) return false;
  let cost = 0, par = st.diag, x = st.x[i], y = st.y[i], t = -1; for (let q = 1; q < m; q++) { const p = st.path[s0 + q], nx = p % W, ny = Math.floor(p / W), o = st.occ[p]; if (Math.max(Math.abs(nx - x), Math.abs(ny - y)) !== 1) return false; const diag = nx !== x && ny !== y;
    if (o >= 0 && st.side[o] !== st.side[i] && up(o) && !st.gave[o]) { if (t >= 0 && t !== o || st.cells[p] >= TRUNK || diag && st.solid && (st.cells[y * W + nx] === SOLID || st.cells[ny * W + x] === SOLID)) return false; t = o; cost += (diag ? 1 + par : 1) + 1; } else { const e = stepCost(i, x, y, nx, ny, par); if (!e) return false; cost += e; } if (diag) par = 1 - par; x = nx; y = ny; }
  if (t < 0 || cost > pace(i) || !standable(i, x, y)) return false; if (has(i, C.FLEEING) && runsTo(i, x, y)) return false;
  st.left--; if (st.free > 0) st.free--; st.lastDo = DO.TUMBLE; count(i, N.stride); freeAll(i, false); const from = spot(i); let lx = st.x[i], ly = st.y[i], tried = false; const lies = () => { if (st.x[i] !== lx || st.y[i] !== ly) { clearSquares(i); st.x[i] = lx; st.y[i] = ly; setSquares(i); } };
  for (let q = 1; q < m; q++) { const p = st.path[s0 + q]; provoke(i, ON.MOVE); if (!up(i) || stuck(i) || st.prone[i]) { if (!st.dead[i]) lies(); return true; }
    if (!tried && st.occ[p] === t) { tried = true; const f = d20(i), mod = (c.acrobatics ?? 0) - pen(i, C.CLUMSY), dc = 10 + saveMod(t, "reflex"), ok = degreeOf(f + mod, dc, f) >= 2; say(`  ${nameOf(i)} tries to Tumble Through ${nameOf(t)}'s space: ${f} + ${mod} = ${f + mod} against Reflex DC ${dc}. ${ok ? `It gets past, from ${from} to [${x}, ${y}].` : `It is stopped at ${spot(i)}.`}`); st.tumbled[ok ? 1 : 0]++; if (!ok) { provoke(i, ON.MOVE); return true; } }
    clearSquares(i); st.x[i] = p % W; st.y[i] = Math.floor(p / W); log?.note(E.PASS, i, p, 0); st.woke[i] = 0; if (standable(i, st.x[i], st.y[i])) { lx = st.x[i]; ly = st.y[i]; setSquares(i); if (st.auras) auraMove(i); } }
  if (!up(i) && !st.dead[i]) lies(); else st.diag = par; return true;
}
/** Forced movement ("Push", "Shove"): straight away from (fx, fy), up to so many feet, as far as there is room. It sets off no reactions. Someone held by another than the pusher only comes away if the push beats the holder's Fortitude DC. mod: the pusher's check modifier. */
function shove(by, t, feet, fx, fy, mod) {
  for (let g = 0; g < st.n; g++) if (g !== by && st.hold[t * MAX + g]) { const f = d20(by), dc = 10 + saveMod(g, "fortitude"); if (degreeOf(f + mod, dc, f) < 2) { say(`    ${nameOf(g)} keeps hold of ${nameOf(t)}.`); return false; } }
  if (has(t, C.IMMOBILIZED)) return false;
  const dx = 2 * st.x[t] + st.sz[t] - 2 * fx, dy = 2 * st.y[t] + st.sz[t] - 2 * fy, [ux, uy] = way8(dx, dy); let left = feet / 5, par = 0, x = st.x[t], y = st.y[t], n = 0; if (!dx && !dy) return false; clearSquares(t); const brave = st.brave; st.brave = 1;
  for (;;) { const e = ux && uy ? 1 + par : 1; if (e > left || !standable(t, x + ux, y + uy) || !stepCost(t, x, y, x + ux, y + uy, 0)) break; x += ux; y += uy; left -= e; if (ux && uy) par = 1 - par; n++; }
  st.brave = brave; const over = st.walks && left > 0 && has(t, C.IMMOBILIZED) === 0 && !st.z[t] && st.sz[t] === 1 && gapAt(x + ux, y + uy);
  st.x[t] = x; st.y[t] = y; if (n) st.took[t] = 0;   /* pushed out of its space: its Take Cover is over */ if (n && !st.out[t]) st.woke[t] = 0; setSquares(t); if (n) { say(`    ${nameOf(t)} is pushed to ${spot(t)}.`); parted(t); log?.note(E.MOVE, t, st.y[t] * W + st.x[t], 0); freeAll(t, true); auraMove(t); } if (n && alight(t, x, y)) { st.shovedIn[st.side[by]]++; singe(t, HEAT.pass, "is pushed into the flames"); } if (over && up(t)) edge(by, t); return n > 0 || over;
}
const gapAt = (x, y) => x >= 0 && y >= 0 && x < W && y < H && st.cells[y * W + x] === BOUND;
export const GORGE = { feet: 30, dc: 20 };
/** "Forced Movement": pushed off a ledge. "Grab an Edge" (a reaction): Reflex or Acrobatics at the Climb DC; with no hand free only a critical success holds on. Who holds on hangs there, and climbs up as if standing up. Who falls takes half the feet, and is out of this fight: the climb back takes longer than it lasts. */
function edge(by, t) {
  const c = st.card[t], free = st.grip[t] === 2 || !c.shield && (c.role === "caster" || c.role === "healer"); let deg = 0; if (st.react[t] && !idle(t) && !has(t, C.STUNNED) && !has(t, C.PARALYZED)) { record.reacted(t); st.react[t] = 0; const mod = Math.max(saveMod(t, "reflex"), (c.acrobatics ?? -9) - pen(t, C.CLUMSY)), f = d20(t); deg = degreeOf(f + mod, GORGE.dc, f); say(`    ${nameOf(t)} goes over the edge and tries to Grab an Edge: ${f} + ${mod} = ${f + mod} against DC ${GORGE.dc}${free ? "" : ", with no hand free"}.`); } else say(`    ${nameOf(t)} goes over the edge.`);
  if (deg === 3 || deg === 2 && free) { st.prone[t] = 1; say(`    ${nameOf(t)} hangs on by the edge.`); return; }
  const d = GORGE.feet / 2; say(`    ${nameOf(t)} falls ${GORGE.feet} feet: ${d} damage.`); hurt(t, d, false, by); if (!st.dead[t]) goAway(t, -2);
}
/* the tries that are Athletics against a DC: what a Strike lets it follow with, and the actions anyone has */
const MOVES = { [DO.KNOCKDOWN]: ["reflex", "tries to knock", "down"], [DO.GRAB]: ["fortitude", "tries to grab", ""], [DO.PUSH]: ["fortitude", "tries to push", ""], [DO.TRIP]: ["reflex", "tries to trip", ""], [DO.GRAPPLE]: ["fortitude", "tries to grapple", ""], [DO.SHOVE]: ["fortitude", "tries to shove", ""], [DO.DISARM]: ["reflex", "tries to disarm", ""] }, WITH = { [DO.TRIP]: "trip", [DO.GRAPPLE]: "grapple", [DO.SHOVE]: "shove", [DO.DISARM]: "disarm" };
/** How far i's Trip, Grapple, Shove or Disarm goes with Strike a (-1: a free hand): 5 feet, or its weapon's reach when the weapon has that trait. */
export const armsReach = (i, kind, a) => { const s = a >= 0 ? st.card[i].strikes[a] : null; return s && !s.ranged && s.traits.includes(WITH[kind]) && inHand(i, s) ? s.reach : 5; };
const armedOne = t => st.card[t].strikes.some(s => s.armed);
export const followed = (s, kind) => kind === DO.KNOCKDOWN ? s.knock : kind === DO.GRAB ? s.grab : s.push;
export const canHold = (i, t) => canTrip(st.card[i].rank, st.card[t].rank) && !st.card[t].immune?.has("grabbed");
function tryIt(i, k, kind, a, b, cost) {
  const c = st.card[i], after = kind === DO.KNOCKDOWN || kind === DO.GRAB || kind === DO.PUSH; if (st.side[b] === st.side[i] || !up(b) || !canTrip(c.rank, st.card[b].rank) || bars(i, true, false)) return false;
  /* the follow-ups: straight after a Strike that hit and lists it; the try neither takes nor adds to the multiple attack penalty. The others are attacks like any other, in 5 feet's reach */
  if (after ? st.lastDo !== DO.STRIKE || st.lastStrike !== a || st.lastTarget !== b || !st.lastHit || !followed(c.strikes[a], kind) || !canHit(i, c.strikes[a], b, st.x[i], st.y[i]) : gap(i, b, armsReach(i, kind, a)) > armsReach(i, kind, a) || !loe(st.x[i], st.y[i], st.sz[i], st.x[b], st.y[b], st.sz[b])) return false;
  const [save, word, tail] = MOVES[kind], hand = kind === DO.DISARM, down = save === "reflex" && !hand, grips = kind === DO.GRAB || kind === DO.GRAPPLE; if (hand ? !armedOne(b) || st.grip[b] === 2 : down ? st.card[b].immune?.has("prone") : grips && !canHold(i, b)) return false;
  if (!after) { st.pen = attackPenalty(st.attacks, false); st.attacks++; } if (!after) log?.note(E.AIM, i, b, 2); const sure = kind === DO.GRAB && c.strikes[a].act === "grab" /* "Combat Grab": the hit is the hold, nothing is rolled */, mod = athletics(i) + (after ? 0 : st.pen), face = sure ? 0 : d20(i), dc = 10 + saveMod(b, save), deg = sure ? 2 : degreeOf(face + mod, dc, face); st.left -= cost; st.lastDo = kind; st.lastHit = false; mem?.deed(i, `used ${DO_NAME[kind]}`, b); ours?.does(i);
  count(i, after ? kind === DO.GRAB ? N.grabTry : kind === DO.PUSH ? N.pushTry : N.kdTry : N.manTry); if (deg >= 2) count(i, after ? kind === DO.GRAB ? N.grabDone : kind === DO.PUSH ? N.pushDone : N.kdDone : N.manDone);
  if (sure) say(`  ${nameOf(i)} has hold of ${nameOf(b)} with its free hand.`); else if (rec) say(`  ${nameOf(i)} ${word} ${nameOf(b)}${tail && ` ${tail}`}: rolls ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against ${save === "reflex" ? "Reflex" : "Fortitude"} DC ${dc}: ${[hand ? "critical failure, and is off-guard" : "critical failure, and falls prone itself", "failure", "success", "critical success"][deg]}${deg < 2 ? "" : hand ? deg === 3 ? ", its weapon falls" : ", its grip loosened" : down ? ", prone" : grips ? deg === 3 ? ", restrained" : ", grabbed" : ""}.`);
  /* "Trip": prone; 1d6 bludgeoning too on a critical success. "Grapple": grabbed, restrained on a critical success; a failure lets go one already held; on a critical failure the target may put the grappler on the floor (what it always does here). "Shove": 5 feet, 10 on a critical success; a listed distance takes the place of the 5, and is never less than that on a critical one */
  /* "Disarm": -2 to attacks with it until it takes an action to change its grip; critical: the weapon falls and must be picked up; critical failure: off-guard to its own next turn */
  if (hand) { if (deg === 0) give(i, C.OFFGUARD, 1, { src: i, left: 1, at: AT.OWN_START }); else if (deg >= 2) { const v = Math.max(st.grip[b], deg - 1); record.grip(b, v); st.grip[b] = v; } return true; }
  if (grips && deg < 2) record.freed(i, b); if (deg === 0) { if (grips) letGo(i, b); st.prone[i] = 1; st.pn = k + 1; }   /* on the floor: the rest of the plan is thought through again */
  else if (down) { if (deg >= 2) st.prone[b] = 1; if (deg === 3) { amt[0] = dice.die(6); mask[0] = BLUDGEON; const d = soak(b, throughIwr(amt, mask, 1, iwrOf(b))); say(`    ${d} damage${d !== amt[0] ? ` (${amt[0]} before its immunities, weaknesses${st.card[b].crust ? ", Hardness" : ""} and resistances)` : ""}: ${nameOf(b)} ${st.hp[b]} -> ${Math.max(0, st.hp[b] - d)} HP.`); hurt(b, d, false, i); }
    if (deg >= 2 && kind === DO.TRIP && c.sweeps === a && a >= 0 && st.react[i] && up(b) && canHit(i, c.strikes[a], b, st.x[i], st.y[i])) { const pen = st.pen, n = st.attacks; record.reacted(i); st.react[i] = 0; st.attacks++; st.swept++; st.sweeps++; say(`  ${nameOf(i)} rips the hook back through ${nameOf(b)} (Sweeping Hook, reaction).`); swing(i, c.strikes[a], b, n, false); st.pen = pen; } }
  else if (grips) { if (deg === 1) letGo(i, b); else { if (kind === DO.GRAB && st.holds[i] >= (c.limbs ?? 1)) for (let v = 0; v < st.n; v++) if (v !== b && st.hold[v * MAX + i] && st.holdBy[v * MAX + i] === a) { record.freed(i, v); letGo(i, v); } grab(i, a, b, deg - 1); } }   /* one limb, one hold: it lets go of the first */
  else if (deg >= 2) shove(i, b, deg === 3 ? Math.max(10, after ? c.pushFeet : 0) : after ? c.pushFeet : 5, st.x[i] + st.sz[i] / 2, st.y[i] + st.sz[i] / 2, mod);
  return true;
}
/** One creature's saving throw against damage and what comes with it. parts: the damage rolled once for all, in `rolled`; res: what each degree does. */
const rolled = i32(8), SAVES = ["fortitude", "reflex", "will"];
function suffer(i, t, parts, res, save, dc, cover, traits, times, gentle = false, cap = st.card[i].level, magic = false) { st.noisy = true; st.din = st.y[i] * W + st.x[i]; const incap = traits.includes("incapacitation");
  const mod = saveMod(t, save) + cover + (magic && st.card[t].vsMagic ? Math.max(0, st.card[t].vsMagic - has(t, C.STEADIER)) : 0), face = d20(t); let deg = degreeOf(face + mod, dc, face); if (st.side[t] === 1) st.saw[t * 3 + SAVES.indexOf(save)] += [-2, -1, 1, 2][deg]; if (incap && st.card[t].level > cap) deg = Math.min(3, deg + 1);   /* "Incapacitation": a target of a higher level (for a spell: over twice its rank) does one better */
  if (deg === 2 && save === "will" && st.card[t].brave && traits.includes("fear")) deg = 3;   /* "Bravery" */
  return land(i, t, parts, res[deg], deg, 1, times, gentle, dc, rec ? `${save} ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against DC ${dc}${cover ? ` (cover +${cover})` : ""}: ${["critical failure", "failure", "success", "critical success"][deg]}` : "");
}
/* what one degree does to t (deg is handed back) */
function land(i, t, parts, r, deg, saved, times, gentle, dc, said = "") {
  const m = parts.length; let d = 0, all = 0, half = 0; if (r.mult) { for (let q = 0; q < m; q++) { const p = parts[q].pers ? 0 : rolled[q]; all += p; amt[q] = Math.floor(p * r.mult); half += amt[q]; mask[q] = parts[q].mask; } if (half < Math.floor(all * r.mult)) amt[0] += Math.floor(all * r.mult) - half; d = soak(t, throughIwr(amt, mask, m, st.card[t].iwr)); }
  if (rec && (said || d)) say(`    ${nameOf(t)}: ${said}${said && d ? ", " : ""}${d ? `${d} damage: ${st.hp[t]} -> ${Math.max(0, st.hp[t] - d)} HP` : ""}.`);
  hurt(t, d, saved && deg === 0, i, gentle); if (st.dead[t]) return deg; if (r.mult) for (const p of parts) if (p.pers) burn(t, p, r.mult); for (const p of r.pers) burn(t, p, 1);
  if (r.stop && st.react[t]) { record.reacted(t); st.react[t] = 0; }   /* "Command": no reactions until it has obeyed */
  for (const c of r.conds) { const left = c.rounds ? times(c.rounds) : 0; if (give(t, c.k, c.v, { src: i, left, at: c.at, dc: left && !c.esc ? 0 : dc, tag: c.asLong !== undefined ? c.asLong + 1 : 0 })) say(`    ${nameOf(t)} is ${C_NAME[c.k]}${VALUED_C.has(c.k) ? ` ${c.v}` : ""}${left ? c.at === AT.MAKER ? ` for ${left} round${left > 1 ? "s" : ""}` : " until its next turn" : ""}.`); }
  return deg;
}
const once = r => { let n = r.flat; for (let q = 0; q < r.n; q++) n += dice.die(r.d); return n; };

/* "Dazzled": everyone is concealed to it: a flat 5 for whatever is aimed at one creature, or it goes wide */
function dimmed(i, t) { if (st.blaze !== null && st.round >= HEAT.smoke && t >= 0 && st.side[t] !== st.side[i] && gap(i, t) > 5 && (st.fuel[st.y[i] * W + st.x[i]] || st.fuel[st.y[t] * W + st.x[t]])) { const f = d20(i); say(`  ${nameOf(i)} peers through the smoke at ${nameOf(t)} and needs a flat 5: ${f}.`); return f < 5; } if (st.lit === null || t < 0 || st.side[t] === st.side[i] || seenFrom(st.x[i], st.y[i], st.x[t], st.y[t]) !== 1) return false; const f = d20(i); say(`  ${nameOf(i)} can hardly make out ${nameOf(t)} in the gloom and needs a flat 5: ${f}.`); return f < 5; }
function blurred(i) { if (!has(i, C.DAZZLED)) return false; const f = d20(i); say(`  ${nameOf(i)}, dazzled, needs a flat 5: ${f}.`); return f < 5; }

/* ---- what the settings bring ---- */
/** Is the fight still on: is there one on each side who is up and hasn't yielded? */
const on = () => st.up[0] > st.quit[0] && (st.up[1] > st.quit[1] || due.some(d => d.how === 0));   /* nobody left on the map, but the help that was fetched is on its way: the fight isn't over */
/** Does any of its squares lie on a way out? */
export const onExit = i => { if (st.exits) for (let v = 0; v < st.sz[i]; v++) for (let u = 0; u < st.sz[i]; u++) if (st.exitAt[(st.y[i] + v) * W + st.x[i] + u]) return true; return false; };
/* out of the fight, alive, with the HP it has; whom it carries goes with it. by: who carries it off, or -1 */
function goAway(i, by) {
  record.gone(st, i, by); if (up(i)) st.up[st.side[i]]--; const v = st.bears[i]; if (v >= 0) goAway(v, i); st.bears[i] = -1; st.borne[i] = -1; st.away[i] = 1; st.dead[i] = 1; st.out[i] = 1; st.dying[i] = 0; freeAll(i, true); for (let e = st.efN - 1; e >= 0; e--) if (e < st.efN && st.efWho[e] === i) drop(e); st.pers[i].length = 0; st.ills[i].length = 0; if (st.z[i]) grounded(i); else clearSquares(i);
  log?.note(E.AWAY, i, by, 0); say(by === -2 ? `    ${nameOf(i)} lies at the bottom, with ${st.hp[i]} of ${st.mx[i]} HP: out of this fight.` : by < 0 ? `  ${nameOf(i)} gets away, with ${st.hp[i]} of ${st.mx[i]} HP.` : `  ${nameOf(i)} is carried off.`);
}
/* WHO IS OFF THE MAP AND MAY COME (the setting `help`; intent.mjs, FETCH and AFTER in brain.table.mjs). due: { i, at: the round, how: 0 fetched help, 1 back by itself, 2 back with the help, from }. Nothing here knows why anybody comes: the fight memory says it (`leaves`), so without it nobody does */
let due = [], helps = null, unmet = new Set() /* those of them who haven't come yet */;
function leave(i) { const a = st.side[i] ? mem?.leaves?.(i) ?? null : null; goAway(i, -1); if (!a) return; log?.note(E.AFTER, i, AFTER_WORDS.indexOf(a.how), a.help ? 1 : 0); say(`    ${a.help ? `The others will be here in ${a.rounds} round${a.rounds === 1 ? "" : "s"}.` : a.how === "comes back when it can" ? "It means to come back when it can." : a.how === "lurks and follows" ? "It keeps near, out of sight." : a.how === "fetches others" ? a.back ? "It is off to the others too, and will be back with them." : "It is off to the others, but they come too late or are called already." : "It is gone for good."}`);
  const at = st.round + a.rounds; if (a.help && helps) { for (const k of helps.who) if (st.away[k]) due.push({ i: k, at, how: 0, from: i }); if (a.back) due.push({ i, at, how: 2, from: i }); } else if (a.back) due.push({ i, at, how: 2, from: i }); else if (a.how === "comes back when it can") due.push({ i, at, how: 1, from: -1 }); }
/* whose time it is, as a round begins */
function arrivals() { for (const d of due.splice(0)) if (d.at > st.round || !comesIn(d)) due.push(d); }
/* at the nearest free squares to where the runner (or it) left, on the same side of every wall; no room there: a round later */
function comesIn({ i, how, from }) {
  const k = from < 0 ? i : from, n = st.sz[i], list = [st.y[k] * W + st.x[k]], met = new Uint8Array(CELLS); met[list[0]] = 1; let b = -1; const free = (x, y) => { if (!standable(i, x, y)) return false; for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { const q = v * W + u; if (st.occ[q] >= 0 || st.low[q] >= 0 || st.slips && st.slip[q] >= 0) return false; } return true; };
  for (let z = 0; z < list.length && b < 0; z++) { const x = list[z] % W, y = (list[z] - x) / W; for (let d = 0; d < n * n && b < 0; d++) { const u = x - d % n, v = y - Math.floor(d / n); if (free(u, v)) b = v * W + u; } for (const [u, v] of [[x, y - 1], [x, y + 1], [x - 1, y], [x + 1, y]]) if (u >= 0 && v >= 0 && u < W && v < H && !met[v * W + u] && st.cells[v * W + u] < TRUNK && Math.max(Math.abs(u - st.x[k]), Math.abs(v - st.y[k])) <= 6) { met[v * W + u] = 1; list.push(v * W + u); } } if (b < 0) return false;
  record.back(st, i); unmet.delete(i); st.away[i] = st.dead[i] = st.out[i] = st.prone[i] = st.raised[i] = st.took[i] = st.react[i] = st.woke[i] = 0; st.x[i] = b % W; st.y[i] = (b - st.x[i]) / W; st.up[st.side[i]]++; setSquares(i); mem?.arrives?.(i, how ? -1 : from, how); log?.note(E.BACK, i, b, how); say(`  ${nameOf(i)} ${how === 1 ? "is back" : how ? "is back with the others" : "comes to help"}, at ${spot(i)}, with ${st.hp[i]} of ${st.mx[i]} HP.`);
  for (let j = 0; j < st.n; j++) st.inside[i * MAX + j] = st.inside[j * MAX + i] = 0; auraMove(i); return true;
}
/* one of those near by, beyond the encounter (lineup.mjs: others): it has had no square yet */
const beyond = (set, i) => !!set.setting?.help?.xp && set.setting.help.who.includes(i);
/* the reserve starts off the map */
function hold(i, placed) { record.absent(i, st.hp[i]); if (placed) clearSquares(i); st.up[st.side[i]]--; st.away[i] = st.dead[i] = st.out[i] = 1; }
/* an enemy's blow ends its yielding (speech.md: only that does) */
function resume(i, by) { st.gave[i] = 0; st.quit[st.side[i]]--; record.resumed(i); log?.note(E.RESUME, i, by, 0); if (by >= 0) say(`    ${nameOf(i)} was struck though it had yielded: it fights on.`); }
/** A sleeper wakes; it is still prone. */
function rouse(i) { st.nap[i] = 0; record.roused(i); log?.note(E.ROUSE, i, 0, 0); say(`    ${nameOf(i)} wakes.`); }
/** "Unconscious": at the start of its turn a sleeper may hear what goes on: Perception against the noise: DC 10 once there is a fight to hear (the module's "Noise DC"), before that its foes' lowest Stealth DC (untrained: 10 and Dexterity, which is their Acrobatics here). */
function wakes(i) { let dc = 10; if (!st.noisy) { dc = 99; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) dc = Math.min(dc, 10 + (st.card[j].stealth ?? st.card[j].acrobatics)); } const f = d20(i), mod = st.card[i].perception, deg = degreeOf(f + mod, dc, f); say(`  ${nameOf(i)}, asleep, may hear it: Perception ${f} + ${mod} = ${f + mod} against DC ${dc}.`); if (deg >= 2) rouse(i); }
/* "Bulk of Creatures": by size; "Bulk Limit": 5 and Strength without being encumbered, twice that for each size over Medium ("Bulk Conversions for Different Sizes") */
const BULK = [1, 3, 6, 12, 24, 48];
/** May i pick up b: unconscious, no bigger than i, beside it, and no more than it can carry unencumbered? (What b wears isn't counted.) */
export const canLift = (i, b) => b >= 0 && b < st.n && b !== i && st.out[b] === 1 && !st.dead[b] && st.bears[i] < 0 && st.borne[b] < 0 && !st.sl[i] && !st.prone[i] && st.rk[b] <= st.rk[i] && gap(i, b) <= 5 && loe(st.x[i], st.y[i], st.sz[i], st.x[b], st.y[b], st.sz[b]) && BULK[st.rk[b]] <= (5 + (st.card[i].str ?? 0)) * 2 ** Math.max(0, st.rk[i] - 2);
/* whom it carries comes along into its space */
function haul(i) { const v = st.bears[i]; if (v < 0 || !up(i)) return; freeAll(v, true); clearSquares(v); st.x[v] = st.x[i]; st.y[v] = st.y[i]; setSquares(v); log?.note(E.MOVE, v, st.y[v] * W + st.x[v], 0); }
/* carrier and carried part: the carried one stays where it is */
function parted(i) { for (const [a, b] of [[i, st.bears[i]], [st.borne[i], i]]) if (a >= 0 && b >= 0) { st.bears[a] = -1; st.borne[b] = -1; log?.note(E.LAY, a, b, 0); say(`    ${nameOf(a)} no longer carries ${nameOf(b)}.`); } }
/* the foes an area would do something to (the referee asks when someone has yielded) */
function foesIn(i, a, b) { caught(i, a, b, st.x[i], st.y[i]); return caughtIds.filter(t => st.side[t] !== st.side[i]); }
/* how those went who didn't fall, for the record's last line */
function settled() { let a = 0, y = 0; for (let k = 0; k < st.n; k++) { a += st.away[k] && !unmet.has(k) ? 1 : 0; y += st.gave[k]; } return `${unmet.size ? ` ${unmet.size} never came.` : ""}${a ? ` ${a} left the fight alive.` : ""}${y ? ` ${y} had yielded.` : ""}`; }
/* lays the setting out: ways out, and how the monsters start (docs/features/starts.md) */
/* the light that stays where it is, and who of the heroes carries one (the healer and the caster; else the first two) */
function lights() {
  const m = st.map; st.lit = null; st.bearers = []; if (!m?.dark) return; const lit = st.lit = new Uint8Array(CELLS); for (const r of m.daylight ?? []) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (x >= 0 && y >= 0 && x < W && y < H) lit[y * W + x] = 2;
  for (const l of m.lights ?? []) { const far = Math.ceil(l.dim / 5) + 1, cx = Math.floor(l.x), cy = Math.floor(l.y); for (let y = Math.max(0, cy - far); y <= Math.min(H - 1, cy + far); y++) for (let x = Math.max(0, cx - far); x <= Math.min(W - 1, cx + far); x++) { const d = gapFt(x, y, 1, cx, cy, 1), v = d <= l.bright ? 2 : d <= l.dim ? 1 : 0; if (v > lit[y * W + x] && open(x + .5, y + .5, l.x, l.y)) lit[y * W + x] = v; } }
  const heroes = []; for (let i = 0; i < st.n; i++) if (!st.side[i]) heroes.push(i); const pick = heroes.filter(i => ["healer", "caster"].includes(st.card[i].role)); st.bearers = (pick.length ? pick : heroes).slice(0, 2);
}
function lay(S) {
  for (const a of [st.away, st.gave, st.gaveOnce, st.quit, st.nap, st.sheath, st.hid]) a.fill(0); st.bears.fill(-1); st.borne.fill(-1); st.noisy = false; st.din = S?.noise ?? -1 /* a scenario's noise before the fight (a distraction): where those who hear it think the trouble is */; lights(); st.exits = !!S?.exit; if (st.exits) { st.exitAt.fill(0); for (const q of S.exit.at) st.exitAt[q] = 1; record.ways(S.exit.at); }
  due = []; helps = S?.help ?? null; unmet = new Set(helps?.who); if (helps) for (const i of helps.who) hold(i, !helps.xp);
  if ((!S?.start || S.start === "alert") && !S?.starts) return;
  for (let i = 0; i < st.n; i++) { if (!st.side[i] || st.away[i]) continue; const c = st.card[i], how = S.starts?.[i] ?? S.start;   /* a scenario says it for each creature: one group on watch, another asleep */ if (how === "alert") continue; if (how === "hidden") { st.hid[i] = 1; record.hides(i); continue; }
    if (c.strikes.some(s => s.armed)) { st.sheath[i] = 1; st.grip[i] = 2; record.grip(i, 2); } if (how === "asleep" && !c.undead && !c.construct && !c.immune?.has("unconscious") && !c.immune?.has("sleep")) { st.nap[i] = 1; record.sleeps(i); if (!c.immune?.has("prone")) st.prone[i] = 1; } }
}

/** Plays step k of the plan. Returns true, or false when it can't be made as things stand (the mind is asked again). Nothing is spent then. */
/* "Scamper": would a Stride of i's that ends at (x, y) be one? */
export const scampers = (i, x, y) => !!st.card[i].scampers && foeGap(i, st.x[i], st.y[i]) <= 5 && foeGap(i, x, y) > 5;
/* "Pragmatic Aid" (NPC Core, the kholo pragmatist): "sets up an advantageous avenue of attack for an ally within 10 feet of the same foe and then Steps away from that foe. The foe is off-guard to [its] ally's next attack." Kept until its maker's next turn: the text gives no end (ours) */
function setUp(i, t) { const g = st.opened.get(t); return g !== undefined && g !== i && st.side[g] === st.side[i] && gap(i, t) <= 10; }
/** The square it Steps to, away from t: as far from t as a Step goes, still in its own reach if it can, with the fewest foes beside it; null when there is none. */
export function offFrom(i, t) { const x = st.x[i], y = st.y[i], far = gapTo(i, x, y, t), r = Math.max(5, st.card[i].reach); let b = null, w = -1e9; if (stuck(i) || st.prone[i] || pace(i) < 2) return null; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, v = y + dy; if (!dx && !dy || u < 0 || v < 0 || u >= W || v >= H || !standable(i, u, v) || stepCost(i, x, y, u, v, 0) !== 1 || gapTo(i, u, v, t) <= far) continue; let s = gapTo(i, u, v, t) <= r ? 2 : 0; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && gapTo(i, u, v, j) <= 5) s--; if (s > w) { w = s; b = [u, v]; } } return b; }
/** What a Step would better for j, one square or none: foes in its reach, flanked ones, ones its friends already press (Pack Attack), less the danger. */
export function betterStep(j, want = -1) { if (stuck(j) || st.prone[j] || st.z[j] || pace(j) < 2 || has(j, C.FLEEING)) return null; const r = Math.max(5, st.card[j].reach), x = st.x[j], y = st.y[j];
  const worth = (u, v) => { let s = 0; for (let t = 0; t < st.n; t++) { if (st.side[t] === st.side[j] || !up(t) || st.gave[t]) continue; const g = gapTo(j, u, v, t); if (g <= r) s += (flanks(j, u, v, t) ? 2 : 1) + (t === want ? .5 : 0); if (g <= Math.max(5, st.card[t].reach)) s -= 2 * st.hp[j] < st.mx[j] ? 1.5 : .4; } return s; };
  let b = null, w = worth(x, y) + .5; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const u = x + dx, v = y + dy; if (!dx && !dy || u < 0 || v < 0 || u >= W || v >= H || st.cells[v * W + u] >= HARD || !standable(j, u, v) || stepCost(j, x, y, u, v, 0) !== 1) continue; const s = worth(u, v); if (s > w) { w = s; b = [u, v]; } } return b && [...b, w - worth(x, y)]; }
/** Who hears i's bellow: the book gives no distance, so sixty feet, as for a bark (ours). Nobody who sleeps, and nobody who takes no orders. */
export const toldOff = i => { const l = []; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && !st.nap[j] && !st.hid[j] && !st.gave[j] && !st.spur[j] && st.card[j].mind !== "mindless" && st.card[j].mind !== "animal" && gap(i, j) <= 60) l.push(j); return l; };
/** Who may Step at i's bark: "any allies who hear and understand this order". */
export const barkedAt = (i, guess = false /* while it thinks it doesn't know who has a reaction left (the packet doesn't say) */) => { const l = []; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && (guess ? up(j) && !idle(j) && !st.nap[j] && !st.hid[j] : answers(j)) && !st.gave[j] && st.card[j].mind !== "mindless" && st.card[j].mind !== "animal" && gap(i, j) <= 60) l.push(j); return l; };
/* "Swift Leap" (Monster Core, the ghoul): "[It] jumps up to half its Speed. This movement doesn't trigger reactions." Every Stride of its no longer than that is one */
export const leaps = (i, squares) => !!st.card[i].leaps && squares <= Math.floor(pace(i) / 2);
/* "Consume Flesh": beside a corpse not an hour old, once from each. A scenario lays them ("corpses"); nobody eats of a hero (the owner's rule: no monster picks one who is down) */
export const mealAt = (i, x, y) => st.corpses.findIndex((q, k) => !st.eaten.has(k * MAX + i) && gapFt(x, y, st.sz[i], q % W, Math.floor(q / W), 1) <= 5);
/* "Immobilizing Thrust": whom i has pinned is free again once i moves, strikes with the spear again, or falls */
function unpin(i) { record.released?.(i); for (let e = st.efN - 1; e >= 0; e--) if (e < st.efN && st.efKind[e] === C.IMMOBILIZED && st.efSrc[e] === i) { say(`    ${nameOf(st.efWho[e])} is no longer pinned.`); drop(e); } }
/* TRAPS LAID BEFOREHAND (real places only; a scenario's "snares"). The Kobold Trapper's "Construct Trap" (NPC Core): "The trap activates the next time a creature moves adjacent to it. The creature takes 2d6 [...] damage [...] with a DC 18 basic Reflex save. On a failure, the creature also takes a -5 status penalty to all Speeds". Its own people know where they lie and keep off (their picture of the ground, in `turn`); the heroes don't look for them: the text gives no DC to notice one. It goes off once, after the move is made */
const SNARE = { dc: 18, n: 2, d: 6, traits: [], parts: [{ n: 2, d: 6, flat: 0, type: "piercing", mask: damageMask("piercing"), pers: false }], res: [[2, 5], [1, 5], [.5, 0], [0, 0]].map(([mult, slow]) => ({ mult, conds: slow ? [{ k: C.SPEED, v: slow, rounds: { n: 0, d: 1, flat: 10 }, at: AT.OWN_END }] : [], prone: false, push: 0, pers: [] })) };
const nearSnare = q => { const x = q % W, y = (q - x) / W; for (const s of st.snares) { const u = s % W, v = (s - u) / W; if (Math.max(Math.abs(u - x), Math.abs(v - y)) <= 1) return s; } return -1; };
function snaps(i, k) { for (let q = st.ps[k] + 1; q < st.ps[k] + st.pl[k] && !st.dead[i]; q++) { const s = nearSnare(st.path[q]); if (s < 0) continue; st.snares = st.snares.filter(z => z !== s); st.snapped[st.side[i]]++; const own = st.side.subarray(0, st.n).indexOf(1); say(`    A trap at [${s % W}, ${Math.floor(s / W)}] goes off beside ${nameOf(i)}.`); rolled[0] = once(SNARE.parts[0]); suffer(own, i, SNARE.parts, SNARE.res, "reflex", SNARE.dc, 0, SNARE.traits, once); } }
function act(i, k) { const kind = st.pk[k], pins = st.card[i].pins; if (pins && (MOVED.has(kind) || kind === DO.STRIKE && /longspear/i.test(st.card[i].strikes[st.pa[k]].name))) unpin(i); const ok = act_(i, k); if (ok && st.snares.length && up(i) && MOVED.has(kind)) snaps(i, k); if (ok && (kind === DO.STRIDE || kind === DO.STEP || kind === DO.CRAWL || kind === DO.TUMBLE)) { if (st.blaze !== null && up(i)) { let hit = false; for (let q = st.ps[k] + 1; q < st.ps[k] + st.pl[k]; q++) if (st.blaze[st.path[q]]) hit = true; if (hit) singe(i, HEAT.pass, "goes through the flames"); } if (st.dead[i]) return ok; scuttles(i); slinks(i); } return ok; }
/** "Slink": a foe ends its movement beside it: it goes up to 10 feet, to where no foe is within 5 feet of it, if there is such a place. Provokes nothing. */
function slinks(i) {
  if (!up(i)) return; for (let j = 0; j < st.n; j++) { const far = st.card[j].slinks; if (!far || st.side[j] === st.side[i] || !answers(j) || st.gave[j] || stuck(j) || st.prone[j] || st.z[j] || gap(i, j) > 5) continue;
    flood(j, st.x[j], st.y[j], 0, Math.min(far / 5, pace(j))); let b = -1, w = 1e9; for (let q = 0; q < CELLS; q++) for (let p = 0; p < 2; p++) { const s = q * 2 + p; if (dist[s] === 32767 || !dist[s] || dist[s] > Math.min(far / 5, pace(j))) continue; const u = q % W, v = (q - u) / W; if (!standable(j, u, v)) continue; const g = foeGap(j, u, v); if (g <= 5) continue; const d = g + .1 * dist[s]; if (d < w) { w = d; b = q; } }
    if (b < 0) continue; const x = b % W, y = (b - x) / W; record.reacted(j); st.react[j] = 0; st.slunk++; say(`  ${nameOf(j)} slinks away from ${nameOf(i)}: ${spot(j)} to [${x}, ${y}] (reaction).`); clearSquares(j); st.x[j] = x; st.y[j] = y; setSquares(j); record.scuttled?.(j); log?.note(E.PASS, j, y * W + x, 0); } }
function act_(i, k) {
  const kind = st.pk[k], a = st.pa[k], b = st.pb[k], cost = costOf(i, k), c = st.card[i]; if (cost > st.left) return false;
  if (kind === DO.STRIKE) {
    const s = c.strikes[a], also = s.swipe ? st.ps[k] - 1 : -1, dive = !cost && st.freeHit?.dive || null; if (!cost && st.freeHit?.apart && (st.freeHit.combo ? st.comboOn >> b & 1 : st.lastTarget === b)) return false; if (!cost && st.freeHit?.beside && st.comboOn) { let near = false; for (let j = 0; j < st.n; j++) if (st.comboOn >> j & 1 && gap(j, b) <= 5) near = true; if (!near) return false; }   /* "two adjacent foes": they stand beside each other */ if (s.flourish && st.flour || also >= 0 && !swipes(i, s, b, also)) return false; if (st.dead[b] || st.side[b] === st.side[i] || !inHand(i, s) || st.load[i * STRIKES + a] > 0 || !canHit(i, s, b, st.x[i], st.y[i])) return false;
    const manip = !s.act && s.cost > 1 && (!s.spell || s.traits.includes("manipulate")); if (bars(i, true, s.act ? false : s.cost > 1)) return false; st.feint = 0; if (s.flourish) { record.flourish(i); st.flour = 1; }
    log?.note(E.AIM, i, b, 0); st.gift = null; if (st.freeHit && !cost) { record.charged(i, 0); st.feint = st.freeHit.off ? 1 : 0; const g = st.freeHit.gift ?? null; if (g && !(g.far && gapFt(st.fromX, st.fromY, st.sz[i], st.x[i], st.y[i], st.sz[i]) < g.far - 5)) st.gift = g; if (st.freeHit.combo) st.comboOn |= 1 << b; st.freeHit = st.freeHit.then ?? null; st.free = 0; } st.left -= cost; st.lastDo = kind; st.lastStrike = a; st.lastTarget = b; st.lastHit = false; const n = st.gift?.late ? st.comboN : st.attacks; st.attacks += s.counts ?? 1; st.pen = attackPenalty(n, s.agile); if (s.reload) st.load[i * STRIKES + a] = s.reload; if (s.thrown && s.pool >= 0) st.stock[i * STRIKES + s.pool]--; if (s.spell) { spend(i, s.cast); mem?.cast(i, b, s); ours?.cast(i); } else if (s.ranged) ours?.shot(i); ours?.parting(i, b);
    if ((s.ranged || s.spell) && foils(i, manip, s.ranged, s.cost > 1) || !up(i)) return true; if (!s.aims && (blurred(i) || dimmed(i, b))) return true; if (st.dead[b]) return true;
    count(i, n === 0 ? N.a1 : n === 1 ? N.a2 : N.a3); if (s.ranged) count(i, N.ranged);
    if (s.act) count(i, N[s.act]); const first = also >= 0 ? dice.mark() : null, deg = swing(i, s, b, n, false); st.feint = 0; if (c.role) st.mark[0] = b;
    /* "Swipe": one attack roll and one damage roll, held against both */
    if (also >= 0 && !st.dead[also]) { const end = dice.mark(); dice.back(first); if (swing(i, s, also, n, false) < 2 && deg >= 2) dice.back(end); }
    if (s.act === "roll" && deg < 2) { record.freed(i, b); letGo(i, b); }   /* "Death Roll": a miss lets him go */
    if (st.gift && deg >= 2 && up(b)) { for (const r of st.gift.riders ?? []) if (up(b)) follow(i, b, r, deg, st.dealt); if (st.gift.scares && up(b) && c.intimidation != null && !st.demo[b * MAX + i]) { const left = st.left; st.left = 1; { const n = st.pn, last = st.lastDo; put(DO.DEMORALIZE, b); act(i, n); st.pn = n; st.lastDo = last; } st.left = left; } } st.gift = null; st.lastHit = deg >= 2; if (c.rends) { if (deg < 2 || !c.rends.includes(a)) st.pairN = 0; else if (st.pairN && st.pairAt === b) st.pairN++; else { st.pairN = 1; st.pairAt = b; st.pairSaid = false; } } if (dive?.takes && deg >= 2) seizes(i, a, b); if (deg >= 2) { count(i, N.hits); if (deg === 3) count(i, N.crits); }
    return true;
  }
  if (kind === DO.STRIDE || kind === DO.STEP || kind === DO.CRAWL) { let quick = false;
    if (st.z[i] || stuck(i) || kind === DO.STEP && pace(i) < 2) return false;   /* "Step": only with a Speed of 10 feet or more. "Immobilized", "Grabbed", "Restrained": no move actions */
    if (!!st.prone[i] !== (kind === DO.CRAWL)) return false;   /* "Prone": the only move actions are Crawl and Stand. "Crawl": 5 feet, still prone, and only when prone */
    const s0 = st.ps[k], m = st.pl[k], far = kind === DO.STRIDE ? pace(i) : 1; let cost_ = 0, par = st.diag, x = st.x[i], y = st.y[i];
    if (m < 2 || st.path[s0] !== y * W + x) return false;
    for (let q = 1; q < m; q++) { const p = st.path[s0 + q], nx = p % W, ny = Math.floor(p / W), e = Math.max(Math.abs(nx - x), Math.abs(ny - y)) === 1 ? stepCost(i, x, y, nx, ny, par) : 0; if (!e) return false; cost_ += e; if (nx !== x && ny !== y) par = 1 - par; x = nx; y = ny; }
    quick = kind === DO.STRIDE && scampers(i, x, y); const leap = kind === DO.STRIDE && leaps(i, cost_);
    if (cost_ > far + (quick ? 1 : 0) || !standable(i, x, y) || kind !== DO.STRIDE && m !== 2) return false;
    if (has(i, C.FLEEING) && runsTo(i, x, y)) return false; if (st.held[i] && beyond_(i, x, y)) return false;   /* on a tongue: no farther off than it reaches */
    if (rec) say(`  ${nameOf(i)} ${kind === DO.STEP ? "Steps" : kind === DO.CRAWL ? "Crawls" : quick ? "Scampers" : leap ? "Leaps" : "Strides"} ${cost_ * 5} ft from ${spot(i)} to [${x}, ${y}].`);
    if (leap) st.leapt++; st.diag = par; st.left -= cost; if (st.free > 0) st.free--; st.lastDo = kind; count(i, kind === DO.STEP ? N.step : kind === DO.CRAWL ? N.crawl : N.stride); freeAll(i, false);   /* who moves lets go of whom it holds */
    /* "Reactive Strike" on leaving a square within reach: a Step sets off none. Whoever drops on the way lies in the last square it could have stopped in */
    if (st.auras || kind !== DO.STEP && st.reactors[1 - st.side[i]]) { let lx = st.x[i], ly = st.y[i];
      for (let q = 1; q < m; q++) { if (kind !== DO.STEP && !leap) { st.quick = quick ? i : -1; provoke(i, ON.MOVE); st.quick = -1; } if (!up(i) || q > 1 && (stuck(i) || !!st.prone[i] !== (kind === DO.CRAWL))) { if (st.dead[i]) return true; if (st.x[i] !== lx || st.y[i] !== ly) { clearSquares(i); st.x[i] = lx; st.y[i] = ly; setSquares(i); } return true; }
        const p = st.path[s0 + q]; clearSquares(i); st.x[i] = p % W; st.y[i] = Math.floor(p / W); log?.note(E.PASS, i, p, 0); st.woke[i] = 0; if (standable(i, st.x[i], st.y[i])) { lx = st.x[i]; ly = st.y[i]; setSquares(i); if (st.auras) auraMove(i); } }
      if (!up(i) && !st.dead[i] && (st.x[i] !== lx || st.y[i] !== ly)) { clearSquares(i); st.x[i] = lx; st.y[i] = ly; setSquares(i); } return true; }
    clearSquares(i); st.x[i] = x; st.y[i] = y; setSquares(i); st.woke[i] = 0; if (log) for (let q = 1; q < m; q++) log.note(E.PASS, i, st.path[s0 + q], 0); return true;
  }
  if (kind === DO.TUMBLE) return tumble(i, k);
  if (kind === DO.USE) { if (bars(i, false, false)) return false;
    if (a === 0) { const q = c.eats, k = q ? mealAt(i, st.x[i], st.y[i]) : -1; if (k < 0 || st.hp[i] >= st.mx[i]) return false; st.left--; st.lastDo = kind; st.eaten.add(k * MAX + i); let n = q.flat; for (let z = 0; z < q.n; z++) n += dice.die(q.d); const was = st.hp[i]; mend(i, n); say(`  ${nameOf(i)} eats of the corpse for ${n}: ${was} -> ${st.hp[i]} HP (Consume Flesh).`); return true; }
    if (a === 1) { if (!c.whispers || !st.hold[b * MAX + i] || !up(b)) return false; st.left--; st.lastDo = kind; const r = d20(b), m = saveMod(b, "will"), low = r + m < c.whispers; st.cursed.add(b * MAX + i); say(`  ${nameOf(i)} whispers to ${nameOf(b)} (Ghoul Whispers): will ${r} + ${m} = ${r + m} against DC ${c.whispers}: ${low ? "the forbidden cravings have hold of the hero (nothing yet to feel in this fight)" : "it finds no hold"}.`); return true; }
    if (a === 7) { if (!c.bellows) return false; st.left--; st.lastDo = kind; st.bellows++; say(`  ${nameOf(i)} bellows at its own to get moving (Bellowing Command).`); for (const j of toldOff(i)) { st.spur[j] = 1; record.told(j); } return true; }
    if (a === 2) { if (!c.barks) return false; st.left--; st.lastDo = kind; st.barks++; say(`  ${nameOf(i)} barks orders (Bark Orders).`); for (const j of barkedAt(i)) { const q = betterStep(j, b); if (!q) continue; record.reacted(j); st.react[j] = 0; st.barked++; say(`    ${nameOf(j)} Steps from ${spot(j)} to [${q[0]}, ${q[1]}] (reaction).`); freeAll(j, false); clearSquares(j); st.x[j] = q[0]; st.y[j] = q[1]; setSquares(j); record.scuttled?.(j); log?.note(E.PASS, j, q[1] * W + q[0], 0); } return true; }
    if (a === 3) { if (!c.aids || !up(b) || st.side[b] === st.side[i] || gap(i, b) > 5) return false; const q = offFrom(i, b); if (!q) return false; st.left--; st.lastDo = kind; st.opens++; st.opened.set(b, i); say(`  ${nameOf(i)} sets up ${nameOf(b)} for a friend and Steps away to [${q[0]}, ${q[1]}] (Pragmatic Aid).`); freeAll(i, false); clearSquares(i); st.x[i] = q[0]; st.y[i] = q[1]; setSquares(i); record.scuttled?.(i); log?.note(E.PASS, i, q[1] * W + q[0], 0); return true; }
    if (a === 8) { if (!c.itches || bars(i, false, true)) return false; st.left--; st.lastDo = kind; if (foils(i, true, false, false)) return true; st.itched = (st.itched ?? 0) + 1; say(`  ${nameOf(i)} scratches itself till the dander flies (Scratch).`); for (let t = 0; t < st.n; t++) if (itchy(i, t) && gap(i, t) <= 5) expose(i, t, c.itches); return true; }
    /* SEVERAL STRIKES in one activity (shapes.mjs: several): what it gives is kept as a charge's is, one Strike after the other. As many as are laid right behind it */
    /* HURTING WHOM IT HOLDS (shapes.mjs: feed); in the plan as 10 + its place among them, and whom */
    if (a >= 10) { const q = c.preys?.[a - 10], on = t => st.hold[t * MAX + i] && up(t) && st.side[t] !== st.side[i] && (!q.tight || st.held[t] === 2); if (!q || !on(b) || q.once && st.preyed >> (a - 10) & 1 || q.quick && st.fed[i] > st.round) return false; st.left -= cost; st.lastDo = kind; st.preyed |= 1 << a - 10; st.preys++; say(`  ${nameOf(i)} uses ${q.name} on ${nameOf(b)}.`);
      if (q.wrests && st.held[b] !== 2) { const face = d20(i), dc = 10 + saveMod(b, "fortitude"), m = athletics(i); say(`    Athletics ${face} + ${m} = ${face + m} against Fortitude DC ${dc}.`); if (degreeOf(face + m, dc, face) < 2) return true; }
      q.parts.forEach((p, z) => { rolled[z] = once(p); }); const bad = d => ({ ...BASIC[d], pers: d < 2 ? q.pers : [], conds: d < 2 ? q.ill : [] });
      for (let t = 0; t < st.n; t++) if (q.each ? on(t) : t === b) { const was = st.hp[t], had = has(t, C.DRAINED); if (q.parts.length) q.save ? suffer(i, t, q.parts, [0, 1, 2, 3].map(bad), q.save, q.dc, 0, [], once) : land(i, t, q.parts, BASIC[1], 1, 0, once, false, 0); const took = was - st.hp[t];
        if (q.drain && !st.dead[t]) { const v = had ? q.more ? Math.min(4, had + 1) : Math.max(had, q.drain) : q.drain; if (v > had && give(t, C.DRAINED, v, { src: i })) say(`    ${nameOf(t)} is drained ${v}.`); } const back = q.leech ? took : q.fresh && had ? 0 : q.heal; if (back > 0 && st.hp[i] < st.mx[i]) { const h = st.hp[i]; mend(i, back); say(`    ${nameOf(i)}: ${h} -> ${st.hp[i]} HP.`); } }
      if (q.quick) { st.fed[i] = st.round + 10; record.feeds(i); say(`  ${nameOf(i)} is quickened.`); } return true; }
    if (a === 9) { const q = c.combos?.[b]; if (!q || bars(i, true, false) || q.once && st.comboed >> b & 1) return false; let n = 0; while (n < q.hits.length && k + 1 + n < st.pn && st.pk[k + 1 + n] === DO.STRIKE) n++; if (!n) return false; const t = st.pb[k + 1]; if (q.need === "held" && !st.hold[t * MAX + i] || q.need === "off" && !(attackNumbers(i, c.strikes[st.pa[k + 1]], t, st.x[i], st.y[i], 0), atk.off)) return false; st.left -= cost; st.lastDo = kind; record.charged(i, n); st.free = 0; st.comboN = st.attacks; st.comboOn = 0; st.comboed |= 1 << b; st.combos++; st.late = q.late ? { n } : null;
      let f = null; for (let z = n - 1; z >= 0; z--) f = { combo: true, only: q.hits[z].only, apart: q.apart, beside: q.beside, ...(q.same ? { on: t } : {}), gift: { hit: q.adj, late: q.late }, then: f }; st.freeHit = f; say(`  ${nameOf(i)} uses ${q.name}.`); return true; }
    if (a === 4) { if (!c.parries) return false; st.left--; st.lastDo = kind; st.parry[i] = 1; say(`  ${nameOf(i)} parries with its spear (+1 AC, Spear Parry).`); return true; }
    if (a === 5) { if (!rendable(i) || st.pairAt !== b) return false; st.left--; st.lastDo = kind; st.pairN = 0; st.rent++; const s = c.strikes[c.rends[0]], m = rollStrike(dice, s, false, 0, 0, 0, 0, amt, mask, has(i, C.ENFEEBLED)), d = block(b, soak(b, through(s, m, st.card[b].iwr))); say(`  ${nameOf(i)} tears at ${nameOf(b)} with both claws (Rend): ${d} damage: ${nameOf(b)} ${st.hp[b]} -> ${Math.max(0, st.hp[b] - d)} HP.`); hurt(b, d, false, i); return true; }
    if (a === 6) { const q = creeps(i, b); if (!q) return false; st.bushed = (st.bushed ?? 0) + 1; say(`  ${nameOf(i)} comes out of hiding at ${nameOf(b)}${q[0] !== st.x[i] || q[1] !== st.y[i] ? `, to [${q[0]}, ${q[1]}]` : ""} (Bushwhack).`); if (q[0] !== st.x[i] || q[1] !== st.y[i]) { freeAll(i, false); clearSquares(i); st.x[i] = q[0]; st.y[i] = q[1]; setSquares(i); record.scuttled?.(i); log?.note(E.PASS, i, q[1] * W + q[0], 0); } if (!tryIt(i, k, DO.GRAPPLE, -1, b, cost)) { st.left -= cost; return true; } st.lastDo = kind;
      if (st.hold[b * MAX + i] && up(b)) { const s = c.strikes[c.bushwhack], m = rollStrike(dice, s, false, 0, 0, 0, 0, amt, mask, has(i, C.ENFEEBLED)), d = block(b, soak(b, through(s, m, st.card[b].iwr))); say(`    and squeezes: ${d} damage: ${nameOf(b)} ${st.hp[b]} -> ${Math.max(0, st.hp[b] - d)} HP.`); hurt(b, d, false, i); } return true; }
    return false; }
  if (kind === DO.GUARD) { if (!c.guards || a === i || st.side[a] !== st.side[i] || !up(a) || gap(i, a) > 5 || bars(i, false, false)) return false; for (let t = 0; t < st.n; t++) if (st.ward[t] === i) st.ward[t] = -1; st.ward[a] = i; st.left--; st.lastDo = kind; st.wards++; say(`  ${nameOf(i)} stands guard over ${nameOf(a)} (+2 AC while beside it).`); return true; }
  if (kind === DO.FLY) return soar(i, k, a, b, cost);
  /* "Swoop", "Eagle Dive" and their like: a Fly with a blow in it. What it gives is kept as a charge's is: movement in `sky`, the blow in `freeHit` */
  if (kind === DO.DIVE) { const q = c.dives[a]; if (!q || !wing(i) || st.prone[i] || stuck(i) || bars(i, true, false)) return false; st.left -= cost; record.charged(i, q.hits); st.sky = wing(i) * q.times; st.freeHit = { only: q.only, dive: q, ...(q.hits > 1 ? { then: { only: q.only, apart: true, dive: q } } : {}) }; st.lastDo = kind; mem?.deed(i, `used ${q.name}`); say(`  ${nameOf(i)} uses ${q.name}.`); return true; }
  if (kind === DO.STAND) { if (!canStand(i) || stuck(i)) return false; st.prone[i] = 0; st.woke[i] = 0; st.left--; st.lastDo = kind; count(i, N.stand); mem?.deed(i, "stood up"); say(`  ${nameOf(i)} Stands up.`); provoke(i, ON.MOVE); return true; }   /* "Move Actions That Trigger Reactions": one that leaves no square is answered once it is done */
  if (kind === DO.RELOAD) { const q = i * STRIKES + a; if (!(st.load[q] > 0) || bars(i, false, true)) return false; st.left -= cost; if (!cost) { st.runLoads++; say(`  ${nameOf(i)} loads as it runs (Running Reload):`); } st.lastDo = kind; if (foils(i, true, false, false)) return true; st.load[q]--; count(i, N.reload); say(`  ${nameOf(i)} reloads ${c.strikes[a].name}.`); return true; }
  /* "Strides and makes a Strike" as one activity: what it gives is kept until it is used or something else is done */
  if (kind === DO.CHARGE) { const q = c.charges[a]; if (!q || q.flourish && st.flour || !chargeReady(i, a) || st.prone[i] || stuck(i) || bars(i, true, false)) return false; st.left -= cost; record.charged(i, q.then ? 2 : 1); st.free = q.moves; st.freeHit = q; st.fromX = st.x[i]; st.fromY = st.y[i]; if (q.flourish) { record.flourish(i); st.flour = 1; count(i, N.charge); } if (q.wait) { record.resting(i, q.name, st.round, null); rests(i, AREAS - 1 - a, q); } st.lastDo = kind; say(`  ${nameOf(i)} uses ${q.name}.`); return true; }
  if (kind === DO.TRAMPLE) { parted(i); return trample(i, a, b, cost); }
  /* THE THREE THE SETTINGS BRING; no mind chooses them yet. "Leave" is the module's `flee` (docs/features/fleeing.md): who stands on a way out at the end of a move of its own may go on out of the fight, nothing more to pay; who has stood there takes an action for it. It leaves its square, so it is answered like any move */
  if (kind === DO.LEAVE) { if (!onExit(i) && !skyExit(i) || stuck(i)) return false; st.left -= cost; st.lastDo = kind; provoke(i, ON.MOVE); if (up(i)) leave(i); return true; }
  /* "Yield" (docs/features/speech.md): a monster's, once a fight, with an action left; it ends its turn */
  if (kind === DO.YIELD) { if (!st.side[i] || st.gaveOnce[i] || has(i, C.FLEEING)) return false; st.left = 0; st.lastDo = kind; if (st.holds[i]) for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i]) { record.freed(i, v); letGo(i, v); } st.gave[i] = st.gaveOnce[i] = 1; st.quit[st.side[i]]++; record.yielded(i); log?.note(E.YIELD, i, 0, 0); say(`  ${nameOf(i)} yields and stands down.`); return true; }
  /* an unconscious one is picked up: an Interact; "Bulk of Creatures" against what it can carry without being encumbered */
  if (kind === DO.LIFT) { if (!canLift(i, b) || bars(i, false, true)) return false; st.left--; st.lastDo = kind; if (foils(i, true, false, false)) return true; for (let g = 0; g < st.n; g++) if (g !== i) letGo(g, b); st.bears[i] = b; st.borne[b] = i; log?.note(E.LIFT, i, b, 0); say(`  ${nameOf(i)} picks up ${nameOf(b)}.`); haul(i); return true; }
  /* "Twin Feint": a Strike with each of two weapons at one target, off-guard against the second */
  if (kind === DO.FEINT) { const [p, q] = c.feint ?? [], s = c.strikes[p]; if (!s || st.dead[b] || st.side[b] === st.side[i] || bars(i, true, false) || !inHand(i, s) || !inHand(i, c.strikes[q]) || !canHit(i, s, b, st.x[i], st.y[i]) || !canHit(i, c.strikes[q], b, st.x[i], st.y[i])) return false;
    st.left -= cost; st.lastDo = kind; record.charged(i, 2, b); st.free = 0; st.freeHit = { only: [p], on: b, then: { only: [q], on: b, off: true } }; count(i, N.feint); say(`  ${nameOf(i)} uses Twin Feint.`); return true; }
  if (MOVES[kind]) return tryIt(i, k, kind, a, b, cost);
  if (kind === DO.HOLD) { if (!st.hold[b * MAX + i] || !(c.strikes[a]?.grab) || bars(i, false, false)) return false; record.kept(i, b); st.holdLeft[b * MAX + i] = 2; st.left--; st.lastDo = kind; count(i, N.hold); say(`  ${nameOf(i)} keeps hold of ${nameOf(b)}.`); return true; }   /* "Grab": it extends the hold, with no roll */
  if (kind === DO.CONSTRICT) { const q = c.constrict; if (!q || !st.holds[i] || bars(i, false, false)) return false; st.left -= cost; st.lastDo = kind; count(i, N.constrict); say(`  ${nameOf(i)} constricts.`);
    q.parts.forEach((p, z) => { rolled[z] = once(p); }); for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && suffer(i, v, q.parts, BASIC, "fortitude", q.dc - pen(i), 0, [], once) >= 2) mem?.saved(i, v, q.name); return true; }
  if (kind === DO.ESCAPE) {   /* "Escape": an attack: the best of an unarmed attack, Athletics and Acrobatics against the holder's Athletics DC (or the effect's) */
    if (st.noEsc[i] || (a >= 0 ? !st.hold[i * MAX + a] : !escapable(i))) return false; st.pen = attackPenalty(st.attacks, false); st.attacks++; st.left--; st.lastDo = kind; count(i, N.escTry);
    const mod = escapeMod(i) + st.pen, dc = a >= 0 ? holdDc(a) : escapable(i), face = d20(i), deg = degreeOf(face + mod, dc, face); say(`  ${nameOf(i)} tries to Escape${a >= 0 ? ` from ${nameOf(a)}` : ""}: rolls ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against DC ${dc}: ${["critical failure", "failure", "free", "free"][deg]}.`);
    if (deg >= 2) { count(i, N.escDone); if (a >= 0) record.freed(a, i); else record.escaped(i); if (a >= 0) letGo(a, i); else for (let e = st.efN - 1; e >= 0; e--) if (e < st.efN && st.efWho[e] === i && (st.efKind[e] === C.IMMOBILIZED || st.efKind[e] === C.SPEED) && st.efDc[e] > 0) drop(e); } else if (deg === 0) st.noEsc[i] = 1; return true; }
  if (kind === DO.DEMORALIZE) {   /* "Demoralize": Intimidation against the Will DC, 30 feet; -4 without a shared language; whatever comes of it, not again on that one for 10 minutes */
    if (!canDemoralize(i, a) || bars(i, false, false)) return false; st.demo[a * MAX + i] = 1; st.left--; st.lastDo = kind; count(i, N.demo); const T = st.card[a], mute = !c.langs.some(l => T.langs.includes(l)), mod = c.intimidation - pen(i, C.STUPEFIED) - (mute ? 4 : 0), dc = 10 + saveMod(a, "will"), face = d20(i), deg = degreeOf(face + mod, dc, face);
    say(`  ${nameOf(i)} tries to Demoralize ${nameOf(a)}: rolls ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against Will DC ${dc}${mute ? " (no shared language)" : ""}: ${deg >= 2 ? `frightened ${deg - 1}` : "nothing"}.`); if (unshaken(a)) { st.learnt[a] = 1; say(`    ${nameOf(a)} is immune to it.`); } else if (deg >= 2 && give(a, C.FRIGHTENED, deg - 1)) count(i, N.demoDone); return true; }
  if (kind === DO.PREY) { if (!c.prey || st.side[a] === st.side[i] || !up(a) || st.prey[i] === a || !loe(st.x[i], st.y[i], st.sz[i], st.x[a], st.y[a], st.sz[a]) || bars(i, false, false)) return false; st.prey[i] = a; st.left--; st.lastDo = kind; say(`  ${nameOf(i)} names ${nameOf(a)} its prey.`); return true; }
  if (kind === DO.REGRIP) { if (!st.grip[i] || bars(i, false, true)) return false; st.left--; st.lastDo = kind; if (foils(i, true, false, false)) return true; record.grip(i, 0); say(`  ${nameOf(i)} ${st.grip[i] === 2 ? "picks up its weapon" : "takes a new grip on its weapon"}.`); st.grip[i] = 0; return true; }
  if (kind === DO.SURE) { if (!c.sure || left(i, c.sure.pool) <= 0 || st.sure[i] || bars(i, false, false)) return false; spend(i, c.sure.pool); st.left--; st.lastDo = kind; mem?.cast(i, -1, SURE); if (foils(i, false, false, true)) return true; st.sure[i] = 1; say(`  ${nameOf(i)} casts Sure Strike.`); return true; }   /* "Sure Strike": the next attack this turn is rolled twice */
  /* N11c, a TRIAL: "Take Cover" (Player Core p. 418; https://2e.aonprd.com/Actions.aspx?ID=2307, read 2026-12-29): one action. Requirements: it benefits from standard cover, is near a feature that allows taking cover, or is prone. "If you would have standard cover, you instead gain greater cover": +4 circumstance to AC and to Reflex saves against area effects (and to Stealth, which no fight here rolls). "Otherwise, you gain the benefits of standard cover" (+2). It lasts until it moves from its space, uses an attack action, becomes unconscious or ends it.
     BUILT: the greater cover half, against whoever it has standard cover from; the planner takes it only with standard cover from a foe on its feet (brains.mjs, shelter). Ends here on ANY action but Take Cover, Raise a Shield, a reload, retching and Demoralize, which is stricter than "an attack action" (a save power ends it too). NOT BUILT: the +2 beside a feature without cover, and prone (greater cover against ranged attacks, by the prone condition): no planner asks for them. */
  if (kind === DO.COVER) { if (!st.thirds || st.took[i]) return false; /* what it sheltered behind when it planned may be gone by now (a big creature that fell): the action is spent all the same, and helps only where there is cover */ st.took[i] = 1; st.left--; st.lastDo = kind; say(`  ${nameOf(i)} Takes Cover.`); return true; }
  if (kind === DO.RAISE && c.ward && !(c.shield && !broken(i))) { if (!canRaise(i) || bars(i, false, false)) return false; st.left--; st.lastDo = kind; count(i, N.raise); mem?.cast(i, -1, WARD); if (foils(i, false, false, true)) return true; record.raised(i, 2); st.raised[i] = 2; say(`  ${nameOf(i)} casts Shield.`); return true; }
  if (kind === DO.RAISE && !c.shield) { if (!canRaise(i) || bars(i, false, true)) return false; st.left--; st.lastDo = kind; count(i, N.raise); if (foils(i, true, false, false)) return true; record.raised(i); st.raised[i] = 1; say(`  ${nameOf(i)} parries with its weapon.`); return true; }   /* "Parry", an Interact action */
  if (kind === DO.RAISE) { if (!canRaise(i) || bars(i, false, false)) return false; record.raised(i); st.raised[i] = 1; st.left--; st.lastDo = kind; count(i, N.raise); say(`  ${nameOf(i)} raises its shield.`); return true; }
  if (kind === DO.RETCH) { if (!has(i, C.SICKENED) || bars(i, false, false)) return false; let dc = 0; for (let e = 0; e < st.efN; e++) if (st.efWho[e] === i && st.efKind[e] === C.SICKENED) dc = Math.max(dc, st.efDc[e]); const mod = saveMod(i, "fortitude"), face = d20(i), deg = degreeOf(face + mod, dc, face); st.left--; st.lastDo = kind; count(i, N.retch);
    say(`  ${nameOf(i)} retches: Fortitude ${face} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${face + mod} against DC ${dc}.`); if (deg >= 2) { record.retched(i, deg - 1); lower(i, C.SICKENED, deg - 1); if (!has(i, C.SICKENED) && st.reeks[i]) { st.reeks[i] = 0; const key = `${i}||stench`; st.immune.set(key, st.round + 10); record.spared(key, st.round + 10); } } return true; }   /* "Stench": free of it, it is immune to all stenches for a minute */
  if (kind === DO.AREA) {
    const q = c.areas[a], cx = b % AIM, cy = Math.floor(b / AIM); if (!q || !areaReady(i, a) || bars(i, q.traits.includes("attack"), q.traits.includes("manipulate")) || q.type === "burst" && !cornerOk(i, a, b, st.x[i], st.y[i])) return false; caught(i, a, b, st.x[i], st.y[i]); if (!caughtIds.length) return false; if (log && q.type === "one") log.note(E.AIM, i, b, 1);
    st.left -= cost; st.lastDo = kind; count(i, N.area); if (q.traits.includes("attack")) st.pen = attackPenalty(st.attacks++, false); if (q.wait) { st.areaAt[i * AREAS + a] = 1e6; record.resting(i, q.name, st.round, null); } spend(i, q.pool); ours?.[q.spell ? "cast" : "does"](i); if (q.spell) mem?.cast(i, q.type === "one" || q.type === "mend" || q.type === "boon" ? caughtIds[0] : -1, q); else mem?.deed(i, `used ${q.name}`, q.type === "one" ? b : -1); say(q.type === "one" || q.type === "mend" || q.type === "boon" ? `  ${nameOf(i)} uses ${q.name} on ${caughtIds.map(nameOf).join(" and ")}.` : `  ${nameOf(i)} uses ${q.name} (${q.size}-foot ${q.type}${q.type === "emanation" ? "" : ` ${q.type === "burst" ? "at the corner" : "toward"} [${cx}, ${cy}]`}).`); const lost = foils(i, q.traits.includes("manipulate"), false, !!q.spell); if (!lost && (q.type === "mend" || q.type === "boon")) return helped(i, a, q);
    if (!lost) { const who = [...caughtIds]; if (q.type !== "one") caught(i, a, b, st.x[i], st.y[i]); const o = q.type === "burst" ? [cx, cy] : [st.x[i] + st.sz[i] / 2, st.y[i] + st.sz[i] / 2]; q.parts.forEach((p, z) => { rolled[z] = p.pers ? 0 : once(p); }); const dc = q.dc - pen(i);
      const cry = onlyFear(q) && st.side[i] === 1; for (const t of who) { if (st.dead[t]) continue; if (cry) st.heard.set(t, st.round); if (q.type === "one" && (blurred(i) || dimmed(i, t))) continue; if (st.side[i] === 0 && shielded(t, q.traits)) { st.learnt[t] = 1; say(`    ${nameOf(t)} is immune to it.`); continue; } if (st.side[t] !== st.side[i] && up(t)) count(i, N.caught); const deg = !q.save ? land(i, t, q.parts, q.res[1], 1, 0, once, q.traits.includes("nonlethal"), q.dc) : suffer(i, t, q.parts, q.res, q.save, dc, q.save === "reflex" ? areaCover(o[0], o[1], t) : 0, q.traits, once, q.traits.includes("nonlethal"), q.cap, !!q.spell), r = q.res[deg];
        if (q.save && deg >= 2) mem?.saved(i, t, q.name); record.asked(immuneKey(t, i, a), st.round, deg, q); if (q.immune && q.immuneTo.includes(deg)) st.immune.set(immuneKey(t, i, a), st.round + q.immune); if (q.ill && !st.dead[t] && deg < (q.exposesOn === "fail" ? 2 : 3)) expose(i, t, q.ill); topple(i, t, r, o[0], o[1], q.dc - 10); } }
    if (q.wait && up(i)) rests(i, a, q); return true; }
  if (kind === DO.HEAL) {   /* the stand-in healer's "Heal", two actions, 30 feet */
    const h = c.heal; if (!h || bars(i, false, true) || st.heals[i] <= 0 || st.dead[b] || gap(i, b) > h.range || !loe(st.x[i], st.y[i], st.sz[i], st.x[b], st.y[b], st.sz[b])) return false;
    st.heals[i]--; st.left -= 2; st.lastDo = kind; if (foils(i, true, false, true)) return true;
    let n = h.flat; for (let q = 0; q < h.n; q++) n += dice.die(h.d); count(i, N.heal); const was = st.hp[b]; mem?.cast(i, b, HEAL); mem?.healed(b, i); mend(b, n); say(`  ${nameOf(i)} heals ${b === i ? "itself" : nameOf(b)} for ${n}: ${was} -> ${st.hp[b]} HP${was === 0 ? ", awake and still prone" : ""}.`); return true;
  }
  return false;
}
/* ---- in the air (--flying) ---- */
/** Does it stand at the edge of the map, in the air, under an open sky? Then the way out is the sky. */
export const skyExit = i => openSky() && st.z[i] > 0 && (st.x[i] === 0 || st.y[i] === 0 || st.x[i] + st.sz[i] === W || st.y[i] + st.sz[i] === H);
/* it is no longer in the air (dead, gone, down): its squares are not taken yet */
function grounded(i) { if (st.z[i]) st.aloft--; st.z[i] = 0; }
/** To the height z, its squares on the ground taken or given up. Exported for the tests. */
export const lift = (i, z) => { if (!st.z[i] && z) { clearSquares(i); st.aloft++; } else if (st.z[i] && !z) st.aloft--; st.z[i] = z; };
/** What a Fly along the way at path[s0], m places long, costs in squares of its Speed, or -1: it can't be flown. Nothing solid and no trunk may be in it at any height (trees and rock are taken to be higher than anybody flies here); a foe may be flown over or under where there is room between (no check of Tumble Through is played). fits: it must be able to stay where it ends */
export function flown(i, s0, m) {
  const n = st.sz[i], rock = !soars(i); let x = st.x[i], y = st.y[i], z = st.z[i], par = st.diag, flat = 0, moved = 0, slant = 0; const z0 = z; if (rock && (m < 2 || !clings(i, x, y)) || m < 1 || st.path[s0] !== y * W + x || st.pathZ[s0] !== z) return -1;
  for (let q = 1; q < m; q++) { const p = st.path[s0 + q], nx = p % W, ny = Math.floor(p / W), nz = st.pathZ[s0 + q], go = Math.max(Math.abs(nx - x), Math.abs(ny - y)); if (go > 1 || nz < 0 || nz > highest(i) || nx + n > W || ny + n > H || !rock && Math.sign(nz - z) * Math.sign(st.pathZ[s0 + m - 1] - z0) < 0) return -1;
    if (rock) { if (Math.abs(nz - z) + go !== 1 || !clings(i, nx, ny)) return -1; if (!go) flat++; }   /* up, down or along, one at a time, with a hold all the way */
    if (go) { const diag = nx !== x && ny !== y; if (st.bar !== null && barred(x, y, nx, ny, n)) return -1; for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { if (st.cells[(ny + v) * W + nx + u] >= TRUNK) return -1; if (diag && st.solid && (st.cells[(y + v) * W + nx + u] === SOLID || st.cells[(ny + v) * W + x + u] === SOLID)) return -1; } flat += diag ? 1 + par : 1; if (diag) { par = 1 - par; slant++; } moved++; }
    for (let j = 0; j < st.n; j++) if (j !== i && !st.dead[j] && !st.out[j] && st.side[j] !== st.side[i] && !st.gave[j] && !st.sl[i] && inRoom(i, nx, ny, nz, j)) return -1; x = nx; y = ny; z = nz; }
  if (rock) { flown.par = par; flown.moved = moved; return flat; } const more = climbCost(moved, z - z0, slant, st.diag); flown.par = climbCost.par; flown.moved = moved; return flat + more;
}
const inRoom = (i, x, y, z, j) => { const n = st.sz[i], m = st.sz[j]; return st.x[j] < x + n && x < st.x[j] + m && st.y[j] < y + n && y < st.y[j] + m && st.z[j] < z + n && z < st.z[j] + m; };
/** May i be at (x, y), z squares up, when its move is over: room in the air, or on the ground a square it can stand in? */
export function rests3(i, x, y, z) { const was = st.z[i]; st.z[i] = z; const ok = standable(i, x, y); st.z[i] = was; return ok; }
/* "Fly": the way is in `path` and `pathZ`; a way of one place is a hover (0 feet), which keeps it in the air */
function soar(i, k, a, b, cost) {
  const s0 = st.ps[k], m = st.pl[k], far = st.sky > 0 ? st.sky : wing(i); if (!wing(i) || st.prone[i] || stuck(i) || st.borne[i] >= 0) return false; const spent = flown(i, s0, m); if (spent < 0 || spent > far) return false;
  const dive = st.sky > 0 ? st.freeHit?.dive : null; if (dive && (5 * flown.moved < dive.forward || 5 * (st.z[i] - st.pathZ[s0 + m - 1]) < dive.drops || dive.straight && !straight(s0, m))) return false;   /* what the entry asks of the way there */
  const x = a, y = b, e = st.path[s0 + m - 1], z = st.pathZ[s0 + m - 1], z0 = st.z[i], moves = m > 1; if (e !== y * W + x || !rests3(i, x, y, z) || has(i, C.FLEEING) && moves && runsTo(i, x, y)) return false; const par = flown.par;
  if (rec && !soars(i)) say(`  ${nameOf(i)} Climbs ${spent * 5} ft from ${spot(i)}${z0 ? `, ${5 * z0} ft up,` : ""} to [${x}, ${y}]${z ? `, ${5 * z} ft up the wall` : ", at the foot of the wall"}.`); else if (rec) say(`  ${nameOf(i)} ${!moves ? `hovers, ${5 * z0} ft up` : `Flies ${spent * 5} ft from ${spot(i)}${z0 ? `, ${5 * z0} ft up,` : ""} to [${x}, ${y}]${z ? `, ${5 * z} ft up` : z0 ? " and lands" : ""}`}.`);
  st.diag = par; st.left -= cost; if (st.sky > 0) st.sky -= spent; st.lastDo = DO.FLY; st.flew[i] = 1; record.flies(st, i, s0, m, far); log?.note(E.FLY, i, y * W + x, 5 * z); if (moves) freeAll(i, false); else provoke(i, ON.MOVE);   /* "Move actions that trigger reactions": a Fly that leaves no square (hovering) is answered once it is done */
  let lx = st.x[i], ly = st.y[i], lz = z0; const to = (u, v, w) => { clearSquares(i); if (st.z[i] !== w) lift(i, w); st.x[i] = u; st.y[i] = v; };
  for (let q = 1; q < m; q++) { provoke(i, ON.MOVE); if (st.dead[i]) return true; if (st.prone[i] || stuck(i)) break;
    const p = st.path[s0 + q], u = p % W, v = Math.floor(p / W); to(u, v, st.pathZ[s0 + q]); log?.note(E.PASS, i, p, 0); st.woke[i] = 0; if (standable(i, u, v)) { lx = u; ly = v; lz = st.z[i]; setSquares(i); if (st.auras) auraMove(i); } }
  if (st.x[i] !== lx || st.y[i] !== ly || st.z[i] !== lz) { to(lx, ly, lz); setSquares(i); } return true;
}
/* does the way keep to a straight line, as near as squares can? */
const straight = (s0, m) => { const p = st.path[s0], e = st.path[s0 + m - 1], x0 = p % W, y0 = (p - x0) / W, dx = e % W - x0, dy = Math.floor(e / W) - y0, l = Math.max(Math.abs(dx), Math.abs(dy)); for (let q = 1; q < m; q++) { const c = st.path[s0 + q], x = c % W - x0, y = Math.floor(c / W) - y0; if (Math.abs(x * dy - y * dx) > l) return false; } return true; };
/* "Powerful Dive": "If the claw hits, as a free action, the wyvern can either automatically Grab the target or knock it Prone" */
function seizes(i, a, b) { if (!up(b) || !canTrip(st.card[i].rank, st.card[b].rank)) return; if (canHold(i, b)) { say(`    ${nameOf(i)} has hold of ${nameOf(b)}.`); grab(i, a, b, 1); st.anew = true; } else if (!st.prone[b] && !st.card[b].immune?.has("prone")) { st.prone[b] = 1; say(`    ${nameOf(b)} falls prone.`); } }
/** What holds nobody up any more comes down. ends: i's turn is over, and it falls when it has not used a Fly this round. Prone or unconscious in the air: at once ("Prone": one knocked prone while flying falls; unconscious knocks prone: an inference). Grabbed, restrained, immobilized or paralysed: it can't Fly, so it falls when its own turn ends (an inference from "Fly"; N9c, until then the held were held up and the fixed fell at once). */
export function gravity(i, ends = false) {
  if (!st.aloft) return; for (let j = 0; j < st.n; j++) { if (!st.z[j] || st.dead[j]) continue; if (st.prone[j] || st.out[j] || st.nap[j] || !wing(j) || (soars(j) ? ends && j === i && !st.flew[i] : !clings(j, st.x[j], st.y[j]))) falls(j); }
}
/** It falls. Exported for the tests. */
export function falls(j) {
  const feet = 5 * st.z[j]; let gently = false; say(`  ${nameOf(j)} falls ${feet} ft.`);
  if (fallDamage(feet) && st.react[j] && !st.gave[j] && soars(j) && up(j) && !st.nap[j] && !has(j, C.PARALYZED) && !has(j, C.STUNNED)) { record.reacted(j); st.react[j] = 0; const mod = st.card[j].acrobatics - pen(j, C.CLUMSY), f = d20(j), deg = degreeOf(f + mod, FLIGHT_RULES.arrestDc, f); gently = deg >= 2; say(`    It tries to Arrest the Fall: Acrobatics ${f} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${f + mod} against DC ${FLIGHT_RULES.arrestDc}: ${gently ? "it comes down gently" : "no"}.`); }
  /* straight down; where somebody is in the way, beside them (the GM's to say) */
  /* who is right under it, and how far each holder was */
  const under = [], was = []; for (let g = 0; g < st.n; g++) { if (g === j || st.dead[g] || st.away[g]) continue; if (st.hold[j * MAX + g]) was[g] = gap(g, j); if (st.z[g] < st.z[j] && st.x[g] < st.x[j] + st.sz[j] && st.x[g] + st.sz[g] > st.x[j] && st.y[g] < st.y[j] + st.sz[j] && st.y[g] + st.sz[g] > st.y[j]) under.push(g); }
  st.aloft--; st.z[j] = 0; if (!standable(j, st.x[j], st.y[j])) { let b = -1, w = 1e9; for (let q = 0; q < CELLS; q++) { const u = q % W, v = (q - u) / W, d = (u - st.x[j]) ** 2 + (v - st.y[j]) ** 2; if (d < w && standable(j, u, v)) { w = d; b = q; } } if (b >= 0) { st.x[j] = b % W; st.y[j] = (b - st.x[j]) / W; } }
  setSquares(j); freeAll(j, false); for (let g = 0; g < st.n; g++) if (was[g] !== undefined && gap(g, j) > was[g]) letGo(g, j);   /* a holder keeps its hold when the fall takes it no further off */
  st.woke[j] = 0; const d = gently ? 0 : fallDamage(feet); let lost = 0; if (d) { amt[0] = d; mask[0] = BLUDGEON; lost = soak(j, throughIwr(amt, mask, 1, iwrOf(j))); }
  record.fell(j, feet, gently, d); log?.note(E.DROP, j, feet, lost); log?.note(E.MOVE, j, st.y[j] * W + st.x[j], 0); if (lost) { if (!st.card[j].immune?.has("prone")) st.prone[j] = 1; say(`    ${lost} damage: ${nameOf(j)} ${st.hp[j]} -> ${Math.max(0, st.hp[j] - lost)} HP${st.prone[j] ? ", prone" : ""}.`); hurt(j, lost, false, st.order[st.cur]); }
  /* "Falling on a creature": a DC 15 Reflex save: critical success nothing, success a quarter of the falling damage the faller took, failure half, critical failure all of it */
  if (lost) for (const g of under) { if (st.dead[g]) continue; const mod = saveMod(g, "reflex"), f = d20(g), deg = degreeOf(f + mod, FLIGHT_RULES.landDc, f), share = Math.floor(lost * FLIGHT_RULES.landShare[deg]); say(`    It lands on ${nameOf(g)}: Reflex ${f} ${mod < 0 ? "-" : "+"} ${Math.abs(mod)} = ${f + mod} against DC ${FLIGHT_RULES.landDc}: ${["critical failure", "failure", "success", "critical success"][deg]}.`); record.landed(lost, share); if (!share) continue; amt[0] = share; mask[0] = BLUDGEON; const got = soak(g, throughIwr(amt, mask, 1, st.card[g].iwr)); if (got) { say(`    ${got} damage: ${nameOf(g)} ${st.hp[g]} -> ${Math.max(0, st.hp[g] - got)} HP.`); hurt(g, got, false, j); } }
  if (!st.dead[j] && st.auras) auraMove(j);
}
/* three spells that have no row of their own to be told by */
const HEAL = { spell: true, name: "Heal", traits: ["healing", "vitality"] }, SURE = { spell: true, name: "Sure Strike", traits: [] }, WARD = { spell: true, name: "Shield", traits: ["force"] };
/* what it does for its friends: healing, or a bonus for a while */
function helped(i, a, q) {
  for (const t of [...caughtIds]) { if (q.type === "mend") { let n = 0; for (const p of q.parts) n += once(p); const was = st.hp[t]; count(i, N.heal); mem?.healed(t, i); mend(t, n); say(`    ${nameOf(t)} is healed ${n}: ${was} -> ${st.hp[t]} HP.`); if (q.bond && !q.size) bond(i, t, q); }
    for (const c of q.conds ?? []) if (give(t, c.k, c.v, { src: i, left: once(c.rounds), at: c.at, dc: q.next ? NEXT : 0 })) say(`    ${nameOf(t)} is ${C_NAME[c.k]} by ${c.v}.`); if (q.immune) { const key = immuneKey(t, i, a); record.asked(key, st.round, 2, { immune: q.immune, immuneTo: [2] }); st.immune.set(key, st.round + q.immune); } }
  if (q.wait && up(i)) rests(i, a, q); return true;
}
/* "Communal Healing": Heal cast on one creature gives another in the spell's range as many HP as its rank: the worst off */
function bond(i, t, q) { let b = -1; for (let j = 0; j < st.n; j++) if (j !== t && st.side[j] === st.side[i] && !st.dead[j] && st.hp[j] < st.mx[j] && (j === i || gap(i, j) <= (q.range || 5) && loe(st.x[i], st.y[i], st.sz[i], st.x[j], st.y[j], st.sz[j])) && (b < 0 || st.hp[j] / st.mx[j] < st.hp[b] / st.mx[b])) b = j; if (b < 0) return; const was = st.hp[b]; mem?.healed(b, i); mend(b, q.bond); say(`    ${nameOf(b)} shares in it: ${was} -> ${st.hp[b]} HP.`); }
function rests(i, slot, q) { const n = once(q.wait); st.areaAt[i * AREAS + slot] = st.round + n; record.resting(i, q.name, st.round, n); }
const BASIC = [2, 1, .5, 0].map(mult => ({ mult, conds: [], prone: false, push: 0, pers: [] }));   /* "Basic Saving Throws" */
/** "Swipe": two foes within reach and next to each other. */
export const swipes = (i, s, b, c) => c !== b && st.side[c] !== st.side[i] && up(c) && canHit(i, s, c, st.x[i], st.y[i]) && gap(b, c) <= 5;
export const chargeReady = (i, k) => st.areaAt[i * AREAS + AREAS - 1 - k] <= st.round;
/** "Trample": a straight run of b squares (way a of the eight; the rule lets it turn, this doesn't) of at most twice its Speed, through foes of the listed size or smaller; each it goes over takes the damage once, basic Reflex. Whom it would go over is in `trod`; false when it can't run there. */
export const trod = [];
export function runs(i, a, b) {
  const q = st.card[i].trample, [dx, dy] = WAYS[a], n = st.sz[i]; trod.length = 0; if (st.z[i]) return false; let x = st.x[i], y = st.y[i], par = st.diag, cost = 0; if (!q || b < 1) return false;
  for (let z = 0; z < b; z++) { x += dx; y += dy; if (x < 0 || y < 0 || x + n > W || y + n > H) return false; if (st.bar !== null && barred(x - dx, y - dy, x, y, n)) return false; let hard = 0; for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) { const c = st.cells[v * W + u]; if (c >= TRUNK) return false; if (c === HARD) hard = 1; }
    if (dx && dy && st.solid) for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) if (st.cells[(y - dy + v) * W + x + u] === SOLID || st.cells[(y + v) * W + x - dx + u] === SOLID) return false;
    cost += (dx && dy ? 1 + par : 1) + hard; if (dx && dy) par = 1 - par; if (cost > 2 * pace(i)) return false;
    for (let t = 0; t < st.n; t++) if (t !== i && !st.dead[t] && !st.z[t] && st.side[t] !== st.side[i] && st.x[t] < x + n && x < st.x[t] + st.sz[t] && st.y[t] < y + n && y < st.y[t] + st.sz[t]) { if (st.rk[t] > q.most) return false; if (!trod.includes(t)) trod.push(t); } }
  return trod.length > 0 && standable(i, x, y);
}
function trample(i, a, b, cost) {
  const q = st.card[i].trample; if (!q || stuck(i) || st.prone[i] || bars(i, true, false) || !runs(i, a, b)) return false; const who = [...trod], [dx, dy] = WAYS[a]; st.left -= cost; st.lastDo = DO.TRAMPLE; ours?.does(i); mem?.deed(i, `used ${q.name ?? "Trample"}`); count(i, N.area); say(`  ${nameOf(i)} tramples over ${who.map(nameOf).join(" and ")}.`); freeAll(i, false); const x0 = st.x[i], y0 = st.y[i];
  /* it leaves the squares one by one, and may be answered in each; brought down on the way it lies where it last could stand (a monster at 0 HP is dead) */
  for (let z = 0; z < b; z++) { provoke(i, ON.MOVE); if (!up(i)) return true; clearSquares(i); st.x[i] = x0 + dx * (z + 1); st.y[i] = y0 + dy * (z + 1); log?.note(E.PASS, i, st.y[i] * W + st.x[i], 0); } setSquares(i); st.woke[i] = 0; for (let t = 0; t < st.n; t++) if (t !== i && !st.dead[t]) setSquares(t); st.diag = 0; auraMove(i);
  q.parts.forEach((p, z) => { rolled[z] = once(p); }); for (const t of who) { if (st.dead[t]) continue; if (up(t)) count(i, N.caught); const deg = suffer(i, t, q.parts, BASIC, "reflex", q.dc - pen(i), 0, [], once); if (deg >= 2) mem?.saved(i, t, q.name); if (deg < 2 && q.prone && !st.dead[t]) topple(i, t, { push: 0, prone: true }, 0, 0, 0); } return true;
}
/* a fleeing one's move may not end nearer to what it flees from */
export const runsTo = (i, x, y) => { for (let e = 0; e < st.efN; e++) { const g = st.efSrc[e]; if (st.efWho[e] === i && st.efKind[e] === C.FLEEING && g >= 0 && !st.dead[g] && gapTo(i, x, y, g) < gap(i, g)) return true; } return false; };
export const fleesFrom = i => { for (let e = 0; e < st.efN; e++) if (st.efWho[e] === i && st.efKind[e] === C.FLEEING) return st.efSrc[e]; return -1; };
export const escapeMod = i => { const c = st.card[i]; return Math.max(c.athletics - pen(i, C.ENFEEBLED), c.acrobatics - pen(i, C.CLUMSY), (c.unarmed ?? -99) - pen(i, C.ENFEEBLED)); };
/** The DC to Escape what immobilizes i when nobody holds it, or 0. */
export const escapable = i => { for (let e = 0; e < st.efN; e++) if (st.efWho[e] === i && st.efKind[e] === C.IMMOBILIZED && st.efDc[e] > 0) return st.efDc[e]; return 0; };
const unshaken = t => ["mental", "fear", "emotion", "auditory", "frightened"].some(k => st.card[t].immune?.has(k));
export const canDemoralize = (i, t) => { const c = st.card[i], T = st.card[t]; return c.intimidation !== null && st.side[t] !== st.side[i] && up(t) && !st.demo[t * MAX + i] && !(unshaken(t) && (st.side[i] || plainToSee(t))) && gap(i, t) <= 30 && loe(st.x[i], st.y[i], st.sz[i], st.x[t], st.y[t], st.sz[t]); };
/** "Pack Attack": at least two of the attacker's allies have the target within reach. */
function packed(i, t) { let n = 0; for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && up(j) && st.card[j].reach && gap(j, t, st.card[j].reach) <= st.card[j].reach) n++; return n >= 2; }
const notes = (i, s) => { const o = []; if (atk.pen) o.push(`attack penalty ${atk.pen}`); if (atk.range) o.push(`range ${atk.range}`); if (atk.why) o.push(`target off-guard: ${atk.why}`); if (atk.lift) o.push("weapon trait +1"); if (atk.bad) o.push(`${st.wet !== null && st.grip[i] !== 1 && !(s?.volley && atk.bad === 2 && !(s.parts[0]?.mask & (BIT.slashing | BIT.bludgeoning))) ? "through water" : s?.volley && st.grip[i] !== 1 ? "volley" : "grip"} -${atk.bad}`); if (atk.cover) o.push(`${atk.cover === 2 ? "standard" : "lesser"} cover`); if (atk.shield) o.push(atk.shield === 1 ? "parrying" : "shield raised"); if (atk.ill) o.push(`condition -${atk.ill}`); return o.length ? ` (${o.join("; ")})` : ""; };

/** Can i strike anyone from where it stands (for the count of wasted actions)? */
function foeInReach(i) { for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) for (const s of st.card[i].strikes) if (!s.ranged && inHand(i, s) && canHit(i, s, j, st.x[i], st.y[i])) return true; return false; }

/* what comes after these hangs on how they went, so the mind is asked again */
const heldFell = i => { for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && st.out[v] && !outThen[v]) return true; return false; };
const THINK_AGAIN = new Set([DO.GRAPPLE, DO.TUMBLE, DO.SHOVE, DO.GRAB, DO.PUSH, DO.ESCAPE, DO.AREA]), IN_CHARGE = new Set([DO.FLY, DO.DIVE, DO.CHARGE, DO.STRIDE, DO.STEP, DO.STRIKE, DO.FEINT]);
/* IN A SCENARIO: who lies hidden is not known to the heroes. "Avoid Notice" (Player Core pg. 438): the Stealth check for initiative also decides whether the enemies notice, by their Perception DCs, whatever their own initiative. Until 2026-12-30 a hero who came first walked up to a hidden archer and struck.
   A hero who knows of no foe spends up to two actions on Seek (Perception against each Stealth DC within 30 feet; whom one finds, all know) and then waits. One who knows of some goes for those: the others are kept from the mind while it plans. Simpler than the rules: no square guessed at, no cone or burst chosen, found is seen. */
const unseen = (i, j) => st.hid[j] === 1 && !st.spied[j] && st.side[j] !== st.side[i] && up(j) && st.crept[j] >= 10 + (st.card[i].perception ?? st.wary[i]) /* a mind that plans sees no hero's numbers, only whether it has been noticed */;
const knowsOne = i => { for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && !st.gave[j] && !unseen(i, j)) return true; return false; };
function seeks(i, most = 2) { for (let n = 0; n < most && st.left > 0 && !knowsOne(i); n++) { st.left--; const f = d20(i), v = f + st.card[i].perception; let found = ""; for (let j = 0; j < st.n; j++) if (unseen(i, j) && gap(i, j) <= 30 && v >= 10 + (st.card[j].stealth ?? st.card[j].perception)) { st.spied[j] = 1; found += `${found ? ", " : ""}${nameOf(j)}`; } say(`  ${nameOf(i)} Seeks: rolls ${f} + ${st.card[i].perception} = ${v}: ${found ? `finds ${found}` : "finds nobody"}.`); } }
/* its way leads through a square where one it doesn't know of lies: it has found that one, and thinks again before it goes */
function bumps(i, k) { let hit = false; for (let j = 0; j < st.n; j++) if (unseen(i, j)) for (let q = st.ps[k]; q < st.ps[k] + st.pl[k] && !hit; q++) { const u = st.path[q] % W, v = (st.path[q] - u) / W; if (u >= st.x[j] && u < st.x[j] + st.sz[j] && v >= st.y[j] && v < st.y[j] + st.sz[j]) { st.spied[j] = 1; hit = true; say(`  ${nameOf(i)} all but walks into ${nameOf(j)}, who lay hidden.`); } } return hit; }
/* nobody found where they stand: from the second such turn on a hero searches the place, one Seek and then on toward where nobody has looked. The engine leads it to the nearest one still hidden, up to 25 ft short of it: heroes who go through a place room by room do come there, and the log says no more than that it searches on. Without this a whole party stood on guard for forty rounds under a ruin with one spider left in it (2026-12-30) */
function searchOn(i) { let t = -1; for (let j = 0; j < st.n; j++) if (unseen(i, j) && !st.gave[j] && (t < 0 || gap(i, j) < gap(i, t))) t = j; if (t < 0 || gap(i, t) <= 25 || stuck(i) || st.prone[i] && !canStand(i)) return; const to = flood(i, st.x[i], st.y[i], 0, 400, GOAL.REACH, t, 25); if (to < 0) return; const low = canStand(i); if (low) put(DO.STAND); if (st.left > (low ? 1 : 0)) putWay(i, to, st.left - (low ? 1 : 0)); }
function veiled(i, think) { const kept = []; for (let j = 0; j < st.n; j++) if (unseen(i, j) && !st.gave[j]) { st.gave[j] = 1; kept.push(j); } try { think(i); } finally { for (const j of kept) st.gave[j] = 0; } }
/* "quickened [...] only to Step or Stride": the extra action, before it thinks: up to the nearest foe it can walk to, or a Step that betters its place when it has one in reach already. Unused when neither helps, or when it runs */
function hurries(i) { if (stuck(i) || st.prone[i] || st.z[i] || has(i, C.FLEEING)) return null; let t = -1; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && !st.gave[j] && (t < 0 || gap(i, j) < gap(i, t))) t = j; if (t < 0) return null; const r = Math.max(5, st.card[i].reach); clearPlan(); let step = null;
  if (gap(i, t, r) <= r) { step = betterStep(i, t); if (!step) return null; flood(i, st.x[i], st.y[i], st.diag, 1); let z = (step[1] * W + step[0]) * 2; if (dist[z] === 32767) z++; if (dist[z] === 32767) return null; putWay(i, z, 1); } else { const to = flood(i, st.x[i], st.y[i], st.diag, 400, GOAL.REACH, t, r); if (to < 0) return null; putWay(i, to, 1); }
  if (!st.pn) return null; if (step) st.pk[0] = DO.STEP; const bad = refereeAct(st, i); if (bad) return bad; st.budget++; st.left++; say(`  ${nameOf(i)} hurries (an extra move).`); st.spurred++; record.hurries(i, st.pk[0] === DO.STRIDE || st.pk[0] === DO.STEP); if (!act(i, 0)) return "the extra move couldn't be made"; clearPlan(); return refereeState(st, i); }
const MOVED = new Set([DO.STRIDE, DO.STEP, DO.CRAWL, DO.TUMBLE]);
/* one of the trappers' own keeps off the squares beside a trap, but for the one it stands on */
function turn(i, think, check) { for (let j = 0; j < st.n; j++) if (st.card[j].pins && !up(j)) unpin(j); if (!st.snares.length || !st.side[i]) return turn_(i, think, check); const was = st.cells.slice(0, CELLS); for (let q = 0; q < CELLS; q++) if (was[q] < TRUNK && nearSnare(q) >= 0 && q !== st.y[i] * W + st.x[i]) st.cells[q] = BOUND; try { return turn_(i, think, check); } finally { st.cells.set(was); } }
function turn_(i, think, check) {
  const c = st.card[i]; st.pairN = 0; st.attacks = 0; st.diag = 0; st.lastDo = -1; st.lastHit = false; st.sure[i] = 0; st.free = 0; st.sky = 0; st.freeHit = null; st.gift = null; st.comboed = st.preyed = 0; st.late = null; st.flour = st.feint = st.walked = 0; st.tried.fill(0); st.swung.fill(0); st.missed.fill(0); st.turns++; count(i, N.turns); if (st.left <= 0) return null;
  /* started with its weapon put away: drawing it is an Interact and comes before anything else. (The engine does it, not the mind: no mind knows of it yet) */
  if (st.sheath[i] && st.grip[i] === 2 && st.held[i] !== 2 && !has(i, C.FLEEING)) { st.sheath[i] = 0; st.left--; st.lastDo = DO.REGRIP; if (!foils(i, true, false, false)) { record.grip(i, 0); st.grip[i] = 0; say(`  ${nameOf(i)} draws its weapon.`); } else st.sheath[i] = 1; const bad = refereeState(st, i); if (bad) return bad; if (!on() || !up(i) || st.left <= 0) return null; }
  if (st.spur[i]) { st.spur[i] = 0; const bad = hurries(i); if (bad) return bad; if (!on() || !up(i) || st.gave[i] || st.left <= 0) return null; }
  const lurkers = st.walks && !st.side[i] && !st.nap[i]; let search = false; if (lurkers && !knowsOne(i)) { seeks(i, st.vain[i] ? 1 : 2); if (!knowsOne(i)) { search = st.vain[i] > 0; st.vain[i] = 1; if (!search) { say(`  ${nameOf(i)} waits, on guard.`); return null; } say(`  ${nameOf(i)} searches on.`); } }
  st.brave = st.blaze !== null && hemmed(i) ? 1 : 0; let asked = 0, did = 0, seenAttacks = 0;
  for (;;) {
    if (++asked > 8) return "the mind was asked more than eight times in one turn"; clearPlan(); st.anew = false; if (st.sky) { st.sky = 0; if (st.freeHit?.dive) st.freeHit = null; } if (search) { search = false; searchOn(i); } else if (lurkers && !knowsOne(i)) break; else if (lurkers) veiled(i, think); else think(i); outThen.set(st.out); if (!st.pn) break; if (check && st.side[i] === 1) check(i);
    let again = false;
    for (let k = 0; k < st.pn; k++) {
      if (st.sank) { st.sank = false; if (k > 0 && !st.side[i]) { again = true; break; } }   /* it went down and its wounds still close: a hero looks again at what he meant to do next */
      if (st.pairN >= 2 && !st.pairSaid && st.pk[k] !== DO.USE && rendable(i)) { st.pairSaid = again = true; break; }   /* both claws have hold: the rest of the turn is for the mind to say */
      const bad0 = refereeAct(st, i); if (bad0) return bad0;
      if (lurkers && (st.pk[k] === DO.STRIDE || st.pk[k] === DO.STEP) && bumps(i, k)) { again = true; break; }
      if ((st.pk[k] === DO.STRIKE || st.pk[k] === DO.GRAB || st.pk[k] === DO.HOLD || st.pk[k] === DO.FEINT) && st.out[st.pb[k]] && !outThen[st.pb[k]] || st.pk[k] === DO.CONSTRICT && heldFell(i)) { again = true; break; }   /* its target fell since: whether to go on with the fallen is for the mind to say */
      if (st.freeHit && !IN_CHARGE.has(st.pk[k])) { st.free = 0; st.freeHit = null; } if (st.sky && st.pk[k] !== DO.FLY && st.pk[k] !== DO.STRIKE) st.sky = 0; if (st.quit[0] + st.quit[1]) { const wrong = refereeAim(st, i, k, st.pk[k] === DO.AREA && c.areas[st.pa[k]] ? foesIn(i, st.pa[k], st.pb[k]) : null); if (wrong) return wrong; } eye?.before(i, k); const from = st.y[i] * W + st.x[i], ok = (kinds = 0, act(i, k)); st.gift = null; if (st.flares.length) flails(); if (ok) { if (st.holds[i] || st.held[i]) strays(i); if (st.took[i] && !KEEPS_COVER.has(st.pk[k])) st.took[i] = 0; if (st.hid[i] && st.pk[k] !== DO.STEP) { st.hid[i] = 0; record.shown(i); if (st.card[i].masks && st.auras) auraMove(i); } if (st.bears[i] >= 0) { if (st.pk[k] === DO.STRIDE || st.pk[k] === DO.STEP) haul(i); else if (st.pk[k] === DO.CRAWL) parted(i); } if (log && !st.away[i] && st.y[i] * W + st.x[i] !== from) log.note(E.MOVE, i, st.y[i] * W + st.x[i], 0); } if (ok) eye?.after(i, k); if (!ok) { if (k === 0 && mem && st.side[i] === 1 && mem.stumbles(i)) { asked--; again = true; break; } if (k === 0) return `the mind chose a ${DO_NAME[st.pk[0]]} the rules don't allow`; again = true; break; }
      if (st.flying) { gravity(i); if (st.dead[i]) { const bad = refereeState(st, i); return bad; } } did++; if (st.pk[k] === DO.STRIKE) { const s = c.strikes[st.pa[k]], had = st.late ? st.late.at ??= seenAttacks : seenAttacks, want = had === 0 ? 0 : had === 1 ? (s.agile ? -4 : -5) : (s.agile ? -8 : -10); if (st.late && --st.late.n < 1) st.late = null; if (st.pen !== want) return `attack ${seenAttacks + 1} took a penalty of ${st.pen}, not ${want}`; seenAttacks += s.counts ?? 1; }
      else if (st.pk[k] === DO.TRIP || st.pk[k] === DO.GRAPPLE || st.pk[k] === DO.SHOVE || st.pk[k] === DO.DISARM || st.pk[k] === DO.ESCAPE || st.pk[k] === DO.USE && st.pa[k] === 6 || st.pk[k] === DO.AREA && c.areas[st.pa[k]].traits.includes("attack")) { const want = [0, -5, -10][Math.min(2, seenAttacks)]; if (st.pen !== want) return `attack ${seenAttacks + 1} took a penalty of ${st.pen}, not ${want}`; seenAttacks += 1 + st.swept; st.swept = 0; }
      const bad = refereeState(st, i); if (bad) return bad;
      if (!on() || !up(i) || st.gave[i]) return null;
      if (st.prone[i] && MOVES[st.pk[k]] || k === st.pn - 1 && (THINK_AGAIN.has(st.pk[k]) || st.pk[k] === DO.TRIP && c.sweeps !== undefined || st.pk[0] === DO.CHARGE || c.build || st.flying && wing(i) > 0 && (st.pk[k] === DO.FLY || st.pk[k] === DO.STAND || st.pk[k] === DO.STRIKE) /* come down, or gone up: what it does there is a turn of its own; and a blow struck: whether to hold on, strike on or be off */ || st.anew || st.pairN >= 2 && !st.pairSaid && rendable(i) && (st.pairSaid = true) /* a threat, or the way up to it: the rest of the turn is for the mind to say (brains.mjs: threatens) */)) { again = true; break; }
    }
    if (!again || st.left <= 0) break;
  }
  if (!did) count(i, N.idle); if (st.left > 0) { count(i, N.unused, st.left); if (foeInReach(i)) count(i, N.unusedReach, st.left); }
  return null;
}

const ails = i => { const o = []; for (let k = 0; k < C_NAME.length; k++) if (has(i, k)) o.push(VALUED_C.has(k) ? `${C_NAME[k]} ${has(i, k)}` : C_NAME[k]); if (st.held[i]) o.push(st.held[i] === 2 ? "restrained" : "grabbed"); for (const p of st.pers[i]) o.push(`persistent ${p.type}`); return o.length ? `, ${o.join(", ")}` : ""; };
/** "Start Your Turn": the shield comes down, what lasts to this moment ends, a reaction and the actions come back. "Gaining and Losing Actions": stunned takes actions and counts down by as many; slowed takes its value; the two overlap (stunned 1 and slowed 2 cost two). */
function wake(i) { st.flew[i] = 0; st.dark[i] = 0; if (st.card[i].dark && st.hid[i]) for (let j = 0; j < st.n; j++) if (unseen(j, i)) st.dark[i] |= 1 << j; tick(i, AT.OWN_START); if (st.auras) aurasOn(i); record.wake(i, st.card[i].actions);
  st.parry[i] = 0; if (st.opened.size) for (const [t, g] of [...st.opened]) if (g === i) st.opened.delete(t); st.raised[i] = 0; st.noEsc[i] = 0; for (let t = 0; t < st.n; t++) if (st.ward[t] === i) st.ward[t] = -1; const stun = Math.min(3, has(i, C.STUNNED)), slow = Math.max(has(i, C.SLOWED), 3 - st.card[i].actions); st.budget = st.left = has(i, C.PARALYZED) ? 0 : Math.max(0, 3 - Math.max(stun, slow)); if (st.left && st.fed[i] > st.round) st.budget = ++st.left; if (stun) lower(i, C.STUNNED, stun); st.react[i] = 1;
}
/** What frightened can't fall below on i: in the aura of a foe whose text says so ("can't reduce its frightened condition below 1 as long as it is in the aura's emanation"). */
export function fearFloor(i) { let v = 0; for (let b = 0; b < st.n; b++) { const q = st.card[b].dread; if (q && q.v > v && st.side[b] !== st.side[i] && up(b) && within(b, q, i)) v = q.v; } return v; }
/** "End Your Turn": persistent damage, then its DC 15 flat check; frightened falls by 1; lengths that run to the end of its turn; holds it has not kept up. */
function rest(i) { record.rest(i, fearFloor(i));
  const list = st.pers[i]; for (let k = 0; k < list.length && !st.dead[i]; k++) { const p = list[k]; amt[0] = Math.floor(once(p) * p.times); mask[0] = p.mask; const d = soak(i, throughIwr(amt, mask, 1, iwrOf(i))); say(`  ${nameOf(i)} takes ${d} persistent ${p.type} damage: ${st.hp[i]} -> ${Math.max(0, st.hp[i] - d)} HP.`); burnt = p.type; hurt(i, d, false, i); burnt = null; if (st.dead[i]) return; const f = d20(i); record.flat(i, p.type, f); say(`    Flat check ${f} against DC 15: ${f >= 15 ? "it ends" : "it goes on"}.`); if (f >= 15) list.splice(k--, 1); }
  if (alight(i, st.x[i], st.y[i]) && !st.z[i]) { singe(i, HEAT.stay, "is in the flames"); if (st.dead[i]) return; } if (has(i, C.FRIGHTENED) > fearFloor(i)) lower(i, C.FRIGHTENED, 1); tick(i, AT.OWN_END); if (st.ills[i].length) illsOn(i); if (st.dead[i]) return; if (st.holds[i]) for (let v = 0; v < st.n; v++) if (st.hold[v * MAX + i] && !byTongue(i, v) && --st.holdLeft[v * MAX + i] <= 0) letGo(i, v);
}

/** Plays one fight. set: a line-up (lineup.mjs). opts: { think(i) (brains.mjs), check(i) (plancheck.mjs) or null, counts (newCounts()) or null, rec (an array the
    plain-words record goes into) or null, faces and damageFaces (dice to use instead of the seed's), rounds, creatureCover (a creature in the way gives lesser cover; on unless false),
    memory: the monsters' fight memory (packet.mjs), or null; party: what the heroes have seen (plan.mjs's `talk`), or null;
    watch: the event record (score.mjs), told: begin(set) before the first turn; turn(i) and end(i) round each turn of one who is up; before(i, k) and after(i, k) round step k of the plan (no after: it couldn't be made); answer(j, i): j's Reactive Strike at i; over(out) }; log: { begin(set), note(event, a, b, c), over(out) }, told of everything in events.mjs (score2.mjs). set.setting: ways out, a guarded square, a gap, a start (lineup.mjs), or none.
    Out: { won: "heroes" | "monsters" | "neither", rounds, turns, broke: null or why the referee stopped it, ranDry, fell and died (how often a hero dropped, how many died) }. */
export function playFight(set, { think, check = null, counts = null, rec: r = null, faces = null, damageFaces = null, rounds = ROUNDS, creatureCover = true, watch = null, log: l = null, memory = null, party = null, flying = false, squares = false, backs = false, thirds = false }) {
  mem = memory; ours = party; burnt = null; log = l; doer = last = -1; rec = r; tally = counts; eye = watch; dice.reset(Math.imul(set.seed, 0x85EBCA6B) ^ 0x2545F491, faces, damageFaces); begin(set, { creatureCover, flying, squares, backs, thirds });
  let broke = null; const n = st.n; eye?.begin(set); log?.begin(set); mem?.begin(set); ours?.begin(set); if (helps) for (const i of helps.who) log?.note(E.ABSENT, i, 0, 0);
  /* "Roll Initiative": Perception; on a tie the foes of the player characters go first */
  const later = helps ? new Dice(Math.imul(set.seed, 0x6C8E9CF5) ^ 0x7F4A7C15) : null;   /* who may never come rolls on dice of its own, so that it moves nothing else */
  const init = set.cards.map((c, i) => { const f = later && beyond(set, i) ? later.d20() : d20(i), mod = st.hid[i] ? c.stealth ?? c.perception : c.initiative ?? c.perception; if (rec) say(`${st.label[i]} at ${spot(i)}: initiative ${f} + ${mod} = ${f + mod}.`); return f + mod; });
  for (let i = 0; i < n; i++) { st.crept[i] = init[i]; st.wary[i] = st.card[i].perception; st.spied[i] = 0; st.vain[i] = 0; }
  const seq = init.map((_, i) => i).sort((a, b) => init[b] - init[a] || st.side[b] - st.side[a] || a - b); for (let k = 0; k < n; k++) st.order[k] = seq[k];
  if (st.walks) for (let k = 0; k < n; k++) springs(seq[k]);
  for (st.round = 1; st.round <= rounds && on() && !broke; st.round++) { say(`Round ${st.round}`); log?.note(E.ROUND, st.round, 0, 0); if (due.length) arrivals(); if (st.blaze !== null && st.round > 1) spread();
    for (st.cur = 0; st.cur < n && on() && !broke; st.cur++) { const i = st.order[st.cur]; if (st.walks && inGang(i)) oneMark(); if (bides(i)) { st.cur--; continue; } record.turn(i); tick(i, AT.MAKER); if (st.dead[i]) continue;   /* a length counted by its maker's turns runs on though the maker is dead */
      if (st.dying[i]) { const f = d20(i), was = st.dying[i]; st.dying[i] = Math.min(DEAD_AT, recovery(was, f)); say(`  ${nameOf(i)} makes a recovery check: ${f} against DC ${10 + was}: dying ${was} -> ${st.dying[i]}.`); if (st.dying[i] >= DEAD_AT) { last = -1; die(i); continue; } if (!st.dying[i]) st.wounded[i]++; }   /* "Wounded": gained when dying ends */
      mem?.turn(i); ours?.turn(i); wake(i); if (st.card[i].regrows) regrow(i); if (st.aloft) gravity(i); if (up(i)) st.acted[i] = 1;
      if (st.nap[i]) wakes(i); if (up(i) && idle(i)) say(`${nameOf(i)}${st.nap[i] ? " sleeps on" : " has yielded: its turn passes"}.`);
      else if (up(i)) { log?.note(E.TURN, i, 0, 0); if (rec) say(`${nameOf(i)}'s turn (${st.hp[i]} of ${st.mx[i]} HP, at ${spot(i)}${st.z[i] ? `, ${5 * st.z[i]} ft up` : ""}${st.prone[i] ? ", prone" : ""}${ails(i)}${st.budget === st.card[i].actions ? "" : `; ${st.budget} action${st.budget === 1 ? "" : "s"}`}).`);
        eye?.turn(i); broke = turn(i, think, check); eye?.end(i); log?.note(E.END, i, 0, 0); if (broke) { say(`REFEREE: ${broke}.`); break; } }
      if (st.flying && !broke && !st.dead[i]) { gravity(i, true); record.lands(st, i); if (st.dead[i]) broke = refereeState(st, i); } if (on() && !st.dead[i]) { rest(i); if (st.flares.length) flails(); if (st.scald[i]) st.scald[i]--; if (st.aloft) gravity(i); record.end(i, st.dead[i]); broke = refereeState(st, i); if (broke) say(`REFEREE: ${broke}.`); } } }
  const won = broke ? "neither" : st.up[1] <= st.quit[1] ? "heroes" : st.up[0] <= st.quit[0] ? "monsters" : "neither";
  say(broke ? "The fight was stopped." : won === "neither" ? `No one had won after ${rounds} rounds.` : `The ${won} win in round ${st.round - 1}.${settled()}`); const out = { won, rounds: Math.min(st.round - 1, rounds), turns: st.turns, broke, ranDry: dice.ranDry, fell: st.fell, died: st.died }; eye?.over(out); log?.over(out); rec = null; tally = null; eye = null; log = null; return out;
}
/** Lays a line-up out in the state arrays. Exported for the tests, which look at one rule at a time. */
export function begin(set, { creatureCover = true, flying = false, squares = false, backs = false, thirds = false } = {}) { resize(set.map.w, set.map.h);   /* a real place may be another size; every other map is 24 by 16 */ st.creatureCover = creatureCover; st.party = set.level ?? null; /* the party's level, for who is a cut above it (intent.mjs: swamped) */ st.winged = flying; st.steep = !!(set.scenario && set.map.height && process.env.SIM_LAYERS && !process.env.SIM_NO_CLIMB); st.flying = flying || st.steep; st.squares = squares; st.walks = !!set.scenario; st.backs = backs; st.backed = 0; st.thirds = thirds; st.third = [0, 0, 0, 0]; st.z.fill(0); st.flew.fill(0); st.aloft = st.sky = 0; st.ceil = st.steep ? Math.floor(set.map.height / 5) : flying ? set.ceiling ?? SKY : 0;
  const n = set.cards.length; if (n > MAX) throw new Error(`${n} creatures: ${MAX} at most`); record.clear(); record.loose = false;
  st.cork = set.setting?.cork ?? null; /* a scenario's heroes who hold an opening (scenario.mjs: party.cork) */ st.n = n; st.waited = new Set(); st.mob = -1; st.greed = null; st.gang = new Set(); st.seed = set.seed; st.turns = 0; st.round = 0; st.cur = 0; st.cells.fill(0); st.cells.set(set.map.cells); st.solid = set.map.solid; st.segs = set.map.segs ?? null; st.bar = st.segs ? barsOf(st.segs) : null; st.covers = set.map.covers ?? null; st.occ.fill(-1); st.low.fill(-1); st.slip.fill(-1); st.sl.fill(0); st.slips = 0; st.free = 0; st.freeHit = null; st.focus.fill(-1); st.mark.fill(-1); st.up.fill(0); st.card = set.cards; st.label = []; st.load.fill(0); st.stock.fill(-1); st.fell = st.died = st.maul = st.back = 0; st.shun = null; clearPlan();
  st.cv.fill(0); st.efN = 0; st.hold.fill(0); st.holdLeft.fill(0); st.held.fill(0); st.holds.fill(0); st.react.fill(0); st.raised.fill(0); st.took.fill(0); st.seen.fill(0); st.noEsc.fill(0); st.demo.fill(0); st.dark.fill(0); st.ward.fill(-1); st.reprisals = st.slunk = st.wards = st.runLoads = 0; st.grip.fill(0); st.prey.fill(-1); st.acted.fill(0); st.first.fill(0); st.tried.fill(0); st.swung.fill(0); st.missed.fill(0); st.areaAt.fill(0); st.uses.fill(0); st.noWard.fill(0); st.sure.fill(0); st.drained.fill(0); st.saw.fill(0); st.learnt.fill(0); st.flour = st.feint = 0; st.immune.clear(); for (const l of st.ills) l.length = 0; st.illN = 0; st.auras = 0; st.inside.fill(0); st.reeks.fill(0); st.reactors[0] = st.reactors[1] = 0; st.fed.fill(0); st.backers = st.preys = st.preyed = st.combos = st.backs = st.ducks = 0; st.gift = st.late = null;
  st.attacks = st.diag = 0; st.lastDo = st.lastStrike = st.lastTarget = -1; st.lastHit = false; let e = 0, m = 0;
  for (let i = 0; i < n; i++) { const c = set.cards[i], side = c.role ? 0 : 1; if (c.strikes.length > STRIKES) throw new Error(`${c.name} has too many Strikes`);
    st.side[i] = side; if (c.strikesBack) st.backers++; st.hp[i] = st.mx[i] = c.hp; st.pers[i].length = 0; st.shHp[i] = c.shield?.hp ?? 0; if (c.reactive) st.reactors[side]++; if (c.pools?.length) { if (c.pools.length > POOLS || c.areas.length > AREAS) throw new Error(`${c.name} has too many spells`); c.pools.forEach((v, k) => { st.uses[i * POOLS + k] = Math.min(v, 100); }); } if (c.auras?.length) st.auras++; st.x[i] = set.at[i][0]; st.y[i] = set.at[i][1]; st.sz[i] = c.side; st.rk[i] = c.rank; st.woke[i] = 0; st.dying[i] = st.wounded[i] = st.prone[i] = st.out[i] = st.dead[i] = 0; st.heals[i] = c.heal?.uses ?? 0; st.who[i] = WHO.indexOf(c.role ?? c.mind); st.up[side]++; st.cracked[i] = 0; if (c.slips) { st.sl[i] = 1; st.slips++; } if (!beyond(set, i)) setSquares(i); c.strikes.forEach((s, k) => { if (s.pool === k) st.stock[i * STRIKES + k] = s.stock; });
    st.label.push(side ? `${c.name} (M${++m})` : `${c.name} (E${++e})`); }
  if (st.steep && set.setting?.ups) for (let i = 0; i < n; i++) { const z = Math.min(highest(i), Math.floor(set.setting.ups[i] / 5)); if (z > 0 && climbs(i) && clings(i, st.x[i], st.y[i])) lift(i, z); }
  st.corpses = set.setting?.corpses ? [...set.setting.corpses] : []; st.eaten.clear(); st.cursed.clear(); st.opened.clear(); st.heard.clear(); st.tongued = 0; st.parry.fill(0); st.closes.clear(); st.sears.clear(); st.sank = false; st.scald.fill(0); st.flares.length = 0; kinds = 0; st.pairN = 0; st.pairAt = -1; st.regrown = st.rent = st.flailed = st.diedWhole = 0; st.spur.fill(0); st.captured = st.bellows = st.spurred = st.swept = st.sweeps = st.barks = st.barked = st.opens = st.openUsed = 0; st.map = set.map; lay(set.setting ?? null); st.brave = 0; st.singed = [0, 0]; st.shovedIn = [0, 0]; st.blaze = set.map.blaze ? Uint8Array.from(set.map.blaze) : null; st.fuel = set.map.fuel ?? null; st.wet = set.map.wet ?? null; st.snares = [...(set.setting?.snares ?? [])]; st.snapped = [0, 0]; st.quick = -1; st.sparks = st.blaze ? new Dice(Math.imul(set.seed, 0x5F356495) ^ 0x3C6EF372) : null;
  auraMove(-1, true);   /* who is in an aura as the fight begins hasn't entered it: the start of its turn asks */
}
