/* WHO RUNS, WHEN, AND WHAT COMES OF IT (--natures, step N8b). Counted out of the events alone (events.mjs) and the line-up; no mind may read it.
   By Mind:   ran, yielded   creatures that broke off to save themselves (their first time)          got away   ... and left the map          at   what share of its health it had left as it broke off: [15% or less, to 30, to 50, over], of all who ran by their own morale; own: those of them whose nature's own words said so
              ordered   those who went because their leader called them back (no morale: not in `at`)
   help:      among fights with others off the map (the setting `help`), and of each who ran for help what came of it: stopped (killed, or gave up), got off the map by the right way, still on its way as the fight ended; arrived, or too late: the fight was over first
   after:     what those who got away did: gone for good, came back, still lurking, off to fetch others; "still out there" is none of the beaten
   by danger: the party beaten, in fights with others off the map and without */
import { E } from "./events.mjs";
import { CAUSE, INTENT } from "./intents.mjs";

const nums = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === "number") a[k] = (a[k] ?? 0) + v; else if (Array.isArray(v)) a[k] = v.map((x, n) => x + (a[k]?.[n] ?? 0)); else nums(a[k] ??= {}, v); return a; };
export const SHARES = ["15% or less", "over 15 to 30%", "over 30 to 50%", "over 50%"];
const shareOf = p => p <= .15 + 1e-9 ? 0 : p <= .3 + 1e-9 ? 1 : p <= .5 + 1e-9 ? 2 : 3;
/** Keeps the count of fight after fight. log: for playFight (then: another log to pass everything on to). */
export function makeFlights(then = null) {
  const out = { minds: {}, help: { fights: 0, waiting: 0, ran: 0, both: 0, nobody: 0, stopped: 0, off: 0, turned: 0, running: 0, called: 0, arrived: 0, creatures: 0, late: 0 }, after: { fled: 0, gone: 0, meant: 0, back: 0, with: 0, lurking: 0, fetching: 0, ordered: 0 }, threats: {} }; let set, F, called, came;
  const row = i => out.minds[set.cards[i].mind] ??= { creatures: 0, ran: 0, away: 0, yielded: 0, ordered: 0, at: [0, 0, 0, 0], own: [0, 0, 0, 0] };
  return { out, log: { begin(s) { then?.begin(s); set = s; called = came = false; F = s.cards.map(c => ({ hp: c.hp, most: c.hp, broke: 0, runs: 0, away: false, after: -1, dead: false })); s.cards.forEach((c, i) => { if (!c.role) row(i).creatures++; }); },
    note(e, a, b, c) { then?.note(e, a, b, c); const f = F[a];
      if (e === E.HP) f.hp = b; else if (e === E.DIE) { f.dead = true; if (f.runs) { out.help.stopped++; f.runs = 0; } }
      else if (e === E.MORALE) { if (b === INTENT.FLEE && c === 1 << CAUSE.ORDER) { if (!f.broke) row(a).ordered++; f.broke = 1; } else if ((b === INTENT.FLEE || b === INTENT.YIELD) && !f.broke) { f.broke = 1; const r = row(a); if (b === INTENT.YIELD) r.yielded++; else { r.ran++; const k = shareOf(f.hp / f.most); r.at[k]++; if (c >> CAUSE.OWN & 1) r.own[k]++; } } }
      else if (e === E.FETCH) { if (c === 1) out.help.nobody++; else { out.help[c ? "both" : "ran"]++; f.runs = 1; } }
      else if (e === E.YIELD) { if (f.runs) { out.help.stopped++; f.runs = 0; } } else if (e === E.AWAY) { f.away = true; if (!set.cards[a].role && b < 0) { row(a).away++; out.after.fled++; } }
      else if (e === E.AFTER) { f.after = b; if (f.runs) { out.help[c ? "off" : "turned"]++; f.runs = 0; } if (c) called = true; } else if (e === E.BACK) { if (c === 0) { came = true; out.help.creatures++; } else { f.away = false; f.after = -1; out.after[c === 1 ? "back" : "with"]++; } } },
    over(how) { then?.over(how); const h = out.help, W = set.setting?.help; if (W) { h.fights++; h.waiting += W.who.length; } if (called) h.called++; if (came) h.arrived++; else if (called) h.late++; for (const f of F) { if (f.runs) h.running++; if (f.away && f.after >= 0) out.after[["gone", "meant", "fetching", "lurking"][f.after]]++; else if (f.away && f.after < 0 && f.broke) out.after.ordered++; }
      const t = (out.threats[set.threat] ??= { with: { fights: 0, beaten: 0, neither: 0 }, without: { fights: 0, beaten: 0, neither: 0 } })[W ? "with" : "without"]; t.fights++; if (how.won === "monsters") t.beaten++; if (how.won === "neither") t.neither++; } } };
}
export const addFlights = (a, b) => nums(a, b);
const pc = (a, b) => b ? `${(100 * a / b).toFixed(1)}%` : "none", spread = l => { const n = l.reduce((a, b) => a + b, 0); return Object.fromEntries(SHARES.map((k, i) => [k, `${l[i]} (${pc(l[i], n)})`])); };
/** For the summary of run.mjs. */
export const flightWords = s => ({ byMind: Object.fromEntries(["mindless", "animal", "simple", "cunning", "tactician"].filter(m => s.minds[m]).map(m => { const r = s.minds[m]; return [m, { creatures: r.creatures, "ran to save themselves": r.ran, "left the map alive": r.away, yielded: r.yielded, "called back by their leader": r.ordered, ...(r.ran ? { "health left as they broke off": spread(r.at), "of those, by their nature's own earlier words": spread(r.own) } : {}) }]; })),
  help: { "fights with others off the map": s.help.fights, "creatures waiting there": s.help.waiting, "ran for help": s.help.ran, "ran for their lives and for help": s.help.both, "would have, but there was no one to fetch": s.help.nobody, "stopped on the way": s.help.stopped, "off the map by the right way": s.help.off, "off it, but the others were called already": s.help.turned, "still running as the fight ended": s.help.running, "fights in which help was called": s.help.called, "... it arrived": s.help.arrived, "... too late": s.help.late, "creatures that arrived": s.help.creatures },
  "those who left on their own feet": { all: s.after.fled, "fled and gone": s.after.gone, "fled and came back": s.after.back, "came back with the help they fetched": s.after.with, "meant to come back, and the fight was over first": s.after.meant, "went for the others": s.after.fetching, "still out there, lurking": s.after.lurking },
  "the party beaten": Object.fromEntries(Object.entries(s.threats).map(([k, t]) => [k, Object.fromEntries(Object.entries(t).filter(([, r]) => r.fights).map(([w, r]) => [w === "with" ? "with others off the map" : "without", `${r.beaten} of ${r.fights} (${pc(r.beaten, r.fights)})`]))])) });
