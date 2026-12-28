/* The tests of step N7b: what an independent review of the brain found, each expected answer read out of the sentence beside it before the code was mended, and each seen to fail on the code before (N7) but where a line says "as before". test.mjs runs them on real stat blocks in made-up situations
   (`stage` in intent.test.mjs, `field` in bands.test.mjs; positions are [column, row], a square is 5 feet, the way out is the map's east edge). */
import * as engine from "./engine.mjs";
import * as brains from "./brains.mjs";
import * as P from "./packet.mjs";
import * as T from "./brain.table.mjs";
import * as V from "./events.mjs";
import { stage } from "./intent.test.mjs";
import { field } from "./bands.test.mjs";
import { CELLS, SOLID, W } from "./maps.mjs";
const { st } = engine, I = await import("./intent.mjs"), M = await import("./mistakes.mjs"), B = await import("./bands.mjs"), EAST = { exit: { sides: ["east"], at: Array.from({ length: 16 }, (_, y) => y * W + 23) } };
const wall = (cells, x) => { for (let y = 0; y < CELLS / W; y++) cells[y * W + x] = SOLID; return cells; };

export function reviewTests(t, cards) {
  const { is, group, hero } = t, A = () => hero("A", "front-liner"), H = () => hero("B", "skirmisher"), card = n => cards.find(c => c.name === n), any = (s, re) => s.steps.some(x => re.test(x)), K = "Kobold Warrior";
  const six = [[15, 5], [15, 7], [15, 3], [15, 9]], alone = (who, n = 1, o = {}) => stage(t, cards, who, { heroes: Array.from({ length: n }, () => A()), at: [...six.slice(0, n), [20, 5]], setting: EAST, ...o });
  /* its first turn, then its HP down to this share, whatever `more` does, and its next */
  const at = (s, left, more) => { s.turn(); return s.turn(() => { more?.(s); s.hurt(st.hp[s.i] - Math.max(1, Math.round(left * st.mx[s.i])), 0); }).intent; }, low = (j, part) => { st.hp[j] = Math.max(1, Math.floor(part * st.mx[j])); };

  /* 1. "A creature about to win does not run; a creature alone, hurt, against unhurt foes does." "The health words of the foes still standing, how many foes stand against how many of its own, and whether its own blows have been landing" */
  group("review 1: a lone creature sees both sides", () => {
    is("four fifths gone, its one foe unhurt: it runs", at(alone(K), .2), "flee");
    is("the same wound, its foe nearly down: it stays", at(alone(K), .2, () => low(0, .1)), null);
    is("the same wound, three foes, one of them nearly down: it runs", at(alone(K, 3), .2, () => low(0, .1)), "flee");
    /* N8b: with 1 of 7 HP it is past the owner's 15% ("down to 15% or less health and the party is obviously going to win"), and three such are more than it can take: it used to stay. With 2 of 7, below, it does */ is("the same wound, three foes, all badly hurt: it runs; less hurt, it stays", [.2, .3].map(p => at(alone(K, 3), p, () => [0, 1, 2].forEach(j => low(j, .3)))), ["flee", null]);
    const ogre = f => at(alone("Ogre Warrior"), .2, f); is("one with a written nature too: the ogre", [ogre(), ogre(() => low(0, .1))], ["flee", "bring down"]);
    is("what it can't perceive gives it no heart: the one nearly down is behind a wall", (() => { const s = stage(t, cards, K, { heroes: [A(), A()], at: [[18, 5], [10, 5], [20, 5]], setting: EAST, cells: wall(t.bare(), 13) }); return at(s, .1, () => low(1, .1)); })(), "flee"); });
  /* read in seed 54 */
  is("one blow that landed doesn't keep one with a single hit point before an unhurt foe", (() => { const s = alone("Gargoyle"); s.turn(); s.k.memory.attack(s.i, 0, 2); s.k.memory.hurt(0, s.i, 8, null); return s.turn(() => s.hurt(st.hp[s.i] - 1, 0)).intent; })(), "flee");
  group("review 1: how many stand, and whether its blows land", () => { const B7 = "Bandit" /* until N8h an Orc Veteran; since then an orc whose nature is silent stands longer (STANDS), and against one foe to the end */, left = .3;
    const share = n => { for (let q = 90; q > 5; q -= 2) if (at(alone(B7, n), q / 100) === "flee") return q; return 0; }, one = share(1), four = share(4); is("it runs sooner from four than from one", four > one && one > 0, true);
    const hits = works => { for (let q = 90; q > 5; q -= 2) { const s = alone(B7); s.turn(); s.k.memory.attack(s.i, 0, 2); if (works) s.k.memory.hurt(0, s.i, 3, null); if (s.turn(() => s.hurt(st.hp[s.i] - Math.max(1, Math.round(q / 100 * st.mx[s.i])), 0)).intent === "flee") return q; } return 0; }; is("it bears more while its own blows land", hits(true) < hits(false), true); void left; });

  /* 2. "Most creatures, animals too, give up when clearly outmatched, usually by fleeing; only the mindless, the bound and truly fanatical zealots or single-minded creatures never back down" */
  group("review 2: who never backs down", () => { const both = who => [EAST, null].map(setting => { const s = alone(who, 2, { setting }); s.turn(); const x = s.turn(() => s.hurt(Math.floor(.95 * st.mx[s.i]), 0)); return [x.intent, any(x, /YIELD|LEAVE/)]; }), stays = [[null, false], [null, false]];
    for (const who of ["Pusk", "Succubus", "Lich", "Skeletal Champion", "Cultist", "Zealot of Asmodeus", "Mummy Guardian"]) is(`${who}, nearly dead, with a way out and without`, both(who), stays); });
  /* "asking mercy makes sense (humanoids and the like); others flee, or make a last stand when cornered" */
  group("review 2: who asks for mercy", () => { const run = (who, setting) => { const s = alone(who, 2, { setting }); s.turn(); return s.turn(() => s.hurt(Math.floor(.95 * st.mx[s.i]), 0)).intent; };
    is("a dragon and a ghoul run, and cornered they fight", ["River Drake", "Ghoul Soldier"].map(w => [run(w, EAST), run(w, null)]), [["flee", "make a last stand"], ["flee", "make a last stand"]]); is("a kobold and a bandit ask, cornered (until N8h an orc: STANDS)", [K, "Bandit"].map(w => run(w, null)), ["yield", "yield"]);
    is("a written nature's own word still holds: the goblin (as before)", (() => { const s = stage(t, cards, "Goblin Warrior", { heroes: [A()], at: [[15, 5], [20, 5]], friends: ["Goblin Warrior", "Goblin Warrior"], beside: [[20, 7], [20, 3]] }); s.turn(); return s.turn(() => { s.gone(2); s.gone(3); s.hurt(5, 0); }).intent; })(), "yield"); });

  /* 8. "A friend counts as fallen only when the creature saw it fall, saw its body, or was told; a friend merely out of sight is unknown and weighs nothing" */
  group("review 8: a friend out of sight", () => { const three = (x, cells, who = "Wolf") => { const s = stage(t, cards, who, { heroes: [A()], at: [[15, 5], [20, 5]], friends: [who, who], beside: [[x, 5], [x, 8]], setting: EAST, cells }); s.turn(); return s; }, gone = s => s.turn(() => { s.gone(2); s.gone(3); st.hp[s.i] = 6; /* N8b: a quarter of its HP; unhurt it no longer runs for its losses: the owner, "If they are at more than 30% and just don't like the way the fight is going then ehhh" */ }).intent;
    is("two of three die behind a wall: it knows nothing of it", gone(three(10, wall(t.bare(), 13))), null); is("and before its eyes (as before)", gone(three(18, t.bare())), "flee");
    const s = three(10, wall(t.bare(), 13)); is("they stand there all the while: nothing either (as before)", s.turn().intent, null); gone(s); is("it comes to where they lie", s.turn(() => { for (const j of [2, 3]) s.to(j, 19, 2 + 3 * j); }).intent, "flee"); });

  /* 9. "A new intent must still be best at its next turn before it is taken", for all but flee and yield. The centipede: "stops minding the rest until something hurts it" */
  group("review 9: one turn's hurt doesn't turn an intent", () => { const s = stage(t, cards, "Giant Centipede", { heroes: [A(), H()], at: [[6, 5], [5, 6], [5, 5]] }), hurt = () => s.hurt(1, 1); s.turn(); s.turn(() => s.falls(0)); is("at its meal: hurt once, then left alone", [s.turn(hurt).intent, s.turn().intent], ["seize", "seize"]);
    is("hurt two turns running", [s.turn(hurt).intent, s.turn(hurt).intent], ["seize", "bring down"]);
    const g = stage(t, cards, "Skeleton Guard", { heroes: [A(), H()], at: [[15, 5], [20, 12], [5, 5]] }), shot = () => g.k.memory.attack(0, g.i, 1); g.turn(); is("the skeleton, once set off from outside, isn't quiet again after one quiet turn", [g.turn(shot).intent, g.turn().intent, g.turn().intent], ["guard", "guard", "lie in wait"]); });

  /* 5. "A turn that is better than the plain one is not a mistake"; minds.mjs, Loose: "its own mind wins"; Trained: "its band's plan wins over its own leanings"; the ogre's and xulgath's boss: "They obey out of fear". A beside it, B, whom the order names, beside it or four squares off; A has just hurt it */
  const TROLL = "Forest Troll", as = (n, o) => ({ ...card(n), ...o }), TRAINED = as(TROLL, { discipline: "trained", name: "A trained troll" }), DRILLED = as(TROLL, { discipline: "drilled", name: "A drilled troll" }), chief = (o = {}) => as(TROLL, { name: "The chief", level: 9, langs: ["jotun", "goblin", "draconic", "common"], ...o });
  const F = (h, m, o) => field(t, cards, h, m, { mistakes: true, ...o }), made = (f, j) => f.k.will(f.id(j)).mk.run.map((n, k) => n ? T.MISTAKES[k].key : null).filter(Boolean), sting = (f, i, by) => { const n = Math.ceil(st.mx[i] / 4); st.hp[i] -= n; f.k.memory.hurt(i, by, n, null); };
  const told = (who, by, a = [6, 5], b = [5, 6]) => { const f = F([[A(), ...a], [H(), ...b]], [[chief(), 20, 14], [who, 5, 5]]); f.turn(1); f.order(1, { target: f.label(1) }); f.next(); sting(f, f.id(1), by); const x = f.turn(1); return [x.whom, B.HEED[x.how], B.HEED_WHY[x.why] ?? null, made(f, 1)]; };
  group("review 5: a mistake against an order", () => {
    is("Loose: its temper wins; the blow is as good as its own mind's, so no mistake is told", told(TROLL, 0), [0, "ignores", "its temper ran away with it", []]);
    is("Trained: the order wins", told(TRAINED, 0), [1, "follows", null, []]); is("Drilled: the order wins (as before)", told(DRILLED, 0), [1, "follows", null, []]);
    is("Trained, told to do what it would do anyway: its temper takes it nowhere", told(TRAINED, 1, [5, 9], [6, 5])[0], 1);
    is("a Loose one afraid of its boss: the xulgath", (x => [x[0], x[1] !== "ignores", x[3]])(told("Xulgath Warrior", 0)), [1, true, []]);
    /* a true mistake: A stands beside it and is what order and mind both want; B, four squares off, has stung it */
    is("Loose, drawn off from what both order and mind want: ignored, and a mistake", (() => { const f = F([[A(), 6, 5], [H(), 5, 9]], [[chief(), 20, 14], [TROLL, 5, 5]]); f.turn(1); f.order(1, { target: f.label(0) }); f.next(); sting(f, f.id(1), 1); const x = f.turn(1); return [x.whom, B.HEED[x.how], B.HEED_WHY[x.why], made(f, 1)]; })(), [1, "ignores", "its temper ran away with it", ["tunnel"]]);
    is("a leader goes by the order it has just given, stung or not", (() => { const f = F([[A(), 6, 5], [H(), 5, 9]], [[chief(), 5, 5], [TROLL, 6, 7]]); sting(f, f.id(0), 1); const x = f.turn(0); return [x.whom, f.label(x.whom) === x.order?.target, made(f, 0)]; })()?.slice(1), [true, []]); });

  /* 6. "The wrong save, because it has not yet seen that hero resist" */
  group("review 6: the wrong save", () => { const who = "Fire Scamp", k = T.MISTAKES.findIndex(m => m.key === "blind"), go = (seen, more = {}) => { const s = stage(t, cards, who, { mistakes: true, heroes: [A(), H()], at: [[9, 5], [5, 13], [5, 5]], ...more }); s.turn(); return s.turn(() => { for (const j of seen) s.k.memory.saved(s.i, j, "Daze"); }) && M.CAUSES.unseen(s.i, s.k.will(s.i), s.k.will(s.i).mk); };
    is("the cause: the nearest it hasn't seen resist; the next; nobody", [go([]), go([0]), go([0, 1])], [0, 1, -1]);
    is("an ordinary limit", T.MISTAKES[k].most <= 3, true); is("not one who reads its foes", ["Druid Initiate", "Grave Robber"].map(n => M.givenTo(card(n)).includes(k)), [false, false]);
    /* "picks by what it can see (armour, robes) instead": the mailed one is slow on his feet, the one in leather quick: Thunderstrike asks for Reflex. The nearer is the one in leather */
    const picks = (a, b) => { const s = stage(t, cards, "Druid Initiate", { mistakes: true, heroes: [{ ...A(), wears: a }, { ...H(), wears: b }], at: [[13, 5], [5, 14], [5, 5]] }); s.turn(); for (let q = 0; q < st.pn; q++) if (st.pk[q] === engine.DO.AREA) return st.pb[q]; return -1; }; is("Reflex: at mail, not at leather, whichever comes first", [picks("leather", "mail"), picks("mail", "leather")], [1, 0]); });

  /* 7. One table of who wins, and each pair */
  group("review 7: the order of say", () => { const { SAY, SAY_WHY, over } = T; is("a row for each Discipline and one for fear, each rung with its sentence", [Object.keys(SAY ?? {}), Object.values(SAY ?? {}).flat().every(k => SAY_WHY[k]?.length > 20)], [["none", "pack", "loose", "feared", "trained", "drilled"], true]);
    is("mistake over order: only Loose", ["loose", "feared", "trained", "drilled"].map(r => over(r, "temper", "order")), [true, false, false, false]); is("order over morale: only Drilled", ["loose", "feared", "trained", "drilled"].map(r => over(r, "order", "morale")), [false, false, false, true]); is("intent over mistake: everyone", Object.keys(SAY).every(r => over(r, "about", "temper")), true); });
  group("review 7: morale against order, the call back against a flight", () => { const run = (who, o, share, more) => { const f = F([[A(), 18, 5], [H(), 3, 3]], [[chief(), 20, 12], [who, 20, 5]], { setting: EAST, mistakes: false }); f.turn(1); f.mem(1).standing = { goal: { r: st.round, o }, jobs: {} }; f.next(); st.hp[f.id(1)] = Math.max(1, Math.floor(share * st.mx[f.id(1)])); more?.(f); const x = f.turn(1); return [x.leaves, B.HEED[x.how], B.HEED_WHY[x.why] ?? null]; }, on = f => ({ part: "objective", target: "E1" }), back = { part: "fallBack" };
    is("nearly dead under an order: Loose and Trained go, Drilled stays (as before)", [TROLL, TRAINED, DRILLED].map(w => run(w, on(), .05)[0]), [true, true, false]); /* N8c: her 30% holds for the call as well; before, the Trained and the Drilled went unhurt */ is("called back unhurt: nobody goes; at a quarter of their health all do", [1, .25].map(p => [TROLL, TRAINED, DRILLED].map(w => run(w, back, p)[0])), [[false, false, false], [true, true, true]]);
    is("one who would run anyway runs, called or not", run(TROLL, back, .05), [true, "follows", null]); is("a fanatic: \"never back down\", called or not", run(as("Pusk", { langs: ["jotun"] }), back, .05), [false, "ignores", "it never gives ground"]);
    is("one who is running already runs on", (() => { const f = F([[A(), 13, 5], [H(), 3, 3]], [[chief(), 20, 12], [TRAINED, 5, 5]], { setting: EAST, mistakes: false }); f.turn(1); for (const q of EAST.exit.at) f.k.will(f.id(1)).exits.add(q); f.next(); st.hp[f.id(1)] = 3; const a = f.k.will(f.id(1)); f.turn(1); const one = a.word; f.mem(1).standing = { goal: { r: st.round, o: back }, jobs: {} }; f.next(); const x = f.turn(1); return [one, a.word, B.HEED[x.how]]; })(), ["flee", "flee", "agrees"]); });
  group("review 7: a mistake against an intent", () => { const s = stage(t, cards, "Skeleton Guard", { mistakes: true, heroes: [A(), H()], at: [[7, 5], [5, 9], [5, 5]] }); s.turn(); const x = s.turn(() => s.hurt(1, 1)); is("on guard it makes none (as before)", [x.intent, s.k.will(s.i).mk.run.some(n => n)], ["guard", false]); });

  /* 10. The leader's fall: "only by seeing it or its body or being told" */
  group("review 10: who knows that the leader fell", () => { const go = (langs = ["jotun"]) => { const f = F([[A(), 6, 5], [H(), 18, 12]], [[chief({ discipline: "loose" }), 9, 5], [as(TROLL, { langs }), 10, 8], [as(TROLL, { langs }), 16, 7]], { cells: wall(t.bare(), 13), mistakes: false }); for (const j of [1, 2]) f.mem(j).standing = { goal: { r: 1, o: { part: "objective", target: f.label(1) } }, jobs: {} }; f.dies(f.id(0)); return f; };
    const f = go(); st.turns++; f.k.memory.turn(f.id(2)); is("one saw it, one stands behind a wall: the first drops the order, the other holds to it", [1, 2].map(j => !!f.mem(j).standing.goal), [false, true]); is("and its packet still names him", (p => [p.band?.leader === f.label(f.id(0)), !!p.bandNow])(f.k.packet(f.id(2))), [true, false]);
    f.to(f.id(1), 16, 9); st.turns++; f.k.memory.turn(f.id(1)); is("the first comes round and tells it", !!f.mem(2).standing.goal, false);
    const d = go(); d.set.cards[d.id(1)].langs = ["aklo"]; d.to(d.id(1), 16, 9); st.turns++; d.k.memory.turn(d.id(1)); is("in a tongue it doesn't know: nothing", !!d.mem(2).standing.goal, true); });
}
export function reviewData({ is, group }, cards, by, { playRange, lineups, playFight, replay, run }) {
  const all = lineups.settingsFrom("all");
  /* out of real fights behind the watchman: no mistake told that was the better turn; no temper off an order for the Trained; the wrong save never at one it saw resist; the fanatic and the bound never flee nor yield */
  group("review: in real fights", () => { const k = P.knowing(brains.think, { guard: true, natures: true, mistakes: true, bands: true }), E = V.E, n = { broke: 0, better: 0, trained: 0, seen: 0, firm: 0, beg: 0 }, met = new Set(), firm = new Set(["mindless", "bound", "fanatic"]);
    for (let s = 1; s <= 2500; s++) { const set = I.natured(lineups.setUp(s, cards, by, null, all)); let r; try { r = playFight(set, { think: k.think, memory: k.memory, log: { begin() {}, over() {}, note(e, i, a, b) { const c = set.cards[i];
      if (e === E.MISTAKE && (b === 1 || b === 2)) { const m = k.will(i).mk, w = T.MISTAKES[a]; met.add(w.key); if (w.price !== "safety" && m.cost < 0) n.better++; if (w.key === "blind" && m.shrugs.some(h => h[0] === m.t)) n.seen++; }
      if (e === E.HEED && a === 0 && b === 3) { met.add("temper"); if (c.discipline !== "loose") n.trained++; }
      if (!c?.nature && (e === E.YIELD || e === E.MORALE)) { const row = I.moraleOf(c); if (firm.has(row.kind)) n.firm++; if (e === E.YIELD && !T.ASKS?.(c)) n.beg++; } } } }); } catch { n.broke++; continue; } if (r.broke) n.broke++; }
    is("none stopped, no better turn told as a mistake, no Trained off its order by temper, no wrong save at one seen to resist, no fanatic or bound one giving up, none begging that has no call to", n, { broke: 0, better: 0, trained: 0, seen: 0, firm: 0, beg: 0 }); is("temper off an order, and the wrong save, were met", [met.has("temper"), met.has("blind")], [true, true]); });
}
