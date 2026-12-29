/* The tests of step N9a: flight (--flying). Each expected number was worked out by hand from the rule's text first, and the working stands beside it. What the rules rest on, looked up or still from memory, stands beside FLIGHT_RULES (rules.mjs) and in the README, "Flying".
   For the brain, each expected answer was read out of what the owner asked for: "each monster behaves as that monster should"; "There is no simple, always do this or always do that"; "many creatures don't always fight smart".
   The natures are made up for the tests, on real stat blocks (`made` in played.test.mjs, `stage` in intent.test.mjs). */
import * as engine from "./engine.mjs";
import * as R from "./rules.mjs";
import * as lineups from "./lineup.mjs";
import * as referee from "./referee.mjs";
import * as F from "./flying.mjs";
import { think } from "./brains.mjs";
import { CELLS, SOLID, W } from "./maps.mjs";
import { stage } from "./intent.test.mjs";
import { made } from "./played.test.mjs";
import { distanceBetween, heightCost } from "../../scripts/move.mjs";
const { DO, C, st, put } = engine;

/* a Fly by hand: the squares and heights of its way, each [x, y, squares up] */
export function flyTo(way) { put(DO.FLY, way.at(-1)[0], way.at(-1)[1]); const k = st.pn - 1; st.ps[k] = st.pathN; st.pl[k] = way.length; for (const [x, y, z] of way) { st.pathZ[st.pathN] = z; st.path[st.pathN++] = y * W + x; } }
/* what a plan flies to: [x, y, squares up] of its nth Fly */
const flight = n => { let m = 0; for (let k = 0; k < st.pn; k++) if (st.pk[k] === DO.FLY && m++ === n) return [st.pa[k], st.pb[k], st.pathZ[st.ps[k] + st.pl[k] - 1]]; return null; };
const kinds = () => Array.from({ length: st.pn }, (_, k) => engine.DO_NAME[st.pk[k]]), blows = () => kinds().filter(k => k === "strike").length, highestOf = () => { let z = st.z[st.order[st.cur]]; for (let k = 0; k < st.pn; k++) if (st.pk[k] === DO.FLY) z = st.pathZ[st.ps[k] + st.pl[k] - 1]; return z; };

export function flyingTests(t, cards) {
  const { is, group, hero, plain1, melee, field, cardOf, npc } = t, A = o => hero("A", "front-liner", o), Bird = (o = {}) => ({ ...plain1("Bird", { hp: 40, speed: 20, ...o }, o.items), fly: o.fly ?? 40, dives: [], acrobatics: o.acro ?? 0, ...(o.card ?? {}) });
  /* plays rounds with each creature's turns written down: turns[i] is a list of plans, one for each of its turns; a plan is a function that puts its steps. Each is asked for once */
  const play = (list, at, turns, o = {}) => { const set = { ...field(list, at, o.cells), ceiling: o.ceiling ?? null }, asked = {}, rec = []; const r = engine.playFight(set, { rounds: o.rounds ?? 1, rec, flying: true, faces: o.faces, think: i => { const n = st.round * 10 + i; if (asked[n]) return; asked[n] = 1; o.at?.(i); turns[i]?.[st.round - 1]?.(); } }); return { ...r, rec }; };
  const said = (r, re) => r.rec.some(s => re.test(s));

  /* ---- 1 THE RULES ---- */
  /* "Moving upward (straight up or diagonally) uses the rules for moving through difficult terrain": 5 feet more for each square up. A slanting square, up or down, is a diagonal like any other: every second one 10 feet. In squares of its Speed, on top of what the flat costs. Straight up 10 feet: 2 squares, each counted twice: 4. Up two while it goes two along: the first diagonal 1 + 1, the second 2 + 1: 5, of which the flat is 2: 3 more. Up 3 while it goes 1 along: one diagonal (2) and two straight (4), 6 in all, 5 more. Straight down 20 feet: 10 feet of movement: 2. Down 3 while it goes 3 along: 1 + 2 + 1 = 4, 1 more. Down 4 while it goes 1: one diagonal and 15 feet straight down, 7.5 feet of movement: 2 more */
  is("what height costs", [[0, 2], [2, 2], [1, 3], [0, -4], [3, -3], [1, -4], [5, 0]].map(([m, dz]) => R.climbCost(m, dz)), [4, 3, 5, 2, 1, 2, 0]);
  /* going slantwise over the ground already, it climbs in the same diagonals: 1 + 2 on the flat, and 5 feet more for each square up: 2 more. And with one diagonal behind it this turn, the next one, up and along, is the dear one: 2 + 1, 2 more than the flat */
  is("on a slanting way, and with a diagonal behind it", [R.climbCost(2, 2, 2, 0), R.climbCost(1, 1, 0, 1)], [2, 2]);
  /* the module's heightCost doesn't count those diagonals (README, "Flying", differences): never dearer than ours, and cheaper by no more than every second slanting square */
  group("the module's price for height", () => { let odd = 0; for (let m = 0; m < 8; m++) for (let z = -6; z <= 6; z++) { const d = R.climbCost(m, z) - heightCost(m, 5 * z) / 5; if (d < 0 || d > Math.floor(Math.min(m, Math.abs(z)) / 2)) odd++; } is("in every case up to 30 feet", odd, 0); });
  /* "Falling": half the distance, after more than 5 feet */
  is("damage of a fall from 5, 10, 25 and 60 feet", [5, 10, 25, 60].map(R.fallDamage), [0, 5, 12, 30]);
  /* HEIGHT IN A DISTANCE. A man (5 feet tall) on the ground, a bird right over him. In the air at 5 feet it is the square above his head: 5 feet. At 10 feet, one square of air between: 10. At 15: 15. Three squares off and three up: the first diagonal 5, the second 10, the third 5: 20 */
  is("how far a bird in the air is", [[5, 5, 1], [5, 5, 2], [5, 5, 3], [8, 5, 3]].map(([x, y, z]) => R.gapHigh(5, 5, 1, 0, x, y, 1, z)), [5, 10, 15, 20]);
  group("the module measures the same", () => { let odd = 0; const d = new R.Dice(7); for (let k = 0; k < 2000; k++) { const [ax, ay, az, bx, by, bz] = Array.from({ length: 6 }, () => d.int(9)), as = 1 + d.int(3), bs = 1 + d.int(3), reach = [0, 5, 10][d.int(3)]; const m = distanceBetween({ x: ax, y: ay, size: as, elev: 5 * az, depth: as }, { x: bx, y: by, size: bs, elev: 5 * bz, depth: bs }, { reach }); if (m !== R.gapHigh(ax, ay, as, az, bx, by, bs, bz, reach)) odd++; } is("in 2,000 places", odd, 0); });

  /* A Fly of 20 feet (4 squares) takes it straight up 10 feet (4 squares of movement) and no higher */
  is("fly Speed 20: 10 feet straight up", (() => { const r = play([A(), Bird({ fly: 20 })], [[2, 2], [10, 5]], { 1: [() => flyTo([[10, 5, 0], [10, 5, 2]])] }); return [r.broke ?? null, st.z[1]]; })(), [null, 2]);
  is("fly Speed 20: not 15", play([A(), Bird({ fly: 20 })], [[2, 2], [10, 5]], { 1: [() => flyTo([[10, 5, 0], [10, 5, 3]])] }).broke, "the mind chose a fly the rules don't allow");
  /* ten feet up and ten along: 5 + 5 for the first slanting square, 10 + 5 for the second: 25 feet. With 20 it can't, with 25 it can */
  is("up a slope: 25 feet for 10 up and 10 along", [20, 25].map(fly => play([A(), Bird({ fly })], [[2, 2], [10, 5]], { 1: [() => flyTo([[10, 5, 0], [11, 5, 1], [12, 5, 2]])] }).broke ?? null), ["the mind chose a fly the rules don't allow", null]);
  is("one with no fly Speed doesn't", play([A(), Bird({ fly: 0 })], [[2, 2], [10, 5]], { 1: [() => flyTo([[10, 5, 0], [11, 5, 0]])] }).broke, "the mind chose a fly the rules don't allow");
  is("under a ceiling of 10 feet a creature 5 feet tall gets 5 feet off the ground", [1, 2].map(z => play([A(), Bird()], [[2, 2], [10, 5]], { 1: [() => flyTo([[10, 5, 0], [10, 5, z]])] }, { ceiling: 2 }).broke ?? null), [null, "the mind chose a fly the rules don't allow"]);

  /* "airborne at the end of its turn and it did not use a Fly action this round: it falls". Up 10 feet; next turn nothing: it falls 10 feet, 5 damage, prone. Its Arrest a Fall: d20 1 + 0 against DC 15 fails; a 15 succeeds: no damage, on its feet */
  const up2 = () => flyTo([[10, 5, 0], [10, 5, 2]]), drop = face => { const r = play([A(), Bird()], [[2, 2], [10, 5]], { 1: [up2] }, { rounds: 2, faces: [20, 1, face, ...Array(9).fill(face)] }); return [r.broke ?? null, st.z[1], st.hp[1], st.prone[1], said(r, /Arrest the Fall/)]; };
  is("no Fly: it falls, fails to catch itself, 5 damage, prone", drop(1), [null, 0, 35, 1, true]); is("it catches itself (15 against DC 15)", drop(15), [null, 0, 40, 0, true]);
  /* "lands prone if it takes any damage": 5 damage against a resistance of 5 to bludgeoning: none, so it stands. And from 5 feet up: no damage, on its feet */
  is("a fall that does no damage leaves it standing", [[2, 5], [1, 0]].map(([z, v]) => { const b = Bird({ acro: -20 }); if (v) b.iwr = R.readIwr({ resistances: [{ type: "bludgeoning", value: v }] }); const r = play([A(), b], [[2, 2], [10, 5]], { 1: [() => flyTo([[10, 5, 0], [10, 5, z]])] }, { rounds: 2, faces: Array(12).fill(2) }); return [r.broke ?? null, st.z[1], st.hp[1], st.prone[1]]; }), [[null, 0, 40, 0], [null, 0, 40, 0]]);
  is("a Fly of 0 feet keeps it up", (() => { const r = play([A(), Bird()], [[2, 2], [10, 5]], { 1: [up2, () => flyTo([[10, 5, 2]])] }, { rounds: 2 }); return [r.broke ?? null, st.z[1]]; })(), [null, 2]);
  /* knocked prone, or fixed, or out in the air: it falls at once; held by one who stands: it doesn't */
  group("what brings a flyer down", () => { const run = change => { let z = -1; const r = play([A(), Bird({ acro: -20 })], [[10, 6], [10, 5]], { 1: [() => flyTo([[10, 5, 0], [10, 5, 1]]), () => {}] }, { rounds: 2, faces: Array(20).fill(5), at: i => { if (i === 0 && st.round === 2) change(); } }); for (const s of r.rec) if (/falls \d+ ft/.test(s)) z = Number(/falls (\d+) ft/.exec(s)[1]); return z; };
    is("prone, paralysed, immobilized", [() => { st.prone[1] = 1; }, () => engine.give(1, C.PARALYZED, 1, { src: 0 }), () => engine.give(1, C.IMMOBILIZED, 1, { src: 0 })].map(run), [5, 5, 5]);
    is("grabbed: whoever holds it holds it up", (() => { engine.begin(field([A(), Bird()], [[10, 6], [10, 5]]), { flying: true }); engine.lift(1, 1); st.held[1] = 1; engine.gravity(1, true); return st.z[1]; })(), 1); });

  /* REACH. "a walker with 5-foot reach cannot Strike a creature more than its reach above it": at 5 feet up yes, at 10 no; with a 10-foot reach yes, and at 15 no */
  group("a walker's reach upward", () => { const run = (z, reach) => { const sword = [{ name: "Sword", bonus: 9, damage: "1d8+4", type: "slashing", traits: reach > 5 ? ["reach"] : [] }], a = A({ strikes: sword }); if (a.strikes[0].reach !== reach) a.strikes[0].reach = reach; const r = play([a, Bird()], [[10, 5], [10, 6]], { 1: [() => flyTo([[10, 6, 0], [10, 5 + 1, z]])], 0: [() => put(DO.STRIKE, 0, 1)] }, { faces: [1, 20, ...Array(20).fill(10)] }); return r.broke ?? null; };
    is("5 feet up, 10, and with a longer weapon 10 and 15", [run(1, 5), run(2, 5), run(2, 10), run(3, 10)], [null, "the mind chose a strike the rules don't allow", null, "the mind chose a strike the rules don't allow"]); });
  /* FLANKING IN ALL DIRECTIONS: the line from middle to middle goes in and out of the target's cube by opposite sides or corners. The target is a bird 5 feet up. One right below it and one right above: yes. One beside and below, one across and above (the line goes through opposite edges): yes. Two on the ground on either side: the line runs along the ground, under it: no. One level beside it, one right above it: no. Two level on either side: yes */
  group("flanking counts the height", () => { const run = (a, b) => { const beast = () => Bird({ items: [melee("Bite", 7, "1d6", "piercing", ["reach"])] }); engine.begin(field([A(), beast(), beast()], [[10, 5], [a[0], a[1]], [b[0], b[1]]]), { flying: true }); engine.lift(0, 1); engine.lift(1, a[2]); engine.lift(2, b[2]); st.card[1].reach = st.card[2].reach = 10; const ours = engine.flanks(1, a[0], a[1], 0); return [ours, referee.flankedBy?.(st, 1, 0)]; };
    is("below and above; across and up; both on the ground; beside and above; level", [[[10, 5, 0], [10, 5, 2]], [[9, 5, 0], [11, 5, 2]], [[9, 5, 0], [11, 5, 0]], [[9, 5, 1], [10, 5, 2]], [[9, 5, 1], [11, 5, 1]]].map(([a, b]) => run(a, b)), [[true, true], [true, true], [false, false], [false, false], [true, true]]); });
  /* A SHOT COUNTS THE HEIGHT. A sling of 20-foot range at a bird 20 feet off and level: no penalty; the same bird 20 feet up: both diagonal, 5 + 10 + 5 + 10 = 30 feet: the second range, -2 */
  group("a shot counts the height", () => { const bow = A({ strikes: [{ name: "Sling", bonus: 9, damage: "1d6", type: "bludgeoning", traits: ["range-increment-20"] }] }); engine.begin(field([bow, Bird()], [[5, 5], [9, 5]]), { flying: true }); const pens = [0, 4].map(z => { engine.lift(1, z); return engine.gap(0, 1); }); is("20 feet, and 30", pens, [20, 30]);
    const s = bow.strikes[0]; is("so -2 for the second range", R.rangePenalty(30, s.inc, s.max), -2); });

  /* OVER A FOE: a fighter 5 feet tall in a passage one square wide; at 10 feet up there is room between, on the ground there is none */
  group("over a foe's head", () => { const run = z => play([A(), Bird()], [[10, 5], [9, 5]], { 1: [() => flyTo(z ? [[9, 5, 0], [9, 5, z], [10, 5, z], [11, 5, z]] : [[9, 5, 0], [10, 5, 0], [11, 5, 0]])] }).broke ?? null; is("over him, not through him", [run(1), run(0)], [null, "the mind chose a fly the rules don't allow"]); });
  /* A MOVE LIKE ANY OTHER: a fighter with Reactive Strike beside it strikes as it goes up. Up 10 feet from beside him: it leaves the square within his reach */
  group("a Reactive Strike at one who flies off", () => { const guard = { ...A(), reactive: [0] }, r = play([guard, Bird()], [[10, 5], [9, 5]], { 1: [up => flyTo([[9, 5, 0], [9, 5, 2], [8, 5, 2]])] }, { faces: [20, 1, ...Array(20).fill(10)] }); is("he strikes once", r.rec.filter(s => /A \(E1\).*(Reactive|Sword)|Sword/.test(s)).length > 0, true); });

  /* CEILINGS: a setting of the place */
  group("how high a place is", () => { const map = kind => ({ seed: 5, cards: [A()], map: { kind } }); is("open ground, a wood, a pass: none", ["open", "woods", "pass"].map(k => lineups.roofed(map(k)).ceiling), [null, null, null]); const c = Array.from({ length: 40 }, (_, k) => lineups.roofed({ ...map("rooms"), seed: k }).ceiling); is("rooms: 10 or 15 feet, by the seed", [...new Set(c)].sort(), [2, 3]); is("never lower than its tallest creature", lineups.roofed({ ...map("rooms"), cards: [{ side: 4 }] }).ceiling, 4); });

  /* THE CARD */
  is("read off the stat block", [cards.find(c => c.name === "Eagle"), cards.find(c => c.name === "Orc Scrapper")].map(c => c.fly), [60, 0]);
  is("a blow in a Fly, from the ability's own text", ["Eagle", "Pteranodon", "Griffon", "Wyvern", "Gargoyle"].map(n => cards.find(c => c.name === n).dives.map(d => [d.name, d.cost, d.times, d.hits, d.through, d.drops, d.takes])[0] ?? null), [["Eagle Dive", 2, 2, 1, false, 10, false], ["Swoop", 2, 1, 1, true, 0, false], ["Flying Strafe", 2, 1, 2, true, 0, false], ["Powerful Dive", 2, 1, 1, false, 10, true], null]);

  /* A DIVE IN PLAY: "Swoop": Fly up to its Speed with one Strike at any point of it, 2 actions; and one more action for a Strike or a Fly. fly 40: 8 squares: 3 along to him, and 2 back up 10 feet over 2 (4): 7 */
  group("a Swoop in play", () => { const c = cards.find(c => c.name === "Pteranodon"), r = play([A({ hp: 60 }), c], [[10, 5], [14, 5]], { 1: [() => { put(DO.DIVE, 0); flyTo([[14, 5, 0], [13, 5, 0], [12, 5, 0], [11, 5, 0]]); put(DO.STRIKE, c.dives[0].only[0], 0); flyTo([[11, 5, 0], [12, 5, 1], [13, 5, 2]]); }] }, { faces: [1, 20, ...Array(20).fill(15)] }); is("it strikes and is up again, for two actions", [r.broke ?? null, st.x[1], st.z[1], st.hp[0] < 60], [null, 13, 2, true]); });

  /* ---- 2 THE REFEREE: its own checks ---- */
  group("the referee", () => { const set = (z, more = {}) => { engine.begin(field([A(), Bird(more)], [[10, 5], [10, 6]]), { flying: true }); referee.record.clear(); engine.lift(1, z); return referee.refereeState(st, 1); };
    is("one in the air that can't fly", set(2, { fly: 0 }), "one is in the air that can't fly"); is("too high for the place", set(30), "one flies through the ceiling"); is("a flyer in the air is fine", set(2), null);
    is("in the air at the end of its turn with no Fly", (() => { set(2); referee.record.lands(st, 1); const b = referee.refereeState(st, 1); referee.record.clear(); return b; })(), "one is in the air at the end of its turn that used no Fly");
    is("a blow beyond its reach in height", (() => { set(3); referee.record.reaches3(st, 0, 1, 5); const b = referee.refereeState(st, 0); referee.record.clear(); return b; })(), "a melee Strike went beyond its reach in height");
    is("a fall that did too little, and one from which it stands", (() => { set(0); referee.record.fell(1, 20, false, 4); const a = referee.refereeState(st, 1); referee.record.clear(); set(0); referee.record.fell(1, 20, false, 10); const b = referee.refereeState(st, 1); referee.record.clear(); return [a, b]; })(), ["a fall did the wrong damage", "one fell hard and stands"]); });

  /* ---- 3 THE BRAIN ---- */
  const EAGLE = { mind: "animal", discipline: "pack", temper: "timid", about: ["bring down"], goesFor: ["small", "alone"], wants: "a meal", givesUp: "when badly hurt", cornered: "a last stand", held: "holds on" }, soft = o => hero("S", "caster", { ac: 14, hp: 30, ...o });
  const go = (name, more, o, card) => stage(t, [made(cards, name, more, card), ...cards], "A creature", { flying: true, ...o }), over = (n, f) => { let k = 0; for (let q = 0; q < n; q++) if (f(q)) k++; return k; };
  /* "comes down, strikes, and goes up out of reach when it can pay for it (Fly, Strike, Fly)": three fighters stand together, the one apart is a caster; the bird on the ground 30 feet off */
  group("a hunter on the wing", () => { const o = { heroes: [A(), A(), soft()], at: [[10, 5], [10, 6], [14, 12], [16, 6]] }, s = go("Eagle", { ...EAGLE }, o, { hp: 30, dives: [] }); s.turn();
    is("Fly, Strike, Fly", kinds(), ["fly", "strike", "fly"]); is("at the one who stands apart from the others", st.pb[1], 2); is("and up, out of a sword's reach (10 feet or more)", highestOf() >= 2, true);
    const d = go("Pteranodon", { ...EAGLE }, o, { hp: 40 }); d.turn(); is("one whose own power is to strike as it flies by uses it", kinds().includes("dive") && highestOf() >= 2, true); });
  /* no "always": one whose blood is up lands and tears into him more often than one that is careful of its hide */
  group("careful and rash", () => { const run = temper => over(30, q => { const s = go("Eagle", { ...EAGLE, temper }, { heroes: [A({ hp: 40 })], at: [[10, 5], [13, 5]] }, { hp: 30, dives: [] }); st.seed = 100 + q; s.turn(() => { st.seed = 100 + q; }); return highestOf() >= 2; }), timid = run("timid"), wild = run("wild"); is("the timid one goes up again nearly always, the wild one much less often", [timid >= 25, wild <= timid - 10], [true, true]); });
  /* "leaves by air when hurt": no door in this place, open ground: over the edge of the map */
  group("hurt, it leaves by air", () => { const run = (ceiling, from = [20, 5]) => { const s = go("Eagle", { ...EAGLE }, { heroes: [A(), A(), A()], at: [[17, 5], [17, 6], [17, 4], from], ceiling }, { hp: 30, dives: [] }); s.turn(); const x = s.turn(() => { s.hurt(26, 0); }); return [x.intent, kinds().at(-1), highestOf() > 0]; }; is("under the open sky it flies off the map", run(null), ["flee", "leave", true]); is("in a room with no door it knows of it is cornered", run(3)[0] !== "flee", true); });
  /* "a mindless or simple flyer lands in the thick of it": two heroes side by side, 15 feet off: it lands and strikes with what is left */
  group("a mindless flyer", () => { const s = go("Gargoyle", { mind: "mindless", discipline: "none", about: ["bring down"], goesFor: ["near"], givesUp: "never" }, { heroes: [A(), A()], at: [[10, 5], [10, 6], [14, 5]] }); s.turn(); is("comes to them on the ground and stays there", [highestOf(), blows() >= 1 || st.pn === 1], [0, true]); });
  /* "a flyer under a low ceiling fights on the ground": 10 feet high: nowhere out of reach */
  group("a low ceiling", () => { const s = go("Eagle", { ...EAGLE }, { heroes: [A(), A()], at: [[10, 5], [10, 6], [13, 5]], ceiling: 2 }, { hp: 30, dives: [] }); s.turn(); is("it goes to them low and comes down beside them, to strike with the rest of its turn", [kinds(), highestOf(), Math.abs(st.pa[0] - 10) <= 1], [["fly"], 0, true]); });
  /* "... or guarding a place" */
  group("one that guards its place", () => { const s = go("Gargoyle", { about: ["guard its place"], post: "its own spot", wants: "its place kept" }, { heroes: [A()], at: [[12, 5], [13, 5]] }); s.turn(); s.turn(); is("stays on the ground", highestOf(), 0); });
  /* "a flying shooter or caster stays above reach and shoots" */
  group("a shooter on the wing", () => { const s = go("Pixie", { mind: "cunning", about: ["shoot or cast"], shoots: "until a foe is beside it" }, { heroes: [A(), A()], at: [[8, 5], [8, 6], [14, 5]] }); s.turn(); is("goes up before it shoots", [kinds()[0], highestOf() >= 2], ["fly", true]); s.k.memory.turn(s.i); const z = 3; engine.lift(s.i, z); const x = s.turn(() => { st.flew[s.i] = 0; }); is("in the air it shoots, and keeps itself up", [blows() >= 1 || kinds().includes("area"), kinds().includes("fly"), highestOf() >= 2], [true, true, true]); });
  /* "Animal minds don't know what reach weapons are until hurt by them once" */
  group("what a beast knows of long weapons", () => { const h = [A(), A()]; h[0] = { ...h[0], reach: 10 }; const s = go("Eagle", { ...EAGLE }, { heroes: h, at: [[10, 5], [10, 6], [13, 5]] }, { hp: 30, dives: [] }); const w = s.k.will(s.i); s.turn(); const before = F.clearOf(s.c, [10], w); w.reached = 1; is("10 feet up is safe, it thinks; once hurt up there, it knows better", [before, F.clearOf(s.c, [10], w)], [2, 3]); is("a cunning one sees the long weapon", F.clearOf({ mind: "cunning" }, [10], null), 3); });
  /* one that has somebody in its grip doesn't fly off and let go */
  group("with somebody in its claws", () => { const s = go("Wyvern", { ...EAGLE, about: ["seize"], ways: ["opens with a grab"], temper: "proud" }, { heroes: [A({ hp: 90 })], at: [[10, 5], [11, 5]] }); s.hold(0); s.turn(); is("it stays with that one", kinds().includes("fly"), false); });

  /* a Tiny one has no reach: it must come down into the space of the one it bites. 10 feet up, 5 feet to the side: down (10 feet of fall, 5 of movement, within the step across), a bite with what is left, and up again */
  group("a Tiny one in the air", () => { const s = go("Homunculus", { ...EAGLE, mind: "cunning" }, { heroes: [A(), A()], at: [[10, 5], [10, 6], [11, 5]] }, { hp: 30 }); s.turn(); s.k.memory.turn(s.i); engine.lift(s.i, 2); s.turn(() => { st.flew[s.i] = 0; }); is("it gets at them", [kinds()[0], blows() >= 1], ["fly", true]); });
  /* one that lies on the ground can't Fly: it gets up, and then it thinks of its wings */
  group("knocked down", () => { const s = go("Eagle", { ...EAGLE }, { heroes: [A(), A()], at: [[10, 5], [10, 6], [16, 5]] }, { hp: 30, dives: [] }); s.turn(() => { st.prone[s.i] = 1; }); is("up first, and nothing more yet", kinds(), ["stand"]); });
  /* the door is 6 squares off: two Strides of 25 feet. Through the air any edge of open ground will do, the nearest 5 squares off: 5 and one up, 30 feet: three Flys of 10. It runs */
  group("a poor flyer runs", () => { const s = go("Eagle", { ...EAGLE }, { heroes: [A(), A(), A()], at: [[12, 5], [12, 6], [12, 4], [17, 5]], setting: { exit: { sides: ["east"], at: Array.from({ length: 16 }, (_, y) => y * W + 23) } } }, { hp: 30, dives: [], speed: 25, squares: 5, fly: 10 }); s.turn(); s.turn(() => { s.hurt(26, 0); }); is("on its feet", [kinds()[0], kinds().includes("fly")], ["stride", false]); });
  /* a Fly ends no turn: whoever has come down thinks again with what is left of it */
  group("come down, it goes on", () => { let asked = 0, left = []; engine.playFight({ ...field([A(), Bird()], [[10, 5], [14, 5]]), ceiling: null }, { rounds: 1, flying: true, think: i => { if (i !== 1) return; asked++; left.push(st.left); if (asked === 1) flyTo([[14, 5, 0], [13, 5, 0], [12, 5, 0]]); } }); is("asked again with two actions left", [asked, left], [2, [3, 2]]); });

  /* ---- 4 THE HEROES ---- */
  group("heroes under a flyer out of reach", () => { const bow = { name: "Shortbow", bonus: 7, damage: "1d6", type: "piercing", traits: ["range-increment-60"] }, sword = { name: "Sword", bonus: 9, damage: "1d8+4", type: "slashing", traits: [] }; const set = (strikes, z, who = [[10, 5], [6, 5], [12, 5]]) => { engine.begin(field([A({ strikes }), soft(), Bird({ items: [melee("Beak", 7, "1d6", "piercing")] })], who), { flying: true }); engine.lift(2, z); st.round = 1; st.order[0] = 0; st.cur = 0; st.left = st.budget = 3; engine.clearPlan(); think(0); return kinds(); };
    is("one with a bow shoots", set([sword, bow], 4)[0], "strike"); });
  /* "stay together so the one apart isn't picked off; the plain heroes less well than the sharp ones": a fighter with a sword alone, 40 feet from his friends, the bird 30 feet up and nobody else to fight. The sharp one always goes back to them; the ordinary one runs about under the bird half the time. Beside his friends he waits with his shield up */
  group("a sword under a bird it can't reach", () => { const run = (skill, seed, x = 14) => { const s = heroes.find(h => h.role === "front-liner" && h.skill === skill), c = heroes.find(h => h.role === "caster" && h.skill === skill); engine.begin({ ...field([s, c, Bird({ fly: 60 })], [[x, 5], [6, 5], [x + 4, 5]]), seed }, { flying: true }); engine.lift(2, 6); st.round = 1; st.turns = 3; st.order[0] = 0; st.cur = 0; st.walked = 0; st.left = st.budget = 3; engine.clearPlan(); think(0); const k = kinds().findIndex(q => q === "stride"); return k < 0 ? (kinds().includes("raise") ? "waits, shield up" : "waits") : st.pa[k] < x ? "back to them" : "under it"; }, heroes = ["ordinary", "sharp"].flatMap(k => t.heroCards(k, 3));
    is("sharp: back to his friends, each time", Array.from({ length: 10 }, (_, k) => run("sharp", 50 + k)).every(a => a === "back to them"), true); const plain = Array.from({ length: 40 }, (_, k) => run("ordinary", 50 + k)).filter(a => a === "back to them").length; is("ordinary: now and then", plain > 8 && plain < 32, true);
    is("beside them already: he waits with his shield up", run("sharp", 50, 7), "waits, shield up"); });
}
