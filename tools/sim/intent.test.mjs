/* The tests of --natures: what each of the ten written natures (natures/first-ten.md) makes a creature do that it would not do without, what must not shake its intent, and what must change it. test.mjs runs them on the ten real stat blocks in made-up situations.
   Every expected answer was read out of the nature's words first; the sentence stands beside it. Positions are [column, row]; a square is 5 feet; Speed 25 is five squares. */
import fs from "node:fs";
import { createHash } from "node:crypto";
import * as engine from "./engine.mjs";
import * as brains from "./brains.mjs";
import * as P from "./packet.mjs";
import { W } from "./maps.mjs";
const { DO, MAX, begin, clearPlan, st } = engine, I = await import("./intent.mjs").catch(e => ({ why: e.message })), S = await import("./natures/first-ten.struct.mjs").catch(() => ({})), T = await import("./brain.table.mjs"), V = await import("./events.mjs");
const OLD = ["51d1868bc1a1f657", "3c1e447009526c8b", "176bc0fd6af5c420"];
const NAME = Object.fromEntries(Object.entries(DO).map(([k, v]) => [v, k]));

/* a situation: heroes first, then the creature in question (always the first monster), then its friends */
export function stage(t, cards, who, { on = true, heroes, at, friends = [], beside = [], setting = null, cells = t.bare(), table = null, mistakes = false, flying = false, ceiling = null }) {
  const card = n => { const c = cards.find(c => c.name === n); if (!c) throw new Error(`no ${n}`); return c; }, list = [...heroes, card(who), ...friends.map(card)], set0 = { ...t.field(list, [...at, ...beside], cells), ...(setting ? { setting: { exit: null, guard: null, gap: null, start: "alert", ...setting } } : {}) }, set = { ...(on ? I.natured(set0) : set0), ceiling }, i = heroes.length, log = [], k = P.knowing(brains.think, { guard: true, natures: on, mistakes });
  brains.useTable(table); begin(set, { flying }); k.memory.begin(set); st.round = 1; st.order[0] = i; st.cur = 0; let left = 0;
  const c = set.cards[i], read = () => ({ steps: Array.from({ length: st.pn }, (_, q) => st.pk[q] === DO.STRIKE ? `${c.strikes[st.pa[q]].name} ${st.pb[q]}` : st.pk[q] === DO.AREA ? c.areas[st.pa[q]].name : [DO.STRIDE, DO.STEP].includes(st.pk[q]) ? `to ${st.pa[q]},${st.pb[q]}` : NAME[st.pk[q]]), intent: k.will?.(i)?.word ?? null, why: k.will?.(i)?.why ?? null, aim: k.will?.(i)?.aim ?? -1 });
  const o = { i, k, c, log, /* its turn begins; change: what happened since its last */ turn(change) { change?.(o); st.turns++; st.round++; k.memory.turn(i); st.left = st.budget = left = c.actions ?? 3; st.attacks = 0; st.lastDo = -1; st.lastHit = false; clearPlan(); k.think(i); return read(); },
    /* asked again in the same turn */ again(change, used = 1) { change?.(o); st.left -= used; clearPlan(); k.think(i); return read(); },
    hold(v) { st.hold[v * MAX + i] = 1; st.holdLeft[v * MAX + i] = 2; st.held[v] = 1; st.holds[i]++; st.holdBy[v * MAX + i] = c.strikes.findIndex(s => s.grab); }, falls(v) { st.hp[v] = 0; st.out[v] = 1; st.dying[v] = 1; st.prone[v] = 1; engine.clearSquares?.(v); P.settle?.(v); }, gone(v) { st.dead[v] = st.out[v] = 1; }, hurt(n, by) { st.hp[i] -= n; k.memory.hurt(i, by, n, null); }, to(v, x, y) { st.x[v] = x; st.y[v] = y; } };
  return o;
}
export function natureTests(t, cards) {
  const { is, group, hero } = t, A = () => hero("A", "front-liner"), B = () => hero("B", "skirmisher"), C_ = () => hero("C", "caster"), H3 = () => [A(), B()], go = (who, o) => stage(t, cards, who, o), both = (who, o, f) => [true, false].map(on => f(go(who, { ...o, on })));
  const east = { exit: { sides: ["east"], at: Array.from({ length: 16 }, (_, y) => y * W + 23) } }, first = s => s.steps[0] ?? "nothing", any = (s, re) => s.steps.some(x => re.test(x));

  group("natures: the structured form", () => { const json = fs.readFileSync(new URL("natures/first-ten.json", import.meta.url), "utf8"), all = JSON.parse(json).creatures, flat = c => JSON.stringify(c).replace(/\\"/g, "\""), names = all.map(c => c.name);
    is("one for each of the ten", Object.keys(S.STRUCT), names); const odd = []; for (const c of all) for (const [k, f] of Object.entries(S.STRUCT[c.name])) if (!f.from || !flat(c).includes(f.from) && !flat(all).includes(f.from) && !/^first-ten/.test(f.read ?? "")) odd.push(`${c.name}: ${k}: ${f.from}`); is("each thing the brain reads stands beside the sentence it came from", odd, []);
    is("each kind of thing is there for each", names.every(n => ["mind", "discipline", "intents", "goesFor", "fights", "wants", "fallen", "held", "temper", "givesUp", "post", "lost"].every(k => k in S.STRUCT[n])), true); });
  group("natures: the numbers are the table's", () => { const all = T.numbers().filter(n => n.kind === "natures"); is("a row for each creature, with its meaning", [new Set(all.map(n => n.of)).size, all.every(n => n.means.length > 8)], [10, true]); is("one can be changed", T.tableFrom({ natures: { "Dire Wolf": { gHurt: 1 } } }).natures["Dire Wolf"].gHurt, 1); });
  group("natures: one without a nature is left as it is", () => { const orc = t.plain1("Orc"), set = { cards: [A(), orc] }; is("the same card", I.natured(set).cards[1] === orc, true); });

  /* ZOMBIE. "After its fist hits, its next action is a Grab"; without: the bigger blow, its jaws. "It goes on feeding on a victim who falls, until the victim is dead": A [6,5] and B [5,6] both beside it */
  group("Zombie Shambler", () => { const Z = "Zombie Shambler", o = { heroes: H3(), at: [[6, 5], [12, 5], [5, 5]] };
    is("opens with the fist, to grab", both(Z, o, s => first(s.turn())), ["Fist 0", "Jaws 0"]);
    is("goes on with the one it brought down, though another stands beside it", both(Z, { ...o, at: [[6, 5], [5, 6], [5, 5]] }, s => { s.turn(); const x = s.turn(() => { s.falls(0); }); return first(x).slice(-1); }), ["0", "1"]);
    const s = go(Z, o); s.turn(); s.turn(() => s.hold(0)); const n = s.turn(() => { s.to(1, 5, 6); s.hurt(3, 1); }); is("held: a nearer foe and a scratch change nothing", [n.intent, n.aim, first(n)], ["seize", 0, "Jaws 0"]);
    const m = go(Z, o); is("its foe falls: now it feeds", [m.turn().intent, (() => { const x = m.turn(() => m.falls(0)); return [x.intent, x.why]; })()], ["bring down", ["seize", "its foe fell"]]); });
  /* SKELETON. "harmless until you cross the line". Its place: the square it starts on, 25 feet round. The hero 50 feet off stands outside */
  group("Skeleton Guard", () => { const N = "Skeleton Guard", o = { heroes: [A()], at: [[15, 5], [5, 5]] };
    is("does nothing while nobody has come near", both(N, o, s => s.turn().steps.length > 0), [false, true]);
    /* the hero had come in (3 squares off) and is out again, 7 squares off: it doesn't step past the fifth square */
    is("does not follow past the edge of its place", both(N, { ...o, at: [[8, 5], [5, 5]] }, s => { s.turn(); st.stock.fill(0); const x = s.turn(() => s.to(0, 13, 5)); return x.steps.filter(q => /^to/.test(q)).every(q => Number(/\d+/.exec(q)[0]) <= 10) && !any(x, /Scimitar/); }), [true, false]);
    const s = go(N, { ...o, heroes: H3(), at: [[8, 5], [9, 6], [5, 5]] }); s.turn(); const n = s.turn(() => { s.to(1, 6, 5); s.hurt(1, 1); }); is("a nearer foe and a scratch: still on guard", n.intent, "guard");
    const m = go(N, o); is("lies in wait, wakes when one crosses the line, and settles when it is out", [m.turn(), m.turn(() => m.to(0, 8, 5)), m.turn(() => m.to(0, 15, 5))].map(x => [x.intent, x.why]), [["lie in wait", "its first turn"], ["guard", "someone came into its place"], ["lie in wait", "the intruders are gone"]]); });
  /* DIRE WOLF. "one downed victim is enough"; "when badly hurt"; "once its jaws are shut on someone it hates to let go" */
  group("Dire Wolf", () => { const N = "Dire Wolf", o = { heroes: H3(), at: [[7, 5], [16, 5], [5, 5]] };
    is("one down is enough: it stands over its meal and bites no more", both(N, o, s => { s.turn(); return any(s.turn(() => s.falls(0)), /Jaws|^to/); }), [false, true]);
    is("badly hurt with nobody in its jaws it makes for the way out", both(N, { ...o, at: [[17, 5], [3, 3], [19, 5]], setting: east }, s => { s.turn(); return any(s.turn(() => s.hurt(42, 0)), /LEAVE/); }), [true, false]);
    const s = go(N, o); s.turn(); s.turn(() => s.hold(0)); const n = s.turn(() => { s.to(1, 5, 8); s.hurt(4, 1); }); is("held: a second foe and a scratch change nothing", [n.intent, n.aim], ["seize", 0]);
    const m = go(N, { ...o, setting: east, at: [[17, 5], [3, 3], [19, 5]] }); is("badly hurt, nobody held", [m.turn().intent, (() => { const x = m.turn(() => m.hurt(42, 0)); return [x.intent, x.why]; })()], ["seize", ["flee", "it was hurt past what it bears"]]);
    const h = go(N, { ...o, setting: east, at: [[17, 5], [3, 3], [19, 5]] }); h.turn(); is("hurt as badly as that, but with someone held, it holds on", h.turn(() => { h.hold(0); h.hurt(40, 0); }).intent, "seize"); });
  /* PYTHON. "ambush from hiding"; "when badly hurt, or when the prize is lost" */
  group("Python", () => { const N = "Python", o = { heroes: H3(), at: [[16, 5], [17, 6], [5, 5]] };
    is("hidden, it waits for one to come near", both(N, { ...o, setting: { start: "hidden" } }, s => s.turn().steps.length > 0), [false, true]);
    is("badly hurt with nobody in its coils it leaves", both(N, { ...o, at: [[18, 5], [3, 3], [20, 5]], setting: east }, s => { s.turn(); return any(s.turn(() => s.hurt(17, 0)), /LEAVE/); }), [true, false]);
    const s = go(N, { ...o, setting: east, at: [[18, 5], [16, 8], [19, 5]] }); s.turn(); s.turn(() => s.hold(0)); const n = s.turn(() => { s.to(1, 19, 6); s.hurt(8, 1); }); is("held: it doesn't look for a second victim", [n.intent, n.aim], ["seize", 0]);
    const m = go(N, { ...o, setting: { start: "hidden" } }); is("someone comes within a rush", [m.turn(), m.turn(() => m.to(0, 8, 5))].map(x => [x.intent, x.why]), [["lie in wait", "its first turn"], ["seize", "someone came within its reach"]]); });
  /* CENTIPEDE. "once it has bitten someone, that same one again"; "When a victim goes down it settles to feed ... until something hurts it" */
  group("Giant Centipede", () => { const N = "Giant Centipede", o = { heroes: H3(), at: [[6, 5], [5, 6], [5, 5]] };
    is("feeds on the fallen beside one who stands", both(N, o, s => { s.turn(); return first(s.turn(() => s.falls(0))).slice(-1); }), ["0", "1"]);
    is("the one it bit, though another is nearer now", both(N, { ...o, at: [[6, 5], [12, 5], [5, 5]] }, s => { s.turn(); return s.turn(() => { s.to(0, 8, 5); s.to(1, 5, 6); }).steps.some(x => /Mandibles 0/.test(x)); }), [true, false]);
    const s = go(N, { ...o, at: [[6, 5], [12, 5], [5, 5]] }); s.turn(); is("a nearer foe and a scratch change nothing", (x => [x.intent, x.aim])(s.turn(() => { s.to(1, 5, 6); s.hurt(1, 1); })), ["bring down", 0]);
    const m = go(N, o); m.turn(); is("its victim falls; then something hurts it", [m.turn(() => m.falls(0)), m.turn(() => m.hurt(2, 1)), m.turn(() => m.hurt(2, 1))].map(x => [x.intent, x.why]), [["seize", "its foe fell"], ["seize", "its foe fell"], ["bring down", "something hurt it at its meal"]] /* N7b: what hangs on one turn's hurt alone must still be so at its next turn */); });
  /* GOBLIN. "brave while they are many, gone when they are few"; "It shoots when fewer than two goblins are near a foe, and closes in when more are" */
  group("Goblin Warrior", () => { const N = "Goblin Warrior", gang = [N, N, N], o = { heroes: [A()], at: [[15, 5], [20, 5]], friends: gang, beside: [[20, 7], [21, 5], [21, 7]], setting: east };
    is("three of four down: it is gone", both(N, o, s => { s.turn(); return any(s.turn(() => { for (const j of [2, 3, 4]) s.gone(j); }), /LEAVE/); }), [true, false]);
    is("two are at him: it runs in with the blade though the bow would do as much from here", both(N, { ...o, at: [[15, 5], [20, 5]], beside: [[14, 4], [15, 3], [21, 7]] }, s => any(s.turn(), /Dogslicer/)), [true, false]);
    is("the bow while too few are close, the blade once two are", [first(go(N, o).turn()), any(go(N, { ...o, beside: [[14, 4], [14, 6], [21, 7]] }).turn(), /Dogslicer/)], ["Shortbow 0", true]);
    const s = go(N, o); s.turn(); is("all of them up: a nearer foe and a scratch change nothing", s.turn(() => { s.to(0, 19, 5); s.hurt(2, 0); }).intent, "bring down");
    const m = go(N, o); m.turn(); is("half the side down", (x => [x.intent, x.why])(m.turn(() => { m.gone(2); m.gone(3); m.hurt(1, 0); })), ["flee", "its side was thinned"]);
    const y = go(N, { ...o, setting: null }); y.turn(); is("and with no way out it yields", (x => [x.intent, x.steps])(y.turn(() => { y.gone(2); y.gone(3); y.gone(4); })), ["yield", ["YIELD"]]); });
  /* XULGATH. "then whoever wears or carries the finest prize"; "when badly hurt and most of the others are down; not before" */
  group("Xulgath Warrior", () => { const N = "Xulgath Warrior", rich = () => hero("A", "front-liner", { strikes: [{ name: "Longsword", bonus: 9, damage: "1d8+4", type: "slashing", traits: [] }, { name: "Longbow", bonus: 7, damage: "1d8", type: "piercing", traits: [], range: 100 }] }), poor = () => hero("B", "front-liner", { strikes: [{ name: "Fist", bonus: 5, damage: "1d4", type: "bludgeoning", traits: [] }] }), o = { heroes: [poor(), rich()], at: [[6, 5], [5, 6], [5, 5]] };
    is("both beside it: the one with the finest arms", both(N, o, s => first(s.turn()).slice(-1)), ["1", "0"]);
    is("a foe out of a rush's reach: it runs, and throws one on the way", both(N, { ...o, at: [[17, 5], [17, 6], [5, 5]] }, s => { const x = s.turn(); return [x.steps.filter(q => /^to/.test(q)).length >= 2 && x.steps.filter(q => /Javelin|Club/.test(q)).length <= 1]; }), [[true], [false]]);
    const e = { ...o, at: [[17, 5], [17, 6], [18, 5]], friends: [N, N], beside: [[18, 7], [18, 3]], setting: east }, s = go(N, e); s.turn(); is("badly hurt, but the others stand: it stays", s.turn(() => s.hurt(17, 0)).intent, "bring down");
    const m = go(N, e); m.turn(); is("badly hurt and the others down", (x => [x.intent, x.why])(m.turn(() => { m.gone(3); m.gone(4); m.hurt(17, 0); })), ["flee", "it was hurt past what it bears"]); });
  /* OGRE. "It uses the hook to Trip, then Strikes the one it tripped"; "whoever hurt this one last, once it really stings" */
  group("Ogre Warrior", () => { const N = "Ogre Warrior", o = { heroes: H3(), at: [[7, 5], [5, 8], [5, 5]] };
    is("hooks its foe off its feet, with nobody to help", both(N, o, s => first(s.turn())), ["TRIP", "Ogre Hook 0"]);
    is("turns on the one whose blow really stung", both(N, o, s => { s.turn(); return s.turn(() => s.hurt(20, 1)).steps.find(x => /Hook/.test(x))?.slice(-1); }), ["1", "0"]);
    const s = go(N, { ...o, setting: east }); s.turn(); is("a scratch and a nearer foe change nothing", s.turn(() => { s.hurt(5, 0); s.to(1, 4, 5); }).intent, "bring down");
    const m = go(N, { ...o, setting: east, at: [[17, 5], [3, 3], [19, 5]] }); m.turn(); is("badly hurt", (x => [x.intent, x.why])(m.turn(() => m.hurt(42, 0))), ["flee", "it was hurt past what it bears"]); });
  /* HOBGOBLIN. "holding a spot shoulder to shoulder with two others, shield up; bows first"; "no chasing"; "Closes the gap when a neighbour falls"; "alone, when badly hurt" */
  group("Hobgoblin Soldier", () => { const N = "Hobgoblin Soldier", o = { heroes: H3(), at: [[8, 5], [16, 8], [17, 5]], friends: [N, N], beside: [[17, 6], [17, 4]], setting: east };
    is("it holds its place in the line and lets them come", both(N, { ...o, at: [[12, 1], [3, 8], [17, 5]] }, s => { s.turn(); const x = s.turn(() => { st.stock.fill(0); }); return any(x, /Longsword|Shortbow/) && !x.steps.some(q => /^to/.test(q) && Number(/\d+/.exec(q)[0]) < 15); }), [true, false]);
    is("shield up in the line", both(N, { ...o, at: [[16, 5], [3, 8], [17, 5]] }, s => any(s.turn(), /RAISE/))[0], true);
    is("closes the gap to the others", both(N, { ...o, at: [[5, 5], [5, 8], [17, 9]], beside: [[17, 4], [17, 5]] }, s => s.turn().steps.some(q => /^to 1[68],[45]/.test(q))), [true, false]);
    const s = go(N, o); s.turn(); is("a nearer foe and a scratch: the line holds", s.turn(() => { s.to(1, 16, 5); s.hurt(3, 1); }).intent, "hold the line");
    const m = go(N, o); m.turn(); is("the others fall; then, alone, it is badly hurt", [m.turn(() => { m.gone(3); m.gone(4); }), m.turn(() => m.hurt(15, 0))].map(x => [x.intent, x.why]), [["bring down", "a friend fell"], ["flee", "it was hurt past what it bears"]]); });
  /* BOGGARD. "frightening them first, then the great croak into the frightened"; "whoever dares to stand up to them"; "when half the side is down". The great croak spares only boggards "and the swampseer doesn't care" */
  group("Boggard Swampseer", () => { const N = "Boggard Swampseer", W2 = ["Xulgath Warrior", "Xulgath Warrior"], o = { heroes: H3(), at: [[14, 5], [14, 7], [17, 5]], friends: W2, beside: [[15, 5], [15, 7]], setting: east };
    is("the frightening croak comes first", both(N, o, s => first(s.turn())), ["Terrifying Croak", both(N, o, s => first(s.turn()))[1]]); is("which it would not do without", first(go(N, { ...o, on: false }).turn()) === "Terrifying Croak", false);
    is("then the great one into the frightened, its own warriors beside them or not", both(N, o, s => { s.turn(); return first(s.again(() => { engine.give(0, engine.C.FRIGHTENED, 1, { src: 2 }); engine.give(1, engine.C.FRIGHTENED, 1, { src: 2 }); })); }), ["Destructive Croak", both(N, o, s => { s.turn(); return first(s.again(() => { engine.give(0, engine.C.FRIGHTENED, 1, { src: 2 }); engine.give(1, engine.C.FRIGHTENED, 1, { src: 2 }); })); })[1]]);
    const s = go(N, o); s.turn(); is("a nearer foe changes nothing", s.turn(() => s.to(0, 16, 4)).intent, "shoot");
    const m = go(N, o); m.turn(); is("one who dares; then its warriors fall", [m.turn(() => m.hurt(4, 1)), m.turn(() => { m.gone(3); m.gone(4); })].map(x => [x.intent, x.why]), [["hinder", "someone new hurt it"], ["flee", "its side was thinned"]]); });

  /* MENDS, each read from the nature's words; the seed is seen.mjs's (--show NAME --company kin --seed N --natures) */
  /* "It is here for a meal: one downed victim is enough"; "once its jaws are shut on someone it hates to let go" (alone, seed 28: it bit the fighter in its jaws down and ran on to the cleric in the same turn) */
  group("the wolf stays with what it brought down, in the same turn too", () => { const o = { heroes: H3(), at: [[7, 5], [12, 5], [5, 5]] };
    const s = go("Dire Wolf", o); s.turn(); s.turn(() => s.hold(0)); is("the one in its jaws falls: it goes to nobody else", s.again(() => s.falls(0)).steps.filter(q => /^to|Jaws 1/.test(q)), []);
    const m = go("Dire Wolf", o); m.turn(); is("nor when its jaws were open", m.again(() => m.falls(0)).steps.filter(q => /^to 1|Jaws 1/.test(q)), []); });
  /* "It keeps shaking the one it holds while others strike it, a moment longer than is wise"; "when badly hurt, or when half the side is down" (seed 40: at 28 of 50 HP it dropped the fighter the moment the second wolf fell) */
  group("the wolf holds on a moment longer than is wise", () => { const N = "Dire Wolf", o = { heroes: H3(), at: [[17, 5], [3, 3], [19, 5]], friends: [N, N], beside: [[19, 9], [19, 1]], setting: east }, fall = s => () => { s.gone(3); s.gone(4); s.hurt(10, 1); };
    const f = go(N, o); f.turn(); is("two of three down, nobody in its jaws: it goes at once", f.turn(fall(f)).intent, "flee");
    const h = go(N, o); h.turn(); h.turn(() => h.hold(0)); const a = h.turn(fall(h)), b = h.again(), c = h.turn(() => { st.holdLeft[0 * MAX + h.i] = 2; }); is("with someone in them: this turn it holds on, asked again too, and the next it goes", [a.intent, any(a, /^to|LEAVE/), b.intent, c.intent], ["seize", false, "seize", "flee"]);
    const d = go(N, o); d.turn(); d.turn(() => d.hold(0)); is("badly hurt as well, it doesn't wait", d.turn(() => { fall(d)(); d.hurt(32, 1); }).intent, "flee"); });
  /* "With someone held in its jaws, it uses Worry on its next turn" (seed 24) */
  group("the wolf worries what it holds", () => { const o = { heroes: H3(), at: [[7, 5], [16, 5], [5, 5]] }, s = go("Dire Wolf", o); s.turn(); is("first thing", first(s.turn(() => s.hold(0))), "Worry"); is("and then bites or holds on: once a turn is enough", s.again().steps.includes("Worry"), false);
    const q = go("Dire Wolf", o); q.turn(); q.turn(() => q.hold(0)); is("its last action keeps the jaws shut, however well another shake would do", q.again(() => { st.holdLeft[0 * MAX + q.i] = 1; st.attacks = 2; st.lastDo = DO.AREA; }, 2).steps, ["HOLD"]);
    const m = go("Dire Wolf", { ...o, at: [[7, 5], [5, 7], [5, 5]] }); m.turn(); m.turn(() => m.falls(0)); is("standing over its meal, too, it holds on to one it has caught", first(m.turn(() => m.hold(1))), "Worry"); });
  /* a wound and a loss don't add up to a reason its nature doesn't give. Wolf "when badly hurt, or when half the side is down" (seed 60: 26 of 50 HP, one of four down); goblin "when half the side is down" (seed 65: 3 of 8); boggard the same (seed 44: 5 of 40 HP, one of three down); xulgath "when badly hurt and most of the others are down; not before" (seed 76: 15 of 21 HP) */
  group("nobody gives up before its nature says", () => { const at = n => ({ heroes: [A()], at: [[15, 5], [20, 5]], beside: [[20, 8], [20, 2], [20, 11], [20, 13]].slice(0, n), setting: east }), left = (who, friends, down, wound) => { const s = go(who, { ...at(friends.length), friends }); s.turn(); return s.turn(() => { for (let j = 0; j < down; j++) s.gone(2 + j); if (wound) s.hurt(wound, 0); }).intent; }, W3 = Array(3).fill("Dire Wolf"), G4 = Array(4).fill("Goblin Warrior"), X3 = Array(3).fill("Xulgath Warrior"), B3 = Array(3).fill("Boggard Warrior");
    /* N8b: at a fifth of its HP, with two others up against one hero, it used to run; the owner: "down to 15% or less health and the party is obviously going to win". It stays; its own word, half the side down, still sends it off nearly whole */ is("a wolf half hurt with one of four down; badly hurt, but winning; with half down", [left("Dire Wolf", W3, 1, 24), left("Dire Wolf", W3, 1, 40), left("Dire Wolf", W3, 2, 6)], ["seize", "seize", "flee"]);
    is("a goblin nearly dead with two of five down; with three", [left("Goblin Warrior", G4, 2, 5), left("Goblin Warrior", G4, 3, 1)], ["bring down", "flee"]);
    is("the swampseer nearly dead with one of four down; with two", [left("Boggard Swampseer", B3, 1, 35) === "flee", left("Boggard Swampseer", B3, 2, 10)], [false, "flee"]);
    /* those who fell before its own first turn were of its side too (kin seed 1) */
    const f = go("Goblin Warrior", { ...at(4), friends: G4 }); is("three of five fell before its first turn: it is gone", f.turn(() => { for (const j of [2, 3, 4]) f.gone(j); }).intent, "flee");
    const u = go("Goblin Warrior", { ...at(3), friends: G4.slice(1) }); u.turn(); is("just half of them, and not a scratch on it", u.turn(() => { u.gone(2); u.gone(3); }).intent, "flee");
    is("a xulgath scratched with all the others down; badly hurt with one down; both", [left("Xulgath Warrior", X3, 3, 6), left("Xulgath Warrior", X3, 1, 19), left("Xulgath Warrior", X3, 3, 15)], ["bring down", "bring down", "flee"]); });
  /* "javelins only when nobody can be reached" (seed 1: it ran past the fighter after the one who had stung it, and threw at the fighter from beside him) */
  group("the ogre throws only when nobody can be reached", () => { const N = "Ogre Warrior", o = { heroes: H3(), at: [[9, 5], [23, 5], [5, 5]] }, s = go(N, o); s.turn(); const x = s.turn(() => { s.to(0, 10, 5); s.hurt(20, 1); }); is("the one who stung it is far, another is a stride away: the hook, at that one", [any(x, /Javelin/), any(x, /^Ogre Hook 0|^TRIP/)], [false, true]);
    is("and it hooks that one off his feet first, though it had to walk up", x.steps.filter(q => !/^to/.test(q)), ["TRIP", "Ogre Hook 0"]);
    const m = go(N, { ...o, at: [[20, 5], [23, 5], [5, 5]] }); is("nobody within a rush: it runs, and throws one", (y => [y.steps.filter(q => /^to/.test(q)).length > 0, any(y, /Javelin/)])(m.turn()), [true, true]); });

  /* HELD ACROSS TURNS. What happens in its own turn waits for its next: the foe falls to the first bite; asked again it is still at the same intent */
  group("a new intent waits for its next turn", () => { const s = go("Dire Wolf", { heroes: H3(), at: [[7, 5], [16, 5], [5, 5]] }); s.turn(); is("asked again in the same turn, and at the next", [s.again(() => s.falls(0)).intent, s.turn().intent], ["seize", "guard"]); });
  group("each change is told, with its cause", () => { is("the events have names", [typeof V.E.INTENT, typeof V.E.POST, V.INTENT_WORDS?.length >= 9, V.CAUSE_WORDS?.length > 8], ["number", "number", true, true]); });
  brains.useTable(null);
}
/** On the real creatures' many fights. */
export function natureData({ is, group }, cards, by, { playRange, lineups, playFight, replay, run }) {
  const all = lineups.settingsFrom("all"), sums = o => createHash("sha256").update(JSON.stringify(playRange({ from: 1, n: 200, cards, by, check: false, ...o }))).digest("hex").slice(0, 16);
  /* what the code before --natures (N2b) made of the same 200 seeds, taken from it before a line of this was written: with everything on, with nothing, and with the party's plan */
  group("without --natures nothing has moved", () => { is("the sums of the brain before it", [{ packet: true, settings: all }, {}, { packet: true, settings: all, partyPlan: true }].map(sums), OLD); });
  group("2 and 4 processes, with natures", () => { const go = n => run("--fights", "600", "--procs", String(n), "--settings", "all", "--packet", "--natures", "--sums"), x = go(2); is("the same sums, and no referee stop", [x === go(4), JSON.parse(x).refereeBreaks], [true, {}]); });
  group("--natures asks for --packet", () => { let why = ""; try { playRange({ from: 1, n: 1, cards, by, natures: true }); } catch (e) { why = e.message; } is("and says so", /needs packet/.test(why), true); });
  /* behind the watchman, every kind of the ten at least once: a mind that read what it can't know, or tried what the rules forbid, would stop the fight. And what the next measurer needs is in the events: a first intent for each with a nature that had a turn, each change with its cause, each post */
  group("the watchman and the record, in real fights", () => { const k = P.knowing(brains.think, { guard: true, natures: true }), met = new Set(); let broke = 0, quiet = 0, posts = 0, odd = 0; for (let s = 1; s <= 2500; s++) { const set0 = lineups.setUp(s, cards, by, null, all); if (!set0.cards.some(c => S.STRUCT[c.name] && !c.role)) continue; const set = I.natured(set0), had = new Set(), begun = new Set(); let r; try { r = playFight(set, { think: k.think, memory: k.memory, log: { begin() {}, over() {}, note(e, i, a, b) { const n = set.cards[i]?.nature; if (e === V.E.TURN && n && !engine.has(i, engine.C.FLEEING)) begun.add(i); /* one that runs in fear has no say in what it is about */ if (e === V.E.DIE && !had.has(i)) begun.delete(i); /* struck down before its mind was asked, while it drew its weapon (seed 2151) */ if (e === V.E.POST) posts++; if (e === V.E.INTENT) { if (!n || !V.INTENT_WORDS[a] || !V.CAUSE_WORDS[b] || had.has(i) && b === 0) odd++; had.add(i); met.add(set.cards[i].name); } } } }); } catch { broke++; continue; } if (r.broke) broke++; if ([...begun].some(i => !had.has(i))) quiet++; }
    is("none stopped, none without an intent but those who run in fear or fell first, none told oddly, all ten met", [broke, quiet, odd, posts > 0, met.size], [0, 0, 0, true, 10]); });
  /* seed 5511: four goblins, three down in the first round; the last knows no way out (it is behind the heroes) and yields, and the heroes, who follow no party plan, let it be */
  group("the replay tells of intents", () => { const t = replay("--seed", "5511", "--settings", "all", "--packet", "--natures"); is("taken up, changed and why", [t.includes("means to bring down: its first turn."), t.includes("means to yield: its side was thinned."), t.includes("yields and stands down"), t.includes("plays by its nature")], [true, true, true, true]); });
}
