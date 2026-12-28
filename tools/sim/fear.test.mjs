/* The tests of FEAR (--natures, step N8g), of the mistakes that belong to a pack, of one whose own wounds decide and of a mindless one hurt from out of its sight. Each expected answer was read out of the owner's sentences before the code was there:
     "There is no simple, always do this or always do that"; "it needs to assess the situation in some way and make decisions based off of criteria". "Goblins are probably more inclined to run, orcs might not be."
     "If they are at more than 30% and just don't like the way the fight is going then ehhh.. But if they are running for help that's totally different."
   The natures here are MADE UP for the tests, on real stat blocks (`stage` in intent.test.mjs: heroes first, then the creature in question, then its friends). A friend is `cut down` in one blow from whole, through the same door the engine uses (memory.hurt, before the blow is taken off). */
import * as engine from "./engine.mjs";
import * as T from "./brain.table.mjs";
import * as V from "./events.mjs";
import fs from "node:fs";
import { structOf } from "./natures/all.mjs";
import { STRUCT } from "./natures/first-ten.struct.mjs";
import { stage } from "./intent.test.mjs";
import { SOLID, W } from "./maps.mjs";
const { st } = engine, F = await import("./fear.mjs").catch(() => ({})), Z = await import("./fearscore.mjs").catch(() => ({})), EAST = { exit: { sides: ["east"], at: Array.from({ length: 16 }, (_, y) => y * W + 23) } };
const WORDS = V.FEAR_WORDS ?? [];

export function fearTests(t, cards) {
  const { is, group, hero } = t, A = (o = {}) => hero("A", "front-liner", o), D = JSON.parse(fs.readFileSync(new URL("natures/all/giant-centipede.json", import.meta.url), "utf8")), card = n => cards.find(c => c.name === n);
  /* a creature of this card with a made-up nature: what is laid over the picks of one that is there */
  const made = (name, picks, o = {}) => { const q = structuredClone(D), c = { ...card(name), ...o, name: o.name ?? `A made-up ${name}` }; for (const [k, v] of Object.entries({ about: "bring down", wants: "driving them off", fallen: "leaves them", held: "lets go", cornered: "fights on", ...picks })) if (v === null) delete q.plays[k]; else if (k === "alsoGivesUp") q.plays[k] = v.map(is_ => ({ is: is_, from: "made up" })); else if (Array.isArray(q.plays[k])) q.plays[k] = [{ is: v, from: "made up" }]; else q.plays[k] = { is: v, from: "made up" }; return { ...c, nature: structOf(q, c), mind: picks.mind ?? c.mind, discipline: picks.discipline ?? c.discipline }; };
  const melee = c => ({ ...c, strikes: c.strikes.filter(s => !s.ranged) });
  const GOB = made("Goblin Warrior", { mind: "cunning", discipline: "loose", temper: "wild", givesUp: "when half its side is gone", goesFor: "near" }, { hp: 24 }), FOOT = melee(GOB);
  const STEADY = melee(made("Goblin Warrior", { mind: "cunning", discipline: "trained", temper: "steady", givesUp: "when badly hurt", goesFor: "near" }, { hp: 24, name: "A made-up steady goblin" })), WOLF = made("Wolf", { mind: "animal", discipline: "pack", temper: "wild", givesUp: "when half its side is gone", goesFor: "near" }, { hp: 24 });
  /* so many friends and heroes; the friends stand beside it, the first at its elbow; hero 0 beside it. east: the whole picture turned round, so that the way out is near */
  const near = [[5, 6], [4, 5], [4, 6], [4, 4], [3, 5]], field = (c, mates, foes = 2, o = {}) => stage(t, [c, ...(o.friends ?? []), ...cards], c.name, { heroes: Array.from({ length: foes }, (_, k) => A({ hp: 40, ...o.hero })), at: [...[[6, 5], [6, 6], [6, 4], [7, 7]].slice(0, foes), [5, 5]].map(([x, y]) => [o.east ? 24 - x : x, y]), friends: [...Array(mates).fill(c.name), ...(o.friends ?? []).map(f => f.name)], beside: (o.beside ?? near).map(([x, y]) => [o.east ? 24 - x : x, y]), setting: o.setting ?? null, ...(o.more ?? {}) });
  const cut = (s, j, by = 0) => { s.k.memory.hurt(j, by, st.hp[j], null); st.hp[j] = 0; s.gone(j); }, fear = s => s.k.will?.(s.i)?.fear ?? {}, act = s => { const f = fear(s); return f.act >= 0 && f.at === st.turns ? WORDS[f.act] : "fights on"; };
  /* its first turn; then its friend is cut down beside it, and its next */
  const seen = (c, mates, foes = 2, o = {}) => { const s = field(c, mates, foes, o); s.turn(); s.x = s.turn(() => { o.before?.(s); if (o.falls !== false) cut(s, s.i + 1); }); s.did = act(s); return s; };
  const gives = s => !["fights on", "takes heart again"].includes(s.did), sum = s => fear(s).sum;

  group("fear: a goblin whose friend is cut down beside it, the band otherwise whole", () => {
    is("two heroes over it: it gives way", gives(seen(FOOT, 3)), true);
    is("nobody has fallen: it fights on", seen(FOOT, 3, 2, { falls: false }).did, "fights on");
    is("more of its friends near: steadier", sum(seen(FOOT, 5, 2)) < sum(seen(FOOT, 2, 2)), true);
    const boss = made("Hobgoblin Soldier", { mind: "tactician", discipline: "trained", temper: "steady", givesUp: "when badly hurt", goesFor: "near" }, { name: "A made-up chief", level: 6, langs: card("Goblin Warrior").langs }), led = down => { const s = field(FOOT, 3, 2, { friends: [boss], beside: [[5, 6], [4, 5], [4, 6], [3, 4]] }); s.turn(); s.turn(() => { if (down) s.gone(s.i + 4); cut(s, s.i + 1); }); return s; }, up_ = led(false), gone = led(true);
    is("its leader stands: steadier than with the leader gone", [up_.k.will(up_.i).boss >= 0, sum(up_) < sum(gone)], [true, true]);
    is("itself hurt by a hard blow: shakier", sum(seen(FOOT, 5, 2, { before: s => s.hurt(10, 0) })) > sum(seen(FOOT, 5, 2)), true);
    is("many friends round it, one foe who is nearly down: it fights on", seen(FOOT, 5, 1, { before: () => { st.hp[0] = 4; } }).did, "fights on");
    is("it was its own blow that has just brought a foe down: steadier", (() => { const s = field(FOOT, 3); s.turn(); s.turn(() => { cut(s, s.i + 1); s.k.memory.hurt(1, s.i, st.hp[1], null); }); return sum(s); })() < sum(seen(FOOT, 3)), true); });
  group("fear: other kinds under the same sight", () => {
    is("a steadier goblin fights on", seen(STEADY, 3).did, "fights on"); is("a skeleton, a zombie: never, whatever they see", ["Skeleton Guard", "Zombie Shambler"].map(n => { const s = seen({ ...card(n), nature: STRUCT[n] }, 3, 3, { before: s => s.hurt(5, 0) }); return [s.did, fear(s).sum ?? 0]; }), [["fights on", 0], ["fights on", 0]]);
    /* "packs leave when the pack is losing, not from one death" */
    is("a wolf: one of four down, it fights on; half the pack gone, it leaves", [seen(WOLF, 3).did, (() => { const s = field(WOLF, 3, 4, { setting: EAST, east: true }); s.turn(); return s.turn(() => { cut(s, s.i + 1); cut(s, s.i + 2); }).intent; })()], ["fights on", "flee"]);
    is("one who never gives up isn't frightened either", F.quailsOf?.(made("Goblin Warrior", { mind: "simple", discipline: "loose", temper: "wild", givesUp: "never", goesFor: "near" })).by, 0);
    const by = c => F.quailsOf?.(c).by; is("timid more than a goblin, a goblin more than an orc, an orc more than nothing", (([a, b, c]) => a > b && b > c && c > 0)([made("Goblin Warrior", { mind: "simple", discipline: "loose", temper: "timid", givesUp: "when badly hurt", goesFor: "near" }), GOB, card("Orc") ?? card("Orc Warrior") ?? card("Hobgoblin Soldier")].map(by)), true); });
  group("fear: what it does is a matter of its place", () => {
    const shot = { ...GOB, strikes: GOB.strikes.some(s => s.ranged) ? GOB.strikes : card("Hobgoblin Archer").strikes }; const s = seen(shot, 3, 2); is("one that can shoot backs off or hangs back, and shoots or stands clear", ["backs away", "hangs back", "freezes"].includes(s.did), true);
    /* rooted: a friend at its elbow whole and then down in one blow, itself untouched, a foe beside it */
    is("untouched, and the blow fell beside it: it freezes, and its turn is lost", (s => [s.did, s.x.steps.length])(seen(FOOT, 3)), ["freezes", 0]);
    is("the same, but it was struck too: it gives ground", (s => [s.did, s.x.steps.some(x => /^to /.test(x))])(seen(FOOT, 3, 2, { before: s => s.hurt(8, 0) })), ["backs away", true]);
    /* walled in: column 7 and round it, nowhere to go */
    const box = t.bare(); for (let y = 3; y <= 8; y++) for (let x = 2; x <= 8; x++) if (x === 2 || x === 8 || y === 3 || y === 8) box[y * W + x] = SOLID; const far = seen(FOOT, 1, 3, { before: s => s.hurt(6, 0), more: { cells: box } }); is("cornered, with no way out of reach: it gives way all the same, and leaves no map", [gives(far), far.x.steps.includes("LEAVE")], [true, false]);
    /* "running for help is totally different" */
    const tells = melee(made("Goblin Warrior", { mind: "cunning", discipline: "loose", temper: "wild", givesUp: "when half its side is gone", goesFor: "near", afterFleeing: "fetches others" }, { hp: 24 })), lone = melee(made("Goblin Warrior", { mind: "cunning", discipline: "loose", temper: "wild", givesUp: "when half its side is gone", goesFor: "near", afterFleeing: "gone for good" }, { hp: 24 })), there = c => seen(c, 3, 3, { before: s => s.hurt(8, 0), setting: { ...EAST, help: { side: "east", at: EAST.exit.at, who: [7], near: "next room", rounds: 1, xp: 0 } } }).x.intent === "run for help"; is("others near by: it runs for them, if it is one who fetches anybody", [tells, lone].map(there), [true, false]); });
  group("fear: it passes", () => {
    const s = seen(FOOT, 3); const n = [sum(s)]; for (let k = 0; k < 3; k++) { s.turn(); n.push(sum(s)); } is("turn by turn, and it fights again", [n[0] > n[1], n.at(-1) === 0 || n.at(-1) < T.FEAR.least, act(s)], [true, true, "fights on"]);
    const q = seen(FOOT, 3), raw = fear(q).raw; q.turn(() => { st.dead[0] = st.out[0] = 1; st.hp[0] = 0; }); is("at once when the one who did it falls", [raw > 0, fear(q).raw < raw * T.FEAR.fades], [true, true]);
    is("never more than so many turns running", (() => { const s = field(FOOT, 5, 3); s.turn(); let run = 0, most = 0; for (let k = 1; k < 6; k++) { s.turn(() => { if (k < 5) cut(s, s.i + k); s.hurt(1, 0); }); run = act(s) === "fights on" || act(s) === "takes heart again" ? 0 : run + 1; most = Math.max(most, run); } return most <= T.FEAR.most; })(), true); });
  /* the owner's 15 and 30 percent: a fright alone doesn't take it off the map */
  group("fear: over 30% nobody leaves for good from fright alone", () => { const out = part => { const s = field(FOOT, 5, 3, { setting: EAST, east: true }); s.turn(); const x = s.turn(() => { s.hurt(24 - Math.ceil(24 * part), 0); cut(s, s.i + 1); }); return [x.intent === "flee", x.steps.includes("LEAVE")]; }; is("whole; at 60%; at 40%", [1, .6, .4].map(out), [[false, false], [false, false], [false, false]]); });
  /* "each fear act is an event with its causes" */
  group("fear: told with its causes", () => { const s = seen(FOOT, 3); is("what it had seen", (V.FRIGHT_WORDS ?? []).filter((_, k) => fear(s).bits >> k & 1).slice(0, 3).length > 1, true); const c = Z.makeFears?.(); c?.log.begin({ cards: [A(), { ...GOB, role: null }] }); c?.log.note(V.E.TURN, 1, 0, 0); c?.log.note(V.E.FEAR, 1, 5, 3); c?.log.over(); is("and counted", [c?.out.acts, c?.out.scared], [{ freezes: 1 }, 1]); });

  /* A PACK HUNTER'S WAY IS ONE TARGET TOGETHER: the mistakes that break that aren't its own */
  group("mistakes of a pack", () => { const troll = card("Forest Troll"), pack = { ...card("Wolf"), hp: 60, name: "A pack beast" }, three = (who, mates, hurt, at = [[7, 5], [5, 9], [5, 5]]) => { const s = stage(t, [who, ...cards], who.name, { mistakes: true, heroes: [A({ hp: 40 }), A({ hp: 40 })], at, friends: Array(mates).fill(who.name), beside: [[7, 6], [8, 5], [8, 6]] }); s.turn(); const x = s.turn(() => s.hurt(Math.round(hurt * 60), 1)), b = x.steps.find(q => / \d+$/.test(q)); return b ? Number(/\d+$/.exec(b)[0]) : -1; };
    is("stung by another while the pack is at the first: it stays with the pack", three(pack, 3, .2), 0);
    is("alone it turns on whoever stung it", three(pack, 0, .2), 1);
    is("one that hunts in no pack turns, though its friends are at the first", three({ ...troll, hp: 60, name: "A lone beast" }, 3, .2), 1); });
  /* "its own wounds decide, whatever becomes of the others" (a pick of the form) */
  group("one whose own wounds decide", () => { const dog = made("Wolf", { mind: "animal", discipline: "pack", temper: "timid", givesUp: "when badly hurt", goesFor: "near" }, { hp: 40, name: "A made-up cur" }), hound = made("Wolf", { mind: "animal", discipline: "pack", temper: "wild", givesUp: "never", goesFor: "near" }, { hp: 40, name: "A made-up hound" }), at = (c, part) => { const s = field(c, 3, 2, { setting: EAST, east: true }); s.turn(); return s.turn(() => s.hurt(40 - Math.round(40 * part), 0)).intent === "flee"; };
    is("at 20% it runs though all the others stand; whole it stays; one who never gives up stays", [at(dog, .2), at(dog, 1), at(hound, .2)], [true, false, false]); });
  /* a mindless one, hurt from where it can't look: seed 40547 */
  group("a mindless one hurt by somebody it can't see", () => { const cells = t.bare(); for (let y = 0; y < 14; y++) cells[y * W + 10] = SOLID; const s = stage(t, cards, "Zombie Shambler", { heroes: [A()], at: [[14, 5], [5, 5]], cells }); is("nobody has hurt it: it stands", s.turn().steps.length, 0); const x = s.turn(() => s.hurt(4, 0)), to = x.steps.map(q => /^to (\d+),(\d+)/.exec(q)).filter(Boolean); is("hurt: it goes that way", to.length > 0, true); });
}
/** On the real creatures' many fights. */
export function fearData({ is, group }, cards, by, { playRange, lineups, replay, run }) {
  const all = lineups.settingsFrom("all+help"), o = { from: 1, n: 3000, cards, by, check: false, packet: true, natures: true, mistakes: true, bands: true, settings: all };
  group("fear in real fights", () => { const r = playRange(o), f = r.fears, sum = m => Object.entries(f.minds[m] ?? {}).reduce((v, [k, n]) => v + (k === "turns" ? 0 : n), 0); is("no referee stop", r.breaks, {}); is("each act shows, and never by a mindless one", [WORDS.filter(w => !(f.acts[w] > 0)), sum("mindless")], [[], 0]); is("most turns are fought all the same", Object.values(f.acts).reduce((a, b) => a + b, 0) / Object.values(f.minds).reduce((a, m) => a + m.turns, 0) < .25, true); });
  group("the replay tells of fear", () => { let told = ""; for (let s = 1; s < 60 && !told; s++) { const x = replay("--seed", String(s), "--settings", "all", "--packet", "--natures"); told = /is afraid and [^\n]*: [^\n]+\./.exec(x)?.[0] ?? ""; } is("what it does and why", told.length > 20, true); });
}
