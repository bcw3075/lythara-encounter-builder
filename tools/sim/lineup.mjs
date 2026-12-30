/* One seed's fight before it starts: who fights whom and where. The budget is the published one ("Encounter Budget", "Creature XP and Role"). */
import { Dice } from "./rules.mjs";
import { CELLS, GAPS, H, HARD, KINDS, W, makeGap, makeMap, openEdge, resize } from "./maps.mjs";
import { boardsFrom, boardMap } from "./boards/load.mjs";
import { scenarioSet } from "./scenario.mjs";

/** The party levels there are heroes for (heroes.data.mjs). */
export const LEVELS = [1, 3, 5];
/** The level asked for with --level (none asked for: null, and each seed picks its own), or an Error in plain words. */
export function levelFrom(v) { if (v === null || v === undefined) return null; if (!LEVELS.includes(v)) throw new Error(`--level takes ${LEVELS.join(", ")}: heroes.data.mjs holds the heroes there are.`); return v; }
/** Which level a seed plays when none is asked for: its own die, thrown for nothing else, so asking for that same level gives the same fight. */
export const levelOf = seed => LEVELS[new Dice(Math.imul(seed, 0x2C1B3C6D) ^ 0x5F356495).int(LEVELS.length)];
/** Everything a line-up is drawn from, by party level: { 1: { pool, heroes }, ... }. */
export const tables = (cards, heroesOf) => Object.fromEntries(LEVELS.map(l => [l, { pool: poolOf(cards, l), wide: poolOf(cards, l, -4, 4), heroes: heroesOf(l) }]));
/** The line-up of a seed out of those tables, at the level asked for or its own. */
export const setUp = (seed, cards, by, level = null, on = null) => { if (on?.scenarios) return roofed(scenarioSet(seed, cards, by, on)); /* a prepared encounter (scenario.mjs): its own party level, foes and places */ const t = by[level ?? levelOf(seed)]; return roofed(on ? withSetting(lineup(seed, cards, t.pool, t.heroes, on.ends ? t.wide : null), on) : lineup(seed, cards, t.pool, t.heroes)); };
/** How high a place is, in feet, by its kind of map: one of the list, by the seed; none in it: open to the sky. A first guess. Only --flying (flying.mjs) makes anything of it */
export const CEILING = { open: [], woods: [], pass: [], hedge: [], rooms: [10, 15] };
/** Gives a set the ceiling of its place: squares, and never lower than its tallest creature stands. null: the open sky */
export function roofed(set) { const list = CEILING[set.map.kind] ?? []; return { ...set, ceiling: list.length ? Math.max(list[own(set.seed, 0x2545F491, 0x4F6CDD1D).int(list.length)] / 5, ...set.cards.map(c => c.side)) : null }; }
/** The same fight with its monsters under one Mind drawn from the seed (and the Discipline the module guesses for that Mind), not their own: so that what tells Minds apart is how they play and not which creatures have them. */
const DISCIPLINE = { mindless: "none", animal: "pack", simple: "loose", cunning: "loose", tactician: "trained" }, other = new Map();
export function shuffled(set) { const minds = Object.keys(DISCIPLINE), mind = minds[new Dice(Math.imul(set.seed, 0x3AD8025F) ^ 0x1F123BB5).int(minds.length)]; return { ...set, cards: set.cards.map(c => { if (c.role || c.mind === mind) return c; let by = other.get(c); if (!by) other.set(c, by = {}); return by[mind] ??= { ...c, mind, discipline: DISCIPLINE[mind] }; }) }; }
export const XP = { "-4": 10, "-3": 15, "-2": 20, "-1": 30, 0: 40, 1: 60, 2: 80, 3: 120, 4: 160 };
/** "Encounter Budget" (GM Core): the XP for four heroes, and the character adjustment for each hero more or fewer. */
export const BUDGETS = { low: [60, 20], moderate: [80, 20], severe: [120, 30], trivial: [40, 10], extreme: [160, 40] }, THREATS = ["low", "moderate", "severe"], ALL_THREATS = ["trivial", ...THREATS, "extreme"];
export const budgetFor = (heroes, threat = "moderate") => BUDGETS[threat][0] + BUDGETS[threat][1] * (heroes - 4);

/* a creature three levels over the party stands alone */
const ALONE = 120;
/** The creatures a party of this level can meet here, by XP: from two levels under it to two over, and three over as a single tough foe, the only one in its fight. With least -4 and most 4: the whole published table. */
export function poolOf(cards, level = 1, least = -2, most = 3) {
  const by = new Map(); cards.forEach((c, k) => { if (c.unfit || c.level < level + least || c.level > level + most) return; const xp = XP[c.level - level]; if (!by.has(xp)) by.set(xp, []); by.get(xp).push(k); });
  return { level, by, prices: [...by.keys()].sort((a, b) => b - a), cheapest: Math.min(...by.keys()) };
}
/** { seed, level, map, cards: [card], at: [[x, y]], index: [index in cards, or -1 for a hero], xp, shape, threat }. Heroes come first. */
export function lineup(seed, cards, pool, heroes, wide = null) { resize();
  const dice = new Dice(Math.imul(seed, 0x9E3779B1) ^ 0x51ED270B), n = 3 + dice.int(3), pick = heroes.map((_, k) => k), who = [], index = [];
  if (n === 3) pick.splice(dice.int(4), 1); else if (n === 5) pick.push(dice.int(4)); for (const k of pick) { who.push(heroes[k]); index.push(-1); }
  /* packs of one kind, or a mixed band; each filled until nothing more fits the budget */
  const threat = THREATS[new Dice(Math.imul(seed, 0x6C8E9CF5) ^ 0x3C6EF372).int(THREATS.length)];   /* its own dice, so the budget changes nothing else a seed decides */
  const end = wide ? endOf(seed) : null; if (end) return ending(seed, cards, wide, end, n, who, index, dice);
  let left = budgetFor(n, threat), xp = 0; const shape = dice.int(2) ? "one kind" : "mixed", add = k => { const p = XP[cards[k].level - pool.level]; left -= p; xp += p; who.push(cards[k]); index.push(k); };
  const draw = () => { const can = pool.prices.filter(p => p <= left && (p < ALONE || !index.some(k => k >= 0))), at = can[dice.int(can.length)], list = pool.by.get(at); return list[dice.int(list.length)]; };
  if (shape === "one kind") { const k = draw(), p = XP[cards[k].level - pool.level]; while (p <= left && (p < ALONE || xp === 0)) add(k); }
  while (left >= pool.cheapest && !index.some(k => k >= 0 && XP[cards[k].level - pool.level] >= ALONE)) add(draw());
  const most = Math.max(...who.map(c => c.side)), map = makeMap(KINDS[dice.int(3)], dice, most), at = place(seed, who, index, map, dice);
  return { seed, level: pool.level, map, cards: who, at, index, xp, shape, threat };
}
/* everyone gets a place on their own side's ground: [[x, y]] */
function place(seed, who, index, map, dice) {
  const taken = new Uint8Array(CELLS), at = [];
  who.forEach((c, k) => {
    const [x0, y0, x1, y1] = index[k] < 0 ? map.heroes : map.monsters, fits = (x, y) => { for (let j = y; j < y + c.side; j++) for (let i = x; i < x + c.side; i++) if (i > x1 || j > y1 || map.cells[j * W + i] > HARD || taken[j * W + i]) return false; return true; };
    let x, y, tries = 0; do { x = x0 + dice.int(x1 - x0 + 1); y = y0 + dice.int(y1 - y0 + 1); } while (!fits(x, y) && ++tries < 200);
    if (tries >= 200) { let ok = false; for (y = y0; y <= y1 && !ok; y++) for (x = x0; x <= x1 && !ok; x++) if (fits(x, y)) ok = true; x--; y--;   /* the loops step once past the square found */
      /* not even one free place on its own side (seed 98155: five Hadrosaurids, three squares wide, in the woods): the nearest beside it, and never on the other side's ground */
      if (!ok) { const o = index[k] < 0 ? map.monsters : map.heroes; let best = Infinity; for (let v = 0; v + c.side <= H; v++) for (let u = 0; u + c.side <= W; u++) { const far = Math.max(0, x0 - u, u + c.side - 1 - x1) + Math.max(0, y0 - v, v + c.side - 1 - y1); if (far >= best || u <= o[2] && u + c.side > o[0] && v <= o[3] && v + c.side > o[1]) continue; let free = true; for (let q = v; q < v + c.side && free; q++) for (let p = u; p < u + c.side; p++) if (map.cells[q * W + p] > HARD || taken[q * W + p]) { free = false; break; } if (free) { best = far; x = u; y = v; } } if (best === Infinity) throw new Error(`seed ${seed}: no room for ${c.name}`); } }
    for (let j = y; j < y + c.side; j++) for (let i = x; i < x + c.side; i++) taken[j * W + i] = 1;
    at.push([x, y]);
  });
  return at;
}

/* ---- the settings: five switches, { gap, exit, guard, starts, ends }, all off without them. Each is drawn with dice of its own, thrown for nothing else, so with one on nothing else a seed decides moves
   (but a seed that gets a gap gets another map and its places on it, and one that gets another budget other foes: that is what it asks for) ---- */
export const SETTINGS = ["gap", "exit", "guard", "starts", "ends"], ALL_ON = Object.fromEntries(SETTINGS.map(k => [k, true])), STARTS = ["alert", "hidden", "unaware", "asleep"];
/** One more, not in "all" (which stays the mix every earlier count was made with): `help`, others of the same company near by, off the map. "all+help" is all of them. It needs a way out, so it brings `exit`. `carved` in its place is the first build of it, for comparison only (reserveOld). */
export const HELP = "help", CARVED = "carved", ALL_HELP = { ...ALL_ON, [HELP]: true };
/** "all", "all+help", or some of SETTINGS and help with commas between, as switches; an Error in plain words for anything else. */
export function settingsFrom(text) { if (text === null || text === undefined) return null; const l = text === "all" ? SETTINGS : text === "all+help" ? [...SETTINGS, HELP] : text === "all+carved" ? [...SETTINGS, CARVED] : String(text).split(","); for (const k of l) if (!SETTINGS.includes(k) && k !== HELP && k !== CARVED) throw new Error(`--settings takes all, all+help, or some of ${[...SETTINGS, HELP].join(", ")} with commas between.`); return Object.fromEntries(((l.includes(HELP) || l.includes(CARVED)) && !l.includes("exit") ? ["exit", ...l] : l).map(k => k === CARVED ? [HELP, CARVED] : [k, true])); }
const own = (seed, a, b) => new Dice(Math.imul(seed, a) ^ b);
/** Which end of the budget table a seed plays, or null: one in five Trivial, one in five Extreme, and the rest as without the switch, so each of the five budgets has about a fifth. */
export const endOf = seed => ["trivial", "extreme", null, null, null][own(seed, 0x4F1BBCDD, 0x2A5F1C93).int(5)];
/* most foes in one fight: a Trivial or Extreme budget would else buy up to twenty of the smallest, and the table has no room for them */
const MOST = 12;
/* Trivial and Extreme fights: foes from four levels under the party to four over. One three or four over need not stand alone, but what it leaves of the budget is spent too */
function ending(seed, cards, pool, threat, n, who, index, dice) {
  let left = budgetFor(n, threat), xp = 0, m = 0; const shape = dice.int(2) ? "one kind" : "mixed", price = k => XP[cards[k].level - pool.level], add = k => { left -= price(k); xp += price(k); m++; who.push(cards[k]); index.push(k); };
  const draw = () => { const can = pool.prices.filter(p => p <= left), some = can.filter(p => p * (MOST - m) >= left), from = some.length ? some : can.slice(0, 1), list = pool.by.get(from[dice.int(from.length)]); return list[dice.int(list.length)]; };   /* no price so low that the budget couldn't be spent on what is still allowed */
  if (shape === "one kind") { const k = draw(); while (price(k) <= left && m < MOST) add(k); } while (left >= pool.cheapest && m < MOST) add(draw());
  const map = makeMap(KINDS[dice.int(3)], dice, Math.max(...who.map(c => c.side))); return { seed, level: pool.level, map, cards: who, at: place(seed, who, index, map, dice), index, xp, shape, threat };
}
/** The band's leader as the module guesses it (docs/features/bands.md): of those who follow one (Loose, Trained, Drilled) and still count, the highest level, one with a language before one without; the first of equals. -1: none. counts(i): may it be this one? */
export function leaderOf(cards, counts = () => true) { let b = -1; const rank = c => 2 * c.level + (c.langs?.length ? 1 : 0); cards.forEach((c, i) => { if (!c.role && ["loose", "trained", "drilled"].includes(c.discipline) && counts(i) && (b < 0 || rank(c) > rank(cards[b]))) b = i; }); return b; }
/** What a creature is worth in a fight of this party level. */
export const xpOf = (c, level) => XP[c.level - level];
/* THE SETTING `help`: IS THERE ANYBODY TO FETCH, AND HOW NEAR? "Help needs to be near by and highly depending on the situation"; "that is the risk of letting them get away".
   WHOSE PLACE IT IS. Only creatures on ground of their own have others near by: the fight is in rooms, or they guard something, or they were at rest there when it began (asleep, or unaware with their weapons put away). A band met under way, and a creature alone, has nobody. And there must be a way out that isn't only behind the heroes: whoever was that way they have passed already, and no runner would get by them.
   HOW NEAR, by dice of its own, out of six such places (nearOf): the next room (they are there the round after the runner is out), a short way off (two rounds), or nobody. In rooms the next room is the likelier, in the open the short way off.
   WHO. More creatures of the kinds that are there, BEYOND the encounter's budget: `share` of its XP, at least one (so a pair of equals brings half). A fight in which nobody gets out is the encounter as designed; one in which they come is harder. They come by the monsters' own side.
   A creature knows its own place (packet.mjs: helpAt). The shares, `share` and the two distances are FIRST GUESSES. */
export const NEARBY = { share: 1 / 3, rounds: { "next room": 1, "a short way off": 2 }, rooms: ["next room", "next room", "a short way off", null, null, null], open: ["next room", "a short way off", "a short way off", null, null, null] };
const edgeOf = (exit, side) => exit.at.filter(q => side === "west" ? q % W === 0 : side === "east" ? q % W === W - 1 : side === "north" ? q < W : q >= CELLS - W);
/** Is this ground of the monsters' own? */
export const theirPlace = (map, guard, start) => map.kind === "rooms" || map.kind === "place" && map.scene === "home" || !!guard || start === "asleep" || start === "unaware";
/** { near, rounds, side, at: squares, who: creatures, xp: what they add to the encounter's, added: the cards themselves } or null: nobody. */
function others({ seed, cards, level, xp }, exit, guard, map, start) {
  const foes = cards.filter(c => !c.role), d = own(seed, 0x5F356495, 0x1B56C4E9), near = NEARBY[map.kind === "rooms" ? "rooms" : "open"][d.int(6)]; if (!near || !exit?.sides.includes("east") || foes.length < 2 || !theirPlace(map, guard, start)) return null;
  const side = "east", at = edgeOf(exit, side), kinds = [...new Set(foes)], price = c => xpOf(c, level), added = []; if (!at.length) return null; let left = NEARBY.share * xp;
  while (cards.length + added.length < MOST_ON) { const can = kinds.filter(c => price(c) <= left); if (!can.length) break; const c = can[d.int(can.length)]; added.push(c); left -= price(c); } if (!added.length) added.push(kinds.reduce((a, b) => price(b) < price(a) ? b : a));
  return { near, rounds: NEARBY.rounds[near], side, at, who: added.map((_, k) => cards.length + k), xp: added.reduce((v, c) => v + price(c), 0), added };
}
/* no more on one map, with everybody there */
const MOST_ON = 22;
/* THE FIRST BUILD (`carved`), for comparison only: SOME OF THE ENCOUNTER IS NOT THERE YET. In one fight in two of those that have a way out and two monsters or more (a FIRST GUESS), some of them wait off the map near one of the ways out (dice of its own choose which): taken in the order the dice give, until they are worth a third of the encounter's XP or more; never all, and never the leader who
   stands guard. Nobody is added: the budget, and so the danger level, is that of the whole encounter. They come only when one of their own gets off the map alive by that way out to fetch them (FETCH in brain.table.mjs says how much later), and else never. */
function reserveOld({ seed, cards, level, xp }, exit, guard) {
  const foes = cards.flatMap((c, i) => c.role ? [] : [i]), d = own(seed, 0x5F356495, 0x1B56C4E9), yes = !d.int(2); if (!yes || !exit || foes.length < 2) return null; const side = exit.sides[d.int(exit.sides.length)], at = edgeOf(exit, side), list = foes.filter(i => i !== guard?.leader), who = []; let v = 0;
  while (3 * v < xp && list.length && who.length < foes.length - 1) { const [i] = list.splice(d.int(list.length), 1); who.push(i); v += xpOf(cards[i], level); } return at.length && who.length ? { near: "carved out of the encounter", rounds: 3, side, at, who: who.sort((a, b) => a - b), xp: 0 } : null;
}
/** The same fight in its setting. set.setting: { exit: { sides, at: squares } or null, guard: { what: "den" | "hoard" | "doorway", at: square, leader: a creature or -1 } or null, gap: [x0, y0, x1, y1] or null, start: one of STARTS, and with `help` asked for: help: what `others` gives, or null }. Whoever is near by stands at the end of the cards, and starts off the map; index holds only those of the encounter. */
export function withSetting(set, on) {
  const { seed, cards } = set, most = Math.max(...cards.map(c => c.side)); let { map, at } = set, exit = null, guard = null, start = "alert"; map = { ...map, cells: map.cells.slice() };
  /* `boards` (a folder of real places, boards/): the fight happens in one of them, in one of its scenes, when nobody is wider than a square (a door is one square wide).
     Dice of its own, so the rest of the seed stays what it was. A real place takes no dice-made gap. */
  let placed = false; if (on.boards) { const d = own(seed, 0x7F4A7C15, 0x2B5C1D3F), list = boardsFrom(on.boards), b = list[d.int(list.length)], scene = b.scenes[d.int(b.scenes.length)]; if (most <= 1) { resize(b.w, b.h); map = boardMap(b, scene); at = place(seed, cards, set.index, map, d); placed = true; } }
  if (on.gap && !placed) { const d = own(seed, 0x1B873593, 0x6A09E667); if (!d.int(4) && most <= 2) { map = makeGap(GAPS[d.int(GAPS.length)], d, most); at = place(seed, cards, set.index, map, d); } }   /* one fight in four, but none with a creature that couldn't get through */
  /* three in four have a way out: behind the monsters, behind the heroes (so that the monsters are cut off from it), or on every side */
  if (on.exit) { const d = own(seed, 0x3C6EF35F, 0x5BE0CD19), k = d.int(4); if (k < 3) { const sides = placed ? ["west", "east", "north", "south"] /* a real place: any open edge of the board is a way off it */ : [["east"], ["west"], map.kind === "rooms" ? ["west", "east"] : ["west", "east", "north", "south"]][k]; exit = { sides, at: openEdge(map, sides, d, most) }; } }
  /* two in five have something to guard */
  if (on.guard) { const d = own(seed, 0x27220A95, 0x1F83D9AB); if (d.int(5) < 2) { const what = map.gap && d.int(2) ? "doorway" : ["den", "hoard"][d.int(2)], [x0, y0, x1, y1] = map.monsters; let q; if (what === "doorway") q = map.gap[1] * W + map.gap[2]; else do q = (y0 + d.int(y1 - y0 + 1)) * W + x0 + d.int(x1 - x0 + 1); while (map.cells[q] > HARD);
    guard = { what, at: q, leader: d.int(2) && cards.filter(c => !c.role).length > 1 ? leaderOf(cards) : -1 }; } }
  /* half alert, the rest shared by the other three */
  if (on.starts) { const d = own(seed, 0x165667B1, 0x3C6EF372); start = STARTS[Math.max(0, d.int(6) - 2)]; }
  const setting = { exit, guard, gap: map.gap ?? null, start }; if (!on.help) return { ...set, map, at, setting }; if (on.help === CARVED) return { ...set, map, at, setting: { ...setting, help: reserveOld(set, exit, guard) } };
  const near = others(set, exit, guard, map, start); if (!near) return { ...set, map, at, setting: { ...setting, help: null } }; const { added, ...help } = near, q = help.at[0], spot = c => [Math.min(q % W, W - c.side), Math.min(Math.floor(q / W), H - c.side)];
  return { ...set, cards: [...cards, ...added], map, at: [...at, ...added.map(spot)], setting: { ...setting, help } };
}
