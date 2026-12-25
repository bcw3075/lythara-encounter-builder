/* One seed's fight before it starts: who fights whom and where. The budget is the published one ("Encounter Budget", "Creature XP and Role"). */
import { Dice } from "./rules.mjs";
import { CELLS, HARD, KINDS, W, makeMap } from "./maps.mjs";

/** The party levels there are heroes for (heroes.data.mjs). Above 1 waits for real hero data: a level 1 stand-in with bigger numbers would be a guess dressed up as a result. */
export const LEVELS = [1];
/** The level asked for with --level, or an Error in plain words. */
export function levelFrom(v) { if (!Number.isInteger(v) || v < 1 || v > 5) throw new Error("--level takes a party level, 1 to 5."); if (!LEVELS.includes(v)) throw new Error(`There are no level ${v} heroes yet, only level ${LEVELS.join(", ")}: heroes.data.mjs holds the ones there are.`); return v; }
export const XP = { "-4": 10, "-3": 15, "-2": 20, "-1": 30, 0: 40, 1: 60, 2: 80, 3: 120, 4: 160 };
/** "Encounter Budget" (GM Core): the XP for four heroes, and the character adjustment for each hero more or fewer. */
export const BUDGETS = { low: [60, 20], moderate: [80, 20], severe: [120, 30] }, THREATS = Object.keys(BUDGETS);
export const budgetFor = (heroes, threat = "moderate") => BUDGETS[threat][0] + BUDGETS[threat][1] * (heroes - 4);

/** The creatures a party of this level can meet here: two levels under it to two over (-1 to 3 for level 1) that a tier 1 fight can hold, by XP. */
export function poolOf(cards, level = 1) {
  const by = new Map(); cards.forEach((c, k) => { if (c.unfit || Math.abs(c.level - level) > 2) return; const xp = XP[c.level - level]; if (!by.has(xp)) by.set(xp, []); by.get(xp).push(k); });
  return { level, by, prices: [...by.keys()].sort((a, b) => b - a), cheapest: Math.min(...by.keys()) };
}
/** { seed, map, cards: [card], at: [[x, y]], index: [index in cards, or -1 for a hero], xp, shape, threat }. Heroes come first. */
export function lineup(seed, cards, pool, heroes) {
  const dice = new Dice(Math.imul(seed, 0x9E3779B1) ^ 0x51ED270B), n = 3 + dice.int(3), pick = heroes.map((_, k) => k), who = [], index = [];
  if (n === 3) pick.splice(dice.int(4), 1); else if (n === 5) pick.push(dice.int(4)); for (const k of pick) { who.push(heroes[k]); index.push(-1); }
  /* packs of one kind, or a mixed band; each filled until nothing more fits the budget */
  const threat = THREATS[new Dice(Math.imul(seed, 0x6C8E9CF5) ^ 0x3C6EF372).int(THREATS.length)];   /* its own dice, so the budget changes nothing else a seed decides */
  let left = budgetFor(n, threat), xp = 0; const shape = dice.int(2) ? "one kind" : "mixed", add = k => { const p = XP[cards[k].level - pool.level]; left -= p; xp += p; who.push(cards[k]); index.push(k); };
  const draw = () => { const can = pool.prices.filter(p => p <= left), at = can[dice.int(can.length)], list = pool.by.get(at); return list[dice.int(list.length)]; };
  if (shape === "one kind") { const k = draw(), p = XP[cards[k].level - pool.level]; while (p <= left) add(k); }
  while (left >= pool.cheapest) add(draw());
  const most = Math.max(...who.map(c => c.side)), map = makeMap(KINDS[dice.int(3)], dice, most), taken = new Uint8Array(CELLS), at = [];
  who.forEach((c, k) => {
    const [x0, y0, x1, y1] = index[k] < 0 ? map.heroes : map.monsters, fits = (x, y) => { for (let j = y; j < y + c.side; j++) for (let i = x; i < x + c.side; i++) if (i > x1 || j > y1 || map.cells[j * W + i] > HARD || taken[j * W + i]) return false; return true; };
    let x, y, tries = 0; do { x = x0 + dice.int(x1 - x0 + 1); y = y0 + dice.int(y1 - y0 + 1); } while (!fits(x, y) && ++tries < 200);
    if (tries >= 200) { let ok = false; for (y = y0; y <= y1 && !ok; y++) for (x = x0; x <= x1 && !ok; x++) if (fits(x, y)) ok = true; if (!ok) throw new Error(`seed ${seed}: no room for ${c.name}`); x--; y--; }   /* the loops step once past the square found */
    for (let j = y; j < y + c.side; j++) for (let i = x; i < x + c.side; i++) taken[j * W + i] = 1;
    at.push([x, y]);
  });
  return { seed, map, cards: who, at, index, xp, shape, threat };
}
