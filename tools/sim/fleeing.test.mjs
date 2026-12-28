/* The tests of FLEEING (step N8b), each expected answer read out of the owner's sentences before the code was there. She was asked whether a monster that runs away should be able to come back or fetch help:
     "Yes, that is the risk of letting them get away. It's really a case by case basis though."
     "As for making the fight easier if they run, that does depend on when they choose to run. If they are down to 15% or less health and the party is obviously going to win then that's a win, and there is no reason to continue. If they are at more than 30% and just don't like the way the fight is going then ehhh.. But if they are running for help that's totally different."
     "Also help needs to be near by and highly depending on the situation." (step N8c)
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
const { st } = engine, I = await import("./intent.mjs"), PL = await import("./plan.mjs"), HT = await import("./hero.table.mjs"), F = await import("./fleescore.mjs").catch(() => ({})), edge = Array.from({ length: 16 }, (_, y) => y * W + 23), EAST = { exit: { sides: ["east"], at: edge } }, helped = (who, rounds = 1) => ({ ...EAST, help: { side: "east", at: edge, who, near: rounds === 1 ? "next room" : "a short way off", rounds, xp: 0 } });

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
  /* "that is the risk of letting them get away": the last one off the map with help near by brings it to the party that has just won the field; one who leaves for good ends the fight, as before */
  group("the reserve: the last one out", () => { const last = { at: [[2, 5], [2, 9], [23, 5], [12, 3]], who: [3] }, x = run({ ...last, after: () => ({ how: "fetches others", rounds: 1, help: true, back: true }) }), y = run({ ...last });
    is("it is out in round 1: the others are there in round 2, and it with them", [x.r.broke, x.of(V.E.BACK).map(e => [e[1], e[4]])], [null, [[3, 2], [2, 2]]]); is("nobody fetched: the heroes hold it", [y.r.won, y.r.rounds, y.of(V.E.BACK).length], ["heroes", 1, 0]); });
  /* "comes back when it can": "at the health it left with" */
  group("coming back", () => { const x = run({ help: false, at: [[2, 5], [2, 9], [23, 5], [12, 3]], after: () => ({ how: "comes back when it can", rounds: 3 }) }); is("three rounds later, once", [x.r.broke, x.of(V.E.BACK).map(e => [e[1], e[3], e[4]])], [null, [[2, 1, 4]]]); });
  /* who does what where its nature is silent: each default stands beside its sentence */
  group("after fleeing: the defaults by kind", () => { const what = (n, w = {}) => T.afterOf?.({ ...as(n, {}), ...(STRUCT[n] ? { nature: STRUCT[n] } : {}) }, w);
    is("every default has its sentence", (T.AFTER ?? []).length > 3 && T.AFTER.every(r => r.why.length > 15 && ["gone for good", "comes back when it can", "fetches others", "lurks and follows"].includes(r.what)), true);
    is("a goblin; a kobold; a scout; a wolf; a wolf that has its kill there; one at its lair", [what(G), what(K), what("Kobold Scout"), what("Wolf"), what("Wolf", { fed: true }), what("Wolf", { den: true })], ["fetches others", "gone for good", "fetches others", "gone for good", "comes back when it can", "comes back when it can"]); });


  /* ---- N8c: "Also help needs to be near by and highly depending on the situation." ---- */
  /* a place of their own with others in it: the creature knows it. Where there is nobody, nobody runs for them, nor says that it would */
  group("help is a matter of the place", () => { const s = go(G, 3, 3, { setting: { ...EAST, help: null } }); s.turn(); const x = s.turn(() => s.gone(4)); is("a place with nobody to fetch: it fights on and says nothing of it", [x.intent, s.k.will(s.i).told], ["bring down", null]);
    const k = go("Kobold Scout", 2, 2, { setting: { ...EAST, help: null } }); k.turn(); is("nor does a sentry run", k.k.will(k.i).intent, 0);
    const at_ = x => { const f = go(G, 3, 3, { setting: helped([6]) }); f.turn(); return f.turn(() => { f.gone(4); f.to(f.i, x, 5); }).intent; }; is("it tries only when it can get out: 60 feet off; at the other end of the map with the heroes between", [at_(11), (T.FETCH.far = 3, at_(0))], ["run for help", "bring down"]); T.FETCH.far = 6; });
  /* "if they are running for help that's totally different": the last one standing too, whole as it is, when it can get out */
  group("the last one standing runs for help", () => { const s = go(G, 3, 3, { setting: helped([6]) }); s.turn(); is("a goblin, all its friends gone", s.turn(() => { for (const j of [4, 5, 6]) s.gone(j); }).intent, "run for help");
    const h = go(HOB, 2, 4, { setting: helped([6]) }); h.turn(); h.turn(() => { h.gone(5); h.gone(6); h.hurt(17, 0); }); is("a soldier \"alone, when badly hurt, back to the nearest other soldiers\"", [h.k.will(h.i).word, h.k.will(h.i).forHelp], ["flee", true]); });
  /* never when its side is clearly winning */
  group("nobody runs for help from a fight that is won", () => { const s = go("Kobold Scout", 3, 1, { setting: helped([5]) }), x = s.turn(() => { st.hp[0] = 2; }); is("a sentry, three friends beside it, the only foe nearly down", x.intent === "run for help", false); });
  /* "not the last one standing next to a foe if another is freer" */
  group("the freer one goes", () => { const o = { heroes: [A(), A(), A()], at: [[19, 5], [15, 7], [15, 3], [20, 5]], friends: [G, G, G], beside: [[21, 11], [21, 13], [2, 2]], setting: helped([7]) }, s = go(G, 3, 3, o); s.turn(); const x = s.turn(() => { s.to(s.i, 20, 5); s.gone(6); }); is("a foe beside it and a free friend: it leaves it to that one, for a turn", x.intent, "bring down"); is("nobody went: then it does", s.turn(() => s.to(s.i, 20, 5)).intent, "run for help"); });
  group("the leader sends its freest, and stays; alone it goes itself", () => { const chief = as(TROLL, { name: "The chief", level: 9, mind: "cunning", langs: ["jotun"] }), T1 = as(TROLL, { discipline: "trained", name: "A trained troll", langs: ["jotun"] });
    const f = field(t, cards, [[A(), 19, 5], [A(), 6, 7], [A(), 6, 9], [A(), 6, 11]], [[chief, 10, 5], [T1, 20, 5], [T1, 14, 11], [T1, 20, 13], [T1, 2, 2]], { setting: helped([8]) }); f.turn(0); f.next(); f.dies(7); f.turn(0); is("the nearest has a foe beside it: the one that is free is sent", f.band().mem.map(m => m?.sent ? 1 : 0).slice(4, 8), [0, 0, 1, 0]);
    const g = field(t, cards, [[A(), 6, 5], [A(), 6, 7], [A(), 6, 9]], [[chief, 16, 5], [T1, 14, 11], [T1, 2, 2]], { setting: helped([5]) }); g.turn(0); g.next(); g.dies(4); g.turn(0); is("its last follower is down: it runs for the others itself", g.k.will(3).word, "run for help"); });
  /* 15 and 30 hold for a leader's call too; "but if they are running for help that's totally different" */
  group("the call to fall back and her two numbers", () => { const chief = as(TROLL, { name: "The chief", level: 9, mind: "cunning", discipline: "trained", langs: ["jotun", "goblin", "common"] }), call = (part, setting) => { const f = field(t, cards, [[A(), 17, 5], [A(), 17, 7], [A(), 16, 6]], [[chief, 21, 9], [HOB, 20, 5], [TROLL, 14, 1], [TROLL, 14, 3]], { setting }), id = f.id(1); f.dies(f.id(2)); f.dies(f.id(3)); st.hp[id] = Math.max(1, Math.floor(part * st.mx[id])); const o = f.turn(0).order?.part, w = f.k.will(3)?.word; const x = f.turn(1); return [o, w ?? "", x.leaves]; };
    is("half of them gone, nobody at 30%: no call off the map", call(1, EAST)[0], "objective"); is("one of them at 24%: it is called back, and goes; the chief, unhurt, stays", call(.24, EAST), ["fallBack", "", true]);
    /* FETCH.door (2026-12-27): whoever goes for help and only now reaches the way out is at the door, not through it; with door 0 it is gone the same turn, as before */
    is("help near by: they all go to the others, unhurt; this turn only as far as the door", ((x) => [x[0] === "fallBack" || x[0] === undefined, x[2]])(call(1, { ...helped([], 1) })), [true, false]); T.FETCH.door = 0; is("with the door ruling off it is gone in the turn it arrives", call(1, { ...helped([], 1) })[2], true); T.FETCH.door = 1; });
  group("how near", () => { const s = P.knowing(brains.think, { natures: true }), set = near => I.natured({ ...t.field([A(), as(G, {}), as(G, {}), as(G, {})], [[2, 5], [23, 5], [20, 8], [10, 10]]), setting: { exit: EAST.exit, guard: null, gap: null, start: "alert", help: helped([3], near).help } }), ask = (near, hurt = false) => { const x = set(near); engine.begin(x); s.memory.begin(x); st.round = 4; const w = s.will(1); w.intent = 11; w.forHelp = true; if (hurt) { st.mx[1] = 20; st.hp[1] = 2; } return s.memory.leaves(1); };
    is("the next room: the round after; a short way off: two rounds", [ask(1), ask(2)].map(x => [x.rounds, x.help, x.back]), [[1, true, true], [2, true, true]]); is("one that is nearly dead sends them and stays away (15%: \"no reason to continue\")", [ask(1, true)].map(x => [x.help, x.back]), [[true, false]]); });

  /* THE SETTING */
  group("the help setting", () => { is("\"all\" is what it was; \"all+help\" has it too; it brings the way out it needs", [Object.keys(L.settingsFrom("all")), Object.keys(L.settingsFrom("all+help")).at(-1), Object.keys(L.settingsFrom("help")).sort()], [["gap", "exit", "guard", "starts", "ends"], "help", ["exit", "help"]]); });
  /* THE HEROES: "they must be able to try". A sharp party weighs stopping one that plainly runs for help; an ordinary one lets it run */
  group("the party and a runner", () => { const look = (skill, goes) => { const list = [A(), A(), as(K, { hp: 40 }), as(K, { hp: 40 })], set = { ...t.field(list.map(c => c.role ? { ...c, skill } : c), [[10, 5], [10, 7], [12, 5], [12, 7]]), setting: { ...EAST, guard: null, gap: null, start: "alert" } }; PL.useParty(HT.heroTable()); try { engine.begin(set); PL.talk.begin(set); st.round = 2; PL.talk.turn(2); st.x[2] = 15; PL.talk.end(); if (goes) PL.talk.goes?.(2); return [PL.running(2), PL.planNow().focus]; } finally { PL.useParty(null); } };
    is("a runner is let go; one that calls it is going for the others is stopped; an ordinary party doesn't see it", [look("sharp", false), look("sharp", true), look("ordinary", true)], [[true, 3], [false, 2], [true, 3]]); });
}

/** On the real creatures' many fights. */
export function fleeData({ is, group }, cards, by, { playRange, playFight }) {
  const all = L.settingsFrom("all"), more = L.settingsFrom("all+help"), at = (s, on) => L.setUp(s, cards, by, null, on);
  /* "that is the risk of letting them get away": help is danger beyond the encounter, not a part of it held back */
  group("the help setting over many seeds", () => { let moved = 0, odd = 0, n = 0, may = 0, wild = 0, share = 0, next = 0; for (let s = 1; s <= 3000; s++) { const a = at(s, all), b = at(s, more), h = b.setting.help, k = a.cards.length, foes = a.cards.filter(c => !c.role); if (JSON.stringify([a.index, a.at, a.xp, a.threat, a.setting.exit, a.setting.guard, a.setting.start]) !== JSON.stringify([b.index, b.at.slice(0, k), b.xp, b.threat, b.setting.exit, b.setting.guard, b.setting.start]) || a.cards.some((c, i) => c !== b.cards[i])) moved++;
      const theirs = b.map.kind === "rooms" || b.setting.guard || ["asleep", "unaware"].includes(b.setting.start); if (b.setting.exit?.sides.includes("east") && foes.length > 1 && theirs) may++; if (!h) { if (b.cards.length !== k) odd++; continue; } n++; if (!theirs || foes.length < 2 || h.side !== "east" /* never only behind the heroes */) wild++; if (h.near === "next room") next++; const xp = h.who.reduce((v, i) => v + L.xpOf(b.cards[i], b.level), 0); share += xp / b.xp; if (!h.who.length || h.xp !== xp || h.who.some((i, q) => i !== k + q || !foes.includes(b.cards[i])) || h.at.some(q => !b.setting.exit.at.includes(q)) || h.rounds !== { "next room": 1, "a short way off": 2 }[h.near]) odd++; }
    is("nothing else moves: the encounter is the same, and the others are more of its own kinds, by a way out there is", [moved, odd], [0, 0]); is("nobody to fetch for a wandering band, nor for one alone", wild, 0); is("about half of the places of their own have somebody; both distances; about a third to a half more danger", [Math.abs(n / may - .5) < .06, next / n > .25 && next / n < .75, share / n > .3 && share / n < .5], [true, true, true]); });
  group("the first build, for comparison", () => { const on = L.settingsFrom("all+carved"); let n = 0, odd = 0; for (let s = 1; s <= 400; s++) { const a = at(s, all), b = at(s, on), h = b.setting.help; if (!h) continue; n++; if (b.cards.length !== a.cards.length || h.rounds !== 3 || h.xp !== 0) odd++; } is("carved out of the encounter, three rounds off", [n > 50, odd], [true, 0]); });
  /* "a fight where the runner is stopped is the encounter as designed": the very same dice as long as nobody has run */
  group("help nobody calls changes nothing", () => { const k = P.knowing(brains.think, { natures: true, mistakes: true, bands: true }), play = (s, on) => { const ev = [], rec = []; const r = playFight(I.natured(at(s, on)), { think: k.think, memory: k.memory, rec, log: { begin() {}, over() {}, note(e, a, b, c) { if (e !== V.E.ABSENT && !(e === V.E.FETCH && c === 1)) ev.push(`${e} ${a} ${b} ${c}`); } } }); return { r, ev, sent: rec.some(x => /sends .* for help/.test(x)) }; }; let n = 0, odd = 0; for (let s = 1; s <= 1000; s++) { if (!at(s, more).setting.help) continue; const b = play(s, more); if (b.sent || b.ev.some(x => x.startsWith(`${V.E.FETCH} `)) || b.ev.some(x => x.startsWith(`${V.E.ORDER} `) && x.endsWith(" 2"))) continue; n++; const a = play(s, all); if (a.ev.some(x => x.startsWith(`${V.E.ORDER} `) && x.endsWith(" 2"))) continue; if (a.ev.join() !== b.ev.join() || a.r.won !== b.r.won) odd++; } is("the same events", [n > 50, odd], [true, 0]); });
  group("without natures nobody comes, and nothing breaks", () => { const r = playRange({ from: 1, n: 200, cards, by, check: false, packet: true, score2: true, settings: more }); is("no stop", r.breaks, {}); is("and who never came is not counted as one who got away", Object.values(r.score2.morale).reduce((v, x) => v + (x.away ?? 0), 0), 0); });
  group("in real fights", () => { const o = { from: 1, n: 2500, cards, by, check: false, packet: true, natures: true, mistakes: true, bands: true, settings: more }, r = playRange(o), h = r.flights.help, p = r.flights.place; is("no referee stop", r.breaks, {}); is("some run for help, some of it comes, some are stopped", [h.ran > 12, h.arrived > 5, h.stopped > 3], [true, true, true]);
    const all_ = Object.values(p?.threats ?? {}).flatMap(t => Object.entries(t)), sum = f => all_.reduce((v, x) => v + f(x), 0); is("every fight is in one row, and only where help arrived was more faced than designed", [sum(([, r]) => r.fights), all_.every(([k, r]) => k === "arrived" ? r.faced > r.xp : r.faced === r.xp)], [2500, true]);
    is("the same without the count", JSON.stringify({ ...playRange({ ...o, flights: false }), flights: null }) === JSON.stringify({ ...r, flights: null }), true); });
  /* "the reserve must know only what the runner perceived" */
  group("what the reserve knows", () => { const k = P.knowing(brains.think, { guard: true, natures: true, mistakes: true, bands: true }); let came = 0, odd = 0; for (let s = 1; s <= 2500 && came < 12; s++) { const set = I.natured(at(s, more)); if (!set.setting.help) continue; playFight(set, { think: k.think, memory: k.memory, log: { begin() {}, over() {}, note(e, a, b, c) { if (e === V.E.BACK && c === 0) { came++; const from = k.cameFor(a); if (from < 0 || k.seen(a).some(j => !k.seen(from).includes(j)) || k.book(a).length) odd++; } } } }); } is("whom the runner knew of, and nothing more", [came > 5, odd], [true, 0]); });
}
