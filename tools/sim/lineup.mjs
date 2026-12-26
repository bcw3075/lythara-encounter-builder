/* One seed's fight before it starts: who fights whom and where. The budget is the published one ("Encounter Budget", "Creature XP and Role"). */
import { Dice } from "./rules.mjs";
import { CELLS, H, HARD, KINDS, W, makeMap } from "./maps.mjs";

/** The party levels there are heroes for (heroes.data.mjs). */
export const LEVELS = [1, 3, 5];
/** The level asked for with --level (none asked for: null, and each seed picks its own), or an Error in plain words. */
export function levelFrom(v) { if (v === null || v === undefined) return null; if (!LEVELS.includes(v)) throw new Error(`--level takes ${LEVELS.join(", ")}: heroes.data.mjs holds the heroes there are.`); return v; }
/** Which level a seed plays when none is asked for: its own die, thrown for nothing else, so asking for that same level gives the same fight. */
export const levelOf = seed => LEVELS[new Dice(Math.imul(seed, 0x2C1B3C6D) ^ 0x5F356495).int(LEVELS.length)];
/** Everything a line-up is drawn from, by party level: { 1: { pool, heroes }, ... }. */
export const tables = (cards, heroesOf) => Object.fromEntries(LEVELS.map(l => [l, { pool: poolOf(cards, l), heroes: heroesOf(l) }]));
/** The line-up of a seed out of those tables, at the level asked for or its own. */
export const setUp = (seed, cards, by, level = null) => { const t = by[level ?? levelOf(seed)]; return lineup(seed, cards, t.pool, t.heroes); };
/** The same fight with its monsters under one Mind drawn from the seed (and the Discipline the module guesses for that Mind), not their own: so that what tells Minds apart is how they play and not which creatures have them. */
const DISCIPLINE = { mindless: "none", animal: "pack", simple: "loose", cunning: "loose", tactician: "trained" }, other = new Map();
export function shuffled(set) { const minds = Object.keys(DISCIPLINE), mind = minds[new Dice(Math.imul(set.seed, 0x3AD8025F) ^ 0x1F123BB5).int(minds.length)]; return { ...set, cards: set.cards.map(c => { if (c.role || c.mind === mind) return c; let by = other.get(c); if (!by) other.set(c, by = {}); return by[mind] ??= { ...c, mind, discipline: DISCIPLINE[mind] }; }) }; }
export const XP = { "-4": 10, "-3": 15, "-2": 20, "-1": 30, 0: 40, 1: 60, 2: 80, 3: 120, 4: 160 };
/** "Encounter Budget" (GM Core): the XP for four heroes, and the character adjustment for each hero more or fewer. */
export const BUDGETS = { low: [60, 20], moderate: [80, 20], severe: [120, 30] }, THREATS = Object.keys(BUDGETS);
export const budgetFor = (heroes, threat = "moderate") => BUDGETS[threat][0] + BUDGETS[threat][1] * (heroes - 4);

/* a creature three levels over the party stands alone */
const ALONE = 120;
/** The creatures a party of this level can meet here, by XP: from two levels under it to two over, and three over as a single tough foe, the only one in its fight. */
export function poolOf(cards, level = 1) {
  const by = new Map(); cards.forEach((c, k) => { if (c.unfit || c.level < level - 2 || c.level > level + 3) return; const xp = XP[c.level - level]; if (!by.has(xp)) by.set(xp, []); by.get(xp).push(k); });
  return { level, by, prices: [...by.keys()].sort((a, b) => b - a), cheapest: Math.min(...by.keys()) };
}
/** { seed, level, map, cards: [card], at: [[x, y]], index: [index in cards, or -1 for a hero], xp, shape, threat }. Heroes come first. */
export function lineup(seed, cards, pool, heroes) {
  const dice = new Dice(Math.imul(seed, 0x9E3779B1) ^ 0x51ED270B), n = 3 + dice.int(3), pick = heroes.map((_, k) => k), who = [], index = [];
  if (n === 3) pick.splice(dice.int(4), 1); else if (n === 5) pick.push(dice.int(4)); for (const k of pick) { who.push(heroes[k]); index.push(-1); }
  /* packs of one kind, or a mixed band; each filled until nothing more fits the budget */
  const threat = THREATS[new Dice(Math.imul(seed, 0x6C8E9CF5) ^ 0x3C6EF372).int(THREATS.length)];   /* its own dice, so the budget changes nothing else a seed decides */
  let left = budgetFor(n, threat), xp = 0; const shape = dice.int(2) ? "one kind" : "mixed", add = k => { const p = XP[cards[k].level - pool.level]; left -= p; xp += p; who.push(cards[k]); index.push(k); };
  const draw = () => { const can = pool.prices.filter(p => p <= left && (p < ALONE || !index.some(k => k >= 0))), at = can[dice.int(can.length)], list = pool.by.get(at); return list[dice.int(list.length)]; };
  if (shape === "one kind") { const k = draw(), p = XP[cards[k].level - pool.level]; while (p <= left && (p < ALONE || xp === 0)) add(k); }
  while (left >= pool.cheapest && !index.some(k => k >= 0 && XP[cards[k].level - pool.level] >= ALONE)) add(draw());
  const most = Math.max(...who.map(c => c.side)), map = makeMap(KINDS[dice.int(3)], dice, most), taken = new Uint8Array(CELLS), at = [];
  who.forEach((c, k) => {
    const [x0, y0, x1, y1] = index[k] < 0 ? map.heroes : map.monsters, fits = (x, y) => { for (let j = y; j < y + c.side; j++) for (let i = x; i < x + c.side; i++) if (i > x1 || j > y1 || map.cells[j * W + i] > HARD || taken[j * W + i]) return false; return true; };
    let x, y, tries = 0; do { x = x0 + dice.int(x1 - x0 + 1); y = y0 + dice.int(y1 - y0 + 1); } while (!fits(x, y) && ++tries < 200);
    if (tries >= 200) { let ok = false; for (y = y0; y <= y1 && !ok; y++) for (x = x0; x <= x1 && !ok; x++) if (fits(x, y)) ok = true; x--; y--;   /* the loops step once past the square found */
      /* not even one free place on its own side (seed 98155: five Hadrosaurids, three squares wide, in the woods): the nearest beside it, and never on the other side's ground */
      if (!ok) { const o = index[k] < 0 ? map.monsters : map.heroes; let best = Infinity; for (let v = 0; v + c.side <= H; v++) for (let u = 0; u + c.side <= W; u++) { const far = Math.max(0, x0 - u, u + c.side - 1 - x1) + Math.max(0, y0 - v, v + c.side - 1 - y1); if (far >= best || u <= o[2] && u + c.side > o[0] && v <= o[3] && v + c.side > o[1]) continue; let free = true; for (let q = v; q < v + c.side && free; q++) for (let p = u; p < u + c.side; p++) if (map.cells[q * W + p] > HARD || taken[q * W + p]) { free = false; break; } if (free) { best = far; x = u; y = v; } } if (best === Infinity) throw new Error(`seed ${seed}: no room for ${c.name}`); } }
    for (let j = y; j < y + c.side; j++) for (let i = x; i < x + c.side; i++) taken[j * W + i] = 1;
    at.push([x, y]);
  });
  return { seed, level: pool.level, map, cards: who, at, index, xp, shape, threat };
}
