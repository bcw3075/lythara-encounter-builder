/* The scripted cases proved without Foundry: the judge names each planted fault, the runner plays a script's turns in order on a small stand-in for the
   bench, and every script is written in words both know. Called by test.mjs. */
import { factFails, judgeScript } from "./judge.mjs";
import { attachRounds, idIn } from "./rounds.mjs";
import { SCRIPTS } from "./scripts.mjs";
const copy = o => JSON.parse(JSON.stringify(o)), ROLES = ["me", "guard", "healer", "caster", "sneak", "champion", "also1", "also2"];

export async function scriptTests(check) {
  /* ---------- the scripts themselves ---------- */
  const FACT = new Set(["on", "has", "hasnt", "lost", "less", "hp", "temp", "effect", "noEffect", "dead", "moved", "card", "said", "offer", "times"]), DO = new Set(["strike", "margin", "n", "apply", "move", "hurt", "type", "give", "take", "press", "on", "at", "after"]), ids = new Set();
  for (const c of SCRIPTS) { const name = `${c.creature}/${c.id}`, facts = [], bad = []; if (ids.has(name)) bad.push("the same id twice"); ids.add(name); if (!c.check || !c.text) bad.push("no check or no text");
    const role = r => { if (!ROLES.includes(r) || (r.startsWith("also") && !c.also?.[Number(r[4]) - 1])) bad.push(`who is ${r}?`); };
    for (const t of c.turns) { role(t.who); if (t.steps && t.do) bad.push("steps and do in one turn"); if (t.steps && t.who !== "me" && !c.also?.[Number(t.who[4]) - 1]?.[2]?.run) bad.push(`${t.who} takes no plan`); facts.push(...(t.start ?? []), ...(t.end ?? []), ...(t.after ?? []).flat(), ...(t.do ?? []).flatMap(d => d.after ?? []));
      for (const s of t.steps ?? []) if (typeof s.target === "string") role(s.target.slice(1)); for (const d of t.do ?? []) { for (const k of Object.keys(d)) if (!DO.has(k)) bad.push(`do: ${k}?`); if (d.on) role(d.on); if (d.strike && typeof d.margin !== "number") bad.push("a Strike with no margin"); }
      for (const s of Object.values({ ...t.saves, ...t.startSaves })) if (!["fortitude", "reflex", "will"].includes(s.type) || !(s.dc > 0) || !/^(critical)?(success|failure)$/i.test(s.degree)) bad.push("a save without type, DC or degree"); }
    for (const f of facts) { for (const k of Object.keys(f)) if (!FACT.has(k)) bad.push(`fact: ${k}?`); if (f.on) role(f.on); else if (!f.card && !f.said && !f.offer) bad.push("a fact about nobody"); if (f.said) new RegExp(f.said); }
    if (!facts.length && !c.turns.some(t => t.refuse)) bad.push("nothing to judge"); check(`script ${name}`, !bad.length, bad); }

  /* ---------- the facts ---------- */
  const tok = (more = {}) => ({ sq: [6, 6], hp: 20, temp: 0, dead: false, conds: [], effects: [], ...more }), roles = { me: "M", guard: "T" };
  const span = (me = {}, t = {}, cards = [], offers = []) => ({ before: { tokens: { M: tok(), T: tok({ sq: [6, 7] }) } }, after: { tokens: { M: tok(me), T: tok({ sq: [6, 7], ...t }) } }, events: cards.map((_, i) => ({ k: "msg", id: `c${i}` })), offers, msgs: Object.fromEntries(cards.map((c, i) => [`c${i}`, { mods: [], text: "", ...c }])) });
  const holds = (n, f, s) => check(`fact holds: ${n}`, !factFails(f, s, roles, s.msgs), factFails(f, s, roles, s.msgs)), fails = (n, f, s) => check(`fact fails: ${n}`, !!factFails(f, s, roles, s.msgs), f), both = (n, f, yes, not) => { holds(n, f, yes); fails(n, f, not); };
  const G = v => [{ slug: "grabbed", value: v ?? null }];
  both("a condition", { on: "guard", has: "grabbed" }, span({}, { conds: G() }), span()); both("its value", { on: "guard", has: ["grabbed", 2] }, span({}, { conds: G(2) }), span({}, { conds: G(1) })); both("none", { on: "guard", hasnt: "grabbed" }, span(), span({}, { conds: G() }));
  both("nothing lost", { on: "guard", lost: 0 }, span(), span({}, { hp: 19 })); both("something lost", { on: "guard", lost: ">0" }, span({}, { hp: 19 }), span()); both("hit points", { on: "me", hp: 1 }, span({ hp: 1 }), span({ hp: 0 })); both("temporary ones", { on: "me", temp: ">0" }, span({ temp: 3 }), span());
  both("a shield's worth less", { on: "me", lost: "rolled", less: 3 }, span({ hp: 13 }, {}, [{ type: "damage-roll", rolls: [{ total: 10 }] }]), span({ hp: 10 }, {}, [{ type: "damage-roll", rolls: [{ total: 10 }] }]));
  both("down", { on: "me", dead: true }, span({ hp: 0, dead: true }), span({ hp: 1 })); both("a move", { on: "me", moved: 15 }, span({ sq: [8, 8] }), span({ sq: [6, 7] })); both("an effect", { on: "me", effect: "display" }, span({ effects: [{ name: "Effect: Inspiring Display", slug: "effect-inspiring-display" }] }), span());
  const atk = (map, more = 0) => ({ type: "attack-roll", token: "M", target: "T", outcome: "success", mods: [["str", 4, "ability"], ...(map ? [["multiple-attack-penalty", map, "untyped"]] : []), ...(more ? [["charge", more, "circumstance"]] : [])] });
  both("the attack penalty", { card: { type: "attack-roll", by: "me", map: -4 }, times: 1 }, span({}, {}, [atk(-4)]), span({}, {}, [atk(0)])); both("a charge's bonus", { card: { type: "attack-roll", by: "me", circumstance: 2 } }, span({}, {}, [atk(0, 2)]), span({}, {}, [atk(0)]));
  both("never said", { said: "now a miss", times: 0 }, span(), span({}, {}, [{ type: null, text: "The attack is now a miss." }])); both("an offer", { offer: "me", times: 1 }, span({}, {}, [], [{ token: "M" }]), span()); fails("a fact nobody knows", { on: "me", colour: "red" }, span());

  /* ---------- the runner, on a stand-in: three creatures' worth of rules, enough to go wrong in ---------- */
  const you = { label: "you", strikes: [{ id: "jaws", name: "Jaws" }], abilities: [{ id: "x9", name: "Worry" }], spells: [] };
  check("a name in the packet", idIn(you, "worry") === "x9" && idIn(you, "jaws") === "jaws" && idIn(you, "tail") === null);
  const bench = (fault = {}) => {
    const log = [], W = {}, ids = ["M", "T", "h", "c", "s", "p"]; let order = [], turn = 0, cards = {}, n = 0, tape = [], asked = 0, reacted = false; for (const id of ids) W[id] = tok({ sq: [ids.indexOf(id) * 2, 6], actor: null });
    const token = id => W[id] && ({ id, actor: { id, saves: { fortitude: { mod: 8 } }, system: { attributes: { hp: { value: W[id].hp } }, actions: [{ type: "strike", slug: "longsword", totalModifier: 9, item: { traits: new Set() } }] } } });
    const say = m => { const id = `m${++n}`; cards[id] = { mods: [], text: "", rolls: [], ...m }; tape.push({ k: "msg", id }); }, B = { q: {}, ask: async (page, op, d) => { log.push(`${page}.${op}`); if (op === "arm") { bench.face = d.q["*"]?.[0] ?? null; return true; } if (op !== "strike") return true;
      const face = bench.face, over = face + 9 - (d.n ? 5 : 0) - 18, out = over >= 0 ? "success" : "failure"; say({ type: "attack-roll", token: d.who, target: d.foe, dc: 18 + (fault.dc ?? 0), outcome: out, rolls: [{ total: over + 18 }] }); if (!reacted && !fault.sleeps) { reacted = true; say({ text: `It uses Nimble Dodge: the attack is ${over < 2 ? "now a miss" : "still a hit"}.` }); } return { degree: 2 }; } };
    const H = { PLAYER: "P", BRIDGE: "R", noise: () => [], loop: async () => {}, setScene: async () => ({ m: { id: "M" }, T: ids.slice(1).map(id => ({ id })), also: [] }), token, give: async (a, l) => { for (const x of l) W[a.id].conds.push({ slug: [x].flat()[0], value: [x].flat()[1] ?? null }); }, setHp: async (a, hp) => { W[a.id].hp = hp; },
      quiet: async () => {}, clearErrors: async () => {}, tapeOn: () => { tape = []; }, mark: () => tape.length, since: k => tape.slice(k), keepCards: (rec, ev) => { for (const e of ev) rec.msgs[e.id] = cards[e.id]; }, snap: () => copy({ tokens: Object.fromEntries(ids.map(id => [id, { ...W[id], name: id }])) }),
      begin: async l => { order = l; turn = 0; log.push(`begin ${l.join("")}`); }, now: () => order[turn], nextUp: () => order[(turn + 1) % order.length], next: async () => { turn = (turn + 1) % order.length; if (fault.lost) turn = 3; if (order[turn] === "M" && !fault.spent) reacted = false; }, planned: id => id === "M", latest: () => (asked ? { id: `r${asked}` } : null),
      asked: async () => ({ id: `r${++asked}`, packet: { you }, labels: { E1: "T" } }), submit: async (r, steps) => { H.steps = steps; return steps.some(s => s.item === "x9") && !W.T.conds.length ? { state: "requested", reason: fault.reason ?? "it has no hold on anyone" } : { state: "ready" }; }, subRecord: (rec, r, me, c) => ({ id: rec.id, case: c, creature: rec.creature, me, target: "T", party: ["T"], names: {}, items: {}, labels: r.labels, steps: [], msgs: rec.msgs }), runSteps: async () => {},
      ac: () => 18, agile: () => false, move: async (t, sq) => { W[t.id].sq = sq; }, hurt: async (t, k) => { W[t.id].hp = Math.max(0, W[t.id].hp - k); if (!W[t.id].hp && !fault.stands) W[t.id].dead = true; }, offers: () => [], press: async () => {}, finish: async () => {} };
    attachRounds(B, H); return { B, H, log };
  };
  const D = (margin, said, times, more = {}) => ({ strike: "longsword", margin, ...more, after: [{ said, times }] }), dodge = { id: "d", creature: "X", check: "K-19", text: "t", turns: [{ who: "guard", do: [D(1, "now a miss", 1), D(0, "Dodge", 0, { n: 1 })] }, { who: "me", steps: [{ do: "none" }] }, { who: "guard", do: [D(0, "now a miss", 1)] }] };
  const run = async (c, fault) => { const b = bench(fault), rec = await b.B.script(copy(c)); return { ...b, rec, say: rec.findings.map(f => `${f.check}/${f.sev}: ${f.sig}: ${f.got}`) }; };
  { const r = await run(dodge); check("runner: two rounds of dodging", !r.say.length, r.say); check("runner: the first named goes first, then the rest", r.log.includes("begin TMhcsp"), r.log); }
  for (const [n, fault, id] of [["a dodge that never comes", { sleeps: true }, "K-19/fault"], ["a reaction that doesn't come back", { spent: true }, "K-19/fault"], ["a die against another AC", { dc: 1 }, "RIG/unsure"], ["a turn that never comes", { lost: true }, "G-5/fault"]]) { const r = await run(dodge, fault); check(`${id} catches ${n}`, r.say.some(x => x.startsWith(id)), r.say); }
  const worry = { id: "w", creature: "X", check: "K-9", text: "t", turns: [{ who: "me", steps: [{ do: "ability", item: "worry", target: "$guard" }], refuse: true, why: "hold", end: [{ on: "guard", lost: 0 }] }] };
  { const r = await run(worry); check("runner: a refusal that is right", !r.say.length, r.say); check("runner: names become the packet's", r.H.steps[0].item === "x9" && r.H.steps[0].target === "E1", r.H.steps); }
  { const r = await run(worry, { reason: "it is too far away" }); check("a refusal for something else is unsure", r.say.length === 1 && r.say[0].startsWith("K-9/unsure"), r.say); }
  { const r = await run({ ...worry, pre: { guard: ["grabbed"] } }); check("K-9 catches a power taken without its requirement", r.say.some(x => x.startsWith("K-9/fault")), r.say); }
  { const r = await run({ ...worry, turns: [{ ...worry.turns[0], refuse: false }] }); check("K-10 catches a sound plan refused", r.say.some(x => x.startsWith("K-10/fault")), r.say); }
  { const r = await run({ ...worry, turns: [{ who: "me", steps: [{ do: "strike", item: "tail", target: "$guard" }], end: [] }] }); check("K-10 catches a Strike it isn't offered", r.say.some(x => x.startsWith("K-10/fault")), r.say); }
  const blow = { id: "f", creature: "X", check: "K-20", text: "t", pre: { hp: { me: 5 } }, turns: [{ who: "guard", do: [{ hurt: 5, on: "me", after: [{ on: "me", dead: true }] }, { move: [9, 9], after: [{ on: "guard", moved: 40 }] }] }] };
  { const r = await run(blow); check("runner: a blow and a move", r.say.length === 0, r.say); const s = await run({ ...blow, pre: {} }); check("K-20 catches one that stays up", s.say.some(x => x.startsWith("K-20/fault")), s.say); }

  /* what the module left to the GM isn't its fault */
  { const s = span(), S = { i: 0, step: { do: "ability" }, before: s.before, after: s.after, events: [{ k: "x" }], state: "done", note: "Play the rest from its card.", claim: {} }, rec = { id: "x", creature: "X", case: { id: "x", check: "K-9", turns: [{ who: "me", steps: [{}], after: [[{ on: "me", temp: ">0" }]] }] }, roles, msgs: {}, turns: [{ who: "me", items: [], start: s, end: s, plan: { state: "ready" }, me: { case: { steps: [{}], pre: {} }, me: "M", party: ["T"], msgs: {}, steps: [S], first: s.before } }] };
    check("a power left to the GM is counted, not faulted", judgeScript(rec).some(f => f.check === "K-9" && f.sev === "handed"), judgeScript(rec)); rec.turns[0].me.steps[0].note = null; check("the same with nothing said is a fault", judgeScript(rec).some(f => f.check === "K-9" && f.sev === "fault"), judgeScript(rec)); }
}
