/* Many fights, fast: node tools/sim/run.mjs --fights 100000 --seed 1 --procs 4 [--level 1|3|5] [--no-check] [--sums] [--sharp] [--no-creature-cover] [--no-score] [--table FILE] [--shuffled] [--settings all|all+help|gap,exit,guard,starts,ends,help] [--score2] [--packet [--natures [--natures-all] [--mistakes] [--bands]]] [--flying] [--party-plan] [--hero-table FILE] [--faults]
   --level: the party's level; without it each seed picks its own (levelOf in lineup.mjs).
   Seeds seed to seed + fights - 1, shared out over that many processes; prints one JSON summary. --no-check leaves the module's plan check out.
   --sharp: the heroes think ahead (README, "The minds"). --no-creature-cover: a creature in the way gives none.
   --no-score leaves out the play score (score.mjs). --table: what the monsters' table changes (brain.table.mjs). --shuffled: each fight's monsters play under a Mind drawn from its seed, whatever their own.
   --settings: what a fight may have besides two sides and a map (SETTINGS in lineup.mjs): all of it, or some, with commas between; all+help: with `help` too, in some places others near by, beyond the encounter's budget, who come when one of the monsters gets away to fetch them (all+carved: the first build of that, taken out of the encounter, for comparison). --score2: the second score too (score2.mjs). Without the two, everything is as before them.
   --packet: each monster knows only its packet, in the module's shape, and its fight memory (packet.mjs). Without it the monsters read the engine's state, as before.
   --natures: with --packet, each creature with a written nature (natures/first-ten.struct.mjs) plays by it and holds one intent across its turns (intent.mjs). The others, and every fight without it, are as before.
   --natures-all: with --natures, each creature with a file under natures/all/ plays that (natures/schema.mjs, LADDERS in brain.table.mjs).
   --mistakes: with --natures, creatures make named mistakes, each from a cause they could see (MISTAKES in brain.table.mjs, mistakes.mjs); how often each shows is counted beside its band (errscore.mjs).
   --flying: creatures with a fly Speed fly, and weigh by their nature when to (flying.mjs). Meant to be on; without it everybody walks, as before.
   --bands: with --natures, a side's leader gives an order a round and each who hears it leans to it by its Discipline (bands.mjs, BANDS in brain.table.mjs); what becomes of the orders is counted (bandscore.mjs).
   --party-plan: the heroes play by a party plan (plan.mjs) and their own table (hero.table.mjs); --hero-table: what changes in it. --faults: counts the heroes' named faults too (FAULTS in score.mjs), with the plan or without. Without the three, everything is as before them.
   --sums prints only what the seeds decide (no times), so two runs can be compared byte for byte. */
import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { COUNT, WHO } from "./engine.mjs";
import { dataWords, loadCards } from "./cards.mjs";
import { ALL_THREATS, LEVELS, budgetFor, levelFrom, settingsFrom } from "./lineup.mjs";
import { readTable } from "./brain.table.mjs";
import { readHeroTable } from "./hero.table.mjs";
import { playAll } from "./procs.mjs";
import { scoreWords } from "./score.mjs";
import { score2Words } from "./score2.mjs";
import { tellApart } from "./told.mjs";
import { errWords } from "./errscore.mjs";
import { bandWords } from "./bandscore.mjs";
import { flightWords } from "./fleescore.mjs";
import { fearWords } from "./fearscore.mjs";
import { VERSION } from "./sum.mjs";
import { HOUSE } from "./rules.mjs";
import { folderFrom, loadAll } from "./natures/all.mjs";

const arg = (name, or) => { const k = process.argv.indexOf(`--${name}`); return k < 0 ? or : Number(process.argv[k + 1]); }, has = name => process.argv.includes(`--${name}`);
const whole = (name, v, least) => { if (!Number.isSafeInteger(v) || v < least) { console.error(`--${name} takes a whole number, ${least} or more.`); process.exit(1); } return v; };

await main();

async function main() {
  const fights = whole("fights", arg("fights", 10000), 1), seed = whole("seed", arg("seed", 1), 0), procs = Math.min(whole("procs", arg("procs", availableParallelism()), 1), fights), check = !has("no-check"), cards = loadCards(); if (has("natures") && (!has("packet") || has("shuffled"))) { console.error(has("packet") ? "--natures and --shuffled can't go together: one gives a creature its own mind, the other takes it away." : "--natures is for --packet: a nature is read out of the creature's packet and its own fight memory."); process.exit(1); } if (has("natures-all") && !has("natures")) { console.error("--natures-all is for --natures: it says where the natures are read from."); process.exit(1); } if (has("mistakes") && !has("natures")) { console.error("--mistakes is for --natures: a mistake is made in a creature's own fight memory."); process.exit(1); } if (has("bands") && !has("natures")) { console.error("--bands is for --natures: a member weighs an order against its own nature and its own fight memory."); process.exit(1); } let level = null, table = null, settings = null, heroTable = null; try { if (has("hero-table")) { if (!has("party-plan")) throw new Error("--hero-table is for --party-plan: without it nobody reads it."); heroTable = readHeroTable(process.argv[process.argv.indexOf("--hero-table") + 1]); } if (has("settings")) settings = settingsFrom(process.argv[process.argv.indexOf("--settings") + 1] ?? ""); if (has("boards")) { if (!settings) throw new Error("--boards FOLDER goes with --settings: a real place is part of a fight's setting."); settings = { ...settings, boards: resolve(process.argv[process.argv.indexOf("--boards") + 1] ?? "") }; } if (has("scenarios")) { if (!settings) throw new Error("--scenarios FOLDER goes with --settings: a prepared encounter is a setting."); settings = { ...settings, scenarios: resolve(process.argv[process.argv.indexOf("--scenarios") + 1] ?? ""), scenario: has("scenario") ? process.argv[process.argv.indexOf("--scenario") + 1] : null, deaf: has("deaf"), loose: has("no-gather"), daylit: has("daylit"), hold: has("hold") }; } level = levelFrom(arg("level", null)); if (has("table")) table = readTable(process.argv[process.argv.indexOf("--table") + 1]); } catch (e) { console.error(e.message); process.exit(1); }
  const { total, seconds, own } = await playAll({ from: seed, n: fights, procs, check, level, table, score: !has("no-score"), shuffled: has("shuffled"), score2: has("score2"), settings, sharp: has("sharp"), packet: has("packet"), natures: has("natures"), naturesAll: folderFrom(), mistakes: has("mistakes"), bands: has("bands"), flying: has("flying"), partyPlan: has("party-plan"), heroTable, faults: has("faults"), creatureCover: !has("no-creature-cover") });
  const out = summary(total, cards, { seed, check, level, table, settings }); if (!has("sums")) Object.assign(out, { speed: { procs, seconds: +seconds.toFixed(2), fightsASecond: Math.round(fights / seconds), fightsASecondEachProcess: own } });
  console.log(JSON.stringify(out, null, 2));
}
function toldWords(t) { return t ? { "its Mind, and what it was taken for": Object.fromEntries(Object.entries(t.table).map(([m, r]) => [m, Object.entries(r).map(([g, n]) => `${g} ${n}`).join(", ")])), right: `${(100 * t.right).toFixed(1)}% (blind guessing: ${(100 * t.chance).toFixed(0)}%)`, whatTellsThemMost: t.tells } : "too few creatures"; }
/* every key power played: as cover.mjs counts it */
function wholly(c) { return [...c.powers.filter(p => p.key), ...c.spells].every(p => p.verdict === "played" || p.verdict === "aside"); }
function summary(s, cards, { seed, check, level, table, settings }) {
  const row = w => Object.fromEntries(COUNT.map((k, c) => [k, s.counts[w * COUNT.length + c]]).filter(([, v]) => v)), pc = (a, b) => b ? `${(100 * a / b).toFixed(1)}%` : "none", met = {}, sorted = bag => Object.fromEntries(Object.entries(bag).sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1)));
  let creatures = 0; for (const [k, n] of Object.entries(s.fielded)) { creatures += n; const c = cards[k], left = new Set([...c.powers, ...c.spells].filter(p => p.verdict === "not").map(p => p.name)); for (const p of left) met[p] = (met[p] ?? 0) + n; }
  const steps = Object.fromEntries(Object.entries(s.plan.steps).sort((a, b) => b[1] - a[1]));
  const part = m => `${m.fights} fights, heroes ${pc(m.heroes, m.fights)}, monsters ${pc(m.monsters, m.fights)}, neither ${pc(m.neither, m.fights)}; ${(m.rounds / m.fights).toFixed(2)} rounds, ${(m.fell / m.fights).toFixed(2)} heroes dropped and ${(m.died / m.fights).toFixed(3)} died a fight`;
  return { simulator: VERSION, creatureData: dataWords(), partyLevel: level ?? "each seed's own", heroes: has("sharp") ? "sharp" : "ordinary", creatureCover: !has("no-creature-cover"), criticalHits: HOUSE.dice ? "twice the dice (the owner's rule)" : "the total doubled (the book's rule)", monstersTable: table?.name ?? (table ? "a table of its own" : "default"), ...(has("shuffled") ? { minds: "shuffled: one drawn from each seed" } : {}), ...(settings ? { settings: Object.entries(settings).map(([k, v]) => v === true ? k : `${k} (${v} out of the encounter)`).join(", ") } : {}), ...(has("packet") ? { monstersKnow: "their packet and their fight memory" } : {}), ...(has("natures") ? { natures: "each creature with a written nature plays by it; every other gives up by the table for its kind", ...(has("natures-all") ? { naturesFrom: `natures/all: ${loadAll(folderFrom()).size} files` } : {}) } : {}), ...(s.party ? { partyPlan: { table: has("hero-table") ? "one of its own" : "default", "postures taken and mistakes made, counted": s.party } } : {}), fights: s.fights, seeds: `${seed} to ${seed + s.fights - 1}`, turnsAFight: +(s.turns / s.fights).toFixed(1), roundsAFight: +(s.rounds / s.fights).toFixed(2), averageXp: +(s.xp / s.fights).toFixed(1),
    won: Object.fromEntries(Object.entries(s.won).map(([k, v]) => [k, `${v} (${pc(v, s.fights)})`])), heroesDroppedAFight: +(s.fell / s.fights).toFixed(3), heroesDiedAFight: +(s.died / s.fights).toFixed(4),
    byBudget: Object.fromEntries(ALL_THREATS.filter(k => s.threats[k]).map(k => [`${k} (${budgetFor(4, k)} XP for four)`, part(s.threats[k])])), byLevel: Object.fromEntries(LEVELS.filter(l => s.levels[l]).map(l => [l, part(s.levels[l])])), byLevelAndBudget: Object.fromEntries(LEVELS.flatMap(l => ALL_THREATS.filter(k => s.both[`${l} ${k}`]).map(k => [`level ${l}, ${k}`, part(s.both[`${l} ${k}`])]))), byMap: Object.fromEntries(Object.entries(s.maps).sort().map(([k, m]) => [k, part(m)])), noWinner: sorted(s.stalls),
    refereeBreaks: sorted(s.breaks), planCheck: check ? { plans: s.plan.plans, checked: s.plan.checked, accepted: s.plan.accepted, refused: s.plan.checked - s.plan.accepted, stepsChecked: steps, contextNotBuilt: s.plan.notBuilt, refusals: sorted(s.plan.refused), plansThatMustBeRefused: { sent: s.plan.spoiled, wronglyAccepted: sorted(s.plan.spoiledTaken) } } : "left out",
    playScore: has("no-score") ? "left out" : { ...scoreWords(s.score), toldApart: toldWords(tellApart(s.score.samples)) }, ...(s.score2 ? { secondScore: score2Words(s.score2, { plan: !!s.party }) } : {}),
    ...(s.errs ? { mistakes: errWords(s.errs) } : {}), ...(s.bands ? { bands: bandWords(s.bands) } : {}), ...(s.flights ? { fleeing: flightWords(s.flights) } : {}), ...(s.fears ? { fear: fearWords(s.fears) } : {}), movesShown: Object.fromEntries(WHO.map((w, k) => [w, row(k)])), creaturesMet: creatures, kindsMet: Object.keys(s.fielded).length, kindsMetByLevel: Object.fromEntries(LEVELS.filter(l => s.fieldedAt[l]).map(l => { const list = Object.keys(s.fieldedAt[l]).map(k => cards[k]); return [l, `${list.length}, ${list.filter(wholly).length} with every key power played`]; })),
    notPlayedMetMost: Object.fromEntries(Object.entries(met).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 25)) };
}
