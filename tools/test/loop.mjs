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
const NAMES = ["pausedAuto", "pauseBetween", "turnMovedOn", "runTurn", "doIt", "endAfter", "endsItself", "startAuto", "autoWaits", "save", "saveTurns", "request", "currentRequest", "catchUp", "missedTurns", "turnEnded", "noteHandled", "checkStalls", "pausedTill", "onTokenFlag", "turnReactions", "openReactions", "autoPause", "joinNote", "addNote", "waitingClear", "openAsksFor", "askReactions", "downNow", "strip", "rxWatch", "castAnswers", "refund", "dropFightFx", "counterSpent", "reactionUsed", "writeUsed"];
function world({ auto = true, steps = 3, requests = {}, order = ["m", "p"], extra = {}, turns = {} } = {}) {
  const log = [], flags = { run: true, auto }, tok = { id: "tm", name: "Wolf", object: {}, actor: { hitPoints: { value: 10 } }, getFlag: (_, k) => flags[k] };
  const other = { id: "tp", name: "Hero", actor: { hitPoints: { value: 10 } }, getFlag: () => null };
  const combatants = new Map(order.map(x => [x, { id: x, tokenId: x === "m" ? "tm" : `t${x}`, token: x === "m" ? tok : other }]));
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
export { world, check, sleep, good, bad };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { console.log(`turn loop: ${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0); }
