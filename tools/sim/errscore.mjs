/* HOW OFTEN EACH NAMED MISTAKE SHOWS (--mistakes), and the sums errcost.mjs reckons its cost from. Counted out of the events alone (events.mjs) and the line-up; no mind may read it.
     chances   turns that began with the cause seen, by one who has the mistake          shown   ... in which it then showed          dice   ... in which a die decided, being a close call
     band      written in MISTAKES (brain.table.mjs) before the first count; outside it, never and always above all, is a fault. Under FEW chances nothing is said */
import { MINDS, MISTAKES } from "./brain.table.mjs";
import { E } from "./events.mjs";

export const FEW = 30;
const row = () => ({ n: 0, shown: 0, dice: 0 }), nums = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === "number") a[k] = (a[k] ?? 0) + v; else nums(a[k] ??= {}, v); return a; };
/** Keeps the count of fight after fight. log: for playFight (then: another log to pass everything on to). out: what adds up with `addErrs`. */
export function makeErrs(then = null) {
  const out = { mistakes: {}, natured: {}, minds: {}, threats: {} }; let set = null, round = 0;
  return { out, log: { begin(s) { set = s; round = 0; then?.begin(s); }, note(e, a, b, c) { then?.note(e, a, b, c); const M = set.cards[a];
    if (e === E.ROUND) round = a; else if (e === E.TURN && !M.role) (out.minds[M.mind] ??= { turns: 0, damage: 0, fights: 0, rounds: 0 }).turns++;
    else if (e === E.HURT && b >= 0 && M.role && !set.cards[b].role) (out.minds[set.cards[b].mind] ??= { turns: 0, damage: 0, fights: 0, rounds: 0 }).damage += c;
    else if (e === E.MISTAKE) for (const r of [(out.mistakes[MISTAKES[b].key] ??= {})[M.mind] ??= row(), ...(M.nature ? [(out.natured[MISTAKES[b].key] ??= {})[M.name] ??= row()] : [])]) { r.n++; if (c === 1 || c === 2) r.shown++; if (c > 1) r.dice++; } },
    over(how) { then?.over(how); for (const m of new Set(set.cards.filter(c => !c.role).map(c => c.mind))) { const r = out.minds[m] ??= { turns: 0, damage: 0, fights: 0, rounds: 0 }; r.fights++; r.rounds += how.rounds; } const t = out.threats[set.threat] ??= { fights: 0, beaten: 0, dropped: 0 }; t.fights++; if (how.won === "monsters") t.beaten++; t.dropped += how.fell; } } };
}
export const addErrs = (a, b) => nums(a, b);
const whole = by => Object.values(by ?? {}).reduce(nums, row()), pc = v => `${(100 * v).toFixed(1)}%`;
export const verdict = (r, band) => r.n < FEW ? "too few to say" : r.shown === 0 ? "NEVER" : r.shown === r.n ? "ALWAYS" : r.shown / r.n < band[0] ? "BELOW" : r.shown / r.n > band[1] ? "ABOVE" : "inside";
const say = (r, band) => `${r.shown} of ${r.n}${r.n ? ` (${pc(r.shown / r.n)})` : ""}, a die in ${r.dice}: ${verdict(r, band)}`;
/** For the summary of run.mjs: each mistake with its band, over all and by Mind. */
export const errWords = s => Object.fromEntries(MISTAKES.map(m => [m.name, { cause: m.why, band: m.band.map(pc).join(" to "), all: say(whole(s.mistakes[m.key]), m.band), ...Object.fromEntries(MINDS.filter(k => s.mistakes[m.key]?.[k]).map(k => [k, say(s.mistakes[m.key][k], m.band)])), ...Object.fromEntries(Object.entries(s.natured[m.key] ?? {}).sort().map(([k, r]) => [k, say(r, m.band)])) }]));
