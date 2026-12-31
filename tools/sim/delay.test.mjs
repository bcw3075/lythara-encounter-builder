/* The tests of the pack's Delay (engine.mjs: bides). Run: node tools/sim/delay.test.mjs. A run of its own, for it sets SIM_LAYERS.
   Expected answers by hand from "Delay", Player Core 416: it comes back at the end of another creature's turn, and its place in the order stays there. Creatures: 0 and 1 heroes, 2 to 4 the pack.
   NOT TESTED HERE: whole fights (the design, section 8). */
process.env.SIM_LAYERS = "1";
const { st, begin, bides } = await import("./engine.mjs"), { cardOf, heroCard } = await import("./cards.mjs"), { CELLS } = await import("./maps.mjs");
let good = 0, bad = 0; const is = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) good++; else { bad++; console.log(`FAIL ${name}\n     got  ${a}\n     want ${b}`); } };
const hero = heroCard({ role: "front-liner", name: "A", level: 1, ac: 18, hp: 20, saves: { fortitude: 5, reflex: 5, will: 5 }, speed: 25, perception: 0, traits: [], sneak: null, strikes: [{ name: "Sword", bonus: 9, damage: "1d8+4", type: "slashing", traits: [] }] });
const beast = (more = {}) => Object.assign(cardOf({ name: "Hound", type: "npc", items: [{ type: "melee", name: "Jaws", system: { bonus: { value: 9 }, damageRolls: { a: { damage: "1d6+2", damageType: "piercing" } }, traits: { value: [] }, attackEffects: { value: [] } } }], system: { details: { level: { value: 1 }, languages: { value: [] } }, abilities: { int: { mod: -4 }, str: { mod: 2 } }, attributes: { ac: { value: 15 }, hp: { max: 24 }, speed: { value: 35 } }, traits: { value: ["animal"], size: { value: "med" } }, saves: { fortitude: { value: 5 }, reflex: { value: 5 }, will: { value: 5 } }, perception: { mod: 5 } } }), { mind: "animal", pack: { feet: 10 } }, more);
const AT = [[2, 5], [2, 7], [16, 5], [17, 6], [18, 7]];
const ask = (o = {}) => { const pack = [2, 3, 4].map(k => beast(o.card?.(k))); begin({ seed: 1, level: 1, cards: [hero, hero, ...pack], at: o.at ?? AT, index: [-1, -1, -1, -1, -1], xp: 0, shape: "test", scenario: o.board ? undefined : "test", map: { kind: "test", cells: new Uint8Array(CELLS), solid: false } }); (o.order ?? [2, 0, 3, 1, 4]).forEach((j, k) => { st.order[k] = j; }); st.cur = 0; o.set?.(); return [bides(2), [...st.order].slice(0, 5)]; };

is("the first of the pack waits for the last of it, and comes right after", ask(), [true, [0, 3, 1, 4, 2]]);
is("once a fight only", (() => { ask(); st.cur = 0; [2, 0, 3, 1, 4].forEach((j, k) => { st.order[k] = j; }); return bides(2); })(), false);
is("no hero between them: nothing to wait for", ask({ order: [2, 3, 4, 0, 1] })[0], false);
is("the last of the pack in the round: nobody left to wait for", ask({ order: [2, 0, 1, 3, 4], set: () => { st.hp[3] = st.hp[4] = 0; st.dead[3] = st.dead[4] = 1; } })[0], false);
is("a hero beside it, or beside one of the others: no waiting", [ask({ at: [[15, 5], ...AT.slice(1)] })[0], ask({ at: [[17, 8], ...AT.slice(1)] })[0]], [false, false]);
is("one of the pack is asleep: it waits for the one that is awake", ask({ set: () => { st.nap[4] = 1; } }), [true, [0, 3, 2, 1, 4]]);
is("no pack, a mind of its own, a Reactive Strike to lose, a plain board: never", [ask({ card: () => ({ pack: null }) })[0], ask({ card: () => ({ mind: "ordinary" }) })[0], ask({ card: () => ({ reactive: [0] }) })[0], ask({ board: 1 })[0]], [false, false, false, false]);
console.log(`delay.test: ${good} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
