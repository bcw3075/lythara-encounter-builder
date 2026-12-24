/* The decision bench: saved monster turns replayed through the bridge's test lane with other instructions, facts or models, checked by code and judged
   blind. It starts no fight and changes no document; it writes its results to Data/bench-out/<run>/. PF2 Test only, on the bridge's own page. */
import { check } from "./check.mjs";
import { ARMS, JUDGE, judgeText } from "./arms.mjs";
import { THEMES, MAKE, apply } from "./make.mjs";

const FP = () => foundry.applications.apps.FilePicker.implementation;
const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const getJson = async f => (await fetch(foundry.utils.getRoute(f), { cache: "no-store" })).json();
export const planOf = t => { t = String(t ?? "").trim(); try { return JSON.parse(t); } catch {} const a = t.indexOf("{"), b = t.lastIndexOf("}"); try { return a >= 0 && b > a ? JSON.parse(t.slice(a, b + 1)) : null; } catch { return null; } };

export function start({ run, prompt, ceiling = null }) {
  if (game.world.id !== "pf2-test") throw new Error("PF2 Test only.");
  const DIR = `bench-out/${run}`, B = { run, prompt, packets: new Map(), res: {}, dirty: new Set(), errors: [], notes: [] };
  const q = globalThis.__angelBench = { queue: [], ceiling, waiting: new Map(), answer: a => {
    const w = q.waiting.get(a.id); if (!w) return;
    if (a.error) { if ((a.again || /in time|couldn't be read|reached/.test(a.error)) && w.tries < 6) { w.tries++; setTimeout(() => q.queue.push(w.ask), 1000 * w.tries); return; } B.errors.push([a.id, a.error]); }
    q.waiting.delete(a.id); (B.res[w.file] ??= {})[w.key] = { ...a, id: undefined }; B.dirty.add(w.file);
  } };
  B.lane = q;
  const save = async () => { for (const f of [...B.dirty]) { B.dirty.delete(f); try { await FP().upload("data", DIR, new File([JSON.stringify(B.res[f])], `${f}.json`, { type: "application/json" }), {}, { notify: false }); } catch (e) { B.dirty.add(f); B.notes.push(`save ${f}: ${e.message}`); } } };
  B.save = save; clearInterval(globalThis.__benchSave); globalThis.__benchSave = setInterval(save, 20000);

  /** Every saved packet in Data/bench-out, once each, with the plan that was really played when there is one. */
  B.load = async (dirs = null) => {
    try { await FP().createDirectory("data", DIR); } catch {}
    const root = await FP().browse("data", "bench-out"); const seen = new Set();
    const walk = (o, src) => { if (!o || typeof o !== "object") return; const p = o.packet;
      if (p?.you) { const k = JSON.stringify([p.you, p.perceived, p.round, p.done, p.note, p.allies]); const id = "p" + hash(k).toString(36); if (!seen.has(id)) { seen.add(id); B.packets.set(id, { id, src, p }); } }
      for (const v of Object.values(o)) if (v && typeof v === "object") walk(v, src); };
    for (const d of root.dirs) { const n = d.split("/").pop(); if (n.startsWith("api") || (dirs && !dirs.includes(n))) continue; for (const f of (await FP().browse("data", d)).files) { if (/state\.json|report/.test(f)) continue; try { walk(await getJson(f), f); } catch {} } }
    for (const f of (await FP().browse("data", DIR)).files) { const n = f.split("/").pop().replace(/\.json$/, ""); try { const j = await getJson(f); if (n.startsWith("made")) for (const [id, x] of Object.entries(j)) B.packets.set(id, x); else B.res[n] = { ...j, ...(B.res[n] ?? {}) }; } catch {} }
    return B.packets.size;
  };
  /** `n` packets spread over the creatures, the same ones for the same seed. half: "dev" or "test" (never both), by the packet's own hash. */
  B.sample = (n, { half = null, seed = 1, where = () => true } = {}) => {
    const by = {}; for (const x of B.packets.values()) { if (half && (hash("h" + x.id) % 2 ? "dev" : "test") !== half) continue; if (!where(x.p, x)) continue; (by[x.p.you.name.replace(/ \d+$/, "")] ??= []).push(x); }
    for (const l of Object.values(by)) l.sort((a, b) => hash(seed + a.id) - hash(seed + b.id)); const names = Object.keys(by).sort((a, b) => hash(seed + a) - hash(seed + b)), out = [];
    for (let i = 0; out.length < n && names.some(k => by[k][i]); i++) for (const k of names) if (by[k][i] && out.length < n) out.push(by[k][i].id);
    return out;
  };
  const ask = (file, key, body) => { if (B.res[file]?.[key] && !B.res[file][key].error) return 0; const id = `${file}|${key}`; if (q.waiting.has(id)) return 0; const a = { id, ...body }; q.waiting.set(id, { ask: a, file, key, tries: 0 }); q.queue.push(a); return 1; };
  /** The turns `ids` planned by an arm (arms.mjs). */
  B.plan = (arm, ids, over = {}) => { const A = { ...ARMS[arm], ...over }; if (!A.model) throw new Error(`no arm ${arm}`); let n = 0;
    for (const id of ids) { const p = B.packets.get(id).p, prev = A.after ? B.got(A.after, id)?.plan : null; if (A.after && !prev) continue; n += ask(`plan-${arm}`, id, { model: A.model, effort: A.effort, maxTokens: A.maxTokens ?? 16000, system: A.system ? A.system(B.prompt, p) : B.prompt, text: A.text(A.packet ? A.packet(p) : p, id, prev) }); } return n; };
  /** Harder moments from the packets `ids`, the themes dealt round; then takeMade() checks them and keeps the good ones as made.json. */
  B.make = (ids, { model = "claude-opus-5-6", effort = "medium", themes = Object.keys(THEMES) } = {}) => { let n = 0; ids.forEach((id, i) => { const t = themes[i % themes.length]; n += ask("make", `${id}-${t}`, { model, effort, maxTokens: 16000, system: MAKE, text: `Theme: ${THEMES[t]}.\n\nThe packet:\n${JSON.stringify(B.packets.get(id).p)}` }); }); return n; };
  B.takeMade = () => { const why = {}, o = {}; for (const [k, r] of Object.entries(B.res.make ?? {})) { const [id, t] = k.split("-"), a = r.error ? { why: r.error } : apply(B.packets.get(id).p, planOf(r.text)); if (!a.p) { why[a.why] = (why[a.why] ?? 0) + 1; continue; } const nid = `m${hash(k).toString(36)}`; o[nid] = { id: nid, src: `made ${t}`, theme: t, hard: a.why, p: a.p }; B.packets.set(nid, o[nid]); } B.res.made = o; B.dirty.add("made"); return { made: Object.keys(o).length, why }; };
  B.got = (arm, id) => { const r = B.res[`plan-${arm}`]?.[id]; return r && !r.error ? { ...r, plan: planOf(r.text) } : null; };
  /** One blind judge call a packet over all of `arms`, in an order shuffled by the packet's hash. */
  B.judge = (name, arms, ids, { model = "claude-opus-5-6", effort = "high" } = {}) => { let n = 0, skipped = 0;
    for (const id of ids) { const got = arms.map(a => [a, B.got(a, id)]); if (got.some(([, g]) => !g?.plan)) { skipped++; continue; }
      const order = B.order(name, arms, id); n += ask(`judge-${name}`, id, { model, effort, maxTokens: 24000, system: JUDGE(B.prompt), text: judgeText(B.packets.get(id).p, order.map(a => got.find(g => g[0] === a)[1].plan)) }); }
    return { asked: n, skipped }; };
  B.order = (name, arms, id) => [...arms].sort((a, b) => hash(name + id + a) - hash(name + id + b));
  /** What the code finds wrong with an arm's plans. */
  B.checks = (arm, ids) => { const o = { n: 0, noPlan: 0, withFault: 0, kinds: {}, cost: 0, out: 0, seconds: 0 }, list = []; for (const id of ids) { const g = B.got(arm, id); if (!g) continue; o.n++; o.cost += g.cost ?? 0; o.out += g.out ?? 0; o.seconds += g.seconds ?? 0; if (!g.plan) { o.noPlan++; continue; } const f = check(B.packets.get(id).p, g.plan); if (f.length) { o.withFault++; for (const x of f) { o.kinds[x.kind] = (o.kinds[x.kind] ?? 0) + 1; list.push([id, x.kind, x.what]); } } }
    o.costEach = +(o.cost / o.n).toFixed(4); o.outEach = Math.round(o.out / o.n); o.secondsEach = +(o.seconds / o.n).toFixed(1); return { ...o, list }; };
  /** The judge's marks by arm: mean score, wins, serious faults a turn, and each arm against the first, paired, with a 95 % band from 2,000 redraws. */
  B.score = (name, arms) => { const rows = []; for (const [id, r] of Object.entries(B.res[`judge-${name}`] ?? {})) { const j = planOf(r.text), order = B.order(name, arms, id); if (!Array.isArray(j?.plans) || j.plans.length !== arms.length) continue; const m = {}; for (const x of j.plans) { const a = order["ABCDEFGH".indexOf(x.plan)]; if (a) m[a] = x; } if (arms.every(a => Number.isFinite(m[a]?.score))) rows.push({ id, m }); }
    const mean = l => l.reduce((a, b) => a + b, 0) / (l.length || 1), out = {}; for (const a of arms) { const f = rows.flatMap(r => r.m[a].faults ?? []), kinds = {}; for (const x of f) if (x.sev >= 2) kinds[x.kind] = (kinds[x.kind] ?? 0) + 1;
      const d = rows.map(r => r.m[a].score - r.m[arms[0]].score), bs = []; for (let i = 0; i < 2000; i++) { let s = 0; for (let k = 0; k < d.length; k++) s += d[Math.floor(Math.random() * d.length)]; bs.push(s / d.length); } bs.sort((x, y) => x - y);
      out[a] = { score: +mean(rows.map(r => r.m[a].score)).toFixed(2), poor: rows.filter(r => r.m[a].score <= 4).length, serious: +(f.filter(x => x.sev >= 2).length / rows.length).toFixed(2), bad: f.filter(x => x.sev >= 3).length, vsFirst: +mean(d).toFixed(2), band: [bs[50]?.toFixed(2), bs[1949]?.toFixed(2)], better: d.filter(x => x > 0).length, worse: d.filter(x => x < 0).length, kinds }; }
    return { n: rows.length, cost: +Object.values(B.res[`judge-${name}`] ?? {}).reduce((s, r) => s + (r.cost ?? 0), 0).toFixed(2), out, rows }; };
  B.status = () => ({ queue: q.queue.length, waiting: q.waiting.size, errors: B.errors.slice(-5), nErrors: B.errors.length, notes: B.notes.slice(-3), have: Object.fromEntries(Object.entries(B.res).filter(([k]) => k !== "made").map(([k, v]) => [k, Object.keys(v).length])), spent: +Object.entries(B.res).filter(([k]) => k !== "made").map(([, o]) => o).flatMap(o => Object.values(o)).reduce((s, r) => s + (r.cost ?? 0), 0).toFixed(3) });
  globalThis.__db = B; return B;
}
