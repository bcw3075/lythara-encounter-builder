/* The simulator's rules of Pathfinder 2e, tier 1, as pure functions with no fight state. Each names the rule it follows as Archives of Nethys
   (2e.aonprd.com) titles it. Where the module already has the rule in a pure file, its own function is used, so a fault there shows here too. */
import { degreeOf } from "../../scripts/turn.mjs";
export { degreeOf };   /* "Step 4: Determine the Degree of Success": 10 over or under the DC, a natural 20 one better, a natural 1 one worse */

/** The one source of chance: mulberry32, seeded. A queue of d20 faces (and one of damage faces, in the order the dice are rolled) can stand in for
    it, so a recorded fight's dice can be played again here; when a queue runs dry the seed takes over and `ranDry` says so. */
export class Dice {
  constructor(seed = 0, faces = null, damageFaces = null) { this.reset(seed, faces, damageFaces); }
  reset(seed, faces = null, damageFaces = null) { this.s = seed | 0; this.faces = faces; this.at = 0; this.dmg = damageFaces; this.dat = 0; this.ranDry = false; return this; }
  /** Where the dice are now, and back to there: for one roll held against two targets ("Swipe"). */
  mark() { return [this.s, this.at, this.dat]; }
  back(m) { [this.s, this.at, this.dat] = m; }
  next() { let t = this.s = this.s + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  int(n) { return Math.floor(this.next() * n); }
  d20() { if (this.faces) { if (this.at < this.faces.length) return this.faces[this.at++]; this.ranDry = true; } return 1 + Math.floor(this.next() * 20); }
  die(n) { if (this.dmg) { if (this.dat < this.dmg.length) return this.dmg[this.dat++]; this.ranDry = true; } return 1 + Math.floor(this.next() * n); }
}

/** "Multiple Attack Penalty": the second attack in a turn takes -5, the third and later -10; -4 and -8 with an agile weapon. n: attacks made already. */
export const attackPenalty = (n, agile) => n <= 0 ? 0 : n === 1 ? (agile ? -4 : -5) : (agile ? -8 : -10);
/** "Range and Range Increment": -2 for each increment past the first; nothing past the sixth (null). A plain maximum (inc 0) has no penalty. */
export const rangePenalty = (feet, inc, max) => feet > max ? null : inc > 0 && feet > inc ? -2 * (Math.ceil(feet / inc) - 1) : 0;

/* ---- FLIGHT (--flying). Each stands in this one place, so that it can be put right here. BOOK: confirmed on Archives of Nethys 2026-12-28; MEMORY: still to look up (README, "Flying") ----
   Heights are in squares of 5 feet: 0 is the ground, and a creature is as tall as its space is wide. */
export const FLIGHT_RULES = {
  up: 2,            /* BOOK "Fly": moving upward, straight or diagonally, is moving through difficult terrain: 5 feet more for each square up */
  down: 2,          /* BOOK ... straight down goes 10 feet for every 5 feet of movement */
  fallShare: .5,    /* BOOK "Falling": bludgeoning damage, half the distance fallen (rounded down) */
  fallFree: 5,      /* BOOK ... after more than so many feet; whoever takes any damage lands prone */
  arrestDc: 15,     /* BOOK (page summary, 2026-12-28) "Arrest a Fall": trigger: it falls; needs a fly Speed; Acrobatics, DC typically 15; a success: no damage from the fall. No other result is listed */
  landDc: 15,       /* BOOK (page summary) "Falling on a Creature": the one landed on makes a Reflex save against this */
  landShare: [1, .5, .25, 0]   /* BOOK ... of the falling damage the faller took: critical failure all, failure half, success a quarter, critical success none */
};
/** What a change of height adds to a Fly, in squares of its Speed. moved: how many squares it goes on the flat meanwhile; dz: squares up (over 0) or down; slant: how many of the flat ones are diagonals; par: 1 with an odd number of diagonals behind it this turn.
    BOOK "Three dimensions": a square up or down and along is a diagonal, and every second diagonal is 10 feet, as on the ground. It changes height first where its way is slanting anyway: that makes no more diagonals. climbCost.par: the odd diagonal after it. (The module's heightCost leaves those diagonals out.) */
export function climbCost(moved, dz, slant = 0, par = 0) {
  const steep = Math.abs(dz), along = Math.min(moved, steep), free = Math.min(slant, along), base = slant + par >> 1; let s = along - free;
  if (dz > 0) { climbCost.par = slant + par + s & 1; return FLIGHT_RULES.up * (steep - along) + (FLIGHT_RULES.up - 1) * along + (slant + par + s >> 1) - base; }
  /* down: as many of its squares slantwise as is cheapest, the rest straight down */
  let best = 1e9, b = 0; for (; s >= 0; s--) { const c = (slant + par + s >> 1) - base + Math.ceil((steep - free - s) / FLIGHT_RULES.down); if (c < best) { best = c; b = s; } } climbCost.par = slant + par + b & 1; return best;
}
/** BOOK "Flanking works in all directions": does the line from the middle of space a to the middle of space b go in and out of the target's by opposite sides or corners, height counted? Each: x, y, side, height, in squares; as tall as it is wide. */
export function oppositeHigh(ax, ay, as, az, bx, by, bs, bz, x, y, s, z) {
  const p = [ax + as / 2, ay + as / 2, az + as / 2], d = [bx + bs / 2 - p[0], by + bs / 2 - p[1], bz + bs / 2 - p[2]], lo = [x, y, z], near = (u, v) => Math.abs(u - v) < 1e-6; let a = 0, b = 1;
  for (let k = 0; k < 3; k++) { if (!d[k]) { if (p[k] < lo[k] - 1e-6 || p[k] > lo[k] + s + 1e-6) return false; continue; } const u = (lo[k] - p[k]) / d[k], v = (lo[k] + s - p[k]) / d[k]; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
  if (a > b + 1e-6) return false; for (let k = 0; k < 3; k++) { const u = p[k] + a * d[k], v = p[k] + b * d[k]; if (near(u, lo[k]) && near(v, lo[k] + s) || near(u, lo[k] + s) && near(v, lo[k])) return true; } return false;
}
/** Feet between two creatures at different heights (az, bz), as the module measures it (distanceBetween, scripts/move.mjs): the three distances in squares, the longest counted whole, half of the second and a quarter of the third more. */
export function gapHigh(ax, ay, as, az, bx, by, bs, bz, reach = 0) {
  if (az === bz) return gapFt(ax, ay, as, bx, by, bs, reach); const flat = bx < ax + as && bx + bs > ax && by < ay + as && by + bs > ay, dx = flat ? 0 : Math.max(bx - ax - as, ax - bx - bs, 0) + 1, dy = flat ? 0 : Math.max(by - ay - as, ay - by - bs, 0) + 1, dz = bz < az + as && bz + bs > az ? 0 : Math.max(bz - az - as, az - bz - bs, 0) + 1;
  const lo = Math.min(dx, dy, dz), hi = Math.max(dx, dy, dz), mid = dx + dy + dz - lo - hi; return Math.max(0, Math.floor(lo * 1.75 + (mid - lo) * 1.5 + (hi - mid)) - (mid > 1 && reach === 10 ? 1 : 0)) * 5;
}
/** The damage of a fall from so many feet, before what the faller resists. */
export const fallDamage = feet => feet > FLIGHT_RULES.fallFree ? Math.floor(feet * FLIGHT_RULES.fallShare) : 0;

/** Feet between two creatures' spaces, "Distance on the Grid" ("Grid Movement": every second diagonal counts double). Whole numbers only and no
    objects, because it runs millions of times; test.mjs holds it against the module's `distanceBetween` (scripts/move.mjs), which should replace it if it
    ever takes plain numbers. reach 10 reaches two squares diagonally ("Reach"), which is the module's `reach` option too. */
export function gapFt(ax, ay, as, bx, by, bs, reach = 0) {
  if (bx < ax + as && bx + bs > ax && by < ay + as && by + bs > ay) return 0;
  const dx = Math.max(bx - ax - as, ax - bx - bs, 0) + 1, dy = Math.max(by - ay - as, ay - by - bs, 0) + 1, lo = dx < dy ? dx : dy, hi = dx < dy ? dy : dx;
  return ((lo * 3 >> 1) + hi - lo - (reach === 10 && lo > 1 ? 1 : 0)) * 5;
}

/* ---- damage: "Damage Rolls", "Immunity", "Weakness", "Resistance" ---- */
/* Everything a piece of damage can be, one bit each: its type, then what the weapon is made of or carries. */
const BITS = ["all-damage", "physical", "bludgeoning", "piercing", "slashing", "fire", "cold", "acid", "electricity", "sonic", "force", "vitality", "void", "spirit", "mental", "poison", "bleed",
  "silver", "cold-iron", "adamantine", "holy", "unholy", "magical", "ghost-touch", "water", "earth", "air", "wood", "metal"];
export const BIT = Object.fromEntries(BITS.map((b, i) => [b, 1 << i]));
const TRAITS_FROM = BITS.indexOf("silver"), PHYSICAL = ["bludgeoning", "piercing", "slashing", "bleed"];
/** The bits of one piece of damage: its type and the Strike's traits. */
export const damageMask = (type, traits = []) => traits.reduce((m, t) => BITS.indexOf(t) >= TRAITS_FROM ? m | BIT[t] : m, BIT["all-damage"] | (BIT[type] ?? 0) | (PHYSICAL.includes(type) ? BIT.physical : 0));
/** A creature's immunities, weaknesses and resistances as bits. `left` lists the ones tier 1 has no use for or can't read, by name. */
export function readIwr({ immunities = [], weaknesses = [], resistances = [] } = {}) {
  const out = { imm: [], weak: [], res: [], immCrit: false, immPrecision: false, left: [] };
  const known = t => BIT[t] !== undefined, except = (e, what) => (e.exceptions ?? []).reduce((m, x) => { if (known(x)) return m | BIT[x]; out.left.push(`${what} ${e.type} except ${typeof x === "string" ? x : x?.label ?? "something"}`); return m; }, 0);
  for (const e of immunities) if (e.type === "critical-hits") out.immCrit = true; else if (e.type === "precision") out.immPrecision = true; else if (known(e.type)) out.imm.push({ m: BIT[e.type], ex: except(e, "immunity") }); else out.left.push(`immunity ${e.type}`);
  for (const e of weaknesses) if (known(e.type)) out.weak.push({ m: BIT[e.type], ex: except(e, "weakness"), v: Number(e.value) || 0, once: BITS.indexOf(e.type) >= TRAITS_FROM }); else out.left.push(`weakness ${e.type}`);
  for (const e of resistances) if (known(e.type)) { const dv = e.doubleVs ?? []; out.res.push({ m: BIT[e.type], ex: except(e, "resistance"), v: Number(e.value) || 0, twice: dv.includes("non-magical") }); for (const x of dv) if (x !== "non-magical") out.left.push(`resistance ${e.type} doubled against ${x}`); } else out.left.push(`resistance ${e.type}`);
  return out;
}
/** What gets through of a hit: amt and mask, n pieces. "Immunity" first, then the highest weakness that applies to each piece, then its highest
    resistance. A weakness to what a weapon is made of or carries (silver, holy) counts once a hit, not once for each damage type (our reading of
    "Weakness": it is the touch that hurts, and one Strike is one touch). */
export function throughIwr(amt, mask, n, iwr, as = 0) {   /* as: for immunity and resistance only, piercing and bludgeoning count as this one ("Concussive") */
  let total = 0, once = false; const PB = BIT.piercing | BIT.bludgeoning;
  for (let k = 0; k < n; k++) {
    let a = amt[k]; const m = mask[k], g = as && m & PB ? m & ~PB | as : m; if (a <= 0) continue;
    let no = false; for (const e of iwr.imm) if (g & e.m && !(g & e.ex)) { no = true; break; } if (no) continue;
    let w = 0, wo = false; for (const e of iwr.weak) if (m & e.m && !(m & e.ex) && !(e.once && once) && e.v > w) { w = e.v; wo = e.once; }
    a += w; if (wo) once = true;
    let r = 0; for (const e of iwr.res) if (g & e.m && !(g & e.ex)) { const v = e.twice && !(m & BIT.magical) ? e.v * 2 : e.v; if (v > r) r = v; }
    if (a > r) total += a - r;
  }
  return total;
}
/** One hit's damage, into amt and mask; returns how many pieces. "Doubling Damage" ("Critical hits"): everything rolled and added is doubled on a
    critical hit, except what a critical hit itself adds: "Deadly" (its dice) and "Fatal" (the weapon's dice become that size, doubled, and one more such
    die, not doubled). extra: dice added to the Strike's own type (Sneak Attack, Pack Attack), doubled like the rest. "at least 1 damage": before
    resistances. less: what "Enfeebled" takes off, before any doubling.
    HOUSE.dice (the owner's rule since 2026-12-31, as PF2e's setting "critRule: doubledice"): a critical Strike rolls twice the dice and doubles what is
    added, instead of doubling the total. Same average, fewer extremes. A spell's attack too, since 1:02 PM that day; a critically failed
    basic save still doubles the total, as in the owner's Foundry. SIM_CRIT=total plays the book's rule. */
export const HOUSE = { dice: process.env.SIM_CRIT !== "total" };
export function rollStrike(dice, s, crit, extraN, extraD, extra2N, extra2D, amt, mask, less = 0) {
  const f = crit && s.fatal ? s.fatal : 0, twice = crit && HOUSE.dice ? 2 : 1; let n = 0, all = 0;
  for (const p of s.parts) {
    const flat = n === 0 ? p.flat - less : p.flat, faces = f && n === 0 ? f : p.d; let a = twice * flat; for (let k = 0; k < twice * p.n; k++) a += dice.die(faces);
    if (n === 0) { for (let k = 0; k < twice * extraN; k++) a += dice.die(extraD); for (let k = 0; k < twice * extra2N; k++) a += dice.die(extra2D); }
    if (a < 0) a = 0; if (crit && twice === 1) a *= 2;
    if (crit && n === 0) { if (f) a += dice.die(f); for (let k = 0; k < s.deadlyN; k++) a += dice.die(s.deadlyD); }
    amt[n] = a; mask[n] = p.mask; all += a; n++;
  }
  if (n && all < 1) amt[0] = crit ? 2 : 1;
  return n;
}

/* ---- "Hit Points, Healing, and Dying" ---- */
export const DEAD_AT = 4;   /* "Dying": at dying 4 you die */
/** "Knocked Out and Dying": a character brought to 0 HP is dying 1, or 2 by a critical hit, plus the value of "Wounded". */
export const dyingFrom = (wounded, crit) => (crit ? 2 : 1) + wounded;
/** "Recovery Checks": a flat check against 10 + dying; critical success 2 less, success 1 less, failure 1 more, critical failure 2 more. */
export const recovery = (dying, face) => Math.max(0, dying + [2, 1, -1, -2][degreeOf(face, 10 + dying, face)]);
/** "Instant Death" / "Massive Damage": one blow of twice your maximum HP or more kills at once. */
export const massive = (damage, max) => damage >= 2 * max;
/** "Trip": only a creature at most one size larger. Ranks: 0 tiny, 1 small, 2 medium, 3 large, 4 huge, 5 gargantuan. */
export const SIZES = ["tiny", "sm", "med", "lg", "huge", "grg"], SIDE_OF = { tiny: 1, sm: 1, med: 1, lg: 2, huge: 3, grg: 4 };   /* "Size, Space, and Reach" */
export const canTrip = (mine, theirs) => theirs <= mine + 1;
