/* The tests of what the tags add (layers.mjs) and of the owner's ruling on swarms (2026-12-30: a swarm of tiny things pours through a one-square passage).
   Run: node tools/sim/layers.test.mjs. It sets SIM_LAYERS itself, for the switch is read when the files load; so it is a run of its own and not part of test.mjs.
   Answers worked out by hand from the maps drawn below. NOT TESTED HERE: how a whole fight with wolves or rats plays (counted, not asserted: design, section 8), light, walls drawn as lines between squares. */
process.env.SIM_LAYERS = process.argv.includes("--off") ? "" : "1";
const on = !!process.env.SIM_LAYERS, engine = await import("./engine.mjs"), { cardOf } = await import("./cards.mjs"), { layersOf, pullOf } = await import("./layers.mjs"), { modulesOf } = await import("./modules.mjs"), { refereeState } = await import("./referee.mjs"), { CELLS, SOLID, W, H } = await import("./maps.mjs");
const { st, begin, flood, standable, stepCost, caught, dist } = engine;
let good = 0, bad = 0; const is = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) good++; else { bad++; console.log(`FAIL ${name}\n     got  ${a}\n     want ${b}`); } };
const bite = { type: "melee", name: "Bite", system: { bonus: { value: 5 }, damageRolls: { a: { damage: "1d6", damageType: "piercing" } }, traits: { value: [] }, attackEffects: { value: [] } } };
const card = (name, traits, o = {}) => ({ ...cardOf({ name, type: "npc", items: [bite], system: { details: { level: { value: 1 } }, abilities: { int: { mod: -4 }, str: { mod: 2 } }, attributes: { ac: { value: 15 }, hp: { max: 20 }, speed: { value: 25, otherSpeeds: [] }, immunities: [], weaknesses: [], resistances: [] },
  perception: { mod: 0 }, saves: { fortitude: { value: 5 }, reflex: { value: 5 }, will: { value: 5 } }, skills: { athletics: { base: 6 } }, traits: { size: { value: o.size ?? "med" }, value: traits } } }), ...o.more });
/* a passage one square wide along y = 5, open rooms at both ends (x < 3 and x > 8) */
const passage = () => { const c = new Uint8Array(CELLS); for (let y = 0; y < H; y++) for (let x = 3; x <= 8; x++) if (y !== 5) c[y * W + x] = SOLID; return c; };
/* two rooms that meet only corner to corner: x < 5, y < 5 and x > 4, y > 4 */
const corner = () => { const c = new Uint8Array(CELLS); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x < 5) !== (y < 5)) c[y * W + x] = SOLID; return c; };
const lay = (cards, at, cells) => begin({ seed: 1, cards, at, index: cards.map(() => -1), xp: 0, shape: "test", map: { kind: "test", cells, solid: true } });
const swarm = card("Rats", ["animal", "swarm"], { size: "lg", more: { slips: true } }), ox = card("Ox", ["animal"], { size: "lg" }), man = card("Man", ["human", "humanoid"], { more: { side: 1 } });
const far = (c, cells, x, y) => { lay([c], [[0, 5]], cells); flood(0, 0, 5, 0, 60); return Math.min(dist[(y * W + x) * 2], dist[(y * W + x) * 2 + 1]) < 32767; };
is("through a one-square passage: the swarm comes out, an ox as big doesn't", [far(swarm, passage(), 10, 5), far(ox, passage(), 10, 5)], [on, false]);
lay([swarm], [[0, 5]], passage()); is("it may stand in the passage", standable(0, 5, 5), on); is("not wholly in the wall", standable(0, 5, 8), false);
lay([swarm], [[0, 0]], corner()); { const c = []; for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (stepCost(0, 3, 3, x, y, 0) && x > 3 && y > 3) c.push([x, y]); is("where two rooms touch at a corner alone it doesn't get across: a block with two open squares corner to corner is no place", [c, standable(0, 4, 4)], [[], false]); }
if (on) {
  lay([swarm], [[5, 5]], passage()); is("the referee lets it stand there", refereeState(st, 0), null); lay([ox], [[5, 5]], passage()); is("and stops an ox", refereeState(st, 0), "a creature stands in something solid");
  is("animal, wolf, undead: which layers", [layersOf(card("A", ["animal"], { more: { mind: "animal" } })).length, layersOf(card("B", ["animal"], { more: { mind: "animal", pack: [1, 4] } })).length, layersOf(card("C", ["undead", "mindless"])).length], [1, 2, 2]);
  const ids = c => modulesOf(c).map(m => m.id).includes("round them first"); is("only a pack hunter goes round them first", [ids(card("W", ["animal"], { more: { mind: "animal", pack: [1, 4] } })), ids(card("R", ["animal"], { more: { mind: "animal" } })), ids(card("O", ["orc"], { more: { mind: "cunning", pack: [1, 4] } }))], [true, false, false]);
  const wolf = card("Wolf", ["animal"], { more: { mind: "animal", pack: [1, 4] } }), see = { apart: (i, j) => +(j === 1), onIt: () => 0, looks: () => 1, hard: () => 0, aim: () => -1, stung: () => -1 }; lay([wolf, man, man], [[0, 5], [1, 1], [2, 2]], new Uint8Array(CELLS)); is("and is drawn to the one who stands alone", pullOf(0, 1, see) > pullOf(0, 2, see), true);
}
console.log(`layers.test${on ? "" : " (layers off)"}: ${good} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
