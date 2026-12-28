/* The speed trial: a sample of saved monster turns sent once through each arm (arms.mjs) by the bridge's test lane. It starts no fight and changes no document;
   it writes only to Data/bench-out/fast-<run>/. PF2 Test only. The money rule (2026-12-24): one paid call first, nothing is ever asked twice, and the
   first answer that is an error, empty, cut off or no plan ends the run for good. */
import { ARM, ARMS, askFor, faultOf, hash, planOf, sample, turnsIn, worstOf } from "./arms.mjs";

export const AT_ONCE = 2, PART = 24000, WARM_MS = 240000;
/** Foundry's Data folder, as the kit needs it. */
export const foundryIo = dir => { const FP = foundry.applications.apps.FilePicker.implementation, get = async f => { const r = await fetch(foundry.utils.getRoute(f), { cache: "no-store" }); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); };
  return {
    save: async (name, o) => { const r = await FP.upload("data", dir, new File([JSON.stringify(o)], `${name}.json`, { type: "application/json" }), {}, { notify: false }); if (!r?.path) throw new Error(`${name}.json wasn't written`); },
    kept: async () => { await FP.createDirectory("data", dir).catch(() => {}); const out = {}; for (const f of (await FP.browse("data", dir)).files) if (f.endsWith(".json")) out[f.split("/").pop().slice(0, -5)] = await get(f); return out; },
    records: async function* () { for (const d of (await FP.browse("data", "bench-out")).dirs) { if (/^(api|proof|fast)/.test(d.split("/").pop())) continue; for (const f of (await FP.browse("data", d)).files) if (f.endsWith(".json") && !/state\.json|report/.test(f)) { let j = null; try { j = await get(f); } catch {} yield [f.split("/").slice(-2).join("/"), j]; } } } }; };

export async function start({ run, prompt, ceiling = null, limit = 4.5, n = 40, seed = 1, ref = null, minSchema = 24, io = null, now = () => Date.now() }) {
  if (globalThis.game?.world?.id !== "pf2-test") throw new Error("PF2 Test only.");
  if (!/^[\w-]{1,40}$/.test(run ?? "")) throw new Error("RUN is a short name: letters, digits, dashes.");
  if (!(Number.isFinite(limit) && limit > 0)) throw new Error("LIMIT is a number of dollars.");
  if (!Number.isFinite(ceiling)) throw new Error("CEILING is a number: the bridge's own count so far, plus what may be spent.");
  const old = globalThis.__fast; if (old?.busy?.()) throw new Error("A trial is still waiting for answers on this page.");
  io ??= foundryIo(`bench-out/fast-${run}`);
  const kept = await io.kept(), S = kept.state ?? null, packets = new Map(); let unread = 0, tooOld = 0;
  for await (const [src, j] of io.records()) { if (!j) { unread++; continue; } for (const x of turnsIn(j, src)) { if ((x.p.schema ?? 0) < minSchema) { tooOld++; continue; } if (!packets.has(x.id)) packets.set(x.id, x); } }
  if (S && (S.limit !== limit || S.promptHash !== hash(prompt))) throw new Error("This RUN began with another LIMIT or other instructions: take a new RUN.");
  const ids = S?.ids ?? sample([...packets.values()], { n, seed }), gone = ids.filter(id => !packets.has(id)); if (gone.length) throw new Error(`${gone.length} sampled turns aren't in bench-out any more.`);
  if (!ids.length) throw new Error("No saved turn has a mind Opus thinks for.");
  const res = Object.fromEntries(ARMS.map(a => [a, kept[`plan-${a}`] ?? {}])), sent = new Set(S?.sent ?? []), out = new Map(), warm = {}, first = `fast|${ids[0]}`;
  const asks = [first, ...ids.flatMap(id => ARMS.map(a => `${a}|${id}`)).filter(k => k !== first)], part = k => k.split("|"), got = k => res[part(k)[0]][part(k)[1]] ?? null;
  const ask = k => askFor(part(k)[0], packets.get(part(k)[1]), { prompt });
  let stopped = S?.stopped ?? null, going = false, may = 0, pumping = false, again = false, chain = Promise.resolve();
  const q = { queue: [], ceiling, answer };
  const spent = () => ARMS.flatMap(a => Object.values(res[a])).reduce((s, r) => s + (Number.isFinite(r.cost) ? r.cost : r.worst ?? 0), 0), held = () => [...out.values()].reduce((s, o) => s + o.worst, 0);
  const state = () => io.save("state", { run, ref, ids, seed, limit, promptHash: hash(prompt), sent: [...sent], stopped });
  const save = f => (chain = chain.then(f).catch(e => { halt(`couldn't save: ${e.message}`, false); }));
  /* what the bridge hasn't taken yet was never sent; it is taken back */
  function halt(why, keep = true) { stopped ??= why; for (const a of q.queue.splice(0)) { out.delete(a.id); sent.delete(a.id); } if (keep) save(state); }
  function answer(a) {
    const o = out.get(a?.id); if (!o) return; out.delete(a.id);
    const [arm, id] = part(a.id), bad = faultOf(a); res[arm][id] = { ...a, id: undefined, ...(bad ? { bad } : {}), ...(Number.isFinite(a.cost) ? {} : { worst: /^(ceiling|no |a model|a system)/.test(a.error ?? "") ? 0 : o.worst }) };
    warm[arm] = now(); if (!bad && arm === "fast" && a.speed !== "fast") halt(`${a.id}: it didn't run in fast mode (${a.speed ?? "no speed named"})`); if (bad) halt(`${a.id}: ${bad}`);
    save(() => io.save(`plan-${arm}`, res[arm])); pump();
  }
  /* sends what may be sent, one at a time: the ask is written down as sent before the bridge can see it, so a lost page never asks twice */
  async function pump() {
    if (pumping) { again = true; return; } pumping = true;
    try { do { again = false; while (!stopped && going && may > 0 && out.size < AT_ONCE) {
      const cold = k => { const w = warm[part(k)[0]]; return !(now() - w < WARM_MS); }, busy = k => [...out.keys()].some(o => part(o)[0] === part(k)[0]);
      /* one call alone writes a set of instructions into the cache before the others read it from there */
      const open = asks.filter(k => !sent.has(k)); if (!open.length) { going = false; break; }
      const k = open.find(k => !(cold(k) && busy(k))); if (!k) break;
      const a = ask(k), worst = worstOf(a); if (spent() + held() + worst > limit) { if (!out.size) halt("money: the next call could pass LIMIT"); break; }
      may--; sent.add(k); out.set(k, { worst }); await save(state); if (stopped) { out.delete(k); sent.delete(k); save(state); break; }
      q.queue.push(a);
    } } while (again); } finally { pumping = false; }
  }
  const lost = [...sent].filter(k => !got(k)); for (const k of lost) out.set(k, { worst: worstOf(ask(k)) });
  if (lost.length) halt(`an earlier page was lost with ${lost.length} calls out`);
  const P = {
    /** One call: fast mode on the first sampled turn. */
    async one() { if (stopped || sent.size) return { refused: stopped ?? "the first call is already sent" }; going = true; may = 1; await pump(); return { sent: sent.size, ask: first }; },
    /** The first answer, to read. */
    first() { const r = got(first); return r ? { turn: { creature: packets.get(ids[0]).p.you.name, src: packets.get(ids[0]).src, n: packets.get(ids[0]).n }, ...r, plan: planOf(r.text) } : null; },
    /** All the others, once `one()` has a whole plan. */
    async rest() { const r = got(first); if (stopped) return { refused: stopped }; if (!r) return { refused: sent.size ? "the first answer isn't in yet" : "one() first" }; if (r.bad) return { refused: r.bad };
      going = true; may = Infinity; await pump(); return P.status(); },
    stop(why = "by hand") { halt(why); return P.status(); },
    status: () => ({ run, turns: ids.length, calls: asks.length, sent: sent.size, answered: asks.filter(got).length, out: out.size, stopped, done: asks.every(k => got(k)), dollars: +spent().toFixed(4), heldFor: +held().toFixed(4), limit, ceiling, byArm: Object.fromEntries(ARMS.map(a => [a, Object.keys(res[a]).length])) }),
    creatures: () => { const o = {}; for (const id of ids) { const c = packets.get(id).p.you.name.replace(/ \d+$/, ""); o[c] = (o[c] ?? 0) + 1; } return { packets: packets.size, unread, tooOld, sample: o, files: [...new Set(ids.map(id => packets.get(id).src))].sort() }; },
    /** The sampled turns' packets, { id: packet }, for the judging sheets. Private. */
    packets: () => Object.fromEntries(ids.map(id => [id, packets.get(id).p])),
    /** Everything that came back, as numbered parts: pack() says how many, pack(i) is one of them. No packets in it. */
    pack(i = null) {
      const s = JSON.stringify({ run, ref, models: Object.fromEntries(ARMS.map(a => [a, ARM[a].model])), seed, status: P.status(), turns: ids.map(id => { const x = packets.get(id); return { id, src: x.src, n: x.n, creature: x.p.you.name }; }),
        answers: ARMS.flatMap(arm => Object.entries(res[arm]).map(([id, r]) => { const plan = planOf(r.text); return { arm, id, ...(plan ? { plan } : { text: String(r.text ?? "").slice(0, 2000) }), ...Object.fromEntries(["bad", "error", "stop", "cost", "seconds", "first", "speed", "tries", "in", "cached", "out"].filter(k => r[k] != null).map(k => [k, r[k]])) }; })) });
      /* a part is measured as it is handed back: a string inside JSON, its quotes escaped */
      const parts = []; let from = 0, size = 0; for (let j = 0; j < s.length; j++) { const w = JSON.stringify(s[j]).length - 2; if (size + w > PART) { parts.push(s.slice(from, j)); from = j; size = 0; } size += w; } parts.push(s.slice(from));
      return i == null ? { parts: parts.length } : parts[i - 1] == null ? { refused: `parts are 1 to ${parts.length}` } : { run, part: i, of: parts.length, text: parts[i - 1] };
    },
    settled: async () => { await chain; }, busy: () => out.size > 0 && !lost.length, sizes: () => ({ instructions: prompt.length })
  };
  if (!S) { await io.save("state", { run, ref, ids, seed, limit, promptHash: hash(prompt), sent: [], stopped }); }
  globalThis.__angelBench = q; globalThis.__fast = P; return P;
}
