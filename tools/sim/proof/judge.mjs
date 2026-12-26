/* Blind judging sheets from a proof's results. In Node, no API: node judge.mjs <folder of pack parts, or a file> <out folder> <folder of private records>...
   Writes into <out>: sheets/<turn>.md (what the creature faces, its nature, three plans X Y Z as steps only), key.json (which is which), words/<turn>.md
   (the plans' own reasons: they give the third arm away, so open them after judging) and facts.json (what code can count, by arm). The records and the
   sheets are private: the out folder may not be inside a git repo. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ARMS, hash, kindName, mindWith, natureOf, turnsIn } from "./arms.mjs";

const SPAN = { tiny: 1, sm: 1, med: 1, lg: 2, huge: 3, grg: 4 }, span = s => SPAN[s] ?? 1;
/** Feet between two spaces, every second diagonal 10. */
export function feet(a, an, b, bn) { const [x, y] = [0, 1].map(i => Math.max(0, b[i] - (a[i] + an - 1), a[i] - (b[i] + bn - 1))); return 5 * (Math.max(x, y) + Math.floor(Math.min(x, y) / 2)); }
/* PF2e HUD's words as the saved fights have them, best first; any other word isn't ranked */
const HEALTH = ["Perfectly Fine", "Hurt", "Seen Better Days", "Not Feeling Good", "At Death's Door"];
/** What makes each creature itself on its own turn: abilities, spells, or a Strike by its id. None listed: nothing of its own to use on a turn. */
export const SIGNATURE = { "Zombie Shambler": ["grab", "jaws"], "Dire Wolf": ["grab", "knockdown", "worry"], "Python": ["grab", "constrict", "wrap-in-coils"], "Giant Centipede": ["mandibles"], "Ogre Warrior": ["ogre-hook"], "Hobgoblin Soldier": ["raise-a-shield"], "Boggard Swampseer": ["terrifying-croak", "destructive-croak", "fear"] };
/* a rough reading of the words, to be checked by eye */
const INTENTS = { "bring down": /bring(s|ing)? (\S+ ){0,4}down|finish|take (\S+ ){0,3}down|kill/i, "seize": /seiz|carry (\S+ ){0,2}off|drag|feed|\beat\b|\bmeal\b|devour/i, "guard": /guard|protect|keep (\S+ ){0,3}out/i, "keep away": /keep(s|ing)? (\S+ ){0,2}away|(from|at) (a )?(range|distance)|stay(s|ing)? back/i, "hinder": /hinder|pin (\S+ ){0,2}down|hamper/i, "hold a line": /hold(s|ing)? (\S+ ){0,2}line|shoulder to shoulder/i, "flee": /\bflee|break(s|ing)? off|run(s|ning)? (away|for)|escape/i, "yield": /yield|surrender/i, "lie in wait": /l(ie|ies|ying) in wait|ambush/i };
export const intentsIn = reason => Object.entries(INTENTS).filter(([, r]) => r.test(reason ?? "")).map(([k]) => k);

/** What code can count in one plan, from the packet it was made from. null: can't be told. */
export function factsOf(p, plan) {
  const you = p.you, n = span(you.size), foes = (p.perceived ?? []).filter(c => !c.yielded), name = kindName(you.name), steps = plan?.steps ?? [], up = foes.filter(c => !/^(Down|Dead)$/.test(c.healthWord ?? ""));
  const far = (at, c) => c.square ? feet(at, n, c.square, span(c.size)) : Infinity, least = Math.min(...up.map(c => far(you.square, c)));
  const rank = c => HEALTH.indexOf(c.healthWord), seen = up.filter(c => rank(c) >= 0), worst = Math.max(...seen.map(rank)), told = p.notebook?.remembers ?? [];
  const hits = steps.filter(s => ["strike", "ability", "spell"].includes(s.do)).map(s => s.target).filter(t => foes.some(c => c.label === t)), first = foes.find(c => c.label === hits[0]) ?? null;
  const last = told.map(l => /^(\w+) .*was the last to hurt/.exec(l)?.[1]).find(Boolean) ?? null, hurt = told.map(l => /^(\w+) (hurt|scratched)/.exec(l)?.[1]).filter(Boolean);
  let at = you.square; for (const s of steps) if (Array.isArray(s.to)) at = s.to;
  const own = SIGNATURE[name] ?? null, end = up.map(c => [c.label, far(at, c)]).sort((a, b) => a[1] - b[1]);
  return { signature: own ? steps.some(s => own.includes(s.item)) : null, targets: [...new Set(hits)], strikes: steps.filter(s => s.do === "strike").length,
    firstTarget: first ? { label: first.label, nearest: far(you.square, first) <= least, weakestLooking: seen.length && worst > Math.min(...seen.map(rank)) ? rank(first) === worst : null, hurtItLast: last ? first.label === last : null, hurtIt: hurt.length ? hurt.includes(first.label) : null, fallen: first.healthWord === "Down" } : null,
    leaves: steps.some(s => s.do === "flee"), yields: steps.some(s => s.intent === "yield"), moved: at[0] !== you.square[0] || at[1] !== you.square[1],
    endsAt: { square: at, nearestFoeFeet: Number.isFinite(end[0]?.[1]) ? end[0][1] : null, beganFeet: Number.isFinite(least) ? least : null, foesWithin5: end.filter(e => e[1] <= 5).map(e => e[0]) }, intents: intentsIn(plan?.reason) };
}
const creature = (c, name = c.label) => `- **${name}**${c.name && c.name !== name ? ` (${c.name})` : ""}: ${[c.state && c.state !== "observed" ? c.state : null, c.healthWord, c.distance != null ? `${c.distance} ft away` : null, c.square ? `at ${c.square}` : null, c.size && c.size !== "med" ? c.size : null, c.gear?.length ? `with ${c.gear.join(", ")}` : null, c.cover && c.cover !== "none" ? `${c.cover} cover` : null, c.conditions?.length ? `conditions: ${c.conditions.map(x => typeof x === "string" ? x : x.name ?? x.slug).join(", ")}` : null].filter(Boolean).join("; ")}`;
export const stepWords = s => { const { do: d, why, say, ...r } = s; return `${d}${Object.entries(r).filter(([, v]) => v != null).map(([k, v]) => ` ${k}: ${Array.isArray(v) ? JSON.stringify(v) : typeof v === "object" ? JSON.stringify(v) : v}`).join(",")}${say ? ` ("${say}")` : ""}`; };
/** The turn in plain words, with the nature every plan is judged against. */
export function situation(p, nature) {
  const y = p.you, g = p.ground, rows = (g?.rows ?? []).map(r => [...r]), put = (q, ch) => { const r = rows[q?.[1] - g?.from?.[1]]; if (r && r[q[0] - g.from[0]] != null) r[q[0] - g.from[0]] = ch; };
  for (const c of p.allies ?? []) put(c.square, "m"); for (const c of p.perceived ?? []) put(c.square, /^E\d$/.test(c.label ?? "") ? c.label[1] : "E"); put(y.square, "@");
  const mind = nature ? mindWith(nature, p.mind) : p.mind ?? {};
  return [`# ${kindName(y.name)} (${y.label}), round ${p.round}`, `HP ${y.hp}, ${y.actionsLeft} actions, Speed ${y.speed}, at ${y.square}${y.conditions?.length ? `, conditions: ${y.conditions.map(c => typeof c === "string" ? c : c.name ?? c.slug).join(", ")}` : ""}.`,
    `**Strikes:** ${(y.strikes ?? []).map(s => `${s.name} (${s.id}; ${s.range ?? s.maxRange ? `range ${s.range ?? s.maxRange}` : `reach ${s.reach}`}; ${s.damage}${s.effects?.length ? `; ${s.effects.join(", ")}` : ""})`).join("; ") || "none"}.`,
    `**Abilities:** ${(y.abilities ?? []).map(a => `${a.name} (${a.id}, ${a.kind}${a.cost != null ? ` ${a.cost}` : ""}${a.recharging ? ", recharging" : ""})`).join("; ") || "none"}.`, ...(y.spells?.length ? [`**Spells:** ${y.spells.map(s => `${s.name} (${Object.entries(s.ranks ?? {}).map(([r, v]) => `rank ${r}: ${v}`).join(", ")})`).join("; ")}.`] : []),
    `## Its nature`, ...Object.entries(mind).filter(([k]) => k !== "pick").map(([k, v]) => `- ${k}: ${v}`), `## Foes it perceives`, ...((p.perceived ?? []).map(c => creature(c)).join("\n") || "- none").split("\n"), `## Its side`, ...((p.allies ?? []).map(c => creature(c)).join("\n") || "- nobody").split("\n"),
    ...(p.notebook ? [`## What it remembers`, ...[...(p.notebook.remembers ?? []), ...(p.notebook.alliesDid ?? []), p.notebook.side].filter(Boolean).map(l => `- ${l}`)] : []),
    ...(rows.length ? [`## The ground, from ${JSON.stringify(g.from)} (@ this creature, a digit is that foe, m its side; # and T blocked, d difficult, c cover)`, "```", ...rows.map(r => r.join("")), "```", ...(g.walls?.length ? [`Thin walls: ${JSON.stringify(g.walls)}`] : [])] : [])].join("\n");
}
export const orderOf = (run, id) => [...ARMS].sort((a, b) => hash(`${run}${id}${a}`) - hash(`${run}${id}${b}`));
/** result: the unpacked pack(); packets: a Map of id to turn. Out: { sheets, words, key, facts, missing }. */
export function judge(result, packets, natures) {
  const by = {}; for (const a of result.answers) (by[a.id] ??= {})[a.arm] = a; const o = { sheets: {}, words: {}, key: {}, facts: {}, missing: [], partial: [] };
  for (const [id, r] of Object.entries(by)) { const p = packets.get(id)?.p; if (!p) { o.missing.push(id); continue; } if (!ARMS.every(a => r[a]?.plan && !r[a].bad)) { o.partial.push(id); continue; }
    const order = orderOf(result.run, id); o.key[id] = Object.fromEntries(order.map((a, i) => ["XYZ"[i], a])); o.facts[id] = { creature: kindName(p.you.name), ...Object.fromEntries(ARMS.map(a => [a, factsOf(p, r[a].plan)])) };
    o.sheets[id] = `${situation(p, natureOf(natures, p.you.name))}\n\n## The plans\n${order.map((a, i) => `\n### ${"XYZ"[i]}\n${r[a].plan.steps.map((s, k) => `${k + 1}. ${stepWords(s)}`).join("\n")}`).join("\n")}\n\n## Judge\nWhich plan is most this creature? Which plays best? Do any two come to the same thing?\n`;
    o.words[id] = order.map((a, i) => `### ${"XYZ"[i]}\n${r[a].plan.reason ?? ""}\n${r[a].plan.steps.map((s, k) => `${k + 1}. ${s.why ?? ""}`).join("\n")}`).join("\n\n") + "\n"; }
  return o;
}
/** The parts of pack(), in any order, as one result. */
export function unpack(parts) { const l = [...parts].sort((a, b) => a.part - b.part); if (!l.length || l.length !== l[0].of || l.some((p, i) => p.part !== i + 1 || p.of !== l[0].of || p.run !== l[0].run)) throw new Error("Some parts are missing, or they are from different packs."); return JSON.parse(l.map(p => p.text).join("")); }

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [from, to, ...recs] = process.argv.slice(2); if (!from || !to || !recs.length) { console.error("node judge.mjs <pack parts> <out folder> <records folder>..."); process.exit(1); }
  for (let d = path.resolve(to); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, ".git"))) { console.error("The out folder is inside a git repo, and the sheets are private."); process.exit(1); } if (d === path.dirname(d)) break; }
  const read = f => JSON.parse(fs.readFileSync(f, "utf8")), files = fs.statSync(from).isDirectory() ? fs.readdirSync(from).filter(f => f.endsWith(".json")).map(f => path.join(from, f)) : [from], got = files.map(read), result = got.length === 1 && got[0].answers ? got[0] : unpack(got.flat());
  const packets = new Map(); for (const d of recs) for (const f of fs.readdirSync(d, { recursive: true }).filter(f => String(f).endsWith(".json"))) for (const x of turnsIn(read(path.join(d, String(f))), String(f))) if (!packets.has(x.id)) packets.set(x.id, x);
  const o = judge(result, packets, read(new URL("../natures/first-ten.json", import.meta.url)));
  for (const d of ["sheets", "words"]) { fs.mkdirSync(path.join(to, d), { recursive: true }); for (const [id, t] of Object.entries(o[d])) fs.writeFileSync(path.join(to, d, `${id}.md`), t); }
  fs.writeFileSync(path.join(to, "key.json"), JSON.stringify(o.key, null, 1)); fs.writeFileSync(path.join(to, "facts.json"), JSON.stringify(o.facts, null, 1));
  const src = Object.fromEntries((result.turns ?? []).map(t => [t.id, t.src])); console.log(`${Object.keys(o.sheets).length} sheets; ${o.partial.length} turns without three whole plans; ${o.missing.length} turns whose packet isn't in the records${o.missing.length ? `: fetch ${[...new Set(o.missing.map(id => src[id]))].join(", ")}` : ""}.`);
}
