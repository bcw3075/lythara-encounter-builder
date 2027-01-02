/* The tests of the powers read by their shape (shapes.mjs: several Strikes, a move with a Strike, two more AC, a Strike back; engine.mjs plays them). Run: node tools/sim/shapes.test.mjs. A run of its own, for it sets SIM_LAYERS.
   The powers here are made up, in the books' own way of saying things; the expected answers are worked out by hand from the words. */
process.env.SIM_LAYERS = "1";
const engine = await import("./engine.mjs"), { cardOf, heroCard } = await import("./cards.mjs"), { CELLS, W } = await import("./maps.mjs");
const { st, put, DO, playFight } = engine; let good = 0, bad = 0; const is = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) good++; else { bad++; console.log(`FAIL ${name}\n     got  ${a}\n     want ${b}`); } };
const arm = (name, bonus, damage, traits = []) => ({ type: "melee", name, system: { bonus: { value: bonus }, damageRolls: { a: { damage, damageType: "piercing" } }, traits: { value: traits }, attackEffects: { value: [] } } });
const power = (name, text, cost = 1) => ({ type: "action", name, system: { actionType: { value: cost ? "action" : "reaction" }, actions: { value: cost || null }, traits: { value: [] }, description: { value: text } } });
const make = (name, items) => cardOf({ name, type: "npc", items, system: { details: { level: { value: 1 } }, abilities: { int: { mod: 1 }, str: { mod: 1 } }, attributes: { ac: { value: 15 }, hp: { max: 40 }, speed: { value: 25, otherSpeeds: [] }, immunities: [], weaknesses: [], resistances: [] }, perception: { mod: 0 }, saves: { fortitude: { value: 5 }, reflex: { value: 5 }, will: { value: 5 } }, skills: { athletics: { base: 10 } }, traits: { size: { value: "med" }, value: ["humanoid"] } } });
const hero = heroCard({ role: "front-liner", name: "A", level: 1, ac: 18, hp: 60, saves: { fortitude: 5, reflex: 5, will: 5 }, speed: 25, perception: 0, traits: [], sneak: null, strikes: [{ name: "Sword", bonus: 6, damage: "5", type: "slashing", traits: [] }] });
const field = { kind: "test", cells: new Uint8Array(CELLS), solid: true }, claw = arm("Claw", 10, "4"), jaws = arm("Jaws", 10, "6");
/* every d20 shows `face`; a turn is laid by hand, once; what is left is every one's HP lost and the three counts */
const play = (cards, at, face, turns) => { const seen = cards.map(() => 0); playFight({ seed: 1, cards, at, index: cards.map(() => -1), xp: 0, shape: "test", scenario: "test", map: field }, { rounds: 1, rec: null, faces: Array(200).fill(face), think: i => { st.pn = 0; turns[i]?.(seen[i]++); } }); return { lost: cards.map((_, i) => st.mx[i] - st.hp[i]), combos: st.combos, backs: st.backs, ducks: st.ducks }; };
const once = f => n => { if (!n) f(); };

/* SEVERAL STRIKES. Face 9 and +10 is 19 against AC 18, a hit; at -5 it is 14, a miss */
const LATE = "The beast makes two claw Strikes. Its multiple attack penalty doesn't increase until after both attacks.", PLAIN = "The beast makes one jaws Strike and two claw Strikes in any order.", APART = "The beast makes two claw Strikes, each against a different creature.";
const late = make("Late", [claw, power("Twin Claws", LATE)]), plain = make("Plain", [claw, jaws, power("Frenzy", PLAIN, 2)]), apart = make("Apart", [claw, power("Sweep", APART)]);
is("two Strikes are read, with the late penalty", [late.combos[0].hits.length, late.combos[0].late, late.combos[0].cost], [2, true, 1]);
is("three Strikes of two kinds are read", [plain.combos[0].hits.map(h => h.only.map(k => plain.strikes[k].name).join()).sort(), plain.combos[0].late, plain.combos[0].cost], [["Claw", "Claw", "Jaws"], false, 2]);
is("`each against a different creature` is read", apart.combos[0].apart, true);
const use = (...on) => once(() => { put(DO.USE, 9, 0); for (const t of on) put(DO.STRIKE, 0, t); });
is("the penalty waits for both: two hits of 4", play([hero, late], [[5, 5], [6, 5]], 9, [null, use(0, 0)]).lost[0], 8);
is("without those words the second Strike is at -5 and misses", play([hero, make("Twice", [claw, power("Two Claws", "The beast makes two claw Strikes.")])], [[5, 5], [6, 5]], 9, [null, use(0, 0)]).lost[0], 4);
{ const r = play([hero, hero, apart], [[5, 5], [7, 5], [6, 5]], 19, [null, null, use(0, 0)]), q = play([hero, hero, apart], [[5, 5], [7, 5], [6, 5]], 19, [null, null, use(0, 1)]); is("the second claw never lands on the first one's foe", [r.lost[1], q.lost[0] > 0, q.lost[1] > 0, r.lost[0] < 2 * q.lost[0]], [0, true, true, true]); }
{ const wide = make("Wide", [arm("Pole", 10, "4", ["reach-10"]), power("Broad Sweep", "The beast makes two Strikes with its pole against two adjacent foes, both of whom are within its reach. The penalty doesn't increase until after both attacks.", 2)]), near = play([hero, hero, wide], [[5, 5], [5, 6], [6, 5]], 9, [null, null, use(0, 1)]), split = play([hero, hero, wide], [[5, 5], [8, 5], [6, 5]], 9, [null, null, use(0, 1)]); is("`two adjacent foes` stand beside each other", [near.lost[0], near.lost[1], split.lost[0], split.lost[1]], [4, 4, 4, 0]); }

/* A MOVE WITH A STRIKE: 35 feet away, two Strides and a blow for two actions; the gift is +2 to hit: face 7 is 17 without it, a miss, and 19 with it */
const RUN = "The beast Strides twice and then makes a claw Strike", runner = make("Runner", [claw, power("Headlong", RUN + ".", 2)]), keen = make("Keen", [claw, power("Headlong", RUN + " with a +2 circumstance bonus to its attack roll.", 2)]);
is("a charge of two Strides is read, and its gift", [runner.charges[0].moves, keen.charges[0].gift?.hit], [2, 2]);
const walk = (...way) => { const start = st.pathN; for (const [x, y] of way) st.path[st.pathN++] = y * W + x; put(DO.STRIDE, ...way.at(-1)); st.ps[st.pn - 1] = start; st.pl[st.pn - 1] = way.length; };
const run = once(() => { put(DO.CHARGE, 0); walk([11, 5], [10, 5], [9, 5], [8, 5], [7, 5], [6, 5]); put(DO.STRIKE, 0, 0); });
is("+2 to hit makes a hit of a miss", [runner, keen].map(c => play([hero, c], [[5, 5], [11, 5]], 7, [null, run]).lost[0]), [0, 4]);

/* TWO MORE AC: the sword's 9 + 6 is 15 against AC 15, a hit; with the reaction it is a miss, once a round */
const duck = make("Duck", [claw, power("Sidestep", "<strong>Trigger</strong> The beast is targeted with a melee attack. <strong>Effect</strong> The beast gains a +2 circumstance bonus to AC against the triggering attack.", 0)]), stab = m => once(() => put(DO.STRIKE, 0, m));
is("the dodge is read", [duck.dodge?.by, duck.dodge?.melee, duck.dodge?.ranged], [2, true, false]);
{ const a = play([hero, duck], [[5, 5], [6, 5]], 9, [stab(1)]), b = play([hero, hero, duck], [[5, 5], [6, 6], [6, 5]], 9, [stab(2), stab(2)]); is("it turns a hit aside, and only one a round", [a.lost[1], a.ducks, b.lost[2], b.ducks], [0, 1, 5, 1]); }

/* A STRIKE BACK: 12 + 6 hits AC 15; 12 + 10 hits AC 18 for 4 */
const sore = make("Sore", [claw, power("Lash Out", "<strong>Trigger</strong> An adjacent enemy damages the beast. <strong>Effect</strong> The beast makes a claw Strike against the triggering creature.", 0)]), pal = make("Pal", [claw, power("For a Friend", "<strong>Trigger</strong> A creature within reach attacks one of the beast's allies. <strong>Effect</strong> The beast makes a claw Strike against the triggering creature.", 0)]), dull = make("Dull", [claw]);
is("when it answers is read", [sore.strikesBack?.when, pal.strikesBack?.when], ["hurt", "friend"]);
{ const hit = play([hero, sore], [[5, 5], [6, 5]], 12, [stab(1)]), miss = play([hero, sore], [[5, 5], [6, 5]], 3, [stab(1)]); is("who hurts it is struck; a miss wakes nothing", [hit.lost[0], hit.backs, miss.backs], [4, 1, 0]); }
{ const friend = play([hero, dull, pal], [[5, 5], [6, 5], [5, 6]], 12, [stab(1)]), self = play([hero, dull, pal], [[5, 5], [6, 5], [5, 6]], 12, [stab(2)]), far = play([hero, dull, pal], [[5, 5], [6, 5], [12, 12]], 12, [stab(1)]); is("it answers for a friend, not for itself, and only within reach", [friend.backs, friend.lost[0], self.backs, far.backs], [1, 4, 0, 0]); }

/* HURTING WHOM IT HOLDS. Fortitude +5: a face of 5 is 10 against DC 20, a critical failure: 2 x 4 = 8; of 12 a failure: 4; the blood gives 5 back */
const biter = make("Biter", [claw, power("Crush", "<strong>Requirements</strong> The beast has a creature Grabbed or Restrained. <strong>Effect</strong> The beast squeezes the creature, dealing @Damage[4[bludgeoning]] damage with a @Check[fortitude|dc:20|basic] save.")]), leech = make("Leech", [claw, power("Drink Deep", "<strong>Requirements</strong> The beast has a creature Grabbed. <strong>Effect</strong> The beast drinks the grabbed creature's blood. The creature is Drained 1 and the beast regains @Damage[5[healing]]{5 HP}.")]);
is("what it does to whom it holds is read", [biter.preys?.[0].save, biter.preys?.[0].dc, leech.preys?.[0].drain, leech.preys?.[0].heal], ["fortitude", 20, 1, 5]);
const gripped = (c, face, held = true) => { let r = null; play([hero, c], [[5, 5], [6, 5]], face, [null, n => { if (n) { r ??= [60 - st.hp[0], st.mx[0], st.hp[1]]; return; } if (held) engine.grab(1, 0, 0, 1); st.hp[1] = 10; put(DO.USE, 10, 0); put(DO.STEP, 7, 5); }]); return r ?? [60 - st.hp[0], st.mx[0], st.hp[1]]; };
is("its damage goes by the save", [gripped(biter, 5)[0], gripped(biter, 12)[0]], [8, 4]);
is("blood: one level's worth of Hit Points gone, off the most too, and five back", gripped(leech, 12), [1, 59, 15]);
is("nobody held, nothing done", [gripped(biter, 5, false)[0], gripped(leech, 12, false)], [0, [0, 60, 10]]);

/* what isn't understood is left alone */
{ const odd = make("Odd", [claw, power("Puppetry", "The beast's puppet makes two claw Strikes.")]); is("a power of somebody else's isn't taken for its own", [odd.combos ?? null, odd.powers.find(p => p.name === "Puppetry").verdict], [null, "not"]); }
console.log(`shapes.test: ${good} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
