/* The tests of the named mistakes (--mistakes, step N6). For each: a picture in which its cause is seen and it shows, one in which the cause is not there and it doesn't, and one of a creature that hasn't got it. The sentence each came from stands beside it. test.mjs runs them on real stat blocks in made-up situations
   (`stage` in intent.test.mjs: heroes first, then the creature in question, then its friends; a square is 5 feet). */
import { createHash } from "node:crypto";
import * as engine from "./engine.mjs";
import * as brains from "./brains.mjs";
import * as P from "./packet.mjs";
import * as T from "./brain.table.mjs";
import * as V from "./events.mjs";
import { INTENT } from "./intents.mjs";
import { stage } from "./intent.test.mjs";
const { st } = engine, I = await import("./intent.mjs"), M = await import("./mistakes.mjs").catch(() => ({})), Z = await import("./errscore.mjs").catch(() => ({}));
const NATURES_BEFORE = ["6af951db9718940c", "8b6d8fa33b9ee9da"];   /* both made anew at N9e on purpose (fight or flight: one in so many of the badly frightened charges), as at N9b (people who are no fighters, mercy with the door open, a post under fire: 10 of these 200 seeds play otherwise, each with people in it), 7381494962e5fcbd, e5e3baea1344a4e7 until then; both made anew at N8i on purpose (fear with a ranged Strike, the door, shouts, hunters that leave, swarms, pounces: all under --natures), b0f0b132983ea2c9, a2e06a83c0693801 until then; the first made anew at N8h (STANDS, on purpose), a6d8af620e0ef2a1 until then; both made anew at N8g: fear, own wounds and the hurt mindless one change --natures on purpose; until then 53dbd02fe69a353e, 1463511fc39909dc; the second made anew at N8e: one that comes back weighs what it finds (seed 344, the only one of 2,000 that plays otherwise; until then c89af16d88ed586e). The sums of 200 seeds with --natures and no mistakes. Made anew at N8b, which moved when they run on purpose (the owner: "If they are at more than 30% and just don't like the way the fight is going then ehhh") and counts it; until then they were N7b's (e4ca56a9c3c943cb, 14f26d366984e206), which changed morale on purpose; until then they were N5's (af2b17ee8e8c1926, 33fb7c1d64281450) */

export function mistakeTests(t, cards) {
  const { is, group, hero } = t, A = () => hero("A", "front-liner"), B = () => hero("B", "skirmisher"), at_ = k => T.MISTAKES.findIndex(m => m.key === k), card = n => cards.find(c => c.name === n);
  const go = (who, at, friends = [], o = {}) => { const heroes = o.heroes ?? [A(), B()]; return stage(t, cards, who, { mistakes: true, heroes, at: at.slice(0, heroes.length + 1), friends, beside: at.slice(heroes.length + 1), ...o }); };
  /* whom its first blow or power goes to; and which mistake it is */
  const whom = x => { const s = x.steps.find(q => / \d+$/.test(q)); return s ? Number(/\d+$/.exec(s)[0]) : -1; }, made = s => s.k.will(s.i).mk.run.map((n, k) => n ? T.MISTAKES[k].key : null).filter(Boolean), both = (s, x) => [whom(x), made(s)], low = v => { st.hp[v] = 2; };

  /* "tunnel vision when it was just hurt by its foe and its temper is wild or proud": A beside it, B four squares off */
  group("mistake: tunnel vision", () => { const at = [[7, 5], [5, 9], [5, 5]], stung = (who, by = 1) => { const s = go(who, at); s.turn(); return both(s, s.turn(() => { if (by !== null) s.hurt(Math.ceil(st.mx[s.i] / 4), by); })); };
    is("B hurts the wolf: it leaves A and goes for B", stung("Forest Troll"), [1, ["tunnel"]]);
    is("nobody has hurt it: the one before it", stung("Forest Troll", null), [0, []]);
    is("the one before it hurt it: nothing to see", stung("Forest Troll", 0), [0, []]);
    is("one with a cool head", stung("Kobold Warrior")[1], []); is("the mindless", (s => { s.turn(); return whom(s.turn(() => s.hurt(5, 1))); })(go("Zombie Shambler", at)), 0);
    /* "Mind is the moves it owns and the mistakes it makes": the ten too */
    is("the dire wolf", stung("Dire Wolf"), [1, ["tunnel"]]); });

  /* "overreach when its foe is nearly down": A beside it and fresh; B nearly down four squares off, with C next to B */
  group("mistake: overreach", () => { const h = () => [A(), B(), hero("C", "front-liner")], at = [[7, 5], [5, 9], [6, 10], [5, 5]], run = (who, f) => { const s = go(who, at, [], { heroes: h() }); s.turn(); return both(s, s.turn(() => f?.(s))); };
    is("B is nearly down among the others: it runs in", run("Forest Troll", () => low(1)), [1, ["overreach"]]);
    is("B is fresh", run("Forest Troll"), [0, []]);
    is("nearly down, but nobody stands by: that is no overreaching", run("Forest Troll", s => { low(1); s.to(2, 20, 14); })[1], []);
    is("a drilled soldier doesn't", run("Hobgoblin Soldier", () => low(1))[1], []); });

  /* "chasing a foe that runs (Loose discipline and below)": both beside it as its turn ends, then A goes six squares */
  group("mistake: chasing", () => { const at = [[6, 5], [5, 6], [5, 5]], run = (who, away) => { const s = go(who, at); s.turn(); return both(s, s.turn(() => { s.k.memory.turn(0); if (away) s.to(0, 11, 5); })); };
    is("the one who ran, though the other stands beside it", run("Wolf", true), [0, ["chase"]]);
    is("nobody runs", run("Wolf", false)[1], []); is("soldiers under orders let him go", run("Hobgoblin Soldier", true)[1], []); is("a tactician too", run("Grave Robber", true)[1], []);
    const s = go("Wolf", [[11, 5], [5, 6], [5, 5]]); s.turn(); is("one who was never beside it hasn't run from it", s.turn(() => { s.k.memory.turn(0); s.to(0, 14, 5); }) && made(s), []); });

  /* "bunching up when the band has no leader": two friends round A, B free and nearer */
  group("mistake: bunching up", () => { const K = "Forest Troll", boss = cards.find(c => c.level > 5 && c.level < 9 && c.discipline === "loose" && c.side === 1).name, at = [[13, 5], [5, 9], [5, 5], [14, 5], [13, 6]], run = (who, friends, more = []) => { const s = go(who, [...at, ...more], friends); return both(s, s.turn()); };
    is("into the crowd, past the one who stands nearer and free", run(K, [K, K]), [0, ["bunch"]]);
    is("one friend there is no crowd", run(K, [K]), [1, []]);
    is("with someone to look to it goes for its own", run(K, [K, K, boss], [[20, 12]]), [1, []]);
    is("the trained keep apart", run("Grave Robber", ["Grave Robber", "Grave Robber"])[1], []); });

  /* the ogre: "It Strikes someone who has fallen while another foe stands within its reach. Cause: It enjoys it" */
  group("mistake: cruelty", () => { const at = [[7, 5], [5, 10], [5, 5]], run = who => { const s = go(who, at); s.turn(); return both(s, s.turn(() => s.falls(0))); };
    is("one lies at its feet, nobody who stung it is near", run("Ogre Warrior"), [0, ["gloat"]]); is("stung by one in its reach: it has other things to do", (s => { s.turn(); return both(s, s.turn(() => { s.falls(0); s.hurt(8, 1); })); })(go("Ogre Warrior", [[7, 5], [5, 7], [5, 5]])), [1, []]); is("a troll has no such habit", run("Forest Troll"), [1, []]);
    /* with another right beside it a good blow is lost by it: a close call, so of forty fights in some it does and in some it doesn't */
    const n = Array.from({ length: 40 }, (_, k) => { const s = go("Ogre Warrior", [[7, 5], [5, 7], [5, 5]]); s.turn(); st.seed = k + 1; s.turn(() => s.falls(0)); return made(s).length; }).reduce((a, b) => a + b, 0); is("another stands within its reach", n > 8 && n < 32, true); });

  /* the swampseer: "It tries to frighten the one who has already shrugged it off. Cause: Pride" */
  group("mistake: pride", () => { const at = [[9, 5], [5, 10], [5, 5]], run = (who, name) => { const s = go(who, at); s.turn(); const x = s.turn(() => { if (name) s.k.memory.saved(s.i, 0, name); }); return [x.steps[0], made(s)]; };
    is("the same once more, at that one", run("Raktavarna", "Command"), ["Command", ["pride"]]); is("N7b: the swampseer croaks in its nature's order, and going at him again would be the better turn by its own reckoning: no mistake, and none is told", run("Boggard Swampseer", "Fear"), ["Terrifying Croak", []]); is("nobody shrugged anything off", run("Boggard Swampseer", null)[1], []); is("one without that pride", run("Druid Initiate", "Thunderstrike")[1], []); });

  /* "the wrong save, because it has not yet seen that hero resist": all it throws at A, strong in body */
  group("mistake: the wrong save", () => { const strong = k => () => { const h = A(); return { ...h, saves: { fortitude: 1, reflex: 1, will: 1, [k]: 9 } }; }, at = [[9, 5], [5, 5]], run = (who, save, before) => { const s = go(who, at, [], { heroes: [strong(save)()] }), had = V.E, list = []; s.k.will(s.i).mk.told = -1; const mk = s.k.will(s.i).mk; if (before) mk.shrugs.push([0, "Thunderstrike", 1]); s.turn(); const plan = s.k.will(s.i).mk.told === st.turns; mk.told = -1; for (const [k, how, words] of M.judged(s.i, mk)) if (k === at_("blind")) list.push(how, /best at just that/.test(words ?? "")); return [plan, list]; }, who = "Water Scamp" /* N7b: a simple mind; the cunning read their foes (review.test.mjs). Its Acid Grip asks for Reflex */;
    is("he is best at just that; at something else", [run(who, "reflex", false), run(who, "will", false)], [[true, [1, true]], [true, [0, false]]]);
    is("once it has seen him resist it is no longer ignorance", run(who, "reflex", true), [false, []]); is("a tactician doesn't make it", M.givenTo(card("Grave Robber")).includes(at_("blind")), false); });

  /* "Mind is the moves it owns and the mistakes it makes" */
  group("who errs", () => { const n = f => [...new Set(cards.filter(f).map(c => M.givenTo(c).length))]; is("the mindless and what was made: never", n(c => c.mind === "mindless" || c.construct), [0]); is("a tactician has few, a drilled one none", [Math.max(...n(c => c.mind === "tactician")), M.givenTo({ ...card("Grave Robber"), discipline: "drilled" }).length], [3, 0]); is("all who are cunning or simple have some", n(c => (c.mind === "cunning" || c.mind === "simple") && !c.construct).includes(0), false); });
  group("the table of mistakes", () => { is("each has a cause that can be looked for, words, a pull for each Mind that has it, and a band that is neither never nor always, with a reason", T.MISTAKES.filter(m => !M.CAUSES[m.cause] || !m.looks || !m.why || !m.lasts || m.minds.some(k => !(m.pull[k] > 0)) || !(m.band[0] > 0 && m.band[1] < 1 && m.band[0] < m.band[1]) || !m.band_).map(m => m.key), []); });
  group("a mistake lasts so long and no longer", () => { const s = go("Forest Troll", [[7, 5], [5, 9], [5, 5]]); s.turn(); const one = () => s.turn(() => s.hurt(20, 1)); is("three turns of being stung: two of rage, then it comes to itself", [one(), one(), one()].map(() => 0) && s.k.will(s.i).mk.run[at_("tunnel")], 0);
    const q = go("Forest Troll", [[7, 5], [5, 9], [5, 5]]); q.turn(); q.turn(() => q.hurt(40, 1)); is("asked again in the same turn it stays with it", whom(q.again()), 1); });
  group("at bay, or with someone in its grip, it doesn't err", () => { const s = go("Forest Troll", [[7, 5], [5, 9], [5, 5]]); s.turn(); is("a last stand", (s.k.will(s.i).intent = INTENT.STAND, s.turn(() => s.hurt(20, 1)), made(s)), []); const d = go("Dire Wolf", [[7, 5], [5, 9], [5, 5]]); d.turn(); is("the wolf keeps its hold", d.turn(() => { d.hold(0); d.hurt(12, 1); }) && made(d), []); });
  group("how often each shows", () => { const e = Z.makeErrs(), set = { cards: [A(), card("Wolf")], threat: "low" }; e.log.begin(set); for (const how of [0, 1, 2, 3]) e.log.note(V.E.MISTAKE, 1, 0, how); e.log.over({ won: "heroes", rounds: 3, fell: 0 }); is("chances, shown, by a die", e.out.mistakes.tunnel.animal, { n: 4, shown: 2, dice: 2 }); is("never and always are faults", [[40, 0], [40, 40], [40, 2], [40, 12], [40, 39], [9, 3]].map(([n, shown]) => Z.verdict({ n, shown }, [.1, .6])), ["NEVER", "ALWAYS", "BELOW", "inside", "ABOVE", "too few to say"]); });
}
export function mistakeData({ is, group }, cards, by, { playRange, lineups, playFight, replay, run }) {
  const all = lineups.settingsFrom("all"), on = { packet: true, natures: true, settings: all };
  group("without --mistakes nothing has moved", () => { is("the sums of --natures before it", [{}, { partyPlan: true }].map(o => createHash("sha256").update(JSON.stringify(playRange({ from: 1, n: 200, cards, by, check: false, ...on, ...o }))).digest("hex").slice(0, 16)), NATURES_BEFORE); });
  group("2 and 4 processes, with mistakes", () => { const go = n => run("--fights", "600", "--procs", String(n), "--settings", "all", "--packet", "--natures", "--mistakes", "--sums"), x = go(2), o = JSON.parse(x); is("the same sums, no referee stop, each mistake with its band", [x === go(4), o.refereeBreaks, Object.keys(o.mistakes)], [true, {}, T.MISTAKES.map(m => m.name)]); });
  group("--mistakes asks for --natures", () => { let why = ""; try { playRange({ from: 1, n: 1, cards, by, packet: true, mistakes: true }); } catch (e) { why = e.message; } is("and says so", /needs natures/.test(why), true); });
  /* never-events: behind the watchman (a mind that read what it can't know, or tried what the rules forbid, stops the fight), every mistake at least once; nobody strikes its own side; nobody errs who hasn't got it, and nobody twice in a turn */
  group("mistakes in real fights", () => { const k = P.knowing(brains.think, { guard: true, natures: true, mistakes: true }), met = new Set(); let broke = 0, own = 0, odd = 0, twice = 0; for (let s = 1; s <= 2500; s++) { const set = I.natured(lineups.setUp(s, cards, by, null, all)); let n = 0, r; try { r = playFight(set, { think: k.think, memory: k.memory, log: { begin() {}, over() {}, note(e, i, a, b) { if (e === V.E.TURN) n = 0; if (e === V.E.AIM && !!set.cards[i].role === !!set.cards[a].role) own++; if (e === V.E.MISTAKE) { if (!M.givenTo(set.cards[i]).includes(a)) odd++; if (b === 1 || b === 2) { met.add(T.MISTAKES[a].key); if (T.MISTAKES[a].key !== "blind" && ++n > 1) twice++; } } } } }); } catch { broke++; continue; } if (r.broke) broke++; }
    is("none stopped, none at its own side, none by one who hasn't got it, none two in a turn", [broke, own, odd, twice], [0, 0, 0, 0]); is("the common ones all met", ["tunnel", "chase", "bunch", "blind", "overreach"].every(x => met.has(x)), true); });
  /* "Mistakes are allowed behaviour: the score never counts them as waste" */
  group("the play score excuses them", () => { const go = mistakes => { const s = playRange({ from: 1, n: 1500, cards, by, check: false, ...on, mistakes }).score.minds.animal; return 1000 * (s.never.beyond ?? 0) / s.turns; }, a = go(false), b = go(true); is("no more tactics beyond an animal than without them (for 1,000 turns)", b <= a + 3, true); });
  group("the replay tells of mistakes", () => { const t = [10, 69].map(s => replay("--seed", `${s}`, "--settings", "all", "--packet", "--natures", "--mistakes")).join("\n"); /* seed 1 until N8g; frightened creatures err less. The Rogue until critical hits doubled the dice: other dice, another hero */ is("which, at whom and why", [/'s mistake, chasing: Rogue \(E4\), because that one stood beside it and has run\./.test(t), /'s mistake, tunnel vision: Wizard \(E3\), because that one has just hurt it\./.test(t)], [true, true]); });
}
