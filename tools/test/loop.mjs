/* The turn loop, run for real (0.67.2): `fight.mjs` needs Foundry, so its functions are cut out of the file by name and run against a small stand-in
   fight whose writes land late and are copies, as Foundry's do. Every name a function uses that isn't given here is a stand-in that does nothing.
   node tools/test/loop.mjs [path to another fight.mjs]: run it on an older file to see a check fail. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), FILE = process.argv[2] ?? path.resolve(HERE, "../../scripts/fight.mjs"), DIR = path.dirname(path.resolve(FILE));
const T = await import(pathToFileURL(path.join(DIR, "turn.mjs"))), B = await import(pathToFileURL(path.join(DIR, "brain.mjs"))), RX = await import(pathToFileURL(path.join(DIR, "react.mjs")));
const LINES = fs.readFileSync(FILE, "utf8").split("\n"), STARTS = LINES.flatMap((l, i) => { const m = /^(?:export )?(?:(?:async )?function\*? (\w+)|(?:const|let) (\w+))/.exec(l); return m ? [[m[1] ?? m[2], i]] : []; });
const cut = name => { const k = STARTS.findIndex(([n]) => n === name); if (k < 0) return ""; const from = STARTS[k][1], next = STARTS[k + 1]?.[1] ?? LINES.length;
  /* to its closing line, else to the next declaration, less the comment that heads that one */
  let e = from + 1; while (e < next && !/^(\}|\/\*|\/\/|Hooks)/.test(LINES[e])) e++; if (e < next && LINES[e].startsWith("}")) e++;
  return LINES.slice(from, e).join("\n").replace(/^export /, ""); };
let good = 0, bad = 0; const check = (name, ok, extra = "") => { if (ok) good++; else { bad++; console.log("FAIL", name, extra); } };
const sleep = ms => new Promise(r => setTimeout(r, ms)), ID = "lythara-encounter-builder";
const NAMES = ["pausedAuto", "pauseBetween", "turnMovedOn", "runTurn", "doIt", "endAfter", "endsItself", "startAuto", "autoWaits", "save", "saveTurns", "request", "currentRequest", "catchUp", "missedTurns", "turnEnded", "noteHandled", "checkStalls", "pausedTill", "onTokenFlag", "turnReactions", "openReactions", "autoPause", "joinNote", "addNote", "waitingClear", "openAsksFor", "askReactions", "downNow", "strip", "rxWatch", "castAnswers", "refund", "dropFightFx", "counterSpent", "reactionUsed", "writeUsed", "onSocket", "hitBack", "caughtOut", "waitReadied"];
/** Foundry's Collection: a Map that walks its values. */
class Coll extends Map { [Symbol.iterator]() { return this.values(); } map(f) { return [...this.values()].map(f); } filter(f) { return [...this.values()].filter(f); } find(f) { return [...this.values()].find(f); } some(f) { return [...this.values()].some(f); } }
function world({ auto = true, steps = 3, requests = {}, order = ["m", "p"], extra = {}, turns = {} } = {}) {
  const log = [], flags = { run: true, auto }, tok = { id: "tm", name: "Wolf", object: {}, actor: { hitPoints: { value: 10 } }, getFlag: (_, k) => flags[k] };
  const other = { id: "tp", name: "Hero", actor: { hitPoints: { value: 10 } }, getFlag: () => null };
  const combatants = new Coll(); for (const [k, v] of order.map(x => [x, { id: x, tokenId: x === "m" ? "tm" : `t${x}`, token: x === "m" ? tok : other }])) combatants.set(k, v);
  let data = { requests: { r: { state: "ready", combatantId: "m", tokenId: "tm", round: 1, turn: 0, pos: 0, log: {}, labels: {}, steps: Array.from({ length: steps }, () => ({ do: "x" })) }, ...requests }, ...turns };
  const put = (o, key, v) => { const ks = key.split("."); let at = o; for (const k of ks.slice(0, -1)) at = at[k] ??= {}; const l = ks.at(-1);
    const plain = x => x && typeof x === "object" && !Array.isArray(x); if (plain(v)) { at[l] ??= {}; for (const [k, y] of Object.entries(v)) put(at[l], k, y); } else at[l] = v; };
  const combat = { id: "c", started: true, round: 1, turn: 0, combatants, turns: [...combatants.values()], get combatant() { return this.turns[this.turn]; }, getFlag: () => data,
    async update(change) { const c = structuredClone(change); await sleep(4); data = structuredClone(data);   /* Foundry reads its flags anew after each write: what a run read before stays as it was */
      for (const [k, v] of Object.entries(c)) put(data, k.replace(`flags.${ID}.turns.`, ""), v); }, async nextTurn() { log.push("nextTurn"); this.turn++; if (this.turn >= this.turns.length) { this.turn = 0; this.round++; } } };
  const combats = new Map([["c", combat]]); combats.filter = f => [...combats.values()].filter(f); combats.contents = [combat];
  const game = { paused: false, combats, time: { get serverTime() { return Date.now(); } }, user: { isGM: true, name: "Bridge" }, messages: { contents: [] } };
  const given = { ...T, ...B, ...RX, ID, HUD: "hud", RESUMABLE: ["ready", "running", "held", "stopped", "saves"], END_MS: 30, console, setTimeout, clearTimeout, structuredClone, game, sleep, clock: () => Date.now(), running: new Set(), ending: new Set(), condLater: new Set(), queued: new Set(), stepAsks: new Map(), turnOf: new Map(), startsDone: new Map(), lastTurn: new Map(), HOLD_MS: 1000,
    turns: () => data, isRunner: () => true, sceneOf: () => ({ tokens: new Map([["tm", tok], ["tp", other]]) }), ensureScene: async () => true, tidOf: c => c?.tokenId ?? null, keepManual: (s, c) => c, voiced: (c, t, w) => w, fights: () => [combat], P: () => ({}), reactionsClear: async () => true,
    STEALTH_WORD: {}, POSTURES: { x: true }, isMove: () => false, runPosture: async (c, id, i) => { log.push(`step ${i}`); await sleep(10); return "next"; }, lookAgain: async () => ({ changes: [] }), readyWindow: async () => ({ w: "ok" }), readyEnd: () => null, revealsBefore: () => false, revealsAfter: () => false, honestHiding: async () => [], honestWords: () => "", squareOf: () => [0, 0],
    barrierByLabel: () => null, saveArrived: () => false, untouched: T.untouched, yieldOf: () => null, eventChange: () => ({}), reactionTimer: () => 20, whole: x => x, REACT_POLL: 40, game_: null, settings: null, autoPause: () => .15, mapSquares: () => [10, 10], ...extra };
  const fake = new Proxy(function () {}, { get: (t, k) => k === "then" ? undefined : k === Symbol.toPrimitive ? () => "" : k === Symbol.iterator ? function* () {} : fake, apply: () => Promise.resolve(undefined) });
  const env = new Proxy(given, { has: (t, k) => typeof k === "string" && !(k in globalThis), get: (t, k) => k === Symbol.unscopables ? undefined : k in t ? t[k] : fake });
  const src = NAMES.filter(n => !(n in extra) && n !== "autoPause").map(cut).join("\n");
  const names = NAMES.filter(n => new RegExp(`(function\\*? |const |let )${n}\\b`).test(src));
  const f = new Function("env", `with (env) { return (function () { ${src}\nreturn { ${names.join(", ")} }; })(); }`)(env);
  return { f, combat, get data() { return data; }, log, flags, tok, game, given, req: () => data.requests.r };
}
{ const w = world(); await w.f.doIt(w.combat, "r"); await sleep(120); check("lp-1 an Auto turn runs every step once and ends itself", w.log.join() === "step 0,step 1,step 2,nextTurn", w.log.join()); check("lp-2 the turn's end is marked with its last step", w.req().autoEnd === true && w.req().state === "done"); }
{ const w = world(); const run = w.f.doIt(w.combat, "r"); await sleep(60); w.game.paused = true; await sleep(350); await w.combat.update({ [`flags.${ID}.turns.requests.r.hold`]: true }); await run;
  check("lp-3 Hold while the game is paused holds the turn, never leaves it running", w.req().state === "held" && w.req().hold === false && w.log.join() === "step 0", `${w.req().state} ${w.log.join()}`); }
{ const w = world(); const run = w.f.doIt(w.combat, "r"); await sleep(60); w.game.paused = true; await sleep(250); w.flags.auto = false; w.game.paused = false; await run; await sleep(60);
  check("lp-4 Auto unticked while the game is paused: the next step waits for Next step", w.req().state === "ready" && w.req().pos === 1 && w.log.join() === "step 0", `${w.req().state} ${w.log.join()}`); }
{ const w = world(); const run = w.f.doIt(w.combat, "r"); await sleep(70); w.flags.auto = false; await run; await sleep(60);
  check("lp-5 Auto unticked in the pause between two steps: the next step waits", w.req().state === "ready" && w.req().pos === 1 && w.log.join() === "step 0", `${w.req().state} ${w.log.join()}`); }
{ const w = world(); const run = w.f.doIt(w.combat, "r"); await sleep(60); w.game.paused = true; await sleep(250); w.combat.turn = 1; await run;
  check("lp-6 the turn passed while the game is paused: stopped with a word", w.req().state === "stopped" && /turn moved on/.test(w.req().note ?? "") && w.log.join() === "step 0", `${w.req().state} ${w.req().note}`); }
{ const w = world(); w.game.paused = true; await w.f.catchUp(w.combat); await sleep(50); const before = w.log.join(); w.game.paused = false; await sleep(1200);
  check("lp-7 the runner reloads while Auto waits out a pause: the turn goes on at unpause", before === "" && w.log.join() === "step 0,step 1,step 2,nextTurn", w.log.join()); }
for (const [why, more] of [["a card for the GM", { gmWait: true }], ["a Hold", { hold: true }]]) { const w = world({ requests: { r: { state: "ready", combatantId: "m", tokenId: "tm", round: 1, pos: 1, log: {}, labels: {}, steps: [{ do: "x" }, { do: "x" }], ...more } } }); await w.f.catchUp(w.combat); await sleep(120);
  check(`lp-8 ${why} still waits for her after a reload`, w.log.join() === "" && w.req().state === "ready", w.log.join()); }
{ const w = world({ auto: false }); await w.f.catchUp(w.combat); await sleep(80); check("lp-9 without Auto a reload starts nothing", w.log.join() === ""); }
{ const fell = []; const w = world({ order: ["a", "b", "m", "p"], turns: { handled: { cid: "a", round: 1 }, reacted: { tm: { round: 1 }, tb: { round: 1 }, tp: { round: 1 }, ta: { round: 1 } }, rx: { tb: { by: "module" } } }, extra: { fallIfAloft: async (c, prev) => { fell.push(prev.combatantId); } } });
  w.combat.turn = 2; w.data.requests = {}; await w.f.catchUp(w.combat); await sleep(60);
  check("lp-10 turns passed while the runner was away: the reactions of the creatures whose turn began are back, the others' stay spent", w.data.reacted?.tm === null && w.data.reacted.tb === null && w.data.rx.tb === null && !!w.data.reacted.tp && !!w.data.reacted.ta, JSON.stringify(w.data));
  check("lp-11 and the last turn it had handled ends as any (a fall), once", fell.join() === "a" && w.data.handled?.cid === "m", fell.join());
  await w.f.catchUp(w.combat); check("lp-12 a second load with nothing missed does nothing", fell.length === 1); }
{ let marked = 0; const w = world({ requests: { r: { state: "running", combatantId: "m", tokenId: "tm", round: 1, pos: 1, since: Date.now() - 600000, log: {}, steps: [{ do: "x" }] } }, extra: { eventChange: () => { marked++; return {}; }, lookCheck: async () => {} } });
  w.game.paused = true; await w.f.checkStalls(); const inPause = marked; w.game.paused = false; await w.f.checkStalls(); const after = marked;
  const v = world({ requests: { r: { ...w.req() } }, extra: { eventChange: () => { marked++; return {}; }, lookCheck: async () => {} } }); await v.f.checkStalls();
  check("lp-13 Auto waiting out the game's pause is no stall; the same wait with no pause is", inPause === 0 && after === 0 && marked === 1, `${inPause} ${after} ${marked}`); }
{ const w = world(); w.data.requests.r.state = "done"; w.data.requests.r.pos = 3; w.game.paused = true; w.f.endAfter(w.combat, "r"); await sleep(60); w.game.combats.delete("c"); w.game.paused = false; await sleep(400);
  check("lp-14 a fight deleted while its finished turn waited out a pause: no next turn", w.log.join() === "", w.log.join()); }
/* ---------- the party's reactions ---------- */
const row = (id, token, more = {}) => ({ id, token, actor: `a${token}`, name: token, slug: "reactive-strike", reaction: "Reactive Strike", to: "player", users: ["u1"], ...more });
for (const falling of [true, false]) { const w = world({ extra: { answerersOf: () => ["u1"], gateWords: () => "", untilFor: () => 0, moverName: () => "It", KNOWN: RX.KNOWN } }); w.tok.actor.hitPoints.value = 0; if (falling) Object.assign(w.data.requests.r, { reaction: { falling: true }, turnOf: "m" });
  let done = false; const run = w.f.askReactions(w.combat, "r", 0, "before", "attack", w.tok, [row("x", "tp", { slug: "nimble-dodge" })]).then(r => (done = r)); await sleep(300); const open = !done; if (open) await w.combat.update({ [`flags.${ID}.turns.requests.r.react.answers.x`]: "done" }); const r = await run;
  check(falling ? "lp-15 a Strike as it falls is made at 0 HP: the question stays open for its answer" : "lp-16 an ordinary question closes when the monster goes down", falling ? open && r.list?.[0]?.answer === "done" : !open && r.list?.[0]?.answer === "continue", JSON.stringify(r)); }
{ const react = { key: "before", step: 0, until: Date.now() - 5, answers: { a: "react", d: "pass" }, list: [row("a", "tp"), row("b", "tp"), row("c", "tq"), row("d", "tz")] }, w = world({ requests: { r: { state: "running", react } } });
  const late = w.f.openAsksFor("u1"); w.data.requests.r.react.until = 0; const now = w.f.openAsksFor("u1");
  check("lp-17 a reload after React was pressed brings its Done window back, countdown over or not, and not that character's other rows", late[0]?.list.map(x => `${x.id}${x.pressed ? "+" : ""}`).join() === "a+" && now[0]?.list.map(x => `${x.id}${x.pressed ? "+" : ""}`).join() === "a+,c" && !w.f.openAsksFor("u2").length, JSON.stringify([late, now])); }
{ const w = world({ requests: { r: { state: "running", react: { key: "k", answers: { a: "react" }, list: [row("a", "tp")] } } } }); w.game.users = new Map([["p1", { isGM: false }], ["p2", { isGM: false }]]); w.game.actors = new Map([["atp", { testUserPermission: () => true }]]);
  const say = async answer => { w.f.onSocket({ t: "answer", combat: "c", request: "r", key: "k", row: "a", answer }, "p2"); await sleep(20); return w.req().react.answers.a; };
  const pass = await say("pass"), again = await say("react"), done = await say("done"); check("lp-18 another owner's Pass doesn't take back a React being used; Done ends it", pass === "react" && again === "react" && done === "done", [pass, again, done].join()); }
{ const cast = [], spent = [], mk = (id, slug, reaction) => ({ id, token: id, name: id, slug, reaction, gate: "cast", answer: "done", rank: 3, spell: { entryId: "e", spellId: "s", rank: 3 } });
  const w = world({ turns: { rx: { tp: { by: "module", reaction: "Nullify" }, tq: { by: "module", reaction: "Shadow Siphon" } } }, extra: { castReaction: async (c, id, x) => { cast.push(x.id); }, Roll: class { async evaluate() { return this; } total = 5; dice = []; async toMessage() {} }, watched: f => f(), addNote: async (c, id, t) => { spent.push(t); }, KNOWN: RX.KNOWN, esc: x => x, pro: x => x, spellFor: () => null, ChatMessage: { implementation: { getSpeaker: () => ({}) } },
    sceneOf: () => ({ tokens: new Map(["tp", "tq"].map(id => [id, { id, name: id, actor: { hitPoints: { value: 20 }, update: async () => {} } }])) }) } });
  const r = await w.f.castAnswers(w.combat, "r", 0, { rank: 3, itemName: "Fear" }, w.tok, [mk("tp", "nullify", "Nullify"), mk("tq", "shadow-siphon", "Shadow Siphon")], { name: "Fear", rank: 3, monster: "It" });
  check("lp-19 a second counterer that wasn't needed casts nothing and has the reaction back", r === "countered" && cast.join() === "tp" && w.data.rx.tq === null && !!w.data.rx.tp, `${r} ${cast} ${JSON.stringify(w.data.rx)} ${spent.join("|")}`);
  check("lp-20 the counterers' spells aren't cast as the question closes", ["nullify", "shadow-siphon"].every(s => RX.KNOWN[s].deferCast)); }
{ const gone = [], fx = (id, rxEnd, rxBy) => ({ id, getFlag: (_, k) => ({ rxEnd, rxBy })[k] }), body = (id, list) => ({ id, uuid: id, itemTypes: { effect: list }, deleteEmbeddedDocuments: async (_, ids) => { gone.push(...ids); } });
  const w = world(); w.tok.actor = body("A", [fx("a1", "own", "tp"), fx("a2", "byTurn", "tp"), fx("a3", "fight", "tp"), fx("a4")]); const hero = { id: "tp", actor: body("B", [fx("b1", "ownEnd")]) }; w.combat.combatants.get("p").token = hero;
  await w.f.dropFightFx?.(w.combat, hero); const left = gone.splice(0).sort().join(); await w.f.dropFightFx?.(w.combat); const over = gone.sort().join();
  check("lp-21 a creature leaving the fight takes its timed reaction effects with it, and those counted on its turns", left === "a2,b1", left); check("lp-22 the fight's end takes off every timed one, never a lasting one or another's effect", over === "a1,a2,b1", over); }
{ const crits = []; for (const d of [0, 1, 3]) { const w = world({ extra: { monsterSave: async () => d, SAVE_MULT: [2, 1, .5, 0], esc: x => x, enemyName: () => "the wolf", watched: f => f(), ChatMessage: { implementation: { getSpeaker: () => ({}) } }, CONFIG: { Dice: { rolls: [class DamageRoll { static name = "DamageRoll"; async evaluate() { return this; } alter() { return this; } async toMessage() {} }] } } } });
    w.tok.actor.applyDamage = async () => {}; await w.f.hitBack(w.tok, "1d6[fire]", { by: w.tok, why: "x", save: "reflex", dc: 15, onCrit: async () => { crits.push(d); } }); }
  check("lp-23 a critical failure against damage sent back brings its extra effect, nothing else does", crits.join() === "0", crits.join()); }
{ const w = world({ requests: { r: { state: "running", combatantId: "m", tokenId: "tm", round: 1, turn: 0, readied: { tokens: ["tp"], names: ["Hero"] } } } }); let out = null; w.f.waitReadied(w.combat, "r").then(v => (out = v)); await sleep(60); await w.combat.update({ [`flags.${ID}.turns.requests.r.hold`]: true }); await sleep(320); check("lp-24 Hold ends the wait for a readied action", out === "held", String(out)); if (!out) w.data.requests.r.state = "manual"; await sleep(300); }
export { world, check, sleep, good, bad };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { console.log(`turn loop: ${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0); }
