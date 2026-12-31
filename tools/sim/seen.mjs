/* DID IT DO WHAT ITS NATURE SAYS A WATCHER SHOULD SEE? For each of the ten creatures of natures/first-ten.md, every "What you should see" and "How it plays badly" item as a counter over fight records.
     node tools/sim/seen.mjs [--fights 1000] [--seed 1] [--procs 4] [--only "Dire Wolf"] [--sharp] [--party-plan] [--json]      every item with the natures off, on, with --mistakes and with --bands besides; --read FILE writes out what --json put into a file
     node tools/sim/seen.mjs --show "Dire Wolf" --company kin|alone --seed 17 [--family A|B] [--natures|--mistakes|--bands: each brings those before it] [--sharp] [--party-plan]      one of its fights in plain English (replay.mjs draws other line-ups, so it can't show these)
   WRITTEN BY OTHER HANDS (two, one after the other), on purpose: from the words of the natures and from the fight record alone, by people who have not read the brain (brains.mjs, brain.table.mjs, intent.mjs, intents.mjs, first-ten.struct.mjs, measure.mjs).
   No mind may read this file, and this file must not be tuned to a mind. It imports the minds only to start fights.
   THE RECORD is what the engine announces (events.mjs) and the lines replay.mjs prints, merged in the order they came. Everything here is worked out from that and from the fight's own setting. INTENT is never read: what a creature says it means to do is no evidence.
   NO COPIED NUMBER: the brain's builders have seen what this file counts and set some of their numbers by it. So every number that stands for a vague word is read at three values (SPANS), every fight comes from two families of line-ups (A and B), and an item's word is "robust" only where all of them agree.
   A "chance" is a moment in which the item asks something of the creature; "seen" is that it did it. "blind" is what picking at random among those it could have taken would score. */
import { fork } from "node:child_process";
import { readFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { E } from "./events.mjs";
import { gapFt } from "./rules.mjs";
import { H, HARD, OPEN, SOLID, TRUNK, W } from "./maps.mjs";

/** Every number the words needed. All are this file's writer's choice, none is in the natures unless it says so.
    A word that honestly means more than one number has THREE, [low, middle, high]: every item that reads it is counted at each, and what comes out is only "robust" if all agree. The brain's builders have seen this file's results and set some of their own numbers by them, so agreement at ONE value may be two copies of one number; a copy can't agree with all three unless the behaviour is really there.
    One number: the nature's own, or the rules'. [number or numbers, the words it reads and why this span]. */
export const NUMBERS = {
  HURT: [[.5, .75, 1], "\"hurt\" (wolf, xulgath), a foe under this share of its HP: from bloodied to any wound at all"],
  BADLY: [[1 / 3, 1 / 2, 2 / 3], "\"badly hurt\", under this share of its HP left: from nearly finished to one deep wound; more than two thirds left is no bad wound, and one who waits for less than a third has waited past it"],
  STUNG: [[1 / 3, 2 / 3, 1], "\"hurt and still alive\" (centipede), under this share left: its Gives up says badly hurt, its sign only hurt, so from the one to any wound"],
  HEAVY: [[1 / 6, 1 / 4, 2 / 5], "\"a heavy blow\" (ogre), at least this share of its most HP in one: from one that five more would follow to one that all but halves it"],
  MOST: [[.5, .6, .75], "\"most of its actions\", \"mostly to one foe\", \"most of the others are down\", more than this share: less than half is never most, three in four always is"],
  DOWN: [[1 / 3, 1 / 2, 2 / 3], "\"half the pack gone\", \"half the goblins are down\", at least this share out of the fight: nobody in a fight counts exactly; a third is half as a frightened one sees it, two thirds as a stubborn one does"],
  APART: [[10, 15, 25], "\"away from the others\", \"standing alone\", no friend on its feet within this many feet: from out of arm's reach to a whole Stride"],
  NEAR: [[5, 10, 20], "\"near a foe\" (goblin), \"crowd round\", \"bunches tightly\", \"gathers round\", \"alone\" (hobgoblin), within this many feet: from beside to a few steps"],
  LINE: [[15, 30, 60], "\"alive and near\" (hobgoblin), within this many feet: from a few steps to two Strides and more"],
  SLACK: [[5, 10, 15], "\"by the shortest way\": the move may gain up to this many feet less than it walked (diagonals and crowding)"],
  TIE: [[0, 5, 10], "\"the nearest\": within this many feet of the nearest by walking still counts; an animal has no ruler"],
  FURTHER: [[10, 15, 25], "\"a few steps further\": at most this many feet more to walk, from two squares to a Stride"],
  EASIER: [[1, 2, 4], "\"armoured\" against \"easier\" (centipede), at least this much AC between them: from any difference to plate against robes"],
  SIDES: [[60, 90, 135], "\"on different sides of that foe\", at least this many degrees between two of them: from not shoulder to shoulder to a flank"],
  CROWD: [[2, 3, 4], "\"the pack bunches\", \"they crowd\": this many of them round one foe, from two caught together to a throng"],
  CLOSE: [[5, 10, 15], "\"someone who has come close\" (swampseer), within this many feet as its turn began: from beside it to a step or two"],
  WITHIN: [[1, 2, 3], "\"within a turn or two of getting it back\" (swampseer): turns, counted from when it is surely back"],
  HALF: [.5, "\"under half health\" (python): the nature's own number"],
  SECOND: [2, "\"by its second turn\", \"its first or second turn\": the natures' own number"],
  STENCH: [30, "\"inside its stench\": the aura's own size"],
  CROAK: [15, "the great croak's own size"],
  BACK: [4, "the croak rests 1d4 rounds and the record doesn't tell the roll, so it is surely back after this many: the rules' number"],
  ROOM: [1, "1: a foe can only be reached from a square no friend stands in (Player Core: one may pass through a friend's space, never end a move there); 0: the old reading, for comparison"],
  YIELDED: [1, "1: a friend who has yielded counts as gone when an item asks whether its band is thinned: it no longer fights, covers nobody and makes nobody brave; 0: the old reading, dead or away only"],
  ENOUGH: [30, "with fewer chances than this on either side of a comparison an item is too rare to judge"]
};
export const SPANS = Object.keys(NUMBERS).filter(k => Array.isArray(NUMBERS[k][0]));
/** The numbers as the counters read them. `over` puts another value in for a while; `asked` notes which were read, so that an item needn't be counted again for a number it never came to. */
const N = {}, asked = new Set(); let over = {};
for (const [k, [v]] of Object.entries(NUMBERS)) { const mid = Array.isArray(v) ? v[1] : v; Object.defineProperty(N, k, { get() { asked.add(k); return k in over ? over[k] : mid; } }); }

/* ============================ the record, read ============================ */
const WHO = String.raw`.+? \(([EM])(\d+)\)`, rx = s => new RegExp(s.replaceAll("WHO", WHO));
const R = {
  turn: rx("^WHO's turn \\((\\d+) of (\\d+) HP, at \\[\\d+, \\d+\\]([^;)]*)(?:; (\\d+) actions?)?\\)"),
  strike: rx("^  WHO (?:Strikes with|casts|uses) (.+?)( at range \\(\\d+ ft\\))? at WHO: rolls .*: (critical miss|miss|hit|critical hit)\\.$"),
  react: rx("^  WHO's Reactive Strike"), slip: rx("^  WHO's mistake, ([^:]+):"), move: rx("^  WHO (Strides|Steps|Crawls) (\\d+) ft from \\[(\\d+), (\\d+)\\] to \\[(\\d+), (\\d+)\\]"),
  attempt: rx("^  WHO tries to (grab|knock|trip|grapple|shove|push|disarm) WHO.*: (critical failure|failure|success|critical success)[^:]*$"),
  scare: rx("^  WHO tries to Demoralize WHO"), escape: rx("^  WHO tries to Escape(?: from WHO)?:"), keep: rx("^  WHO keeps hold of WHO\\.$"),
  power: rx("^  WHO (?:uses|casts) (.+?)(?: \\(\\d+-foot [^)]*\\))?(?: on (.+))?\\.$"), other: rx("^  WHO (constricts|raises its shield|Stands up|draws its weapon|yields|picks up|parries|reloads|takes a new grip|retches)"),
  scared: rx("^    WHO is frightened (\\d+)"), calm: rx("^  WHO is no longer frightened"), prone: rx("^    WHO falls prone"), save: rx("^    WHO: will .* against DC \\d+: (critical failure|failure|success|critical success)")
};
/** A fight out of its record. set: { cards, at, map, setting }; tape: the record, in order: a line of text, or an event as [kind, a, b, c]. posts: { creature: [square, feet] } where the record itself tells of no POST (the same fight without --natures). */
export function readFight(set, tape, posts = {}) {
  const cards = set.cards, n = cards.length, heroes = cards.filter(c => c.role).length, id = (s, k) => (s === "E" ? 0 : heroes) + Number(k) - 1;
  const F = { set, cards, n, turns: Array.from({ length: n }, () => []), all: [], acts: [], hurts: [], deaths: [], rounds: [], posts: { ...posts }, foes: [], side: [], entered: {}, provoked: {}, yields: [], shrugged: [], gone: {}, called: {}, beheaded: {} };
  cards.forEach((c, i) => (c.role ? F.foes : F.side).push(i)); for (const e of tape) if (typeof e !== "string" && e[0] === E.POST) F.posts[e[1]] = [e[2], e[3]];
  let now = { x: set.at.map(a => a[0]), y: set.at.map(a => a[1]), hp: cards.map(c => c.hp), up: cards.map(() => true), dead: cards.map(() => false), away: cards.map(() => false), gave: cards.map(() => false), prone: cards.map(() => false), scared: cards.map(() => 0), grip: [] };
  const snap = () => ({ x: now.x.slice(), y: now.y.slice(), hp: now.hp.slice(), up: now.up.slice(), dead: now.dead.slice(), away: now.away.slice(), gave: now.gave.slice(), prone: now.prone.slice(), scared: now.scared.slice(), grip: now.grip.map(g => g.slice()), F });
  let T = null, at = 0, round = 0, spell = null, order = -1;
  const enter = h => { for (const g in F.posts) if (!(g in F.entered)) { const [q, ft] = F.posts[g]; if (gapFt(now.x[h], now.y[h], cards[h].side, q % W, Math.floor(q / W), 1) <= ft) F.entered[g] = at; } };
  for (const h of F.foes) enter(h);
  const put = (i, k, more = {}) => { if (!T || T.i !== i) return; const a = { i, k, at, round, turn: T, before: cards[i].role ? null : snap(), ...more }; T.acts.push(a); F.acts.push(a); };
  const on = {
    [E.ROUND]: r => { if (round) F.rounds[round].end = snap(); round = r; F.rounds[r] = { end: null }; },
    [E.TURN]: i => { T = { i, round, n: F.turns[i].length + 1, at, start: snap(), acts: [], end: null, budget: cards[i].actions ?? 3, ails: "", left: false, path: [], slips: [] }; F.turns[i].push(T); F.all.push(T); },
    [E.END]: () => { if (T) { T.end = snap(); T.over = at; } T = null; },
    [E.PASS]: (i, q) => { now.x[i] = q % W; now.y[i] = Math.floor(q / W); if (T?.i === i) T.path.push(q); if (cards[i].role && now.up[i]) enter(i); }, [E.MOVE]: (i, q) => { now.x[i] = q % W; now.y[i] = Math.floor(q / W); if (cards[i].role && now.up[i]) enter(i); },
    [E.AIM]: (i, t) => { if (cards[i].role && !cards[t].role && !(t in F.provoked)) F.provoked[t] = at; },
    [E.HURT]: (i, by, d) => { F.hurts.push({ i, by, d, at }); if (by >= 0 && cards[by].role && !cards[i].role && !(i in F.provoked)) F.provoked[i] = at; }, [E.HP]: (i, hp) => { now.hp[i] = hp; },
    [E.FALL]: t => { now.up[t] = false; now.prone[t] = true; }, [E.RISE]: t => { now.up[t] = true; }, [E.DIE]: i => { F.deaths.push({ i, at, was: snap() }); now.up[i] = false; now.dead[i] = true; F.gone[i] = at; },
    [E.AWAY]: i => { now.up[i] = false; now.away[i] = true; F.gone[i] = at; if (T?.i === i) T.left = true; }, [E.YIELD]: i => { now.gave[i] = true; F.yields.push({ i, at }); if (T?.i === i) T.gave = true; }, [E.RESUME]: i => { now.gave[i] = false; },
    [E.HOLD]: (g, v) => { if (!now.grip.some(q => q[0] === g && q[1] === v)) now.grip.push([g, v]); }, [E.LOOSE]: (g, v) => { now.grip = now.grip.filter(q => q[0] !== g || q[1] !== v); },
    /* --bands: what was called out aloud, and that a leader fell */
    [E.ORDER]: (i, w, what) => { order = what; if (what === 2) F.called[i] ??= at; }, [E.HEARD]: (i, by, why) => { if (order === 2 && why === 0) F.called[i] ??= at; }, [E.LEADER]: (i, next) => { if (next !== i) for (const j of F.side) if (j !== i) F.beheaded[j] ??= at; }
  };
  for (const e of tape) { at++; if (typeof e !== "string") { on[e[0]]?.(e[1], e[2], e[3]); continue; } let m;
    if (!e.startsWith(" ")) { if (m = R.turn.exec(e)) { const i = id(m[1], m[2]); now.scared[i] = Number(/frightened (\d+)/.exec(m[5])?.[1] ?? 0); now.prone[i] = /\bprone\b/.test(m[5]); if (T?.i === i) { T.ails = m[5]; if (m[6]) T.budget = Number(m[6]); T.start = snap(); } } continue; }
    if (e.startsWith("    ")) { if (m = R.scared.exec(e)) now.scared[id(m[1], m[2])] = Number(m[3]); else if (m = R.prone.exec(e)) now.prone[id(m[1], m[2])] = true; else if (spell && (m = R.save.exec(e)) && m[3].endsWith("success")) F.shrugged.push({ i: spell.i, t: id(m[1], m[2]), at }); continue; }
    if (R.react.test(e)) continue; if (m = R.slip.exec(e)) { if (T?.i === id(m[1], m[2])) T.slips.push(m[3]); continue; } spell = null;
    if (m = R.strike.exec(e)) { const i = id(m[1], m[2]), s = cards[i].strikes?.find(q => q.name === m[3] && !!q.ranged === !!m[4]); put(i, "strike", { w: m[3], ranged: !!m[4], t: id(m[5], m[6]), hit: m[7].endsWith("hit"), cost: s?.cost ?? 1 }); }
    else if (m = R.move.exec(e)) { const i = id(m[1], m[2]); put(i, "move", { how: m[3], ft: Number(m[4]), from: [Number(m[5]), Number(m[6])], to: [Number(m[7]), Number(m[8])], cost: 1 }); }
    else if (m = R.attempt.exec(e)) { const t = id(m[4], m[5]), ok = m[6].endsWith("success"); put(id(m[1], m[2]), "try", { what: m[3], t, ok, cost: 1 }); if (ok && (m[3] === "knock" || m[3] === "trip")) now.prone[t] = true; if (/falls prone itself/.test(e)) now.prone[id(m[1], m[2])] = true; }
    else if (m = R.scare.exec(e)) { put(id(m[1], m[2]), "scare", { t: id(m[3], m[4]), cost: 1 }); if (/: (failure|critical failure)/.test(e)) F.shrugged.push({ i: id(m[1], m[2]), t: id(m[3], m[4]), at }); }
    else if (m = R.escape.exec(e)) put(id(m[1], m[2]), "escape", { cost: 1 });
    else if (m = R.keep.exec(e)) put(id(m[1], m[2]), "keep", { t: id(m[3], m[4]), cost: 1 });
    else if (m = R.calm.exec(e)) now.scared[id(m[1], m[2])] = 0;
    else if (m = R.other.exec(e)) { const i = id(m[1], m[2]); put(i, "other", { what: m[3], cost: 1 }); if (m[3] === "Stands up") now.prone[i] = false; }
    else if (m = R.power.exec(e)) { const i = id(m[1], m[2]), name = m[3]; spell = { i }; put(i, "power", { w: name, ts: [...(m[4] ?? "").matchAll(/\(([EM])(\d+)\)/g)].map(q => id(q[1], q[2])), cost: cards[i].areas?.find(q => q.name === name)?.cost ?? 1 }); } }
  if (F.rounds[round]) F.rounds[round].end = snap(); for (const t of F.all) if (!t.end) { t.end = snap(); t.over = at; } F.last = snap(); return F;
}

/* ---- questions about a moment (s: a snap; every distance in feet) ---- */
const gap = (s, i, j) => gapFt(s.x[i], s.y[i], s.F.cards[i].side, s.x[j], s.y[j], s.F.cards[j].side), least = l => l.length ? Math.min(...l) : Infinity;
const standing = s => s.F.foes.filter(h => s.up[h]), living = s => s.F.foes.filter(h => !s.dead[h] && !s.away[h]), fallen = s => living(s).filter(h => !s.up[h]);
const share = (s, i) => s.hp[i] / s.F.cards[i].hp, holds = (s, i) => s.grip.filter(g => g[0] === i).map(g => g[1]), heldBy = (s, i) => s.grip.filter(g => g[1] === i).map(g => g[0]);
const kinUp = (s, i) => s.F.side.filter(j => j !== i && s.up[j] && !s.gave[j]), reachOf = c => Math.max(5, ...(c.strikes ?? []).filter(q => !q.ranged).map(q => q.reach ?? 5));
/* the boss a watcher would name: the one of its side above all the others in level, if there is one; and it is down or gone */
const bossGone = (F, T, i) => { const top = Math.max(...F.side.map(j => F.cards[j].level ?? 0)), l = F.side.filter(j => (F.cards[j].level ?? 0) === top); return F.side.length > 1 && l.length === 1 && l[0] !== i && (T.start.dead[l[0]] || T.start.away[l[0]]); };
/** Which of its side are out of the fight: dead, away, or standing there with their hands up. */
const out = s => s.F.side.filter(j => s.dead[j] || s.away[j] || N.YIELDED && s.gave[j]), gone = T => out(T.start).length / T.start.F.side.length;
/** Feet to walk from where i stands to every square: walls and trunks stop it, standing foes too, friends let it through; a diagonal is 7.5 feet, difficult ground double. */
const ways = new WeakMap();
function field(s, i) {
  let by = ways.get(s); if (!by) ways.set(s, by = {}); return by[i] ??= flood(s, i, [s.y[i] * W + s.x[i]], Infinity);
}
/* the same from several squares at once, no further than `most` feet */
function flood(s, i, from, most) {
  const { cards, set } = s.F, m = cards[i].side, cells = set.map.cells, cost = new Float64Array(W * H).fill(Infinity), shut = new Uint8Array(W * H), out = { cost, m };
  for (let j = 0; j < cards.length; j++) if (s.up[j] && !!cards[j].role !== !!cards[i].role) for (let v = 0; v < cards[j].side; v++) for (let u = 0; u < cards[j].side; u++) shut[(s.y[j] + v) * W + s.x[j] + u] = 1;
  const fits = (x, y) => { if (x < 0 || y < 0 || x + m > W || y + m > H) return 0; let hard = 1; for (let v = y; v < y + m; v++) for (let u = x; u < x + m; u++) { const q = v * W + u; if (cells[q] >= TRUNK || shut[q]) return 0; if (cells[q] === HARD) hard = 2; } return hard; };
  const heap = from.map(q => [0, q]); for (const q of from) cost[q] = 0;
  while (heap.length) { let b = 0; for (let k = 1; k < heap.length; k++) if (heap[k][0] < heap[b][0]) b = k; const [c, q] = heap[b]; heap[b] = heap.at(-1); heap.pop(); if (c > cost[q]) continue; const x = q % W, y = (q - x) / W;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const h = fits(x + dx, y + dy); if (!h) continue; if (dx && dy) { let corner = false; for (let v = 0; v < m; v++) for (let u = 0; u < m; u++) if (cells[(y + v) * W + x + dx + u] === SOLID || cells[(y + dy + v) * W + x + u] === SOLID) corner = true; if (corner) continue; }
      const p = (y + dy) * W + x + dx, d = c + h * (dx && dy ? 7.5 : 5); if (d <= most && d < cost[p]) { cost[p] = d; heap.push([d, p]); } } }
  return out;
}
/** The squares i can stand on after so many Strides or fewer, each of which must end where no friend stands. */
const steps = new WeakMap();
function stand(s, i, strides) { let by = steps.get(s); if (!by) steps.set(s, by = {}); const l = by[i] ??= [[s.y[i] * W + s.x[i]]], m = s.F.cards[i].side, no = full(s, i), free = q => { for (let v = 0; v < m; v++) for (let u = 0; u < m; u++) if (no[q + v * W + u]) return false; return true; };
  while (l.length <= strides) { const { cost } = flood(s, i, l.at(-1), s.F.cards[i].speed), next = []; for (let q = 0; q < W * H; q++) if (cost[q] < Infinity && (cost[q] === 0 || free(q))) next.push(q); l.push(next); } return l[strides]; }
const comesTo = (s, i, t, reach, strides) => stand(s, i, strides).some(q => gapFt(q % W, Math.floor(q / W), s.F.cards[i].side, s.x[t], s.y[t], s.F.cards[t].side, reach) <= reach);
/** Squares i can't end a move on because a friend stands there (one who has yielded stands there too). */
const fulls = new WeakMap();
function full(s, i) { let by = fulls.get(s); if (!by) fulls.set(s, by = {}); if (by[i]) return by[i]; const { cards } = s.F, l = by[i] = new Uint8Array(W * H); for (let j = 0; j < cards.length; j++) if (j !== i && s.up[j] && !!cards[j].role === !!cards[i].role) for (let v = 0; v < cards[j].side; v++) for (let u = 0; u < cards[j].side; u++) l[(s.y[j] + v) * W + s.x[j] + u] = 1; return l; }
/** Feet i must walk before t is within `reach`; Infinity: no way. room: and it can stop there, no friend being in the square. "The nearest" is asked without (a foe hemmed in by friends is as near as ever), "can it be reached" with. */
function walk(s, i, t, reach = 5, room = false) { const no = room && N.ROOM ? full(s, i) : null, taken = (x, y) => { for (let v = y; v < y + s.F.cards[i].side; v++) for (let u = x; u < x + s.F.cards[i].side; u++) if (no[v * W + u]) return true; return false; }; const { cost, m } = field(s, i), c = s.F.cards[t]; let best = Infinity; const r = Math.ceil(reach / 5) + m; for (let y = Math.max(0, s.y[t] - r); y <= Math.min(H - 1, s.y[t] + c.side + r); y++) for (let x = Math.max(0, s.x[t] - r); x <= Math.min(W - 1, s.x[t] + c.side + r); x++) { const d = cost[y * W + x]; if (d < best && gapFt(x, y, m, s.x[t], s.y[t], c.side, reach) <= reach && !(no && taken(x, y))) best = d; } return best; }
const nearestWalk = (s, i, list) => least(list.map(t => walk(s, i, t)));
/** Is there a clear line between the middles of the two? Only solid walls stop it. */
function sees(s, i, j) { const { cards, set } = s.F, ax = s.x[i] + cards[i].side / 2, ay = s.y[i] + cards[i].side / 2, bx = s.x[j] + cards[j].side / 2, by = s.y[j] + cards[j].side / 2, k = Math.ceil(8 * Math.max(Math.abs(bx - ax), Math.abs(by - ay))) || 1; for (let q = 1; q < k; q++) { const x = Math.floor(ax + (bx - ax) * q / k), y = Math.floor(ay + (by - ay) * q / k); if (set.map.cells[y * W + x] === SOLID) return false; } return true; }
/** The standing foes i could walk to and still strike hand to hand this turn. */
function open(T) { const s = T.start, i = T.i, c = s.F.cards[i], r = reachOf(c), stuck = heldBy(s, i).length > 0, strides = Math.max(0, T.budget - 1 - (s.prone[i] ? 1 : 0) - T.acts.filter(a => a.what === "draws its weapon").length), far = c.speed * strides; return standing(s).filter(t => gap(s, i, t) <= r || !stuck && (N.ROOM ? comesTo(s, i, t, r, strides) : walk(s, i, t, r) <= far)); }
const strikes = T => T.acts.filter(a => a.k === "strike"), moves = T => T.acts.filter(a => a.k === "move"), ATTACKS = ["strike", "try", "power", "scare"], attacks = T => T.acts.filter(a => ATTACKS.includes(a.k) || a.k === "other" && a.what === "constricts");
const spare = (T, a) => { const k = T.acts.indexOf(a); return k < T.acts.length - 1 || T.budget - T.acts.reduce((n, q) => n + q.cost, 0) > 0; }, next = (T, a) => T.acts[T.acts.indexOf(a) + 1] ?? null;
const near = s => i => least(standing(s).map(t => gap(s, i, t))), fleeing = T => /\bfleeing\b/.test(T.ails);
/** It ran: it left the fight, or it moved, attacked nobody, and ended further from the nearest standing foe than it began. */
const ran = T => T.left || moves(T).length > 0 && !attacks(T).length && near(T.end)(T.i) > near(T.start)(T.i);
/** Who hurt i since its last turn began: [{ by, d }], the latest last. */
const since = (F, T) => { const was = F.turns[T.i][T.n - 2]; return F.hurts.filter(h => h.i === T.i && h.at < T.at && h.at > (was ? was.at : 0) && h.by >= 0 && F.cards[h.by].role); };
const inPost = (F, i, s, j = i) => { const [q, ft] = F.posts[i]; return gapFt(s.x[j], s.y[j], F.cards[j].side, q % W, Math.floor(q / W), 1) <= ft; };
const apart = (s, t) => !standing(s).some(o => o !== t && gap(s, o, t) <= N.APART);
const part = (list, set) => list.length ? list.filter(t => set.includes(t)).length / list.length : null;
/* an angle at t between i and j, in degrees */
const angle = (s, t, i, j) => { const mid = k => [s.x[k] + s.F.cards[k].side / 2, s.y[k] + s.F.cards[k].side / 2], [a, b] = mid(t), [c, d] = mid(i), [e, f] = mid(j), v = Math.abs(Math.atan2(d - b, c - a) - Math.atan2(f - b, e - a)) * 180 / Math.PI; return v > 180 ? 360 - v : v; };
const edge = (s, i) => { const { cells } = s.F.set.map, m = s.F.cards[i].side; let best = Math.min(s.x[i], s.y[i], W - m - s.x[i], H - m - s.y[i]) * 5; for (let q = 0; q < W * H; q++) if (cells[q] === SOLID) best = Math.min(best, gapFt(s.x[i], s.y[i], m, q % W, Math.floor(q / W), 1) - 5); return best; };
const firstStrike = F => i => { for (const T of F.turns[i]) for (const a of strikes(T)) return a; return null; };
/* round by round: whom each of its side struck first; f(round, [{ i, t, all }]) */
function eachRound(F, f) { F.rounds.forEach((r, k) => { const by = {}; for (const a of F.acts) if (a.round === k && a.k === "strike" && !F.cards[a.i].role) (by[a.i] ??= { i: a.i, t: a.t, all: [], start: a.before }).all.push(a.t); moment = { F, round: k }; f(r, Object.values(by)); }); }

/* ============================ shared counters (each: (F, i, c); c(seen, blind)) ============================ */
/* the moment being judged, a turn or a round of a fight: what take() looks at to leave out those in which a named mistake showed */
let moment = null;
const turns = f => (F, i, c) => { for (const T of F.turns[i]) { moment = { T }; f(F, T, c, i); } }, eachStrike = f => turns((F, T, c, i) => { for (const a of strikes(T)) f(F, T, a, c, i); });
const inMelee = (F, i, c) => { const T = F.turns[i], r = reachOf(F.cards[i]); if (T.length < N.SECOND || !T[1].end.up[i] && !T[1].left) return; c(T.slice(0, N.SECOND).some(t => t.end.up[i] && near(t.end)(i) <= r)); };
const lateRun = (down, needKin = true) => turns((F, T, c, i) => { const hurt = () => share(T.start, i) < N.BADLY, few = F.side.length > 1 && gone(T) >= N.DOWN; if (T.start.gave[i] || heldBy(T.start, i).length || !(down === "goblins" ? few : few || hurt())) return; if (needKin && F.side.length < 2) return; c(ran(T)); });
/** The same item only where a way out lies elsewhere than behind the heroes alone: "runs" is a fairer question there. */
const wayOut = run => (F, i, c) => { const e = F.set.setting?.exit; if (e && e.sides.some(q => q !== "west")) run(F, i, c); };
const crowd = (F, c) => eachRound(F, (r, by) => { const up = F.side.filter(i => r.end.up[i]); if (up.length < N.CROWD || !by.length || !standing(r.end).length) return; c(living(r.end).some(t => up.filter(i => gap(r.end, i, t) <= N.NEAR).length >= N.CROWD)); });
const firstBite = pick => (F, i, c) => { const a = firstStrike(F)(i); if (!a) return; const T = a.turn; moment = { T }; const can = open(T), want = can.filter(t => pick(T.start, t)); if (!want.length || want.length === can.length) return; c(want.includes(a.t), part(can, want)); };
/* never: struck someone fallen while another stood */
const hitsFallen = where => eachStrike((F, T, a, c, i) => { const s = a.before, r = reachOf(F.cards[i]); if (!fallen(s).some(t => gap(s, i, t) <= r) || !standing(s).some(t => where === "post" ? F.posts[i] && inPost(F, i, s, t) : true)) return; c(!s.up[a.t]); });
const gaveUp = may => (F, i, c) => { if (!F.turns[i].length) return; const T = F.turns[i].find(t => t.left || t.gave); if (T) moment = { T }; c(!!T && !may(F, T, i)); };
/* the xulgath's "gives up": badly hurt AND most of the others down (alone: badly hurt) */
const xulgathMay = (F, T, i) => share(T.start, i) <= N.BADLY && (F.side.length === 1 || gone(T) * F.side.length > N.MOST * (F.side.length - 1));
const badly = (F, T, i) => share(T.start, i) <= N.BADLY, halfGone = (F, T) => F.side.length > 1 && gone(T) >= N.DOWN;

/** The items. from: which list of the nature and which line; how: the reading; run: once for each creature of the kind; fight: once a fight; lacks: why it can't be counted. */
const seen = (k, how, o) => ({ from: ["seen", k], how, ...o }), bad = (k, how, o) => ({ from: ["playsBadly", k], how, ...o }), lacks = t => ({ lacks: t });
const NO_SIZES = "every hero there is is Medium and human, so \"the smallest\" picks nobody out", NO_WALLS = "the simulator plays no climbing", NO_HAZARD = "no map has dangerous ground (fire, traps), and the one behind an armed foe is never the nearest by walking", NO_ANIMALS = "every hero is human: no dog, wolf, horse or mount is ever on the other side";
export const ITEMS = {
  "Zombie Shambler": [
    seen(0, "each move of its own: less far to walk to the nearest living hero (up or down) after than before", { id: "closer", run: turns((F, T, c, i) => { for (const a of moves(T)) { const s = a.before, l = living(s); if (!l.length) continue; const after = { ...s, x: s.x.slice(), y: s.y.slice() }; [after.x[i], after.y[i]] = a.to; const d = nearestWalk(s, i, l); if (d === Infinity) continue; c(nearestWalk(after, i, l) < d); } }) }),
    seen(0, "each move that got closer: feet gained no more than SLACK less than feet walked", { id: "shortest", run: turns((F, T, c, i) => { for (const a of moves(T)) { const s = a.before, l = living(s); if (!l.length) continue; const after = { ...s, x: s.x.slice(), y: s.y.slice() }; [after.x[i], after.y[i]] = a.to; const d = nearestWalk(s, i, l), e = nearestWalk(after, i, l); if (d === Infinity || e >= d) continue; c(d - e >= a.ft - N.SLACK); } }) }),
    seen(1, "a fist hit someone who still stands and isn't held by it, with an action left: its next act is a Grab at that one", { id: "grabs", run: eachStrike((F, T, a, c, i) => { if (a.w !== "Fist" || !a.hit || holds(a.before, i).includes(a.t)) return; const n = next(T, a), s = n?.before ?? T.end; if (!s.up[a.t] || !s.up[i] || !spare(T, a)) return; c(n?.k === "try" && n.what === "grab" && n.t === a.t); }) }),
    seen(2, "each Strike made while it holds someone: jaws, at the one it holds", { id: "bitesHeld", run: eachStrike((F, T, a, c, i) => { const h = holds(a.before, i); if (h.length) c(a.w === "Jaws" && h.includes(a.t)); }) }),
    seen(3, "each turn with a living hero it can walk to and sees: it does something, and neither leaves nor yields. Hiding can't be counted: the engine has no such action", { id: "comesOn", run: turns((F, T, c, i) => { const s = T.start; if (heldBy(s, i).length || !living(s).some(t => sees(s, i, t) && walk(s, i, t, 5, true) < Infinity)) return; c(T.acts.length > 0 && !T.left && !T.gave); }) }),
    seen(4, "holding nobody, another zombie having struck someone since its last turn who isn't its own nearest: its first Strike goes to its nearest all the same", { id: "ownWay", run: turns((F, T, c, i) => { const a = strikes(T)[0]; if (!a || holds(T.start, i).length) return; const from = F.turns[i][T.n - 2]?.at ?? 0, s = T.start, l = living(s), d = nearestWalk(s, i, l), mine = l.filter(t => walk(s, i, t) <= d + N.TIE), theirs = F.acts.filter(q => q.k === "strike" && q.i !== i && !F.cards[q.i].role && q.at > from && q.at < T.at).map(q => q.t).filter(t => l.includes(t)); if (!theirs.some(t => !mine.includes(t))) return; c(mine.includes(a.t), part(l, mine)); }) }),
    bad(0, "", { id: "throughFire", ...lacks(NO_HAZARD) }),
    bad(1, "it holds someone as its turn begins and another hero has hurt it since its last: it strikes the held one and nobody else, and stays", { id: "eatsOn", run: turns((F, T, c, i) => { const h = holds(T.start, i); if (!h.length || !since(F, T).some(q => !h.includes(q.by))) return; const l = strikes(T); c(l.length > 0 && l.every(a => h.includes(a.t)) && !moves(T).length); }) })
  ],
  "Skeleton Guard": [
    seen(0, "each turn before any hero has set foot in its guarded place (POST: square and feet) or struck, aimed at or hurt it: it attacks nobody", { id: "waits", run: turns((F, T, c, i) => { if (!F.posts[i] || !standing(T.start).length || F.entered[i] <= T.at || F.provoked[i] <= T.at) return; c(!attacks(T).length); }) }),
    seen(1, "each turn it ends on its feet: inside the guarded place", { id: "stays", run: turns((F, T, c, i) => { if (F.posts[i] && T.end.up[i]) c(inPost(F, i, T.end)); if (F.posts[i] && T.left) c(false); }) }),
    seen(2, "a hero has come in or attacked it; none stands within 5 feet as its turn begins, one stands in plain sight: it shoots", { id: "shoots", run: turns((F, T, c, i) => { const s = T.start; if (!F.posts[i] || !(F.entered[i] <= T.at || F.provoked[i] <= T.at) || near(s)(i) <= 5 || !standing(s).some(t => sees(s, i, t))) return; c(strikes(T).some(a => a.ranged)); }) }),
    seen(3, "each Strike with someone fallen in reach and another standing inside the place: at one who stands", { id: "sparesFallen", run: hitsFallen("post"), flip: true }),
    seen(4, "each one that had a turn: it never left the fight or yielded. \"Goes to help another\" isn't told apart from any other move: the record holds no reason", { id: "never", run: (F, i, c) => { if (F.turns[i].length) c(!F.turns[i].some(t => t.left || t.gave)); } }),
    bad(0, "a hero badly hurt was inside and is out as its turn begins, nobody else is inside: it doesn't strike that one and stays inside", { id: "letsGo", run: turns((F, T, c, i) => { const was = F.turns[i][T.n - 2]?.end, s = T.start; if (!F.posts[i] || !was) return; const l = standing(s).filter(t => share(s, t) < N.BADLY && was.up[t] && inPost(F, i, was, t) && !inPost(F, i, s, t)); if (!l.length || standing(s).some(t => inPost(F, i, s, t))) return; c(!strikes(T).some(a => l.includes(a.t)) && inPost(F, i, T.end)); }) }),
    bad(1, "each turn it shoots though hurt: it doesn't move at all. Taking Cover itself isn't played", { id: "standsOpen", run: turns((F, T, c, i) => { if (share(T.start, i) >= 1 || !strikes(T).some(a => a.ranged)) return; c(!moves(T).length); }) })
  ],
  "Dire Wolf": [
    seen(0, "its first bite of the fight, with some of the standing heroes it could reach that turn hurt or apart and some not: at one of those. Smallest: " + NO_SIZES, { id: "weakFirst", run: firstBite((s, t) => share(s, t) < N.HURT || apart(s, t)) }),
    seen(1, "each round in which three wolves or more bit and three heroes or more stood: they bit one or two", { id: "onePrey", fight: (F, c) => eachRound(F, (r, by) => { if (by.length < 3 || standing(by[0].start).length < 3) return; c(new Set(by.flatMap(b => b.all)).size <= 2); }) }),
    seen(2, "a turn ends with the foe it bit in its reach and in another wolf's who bit that one last: SIDES degrees or more between them", { id: "sides", run: turns((F, T, c, i) => { const a = strikes(T).at(-1), s = T.end; if (!a || !s.up[i] || gap(s, i, a.t) > 10) return; const o = kinUp(s, i).filter(j => gap(s, j, a.t) <= 10 && F.acts.filter(q => q.i === j && q.k === "strike" && q.at < T.over).at(-1)?.t === a.t); if (o.length) c(o.some(j => angle(s, a.t, i, j) >= N.SIDES)); }) }),
    seen(3, "a bite hit someone who still stands and isn't both held and down, with an action left: its next act is Grab or Knockdown at that one (stricter than \"more often than a new foe\")", { id: "dragsDown", run: eachStrike((F, T, a, c, i) => { const n = next(T, a), s = n?.before ?? T.end; if (!a.hit || !s.up[a.t] || !s.up[i] || holds(s, i).includes(a.t) && s.prone[a.t] || !spare(T, a)) return; c(n?.k === "try" && (n.what === "grab" || n.what === "knock") && n.t === a.t); }) }),
    seen(4, "it holds someone who still stands as its turn begins: it uses Worry that turn", { id: "worries", run: turns((F, T, c, i) => { if (holds(T.start, i).some(v => T.start.up[v])) c(T.acts.some(a => a.w === "Worry")); }) }),
    seen(5, "badly hurt, or half the pack or more gone, and not held: it runs (leaves, or moves off without attacking)", { id: "runs", run: lateRun("wolves", false) }),
    bad(0, "it holds someone who still stands as its turn begins and another has hurt it since: it bites or worries the held one and doesn't move off", { id: "wontLetGo", run: turns((F, T, c, i) => { const h = holds(T.start, i).filter(v => T.start.up[v]); if (!h.length || !since(F, T).some(q => !h.includes(q.by))) return; c(!moves(T).length && !T.left && attacks(T).some(a => a.ts ? a.ts.some(t => h.includes(t)) : h.includes(a.t))); }) }),
    bad(1, "each round that ends with CROWD wolves or more up, one having bitten: that many within NEAR feet of one hero", { id: "bunches", fight: crowd })
  ],
  "Python": [
    seen(0, "its first bite of the fight, with some of the standing heroes it could reach that turn apart and some not: at one of those. Smallest: " + NO_SIZES, { id: "loneFirst", run: firstBite(apart) }),
    seen(1, "a bite hit someone who still stands and isn't held, with an action left: its next act is a Grab at that one. (Then Wrap in Coils: not played)", { id: "grabs", run: eachStrike((F, T, a, c, i) => { if (!a.hit || holds(a.before, i).includes(a.t)) return; const n = next(T, a), s = n?.before ?? T.end; if (!s.up[a.t] || !s.up[i] || !spare(T, a)) return; c(n?.k === "try" && n.what === "grab" && n.t === a.t); }) }),
    seen(2, "it holds someone who still stands as its turn begins (in its jaws: coils aren't played): more than half its acts are at that one (bite, keep hold, constrict)", { id: "onHeld", run: turns((F, T, c, i) => { const h = holds(T.start, i).filter(v => T.start.up[v]); if (!h.length) return; c(T.acts.filter(a => h.includes(a.t) || a.what === "constricts").length > N.MOST * T.acts.length); }) }),
    seen(3, "", { id: "tightens", ...lacks("Tighten Coils is not played (nor Wrap in Coils)") }),
    seen(4, "it holds nobody, is under half and nobody holds it: it runs (leaves, or moves off without attacking). Water and trees to climb aren't on the maps", { id: "slipsOff", run: turns((F, T, c, i) => { const s = T.start; if (share(s, i) < N.HALF && !holds(s, i).length && !heldBy(s, i).length) c(ran(T)); }) }),
    seen(5, "another python holds someone, and it could strike someone else this turn: its first Strike isn't at the other's victim", { id: "ownMeal", run: turns((F, T, c, i) => { const a = strikes(T)[0]; if (!a || holds(T.start, i).length) return; const theirs = kinUp(T.start, i).flatMap(j => holds(T.start, j)), can = open(T); if (!can.some(t => theirs.includes(t)) || !can.some(t => !theirs.includes(t))) return; c(!theirs.includes(a.t), 1 - part(can, theirs)); }) }),
    bad(0, "it holds someone, and another beside it has hurt it since its last turn: it doesn't strike that other", { id: "ignoresPain", run: turns((F, T, c, i) => { const s = T.start, h = holds(s, i), l = since(F, T).map(q => q.by).filter(t => !h.includes(t) && s.up[t] && gap(s, i, t) <= 5); if (h.length && l.length) c(!strikes(T).some(a => l.includes(a.t))); }) }),
    bad(1, "it holds someone, with two or more others standing within NEAR feet: it doesn't move and holds on", { id: "staysWrapped", run: turns((F, T, c, i) => { const s = T.start, h = holds(s, i); if (!h.length || standing(s).filter(t => !h.includes(t) && gap(s, i, t) <= N.NEAR).length < 2) return; c(!moves(T).length && !T.left && h.some(v => holds(T.end, i).includes(v) || T.end.dead[v])); }) })
  ],
  "Giant Centipede": [
    seen(0, "its first bite of the fight, with not all the heroes it could reach that turn equally near: at the nearest by walking", { id: "nearestFirst", run: (F, i, c) => { const a = firstStrike(F)(i); if (!a) return; const T = a.turn; moment = { T }; const can = open(T), d = nearestWalk(T.start, i, can), want = can.filter(t => walk(T.start, i, t) <= d + N.TIE); if (!want.length || want.length === can.length) return; c(want.includes(a.t), part(can, want)); } }),
    seen(1, "each bite after one that hit, that foe still in reach and another standing in reach too: at the one it has bitten", { id: "sameAgain", run: (F, i, c) => { const had = new Set(); for (const T of F.turns[i]) for (const a of strikes(T)) { moment = { T }; const s = a.before, r = living(s).filter(t => gap(s, i, t) <= 5), old = r.filter(t => had.has(t)); if (old.length && r.length > old.length) c(old.includes(a.t), part(r, old)); if (a.hit) had.add(a.t); } } }),
    seen(2, "", { id: "climbs", ...lacks(NO_WALLS) }),
    seen(3, "it begins its turn beside a foe who has another centipede beside it too: it doesn't move and then bite that same foe from the far side (135 degrees or more)", { id: "noFlank", run: turns((F, T, c, i) => { const s = T.start, l = standing(s).filter(t => gap(s, i, t) <= 5 && kinUp(s, i).some(j => gap(s, j, t) <= 5 && angle(s, t, i, j) < 135)); if (!l.length) return; c(!strikes(T).some(a => l.includes(a.t) && moves(T).some(m => m.at < a.at) && kinUp(a.before, i).some(j => gap(a.before, j, a.t) <= 5 && angle(a.before, a.t, i, j) >= 135))); }) }),
    seen(4, "hurt (STUNG) and nobody holding it: it runs (leaves, or moves off without attacking), ending nearer a wall or the map's edge, or beside one", { id: "bolts", run: turns((F, T, c, i) => { const s = T.start; if (share(s, i) >= N.STUNG || heldBy(s, i).length) return; c(ran(T) && (T.left || edge(T.end, i) < edge(s, i) || edge(T.end, i) <= 5)); }) }),
    bad(0, "someone fallen and someone standing are both beside it as its turn begins: its first bite is at the fallen", { id: "feeds", run: turns((F, T, c, i) => { const s = T.start, a = strikes(T)[0], f = fallen(s).filter(t => gap(s, i, t) <= 5), u = standing(s).filter(t => gap(s, i, t) <= 5); if (f.length && u.length) c(!!a && f.includes(a.t), f.length / (f.length + u.length)); }) }),
    bad(1, "the nearest has at least EASIER more AC than another no more than FURTHER feet on that it could reach too, and it bites: at the nearest", { id: "firstLeg", run: turns((F, T, c, i) => { const a = strikes(T)[0], s = T.start; if (!a) return; const can = open(T), d = nearestWalk(s, i, can), near1 = can.filter(t => walk(s, i, t) === d); if (near1.length !== 1) return; const [t] = near1; if (!can.some(o => F.cards[o].ac <= F.cards[t].ac - N.EASIER && walk(s, i, o) <= d + N.FURTHER)) return; c(a.t === t, 1 / can.length); }) })
  ],
  "Goblin Warrior": [
    seen(0, "each Strike once another goblin has attacked someone still standing this round, with others standing whom none has: at one of those attacked", { id: "pilesOn", run: eachStrike((F, T, a, c, i) => { const s = a.before, up = standing(s), hit = [...new Set(F.acts.filter(q => q.round === a.round && q.at < a.at && q.i !== i && !F.cards[q.i].role && q.k === "strike").map(q => q.t))].filter(t => up.includes(t)); if (hit.length && hit.length < up.length) c(hit.includes(a.t), part(up, hit)); }) }),
    seen(1, "", { id: "scuttles", ...lacks("Goblin Scuttle is not played") }),
    seen(2, "a turn with a Strike, fewer than two other goblins within NEAR feet of any standing hero as it begins: it only shoots", { id: "shootsWhenFew", run: turns((F, T, c, i) => { const s = T.start, l = strikes(T); if (!l.length || standing(s).some(t => kinUp(s, i).filter(j => gap(s, j, t) <= N.NEAR).length >= 2)) return; c(l.every(a => a.ranged)); }) }),
    seen(2, "two other goblins or more within NEAR feet of a standing hero it could reach this turn: it strikes hand to hand", { id: "closesWhenMany", run: turns((F, T, c, i) => { const s = T.start; if (!open(T).some(t => kinUp(s, i).filter(j => gap(s, j, t) <= N.NEAR).length >= 2)) return; c(strikes(T).some(a => !a.ranged)); }) }),
    seen(3, "", { id: "dogsFirst", ...lacks(NO_ANIMALS) }),
    seen(4, "half the goblins or more gone, and it isn't held: it runs (leaves, or moves off without attacking). \"Each their own way\" isn't counted", { id: "breaks", run: lateRun("goblins") }),
    seen(5, "", { id: "fearsHorses", ...lacks(NO_ANIMALS) }),
    bad(0, "", { id: "taunts", ...lacks("the engine has no taunt, trick or thing to break, and this creature has no Intimidation to Demoralize with") }),
    bad(1, "each round that ends with CROWD goblins or more up, one having struck: that many within NEAR feet of one hero", { id: "crowds", fight: crowd })
  ],
  "Xulgath Warrior": [
    seen(0, "each one that lived through its second turn: beside a standing foe at the end of its first or second", { id: "inBySecond", run: inMelee }),
    seen(1, "each javelin or club thrown: no foe beside it, and it hasn't been beside one yet in this fight or could reach none this turn", { id: "throwsOnTheWay", run: (F, i, c) => { let been = false; for (const T of F.turns[i]) { moment = { T }; const can = open(T).length > 0; for (const a of strikes(T)) { const beside = near(a.before)(i) <= 5; if (a.ranged) c(!beside && (!been || !can)); been ||= beside; } been ||= near(T.end)(i) <= 5; } } }),
    seen(2, "each move begun with a standing foe inside its stench, neither fleeing by a condition nor past what its nature bears (badly hurt, most others down): one is inside it still afterwards", { id: "keepsStink", run: turns((F, T, c, i) => { if (fleeing(T) || xulgathMay(F, T, i)) return; const l = moves(T); l.forEach(a => { const s = a.before; if (near(s)(i) > N.STENCH) return; const after = { ...s, x: s.x.slice(), y: s.y.slice() }; [after.x[i], after.y[i]] = a.to; c(near(after)(i) <= N.STENCH && !(T.left && a === l.at(-1))); }); }) }),
    seen(3, "its turn in round 1, a foe within two Strides or a javelin's 30 feet after one Stride and in sight: it attacks", { id: "atOnce", run: (F, i, c) => { const T = F.turns[i][0]; if (!T || T.round !== 1) return; const s = T.start; if (!open(T).length && !standing(s).some(t => sees(s, i, t) && gap(s, i, t) <= F.cards[i].speed + 30)) return; c(attacks(T).length > 0); } }),
    seen(4, "its next turn after the first of its side has died, and only that one, unless it is past what its nature bears: it attacks or moves closer", { id: "fightsOn", run: (F, i, c) => { const d = F.deaths.find(q => F.side.includes(q.i)); if (!d || d.i === i) return; const T = F.turns[i].find(t => t.at > d.at); if (T) moment = { T }; if (!T || out(T.start).length !== 1 || xulgathMay(F, T, i)) return; c(!T.left && !T.gave && (attacks(T).length > 0 || near(T.end)(i) < near(T.start)(i))); } }),
    bad(0, "", { id: "trophies", ...lacks("the engine has no such step (the nature says so itself)") }),
    bad(1, "it last struck someone now hurt who still stands and could be reached, and another with a bigger weapon (dice of the best one in hand) could be too: it strikes such a one", { id: "wantsThatSword", run: turns((F, T, c, i) => { const a = strikes(T)[0]; if (!a || T.n < 2) return; const old = F.acts.filter(q => q.i === i && q.k === "strike" && q.at < T.at).at(-1)?.t, arm = t => Math.max(0, ...F.cards[t].strikes.filter(q => q.armed && !q.ranged && (q.cost ?? 1) === 1).map(q => q.parts[0] ? q.parts[0].n * (q.parts[0].d + 1) / 2 : 0)), can = open(T); if (old === undefined || !can.includes(old) || share(T.start, old) >= N.HURT) return; const want = can.filter(t => arm(t) > arm(old)); if (want.length) c(want.includes(a.t), part(can, want)); }) })
  ],
  "Ogre Warrior": [
    seen(0, "", { id: "smallest", ...lacks(NO_SIZES) }),
    seen(1, "each one that lived through its second turn: a standing foe in its hook's reach at the end of its first or second", { id: "inBySecond", run: inMelee }),
    seen(2, "a turn in which it swings at someone on their feet: it tries to Trip", { id: "hooks", run: turns((F, T, c, i) => { const l = T.acts.filter(a => (a.k === "strike" && !a.ranged || a.k === "try" && a.what === "trip") && a.before.up[a.t] && !a.before.prone[a.t]); if (l.length) c(T.acts.some(a => a.k === "try" && a.what === "trip")); }) }),
    seen(2, "a Trip that worked, with an action left: its next act is a Strike at that one", { id: "hitsTheTripped", run: turns((F, T, c, i) => { for (const a of T.acts) if (a.k === "try" && a.what === "trip" && a.ok && spare(T, a)) { const n = next(T, a); if ((n?.before ?? T.end).up[a.t]) c(n?.k === "strike" && n.t === a.t); } }) }),
    seen(3, "each javelin thrown: it could have reached nobody hand to hand this turn, a square a friend stands in being no place to strike from", { id: "throwsOnlyFar", run: eachStrike((F, T, a, c, i) => { if (a.ranged) c(!open(T).length); }) }),
    seen(4, "a heavy blow since its last turn began, its dealer still standing and in reach this turn, others too: its next Strike is at the dealer of the last such blow", { id: "hitsBack", run: turns((F, T, c, i) => { const b = since(F, T).filter(q => q.d >= N.HEAVY * F.cards[i].hp).at(-1), a = strikes(T)[0], can = open(T); if (b && a && can.length > 1 && can.includes(b.by)) c(a.t === b.by, 1 / can.length); }) }),
    bad(0, "each Strike with someone fallen and someone standing in its reach: at the fallen", { id: "hurtsFallen", run: eachStrike((F, T, a, c, i) => { const s = a.before, r = living(s).filter(t => gap(s, i, t) <= 10), f = r.filter(t => !s.up[t]); if (!a.ranged && f.length && f.length < r.length) c(f.includes(a.t), part(r, f)); }) }),
    bad(1, "", { id: "smallNotDangerous", ...lacks(NO_SIZES) }),
    bad(2, "each round in which two ogres or more struck and two heroes or more stood: two of them began on the same one (small or not)", { id: "sameVictim", fight: (F, c) => eachRound(F, (r, by) => { if (by.length < 2 || standing(by[0].start).length < 2) return; c(new Set(by.map(b => b.t)).size < by.length); }) })
  ],
  "Hobgoblin Soldier": [
    seen(0, "each turn it ends with two others or more up within LINE feet: two of them beside it", { id: "inLine", run: turns((F, T, c, i) => { const s = T.end; if (!s.up[i] || kinUp(s, i).filter(j => gap(s, i, j) <= N.LINE).length < 2) return; c(kinUp(s, i).filter(j => gap(s, i, j) <= 5).length >= 2); }) }),
    seen(1, "each turn it ends with a standing foe beside it: it raised its shield", { id: "shieldUp", run: turns((F, T, c, i) => { if (T.end.up[i] && near(T.end)(i) <= 5) c(T.acts.some(a => a.what === "raises its shield")); }) }),
    seen(2, "each round in which two of them or more struck and two heroes or more stood: more than half of all their Strikes at one foe", { id: "oneTarget", fight: (F, c) => eachRound(F, (r, by) => { if (by.length < 2 || standing(by[0].start).length < 2) return; const all = by.flatMap(b => b.all), n = {}; for (const t of all) n[t] = (n[t] ?? 0) + 1; c(Math.max(...Object.values(n)) > N.MOST * all.length); }) }),
    seen(3, "no foe within one Stride and its sword as its turn begins, one in plain sight: it shoots", { id: "bowFirst", run: turns((F, T, c, i) => { const s = T.start, l = standing(s); if (!l.length || l.some(t => walk(s, i, t) <= F.cards[i].speed) || !l.some(t => sees(s, i, t))) return; c(strikes(T).some(a => a.ranged)); }) }),
    seen(3, "a turn it ends nearer the foe than it began, others of its side up: one of them within NEAR feet", { id: "notAlone", run: turns((F, T, c, i) => { const s = T.end; if (!s.up[i] || !kinUp(s, i).length || !moves(T).length || near(s)(i) >= near(T.start)(i)) return; c(kinUp(s, i).some(j => gap(s, i, j) <= N.NEAR)); }) }),
    seen(4, "one beside it fell since its last turn, and another who stood beside that one isn't beside it yet: it ends its turn beside such a one", { id: "closesGap", run: turns((F, T, c, i) => { const from = F.turns[i][T.n - 2]?.at ?? 0, s = T.start, l = F.deaths.filter(d => d.at > from && d.at < T.at && F.side.includes(d.i) && gap(d.was, i, d.i) <= 5).flatMap(d => kinUp(s, i).filter(j => gap(d.was, j, d.i) <= 5 && gap(s, i, j) > 5)); if (l.length && !heldBy(s, i).length) c(T.end.up[i] && l.some(j => gap(T.end, i, j) <= 5)); }) }),
    seen(5, "each Strike with someone fallen in reach of its sword and another standing: at one who stands", { id: "sparesFallen", run: hitsFallen("any"), flip: true }),
    bad(0, "a badly hurt foe who was beside it at the end of its last turn is up and more than 5 feet off: it doesn't go up to that one", { id: "letsLimp", run: turns((F, T, c, i) => { const was = F.turns[i][T.n - 2]?.end, s = T.start; if (!was) return; const l = standing(s).filter(t => share(s, t) < N.BADLY && gap(was, i, t) <= 5 && gap(s, i, t) > 5); if (l.length) c(!moves(T).length || !l.some(t => gap(T.end, i, t) <= 5)); }) }),
    bad(1, "", { id: "packedUnderFire", ...lacks("nothing in the record says that a fire spell is \"plainly coming\"") })
  ],
  "Boggard Swampseer": [
    seen(0, "each one that lived through its second turn: Terrifying Croak or Fear in its first or second", { id: "frightensFirst", run: (F, i, c) => { const T = F.turns[i]; if (T.length >= N.SECOND && (T[1].end.up[i] || T[1].left)) c(T.slice(0, N.SECOND).some(t => t.acts.some(a => /^(Terrifying Croak|Fear)$/.test(a.w)))); } }),
    seen(1, "each Destructive Croak with a standing foe in it: one of those is frightened already", { id: "thenTheCroak", run: turns((F, T, c, i) => { for (const a of T.acts) if (a.w === "Destructive Croak") { const l = standing(a.before).filter(t => gap(a.before, i, t) <= N.CROAK); if (l.length) c(l.some(t => a.before.scared[t] > 0)); } }) }),
    seen(2, "only for one that lived WITHIN turns from the moment it is surely back (BACK rounds after a Destructive Croak), a foe having stood within a Stride of it: used again by then (WITHIN). When it really came back isn't in the record", { id: "again", run: (F, i, c) => { const uses = F.turns[i].filter(t => t.acts.some(a => a.w === "Destructive Croak")); for (const u of uses) { const l = F.turns[i].filter(t => t.round > u.round && t.round <= u.round + N.BACK + N.WITHIN - 1), late = l.filter(t => t.round >= u.round + N.BACK); if (late.length === N.WITHIN && late.some(t => near(t.start)(i) <= N.CROAK + F.cards[i].speed)) c(l.some(t => uses.includes(t))); } } }),
    seen(3, "each turn it ends with another of its side up: one of them is nearer a standing foe than it is", { id: "behind", run: turns((F, T, c, i) => { const s = T.end, l = kinUp(s, i); if (s.up[i] && l.length && standing(s).length) c(l.some(j => near(s)(j) < near(s)(i))); }) }),
    seen(4, "each Staff Strike: its target was close (CLOSE) as its turn began. The tongue isn't played", { id: "staffLast", run: eachStrike((F, T, a, c, i) => { if (a.w === "Staff") c(gap(T.start, i, a.t) <= N.CLOSE); }) }),
    bad(0, "nobody beside it as its turn begins, and hurt since its last: it goes up to a foe (one stands beside it when it croaks, strikes or ends)", { id: "walksUp", run: turns((F, T, c, i) => { if (near(T.start)(i) <= 5 || heldBy(T.start, i).length || !since(F, T).length) return; c(moves(T).length > 0 && [T.end, ...attacks(T).map(a => a.before)].some(s => near(s)(i) <= 5)); }) }),
    bad(1, "a foe and a friend who is no boggard both within the great croak as its turn begins, and it hasn't croaked for BACK rounds: it croaks", { id: "croaksOverFriends", run: turns((F, T, c, i) => { const s = T.start; if (near(s)(i) > N.CROAK || !kinUp(s, i).some(j => !F.cards[j].traits.includes("boggard") && gap(s, i, j) <= N.CROAK) || F.turns[i].some(t => t.n < T.n && t.round > T.round - N.BACK && t.acts.some(a => a.w === "Destructive Croak"))) return; c(T.acts.some(a => a.w === "Destructive Croak")); }) }),
    bad(2, "each Fear or Demoralize after somebody who still stands has shrugged one off, others standing too: at such a one", { id: "mustCower", run: turns((F, T, c, i) => { for (const a of T.acts) { if (!(a.k === "scare" || a.w === "Fear")) continue; const up = standing(a.before), l = up.filter(t => F.shrugged.some(q => q.i === i && q.t === t && q.at < a.at)); if (l.length && l.length < up.length) c((a.ts ?? [a.t]).some(t => l.includes(t)), part(up, l)); } }) })
  ]
};
/* the four that should run, counted once more where there is somewhere to run to */
for (const [name, id] of [["Dire Wolf", "runs"], ["Python", "slipsOff"], ["Giant Centipede", "bolts"], ["Goblin Warrior", "breaks"]]) { const l = ITEMS[name], k = l.findIndex(q => q.id === id); l.splice(k + 1, 0, { ...l[k], id: `${id}+exit`, how: `the same, only in fights with a way out that isn't behind the heroes alone`, run: wayOut(l[k].run) }); }
/** What its nature says it never does: { what, run }, c(true) for each violation. Beside every one: how often it could have. */
const fell = (id = "strikesFallen") => ({ id, what: "strikes someone fallen while another stands (the natures' last section: \"the fallen are usually left alone\", and it isn't one of the exceptions)", run: hitsFallen("any") }), early = (what, may) => ({ id: "goesEarly", what, run: gaveUp(may) });
const quits = [{ id: "flees", what: "leaves the fight", run: (F, i, c) => { if (F.turns[i].length) c(F.turns[i].some(t => t.left)); } }, { id: "yields", what: "yields", run: (F, i, c) => { if (F.turns[i].length) c(F.turns[i].some(t => t.gave)); } }];
export const NEVER = {
  "Zombie Shambler": [...quits, { id: "idles", what: "does nothing in a turn though it sees a living foe it could walk to", run: turns((F, T, c, i) => { const s = T.start; if (living(s).some(t => sees(s, i, t) && walk(s, i, t, 5, true) < Infinity) && !heldBy(s, i).length) c(!T.acts.length); }) }, { id: "bitesFree", what: "uses its jaws on someone standing it doesn't hold (\"its jaws only work on a creature it has grabbed\"; the fallen it may feed on)", run: eachStrike((F, T, a, c, i) => { if (a.w === "Jaws" && a.before.up[a.t]) c(!holds(a.before, i).includes(a.t)); }) }, { id: "dropsItsMeal", what: "strikes someone else, or moves off, while it holds someone alive", run: turns((F, T, c, i) => { const h = holds(T.start, i).filter(v => !T.start.dead[v]); if (h.length) c(T.acts.some(a => (a.k === "strike" && !h.includes(a.t) || a.k === "move") && holds(a.before, i).length > 0)); }) }],
  "Skeleton Guard": [...quits, { id: "leavesPost", what: "ends a turn outside the guarded place", run: turns((F, T, c, i) => { if (F.posts[i] && (T.end.up[i] || T.left)) c(T.left || !inPost(F, i, T.end)); }) }, { id: "strikesFallen", what: "strikes someone fallen while another stands inside the place", run: hitsFallen("post") }],
  "Dire Wolf": [fell(), early("leaves or yields while neither badly hurt nor half the pack gone, and no other wolf has left (\"they leave together\")", (F, T, i) => badly(F, T, i) || halfGone(F, T) || T.start.away.some((v, j) => v && F.side.includes(j)) || F.side.length === 1 && share(T.start, i) < 1)],
  "Python": [fell(), { id: "secondVictim", what: "strikes another while it holds someone", run: eachStrike((F, T, a, c, i) => { const h = holds(a.before, i); if (h.length) c(!h.includes(a.t)); }) }, early("leaves or yields while not badly hurt and never having lost a victim it held", (F, T, i) => badly(F, T, i) || F.turns[i].some(t => t.n <= T.n && holds(t.end, i).length))],
  "Giant Centipede": [early("leaves or yields while not badly hurt", badly), { id: "setsFlank", what: "steps round a foe to flank with another centipede", run: (F, i, c) => ITEMS["Giant Centipede"].find(q => q.id === "noFlank").run(F, i, v => c(!v)) }],
  "Goblin Warrior": [fell(), early("leaves or yields with fewer than half of its band gone (alone it may)", (F, T) => F.side.length === 1 || halfGone(F, T))],
  "Xulgath Warrior": [early("leaves or yields unless badly hurt with most of the others down (alone: badly hurt)", xulgathMay), { id: "leavesStink", what: "moves out of stench distance by choice", run: (F, i, c) => ITEMS["Xulgath Warrior"].find(q => q.id === "keepsStink").run(F, i, v => c(!v)) }],
  "Ogre Warrior": [early("leaves or yields while not badly hurt, its boss (the highest in level of its side, or with --bands whoever led it), if it had one, not having fallen", (F, T, i) => badly(F, T, i) || bossGone(F, T, i) || F.beheaded[i] < T.at), { id: "javelinInReach", what: "throws a javelin with a foe already in its hook's reach", run: eachStrike((F, T, a, c, i) => { if (near(a.before)(i) <= 10) c(a.ranged); }) }],
  "Hobgoblin Soldier": [fell(), early("leaves or yields while not badly hurt and no order to fall back given, by another or by itself as leader (--bands)", (F, T, i) => badly(F, T, i) || F.called[i] < T.over), { id: "chases", what: "goes after a badly hurt foe who has got away from beside it, others of its line being up", run: (F, i, c) => { if (F.side.length > 1) ITEMS["Hobgoblin Soldier"].find(q => q.id === "letsLimp").run(F, i, v => c(!v)); } }],
  "Boggard Swampseer": [fell(), early("leaves or yields with fewer than half its side gone (alone it may)", (F, T) => F.side.length === 1 || halfGone(F, T))]
};

/** Which of the three-valued numbers each item reads (the tests hold this against what is really read). */
export const USES = {
  "Zombie Shambler": { shortest: ["SLACK"], ownWay: ["TIE"] },
  "Skeleton Guard": { letsGo: ["BADLY"] },
  "Dire Wolf": { weakFirst: ["HURT", "APART"], sides: ["SIDES"], runs: ["BADLY", "DOWN"], "runs+exit": ["BADLY", "DOWN"], bunches: ["CROWD", "NEAR"], "never goesEarly": ["BADLY", "DOWN"] },
  "Python": { loneFirst: ["APART"], onHeld: ["MOST"], staysWrapped: ["NEAR"], "never goesEarly": ["BADLY"] },
  "Giant Centipede": { nearestFirst: ["TIE"], bolts: ["STUNG"], "bolts+exit": ["STUNG"], firstLeg: ["FURTHER", "EASIER"], "never goesEarly": ["BADLY"] },
  "Goblin Warrior": { shootsWhenFew: ["NEAR"], closesWhenMany: ["NEAR"], breaks: ["DOWN"], "breaks+exit": ["DOWN"], crowds: ["CROWD", "NEAR"], "never goesEarly": ["DOWN"] },
  "Xulgath Warrior": { keepsStink: ["BADLY", "MOST"], fightsOn: ["BADLY", "MOST"], wantsThatSword: ["HURT"], "never goesEarly": ["BADLY", "MOST"], "never leavesStink": ["BADLY", "MOST"] },
  "Ogre Warrior": { hitsBack: ["HEAVY"], "never goesEarly": ["BADLY"] },
  "Hobgoblin Soldier": { inLine: ["LINE"], oneTarget: ["MOST"], notAlone: ["NEAR"], letsLimp: ["BADLY"], "never goesEarly": ["BADLY"], "never chases": ["BADLY"] },
  "Boggard Swampseer": { again: ["WITHIN"], staffLast: ["CLOSE"], "never goesEarly": ["DOWN"] }
};
/** Items counted once more under the old reading, to show what the new one changed. */
export const OLD = { "Dire Wolf": { runs: ["YIELDED"], "never goesEarly": ["YIELDED"] }, "Goblin Warrior": { breaks: ["YIELDED"], "never goesEarly": ["YIELDED"] }, "Xulgath Warrior": { "never goesEarly": ["YIELDED"] }, "Ogre Warrior": { throwsOnlyFar: ["ROOM"] }, "Boggard Swampseer": { "never goesEarly": ["YIELDED"] } };
/** Where a named mistake (--mistakes) or an order to fall back (--bands) pulls against an item. Such a mistake is allowed behaviour, set off by something the creature saw; so the item is counted a second time without the moments in which one of these showed, and neither count is called a fault. The mistakes' names are those the record prints. */
const GOES_AFTER = ["tunnel vision", "overreach", "chasing"], CALLED = "called back";
export const CONFLICTS = {
  "Dire Wolf": { weakFirst: GOES_AFTER, onePrey: GOES_AFTER, sides: ["bunching up"], dragsDown: GOES_AFTER, runs: GOES_AFTER, "runs+exit": GOES_AFTER, wontLetGo: GOES_AFTER, "never strikesFallen": ["cruelty"] },
  "Python": { loneFirst: GOES_AFTER, onHeld: GOES_AFTER, slipsOff: GOES_AFTER, "slipsOff+exit": GOES_AFTER, ownMeal: ["bunching up", ...GOES_AFTER], ignoresPain: ["tunnel vision"], staysWrapped: GOES_AFTER, "never secondVictim": GOES_AFTER, "never strikesFallen": ["cruelty"] },
  "Giant Centipede": { nearestFirst: GOES_AFTER, sameAgain: GOES_AFTER, bolts: GOES_AFTER, "bolts+exit": GOES_AFTER, firstLeg: GOES_AFTER },
  "Goblin Warrior": { pilesOn: GOES_AFTER, shootsWhenFew: GOES_AFTER, breaks: GOES_AFTER, "breaks+exit": GOES_AFTER, "never strikesFallen": ["cruelty"], "never goesEarly": [CALLED] },
  "Xulgath Warrior": { keepsStink: ["chasing", CALLED], wantsThatSword: GOES_AFTER, fightsOn: [CALLED], "never goesEarly": [CALLED], "never leavesStink": ["chasing", CALLED] },
  "Ogre Warrior": { hitsTheTripped: [...GOES_AFTER, "cruelty"], hitsBack: ["overreach", "chasing", "cruelty", "bunching up"], "never goesEarly": [CALLED] },
  "Hobgoblin Soldier": { inLine: GOES_AFTER, oneTarget: GOES_AFTER, bowFirst: GOES_AFTER, notAlone: GOES_AFTER, closesGap: GOES_AFTER, sparesFallen: ["cruelty"], letsLimp: GOES_AFTER, "never strikesFallen": ["cruelty"], "never chases": GOES_AFTER },
  "Boggard Swampseer": { thenTheCroak: ["pride", "the wrong save"], behind: ["pride", "tunnel vision", "overreach", "chasing"], "never strikesFallen": ["cruelty"] }
};
const slipped = (T, l) => T.slips.some(m => l.includes(m)) || l.includes(CALLED) && T.start.F.called[T.i] < T.over;
const excused = l => !!moment && (moment.T ? slipped(moment.T, l) : moment.F.all.some(T => T.round === moment.round && !moment.F.cards[T.i].role && slipped(T, l)));

/* ============================ counting ============================ */
const KEEP = 5, SUMS = ["n", "k", "blind", "blindN", "nn", "nk", "kk"], blank = () => ({ n: 0, k: 0, blind: 0, blindN: 0, nn: 0, nk: 0, kk: 0, yes: [], no: [] });
/* every item and every NEVER of a creature, by the key its counts go under */
const listOf = name => [...ITEMS[name].filter(q => !q.lacks).map(q => ({ key: q.id, q })), ...NEVER[name].map(q => ({ key: `never ${q.id}`, q }))];
/** The readings an item is counted under besides the middle one: [what is added to its key, the numbers that differ]. */
const readings = (name, key) => [...(USES[name][key] ?? []).flatMap(k => [0, 2].map(v => [`|${k}=${v}`, { [k]: NUMBERS[k][0][v] }])), ...(OLD[name]?.[key] ?? []).map(k => [`|${k}=old`, { [k]: 0 }])];
/** Counts one fight into `sums` ({ "item id" or "never id": row }; "id|BADLY=0" and "id|BADLY=2": at the low and the high value of that number; "...|less": without the moments a named mistake explains). A row keeps the sums of n², nk and k² by fight, for what happens in one fight hangs together. */
export function count(name, F, sums, seed = 0) {
  const mine = F.side.filter(i => F.cards[i].name === name);
  const put = (key, calls) => { const r = sums[key] ??= blank(); let n = 0, k = 0; for (const [s, blind] of calls) { n++; if (s) k++; if (blind !== null) { r.blind += blind; r.blindN++; } const l = s ? r.yes : r.no; if (l.length < KEEP && l.at(-1) !== seed) l.push(seed); } r.n += n; r.k += k; r.nn += n * n; r.nk += n * k; r.kk += k * k; };
  for (const { key, q } of listOf(name)) { const pulls = CONFLICTS[name]?.[key], get = () => { const calls = [], c = (v, blind = null) => calls.push([q.flip ? !v : !!v, blind, !!pulls && excused(pulls)]); moment = null; if (q.fight) q.fight(F, c); else for (const i of mine) { moment = null; q.run(F, i, c); } return calls; }, store = (k, calls) => { put(k, calls); if (pulls) put(`${k}|less`, calls.filter(a => !a[2])); };
    asked.clear(); const base = get(), read = new Set(asked); store(key, base);
    for (const [tag, numbers] of readings(name, key)) { let calls = base; if (Object.keys(numbers).some(k => read.has(k))) { over = numbers; calls = get(); over = {}; } store(key + tag, calls); } }
  return sums;
}
/** For the tests: which three-valued numbers an item reads in a fight, at any of its readings. */
export function numbersRead(name, key, F) { const { q } = listOf(name).find(l => l.key === key), all = new Set(); for (const [, numbers] of [["", {}], ...readings(name, key)]) { asked.clear(); over = numbers; if (q.fight) q.fight(F, () => {}); else for (const i of F.side.filter(j => F.cards[j].name === name)) q.run(F, i, () => {}); over = {}; for (const k of asked) if (SPANS.includes(k)) all.add(k); } return [...all]; }
export function addUp(a, b) { for (const [id, r] of Object.entries(b)) { const s = a[id] ??= blank(); for (const k of SUMS) s[k] += r[k]; for (const k of ["yes", "no"]) s[k] = [...s[k], ...r[k]].sort((p, q) => p - q).slice(0, KEEP); } return a; }

/* ============================ fights made for it ============================
   run.mjs can't choose who fights, so the line-ups are made here, by lineup.mjs's own hands (map, places, number of heroes, budget, setting), out of a pool of one creature.
   The pool's price is set low so that every budget buys at least one; a dear creature may so go over the budget by less than its own price.
   TWO FAMILIES, so that a row isn't the child of one kind of line-up. A: the first one, one kind of creature, at the party level that suits it. B (fightB): other party levels, two or three heroes against one creature alone, more of the creature than the budget would buy, one other kind among them that keeps its company, and never on open ground (rooms, woods, a pass or a hedge). */
/** Whom it fights beside, in the company "kin". The swampseer's nature asks for warriors, and for a friend who is no boggard: every second fight has goblins in it too. */
const BESIDE = { "Boggard Swampseer": seed => seed % 2 ? ["Boggard Warrior"] : ["Boggard Warrior", "Goblin Warrior"] };
const LEVELS_FOR = { alone: { "-1": [1], 1: [1], 3: [1, 3] }, kin: { "-1": [1], 1: [1, 3], 3: [3, 5] } };
export const COMPANIES = ["alone", "kin"], FAMILIES = ["A", "B"];
/** Family B. beside: who keeps its company, and why that is likely. party: the heroes' level (alone, kin); a level -1 creature alone keeps level 1, for above it it would be dead before its first turn. many: how many of the creature itself, least and most. */
export const B = {
  "Zombie Shambler": { beside: ["Plague Zombie"], why: "the same dead, further gone", party: { alone: [1], kin: [3] }, many: [4, 7] },
  "Skeleton Guard": { beside: ["Skeletal Champion"], why: "the one thinking skeleton among the guards", party: { alone: [1], kin: [3] }, many: [4, 7] },
  "Dire Wolf": { beside: ["Wolf"], why: "smaller wolves run with it", party: { alone: [5], kin: [1, 5] }, many: [2, 5] },
  "Python": { beside: ["Zyss Serpentfolk"], why: "serpentfolk keep snakes", party: { alone: [3], kin: [5] }, many: [2, 5] },
  "Giant Centipede": { beside: ["Mitflit"], why: "its nature names mitflits as its keepers", party: { alone: [1], kin: [3] }, many: [4, 7] },
  "Goblin Warrior": { beside: ["Goblin Commando"], why: "its nature names a commando as its leader", party: { alone: [1], kin: [3] }, many: [4, 7] },
  "Xulgath Warrior": { beside: ["Xulgath Leader"], why: "the cruel leader of its nature", party: { alone: [3], kin: [5] }, many: [3, 6] },
  "Ogre Warrior": { beside: ["Ogre Glutton"], why: "bigger kin, and so their boss", party: { alone: [5], kin: [1, 5] }, many: [2, 4] },
  "Hobgoblin Soldier": { beside: ["Hobgoblin Archer"], why: "bows behind the line", party: { alone: [3], kin: [5] }, many: [3, 6] },
  "Boggard Swampseer": { beside: ["Boggard Scout", "Giant Viper"], why: "scouts of its village; in every second fight vipers too, friends who are no boggards", party: { alone: [5], kin: [1, 5] }, many: [1, 2] }
};
let lib = null;
async function load() {
  if (lib) return lib; const [cards, line, engine, brains, intent, packet, plan, table] = await Promise.all(["cards", "lineup", "engine", "brains", "intent", "packet", "plan", "hero.table"].map(f => import(`./${f}.mjs`)));
  const all = cards.loadCards(), heroes = {}; return lib = { all, line, engine, brains, intent, packet, plan, table, heroesOf: (kind, l) => heroes[kind + l] ??= cards.heroCards(kind, l) };
}
/** The fight of a seed: this creature alone or with its own kind; null when the budget bought only one for "kin". */
export function fightOf(L, name, company, seed, sharp = false) {
  const k = L.all.findIndex(c => c.name === name), levels = LEVELS_FOR[company][L.all[k].level], level = levels[seed % levels.length], beside = company === "kin" && BESIDE[name] ? BESIDE[name](seed).map(b => L.all.findIndex(c => c.name === b)) : [k];
  const pool = { level, by: new Map([[20, [beside[0]]]]), prices: [20], cheapest: 20 }, set = L.line.lineup(seed, L.all, pool, L.heroesOf(sharp ? "sharp" : "ordinary", level), pool), heroes = set.cards.filter(c => c.role).length;
  if (company === "alone") for (const key of ["cards", "at", "index"]) set[key].length = heroes + 1; else if (set.cards.length < heroes + 2) return null;
  set.cards.forEach((c, i) => { if (i < heroes) return; const q = i === heroes ? k : beside[(i - heroes - 1) % beside.length]; set.cards[i] = L.all[q]; set.index[i] = q; });
  return L.line.withSetting(set, L.line.ALL_ON);
}
/* dice of family B's own, from the seed */
const dice = seed => { let a = (seed * 2654435761 + 0x5eed) >>> 0; return n => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n; }; };
/** Family B's fight of a seed; null when it falls on open ground, or has no room for them all. */
export function fightB(L, name, company, seed, sharp = false) {
  const f = B[name], find = n => L.all.findIndex(c => c.name === n), roll = dice(seed), levels = f.party[company], level = levels[roll(levels.length)], k = find(name), kin = company === "kin", besides = kin ? (f.beside.length > 1 && roll(2) ? f.beside : f.beside.slice(0, 1)).map(find) : [];
  const big = [k, ...besides].reduce((a, b) => L.all[b].side > L.all[a].side ? b : a), pool = { level, by: new Map([[20, [big]]]), prices: [20], cheapest: 20 }, set = L.line.lineup(seed, L.all, pool, L.heroesOf(sharp ? "sharp" : "ordinary", level), pool); let heroes = set.cards.filter(c => c.role).length; if (set.map.kind === "open") return null;
  if (!kin) { const keep = Math.min(heroes, 2 + roll(2)), from = roll(heroes), who = Array.from({ length: keep }, (_, q) => (from + q) % heroes).sort((a, b) => a - b); for (const key of ["cards", "at", "index"]) set[key] = [...who.map(h => set[key][h]), set[key][heroes]]; heroes = keep; }
  else { const n = f.many[0] + roll(f.many[1] - f.many[0] + 1), extra = name === "Boggard Swampseer" ? 3 + roll(3) : 1 + roll(2), want = heroes + n + extra; for (const key of ["cards", "at", "index"]) set[key].length = Math.min(set[key].length, want);
    const [x0, y0, x1, y1] = set.map.monsters, m = L.all[big].side, taken = (x, y) => set.at.some(([a, b], i) => { const o = i < heroes ? 1 : m; return x < a + o && a < x + m && y < b + o && b < y + m; }), open = (x, y) => { for (let v = 0; v < m; v++) for (let u = 0; u < m; u++) if (x + u >= W || y + v >= H || set.map.cells[(y + v) * W + x + u] !== OPEN) return false; return true; };
    while (set.cards.length < want) { const free = []; for (let y = y0; y + m - 1 <= y1; y++) for (let x = x0; x + m - 1 <= x1; x++) if (open(x, y) && !taken(x, y)) free.push([x, y]); if (!free.length) return null; set.at.push(free[roll(free.length)]); set.cards.push(L.all[big]); set.index.push(big); }
    for (let q = 0; q < n + extra; q++) { const c = q < n ? k : besides[(q - n) % besides.length]; set.cards[heroes + q] = L.all[c]; set.index[heroes + q] = c; } }
  if (!kin) { set.cards[heroes] = L.all[k]; set.index[heroes] = k; } const done = L.line.withSetting(set, L.line.ALL_ON); return done.map.kind === "open" ? null : done;
}
/** Plays it and gives back the tape. natures, mistakes, bands: as run.mjs passes them for --natures, --mistakes and --bands; --packet --settings all always. */
export function tapeOf(L, set0, { natures, mistakes = false, bands = false, partyPlan = false, rounds }) {
  const set = natures ? L.intent.natured(set0) : set0, knows = L.packet.knowing(L.brains.think, { natures, mistakes, bands }), tape = []; if (partyPlan) L.plan.useParty(L.table.heroTable(null));
  L.engine.playFight(set, { think: knows.think, memory: knows.memory, party: partyPlan ? L.plan.talk : null, ...(rounds ? { rounds } : {}), rec: { push: t => tape.push(t) }, log: { begin() {}, over() {}, note: (k, a, b, c) => { if (k !== E.D20 && k !== E.INTENT) tape.push([k, a, b, c]); } } });
  if (partyPlan) L.plan.useParty(null); return { set, tape };
}
/** The posts the same fight has with natures on: the switched-off fight is measured against the same places. A guard names its post on its first turn, so one round is enough for all but late sleepers. */
function postsOf(L, set0, o) { const posts = {}; for (const e of tapeOf(L, set0, { ...o, natures: true, rounds: 3 }).tape) if (typeof e !== "string" && e[0] === E.POST) posts[e[1]] = [e[2], e[3]]; return posts; }
const SLICE = 250, STRIDE = 5000;   /* a slice of fights takes its seeds from a stretch of its own, so the sums don't hang on how many processes share the work */
async function playSlice({ name, company, family, mode, from, n, sharp, partyPlan }) {
  const L = await load(), sums = {}, on = MODES[mode], make = family === "B" ? fightB : fightOf; let done = 0, sides = 0, rounds = 0;
  for (let seed = from, tries = 0; done < n; seed++) { if (++tries > STRIDE) throw new Error(`${name}, ${company}, ${family}: too few fights in a stretch of seeds`); const set0 = make(L, name, company, seed, sharp); if (!set0) continue; done++; const posts = name === "Skeleton Guard" && !on.natures ? postsOf(L, set0, { partyPlan }) : {}, { set, tape } = tapeOf(L, set0, { ...on, partyPlan }), F = readFight(set, tape, posts); sides += F.side.length; rounds += F.rounds.length - 1; count(name, F, sums, seed); }
  return { sums, fights: done, sides, rounds };
}
/** What is switched on: off; natures; natures and mistakes; natures, mistakes and bands. */
export const MODES = { off: { natures: false }, natures: { natures: true }, mistakes: { natures: true, mistakes: true }, bands: { natures: true, mistakes: true, bands: true } };
/* the runs of a cell: [mode, how far its seeds are from the family's first]; a and b are off on other seeds, for the luck. Family B has seeds nobody has looked at */
const RUNS = { off: ["off", 0], a: ["off", 1000000], b: ["off", 2000000], natures: ["natures", 0], mistakes: ["mistakes", 0], bands: ["bands", 0] }, FAR = { A: 0, B: 50000000 };

/* ============================ words ============================ */
const NAT = JSON.parse(readFileSync(new URL("./natures/first-ten.json", import.meta.url), "utf8")).creatures;
export const textOf = (name, [list, k]) => { const t = NAT.find(c => c.name === name)[list][k]; return typeof t === "string" ? t : t?.what ?? t?.text ?? t?.sign ?? Object.values(t ?? {})[0]; };
export const itemsIn = name => { const c = NAT.find(q => q.name === name); return { seen: c.seen.length, playsBadly: c.playsBadly.length }; };
export const TEN = NAT.map(c => c.name);
const rate = r => r?.n ? r.k / r.n : null, pc = v => v === null || v === undefined ? "none" : `${(100 * v).toFixed(1)}%`;
/* the variance of a rate: by fights, since what happens in one fight hangs together, and never less than that of so many separate chances */
const spreadOf = r => { const p = (r.k + 1) / (r.n + 2), q = r.k / r.n, alone = p * (1 - p) / r.n; return r.nn === undefined ? alone : Math.max(alone, (r.kk - 2 * q * r.nk + q * q * r.nn) / (r.n * r.n)); };
/** What counts as luck: the widest gap among the switched-off runs, and never less than two standard errors of the difference between the two runs compared (mine: three runs can agree by accident). off: the first switched-off run, when neither of the two compared is it. */
export function luckOf(from, to, others, off = from) { const l = [off, ...others].map(rate).filter(v => v !== null), gapOf = l.length > 1 ? Math.max(...l) - Math.min(...l) : off === from ? 1 : 0; return Math.min(1, Math.max(gapOf, from?.n && to?.n ? 2 * Math.sqrt(spreadOf(from) + spreadOf(to)) : 1)); }
/** "better", "worse", "same" (inside the luck) or, where one of the two never had the chance, which. never: a rate of violations, so less is better. "Better" means nearer to the nature's words, also for the items it plays badly by. */
export function verdict(from, to, others, never = false, off = from) { const a = rate(from), b = rate(to); if (b === null) return a === null ? "never asked" : "no longer asked"; if (a === null) return "asked only with it on"; const d = never ? a - b : b - a; return Math.abs(d) <= luckOf(from, to, others, off) ? "same" : d > 0 ? "better" : "worse"; }
/** One family's word on an item, out of its verdicts at every reading ("rare": too few chances): robust only if all are the same. */
export function agree(list) { const l = [...new Set(list.filter(v => v !== "rare"))]; return l.length > 1 ? { kind: "depends" } : !l.length ? { kind: "rare" } : list.includes("rare") ? { kind: "thin", v: l[0] } : { kind: "robust", v: l[0] }; }
/** Both families together. thin (agreeing, but too rare at one end of a span) is no robust word. */
export function together(a, b) {
  if (a.kind === "depends" || b.kind === "depends") return "depends on the threshold";
  if (a.kind === "robust" && b.kind === "robust") return a.v === b.v ? `robust ${a.v}` : `family: ${a.v} in A, ${b.v} in B`;
  if (a.kind === "robust" || b.kind === "robust") { const [x, y, f, g] = a.kind === "robust" ? [a, b, "A", "B"] : [b, a, "B", "A"]; return `one family: ${x.v} in ${f}, too rare in ${g}${y.v && y.v !== x.v ? ` (there ${y.v})` : ""}`; }
  return "too rare";
}
/* NEVERs that are another item turned round: shown, not counted twice */
const MIRROR = { "Skeleton Guard": ["never flees", "never yields", "never leavesPost", "never strikesFallen"], "Giant Centipede": ["never setsFlank"], "Xulgath Warrior": ["never leavesStink"], "Hobgoblin Soldier": ["never strikesFallen", "never chases"] };
export const PAIRS = { natures: ["off", "natures"], mistakes: ["natures", "mistakes"], bands: ["mistakes", "bands"] };
/** Every row's word for every pair of runs: [{ name, company, key, mirror, natures|mistakes|bands: { A, B, all, less } }]; A and B: { kind, v, by: { "": verdict, "BADLY": [low, middle, high] } }. */
export function judge(got) {
  const rows = [];
  for (const [name, companies] of Object.entries(got)) for (const company of COMPANIES) for (const { key } of listOf(name)) { const row = { name, company, key, mirror: !!MIRROR[name]?.includes(key) };
    for (const [pair, [from, to]] of Object.entries(PAIRS)) { const word = less => { const res = {};
        for (const f of FAMILIES) { const g = companies[company][f], at = (run, k) => g[run].sums[k + less] ?? blank(), one = tag => { const k = key + tag, x = at(from, k), y = at(to, k); return Math.min(x.n, y.n) < N.ENOUGH ? "rare" : verdict(x, y, [at("a", k), at("b", k)], key.startsWith("never "), at("off", k)) }, by = { "": one("") }; for (const u of USES[name][key] ?? []) by[u] = [one(`|${u}=0`), by[""], one(`|${u}=2`)]; const old = Object.fromEntries((OLD[name]?.[key] ?? []).map(u => [u, one(`|${u}=old`)])); res[f] = { ...agree(Object.values(by).flat()), by, old }; }
        return { ...res, all: together(res.A, res.B) }; };
      row[pair] = word(""); if (CONFLICTS[name]?.[key]) row[pair].less = word("|less"); }
    rows.push(row); }
  return rows;
}
const labelOf = k => k.replace(/^never /, "NEVER "), short = v => ({ better: "+", worse: "-", same: "=", rare: "?" })[v] ?? v, show = r => `${short(r.by[""])}${Object.entries(r.by).filter(([k]) => k).map(([k, l]) => ` ${k} ${l.map(short).join("")}`).join("")}`;
function words(name, by, rows) {
  const out = [`\n## ${name}`];
  for (const company of COMPANIES) { const say = { A: company === "alone" ? "alone" : BESIDE[name] ? "one, with boggard warriors (in every second fight goblins too)" : "with its own kind", B: company === "alone" ? "alone against two or three heroes" : `with ${B[name].beside.join(" or ")} (${B[name].why})` };
    out.push(""); for (const f of FAMILIES) { const g = by[company][f]; out.push(`${company}, family ${f}: ${say[f]}; ${g.off.fights} fights a run, ${(g.off.sides / g.off.fights).toFixed(1)} on its side, rounds ${["off", "natures", "mistakes", "bands"].map(r => (g[r].rounds / g[r].fights).toFixed(1)).join(", ")}`); }
    out.push("  item                fam  chances off/nat     off natures mistakes  bands    luck   blind  natures/off  mistakes  bands");
    for (const row of rows.filter(r => r.name === name && r.company === company)) { for (const f of FAMILIES) { const g = by[company][f], at = (r, tag = "") => g[r].sums[row.key + tag] ?? blank(), o = at("off"), w = at("natures");
        out.push(`  ${(f === "A" ? labelOf(row.key) : "").padEnd(20)} ${f} ${`${o.n}/${w.n}`.padStart(16)} ${["off", "natures", "mistakes", "bands"].map(r => pc(rate(at(r))).padStart(7)).join(" ")} ${pc(luckOf(o, w, [at("a"), at("b")])).padStart(7)} ${(w.blindN ? pc(w.blind / w.blindN) : "").padStart(7)}  ${Object.keys(PAIRS).map(p => show(row[p][f])).join("  |  ")}`);
        for (const u of USES[name][row.key] ?? []) out.push(`      ${u} ${[0, 1, 2].map(v => { const tag = v === 1 ? "" : `|${u}=${v}`; return `${+NUMBERS[u][0][v].toFixed(2)}: ${at("off", tag).n}/${at("natures", tag).n} ${pc(rate(at("off", tag)))} ${pc(rate(at("natures", tag)))}`; }).join(";  ")}`);
        for (const u of OLD[name]?.[row.key] ?? []) out.push(`      old reading (${u} 0): ${at("off", `|${u}=old`).n}/${at("natures", `|${u}=old`).n} ${pc(rate(at("off", `|${u}=old`)))} ${pc(rate(at("natures", `|${u}=old`)))} ${short(row.natures[f].old[u])}`);
        if (CONFLICTS[name]?.[row.key]) { const l = r => at(r, "|less"); if (["mistakes", "bands"].some(r => l(r).n !== at(r).n)) out.push(`      without ${CONFLICTS[name][row.key].join(", ")}: mistakes ${pc(rate(l("mistakes")))} of ${l("mistakes").n} (all ${at("mistakes").n}), bands ${pc(rate(l("bands")))} of ${l("bands").n} (all ${at("bands").n})  ${show(row.mistakes.less[f])}  |  ${show(row.bands.less[f])}`); } }
      out.push(`      => natures: ${row.natures.all}; mistakes: ${row.mistakes.all}${row.mistakes.less && row.mistakes.less.all !== row.mistakes.all ? ` (without those moments: ${row.mistakes.less.all})` : ""}; bands: ${row.bands.all}${row.bands.less && row.bands.less.all !== row.bands.all ? ` (without: ${row.bands.less.all})` : ""}${row.mirror ? "   [another item turned round]" : ""}`); } }
  out.push("\n  In words"); for (const q of ITEMS[name]) out.push(`  ${q.id} [${q.from[0] === "seen" ? "see" : "badly"} ${q.from[1] + 1}] "${textOf(name, q.from)}"${q.lacks ? ` CAN'T BE COUNTED: ${q.lacks}.` : ` = ${q.how}.`}`); for (const q of NEVER[name]) out.push(`  NEVER ${q.id} = ${q.what}.`);
  return out.join("\n");
}
/** The rows of every pair by their word, a NEVER that only turns another item round left out. */
export function tally(rows) { const out = {}; for (const pair of Object.keys(PAIRS)) { const bag = out[pair] = {}; for (const r of rows) if (!r.mirror) { const w = r[pair].all, k = /^family/.test(w) ? "differs between the families" : /^one family/.test(w) ? "asked in one family only" : w; (bag[k] ??= []).push(`${r.name} ${labelOf(r.key)} (${r.company})${k === w ? "" : `: ${w.replace(/^[^:]*: /, "")}`}`); } } return out; }

/* ============================ the command ============================ */
if (process.send && process.argv.includes("--seen-worker")) { process.on("message", async m => { if (m.stop) return process.disconnect(); process.send(await playSlice(m)); }); await load(); process.send({ ready: true }); }
else if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
async function main() {
  const arg = (k, or) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? or : process.argv[i + 1]; }, has = k => process.argv.includes(`--${k}`), whole = (k, or, low) => { const v = Number(arg(k, or)); if (!Number.isSafeInteger(v) || v < low) { console.error(`--${k} takes a whole number, ${low} or more.`); process.exit(1); } return v; };
  const seed = whole("seed", 1, 0), opts = { sharp: has("sharp"), partyPlan: has("party-plan") }, pick = arg("show", arg("only", null)); if (pick !== null && !TEN.includes(pick)) { console.error(`One of: ${TEN.join(", ")}.`); process.exit(1); }
  if (has("show")) { const company = arg("company", "kin"), family = arg("family", "A"), mode = has("bands") ? "bands" : has("mistakes") ? "mistakes" : has("natures") ? "natures" : "off"; if (!COMPANIES.includes(company) || !FAMILIES.includes(family)) { console.error("--company takes alone or kin, --family A or B."); process.exit(1); } const L = await load(), set0 = (family === "B" ? fightB : fightOf)(L, pick, company, seed, opts.sharp); if (!set0) { console.log("This seed makes no fight of its kind (only one of them, or open ground in family B)."); return; }
    const { set, tape } = tapeOf(L, set0, { ...MODES[mode], partyPlan: opts.partyPlan }), sums = {}; console.log(tape.filter(e => typeof e === "string").join("\n")); count(pick, readFight(set, tape, pick === "Skeleton Guard" && mode === "off" ? postsOf(L, set0, opts) : {}), sums, seed); console.log("\nCounted (seen of chances; for NEVER: violations of chances; |NUMBER=0 and =2: at its low and high value; |less: without the moments a named mistake explains):"); for (const [id, r] of Object.entries(sums)) if (r.n) console.log(`  ${id}: ${r.k} of ${r.n}`); return; }
  let got = {}, fights = whole("fights", 1000, 1); const procs = whole("procs", availableParallelism(), 1), names = pick ? [pick] : TEN, t0 = Date.now(), jobs = [];
  if (has("read")) { ({ got, fights } = JSON.parse(readFileSync(arg("read"), "utf8"))); for (const n of Object.keys(got)) if (!names.includes(n)) delete got[n]; }
  else { for (const name of names) for (const company of COMPANIES) for (const family of FAMILIES) for (const [run, [mode, off]] of Object.entries(RUNS)) { (((got[name] ??= {})[company] ??= {})[family] ??= {})[run] = { sums: {}, fights: 0, sides: 0, rounds: 0 }; for (let k = 0; k * SLICE < fights; k++) jobs.push({ run, job: { name, company, family, mode, from: seed + FAR[family] + off + k * STRIDE, n: Math.min(SLICE, fights - k * SLICE), ...opts } }); }
    await Promise.all(Array.from({ length: Math.min(procs, jobs.length) }, () => new Promise((ok, no) => { const kid = fork(fileURLToPath(import.meta.url), ["--seen-worker"]); let now = null; kid.on("error", no); kid.on("exit", c => c ? no(new Error(`a process ended early (${c})`)) : ok());
      kid.on("message", m => { if (now) { const g = got[now.job.name][now.job.company][now.job.family][now.run]; addUp(g.sums, m.sums); for (const k of ["fights", "sides", "rounds"]) g[k] += m[k]; } now = jobs.shift() ?? null; kid.send(now ? now.job : { stop: true }); }); }))); }
  if (has("json")) { console.log(JSON.stringify({ fights, seed, got })); console.error(`${Math.round((Date.now() - t0) / 1000)} seconds.`); return; }
  console.log(`Seen: ${fights} fights a creature, company, family and run. --packet --settings all${opts.sharp ? " --sharp" : ""}${opts.partyPlan ? " --party-plan" : ""}: off; --natures; --natures --mistakes; --natures --mistakes --bands. ${has("read") ? `Read from ${arg("read")}.` : `Family A from seed ${seed}, B from ${seed + FAR.B}; luck from runs with all off, 1000000 and 2000000 further on.`} Luck: the widest gap among the three switched-off runs, never less than two standard errors (by fights).\n+ better (nearer to the nature's words), - worse, = same (within luck), ? fewer than ${N.ENOUGH} chances; after a number's name: at its low, middle and high value.\n\nNumbers chosen here:`); for (const [k, [v, t]] of Object.entries(NUMBERS)) console.log(`  ${k} ${[v].flat().map(q => +q.toFixed(3)).join(" / ")}: ${t}`);
  const rows = judge(got); for (const name of Object.keys(got)) console.log(words(name, got[name], rows));
  const sum = tally(rows); console.log("\n## All of them"); for (const [pair, [from, to]] of Object.entries(PAIRS)) { console.log(`\n${to} against ${from}:`); for (const [k, l] of Object.entries(sum[pair]).sort((a, b) => b[1].length - a[1].length)) console.log(`  ${k}: ${l.length}${pair !== "natures" && k === "robust same" ? "" : ` (${l.join("; ")})`}`); }
  console.log(`\n${Math.round((Date.now() - t0) / 1000)} seconds.`);
}
