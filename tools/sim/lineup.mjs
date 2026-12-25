/* One seed's fight before it starts: who fights whom and where. The budget is the published one ("Encounter Budget", "Creature XP and Role"). */
import { Dice } from "./rules.mjs";
import { CELLS, HARD, KINDS, W, makeMap } from "./maps.mjs";

export const PARTY_LEVEL = 1;
export const XP = { "-4": 10, "-3": 15, "-2": 20, "-1": 30, 0: 40, 1: 60, 2: 80, 3: 120, 4: 160 };
/** Moderate: 80 XP for four heroes, 20 more or less for each hero more or fewer. */
export const budgetFor = heroes => 80 + 20 * (heroes - 4);

/** The creatures a level 1 party can meet here: levels -1 to 3 that a tier 1 fight can hold, by XP. */
export function poolOf(cards) {
  const by = new Map(); cards.forEach((c, k) => { if (c.unfit || c.level < -1 || c.level > 3) return; const xp = XP[c.level - PARTY_LEVEL]; if (!by.has(xp)) by.set(xp, []); by.get(xp).push(k); });
  return { by, prices: [...by.keys()].sort((a, b) => b - a), cheapest: Math.min(...by.keys()) };
}
/** { seed, map, cards: [card], at: [[x, y]], index: [index in cards, or -1 for a hero], xp, shape }. Heroes come first. */
export function lineup(seed, cards, pool, heroes) {
  const dice = new Dice(Math.imul(seed, 0x9E3779B1) ^ 0x51ED270B), n = 3 + dice.int(3), pick = heroes.map((_, k) => k), who = [], index = [];
  if (n === 3) pick.splice(dice.int(4), 1); else if (n === 5) pick.push(dice.int(4)); for (const k of pick) { who.push(heroes[k]); index.push(-1); }
  /* packs of one kind, or a mixed band; each filled until nothing more fits the budget */
  let left = budgetFor(n), xp = 0; const shape = dice.int(2) ? "one kind" : "mixed", add = k => { const p = XP[cards[k].level - PARTY_LEVEL]; left -= p; xp += p; who.push(cards[k]); index.push(k); };
  const draw = () => { const can = pool.prices.filter(p => p <= left), at = can[dice.int(can.length)], list = pool.by.get(at); return list[dice.int(list.length)]; };
  if (shape === "one kind") { const k = draw(), p = XP[cards[k].level - PARTY_LEVEL]; while (p <= left) add(k); }
  while (left >= pool.cheapest) add(draw());
  const most = Math.max(...who.map(c => c.side)), map = makeMap(KINDS[dice.int(3)], dice, most), taken = new Uint8Array(CELLS), at = [];
  who.forEach((c, k) => {
    const [x0, y0, x1, y1] = index[k] < 0 ? map.heroes : map.monsters, fits = (x, y) => { for (let j = y; j < y + c.side; j++) for (let i = x; i < x + c.side; i++) if (i > x1 || j > y1 || map.cells[j * W + i] > HARD || taken[j * W + i]) return false; return true; };
    let x, y, tries = 0; do { x = x0 + dice.int(x1 - x0 + 1); y = y0 + dice.int(y1 - y0 + 1); } while (!fits(x, y) && ++tries < 200);
    if (tries >= 200) { let ok = false; for (y = y0; y <= y1 && !ok; y++) for (x = x0; x <= x1 && !ok; x++) if (fits(x, y)) ok = true; if (!ok) throw new Error(`seed ${seed}: no room for ${c.name}`); x--; y--; }   /* the loops step once past the square found */
    for (let j = y; j < y + c.side; j++) for (let i = x; i < x + c.side; i++) taken[j * W + i] = 1;
    at.push([x, y]);
  });
  return { seed, map, cards: who, at, index, xp, shape };
}
