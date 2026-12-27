/* One fight again, in plain English: node tools/sim/replay.mjs --seed 17 [--level 1|3|5] [--check] [--round 3] [--sharp] [--no-creature-cover] [--table FILE] [--shuffled] [--settings all|...] [--packet [--natures [--natures-all] [--mistakes] [--bands]]] [--party-plan] [--hero-table FILE] [--score] (all but the last as in run.mjs)
   --check also puts every monster's plan through the module's plan check and prints what it says. --round stops the record after that round. --score writes each never-event, waste and named fault of the play score where the creature's turn ends. With --party-plan the plan is written out whenever it changes, and each named mistake where its cause is. */
import { W, drawMap } from "./maps.mjs";
import { playFight, st } from "./engine.mjs";
import { think, useTable } from "./brains.mjs";
import { readTable, tableFrom } from "./brain.table.mjs";
import { makeScorer } from "./score.mjs";
import { natured } from "./intent.mjs";
import { loadAll } from "./natures/all.mjs";
import { knowing } from "./packet.mjs";
import { makeChecker } from "./plancheck.mjs";
import { dataWords, heroCards, loadCards } from "./cards.mjs";
import { levelFrom, settingsFrom, setUp, shuffled, tables } from "./lineup.mjs";
import { SPOIL } from "./plancheck.mjs";
import { P, listen, talk, useParty } from "./plan.mjs";
import { heroTable, readHeroTable } from "./hero.table.mjs";

const arg = (name, or = null) => { const k = process.argv.indexOf(`--${name}`); return k < 0 ? or : Number(process.argv[k + 1]); }, seed = arg("seed");
if (!Number.isSafeInteger(seed) || seed < 0) { console.error("Say which fight: --seed and a whole number."); process.exit(1); }
let level = null, settings = null; try { level = levelFrom(arg("level")); if (process.argv.includes("--settings")) settings = settingsFrom(process.argv[process.argv.indexOf("--settings") + 1] ?? ""); } catch (e) { console.error(e.message); process.exit(1); }
const cards = loadCards(), set0 = setUp(seed, cards, tables(cards, l => heroCards(process.argv.includes("--sharp") ? "sharp" : "ordinary", l)), level, settings), natures = process.argv.includes("--natures"), set = natures ? natured(set0, process.argv.includes("--natures-all") ? loadAll() : null) : process.argv.includes("--shuffled") ? shuffled(set0) : set0, rec = [], checker = process.argv.includes("--check") ? makeChecker() : null;
if (process.argv.includes("--natures-all") && !natures) { console.error("--natures-all is for --natures."); process.exit(1); } const mistakes = process.argv.includes("--mistakes"); if (mistakes && !natures) { console.error("--mistakes is for --natures."); process.exit(1); } const bands = process.argv.includes("--bands"); if (bands && !natures) { console.error("--bands is for --natures."); process.exit(1); } if (natures && !process.argv.includes("--packet")) { console.error("--natures is for --packet."); process.exit(1); }
const mark = (x, y) => { for (let i = 0; i < set.cards.length; i++) { const [a, b] = set.at[i], n = set.cards[i].side; if (x >= a && x < a + n && y >= b && y < b + n) return set.cards[i].role ? set.cards[i].name[0] : String(i - set.cards.filter(c => c.role).length + 1); } return null; };
console.log(`Seed ${seed}: ${set.map.kind === "rooms" ? "two rooms, a corridor and a doorway" : set.map.kind === "woods" ? "woods" : set.map.kind === "pass" ? "a wall of rock with a gap in it" : set.map.kind === "hedge" ? "a belt of trees with a gap in it" : "open ground"}, party level ${set.level}, ${set.threat} budget, ${set.xp} XP, ${set.shape}. Creatures: ${dataWords()}.`);
set.cards.forEach((c, i) => { const w = c.role ? c.role : `level ${c.level}, ${c.mind}, discipline ${c.discipline}${c.nature ? ", plays by its nature" : ""}`, left = [...new Set([...c.powers, ...c.spells].filter(p => p.verdict !== "played" && p.verdict !== "aside").map(p => `${p.name} (${p.verdict === "part" ? "part played" : "not played"})`))];
  console.log(`  ${c.role ? c.name[0] : i - set.cards.filter(x => x.role).length + 1}  ${c.name}: ${w}, AC ${c.ac}, ${c.hp} HP, Speed ${c.speed}.${left.length ? ` Left out: ${left.join(", ")}.` : ""}`); });
/* the setting: E a way out, G the guarded square, = the gap; whoever stands there hides the letter, so the words say where too */
const S = set.setting, sq = q => `[${q % W}, ${Math.floor(q / W)}]`, gap = (x, y) => S?.gap && x >= S.gap[0] && x <= S.gap[2] && y >= S.gap[1] && y <= S.gap[3], place = (x, y) => mark(x, y) ?? (S ? S.guard?.at === y * W + x ? "G" : S.exit?.at.includes(y * W + x) ? "E" : gap(x, y) ? "=" : null : null);
if (S) { const side = { west: "west (behind the heroes)", east: "east (behind the monsters)", north: "north", south: "south" }, start = { alert: "awake and ready for trouble", hidden: "hidden, until they act (Stealth for initiative; heroes are off-guard to their first attack)", unaware: "awake but not expecting trouble: weapons put away", asleep: "asleep, weapons put away (the undead and constructs don't sleep: they are only unaware)" };
  console.log(`Setting. Ways out: ${S.exit ? `${S.exit.sides.map(s => side[s]).join(", ")}${set.map.kind === "rooms" ? `, by a doorway at ${S.exit.at.map(sq).join(" ")}` : ""}` : "none"}. Guarded: ${S.guard ? `a ${S.guard.what} at ${sq(S.guard.at)}${S.guard.leader >= 0 ? ` and the band's leader, ${set.cards[S.guard.leader].name} (${S.guard.leader - set.cards.filter(c => c.role).length + 1} on the map)` : ""}` : "nothing"}. The gap: ${S.gap ? `${S.gap[3] - S.gap[1] + 1} wide, ${S.gap[2] - S.gap[0] + 1} deep, from [${S.gap[0]}, ${S.gap[1]}]` : "none"}. The monsters start ${start[S.start]}.`); }
console.log(`\n${drawMap(set.map.cells, place)}\n(${S ? "E a way out, G the guarded square, = the gap, " : ""}. open, "," difficult ground, T a trunk, # wall; [column, row] from the top left, counted from 0)\n`);
const check = checker && (i => { const n = Object.values(checker.out.refused).reduce((s, r) => s + r.n, 0), had = new Map(Object.entries(checker.out.refused).map(([k, r]) => [k, r.n])); checker.check(i); if (Object.values(checker.out.refused).reduce((s, r) => s + r.n, 0) > n) for (const [k, r] of Object.entries(checker.out.refused)) if (r.n > (had.get(k) ?? 0)) rec.push(`  [the module's plan check refuses ${st.label[i]}'s plan: ${k}]`); });
try { const k = process.argv.indexOf("--table"); if (k > 0) useTable(tableFrom(readTable(process.argv[k + 1]))); } catch (e) { console.error(e.message); process.exit(1); }
const party = process.argv.includes("--party-plan"); if (party) try { const k = process.argv.indexOf("--hero-table"); useParty(heroTable(k > 0 ? readHeroTable(process.argv[k + 1]) : null)); listen(t => rec.push(t)); } catch (e) { console.error(e.message); process.exit(1); }
const knows = process.argv.includes("--packet") ? knowing(think, { natures, mistakes, bands }) : null, r = playFight(set, { think: knows?.think ?? think, memory: knows?.memory ?? null, check, rec, watch: process.argv.includes("--score") ? makeScorer({ say: t => rec.push(t), faults: true }).watch : null, party: party ? talk : null, creatureCover: !process.argv.includes("--no-creature-cover") }), stop = arg("round"), end = stop ? rec.indexOf(`Round ${stop + 1}`) : -1;
console.log((end > 0 ? rec.slice(0, end) : rec).join("\n"));
if (checker) console.log(`\nPlan check: ${checker.out.checked} plans, ${checker.out.accepted} accepted.${seed % SPOIL ? "" : ` ${checker.out.spoiled} plans that must be refused were sent, ${Object.keys(checker.out.spoiledTaken).length} kinds wrongly accepted.`}`);
if (r.broke) process.exitCode = 1;
