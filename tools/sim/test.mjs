/* The simulator's own tests: node tools/sim/test.mjs. Every expected number was worked out by hand from the rule's text first; the working is written
   beside it. A test that fails is a finding about the engine, never a reason to change the number. No creature data is needed but for the last group. */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Dice, attackPenalty, canTrip, damageMask, degreeOf, dyingFrom, gapFt, massive, rangePenalty, readIwr, recovery, rollStrike, throughIwr } from "./rules.mjs";
import * as engine from "./engine.mjs";   /* the newer names are used through these, so this file can also be run against older code to see its new tests fail */
import * as lineups from "./lineup.mjs";
import * as cardsFile from "./cards.mjs";
import * as sums from "./sum.mjs";
import * as comparing from "./compare.mjs";
import * as brains_ from "./brains.mjs";
import * as table_ from "./brain.table.mjs";
import * as score_ from "./score.mjs";
import * as told_ from "./told.mjs";
import * as duel_ from "./duel.mjs";
import { DO, GOAL, atk, attackNumbers, begin, clearPlan, dist, flood, flanks, hurt, loe, mend, newCounts, playFight, put, putWay, st, standable, stepCost } from "./engine.mjs";
import { CELLS, H, HARD, KINDS, SOLID, TRUNK, W, drawMap, makeMap } from "./maps.mjs";
import { refereeAct, refereeState } from "./referee.mjs";
import { DATA, cardOf, heroCard, heroCards, loadCards } from "./cards.mjs";
import { budgetFor, lineup, poolOf } from "./lineup.mjs";
import { covers, makeChecker, wallSegments } from "./plancheck.mjs";
import { playRange } from "./sum.mjs";
import { think } from "./brains.mjs";
import { distanceBetween, findRoute } from "../../scripts/move.mjs";
import { aimArea, caughtBy, effectBetween } from "../../scripts/area.mjs";

let good = 0, bad = 0;
const is = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) good++; else { bad++; console.log(`FAIL ${name}\n     got  ${a}\n     want ${b}`); } };

/* a group of tests about one thing: one that throws counts as failed, and the rest still run */
const group = (name, f) => { try { f(); } catch (e) { bad++; console.log(`FAIL ${name}\n     threw ${e.message}`); } };

/* ---- little stat blocks, in the shape of PF2e's own data ---- */
const melee = (name, bonus, damage, type, traits = [], effects = []) => ({ type: "melee", name, system: { bonus: { value: bonus }, damageRolls: { a: { damage, damageType: type } }, traits: { value: traits }, attackEffects: { value: effects } } });
const npc = (name, o = {}, items = []) => ({ name, type: "npc", items, system: { details: { level: { value: o.level ?? 1 } }, abilities: { int: { mod: o.int ?? 0 }, str: { mod: 2 } }, attributes: { ac: { value: o.ac ?? 15 }, hp: { max: o.hp ?? 20 }, speed: { value: o.speed ?? 25, otherSpeeds: [] }, immunities: o.imm ?? [], weaknesses: o.weak ?? [], resistances: o.res ?? [] },
  perception: { mod: o.per ?? 0 }, saves: { fortitude: { value: 5 }, reflex: { value: o.ref ?? 5 }, will: { value: 5 } }, skills: { athletics: { base: o.ath ?? 6 } }, traits: { size: { value: o.size ?? "med" }, value: o.traits ?? [] } } });
const hero = (name, role, o = {}) => heroCard({ role, name, level: 1, ac: o.ac ?? 18, hp: o.hp ?? 20, saves: { fortitude: 5, reflex: o.ref ?? 5, will: 5 }, speed: 25, perception: o.per ?? 0, traits: [], sneak: o.sneak ?? null, heal: o.heal, strikes: o.strikes ?? [{ name: "Sword", bonus: 9, damage: "1d8+4", type: "slashing", traits: [] }] });
const bare = () => new Uint8Array(CELLS), field = (cards, at, cells = bare(), seed = 1) => ({ seed, cards, at, index: cards.map(() => -1), xp: 0, shape: "test", map: { kind: "test", cells, solid: cells.includes(SOLID) } });

/* 1. Degrees of success. "Step 4": meet the DC to succeed; 10 or more over is a critical success; 10 or more under a critical failure; a natural 20 is one
   step better and a natural 1 one step worse. Against DC 20 with a die that is neither: 30 -> 3, 29 -> 2, 20 -> 2, 19 -> 1, 11 -> 1, 10 -> 0. */
is("degrees at each edge of DC 20", [30, 29, 20, 19, 11, 10].map(t => degreeOf(t, 20, 10)), [3, 2, 2, 1, 1, 0]);
/* natural 20: 29 would be a success -> critical; 19 a failure -> success; 10 a critical failure -> failure; 30 stays critical */
is("a natural 20 is one better", [30, 29, 19, 10].map(t => degreeOf(t, 20, 20)), [3, 3, 2, 1]);
/* natural 1: 30 would be a critical success -> success; 20 a success -> failure; 19 a failure -> critical failure; 10 stays */
is("a natural 1 is one worse", [30, 20, 19, 10].map(t => degreeOf(t, 20, 1)), [2, 1, 0, 0]);

/* 2. The multiple attack penalty: none, -5, -10, -10; agile none, -4, -8, -8. */
is("attack penalty", [0, 1, 2, 3].map(n => attackPenalty(n, false)), [0, -5, -10, -10]); is("attack penalty, agile", [0, 1, 2, 3].map(n => attackPenalty(n, true)), [0, -4, -8, -8]);
/* range increment 60: 60 ft none, 65 ft -2, 120 -2, 125 -4, 360 (the sixth) -10, 365 can't. A plain range of 30: no penalty, then nothing. */
is("range increments", [60, 65, 120, 125, 360, 365].map(f => rangePenalty(f, 60, 360)), [0, -2, -2, -4, -10, null]); is("a plain range", [30, 35].map(f => rangePenalty(f, 0, 30)), [0, null]);

/* 3. A critical hit with deadly. 1d8+4 deadly d10, faces 5 then 7: (5 + 4) x 2 = 18, then the deadly die 7, not doubled: 25. The same dice on a hit: 9.
   Fatal d12 on 1d8+4, faces 5 then 7: the d8 becomes a d12 (5 + 4) x 2 = 18, and one more d12 not doubled, 7: 25; the faces asked for are 12 and 12.
   Two deadly dice (deadly 2d8), faces 5, 3, 4: 18 + 3 + 4 = 25. */
const amt = [], mask = [], strikeOf = (d, traits) => cardOf(npc("X", {}, [melee("Hit", 5, d, "piercing", traits)])).strikes[0], roll = (s, crit, faces, e = [0, 0], g = [0, 0]) => { const n = rollStrike(new Dice(1, null, faces), s, crit, ...e, ...g, amt, mask); return amt.slice(0, n).reduce((a, b) => a + b, 0); };
is("a hit", roll(strikeOf("1d8+4", ["deadly-d10"]), false, [5, 7]), 9); is("a critical hit with deadly d10", roll(strikeOf("1d8+4", ["deadly-d10"]), true, [5, 7]), 25); is("deadly 2d8", roll(strikeOf("1d8+4", ["deadly-2d8"]), true, [5, 3, 4]), 25);
{ const asked = []; const spy = { die: n => { asked.push(n); return asked.length === 1 ? 5 : 7; } }, n = rollStrike(spy, strikeOf("1d8+4", ["fatal-d12"]), true, 0, 0, 0, 0, amt, mask); is("a critical hit with fatal d12", [amt.slice(0, n), asked], [[25], [12, 12]]); }
/* Sneak Attack 1d6 on a critical hit is doubled with the rest: (5 + 4 + 3) x 2 = 24. Two types are doubled apart: 1d8+4 piercing and 1d6 fire, faces 5, 2: 18 and 4. */
is("extra dice are doubled", roll(strikeOf("1d8+4", []), true, [5, 3], [1, 6]), 24);
/* "at least 1 damage": 1d4-4 with a face of 1 is 1, and 2 on a critical hit (1 x 2) */
is("never less than 1", [roll(strikeOf("1d4-4", []), false, [1]), roll(strikeOf("1d4-4", []), true, [1])], [1, 2]);

/* 4. Weakness and resistance. 10 slashing and 6 fire. Weakness fire 5: 10 + 11 = 21. Resistance slashing 4: 6 + 6 = 12. Both: 6 + 11 = 17. Immunity to fire: 10.
   Resistance 5 to physical except silver: 5 + 6 = 11, and 16 with a silver blade. Resistance 8 to fire: 10 + 0. Weakness 3 and resistance 5 to slashing: 13 - 5 = 8, + 6 = 14
   ("weakness first, then resistance"). Resistance 5 to all damage takes 5 from each type: 5 + 1 = 6. Two resistances that apply: only the higher, 5. */
const through = (iwr, traits = []) => throughIwr([10, 6], [damageMask("slashing", traits), damageMask("fire", traits)], 2, readIwr(iwr)), w = (type, value, o = {}) => ({ type, value, ...o });
is("weakness", through({ weaknesses: [w("fire", 5)] }), 21); is("resistance", through({ resistances: [w("slashing", 4)] }), 12); is("both", through({ weaknesses: [w("fire", 5)], resistances: [w("slashing", 4)] }), 17); is("immunity", through({ immunities: [{ type: "fire" }] }), 10);
is("resistance with an exception", [through({ resistances: [w("physical", 5, { exceptions: ["silver"] })] }), through({ resistances: [w("physical", 5, { exceptions: ["silver"] })] }, ["silver"])], [11, 16]);
is("resistance eats all of it", through({ resistances: [w("fire", 8)] }), 10); is("weakness, then resistance", through({ weaknesses: [w("slashing", 3)], resistances: [w("slashing", 5)] }), 14);
is("resistance to all damage", through({ resistances: [w("all-damage", 5)] }), 6); is("only the highest resistance", through({ resistances: [w("slashing", 3), w("physical", 5)] }), 11);
/* READING TO SETTLE (README, "Rules still to confirm"): weakness 5 to holy, a holy blade with two types of damage. Played: once for the hit: 16 + 5 = 21. The other reading, once for each type: 26 */
is("reading to settle against Foundry: a weakness to holy counts once a hit", through({ weaknesses: [w("holy", 5)] }, ["holy"]), 21);

/* 5. Distance on the grid: the first diagonal 5 ft, the second 10. Creatures next to each other 5; 2 squares diagonal: 5 + 10 = 15; 3: 20; 4: 30. Four across and
   two down: two diagonals 15 and two straight 10: 25. With 10-foot reach, two diagonals count as in reach (10). */
is("diagonals", [1, 2, 3, 4].map(n => gapFt(0, 0, 1, n, n, 1)), [5, 15, 20, 30]); is("across and down", gapFt(0, 0, 1, 4, 2, 1), 25); is("10-foot reach, two diagonals", gapFt(0, 0, 1, 2, 2, 1, 10), 10);
/* a Large creature at [0, 0] covers [0..1, 0..1]: someone at [2, 1] is next to it, at [3, 0] two squares off */
is("from a Large creature", [gapFt(0, 0, 2, 2, 1, 1), gapFt(0, 0, 2, 3, 0, 1), gapFt(0, 0, 2, 1, 1, 1)], [5, 10, 0]);
/* the module's own distance says the same, for every offset and size */
{ let off = 0, n = 0; for (const r of [0, 5, 10, 15, 20]) for (let a = 1; a <= 4; a++) for (let b = 1; b <= 4; b++) for (let x = -9; x <= 9; x++) for (let y = -9; y <= 9; y++) { n++; if (gapFt(10, 10, a, 10 + x, 10 + y, b, r) !== distanceBetween({ x: 10, y: 10, size: a }, { x: 10 + x, y: 10 + y, size: b }, { reach: r })) off++; } is(`gapFt and the module's distanceBetween agree on ${n} pairs`, off, 0); }

/* 6. Moving. On open ground from [0, 0] to [4, 4]: 5 + 10 + 5 + 10 = 30 ft = 6 squares; after an odd diagonal earlier in the turn: 10 + 5 + 10 + 5 = 30 too; to [3, 3]: 20 ft, or
   25 ft after an odd one (10 + 5 + 10). */
const solo = cells => begin(field([hero("A", "front-liner")], [[0, 0]], cells)), costTo = (x, y, par = 0) => { flood(0, st.x[0], st.y[0], par, 400); return Math.min(dist[(y * W + x) * 2], dist[(y * W + x) * 2 + 1]) * 5; };
solo(); is("diagonal moves", [costTo(4, 4), costTo(3, 3), costTo(3, 3, 1), costTo(5, 0)], [30, 20, 25, 25]);
/* 7. Difficult ground costs 5 ft more a square entered. A column of it at x = 1 from top to bottom: to [2, 0] is 10 + 5 = 15 ft. A corridor one square wide, all of it difficult,
   three squares: 30 ft. Entered diagonally as the second diagonal: 10 + 5 = 15 ft. */
{ const c = bare(); for (let y = 0; y < H; y++) c[y * W + 1] = HARD; solo(c); is("through difficult ground", costTo(2, 0), 15);
  const d = bare().fill(SOLID); for (let x = 0; x < 4; x++) d[x] = x ? HARD : 0; solo(d); is("along difficult ground", costTo(3, 0), 30); const e = bare(); e[W + 1] = HARD; solo(e); is("a second diagonal into difficult ground", stepCost(0, 0, 0, 1, 1, 1) * 5, 15); }
/* a Large creature pays once for a step into two difficult squares: 10 ft */
{ const c = bare(); c[2] = c[W + 2] = HARD; begin(field([cardOf(npc("Big", { size: "lg" }, [melee("Fist", 5, "1d6", "bludgeoning")]))], [[0, 0]], c)); is("Large into difficult ground", stepCost(0, 0, 0, 1, 0, 0) * 5, 10); }

/* 8. Dying. Knocked to 0: dying 1, by a critical hit 2, and wounded 1 adds 1. Recovery at dying 1 is DC 11: 21+ can't be rolled but a natural 20 is a success made critical: 2 less, 0. A 11 is
   a success: 0. A 10 a failure: 2. A natural 1 (10 under is 1): critical failure: 3. At dying 3, DC 13: 12 fails -> 4, dead; 13 -> 2; 3 is ten under -> 5. */
is("dying from a blow", [dyingFrom(0, false), dyingFrom(0, true), dyingFrom(1, false), dyingFrom(2, true)], [1, 2, 2, 4]); is("recovery at dying 1", [20, 11, 10, 1].map(f => recovery(1, f)), [0, 0, 2, 3]); is("recovery at dying 3", [20, 13, 12, 3].map(f => recovery(3, f)), [1, 2, 4, 5]);
{ const a = hero("A", "front-liner"), m = cardOf(npc("M", {}, [melee("Bite", 5, "1d6", "piercing")])); begin(field([a, a, m], [[0, 0], [5, 5], [1, 0]])); st.order.set([0, 1, 2]); st.cur = 2;
  /* 25 damage to 20 HP by a critical hit: 0 HP, dying 2, prone, unconscious, and its place moves to just before the monster's */
  hurt(0, 25, true, 2); is("knocked out", [st.hp[0], st.dying[0], st.prone[0], st.out[0], st.up[0], [...st.order.subarray(0, 3)], st.cur], [0, 2, 1, 1, 1, [1, 0, 2], 2]);
  /* healed for 5: awake, 5 HP, no longer dying, wounded 1, still prone. Hit to 0 again by an ordinary hit: dying 1 + 1 = 2 */
  mend(0, 5); is("healed", [st.hp[0], st.dying[0], st.wounded[0], st.out[0], st.prone[0], st.up[0]], [5, 0, 1, 0, 1, 2]); hurt(0, 6, false, 2); is("wounded adds to dying", st.dying[0], 2);
  /* READING TO SETTLE (README, "Rules still to confirm"): one more ordinary blow while dying 2 and wounded 1. Played: 1 more, dying 3. The other reading adds wounded again: 1 + 1 more, dying 4 */
  hurt(0, 3, false, 2); is("reading to settle against Foundry: hurt while dying, wounded isn't added again", st.dying[0], 3);
  /* 40 damage in one blow to someone with 20 maximum HP: dead at once; 39 is not */
  is("massive damage", [massive(39, 20), massive(40, 20)], [false, true]); hurt(1, 40, false, 2); is("one massive blow", [st.dead[1], st.up[0]], [1, 0]); }
/* a nonlethal attack to 0 HP: unconscious, not dying */
{ const a = hero("A", "front-liner"), m = cardOf(npc("M", {}, [melee("Fist", 5, "1d4", "bludgeoning", ["nonlethal"])])); begin(field([a, m], [[0, 0], [1, 0]])); st.order.set([0, 1]); st.cur = 1; hurt(0, 20, false, 1, true); is("nonlethal", [st.hp[0], st.out[0], st.dying[0]], [0, 1, 0]); }

/* 9. Flanking gives off-guard. Foe at [5, 5], friends at [4, 5] and [6, 5]: opposite sides, AC 15 - 2 = 13 for a melee Strike. At [4, 5] and [5, 4]: not opposite, 15. A ranged Strike gets nothing
   from a flank. A prone foe is off-guard to all: 13, and once only when flanked as well. A friend who is down flanks with no one. */
{ const a = hero("A", "front-liner"), bow = hero("B", "caster", { strikes: [{ name: "Bow", bonus: 7, damage: "1d6", type: "piercing", traits: ["range-increment-60"] }] }), foe = cardOf(npc("M", { ac: 15 }, [melee("Bite", 5, "1d6", "piercing")]));
  const ac = (at, t = 2, who = [a, a, foe], i = 0) => { begin(field(who, at)); attackNumbers(i, who[i].strikes[0], t, ...at[i], 0); return atk.ac; };
  is("flanked", ac([[4, 5], [6, 5], [5, 5]]), 13); is("not opposite", ac([[4, 5], [5, 4], [5, 5]]), 15); is("across the corners", ac([[4, 4], [6, 6], [5, 5]]), 13); is("a bow gets no flank", ac([[4, 5], [6, 5], [5, 5]], 2, [bow, a, foe]), 15); is("a friend with only a bow doesn't flank", ac([[4, 5], [6, 5], [5, 5]], 2, [a, bow, foe]), 15);
  begin(field([a, a, foe], [[4, 5], [6, 5], [5, 5]])); st.prone[2] = 1; attackNumbers(0, a.strikes[0], 2, 4, 5, 1); is("prone and flanked is -2 once; the second attack is at 9 - 5", [atk.ac, atk.bonus], [13, 4]); st.prone[2] = 0; st.out[1] = 1; is("a fallen friend doesn't flank", flanks(0, 4, 5, 2), false);
  /* prone attacker: -2: 9 - 2 = 7 */
  st.prone[0] = 1; attackNumbers(0, a.strikes[0], 2, 4, 5, 0); is("Striking while prone", atk.bonus, 7); }

/* 10. A whole fight with every die given. Fighter (Perception +0, AC 18, 20 HP) at [5, 5], a monster (Perception +0, AC 15, 20 HP, Bite +7 1d6+2, agile) at [7, 5].
   d20s in the order they are asked for: initiative Fighter 15, monster 10. The Fighter goes first. It Steps to [6, 5], one action, and Strikes twice.
     Strike 1: 10 + 9 = 19 against 15: a hit. Damage face 5 + 4 = 9: 20 -> 11.
     Strike 2: 10 + 9 - 5 = 14 against 15: a miss.
   The monster Strikes three times: 11 + 7 = 18 against 18: a hit, 3 + 2 = 5: 20 -> 15. Second, agile, 11 + 7 - 4 = 14: a miss. Third: natural 20 + 7 - 8 = 19, a success made critical: (6 + 2) x 2 = 16: 15 -> 0, dying 2.
   No hero is up: the monsters win in round 1 after two turns. */
{ const set = field([hero("Fighter", "front-liner"), cardOf(npc("Beast", { ac: 15 }, [melee("Bite", 7, "1d6+2", "piercing", ["agile"])]))], [[5, 5], [7, 5]]), rec = [], r = playFight(set, { think, rec, faces: [15, 10, 10, 10, 11, 11, 20], damageFaces: [5, 3, 6] });
  is("a fight with forced dice", [r.won, r.rounds, r.turns, r.broke, r.ranDry, st.hp[0], st.hp[1], st.dying[0]], ["monsters", 1, 2, null, false, 0, 11, 2]);
  is("and its record in words", rec.slice(3, 9), ["Fighter (E1)'s turn (20 of 20 HP, at [5, 5]).", "  Fighter (E1) Steps 5 ft from [5, 5] to [6, 5].", "  Fighter (E1) Strikes with Sword at Beast (M1): rolls 10 + 9 = 19 against AC 15: hit.", "    9 damage: Beast (M1) 20 -> 11 HP.", "  Fighter (E1) Strikes with Sword at Beast (M1): rolls 10 + 4 = 14 against AC 15 (attack penalty -5): miss.", "Beast (M1)'s turn (11 of 20 HP, at [7, 5])."]);
  is("a short queue of faces is owned up to", playFight(set, { think, faces: [15, 10] }).ranDry, true); }
/* Knockdown after a hit, by an animal. Wolf-like: Bite +9, Athletics +6, against Reflex +5 (DC 15). Initiative beast 15, hero 5. Bite 10 + 9 = 19 against 18 hits, 1 + 2 = 3: 20 -> 17. Trip 9 + 6 = 15: a success: prone.
   Second Bite at -5 (one attack made; the Trip doesn't count): 8 + 9 - 5 = 12 against 18 - 2 = 16: a miss. */
{ const beast = cardOf(npc("Beast", { int: -4, ath: 6 }, [melee("Bite", 9, "1d6+2", "piercing", [], ["knockdown"])])), rec = [], set = field([hero("Fighter", "front-liner"), beast], [[5, 5], [6, 5]]); playFight(set, { think, rec, rounds: 1, faces: [5, 15, 10, 9, 8, 2, 2, 2], damageFaces: [1] });
  is("Knockdown", rec.slice(3, 8).map(s => s.trim()), ["Beast (M1)'s turn (20 of 20 HP, at [6, 5]).", "Beast (M1) Strikes with Bite at Fighter (E1): rolls 10 + 9 = 19 against AC 18: hit.", "3 damage: Fighter (E1) 20 -> 17 HP.", "Beast (M1) tries to knock Fighter (E1) down: rolls 9 + 6 = 15 against Reflex DC 15: success, prone.", "Beast (M1) Strikes with Bite at Fighter (E1): rolls 8 + 4 = 12 against AC 16 (attack penalty -5; target off-guard: prone): miss."]);
  is("too big to Trip", [canTrip(2, 3), canTrip(2, 4)], [true, false]); }

/* 11. The two rulers of the map agree with the module's own code: the cheapest way (findRoute) and line of effect (effectBetween), on made maps with creatures of two sizes in the way. */
{ let ways = 0, offW = 0, lines = 0, offL = 0; const dice = new Dice(7), small = hero("A", "front-liner"), big = cardOf(npc("Big", { size: "lg" }, [melee("Fist", 5, "1d6", "bludgeoning")])), one = cardOf(npc("M", {}, [melee("Fist", 5, "1d6", "bludgeoning")]));
  for (let k = 0; k < 90; k++) { const map = makeMap(KINDS[k % 3], dice, 2), cards = [small, big, one, small], at = [], used = new Set();
    for (const c of cards) { let x, y; do { x = dice.int(W - 1); y = dice.int(H - 1); } while ([0, 1].slice(0, c.side).some(j => [0, 1].slice(0, c.side).some(i => map.cells[(y + j) * W + x + i] >= TRUNK || used.has((y + j) * W + x + i)))); for (let j = 0; j < c.side; j++) for (let i = 0; i < c.side; i++) used.add((y + j) * W + x + i); at.push([x, y]); }
    begin({ ...field(cards, at, map.cells) }); const segs = wallSegments(st.cells);
    for (const i of [0, 1]) for (const par of [0, 1]) { flood(i, st.x[i], st.y[i], par, 400);
      const world = { cols: W, rows: H, terrain: (x, y) => st.cells[y * W + x] === HARD ? 1 : 0, blocked: (x, y) => st.cells[y * W + x] >= TRUNK, creature: (x, y) => { const o = st.occ[y * W + x]; return o < 0 || o === i ? null : st.side[o] === st.side[i] ? "ally" : "enemy"; },
        wall: (a, b) => { if (a[0] === b[0] || a[1] === b[1]) return false; for (let v = 0; v < st.sz[i]; v++) for (let u = 0; u < st.sz[i]; u++) if (st.cells[(a[1] + v) * W + b[0] + u] === SOLID || st.cells[(b[1] + v) * W + a[0] + u] === SOLID) return true; return false; } };
      for (let t = 0; t < 6; t++) { const x = dice.int(W), y = dice.int(H); if (!standable(i, x, y) || (x === st.x[i] && y === st.y[i])) continue; const mine = Math.min(dist[(y * W + x) * 2], dist[(y * W + x) * 2 + 1]), r = findRoute({ from: [st.x[i], st.y[i]], to: [x, y], size: st.sz[i], budget: 400, odd: par === 1 }, world); ways++; if (r.ok ? r.cost !== mine * 5 : mine !== 32767) offW++; } }
    if (st.solid) for (let t = 0; t < 60; t++) { const a = 1 + dice.int(2), b = 1 + dice.int(2), ax = dice.int(W - 1), ay = dice.int(H - 1), bx = dice.int(W - 1), by = dice.int(H - 1); if (gapFt(ax, ay, a, bx, by, b) === 0) continue; const inside = (x, y, n) => { for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) if (st.cells[v * W + u] === SOLID) return true; return false; }; if (inside(ax, ay, a) || inside(bx, by, b)) continue; lines++; if (loe(ax, ay, a, bx, by, b) !== effectBetween([ax, ay], a, [bx, by], b, segs)) offL++; } }
  is(`cheapest ways agree with findRoute (${ways} of them, over 400)`, [offW, ways > 400], [0, true]); is(`line of effect agrees with effectBetween (${lines} lines, over 400)`, [offL, lines > 400], [0, true]); }

/* 12. The referee catches what it is there for: each fault put in by hand. */
{ const a = hero("A", "front-liner"), m = cardOf(npc("M", {}, [melee("Bite", 5, "1d6", "piercing")])), lay = () => { begin(field([a, a, m], [[0, 0], [5, 5], [1, 0]])); st.budget = 3; st.left = 1; }, after = f => { lay(); f(); return refereeState(st, 0); };
  is("nothing wrong", after(() => {}), null); is("two in a square", after(() => { st.x[1] = 0; st.y[1] = 0; }), "two creatures share a square"); is("HP over its most", after(() => { st.hp[1] = 21; }), "HP out of bounds (21 of 20)"); is("a fourth action", after(() => { st.left = -1; }), "more actions than it has (4 of 3)");
  is("in a wall", after(() => { st.cells[5 * W + 5] = SOLID; }), "a creature stands in something solid"); lay(); st.out[0] = 1; is("the unconscious don't act", refereeAct(st, 0), "an unconscious creature acted"); lay(); st.dead[0] = 1; is("nor the dead", refereeAct(st, 0), "a dead creature acted");
  /* a mind that asks for a Strike out of reach is stopped, not obeyed */
  is("an illegal choice stops the fight", playFight(field([a, m], [[0, 0], [9, 9]]), { think: () => put(DO.STRIKE, 0, 1), faces: [20, 1] }).broke, "the mind chose a strike the rules don't allow");
  /* a move through a foe, handed over as a way: from [0, 0] over [1, 0] to [2, 0] */
  begin(field([a, m], [[0, 0], [1, 0]])); clearPlan(); is("no way through a foe", stepCost(0, 0, 0, 1, 0, 0), 0); }
/* a way longer than one Speed is cut into moves of at most 25 ft: 8 squares straight is 25 and 15 */
{ solo(); const goal = [8, 0]; flood(0, 0, 0, 0, 400); clearPlan(); putWay(0, (goal[1] * W + goal[0]) * 2, 3); is("two Strides", [st.pn, st.pa[0], st.pa[1]], [2, 5, 8]); is("goals", GOAL.REACH, 1); }
/* 14. Fallen creatures ("Moving Through a Creature's Space", "Prone and Incapacitated Creatures"): one may share the space of an unconscious or dead creature of its own size or smaller, friend or
   foe; never end where someone awake is; go through a friend awake or not. In a row one square wide, 8 long: X at [0, 0], a hero (Medium) at [2, 0]. */
const row = () => { const c = bare().fill(SOLID); for (let x = 0; x < 8; x++) c[x] = 0; return c; }, foeOf = size => cardOf(npc("M", { size }, [melee("Bite", 5, "1d6", "piercing")]));
const wall2 = () => { const c = bare().fill(SOLID); for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) c[y * W + x] = 0; return c; };
const falls = (t, by) => { st.order.set([0, 1, 2]); st.cur = by; hurt(t, 20, false, by); };
group("fallen creatures", () => {
  const a = hero("A", "front-liner"), at = [[0, 0], [2, 0]], ends = (who, cells) => { begin(field([who, a, a], [...at, [7, 0]], cells)); falls(1, 0); return [stepCost(0, 1, 0, 2, 0, 0) > 0, standable(0, 2, 0)]; };
  is("a Medium foe walks over a fallen Medium hero and may stop there", ends(foeOf("med"), row()), [true, true]); is("a Small foe does neither", ends(foeOf("sm"), row()), [false, false]); is("a Large foe does both", ends(foeOf("lg"), wall2()), [true, true]);
  is("a friend does both", ends(a, row()), [true, true]);
  /* awake: a friend goes through and doesn't stop, a foe does neither */
  begin(field([a, a, foeOf("med")], [...at, [7, 0]], row())); is("through a friend, not into", [stepCost(0, 1, 0, 2, 0, 0) > 0, standable(0, 2, 0)], [true, false]); is("a foe's square: neither", [stepCost(2, 3, 0, 2, 0, 0) > 0, standable(2, 2, 0)], [false, false]);
  /* and played: beyond the fallen friend in a passage one square wide stands the foe, at [4, 0]. From [0, 0] the nearest square in reach of it is [3, 0]: one Stride of 15 ft over the body, then Strikes */
  const b = hero("B", "front-liner"), rec = [], set = field([a, b, foeOf("med")], [[0, 0], [2, 0], [4, 0]], row()), wasBegin = (i => { let first = true; return () => { if (first) { first = false; falls(1, 2); st.order.set([0, 1, 2]); st.cur = 0; } think(i); }; })(0);
  playFight(set, { think: i => i === 0 ? wasBegin() : think(i), rec, rounds: 1, faces: [20, 1, 2, 2, 2, 2] }); is("over a body in a passage", rec.some(s => s.includes("A (E1) Strides 15 ft from [0, 0] to [3, 0]")), true);
});
group("standing up with someone on top", () => {
  /* A falls at [2, 0]; M (Medium) walks onto it; A is healed: awake, prone, both in [2, 0], which the referee allows. "A prone creature can't stand up while someone else occupies its space, but it can Crawl":
     A Crawls 5 ft, still prone, and Stands there */
  const a = hero("A", "front-liner"), m = foeOf("med"); const said = []; let step = 0;
  const lay = () => { begin(field([a, a, m], [[2, 0], [7, 0], [1, 0]])); falls(0, 2); };
  lay(); clearPlan(); flood(2, 1, 0, 0, 1); putWay(2, (0 * W + 2) * 2, 1); is("a Step onto the body", [st.pk[0], st.pa[0], st.pb[0]], [DO.STEP, 2, 0]);
  const rec = [], set = field([a, a, m], [[2, 0], [7, 0], [1, 0]]);
  /* M goes first (20), then A (10), then B (5). M's turn: A drops, M Steps onto it. B's turn: A is healed. Round 2, A's turn */
  playFight(set, { rounds: 2, rec, faces: [10, 5, 20], think: i => { if (st.round === 2) { if (i === 0 && !step++) said.push(engine.canStand(0)); if (i === 0) think(0); return; }
    if (i === 2) { hurt(0, 20, false, 2); flood(2, 1, 0, 0, 1); putWay(2, 2 * 2, 1); } if (i === 1) { mend(0, 5); said.push(refereeState(st, 1)); } } });
  is("shared by one that woke there: allowed, and it can't stand", said, [null, false]);
  is("it Crawls out and Stands", rec.filter(s => /Crawls|Stands/.test(s)).map(s => s.trim().split(" from")[0]), ["A (E1) Crawls 5 ft", "A (E1) Stands up."]);
  /* a second one awake in a square is still a fault: B, never fallen, put on A by hand */
  begin(field([a, a, m], [[2, 0], [7, 0], [1, 0]])); st.budget = 3; st.left = 1; st.x[1] = 2; is("two awake in a square is a fault", refereeState(st, 0), "two creatures share a square");
  /* and so is a Small one on a fallen Medium one */
  begin(field([a, a, foeOf("sm")], [[2, 0], [7, 0], [1, 0]])); st.budget = 3; st.left = 1; falls(0, 2); is("a fallen one alone is fine", refereeState(st, 2), null); st.x[2] = 2; is("a Small one on a Medium one is a fault", refereeState(st, 2), "two creatures share a square");
});

/* the budget: Moderate is 80 for four, 60 for three, 100 for five */
is("budgets", [3, 4, 5].map(n => budgetFor(n)), [60, 80, 100]);

/* 15. "Cover": a line from middle to middle; +2 AC through something that blocks (touching it is enough; within the attacker's reach it has to cross the inside: review round 2, finding 4). A creature in the way: lesser cover, +1
   ("Cover"), through its inside. This test first said "none by default": that came from reading one recorded fight, not from the rule, and eight fights overturned it (2026-12-25). `creatureCover: false` still leaves it out. AC 15 foe at [4, 0], attacker at [0, 0], the line along y = .5 */
group("cover", () => {
  const a = hero("A", "front-liner", { strikes: [{ name: "Bow", bonus: 7, damage: "1d6", type: "piercing", traits: ["range-increment-60"] }] }), foe = cardOf(npc("M", { ac: 15 }, [melee("Bite", 5, "1d6", "piercing")])), big = size => cardOf(npc("Big", { size }, [melee("Fist", 5, "1d6", "bludgeoning")]));
  let on, by = a; const ac = (f, extra = null, cells = {}, to = [4, 0], from = [0, 0]) => { const c = bare(); for (const [q, v] of Object.entries(cells)) c[q] = v; begin(field([by, f, ...(extra ? [extra[0]] : [])], [from, to, ...(extra ? [extra[1]] : [])], c), { creatureCover: on }); extra?.[2]?.(); attackNumbers(0, by.strikes[0], 1, ...from, 0); return atk.ac; };
  /* with nothing said about it: a friend 15 + 1, a foe 15 + 1, a Huge one (two sizes bigger than both) 15 + 2. Left out: 15 each */
  const three = () => [ac(foe, [a, [2, 0]]), ac(foe, [foe, [2, 0]]), ac(foe, [big("huge"), [2, 0]], {}, [8, 0])]; is("by default a creature in the way gives cover", three(), [16, 16, 17]); on = false; is("and left out when asked: 15 each", three(), [15, 15, 15]); on = undefined;
  is("nothing between: 15", ac(foe), 15); is("a friend between: lesser, 16", ac(foe, [a, [2, 0]]), 16); is("a foe between: 16 too", ac(foe, [foe, [2, 0]]), 16); is("a trunk between: standard, 17", ac(foe, null, { 2: TRUNK }), 17); is("a trunk and a friend: the better one only, 17", ac(foe, [a, [3, 0]], { 2: TRUNK }), 17);
  is("a friend one row off the line: 15", ac(foe, [a, [2, 1]]), 15); is("one lying there gives none: 15", ac(foe, [a, [2, 0], () => { st.out[2] = 1; }]), 15);
  /* to [1, 1] the line goes from (.5, .5) to (1.5, 1.5) over the corner (1, 1), which [1, 0] shares: a trunk there is grazed (17), a creature there is not passed through (15) */
  /* next to each other a grazed corner gives nothing: 15. Three squares off on the same diagonal ([3, 3], 20 ft) the graze counts: 17. With a 10-foot glaive [2, 2] is in reach: 15; but a trunk at [1, 0] on the straight line to [2, 0] is crossed: 17 */
  is("a trunk's corner, next to each other: 15", ac(foe, null, { 1: TRUNK }, [1, 1]), 15); is("and farther off: 17", ac(foe, null, { 1: TRUNK }, [3, 3]), 17);
  by = hero("G", "front-liner", { strikes: [{ name: "Glaive", bonus: 9, damage: "1d8+4", type: "slashing", traits: ["reach"] }] }); is("in a glaive's reach, grazed and crossed", [ac(foe, null, { 1: TRUNK }, [2, 2]), ac(foe, null, { 1: TRUNK }, [2, 0])], [15, 17]); by = a;
  { const w = {}; w[1] = SOLID; is("a wall's corner between two in reach: 15", ac(foe, null, w, [1, 1]), 15); }
  is("past a creature's corner: 15", ac(foe, [a, [1, 0]], {}, [1, 1]), 15);
  /* a wall's square at [2, 0], foe at [4, 1]: middle to middle rises 1 in 4, so at x = 2 it is at y = .875, inside the wall; a line from (.8, .8) to (4.8, 1.8) is at 1.1 there, clear: a shot, with standard cover */
  is("half behind a wall: a shot is open, at 17", [ac(foe, null, { 2: SOLID }, [4, 1]), engine.canHit(0, a.strikes[0], 1, 0, 0)], [17, true]);
  /* bigger creatures between two Medium ones: Large (one size bigger) lesser, Huge (two) standard. They stand at [2, 0] */
  is("a Large one between: 16; a Huge one: 17", [ac(foe, [big("lg"), [2, 0]], {}, [8, 0]), ac(foe, [big("huge"), [2, 0]], {}, [8, 0])], [16, 17]);
  /* cover and off-guard both count: prone foe behind a friend: 15 - 2 + 1 = 14 */
  begin(field([a, foe, a], [[0, 0], [4, 0], [2, 0]]), { creatureCover: true }); st.prone[1] = 1; attackNumbers(0, a.strikes[0], 1, 0, 0, 0); is("off-guard behind a friend: 14", atk.ac, 14);
});

/* 16. The critical Trip: "1d6 bludgeoning damage", so resistance 3 to bludgeoning takes 3 off. Trip 20 (natural) + 6 = 26 against Reflex DC 15: 11 over: critical. Bite 10 + 9 = 19 against 18: 1 + 2 = 3 piercing. Trip face 5: 5 - 3 = 2. 20 - 3 - 2 = 15.
   And with immunity to bludgeoning: 17. */
group("a critical Trip's damage", () => {
  const beast = cardOf(npc("Beast", { int: -4, ath: 6 }, [melee("Bite", 9, "1d6+2", "piercing", [], ["knockdown"])]));
  const left = iwr => { const h = { ...hero("Fighter", "front-liner"), iwr: readIwr(iwr) }; let asked = 0; playFight(field([h, beast], [[5, 5], [6, 5]]), { think: i => { if (i === 1 && !asked++) { put(DO.STRIKE, 0, 0); put(DO.KNOCKDOWN, 0, 0); } }, rounds: 1, faces: [5, 15, 10, 20], damageFaces: [1, 5] }); return st.hp[0]; };
  is("goes through resistance and immunity", [left({}), left({ resistances: [{ type: "bludgeoning", value: 3 }] }), left({ immunities: [{ type: "bludgeoning" }] })], [12, 15, 17]);
});

/* 17. What a card says of what it can't read. */
const action = (name, text = "", kind = "passive") => ({ type: "action", name, system: { actionType: { value: kind }, actions: { value: null }, description: { value: `<p>${text}</p>` } } }), power = (c, name) => { const p = c.powers.find(x => x.name === name) ?? c.spells.find(x => x.name === name); return p ? [p.verdict, p.why] : null; };
group("card verdicts", () => {
  const ruled = melee("Maul", 5, "1d12", "bludgeoning"); ruled.system.rules = [{ key: "DamageDice" }, { key: "RollOption" }, { key: "DamageDice" }]; is("a Strike with rule elements is part played, each kind named", power(cardOf(npc("X", {}, [ruled])), "Maul"), ["part", "not played: rule element DamageDice, rule element RollOption"]);
  is("Knockdown no Strike lists", power(cardOf(npc("X", {}, [action("Knockdown", "", "action"), melee("Claw", 5, "1d6", "slashing")])), "Knockdown"), ["not", "none of its Strikes lists it"]); is("Grab no Strike lists", power(cardOf(npc("X", {}, [action("Grab", "", "action"), melee("Claw", 5, "1d6", "slashing")])), "Grab"), ["not", "none of its Strikes lists it"]);
  is("Knockdown a Strike lists", power(cardOf(npc("X", {}, [action("Knockdown", "", "action"), melee("Claw", 5, "1d6", "slashing", [], ["knockdown"])])), "Knockdown")[0], "played");
  /* weaponType "ranged" and no range anywhere: not a melee Strike; with `range` data, that range: increment 40 (240 at most), or a plain 30 */
  const shot = (range, type = "ranged") => { const m = melee("Spit", 5, "1d6", "acid", ["acid"]); m.system.weaponType = { value: type }; if (range) m.system.range = range; return cardOf(npc("X", {}, [m, melee("Fist", 5, "1d4", "bludgeoning")])); };
  is("a ranged Strike without a range isn't played as melee", [shot().strikes.map(s => s.name), power(shot(), "Spit")], [["Fist"], ["not", "not played: a ranged attack with no range in the data"]]);
  is("a range given as data", [{ increment: 40, max: null }, { increment: null, max: 30 }].map(g => { const s = shot(g).strikes[0]; return [s.ranged, s.inc, s.max]; }), [[true, 40, 240], [true, 0, 30]]);
  const healing = cardOf((() => { const n = npc("X", {}, [melee("Claw", 5, "1d6", "slashing")]); n.system.attributes.hp.details = "regeneration 10 (deactivated by fire), void healing"; return n; })()); is("healing noted beside the HP", ["Regeneration", "Fast healing", "Void healing"].map(k => power(healing, k)?.[0] ?? null), ["not", null, "not"]);
  is("Sneak Attack, however it is worded", ["The cat deals 1d6 extra precision damage to creatures that are Off-Guard.", "The spy deals an extra 2d6 precision damage to Off-Guard creatures.", "The dragon's Strikes deal an additional 3d6 precision damage to Off-Guard targets.", "It deals an extra 1d6 damage to Off-Guard creatures.", "It deals an additional 1d4 precision damage to offguard creatures."].map(t => cardOf(npc("X", {}, [action("Sneak Attack", t)])).sneak), [[1, 6], [2, 6], [3, 6], [1, 6], [1, 4]]);
  is("Sneak Attack with more after a Feint is part played", power(cardOf(npc("X", {}, [action("Sneak Attack", "It deals an extra 1d6 precision damage to Off-Guard creatures. This increases to 2d6 against creatures off-guard due to its Feint.")])), "Sneak Attack")[0], "part");
  /* only a reach-0 Strike in melee: it would have to share its target's square, so it isn't fielded, whether it also shoots or not */
  const zero = melee("Jaws", 5, "1d4", "piercing", ["reach-0"]), ray = melee("Ray", 5, "1d4", "fire", ["range-30"]); is("reach 0 is fielded now (tier 3; it wasn't before)", [cardOf(npc("X", {}, [zero])).unfit !== null, cardOf(npc("X", {}, [zero, ray])).unfit !== null, cardOf(npc("X", {}, [ray])).unfit, cardOf(npc("X", {}, [zero, melee("Claw", 5, "1d4", "slashing")])).unfit, cardOf(npc("X", {}, [])).unfit !== null], [false, false, null, null, true]);
});
/* "Precision" immunity: Sneak Attack's dice are left out. Prone target (off-guard, AC 15 - 2 = 13): 10 + 9 = 19 hits; 1d8+4 with a 3 is 7; the 1d6 (a 5) makes 12. HP 20: 8 left, or 13 with the immunity. */
group("Sneak Attack", () => { const rogue = hero("R", "front-liner", { sneak: [1, 6] }), after = imm => { let asked = 0; playFight(field([rogue, cardOf(npc("M", { imm }, [melee("Bite", 5, "1d6", "piercing")]))], [[0, 0], [1, 0]]), { think: i => { if (i === 0 && !asked++) { st.prone[1] = 1; put(DO.STRIKE, 0, 1); } }, rounds: 1, faces: [20, 1, 10], damageFaces: [3, 5] }); return st.hp[1]; }; is("and immunity to precision", [after([]), after([{ type: "precision" }])], [8, 13]); });
/* "Thrown": two javelins, so two throws and no third, though it has the action. With no count in the data: part played, no limit. A dagger it also swings (one of them): once thrown it can't be swung */
group("thrown weapons run out", () => {
  const thrower = (q, more = []) => { const j = melee("Javelin", 5, "1d6", "piercing", ["thrown-30"]); j.system.weaponType = { value: "ranged" }; if (q !== null) j.flags = { pf2e: { linkedWeapon: "w1" } }; return cardOf(npc("T", {}, [j, ...more, ...(q === null ? [] : [{ _id: "w1", type: "weapon", name: "Javelin", system: { quantity: q } }])])); };
  const throws = c => { const rec = []; let asked = 0; const k = c.strikes.findIndex(s => s.ranged); playFight(field([hero("A", "front-liner"), c], [[0, 0], [4, 0]]), { think: i => { if (i === 1 && !asked++) for (let n = 0; n < 3; n++) put(DO.STRIKE, k, 0); }, rounds: 1, rec, faces: [1, 20, 2, 2, 2] }); return rec.filter(s => s.includes("Strikes with")).length; };
  is("two javelins, two throws", throws(thrower(2)), 2); is("no count in the data: no limit, and the card says so", [throws(thrower(null)), power(thrower(null), "Javelin")], [3, ["part", "not played: thrown without limit"]]); is("a counted one is played whole", power(thrower(2), "Javelin"), ["played", ""]);
  const sword = melee("Javelin", 5, "1d6", "piercing"); sword.flags = { pf2e: { linkedWeapon: "w1" } }; const c = thrower(1, [sword]); let asked = 0; const rec = [];
  playFight(field([hero("A", "front-liner"), c], [[0, 0], [1, 0]]), { think: i => { if (i === 1 && !asked++) { put(DO.STRIKE, c.strikes.findIndex(s => s.ranged), 0); put(DO.STRIKE, c.strikes.findIndex(s => !s.ranged), 0); } }, rounds: 1, rec, faces: [1, 20, 2, 2] }); is("thrown, it can't be swung", rec.filter(s => s.includes("Strikes with")).length, 1);
  begin(field([hero("A", "front-liner"), c], [[0, 0], [4, 0]])); st.left = st.budget = 3; clearPlan(); think(1); is("and the minds keep the last one in hand", st.pk[0], DO.STRIDE);
});

/* 18. The order of turns. "If your result is tied with a foe's, the foes go first": hero 10 + 0, monster 10 + 0: the monster has the first turn. */
group("initiative", () => {
  const a = hero("A", "front-liner"), m = foeOf("med"), rec = []; playFight(field([a, m], [[0, 0], [9, 9]]), { think: () => {}, rounds: 1, rec, faces: [10, 10] }); is("a tie goes to the foes", rec.filter(s => s.includes("'s turn")).map(s => s.slice(0, 6)), ["M (M1)", "A (E1)"]);
  /* "Knocked Out and Dying": moved to just before the turn it fell in. Order M, B, A; in M's turn (place 0) A falls: A, M, B, and M's turn is now place 1, so B is next and A's check waits for the next round */
  begin(field([a, a, m], [[0, 0], [5, 5], [1, 0]])); st.order.set([2, 1, 0]); st.cur = 0; hurt(0, 20, false, 2); is("falling, from behind", [[...st.order.subarray(0, 3)], st.cur], [[0, 2, 1], 1]);
  /* order A, B, M, A falls in M's turn: B, A, M */
  begin(field([a, a, m], [[0, 0], [5, 5], [1, 0]])); st.order.set([0, 1, 2]); st.cur = 2; hurt(0, 20, false, 2); is("falling, from before", [[...st.order.subarray(0, 3)], st.cur], [[1, 0, 2], 2]);
});
/* 19. "Recovery Checks" at dying 2 (DC 12): 20 is a success, a natural 20 makes it critical: 0. 12: 1. 11: 3. 2 is ten under: 4. A natural 1: critical failure already: 4. At dying 1 (DC 11) a 1 is ten under: 3.
   In play: knocked out by a critical hit (dying 2), then a 20: dying 0, wounded 1, and still out at 0 HP. And then a 1 instead: dead. */
group("recovery checks", () => {
  is("each result at dying 2", [20, 12, 11, 2, 1].map(f => recovery(2, f)), [0, 1, 3, 4, 4]); is("a natural 1 at dying 1", recovery(1, 1), 3);
  const a = hero("A", "front-liner"), m = foeOf("med"), run = f => { let once = 0; playFight(field([a, a, m], [[0, 0], [5, 5], [1, 0]]), { rounds: 2, faces: [10, 5, 20, f], think: i => { if (i === 2 && !once++) hurt(0, 20, true, 2); } }); return [st.dying[0], st.wounded[0], st.out[0], st.dead[0], st.hp[0]]; };
  is("a natural 20 in play", run(20), [0, 1, 1, 0, 0]); is("a natural 1 in play", run(1), [4, 0, 1, 1, 0]);
});
/* 20. "Step": not into difficult terrain, and 5 feet only, so not the second diagonal of the turn. */
group("Step", () => {
  const a = hero("A", "front-liner"), m = foeOf("med"), step = (from, to) => { put(DO.STEP, ...to); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = from[1] * W + from[0]; st.path[st.pathN++] = to[1] * W + to[0]; };
  const c = bare(); c[1] = HARD; is("into difficult ground: refused", playFight(field([a, m], [[0, 0], [9, 9]], c), { think: i => { if (i === 0) step([0, 0], [1, 0]); }, rounds: 1, faces: [20, 1] }).broke, "the mind chose a step the rules don't allow");
  let asked = 0; playFight(field([a, m], [[0, 0], [9, 9]]), { think: i => { if (i === 0 && !asked++) { step([0, 0], [1, 1]); step([1, 1], [2, 2]); } }, rounds: 1, faces: [20, 1] }); is("a second diagonal: only the first is made", [st.x[0], st.y[0], asked], [1, 1, 2]);
  asked = 0; playFight(field([a, m], [[0, 0], [9, 9]]), { think: i => { if (i === 0 && !asked++) { step([0, 0], [1, 1]); step([1, 1], [2, 1]); } }, rounds: 1, faces: [20, 1] }); is("a diagonal, then straight: both", [st.x[0], st.y[0]], [2, 1]);
});
/* 21. More flanking. A dying hero (AC 18) between two foes: off-guard -2 (once) and unconscious -4: 12, the same for one alone. A Large foe on [5..6, 5..6]: from [4, 5] and [7, 6] the line enters its left side
   and leaves its right: flanked. From [4, 5] and [6, 4] it crosses the left side and the top: not opposite. */
group("flanking the fallen and the big", () => {
  const a = hero("A", "front-liner"), m = foeOf("med"), L = cardOf(npc("L", { size: "lg", ac: 15 }, [melee("Fist", 5, "1d6", "bludgeoning")]));
  begin(field([a, a, m, m], [[5, 5], [0, 0], [4, 5], [6, 5]])); st.order.set([0, 1, 2, 3]); st.cur = 2; hurt(0, 20, false, 2); attackNumbers(2, m.strikes[0], 0, 4, 5, 0); const both = atk.ac; st.x[3] = 12; attackNumbers(2, m.strikes[0], 0, 4, 5, 0); is("a dying hero", [both, atk.ac], [12, 12]);
  const ac = second => { begin(field([a, a, L], [[4, 5], second, [5, 5]])); attackNumbers(0, a.strikes[0], 2, 4, 5, 0); return atk.ac; }; is("a Large foe, opposite and not", [ac([7, 6]), ac([6, 4])], [13, 15]);
  /* reach 10 over two diagonals: 5 + 10 = 15, but "you can reach 2 squares diagonally". Three: 20, no. Reach 5 over two: no */
  const long = hero("G", "front-liner", { strikes: [{ name: "Glaive", bonus: 9, damage: "1d8+4", type: "slashing", traits: ["reach"] }] }), hits = (h, x) => { begin(field([h, m], [[0, 0], [x, x]])); return engine.canHit(0, h.strikes[0], 1, 0, 0); }; is("10-foot reach on a diagonal", [hits(long, 2), hits(long, 3), hits(a, 2)], [true, false, false]);
  /* a friend two squares behind it flanks with a glaive, not with a sword */
  const fl = f => { begin(field([a, f, m], [[6, 5], [3, 5], [5, 5]])); return flanks(0, 6, 5, 2); }; is("flanking with reach", [fl(long), fl(a)], [true, false]);
});
/* 22. "Reload 1": Strike, reload, Strike is the whole turn, the second at -5; and an empty crossbow can't shoot. */
group("reload", () => {
  const bow = cardOf(npc("X", {}, [melee("Crossbow", 5, "1d8", "piercing", ["range-increment-120", "reload-1"])])), a = hero("A", "front-liner"), rec = []; playFight(field([a, bow], [[0, 0], [9, 0]]), { think: i => { if (i === 1) think(1); }, rounds: 1, rec, faces: [1, 20, 2, 2] });
  is("Strike, reload, Strike", rec.filter(s => s.startsWith("  X")).map(s => /reloads|attack penalty -5|Strikes/.exec(s.replace(/Strikes(?=.*penalty -5)/, ""))[0]), ["Strikes", "reloads", "attack penalty -5"]);
  let asked = 0; const two = []; playFight(field([a, bow], [[0, 0], [9, 0]]), { think: i => { if (i === 1 && !asked++) { put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); } }, rounds: 1, rec: two, faces: [1, 20, 2, 2] }); is("empty: one shot only", two.filter(s => s.includes("Strikes with")).length, 1);
});
/* 23. "Pack Attack": 1d4 more to a creature in reach of at least two of its allies. 15 + 9 = 24 against 18: a hit. 1d6+2 with a 3: 5; the d4 a 2: 7. HP 20: 13 with two allies beside the hero, 15 with one. */
group("Pack Attack", () => {
  const wolf = cardOf(npc("Wolf", { int: -4 }, [melee("Jaws", 9, "1d6+2", "piercing"), action("Pack Attack", "The wolf's Strikes deal 1d4 extra damage to creatures within the reach of at least two of the wolf's allies.")])), a = hero("A", "front-liner");
  const left = third => { let asked = 0; playFight(field([a, wolf, wolf, wolf], [[5, 5], [4, 5], [5, 4], third]), { think: i => { if (i === 1 && !asked++) put(DO.STRIKE, 0, 0); }, rounds: 1, faces: [1, 20, 10, 5, 15], damageFaces: [3, 2] }); return st.hp[0]; }; is("two allies, and one", [left([4, 4]), left([12, 12])], [13, 15]);
});

/* 24. The plain minds. Speed 25 everywhere. A plan is told as [kind, x or Strike, y or target]. */
group("the minds", () => {
  const F = hero("F", "front-liner"), R = hero("R", "skirmisher", { strikes: [{ name: "Shortsword", bonus: 7, damage: "1d6+4", type: "piercing", traits: ["agile"] }] }), C = hero("C", "healer", { heal: { n: 1, d: 8, flat: 8, uses: 3, range: 30 } }), Z = hero("Z", "caster", { strikes: [{ name: "Darts", bonus: 7, damage: "3d4", type: "piercing", traits: ["range-60"], actions: 2 }] });
  const kind = int => cardOf(npc("M", { int }, [melee("Bite", 5, "1d6", "piercing")])), M = kind(0), beast = kind(-4), husk = cardOf(npc("H", { int: -5, traits: ["mindless"] }, [melee("Fist", 5, "1d6", "bludgeoning")]));
  const plan = (cards, at, i, f = null, left = 3) => { begin(field(cards, at)); st.budget = 3; st.left = left; st.order.set(cards.map((_, k) => k)); f?.(); clearPlan(); think(i); return Array.from({ length: st.pn }, (_, k) => [st.pk[k], st.pa[k], st.pb[k]]); }, kinds = p => p.map(s => s[0]);
  /* foe 14 squares of walking away (70 ft, three Strides): one Stride only. 8 squares (two Strides): go, and one Strike */
  is("a front-liner too far to Strike takes one Stride", plan([F, M], [[0, 5], [15, 5]], 0), [[DO.STRIDE, 5, 5]]); is("two Strides and a Strike", kinds(plan([F, M], [[0, 5], [9, 5]], 0)), [DO.STRIDE, DO.STRIDE, DO.STRIKE]);
  /* front-liner 45 ft from the foe at [9, 5]: the skirmisher may come to 45 - 25 = 20 ft of it, x = 5: 20 ft of walking from [1, 5] */
  is("a skirmisher stays within a Stride of the front", plan([F, R, M], [[0, 5], [1, 5], [9, 5]], 1), [[DO.STRIDE, 5, 5]]); is("and goes in when the front is there", kinds(plan([F, R, M], [[8, 5], [4, 5], [9, 5]], 1)).includes(DO.STRIKE), true);
  /* a foe already in its reach: it fights, however far the front is */
  is("a skirmisher with a foe in reach Strikes", kinds(plan([F, R, M], [[0, 5], [8, 5], [9, 5]], 1)), [DO.STRIKE, DO.STRIKE, DO.STRIKE]);
  /* front-liner at [5, 5], 20 ft from the foe: healer and caster come no nearer than 25 ft: x = 4 */
  is("a healer follows behind", plan([F, C, M], [[5, 5], [1, 5], [9, 5]], 1), [[DO.STRIDE, 4, 5]]); is("a healer level with the front stays", plan([F, C, M], [[0, 5], [0, 6], [9, 5]], 1), []);
  /* foe 75 ft from the front-liner at [5, 5]: the caster stops at 80 ft, x = 4, too far for a 60-ft spell */
  is("a caster follows behind", plan([F, Z, M], [[5, 5], [0, 5], [20, 5]], 1), [[DO.STRIDE, 4, 5]]);
  /* friend at [6, 4], foe at [5, 5], itself at [4, 5]: [4, 6] is opposite the friend, one Step away. Step and two Strikes, not three Strikes; a Mindless one just Strikes; with no friend there is nothing better than the third */
  const flank = [[4, 5], [6, 4], [5, 5]]; is("a Step to flank before a third Strike", plan([F, F, M], flank, 0), [[DO.STEP, 4, 6], [DO.STRIKE, 0, 2], [DO.STRIKE, 0, 2]]); is("nothing better: a third Strike", kinds(plan([F, M], [[4, 5], [5, 5]], 0)), [DO.STRIKE, DO.STRIKE, DO.STRIKE]);
  is("in place of a third Strike, asked again after two", plan([F, F, M], flank, 0, () => { st.attacks = 2; }, 1), [[DO.STEP, 4, 6]]);
  const foes = m => plan([F, m, m], [[5, 5], [4, 5], [6, 4]], 1); is("a cunning monster and an animal do the same, a mindless one doesn't", [kinds(foes(M)), kinds(foes(beast)), kinds(foes(husk))], [[DO.STEP, DO.STRIKE, DO.STRIKE], [DO.STEP, DO.STRIKE, DO.STRIKE], [DO.STRIKE, DO.STRIKE, DO.STRIKE]]);
  /* a fallen hero beside it at [4, 5], one standing 5 squares off at [10, 5]; itself at [5, 5] */
  const drop = () => { st.cur = 2; hurt(0, 20, false, 2); }, first = m => plan([F, F, m], [[4, 5], [10, 5], [5, 5]], 2, drop)[0]; is("the fallen: mindless and animal go on, others turn to who stands", [first(husk), first(beast), first(M)[0]], [[DO.STRIKE, 0, 0], [DO.STRIKE, 0, 0], DO.STRIDE]);
  is("as near: the one standing first", plan([F, F, husk], [[4, 5], [6, 5], [5, 5]], 2, drop)[0], [DO.STRIKE, 0, 1]);
  /* a cunning monster at [5, 5] between a hero with 1 HP left at [4, 5] and one at [6, 5]: a natural 20 + 5 = 25 against 18 is a hit, bettered to a critical one. The first hero falls, and the Strikes left turn to the other, never to the fallen */
  { const rec = [], set = field([F, F, M], [[4, 5], [6, 5], [5, 5]]); let first = true; playFight(set, { think: i => { if (i !== 2) return; if (first) { first = false; st.hp[0] = 1; } think(2); }, rounds: 1, rec, faces: [5, 4, 20, 20, 2, 2], damageFaces: [3] }); is("one that drops is left alone in the same turn too", rec.filter(s => s.includes("Strikes with")).map(s => /at (F \(E\d\))/.exec(s)[1]), ["F (E1)", "F (E2)", "F (E2)"]); }
  /* a blow at the fallen: 10 + 5 = 15 against 18 - 2 - 4 = 12: a hit: dying 1 -> 2 */
  let asked = 0; playFight(field([F, F, husk], [[4, 5], [10, 5], [5, 5]]), { think: i => { if (i === 2 && !asked++) { hurt(0, 20, false, 2); put(DO.STRIKE, 0, 0); } }, rounds: 1, faces: [5, 4, 20, 10], damageFaces: [3] }); is("a blow at the fallen", [st.dying[0], st.dead[0]], [2, 0]);
});

/* 25. "Encounter Budget" (GM Core): Low 60, Moderate 80, Severe 120 for four; a hero more or fewer is worth 20, 20 and 30. */
group("budgets and levels", () => {
  is("Low and Severe for three, four, five", ["low", "severe"].map(t => [3, 4, 5].map(n => budgetFor(n, t))), [[40, 60, 80], [90, 120, 150]]); const no = v => { try { return lineups.levelFrom(v); } catch (e) { return e.message.slice(0, 25); } };
  /* the heroes of levels 3 and 5 are there now (until S4 this said there were none); 2 and 6 aren't. None asked for: null */
  is("party levels", [no(1), no(3), no(5), no(2), no(6), no(null)], [1, 3, 5, "--level takes 1, 3, 5: he", "--level takes 1, 3, 5: he", null]);
});

/* ==== TIER 2 ==== */
/* 27. Tools for one turn at a time. turns: { creature's number: what it plans when first asked }; everyone else does nothing. d20 faces: first the initiative of each card in order. */
const { C = {} } = engine, idx = (k, i) => k * engine.MAX + i, val = (k, i) => st.cv?.[idx(k, i)] ?? -1;
const stage = (cards, at, turns, faces, damageFaces = null, o = {}) => { const rec = [], asked = {}; const r = playFight(field(cards, at, o.cells ?? bare()), { think: i => { const k = `${st.round}:${i}`; if (asked[k] || (!turns[k] && !(st.round === 1 && turns[i]))) return; asked[k] = 1; (turns[k] ?? turns[i])(i); }, rounds: o.rounds ?? 1, faces, damageFaces, rec, check: o.check ?? null }); return { rec, r, says: re => rec.map(s => s.trim()).filter(s => re.test(s)) }; };
const plain1 = (name, o = {}, items = [melee("Bite", 5, "1d6", "piercing")]) => cardOf(npc(name, { int: 0, ...o }, items));
const stride = (from, ...to) => { let s = st.pathN; put(DO.STRIDE, ...to.at(-1)); st.ps[st.pn - 1] = s; st.pl[st.pn - 1] = to.length + 1; for (const [x, y] of [from, ...to]) st.path[st.pathN++] = y * W + x; };
const deed = (name, html, o = {}) => ({ type: "action", name, system: { actionType: { value: o.kind ?? "action" }, actions: { value: o.cost ?? 2 }, traits: { value: o.traits ?? [] }, description: { value: html }, ...(o.freq ? { frequency: o.freq } : {}) } });
const BREATH = `<p>The beast breathes fire in a @Template[cone|distance:15] that deals @Damage[2d6[fire]] damage to each creature within the area (@Check[reflex|dc:17|basic] save).</p><p>The beast can't use Fire Breath again for [[/gmr 1d4 #Recharge]]{1d4 rounds}.</p>`;
const eastOf = (x, y) => y * 32 + x;   /* how a plan writes an aim: the square it points at, or a burst's corner */

/* "Basic Saving Throws": critical success none, success half, failure full, critical failure double. DC 17, Reflex +5; 2d6 with 5 and 4 is 9, rolled once for all.
   2 + 5 = 7, ten under: critical failure: 18: 20 -> 2. 11 + 5 = 16: failure: 9: 11. 12 + 5 = 17: success: half of 9 is 4: 16. A natural 20: 25, a success made critical: 20.
   "Cone", 15 feet, east from [5, 5]: it opens from the middle of the east side, (6, 5.5), a quarter circle 3 squares long: [6, 5]; [7, 4..6]; [8, 4..6]. (8.5, 3.5) is 3.2 squares off: out */
group("a basic save", () => {
  const a = hero("A", "front-liner"), m = plain1("Beast", {}, [melee("Bite", 5, "1d6", "piercing"), deed("Fire Breath", BREATH)]);
  const out = stage([a, a, a, a, m], [[6, 5], [7, 4], [7, 6], [8, 5], [5, 5]], { 4: () => put(DO.AREA, 0, eastOf(9, 5)) }, [1, 1, 1, 1, 20, 2, 11, 12, 20], [5, 4]);
  is("basic save, each degree", [...st.hp.subarray(0, 4)], [2, 11, 16, 20]); is("the fight goes on by the rules", out.r.broke, null);
  const who = (x, y) => { begin(field([a, m], [[x, y], [5, 5]])); return engine.caught(1, 0, eastOf(9, 5), 5, 5).foes; };
  is("a 15-foot cone's squares", [[6, 5], [6, 4], [7, 4], [7, 6], [8, 4], [8, 6], [8, 3], [9, 5], [4, 5]].map(p => who(...p)), [1, 0, 1, 1, 1, 1, 0, 0, 0]);
  /* 1d4 rounds with a 2: used in round 1, not in round 2, again in round 3 */
  const use = () => { if (engine.areaReady(1, 0)) put(DO.AREA, 0, eastOf(9, 5)); }; const again = stage([hero("A", "front-liner", { hp: 90 }), m], [[6, 5], [5, 5]], { 1: use, "2:1": use, "3:1": use }, [1, 20, 10, 10, 10], [1, 1, 2, 1, 1, 2], { rounds: 3 });
  is("recharge 1d4 with a 2", again.rec.filter(s => /^Round|Fire Breath/.test(s)).map(s => /^Round/.test(s) ? s : "breath"), ["Round 1", "breath", "Round 2", "Round 3", "breath"]);
});
/* A wall stops an area: no line of effect. Beast [5, 5], solid [7, 5], hero [8, 5]: the line from (5.5, 5.5) to (8.5, 5.5) crosses it */
group("an area and a wall", () => { const a = hero("A", "front-liner"), m = plain1("Beast", {}, [melee("Bite", 5, "1d6", "piercing"), deed("Fire Breath", BREATH)]), c = bare(); c[5 * W + 7] = SOLID; begin(field([a, m], [[8, 5], [5, 5]], c)); is("behind a wall", engine.caught(1, 0, eastOf(9, 5), 5, 5).foes, 0);
  /* "Cover": standard cover gives +2 to Reflex saves against areas. A trunk at [7, 5]: 10 + 5 + 2 = 17 against DC 17: a success: half of 9: 16 left; without it 15 fails: 11 left */
  const hp = v => { const d = bare(); d[5 * W + 7] = v; stage([a, m], [[8, 5], [5, 5]], { 1: () => put(DO.AREA, 0, eastOf(9, 5)) }, [1, 20, 10], [5, 4], { cells: d }); return st.hp[0]; }; is("reading to settle against Foundry: cover against an area", [hp(TRUNK), hp(0)], [16, 11]); });

/* "Frightened 2": -2 to all checks and DCs. The frightened one's attack 9 - 2 = 7; AC 18 - 2 = 16; clumsy 1 beside it changes nothing (status penalties don't add up: the worst counts); clumsy 3 does: AC 15.
   "Enfeebled 1": a Strength Strike at 9 - 1 = 8, AC untouched. "Off-guard" is a circumstance penalty and adds: 18 - 2 - 2 = 14. */
group("conditions in the numbers", () => {
  const a = hero("A", "front-liner"), m = plain1("M"), n = (f, i = 0, t = 1) => { begin(field([a, m], [[5, 5], [6, 5]])); f(); attackNumbers(i, st.card[i].strikes[0], t, st.x[i], st.y[i], 0); return [atk.bonus, atk.ac]; }, g = (...x) => engine.give(...x);
  is("frightened attacker", n(() => g(0, C.FRIGHTENED, 2))[0], 7); is("frightened target", n(() => g(0, C.FRIGHTENED, 2), 1, 0)[1], 16); is("with clumsy 1", n(() => { g(0, C.FRIGHTENED, 2); g(0, C.CLUMSY, 1); }, 1, 0)[1], 16); is("with clumsy 3", n(() => { g(0, C.FRIGHTENED, 2); g(0, C.CLUMSY, 3); }, 1, 0)[1], 15);
  is("enfeebled", n(() => g(0, C.ENFEEBLED, 1))[0], 8); is("and off-guard", n(() => { g(0, C.FRIGHTENED, 2); g(0, C.OFFGUARD, 1); }, 1, 0)[1], 14);
  /* saves: Fortitude +5: sickened 1 -> 4; drained 2 -> 3; clumsy leaves it. Reflex +5: clumsy 2 -> 3. Will +5: stupefied 1 -> 4 */
  const s = (f, k) => { begin(field([a, m], [[5, 5], [6, 5]])); f(); return engine.saveMod(0, k); }; is("saves", [s(() => g(0, C.SICKENED, 1), "fortitude"), s(() => g(0, C.DRAINED, 2), "fortitude"), s(() => g(0, C.CLUMSY, 2), "fortitude"), s(() => g(0, C.CLUMSY, 2), "reflex"), s(() => g(0, C.STUPEFIED, 1), "will")], [4, 3, 5, 3, 4]);
  /* "Drained 2" on a level 1 hero: 1 x 2 HP lost, the most down by 2: 20 -> 18 of 18. Drained 3 then: only 1 more. Healing stops at the lower most */
  begin(field([a, m], [[5, 5], [6, 5]])); g(0, C.DRAINED, 2); const one = [st.hp[0], st.mx[0]]; g(0, C.DRAINED, 3); const two = [st.hp[0], st.mx[0]]; mend(0, 9); is("drained", [one, two, st.hp[0]], [[18, 18], [17, 17], 17]);
  /* the enfeebled one's damage: 1d8+4 with a 5 is 9, less 2: 7; on a critical hit 14 */
  is("enfeebled damage", [rollStrike(new Dice(1, null, [5]), strikeOf("1d8+4", []), false, 0, 0, 0, 0, amt, mask, 2) && amt[0], rollStrike(new Dice(1, null, [5]), strikeOf("1d8+4", []), true, 0, 0, 0, 0, amt, mask, 2) && amt[0]], [7, 14]);
});
/* Endings. Frightened 2 falls by 1 at the end of each of its own turns: 1 after round 1, 0 after round 2. Slowed 1: two actions. Stunned 4: no action in round 1 (3 lost, 1 left), two in round 2 (1 lost).
   Stunned 1 and slowed 2: 1 to stunned, 1 more to slowed: one action left (the rule's own example). "For 1 round" from the monster: ends as the monster's next turn begins. */
group("how conditions end", () => {
  const a = hero("A", "front-liner"), m = plain1("M"), at = [[0, 0], [12, 12]];
  let seen = []; stage([a, m], at, { 1: () => engine.give(0, C.FRIGHTENED, 2), 0: () => seen.push(val(C.FRIGHTENED, 0)), "2:0": () => seen.push(val(C.FRIGHTENED, 0)), "3:0": () => seen.push(val(C.FRIGHTENED, 0)) }, [1, 20], null, { rounds: 3 }); is("frightened falls at the end of its turn", seen, [2, 1, 0]);
  const budget = (f, round = 1) => { let b = null; stage([a, m], at, { 1: () => f(), [`${round}:0`]: () => { b = st.budget; } }, [1, 20], null, { rounds: round }); return b; };
  is("slowed 1", budget(() => engine.give(0, C.SLOWED, 1)), 2); is("stunned 4", [budget(() => engine.give(0, C.STUNNED, 4)), budget(() => engine.give(0, C.STUNNED, 4), 2)], [null, 2]); is("stunned 1 and slowed 2", budget(() => { engine.give(0, C.STUNNED, 1); engine.give(0, C.SLOWED, 2); }), 1);
  seen = []; stage([a, m], at, { 1: () => engine.give(0, C.CLUMSY, 2, { src: 1, left: 1 }), 0: () => seen.push(val(C.CLUMSY, 0)), "2:1": () => seen.push(val(C.CLUMSY, 0)) }, [1, 20], null, { rounds: 2 }); is("for 1 round", seen, [2, 0]);
  /* persistent fire 1d6: end of its turn, 4: 20 -> 16, a flat 14 misses DC 15, stays; next turn 5: 11, a flat 15 ends it; the turn after nothing */
  stage([a, m], at, { 1: () => engine.burn(0, { n: 1, d: 6, flat: 0, mask: damageMask("fire"), type: "fire" }, 1) }, [1, 20, 14, 15], [4, 5], { rounds: 3 }); is("persistent damage", [st.hp[0], st.pers[0].length], [11, 0]);
  /* Retch: Fortitude +5 less sickened 2 against DC 15: 12 + 3 = 15: 1 less. A 20: 23, a success made critical: 2 less */
  const sick = f => { stage([a, m], at, { 1: () => engine.give(0, C.SICKENED, 2, { dc: 15 }), 0: () => put(DO.RETCH) }, [1, 20, f]); return val(C.SICKENED, 0); }; is("retching", [sick(12), sick(20), sick(11)], [1, 0, 2]);
  /* fleeing: it may not Strike */
  is("the fleeing don't Strike", stage([a, m], [[0, 0], [1, 0]], { 1: () => engine.give(0, C.FLEEING, 1, { src: 1, left: 1 }), 0: () => put(DO.STRIKE, 0, 1) }, [1, 20, 10]).r.broke !== null, true);
  begin(field([a, m], [[5, 5], [6, 5]])); st.budget = 3; st.left = 1; st.round = 5; engine.give(0, C.CLUMSY, 1, { src: 1, left: 1 }); st.efEnd[0] = 4; is("the referee sees one that outstays its time", refereeState(st, 0), "clumsy outlasted its time");
});

/* "Grab": after a Strike that hits and lists it, one action, Athletics against the Fortitude DC (10 + 5 = 15); +6. Claw 15 + 5 = 20 hits AC 18: 3: 17. Grapple 9 + 6 = 15: grabbed: off-guard (AC 16) and it can't move.
   A 19 + 6 = 25: restrained. An 8 + 6 = 14: nothing. A natural 1: 7: critical failure: the target may drop it prone. It ends at the end of the grabber's NEXT turn. */
const grabber = (more = [], ath = 6, fx = ["grab"]) => plain1("G", { ath }, [melee("Claw", 5, "1d6", "slashing", [], fx), ...more]);
group("Grab", () => {
  const a = hero("A", "front-liner"), at = [[5, 5], [6, 5]], go = (f, more = {}, rounds = 1, faces = []) => stage([a, grabber()], at, { 1: () => { put(DO.STRIKE, 0, 0); put(DO.GRAB, 0, 0); }, ...more }, [1, 20, 15, f, ...faces], [3], { rounds });
  go(9); is("grabbed", [st.held[0], st.hp[0]], [1, 17]); attackNumbers(1, st.card[1].strikes[0], 0, 6, 5, 0); is("off-guard", atk.ac, 16); go(19); is("restrained", st.held[0], 2); go(8); is("missed the hold", st.held[0], 0); go(1); is("critical failure", [st.held[0], st.prone[1]], [0, 1]);
  let seen = []; go(9, { 0: () => seen.push(st.held[0]), "2:0": () => seen.push(st.held[0]) }, 2); is("to the end of its next turn", seen, [1, 0]);
  /* kept with an action in round 2, it is still there in round 2's hero turn and gone after round 3's */
  seen = []; go(9, { "2:1": () => put(DO.HOLD, 0, 0), "2:0": () => seen.push(st.held[0]), "3:0": () => seen.push(st.held[0]) }, 3); is("kept with an action", seen, [1, 0]);
  /* the grabbed can't Stride; the grabber moving lets go */
  is("the grabbed can't Stride", go(9, { 0: () => stride([5, 5], [4, 5]) }).r.broke, "the mind chose a stride the rules don't allow"); go(9, { "2:1": () => stride([6, 5], [7, 5]), "2:0": () => { seen = st.held[0]; } }, 2); is("moving lets go", seen, 0);
  /* "Escape" against the grabber's Athletics DC 16. The hero's best is the unarmed attack it has: none here but the sword's own skill is not one, so Athletics: 0 for this one: 16 frees it, 15 doesn't */
  const esc = f => { go(9, { 0: () => put(DO.ESCAPE, 1) }, 1, [f]); return st.held[0]; }; is("Escape", [esc(16), esc(15)], [0, 1]);
  /* it is an attack: a Strike after it is at -5: 9 - 5 = 4 */
  is("Escape counts as an attack", go(9, { 0: () => { put(DO.ESCAPE, 1); put(DO.STRIKE, 0, 1); } }, 1, [16, 2]).says(/A \(E1\) Strikes/)[0].includes("rolls 2 + 4 = 6"), true);
  /* the grabber drops: free */
  go(9, { 0: () => hurt(1, 99, false, 0) }); is("a dead one holds nobody", st.held[0], 0);
  /* a manipulate action while grabbed: a flat 5 or it is lost. Reload with a 4: lost, still empty; with a 5: loaded */
  const bow = hero("B", "caster", { strikes: [{ name: "Crossbow", bonus: 7, damage: "1d8", type: "piercing", traits: ["range-increment-60", "reload-1"] }] }), load = f => { stage([bow, grabber()], at, { 1: () => { put(DO.STRIKE, 0, 0); put(DO.GRAB, 0, 0); st.load[0] = 1; }, 0: () => put(DO.RELOAD, 0) }, [1, 20, 15, 9, f], [3]); return st.load[0]; }; is("reloading while grabbed", [load(4), load(5)], [1, 0]);
  /* two sizes bigger can't be grappled: Medium at Large yes, at Huge no */
  is("size", [canTrip(2, 3), canTrip(2, 4)], [true, false]);
});
/* "Constrict": the listed damage to those it holds, basic Fortitude against the listed DC. 1d6+4 with a 3: 7, DC 17, Fortitude +5: 11 + 5 = 16 fails: 17 - 7 = 10. 12: 17: half of 7 is 3: 14. With no one held: not allowed */
group("Constrict", () => {
  const a = hero("A", "front-liner"), squeeze = deed("Constrict", "<p>@Damage[(1d6+4)[bludgeoning]], @Check[fortitude|dc:17|basic]</p>\n<hr />\n<p>@Localize[PF2E.NPC.Abilities.Glossary.Constrict]</p>", { cost: 1 }), go = f => { stage([a, grabber([squeeze])], [[5, 5], [6, 5]], { 1: () => { put(DO.STRIKE, 0, 0); put(DO.GRAB, 0, 0); put(DO.CONSTRICT); } }, [1, 20, 15, 9, f], [3, 3]); return st.hp[0]; };
  is("Constrict", [go(11), go(12)], [10, 14]); is("nobody held", stage([a, grabber([squeeze])], [[5, 5], [6, 5]], { 1: () => put(DO.CONSTRICT) }, [1, 20]).r.broke, "the mind chose a constrict the rules don't allow"); is("on the card", power(grabber([squeeze]), "Constrict")[0], "played");
});
/* "Push": Athletics against the Fortitude DC 15, away from it: 5 feet on a success, 10 on a critical one; a listed distance takes the place of the 5. Hero [5, 5], pusher [6, 5]: west.
   9 + 6 = 15: to [4, 5]. 19 + 6 = 25: to [3, 5]. "Push 10 feet": 9: to [3, 5]. A trunk at [4, 5]: it stays. A natural 1: the pusher falls prone. No reaction is set off (forced movement) */
group("Push", () => {
  const a = hero("A", "front-liner"), p = (f, name = "Push", cells = bare()) => { stage([a, grabber([deed(name, "<p>@Localize[PF2E.NPC.Abilities.Glossary.Push]</p>", { cost: 1 })], 6, ["push"])], [[5, 5], [6, 5]], { 1: () => { put(DO.STRIKE, 0, 0); put(DO.PUSH, 0, 0); } }, [1, 20, 15, f], [3], { cells }); return [st.x[0], st.y[0], st.prone[1]]; };
  is("Push", [p(9), p(19), p(8), p(1)], [[4, 5, 0], [3, 5, 0], [5, 5, 0], [5, 5, 1]]); /* READING TO SETTLE (README): "Push 10 feet" on a critical success: the longer of 10 and the listed 10, so [3, 5]; the other reading, twice the listed distance: [1, 5] */ is("reading to settle against Foundry: Push 10 feet", [p(9, "Push 10 feet"), p(19, "Push 10 feet")], [[3, 5, 0], [3, 5, 0]]); const c = bare(); c[5 * W + 4] = TRUNK; is("into a trunk", p(9, "Push", c), [5, 5, 0]);
});
/* "Trip" as an action of its own: Athletics +6 against Reflex DC 15, an attack: the first at no penalty: 9 + 6 = 15 prone; as the second attack 13 + 6 - 5 = 14: no. The Strike after two attacks is at -10 (the second Trip rolls an 8: 9, a plain failure; 5 or less would put it on the floor itself).
   "Shove" 5 feet; "Grapple" as Grab, but it counts */
group("Trip, Grapple and Shove", () => {
  const a = hero("A", "front-liner"), m = plain1("M"), at = [[5, 5], [6, 5]], go = (plan, faces) => stage([a, m], at, { 1: plan }, [1, 20, ...faces], [1, 1]);
  go(() => put(DO.TRIP, -1, 0), [9]); is("Trip", st.prone[0], 1); go(() => { put(DO.STRIKE, 0, 0); put(DO.TRIP, -1, 0); }, [2, 13]); is("as the second attack", st.prone[0], 0); is("the attack after two", go(() => { put(DO.TRIP, -1, 0); put(DO.TRIP, -1, 0); put(DO.STRIKE, 0, 0); }, [2, 8, 10]).says(/Strikes/)[0].includes("10 - 5 = 5"), true);
  go(() => put(DO.SHOVE, -1, 0), [9]); is("Shove", [st.x[0], st.y[0]], [4, 5]); go(() => put(DO.GRAPPLE, -1, 0), [9]); is("Grapple", st.held[0], 1);
});
/* "Demoralize": Intimidation (+7) against Will DC 15, within 30 feet: 8 + 7 = 15: frightened 1; 18 + 7 = 25: frightened 2; 7: nothing. Without a shared language -4: 11 + 3 = 14: nothing. Then immune to that one for 10 minutes: a second try isn't allowed. The mindless are immune to mental effects */
group("Demoralize", () => {
  const talker = (lang = ["common"]) => { const n = npc("T", {}, [melee("Bite", 5, "1d6", "piercing")]); n.system.skills.intimidation = { base: 7 }; n.system.details.languages = { value: lang }; return cardOf(n); }, a = hero("A", "front-liner"), at = [[5, 5], [10, 5]];
  const go = (f, who = talker()) => { let fr; stage([a, who], at, { 1: () => put(DO.DEMORALIZE, 0), 0: () => { fr = val(C.FRIGHTENED, 0); } }, [1, 20, f]); return fr; }; is("Demoralize", [go(8), go(18), go(7), go(11, talker([]))], [1, 2, 0, 0]);
  is("once in ten minutes", stage([a, talker()], at, { 1: () => { put(DO.DEMORALIZE, 0); put(DO.DEMORALIZE, 0); } }, [1, 20, 8, 20]).says(/Demoralize/).length, 1);
  const husk = plain1("H", { int: -5, traits: ["mindless"] }); const h = heroCard({ role: "skirmisher", name: "R", level: 1, ac: 18, hp: 20, saves: { fortitude: 5, reflex: 5, will: 5 }, speed: 25, perception: 0, traits: [], skills: { intimidation: 5 }, strikes: [{ name: "Sword", bonus: 9, damage: "1d8+4", type: "slashing", traits: [] }] }); stage([h, husk], at, { 0: () => put(DO.DEMORALIZE, 1) }, [20, 1, 19]); is("not the mindless", val(C.FRIGHTENED, 1), 0);
});

/* "Reactive Strike": F [5, 5], M [6, 5]. M Strides away to [9, 5]: leaving [6, 5] sets it off once, at no attack penalty: 6 + 9 = 15 against AC 15: a hit: 1d8+4 with a 3: 7: 20 -> 13, and it goes on. A Step doesn't.
   One reaction a round, regained as its own turn begins: the second Stride past it draws nothing. */
const guard = (o = {}) => heroCard({ role: "front-liner", name: "F", level: 1, ac: 18, hp: 20, saves: { fortitude: 5, reflex: 5, will: 5 }, speed: 25, perception: 0, traits: [], reactive: true, shield: { ac: 2, hardness: 5, hp: 20, bt: 10 }, strikes: [{ name: "Sword", bonus: 9, damage: "1d8+4", type: "slashing", traits: [] }], ...o });
group("Reactive Strike", () => {
  const m = plain1("M"), at = [[5, 5], [6, 5]], F = guard(), go = (plan, faces, dmg = [3, 3, 3], who = m, r = 1) => stage([F, who], at, { 1: plan }, [20, 1, ...faces], dmg, { rounds: r });
  const s = go(() => stride([6, 5], [7, 5], [8, 5], [9, 5]), [6]); is("on leaving a square", [st.hp[1], st.x[1], s.says(/Reactive/).length], [13, 9, 1]);
  is("not on a Step", go(() => { put(DO.STEP, 7, 5); st.ps[0] = st.pathN; st.pl[0] = 2; st.path[st.pathN++] = 5 * W + 6; st.path[st.pathN++] = 5 * W + 7; }, [6]).says(/Reactive/).length, 0);
  is("one a round", go(() => { stride([6, 5], [7, 5]); stride([7, 5], [6, 5]); stride([6, 5], [7, 5]); }, [6, 6]).says(/Reactive/).length, 1);
  /* killed on the way: 20 damage to 20 HP would do; here 5 HP: it dies at [6, 5] */
  const weak = plain1("M", { hp: 5 }); go(() => stride([6, 5], [7, 5], [8, 5]), [6], [3], weak); is("cut down on the way", [st.dead[1], st.x[1]], [1, 6]);
  /* it doesn't count as an attack of the one who makes it: F's own two Strikes next round are at 0 and -5 */
  is("no attack penalty from it", stage([F, m], at, { 1: () => stride([6, 5], [7, 5]), "2:0": () => { stride([5, 5], [6, 5]); put(DO.STRIKE, 0, 1); put(DO.STRIKE, 0, 1); } }, [20, 1, 6, 2, 2], [3], { rounds: 2 }).says(/^F .*Strikes with/).map(x => /= (\d+)/.exec(x)[1]), ["11", "6"]);
  /* a ranged attack sets it off and isn't lost, even to a critical hit; a reload (manipulate) is, by a critical hit: 19 + 9 = 28 against 15. By an ordinary hit it isn't */
  const bow = plain1("X", { hp: 90 }, [melee("Crossbow", 5, "1d8", "piercing", ["range-increment-60", "reload-1"])]); const shot = go(() => put(DO.STRIKE, 0, 0), [19, 10], [1, 1], bow); is("a shot goes on", shot.says(/^X .*Strikes with/).length, 1);
  const load = f => { go(() => { st.load[engine.STRIKES] = 1; put(DO.RELOAD, 0); }, [f], [1], bow); return st.load[engine.STRIKES]; }; is("a reload is lost to a critical hit", [load(19), load(6)], [1, 0]);
  /* Standing: after the action, so it is on its feet: no longer off-guard: AC 15: 5 + 9 = 14 misses */
  is("Standing up", go(() => { st.prone[1] = 1; put(DO.STAND); }, [5]).says(/Reactive/)[0].includes("against AC 15"), true);
  /* pushed out of reach: forced movement sets nothing off */
  { const P = grabber([deed("Push", "", { cost: 1 })], 6, ["push"]); is("forced movement doesn't", stage([F, F, P], [[5, 5], [7, 6], [6, 5]], { 2: () => { put(DO.STRIKE, 0, 0); put(DO.PUSH, 0, 0); } }, [1, 1, 20, 15, 9], [1]).says(/Reactive/).length, 0); }
  /* on a card: "Tail Only" uses the tail; plain is played */
  const RS = "<p>@Localize[PF2E.NPC.Abilities.Glossary.ReactiveStrike]</p>", c = cardOf(npc("D", {}, [melee("Jaws", 9, "2d6", "piercing"), melee("Tail", 7, "1d6", "bludgeoning", ["reach-10"]), deed("Reactive Strike (Tail Only)", RS, { kind: "reaction" })])); is("Tail Only", [c.reactive?.map(k => c.strikes[k].name), power(c, "Reactive Strike (Tail Only)")?.[0]], [["Tail"], "played"]);
  is("one that asks for more is part played", power(cardOf(npc("D", {}, [melee("Jaws", 9, "2d6", "piercing"), deed("Reactive Strike (Special)", `<p>The devil can make a Reactive Strike when a creature within reach uses a concentrate action, in addition to the usual trigger.</p>${RS}`, { kind: "reaction" })])), "Reactive Strike (Special)")[0], "part");
});
/* "Raise a Shield": +2 AC to the start of its next turn: 18 + 2 = 20; with lesser cover (+1, both circumstance) still 20. "Shield Block": Bite 15 + 5 = 20 hits AC 20: 1d6+6 with a 3: 9; the shield takes 5 off: 4 to the hero, 20 -> 16, and 4 to the shield, 20 -> 16.
   A shield at its Broken Threshold (10) gives no AC and can't block */
group("shields", () => {
  const F = guard(), m = plain1("M", {}, [melee("Bite", 5, "1d6+6", "piercing")]), at = [[5, 5], [6, 5]]; const up2 = () => put(DO.RAISE);
  stage([F, m], at, { 0: up2, 1: () => put(DO.STRIKE, 0, 0) }, [20, 1, 15], [3]); is("Shield Block", [st.hp[0], st.shHp[0], st.react[0]], [16, 16, 0]);
  const ac = f => { let v; stage([F, m], at, { 0: up2, 1: () => { f?.(); attackNumbers(1, m.strikes[0], 0, 6, 5, 0); v = atk.ac; } }, [20, 1]); return v; }; is("raised, and broken", [ac(), ac(() => { st.shHp[0] = 10; })], [20, 18]);
  let v; stage([F, m], at, { 0: up2, "2:0": () => { v = st.raised[0]; } }, [20, 1], null, { rounds: 2 }); is("down again as its turn begins", v, 0);
  /* fire isn't a physical attack: no block */
  stage([F, plain1("M", {}, [melee("Spit", 5, "1d6+6", "fire")])], at, { 0: up2, 1: () => put(DO.STRIKE, 0, 0) }, [20, 1, 15], [3]); is("not against fire", [st.hp[0], st.shHp[0]], [11, 20]);
});

/* 28. The reader of area powers, on made-up texts in the data's shape. */
group("reading area powers", () => {
  const read = (html, o = {}) => cardOf(npc("Ogre Shouter", {}, [melee("Bite", 5, "1d6", "piercing"), deed("Shout", html, o)])), areaOf = (...x) => read(...x).areas?.[0], verdict = (...x) => power(read(...x), "Shout")[0], K = "@UUID[Compendium.pf2e.conditionitems.Item.";
  const b = areaOf(BREATH.replaceAll("Fire Breath", "Shout")); is("a breath", [b?.type, b?.size, b?.save, b?.dc, b?.res.map(r => r.mult), b?.parts.map(p => [p.n, p.d, p.flat, p.type]), b?.wait], ["cone", 15, "reflex", 17, [2, 1, .5, 0], [[2, 6, 0, "fire"]], { n: 1, d: 4, flat: 0 }]); is("played", verdict(BREATH.replaceAll("Fire Breath", "Shout")), "played");
  const roar = `<p>The ogre roars. Each enemy in a @Template[emanation|distance:30] must attempt a @Check[will|dc:21] save. Regardless of the results, creatures are temporarily immune for 1 minute.</p><hr /><p><strong>Critical Success</strong> The creature is unaffected.</p><p><strong>Success</strong> The creature is ${K}Frightened]{Frightened 1}.</p><p><strong>Failure</strong> The creature is ${K}Frightened]{Frightened 2}.</p><p><strong>Critical Failure</strong> The creature is ${K}Frightened]{Frightened 3} and ${K}Fleeing] for 1 round.</p>`;
  const r = areaOf(roar); is("by degree", [verdict(roar), r?.res.map(x => x.conds.map(c => [c.k, c.v, c.rounds?.flat ?? null])), r?.immune, r?.foesOnly], ["played", [[[C.FRIGHTENED, 3, null], [C.FLEEING, 1, 1]], [[C.FRIGHTENED, 2, null]], [[C.FRIGHTENED, 1, null]], []], 10, true]);
  const tail = BREATH.replaceAll("Fire Breath", "Shout"), plus = s => tail.replace("save).", `save). ${s}`); is("fails and falls", [verdict(plus(`A creature that fails its save is knocked ${K}Prone].`)), areaOf(plus(`A creature that fails its save is knocked ${K}Prone].`))?.res.map(x => x.prone)], ["played", [true, true, false, false]]);
  is("more on a critical failure", areaOf(plus(`A creature that fails the save becomes ${K}Sickened]{Sickened 1} (or ${K}Sickened]{Sickened 2} on a critical failure).`))?.res.map(x => x.conds.map(c => c.v)), [[2], [1], [], []]);
  is("what it can't read makes it part", [verdict(plus("The area is difficult terrain for 1 minute.")), verdict(plus(`A creature that fails its save is ${K}Blinded] for 1 round.`))], ["part", "part"]);
  is("a cost to itself, or a requirement: not played", [verdict(plus(`The ogre is then ${K}Stunned] for 24 hours.`)), verdict(`<p><strong>Requirements</strong> The ogre is holding a drum</p><hr />${tail}`)], ["not", "not"]);
  const or = `<p>Each creature in a @Template[emanation|distance:30] must succeed at a @Check[will|dc:17] save or be ${K}Clumsy]{Clumsy 1} for 1 round (or 1 minute on a critical failure).</p>`; is("succeed or be", [verdict(or), areaOf(or)?.res.map(x => x.conds.map(c => c.rounds.flat))], ["played", [[10], [1], [], []]]);
  is("persistent damage in it", areaOf(tail.replace("2d6[fire]", "2d6[fire],1d6[persistent,fire]"))?.parts.map(p => !!p.pers), [false, true]);
});

/* 29. The minds of tier 2 */
group("the minds, tier 2", () => {
  const F = hero("F", "front-liner"), Z = hero("Z", "caster", { strikes: [{ name: "Darts", bonus: 7, damage: "3d4", type: "piercing", traits: ["range-60"], actions: 2 }] }), two = [melee("Club", 5, "1d10", "bludgeoning"), melee("Claw", 5, "1d4", "slashing", ["agile"])];
  const M = mind => { const c = cardOf(npc("M", { int: 0 }, two)); c.mind = mind; return c; }, plan = (cards, at, i, f = null, left = 3) => { begin(field(cards, at)); st.budget = 3; st.left = left; st.round = 1; st.order.set(cards.map((_, k) => k)); f?.(); clearPlan(); think(i); return Array.from({ length: st.pn }, (_, k) => [st.pk[k], st.pa[k], st.pb[k]]); }, kinds = p => p.map(s => s[0]), hits = p => p.filter(s => s[0] === DO.STRIKE).map(s => s[2]);
  /* 70 ft away, a friend beside it: it stops 30 ft short of the nearest foe and waits; a Mindless one spends all three Strides; when a friend is in the fight already it goes */
  const far = m => { plan([F, m, m], [[0, 5], [15, 5], [15, 6]], 1); return [st.pn, Math.abs(st.pa[st.pn - 1] - 0)]; }; is("they wait for each other", ["simple", "cunning", "tactician", "animal"].map(m => far(M(m))[1] >= 6), [true, true, true, true]); is("a Mindless one doesn't", far(M("mindless")), [3, 1]);
  is("one joins a friend who fights", plan([F, M("simple"), M("simple")], [[0, 5], [15, 5], [1, 5]], 1).length, 3);
  /* Simple: the foe in front with the Club each time; Cunning: the hurt one farther off */
  is("Simple swings its biggest", plan([F, M("simple")], [[4, 5], [5, 5]], 1), [[DO.STRIKE, 0, 0], [DO.STRIKE, 0, 0], [DO.STRIKE, 0, 0]]); const hurtOne = () => { st.hp[1] = 5; };
  const row2 = [[4, 5], [8, 5], [5, 5]]; is("Simple in front, Cunning at the hurt one", [hits(plan([F, F, M("simple")], row2, 2, hurtOne))[0], hits(plan([F, F, M("cunning")], row2, 2, hurtOne))[0]], [0, 1]);
  is("a tactician at the caster", hits(plan([F, Z, M("tactician")], row2, 2))[0], 1); is("not past a foe seen to use Reactive Strike", hits(plan([guard(), Z, M("tactician")], [[4, 5], [5, 9], [5, 5]], 2, () => { st.seen[0] = 1; st.react[0] = 1; }))[0] === 0 || st.pk[0] === DO.STEP, true);
  /* Cunning and above slip away with a Step from one they have seen do it; an animal Strides */
  const flee = m => { const c = M(m); return plan([guard(), F, c], [[4, 5], [10, 5], [5, 5]], 2, () => { st.seen[0] = 1; st.react[0] = 1; st.hp[1] = 5; st.focus[1] = 1; c.discipline = "pack"; })[0][0]; }; is("Step out of a known Reactive Strike", [flee("cunning"), flee("animal")], [DO.STEP, DO.STRIDE]);
  /* an area: two foes yes, one of two no, with a friend in it no; Mindless: one is enough */
  const breather = mind => { const c = plain1("Beast", {}, [melee("Bite", 5, "1d6", "piercing"), deed("Fire Breath", BREATH)]); c.mind = mind; return c; }, uses = (m, at, who = [F, F, breather(m)]) => kinds(plan(who, at, who.length - 1)).includes(DO.AREA);
  is("an area on two", uses("simple", [[7, 5], [7, 6], [5, 5]]), true); /* on one of two (review round 2, finding 6: above Mindless too, when it is worth more than its Strikes for the same two actions). The guess for a level 1 foe: AC 16.5, save +6. The breath, 2d6 (7), DC 17: a 1 fails critically (14), 2 to 10 fail (7),
     11 to 19 succeed (3.5), a 20 critically (0): .7 + 3.15 + 1.575 = 5.4. A Stride and one Bite: +5 for 3.5 against 16.5: at most 2. So it breathes. Beside a foe, with a Bite of +9 for 3d8 (13.5): .85 x 13.5 = 11.5 and more for a second one: it bites */
  is("on one of two, when it is worth more", uses("simple", [[7, 5], [20, 14], [5, 5]]), true); const biter = plain1("Beast", {}, [melee("Bite", 9, "3d8", "piercing"), deed("Fire Breath", BREATH)]); biter.mind = "simple"; is("not when its Strikes are worth more", uses("simple", [[6, 5], [20, 14], [5, 5]], [F, F, biter]), false);
  is("never on one foe with a friend in it", uses("simple", [[7, 5], [8, 5], [5, 5]], [F, M("simple"), breather("simple")]), false); is("Mindless on one", uses("mindless", [[7, 5], [20, 14], [5, 5]]), true);
  /* grabbed: the caster Escapes, the restrained front-liner can do nothing else */
  const grip = lv => () => engine.grab(2, 0, 0, lv); is("a held caster Escapes first", kinds(plan([Z, F, grabber()], [[5, 5], [15, 5], [6, 5]], 0, grip(1)))[0], DO.ESCAPE); is("the restrained only Escape", [...new Set(kinds(plan([F, Z, grabber()], [[5, 5], [15, 5], [6, 5]], 0, grip(2))))], [DO.ESCAPE]); is("a held fighter fights on", kinds(plan([F, Z, grabber()], [[5, 5], [15, 5], [6, 5]], 0, grip(1)))[0], DO.STRIKE);
  /* a hold from last turn (one end of its turns left) is kept in place of the third Strike */
  is("a hold is kept", kinds(plan([F, grabber()], [[5, 5], [6, 5]], 1, () => { engine.grab(1, 0, 0, 1); st.holdLeft[1] = 1; })).at(-1), DO.HOLD); is("a shield instead of the third Strike", kinds(plan([guard(), M("simple")], [[4, 5], [5, 5]], 0)), [DO.STRIKE, DO.STRIKE, DO.RAISE]);
  /* whom it holds is already out: above Animal nobody squeezes on, but fights the one still standing; an animal goes on. And when its own Strike drops the one it holds (5 + 15 = 20 hits AC 18, 1 HP left), it doesn't go on to squeeze or keep hold as it had planned */
  { const squeeze = deed("Constrict", "<p>@Damage[(1d6+4)[bludgeoning]], @Check[fortitude|dc:17|basic]</p><hr /><p>@Localize[PF2E.NPC.Abilities.Glossary.Constrict]</p>", { cost: 1 }), coil = m => { const c = grabber([squeeze]); c.mind = m; return c; }, held = (m, other = [15, 6]) => kinds(plan([F, F, coil(m)], [[5, 5], other, [6, 5]], 2, () => { engine.grab(2, 0, 0, 1); st.attacks = 1; st.out[0] = 1; st.hp[0] = 0; st.dying[0] = 1; })).includes(DO.CONSTRICT); is("no squeezing the fallen above Animal", [held("animal"), held("simple"), held("cunning")], [true, false, false]); is("nor an animal, while someone who stands is in its reach", held("animal", [6, 6]), false);
    const drops = m => { const rec = []; playFight(field([F, F, coil(m)], [[5, 5], [6, 6], [6, 5]]), { think: i => { if (i !== 2) return; if (st.lastDo < 0) { engine.grab(2, 0, 0, 1); st.hp[0] = 1; } think(i); }, rounds: 1, faces: [1, 1, 20, 15, 1, 1, 1, 1, 1], rec }); return rec.filter(x => /constricts|keeps hold/.test(x)).length; }; is("nor after its own Strike dropped it", [drops("simple"), drops("cunning")], [0, 0]); }
  /* its only gripping limb is on someone: it may Strike another with it, and the hold goes on (settled against Foundry, 2026-12-25: a wolf bit one hero with the jaws that held another) */
  { const g = grabber(); g.mind = "cunning"; let kept; const r = stage([F, F, g], [[5, 5], [6, 6], [6, 5]], { 2: () => { engine.grab(2, 0, 0, 1); hurt(0, 20, false, 2); put(DO.STRIKE, 0, 1); }, 1: () => { kept = st.hold[2]; } }, [1, 1, 20, 5]); is("the limb that holds one may Strike another", [r.says(/no longer holds/).length, r.says(/G.*Strikes/).length, kept], [0, 1, 1]); }
  { const g = grabber(); let kept; const r = stage([F, F, g], [[5, 5], [6, 6], [6, 5]], { 2: () => { engine.grab(2, 0, 0, 1); put(DO.STRIKE, 0, 1); }, 0: () => { kept = st.hold[2]; } }, [1, 1, 20, 5]); is("also while the one it holds is up", [r.r.broke, r.says(/G.*Strikes/).length, kept], [null, 1, 1]); }
  /* but one limb has one hold: it holds A, bites B (15 + 5 = 20) and Grabs B with the same claw (9 + 6 = 15): A is let go */
  { const g = grabber(); let kept; stage([F, F, g], [[5, 5], [6, 6], [6, 5]], { 2: () => { engine.grab(2, 0, 0, 1); put(DO.STRIKE, 0, 1); put(DO.GRAB, 0, 1); }, 0: () => { kept = [st.held[0], st.held[1]]; } }, [1, 1, 20, 15, 9]); is("one limb, one hold", kept, [0, 1]); }
  is("the fleeing run", plan([F, M("simple")], [[5, 5], [6, 5]], 0, () => engine.give(0, C.FLEEING, 1, { src: 1, left: 1 })).every(s => s[0] === DO.STRIDE && s[1] < 5), true);   /* west, away from it, never past it */
});
/* 30. The module's plan check takes the new steps: Grab, keeping hold, Constrict, Push, Escape, Raise a Shield, Retch, an area; those it has no step for are counted as not built */
group("the plan check, tier 2", () => {
  const a = hero("A", "front-liner", { hp: 90 }), squeeze = deed("Constrict", "<p>@Damage[(1d6+4)[bludgeoning]], @Check[fortitude|dc:17|basic]</p><hr /><p>@Localize[PF2E.NPC.Abilities.Glossary.Constrict]</p>", { cost: 1 }), c = makeChecker(), m = grabber([squeeze, deed("Fire Breath", BREATH)]);
  stage([a, m], [[5, 5], [6, 5]], { 1: () => { put(DO.STRIKE, 0, 0); put(DO.GRAB, 0, 0); put(DO.CONSTRICT); }, "2:1": () => { put(DO.HOLD, 0, 0); put(DO.AREA, 0, eastOf(3, 5)); }, "3:1": () => put(DO.DEMORALIZE, 0) }, [1, 20, 15, 9, 10, 10, 10], [3, 3, 1, 1, 1], { rounds: 3, check: c.check });
  is("accepted", [c.out.checked, c.out.accepted, Object.keys(c.out.notBuilt)], [2, 2, ["demoralize: the module has no such step"]]);
});

/* ==== REVIEW ROUND 2 ==== */
/* 32. The referee's own record. Each fault is put into the engine's state by a mind, as an engine that forgot the rule would leave it; the fight must stop. Without the fault the same fight goes on. */
group("the referee's own record", () => {
  const F = guard(), m = plain1("M"), broke = (cards, at, turns, faces, dmg, rounds = 1) => stage(cards, at, turns, faces, dmg, { rounds }).r.broke;
  /* F at [5, 5] hits M as it Strides off (6 + 9 = 15): its reaction is gone until F's next turn. N, after M, puts it back */
  const spent = f => broke([F, m, plain1("N")], [[5, 5], [6, 5], [12, 12]], { 1: () => stride([6, 5], [7, 5]), 2: f }, [20, 10, 1, 6], [3]); is("a reaction refilled", [spent(() => {}), spent(() => { st.react[0] = 1; })], [null, "a reaction came back before its owner's next turn"]);
  /* F raises its shield in round 1; it comes down as round 2's turn begins. Kept up in round 2 with no action: a fault */
  const up3 = f => broke([F, m], [[5, 5], [12, 12]], { 0: () => put(DO.RAISE), "2:0": f }, [20, 1], null, 2); is("a shield kept up", [up3(() => {}), up3(() => { st.raised[0] = 1; })], [null, "a shield is up that wasn't raised since its bearer's last turn began"]);
  /* frightened 2, 1 after F's own turn; back at 4 in M's next turn, as the review planted it (the effect alone) and as a whole */
  const fear = f => broke([F, m], [[5, 5], [12, 12]], { 1: () => engine.give(0, C.FRIGHTENED, 2), "2:1": f }, [1, 20], null, 2), four = () => { for (let e = 0; e < st.efN; e++) st.efVal[e] = 4; }; is("frightened forced", [fear(() => {}), fear(four), fear(() => { four(); st.cv[idx(C.FRIGHTENED, 0)] = 4; })], [null, "frightened isn't what its own rule leaves", "frightened isn't what its own rule leaves"]);
  is("slowed forgotten too soon", broke([F, m], [[5, 5], [12, 12]], { 1: () => engine.give(0, C.SLOWED, 1, { src: 1, left: 2 }), 0: () => { st.efN = 0; st.cv.fill(0); } }, [1, 20], null), "slowed isn't what its own rule leaves");
  /* slowed 1 takes one of three actions; stunned 1 the same and is then gone */
  const three = k => broke([F, m], [[5, 5], [12, 12]], { 1: () => engine.give(0, k, 1, { src: 1, left: k === C.SLOWED ? 1 : 0 }), 0: () => { st.budget = st.left = 3; } }, [1, 20], null); is("an action too many for the slowed and the stunned", [three(C.SLOWED), three(C.STUNNED)], ["slowed or stunned took the wrong number of actions", "slowed or stunned took the wrong number of actions"]);
  /* grabbed in round 1, so to the end of M's turn in round 2. Reset to 2 in that turn with no action spent on it: a fault. And one that goes on though the grabber walked off */
  const g = f => broke([hero("A", "front-liner"), grabber()], [[5, 5], [6, 5]], { 1: () => { put(DO.STRIKE, 0, 0); put(DO.GRAB, 0, 0); }, ...f }, [1, 20, 15, 9], [3], 2), back = left => { st.hold[1] = 1; st.holdLeft[1] = left; st.holds[1] = 1; st.held[0] = 1; };
  is("a hold reset", [g({}), g({ "2:1": () => { st.holdLeft[1] = 2; } }), g({ "2:1": () => stride([6, 5], [7, 5]), "2:0": () => back(1) })], [null, "a hold isn't what its own rule leaves", "a hold isn't what its own rule leaves"]);
  /* persistent fire goes on until a flat 15: gone without one, or still there after one */
  const fire = { n: 1, d: 6, flat: 0, mask: damageMask("fire"), type: "fire" }, b = (face, f) => broke([F, m], [[5, 5], [12, 12]], { 1: () => engine.burn(0, fire, 1), "2:1": f }, [1, 20, face], [1], 2); is("persistent damage", [b(14, () => {}), b(14, () => { st.pers[0].length = 0; }), b(15, () => { st.pers[0].push({ ...fire, times: 1 }); })], [null, "persistent damage isn't what its flat checks leave", "persistent damage isn't what its flat checks leave"]);
});

/* 33. The minds after review round 2. A plan is told as [kind, x or Strike, y or target] */
group("the minds, round 2", () => {
  const F = hero("F", "front-liner"), row1 = (y, x1, more = []) => { const c = bare().fill(SOLID); for (let x = 0; x <= x1; x++) c[y * W + x] = 0; for (const [x, v] of more) c[v * W + x] = 0; return c; };
  const plan = (cards, at, i, f = null, left = 3, cells = bare()) => { begin(field(cards, at, cells)); st.budget = 3; st.left = left; st.round = 1; st.order.set(cards.map((_, k) => k)); f?.(); clearPlan(); think(i); return Array.from({ length: st.pn }, (_, k) => [st.pk[k], st.pa[k], st.pb[k]]); }, kinds = p => p.map(s => s[0]);
  const made = (mind, items, o = {}) => { const c = plain1("M", o, items); c.mind = mind; return c; };
  /* Finding 2. Row 0, one square wide: A [0, 0], a friend awake on [5, 0], M [11, 0]. To [10, 0] it is 50 ft, two Strides by the count of squares; but it can't stop on [5, 0], so it is laid as 20 (to [4, 0]), 25 (to [9, 0]) and 5: three moves and no Strike. So the front-liner takes its one Stride */
  is("two Strides that are really three", plan([F, F, plain1("M")], [[0, 0], [5, 0], [11, 0]], 0, null, 3, row1(0, 12)), [[DO.STRIDE, 4, 0]]);
  /* Row 2 open, and M in a niche at [8, 1] with a friend north of it at [8, 0]; friends stand on [3..5, 2]. Beside M at [7, 2]: 10 ft (to [2, 2]) and 25 ft, and a Strike. Opposite the friend at [8, 2]: 40 ft, but laid as 10, 25 and 5: no Strike. So no flank */
  is("no flank that costs the Strike", plan([F, F, F, F, F, plain1("M")], [[0, 2], [3, 2], [4, 2], [5, 2], [8, 0], [8, 1]], 0, null, 3, row1(2, 9, [[8, 1], [8, 0]])), [[DO.STRIDE, 2, 2], [DO.STRIDE, 7, 2], [DO.STRIKE, 0, 5]]);
  /* Finding 3. Guess of AC at level 1: 16.5. Mace +5 for 3.5, Bow +8 for 5.5 (range 60), 30 ft apart. From here three shots: 5.5 x (.625 + .125) + 5.5 x (.375 + .05) + 5.5 x (.125 + .05) = 7.4. One Stride and two blows: 3.5 x (.475 + .05) + 3.5 x (.225 + .05) = 2.8. It shoots.
     With an Axe +8 for 10.5 and a Dart +3 for 2.5: 10.5 x .75 + 10.5 x .425 = 12.3 against at most 2.5 x 3 x .425 = 3.2: it walks in */
  const bow = (bonus, inc, d = "1d10", more = []) => melee("Bow", bonus, d, "piercing", [`range-increment-${inc}`, ...more]);
  is("the better weapon from where it stands", [kinds(plan([F, made("cunning", [melee("Mace", 5, "1d6", "bludgeoning"), bow(8, 60)])], [[0, 5], [6, 5]], 1)), kinds(plan([F, made("cunning", [melee("Axe", 8, "1d12+4", "slashing"), bow(3, 60, "1d4")])], [[0, 5], [6, 5]], 1))[0]], [[DO.STRIKE, DO.STRIKE, DO.STRIKE], DO.STRIDE]);
  /* range increment 20, 45 ft away: one Stride brings it to 20 ft, and two shots with no range penalty. 70 ft away: from there it would be -6, -11, -16; one Stride nearer (45 ft) it is -4 and -9 */
  const X = made("cunning", [bow(7, 20)]), near = plan([F, X], [[0, 5], [9, 5]], 1); is("a shooter closes to its first increment", [kinds(near), gapFt(near[0][1], near[0][2], 1, 0, 5, 1) <= 20], [[DO.STRIDE, DO.STRIKE, DO.STRIKE], true]);
  is("no shot at -11 or worse", kinds(plan([F, X], [[0, 5], [14, 5]], 1)), [DO.STRIDE, DO.STRIKE, DO.STRIKE]); is("but when it can't move there is nothing better", kinds(plan([F, X], [[0, 5], [14, 5]], 1, () => engine.give(1, C.IMMOBILIZED, 1, { src: 0, left: 1 }))), [DO.STRIKE, DO.STRIKE, DO.STRIKE]);
  /* two shots made already, 45 ft away with an increment of 20: a third would be at -10 - 4: it walks nearer */
  is("nor as the third", kinds(plan([F, X], [[0, 5], [9, 5]], 1, () => { st.attacks = 2; }, 1)), [DO.STRIDE]);
  /* Finding 7. A caster beside a monster seen to use Reactive Strike: an ordinary hero just walks off (and is struck at), a sharp one Steps out first */
  const RS = deed("Reactive Strike", "<p>@Localize[PF2E.NPC.Abilities.Glossary.ReactiveStrike]</p>", { kind: "reaction" }), D = plain1("D", {}, [melee("Jaws", 9, "2d6", "piercing"), RS]), Z = o => ({ ...hero("Z", "caster", { strikes: [{ name: "Darts", bonus: 7, damage: "3d4", type: "piercing", traits: ["range-60"], actions: 2 }] }), ...o });
  const slip = z => kinds(plan([z, D], [[5, 5], [6, 5]], 0, () => { st.seen[1] = 1; st.react[1] = 1; }))[0]; is("only sharp heroes Step out", [slip(Z({ skill: "ordinary" })), slip(Z({ skill: "sharp" }))], [DO.STRIDE, DO.STEP]);
  /* A tactician at [0, 2], a caster at [7, 2], and between them a guard at [4, 1] seen to use Reactive Strike. In a passage one square wide it must leave [3..5, 2], all in the guard's reach: so it takes the guard. On open ground row 3 is out of that reach and costs no Stride more: it goes round and at the caster */
  const T = made("tactician", [melee("Club", 5, "1d10", "bludgeoning")]), known = () => { st.seen[0] = 1; st.react[0] = 1; }, who = [guard(), Z({}), T], spots = [[4, 1], [7, 2], [0, 2]], at = p => p.find(s => s[0] === DO.STRIKE)?.[2];
  is("the caster only past the guard: the guard", at(plan(who, spots, 2, known, 3, row1(2, 9, [[4, 1]]))), 0); const round = plan(who, spots, 2, known), left = []; for (let k = 0; k < st.pn; k++) if (st.pk[k] === DO.STRIDE || st.pk[k] === DO.STEP) for (let q = 0; q < st.pl[k] - 1; q++) { const p = st.path[st.ps[k] + q]; left.push(gapFt(p % W, Math.floor(p / W), 1, 4, 1, 1)); } is("round the guard to the caster, leaving no square in its reach", [at(round), Math.min(...left) > 5], [1, true]);
  /* Demoralize: the hero with the best Intimidation, for an action it has over; without a shared language too, at the rule's -4. R +5, G +4; M speaks nothing */
  const talk = (name, role, n) => heroCard({ role, name, level: 1, ac: 18, hp: 20, saves: { fortitude: 5, reflex: 5, will: 5 }, speed: 25, perception: 0, traits: [], skills: { intimidation: n }, strikes: [{ name: "Sword", bonus: 9, damage: "1d8+4", type: "slashing", traits: [] }] }), R = talk("R", "skirmisher", 5), G = talk("G", "front-liner", 4);
  const spare = (i, f) => kinds(plan([R, G, plain1("M")], [[4, 5], [6, 5], [5, 5]], i, () => { st.attacks = 2; f?.(); }, 1)); is("the best at it Demoralizes, the other Strikes", [spare(0), spare(1)], [[DO.DEMORALIZE], [DO.STRIKE]]); is("with the best one down, the next", spare(1, () => { st.cur = 2; hurt(0, 20, false, 2); }), [DO.DEMORALIZE]);
  /* Item 12. Alone, Speed 25, the foe at [0, 5]. From [15, 5] it is 70 ft to [1, 5]: three Strides and no Strike; one Stride leaves two for the next turn: it takes one. From [20, 5] 95 ft, four Strides: it takes two. From [23, 5] 110 ft, five: all three. A Mindless one always all it needs */
  const lone = (x, mind = "simple") => plan([F, made(mind, [melee("Bite", 5, "1d6", "piercing")])], [[0, 5], [x, 5]], 1).map(s => s[0] === DO.STRIDE || s[0] === DO.STEP ? 1 : 0).length; is("a lone monster keeps two Strides for the turn it Strikes", [lone(15), lone(20), lone(23), lone(15, "mindless")], [1, 2, 3, 3]);
});

/* 34. An area's own traits. "Nonlethal": 2d6 with 5 and 4, critical failure (2 + 5 = 7 against 17): 18 to a hero with 10 HP (20 would be massive): knocked out, not dying; without the trait dying 2.
   "Incapacitation": a creature of a higher level than the one using it does one degree better: 8 + 5 = 13 against DC 17 fails: a level 1 hero is stunned 1, a level 3 hero succeeds */
const KK = "@UUID[Compendium.pf2e.conditionitems.Item.", glare = (what, o) => deed("Glare", `<p>Each creature in a @Template[cone|distance:15] must succeed at a @Check[will|dc:17] save or be ${what}.</p>`, o), aimed = () => put(DO.AREA, 0, eastOf(9, 5));
group("traits of an area", () => {
  const go = traits => { stage([hero("A", "front-liner", { hp: 10 }), plain1("Beast", {}, [melee("Bite", 5, "1d6", "piercing"), deed("Fire Breath", BREATH, { traits })])], [[6, 5], [5, 5]], { 1: aimed }, [1, 20, 2], [5, 4]); return [st.hp[0], st.out[0], st.dying[0], st.dead[0]]; }; is("a nonlethal area", [go(["nonlethal"]), go([])], [[0, 1, 0, 0], [0, 1, 2, 0]]);
  const stun = level => { let v; stage([{ ...hero("A", "front-liner"), level }, plain1("Beast", {}, [melee("Bite", 5, "1d6", "piercing"), glare(`${KK}Stunned]{Stunned 1}`, { traits: ["incapacitation"] })])], [[6, 5], [5, 5]], { 1: () => { aimed(); } , 0: () => { v = st.budget; } }, [1, 20, 8]); return v; }; is("incapacitation", [stun(1), stun(3)], [2, 3]);
  /* a thing thrown or used up with no number and no wait in its text: played, but marked */
  const toss = more => power(cardOf(npc("Brute", {}, [melee("Bite", 5, "1d6", "piercing"), deed("Toss Flask", `<p>The brute throws a flask up to 20 feet away that explodes in a @Template[burst|distance:5]. Creatures within the burst take @Damage[2d6[fire]] damage with a @Check[reflex|dc:17|basic] save.${more}</p>`)])), "Toss Flask");
  is("thrown, no limit stated", [toss(""), toss(" The brute can't use Toss Flask again for 1d4 rounds.")[0]], [["part", "not played: no limit stated"], "played"]);
  /* READING TO SETTLE (README): persistent damage inside a basic save is halved and doubled with the rest. 2d6 fire (5, 4) and 1d6 persistent (3 when it comes): critical failure 18 and 3 x 2 = 6: 90 -> 66; success (12 + 5 = 17) 4 and 3 / 2 = 1: 85. The other reading leaves it whole: 3 */
  const burnt = f => { stage([hero("A", "front-liner", { hp: 90 }), plain1("Beast", {}, [melee("Bite", 5, "1d6", "piercing"), deed("Fire Breath", BREATH.replace("2d6[fire]", "2d6[fire],1d6[persistent,fire]"))])], [[6, 5], [5, 5]], { 1: aimed }, [1, 20, f, 15], [5, 4, 1, 3]); return st.hp[0]; }; is("reading to settle against Foundry: persistent damage in a basic save", [burnt(2), burnt(12)], [66, 85]);
});
/* 35. "Until the end of its next turn": given in the monster's turn, there for the whole of the hero's, gone in the monster's next. "Until its next turn": gone as the hero's turn begins */
group("lengths of its own turn", () => { const go = words => { const seen = []; stage([hero("A", "front-liner"), plain1("Beast", {}, [melee("Bite", 5, "1d6", "piercing"), glare(`${KK}Off-Guard] ${words}`)])], [[6, 5], [5, 5]], { 1: () => { aimed(); }, 0: () => seen.push(val(C.OFFGUARD, 0)), "2:1": () => seen.push(val(C.OFFGUARD, 0)) }, [1, 20, 8], null, { rounds: 2 }); return seen; };
  is("the end, and the start", [go("until the end of its next turn"), go("until the start of its next turn")], [[1, 0], [0, 0]]); });
/* 36. The Improved follow-ups cost nothing: Claw 15 + 5 hits, the try 9 + 6 = 15 succeeds. Actions left of three: 2, against 1 for the ordinary ones. And Improved Grab leaves two more Claws, at -5 and -10 */
group("Improved follow-ups", () => {
  const a = hero("A", "front-liner"), left = (fx, kind) => { stage([a, grabber([], 6, [fx])], [[5, 5], [6, 5]], { 1: () => { put(DO.STRIKE, 0, 0); put(kind, 0, 0); } }, [20, 1, 15, 9], [3]); return [st.left, st.held[0], st.prone[0], st.x[0]]; };
  is("free, and the ordinary ones not", [left("improved-grab", DO.GRAB), left("improved-knockdown", DO.KNOCKDOWN), left("improved-push", DO.PUSH), left("grab", DO.GRAB)], [[2, 1, 0, 5], [2, 0, 1, 5], [2, 0, 0, 4], [1, 1, 0, 5]]);
  is("two more Strikes after Improved Grab", stage([a, grabber([], 6, ["improved-grab"])], [[5, 5], [6, 5]], { 1: () => { put(DO.STRIKE, 0, 0); put(DO.GRAB, 0, 0); put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); } }, [20, 1, 15, 9, 2, 3], [3]).says(/Strikes with/).map(s => /rolls (.*?) =/.exec(s)[1]), ["15 + 5", "2 + 0", "3 - 5"]);
});
/* 37. "Disrupting Actions": a critical Reactive Strike disrupts a manipulate action: the actions are spent and nothing happens. F [5, 5], the beast [6, 5] with a breath that has the trait, blowing west. 19 + 9 = 28 against 15: critical: (1 + 4) x 2 = 10: 20 -> 10; no breath.
   6 + 9 = 15: a hit: 5: 15 left; the breath comes: 10 + 5 = 15 against 17 fails: 9: 20 -> 11. Without the trait nothing is set off. Standing up isn't a manipulate action: struck critically it stands all the same */
group("what a Reactive Strike stops", () => {
  const F = guard(), b = traits => plain1("Beast", {}, [melee("Bite", 5, "1d6", "piercing"), deed("Fire Breath", BREATH, { traits })]), go = (traits, ...f) => { stage([F, b(traits)], [[5, 5], [6, 5]], { 1: () => put(DO.AREA, 0, eastOf(3, 5)) }, [20, 1, ...f], [1, 5, 4]); return [st.hp[0], st.hp[1], st.left]; };
  is("an area", [go(["manipulate"], 19, 10), go(["manipulate"], 6, 10)], [[20, 10, 1], [11, 15, 1]]); stage([F, b([])], [[5, 5], [6, 5]], { 1: () => put(DO.AREA, 0, eastOf(3, 5)) }, [20, 1, 10], [5, 4]); is("no manipulate trait, no Reactive Strike", [st.hp[0], st.hp[1]], [11, 20]);
  const stood = stage([F, plain1("M")], [[5, 5], [6, 5]], { 1: () => { st.prone[1] = 1; put(DO.STAND); } }, [20, 1, 19], [1]); is("Stand, struck critically", [st.prone[1], st.hp[1], st.react[0]], [0, 10, 0]);
  const shot = stage([F, plain1("X", {}, [melee("Javelin", 5, "1d6", "piercing", ["range-30"])])], [[5, 5], [6, 5]], { 1: () => put(DO.STRIKE, 0, 0) }, [20, 1, 6, 15], [1, 2]); is("a ranged Strike, struck before it flies", shot.says(/Strike/).map(s => s.slice(0, 8)), ["F (E1)'s", "X (M1) S"]); is("both land", [st.hp[1], st.hp[0]], [15, 18]);
});
/* 38. "Demoralize": immune to that one for 10 minutes, whether it worked or not, and to nobody else: T fails on A (7 + 7 = 14 against 15); in round 3 it may not try A again, but U may, and T may try B */
group("Demoralize, once each", () => { const n = npc("T", {}, [melee("Bite", 5, "1d6", "piercing")]); n.system.skills.intimidation = { base: 7 }; n.system.details.languages = { value: ["common"] }; const T = cardOf(n), A = hero("A", "front-liner"), at = [[5, 5], [5, 7], [8, 5], [8, 7]], may = []; stage([A, A, T, T], at, { 2: () => put(DO.DEMORALIZE, 0), "3:2": () => { may.push(engine.canDemoralize(2, 0), engine.canDemoralize(2, 1), engine.canDemoralize(3, 0)); } }, [1, 1, 20, 1, 7], null, { rounds: 3 }); is("after a failure", may, [false, true, true]); });
/* 39. The shapes, square by square (x: caught), each from the published rule: a square is in when its middle is.
   BURST 10 feet at the corner (4, 4): middles within 2 squares of it: (.5, .5) .7, (1.5, .5) 1.6, (1.5, 1.5) 2.1 no.   EMANATION 10 feet from a Medium creature M on [4, 4]: from its edge: straight 1.5, (1.5, .5) 1.6, (1.5, 1.5) 2.1 no.
       ........                                                                                                               ........
       ........                                                                                                               ........
       ...xx...  row 2                                                                                                        ...xxx..  row 2
       ..xxxx..                                                                                                               ..xxxxx.
       ..xxxx..                                                                                                               ..xxMxx.
       ...xx...                                                                                                               ..xxxxx.
       ........                                                                                                               ...xxx..
   LINE 15 feet from M on [1, 1], east: [2..4, 1]. Toward the south-east it leaves M at (2, 2): along the diagonal the middles are at .7, 2.1 and 3.5 (over 3): [2, 2], [3, 3]; a square beside it, [2, 3], is .7 off the line (over .5).
   CONE 15 feet from M on [1, 1], south-east, from the corner (2, 2): right and below of it, within 3: (.5, .5) .7, (1.5, .5) 1.6, (2.5, .5) 2.5, (1.5, 1.5) 2.1, (2.5, 1.5) 2.9, (2.5, 2.5) 3.5 no:
       .......
       .M.....
       ..xxx..
       ..xxx..
       ..xx...
   From a Large creature on [1..2, 1..2] a 5-foot emanation is the ring of squares round it: straight .5, corners .7: 4 x 4 all but its own four. */
group("shapes on the grid", () => {
  const draw = (type, size, at, aim, w = 8, h = 8, big = "med") => { const m = plain1("M", { size: big }); m.areas = [{ name: "x", type, size, range: 100, traits: [], spares: null, immune: 0, parts: [], res: [] }]; const out = []; for (let y = 0; y < h; y++) { let s = ""; for (let x = 0; x < w; x++) { if (x >= at[0] && x < at[0] + m.side && y >= at[1] && y < at[1] + m.side) { s += "M"; continue; } begin(field([hero("A", "front-liner"), m], [[x, y], at])); s += engine.caught(1, 0, aim, ...at).foes ? "x" : "."; } out.push(s); } return out; };
  is("a 10-foot burst", draw("burst", 10, [0, 0], eastOf(4, 4), 8, 7), ["M.......", "........", "...xx...", "..xxxx..", "..xxxx..", "...xx...", "........"]);
  is("a 10-foot emanation", draw("emanation", 10, [4, 4], 0, 8, 8), ["........", "........", "...xxx..", "..xxxxx.", "..xxMxx.", "..xxxxx.", "...xxx..", "........"]);
  is("a 5-foot emanation from a Large creature", draw("emanation", 5, [1, 1], 0, 5, 5, "lg"), ["xxxx.", "xMMx.", "xMMx.", "xxxx.", "....."]);
  is("a 15-foot line east, and south-east", [draw("line", 15, [1, 1], eastOf(5, 1), 7, 3), draw("line", 15, [1, 1], eastOf(5, 5), 6, 6)], [[".......", ".Mxxx..", "......."], ["......", ".M....", "..x...", "...x..", "......", "......"]]);
  is("a 15-foot cone south-east", draw("cone", 15, [1, 1], eastOf(5, 5), 7, 6), [".......", ".M.....", "..xxx..", "..xxx..", "..xx...", "......."]);
});
/* 40. Directions in whole numbers. "Straight away" goes the nearest of eight ways; the edge between straight and diagonal lies at 22.5 degrees, where the short side is .4142 of the long one: 2 of 5 (.4) is straight, 5 of 12 (.4167) diagonal, 1 of 2 diagonal; and all round */
group("eight ways", () => { is("which way", [[5, 2], [12, 5], [2, 1], [-2, 1], [0, -3], [-4, -4], [-1, 9]].map(d => engine.way8(...d)), [[1, 0], [1, 1], [1, 1], [-1, 1], [0, -1], [-1, -1], [0, 1]]);
  /* no angle or root may decide who is in an area or which way a push goes: another machine could round them differently */
  const src = fs.readFileSync(new URL("engine.mjs", import.meta.url), "utf8"), part = (a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a))); is("no angles, no roots", [part("export function caught(", "\n}"), part("function shove(", "\n}")].map(s => s.length > 100 && !/Math\.(cos|sin|hypot|sqrt|atan2|SQRT)/.test(s)), [true, true]); });
/* 41. The record of a blow that is blocked: Bite 1d6+6 with a 3: 9, the shield stops 5: the block, then one damage line with what got through */
group("one damage line", () => { const s = stage([guard(), plain1("M", {}, [melee("Bite", 5, "1d6+6", "piercing")])], [[5, 5], [6, 5]], { 0: () => put(DO.RAISE), 1: () => put(DO.STRIKE, 0, 0) }, [20, 1, 15], [3]).says(/damage|blocks|->/); is("after the block", [s.length, /^F \(E1\) blocks with its shield/.test(s[0]), /->/.test(s[0]), /^4 damage.*: F \(E1\) 20 -> 16 HP\.$/.test(s[1])], [2, true, false, true]); });
/* 42. Animals and the fallen: a squeeze is tested in group 29 */

/* 31. The area rulers agree: `caught` (squares of this map) with the module's `caughtBy` over wall segments, for every shape, on made maps with creatures of two sizes */
group("areas agree with the module's", () => {
  const shapes = [["cone", 15], ["cone", 30], ["line", 30], ["line", 60], ["burst", 10], ["burst", 20], ["emanation", 10], ["emanation", 30]].map(([type, size]) => ({ type, size, range: type === "burst" ? 60 : null, name: type, traits: [], spares: null, immune: 0, parts: [], res: [] })), big = plain1("Big", { size: "lg" }), a = hero("A", "front-liner"); big.areas = shapes; const small = { ...plain1("Small"), areas: shapes }; let odd = 0, tried = 0, hits = 0;
  for (let seed = 1; seed <= 60; seed++) { const dice = new Dice(seed), map = makeMap(KINDS[seed % 3], dice, 2), at = [], who = [a, a, a, big, small], used = new Set(); for (const c of who) for (;;) { const x = dice.int(W - 1), y = dice.int(H - 1), q = []; for (let k = 0; k < c.side * c.side; k++) q.push((y + Math.floor(k / c.side)) * W + x + k % c.side); if (q.some(z => map.cells[z] > HARD || used.has(z))) continue; q.forEach(z => used.add(z)); at.push([x, y]); break; }
    begin(field(who, at, map.cells, seed)); const segs = wallSegments(map.cells);
    for (const i of [3, 4]) shapes.forEach((s, k) => { for (let z = 0; z < 6; z++) { const p = [dice.int(W), dice.int(H)], step = s.type === "emanation" ? {} : s.type === "burst" ? { at: p } : { toward: p }, me = { square: at[i], size: who[i].side }, r = aimArea(s, step, me); if (!r.ok) continue; tried++;
      const want = caughtBy(r.aim, covers(r.aim, me), who.map((c, id) => ({ id, square: at[id], size: c.side })), segs, i).filter(j => !(j === i && s.type !== "burst")); engine.caught(i, k, p[1] * 32 + p[0], ...at[i]); const got = [...engine.caughtIds]; hits += got.length; if (JSON.stringify(got) !== JSON.stringify(want)) { odd++; } } }); }
  is("who is caught", [odd, tried > 4000, hits > 1000], [0, true, true]);
});
/* 27. "Mindless": immune to all mental effects. "Construct": immune to bleed, poison, spirit, vitality and void damage, and to doomed, drained, fatigued, paralyzed, sickened and unconscious; PF2e's data lists none of
   these on the stat block and works them out from the traits, and so must the card. 6 mental and 6 poison, 12 in all: at a plain creature 12, a mindless one 6, a construct 6, both 0. 6 spirit at a construct 0; at one whose own rule takes that immunity away, 6 */
group("immunities that come with a trait", () => {
  const c = (traits, items = []) => cardOf(npc("T", { traits }, [melee("Fist", 5, "1d6", "bludgeoning"), ...items])), two = card => throughIwr([6, 6], [damageMask("mental"), damageMask("poison")], 2, card.iwr), one = card => throughIwr([6], [damageMask("spirit")], 1, card.iwr);
  is("mental and poison", [two(c([])), two(c(["mindless"])), two(c(["construct"])), two(c(["mindless", "construct"]))], [12, 6, 6, 0]);
  const soul = o => ({ type: "action", name: "Soul", system: { actionType: { value: "passive" }, description: { value: "" }, traits: { value: [] }, rules: [{ key: "Immunity", mode: "remove", type: "spirit", ...o }] } });
  is("spirit: a construct, one with a soul, and one that has it only now and then", [one(c(["construct"])), one(c(["construct"], [soul({})])), one(c(["construct"], [soul({ predicate: ["angry"] })]))], [0, 6, 0]);
  is("conditions a construct can't have", ["drained", "sickened", "paralyzed"].map(k => c(["construct"]).immune.has(k)), [true, true, true]);
});

/* 28. compare.mjs, on made-up records of made-up creatures. A Lizard (AC 15, Bite +9 1d6+2 with Grab, Tail thrown) and heroes with AC 18 and saves of +5. Every number is worked out beside its test. */
group("the comparison with a record", () => {
  const { compare } = comparing, lizard = cardOf(npc("Lizard", {}, [melee("Bite", 9, "1d6+2", "piercing", [], ["grab"]), melee("Nip", 9, "1d4-4", "piercing", ["agile"])])), find = n => n === "Lizard" ? lizard : null;
  const tok = (name, sq, o = {}) => ({ name, side: "foe", sq, w: 1, hp: 20, temp: 0, max: 20, ac: 15, saves: { fortitude: 5, reflex: 5, will: 5 }, conds: [], effects: [], shield: null, iwr: {}, traits: [], dead: false, ...o }), man = (name, sq, o = {}) => tok(name, sq, { side: "party", ac: 18, ...o });
  /* turns: [{ who, start, end, steps: [{ step, before, after, does: [cards and events] }], loose: cards in the turn, late: cards after it }] */
  const tape = (turns, itemsBy = {}) => { let t = 0, n = 0; const msgs = {}, put = c => { const id = `m${++n}`; msgs[id] = { id, t: ++t, type: null, token: null, target: null, dc: null, outcome: null, unadjusted: c.outcome ?? null, options: [], mods: [], rolls: [], item: null, itemName: null, text: "", applied: null, ...c }; return { k: "msg", id }; };
    return { msgs, shared: { itemsBy }, versions: {}, turns: turns.map((x, k) => { const start = { t: ++t, tokens: x.start }, steps = (x.steps ?? []).map(s => { const before = { t: ++t, tokens: s.before ?? x.start }, events = s.does.map(e => e.k ? e : put(e)); return { step: s.step, claim: {}, said: "", before, events, after: { t: ++t, tokens: s.after ?? x.end ?? x.start } }; }); (x.loose ?? []).forEach(put); const end = { t: ++t, tokens: x.end ?? x.start }; (x.late ?? []).forEach(put); return { n: k, round: 1, who: x.who, start, end, subs: [{ steps }], powers: [] }; }) }; };
  const d20 = (face, mod) => [{ formula: `1d20 + ${mod}`, total: face + mod, dice: [{ faces: 20, results: [face] }], instances: null }], degree = ["criticalFailure", "failure", "success", "criticalSuccess"];
  const attack = (token, target, itemName, face, bonus, dc, deg, o = {}) => ({ type: "attack-roll", token, target, itemName, item: itemName, dc, outcome: degree[deg], rolls: d20(face, bonus + (o.mods ?? []).reduce((s, x) => s + x[1], 0)), ...o, mods: [["base", bonus, "untyped"], ...(o.mods ?? [])] });
  const damage = (token, target, itemName, formula, faces, total, deg, o = {}) => ({ type: "damage-roll", token, target, itemName, item: itemName, outcome: degree[deg], rolls: [{ formula, total, dice: [{ faces: 6, results: faces }], instances: [{ type: "piercing", total: o.part ?? total, persistent: false }] }], ...o }), taken = (token, text) => ({ type: "damage-taken", token, text });
  const on = (r, kind) => { const x = r.tally[kind]; return [x.agree, x.differ, x.cantJudge]; }, see = (turns, kind, items) => on(compare(tape(turns, items), find), kind), strike = { do: "strike" };

  /* the stat block. Foundry lists a weapon that is swung and thrown as two items of one name, writes a bow's range outside its traits, and has a Strike of reach 0 that the simulator leaves out and says so: nothing differs. A bonus that is 1 off does */
  { const club = r => melee("Club", 7, "1d6+2", "bludgeoning", r), giver = cardOf(npc("Lizard", {}, [club(["shove"]), club(["thrown-10", "agile"]), melee("Bow", 7, "1d6", "piercing", ["range-increment-60", "deadly-d10"]), melee("Suck", 9, "1d4", "piercing", ["reach-0"])])), own = {}; const item = (name, bonus, traits) => { own[`i${Object.keys(own).length}`] = { name, type: "melee", bonus, traits, effects: [] }; };
    item("Club", 7, ["thrown-10", "agile"]); item("Club", 7, ["shove"]); item("Bow", 7, ["deadly-d10"]); item("Suck", 9, ["reach-0"]); const go = () => on(compare(tape([{ who: "a", start: { a: man("Ann", [0, 0]), z: tok("Lizard", [1, 0]) } }], { Lizard: own }), () => giver), "stat block"); is("the same stat block", go(), [1, 0, 0]); own.i2.bonus = 8; is("a bonus 1 off", go(), [0, 1, 0]); }

  /* "at least 1 damage": 1d4-4 with a face of 2 is -2, so 1. Foundry's card says 1 in all, and 0 in its one part. AC 18; 10 + 9 = 19 hits */
  { const start = { z: tok("Lizard", [1, 0]), a: man("Ann", [0, 0]) }, after = { ...start, a: man("Ann", [0, 0], { hp: 19 }) }, does = [attack("z", "a", "Nip", 10, 9, 18, 2), damage("z", "a", "Nip", "1d4 - 4", [2], 1, 2, { part: 0 }), taken("a", "Ann takes 1 damage.")]; is("never less than 1, by the card's total", see([{ who: "z", start, end: after, steps: [{ step: strike, does }] }], "damage roll"), [1, 0, 0]); }

  /* "Shield Block", told by the damage card. Bite 1d6+2, face 6: 8, hardness 5: 3 come through. And face 1: 3, all of it stopped. A shield held up makes AC 18 + 2 = 20: 12 + 9 = 21 hits */
  { const held = o => man("Ann", [0, 0], { ac: 20, shield: { raised: true, hardness: 5 }, effects: [{ id: "e1", slug: "effect-raise-a-shield" }], ...o }), clean = man("Ann", [0, 0], { shield: { raised: false, hardness: 5 } }), z = tok("Lizard", [1, 0]);
    const go = (face, hp, text) => { const r = compare(tape([{ who: "a", start: { a: clean, z }, end: { a: held(), z } }, { who: "z", start: { a: held(), z }, end: { a: held({ hp }), z }, steps: [{ step: strike, does: [attack("z", "a", "Bite", 12, 9, 20, 2), damage("z", "a", "Bite", "1d6 + 2", [face], face + 2, 2), taken("a", text)] }] }]), find); return [on(r, "HP change"), on(r, "HP over a turn")]; };
    is("a shield that stops some", go(6, 17, "Ann 's shield absorbs 5 damage, with an additional 3 making it through. Their shield is also damaged for 3."), [[1, 0, 0], [1, 0, 0]]); is("and all", go(1, 20, "Ann is unscathed, their shield completely absorbing 3 damage."), [[1, 0, 0], [1, 0, 0]]);
    is("a shield said to stop too much is still a difference", go(6, 19, "Ann 's shield absorbs 7 damage, with an additional 1 making it through.")[0], [0, 1, 0]); }

  /* a hero's Sneak Attack is read from its own damage card: 1d6 and 1d6 more at a prone foe (AC 15 - 2 = 13), faces 2 and 5: 7. 10 + 7 = 17 hits */
  { const start = { a: man("Ann", [0, 0]), z: tok("Lizard", [4, 0], { conds: [{ id: "c", slug: "prone" }] }) }, bow = ["item:ranged", "item:range-increment:60", "item:damage-dice:1", "item:damage:die:faces:6", "item:damage:type:piercing"];
    is("Sneak Attack", see([{ who: "a", start, loose: [attack("a", "z", "Bow", 10, 7, 13, 2, { options: bow }), damage("a", "z", "Bow", "1d6 + 1d6", [2, 5], 7, 2, { options: bow, text: "Damage Roll: Bow ( Hit ) Sneak Attack +1d6 7" }), taken("z", "Lizard takes 7 damage.")] }], "damage roll"), [1, 0, 0]); }

  /* "Sickened" 2, come upon a hero in its own turn: no step shows it, the card itself does. 10 + 7 - 2 = 15 against AC 15: a hit. The penalty Foundry's card takes must still be the condition's: with sickened 2 and -1 they differ */
  { const start = { a: man("Ann", [0, 0]), z: tok("Lizard", [1, 0]) }, go = (v, deg) => see([{ who: "a", start, loose: [attack("a", "z", "Club", 10, 7, 15, deg, { mods: [["sickened", v, "status"]], options: ["self:condition:sickened", "self:condition:sickened:2"] })] }], "attack roll"); is("a condition from the card", [go(-2, 2), go(-1, 2)], [[1, 0, 0], [0, 1, 0]]); }

  /* a save's own card: Fortitude +5, frightened 2: 12 + 5 - 2 = 15 against DC 15 a success; Foundry's 16 would differ, and so would calling it a failure */
  { const start = { a: man("Ann", [0, 0]), z: tok("Lizard", [1, 0]) }, scared = { ...start, a: man("Ann", [0, 0], { conds: [{ id: "f", slug: "frightened", value: 2 }] }) }, go = (total, deg) => see([{ who: "z", start }, { who: "z", start: scared, loose: [{ type: "saving-throw", token: "a", target: "a", dc: 15, outcome: degree[deg], mods: [["con", 2, "ability"], ["proficiency", 3, "proficiency"], ["frightened", -2, "status"]], options: ["self:condition:frightened", "self:condition:frightened:2"], rolls: [{ ...d20(12, 3)[0], total }] }] }], "saving throw");
    is("a saving-throw card", [go(15, 2), go(16, 2), go(15, 1)], [[1, 0, 0], [0, 1, 0], [0, 1, 0]]); }

  /* a condition that hangs on an effect the simulator doesn't play (an affliction's stage) can't be judged, coming or going; one that hangs on nothing is a difference */
  { const a = o => man("Ann", [0, 0], o), z = tok("Lizard", [1, 0]), ill = { conds: [{ id: "c", slug: "enfeebled", value: 1, by: "v" }], effects: [{ id: "v", slug: "Lizard Venom (stage 1)" }] }, bare_ = { conds: [{ id: "c", slug: "enfeebled", value: 1 }] };
    is("from an affliction", see([{ who: "z", start: { a: a(), z } }, { who: "z", start: { a: a(ill), z } }, { who: "z", start: { a: a(), z } }], "conditions"), [0, 0, 2]); is("from nowhere", see([{ who: "z", start: { a: a(), z } }, { who: "z", start: { a: a(bare_), z } }], "conditions"), [0, 1, 0]);
    /* after a save the simulator has no power for; and from a spell a monster cast under a step that isn't an attack */
    is("after an unplayed save", see([{ who: "a", start: { a: a(), z }, end: { a: a(bare_), z }, loose: [{ type: "saving-throw", token: "a", target: "a", dc: 15, outcome: "failure", mods: [["con", 2, "ability"], ["proficiency", 3, "proficiency"]], rolls: d20(5, 5) }] }], "conditions"), [0, 0, 1]);
    is("a condition the simulator doesn't have, ending", see([{ who: "z", start: { a: a({ conds: [{ id: "d", slug: "deafened" }] }), z } }, { who: "z", start: { a: a(), z } }], "conditions"), [0, 0, 1]); }

  /* a spell a monster cast whose cards came under the step in which it spoke: what it left can't be judged either */
  { const z = tok("Lizard", [1, 0]), a = o => ({ a: man("Ann", [0, 0], o), z }); is("a spell under another step", see([{ who: "z", start: a({}), end: a({ conds: [{ id: "f", slug: "frightened", value: 2 }] }), steps: [{ step: { do: "say" }, does: [{ k: "item+", token: "a", id: "f", type: "condition", slug: "frightened", value: 2 }] }] }], "conditions"), [0, 0, 1]); }
  /* "Grapple", critical failure: 2 + 5 = 7 against Fortitude DC 15, 8 under is a failure; 1 + 5 = 6, 9 under, and the natural 1 makes it critical. The target chooses: grab the grappler, or make it fall prone. Foundry did neither (a difference with its own reason), made it prone (agrees), or had it grabbed (the other choice: not judged) */
  { const z = tok("Lizard", [1, 0]), go = o => { const r = compare(tape([{ who: "a", start: { a: man("Ann", [0, 0]), z }, end: { a: man("Ann", [0, 0], o), z }, loose: [{ type: "skill-check", token: "a", target: "z", dc: 15, outcome: "criticalFailure", options: ["action:grapple", "item:trait:attack"], mods: [["str", 2, "ability"], ["proficiency", 3, "proficiency"]], rolls: d20(1, 5) }] }]), find); return [on(r, "conditions"), Object.keys(r.tally.conditions.differBy)]; };
    is("a Grapple gone wrong", [go({}), go({ conds: [{ id: "p", slug: "prone" }] }), go({ conds: [{ id: "g", slug: "grabbed", by: "e" }], effects: [{ id: "e", slug: "Grabbed by Lizard", by: "z" }] })], [[[0, 1, 0], ["a critical failure to Grapple, and the target chose nothing"]], [[1, 0, 0], []], [[0, 0, 1], []]]); }

  /* "Grab" on one it already holds extends the hold, with no roll. A hold lasts to the end of its maker's next turn: taken before turn 1 it would be gone after turn 2; kept up in turn 2 it is there in turn 3 */
  { const by = { conds: [{ id: "g", slug: "grabbed", by: "e" }], effects: [{ id: "e", slug: "Grabbed by Lizard", by: "z" }] }, by2 = { conds: [{ id: "g2", slug: "grabbed", by: "e2" }], effects: [{ id: "e2", slug: "Grabbed by Lizard", by: "z" }] }, z = tok("Lizard", [1, 0]), h = o => ({ a: man("Ann", [0, 0], o), z });
    const does = [{ k: "item-", token: "a", id: "e", type: "effect", slug: "Grabbed by Lizard" }, { k: "item-", token: "a", id: "g", type: "condition", slug: "grabbed" }, { k: "item+", token: "a", id: "e2", type: "effect", slug: "Grabbed by Lizard" }, { k: "item+", token: "a", id: "g2", type: "condition", slug: "grabbed" }];
    const go = keep => see([{ who: "z", start: h({}), end: h(by), steps: [{ step: { do: "say" }, does: does.slice(2).map((e, k) => ({ ...e, id: "eg"[k] })) }] }, { who: "z", start: h(by), end: h(keep ? by2 : by), steps: keep ? [{ step: { do: "ability", item: "grab", itemName: "Grab" }, does, after: h(by2) }] : [] }, { who: "a", start: h(keep ? by2 : by), end: h(keep ? by2 : by) }], "conditions"); is("a hold kept up, and one that should have ended", [go(true), go(false)], [[0, 0, 1], [0, 1, 1]]); }   /* (the first Grab came with no card, so how it began is the one that can't be judged) */

  /* "Restrained": no attack actions but Escape. A Strike by someone restrained may not be made; what it rolled is judged all the same: 10 + 7 = 17 against 15 hits, 1d6+3 with a face of 4 is 7 */
  { const tied = { conds: [{ id: "g", slug: "restrained", by: "e" }], effects: [{ id: "e", slug: "Restrained by Lizard", by: "z" }] }, z = tok("Lizard", [1, 0]), club = ["item:damage-dice:1", "item:damage:die:faces:6"], r = compare(tape([{ who: "z", start: { a: man("Ann", [0, 0]), z } }, { who: "a", start: { a: man("Ann", [0, 0], tied), z }, loose: [attack("a", "z", "Club", 10, 7, 15, 2, { options: club }), damage("a", "z", "Club", "1d6 + 3", [4], 7, 2, { options: club, mods: [["str", 3, "ability"]] }), taken("z", "Lizard takes 7 damage.")] }]), find);
    is("a Strike while restrained", [on(r, "attack allowed"), Object.keys(r.tally["attack allowed"].differBy), on(r, "attack roll"), on(r, "damage roll"), on(r, "HP change")], [[0, 1, 0], ["the attacker is restrained"], [1, 0, 0], [1, 0, 0], [1, 0, 0]]); }

  /* cover from someone in between that Foundry didn't give has a reason of its own: AC 15 + 1 = 16 against its 15 */
  { const start = { a: man("Ann", [0, 0]), b: man("Bob", [2, 0]), z: tok("Lizard", [4, 0]) }, r = compare(tape([{ who: "a", start, loose: [attack("a", "z", "Bow", 10, 7, 15, 2, { options: ["item:ranged", "item:range-increment:60"] })] }]), find); is("cover Foundry didn't give", r.tally["attack roll"].differBy, { "a creature between: Foundry gave no cover": 1 }); }

  /* a hero's own turn shows only its first and last square. Ann goes from [0, 4] to [2, 1], across the Lizard at [3, 1] from Bob at [4, 1]: from there she flanks, AC 13. Foundry says 15: she may have Struck from [3, 2] or the like and walked on, so it can't be judged. AC 12 is right from no square: a difference */
  { const z = tok("Lizard", [3, 1]), b = man("Bob", [4, 1]), go = dc => see([{ who: "a", start: { a: man("Ann", [0, 4]), b, z }, end: { a: man("Ann", [2, 1]), b, z }, loose: [attack("a", "z", "Club", 10, 7, dc, 2)] }], "attack roll"); is("a square in between", [go(13), go(15), go(12)], [[1, 0, 0], [0, 0, 1], [0, 1, 0]]); }

  /* a creature that isn't in the data is read from the record: its Strikes, AC and saves are there. Spit +8, 11 + 8 = 19 against 18: a hit. (Its stat block is still nothing to compare.) Its damage dice are on no stat block in the record, so they come from the card: 1d6+1, face 3: 4 */
  { const own = { Ghoulfish: { i: { name: "Slap", type: "melee", bonus: 8, traits: ["agile"], effects: [] } } }, start = { q: tok("Ghoulfish", [1, 0]), a: man("Ann", [0, 0]) }, o = { options: ["item:damage-dice:1", "item:damage:die:faces:6", "item:damage:type:piercing"] }, r = compare(tape([{ who: "q", start, end: { ...start, a: man("Ann", [0, 0], { hp: 16 }) }, steps: [{ step: strike, does: [attack("q", "a", "Slap", 11, 8, 18, 2, o), damage("q", "a", "Slap", "1d6 + 1", [3], 4, 2, { ...o, mods: [["base", 1, "untyped"]] }), taken("a", "Ann takes 4 damage.")] }] }], own), find);
    is("a creature from the record", [on(r, "stat block"), on(r, "attack roll"), on(r, "damage roll"), on(r, "HP change")], [[0, 0, 1], [1, 0, 0], [1, 0, 0], [1, 0, 0]]); }

  /* a note that someone is immune to a power for a while changes no number: AC 15 against Foundry's 14 is a difference, not something to shrug at */
  { const start = { a: man("Ann", [0, 0]), z: tok("Lizard", [1, 0]) }, noted = { ...start, z: tok("Lizard", [1, 0], { effects: [{ id: "n", slug: "Immune: Croak" }], conds: [{ id: "w", slug: "deafened" }] }) }; is("a harmless marker", see([{ who: "z", start }, { who: "a", start: noted, loose: [attack("a", "z", "Club", 10, 7, 14, 2)] }], "attack roll"), [0, 1, 0]); }

  /* "Persistent Damage" at the end of a turn: 1d4 fire, face 3: 3 damage; then a flat check, DC 15: a 14 lets it go on, a 15 ends it. Foundry ending it on a 14 would differ */
  { const z = tok("Lizard", [3, 0]), hot = o => ({ a: man("Ann", [0, 0], { conds: [{ id: "p", slug: "persistent-damage", value: "1d4" }], ...o }), z }), opt = ["item:origin:condition:persistent-damage", "item:origin:condition:persistent-damage:fire"];
    const go = (face, ends) => { const lit = [{ k: "item+", token: "a", id: "p", type: "condition", slug: "persistent-damage", value: "1d4" }], r = compare(tape([{ who: "z", start: { a: man("Ann", [0, 0]), z }, end: hot(), steps: [{ step: { do: "say" }, does: lit }] }, { who: "a", start: hot(), late: [{ token: "a", text: "Persistent Damage (1d4 fire) 3", rolls: [{ formula: "1d4 persistent fire", total: 3, dice: [{ faces: 4, results: [3] }], instances: [{ type: "fire", total: 3, persistent: true }] }] }, { ...taken("a", "Ann takes 3 damage."), options: opt }, { type: "flat-check", token: "a", dc: 15, options: opt, rolls: d20(face, 0), outcome: face >= 15 ? "success" : "failure" }] }, { who: "z", start: ends ? { a: man("Ann", [0, 0], { hp: 17 }), z } : hot({ hp: 17 }) }]), find); return [on(r, "damage roll"), on(r, "HP change"), on(r, "conditions").slice(0, 2)]; };
    is("it goes on, it ends, and ends when it shouldn't", [go(14, false), go(15, true), go(14, true)], [[[1, 0, 0], [1, 0, 0], [0, 0]], [[1, 0, 0], [1, 0, 0], [1, 0]], [[1, 0, 0], [1, 0, 0], [0, 1]]]); }
});
/* 29. The shapes PF2e's own data has since 8.x (8.7.2). A Strike on a stat block holds its own dice only; what a rune, a material or an ability adds is worked out from the weapon it is linked to and the rule
   elements of the abilities. All made up; only the field names are PF2e's. What each card should say was worked out by hand first and stands beside it. */
group("data of 8.7.2", () => {
  const arm = (id, more = {}) => ({ _id: id, type: "weapon", name: "Arm", system: { quantity: 1, category: "martial", baseItem: "arm", runes: { potency: 1, property: [], striking: 0 }, material: { type: null, grade: null }, ...more } }), held = (s, id = "w1") => ({ ...s, _id: s._id ?? "m" + id, flags: { pf2e: { linkedWeapon: id } } });
  const skill = (name, rules, text = "", kind = "passive") => ({ type: "action", name, system: { actionType: { value: kind }, actions: { value: null }, description: { value: text }, traits: { value: [] }, rules } }), blade = (more = {}, traits = []) => held({ ...melee("Blade", 9, "2d6+4", "slashing", traits), ...more });
  const card = (items, o = {}, name = "Brute") => cardOf(npc(name, o, items)), dice = s => [...s.parts, ...s.pers].map(p => `${p.n}d${p.d}${p.flat ? `+${p.flat}` : ""} ${p.type}${p.pers ? " lasting" : ""}`), why = (c, n) => { const p = c.powers.find(x => x.name === n); return [p?.verdict, p?.why]; };
  const own = (range, name = "Spit") => { const m = melee(name, 5, "1d6", "acid", ["acid"]); m.system.range = range; return m; };
  /* a range in a field of its own and no weaponType: an increment of 40 (six of them: 240), or a plain 30; null: a melee Strike */
  is("range in its own field", [own({ increment: 40, max: null }), own({ increment: null, max: 30 }), own(null)].map(m => { const s = card([m]).strikes[0]; return [s.ranged, s.inc, s.max, s.reach]; }), [[true, 40, 240, 0], [true, 0, 30, 0], [false, 0, 0, 5]]);
  /* "thrown-20" is the throw and only the throw: a spear that is swung too is two items of one weapon, so two Strikes, not three, and once its one spear is thrown neither is left. A rock with no melee twin is never swung */
  { const spear = t => held({ ...melee("Spear", 7, "1d6+2", "piercing", t), _id: "s" + t.length }), c = card([spear([]), spear(["thrown-20"]), arm("w1")]); is("a spear, swung and thrown", c.strikes.map(s => [s.ranged, s.inc, s.stock, s.pool, s.kept]), [[false, 0, 1, 0, false], [true, 20, 1, 0, true]]);
    const rock = card([melee("Rock", 5, "1d4", "bludgeoning", ["thrown-10"]), melee("Fist", 5, "1d4", "bludgeoning")]); is("a rock is only thrown", rock.strikes.filter(s => s.name === "Rock").map(s => [s.ranged, s.kept]), [[true, false]]);
    const plain_ = card([melee("Mug", 5, "1d4", "bludgeoning"), melee("Mug", 5, "1d4", "bludgeoning", ["thrown-10"])]); is("with no weapon item, the twin is known by its name", plain_.strikes.map(s => [s.ranged, s.kept]), [[false, false], [true, true]]); }
  /* runes stand on the linked weapon: frost 1d6 cold, wounding 1d6 persistent bleed, holy 1d4 spirit and the holy trait (once a hit: what a weakness to holy answers). The critical effect of frost isn't played */
  { const runed = (...property) => card([blade(), arm("w1", { runes: { potency: 1, property, striking: 1 } })]); is("a frost rune's dice", [dice(runed("frost").strikes[0]), why(runed("frost"), "Blade")], [["2d6+4 slashing", "1d6 cold"], ["part", "not played: the frost rune's critical effect"]]);
    is("a wounding rune's", [dice(runed("wounding").strikes[0]), why(runed("wounding"), "Blade")[0]], [["2d6+4 slashing", "1d6 bleed lasting"], "played"]); const holy = runed("holy").strikes[0]; is("a holy rune's", [dice(holy), holy.parts.every(p => p.mask === damageMask(p.type, ["holy"]))], [["2d6+4 slashing", "1d4 spirit"], true]);
    is("a rune this file has no rule for is named", [dice(runed("keen").strikes[0]), why(runed("keen"), "Blade")], [["2d6+4 slashing"], ["part", "not played: the keen rune"]]);
    /* a Strike told not to take its weapon's runes doesn't. And one shape has an object with an empty name where the list should be */
    const alone = blade(); alone.flags.pf2e.syncWeaponFeatures = false; is("a Strike that doesn't take them", dice(card([alone, arm("w1", { runes: { property: ["frost"] } })]).strikes[0]), ["2d6+4 slashing"]); is("a list of runes that is no list", why(card([blade(), arm("w1", { runes: { property: { 0: "" } } })]), "Blade"), ["played", ""]); }
  /* a returning rune, on the weapon or given by an ability to one kind of weapon: throws without end */
  { const thrown = held(melee("Axe", 7, "1d6", "slashing", ["thrown-10"])), give = skill("Loyal Axe", [{ key: "AdjustStrike", mode: "add", property: "property-runes", definition: ["item:base:arm"], value: "returning" }]); is("returning", [card([thrown, arm("w1", { runes: { property: ["returning"] } })]), card([thrown, arm("w1"), give]), card([thrown, arm("w1")])].map(c => [c.strikes[0].stock, why(c, "Axe")[0]]), [[-1, "played"], [-1, "played"], [1, "played"]]); }
  /* an ability that puts a rune on Strikes: on all; on all but the unarmed; only while it is switched on (so not as the stat block stands) */
  { const fist = melee("Fist", 7, "1d4", "bludgeoning", ["unarmed"]), give = (definition, predicate) => skill("Cold Hands", [{ key: "AdjustStrike", mode: "add", property: "property-runes", value: "frost", ...(definition ? { definition } : {}), ...(predicate ? { predicate } : {}) }]), cold = c => c.strikes.map(s => s.parts.length - 1);
    const all = card([blade(), fist, arm("w1"), give()]); is("a rune from an ability", [cold(all), cold(card([blade(), fist, arm("w1"), give([{ not: "item:category:unarmed" }])])), cold(card([blade(), fist, arm("w1"), give(null, ["cold-hands"])]))], [[1, 1], [1, 0], [0, 0]]); is("and the ability says so", why(all, "Cold Hands"), ["part", "not played: anything but what it adds to the Strikes as the stat block stands"]); }
  /* what a weapon is made of counts for weaknesses, and isn't a trait on the Strike any more. An ability can say it too */
  { const silver = card([blade(), arm("w1", { material: { type: "silver", grade: "low" } })]).strikes[0], iron = card([blade(), arm("w1"), skill("Iron Hand", [{ key: "AdjustStrike", mode: "add", property: "materials", value: "cold-iron" }])]).strikes[0]; is("materials", [silver.parts[0].mask, iron.parts[0].mask, silver.traits], [damageMask("slashing", ["silver"]), damageMask("slashing", ["cold-iron"]), []]); }
  /* dice an ability always adds to a Strike it names; those only on a critical hit, or of a kind not played, are named instead; those that ask for something aren't added */
  { const give = r => card([blade(), melee("Fist", 7, "1d4", "bludgeoning", ["unarmed"]), arm("w1"), skill("Venom Coat", [{ key: "DamageDice", selector: "blade-damage", diceNumber: 4, dieSize: "d4", damageType: "poison", category: "persistent", ...r }])]);
    is("dice from an ability", give({}).strikes.map(dice), [["2d6+4 slashing", "4d4 poison lasting"], ["1d4 bludgeoning"]]); is("only on a critical hit", [dice(give({ critical: true }).strikes[0]), why(give({ critical: true }), "Blade")], [["2d6+4 slashing"], ["part", "not played: extra dice on a critical hit (Venom Coat)"]]); is("only against some", dice(give({ predicate: ["target:condition:off-guard"] }).strikes[0]), ["2d6+4 slashing"]); }
  /* a trait an ability gives */
  is("a trait from an ability", card([blade(), arm("w1"), skill("Light Touch", [{ key: "ItemAlteration", itemType: "melee", mode: "add", property: "traits", predicate: ["item:base:arm"], value: "agile" }])]).strikes[0].agile, true);
  /* a creature that changes shape: its jaws are a rule element of that ability, there in every shape but the humanoid one; the fist only in that one. It stands in its hybrid shape. The Grab is a note on the claw's damage */
  { const strike = (slug_, die, traits, predicate) => ({ key: "Strike", slug: slug_, label: "X.Y", attackModifier: 13, damage: { base: { damageType: "piercing", dice: 1, die, modifier: 7 } }, traits, predicate }), not = [{ not: "shape:humanoid" }];
    const c = card([skill("Shift", [{ key: "RollOption", option: "shape", alwaysActive: true, toggleable: true, selection: "hybrid", suboptions: [{ value: "hybrid" }, { value: "humanoid" }] }, strike("fist", "d4", ["unarmed"], ["shape:humanoid"]), strike("jaws", "d12", ["reach-10", "unarmed"], not), strike("claw", "d10", "agile", not), { key: "Note", selector: "claw-damage", predicate: [{ or: ["shape:animal", "shape:hybrid"] }], text: "@Localize[PF2E.NPC.Abilities.Glossary.Grab]" }], "", "action")]);
    is("Strikes that a shape gives", [c.strikes.map(s => [s.name, s.bonus, dice(s)[0], s.reach, s.agile, s.grab]), c.unfit, why(c, "Grab")[0]], [[["Jaws", 13, "1d12+7 piercing", 10, false, 0], ["Claw", 13, "1d10+7 piercing", 5, true, 1]], null, "played"]); is("a Tiny one's reach", card([skill("Shift", [strike("jaws", "d4", [], [])])], { size: "tiny" }).strikes.map(s => s.reach), [0]); }   /* until tier 3: no Strike at all */
  /* an immunity, weakness or resistance that is a rule element of an ability */
  { const iwr = (...rules) => card([blade(), arm("w1"), skill("Hide", rules)]).iwr; is("a resistance from an ability", iwr({ key: "Immunity", type: "fire" }, { key: "Resistance", type: "physical", value: 5 }, { key: "Weakness", type: "cold", value: 3, predicate: ["wet"] }), readIwr({ immunities: [{ type: "fire" }], resistances: [{ type: "physical", value: 5 }] })); }
  /* an object that another creature moves (it has the immunities of an object) is no monster of its level 0: it isn't put in fights */
  is("an object isn't a foe of its own", [card([blade(), arm("w1")], { imm: [{ type: "object-immunities" }] }).unfit !== null, card([blade(), arm("w1")]).unfit], [true, null]);
  /* a save link with more behind "basic" */
  { const c = card([melee("Coil", 7, "1d6", "bludgeoning", [], ["grab"]), skill("Greater Constrict", [], "<p>@Damage[2d8+6[bludgeoning]], @Check[fortitude|dc:24|basic|options:inflicts:unconscious]</p>", "action")]); is("Constrict with options behind its save", [c.constrict?.dc, c.constrict?.parts.map(p => [p.n, p.d, p.flat])], [24, [[2, 8, 6]]]); }
  /* "pushed downward 20 feet (40 feet on a critical failure)": no push over the ground at all */
  { const c = card([blade(), arm("w1"), skill("Stonefall", [], "<p>The brute calls stones in a @Template[burst|distance:10] within 60 feet. Creatures in the area take @Damage[4d8[bludgeoning]] damage with a @Check[reflex|dc:20|basic] save. A creature that fails is also pushed downward 20 feet (40 feet on a critical failure).</p>", "action")]); is("pushed downward isn't pushed away", [c.areas.map(a => a.res.map(r => r.push)), why(c, "Stonefall")[0]], [[[0, 0, 0, 0]], "part"]); }
  /* where the data came from: the version stands in SOURCE.txt beside the commit */
  { const f = fileURLToPath(new URL("out/source-test.txt", import.meta.url)); fs.mkdirSync(fileURLToPath(new URL("out", import.meta.url)), { recursive: true }); fs.writeFileSync(f, "Version: 1.2.3\nCommit: abc\nFetched: today\n"); is("version and commit", cardsFile.dataSource(f), { version: "1.2.3", commit: "abc", fetched: "today" }); fs.rmSync(f); }
});
/* ======== TIER 3 ======== */
/* 43. What a weapon's traits do in a fight. Each is stated in the README's list. */
const soft = (o, iwr) => ({ ...hero("A", "front-liner", o), iwr: readIwr(iwr) }), verdictOf = (item, o = {}, more = []) => power(cardOf(npc("X", o, [item, ...more])), item.name);
/* hits(cards, at, puts, faces, damage): the beast is the last card and goes first; its steps are puts; out: HP of card 0 */
const beastGoes = (cards, at, puts, faces, damage, o = {}) => { const n = cards.length - 1; return stage(cards, at, { [n]: () => puts.forEach(p => put(...p)) }, [...cards.map((_, k) => k === n ? 20 : 1), ...faces], damage, o); };
group("versatile", () => {
  /* Blade +5 1d6 slashing, versatile P, at someone who resists slashing 5: 15 + 5 = 20 hits 18; face 4: as piercing 4 come through (as slashing 0). Resisting both by 5: 0. No resistance: its own type */
  const go = (traits, iwr) => { beastGoes([soft({}, iwr), plain1("M", {}, [melee("Blade", 5, "1d6", "slashing", traits)])], [[5, 5], [6, 5]], [[DO.STRIKE, 0, 0]], [15], [4]); return st.hp[0]; }, no = (...t) => ({ resistances: t.map(x => w(x, 5)) });
  is("it takes the type that gets through", [go(["versatile-p"], no("slashing")), go([], no("slashing")), go(["versatile-p"], no("slashing", "piercing")), go(["versatile-p"], {})], [16, 20, 20, 16]); is("and a weakness is used", go(["versatile-p"], { weaknesses: [w("piercing", 5)] }), 11);
  is("the card says played", [verdictOf(melee("Blade", 5, "1d6", "slashing", ["versatile-p"])), verdictOf(melee("Blade", 5, "1d6", "slashing", ["versatile-fire"]))], [["played", ""], ["played", ""]]);
});
group("sweep and backswing", () => {
  /* Axe +5: the first at A: 2 + 5 = 7 misses. The second: 17 + 5 - 5 = 17 against 18, and 18 with the +1. Sweep: only at someone else than A; backswing: at anyone, after the miss, and only once: a third at A, 19 + 5 - 10 = 14 */
  const go = (t, second) => { beastGoes([hero("A", "front-liner"), hero("B", "front-liner"), plain1("M", {}, [melee("Axe", 5, "1d6", "slashing", t)])], [[5, 5], [7, 5], [6, 5]], [[DO.STRIKE, 0, 0], [DO.STRIKE, 0, second]], [2, 17], [3]); return 40 - st.hp[0] - st.hp[1]; };
  is("sweep: another target, the same", [go(["sweep"], 1), go(["sweep"], 0), go([], 1)], [3, 0, 0]); is("backswing: after a miss", [go(["backswing"], 0), go(["backswing"], 1)], [3, 3]);
  /* after a hit no bonus: 15 + 5 = 20 hits (3), then 17 is a miss again. After miss, hit with the +1, the third has none: 23 is needed on the die at -10 and +5: 18 against AC 13 (18 + 5 - 10 = 13): a hit without it, 17 a miss */
  const s = beastGoes([hero("A", "front-liner"), plain1("M", {}, [melee("Axe", 5, "1d6", "slashing", ["backswing"])])], [[5, 5], [6, 5]], [[DO.STRIKE, 0, 0], [DO.STRIKE, 0, 0]], [15, 17], [3, 3]); is("backswing: not after a hit", st.hp[0], 17);
  is("sweep and backswing are played", ["sweep", "backswing"].map(t => verdictOf(melee("Axe", 5, "1d6", "slashing", [t]))[0]), ["played", "played"]);
});
group("forceful, backstabber", () => {
  /* Pick +5 2d6 at AC 10: 8 + 5 = 13, 13 + 5 - 5 = 13, 18 + 5 - 10 = 13: three hits. Every die shows 1: 2; then + 2 (two weapon dice): 4; then + 4: 6. In all 12: 20 -> 8 */
  const go = t => { beastGoes([hero("A", "front-liner", { ac: 10 }), plain1("M", {}, [melee("Pick", 5, "2d6", "slashing", t)])], [[5, 5], [6, 5]], [[DO.STRIKE, 0, 0], [DO.STRIKE, 0, 0], [DO.STRIKE, 0, 0]], [8, 13, 18], [1, 1, 1, 1, 1, 1]); return st.hp[0]; }; is("forceful: 2, 4, 6", [go(["forceful"]), go([])], [8, 14]);
  /* Knife +5 1d6, face 3, backstabber: at someone prone (AC 16) 3 + 1 = 4; standing 3; critical at someone prone (natural 20): (3 + 1) x 2 = 8; and none against one immune to precision */
  const stab = (prone, face, iwr = {}) => { const c = [soft({}, iwr), plain1("M", {}, [melee("Knife", 5, "1d6", "piercing", ["backstabber"])])]; stage(c, [[5, 5], [6, 5]], { 1: () => { st.prone[0] = prone; put(DO.STRIKE, 0, 0); } }, [1, 20, face], [3]); return 20 - st.hp[0]; }; is("backstabber", [stab(1, 15), stab(0, 15), stab(1, 20), stab(1, 15, { immunities: [{ type: "precision" }] })], [4, 3, 8, 3]);
  is("both are played", ["forceful", "backstabber"].map(t => verdictOf(melee("Pick", 5, "2d6", "slashing", [t]))[0]), ["played", "played"]);
});
group("concussive and volley", () => {
  /* Shot 1d6 piercing, face 6, concussive: the weaker of the resistances to piercing and bludgeoning: piercing 5 only: all 6; both 5: 1; immune to piercing: 6. A weakness is to its own type: piercing 5: 11 */
  const go = (t, iwr) => { beastGoes([soft({}, iwr), plain1("M", {}, [melee("Shot", 5, "1d6", "piercing", ["range-increment-60", ...t])])], [[5, 5], [8, 5]], [[DO.STRIKE, 0, 0]], [15], [6]); return 20 - st.hp[0]; };
  is("concussive", [go(["concussive"], { resistances: [w("piercing", 5)] }), go([], { resistances: [w("piercing", 5)] }), go(["concussive"], { resistances: [w("piercing", 5), w("bludgeoning", 5)] }), go(["concussive"], { immunities: [{ type: "piercing" }] }), go(["concussive"], { weaknesses: [w("piercing", 5)] })], [6, 1, 1, 6, 11]);
  /* volley 30: -2 at 30 feet or nearer: +5 becomes +3; at 35 feet +5 */
  const bonus = x => { begin(field([hero("A", "front-liner"), plain1("M", {}, [melee("Bow", 5, "1d6", "piercing", ["range-increment-100", "volley-30"])])], [[0, 5], [x, 5]])); attackNumbers(1, st.card[1].strikes[0], 0, x, 5, 0); return atk.bonus; }; is("volley", [bonus(6), bonus(7)], [3, 5]);
  is("played", ["concussive", "volley-30"].map(t => verdictOf(melee("Bow", 5, "1d6", "piercing", ["range-increment-60", t]))[0]), ["played", "played"]);
});
group("two hands", () => {
  /* Staff 1d4+2, two-hand d8, with the rule elements PF2e writes for the switch: both hands, so 1d8+2, when it carries no shield; 1d4+2 beside one. Both ways of writing it */
  const staff = rules => { const s = melee("Staff", 5, "1d4+2", "bludgeoning", ["two-hand-d8"]); s.system.rules = rules; return s; }, sw = { domain: "damage", key: "RollOption", label: "x", option: "two-handed", toggleable: true }, up = { key: "DamageAlteration", mode: "upgrade", predicate: ["two-handed"], property: "dice-faces", selectors: ["{item|_id}-damage"], value: 8 }, over = { key: "DamageDice", override: { dieSize: "d8" }, predicate: ["two-handed"], selector: "{item|_id}-damage" };
  const shield = { type: "shield", name: "Shield", system: { acBonus: 2, hardness: 5, hp: { max: 20 } } }, see = (rules, more = []) => { const c = cardOf(npc("X", {}, [staff(rules), ...more])); return [c.strikes[0].parts[0].d, c.powers[0].verdict]; }; is("two-hand", [see([sw, up]), see([sw, over]), see([]), see([sw, up], [shield])], [[8, "played"], [8, "played"], [8, "played"], [4, "played"]]);
  /* the switch PF2e writes for a versatile weapon is no more than the trait */
  const v = melee("Sword", 5, "1d6", "piercing", ["versatile-s"]); v.system.rules = [{ key: "RollOption", label: "x", option: "versatile-s-sword", toggleable: true }, { key: "DamageAlteration", mode: "override", predicate: ["versatile-s-sword"], property: "damage-type", selectors: ["{item|id}-damage"], value: "slashing" }]; is("the versatile switch", verdictOf(v), ["played", ""]);
  const odd = melee("Sword", 5, "1d6", "piercing", []); odd.system.rules = [{ key: "DamageAlteration", mode: "override", predicate: ["raging"], property: "damage-type", selectors: ["{item|id}-damage"], value: "slashing" }]; is("another switch is still named", verdictOf(odd), ["part", "not played: rule element DamageAlteration"]);
});
group("a weapon made to trip, shove or disarm", () => {
  /* Flail, reach 10, with the trait; the hero two squares off. Trip: 9 + 6 = 15 against Reflex DC 15: prone. Without the trait, or with a weapon that lacks it, 10 feet is too far */
  const go = (t, kind, face = 9, at = [7, 5]) => { const s = beastGoes([hero("A", "front-liner"), plain1("M", {}, [melee("Flail", 5, "1d6", "bludgeoning", ["reach", ...t])])], [[5, 5], at], [[kind, 0, 0]], [face], []); return s.r.broke ? "refused" : [st.prone[0], st.x[0]]; };
  is("at its reach", [go(["trip"], DO.TRIP), go(["shove"], DO.SHOVE), go([], DO.TRIP)], [[1, 5], [0, 4], "refused"]); is("all are played", ["trip", "shove", "disarm", "grapple"].map(t => verdictOf(melee("Flail", 5, "1d6", "bludgeoning", [t]))[0]), ["played", "played", "played", "played"]);
  /* Disarm against Reflex DC 15, Athletics +6. 9 + 6 = 15, a success: A's sword is at -2 (9 - 2 = 7) until it takes an action to change its grip. 19 + 6 = 25, a critical one: the sword is on the ground: no Strike with it until it is picked up, an action. 1 + 6 = 7 against 15 with a natural 1: critical failure: the one who tried is off-guard until its next turn. 8 + 6 = 14: nothing */
  const dis = face => { const grip = []; stage([hero("A", "front-liner"), plain1("M", {}, [melee("Flail", 5, "1d6", "bludgeoning", ["disarm"])])], [[5, 5], [6, 5]], { 1: () => put(DO.DISARM, 0, 0), 0: () => { attackNumbers(0, st.card[0].strikes[0], 1, 5, 5, 0); grip.push(atk.bonus, engine.inHand(0, st.card[0].strikes[0]), atk.off); if (st.grip[0]) put(DO.REGRIP); }, "2:1": () => { attackNumbers(0, st.card[0].strikes[0], 1, 5, 5, 0); grip.push(atk.bonus, engine.inHand(0, st.card[0].strikes[0])); } }, [1, 20, face], null, { rounds: 2 }); return grip; };
  is("Disarm", [dis(9), dis(19), dis(1), dis(8)], [[7, true, false, 9, true], [9, false, false, 9, true], [9, true, true, 9, true], [9, true, false, 9, true]]);
});
group("parry, and what does nothing here", () => {
  /* "Parry": an Interact: +1 AC to its next turn: 18 + 1... here the beast's own AC 15 -> 16, and 15 again in its next turn */
  const seen = [], ac = () => { attackNumbers(0, st.card[0].strikes[0], 1, 5, 5, 0); seen.push(atk.ac); }; stage([hero("A", "front-liner"), plain1("M", {}, [melee("Sai", 5, "1d6", "piercing", ["parry"])])], [[5, 5], [6, 5]], { 1: () => put(DO.RAISE), 0: ac, "2:1": ac }, [1, 20], null, { rounds: 2 }); is("parry", seen, [16, 15]);
  is("jousting (nobody is mounted) and parry are played", ["jousting-d6", "parry"].map(t => verdictOf(melee("Lance", 5, "1d8", "piercing", [t]))[0]), ["played", "played"]);
});
group("splash", () => {
  /* Bomb +5 1d8 fire and 2 splash, thrown; A [5, 5], B next to A, C two squares off. A hit (15 + 5): face 4: A takes 4 + 2 = 6, B 2, C 0. A miss (10 + 5 = 15): A and B 2 each. A critical miss (2 + 5 = 7): nothing. A critical hit (natural 20): 8, and the splash isn't doubled: 10 */
  const bomb = melee("Bomb", 5, "1d8", "fire", ["thrown-20", "splash"]); bomb.system.damageRolls.s = { damage: "2", damageType: "fire", category: "splash" }; bomb.flags = { pf2e: { linkedWeapon: "b" } }; const vials = { type: "weapon", _id: "b", name: "Bomb", system: { quantity: 3 } }, thrower = plain1("M", {}, [bomb, vials]);
  const go = face => { beastGoes([hero("A", "front-liner"), hero("B", "front-liner"), hero("C", "front-liner"), thrower], [[5, 5], [5, 6], [5, 8], [8, 5]], [[DO.STRIKE, 0, 0]], [face], [4]); return [0, 1, 2].map(i => 20 - st.hp[i]); }; is("splash", [go(15), go(10), go(2), go(20)], [[6, 2, 0], [2, 2, 0], [0, 0, 0], [10, 2, 0]]); is("and it is played", power(thrower, "Bomb"), ["played", ""]);
});
/* 44. What a Strike brings with it: a power its text or its list ties to it. Jaws +5; the save against DC 17 with Fortitude +5: 12 makes it, 11 fails, 2 is ten under. Initiative: the beast first */
const linkOf = name => name.toLowerCase().replace(/[^a-z]+/g, "-"), cond = (n, v = "") => `@UUID[Compendium.pf2e.conditionitems.Item.${n}]{${n}${v && ` ${v}`}}`, FORT = "@Check[fortitude|dc:17]", biter = (name, html, o = {}, strike = ["Jaws", 5, "1d6", "piercing", []]) => plain1("M", o, [melee(...strike.slice(0, 4), strike[4] ?? [], [linkOf(name)]), deed(name, html, { kind: "passive", cost: null, traits: o.has ?? [] })]);
const bitten = (m, faces, damage, o = {}) => { const s = stage([soft(o, o.iwr ?? {}), m], [[5, 5], [6, 5]], { 1: () => put(DO.STRIKE, 0, 0) }, [1, 20, ...faces], damage, o); return s; }, sick = () => val(C.SICKENED, 0);
group("a save that comes with a hit", () => {
  const m = biter("Foul Bite", `<p>A creature hit by the beast's jaws must succeed at a ${FORT} save or become ${cond("Sickened", 1)} (or ${cond("Sickened", 2)} on a critical failure).</p>`); is("read", [power(m, "Foul Bite")[0], power(m, "Jaws")], ["played", ["played", ""]]);
  const go = f => { bitten(m, f, [1]); return sick(); }; is("made, failed, failed badly, and a miss", [go([15, 12]), go([15, 11]), go([15, 2]), go([3, 2])], [0, 1, 2, 0]);
  const rows = biter("Sin Bite", `<p>A creature hit by the jaws must attempt a ${FORT} save as it is assailed by sinful thoughts.</p><p><strong>Critical Success</strong> Unaffected</p><p><strong>Success</strong> ${cond("Sickened", 1)}</p><p><strong>Failure</strong> ${cond("Sickened", 2)}</p><p><strong>Critical Failure</strong> sickened 2 plus ${cond("Enfeebled", 2)} for 1 minute</p>`); is("by its results", [[20, 12, 11, 2].map(f => { bitten(rows, [15, f], [1]); return [sick(), val(C.ENFEEBLED, 0)]; }), power(rows, "Sin Bite")[0]], [[[0, 0], [1, 0], [2, 0], [2, 2]], "played"]);
  const tail = biter("Stun Tail", `<p>A creature critically hit by the beast's jaws must attempt a ${FORT} save.</p><p>On a failure, it's ${cond("Stunned", 1)}; on a critical failure, it's ${cond("Stunned", 3)}.</p>`); is("only on a critical hit", [[15, 11], [20, 11], [20, 2]].map(f => { bitten(tail, f, [1]); return val(C.STUNNED, 0); }).concat(power(tail, "Stun Tail")[0]), [0, 1, 3, "played"].map((v, k) => k === 1 || k === 2 ? 0 : v));
});
/* the hero's own turn comes after the beast's, so stunned has already taken its actions there: the budget shows it: 3 - 1, 3 - 3 */
group("stunned by a tail", () => { const tail = biter("Stun Tail", `<p>A creature critically hit by the beast's jaws must attempt a ${FORT} save.</p><p>On a failure, it's ${cond("Stunned", 1)}; on a critical failure, it's ${cond("Stunned", 3)}.</p>`), go = f => { const s = bitten(tail, f, [1]); return Number(/; (\d) action/.exec(s.says(/^A \(E1\)'s turn/)[0])?.[1] ?? 3); }; is("actions left", [go([15, 11]), go([20, 11]), go([20, 2])], [3, 2, 0]); });
group("a condition with no save", () => {
  const m = biter("Weaken", `<p>A creature hit by the beast's jaws is ${cond("Enfeebled", 1)} (or ${cond("Enfeebled", 2)} on a critical hit) for 1 round.</p>`), go = f => { bitten(m, [f], [1]); return val(C.ENFEEBLED, 0); }; is("a hit, a critical hit, a miss", [go(15), go(20), go(3), power(m, "Weaken")[0]], [1, 2, 0, "played"]);
  /* "damaged by": nothing when no damage came through: 1d6 with a 1 against resistance 5 */
  const d = biter("Weaken", `<p>A creature damaged by the beast's jaws is ${cond("Enfeebled", 1)} for 1 round.</p>`), hurt_ = iwr => { bitten(d, [15], [1], { iwr }); return val(C.ENFEEBLED, 0); }; is("only when it hurts", [hurt_({}), hurt_({ resistances: [w("piercing", 5)] })], [1, 0]);
  /* what it can't read lowers it, and the Strike with it */
  const odd = biter("Weaken", `<p>A creature hit by the beast's jaws is ${cond("Enfeebled", 1)} for 1 round, and can't speak until it is healed.</p>`); is("part", [power(odd, "Weaken")[0], power(odd, "Jaws")[0]], ["part", "part"]);
  /* bleeding on a critical hit only: 1d6 lasting, at the end of A's turn a 3 and a flat check of 15 to end it: 20 - 2 (1 doubled) - 3 = 15 */
  const cruel = plain1("M", {}, [melee("Claw", 5, "1d6", "slashing"), deed("Vicious Claws", "<p>Whenever the beast scores a critical hit with its claw Strike, the target takes an additional @Damage[1d6[persistent,bleed]] damage.</p>", { kind: "passive", cost: null })]); is("bleeding from a critical hit", [[20, 15], [15, 15]].map(f => { bitten(cruel, f, [1, 3]); return st.hp[0]; }), [15, 19]);
  /* an immunity: someone the poison trait can't touch */
  const p = biter("Weaken", `<p>A creature hit by the beast's jaws is ${cond("Enfeebled", 1)} for 1 round.</p>`, { has: ["poison"] }), A = { ...hero("A", "front-liner"), immune: new Set(["poison"]) }; stage([A, p], [[5, 5], [6, 5]], { 1: () => put(DO.STRIKE, 0, 0) }, [1, 20, 15], [1]); is("immune to it", val(C.ENFEEBLED, 0), 0);
});
/* 45. Afflictions. Venom, Fortitude DC 17 against +5: 22 or more on the total made well can only be a natural 20 (25) ... so: 2 (7) critical failure, 11 failure, 12 success, natural 20 critical success.
   Stage 1 1d6 poison and enfeebled 1, stage 2 2d6 poison and enfeebled 2, each a round long; six rounds at most. The bite does 1 each time (1d1). */
const VENOM = (more = "") => `<p><strong>Saving Throw</strong> ${FORT}</p><p><strong>Maximum Duration</strong> 6 rounds</p><p><strong>Stage 1</strong> @Damage[1d6[poison]] damage and ${cond("Enfeebled", 1)} (1 round)</p><p><strong>Stage 2</strong> @Damage[2d6[poison]] damage and ${cond("Enfeebled", 2)} (1 round)</p>${more}`;
const snake = (html = VENOM(), traits = ["poison"], o = {}) => biter("Snake Venom", html, { ...o, has: traits }, ["Fangs", 5, "1", "piercing", []]), stageOf = t => st.ills[t].map(q => q.stage);
group("an affliction", () => {
  is("read", [power(snake(), "Snake Venom")[0], power(snake(), "Fangs")[0]], ["played", "played"]);
  /* the bite (15), then the save against it: made: nothing. Failed: stage 1, its damage (3) at once: 20 - 1 - 3 = 16. Failed badly: stage 2: 3 + 4 = 7: 12. One round only, and A's turn ends with a save: 12, a success: one stage less */
  const go = (...f) => { bitten(snake(), [15, ...f], [3, 4, 2, 1, 1]); return [st.hp[0], val(C.ENFEEBLED, 0), stageOf(0)]; };
  is("made", go(12), [19, 0, []]); is("failed, then made: cured", go(11, 12), [16, 0, []]); is("failed badly, then made: stage 1 again, its damage again (2)", go(2, 12), [10, 1, [1]]); is("failed, then failed: stage 2 (4 + 2)", go(11, 11), [10, 2, [2]]); is("failed badly, then a natural 20: two stages less", go(2, 20), [12, 0, []]); is("past the last stage it stays there", go(2, 2)[2], [2]);
  /* six rounds: bitten in round 1, failing every save: after A's sixth turn it is over without another save. The bite 1, 3 (stage 1), then stage 2 at the ends of turns 1 to 5: 5 x 2: 90 - 1 - 3 - 10 = 76. In the queue every die is 1 but the first */
  const long = o => { stage([soft({ hp: 90 }, {}), snake()], [[5, 5], [6, 5]], { "1:1": () => put(DO.STRIKE, 0, 0) }, [1, 20, 15, 11, 11, 11, 11, 11, 11, 11], [3, ...Array(30).fill(1)], { rounds: o }); return [st.hp[0], stageOf(0), val(C.ENFEEBLED, 0)]; }; is("its longest time", [long(5), long(6)], [[76, [2], 2], [76, [], 0]]);
  /* bitten again while it has it: a failure takes it one stage on, a success changes nothing. Two bites in one turn: 15 fails (11): stage 1 (3); the second bite, 20, natural: 2 damage: fails (11): stage 2: 1 + 1. 20 - 1 - 3 - 2 - 2 = 12 before A's turn; its own save is made (12): stage 1: 1 more: 11 */
  stage([soft({}, {}), snake()], [[5, 5], [6, 5]], { 1: () => { put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); } }, [1, 20, 15, 11, 20, 11, 12], [3, 1, 1, 1]); is("poisoned again", [st.hp[0], stageOf(0)], [11, [1]]);
  stage([soft({}, {}), snake(VENOM(), ["disease"])], [[5, 5], [6, 5]], { 1: () => { put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); } }, [1, 20, 15, 11, 20, 12], [3, 1, 1, 1]); is("a disease it already has takes no new hold: no save at the second bite, and the one at the end of the turn is made", [st.hp[0], stageOf(0)], [14, []]);
  /* immune to poison: no save at all */
  bitten(snake(), [15, 2], [3], {}); const A = { ...hero("A", "front-liner"), immune: new Set(["poison"]) }; stage([A, snake()], [[5, 5], [6, 5]], { 1: () => put(DO.STRIKE, 0, 0) }, [1, 20, 15, 2], [3]); is("immune to poison", [st.hp[0], stageOf(0)], [19, []]);
});
group("afflictions of other kinds", () => {
  /* a stage of a day: nothing more comes in the fight. "Carrier": nothing at all; a critical failure goes straight to stage 2, sickened 1, and that stays */
  const plague = `<p><strong>Saving Throw</strong> ${FORT}</p><p><strong>Stage 1</strong> carrier with no ill effect (1d4 hours)</p><p><strong>Stage 2</strong> ${cond("Sickened", 1)} (1 day)</p><p><strong>Stage 3</strong> dead</p>`, m = snake(plague, ["disease"]); is("read", power(m, "Snake Venom")[0], "played");
  const go = (...f) => { const s = bitten(m, [15, ...f], [1], { rounds: 2 }); return [st.hp[0], sick(), stageOf(0), s.r.ranDry]; }; is("carrier; sickened", [go(11).slice(0, 3), go(2).slice(0, 3)], [[19, 0, [1]], [19, 1, [2]]]);
  /* "Onset 1 day": the save is rolled, and that is all */
  const late = snake(VENOM().replace("<p><strong>Stage 1", "<p><strong>Onset</strong> 1 day</p><p><strong>Stage 1"), ["disease"]); bitten(late, [15, 2], [3]); is("an onset", [st.hp[0], power(late, "Snake Venom")[0]], [19, "played"]);
  /* what a stage does that no rule here reads */
  is("a stage it can't read", [power(snake(VENOM().replace("(1 round)</p>", "and it can't see (1 round)</p>")), "Snake Venom")[0], power(snake(VENOM().replace(cond("Enfeebled", 2), "Unconscious")), "Snake Venom")[0]], ["part", "part"]);
  /* sickened from a stage goes on when the affliction is over: it ends by its own rule ("Conditions from Afflictions"). Off-guard goes with the stage */
  const both = snake(`<p><strong>Saving Throw</strong> ${FORT}</p><p><strong>Maximum Duration</strong> 6 rounds</p><p><strong>Stage 1</strong> ${cond("Sickened", 1)} and ${cond("Off-Guard")} (1 round)</p>`); const seen = []; stage([soft({}, {}), both], [[5, 5], [6, 5]], { 1: () => put(DO.STRIKE, 0, 0), 0: () => seen.push(sick(), val(C.OFFGUARD, 0)) }, [1, 20, 15, 11, 14], null); is("in the stage, and after it", [...seen, sick(), val(C.OFFGUARD, 0), stageOf(0)], [1, 1, 1, 0, []]);
});
/* 46. A power at one creature */
group("one target", () => {
  /* Croak: 30 feet, Will DC 17 against +5: failure frightened 2, critical failure 3 */
  const croak = (more = "", o = {}) => deed("Dread Croak", `<p>The beast croaks at a creature within 30 feet. The target must attempt a @Check[will|dc:17] save.${more}</p><p><strong>Critical Success</strong> The creature is unaffected.</p><p><strong>Success</strong> ${cond("Frightened", 1)}</p><p><strong>Failure</strong> ${cond("Frightened", 2)}</p><p><strong>Critical Failure</strong> ${cond("Frightened", 3)}</p>`, { cost: 1, ...o }), bite = melee("Bite", 5, "1d6", "piercing"), M = (...more) => plain1("M", {}, [bite, ...more]);
  is("read", [power(M(croak()), "Dread Croak")[0], M(croak()).areas.map(a => [a.type, a.range, a.cost, a.save, a.dc])], ["played", [["one", 30, 1, "will", 17]]]);
  const at = (x, m, f, o = {}) => { let v; const s = stage([hero("A", "front-liner"), hero("B", "front-liner"), m], [[5, 5], [5, 7], [x, 5]], { 2: () => { (o.first ?? (() => {}))(); put(DO.AREA, 0, 0); }, 0: () => { v = val(C.FRIGHTENED, 0); } }, [1, 1, 20, ...f], o.dmg ?? null); return s.r.broke ? "refused" : [v ?? val(C.FRIGHTENED, 0), val(C.FRIGHTENED, 1)]; }; is("one is caught, and only in range", [at(11, M(croak()), [11]), at(11, M(croak()), [2]), at(12, M(croak()), [11])], [[2, 0], [3, 0], "refused"]);
  /* Worry: only at one it holds: 2d6 + 2 basic Fortitude DC 17: failure 3 + 4 + 2 = 9 */
  const worry = deed("Worry", `<p><strong>Requirements</strong> The beast has a creature ${cond("Grabbed")} or ${cond("Restrained")} in its jaws</p><hr /><p><strong>Effect</strong> The beast fiercely shakes the creature with its teeth, dealing @Damage[(2d6+2)[slashing]] damage with a @Check[fortitude|dc:17|basic] save.</p>`, { cost: 1 }); is("Worry is read", power(M(worry), "Worry")[0], "played");
  const shake = held => { const s = stage([hero("A", "front-liner"), M(worry)], [[5, 5], [6, 5]], { 1: () => { if (held) engine.grab(1, 0, 0, 1); put(DO.AREA, 0, 0); } }, [1, 20, 11], [3, 4]); return s.r.broke ? "refused" : st.hp[0]; }; is("only when it holds", [shake(true), shake(false)], [11, "refused"]);
  /* Savage: only straight after a jaws Strike that hit; no save: 1d6 (4) */
  const savage = deed("Savage", `<p><strong>Requirements</strong> The beast hit with a bite Strike on its most recent action this turn.</p><hr /><p><strong>Effect</strong> The creature the beast hit takes @Damage[1d6[slashing]] damage.</p>`, { cost: 1 }); is("Savage is read", power(M(savage), "Savage")[0], "played");
  const rip = (f, steps) => { const s = stage([hero("A", "front-liner"), M(savage)], [[5, 5], [6, 5]], { 1: () => steps.forEach(p => put(...p)) }, [1, 20, ...f], [1, 4]); return st.hp[0]; }; is("after a hit, and not after a miss", [rip([15], [[DO.STRIKE, 0, 0], [DO.AREA, 0, 0]]), rip([3], [[DO.STRIKE, 0, 0], [DO.AREA, 0, 0]])], [15, 20]);
});
/* 47. Auras. The bearer M on [6, 5], 10 feet: a hero is in it when a square of its space is: up to two squares off. "Enters, or begins its turn there" */
const reek = (range = 10) => deed("Reek", `<p>${range} feet.</p><p>A creature entering the aura or that begins its turn in the aura must succeed at a ${FORT} save or become ${cond("Sickened", 1)} (or ${cond("Sickened", 2)} on a critical failure). A creature that succeeds is temporarily immune to the aura for 1 minute.</p>`, { kind: "passive", cost: null, traits: ["aura", "olfactory"] });
group("auras", () => {
  const M = plain1("M", {}, [melee("Bite", 5, "1d6", "piercing"), reek()]); is("read", [power(M, "Reek")[0], M.auras.map(a => [a.size, a.save, a.dc])], ["played", [[10, "fortitude", 17]]]);
  /* it goes first and does nothing; A two squares off: at the start of A's turn a save: 11 fails. Three squares off: none. Walking in: one as it enters. Made (12): immune, so round 2 asks nothing: the next number, a 2, is never used */
  const go = (x, faces, turns = {}, rounds = 1) => { stage([hero("A", "front-liner"), M], [[x, 5], [6, 5]], turns, [1, 20, ...faces], null, { rounds }); return sick(); }; is("beginning in it, and outside it", [go(4, [11]), go(3, [11])], [1, 0]);
  is("walking in", go(2, [2], { 0: () => stride([2, 5], [3, 5], [4, 5]) }), 2); is("walking on inside it asks no second one", go(2, [11, 2], { 0: () => stride([2, 5], [3, 5], [4, 5], [5, 5]) }), 1); is("made once: immune", go(4, [12, 2], {}, 2), 0);
  /* failed: the next round asks again: 11 (sickened 1), then 2: sickened 2 */
  is("failed: again the next round", go(4, [11, 2], {}, 2), 2); is("the bearer brings it", go(3, [2], { 1: () => stride([6, 5], [5, 5]) }), 2);
  /* its friends aren't asked (README, to confirm), nor is one immune to its trait */
  stage([hero("A", "front-liner"), M, plain1("N")], [[0, 0], [6, 5], [5, 5]], {}, [1, 20, 1, 2, 2], null); is("not its friends", val(C.SICKENED, 2), 0);
});
group("Stench and Frightful Presence", () => {
  const glossary = (name, key, dc, save, size) => deed(name, `<p>${size} feet. @Check[${save}|dc:${dc}]</p><p>@Localize[PF2E.NPC.Abilities.Glossary.${key}]</p>`, { kind: "passive", cost: null, traits: ["aura"] }), S = plain1("M", {}, [melee("Bite", 5, "1d6", "piercing"), glossary("Stench", "Stench", 17, "fortitude", 10)]), F = plain1("M", {}, [melee("Bite", 5, "1d6", "piercing"), glossary("Frightful Presence", "FrightfulPresence", 17, "will", 10)]);
  is("read", [power(S, "Stench")[0], power(F, "Frightful Presence")[0]], ["played", "played"]);
  /* "Stench": failure sickened 1; critical failure slowed 1 too, as long as it is sickened. A begins its turn in it with a 2: two actions left; it retches: Fortitude 5 + 12 - 1 = 16 against 17 no; the second 13 + 5 - 1 = 17: no longer sickened, no longer slowed, and immune: round 2 asks no save (its number would be a 2) */
  const seen = [], see = () => seen.push(sick(), val(C.SLOWED, 0), st.left); stage([hero("A", "front-liner"), S], [[5, 5], [6, 5]], { 0: () => { see(); put(DO.RETCH); put(DO.RETCH); }, "2:0": see }, [1, 20, 2, 12, 13, 2], null, { rounds: 2 }); is("Stench", seen, [1, 1, 2, 0, 0, 3]);
  /* two that stink: one made save is good for all: A begins between two of them: 12 */
  const s2 = stage([hero("A", "front-liner"), S, { ...S }], [[5, 5], [6, 5], [4, 5]], {}, [1, 20, 19, 12, 2], null); is("one success for all stenches", sick(), 0);
  /* "Frightful Presence": Will +5 against 17, the first time it is in it: 20 nothing, 12 frightened 1, 11 frightened 2, 2 frightened 4; then immune to that one for a minute, whatever came. Seen in its own turn, before the 1 it loses at the end */
  const fear = (f, rounds = 1) => { const v = []; stage([hero("A", "front-liner"), F], [[5, 5], [6, 5]], { 0: () => v.push(val(C.FRIGHTENED, 0)), "2:0": () => v.push(val(C.FRIGHTENED, 0)) }, [1, 20, ...f], null, { rounds }); return v; }; is("Frightful Presence", [fear([20]), fear([12]), fear([11]), fear([2]), fear([11, 2], 2)], [[0], [1], [2], [4], [2, 1]]);
});
/* 48. More conditions */
group("more conditions", () => {
  const put_ = (k, v = 1) => engine.give(0, k, v, { src: 1, left: 2 }), A = hero("A", "front-liner"), M = plain1("M");
  /* "Fatigued": -1 to AC and saves. "Paralyzed": off-guard, and it can't act. "Deafened" changes nothing here */
  begin(field([A, M], [[5, 5], [6, 5]])); const ac = () => { attackNumbers(1, M.strikes[0], 0, 6, 5, 0); return [atk.ac, engine.saveMod(0, "will")]; }; const plain_ = ac(); put_(C.FATIGUED); const tired = ac(); begin(field([A, M], [[5, 5], [6, 5]])); put_(C.PARALYZED); is("fatigued, paralyzed", [plain_, tired, ac()], [[18, 5], [17, 4], [16, 5]]);
  const still = []; stage([A, M], [[5, 5], [6, 5]], { 1: () => put_(C.PARALYZED), 0: () => still.push("asked") }, [1, 20], null); is("paralyzed: it isn't asked for a turn", still, []);
  /* a penalty of 10 feet to its Speed: 25 -> 15, three squares: a Stride of three is allowed, one of four not */
  const walk = (...to) => { const s = stage([A, M], [[5, 5], [15, 5]], { 1: () => put_(C.SPEED, 10), 0: () => stride([5, 5], ...to) }, [1, 20], null); return s.r.broke ? "refused" : st.x[0]; }; is("a Speed penalty", [walk([4, 5], [3, 5], [2, 5]), walk([4, 5], [3, 5], [2, 5], [1, 5])], [2, "refused"]);
  /* "Dazzled": everyone is concealed to it: a flat 5 before each attack: a 4: it goes wide, and the attack is used up; a 5: the roll follows: 20 */
  const dazed = (...f) => { const s = stage([A, M], [[5, 5], [6, 5]], { 1: () => put_(C.DAZZLED), 0: () => put(DO.STRIKE, 0, 1) }, [1, 20, ...f], [1]); return [st.hp[1], st.attacks, s.r.ranDry]; }; is("dazzled", [dazed(4).slice(0, 2), dazed(5, 15).slice(0, 2)], [[20, 1], [15, 1]]);
  /* read from a text: */
  const G = html => plain1("M", {}, [melee("Bite", 5, "1d6", "piercing"), deed("Glare", `<p>Each creature in a @Template[cone|distance:15] must succeed at a @Check[will|dc:17] save or ${html}.</p>`)]).areas[0]?.res[1].conds.map(c => [c.k, c.v]); is("in words", [G(`be ${cond("Dazzled")} for 1 round`), G("take a –10-foot status penalty to its Speeds for 1 round"), G(`be ${cond("Paralyzed")} for 1 round`)], [[[C.DAZZLED, 1]], [[C.SPEED, 10]], [[C.PARALYZED, 1]]]);
});
/* 49. What can't come up in these fights is set aside, with the reason, and no longer counts against a creature. What only isn't played stays "not" */
group("set aside", () => { const p = (name, text, kind) => power(plain1("M", {}, [melee("Bite", 5, "1d6", "piercing"), action(name, text, kind)]), name)[0];
  is("by what they hang on", [p("Buck", "@Localize[PF2E.NPC.Abilities.Glossary.Buck] @Check[reflex|dc:17]", "reaction"), p("Vulnerable to Sunlight", "The beast takes @Damage[1d6[untyped]] damage for every hour it's exposed to sunlight."), p("Smoke Vision", `Smoke doesn't impair its vision; it ignores the ${cond("Concealed")} condition from smoke.`), p("Moon Frenzy", `When a full moon appears in the night sky, it is ${cond("Fatigued")} the next day.`), p("Deep Diver", "The beast deals 2d8 additional damage on a successful Strike while they are underwater.")], ["aside", "aside", "aside", "aside", "aside"]);
  is("and what only isn't played", [p("Odd Trick", `The beast is ${cond("Hidden")} when it likes, and deals 2d6 damage to someone.`), p("Vanish", `The beast becomes ${cond("Invisible")} until it hits someone with a Strike, which then deals 1d6 extra damage.`)], ["not", "not"]); });
/* 50. More damage, or off-guard, against some. Bite +5 1d6 (every die a 2): 2, and what is added */
group("against some", () => {
  const M = (text, kind = "passive", o = {}) => plain1("M", o, [melee("Bite", 5, "1d6", "piercing"), deed("Extra", `<p>${text}</p>`, { kind, cost: kind === "passive" ? null : 1 })]), dealt = (m, before = () => {}, f = [15], more = {}) => { stage([hero("A", "front-liner"), m], [[5, 5], [6, 5]], { 1: () => { before(); f.forEach(() => put(DO.STRIKE, 0, 0)); } }, [1, 20, ...f], [2, 2, 2, 2, 2, 2], more); return 20 - st.hp[0]; }, no = m => power(m, "Extra")[0];
  /* "Mauler": +4 to damage against one it holds: 2 + 4, off-guard besides */
  const maul = M(`The beast gains a +4 circumstance bonus to damage rolls against creatures it has ${cond("Grabbed")}.`); is("one it holds", [no(maul), dealt(maul), dealt(maul, () => engine.grab(1, 0, 0, 1))], ["played", 2, 6]);
  const weak = M(`The beast's Strikes deal 1d6 additional damage to creatures that are ${cond("Frightened")} or ${cond("Sickened")}.`); is("the frightened or sickened", [no(weak), dealt(weak), dealt(weak, () => engine.give(0, C.FRIGHTENED, 1)), dealt(weak, () => engine.give(0, C.SICKENED, 1))], ["played", 2, 4, 4]);
  /* off-guard to it: 12 + 5 = 17 misses AC 18 and hits 16 */
  const dread = M(`${cond("Frightened")} creatures are ${cond("Off-Guard")} to the beast.`); is("the frightened are off-guard", [no(dread), dealt(dread, () => {}, [12]), dealt(dread, () => engine.give(0, C.CLUMSY, 1), [11])], ["played", 0, 0]); const off = (m, before, o) => { const v = []; stage([hero("A", "front-liner"), m], [[5, 5], [6, 5]], { 1: () => { before(); attackNumbers(1, m.strikes[0], 0, 6, 5, 0); v.push(atk.off); } }, o?.first ? [20, 1] : [1, 20], null, o); return v[0]; };
  is("frightened, bleeding, in difficult ground", [off(dread, () => engine.give(0, C.FRIGHTENED, 1)), off(M(`Bleeding creatures are ${cond("Off-Guard")} to the beast.`), () => engine.burn(0, { n: 1, d: 4, flat: 0, type: "bleed", mask: 1, pers: true })), off(M(`Creatures that are in difficult terrain are ${cond("Off-Guard")} to the beast.`), () => { st.cells[5 * W + 5] = HARD; })], [true, true, true]);
  /* "On the first round of combat, creatures that haven't acted are off-guard": the beast first: yes; A first: no; in round 2 no */
  const sudden = M(`On the first round of combat, creatures that haven't acted are ${cond("Off-Guard")} to the beast.`); is("before they have acted", [no(sudden), off(sudden, () => {}), off(sudden, () => {}, { first: true })], ["played", true, false]);
  /* "The first time in a round": 2 + 1d8 (2), then 2 */
  const once_ = M("The first time the beast hits a creature with a bite attack in a round, it deals 1d8 extra precision damage."); is("once a round", [no(once_), dealt(once_, () => {}, [15, 19])], ["played", 6]);
  /* "On the Hunt": an action names the prey; then the first hit on it each round deals 1d8 (2) more */
  const hunt = M("The beast designates one creature it's observing or tracking as its prey. The beast gains a +2 circumstance bonus to Perception checks to seek the prey and to Survival checks to track the prey. The first time the beast hits the designated prey in a round, it deals an additional 1d8 precision damage. These effects last until the beast uses Extra again.", "action"); is("a prey", [no(hunt), dealt(hunt), dealt(hunt, () => put(DO.PREY, 0), [15]), dealt(hunt, () => put(DO.PREY, 0), [15, 19])], ["played", 2, 4, 6]);
});
/* 51. "Bravery": a success against fear counts as critical, and frightened is 1 less. Demoralized for 2 (critical): 1; for 1: none */
group("bravery", () => { const m = plain1("M", {}, [melee("Bite", 5, "1d6", "piercing"), deed("Bravery", `<p>When the guard rolls a success on a Will save against a fear effect, they get a critical success instead. In addition, any time they gain the ${cond("Frightened")} condition, reduce its value by 1.</p>`, { kind: "passive", cost: null })]); begin(field([hero("A", "front-liner"), m], [[5, 5], [6, 5]])); engine.give(1, C.FRIGHTENED, 2, { src: 0 }); is("one less", [power(m, "Bravery")[0], val(C.FRIGHTENED, 1)], ["played", 1]); begin(field([hero("A", "front-liner"), m], [[5, 5], [6, 5]])); engine.give(1, C.FRIGHTENED, 1, { src: 0 }); is("none", val(C.FRIGHTENED, 1), 0); });
/* 52. Spells. A caster of level 3: its cantrips are of rank 2; DC 17, attack +7. */
const spellItem = (name, o = {}) => ({ type: "spell", _id: o.id ?? linkOf(name), name, system: { level: { value: o.level ?? 1 }, traits: { value: o.traits ?? ["concentrate", "manipulate"] }, time: { value: o.time ?? "2" }, range: { value: o.range ?? "30 feet" }, target: { value: o.target ?? "1 creature" }, area: o.area ?? null, duration: { value: o.duration ?? "", sustained: !!o.sustained }, defense: o.save ? { save: { statistic: o.save, basic: !!o.basic } } : null,
  damage: Object.fromEntries((o.damage ?? []).map((d, k) => [k, { formula: d[0], type: d[1], category: d[2] ?? null, applyMod: false, kinds: ["damage"] }])), heightening: o.up ? { type: "interval", interval: 1, damage: { 0: o.up } } : undefined, description: { value: o.text ?? "" }, location: { value: "book", ...(o.rank ? { heightenedLevel: o.rank } : {}), ...(o.uses ? { uses: { max: o.uses, value: o.uses } } : {}) } } });
const book = (kind = "innate", slots = {}) => ({ type: "spellcastingEntry", _id: "book", name: "Magic", system: { prepared: { value: kind }, spelldc: { dc: 17, value: 7 }, slots } }), mage = (spells, o = {}) => cardOf(npc("Mage", { level: 3, int: 0, ...o }, [melee("Staff", 5, "1d4", "bludgeoning"), book(o.kind, o.slots), ...spells])), CANTRIP = ["cantrip", "concentrate", "manipulate"], res4 = (a, b, c, d) => `<p><strong>Critical Success</strong> ${a}</p><p><strong>Success</strong> ${b}</p><p><strong>Failure</strong> ${c}</p><p><strong>Critical Failure</strong> ${d}</p>`;
const casts = (m, k, aim, faces, damage, o = {}) => stage([soft(o, o.iwr ?? {}), hero("B", "front-liner"), m], [[5, 5], [5, 6], o.from ?? [8, 5]], { 2: () => { o.first?.(); put(DO.AREA, k, aim); } }, [1, 1, 20, ...faces], damage, o);
group("a spell read from its fields", () => {
  /* Cold Orb, a cantrip: 2d4 cold at rank 1, 1d4 more a rank: 3d4 at rank 2; basic Fortitude DC 17: 11 fails: 1 + 2 + 3 = 6 */
  const orb = spellItem("Cold Orb", { traits: [...CANTRIP, "cold"], damage: [["2d4", "cold"]], up: "1d4", save: "fortitude", basic: true, text: "<p>An orb of biting cold freezes its body. The target takes 2d4 cold damage with a basic Fortitude save.</p><hr /><p><strong>Heightened (+1)</strong> The damage increases by 1d4.</p>" }), m = mage([orb]); is("read", [power(m, "Cold Orb"), m.areas.map(a => [a.type, a.range, a.parts[0].n, a.pool ?? null])], [["played", "a save and what each result does"], [["one", 30, 3, null]]]); casts(m, 0, 0, [11], [1, 2, 3]); is("and cast", st.hp[0], 14);
  /* a result that says more: "If the target critically fails the save, it is also Stunned 1" */
  const jolt = mage([spellItem("Jolt", { traits: CANTRIP, damage: [["1d6", "mental"]], save: "will", basic: true, text: `<p>The jolt deals 1d6 mental damage, with a basic Will save. If the target critically fails the save, it is also ${cond("Stunned", 1)}.</p>` })]); is("and more on a critical failure", [power(jolt, "Jolt")[0], jolt.areas[0].res.map(r => r.conds.length)], ["played", [1, 0, 0, 0]]);
  /* Dread: once a day, by its results: failure frightened 2; the second time it can't */
  const dread = mage([spellItem("Dread", { traits: ["concentrate", "manipulate", "fear", "mental"], save: "will", uses: 1, text: `<p>You plant fear in the target; it must attempt a Will save.</p>${res4("The target is unaffected.", `The target is ${cond("Frightened", 1)}.`, `The target is ${cond("Frightened", 2)}.`, `The target is ${cond("Frightened", 3)} and ${cond("Fleeing")} for 1 round.`)}` })]); is("read", power(dread, "Dread")[0], "played"); let v; const two = stage([hero("A", "front-liner"), dread], [[5, 5], [8, 5]], { 1: () => { put(DO.AREA, 0, 0); }, 0: () => { v = val(C.FRIGHTENED, 0); }, "2:1": () => put(DO.AREA, 0, 0) }, [1, 20, 11], null, { rounds: 2 }); is("once", [v, /area the rules don't allow/.test(two.r.broke)], [2, true]);
  /* a burst: 6d6 fire at rank 3, basic Reflex, everyone in it */
  const ball = mage([spellItem("Fire Orb", { level: 3, traits: ["concentrate", "manipulate", "fire"], range: "500 feet", target: "", area: { type: "burst", value: 20 }, damage: [["6d6", "fire"]], save: "reflex", basic: true, text: "<p>A roaring blast of fire detonates at a spot you designate, dealing 6d6 fire damage.</p>" })]); casts(ball, 0, eastOf(5, 5), [11, 12], [1, 1, 1, 1, 1, 1]); is("an area", [power(ball, "Fire Orb")[0], 20 - st.hp[0], 20 - st.hp[1]], ["played", 6, 3]);
  /* two targets */
  const arc = mage([spellItem("Spark", { traits: CANTRIP, target: "1 or 2 creatures", damage: [["2d4", "electricity"]], save: "reflex", basic: true, text: "<p>An arc leaps from one target to another. Each target takes 2d4 electricity damage with a basic Reflex save.</p>" })]); casts(arc, 0, 0, [11, 11], [2, 2]); is("one or two", [20 - st.hp[0], 20 - st.hp[1]], [4, 4]);
  /* what is no fight power, what these fights can't have, what isn't played */
  const x = mage([spellItem("Light"), spellItem("Augury", { time: "10 minutes" }), spellItem("Dispel Magic"), spellItem("Odd Hex", { save: "will", sustained: true, text: "<p>Things happen.</p>" })]); is("set aside, or not played", ["Light", "Augury", "Dispel Magic", "Odd Hex"].map(n => power(x, n)[0]), ["aside", "aside", "not", "not"] /* until S4 Dispel Magic was set aside, for the heroes cast nothing that lasts; now they do (Bless, Slow) */);
});
group("a spell attack", () => {
  /* Spark Bolt: +7, 2d6 at rank 2 (1d6 and 1d6 more), 60 feet; critical: double, and 1d4 lasting fire. 11 + 7 = 18 hits: 3 + 4 = 7. A natural 20: 14, and the 1d4 (2) at the end of A's turn, with a flat 15: 20 - 14 - 2 = 4 */
  const bolt = spellItem("Spark Bolt", { traits: [...CANTRIP, "attack", "fire"], range: "60 feet", damage: [["1d6", "fire"]], up: "1d6", text: "<p>Make a spell attack roll against the target's AC, dealing 1d6 fire damage on a hit.</p><p><strong>Critical Success</strong> The target takes double damage and @Damage[1d4[persistent,fire]] damage.</p><p><strong>Success</strong> The target takes full damage.</p>" }), m = mage([bolt]), k = m.strikes.findIndex(s => s.name === "Spark Bolt"), go = f => { stage([hero("A", "front-liner"), m], [[5, 5], [12, 5]], { 1: () => put(DO.STRIKE, k, 0) }, [1, 20, ...f], [3, 4, 2]); return st.hp[0]; };
  is("read", [power(m, "Spark Bolt")[0], [m.strikes[k].bonus, m.strikes[k].cost, m.strikes[k].max, m.strikes[k].parts[0].n]], ["played", [7, 2, 60, 2]]); is("a hit, a critical hit, a miss", [go([11]), go([20, 15]), go([10])], [13, 4, 20]);
  /* from a slot: gone after one */
  const vine = mage([spellItem("Grasping Vine", { traits: ["attack", "concentrate", "manipulate"], uses: 1, text: `<p>Make a spell attack roll against the target.</p><p><strong>Critical Success</strong> The target is ${cond("Immobilized")} for 1 round.</p><p><strong>Success</strong> The target takes a –10-foot circumstance penalty to its Speeds for 1 round.</p>` })]); const kv = vine.strikes.findIndex(s => s.name === "Grasping Vine"), vines = f => { const o = []; stage([hero("A", "front-liner"), vine], [[5, 5], [8, 5]], { 1: () => put(DO.STRIKE, kv, 0), 0: () => o.push(val(C.SPEED, 0), val(C.IMMOBILIZED, 0), engine.inHand(1, st.card[1].strikes[kv])) }, [1, 20, f], null); return o; }; is("conditions from an attack roll, and the one use gone", [power(vine, "Grasping Vine")[0], vines(11), vines(20)], ["played", [10, 0, false], [0, 1, false]]);
});
group("how often", () => {
  /* spontaneous: two slots of rank 1 for both spells together. Prepared: as often as it stands there */
  const hexes = [spellItem("Hex One", { id: "a", save: "will", text: res4("Nothing.", "Nothing.", `The target is ${cond("Frightened", 1)}.`, `The target is ${cond("Frightened", 1)}.`) }), spellItem("Hex Two", { id: "b", save: "will", text: res4("Nothing.", "Nothing.", `The target is ${cond("Frightened", 1)}.`, `The target is ${cond("Frightened", 1)}.`) })], pools = m => m.areas.map(a => [a.name, m.pools[a.pool]]), s = mage(hexes, { kind: "spontaneous", slots: { slot1: { max: 2 } } }); is("spontaneous", [pools(s), s.areas[0].pool === s.areas[1].pool], [[["Hex One", 2], ["Hex Two", 2]], true]);
  const p = mage(hexes, { kind: "prepared", slots: { slot1: { max: 3, prepared: [{ id: "a" }, { id: "a" }, { id: "b" }] } } }); is("prepared", pools(p), [["Hex One", 2], ["Hex Two", 1]]);
  /* the referee keeps its own count: a use put back by hand stops the fight */
  const cheat = stage([hero("A", "front-liner"), mage([{ ...hexes[0], system: { ...hexes[0].system } }])], [[5, 5], [8, 5]], { 1: () => put(DO.AREA, 0, 0), "2:1": () => { st.uses.fill(1); put(DO.AREA, 0, 0); } }, [1, 20, 2], null, { rounds: 2 }); is("a spell cast more often than it can be", cheat.r.broke, "a spell or power was used more often than it can be");
});
group("healing, missiles and help", () => { const may = [];
  /* Heal at rank 1: two actions, 30 feet: 1d8 + 8: a friend at 5 of 20 HP, a 3: 16. One action, touch: 1d8 */
  const healer = mage([spellItem("Heal", { traits: ["healing", "manipulate", "vitality"], time: "1 to 3", uses: 1 })]), friend = plain1("F"), go = (k, x) => { const s = stage([hero("A", "front-liner"), friend, healer], [[0, 0], [x, 5], [8, 5]], { 2: () => { st.hp[1] = 5; put(DO.AREA, k, 1); } }, [1, 1, 20], [3]); return s.r.broke ? "refused" : st.hp[1]; }; is("Heal", [go(1, 12), go(0, 9), go(0, 10)], [16, 8, "refused"]);
  /* Force Barrage at rank 1: a missile an action, 1d4 + 1 each, no roll to hit: three actions, 1 2 3: 6 + 3 = 9 */
  const mis = mage([spellItem("Force Barrage", { traits: ["concentrate", "manipulate", "force"], time: "1 to 3", uses: 1, range: "120 feet" })]); casts(mis, 2, 0, [], [1, 2, 3]); is("Force Barrage", [power(mis, "Force Barrage")[0], st.hp[0]], ["played", 11]);
  /* Shield: AC 15 + 1 to its next turn; a blow of 1d8 + 4 with a 5: 9, of which it stops 5 (rank 2: still 5), once: then it is gone for ten minutes. 9 + 7 = 16 hits */
  const ward = mage([spellItem("Shield", { traits: ["cantrip", "concentrate", "force"], time: "1", range: "" })]), s = stage([hero("A", "front-liner"), ward], [[5, 5], [6, 5]], { 1: () => put(DO.RAISE), 0: () => { put(DO.STRIKE, 0, 1); put(DO.STRIKE, 0, 1); }, "2:1": () => { may.push(engine.canRaise(1)); } }, [1, 20, 7, 15, 12], [5, 5], { rounds: 2 }); is("Shield", [power(ward, "Shield")[0], st.hp[1], s.says(/against AC/).map(x => /AC (\d+)/.exec(x)[1])], ["played", 20 - 4 - 9, ["16", "15"]]); is("and gone once it has stopped a blow", may.at(-1), false);
  /* Guidance: +1 to a friend's next attack and no more; a friend can have it once a fight. Courageous Anthem: +1 to attack and damage for a round, within 60 feet */
  const g = mage([spellItem("Guidance", { traits: CANTRIP, time: "1" }), spellItem("Courageous Anthem", { traits: ["cantrip", "composition", "emotion", "mental"], time: "1", range: "", area: { type: "emanation", value: 60 } })]), seen = []; stage([hero("A", "front-liner"), plain1("F"), g], [[5, 5], [6, 5], [12, 5]], { 2: () => put(DO.AREA, 0, 1), 1: () => { put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); } }, [1, 10, 20, 12, 17], [3]); is("Guidance: 12 + 5 + 1 hits 18; the second has nothing: 17 + 5 - 5 = 17", st.hp[0], 17);
  stage([hero("A", "front-liner"), plain1("F"), g], [[5, 5], [6, 5], [12, 5]], { 2: () => put(DO.AREA, 1, 2), 1: () => { put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); } }, [1, 10, 20, 12, 17], [3, 3]); is("Courageous Anthem: both hit, 4 each", st.hp[0], 12);
  /* Sure Strike: the next attack is rolled twice, the better counts: 3 and 15: 15 + 5 hits; the one after once */
  const sure = mage([spellItem("Sure Strike", { traits: ["fortune", "concentrate"], time: "1", range: "", uses: 1 })]); stage([hero("A", "front-liner"), sure], [[5, 5], [6, 5]], { 1: () => { put(DO.SURE); put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); } }, [1, 20, 3, 15, 14, 2], [3]); is("Sure Strike", [power(sure, "Sure Strike")[0], st.hp[0]], ["played", 17]);
});
/* 56. "Reach 0": a Tiny creature (or a swarm) goes into its foe's square to bite. The imp-sized Nipper: Speed 25, +7, 1d6. */
const walk = (kind, ...sq) => { const [x, y] = sq.at(-1); put(kind, x, y); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = sq.length; for (const [u, v] of sq) st.path[st.pathN++] = v * W + u; };
const nipper = (o = {}) => { const n = npc("Nipper", { ...o }, [melee("Nip", 7, "1d6", "piercing", ["reach-0"])]); n.system.traits.size.value = "tiny"; return cardOf(n); };
group("a creature that shares its foe's square", () => {
  const c = nipper(); is("its Strike is played, and it can be put in a fight", [c.powers[0].verdict, c.strikes[0].reach, c.unfit], ["played", 0, null]);
  /* next to A: 5 feet away is out of a reach of 0. In A's square it hits: 11 + 7 = 18: 4 */
  const at = (x, y) => { const s = stage([hero("A", "front-liner"), nipper()], [[5, 5], [6, 5]], { 1: () => { if (x !== 6) walk(DO.STEP, [6, 5], [x, y]); put(DO.STRIKE, 0, 0); } }, [1, 20, 11], [4]); return s.r.broke ? "refused" : [st.hp[0], st.x[1], st.y[1]]; }; is("from beside it not, from its square", [at(6, 5), at(5, 5)], ["refused", [16, 5, 5]]);
  /* two such never in one square; a hero can't end a move in the square of one, nor go through it; one who shares its square can still act, and hit it */
  const two = stage([hero("A", "front-liner"), nipper(), nipper()], [[5, 5], [6, 5], [4, 5]], { 1: () => walk(DO.STEP, [6, 5], [5, 5]), 2: () => walk(DO.STEP, [4, 5], [5, 5]) }, [1, 20, 19]); is("two in one square", !!two.r.broke, true);
  const into = stage([hero("A", "front-liner"), nipper()], [[5, 5], [6, 5]], { 0: () => walk(DO.STEP, [5, 5], [6, 5]) }, [20, 1]); is("a hero into its square", !!into.r.broke, true);
  const back = stage([hero("A", "front-liner"), nipper()], [[5, 5], [6, 5]], { 1: () => walk(DO.STEP, [6, 5], [5, 5]), 0: () => put(DO.STRIKE, 0, 1) }, [1, 20, 15], [5]); is("the hero hits back", [back.r.broke, st.hp[1]], [null, 11]);
  /* its own mind goes in: 25 feet of Speed, 20 feet off: a Stride, then two Strikes */
  const own = stage([hero("A", "front-liner"), nipper()], [[5, 5], [9, 5]], { 1: think }, [1, 20, 11, 11], [4, 4]); is("its mind goes in and bites", [own.r.broke, st.x[1], st.y[1], st.hp[0] < 20], [null, 5, 5, true]);
  /* the referee: put into a wall's place of another's square by hand */
  const wrong = stage([hero("A", "front-liner"), nipper(), nipper()], [[5, 5], [6, 5], [9, 9]], { 1: () => { st.slip.fill(-1); walk(DO.STEP, [6, 5], [7, 5]); } }, [1, 20, 2]); is("a square it stands in that the map doesn't know of", wrong.r.broke, "a square is held by no one");
});
/* 57. A swarm's bites: every foe in its space, a basic Reflex save. DC 15, 2d6 with 3 and 4: A fails with an 8 (+5 = 13): 7 */
group("a swarm in one's square", () => {
  const dmg = l => `@Damage[${l}]`, n = npc("Midges", { level: 1 }, [action("Swarming Bites", `Each enemy in the swarm's space takes ${dmg("2d6[piercing]")} damage (@Check[reflex|dc:15|basic] save).`, "action")]); n.items[0].system.actions.value = 1; n.system.traits.value.push("swarm"); n.system.traits.size.value = "lg"; const c = cardOf(n); is("read", [power(c, "Swarming Bites")[0], c.unfit, c.areas[0]?.size], ["played", null, 0]);
  const s = stage([hero("A", "front-liner"), hero("B", "front-liner"), c], [[5, 5], [8, 8], [6, 5]], { 2: () => { walk(DO.STEP, [6, 5], [5, 5]); put(DO.AREA, 0, 0); } }, [1, 1, 20, 8], [3, 4]); is("the one in its space, not the other", [s.r.broke, st.hp[0], st.hp[1]], [null, 13, 20]);
});
/* 58. "Strides, then a Strike" in one action (Pounce, a charge): the pouncer has three actions: Pounce 1 (25 feet and a Strike), and two more Strikes */
group("a Stride and a Strike in one", () => {
  const n = npc("Leaper", {}, [melee("Claw", 7, "1d6", "slashing"), action("Pounce", "The leaper Strides and makes a claw Strike at the end of that movement. If the leaper began this action Hidden, it remains hidden until after the attack.", "action")]); n.items[1].system.actions.value = 1; const c = cardOf(n); is("read", power(c, "Pounce")[0], "played");
  /* 11 + 7 hits: 4; then 11 + 7 - 5 = 13 misses; then 20 - 10 + 7 = 17 against AC 18, a miss that the natural 20 makes a hit: 4 */
  const s = stage([hero("A", "front-liner"), c], [[5, 5], [9, 5]], { 1: () => { put(DO.CHARGE, 0); walk(DO.STRIDE, [9, 5], [8, 5], [7, 5], [6, 5]); put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); } }, [1, 20, 11, 11, 20], [4, 4]); is("one action for both, and the penalty goes on", [s.r.broke, 20 - st.hp[0]], [null, 8]);
  const no = stage([hero("A", "front-liner"), c], [[5, 5], [15, 5]], { 1: () => { put(DO.CHARGE, 0); walk(DO.STRIDE, [15, 5], [14, 5], [13, 5], [12, 5], [11, 5], [10, 5]); for (let k = 0; k < 3; k++) walk(DO.STEP, [10 - k, 5], [9 - k, 5]); } }, [1, 20]); is("only one Stride is in it", !!no.r.broke || st.x[1] === 8, true);
  const own = stage([hero("A", "front-liner"), c], [[5, 5], [9, 5]], { 1: think }, [1, 20, 2, 2, 2]); is("its mind pounces", own.says(/uses Pounce/).length, 1);
});
/* 59. "Trample": up to twice its Speed through foes of its size or smaller, each once, basic Reflex. DC 15, 2d6 = 7; A at (7, 5) saves with a 10 (15): 3; B at (9, 5) fails with a 9: 7 */
group("Trample", () => {
  const n = npc("Trampler", {}, [melee("Foot", 7, "1d6", "bludgeoning"), action("Trample", `Medium or smaller, foot, @Check[reflex|dc:15|basic] @Damage[2d6[bludgeoning]] @UUID[Compendium.pf2e.bestiary-ability-glossary-srd.Item.Trample] @Localize[PF2E.NPC.Abilities.Glossary.Trample]`, "action")]); n.items[1].system.actions.value = 3; n.system.traits.size.value = "lg"; const c = cardOf(n); is("read", power(c, "Trample")[0], "played");
  const s = stage([hero("A", "front-liner"), hero("B", "front-liner"), c], [[7, 5], [9, 5], [4, 5]], { 2: () => put(DO.TRAMPLE, 0, 8) }, [1, 1, 20, 10, 9], [3, 4]); is("each once, and it ends beyond", [s.r.broke, 20 - st.hp[0], 20 - st.hp[1], st.x[2]], [null, 3, 7, 12]);
  const stop = stage([hero("A", "front-liner"), hero("B", "front-liner"), c], [[7, 5], [9, 5], [4, 5]], { 2: () => put(DO.TRAMPLE, 0, 3) }, [1, 1, 20]); is("it can't stop on top of someone", !!stop.r.broke, true);
});
/* 60. The referee's own record of what tier 3 brought: each fault is planted by a mind, as an engine that forgot the rule would leave it; the same fight without it goes on */
group("the referee and the new mechanisms", () => {
  const walk_ = () => put(DO.STRIKE, 0, 0), broke = (m, turns, faces, dmg, rounds = 2, x = 6) => stage([soft({ hp: 90 }, {}), m], [[5, 5], [x, 5]], turns, faces, dmg, { rounds }).r.broke, bite = melee("Bite", 5, "1d6", "piercing");
  /* breath: 2d6 (1, 1), then 1d4 rounds: 4. In round 2 it isn't ready; one that forgets breathes again */
  const breather = plain1("M", {}, [bite, deed("Fire Breath", BREATH)]), again = f => broke(breather, { 1: () => put(DO.AREA, 0, eastOf(5, 5)), "2:1": () => { f(); if (engine.areaReady(1, 0)) put(DO.AREA, 0, eastOf(5, 5)); } }, [1, 20, 11, 11], [1, 1, 4, 1, 1, 4]); is("a power that hasn't come back", [again(() => {}), again(() => st.areaAt.fill(0))], [null, "a power was used again before it had come back"]);
  /* poisoned to stage 1 in round 1, and again after A's own save (11: stage 2). Put back to stage 1 by hand; or gone with no save */
  const ill = f => broke(snake(), { 1: () => put(DO.STRIKE, 0, 0), "2:1": f }, [1, 20, 15, 11, 11, 11], Array(12).fill(1)); is("an affliction changed by hand", [ill(() => { clearPlan(); }), ill(() => { st.ills[0][0].stage = 1; walk_(); }), ill(() => { st.ills[0].length = 0; walk_(); })], [null, "an affliction isn't at the stage its saves leave", "an affliction isn't at the stage its saves leave"]);
  /* A begins its turn in the aura and makes its save (12): immune for ten rounds. Forgotten before round 2: it is asked again */
  const M = plain1("M", {}, [bite, reek()]), aura = f => broke(M, { "2:1": f }, [1, 20, 12, 12], null); is("a second save against an aura", [aura(() => {}), aura(() => st.immune.clear())], [null, "a save against something it is immune to for now"]);
  /* the same for a power at one creature with "temporarily immune for 1 minute" */
  const glare = plain1("M", {}, [bite, deed("Glare", `<p>The beast glares at a creature within 30 feet, which must attempt a @Check[will|dc:17] save. The target is then temporarily immune for 1 minute.</p><p><strong>Critical Success</strong> The creature is unaffected.</p><p><strong>Success</strong> ${cond("Frightened", 1)}</p><p><strong>Failure</strong> ${cond("Frightened", 2)}</p><p><strong>Critical Failure</strong> ${cond("Frightened", 3)}</p>`, { cost: 1 })]), stare = f => broke(glare, { 1: () => put(DO.AREA, 0, 0), "2:1": () => { f(); engine.caught(1, 0, 0, st.x[1], st.y[1]); if (engine.caughtIds.length) put(DO.AREA, 0, 0); } }, [1, 20, 11, 11], null); is("a second save against a power", [power(glare, "Glare")[0], stare(() => {}), stare(() => st.immune.clear())], ["played", null, "a save against something it is immune to for now"]);
  /* a weapon it was never made to drop; a Strike that costs nothing with no charge behind it */
  is("a grip nobody loosened", broke(plain1("M"), { 1: () => { st.grip[0] = 1; put(DO.STRIKE, 0, 0); } }, [1, 20, 15], [1]), "a grip isn't what Disarm left"); is("a free Strike out of nothing", broke(plain1("M"), { 1: () => { st.freeHit = { only: [0] }; put(DO.STRIKE, 0, 0); } }, [1, 20, 15], [1]), "a free Strike that no power gave");
});
/* 61. How the minds use it. The minds' guess for a level 3 creature: AC 15 + 4.5 = 19.5, a foe's save 5 + 3 = 8. The staff: +5, 1d4 (2.5): at most .3 x 2.5 = .75 a blow */
group("the minds, tier 3", () => {
  const F = hero("F", "front-liner"), minded = (c, mind) => { c.mind = mind; return c; }, plan = (cards, at, i, f = null, left = 3) => { begin(field(cards, at)); st.budget = 3; st.left = left; st.round = 1; st.order.set(cards.map((_, k) => k)); f?.(); clearPlan(); think(i); return Array.from({ length: st.pn }, (_, k) => [st.pk[k], st.pa[k], st.pb[k]]); }, kinds = p => p.map(s => s[0]);
  const bolt = (o = {}) => spellItem("Fire Dart", { traits: ["concentrate", "manipulate", "fire"], damage: [["6d6", "fire"]], save: "reflex", basic: true, text: "<p>The target takes 6d6 fire damage with a basic Reflex save.</p>", ...o }), M = (mind, o = {}, ...more) => minded(mage([bolt(o), ...more]), mind);
  /* once a day: at a fresh foe; not at one with 4 of 20 HP, for Cunning and Tactician; Simple doesn't think of it; without a limit nobody minds */
  const use = (m, hp) => kinds(plan([F, m], [[5, 5], [6, 5]], 1, () => { st.hp[0] = hp; })).includes(DO.AREA); is("a limited power and a foe nearly down", [use(M("cunning", { uses: 1 }), 20), use(M("cunning", { uses: 1 }), 4), use(M("tactician", { uses: 1 }), 4), use(M("simple", { uses: 1 }), 4), use(M("cunning", { traits: [...CANTRIP, "fire"] }), 4)], [true, false, false, true, true]);
  /* 2d4 (5) with a basic save DC 17: a 1 to 8 fails: about 3.4 for two actions, against a staff worth .75; against a Bite of +13 for 3d8 (13.5): .7 x 13.5 = 9.5 and more */
  const orb = spellItem("Cold Orb", { traits: [...CANTRIP, "cold"], damage: [["1d4", "cold"]], up: "1d4", save: "fortitude", basic: true, text: "<p>The target takes 1d4 cold damage with a basic Fortitude save.</p><p><strong>Heightened (+1)</strong> The damage increases by 1d4.</p>" }), biter = minded(cardOf(npc("B", { level: 3 }, [melee("Bite", 13, "3d8", "piercing"), book(), orb])), "cunning"); is("a cantrip when the staff is worth less, the Bite when it is worth more", [kinds(plan([F, minded(mage([orb]), "cunning")], [[5, 5], [6, 5]], 1)).includes(DO.AREA), kinds(plan([F, biter], [[5, 5], [6, 5]], 1)).includes(DO.AREA)], [true, false]);
  /* in reach of a Reactive Strike it has seen: a Step out, then the spell. Simple casts where it stands; a spell with nothing to provoke is cast where it stands by Cunning too */
  const near = m => kinds(plan([guard(), m], [[5, 5], [6, 5]], 1, () => { st.seen[0] = 1; st.react[0] = 1; })); is("a Step first", [near(M("cunning")).slice(0, 2), near(M("simple"))[0], near(M("cunning", { traits: ["concentrate", "fire"] }))[0]], [[DO.STEP, DO.AREA], DO.AREA, DO.AREA]); is("never with two actions, when the Step leaves one", kinds(plan([guard(), M("cunning")], [[5, 5], [6, 5]], 1, () => { st.seen[0] = 1; st.react[0] = 1; }, 2)).includes(DO.AREA), false);
  /* healing: a friend with 5 of 20 HP, not one with 15 */
  const healer = minded(mage([spellItem("Heal", { traits: ["healing", "manipulate", "vitality"], time: "1 to 3", uses: 1 })]), "cunning"), help = hp => { const p = plan([F, plain1("G"), healer], [[0, 5], [12, 5], [13, 5]], 2, () => { st.hp[1] = hp; }); return p.filter(s => s[0] === DO.AREA).map(s => s[2]); }; is("a friend in need", [help(5), help(15)], [[1], []]);
  /* three actions and someone in reach: Sure Strike in place of the third Strike; with two actions, two Strikes */
  const sure = minded(mage([spellItem("Sure Strike", { traits: ["fortune", "concentrate"], time: "1", range: "", uses: 1 })]), "cunning"); is("Sure Strike", [3, 2].map(n => kinds(plan([F, sure], [[5, 5], [6, 5]], 1, null, n)).slice(0, 2)), [[DO.SURE, DO.STRIKE], [DO.STRIKE, DO.STRIKE]]);
  /* it names its prey first, once; a Mindless one never does */
  const hunt = deed("Extra", "<p>The beast designates one creature it's observing or tracking as its prey. The first time the beast hits the designated prey in a round, it deals an additional 1d8 precision damage. These effects last until the beast uses Extra again.</p>", { cost: 1 }), H = mind => minded(plain1("H", {}, [melee("Bite", 5, "1d6", "piercing"), hunt]), mind); is("a prey, once", [plan([F, H("simple")], [[5, 5], [6, 5]], 1)[0], kinds(plan([F, H("simple")], [[5, 5], [6, 5]], 1, () => { st.prey[1] = 0; }))[0]], [[DO.PREY, 0, 0], DO.STRIKE]);
  /* a power that asks for a hit comes right behind the Strike, when it is worth more than the next Strike: 1d6 for sure (3.5) against 35% of 3.5 */
  const savage = deed("Savage", "<p><strong>Requirements</strong> The beast hit with a bite Strike on its most recent action this turn.</p><hr /><p><strong>Effect</strong> The creature the beast hit takes @Damage[1d6[slashing]] damage.</p>", { cost: 1 }); is("straight after a hit", kinds(plan([F, minded(plain1("S", {}, [melee("Bite", 5, "1d6", "piercing"), savage]), "animal")], [[5, 5], [6, 5]], 1)).slice(0, 2), [DO.STRIKE, DO.AREA]);
  /* Trample, three actions, 2d6 basic, DC 15: over one foe the Mindless do it whatever their Foot is worth; Cunning Strikes when its Foot is worth more (+13, 3d8), and runs over two in a row all the same */
  const tramp = mind => { const n = npc("Trampler", {}, [melee("Foot", 13, "3d8", "bludgeoning"), action("Trample", "Medium or smaller, foot, @Check[reflex|dc:15|basic] @Damage[2d6[bludgeoning]] @UUID[Compendium.pf2e.bestiary-ability-glossary-srd.Item.Trample] @Localize[PF2E.NPC.Abilities.Glossary.Trample]", "action")]); n.items[1].system.actions.value = 3; n.system.traits.size.value = "lg"; return minded(cardOf(n), mind); };
  const over = (mind, ...foes) => kinds(plan([...foes.map(() => F), tramp(mind)], [...foes, [4, 5]], foes.length))[0] === DO.TRAMPLE; is("Trample", [over("mindless", [7, 5]), over("cunning", [7, 5]), over("cunning", [7, 5], [9, 5])], [true, false, true]);
});
/* 62. Found by 100,000 fights. A power with the attack trait counts for the penalty: a Bite (15 + 5 = 20 hits), the shake at the one it holds, a Bite: that is the third attack, at -10: 20 + 5 - 10 = 15 misses AC 18 (16 off-guard: held), and the natural 20 makes it a hit.
   And who is knocked out goes just before the one who did it: E (10) was slowed to the end of its next turn by M (1), then downed by G (15) in round 2 before that turn came: it comes in round 3, so in F's turn (20) at the top of round 3 E is still slowed, and that is right */
group("two finds of the long run", () => {
  const shake = deed("Worry", `<p><strong>Requirements</strong> The beast has a creature ${cond("Grabbed")} in its jaws</p><hr /><p><strong>Effect</strong> It shakes the creature, dealing @Damage[(2d6+2)[slashing]] damage with a @Check[fortitude|dc:17|basic] save.</p>`, { cost: 1, traits: ["attack"] }), m = plain1("M", {}, [melee("Bite", 5, "1d6", "piercing"), shake]), s = stage([soft({ hp: 90 }, {}), m], [[5, 5], [6, 5]], { 1: () => { engine.grab(1, 0, 0, 1); put(DO.STRIKE, 0, 0); put(DO.AREA, 0, 0); put(DO.STRIKE, 0, 0); } }, [1, 20, 15, 11, 20], [1, 1, 1, 1]); is("the attack trait on a power", [s.r.broke, 90 - st.hp[0], s.says(/penalty -10/).length], [null, 1 + 4 + 1, 1]);
  const E_ = hero("E", "skirmisher"), F_ = hero("F", "front-liner"), seen = [], late = stage([E_, F_, plain1("G"), plain1("M")], [[5, 5], [1, 1], [12, 12], [15, 3]], { "1:3": () => engine.give(0, C.SLOWED, 1, { src: 3, left: 1, at: 1 }), "2:2": () => { hurt(0, 20, false, 2); }, "3:1": () => { seen.push(val(C.SLOWED, 0)); put(DO.STEP, 2, 1); st.ps[0] = 0; st.pl[0] = 2; st.path[0] = W + 1; st.path[1] = W + 2; st.pathN = 2; } }, [10, 20, 15, 1], null, { rounds: 3 }); is("a length counted by the turns of one whose turn has moved", [late.r.broke, seen], [null, [1]]);
});
/* 63. Found by reading replays. After a charge of one action its two others are Strikes: three in all (15 hits, 2 and 2 miss). A day's Force Barrage is cast with all three actions, not one (3.5 an action either way) */
group("two finds of the replays", () => {
  const n = npc("Leaper", {}, [melee("Claw", 7, "1d6", "slashing"), action("Pounce", "The leaper Strides and makes a claw Strike at the end of that movement.", "action")]); n.items[1].system.actions.value = 1; const rec = [], r = playFight(field([hero("A", "front-liner"), cardOf(n)], [[5, 5], [9, 5]]), { think, rounds: 1, faces: [1, 20, 15, 2, 2], damageFaces: [1], rec }); is("it goes on after its pounce", [r.broke, rec.filter(x => /uses Pounce/.test(x)).length, rec.filter(x => /Leaper.* Strikes with/.test(x)).length], [null, 1, 3]);
  const m = mage([spellItem("Force Barrage", { traits: ["concentrate", "manipulate", "force"], time: "1 to 3", uses: 1, range: "120 feet" })]); m.mind = "cunning"; const f = stage([hero("A", "front-liner"), m], [[5, 5], [6, 5]], { 1: think }, [1, 20], [1, 2, 3]); is("all its missiles", 20 - st.hp[0], 1 + 2 + 3 + 3);
});
/* 64. Found by reading replays: a swarm with no Strike went into its foe's square and forgot to bite. From three squares off: a Stride, then two bites (DC 15, 11 + 5 = 16 succeeds: half of 2, 1 each); beginning on its foe: three */
group("a swarm bites whom it reaches", () => {
  const n = npc("Midges", { level: 1, int: -5 }, [action("Swarming Bites", "Each enemy in the swarm's space takes @Damage[2d6[piercing]] damage (@Check[reflex|dc:15|basic] save).", "action")]); n.items[0].system.actions.value = 1; n.system.traits.value.push("swarm"); n.system.traits.size.value = "lg"; const c = cardOf(n);
  const go = (mind, x, y) => { c.mind = mind; const rec = [], r = playFight(field([hero("A", "front-liner", { hp: 90 }), c], [[5, 5], [x, y]]), { think: i => { if (i === 1) think(i); }, rounds: 1, faces: [1, 20, 11, 11, 11], damageFaces: Array(6).fill(1), rec }); return [r.broke, 90 - st.hp[0]]; }; is("it goes in and bites", ["animal", "mindless", "cunning"].map(m => go(m, 9, 5)), [[null, 2], [null, 2], [null, 2]]); is("it stays and bites", go("animal", 5, 5), [null, 3]);
});
/* ==== THE REAL HEROES (heroes.data.mjs, party.mjs). They need PF2e's data for their spells. `B(level)`: the four of that level: 0 fighter, 1 cleric, 2 wizard, 3 rogue ==== */
if (fs.existsSync(cardsFile.SPELLS ?? path.join(DATA, "spells"))) {
  const B = (level, skill = "ordinary") => cardsFile.heroCards(skill, level), foe = (o = {}, items) => plain1("M", { hp: 90, ac: 15, ...o }, items), area = (c, name, cost, o = {}) => c.areas.findIndex(a => a.name === name && (!cost || a.cost === cost) && !!a.undead === !!o.undead && (!o.kind || c.stores[a.pool]?.kind === o.kind) && (!o.rank || c.stores[a.pool]?.rank === o.rank));
  /* 65. The numbers written in heroes.data.mjs, made again here from the class, armour and weapon files of PF2e's data. Rank r at a level: 2r + level, untrained 0. What each class gains by level 5 is a feature named in its file, with the level it comes at. */
  group("the builds' numbers are the published ones", () => {
    const D = p => JSON.parse(fs.readFileSync(path.join(DATA, p), "utf8")).system, r = (rank, l) => rank ? 2 * rank + l : 0;
    /* attributes [Str, Dex, Con, Int, Wis, Cha] at level 1 and at 5 */
    const A = { fighter: [[4, 1, 2, 0, 1, 1], [4, 2, 3, 0, 2, 1]], cleric: [[2, 1, 2, 0, 4, 0], [3, 2, 3, 0, 4, 0]], wizard: [[0, 2, 2, 4, 1, 0], [0, 3, 3, 4, 2, 0]], rogue: [[1, 4, 2, 0, 1, 1], [1, 4, 3, 0, 2, 2]] };
    const gain = { fighter: [["Bravery", 3, s => { s.will = 2; }], ["Fighter Weapon Mastery", 5, s => { s.arm = 3; }]], cleric: [["First Doctrine", 1, s => { s.fortitude = 2; s.armour = 1; }], ["Perception Expertise", 5, s => { s.see = 2; }]], wizard: [["Reflex Expertise", 5, s => { s.reflex = 2; }]], rogue: [["Weapon Tricks", 5, s => { s.arm = 2; }]] };
    const wears = { fighter: l => l < 3 ? "chain-mail" : "half-plate", cleric: () => "scale-mail", wizard: () => "explorers-clothing", rogue: () => "leather-armor" }, arms = { fighter: ["longsword", "martial"], cleric: ["mace", "simple"], wizard: ["dagger", "simple"], rogue: ["shortsword", "martial"] };
    for (const level of [1, 3, 5]) for (const c of B(level)) { const k = c.className, f = D(`classes/${k}.json`), a = A[k][level < 5 ? 0 : 1], [str, dex, con, int, wis] = a, armour = D(`equipment/${wears[k](level)}.json`), arm = D(`equipment/${arms[k][0]}.json`), s = { ...f.savingThrows, see: f.perception, arm: f.attacks[arms[k][1]], armour: f.defenses[armour.category === "unarmored" ? "unarmored" : armour.category] };
      const list = Object.values(f.items); for (const [name, at, does] of gain[k]) { if (list.find(i => i.name === name)?.level !== at) throw new Error(`${name} isn't a level ${at} feature`); if (level >= at) does(s); }
      const ac = 10 + r(s.armour, level) + armour.acBonus + Math.min(dex, armour.dexCap) + (level >= 5 ? 1 : 0), rune = level >= 3 ? 1 : 0, hit = k === "fighter" || k === "cleric" ? str : dex, dice = level >= 5 && k !== "wizard" ? 2 : 1, add = k === "rogue" ? dex : str, slow = armour.speedPenalty + (str >= (armour.strength ?? 0) ? 5 : 0), w = c.strikes[0], key = k === "cleric" ? wis : int;
      const got = [c.hp, c.ac, c.saves.fortitude, c.saves.reflex, c.saves.will, c.perception, c.speed, w.bonus, w.parts[0].n, w.parts[0].d, w.parts[0].flat], want = [8 + level * (f.hp + con), ac, r(s.fortitude, level) + con, r(s.reflex, level) + dex, r(s.will, level) + wis, r(s.see, level) + wis, 30 + Math.min(0, slow), r(s.arm, level) + hit + (k === "wizard" ? 0 : rune), dice, Number(arm.damage.die.slice(1)), add]; is(`${c.name} ${level}`, got, want);
      if (f.spellcasting) is(`${c.name} ${level}'s spells`, [...new Set(c.areas.map(q => q.dc))].concat(c.strikes.at(-1).bonus), [10 + r(1, level) + key, r(1, level) + key]); }
    /* "Cleric Spells per Day" 2, 3 + 2, 3 + 3 + 2, and a font of 4, 4, 5; "Wizard Spells per Day" the same and one of each rank for the school */
    const n = (l, k, kind) => { const c = B(l)[k], v = []; c.stores.forEach((s, q) => { if (s.kind === kind) v[s.rank - 1] = (v[s.rank - 1] ?? 0) + c.pools[q]; }); return v.filter(x => x); }; is("slots and font", [1, 3, 5].map(l => [n(l, 1, "slot"), n(l, 1, "font"), n(l, 2, "slot"), n(l, 2, "focus")]), [[[2], [4], [3], [1]], [[3, 2], [4], [4, 3], [1]], [[3, 3, 2], [5], [4, 4, 3], [1]]]);
  });
  /* one hero at [5, 5], who goes first, and the foe: the first two faces are their initiative */
  const duel = (c, m, turn, faces, damage, o = {}) => stage([c, m], [[5, 5], o.at ?? [6, 5]], o.turns ?? { 0: turn }, [20, 1, ...faces], damage, o);
  /* 66. "Vicious Swing": two actions, one Strike, one more weapon die, two attacks for the penalty. Longsword + 9 against AC 15: 10 hits: 3 + 5 + 4 = 12. The next is at - 10: 15 + 9 - 10 = 14 misses, 16 hits: 1 + 4 */
  group("Vicious Swing", () => { const f = B(1)[0], go = (n, d = [3, 5, 1]) => { const s = duel(f, foe(), () => { put(DO.STRIKE, 1, 1); put(DO.STRIKE, 0, 1); }, [10, n], d); return [s.r.broke, 90 - st.hp[1]]; }; is("a die more, then - 10", [go(15), go(16)], [[null, 12], [null, 17]]);
    /* "Flourish": one a turn: when one was used already there is no Vicious Swing */
    is("one flourish a turn", (() => { const s = duel(f, foe(), () => { st.flour = 1; put(DO.STRIKE, 1, 1); }, [10]); return [s.r.broke, 90 - st.hp[1]]; })(), ["the mind chose a strike the rules don't allow", 0]); });
  /* 67. "Sudden Charge": two Strides and a Strike for two actions. The foe 45 feet off, Speed 30: two Strides (10 + 9 hits), and one action is left */
  group("Sudden Charge", () => { const s = duel(B(1)[0], foe(), think, [10, 2], [4], { at: [15, 5] }); is("there and a blow, for two", [s.r.broke, s.says(/uses Sudden Charge/).length, s.says(/^Fighter.*Strides/).length, 90 - st.hp[1], s.says(/^Fighter.*(Strikes with|raises its shield)/).length], [null, 1, 2, 8, 2]); });
  /* 68. "Intimidating Strike": 10 + 12 = 22 against AC 15 hits: frightened 1; 13 + 12 = 25 is critical: 2. A miss (2 + 12 = 14): none */
  group("Intimidating Strike", () => { const go = face => { let v = -1; const s = duel(B(3)[0], foe(), null, [face], [1], { turns: { 0: () => put(DO.STRIKE, 2, 1), 1: () => { v = val(C.FRIGHTENED, 1); } } }); return [s.r.broke, v]; }; is("hit, critical, miss", [10, 13, 2].map(go), [[null, 1], [null, 2], [null, 0]]); });
  /* 69. "Swipe": one roll against two foes next to each other, damage rolled once: 10 + 16 = 26 hits AC 25 and misses AC 27. 3 + 4 + 4 = 11 to each hit. It counts as two attacks: the next at - 10: 18 + 6 = 24 misses AC 25, 19 hits: 1 + 1 + 4 */
  group("Swipe", () => { const go = (ac2, next) => { const s = stage([B(5)[0], foe({ ac: 25 }), foe({ ac: ac2 })], [[5, 5], [6, 5], [6, 6]], { 0: () => { put(DO.STRIKE, 3, 1); st.ps[st.pn - 1] = 3; put(DO.STRIKE, 0, 1); } }, [20, 1, 2, 10, next], [3, 4, 1, 1]); return [s.r.broke, 90 - st.hp[1], 90 - st.hp[2]]; }; is("both, one, and what follows", [go(25, 18), go(27, 18), go(25, 19)], [[null, 11, 11], [null, 11, 0], [null, 17, 11]]); });
  /* 70. "Bravery" (level 3): frightened is 1 less. Weapon Mastery (level 5): a sword's critical hit leaves the target off-guard to the start of the fighter's next turn; at level 3 it doesn't */
  group("Bravery, and what a sword's critical hit does", () => { const scared = l => { begin(field([B(l)[0], foe()], [[5, 5], [6, 5]])); engine.give(0, C.FRIGHTENED, 2, { src: 1 }); return val(C.FRIGHTENED, 0); }; is("frightened 2", [scared(1), scared(3)], [2, 1]);
    const spec = l => { let v = -1; const s = duel(B(l)[0], foe(), null, [20], [1, 1], { turns: { 0: () => put(DO.STRIKE, 0, 1), 1: () => { v = val(C.OFFGUARD, 1); } } }); return [s.r.broke, v]; }; is("off-guard", [spec(3), spec(5)], [[null, 0], [null, 1]]); });
  /* the fighter's reactions at its own numbers. The foe goes second, so both have their reaction. It Strides away from [6, 5] to [8, 5]: Reactive Strike, 10 + 9 = 19 hits AC 15: 3 + 4. And a raised shield blocks: 20 + 5 = 25 against 18 + 2 is a critical hit by the die: 4 x 2 = 8, less Hardness 5 */
  group("Reactive Strike and Shield Block", () => { const s = stage([B(1)[0], foe()], [[5, 5], [6, 5]], { 1: () => { flood(1, 6, 5, 0, 10); putWay(1, (5 * W + 8) * 2, 1); } }, [20, 1, 10], [3]); is("a foe that Strides away", [s.says(/Fighter.*Reactive Strike/).length, 90 - st.hp[1]], [1, 7]);
    const b = stage([B(1)[0], foe()], [[5, 5], [6, 5]], { 0: () => put(DO.RAISE), 1: () => put(DO.STRIKE, 0, 0) }, [20, 1, 20], [4]); is("a blow on the shield", [b.r.broke, b.says(/blocks with its shield/).length, 20 - st.hp[0]], [null, 1, 3]); });
  /* "Weapon Tricks" (level 5), a critical hit on one who is off-guard (prone here): the shortsword leaves it off-guard, the dagger makes it bleed 1d6. On one who isn't: neither */
  group("a rogue's critical hits", () => { const go = (l, k, prone) => { let v; const s = stage([B(l)[3], foe({ ac: 25 })], [[5, 5], [6, 5]], { 1: () => {}, "2:0": () => { st.prone[1] = prone; put(DO.STRIKE, k, 1); }, "2:1": () => { v = [val(C.OFFGUARD, 1), st.pers[1].length]; } }, [20, 1, 20], null, { rounds: 2 }); return s.r.broke ?? v; }; is("sword and knife", [go(5, 0, 1), go(5, 1, 1), go(5, 0, 0), go(5, 1, 0), go(3, 1, 1)], [[1, 0], [0, 1], [0, 0], [0, 0], [0, 0]]); });
  /* 71. The rogue. "Surprise Attack": in round 1 whoever hasn't acted is off-guard: 8 + 7 = 15 against AC 17 - 2 hits: 2 + 4, and Sneak Attack 3. When the foe went first it is AC 17 and misses */
  group("Sneak Attack", () => { const go = first => { const s = stage([B(1)[3], foe({ ac: 17 })], [[5, 5], [6, 5]], { 0: () => put(DO.STRIKE, 0, 1) }, [...(first ? [20, 1] : [1, 20]), 8], [2, 3]); return [s.r.broke, 90 - st.hp[1]]; }; is("Surprise Attack", [go(true), go(false)], [[null, 9], [null, 0]]);
    /* "Dread Striker" (level 5): the frightened are off-guard to it */
    const off = l => { let v; stage([B(l)[3], foe()], [[5, 5], [6, 5]], { 0: () => { engine.give(1, C.FRIGHTENED, 1, { src: 0 }); attackNumbers(0, st.card[0].strikes[0], 1, 5, 5, 0); v = atk.off; } }, [1, 20]); return v; }; is("Dread Striker", [off(3), off(5)], [false, true]); });
  /* "Twin Feint": two actions, a Strike with each, the target off-guard to the second. AC 16: 10 + 7 hits: 2 + 4. The dagger is agile: 11 + 7 - 4 = 14 hits 16 - 2: 1 + 4 + 3 sneak. 10 would miss */
  group("Twin Feint", () => { const go = n => { const s = stage([B(1)[3], foe({ ac: 16 })], [[5, 5], [6, 5]], { 0: () => { put(DO.FEINT, 0, 1); put(DO.STRIKE, 0, 1); put(DO.STRIKE, 1, 1); } }, [1, 20, 10, n], [2, 1, 3]); return [s.r.broke, 90 - st.hp[1]]; }; is("off-guard to the second", [go(11), go(10)], [[null, 14], [null, 6]]); });
  /* "Nimble Dodge": +2 AC against one attack, a reaction. AC 18: 14 + 5 = 19 misses 20. The second is at - 5 against 18 again: 18 + 0 hits */
  group("Nimble Dodge", () => { const s = stage([B(1)[3], foe()], [[5, 5], [6, 5]], { 1: () => { put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); } }, [20, 1, 14, 18], [2]); is("one attack only", [s.r.broke, s.says(/dodges nimbly/).length, 18 - st.hp[0]], [null, 1, 2]);
    /* "sharp" keeps it from a third attack: here the first two are made while its reaction is gone */
    const third = skill => { const t = stage([B(1, skill)[3], foe()], [[5, 5], [6, 5]], { 1: () => { st.attacks = 2; put(DO.STRIKE, 0, 0); } }, [20, 1, 10], [2]); return t.says(/dodges nimbly/).length; }; is("ordinary and sharp, against a third attack", [third("ordinary"), third("sharp")], [1, 0]); });
  /* "Deny Advantage" (level 3): flankers of its level or lower don't make it off-guard; those above do. At level 1 anyone does */
  group("Deny Advantage", () => { const off = (l, m) => { const e = foe({ level: m }); begin(field([B(l)[3], e, e], [[5, 5], [4, 5], [6, 5]])); attackNumbers(1, e.strikes[0], 0, 4, 5, 0); return atk.off; }; is("flanked", [off(1, 1), off(3, 3), off(3, 4)], [true, false, true]); });
  /* drawing: at level 1 the next dagger takes an action to draw, with Quick Draw (level 2) none; the last is never thrown, so three of the four */
  group("thrown daggers", () => { const go = l => { const s = duel(B(l)[3], foe({ ac: 5 }), () => { put(DO.STRIKE, 2, 1); put(DO.STRIKE, 2, 1); }, [10, 10], [1, 1, 1, 1], { at: [7, 5] }); return [s.says(/thrown.*: (critical )?hit/).length, st.stock[0 * engine.STRIKES + 1]]; }; is("one after the other", [go(1), go(3)], [[1, 3], [2, 2]]); });
  /* 72. Heal, by "healing hands" with d10s: one action, touch: 7. Two, 30 feet: 7 + 8. Three: everyone in 30 feet, 7 each. The friends have 1 of 90 HP. Rank 2: 2d10, + 16 */
  const healed = (l, cost, at = [6, 5], damage = [7, 7, 7]) => { const c = B(l)[1], a = hero("A", "front-liner", { hp: 90 }), s = stage([c, a, a, foe()], [[5, 5], at, [5, 8], [15, 13]], { 0: () => { st.hp[1] = 1; st.hp[2] = 1; put(DO.AREA, area(c, "Heal", cost, { kind: "font" }), cost === 3 ? 5 * engine.AIM + 5 : 1); } }, [20, 3, 2, 1], damage); return [s.r.broke, st.hp[1] - 1, st.hp[2] - 1]; };
  group("Heal", () => { is("one, two and three actions", [healed(1, 1), healed(1, 2, [9, 5]), healed(1, 3)], [[null, 7, 0], [null, 15, 0], [null, 7, 7]]); is("one action only by touch", /area the rules don't allow/.test(healed(1, 1, [9, 5])[0]), true);
    /* "Healing Hands": the spell's own d8s are d10s, every one of them, also the harm to the undead */
    is("d8 to d10", [/d8/.test(JSON.stringify(JSON.parse(execFileSync("find", [cardsFile.SPELLS ?? path.join(DATA, "spells"), "-name", "heal.json", "-exec", "cat", "{}", ";"], { encoding: "utf8" })).system.damage)), [...new Set(B(5)[1].areas.filter(a => a.name === "Heal").map(a => a.parts[0].d))]], [true, [10]]);
    /* "Communal Healing" (level 2), rank 2: 7 + 7 + 16 = 30, and one more gets the spell's rank: 2 */
    is("Communal Healing", healed(3, 2), [null, 30, 2]);
    /* the undead: a basic Fortitude save, DC 17: 11 + 5 = 16 fails: 7, and no + 8. 12 succeeds: half, 3 */
    const c = B(1)[1], burnt = face => { const s = duel(c, foe({ traits: ["undead"] }), () => put(DO.AREA, area(c, "Heal", 2, { undead: true }), 1), [face], [7]); return [s.r.broke, 90 - st.hp[1]]; }; is("the undead", [burnt(11), burnt(12)], [[null, 7], [null, 3]]); is("nobody else is hurt by it", /area the rules don't allow/.test(duel(c, foe(), () => put(DO.AREA, area(c, "Heal", 2, { undead: true }), 1), [11], [7]).r.broke ?? ""), true); });
  /* 73. What a day holds. The font: 4 Heals at level 1, the fifth can't be. Force Bolt: one focus point: 1d4 + 1, no roll. Fear once, once more out of the bonded item, then no more */
  const again = (c, k, aim, times) => { let n = 0; const s = stage([c, foe({ hp: 900 })], [[5, 5], [7, 5]], { 0: () => {}, ...Object.fromEntries(times.map((x, r) => [`${r + 1}:0`, () => { if (aim === 0) st.hp[0] = 1; for (let q = 0; q < x; q++) put(DO.AREA, k, aim); }])) }, [20, 1], null, { rounds: times.length }); n = s.says(/ uses (Heal|Force Bolt|Fear) on/).length; return [n, s.r.broke]; };   /* one that can't be is not cast */
  group("a day's font, focus point, slots and bonded item", () => { const [, c, w] = B(1); is("font", [again(c, area(c, "Heal", 1), 0, [3, 1]), again(c, area(c, "Heal", 1), 0, [3, 2])], [[4, null], [4, null]]); is("focus", [again(w, area(w, "Force Bolt"), 1, [1]), again(w, area(w, "Force Bolt"), 1, [2])], [[1, null], [1, null]]);
    is("slot and bonded item", [again(w, area(w, "Fear"), 1, [1, 1]), again(w, area(w, "Fear"), 1, [1, 1, 1])], [[2, null], [2, "the mind chose a area the rules don't allow"]]); const s = duel(w, foe(), () => put(DO.AREA, area(w, "Force Bolt"), 1), [], [3]); is("Force Bolt never misses", [s.r.broke, 90 - st.hp[1]], [null, 4]); });
  /* 74. "+1 status to all saves vs. magic": Electric Arc, DC 17: 11 + 5 = 16 fails, 2 + 3 = 5; with the bonus 17: half, 2 */
  group("saves against magic", () => { const w = B(1)[2], go = more => { duel(w, foe({}, [melee("Bite", 5, "1d6", "piercing"), ...more]), () => put(DO.AREA, area(w, "Electric Arc"), 1), [11], [2, 3]); return 90 - st.hp[1]; }; is("one better", [go([]), go([action("+1 Status to All Saves vs. Magic")])], [5, 2]); });

  /* a stage on which hero i plays all it wants of its turn, asked again as in a real fight; `first` is done once before */
  const acts = (cards, at, i, faces, first = () => {}, damage = null) => { const rec = []; let begun = false; const r = playFight(field(cards, at), { think: k => { if (k !== i) return; if (!begun) { begun = true; first(); } think(k); }, rounds: 1, faces, damageFaces: damage, rec }); return { r, rec, says: re => rec.map(s => s.trim()).filter(s => re.test(s)) }; };
  /* 75. What the minds do. Each is a plain table, and what a player there would do */
  const uses = i => [...st.uses.subarray(i * engine.POOLS, i * engine.POOLS + st.card[i].pools.length)], full = c => c.pools.map(n => n);
  group("the heroes' minds: whom they hit", () => {
    /* two foes in reach, the second under half: the fighter's first blow goes there */
    const s = stage([B(1)[0], foe(), foe()], [[5, 5], [6, 5], [4, 5]], { 0: () => { st.hp[2] = 40; think(0); } }, [20, 1, 2]); is("focus fire", /at M \(M2\)/.test(s.says(/^Fighter.*Strikes with/)[0]), true);
    /* the rogue goes to the far side of a foe the fighter stands next to */
    const f = stage([B(1)[0], B(1)[3], foe()], [[5, 5], [4, 8], [6, 5]], { 1: think }, [1, 10, 20, 15]); is("the rogue flanks", f.says(/^Rogue.*Strikes with.*flanked/).length > 0, true);
    /* next to a foe: two Strikes, then the shield and not a third Strike at - 10 */
    const t = duel(B(1)[0], foe(), think, [10, 10, 10]); is("a shield for a third Strike", [t.says(/^Fighter.*Strikes with/).length, t.says(/^Fighter.*raises its shield/).length], [2, 1]);
    /* no arriving alone, spent: foes 75 feet off: one Stride and the shield, no Sudden Charge */
    const a = acts([B(3)[0], foe({ level: 3 }), foe({ level: 3 })], [[1, 5], [17, 5], [17, 7]], 0, [20, 1, 2]); is("it waits for the others", [a.says(/^Fighter.*Strides/).length, a.says(/uses Sudden Charge/).length, a.says(/^Fighter.*raises its shield/).length], [1, 0, 1]); });
  group("the heroes' minds: healing", () => { const go = (hp, down) => { const [f, c] = B(1), s = stage([f, c, foe()], [[5, 5], [2, 5], [6, 5]], { 1: () => { if (down) hurt(0, 99 - 79, false, 2); else st.hp[0] = hp; think(1); } }, [1, 20, 2]); return s.says(/uses Heal on Fighter/).length > 0; }; is("a scratch, low, down", [go(16), go(5), go(0, true)], [false, true, true]); });
  group("the heroes' minds: spells", () => {
    /* a foe nearly down: a cantrip or the focus spell, no slot */
    { const w = B(3)[2]; stage([w, foe({ hp: 60 })], [[5, 5], [10, 5]], { 0: () => { st.hp[1] = 6; think(0); } }, [20, 1]); is("no slot on one nearly down", uses(0).filter((_, q) => w.stores[q].kind === "slot"), full(w).filter((_, q) => w.stores[q].kind === "slot")); }
    /* three foes together: Fireball; with a friend among them no spell that catches it */
    { const [f, , w] = B(5), go = friend => { const m = foe({ level: 5 }), s = stage([w, f, m, m, m], [[2, 7], friend, [14, 6], [14, 8], [16, 7]], { 0: think }, [20, 1, 2, 3, 4]); return [s.says(/uses Fireball/).length, 73 - st.hp[1]]; }; is("an area", [go([3, 7]), go([15, 7])[1]], [[1, 0], 0]); }
    /* next to one whose Reactive Strike it has seen: out of its reach first, then the spell */
    { const guard = plain1("M", { hp: 90 }, [melee("Bite", 5, "1d6", "piercing"), action("Reactive Strike", "", "reaction")]), go = skill => { const s = stage([B(1, skill)[2], guard], [[5, 5], [6, 5]], { "2:0": () => { st.seen[1] = 1; think(0); } }, [20, 1], null, { rounds: 2 }), l = s.rec.map(x => x.trim()).filter(x => /^Wizard \(E1\) (Steps|Strides|uses|casts)/.test(x)); return [/Steps/.test(l[0] ?? ""), l.length > 1, s.says(/Reactive Strike/).length]; }; is("a Step before the spell", ["ordinary", "sharp"].map(go), [[true, true, 0], [true, true, 0]]); } });
  group("what a hero learns", () => { /* no construct, so nothing shows that lightning does nothing to it: the wizard finds out by trying */
    const eel = foe({ imm: [{ type: "electricity" }] }), w = B(1)[2]; const s = duel(w, eel, () => put(DO.AREA, area(w, "Electric Arc"), 1), [11], [2, 3]); is("by trying", [s.r.broke, 90 - st.hp[1], st.learnt[1], s.says(/is immune to it/).length], [null, 0, 1, 1]);
    /* how a save came out is kept (only a sharp hero looks at it): a failure 1 */
    duel(w, foe(), () => put(DO.AREA, area(w, "Electric Arc"), 1), [11], [2, 3]); is("a save seen to fail", [st.saw[1 * 3 + 1], st.saw[1 * 3]], [-1, 0]); });

  /* 77. Found by the referee in 60,000 fights. One who dies with sickened and what hangs on it (slowed 1, tag sickened + 1), and a friend's bonus put on after them: the friend keeps the bonus. Two conditions go at one stroke, and the list was read past its end */
  group("the dead take nobody else's conditions along", () => { const a = hero("A", "front-liner"); const lay = () => { begin(field([a, a, foe()], [[5, 5], [5, 7], [12, 12]])); engine.give(1, C.HEARTENED, 1, { src: 1, left: 9 }); engine.give(0, C.SLOWED, 1, { src: 2, tag: C.SICKENED + 1 }); engine.give(0, C.SICKENED, 1, { src: 2 }); }; lay(); st.cur = 0; hurt(0, 40, false, 2); is("the friend's bonus stays", [st.dead[0], st.efN, val(C.HEARTENED, 1)], [1, 1, 1]);
    const n = [0, 1, 2, 3].map(k => { begin(field([a, a, foe()], [[5, 5], [5, 7], [12, 12]])); const put_ = [() => engine.give(1, C.HEARTENED, 1, { src: 1, left: 9 }), () => engine.give(0, C.SLOWED, 1, { src: 2, tag: C.SICKENED + 1 }), () => engine.give(0, C.SICKENED, 1, { src: 2 }), () => engine.give(1, C.STEADIER, 1, { src: 1, left: 9 })]; for (let q = 0; q < 4; q++) put_[(q + k) % 4](); hurt(0, 40, false, 2); return st.efN; }); is("in whatever order they came", n, [2, 2, 2, 2]); });
  /* 78. "Step": only with a Speed of 10 feet or more (the module's plan check found it). Speed 10, less 5: one square is a Stride, and is answered */
  group("no Step at Speed 5", () => { const m = foe({ speed: 10 }), go = slow => { const s = stage([B(1)[0], m], [[5, 5], [6, 5]], { 1: () => { if (slow) engine.give(1, C.SPEED, 5, { src: 0 }); flood(1, 6, 5, 0, 1); putWay(1, (5 * W + 7) * 2, 1); } }, [20, 1, 2]); return [s.r.broke, s.says(/^M.*Steps/).length, s.says(/^M.*Strides/).length, s.says(/Reactive Strike/).length]; }; is("a Step, and a Stride", [go(false), go(true)], [[null, 1, 0, 0], [null, 0, 1, 1]]); });
  /* 76. Planted faults: what the book of the day must notice, each stopped with its own words, and the untouched fight not */
  group("planted faults: a day's resources", () => { const [f, c, w, r] = B(3), run = (card, fault, turn) => { const s = stage([card, foe({ hp: 900 })], [[5, 5], [7, 5]], { 0: turn, "2:0": () => { fault(); turn(); } }, [20, 1], null, { rounds: 2 }); return s.r.broke; }, fear = () => put(DO.AREA, area(w, "Fear"), 1), bolt = () => put(DO.AREA, area(w, "Force Bolt"), 1), k = (x, kind) => x.stores.findIndex(q => q.kind === kind), fk = w.stores.findIndex(q => q.name === "Fear");
    is("a slot used twice", [run({ ...w, bonded: false }, () => { st.uses[fk] = 1; }, fear), run(w, () => {}, fear)], ["a spell or power was used more often than it can be", null]); is("a slot that came back", run({ ...w, bonded: false }, () => { st.uses[fk] = 1; }, () => { if (st.round < 2) fear(); else put(DO.AREA, area(w, "Electric Arc"), 1); }), "the spell slots aren't what the casting left"); is("a focus point from nowhere", run(w, () => { st.uses[k(w, "focus")] = 1; }, bolt), "a spell or power was used more often than it can be"); is("a focus point that came back", run(w, () => { st.uses[k(w, "focus")] = 1; }, () => { if (st.round < 2) bolt(); else put(DO.AREA, area(w, "Electric Arc"), 1); }), "the focus points aren't what the casting left");
    is("a font's Heal too many", run(c, () => { st.uses[k(c, "font")] = 9; }, () => { st.hp[0] = 5; put(DO.AREA, area(c, "Heal", 1, { kind: "font" }), 0); }), "a font's heals aren't what the casting left"); is("a bonded item drained twice", stage([w, foe({ hp: 900 })], [[5, 5], [7, 5]], { 0: fear, "2:0": fear, "3:0": () => { st.drained[0] = 0; fear(); } }, [20, 1], null, { rounds: 3 }).r.broke, "a bonded item was drained twice");
    /* Sneak Attack with no reason for it: the foe has had its turn, and the engine is made to forget that */
    const s = stage([r, foe({ ac: 10 })], [[5, 5], [6, 5]], { 0: () => { st.acted[1] = 0; put(DO.STRIKE, 0, 1); } }, [1, 20, 10], [1, 1]); is("Sneak Attack without off-guard", s.r.broke, "a Sneak Attack on someone who isn't off-guard"); });
}
/* 80. The table (brain.table.mjs) */
group("the table of the monsters' brain", () => {
  const all = table_.numbers(), D = table_.tableFrom(), says = f => { try { f(); return "taken"; } catch (e) { return e.message; } };
  is("every default is in its range, every unused one has none, every number says what it means", all.filter(n => (n.flag === "unused") !== (n.value === null) || n.value !== null && n.flag === "tunable" && !(n.value >= n.min && n.value <= n.max) || !n.means || !["owned", "tunable", "unused"].includes(n.flag)).map(n => `${n.of} ${n.name}`), []);
  is("no name twice", new Set(all.map(n => `${n.kind} ${n.of} ${n.name}`)).size, all.length);
  is("a change is taken, and only that", [table_.tableFrom({ minds: { cunning: { wary: 0 } } }).minds.cunning.wary, table_.tableFrom({ minds: { cunning: { wary: 0 } } }).minds.tactician.wary, D.minds.cunning.wary], [0, 100, 100]);
  is("an owned number, one out of range, one nobody knows and one that isn't used are refused", [{ minds: { mindless: { wary: 5 } } }, { minds: { cunning: { halfPull: 9 } } }, { minds: { cunning: { luck: 1 } } }, { minds: { animal: { halfPull: 1 } } }].map(t => says(() => table_.tableFrom(t)) !== "taken"), [true, true, true, true]);
  /* what the owner's definitions say (docs/features/minds.md, and the Minds' own words in scripts/minds.mjs) is owned: the Mindless never keep out of a reaction's reach, flank or wait; below Cunning nobody Demoralizes or singles out the healer; None has no plan */
  const flag = (of, name) => all.find(n => n.of === of && n.name === name).flag; is("owned by definition", [["mindless", "wary"], ["mindless", "flanks"], ["mindless", "waits"], ["animal", "thirdScare"], ["animal", "softPull"], ["mindless", "softPull"], ["none", "plan"]].map(a => flag(...a)), Array(7).fill("owned"));
});

/* 81. What the brain does with it: A at [5, 5]; the monster has a Club (1d10) and next to it nobody else */
group("the brain by its table", () => {
  const F = hero("F", "front-liner"), items = [melee("Club", 5, "1d10", "bludgeoning")], M = (mind, o = {}, more = []) => { const c = cardOf(npc("M", { int: 0, ...o }, [...items, ...more])); c.mind = mind; return c; };
  const plan = (cards, at, i, changes, f = null, seed = 1) => { brains_.useTable(changes ? table_.tableFrom(changes) : null); try { begin(field(cards, at, bare(), seed)); st.budget = st.left = 3; st.round = 1; st.turns = 1; st.order.set(cards.map((_, k) => k)); f?.(); clearPlan(); think(i); return Array.from({ length: st.pn }, (_, k) => [st.pk[k], st.pa[k], st.pb[k]]); } finally { brains_.useTable(null); } };
  /* a guard who has shown Reactive Strike beside it, someone under half his HP 20 feet on: a Cunning one Steps out first; with `wary` 0 it Strides; with 1 only when one blow (6.5 at level 1) would drop it: at 20 HP no, at 6 yes */
  const g = [guard(), F, M("cunning")], way = (w, hp = 20) => plan(g, [[4, 5], [10, 5], [5, 5]], 2, w === null ? null : { minds: { cunning: { wary: w } } }, () => { st.seen[0] = st.react[0] = 1; st.hp[1] = 5; st.hp[2] = hp; })[0][0];
  is("wary: always, never, when a blow would drop it", [way(null), way(0), way(1), way(1, 6)], [DO.STEP, DO.STRIDE, DO.STRIDE, DO.STEP]);
  /* a fresh foe beside it and one under half 10 feet on: 0 against 2 - .9 = 1.1: the hurt one. Without the pull 0 against .9 less: the near one. With a margin of 1.1 it is a toss-up: over 40 seeds both come up, and the same seed says the same twice */
  const who = (w, seed) => plan([F, F, M("cunning")], [[4, 5], [8, 5], [5, 5]], 2, w && { minds: { cunning: w } }, () => { st.hp[1] = 5; }, seed).find(s => s[0] === DO.STRIKE)[2], tossed = Array.from({ length: 40 }, (_, s) => who({ tossFoe: 1 , halfPull: 1.5 }, s + 1));
  is("whom it goes for", [who(null), who({ halfPull: 0 })], [1, 0]); is("a close call is the seed's", [tossed.includes(0), tossed.includes(1), JSON.stringify(tossed) === JSON.stringify(Array.from({ length: 40 }, (_, s) => who({ tossFoe: 1, halfPull: 1.5 }, s + 1)))], [true, true, true]);
  /* kinds of turn: two foes in its breath (7 fire each, 2 actions) and one beside it. By default a power comes first. With power, trample, charge and fight a tie (all 1) the turn that is likely to do more wins: the breath, 2 x 5.4 = 10.8 (worked out in group 29), against a Club of 3d12+20
     (39.5 a hit): the Club */
  const big = cardOf(npc("M", {}, [melee("Club", 9, "3d12+20", "bludgeoning"), deed("Fire Breath", BREATH)])); big.mind = "simple"; const kind = w => plan([F, F, big], [[6, 5], [7, 6], [5, 5]], 2, w && { minds: { simple: w } })[0][0]; is("which kind of turn", [kind(null), kind({ turnPower: 1 })], [DO.AREA, DO.STRIKE]);
  is("the stand-in heroes keep the defaults", plan([guard(), M("simple")], [[5, 5], [6, 5]], 0, { minds: { cunning: { third: 9 } } }).map(s => s[0]), [DO.STRIKE, DO.STRIKE, DO.RAISE]);
});

/* 82. The play score: each never-event, own move and waste in a tiny fight where it happens once, and in one where it does not. The script says what everyone does; the count is worked out in the comment */
group("the play score", () => {
  /* run: cards, squares, what each does (as in `stage`), the dice; shown: this hero has shown his Reactive Strike. Heroes come first in the order (initiative 20), then the monsters as listed */
  const go = (cards, at, turns, { faces = [], rounds = 1, shown = false, cells = bare() } = {}) => { const s = score_.makeScorer(), asked = {}, init = cards.map((c, i) => c.role ? 20 : 19 - i); const r = playFight(field(cards, at, cells), { think: i => { if (shown && i === 0) { s.watch.answer(0); st.seen[0] = 1; } const k = `${st.round}:${i}`; if (asked[k] || !turns[k] && !(st.round === 1 && turns[i])) return; asked[k] = 1; (turns[k] ?? turns[i])(i); }, rounds, faces: [...init, ...faces, ...Array(40).fill(2)], damageFaces: Array(60).fill(1), watch: s.watch }); if (r.broke) throw new Error(r.broke); return s.out; };
  const F = (o = {}) => hero("F", "front-liner", { hp: 90, ...o }), G = () => guard({ hp: 90 }), club = melee("Club", 5, "1d10", "bludgeoning"), M = (mind, items = [club], more = {}) => { const c = cardOf(npc("M", { int: 0, hp: 60, ath: 8 }, items)); c.mind = mind; c.discipline = { mindless: "none", animal: "pack", tactician: "trained" }[mind] ?? "loose"; return Object.assign(c, more); };
  const hit = (t, k = 0) => put(DO.STRIKE, k, t), stride = (...sq) => walk(DO.STRIDE, ...sq), step = (...sq) => walk(DO.STEP, ...sq), line = (x0, x1, y = 5) => Array.from({ length: Math.abs(x1 - x0) + 1 }, (_, k) => [x0 + k * Math.sign(x1 - x0), y]), nv = (o, m, k) => o.minds[m].never[k] ?? 0, ow = (o, m, k) => [o.minds[m].chance[k] ?? 0, o.minds[m].made[k] ?? 0], ws = (o, k, who) => (who ? o.heroes[who] : Object.values(o.minds)[0]).waste[k] ?? 0;
  const aim = (x, y) => y * engine.AIM + x, breath = deed("Fire Breath", BREATH), nothing = () => {}, SH = { shield: { ac: 2, hardness: 5, hp: 20, bt: 10 } };

  /* a guard at [5, 5] with a reaction, the monster beside him at [6, 5]. Out with a Step and then on: that is keeping clear. Straight out with a Stride: not */
  const off = (mind, f) => go([G(), M(mind)], [[5, 5], [6, 5]], { 1: f }, { shown: true });
  is("avoids", [nv(off("mindless", () => { step([6, 5], [7, 5]); stride(...line(7, 10)); }), "mindless", "avoids"), nv(off("mindless", () => stride(...line(6, 10))), "mindless", "avoids")], [1, 0]);
  /* friend at [4, 5]; from [5, 6], in reach already, it Steps to [6, 5], the opposite side, and Strikes. Or it Strikes from where it stands */
  const fl = f => go([F(), M("mindless"), M("mindless")], [[5, 5], [4, 5], [5, 6]], { 2: f }); is("flanksOnPurpose", [nv(fl(() => { step([5, 6], [6, 5]); hit(0); }), "mindless", "flanksOnPurpose"), nv(fl(() => hit(0)), "mindless", "flanksOnPurpose")], [1, 0]);
  /* 5 feet away; off to 25 feet, or up to him */
  const run_ = to => go([F(), M("mindless")], [[5, 5], [7, 5]], { 1: () => stride(...line(7, to)) }); is("flees", [nv(run_(11), "mindless", "flees"), nv(run_(6), "mindless", "flees")], [1, 0]);
  const wild = f => go([F(), M("animal", [club], { intimidation: 9 })], [[5, 5], [6, 5]], { 1: f }); is("beyond", [nv(wild(() => put(DO.DEMORALIZE, 0)), "animal", "beyond"), nv(wild(() => hit(0)), "animal", "beyond")], [1, 0]);
  { const Z = hero("Z", "caster", { hp: 90 }), pass = f => go([F(), Z, M("animal")], [[5, 5], [9, 5], [6, 5]], { 2: f }); is("beyond: past the foe in reach, at the caster", [nv(pass(() => { stride(...line(6, 8)); hit(1); }), "animal", "beyond"), nv(pass(() => hit(0)), "animal", "beyond")], [1, 0]); }
  /* "flees under half": at 20 of 60 it fights on, or gets away; with no such line nobody asks */
  const low = (profile, f) => go([F(), M("animal", [club], profile ? { profile } : {})], [[5, 5], [6, 5]], { 0: () => { st.hp[1] = 20; }, 1: f }), stay = low({ flees: .5 }, () => hit(0)); is("staysHurt", [nv(stay, "animal", "staysHurt"), stay.minds.animal.asked.staysHurt, nv(low({ flees: .5 }, () => stride(...line(6, 11))), "animal", "staysHurt"), low(null, () => hit(0)).minds.animal.asked.staysHurt], [1, 1, 0, undefined]);
  /* to someone 15 feet on: a Stride out of the guard's reach and one Strike, an action left: a Step and a Stride would have done it for the three. With two Strikes nothing was left for the Step. And a Stride to another side of the guard himself, whom it reached before */
  const past = f => nv(go([G(), F(), M("cunning")], [[5, 5], [10, 5], [6, 5]], { 2: f }, { shown: true }), "cunning", "provokesForNothing"), out3 = [[6, 5], [7, 5], [8, 5], [9, 5]];
  is("provokesForNothing", [past(() => { stride(...out3); hit(1); }), past(() => { stride(...out3); hit(1); hit(1); }), past(() => { stride([6, 5], [6, 6], [5, 6]); hit(0); hit(0); }), past(() => { step([6, 5], [7, 5]); stride(...out3.slice(1)); hit(1); })], [1, 0, 1, 0]);
  /* its breath comes back after 1d4 rounds. He has 3 of 90 HP (nearly down), and a Club does 5.5 on average: spent on the doomed. At 60 of 90 not */
  const blow = hp => nv(go([F(), M("cunning", [club, breath])], [[5, 5], [6, 5]], { 0: () => { st.hp[0] = hp; }, 1: () => put(DO.AREA, 0, aim(5, 5)) }), "cunning", "powerOnDoomed"); is("powerOnDoomed", [blow(3), blow(60)], [1, 0]);
  /* one on the floor at [5, 5], one standing at [5, 6], another far off. The breath away from the standing one, at the fallen alone; or the standing one in it */
  const two = (mind, f, more = {}, spot2 = [5, 6]) => go([F(), F(), M(mind, [club, breath], more)], [[5, 5], spot2, [6, 5]], { 0: nothing, 1: () => hurt(0, 90, false, 2), 2: f });
  is("powerOnFallen", [nv(two("simple", () => put(DO.AREA, 0, aim(5, 5)), {}, [20, 14]), "simple", "powerOnFallen"), nv(two("simple", () => put(DO.AREA, 0, aim(5, 6))), "simple", "powerOnFallen")], [1, 0]);
  is("fallenFirst", [nv(two("simple", () => hit(0)), "simple", "fallenFirst"), nv(two("simple", () => hit(1)), "simple", "fallenFirst"), nv(two("simple", () => hit(0), { profile: { feeds: true } }), "simple", "fallenFirst"), nv(two("simple", () => hit(0), {}, [20, 14]), "simple", "fallenFirst")], [1, 0, 0, 0]);
  /* the foe at [5, 0] on the map's edge, a trunk at [3, 0], a second foe 25 feet off. At [6, 0] the second can come to [7, 0], the other side of it; at [4, 0] that side is the trunk's */
  { const cells = bare(); cells[3] = TRUNK; const open = (...sq) => nv(go([F(), F(), M("tactician")], [[5, 0], [9, 4], [5, 3]], { 2: () => { stride(...sq); hit(0); } }, { cells }), "tactician", "openToFlank"); is("openToFlank", [open([5, 3], [6, 2], [6, 1], [6, 0]), open([5, 3], [4, 2], [4, 1], [4, 0])], [1, 0]); }
  /* frightened 2 (1 after his own turn) and Demoralized again; a shield up with the only foe 90 feet off; there and back */
  const vain = (mind, f, h = nothing, x = 6) => nv(go([F(), M(mind, [club], { intimidation: 9, ...SH })], [[1, 5], [x - 4, 5]], { 0: h, 1: f }), mind, "noEffect");
  is("noEffect", [vain("cunning", () => put(DO.DEMORALIZE, 0), () => engine.give(0, C.FRIGHTENED, 2)), vain("cunning", () => put(DO.DEMORALIZE, 0)), vain("simple", () => put(DO.RAISE), nothing, 25), vain("simple", () => put(DO.RAISE)), vain("simple", () => { stride([4, 5], [5, 5]); stride([5, 5], [4, 5]); }, nothing, 8), vain("simple", () => stride([4, 5], [3, 5]), nothing, 8)], [1, 0, 1, 0, 1, 0]);
  /* 60 HP at the start, 40 when its turn comes, a foe beside it, and it does nothing; the same unhurt; hurt, and it Strikes; hurt, and walled in alone */
  { const idle = (hp, f, cells = bare(), x = 6) => nv(go([F(), M("animal")], [[5, 5], [x, 5]], { 0: () => { st.hp[1] = hp; }, 1: f }, { cells }), "animal", "idleHarmed"), box = bare(); for (let y = 4; y <= 6; y++) for (let x = 9; x <= 11; x++) if (x !== 10 || y !== 5) box[y * W + x] = SOLID; is("idleHarmed", [idle(40, nothing), idle(60, nothing), idle(40, () => hit(0)), idle(40, nothing, box, 10)], [1, 0, 0, 0]); }

  /* its own moves: [open, made] */
  const near = f => ow(go([F(), F(), M("simple")], [[5, 5], [9, 5], [6, 5]], { 2: f }), "simple", "nearest"); is("nearest", [near(() => hit(0)), near(() => { stride(...line(6, 8)); hit(1); })], [[1, 1], [1, 0]]);
  const on = n => ow(go([F(), M("mindless")], [[5, 5], [6, 5]], { 1: () => { while (n--) hit(0); } }), "mindless", "onAndOn"); is("onAndOn", [on(3), on(1)], [[1, 1], [1, 0]]);
  /* the first of the pack hits the one at [8, 5]; the second stands between him and another */
  const pk = t => ow(go([F(), F(), M("animal"), M("animal")], [[6, 5], [8, 5], [9, 5], [7, 5]], { 2: () => hit(1), 3: () => hit(t) }, { faces: [19] }), "animal", "packTarget"); is("packTarget", [pk(1), pk(0)], [[1, 1], [1, 0]]);
  const claws = [melee("Claw", 5, "1d6", "slashing", [], ["grab"])], gr = f => ow(go([F(), M("animal", claws)], [[5, 5], [6, 5]], { 1: f }, { faces: [19, 19] }), "animal", "followUp"); is("followUp", [gr(() => { hit(0); put(DO.GRAB, 0, 0); }), gr(() => hit(0)), ow(go([F(), M("animal", claws)], [[5, 5], [6, 5]], { 1: () => hit(0) }, { faces: [2] }), "animal", "followUp")], [[1, 1], [1, 0], [0, 0]]);
  /* a friend at [4, 5]: up to [6, 5], the other side, or to [6, 6], which isn't. Without the friend there is no flank to have */
  const side = (friend, ...sq) => ow(go([F(), M("animal"), M("animal")], [[5, 5], friend, [8, 5]], { 2: () => { stride(...sq); hit(0); } }), "animal", "flank"); is("flank", [side([4, 5], [8, 5], [7, 5], [6, 5]), side([4, 5], [8, 5], [7, 6], [6, 6]), side([15, 5], [8, 5], [7, 5], [6, 5])], [[1, 1], [1, 0], [0, 0]]);
  { const leaper = () => { const c = cardOf(npc("Leaper", { hp: 60, int: -4 }, [melee("Claw", 7, "1d6", "slashing"), action("Pounce", "The leaper Strides and makes a claw Strike at the end of that movement. If the leaper began this action Hidden, it remains hidden until after the attack.", "action")])); c.mind = "animal"; return c; }, l = f => ow(go([F(), leaper()], [[5, 5], [9, 5]], { 1: f }), "animal", "charge"); is("charge", [l(() => { put(DO.CHARGE, 0); stride(...line(9, 6)); hit(0); }), l(() => { stride(...line(9, 6)); hit(0); })], [[1, 1], [1, 0]]); }
  const bg = k => ow(go([F(), M("simple", [club, melee("Claw", 5, "1d4", "slashing", ["agile"])])], [[5, 5], [6, 5]], { 1: () => hit(0, k) }), "simple", "biggest"); is("biggest", [bg(0), bg(1)], [[1, 1], [1, 0]]);
  const ar = (f, second = [4, 6]) => /* a cone to the west from [6, 5] takes [5, 5] and, a square farther on, [4, 6] */ ow(go([F(), F(), M("simple", [club, breath])], [[5, 5], second, [6, 5]], { 2: f }), "simple", "area"); is("area", [ar(() => put(DO.AREA, 0, aim(5, 5))), ar(() => hit(0)), ar(() => hit(0), [20, 14])], [[1, 1], [1, 0], [0, 0]]);
  const wk = t => ow(go([F(), F(), M("cunning")], [[5, 5], [7, 5], [6, 5]], { 0: () => { st.hp[0] = 30; }, 2: () => hit(t) }), "cunning", "weakest"); is("weakest", [wk(0), wk(1)], [[1, 1], [1, 0]]);
  is("stepOut", [ow(off("cunning", () => { step([6, 5], [7, 5]); stride(...line(7, 10)); }), "cunning", "stepOut"), ow(off("cunning", () => stride(...line(6, 10))), "cunning", "stepOut")], [[1, 1], [1, 0]]);
  /* third attack at -10 with Intimidation +9 unused: open and not made. (9 against a guessed DC 16, -4 without a common tongue: 11 or more on the die, 50%) */
  const dm = f => go([F(), M("cunning", [club], { intimidation: 9 })], [[5, 5], [6, 5]], { 1: f }); is("demoralize", [ow(dm(() => { hit(0); hit(0); put(DO.DEMORALIZE, 0); }), "cunning", "demoralize"), ow(dm(() => { hit(0); hit(0); hit(0); }), "cunning", "demoralize")], [[1, 1], [1, 0]]);
  const tr = f => ow(go([F(), M("cunning"), M("cunning", [melee("Flail", 5, "1d6", "bludgeoning", ["trip"])])], [[5, 5], [4, 5], [6, 5]], { 2: f }), "cunning", "tripWeapon"); is("tripWeapon", [tr(() => { put(DO.TRIP, 0, 0); hit(0); }), tr(() => hit(0))], [[1, 1], [1, 0]]);
  const sh = f => go([F(), M("simple", [club], SH)], [[5, 5], [6, 5]], { 1: f }); is("shield", [ow(sh(() => { hit(0); hit(0); put(DO.RAISE); }), "simple", "shield"), ow(sh(() => { hit(0); hit(0); hit(0); }), "simple", "shield")], [[1, 1], [1, 0]]);
  const st2 = t => ow(go([F(), F(), M("tactician"), M("tactician")], [[6, 5], [8, 5], [9, 5], [7, 5]], { 2: () => hit(1), 3: () => hit(t) }), "tactician", "sharedTarget"); is("sharedTarget", [st2(1), st2(0)], [[1, 1], [1, 0]]);
  const sf = f => ow(go([F(), hero("Z", "caster", { hp: 90 }), M("tactician")], [[5, 5], [9, 5], [6, 5]], { 2: f }), "tactician", "softTarget"); is("softTarget", [sf(() => { stride(...line(6, 8)); hit(1); }), sf(() => hit(0))], [[1, 1], [1, 0]]);
  /* a grab in round 1 lasts to the end of round 2's turn */
  const kp = f => ow(go([F(), M("animal", claws)], [[5, 5], [6, 5]], { "1:1": () => { hit(0); put(DO.GRAB, 0, 0); }, "2:1": f }, { faces: [19, 19], rounds: 2 }), "animal", "keepHold"); is("keepHold", [kp(() => put(DO.HOLD, 0, 0)), kp(() => hit(0))], [[1, 1], [1, 0]]);
  /* 80 feet away and Speed 25: no Strike this turn. All the way to 10 feet, or half of it. The friend hasn't moved */
  const tg = to => { const r = go([F(), M("animal"), M("animal")], [[0, 5], [17, 5], [17, 8]], { 1: () => { for (let x = 17; x > to; x -= 5) stride(...line(x, x - 5)); } }); return ow(r, "animal", "together"); }; is("together", [tg(7), tg(2)], [[2, 2], [2, 1]]);   /* the friend, who does nothing, is counted too, and stays far off */
  const lost = (mind, f) => go([F(), F(), M(mind)], [[5, 5], [5, 6], [6, 5]], { 0: () => { st.hp[2] = 10; }, 2: f }), flee = () => stride(...line(6, 11)); is("runsWhenHurt, knowsItIsLost", [ow(lost("animal", flee), "animal", "runsWhenHurt"), ow(lost("animal", () => hit(0)), "animal", "runsWhenHurt"), ow(lost("cunning", flee), "cunning", "knowsItIsLost"), ow(lost("cunning", () => hit(0)), "cunning", "knowsItIsLost")], [[1, 1], [1, 0], [1, 1], [1, 0]]);

  /* waste */
  is("unused: two actions with the foe in reach; none", [ws(on2(1), "unused"), ws(on2(3), "unused")], [2, 0]); function on2(n) { return go([F(), M("mindless")], [[5, 5], [6, 5]], { 1: () => { while (n--) hit(0); } }); }
  is("thirdStrike at -10 with a shield to raise; the shield instead; the Mindless, to whom it isn't open", [ws(sh(() => { hit(0); hit(0); hit(0); }), "thirdStrike"), ws(sh(() => { hit(0); hit(0); put(DO.RAISE); }), "thirdStrike"), ws(on2(3), "thirdStrike")], [1, 0, 0]);
  /* 20 feet off at [10, 5] to [10, 8]: 25 feet off, and no shorter a walk. To [7, 5]: nearer */
  const am = (...sq) => ws(go([F(), M("simple")], [[5, 5], [10, 5]], { 1: () => stride(...sq) }), "aimless"); is("aimless", [am([10, 5], [10, 6], [10, 7], [10, 8]), am([10, 5], [9, 5], [8, 5], [7, 5])], [1, 0]);
  /* the healer heals the fighter (who acts after the monster) from 5 HP; the monster drops him before his turn, or misses. The heroes' order here: the healer first, then the monster, then the fighter */
  { const heal = kill => { const s = score_.makeScorer(), H = hero("H", "healer", { heal: { n: 1, d: 8, flat: 8, uses: 3, range: 30 } }), done = {}; playFight(field([F({ hp: 40 }), H, M("mindless")], [[5, 5], [3, 5], [6, 5]]), { think: i => { if (done[i]) return; done[i] = 1; if (i === 1) { st.hp[0] = 5; put(DO.HEAL, 0, 0); } if (i === 2) { if (kill) hurt(0, 40, false, 2); hit(0); } }, rounds: 1, faces: [1, 20, 10, 2, 2, 2, 2], damageFaces: Array(20).fill(1), watch: s.watch }); return ws(s.out, "helpWasted", "cleric"); }; is("helpWasted", [heal(true), heal(false)], [1, 0]); }
  /* a hero's breath (it has to come back) on one foe alone with 3 of 60 HP, whom his sword (4.5 + 4) would drop; with 40 of 60 */
  { const spend = hp => { const Z = Object.assign(hero("Z", "caster", { hp: 90 }), { areas: M("simple", [club, breath]).areas }); return ws(go([Z, M("simple")], [[5, 5], [6, 5]], { 0: () => { st.hp[1] = hp; put(DO.AREA, 0, aim(6, 5)); } }), "limitedOnDoomed", "wizard"); }; is("limitedOnDoomed", [spend(3), spend(40)], [1, 0]); }
  const sw = (hp, last) => { const g2 = Object.assign(F(), SH); const s = score_.makeScorer(), done = {}; playFight(field([g2, M("simple")], [[5, 5], [6, 5]]), { think: i => { const k = `${st.round}:${i}`; if (done[k]) return; done[k] = 1; if (k === "1:1") st.hp[0] = hp; if (k === "2:0") { hit(1); hit(1); last(); } }, rounds: 2, faces: [20, 1, ...Array(20).fill(2)], damageFaces: Array(20).fill(1), watch: s.watch }); return ws(s.out, "hurtAndSwinging", "fighter"); }; is("hurtAndSwinging", [sw(11, () => hit(1)), sw(11, () => put(DO.RAISE)), sw(80, () => hit(1))], [1, 0, 0]);

  /* parts add up the same whichever way they are cut, and three examples are kept, of the lowest seeds */
  const part = n => ({ ...score_.emptyScore(), minds: { animal: { turns: 1, never: { avoids: 1 } } }, examples: { "avoids|animal": [[n, 1, "M", ""]] } }), sum = (...l) => l.reduce((a, b) => score_.addScore(a, part(b)), score_.emptyScore()); is("added up", [JSON.stringify(sum(4, 1, 3, 2)) === JSON.stringify(sum(1, 2, 3, 4)), sum(4, 1, 3, 2).examples["avoids|animal"].map(e => e[0]), sum(4, 1, 3, 2).minds.animal], [true, [1, 2, 3], { turns: 4, never: { avoids: 4 } }]);
  /* the brain knows nothing of the score, and the score nothing of the brain */
  const text = f => fs.readFileSync(new URL(f, import.meta.url), "utf8"), from = f => [...text(f).matchAll(/^(?:import|export)\b[^;]*?from "([^"]+)"/gm)].map(m => m[1]); is("no thread between them", [["brains.mjs", "brain.table.mjs", "party.mjs"].flatMap(from).filter(f => /score|told|duel/.test(f)), /score\.mjs|told\.mjs|NEVER\b|\bOWN\b|WASTE/.test(text("brains.mjs") + text("brain.table.mjs") + text("party.mjs")), from("score.mjs").filter(f => /brain|party/.test(f))], [[], false, []]);
  /* told apart: two Minds whose marks lie far apart are told; two with the same marks are at chance */
  const marks = v => Array.from({ length: 40 }, (_, s) => [s, ...score_.MARKS.map((_, k) => k ? 0 : v + s % 3)]); is("told apart", [told_.tellApart({ mindless: marks(0), cunning: marks(200) }).right, told_.tellApart({ mindless: marks(100), cunning: marks(100) }).right, told_.tellApart({ mindless: marks(1) })], [1, .5, null]);
  /* the duel's floor: A's own ranges give 10, 12 and 9 for 1,000 turns, so 3 apart; B at 12 is 2 off: not shown; at 14, 4 off: shown. (Three events in 1,000 turns are 3 as well) */
  const s1 = n => ({ fights: 100, won: { heroes: 90 }, fell: 5, score: { ...score_.emptyScore(), minds: { cunning: { turns: 1000, left: 0, never: { idleHarmed: n }, chance: {}, made: {}, waste: {} } } } }), row = b => duel_.compareSums(s1(10), s1(b), [s1(12), s1(9)]).find(r => r.name === "cunning: never idleHarmed"); is("the noise floor", [row(12), row(14)].map(r => [r.diff, r.floor, r.shown]), [[2, 3, false], [4, 3, true]]);
});

/* 26. With the real creature data: the Wolf's card against its printed stat block (Monster Core), the same seed twice, and the plan check wired up. */
if (!fs.existsSync(DATA)) { console.log("No creature data (node tools/sim/fetch.mjs), so the last group was not run."); bad++; }
else {
  const heroCards2 = l => heroCards("ordinary", l), cards = loadCards(), pool = poolOf(cards), heroes = heroCards(), wolf = cards.find(c => c.name === "Wolf"), j = wolf.strikes[0];
  is("the Wolf", [wolf.level, wolf.ac, wolf.hp, wolf.speed, wolf.perception, wolf.mind, wolf.discipline, wolf.pack, j.name, j.bonus, j.parts[0].n, j.parts[0].d, j.parts[0].flat, j.knock], [1, 15, 24, 35, 7, "animal", "pack", [1, 4], "Jaws", 9, 1, 6, 2, 1]);
  is("a zombie is mindless and slow", cards.filter(c => c.name === "Plague Zombie").map(c => [c.mind, c.discipline, c.actions]), [["mindless", "none", 2]]);
  const play = seed => { const rec = []; playFight(lineup(seed, cards, pool, heroes), { think, rec }); return rec.join("\n"); }; let same = 0; for (let s = 1; s <= 200; s++) if (Buffer.from(play(s)).equals(Buffer.from(play(s)))) same++; is("200 seeds give byte-identical records twice", same, 200);
  /* recording and checking change nothing in the fight */
  { let off = 0; for (let s = 1; s <= 200; s++) { const set = lineup(s, cards, pool, heroes), a = playFight(set, { think }), b = playFight(set, { think, rec: [], counts: newCounts(), check: makeChecker().check }); if (JSON.stringify(a) !== JSON.stringify(b)) off++; } is("recording and checking don't change a fight", off, 0); }
  const r = playRange({ from: 1, n: 700, cards, pool, heroes }); is("700 fights without a referee break", r.breaks, {}); /* tier 2 has steps the module knows no plan for: those are counted, and with them every plan is accounted for */
  is("the plan check saw every plan", r.plan.checked + Object.values(r.plan.notBuilt).reduce((n, b) => n + b.n, 0) === r.plan.plans && r.plan.plans > 2000, true);
  { const c = makeChecker({ spoilEvery: 1 }); for (let s = 1; s <= 200; s++) { c.reset(); playFight(lineup(s, cards, pool, heroes), { think, check: c.check }); } is("and refused every plan it must", [c.out.spoiled === c.out.checked && c.out.spoiled > 500, c.out.spoiledTaken], [true, {}]); }
  /* A MONSTER KNOWS ONLY ITS PACKET: at every one of its turns in 300 real fights, what it can't know is changed (each hero's HP to another number that looks just as hurt; AC, saves and resistances; whether one it can't see is hurt), and it must choose the same turn to the square. (Before S4.1 it saw how hurt someone behind a wall was: 73 of 8,351 turns.)
     Turned round: when a hero it sees goes from fresh to nearly down, some choices must change, or the test would prove nothing */
  group("a monster's choice hangs on nothing hidden", () => { const by = lineups.tables(cards, heroCards2), out = { hp: 0, card: 0, unseen: 0, seen: 0 }; let n = 0; const band = p => p >= 1 ? 0 : p >= .5 ? 1 : p >= .25 ? 2 : 3, sees = (i, t) => loe(st.x[i], st.y[i], st.sz[i], st.x[t], st.y[t], st.sz[t]), foes = () => Array.from({ length: st.n }, (_, t) => t).filter(t => !st.side[t] && engine.up(t));
    const hide = { hp: () => { for (const t of foes()) { const same = []; for (let h = 1; h <= st.mx[t]; h++) if (band(h / st.mx[t]) === band(st.hp[t] / st.mx[t])) same.push(h); st.hp[t] = same[(st.turns * 7 + t * 3 + st.hp[t]) % same.length]; } }, card: () => { for (const t of foes()) st.card[t] = { ...st.card[t], ac: st.card[t].ac + 7, saves: { fortitude: 0, reflex: 20, will: -3 }, iwr: { ...st.card[t].iwr, res: [{ m: ~0, ex: 0, v: 9 }] } }; },
      unseen: i => { for (const t of foes()) if (!sees(i, t)) st.hp[t] = st.hp[t] === st.mx[t] ? 1 : st.mx[t]; }, seen: i => { for (const t of foes()) if (sees(i, t)) st.hp[t] = st.hp[t] === st.mx[t] ? 1 : st.mx[t]; } };
    const turn = i => { clearPlan(); think(i); return JSON.stringify([...st.pk.slice(0, st.pn), ...st.pa.slice(0, st.pn), ...st.pb.slice(0, st.pn), ...st.path.slice(0, st.pathN)]); };
    for (let s = 1; s <= 300; s++) playFight(lineups.setUp(s, cards, by), { think: i => { if (st.side[i]) { n++; const hp = st.hp.slice(), card = st.card, mark = st.mark.slice(), a = turn(i); for (const [k, f] of Object.entries(hide)) { st.mark.set(mark); st.card = [...card]; f(i); if (turn(i) !== a) out[k]++; st.hp.set(hp); st.card = card; } st.mark.set(mark); clearPlan(); } think(i); } });
    is("HP numbers, AC and saves, the unseen", [out.hp, out.card, out.unseen, out.seen > 50, n > 1000], [0, 0, 0, true, true]); });
  group("the score changes nothing", () => { const by = lineups.tables(cards, heroCards2), go = o => { const r = playRange({ from: 1, n: 300, cards, by, check: false, ...o }); delete r.score; return JSON.stringify(r); }; is("the same fights with it and without", go({ score: true }) === go({ score: false }), true); is("the same table given as a file's words changes nothing either", go({ score: false, table: { name: "same", minds: { cunning: { wary: 100 } } } }) === go({ score: false }), true); });
  group("a worse table shows", () => { const by = lineups.tables(cards, heroCards2), go = table => playRange({ from: 1, n: 1500, cards, by, check: false, table }).score.minds.cunning, a = go(null), b = go({ minds: { cunning: { wary: 0 } } }), share = r => (r.made.stepOut ?? 0) / r.chance.stepOut; /* seeds 1 to 1,500: 18 of 19 chances taken against 8 of 13. Not near none: a way of one square is laid as a Step whatever the table says, so half of these moves are safe by luck */ is("Cunning ones who mind no reaction", [share(a) > .7, share(a) - share(b) > .2, (b.never.provokesForNothing ?? 0) >= (a.never.provokesForNothing ?? 0)], [true, true, true]); });
  group("shuffled Minds", () => { const by = lineups.tables(cards, heroCards2), n = {}; let mixed = 0; for (let s = 1; s <= 1000; s++) { const l = lineups.shuffled(lineups.setUp(s, cards, by)), m = new Set(l.cards.filter(c => !c.role).map(c => c.mind)); if (m.size !== 1) mixed++; n[[...m][0]] = (n[[...m][0]] ?? 0) + 1; } is("one a fight, each about a fifth", [mixed, Object.keys(n).length, Object.values(n).every(v => v > 150 && v < 250)], [0, 5, true]); });
  /* seed 98155 once ended a run: its monsters don't fit on their own ground. Now each has a place, on no wall and on nobody else */
  group("too many for their ground", () => { const l = lineups.setUp(98155, cards, lineups.tables(cards, heroCards2)), used = new Set(); let bad_ = 0; l.cards.forEach((c, k) => { for (let q = 0; q < c.side * c.side; q++) { const s = (l.at[k][1] + Math.floor(q / c.side)) * W + l.at[k][0] + q % c.side; if (used.has(s) || l.map.cells[s] >= TRUNK) bad_++; used.add(s); } }); is("everyone has room", [bad_, playFight(l, { think }).broke], [0, null]); });
  group("the three budgets", () => { const n = { low: 0, moderate: 0, severe: 0 }; let over = 0; for (let k = 1; k <= 3000; k++) { const l = lineup(k, cards, pool, heroes); n[l.threat]++; if (l.xp > budgetFor(l.cards.filter(c => c.role).length, l.threat)) over++; } is("each about a third of 3,000 seeds, none over its budget", [Object.values(n).every(v => v > 900 && v < 1100), over], [true, 0]); });
  group("a run says what it was made with", () => { const o = JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL("run.mjs", import.meta.url)), "--fights", "20", "--procs", "1", "--sums"], { encoding: "utf8" })), commit = /^Commit: (.+)$/m.exec(fs.readFileSync(new URL("data/pf2e/SOURCE.txt", import.meta.url), "utf8"))[1]; is("the data's version and commit, and the simulator's version", [o.creatureData.includes(commit) && /^PF2e \d+\.\d+\.\d+, commit /.test(o.creatureData) && o.creatureData.includes(cardsFile.dataSource().version), typeof sums.VERSION === "string" && o.simulator === sums.VERSION, cardsFile.dataSource().commit === commit], [true, true, true]); });
  /* the same four faults in real fights, one at a time, planted before every plan (review round 2 found none of 300 such fights stopped). Not every fight has a reaction, a shield, fear or a hold in it: each fault must stop some, and the untouched fights none */
  group("planted faults in real fights", () => { const plant = { nothing: () => {}, reactions: () => st.react.fill(1), shields: () => st.raised.fill(1), frightened: () => { for (let e = 0; e < st.efN; e++) if (st.efKind[e] === C.FRIGHTENED) st.efVal[e] = 4; }, holds: () => { for (let q = 0; q < st.holdLeft.length; q++) if (st.hold[q]) st.holdLeft[q] = 2; } };
    const stops = f => { let n = 0; for (let s = 1; s <= 300; s++) if (playFight(lineup(s, cards, pool, heroes), { think: i => { f(); think(i); } }).broke) n++; return n; }, n = Object.fromEntries(Object.entries(plant).map(([k, f]) => [k, stops(f)])); /* 300 fights and no longer 150: the real heroes are seldom held, first in seed 164 */ is("each is caught", [n.nothing, n.reactions, n.shields, n.frightened > 0, n.holds > 0], [0, 300, 300, true, true]); });
  /* and tier 3's: the heroes against two of a kind that has the thing, every such kind that a level 1 party can meet, one fight each. The fault is planted before every plan */
  group("planted faults in real fights, tier 3", () => { const may = cards.filter(c => !c.unfit && c.level <= 4), kinds = { "an affliction's stage": [c => JSON.stringify(c.strikes).includes('"stages"'), () => { for (const l of st.ills) for (const q of l) q.stage = q.stage % q.ill.stages.length + 1; }], "immunity to an aura or a power": [c => c.auras.some(a => a.immune) || c.areas.some(a => a.immune), () => st.immune.clear()], "spells without end": [c => c.pools.some(n => n < 9) && c.areas.some(a => a.pool != null), () => { for (let k = 0; k < st.n; k++) st.card[k].pools.forEach((n, z) => { st.uses[k * engine.POOLS + z] = 9; }); }], "powers that need no rest": [c => c.areas.some(a => a.wait), () => st.areaAt.fill(0)], "a loosened grip": [c => c.strikes.some(s => s.armed), () => st.grip.fill(1)] };
    for (const [name, [has_, fault]] of Object.entries(kinds)) { const list = may.filter(has_); let plain = 0, caught = 0; list.forEach((c, s) => { const run = f => playFight(field([...heroes.slice(0, 4), c, c], [[2, 4], [2, 6], [1, 5], [1, 7], [9, 4], [9, 8]], bare(), s + 1), { think: i => { f(); think(i); } }).broke; if (run(() => {})) plain++; if (run(fault)) caught++; }); if (process.env.SAY) console.log(name, list.length, plain, caught); is(name, [list.length > 4, plain, caught > 0], [true, 0, true]); } });
  /* the levels: a seed picks its own by a die of its own, each about a third; asked for by name it gives the same fight. The pool: from two levels under the party to two over by the published XP (20, 30, 40, 60, 80), and three over (120) only alone */
  group("party levels in fights", () => { const by = lineups.tables(cards, heroCards2), n = { 1: 0, 3: 0, 5: 0 }; let same = 0, odd = 0, tough = 0, pair = 0; for (let s = 1; s <= 3000; s++) { const l = lineups.levelOf(s); n[l]++; const a = lineups.setUp(s, cards, by), foes = a.cards.filter(c => !c.role); if (s <= 200 && JSON.stringify([a.index, a.at]) === JSON.stringify([lineups.setUp(s, cards, by, l).index, lineups.setUp(s, cards, by, l).at])) same++; if (a.level !== l || a.cards.some(c => c.role && c.level !== l) || foes.some(c => c.level < l - 2 || c.level > l + 3) || foes.reduce((v, c) => v + { "-2": 20, "-1": 30, 0: 40, 1: 60, 2: 80, 3: 120 }[c.level - l], 0) !== a.xp) odd++; if (foes.some(c => c.level === l + 3)) { tough++; if (foes.length > 1) pair++; } }
    is("each about a third, by the table, a tough foe alone", [Object.values(n).every(v => v > 900 && v < 1100), same, odd, tough > 20, pair], [true, 200, 0, true, 0]); });
  /* the new faults in real fights of every level, planted before every plan of the hero in question */
  group("planted faults in real fights: the heroes' day", () => { const by = lineups.tables(cards, heroCards2), kind = (k, f) => () => { for (let i = 0; i < st.n; i++) st.card[i].stores?.forEach((q, p) => { if (q.kind === k) f(i * engine.POOLS + p, st.card[i].pools[p]); }); }, full = (q, n) => { st.uses[q] = n; };
    const plant = { nothing: () => {}, slots: kind("slot", full), font: kind("font", full), focus: kind("focus", full), sneak: () => st.acted.fill(0) }, n = {}; for (const [k, f] of Object.entries(plant)) { n[k] = 0; for (let s = 1; s <= 150; s++) { const r = playFight(lineups.setUp(s, cards, by), { think: i => { f(); think(i); } }); if (r.broke) n[k]++; } } if (process.env.SAY) console.log(n); is("each stops some fights, and none is stopped without", [n.nothing, n.slots > 20, n.font > 20, n.focus > 20, n.sneak > 0], [0, true, true, true, true]); });
  /* the three fights of the first 60,000 that the referee stopped: two over the list of the dead one's conditions (77), one over a fleeing creature in a corner whose last Stride ended nearer to what it fled from */
  group("three fights the referee once stopped", () => { const by = lineups.tables(cards, heroCards2); is("they run to their end", [23744, 50754, 35535].map(s => playFight(lineups.setUp(s, cards, by), { think }).broke), [null, null, null]); });
  /* 2 processes and 4: the same sums to the byte, with every level in them */
  group("2 and 4 processes", () => { const go = procs => execFileSync(process.execPath, [fileURLToPath(new URL("run.mjs", import.meta.url)), "--fights", "600", "--procs", String(procs), "--sums"], { encoding: "utf8" }), a = go(2); is("the same sums", [a === go(4), Object.keys(JSON.parse(a).byLevel)], [true, ["1", "3", "5"]]); });
  is("a map draws", drawMap(makeMap("rooms", new Dice(1), 1).cells).split("\n").length, H);
}
console.log(`${good} passed, ${bad} failed.`); process.exitCode = bad ? 1 : 0;
