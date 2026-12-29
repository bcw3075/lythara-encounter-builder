/* The tests of step N8h, seen failing before the code was there: a leader whose own way is to charge and an order to hold a place; a charge that ends in a bite and the Grab that follows it; how long a kind stands whose nature is silent on giving up; the shout of one whose own power is its shout; and shots that do next to nothing.
   Each expected answer was read out of the owner's sentences first: "each monster behaves as that monster should as realistically as possible. solo and in a group"; "There is no simple, always do this or always do that"; "Goblins are probably more inclined to run, orcs might not be."; plain flight is fine at 15% or less, above 30% it is too early.
   The natures are made up for the tests, on real stat blocks (`made` in played.test.mjs, `stage` in intent.test.mjs, `field` in bands.test.mjs). */
import * as engine from "./engine.mjs";
import * as T from "./brain.table.mjs";
import * as V from "./events.mjs";
import * as P from "./packet.mjs";
import { think } from "./brains.mjs";
import { W } from "./maps.mjs";
import { field } from "./bands.test.mjs";
import { stage } from "./intent.test.mjs";
import { made } from "./played.test.mjs";
const { DO, MAX, st } = engine, EAST = { exit: { sides: ["east"], at: Array.from({ length: 16 }, (_, y) => y * W + 23) } };

export function wayTests(t, cards) {
  const { is, group, hero } = t, A = o => hero("A", "front-liner", o), any = (s, re) => s.steps.some(x => re.test(x)), VET = "Orc Veteran";

  /* 1 WHO SAYS "HOLD HERE". A guarded square, nobody near it yet, a leader and two of its own */
  const guard = { guard: { what: "hoard", at: 5 * W + 18, leader: -1 } }, says = (more, heroes = [[A(), 3, 5], [A(), 3, 9]]) => { const c = { ...made(cards, VET, more), name: "A chief", level: 5 }, f = field(t, cards, heroes, [[c, 17, 5], [VET, 17, 7], [VET, 17, 3]], { setting: guard }); return f.turn(0).order?.at ? "hold" : "go"; };
  const rusher = { ways: ["charges in"], shoots: "only when it can reach nobody", wants: "sport", temper: "wild" };
  group("a leader's order to hold, by its own way", () => {
    is("one with no such leaning holds the place", says({}), "hold");
    is("one that charges in, for sport, its blood up: it doesn't make its band wait", says(rusher), "go");
    is("the same way of fighting, but it is there to keep the place: it holds", says({ ...rusher, wants: "its place kept", temper: "steady", post: "the whole place" }), "hold");
    is("it charges, but it is a cool head, and many more stand against it: it holds", says({ ways: ["charges in"], shoots: "only when it can reach nobody", temper: "steady" }, [3, 5, 7, 9, 11].map(y => [A(), 3, y])), "hold"); });

  /* 2 "Grab: after a hit with the Strike it is listed with, its next action": also when the Strike came at the end of a charge */
  group("a charge that ends in a bite: then the Grab", () => { const run = (change, more = {}) => { const s = stage(t, [made(cards, "Ogre Glutton", { about: ["seize"], ways: ["opens with a grab"], held: "holds on", ...more }), ...cards], "A creature", { heroes: [A({ hp: 60 })], at: [[10, 5], [8, 5]] }); s.turn(); const k = s.c.strikes.findIndex(x => x.grab); return s.again(() => { st.left = 3; st.attacks = 1; st.lastDo = DO.STRIKE; st.lastStrike = k; st.lastTarget = 0; st.lastHit = true; change?.(k); }, 2).steps[0]; };
    is("the bite hit: it takes hold", run(), "GRAB"); is("it missed: it bites", /^Jaws/.test(run(() => { st.lastHit = false; })), true);
    is("it holds that one already: it bites", /^Jaws/.test(run(k => { st.hold[0 * MAX + 1] = 1; st.holdLeft[0 * MAX + 1] = 2; st.held[0] = 1; st.holds[1] = 1; st.holdBy[0 * MAX + 1] = k; })), true); });

  /* 3 A NATURE SILENT ON GIVING UP goes by its kind. "Goblins are probably more inclined to run, orcs might not be" */
  group("silent on giving up: how long its kind stands", () => { const leaves = (name, part, o = {}) => { const s = stage(t, [made(cards, name, { givesUp: "entry silent", mind: "cunning", discipline: "loose", temper: "steady" }, { hp: 40 }), ...cards], "A creature", { heroes: Array.from({ length: o.foes ?? 3 }, () => A({ hp: 40 })), at: [...[[17, 5], [17, 6], [17, 4], [16, 5]].slice(0, o.foes ?? 3), [18, 5]], friends: Array(o.mates ?? 1).fill("Zombie Shambler"), beside: [[19, 6], [19, 4]].slice(0, o.mates ?? 1), setting: EAST }); s.turn(); return ["flee", "yield"].includes(s.turn(() => { o.before?.(s); s.hurt(40 - Math.round(40 * part), 0); }).intent); };
    is("at 13%, a friend still up, three against them: the goblin goes, the orc and the hobgoblin stay", ["Goblin Warrior", VET, "Hobgoblin Soldier"].map(n => leaves(n, .13)), [true, false, false]);
    is("no always: alone at the end of its strength, its friend down, four against it, the orc goes too", leaves(VET, .05, { foes: 4, before: s => s.gone(s.i + 1) }), true);
    is("nobody over 30%", ["Goblin Warrior", VET].map(n => leaves(n, .5)), [false, false]); });

  /* 4 A SHOUT IS WHAT IT HAS: one whose power frightens uses that when it is afraid, not the common Demoralize */
  group("afraid, and its own power is its shout", () => { const run = change => { const s = stage(t, [made(cards, "Boggard Swampseer", { temper: "proud", givesUp: "when half its side is gone", ownSide: "doesn't care", ways: [{ is: "uses a power", with: "Terrifying Croak", on: "not frightened" }] }, { hp: 60 }), ...cards], "A creature", { heroes: [A({ hp: 40 }), A({ hp: 40 }), A({ hp: 40 })], at: [[8, 5], [8, 7], [8, 3], [5, 5]], friends: Array(3).fill("Zombie Shambler"), beside: [[4, 5], [5, 6], [5, 4]] }); s.turn(() => { change?.(s); }); const cut = j => { s.k.memory.hurt(j, 0, st.hp[j], null); st.hp[j] = 0; s.gone(j); }, x = s.turn(() => { cut(s.i + 1); cut(s.i + 2); s.hurt(20, 0); }); return [V.FEAR_WORDS[s.k.will(s.i).fear.act], x.steps[0]]; }, ready = s => { st.areaAt[s.i * engine.AREAS + s.c.areas.findIndex(a => a.name === "Terrifying Croak")] = 0; };
    is("it croaks", run(ready), ["shouts to keep them off", "Terrifying Croak"]);
    is("they have heard it already, and are proof against it: the common way", (() => { const r = run(s => { for (let j = 0; j < 3; j++) engine.give(j, engine.C.FRIGHTENED, 1, { src: s.i }); }); return r[1] !== "Terrifying Croak"; })(), true); });

  /* 5 A SHOT THAT DOES NEXT TO NOTHING doesn't keep it from whom it could reach: "until a foe is beside it" is said of one whose shots are worth it */
  group("shots that do next to nothing", () => { const run = (dart, x, about = "bring down", riders = null) => { const c = made(cards, "Lizardfolk Defender", { about: [about], shoots: "until a foe is beside it" }); c.strikes = c.strikes.map(s => s.ranged ? { ...s, avg: dart, ...(riders ? { riders } : {}) } : s); return stage(t, [c, ...cards], "A creature", { heroes: [A()], at: [[x, 5], [4, 5]] }).turn(); }, melee = s => any(s, /Flail|Jaws|Tail/), ill = cards.find(c => c.name === "Lizardfolk Scout").strikes.find(s => s.ranged).riders;
    is("a real throw: it throws, in both ways of fighting", ["bring down", "shoot or cast"].map(a => melee(run(6.5, 8, a))), [false, false]);
    is("one point of damage and a foe it can get at: it goes in", ["bring down", "shoot or cast"].map(a => melee(run(1, 8, a))), [true, true]);
    is("nobody it can get at: better than nothing", any(run(1, 20), /Javelin/), true);
    is("one point, and a poison on it: that is worth the shot", [!!ill, melee(run(1, 8, "shoot or cast", ill))], [true, false]); });

  /* STEP N8i. 6 AFRAID, IT ANSWERS AS ITS KIND AND ITS WEAPONS HAVE IT. "There is no simple, always do this or always do that": a timid one with a real bow backs off and shoots; one that charges, or whose only shot is a weapon it throws, doesn't fight that way. Two or three friends cut down, a hard blow on itself, the nearest foe 15 feet off */
  const BOW = "Goblin Warrior", RUSH = { ways: ["charges in"], shoots: "only when it can reach nobody", temper: "wild", givesUp: "when badly hurt and most of its side is gone", mind: "simple", discipline: "loose" }, SHY = { shoots: "until a foe is beside it", temper: "timid", givesUp: "when badly hurt and most of its side is gone", mind: "simple", discipline: "loose" };
  const cut = (s, j) => { s.k.memory.hurt(j, 0, st.hp[j], null); st.hp[j] = 0; s.gone(j); }, word = s => { const f = s.k.will(s.i).fear; return f.act >= 0 && f.at === st.turns ? V.FEAR_WORDS[f.act] : "fights on"; };
  const scare = (name, nature, { blow = 14, falls = 3, card = {}, at = [[8, 5], [8, 7], [8, 3], [4, 5]] } = {}) => { const s = stage(t, [made(cards, name, nature, { hp: 40, ...card }), ...cards], "A creature", { heroes: [A({ hp: 60 }), A({ hp: 60 }), A({ hp: 60 })], at, friends: Array(3).fill("Zombie Shambler"), beside: [[3, 5], [4, 6], [4, 4]] }); s.turn(() => { st.left = 0; }); const x = s.turn(() => { s.to(s.i, 4, 5); for (let k = 1; k <= falls; k++) cut(s, s.i + k); s.hurt(blow, 0); }); return { ...x, did: word(s), sum: s.k.will(s.i).fear.sum, s }; };
  const thrown = x => x.steps.some(q => /Javelin|Spear|Club|Dagger/.test(q) && !/Knuckle/.test(q)), goes = x => { const m = x.steps.map(q => /^to (\d+),/.exec(q)).filter(Boolean).at(-1); return m ? Math.sign(Number(m[1]) - 4) : 0; };
  group("afraid: what suits it", () => {
    const orc = scare("Orc Scrapper", RUSH, { falls: 2, blow: 16 }), shy = scare(BOW, SHY), kin = scare("Orc Scrapper", { ...SHY, shoots: "whenever that hurts more" });
    is("each of them has had a fright", [orc, shy, kin].map(x => x.sum >= T.FEAR.least), [true, true, true]);
    is("the one that charges goes at them all the harder, and throws nothing", [orc.did, goes(orc), thrown(orc)], ["fights on the harder", 1, false]);
    is("the timid one with a bow backs off or hangs back, and shoots", [["backs away", "hangs back"].includes(shy.did), any(shy, /Shortbow/)], [true, true]);
    is("as timid, but all it has is something to throw: it gives ground and doesn't stop to throw", [kin.did, goes(kin), thrown(kin)], ["backs away", -1, false]);
    is("no always: nearly dead, the one that charges gives way too", scare("Orc Scrapper", RUSH, { blow: 37 }).did === "fights on the harder", false);
    is("fight or flight (N9e): one in so many of the badly frightened loses its head and charges, bow in hand or not; the others do as before", (() => { const was = T.ANSWERS.mad.one; try { T.ANSWERS.mad.one = 1; const mad = scare(BOW, SHY); T.ANSWERS.mad.one = 1e9; const sane = scare(BOW, SHY); return [mad.did, goes(mad), any(mad, /Shortbow/), mad.s.k.will(mad.s.i).fear.mad, ["backs away", "hangs back"].includes(sane.did), sane.s.k.will(sane.s.i).fear.mad]; } finally { T.ANSWERS.mad.one = was; } })(), ["loses its head and charges", 1, false, true, true, false]);
    is("... and only one frightened well beyond what it bears: a small fright never does it", (() => { const was = T.ANSWERS.mad.one; try { T.ANSWERS.mad.one = 1; const x = scare(BOW, SHY, { blow: 3, falls: 1 }); return [x.did === "loses its head and charges", x.s.k.will(x.s.i).fear.mad]; } finally { T.ANSWERS.mad.one = was; } })(), [false, false]);
    is("asked again in the same turn, it stays with it", (() => { const o = scare("Orc Scrapper", RUSH, { falls: 2, blow: 16 }).s, x = o.again(() => { o.to(o.i, 7, 5); }, 1); return any(x, /Knuckle|Fist/) && !thrown(x); })(), true); });

  /* 7 A THREAT BEFORE THE BLOW, WEIGHED: what a shout is worth against the blow it costs. One who robs would rather be handed the purse; one to whom the frightened are off guard gains by it; one with no voice for it strikes */
  group("a threat or a blow", () => { const run = (more, o = {}, change) => { const s = stage(t, [made(cards, "Bandit", { shoots: "only when it can reach nobody", temper: "steady", ...more }, { hp: 30, ...o }), ...cards], "A creature", { heroes: [A({ hp: 40 })], at: [[7, 5], [5, 5]] }); return s.turn(() => { change?.(s); }).steps; }, shouts = l => l.includes("DEMORALIZE"), first = l => l.find(x => !/^to /.test(x));
    const ROBS = { wants: "loot or trophies" };
    is("a robber to whom the frightened are off guard: it threatens first", first(run(ROBS)), "DEMORALIZE");
    const far = more => { const s = stage(t, [made(cards, "Bandit", { shoots: "only when it can reach nobody", temper: "steady", ...more }, { hp: 30 }), ...cards], "A creature", { heroes: [A({ hp: 40 })], at: [[18, 5], [5, 5]] }), one = s.turn().steps, to = /^to (\d+),(\d+)/.exec(one.at(-1)) ?? [0, 5, 5]; return [one.every(x => /^to /.test(x)) && Number(to[1]) >= 11 && Number(to[1]) < 17, s.again(() => { s.to(s.i, Number(to[1]), Number(to[2])); }, one.length).steps[0]]; };
    is("too far off to be heard, and nobody it could strike this turn: the robber walks up to where it is heard, and threatens", far(ROBS), [true, "DEMORALIZE"]);
    is("and in a real turn it goes on after the threat: the rest of its actions are not lost", (() => { const list = [A({ hp: 40 }), made(cards, "Bandit", { shoots: "only when it can reach nobody", ...ROBS }, { hp: 60 })], set = t.field(list, [[7, 5], [5, 5]]), k = P.knowing(think, { natures: true }), did = []; engine.playFight(set, { think: k.think, memory: k.memory, watch: { begin() {}, turn(i) { did.push([]); }, end() {}, over() {}, answer() {}, before(i, n) { if (i === 1) did.at(-1)?.push(st.pk[n]); }, after() {} } }); const first = did.find(l => l.includes(DO.DEMORALIZE)) ?? []; return first.indexOf(DO.STRIKE) > first.indexOf(DO.DEMORALIZE); })(), true);
    is("one who only wants to win, has no use for their fright and a poor voice: it strikes", shouts(run({ wants: "to win" }, { offTo: [], intimidation: 1 })), false);
    is("a robber with hardly any voice: it strikes", /Machete|Dagger/.test(first(run(ROBS, { offTo: [], intimidation: -4 }))), true);
    is("they have heard it already: it strikes", /Machete|Dagger/.test(first(run(ROBS, {}, s => { st.demo[0 * MAX + s.i] = 1; }))), true);
    is("they are frightened already: it strikes", /Machete|Dagger/.test(first(run(ROBS, {}, s => { engine.give(0, engine.C.FRIGHTENED, 1, { src: s.i }); }))), true); });

  /* 8 AT THE DOOR. Fear has taken it to the way out (seed 247: there it froze, and was killed). What holds it: friends still fighting, a leader, a place to keep; what lets it go: it is alone, hurt, the foes far stronger. It leaves or turns to fight, and doesn't stand there */
  group("fear has taken it to the door", () => { const run = ({ mates = 0, foes = 4, blow = 6, more = {} }) => { const c = made(cards, BOW, { shoots: "never", temper: "wild", givesUp: "when badly hurt and most of its side is gone", mind: "simple", discipline: "loose", ...more }, { hp: 24 }); c.strikes = c.strikes.filter(s => !s.ranged);
      const s = stage(t, [c, ...cards], "A creature", { heroes: Array.from({ length: foes }, () => A({ hp: 40 })), at: [...[[14, 5], [14, 7], [14, 3], [13, 5]].slice(0, foes), [20, 5]], friends: Array(mates + 2).fill("Zombie Shambler"), beside: [[19, 5], [19, 6], [18, 9], [18, 1], [17, 9]].slice(0, mates + 2), setting: EAST }); s.turn(() => { st.left = 0; }); s.turn(() => { s.to(s.i, 20, 5); cut(s, s.i + 1); cut(s, s.i + 2); s.hurt(4, 0); }); const ran = word(s), x = s.turn(() => { s.to(s.i, 23, 5); if (blow) s.hurt(blow, 0); }); return { ran, x, did: word(s) }; };
    const gone = run({}); is("it ran there", gone.ran, "runs for the door"); is("nobody of its own is left, four stand against it, it is hurt again: it goes", [gone.x.intent, gone.x.steps.includes("LEAVE")], ["flee", true]);
    const held = run({ mates: 3, blow: 0 }); is("three of its own still fight: it doesn't leave, and doesn't stand there", [held.ran, held.x.intent === "flee", held.x.steps.length > 0], ["runs for the door", false, true]); });

  /* ANIMALS (N8i). 9 A HUNTER HUNTS TO EAT. Hurt to the owner's 30%, one that came for a meal breaks off though its side isn't losing; not one that fights out of fury, and not while its side is clearly winning */
  const LAIR = [[4, 6], [4, 4], [3, 5]], beast = (name, more = {}, card = {}) => made(cards, name, { givesUp: "entry silent", cornered: "entry silent", temper: "steady", wants: "a meal", ...more }, { hp: 60, ...card });
  group("a hunter that is hurt", () => { const at = (c, part, o = {}) => { const s = stage(t, [c, ...cards], "A creature", { heroes: Array.from({ length: o.foes ?? 3 }, () => A({ hp: 60 })), at: [...[[17, 5], [17, 7], [17, 3]].slice(0, o.foes ?? 3), [19, 5]], friends: Array(o.mates ?? 2).fill("Wolf"), beside: [[19, 7], [19, 3], [20, 9]].slice(0, o.mates ?? 2), setting: EAST }); s.turn(); return s.turn(() => { o.before?.(s); s.hurt(60 - Math.round(60 * part), 0); }).intent === "flee"; };
    is("at 25%, its side as strong as they are: it has had enough; at 40% not", [at(beast("Deinonychus"), .25), at(beast("Deinonychus"), .4)], [true, false]);
    is("one that charges in a fury and goes on past its wounds: it stays", at(beast("Daeodon", { ways: ["charges in"], temper: "wild" }), .25), false);
    is("its side is clearly winning: the meal is near, it stays", at(beast("Deinonychus"), .25, { foes: 1, mates: 3, before: () => { st.hp[0] = 10; } }), false);
    is("whose own word is that its wounds decide: that is now so, too, when they look hurt", at(beast("Deinonychus", { givesUp: "when badly hurt" }), .25, { before: () => { st.hp[0] = st.hp[1] = 25; } }), true); });
  /* 10 A SWARM is a thousand small things: none of it sees a friend fall, and it doesn't reckon */
  group("a swarm", () => { const s = stage(t, [beast("Centipede Swarm", { wants: "feeding" }), ...cards], "A creature", { heroes: [A(), A(), A()], at: [[17, 5], [17, 7], [17, 3], [18, 9]], friends: ["Wolf", "Wolf"], beside: [[20, 5], [20, 3]], setting: EAST }); s.turn(); const x = s.turn(() => { cut(s, s.i + 1); cut(s, s.i + 2); s.hurt(50, 0); }); is("its side cut down, itself nearly gone: it isn't afraid and doesn't leave", [word(s), x.intent === "flee", s.k.will(s.i).fear.sum], ["fights on", false, 0]); });
  /* 11 AN ANIMAL SCATTERS where a person stands rooted */
  group("a friend cut down at its side, itself untouched", () => { const s = stage(t, [beast("Giant Rat", { temper: "timid" }, { hp: 20 }), ...cards], "A creature", { heroes: [A(), A()], at: [[6, 5], [6, 7], [5, 5]], friends: Array(3).fill("Wolf"), beside: LAIR }); s.turn(() => { st.left = 0; }); const x = s.turn(() => { s.to(s.i, 5, 5); cut(s, s.i + 1); }), to = /^to (\d+),/.exec(x.steps.at(-1) ?? ""); is("an animal gives ground", [word(s), !!to && Number(to[1]) < 5], ["backs away", true]); });
  /* 12 A POUNCE is a move and a blow in one action: out of its reach, it steps up first and pounces then */
  group("a pounce from two moves off", () => { const run = x => { const s = stage(t, [beast("Tiger", { about: ["seize"], ways: ["opens with a grab"], held: "holds on" }), ...cards], "A creature", { heroes: [A({ hp: 60 })], at: [[x, 5], [3, 5]] }), one = s.turn().steps, to = /^to (\d+),(\d+)/.exec(one[0]) ?? [0, 3, 5]; return [one, one.length === 1 ? s.again(() => { s.to(s.i, Number(to[1]), Number(to[2])); }, 1).steps : []]; };
    is("one move off: at once", run(9)[0][0], "CHARGE"); const [one, then] = run(15); is("two moves off: one Stride, then the pounce", [one.length, /^to /.test(one[0]), then[0]], [1, true, "CHARGE"]); });
}
