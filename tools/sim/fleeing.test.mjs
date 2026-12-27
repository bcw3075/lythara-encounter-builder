/* The tests of FLEEING (step N8b), each expected answer read out of the owner's sentences before the code was there. She was asked whether a monster that runs away should be able to come back or fetch help:
     "Yes, that is the risk of letting them get away. It's really a case by case basis though."
     "As for making the fight easier if they run, that does depend on when they choose to run. If they are down to 15% or less health and the party is obviously going to win then that's a win, and there is no reason to continue. If they are at more than 30% and just don't like the way the fight is going then ehhh.. But if they are running for help that's totally different."
   test.mjs runs them on real stat blocks in made-up situations (`stage` in intent.test.mjs: heroes first, then the creature in question, then its friends; the way out is the map's east edge, column 23; `field` in bands.test.mjs: a whole side). */
import * as engine from "./engine.mjs";
import * as brains from "./brains.mjs";
import * as P from "./packet.mjs";
import * as T from "./brain.table.mjs";
import * as V from "./events.mjs";
import * as L from "./lineup.mjs";
import fs from "node:fs";
import { structOf } from "./natures/all.mjs";
import { STRUCT } from "./natures/first-ten.struct.mjs";
import { stage } from "./intent.test.mjs";
import { field } from "./bands.test.mjs";
import { W } from "./maps.mjs";
const { st } = engine, I = await import("./intent.mjs"), PL = await import("./plan.mjs"), HT = await import("./hero.table.mjs"), F = await import("./fleescore.mjs").catch(() => ({})), edge = Array.from({ length: 16 }, (_, y) => y * W + 23), EAST = { exit: { sides: ["east"], at: edge } }, helped = who => ({ ...EAST, help: { side: "east", at: edge, who } });

export function fleeTests(t, cards) {
  const { is, group, hero } = t, A = (o = {}) => hero("A", "front-liner", o), any = (s, re) => s.steps.some(x => re.test(x)), rest = [[20, 8], [20, 2], [20, 11], [20, 13]], K = "Kobold Warrior", tough = n => ({ ...cards.find(c => c.name === n), hp: 40 });
  const heroes = n => ({ heroes: Array.from({ length: n }, () => A()), at: [...[[15, 5], [15, 7], [15, 3], [15, 9]].slice(0, n), [20, 5]] });
  /* the creature with `mates` and so many heroes: its first turn, then so many friends gone and this share of its HP LEFT, and its next turn */
  const go = (who, mates = 0, foes = 2, o = {}) => stage(t, who.name ? [{ ...who }, ...cards.filter(c => c.name !== who.name)] : cards, who.name ?? who, { ...heroes(foes), friends: Array(mates).fill(who.name ?? who), beside: rest.slice(0, mates), setting: EAST, ...o });
  const left = (s, down, part, more) => { s.turn(); return s.turn(() => { for (let j = 0; j < down; j++) s.gone(s.i + 1 + j); more?.(s); if (part < 1) s.hurt(st.hp[s.i] - Math.max(1, Math.floor(part * st.mx[s.i])), 0); }).intent; }, KOB = tough(K), WOLF = tough("Wolf");

  /* "15% or less health"; "more than 30%": her two numbers stand in the table once */
  group("fleeing: the owner's two numbers", () => is("fifteen and thirty", [T.FLIGHT?.late, T.FLIGHT?.never], [.15, .3]));
  /* "If they are down to 15% or less health and the party is obviously going to win then that's a win" */
  group("fleeing: 15% or less, and the party is winning", () => {
    is("a kobold at 15% with one friend and four foes; a wolf the same; at 10%", [left(go(KOB, 1, 4), 0, .15), left(go(WOLF, 1, 4), 0, .15), left(go(KOB, 1, 4), 0, .1)], ["flee", "flee", "flee"]);
    is("at 10%, but it isn't lost: four friends against one; its one foe nearly down", [left(go(KOB, 4, 1), 0, .1), left(go(KOB, 1, 1), 0, .1, () => { st.hp[0] = 2; })], [null, null]); });
  /* "If they are at more than 30% and just don't like the way the fight is going then ehhh": it stays */
  group("fleeing: over 30% it doesn't leave because the fight goes badly", () => {
    is("a kobold at 40%, alone of five, before four; at 31%", [left(go(KOB, 4, 4), 4, .4), left(go(KOB, 4, 4), 4, .325)], [null, null]);
    is("a wolf at half, three of four of its pack gone; at 40%, alone from the start", [left(go(WOLF, 3, 4), 3, .5), left(go(WOLF, 0, 4), 0, .4)], [null, null]); });
  /* between the two: "only with strong further cause (alone, leader down, nothing works, side mostly gone)" */
  group("fleeing: between 15 and 30%", () => {
    is("at 25% with a friend beside it: it stays; its friends gone: it goes", [left(go(KOB, 3, 4), 0, .25), left(go(KOB, 3, 4), 3, .25)], [null, "flee"]);
    is("a wolf the same", [left(go(WOLF, 3, 4), 0, .25), left(go(WOLF, 3, 4), 3, .25)], [null, "flee"]); });
  /* "Yielding follows the same lateness" */
  group("fleeing: no way out, the same lateness for yielding", () => { const shut = { setting: null }; is("the last of four at 40%; at 10%", [left(go(KOB, 3, 4, shut), 3, .4), left(go(KOB, 3, 4, shut), 3, .1)], [null, "yield"]); });

  /* THE TEN: what their own words say earlier they keep; "badly hurt" and the rest is hers */
  group("fleeing: a nature's own earlier word still wins", () => {
    is("each of the ten says which that is, or none", Object.fromEntries(Object.entries(STRUCT).filter(([, n]) => n.givesUp.early).map(([k, n]) => [k, n.givesUp.early])), { "Dire Wolf": ["half its side"], Python: ["its prize"], "Goblin Warrior": ["half its side"], "Ogre Warrior": ["its leader"], "Boggard Swampseer": ["half its side"] });
    /* "when half the side is down: brave while they are many, gone when they are few" */
    is("a goblin unhurt, half of them down", left(go("Goblin Warrior", 3, 2), 2, 1), "flee");
    /* "when badly hurt, or when half the side is down" */
    is("a dire wolf at 80% with half the pack down; at 40% with one of four down; at 14%", [left(go("Dire Wolf", 3, 4), 2, .8), left(go("Dire Wolf", 3, 4), 1, .4), left(go("Dire Wolf", 1, 4), 0, .14)], ["flee", "seize", "flee"]);
    /* "when badly hurt and most of the others are down; not before" */
    is("a xulgath at 10% with the others up; with most of them down; at 40% with most of them down", [left(go("Xulgath Warrior", 3, 4), 0, .1), left(go("Xulgath Warrior", 3, 4), 3, .1), left(go("Xulgath Warrior", 3, 4), 3, .4)], ["bring down", "flee", "bring down"]);
    /* "on an order ...; alone, when badly hurt" */
    is("a soldier at 10% beside another; alone; alone at 40%", [left(go("Hobgoblin Soldier", 1, 4), 0, .1), left(go("Hobgoblin Soldier", 1, 4), 1, .1), left(go("Hobgoblin Soldier", 1, 4), 1, .4)], ["bring down", "flee", "bring down"]);
    is("the zombie never", left(go("Zombie Shambler", 0, 4), 0, .1), "bring down"); });
  /* the ladder's ends keep their meaning: "at the first hard blow" for a creature whose nature says so */
  group("fleeing: the ends of the ladder", () => { const N = "Giant Centipede", d = JSON.parse(fs.readFileSync(new URL("natures/all/giant-centipede.json", import.meta.url), "utf8")), c = cards.find(c => c.name === N), run = (rung, part) => { const q = structuredClone(d); q.plays.givesUp.is = rung; const card = { ...c, name: "A creature", hp: 40, mind: "animal", nature: structOf(q, c) }, s = stage(t, [card, ...cards], card.name, { ...heroes(2), setting: EAST }); s.turn(); return s.turn(() => s.hurt(40 - Math.round(40 * part), 0)).intent === "flee"; };
    is("the first hard blow: off at 55%; badly hurt: not then, but at 15%; never: not at 5%", [run("at the first hard blow", .55), run("when badly hurt", .55), run("when badly hurt", .15), run("never", .05)], [true, false, true, false]);
    is("\"when the fight turns\" is not liking how it goes: hers, so not at 55%", run("when the fight turns", .55), false); });

  /* RUNNING FOR HELP: "if they are running for help that's totally different" */
  const G = "Goblin Warrior", HOB = "Hobgoblin Soldier", TROLL = "Forest Troll", as = (n, o) => ({ ...cards.find(c => c.name === n), ...o });
  group("fetching: a goblin runs for the others while it is still whole", () => { const with_ = helped([5]), o = { ...heroes(3), friends: [G, G], beside: rest.slice(0, 2), setting: with_ };
    const s = go(G, 3, 3, { setting: helped([6]) }); s.turn(); const x = s.turn(() => s.gone(4)); is("one of three is down and more foes stand: it runs for help, unhurt", [x.intent, x.why, any(x, /LEAVE|^to 2/)], ["run for help", "the fight is turning against them", true]);
    const q = go(G, 3, 3, { setting: helped([6]) }); q.turn(); is("nobody down yet and not a scratch: no", q.turn().intent, "bring down");
    const n = go(G, 2, 3); n.turn(); const y = n.turn(() => n.gone(4)); is("with nobody out there it stays by its plain morale, and says so", [y.intent, n.k.will(n.i).nobody], ["bring down", 1]);
    const r = go(G, 3, 3, { setting: helped([6]) }); r.turn(); r.turn(() => r.gone(4)); is("held to: it keeps running though it is struck", r.turn(() => { r.to(r.i, 18, 5); r.hurt(1, 0); }).intent, "run for help"); });
  /* one who only goes when its own words say: "alone, when badly hurt, back to the nearest other soldiers" */
  group("fetching: the soldier goes to the others only when its own words say so", () => { const s = go(HOB, 2, 4, { setting: helped([6]) }); s.turn(); is("alone, half hurt: no; nearly dead: it goes", [s.turn(() => { s.gone(5); s.hurt(8, 0); }).intent, s.turn(() => s.hurt(9, 0)).intent], ["bring down", "flee"]); });
  /* a sentry: "at once for a sentry kind" */
  group("fetching: a sentry goes at once", () => { const s = go("Kobold Scout", 2, 2, { setting: helped([5]) }), x = s.turn(); is("its first turn", [s.k.will(s.i).word, s.k.will(s.i).why, any(x, /LEAVE|^to 2/)], ["run for help", "it is the one who gives the alarm", true]); });
  /* a leader who knows when a fight is lost sends one of its own */
  group("fetching: a leader sends one of its own", () => { const chief = as(TROLL, { name: "The chief", level: 9, mind: "cunning", langs: ["jotun"] }), T1 = as(TROLL, { discipline: "trained", name: "A trained troll", langs: ["jotun"] }), f = (setting, m = 4) => field(t, cards, [[A(), 6, 5], [A(), 6, 7], [A(), 6, 9], [A(), 6, 11]], [[chief, 10, 5], [T1, 11, 8], [T1, 18, 6], [T1, 12, 11], [T1, 20, 13]].slice(0, m), { setting });
    const a = f(helped([8]), 5); a.turn(0); a.next(); a.dies(5); a.turn(0); is("one is down and the foes are as many: the one nearest the way out is told", a.k.band().mem.map(m => m?.sent ? 1 : 0).filter((_, k) => k > 3), [0, 0, 1, 0]);
    const x = a.turn(2); is("and it goes", [a.k.will(a.id(2)).word, x.at[0] > 18], ["run for help", true]);
    const b = f(EAST); b.turn(0); b.next(); b.dies(5); b.turn(0); is("nobody to fetch: nobody is sent", b.k.band().mem.some(m => m?.sent), false); });

  /* THE RESERVE, in whole fights with minds laid by hand. Monsters 2, 3 on the map, 4 and 5 off it. 2 leaves in round 1 by the edge it stands on */
  const run = ({ after = () => null, who = [4, 5], help = true, think = () => {}, hp = 60, rounds = 9, at = [[2, 5], [2, 9], [23, 5], [12, 9], [12, 3], [13, 3]] } = {}) => { const list = [A({ hp: 90 }), A({ hp: 90 }), ...Array.from({ length: at.length - 2 }, () => as(K, { hp }))], events = [], ON = new Proxy({ leaves: i => after(i) }, { get: (o, k) => o[k] ?? (() => null) }), set = { ...t.field(list, at), setting: { exit: EAST.exit, guard: null, gap: null, start: "alert", ...(help ? { help: { side: "east", at: edge, who } } : {}) } };
    const r = engine.playFight(set, { rounds, memory: ON, think: i => { if (i === 2 && !engine.st.away[2] && st.round === 1) engine.put(engine.DO.LEAVE, 0, 0); else think(i); }, log: { begin() {}, over() {}, note(e, a, b, c) { events.push([e, a, b, c, st.round]); } } }); return { r, events, of: e => events.filter(x => x[0] === e) }; };
  group("the reserve: off the map until somebody comes for it", () => { const E = V.E, none = run(), some = run({ after: () => ({ how: "fetches", rounds: 3, help: true, back: true }) }), lost = run({ after: () => null });
    is("nobody comes for them: they never arrive, and the referee is content", [none.r.broke, none.of(E.BACK).length, none.of(E.ABSENT).map(x => x[1])], [null, 0, [4, 5]]);
    is("the runner gets off in round 1: three rounds later they are there, with it", [some.r.broke, some.of(E.BACK).map(x => [x[1], x[4]])], [null, [[4, 4], [5, 4], [2, 4]]]);
    is("they come by that edge", some.of(E.BACK).every(x => x[2] % W >= 20), true); is("they take turns from then on", some.of(E.TURN).filter(x => x[1] > 3).every(x => x[4] >= 4) && some.of(E.TURN).some(x => x[1] === 4), true); is("one who leaves for good brings nobody", lost.of(E.BACK).length, 0); });
  /* "A fight ends as now": when nobody of the side is left on the map it is over, help on its way or not */
  group("the reserve: a fight is over when the map is empty", () => { const x = run({ at: [[2, 5], [2, 9], [23, 5], [12, 3]], who: [3], after: () => ({ how: "fetches", rounds: 3, help: true, back: true }) }); is("the last on the map leaves: the heroes hold it", [x.r.won, x.r.rounds, x.of(V.E.BACK).length], ["heroes", 1, 0]); });
  /* "comes back when it can": "at the health it left with" */
  group("coming back", () => { const x = run({ help: false, at: [[2, 5], [2, 9], [23, 5], [12, 3]], after: () => ({ how: "comes back when it can", rounds: 3 }) }); is("three rounds later, once", [x.r.broke, x.of(V.E.BACK).map(e => [e[1], e[3], e[4]])], [null, [[2, 1, 4]]]); });
  /* who does what where its nature is silent: each default stands beside its sentence */
  group("after fleeing: the defaults by kind", () => { const what = (n, w = {}) => T.afterOf?.({ ...as(n, {}), ...(STRUCT[n] ? { nature: STRUCT[n] } : {}) }, w);
    is("every default has its sentence", (T.AFTER ?? []).length > 3 && T.AFTER.every(r => r.why.length > 15 && ["gone for good", "comes back when it can", "fetches others", "lurks and follows"].includes(r.what)), true);
    is("a goblin; a kobold; a scout; a wolf; a wolf that has its kill there; one at its lair", [what(G), what(K), what("Kobold Scout"), what("Wolf"), what("Wolf", { fed: true }), what("Wolf", { den: true })], ["fetches others", "gone for good", "fetches others", "gone for good", "comes back when it can", "comes back when it can"]); });

  /* THE SETTING. "the encounter's total budget stays the same" */
  group("the help setting", () => { is("\"all\" is what it was; \"all+help\" has it too; it brings the way out it needs", [Object.keys(L.settingsFrom("all")), Object.keys(L.settingsFrom("all+help")).at(-1), Object.keys(L.settingsFrom("help")).sort()], [["gap", "exit", "guard", "starts", "ends"], "help", ["exit", "help"]]); });
  /* THE HEROES: "they must be able to try". A sharp party weighs stopping one that plainly runs for help; an ordinary one lets it run */
  group("the party and a runner", () => { const look = (skill, goes) => { const list = [A(), A(), as(K, { hp: 40 }), as(K, { hp: 40 })], set = { ...t.field(list.map(c => c.role ? { ...c, skill } : c), [[10, 5], [10, 7], [12, 5], [12, 7]]), setting: { ...EAST, guard: null, gap: null, start: "alert" } }; PL.useParty(HT.heroTable()); try { engine.begin(set); PL.talk.begin(set); st.round = 2; PL.talk.turn(2); st.x[2] = 15; PL.talk.end(); if (goes) PL.talk.goes?.(2); return [PL.running(2), PL.planNow().focus]; } finally { PL.useParty(null); } };
    is("a runner is let go; one that calls it is going for the others is stopped; an ordinary party doesn't see it", [look("sharp", false), look("sharp", true), look("ordinary", true)], [[true, 3], [false, 2], [true, 3]]); });
}

/** On the real creatures' many fights. */
export function fleeData({ is, group }, cards, by, { playRange, playFight }) {
  const all = L.settingsFrom("all"), more = L.settingsFrom("all+help"), at = (s, on) => L.setUp(s, cards, by, null, on);
  group("the help setting over many seeds", () => { let moved = 0, odd = 0, n = 0, may = 0, share = 0; for (let s = 1; s <= 1500; s++) { const a = at(s, all), b = at(s, more), h = b.setting.help, foes = b.cards.flatMap((c, i) => c.role ? [] : [i]); if (JSON.stringify([a.index, a.at, a.xp, a.setting.exit, a.setting.guard, a.setting.start]) !== JSON.stringify([b.index, b.at, b.xp, b.setting.exit, b.setting.guard, b.setting.start])) moved++; if (b.setting.exit && foes.length > 1) may++; if (!h) continue; n++; const xp = i => L.xpOf(b.cards[i], b.level); share += h.who.reduce((v, i) => v + xp(i), 0) / b.xp; if (!h.who.length || h.who.length >= foes.length || h.who.some(i => !foes.includes(i) || i === b.setting.guard?.leader) || !b.setting.exit || h.at.some(q => !b.setting.exit.at.includes(q))) odd++; }
    is("nothing else moves, the budget is the same, never all of them, by a way out there is", [moved, odd], [0, 0]); is("half of those that can have it, and about a third to a half of the budget", [Math.abs(n / may - .5) < .06, share / n > .25 && share / n < .55], [true, true]); });
  group("without natures nobody comes, and nothing breaks", () => { const r = playRange({ from: 1, n: 200, cards, by, check: false, packet: true, score2: true, settings: more }); is("no stop", r.breaks, {}); is("and who never came is not counted as one who got away", Object.values(r.score2.morale).reduce((v, x) => v + (x.away ?? 0), 0), 0); });
  group("in real fights", () => { const was = T.FETCH.rounds; T.FETCH.rounds = 1; /* so that some of it comes while the fight is on: at 3 rounds, about one in twenty */ try { const o = { from: 1, n: 2500, cards, by, check: false, packet: true, natures: true, mistakes: true, bands: true, settings: more }, r = playRange(o), h = r.flights.help; is("no referee stop", r.breaks, {}); is("some run for help, some of it comes, some are stopped", [h.ran > 12, h.arrived > 3, h.stopped > 3, h.nobody > 0], [true, true, true, true]); is("the same without the count", JSON.stringify({ ...playRange({ ...o, flights: false }), flights: null }) === JSON.stringify({ ...r, flights: null }), true); } finally { T.FETCH.rounds = was; } });
  /* "the reserve must know only what the runner perceived" */
  group("what the reserve knows", () => { const k = P.knowing(brains.think, { guard: true, natures: true, mistakes: true, bands: true }); let came = 0, odd = 0; const was = T.FETCH.rounds; T.FETCH.rounds = 1; for (let s = 1; s <= 2500 && came < 12; s++) { const set = I.natured(at(s, more)); if (!set.setting.help) continue; playFight(set, { think: k.think, memory: k.memory, log: { begin() {}, over() {}, note(e, a, b, c) { if (e === V.E.BACK && c === 0) { came++; const from = k.cameFor(a); if (from < 0 || k.seen(a).some(j => !k.seen(from).includes(j)) || k.book(a).length) odd++; } } } }); } T.FETCH.rounds = was; is("whom the runner knew of, and nothing more", [came > 5, odd], [true, 0]); });
}
