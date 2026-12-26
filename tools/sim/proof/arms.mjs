/* The proof's three arms: the same saved turn, thought through as it is today, with the creature's nature in its mind lines, and with that and an
   intent asked for. Pure: it runs in Node and on the bridge's page. The nature goes in through the module's own `assemble` and `forPacket`, so it has the
   form a GM-written profile has in a packet. */
import { assemble, cleanLines, forPacket, CAPS } from "../../../scripts/minds.mjs";

export const MODEL = "claude-opus-5-6", MAX_TOKENS = 16000;   /* no effort is sent: the module's API route sends none either (the model's own default, medium) */
export const ARMS = ["today", "nature", "intent"];
export const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const kindName = name => String(name ?? "").replace(/ \d+$/, "").trim();
/** Close kin who share a nature. Empty on purpose: first-ten.md calls the creatures it left out "close to" a chosen one, never the same. */
export const ALIAS = {};

/** What the six lines can't hold, added to Notes. Each rests on that creature's own entry in first-ten.json (its lines, playsBadly, company, couldNotHold). */
export const EXTRA = {
  "Zombie Shambler": "What it wants here: to eat the living, nothing else. With the fallen and the held: feeds on them. Temper: nothing frightens, angers or hurries it.",
  "Skeleton Guard": "What it wants here: to keep people out. Its post: the ground where the fight found it. With the fallen: leaves them. Temper: steady; it stands in the open even when it is losing.",
  "Dire Wolf": "What it wants here: a meal; it may leave with one. With the fallen and the held: holds on and shakes the one in its jaws, a moment longer than is wise. Temper: foul once its blood is up.",
  "Python": "What it wants here: one victim to squeeze and swallow, or to be left alone. With the fallen and the held: holds on, and keeps squeezing even while others hit it. Temper: slow and patient.",
  "Giant Centipede": "What it wants here: food. With the fallen and the held: feeds on whoever has stopped moving, even with other foes beside it. Temper: skittish once hurt.",
  "Goblin Warrior": "What they want here: fun, havoc and glory. Temper: rash; they learn late that a fight is lost. Can't resist: a taunt, a trick, something to burn or break, even with a foe open to them. Can't bear: horses, and dogs or wolves, whom they hate.",
  "Xulgath Warrior": "What they want here: a trophy and the others' respect. With the fallen: robs them. Temper: furious. Can't resist: a fine weapon; they leave a hurt foe for a better-armed one.",
  "Ogre Warrior": "What they want here: sport and captives; with the sport gone, so is the reason to fight. With the fallen: goes on hurting them. Temper: hateful, easily fooled. Care for their own side: none; two of them fight over the same small victim.",
  "Hobgoblin Soldier": "What they want here: to hold the line and carry out the order. With the fallen: leaves them until the fight is won, and lets a badly hurt foe limp away sooner than open the line. Temper: steady under pressure.",
  "Boggard Swampseer": "What they want here: to be feared and obeyed. Temper: proud; they walk into sword reach to answer whoever hurt or defied them, and try again to frighten one who shrugged it off. Care for their own side: spares only boggards."
};

/** natures: first-ten.json. Out: the entry for a creature's name, or null. */
export function natureOf(natures, name) { const n = kindName(name), k = Object.hasOwn(ALIAS, n) ? ALIAS[n] : n; return natures?.creatures?.find(c => c.name === k) ?? null; }
export const notesOf = nature => [nature.lines.notes?.text, EXTRA[nature.name]].filter(Boolean).join(" ");
/** The mind block a packet would carry with this nature written as the encounter's profile. The pronoun and "started" (how the fight found it) are not the profile's: they stay as recorded. */
export function mindWith(nature, was) {
  const raw = Object.fromEntries(Object.entries(nature.lines).map(([k, l]) => [k, { ...(l.pick ? { pick: l.pick } : {}), text: k === "notes" ? notesOf(nature) : l.text, by: "gm" }]));
  for (const [k, l] of Object.entries(raw)) { const max = k === "notes" ? CAPS.storeNotes : CAPS.store; if (l.text.length > max) throw new Error(`${nature.name}, ${k}: ${l.text.length} characters, more than ${max}`); }
  const { mind, held } = forPacket(assemble([{ from: "encounter", name: "", lines: cleanLines(raw, { by: "gm" }) }, { from: "statblock", name: "", lines: cleanLines({ pronoun: { pick: nature.pronoun } }, { by: "module" }) }]));
  if (!mind || held.length) throw new Error(`${nature.name}: a line was held back`);
  return { ...mind, ...(was?.pronoun ? { pronoun: was.pronoun } : {}), ...(was?.started ? { started: was.started } : {}) };
}
export function packetFor(arm, p, natures) {
  if (arm === "today") return p;
  const n = natureOf(natures, p.you.name); if (!n) throw new Error(`no nature for ${p.you.name}`);
  return { ...p, mind: mindWith(n, p.mind) };
}

export const INTENT = `Its intent: before you plan, decide what this creature wants in this fight right now, by its mind: bring down a chosen foe; seize someone and carry them off or feed; guard a place or a leader; keep away and shoot or cast; hinder the most dangerous foe; hold a line with its band; break off and flee; yield; lie in wait. It keeps that intent unless something it could see has changed: its foe fell, it was badly hurt, a friend or leader fell, someone new hurt it, or its reason to fight is gone. Plan the whole turn toward it. Begin the plan's "reason" with the intent and what would change it (two short sentences are fine).`;
export const systemFor = (arm, prompt) => arm === "intent" ? `${prompt}\n\n${INTENT}` : prompt;

/* word for word what the old bench sent (tools/bench/arms.mjs, ASK and event) */
const ASK = 'A monster needs you. Below is the event, with its packet. Answer with the JSON alone: for a "choice" event the choice, for a "look" event the look, otherwise the plan.';
export const textFor = (id, packet) => `${ASK}\n\n${JSON.stringify({ kind: "turn", requestId: id, packet })}`;
/** One ask, as the bridge's lane takes it (its src/bench.mjs, cleanAsk). */
export const askFor = (arm, x, { prompt, natures }) => ({ id: `${arm}|${x.id}`, model: MODEL, maxTokens: MAX_TOKENS, system: systemFor(arm, prompt), text: textFor(x.id, packetFor(arm, x.p, natures)) });

/* Opus 5.6, dollars a million tokens: [input, cache write, cache read, output]; the bridge's own table (its src/config.mjs, apiPrices) */
export const PRICE = [4, 5, 0.2, 20];
/** The most one ask can cost, by the bridge's own sum: a third of a token a character, written to the cache, and every output token used. */
export const worstOf = a => ((a.system.length + a.text.length) / 3 * PRICE[1] + a.maxTokens * PRICE[3]) / 1e6;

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
/** At most `n` turns spread over the creatures that have a nature, the same ones for the same seed. Two turns running of one creature in one fight are
    taken only when nothing else is left. packets: from `turnsIn`. Out: ids. */
export function sample(packets, natures, { n = 90, seed = 1 } = {}) {
  const by = {}; for (const x of packets) { const c = natureOf(natures, x.p.you.name); if (c) (by[c.name] ??= []).push(x); }
  const names = Object.keys(by).sort((a, b) => hash(`${seed}${a}`) - hash(`${seed}${b}`)), out = [], took = new Set(), key = (x, k) => `${x.src}|${x.who}|${k}`;
  for (const l of Object.values(by)) l.sort((a, b) => hash(`${seed}${a.id}`) - hash(`${seed}${b.id}`) || (a.id < b.id ? -1 : 1));
  for (const strict of [true, false]) for (let more = true; more && out.length < n;) { more = false; for (const c of names) { if (out.length >= n) break;
    const i = by[c].findIndex(x => !strict || !(took.has(key(x, x.k - 1)) || took.has(key(x, x.k + 1)))); if (i < 0) continue; const [x] = by[c].splice(i, 1); took.add(key(x, x.k)); out.push(x.id); more = true; } }
  return out;
}
