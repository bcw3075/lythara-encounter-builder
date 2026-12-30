/* THE LOADER of natures in files (--natures-all, step N8): natures/all/<slug>.json, written in the words of schema.mjs, becomes what the brain plays: the same form as natures/first-ten.struct.mjs, with its numbers (brain.table.mjs: numbersOf) and what an order is worth to it (bandOf) beside it.
   A file whose form is wrong stops the run: check.mjs says the same reasons and more (it also asks the creature's card). Nothing here chooses a number. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SILENT, picks, shapeOf, slugOf } from "./schema.mjs";
import { answered } from "../layers.mjs";
import { LADDERS, OWN_WORDS, TEMPERS, bandOf, moraleRow, numbersOf } from "../brain.table.mjs";

export const FOLDER = path.join(path.dirname(fileURLToPath(import.meta.url)), "all");
/* what each word of `about` is for the brain: ranks of [intent, when it can be held] (WHEN in intent.mjs) */
const RANKS = { "bring down": [["bringDown", "always"]], seize: [["seize", "always"]], "shoot or cast": [["shoot", "always"]], "guard its place": [["guard", "its place is entered or it is attacked"], ["lurk", "always"]], "feed or hold": [["seize", "it holds someone or someone is down"]], feed: [["seize", "someone is down and nothing hurts it"]], "guard its meal": [["guard", "its meal is down"]],
  "lie in wait": [["lurk", "it began hidden and nobody is near"]], "hold the line": [["line", "two others stand"]], "answer a challenge": [["hinder", "someone defied it before its warriors"]] };
const WANTS = { "its place kept": "nobody in its place", "a meal": "a meal", feeding: "feeding" }, CORNERED = { "never yields": { is: "fights on", asks: false }, "fights on": { is: "fights on" }, "makes a last stand": { is: "a last stand" }, yields: { is: "yields" }, "yields rather than run": { is: "yields", first: true }, "yields, but not before its leader": { is: "yields", unless: "its leader" }, "yields, but not before its own": { is: "yields", unless: "its own" } };

/** A checked draft as the brain reads it, for the creature of this card (its own Mind stands in where the entry is silent). */
export function structOf(d, card) {
  const p = answered(card, picks(d), SILENT), n = numbersOf(p), P = d.plays, from = k => Array.isArray(P[k]) ? P[k].map(x => x.from).join(" / ") : P[k]?.from ?? null, one = (k, is, more = {}) => ({ is, ...more, from: from(k) }), ways = p.ways ?? [], has = w => ways.some(x => x.is === w), named = w => ways.find(x => x.is === w)?.with;
  const fights = { ...(has("opens with a grab") ? { opens: "grabbing" } : {}), ...(named("uses on the held") ? { holding: named("uses on the held") } : {}), ...(named("close weapon") ? { beside: named("close weapon") } : {}), ...(has("charges in") ? { rush: true } : {}), ...(has("trips them") ? { trips: true } : {}), ...(has("raises its shield") ? { shield: true } : {}), ...(has("strikes and slips back") ? { slipsBack: true } : {}), ...(n.shootsUntil !== null ? { shootsUntil: true } : {}), ...(has("uses a power") ? { powers: ways.filter(w => w.is === "uses a power").map(w => [w.with, w.on]) } : {}) };
  const silent = p.givesUp === SILENT, never = p.givesUp === "never" || silent && moraleRow({ ...card, mind: p.mind, nature: {} /* as it will be played: a swarm with a nature (N8i) */ }).weights === null, also = p.alsoGivesUp ?? [], corner = CORNERED[p.cornered ?? "never yields"];
  return { written: true, picks: p, numbers: n, band: bandOf(p), mistakes: Object.fromEntries((p.mistakes ?? []).map(m => [m.is, m.ever])),
    mind: one("mind", p.mind), discipline: one("discipline", p.discipline), intents: one("about", [...(never ? [] : [[["flee", "it gives up and has a way out"]]]), ...p.about.flatMap(a => RANKS[a].map(r => [r]))]), goesFor: one("goesFor", p.goesFor), fights: one("ways", fights), wants: one("wants", WANTS[p.wants] ?? "none", { said: p.wants }), fallen: one("fallen", p.fallen === SILENT ? "leaves" : p.fallen), held: one("held", p.held === "holds on"),
    temper: one("temper", p.temper === SILENT ? TEMPERS.find(r => r.is({ ...card, mind: p.mind, discipline: p.discipline })).temper : p.temper), givesUp: one("givesUp", never ? [] : [p.givesUp, ...also], { ...(silent ? { asKind: true } : {}), ...(n.gHurt !== null ? { before: beforeOf(p) } : {}), ...(earlyOf(p).length ? { early: earlyOf(p) } : {}) }), leader: one("alsoGivesUp", also.includes("its leader falls")), vain: one("alsoGivesUp", also.includes("nothing it tries works")),
    ...(corner ? { cornered: one("cornered", corner.is, corner) } : {}) /* silent: as its kind */, post: one("post", p.post ?? null), lost: one("lost", p.lost), ...(P.afterFleeing ? { afterFleeing: one("afterFleeing", p.afterFleeing) } : {}) };
}
const beforeOf = p => LADDERS.givesUp[p.givesUp]?.before;
/* what the entry itself says is reason enough at any health: it wins over the owner's 15 and 30% (FLIGHT) */
const earlyOf = p => [...(p.givesUp === "when half its side is gone" || p.givesUp === "when the fight turns" /* "either will do" (N8f) */ ? ["half its side"] : p.givesUp === "at the first hard blow" ? ["its first hard blow"] : p.givesUp === "when badly hurt" ? ["its own wounds"] /* "its own wounds decide, whatever becomes of the others" (N8g) */ : []), ...(p.alsoGivesUp ?? []).flatMap(k => OWN_WORDS[k] ?? [])];
/** The words in the module's own seven lines, for its packet. (What the module has no line for yet stays in the file.) */
export const linesOf = d => Object.fromEntries(["mind", "goesFor", "fightsBy", "givesUp", "discipline", "knows", "notes"].filter(k => d.words[k]).map(k => [k, { ...(k === "mind" || k === "discipline" ? { pick: d.plays[k].is } : {}), text: d.words[k], by: "gm" }]));

const kept = new Map();
/** Every nature of a folder: { size, names, of(card): that card with its nature, or null }. Throws with every reason when a file's form is wrong. */
/** The folder named after --natures-all on a command line (natures kept outside the repository), true for natures/all, false without the switch. */
export const folderFrom = (argv = process.argv) => { const k = argv.indexOf("--natures-all"), v = argv[k + 1]; return k < 0 ? false : v && !v.startsWith("--") ? path.resolve(v) : true; };
export function loadAll(folder = FOLDER) {
  if (folder === true) folder = FOLDER; if (folder !== FOLDER && !fs.existsSync(folder)) throw new Error("--natures-all: there is no such folder."); if (kept.has(folder)) return kept.get(folder); const by = new Map(), bad = [], made = new WeakMap();
  for (const f of fs.existsSync(folder) ? fs.readdirSync(folder).filter(f => f.endsWith(".json")).sort() : []) { let d; try { d = JSON.parse(fs.readFileSync(path.join(folder, f), "utf8")); } catch (e) { bad.push(`${f}: ${e.message}`); continue; } const why = shapeOf(d); if (d?.name && `${slugOf(d.name)}.json` !== f) why.push(`It is the nature of ${d.name}: its file should be ${slugOf(d.name)}.json.`); if (why.length) bad.push(...why.map(w => `${f}: ${w}`)); else by.set(d.name, d); }
  if (bad.length) throw new Error(`Natures that can't be played:\n${bad.join("\n")}`);
  const out = { size: by.size, names: [...by.keys()], draft: name => by.get(name), of(c) { const d = by.get(c.name); if (!d) return null; let k = made.get(c); if (!k) made.set(c, k = { ...c, mind: d.plays.mind.is, discipline: d.plays.discipline.is, nature: structOf(d, c), lines: linesOf(d) }); return k; } }; kept.set(folder, out); return out;
}
