/* The tests of a whole turn's worth (brains.mjs: turnWorth) with numbers worked out by hand, of Goblin Scuttle and Ferocity (engine.mjs), and of the softer mark (intent.mjs: SOFTEST). Run: node tools/sim/turns.test.mjs. A run of its own, for it sets SIM_LAYERS.
   NOT TESTED HERE: whether the numbers in TURN are good ones (they were chosen by counting fights: the design, section 8). */
process.env.SIM_LAYERS = "1";
const engine = await import("./engine.mjs"), { cardOf, heroCard } = await import("./cards.mjs"), { turnWorth, TURN } = await import("./brains.mjs"), { CELLS, W } = await import("./maps.mjs"), { playFight, begin, put, st, DO } = engine;
let good = 0, bad = 0; const is = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) good++; else { bad++; console.log(`FAIL ${name}\n     got  ${a}\n     want ${b}`); } }, near = (name, got, want) => is(name, Math.round(got * 100) / 100, want);
const item = (name, dmg) => ({ type: "melee", name, system: { bonus: { value: 9 }, damageRolls: { a: { damage: dmg, damageType: "slashing" } }, traits: { value: [] }, attackEffects: { value: [] } } }), power = name => ({ type: "action", name, system: { actionType: { value: "reaction" }, actions: { value: null }, traits: { value: [] }, description: { value: "x" } } });
const made = (name, traits, powers, hp = 20) => cardOf({ name, type: "npc", items: [item("Blade", "2d4+3"), ...powers.map(power)], system: { details: { level: { value: 1 } }, abilities: { int: { mod: 0 }, str: { mod: 3 } }, attributes: { ac: { value: 16 }, hp: { max: hp }, speed: { value: 25, otherSpeeds: [] }, immunities: [], weaknesses: [], resistances: [] }, perception: { mod: 5, senses: [] }, saves: { fortitude: { value: 6 }, reflex: { value: 6 }, will: { value: 4 } }, skills: {}, traits: { size: { value: "med" }, value: traits, rarity: "common" } } });
const hero = heroCard({ role: "front-liner", name: "A", level: 1, ac: 18, hp: 60, saves: { fortitude: 5, reflex: 5, will: 5 }, speed: 25, perception: 0, traits: [], sneak: null, strikes: [{ name: "Sword", bonus: 9, damage: "1d8+4", type: "slashing", traits: [] }] });
const set = (cards, at) => ({ seed: 1, cards, at, index: cards.map(() => -1), xp: 0, shape: "test", scenario: "test", map: { kind: "test", cells: new Uint8Array(CELLS), solid: true } });

/* A TURN'S WORTH. The blade does 2d4+3, 8 on average. `top`, one blow at an even chance: 4.
   The danger where it ends, one foe of level 1 beside it and no friend: that foe is taken to do 4 + 2 x 1 = 6 of its 20 HP, .3, times twice `top`: 2.4 at full weight; at 15 feet (within TURN.near) half: 1.2. */
const turn = (left, lay) => { begin(set([hero, made("Fighter", ["human"], [])], [[8, 8], [9, 8]])); st.walks = true; st.left = left; st.attacks = 0; st.pn = 0; st.pathN = 0; lay(); return turnWorth(1, 9, 8); };
const none = turn(1, () => {}), one = turn(1, () => put(DO.STRIKE, 0, 0));
near("nothing done with one action, a foe beside it: the idle action (one blow, 4) and the danger (2.4)", none, -6.4);
near("two actions idle cost one blow more", turn(2, () => {}) - none, -4);
near("a raised shield is worth 1.3 blows in place of the idle one", turn(1, () => put(DO.RAISE)) - none, 9.2);
near("Take Cover is worth .3 of a blow, in place of the idle one", turn(1, () => put(DO.COVER)) - none, 5.2);
near("a Step to ten feet off: no longer idle, and half the danger", turn(1, () => put(DO.STEP, 10, 8)) - none, 5.2);
is("a blow is worth more than any of these but the shield, and a second one less than the first", [one > turn(1, () => put(DO.STEP, 10, 8)), one > turn(1, () => put(DO.COVER)), turn(2, () => { put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); }) - one < one - none - 4], [true, true, true]);

/* GOBLIN SCUTTLE: a friend ends its move beside it, and it Steps, by its reaction, when that is better for it: at under half its HP away from the hero beside it; at full health there is nothing to gain; not without the power, nor for a friend who is no goblin */
const scut = (powers, traits, hp = 8) => { const l = []; playFight(set([hero, made("Goblin", ["goblin", "humanoid"], powers), made("Friend", traits, [])], [[8, 8], [9, 8], [11, 8]]), { rounds: 1, rec: null, faces: Array(200).fill(10), think: i => { st.walks = true; if (st.hp[1] > hp) st.hp[1] = hp; st.pn = 0; if (i !== 2 || l.length) return; st.pathN = 0; put(DO.STEP, 10, 8); st.ps[0] = 0; st.pl[0] = 2; st.path[st.pathN++] = 8 * W + 11; st.path[st.pathN++] = 8 * W + 10; l.push(1); } }); return [st.x[1], st.y[1]].join() !== "9,8"; };
is("a hurt one Steps off when a goblin stops beside it; a healthy one stays; not without the power; not for one who is no goblin", [scut(["Goblin Scuttle"], ["goblin"]), scut(["Goblin Scuttle"], ["goblin"], 20), scut([], ["goblin"]), scut(["Goblin Scuttle"], ["orc"])], [true, false, false, false]);

/* FEROCITY: brought to 0 it stays at 1 HP and is wounded 1 more, by its reaction; the next one in the same round fells it */
const fero = powers => { const l = []; playFight(set([hero, made("Orc", ["orc"], powers), made("Friend", ["orc"], [])], [[8, 8], [10, 8], [14, 8]]), { rounds: 1, rec: null, faces: Array(200).fill(10), think: () => { st.pn = 0; if (l.length) return; engine.hurt(1, 50, false, 0); l.push(st.hp[1], st.wounded[1], st.dead[1]); engine.hurt(1, 50, false, 0); l.push(st.dead[1]); } }); return l; };
is("with Ferocity it stands at 1 HP, wounded 1, and falls to the next blow; without it the first is enough", [fero(["Ferocity"]), fero([]).slice(2)], [[1, 1, 0, 1], [1, 1]]);
console.log(`turns.test: ${good} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
