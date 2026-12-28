/* NAMED MISTAKES (--mistakes, step N6). What each is, who makes it, how much it gives up for it and how often it should show stand in MISTAKES (brain.table.mjs); this file plays them.
   THE RULE. As a creature's turn begins and it is about to fight (not running, yielding, on guard, at bay, held, or with someone in its grip: there its own way rules), it lays its plain turn, as without --mistakes. Then, for each mistake it is given to, in the table's order:
     1. is the cause there? A fact out of its packet or its own fight memory (CAUSES). No cause, no mistake, and no chance is counted
     2. it lays the turn the mistake would make of it: the same mind with its eyes on one foe (`err.t`) and some of its weights bent (`err.row`), or one single step first (pride, cruelty). It is always a turn its own mind can lay, never a random one, so it breaks no rule and strikes nobody of its own side
     3. would anyone see a difference? If not, nothing shows
     4. is it a mistake at all? A turn that is better than the plain one, by the mind's own reckoning, is none: the plain turn stands. (`price`: "safety" is another coin)
     5. what does it cost, in the damage the mind itself expects, against what this Mind gives up for it (`pull`)? Clearly less: the mistake is its turn. Clearly more: it keeps its head. Within CLOSE of that: a die, one in two, out of the fight's seed (`toss`), so no other die moves
   AGAINST AN ORDER (--bands) the order of say decides (SAY: temper, order). Where the order wins, no mistake draws it off. Where temper wins (Loose), it goes where its temper takes it, and the order is told as ignored for that; a mistake as well only when that turn is not better than the one its own mind would have laid.
   The first that shows is the one of that turn; whatever it plans again in that turn it plans in the same way.
   "The wrong save" is another matter: it is no choice but ignorance, so whether it WAS the wrong one the mind can't know. `judged` asks the hero's real card, after the mind is done, for the record only.
   HONEST: `err`, the causes and the plans are worked out while `st` holds only what this creature knows (packet.mjs). */
import { AIM, C, DO, areaReady, caught, caughtIds, gap, has, nameOf, oneOk, pace, put, st, up } from "./engine.mjs";
import { arm, best, keep, lay, looks, me, nearestHit, reachOf, strikeOf, toss, used, watched, weigh, worthOf } from "./brains.mjs";
import { CLOSE, MISTAKES, PACK, PRONE, TEMPERS, TEMPER_OF, over } from "./brain.table.mjs";
import { INTENT } from "./intents.mjs";
import { following, sayOf } from "./bands.mjs";
import { mark } from "./natures/marks.mjs";
import { gapFt } from "./rules.mjs";

/** What bends the mind while a mistake's turn is being laid. t: the only foe that counts, or -1; row: whose `bends` stand over its weights, or null; blind: its power goes at whoever is nearest; skip: but for these, whom it has seen resist. */
export const err = { t: -1, row: null, blind: false, skip: null };
const BENT = new Map(MISTAKES.map(r => [r, new WeakMap()]));
/** A creature's weights with a mistake's own over them. thirds: how brains.mjs sorts what it does in place of a third Strike. */
export function bent(w, row, thirds) { const m = BENT.get(row); let b = m.get(w); if (!b) { b = { ...w, ...row.bends }; b.thirds = thirds(b); m.set(w, b); } return b; }

/** A creature's memory of its mistakes, in its fight memory (w.mk). */
export const newErrs = () => ({ turn: -1 /* the turn it last asked itself in */, on: -1, t: -1 /* the mistake this turn is, and at whom */, at: 0 /* how much of the notebook's hurts it has looked at */, run: MISTAKES.map(() => 0) /* turns running it has made each */, spell: MISTAKES.map(() => 0) /* turns running its temper had its way, whether it was a mistake or only an order left */, cost: 0 /* what this turn's gives up */, was: [] /* [foe, x, y]: who stood within its reach as its last turn ended */, shrugs: [] /* [foe, power, round]: who withstood what */, leads: false /* it is the one the others look to */, told: -1, tell: [] });
/** Its turn is over (packet.mjs, on the engine's state): whom it perceives within its reach, for `ran`. */
export function stood(i, m, senses) { m.was.length = 0; if (up(i)) for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j) && gap(i, j) <= Math.max(5, st.card[i].reach) && senses(i, j)) m.was.push([j, st.x[j], st.y[j]]); }

/* ---- who is given to what ---- */
export const temperOf = c => TEMPER_OF[c.name] && c.nature && !c.nature.written ? TEMPER_OF[c.name] : c.nature ? c.nature.temper.is : TEMPERS.find(r => r.is(c)).temper;
const GIVEN = new WeakMap();
/** The mistakes a creature is given to, as places in MISTAKES: by its Mind, its Discipline and its temper together. A nature of its own file (natures/all) names some itself: one it is prone to it has whatever its temper, one it never makes it hasn't; the rest as for a creature without a nature. */
/** What a mistake is worth to it, in blows. One whose own nature says it is given to this very mistake makes it sooner than its Mind and temper alone would (PRONE; N8f: eleven natures named overreach, and two of their creatures ever did it). */
export const pullOf = (c, r) => r.pull[c.mind] * (c.nature?.written && c.nature.mistakes?.[r.name] === "prone" ? PRONE : 1);
export function givenTo(c) { let l = GIVEN.get(c); if (!l) GIVEN.set(c, l = c.construct ? [] : MISTAKES.map((r, k) => k).filter(k => { const r = MISTAKES[k], w = c.nature?.written ? c.nature.mistakes : null; if (w && r.minds.includes(c.mind) && r.disciplines.includes(c.discipline) && w[r.name]) return w[r.name] === "prone"; return r.minds.includes(c.mind) && r.disciplines.includes(c.discipline) && r.tempers.includes(temperOf(c)) && (c.nature && !w ? !r.natures || r.natures.includes(c.name) : !r.tenOnly); })); return l; }

/* ---- the pack (PACK in brain.table.mjs) ---- */
/** Is its pack on somebody, and not on t? Friends within reach of a foe, or the one they were last seen to go for. */
export function straysFrom(i, t) { if (st.card[i].discipline !== "pack") return false; const on = j => { let n = st.mark[st.side[i]] === j ? 1 : 0; for (let k = 0; k < st.n; k++) if (k !== i && !foe(i, k) && up(k) && !st.gave[k] && gap(k, j, st.card[k].reach) <= Math.max(5, st.card[k].reach)) n++; return n; }; if (on(t)) return false; for (let j = 0; j < st.n; j++) if (j !== t && fair(i, j) && on(j)) return true; return false; }

/* ---- the causes: whom each points at, or -1 ---- */
const foe = (i, j) => st.side[j] !== st.side[i], fair = (i, j) => foe(i, j) && up(j) && !st.gave[j];
const nearest = (i, test) => { let b = -1, d = 1e9; for (let j = 0; j < st.n; j++) if (fair(i, j) && gap(i, j) < d && test(j)) { d = gap(i, j); b = j; } return b; };
/* how many more of the others than of its own friends stand within ten feet of a place, itself and t left out */
function crowdAt(i, t, x, y, size) { let n = 0; for (let j = 0; j < st.n; j++) if (j !== i && j !== t && up(j) && !st.gave[j] && gapFt(x, y, size, st.x[j], st.y[j], st.sz[j]) <= 10) n += foe(i, j) ? 1 : -1; return n; }
/* "whoever hurt this one last, once it really stings": a nature that says so goes for that one before it runs after others or crowds in (seen.mjs: the ogre hit back in 75 of 100 turns without its mistakes, and in 54 with them) */
const grudge = (i, w) => w.stung >= 0 && st.card[i].nature != null && weigh(i).pStung > 0;
export const CAUSES = {
  /* "when it was just hurt by its foe": a blow of a tenth of its HP or more since its last turn began; the worst, the latest of those as bad */
  stung: (i, w, m) => { let b = -1, s = 1; for (const h of w.hurts) if (h.at > m.at && h.by >= 0 && h.s >= Math.max(2, s) && fair(i, h.by)) { b = h.by; s = h.s; } return b >= 0 && s < PACK.stings && straysFrom(i, b) ? -1 : b; },
  /* "It tries to frighten the one who has already shrugged it off": since its last turn */
  shrugged: (i, w, m) => { const h = m.shrugs.at(-1); return h && h[2] >= st.round - 1 && fair(i, h[0]) && again(i, m) >= 0 ? h[0] : -1; },
  /* "It Strikes someone who has fallen ... It enjoys it", while whoever last stung it isn't in its reach. (At first: while nothing had hurt it since its last turn; in a fight that is hardly ever so, and seen.mjs saw its blows at the fallen go from 12 in 100 to 2) */
  lying: (i, w, m) => { if (st.attacks || me.left < 2 || w.stung >= 0 && gap(i, w.stung, st.card[i].reach) <= st.card[i].reach) return -1; for (let j = 0; j < st.n; j++) if (foe(i, j) && !st.dead[j] && st.out[j] && gap(i, j, st.card[i].reach) <= st.card[i].reach) return j; return -1; },
  /* "when its foe is nearly down": it looks at death's door, is near enough to be struck this turn, and isn't free for the taking: more of the others than of its own friends stand near that one, or it is itself under the eyes of a Reactive Strike it has seen. (That second half came after the first count, for seed 4: see `risk`) */
  nearlyDown: i => nearest(i, j => looks(i, j) < .25 && (crowdAt(i, j, st.x[j], st.y[j], st.sz[j]) > 0 || watched(i, me.x, me.y)) && gap(i, j) <= 5 * pace(i) * (me.left - 1) + Math.max(5, reachOf(i))),
  /* "a foe that runs": it stood within reach as the last turn ended, has gone ten feet or more since, and is out of reach by three squares or more */
  ran: (i, w, m) => { if (grudge(i, w)) return -1; if (w && st.card[i].nature && st.card[i].nature.lost.is !== "follows") return -1; return nearest(i, j => gap(i, j) >= 15 && m.was.some(q => q[0] === j && gapFt(q[1], q[2], 1, st.x[j], st.y[j], 1) >= 10)); },
  /* "when the band has no leader": nobody it looks to stands, two others are up, and so many of them are at one foe already */
  crowding: (i, w, m, r) => { if (grudge(i, w) || w.led /* --bands: somebody leads its band */ || m.leads || w.boss >= 0 && w.bossUp) return -1; let pals = 0, b = -1, most = (st.card[i].nature && (!st.card[i].nature.written || st.card[i].nature.mistakes[r.name] === "prone") ? 1 /* "Two ogres go after the same small victim" */ : r.crowd) - 1; for (let k = 0; k < st.n; k++) if (k !== i && !foe(i, k) && up(k) && !st.gave[k]) pals++; if (pals < 2) return -1;
    for (let j = 0; j < st.n; j++) { if (!fair(i, j)) continue; let n = 0; for (let k = 0; k < st.n; k++) if (k !== i && !foe(i, k) && up(k) && !st.gave[k] && gap(k, j, st.card[k].reach) <= Math.max(5, st.card[k].reach)) n++; if (n > most) { most = n; b = j; } } return b; },
  /* "because it has not yet seen that hero resist": it has a power that asks one foe for a save */
  unseen: (i, w, m) => { const c = st.card[i]; return c.areas.some((a, k) => a.type === "one" && a.save && !a.needs && a.cost <= me.left && areaReady(i, k)) ? nearest(i, j => !m.shrugs.some(h => h[0] === j)) : -1; }
};
/* the power that was shrugged off, if it can be used at that one again from here */
function again(i, m) {
  const [t, name] = m.shrugs.at(-1), c = st.card[i], k = c.areas.findIndex(a => a.name === name && a.save && !a.needs), a = c.areas[k]; if (k < 0 || !areaReady(i, k) || a.cost > me.left) return -1;
  if (a.type === "one") return oneOk(i, k, t, me.x, me.y) ? k : -1; if (a.type !== "emanation") return -1; const g = caught(i, k, me.y * AIM + me.x, me.x, me.y); return caughtIds.includes(t) && (!g.friends || weigh(i).areaFriends > 0) ? k : -1;
}

/* ---- a plan, seen from outside ---- */
const AT_B = new Set([DO.STRIKE, DO.TRIP, DO.GRAPPLE, DO.SHOVE, DO.DISARM]), MOVES = new Set([DO.STRIDE, DO.STEP, DO.CRAWL]), MANY = -2;
/** Whom the plan as written goes for first: a foe, MANY (an area), or -1; how near it ends to t; and its kinds of step, in a row. */
export function seen(i, t) {
  const c = st.card[i]; let aim = -1, x = st.x[i], y = st.y[i], steps = ""; for (let k = 0; k < st.pn; k++) { const kind = st.pk[k], a = st.pa[k], b = st.pb[k]; steps += `${kind} `; if (MOVES.has(kind)) { x = a; y = b; } if (aim !== -1) continue;
    if (AT_B.has(kind)) aim = b; else if (kind === DO.DEMORALIZE || kind === DO.PREY) aim = a; else if (kind === DO.AREA) { const T = c.areas[a].type; if (T === "one") aim = b; else if (T !== "mend" && T !== "boon") aim = MANY; } else if (kind === DO.TRAMPLE) aim = MANY; }
  return { aim, steps, x, y, near: t < 0 ? 0 : gapFt(x, y, st.sz[i], st.x[t], st.y[t], st.sz[t]) };
}
/* "steps or strikes past safety": it ends where the others outnumber its friends by more than they would after its plain turn (whom it strikes left out), or walks off under the eyes of one it has seen use Reactive Strike. (Seed 4: three round one who was nearly down, and a fourth ran in to finish him: nobody would call that overreaching. Nor one that only strikes from where it stands: seed 263) */
function risk(i, p) { return Math.max(0, crowdAt(i, p.aim, p.x, p.y, st.sz[i])) + ((p.x !== st.x[i] || p.y !== st.y[i]) && (watched(i, st.x[i], st.y[i]) || watched(i, p.x, p.y)) ? 1 : 0); }
/* ... or keeps its shield down for one more blow */
const bares = (wrong, plain) => plain.steps.split(" ").includes(`${DO.RAISE}`) && !wrong.steps.split(" ").includes(`${DO.RAISE}`);
/* does it look like the mistake, and unlike the plain turn? */
function shows(i, r, t, plain, wrong) {
  if (!wrong.steps || !(wrong.aim === t || wrong.aim === MANY || wrong.aim < 0 && wrong.near < gapFt(st.x[i], st.y[i], st.sz[i], st.x[t], st.y[t], st.sz[t]))) return false;
  return r.key === "overreach" ? (wrong.x !== st.x[i] || wrong.y !== st.y[i]) && risk(i, wrong) > risk(i, plain) || bares(wrong, plain) : plain.aim !== t && !(plain.aim < 0 && plain.steps === wrong.steps && plain.near === wrong.near);
}
/* the mind lays a turn under a mistake */
function under(r, t, go, m) { err.row = r; if (r.key === "blind") { err.blind = true; err.skip = m.shrugs.map(h => h[0]); } else err.t = t; try { go(); } finally { err.row = null; err.t = -1; err.blind = false; err.skip = null; } }
/* what a mistake that is one step only puts first; the rest of the turn it thinks out afterwards. What that step takes from the plain turn, in damage; null: it can't */
const FIRST = {
  pride: (i, t, m, plain) => { const k = again(i, m), c = st.card[i]; if (k < 0) return null; put(DO.AREA, k, c.areas[k].type === "one" ? t : me.y * AIM + me.x); return plain * Math.min(1, c.areas[k].cost / me.left) - worthOf(i); },
  gloat: (i, t, m, plain) => { arm(i); const f = nearestHit(i, me.x, me.y, 1), s = f >= 0 && up(f) ? best(i, f, me.x, me.y, 0, 1, 1) : -1; let cost = plain / me.left; if (s >= 0) { const pn = st.pn; put(DO.STRIKE, s, f); cost = worthOf(i); st.pn = pn; } st.maul = 1; const k = best(i, t, me.x, me.y, 0, 1, 1); st.maul = 0; if (k < 0) return null; put(DO.STRIKE, k, t); return cost; }
};
/* one with a nature errs only while it is about fighting somebody; one without, unless it is at bay */
const free = (i, w) => !st.holds[i] && !has(i, C.FLEEING) && (!over(sayOf(i), "about", "temper") || !st.card[i].nature ? w.intent !== INTENT.STAND : w.intent === INTENT.DOWN || w.intent === INTENT.SHOOT || w.intent === INTENT.HINDER || w.intent === INTENT.SEIZE && w.meal < 0 && st.card[i].nature.wants.is === "a meal");

/** A creature's turn, with its mistakes. go: how its mind lays its turn from where it is (`me`). */
export function errs(i, w, go) {
  const m = w.mk; if (m.turn === st.turns) { const r = m.on < 0 ? null : MISTAKES[m.on]; if (r && (r.key === "blind" ? CAUSES.unseen(i, w, m) >= 0 && !m.shrugs.some(h => h[0] === m.t) : fair(i, m.t))) return under(r, m.t, go, m); m.on = -1; return go(); }
  m.turn = st.turns; m.on = m.t = -1; m.cost = 0; const mine = givenTo(st.card[i]), ran = m.spell, told = m.run; m.run = MISTAKES.map(() => 0); m.spell = MISTAKES.map(() => 0);
  const causes = mine.length && free(i, w) ? mine.map(k => [k, ran[k] < MISTAKES[k].most ? CAUSES[MISTAKES[k].cause](i, w, m, MISTAKES[k]) : -1]).filter(c => c[1] >= 0) : []; for (const h of w.hurts) m.at = Math.max(m.at, h.at); if (!causes.length) return go();
  const blow = strikeOf(weigh(i), st.card[i].level), at = { ...me }, was = { ...w }, cells = st.cells.slice(), done = { ...used }, bare = keep(), again_ = () => { Object.assign(me, at); Object.assign(w, was); st.cells.set(cells); Object.assign(used, done); lay(bare); };
  go(); const plain = keep(), after = { ...w }, worth = worthOf(i), order = following(i);
  for (const [k, t] of causes) { const r = MISTAKES[k], blind = r.key === "blind", off_ = !blind /* no choice, but ignorance */ && order !== null && order.off(t); if (off_ && order.firm) { m.tell.push([k, 0, t]); continue; }
    const own = off_ && order.own, looked = (lay(plain), seen(i, t)), alone = own ? (lay(own.plan), seen(i, t)) : looked; again_(); let cost = 0, one = FIRST[r.key], n = st.pn;
    if (one) { cost = one(i, t, m, worth); if (cost === null || plain.n > n && plain.k[n] === st.pk[n] && plain.b[n] === st.pb[n]) { m.tell.push([k, 0, t]); continue; } }
    else { under(r, t, go, m); cost = worth - worthOf(i); if (r.key === "blind") { if (!throwsBlind(i, m) || cost > pullOf(st.card[i], r) * blow) continue; } else if (!shows(i, r, t, looked, seen(i, t))) { m.tell.push([k, 0, t]); continue; } }
    /* better than what it is measured by, by its own reckoning: no mistake. Off an order it goes all the same (temper before order), and only the order tells of it */
    const than = own ? cost + own.worth - worth : cost, wrong = one ? than >= -1e-9 : (r.price === "safety" || than >= -1e-9) && (blind || !own || shows(i, r, t, alone, seen(i, t))); if (!wrong && !own) { if (!blind) m.tell.push([k, 0, t]); continue; }
    const off = cost / blow + (t >= 0 && !blind && !one && straysFrom(i, t) ? PACK.strays : 0) - pullOf(st.card[i], r), how = r.key === "blind" || off < -CLOSE ? 1 : off > CLOSE ? 0 : toss(i, 2, 4) ? 2 : 3; if (!blind && (wrong || how === 0 || how === 3)) m.tell.push([k, how, t]); if (how === 0 || how === 3) { continue; }
    mark(i, "mistakes", r.name); mark(i, "temper"); if (off_) order.slips(); m.on = one ? -1 : k; m.t = blind ? throwsAt(i, m).t : t; m.cost = than; m.spell[k] = ran[k] + 1; if (wrong) m.run[k] = told[k] + 1; return; }
  again_(); lay(plain); Object.assign(w, after);
}
/* its plan throws a power that asks one foe for a save at one it hasn't seen resist: that foe, or null */
function throwsAt(i, m) { for (let k = 0; k < st.pn; k++) if (st.pk[k] === DO.AREA) { const a = st.card[i].areas[st.pa[k]]; if (a.type === "one" && a.save && !a.needs /* one it holds, or has just hit, is no choice */ && !m.shrugs.some(h => h[0] === st.pb[k])) return { t: st.pb[k], a }; } return null; }
const throwsBlind = (i, m) => throwsAt(i, m) !== null, BLIND = MISTAKES.findIndex(r => r.key === "blind");
/** What the engine is to tell of (packet.mjs asks, on the engine's own state, once the mind is done): [which, how, the words when it shows]. Here, and only here, the save of a hero's real card is looked at. */
export function judged(i, m) {
  const out = m.tell.map(([k, how, t]) => [k, how, how === 1 || how === 2 ? `${MISTAKES[k].name}: ${nameOf(t)}, because ${MISTAKES[k].why}${how === 2 ? " (a close call)" : ""}.` : null]); m.tell.length = 0;
  if (m.told !== st.turns && m.on === BLIND && m.turn === st.turns) { const q = throwsAt(i, m); if (q) { m.told = st.turns; const s = st.card[q.t].saves, bad = s[q.a.save] >= Math.max(s.fortitude, s.reflex, s.will); out.push([BLIND, bad ? 1 : 0, bad ? `${MISTAKES[BLIND].name}: ${q.a.name} at ${nameOf(q.t)}, who is best at just that, because ${MISTAKES[BLIND].why}.` : null]); } }
  return out;
}
/** Is a blow at the fallen a mistake with a cause for this one, and so no roll (intent.mjs)? */
const GLOAT = MISTAKES.findIndex(r => r.key === "gloat");
export const gloats = c => givenTo(c).includes(GLOAT);
