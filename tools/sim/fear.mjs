/* FEAR (--natures, step N8g). What a creature has just SEEN weighs on it in the very sum that decides whether it gives up (intent.mjs: doubts), and what it does when that gets too much is a matter of its kind and its place. The numbers are FEAR's (brain.table.mjs), every one a first guess.
     frighten(i, w)   once a turn, as it looks round: what it saw and felt since its last turn (w.dread, written by packet.mjs: only what it perceived), what is left of the last fright, and what steadies it. Into w.fear.sum
     shaken(i, w)     what lasts (its wounds, its side, the odds: doubt.sum) and the fright together reach 1: it doesn't simply fight on
     quails(i, w)     then: what does it do this turn? It writes the plan and says true
   THE OWNER'S 15 AND 30 PERCENT are about LEAVING FOR GOOD: "If they are at more than 30% and just don't like the way the fight is going then ehhh.. But if they are running for help that's totally different." So nothing in this file ever takes a creature off the map: it backs off, hangs back, shouts, freezes, runs as far as the door and
   stands there, or runs for help. To leave for good it must still pass FLIGHT in `doubts`, where a fright counts only as one more strong reason at 30% or less (and for one whose own nature says that its wounds decide: `early`, "its own wounds").
   IT PASSES: a fright fades by half a turn, at once when friends arrive or the one who caused it falls, and after FEAR.most turns running it comes to itself. HONEST: all of it is worked out while `st` holds only what this creature knows. */
import { CELLS, W } from "./maps.mjs";
import { C, DO, areaReady, canDemoralize, dist, flood, foeGap, gap, has, leg, movesTo, pace, put, putWay, st, standable, stuck, up } from "./engine.mjs";
import { looks, me, named, nearestHit, start, strikes, weigh } from "./brains.mjs";
import { ANSWERS, FEAR, FETCH } from "./brain.table.mjs";
import { CAUSE, INTENT } from "./intents.mjs";
import { FRIGHT } from "./events.mjs";
import { balanceOf, doorOf, firm, inRush, runsForHelp, slipsOff, strikesOnly, weighed } from "./intent.mjs";
import { temperOf } from "./mistakes.mjs";
import { bound } from "./bands.mjs";
import { inHole } from "./layers.mjs";
import { Dice } from "./rules.mjs";

/** What it does (E.FEAR). LEAVES: it had 30% of its health or less and goes for good, the fright being what tipped it; HEART: the fright is over. */
export const ACT = { BACK: 0, HANGS: 1, HELP: 2, DOOR: 3, SHOUT: 4, FREEZE: 5, LEAVES: 6, HEART: 7, HARDER: 8, MAD: 9 /* N9e: fight or flight */ };
export const newFear = () => ({ turn: -1 /* the turn it was weighed in */, sum: 0, raw: 0, bits: 0 /* FRIGHT_WORDS */, by: -1 /* who gave it the worst of it */, run: 0 /* turns running it has given way */, act: -1, at: -1 /* ... this one, in this turn */, ran: -1 /* the last turn it did */, over: 0 /* how far that goes beyond 1 */, mad: false /* N9e: fear has turned it the other way: it charges, and nothing frightens it any more in this fight */, one: false /* it was the sight of one blow beside it, and it is whole itself */, pals: -1, tell: [] /* [act, causes] still to be told (packet.mjs) */ });
const KIND = new WeakMap();
/** Its row in FEAR.kinds: how much all this counts for it. 0: never. */
export function quailsOf(c) { let k = KIND.get(c); if (!k) KIND.set(c, k = firm(c) || c.construct ? { kind: "never", by: 0 } : FEAR.kinds.find(r => r.is(c, temperOf(c)))); return k; }
/** The nerve this one creature was born with: some of a kind are braver than others. The same all through a fight, by the seed; no die of the fight moves. */
const nerveOf = i => (new Dice(Math.imul(st.seed, 0x5BD1E995) ^ Math.imul(i + 1, 0x27D4EB2F)).int(201) - 101) / 100 * FEAR.nerve;
const foe = (i, j) => st.side[i] !== st.side[j], friend = (i, j) => j !== i && !foe(i, j) && !st.dead[j] && up(j) && !st.gave[j], standing = (i, j) => foe(i, j) && !st.dead[j] && up(j) && !st.gave[j];

/** ITS SIDE IS AHEAD (Rhea, 2026-12-29: whether a goblin runs "depends on how many other goblins are still around"; 12-30: a camp over Extreme lost 8 fights in 100 because one goblin in four left it above half health).
    One friend dropping frightens less while its own still outnumber the foes who are fit to fight: FEAR.odds at half as many again or more, nothing at even numbers or fewer. fit: the foes standing, less those who look badly hurt. */
const odds = (i, fit) => { let own = 1; for (let j = 0; j < st.n; j++) if (friend(i, j)) own++; return FEAR.odds * Math.max(0, Math.min(1, 2 * (own / Math.max(1, fit) - 1))); };
/** What it saw since its last turn, less what steadies it. */
export function frighten(i, w) {
  const F = w.fear; if (F.turn === st.turns) return; F.turn = st.turns; const seen = w.dread.splice(0), kind = quailsOf(st.card[i]).by; if (!kind) return; if (inHole(i)) { F.sum = F.raw = F.bits = 0; return; } let sum = 0, bits = 0, by = -1, worst = 0, felled = false, struck = false, one = false, fell = 0;
  const add = (v, k, who = -1) => { sum += v; bits |= 1 << k; if (who >= 0 && v > worst) { worst = v; by = who; } };
  for (const d of seen) {
    if (d.k === "fell") { fell++; let v = FEAR.fell; const near = d.far <= FEAR.near; add(0, near ? FRIGHT.BESIDE : FRIGHT.FELL); if (near) v += FEAR.beside; if (d.whole) { v += FEAR.blow; bits |= 1 << FRIGHT.BLOW; if (near) one = true; } if (d.chief) { v += FEAR.chief; bits |= 1 << FRIGHT.CHIEF; } add(v, near ? FRIGHT.BESIDE : FRIGHT.FELL, d.by); }
    else if (d.k === "struck") { struck = true; if (d.share >= FEAR.hard) add(FEAR.struck * d.share / FEAR.hard, FRIGHT.STRUCK, d.by); } else if (d.k === "crit") add(FEAR.crit, FRIGHT.CRIT, d.by); else if (d.k === "felled") felled = true; }
  if (has(i, C.FRIGHTENED)) add(FEAR.cowed * has(i, C.FRIGHTENED), FRIGHT.COWED);
  let mates = 0, close = 0, foes = 0, hurt = 0; for (let j = 0; j < st.n; j++) { if (friend(i, j) && gap(i, j) <= FEAR.company) mates++; if (!foe(i, j) || st.dead[j]) continue; if (st.out[j]) { foes++; hurt++; } else if (standing(i, j)) { foes++; const l = looks(i, j); hurt += l < .5 ? 1 : l < 1 ? .25 : 0; if (gap(i, j) <= FEAR.close) close++; } }
  if (w.began > 0 && !mates && close >= 2) add(FEAR.alone, FRIGHT.ALONE);
  /* what is left of the last one: gone with the one who gave it, or once friends have come */
  const pals = w.pals, left = F.raw > 0 && !(F.by >= 0 && !up(F.by)) && !(F.pals >= 0 && pals > F.pals) ? F.raw * FEAR.fades : 0; F.pals = pals; if (left > .05) { sum += left; bits |= F.bits; if (by < 0) by = F.by; }
  const steady = FEAR.mates * Math.max(0, Math.min(3, mates - close)) + (w.boss >= 0 && w.bossUp && !st.dead[w.boss] && up(w.boss) ? FEAR.leader : 0) + (foes ? FEAR.beaten * hurt / foes : 0) + (felled ? FEAR.felled : 0) + (st.walks && !process.env.SIM_NO_ODDS ? odds(i, foes - hurt) : 0);
  sum = Math.min(sum, FEAR.cap); F.raw = sum; F.bits = bits; F.by = by; F.one = one && !struck && st.hp[i] >= .5 * st.mx[i]; F.sum = sum > 0 ? Math.max(0, kind * sum - steady + nerveOf(i)) : 0;
}
/** Does it give way? What lasts and what it has just seen, on the one scale of its morale (1: it does). */
export function shaken(i, w) { const F = w.fear; F.over = Math.max(0, weighed(i, w)) + F.sum - 1; return F.sum >= FEAR.least && F.run < (gritOf(st.card[i]) > 0 && !skirmishes(st.card[i]) ? ANSWERS.balks : FEAR.most) && F.over >= 0; }
/* which answers suit it (ANSWERS), read from its card and its nature once */
const SUITS = new WeakMap(), suits = c => { let k = SUITS.get(c); if (!k) { const all = l => l.reduce((v, r) => v + (r.is(c, temperOf(c)) ? r.by : 0), 0); SUITS.set(c, k = { grit: all(ANSWERS.grit), shots: all(ANSWERS.shots) }); } return k; };
export const gritOf = c => suits(c).grit, skirmishes = c => suits(c).shots > 0;
/* it answers a fright by fighting on the harder: as long as that doesn't go beyond what its kind has the heart for. One with a cry of its own ready lets that out first */
const bears = (i, w) => { const c = st.card[i], g = gritOf(c) * st.hp[i] / st.mx[i]; return g > 0 && w.fear.over < g && !c.areas.some((a, k) => a.type === "emanation" && a.res[1]?.conds.some(q => q.k === C.FRIGHTENED) && areaReady(i, k)); };
/* N9e. FIGHT OR FLIGHT. The owner: "Sometimes you might just have a goblin so scared that it goes crazy and just charges, though that's not a normal thing." Only one whose fright goes well beyond what it can bear (ANSWERS.mad.over), and of those one in ANSWERS.mad.one, by the seed, the creature and its turn: no die of the fight moves. From then on it charges (intent.mjs: INTENT.DOWN) and nothing frightens it again; what it does when it is beaten (FLIGHT) stays as it is */
const snaps = (i, w) => w.fear.over >= ANSWERS.mad.over && new Dice(Math.imul(st.seed + 7, 0x2545F491) ^ Math.imul(i + 3, 0x27D4EB2F) ^ Math.imul(w.turns + 1, 0x165667B1)).int(ANSWERS.mad.one) === 0;
const anyInRush = i => { for (let j = 0; j < st.n; j++) if (standing(i, j) && inRush(i, j)) return true; return false; };

const farShot = i => st.card[i].strikes.some(s => s.ranged);
/* a place farther from its foes that it can get to with so many moves, near its friends when it can choose, and (shots) from where it can still shoot; the state of the flood, or -1 */
function away(i, moves, shots) {
  const now = Math.min(FEAR.keep, foeGap(i, me.x, me.y)); flood(i, me.x, me.y, me.par, pace(i) * moves); let b = -1, v = 0;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s] || dist[s] > pace(i) * moves) continue; const q = s >> 1, x = q % W, y = (q - x) / W, g = Math.min(FEAR.keep, foeGap(i, x, y)); if (g < now + FEAR.gives || !standable(i, x, y) || shots && nearestHit(i, x, y, 2) < 0) continue; let m = 99; for (let j = 0; j < st.n; j++) if (friend(i, j)) m = Math.min(m, Math.max(Math.abs(st.x[j] - x), Math.abs(st.y[j] - y))); const u = g - Math.min(m, 12) / 2 - dist[s] / 10; if (b < 0 || u > v) { b = s; v = u; } }
  return b;
}
const goes = (i, to, moves) => { putWay(i, to, moves); if (!leg.used) return false; me.left -= leg.used; me.x = leg.x; me.y = leg.y; me.par = leg.par; return true; };
const shoots = i => { if (!me.left) return false; const f = nearestHit(i, me.x, me.y, 2); if (f < 0) return false; strikesOnly(i, f, me.left, 2); return true; };
/* the foe to shout at: the nearest who can be frightened */
function shoutAt(i) { const c = st.card[i]; if (c.intimidation === null || c.intimidation === undefined || !(weigh(i).thirdScare > 0) || !["wild", "proud"].includes(temperOf(c))) return -1; let b = -1, d = 1e9; for (let j = 0; j < st.n; j++) if (standing(i, j) && canDemoralize(i, j) && !has(j, C.FRIGHTENED) && gap(i, j) < d) { d = gap(i, j); b = j; } return b; }

/* its shout, where it has a power of its own that frightens all round it: that (N8h; a boggard's croak), and not the common way of doing it. Costs what it costs */
function ownShout(i) { const c = st.card[i]; if (!["wild", "proud"].includes(temperOf(c))) return false; for (const a of c.areas) { if (a.type !== "emanation" || a.cost > me.left || !a.res[1]?.conds.some(q => q.k === C.FRIGHTENED) || !named(i, a.name, t => !has(t, C.FRIGHTENED), false)) continue; me.left -= a.cost; return true; } return false; }

/* WHAT IT DOES, by its place and its kind; the first that is open:
     1 for help, if there is help and it is one who can tell anybody ("running for help is totally different")
     2 rooted to the spot: a friend beside it was whole and is cut down in one blow, it hasn't been touched itself, and a foe stands next to it. (What it has seen roots it, what hurts drives it off)
     3 a shout, if its card has one and its temper is wild or proud; then as below with what is left
     4 it backs away and goes on shooting, if it can shoot; it hangs back and shoots, if nobody is near
       (N8i) before any of the rest it may be one who fights on the harder: ANSWERS.grit; and 4 only for one whose way that is, or who could get at nobody: ANSWERS.shots
     5 it runs for the door, if that is near and its side isn't winning; as far as the door. There, on its next turn, it goes or turns to fight (N8i; intent.mjs: slipsOff)
     6 it gives ground, toward its friends
     7 nothing of that: cornered, or nothing to do from here: it freezes */
export function quails(i, w) {
  const F = w.fear, again = F.at === st.turns; if (F.mad || again && F.act === ACT.HARDER) return false;
  if (!again && F.act === ACT.DOOR && F.ran === w.turns - 1 && !st.nap[i]) { const off = slipsOff(i, w); if (off !== null) { F.act = off ? ACT.LEAVES : ACT.HARDER; F.tell.push([F.act, F.bits]); F.at = st.turns; return off; } }   /* it came to the door for fear: it goes, or turns to fight; it doesn't stand there */
  if (!again) { if (!open_(i, w) || !shaken(i, w)) { if (F.ran === w.turns - 1 && F.act >= 0 && F.act !== ACT.HEART && F.act !== ACT.HARDER) { F.act = ACT.HEART; F.tell.push([ACT.HEART, 0]); } F.run = 0; return false; } F.at = st.turns; F.run++; F.ran = w.turns; F.act = -1; }
  const does = a => { if (F.act !== a) { F.act = a; F.tell.push([a, F.bits]); } return true; };
  if (again) { if (F.act === ACT.FREEZE || F.act === ACT.HANGS || F.act === ACT.DOOR || !start(i, st.left)) return true; if (st.lastDo === DO.STRIDE || st.lastDo === DO.STEP || st.lastDo === DO.STRIKE) { if (skirmishes(st.card[i]) || !anyInRush(i)) shoots(i); return true; } }   /* asked again in the same turn: it stays with it */
  else { if (runsForHelp(i, w, quailsOf(st.card[i]).by >= FEAR.calls)) return does(ACT.HELP); if (bears(i, w)) { F.run = 0; does(ACT.HARDER); return false; } if (snaps(i, w)) { F.mad = true; F.run = 0; does(ACT.MAD); return false; } if (F.one && !ANSWERS.scatters(st.card[i]) && foeGap(i, st.x[i], st.y[i]) <= 5) return does(ACT.FREEZE); if (!start(i, st.left)) { return st.pn > 0 ? does(ACT.HANGS) : does(ACT.FREEZE); } }
  let act = -1; const own = !again && me.x === st.x[i] && me.y === st.y[i] && ownShout(i); if (own) { does(ACT.SHOUT); return true; /* it thinks again after it, and gives ground with what is left */ } const t = again ? -1 : shoutAt(i); if (t >= 0 && me.x === st.x[i] && me.y === st.y[i] && me.left > 0) { put(DO.DEMORALIZE, t); me.left--; act = ACT.SHOUT; }
  const feet = foeGap(i, me.x, me.y), shy = !skirmishes(st.card[i]) && me.left > 0 && anyInRush(i); let to;   /* shy: it could get at somebody, and shooting instead isn't its way of being afraid (ANSWERS.shots) */
  if (!shy && (me.left > 0 && nearestHit(i, me.x, me.y, 2) >= 0 || me.left > 1 && st.card[i].strikes.some(s => s.ranged && !s.spell))) { to = feet < FEAR.keep && me.left > 1 ? away(i, 1, true) : -1; if (to >= 0 && goes(i, to, 1)) { shoots(i); return does(act < 0 ? ACT.BACK : act); } if (feet > 10 && shoots(i)) return does(act < 0 ? ACT.HANGS : act); }
  if (me.left > 0 && balanceOf(i, w) >= FETCH.even) { to = doorOf(i, w); if (to >= 0 && movesTo(i, to) <= Math.min(FEAR.door, me.left) && dist[to] > 0 && goes(i, to, me.left)) return does(act < 0 ? ACT.DOOR : act); }
  if (me.left > 0 && feet <= (shy && farShot(i) ? FEAR.keep - 1 : FEAR.close)) { const n = Math.min(2, me.left); to = away(i, n, false); if (to >= 0 && goes(i, to, n)) return does(act < 0 ? ACT.BACK : act); }
  if (act === ACT.SHOUT) { const f = me.left ? nearestHit(i, me.x, me.y, 1) : -1; if (f >= 0) strikes(i, f, me.x, me.y, me.left, 1, 0); return does(act); }   /* cornered, and it shows its teeth */
  return does(st.pn || shy && feet > FEAR.close ? ACT.HANGS /* it got up, and no more; or it stands off for a moment */ : ACT.FREEZE);
}
/* one that is about fighting somebody, free to move, sees somebody, has nobody in its grip, and isn't held to it by its orders; whoever has only just come weighs that by itself (MORALE ON ARRIVAL) */
const ABOUT = new Set([INTENT.NONE, INTENT.DOWN, INTENT.SHOOT, INTENT.HINDER, INTENT.LINE, INTENT.SEIZE]);
function open_(i, w) { if (!ABOUT.has(w.intent) || w.came || w.prize >= 0 || w.meal >= 0 && w.intent === INTENT.SEIZE || st.holds[i] || stuck(i) || st.nap[i] || st.band !== null && bound(i)) return false; for (let j = 0; j < st.n; j++) if (standing(i, j)) return true; return false; }
