/* The tests of three faults a second reader found (2026-12-30): an ooze's motion sense in the dark, Bandit's Ambush, and On the Hunt's naming of a prey. Run: node tools/sim/reader.test.mjs. A run of its own, for it sets SIM_LAYERS.
   Expected answers by hand from the creatures' own words: "precise" motion sense 60 feet and no vision; "When the bandit rolls initiative using Deception or Stealth, they can attempt to Demoralize one creature as a free action"; On the Hunt, one action, "designates one creature".
   NOT TESTED HERE: whole fights (the design, section 8). */
process.env.SIM_LAYERS = "1";
const { st, begin, seenFrom, springs } = await import("./engine.mjs"), { cardOf, heroCard } = await import("./cards.mjs"), { modulesOf } = await import("./modules.mjs"), { grant } = await import("./abilities.mjs"), { CELLS, drawMap, BOUND } = await import("./maps.mjs");
let good = 0, bad = 0; const is = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) good++; else { bad++; console.log(`FAIL ${name}\n     got  ${a}\n     want ${b}`); } };
const hero = heroCard({ role: "front-liner", name: "A", level: 1, ac: 18, hp: 20, saves: { fortitude: 5, reflex: 5, will: 5 }, speed: 25, perception: 0, traits: [], sneak: null, strikes: [{ name: "Sword", bonus: 9, damage: "1d8+4", type: "slashing", traits: [] }] });
const one = (more = {}, items = []) => Object.assign(cardOf({ name: "Tough", type: "npc", items: [{ type: "melee", name: "Club", system: { bonus: { value: 9 }, damageRolls: { a: { damage: "1d6+2", damageType: "bludgeoning" } }, traits: { value: [] }, attackEffects: { value: [] } } }, ...items], system: { details: { level: { value: 2 }, languages: { value: ["common"] } }, abilities: { int: { mod: 1 }, str: { mod: 2 } }, attributes: { ac: { value: 17 }, hp: { max: 30 }, speed: { value: 25 } }, traits: { value: ["human", "humanoid"], size: { value: "med" } }, saves: { fortitude: { value: 5 }, reflex: { value: 5 }, will: { value: 5 } }, perception: { mod: 5 }, skills: { intimidation: { base: 8 } } } }), more);
const says = (name, type, n, text) => ({ type: "action", name, system: { slug: null, actionType: { value: type }, actions: { value: n }, description: { value: text }, traits: { value: [] }, rules: [] } });
const lay = (c, at, dark) => { begin({ seed: 1, level: 1, cards: [hero, hero, c], at, index: [-1, -1, -1], xp: 0, shape: "test", scenario: "test", map: { kind: "test", cells: new Uint8Array(CELLS), solid: false } }); if (dark) st.lit = new Uint8Array(CELLS); [2, 0, 1].forEach((j, k) => { st.order[k] = j; }); st.cur = 0; };

const FAR = [[4, 5], [15, 5], [5, 5]];
lay(one({ senses: [{ type: "motion-sense", acuity: "precise", range: 60 }] }), FAR, true); is("dark, a precise motion sense: plain within its 60 feet, nothing beyond", [seenFrom(3, 5, 15, 5), seenFrom(2, 5, 15, 5)], [2, 0]);
lay(one({ senses: [{ type: "scent", acuity: "imprecise", range: 60 }] }), FAR, true); is("a nose is no pair of eyes", seenFrom(5, 5, 15, 5), 0);
lay(one({ senses: [{ type: "low-light-vision" }] }), FAR, true); is("low-light vision needs some light: beside him he is a shape, farther off nothing", [seenFrom(5, 5, 4, 5), seenFrom(5, 5, 15, 5)], [1, 0]);

const bandit = () => { const npc = { items: [] }, c = one({}, [says("Bandit's Ambush", "passive", null, "<p>When the bandit rolls initiative using Deception or Stealth, they can attempt to Demoralize one creature as a free action.</p>")]); grant(c, npc); return c; };
const shout = (hid, at = [[4, 5], [6, 5], [8, 5]]) => { lay(bandit(), at); st.hid[2] = hid; springs(2); return [st.demo[0 * 1 + 0], 0, 1].slice(1).map(t => st.demo.some((v, k) => v && Math.floor(k / (st.demo.length / st.dead.length)) === t)); };
is("a bandit who starts hidden shouts at one of them as the fight begins", shout(1).filter(Boolean).length, 1);
is("one who doesn't, or with nobody within 30 feet: not", [shout(0).some(Boolean), shout(1, [[4, 5], [5, 5], [20, 5]]).some(Boolean)], [false, false]);
const hunter = one({}, [says("On the Hunt", "action", 1, "<p>The poacher designates one creature they're observing or tracking as their prey. The first time the poacher hits the designated prey in a round, they deal an additional 1d4 precision damage. These effects last until the poacher uses On the Hunt again.</p>")]);
is("whoever has a prey to name has the habit; nobody else", [modulesOf(hunter).some(m => m.id === "names its prey"), modulesOf(one()).some(m => m.id === "names its prey")], [true, false]);
is("a gorge is drawn, so the row keeps its length", drawMap(new Uint8Array(CELLS).fill(BOUND)).split("\n")[0].includes("~~~"), true);
/* ONE MARK FOR THE GANG: "Combat Grab" and "Dread Striker" in one band. Two robbers near [6, 5] and [7, 5]; hero 0 at [4, 5], hero 1 where the test says */
const { oneMark, inGang, mobOf } = await import("./engine.mjs"), { C } = await import("./powers.mjs");
const gang = (heroes, wears, more = {}, grab = true) => { const g = one(), d = one(); if (grab) g.strikes.push({ ...g.strikes[0], act: "grab" }); d.offTo.push(C.FRIGHTENED); const h = wears.map(w => ({ ...hero, wears: w })); begin({ seed: 1, level: 1, cards: [...h, g, d], at: [...heroes, [6, 5], [7, 5]], index: [-1, -1, -1, -1], xp: 0, shape: "test", scenario: more.bare ? undefined : "test", map: { kind: "test", cells: new Uint8Array(CELLS), solid: false } }); if (more.lies) { st.hp[more.lies - 1] = 0; st.out[more.lies - 1] = 1; st.dying[more.lies - 1] = 1; } oneMark(); return [st.mob, mobOf(2), mobOf(3)]; };
is("robes before mail, and both of them the same one", [gang([[4, 5], [4, 7]], ["mail", "robes"]), gang([[4, 5], [4, 7]], ["robes", "mail"])], [[1, 1, 1], [0, 0, 0]]);
is("whom most can reach: not the robes a hundred feet off", gang([[4, 5], [28, 5]], ["mail", "robes"]), [0, 0, 0]);
is("never one who is down", gang([[4, 5], [4, 7]], ["robes", "mail"], { lies: 1 }), [1, 1, 1]);
is("no gang without somebody who grabs", [gang([[4, 5], [4, 7]], ["mail", "robes"], {}, false), inGang(3)], [[-1, -1, -1], false]);
console.log(`reader.test: ${good} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
