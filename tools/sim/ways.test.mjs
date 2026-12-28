/* The tests of step N8h, seen failing before the code was there: a leader whose own way is to charge and an order to hold a place; a charge that ends in a bite and the Grab that follows it; how long a kind stands whose nature is silent on giving up; the shout of one whose own power is its shout; and shots that do next to nothing.
   Each expected answer was read out of the owner's sentences first: "each monster behaves as that monster should as realistically as possible. solo and in a group"; "There is no simple, always do this or always do that"; "Goblins are probably more inclined to run, orcs might not be."; plain flight is fine at 15% or less, above 30% it is too early.
   The natures are made up for the tests, on real stat blocks (`made` in played.test.mjs, `stage` in intent.test.mjs, `field` in bands.test.mjs). */
import * as engine from "./engine.mjs";
import * as T from "./brain.table.mjs";
import * as V from "./events.mjs";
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
}
