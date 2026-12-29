/* The tests of step N8f: each pick of a written nature (natures/schema.mjs) that no part of the brain played, or played only for some. Every expected answer was read out of the value's own meaning in the schema first; that meaning stands beside it.
   The natures here are made up for the test, on real stat blocks in made-up situations (`stage` in intent.test.mjs: heroes first, then the creature, then its friends). test.mjs runs them. */
import * as T from "./brain.table.mjs";
import * as engine from "./engine.mjs";
import { structOf } from "./natures/all.mjs";
import { count } from "./natures/marks.mjs";
import { pullOf } from "./mistakes.mjs";
import { stage } from "./intent.test.mjs";
const { st } = engine;

/** A made-up nature on somebody's stat block. more: picks over a plain fighter's; a list where the schema has one. */
export function made(cards, name, more = {}, card = {}) {
  const c = cards.find(c => c.name === name), one = is => ({ is, from: "x" }), wrap = v => Array.isArray(v) ? v.map(x => typeof x === "string" ? one(x) : { ...x, from: "x" }) : one(v);
  const base = { mind: c.mind, discipline: c.discipline, temper: "steady", about: ["bring down"], goesFor: ["near"], wants: "to win", fallen: "leaves", held: "lets go", givesUp: "when badly hurt", cornered: "fights on", lost: "follows" }, d = { plays: Object.fromEntries(Object.entries({ ...base, ...more }).map(([k, v]) => [k, wrap(v)])) }, out = { ...c, ...card, name: "A creature", mind: d.plays.mind.is, discipline: d.plays.discipline.is }; out.nature = structOf(d, out); return out;
}
export function playedTests(t, cards) {
  const { is, group, hero } = t, A = o => hero("A", "front-liner", o), B = () => hero("B", "skirmisher"), go = (name, more, o, card) => stage(t, [made(cards, name, more, card), ...cards], "A creature", o), any = (s, re) => s.steps.some(x => re.test(x)), at = (s, re) => s.steps.filter(x => re.test(x));

  /* "shoot or cast": "it fights from afar with shots, spells or powers, behind its friends" */
  const BOW = "Hobgoblin Archer", far = { about: ["shoot or cast"], shoots: "until a foe is beside it", ways: [{ is: "close weapon", with: "Shortsword" }] };
  /* goesFor "hurt": "whoever looks hurt" */
  group("played: one that shoots goes for whom it picks, not the nearest", () => { const o = { heroes: [A(), B()], at: [[11, 5], [13, 8], [4, 5]] }; is("the hurt one behind; without the pick the nearest", [["hurt", "near"], ["near"]].map(goesFor => at(go(BOW, { ...far, goesFor }, o).turn(() => { st.hp[1] = 5; }), /Crossbow/)[0]), ["Crossbow 1", "Crossbow 0"]); });
  /* "until a foe is beside it": "it shoots as long as nobody stands next to it"; "close weapon": "the one weapon it uses on whoever is beside it" */
  group("played: a shooter with a foe beside it", () => { const s = go(BOW, far, { heroes: [A()], at: [[5, 5], [4, 5]] }), x = s.turn(); is("takes the weapon it names", [any(x, /Shortsword/), any(x, /Crossbow/)], [true, false]); const y = go(BOW, far, { heroes: [A()], at: [[12, 5], [4, 5]] }).turn(); is("nobody beside it: it shoots", [any(y, /Crossbow/), any(y, /Shortsword/)], [true, false]); });
  /* "only when it can reach nobody": "it runs in, and throws only when nobody can be reached" */
  group("played: a shooter who shoots only when it can reach nobody", () => { const run = x => go(BOW, { about: ["shoot or cast"], shoots: "only when it can reach nobody" }, { heroes: [A()], at: [[x, 5], [4, 5]] }).turn(); is("four squares off it goes in; a hall away it shoots", [any(run(8), /Shortsword/), any(run(8), /Crossbow/), any(run(22), /Crossbow/)], [true, false, true]); });
  /* "until its friends are close": "it shoots while few of its side are at a foe, then joins them" */
  group("played: a shooter who joins its friends", () => { const run = near => go(BOW, { about: ["shoot or cast"], shoots: "until its friends are close" }, { heroes: [A()], at: [[8, 5], [4, 5]], friends: ["Orc Scrapper", "Orc Scrapper"], beside: near ? [[8, 4], [8, 6]] : [[2, 2], [2, 9]] }).turn(); is("alone it shoots; two at him: it goes in", [any(run(false), /Crossbow/), any(run(true), /Shortsword/)], [true, true]); });
  /* one whose spells and shots are none, or used up, doesn't stand and look on */
  group("played: nothing left to shoot or cast with", () => { const s = go("Teacher", { about: ["shoot or cast"] }, { heroes: [A()], at: [[8, 5], [4, 5]] }); is("it goes in with what it has", any(s.turn(), /Cane|Fist/), true); const c = go("Earth Scamp", { about: ["shoot or cast"] }, { heroes: [A()], at: [[8, 5], [4, 5]], friends: ["Orc Scrapper"], beside: [[7, 5]] }); is("its breath comes back in a moment, a friend stands in front: it stays behind him", any(c.turn(() => { st.areaAt[c.i * engine.AREAS] = 99; }), /Body/), false); });

  /* and one whose powers are ready but do nothing here */
  group("played: nothing it can send would do anything", () => { const s = go("Sea Hag", { about: ["shoot or cast"] }, { heroes: [A()], at: [[7, 5], [4, 5]], friends: ["Orc Scrapper"], beside: [[6, 6]] }); is("its foe is a move away: its claws", any(s.turn(), /Claw/), true); });
  group("played: a power at one foe goes to the one it picked", () => { const run = (goesFor, x) => { go("Street Musician", { about: ["shoot or cast"], goesFor }, { heroes: [A(), B()], at: [...(x ? [[8, 5], [11, 8]] : [[11, 8], [8, 5]]), [4, 5]] }).turn(() => { st.hp[1] = 5; }); return st.pk[0] === engine.DO.AREA ? st.pb[0] : null; }; is("the nearest, second in the row or first; whoever looks hurt", [run(["near"], 0), run(["near"], 1), run(["hurt", "near"], 1)], [1, 0, 1]); });

  /* "uses a power": "a power or spell it wants to use first, named in `with`; `on` says at whom" */
  group("played: the power it wants to use first", () => { const pow = (name, w, on = "anyone") => ({ ways: [{ is: "uses a power", with: w, on }] }), o = { heroes: [A()], at: [[7, 5], [4, 5]] };
    is("a cone, by one who fights hand to hand", go("Earth Scamp", pow("", "Scree Breath"), { ...o, at: [[5, 5], [4, 5]] }).turn().steps[0], "Scree Breath");
    is("a spell at one", go("Coven Aspirant", { ...pow("", "Fear"), about: ["shoot or cast"], shoots: "whenever that hurts more" }, o).turn().steps[0], "Fear");
    /* N9d (seen in the fifth group's count: a Fire Scamp, "breathes flame first, then bites", stood 60 feet off casting its cantrip turn after turn, and waited whole turns; seed 403). The power it wants to use first reaches 15 feet: one who shoots or casts and has that power ready goes in to where it reaches, and doesn't stay where only its cantrip does. Alone, 60 feet from one hero: its turn has a move in it. A timid one stays where it is and casts */
    { const far = { heroes: [A()], at: [[4, 5], [16, 5]] }, breath = { ...pow("", "Flame Breath"), about: ["shoot or cast"] }, moves = s => s.turn().steps.some(x => /^to /.test(x));
      is("a short breath it wants to use first: it goes in; a timid one doesn't", [moves(go("Fire Scamp", breath, far)), moves(go("Fire Scamp", { ...breath, temper: "timid" }, far))], [true, false]); }
    is("one who isn't frightened yet: no more Fear at one who is", go("Coven Aspirant", { ...pow("", "Fear", "not frightened"), about: ["shoot or cast"], shoots: "whenever that hurts more" }, o).turn(() => { engine.give(0, engine.C.FRIGHTENED, 2, { src: 1 }); /* its own doing: it knows of no other fear */ }).steps.includes("Fear"), false);
    const s = go("Boggard Scout", pow("", "Terrifying Croak"), o); is("once a turn", [at(s.turn(), /Croak/).length, any(s.again(), /Croak/)], [1, false]);
    const w = go("Earth Scamp", pow("", "Scree Breath"), { ...o, at: [[9, 5], [4, 5]] }); is("out of its reach by a little: a move first", w.turn().steps.map(x => x.replace(/ .*/, "")).slice(0, 2), ["to", "Scree"]); });

  /* "trips them": "knocks them off their feet, then hits" */
  group("played: one who trips does so, good at it or not", () => { const MUTE = { intimidation: null } /* or it threatens first (N8i) */, w = { ways: ["trips them"] }; is("from where it stands, with nobody there to use it", go("Goblin Commando", w, { heroes: [A()], at: [[6, 5], [4, 5]] }, MUTE).turn().steps[0], "TRIP"); is("and at the end of its way", go("Goblin Commando", w, { heroes: [A()], at: [[10, 5], [4, 5]] }, MUTE).turn().steps.slice(1), ["TRIP", "Horsechopper 0"]); });
  /* "raises its shield": "keeps an action for its shield" */
  group("played: one who keeps an action for its shield", () => { const run = (ways, x) => go("Dwarf Warrior", { ways }, { heroes: [A()], at: [[x, 5], [4, 5]] }).turn().steps, blows = l => l.filter(x => /Warhammer|Dagger/.test(x)).length; is("beside a foe: two blows and the shield", [blows(run(["raises its shield"], 5)), run(["raises its shield"], 5).at(-1)], [2, "RAISE"]); is("two moves away: it walks up and raises it", run(["raises its shield"], 11).at(-1), "RAISE");
    const s = go("Dwarf Warrior", { ways: ["raises its shield"] }, { heroes: [A()], at: [[5, 5], [4, 5]] }); s.turn(); is("asked again with one action left: the shield", s.again(null, 2).steps, ["RAISE"]); });
  /* a guard: "only when it can reach nobody" holds inside its place too */
  group("played: a guard who shoots only when it can reach nobody", () => { const g = { about: ["guard its place"], post: "the ground around it", lost: "goes back", shoots: "only when it can reach nobody" }, run = x => { const s = go(BOW, g, { heroes: [A()], at: [[x, 5], [4, 5]] }); s.turn(); return s.turn(() => s.hurt(1, 0)); }; is("one who came in is met hand to hand", [any(run(7), /Shortsword/), any(run(7), /Crossbow/)], [true, false]); is("one who stands outside is shot at", any(run(13), /Crossbow/), true); });
  /* goesFor: "the strongest leaning first" */
  group("played: a second leaning never beats the first for the number of its friends", () => { const n = T.numbersOf({ goesFor: ["alone", "shared"], about: ["bring down"], givesUp: "never" }); is("three friends weigh no more than the first", 3 * n.pShared <= n.pAlone, true); });
  /* "when the fight turns": "either will do: its own bad wounds or half its side gone" */
  group("played: when the fight turns, half its side gone will do", () => { const run = (g, n) => { const s = go("Orc Scrapper", { givesUp: g }, { heroes: [A(), B()], at: [[17, 5], [17, 7], [20, 5]], friends: ["Orc Scrapper", "Orc Scrapper", "Orc Scrapper"], beside: [[20, 8], [20, 11], [20, 2]], setting: { exit: { sides: ["east"], at: Array.from({ length: 16 }, (_, y) => y * 24 + 23) } } }); s.turn(); return s.turn(() => { for (let k = 1; k <= n; k++) s.gone(s.i + k); }).intent; }; is("unhurt, two of four gone; one of four gone; and one who minds only its wounds", [run("when the fight turns", 2), run("when the fight turns", 1), run("when badly hurt", 2)], ["flee", "bring down", "bring down"]); });
  /* "at the first hard blow": also when the blow falls before it has had a turn, and from somebody it can't make out */
  group("played: the first hard blow, before its first turn", () => { const run = hurt => go("Orc Scrapper", { givesUp: "at the first hard blow" }, { heroes: [A(), B()], at: [[17, 5], [17, 7], [20, 5]], setting: { exit: { sides: ["east"], at: Array.from({ length: 16 }, (_, y) => y * 24 + 23) } } }).turn(s => { if (hurt) s.hurt(Math.ceil(st.mx[s.i] * .6), -1); }).intent; is("struck: it runs; not struck: it fights", [run(true), run(false)], ["flee", "bring down"]); });
  /* wants "to be left alone": "it defends itself, its young or its lair" */
  group("played: one that wants to be left alone lets go who goes", () => { const run = (wants, change) => { const s = go("Orc Scrapper", { wants }, { heroes: [A()], at: [[8, 5], [4, 5]] }); s.turn(); return s.turn(() => change(s)).steps.some(x => /^to/.test(x)); }, off = s => s.to(0, 14, 5);
    is("he draws off: it stays; another goes after him", [run("to be left alone", off), run("to win", off)], [false, true]); is("he draws off but shot it: it goes for him; he only stands there: too", [run("to be left alone", s => { off(s); s.hurt(3, 0); }), run("to be left alone", () => {})], [true, true]); });
  /* wants "sport": "it enjoys the hurting". The ogre's row says what ends that: "taking the sport away may end the fight" */
  group("played: sport is over when nothing works", () => { const n = w => T.numbersOf({ goesFor: ["near"], about: ["bring down"], givesUp: "when badly hurt", wants: w }); is("it weighs on that one, not on another", [n("sport").gVain > 0, n("sport").vainAfter > 0, n("to win").gVain], [true, true, null]); });
  /* mistakes, `ever` prone: "it is given to this one" */
  group("played: a mistake it is given to pulls harder", () => { const r = T.MISTAKES.find(m => m.name === "overreach"), of = mistakes => pullOf(made(cards, "Orc Scrapper", mistakes ? { mistakes } : {}), r); is("its own, against its Mind's alone", of([{ is: "overreach", ever: "prone" }]) > of(null), true); });
  /* no pick, but found while they were played (seed 13119 with --party-plan): "he has laid down his arms" */
  group("played: nobody who has yielded is frightened any more", () => { const run = gave => { const s = go("Orc Scrapper", {}, { heroes: [A(), B()], at: [[5, 5], [3, 7], [4, 6]] }); s.turn(() => { st.gave[0] = gave; }); for (let k = 0; k < st.pn; k++) if (st.pk[k] === engine.DO.DEMORALIZE) return st.pa[k]; return null; }, x = [run(0), run(1)]; st.gave[0] = 0; is("the nearest; the other", x, [0, 1]); });
  /* the count itself */
  group("played: a mark is counted only for a pick of its own, and only while somebody counts", () => { const into = {}, MUTE = { intimidation: null }; count(into); const s = go("Goblin Commando", { ways: ["trips them"] }, { heroes: [A()], at: [[6, 5], [4, 5]] }, MUTE); s.turn(); count(null); const n = into["ways|trips them"]?.n; s.turn(); is("fired, nothing it didn't pick, and still once counting stops", [n > 0, Object.keys(into).some(k => k === "ways|charges in" || k === "givesUp|never"), into["ways|trips them"].n === n], [true, false, true]); });
}
