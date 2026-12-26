/* The proof kit on made-up packets and a stand-in for the bridge's lane: node tools/sim/proof/proof.test.mjs. No network. */
import fs from "node:fs";
import { ARMS, EXTRA, INTENT, MAX_TOKENS, askFor, faultOf, natureOf, notesOf, packetFor, sample, systemFor, textFor, turnsIn, worstOf } from "./arms.mjs";
import { AT_ONCE, start } from "./proof.mjs";
import { factsOf, judge, unpack } from "./judge.mjs";
import { CAPS } from "../../../scripts/minds.mjs";
import { promptText } from "../../../scripts/prompt.mjs";

let pass = 0, fail = 0; const check = (what, ok, more = "") => { if (ok) pass++; else { fail++; console.log(`FAILED: ${what} ${more}`); } };
const natures = JSON.parse(fs.readFileSync(new URL("../natures/first-ten.json", import.meta.url))), prompt = promptText({ canDo: ["strike"], stepKinds: ["strike"] });
globalThis.game = { world: { id: "pf2-test" } };
const packet = (name, i, more = {}) => ({ schema: 25, mind: { pick: { mind: "cunning", discipline: "loose" }, pronoun: "it/it/its", mind: "Cunning", discipline: "Loose", started: "alert: it was ready." }, notebook: { remembers: ["E2 hurt it twice and was the last to hurt it."], side: "2 standing." },
  you: { label: "M1", name, square: [3, 3], size: "med", actionsLeft: 3, hp: `${i}/20`, speed: 25, strikes: [{ id: "jaws", name: "Jaws", reach: 5, damage: "1d6" }], abilities: [] }, allies: [],
  perceived: [{ label: "E1", state: "observed", square: [4, 3], size: "med", healthWord: "Perfectly Fine", distance: 5 }, { label: "E2", state: "observed", square: [6, 3], size: "med", healthWord: "Seen Better Days", distance: 15 }, { label: "E3", state: "observed", square: [3, 4], size: "med", healthWord: "Down", distance: 5 }],
  ground: { from: [0, 0], rows: Array(8).fill("........") }, round: i, note: null, done: [], ...more });
const fight = (names, rounds) => ({ turns: Array.from({ length: rounds }, (_, r) => names.map(name => ({ who: name, name, packet: packet(name, r + 1) }))).flat().map((t, n) => ({ n, ...t })) });

/* the arms */
for (const c of natures.creatures) { const a = packet(`${c.name} 2`, 1), was = JSON.stringify(a), b = packetFor("nature", a, natures), { mind: ma, ...ra } = a, { mind: mb, ...rb } = b;
  check(`${c.name}: only the mind block changes`, JSON.stringify(ra) === JSON.stringify(rb) && JSON.stringify(ma) !== JSON.stringify(mb) && JSON.stringify(a) === was);
  check(`${c.name}: the picks, the lines and Notes are the nature's, whole`, mb.pick.mind === c.lines.mind.pick && mb.pick.discipline === c.lines.discipline.pick && ["goesFor", "fightsBy", "givesUp", "knows"].every(k => mb[k] === c.lines[k].text) && mb.mind.endsWith(c.lines.mind.text) && mb.notes === notesOf(c) && mb.notes.includes(EXTRA[c.name]));
  check(`${c.name}: the caps`, mb.notes.length <= CAPS.sendNotes && ["mind", "goesFor", "fightsBy", "givesUp", "discipline", "knows"].every(k => mb[k].length <= CAPS.send + 20), mb.notes.length);
  check(`${c.name}: how the fight found it and its pronoun stay`, mb.started === ma.started && mb.pronoun === ma.pronoun);
  check(`${c.name}: today's packet is as recorded, and the intent arm's is the nature arm's`, packetFor("today", a, natures) === a && JSON.stringify(packetFor("intent", a, natures)) === JSON.stringify(b)); }
check("the instructions: the first two arms' are the module's, the third's differ only by the addition", systemFor("today", prompt) === prompt && systemFor("nature", prompt) === prompt && systemFor("intent", prompt) === `${prompt}\n\n${INTENT}`);
check("the addition is under 120 words", INTENT.split(/\s+/).length < 120, INTENT.split(/\s+/).length);
check("a creature without a nature has none", !natureOf(natures, "Goblin Pyro") && !natureOf(natures, "Boggard Warrior 2") && natureOf(natures, "Dire Wolf 3")?.name === "Dire Wolf");
check("an ask's id is one the bridge takes", /^[\w.:|-]{1,120}$/.test(askFor("today", { id: "p1", p: packet("Python", 1) }, { prompt, natures }).id));
check("the event is the old bench's", textFor("p1", { a: 1 }).endsWith('{"kind":"turn","requestId":"p1","packet":{"a":1}}'));

/* the sample */
{ const l = turnsIn(fight(["Dire Wolf", "Python", "Goblin Pyro"], 8), "f1"), s = sample(l, natures, { n: 6 }), x = s.map(id => l.find(y => y.id === id));
  check("the sample: only creatures with a nature, spread evenly, no two turns running", s.length === 6 && x.filter(y => y.who === "Dire Wolf").length === 3 && x.every(y => y.who !== "Goblin Pyro") && !x.some(a => x.some(b => a.who === b.who && b.k === a.k + 1)));
  check("the sample is the same for the same seed, whatever order the files come in", JSON.stringify(s) === JSON.stringify(sample([...l].reverse(), natures, { n: 6 })));
  check("turns running are taken when nothing else is left", sample(l, natures, { n: 99 }).length === 16);
  check("asked again in the middle of a turn, and the party's side, aren't used", turnsIn({ turns: [{ packet: packet("Python", 1, { note: "Asked again" }) }, { packet: { ...packet("Python", 1), you: { ...packet("Python", 1).you, side: "party" } } }, { packet: packet("Python", 2) }] }, "f").length === 1); }

/* the run, with a stand-in for the bridge */
const good = { text: '{"reason":"It wants to bring down E2, until it is hurt.","steps":[{"do":"strike","item":"jaws","target":"E2","why":"the \\"weak\\" one"}]}', stop: "end_turn", cost: 0.03, seconds: 5, in: 25000, cached: 20000, out: 900 };
const disk = (keep = {}, recs = [["a/f1.json", fight(["Dire Wolf", "Python"], 6)]]) => ({ keep, save: async (n, o) => { keep[n] = JSON.parse(JSON.stringify(o)); }, kept: async () => JSON.parse(JSON.stringify(keep)), records: async function* () { yield* recs; } });
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise(r => setImmediate(r)); };
const kit = (o = {}) => { globalThis.__proof = null; return start({ run: "t", prompt, natures, ceiling: 100, n: 6, io: o.io ?? disk(), ...o }); };
/* takes what is queued, as the lane does, and answers it with f(ask, how many were sent before it) */
const lane = f => { const L = { sent: [], most: 0, open: [] }; L.take = () => { L.open.push(...globalThis.__angelBench.queue.splice(0).map(a => { L.sent.push(a); return a; })); L.most = Math.max(L.most, L.open.length); };
  L.run = async () => { for (;;) { await settle(); L.take(); const a = L.open.shift(); if (!a) return; globalThis.__angelBench.answer({ id: a.id, ...f(a, L.sent.indexOf(a)) }); } }; return L; };
{ const K = await kit(), L = lane(() => good); check("rest() before one() sends nothing", !!(await K.rest()).refused && (await settle(), L.take(), L.sent.length === 0));
  await K.one(); await settle(); L.take(); check("one() sends exactly one call, the intent arm on the first turn", L.sent.length === 1 && L.sent[0].id.startsWith("intent|") && L.sent[0].system.endsWith(INTENT) && L.sent[0].maxTokens === MAX_TOKENS && !("effort" in L.sent[0]));
  check("rest() before the first answer sends nothing", !!(await K.rest()).refused); await L.run(); check("the first answer sends nothing more", L.sent.length === 1 && K.first().plan.steps.length === 1); check("one() twice sends nothing", !!(await K.one()).refused && (await L.run(), L.sent.length === 1));
  await K.rest(); await L.run(); const s = K.status(); check("rest() sends each of the others once, the same turns for every arm", s.done && s.sent === 18 && new Set(L.sent.map(a => a.id)).size === 18 && L.sent.length === 18 && ARMS.every(a => s.byArm[a] === 6), JSON.stringify(s)); check("dollars are the answers' own", Math.abs(s.dollars - 0.54) < 1e-9);
  const parts = Array.from({ length: K.pack().parts }, (_, i) => K.pack(i + 1)), r = unpack(parts); check("pack() comes back whole, without packets", r.answers.length === 18 && r.answers[0].plan.steps[0].why.includes('"weak"') && !JSON.stringify(r).includes("perceived"));
  const l = new Map(turnsIn(fight(["Dire Wolf", "Python"], 6), "f").map(x => [x.id, x])), j = judge(r, l, natures), id = Object.keys(j.sheets)[0];
  check("the sheets: one a turn, three plans, no arm named and no reason told, the key apart", Object.keys(j.sheets).length === 6 && /### X[\s\S]*### Y[\s\S]*### Z/.test(j.sheets[id]) && !/bring down E2|"weak"|today/.test(j.sheets[id]) && new Set(Object.values(j.key[id])).size === 3 && /bring down E2/.test(j.words[id]));
  check("the order is shuffled", new Set(Object.values(j.key).map(k => k.X)).size > 1); }
{ const K = await kit(), L = lane(() => good); await K.one(); await L.run(); await K.rest(); for (let i = 0; i < 30; i++) { await settle(); L.take(); if (L.sent.length > 5) break; if (L.open.length) globalThis.__angelBench.answer({ id: L.open.shift().id, ...good }); } await settle(); L.take();
  check("never more than four out", L.open.length === AT_ONCE && (await settle(), L.take(), L.open.length === AT_ONCE)); }
{ const K = await kit(), L = lane(() => good); await K.one(); await L.run(); let t = Date.now(); await K.rest(); await settle(); L.take(); check("a set of instructions not yet in the cache goes out alone", L.open.filter(a => !a.id.startsWith("intent|")).length === 1); }
for (const [what, bad, why] of [["an error", { error: "the API is busy", again: true }, /error/], ["an empty answer", { ...good, text: "" }, /empty/], ["a cut-off answer", { ...good, stop: "max_tokens" }, /cut off/], ["no plan", { ...good, text: "I would bite." }, /not a plan/], ["a refusal", { ...good, stop: "refusal" }, /stopped by refusal/], ["no price", { ...good, cost: null }, /no price/]]) {
  { const io = disk(), K = await kit({ io }), L = lane((a, i) => i === 0 ? bad : good); await K.one(); await L.run(); const r = await K.rest(); await L.run(); check(`${what} first: nothing more is sent`, L.sent.length === 1 && why.test(r.refused) && why.test(K.status().stopped), JSON.stringify(r));
    await K.settled(); const K2 = await kit({ io }); await K2.one(); await K2.rest(); await L.run(); check(`${what} first: a reload doesn't start it again`, L.sent.length === 1 && why.test(K2.status().stopped)); }
  { const K = await kit(), L = lane(() => good); await K.one(); await L.run(); await K.rest(); let before = null; for (let i = 0; i < 60; i++) { await settle(); L.take(); const a = L.open.shift(); if (!a) break; if (L.sent.length >= 7 && before === null) { before = L.sent.length; globalThis.__angelBench.answer({ id: a.id, ...bad }); } else globalThis.__angelBench.answer({ id: a.id, ...good }); }
    const s = K.status(); check(`${what} later: nothing more is sent, nothing asked twice, and what was out still counts`, L.sent.length === before && new Set(L.sent.map(a => a.id)).size === before && s.answered === before && s.out === 0 && why.test(s.stopped), JSON.stringify([before, s])); } }
{ const K = await kit(), L = lane(() => good); await K.one(); await L.run(); await K.rest(); await settle(); const n = globalThis.__angelBench.queue.length; K.stop(); check("what the bridge hadn't taken is taken back, and isn't counted as sent", n > 0 && globalThis.__angelBench.queue.length === 0 && K.status().sent === 1 && K.status().out === 0); }
{ const worst = worstOf(askFor("intent", { id: "p1", p: packet("Dire Wolf", 1) }, { prompt, natures })), limit = 2.2, dear = { ...good, cost: 0.4 }, K = await kit({ limit }), L = lane(() => dear); let top = 0; const f = globalThis.__angelBench.answer; await K.one(); await L.run(); await K.rest();
  for (;;) { await settle(); const s = K.status(); top = Math.max(top, s.dollars + s.heldFor); L.take(); const a = L.open.shift(); if (!a) break; f({ id: a.id, ...dear }); }
  const s = K.status(); check("the money stop: never more promised than LIMIT, and it stops before the call that could pass it", top <= limit && /money/.test(s.stopped) && s.dollars + worst > limit && s.dollars <= limit && !s.done, JSON.stringify([top, worst, s])); }
{ const io = disk(), K = await kit({ io }), L = lane(() => good); await K.one(); await L.run(); await K.rest(); await settle(); L.take(); await K.settled(); const out = L.open.length; const K2 = await kit({ io }), s = K2.status(); await K2.rest(); await settle();
  check("a page lost with calls out: they count at their most, and nothing more is sent", out > 0 && /lost/.test(s.stopped) && s.out === out && s.heldFor > 0 && globalThis.__angelBench.queue.length === 0); }
{ const io = disk(), K = await kit({ io }), L = lane(() => good); await K.one(); await L.run(); await K.settled(); const K2 = await kit({ io }); await K2.rest(); await L.run(); check("a reload between one() and rest() goes on from there", K2.status().done && L.sent.length === 18);
  check("the same RUN with another LIMIT is refused", await kit({ io, limit: 20 }).then(() => false, () => true)); }
{ const io = disk(), K = await kit({ io }), L = lane(() => good); io.save = async () => { throw new Error("disk full"); }; await K.one(); await L.run(); check("an ask that can't be written down isn't sent", L.sent.length === 0 && /disk full/.test(K.status().stopped)); }
{ game.world.id = "other"; check("PF2 Test only", await kit().then(() => false, e => /PF2 Test only/.test(e.message))); game.world.id = "pf2-test"; check("no CEILING, no start", await kit({ ceiling: undefined }).then(() => false, () => true)); }
check("a whole plan has no fault", faultOf(good) === null);

/* the facts */
{ const p = packet("Dire Wolf", 1), f = factsOf(p, { reason: "It flees.", steps: [{ do: "strike", item: "jaws", target: "E2" }, { do: "ability", item: "grab", target: "E2" }, { do: "flee", to: [0, 3] }] });
  check("facts: the signature power, the target, leaving, where it ends", f.signature && !f.firstTarget.nearest && f.firstTarget.weakestLooking && f.firstTarget.hurtItLast && !f.firstTarget.fallen && f.leaves && !f.yields && f.endsAt.nearestFoeFeet === 20 && f.endsAt.beganFeet === 5 && f.intents.includes("flee"), JSON.stringify(f));
  const g = factsOf(p, { reason: "", steps: [{ do: "strike", item: "jaws", target: "E3" }, { do: "say", intent: "yield" }] }); check("facts: the fallen, yielding, no intent", g.firstTarget.fallen && g.yields && !g.leaves && !g.intents.length && !g.signature); }
console.log(`${pass} passed, ${fail} failed.`); process.exit(fail ? 1 : 0);
