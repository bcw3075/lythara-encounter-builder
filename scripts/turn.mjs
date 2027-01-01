/* A monster's turn as plain data: what a plan means, whether it's legal, and where a step stands. Pure: no Foundry globals.
   The glue gathers live values first. Every step a plan may hold: Strike, Stride, Step, Crawl, Fly, Swim, Climb, Burrow, Stand, Drop Prone, Take Cover,
   Draw, Release, Interact, abilities, spells and Sustain, Hide, Sneak, Seek, Point Out, flee, Delay, speech, orders and Command an Animal. */
import { needsUnmet } from "./needs.mjs";
import { expandParts, partFeet } from "./parts.mjs";
import { sizeWords, nameHolds, rendUnmet } from "./standard.mjs";
import { confusedBar, fleeBar } from "./forced.mjs";
import {FT, burrowVertical, climbDistance, distanceBetween, entered, headingOf, heightCost, swimDistance } from "./move.mjs";
import { areaName, isSpace, placeable } from "./area.mjs";
import { cleanOrder, orderWords } from "./orders.mjs";
import { cleanSay } from "./speech.mjs";
import { DEAF_FLAT, cleanCommand, commandWords } from "./command.mjs";
import { pointResult } from "./pointout.mjs";
import { IT, pro } from "./pronoun.mjs";
import { LONG_WAIT, extraFor, rallyWords } from "./wording.mjs";
/** What each step kind costs. An ability's cost is its own (0 for a free action); 1 here is only the fallback. */
export const COSTS = { strike: 1, stride: 1, fly: 1, swim: 1, climb: 1, burrow: 1, release: 0, draw: 1, step: 1, crawl: 1, stand: 1, "drop-prone": 1, "take-cover": 1, ability: 1, spell: 1, hide: 1, sneak: 1, seek: 1, flee: 1, interact: 1, delay: 0, order: 0, say: 0, "command-animal": 1, "point-out": 1, sustain: 1, none: 0 };
/* Interact and Delay (0.12.0). Interact (https://2e.aonprd.com/Actions.aspx?ID=2296): 1 action, manipulate; the module can't know what a monster does
   with its hands, so it posts a card saying what, and the GM applies it, as for any ability the module can't run. Restrained bars manipulate actions;
   Grabbed asks a DC 5 flat check for them, lost on a failure. Delay (ID 2294): a free action when its turn begins, so it must be the plan's only step and
   nothing may have been done this turn; the monster leaves the order and comes back after the named creature's turn, which must still be to come this
   round (waiting for one that has acted would lose the turn's actions, and the rules then put it back where it was). Start- and end-of-turn effects
   happen at once: the module ends the turn as usual and moves the monster's initiative to just after that creature's. */
export const INTERACT_MAX = 120, GRABBED_FLAT = 5;
/** A basic save's damage by the target's degree of success, 0 critical failure to 3 critical success: double, full, half, none. Rules: Basic Saving Throws
    (https://2e.aonprd.com/Rules.aspx?ID=2297). */
export const SAVE_MULT = [2, 1, 0.5, 0];
/** What the Conditions Manager says it would do with a power's or a spell's save (its `api.saveReads`), as the step carries it (0.73.0): { shares: how
    much of the rolled damage each degree takes, when the save isn't a basic one but its results say it ("takes half damage"); cm: the manager answers the
    save, its conditions and its own dice }. shares only when they can be trusted: never more for a better save (a result's text can carry the wrong
    heading), one damage roll before the results, and none of it persistent (half of that isn't "no persistent damage"). */
export function saveParts(reads, { basic = false, damaging = false, damages = 1, lasting = false } = {}) {
  const deg = reads?.degrees; if (!deg) return {};
  const base = [0, 1, 2, 3].map(d => deg[d]?.base ?? (d === 3 ? 0 : null)), sound = base.every(b => b != null) && base.every((b, d) => !d || b <= base[d - 1]) && base[1] > 0;
  return { ...(!basic && damaging && damages === 1 && !lasting && sound ? { shares: base } : {}), ...([0, 1, 2, 3].some(d => deg[d]) || reads.immunity ? { cm: true } : {}) };
}
/** The share of the rolled damage a save's degree takes: by the step's own results, else a basic save's. */
export const saveShare = (degree, shares = null) => (shares ?? SAVE_MULT)[degree] ?? 0;
/** Does the module roll and apply this step's damage by its save? */
export const rollsDamage = step => !!step?.damaging && (!!step.basic || !!step.shares);
/** Abilities that follow a Strike (Rhea, 2026-11-07: run for real). Each needs the monster's last action to be a successful Strike that lists it, and is an
    Athletics check that neither applies nor counts toward the multiple attack penalty. Rules: Grab, Knockdown, Push, Pull, and the Improved ones as free
    actions (https://2e.aonprd.com/MonsterAbilities.aspx: IDs 45, 46, 47, 71, 66). Grapple https://2e.aonprd.com/Actions.aspx?ID=2376, Trip ID 2382,
    Reposition ID 2379, Shove (Player Core). */
export const FOLLOW_UPS = { grab: "grapple", "improved-grab": "grapple", knockdown: "trip", "improved-knockdown": "trip", push: "shove", "improved-push": "shove", pull: "reposition", "improved-pull": "reposition" };
/* 0.50.0 (found live): a stance's own check reads its DC from the card PF2e posted. PF2e leaves "@self.level" unresolved on the card
   (it works it out when the link is clicked, as the level's DC) and keeps the adjustment apart, so both are applied here. */
export const LEVEL_DC = [14, 15, 16, 18, 19, 20, 22, 23, 24, 26, 27, 28, 30, 31, 32, 34, 35, 36, 38, 39, 40, 42, 44, 46, 48, 50];
export function selfCheckDc(dataset, level) {
  const raw = String(dataset?.pf2Dc ?? "").trim(), adj = Number(dataset?.pf2Adjustment) || 0;
  const base = raw === "@self.level" ? (level < 0 ? 13 : LEVEL_DC[Math.min(Math.max(0, Math.trunc(level || 0)), LEVEL_DC.length - 1)]) : raw && Number.isFinite(Number(raw)) ? Number(raw) : NaN;
  return Number.isFinite(base) ? base + adj : NaN;
}
export const CHECK_WORD = { grapple: "Grapple", trip: "Trip", shove: "Shove", reposition: "Reposition", demoralize: "Demoralize" };
const SIZES = ["tiny", "sm", "med", "lg", "huge", "grg"];
const MOVES = ["stride", "step", "crawl", "sneak", "flee", "fly", "swim", "burrow"], ONE_SQUARE = ["step", "crawl"];
/** Steps that change only whether the monster is prone, and what they leave it. Rules: Prone (https://2e.aonprd.com/Conditions.aspx?ID=88). */
export const POSTURES = { stand: false, "drop-prone": true };
export const WORD = { stride: "Stride", step: "Step", crawl: "Crawl", sneak: "Sneak", flee: "Flee", fly: "Fly", swim: "Swim", climb: "Climb", burrow: "Burrow" };
/** The Athletics DC to Swim in flowing water (a river or creek channel): Player Core's sample Swim tasks put flowing water at trained, and GM Core's
    simple DC for trained is 15. Calm water (a pond or lake) is an automatic critical success and needs no roll. */
export const SWIM_DC = 15;
/** The Athletics DC to Climb a tree without a climb Speed: Player Core's sample Climb tasks put a typical tree at trained (a low-branched one at
    untrained), and GM Core's simple DC for trained is 15. The maps don't say which trees are low-branched, so every tree is a typical one. */
export const CLIMB_DC = 15;
/* Fleeing off the map (Rhea, 2026-11-08): a `flee` step is a Stride that must end on the outermost ring of squares, the map's edge, and must be the plan's
   last step. Once the monster stands there the turn stops and the GM chooses on the card: Extend map (the monster keeps its turn and is asked again
   from a fresh packet) or Let them get away (it leaves the fight; its token stays, hidden and flagged). Ending an ordinary Stride on the ring triggers nothing. */
export const SIDES = ["north", "east", "south", "west"];
/** Which edges of a cols × rows map a creature of `size` squares touches when its top-left square is `square`: [] when none. */
export function edgeSides(square, size = 1, cols = 0, rows = 0) {
  if (!Array.isArray(square) || !(cols > 0 && rows > 0)) return [];
  const [x, y] = square, n = Math.max(1, size), out = [];
  if (y <= 0) out.push("north"); if (x + n >= cols) out.push("east"); if (y + n >= rows) out.push("south"); if (x <= 0) out.push("west");
  return out;
}
/** A Step or a Crawl moves 5 ft; one that Foundry would charge more for (a diagonal after an odd number this turn) is refused. Rules: Step https://2e.aonprd.com/Actions.aspx?ID=2304; Crawl (Player Core): prone, Speed 10+, 5 ft, stays prone. */
export const STEP_FT = 5;
/** Hide, Sneak and Seek (Rhea, 2026-11-07): PF2e's own action posts its secret card, and the module presses Visioner's own buttons on it, so Visioner alone
    decides who the monster is hidden from or finds. Rules: Hide (https://2e.aonprd.com/Actions.aspx?ID=62), Sneak (ID 63), Seek (ID 2301). A Seek covers a
    15-ft burst at a grid corner within 30 ft, or a 30-ft cone from the monster (Angel's default, from the older printed rule; the remaster leaves it to
    the GM, about 30 ft or less). A Sneak moves up to half its Speed, as Visioner counts it: half, rounded down to 5 ft. */
export const SEEK = { burst: 15, cone: 30, range: 30 };
export const sneakSpeed = speed => Math.floor(Math.floor((Number(speed) || 0) / 2) / STEP_FT) * STEP_FT;
/** Actions that keep a hidden or undetected creature so (Rules: Hide, Sneak: anything other than Hide, Sneak or Step makes it observed). An attack keeps
    its off-guard for that attack and reveals it after; anything else reveals it just before (Rhea chose this, 2026-11-07). "none" does nothing at all. */
/** The steps the extra action of one quickened with a limit pays for (ctx.hasteOnly: the kinds, or true for Haste's own). */
const extraKinds = ctx => Array.isArray(ctx.hasteOnly) ? ctx.hasteOnly : ["strike", "stride"];
/** What a monster knows it last did to stay unseen, for its packet. did: "start" when it lay in wait as the fight began (0.87.9). */
export const triedWords = t => !t ? null : `${t.did === "start" ? "lay in wait, hidden, when the fight began" : t.did === "sneak" ? "Sneaked" : "Hid"} ${t.did === "start" ? `(round ${t.round})` : `in round ${t.round}`}, and has only Hidden, Sneaked or Stepped since`;
const KEEPS_HIDDEN = ["hide", "sneak", "step", "none", "delay", "order", "say"];   /* an order is speech, which is no action at all (0.28.0, design review 6) */
/** Whether a step is an attack: a Strike, or an ability or spell with the attack trait. */
export const isAttack = s => s?.do === "strike" || ((s?.do === "ability" || s?.do === "spell") && !!s.attack);
/** Whether the monster comes out of hiding just before this step (true) or just after it (an attack), or not at all. */
export const revealsBefore = s => !!s && (!KEEPS_HIDDEN.includes(s.do) || (s.do === "say" && s.intent === "yield")) && !isAttack(s);   /* giving itself up shows it (0.29.0 review 10) */
export const revealsAfter = s => isAttack(s);
/** Is what Visioner just wrote on a token a new Take Cover? `now`: the pair's flag, `ch`: what changed in it. A Hide made from one keeps its fields, and one whose
    hiding was let go goes back to "cover only": neither is new. Pure. */
export function coverTaken(now, ch) {
  if (!now || !ch) return false;
  return now.coverOnly === true ? !("coverOnly" in ch) || "observerId" in ch : ch.coverOverrideSource === "take_cover_action" && now.coverOverrideSource === "take_cover_action";
}
/** Keeping Visioner's stored hiding true with its automatic visibility on (0.51.0, the 2026-12-04 self-test's W2 to W5 and W8): a Hide, Sneak or
    stealth-initiative result is stored as an override that Visioner doesn't expire when creatures move. Rules: hidden or undetected lasts only while
    the creature has standard or greater cover from that observer or is concealed from it (Hide: "you become observed again"; Sneak: ending with
    neither, "you automatically become observed"). `live` is Visioner's own reading of light, senses and walls without the override; a hiding state
    holds if that reading is concealed or worse, or with standard or greater cover, or with Legendary Sneak. A "seen" state left by a Seek, stealth
    initiative, Attack Consequences, a Hide or a Sneak holds only while the senses allow it (W8: a creature found in the light, then gone into the dark; W4: stealth
    initiative wrote "observed" with no line of sight; a failed Hide's or Sneak's "observed" once the creature is in the dark). A GM's own state from
    Visioner's manager ("manual_action") is never second-guessed: the GM may let a quiet action pass (Hide). Answers null (it holds), "open" (no cover
    or concealment: the hiding ends) or "seen" (the senses can't keep it seen). A Diversion's hiding (0.87.7) needs neither
    cover nor concealment: a Step keeps it, a longer walk and the turn's end take it (`endDiversion`, Visioner). */
export const SEEN_RANK = { observed: 0, concealed: 1, hidden: 2, undetected: 3, unnoticed: 3 };
const AUTO_SEEN = ["seek_action", "encounter_stealth_initiative", "consequences_action", "hide_action", "sneak_action"];
export function hidingHolds({ state, live, cover = "none", source = null, legendary = false, coverOnly = false, timed = false } = {}) {
  if (coverOnly || timed || source === "manual_action" || source === "diversion_action" || !(state in SEEN_RANK) || !(live in SEEN_RANK)) return null;
  if (SEEN_RANK[state] >= 2) return SEEN_RANK[live] >= 1 || cover === "standard" || cover === "greater" || legendary ? null : "open";
  return AUTO_SEEN.includes(source) && SEEN_RANK[live] > SEEN_RANK[state] ? "seen" : null;
}
/** A Sneak's degree against one observer (Sneak, ID 63): the card's total, plus the cover bonus from that observer (+2 standard, +4 greater), against
    its Perception DC; a natural 20 or 1 a degree up or down. 0 critical failure to 3 critical success. */
export function sneakDegree(total, die, dc, cover = "none") {
  if (!Number.isFinite(total) || !Number.isFinite(dc)) return null;
  const t = total + (cover === "greater" ? 4 : cover === "standard" ? 2 : 0);
  let d = t >= dc + 10 ? 3 : t >= dc ? 2 : t > dc - 10 ? 1 : 0;
  if (die === 20) d = Math.min(3, d + 1); else if (die === 1) d = Math.max(0, d - 1);
  return d;
}
/** What a Sneak's degree leaves against an observer it started hidden from or undetected by, by the rules: a critical failure is spotted (observed,
    unless invisible: then hidden), so its stored state goes back to Visioner's own reading ("release"); a failure leaves
    it hidden, not undetected ("hidden"); otherwise Visioner's result stands (null). */
export function sneakAfter(degree, state, { invisible = false } = {}) {
  if (!(SEEN_RANK[state] >= 2) || degree == null) return null;
  if (degree === 0) return invisible ? (SEEN_RANK[state] === 3 ? "hidden" : null) : "release";
  if (degree === 1 && SEEN_RANK[state] === 3) return "hidden";
  return null;
}
const same = (a, b) => a?.[0] === b?.[0] && a?.[1] === b?.[1];
/** "A", "A and B", "A, B and C". */
export const listWords = (xs = []) => xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
/** The GM's line when a monster acts while hidden and its own hiding ends (0.51.0 build 4, F1: the old line read "and their Stride gives them away, X still can't see
    them", where "their" could be the foes'). The action comes in brackets so no pronoun can point at the foes. `why` is actWords' phrase; a leading
    "{their} " is dropped. `seen`: those who see it now; `still`: those who still can't (dark, or out of sight). Pronoun markers stay for pro(). */
export function outOfHidingWords(name, foes = [], why = "", seen = [], still = []) {
  const act = String(why || "").trim().replace(/^\{their\} /, "") || "acting";
  const sees = seen.length ? `${listWords(seen)} ${seen.length > 1 ? "see" : "sees"} {them} now` : "";
  const cant = still.length ? `${listWords(still)} still can't see {them} where {they} {is|are} (dark, or out of sight)` : "";
  return `${name} acted while hidden from ${listWords(foes)} (${act})${sees ? `: ${sees}` : ""}${cant ? `; ${cant}` : ""}.`;
}
/** Which requests' packets to slim when a new one comes for `tokenId` (0.63.0, Rhea 2026-12-12: "the combat runner needs some optimizaring"; a five-hour
    fight's record reached 647 KB, 532 KB of it old packets, and Foundry rewrote it on every write). Every request with a packet except each other
    monster's newest one, which a reaction of that monster's still reads (`packetFor`); the new request's own monster keeps only the new one. */
export function packetsToSlim(requests = {}, tokenId = null) {
  const newest = new Map();
  for (const [id, r] of Object.entries(requests ?? {})) { if (!r?.packet || r.tokenId === tokenId) continue; const b = newest.get(r.tokenId); if (!b || (r.at ?? 0) >= (b.at ?? 0)) newest.set(r.tokenId, { id, at: r.at ?? 0 }); }
  const keep = new Set([...newest.values()].map(x => x.id));
  return Object.entries(requests ?? {}).filter(([id, r]) => r?.packet && !keep.has(id)).map(([id]) => id);
}
/** What a slimmed request keeps of its packet: its label, its allies' labels and the notebook as it was sent (the History's "remembered"). */
export function slimPacket(p = {}) {
  const nb = p?.notebook;
  return { you: { label: p?.you?.label ?? null }, allies: (p?.allies ?? []).map(a => ({ label: a?.label ?? null })), ...(nb ? { notebook: { remembers: nb.remembers ?? [], alliesDid: nb.alliesDid ?? [], ...(nb.side ? { side: nb.side } : {}) } } : {}) };
}
/** Which players a card's speaker is unseen by (0.63.0, `markUnseen`). `players`: [{ id, eyes: [token ids of the creatures that player owns on the map] }];
    `from`: the ids of the creatures that have the speaker hidden, undetected or unnoticed; `party`: unseen by the whole party; `gmHidden`: Foundry's
    hidden. A player sees it through any one of their own creatures; one with none on the map goes with the party. */
export function whoCantSee(players = [], from = new Set(), party = false, gmHidden = false) {
  if (gmHidden) return players.map(p => p.id);
  return players.filter(p => p.eyes?.length ? p.eyes.every(t => from.has(t)) : !!party).map(p => p.id);
}

/** Check a plan against what the glue gathered. Returns { ok: true, steps } with each step resolved, or { ok: false, reason }.
    ctx: { actions (left this turn), attacksBefore (attacks already made this turn, for the multiple attack penalty), strikes: [{ id, name, reach, ranged, maxRange, shotsLeft (null: not counted), ammo (its name), stack (shots from one stack are counted together) }],
    targets: { label: { name, square, pos, span, size, elev, depth, flat } or { name, distance, flat } }, me: { square, pos, span, size, elev, depth } (pos and span: where the
    token really is and how wide, in squares, as PF2e measures it, fractional off the grid; distances use them, routes and occupancy the rounded square and
    size; a hidden target has no pos, so it is measured from the square the monster knows), speed (land), cantAct (why it can't act at all, or null),
    cantMove (why it can't use any move action, Stand included: grabbed, immobilized, restrained; or null), cantAttack (why it can't Strike, or null), prone (whether it starts the plan prone),
    route(from, to, before, { step, kind }) → { ok, route, cost } or { ok: false, reason }, before being the routes of this plan's earlier moves (the diagonal count
    runs across the turn), step asking for a single 5-ft square (a Step or a Crawl, named by kind) rather than a Stride }. Only what the monster perceives is in
    targets. A Stride, Step or Crawl moves where later steps are measured from; a Stand ends Prone for the rest of the plan and Drop Prone starts it.
    Take Cover (Rhea's rule B, 2026-11-07): tookCover (it is Taking Cover now), coverFrom ({ label: "standard" | "greater" }: the cover Visioner gives it now
    against each creature it sees, observed or concealed), nearCover(square, size) (a wall or a thick trunk in a square next to it). Names here are labels
    when the reason goes to the thinker.
    Abilities: abilities ([{ id, name, kind: "action" | "free" | "reaction" | "passive", cost, traits, usesLeft, followUp (a check from FOLLOW_UPS, or null),
    effect (the word a Strike's effects list for it) }]), strikes' `effects`, me.cat and each target's `cat` (size categories), `held` (it is grabbed or
    restrained), and last (its last action this turn before the plan, from `lastAction`; null at the start of a turn).
    Spells (2026-11-07): spells ([{ id, name, ranks: [{ rank, pool, left }] (pool null for a cantrip or an at-will spell; several spells can share a pool,
    such as a spontaneous caster's slots of one rank or the focus pool), minActions, maxActions (null: not castable on a turn, such as a reaction or one
    taking minutes), range (feet, or null for none or unlimited), touch, targets (how many creatures it targets; 0 for none or only itself), area
    ({ type, size } or null), attack (a spell attack roll), save ({ stat, basic } or null), damaging, traits, critText (its text lists what a critical
    success does) }]), allies ({ label: { name, square, size, elev, depth } }: its allies and itself, which a spell may target), saveRows (Toolbelt's Target
    Helper is on, so a save can be rolled from its rows), cmSaves (0.64.0: the Conditions Manager takes a save spell's result) and reach (its longest melee reach, for touch spells).
    Hide, Sneak, Seek (2026-11-07): lightAt(square) ("bright" | "dim" | "dark" at a square), concealed (it has the concealed condition); Hide uses
    coverFrom too. A Sneak goes like a Stride at half Speed; a Seek must be the plan's last step (it is asked again after, with what it found).
    Interact and Delay (0.12.0): grabbed (it has the grabbed condition: a manipulate action needs a DC 5 flat check), fresh (nothing done this turn yet,
    so a Delay is still possible), order ({ label: "later" | "earlier" | "self" }: for every creature it could name, whether its turn is still to come
    this round).
    Climb and Release (0.15.0): climbSpeed, treesAt(square) (the trees it could climb from there, `treesBeside`: [{ at, top }], tallest first), onTree
    ({ at, top }: the tree it is up now, from the token's flag, or null), holding ([{ id, name }]: what it holds in its hands, which a Climb needs free),
    and each Strike's `dropped` (the weapon it is made with lies on the ground) and `weapon` (that weapon's item id).
    Burrow (0.16.0): burrowSpeed, below (it is burrowed under the ground now), soilAt(square) (every square of its footprint there is soil it can dig
    through), and route's kind "burrow" with { surface } (it comes up at the end, so the end square must be free of creatures it knows of).
    Orders (0.28.0): orders ({ ok, why (why it can't give one now), jobs: [{ id, name }] (the kinds in its band whose job an order can change),
    fallBack (where its band's plan says falling back leads, in words) }; null for a creature that leads no band).
    Speech (0.29.0): speech ({ say: { ok, why }, yield: { ok, why } }: whether it may say its sentence to the party now and whether it may
    yield, speech.mjs `speechFor`) and yielded (it has yielded and stands down: every plan is refused).
    Earth Glide (0.17.0): glides (it burrows through rock and earth: soilAt then means "it can dig there", rock included) and surfaceAt(square) (its
    footprint there is open floor it can come up onto, not inside rock, a wall, a trunk or deep water). */
const PREP = "(?:to|at|toward|towards|into|onto|from|near)";   /* words of place only: "by 4, 12 damage" or "in 1, 2" keep their numbers (0.39.11 review 4) */
const COORD = "\\[?\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*\\]?";
/** Text for the GM without map squares (0.39.11, the live test: the card read "They close to 18,17" and "to square 18, 17", which she had to squint
    at). Drops a square with the word that leads to it ("to square 18, 17", "at [4, 5]", "(square 3, 0)", "18,17"); the rest reads on. For the card and
    the History, never for the thinker, the editor's fields or a refusal. */
export function plainSquares(text) {
  let s = String(text ?? "");
  s = s.replace(new RegExp(`\\s*\\((?:the\\s+)?(?:square|corner)?\\s*${COORD}\\)`, "gi"), " ");
  s = s.replace(new RegExp(`,?\\s+${PREP}(?:\\s+the\\s+corner)?(?:\\s+square)?\\s+${COORD}`, "gi"), " ");
  s = s.replace(new RegExp(`,?\\s+(?:the\\s+corner\\s+|square\\s+)${COORD}`, "gi"), " ");
  s = s.replace(/\s*\[\s*\d{1,3}\s*,\s*\d{1,3}\s*\]/g, " ").replace(/\s+\d{1,3},\d{1,2}\b(?![\d,])/g, " ");
  return s.replace(/\s+([.,;:!?)])/g, "$1").replace(/,([.,;:])/g, "$1").replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ").trim();
}
/** A plan that does nothing at all: every step "none" (0.39.11). Do it ends such a turn, Auto or not (Rhea, live test 2026-11-23: "technically it
    should have ended the turn for me"), and the card says so: there is nothing for her to see or apply. */
export const idlePlan = steps => Array.isArray(steps) && steps.length > 0 && steps.every(s => s?.do === "none");
/** The closed door a plan names (0.47.1, F1): the known door whose segment is nearest the one given (the packet clips walls to its box), within a square. */
export function doorNamed(doors, seg) {
  const mid = c => [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2], m = mid(seg); let best = null, bd = Infinity;
  for (const d of doors) { const on = nearestOn(d.c, m), dist = Math.hypot(on[0] - m[0], on[1] - m[1]); if (dist < bd) { bd = dist; best = d; } }
  return bd <= 1 ? best : null;
}
const nearestOn = ([ax, ay, bx, by], [px, py]) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0; return [ax + t * dx, ay + t * dy]; };
/** A square past the map's last column or row (0.61.0, EB-50). size: [columns, rows], or nothing when the map isn't known (then never off). */
export const offMap = (sq, size) => Array.isArray(size) && size.length === 2 && Array.isArray(sq) && (sq[0] >= size[0] || sq[1] >= size[1]);
/** Is a door's segment within reach of a creature on square [x, y] of `size` squares? Reach in feet; 5 ft means the door lies on its edge. */
export function doorInReach(c, [x, y], size = 1, reach = 5) {
  const pad = Math.max(0, reach / 5 - 1) + .01, x0 = x - pad, y0 = y - pad, x1 = x + size + pad, y1 = y + size + pad;
  for (let k = 0; k <= 20; k++) { const px = c[0] + (c[2] - c[0]) * k / 20, py = c[1] + (c[3] - c[1]) * k / 20; if (px >= x0 && px <= x1 && py >= y0 && py <= y1) return true; }
  return false;
}
export function checkPlan(plan, ctx) {
  /* every reason is written about the monster with markers (pronoun.mjs) and comes out in its own pronoun: ctx.pro, "it" when none is given */
  /* 0.75.0: a power made of plain actions (Pounce, Gallop) is written out as its parts first; `expanded` in the answer is the plan with them, for the caller to keep */
  const x = ctx && Array.isArray(plan?.steps) ? expandParts(plan, ctx) : null; if (x && !x.ok) return { ok: false, reason: pro(x.reason, ctx.pro ?? IT) };
  if (x) plan = { ...plan, steps: x.steps, nums: x.nums };
  const { clip, ...r } = shortened(plan, ctx, checkPlanIt(plan, ctx)); if (x?.changed && r.ok) r.expanded = x.steps; return typeof r?.reason === "string" ? { ...r, reason: pro(r.reason, ctx?.pro ?? IT) } : r;
}
/** 0.69.0 (F9 of the dress rehearsal, and the 2026-12-01 live fight, whose ghast was refused twice for it): a Stride one square too long goes as far as
    it can along its own way (`short` in the answer names the plan's step), when every step after it still works from there and the square asked for wasn't one it would hide or Take Cover at; the step
    keeps the square asked for (`wanted`). Otherwise the refusal stands. Only where the caller says so (`ctx.clip`): never when the GM's Change is checked, only at the look before the step. */
function shortened(plan, ctx, r) {
  if (r.ok || !ctx?.clip || !r.clip) return r;
  const { n, to, wanted } = r.clip, size = ctx.me?.size ?? 1;
  if (ctx.nearCover?.(wanted, size) && !ctx.nearCover(to, size)) return r;
  const again = checkPlanIt({ ...plan, steps: plan.steps.map((s, k) => k === n ? { ...s, to: [...to], wanted: [...wanted] } : s) }, { ...ctx, clip: false });
  return again.ok ? { ...again, short: { n, to: [...to], wanted: [...wanted] } } : r;
}
function checkPlanIt(plan, ctx) {
  if (!plan || !Array.isArray(plan.steps)) return { ok: false, reason: "The plan has no steps." };
  if (ctx?.yielded) return { ok: false, reason: "{They} {has|have} yielded and {stands|stand} down: {they} {takes|take} no actions until the GM answers {their} yield." };   /* 0.29.0, design review 3 */
  /* 0.56.0 (EB-45): the legality gate stands alone: a step kind is one of its own (never an inherited name), and the turn's actions are a number */
  if (!ctx || typeof ctx.actions !== "number" || Number.isNaN(ctx.actions)) return { ok: false, reason: "I can't tell how many actions {they} {has|have} this turn." };
  const usedNow = new Set();   /* the abilities this plan has used so far (0.67.0) */
  let left = ctx.actions, attacks = ctx.attacksBefore ?? 0, here = ctx.me?.square ?? null, herePos = ctx.me?.pos ?? here, hereElev = Number(ctx.me?.elev) || 0, prone = !!ctx.prone, took = !!ctx.tookCover, tookProne = false, moved = false, sought = false, surfaced = false, opening = false, fled = false, ordered = false, said = false, gaveUp = false, last = ctx.last ?? null; const steps = [], routes = [], uses = {}, pools = {}, shots = {};
  const commanded = new Set(), pointed = new Set();   /* 0.30.0: one command an animal and one Point Out a creature in a plan */
  const gives = new Set(), sustainedNow = new Set(), grabbed = new Set();   /* grabbed: whom a Grab earlier in this plan goes at (0.75.0) */   /* 0.46.0: the self-effects its earlier steps put on (by uuid); the spells it Sustains in this plan */
  /* up a tree it climbed (it holds on there: no Stride, Step and the like until it climbs down), and what it holds in its hands */
  let tree = hereElev > 0 && ctx.onTree ? ctx.onTree : null, below = !!ctx.below; if (below) hereElev = 0;   /* its token sits below 0; once up it stands at 0 */ const holding = new Map((ctx.holding ?? []).map(h => [h.id, h.name])), released = new Set(), drawn = new Set(), drawnItem = new Map(), handsOf = new Map((ctx.holding ?? []).map(h => [h.id, Number(h.hands) || 1]));
  let freeHands = Math.max(0, (ctx.hands ?? 2) - [...handsOf.values()].reduce((s, n) => s + n, 0) - (ctx.handsOnFoes ?? 0));   /* draw (0.33.2): hands free now, by what it holds, and whom (0.83.3) */
  const upTree = word => `{they} {is|are} ${Math.round(hereElev)} ft up the tree at [${tree.at[0]}, ${tree.at[1]}], so {they} can't ${word} there: a Climb (a "climb" step) with "height": 0 gets {them} down${ctx.flySpeed > 0 ? `, or {they} can Fly off` : ""}.`;
  /* distances from where each creature really stands (pos, fractional off the grid), as PF2e and the packet measure them; after a move, from the square it moved to */
  /* a troop is measured from, and to, the nearest of its tokens (0.67.1): `parts`, squares away from the one the plan names */
  const spots = (at, parts) => [at, ...(parts ?? []).map(([a, b]) => [at[0] + a, at[1] + b])];
  const distanceTo = (t, reach) => { const p = t.pos ?? t.square; return herePos && p ? Math.min(...spots(herePos, ctx.me.parts).flatMap(h => spots(p, t.parts).map(q => distanceBetween({ x: h[0], y: h[1], size: ctx.me.span ?? ctx.me.size ?? 1, elev: hereElev, depth: ctx.me.depth }, { x: q[0], y: q[1], size: t.pos ? t.span ?? t.size ?? 1 : t.size ?? 1, elev: t.elev, depth: t.depth }, { reach })))) : t.distance; };
  /* 0.55.0 (EB-9): a wall that blocks movement between where it stands then and the creature it aims at (no line of effect). Not for an earth barrier
     (a Strike at one is a Strike at the wall itself), itself, or while it is below ground. */
  const walled = t => { if (typeof ctx.effect !== "function" || !t || t.slab || t.self || below || !herePos) return false; const p = t.pos ?? t.square; if (!p) return false;
    return !spots(herePos, ctx.me?.parts).some(h => spots(p, t.parts).some(q => ctx.effect(h, ctx.me?.span ?? ctx.me?.size ?? 1, q, t.pos ? t.span ?? t.size ?? 1 : t.size ?? 1))); };
  const wallWords = (t, where = "") => `a wall stands between {them} and ${t.name}${where}: nothing {they} {does|do} reaches through it (no line of effect). Move to where nothing solid is in between first.`;
  /* what a power's requirements are held against, as things stand at that step (0.75.0) */
  const needFacts = target => ({ strikes: (ctx.strikes ?? []).map(s => ({ id: s.id, name: s.name, inHand: !s.dropped && !(s.weapon && released.has(s.weapon)) && (!s.sheathed || (drawn.has(s.weaponItem) && !released.has(s.id))) })), holding: [...holding.values()], freeHands, prone, me: ctx.me,
    grips: Object.values(ctx.targets ?? {}).filter(t => t.held), maybe: Object.values(ctx.targets ?? {}).filter(t => t.maybeHeld), gripsNow: grabbed.has(target) || (!target && grabbed.size > 0), nearFoe: Object.values(ctx.targets ?? {}).some(t => !t.dead && distanceTo(t, 5) <= 5) });
  const freed = new Set();   /* whose hold an Escape earlier in this plan goes at (0.79.0) */
  const toLoad = {};   /* reload actions still owed by each Strike this plan has shot with or loaded (0.75.0) */
  const owes = s => s.id in toLoad ? toLoad[s.id] : s.unloaded ?? 0;
  /* Fleeing and Confused take its choices away (0.75.0, forced.mjs): what a move's end does to the distance is measured with the creature on its new square */
  const forced = step => {
    if (!ctx.fleeing && !ctx.confused) return null;
    const label = ctx.fleeing?.from ?? ctx.confused?.target ?? null, t = label ? ctx.targets?.[label] ?? ctx.allies?.[label] ?? null : null, was = t && herePos ? distanceTo(t, null) : null;
    let will = null; if (was != null && Array.isArray(step.to)) { const keep = [herePos, hereElev]; herePos = step.to; if (step.height != null) hereElev = step.height; will = distanceTo(t, null); [herePos, hereElev] = keep; }
    const facts = { was, will, ability: step.do === "ability" ? (ctx.abilities ?? []).find(a => a.id === step.item) : null, spell: step.do === "spell" ? (ctx.spells ?? []).find(x => x.id === step.item) : null };
    const ready = step.do === "none" && left > 0 && t && !ctx.confused?.none && !ctx.cantAttack && !walled(t) ? (ctx.strikes ?? []).find(s => !s.dropped && !s.sheathed && !(s.weapon && released.has(s.weapon)) && !(s.bothToUse && freeHands < 1 && handsOf.get(s.weapon) !== 2) && !owes(s) && (s.shotsLeft == null || (shots[s.stack ?? s.id] ?? 0) < s.shotsLeft) && (s.ranged ? !s.maxRange || distanceTo(t, null) <= s.maxRange : distanceTo(t, s.reach) <= s.reach))?.name ?? null : null;
    return fleeBar(step, ctx.fleeing, facts) ?? confusedBar(step, ctx.fleeing ? null : ctx.confused, { ...facts, ready });
  };
  /* a square farther from what it flees that one move from where the plan leaves it gets to (0.79.0): the squares beside it first, then the farthest, a dozen looks at most */
  const farther = () => { const t = ctx.targets?.[ctx.fleeing.from] ?? ctx.allies?.[ctx.fleeing.from], air = hereElev > 0 && ctx.flySpeed > 0, kind = air ? "fly" : prone ? "crawl" : "stride", most = air ? ctx.flySpeed : prone ? (ctx.speed >= 2 * STEP_FT ? STEP_FT : 0) : ctx.speed;
    if (!t || !here || !ctx.route || !(most > 0) || (!air && ctx.waterAt?.(here))) return null;
    if (ctx.hasteOnly && kind !== "stride" && left <= 1 && !steps.some(x => extraKinds(ctx).includes(x.do))) return null;   /* what is left is Haste's own action, which no Fly or Crawl can use */
    const feetAt = sq => { const keep = herePos; herePos = sq; const d = distanceTo(t, null); herePos = keep; return d; }, now = distanceTo(t, null), n = Math.floor(most / STEP_FT), all = [];
    for (let x = -n; x <= n; x++) for (let y = -n; y <= n; y++) if (x || y) { const sq = [here[0] + x, here[1] + y], feet = feetAt(sq); if (sq[0] >= 0 && sq[1] >= 0 && feet > now) all.push({ sq, feet, kind, by: Math.max(Math.abs(x), Math.abs(y)) }); }
    const goes = c => { const w = ctx.route(here, c.sq, routes, { step: kind === "crawl", kind }); return !!w?.ok && w.cost <= most && !ctx.onTrap?.(c.sq); };
    return all.sort((a, b) => b.feet - a.feet || a.by - b.by).slice(0, 12).find(goes) ?? all.filter(c => c.by === 1).find(goes) ?? null; };
  let meta = null; const put = s => steps.push(meta ? { ...s, power: meta.power, actions: meta.actions } : s);   /* meta: the part of a power this step is (0.75.0) */
  for (const [n, step] of plan.steps.entries()) {
    let at = `Step ${plan.nums?.[n] ?? n + 1}`, pw = null; meta = null;
    if (!Object.hasOwn(COSTS, step.do)) return { ok: false, reason: `${at}: I can't do "${step.do}" yet.` };
    if (sought) return { ok: false, reason: `${at}: a Seek has to be the plan's last step. You are asked again after it, with what {they} found.` };
    if (opening) return { ok: false, reason: `${at}: opening a door has to be the plan's last step. You are asked again after it, with the door open.` };
    if (surfaced) return { ok: false, reason: `${at}: coming up out of the ground has to be the plan's last step: below ground {they} {perceives|perceive} little, so you are asked again at the surface with what {they} {perceives|perceive} there.` };
    if (fled) return { ok: false, reason: `${at}: a flee has to be the plan's last step: at the edge the GM decides, and you are asked again if the map is extended.` };
    if (gaveUp) return { ok: false, reason: `${at}: a yield has to be the plan's last step: {they} {stands|stand} down, and nothing after it would happen.` };
    /* burrowed (0.16.0): earth stands between it and everything (no line of effect, Rules ID 2382), so it can only Burrow (on, or up), Delay or do nothing */
    if (below && !["burrow", "delay", "none"].includes(step.do)) return { ok: false, reason: `${at}: {they} {is|are} burrowed under the ground, where {they} can't reach, see or affect anything above. A Burrow with "up": true brings {them} to the surface first (1 action).` };
    /* 0.52.0 (the 2026-12-05 game review, finding 3): a Strike or Point Out aimed at a creature already dead or destroyed does
       nothing; an away character's Needle Darts went at a destroyed guardian. A dying creature isn't dead (for a monster it is no target either: next lines). An ability is
       left alone: some are made for a corpse (Consume Flesh; review 10). */
    const dead = typeof step.target === "string" && ["strike", "point-out"].includes(step.do) ? ctx.targets?.[step.target] : null;   /* a spell: checkSpell, after its own words for Heal, Harm and buffs */
    if (dead?.dead) return { ok: false, reason: `${at}: ${dead.name ?? step.target} is already dead or destroyed: a step aimed at them would do nothing. Aim at a creature still in the fight.` };
    /* 0.86.0 (Rhea, 2026-12-29): no monster picks someone who is down for a Strike, a spell or a power. A confused one goes where the dice send it; getting loose is no attack */
    if (["strike", "spell", "ability", "sustain"].includes(step.do) && !(step.do === "ability" && step.item === "escape")) { const low = [step.target, ...(Array.isArray(step.targets) ? step.targets : []), ...(Array.isArray(step.over) ? step.over : [])].find(l => typeof l === "string" && ctx.targets?.[l]?.fallen && l !== ctx.confused?.target);
      if (low) return { ok: false, reason: `${at}: ${ctx.targets[low].name ?? low} is down. ${fallenWords(ctx, low)}` }; }
    if (!ctx.cantAct) { const no = forced(step); if (no) return { ok: false, reason: `${at}: ${no}` }; }
    /* Sustain (0.46.0): 1 action, once a round for each spell it is sustaining; an area spell whose Sustain repeats it is aimed again, with no slot spent */
    if (step.do === "sustain") {
      if (ctx.cantAct) return { ok: false, reason: `${at}: ${ctx.cantAct}` };
      const su = (ctx.sustaining ?? []).find(x => x.id === step.item);
      if (!su) return { ok: false, reason: `${at}: {they} {isn't|aren't} sustaining "${step.item}"${(ctx.sustaining ?? []).length ? ` ({they} {is|are} sustaining ${listWords(ctx.sustaining.map(x => x.id))})` : ""}.` };
      if (su.sustained || sustainedNow.has(su.id)) return { ok: false, reason: `${at}: ${su.name} is already sustained this round (or was cast this round): Sustain it again on a later turn.` };
      if (left < 1) return { ok: false, reason: `${at}: no actions left.` };
      const again = su.spell.area && placeable(su.spell.area) && su.spell.save?.basic && su.spell.damaging;
      if (again) {
        const r = checkSpell({ do: "spell", item: su.id, ...(step.target ? { target: step.target } : {}), ...(step.at ? { at: step.at } : {}), ...(step.toward ? { toward: step.toward } : {}), ...(step.deliberate ? { deliberate: true } : {}) }, { ...su.spell, minActions: 1, maxActions: 1 }, { ctx, at, attacks, distanceTo, pools: {}, here, elev: hereElev, walled, wallWords });
        if (!r.ok) return r;
        steps.push({ ...r.step, actions: 1, sustain: true, key: su.key });
      } else steps.push({ do: "sustain", item: su.id, itemName: su.name, key: su.key, actions: 1 });
      left -= 1; sustainedNow.add(su.id); last = { do: "sustain" }; continue;
    }
    if (step.do === "spell") {
      if (ctx.cantAct) return { ok: false, reason: `${at}: ${ctx.cantAct}` };
      const sp = (ctx.spells ?? []).find(s => s.id === step.item);
      if (!sp) return { ok: false, reason: `${at}: {they} {has|have} no spell called "${step.item}" {they} can cast now${(ctx.abilities ?? []).some(a => a.id === step.item) ? ` (${step.item} is an ability: use an "ability" step)` : ""}.` };
      const r = checkSpell(step, sp, { ctx, at, attacks, distanceTo, pools, here, elev: hereElev, walled, wallWords });
      if (!r.ok) return r;
      if (r.step.actions > left) return { ok: false, reason: `${at}: no actions left${r.step.actions > 1 ? ` (${sp.name} takes ${r.step.actions})` : ""}.` };
      left -= r.step.actions; if (r.pool) pools[r.pool] = (r.pool in pools ? pools[r.pool] : r.poolLeft) - (r.poolCost ?? 1);
      steps.push(r.step);
      attacks += Number(r.step.mapCounts) || 0;
      if (r.step.attack) took = tookProne = false;
      last = { do: "spell", item: sp.id, target: r.step.target ?? null };
      continue;
    }
    const ab = step.do === "ability" ? (ctx.abilities ?? []).find(a => a.id === step.item) : null;
    if (step.do === "ability") {
      if (!ab) return { ok: false, reason: `${at}: {they} {has|have} no ability called "${step.item}"${ctx.strikes?.some(s => s.id === step.item) ? ` (${step.item} is a Strike: use a "strike" step)` : ""}.` };
      if (ab.kind === "passive") return { ok: false, reason: `${at}: ${ab.name} is passive: it is always on, not something to do.` };
      if (ab.kind === "reaction") return { ok: false, reason: `${at}: ${ab.name} is a reaction, used when its trigger happens, not planned on {their} own turn.` };
    }
    if (ab) {
      if (ctx.cantAct) return { ok: false, reason: `${at}: ${ctx.cantAct}` };
      const now = { ...ab, usesLeft: ab.id in uses ? uses[ab.id] : ab.usesLeft, usedNow: usedNow.has(ab.id) }, facts = () => needFacts(step.target);
      const r = ab.trample ? checkTrample(step, now, { ctx, last, at, here, elev: hereElev, prone, tree, routes, facts }) : checkAbility(step, now, { ctx, last, at, attacks, distanceTo, channeled: gives, here, elev: hereElev, walled, wallWords, facts });
      if (!r.ok) return r;
      /* 0.86.0: a power that names nobody goes on at whom the last Strike hit (Grab, Knockdown, Push, Constrict, Rend, Swallow Whole): not when that Strike dropped them */
      { const l = step.target ? null : r.step.target; if (l && ctx.targets?.[l]?.fallen && l !== ctx.confused?.target && step.item !== "escape") return { ok: false, reason: `${at}: ${ctx.targets[l].name ?? l} is down. ${fallenWords(ctx, l)}` }; }
      if (r.gives) gives.add(r.gives);   /* 0.46.0: an effect it puts on itself earlier in the plan (Channel Elements before a blast, a stance once) */
      /* Grab's hold takes an action even for Improved Grab (Monster Core: it still needs an action to extend the duration); a blast its 1 or 2 */
      const cost = r.step.mode === "hold" ? 1 : r.cost ?? abilityCost(ab);
      if (cost > left) return { ok: false, reason: `${at}: no actions left${cost > 1 ? ` (${ab.name} takes ${cost})` : ""}.` };
      left -= cost; usedNow.add(ab.id); if (ab.usesLeft != null) uses[ab.id] = (ab.id in uses ? uses[ab.id] : ab.usesLeft) - 1;
      /* a card power that Interacts to reload (Running Reload): what each weapon in its hands still owes goes down by one (0.75.0) */
      const loads = ab.loads && r.step.mode === "card" ? (ctx.strikes ?? []).filter(s => s.reload && owes(s) && !s.dropped && !s.sheathed && !(s.weapon && released.has(s.weapon))) : []; for (const s of loads) toLoad[s.id] = owes(s) - 1;
      steps.push({ ...r.step, actions: cost, ...(loads.length ? { loads: loads.map(s => s.id) } : {}) });
      attacks += Number(r.step.mapCounts) || 0;
      if (r.step.attack) took = tookProne = false;
      if (r.step.check === "grapple") grabbed.add(r.step.target);
      /* 0.79.0: the steps after an Escape are planned as if it works (a failed one has it asked again); while another creature it knows of still holds it, it stays held */
      if (r.step.mode === "escape") { freed.add(r.step.target); if (!Object.entries(ctx.targets ?? {}).some(([k, x]) => x.holding && !freed.has(k)) && ctx.held !== false) ctx = { ...ctx, cantMove: null, cantAttack: null, grabbed: false }; }   /* held false: only immobilized, by a spell or a net, which no Escape is known to lift */
      if (r.step.mode === "trample") { routes.push(r.step.route); here = [...r.step.to]; herePos = here; moved = true; took = tookProne = false; }   /* 0.76.0 */
      last = { do: "ability", item: ab.id, target: r.step.target ?? null, ...(r.step.check === "grapple" || r.step.mode === "hold" ? { grips: r.step.target, ...(r.step.skill ? { byHand: true } : {}) } : {}) };   /* a free action is an action too: a second follow-up can't come after it */
      continue;
    }
    /* a part of a power (0.75.0): read from the creature's own ability, never from the step; the first part pays for the whole and meets its requirements */
    if (step.power) {
      const own = (ctx.abilities ?? []).find(a => a.id === step.power.of && a.parts), p = own?.parts.parts[step.power.k], before = n ? steps.at(-1)?.power : ctx.lastPower, first = !!step.power.first;
      if (!p || (p.do !== step.do && p.or !== step.do) || (!first && !(before?.of === own.id && (before.k < step.power.k || (before.half === 1 && step.power.half === 2))))) return { ok: false, reason: `${at}: that is part of a power, and the rest of it isn't there: change or leave out the whole power.` };
      if (first) { const no = abilityGate({ ...own, usesLeft: own.id in uses ? uses[own.id] : own.usesLeft, usedNow: usedNow.has(own.id) }, { ctx, last, facts: () => needFacts(null) }); if (no) return { ok: false, reason: `${at}: ${no}` }; }
      const cost = first ? abilityCost(own) : 0; if (cost > left) return { ok: false, reason: `${at}: no actions left${cost > 1 ? ` (${own.name} takes ${cost})` : ""}.` };
      if (first) { usedNow.add(own.id); if (own.usesLeft != null) uses[own.id] = (own.id in uses ? uses[own.id] : own.usesLeft) - 1; }
      const { x, feet, plus, bonus } = p, { after, hidden } = own.parts, hit = step.do === "strike";
      pw = p; meta = { actions: cost, power: { of: own.id, k: step.power.k, name: own.name, ...(first ? { first: true } : {}), ...(step.power.half ? { half: step.power.half } : {}), ...(hidden ? { hidden: true } : {}), ...(hit && bonus ? { bonus } : {}), ...(hit && after ? { after } : {}), ...(!hit && x ? { x } : {}), ...(!hit && feet ? { feet } : {}), ...(!hit && plus ? { plus } : {}) } };
      at = `${at} (${own.name}'s ${WORD[step.do] ?? "Strike"})`; left -= cost;
    } else {
      if (COSTS[step.do] > left) return { ok: false, reason: `${at}: no actions left.` };
      left -= COSTS[step.do];
    }
    if (step.do === "none") { steps.push({ do: "none" }); last = { do: "none" }; continue; }
    if (ctx.cantAct) return { ok: false, reason: `${at}: ${ctx.cantAct}` };
    /* an order to its band (0.28.0, Rhea's R3-3): speech, so it costs no action; one a round; data only (a label or a place: design review 8) */
    if (step.do === "order") {
      const oc = ctx.orders ?? { ok: false, why: "{they} {doesn't|don't} lead a band" };
      if (ordered) return { ok: false, reason: `${at}: one order a round: this plan already has one.` };
      if (!oc.ok) return { ok: false, reason: `${at}: {they} can't give an order now: ${oc.why}.` };
      /* its last action may end the turn before it speaks (a re-plan with no actions left ends it: design review 7) */
      if (n > 0 && left <= 0) return { ok: false, reason: `${at}: give the order before {their} last action, not after: once {their} actions are spent the turn can end before {they} {speaks|speak}.` };
      const c = cleanOrder({ part: step.part, target: step.target, at: step.at, job: step.job, say: step.say }); if (!c.ok) return { ok: false, reason: `${at}: ${c.reason}` };
      const o = c.order, kinds = oc.jobs ?? [];
      if (o.at && offMap(o.at, ctx.mapSize)) return { ok: false, reason: `${at}: [${o.at[0]}, ${o.at[1]}] is off the map (it is ${ctx.mapSize[0]} by ${ctx.mapSize[1]} squares, from [0, 0]).` };   /* 0.61.0 (EB-50) */
      if (o.job && !kinds.some(j => j.id === o.job)) return { ok: false, reason: `${at}: {their} band has no kind "${o.job}": ${kinds.length ? `the kinds are ${listWords(kinds.map(j => `"${j.id}" (${j.name})`))}` : "there are no kinds to give a job to"}.` };
      const mine = o.target && (ctx.allyLabels?.includes?.(o.target) || !!ctx.allies?.[o.target]);
      if (o.target && !mine && !ctx.targets?.[o.target]) return { ok: false, reason: `${at}: {they} can only send {their} band at a creature {they} {perceives|perceive} {themself}, and {they} {doesn't|don't} perceive "${o.target}".` };
      steps.push({ do: "order", order: o, words: orderWords(o, { ally: !!mine, jobName: kinds.find(j => j.id === o.job)?.name ?? "", fallBack: oc.fallBack ?? "" }) }); ordered = true; continue;
    }
    /* a sentence to the party (0.29.0, Rhea's R3-7): speech, so it costs no action; one a round; a yield ends the plan, and a creature with no
       language can still yield by what it does */
    if (step.do === "say") {
      const sc = ctx.speech ?? { say: { ok: false, why: "{they} can't speak to them here" }, yield: { ok: false, why: "{they} can't yield here" } };
      if (said) return { ok: false, reason: `${at}: one sentence a round: this plan already has one.` };
      const c = cleanSay({ intent: step.intent, say: step.say }); if (!c.ok) return { ok: false, reason: `${at}: ${c.reason}` };
      const isYield = c.say.intent === "yield";
      if (isYield && !sc.yield?.ok) return { ok: false, reason: `${at}: {they} can't yield now: ${sc.yield?.why}.` };
      if (!isYield && !sc.say?.ok) return { ok: false, reason: `${at}: {they} can't speak to them now: ${sc.say?.why}.` };
      /* its last action may end the turn before it speaks (a re-plan with no actions left ends it), as for an order */
      if (n > 0 && left <= 0) return { ok: false, reason: `${at}: ${isYield ? "yield" : "say it"} before {their} last action, not after: once {their} actions are spent the turn can end before {they} {speaks|speak}.` };
      const words = sc.say?.ok ? c.say.words : "";   /* one that can't speak now yields without words */
      steps.push({ do: "say", intent: c.say.intent, ...(words ? { say: words } : {}) }); said = true; gaveUp = isYield; continue;
    }
    /* Command an Animal (0.30.0, Rhea's R3-6 and q-17): one action, auditory and concentrate; a Nature check against the animal's Will DC when
       the step runs. The animal is one of its allies with PF2e's animal trait that can hear it; the instruction is data (a creature the
       handler perceives, a square, or "stay") */
    if (step.do === "command-animal") {
      const cc = ctx.command ?? { animals: {} };
      if (typeof step.target !== "string") return { ok: false, reason: `${at}: a "command-animal" step needs "target": the label of the animal {they} {commands|command} (one of {their} "allies").` };
      const a = cc.animals?.[step.target] ?? null;
      if (!a) return { ok: false, reason: ctx.targets?.[step.target] ? `${at}: {they} can't command ${step.target}: ${step.target} is hostile or unfriendly to {them} (Command an Animal fails at once on such an animal).` : `${at}: {they} {doesn't|don't} know of "${step.target}" as one of {their} allies.` };
      if (!a.ok) return { ok: false, reason: `${at}: {they} can't command ${step.target}: ${a.why}.` };
      if (commanded.has(step.target)) return { ok: false, reason: `${at}: ${step.target} already gets a command in this plan (one instruction for its next turn).` };
      const c = cleanCommand({ instruction: step.instruction, foe: step.foe, to: step.to }); if (!c.ok) return { ok: false, reason: `${at}: ${c.reason}` };
      if (c.command.to && offMap(c.command.to, ctx.mapSize)) return { ok: false, reason: `${at}: [${c.command.to[0]}, ${c.command.to[1]}] is off the map (it is ${ctx.mapSize[0]} by ${ctx.mapSize[1]} squares, from [0, 0]).` };   /* 0.61.0 (EB-50) */
      if (c.command.foe) {
        if (ctx.allies?.[c.command.foe] || ctx.allyLabels?.includes?.(c.command.foe)) return { ok: false, reason: `${at}: "${c.command.foe}" is on {their} side: an animal is set on a creature {their} handler fights.` };
        if (!ctx.targets?.[c.command.foe]) return { ok: false, reason: `${at}: {they} can only set an animal on a creature {they} {perceives|perceive} {themself}, and {they} {doesn't|don't} perceive "${c.command.foe}".` };
      }
      commanded.add(step.target);
      steps.push({ do: "command-animal", target: step.target, targetName: a.name ?? step.target, ...c.command, words: commandWords(c.command, a.pro ?? IT), ...(cc.deafened ? { flat: DEAF_FLAT } : {}) }); last = { do: "command-animal" }; continue;
    }
    /* Point Out (0.30.0, q-18): one action, auditory, manipulate and visual; a creature it sees that at least one of its allies has lost */
    if (step.do === "point-out") {
      if (ctx.cantAttack) return { ok: false, reason: `${at}: {they} {is|are} restrained, so {they} can't Point Out (a manipulate action).` };
      if (typeof step.target !== "string") return { ok: false, reason: `${at}: a "point-out" step needs "target": the label of the creature {they} {points|point} out.` };
      if (ctx.allies?.[step.target] || ctx.allyLabels?.includes?.(step.target)) return { ok: false, reason: `${at}: "${step.target}" is on {their} side: {they} {points|point} out a creature {their} allies have lost track of.` };
      if (!ctx.targets?.[step.target]) return { ok: false, reason: `${at}: {they} {doesn't|don't} know of "${step.target}".` };
      const p = ctx.pointOut?.[step.target] ?? { ok: false, why: "{they} can't point that creature out here" };
      if (!p.ok) return { ok: false, reason: `${at}: {they} can't Point Out ${step.target}: ${p.why}.` };
      if (pointed.has(step.target)) return { ok: false, reason: `${at}: this plan already points ${step.target} out.` };
      pointed.add(step.target);
      steps.push({ do: "point-out", target: step.target, targetName: ctx.targets[step.target].name ?? step.target, ...(ctx.grabbed ? { flat: GRABBED_FLAT } : {}) }); last = { do: "point-out" }; continue;
    }
    if (step.do === "delay") {
      if (n > 0 || plan.steps.length > 1) return { ok: false, reason: `${at}: a delay has to be the plan's only step: it is a free action taken as the turn begins, and the rest of the turn doesn't happen yet.` };
      if (!ctx.fresh) return { ok: false, reason: `${at}: {they} {has|have} already acted this turn, so {they} can't Delay now (Delay is taken as the turn begins).` };
      if (typeof step.after !== "string") return { ok: false, reason: `${at}: a delay needs "after": the label of the creature whose turn {they} {waits|wait} for (a creature in "perceived" or "allies" that acts later this round).` };
      const o = ctx.order ?? {};
      if (!(step.after in o)) return { ok: false, reason: `${at}: {they} {doesn't|don't} know of "${step.after}" as a creature in this fight.` };
      if (o[step.after] === "self") return { ok: false, reason: `${at}: {they} can't delay until after {their} own turn.` };
      if (o[step.after] !== "later") return { ok: false, reason: `${at}: ${step.after} has already acted this round. Delaying until after a turn that has passed would lose this turn's actions (the rules put {them} back at {their} own place), so name a creature whose turn is still to come this round, or act now.` };
      steps.push({ do: "delay", after: step.after }); last = { do: "delay" }; continue;
    }
    if (step.do === "interact") {
      /* Rules: Interact (Player Core, https://2e.aonprd.com/Actions.aspx?ID=2296): 1 action, manipulate. Restrained bars it; Grabbed asks a DC 5 flat check. */
      if (ctx.cantAttack) return { ok: false, reason: `${at}: {they} {is|are} restrained, so {they} can't Interact (a manipulate action).` };
      /* reloading (0.75.0): the module does it itself, one Interact for each action the weapon's reload takes */
      if (step.reload) { const s = (ctx.strikes ?? []).find(x => x.id === step.reload);
        if (!s) return { ok: false, reason: `${at}: "reload" is the id of a Strike in "you.strikes" that has "reload".` };
        if (!s.reload) return { ok: false, reason: `${at}: {their} ${s.name} needs no reloading.` };
        if (s.dropped || (s.weapon && released.has(s.weapon)) || (s.sheathed && !drawn.has(s.weaponItem))) return { ok: false, reason: `${at}: {their} ${s.name} isn't in {their} hands, so {they} can't reload it.` };
        if (!owes(s)) return { ok: false, reason: `${at}: {their} ${s.name} is loaded already.` };
        toLoad[s.id] = owes(s) - 1;
        steps.push({ do: "interact", reload: s.id, itemName: s.name, what: `${toLoad[s.id] ? "starts to reload" : "reloads"} ${s.name}`, ...(ctx.grabbed ? { flat: GRABBED_FLAT } : {}) }); last = { do: "interact" }; continue; }
      const what = typeof step.what === "string" ? step.what.trim() : "";
      if (!what) return { ok: false, reason: `${at}: an interact needs "what": a few words saying what {they} {does|do} with {their} hands (draw a weapon, open a door, pick something up), for the GM to apply.` };
      /* opening a closed door (0.47.1, F1): the module opens it itself, so the door must be one it knows (ctx.doors), within reach, and the step the plan's last:
         the route past it is only known once it is open, so the thinker is asked again then */
      let door = null;
      if (step.door) { door = doorNamed(ctx.doors ?? [], step.door); if (!door) return { ok: false, reason: `${at}: there is no closed door at [${step.door.join(", ")}] in what {they} {knows|know}: give the segment of a wall "ground.walls" marks "door".` };
        if (!here) return { ok: false, reason: `${at}: where {they} {stands|stand} isn't known, so the door can't be reached: leave it to the GM (an interact without "door").` };
        if (!doorInReach(door.c, here, ctx.me?.size ?? 1, ctx.interactReach ?? ctx.reach ?? 5)) return { ok: false, reason: `${at}: the door at [${door.c.join(", ")}] isn't within {their} reach${steps.some(x => MOVES.includes(x.do)) ? ` from [${here[0]}, ${here[1]}]` : ""}: move next to it first.` };
        opening = true; }
      steps.push({ do: "interact", what: what.slice(0, INTERACT_MAX), ...(door ? { door: door.c, wallId: door.id } : {}), ...(ctx.grabbed ? { flat: GRABBED_FLAT } : {}) }); last = { do: "interact" }; continue;
    }
    if (Object.hasOwn(POSTURES, step.do)) {
      if (ctx.cantMove) return { ok: false, reason: `${at}: ${ctx.cantMove}` };
      if (step.do === "stand" && !prone) return { ok: false, reason: `${at}: {they} {isn't|aren't} prone, so {they} {has|have} nothing to Stand up from.` };
      if (step.do === "drop-prone" && prone) return { ok: false, reason: `${at}: {they} {is|are} already prone.` };
      if (step.do === "drop-prone" && hereElev > 0) return { ok: false, reason: `${at}: {they} {is|are} ${Math.round(hereElev)} ft up, and a creature knocked or dropping prone in the air falls instead.` };
      /* a Take Cover taken while prone gives its greater cover against ranged attacks only while prone, so Standing ends it (Visioner removes its effect) */
      if (step.do === "stand" && tookProne) took = tookProne = false;
      steps.push({ do: step.do }); prone = POSTURES[step.do]; last = { do: step.do }; continue;
    }
    if (step.do === "take-cover") {
      /* Rules: Take Cover (Player Core, https://2e.aonprd.com/Actions.aspx?ID=2307): standard cover, near a feature that allows it, or prone. It lasts until the
         creature moves from its space or makes an attack, so a Stride or a Strike earlier in the plan ends one already taken. */
      if (took) return { ok: false, reason: `${at}: {they} {is|are} already Taking Cover.` };
      const from = moved ? null : Object.entries(ctx.coverFrom ?? {}).find(([, l]) => l === "standard" || l === "greater")?.[0] ?? null;
      const why = prone ? "prone" : here && ctx.nearCover?.(here, ctx.me?.size ?? 1) ? "near" : from ? "cover" : null;
      if (!why) return { ok: false, reason: `${at}: Take Cover needs {them} to be prone, next to a wall or a trunk thick enough to hide behind, or behind standard cover from a creature {they} {sees|see}${moved ? ` (after a move in the same plan only a wall or trunk next to {their} new square counts, because cover from a square {they} {isn't|aren't} on yet can't be read)` : ""}.` };
      steps.push({ do: "take-cover", why, ...(why === "cover" ? { from } : {}) }); took = true; tookProne = why === "prone"; last = { do: "take-cover" }; continue;
    }
    if (step.do === "hide") {
      if (last?.do === "hide" && !ctx.hideFound) return { ok: false, reason: `${at}: {they} just Hid from this same spot, and nothing has happened since to say it failed: Hiding again gains nothing {they} {knows|know} of. Sneak, Step or use the action another way.` };   /* 0.79.0 */
      /* Rules: Hide needs cover, greater cover or concealment from the creatures it hides from. Visioner checks each creature when it applies the result; this
         only turns down a Hide with nothing at all to hide behind, from what the monster knows: standard cover from a creature it sees, Taking Cover, its
         own concealment, or dim light or darkness where it stands. Cover from a square it isn't on yet can't be read, so after a move only a wall or a thick
         trunk next to it, or the light there, counts; the same goes when it sees no foe at all (0.69.0, F6: cover from one it can't see can't be read either). */
      const light = herePos && ctx.lightAt ? ctx.lightAt(herePos) : "bright", size = ctx.me?.size ?? 1;
      const from = moved ? [] : Object.entries(ctx.coverFrom ?? {}).filter(([, l]) => l === "standard" || l === "greater").map(([k]) => k);
      const why = from.length ? "cover" : took ? "taking-cover" : ctx.concealed ? "concealed" : light !== "bright" ? light : (moved || ctx.noneSeen) && here && ctx.nearCover?.(here, size) ? "near" : null;
      if (!why) return { ok: false, reason: `${at}: Hide needs cover or concealment: standard cover from a creature {they} {sees|see}, Taking Cover, being concealed, or dim light or darkness where {they} {stands|stand} (it's bright there)${moved ? `; after a move in the same plan only a wall or trunk next to {their} new square, or the light there, counts` : ""}.` };
      steps.push({ do: "hide", why, ...(why === "cover" ? { from } : {}) }); last = { do: "hide" }; continue;
    }
    if (step.do === "seek") {
      if (!here) return { ok: false, reason: `${at}: I can't tell where {they} {stands|stand}.` };
      if ((step.at == null) === (step.toward == null)) return { ok: false, reason: `${at}: a Seek needs either "at": [x, y], a grid corner for a ${SEEK.burst}-foot burst within ${SEEK.range} ft, or "toward": [x, y], a square for a ${SEEK.cone}-foot cone from the monster.` };
      const key = step.at != null ? "at" : "toward", pt = step[key];
      if (!Array.isArray(pt) || pt.length !== 2 || !pt.every(Number.isInteger)) return { ok: false, reason: `${at}: "${key}" must be [x, y], two whole numbers.` };
      const n = ctx.me?.size ?? 1;
      let aim;
      if (key === "at") {   /* the nearest of the four squares round the corner */
        const d = Math.min(...[[pt[0] - 1, pt[1] - 1], [pt[0], pt[1] - 1], [pt[0] - 1, pt[1]], [pt[0], pt[1]]].map(q => distanceTo({ square: q, size: 1 }, null)));
        if (d > SEEK.range) return { ok: false, reason: `${at}: the corner [${pt[0]}, ${pt[1]}] is ${d} ft away, and a Seek's ${SEEK.burst}-foot burst goes within ${SEEK.range} ft.` };
        aim = { type: "burst", corner: [...pt], size: SEEK.burst };
      } else {
        if (pt[0] >= here[0] && pt[0] < here[0] + n && pt[1] >= here[1] && pt[1] < here[1] + n) return { ok: false, reason: `${at}: a Seek's cone points away from the monster, so name a square outside {their} own space.` };
        aim = { type: "cone", toward: [...pt], size: SEEK.cone };
      }
      steps.push({ do: "seek", aim }); sought = true; last = { do: "seek" }; continue;
    }
    if (step.do === "draw") {
      /* Draw a weapon (0.33.2, Rhea's pick from the live test: an NPC's worn bow counted as in hand): Interact (1 action, manipulate) to draw a weapon it
         carries but doesn't hold, named by the id of a Strike made with it. It needs the weapon's hands free; Restrained bars it, Grabbed asks a DC 5 flat
         check, as for any Interact. */
      if (ctx.cantAttack) return { ok: false, reason: `${at}: {they} {is|are} restrained, so {they} can't draw a weapon (Interact, a manipulate action).` };
      const s = (ctx.strikes ?? []).find(x => x.id === step.item);
      if (!s) return { ok: false, reason: `${at}: a draw needs "item": the id of a Strike in "you.strikes" marked "sheathed" (the weapon it is made with).` };
      if (!s.sheathed || drawn.has(s.weaponItem)) return { ok: false, reason: `${at}: {their} ${s.name} is already in {their} hands: Strike with it, no draw needed.` };
      const need = Number(s.hands) || 1;
      if (freeHands < need) return { ok: false, reason: `${at}: drawing {their} ${s.name} needs ${need === 2 ? "both hands" : "a hand"} free, and {they} {holds|hold} ${listWords([...holding.values(), ...(ctx.handsOnFoes ? ["a creature by a Grapple"] : [])])}.${holding.size ? ' A "release" step (a free action) first drops one.' : ""}` };
      freeHands -= need; drawn.add(s.weaponItem); holding.set(s.id, s.name); handsOf.set(s.id, need); if (s.weaponItem) drawnItem.set(s.id, s.weaponItem);   /* now held: a later Release in the plan can drop it */
      steps.push({ do: "draw", item: s.id, itemName: s.name, weaponItem: s.weaponItem, hands: need, ...(ctx.grabbed ? { flat: GRABBED_FLAT } : {}) }); last = { do: "draw" }; continue;
    }
    if (step.do === "release") {
      /* Release (Player Core, https://2e.aonprd.com/Actions.aspx?ID=2300): a free action, manipulate, that drops something held. Restrained bars manipulate
         actions; Grabbed asks a DC 5 flat check, as for Interact. A Climb needs both hands free (Rhea, 2026-11-08: by the rule). */
      if (ctx.cantAttack) return { ok: false, reason: `${at}: {they} {is|are} restrained, so {they} can't Release (a manipulate action).` };
      const want = typeof step.item === "string" ? step.item.trim().toLowerCase() : "";
      const hit = [...holding].find(([id, name]) => id.toLowerCase() === want || String(name).toLowerCase() === want);
      if (!hit) return { ok: false, reason: `${at}: a release needs "item": the name of something {they} {holds|hold} (${holding.size ? `{they} {holds|hold} ${listWords([...holding.values()])}` : "{they} {holds|hold} nothing"}).` };
      holding.delete(hit[0]); released.add(hit[0]); freeHands += handsOf.get(hit[0]) ?? 0; handsOf.delete(hit[0]);
      steps.push({ do: "release", item: hit[0], itemName: hit[1], ...(drawnItem.has(hit[0]) ? { itemId: drawnItem.get(hit[0]) } : {}), ...(ctx.grabbed ? { flat: GRABBED_FLAT } : {}) });   /* a weapon drawn in this plan is held under its Strike's id, not its held id: the item's own id finds it (0.39.10) */ last = { do: "release" }; continue;
    }
    if (step.do === "climb") {
      /* Climb (Rhea, 2026-11-08: trees, height by size, hands by the rule; Player Core Climb, Actions ID 2374; climb Speed, Rules ID 2349): straight up
         or down a tree whose trunk is beside it, from 0 to the tree's top. With a climb Speed it moves up to that Speed with no check and isn't
         off-guard; without one, an Athletics check (CLIMB_DC) for up to 5 ft (more with a fast land Speed), which may make no progress or, on a critical
         failure, drop it; it is off-guard while up there. Both hands must be free. */
      if (ctx.cantMove) return { ok: false, reason: `${at}: ${ctx.cantMove}` };
      if (prone) return { ok: false, reason: `${at}: {they} {is|are} prone, so {they} {has|have} to Stand first (a "stand" step, 1 action) before {they} can Climb.` };
      if (!here) return { ok: false, reason: `${at}: I can't tell where {they} {stands|stand}.` };
      if (!(hereElev > 0) && ctx.waterAt?.(here)) return { ok: false, reason: `${at}: {they} {is|are} in deep water at [${here[0]}, ${here[1]}], so {they} {moves|move} by Swim.` };
      if (holding.size) return { ok: false, reason: `${at}: a Climb needs both hands free, and {they} {holds|hold} ${listWords([...holding.values()])}. A "release" step (a free action) drops what {they} {holds|hold} on {their} square first.` };
      let on = tree;
      if (!on) {
        if (hereElev > 0) return { ok: false, reason: ctx.flySpeed > 0 ? `${at}: {they} {is|are} ${Math.round(hereElev)} ft up in the air, so {they} {moves|move} by Fly (a "fly" step); a Fly with "height": 0 lands {them}, and {they} can climb a tree from the ground.` : `${at}: {they} {is|are} ${Math.round(hereElev)} ft up on something that isn't a tree {they} climbed, so there is nothing to Climb there.` };
        if (!ctx.treesAt) return { ok: false, reason: `${at}: I can't work out moves here, so I can't tell which trees are beside {them}.` };
        const near = ctx.treesAt(here);
        if (Array.isArray(step.tree)) on = near.find(t => same(t.at, step.tree)) ?? null;
        else on = near[0] ?? null;
        if (!on) return { ok: false, reason: Array.isArray(step.tree) ? `${at}: the tree at [${step.tree[0]}, ${step.tree[1]}] isn't beside {them} at [${here[0]}, ${here[1]}]${near.length ? ` ({they} could climb ${listWords(near.map(t => `the one at [${t.at[0]}, ${t.at[1]}]`))})` : ""}.` : `${at}: there is no tree beside {them} at [${here[0]}, ${here[1]}] to Climb ("you.climb.trees" lists the trees near {them}: Stride next to one first).` };
      } else if (Array.isArray(step.tree) && !same(step.tree, on.at)) return { ok: false, reason: `${at}: {they} {is|are} up the tree at [${on.at[0]}, ${on.at[1]}], so {they} can only Climb that one until {they} {is|are} down.` };
      const height = step.height;
      if (!Number.isInteger(height) || height < 0 || height % FT) return { ok: false, reason: `${at}: a Climb needs "height": how high {they} {ends|end} up the tree, in feet above the ground: 0 or more, in steps of ${FT}.` };
      if (height === hereElev) return { ok: false, reason: `${at}: {they} {is|are} already ${height} ft up; a Climb goes up or down.` };
      if (height > on.top) return { ok: false, reason: `${at}: the tree at [${on.at[0]}, ${on.at[1]}] is about ${on.top} ft tall, so {they} can Climb to ${on.top} ft at most.` };
      const climber = ctx.climbSpeed > 0, limit = climber ? ctx.climbSpeed : climbDistance(ctx.speed ?? 0, 2), far = Math.abs(height - hereElev);
      if (far > limit) return { ok: false, reason: climber ? `${at}: climbing from ${hereElev} to ${height} ft is ${far} ft, more than {their} climb Speed of ${ctx.climbSpeed} ft.` : `${at}: climbing from ${hereElev} to ${height} ft is ${far} ft, and with no climb Speed a Climb goes at most ${limit} ft (on a success; an Athletics check).` };
      steps.push({ do: "climb", tree: [...on.at], top: on.top, fromHeight: hereElev, height, ...(climber ? { climbSpeed: ctx.climbSpeed } : { dc: CLIMB_DC }) });
      hereElev = height; tree = height > 0 ? on : null; moved = true; took = tookProne = false; last = { do: "climb" }; continue;   /* leaving its space up or down ends Take Cover, as a Fly does */
    }
    if (step.do === "fly") {
      /* Fly (Rhea, 2026-11-08: a monster moves the way its speeds and the ground allow, by the rules; Rules ID 2344): its fly Speed, ground terrain and
         deep water no bar, height priced by heightCost. Flying to where it is, at the same height, is a hover (Fly 0 ft), which keeps it aloft. */
      if (ctx.cantMove) return { ok: false, reason: `${at}: ${ctx.cantMove}` };
      if (prone) return { ok: false, reason: `${at}: {they} {is|are} prone, so {they} {has|have} to Stand first (a "stand" step, 1 action) before {they} can Fly.` };
      if (!(ctx.flySpeed > 0)) return { ok: false, reason: `${at}: {they} {has|have} no fly Speed.` };
      const to = step.to ?? here, height = step.height ?? hereElev;
      if (!Array.isArray(to)) return { ok: false, reason: `${at}: a Fly needs "to", the square to end on ({their} own square to hover or change height there).` };
      /* the height it has is always fine, even one the GM set off the 5-ft steps (7 ft): a hover there keeps it up */
      if (height !== hereElev && (!Number.isInteger(height) || height < 0 || height % FT)) return { ok: false, reason: `${at}: "height" is how high {they} {ends|end}, in feet above the ground: 0 or more, in steps of ${FT}.` };
      if (!here || !ctx.route) return { ok: false, reason: `${at}: I can't work out moves here.` };
      const flyMax = pw ? partFeet(pw, ctx.flySpeed) : ctx.flySpeed;
      let route = [[...here]], cost = 0;
      if (!same(here, to)) { const way = ctx.route(here, to, routes, { kind: "fly", ...(pw ? { budget: flyMax } : {}) }); if (!way.ok) return { ok: false, reason: `${at}: ${way.reason}` }; route = way.route; cost = way.cost; }
      const up = heightCost(route.length - 1, height - hereElev), total = cost + up;
      if (total > flyMax) return { ok: false, reason: `${at}: flying to [${to[0]}, ${to[1]}] at ${height} ft up takes ${total} ft (${cost} ft across${up ? `, ${up} ft for the height` : ""}), more than ${pw ? `the ${flyMax} ft it allows` : `{their} fly Speed of ${ctx.flySpeed} ft`}. Rising costs double; dropping straight down costs half.` };
      put({ do: "fly", from: [...here], to: [...to], fromHeight: hereElev, height, route, cost: total }); if (route.length > 1) routes.push(route);
      const shifted = route.length > 1 || height !== hereElev; here = [...to]; herePos = here; hereElev = height; if (shifted) tree = null; moved = moved || shifted; if (shifted) took = tookProne = false; last = { do: "fly" }; continue;   /* Take Cover ends on leaving its space, up or down too, not on a hover */
    }
    if (step.do === "swim") {
      /* Swim (Rhea, 2026-11-08: by the rules, the ground deciding; surface only for now). Player Core Swim (Actions ID 2381) and swim Speed (Rules ID
         2346): through deep water only, able to start on the bank (going in) or end on it (climbing out). With a swim Speed it moves up to that Speed with
         no check; without one, calm water is an automatic critical success (15 ft for most), flowing water an Athletics check (SWIM_DC) for up to 10 ft,
         which may make no progress at all, and then it is asked again. Swimming to its own square treads water: a successful Swim that keeps it from
         sinking at the end of the turn. */
      if (ctx.cantMove) return { ok: false, reason: `${at}: ${ctx.cantMove}` };
      if (tree) return { ok: false, reason: `${at}: ${upTree("Swim")}` };
      if (hereElev > 0 && ctx.flySpeed > 0) return { ok: false, reason: `${at}: {they} {is|are} ${Math.round(hereElev)} ft up in the air, so {they} {moves|move} by Fly (a "fly" step); a Fly with "height": 0 lands {them}.` };
      if (prone) return { ok: false, reason: `${at}: {they} {is|are} prone, so {they} {has|have} to Stand first (a "stand" step, 1 action) before {they} can Swim.` };
      if (!here || !ctx.route || !ctx.waterAt || !ctx.waterIn) return { ok: false, reason: `${at}: I can't work out moves here.` };
      const to = step.to ?? here; if (!Array.isArray(to)) return { ok: false, reason: `${at}: a Swim needs "to", the square to end on ({their} own square to tread water).` };
      /* waterIn: any deep water under its footprint there (a Large creature half on the bank is in the water); waterAt: all of it */
      const endW = ctx.waterAt(to);
      let route = [[...here]], cost = 0;
      if (same(here, to)) { if (!ctx.waterIn(here)) return { ok: false, reason: `${at}: {they} {isn't|aren't} in deep water at [${here[0]}, ${here[1]}], so there is nothing to swim in.` }; }
      else {
        const way = ctx.route(here, to, routes, { kind: "swim", ...(pw ? { budget: partFeet(pw, ctx.swimSpeed) } : {}) }); if (!way.ok) return { ok: false, reason: `${at}: ${way.reason}` };
        route = way.route; cost = way.cost;
        if (!route.some(sq => ctx.waterIn(sq))) return { ok: false, reason: `${at}: neither [${here[0]}, ${here[1]}] nor [${to[0]}, ${to[1]}] is deep water, so there is nothing to swim in; Stride instead.` };
      }
      const flowing = route.some(sq => ctx.waterIn(sq) === "flowing"), swimmer = ctx.swimSpeed > 0;
      const limit = pw ? partFeet(pw, ctx.swimSpeed) : swimmer ? ctx.swimSpeed : swimDistance(ctx.speed ?? 0, flowing ? 2 : 3);
      if (cost > limit) return { ok: false, reason: swimmer ? `${at}: swimming to [${to[0]}, ${to[1]}] takes ${cost} ft, more than ${pw ? `the ${limit} ft it allows` : `{their} swim Speed of ${ctx.swimSpeed} ft`}.` : `${at}: swimming to [${to[0]}, ${to[1]}] takes ${cost} ft, and with no swim Speed a Swim goes at most ${limit} ft in ${flowing ? "flowing water (on a success; an Athletics check)" : "calm water (an automatic critical success)"}.` };
      put({ do: "swim", from: [...here], to: [...to], route, cost, water: flowing ? "flowing" : "calm", ...(swimmer ? { swimSpeed: ctx.swimSpeed } : {}), ...(!swimmer && flowing ? { dc: SWIM_DC } : {}), ...(endW ? {} : { out: true }) });
      if (route.length > 1) { routes.push(route); moved = true; took = tookProne = false; }
      here = [...to]; herePos = here; last = { do: "swim" }; continue;
    }
    if (step.do === "burrow") {
      /* Burrow (Player Core, Actions ID 2310; burrow Speed, Rules ID 2348): 1 action, move, needs a burrow Speed; through dirt, sand or loose ground,
         never rock (Rhea, 2026-11-08: crag and solid features are rock; on maps the module can't read, Angel judges the soil). One depth, 5 ft down:
         going down or coming up adds 5 ft (Angel's reading), and it leaves no tunnel. "up": true ends at the surface on a square free of creatures. */
      if (ctx.cantMove) return { ok: false, reason: `${at}: ${ctx.cantMove}` };
      if (!(ctx.burrowSpeed > 0)) return { ok: false, reason: `${at}: {they} {has|have} no burrow Speed.` };
      if (tree) return { ok: false, reason: `${at}: ${upTree("Burrow")}` };
      if (hereElev > 0) return { ok: false, reason: `${at}: {they} {is|are} ${Math.round(hereElev)} ft up${ctx.flySpeed > 0 ? `, so {they} {has|have} to land first (a "fly" step with "height": 0)` : ""}; {they} can only burrow from the ground.` };
      if (prone) return { ok: false, reason: `${at}: {they} {is|are} prone, so {they} {has|have} to Stand first (a "stand" step, 1 action) before {they} can Burrow.` };
      if (!here || !ctx.route || !ctx.soilAt) return { ok: false, reason: `${at}: I can't work out moves here.` };
      if (!below && ctx.waterAt?.(here)) return { ok: false, reason: `${at}: {they} {is|are} in deep water at [${here[0]}, ${here[1]}]; {they} can only burrow into ${ctx.glides ? "earth or rock" : "soil"}.` };
      if (step.up != null && typeof step.up !== "boolean") return { ok: false, reason: `${at}: "up" is true (come up to the surface at the end) or left out (stay below).` };
      const to = step.to ?? here, up = step.up === true, endBelow = !up, across = !same(here, to);
      if (!Array.isArray(to)) return { ok: false, reason: `${at}: a Burrow needs "to", the square to end on ({their} own square to go down or come up there).` };
      if (!across && below === endBelow) return { ok: false, reason: below ? `${at}: {they} {is|are} already below ground at [${here[0]}, ${here[1]}]: give "to" another square, or "up": true to come up.` : `${at}: a Burrow on {their} own square goes down, so leave out "up" (or name another square).` };
      if (!below && !ctx.soilAt(here)) return { ok: false, reason: ctx.glides ? `${at}: {they} can't burrow down at [${here[0]}, ${here[1]}]: something {they} can't glide through is there.` : `${at}: the ground at [${here[0]}, ${here[1]}] is rock (or not soil {they} can dig through), so {they} can't burrow down there.` };
      /* coming up: only onto open floor (a glider can be below rock or a stone wall, but can't come up inside it) */
      if (up && ctx.surfaceAt && !ctx.surfaceAt(to)) return { ok: false, reason: `${at}: {they} can't come up at [${to[0]}, ${to[1]}]: that is solid rock, a wall or deep water, not open floor.` };
      let route = [[...here]], cost = 0;
      if (across) { const way = ctx.route(here, to, routes, { kind: "burrow", surface: up }); if (!way.ok) return { ok: false, reason: `${at}: ${way.reason}` }; route = way.route; cost = way.cost; }
      else if (up && ctx.occupiedAt?.(to)) return { ok: false, reason: `${at}: another creature is at [${to[0]}, ${to[1]}], so {they} can't come up there.` };
      const total = cost + burrowVertical(below, endBelow, across);
      if (total > ctx.burrowSpeed) return { ok: false, reason: `${at}: burrowing to [${to[0]}, ${to[1]}]${up ? " and coming up" : ""} takes ${total} ft (${cost} ft across${total > cost ? `, ${total - cost} ft going down or up` : ""}), more than {their} burrow Speed of ${ctx.burrowSpeed} ft.` };
      steps.push({ do: "burrow", from: [...here], to: [...to], route, cost: total, fromBelow: below, below: endBelow });
      if (route.length > 1) routes.push(route);
      if (below && !endBelow) surfaced = true;   /* asked again at the surface, uncounted, with what it perceives there (0.16.0 review) */
      here = [...to]; herePos = here; below = endBelow; moved = true; took = tookProne = false; last = { do: "burrow" }; continue;
    }
    if (MOVES.includes(step.do)) {
      const word = WORD[step.do], small = ONE_SQUARE.includes(step.do);
      if (ctx.cantMove) return { ok: false, reason: `${at}: ${ctx.cantMove}` };
      if (tree) return { ok: false, reason: `${at}: ${upTree(word)}` };
      if (hereElev > 0 && ctx.flySpeed > 0) return { ok: false, reason: `${at}: {they} {is|are} ${Math.round(hereElev)} ft up in the air, so {they} {moves|move} by Fly (a "fly" step); a Fly with "height": 0 lands {them}.` };
      if (!(hereElev > 0) && ctx.waterAt?.(here)) return { ok: false, reason: `${at}: {they} {is|are} in deep water at [${here[0]}, ${here[1]}], so {they} {moves|move} by Swim (a "swim" step), which can end on the bank; {they} can't ${word} there.` };
      if (step.do === "crawl" && !prone) return { ok: false, reason: `${at}: {they} {isn't|aren't} prone; Crawl is how a prone creature moves, so Stride or Step instead.` };
      if (step.do !== "crawl" && prone) return { ok: false, reason: `${at}: {they} {is|are} prone, so {they} {has|have} to Stand first (a "stand" step, 1 action) before {they} can ${word}, or Crawl 5 ft.` };
      if (!(ctx.speed > 0)) return { ok: false, reason: `${at}: {they} {has|have} no land Speed.` };
      const limit = step.do === "sneak" ? sneakSpeed(ctx.speed) : pw && !small ? partFeet(pw, ctx.speed) : ctx.speed;
      if (!(limit > 0)) return { ok: false, reason: `${at}: a Sneak moves at half Speed, and half of ${ctx.speed} ft is less than a square.` };
      if (small && ctx.speed < 2 * STEP_FT) return { ok: false, reason: `${at}: a ${word} needs a Speed of at least ${2 * STEP_FT} ft, and {their} Speed is ${ctx.speed} ft.` };
      /* the party's side never flees in a plan (0.18.0): said first, so the refusal names the real reason, not the distance */
      if (step.do === "flee" && ctx.noFlee) return { ok: false, reason: `${at}: fleeing is off for this fight (the GM's choice), so {they} {fights|fight} on.` };   /* 0.50.0 */
      if (step.do === "flee" && ctx.party) return { ok: false, reason: `${at}: {they} {fights|fight} on the party's side, and leaving the fight off the map is for the GM to decide, not a plan step.` };
      if (!Array.isArray(step.to)) return { ok: false, reason: `${at}: a ${word} needs "to", the square to end on.` };
      if (!here || !ctx.route) return { ok: false, reason: `${at}: I can't work out moves here.` };
      /* already on the map's edge (0.33.2, the live test: a rattled goblin stood two rounds on the east edge, its flee to its own square refused): a flee
         from where it stands leaves the map, an action like any flee; anything else to its own square is no move */
      const inPlace = step.do === "flee" && same(here, step.to) && !steps.some(x => MOVES.includes(x.do)) ? (ctx.edgeAt?.(here, ctx.me?.size ?? 1) ?? []) : [];
      if (inPlace.length) { steps.push({ do: "flee", from: [...here], to: [...here], route: [[...here]], cost: 0, sides: inPlace, inPlace: true }); fled = true; moved = true; last = { do: "flee" }; continue; }
      if (same(here, step.to)) return { ok: false, reason: `${at}: {they} {is|are} already at [${step.to[0]}, ${step.to[1]}]${step.do === "flee" ? ", which isn't on the map's edge" : ""}.` };
      /* 0.79.0: a Sneak only keeps hidden, or loses in cover or concealment, a creature that is one or the other: in the open, never having hidden, it is half a Stride. Only what the
         monster knows counts, and only a sure case is turned down: it sees a foe that can see (`ctx.sneakOpen`), in bright light at both ends, with no cover it can read */
      if (step.do === "sneak" && !pw && ctx.sneakOpen && !ctx.concealed && ctx.lightAt && herePos) {
        const n = ctx.me?.size ?? 1, hid = steps.reduce((h, s) => s.do === "hide" || s.do === "sneak" ? true : revealsBefore(s) || revealsAfter(s) ? false : h, !!ctx.hid);
        const cover = took || (!moved && Object.keys(ctx.coverFrom ?? {}).length > 0) || ctx.nearCover?.(here, n) || ctx.nearCover?.(step.to, n), lit = sq => ctx.lightAt(sq) === "bright";
        const shut = typeof ctx.effect === "function" && Object.values(ctx.targets ?? {}).some(t => { const p = t.pos ?? t.square; return p && !ctx.effect(step.to, n, p, t.pos ? t.span ?? t.size ?? 1 : t.size ?? 1); });
        if (!hid && !cover && !shut && lit(herePos) && lit(step.to)) return { ok: false, reason: `${at}: {they} {isn't|aren't} hiding, and that Sneak starts and ends in bright light with no cover, so it would only be a slow Stride. Hide first, end it in cover or dim light, or Stride.` };
      }
      /* 0.87.0: nobody stops on a trap of its own side; over it is another matter, it knows where to step; one that stands on it already gets off as it can */
      if (step.do !== "flee" && ctx.onTrap?.(step.to) && !ctx.onTrap(here)) return { ok: false, reason: `${at}: [${step.to[0]}, ${step.to[1]}] is on a trap {their} own side laid. {They} may pass over it, but must end the move somewhere else.` };
      const way = ctx.route(here, step.to, routes, { step: small, kind: step.do, ...(pw && !small ? { budget: limit } : {}), ...(plan.moves || plan.steps.slice(n + 1).some(s => MOVES.includes(s?.do)) ? { more: true } : {}) });
      if (!way.ok) return { ok: false, reason: `${at}: ${way.reason}` };
      if (small && way.cost > STEP_FT) return { ok: false, reason: `${at}: ${step.do === "crawl" ? "crawling" : "stepping"} to [${step.to[0]}, ${step.to[1]}] counts as ${way.cost} ft, and a ${word} moves only ${STEP_FT} ft${way.route?.length === 2 && way.route[0][0] !== way.route[1][0] && way.route[0][1] !== way.route[1][1] ? " (every second diagonal in a turn counts 10 ft)" : ""}.` };
      if (way.cost > limit) { const near = step.do !== "flee" && typeof way.within === "function" ? (n => n && !ctx.onTrap?.(n.square) ? n : null)(way.within(limit)) : null;   /* 0.50.0: where it does get to along that way (never onto its own trap) */
        const farthest = near ? ` The farthest {they} can get that way is [${near.square[0]}, ${near.square[1]}] (${near.cost} ft).` : "";
        return { ok: false, reason: (step.do === "sneak" ? `${at}: getting to [${step.to[0]}, ${step.to[1]}] takes ${way.cost} ft, and a Sneak moves at most half {their} Speed (${limit} ft).` : `${at}: getting to [${step.to[0]}, ${step.to[1]}] takes ${way.cost} ft, more than ${pw ? `the ${limit} ft it allows` : `{their} Speed of ${ctx.speed} ft`}.`) + farthest,
          ...(step.do === "stride" && near && way.cost - limit <= STEP_FT && !same(near.square, here) ? { clip: { n: plan.steps.indexOf(step), to: near.square, wanted: step.to } } : {}) }; }
      let sides = null;
      if (step.do === "flee") {
        if (!ctx.edgeAt) return { ok: false, reason: `${at}: I can't tell where this map ends, so {they} can't flee off it here.` };
        sides = ctx.edgeAt(step.to, ctx.me?.size ?? 1);
        if (!sides.length) return { ok: false, reason: `${at}: a flee has to end on the outermost ring of squares, at the map's edge; [${step.to[0]}, ${step.to[1]}] isn't on it. Stride toward the edge instead and flee once {they} {is|are} within reach.` };
      }
      /* a 5-foot Stride is a Step when a Step can go there (0.46.0, Rhea at the live test: "Technically that was a Step, not a Stride"): the same action,
         and it doesn't set off reactions to moving. Not into difficult terrain, and not with a Speed under 10 feet: the Step's own rules. */
      if (step.do === "stride" && !pw && way.cost === STEP_FT && ctx.speed >= 2 * STEP_FT) {
        const st = ctx.route(here, step.to, routes, { step: true, kind: "step" });
        if (st.ok && st.cost <= STEP_FT) { steps.push({ do: "step", from: [...here], to: [...step.to], route: st.route, cost: st.cost, fromStride: true, ...(step.wanted ? { wanted: step.wanted } : {}) }); routes.push(st.route); here = [...step.to]; herePos = here; moved = true; took = tookProne = false; last = { do: "step" }; continue; }
      }
      put({ do: step.do, from: [...here], to: [...step.to], ...(step.wanted ? { wanted: step.wanted } : {}), route: way.route, cost: way.cost, ...(way.ground != null && way.ground < way.cost ? { ground: way.ground } : {}), ...(sides ? { sides } : {}) }); routes.push(way.route);
      if (step.do === "flee") fled = true;
      here = [...step.to]; herePos = here; moved = true; took = tookProne = false; last = { do: step.do }; continue;
    }
    if (ctx.cantAttack) return { ok: false, reason: `${at}: ${ctx.cantAttack}` };
    const s = (ctx.strikes ?? []).find(x => x.id === step.item); if (!s) return { ok: false, reason: `${at}: {they} {has|have} no attack called "${step.item}".` };   /* 0.58.0 (EB-54): read as the other reads are */
    if (s.sheathed && !drawn.has(s.weaponItem)) return { ok: false, reason: `${at}: {their} ${s.name} isn't in {their} hands: a "draw" step (1 action, Interact) first.` };
    /* a one-plus-hands weapon (a bow) is held in one hand and used with two (0.33.2): the other hand must be free when it Strikes */
    if (s.bothToUse && freeHands < 1 && handsOf.get(s.weapon) !== 2) return { ok: false, reason: `${at}: {their} ${s.name} needs both hands to Strike with, and {their} other hand holds ${listWords([...holding.values()].filter(n => n !== s.name)) || (ctx.handsOnFoes ? "a creature by a Grapple" : "something")}.${ctx.handsOnFoes && holding.size < 2 ? "" : ' A "release" step (a free action) drops it first.'}` };
    if (s.dropped || (s.weapon && released.has(s.weapon)) || (s.sheathed && released.has(s.id))) return { ok: false, reason: `${at}: {their} ${s.name} is on the ground${s.dropped ? "" : " (released earlier in this plan)"}, so {they} can't Strike with it.` };
    if (step.target == null || step.target === "") return { ok: false, reason: `${at}: a Strike needs "target": a creature {they} {fights|fight}.` };   /* 0.58.0 (EB-54): it read as not knowing of "undefined" */
    const t = ctx.targets?.[step.target] ?? ctx.slabs?.[step.target] ?? (ctx.confused?.target === step.target ? ctx.allies?.[step.target] : null); if (!t) return { ok: false, reason: ctx.allies?.[step.target] || ctx.allyLabels?.includes?.(step.target) ? `${at}: "${step.target}" is on {their} side: a Strike needs a creature {they} {fights|fight}.` : `${at}: {they} {doesn't|don't} know of "${step.target}".` };   /* an ally's label said "doesn't know of" until 0.19.0 */
    if (t.swallowed) return { ok: false, reason: `${at}: ${t.name ?? step.target} is inside {them}, swallowed, and {they} can't attack a creature {they} {has|have} swallowed.` };   /* 0.76.0 */
    const where = steps.some(x => MOVES.includes(x.do)) ? ` from [${here[0]}, ${here[1]}]` : "";
    if (owes(s)) return { ok: false, reason: `${at}: {their} ${s.name} isn't loaded: ${owes(s) === 1 ? "an interact step" : `${owes(s)} interact steps`} with "reload": "${s.id}" first (1 action${owes(s) === 1 ? "" : " each"}).` };
    /* ammunition: shotsLeft is what the shot's own checks will let through (fight.mjs's ammoOf), counted through the plan */
    if (s.shotsLeft != null) { const k = s.stack ?? s.id, n = (shots[k] ?? 0) + 1; if (n > s.shotsLeft) return { ok: false, reason: `${at}: {they} {has|have} ${s.shotsLeft ? `only ${s.shotsLeft} shot${s.shotsLeft === 1 ? "" : "s"}` : "no shots"} left with ${s.name} (${s.ammo ?? "ammunition"}).` }; shots[k] = n; }
    if (s.ranged) { const d = distanceTo(t, null); if (s.maxRange && d > s.maxRange) return { ok: false, reason: `${at}: ${t.name} is ${d} ft away${where}, out of range of ${s.name} (${s.maxRange} ft).` }; }
    else { const d = distanceTo(t, s.reach); if (d > s.reach) return { ok: false, reason: `${at}: ${t.name} is ${d} ft away${where}, out of reach of ${s.name} (${s.reach} ft)${s.reach === 0 ? "; reach 0: it must be in its target's own square, and a move may end there" : ""}.` }; }
    if (walled(t)) return { ok: false, reason: `${at}: ${wallWords(t, where)}` };
    if (s.reload) toLoad[s.id] = s.reload;
    put({ do: "strike", item: s.id, itemName: s.name, target: step.target, targetName: t.name ?? step.target, variant: Math.min(attacks, 2), flat: (t.ally ? ctx.confused?.flat : t.flat) ?? 0 });
    attacks++; took = tookProne = false; last = { do: "strike", item: s.id, target: step.target, effects: t.slab ? [] : s.effects ?? [], reach: s.reach, ranged: !!s.ranged, hit: null, ...(last?.do === "strike" ? { prev: { ...last, prev: null } } : {}) };   /* a blow at an earth barrier grabs or trips nothing (0.35.0) */
  }
  /* actions the plan leaves unused (0.39.11, the live test: a kobold drew its sling and stopped, its third action unspent and unexplained). Not counted
     when the plan says so itself (a "none" or a Delay) or when it is asked again after its last step (a Seek, coming up, fleeing, a yield). */
  const escapes = steps.at(-1)?.mode === "escape";   /* 0.79.0: a plan that ends in one is asked again for the rest */
  const spare = Number.isFinite(left) && left > 0 && !escapes && !sought && !surfaced && !opening && !fled && !gaveUp && !steps.some(x => x.do === "none" || x.do === "delay") ? left : 0;
  /* 0.51.2 (dl-5, Rhea at a real table: "Angel is not thining about him needing to use a move to keep flying"): a flier that ends its plan in the air
     with no Fly this round would fall at the end of its turn (Rules ID 2344), so the plan is sent back to spend one, a hover (Fly 0 ft) at least.
     Not for one up a tree it climbed (it holds on), nor a plan that is asked again after its last step (it can still Fly then), nor one that can't
     Fly at all now (no actions left, or grabbed, immobilized or restrained: it falls by the rules; review F2). */
  if (hereElev > 0 && ctx.flySpeed > 0 && !tree && !ctx.flownBefore && !ctx.cantMove && Number(ctx.actions) > 0 && !steps.some(x => x.do === "fly") && !escapes && !sought && !surfaced && !opening && !fled && !gaveUp && !steps.some(x => x.do === "delay"))
    return { ok: false, reason: `The plan ends with {them} ${Math.round(hereElev)} ft up in the air and no Fly this round, so {they} would fall at the end of {their} turn. Spend an action on a "fly" step: a hover ({their} own square at the same height) keeps {them} up, or a Fly with "height": 0 lands {them}.` };
  /* 0.47.1 (F5): Haste's extra action is only for a Strike or a Stride, so the other steps get no more than the turn's actions without it
     (ctx.hasteOnly: quickened by Haste alone, and no Strike or Stride done yet this turn) */
  if (ctx.hasteOnly && Number.isFinite(left)) { const used = ctx.actions - left, kinds = extraKinds(ctx), ss = steps.filter(x => !x.power && (kinds.includes(x.do) || (kinds.includes("stride") && (x.do === "flee" || x.fromStride)))).length;   /* a flee is a Stride off the map (0.56.0, EB-20) */
    if (used - ss > ctx.actions - 1) return { ok: false, reason: `The plan spends ${used - ss} actions on steps that aren't ${extraFor(kinds)}, but {their} extra action${ctx.hasteOnly === true || kinds.includes("strike") ? " from Haste" : ""} can only be ${extraFor(kinds)}: ${ctx.actions - 1} at most for anything else.` }; }
  /* a confused creature uses all its actions to attack (0.75.0): no stopping early with its target in reach (a later part of a power is checked alone, so not then) */
  if (ctx.confused && !ctx.fleeing && left > 0 && steps.length && !(steps[0].power && !steps[0].power.first) && !ctx.cantAct && !escapes && !sought && !surfaced && !opening && !gaveUp) { const no = forced({ do: "none" }); if (no) return { ok: false, reason: `The plan stops with ${left} action${left === 1 ? "" : "s"} left, but ${no}` }; }
  /* 0.79.0: "you must spend each of your actions trying to escape" (Player Core, Fleeing): no stopping, nor doing nothing, while a square farther off is in reach of one more move.
     Only when that is sure: whom it flees is known, and the square and its cost come from the same routes as any move. A cornered creature may stop. */
  if (ctx.fleeing?.from && left > 0 && Number.isFinite(left) && steps.length && !(steps[0].power && !steps[0].power.first) && !ctx.cantAct && !ctx.cantMove && !escapes && !sought && !surfaced && !opening && !fled && !gaveUp && !tree && !below) { const to = farther();
    if (to) return { ok: false, reason: `The plan stops with ${left} action${left === 1 ? "" : "s"} left, but {they} {is|are} fleeing: every action goes on getting away from ${ctx.fleeing.from}, and {they} can still get farther off (${WORD[to.kind] ?? "Fly"} to [${to.sq[0]}, ${to.sq[1]}], ${to.feet} ft away).` }; }
  return { ok: true, steps, spare, actions: ctx.actions };
}
/** One spell step, checked. Rhea, 2026-11-07: a spell attack at one creature and a save spell at one creature run for real (the module casts, rolls the
    attack or waits for the save, and applies the damage); anything else (an area, a spell with no attack or save, more than damage) is "card": the
    module casts it, its card goes to chat and the GM applies it. Rules: Cast a Spell (https://2e.aonprd.com/Actions.aspx?ID=2287), spell attacks and
    the multiple attack penalty (Player Core: a spell with the attack trait counts toward it), Restrained (no attack or manipulate actions). */
function checkSpell(step, sp, { ctx, at, attacks, distanceTo, pools, here, elev = 0, walled = () => false, wallWords = null }) {
  const no = reason => ({ ok: false, reason: `${at}: ${reason}` }), traits = sp.traits ?? [];
  if (ctx.cantAttack && traits.includes("attack")) return no(ctx.cantAttack);
  if (ctx.cantAttack && traits.includes("manipulate")) return no(`{they} {is|are} restrained, so {they} can't cast ${sp.name} (it has the manipulate trait).`);
  if (sp.minActions == null || sp.maxActions == null) return no(`${sp.name} isn't cast as part of a turn (it's a reaction, or takes longer than a turn).`);
  let actions = sp.minActions;
  if (sp.minActions !== sp.maxActions) {
    if (step.actions == null) return no(`${sp.name} can be cast with ${sp.minActions} to ${sp.maxActions} actions: say how many with "actions".`);
    if (step.actions < sp.minActions || step.actions > sp.maxActions) return no(`${sp.name} takes ${sp.minActions} to ${sp.maxActions} actions, not ${step.actions}.`);
    actions = step.actions;
  } else if (step.actions != null && step.actions !== sp.minActions) return no(`${sp.name} always takes ${sp.minActions} action${sp.minActions === 1 ? "" : "s"}.`);
  /* the rank: the one asked for, or the lowest it still has a use or slot for */
  const leftIn = r => r.pool == null ? Infinity : r.pool in pools ? pools[r.pool] : r.left, enough = r => leftIn(r) >= (r.cost ?? 1);   /* a focus spell can cost more than 1 point */
  const ranks = sp.ranks ?? [], open = ranks.filter(enough), list = ranks.map(r => r.rank).join(", ");
  const at_ = step.rank != null ? ranks.find(r => r.rank === step.rank) : open[0] ?? ranks[0];
  if (step.rank != null && !at_) return no(`{they} can't cast ${sp.name} at rank ${step.rank} ({they} can at ${list || "no rank"}).`);
  if (!at_ || !enough(at_)) return no(`${sp.name} has no ${step.rank != null ? `rank ${step.rank} ` : ""}uses or slots left${at_?.pool === "focus" ? ` (it costs ${at_.cost} focus point${at_.cost === 1 ? "" : "s"})` : ""}.`);
  /* Heal, Harm and their kin with 3 actions (0.47.0, P-2): their 30-foot emanation, from PF2e's own variant, is the spell's area for this cast */
  const vital = sp.vital ?? null, vArea = vital?.area?.[actions] ?? null, spA = vArea ? { ...sp, area: vArea.area, targetText: "", targets: 0 } : sp;
  /* the target: a creature it perceives, or one of its allies or itself */
  let t = null, tLabel = null;
  if (step.target) {
    if (!sp.targets && !sp.area) return no(`${sp.name} doesn't target a creature, so leave "target" out.`);
    t = ctx.targets?.[step.target] ?? ctx.allies?.[step.target] ?? null; if (!t) return no(`{they} {doesn't|don't} know of "${step.target}".`);
    tLabel = step.target;
  } else if (sp.targets && !sp.area && !vArea) return no(`${sp.name} needs a target: give "target", a label.`);
  /* Heal, Harm and their kin at one creature (0.46.0 at a friend, the live test: Heal on a dying ally was card only; 0.47.0, P-2, Rhea: "She should be
     able to do those actions yes, but that needs to be a real thought call"): the variant for its actions, by whom it is aimed at. A friend its healing is
     for is healed; a foe its damage is for takes it with a basic save (the module waits for the save, as for any save spell); anything else is refused
     with the reason, since the spell would do nothing or the opposite (Heal hurts an undead friend; a living foe is unwilling, so Heal does nothing to it).
     What a creature is comes from what the monster sees (`undead`, `notLiving`), a hidden one too (it saw them); a destroyed one is refused. */
  const kindOf = x => x?.undead ? "undead" : x?.notLiving ? "construct" : "living";
  let vPick = null, vMode = null;
  if (vital && t && !vArea) {
    const mend = vital.heal?.[actions] ?? null, hurt = vital.hurt?.[actions] ?? null, k = kindOf(t), who = t.name ?? tLabel;
    const inReach = x => { const reach = x.touch ? Math.max(5, ctx.reach ?? 5) : x.range, d = distanceTo(t, x.touch ? reach : null);
      return d > reach ? no(`${who} is ${d} ft away, out of ${x.touch ? "reach for" : "range of"} ${sp.name} with ${actions} action${actions === 1 ? "" : "s"} (${x.touch ? "touch" : `${reach} ft`}).`) : null; };
    if (t.ally && (mend || hurt)) {
      if (t.dead) return no(`${who} is dead, and ${sp.name} raises no one.`);
      if (vital.mends !== "any" && k !== vital.mends) return no(k === vital.hurts ? `${sp.name} would hurt ${who} (${k}), not heal them.` : `${sp.name} does nothing to ${who} (${k === "construct" ? "a construct, neither living nor undead" : k}).`);
      if (!mend) return no(`${sp.name} heals only with ${Object.keys(vital.heal).join(" or ")} action${Object.keys(vital.heal).join("") === "1" ? "" : "s"}.`);
      const far = inReach(mend); if (far) return far; vPick = mend; vMode = "heal";
    } else if (!t.ally && (mend || hurt)) {
      if (t.dead) return no(`${who} is already destroyed: ${sp.name} would do nothing.`);   /* review 5 */
      if (k !== vital.hurts) return no(k === vital.mends || vital.mends === "any" ? `${sp.name} would only heal ${who}, and a foe is unwilling, so it does nothing to them.` : `${sp.name} does nothing to ${who} (${k === "construct" ? "a construct, neither living nor undead" : k}).`);
      if (!hurt) return no(`${sp.name} deals its damage only with ${Object.keys(vital.hurt).join(" or ")} actions.`);
      const far = inReach(hurt); if (far) return far;
      if (ctx.saveRows) { vPick = hurt; vMode = "save"; }   /* without the GM's save tools it stays the GM's, as any save spell does */
    }
  }
  if (t && (sp.range != null || sp.touch) && !sp.area && !sp.variants) {
    const reach = sp.touch ? Math.max(5, ctx.reach ?? 5) : sp.range, d = distanceTo(t, sp.touch ? reach : null);
    if (d > reach) return no(`${t.name ?? tLabel} is ${d} ft away, out of ${sp.touch ? "reach for" : "range of"} ${sp.name} (${reach} ft).`);
  }
  if (t && !sp.area && walled({ ...t, name: t.name ?? tLabel })) return no(wallWords({ name: t.name ?? tLabel }));   /* 0.55.0 (EB-9): a one-target spell, a Heal or Harm too */
  /* an area the module places (Rhea, 2026-11-07): aimed by "at" (a burst's corner) or "toward" (a cone's or line's square), or at the named creature; it may
     not catch an ally or the monster itself unless the plan says "deliberate" */
  let area = null;
  if (spA.area && placeable(spA.area) && ctx.areaOf && here) {
    const r = ctx.areaOf(spA, { at: step.at, toward: step.toward }, { square: here, size: ctx.me?.size ?? 1, elev }, t ? { square: t.square, size: t.size ?? 1 } : null);
    if (!r.ok) return no(`${sp.name}: ${r.reason}`);
    if (r.aim.type === "burst") {   /* a corner of a square within range: the nearest of the four squares round it; touch by its reach; no range: a corner of its own space */
      const c = r.aim.corner, n = ctx.me?.size ?? 1, range = sp.touch ? Math.max(5, ctx.reach ?? 5) : sp.range;
      if (range == null) { if (!(c[0] >= here[0] && c[0] <= here[0] + n && c[1] >= here[1] && c[1] <= here[1] + n)) return no(`${sp.name} has no range, so {their} burst starts at a corner of the monster's own space.`); }
      else { const d = Math.min(...[[c[0] - 1, c[1] - 1], [c[0], c[1] - 1], [c[0] - 1, c[1]], [c[0], c[1]]].map(q => distanceTo({ square: q, size: 1 }, null))); if (d > range) return no(`the corner [${c[0]}, ${c[1]}] is ${d} ft away, beyond ${sp.name}'s range (${range} ft).`); }
    }
    /* 0.46.1 (self-run playtest: Bless and Courageous Anthem were refused for catching the caster's own side): a spell for "you and allies" that does no
       harm (no damage, no save, no attack) is meant to catch them */
    const forFriends = ((/\ball(y|ies)\b/i.test(sp.targetText ?? "") && !/\b(non-?|not |enem)/i.test(sp.targetText ?? "")) || (!sp.targetText && /\b(you|yourself) and (all |your )?all(y|ies)\b/i.test(sp.text ?? ""))) && !sp.damaging && !sp.save && !sp.attack;   /* review 8: "non-allies", "enemy or ally" aren't for friends; live retest: Courageous Anthem has no target line, only "You and all allies in the area" in its text */
    if (onlyFallen(ctx, r.known) && !r.known.includes(ctx.confused?.target) && (sp.damaging || sp.save || sp.attack) && !(vArea && r.allies.some(l => ctx.allies?.[l] && !ctx.allies[l].dead && kindOf(ctx.allies[l]) !== vital.hurts))) return no(`${sp.name} there would catch only ${listWords(r.known)}, who ${r.known.length === 1 ? "is" : "are"} down. ${fallenWords(ctx)}`);
    /* Heal or Harm with 3 actions (0.47.0, P-2): it heals its friends of the kind it heals (itself too) and hurts every creature of the other kind,
       friend or foe, so only a friend it would hurt is refused */
    if (vArea) { const bad = r.allies.filter(l => l !== r.self && kindOf(ctx.allies?.[l]) === vital.hurts);
      if (bad.length && !step.deliberate) return no(`${sp.name} with 3 actions would also hurt ${listWords(bad)} (${vital.hurts}). Cast it another way, move first, or add "deliberate": true if {they} {means|mean} to.`);
      /* review 3: the 3-action version heals every creature of its kind in it, foes too (no willing clause) */
      const healsFoes = (r.known ?? []).filter(l => !ctx.targets?.[l]?.dead && (vital.mends === "any" || kindOf(ctx.targets?.[l]) === vital.mends));
      if (healsFoes.length && !step.deliberate) return no(`${sp.name} with 3 actions would also heal ${listWords(healsFoes)}, ${healsFoes.length === 1 ? "a foe" : "foes"} (it heals every ${vital.mends === "any" ? "" : `${vital.mends} `}creature in it). Cast it another way, move first, or add "deliberate": true if {they} {means|mean} to.`); }
    else if (r.allies.length && !step.deliberate && !forFriends) return no(`${sp.name} there would also catch ${listWords(r.allies.map(l => l === r.self ? "itself" : l))}. Aim it elsewhere, or add "deliberate": true if {they} {means|mean} to.`);
    /* 0.66.0 (u-189, F6): a friends-only buff catches its friends, so its reply names them, not the foes standing in it */
    area = { type: r.aim.type, size: r.aim.size, aim: r.aim, catches: forFriends && !vArea ? r.allies.filter(l => l !== r.self) : r.known, hits: r.ids, ...(step.deliberate ? { deliberate: true } : {}) };
  } else if (t && sp.area && sp.range != null) { const d = distanceTo(t, null); if (d > sp.range) return no(`${t.name ?? tLabel} is ${d} ft away, beyond ${sp.name}'s range (${sp.range} ft).`); }
  /* run for real only at one creature it perceives, and never a spell whose range, targets or damage change with its actions (Heal, Harm: PF2e's
     variants, whose base item reads as a basic save at touch), nor at an ally: those are the GM's from the card */
  const one = !sp.area && !sp.variants && (sp.targets ?? 0) === 1 && !!t && !t.ally;
  /* 0.46.0 (the live test, Rhea: "the damage should be applied automatically"): missiles that always hit (Force Barrage, the old Magic Missile) at one
     creature it fights, all of them at that creature, rolled together as the rules say; a healing spell at one friend, at the actions that keep it to one */
  const missiles = MISSILES[sp.slug ?? sp.id?.replace(/-\d+$/, "")] && !sp.area && !!t && !t.ally && sp.damaging && !sp.attack && !sp.save ? missileCount(actions, at_.rank) : 0;
  /* a buff (0.47.0, P-1, Rhea: "Apply them automatically"): a spell with no damage, save or attack whose text links one spell effect (Haste, Bless, Shield,
     Heroism, Courageous Anthem) has the effect put on by the module: on itself for a spell with no target or area, on the friend it targets, or on itself and
     every friend its area catches; at a foe, or anything else, it stays the GM's from the card */
  const buff = !!sp.effect && !sp.damaging && !sp.save && !sp.attack && (area ? !!(area && (/\ball(y|ies)\b/i.test(sp.targetText ?? "") || /\b(you|yourself) and (all |your )?all(y|ies)\b/i.test(sp.text ?? ""))) : !sp.area && (!sp.targets ? !t : (sp.targets ?? 0) === 1 && !!t?.ally));
  if (buff && t?.dead) return no(`${t.name ?? tLabel} is dead: ${sp.name} would do nothing.`);
  if (t?.dead && !area && !/\b(corpse|dead|remains)\b/i.test(sp.targetText ?? "")) return no(`${t.name ?? tLabel} is already dead or destroyed: ${sp.name} aimed at them would do nothing. Aim at a creature still in the fight.`);   /* 0.52.0 (the 2026-12-05 game review, finding 3) */
  { const imm = t?.ally && !area ? immuneHit(t.immune, traits) : null;   /* review 1: an area aimed at a friend is judged by what it catches */   /* 0.47.0 live test: a mindless friend is immune to a mental buff; 0.47.2 (2026-11-28 live recheck): and to a mental heal (Soothe on a mindless zombie healed it) */
    if (imm) return no(`${t.name ?? tLabel} is immune to ${imm} effects, so ${sp.name} would do nothing to them.`); }
  /* a basic save area that deals damage runs for real (Rhea, 2026-11-07): everyone in it saves and takes damage by their own degree */
  const mode = vMode ?? (vArea && area ? (ctx.saveRows || !vital.hurts ? "area" : "card") : one && sp.attack ? "attack" : one && sp.save && ctx.saveRows ? "save" : missiles ? "missiles" : buff ? "buff" : area && !sp.variants && !sp.attack && sp.save && ctx.saveRows && sp.later !== "only" ? "area" : "card");   /* 0.73.0: an area whose save comes later (Acid Storm: "begins its turn in the area") asks none as it is cast */
  const isAttack = traits.includes("attack");
  const vSave = (vMode === "save" ? vPick?.save : vArea && mode === "area" ? vArea.save : null) ?? sp.save ?? null;   /* review 1: the variant's save (Lay on Hands' base item has none) */
  /* 0.73.0: an area's save is the Conditions Manager's too once it answers powers (`cmPowers`), and a result's own share of the damage is applied */
  const own = (mode === "save" || mode === "area") && !vPick?.overlay && !vMode && !vArea ? saveParts(sp.reads?.() ?? null, { basic: !!sp.save?.basic, damaging: !!sp.damaging, damages: 1, lasting: !!sp.lastingDamage }) : {};
  const out = { do: "spell", item: sp.id, itemName: sp.name, ...(sp.entryId ? { entryId: sp.entryId, spellId: sp.spellId } : {}), rank: at_.rank, actions, mode, ...(t ? { target: tLabel, targetName: t.name ?? tLabel, flat: sp.area ? 0 : t.flat ?? 0 } : {}),
    ...(isAttack ? { attack: true, mapCounts: true, variant: Math.min(attacks, 2), ...(!sp.touch && sp.range > 5 ? { ranged: true } : {}) } : {}), ...(area ? { area, ...(sp.lasting && !vArea && mode !== "buff" ? { lasting: true } : {}) } : sp.area ? { area: { ...sp.area } } : {}),
    ...((mode === "save" || mode === "area") && vSave ? { save: vSave.stat, basic: !!vSave.basic } : {}), ...((mode === "save" && ctx.cmSaves && !vPick?.overlay) || (mode === "area" && ctx.cmSaves && ctx.cmPowers && own.cm) ? { cm: true } : {}), ...(own.shares ? { shares: own.shares } : {}), ...(mode === "area" && sp.later ? { later: true } : mode === "card" && area && sp.later === "only" ? { later: "only" } : {}), damaging: !!sp.damaging || (!!vital && (vMode === "save" || (!!vArea && mode === "area"))), ...(sp.critText ? { critText: true } : {}),
    ...(missiles ? { missiles } : {}), ...(vPick?.overlay ? { overlay: vPick.overlay } : {}),
    /* 0.47.0: a hurting variant is cast as itself (its card has its save); the 3-action area knows whom it heals and whom it hurts */
    ...(vMode === "save" ? { castOverlay: true, vital: { mends: vital.mends, hurts: vital.hurts } } : {}), ...(vArea && mode === "area" ? { overlay: vArea.overlay, castOverlay: true, vital: { mends: vital.mends, hurts: vital.hurts } } : {}),
    /* the effect a buff puts on; a healing spell that also links one (Lay on Hands: +2 AC to another) puts it on its friend, and on a foe it hurts that fails its save */
    ...(sp.effect && (mode === "buff" || (mode === "heal" && !(t?.self && /other than yourself/i.test(sp.text ?? ""))) || (vMode === "save" && /on a failure/i.test(sp.text ?? ""))) ? { effect: sp.effect.uuid, effectName: sp.effect.name, ...(vMode === "save" ? { effectOnFail: true } : {}) } : {}) };
  return { ok: true, step: out, pool: at_.pool, poolLeft: at_.left, poolCost: at_.cost ?? 1 };
}
/** Spells whose missiles always hit (0.46.0): Force Barrage and the legacy Magic Missile, the same spell in PF2e's data. Each action fires one missile,
    and every 2 ranks above 1st add one more for each action (Heightened (+2)); missiles at one target are rolled together, as the rules say. */
export const MISSILES = { "force-barrage": true, "magic-missile": true };
export const missileCount = (actions, rank = 1) => Math.max(1, actions) * (1 + Math.floor((Math.max(1, rank) - 1) / 2));
/** One missile's formula times n ("1d4+1" three times is "3d4+3"); null when the formula isn't one die and a number. */
export function missileFormula(formula, n) {
  const m = String(formula ?? "").replace(/\s+/g, "").match(/^(\d*)d(\d+)(?:\+(\d+))?$/); if (!m || !(n >= 1)) return null;
  const dice = (Number(m[1]) || 1) * n, plus = (Number(m[3]) || 0) * n; return `${dice}d${m[2]}${plus ? `+${plus}` : ""}`;
}
/** The flat checks a caster owes before its spell goes off, from its own conditions (0.70.0): [{ why, dc }]. Stupefied: DC 5 plus its value for any spell
    (Player Core pg. 447). Grabbed: DC 5 for a manipulate action (pg. 445). Deafened: DC 5 for an auditory one (pg. 443). One failed loses the spell. */
export function castFlats({ stupefied = 0, grabbed = false, deafened = false, traits = [], spell = true } = {}) {   /* 0.73.0: a power (spell: false) owes the same two; only casting is lost to stupefied */
  return [spell && stupefied > 0 ? { why: "stupefied", dc: 5 + stupefied } : null, grabbed && traits.includes("manipulate") ? { why: "grabbed", dc: GRABBED_FLAT } : null,
    deafened && traits.includes("auditory") ? { why: "deafened", dc: DEAF_FLAT } : null].filter(Boolean);
}
/** What its own conditions cost a monster (0.73.0), for its packet: only what their numbers don't already say (slowed and stunned are in its actions).
    conds: ["stupefied 2", "grabbed"]. Rules: Player Core pg. 442 to 447. */
export function conditionRisks(conds = []) {
  const have = new Map(conds.map(c => { const [, k, n] = /^(.*?)(?: (\d+))?$/.exec(String(c)); return [k, Number(n) || 0]; })), out = [], say = (k, w) => { if (have.has(k)) out.push(`${k}: ${w}`); };
  say("stupefied", `each spell it casts is lost on a flat check below ${5 + (have.get("stupefied") || 1)}`);
  say("grabbed", `can't leave its square, and an action with the manipulate trait is lost on a flat check below ${GRABBED_FLAT}`);
  say("restrained", "can't leave its square, and can't use attack or manipulate actions except to Escape or Force Open");
  if (!have.has("grabbed") && !have.has("restrained")) say("immobilized", "can't leave its square, nor use any action with the move trait");   /* 0.79.0 */
  say("blinded", "can't see, and all ground is difficult terrain to it: a Stride covers half as far, and it can't Step");
  say("deafened", `an action with the auditory trait is lost on a flat check below ${DEAF_FLAT}`);
  say("sickened", "can't drink or eat willingly; Retch may lower it");
  say("fleeing", "must spend its actions getting away from what it flees");
  say("confused", "attacks whoever is near, with Strikes, friend or foe");
  return out;
}
/** Where those checks stand in the step's record (`rec.own`, by `why`): { roll } the next one, "ask" when one was under way at a reload, "lost" when one
    failed, "cast" when all are passed. */
export function nextCastFlat(rec = {}, flats = []) {
  const own = rec.own ?? {}; if (Object.values(own).some(o => o.ok === false)) return "lost";
  if (Object.values(own).some(o => o.ok == null)) return "ask";
  const next = flats.find(x => !own[x.why]); return next ? { roll: next } : "cast";
}
/** What to do next with a spell step, from its record. Never repeated: when the record can't tell whether a stage finished, "ask". The spell is cast first
    (its slot or use is spent and its card posted), then a flat check for a concealed or hidden target, then by mode: "attack" rolls the spell attack and,
    for a damaging spell that hits, its damage; "save" waits for the target's save ("wait") and, for a basic save, rolls the damage and applies it by
    degree; "card" (after a flat check at a creature it can't see clearly), and anything a non-damaging or non-basic spell does, is the GM's ("gm"). */
export function nextSpell(rec = {}, { mode = "card", flat = 0, apply = false, damaging = false, basic = false, effect = false, effectOnFail = false, shares = null, settle = false } = {}) {
  /* 0.73.0: a save handed to the Conditions Manager ends with its answer read back ("settle") */
  const done = () => settle && rec.cast?.handed && !rec.settled ? "settle" : "next";
  if (!rec.castStarted) return "cast";
  if (!rec.cast) return "ask";
  /* a buff (0.47.0, P-1): its effect goes on, once; a healing spell's own effect (Lay on Hands) goes on before the healing is rolled */
  const putOn = () => rec.effected ? null : rec.effectStarted ? "ask" : "effect";
  if (mode === "buff") return putOn() ?? "next";
  if (mode === "heal" && effect && putOn()) return putOn();
  if (rec.noRows) return "gm";
  if (flat) { if (!rec.flatStarted) return "flat"; if (!rec.flat) return "ask"; if (!rec.flat.ok) return "next"; }   /* a concealed or hidden target, card mode too: a failure means it isn't affected */
  if (mode === "card") return "gm";
  if (mode === "missiles" || mode === "heal") { /* nothing to roll before the damage or healing: missiles always hit */ }
  else if (mode === "attack") {
    if (!rec.started) return "attack";
    if (!rec.attack) return "ask";
    if (rec.attack.degree < 2) return "next";
    if (!damaging) return "gm";
  } else {
    if (!rec.save) return "save";
    /* 0.64.0: a save spell handed to the Conditions Manager at its cast (its degree's damage and conditions are its job): nothing left for the GM */
    if (!damaging || !(basic || shares)) return rec.cast?.handed ? done() : "gm";
    /* Lay on Hands at an undead foe (0.47.0): its effect (the AC penalty) goes on when the save fails, before the damage */
    if (effectOnFail && rec.save.degree != null && rec.save.degree <= 1 && putOn()) return putOn();
    if (saveShare(rec.save.degree, shares) === 0) return done();
  }
  if (!rec.damageStarted) return "damage";
  if (!rec.damage) return "ask";
  if (!apply && !rec.applying) return done();
  if (!rec.applying) return "apply";
  return rec.applied ? done() : "ask";
}
/** What to do next with an area spell the module placed (Rhea, 2026-11-07), from its record; never repeated. Cast (with the caught creatures targeted, so
    Toolbelt gives each a row), then place PF2e's area (found again if it already exists, so safe after a reload). Mode "card": the GM resolves it from
    there. Mode "area" (a damaging basic save): every caught creature with a row saves ("save": the glue rolls what it may and waits for players), the
    damage is rolled once and applied to each by its own degree, then an instant area is removed; a lasting one stays for the GM.
    rec.rows: the caught creatures with a row on the card; rec.saves: { tokenId: degree }; rec.applying / rec.applied: { tokenId: true }. */
export function nextArea(rec = {}, { mode = "area", apply = false, lasting = false, rolls = true, shares = null, settle = false, space = false } = {}) {
  if (!rec.castStarted) return "cast";
  if (!rec.cast) return "ask";
  /* an area buff (0.47.0, P-1: Bless, Courageous Anthem): its effect goes on the friends it caught, with no area left on the map */
  if (mode === "buff") return rec.effected ? "next" : rec.effectStarted ? "ask" : "effect";
  const onMap = mode !== "trample" && !space;   /* a Trample's area is the way it ran (0.76.0), a swarm's its own space (0.78.0) */
  if (!rec.placed && onMap) return "place";
  if ((mode !== "area" && mode !== "trample") || rec.noRows) return "gm";
  const ids = rec.rows ?? [], mends = rec.mends ?? [];   /* mends (0.47.0, P-2): the friends Heal or Harm with 3 actions heals, with no save */
  if (ids.some(id => rec.saves?.[id] == null)) return "save";
  const hurt = rolls ? ids.filter(id => saveShare(rec.saves[id], shares) > 0) : [];
  if (hurt.length || mends.length) {
    if (!rec.damageStarted) return "damage";
    if (!rec.damage) return "ask";
    if (apply || rec.applying) for (const id of hurt) if (!rec.applied?.[id]) return rec.applying?.[id] ? "ask" : "apply";
    if (apply || rec.mending) for (const id of mends) if (!rec.mended?.[id]) return rec.mending?.[id] ? "ask" : "mend";
  }
  if (settle && rec.cast.handed && ids.length && !rec.settled) return "settle";   /* 0.73.0: the Conditions Manager's answers read back */
  if (!lasting && onMap && !rec.removed) return "remove";
  return "next";
}
/** Checked steps as the thinker may see them: an area's `hits` (token ids of everyone it catches, for the GM's card) never go back, because they would
    show creatures the monster doesn't perceive. */
export const forThinker = (steps = []) => steps.map(s => s?.area?.hits ? { ...s, area: Object.fromEntries(Object.entries(s.area).filter(([k]) => k !== "hits")) } : s);
/** Who an area hurts and by how much: { tokenId: multiplier } for each caught creature whose save lets damage through. */
export const areaHurt = (rec = {}, shares = null) => Object.fromEntries((rec.rows ?? []).filter(id => saveShare(rec.saves?.[id], shares) > 0).map(id => [id, saveShare(rec.saves[id], shares) * (rec.siphon ? 0.5 : 1)]));   /* Shadow Siphon (0.36.0): half */
/** Where an area was aimed, in words. */
export const aimText = (area, forms = IT) => pro(aimTextIt(area), forms);
function aimTextIt(area) {
  const a = area?.aim; if (!a) return "";
  if (a.type === "burst") return ` bursting from the corner [${a.corner[0]}, ${a.corner[1]}]`;
  if (a.type === "emanation") return " around {themself}";
  return a.toward ? ` toward square ${a.toward[0]}, ${a.toward[1]}` : "";
}
/* Spells that feed their caster (0.51.2, dl-1, Rhea at a real table: "the attack, and drain life didn't work right"): the caster gains temporary HP
   from the damage a creature takes, read from PF2e's spells compendium (8.7.x) on 2026-12-05. share: what part of the damage taken; "most": the
   creature that took the most counts (every one of these does, since temporary HP don't add up: the larger is kept). Vampiric Touch is the legacy
   name of Vampiric Feast, still on older stat blocks. Not here: Call the Blood (the caster's choice), Sanguine Mist (on Sustain), All-Encompassing
   Hunger (only on a kill): those go to the GM by the spell's card. */
export const DRAIN_SPELLS = {
  "vampiric-touch": { share: 0.5 }, "vampiric-feast": { share: 0.5 }, "vampiric-maiden": { share: 1 }, "drain-life": { share: 1 },
  "vampiric-exsanguination": { share: 0.5 }, "vampiric-revelry": { share: 0.5 },
};
/** The temporary HP a drain spell gives for one creature's damage taken (PF2e rounds down), or 0. */
export const drainGain = (slug, dealt) => { const d = DRAIN_SPELLS[slug]; const n = Number(dealt); return d && Number.isFinite(n) && n > 0 ? Math.floor(n * d.share) : 0; };
/** What the caster's temporary HP becomes: the larger of what it has and the best gain (they never add up). */
export const drainTemp = (has, gains) => Math.max(Math.max(0, Number(has) || 0), ...Object.values(gains ?? {}).map(g => Number(g) || 0));
/** The damage multiplier a spell step applies: double on a spell attack's critical hit, unless its dice were already rolled as a critical's (`damage.crit`, 0.87.2: the Conditions Manager under PF2e's
    "double dice" rule); by degree for a basic save. */
export const spellMultiplier = (step, rec = {}) => step.mode === "missiles" || step.mode === "heal" ? (step.mode === "missiles" && rec.siphon ? 0.5 : 1) : (step.mode === "attack" ? (rec.attack?.degree === 3 ? 2 : 1) / (rec.damage?.crit ? 2 : 1) : (step.shares ?? SAVE_MULT)[rec.save?.degree] ?? 1) * (rec.siphon ? 0.5 : 1);   /* Shadow Siphon (0.36.0): half */
/** A spell's actions from PF2e's "time": "2", "1 to 3", "1 or 2", "free"; null for a reaction or anything longer than a turn. */
export function spellActions(time = "") {
  const t = String(time).trim().toLowerCase();
  if (t === "free") return { min: 0, max: 0 };
  const one = t.match(/^([1-3])$/); if (one) return { min: +one[1], max: +one[1] };
  const span = t.match(/^([1-3])\s*(?:to|or)\s*([1-3])$/); if (span) return { min: +span[1], max: +span[2] };
  return { min: null, max: null };
}
/** Actions an ability takes: its own count, 0 for a free action. */
export const abilityCost = ab => ab.kind === "free" ? 0 : Number.isInteger(ab.cost) && ab.cost > 0 ? ab.cost : 1;
const sizeRank = c => SIZES.indexOf(c);
/** Elemental Blast (0.46.0), checked: at one creature it fights, 1 action or 2 (the 2-action blast adds its Constitution modifier to the damage as a status
    bonus), melee (within reach) or ranged (within the blast's range), of an element it has. It needs its kinetic aura up: Channel Elements earlier in the
    plan, or already on. Kineticist rules: https://2e.aonprd.com/Actions.aspx?ID=2989 (Elemental Blast), https://2e.aonprd.com/Actions.aspx?ID=2988 */
function checkBlast(step, ab, t, { ctx, at, attacks, distanceTo, channeled, walled = () => false, wallWords = null }) {
  const no = reason => ({ ok: false, reason: `${at}: ${reason}` }), b = ab.blast;
  if (!t || t.ally) return no(`${ab.name} needs "target": a creature {they} {fights|fight}.`);
  if (!b.gate && !channeled?.has?.(b.gateEffect)) return no(`${ab.name} needs {their} kinetic aura up: put a Channel Elements step before it.`);
  const actions = step.actions ?? 1; if (actions !== 1 && actions !== 2) return no(`${ab.name} takes 1 or 2 actions ("actions": 1 or 2), not ${step.actions}.`);
  const cfg = (b.configs ?? []).find(c => !step.element || c.element === step.element); if (!cfg) return no(`{they} {has|have} no ${step.element} blast (${listWords((b.configs ?? []).map(c => c.element))}).`);
  const type = step.damageType && cfg.damageTypes.includes(step.damageType) ? step.damageType : cfg.damageTypes[0];
  const reach = b.reach ?? 5, d = distanceTo(t, reach), melee = step.melee ?? d <= reach;
  if (melee && d > reach) return no(`${t.name ?? step.target} is ${d} ft away, out of reach of a melee ${ab.name} (${reach} ft).`);
  if (!melee && cfg.range && distanceTo(t, null) > cfg.range) return no(`${t.name ?? step.target} is ${distanceTo(t, null)} ft away, beyond {their} ${cfg.element} blast's ${cfg.range} feet.`);
  if (walled(t)) return no(wallWords({ name: t.name ?? step.target }));   /* 0.55.0 (EB-9) */
  return { ok: true, cost: actions, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "blast", element: cfg.element, damageType: type, melee: !!melee, blastActions: actions, target: step.target, targetName: t.name ?? step.target, flat: t.flat ?? 0, attack: true, mapCounts: true, variant: Math.min(attacks, 2) } };
}
/** An ability with an area of its own (0.48.0): aimed as an area spell is ("at" a burst's corner within its range, "toward" for a cone or line, an
    emanation from itself), refused when it would catch an ally or itself unless "deliberate". A damaging basic save runs for real as a spell's does
    (mode "area"); any other is placed and its card is the GM's (mode "card"). */
function checkAreaAbility(step, ab, t, { ctx, at, attacks, distanceTo, here, elev }) {
  const no = reason => ({ ok: false, reason: `${at}: ${reason}` }), A = ab.areaAb, isAttack = (ab.traits ?? []).includes("attack");
  /* 0.67.0: a troop's attack takes 1 to 3 actions, and its damage goes by how many ("actions") */
  const most = A.byActions?.length ?? 0;
  if (most && step.actions == null) return no(`${ab.name} takes 1 to ${most} actions: say how many with "actions".`);
  if (most && !(step.actions >= 1 && step.actions <= most)) return no(`${ab.name} takes 1 to ${most} actions, not ${step.actions}.`);
  const r = ctx.areaOf({ area: A.area, spares: A.spares ?? null }, { at: step.at, toward: step.toward }, { square: here, size: ctx.me?.size ?? 1, elev }, t ? { square: t.square, size: t.size ?? 1 } : null);
  if (!r.ok) return no(`${ab.name}: ${r.reason}`);
  if (r.aim.type === "burst") {
    const c = r.aim.corner, n = ctx.me?.size ?? 1;
    if (A.range == null) { if (!(c[0] >= here[0] && c[0] <= here[0] + n && c[1] >= here[1] && c[1] <= here[1] + n)) return no(`${ab.name} gives no range, so {their} burst starts at a corner of {their} own space.`); }
    else { const d = Math.min(...[[c[0] - 1, c[1] - 1], [c[0], c[1] - 1], [c[0] - 1, c[1]], [c[0], c[1]]].map(q => distanceTo({ square: q, size: 1 }, null))); if (d > A.range) return no(`the corner [${c[0]}, ${c[1]}] is ${d} ft away, beyond ${ab.name}'s range (${A.range} ft).`); }
  }
  if (onlyFallen(ctx, r.known) && !r.known.includes(ctx.confused?.target) && (A.damaging || A.save)) return no(`${ab.name} there would catch only ${listWords(r.known)}, who ${r.known.length === 1 ? "is" : "are"} down. ${fallenWords(ctx)}`);
  if (isSpace(A.area) && !r.known.length && !r.allies.length) return no(`${ab.name} hurts only those in {their} own space, and nobody {they} {knows|know} of is there: move into a foe's space first.`);   /* 0.78.0 */
  if (r.allies.length && !step.deliberate) return no(`${ab.name} there would also catch ${listWords(r.allies.map(l => l === r.self ? "itself" : l))}. Aim it elsewhere, or add "deliberate": true if {they} {means|mean} to.`);
  const area = { type: r.aim.type, size: r.aim.size, aim: r.aim, catches: r.known, hits: r.ids, ...(step.deliberate ? { deliberate: true } : {}) };
  /* 0.73.0: a save that isn't basic, or with no damage, runs too: rolled or asked for each, its results applied by the Conditions Manager or left as one line */
  const mode = A.save && ctx.saveRows && A.later !== "only" ? "area" : "card", parts = mode === "area" ? saveParts(ab.reads?.() ?? null, { basic: !!A.save.basic, damaging: !!A.damaging, damages: A.damages ?? 1, lasting: !!A.lasting }) : {}; if (!ctx.cmPowers) delete parts.cm;
  return { ok: true, ...(most ? { cost: step.actions } : {}), step: { do: "ability", item: ab.id, itemName: ab.name, mode, area, save: A.save.stat, basic: !!A.save.basic, damaging: !!A.damaging, damageAt: most ? A.byActions[step.actions - 1] : A.damageAt ?? 0, ...parts, ...(A.later === "also" ? { later: true } : A.later === "only" ? { later: "only" } : {}),
    ...(t ? { target: step.target, targetName: t.name ?? step.target } : {}), ...(isAttack ? { attack: true, mapCounts: true, variant: Math.min(attacks, 2) } : {}) } };
}
/** 0.65.0 (the Darkmoon Vale game, item 4: Battle Medicine rolled with the wrong creature's Medicine, and no immunity): the Treat Wounds DC a healer
    picks, from its Medicine modifier and rank (1 trained to 4 legendary; Player Core: DC 15, or 20 for +10 HP at expert, 30 for +30 at master, 40 for
    +50 at legendary), the one with the most healing expected on a d20, the lower on a tie. Null when it isn't trained. */
export const MEDICINE_DCS = [{ dc: 15, bonus: 0, rank: 1 }, { dc: 20, bonus: 10, rank: 2 }, { dc: 30, bonus: 30, rank: 3 }, { dc: 40, bonus: 50, rank: 4 }];
export function medicineDc(mod, rank) {
  if (!Number.isFinite(mod) || !(rank >= 1)) return null;
  let best = null;
  for (const row of MEDICINE_DCS.filter(r => r.rank <= rank)) {
    let ev = 0;
    for (let d = 1; d <= 20; d++) { const deg = degreeOf(mod + d, row.dc, d); ev += deg === 3 ? 18 + row.bonus : deg === 2 ? 9 + row.bonus : deg === 0 ? -4.5 : 0; }
    if (!best || ev > best.ev + 1e-9) best = { dc: row.dc, bonus: row.bonus, ev };
  }
  return best && { dc: best.dc, bonus: best.bonus };
}
/** A check's degree of success (0 critical failure to 3 critical success): by 10 over or under the DC, a natural 20 one better, a natural 1 one worse. */
export function degreeOf(total, dc, die) {
  let deg = total >= dc + 10 ? 3 : total >= dc ? 2 : total <= dc - 10 ? 0 : 1;
  if (die === 20) deg++; else if (die === 1) deg--;
  return Math.max(0, Math.min(3, deg));
}
/** Treat Wounds' (and Battle Medicine's) result by degree: the healing formula, or the damage of a critical failure, or nothing. */
export const medicineResult = (degree, bonus = 0) => degree === 3 ? { heal: `4d8${bonus ? `+${bonus}` : ""}` } : degree === 2 ? { heal: `2d8${bonus ? `+${bonus}` : ""}` } : degree === 0 ? { hurt: "1d8" } : {};
/** Why a power can't be used at all just now, or null: its uses, its wait, and what it requires (0.75.0: shared with the parts of a power). t: the creature named. */
function abilityGate(ab, { ctx, last, facts = null, target = null }) {
  if (ab.usesLeft === 0) return `${ab.name} has no uses left.`;
  if (ab.rechargeRound) return ab.rechargeRound - (ctx.round ?? 0) > LONG_WAIT ? `${ab.name} can't be used again this fight.` : `${ab.name} can't be used again until round ${ab.rechargeRound}.`;   /* 0.47.1 (F10): a breath weapon's recharge */
  if (ab.waits && ab.usedNow) return `${ab.name} is in this plan already, and {they} can't use it again so soon.`;   /* 0.67.0: the wait starts at its first use */
  if (ab.followUp || !ab.needs) return null;
  /* 0.75.0: its Requirements line, as far as the module can read it (needs.mjs). What it can't is still the thinker's to meet */
  const t = target ? ctx.targets?.[target] ?? ctx.allies?.[target] ?? null : null;
  const why = needsUnmet(ab.needs, { ...facts?.(), target: t, last: last?.do === "strike" ? { ...last, living: !(ctx.targets?.[last.target]?.undead || ctx.targets?.[last.target]?.notLiving) } : last });
  return why ? `${ab.name} needs this: "${ab.needs.text}". But ${why}.` : null;
}
/** Why a step at someone who is down is turned down, with the others who are, so the next try doesn't name one of them. */
function fallenWords(ctx, but = null) {
  const T = ctx.targets ?? {}, more = Object.keys(T).filter(l => l !== but && T[l].fallen), far = Object.keys(T).some(l => T[l].unseen), up = Object.keys(T).filter(l => !T[l].fallen && !T[l].dead && !T[l].swallowed && !T[l].unseen);   /* unseen: never listed, or one gone from the list would tell of a death out of sight */
  return `{They} {leaves|leave} the fallen alone${more.length ? ` (${more.join(", ")} too)` : ""}: ${up.length ? `turn to someone else {they} {knows|know} of (${up.join(", ")}), or do something else.` : `${far ? "nobody {they} {sees|see} still stands" : "nobody {they} {knows|know} of still stands"}, so do something else: move, Seek, leave, or hand in one { "do": "none" } step.`}`;
}
/** Whether an area would catch only foes who are down (0.86.0): beside one who stands they may be caught, as the aims have always told. */
const onlyFallen = (ctx, known) => { const l = (known ?? []).filter(x => ctx.targets?.[x] && (ctx.targets[x].unseen || !ctx.targets[x].dead)); return l.length > 0 && l.every(x => !ctx.targets[x].unseen && ctx.targets[x].fallen); };
/** The rest a refusal must name (0.86.0): the others the same power can't work on either, so the next try doesn't run into them one by one. */
function alsoOff(ctx, but, off) {
  const more = Object.keys(ctx.targets ?? {}).filter(l => l !== but && (ctx.targets[l].unseen || !ctx.targets[l].dead) && off(l));
  return more.length ? ` Nor on ${more.join(", ")}.` : "";
}
/** One skill check against a few enemies at once (0.79.1: Goblin Song): "targets", or one "target". */
function checkContest(step, ab, { ctx, distanceTo, channeled, walled, wallWords, no }) {
  const C = ab.contest, list = [...new Set([...(step.targets ?? []), ...(step.target ? [step.target] : [])])], key = `contest:${ab.id}`;
  if (!list.length) return no(`${ab.name} needs "targets": the labels of up to ${C.count} creature${C.count === 1 ? "" : "s"} {they} {fights|fight}.`);
  if (list.length > C.count) return no(`${ab.name} takes at most ${C.count} creature${C.count === 1 ? "" : "s"}, not ${list.length}.`);
  if (channeled?.has?.(key)) return no(`${ab.name} is in this plan already: see how it lands before using it again.`);
  for (const l of list) {
    const t = ctx.targets[l]; if (!t) return no(ctx.allies?.[l] ? `"${l}" is on {their} side: ${ab.name} is for creatures {they} {fights|fight}.` : `{they} {doesn't|don't} know of "${l}".`);
    const name = t.name ?? l, off = ctx.contestOff?.(ab.id, l) ?? null;
    if (t.dead) return no(`${name} is dead, so ${ab.name} would be wasted.`);
    if (off) return no(`${off === "immune" ? `${name} is immune to ${ab.name} for now: leave them out.` : `${ab.name}'s full effect is on ${name} already: leave them out.`}${alsoOff(ctx, l, x => ctx.contestOff?.(ab.id, x))}`);
    const d = distanceTo(t, null); if (d > C.range) return no(`${name} is ${d} ft away, beyond ${ab.name}'s ${C.range} feet.`);
    if (walled(t)) return no(wallWords({ name }));
  }
  return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "contest", check: C.check, against: C.against, range: C.range, effects: C.effects, ...(C.immune ? { immune: true } : {}), targets: list, flats: Object.fromEntries(list.map(l => [l, ctx.targets[l].flat ?? 0]).filter(([, f]) => f)) }, gives: key };
}
/** Trip or Demoralize (0.79.1), from the creature's own skill. What it can't know (a foe who can't be frightened) isn't said here. */
function checkSkillMove(step, ab, t, { ctx, attacks, distanceTo, channeled, walled, wallWords, facts, no }) {
  const M = ab.skillMove, name = t?.name ?? step.target;
  if (!t) return no(`${ab.name} needs "target": a creature {they} {fights|fight}.`);
  if (!ctx.targets[step.target]) return no(`"${step.target}" is on {their} side: ${ab.name} is for creatures {they} {fights|fight}.`);
  if (t.dead) return no(`${name} is dead, so ${ab.name} would be wasted.`);
  const done = { do: "ability", item: ab.id, itemName: ab.name, mode: "check", check: M.slug, skill: true, target: step.target, targetName: name, flat: t.flat ?? 0 }, key = `${M.slug}:${step.target}`;
  if (M.slug === "demoralize") {
    if (channeled?.has?.(key) || ctx.awed?.(step.target)) return no(`{they} {has|have} tried to Demoralize ${name} already: it can't work on them again this fight.${alsoOff(ctx, step.target, l => ctx.awed?.(l) || channeled?.has?.(`demoralize:${l}`))}`);
    const d = distanceTo(t, null); if (d > M.range) return no(`${name} is ${d} ft away, beyond Demoralize's ${M.range} feet.`);
    return { ok: true, step: done, gives: key };
  }
  const now = facts?.(), ready = id => now?.strikes?.find(s => s.id === id)?.inHand !== false;
  if (M.slug === "feint") {   /* 0.81.0 */
    if (ctx.cantAttack) return no(ctx.cantAttack);
    if (channeled?.has?.(key)) return no(`{they} {feints|feint} at ${name} in this plan already: a second one adds nothing.`);
    const arms = (ctx.strikes ?? []).filter(s => !s.ranged && ready(s.id)), reach = Math.max(0, ...arms.map(s => s.reach ?? 5)); if (!arms.length) return no(`Feint needs a melee attack to follow it, and {they} {has|have} none ready.`);
    const d = distanceTo(t, reach); if (d > reach) return no(`${name} is ${d} ft away, beyond the reach of {their} melee attacks (${reach} ft).`);
    if (walled(t)) return no(wallWords({ name }));
    return { ok: true, step: done, gives: key };
  }
  /* 0.83.0: a reach of 0 is a reach (a Tiny creature in its foe's own space), and to Grapple one it already holds it needs no hand free (Player Core) */
  const hand = (now?.freeHands ?? 1) > 0 || (M.slug === "grapple" && !!t.held), far = [...(!M.tools ? M.toolReach == null ? [] : [M.toolReach] : M.tools.filter(w => ready(w.id)).map(w => w.reach)), ...(hand && M.hands ? [M.reach] : [])], reach = Math.max(0, ...far);
  if (!far.length) return no(`${ab.name} needs a free hand, or a weapon that ${M.slug === "trip" ? "trips" : `can ${ab.name}`} in hand.`);
  if (M.slug === "trip" && t.prone) return no(`${name} is prone already.`);
  if (M.slug === "grapple" && t.heldNew) return no(`{they} {has|have} hold of ${name} already, until the end of {their} next turn.`);
  const d = distanceTo(t, reach); if (d > reach) return no(`${name} is ${d} ft away, out of reach for ${ab.name}.`);
  if (walled(t)) return no(wallWords({ name }));
  if (sizeRank(t.cat) >= 0 && sizeRank(ctx.me?.cat) >= 0 && sizeRank(t.cat) > sizeRank(ctx.me.cat) + (M.sizes ?? 1)) return no(t.flat >= 11 ? `{they} can't ${ab.name} ${name}.` : `${name} is more than ${sizeWords(M.sizes)} larger than {them}, too big to ${ab.name}.`);
  return { ok: true, step: { ...done, attack: true, mapCounts: true, variant: Math.min(attacks, 2) } };
}
/** The check each of these rolls, for the step's line (0.79.1, 0.81.0). */
const SKILL_WORDS = { trip: "Athletics check against their Reflex", shove: "Athletics check against their Fortitude", grapple: "Athletics check against their Fortitude", demoralize: "Intimidation check against their Will", feint: "Deception check against their Perception" };
/** One ability step, checked. A follow-up (Grab, Knockdown, Push, Pull) runs for real; Grab can also keep hold of a creature it has grabbed or restrained
    ("hold", no check); any other ability is "card": its card goes to chat and the GM applies it. Requirements written in an ability's text can't be read,
    so the GM sees those on the card. */
function checkAbility(step, ab, { ctx, last, at, attacks, distanceTo, channeled = null, here = null, elev = 0, walled = () => false, wallWords = null, facts = null }) {
  const no = reason => ({ ok: false, reason: `${at}: ${reason}` });
  { const why = abilityGate(ab, { ctx, last, facts, target: step.target }); if (why) return no(why); }
  const traits = ab.traits ?? [];
  if (!ab.followUp) {
    if (ctx.cantAttack && traits.includes("attack")) return no(ctx.cantAttack);
    if (ctx.cantAttack && traits.includes("manipulate")) return no(`{they} {is|are} restrained, so {they} can't use ${ab.name} (a manipulate action).`);
    if (ctx.cantMove && traits.includes("move")) return no(ctx.cantMove);
    /* the target: a creature it perceives, or one of its allies or itself (0.30.0, B-5: the prompt says "a label", and an ability that helps its side,
       such as a rallying display, was refused as "it doesn't know of M2"); an ability with the attack trait is never aimed at its own side */
    const isAttack = traits.includes("attack");
    let t = null; if (step.target) { t = ctx.targets[step.target] ?? null;
      if (!t) { const mine = ctx.allies?.[step.target] ?? null; if (!mine) return no(`{they} {doesn't|don't} know of "${step.target}".`);
        if (isAttack) return no(`"${step.target}" is on {their} side: ${ab.name} is an attack, and needs a creature {they} {fights|fight}.`); t = mine; } }
    if (isAttack && t?.swallowed) return no(`${t.name ?? step.target} is inside {them}, swallowed, and {they} can't attack a creature {they} {has|have} swallowed.`);   /* 0.76.0 */
    if (ab.rend) return checkRend(step, ab, t, { ctx, last, no });
    if (ab.swallow) return checkSwallow(step, ab, t, { ctx, last, attacks, no });
    /* 0.46.0 (the live test: Elemental Blast, Channel Elements and Channeler's Stance were card only): a kineticist's Elemental Blast rolls like a Strike;
       an action with a self-effect (a stance, Channel Elements) puts its effect on, and one already on is refused (the kineticist re-entered Channeler's Stance);
       an action whose text gives one effect to a friend (Inspiring Display) puts that effect on the friend */
    if (ab.blast) return checkBlast(step, ab, t, { ctx, at, attacks, distanceTo, channeled, walled, wallWords });
    /* 0.48.0: Raise a Shield (F9 of the 2026-11-25 playtest), and an ability with an area of its own (a breath weapon, an impulse's cone) */
    /* 0.49.0 (cm-7): Retch (no target) and Escape (at the creature holding it), rolled for real; the Conditions Manager applies the result */
    if (ab.skillMove) return checkSkillMove(step, ab, t, { ctx, attacks, distanceTo, channeled, walled, wallWords, facts, no });
    if (ab.retch) {
      if (step.target) return no(`Retch doesn't target a creature, so leave "target" out.`);
      return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "retch" } };
    }
    if (ab.escape) {
      if (!t) return no(`Escape needs "target": the creature holding {them}.`);
      /* 0.49.0 review: at a creature it fights, and at one that holds it when the Conditions Manager knows who does */
      if (!ctx.targets[step.target]) return no(`"${step.target}" is on {their} side: Escape is an attack, at the creature holding {them}.`);
      const holders = Object.entries(ctx.targets).filter(([, x]) => x.holding).map(([k]) => k);
      if (holders.length && !t.holding) return no(`${step.target} isn't holding {them}: Escape from ${holders.join(" or ")}.`);
      if (walled(t)) return no(wallWords({ name: t.name ?? step.target }));   /* 0.55.0 (EB-9) */
      return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "escape", target: step.target, targetName: t.name ?? step.target, attack: true, mapCounts: true, variant: Math.min(attacks, 2) } };
    }
    /* 0.65.0 (the Darkmoon Vale game, item 4): Battle Medicine and a healing potion or elixir, run end to end for the creature that uses them */
    if (ab.medicine || ab.consumable) {
      const name = t ? t.name ?? step.target : null, reach = (ab.medicine ?? ab.consumable).reach ?? 5;
      if (!t || !t.ally) return no(`${ab.name} needs "target": {themself} or a friend within reach.`);
      if (t.dead) return no(`${name} is dead: healing won't bring them back.`);
      if (t.notLiving) return no(`${name} isn't living, so ${ab.name} can't heal them.`);
      if (t.unhurt) return no(`${name} isn't hurt, so ${ab.name} would be wasted.`);
      if (!t.self) { const d = distanceTo(t, reach); if (d > reach) return no(`${name} is ${d} ft away: ${ab.name} needs them within reach (${reach} ft).`); if (walled(t)) return no(wallWords({ name })); }
      if (ab.medicine) {
        /* 0.66.1 (EB-65): Battle Medicine works as Treat Wounds does, on a living creature only (an undead friend too is refused) */
        if (t.undead) return no(`${name} is undead, not living, so ${ab.name} can't heal them.`);
        if (!ab.medicine.toolkit) return no(`{they} {isn't|aren't} holding or wearing a healer's toolkit, which Battle Medicine needs.`);
        if (t.bmImmune) return no(`${t.self ? "{they} {is|are}" : `${name} is`} immune to {their} Battle Medicine for a day: it was used on ${t.self ? "{them}" : "them"} already.`);
        if (!ab.medicine.dc) return no(`{they} {isn't|aren't} trained in Medicine, which Battle Medicine needs.`);
        return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "medicine", target: step.target, targetName: name, dc: ab.medicine.dc, bonus: ab.medicine.bonus } };
      }
      /* review 5: sickened: "you can't willingly ingest anything, including elixirs and potions" */
      if (t.sickened) return no(`${t.self ? "{they} {is|are}" : `${name} is`} sickened, so ${t.self ? "{they} can't" : "they can't"} drink ${ab.name}: Retch first.`);
      if (t.undead && ab.consumable.vitality) return no(`${name} is undead: ${ab.name}'s vitality healing would hurt them.`);
      return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "drink", target: step.target, targetName: name, ...(ab.consumable.held ? {} : { draws: true }) } };
    }
    /* 0.65.0: an ability that heals only the one using it (No Retreat) heals for real; any requirement in its text is the thinker's to meet */
    if (ab.selfHeal) {
      if (step.target && !t?.self) return no(`${ab.name} heals only {them}, so leave "target" out.`);
      return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "selfheal", formula: ab.selfHeal.formula } };
    }
    if (ab.raiseShield) {
      if (step.target) return no(`${ab.name} doesn't target a creature, so leave "target" out.`);
      if (ab.raiseShield.raised || channeled?.has?.("raise-a-shield")) return no(`{their} shield is raised already, so raising it again would waste the action.`);
      return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "shield" }, gives: "raise-a-shield" };
    }
    if (ab.contest) return checkContest(step, ab, { ctx, distanceTo, channeled, walled, wallWords, no });
    if (ab.areaAb && placeable(ab.areaAb.area) && ctx.areaOf && here) return checkAreaAbility(step, ab, t, { ctx, at, attacks, distanceTo, here, elev });
    if (ab.selfEffect) {
      if (ab.selfBlocked) return no(`${ab.name}'s check critically failed earlier in this fight, so {they} can't use it again for 1 minute.`);   /* 0.50.0, review 8 */
      if (ab.selfOn || channeled?.has?.(ab.selfEffect)) return no(`${ab.name}'s effect (${ab.selfEffectName ?? ab.name}) is already on {them}${traits.includes("stance") ? ": {they} {is|are} in that stance" : ""}, so using it again would waste the action.`);
      return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "self", effect: ab.selfEffect, effectName: ab.selfEffectName ?? ab.name, ...(ab.selfCheck ? { selfCheck: ab.selfCheck } : {}), ...(isAttack ? { attack: true, mapCounts: true, variant: Math.min(attacks, 2) } : {}) }, gives: ab.selfEffect };
    }
    /* 0.47.0 (P-1): an action whose effect goes on itself and its friends nearby (Channeled Protection: "You and all adjacent allies") */
    if (ab.groupEffect && !isAttack && (ab.groupOn || channeled?.has?.(ab.groupEffect))) return no(`${ab.name}'s effect (${ab.groupEffectName ?? ab.name}) is already on {them}, so using it again would waste the action.`);   /* review 10 */
    if (ab.groupEffect && !isAttack && ab.groupIdle) return no(ab.groupIdle === "on" ? `Every friend ${ab.name} helps has its effect on already, so using it again would waste the action.` : `No friend here is one ${ab.name} helps, so it would do nothing.`);   /* 0.78.1 */
    if (ab.groupEffect && !isAttack) return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "group", effect: ab.groupEffect, effectName: ab.groupEffectName ?? ab.name, range: ab.groupRange ?? 5, ...(ab.groupOnly ? { only: ab.groupOnly } : {}) } };
    if (ab.allyEffect && t?.ally && !isAttack) {
      if (ab.allyEffectOthers && t.self) return no(`${ab.name} is for another creature, not the one using it.`);
      if (ab.allyEffectRange != null) { const d = distanceTo(t, null); if (d > ab.allyEffectRange) return no(`${t.name ?? step.target} is ${d} ft away, beyond ${ab.name}'s ${ab.allyEffectRange} feet.`); }
      return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "effect", effect: ab.allyEffect, effectName: ab.allyEffectName ?? ab.name, target: step.target, targetName: t.name ?? step.target } };
    }
    if (isAttack && t && walled(t)) return no(wallWords({ name: t.name ?? step.target }));   /* 0.55.0 (EB-9): an attack ability at one creature */
    /* 0.73.0: a power that asks one creature one save (Worry, Terrifying Croak) runs for real: its save rolled or asked, its damage by degree, its conditions
       the Conditions Manager's. A requirement the module can't read ("its last action was ...") keeps it a card, so it is never used against its own rules */
    const P = ab.savePower;
    if (P && (P.needs !== "other" || (P.asks && ab.needs?.sure)) && ctx.saveRows && !t?.ally) {
      if (!t) return no(`${ab.name} needs "target": the creature {they} {uses|use} it on.`);
      const name = t.name ?? step.target;
      const has = t.held || t.maybeHeld, soon = P.needs === "held" && !has && last?.grips === step.target;   /* the Grab just before it in this plan: looked at again before it is used */
      if (P.needs === "held" && !has && !soon) return no(`${ab.name} needs a creature {they} {has|have} grabbed or restrained, and {they} {has|have} no hold on ${name}.`);
      if (P.needs !== "held" && (P.range || P.reach)) { const far = P.reach ? ctx.reach ?? 5 : P.range, d = distanceTo(t, P.reach ? far : null); if (d > far) return no(`${name} is ${d} ft away, beyond ${ab.name}'s ${P.reach ? "reach" : "range"} (${far} ft).`); if (walled(t)) return no(wallWords({ name })); }
      const parts = saveParts(ab.reads?.() ?? null, { basic: P.save.basic, damaging: P.damaging, damages: P.damages, lasting: P.lasting }); if (!ctx.cmPowers) delete parts.cm;
      const rest = P.many ? Object.entries(ctx.targets ?? {}).filter(([l, x]) => l !== step.target && x.held).map(([l]) => l) : [];
      return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, ...(rest.length ? { rest } : {}), ...(P.needs === "held" ? { needsHold: true } : {}), mode: "save", save: P.save.stat, basic: P.save.basic, damaging: P.damaging, damageAt: P.damageAt, ...parts, target: step.target, targetName: name, flat: t.flat ?? 0, ...(isAttack ? { attack: true, mapCounts: true, variant: Math.min(attacks, 2) } : {}) } };
    }
    return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "card", ...(t ? { target: step.target, targetName: t.name ?? step.target, flat: t.flat ?? 0 } : {}), ...(isAttack ? { attack: true, mapCounts: ab.makes > 1 ? ab.makes : true, variant: Math.min(attacks, 2) } : ab.makes ? { mapCounts: ab.makes } : {}) } };   /* ab.makes: the Strikes its text has the GM roll (0.75.0) */
  }
  if (ctx.cantAttack) return no(ctx.cantAttack);
  const word = CHECK_WORD[ab.followUp], after = last?.do === "strike" && (last.effects ?? []).includes(ab.effect);
  const target = step.target ?? (after ? last.target : null);
  const straight = `${ab.name} has to come straight after a Strike that lists ${ab.name} and hits ({their} last action must be that Strike)${ab.followUp === "grapple" ? ", or keep hold of a creature {they} already {has|have} grabbed or restrained (give that creature as the target)" : ""}.`;
  if (!target) return no(straight);
  const t = ctx.targets[target]; if (!t) return no(`{they} {doesn't|don't} know of "${target}".`);
  const follow = after && last.target === target && last.hit !== false;
  /* 0.83.0: a Grab that costs an action, at one it holds by a Grab already, keeps the hold with no check even straight after a hit: a check could only lose it */
  if (!follow || (ab.followUp === "grapple" && t.held && !t.handHeld && ab.cost > 0)) {
    /* Grab's other use: keep hold of a creature it has grabbed or restrained, with no check (it lasts to the end of its next turn). `held` is true only for a
       grip this monster's own Grab made (the glue keeps them), so another creature's grip doesn't count and nothing is given away. */
    if (ab.followUp === "grapple" && t.held && !t.handHeld) {
      const reach = Math.max(0, ...(ctx.strikes ?? []).filter(s => !s.ranged && (s.effects ?? []).includes(ab.effect)).map(s => s.reach ?? 5));
      const d = distanceTo(t, reach); if (d > reach) return no(`${t.name ?? target} is ${d} ft away, out of reach to keep hold of.`);
      if (walled(t)) return no(wallWords({ name: t.name ?? target }));   /* 0.55.0 (EB-9) */
      return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "hold", target, targetName: t.name ?? target } };
    }
    if (after && last.target === target && last.hit === false) return no(`{their} Strike at ${t.name ?? target} didn't hit, so {they} can't use ${ab.name}.`);
    if (after && last.target !== target) return no(`${ab.name} goes at the creature {their} Strike just hit (${last.target}), not ${target}.`);
    return no(straight);
  }
  if (last.ranged) return no(`${ab.name} needs the creature within reach, and {their} last Strike was ranged.`);
  const d = distanceTo(t, last.reach ?? 5); if (d > (last.reach ?? 5)) return no(`${t.name ?? target} is ${d} ft away, out of reach for ${ab.name}.`);
  if (walled(t)) return no(wallWords({ name: t.name ?? target }));   /* 0.55.0 (EB-9) */
  if (sizeRank(t.cat) >= 0 && sizeRank(ctx.me?.cat) >= 0 && sizeRank(t.cat) > sizeRank(ctx.me.cat) + (ab.sizes ?? 1)) return no(t.flat >= 11 ? `{they} can't ${word} ${t.name ?? target}.` : `${t.name ?? target} is more than ${sizeWords(ab.sizes)} larger than {them}, too big to ${word}.`);   /* a hidden creature's size isn't the monster's to know */
  return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "check", check: ab.followUp, target, targetName: t.name ?? target, flat: t.flat ?? 0, attack: true, needsHit: last.hit == null, ...(step.miss ? { miss: step.miss } : {}) } };
}
/** A Rend step (0.76.0): after two of the Strikes it names, in a row, that hit one enemy. The Strike's damage again, as a hit's, with no roll to hit. */
function checkRend(step, ab, t, { ctx, last, no }) {
  const target = step.target ?? (last?.do === "strike" ? last.target : null), on = target ? ctx.targets?.[target] : null;
  if (!on || t?.ally) return no(`${ab.name} needs "target": the enemy {their} last two Strikes hit.`);
  const why = rendUnmet(ab.rend, { last, target, name: on.name ?? target, strikes: ctx.strikes ?? [] }); if (why) return no(`{they} can't use ${ab.name}: ${why}.`);
  const s = (ctx.strikes ?? []).find(x => x.id === last.item);
  return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "rend", strike: s.id, strikeName: s.name, target, targetName: on.name ?? target } };
}
/** Trample (0.76.0): { to, over } → the way from here through the space of each creature named, in that order, to `to`, at most twice its Speed, and who is
    trampled: everyone it knows of whose space that way enters, named or not. It goes round its own friends and round anyone too big. */
function checkTrample(step, ab, { ctx, last, at, here, elev, prone, tree, routes, facts }) {
  const no = reason => ({ ok: false, reason: `${at}: ${reason}` }), T = ab.trample, size = ctx.me?.size ?? 1;
  const gate = abilityGate(ab, { ctx, last, facts }); if (gate) return no(gate);
  if (ctx.cantMove) return no(ctx.cantMove);
  if (prone) return no(`{they} {is|are} prone, so {they} {has|have} to Stand first.`);
  if (tree || elev > 0) return no(`${ab.name} is run on the ground, and {they} {is|are} up off it.`);
  if (ctx.waterAt?.(here)) return no(`{they} {is|are} in deep water, where {they} can't run.`);
  if (!Array.isArray(step.to) || !ctx.route) return no(`${ab.name} needs "to": the square {they} {ends|end} on, and "over": the creatures to run over, in order.`);
  if (!(ctx.speed > 0)) return no(`{they} {has|have} no land Speed.`);
  const budget = ctx.speed * 2, s = (ctx.strikes ?? []).find(x => nameHolds(T.w, x.name)); if (!s) return no(`{they} {has|have} no ${T.w} Strike now.`);
  const over = [...new Set(step.over ?? [])], can = {};
  for (const [l, t] of Object.entries(ctx.targets ?? {})) if (!t.swallowed && !t.dead && sizeRank(t.cat) <= sizeRank(T.cat) && !((t.elev ?? 0) >= size * FT)) can[l] = { square: t.square, size: t.size ?? 1 };
  for (const l of over) { if (can[l]) continue; const t = ctx.targets?.[l];
    if (!t) return no(ctx.allies?.[l] ? `"${l}" is on {their} side, and ${ab.name} would hurt them.` : `{they} {doesn't|don't} know of "${l}".`);
    return no(t.swallowed ? `${t.name ?? l} is inside {them}.` : t.dead ? `${t.name ?? l} is dead.` : sizeRank(t.cat) > sizeRank(T.cat) ? (t.flat >= 11 ? `{they} can't run over ${t.name ?? l}.` : `${t.name ?? l} is too big to run over: ${T.size} at most.`) : `${t.name ?? l} is up in the air, out of the way.`); }
  /* leg by leg: into each one's space where that way is shortest, then on to the end */
  const legs = []; let from = here, cost = 0; const go = to => ctx.route(from, to, [...routes, ...legs], { kind: "trample", budget, tramples: T.cat });
  const reach = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
  for (const [n, l] of over.entries()) { const c = can[l]; if (legs.some(r => entered(r, size, { [l]: c }).length)) continue;
    const next = can[over[n + 1]]?.square ?? step.to; let best = null;
    for (let x = c.square[0] - size + 1; x < c.square[0] + c.size; x++) for (let y = c.square[1] - size + 1; y < c.square[1] + c.size; y++) { const r = go([x, y]); if (!r.ok) continue; const v = r.cost + reach([x, y], next) * FT; if (!best || v < best.v) best = { r, v }; }
    if (!best) return no(`{they} can't get into ${ctx.targets[l].name ?? l}'s space from there.`);
    legs.push(best.r.route); cost += best.r.cost; from = best.r.route.at(-1); }
  if (ctx.occupiedAt?.(step.to)) return no(`another creature is at [${step.to[0]}, ${step.to[1]}], so {they} can't end there: go on past those {they} {runs|run} over.`);
  if (!(from[0] === step.to[0] && from[1] === step.to[1])) { const r = go(step.to); if (!r.ok) return no(r.reason); legs.push(r.route); cost += r.cost; }
  if (cost > budget) return no(`that way to [${step.to[0]}, ${step.to[1]}] takes ${cost} ft, more than twice {their} Speed (${budget} ft).`);
  const route = legs.reduce((a, r) => a.length ? [...a, ...r.slice(1)] : [...r], []), tramples = entered(route, size, can);
  if (!tramples.length) return no(`that way enters nobody's space: name who to run over in "over", or Stride.`);
  return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "trample", from: [...here], to: [...step.to], over, route, cost, tramples, save: "reflex", basic: true, damaging: true, dc: T.dc, strike: s.id, strikeName: s.name } };
}
/** A Swallow Whole step (0.76.0): an Athletics check, with the attack penalty (it has the attack trait), against the Reflex DC of a creature it holds, no
    larger than the size its line gives; nothing more once it has swallowed one of that size. */
function checkSwallow(step, ab, t, { ctx, last, attacks, no }) {
  const S = ab.swallow; if (!t) return no(`${ab.name} needs "target": the creature {they} {holds|hold} in {their} jaws.`);
  const name = t.name ?? step.target, soon = last?.grips === step.target && !last.byHand;   /* a Grapple by hand puts nobody in its jaws */
  if (t.held && t.handHeld && !soon) return no(`${ab.name} needs the creature in {their} jaws, and {they} {holds|hold} ${name} by a Grapple, not with a bite.`);   /* 0.83.0 */
  if (!(t.held || t.maybeHeld || soon)) return no(`${ab.name} needs a creature {they} {has|have} grabbed or restrained in {their} jaws, and {they} {has|have} no hold on ${name}.`);
  if (sizeRank(t.cat) > sizeRank(S.cat)) return no(t.flat >= 11 ? `{they} can't swallow ${name}.` : `${name} is too big to swallow: ${S.size} at most.`);   /* a hidden creature's size isn't its to know */
  const full = Object.values(ctx.targets ?? {}).find(x => x.swallowed && sizeRank(x.cat) >= sizeRank(S.cat)); if (full || ctx.full) return no(`{they} {has|have} swallowed ${full?.name ?? "a creature"} already, and {they} {has|have} no room for another.`);
  return { ok: true, step: { do: "ability", item: ab.id, itemName: ab.name, mode: "swallow", target: step.target, targetName: name, rupture: S.rupture, flat: t.flat ?? 0, attack: true, mapCounts: true, variant: Math.min(attacks, 2), ...(t.held || t.maybeHeld ? {} : { needsHold: true }) } };
}
const TALK = ["say", "order"];
/** A free follow-up left out because its Strike missed (0.79.0): never done, so it is nobody's last action. */
export const leftOut = (step, rec) => step?.do === "ability" && !step.power && typeof rec?.dropped === "string";
/** Is step i a follow-up that costs nothing (Improved Grab and its kin) whose Strike, just made, missed? Then it is lost at no cost, and what is left of
    the plan needn't be thought of again (0.79.0). One that costs an action still asks: that action is free for something else. */
export function lostFollowUp(steps = [], log = {}, i = 0) {
  const s = steps?.[i]; if (s?.do !== "ability" || s.power || s.mode !== "check" || !s.needsHit || s.actions !== 0) return false;
  const b = lastDone(steps, log, i); return b?.step?.do === "strike" && b.step.target === s.target && ((b.rec.attack && b.rec.attack.degree < 2) || b.rec.flat?.ok === false);
}
/** The Strike to make instead of step i (0.81.0): a Grab or the like that costs an action, whose Strike just missed, when its plan said "miss": "strike" (that
    Strike once more, at the same creature). Null when it didn't, or the Strike hit: then the look asks again, as before. */
export function strikeAgain(steps = [], log = {}, i = 0) {
  const s = steps?.[i]; if (s?.miss !== "strike" || !(s.actions > 0) || !lostFollowUp([...steps.slice(0, i), { ...s, actions: 0 }], log, i)) return null;
  return { do: "strike", item: lastDone(steps, log, i).step.item, target: s.target, why: "the last one missed" };
}
/** The last thing it did that is an action, out of the thinker's list of what is done: a word or an order in between is none. */
export const acted = (done = []) => (done ?? []).findLast(d => !TALK.includes(d?.do)) ?? null;
/** The same among a plan's steps before step i, with its record; null when there is none (`lastAction` then looks at what was done before the plan). */
export function lastDone(steps = [], log = {}, i = 0) { const k = (steps ?? []).slice(0, i).findLastIndex((s, n) => !TALK.includes(s?.do) && !leftOut(s, log?.[n])); return k < 0 ? null : { step: steps[k], rec: log?.[k] ?? {} }; }
/** The action before the last one (0.76.0: a Rend needs two hits in a row), as `lastAction` reads them: among a plan's steps before step i, then in the
    thinker's list of what was done before the plan. */
export function doneBefore(steps = [], log = {}, i = 0, done = []) {
  const all = [...(done ?? []).filter(d => !TALK.includes(d?.do)).map(d => ({ done: d })), ...(steps ?? []).slice(0, i).map((step, k) => ({ step, rec: log?.[k] ?? {} })).filter(x => !TALK.includes(x.step?.do) && !leftOut(x.step, x.rec))];
  return all.at(-2) ?? null;
}
/** Its last action this turn before a plan, for an ability that needs it (Grab, Knockdown...): from the step just done with its record, or from the last
    entry of `done` (a re-planned turn). strikes: what checkPlan gets, for the Strike's effects and reach. */
export function lastAction({ step = null, rec = {}, done = null, strikes = [], before = null } = {}) {   /* before: the action ahead of it (`doneBefore`), kept as `prev` on a Strike */
  const prev = before ? lastAction({ ...before, strikes }) : null;
  const strike = (item, target, hit) => { const s = strikes.find(x => x.id === item); return { do: "strike", item, target, effects: s?.effects ?? [], reach: s?.reach ?? 5, ranged: !!s?.ranged, hit, ...(prev ? { prev } : {}) }; };
  if (step) return step.do !== "strike" ? { do: step.do } : strike(step.item, step.target, rec?.flat && !rec.flat.ok ? false : rec?.attack ? rec.attack.degree >= 2 : null);
  if (done) return done.do !== "strike" ? { do: done.do } : strike(done.item, done.target, ["hit", "critical hit"].includes(done.result) ? true : ["miss", "critical miss", "flat check failed"].includes(done.result) ? false : null);
  return null;
}
/** Whether any of these requests (this creature's, this round) has started a Fly step: the Fly that keeps it aloft is spent (0.51.2, dl-5). */
export const flownThisRound = reqs => reqs.some(r => (r?.steps ?? []).some((s, k) => s?.do === "fly" && (r.log?.[k]?.started || r.log?.[k]?.moved)));
/** Whether a ticked monster falls when its turn has ended (Rules ID 2344: airborne at the end of its turn with no Fly action this round). Only after a
    turn the module ran to the end itself ("done"): one the GM played, stopped, held or ended by hand is hers, since she may have flown it by hand.
    Never after a Delay (its turn hasn't ended), a fall already made, or a turn change backwards. A dead flier's body drops with no roll. Pure.
    requests: this creature's requests this round; height: its elevation; flies: it has a fly Speed (anything else up high stands on something);
    forward: the turn moved on, not back; clinging: it is up a tree it climbed. Returns "fall", "drop" (dead) or null. */
export function shouldFall({ requests = [], height = 0, flies = false, dead = false, forward = true, clinging = false } = {}) {
  if (!(height > 0) || !flies || !forward || !requests.length) return null;
  if (clinging && !dead) return null;   /* up a tree it climbed, it holds on: a flier there isn't airborne (0.15.0); a dead one's body still drops */
  if (requests.some(r => r.fell)) return null;
  requests = sinceDelay(requests); if (!requests) return null;
  if (dead) return "drop";
  if (!requests.every(r => r.state === "done")) return null;
  if (requests.some(r => (r.steps ?? []).some((s, k) => s?.do === "fly" && (r.log?.[k]?.started || r.log?.[k]?.moved)))) return null;
  return "fall";
}
/* The requests of the turn that just ended (in time order): none when that turn was ended by a Delay (it hasn't really ended), and only those after
   the Delay when the monster came back from one in the same round (0.33.1, review: the delayed request stopped the fall and the sink note for the
   returned turn too). */
const delayedReq = r => r.delayed || (r.steps ?? []).some((s, k) => s?.do === "delay" && (r.log?.[k]?.ended || r.log?.[k]?.moved));
function sinceDelay(requests) {
  const last = requests.findLastIndex(delayedReq); if (last < 0) return requests;
  const after = requests.slice(last + 1); return after.length ? after : null;
}
/** Whether a ticked monster that ended its turn in deep water needs the GM's sink-or-drift note (Player Core Swim, Actions ID 2381: ending a turn in water
    without having succeeded at a Swim action that turn, it sinks 10 ft or the current moves it, as the GM decides; not when its last action was
    entering the water, which only a successful Swim can do here). Surface only for now (Rhea, 2026-11-08), so the module moves nothing: it tells the
    GM. The same guards as the fall: only a turn the module ran to the end, never after a Delay, a note already made, or a turn change backwards; a
    dead one needs no note. requests: this creature's requests this round; wet: it is in deep water now. A Swim counts when its log says `swum`
    (it moved, or trod water, on an automatic or rolled success). Returns "sink" or null. Pure. */
export function shouldSink({ requests = [], wet = false, dead = false, forward = true } = {}) {
  if (!wet || dead || !forward || !requests.length) return null;
  if (requests.some(r => r.sank)) return null;
  requests = sinceDelay(requests); if (!requests) return null;
  if (!requests.every(r => r.state === "done")) return null;
  if (requests.some(r => (r.steps ?? []).some((s, k) => s?.do === "swim" && r.log?.[k]?.swum))) return null;
  /* "if your last action was entering the water": a Fly that landed it there (the last step it began this round) */
  const begun = requests.flatMap(r => (r.steps ?? []).map((s, k) => ({ s, rec: r.log?.[k] })).filter(x => x.rec?.started || x.rec?.moved));
  if (begun.at(-1)?.s?.do === "fly") return null;
  return "sink";
}
/** Whether the turn moved on from `prev` to `now` ({ round, turn }), rather than back (the GM stepping the tracker backwards). */
export const movedOn = (prev = {}, now = {}) => (now.round ?? 0) > (prev.round ?? 0) || ((now.round ?? 0) === (prev.round ?? 0) && (now.turn ?? 0) > (prev.turn ?? 0)
  && !(prev.combatantId && now.combatantId && prev.combatantId === now.combatantId));   /* 0.58.0 (EB-54): the same creature with its index shifted hasn't moved on */
/** Whether a step moves the monster across the map (a Stride, Step or Crawl). */
export const isMove = s => MOVES.includes(s?.do);
/** Could this turn's plan set off a reaction with this trigger (0.33.2, Rhea's pick from the live test)? The card's "Not asked by the module" line named
    a character's Counterspell on every monster turn, though none cast. Read from the trigger's words: a spell trigger needs a spell step, an attack or damage one
    an attack, a move one a move, a manipulate or concentrate one such an action, a spoken one speech. A trigger none of these words fit is always shown. */
const SET_OFF = [
  [/\bspells?\b/, s => s.do === "spell"],
  [/\b(strikes?|attacks?|attacked|hits?|damage|damaged|critical)\b/, s => ["strike", "ability", "spell"].includes(s.do)],
  [/\b(moves?|moving|leaves?|enters?|stride|steps?|approaches|flies|swims|climbs|burrows)\b/, s => isMove(s) || ["fly", "swim", "climb", "burrow", "flee", "sneak", "stand", "drop-prone", "crawl", "step"].includes(s.do)],
  [/\b(manipulate|concentrate|interacts?)\b/, s => ["interact", "draw", "spell", "ability", "command-animal", "point-out", "release", "seek"].includes(s.do)],   /* 0.58.0 (EB-54): Hide (secret) and Sneak (move, secret) are neither */
  [/\b(speaks?|says?|auditory|linguistic)\b/, s => ["say", "order"].includes(s.do)]];
export function couldSetOff(trigger, steps = []) {
  const words = String(trigger ?? "").toLowerCase(), hit = SET_OFF.filter(([re]) => re.test(words));
  if (!hit.length) return true;
  return hit.some(([, fits]) => (steps ?? []).some(s => s && fits(s)));
}
/** One id per Strike. A thrown dagger shares its slug with the melee one, and a plan has to be able to say which. strikes: [{ slug, ranged }]. */
export function strikeIds(strikes) {
  const seen = new Map();
  return strikes.map(s => { const n = (seen.get(s.slug) ?? 0) + 1; seen.set(s.slug, n); return n === 1 ? s.slug : s.ranged ? `${s.slug}-ranged${n > 2 ? `-${n}` : ""}` : `${s.slug}-${n}`; });
}
/** What resolved steps used of the turn: actions, and attacks for the multiple attack penalty. */
export function spentBy(steps = [], log = null) {   /* log: the request's; a power's Strike that was dropped made no attack (0.75.0) */
  let actions = 0, attacks = 0; for (const [k, s] of steps.entries()) { actions += s.power ? s.actions ?? 0 : s.do === "ability" || s.do === "spell" ? (s.actions ?? 1) : COSTS[s.do] ?? 0; if ((s.do === "strike" || s.mapCounts) && !(s.power && log?.[k]?.dropped)) attacks += Number(s.mapCounts) || 1; } return { actions, attacks };
}
export const OUTCOMES = ["critical miss", "miss", "hit", "critical hit"];
export const CHECK_OUTCOMES = ["critical failure", "failure", "success", "critical success"];
/** A finished step as the monster saw it, for the next plan: labels and ids only, and the result shown in chat. */
export function doneStep(step, rec = {}, forms = IT) {
  /* the words are the monster's own pronoun (forms: pronoun.mjs), for the thinker and the GM alike */
  const d = doneStepIt(step, rec); return d && typeof d === "object" ? Object.fromEntries(Object.entries(d).map(([k, v]) => [k, k === "result" && typeof v === "string" ? pro(v, forms) : v])) : d;
}
function doneStepIt(step, rec = {}) {
  if (step.power) { const { power, ...rest } = step; return { ...(rec.dropped ? { do: step.do, ...(step.target ? { target: step.target } : {}), result: "not done: it no longer worked, and the action is spent" } : doneStepIt(rest, rec)), of: power.of }; }   /* 0.75.0: a part of a power */
  if (leftOut(step, rec)) return { do: "ability", item: step.item, result: "not done: the Strike before it missed" };
  /* Hide and Sneak are secret rolls (Rhea, 2026-11-07, B): the thinker learns what it did, never whether it worked */
  if (step.do === "hide") return { do: "hide", result: rec.applied ? "hid (whether it worked is secret)" : rec.gm ? "card posted for the GM to apply" : "unknown" };
  if (step.do === "seek") return { do: "seek", aim: step.aim, result: rec.applied ? "searched: what {they} {perceives|perceive} now shows what {they} found" : rec.gm ? "card posted for the GM to apply" : "unknown" };
  if (step.do === "sneak") { const got = rec.moved?.to; return { do: "sneak", to: step.to, result: `${!got ? "unknown" : same(got, step.to) ? "arrived" : `stopped at [${got[0]}, ${got[1]}]`}${rec.applied ? " (whether {they} stayed unseen is secret)" : rec.gm ? "; card posted for the GM to apply" : ""}` }; }
  if (step.do === "swim") { const got = rec.moved?.to; return { do: "swim", to: step.to, result: rec.swim && rec.swim.degree < 2 ? `no progress ({they} failed {their} Athletics check to Swim${rec.swim.degree === 0 ? " badly" : ""})` : !got && !rec.swum ? "unknown" : !got || same(got, step.to) ? (same(step.from ?? step.to, step.to) ? "trod water" : "arrived") : `stopped at [${got[0]}, ${got[1]}]` }; }
  if (step.do === "fly") { const got = rec.moved?.to, at = rec.moved?.elev; return { do: "fly", to: step.to, height: step.height, result: !got ? "unknown" : same(got, step.to) && (at == null || at === step.height) ? "arrived" : `stopped at [${got[0]}, ${got[1]}]${at != null ? `, ${at} ft up` : ""}` }; }
  if (step.do === "burrow") { const got = rec.moved?.to, b = rec.moved?.below; return { do: "burrow", to: step.to, ...(step.below ? {} : { up: true }), result: !got ? "unknown" : same(got, step.to) && (b == null || b === step.below) ? (step.below ? "arrived, below ground" : "arrived, at the surface") : `stopped at [${got[0]}, ${got[1]}]${b == null ? "" : b ? ", below ground" : ", at the surface"}` }; }
  if (isMove(step)) { const got = rec.moved?.to; return { do: step.do, to: step.to, ...(step.fromStride ? { fromStride: true } : {}), result: !got ? "unknown" : same(got, step.to) ? (step.do === "flee" ? "reached the map's edge" : step.wanted ? `arrived, one square short of [${step.wanted[0]}, ${step.wanted[1]}]: that was further than {their} Speed` : "arrived") : `stopped at [${got[0]}, ${got[1]}]` }; }
  if (Object.hasOwn(POSTURES, step.do)) return { do: step.do, result: rec.changed || rec.stood ? (step.do === "stand" ? "stood" : "dropped") : "unknown" };
  if (step.do === "take-cover") return { do: "take-cover", result: rec.covered ? "took cover" : "unknown" };
  if (step.do === "climb") return { do: "climb", height: step.height, result: climbResultIt(step, rec) };
  if (step.do === "draw") return { do: "draw", item: step.itemName ?? step.item, result: rec.flat && !rec.flat.ok ? "flat check failed" : rec.drawn ? "drew it" : "unknown" };
  if (step.do === "release") return { do: "release", item: step.itemName ?? step.item, result: rec.flat && !rec.flat.ok ? "flat check failed" : rec.dropped ? "dropped it" : "unknown" };
  if (step.do === "order") return { do: "order", order: step.words, result: rec.given ? `given${Array.isArray(rec.heard) ? `: ${rec.heard.length ? `${rec.heard.length} of {their} band heard it` : "nobody heard it"}` : ""}` : rec.skipped ? `not given (${rec.skipped})` : "unknown" };
  if (step.do === "say") return { do: "say", intent: step.intent, result: rec.said ? (step.intent === "yield" ? "yielded: {they} {stands|stand} down" : "said") : rec.skipped ? `not said (${rec.skipped})` : "unknown" };
  if (step.do === "command-animal") { const c = rec.check; return { do: "command-animal", target: step.target, command: step.words, result: rec.skipped ? `not given (${rec.skipped})` : rec.flat && !rec.flat.ok ? "flat check failed (deafened): the command is lost" : c ? `${CHECK_OUTCOMES[c.degree] ?? "unknown"}: ${c.degree >= 2 ? "it will do as told on its next turn" : c.degree === 1 ? "it does nothing on its next turn" : "it does something else on its next turn"}` : "unknown" }; }
  if (step.do === "point-out") return { do: "point-out", target: step.target, result: rec.flat && !rec.flat.ok ? "flat check failed" : pointResult(rec) };
  if (step.do === "interact") return { do: "interact", what: step.what, result: rec.flat && !rec.flat.ok ? "flat check failed" : rec.opened ? "opened the door" : rec.reloaded ? "reloaded" : rec.posted ? "card posted for the GM to apply" : "unknown" };
  if (step.do === "delay") return { do: "delay", after: step.after, result: rec.moved ? "delayed: {their} turn comes back after that creature's" : rec.ended ? "turn ended; {their} place in the order may not have moved" : "unknown" };
  if (step.do === "ability" && (step.area?.aim || step.mode === "save" || Object.values(rec.own ?? {}).some(o => o.ok === false))) return { do: "ability", item: step.item, result: spellResult(step, rec) };   /* 0.48.0: as an area spell's */
  if (step.do === "ability" && (step.mode === "retch" || step.mode === "escape")) return { do: "ability", item: step.item, ...(step.target ? { target: step.target } : {}), result: rec.rolled ? CHECK_OUTCOMES[rec.rolled.degree] ?? "rolled" : "unknown" };
  if (step.do === "ability" && step.mode === "contest") return { do: "ability", item: step.item, targets: step.targets, result: rec.sung ? contestWords(rec.sung) : "unknown" };   /* 0.79.1 */
  if (step.do === "ability" && step.mode === "medicine") return { do: "ability", item: step.item, target: step.target, result: rec.rolled ? `${CHECK_OUTCOMES[rec.rolled.degree] ?? "rolled"}${rec.amount ? `: ${rec.amount} HP ${rec.hurt ? "of damage" : "healed"}` : ""}` : "unknown" };   /* 0.65.0 */
  if (step.do === "ability" && step.mode === "selfheal") return { do: "ability", item: step.item, result: rec.healed === true ? `${rec.amount ?? 0} HP regained` : rec.healed === "gm" ? `${rec.amount ?? 0} HP rolled for the GM to apply` : "unknown" };   /* 0.65.0 */
  if (step.do === "ability" && step.mode === "drink") return { do: "ability", item: step.item, target: step.target, result: rec.applied ? `${rec.amount ?? 0} HP healed` : rec.rolled ? `healing rolled (${rec.amount ?? "?"}) for the GM to apply` : "unknown" };   /* 0.65.0 */
  if (step.do === "ability" && step.mode === "rend") return { do: "ability", item: step.item, target: step.target, result: rec.attack ? "dealt the damage again" : "unknown" };   /* 0.76.0 */
  if (step.do === "ability" && step.mode === "trample") return { do: "ability", item: step.item, to: rec.moved?.to ?? step.to, result: rec.cast || !rec.moved ? spellResult(step, rec) : "moved; it entered nobody's space" };
  if (step.do === "ability" && step.mode === "swallow" && rec.check) return { do: "ability", item: step.item, target: step.target, result: rec.check.degree >= 2 ? "swallowed" : "failed: not swallowed, still held" };
  if (step.do === "ability" && step.mode === "shield") return { do: "ability", item: step.item, result: rec.raised ? "shield raised" : rec.raiseFailed ? "the shield didn't go up" : "unknown" };
  if (step.do === "ability") return { do: "ability", item: step.item, ...(step.target ? { target: step.target } : {}), result: rec.flat && !rec.flat.ok ? "flat check failed" : rec.check ? CHECK_OUTCOMES[rec.check.degree] ?? "unknown" : step.mode === "blast" ? (rec.attack ? OUTCOMES[rec.attack.degree] ?? "unknown" : "unknown") : step.mode === "group" ? (rec.effected ? `${step.effectName ?? "its effect"} is on ${(rec.effectOn ?? []).join(", ") || "nobody"}` : "unknown") : step.mode === "self" && rec.selfChecked && !(rec.selfChecked.degree >= 2) ? (rec.selfChecked.degree == null ? "check left to the GM" : `its check ${rec.selfChecked.degree === 0 ? "critically failed: no stance, and not again for 1 minute" : "failed: no stance"}`) : step.mode === "self" || step.mode === "effect" ? (rec.effected ? `${step.effectName ?? "its effect"} is on${step.mode === "effect" ? ` ${step.target}` : ""}` : "unknown") : rec.posted ? (step.mode === "hold" ? "kept hold" : "card posted for the GM to apply") : "unknown" };
  if (step.do === "sustain") return { do: "sustain", item: step.item, result: rec.posted ? "sustained" : "unknown" };
  if (step.do === "spell") return { do: "spell", item: step.item, rank: step.rank, ...(step.sustain ? { sustain: true } : {}), ...(step.target ? { target: step.target } : {}), result: spellResult(step, rec) };
  if (step.do !== "strike") return { do: step.do };
  return { do: "strike", item: step.item, target: step.target, result: rec.flat && !rec.flat.ok ? "flat check failed" : rec.attack ? OUTCOMES[rec.attack.degree] ?? "unknown" : "unknown" };
}

/** How a spell step came out, in words the thinker and the GM read. */
function spellResult(step, rec = {}) {
  const cost = Object.entries(rec.own ?? {}).find(([, o]) => o.ok === false)?.[0]; if (cost) return step.do === "ability" ? `lost before it was used: failed the flat check for being ${cost}` : `lost before it was cast: failed the flat check for being ${cost}`;   /* its own condition cost it the spell (0.70.0) */
  if (!rec.cast) return "unknown";
  if (rec.flat && !rec.flat.ok) return "flat check failed";
  if (step.mode === "card" || rec.noRows) return "card posted for the GM to apply";
  if (step.mode === "area" && rec.mends?.length && rec.results === "") return rec.mended && Object.keys(rec.mended).length ? "cast; it healed those of its kind there" : "cast; the healing is yours to apply from its card";
  if (step.mode === "area" || step.mode === "trample") return rec.results != null || (rec.rows && !rec.rows.length) ? (rec.results ? `saves: ${rec.results}` : "cast; no one {they} {knows|know} of was in the area") : "waiting for saves";
  if (step.mode === "attack") return rec.attack ? OUTCOMES[rec.attack.degree] ?? "unknown" : "unknown";
  if (step.mode === "missiles") return rec.applied ? `${step.missiles} missile${step.missiles === 1 ? "" : "s"} hit` : rec.damage ? `${step.missiles} missile${step.missiles === 1 ? "" : "s"} rolled` : "cast";
  if (step.mode === "heal") return rec.applied ? `healed ${rec.healed ?? "some"} HP` : rec.damage ? "healing rolled" : "cast";
  if (step.mode === "buff") return rec.effected ? (rec.effectOn?.length ? `${step.effectName ?? "its effect"} is on ${rec.effectOn.join(", ")}` : `${step.effectName ?? "its effect"}: nobody to put it on`) : "cast";
  return rec.save ? `target's save: ${CHECK_OUTCOMES[rec.save.degree] ?? "unknown"}` : "waiting for the save";
}

/* ---------- one action at a time: look again before each ---------- */
/* Rhea, 2026-11-06: the module carries a plan out one action at a time and looks again before each. If anything changed since the plan was made, the rest
   is dropped and the thinker is asked again with a fresh packet. The baseline is taken when the packet is, because that's what the plan was made from. */
export const MAX_REPLANS = 3;
/** What the rest of a turn rests on. me: { square, hp, actions, conditions }; others: { label: { square, state, down } }, only who it perceived when asked. */
export function situationOf({ me = {}, others = {} } = {}) {   /* down stays null when unknown (a hidden one): !!null read as "back up" (0.46.1, F17) */
  return { me: { square: me.square ?? null, hp: me.hp ?? 0, actions: me.actions ?? 0, conditions: [...new Set(me.conditions ?? [])].sort() },
    others: Object.fromEntries(Object.entries(others).map(([l, o]) => [l, { square: o.square ?? null, state: o.state, down: o.down == null ? null : !!o.down }])) };
}
/** What changed since the plan was made, as data. Its own Strikes hurting someone don't count; someone going down does. */
export function changesSince(was, now) {
  if (!was || !now) return [];
  const out = [];
  if (!same(was.me.square, now.me.square)) out.push({ who: "me", what: "moved" });
  if (was.me.hp !== now.me.hp) out.push({ who: "me", what: now.me.hp < was.me.hp ? "hurt" : "healed" });
  if (was.me.actions !== now.me.actions) out.push({ who: "me", what: "actions", now: now.me.actions });
  if (was.me.conditions.join() !== now.me.conditions.join()) out.push({ who: "me", what: "conditions", now: now.me.conditions });
  for (const [label, w] of Object.entries(was.others)) {
    const n = now.others[label];
    if (!n) { out.push({ who: label, what: "gone" }); continue; }
    if (w.down != null && n.down != null && w.down !== n.down) out.push({ who: label, what: n.down ? "down" : "up", ...(n.down && n.square ? { at: n.square } : {}) });   /* unknown (hidden) on either side: nothing to tell */
    if (w.state !== n.state) out.push({ who: label, what: "state", now: n.state, ...(SEEN_RANK[n.state] < SEEN_RANK[w.state] ? { easier: true } : {}) });
    if (!same(w.square, n.square)) out.push({ who: label, what: "moved" });
  }
  return out;
}
/** Of what changed, what the rest of the plan rests on (0.69.0, F10 of the dress rehearsal; Rhea's own list, 2026-11-06: a reaction against it, the
    target down, gone, no longer perceived or out of reach, its own conditions or actions, it or the target moved). A foe that went down, or is seen
    better or worse, and that no step still to come names changes nothing that is left, nor does a spell someone cast when no attack is left. Everything
    about the monster itself, everyone who moved, left or got up, a fallen friend and a heal still count. steps: the checked steps still to come.
    0.79.0: one that only became easier to see (heard round a corner, then seen after the monster's own Stride) spoils no plan made
    against it, unless a Seek is still to come: that action is free for something better now. */
export function mattersNow(changes = [], steps = []) {
  const left = JSON.stringify(steps ?? []), named = l => new RegExp(`\\b${l}\\b`).test(left), attacks = (steps ?? []).some(s => ["strike", "spell", "ability", "sustain", "command-animal"].includes(s?.do));
  const far = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
  const beside = at => Array.isArray(at) && (steps ?? []).some(s => Array.isArray(s?.to) && Math.max(Math.abs(s.to[0] - at[0]), Math.abs(s.to[1] - at[1])) <= 2
    && (!Array.isArray(s.from) || far(s.to, at) < far(s.from, at)));   /* a move still to come that goes up to it was made because of it; one that leaves it wasn't */
  return changes.filter(c => c.easier && !(steps ?? []).some(s => s?.do === "seek") ? false : c.what === "sawCast" ? attacks : ["down", "state"].includes(c.what) && /^E\d+$/.test(c.who) ? named(c.who) || beside(c.at) : true);
}
/** A change in plain words. Labels stay labels unless nameOf says otherwise, so the same words can go to the thinker; `self` is how the monster is named. */
const LABELS = l => l;   /* the thinker's words: labels stay labels */
export function describeChange(c, nameOf = LABELS, self = "It", forms = IT) {
  if (c.who === "plan") return String(c.reason ?? "").replace(/^Step \d+: /, "");
  if (c.who === "gm" && c.what === "notebook") return pro(`The GM changed what {they} {remembers|remember}${nameOf === LABELS ? ": read {their} notebook afresh" : ""}.`, forms);   /* her notebook edit (0.25.0) */
  if (c.what === "sawHeal" || c.what === "sawCast") { const w = String(nameOf(c.who) ?? c.who ?? "Someone"); return pro(`${w[0].toUpperCase()}${w.slice(1)} ${c.what === "sawHeal" ? "healed one of their own side" : "cast a spell"}: {their} notebook has it.`, forms); }   /* fight memory (0.25.0) */
  if (c.who === "gm") return `The GM asks for the rest of this turn: "${c.text ?? ""}"`;   /* the Change button's note (0.19.0), already in labels */
  /* the monster itself is written by its pronoun (0.30.1) unless the caller names it; another creature keeps "it", since its pronoun isn't known here */
  const me = c.who === "me", it = me && self === "It", f = me ? forms : IT;
  const who = me ? (it ? "{They}" : self) : nameOf(c.who) ?? c.who, its = me ? (it ? "{Their}" : `${self}'s`) : `${who}'s`, is = it ? "{is|are}" : "is", was = it ? "{was|were}" : "was";
  const say = text => pro(text, f);
  switch (c.what) {
    case "moved": return say(`${who} moved.`);
    case "stopped": return say(`${who} ${was} stopped at [${c.at?.[0]}, ${c.at?.[1]}], short of where {they} {was|were} going.`);
    case "extended": return say(`The map was extended to the ${c.side ?? "edge"}: there is more ground that way now, and ${it ? "{they} {keeps|keep} {their} turn" : `${who} keeps {their} turn`}.${nameOf === LABELS && (c.side === "north" || c.side === "west") ? " Every square's number shifted by the new strip, so read positions afresh from this packet." : ""}`);
    case "noClimb": return say(`${who} failed {their} Athletics check to Climb and made no progress${c.height ? ` (still ${c.height} ft up)` : " (still on the ground)"}.`);
    case "sought": return say(`${who} finished Seeking: what {they} {perceives|perceive} now shows what {they} found.`);
    case "free": return say(`${who} broke free of ${nameOf(c.from) ?? c.from ?? "what held {them}"}.`);   /* 0.79.0 */
    case "freeNot": return say(`${its} Escape${c.from ? ` from ${nameOf(c.from) ?? c.from}` : ""} succeeded, but something else still keeps {them} from moving.`);
    case "notFree": return say(`${who} tried to Escape${c.from ? ` from ${nameOf(c.from) ?? c.from}` : ""} and failed: {they} {is|are} still held.`);
    case "opened": return say(`${who} opened the door${nameOf === LABELS ? `: "ground.walls" shows it gone now` : ""}.`);
    case "stuck": return say(`${who} failed the flat check (grabbed), so the door is still shut.`);
    case "surfaced": return say(`${who} came up out of the ground: what {they} {perceives|perceive} now is what {they} {sees|see} at the surface.`);
    case "noHold": return say(`${who} {has|have} no hold on ${nameOf(c.target) ?? c.target}, so {they} couldn't use {their} ${c.item}; the action isn't spent.`);
    case "noShot": return say(`${who} couldn't shoot {their} ${c.item ?? "weapon"}${c.why ? ` (${c.why})` : ""}; ${c.spent ? "the action is spent ({their} flat check was rolled)" : "the action isn't spent"}.`);
    case "barrier": return `An earth barrier rose or fell on the map${nameOf === LABELS ? `: "barriers" in the packet shows the slabs standing now` : ""}.`;   /* 0.35.0 */
    case "hurt": return say(`${who} ${was} hurt.`);
    case "healed": return say(`${who} regained HP.`);
    case "actions": return say(`${its} actions this turn are now ${c.now}.`);
    case "conditions": return say(`${its} conditions are now ${c.now?.length ? c.now.join(", ") : "none"}.`);
    case "gone": return say(`${who} ${is} gone.`);
    case "down": return say(`${who} ${is} down.`);
    case "up": return say(`${who} ${is} back up.`);
    case "state": return say(`${who} ${is} now ${c.now}.`);
    default: return say(`${who} changed.`);
  }
}
/** A Glimpse of Redemption whose damage the module didn't get to do. g: { by, reaction, ally, resist, choice, guilt (Weight of Guilt) } */
export const glimpseLeftWords = g => `${g.by} used ${g.reaction ?? "Glimpse of Redemption"} for ${g.ally}, and the damage wasn't done here. ${g.choice === "refuse" ? "The monster refused" : "If the monster repents, there is no damage; if not"}: ${g.ally} has resistance ${g.resist ?? "2 + level"} to all of it, and the monster is Enfeebled 2${g.guilt ? " or Stupefied 2 (the champion's choice)" : ""} until the end of the monster's next turn.`;
export const describeChanges = (list = [], nameOf, self, forms) => list.map(c => describeChange(c, nameOf, self, forms)).join(" ");

/** The saves a turn waits on that are this user's to roll (0.69.0, F14 of the dress rehearsal): [{ key, request, step, token, message, stat, by }] from the
    fight's requests. mine(tokenId): is that creature this user's; up: { round, combatantId } now, so a turn that moved on asks nothing. */
export function savesWaiting(requests = {}, mine = () => false, up = null) {
  const out = [];
  for (const [id, r] of Object.entries(requests ?? {})) {
    if (!r || !["saves", "running"].includes(r.state) || (up && (r.round !== up.round || (r.reaction ? r.turnOf : r.combatantId) !== up.combatantId))) continue;
    const i = r.pos ?? 0, rec = r.log?.[i], step = r.steps?.[i], message = rec?.cast?.message; if (!message || !Array.isArray(rec.waiting)) continue;
    for (const token of rec.waiting) if (mine(token)) out.push({ key: `${id}.${i}.${token}`, request: id, step: i, token, message, by: step?.do === "spell" ? "spell" : "ability", waits: r.state === "saves" });
  }
  return out;
}

/* ---------- the Change button (Rhea, 2026-11-09: "Note and step edits") ---------- */
export const NOTE_MAX = 300, CHANGEABLE = ["ready", "held", "stopped"];
/** Why the GM can't change this turn's plan now, or null. r: a request. Only a plan that waits (ready, held, stopped), with steps left, and never with
    the next step begun (a reload or a stop part-way: what it did isn't known, so it can't be replaced). */
export function changeProblem(r, forms = IT) {
  if (!r) return "There's no turn to change.";
  if (r.state === "running") return pro("{They} {is|are} carrying out a step: press Hold first.", forms);
  if (!CHANGEABLE.includes(r.state) || !Array.isArray(r.steps) || !r.steps.length) return "There's no plan to change yet.";
  const pos = r.pos ?? 0;
  if (pos >= r.steps.length) return "Nothing is left of the plan.";
  if (Object.keys(r.log?.[pos] ?? {}).length) return `Step ${pos + 1} was begun, so it can't be changed: check it and play the rest yourself.`;
  if (r.go || r.ask || r.edit) return "A change or a press is already on its way.";
  return null;
}
/** Which parts of a plan step (as the thinker gave it) the GM can change: a creature ("target", or "after" for a Delay), a square ("to", "at" or
    "toward") and a height. Anything else (which Strike, which spell) is the thinker's: a note asks for that. */
export function editableParts(s) {
  const out = [];
  if (s?.target != null) out.push("target");
  if (s?.foe != null) out.push("foe");   /* the creature an animal is set on (0.30.0) */
  if (s?.do === "delay") out.push("after");
  if (s?.to != null) out.push("to");
  for (const k of ["at", "toward"]) if (s?.[k] != null) out.push(k);
  if (s?.do === "fly" || s?.do === "climb") out.push("height");
  return out;
}
/** The steps still to come with the GM's edits applied. raw: the plan's steps from the current one on; edits: one entry per step,
    { remove: true } or the parts changed ({ target: "E2" }, { to: [x, y] }, { height: 10 }). Only parts the step has are taken; a changed step's
    "why" says so, for the history. Pure: the result goes through the same check as any plan. */
export function applyEdits(raw = [], edits = []) {
  const out = [];
  raw.forEach((s, i) => {
    const e = edits[i] ?? {}; if (e.remove) return;
    const parts = editableParts(s), next = { ...s }; let changed = false;
    for (const k of parts) if (e[k] !== undefined && JSON.stringify(e[k]) !== JSON.stringify(s[k])) { next[k] = Array.isArray(e[k]) ? [...e[k]] : e[k]; changed = true; }
    if (changed) next.why = "changed by the GM"; if (changed && next.wanted && JSON.stringify(next.to) !== JSON.stringify(s.to)) delete next.wanted;
    out.push(next);
  });
  return out;
}
/** The GM's note in the thinker's words (the module's rule: no PC's name reaches the thinker). people: [{ names: [...], label }], label null for a
    creature (or a person) the monster doesn't perceive. Each whole-word name, case aside, the longest first ("Test Hero" before "Hero"), becomes its
    label. Returns { text, unknown, ambiguous }: `unknown`, names of creatures it doesn't perceive (left as typed: the card refuses to send, since
    even "someone" would tell it they exist); `ambiguous`, names that fit several creatures it perceives (two Goblin Warriors), also refused.
    max: how long the text may be (a note's 300 characters unless a caller with longer text says otherwise: monster minds, 0.24.0). */
export function noteForThinker(note, people = [], max = NOTE_MAX) {
  /* 0.55.0 (EBS-2, EBS-12): both sides go through one fold (accents, other spellings of a letter, odd and zero-width spaces, case), the match runs on
     the whole note before it is cut, and a digit next to a name no longer hides it */
  /* the note as it will be cut, run on to the end of the word at the cut, so a name across the cut is matched whole and one wholly past it isn't (review) */
  const all = String(note ?? ""); let end = Math.min(all.length, max); while (end < all.length && end < max * 2 && /[\p{L}\p{M}\p{N}\u00AD\u200B-\u200F\u2060\uFEFF]/u.test(all[end])) end++;
  const src = all.slice(0, end), unknown = [], ambiguous = [], byName = new Map();
  for (const p of people) for (const n of p.names ?? []) { const k = foldName(n); if ([...k].length < 2) continue;
    const e = byName.get(k) ?? { name: String(n).replace(/\s+/g, " ").trim(), labels: new Set(), hidden: false }; if (p.label) e.labels.add(p.label); else e.hidden = true; byName.set(k, e); }
  const { folded, at } = foldMap(src), names = [...byName.keys()].sort((a, b) => b.length - a.length);
  let text = src;
  if (names.length && folded) {
    const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), re = new RegExp(`(?<![\\p{L}])(${names.map(esc).join("|")})(?![\\p{L}])`, "gu"), parts = []; let last = 0;
    for (const m of folded.matchAll(re)) { const e = byName.get(m[0]); if (!e) continue;   /* a match the map can't find is left as typed, never a throw */
      const from = at[m.index], to = at[m.index + m[0].length], typed = src.slice(from, to); let out = typed;
      if (e.labels.size === 1 && !e.hidden) out = [...e.labels][0];
      else if (e.labels.size > 1 || (e.labels.size && e.hidden)) { if (!ambiguous.includes(e.name)) ambiguous.push(e.name); }
      else if (!unknown.includes(e.name)) unknown.push(e.name);
      parts.push(src.slice(last, from), out); last = to; }
    text = parts.join("") + src.slice(last);
  }
  /* white space folded, invisible characters dropped, then cut at a word's end */
  text = text.replace(INVISIBLE, "").replace(/\s+/g, " ").trim();
  if (text.length > max) { const cut = text.slice(0, max + 1), sp = cut.lastIndexOf(" "); text = (sp > max * .5 ? cut.slice(0, sp) : text.slice(0, max)).trim(); }
  return { text, unknown, ambiguous };
}
/** Characters that show nothing (zero-width spaces and joiners, a soft hyphen, a word joiner, a byte-order mark). */
const INVISIBLE = /[\u00AD\u180E\u200B-\u200F\u2060-\u2064\uFEFF]/g;
/** One letter as the name gate compares it (0.55.0, EBS-2): split into its base letter and marks (NFKD: "ë" is "e", the long s is "s"), marks
    dropped, lower case without a locale, a Greek final sigma as any sigma. */
const foldChar = c => c.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/ς/g, "σ").replace(/ı/g, "i").replace(/ß/g, "ss");
/** A name or a word as the name gate compares it: each letter folded, invisible characters dropped, any run of white space one space. Pure. */
export const foldName = s => foldMap(String(s ?? "").trim()).folded.trim();
/** The folded text and, for each of its characters, where it starts in the text as typed (one more at the end), so a match is put back in place. */
function foldMap(src) {
  let folded = ""; const at = [];
  for (let i = 0; i < src.length;) { const cp = src.codePointAt(i), ch = String.fromCodePoint(cp), w = ch.length;
    if (INVISIBLE.test(ch)) { INVISIBLE.lastIndex = 0; i += w; continue; } INVISIBLE.lastIndex = 0;
    const f = /\s/.test(ch) ? (folded.endsWith(" ") ? "" : " ") : foldChar(ch);
    for (let k = 0; k < f.length; k++) at.push(i); folded += f; i += w; }
  at.push(src.length);
  return { folded, at };
}
/** A short fingerprint of a request's plan from where it stands: a change made from one plan is refused on another (a new plan from Angel, another
    GM's change, a step done meanwhile). */
export function planPrint(r) {
  const s = JSON.stringify([r?.pos ?? 0, r?.plan?.steps ?? []]); let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
/** Names of a creature to match in a line besides its full name: each word of `min` letters or more (3 for a character, since 0.55.0 in both gates:
    EBS-2), brackets left out ("Valeros (Level 7)" gives "Valeros"), "the", "of" and the like never, so a first name or a surname alone is caught. */
const NAME_SMALL = new Set(["the", "and", "von", "van", "der", "del", "des", "for", "mac"]);
export const nameWords = (n, min = 3) => [...new Set(String(n ?? "").replace(/\([^)]*\)/g, " ").replace(INVISIBLE, "").split(/[^\p{L}\p{M}\p{N}]+/u).filter(w => [...foldName(w)].length >= min && !NAME_SMALL.has(foldName(w))))];

/** A Fly in plain words: across, up, down, a hover or a landing. */
function flyWords(s) {
  const across = s.from && !same(s.from, s.to), way = across ? headingOf(s.from, s.to) : "", h = s.height ?? 0, was = s.fromHeight ?? 0;
  const where = h ? `${h} ft up` : "on the ground";
  if (!across && h === was) return `Hovers ${where} (Fly 0 ft, so {they} {stays|stay} aloft).`;
  if (!across) return h > was ? `Flies up to ${h} ft (${s.cost ?? "?"} ft of movement).` : h ? `Flies down to ${h} ft (${s.cost ?? "?"} ft of movement).` : `Flies down and lands (${s.cost ?? "?"} ft of movement).`;
  return `Flies ${s.cost ?? "?"} ft${way ? ` ${way}` : ""}, to square ${s.to[0]}, ${s.to[1]}, ${h ? where : "landing there"}.`;
}
/** A Climb in plain words: up or down which tree, and how. */
function climbWords(s) {
  const up = s.height > (s.fromHeight ?? 0), how = s.climbSpeed ? " ({their} climb Speed: no check)" : ` (an Athletics check, DC ${s.dc ?? CLIMB_DC}; on a failure {they} {makes|make} no progress, and on a critical failure {they} {falls|fall})`;
  const where = s.height ? `to ${s.height} ft up` : "to the ground";
  return `Climbs ${up ? "up" : "down"} the tree at [${s.tree?.[0]}, ${s.tree?.[1]}] ${where}${how}.`;
}
/** How a Climb came out, for the next plan and the history. */
export const climbResult = (step, rec = {}, forms = IT) => pro(climbResultIt(step, rec), forms);
function climbResultIt(step, rec = {}) {
  if (rec.falling && !rec.fell) return `a critical failure: {they} began to fall from ${rec.falling.from} ft (not confirmed)`;
  if (rec.fell) return `fell ${rec.fell.from} ft${rec.fell.damage ? `, took ${rec.fell.damage} damage` : ""}${rec.fell.prone ? " and landed prone" : ""} (a critical failure)`;
  if (rec.climb && rec.climb.degree < 2) return "no progress ({they} failed {their} Athletics check to Climb)";
  if (rec.moved) return rec.moved.elev === step.height ? (step.height ? `arrived, ${step.height} ft up` : "back on the ground") : `stopped ${rec.moved.elev ?? "?"} ft up`;
  return "unknown";
}
/** What to do next with a Climb step, from its record and the height it is at now: "roll" (a check it hasn't made), "move", "next" (done, or no progress,
    or it fell), "ask" (a check or move begun with no record of how it ended: a reload), "arrived" (begun before a reload and already there). */
export function nextClimb(rec = {}, step = {}, elev = 0) {
  if (rec.falling && !rec.fell) return "ask";   /* a critical failure's fall began before a reload: the GM looks */
  if (rec.moved || rec.fell || (rec.climb && rec.climb.degree < 2)) return "next";
  if (rec.started) return elev === step.height ? "arrived" : "ask";
  if (step.dc && !rec.climb) return rec.climbStarted ? "ask" : "roll";
  return "move";
}
/** A request's plan with what each step was found to cost (the plan as written doesn't say it for a power, an ability or a spell), for its labels. */
export const costed = r => (r?.plan?.steps ?? r?.steps ?? []).map((s, i) => r?.steps?.[i]?.do === s?.do && r.steps[i].actions != null ? { ...s, actions: r.steps[i].actions } : s);
/** The plan card's label for each step, by what it costs (0.29.1, R-1; Rhea, 2026-11-12: "Free: / Action 1: / Action 2: / Action 3:" in place of
    1, 2, 3, 4): a free step "Free", a one-action step "Action n", a two- or three-action step "Actions n–m", counting on from the actions this turn
    already spent (a re-plan carries on the count); a monster's reaction "Reaction"; a step that does nothing, and a Delay (no action at all), have no label. */
export function stepLabels(steps = [], spent = 0, { reaction = false } = {}) {
  let n = Math.max(0, Number(spent) || 0);
  return steps.map(s => {
    if (reaction) return "Reaction";
    if (!s || s.do === "none" || s.do === "delay") return "";   /* Delay is no action at all (review 8) */
    if (s.power && !s.power.first) return "Same action";   /* 0.75.0: a later part of one power */
    const cost = s.power || s.do === "ability" || s.do === "spell" ? Math.max(0, Number(s.actions ?? 1) || 0) : COSTS[s.do] ?? 0;
    if (!cost) return "Free";
    const from = n + 1; n += cost;
    return cost === 1 ? `Action ${from}` : `Actions ${from}–${n}`;
  });
}
/* written with markers and given the monster's own pronoun on the way out (forms: pronoun.mjs `formsOf`; "it" when none is given) */
/** What a save does with its results, in words (0.73.0): the damage the module applies, the conditions the Conditions Manager puts on, what is left to the GM. */
const saveName = s => `${s.basic ? "basic " : ""}${s.save[0].toUpperCase() + s.save.slice(1)} save`;
const eachSaves = s => `Each rolls a ${saveName(s)}${rollsDamage(s) ? " and takes damage by degree" : ""}${s.cm ? `${rollsDamage(s) ? "; " : ", and "}the Conditions Manager applies ${rollsDamage(s) ? "the rest of " : ""}each result` : rollsDamage(s) ? "" : ", and you apply each result"}.`;
/** A resolved step in plain words, for the card. */
export const describeStep = (s, forms = IT) => pro(describeStepIt(s), forms);
function describeStepIt(s) {
  if (s.power) { const { power, ...rest } = s; return `${power.name}: ${describeStepIt(rest)}`; }   /* 0.75.0 */
  if (s.do === "none") return "Does nothing.";
  if (s.do === "fly") return flyWords(s);
  if (s.do === "swim") { const across = s.from && !same(s.from, s.to), way = across ? headingOf(s.from, s.to) : "", how = s.swimSpeed ? "" : s.dc ? ` (flowing water: an Athletics check, DC ${s.dc}; on a failure {they} {makes|make} no progress)` : " (calm water: an automatic critical success)";
    return across ? `Swims ${s.cost ?? "?"} ft${way ? ` ${way}` : ""}, to square ${s.to[0]}, ${s.to[1]}${s.out ? ", climbing out onto the bank" : ""}${how}.` : `Treads water where {they} {is|are} (Swim 0 ft, so {they} {doesn't|don't} sink)${how}.`; }
  if (s.do === "burrow") { const across = s.from && !same(s.from, s.to), way = across ? headingOf(s.from, s.to) : "";
    return `Burrows ${s.cost ?? "?"} ft${way ? ` ${way}` : ""}${across ? `, to square ${s.to[0]}, ${s.to[1]}` : ""}${s.fromBelow && !s.below ? ", coming up to the surface" : !s.fromBelow && s.below ? (across ? ", under the ground (hidden from everyone)" : ", down under the ground where {they} {stands|stand} (hidden from everyone)") : s.below ? ", under the ground" : ", dipping under and coming up"}.`; }
  if (s.do === "flee" && s.inPlace) return `Flees off the ${listWords(s.sides ?? [])} edge of the map from where {they} {stands|stand} (square ${s.to[0]}, ${s.to[1]}): you decide whether {they} {gets|get} away or the map grows.`;
  if (isMove(s)) { const way = s.from ? headingOf(s.from, s.to) : ""; return `${WORD[s.do]}s ${s.cost ?? "?"} ft${way ? ` ${way}` : ""}${s.ground != null && s.ground < (s.cost ?? 0) ? `, reduced to ${s.ground} ft by difficult terrain` : ""}, to square ${s.to[0]}, ${s.to[1]}${s.wanted ? ", one square short of where {they} wanted to be" : ""}${s.do === "sneak" ? " (a secret Stealth check; Visioner applies the result)" : s.do === "flee" ? ` at the ${listWords(s.sides ?? [])} edge of the map: you decide whether {they} {gets|get} away or the map grows` : ""}.`; }
  if (s.do === "hide") return `Hides (a secret Stealth check against each creature {they} {has|have} cover or concealment from; Visioner applies the result).`;
  if (s.do === "seek") return s.aim?.type === "burst" ? `Seeks in a ${s.aim.size}-foot burst from the corner [${s.aim.corner[0]}, ${s.aim.corner[1]}] (a secret Perception check; Visioner applies the result).` : `Seeks in a ${s.aim?.size ?? SEEK.cone}-foot cone toward square ${s.aim?.toward?.[0]}, ${s.aim?.toward?.[1]} (a secret Perception check; Visioner applies the result).`;
  if (s.do === "stand") return "Stands up.";
  if (s.do === "drop-prone") return "Drops prone.";
  if (s.do === "ability") {
    const flat = s.flat ? `, after a DC ${s.flat} flat check` : "";
    if (s.mode === "check" && s.skill) return `${s.itemName} at ${s.targetName}: one ${SKILL_WORDS[s.check]} DC${s.attack ? `, as attack ${(s.variant ?? 0) + 1}` : ""}${flat}; the module rolls it and applies the result.`;   /* 0.79.1 */
    if (s.mode === "check") return `${s.itemName} at ${s.targetName}: a ${CHECK_WORD[s.check]} check, no attack penalty${flat}${s.actions ? "" : " (free action)"}${s.miss === "strike" && s.actions ? "; if the Strike before it misses, that Strike once more instead" : ""}.`;
    if (s.mode === "save") return `${s.itemName} at ${s.targetName}: a ${saveName(s)}${flat}${rollsDamage(s) && !s.shares ? "" : s.cm ? ", then the Conditions Manager applies its result" : ", then you apply its effects"}.`;
    if (s.mode === "contest") return `${s.itemName} at ${listWords(s.targets)}: one ${s.check[0].toUpperCase()}${s.check.slice(1)} check against ${s.targets.length > 1 ? "each one's" : "their"} ${s.against[0].toUpperCase()}${s.against.slice(1)} DC; the module rolls it and puts its effect on.`;   /* 0.79.1 */
    if (s.mode === "hold") return `${s.itemName}: keeps hold of ${s.targetName}.`;
    if (s.mode === "trample") return `${s.itemName}: moves to square ${s.to[0]}, ${s.to[1]} (${s.cost} ft) through ${listWords(s.tramples ?? [])}, who ${(s.tramples ?? []).length === 1 ? "takes" : "each take"} ${s.strikeName} damage with a ${saveName(s)}.`;   /* 0.76.0 */
    if (s.mode === "rend") return `${s.itemName} at ${s.targetName}: ${s.strikeName}'s damage again, with no roll to hit.`;   /* 0.76.0 */
    if (s.mode === "swallow") return `${s.itemName} at ${s.targetName}: an Athletics check against {their2} Reflex DC${s.variant ? `, attack ${s.variant + 1}` : ""}${flat}; on a success ${s.targetName} is swallowed and takes the damage.`.replace("{their2}", "its target's");
    if (s.mode === "blast") return `${s.itemName} (${s.element}, ${s.blastActions ?? 1} action${(s.blastActions ?? 1) === 1 ? "" : "s"}, ${s.melee ? "melee" : "ranged"}) at ${s.targetName}${s.variant ? `, attack ${s.variant + 1}` : ""}${flat}.`;
    if (s.mode === "self") return `${s.itemName}: ${s.selfCheck ? `a ${s.selfCheck[0].toUpperCase()}${s.selfCheck.slice(1)} check, and on a success ` : ""}puts ${s.effectName ?? "its effect"} on {themself}.`;
    if (s.mode === "effect") return `${s.itemName}: puts ${s.effectName ?? "its effect"} on ${s.targetName}.`;
    if (s.mode === "group") return `${s.itemName}: puts ${s.effectName ?? "its effect"} on ${s.only ? rallyWords(s.only) : `{themself} and every friend within ${s.range ?? 5} feet`}.`;
    if (s.mode === "retch") return "Retches: a Fortitude save to lower {their} sickened.";
    if (s.mode === "escape") return `Tries to Escape ${s.targetName}${s.variant ? `, attack ${s.variant + 1}` : ""}.`;
    if (s.mode === "medicine") return `${s.itemName} on ${s.targetName}: a Medicine check against DC ${s.dc}${s.bonus ? ` (+${s.bonus} HP on a success)` : ""}; the module rolls it and the HP it gives back, and makes them immune to {their} Battle Medicine for a day.`;   /* 0.65.0 */
    if (s.mode === "selfheal") return `${s.itemName}: {they} {regains|regain} ${s.formula} HP; the module rolls it.`;   /* 0.65.0 */
    if (s.mode === "drink") return `${s.draws ? "Draws and uses" : "Uses"} ${s.itemName} on ${s.targetName}: the module rolls the healing.`;   /* 0.65.0 */
    if (s.mode === "shield") return "Raises {their} shield (its bonus to AC until {their} next turn, and Shield Block ready).";
    if (s.area?.aim) { const what = `${areaName(s.area)}${aimTextIt(s.area)}${s.area.catches?.length ? `, catching ${listWords(s.area.catches)}` : ""}${s.area.deliberate ? " ({their} allies on purpose)" : ""}`;
      return s.mode === "area" ? `${s.itemName}: ${what}. ${eachSaves(s)}` : `${s.itemName}: ${what}. ${isSpace(s.area) ? "Its" : "The area is placed; its"} card goes to chat for you to apply.`; }
    return `${s.itemName}${s.targetName ? ` at ${s.targetName}` : ""}${s.variant ? `, attack ${s.variant + 1}` : ""}: its card goes to chat for you to apply${s.flat ? ` (a DC ${s.flat} flat check if it targets)` : ""}.`;
  }
  if (s.do === "spell") {
    const head = s.sustain ? `Sustains ${s.itemName} (1 action)` : `Casts ${s.itemName} (rank ${s.rank}${s.actions !== 2 ? `, ${s.actions} action${s.actions === 1 ? "" : "s"}` : ""})`, flat = s.flat ? `, after a DC ${s.flat} flat check` : "";
    if (s.mode === "attack") return `${head} at ${s.targetName}: a spell attack${s.variant ? `, attack ${s.variant + 1}` : ""}${flat}.`;
    if (s.mode === "missiles") return `${head} at ${s.targetName}: ${s.missiles} missile${s.missiles === 1 ? "" : "s"}, which always hit${s.missiles === 1 ? "s" : ""}${flat}.`;
    if (s.mode === "heal") return `${head} on ${s.targetName}: the module rolls the healing${s.effect ? `, and ${s.effectName ?? "its effect"} goes on` : ""}.`;
    if (s.mode === "buff" && !s.area?.aim) return `${head}${s.targetName ? ` on ${s.targetName}` : ""}: ${s.effectName ?? "its effect"} goes on ${s.targetName ?? "{themself}"}.`;
    if (s.area?.aim) {
      if (s.mode === "buff") return `${head}: a ${s.area.size}-foot ${s.area.type}${aimTextIt(s.area)}: ${s.effectName ?? "its effect"} goes on {them} and every friend in it.`;
      if (s.mode === "area" && s.vital) return `${head}: a ${s.area.size}-foot ${s.area.type}${aimTextIt(s.area)}${s.area.catches?.length ? `, catching ${listWords(s.area.catches)}` : ""}${s.area.deliberate ? " ({their} allies on purpose)" : ""}. It heals every ${s.vital.mends} creature in it, friend or foe${s.vital.hurts ? ` and every ${s.vital.hurts} creature rolls a basic ${(s.save ?? "fortitude")[0].toUpperCase() + (s.save ?? "fortitude").slice(1)} save and takes damage by degree` : ""}.`;
      const what = `a ${s.area.size}-foot ${s.area.type}${aimTextIt(s.area)}${s.area.catches?.length ? `, catching ${listWords(s.area.catches)}` : ""}${s.area.deliberate ? " ({their} allies on purpose)" : ""}`;
      if (s.mode === "area") return `${head}: ${what}. ${eachSaves(s)}`;
      return `${head}: ${what}. The area is placed; its card goes to chat for you to apply.`;
    }
    if (s.mode === "save") return `${head} at ${s.targetName}: a ${saveName(s)}${flat}${rollsDamage(s) && !s.shares ? "" : s.cm ? ", then the Conditions Manager applies its result" : ", then you apply its effects"}.`;
    return `${head}${s.targetName ? `${s.area ? " aimed at" : " at"} ${s.targetName}` : ""}${flat}: its card goes to chat for you to apply${s.area ? ` (place its ${s.area.size}-foot ${s.area.type})` : ""}${s.attack ? `, as attack ${(s.variant ?? 0) + 1}` : ""}.`;
  }
  if (s.do === "sustain") return `Sustains ${s.itemName}.`;
  if (s.do === "take-cover") return s.why === "prone" ? "Takes Cover while prone." : s.why === "near" ? "Takes Cover by the wall or trunk next to {them}." : `Takes Cover behind {their} cover from ${s.from}.`;
  if (s.do === "climb") return climbWords(s);
  if (s.do === "draw") return `Draws {their} ${s.itemName ?? s.item}${s.flat ? ` (a DC ${s.flat} flat check first, as {they} {is|are} grabbed)` : ""}.`;
  if (s.do === "release") return `Releases {their} ${s.itemName ?? s.item}, which drops on {their} square${s.flat ? ` (a DC ${s.flat} flat check first, as {they} {is|are} grabbed)` : ""} (free action).`;
  if (s.do === "order") return `Orders {their} band: ${s.words}${s.order?.say ? `. {They} {says|say}: “${s.order.say}”` : ""} (free: speaking costs no action).`;
  if (s.do === "say") return s.intent === "yield" ? `Yields: {they} {stops|stop} fighting and {gives|give} {themself} up${s.say ? `, saying: “${s.say}”` : " (no words)"}. {Their} turn ends, and Accepted or Fight on is yours to press (free: speaking costs no action).` : `Says to the party (${s.intent === "bargain" ? "a bargain" : "a threat"}): “${s.say}” (free: speaking costs no action).`;
  if (s.do === "command-animal") return `Commands an animal: ${s.target}, ${s.words}${s.flat ? ` (deafened: a DC ${s.flat} flat check first)` : ""}. A Nature check against the animal's Will DC: on a success the animal must do that on its next turn; on a failure it does nothing; on a critical failure what it does is yours to choose.`;
  if (s.do === "point-out") return `Points out ${s.target} to {their} allies${s.flat ? ` (a DC ${s.flat} flat check first, as {they} {is|are} grabbed)` : ""}: those who see {them} point and understand {them} have ${s.target} hidden at its square; one that only sees the gesture rolls Perception against ${s.target}'s Stealth DC.`;
  if (s.do === "interact") return `Interacts: ${s.what}${s.flat ? ` (a DC ${s.flat} flat check first, as {they} {is|are} grabbed)` : ""}. ${s.reload ? "The module does this itself." : s.door ? "The module opens the door, and Angel is asked again." : "Its card goes to chat for you to apply."}`;
  if (s.do === "delay") return `Delays until after ${s.after}'s turn: {their} turn ends now, and {they} {comes|come} back into the order right after ${s.after} (free action).`;
  return `${s.itemName} at ${s.targetName}${s.variant ? `, attack ${s.variant + 1}` : ""}${s.flat ? `, after a DC ${s.flat} flat check` : ""}.`;
}
/** What to do next with an Interact step (0.12.0): the grabbed flat check first when the step has one, then its card; "gm" once the card is posted,
    "ask" when a stage began without a record of its result (a reload), "next" after a failed flat check (the action is spent on nothing). */
export function nextInteract(rec = {}, { flat = 0 } = {}) {
  if (flat) { if (!rec.flatStarted) return "flat"; if (!rec.flat) return "ask"; if (!rec.flat.ok) return "next"; }
  if (rec.posted) return "gm";
  return rec.started ? "ask" : "post";
}
/** What to do next with a Strike step, from what its record says already happened. Nothing is ever repeated: when the record can't tell
    whether something finished, the answer is "ask" and Rhea looks. */
export function nextAction(rec = {}, { apply = false, flat = 0 } = {}) {
  if (flat) { if (!rec.flatStarted) return "flat"; if (!rec.flat) return "ask"; if (!rec.flat.ok) return "next"; }   /* a failed flat check spends the action on nothing */
  if (!rec.started) return "attack";
  if (!rec.attack) return "ask";
  if (rec.attack.degree < 2 || rec.harmless) return "next";   /* harmless: a Strike with no damage to roll (0.73.0, a camel's Spit) */
  if (!rec.damageStarted) return "damage";
  if (!rec.damage) return "ask";
  if (!apply && !rec.applying) return "next";
  if (!rec.applying) return "apply";
  return rec.applied ? "next" : "ask";
}
/** What to do next with a Stride, Step or Fly. A move begun before a reload is never sent again: if the monster is where it was going, the step is done;
    anywhere else, the GM looks. at: the square it stands on now; for a Fly, elev is its height now and height where the Fly ends. */
export function nextMove(rec = {}, at = null, to = null, elev = null, height = null) {
  if (rec.moved) return "next";
  if (!rec.started) return "move";
  return same(at, to) && (height == null || elev === height) ? "arrived" : "ask";
}
/** What to do next with a Stand or Drop Prone. Its card is posted and Prone changed in one go, so one begun before a reload is never sent again: if the
    monster is already as the step leaves it, it counts as done; otherwise the GM looks. Not begun and already as it leaves it (something else stood it
    up or knocked it down first): done, with nothing posted. already: whether it is already standing (for Stand) or prone (for Drop Prone). */
export function nextPosture(rec = {}, already = false) {
  if (rec.changed || rec.stood) return "next";   /* stood: a Stand recorded by 0.5.0 */
  if (!rec.started) return already ? "already" : "act";
  return already ? "already" : "ask";
}
/** What to do next with a Take Cover. One begun before a reload is never sent again, and the GM looks: its cover is set creature by creature, so Taking
    Cover now doesn't show it reached them all. Not begun and already Taking Cover: done, with nothing posted. active: whether it is Taking Cover now. */
export function nextCover(rec = {}, active = false) {
  if (rec.covered) return "next";
  if (!rec.started) return active ? "already" : "act";
  return "ask";
}
/** What to do next with a Hide, Sneak or Seek, from its record. Never repeated: when the record can't tell whether a stage finished, "ask" ("check" after
    Apply was pressed: the glue looks for Visioner's Revert on the card, which survives only if the card wasn't redrawn, and otherwise asks). PF2e's own action posts the card with the secret roll
    ("roll"); "gm" when Visioner's buttons aren't on it, so the GM applies the result from the card. A Sneak then presses Start Sneak ("start", and
    "check-start" after a reload), moves like a Stride ("move": the glue goes by the move's own record, `started` and `moved`), and applies. A Seek is
    limited to its area when it applies. rec: rollStarted, card, gm, startStarted, startDone, started, moved, applyStarted, applied. */
export function nextStealth(rec = {}, kind = "hide") {
  if (!rec.rollStarted) return "roll";
  if (!rec.card) return "ask";
  if (rec.gm) return "gm";
  if (kind === "sneak") {
    if (!rec.startStarted) return "start";
    if (!rec.startDone) return "check-start";
    if (!rec.moved) return "move";
  }
  if (!rec.applyStarted) return "apply";
  return rec.applied ? "next" : "check";
}
/** What to do next with a Command an Animal step, from its record (0.30.0). Never repeated: a roll that was begun and has no result is "ask".
    flat: the DC 5 flat check of a deafened handler (an auditory action), 0 when it hears. */
export function nextCommand(rec = {}, { flat = 0 } = {}) {
  if (rec.skipped) return "next";
  if (flat) { if (!rec.flatStarted) return "flat"; if (!rec.flat) return "ask"; if (!rec.flat.ok) return "next"; }
  if (!rec.started) return "check";
  return rec.check ? "next" : "ask";
}
/** What to do next with a Point Out step, from its record (0.30.0): the grabbed flat check of a manipulate action, then the gesture. */
export function nextPoint(rec = {}, { flat = 0 } = {}) {
  if (rec.skipped) return "next";
  if (flat) { if (!rec.flatStarted) return "flat"; if (!rec.flat) return "ask"; if (!rec.flat.ok) return "next"; }
  if (!rec.started) return "point";
  return rec.pointed ? "next" : "ask";
}
/** What a contest did to each creature, in words: [{ label, degree, why, gm }] (why: it couldn't touch them at all). */
export const contestWords = (list, name = l => l) => list.map(x => `${name(x.label)}: ${x.why ?? CHECK_OUTCOMES[x.degree] ?? "unknown"}${x.immune ? " (immune to it now)" : ""}`).join("; ");
/** What to do next with an ability step, from its record. Never repeated: when the record can't tell whether a stage finished, "ask". mode: "check" (a
    follow-up: flat check if any, the check, its effects, then a Trip's critical damage), "hold" or "card" (its card posted). "gm" means done, with something
    left for the GM to apply. Applying a condition again changes nothing, so the effects stage may run again after a reload. */
export function nextAbility(rec = {}, { mode = "check", flat = 0, apply = false, selfCheck = false } = {}) {
  /* 0.46.0: "self" and "effect" post the card, then put the effect on (itself, or the friend); "blast" rolls like a Strike: flat check, attack, damage */
  /* 0.50.0: a stance with a check (selfCheck) rolls it after the card, and only a success puts the effect on */
  if (mode === "self" || mode === "effect" || mode === "group") { if (!rec.started) return "post"; if (!rec.posted) return "ask";
    if (mode === "self" && selfCheck) { if (!rec.checkStarted) return "selfcheck"; if (!rec.selfChecked) return "ask"; if (rec.selfChecked.degree == null) return "gm"; if (rec.selfChecked.degree < 2) return "next"; }
    if (!rec.effectStarted) return "effect"; return rec.effected ? "next" : "ask"; }
  /* 0.65.0: Battle Medicine rolls once, then heals (or hurts on a critical failure), then the target's immunity goes on, whatever the roll */
  if (mode === "medicine") { if (!rec.started) return "medicine"; if (!rec.rolled) return "ask"; if (rec.rolled.degree == null) return "gm";
    if (!rec.healStarted) return "medheal"; if (!rec.healed) return "ask"; if (!rec.immuneStarted) return "immune"; return rec.immune ? (rec.healed === "gm" ? "gm" : "next") : "ask"; }
  /* 0.65.0: a potion or elixir is used up and its healing rolled once, then applied (or left to the GM when the module doesn't apply damage) */
  if (mode === "selfheal") { if (!rec.started) return "post"; if (!rec.posted) return "ask"; if (!rec.healStarted) return "selfheal"; return rec.healed ? (rec.healed === "gm" ? "gm" : "next") : "ask"; }   /* 0.65.0 */
  if (mode === "drink") { if (!rec.started) return "drink"; if (!rec.rolled) return "ask"; if (!apply) return "gm"; if (!rec.applying) return "apply"; return rec.applied ? "next" : "ask"; }
  if (mode === "contest") { if (!rec.started) return "post"; if (!rec.posted) return "ask"; if (!rec.singing) return "contest"; return rec.sung ? (rec.sung.some(x => x.gm) ? "gm" : "next") : rec.rolled?.results ? "contest" : "ask"; }   /* 0.79.1: rolled once; a reload after the roll puts its results on */
  if (mode === "shield") { if (!rec.started) return "raise"; return rec.raised ? "next" : rec.raiseFailed ? "gm" : "ask"; }   /* 0.48.0: Raise a Shield */
  /* 0.76.0: a Rend posts its card, and is then a Strike that has hit (`runStrike` goes on from there) */
  if (mode === "rend") { if (!rec.started) return "post"; return rec.posted ? "rend" : "ask"; }
  if (mode === "retch" || mode === "escape") { if (!rec.started) return "roll"; return rec.rolled ? "next" : "ask"; }   /* 0.49.0: rolled once, never again after a reload */
  if (mode === "blast") {
    if (flat) { if (!rec.flatStarted) return "flat"; if (!rec.flat) return "ask"; if (!rec.flat.ok) return "next"; }
    if (!rec.started) return "attack"; if (!rec.attack) return "ask"; if (rec.attack.degree < 2) return "next";
    if (!rec.damageStarted) return "damage"; if (!rec.damage) return "ask";
    if (!apply && !rec.applying) return "next"; if (!rec.applying) return "apply"; return rec.applied ? "next" : "ask";
  }
  if (mode !== "check" && mode !== "swallow") { if (!rec.started) return "post"; return rec.posted ? (mode === "card" && !rec.posted.asks ? "gm" : "next") : "ask"; }   /* asks: an aura that asks its own saves leaves the GM nothing (0.76.0) */
  if (flat) { if (!rec.flatStarted) return "flat"; if (!rec.flat) return "ask"; if (!rec.flat.ok) return "next"; }
  if (!rec.started) return "check";
  if (!rec.check) return "ask";
  if (!rec.effects) return "effects";
  if (rec.effects.damage) {
    if (!rec.damageStarted) return "damage"; if (!rec.damage) return "ask";
    if (apply && !rec.applying) return "apply"; if (rec.applying && !rec.applied) return "ask";
  }
  return rec.effects.gm ? "gm" : "next";
}
/** What a follow-up's check does, by degree (0 critical failure to 3 critical success), as the rules say: conditions for the target and for the monster,
    damage, and what's left for the GM, in words (`who` names the target, `me` the monster; feet: how far a push or a pull goes, `pushFeet`). held: the target was grabbed or restrained before the check. */
export function followUpOutcome(check, degree, { held = false, who = "The target", me = "it", forms = IT, feet = degree === 3 ? 10 : 5 } = {}) {
  const out = { target: [], self: [], damage: null, gm: null };
  if (check === "grapple") {
    if (degree === 3) out.target.push("restrained");
    else if (degree === 2) out.target.push("grabbed");
    else if (degree === 1 && held) out.gm = `${who} was already grabbed or restrained: if ${me} was the one holding them, that ends now.`;
    else if (degree === 0) out.gm = `${held ? `If ${me} was holding ${who}, they break free. ` : ""}${who} can grab ${me} (as if they succeeded at a Grapple) or make ${me} fall prone: apply what they choose.`;
  } else if (check === "trip") {
    if (degree >= 2) out.target.push("prone");
    if (degree === 3) out.damage = "1d6[bludgeoning]";
    if (degree === 0) out.self.push("prone");
  } else if (check === "shove") {
    if (degree >= 2) out.gm = `Move ${who} ${feet} ft straight away from ${me} (something is in the way there, or the module couldn't tell).`;
    if (degree === 0) out.self.push("prone");
  } else if (check === "reposition") {
    if (degree >= 2) out.gm = `Move ${who} up to ${feet} ft closer to ${me}, staying within {their} reach (the module doesn't move a pulled creature).`;
    if (degree === 0) out.gm = `${who} can move ${me} up to 5 ft (as if they Repositioned {them}): apply what they choose.`;
  }
  if (check === "feint" && degree !== 1) out.gm = degree ? `${who} is off-guard to ${me}'s ${degree === 3 ? "melee attacks until the end of {their} next turn" : "next melee attack this turn"}: keep that in mind, unless the Conditions Manager has put it on since.` : `${me} is off-guard to ${who}'s melee attacks until the end of {their} next turn: keep that in mind, unless the Conditions Manager has put it on since.`;   /* 0.81.0: only when it didn't put it on itself */
  if (check === "demoralize" && degree >= 2) { out.target.push("frightened"); out.value = degree === 3 ? 2 : 1; }   /* 0.79.1 */
  if (out.gm) out.gm = pro(out.gm, forms);   /* "its reach" and the like are the monster's (0.30.1) */
  return out;
}
/** What the Conditions Manager made of a Grapple's or a Feint's card (0.81.0), from the rows it writes on it: "grabbed", "restrained", "feint", "immune",
    "error" when it couldn't put it all on, "none" when a failure puts nothing on, or null when it doesn't say: then this module does it, or tells the GM. */
export function maneuverMade(rows, degree = 1) {
  if (!Array.isArray(rows)) return null;
  if (rows.some(r => r.state === "error")) return "error"; if (rows.some(r => r.state === "immune")) return "immune";
  const made = rows.find(r => ["grip", "regrip"].includes(r.state))?.what ?? (rows.some(r => /^feint-(crit|next|self)$/.test(r.state)) ? "feint" : null);
  return made ?? (degree === 1 || (degree === 0 && rows.some(r => r.state === "choice")) ? "none" : null);
}
/** Which way a push sends a creature: from the middle of the one that pushed to its own, to the nearest of the eight ways. a, b: their squares; an, bn: their
    sizes. Null when both have one middle (one stands in the other's space). */
export function pushWay(a, an, b, bn) {
  const dx = b[0] + bn / 2 - a[0] - an / 2, dy = b[1] + bn / 2 - a[1] - an / 2; if (!dx && !dy) return null;
  const k = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)); return [Math.round(Math.cos(k * Math.PI / 4)), Math.round(Math.sin(k * Math.PI / 4))];
}
/** How far an empty hand reaches (0.83.0): PF2e gives an NPC the reach of its longest weapon for everything, so it is held to what its size reaches. */
export const handReach = (reach, size) => Math.min(Number.isFinite(reach) ? reach : 5, { tiny: 0, lg: 10, huge: 15, grg: 20 }[size] ?? 5);
/** How far a push or a pull goes: 5 feet, 10 on a critical success; a distance the power's own name lists ("Push 10 Feet") is a success's (Monster Core,
    0.83.0), and a critical success never goes less far than that. */
export function pushFeet(name, degree) { const n = Number(/(\d+)[\s-]*(?:feet|foot|ft)\b/i.exec(name ?? "")?.[1] ?? 0), own = n - n % 5; return degree === 3 ? Math.max(10, own) : own || 5; }
/** The squares a push of that many feet goes, each as { ft, ways }: the feet it counts and the steps to try, first choice first. Every second diagonal
    counts 10 feet, so 10 feet on the diagonal is one diagonal and one square along either side of it. */
export function pushSteps(way, feet) {
  const slant = !!(way[0] && way[1]), out = []; let left = feet, second = false;
  while (left >= 5) { const go = slant && (!second || left >= 10), ft = go && second ? 10 : 5; out.push({ ft, ways: slant && !go ? [[way[0], 0], [0, way[1]]] : [way] }); left -= ft; if (go) second = !second; }
  return out;
}
/** The cover Take Cover gives against one creature, from the cover it has against that creature now, as Visioner's own Take Cover works it out (8.14.17):
    standard or greater becomes greater, anything less becomes standard; prone with none at all gives greater cover against ranged attacks only. */
export const coverAfterTaking = (now = "none", prone = false) => now === "standard" || now === "greater" ? "greater" : prone && (!now || now === "none") ? "prone-ranged" : "standard";
/** Whether this request's steps before `upto` ended a Take Cover: an attack made (or its flat check rolled: the action is spent either way) or a move out of
    its space, after the last Take Cover among them (or from the start, for one taken on an earlier turn). Rules: it lasts until you move from your space,
    make an attack, become unconscious, or end it. `from`: only steps from there on count (the earlier ones were settled already, so a Take Cover the GM
    gave it after them stands). */
export function endsCover(steps = [], log = {}, upto = steps.length, from = 0) {
  let k0 = 0; for (let k = 0; k < upto; k++) if (steps[k]?.do === "take-cover") k0 = k + 1;
  for (let k = Math.max(k0, from); k < upto; k++) {
    const s = steps[k], rec = log?.[k] ?? {};
    if ((s?.do === "strike" || (s?.do === "ability" && s.attack)) && (rec.started || rec.flatStarted)) return true;
    if (s?.do === "spell" && s.attack && rec.castStarted) return true;
    if (isMove(s) && rec.moved?.to && !same(rec.moved.to, s.from)) return true;
    /* up or down out of its space: a Climb that moved or fell, a Fly that changed height on its own square (0.15.0) */
    if (s?.do === "climb" && ((rec.moved && rec.moved.elev !== s.fromHeight) || rec.fell)) return true;
    if (s?.do === "fly" && rec.moved && rec.moved.elev != null && rec.moved.elev !== s.fromHeight) return true;
    if (s?.do === "burrow" && rec.moved && rec.moved.below != null && rec.moved.below !== !!s.fromBelow) return true;   /* down into the ground or up out of it (0.16.0) */
  }
  return false;
}
/** The monster's conditions in the look-before baseline after its own Stand or Drop Prone: what that action took away goes, what it added comes in, and
    nothing else changes, so a condition a reaction added still counts as a change. Lists of condition words; `own`, if given, limits what counts as the
    action's doing (for a reload, when the conditions just before it are unknown). */
export function absorbOwn(seen = [], before = [], after = [], own = null) {
  const counts = c => !own || own.includes(c.split(" ")[0]);
  const gone = before.filter(c => !after.includes(c) && counts(c)), came = after.filter(c => !before.includes(c) && counts(c));
  return [...new Set([...seen.filter(c => !gone.includes(c)), ...came])].sort();
}
/** This turn's unfinished request. By round and combatant, not turn number: an initiative change can move the number during the turn. */
export function currentOf(requests = {}, round, combatantId) {
  return Object.entries(requests).map(([id, r]) => ({ id, ...r })).filter(r => !["done", "manual"].includes(r.state) && !r.reaction && r.round === round && r.combatantId === combatantId).at(-1) ?? null;   /* a monster's reaction (0.21.0) is its own request, never the turn's */
}
/** The one main button of Monster Turns (0.68.0, Rhea's window redesign): what it says, whether it can be pressed, and why not. It names what a press
    does, by the step's own label ("Do Action 2"), and it is always in the same place: greyed when there is nothing to press it for. r: the turn's
    request, finished or not. o: { thinking, editing, problem (why nothing can be carried out now) }. Out: { label, can, why, busy, done }. */
export function mainButton(r, { thinking = false, editing = false, problem = null, idle = "" } = {}) {
  const steps = Array.isArray(r?.steps) ? r.steps : [], pos = r?.pos ?? 0, no = (label, why, more = {}) => ({ label, can: false, why, busy: false, done: false, ...more });
  if (r?.state === "done") return no(pos >= steps.length && steps.length ? "All steps done" : "The plan is over", "This turn's plan is done. End turn is next.", { done: true });
  const l = stepLabels(steps, r?.spent, { reaction: !!r?.reaction })[pos] ?? "";
  const label = !steps.length ? "Do the next step" : idlePlan(steps) ? "Pass the turn" : pos >= steps.length ? "Finish the plan" : l === "Free" ? "Do the free action" : l === "Reaction" ? "Do the reaction" : l ? `Do ${l}` : "Do the next step";
  if (thinking) return no(label, "Angel is still planning this turn.", { busy: true });
  if (r?.state === "running") return no(label, "This step is being carried out.", { busy: true });
  if (r?.state === "submitted") return no(label, "The plan is being checked.", { busy: true });
  if (r?.state === "saves") return no(label, "Waiting for a save.");
  if (r?.state === "fled" || r?.state === "extending") return no(label, "The monster is at the edge of the map.");
  if (!r || !CHANGEABLE.includes(r.state) || !steps.length) return no(label, idle || "There is no plan to carry out yet.");
  if (editing) return no(label, "Finish or cancel the change first.");
  if (r.ask || r.edit) return no(label, "Your change is still being checked.");
  if (r.go) return no(label, "This step is about to start.", { busy: true });
  if (problem) return no(label, problem);
  return { label, can: true, why: "", busy: false, done: false };
}
/** A note that tells the GM to press the main button, with the words the button has now: the runner writes "Do it" or "Next step", which it said before
    0.68.0 and which saved fights still hold. No label (nothing to press just now): "the main button". */
export const noteWords = (note, label) => String(note ?? "").replace(/\b(?:Do it|Next step)\b/g, label ? `\u201c${label}\u201d` : "the main button");
/** The turn's request once its plan is carried out but the turn hasn't moved on yet (0.39.2, close-out sitting 1): the monster's last step is done
    and the GM is still applying what it did (frightened clicked on from a spell's card). A delayed one is no finished turn, nor a reaction. */
export function finishedOf(requests = {}, round, combatantId) {
  const last = Object.entries(requests).map(([id, r]) => ({ id, ...r })).filter(r => !r.reaction && r.round === round && r.combatantId === combatantId).at(-1) ?? null;
  return last?.state === "done" && !last.delayed ? last : null;
}
/** Which of a creature's immunities (PF2e's types: "mental", "fire", "death-effects", ...) one of a spell's traits meets, or null. An immunity to "X
    effects" meets the trait X (0.54.0, u-191: "death-effects" never met the trait "death"). One that is also a damage type (fire, electricity) meets
    the trait too: by the rule an immunity that is both covers the trait's effects as well as the damage (Immunity, Player Core). */
export function immuneHit(immunities = [], traits = []) {
  const has = new Set(traits ?? []);
  return (immunities ?? []).find(x => has.has(x) || has.has(String(x).replace(/-effects$/, ""))) ?? null;
}
/** 0.54.0 (EB-7, EB-36): Play it myself is final. A write that would move a "manual" request to any other state (a step ending, a plan handed in,
    a refusal, a map that wouldn't open) keeps only what records what happened (`MANUAL_KEEPS`: its note, its log, how far it got) and drops the
    rest: the state, and what goes with a state (a cleared plan, a delay, a pass). `stored`: the request as this page holds it; `change`: the
    write (keys as `save` takes them). Returns the write to make, or null when nothing is left of it. */
export const MANUAL_KEEPS = ["note", "log", "pos", "coverSettled", "since"];
export function keepManual(stored, change) {
  if (stored?.state !== "manual" || !change || !("state" in change) || change.state === "manual") return change;
  const rest = Object.fromEntries(Object.entries(change).filter(([k]) => MANUAL_KEEPS.includes(k.split(".")[0])));
  return Object.keys(rest).length ? rest : null;
}
/** The same for a write in `saveTurns`'s form (`requests.<id>.<key>` keys): for a "manual" request the write would move to another state, only
    the `MANUAL_KEEPS` keys stay. Its events are left: an event is live only for a request that is "requested" (brain.mjs `live`). */
export function keepManualTurns(requests, change) {
  const leaving = id => requests?.[id]?.state === "manual" && `requests.${id}.state` in (change ?? {}) && change[`requests.${id}.state`] !== "manual";
  return Object.fromEntries(Object.entries(change ?? {}).filter(([k]) => { const m = /^requests\.([^.]+)\.([^.]+)/.exec(k); return !(m && leaving(m[1]) && !MANUAL_KEEPS.includes(m[2])); }));
}
/** Whether the GM has taken this turn herself with Play it myself: this turn's latest request (reactions aside) is "manual". `currentOf` never
    answers a manual request, so the Give orders box asks here (0.28.0 live test: the box never came up for a ticked leader). */
export function tookTurn(requests = {}, round, combatantId) {
  const mine = Object.values(requests ?? {}).filter(r => r && !r.reaction && r.round === round && r.combatantId === combatantId).sort((a, b) => (a.since ?? 0) - (b.since ?? 0));
  return mine.length > 0 && mine.at(-1).state === "manual";
}
/** A turn request nothing of has run yet (0.29.1, F-1): still waiting for a plan, or a plan ready before its first step with nothing logged and no
    Do it pressed. Unticking Angel then closes it as Play it myself; anything further along is left alone. A re-plan (`parent`) is part of a turn
    already under way. */
export const untouched = r => !!r && !r.reaction && !r.parent && !r.go && (r.state === "requested" || (r.state === "ready" && !(r.pos > 0) && !Object.keys(r.log ?? {}).length));
/** Whether a request has work in flight or about to start. Waiting on a person or a plan doesn't count. */
export const requestBusy = r => !!r && (r.state === "running" || r.state === "submitted" || r.state === "extending" || !!r.go || !!r.extend);
/** The GM's instructions for a step she applies by hand ("Apply what {they} {does|do} from the Interact card.", "Then press Next step.") are for while
    the turn waits on her (B-9, 0.33.2): once the next step runs, or the turn is over, they go from the note. Null when nothing else is left. */
const GM_ASKS = [/\s*Apply what \S+ \S+ from the Interact card\./g, /\s*Then press Next step\./g];
export function withoutAsks(note) {
  if (typeof note !== "string") return note ?? null;
  let s = note; for (const re of GM_ASKS) s = s.replace(re, "");
  return s.trim() || null;
}
/** The note to show between turns: only the latest finished turn's, so an old warning never outlives the turn it was about. A turn that was re-planned
    is several requests linked by `parent`, and a warning from its first part (a PC at 0 HP) still counts. */
export function latestNote(requests = {}) {
  const fin = Object.values(requests).filter(r => ["done", "manual"].includes(r.state) && !r.reaction).sort((a, b) => (a.noteAt ?? a.at ?? 0) - (b.noteAt ?? b.at ?? 0));
  const last = fin.at(-1); if (last?.state === "manual" && last.leftNote) return { ...last, note: last.leftNote };   /* what the GM must still do of a turn taken over (0.69.0) */
  if (last?.state !== "done") return null;
  const notes = []; for (let r = last, n = 0; r && n < 10; r = r.parent ? requests[r.parent] : null, n++) { const n = withoutAsks(r.note); if (n) notes.unshift(n); }
  return notes.length ? { ...last, note: notes.join("\n") } : null;
}
/** The roll options PF2e's own damage button gives a target, from the damage card's context. */
export function damageOptions(options = []) {
  const origin = options.filter(o => o.startsWith("self:")).map(o => o.replace(/^self\b/, "origin"));
  return { origin, keep: options.filter(o => !/^(?:self|target)(?::|$)/.test(o)) };
}

/* ---------- the start of a turn settles ---------- */
/** Start-of-turn work (PF2e's turn events on the active GM's page, Workbench's Stunned and persistent damage, effects running out) reaches the runner
    as a burst of changes to the creatures, and nothing says when it is over. So the runner waits until they have been quiet for `quiet` ms, never
    less than `min` after the turn change and never more than `max` (a fight where something keeps changing must still get its turn). Measured
    2026-11-10 on the runner's page: the last change came 100 to 270 ms after the turn change, with gaps under 70 ms, whichever GM page did the work. */
export const SETTLE = { min: 400, quiet: 300, max: 3000 };
/** A turn that passed with no `updateCombat` carrying `turn` (the current combatant was deleted, 0.24.0): true when someone is up and it isn't the
    combatant whose turn the runner last handled (`known` false: this page has handled none in that fight yet). */
export function handedOn(known, last, now) { return now != null && (!known || last !== now); }
/** The card boxes a run waits on (0.53.0, code review EB-33): one box per run, never one for the whole page. `open(tokenId, extra)` makes a run's box,
    `close(box)` takes only that one away, `of(tokenId)` is the newest open box of a speaker (where its card goes), `last()` the newest of all. */
export function cardBoxes() {
  const list = [];
  return { open: (tokenId, extra = {}) => { const b = { tokenId, waiters: new Map(), ...extra }; list.push(b); return b; },
    close: b => { const k = list.lastIndexOf(b); if (k >= 0) list.splice(k, 1); },
    of: tokenId => { for (let k = list.length - 1; k >= 0; k--) if (list[k].tokenId === tokenId) return list[k]; return null; },
    last: () => list.at(-1) ?? null, size: () => list.length };
}
/** Wait in one run's box for a card of a type (a string), or the first of several types (an array: a spell attack's type isn't pinned down). A waiter's
    timer removes only its own waiter: a stage that ended early (no roll) mustn't take the next stage's (0.9.0 review). A box's waiter is called as
    `(message, type)`. */
export function waitCard(box, types, ms) {
  const any = Array.isArray(types), slot = any ? "*" : types; let own;
  const p = new Promise((res, rej) => {
    const t = setTimeout(() => { if (box?.waiters.get(slot) === own) box.waiters.delete(slot); rej(new Error(`No ${any ? types.join(" or ") : types} card came.`)); }, ms);
    own = (m, type) => { if (any && !types.includes(type)) return; clearTimeout(t); if (box.waiters.get(slot) === own) box.waiters.delete(slot); res(m); };
    if (!box) { clearTimeout(t); rej(new Error(`No ${any ? types.join(" or ") : types} card came: nothing was waiting for it.`)); return; }
    box.waiters.set(slot, own);
  });
  p.catch(() => {}); return p;
}
/** What a fight update carrying `turn` or `round` did to the turn (0.53.0, code review EB-1 and EB-35): "same" when the creature up is the one whose
    turn the runner last handled, in the same round (a write that keeps the turn in place after an initiative change, a hand edit of initiative;
    the module's own such write is marked and always "same", and the runner seeds the turn up when its page loads); "back" when the GM stepped the tracker backwards (Previous turn or
    Previous round: core passes `direction: -1`, or the round went down); "forward" otherwise, a turn that really ended. Only "forward" runs what
    happens when a turn ends. last: { cid, round } the runner last handled, or null; now: { cid, round }; direction: the update's
    `options.direction`. (Combat#previous is not used: a write with no turn events leaves it on the turn before, review of 0.53.0.) */
export function turnShift(last, now, direction = 0) {
  if (now?.cid == null) return "forward";
  if (last && last.cid === now.cid && last.round === now.round) return "same";
  if (direction === -1 || (last && Number.isFinite(last.round) && Number.isFinite(now.round) && now.round < last.round)) return "back";
  return "forward";
}
/** The creatures whose turn began after `was` and before `now` (both { cid, round }), in no special order: the turns a page that was away missed, without
    the one that is up now (0.67.2). order: the tracker's combatant ids. A creature gone from the order counts from the round's start. */
export function turnsBegun(order = [], was = {}, now = {}) {
  const a = order.indexOf(was.cid), b = order.indexOf(now.cid), rounds = (now.round ?? 0) - (was.round ?? 0);
  if (rounds < 0 || b < 0 || (rounds === 0 && b <= a)) return [];
  if (rounds === 0) return order.slice(a + 1, b);
  if (rounds > 1) return order.filter((_, k) => k !== b);
  return order.filter((_, k) => k !== b && (k > a || k < b));
}
/** How many ms the runner still waits before it reads the monster. since: when the turn change arrived; lastChange: the last change to a creature
    (null: none seen); now: the same clock; begun: PF2e's turn start has reached this page (the combatant's `roundOfLastTurn` flag is this round's,
    which PF2e writes at every turn start): until it has, quiet means nothing, because a far-off GM page's work may not have started arriving
    (0.23.0 review). 0 means read it now. */
export function settleWait({ since, lastChange = null, now, begun = true }, s = SETTLE) {
  const waited = now - since; if (!(waited < s.max)) return 0;
  if (!begun) return s.max - waited;
  const need = Math.max(s.min - waited, lastChange == null ? 0 : s.quiet - (now - lastChange));
  return Math.max(0, Math.min(need, s.max - waited));
}
/** Visioner's word on a creature after a move (0.87.3): how long it must keep still before it is believed, and the longest wait. */
export const REST = { quiet: 400, max: 2500 };
/** How many ms are left to wait: start: when the wait began; since: the last change of its word (or the start). */
export const restWait = ({ start, since, now }, s = REST) => Math.max(0, Math.min(s.quiet - (now - since), s.max - (now - start)));
/** Where `settle` counts from. stamp: when the turn change arrived (null: none, as for a tick during the turn or a reload); entered: now. A stamp
    is used only while enough of the cap is left for a quiet spell: an old one (a monster ticked long into its turn, or slow work before this, such
    as a fall with its rolls) would end the wait at once, so those count from now (0.23.0 review). */
export const settleFrom = (stamp, entered, s = SETTLE) => stamp != null && entered - stamp <= s.max - s.min - s.quiet ? stamp : entered;
/* ---------- the turn's tactics, asked once (0.66.0) ----------
   The Darkmoon Vale game of 2026-12-12: a party healer Struck while a friend was low (3:42 PM); a caster boss with rank-4 spells left swung his axe round
   after round and stayed flanked until the GM moved him and cast his Fireball herself (4:16 PM). Like unused actions (0.39.11), each is one ask with no
   try spent: the plan may stand if it says why, and the card shows the reason. Pure. */
/** Whether a checked step heals: a healing spell at one friend, Heal's or Harm's 3-action area that mends, Battle Medicine, a potion, a self-heal. */
export const healsStep = s => (s?.do === "spell" && (s.mode === "heal" || (s.mode === "area" && !!s.vital?.mends))) || (s?.do === "ability" && ["medicine", "drink", "selfheal"].includes(s.mode));   /* review 5: no trait test (Heal at an undead foe has the healing trait; checked steps carry no traits) */
/** Steps that undo each other with nothing between (0.79.0), as the ask to the thinker, or "": moves that end where they began, Drop Prone then Stand, and Take Cover then leaving
    the square it was taken in (or Standing, when being prone was the cover). Never a refusal: now and then it is meant. A Sneak is left out (it can lose a foe and come back). Pure. */
export function wastedAsk(steps = [], { strikes = [], actions = null } = {}) {
  const goes = s => isMove(s) && s.do !== "sneak" && !s.power && Array.isArray(s.from) && Array.isArray(s.to), out = [];
  /* 0.85.0: a setup nothing uses: a Feint with no melee attack on that foe after it (what it gives is this monster's alone), a reload of a weapon it then lets go of or
     has no shots for. Off-guard is 2 off AC against melee: a ranged spell or blast gains nothing, nor does a check against a Fortitude or Reflex DC (Trip, Grapple, Shove, Escape, Swallow Whole). One Interact of a longer reload is no waste (the rest comes next turn), nor is a last action spent loading. A plan that must end where it does with
     actions left (a Seek, a door, an Escape: the rest is planned after it) isn't judged on what it hasn't come to yet. */
  const end = steps.at(-1), arm = id => strikes.find(s => s.id === id), more = !!end && (end.do === "seek" || !!end.door || end.mode === "escape") && actions != null && spentBy(steps).actions < actions;
  const melee = x => x.do === "strike" ? !arm(x.item)?.ranged : !x.ranged && x.melee !== false && !x.check && !["escape", "swallow"].includes(x.mode) && (x.attack || (x.do === "spell" && x.mode === "attack"));
  if (!more) for (const [i, s] of steps.entries()) {
    const later = steps.slice(i + 1);
    if (s.check === "feint" && s.target && !later.some(x => x.target === s.target && melee(x))) out.push(`Feints at ${s.target} but makes no melee attack on ${s.target} after it`);
    const w = s.do === "interact" && s.reload ? arm(s.reload) : null; if (!w || later.some(x => x.do === "strike" && x.item === w.id)) continue;
    const shots = steps.filter(x => x.do === "strike" && (arm(x.item)?.stack ?? x.item) === (w.stack ?? w.id)).length;
    if (w.weapon && later.some(x => x.do === "release" && x.item === w.weapon)) out.push(`reloads ${w.name} only to let go of it`);
    else if (w.shotsLeft != null && shots >= w.shotsLeft) out.push(`reloads ${w.name} with no shots left for it`);
  }
  for (let i = 0; i < steps.length; i++) {
    const a = steps[i], b = steps[i + 1]; if (!b) break;
    if (a.do === "drop-prone" && b.do === "stand") out.push("Drops Prone and Stands straight up again");
    if (a.do === "take-cover" && ((goes(b) && !same(b.from, b.to)) || (b.do === "stand" && a.why === "prone"))) out.push(`Takes Cover and then ${b.do === "stand" ? "Stands, which ends it" : "moves, which ends it"}`);
    if (!goes(a) || (steps[i - 1] && goes(steps[i - 1])) || same(a.from, a.to) || Number.isFinite(a.fromHeight)) continue;   /* a flier's moves up and down are left alone */
    let j = i; while (j + 1 < steps.length && goes(steps[j + 1]) && !Number.isFinite(steps[j + 1].fromHeight)) j++;
    if (j > i && same(a.from, steps[j].to)) out.push("moves away and back to the square it started from with nothing done between");
  }
  return out.length ? `The plan wastes actions: it ${listWords(out)}. Use them another way, or hand the same plan in again if that is meant.` : "";
}
/** A third Strike that would seldom hit (0.86.0, Rhea, 2026-12-29: "That 3rd action should almost never be used to make a 3rd attack until there + to hit is
    really good"): its number, the penalty in it, against what a hero of the party's level usually has for AC (16 + 1.3 a level, never the target's own,
    which no monster knows): weak unless an 11 on the die would hit. false when the party's level isn't known. */
export const weakThird = (mod, level) => Number.isFinite(mod) && Number.isFinite(level) && mod + 11 < Math.round(16 + 1.3 * level);
/** The asks for a plan, [{ key (the plan's word that answers it), ask }], in the thinker's words (labels and spell names only). info: { rung (memory.mjs RUNGS index), steps (checked), plan (cleaned),
    hurt: [{ label, word, self }] friends (itself too) at half their HP or less, or down and not dead, that it knows of; healers: [names] what it could heal
    with now (spells with a slot or use left, Battle Medicine it can use, potions; a self-heal only when it is hurt itself); spells: [{ name, rank, left }]
    harmful spells with a slot or use left of rank 2 or more (actions: the fewest it casts with); slotIds: the ids of every spell it casts from a slot, a use or
    focus points (one of those cast answers the spell ask; a cantrip doesn't); foes: how many foes it perceives; flankedBy: [labels]; out: whether a square
    out was offered (no square out, no ask); actions: what it has left for this plan; healedBefore, castBefore: done earlier this turn (a re-plan);
    weak: { name, mod, free } the plan's third Strike when it is a weak one (0.86.0); free: it could move, so its own "swing" doesn't spare it the ask (0.86.1). */
export function tacticsAsks({ rung = 3, steps = [], plan = {}, hurt = [], healers = [], spells = [], slotIds = [], foes = 0, flankedBy = [], out = false, actions = 3, healedBefore = false, castBefore = false, weak = null } = {}) {
  const asks = [];
  if (rung < 2 || !(actions > 0)) return asks;   /* a Mindless or Animal creature isn't asked to think like this; nor one with no actions */
  if (hurt.length && healers.length && !healedBefore && !plan.noHeal && !steps.some(healsStep)) {
    const h = hurt[0], state = h.word ? `"${h.word}"` : "badly hurt", more = hurt.length > 1 ? ` and most at risk (${hurt.length - 1} more of {their} side ${hurt.length === 2 ? "is" : "are"} hurt too)` : "";   /* the first is the one most at risk (0.85.0) */
    asks.push({ key: "noHeal", ask: `${h.self ? "{They} {is|are}" : `${h.label} is`} ${state}${more}, and {they} can heal (${listWords(healers.slice(0, 4))}), but the plan heals nobody. Heal first, or, if something else really is better this turn, add "noHeal" to the plan: a few words saying why.` });
  }
  /* a cantrip doesn't answer it (review 6: a boss casting a cantrip with its rank-4 slots unspent); any slot or focus spell does, a buff or defence too.
     Only spells it can cast with the actions it has (review 1) */
  const fits = spells.filter(x => (x.actions ?? 2) <= actions);
  if (fits.length && foes > 0 && !castBefore && !plan.noSpell && !steps.some(s => s.do === "spell" && slotIds.includes(s.item))) {
    const best = [...fits].sort((a, b) => b.rank - a.rank).slice(0, 3).map(s => `${s.name} (rank ${s.rank}, ${s.left} left)`);
    asks.push({ key: "noSpell", ask: `{They} {has|have} spells left (${listWords(best)}) and the plan casts none. Weigh the best of them against the Strikes, or, if the Strikes really are better this turn, add "noSpell" to the plan: a few words saying why.` });
  }
  if (rung >= 3 && flankedBy.length && out && !plan.stay && !steps.some(isMove)) asks.push({ key: "stay", ask: `{They} {is|are} flanked by ${listWords(flankedBy)} (off-guard to their melee attacks) and the plan stays put. "flank.out" lists squares out. Move out of the flank, or, if staying really is better, add "stay" to the plan: a few words saying why.` });
  /* 0.86.1: every weak third stab of the comparison of 2026-12-29 came with a "swing" ("keeps the flank", "nothing better"), so a reason alone lets only one that can't move by */
  if (weak && (!plan.swing || weak.free)) asks.push({ key: "swing", ask: `The plan spends an action on a third Strike (${weak.name}, at ${weak.mod < 0 ? weak.mod : `+${weak.mod}`}) that would seldom hit.${typeof plan.swing === "string" ? " Its \"swing\" is no reason while {they} can still move." : ""} Use that action for ${weak.free ? "a Step or another move, for defence, or for " : "defence, or for "}something with no attack penalty, whatever fits {them}. Only if ${weak.free ? "something keeps {them} where {they} {is|are} and " : ""}nothing else can be done, hand it in again with "swing": a few words saying ${weak.free ? "what" : "why"}.` });
  return asks;
}
