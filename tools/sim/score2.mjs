/* THE SCORE'S SECOND FORM: what happened to each creature and to the party, as counted facts. It judges nothing: whether a creature SHOULD have run, guarded or let the fallen lie is for its nature to say, later, elsewhere.
   It reads the engine's event record (events.mjs) and the fight's own setting (who, where, the map), never the engine's state, a mind, or a mind's account of itself; brains.mjs must never read this file (test.mjs looks for all of it).
   So it keeps its own picture of the table: where everyone stands, how hurt they are, who is up. Every fact is worked out from that picture.
   Two parts. FACTS: per monster, added up by Mind ("got what it would want", raw). ROW 4: the owner's outcome rules, by party level and threat: a party is beaten only at Severe and Extreme; at Severe only when its dice or its tactics went badly. */
import { E, SPENT } from "./events.mjs";
import { gapFt } from "./rules.mjs";
import { H, SOLID, TRUNK, W } from "./maps.mjs";

/** Each fact, in words. Where drawing the line was the writer's choice and not the rules' or the owner's, it says (choice). */
export const FACT = {
  creatures: "monsters fielded", stood: "still on the field and not yielded when the fight ended",
  gotAway: "left the fight alive", awayHurt: "... with under half its HP", awayNearlyDown: "... with under a quarter", awayHp: "its HP then, in % of its most, added up", awayAfter: "how many of its side were dead by then, added up",
  yielded: "yielded", foughtOn: "... and was struck and fought on",
  died: "died", diedLast: "... as the last of its side on the field", diedNoExit: "... on a map with no way out", diedHeld: "... held fast by someone, a way out or not", diedCornered: "... with every way to an exit shut by walls or standing foes", diedOpen: "... with an open way to an exit (any distance: choice)",
  carriedToEdge: "carried a hero off the map", carriedToDen: "carried a hero onto the guarded square",
  dropped: "heroes it dropped", struckAgain: "... whom it then aimed at again while down", leftAlone: "... whom it never aimed at again while down, though it had a turn or more to", noTurnAfter: "... after which it had no turn of its own while that one was down",
  aims: "attacks aimed at someone after its first (Strikes, powers at one creature, Trips and the like; on its own turn)", stuck: "... at the same one as the last", switched: "... at another",
  /* one cause for each switch, the first of these that holds (choice: the order) */
  afterItFell: "switched: the old one was down or gone", afterNewHurtIt: "switched: the new one had hurt it since its last attack", afterOtherHurtIt: "switched: another had hurt it since", afterLeaderFell: "switched: its band's leader had fallen since", afterFriendFell: "switched: another of its side had fallen since", afterNothing: "switched: none of these",
  choices: "turns in which it attacked with two heroes or more standing: whom its first attack was aimed at (choice: the first)", nearest: "... the nearest, in a straight line (ties count)", weakest: "... the most hurt-looking: unhurt, hurt, under half, under a quarter (ties count)", looksDiffer: "of the choices, those in which the standing heroes looked differently hurt", weakestOfThose: "... and it took one of the worst off",
  hadHurter: "of the choices, those in which whoever hurt it last still stood", hurter: "... and it took that one", hadCaster: "... in which a caster stood", caster: "... and it took a caster", hadHealer: "... in which a healer stood", healer: "... and it took a healer",
  focusAsked: "of its turns with an attack, those in which its band's leader (not itself) had a target who still stood", focusSame: "... and its first attack was at that one",
  bandAsked: "turns it ended with another of its side up", bandWithin: "... within 30 feet of one (choice: 30 feet)"
};
/** Row 1's facts of a whole fight. "Held" rounds are whole rounds over before it was broken. */
export const FIELD = {
  guardFights: "fights with a guarded square", guardEntered: "... that a hero entered (passing through counts)", guardHeld: "rounds it was held, added up", guardRounds: "rounds of those fights, added up", leaderFights: "fights with a guarded leader", leaderFell: "... in which the leader died",
  gapFights: "fights over a gap", gapPassed: "... in which a hero came to stand beyond it, on the monsters' side", gapHeld: "rounds before that, added up", gapRounds: "rounds of those fights, added up"
};
/** What "ordinary dice" are, in one line: */
export const ORDINARY = "the heroes' d20s (every one they rolled: attacks, saves, checks, flat checks, initiative) ran cold when a mean as low as theirs has a chance under 10% for that many fair dice; anything else is ordinary or better";
/** CLEARLY OUTMATCHED, looked at as each of its turns begins, from what anyone at the table can see: the share of its HP that is gone, and the share of its side that is dead, gone or has yielded, and LEADER when its band's leader (not itself, and of a higher level than all the others) is, and VAIN when in its last VAIN_TURNS turns with an attack
    it did nobody any harm while it was hurt itself, add up to 1 or more; and at least as many heroes stand as of its own side. (The design's own weights; the numbers are this file's choice and stand apart from the minds'.) */
export const OUTMATCHED = { LEADER: .25, VAIN: .25, VAIN_TURNS: 3 };
/** Morale, by Mind and threat. Of fights: those with one of that Mind in them ("any": every fight). fled: a turn in which it attacked nobody and either left or ended FURTHER feet farther from the nearest standing hero than it began (choice; running in fear of a spell counts too: compare with natures off). */
export const MORALE_FACT = { fights: "fights with one of that Mind", fled: "... in which one fled", away: "... got away alive", yielded: "... yielded", creatures: "creatures of that Mind", outmatched: "... that began a turn clearly outmatched", toTheDeath: "... of those, killed without having run in their last turn or yielded" }, FURTHER = 10;
export const COLD = .1;
export const NEVER_AT = ["trivial", "low", "moderate"], KEEP2 = 20;
const LEDGER = ["fights", "dropped", "dead", "beaten", "drivenOff", "fellBack", "allOut", "gotOut", "leftBehind", "takenAway", "noWinner", "drops", "deaths", "slot", "font", "focus", "bonded", "slotHad", "fontHad", "focusHad", "bondedHad", "shield", "missing", "hpHad", "heroDice", "heroSum", "foeDice", "foeSum"];
export const emptyScore2 = () => ({ facts: {}, field: {}, cells: {}, morale: {}, never: {}, severe: [], usual: {} });
const nums = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === "number") a[k] = (a[k] ?? 0) + v; else nums(a[k] ??= {}, v); };
/** Adds b to a; lists of seeds stay in the order of the seeds, so a range split over processes adds up to the same as one played whole. */
export function addScore2(a, b) { for (const k of ["facts", "field", "cells", "morale", "usual"]) nums(a[k], b[k]); for (const [t, l] of Object.entries(b.never)) a.never[t] = [...(a.never[t] ?? []), ...l].sort((p, q) => p[0] - q[0]).slice(0, KEEP2); a.severe = [...a.severe, ...b.severe].sort((p, q) => p[0] - q[0]); return a; }

/* ---- chance ---- */
const ways = [new Float64Array([1])];   /* ways[n][s]: the chance that n fair d20s add up to n + s */
function sums(n) { while (ways.length <= n) { const was = ways.at(-1), now = new Float64Array(was.length + 19); let run = 0; for (let s = 0; s < now.length; s++) { if (s < was.length) run += was[s]; if (s >= 20) run -= was[s - 20]; now[s] = Math.max(0, run) / 20; } ways.push(now); } return ways[n]; }
/** The chance that n fair d20s add up to this or less. */
export function chanceOfSoLow(n, sum) { if (!n) return 1; const w = sums(n); let p = 0; for (let s = 0; s <= Math.min(sum - n, w.length - 1); s++) p += w[s]; return Math.min(1, p); }
/** The 95% interval of a share, k of n (Wilson's): [low, high]. */
export function interval(k, n) { if (!n) return [0, 1]; const z = 1.959964, p = k / n, d = 1 + z * z / n, m = (p + z * z / (2 * n)) / d, h = z / d * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [Math.max(0, m - h), Math.min(1, m + h)]; }

/** Keeps the second score of fight after fight. log: hand it to playFight. waste: () => { n, turns } of the heroes so far (score.mjs's own counts, handed in by sum.mjs), or null. out: what adds up. */
export function makeScorer2({ waste = null } = {}) {
  const out = emptyScore2(), bump = (r, k, n = 1) => { r[k] = (r[k] ?? 0) + n; };
  let set, n, S, round, c, before; const F = [];   /* F: what is known of each creature */
  const band = p => p >= 1 ? 3 : p >= .5 ? 2 : p >= .25 ? 1 : 0, look = t => band(F[t].hp / F[t].most), row = i => F[i].row;
  const feet = (i, j) => { const a = F[i], b = F[j]; return gapFt(a.x, a.y, a.size, b.x, b.y, b.size); }, stands = i => F[i].up && !F[i].gave;
  /* the band's leader now: of those who follow one, the highest level still standing (docs/features/bands.md, as leaderOf in lineup.mjs) */
  let line = [], lead = -1; const newLead = () => { lead = line.find(stands) ?? -1; };
  const heroes = () => F.filter(f => f.hero), standing = () => F.filter(f => f.hero && f.up);

  /** Is there a way from where it stands to an exit, past walls and standing foes? Its own friends let it through. */
  function wayOut(i) {
    const f = F[i], m = f.size, cells = set.map.cells, shut = new Uint8Array(W * H), exit = new Uint8Array(W * H), seen = new Uint8Array(W * H); for (const q of S.exit.at) exit[q] = 1;
    for (const o of F) if (o.up && o.hero !== f.hero) for (let v = 0; v < o.size; v++) for (let u = 0; u < o.size; u++) shut[(o.y + v) * W + o.x + u] = 1;
    const fits = (x, y) => { if (x < 0 || y < 0 || x + m > W || y + m > H) return false; for (let v = y; v < y + m; v++) for (let u = x; u < x + m; u++) if (cells[v * W + u] >= TRUNK || shut[v * W + u]) return false; return true; };
    const list = [f.y * W + f.x]; seen[list[0]] = 1;
    for (let k = 0; k < list.length; k++) { const x = list[k] % W, y = (list[k] - x) / W; for (let v = y; v < y + m; v++) for (let u = x; u < x + m; u++) if (exit[v * W + u]) return true;
      for (let d = 0; d < 9; d++) { const a = x + d % 3 - 1, b = y + Math.floor(d / 3) - 1, q = b * W + a; if (d === 4 || !fits(a, b) || seen[q]) continue;
        if (a !== x && b !== y) { let corner = false; for (let v = 0; v < m && !corner; v++) for (let u = 0; u < m; u++) if (cells[(y + v) * W + a + u] === SOLID || cells[(b + v) * W + x + u] === SOLID) { corner = true; break; } if (corner) continue; } seen[q] = 1; list.push(q); } }
    return false;
  }
  /* a dropped hero is up again, dead, carried off, or the fight is over: what the one who dropped it did meanwhile */
  function close(t) { const d = F[t].drop; if (!d) return; F[t].drop = null; bump(row(d.by), d.struck ? "struckAgain" : d.turns ? "leftAlone" : "noTurnAfter"); }
  /* another of its side is out of it, for those who attack next */
  function lost(i) { const led = i === lead; for (const f of F) if (!f.hero && f.i !== i) { f.friendFell = true; if (led) f.leaderFell = true; } newLead(); }
  function place(i, q, rest) {
    const f = F[i]; f.x = q % W; f.y = (q - f.x) / W; if (f.hero && f.up) { if (S.guard && !c.entered && f.x === S.guard.at % W && f.y === Math.floor(S.guard.at / W)) { c.entered = true; c.guardHeld = round - 1; } if (rest && S.gap && !c.passed && f.x > S.gap[2]) { c.passed = true; c.gapHeld = round - 1; } }
    if (rest && !f.hero && f.bears >= 0) den(i);
  }
  function den(i) { const f = F[i]; if (!S.guard || f.denned) return; const x = S.guard.at % W, y = Math.floor(S.guard.at / W); if (x >= f.x && x < f.x + f.size && y >= f.y && y < f.y + f.size) { f.denned = true; bump(row(i), "carriedToDen"); } }
  function aim(i, t) {
    const f = F[i]; if (f.hero || !F[t].hero) return; f.tried = true; const r = row(i), d = F[t].drop; if (d && d.by === i) d.struck = true;
    if (f.target >= 0) { bump(r, "aims"); if (f.target === t) bump(r, "stuck"); else { bump(r, "switched"); bump(r, !F[f.target].up ? "afterItFell" : f.hurtBy.has(t) ? "afterNewHurtIt" : f.hurtBy.size ? "afterOtherHurtIt" : f.leaderFell ? "afterLeaderFell" : f.friendFell ? "afterFriendFell" : "afterNothing"); } }
    if (!f.chose) { f.chose = true; const up = standing();
      if (up.length > 1) { bump(r, "choices"); const g = up.map(h => feet(i, h.i)), l = up.map(h => look(h.i)), low = Math.min(...l); if (F[t].up && feet(i, t) <= Math.min(...g)) bump(r, "nearest"); const worst = F[t].up && look(t) === low; if (worst) bump(r, "weakest"); if (low !== Math.max(...l)) { bump(r, "looksDiffer"); if (worst) bump(r, "weakestOfThose"); }
        if (f.last >= 0 && F[f.last].up) { bump(r, "hadHurter"); if (f.last === t) bump(r, "hurter"); } for (const [role, had] of [["caster", "hadCaster"], ["healer", "hadHealer"]]) if (up.some(h => h.role === role)) { bump(r, had); if (F[t].role === role) bump(r, role); } }
      if (lead >= 0 && lead !== i && F[lead].target >= 0 && F[F[lead].target].up) { bump(r, "focusAsked"); if (F[lead].target === t) bump(r, "focusSame"); } }
    f.target = t; f.hurtBy.clear(); f.leaderFell = f.friendFell = false;
  }

  /* how it stands as its turn begins: OUTMATCHED */
  const toHero = i => { let d = 1e9; for (const o of F) if (o.hero && o.up) d = Math.min(d, feet(i, o.i)); return d; };
  function weigh(i) {
    const f = F[i]; if (f.did) f.vain = 0; else if (f.tried && f.hp < f.hpThen) f.vain++; f.did = f.tried = f.ran = false; f.hpThen = f.hp; f.far = toHero(i); let all = 0, left = 0, foes = 0; for (const o of F) if (o.hero) foes += o.up ? 1 : 0; else { all++; if (stands(o.i)) left++; }
    if (foes >= left && 1 - f.hp / f.most + (all - left) / all + (line.length > 1 && line[0] !== i && F[line[0]].level > Math.max(...F.map(o => o.hero || o.i === line[0] ? -9 : o.level)) && !stands(line[0]) ? OUTMATCHED.LEADER : 0) + (f.vain >= OUTMATCHED.VAIN_TURNS ? OUTMATCHED.VAIN : 0) >= 1) f.outmatched = true;
  }

  const on = [];
  on[E.ROUND] = r => { round = r; };
  on[E.TURN] = i => { F[i].chose = false; if (!F[i].hero) weigh(i); for (const f of F) if (f.drop?.by === i) f.drop.turns++; };
  on[E.END] = i => { const f = F[i]; if (!f.hero && f.up && !f.gave && !f.chose && toHero(i) >= f.far + FURTHER) f.fled = f.ran = true; if (f.hero || !stands(i)) return; let near = 1e9; for (const o of F) if (!o.hero && o.i !== i && stands(o.i)) near = Math.min(near, feet(i, o.i)); if (near < 1e9) { bump(f.row, "bandAsked"); if (near <= 30) bump(f.row, "bandWithin"); } };
  on[E.PASS] = (i, q) => place(i, q, false); on[E.MOVE] = (i, q) => place(i, q, true);
  on[E.D20] = (i, face) => { if (F[i].hero) { c.heroDice++; c.heroSum += face; } else { c.foeDice++; c.foeSum += face; } };
  on[E.AIM] = aim;
  on[E.HURT] = (i, by) => { if (by >= 0 && !F[by].hero && F[i].hero) F[by].did = true; if (by >= 0 && F[by].hero !== F[i].hero) { F[i].last = by; F[i].hurtBy.add(by); } };
  on[E.HP] = (i, hp) => { F[i].hp = hp; };
  on[E.FALL] = (t, by) => { c.drops++; F[t].up = false; if (by >= 0 && !F[by].hero) { bump(row(by), "dropped"); F[t].drop = { by, turns: 0, struck: false }; } };
  on[E.RISE] = t => { close(t); F[t].up = true; };
  on[E.DIE] = (i) => { const f = F[i]; if (f.hero) { c.deaths++; close(i); f.up = false; f.dead = true; return; } const r = f.row; bump(r, "died"); if (f.outmatched && !f.ran && !f.gave) f.toDeath = true; f.up = false; f.dead = true; if (!F.some(o => !o.hero && stands(o.i))) bump(r, "diedLast"); bump(r, !S.exit ? "diedNoExit" : f.heldBy.size ? "diedHeld" : wayOut(i) ? "diedOpen" : "diedCornered"); lost(i); if (S.guard?.leader === i) c.leaderFell = true; };
  on[E.AWAY] = (i, by) => { const f = F[i]; close(i); f.up = false; f.away = true; if (f.hero) { if (by >= 0 && !F[by].hero) { f.taken = true; bump(row(by), "carriedToEdge"); } return; }
    const r = f.row, p = f.hp / f.most; if (by < 0) f.fled = f.ran = true; bump(r, "gotAway"); bump(r, "awayHp", Math.round(100 * p)); if (p < .5) bump(r, "awayHurt"); if (p < .25) bump(r, "awayNearlyDown"); bump(r, "awayAfter", F.filter(o => !o.hero && o.dead).length); lost(i); };
  on[E.YIELD] = i => { F[i].gave = F[i].pled = true; bump(row(i), "yielded"); lost(i); };
  on[E.RESUME] = (i, by) => { F[i].gave = false; if (by >= 0) bump(row(i), "foughtOn"); newLead(); };
  on[E.HOLD] = (g, v) => F[v].heldBy.add(g); on[E.LOOSE] = (g, v) => F[v].heldBy.delete(g);
  on[E.LIFT] = (i, v) => { F[i].bears = v; F[i].denned = false; if (!F[i].hero) den(i); }; on[E.LAY] = i => { F[i].bears = -1; };
  on[E.SPEND] = (i, k) => { if (F[i].hero) c[SPENT[k]]++; }; on[E.SHIELD] = (i, v) => { if (F[i].hero) c.shield += v; }; on[E.ROUSE] = on[E.INTENT] = on[E.POST] = on[E.MORALE] = on[E.MISTAKE] = on[E.ORDER] = on[E.HEARD] = on[E.HEED] = on[E.LEADER] = on[E.KEPT] = on[E.FETCH] = on[E.AFTER] = on[E.FINDS] = () => {};
  /* the setting `help`: not here yet; and here (again) */
  on[E.ABSENT] = i => { F[i].up = false; F[i].away = F[i].waits = true; newLead(); }; on[E.BACK] = (i, q) => { F[i].up = true; F[i].away = F[i].waits = false; F[i].chose = false; place(i, q, false); newLead(); };

  return { out, log: {
    begin(s) { set = s; S = s.setting ?? { exit: null, guard: null, gap: null, start: "alert" }; n = s.cards.length; round = 0; F.length = 0; c = Object.fromEntries(LEDGER.map(k => [k, 0])); c.entered = c.passed = c.leaderFell = false; before = waste?.() ?? null;
      for (let i = 0; i < n; i++) { const k = s.cards[i], hero = !!k.role; F.push({ i, hero, role: k.role, row: hero ? null : out.facts[k.mind] ??= {}, x: s.at[i][0], y: s.at[i][1], size: k.side, hp: k.hp, most: k.hp, up: true, dead: false, away: false, taken: false, gave: false, target: -1, last: -1, hurtBy: new Set(), heldBy: new Set(), friendFell: false, leaderFell: false, chose: false, drop: null, bears: -1, denned: false, mind: k.mind, level: k.level, hpThen: k.hp, far: 0, vain: 0, tried: false, did: false, ran: false, fled: false, pled: false, outmatched: false, toDeath: false });
        if (hero) { c.hpHad += k.hp; k.stores?.forEach((q, z) => { if (`${q.kind}Had` in c) c[`${q.kind}Had`] += k.pools[z]; }); if (k.bonded) c.bondedHad++; } else bump(F[i].row, "creatures"); }
      line = F.filter(f => !f.hero && ["loose", "trained", "drilled"].includes(s.cards[f.i].discipline)).map(f => f.i).sort((a, b) => { const r = z => 2 * s.cards[z].level + (s.cards[z].langs?.length ? 1 : 0); return r(b) - r(a) || a - b; }); newLead(); },
    note(kind, a, b, d) { on[kind](a, b, d); },
    over(how) { for (const f of F) { close(f.i); if (!f.hero && stands(f.i)) bump(f.row, "stood"); if (f.hero) c.missing += f.most - f.hp; }
      const w = out.field; if (S.guard) { bump(w, "guardFights"); if (c.entered) bump(w, "guardEntered"); bump(w, "guardHeld", c.entered ? c.guardHeld : round); bump(w, "guardRounds", round); if (S.guard.leader >= 0) { bump(w, "leaderFights"); if (c.leaderFell) bump(w, "leaderFell"); } } if (S.gap) { bump(w, "gapFights"); if (c.passed) bump(w, "gapPassed"); bump(w, "gapHeld", c.passed ? c.gapHeld : round); bump(w, "gapRounds", round); }
      const by = {}; for (const f of F) if (!f.hero) { const r = by[f.mind] ??= { fights: 1, creatures: 0 }; r.creatures++; if (f.outmatched) bump(r, "outmatched"); if (f.toDeath) bump(r, "toTheDeath"); if (f.fled) r.fled = 1; if (f.away && !f.waits) r.away = 1; if (f.pled) r.yielded = 1; } const one = { fights: 1, creatures: 0 }; for (const r of Object.values(by)) for (const [k, v] of Object.entries(r)) one[k] = ["creatures", "outmatched", "toTheDeath"].includes(k) ? (one[k] ?? 0) + v : 1; by.any = one; for (const [m, r] of Object.entries(by)) nums(out.morale[`${m} ${set.threat ?? "none"}`] ??= {}, r);
      const threat = set.threat ?? "none", level = set.level ?? 0, r = out.cells[`${level} ${threat}`] ??= Object.fromEntries(LEDGER.map(k => [k, 0])), us = heroes(), lostIt = how.won === "monsters", left = us.some(f => f.away && !f.taken);
      c.fights = 1; c.dropped = c.drops ? 1 : 0; c.dead = c.deaths ? 1 : 0; c.takenAway = us.some(f => f.taken) ? 1 : 0; c.beaten = lostIt && !left ? 1 : 0; c.drivenOff = lostIt && left ? 1 : 0; if (c.drivenOff) { c.fellBack = 1; c.gotOut = us.filter(f => f.away && !f.taken).length; c.leftBehind = us.length - c.gotOut; c.allOut = c.leftBehind ? 0 : 1; } c.noWinner = how.won === "neither" ? 1 : 0; for (const k of LEDGER) r[k] += c[k];
      if (c.beaten && NEVER_AT.includes(threat)) { const l = out.never[threat] ??= []; if (l.length < KEEP2) l.push([set.seed, level]); }
      if (threat === "severe") { const now = waste?.() ?? null, bad = now ? { n: now.n - before.n, turns: now.turns - before.turns } : null; if (bad) nums(out.usual[level] ??= {}, bad); if (c.beaten) out.severe.push([set.seed, level, c.heroDice, c.heroSum, bad ? bad.n : -1, bad ? bad.turns : 0]); }
    } } };
}

/** The lost Severe fights, each with why: "cold dice"; else "wasteful play": more wastes for a hero's turn than the party's usual (the mean of all Severe fights of that level in this run); else "even terms". */
export function severeLosses(s) { return s.severe.map(([seed, level, dice, sum, bad, turns]) => { const chance = chanceOfSoLow(dice, sum), u = s.usual[level], usual = u?.turns ? u.n / u.turns : null, rate = turns ? bad / turns : null, cold = chance < COLD, wasteful = bad >= 0 && usual !== null && rate > usual; return { seed, level, dice, mean: dice ? sum / dice : null, chance, rate, usual, cold, wasteful, why: cold ? "cold dice" : bad < 0 ? "play not scored" : wasteful ? "wasteful play" : "even terms" }; }); }

/* ---- in words ---- */
const THREAT = ["trivial", "low", "moderate", "severe", "extreme"], pc = v => `${(100 * v).toFixed(v < .1 ? 2 : 1)}%`, share = (k, m) => { const [a, b] = interval(k, m); return `${pc(m ? k / m : 0)} (${pc(a)} to ${pc(b)}; ${k} of ${m})`; }, plain = (k, m) => m ? pc(k / m) : "none";
const outcome = r => ({ fights: r.fights, "a hero dropped": share(r.dropped, r.fights), "a hero dead": share(r.dead, r.fights), "the party beaten": share(r.beaten, r.fights), ...(r.drivenOff ? { "fell back": `${share(r.fellBack, r.fights)}; ${r.gotOut} heroes got out alive, ${r.leftBehind} were left behind, down or dead; everyone got out in ${r.allOut}` } : {}), ...(r.takenAway ? { "a hero carried off": share(r.takenAway, r.fights) } : {}), ...(r.noWinner ? { "no winner": r.noWinner } : {}) });
const spent = r => ({ slots: `${(r.slot / r.fights).toFixed(2)} a fight, ${plain(r.slot, r.slotHad)} of the day's`, "font heals": `${(r.font / r.fights).toFixed(2)}, ${plain(r.font, r.fontHad)}`, "focus points": `${(r.focus / r.fights).toFixed(2)}, ${plain(r.focus, r.focusHad)}`, "bonded item": `${(r.bonded / r.fights).toFixed(2)}, ${plain(r.bonded, r.bondedHad)}`, "shield HP": (r.shield / r.fights).toFixed(2), "HP missing at the end": `${(r.missing / r.fights).toFixed(1)}, ${plain(r.missing, r.hpHad)} of the party's`, "mean of the heroes' d20s": (r.heroSum / r.heroDice).toFixed(3), "of the monsters'": (r.foeSum / r.foeDice).toFixed(3) });
/** Morale in words, by Mind and by threat: MORALE_FACT. */
export function moraleWords(s) {
  const by = { mind: {}, threat: {} }; for (const [k, r] of Object.entries(s.morale)) { const [m, t] = k.split(" "); if (m === "any") by.threat[t] = r; else nums(by.mind[m] ??= {}, r); } const say = r => ({ fights: r.fights, "one fled": share(r.fled ?? 0, r.fights), "one got away": share(r.away ?? 0, r.fights), "one yielded": share(r.yielded ?? 0, r.fights), "clearly outmatched": `${r.outmatched ?? 0} of ${r.creatures} creatures`, "... and fought to the death": share(r.toTheDeath ?? 0, r.outmatched ?? 0) });
  return { byMind: Object.fromEntries(["mindless", "animal", "simple", "cunning", "tactician"].filter(m => by.mind[m]).map(m => [m, say(by.mind[m])])), byThreat: Object.fromEntries(THREAT.filter(t => by.threat[t]).map(t => [t, say(by.threat[t])])) };
}
/** The second score for people. plan: the heroes played by a party plan: a party beaten below Severe is then a thing to watch, not a fault (sometimes the dice just go badly: the owner), and even terms are no fault either. */
export function score2Words(s, { plan = false } = {}) {
  const by = {}; for (const [k, r] of Object.entries(s.cells)) nums(by[k.split(" ")[1]] ??= {}, r); const threats = [...THREAT.filter(t => by[t]), ...Object.keys(by).filter(t => !THREAT.includes(t))], levels = [...new Set(Object.keys(s.cells).map(k => Number(k.split(" ")[0])))].sort((a, b) => a - b), lost = severeLosses(s);
  const why = w => { const l = lost.filter(x => x.why === w); return `${l.length}${l.length ? `; ${l.slice(0, 5).map(x => `seed ${x.seed} (level ${x.level}, mean ${x.mean.toFixed(2)} of ${x.dice} d20s, chance of so low ${pc(x.chance)}${x.rate === null ? "" : `, ${(100 * x.rate).toFixed(0)} wastes for 100 turns against ${(100 * x.usual).toFixed(0)}`})`).join("; ")}` : ""}`; };
  return { outcomes: { byThreat: Object.fromEntries(threats.map(t => [t, outcome(by[t])])), byLevelAndThreat: Object.fromEntries(levels.flatMap(l => threats.filter(t => s.cells[`${l} ${t}`]).map(t => [`level ${l}, ${t}`, outcome(s.cells[`${l} ${t}`])]))) },
    [plan ? "watched: a party beaten below Severe" : "never-event: a party beaten below Severe"]: Object.fromEntries(threats.filter(t => NEVER_AT.includes(t)).map(t => [t, `${by[t].beaten} of ${by[t].fights}${s.never[t] ? `; ${s.never[t].slice(0, 5).map(([q, l]) => `seed ${q} (level ${l})`).join(", ")}` : ""}`])),
    "Severe fights lost": { ordinaryDice: ORDINARY, all: lost.length, "cold dice": why("cold dice"), "of those, wasteful too": lost.filter(x => x.cold && x.wasteful).length, "wasteful play": why("wasteful play"), [plan ? "lost on even terms" : "lost on even terms (wanted: none)"]: why("even terms"), ...(lost.some(x => x.why === "play not scored") ? { "play not scored": why("play not scored") } : {}) },
    morale: moraleWords(s),
    spent: Object.fromEntries(threats.map(t => [t, spent(by[t])])),
    whatBecameOfEach: Object.fromEntries(["mindless", "animal", "simple", "cunning", "tactician"].filter(m => s.facts[m]).map(m => [m, Object.fromEntries(Object.keys(FACT).map(k => [k, s.facts[m][k] ?? 0]))])), field: Object.fromEntries(Object.keys(FIELD).map(k => [k, s.field[k] ?? 0])) };
}
