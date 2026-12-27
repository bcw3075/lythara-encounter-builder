/* THE ASK to an outside writer (step N8): node tools/sim/natures/ask.mjs --out DIR (--all [--level-max N] | NAMES...) [--again]
   Writes into DIR: instructions.md (what a nature is, the schema with every word explained, three worked examples, the hard rules) and batch-001.md and so on, at most 20 creatures each, with what each creature's card offers and the text of its own entry, stat numbers taken out.
   --all: every creature the line-ups can field (lineup.mjs, with --settings and without), the most often met first. --level-max: none above that level. Those with a file under natures/all already are left out, but with --again. By name: just those.
   BOTH KINDS OF FILE HOLD BOOK TEXT: DIR lies outside this repository or under tools/sim/out/, which git ignores. Everything about the schema is read out of schema.mjs, so the ask can't say another thing than the validator (check.mjs) does. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BADLY, LINES, ON, PLAYS, SCHEMA, SEEN, SILENT, SURE, slugOf } from "./schema.mjs";
import { MINDS } from "../brain.table.mjs";
import { FOLDER, loadAll } from "./all.mjs";
import { entries } from "./entry.mjs";
import { heroCards } from "../cards.mjs";
import { ALL_ON, setUp, tables } from "../lineup.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.resolve(HERE, "..", "..", ".."), EXAMPLES = ["Dire Wolf", "Ogre Warrior", "Boggard Swampseer"], MOST = 20, DRAWN = 30000;
/** Does a folder keep book text out of the repository? */
export const safe = dir => { const d = path.resolve(dir), inside = (a, b) => a === b || a.startsWith(b + path.sep); return !inside(d, REPO) || inside(d, path.join(HERE, "..", "out")); };
/** Every creature the line-ups can field, the most often met first: [[name, how many of it in so many line-ups]]. */
export function fielded(seeds = DRAWN) {
  const cards = [...entries().values()].map(e => e.card), by = tables(cards, l => heroCards("ordinary", l)), met = new Map(); for (const t of Object.values(by)) for (const pool of [t.pool, t.wide]) for (const l of pool.by.values()) for (const k of l) met.set(k, 0);
  for (let s = 1; s <= seeds; s++) for (const on of [null, ALL_ON]) for (const k of setUp(s, cards, by, null, on).index) if (k >= 0) met.set(k, met.get(k) + 1); return [...met].map(([k, n]) => [cards[k].name, n]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}
const nice = s => s.replace(/-/g, " "), listed = l => l.length ? l.map(nice).join(", ") : "none";
/** One creature as the writer gets it. */
export function askOf(e) {
  const c = e.card; return [`## ${e.name}`, "", `- Traits: ${listed(e.traits)}. Size: ${{ tiny: "tiny", sm: "small", med: "medium", lg: "large", huge: "huge", grg: "gargantuan" }[c.size]}. Level: ${e.level}.`, `- The tool's guess from the stat block: Mind ${c.mind}, Discipline ${c.discipline}. Keep it where the entry says nothing else.`,
    `- Languages: ${listed(e.langs)}. Ways of moving: ${listed(e.speeds)}. Special senses: ${listed(e.senses)}.${e.shield ? " It carries a shield." : ""}`, `- Strikes: ${e.strikes.map(s => `${s.name} (${s.how.join(", ")})`).join("; ") || "none"}.`, ...(e.spells.length ? [`- Spells: ${e.spells.join("; ")}.`] : []),
    ...(e.abilities.length ? ["- Abilities:", ...e.abilities.map(a => `  - ${a.name}${a.kind === "reaction" ? " (reaction)" : a.kind === "passive" ? " (always on)" : ""}: ${a.text.replace(/^DC$/, "") || "the rules' standard ability of that name."}`)] : []), "", `Entry: ${e.description || "(The entry has no text. Mark the lines \"entry silent\" and say so.)"}`, ""].join("\n");
}
const words = f => Object.entries(f.words).map(([w, m]) => `  - \`${w}\`: ${m}`).join("\n");
/** The instruction file. */
export function instructions() {
  loadAll(); const needs = m => Object.entries(PLAYS).filter(([, f]) => f.needs?.includes(m)).map(([k]) => `\`${k}\``).join(", "), file = n => fs.readFileSync(path.join(FOLDER, `${slugOf(n)}.json`), "utf8").trim();
  return `# Writing natures for creatures

You are given batches of creatures from a fantasy role-playing game: what each creature's card offers, and the text of its own entry. For each creature you write its NATURE: how it behaves in a fight, clever or not. A nature is not how it would best win. A wolf that lets go of a sure kill because it is hurt, or an ogre that hits someone who is already down, is right when that is what the creature is.

A program checks every answer and refuses it for any broken rule below. Then a person holds each line against the creature's entry and marks it backed, against, or not in the text.

## The hard rules

1. **Write only from the entry and the card you are given.** Never from memory, not even when you know the creature. Other editions, films and folklore don't count.
2. **Where the entry is silent, say so.** The line then says just that ("The entry does not say when it gives up."), its \`sure\` is "${SILENT}", and its pick is "${SILENT}" where that word exists. Don't invent. A line marked "${SILENT}" is worth more than a good guess that isn't marked. A fair reading of the entry is allowed and is marked "likely" or "guess".
3. **No numbers at all.** No AC, hit points, DCs, bonuses, dice, distances, percentages, rounds in digits. Write "badly hurt", "half its side", "close".
4. **Name only what the card or the entry has:** Strikes, abilities, spells, languages, ways of moving, senses, spelled as they stand there. A creature that has no wings doesn't fly in your words.
5. **Pick only from the words listed below,** letter for letter. If the words you wrote say something no pick can hold, put that in \`lacks\`, one sentence each.
6. **Every pick shows where it was read:** \`from\` is a piece of YOUR OWN words, copied exactly, letter for letter, at least three words long or a whole line. So write the words first and the picks after them. Don't quote the entry there.
7. **Your words, not the book's:** say it in your own plain sentences; don't copy sentences of the entry.
8. **Keep to the caps.** ${LINES.mind[1]} characters for a line and for each piece of the two lists, ${LINES.notes[1]} for the notes.
9. **Answer with one JSON object per creature, one after the other, and nothing else:** no introduction, no comments, no links, no headings. Do every creature of the batch, in its order, with its name exactly as given.

## The form

\`\`\`
{
 "schema": ${SCHEMA},
 "name": "the exact name",
 "words": { ${Object.keys(LINES).map(k => `"${k}": "..."`).join(", ")},
  "seen": ["...", "..."], "playsBadly": [{ "fact": "...", "cause": "..." }] },
 "sure": { one word for each line of the words, but not for seen and playsBadly },
 "plays": { the picks: "field": { "is": "a listed word", "from": "a piece of your words" }, or a list of those },
 "lacks": ["what the words say and no pick holds"]
}
\`\`\`

### The words

${Object.entries(LINES).map(([k, [t, cap, m]]) => `- \`${k}\` (${t}, at most ${cap} characters): ${m}.${k === "notes" ? " May be left out." : ""}`).join("\n")}
- \`seen\` (${SEEN[0]}): ${SEEN[1]} to ${SEEN[2]} sentences, each something a watcher of the fight could count.
- \`playsBadly\` (${BADLY[0]}): ${BADLY[1]} to ${BADLY[2]} things it does that are bad for it, each with the cause a watcher could see.

### How sure

${Object.entries(SURE).map(([k, m]) => `- \`${k}\`: ${m}`).join("\n")}

### The picks

${Object.entries(PLAYS).map(([k, f]) => `**\`${k}\`** ${f.title}. ${f.list ? `A list of ${f.list[0]} to ${f.list[1]}${k === "about" || k === "goesFor" ? ", in order" : ""}.` : "One."} ${!f.needs ? "Leave it out when the entry gives no reason for it." : f.needs.length === MINDS.length ? "Every creature needs it." : `Needed for the Minds ${f.needs.join(", ")}; leave it out for the others.`}${f.ever ? `\n  Each also has \`ever\`: ${Object.entries(f.ever).map(([w, m]) => `\`${w}\` (${m})`).join(" or ")}. Name only those the entry speaks for or against.` : ""}\n${words(f)}`).join("\n\n")}

In \`ways\`, "uses a power" also has \`on\`: ${Object.entries(ON).map(([w, m]) => `\`${w}\` (${m})`).join(", ")}.

### What each Mind must have

${MINDS.map(m => `- ${m}: ${needs(m)}`).join("\n")}
- Whatever its Mind: \`shoots\` when it has a Strike marked ranged or thrown, and never without one.

### What can't stand together

- The Mind is mindless exactly when the card has that trait; a creature with the trait animal has the Mind animal.
- The mindless never give up, never yield, and work with nobody. Animals never yield, never speak, and are none or pack.
- One that never gives up has no \`alsoGivesUp\` and no \`afterFleeing\`, and none of its lines may have it flee.
- Yielding needs a language. "holds on", "seize" and "uses on the held" need something on the card that grabs; "opens with a grab" needs a Strike marked Grab. "raises its shield" needs a shield; "trips them" needs a Strike that can trip or knock down.
- \`about\` ends with exactly one of "bring down", "seize", "shoot or cast"; or it is "guard its place" alone, and then \`post\` is there. "feed" and "feed or hold" go with \`wants\` "feeding" and \`fallen\` "feeds". "guard its meal" goes with \`wants\` "a meal". "answer a challenge" goes with "shoot or cast".
- \`leader\`: "knows no leader" for none and pack; one of the "obeys ..." with more words for loose; plain "obeys" for trained and drilled. No \`leaderFalls\` for none and pack.
- "close weapon" goes with \`shoots\` "until a foe is beside it" or "until its friends are close"; "charges in" doesn't.
- Prone to cruelty only for the Mind simple, with \`fallen\` "keeps hitting". Prone to chasing only with \`lost\` "follows", and not for tacticians, the trained or the drilled. The mindless are prone to nothing.

## Before you send

For each creature: is every \`from\` really a copy out of your own words? Is there a digit anywhere in the words? Did you name anything that isn't on its card? Does each line that goes beyond the entry say "likely" or "guess"? Is it only JSON?

## Three worked examples

Each with what the writer was given, and the answer.

${EXAMPLES.map(n => `${askOf(entries().get(n)).replace(/^## /, "### ")}\nThe answer:\n\n\`\`\`\n${file(n)}\n\`\`\``).join("\n\n")}
`;
}
/** A batch, as text. */
export const batchOf = (list, k, of) => `# Batch ${k} of ${of}: ${list.length} creatures\n\nWrite a nature for each, in this order, by instructions.md: one JSON object per creature and nothing else.\n\n${list.map(askOf).join("\n")}`;
/** Writes the pack: { creatures, files, bytes }. */
export function pack(names, dir) {
  if (!safe(dir)) throw new Error("The batches hold book text: write them outside this repository, or under tools/sim/out/."); const list = names.map(n => { const e = entries().get(n); if (!e) throw new Error(`There is no "${n}" in the data under that exact name.`); return e; }), of = Math.ceil(list.length / MOST); fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(dir)) if (/^batch-\d+\.md$/.test(f)) fs.rmSync(path.join(dir, f)); let bytes = 0;
  const put = (f, t) => { fs.writeFileSync(path.join(dir, f), t); return Buffer.byteLength(t); }; const how = put("instructions.md", instructions()); for (let k = 0; k < of; k++) bytes += put(`batch-${String(k + 1).padStart(3, "0")}.md`, batchOf(list.slice(k * MOST, (k + 1) * MOST), k + 1, of)); return { creatures: list.length, files: of, bytes, how };
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), flag = k => { const i = a.indexOf(k); return i >= 0 && !!a.splice(i, 1); }, take = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1]; }, out = take("--out"), most = take("--level-max"), every = flag("--all"), again = flag("--again");
  try { if (!out) throw new Error("Say where to: --out DIR."); if (every === !!a.length) throw new Error("Say which creatures: --all, or their exact names."); if (most !== null && !Number.isFinite(Number(most))) throw new Error("--level-max takes a number.");
    const have = new Set(again ? [] : loadAll().names), names = every ? fielded().map(x => x[0]).filter(n => !have.has(n) && (most === null || entries().get(n).level <= Number(most))) : a, r = pack(names, out);
    console.log(`${r.creatures} creatures in ${r.files} batches, ${(r.bytes / 1024).toFixed(0)} KB, and instructions.md (${(r.how / 1024).toFixed(0)} KB), in ${path.resolve(out)}.${every && have.size ? ` Left out, for they have a nature: ${[...have].join(", ")}.` : ""} They hold book text: never commit them.`); } catch (e) { console.error(e.message); process.exit(1); }
}
