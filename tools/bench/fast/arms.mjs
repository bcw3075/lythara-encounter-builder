/* The speed trial's two arms: the same saved monster turn, thought by today's Opus 5.6 and by Opus 5.5 in fast mode. Pure: it runs in Node and on the
   bridge's page. The kit is the proof's (tools/sim/proof on branch claude/project-thread-83nst8), its money rules unchanged. */
export const MAX_TOKENS = 8000;   /* what the bridge's own worker gives a turn; no effort is sent, as there */
/* model, speed, and dollars a million tokens [input, cache write, cache read, output] (the bridge's PRICES, twice as much in fast mode) */
export const ARM = { today: { model: "claude-opus-5-6", price: [4, 5, 0.2, 20] }, fast: { model: "claude-opus-5-5", speed: "fast", price: [8, 10, 0.4, 40] } };
export const ARMS = Object.keys(ARM);
export const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const kindName = name => String(name ?? "").replace(/ \d+$/, "").trim();
/* word for word what the bridge's worker asks (its src/worker.mjs, ASK) */
const ASK = 'A monster needs you. Below is the event, with its packet. Answer with the JSON alone: for a "choice" event the choice, for a "look" event the look, otherwise the plan.';
export const textFor = (id, packet) => `${ASK}\n\n${JSON.stringify({ kind: "turn", requestId: id, packet })}`;
/** One ask, as the bridge's lane takes it (its src/bench.mjs, cleanAsk; `speed` since 0.23.0). */
export const askFor = (arm, x, { prompt }) => ({ id: `${arm}|${x.id}`, model: ARM[arm].model, ...(ARM[arm].speed ? { speed: ARM[arm].speed } : {}), maxTokens: MAX_TOKENS, system: prompt, text: textFor(x.id, x.p) });
/** The most one ask can cost, by the bridge's own sum: a third of a token a character, written to the cache, and every output token used. */
export const worstOf = a => { const p = Object.values(ARM).find(m => m.model === a.model).price; return ((a.system.length + a.text.length) / 3 * p[1] + a.maxTokens * p[3]) / 1e6; };

export const planOf = t => { t = String(t ?? "").trim(); try { return JSON.parse(t); } catch {} const a = t.indexOf("{"), b = t.lastIndexOf("}"); try { return a >= 0 && b > a ? JSON.parse(t.slice(a, b + 1)) : null; } catch { return null; } };
export const isPlan = p => !!p && typeof p === "object" && Array.isArray(p.steps) && p.steps.length > 0 && p.steps.every(s => s && typeof s.do === "string");
/** Why an answer ends the run, or null when it is a whole plan. */
export function faultOf(a) {
  if (a.error) return `error: ${a.error}`;
  if (a.stop === "max_tokens" || a.out >= MAX_TOKENS) return "cut off";
  if (!String(a.text ?? "").trim()) return "empty answer";
  if (a.stop && a.stop !== "end_turn") return `stopped by ${a.stop}`;
  if (!isPlan(planOf(a.text))) return "not a plan";
  if (!Number.isFinite(a.cost)) return "an answer with no price";
  return null;
}

/** Every saved monster turn in one fight record (an object with `turns`, wherever it sits), as its packet stood when the turn began. */
export function turnsIn(record, src) {
  const out = [], walk = (o, d) => { if (!o || typeof o !== "object" || d > 3) return;
    if (Array.isArray(o.turns) && o.turns.some(t => t?.packet?.you)) { const own = {}; o.turns.forEach((t, i) => { const p = t?.packet; if (!p?.you || !p.perceived || p.you.side === "party" || p.note || p.done?.length) return;
      const who = t.who ?? p.you.label, k = own[who] = (own[who] ?? -1) + 1; out.push({ id: `p${hash(JSON.stringify(p)).toString(36)}`, src, n: t.n ?? i, who, k, p }); }); return; }
    for (const v of Object.values(o)) walk(v, d + 1); };
  walk(record, 0); return out;
}
/** At most `n` turns spread over the creatures Opus thinks for (every mind but a mindless one), the same ones for the same seed. Two turns running of one
    creature in one fight are taken only when nothing else is left. packets: from `turnsIn`. Out: ids. */
export function sample(packets, { n = 40, seed = 1 } = {}) {
  const by = {}; for (const x of packets) { const m = x.p.mind?.pick?.mind; if (m && m !== "mindless") (by[kindName(x.p.you.name)] ??= []).push(x); }
  const names = Object.keys(by).sort((a, b) => hash(`${seed}${a}`) - hash(`${seed}${b}`)), out = [], took = new Set(), key = (x, k) => `${x.src}|${x.who}|${k}`;
  for (const l of Object.values(by)) l.sort((a, b) => hash(`${seed}${a.id}`) - hash(`${seed}${b.id}`) || (a.id < b.id ? -1 : 1));
  for (const strict of [true, false]) for (let more = true; more && out.length < n;) { more = false; for (const c of names) { if (out.length >= n) break;
    const i = by[c].findIndex(x => !strict || !(took.has(key(x, x.k - 1)) || took.has(key(x, x.k + 1)))); if (i < 0) continue; const [x] = by[c].splice(i, 1); took.add(key(x, x.k)); out.push(x.id); more = true; } }
  return out;
}
