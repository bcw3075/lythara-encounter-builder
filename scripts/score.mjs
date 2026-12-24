/* The score card (0.70.0): how a fight ran, counted from its own record. Pure: no Foundry globals. `scoreOf` reads the Combat's turns flag, the one the
   History reads (history.mjs), and answers every number; `scoreHTML` words them for the top of the History and for the saved page. `tlEntry` is the one
   stamp the runner adds to writes it makes anyway. A number the record can't prove is null, and `notKnown` says why. Design and reasons: docs/features/score.md. */
import { apiTotal, apiTotalWords, cents } from "./route.mjs";

/* ---------- the timeline: one short entry for each change of a request's state or step ---------- */
const LETTER = { requested: "q", submitted: "s", ready: "r", running: "g", saves: "v", held: "h", stopped: "x", manual: "m", done: "d", fled: "f" };
const TL_MOST = 48;
/** The entry for a change to a request, or null when nothing it follows changed: `<state><pos>[a][~a<ms>][~p<ms>][~c<ms>]`, "!" in front when the
    runner's page reloaded before it. auto: the creature's Auto box now; carried: { a, p, c } waits in ms since the last entry (Auto's own pause, a
    reaction question, a choice). */
export function tlEntry(stored, change, { auto = false, carried = null, reloaded = false } = {}) {
  if (!stored || !change || !("state" in change || "pos" in change)) return null;
  const state = change.state ?? stored.state, pos = change.pos ?? stored.pos ?? 0;
  if (state === stored.state && pos === (stored.pos ?? 0) && !("extend" in change && change.extend)) return null;
  if (Object.keys(stored.tl ?? {}).length >= TL_MOST) return null;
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
export const WRONG = { rule: "A rule or a condition", odd: "An odd choice", hiding: "Hiding or sneaking", power: "A player's power", other: "Something else" };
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
function secondsOf(turn, parts, marks, pz) {
  const tls = parts.map(p => readTl(p.tl)); if (tls.some((t, i) => !t.length && parts[i].state !== "requested")) return { why: "played before 0.70.0, or before it was installed" };
  if (tls.flat().some(e => e.broken)) return { why: "the page that runs the turns reloaded" };
  const mine = marks.filter(m => m.key === `${turn.round}.${turn.cid}`), start = turn.back ? mine.at(-1) : mine[0];
  if (!start || start.guess) return { why: "its start isn't in the record" };
  const next = marks.find(m => m.at > start.at), end = next && !next.guess ? next.at : null, L = parts.at(-1);
  const ev = [{ at: start.at, s: "t" }]; parts.forEach((p, i) => { ev.push({ at: p.nbAt ?? p.at ?? start.at, s: "q" }); ev.push(...tls[i]); }); ev.sort((a, b) => a.at - b.at);
  const inside = end == null ? ev : ev.filter(e => e.at <= end); if (end != null) inside.push({ at: end, s: "end" });
  const s = { plan: 0, module: 0, people: 0, you: 0, pause: 0, paused: 0, yours: 0 }, back = ms => ms == null || ms < 0 || ms > LONGEST ? null : ms / 1000; let split = true;
  for (let i = 0; i < inside.length - 1; i++) {
    const a = inside[i], b = inside[i + 1], ms = b.at - a.at; if (ms < 0 || ms > LONGEST) return { why: "a clock jumped" };
    const heap = a.s === "r" ? (a.auto ? "module" : "you") : a.s === "d" ? (L.autoEnd ? "pause" : "you") : HEAP[a.s] ?? "module";
    const over = Math.min(ms, pz.reduce((n, [f, t]) => n + Math.max(0, Math.min(t, b.at) - Math.max(f, a.at)), 0)); let left = ms - over; s.paused += over;
    for (const [k, to] of [["c_a", "pause"], ["c_p", "people"], ["c_c", "people"]]) if (b[k]) { if (b[k] > left + 300 && !over) split = false; const m = Math.min(left, b[k]); s[to] += m; left -= m; }
    s[heap] += left;
  }
  const at = l => inside.find(e => e.s === l)?.at, out = { toPlan: at("r") ? back(at("r") - start.at) : null, toFirstAction: at("g") ? back(at("g") - start.at) : null, toEnd: end == null ? null : back(end - start.at) };
  return { ...out, ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, split ? v / 1000 : null])), ...(split ? {} : { why: "its waits don't add up" }) };
}

/** Things in a turn worth a GM's look, from its own steps and results: codes of DOUBTS. Never a fault by itself. */
export const DOUBTS = { unknown: "an action's result was never recorded", back: "it moved and ended where it began", nothing: "it tried to hide and nothing changed", repeat: "the same mistake was turned down twice" };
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
  t = t ?? {}; const order = fight.order ?? [], reqs = Object.entries(t.requests ?? {}).filter(([, r]) => r && Number.isFinite(r.round) && r.round <= uptoRound).map(([id, r]) => ({ id, ...r })).sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  const marks = Object.entries(t.marks ?? {}).map(([k, v]) => { const m = /^(\d+)\.([^.]+)(\.g)?$/.exec(String(v)); return m ? { at: parseInt(k, 36), key: `${m[1]}.${m[2]}`, guess: !!m[3] } : null; }).filter(x => x && Number.isFinite(x.at)).sort((a, b) => a.at - b.at);
  const pz = Object.entries(t.pz ?? {}).map(([k, ms]) => [parseInt(k, 36), parseInt(k, 36) + Number(ms)]).filter(x => x.every(Number.isFinite)), uses = Object.values(t.apiUse ?? {}).filter(Boolean), costOf = ids => { const u = uses.filter(x => ids.includes(x.requestId) && Number.isFinite(x.cost)); return u.length ? u.reduce((n, x) => n + x.cost, 0) : null; };
  const byKey = new Map(); let passed = 0; const reactions = reqs.filter(r => r.reaction && !r.skipped && !r.lapsed && !r.stepped).length;
  for (const r of reqs) { if (r.reaction || !r.combatantId) continue; const key = `${r.round}.${r.combatantId}${r.afterDelay ? ".back" : ""}`; if (!byKey.has(key)) byKey.set(key, []); byKey.get(key).push(r); }
  const turns = [];
  for (const [key, parts] of byKey) {
    if (parts.every(p => p.passed)) { passed++; continue; }
    const L = parts.at(-1), c = order.find(x => x.id === L.combatantId), party = c ? !c.npc : (L.packet ?? L.kept)?.you?.side === "party", open = L.round === fight.round && L.combatantId === fight.current && !parts.some(p => p.delayed) && !["done", "manual"].includes(L.state);
    const o = outcomeOf(parts, open), sec = secondsOf({ round: L.round, cid: L.combatantId, back: !!L.afterDelay }, parts, marks, pz), ids = parts.map(p => p.id);
    const thinks = uses.filter(u => ids.includes(u.requestId) && u.kind !== "choice" && Number.isFinite(u.seconds)), thinking = thinks.length ? thinks.reduce((n, u) => n + u.seconds, 0) : (n => n || null)(parts.reduce((n, p) => n + (p.by?.usage?.seconds ?? 0), 0));
    const handOver = sec.plan != null && thinking != null ? Math.max(0, sec.plan - thinking) : null, tl = parts.flatMap(p => readTl(p.tl)), g = tl.filter(e => e.s === "g"), auto = g.length ? (g.every(e => e.auto) ? "on" : g.some(e => e.auto) ? "mixed" : "off") : null;
    const pressed = parts.flatMap(p => Object.values(p.presses ?? {})), ended = o.outcome === "done" && !L.autoEnd && !open ? 1 : 0, needed = auto === "off" ? tl.filter((e, i) => e.s === "g" && !["g", "v"].includes(tl[i - 1]?.s)).length + ended : 0, all = pressed.length + ended, extraBy = {};
    for (const p of pressed) if (!GO.test(p.do ?? "")) extraBy[p.do ?? "?"] = (extraBy[p.do ?? "?"] ?? 0) + 1;
    turns.push({ key, round: L.round, tokenId: L.tokenId, name: c?.name ?? names[L.tokenId] ?? "A monster", party, parts: parts.length, ...o,
      flags: ["escaped", "delayed", "yielded"].filter(k => parts.some(p => p[k])), byHand: byHand(parts), doubts: doubtsOf(parts), wrong: t.wrong?.[wrongKey(key)] ?? null,
      refused: parts.flatMap(p => Object.entries(p.refused ?? {}).filter(([k]) => +k >= 1).map(([k, x]) => ({ k: +k, reason: String(x?.reason ?? ""), reasonKey: reasonKey(x?.reason) }))), nudged: parts.filter(p => p.refused?.[0]).length, secondPair: parts.some(p => p.autoAgain) ? 1 : 0, plans: parts.reduce((n, p) => n + Object.keys(p.refused ?? {}).length + (p.plan && !p.gaveUp ? 1 : 0), 0),
      replans: parts.filter(p => p.parent).map(p => { const was = parts.find(q => q.id === p.parent), key4 = s => [s.do, s.item, s.target, s.to].map(x => JSON.stringify(x) ?? "").join(), a = (was?.steps ?? []).slice(was?.pos ?? 0).map(key4), b = (p.steps ?? []).map(key4);
        return { cause: (p.why ?? []).map(w => `${w.who}:${w.what}`).join(), words: say ? say(p.why ?? []) : null, byGm: (p.why ?? []).some(w => w.who === "gm"), sameRest: a.length && b.length ? a.join("|") === b.join("|") : null }; }),
      s: { ...sec, thinking, handOver, runner: sec.module != null && (handOver != null || thinking == null) ? sec.module + (handOver ?? 0) : null }, presses: { auto, all, needed, extra: Math.max(0, all - needed), extraBy }, cost: costOf(ids) });
  }
  const played = []; for (let round = 1; round <= Math.min(fight.round ?? 0, uptoRound); round++) order.forEach((c, i) => { if (c.npc && !byKey.has(`${round}.${c.id}`) && !(round === fight.round && i >= (fight.turn ?? 0))) played.push(`${round}.${c.id}`); });
  const mine = turns.filter(x => !x.party), ran = mine.filter(x => x.outcome !== "open"), timed = ran.filter(x => x.outcome === "done"), of = k => ran.filter(x => x.outcome === k), group = (list, key, more = () => ({})) => { const m = new Map(); for (const x of list) { const k = key(x); if (!m.has(k)) m.set(k, { n: 0, ...more(x) }); m.get(k).n++; } return Object.fromEntries([...m].sort((a, b) => b[1].n - a[1].n)); };
  const refused = ran.flatMap(x => x.refused), replans = ran.flatMap(x => x.replans), sec = k => spread(timed.map(x => x.s[k])), pressOf = a => { const l = ran.filter(x => x.presses.auto === a), by = {}; for (const x of l) for (const [k, n] of Object.entries(x.presses.extraBy)) by[k] = (by[k] ?? 0) + n; return { turns: l.length, needed: l.reduce((n, x) => n + x.presses.needed, 0), extra: l.reduce((n, x) => n + x.presses.extra, 0), extraBy: by }; };
  const priced = ran.filter(x => x.cost != null), notKnown = Object.entries(group(timed.filter(x => x.s.why), x => x.s.why)).map(([why, x]) => `the seconds of ${x.n} turn${x.n === 1 ? "" : "s"}: ${why}`); if (!uses.length && ran.length) notKnown.push("the cost: this fight wasn't thought for by the API");
  return { v: 1, build, route, round: fight.round ?? 0, turns, total: { ran: of("done").length + of("forced").length, yours: { n: of("yours").length, by: group(of("yours"), x => x.how) }, forced: { n: of("forced").length, of: ran.length, list: of("forced").map(x => ({ key: x.key, name: x.name, round: x.round, reason: x.reason })) }, passed, played: played.length, reactions, partyTurns: turns.length - mine.length, open: mine.length - ran.length,
    refused: { n: refused.length, plans: ran.reduce((n, x) => n + x.plans, 0), byReason: group(refused, x => x.reasonKey, x => ({ reason: x.reason })) }, nudges: ran.reduce((n, x) => n + x.nudged, 0), secondPairs: ran.reduce((n, x) => n + x.secondPair, 0),
    replans: { n: replans.length, byGm: replans.filter(x => x.byGm).length, sameRest: replans.filter(x => x.sameRest).length, byCause: group(replans, x => x.words ?? x.cause) }, byHand: ran.reduce((n, x) => n + x.byHand, 0),
    s: Object.fromEntries(["toPlan", "toFirstAction", "toEnd", "thinking", "handOver", "module", "runner", "people", "you", "pause", "paused"].map(k => [k, sec(k)])), presses: { off: pressOf("off"), on: pressOf("on"), mixed: pressOf("mixed").turns },
    cost: { fight: uses.some(u => Number.isFinite(u.cost)) ? apiTotal(uses).cost ?? null : null, perTurn: priced.length ? priced.reduce((n, x) => n + x.cost, 0) / priced.length : null, look: lookId ? costOf([lookId]) : null, n: priced.length, words: apiTotalWords(apiTotal(uses)) },
    wrong: turns.filter(x => x.wrong).map(x => ({ key: x.key, name: x.name, round: x.round, kind: x.wrong.kind })), doubts: ran.filter(x => x.doubts.length).map(x => ({ key: x.key, name: x.name, round: x.round, doubts: x.doubts })) },
    byMonster: Object.fromEntries([...new Set(ran.map(x => x.tokenId))].map(id => { const l = ran.filter(x => x.tokenId === id); return [id, { name: l[0].name, ran: l.filter(x => ["done", "forced"].includes(x.outcome)).length, forced: l.filter(x => x.outcome === "forced").length, refused: l.reduce((n, x) => n + x.refused.length, 0), toEnd: spread(l.filter(x => x.outcome === "done").map(x => x.s.toEnd)) }]; })), notKnown };
}

/* ---------- the card ---------- */
const s0 = x => `${Math.round(x)}`, many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, cut = (x, n = 110) => { x = String(x ?? "").replace(/\s+/g, " ").trim(); return x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x; };
/** The card's lines: [{ text, warn }]. `named` turns the thinker's labels into names. */
export function scoreLines(score, { named = x => x } = {}) {
  const T = score.total, out = [], add = (text, warn = false) => out.push({ text, warn }); if (!score.turns.length && !T.played) return out;
  add(`Angel ran ${many(T.ran, "monster turn")}.${T.yours.n ? ` You took ${T.yours.n === 1 ? "1 over" : `${T.yours.n} over`}.` : ""}${T.played ? ` You played ${T.played} yourself.` : ""}${T.forced.n ? "" : T.ran ? " None were handed back." : ""}${T.open ? ` ${many(T.open, "turn")} under way.` : ""}`);
  if (T.forced.n) add(`Handed back to you: ${T.forced.list.slice(0, 3).map(x => `${x.name}, round ${x.round} (${cut(named(x.reason))})`).join("; ")}${T.forced.n > 3 ? `; and ${T.forced.n - 3} more` : ""}.`, true);
  if (T.wrong.length) add(`You marked ${many(T.wrong.length, "turn")} as wrong: ${T.wrong.map(x => `${x.name}, round ${x.round} (${(WRONG[x.kind] ?? WRONG.other).toLowerCase()})`).join("; ")}.`, true);
  const plans = [T.refused.n ? `${T.refused.n} of ${many(T.refused.plans, "plan")} turned down` : "", T.replans.n ? `${many(T.replans.n, "new plan")} in the middle of a turn${T.replans.sameRest ? ` (${T.replans.sameRest} changed nothing)` : ""}` : "", T.byHand ? `${many(T.byHand, "result")} left for you to apply` : ""].filter(Boolean); if (plans.length) add(`${plans.join("; ")}.`.replace(/^./, x => x.toUpperCase()));
  const S = T.s, end = S.toEnd;
  if (end.usual != null) add(`A usual turn: ${[S.toPlan.usual != null ? `the plan after ${s0(S.toPlan.usual)} s` : "", S.toFirstAction.usual != null ? `the first action after ${s0(S.toFirstAction.usual)} s` : "", `over after ${s0(end.usual)} s`].filter(Boolean).join(", ")}. The slowest took ${s0(end.slowest)} s.`);
  else if (end.n) add(`Turns took ${end.n === 1 ? s0(end.most) : `${s0(end.least)} to ${s0(end.most)}`} s (${many(end.n, "turn")}).`);
  else if (T.ran) add("How long the turns took isn't known for this fight.");
  const all = ["thinking", "module", "handOver", "people", "you", "pause"].map(k => S[k].sum); if (end.n && all.some(x => x > 0)) { const n = end.n, w = [[S.thinking.n ? S.thinking.sum : 0, "Angel thinking"], [S.module.sum + S.handOver.sum, "the module"], [S.people.sum, "waiting on people"], [S.you.sum, "waiting for your presses"], [S.pause.sum, "the pause between actions"]].filter(([x]) => x / n >= .5); if (w.length) add(`Where a turn's time goes: ${w.map(([x, k]) => `${k} ${s0(x / n)} s`).join(", ")}.`); }
  const P = T.presses, money = T.cost.fight != null ? `Cost: ${cents(T.cost.fight)}${T.cost.perTurn != null ? `, about ${cents(T.cost.perTurn)} a turn` : ""}.` : ""; const press = P.off.turns ? `Your presses: ${P.off.needed} needed${P.off.extra + P.on.extra ? `, ${P.off.extra + P.on.extra} more` : ""}.` : P.on.extra ? `Your presses: ${P.on.extra}, none of them needed (Auto was on).` : ""; if (press || money) add([press, money].filter(Boolean).join(" "));
  return out;
}
/** The lists behind the card: [{ title, rows: [text] }]. */
export function scoreDetails(score, { named = x => x } = {}) {
  const T = score.total, list = (title, rows) => ({ title, rows: rows.filter(Boolean) }), by = (o, f) => Object.entries(o).map(([k, x]) => `${x.n ?? x} × ${f(k, x)}`);
  return [list("Each monster", Object.values(score.byMonster).map(m => `${m.name}: ${many(m.ran, "turn")}${m.forced ? `, ${m.forced} handed back` : ""}${m.refused ? `, ${many(m.refused, "plan")} turned down` : ""}${m.toEnd.n ? `, ${m.toEnd.usual != null ? `usually ${s0(m.toEnd.usual)}` : m.toEnd.n === 1 ? s0(m.toEnd.most) : `${s0(m.toEnd.least)} to ${s0(m.toEnd.most)}`} s` : ""}`)),
    list("Worth a look", T.doubts.map(x => `${x.name}, round ${x.round}: ${x.doubts.map(d => DOUBTS[d]).join("; ")}`)), list("Why plans were turned down", by(T.refused.byReason, (k, x) => cut(named(x.reason), 160))), list("Why it planned again", by(T.replans.byCause, k => cut(named(k), 160) || "no cause kept")),
    list("Turns you took over", by(T.yours.by, k => k)), list("Presses nothing needed", by(Object.fromEntries([...new Set([...Object.keys(T.presses.off.extraBy), ...Object.keys(T.presses.on.extraBy)])].map(k => [k, (T.presses.off.extraBy[k] ?? 0) + (T.presses.on.extraBy[k] ?? 0)])), k => k)),
    list("Also", [T.nudges ? `asked once more to use its spare actions: ${T.nudges}` : "", T.secondPairs ? `needed a third try: ${T.secondPairs}` : "", T.reactions ? `monsters' reactions: ${T.reactions}` : "", T.passed ? `turns passed by the module (asleep, down or yielded): ${T.passed}` : "", T.partyTurns ? `turns of party members Angel played: ${T.partyTurns}` : "", T.s.paused.sum >= 1 ? `the game was paused for ${s0(T.s.paused.sum)} s of these turns` : "", T.cost.words, T.cost.look != null ? `the look at the fight's start: ${cents(T.cost.look)}` : ""]),
    list("Not known", score.notKnown)].filter(x => x.rows.length);
}
/** The card as HTML: folded details in the window (`fold`), plain lists on the saved page. */
export function scoreHTML(score, esc, { fold = true, open = false, named = x => x } = {}) {
  const lines = scoreLines(score, { named }); if (!lines.length) return "";
  const d = scoreDetails(score, { named }).map(x => `<p class="leb-h-by">${esc(x.title)}</p><ul>${x.rows.map(r => `<li>${esc(r)}</li>`).join("")}</ul>`).join("");
  return `<section class="leb-h-score">${fold ? "<h3>How this fight ran</h3>" : "<h2>How this fight ran</h2>"}${lines.map(l => `<p${l.warn ? ' class="leb-h-warn"' : ""}>${esc(l.text)}</p>`).join("")}${d ? fold ? `<details class="leb-h-nb" data-key="score"${open ? " open" : ""}><summary>Details</summary>${d}</details>` : d : ""}</section>`;
}
