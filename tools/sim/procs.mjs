/* A range of seeds shared out over processes: each plays its own part (sum.mjs) and the sums are added up. run.mjs and duel.mjs use it; it forks itself. */
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { heroCards, loadCards } from "./cards.mjs";
import { tables } from "./lineup.mjs";
import { add, empty, playRange } from "./sum.mjs";

if (process.send && process.argv.includes("--sim-worker")) {
  const cards = loadCards(), by = {};
  process.on("message", m => { if (m.stop) return process.disconnect(); const t = process.hrtime.bigint(), kind = m.sharp ? "sharp" : "ordinary", { sharp, ...rest } = m, s = playRange({ ...rest, cards, by: by[kind] ??= tables(cards, l => heroCards(kind, l)) }); process.send({ sum: s, seconds: Number(process.hrtime.bigint() - t) / 1e9 }); });
  process.send({ ready: true });
}
/** Plays seeds from to from + n - 1 on so many processes. The rest as playRange takes it, and sharp. Out: { total, seconds (without the time to read the cards), own: fights a second of each process }. */
export async function playAll({ from, n, procs, ...opts }) { const pool = await openPool(procs); try { return await pool.play({ from, n, ...opts }); } finally { pool.close(); } }
/** The same processes for run after run: { play, close }. */
export async function openPool(procs) {
  const kids = Array.from({ length: procs }, () => fork(fileURLToPath(import.meta.url), ["--sim-worker"])), next = k => new Promise((ok, no) => { const gone = c => no(new Error(`a process ended early (${c})`)); k.once("exit", gone); k.once("message", m => { k.off("exit", gone); ok(m); }); });
  await Promise.all(kids.map(next));
  return { close() { for (const k of kids) k.send({ stop: true }); }, async play({ from, n, ...opts }) {
    const size = Math.floor(n / procs), parts = kids.map((_, k) => ({ from: from + k * size + Math.min(k, n % procs), n: size + (k < n % procs ? 1 : 0), ...opts })), t = process.hrtime.bigint(), got = await Promise.all(kids.map((k, i) => { const r = next(k); k.send(parts[i]); return r; })), seconds = Number(process.hrtime.bigint() - t) / 1e9, total = empty();
    for (const g of got) add(total, g.sum); return { total, seconds, own: got.map(g => Math.round(g.sum.fights / g.seconds)) }; } };
}
