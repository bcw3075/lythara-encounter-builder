/* The tests of steps N11a to N11c: the trial `thirds` (the owner's rule, 2026-12-29: "That 3rd action should almost never be used to make a 3rd attack until their + to hit is really good. The 3rd action is almost always a defence or utility action or one that doesn't have a penalty") and "Take Cover" (Player Core p. 418, https://2e.aonprd.com/Actions.aspx?ID=2307). Each expected answer was worked out from the rule's or the owner's words first; the working stands beside it.
   NOT TESTED HERE: the Step out of a flank and into one (`better`, `flankStep`), the clever one's Step away when hurt or with two on it, a shooter's Stride to shelter, heroes, the older trial `backs`, and the square trials N10a to N10f. */
import * as engine from "./engine.mjs";
import { think } from "./brains.mjs";
import { TRUNK, W } from "./maps.mjs";
const { DO, st, put } = engine;

export function thirdsTests(t) {
  const { is, group, hero, plain1, melee, field, bare } = t, bow = (bonus = 5) => melee("Bow", bonus, "1d8", "piercing", ["range-increment-60"]);
  const A = (o = {}) => hero("A", "front-liner", o), tree = (x, y) => { const c = bare(); c[y * W + x] = TRUNK; return c; };
  /* one round (or more): scripted turns by number, `turns[i][round - 1]`; `true` lets the planner think for it; what each did is kept, turn by turn, as the names of its actions */
  const play = (list, at, turns, o = {}) => { const did = {}, asked = {}, rec = [], watch = { begin() {}, turn() {}, end() {}, over() {}, answer() {}, after() {}, before(i, q) { (did[i] ??= []).push(engine.DO_NAME[st.pk[q]]); } };
    const r = engine.playFight(field(list, at, o.cells), { rounds: o.rounds ?? 1, rec, watch, thirds: o.thirds ?? true, faces: o.faces, think: i => { const n = st.round * 10 + i; if (asked[n]) return; asked[n] = 1; const f = turns[i]?.[st.round - 1]; if (f === true) think(i); else f?.(); } }); return { ...r, rec, did }; };
  const X = (items, o = {}) => plain1("X", { hp: 60, ...o }, items);
  /* THE PLACE: A at [2, 5], X at [9, 6], a trunk at [6, 5]. The line between their middles, (2.5, 5.5) to (9.5, 6.5), meets the trunk's square at its corner (6, 6): that grazes it, which is standard cover both ways */
  const at = [[2, 5], [9, 6]], wood = tree(6, 5);

  group("Take Cover, the rule", () => {
    is("without the trial there is no such action", play([A(), X([bow()])], at, { 1: [() => put(DO.COVER)] }, { cells: wood, thirds: false }).broke, "the mind chose a take cover the rules don't allow");
    is("with it: taken, for one action", (() => { const r = play([A(), X([bow()])], at, { 1: [() => put(DO.COVER)] }, { cells: wood }); return [r.broke ?? null, st.took[1]]; })(), [null, 1]);
    is("not twice in a turn: the second is not carried out", play([A(), X([bow()])], at, { 1: [() => { put(DO.COVER); put(DO.COVER); }] }, { cells: wood }).rec.filter(l => /Takes Cover/.test(l)).length, 1);
    /* "If you would have standard cover, you instead gain greater cover", +4 to AC: X has AC 15, behind the trunk 17, having Taken Cover 19. A shoots with +7 */
    const shot = took => { const a = A({ strikes: [{ name: "Bow", bonus: 7, damage: "1d8", type: "piercing", traits: ["range-increment-60"] }] }); const r = play([a, X([bow()])], at, { 1: [took ? () => put(DO.COVER) : () => {}, () => {}], 0: [() => {}, () => put(DO.STRIKE, 0, 1)] }, { cells: wood, rounds: 2 }); return Number(/against AC (\d+)/.exec(r.rec.find(s => /^\s*A .*Strikes with/.test(s)) ?? "")?.[1]); };
    is("AC 15: 17 behind the trunk, 19 having Taken Cover", [shot(false), shot(true)], [17, 19]);
    is("in the open it gains nothing here (the +2 beside a feature is not built)", (() => { const a = A({ strikes: [{ name: "Bow", bonus: 7, damage: "1d8", type: "piercing", traits: ["range-increment-60"] }] }); const r = play([a, X([bow()])], at, { 1: [() => put(DO.COVER), () => {}], 0: [() => {}, () => put(DO.STRIKE, 0, 1)] }, { rounds: 2 }); return Number(/against AC (\d+)/.exec(r.rec.find(s => /^\s*A .*Strikes with/.test(s)) ?? "")?.[1]); })(), 15);
    /* "This lasts until you move from your current space, use an attack action, become unconscious, or end this effect": a Step ends it, a Strike ends it; nothing done keeps it */
    const after = next => { play([A(), X([bow()])], at, { 1: [() => put(DO.COVER), next] }, { cells: wood, rounds: 2 }); return st.took[1]; };
    is("kept while it does nothing; ended by a Strike, by a Step", [after(() => {}), after(() => put(DO.STRIKE, 0, 0)), after(() => { put(DO.STEP, 10, 6); st.ps[0] = st.pathN; st.pl[0] = 2; st.path[st.pathN++] = 6 * W + 9; st.path[st.pathN++] = 6 * W + 10; })], [1, 0, 0]); });

  group("the third action", () => {
    /* X, level 1, shoots at +5: the planner guesses AC 15 and something for its level; the third shot at -10 needs far more than an 11: weak. Behind the trunk it has cover from A: two shots, then Take Cover. Without the trial: three shots */
    is("an archer in cover: two shots, then Take Cover", [true, false].map(thirds => play([A(), X([bow()])], at, { 1: [true] }, { cells: wood, thirds }).did[1]), [["strike", "strike", "take cover"], ["strike", "strike", "strike"]]);
    /* nothing to shelter behind within a Stride, nobody near, no shield, no Intimidation: "It still swings when nothing else fits" */
    is("an archer in the open still shoots a third time", play([A(), X([bow()])], at, { 1: [true] }).did[1], ["strike", "strike", "strike"]);
    /* "until their + to hit is really good": at +40 the third shot hits on anything: it is made, cover or no */
    is("a third shot that is likely to hit is made", play([A(), X([bow(40)])], at, { 1: [true] }, { cells: wood }).did[1], ["strike", "strike", "strike"]);
    /* the owner's pick: the sneaky and the cowardly hit twice and hop back. One beside A whose nature says so: two bites, a Step, and it ends out of A's reach (5 feet). A plain one of the same wits bites three times */
    const beside = [[5, 5], [6, 5]], sly = () => { const c = X(undefined); return { ...c, nature: { fights: { is: { slipsBack: true } } } }; };
    is("one that strikes and slips back", (() => { const r = play([A(), sly()], beside, { 1: [true] }); return [r.did[1], Math.max(Math.abs(st.x[1] - 5), Math.abs(st.y[1] - 5)) > 1]; })(), [["strike", "strike", "step"], true]);
    is("a plain one bites three times", play([A(), X(undefined)], beside, { 1: [true] }).did[1], ["strike", "strike", "strike"]);
    is("and so does the sly one without the trial", play([A(), sly()], beside, { 1: [true] }, { thirds: false }).did[1], ["strike", "strike", "strike"]); });
}
