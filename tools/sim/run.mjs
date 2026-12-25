/* Many fights, fast: node tools/sim/run.mjs --fights 100000 --seed 1 --procs 4 [--level 1|3|5] [--no-check] [--sums] [--sharp] [--no-creature-cover]
   --level: the party's level; without it each seed picks its own (levelOf in lineup.mjs).
   Seeds seed to seed + fights - 1, shared out over that many processes; prints one JSON summary. --no-check leaves the module's plan check out.
   --sharp: the heroes think ahead (README, "The minds"). --no-creature-cover: a creature in the way gives none.
   --sums prints only what the seeds decide (no times), so two runs can be compared byte for byte. */
import { fork } from "node:child_process";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { COUNT, WHO } from "./engine.mjs";
import { dataWords, heroCards, loadCards } from "./cards.mjs";
import { LEVELS, budgetFor, levelFrom, tables, THREATS } from "./lineup.mjs";
import { VERSION, add, empty, playRange } from "./sum.mjs";

const arg = (name, or) => { const k = process.argv.indexOf(`--${name}`); return k < 0 ? or : Number(process.argv[k + 1]); }, has = name => process.argv.includes(`--${name}`);
const whole = (name, v, least) => { if (!Number.isSafeInteger(v) || v < least) { console.error(`--${name} takes a whole number, ${least} or more.`); process.exit(1); } return v; };

if (process.send && has("worker")) {
  const cards = loadCards(), by = tables(cards, l => heroCards(has("sharp") ? "sharp" : "ordinary", l));
  process.on("message", m => { const t = process.hrtime.bigint(), s = playRange({ from: m.from, n: m.n, cards, by, level: m.level, check: m.check, creatureCover: !has("no-creature-cover") }); process.send({ sum: s, seconds: Number(process.hrtime.bigint() - t) / 1e9 }, () => process.disconnect()); });
  process.send({ ready: true });
} else await main();

async function main() {
  const fights = whole("fights", arg("fights", 10000), 1), seed = whole("seed", arg("seed", 1), 0), procs = Math.min(whole("procs", arg("procs", availableParallelism()), 1), fights), check = !has("no-check"), cards = loadCards(); let level = null; try { level = levelFrom(arg("level", null)); } catch (e) { console.error(e.message); process.exit(1); }
  const size = Math.floor(fights / procs), parts = Array.from({ length: procs }, (_, k) => ({ from: seed + k * size + Math.min(k, fights % procs), n: size + (k < fights % procs ? 1 : 0), check, level })), total = empty(), own = [];
  /* the clock starts when every process has read its cards, so it times fights and not files */
  const kids = parts.map(() => fork(fileURLToPath(import.meta.url), ["--worker", ...["sharp", "no-creature-cover"].filter(has).map(k => `--${k}`)])); await Promise.all(kids.map(k => new Promise((ok, no) => { k.once("message", ok); k.once("exit", c => no(new Error(`a process ended early (${c})`))); })));
  const t = process.hrtime.bigint(), got = await Promise.all(kids.map((k, i) => new Promise((ok, no) => { k.once("message", ok); k.once("exit", c => no(new Error(`the process with seeds from ${parts[i].from} ended early (${c})`))); k.send(parts[i]); }))), seconds = Number(process.hrtime.bigint() - t) / 1e9;
  for (const g of got) { add(total, g.sum); own.push(Math.round(g.sum.fights / g.seconds)); }
  const out = summary(total, cards, { seed, check, level }); if (!has("sums")) Object.assign(out, { speed: { procs, seconds: +seconds.toFixed(2), fightsASecond: Math.round(fights / seconds), fightsASecondEachProcess: own } });
  console.log(JSON.stringify(out, null, 2));
}
/* every key power played: as cover.mjs counts it */
function wholly(c) { return [...c.powers.filter(p => p.key), ...c.spells].every(p => p.verdict === "played" || p.verdict === "aside"); }
function summary(s, cards, { seed, check, level }) {
  const row = w => Object.fromEntries(COUNT.map((k, c) => [k, s.counts[w * COUNT.length + c]]).filter(([, v]) => v)), pc = (a, b) => b ? `${(100 * a / b).toFixed(1)}%` : "none", met = {}, sorted = bag => Object.fromEntries(Object.entries(bag).sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1)));
  let creatures = 0; for (const [k, n] of Object.entries(s.fielded)) { creatures += n; const c = cards[k], left = new Set([...c.powers, ...c.spells].filter(p => p.verdict === "not").map(p => p.name)); for (const p of left) met[p] = (met[p] ?? 0) + n; }
  const steps = Object.fromEntries(Object.entries(s.plan.steps).sort((a, b) => b[1] - a[1]));
  const part = m => `${m.fights} fights, heroes ${pc(m.heroes, m.fights)}, monsters ${pc(m.monsters, m.fights)}, neither ${pc(m.neither, m.fights)}; ${(m.rounds / m.fights).toFixed(2)} rounds, ${(m.fell / m.fights).toFixed(2)} heroes dropped and ${(m.died / m.fights).toFixed(3)} died a fight`;
  return { simulator: VERSION, creatureData: dataWords(), partyLevel: level ?? "each seed's own", heroes: has("sharp") ? "sharp" : "ordinary", creatureCover: !has("no-creature-cover"), fights: s.fights, seeds: `${seed} to ${seed + s.fights - 1}`, turnsAFight: +(s.turns / s.fights).toFixed(1), roundsAFight: +(s.rounds / s.fights).toFixed(2), averageXp: +(s.xp / s.fights).toFixed(1),
    won: Object.fromEntries(Object.entries(s.won).map(([k, v]) => [k, `${v} (${pc(v, s.fights)})`])), heroesDroppedAFight: +(s.fell / s.fights).toFixed(3), heroesDiedAFight: +(s.died / s.fights).toFixed(4),
    byBudget: Object.fromEntries(THREATS.filter(k => s.threats[k]).map(k => [`${k} (${budgetFor(4, k)} XP for four)`, part(s.threats[k])])), byLevel: Object.fromEntries(LEVELS.filter(l => s.levels[l]).map(l => [l, part(s.levels[l])])), byLevelAndBudget: Object.fromEntries(LEVELS.flatMap(l => THREATS.filter(k => s.both[`${l} ${k}`]).map(k => [`level ${l}, ${k}`, part(s.both[`${l} ${k}`])]))), byMap: Object.fromEntries(Object.entries(s.maps).sort().map(([k, m]) => [k, part(m)])), noWinner: sorted(s.stalls),
    refereeBreaks: sorted(s.breaks), planCheck: check ? { plans: s.plan.plans, checked: s.plan.checked, accepted: s.plan.accepted, refused: s.plan.checked - s.plan.accepted, stepsChecked: steps, contextNotBuilt: s.plan.notBuilt, refusals: sorted(s.plan.refused), plansThatMustBeRefused: { sent: s.plan.spoiled, wronglyAccepted: sorted(s.plan.spoiledTaken) } } : "left out",
    movesShown: Object.fromEntries(WHO.map((w, k) => [w, row(k)])), creaturesMet: creatures, kindsMet: Object.keys(s.fielded).length, kindsMetByLevel: Object.fromEntries(LEVELS.filter(l => s.fieldedAt[l]).map(l => { const list = Object.keys(s.fieldedAt[l]).map(k => cards[k]); return [l, `${list.length}, ${list.filter(wholly).length} with every key power played`]; })),
    notPlayedMetMost: Object.fromEntries(Object.entries(met).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 25)) };
}
