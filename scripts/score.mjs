/* The score card (0.70.0): how a fight ran, counted from its own record. Pure: no Foundry globals. `scoreOf` reads the Combat's turns flag, the one the
   History reads (history.mjs), and answers every number; `scoreHTML` words them for the top of the History and for the saved page. `tlEntry` is the one
   stamp the runner adds to writes it makes anyway. A number the record can't prove is null, and `notKnown` says why. Design and reasons: docs/features/score.md. */
import { apiTotal, apiTotalWords, cents } from "./route.mjs";
import { owedAll, owedCounts, owedWords, unsureOffer, wentWrong, wrongWords } from "./owed.mjs";

/* ---------- the timeline: one short entry for each change of a request's state or step ---------- */
const LETTER = { requested: "q", submitted: "s", ready: "r", running: "g", saves: "v", held: "h", stopped: "x", manual: "m", done: "d", fled: "f" };
const TL_MOST = 48;
/** The entry for a change to a request, or null when nothing it follows changed: `<state><pos>[a][~a<ms>][~p<ms>][~c<ms>]`, "!" in front when the
    runner's page reloaded before it. auto: the creature's Auto box now; carried: { a, p, c } waits in ms since the last entry (Auto's own pause, a
    reaction question, a choice). */
export function tlEntry(stored, change, { auto = false, carried = null, reloaded = false } = {}) {
  if (!stored || !change) return null;
  if (change.gaveUp === true && !stored.gaveUp && Object.keys(stored.tl ?? {}).length < TL_MOST) return `x${stored.pos ?? 0}`;   /* no change of state, but from here the turn is the GM's */
  if (!("state" in change || "pos" in change)) return null;
  const state = change.state ?? stored.state, pos = change.pos ?? stored.pos ?? 0;
  if (state === stored.state && pos === (stored.pos ?? 0) && !("extend" in change && change.extend)) return null;
  if (Object.keys(stored.tl ?? {}).length >= TL_MOST) return null;
  if (state === "ready" && (change.gmWait ?? stored.gmWait)) auto = false;   /* Auto never runs past a step the GM has to finish: that wait is hers */
  const ms = k => carried?.[k] > 0 ? `~${k}${Math.round(carried[k])}` : "";
  return `${reloaded ? "!" : ""}${LETTER[state] ?? "g"}${pos}${auto ? "a" : ""}${ms("a")}${ms("p")}${ms("c")}`;
}
const readTl = (tl = {}) => Object.entries(tl ?? {}).map(([k, v]) => { const m = /^(!?)([a-z])(\d+)(a?)((?:~[apc]\d+)*)$/.exec(String(v)), at = parseInt(k, 36); if (!m || !Number.isFinite(at)) return null;
  return { at, broken: !!m[1], s: m[2], pos: +m[3], auto: !!m[4], ...Object.fromEntries([...m[5].matchAll(/~([apc])(\d+)/g)].map(x => [`c_${x[1]}`, +x[2]])) }; }).filter(Boolean).sort((a, b) => a.at - b.at);

/* ---------- how a turn ended ---------- */
/** Notes a turn stops with because the turn itself went on (someone pressed Next turn): the GM's choice, not a fault. */
export const MOVED_ON = /turn moved on|token (?:is gone|was removed)/i;
/** Notes a turn stops with when Angel couldn't go on. A unit test reads every stop in fight.mjs and fails on one that is in neither list. */
export const HANDED_BACK = /play (?:the rest|it) yourself|press Do it|gone from the map|the earth barrier|hasn't been done|may not have finished|is done\. Check|couldn't open|runner|by hand/i;
const TOO_MANY = /re-plan \d+ this turn/;
/** The kinds a GM can mark a turn with ("that was wrong"), in the words of the History. */
export const WRONG = { rule: "A rule or a condition", odd: "An odd choice", hiding: "Hiding or sneaking", power: "A player's ability or reaction", other: "Something else" };
export const wrongKey = key => String(key).replace(/\./g, "_");

function outcomeOf(parts, open) {
  const L = parts.at(-1), pressed = Object.values(L.presses ?? {}), forced = reason => ({ outcome: "forced", reason: String(reason ?? "").replace(/\s*Play it yourself\.?$/, "").trim() || "no reason given" }), yours = how => ({ outcome: "yours", how });
  if (L.gaveUp) return forced(L.verdict);
  if (/^Couldn't do/.test(L.verdict ?? "")) return forced(L.verdict);
  if (L.handedOff && (L.state === "manual" || L.leftWaiting)) return forced(L.handedOff.reason);
  if (L.leftWaiting && L.stall) return forced(`no plan after ${Math.round((L.stall.waited ?? 0) / 1000)} seconds`);
  if (L.why && !L.replanned && TOO_MANY.test(L.note ?? "")) return forced("too many new plans in one turn");
  if (!L.packet && !L.kept && L.note && L.state !== "done" && !open) return forced(L.note);
  if (L.state === "stopped" && !open) return MOVED_ON.test(L.note ?? "") ? yours("the turn moved on") : forced(L.note);
  if (L.state === "stopped" && L.note && !MOVED_ON.test(L.note)) return forced(L.note);
  if (L.endedBy) return yours("End turn");
  if (L.state === "manual") return yours(pressed.some(p => p.do === "Play it myself") ? "Play it myself" : "Angel unticked");
  if (L.leftWaiting) return yours("moved on before the plan came");
  if (["done", "fled"].includes(L.state)) return { outcome: "done" };
  return open ? { outcome: "open" } : yours("the turn moved on");
}

/* ---------- numbers ---------- */
/** A list of seconds in the words' terms: `usual` (the middle one) and `slowest` from five on, `least` and `most` below that. */
export function spread(list) {
  const v = list.filter(Number.isFinite).sort((a, b) => a - b), n = v.length, mid = n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
  return { n, usual: n >= 5 ? mid : null, slowest: n >= 5 ? v[n - 1] : null, least: n ? v[0] : null, most: n ? v[n - 1] : null, sum: v.reduce((a, b) => a + b, 0) };
}
export const reasonKey = r => String(r ?? "").replace(/^Step \d+: /, "").replace(/\[[^\]]*\]/g, "[]").replace(/\d+/g, "#").trim().slice(0, 60);
const LONGEST = 30 * 60000, HEAP = { t: "module", q: "plan", s: "module", g: "module", v: "people", h: "you", x: "you", f: "you", m: "yours" };

/** The seconds of one turn, or null with the reason. marks: every turn change; pz: the game's pauses [from, to]. */
function secondsOf(turn, parts, marks, pz, comesBack = false) {
  const tls = parts.map(p => readTl(p.tl)); if (tls.some((t, i) => !t.length && !["requested", "manual"].includes(parts[i].state)) || (!marks.length && !tls.flat().length)) return { why: "played before 0.70.0, or before it was installed" };
  if (tls.flat().some(e => e.broken)) return { why: "Angel's page was reloaded during it" };
  const mine = marks.filter(m => m.key === `${turn.round}.${turn.cid}`), start = turn.back ? mine.at(-1) : mine[0];
  if (!start || start.guess) return { why: "its start isn't in the record" };
  if (mine.length > 1 && !turn.back && !comesBack) return { why: "the turn order was stepped back" };
  /* the next turn's start; for a finished turn with none in the record (the last of the fight), its own last stamp */
  /* a turn that already was, marked again while this one goes on: the order moved under it (a creature that dropped changes its place), it didn't end */
  const own = Math.max(0, ...parts.map(p => p.at ?? 0), ...tls.flat().map(e => e.at)), before = new Set(marks.filter(m => m.at <= start.at).map(m => m.key));
  const next = marks.find(m => m.at > start.at && !(before.has(m.key) && own > m.at + 1000)), L = parts.at(-1), end = next ? next.guess ? null : next.at : L.state === "done" ? tls.at(-1)?.at(-1)?.at ?? null : null;
  /* a new plan is asked for a moment before the old one's last stamp is written: it counts from that stamp */
  const ev = [{ at: start.at, s: "t" }]; parts.forEach((p, i) => { ev.push({ at: Math.max(p.nbAt ?? p.at ?? start.at, i ? tls[i - 1].at(-1)?.at ?? 0 : 0), s: "q" }); ev.push(...tls[i]); }); ev.sort((a, b) => a.at - b.at);
  const inside = end == null ? ev : ev.filter(e => e.at <= end); if (end != null) inside.push({ at: end, s: "end" });
  const s = { plan: 0, module: 0, people: 0, you: 0, pause: 0, paused: 0, yours: 0 }, back = ms => ms == null || ms < 0 || ms > LONGEST ? null : ms / 1000; let split = true;
  for (let i = 0; i < inside.length - 1; i++) {
    const a = inside[i], b = inside[i + 1], ms = b.at - a.at; if (ms < 0 || ms > LONGEST) return { why: "a clock jumped" };
    const heap = a.s === "r" ? (a.auto ? "module" : "you") : a.s === "d" ? (L.autoEnd ? "pause" : "you") : HEAP[a.s] ?? "module";
    const over = Math.min(ms, pz.reduce((n, [f, t]) => n + Math.max(0, Math.min(t, b.at) - Math.max(f, a.at)), 0)); let left = ms - over; s.paused += over;
    for (const [k, to] of [["c_a", "pause"], ["c_p", "people"], ["c_c", "people"]]) if (b[k]) { if (b[k] > left + 300 && !over) split = false; const m = Math.min(left, b[k]); s[to] += m; left -= m; }
    s[heap] += left;
  }
  const at = l => inside.find(e => e.s === l)?.at, out = { toPlan: at("r") ? back(at("r") - start.at) : null, toFirstAction: at("g") ? back(at("g") - start.at) : null, toEnd: end == null ? null : back(end - start.at - s.paused) };   /* the game's own pauses are nobody's time */
  return { ...out, ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, split ? v / 1000 : null])), handedAt: ["x", "m"].map(at).filter(Boolean).map(a => back(a - start.at))[0] ?? null, ...(split ? end == null ? { why: "its end isn't in the record" } : {} : { why: "its timings don't fit together" }) };
}

/** Things in a turn worth a GM's look, from its own steps and results: codes of DOUBTS. Never a fault by itself. */
export const DOUBTS = { unknown: "the record doesn't show how one action came out", back: "it moved and ended where it began", nothing: "it tried to hide and nothing changed", repeat: "Angel made the same mistake twice in its plans" };
function doubtsOf(parts) {
  const out = new Set(), steps = parts.flatMap(p => (p.steps ?? []).map((s, i) => ({ s, rec: p.log?.[i] ?? {}, done: i < (p.pos ?? 0) })).filter(x => x.done));
  for (const { s, rec } of steps) { if ((rec.started && s.do === "strike" && !rec.attack && !rec.flat) || (rec.castStarted && !rec.cast)) out.add("unknown"); if (["hide", "sneak"].includes(s.do) && rec.applied === "none") out.add("nothing"); }
  const went = steps.filter(x => x.rec.moved?.to), from = went[0]?.s.from, to = went.at(-1)?.rec.moved.to; if (went.length > 1 && from && to && from[0] === to[0] && from[1] === to[1] && !steps.some(x => ["strike", "spell", "ability", "interact"].includes(x.s.do))) out.add("back");
  const keys = parts.flatMap(p => Object.entries(p.refused ?? {}).filter(([k]) => +k >= 1).map(([, x]) => reasonKey(x.reason))); if (new Set(keys).size < keys.length) out.add("repeat");
  return [...out];
}
/** Actions whose result the module left to the GM in a turn: a card to apply. */
const byHand = parts => parts.flatMap(p => (p.steps ?? []).filter((s, i) => { const r = p.log?.[i]; return r && (r.gm === true || (s.mode === "card" && (r.cast || r.posted) && !(r.flat && !r.flat.ok))); })).length;
const GO = /^(Do |Pass the turn|Finish the plan|Next step$)/;

/** The whole score of a fight. t: the Combat's turns flag. fight: { round, turn, current, order: [{ id, tokenId, name, npc }] }, as the History builds it.
    opts: names (tokenId to name), say(why) words for a new plan's cause, uptoRound (later rounds are left out), build, route, lookId. */
export function scoreOf(t = {}, fight = {}, { names = {}, say = null, uptoRound = Infinity, build = null, route = null, lookId = null } = {}) {
  t = t ?? {}; const order = fight.order ?? [], reqs = Object.entries(t.requests ?? {}).filter(([, r]) => r && Number.isFinite(r.round) && r.round <= uptoRound).map(([id, r]) => ({ id, ...r, ...(r.presses ? { presses: Object.fromEntries(Object.entries(r.presses).filter(([, p]) => !p?.owed)) } : {}) }))   /* her Done and Skip on what was left to her are counted with it, not as presses (0.72.0) */.sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  const marks = Object.entries(t.marks ?? {}).map(([k, v]) => { const m = /^(\d+)\.([^.]+)(\.g)?$/.exec(String(v)); return m ? { at: parseInt(k, 36), key: `${m[1]}.${m[2]}`, guess: !!m[3] } : null; }).filter(x => x && Number.isFinite(x.at)).sort((a, b) => a.at - b.at);
  const pz = Object.entries(t.pz ?? {}).map(([k, ms]) => [parseInt(k, 36), parseInt(k, 36) + Number(ms)]).filter(x => x.every(Number.isFinite)), uses = Object.values(t.apiUse ?? {}).filter(Boolean), costOf = ids => { const u = uses.filter(x => ids.includes(x.requestId) && Number.isFinite(x.cost)); return u.length ? u.reduce((n, x) => n + x.cost, 0) : null; };
  const byKey = new Map(); let passed = 0; const reactions = reqs.filter(r => r.reaction && !r.reaction.hand && !r.skipped && !r.lapsed && !r.stepped).length;
  for (const r of reqs) { if (r.reaction || !r.combatantId) continue; const key = `${r.round}.${r.combatantId}${r.afterDelay ? ".back" : ""}`; if (!byKey.has(key)) byKey.set(key, []); byKey.get(key).push(r); }
  const ids = new Set(reqs.map(r => r.id)), left = owedAll(t, fight).filter(x => ids.has(x.rec.r)), offers = reqs.filter(unsureOffer), keyOf = r => r.reaction ? `${r.round}.react.${r.id}` : `${r.round}.${r.combatantId}${r.afterDelay ? ".back" : ""}`;
  const turns = [];
  for (const [key, parts] of byKey) {
    if (parts.every(p => p.passed)) { passed++; continue; }
    const L = parts.at(-1), c = order.find(x => x.id === L.combatantId), party = c ? !c.npc : (L.packet ?? L.kept)?.you?.side === "party", open = L.round === fight.round && L.combatantId === fight.current && !parts.some(p => p.delayed) && !["done", "manual"].includes(L.state);
    const o = outcomeOf(parts, open), sec = secondsOf({ round: L.round, cid: L.combatantId, back: !!L.afterDelay }, parts, marks, pz, byKey.has(`${L.round}.${L.combatantId}.back`)), ids = parts.map(p => p.id);
    const thinks = uses.filter(u => ids.includes(u.requestId) && u.kind !== "choice" && Number.isFinite(u.seconds)), thinking = thinks.length ? thinks.reduce((n, u) => n + u.seconds, 0) : (n => n || null)(parts.reduce((n, p) => n + (p.by?.usage?.seconds ?? 0), 0));
    const handOver = sec.plan != null && thinking != null ? Math.max(0, sec.plan - thinking) : null, tl = parts.flatMap(p => readTl(p.tl)), g = tl.filter(e => e.s === "g"), auto = g.length ? (g.every(e => e.auto) ? "on" : g.some(e => e.auto) ? "mixed" : "off") : null;
    const pressed = parts.flatMap(p => Object.values(p.presses ?? {})), ended = o.outcome === "done" && !L.autoEnd && !open ? 1 : 0, needed = (auto === "off" ? tl.filter((e, i) => e.s === "g" && !["g", "v"].includes(tl[i - 1]?.s)).length : 0) + ended, extraBy = {}; let all = pressed.length + ended;
    const plus = (k, n = 1) => { if (n > 0) extraBy[k] = (extraBy[k] ?? 0) + n; };
    const took = pressed.filter(p => p.do === "Play it myself").length; all -= took;   /* taking a turn over is counted as that, never as a press too many */
    for (const p of pressed) if (!GO.test(p.do ?? "") && p.do !== "Play it myself") plus(p.do ?? "?"); plus("a step's button pressed again, or after a Hold", Math.max(0, all - needed) - Object.values(extraBy).reduce((n, x) => n + x, 0));
    turns.push({ key, round: L.round, tokenId: L.tokenId, name: c?.name ?? names[L.tokenId] ?? "A monster", party, parts: parts.length, ...o,
      flags: ["escaped", "delayed", "yielded"].filter(k => parts.some(p => p[k])), byHand: byHand(parts), owed: owedCounts(left.filter(x => ids.includes(x.rec.r))), doubts: doubtsOf(parts), wrong: t.wrong?.[wrongKey(key)] ?? null,
      refused: parts.flatMap(p => Object.entries(p.refused ?? {}).filter(([k]) => +k >= 1).map(([k, x]) => ({ k: +k, reason: String(x?.reason ?? ""), reasonKey: reasonKey(x?.reason) }))), nudged: parts.filter(p => p.refused?.[0]).length, secondPair: parts.some(p => p.autoAgain) ? 1 : 0, plans: parts.reduce((n, p) => n + Object.keys(p.refused ?? {}).length + (p.plan && !p.gaveUp ? 1 : 0), 0),
      replans: parts.filter(p => p.parent).map(p => { const was = parts.find(q => q.id === p.parent), key4 = s => [s.do, s.item, s.target, s.to, s.targets].map(x => JSON.stringify(x) ?? "").join(), a = (was?.steps ?? []).slice(was?.pos ?? 0).map(key4), b = (p.steps ?? []).map(key4);
        return { cause: (p.why ?? []).map(w => `${w.who}:${w.what}`).join(), words: say ? say(p.why ?? []) : null, byGm: (p.why ?? []).some(w => w.who === "gm"), sameRest: a.length && b.length ? a.join("|") === b.join("|") : null }; }),
      s: { ...sec, thinking, handOver, runner: sec.module != null && (handOver != null || thinking == null) ? sec.module + (handOver ?? 0) : null }, presses: { auto, all, needed, extra: Math.max(0, all - needed), extraBy }, cost: costOf(ids) });
  }
  const seen = new Set(marks.map(m => m.key)), marked = new Set(marks.map(m => +m.key.split(".")[0]));   /* a round with turn starts in the record names who had a turn: not one who joined later, nor one the tracker skips */
  const played = []; for (let round = 1; round <= Math.min(fight.round ?? 0, uptoRound); round++) order.forEach((c, i) => { if (c.npc && !byKey.has(`${round}.${c.id}`) && (!marked.has(round) || seen.has(`${round}.${c.id}`)) && !(round === fight.round && i >= (fight.turn ?? 0))) played.push(`${round}.${c.id}`); });
  const mine = turns.filter(x => !x.party), ran = mine.filter(x => x.outcome !== "open"), timed = ran.filter(x => x.outcome === "done"), of = k => ran.filter(x => x.outcome === k), group = (list, key, more = () => ({})) => { const m = new Map(); for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, { n: 0, ...more(x) }); m.get(k).n++; } return Object.fromEntries([...m].sort((a, b) => b[1].n - a[1].n)); };
  const refused = ran.flatMap(x => x.refused), replans = ran.flatMap(x => x.replans), whole = timed.filter(x => x.s.toEnd != null), sec = k => spread((k === "toPlan" || k === "toFirstAction" ? timed : whole).map(x => x.s[k])), pressOf = a => { const l = ran.filter(x => x.presses.auto === a), by = {}; for (const x of l) for (const [k, n] of Object.entries(x.presses.extraBy)) by[k] = (by[k] ?? 0) + n; return { turns: l.length, needed: l.reduce((n, x) => n + x.presses.needed, 0), extra: l.reduce((n, x) => n + x.presses.extra, 0), extraBy: by }; };
  const priced = ran.filter(x => x.cost != null), notKnown = Object.entries(group(timed.filter(x => x.s.why), x => x.s.why)).map(([why, x]) => `How long ${x.n} turn${x.n === 1 ? "" : "s"} took: ${why}.`);
  return { v: 1, build, route, round: fight.round ?? 0, turns, total: { ran: of("done").length + of("forced").length, yours: { n: of("yours").length, by: group(of("yours"), x => x.how) }, forced: { n: of("forced").length, of: ran.length, list: of("forced").map(x => ({ key: x.key, name: x.name, round: x.round, reason: x.reason, after: x.s.handedAt ?? null })) }, done: of("done").length, passed, played: played.length, reactions, partyTurns: turns.length - mine.length, open: mine.length - ran.length,
    refused: { n: refused.length, plans: ran.reduce((n, x) => n + x.plans, 0), byReason: group(refused, x => x.reasonKey, x => ({ reason: x.reason })) }, nudges: ran.reduce((n, x) => n + x.nudged, 0), secondPairs: ran.reduce((n, x) => n + x.secondPair, 0),
    replans: { n: replans.length, byGm: replans.filter(x => x.byGm).length, sameRest: replans.filter(x => x.sameRest).length, byCause: group(replans, x => x.words ?? x.cause) }, byHand: ran.reduce((n, x) => n + x.byHand, 0),
    /* list: what came to nothing (its round is over and nobody closed it) or went onto the wrong creature */
    owed: { ...owedCounts(left, offers), list: left.filter(x => (!x.end && !x.live) || wentWrong(x.rec)).map(x => ({ key: keyOf({ id: x.rec.r, ...x.req }), name: x.rec.bn ?? names[x.req?.tokenId] ?? "A monster", round: x.req?.round, wrong: wentWrong(x.rec), text: wentWrong(x.rec) ? wrongWords(x.rec, { past: true }) : owedWords(x.rec).text })) },
    s: Object.fromEntries(["toPlan", "toFirstAction", "toEnd", "plan", "thinking", "handOver", "module", "runner", "people", "you", "pause", "paused"].map(k => [k, sec(k)])), presses: { off: pressOf("off"), on: pressOf("on"), mixed: pressOf("mixed").turns },
    cost: { fight: uses.some(u => Number.isFinite(u.cost)) ? apiTotal(uses).cost ?? null : null, perTurn: priced.length ? priced.reduce((n, x) => n + x.cost, 0) / priced.length : null, look: lookId ? costOf([lookId]) : null, n: priced.length, words: apiTotalWords(apiTotal(uses)) },
    wrong: turns.filter(x => x.wrong).map(x => ({ key: x.key, name: x.name, round: x.round, kind: x.wrong.kind })), doubts: ran.filter(x => x.doubts.length).map(x => ({ key: x.key, name: x.name, round: x.round, doubts: x.doubts })) },
    byMonster: Object.fromEntries([...new Set(ran.filter(x => x.outcome !== "yours").map(x => x.tokenId))].map(id => { const l = ran.filter(x => x.tokenId === id); return [id, { name: l[0].name, ran: l.filter(x => ["done", "forced"].includes(x.outcome)).length, forced: l.filter(x => x.outcome === "forced").length, yours: l.filter(x => x.outcome === "yours").length, refused: l.reduce((n, x) => n + x.refused.length, 0), toEnd: spread(l.filter(x => x.outcome === "done").map(x => x.s.toEnd)) }]; })), notKnown };
}

/* ---------- the card ---------- */
const s0 = x => `${Math.round(x)}`, many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, cut = (x, n = 110) => { x = String(x ?? "").replace(/\s+/g, " ").trim(); return x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x; };
const LOOKS = 8, words = list => { const l = list.filter(Boolean); return l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`; };
/** What a GM should look at, each with the turn it happened in: [{ key, text }]. The ones Angel couldn't finish first, then her own marks, then the doubts. */
export function scoreLooks(score, { named = x => x } = {}) {
  const T = score.total, who = x => `${x.name}, round ${x.round}`;
  const rows = new Map(), add = (x, text) => rows.has(x.key) ? rows.get(x.key).text += ` ${text.replace(/^./, c => c.toUpperCase())}` : rows.set(x.key, { key: x.key, text: `${who(x)}: ${text}` });   /* one row a turn */
  for (const x of T.forced.list) add(x, `handed back to you${x.after != null ? ` after ${s0(x.after)} s` : ""}. ${cut(named(x.reason)).replace(/^./, c => c.toUpperCase()).replace(/[.…]?$/, m => m || ".")}`);
  for (const x of T.owed?.list ?? []) add(x, x.wrong ? cut(x.text, 160) : `left for you and never marked done: ${cut(x.text, 140)}`);
  for (const x of T.wrong) add(x, `you marked it wrong (${(WRONG[x.kind] ?? WRONG.other).toLowerCase()}).`);
  for (const x of T.doubts) add(x, `${x.doubts.map(d => DOUBTS[d]).join("; ")}.`);
  return [...rows.values()];
}
/** The card's lines: [text], what happened first and the numbers after. */
export function scoreLines(score) {
  const T = score.total, out = [], add = text => out.push(text), was = (n, one, more) => n === 1 ? one : more; if (!score.turns.length && !T.played) return out;
  add([T.ran ? T.forced.n ? T.ran === 1 ? "Angel couldn't finish her one monster turn and handed it back to you." : `Angel finished ${T.done} of ${many(T.ran, "monster turn")} and handed ${T.forced.n} back to you.` : `Angel ran ${many(T.ran, "monster turn")} and finished ${was(T.ran, "it", "them all")}.` : "", T.yours.n ? `You chose to take over ${T.yours.n}.` : "", T.played ? `${many(T.played, "monster turn")} ${was(T.played, "was", "were")} played without Angel.` : "", T.open ? `${many(T.open, "turn")} ${was(T.open, "is", "are")} still going.` : ""].filter(Boolean).join(" ") || "Angel ran no monster turn yet.");
  const plans = [T.refused.n ? `${T.refused.n} of Angel's ${many(T.refused.plans, "plan")} broke a rule and ${was(T.refused.n, "was", "were")} sent back.` : "", T.replans.n ? `Angel planned again in the middle of a turn ${many(T.replans.n, "time")}${T.replans.sameRest ? ` (${T.replans.sameRest} came out the same)` : ""}.` : "", T.byHand && !T.owed?.made ? `${many(T.byHand, "result")} ${was(T.byHand, "was", "were")} left for you to apply from ${was(T.byHand, "its card", "their cards")}.` : ""].filter(Boolean); if (plans.length) add(plans.join(" "));
  const O = T.owed; if (O?.made) add(`${many(O.made, "thing")} ${was(O.made, "was", "were")} left for you to do: ${words([O.seen ? `the module saw ${O.seen} done` : "", O.ticked ? `you did ${O.ticked} yourself` : "", O.skipped ? `you skipped ${O.skipped}` : "", O.gone ? `${O.gone} ${was(O.gone, "was", "were")} no longer needed` : "", O.open ? `${O.open} ${was(O.open, "isn't", "aren't")} marked done` : ""])}.${O.wrong ? ` ${O.wrong} went onto the wrong creature first.` : ""}`);   /* 0.72.0 */
  const S = T.s, end = S.toEnd, first = [S.toPlan.usual != null ? `plan ready at ${s0(S.toPlan.usual)} s` : "", S.toFirstAction.usual != null ? `first action at ${s0(S.toFirstAction.usual)} s` : ""].filter(Boolean).join(", ");
  if (end.usual != null) add(`A typical turn took ${s0(end.usual)} s${first ? ` (${first})` : ""}. The slowest took ${s0(end.slowest)} s.`);
  else if (end.n) add(end.n === 1 ? `The turn took ${s0(end.most)} s.` : s0(end.least) === s0(end.most) ? `Each turn took ${s0(end.most)} s.` : `Turns took ${s0(end.least)} to ${s0(end.most)} s.`);
  else if (T.done) add("How long the turns took isn't known for this fight.");
  const all = ["plan", "module", "people", "you", "pause"].map(k => S[k].sum); if (end.n && all.some(x => x > 0)) { const n = S.module.n || end.n, w = [[S.plan.sum, "waiting for Angel's plan"], [S.module.sum, "carrying out the actions"], [S.people.sum, "waiting for players' reactions and saves"], [S.you.sum, "waiting for your presses"], [S.pause.sum, "Auto's pause between actions"]].filter(([x]) => x / n >= .5); if (w.length) add(`Where that time goes, on average: ${w.map(([x, k]) => `${k} ${s0(x / n)} s`).join(", ")}.`); }
  const P = T.presses, extra = P.off.extra + P.on.extra, need = P.off.needed + P.on.needed, sum = need + extra; const press = sum ? `You pressed ${many(sum, "time")}; ${need ? `${need} ${was(need, "was", "were")} needed to move the turns on` : "none were needed (Auto was on)"}.` : "", money = T.cost.fight != null ? `Angel's thinking cost ${cents(T.cost.fight)}${T.cost.perTurn != null ? `, about ${cents(T.cost.perTurn)} a turn` : ""}.` : ""; if (press || money) add([press, money].filter(Boolean).join(" "));
  return out;
}
/** The lists behind the card: [{ title, rows: [text] }]. */
export function scoreDetails(score, { named = x => x } = {}) {
  const T = score.total, list = (title, rows) => ({ title, rows: rows.filter(Boolean) }), by = (o, f) => Object.entries(o).map(([k, x]) => `${x.n ?? x} × ${f(k, x)}`);
  return [list("Each monster", Object.values(score.byMonster).map(m => `${m.name}: ${many(m.ran, "turn")}${m.forced ? `, ${m.forced} handed back` : ""}${m.yours ? `, ${m.yours} more you took over` : ""}${m.refused ? `, ${many(m.refused, "plan")} sent back` : ""}${m.toEnd.n ? `, ${m.toEnd.usual != null ? `usually ${s0(m.toEnd.usual)}` : m.toEnd.n === 1 || s0(m.toEnd.least) === s0(m.toEnd.most) ? s0(m.toEnd.most) : `${s0(m.toEnd.least)} to ${s0(m.toEnd.most)}`} s` : ""}`)),
    list("Why plans were sent back", by(T.refused.byReason, (k, x) => cut(named(x.reason), 160))), list("Why Angel planned again", by(T.replans.byCause, k => cut(named(k), 160) || "the reason isn't in the record")),
    list("Turns you took over", by(T.yours.by, k => k)), list("Extra presses", by(Object.fromEntries([...new Set([...Object.keys(T.presses.off.extraBy), ...Object.keys(T.presses.on.extraBy)])].map(k => [k, (T.presses.off.extraBy[k] ?? 0) + (T.presses.on.extraBy[k] ?? 0)])), k => k)),
    list("Also", [T.nudges ? `Angel left actions unused and was asked again: ${many(T.nudges, "time")}` : "", T.secondPairs ? `Angel needed a third plan: ${many(T.secondPairs, "turn")}` : "", T.reactions ? `monsters' reactions: ${T.reactions}` : "", T.passed ? `turns skipped (asleep, down or surrendered): ${T.passed}` : "", T.partyTurns ? `turns of party members Angel played: ${T.partyTurns}` : "", T.s.paused.sum >= 1 ? `the game was paused for ${s0(T.s.paused.sum)} s of these turns` : "", T.cost.words, T.cost.look != null ? `Angel's first look at the fight: ${cents(T.cost.look)}` : ""]),
    list("Not known", score.notKnown)].filter(x => x.rows.length);
}
/** The card as HTML: folded details and a button to each turn in the window (`fold`), plain lists on the saved page. */
export function scoreHTML(score, esc, { fold = true, open = false, named = x => x } = {}) {
  const lines = scoreLines(score); if (!lines.length) return "";
  const looks = scoreLooks(score, { named }), rows = looks.slice(0, LOOKS), p = x => `<p>${esc(x)}</p>`;
  const look = looks.length ? `<p class="leb-h-warn"><b>${looks.length === 1 ? "1 thing" : `${looks.length} things`} to look at:</b></p><ul class="leb-h-look">${rows.map(x => `<li><span>${esc(x.text)}</span>${fold ? ` <button type="button" data-turn="${esc(x.key)}">Show</button>` : ""}</li>`).join("")}${looks.length > LOOKS ? `<li><span>and ${looks.length - LOOKS} more, marked in the turns below.</span></li>` : ""}</ul>` : score.total.ran ? p(`Nothing stood out in the record.${fold ? " If a turn looked wrong to you, open it below and mark it." : ""}`) : "";
  const d = scoreDetails(score, { named }).map(x => `<p class="leb-h-by">${esc(x.title)}</p><ul>${x.rows.map(r => `<li>${esc(r)}</li>`).join("")}</ul>`).join("");
  return `<section class="leb-h-score">${fold ? "<h3>How this fight ran</h3>" : "<h2>How this fight ran</h2>"}${p(lines[0])}${look}${lines.slice(1).map(p).join("")}${d ? fold ? `<details class="leb-h-nb" data-key="score"${open ? " open" : ""}><summary>Details</summary>${d}</details>` : d : ""}</section>`;
}
