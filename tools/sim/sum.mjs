/* Playing a range of seeds and adding the results up. A range split over processes adds up to the same as one played whole: every number is a sum, and the
   seeds kept as examples are always the lowest. */
import { COUNT, WHO, newCounts, playFight, st } from "./engine.mjs";
import { think, useTable } from "./brains.mjs";
import { tableFrom } from "./brain.table.mjs";
import { makeChecker } from "./plancheck.mjs";
import { setUp, shuffled as shuffle } from "./lineup.mjs";
import { addScore, emptyScore, makeScorer } from "./score.mjs";
import { natured } from "./intent.mjs";
import { loadAll } from "./natures/all.mjs";
import { knowing } from "./packet.mjs";
import { addScore2, makeScorer2 } from "./score2.mjs";
import { addErrs, makeErrs } from "./errscore.mjs";
import { addBands, makeBands } from "./bandscore.mjs";
import { addFlights, makeFlights } from "./fleescore.mjs";
import { addFears, makeFears } from "./fearscore.mjs";
import { P, back, keep, mayFallBack, tally, talk, useParty } from "./plan.mjs";
import { heroTable as heroNumbersFor } from "./hero.table.mjs";

/** The simulator's own version: raised by hand whenever a change can alter a fight or a count, and written into every summary. */
export const VERSION = "R1a (2026-12-29)";   /* N9d: a guard without a mind or with an animal's goes at whoever hurts it from outside its place; one who wants a short power first goes in: only with --natures; N9c: a hover in reach is answered, the held and fixed fall when their turn ends, landing on somebody: only with --flying; N9b: people who are no soldiers, mercy with the door open, a post under fire: only with --natures; height in diagonals and flanks: only with --flying; before it N9a: those with wings fly: only with --flying; before it N8i: what fear makes of one with a ranged Strike, slipping off at the door, a shout weighed against a blow, hunters that leave when hurt, swarms that neither fear nor flee, a pounce from two moves off: only with --natures; before it N8h: a leader holds a place only if that is its way, a Grab after a charge's bite, orcs and hobgoblins stand longer where their nature is silent, a croaker's fright is its croak, darts that do nothing keep nobody from closing: only with --natures; before it N8g: fear in the weighing of morale, a pack that keeps to its quarry, a mindless one that goes where its hurt came from: only with --natures (the pack: --mistakes); without it every fight is N8f's: what a nature in a file picks is played in full, and help that finds friends still fighting weighs the heroes' wounds and its own kind before it turns: only with --natures; without it every fight is N8e's: whoever comes to a fight, fetched or back again, weighs its morale by what it finds there: only with --natures and only where somebody comes; without that every fight is N8d's: help is a matter of the place, near by and beyond the encounter's budget (the setting `help`); a leader's call to fall back keeps to the owner's 30 percent: only with --bands; without the two every fight is N8b's: fleeing by the owner's words, running for help, coming back: only with --natures; without it every fight is N8a's: natures in files, behind --natures-all; without it every fight is N7b's: the review's findings mended: morale sees both sides, one order of say (brain.table.mjs); without --bands every fight is N6's, without --mistakes every fight is N5's, without --natures N2b's */
const KEEP = 3, row = () => ({ fights: 0, heroes: 0, monsters: 0, neither: 0, rounds: 0, fell: 0, died: 0 });
const tell = (r, how) => { r.fights++; r[how.won]++; r.rounds += how.rounds; r.fell += how.fell; r.died += how.died; };
export const empty = () => ({ fights: 0, turns: 0, rounds: 0, won: { heroes: 0, monsters: 0, neither: 0 }, maps: {}, threats: {}, levels: {}, both: {}, fell: 0, died: 0, xp: 0, breaks: {}, stalls: {}, counts: Array(WHO.length * COUNT.length).fill(0), plan: { plans: 0, checked: 0, accepted: 0, steps: {}, notBuilt: {}, refused: {}, spoiled: 0, spoiledTaken: {} }, fielded: {}, fieldedAt: {}, score: emptyScore(), score2: null, party: null, twins: null });
/* THE SAME FIGHT WITHOUT FALLING BACK (twins): a fight in which the heroes fell back is played again on its own dice with that forbidden. Up to the moment they turned both are the same, so what differs is what turning did.
   Alive: out by themselves or carried by a friend; or, when the heroes hold the field, everyone who isn't dead. Whoever is left on a field the monsters hold is lost. */
const twinRow = () => ({ fights: 0, heroes: 0, wonAnyway: 0, wouldWin: 0, wouldLose: 0, wouldNeither: 0, alive: 0, wouldLive: 0, better: 0, same: 0, worse: 0, sq: 0 });
function livesOf(won) { let n = 0, all = 0; for (let j = 0; j < st.n; j++) if (st.side[j] === 0) { all++; if (st.away[j] || won !== "monsters" && !st.dead[j]) n++; } return { n, all }; }
function twin(r, one, other, how) { const d = one.n - other.n; r.fights++; r.heroes += one.all; r.alive += one.n; r.wouldLive += other.n; r[d > 0 ? "better" : d ? "worse" : "same"]++; r.sq += d * d; if (one.won === "heroes") r.wonAnyway++; r[how === "heroes" ? "wouldWin" : how === "monsters" ? "wouldLose" : "wouldNeither"]++; }
const addBag = (a, b) => { for (const [k, v] of Object.entries(b)) { const r = a[k] ??= { n: 0, seeds: [], sample: v.sample }; if (r.seeds.length && v.seeds[0] < r.seeds[0]) r.sample = v.sample; r.n += v.n; r.seeds = [...new Set([...r.seeds, ...v.seeds])].sort((p, q) => p - q).slice(0, KEEP); } };
const addNums = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = (a[k] ?? 0) + v; };
export function add(a, b) {
  for (const k of ["fights", "turns", "rounds", "fell", "died", "xp"]) a[k] += b[k]; addNums(a.won, b.won); addNums(a.fielded, b.fielded); addBag(a.breaks, b.breaks); addBag(a.stalls, b.stalls); b.counts.forEach((v, k) => { a.counts[k] += v; });
  for (const [l, v] of Object.entries(b.fieldedAt)) addNums(a.fieldedAt[l] ??= {}, v); for (const by of ["maps", "threats", "levels", "both"]) for (const [k, v] of Object.entries(b[by])) addNums(a[by][k] ??= row(), v);
  for (const k of ["plans", "checked", "accepted", "spoiled"]) a.plan[k] += b.plan[k]; addNums(a.plan.steps, b.plan.steps); for (const k of ["notBuilt", "refused", "spoiledTaken"]) addBag(a.plan[k], b.plan[k]);
  addScore(a.score, b.score); if (b.score2) a.score2 = a.score2 ? addScore2(a.score2, b.score2) : b.score2; if (b.errs) a.errs = addErrs(a.errs ?? {}, b.errs); if (b.bands) a.bands = addBands(a.bands ?? {}, b.bands); if (b.flights) a.flights = addFlights(a.flights ?? {}, b.flights); if (b.fears) a.fears = addFears(a.fears ?? {}, b.fears); if (b.party) addNums(a.party ??= {}, b.party); if (b.twins) for (const [k, v] of Object.entries(b.twins)) addNums((a.twins ??= {})[k] ??= twinRow(), v); return a;
}
/* the heroes' wastes so far, of every kind score.mjs counts, and their turns */
function wasteOf(heroes) { let n = 0, turns = 0; for (const h in heroes) { turns += heroes[h].turns; const w = heroes[h].waste; for (const k in w) n += w[k]; } return { n, turns }; }
/** Seeds from to from + n - 1. by: what `tables` in lineup.mjs makes; level: the party's, or null for each seed's own. check: put every monster's plan through the module's check. (pool and heroes: one level's, in place of `by`.)
    score: keep the play score (score.mjs). table: what the monsters' table changes (brain.table.mjs), or null. shuffled: each fight's monsters play under a Mind drawn from its seed, not their own.
    packet: the monsters know only their packet and their fight memory (packet.mjs).
    natures: with packet, each creature that has a written nature plays by it (intent.mjs).
    naturesAll: with natures, a creature with a file under natures/all/ plays that (natures/all.mjs); the ten without one keep their hand-made form, everyone else the rows for their kind.
    mistakes: with natures, creatures make named mistakes (mistakes.mjs), and how often each shows is counted (errscore.mjs); errs: count without them too, for what they cost.
    bands: with natures, those who follow a leader hear and weigh its orders (bands.mjs), and what becomes of them is counted (bandscore.mjs); orders: count without them too.
    flights: who ran, at what health, and what came of it (fleescore.mjs); with natures, unless told not to.
    score2: keep the second score too (score2.mjs). settings: the switches of lineup.mjs's SETTINGS, or null.
    flying: those with wings fly (flying.mjs). partyPlan: the heroes play by a party plan (plan.mjs); heroTable: what their table changes (hero.table.mjs), or null. faults: count the heroes' named faults too (FAULTS in score.mjs).
    twins: with partyPlan, play each fight in which they fell back once more without that (twinRow above). */
export function playRange({ from, n, cards, pool, heroes, by = null, level = null, check = true, creatureCover = true, score = true, table = null, shuffled = false, score2 = false, settings = null, packet = false, natures = false, naturesAll = false, mistakes = false, errs = mistakes, bands = false, orders = bands, flights = natures, partyPlan = false, heroTable = null, faults = false, twins = false, flying = false }) {
  if (!by) { by = { [pool.level]: { pool, heroes } }; level = pool.level; }
  if (naturesAll && !natures) throw new Error("naturesAll needs natures: it says where they are read from."); const written = naturesAll ? loadAll(naturesAll) : null;
  const s = empty(), counts = newCounts(), checker = check ? makeChecker() : null, met = new Int32Array(cards.length), metAt = {}, scorer = score ? makeScorer({ faults }) : null, second = score2 ? makeScorer2({ waste: scorer ? () => wasteOf(scorer.out.heroes) : null }) : null; if (natures && !packet) throw new Error("natures needs packet: a nature is read out of the creature's packet and its own fight memory."); const knows = packet ? knowing(think, { natures, mistakes, bands }) : null; if (bands && !natures) throw new Error("bands needs natures: a member weighs an order against its own nature and its own fight memory."); if (mistakes && !natures) throw new Error("mistakes needs natures: a mistake is made in a creature's own fight memory."); const erring = errs ? makeErrs(second?.log ?? null) : null, banding = orders ? makeBands(erring?.log ?? second?.log ?? null) : null, fleeing = flights ? makeFlights(banding?.log ?? erring?.log ?? second?.log ?? null) : null, afraid = flights ? makeFears(fleeing.log) : null; useTable(table ? tableFrom(table) : null); if (partyPlan) { for (const k in tally) delete tally[k]; useParty(heroNumbersFor(heroTable)); }
  for (let seed = from; seed < from + n; seed++) {
    const set0 = setUp(seed, cards, by, level, settings), set = natures ? natured(set0, written) : shuffled ? shuffle(set0) : set0; checker?.reset(); const r = playFight(set, { think: knows?.think ?? think, memory: knows?.memory ?? null, party: partyPlan ? talk : null, check: checker?.check ?? null, counts, creatureCover, flying, watch: scorer?.watch ?? null, log: afraid?.log ?? fleeing?.log ?? banding?.log ?? erring?.log ?? second?.log ?? null });
    if (twins && partyPlan && P.went) { const one = { ...livesOf(r.won), won: r.won }, kept = keep(); mayFallBack(false); const q = playFight(set, { think: knows?.think ?? think, memory: knows?.memory ?? null, party: talk, creatureCover, flying }); mayFallBack(true); twin((s.twins ??= {})[set.threat] ??= twinRow(), one, livesOf(q.won), q.won); back(kept); }
    s.fights++; s.turns += r.turns; s.rounds += r.rounds; s.won[r.won]++; s.xp += set.xp; s.fell += r.fell; s.died += r.died; tell(s.maps[set.scenario ?? set.map.kind] ??= row(), r); tell(s.threats[set.threat] ??= row(), r); tell(s.levels[set.level] ??= row(), r); tell(s.both[`${set.level} ${set.threat}`] ??= row(), r);
    if (r.won === "neither" && !r.broke) { const b = s.stalls[set.map.kind] ??= { n: 0, seeds: [], sample: "" }; b.n++; if (b.seeds.length < KEEP) b.seeds.push(seed); }
    if (r.broke) { const b = s.breaks[r.broke] ??= { n: 0, seeds: [], sample: "" }; b.n++; if (b.seeds.length < KEEP) b.seeds.push(seed); }
    for (const k of set.index) if (k >= 0) { met[k]++; const l = metAt[set.level] ??= {}; l[k] = (l[k] ?? 0) + 1; }
  }
  s.counts = Array.from(counts); if (checker) s.plan = checker.out; met.forEach((v, k) => { if (v) s.fielded[k] = v; }); s.fieldedAt = metAt; if (scorer) s.score = scorer.out; if (second) s.score2 = second.out; if (erring) s.errs = erring.out; if (banding) s.bands = banding.out; if (fleeing) s.flights = fleeing.out; if (afraid) s.fears = afraid.out; if (partyPlan) { s.party = Object.fromEntries(Object.entries(tally).sort()); useParty(null); } useTable(null); return s;
}
