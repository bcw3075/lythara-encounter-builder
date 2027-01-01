/* The tests of older habits in a real place (`st.walks`): going to a noise (R3a, R3d), shooting after a walk (R3b), stopping short of a foe in sight (R3c), a scenario whose people can't walk out (R4c), stepping off rather than a hopeless last blow (R5b), and how hard a foe looks to hit, with the choice of whom to shoot (R5a, R5c, R6). Run: node tools/sim/habits.test.mjs. A run of its own.
   Each answer was worked out by hand from the habit's words in brains.mjs or packet.mjs. The habits of a place are also asked on a plain board.
   Also tested here are knowing one's own ground and its ways out (R4a, R4b) and when a remembered Reactive Strike is still to be feared. */
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const { scenariosFrom } = await import("./scenario.mjs"), engine = await import("./engine.mjs"), { cardOf, heroCard } = await import("./cards.mjs"), brains = await import("./brains.mjs"), { CELLS, W, SOLID, BOUND } = await import("./maps.mjs"), { st, begin, DO } = engine;
const item = (name, dmg, range) => ({ type: "melee", name, system: { bonus: { value: 9 }, damageRolls: { a: { damage: dmg, damageType: "slashing" } }, traits: { value: [] }, attackEffects: { value: [] }, ...(range ? { range: { increment: range } } : {}) } });
const made = (items, mind) => ({ ...cardOf({ name: "Raider", type: "npc", items, system: { details: { level: { value: 1 } }, abilities: { int: { mod: 0 }, str: { mod: 3 } }, attributes: { ac: { value: 16 }, hp: { max: 20 }, speed: { value: 25, otherSpeeds: [] }, immunities: [], weaknesses: [], resistances: [] }, perception: { mod: 5, senses: [] }, saves: { fortitude: { value: 6 }, reflex: { value: 6 }, will: { value: 4 } }, skills: {}, traits: { size: { value: "med" }, value: ["humanoid"], rarity: "common" } } }), mind });
const hero = (more = {}) => ({ ...heroCard({ role: "front-liner", name: "A", level: 1, ac: 18, hp: 60, saves: { fortitude: 5, reflex: 5, will: 5 }, speed: 25, perception: 0, traits: [], sneak: null, strikes: [{ name: "Sword", bonus: 9, damage: "1d8+4", type: "slashing", traits: [] }] }), ...more });
const blade = item("Blade", "1d8+3"), bow = item("Bow", "1d6", 60), name = k => Object.keys(DO).find(q => DO[q] === k);
const lay = (heroes, me, card, { walks = true, left = 3, cells = [], seek = [], before = () => {}, thirds = false, blind = false } = {}) => { const map = new Uint8Array(CELLS); for (const q of cells) map[q] = SOLID; begin({ seed: 1, cards: [...heroes.map(h => h[1]), card], at: [...heroes.map(h => h[0]), me], index: [...heroes, 0].map(() => -1), xp: 0, shape: "test", scenario: "test", map: { kind: "test", cells: map, solid: true } }, { thirds }); if (blind) { st.away[0] = 1; st.out[0] = 1; } const i = heroes.length; st.walks = walks; st.left = st.budget = left; st.attacks = 0; st.order[0] = i; st.cur = 0; st.met?.fill?.(1); st.seek = seek; st.pn = 0; before(i); return i; };
const plan = (i) => { brains.think(i); const l = []; for (let k = 0; k < st.pn; k++) { const d = st.pk[k]; l.push(d === DO.STRIKE ? `${st.card[i].strikes[st.pa[k]].name} ${st.pb[k]}` : d === DO.STEP || d === DO.STRIDE ? `${name(d)} ${st.path[st.ps[k] + st.pl[k] - 1] % W},${Math.floor(st.path[st.ps[k] + st.pl[k] - 1] / W)}` : name(d)); } return l; };
let good = 0, bad = 0; const is = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) good++; else { bad++; console.log(`FAIL ${name}\n     got  ${a}\n     want ${b}`); } };
const MINDS = ["simple", "cunning", "animal", "mindless"];

/* R5a and R6, how much harder than usual he looks to hit: a raised shield 2 for whoever has a mind; mail 2 more and robes 2 less for one who reads its foes (cunning); nothing for a beast or the mindless, nor on a plain board. In order: mail, robes, neither; each with the shield down and up */
const looks = (mind, walks = true) => [{ wears: "mail" }, { wears: "robes" }, {}].flatMap(h => [0, 1].map(up => { const i = lay([[[8, 8], hero(h)]], [9, 8], made([blade], mind), { walks, before: () => { st.raised[0] = up; } }); return brains.hard(i, 0); }));
is("how hard a foe looks to hit, by mind", MINDS.map(m => looks(m)), [[0, 2, 0, 2, 0, 2], [2, 4, -2, 0, 0, 2], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]]);
is("on a plain board nobody looks harder than usual", looks("cunning", false), [0, 0, 0, 0, 0, 0]);

/* R5c: two heroes alike, one 20 feet off and one 25, both inside the bow's first 60 feet. The nearer one; with his shield up the other, for that is the better shot. A beast takes the nearer one all the same */
const shot = (mind, up, walks = true) => { const i = lay([[[8, 8], hero()], [[7, 11], hero()]], [12, 8], made([bow], mind), { walks, before: () => { st.raised[0] = up; } }); return brains.nearestHit(i, 12, 8, 2); };
is("the nearer one, until he lifts his shield", ["simple", "cunning"].map(m => [shot(m, 0), shot(m, 1)]), [[0, 1], [0, 1]]);
is("a beast, and anyone on a plain board, shoots the nearer one, shield or not", [shot("animal", 1), shot("cunning", 1, false)], [0, 0]);

/* Two foes in line. The far one is just at the bow's first increment. A sidestep
   can clear the nearer one, but going too far sideways would cost more than it buys. */
{
  const old = process.env.SIM_NO_WRIGGLE;
  const shootPast = (flag, { kind = "goblin", raised = false, walks = true, edge = false } = {}) => {
    if (flag === "1") delete process.env.SIM_NO_WRIGGLE; else process.env.SIM_NO_WRIGGLE = "1";
    const i = lay([[[1, 8], hero()], [[5, 8], hero()]], [13, 8],
      { ...made([bow], "cunning"), traits: [kind] }, { walks, thirds: true });
    st.squares = true; st.raised[0] = +raised;
    if (edge) for (let y = 0; y < CELLS / W; y++) st.cells[y * W + 12] = BOUND;
    brains.shoot(i, 0, 13, 8, 3);
    const moved = st.pk[0] === DO.STEP || st.pk[0] === DO.STRIDE;
    const x = moved ? st.pa[0] : 13, y = moved ? st.pb[0] : 8;
    const first = moved ? 1 : 0;
    return [moved, engine.coverOf(i, x, y, 0), engine.gapTo(i, x, y, 0) <= 60,
      [0, 1].every(j => st.pk[j + first] === DO.STRIKE && st.pb[j + first] === 0)];
  };
  const stays = [false, 1, true, true];
  is("the goblin gets a clear line for both shots without losing range", shootPast("1"), [true, 0, true, true]);
  is("a shield already up makes the sidestep pointless", shootPast("1", { raised: true }), stays);
  is("at the edge of its post the only clear shots are too far", shootPast("1", { edge: true }), stays);
  is("off, other folk and plain ground keep their shots", [shootPast("0"), shootPast("1", { kind: "orc" }), shootPast("1", { walks: false })], [stays, stays, stays]);
  if (old === undefined) delete process.env.SIM_NO_WRIGGLE; else process.env.SIM_NO_WRIGGLE = old;
}

/* Two shots at a foe 40 feet away. With open ground behind, a free goblin
   can make it 60, but going the full 25 would leave a long shot next turn. */
{
  const old = process.env.SIM_NO_HARE;
  const last = (flag, kind = "goblin", post = false) => {
    if (flag === "1") delete process.env.SIM_NO_HARE; else process.env.SIM_NO_HARE = "1";
    const i = lay([[[3, 8], hero()]], [11, 8],
      { ...made([bow], "cunning"), name: post ? "Goblin Warrior" : "Raider", traits: [kind] }, { thirds: true });
    if (post) st.will = { post: {}, only: null };
    try { brains.shoot(i, 0, 11, 8, 3); } finally { st.will = null; }
    const moved = st.pn === 3 && st.pk[2] === DO.STRIDE;
    return [name(st.pk[0]), name(st.pk[1]), moved ? engine.gapTo(i, st.pa[2], st.pb[2], 0) : 0];
  };
  const stays = ["STRIKE", "STRIKE", 0];
  is("fires twice then runs to the edge of bow range", last("1"), ["STRIKE", "STRIKE", 60]);
  is("off, an orc or a lookout at its post stays put", [last("0"), last("1", "orc"), last("1", "goblin", true)], [stays, stays, stays]);
  if (old === undefined) delete process.env.SIM_NO_HARE; else process.env.SIM_NO_HARE = old;
}

/* The sword at (8, 8) reaches (9, 8). It has struck at a passing foe before and has its reaction back. A grab leaves it free to strike, a restraint does not. */
{
  const { C, MAX } = engine, old = process.env.SIM_NO_LIMP;
  const risk = ({ condition, held = 0, second = false, wall = false } = {}) => {
    const sword = () => hero({ reactive: [0] });
    const i = lay([[[8, 8], sword()], [[9, 7], sword()]], wall ? [11, 8] : [9, 8], made([blade], "tactician"), { cells: wall ? [8 * W + 10] : [] });
    st.seen[0] = st.react[0] = 1;
    if (second) st.seen[1] = st.react[1] = 1;
    if (condition !== undefined) st.cv[condition * MAX] = 1;
    st.held[0] = held;
    return brains.watched(i, 9, 8);
  };
  const unable = () => [risk({ condition: C.PARALYZED }), risk({ held: 2 }), risk({ condition: C.FLEEING })];
  try {
    delete process.env.SIM_NO_LIMP;
    is("a remembered sword, free or grabbed, still threatens", [risk(), risk({ held: 1 })], [true, true]);
    is("paralyzed, restrained or fleeing, it cannot strike", unable(), [false, false, false]);
    is("another sword still reaches the square", risk({ held: 2, second: true }), true);
    is("behind the rock it cannot see the swordsman is paralyzed", risk({ condition: C.PARALYZED, wall: true }), true);
    process.env.SIM_NO_LIMP = "1";
    is("the old way fears all three", unable(), [true, true, true]);
  } finally { if (old === undefined) delete process.env.SIM_NO_LIMP; else process.env.SIM_NO_LIMP = old; }
}

/* R5b: +9 against AC 18, the third blow at -10: only a 19 or 20 hits. One action left after two blows: with a mind it Steps out of his reach (the hero stands at (8, 8), so to column 10); a beast and the mindless swing on */
const last = (mind, walks = true) => plan(lay([[[8, 8], hero()]], [9, 8], made([blade], mind), { walks, thirds: true, left: 1, before: () => { st.attacks = 2; } }))[0];
is("a hopeless third blow: who has a mind Steps off, the others swing", MINDS.map(m => last(m).replace(/^(STEP 10),\d+$/, "$1")), ["STEP 10", "STEP 10", "Blade 0", "Blade 0"]);
is("on a plain board it swings", last("cunning", false), "Blade 0");

/* R3d: it sees nobody and hears a fight in the open, 45 feet off (row 8, column 12, from column 3). Speed 25. With a mind it stops 30 feet short, in column 6, and looks; a beast runs its whole Stride, to column 8. From 90 feet off both run the Stride out. On a plain board nobody stops to look */
const noise = (mind, at, walks = true) => plan(lay([[[22, 1], hero()]], [3, 8], made([blade], mind), { walks, blind: true, seek: [8 * W + at] }));
is("toward a noise 45 feet off: 30 feet short with a mind, the whole way without", MINDS.map(m => noise(m, 12)), [["STRIDE 6,8"], ["STRIDE 6,8"], ["STRIDE 8,8"], ["STRIDE 8,8"]]);
is("toward one 90 feet off: a whole Stride, then it looks again", MINDS.map(m => noise(m, 21)), MINDS.map(() => ["STRIDE 8,8"]));
is("on a plain board it runs on without looking", noise("cunning", 12, false).length, 2);

/* R3a: the noise is at (8, 8), behind a wall of rock in column 7 that is open only at the top (rows 0 and 1), in a nook filled by two of its own, so that nobody gets nearer than two squares on either side. As the crow flies column 6 is as near as column 10, and it is the shorter walk; on foot it is the far side that is near. From (4, 8) it must go up toward the gap, not across to the rock */
const rock = [[8, 7], [9, 7], [8, 9], [9, 9]].map(([x, y]) => y * W + x); for (let y = 2; y < 16; y++) rock.push(y * W + 7);
const friend = made([blade], "cunning"), round = walks => plan(lay([[[22, 1], hero()], [[8, 8], friend], [[9, 8], friend]], [4, 8], made([blade], "cunning"), { walks, blind: true, cells: rock, seek: [8 * W + 8] }))[0].split(",").map(s => +s.replace(/\D/g, ""));
is("round the rock to a noise behind it", round(true)[1] <= 4, true); is("as the crow flies it goes and stands at the rock", round(false)[0], 6);

/* R3b: a foe 45 feet off, a friend still coming and two actions left. It waits for its friend 30 feet short, in column 6, on either board. Its shards reach just that far, so only after the walk can it shoot. Otherwise the action goes to its shield */
const afterWalk = (walks, max = 30) => {
  const shards = item("Shards", "1d6"); shards.system.range = { max };
  const raider = { ...made([blade, shards], "simple"), discipline: "loose", shield: { ac: 2, hardness: 5, hp: 20, bt: 10 } };
  return plan(lay([[[12, 8], hero()], [[2, 8], friend]], [3, 8], raider, { walks, left: 2 }));
};
is("a shot with the action the walk left over", afterWalk(true), ["STRIDE 6,8", "Shards 0"]);
is("five feet out of range it raises its shield", afterWalk(true, 25), ["STRIDE 6,8", "RAISE"]);
is("on a plain board it raises its shield though the shot is open", afterWalk(false), ["STRIDE 6,8", "RAISE"]);

/* R3c: a foe in sight 45 feet off, Speed 25, reach 5. Two Strides to reach him and no blow left. Discipline none so the older rule of waiting for company or for a fresh turn has no say. With a mind it stops 30 feet short, in column 6; a beast and the mindless go right up to him */
const close = (mind, walks = true, left = 2) => plan(lay([[[12, 8], hero()]], [3, 8], { ...made([blade], mind), discipline: "none" }, { walks, left }));
is("no blow left on arrival: who has a mind stops short", MINDS.map(m => close(m)), [["STRIDE 6,8"], ["STRIDE 6,8"], ["STRIDE 8,8", "STRIDE 11,8"], ["STRIDE 8,8", "STRIDE 11,8"]]);
is("on a plain board it goes right up to him", close("cunning", false), ["STRIDE 8,8", "STRIDE 11,8"]);
is("with a blow left on arrival it goes in and strikes", close("cunning", true, 3), ["STRIDE 8,8", "STRIDE 11,8", "Blade 0"]);

/* R4a and R4b. From (3, 8) its ten squares of ground end at column 13. The west exit is in them, the east exit is not. Rough ground in columns 13 and 14, the only rock in column 15. */
const { knowing } = await import("./packet.mjs"), { HARD, OPEN } = await import("./maps.mjs");
const homeGround = home => {
  const row = 8 * W, west = row, east = row + W - 1, cells = new Uint8Array(CELLS);
  cells[row + 13] = cells[row + 14] = HARD; cells[row + 15] = SOLID;
  const set = { seed: 1, cards: [hero(), made([blade], "cunning")], at: [[4, 8], [3, 8]], index: [-1, -1], xp: 0, shape: "test",
    ...(home ? { scenario: "test" } : {}), map: { kind: "test", cells, solid: true }, setting: { exit: { at: [west, east] } } };
  let ground;
  const k = knowing(() => { ground = [st.cells[row + 13], st.cells[row + 14], st.cells[row + 15], st.solid]; }, { guard: true, natures: true });
  begin(set); k.memory.begin(set); st.round = 1; st.order[0] = 1; st.cur = 0; st.left = st.budget = 3;
  k.memory.turn(1); k.think(1);
  const exits = k.will(1).exits;
  return { exits: [exits.has(west), exits.has(east)], ground };
};
const home = homeGround(true), away = homeGround(false);
is("R4a: at home it knows both ways out", home.exits, [true, true]);
is("R4a: on a plain board it knows only the way out on its ground", away.exits, [true, false]);
is("R4b: at home it knows both rough squares and the rock", home.ground, [HARD, HARD, SOLID, true]);
is("R4b: on a plain board it takes everything past column 13 for open", away.ground, [HARD, OPEN, OPEN, false]);

/* R4c: a board of 12 by 6, a wall across it in column 6. With a gap in the wall the party can walk to the goblin and to the way out; without one the scenario is refused, and with the goblin on the party's side the way out is what is missing. A gap that is only a diagonal past two corners of rock is no gap */
const loads = (gap, at = [9, 2, 2, 2]) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), "habits-")), rows = Array.from({ length: 6 }, (_, y) => Array.from({ length: 12 }, (_, x) => gap(x, y) ? 0 : 3)); fs.writeFileSync(path.join(dir, "a.scenario.json"), JSON.stringify({ id: "a", shows: "x", good: ["x"], level: 1, party: { size: 1, at: [0, 0, 2, 2] }, board: "b", groups: [{ id: "g", at, cast: [["Goblin Warrior", 1, 1]] }], exit: [11, 5, 1, 1] })); fs.writeFileSync(path.join(dir, "boards.json"), JSON.stringify([{ name: "b", kind: "test", w: 12, h: 6, dark: false, cells: rows.map(r => r.join("")), segs: [], covers: [], rooms: [], lights: [], doors: [], daylight: [], cut: null, pieces: [], scenes: [{ id: "x", reason: "x", heroes: [0, 0, 2, 2], monsters: [9, 2, 2, 2] }] }])); try { scenariosFrom(dir); return "loads"; } catch (e) { return e.message.replace("scenario a: ", ""); } finally { fs.rmSync(dir, { recursive: true }); } };
is("a gap to walk through, and none", [loads((x, y) => x !== 6 || y === 2), loads(x => x !== 6), loads(x => x !== 6, [3, 2, 2, 2])], ["loads", "nobody can walk from the party to g.", "nobody can walk to the way out."]);
is("a diagonal past two corners of rock is no gap", loads((x, y) => x !== 6 && x !== 7 || x === 6 && y === 2 || x === 7 && y === 3), "nobody can walk from the party to g.");
console.log(`habits.test: ${good} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
