/* The tests of morale (--natures, step N5): when a creature gives up, and how: by running, by yielding, or not at all. Each expected answer was read out of the design's sentence that stands beside it, before the code was there. test.mjs runs them on real stat blocks in made-up situations
   CHANGED AT N8b, where a creature used to break at about half its health: the owner, "If they are down to 15% or less health and the party is obviously going to win then that's a win, and there is no reason to continue. If they are at more than 30% and just don't like the way the fight is going then ehhh..". Each such line says N8b.
   (`stage` in intent.test.mjs: heroes first, then the creature in question, then its friends; a square is 5 feet; the way out is the map's east edge, column 23). */
import * as engine from "./engine.mjs";
import * as T from "./brain.table.mjs";
import * as V from "./events.mjs";
import * as S2 from "./score2.mjs";
import { STRUCT } from "./natures/first-ten.struct.mjs";
import { stage } from "./intent.test.mjs";
import { W } from "./maps.mjs";
const { st } = engine, M = await import("./intent.mjs"), EAST = { exit: { sides: ["east"], at: Array.from({ length: 16 }, (_, y) => y * W + 23) } };

export function moraleTests(t, cards) {
  const { is, group, hero } = t, A = () => hero("A", "front-liner"), B = () => hero("B", "skirmisher"), any = (s, re) => s.steps.some(x => re.test(x)), rest = [[20, 8], [20, 2], [20, 11], [20, 13]];
  /* who stands at [20, 5], three squares from the way out, a hero five squares off; n more of `mates` */
  const go = (who, mates = [], o = {}) => stage(t, cards, who, { heroes: [A()], at: [[15, 5], [20, 5]], friends: mates, beside: rest.slice(0, mates.length), setting: EAST, ...o }), full = s => st.mx[s.i];
  /* its first turn, then: so many of its friends gone, this share of its own HP gone */
  const after = (s, down, share) => { s.turn(); return s.turn(() => { for (let j = 0; j < down; j++) s.gone(s.i + 1 + j); if (share) s.hurt(Math.floor(share * full(s)), 0); }); };
  const shut = { setting: null };

  /* "only the mindless, the bound and the truly fanatical fight on" */
  group("morale: the mindless and the bound never break", () => {
    is("the last plague zombie, nearly gone", (x => [x.intent, any(x, /LEAVE|YIELD/)])(after(go("Plague Zombie", ["Plague Zombie", "Plague Zombie"]), 2, .9)), [null, false]);
    is("a homunculus, made to obey", (x => [x.intent, any(x, /LEAVE|YIELD/)])(after(go("Homunculus", ["Homunculus", "Homunculus"]), 2, .8)), [null, false]); });
  /* "most creatures, animals too, give up when clearly outmatched, usually by fleeing"; the mould: an animal "runs when hurt"; "flees when badly hurt or the pack is mostly gone" */
  group("morale: an animal runs", () => {
    is("badly hurt", (x => [x.intent, x.why, any(x, /LEAVE/)])(after(go("Wolf"), 0, .8)), ["flee", "it was hurt past what it bears", true]);
    /* N8b: unhurt it used to run; "more than 30%": now only once it is badly hurt too */ is("three of four gone: not a scratch on it; down to a quarter", [after(go("Wolf", Array(3).fill("Wolf")), 3, 0), after(go("Wolf", Array(3).fill("Wolf")), 3, .75)].map(x => x.intent), [null, "flee"]);
    is("scratched, with one of four gone: it fights on", (x => [x.intent, any(x, /LEAVE/)])(after(go("Wolf", Array(3).fill("Wolf")), 1, .3)), [null, false]);
    /* "cornered: no way out, which per nature turns flight into fighting on, yielding or a last stand". It can't speak: it turns and bites the nearest */
    is("badly hurt with no way out", (x => [x.intent, x.why, any(x, /YIELD|LEAVE/)])(after(go("Wolf", [], shut), 0, .8)), ["make a last stand", "it has no way out", false]); });
  /* "the others weigh": hurt and losses together, neither of them a cut-off */
  group("morale: those who think weigh it", () => { const K = "Kobold Warrior";
    /* N8b: the third was "both half", and it ran; now it bears that, and goes at 2 of its 7 HP as the last of four */ is("half hurt, all of them up; unhurt, one of four down; the last, and nearly done", [after(go(K, [K, K, K]), 0, .5), after(go(K, [K, K, K]), 1, 0), after(go(K, [K, K, K], { heroes: [A(), A()], at: [[15, 5], [15, 7], [20, 5]] /* N7b: as many foes as are left of its side; two against one weigh a little less */ }), 3, .8)].map(x => x.intent), [null, null, "flee"]);
    is("alone, it bears a wound but not nearly all of them", [after(go(K), 0, .45), after(go(K), 0, .9)].map(x => x.intent), [null, "flee"]);
    /* "whether anything it did has worked": with a foe of its own lying there it is not outmatched yet */
    const two = { heroes: [A(), B()], at: [[15, 5], [15, 8], [20, 5]] }, gone = down => { const s = go(K, [K, K], two); s.turn(); return s.turn(() => { s.gone(3); s.gone(4); s.hurt(5, 0) /* N8b: 2, "a little hurt" */; if (down) { s.falls(1); st.hp[0] = 2; } }).intent; }; is("the last of three, badly hurt; the same, but one of two heroes lies there and the other is nearly down", [gone(false), gone(true)], ["flee", null]);
    /* found in seed 277: three of five heroes dead, and the monsters who had won gave up with their friend. The dead count as beaten, by one who saw them fall */
    const d = go(K, [K, K], two); d.turn(); d.turn(() => d.falls(1)); is("he dies there: he still counts", d.turn(() => { d.gone(1); d.gone(3); d.gone(4); d.hurt(2, 0); }).intent, null); });
  /* "its leader down": a stronger one of another kind. Two of five kobolds down and hurt by a third: the same with and without the one they looked to */
  group("morale: its leader falls", () => { const K = "Kobold Warrior", gang = ["Orc Veteran", K, K, K], four = { heroes: [A(), A(), A(), A()], at: [[15, 5], [15, 7], [15, 3], [15, 9], [20, 5]] }, a = go(K, gang, four), b = go(K, gang, four), hurt = s => () => { s.hurt(5, 0); };   /* N8b: hurt by 3 of its 7 before one hero, it ran; now by 5, before four */ a.turn(); b.turn();
    is("one of the others down; the leader down", [a.turn(() => { a.gone(6); a.gone(7); hurt(a)(); }).intent, (x => [x.intent, b.k.will(4).causes?.includes("its leader fell")])(b.turn(() => { b.gone(5); b.gone(6); hurt(b)(); }))], [null, ["flee", true]]); });
  /* "whether anything it did has worked": turn after turn of misses while it is being hurt */
  group("morale: nothing works", () => { const K = "Kobold Warrior", lose = hit => { const s = go(K, [K], { heroes: [A(), A(), A(), A()], at: [[19, 5], [15, 7], [15, 3], [15, 9], [20, 5]] }); let x = s.turn(); for (let r = 0; r < 4; r++) x = s.turn(() => { s.k.memory.attack(4, 0, 1); if (hit) s.k.memory.hurt(0, 4, 2, null); s.hurt(r < 3 ? 1 : 2, 0); }); return [x.intent, s.k.will(4).vain]; };   /* N8b: before one hero and at 3 of 7 HP it ran; now at 2 of 7, with a friend, before four */
    is("four turns of misses, a wound each; the same wounds with its own blows landing", [lose(false), lose(true)], [["flee", 4], [null, 0]]); });
  /* "A side may surrender once most have fallen"; who can ask for mercy: "has a language, not mindless, not animal" */
  group("morale: a side yields together", () => { const K = "Kobold Warrior", W3 = [K, K, K, K];
    is("two of three down, badly hurt, no way out", (x => [x.intent, x.steps])(after(go(K, [K, K], shut), 2, .9 /* N8b: .7 */)), ["yield", ["YIELD"]]);
    /* N8b: unhurt it used to follow its friend; "yielding follows the same lateness": down to 2 of 7 HP */
    /* three of five down: it stands, until another of its side lays down its arms */
    const s = go(K, W3, shut), x = after(s, 3, .8); is("most down: it holds, until a friend yields", [x.intent, (y => [y.intent, y.why])(s.turn(() => { st.gave[s.i + 4] = 1; }))], [null, ["yield", "another of its side gave up"]]);
    const f = go(K, W3, shut); f.turn(); is("a friend yields with most of them still up: that alone is no reason", f.turn(() => { st.gave[f.i + 4] = 1; }).intent, null);
    is("a basilisk has no words for it", (y => [y.intent, any(y, /YIELD/)])(after(go("Basilisk", ["Basilisk", "Basilisk"], shut), 2, .8)), ["make a last stand", false]);
    /* running first: the way out is near. Far off, under fire all the way, those who can ask for mercy ask */
    const far = { at: [[4, 5], [2, 5]], beside: [[2, 8], [2, 2]] }; is("near a way out they run", after(go(K, [K, K]), 2, .8 /* N8b: .7 */).intent, "flee"); is("a known way out twenty squares off: mercy first", (() => { const q = go(K, [K, K], far); q.turn(); for (const e of EAST.exit.at) q.k.will(1).exits.add(e); return q.turn(() => { q.gone(2); q.gone(3); q.hurt(5, 0); }).intent; })(), "yield"); });

  /* THE TEN */
  group("morale: each of the ten says what it weighs", () => { const all = Object.entries(STRUCT); is("leader, vain and cornered stand there for each, with the sentence or marked silent", all.filter(([, n]) => ["leader", "vain", "cornered"].some(k => !n[k]?.from || n[k].is === undefined)).map(x => x[0]), []);
    const row = T.tableFrom().natures; is("a weight only where its nature says so", all.flatMap(([c, n]) => [["leader", "gLeader"], ["vain", "gVain"]].filter(([k, g]) => (row[c][g] ?? 0) > 0 !== n[k].is).map(([k]) => `${c}: ${k}`)), []); });
  /* "when the leader falls and nobody is left to be afraid of"; "easier to talk round, since no boss is watching" */
  group("morale: the ogre", () => { const O = "Ogre Warrior", boss = "Hobgoblin Archer", s = go(O, [boss]), h = go(O, [boss]); s.turn(); h.turn();
    is("half hurt: with the boss up it fights, with the boss down it is off", [s.turn(() => s.hurt(25, 0)).intent, h.turn(() => { h.gone(2); h.hurt(25, 0); }).intent], ["bring down", "flee"]);
    is("cornered: under its boss's eyes it fights on, alone it lets itself be talked round", [after(go(O, [boss], shut), 0, .9).intent, after(go(O, [], shut), 0, .9).intent], ["bring down", "yield"]); });
  /* "Follows the raid while it is fun" */
  group("morale: a lone goblin with nothing working is off", () => { const s = go("Goblin Warrior", [], { at: [[19, 5], [20, 5]] }), one = () => { s.k.memory.attack(1, 0, 1); s.hurt(1, 0); }; s.turn(); is("three turns in vain, five of six HP gone", [s.turn(one).intent, s.turn(one).intent, s.turn(() => { one(); s.hurt(2, 0); }).intent], ["bring down", "bring down", "flee"]); });
  /* "It fights a group of grown people only when hungry, stepped on or cornered" */
  group("morale: the python, cornered", () => { const s = go("Python", [], { ...shut, at: [[17, 5], [20, 5]] }), x = after(s, 0, .9); is("it turns and fights whoever is nearest", [x.intent, x.why, any(x, /Jaws|^to/)], ["make a last stand", "it has no way out", true]);
    is("and when a way opens it is gone", (y => [y.intent, y.why])(s.turn(() => { for (const e of EAST.exit.at) s.k.will(1).exits.add(e); })), ["flee", "a way out opened"]); });
  /* "Must not look weak in front of the warriors"; "it obeys while it must and looks for its chance" */
  group("morale: the swampseer, cornered", () => { const N = "Boggard Swampseer", W3 = Array(3).fill("Boggard Warrior"); is("not before its warriors; when none is left", [after(go(N, W3, shut), 2, .5).intent === "yield", after(go(N, W3, shut), 3, .5).intent], [false, "yield"]); });
  /* "An officer's order wins over everything, even their own lives"; for the zombie and the skeleton: "never" */
  group("morale: those who don't ask", () => { is("the last of three soldiers, cornered; a zombie", [after(go("Hobgoblin Soldier", Array(2).fill("Hobgoblin Soldier"), shut), 2, .9), after(go("Zombie Shambler", ["Zombie Shambler"], shut), 1, .9)].map(x => any(x, /YIELD/)), [false, false]); });

  /* "it does nothing hostile until its place is entered or it is attacked; once set off, it shoots anyone not next to it and uses the scimitar on anyone next to it" */
  group("the skeleton guard, as the owner reads it", () => { const N = "Skeleton Guard", at = (x, more = {}) => stage(t, cards, N, { heroes: [A(), B()], at: [[x, 5], [20, 12], [5, 5]], ...more }), acts = s => s.steps.filter(q => /Shortbow|Scimitar|^to/.test(q)).map(q => q.replace(/ \d+(,\d+)?$/, ""));
    is("nobody near: nothing", at(15).turn().steps, []);
    const m = at(15); m.turn(); is("shot at from outside, and missed: it is set off, and shoots back", [...new Set(acts(m.turn(() => m.k.memory.attack(0, m.i, 1))))], ["Shortbow"]);
    is("one is in its place but not next to it: the bow, from where it stands", [...new Set(acts(at(8).turn()))], ["Shortbow"]);
    is("one is next to it: the scimitar", [...new Set(acts(at(6).turn()))], ["Scimitar"]);
    const n = at(6); n.turn(); is("next to it, and another far off: still the one beside it", [n.turn().steps.length, n.turn().steps.every(q => q === "Scimitar 0")], [3, true]); });

  /* the score */
  group("morale: told as an event, with every cause", () => { is("it has a name", typeof V.E.MORALE, "number"); });
  group("morale: what the second score counts", () => { const foe = (mind, o = {}) => ({ ...cards.find(c => c.name === "Kobold Warrior"), mind, hp: 10, ...o }), told = (n, events) => { const s = S2.makeScorer2(), set = { ...t.field([A(), ...Array.from({ length: n }, () => foe("cunning"))], [[2, 2], [10, 2], [10, 5], [10, 8]].slice(0, n + 1)), threat: "low", level: 1 }; s.log.begin(set); for (const [k, ...v] of events) s.log.note(V.E[k], v[0], v[1] ?? 0, v[2] ?? 0); s.log.over({ won: "heroes" }); return s.out.morale["cunning low"]; };
    /* 8 of 10 HP gone and one of two fallen: .8 + .5 is over 1. It strikes, and dies */
    const lost = [["HP", 2, 0], ["DIE", 2, 0], ["HP", 1, 2], ["TURN", 1], ["AIM", 1, 0], ["END", 1], ["DIE", 1, 0]], pick = r => [r.fights, r.fled ?? 0, r.away ?? 0, r.yielded ?? 0, r.outmatched ?? 0, r.toTheDeath ?? 0];
    is("fought to the death, clearly outmatched", pick(told(2, lost)), [1, 0, 0, 0, 1, 1]);
    is("ran and was cut down: that is no fight to the death", pick(told(2, [...lost.slice(0, 4), ["MOVE", 1, 2 * W + 16], ["END", 1], ["DIE", 1, 0]])), [1, 1, 0, 0, 1, 0]);
    is("got away; yielded", [pick(told(2, [...lost.slice(0, 4), ["AWAY", 1, -1]])), pick(told(2, [...lost.slice(0, 4), ["YIELD", 1]]))], [[1, 1, 1, 0, 1, 0], [1, 0, 0, 1, 1, 0]]);
    is("struck down from half its HP with nobody lost: never outmatched", pick(told(2, [["HP", 1, 5], ["TURN", 1], ["AIM", 1, 0], ["END", 1], ["DIE", 1, 0]])), [1, 0, 0, 0, 0, 0]); });
}
