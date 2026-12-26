/* One fight again, in plain English: node tools/sim/replay.mjs --seed 17 [--level 1|3|5] [--check] [--round 3] [--sharp] [--no-creature-cover] [--table FILE] [--shuffled] [--score] (all but the last as in run.mjs)
   --check also puts every monster's plan through the module's plan check and prints what it says. --round stops the record after that round. --score writes each never-event and waste of the play score where the creature's turn ends. */
import { drawMap } from "./maps.mjs";
import { playFight, st } from "./engine.mjs";
import { think, useTable } from "./brains.mjs";
import { readTable, tableFrom } from "./brain.table.mjs";
import { makeScorer } from "./score.mjs";
import { makeChecker } from "./plancheck.mjs";
import { dataWords, heroCards, loadCards } from "./cards.mjs";
import { levelFrom, setUp, shuffled, tables } from "./lineup.mjs";
import { SPOIL } from "./plancheck.mjs";

const arg = (name, or = null) => { const k = process.argv.indexOf(`--${name}`); return k < 0 ? or : Number(process.argv[k + 1]); }, seed = arg("seed");
if (!Number.isSafeInteger(seed) || seed < 0) { console.error("Say which fight: --seed and a whole number."); process.exit(1); }
let level = null; try { level = levelFrom(arg("level")); } catch (e) { console.error(e.message); process.exit(1); }
const cards = loadCards(), set0 = setUp(seed, cards, tables(cards, l => heroCards(process.argv.includes("--sharp") ? "sharp" : "ordinary", l)), level), set = process.argv.includes("--shuffled") ? shuffled(set0) : set0, rec = [], checker = process.argv.includes("--check") ? makeChecker() : null;
const mark = (x, y) => { for (let i = 0; i < set.cards.length; i++) { const [a, b] = set.at[i], n = set.cards[i].side; if (x >= a && x < a + n && y >= b && y < b + n) return set.cards[i].role ? set.cards[i].name[0] : String(i - set.cards.filter(c => c.role).length + 1); } return null; };
console.log(`Seed ${seed}: ${set.map.kind === "rooms" ? "two rooms, a corridor and a doorway" : set.map.kind === "woods" ? "woods" : "open ground"}, party level ${set.level}, ${set.threat} budget, ${set.xp} XP, ${set.shape}. Creatures: ${dataWords()}.`);
set.cards.forEach((c, i) => { const w = c.role ? c.role : `level ${c.level}, ${c.mind}, discipline ${c.discipline}`, left = [...new Set([...c.powers, ...c.spells].filter(p => p.verdict !== "played" && p.verdict !== "aside").map(p => `${p.name} (${p.verdict === "part" ? "part played" : "not played"})`))];
  console.log(`  ${c.role ? c.name[0] : i - set.cards.filter(x => x.role).length + 1}  ${c.name}: ${w}, AC ${c.ac}, ${c.hp} HP, Speed ${c.speed}.${left.length ? ` Left out: ${left.join(", ")}.` : ""}`); });
console.log(`\n${drawMap(set.map.cells, mark)}\n(. open, "," difficult ground, T a trunk, # wall; [column, row] from the top left, counted from 0)\n`);
const check = checker && (i => { const n = Object.values(checker.out.refused).reduce((s, r) => s + r.n, 0), had = new Map(Object.entries(checker.out.refused).map(([k, r]) => [k, r.n])); checker.check(i); if (Object.values(checker.out.refused).reduce((s, r) => s + r.n, 0) > n) for (const [k, r] of Object.entries(checker.out.refused)) if (r.n > (had.get(k) ?? 0)) rec.push(`  [the module's plan check refuses ${st.label[i]}'s plan: ${k}]`); });
try { const k = process.argv.indexOf("--table"); if (k > 0) useTable(tableFrom(readTable(process.argv[k + 1]))); } catch (e) { console.error(e.message); process.exit(1); }
const r = playFight(set, { think, check, rec, watch: process.argv.includes("--score") ? makeScorer({ say: t => rec.push(t) }).watch : null, creatureCover: !process.argv.includes("--no-creature-cover") }), stop = arg("round"), end = stop ? rec.indexOf(`Round ${stop + 1}`) : -1;
console.log((end > 0 ? rec.slice(0, end) : rec).join("\n"));
if (checker) console.log(`\nPlan check: ${checker.out.checked} plans, ${checker.out.accepted} accepted.${seed % SPOIL ? "" : ` ${checker.out.spoiled} plans that must be refused were sent, ${Object.keys(checker.out.spoiledTaken).length} kinds wrongly accepted.`}`);
if (r.broke) process.exitCode = 1;
