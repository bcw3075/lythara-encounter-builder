/* The tests of a monster's own abilities (abilities.mjs). Each expected answer is worked out from the ability's text in PF2e's data, quoted there, before running. The abilities are given to plain creatures by hand, so they are tested whether or not SIM_LAYERS is on.
   NOT TESTED HERE: the turns that set them up (modules.mjs: they weigh only in real places, see places.test.mjs and the counts in the design), reading them off the sheets (that needs SIM_LAYERS=1). */
import * as engine from "./engine.mjs";
import { OWN } from "./abilities.mjs";
import { W } from "./maps.mjs";
const { DO, st, put } = engine;

export function abilitiesTests(t) {
  const { is, group, hero, plain1, melee, field, bare } = t, bow = (name, bonus, more = []) => melee(name, bonus, "1d8", "piercing", ["range-increment-60", ...more]);
  const give = (c, ...names) => { const o = { ...c, strikes: c.strikes.map(s => ({ ...s })), areas: [...c.areas], versus: [...(c.versus ?? [])] }; for (const n of names) OWN[n].give(o, null); o.strikes.forEach((s, k) => { s.k = k; }); return o; };
  const X = (name = "X", items, o = {}) => plain1(name, { hp: 60, ...o }, items), A = (o = {}) => hero("A", "front-liner", o);
  const play = (list, at, turns, o = {}) => { const asked = {}, rec = [], r = engine.playFight(field(list, at, o.cells ?? bare()), { rounds: o.rounds ?? 1, rec, faces: o.faces, think: i => { const n = st.round * 10 + i; if (asked[n]) return; asked[n] = 1; turns[i]?.[st.round - 1]?.(); } }); return { ...r, rec }; };
  const step = (fx, fy, x, y) => { put(DO.STEP, x, y); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = fy * W + fx; st.path[st.pathN++] = y * W + x; };
  const ac = r => Number(/^\s*A .*against AC (\d+)/m.exec(r.rec.filter(l => /A .*Strikes with/.test(l)).join("\n"))?.[1]), hits = () => put(DO.STRIKE, 0, 1);

  group("a monster's own abilities", () => {
    /* Formation: +1 AC beside two friends or more. X has AC 15 */
    const line = (n, has = true) => ac(play([A(), has ? give(X(), "formation") : X(), X("Y"), X("Z")], [[5, 5], [6, 5], n > 0 ? [7, 5] : [12, 9], n > 1 ? [7, 6] : [14, 9]], { 0: [hits] }));
    is("Formation: AC 15 beside one friend, 16 beside two; without it 15", [line(1), line(2), line(2, false)], [15, 16, 15]);
    /* Bodyguard's Defense: +2 AC to the friend beside it until its next turn; gone when it is no longer beside him. Y guards X in round 1; A strikes in round 2, before Y's next turn */
    const guard = (at = [7, 6], gone = false) => play([A(), X(), give(X("Y"), "bodyguard's defense")], [[5, 5], [6, 5], at], { 2: [() => { put(DO.GUARD, 1); if (gone) step(7, 6, 8, 7); }], 0: [() => {}, hits] }, { rounds: 2 });
    is("Bodyguard's Defense: AC 15 becomes 17 while it is beside him, 15 again when it steps away", [ac(guard()), ac(guard([7, 6], true))], [17, 15]);
    is("it can be done beside him and not from afar", [guard().broke ?? null, (guard([12, 9]).broke ?? "") !== "" || !guard([12, 9]).rec.some(l => /stands guard/.test(l))], [null, true]);
    /* Bodyguard's Reprisal: whoever attacks the one it guards is struck, when he is in its reach; a reaction */
    const back = at => play([A(), X(), give(X("Y"), "bodyguard's defense", "bodyguard's reprisal")], [[5, 5], [6, 5], at], { 2: [() => put(DO.GUARD, 1)], 0: [() => {}, () => { hits(); hits(); }] }, { rounds: 2 }).rec.filter(l => /strikes back for/.test(l)).length;
    is("Bodyguard's Reprisal: once, though he attacks twice; not when he is out of its reach", [back([6, 6]), back([7, 6])], [1, 0]);
    /* Slink: a foe ends its movement beside it: it goes to where nobody is within 5 feet, a reaction */
    const snake = has => { play([A(), has ? give(X(), "slink") : X()], [[4, 5], [6, 5]], { 0: [() => step(4, 5, 5, 5)] }); return Math.max(Math.abs(st.x[1] - 5), Math.abs(st.y[1] - 5)) > 1; };
    is("Slink: it is gone from beside him; one without it stays", [snake(true), snake(false)], [true, false]);
    /* Battle Cry: orcs within 60 feet, itself included; nobody else */
    const orc = n => ({ ...X(n), traits: ["orc", "humanoid"] }), cry = (() => { const c = give(orc("X"), "battle cry"); const r = play([A(), c, orc("Y"), X("Z")], [[2, 2], [9, 5], [11, 5], [11, 7]], { 1: [() => put(DO.AREA, c.areas.length - 1, 9 + 5 * engine.AIM)] }); return [r.broke ?? null, r.rec.filter(l => / is better at attacks/.test(l)).length]; })();
    is("Battle Cry: the crier and the other orc, not the third who is no orc", cry, [null, 2]);
    /* Combat Grab: when the Strike hits, the hold is certain: no roll against Fortitude */
    const armed = X("X", [melee("Club", 40, "1d6", "bludgeoning")]); armed.strikes.forEach(s => { s.armed = true; }); const g = give(armed, "combat grab"), k = g.strikes.findIndex(s => s.act === "grab"), held = play([A(), g], [[5, 5], [6, 5]], { 1: [() => { put(DO.STRIKE, k, 0); put(DO.GRAB, k, 0); }] });
    is("Combat Grab: a hit holds, with nothing rolled", [k >= 0, st.held[0] > 0, held.rec.some(l => /tries to grab/.test(l))], [true, true, false]);
    /* Running Reload: a Stride or Step and the load for one action: shoot, move and load, shoot are three */
    const xb = c => { const s = c.strikes[0]; s.reload = 1; return c; }, kite = has => { const c = xb(has ? give(X("X", [bow("Crossbow", 5)]), "running reload") : give(X("X", [bow("Crossbow", 5)]))); const r = play([A(), c], [[2, 5], [12, 6]], { 1: [() => { put(DO.STRIKE, 0, 0); step(12, 6, 13, 6); put(DO.RELOAD, 0); put(DO.STRIKE, 0, 0); }] }); return r.rec.filter(l => /X .*Strikes with/.test(l)).length; };
    is("Running Reload: two shots with a move between; without it the second doesn't come", [kite(true), kite(false)], [2, 1]);
    /* Sentry's Aim: +1 to hit, and a friend in the way (lesser cover, +1 AC) doesn't count; two actions, so one more shot fits in the turn and no third. Y stands between X and A; A has the hero's AC */
    const sentry = give(X("X", [bow("Longbow", 5)]), "sentry's aim"), sa = sentry.strikes.findIndex(s => s.aims), shot = k => { const r = play([A(), sentry, X("Y")], [[2, 5], [12, 5], [7, 5]], { 1: [() => { put(DO.STRIKE, k, 0); put(DO.STRIKE, 0, 0); put(DO.STRIKE, 0, 0); }] }, { creatureCover: true }), m = r.rec.filter(l => /^\s*X .*Longbow/.test(l)).map(l => [Number(/\+ (\d+) = /.exec(l)?.[1] ?? 0), /lesser cover/.test(l)]); return [m.length, m[0]]; };
    is("Sentry's Aim: two shots in the turn, not three; the first at +6 past the friend in the way", [sa > 0, shot(sa), shot(0)], [true, [2, [6, false]], [3, [5, true]]]);
    /* Crossbow Precision: 1d8 once a round, on the first hit */
    is("Crossbow Precision is precision damage, once a round, with crossbows alone", (() => { const v = give(X("X", [bow("Crossbow", 5), bow("Longbow", 5)]), "crossbow precision").versus.at(-1); return [v.n, v.d, v.prec, v.once, v.only]; })(), [1, 8, true, true, [0]]);
  });
}
