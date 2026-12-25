/* The simulator's own tests: node tools/sim/test.mjs. Every expected number was worked out by hand from the rule's text first; the working is written
   beside it. A test that fails is a finding about the engine, never a reason to change the number. No creature data is needed but for the last group. */
import fs from "node:fs";
import { Dice, attackPenalty, canTrip, damageMask, degreeOf, dyingFrom, gapFt, massive, rangePenalty, readIwr, recovery, rollStrike, throughIwr } from "./rules.mjs";
import { DO, GOAL, atk, attackNumbers, begin, clearPlan, dist, flood, flanks, hurt, loe, mend, newCounts, playFight, put, putWay, st, standable, stepCost } from "./engine.mjs";
import { CELLS, H, HARD, KINDS, SOLID, TRUNK, W, drawMap, makeMap } from "./maps.mjs";
import { refereeAct, refereeState } from "./referee.mjs";
import { DATA, cardOf, heroCard, heroCards, loadCards } from "./cards.mjs";
import { budgetFor, lineup, poolOf } from "./lineup.mjs";
import { makeChecker, wallSegments } from "./plancheck.mjs";
import { playRange } from "./sum.mjs";
import { think } from "./brains.mjs";
import { distanceBetween, findRoute } from "../../scripts/move.mjs";
import { effectBetween } from "../../scripts/area.mjs";

let good = 0, bad = 0;
const is = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) good++; else { bad++; console.log(`FAIL ${name}\n     got  ${a}\n     want ${b}`); } };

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
/* weakness 5 to holy, a holy blade: once for the hit: 16 + 5 = 21 */
is("a weakness to holy counts once a hit", through({ weaknesses: [w("holy", 5)] }, ["holy"]), 21);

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
  /* one more ordinary blow while dying 2: dying 3 */
  hurt(0, 3, false, 2); is("hurt while dying", st.dying[0], 3);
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
/* the budget: Moderate is 80 for four, 60 for three, 100 for five */
is("budgets", [3, 4, 5].map(budgetFor), [60, 80, 100]);

/* 13. With the real creature data: the Wolf's card against its printed stat block (Monster Core), the same seed twice, and the plan check wired up. */
if (!fs.existsSync(DATA)) { console.log("No creature data (node tools/sim/fetch.mjs), so the last group was not run."); bad++; }
else {
  const cards = loadCards(), pool = poolOf(cards), heroes = heroCards(), wolf = cards.find(c => c.name === "Wolf"), j = wolf.strikes[0];
  is("the Wolf", [wolf.level, wolf.ac, wolf.hp, wolf.speed, wolf.perception, wolf.mind, wolf.discipline, wolf.pack, j.name, j.bonus, j.parts[0].n, j.parts[0].d, j.parts[0].flat, j.knock], [1, 15, 24, 35, 7, "animal", "pack", [1, 4], "Jaws", 9, 1, 6, 2, 1]);
  is("a zombie is mindless and slow", cards.filter(c => c.name === "Plague Zombie").map(c => [c.mind, c.discipline, c.actions]), [["mindless", "none", 2]]);
  const play = seed => { const rec = []; playFight(lineup(seed, cards, pool, heroes), { think, rec }); return rec.join("\n"); }; let same = 0; for (let s = 1; s <= 200; s++) if (Buffer.from(play(s)).equals(Buffer.from(play(s)))) same++; is("200 seeds give byte-identical records twice", same, 200);
  /* recording and checking change nothing in the fight */
  { let off = 0; for (let s = 1; s <= 200; s++) { const set = lineup(s, cards, pool, heroes), a = playFight(set, { think }), b = playFight(set, { think, rec: [], counts: newCounts(), check: makeChecker().check }); if (JSON.stringify(a) !== JSON.stringify(b)) off++; } is("recording and checking don't change a fight", off, 0); }
  const r = playRange({ from: 1, n: 500, cards, pool, heroes }); is("500 fights without a referee break", r.breaks, {}); is("the plan check saw every plan", r.plan.checked === r.plan.plans && r.plan.plans > 2000, true);
  { const c = makeChecker({ spoilEvery: 1 }); for (let s = 1; s <= 200; s++) { c.reset(); playFight(lineup(s, cards, pool, heroes), { think, check: c.check }); } is("and refused every plan it must", [c.out.spoiled === c.out.checked && c.out.spoiled > 500, c.out.spoiledTaken], [true, {}]); }
  is("a map draws", drawMap(makeMap("rooms", new Dice(1), 1).cells).split("\n").length, H);
}
console.log(`${good} passed, ${bad} failed.`); process.exitCode = bad ? 1 : 0;
