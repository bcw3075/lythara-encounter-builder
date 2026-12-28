/* Blind judging sheets from the speed trial. In Node, no API: node judge.mjs <pack parts, a file or a folder> <packets file> <out folder>
   Writes sheets/<turn>.md (what the creature faces and the two plans, X and Y, as steps only), key.json (which is which; open it after judging) and
   facts.json (seconds, tokens and dollars by arm). The packets and sheets are private: the out folder may not be inside a git repo. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ARMS, hash, kindName } from "./arms.mjs";

const creature = (c, name = c.label) => `- **${name}**${c.name && c.name !== name ? ` (${c.name})` : ""}: ${[c.state && c.state !== "observed" ? c.state : null, c.healthWord, c.distance != null ? `${c.distance} ft away` : null, c.square ? `at ${c.square}` : null, c.size && c.size !== "med" ? c.size : null, c.gear?.length ? `with ${c.gear.join(", ")}` : null, c.cover && c.cover !== "none" ? `${c.cover} cover` : null, c.conditions?.length ? `conditions: ${c.conditions.map(x => typeof x === "string" ? x : x.name ?? x.slug).join(", ")}` : null].filter(Boolean).join("; ")}`;
export const stepWords = s => { const { do: d, why, say, ...r } = s; return `${d}${Object.entries(r).filter(([, v]) => v != null).map(([k, v]) => ` ${k}: ${Array.isArray(v) ? JSON.stringify(v) : typeof v === "object" ? JSON.stringify(v) : v}`).join(",")}${say ? ` ("${say}")` : ""}`; };
/** The turn in plain words. */
export function situation(p) {
  const y = p.you, g = p.ground, rows = (g?.rows ?? []).map(r => [...r]), put = (q, ch) => { const r = rows[q?.[1] - g?.from?.[1]]; if (r && r[q[0] - g.from[0]] != null) r[q[0] - g.from[0]] = ch; };
  for (const c of p.allies ?? []) put(c.square, "m"); for (const c of p.perceived ?? []) put(c.square, /^E\d$/.test(c.label ?? "") ? c.label[1] : "E"); put(y.square, "@");
  const mind = p.mind ?? {};
  return [`# ${kindName(y.name)} (${y.label}), round ${p.round}`, `HP ${y.hp}, ${y.actionsLeft} actions, Speed ${y.speed}, at ${y.square}${y.conditions?.length ? `, conditions: ${y.conditions.map(c => typeof c === "string" ? c : c.name ?? c.slug).join(", ")}` : ""}.`,
    `**Strikes:** ${(y.strikes ?? []).map(s => `${s.name} (${s.id}; ${s.range ?? s.maxRange ? `range ${s.range ?? s.maxRange}` : `reach ${s.reach}`}; ${s.damage}${s.effects?.length ? `; ${s.effects.join(", ")}` : ""})`).join("; ") || "none"}.`,
    `**Abilities:** ${(y.abilities ?? []).map(a => `${a.name} (${a.id}, ${a.kind}${a.cost != null ? ` ${a.cost}` : ""}${a.recharging ? ", recharging" : ""})`).join("; ") || "none"}.`, ...(y.spells?.length ? [`**Spells:** ${y.spells.map(s => `${s.name} (${Object.entries(s.ranks ?? {}).map(([r, v]) => `rank ${r}: ${v}`).join(", ")})`).join("; ")}.`] : []),
    `## Its nature`, ...Object.entries(mind).filter(([k]) => k !== "pick").map(([k, v]) => `- ${k}: ${v}`), `## Foes it perceives`, ...((p.perceived ?? []).map(c => creature(c)).join("\n") || "- none").split("\n"), `## Its side`, ...((p.allies ?? []).map(c => creature(c)).join("\n") || "- nobody").split("\n"),
    ...(p.notebook ? [`## What it remembers`, ...[...(p.notebook.remembers ?? []), ...(p.notebook.alliesDid ?? []), p.notebook.side].filter(Boolean).map(l => `- ${l}`)] : []),
    ...(rows.length ? [`## The ground, from ${JSON.stringify(g.from)} (@ this creature, a digit is that foe, m its side; # and T blocked, d difficult, c cover)`, "```", ...rows.map(r => r.join("")), "```", ...(g.walls?.length ? [`Thin walls: ${JSON.stringify(g.walls)}`] : [])] : [])].join("\n");
}
export const orderOf = (run, id) => [...ARMS].sort((a, b) => hash(`${run}${id}${a}`) - hash(`${run}${id}${b}`));
/** result: the unpacked pack(); packets: { id: packet }. */
export function judge(result, packets) {
  const by = {}, o = { sheets: {}, key: {}, missing: [], partial: [] }; for (const a of result.answers) (by[a.id] ??= {})[a.arm] = a;
  for (const [id, r] of Object.entries(by)) { const p = packets[id]; if (!p) { o.missing.push(id); continue; } if (!ARMS.every(a => r[a]?.plan && !r[a].bad)) { o.partial.push(id); continue; }
    const order = orderOf(result.run, id); o.key[id] = Object.fromEntries(order.map((a, i) => ["XY"[i], a]));
    o.sheets[id] = `${situation(p)}\n\n## The plans\n${order.map((a, i) => `\n### ${"XY"[i]}\n${r[a].plan.steps.map((s, k) => `${k + 1}. ${stepWords(s)}`).join("\n")}`).join("\n")}\n`; }
  return o;
}
const mid = l => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
/** By arm: how many, the middle and the slowest tenth of the seconds, to the first word, tokens out, dollars; and the seconds saved turn by turn. */
export function speeds(result) {
  const o = {}, at = {}; for (const arm of ARMS) { const l = result.answers.filter(a => a.arm === arm && !a.bad); for (const a of l) (at[a.id] ??= {})[arm] = a.seconds; const s = l.map(a => a.seconds).sort((a, b) => a - b), sum = l.reduce((t, a) => t + a.cost, 0);
    o[arm] = { n: l.length, middle: mid(s), slowTenth: s[Math.floor(s.length * 0.9)] ?? null, first: mid(l.map(a => a.first).filter(Number.isFinite)), out: mid(l.map(a => a.out)), each: l.length ? +(sum / l.length).toFixed(4) : null, dollars: +sum.toFixed(3) }; }
  const d = Object.values(at).filter(x => ARMS.every(a => x[a] != null)).map(x => x.today - x.fast); return { ...o, saved: { n: d.length, middle: mid(d), faster: d.filter(x => x > 0).length } };
}
/** The parts of pack(), in any order, as one result. */
export function unpack(parts) { const l = [...parts].sort((a, b) => a.part - b.part); if (!l.length || l.length !== l[0].of || l.some((p, i) => p.part !== i + 1 || p.of !== l[0].of || p.run !== l[0].run)) throw new Error("Some parts are missing, or they are from different packs."); return JSON.parse(l.map(p => p.text).join("")); }

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [from, pk, to] = process.argv.slice(2); if (!from || !pk || !to) { console.error("node judge.mjs <pack parts> <packets file> <out folder>"); process.exit(1); }
  for (let d = path.resolve(to); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, ".git"))) { console.error("The out folder is inside a git repo, and the sheets are private."); process.exit(1); } if (d === path.dirname(d)) break; }
  const read = f => JSON.parse(fs.readFileSync(f, "utf8")), files = fs.statSync(from).isDirectory() ? fs.readdirSync(from).filter(f => f.endsWith(".json")).map(f => path.join(from, f)) : [from], got = files.map(read), result = got.length === 1 && got[0].answers ? got[0] : unpack(got.flat()), o = judge(result, read(pk));
  fs.mkdirSync(path.join(to, "sheets"), { recursive: true }); for (const [id, t] of Object.entries(o.sheets)) fs.writeFileSync(path.join(to, "sheets", `${id}.md`), t);
  fs.writeFileSync(path.join(to, "key.json"), JSON.stringify(o.key, null, 1)); fs.writeFileSync(path.join(to, "facts.json"), JSON.stringify(speeds(result), null, 1)); console.log(`${Object.keys(o.sheets).length} sheets; ${o.partial.length} turns without two whole plans; ${o.missing.length} without a packet.`, speeds(result));
}
