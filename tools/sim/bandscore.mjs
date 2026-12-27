/* WHAT BECOMES OF ORDERS, AND HOW MUCH A BAND STRIKES AS ONE (--bands), and the sums bandcost.mjs reckons the cost from. Counted out of the events alone (events.mjs) and the line-up; no mind may read it.
   By Discipline, of those who follow a leader in a side with two such or more:
     given     orders, by the leader's own Discipline (on: at one foe, hold, back)          heard, missed   by who should have heard it, and why not
     asked     turns with an order standing: ignores, follows (its own mind went elsewhere), agrees (its own choice too), can't; and why          kept   would have given up, held by its orders
     strikes   its Strikes in a round in which two or more of its band Struck          focus   ... at the one its band Struck most in that round (so it means the same without --bands)
     ordered   Strikes at the one its standing order names          melee, flanks   Strikes from within reach of a square or two, and those with a friend right across the foe (the module's own oppositeSides)
     next, apart, back   what came of a leader's fall, by the leader's Discipline */
import { DISCIPLINES } from "./brain.table.mjs";
import { E } from "./events.mjs";
import { HEAR_WHY, HEED, HEED_WHY } from "./bands.mjs";
import { W } from "./maps.mjs";
import { gapFt } from "./rules.mjs";
import { oppositeSides } from "../../scripts/flank.mjs";

const nums = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === "number") a[k] = (a[k] ?? 0) + v; else nums(a[k] ??= {}, v); return a; }, up1 = (r, k, n = 1) => { r[k] = (r[k] ?? 0) + n; };
const row = () => ({ members: 0, given: 0, on: 0, hold: 0, back: 0, heard: 0, missed: 0, asked: 0, kept: 0, strikes: 0, focus: 0, ordered: 0, melee: 0, flanks: 0, how: {}, why: {}, deaf: {}, fall: {} });
/** Keeps the count of fight after fight. log: for playFight (then: another log to pass everything on to). */
export function makeBands(then = null) {
  const out = { disciplines: {}, minds: {}, threats: {} }; let set, M, blows, told, P;
  const of = i => out.disciplines[set.cards[i].discipline] ??= row(), mind = m => out.minds[m] ??= { turns: 0, damage: 0, fights: 0, rounds: 0 };
  function round() { if (new Set(blows.map(b => b[0])).size > 1) { const n = {}; for (const [, t] of blows) up1(n, t); const most = Math.max(...Object.values(n)); let top = -1; for (const [, t] of blows) if (n[t] === most) { top = t; break; } for (const [i, t] of blows) { const r = of(i); r.strikes++; if (t === top) r.focus++; } } blows = []; }
  const box = i => ({ square: [P[i].x, P[i].y], size: set.cards[i].side ?? 1 }), feet = (i, j) => gapFt(P[i].x, P[i].y, set.cards[i].side ?? 1, P[j].x, P[j].y, set.cards[j].side ?? 1);
  return { out, log: { begin(s) { then?.begin(s); set = s; blows = []; told = {}; P = s.cards.map((c, i) => ({ x: s.at[i][0], y: s.at[i][1], up: true })); M = new Set(s.cards.flatMap((c, i) => !c.role && ["loose", "trained", "drilled"].includes(c.discipline) ? [i] : [])); if (M.size < 2) M.clear(); for (const i of M) of(i).members++; },
    note(e, a, b, c) { then?.note(e, a, b, c); const C = set.cards[a];
      if (e === E.ROUND) round(); else if (e === E.TURN) { if (!C.role) mind(C.mind).turns++; } else if (e === E.HURT) { if (b >= 0 && C.role && !set.cards[b].role) mind(set.cards[b].mind).damage += c; }
      else if (e === E.MOVE) { P[a].x = b % W; P[a].y = Math.floor(b / W); } else if (e === E.FALL || e === E.DIE || e === E.AWAY || e === E.YIELD || e === E.ABSENT) P[a].up = false; else if (e === E.RISE || e === E.RESUME) P[a].up = true; else if (e === E.BACK) { P[a].up = true; P[a].x = b % W; P[a].y = Math.floor(b / W); }
      else if (e === E.AIM && c === 0 && M.has(a) && set.cards[b].role) { const r = of(a); blows.push([a, b]); if (told[a] === b) r.ordered++; if (feet(a, b) <= 10) { r.melee++; for (let j = 0; j < P.length; j++) if (j !== a && P[j].up && !set.cards[j].role && feet(j, b) <= Math.max(5, set.cards[j].reach ?? 5) && oppositeSides(box(a), box(j), box(b))) { r.flanks++; break; } } }
      else if (e === E.ORDER) { const r = of(a); r.given++; r[["on", "hold", "back"][c]]++; told[a] = c === 0 ? b : -1; told.last = c === 0 ? b : -1; }
      else if (e === E.HEARD) { const r = of(a); if (c === 0) { r.heard++; told[a] = told.last; } else if (c > 1) { r.missed++; up1(r.deaf, HEAR_WHY[c]); } }
      else if (e === E.HEED) { const r = of(a), k = HEED[b]; r.asked++; up1(r.how, k); if (c >= 0) up1(r.why[k] ??= {}, HEED_WHY[c]); }
      else if (e === E.KEPT) of(a).kept++; else if (e === E.LEADER) { up1(of(a).fall, ["next", "apart", "back"][c]); if (c === 1) told = {}; } },
    over(how) { then?.over(how); round(); for (const m of new Set(set.cards.filter(c => !c.role).map(c => c.mind))) { const r = mind(m); r.fights++; r.rounds += how.rounds; } const t = out.threats[set.threat] ??= { fights: 0, beaten: 0, dropped: 0, neither: 0 }; t.fights++; if (how.won === "monsters") t.beaten++; if (how.won === "neither") t.neither++; t.dropped += how.fell; } } };
}
export const addBands = (a, b) => nums(a, b);
const pc = (a, b) => b ? `${(100 * a / b).toFixed(1)}%` : "none", list = r => Object.entries(r ?? {}).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k, n]) => `${k} ${n}`).join("; ");
/** For the summary of run.mjs and for bandcost.mjs. */
export const bandWords = s => Object.fromEntries(DISCIPLINES.filter(d => s.disciplines[d]).map(d => { const r = s.disciplines[d]; return [d, { members: r.members, "orders given": `${r.given} (at one foe ${r.on}, hold ${r.hold}, fall back ${r.back})`, heard: `${r.heard} of ${r.heard + r.missed}${r.missed ? ` (not: ${list(r.deaf)})` : ""}`, "turns with an order": r.asked, ...Object.fromEntries(HEED.map(k => [k, `${r.how[k] ?? 0} (${pc(r.how[k] ?? 0, r.asked)})${r.why[k] ? `: ${list(r.why[k])}` : ""}`])), "would have given up, held by its orders": r.kept, "Strikes on its band's focus": `${r.focus} of ${r.strikes} (${pc(r.focus, r.strikes)})`, "melee Strikes with a flank": `${r.flanks} of ${r.melee} (${pc(r.flanks, r.melee)})`, "a leader's fall": list(r.fall) || "none" }]; }));

