/* WHAT A CREATURE WITH A WRITTEN NATURE IS ABOUT (--natures), and what it does about it. The owner's goal: each monster behaves as that monster should, as realistically as possible, clever or not. Nothing here is chosen because it wins.
     natured(set)   the same fight with each of the ten's cards carrying its nature (natures/first-ten.struct.mjs); every other card is the very same object, so that creature's brain is untouched
     act(i)         one creature's turn: `notice` (what has happened since it last looked), `decide` (one intent, held), then the way of acting that goes with it. brains.mjs calls it; what it writes is a plan like any other
   ONE INTENT, HELD. It lives in the creature's own fight memory (`st.will`, kept by packet.mjs) from turn to turn. It is weighed again only when something happened that the creature could perceive (CAUSE in intents.mjs), and then only as its next turn
   begins: the new one takes over if it is the best at that moment. To flee and to yield don't wait. Whom it goes for is another thing: a leaning, weighed each turn (`goesFor`), except for one it holds.
   HOW ONE IS CHOSEN: the first rank of the nature's `intents` in which one is open; inside a rank the likeliest (WHEN gives 0: not open, or how likely).
   HONEST: while this runs `st` holds only the packet and the notebook (packet.mjs) and `st.will` only what the creature saw, felt or did. The numbers are the table's (NATURE_ROWS). */
import { crouching, inHole, pullOf } from "./layers.mjs";
import { shrugged, AIM, C, DO, GOAL, MAX, POOLS, STRIKES, areaReady, canHold, canRaise, caught, caughtIds, clearPlan, dist, flood, foeGap, gap, gapTo, has, leg, movesTo, oneOk, open, pace, put, putWay, st, standable, stepCost, stuck, up, wing, sparesDown, mobOf, sheltered } from "./engine.mjs";
import { airWay, fliesOff, wings } from "./flying.mjs";
import { tripPays, afar, area, arm, best, hard, fighter, grip, heldFast, looks, me, named, namedFar, nearestHit, pickTurn, reachOf, reaches, runOf, search, shoot, spare, start, strikes, threatens, toss, tryEscape, weigh } from "./brains.mjs";
import { ARRIVES, ASKS, AT_DOOR, FETCH, FLIGHT, HUNTS, LADDERS, LAGS, LIVES, MORALE, ODDS, PLEADS, POST, READS, STANDS, SURRENDER, TIES, alarm, noFighter } from "./brain.table.mjs";
import { CAUSE, CAUSE_WORDS, INTENT, INTENT_KEY, INTENT_WORDS, THINNED } from "./intents.mjs";
import { Dice, canTrip, gapFt } from "./rules.mjs";
import { BOUND, CELLS, TRUNK, W } from "./maps.mjs";
import { err, errs, gloats, temperOf } from "./mistakes.mjs";
import { bound, calledBack, callsBack, heed, holding, sentOff } from "./bands.mjs";   /* --bands: the order it has heard */
import { frighten, newFear, quails } from "./fear.mjs";
import { mark } from "./natures/marks.mjs";   /* which picks are played: counted, never read */
import { SILENT } from "./natures/schema.mjs";
import { LINES, STRUCT } from "./natures/first-ten.struct.mjs";

export const NATURES_OF = STRUCT, FAR = 400;
const other = new WeakMap();
/** The same fight, its monsters carrying their natures. */
export function natured(set, written = null /* --natures-all: natures/all.mjs, loadAll */) { if (written) return { ...set, cards: set.cards.map(c => (!c.role && written.of(c)) || carry(c)) }; return { ...set, cards: set.cards.map(carry) }; }
function carry(c) { const n = !c.role && STRUCT[c.name]; if (!n) return c; let k = other.get(c); if (!k) other.set(c, k = { ...c, mind: n.mind.is, discipline: n.discipline.is, nature: n, lines: LINES[c.name] }); return k; }

/* ---- its own fight memory ---- */
/** What it starts a fight with. post: { x, y, feet, hx, hy } for one that guards a place: its middle, and where it stands there itself. */
export const newWill = (post = null, others = -1 /* how many of its side came with it: those who fall before its own first turn were of it too (seen.mjs, goblins, kin, seed 1) */) => ({ intent: INTENT.NONE, cause: 0, word: null, why: null, news: false, posted: false,
  aim: -1 /* whom it was at last */, prize: -1 /* whom it holds */, meal: -1, mealX: -1, mealY: -1 /* the one it brought down, and where */, post, turn: -1, turns: 0 /* its own so far */, waited: 0, stood: -1 /* the turn it found no way out */, clung: -1 /* the turn it would have broken off but for the one in its grip */, shook: -1 /* the turn it last shook that one */, seen: true, next: null /* an intent that rests on one turn's hurt alone, waiting for its next turn (decide) */, landed: [] /* of its last turns with an attack in them (ODDS.of): did it do somebody harm */, lost: new Int8Array(MAX) /* 1: that friend is down, has yielded or is gone, and it saw that, saw the body or was told (packet.mjs: learn). One merely out of sight is not lost */, missed: new Int8Array(MAX) /* 1: that friend has left the map, and it had its one look at that: it didn't see it go */,
  hp: -1, began: others, pals: others, bossUp: true, down: new Int8Array(MAX) /* 1: that foe lay there when last looked at */, known: new Int8Array(MAX) /* 1: it perceived that foe */, met: new Int8Array(MAX) /* 1: it has ever perceived that foe */, beaten: new Int8Array(MAX) /* 1: it saw that foe lie there, and never up again: also once it is dead */, blows: 0 /* how much of the notebook it has gone through */, foes: [] /* who has hurt it */, stung: -1, defier: -1, slipped: 0, tried: 0, worked: 0, vain: 0 /* its turns in a row in which it tried something, did nobody any harm and was hurt: told by packet.mjs */, turnHp: -1, pleas: 0 /* how many of its side have yielded */, attacked: 0 /* struck at, hit or not (one with a post) */, broke: 0 /* its morale has turned: the causes, as bits */, causes: [], heldHurt: 0 /* hurt since it last weighed its intent */, harmed: 0 /* ... before this turn */, happened: [],
  dread: [] /* what it saw or felt since its last turn that can frighten or hearten it (packet.mjs) */, fear: newFear() /* fear.mjs */,
  mk: null /* its mistakes (mistakes.mjs), only with --mistakes */,
  /* a nature of its own file (N8f) */ powered: [], poweredAt: -1 /* which of its named powers it has used this turn */, gaps: null, letsGo: false /* it wants to be left alone, and they are leaving */,
  led: false /* --bands: somebody leads its band */,
  /* fleeing (N8b) */ helpAt: null /* the squares by which others of its side can be fetched, while there are any (the setting `help`) */, forHelp: false /* it makes for those */, runner: -1 /* who of its side it knows to be on the way there */, nobody: 0 /* it would have gone, but there is nobody to fetch */, noFetch: -1 /* the turn it found no way there */, leads: false /* the others look to it */, left: -1 /* the turn it left the errand to a freer one */, sentOnce: null /* whom it has sent already, as a leader */, calledFor: null /* for whose sake it has called them back */, told: null /* what of this is still to be told: [cause, how] (E.FETCH) */, fed: 0 /* it has seen a foe go down beside it */, den: false /* it stood near a guarded square */, returned: false /* it has been away and is back */, came: null /* it has just come (fetched, or back again) and has not weighed yet what it finds: { how, all: what weighed on it } (packet.mjs: arrives, think) */, wentBack: false /* it came, looked and turned back */, before: 0 /* how many of its side it knew to be lost before it came itself */,
  /* put here by packet.mjs each time it thinks, out of its packet and notebook */ exits: new Set(), gear: new Int8Array(MAX), boss: -1, hurts: [],
  /* for the turn being planned */ only: null, how: null });

const foe = (i, j) => st.side[j] !== st.side[i], here = (i, j) => foe(i, j) && !st.dead[j], lies = (i, j) => here(i, j) && st.out[j] === 1, anyUp = i => { for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j)) return true; return false; };
/* the others of its side, less those it knows to be lost; and how many of those have laid down their arms */
const pals = (i, w) => { let n = w.began + w.before; for (let j = 0; j < st.n; j++) if (j !== i && !foe(i, j) && w.lost[j]) n--; return Math.max(0, n); };
/* what it knew of a friend's strength while it had him before its eyes: once he is dead his card tells it nothing any more */
const knewOf = (w, j) => { const b = st.card[j]; w.knew ??= []; if (b.might !== undefined && !st.dead[j]) w.knew[j] = { might: b.might }; return w.knew[j] ?? null; };
const plead = (i, w) => { let n = 0; for (let j = 0; j < st.n; j++) if (j !== i && !foe(i, j) && w.lost[j] && up(j) && st.gave[j]) n++; return n; };
const inPlace = (j, x, y, feet) => gapFt(x, y, 1, st.x[j], st.y[j], st.sz[j]) <= feet;
/* it lies hidden, strikes out of the dark ("Hidden Movement"), and nobody is near enough yet */
const waitsDark = (i, w) => !!st.card[i].dark && st.hid[i] === 1 && !w.heldHurt && !intruder(i, w);
const intruder = (i, w) => { if (!w.post) return false; /* a scenario may give one that guards its place no post: then nobody enters it */ if (st.card[i].dark && st.hid[i]) return foeGap(i, st.x[i], st.y[i]) <= 5 * pace(i) + 5 || w.waited >= LIES && packAt(i);   /* whoever strikes out of the dark lets them come: a Stride and two blows, or its friends have been fighting for a while (2027-01-01) */ for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && inPlace(j, w.post.x, w.post.y, w.post.feet)) return true; return false; };

/* THE FIGHT IS BEHIND HIM (a trial, SIM_LAYERS=1): a watch who is nobody's soldier, a loose band's, doesn't stand at an empty track while his camp is cut down: when for AFAR.turns turns running every foe he knows of, by sight, by ear or from memory, is more than AFAR.feet from his post, he leaves it and goes. The drilled and the trained stay until told, and so do beasts, the mindless, and whoever wants above all to keep his place. In the night camp, raided from the back, the watch stood idle for 102 of 576 orc turns (2026-12-30). A noise far off still draws him: that is what a ruse is for. FIRST GUESSES */
const AFAR = { feet: 60, busy: 30, turns: 2 };   /* busy: a foe with one of his band beside him isn't coming for the track, until he is this near */
function behind(i, w) { const c = st.card[i], p = w.post; if (!st.walks || c.mind === "mindless" || c.mind === "animal" || ["drilled", "trained"].includes(c.discipline) || (c.traits ?? []).includes("construct") || ["its place kept", "its orders"].includes(c.nature?.picks?.wants)) return false;
  let known = 0, near = 0; const at = (x, y, busy) => { known++; if (gapFt(p.x, p.y, 1, x, y, 1) <= (busy ? AFAR.busy : AFAR.feet)) near++; }, mate = j => { for (let k = 0; k < st.n; k++) if (k !== i && !foe(i, k) && up(k) && !st.away[k] && !st.gave[k] && gap(j, k) <= 5) return true; return false; }; for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.away[j]) at(st.x[j], st.y[j], mate(j)); if (!known) for (const q of st.seek ?? []) if (q >= 0) at(q % W, (q - q % W) / W);
  w.behind = known && !near ? (w.behind ?? 0) + 1 : 0; return w.behind >= AFAR.turns; }

/* a guard who is hurt in his place by somebody who isn't in it (POST): the bounds of his place give */
function presses(i, w) { const p = w.post, c = st.card[i]; p.own ??= p.feet; p.pressed ??= 0; p.feet = p.own; const none = w.heldHurt && !intruder(i, w);
  /* how far from its place the nearest foe is that it knows of */
  let near = 1e9; if (none) for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.away[j]) near = Math.min(near, gapFt(p.x, p.y, 1, st.x[j], st.y[j], st.sz[j]));
  /* without a mind, or with an animal's, it can't weigh a ruse: whoever hurts it is an intruder to it, and its place reaches to them at once (POST.mindless feet at most); it minds them for POST.minds turns after the last hurt, then it is back to its own bounds */
  if (c.mind === "mindless" || c.mind === "animal") { if (none && near <= POST.mindless) { p.pressed = POST.minds; p.far = near; } else if (!w.heldHurt) p.pressed = Math.max(0, p.pressed - 1); if (p.pressed > 0 && p.far) p.feet = Math.max(p.own, p.far); return; }
  if (!w.heldHurt) p.pressed = Math.max(0, p.pressed - 1); else if (none) p.pressed++; p.feet = p.own + Math.min(POST.most, POST.presses * p.pressed);
  /* one rush (a Stride and its reach) gets it to them: that costs it nothing, and it goes the first time */
  if (none) { let rush = 1e9; for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.away[j] && gap(i, j) <= c.speed * POST.rush + Math.max(5, reachOf(i))) rush = Math.min(rush, gapFt(p.x, p.y, 1, st.x[j], st.y[j], st.sz[j])); if (rush < 1e9) p.feet = Math.max(p.feet, rush); } }

/** What has happened since it last looked: causes, into w.happened. They stay there until it has weighed its intent. */
function notice(i, w) {
  if (LAYERS && st.walks) for (let j = 0; j < st.n; j++) if (j !== i && !foe(i, j)) knewOf(w, j);
  const say = c => { if (!w.happened.includes(c)) w.happened.push(c); }, t = w.aim, n = pals(i, w), W_ = weigh(i), held = st.holds[i] ? grip(i) : -1, given = plead(i, w);
  if (w.hp < 0) w.hp = st.mx[i]; /* a blow that fell before its first turn is a blow too (N8f) */
  if (t >= 0) { if (lies(i, t) && !w.down[t]) { say(CAUSE.FELL); w.meal = t; } else if (st.dead[t] && w.known[t]) say(w.down[t] ? CAUSE.ENDED : CAUSE.GONE); }
  for (let j = 0; j < st.n; j++) if (foe(i, j) && lies(i, j) && !w.down[j] && gap(i, j) <= 10) w.fed = 1; for (let j = 0; j < st.n; j++) if (foe(i, j) && lies(i, j) && !w.down[j] && j !== t) { if (w.prize === j) { say(CAUSE.FELL); w.meal = j; } else say(CAUSE.LIES); }
  if (w.meal >= 0) { if (lies(i, w.meal)) { w.mealX = st.x[w.meal]; w.mealY = st.y[w.meal]; } else if (up(w.meal)) { say(CAUSE.ROSE); w.meal = -1; } else if (w.known[w.meal]) say(CAUSE.ENDED); }
  if (held >= 0 && w.prize < 0) { say(CAUSE.GRIPPED); w.slipped = 0; } if (held < 0 && w.prize >= 0 && up(w.prize)) { say(CAUSE.FREED); w.slipped = 1; } w.prize = held; if (held < 0) w.clung = -1;
  if (w.turn !== st.turns) { if (w.worked || held >= 0 && w.prize < 0) w.vain = 0; else if (w.tried && st.hp[i] < w.turnHp) { w.vain++; if (w.vain >= 2) say(CAUSE.VAIN); } if (w.tried) { w.landed.push(w.worked ? 1 : 0); if (w.landed.length > ODDS.of) w.landed.shift(); } w.tried = w.worked = 0; w.turnHp = st.hp[i]; }
  if (given > w.pleas) say(CAUSE.PLEA); w.pleas = given; if (w.attacked) { say(CAUSE.HIT); w.attacked = 0; w.heldHurt = 1; }
  if (n < w.pals) say(CAUSE.FRIEND); w.pals = n; if (w.boss >= 0) { const b = !w.lost[w.boss]; if (w.bossUp && !b) say(CAUSE.LEADER); w.bossUp = b; }
  if (st.hp[i] < w.hp) { say(CAUSE.HIT); w.heldHurt = 1; } w.hp = st.hp[i];
  for (const h of w.hurts) { if (h.at <= w.blows) continue; w.blows = h.at; if (h.by < 0) continue; if (h.s >= W_.stings) w.stung = h.by; if (!w.foes.includes(h.by)) { w.foes.push(h.by); say(CAUSE.NEW); w.defier = h.by; } }
  if (w.stung >= 0 && !up(w.stung)) w.stung = -1; if (w.defier >= 0 && !up(w.defier)) { if (w.intent === INTENT.HINDER) say(lies(i, w.defier) ? CAUSE.FELL : CAUSE.GONE); w.defier = -1; }
  frighten(i, w); const see = anyUp(i); if (see !== w.seen && w.turns) say(see ? CAUSE.SEEN : CAUSE.LOST); w.seen = see;
  if (LAYERS && w.post && w.turns && w.turn !== st.turns && behind(i, w)) { w.post = null; say(CAUSE.AFAR); }
  if (w.post && w.turn !== st.turns) presses(i, w); if (w.post && w.turns) { const in_ = intruder(i, w); if (w.intent === INTENT.LURK && in_) say(CAUSE.ENTERED); if (w.intent === INTENT.GUARD && !in_) say(CAUSE.CLEARED); }
  if (w.intent === INTENT.LURK && !w.post && crouching(st.card[i])) { if (!crouches(i, w)) say(w.waited >= CROUCH ? CAUSE.TIRED : CAUSE.NEAR); } else if (w.intent === INTENT.LURK && !w.post) { if (nearFoe(i, W_.pounceFeet)) say(CAUSE.NEAR); else if (w.waited >= W_.patience) say(CAUSE.TIRED); if (LAYERS && packAt(i)) say(CAUSE.SPRUNG); }
  for (let j = 0; j < st.n; j++) if (foe(i, j)) { w.down[j] = lies(i, j) ? 1 : 0; w.known[j] = st.dead[j] ? 0 : 1; if (w.known[j]) { w.met[j] = 1; w.beaten[j] = w.down[j]; } }
}
/* THE AMBUSH IS SPRUNG (SIM_LAYERS=1, 2026-12-31). Two kholo hunters lay in the brush for a whole fight, wounded too, and watched their pack cut down: whoever waited came out only to seize, never to fight. Now it comes out when somebody is near, when it is hurt, when it has waited long enough, and when a friend it hunts with has a foe within a move */
const SPRUNG = { near: 30, far: 120 };
const webs = i => st.card[i].strikes.some(s => s.web);   /* a web is thrown from where it waits, and the rock has its own rules (climbing.mjs): the owner said yes to that spider */
const packAt = i => { if (st.card[i].mind === "mindless" || webs(i)) return false; for (let j = 0; j < st.n; j++) if (j !== i && !foe(i, j) && up(j) && !st.gave[j] && !st.nap[j] && !st.hid[j] && gap(i, j) <= SPRUNG.far && foeGap(j, st.x[j], st.y[j]) <= SPRUNG.near) return true; return false; };
const LIES = 2;
/* a venomous thing in its crack (layers.mjs): it began hidden, nobody has hurt it and nobody is within a Stride and a bite of it. Its friends' fights are nothing to it. After CROUCH rounds of nobody it may come out after all */
const CROUCH = 8, crouches = (i, w) => LAYERS && !w.post && crouching(st.card[i]) && (w.intent === INTENT.LURK || !w.turns && !!st.hid[i]) && !w.heldHurt && w.waited < CROUCH && !nearFoe(i, 5 * pace(i) + 5);
const nearFoe = (i, feet) => foeGap(i, st.x[i], st.y[i]) <= feet;

/* ---- giving up ---- */
/* WHEN. The owner's two numbers (FLIGHT, brain.table.mjs, with her words): to save itself a creature runs at 15% of its health or less, once its side is clearly losing; up to 30% only with a strong further cause; above that not because the fight goes badly. Two things win over that: what its nature says earlier in its own words (`givesUp.early`), and its leader's call.
   before: what its nature says must have come about BESIDES ("when badly hurt and most of the others are down; not before"). One that began alone has no side to look at */
/* HOW MUCH OF ITS SIDE IS GONE. Elsewhere by heads, as it always was. In a real place (st.walks; Rhea, 2026-12-30: a camp over Extreme must beat a blind charge about half the time, and it lost 1 in 10
   because warriors of 6 HP died fast and the rest called their side "thinned" while chief, chanter and dog, most of its strength, still stood): by STRENGTH, each one weighing as the XP rules weigh it (double for two levels),
   and less what the foes have lost by the same count of those lying there (`lie` of `foes`): a side that has lost a third and felled half of them is not losing. */
const mightOf = j => { const k = st.will && !process.env.SIM_NO_MIGHT && process.env.SIM_LAYERS ? knewOf(st.will, j) : null; return 2 ** ((k ? k.might : st.card[j].level) / 2); };   /* a friend's own level, as it knew him (packet.mjs: might). Until 2026-12-31 every friend passed for the looker's level, and this was a count of heads after all */
export function goneShare(i, w, lie = 0, foes = 0) { if (!st.walks || process.env.SIM_HEADS) return (w.began - w.pals) / (w.began + 1); let all = mightOf(i), lost = 0; for (let j = 0; j < st.n; j++) if (j !== i && !foe(i, j)) { all += mightOf(j); if (w.lost[j]) lost += mightOf(j); } return Math.max(0, lost / all - (foes ? lie / foes : 0)); }
const halfGone = (w, W_, i = -1) => (i >= 0 ? goneShare(i, w) : (w.began - w.pals) / (w.began + 1)) >= W_.gHalf, mostOthers = w => w.began > 0 && (w.began - w.pals) / w.began > .5;
const BEFORE = { "badly hurt, and most of the others gone": w => mostOthers(w), "badly hurt, and none of the others left": w => !w.pals };
const EARLY = { "half its side": (i, w, m) => w.began > 0 && halfGone(w, m, i), "its leader": (i, w) => w.boss >= 0 && !w.bossUp, "nothing works": (i, w, m) => w.vain >= m.vainAfter, "its prize": (i, w) => w.slipped && nearFoe(i, 10), "its first hard blow": () => true, "its own wounds": () => false /* looked at by itself: `wounded` */ };
/* "its own wounds decide, whatever becomes of the others" (the pick "when badly hurt"): so it doesn't wait for its side to be losing (N8g). At FLIGHT.never or less, the owner's 30%; one of a timid temper from what counts as badly hurt to it (gBadly, else half), but over 30% only while its side is clearly losing */
const OWN_WOUNDS = "its own wounds", wounded = (i, m, part, balance) => part <= (temperOf(st.card[i]) === "timid" && balance >= FLIGHT.losing ? Math.max(FLIGHT.never, m.gBadly || .5) : FLIGHT.never) + 1e-9;
/** "Hates to let go ... a moment longer than is wise": one that would break off with someone standing in its grip holds on for the rest of that turn, and goes in its next. Not when its own wounds alone are past what it bears (seen.mjs, kin, seed 40). */
function clings(i, w) { if (w.intent === INTENT.FLEE || w.prize < 0 || !st.card[i].nature.held.is || weigh(i).gHurt * (1 - st.hp[i] / st.mx[i]) >= 1) return false; if (w.clung < 0) w.clung = st.turns; if (w.clung === st.turns) mark(i, "held"); return w.clung === st.turns; }
/* what morale weighs with, of a creature with a nature or without */
const morals = new Map();
/** The morale of one without a written nature: its row of MORALE in brain.table.mjs ({ kind, weights }; weights null: it never gives up). Read from its card once. */
export function moraleOf(c) { let m = morals.get(c); if (!m) morals.set(c, m = MORALE.find(r => r.is(c))); return m; }
/** Is it one of those who never back down (SAY: never)? */
/* one whose own entry is silent about giving up (natures/all: "entry silent") goes by its kind, as one without a nature */
const worded = c => c.nature && !c.nature.givesUp.asKind ? c.nature : null;
export const firm = c => worded(c) ? !c.nature.givesUp.is.length : moraleOf(c).weights === null;
/** Has it words to ask for mercy with? "has a language, not mindless, not animal" */
const canAsk = c => c.langs.length > 0 && c.mind !== "mindless" && c.mind !== "animal";
const mostGone = w => w.began > 0 && (w.began - w.pals) / (w.began + 1) > SURRENDER.most;
/* how beaten one looks who still stands (ODDS), and how the two sides stand against each other: from -1, all of its own, to 1, all of theirs */
const beat = l => l < .25 ? ODDS.nearly : l < .5 ? ODDS.badly : 0;
/** Both sides as far as it perceives them: how many of its foes lie there and how beaten the others look (lie), how many stand, and the balance (FLIGHT.losing). */
const sides = { lie: 0, foes: 0, stand: 0, balance: 0 };
function weighSides(i, w) {
  let lie = 0, foes = 0, stand = 0, theirs = 0, ours = 1 - beat(st.hp[i] / st.mx[i]) + pals(i, w); for (let j = 0; j < st.n; j++) { if (!foe(i, j)) { if (j !== i && !st.dead[j] && !w.lost[j] && up(j)) ours -= beat(looks(i, j)); continue; } if (!(w.met[j] || !st.dead[j] || w.foes.includes(j))) continue; foes++; if (lies(i, j) || st.dead[j] && w.beaten[j]) { lie++; continue; } stand++; theirs++; if (st.dead[j]) continue; /* out of its sight */ const b = beat(looks(i, j)); lie += b; theirs -= b; }
  return Object.assign(sides, { lie, foes, stand, balance: theirs + ours > 0 ? (theirs - ours) / (theirs + ours) : 0 });
}
/* OVERWHELMED (SIM_LAYERS=1, in a real place). The owner, of two archers behind a wall: "they should stay behind cover and shoot and retreat if they are overwhelmed" (2026-12-30). For whoever shoots until a foe is beside it, has a mind, and whose entry says nothing of giving up: the foes beside it, one who looks beaten counting for less, less each of its own who stands near. At SWAMPED.at it goes, whatever its health, unless its side is winning. This is a word about shooters: it doesn't touch what FLIGHT says of everybody else. A FIRST GUESS: two fit foes and nobody at its side are too many, one is not. A bodyguard (guards) stays with whom he guards.
   One who is clearly the better of them stays "until proven otherwise" (the owner, the same evening: "unless they are more skilled and powerful"): SWAMPED.better levels or more above the party. The party's level is the GM's knowledge, not the creature's (what it may know of a hero, packet.mjs, hides his level), and it says one thing only: this one is a cut above them, and trusts itself. And the proof is half its health gone, or two turns running in which none of its blows told. Both FIRST GUESSES */
const SWAMPED = { at: 1.5, near: 10, better: 2, half: .5, vain: 2 }, SHOOTERS = new WeakMap(), VETERANS = !process.env.SIM_NO_VETERANS, stands = !!process.env.SIM_NO_RETREAT || !process.env.SIM_LAYERS;
const keepsOff = c => { let s = SHOOTERS.get(c); if (s === undefined) SHOOTERS.set(c, s = !worded(c) && !c.guards && c.mind !== "mindless" && c.mind !== "animal" && c.nature?.picks?.shoots === "until a foe is beside it"); return s; };
const runsFirst = i => !stands && st.walks && keepsOff(st.card[i]);
export function swamped(i, w) {
  if (stands || !st.walks || w.came || !keepsOff(st.card[i])) return false; let press = 0; for (let j = 0; j < st.n; j++) { if (j === i || st.dead[j] || !up(j) || st.gave[j]) continue; if (foe(i, j)) { if (gap(i, j) <= 5 && !lies(i, j)) press += 1 - beat(looks(i, j)); } else if (gap(i, j) <= SWAMPED.near) press--; }
  if (press < SWAMPED.at || weighSides(i, w).balance <= 0) return false;
  if (VETERANS && st.party !== null && st.card[i].level - st.party >= SWAMPED.better) return st.hp[i] <= SWAMPED.half * st.mx[i] || w.landed.length >= SWAMPED.vain && !w.landed.slice(-SWAMPED.vain).some(k => k);
  return true;
}
/** How near it is to giving up (1: it does), as a weighing of all it knows, which reason weighs most, and all that weigh, as bits. */
const doubt = { sum: 0, why: 0, all: 0, scared: false /* the fright of this turn is what tipped it */ };
/** What lasts of all that weighs on it: its wounds, its side, the odds (the sum of `doubts`), for fear.mjs to add the fright to. */
export const weighed = (i, w) => { doubt.sum = 0; const { why, all } = doubt; doubts(i, w); doubt.why = why; doubt.all = all; return doubt.sum; };
export const balanceOf = (i, w) => weighSides(i, w).balance;
/* its words on giving up name its own wounds, and nothing that must have come about first */
const byWounds = g => !g.before && (g.early?.includes(OWN_WOUNDS) || ["hurt" /* the ten */, "when the fight turns"].some(k => g.is.includes(k)));
/* an animal that hunts (HUNTS): is the meal still worth its hide? A person (LIVES): is what it came for worth its life? */
const HUNTER = new WeakMap(), hadEnough = (i, sum, balance) => { const c = st.card[i]; const T = c.mind === "animal" ? HUNTS : LIVES; if (!c.nature || T === LIVES && !(canAsk(c) && ASKS(c))) return false; let k = HUNTER.get(c); if (k === undefined) HUNTER.set(c, k = T.rows.reduce((v, r) => v + (r.is(c, temperOf(c)) ? r.by : 0), 0)); return k > 0 && sum + k - T.winning * Math.max(0, -balance) >= 1; };
/* at how much of that sum its kind goes, where no word of its own says when (STANDS) */
const standsTo = c => STANDS.find(r => r.is(c)).at;
/* THE LAST GOBLIN (the owner, 2026-12-29: "it depends on how many other goblins are still around ... it should be a morale check. Sometimes you might just have a goblin so scared that it goes crazy and just charges, though that's not a normal thing"). Nobody of its own left that it knows of, hurt, and at least two of them still up: it bolts, however much health it has left (FLIGHT.never kept one at eight of eighteen fighting three heroes alone). One in `mad` is born to go crazy instead, and stays. SIM_NO_LAST_ONE=1 takes it out. First guess: the one in eight */
const LAST = { mad: 8, foes: 2 };
export function lastOne(i, w, part, balance) {
  if (!LAYERS || process.env.SIM_NO_LAST_ONE || !st.walks || !(st.card[i].traits ?? []).includes("goblin") || w.came !== null || !(w.began > 0) || w.pals || part >= 1 || balance < FLIGHT.losing) return false; let up_ = 0; for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.gave[j]) up_++;
  return up_ >= LAST.foes && new Dice(Math.imul(st.seed, 0x51ED270B) ^ Math.imul(i + 1, 0x2545F491)).int(LAST.mad) !== 0;
}
function doubts(i, w) {
  if (inHole(i)) return false;
  const n = worded(st.card[i]), m = n ? weigh(i) : moraleOf(st.card[i]).weights; if (!m) return false;
  /* both sides, as far as it perceives them (ODDS): how beaten its foes look, how many of them stand against how many of its own, and whether its own blows land */
  const { lie, foes, stand, balance } = weighSides(i, w), part = st.hp[i] / st.mx[i];
  const own = 1 + Math.max(0, w.pals), odds = foes ? ODDS.more * (stand - own) / (stand + own) : 0, heart = (foes ? (m.gHeart ?? ODDS.heart) * lie / foes : 0) + (w.landed.length ? ODDS.lands * st.hp[i] / st.mx[i] * w.landed.reduce((a, b) => a + b, 0) / w.landed.length : 0) + Math.max(0, -odds), hurt = m.gHurt * (1 - st.hp[i] / st.mx[i]), more = Math.max(0, odds);
  const parts = [[CAUSE.HURT, hurt], [CAUSE.ODDS, more], [THINNED, w.began > 0 ? m.gThinned * (st.walks ? goneShare(i, w, lie, foes) * (w.began + 1) / w.began : Math.max(0, w.began - w.pals) / (w.began + 1)) : 0], [CAUSE.LEADER, w.boss >= 0 && !w.bossUp ? m.gLeader : 0], [CAUSE.VAIN, m.gVain ? m.gVain * Math.min(1, w.vain / m.vainAfter) : 0],
    [CAUSE.ALONE, w.began > 0 && !w.pals ? m.gAlone : 0], [CAUSE.MET, w.meal >= 0 ? m.gFed ?? 0 : 0], [CAUSE.FREED, w.slipped && nearFoe(i, 10) ? m.gLost ?? 0 : 0], [CAUSE.PLEA, w.pleas && mostGone(w) ? m.gPlea ?? 0 : 0]];
  doubt.sum = (w.prize >= 0 ? m.gHolding ?? 0 : 0) - (!n ? heart : m.gHalf && w.began > 0 && halfGone(w, m, i) ? 0 : Math.min(heart, hurt + more)) /* a written nature: against its wounds only, and not once the half of its side is gone that such words name as enough */; let b = 0; doubt.why = CAUSE.HURT; doubt.all = 0; for (const [k, v] of parts) { doubt.sum += v; if (v > 0) doubt.all |= 1 << k; if (v > b) { b = v; doubt.why = k; } } if (w.happened.includes(CAUSE.PLEA) && doubt.all >> CAUSE.PLEA & 1) doubt.why = CAUSE.PLEA;
  const nerve = n ? 1 : standsTo(st.card[i]), adds = doubt.sum >= nerve, scared = w.fear.sum > 0 && Math.max(0, doubt.sum) + w.fear.sum >= nerve; doubt.scared = false; if (w.came === null && n?.givesUp.early?.includes(OWN_WOUNDS) && (adds || scared) && wounded(i, m, part, balance)) { doubt.all |= 1 << CAUSE.OWN; doubt.scared = !adds; return true; }   /* `nerve`: a kind that stands longer when its nature is silent (STANDS) */
  if (w.came === null && part <= FLIGHT.never + 1e-9 && st.card[i].nature && (!n || byWounds(n.givesUp)) && hadEnough(i, doubt.sum + w.fear.sum - (w.prize >= 0 && st.card[i].nature.held.is ? HUNTS.holds : 0), balance)) { doubt.all |= 1 << CAUSE.OWN; return true; }
  if (adds && (w.came === null || balance >= FETCH.even) /* one who has just come doesn't turn from a field its side can win, half of them down or not: the foes must weigh as much as its own, as they must for a fight that is turning */ && n?.givesUp.early?.some(k => EARLY[k](i, w, m))) { doubt.all |= 1 << CAUSE.OWN; return true; }
  /* MORALE ON ARRIVAL. The owner, asked what three goblins do who come to help and find their friends dead and the heroes healthy: "That's what you call a morale check." So it is this very weighing and no rule of its own. Only the two health numbers are left out: they are about a creature leaving a fight it is in, and one who has just come isn't in it yet. What stays is her other half: "the party is obviously going to win ... there is no reason to continue" (FLIGHT.losing) */
  if (lastOne(i, w, part, balance)) { doubt.why = CAUSE.ALONE; doubt.all |= 1 << CAUSE.ALONE; return true; }
  if (swamped(i, w)) { doubt.why = CAUSE.ODDS; doubt.all |= 1 << CAUSE.ODDS; return true; }
  if (w.came) w.came.all = doubt.all; if (w.came === null && part > FLIGHT.never + 1e-9 || balance < FLIGHT.losing || n?.givesUp.before && w.began > 0 && !BEFORE[n.givesUp.before](w)) return false; if (w.came?.stand > 0) return doubt.sum + bolts(i, w, m, n, heart, hurt + more, balance) >= 1; if (w.came !== null || part <= FLIGHT.late + 1e-9 && (nerve <= 1 || adds)) return true;
  if (!adds && scared) return doubt.scared = true;   /* at 30% or less, its side losing: a fright is a strong further reason (fear.mjs) */
  return adds && (!w.pals || mostOthers(w) || w.boss >= 0 && !w.bossUp && m.gLeader > 0 || m.gVain > 0 && w.vain >= m.vainAfter);
}
/** What sends one home who has come to help and finds friends STILL FIGHTING, beside all that weighs on it anyway: how far the foes outweigh them, by what its kind bears, less for every hero who shows wounds (ARRIVES: the owner's words). Up to N8e the balance alone decided, whatever the rest came to: unhurt helpers turned at the door with less than 1 on the scales, because five stood against two (in about a third of such fights all of them left). */
function bolts(i, w, m, n, heart, cap, balance) {
  let foes = 0, hurt = 0; for (let j = 0; j < st.n; j++) if (foe(i, j) && (up(j) && !st.dead[j] || lies(i, j))) { foes++; const l = lies(i, j) ? 0 : looks(i, j); hurt += l < .5 ? 1 : l < 1 ? .5 : 0; }
  const own = !n || m.gHalf && w.began > 0 && halfGone(w, m, i) ? 0 : Math.max(0, heart - Math.min(heart, cap));   /* what a written nature takes off for beaten foes only against its own wounds counts here in full: it has none yet */
  return Math.max(0, balance) / ARRIVES.bears.find(r => r.is(st.card[i])).most - own - (foes ? ARRIVES.hurt * hurt / foes : 0);
}
/* whether it lets itself be taken when it can't get away */
function yields(i, w) {
  if (st.gaveOnce[i] || has(i, C.FLEEING)) return false; const c = st.card[i], k = c.nature?.cornered; if (!k) return canAsk(c) && ASKS(c); if (!canAsk(c) || k.asks === false) return false;
  return k.is === "yields" ? !(k.unless === "its leader" && w.boss >= 0 && w.bossUp || k.unless === "its own" && w.pals > 0) : mostGone(w);
}
/** Does it lay down its arms rather than run, though there is a way out so many moves off (PLEADS)? */
const PLEADER = new WeakMap();
function pleads(i, moves) {
  const c = st.card[i], w = st.will ?? st.mood; if (!c.nature || st.gaveOnce[i] || has(i, C.FLEEING) || !canAsk(c) || !ASKS(c) || c.nature.cornered?.asks === false) return false; let k = PLEADER.get(c); if (k === undefined) PLEADER.set(c, k = PLEADS.rows.reduce((v, r) => v + (r.is(c, temperOf(c)) ? r.by : 0), 0));
  let beside = 0; for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.gave[j] && gap(i, j) <= 5) beside++;
  return k + PLEADS.beside * Math.min(2, beside) + PLEADS.far * Math.max(0, Math.min(4, moves - 1)) + (st.hp[i] / st.mx[i] <= FLIGHT.late ? PLEADS.spent : 0) + (w.pals ? 0 : PLEADS.last) >= 1;
}
/* one whose nature says "never", where the owner's 30% (FLIGHT) would let another go */
const never = i => { if (st.hp[i] / st.mx[i] <= FLIGHT.never) mark(i, "givesUp"); return false; };
/** Morale: does it break off now, yield, or turn at bay? Fleeing and yielding wait for nothing: this is asked whenever it thinks, but only once something has happened. True: it flees or yields. Every change is told with all its causes (w.broke: E.MORALE). */
function quits(i, w) {
  if (fetches(i, w)) return true;
  if (st.card[i].nature?.cornered?.first) {   /* one that asks for terms and never runs: two plain facts decide, not the scales (natures/schema.mjs, "yields rather than run") */
    if (st.gaveOnce[i] || st.nap[i] || has(i, C.FLEEING) || !canAsk(st.card[i])) return false; const half = w.began > 0 && (w.began - w.pals) / w.began >= .44; let near = false, foes = 0, fell = 0; for (let j = 0; j < st.n; j++) if (foe(i, j)) { foes++; if (st.out[j] || st.dead[j]) fell++; } if (fell * 2 >= foes) return false; /* they are clearly losing: half of them are down */ for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.gave[j] && gap(i, j) <= 5) near = true;
    if (!half && !(near && st.hp[i] * 2 <= st.mx[i])) return false; take(w, INTENT.YIELD, half ? THINNED : CAUSE.HURT); mark(i, "cornered"); w.causes = [CAUSE_WORDS[w.cause]]; w.broke = 1 << w.cause; w.happened.length = 0; return true; }
  if (st.band !== null && w.intent !== INTENT.FLEE && w.intent !== INTENT.YIELD) { if (calledBack(i, w)) { take(w, INTENT.FLEE, CAUSE.ORDER); if (w.forHelp) w.told = [CAUSE.ORDER, 3]; w.causes = [CAUSE_WORDS[CAUSE.ORDER]]; w.broke = 1 << CAUSE.ORDER; w.happened.length = 0; return true; } if (firm(st.card[i])) return never(i); if (bound(i)) { if (w.happened.length && doubts(i, w)) st.band.m.kept = true; return false; } }
  if (firm(st.card[i])) return never(i); const n = st.card[i].nature, at = w.intent, running = at === INTENT.FLEE, bay = at === INTENT.STAND; if (n && !n.givesUp.is.length || st.nap[i] || w.stood === st.turns || !(w.happened.length || running || bay || w.clung >= 0 || w.came || swamped(i, w))) return false;
  if (!running && !bay && (!doubts(i, w) || n && clings(i, w))) return false; const turned = (what, why, all) => { if (all) marked(i, all); take(w, what, why); if (what === INTENT.FLEE && w.forHelp) w.told = [why, 2]; if (all && doubt.scared && what !== INTENT.STAND) w.fear.tell.push([6 /* ACT.LEAVES */, w.fear.bits]); w.causes = CAUSE_WORDS.filter((_, k) => all >> k & 1); w.broke = all | 1 << why; w.happened.length = 0; return what !== INTENT.STAND; }, all = running || bay ? 0 : doubt.all, why = doubt.why;
  /* one who fetches others when it runs makes for them, while there are any: the last one on the map too, and then the fight goes on until they come (engine.mjs: on). So does one who falls back to them on its leader's word */
  let way = -1; w.forHelp = w.helpAt !== null && (w.runner < 0 || w.forHelp) && (goesToOthers(st.card[i]) || running && w.forHelp && w.cause === CAUSE.ORDER); if (w.forHelp && (way = wayOut(i, w, st.x[i], st.y[i], st.diag)) < 0) w.forHelp = false; const air = st.flying && way < 0 && airWay(i, w); /* one with wings: the sky is a way out */ if (way < 0) way = wayOut(i, w, st.x[i], st.y[i], st.diag); if (!w.forHelp && !bay && !air && way >= 0 && (!running || w.happened.includes(CAUSE.HIT)) && !(!running && runsFirst(i)) /* the owner, asked whether a shooter who breaks runs or surrenders: "running if they can, only surrender as a last resort": it asks for mercy only with no way out, or when it has run and is caught */ && pleads(i, movesTo(i, way))) return turned(INTENT.YIELD, running ? CAUSE.HURT : why, all);
  if ((way >= 0 || air) && (running || bay || n || !mostGone(w) || !yields(i, w) || air || movesTo(i, way) <= SURRENDER.farMoves)) { if (running) { w.happened.length = 0; return true; } return bay ? turned(INTENT.FLEE, CAUSE.OPENED, 0) : turned(INTENT.FLEE, why, all); }
  if (bay) return false; w.stood = st.turns; mark(i, "cornered"); if (yields(i, w)) return turned(INTENT.YIELD, running ? CAUSE.NOWAY : why, way < 0 ? all | 1 << CAUSE.NOWAY : all);
  if (!n?.cornered || n.cornered.is === "a last stand") return turned(INTENT.STAND, CAUSE.NOWAY, all); if (running) turned(likeliest(i, w), CAUSE.NOWAY, 0); return false;
}
/* for the count alone: it gives up, and these of its picks had a part in it */
function marked(i, all) { const p = st.card[i].nature?.picks; if (!p) return; mark(i, "givesUp"); if (all >> CAUSE.VAIN & 1 && p.wants === "sport") mark(i, "wants"); for (const [c, k] of [[CAUSE.LEADER, "its leader falls"], [CAUSE.VAIN, "nothing it tries works"], [CAUSE.FREED, "its prize slips free"], [CAUSE.MET, "it has its meal"], [THINNED, "half its side is gone"], [CAUSE.ALONE, "it is the last one up"]]) if (all >> c & 1) mark(i, "alsoGivesUp", k); }
/* ---- running for help ---- */
const goesToOthers = c => c.nature?.afterFleeing ? c.nature.afterFleeing.is === "fetches others" : alarm(c);
/** The fight is turning, as far as it perceives: one of its side is down or it is badly hurt itself, and the foes weigh as much as its own or more (FETCH). */
export const turning = (i, w) => (pals(i, w) < w.began /* asked of a leader before it has looked round this turn */ || st.hp[i] / st.mx[i] <= FETCH.hurt) && weighSides(i, w).balance >= FETCH.even;
/** Its side is clearly winning, as far as it perceives (FETCH.winning): no reason to fetch anybody. */
const winning = (i, w) => { const s = weighSides(i, w); return s.lie > 0 && s.balance <= -FETCH.winning; };
/** Frightened, it makes for the others near by, if there are any and it is one who can tell them (fear.mjs). True: it is on its way. */
export function runsForHelp(i, w, easily = false) {
  const c = st.card[i]; if (!w.helpAt || !goesToOthers(c) && (!easily /* of a kind that is easily frightened: it runs to them though it is no messenger (FEAR.calls) */ || c.nature?.afterFleeing) || c.nature?.givesUp.before /* its own words say when: not from a fright */ || w.runner >= 0 || w.returned || w.noFetch === st.turns || w.leads && w.pals > 0 || !c.langs.length || c.mind === "animal" || c.mind === "mindless" || winning(i, w) || weighSides(i, w).balance < FETCH.even || !reachesHelp(i, w)) return false;
  w.forHelp = true; take(w, INTENT.FETCH, CAUSE.SCARED); w.told = [CAUSE.SCARED, 0]; w.happened.length = 0; bolt(i, w); return true;
}
/** The nearest way out it knows of, from where it is in this plan (`me`), as a flooded state, or -1. */
export const doorOf = (i, w) => { const f = w.forHelp; w.forHelp = false; const s = wayOut(i, w, me.x, me.y, me.par); w.forHelp = f; return s; };
/** Fear has taken it to the door (AT_DOOR). True: nothing holds it here, and it goes; false: it stays in the fight; null: it isn't at the door. */
const MAD = new Set([INTENT.NONE, INTENT.DOWN, INTENT.SHOOT, INTENT.HINDER, INTENT.LINE]);
export function slipsOff(i, w) {
  if (stuck(i)) return null; const f = w.forHelp; w.forHelp = false; const at = !!w.exits?.size && out(i, w, st.x[i], st.y[i]); w.forHelp = f; if (!at) return null;
  const c = st.card[i], D = AT_DOOR, own = w.pals, balance = weighSides(i, w).balance, wants = c.nature?.picks?.wants ?? c.nature?.wants.is, goes = D.fright * Math.min(1, w.fear.sum) + (own ? 0 : D.alone) + D.hurt * (1 - st.hp[i] / st.mx[i]) + D.odds * balance, holds = D.friend * Math.min(D.friends, own) + (w.boss >= 0 && w.bossUp ? D.leader : 0) + (w.post || ["its place kept", "its orders"].includes(wants) ? D.place : 0) + D.kind * (standsTo(c) - 1) + D.whole * Math.max(0, st.hp[i] / st.mx[i] - FLIGHT.never);
  if (firm(c) || balance < FLIGHT.losing || goes <= holds) return false; w.forHelp = false; take(w, INTENT.FLEE, CAUSE.SCARED); w.causes = [CAUSE_WORDS[CAUSE.SCARED]]; w.broke = 1 << CAUSE.SCARED; w.happened.length = 0; bolt(i, w); return true;
}
const beside = i => { let n = 0; for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.gave[j] && gap(i, j) <= 5) n++; return n; };
/** Is there another of its kind, on its feet, with nobody beside it? */
const freer = i => { for (let j = 0; j < st.n; j++) if (j !== i && !foe(i, j) && !st.dead[j] && up(j) && !st.gave[j] && !st.nap[j] && !st.held[j] && st.card[j].name === st.card[i].name && !beside(j)) return true; return false; };
/** Can it get out by the way to the others: is it free to go, and near enough (FETCH.far)? */
export const reachesHelp = (i, w) => { if (!w.helpAt || stuck(i)) return false; const f = w.forHelp; w.forHelp = true; const s = wayOut(i, w, st.x[i], st.y[i], st.diag), ok = s >= 0 && movesTo(i, s) <= FETCH.far; w.forHelp = f; return ok; };
/* Why it would go (a CAUSE), or -1 */
function errand(i, w) {
  const c = st.card[i]; if (st.band !== null && sentOff(i, w)) { st.band.m.sent = false; return CAUSE.SENT; } const alone = !w.pals; if (w.runner >= 0 || w.leads && !alone || !goesToOthers(c) && !(alone && w.leads && callsBack(c)) || winning(i, w)) return -1;
  const why = alarm(c) ? (anyUp(i) ? CAUSE.ALARM : -1) : !c.nature?.givesUp.before && turning(i, w) ? CAUSE.TURNS : -1; if (why < 0 || w.left === st.turns) return -1; if (beside(i) && w.left < 0 && freer(i)) { w.left = st.turns; return -1; } return why;
}
/** "If they are running for help that's totally different": it is no morale, so it asks neither how hurt the creature is nor whether it is lost. Who: one whose nature fetches others (but not before that nature's own `before`), one who gives the alarm, and one its leader sends. True: it is on its way. */
function fetches(i, w) {
  const at = w.intent, c = st.card[i]; if (at === INTENT.FLEE || at === INTENT.YIELD || at === INTENT.STAND || st.nap[i] || w.noFetch === st.turns) return false;
  if (at !== INTENT.FETCH) { if (firm(c) || w.returned || !w.helpAt && !w.pals || has(i, C.FLEEING) || w.prize >= 0 && c.nature?.held.is) return false;
    if (w.helpAt) { const why = errand(i, w); if (why < 0) return false; if (!reachesHelp(i, w)) { w.noFetch = st.turns; return false; } w.forHelp = true; take(w, INTENT.FETCH, why); w.told = [why, 0]; w.happened.length = 0; return true; }
    /* where the setting says nothing about others (no `help`) it is told, once, that it would have gone; a creature that knows there is nobody (nobody: 1 from the start) doesn't think of it */
    if (w.nobody) return false; const why = !goesToOthers(c) || w.runner >= 0 ? -1 : !c.nature && alarm(c) ? (anyUp(i) ? CAUSE.ALARM : -1) : !c.nature?.givesUp.before && turning(i, w) ? CAUSE.TURNS : -1; if (why >= 0) { w.nobody = 1; w.told = [why, 1]; } return false; }
  if (w.helpAt && wayOut(i, w, st.x[i], st.y[i], st.diag) >= 0) { w.happened.length = 0; return true; }
  w.forHelp = false; w.noFetch = st.turns; if (c.nature) take(w, likeliest(i, w), CAUSE.NOWAY); else w.intent = INTENT.NONE; return false;   /* cut off, or there is nobody to bring any more: it fights */
}
/** The turn of one without a written nature: its morale first. True: that is its turn. False: it fights as its Mind does (brains.mjs), at bay with the numbers of a last stand. */
export function breaks(i) {
  const w = st.mood; notice(i, w); if (w.intent === INTENT.YIELD) refused(w); const gone = quits(i, w); if (w.turn !== st.turns) { w.turn = st.turns; w.turns++; w.heldHurt = 0; } w.happened.length = 0;
  if (!gone) return quails(i, w); if (w.intent === INTENT.YIELD) { put(DO.YIELD); return true; } bolt(i, w); return st.pn > 0;
}
/* it had laid down its arms, was struck all the same, and may ask only once */
const refused = w => { take(w, INTENT.STAND, CAUSE.HIT); w.broke = 1 << CAUSE.HIT; };
/** The nearest way out it knows of and can get to, as a flooded state, or -1. It knows a way out once it has been near enough for its packet's ground to show it. */
function wayOut(i, w, x, y, par) {
  if (!(w.forHelp ? w.helpAt : w.exits)?.size) return -1; flood(i, x, y, par, FAR); let b = -1; for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || b >= 0 && dist[s] >= dist[b]) continue; const q = s >> 1, u = q % W, v = (q - u) / W; if (out(i, w, u, v) && standable(i, u, v)) b = s; } return b;
}
/** Does it know a way out it can get to from where it stands? */
export const knowsWay = (i, w) => { const f = w.forHelp; w.forHelp = false; const s = wayOut(i, w, st.x[i], st.y[i], st.diag); w.forHelp = f; return s >= 0; };
const out = (i, w, x, y) => { const to = w.forHelp && w.helpAt ? w.helpAt : w.exits; for (let v = 0; v < st.sz[i]; v++) for (let u = 0; u < st.sz[i]; u++) if (to.has((y + v) * W + x + u)) return true; return false; };

/* ---- which intents are open ---- */
/* the words of a nature's `intents`, and what they ask of what it knows: 0 not open, else how likely; and what must have happened for it to be taken up or let go. Fleeing and yielding are looked at by themselves (decide) */
const WHEN = {
  "always": () => 1,
  "it holds someone or someone is down": (i, w) => w.prize >= 0 ? 2 : fallen(i, w) >= 0 ? 1 : 0,
  "its place is entered or it is attacked": (i, w) => intruder(i, w) || w.heldHurt ? 1 : 0,
  "its meal is down": (i, w) => w.meal >= 0 ? 1 : 0,
  "it began hidden and nobody is near": (i, w) => (w.intent === INTENT.LURK || !w.turns && st.hid[i]) && !nearFoe(i, weigh(i).pounceFeet) && w.waited < weigh(i).patience && !w.heldHurt && !(LAYERS && w.turns && packAt(i)) ? 1 : 0,
  "someone is down and nothing hurts it": (i, w) => fallen(i, w) >= 0 && !w.heldHurt ? 1 : 0,
  "two others stand": (i, w) => w.pals >= 2 ? 1 : 0,
  "someone defied it before its warriors": (i, w) => w.defier >= 0 && w.pals > 0 ? 1 : 0
};
/* someone who lies there for it to feed on: the one it brought down, else the nearest within a move */
function fallen(i, w) { if (sparesDown(i)) return -1; if (w.meal >= 0 && lies(i, w.meal)) return w.meal; let b = -1, d = 5 * pace(i) + 1; for (let j = 0; j < st.n; j++) if (lies(i, j) && gap(i, j) < d) { d = gap(i, j); b = j; } return b; }
/* which of the things that happened can bring a change about: first what the new intent answers to, then what lets the old one go. Anything else that happened leaves the intent as it is */
const EXPLAINS = { [INTENT.HINDER]: [CAUSE.NEW], [INTENT.LURK]: [CAUSE.CLEARED], [INTENT.GUARD]: [CAUSE.ENTERED, CAUSE.FELL, CAUSE.HIT], [INTENT.SEIZE]: [CAUSE.FELL, CAUSE.LIES, CAUSE.GRIPPED, CAUSE.NEAR, CAUSE.HIT, CAUSE.TIRED] };
const COMES_OUT = [CAUSE.SPRUNG, CAUSE.HIT, CAUSE.NEAR, CAUSE.TIRED];   /* what brings one that lies in wait out, whatever it does then */
const LETS_GO = { [INTENT.SEIZE]: [CAUSE.ENDED, CAUSE.ROSE, CAUSE.FREED, CAUSE.HIT], [INTENT.GUARD]: [CAUSE.ROSE, CAUSE.CLEARED], [INTENT.LINE]: [CAUSE.FRIEND], [INTENT.HINDER]: [CAUSE.FELL, CAUSE.GONE, CAUSE.FRIEND] };
const take = (w, intent, cause) => { w.intent = intent; w.cause = cause; w.word = INTENT_WORDS[intent]; w.why = CAUSE_WORDS[cause]; w.news = true; };
/* the word of `about` an intent came from, for the count (natures/played.mjs) */
const WORD = { [INTENT.DOWN]: ["bring down"], [INTENT.SHOOT]: ["shoot or cast"], [INTENT.SEIZE]: ["seize", "feed or hold", "feed"], [INTENT.GUARD]: ["guard its place", "guard its meal"], [INTENT.LURK]: ["guard its place", "lie in wait"], [INTENT.LINE]: ["hold the line"], [INTENT.HINDER]: ["answer a challenge"] };
/** The best that is open now, leaving fleeing and yielding out. */
function likeliest(i, w) { if (w.post?.told) return waitsDark(i, w) ? INTENT.LURK : INTENT.GUARD;   /* a scenario put it at this post: that is its job, whatever its kind would rather do (fear and giving up are weighed elsewhere, and still take it off) */ if (crouches(i, w)) return INTENT.LURK; for (const rank of st.card[i].nature.intents.is) { let b = 0, m = 0; for (const [k, when] of rank) { const v = WHEN[when]?.(i, w) ?? 0; if (v > m) { m = v; b = INTENT_KEY[k]; } } if (b) return b; } return INTENT.NONE; }
/* "A new intent must still be best at its next turn before it is taken": what lasts (someone fell, someone stands in its place) happened between its turns and is looked at again as its turn begins, so that is the next turn already. Only having been hurt, or not, is over with the one turn: a change that hangs on that alone waits one more.
   Not to flee or yield (quits), and not to stop lying in wait: whoever is struck there is found */
function passing(i, w) { if (w.intent === INTENT.LURK || !w.heldHurt && w.cause !== CAUSE.HIT && w.cause !== CAUSE.STUNG) return false; const h = w.heldHurt; w.heldHurt = h ? 0 : 1; const same = likeliest(i, w) === w.intent; w.heldHurt = h; return same; }
function decide(i, w) {
  const fresh = w.turn !== st.turns; if (fresh) { w.turn = st.turns; w.waited++; } const first = w.intent === INTENT.NONE;
  if (w.intent === INTENT.YIELD) refused(w);
  if (quits(i, w)) return;
  if (first) { take(w, likeliest(i, w), CAUSE.FIRST); w.happened.length = 0; }
  else if (fresh && (w.happened.length || w.next) && w.intent !== INTENT.STAND) {
    const now = likeliest(i, w), had = w.happened, waits = w.next; w.next = null;
    if (now !== w.intent) { const same = waits && waits.what === now, why = [...EXPLAINS[now] ?? [], ...LETS_GO[w.intent] ?? [], ...LAYERS && w.intent === INTENT.LURK && !w.post && !webs(i) ? COMES_OUT : []].find(c => had.includes(c)) ?? (same ? waits.why : undefined);
      if (why !== undefined) { if (!same && passing(i, w)) w.next = { what: now, why }; else take(w, now, w.intent === INTENT.SEIZE && why === CAUSE.HIT ? CAUSE.STUNG : why); } }
    had.length = 0; }
  if (fresh) { w.turns++; w.harmed = w.heldHurt; w.heldHurt = 0; if (st.card[i].nature.picks?.wants === "to be left alone") drawsOff(i, w); }
}

/* ---- whom it goes for: a leaning, weighed each turn ---- */
/* In a real place. SOFTEST: how much of `hard` (armour that shows, a raised shield) it feels. MENDS: how much the one it has SEEN put a fallen foe back up draws a creature that reads its foes; a leader has its own pull for that (bands.mjs: MENDER). Nine strengths of the two lay within luck of each other (400 fights each); 3 was then tried once on 2,000 fresh fights: 37.5 to 40.1 in 100 for the camp, no harm on five other boards. */
const SOFTEST = Number(process.env.SIM_SOFTEST ?? .5), MENDS = Number(process.env.SIM_MENDS ?? 3);
function goesFor(i, w, most = null) {
  if (err.t >= 0 && !st.holds[i]) return !most || most(err.t) ? err.t : -1;   /* a mistake: that one and nobody else */
  if (w.prize >= 0 && st.card[i].nature.held.is) { mark(i, "held"); return w.prize; } if (w.prize >= 0) mark(i, "held"); const mob = mobOf(i); if (mob >= 0 && (!most || most(mob))) return mob; const from = st.card[i].nature.written && w.intent === INTENT.SHOOT, W_ = weigh(i), reach = reachOf(i), wants = st.card[i].nature.goesFor.is; let b = -1, m = -1e9, big = 0, rich = 0;
  for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j)) { big = Math.max(big, st.rk[j]); rich = Math.max(rich, w.gear[j]); }
  for (let j = 0; j < st.n; j++) { if (!foe(i, j) || !up(j) || st.gave[j] || most && !most(j)) continue; let n = 0; if (!reaches(i, j, me.x, me.y)) { const s = flood(i, me.x, me.y, me.par, FAR, GOAL.REACH, j, reach); n = s < 0 ? 20 : movesTo(i, s); if (n > 20) n = 20; else if (s >= 0) n = (n + dist[s] / pace(i)) / 2; if (st.flying && wings(i)) n = Math.min(n, Math.max(0, gapTo(i, me.x, me.y, j) - Math.max(0, reach)) / (5 * wing(i))); /* by air */ if (from && canShoot(i, j)) n = Math.min(n, gapTo(i, me.x, me.y, j) / LADDERS.shotFeet); }   /* of two as many moves off, the nearer */
    let v = -W_.pNear * n; if (j === w.aim) v += W_.pSame; if (W_.pSmall) v += W_.pSmall * (big - st.rk[j]); if (W_.pHurt) { const l = looks(i, j); v += l < .5 ? W_.pHurt : l < 1 ? W_.pHurt / 2 : 0; } if (W_.pAlone && apart(i, j)) v += W_.pAlone; if (W_.pShared) v += W_.pShared * Math.min(3, onIt(i, j)); if (W_.pStung && (w.intent === INTENT.HINDER ? j === w.defier : j === w.stung)) v += W_.pStung; if (W_.pPrize && rich && n < 2) v += W_.pPrize * w.gear[j] / rich;   /* "the nearest on the way in, then ..." */
    if (st.card[i].nature.fights.is.opens === "grabbing" && wants.includes("small") && !canHold(i, j)) v -= 5;   /* "never one too big to coil round" */
    /* N12a: between foes its leanings can't tell apart (a nature that says only "the nearest", two as near): the one that looks more hurt, the one its friends are on, the one held or down. Far too little to turn any leaning; nothing for the mindless */
    if (st.walks) v -= SOFTEST * hard(i, j) - (st.card[j].role === "healer" && READS.minds.includes(st.card[i].mind) ? MENDS : 0);   /* R5a, in a real place: a raised shield, and mail to one who reads its foes, put it off (a FIRST GUESS; `hard` is 0 for a beast): with a softer foe about as near, that one */
    if (st.walks && st.side[i] === 1) v += pullOf(i, j, SEE);
    if (st.card[i].mind !== "mindless") v += TIES.hurt * (1 - looks(i, j)) + TIES.shared * Math.min(3, onIt(i, j)) + (st.held[j] || st.prone[j] ? TIES.held : 0);
    if (v > m) { m = v; b = j; } }
  if (b >= 0 && st.card[i].nature.picks) drawn(i, w, b, W_, big, rich); return b;
}
/* for the count alone: what drew it to b */
function drawn(i, w, b, W_, big, rich) { let n = 0; for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.gave[j]) n++; if (n < 2) return; mark(i, "goesFor", "near"); if (b === w.aim) mark(i, "goesFor", "same"); if (W_.pSmall && big > st.rk[b]) mark(i, "goesFor", "small"); if (W_.pHurt && looks(i, b) < 1) mark(i, "goesFor", "hurt"); if (W_.pAlone && apart(i, b)) mark(i, "goesFor", "alone"); if (W_.pShared && onIt(i, b)) mark(i, "goesFor", "shared"); if (W_.pStung && b === (w.intent === INTENT.HINDER ? w.defier : w.stung)) mark(i, "goesFor", "hurter"); if (W_.pPrize && rich && w.gear[b] === rich) mark(i, "goesFor", "prize"); }
export const SEE = { apart: (i, j) => apart(i, j) ? 1 : 0, looks: (i, j) => looks(i, j), onIt: (i, j) => onIt(i, j), hard: (i, j) => hard(i, j), aim: i => st.will?.aim ?? -1, stung: i => st.will?.stung ?? -1 };
const apart = (i, j) => { for (let k = 0; k < st.n; k++) if (k !== j && foe(i, k) && up(k) && gap(j, k) <= 10) return false; return true; };
/* friends at a foe: near enough to hit it, or it is the one its side was last seen to go for */
const onIt = (i, j) => { let n = j === st.mark[st.side[i]] ? 1 : 0; for (let k = 0; k < st.n; k++) if (k !== i && !foe(i, k) && up(k) && gap(k, j, st.card[k].reach) <= Math.max(5, st.card[k].reach)) n++; return n; };

/* ---- what it does under each intent ---- */
/** For the rest of this plan nothing beyond so many feet of (x, y) can be stood on: the bounds of a post or a meal. The mind's own picture of the ground is changed, not the ground. */
function fence(i, x, y, feet) { st.unfenced = st.cells.slice(0, CELLS); for (let q = 0; q < CELLS; q++) if (st.cells[q] < TRUNK) { const u = q % W, v = (q - u) / W; if (gapFt(u, v, 1, x, y, 1) > feet && !(u >= st.x[i] && u < st.x[i] + st.sz[i] && v >= st.y[i] && v < st.y[i] + st.sz[i])) st.cells[q] = st.walks ? BOUND : TRUNK; } }   /* until 2026-12-30 the bounds were trunks to it, and it saw cover everywhere */
/* as today: every kind of turn it could take is looked for and scored; the intent has said whom it is for and how */
function fight(i, w, want, more = {}) { const W_ = weigh(i); if (want >= 0) w.aim = want; w.how = { want, shots: W_.shoots > 0, flank: W_.flanks > 0, knock: W_.followUps, wait: W_.waits > 0 && W_.together > 0, ...more }; pickTurn(i); }
/** It goes to one who lies there and goes on with it. (The stand-in for feeding: the engine has no such action, so it bites on.) */
function feed(i, w, t) {
  w.aim = w.meal = t; st.maul = 1; mark(i, "fallen"); mark(i, "wants"); let { x, y, par, left } = me; if (!reaches(i, t, x, y)) { const to = flood(i, x, y, par, FAR, GOAL.REACH, t, reachOf(i)); if (to < 0) return false; putWay(i, to, left); left -= leg.used; x = leg.x; y = leg.y; if (!leg.used) return false; if (!leg.there || !left) return true; }
  strikes(i, t, x, y, left, 1, 0); return st.pn > 0;
}
/** "With someone held in its jaws, it uses Worry on its next turn": the power its nature names for the one it holds, once a turn and before its bites (seen.mjs, kin, seed 24: it weighed Worry against a bite and nearly always bit). True when written: it thinks again after it. */
function shake(i, w) {
  const c = st.card[i], v = w.prize, k = v < 0 ? -1 : c.areas.findIndex(a => a.name === c.nature.fights.is.holding && a.needs === "held"); if (k < 0) return false;
  if (me.left === 1 && st.holdLeft[v * MAX + i] === 1 && c.strikes[st.holdBy[v * MAX + i]]?.grab) { w.aim = v; put(DO.HOLD, st.holdBy[v * MAX + i], v); return true; }   /* its last action keeps the jaws shut: "it hates to let go" (seen.mjs, kin, seed 4: it shook three times and lost its hold by it) */
  if (w.shook === st.turns || !areaReady(i, k) || c.areas[k].cost + (st.holdLeft[v * MAX + i] === 1 ? 1 : 0) > me.left || !oneOk(i, k, v, me.x, me.y)) return false; w.shook = st.turns; w.aim = v; mark(i, "ways", "uses on the held"); put(DO.AREA, k, v); return true;
}
/** To within so many feet of (x, y), as near as it gets. True when it moved. */
export function goTo(i, x0, y0, feet) {
  const { x, y, par, left } = me, d0 = gapFt(x, y, st.sz[i], x0, y0, 1); if (d0 <= feet || stuck(i)) return false; flood(i, x, y, par, FAR); let b = -1, d = d0, n = 0;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s]) continue; const q = s >> 1, u = q % W, v = (q - u) / W, g = Math.max(feet, gapFt(u, v, st.sz[i], x0, y0, 1)); if (g > d || g === d && (b < 0 || dist[s] >= n) || !standable(i, u, v)) continue; b = s; d = g; n = dist[s]; }
  if (b < 0) return false; putWay(i, b, left); if (!leg.used) return false; me.left -= leg.used; me.x = leg.x; me.y = leg.y; me.par = leg.par; return true;
}
/** Stands over its meal: whoever comes within its reach of that place it bites, and nobody else. */
function overMeal(i, w) {
  mark(i, "wants"); const W_ = weigh(i), feet = W_.postFeet; if (st.holds[i]) { const f = goesFor(i, w, j => reaches(i, j, me.x, me.y)); if (f < 0) return spare(i, me.left, me.x, me.y); w.aim = f; return void strikes(i, f, me.x, me.y, me.left, 1, 0); }   /* its coils or jaws are still round the one who fell: a step would let go */
  if (goTo(i, w.mealX, w.mealY, 5) && !me.left) return; const t = goesFor(i, w, j => inPlace(j, w.mealX, w.mealY, feet + reachOf(i))); if (t < 0 || !me.left) return spare(i, me.left, me.x, me.y); if (st.pn) { const f = nearestHit(i, me.x, me.y, 1); if (f >= 0) { w.aim = f; strikes(i, f, me.x, me.y, me.left, 1, 0); } return; } fence(i, w.mealX, w.mealY, feet); fight(i, w, t);
}
/* SPOILING FOR IT (2026-12-30, SIM_LAYERS=1): an orc veteran out of javelins stood at his track, whole and in sight of the heroes, till they came for him; his page says he "revels in testing strength against worthy foes" and is in melee by his second turn. A wild one of no trained watch, with foes in sight and nothing he can do from his post, goes at them; not hurt past half, nor afraid */
export const spoiling = (i, w) => { const c = st.card[i]; return LAYERS && !process.env.SIM_NO_SPOILING && st.walks && temperOf(c) === "wild" && !["animal", "mindless"].includes(c.mind) && !["drilled", "trained"].includes(c.discipline) && !["its place kept", "its orders"].includes(c.nature?.picks?.wants) && !c.guards && anyUp(i) && 2 * st.hp[i] > st.mx[i] && !has(i, C.FRIGHTENED); };
/** Its post, once something has set it off (WHEN: "its place is entered or it is attacked"): "it shoots anyone not next to it and uses the scimitar on anyone next to it" (the owner), those inside its place first. Out of its place it goes back. */
function atPost(i, w) {
  mark(i, "wants"); mark(i, "post"); if (!anyUp(i)) mark(i, "lost", "goes back"); const p = w.post; if (p.next) { if (p.next[0] === me.x && p.next[1] === me.y) { p.x = p.hx = me.x; p.y = p.hy = me.y; mark(i, "post"); } p.next = null; }   /* it drew back to cover last turn (brains.mjs: drawBack): that is where it stands now */
  if (gapFt(p.x, p.y, 1, me.x, me.y, st.sz[i]) > p.feet && !outside(i, w)) { goTo(i, p.hx, p.hy, 0); if (!me.left) return; const f = nearestHit(i, me.x, me.y, 2); if (f >= 0) { w.aim = f; strikes(i, f, me.x, me.y, me.left, 2, 0); } return; }
  if (st.walks && !process.env.SIM_NO_SHOVE && overEdge(i, w)) return;
  if (st.card[i].nature.written && croak(i, w, false)) return;   /* the power it wants to use first, from where it stands */
  const near = nearestHit(i, me.x, me.y, 1); if (near >= 0) { w.aim = goesFor(i, w, j => reaches(i, j, me.x, me.y)); if (w.aim < 0) w.aim = near; const arm_ = st.card[i].nature.fights.is.beside; if (arm_ && st.grip[i] !== 2) mark(i, "ways", "close weapon"); if (arm_ && st.grip[i] !== 2) w.only = s => s.ranged || s.name === arm_; return void strikes(i, w.aim, me.x, me.y, me.left, 1, 1); }
  fence(i, p.x, p.y, p.feet); const mine = goesFor(i, w, j => inPlace(j, p.x, p.y, p.feet)), his = mine < 0 && st.card[i].nature.written ? goesFor(i, w, j => canShoot(i, j)) : -1 /* nobody in its place: of those outside too it shoots at whom it picks */, f = mine >= 0 && canShoot(i, mine) ? mine : his >= 0 ? his : nearestHit(i, me.x, me.y, 2); if (mine >= 0 && st.card[i].nature.picks?.shoots === "only when it can reach nobody" && inRush(i, mine)) { mark(i, "shoots"); return fight(i, w, mine); } if (f >= 0) { if (st.card[i].nature.picks) mark(i, "shoots"); w.aim = f; return void shoot(i, f, me.x, me.y, me.left); }
  /* nobody it can shoot from here: it goes up to one who is in its place, and to nobody else */
  if (stepsOut(i, w)) return; if (w.outAt === st.turns) return spare(i, me.left, me.x, me.y);
  if (mine < 0 && spoiling(i, w)) { const t = goesFor(i, w); if (t >= 0) { st.cells.set(st.unfenced); w.post = null; w.intent = INTENT.DOWN; return fight(i, w, t); } }
  if (mine >= 0 && flood(i, me.x, me.y, me.par, FAR, GOAL.REACH, mine, reachOf(i)) >= 0) return fight(i, w, mine); if (!outside(i, w) && goTo(i, p.hx, p.hy, 0) && !me.left) return; spare(i, me.left, me.x, me.y);
}
/** STEPS OUT TO SHOOT (real places, SIM_LAYERS=1; SIM_NO_STEP_OUT takes it out). The owner, 2026-12-30, of a skeleton in its niche: "if the guard is aware of the enemy. It would step out of the niche to get line of sight. Makes no sense for it to stay there and waste time not doing its job of defending the location". One at a post who can shoot, has no shot from where it stands, and knows of foes, by sight, by ear or from memory: it goes to the nearest square from which it has a shot at one it perceives; or, perceiving nobody, to where it sees the most ground it can't see from here, and then it looks again (st.anew). Never beyond one Stride of its own spot (OUT.feet at most), nor out of its place, nor into anybody's reach: a noise doesn't lure it away. FIRST GUESSES */
const OUT = { feet: 25, dear: 6 };   /* dear: a square further out is worth it for a twelfth more of the ground it can't see */
/* it stands out of its niche already, near enough, and still knows of somebody: it stays there and watches, it doesn't go in and out */
/* TO THE NOISE (2026-12-30). A guard at the back saw one hero through the gate, 140 feet off, and shot at him past his range for three rounds while his fellows died hand to hand round the corner. One of a trained watch, free to go, who hears the fight within NOISE feet and sees nobody nearer than that fight (or within a Stride or so, NEARBY) goes to it; he looks again after each move (search) */
const NOISE = 60, NEARBY = 30; export const toTheNoise = (i, w) => { const c = st.card[i]; if (!LAYERS || process.env.SIM_NO_NOISE || !st.walks || !st.seek?.heard || w.intent !== INTENT.DOWN || !["drilled", "trained"].includes(c.discipline) || c.nature?.picks?.shoots !== "until a foe is beside it" || 2 * st.hp[i] <= st.mx[i] || has(i, C.FRIGHTENED)) return false;
  const q = st.seek[st.seek.length - 1]; if (!(q >= 0)) return false; const far = gapFt(st.x[i], st.y[i], st.sz[i], q % W, (q - q % W) / W, 1); if (far > NOISE || far <= 10) return false; for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.away[j] && !st.gave[j] && gap(i, j) <= Math.max(far, NEARBY)) return false; return true; };
const outside = (i, w) => LAYERS && !process.env.SIM_NO_STEP_OUT && st.walks && w.outAt !== undefined && (anyUp(i) || st.seek?.length > 0) && gapFt(w.post.hx, w.post.hy, 1, me.x, me.y, st.sz[i]) <= OUT.feet;
export function stepsOut(i, w) {
  const c = st.card[i], p = w.post; if (!LAYERS || process.env.SIM_NO_STEP_OUT || !st.walks || me.left < 2 || stuck(i) || !c.strikes.some(s => s.ranged && !s.spell)) return false;
  const seen = []; for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.away[j] && !st.gave[j]) seen.push(j); if (!seen.length && !st.seek?.length) return false;
  const fenced = st.unfenced ? st.cells.slice(0, CELLS) : null; if (fenced) st.cells.set(st.unfenced);   /* it looks beyond its fence: with it up there was nothing out there to look for, and a guard in a study stood idle under fire (until 2026-12-30) */
  const n = st.sz[i] / 2, dark = []; if (!seen.length) for (let q = 0; q < CELLS; q += 3) { const u = q % W, v = (q - u) / W; if (st.cells[q] < TRUNK && !open(me.x + n, me.y + n, u + .5, v + .5)) dark.push(u + .5, v + .5); }
  flood(i, me.x, me.y, me.par, pace(i)); let b = -1, bv = 0;
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] <= 0) continue; const q = s >> 1, u = q % W, v = (q - u) / W; if (dist[s] > pace(i) || gapFt(p.hx, p.hy, 1, u, v, 1) > OUT.feet || !standable(i, u, v)) continue;
    let hit = false, m = 0; for (const j of seen) { const r = st.card[j].reach; if (r && gapFt(u, v, st.sz[i], st.x[j], st.y[j], st.sz[j]) <= r) hit = true; else if (best(i, j, u, v, st.attacks, me.left - 1, 2) >= 0) m = 100; } if (hit) continue;
    for (let k = 0; k < dark.length; k += 2) if (open(u + n, v + n, dark[k], dark[k + 1])) m++; if (!m) continue; const e = m - dist[s] * (seen.length ? 1 : Math.max(1, dark.length / 2) / OUT.dear); if (b < 0 || e > bv) { b = s; bv = e; } }
  if (b < 0) { if (fenced) st.cells.set(fenced); return false; } const pn = st.pn, pathN = st.pathN; putWay(i, b, 1); if (fenced) st.cells.set(fenced); if (!leg.used) { st.pn = pn; st.pathN = pathN; return false; } w.outAt = st.turns; st.anew = true; return true;
}
/** (Real places only; SIM_NO_SHOVE takes it out.) A foe at the brink, and it stands, or can Step, where a Shove sends that one over: it does that first, with a hand free ("Shove"): one with a shield on its arm can't. */
function overEdge(i, w) {
  const c = st.card[i], p = w.post; if (st.attacks || me.left < 1 || st.sz[i] !== 1 || !handFree(i)) return false; const pit = (x, y) => x >= 0 && y >= 0 && x < W && y * W + x < CELLS && st.cells[y * W + x] === BOUND; let b = null, bv = 0;
  for (let d = 0; d < 9; d++) { const u = me.x + d % 3 - 1, v = me.y + Math.floor(d / 3) - 1, on = d === 4; if (!on && (me.left < 2 || stuck(i) || gapFt(p.x, p.y, 1, u, v, 1) > p.feet || !standable(i, u, v) || stepCost(i, me.x, me.y, u, v, 0) !== 1)) continue;
    for (let t = 0; t < st.n; t++) { if (!foe(i, t) || !up(t) || st.z[t] || st.sz[t] !== 1 || Math.max(Math.abs(st.x[t] - u), Math.abs(st.y[t] - v)) !== 1 || !canTrip(c.rank, st.card[t].rank)) continue; const x = 2 * st.x[t] - u, y = 2 * st.y[t] - v; if (!pit(x, y)) continue; const q = (on ? 1 : .9) * (st.card[t].shield ? .9 : 1); if (q > bv) { bv = q; b = { on, u, v, t }; } } }
  if (!b) return false; w.aim = b.t; if (!b.on) { put(DO.STEP, b.u, b.v); st.ps[st.pn - 1] = st.pathN; st.pl[st.pn - 1] = 2; st.path[st.pathN++] = me.y * W + me.x; st.path[st.pathN++] = b.v * W + b.u; me.left--; me.x = b.u; me.y = b.v; } put(DO.SHOVE, -1, b.t); return true;
}
const handFree = i => { const c = st.card[i]; return st.grip[i] === 2 || !c.shield; };
const canShoot = (i, t) => { arm(i); return best(i, t, me.x, me.y, st.attacks, me.left, 2) >= 0; };
/** It makes for the nearest way out, and goes. */
function bolt(i, w) {
  if (stuck(i)) { if (!tryEscape(i)) heldFast(i); return; } if (!start(i, st.left)) return; if (airWay(i, w)) { const on = st.z[i] ? -1 : wayOut(i, w, me.x, me.y, me.par); if (fliesOff(i, w, on < 0 ? 99 : movesTo(i, on))) return; } if (out(i, w, me.x, me.y)) return void put(DO.LEAVE); const to = wayOut(i, w, me.x, me.y, me.par), { x, y, left } = me; if (to < 0) return void (st.card[i].nature ? fight(i, w, goesFor(i, w)) : pickTurn(i));
  putWay(i, to, left); if (leg.there) { if (!(w.forHelp && FETCH.door)) put(DO.LEAVE); return; }   /* a runner for help that only now reaches the way out is not through it yet (FETCH.door): it goes at the start of its next turn, if it still stands */ if (!leg.used) { const f = nearestHit(i, x, y, 1); if (f >= 0) strikes(i, f, x, y, left, 1, 0); }   /* friends stand all along the way */
}
/** Can it get to j and still strike it hand to hand this turn? */
export const inRush = (i, j) => { if (reaches(i, j, me.x, me.y)) return true; const s = flood(i, me.x, me.y, me.par, FAR, GOAL.REACH, j, reachOf(i)); return s >= 0 && movesTo(i, s) < me.left; };
/** "Until a foe is beside it" is said of one whose shots are worth it: a foe it could get at this turn, when its shots would do next to nothing beside the blows it could strike there (LADDERS.slight), else -1. A shot that brings a poison or the like with it is never slight. */
function slight(i, w) {
  const s = nearestHit(i, me.x, me.y, 2); if (s < 0 || st.card[i].strikes.some(q => q.ranged && q.riders?.length)) return -1; const f = goesFor(i, w, j => inRush(i, j)); if (f < 0) return -1; const shots = runOf(i, s, me.x, me.y, me.left, 2); let { x, y, left } = me;
  if (!reaches(i, f, x, y)) { const to = flood(i, x, y, me.par, FAR, GOAL.REACH, f, reachOf(i)); if (to < 0) return -1; left -= movesTo(i, to); x = (to >> 1) % W; y = ((to >> 1) - x) / W; } return shots < LADDERS.slight * runOf(i, f, x, y, left, 1) ? f : -1;
}
/** "Charging straight in, a javelin on the way": out of a rush's reach it runs, and with its last action throws one when somebody is in range. */
function chargeIn(i, w, t) {
  if (t >= 0 && err.t < 0 && !inRush(i, t)) { const n = goesFor(i, w, j => inRush(i, j)); if (n >= 0) t = n; }   /* "javelins only when nobody can be reached": whom it would rather have is too far for this turn, but another isn't (seen.mjs, kin, seed 1: it threw at the fighter from beside him) */
  if (st.card[i].nature.fights.is.rush) mark(i, "ways", "charges in"); const { x, y, par, left } = me, s = t < 0 ? -1 : flood(i, x, y, par, FAR, GOAL.REACH, t, reachOf(i)); if (s < 0 || left < 2 || movesTo(i, s) < left) return fight(i, w, t); w.aim = t; putWay(i, s, left - 1); if (!leg.used) return fight(i, w, t); arm(i); const u = leg.x, v = leg.y, n = left - leg.used, by = nearestHit(i, u, v, 1), f = by >= 0 ? by : nearestHit(i, u, v, 2), k = f < 0 ? -1 : best(i, f, u, v, st.attacks, n, by >= 0 ? 1 : 2);   /* someone within its reach where the run ends: no javelin at that one (seen.mjs, kin, seed 200) */
  if (k >= 0) { put(DO.STRIKE, k, f); return; } clearTo(i, w, t, s);
}
/** "It uses the hook to Trip, then Strikes the one it tripped", also when it has to walk up first: the first of two blows or more at the end of its way becomes the Trip (`strikes` plans one only from where it stands). */
function hook(i) {
  const c = st.card[i], W_ = weigh(i); let k = pn0; while (k < st.pn && (st.pk[k] === DO.STRIDE || st.pk[k] === DO.STEP)) k++; if (k === pn0 || k + 1 >= st.pn || st.attacks || st.pk[k] !== DO.STRIKE || st.pk[k + 1] !== DO.STRIKE) return;
  const s = c.strikes[st.pa[k]], t = st.pb[k]; if (s.ranged || !s.traits.includes("trip") || !up(t) || !tripPays(i, t) || st.prone[t] || st.card[t].immune?.has("prone") || !canTrip(c.rank, st.card[t].rank) || c.athletics < W_.tripEdge + Math.max(0, c.level)) return; mark(i, "ways", "trips them"); st.pk[k] = DO.TRIP;
}
function clearTo(i, w, t) { const { x, y, par, left } = me; st.pn = pn0; st.pathN = pathN0; const s = flood(i, x, y, par, FAR, GOAL.REACH, t, reachOf(i)); putWay(i, s, left); }
let pn0 = 0, pathN0 = 0;
/** The line: beside two others, bow while they are far, sword when they come, the shield up; it goes to nobody it would have to leave the line for. */
function inLine(i, w) {
  const W_ = weigh(i), beside = (x, y) => { let n = 0; for (let k = 0; k < st.n; k++) if (k !== i && !foe(i, k) && up(k) && gapTo(i, x, y, k) <= 5) n++; return n; }, close = () => { const t = goesFor(i, w, j => reaches(i, j, me.x, me.y)); return t; };
  let t = close(); if (t < 0) {
    /* one it can get to with a single move and still stand in the line */
    const reach = reachOf(i); let b = -1, m = 0; if (me.left > 1 && foeGap(i, me.x, me.y) <= 5 * pace(i) + reach) { flood(i, me.x, me.y, me.par, pace(i)); for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s] || dist[s] > pace(i)) continue; const q = s >> 1, x = q % W, y = (q - x) / W, n = Math.min(2, beside(x, y)); if (!n || !standable(i, x, y) || !canReach(i, x, y)) continue; const v = 10 * n - dist[s]; if (b < 0 || v > m) { b = s; m = v; } } }
    /* the gap: fewer than two beside it, and a place that has more */
    if (b < 0 && beside(me.x, me.y) < Math.min(2, w.pals)) { const shot = nearestHit(i, me.x, me.y, 2) >= 0, far = (shot ? 1 : 2) * pace(i); /* with someone to shoot at it closes up only so far that it still can */ m = 10 * beside(me.x, me.y); flood(i, me.x, me.y, me.par, far); for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s] || dist[s] > far) continue; const q = s >> 1, x = q % W, y = (q - x) / W; if (!standable(i, x, y)) continue; const v = 10 * Math.min(2, beside(x, y)) - dist[s] / 2; if (v > m && (!shot || nearestHit(i, x, y, 2) >= 0)) { b = s; m = v; } } }
    if (b >= 0 && !stuck(i)) { putWay(i, b, Math.min(2, me.left)); me.left -= leg.used; me.x = leg.x; me.y = leg.y; me.par = leg.par; if (!me.left) return; t = close(); } }
  const shield = canRaise(i) && foeGap(i, me.x, me.y) <= W_.shieldFeet && (t >= 0 || me.left === 1), n = me.left - (shield ? 1 : 0); let left = n;
  if (t >= 0) { w.aim = t; if (n) left = strikesOnly(i, t, n, 1); } else { const f = nearestHit(i, me.x, me.y, 2); if (f >= 0 && n) { w.aim = f; strikesOnly(i, f, n, 2); left = 0; } }
  if (shield) put(DO.RAISE); else if (left > 0 && st.pn < 9) spare(i, left, me.x, me.y);
}
/* so many Strikes and nothing in place of the last */
export function strikesOnly(i, t, n, which) { arm(i); let left = n, attacks = st.attacks; while (left > 0 && attacks < 2) { const k = best(i, t, me.x, me.y, attacks, left, which); if (k < 0) break; for (let l = attacks === st.attacks ? st.load[i * STRIKES + k] : 0; l > 0; l--) { put(DO.RELOAD, k); left--; } /* a crossbow shot last turn is loaded first */ put(DO.STRIKE, k, t); left -= st.card[i].strikes[k].cost; attacks++; if (st.card[i].strikes[k].reload) break; } return left; }
const canReach = (i, x, y) => { for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && reaches(i, j, x, y)) return true; return false; };
/** The croaker: its powers in its nature's order, from behind its warriors; toward one who defied it, it walks up. */
function croaks(i, w) {
  const c = st.card[i], W_ = weigh(i), hinder = w.intent === INTENT.HINDER, t = goesFor(i, w); if (t >= 0) w.aim = t; if (hinder && t >= 0 && !stuck(i) && me.left > 1 && gapTo(i, me.x, me.y, t) > W_.croakFeet) { const s = flood(i, me.x, me.y, me.par, FAR, GOAL.RANGE, t, W_.croakFeet); if (s >= 0) { putWay(i, s, 1); if (leg.used) { me.left--; me.x = leg.x; me.y = leg.y; me.par = leg.par; } } }
  if (croak(i, w)) return;
  /* N9d: the power it wants to use first is ready and reaches less far than it stands off: it goes in to where that reaches, and doesn't stay where only its shots do (seen in the count: a scamp with a 15-foot breath cast its cantrip from 60 feet for whole fights). Not a timid one */
  if (c.nature.written && !stuck(i) && me.left > 1 && temperOf(c) !== "timid") { let far = 0; for (const [name] of c.nature.fights.is.powers ?? []) if (!w.powered.includes(name) && (far = namedFar(i, name))) break;
    if (far && foeGap(i, me.x, me.y) > far) { const s = flood(i, me.x, me.y, me.par, FAR, GOAL.RANGE, t, far); if (s > -1 && dist[s] > 0) { putWay(i, s, 1); if (leg.used) { w.goesIn = st.turns; me.left--; me.x = leg.x; me.y = leg.y; me.par = leg.par; if (croak(i, w)) return; } } } }
  const how = c.nature.picks?.shoots ?? null; let which = 3, slim = -1;
  if (c.nature.written) { const has_ = afar(i), hand = f => { closeWeapon(i, w); return fight(i, w, f); };
    /* "until a foe is beside it": "as long as nobody stands next to it" */
    if (how === "until a foe is beside it") { if (foeGap(i, me.x, me.y) <= 5) { const f = goesFor(i, w, j => reaches(i, j, me.x, me.y)); if (f >= 0) { mark(i, "shoots"); return hand(f); } } else if (has_ === "now" && (slim = slight(i, w)) >= 0) return hand(slim); else if (has_ === "now" && nearestHit(i, me.x, me.y, 2) >= 0) { mark(i, "shoots"); which = 2; } }
    /* "throws only when nobody can be reached" */ else if (how === "only when it can reach nobody") { const f = reachOf(i) < 0 ? -1 : goesFor(i, w, j => inRush(i, j)); if (f >= 0) { mark(i, "shoots"); return hand(f); } }
    /* "while few of its side are at a foe, then joins them" */ else if (how === "until its friends are close" && t >= 0 && closeBy(i, W_.nearFeet) >= W_.shootsUntil) { mark(i, "shoots"); return hand(t); } else if (how === "whenever that hurts more") mark(i, "shoots");
    /* nothing (left) to shoot or cast: it fights with what it has, but one whose power comes back in a while stays behind those of its own who stand in front (seen in the count: a merchant with one club, a teacher with a cane stood by for whole fights) */
    if (t >= 0 && reachOf(i) >= 0 && (has_ === "never" || has_ === "later" && nearFront(i) > 30)) return hand(t); }
  const at = st.pn, near = nearFront(i), feet = near < 1e9 ? near + W_.backFeet : 0;
  /* behind its warriors: a move back when it stands before them */
  if (!hinder && !stuck(i) && me.left > 2 && feet && foeGap(i, me.x, me.y) < Math.min(feet, 25)) { flood(i, me.x, me.y, me.par, pace(i)); let b = -1, d = foeGap(i, me.x, me.y), m = 0; for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || !dist[s] || dist[s] > pace(i)) continue; const q = s >> 1, x = q % W, y = (q - x) / W, g = Math.min(25, foeGap(i, x, y)); if (g < d || g === d && (b < 0 || dist[s] >= m) || !standable(i, x, y)) continue; b = s; d = g; m = dist[s]; } if (b >= 0) { putWay(i, b, 1); if (leg.used) { me.left--; me.x = leg.x; me.y = leg.y; me.par = leg.par; } } }
  if (area(i)) return; let f = -1; if (c.nature.written && t >= 0) { arm(i); if (best(i, t, me.x, me.y, st.attacks, me.left, which) >= 0) f = t; } if (f < 0) f = nearestHit(i, me.x, me.y, which); if (f >= 0) { w.aim = f; if (which === 2) shoot(i, f, me.x, me.y, me.left); else strikes(i, f, me.x, me.y, me.left, 3, 0); if (st.pn > at) return; }   /* whom it picks, when it can be hit from here; else the nearest */
  if (c.nature.written && afar(i) === "later") return spare(i, me.left, me.x, me.y);
  /* nothing it can send reaches or would do anything: with a foe it can get at, or nobody of its own to stand behind, it fights with what it has (seen in the count: a hag whose curses were spent on nobody stood by for whole fights) */
  if (settling(i) && me.left && !hinder && st.pn === pn0) {
    if (goesTo(i, feet)) return; if (st.left >= 3 && nears(i, feet)) { if (me.left) spare(i, me.left, me.x, me.y); return; }
    if (st.left >= 3 && t >= 0 && reachOf(i) >= 0) { closeWeapon(i, w); return fight(i, w, t); }   /* in range, and nothing it has would do anything: it fights with what it has */
    if (settles(i)) { if (me.left) spare(i, me.left, me.x, me.y); return; } }
  /* in a real place, with friends to stand behind and something ready to send: it goes to where that reaches, behind them, and sends it; it doesn't run at them with its staff because nobody is in range yet (counted 2026-12-31: a healer's first turn ended beside the enemy's wizard, 45 feet in front of its own shields) */
  if (SHIELDS && st.walks && c.nature.written && near < 1e9 && !hinder && !stuck(i) && me.left && afar(i) === "now") { const s = flood(i, me.x, me.y, me.par, FAR, GOAL.RANGE, -1, 30); if (s > -1 && dist[s] > 0) { putWay(i, s, 1, (x, y) => foeGap(i, x, y) >= feet); if (leg.used) { me.left -= leg.used; me.x = leg.x; me.y = leg.y; me.par = leg.par; const g = me.left ? nearestHit(i, me.x, me.y, which) : -1; if (g >= 0) { w.aim = g; strikes(i, g, me.x, me.y, me.left, 3, 0); return; } } if (me.left) spare(i, me.left, me.x, me.y); return; } }
  if (c.nature.written && t >= 0 && !stuck(i) && me.left && reachOf(i) >= 0 && st.pn === pn0) { const f = goesFor(i, w, j => inRush(i, j)); if (f >= 0) { closeWeapon(i, w); return fight(i, w, f); } }
  if (stuck(i) || !me.left) return; const s = flood(i, me.x, me.y, me.par, FAR, GOAL.RANGE, -1, 30); if (s > -1 && dist[s] > 0) { putWay(i, s, 1, hinder || !feet ? null : (x, y) => foeGap(i, x, y) >= feet); if (leg.used) return; } spare(i, me.left, me.x, me.y);
}
/* WHAT ONE WHO SHOOTS OR CASTS DOES WITH THE ACTIONS LEFT (real places, SIM_LAYERS=1; SIM_NO_SETTLE takes it out). The owner, 2026-12-29: a third action "is almost always a defence or utility action", and "Reposistioning to get more adventacus is just smart".
   Counted 2027-01-02 in 119 kinds that cast: nearly one turn in three left an action or more unused, a whole first turn when nobody was in range yet, and the last action after nearly every spell. Two things:
     nears(i)    nobody in range: it goes on to where one Stride next turn brings them in range, and no nearer
     settles(i)  an action over: out of reach of those who could get to it, behind what covers it; where it stands in cover, it Takes Cover */
const SETTLES = !!process.env.SIM_LAYERS && !process.env.SIM_NO_SETTLE, CALM = { cover: 1, near: 1.5, next: 2, step: .02, worth: 1, threat: 25 };   /* FIRST GUESSES: cover from one foe, one foe a Stride from striking it, somebody still in range next turn, each square walked, what makes a move worth it */
const sendsTo = i => { const c = st.card[i]; let far = 30; for (const s of c.strikes) if (s.ranged) far = Math.max(far, s.inc || s.max || 0); c.areas.forEach((a, k) => { if (!a.needs && a.type !== "mend" && a.type !== "boon" && areaReady(i, k)) far = Math.max(far, (a.range ?? 0) + (a.type === "emanation" || !a.range ? a.size ?? 0 : 0)); }); return far; };
/* one Stride, and then a power or a shot that takes the rest: the longest first */
function goesTo(i, feet) {
  const c = st.card[i], far = new Set(); for (const s of c.strikes) if (s.ranged && s.cost < me.left && (!s.spell || s.cast === null || st.uses[i * POOLS + s.cast] > 0)) far.add(s.inc || s.max); c.areas.forEach((a, k) => { if (!a.needs && a.type !== "mend" && a.type !== "boon" && a.cost < me.left && areaReady(i, k)) far.add(a.range || a.size || 0); });
  const from = { ...me }, pn = st.pn, pathN = st.pathN, gap = foeGap(i, me.x, me.y); for (const d of [...far].sort((p, q) => q - p)) { if (!d || gap <= d) continue;
    const s = flood(i, from.x, from.y, from.par, pace(i), GOAL.RANGE, -1, d); if (!(s > -1) || dist[s] <= 0) continue; putWay(i, s, 1); if (leg.used && leg.there) { me.left--; me.x = leg.x; me.y = leg.y; me.par = leg.par; const at = st.pn; area(i); if (st.pn === at) { const f = nearestHit(i, me.x, me.y, 2); if (f >= 0) { st.will.aim = f; strikes(i, f, me.x, me.y, me.left, 2, 0); } } if (st.pn > at) return true; }
    Object.assign(me, from); st.pn = pn; st.pathN = pathN; }
  return false;
}
const settling = i => SETTLES && st.walks && !!st.card[i].nature?.written && !st.will.post && st.card[i].mind !== "mindless" && st.card[i].mind !== "animal" && !st.sky && !wings(i) && !stuck(i) && !st.prone[i];
function nears(i, feet) {
  const to = sendsTo(i), stop = Math.max(feet, to + st.card[i].speed); if (foeGap(i, me.x, me.y) <= stop) return false;
  if (settles(i, me.left)) return true;
  const s = flood(i, me.x, me.y, me.par, FAR, GOAL.RANGE, -1, to); if (!(s > -1) || dist[s] <= 0) return false; putWay(i, s, me.left, (x, y) => foeGap(i, x, y) >= stop); if (!leg.used) return false;
  me.left -= leg.used; me.x = leg.x; me.y = leg.y; me.par = leg.par; settles(i); return true;
}
function settles(i, strides = 1) {
  const c = st.card[i], to = sendsTo(i), here = me.x === st.x[i] && me.y === st.y[i]; if (!me.left || here && watchedHere(i)) return false;
  const good = (x, y) => { let v = CALM.cover * sheltered(i, x, y); for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.gave[j]) { const r = st.card[j].reach; if (r && gapTo(i, x, y, j, r) <= r + CALM.threat) v -= CALM.near; } return foeGap(i, x, y) <= to + c.speed ? v + CALM.next : v; };
  const now = good(me.x, me.y); let b = -1, w = now + CALM.worth; const room = pace(i) * strides; flood(i, me.x, me.y, me.par, room);
  for (let s = 0; s < CELLS * 2; s++) { if (dist[s] === 32767 || dist[s] <= 0 || dist[s] > room) continue; const q = s >> 1, x = q % W, y = (q - x) / W; if (!standable(i, x, y) || strides > 1 && foeGap(i, x, y) > to + c.speed) continue; const v = good(x, y) - CALM.step * dist[s]; if (v > w) { w = v; b = s; } }
  if (b >= 0) { const pn = st.pn, pathN = st.pathN; putWay(i, b, strides); if (leg.used && leg.there) { me.left -= leg.used; me.x = leg.x; me.y = leg.y; me.par = leg.par; if (me.left && sheltered(i, me.x, me.y)) { put(DO.COVER); me.left--; } return true; } st.pn = pn; st.pathN = pathN; }
  if (strides === 1 && sheltered(i, me.x, me.y) && !st.took[i]) { put(DO.COVER); me.left--; return true; } return false;
}
const watchedHere = i => { for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.gave[j]) { const r = st.card[j].reach; if (r && gapTo(i, st.x[i], st.y[i], j, r) <= r) return true; } return false; };   /* beside a foe: what it does there is the rest of the mind's */
/* the next of its named powers that has someone to work on */
const shrugs = (i, name, t) => { const k = st.card[i].areas.findIndex(a => a.name === name); return k >= 0 && shrugged(i, k, t); };
function croak(i, w, move = true) {
  const c = st.card[i]; if (c.nature.written) { if (w.poweredAt !== st.turns) { w.poweredAt = st.turns; w.powered = NONE; } for (const [name, on] of c.nature.fights.is.powers ?? []) { if (w.powered.includes(name) || !named(i, name, t => !shrugs(i, name, t) && (on === "anyone" || has(t, C.FRIGHTENED) > 0 === (on === "frightened")), move)) continue; w.powered = [...w.powered, name]; mark(i, "ways", "uses a power"); return true; } return false; }   /* each of them once a turn */
  for (const [name, on] of c.nature.fights.is.powers ?? []) { const k = c.areas.findIndex(a => a.name === name); if (k < 0 || !areaReady(i, k) || c.areas[k].cost > me.left) continue; const a = c.areas[k], fits = t => on === "anyone" || has(t, C.FRIGHTENED) > 0 === (on === "frightened");
    if (a.type === "emanation") { caught(i, k, me.y * AIM + me.x, me.x, me.y); if (caughtIds.some(t => foe(i, t) && up(t) && !shrugged(i, k, t) && fits(t))) { mark(i, "ways", "uses a power"); put(DO.AREA, k, me.y * AIM + me.x); return true; } } }
  return false;
}
const NONE = [];
/** "Close weapon": the one it uses on whoever is beside it. Only where no other of its weapons reaches farther: it would lose a blow by it */
function closeWeapon(i, w) { const c = st.card[i], name = c.nature.fights.is.beside; if (!c.nature.written || !name || w.only || st.grip[i] === 2) return; const s = c.strikes.find(s => !s.ranged && s.name === name); if (!s || s.reach < reachOf(i)) return; w.only = q => q.ranged || q.name === name; if (foeGap(i, me.x, me.y) <= s.reach) mark(i, "ways", "close weapon"); }
/** "Keeps an action for its shield": the turn is laid with one action less, and the shield comes last. Not in a mistake's turn, which may be just that */
function shielded(i, go) {
  if (!st.card[i].nature.fights.is.shield || !st.card[i].nature.written || err.row !== null || !me.left || !canRaise(i) || foeGap(i, me.x, me.y) > weigh(i).shieldFeet) return go(); if (me.left-- > 1) go(); for (let k = 0; k < st.pn; k++) if (st.pk[k] === DO.RAISE) return; if (st.pn && AGAIN.has(st.pk[st.pn - 1])) return; /* it thinks again after that, and the action is still there */ mark(i, "ways", "raises its shield"); put(DO.RAISE);
}
const AGAIN = new Set([DO.SHOVE, DO.GRAB, DO.PUSH, DO.ESCAPE, DO.AREA]);
/** "It defends itself, its young or its lair": one that wants to be left alone doesn't go after those who draw off, once all it sees do, until one comes nearer again or hurts it. Looked at as its turn begins. */
function drawsOff(i, w) { const now = new Int16Array(MAX).fill(-1); let all = true, any = false, back = false; for (let j = 0; j < st.n; j++) if (foe(i, j) && up(j) && !st.gave[j]) { const g = now[j] = gap(i, j), was = w.gaps?.[j] ?? -1; any = true; if (was < 0 || g < was + 10 || reaches(i, j, st.x[i], st.y[i])) all = false; if (was < 0 || g < was) back = true; } w.gaps = now; w.letsGo = any && !w.harmed && (all || w.letsGo && !back); }
/* how near the nearest of its warriors is to a foe */
/* in a real place only those who stand with it are its shields (within BESIDE feet): a friend in hiding far ahead, or one who went round, screens nobody (counted 2026-12-31: a healer walked out in front of its own shields because a scout lay hidden near the foes). With none beside it, all of them count, as before */
const BESIDE = 30, SHIELDS = process.env.SIM_LAYERS && !process.env.SIM_NO_SHIELDS;
/* nor is one who hangs back to shoot or cast itself: three casters each waited behind the other two (counted 2027-01-02: of 119 kinds that cast, whole bands that stood and did nothing) */
const alsoFar = (i, j) => SETTLES && st.walks && !!st.card[i].nature?.written && (st.card[j].name === st.card[i].name ? st.will?.intent === INTENT.SHOOT && st.card[i].nature.picks?.shoots !== "only when it can reach nobody" : spellsOf(st.card[j]) > 2), spellsOf = c => (c.strikes ?? []).filter(s => s.spell && s.ranged).length + (c.areas ?? []).filter(a => a.spell && a.type !== "mend" && a.type !== "boon").length;   /* what it knows of a friend: its own kind does as it does; of another kind, that it is one who casts */
const nearFront = i => { let d = 1e9, by = 1e9; for (let j = 0; j < st.n; j++) if (j !== i && !foe(i, j) && up(j) && !alsoFar(i, j)) { const g = foeGap(j, st.x[j], st.y[j]); d = Math.min(d, g); if (SHIELDS && st.walks && gap(i, j) <= BESIDE) by = Math.min(by, g); } return by < 1e9 ? by : d; };
/** How far from the foes one who shoots or casts stays when it walks: behind its own shields. 0: it has none, or is no such creature */
export { nears, settles, ducks };   /* for settle.test.mjs */
export const behindThem = i => { if (!SHIELDS || !st.walks || !st.card[i].nature?.written || st.will?.intent !== INTENT.SHOOT) return 0; const d = nearFront(i); return d < 1e9 ? d + weigh(i).backFeet : 0; };
const closeBy = (i, feet) => { let n = 0; for (let j = 0; j < st.n; j++) if (j !== i && !foe(i, j) && up(j) && foeGap(j, st.x[j], st.y[j]) <= feet) n++; return n; };

const DOES = {
  [INTENT.FLEE]: bolt,
  [INTENT.YIELD]: (i, w) => { if (!st.gaveOnce[i] && !has(i, C.FLEEING)) put(DO.YIELD); },
  [INTENT.LURK]: (i, w) => { if (w.post) mark(i, "post"); if (w.post && start(i, st.left)) { goTo(i, w.post.hx, w.post.hy, 0); if (me.left > 0 && anyUp(i)) spare(i, me.left, me.x, me.y); } },   /* it stands where it was set, and with foes in sight it does what one can from there: its shield, a threat; or it lies where it hides */
  [INTENT.GUARD]: (i, w) => w.post ? atPost(i, w) : w.prize >= 0 ? DOES[INTENT.SEIZE](i, w) : overMeal(i, w),   /* over its meal it may catch one more: that one it holds like any other */
  [INTENT.STAND]: (i, w) => fight(i, w, goesFor(i, w)),
  [INTENT.LINE]: inLine, [INTENT.SHOOT]: croaks, [INTENT.HINDER]: croaks,
  [INTENT.SEIZE]: (i, w) => { const n = st.card[i].nature, holding = n.fights.is.holding; if (shake(i, w)) return; if (n.written && w.prize < 0 && w.meal < 0 && croak(i, w)) return;
    if (n.wants.is === "a meal" && w.prize < 0 && w.meal >= 0 && lies(i, w.meal)) return overMeal(i, w);   /* it brought that one down this very turn: the new intent waits for its next, but it doesn't run on to another (seen.mjs, alone, seed 28) */
    if (n.wants.is === "feeding" && w.prize < 0) { const t = fallen(i, w); if (t >= 0 && feed(i, w, t)) return; } w.only = holding && w.prize >= 0 ? s => s.name === holding || !st.card[i].strikes.some(q => q.name === holding) : n.fights.is.opens === "grabbing" && st.card[i].strikes.some(q => q.grab) ? s => s.grab > 0 : null; if (w.only) mark(i, "ways", holding && w.prize >= 0 ? "uses on the held" : "opens with a grab"); if (w.prize < 0) closeWeapon(i, w); fight(i, w, goesFor(i, w)); },
  [INTENT.DOWN]: (i, w) => { const n = st.card[i].nature, how = n.fights.is, W_ = weigh(i); if (n.written && croak(i, w)) return; w.only = how.opens === "grabbing" && w.prize < 0 && st.card[i].strikes.some(q => q.grab) ? s => s.grab > 0 : null; if (w.only) mark(i, "ways", "opens with a grab");
    if (n.fallen.is === "keeps hitting" && W_.cruel && !sparesDown(i) && (w.mk === null || !gloats(st.card[i])) /* with --mistakes it is a mistake with a cause ("cruelty"), and no roll */ && !st.attacks && me.left > 1) for (let j = 0; j < st.n; j++) if (lies(i, j) && reaches(i, j, me.x, me.y)) { if (toss(i, 100, 3) >= 100 * W_.cruel) break; st.maul = 1; arm(i); const k = best(i, j, me.x, me.y, 0, 1, 1); st.maul = 0; if (k < 0) break; mark(i, "fallen"); put(DO.STRIKE, k, j); me.left--; const t = goesFor(i, w); w.aim = t; st.attacks++; try { fighter(i, { want: t, shots: false, knock: W_.followUps }); } finally { st.attacks--; } return; }
    if (foeGap(i, me.x, me.y) <= 5 || !how.shootsUntil) closeWeapon(i, w); const t = goesFor(i, w); if (how.rush) { chargeIn(i, w, t); if (how.trips) hook(i); return; }
    if (how.shootsUntil && closeBy(i, W_.nearFeet) < W_.shootsUntil && foeGap(i, me.x, me.y) > 5) { const slim = n.written ? slight(i, w) : -1; if (slim >= 0) { closeWeapon(i, w); return fight(i, w, slim); } let f = t >= 0 && nearestHit(i, me.x, me.y, 2) >= 0 ? t : -1; if (f >= 0) { arm(i); if (best(i, f, me.x, me.y, st.attacks, me.left, 2) < 0) f = nearestHit(i, me.x, me.y, 2); w.aim = f; mark(i, "shoots"); return void shoot(i, f, me.x, me.y, me.left); } }
    fight(i, w, t); }
};
/* for the count alone: someone lies in its reach, and it leaves that one */
const lyingBy = i => { const p = st.card[i].nature.picks.fallen; if (p === "leaves" || p === SILENT) for (let j = 0; j < st.n; j++) if (lies(i, j) && reaches(i, j, me.x, me.y)) return mark(i, "fallen"); };
/* the ways of fighting in which it stands before its foe and may threaten first */
const ABOUT_IT = new Set([INTENT.DOWN, INTENT.HINDER]);
/** One who is no fighter lets the others go first (LAGS), and throws or shoots what it has from where it stands. */
/* A PACK ANIMAL KEEPS WITH ITS PACK (only where a scenario's creatures hear: st.seek.heard is set at all). A timid or wary animal that hunts in a pack does not run at a knot of foes alone:
   when the one it goes for stands with another foe within LEASH feet, and none of its own side that is up is within LEASH feet of that foe or of itself, it makes for its nearest friend
   and comes on with it. A bold one, one already hurt by them, or one with nobody left, goes in. LEASH is a FIRST GUESS. */
const LEASH = 30, LAYERS = !!process.env.SIM_LAYERS;   /* LAYERS: its pack is its own kind, not whatever else fights on its side (rats ran past the heroes to a spider in its web, 2026-12-30); and a swarm is a pack by itself */
/* THE KILL GROUND (packet.mjs: ground; a scenario's setting `holds`, a TRIAL): until it has stood on the square its band gave it, it goes there, whoever it sees, and shoots from where it gets to with what the walk leaves it. Once there it is its own creature again. */
function fallsBack(i, w) {
  const q = st.stand ?? -1; if (q < 0 || w.stood || st.card[i].mind === "mindless" || stuck(i)) return false; const x0 = q % W, y0 = (q - x0) / W, there = () => gapFt(me.x, me.y, st.sz[i], x0, y0, 1) <= 5; if (there()) { w.stood = true; return false; }
  if (!goTo(i, x0, y0, 0)) { w.stood = true; return false; } if (there()) w.stood = true; if (me.left) { const t = goesFor(i, w, j => canShoot(i, j)); if (t >= 0) me.left = strikesOnly(i, t, me.left, 2); spare(i, me.left, me.x, me.y); } return true;
}
function packWaits(i, w) {
  const c = st.card[i]; if (st.seek?.heard === undefined || c.mind !== "animal" || c.discipline !== "pack" || LAYERS && (c.traits ?? []).includes("swarm") || w.harmed || w.intent !== INTENT.DOWN && w.intent !== INTENT.SEIZE) return false; const t = goesFor(i, w); if (t < 0) return false;
  let others = 0, near = -1, far = Infinity; for (let j = 0; j < st.n; j++) { if (j === i || st.dead[j] || !up(j)) continue; if (foe(i, j)) { if (j !== t && gap(j, t) <= LEASH) others++; continue; } if (st.gave[j] || LAYERS && !(st.card[j].name === c.name || c.pack && st.card[j].pack)) continue; const g = Math.min(gap(j, t), gap(j, i)); if (g <= LEASH) return false; if (gap(j, i) < far) { far = gap(j, i); near = j; } }
  if (!others || near < 0) return false; mark(i, "wants"); if (goTo(i, st.x[near], st.y[near], 1)) spare(i, me.left, me.x, me.y); return true;
}
function lags(i, w) {
  const c = st.card[i], less = noFighter(c); if (!less || w.intent !== INTENT.DOWN && w.intent !== INTENT.SHOOT) return false; const g = foeGap(i, me.x, me.y); if (g <= LAGS.near || g > 1e8) return false; let front = 0, crowd = 0, foes = 0, beaten = 0;
  for (let j = 0; j < st.n; j++) { if (j === i || st.dead[j]) continue; if (foe(i, j)) { if (up(j)) { foes++; beaten += beat(looks(i, j)); } else { foes++; beaten++; } continue; } if (!up(j) || st.gave[j]) continue; if (foeGap(j, st.x[j], st.y[j]) < g) front++; if (st.card[j].name === c.name && gap(i, j) <= 10) crowd++; }
  if (!front) return false; const born = (new Dice(Math.imul(st.seed, 0x2F0B4C47) ^ Math.imul(i + 1, 0x19D699A5)).int(201) - 100) / 100 * LAGS.nerve;
  if (less + LAGS.front * Math.min(LAGS.fronts, front) - LAGS.crowd * Math.min(LAGS.crowds, crowd) - (w.harmed ? LAGS.stung : 0) - (foes ? LAGS.beaten * beaten / foes : 0) - LAGS.waited * (w.lagged ?? 0) + born < LAGS.at) return false;
  if (w.lagAt !== st.turns) { w.lagAt = st.turns; w.lagged = (w.lagged ?? 0) + 1; } const f = nearestHit(i, me.x, me.y, 2); if (f >= 0) { w.aim = f; shoot(i, f, me.x, me.y, me.left); } else spare(i, me.left, me.x, me.y); return true;
}
/** The turn of a creature with a nature. */
export function act(i) {
  const w = st.will; w.only = w.how = null; notice(i, w); decide(i, w); if (st.card[i].nature.picks) { mark(i, "mind"); mark(i, "discipline"); for (const k of WORD[w.intent] ?? []) mark(i, "about", k); } st.maul = weigh(i).fallen > 0 ? 1 : 0;
  if (w.intent === INTENT.FLEE || w.intent === INTENT.FETCH) return void bolt(i, w); if (w.intent === INTENT.YIELD) return void DOES[INTENT.YIELD](i, w); if (w.intent === INTENT.LURK && (!w.post || waitsDark(i, w))) return;
  if (quails(i, w)) return;
  if (stuck(i) && w.intent !== INTENT.LURK) { if (w.intent === INTENT.SHOOT || w.intent === INTENT.HINDER) { if (st.held[i] !== 2) { me.x = st.x[i]; me.y = st.y[i]; me.par = st.diag; me.left = st.left; if (croak(i, w)) return; } } const f = nearestHit(i, st.x[i], st.y[i], 1); if (f >= 0) w.aim = f; return void heldFast(i); }
  if (w.intent === INTENT.LURK) return void DOES[INTENT.LURK](i, w);
  if (!start(i, st.left)) return; pn0 = st.pn; pathN0 = st.pathN; if (w.fear.mad && MAD.has(w.intent)) { closeWeapon(i, w); if (st.card[i].strikes.some(s => !s.ranged && !s.spell)) w.only = s => !s.ranged && !s.spell; return void chargeIn(i, w, goesFor(i, w)); }   /* N9e: it has lost its head (fear.mjs): whatever it was about, it runs at them */
  if (ABOUT_IT.has(w.intent) && threatens(i, () => st.walks && st.band?.given?.target && st.band.t >= 0 && up(st.band.t) ? st.band.t : goesFor(i, w))) return;   /* a threat first, when that is worth more than the blow it costs (THREATS) */
  /* it perceives nobody who stands: what its nature does then */
  if (!anyUp(i) && !(w.intent === INTENT.GUARD || w.intent === INTENT.SEIZE && w.prize < 0 && st.card[i].nature.wants.is === "feeding" && fallen(i, w) >= 0)) { const wait = () => { mark(i, "lost"); if (st.card[i].nature.lost.is === "follows" || w.harmed || st.seek.heard && st.card[i].mind !== "mindless") search(i);   /* or it hears the fight and has seen nobody yet: whoever has a mind of its own goes to see (one at a post is not here: it guards) */   /* nobody stands and is shot at by someone it can't see */
    else spare(i, me.left, me.x, me.y); }; if (holding()) heed(i, w, wait); else wait(); return; }
  if (toTheNoise(i, w)) return search(i);
  if (st.card[i].nature.written) lyingBy(i); const own = () => { if (w.letsGo && w.intent !== INTENT.GUARD) { mark(i, "wants"); return spare(i, me.left, me.x, me.y); } if (fallsBack(i, w) || packWaits(i, w) || lags(i, w)) return; shielded(i, () => DOES[w.intent]?.(i, w)); if (st.card[i].nature.written && st.card[i].nature.fights.is.trips) hook(i); }, go = st.band === null ? own : () => heed(i, w, own); if (w.mk !== null) return errs(i, w, go); go(); ducks(i, w);
}
/* a walk that stops short of them, or a turn with an action over, ends behind what stands there: Take Cover (anyone with a mind of its own; SIM_NO_SETTLE) */
const PLAIN = new Set([DO.STRIDE, DO.STEP, DO.STRIKE, DO.RAISE, DO.RELOAD, DO.DEMORALIZE]);
function ducks(i, w) {
  if (!settling(i) || st.anew || st.holds[i] || st.hid[i] || w.fear.mad || has(i, C.FLEEING)) return; let x = st.x[i], y = st.y[i], left = st.left; for (let k = 0; k < st.pn; k++) { const d = st.pk[k]; if (!PLAIN.has(d)) return; left -= d === DO.STRIKE ? st.card[i].strikes[st.pa[k]].cost : 1; if (d === DO.STRIDE || d === DO.STEP) { x = st.pa[k]; y = st.pb[k]; } }
  if (left > 0 && st.pn < 9 && (st.pn || !st.took[i]) && sheltered(i, x, y)) put(DO.COVER);
}
