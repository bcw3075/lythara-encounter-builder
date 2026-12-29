/* The tests of step N9b, seen failing before the code was there: people who are no fighters, what a person's life is worth to them, laying down one's arms with the door still open, and a guard who stands at his post while others look on or shoot.
   Each expected answer was read out of the owner's sentences first: "each monster behaves as that monster should as realistically as possible"; "There is no simple, always do this or always do that"; flight for good is fine at 15% or less, up to 30% with a further reason, above that not because it goes badly.
   The natures are made up for the tests, on real stat blocks (`made` in played.test.mjs, `stage` in intent.test.mjs: heroes first, then the creature, then its friends; the way out is the map's east edge). */
import * as engine from "./engine.mjs";
import * as T from "./brain.table.mjs";
import * as FEAR from "./fear.mjs";
import { W } from "./maps.mjs";
import { stage } from "./intent.test.mjs";
import { made } from "./played.test.mjs";
const { st } = engine, EAST = { exit: { sides: ["east"], at: Array.from({ length: 16 }, (_, y) => y * W + 23) } };

export function peopleTests(t, cards) {
  const { is, group, hero } = t, A = o => hero("A", "front-liner", { hp: 40, ...o }), any = (s, re) => s.steps.some(x => re.test(x)), SILENT = { givesUp: "entry silent", cornered: "entry silent", mind: "cunning", discipline: "loose", temper: "steady" };
  const go = (name, more, o, card) => stage(t, [made(cards, name, { ...SILENT, ...more }, { hp: 40, ...card }), ...cards], "A creature", { setting: EAST, ...o }), of = n => cards.find(c => c.name === n), gaveUp = x => ["flee", "yield"].includes(x.intent);

  /* 1 WHO IS NO FIGHTER: added up from what the card and the nature say, and no list of names. Of no rank in arms, a trade that is worth more than its sword arm: yes. A guard, a robber, a goblin, an orc, a zealot in his frenzy, a henchman under orders: no. The same commoner with his blood up who runs in: no */
  group("no fighter by trade", () => { const civil = c => T.noFighter?.(c) ?? null;
    is("by the card", ["Commoner", "Merchant", "Urchin", "Teacher", "Palace Guard", "Bandit", "Goblin Warrior", "Kobold Warrior", "Orc Veteran", "Cultist", "Zealot of Asmodeus", "Wolf"].map(n => civil(of(n)) > 0), [true, true, true, true, false, false, false, false, false, false, false, false]);
    is("one whose blood is up and who runs in", civil(made(cards, "Commoner", { ...SILENT, temper: "wild", ways: ["charges in"] })) > 0, false); });

  /* 2 WHAT A LIFE IS WORTH. Two against two, nobody ahead. At 28% of its health somebody who only sells cloth has had enough, and so has one who came for money; a guard under orders stands. At half its health nobody goes; nor when the foes are all but beaten */
  group("badly hurt, and the fight even", () => { const run = (name, more, part, o = {}) => { const s = go(name, more, { heroes: [A(), A()], at: [[15, 5], [15, 8], [18, 5]], friends: ["Palace Guard"], beside: [[17, 8]] }); s.turn(); return gaveUp(s.turn(() => { o.before?.(); s.hurt(40 - Math.round(40 * part), 0); })); };
    is("a merchant; a robber; one there on orders", [run("Merchant", {}, .28), run("Pirate", { wants: "loot or trophies" }, .28), run("Pirate", { wants: "its orders" }, .28)], [true, true, false]);
    is("at half its health", [run("Merchant", {}, .5), run("Pirate", { wants: "loot or trophies" }, .5)], [false, false]);
    is("its side all but winning", run("Merchant", {}, .28, { before: () => { st.hp[0] = st.hp[1] = 3; } }), false);
    is("one whose blood is up", run("Pirate", { wants: "loot or trophies", temper: "wild" }, .28), false); });

  /* 3 MERCY. "has words to ask for it". Alone, nearly done, two of them at its throat and the door 40 feet off: people lay down their arms. With the door at hand and nobody beside them they run. An orc runs, whatever; one whose nature says it fights on when cornered doesn't beg */
  group("asking for mercy with a door still open", () => { const run = (name, more, near) => { const s = go(name, more, near ? { heroes: [A(), A()], at: [[15, 5], [15, 8], [21, 5]] } : { heroes: [A(), A()], at: [[14, 5], [16, 5], [15, 5]] }); for (const e of EAST.exit.at) s.k.will(s.i).exits?.add(e); s.turn(); return s.turn(() => { s.hurt(37, 0); }).intent; };
    is("hemmed in: a merchant, an officer of the watch", [run("Merchant", {}), run("Watch Officer", { discipline: "trained" })], ["yield", "yield"]);
    is("the door at hand", [run("Merchant", {}, true), run("Watch Officer", { discipline: "trained" }, true)], ["flee", "flee"]);
    is("an orc; one that fights on when cornered", [run("Orc Veteran", { givesUp: "when badly hurt" }), run("Pirate", { givesUp: "when badly hurt", cornered: "fights on" })], ["flee", "flee"]); });

  /* 4 NO HERO. A fright counts for more with one who is no fighter; and he doesn't go in front while others stand there who can fight. No always: some do. Alone, or with a blow landed on him, there is nothing to hang back behind */
  group("no fighter is no hero", () => { const by = (n, more = {}) => FEAR.quailsOf(made(cards, n, { ...SILENT, ...more })).by; is("how much a fright counts: a merchant, a robber, a guard", [by("Merchant") > 1, by("Pirate") < 1, by("Palace Guard") < 1], [true, true, true]);
    const share = (name, friends, change) => { let n = 0; for (let q = 0; q < 40; q++) { const s = go(name, { shoots: "only when it can reach nobody" }, { heroes: [A(), A()], at: [[8, 5], [8, 7], [17, 6]], friends, beside: [[14, 5], [14, 7]].slice(0, friends.length) }); st.seed = 300 + q; const x0 = st.x[s.i]; s.turn(() => { change?.(s); }); const x = s.k.will(s.i); let to = x0; for (let k = 0; k < st.pn; k++) if ([engine.DO.STRIDE, engine.DO.STEP].includes(st.pk[k])) to = st.pa[k]; if (to < 14) n++; void x; } return n; }, two = ["Palace Guard", "Palace Guard"];
    const behind = share("Merchant", two), alone = share("Merchant", []), robber = share("Pirate", two); is("goes past the guards in front of it: seldom, not never; a robber nearly always", [behind < 16, robber >= 30], [true, true]); is("with nobody in front of it it does what it did before: it goes at them", alone > 30, true); });

  /* 5 AT HIS POST. Nobody has come into his place, but they are in sight: he isn't a statue: his shield goes up. Shot at from beyond it, turn after turn, and not able to answer: the place holds him less and less, and he goes out at them; not after somebody far off, and the mindless stay */
  group("a guard at his post", () => { const G = { about: ["guard its place"], post: "the ground around it", wants: "its place kept", lost: "goes back", shoots: "only when it can reach nobody" }, run = (x, more = {}, name = "Captain Of The Guard") => { const s = go(name, { ...G, ...more }, { heroes: [A()], at: [[x, 5], [18, 5]], setting: null }); s.turn(); return s; };
    is("they stand 50 feet off and look: his shield is up", run(8).turn().steps, ["RAISE"]);
    const shot = (s, n) => { let x; for (let q = 0; q < n; q++) x = s.turn(() => { s.hurt(1, 0); }); return x; }, out = x => x.steps.some(q => /^to /.test(q));
    is("shot at from 45 feet: the first time he stands, the third he goes out", [out(shot(run(9), 1)), out(shot(run(9), 3))], [false, true]); is("from 90 feet he doesn't", out(shot(run(0), 3)), false); /* N9d (seen in the fifth group's count: an Animated Broom shot from outside its room stood there and died, seed 115; a Sod Hound the same). One without a mind can't weigh a ruse: what hurts it is an intruder to it, and it goes at them the first time, also from far off; unhurt it stays. An animal's mind is no better at that. One with a mind of its own goes out the first time when one rush (a Stride and its reach) gets it to them, for that costs it nothing: no guard in the data is that fast, so a made-up fast one shows it; the captain at 45 feet stands the first time, as before */
    const M = { mind: "mindless", discipline: "none", temper: "steady", givesUp: "never" };
    is("one without a mind goes at them the first time it is hurt, from 45 and from 90 feet; unhurt it stays", [out(shot(run(9, M, "Skeleton Guard"), 1)), out(shot(run(0, M, "Skeleton Guard"), 1)), out(run(9, M, "Skeleton Guard").turn())], [true, true, false]);
    is("an animal that guards (a hound of earth) does the same from 45 feet", out(shot(run(9, { mind: "animal", discipline: "none" }, "Sod Hound"), 1)), true);
    /* a man as fast as a horse (Speed 40, made up): one Stride and his reach are 45 feet */
    is("shot at from 45 feet, one rush away for a fast one: he goes out the first time", out(shot((() => { const s = go("Captain Of The Guard", G, { heroes: [A()], at: [[9, 5], [18, 5]], setting: null }, { speed: 40 }); s.turn(); return s; })(), 1)), true); });
}
