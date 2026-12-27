/* THE VALIDATOR of written natures (step N8): node tools/sim/natures/check.mjs FILES OR FOLDERS [--sheets DIR | --no-sheets] [--split DIR]
   Each file holds one nature, or several in a row (an outside writer's answer as it came: fences and words round the objects are skipped, but an answer with no object in it is refused). For each: "passes", or every reason it is refused, one a line. Ends with 1 if any was.
     its form           schema.mjs: caps, vocabularies, each pick with its sentence word for word, what a Mind must have, what a draft says against itself
     against the card   the exact name; no stat numbers; no Strike, ability, spell, language, speed or sense its card and entry haven't; nothing it has no body for (holding on without a grab, shooting without a shot)
   What it can't judge is whether a line is TRUE. For that it writes a sheet for the second reader, one a creature, into tools/sim/out/natures/ (git-ignored: it holds book text): the sentences of the creature's own entry that speak of fighting, fleeing, prey, tactics, guarding or leaders, and the nature's lines, each to be marked BACKED, AGAINST or NOT IN THE TEXT.
   --split writes each nature that passes into a folder of its own choice as <slug>.json, ready to be read; it never writes into natures/all by itself. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BADLY, LINES, PLAYS, SEEN, SILENT, picks, pieces, said, shapeOf, slugOf } from "./schema.mjs";
import { entries, spellNames, textOf } from "./entry.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), SHEETS = path.join(HERE, "..", "out", "natures");

/* ---- names in the words ---- */
const one = w => /(ss|us|is)$/.test(w) ? w : /ies$/.test(w) && w.length > 4 ? `${w.slice(0, -3)}y` : /(ches|shes|xes|sses|zes)$/.test(w) ? w.slice(0, -2) : /s$/.test(w) && w.length > 3 ? w.slice(0, -1) : w;
export const plainName = s => String(s).toLowerCase().replace(/\(.*?\)/g, " ").replace(/['’]s\b/g, "").replace(/[^a-z\s-]/g, " ").replace(/-/g, " ").split(/\s+/).filter(Boolean).map(one).join(" ");
/* names that are plain words too: a single one of these is a name only when it is written as one, with a capital in the middle of a sentence */
const EVERYDAY = new Set("arm body bite book bottle branch brick broom cane card corpse flame foot fruit gust hand icicle journal lance leaf leave leg maul pen pick rock root sap seed shock shovel skull slam spike spit splinter sting torch touch trunk vine wave wing apple whip fist horn club dart".split(" "));
/* ... and spells of one word that nobody writes by chance */
const MAGIC = new Set("fireball thunderstrike disintegrate prestidigitation translocate teleport levitate ventriloquism everlight sunburst phantasmagoria synesthesia spellwrack".split(" "));
/* what everybody can do, and words of the rules that are no creature's own */
const COMMON = new Set(["strike", "stride", "step", "stand", "escape", "trip", "grapple", "shove", "disarm", "demoralize", "raise a shield", "raise shield", "take cover", "hide", "sneak", "seek", "feint", "aid", "interact", "ready", "crawl", "delay", "leap", "tumble through", "recall knowledge", "sustain", "cast a spell", "release", "drop prone", "reposition", "create a diversion", "point out", "speed", "fly", "swim", "climb", "burrow", "perception", "stealth", "athletics",
  "mindless", "animal", "simple", "cunning", "tactician", "trained tactician", "none", "pack", "loose", "trained", "drilled", "steady", "wild", "proud", "timid", "frightened", "sickened", "prone", "grabbed", "restrained", "off guard", "clumsy", "enfeebled", "slowed", "stunned", "drained", "stupefied", "dazzled", "blinded", "fleeing", "hidden", "unconscious", "dying", "i", "it", "they", "he", "she", "hp", "ac", "dc", "map" /* refused as numbers */]);
/* the rules' own abilities whose names nobody uses by chance, and spells by names the data has given up: a writer who uses these writes from memory */
const RULES = ["reactive strike", "attack of opportunity", "swallow whole", "frightful presence", "pack attack", "sneak attack", "throw rock", "aquatic ambush", "shield block", "breath weapon", "change shape", "goblin scuttle"];
const OLD = { "produce flame": "Ignition", "burning hands": "Breathe Fire", "magic missile": "Force Barrage", "ray of frost": "Frostbite", "acid splash": "Caustic Blast", "true strike": "Sure Strike", "mage armor": "Mystic Armor", "mage hand": "Telekinetic Hand", "dancing lights": "Light", "color spray": "Dizzying Colors", "chill touch": "Void Warp", "disrupt undead": "Vitality Lash", "shocking grasp": "Thunderstrike", "spider climb": "Gecko Grip", "feather fall": "Gentle Landing", entangle: "Entangling Flora", barkskin: "Oaken Resilience", tanglefoot: "Tangle Vine", "touch of idiocy": "Stupefy", "hideous laughter": "Laughing Fit", "ray of enfeeblement": "Enfeeble", "faerie fire": "Revealing Light", glitterdust: "Revealing Light", "dimension door": "Translocate", stoneskin: "Mountain Resilience", "gaseous form": "Vapor Form", "flaming sphere": "Floating Flame", "obscuring mist": "Mist", "sound burst": "Noise Blast", "see invisibility": "See the Unseen", "flat-footed": "off-guard" };
const FORMER = new Map(Object.entries(OLD).filter(([, now]) => now).map(([was, now]) => [plainName(was), now]));
let known = null;
/* every Strike, ability and spell there is, by plain name: { strike, ability, spell } */
function names() {
  if (known) return known; known = new Map(); const put = (n, kind) => { const k = plainName(n); if (k) (known.get(k) ?? known.set(k, new Set()).get(k)).add(kind); };
  for (const e of entries().values()) { for (const s of e.strikes) put(s.name, "Strike"); for (const a of e.abilities) put(a.name, "ability"); for (const s of e.spells) put(s, "spell"); } for (const s of spellNames()) put(s, "spell"); for (const r of RULES) put(r, "ability"); return known;
}
let kin = null;
const kindred = () => kin ??= new Set([...entries().values()].flatMap(e => [...e.name.split(/[\s-]+/), ...e.traits, ...e.langs]).map(plainName));
/* every run of words in a text, to ask whether a name is part of it */
const within = (hay, name) => ` ${hay} `.includes(` ${name} `);
/** The names in a piece of text that neither the card nor the entry has: [[the name as written, what kind of thing]]. */
export function strangers(text, e) {
  const mine = [...e.strikes.map(s => s.name), ...e.abilities.map(a => a.name), ...e.spells, ...e.gear].map(plainName), entry = plainName(textOf(e)), all = names(), has = n => COMMON.has(n) || mine.some(m => within(m, n)) || within(entry, n) || /ing$/.test(n) && mine.includes(n.slice(0, -3)), out = [];
  const w = [...text.matchAll(/[\p{L}][\p{L}'’-]*/gu)].map(m => ({ t: m[0], n: plainName(m[0]), big: /^\p{Lu}/u.test(m[0]), first: m.index === 0 || /[.!?:;"“(]\s*$/.test(text.slice(0, m.index)), at: m.index }));
  for (let i = 0; i < w.length; i++) { let took = 0; for (let n = Math.min(5, w.length - i); n > 0 && !took; n--) { const run = w.slice(i, i + n), name = run.map(x => x.n).join(" "), end = run.at(-1), piece = text.slice(w[i].at, end.at + end.t.length), kinds = all.get(name), named = run.every(x => x.big || /^(a|an|and|of|the|in|to|with)$/.test(x.n)) && run.some(x => x.big && !x.first); if (/[.,;:!?()]/.test(piece)) continue;
      if (FORMER.has(name) && !has(name)) { out.push([piece, `an old name, today ${FORMER.get(name)}`]); took = n; continue; } if (!kinds) continue; if (has(name)) { if (n > 1 || named) took = n; continue; }
      const sure = n > 1 ? named || kinds.has("Strike") || kinds.has("spell") || RULES.includes(name) : named || kinds.has("Strike") && !EVERYDAY.has(name) || kinds.has("spell") && MAGIC.has(name); if (sure && !(n === 1 && kindred().has(name) && !kinds.has("Strike"))) { out.push([piece, [...kinds].join(" or ")]); took = n; } }
    if (!took && w[i].big && !w[i].first && !has(w[i].n) && !kindred().has(w[i].n) && !(/[;:]/.test(text[w[i].at - 2] ?? ""))) { let n = 1; while (w[i + n]?.big && !has(w[i + n].n) && !/[.,;:!?()]/.test(text.slice(w[i].at, w[i + n].at))) n++; out.push([text.slice(w[i].at, w[i + n - 1].at + w[i + n - 1].t.length), "name nobody in the data has"]); took = n; }
    if (took) i += took - 1; }
  return out;
}
/* ---- its body ---- */
const MOVES = { fly: /\b(?:fl(?:y|ies|ying)|takes? (?:to the air|wing))\b/i, swim: /\b(?:swims?|swimming)\b/i, climb: /\b(?:climbs?|climbing)\b/i, burrow: /(?<!\b(?:its|the|their|a|own|of) )\b(?:burrows?|burrowing)\b/i };
const SENSES = { scent: /\b(?:smells?(?! (?:of|like))|scents?|sniffs?|by nose)\b/i, tremorsense: /\b(?:tremorsense|vibrations?|tremors? (?:in|of) the ground)\b/i, darkvision: /\b(?:darkvision|sees? in the dark)\b/i, echolocation: /\b(?:echolocation|echoes)\b/i, lifesense: /\blifesense\b/i, thoughtsense: /\bthoughtsense\b/i, wavesense: /\bwavesense\b/i, truesight: /\btruesight\b/i };
const NUMBERS = [[/\b(?:AC|Armou?r Class)\b/, "AC"], [/\b(?:HP|hit points?)\b/i, "hit points"], [/\bDCs?\b/, "a DC"], [/\b\d+d\d+/, "damage dice"], [/(?:^|[\s(])[+−-]\d+/, "a bonus"], [/\d/, "a number"]];
const speaks = /\b(?:speaks?|talks?|shouts?|curses?|answers?|orders?|replies|calls out)\b[^.;,]{0,20}\bin ([A-Z][a-z]+)|\bspeaks? ([A-Z][a-z]+)/g;
/** Everything that tells against a draft: a plain reason each. */
export function faultsOf(d) {
  const e = typeof d?.name === "string" ? entries().get(d.name) : null, bad = shapeOf(d); if (!e) { if (typeof d?.name === "string" && d.name.trim()) { const p = plainName(d.name), near = [...entries().keys()].filter(n => { const q = plainName(n); return q === p || p.split(" ").some(w => w.length > 3 && within(q, w)); }).slice(0, 4); bad.unshift(`There is no "${d.name}" in the data under that exact name${near.length ? ` (near it: ${near.join(", ")})` : ""}.`); } return bad; }
  if (!d.words || typeof d.words !== "object") return bad; const c = e.card, text = textOf(e), entry = plainName(text), lost = new Map();
  for (const [at, t] of pieces(d)) {
    const n = NUMBERS.find(([re]) => re.test(t)); if (n) bad.push(`${at} carries stat numbers (${n[1]}): "${t.slice(0, 80)}".`);
    for (const [name, kind] of strangers(t, e)) { const k = `${name.toLowerCase()}|${kind}`; if (lost.has(k)) lost.get(k).at.add(at); else lost.set(k, { name, kind, at: new Set([at]) }); }
    for (const m of t.matchAll(speaks)) { const l = (m[1] ?? m[2]).toLowerCase(); if (!c.langs.includes(l) && [...entries().values()].some(x => x.langs.includes(l))) bad.push(`${at} has it speak ${m[1] ?? m[2]}; its languages: ${c.langs.join(", ") || "none"}.`); }
  }
  for (const { name, kind, at } of lost.values()) bad.push(`${[...at].join(", ")}: "${name}" (${kind}) is not on its card nor in its entry.`);
  for (const [k, re] of Object.entries(MOVES)) if (!e.speeds.includes(k) && !re.test(text)) for (const [at, s] of said(d, re)) bad.push(`${at} has it ${k}, but its Speeds are ${e.speeds.join(", ")}: "${s.slice(0, 80)}".`);
  for (const [k, re] of Object.entries(SENSES)) if (!e.senses.some(s => s.includes(k)) && !re.test(text) && !within(entry, k)) for (const [at, s] of said(d, re)) bad.push(`${at} gives it ${k}, but its senses are ${e.senses.join(", ") || "none but the usual"}: "${s.slice(0, 80)}".`);
  if (bad.some(b => /^(plays|mind|discipline|about|ways|goesFor)\b.*(missing|not one of its words|takes|must be)/.test(b)) || !d.plays || ["mind", "about", "goesFor"].some(k => !d.plays[k])) return bad; const p = picks(d);
  /* its card and its picks */
  const shots = c.strikes.some(s => s.ranged), melee = c.strikes.filter(s => !s.ranged && !s.spell), grabs = c.strikes.some(s => s.grab) || e.abilities.some(a => /\b(?:grab|constrict|engulf|swallow|coil)/i.test(a.name) || /\b(?:grabbed|restrained|grabs|grapples?)\b/i.test(a.text)), last = p.about.at(-1), ways = p.ways ?? [], on = n => mineOf(e).includes(plainName(n));
  if (c.traits.includes("mindless") !== (p.mind === "mindless")) bad.push(p.mind === "mindless" ? "Its Mind is mindless, but its card hasn't that trait." : `Its card has the trait mindless, but its Mind is "${p.mind}".`); if (c.traits.includes("animal") && p.mind !== "animal") bad.push(`Its card has the trait animal, but its Mind is "${p.mind}".`);
  if (!shots) { if (p.shoots) bad.push(`It has no ranged Strike, but shoots is "${p.shoots}".`); if (last === "shoot or cast" && !c.areas.length) bad.push("about says it shoots or casts, but its card has no ranged Strike, power or spell the simulator knows."); for (const [at, s] of said(d, /\b(?:shoots?|volleys?|arrows?|bow)\b/i)) if (!/\b(?:shoots?|arrows?|bow)\b/i.test(text)) bad.push(`${at} has it shoot, but it has no ranged Strike: "${s.slice(0, 80)}".`); }
  else if (!p.shoots && c.strikes.some(s => s.ranged && !s.spell)) bad.push(`It has something to shoot or throw (${[...new Set(c.strikes.filter(s => s.ranged && !s.spell).map(s => s.name))].join(", ")}), but shoots is missing.`);
  if (!grabs) { if (p.held === "holds on") bad.push("It holds on, but nothing on its card grabs."); if (last === "seize") bad.push("about says seize, but nothing on its card grabs."); for (const w of ways) if (w.is === "uses on the held") bad.push(`It uses ${w.with} on the held, but nothing on its card grabs.`); }
  if (!c.strikes.some(s => s.grab) && ways.some(w => w.is === "opens with a grab")) bad.push("It opens with a grab, but none of its Strikes has Grab."); if (!melee.length && ways.some(w => w.is === "charges in")) bad.push("It charges in, but it has no melee Strike.");
  if (!c.shield && ways.some(w => w.is === "raises its shield")) bad.push("It raises its shield, but its card has none."); if (!c.strikes.some(s => !s.ranged && (s.knock || s.traits.includes("trip"))) && ways.some(w => w.is === "trips them")) bad.push("It trips them, but none of its Strikes can trip or knock down.");
  for (const w of ways) if (w.with !== undefined && !on(w.with)) bad.push(`ways: "${w.with}" is not on its card.`); else if (w.is === "close weapon" && !melee.some(s => plainName(s.name) === plainName(w.with))) bad.push(`ways: "${w.with}" is not a melee Strike of its card.`); else if (w.is === "uses a power" && !e.abilities.some(a => plainName(a.name) === plainName(w.with)) && !e.spells.some(s => plainName(s) === plainName(w.with))) bad.push(`ways: "${w.with}" is no power or spell of its card.`);
  if (/^yields/.test(p.cornered ?? "") && !c.langs.length) bad.push("It yields, but it has no language to ask for mercy in.");
  return [...new Set(bad)];
}
const mineOf = e => [...e.strikes.map(s => s.name), ...e.abilities.map(a => a.name), ...e.spells].map(plainName);
/** What a draft says that the brain has no way to play yet: no fault, but the reader should know. */
export function unplayed(d) {
  const p = picks(d), out = []; if (p.afterFleeing) out.push("afterFleeing: stored, not played (the owner hasn't decided)"); if (p.fallen === "robs") out.push("fallen \"robs\": the simulator has no such action; it leaves them"); if (!["a meal", "feeding", "its place kept", SILENT, "to win"].includes(p.wants)) out.push(`wants "${p.wants}": kept for the reader, changes nothing yet`);
  if (p.about.at(-1) !== "shoot or cast" && (p.ways ?? []).some(w => w.is === "uses a power")) out.push("the order of its powers: only one that is about to \"shoot or cast\" keeps to it; others weigh each power as their Mind does"); if (p.goesFor.includes("small")) out.push("goesFor \"small\": all the heroes there are are one size"); return [...out, ...(d.lacks ?? []).map(l => `its own words, no pick: ${l}`)];
}

/* ---- the second reader's sheet ---- */
const TELLS = /\b(attack|fight|battle|combat|war|kill|slay|slaughter|hunt|prey|ambush|stalk|lurk|chase|pursu|flee|fled|flight|retreat|escape|surrender|yield|cower|coward|fear|afraid|brave|reckless|fierce|vicious|cruel|savage|aggress|territor|guard|protect|defend|patrol|sentin|lair|nest|raid|leader|lead|led|command|obey|order|master|serve|loyal|chief|boss|tactic|strateg|trap|trick|cunning|clever|intelligen|mindless|instinct|feed|devour|eat|hungry|hunger|appetite|consume|victim|captive|captur|torment|tortur|enem|foe|intrud|trespass|pack|swarm|alone|solitary|group|band|horde|tribe|ally|allies|weak|wounded|vulnerable|provok|anger|rage|fury|temper|avoid|shy|peaceful|destroy|relentless|treasure|trophy|trophies|steal)/i;
/** The sheet for one creature, as text. It holds book text: only for a git-ignored folder. */
export function sheetOf(d) {
  const e = entries().get(d.name), sentences = (t, from) => t.split(/(?<=[.!?])\s+(?=[A-Z“"])/).filter(s => TELLS.test(s)).map(s => `- ${from ? `[${from}] ` : ""}${s}`), w = d.words;
  return [`# ${d.name}: the second reader's sheet`, "", "Mark every line BACKED (name the sentence), AGAINST (name the sentence) or NOT IN THE TEXT. Judge by the creature's own entry and nothing else. The tool has checked the form and the names, not whether a line is true.", "", "## What its own entry says of fighting, fleeing, prey, tactics, guarding and leaders", "", ...sentences(e.description, ""), ...e.abilities.flatMap(a => sentences(a.text, a.name)), "",
    `Its card: level ${e.level}; ${e.traits.join(", ")}; languages: ${e.langs.join(", ") || "none"}; Speeds: ${e.speeds.join(", ")}; senses: ${e.senses.join(", ") || "none but the usual"}. Strikes: ${e.strikes.map(s => `${s.name} (${s.how.join(", ")})`).join("; ")}. Abilities: ${e.abilities.map(a => a.name).join("; ") || "none"}. Spells: ${e.spells.join("; ") || "none"}.`, "", "## The nature's lines", "",
    ...Object.entries(LINES).filter(([k]) => w[k]).map(([k, [t]]) => `- [ ] **${t}** (${d.sure[k]}): ${w[k]}\n  - mark:`), ...w.seen.map(s => `- [ ] **${SEEN[0]}**: ${s}\n  - mark:`), ...w.playsBadly.map(b => `- [ ] **${BADLY[0]}**: ${b.fact} Cause: ${b.cause}\n  - mark:`), "", "## What the brain will read", "", ...Object.entries(d.plays).flatMap(([k, v]) => [v].flat().map(x => `- ${PLAYS[k].title}: ${x.is}${x.with ? ` (${x.with}${x.on ? `, ${x.on}` : ""})` : ""}${x.ever ? ` (${x.ever})` : ""}, from "${x.from}"`)), "", ...unplayed(d).map(u => `- not played: ${u}`), ""].join("\n");
}

/* ---- the command ---- */
/** The objects in a writer's answer, whatever stands round them: [object or null, why it can't be read]. */
export function readAnswer(text) {
  const out = []; for (let i = 0; i < text.length; i++) { if (text[i] !== "{") continue; let deep = 0, str = false, k = i; for (; k < text.length; k++) { const ch = text[k]; if (str) { if (ch === "\\") k++; else if (ch === "\"") str = false; } else if (ch === "\"") str = true; else if (ch === "{") deep++; else if (ch === "}" && !--deep) break; }
    try { out.push([JSON.parse(text.slice(i, k + 1)), null]); } catch (e) { out.push([null, `It can't be read as JSON: ${e.message}`]); } i = k; } return out.length ? out : [[null, "There is no JSON object in it."]];
}
const filesOf = p => !fs.existsSync(p) ? (() => { throw new Error(`There is no ${p}.`); })() : fs.statSync(p).isDirectory() ? fs.readdirSync(p).filter(f => /\.(json|md|txt)$/.test(f)).sort().map(f => path.join(p, f)) : [p];
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), take = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1]; }, off = a.includes("--no-sheets") && a.splice(a.indexOf("--no-sheets"), 1), sheets = path.resolve(take("--sheets") ?? SHEETS), split = take("--split"); if (!a.length) { console.error("Say which files or folders."); process.exit(1); }
  if (!off && !sheets.startsWith(path.join(HERE, "..", "out")) && sheets.startsWith(path.resolve(HERE, "..", "..", ".."))) { console.error("The sheets hold book text: inside this repository only tools/sim/out/ will do."); process.exit(1); }
  let good = 0, bad = 0; const seen = new Set(); try { for (const f of a.flatMap(filesOf)) for (const [d, why] of readAnswer(fs.readFileSync(f, "utf8"))) { const faults = d ? faultsOf(d) : [why], who = `${path.basename(f)}${d?.name ? `, ${d.name}` : ""}`; if (d?.name && seen.has(d.name)) faults.push("It was there already."); if (d?.name) seen.add(d.name);
    if (faults.length) { bad++; console.log(`REFUSED ${who}\n${faults.map(x => `  - ${x}`).join("\n")}`); continue; } good++; console.log(`passes  ${who}`); for (const u of unplayed(d)) console.log(`    not played: ${u}`); if (!off) { fs.mkdirSync(sheets, { recursive: true }); fs.writeFileSync(path.join(sheets, `${slugOf(d.name)}.md`), sheetOf(d)); } if (split) { fs.mkdirSync(split, { recursive: true }); fs.writeFileSync(path.join(split, `${slugOf(d.name)}.json`), `${JSON.stringify(d, null, 1)}\n`); } } } catch (e) { console.error(e.message); process.exit(1); }
  console.log(`${good} pass, ${bad} refused.${off || !good ? "" : ` The second reader's sheets: ${sheets} (they hold book text: never commit them).`}`); process.exitCode = bad ? 1 : 0;
}
