/* A fight's turns. One named account does the work (the runner: the Angel Bridge unless the setting says otherwise), on its own page with the
   fight scene open; any other GM's browser only asks it to, through the Combat's flag. Everything is kept on that flag, so a reload or a
   summarised chat loses nothing. It runs Strikes, Strides, Steps, Crawls, Fly, Swim, Climb, Release, Stand, Drop Prone, Take Cover, abilities, spells, Hide, Sneak, Seek, Interact, Delay and fleeing off the map; what is still to come is in the repo's docs/features and the project's plan doc. */
import { WRONG, tlEntry, wrongKey } from "./score.mjs";
import { closeChange, endOf, matchTaken, ofThisTurn, openFor, oweChange, owedAll, owedHere, owedKey, owedLive, readTaken, seenCond, seenMove, standsAgain, stepSettled, undoneChange, wrongNow } from "./owed.mjs";
import { castFlats, conditionRisks, nextCastFlat, glimpseLeftWords, mattersNow, savesWaiting, medicineDc, medicineResult, DRAIN_SPELLS, drainGain, drainTemp, flownThisRound, handedOn, withoutAsks, couldSetOff, untouched, settleFrom, settleWait, CHANGEABLE, changeProblem, describeStep, nameWords, noteForThinker, planPrint, immuneHit, keepManual, keepManualTurns, selfCheckDc, CHECK_OUTCOMES, CHECK_WORD, FOLLOW_UPS, MAX_REPLANS, idlePlan, OUTCOMES, SAVE_MULT, saveShare, rollsDamage, POSTURES, SIDES, WORD, absorbOwn, movedOn, shouldFall, shouldSink, edgeSides, areaHurt, forThinker, listWords, nextArea, nextSpell, MISSILES, missileFormula, spellActions, spellMultiplier, followUpOutcome, lastAction, lastDone, acted, nextAbility, changesSince, checkPlan, coverAfterTaking, currentOf, finishedOf, damageOptions, describeChanges, doneStep, nextCommand, nextPoint, endsCover, isMove, latestNote, nextAction, nextCover, nextMove, nextPosture, nextStealth, requestBusy, revealsAfter, revealsBefore, hidingHolds, sneakDegree, sneakAfter, outOfHidingWords, whoCantSee, packetsToSlim, slimPacket, SEEN_RANK, situationOf, turnShift, turnsBegun, cardBoxes, waitCard, spentBy, strikeIds, nextInteract, nextClimb, tookTurn, tacticsAsks } from "./turn.mjs";
import { BURROW_DEPTH, FT, NEAR_MARGIN, distanceBetween, plainFeet, burrowWorld, crossesWalls, cutShort, diagonalsIn, featureNear, findRoute, findStep, flyWaypoints, flyWorld, footprintAt, heightWhenCut, rockSquares, routeWordsIt, swimWorld, glideWorld, treeTop, treesBeside, wallSquares, waterKinds, waterUnder } from "./move.mjs";
import { actionsFor, assignLabels, canTarget, flatDC, groundAround, healthEntries, healthWord, labelsOf, lightAt, packetOf, perceiveOne, plainText, remember, selfFacts, sensesOf, strikeMods, visibleConditions } from "./perceive.mjs";
import { giveOwn, kindFacts, mindLayers, mindOf, partyPeople, pronounOf, setLines } from "./library.mjs";
import { LOOK_ID, LOOK_TRIES, cleanLook, escapeLines, knowsAfter, lookOut, lookPacket, lookWaiting, openItems } from "./look.mjs";
import { lineWords } from "./minds.mjs";
import { flankNote, flankUse, flankView } from "./flank.mjs";
import { IT, pro } from "./pronoun.mjs";
import { PLANNED, bandKeyOf, bandOf, bandPacket, bandsOf, disciplineOf, fightBand, jobGroups, langsOf, spokenLangsOf, leaderOf, membersOf, natureLayers, planOf, secondOf, shiftBandSpots } from "./bandlib.mjs";
import { natureOf } from "./bands.mjs";
import { NEVER_GIVES_UP, applyHeard, canOrder, cleanOrder, fallBackWords, fallOutcome, dropperOf, holdWords, fromPending, hearing, labelsIn, logWords, orderLanguage, orderWords, ordersForPacket, roundLine, shiftHeard, toPending } from "./orders.mjs";
import { namer } from "./history.mjs";
import { baseOf, baseOfLevel, elevAt, elevUp, floorsMeet, heightFrom, heightUp, levelIds, levelOf, regionsOn, sameFloor, seesFloor, severalFloors, wallsBetween, wallsOn } from "./level.mjs";
import { RUNGS, STORE_MAX, GM_LINE_MAX, evict, forPacket, gmLine, lineKey, render, rethinkFor, rungOf, severity, sideWords, spellWords, witnessLines } from "./memory.mjs";
import { apart, overlaid } from "./kept.mjs";
import { needsFor, needsOf } from "./needs.mjs";
import { confusedChoices } from "./forced.mjs";
import { lessToggled, reloadsIn, morePart, movedFeet, partStart, partsFor, partsOf as powerParts, partsWords, tornPower } from "./parts.mjs";
import { dodgeAfter, dodgeWords, dodged, readReaction, targetedBy } from "./trigger.mjs";
import { gone, tidOf, whole, readMap, partyLevels, partySize, suggestedLevel, isLead, leadOf, partsOf } from "./builder.mjs";
import { gridSquares } from "./place.mjs";
import { abilityArea, aimArea, aimCandidates, aimWords, bestAims, placeable, alliesCaught, burstReachable, caughtBy, effectBetween, formUp, savePower, shapeOf, squaresNear } from "./area.mjs";
import { LONG_WAIT, readable, abilityWait, areaSpares, beyondDamage, critRecharges, extraReactions, isSpared, oneEach, limitStrikes, reactionFree, reactiveLimit, strikeKin, savesLater, spellRange, spellTargets, noLists, unaffected, unconditional } from "./wording.mjs";
import { AC_ROWS, TRADITION_SKILL, blockWords, magicalTraits, harmGroup, castDetail, castWords, counterCopy, counterLine, counteracts, recognizeDc, recognizeDegree, recognizeWords, CHOICES, GUILT, KNOWN, MONSTER_REACTIONS, answerWords, barrierStats, barrierEdge, barrierLabel, barrierCardWords, slabHit, slabWords, READY_WAIT_MS, cleanTrigger, acAdds, canReact, castRank, coverInDc, choiceWords, earthLess, glimpseResistance, guiltLines, guiltWords, harmWords, fullDamage, missWords, notAskedWords, shieldGrantsBlock, spentRows, untilNextTurnEnds, readCard, cardTrigger, degreeAgainst, equipTrigger, finished, fits, gateWords, moveTrigger, regionAskFor, wholeWalk, proneOffTrigger, stepsAnswerWords, meanDamage, reactionStrike, reactionsOf, fallingStrike, fallingPick, routeGates, squaresAlong, elevAlong, resistedOf, reckonWords, untilFor, resistFor, rerollLower, sacrificeLess, reboundBack, blazingBack, bloodDice, bloodBy, calcifyBy, curseBy, curseWords, flatOf, rxDetail, rxWords, cantripRank, volcanicDice, pyrefowlDice, dropsFrom, diesFrom, martyrShare, breathDice, prophetBy, prophetRight, counteringElements, skepticRank, knowOneself, schadenBy, rx4Detail, rx4Words, TRACK, trackWords, zoneGates, rx5Words, comfortPlan } from "./react.mjs";
import { BEAT_GRACE_MS as BEAT_GRACE, FRESH_EVERY_MS, LISTEN_MS, MAX_TRIES, choiceOut, cleanChoice, cleanMeta, cleanPlan, eventOut, hello, isChoice, lightOf, listening, live, slowOf, nextSeq, pickEvent, stale, stallOf, text, waitSeconds } from "./brain.mjs";
import { esc } from "./journal.mjs";
import { breaksYield, cleanGmSay, gestureWords, orderHtml, sayHtml, speechFor, speechForPacket, speechLanguage, understands } from "./speech.mjs";
import { DEAF_FLAT, canCommand, commandForPacket, commandInForce, commandSpent, commandTag, commandWords, degreeOf, outcomeOf, resultWords } from "./command.mjs";
import { allyGets, allyResult, canPointOut, hasLost, pointLines, previewLines, squareFeet, withBelief, wrongSquare } from "./pointout.mjs";
import { changedForPacket, sideCardWords, sideChange, sideTag, sideWord } from "./sides.mjs";
import { asleepNow, deriveStart, noiseDC, readyGear, startWords } from "./start.mjs";
import { HOLD_MS, MODELS, apiNoteWords, modelFor, routeOf, wakeState, whoGets } from "./route.mjs";

const ID = "lythara-encounter-builder", WORKBENCH = "xdy-pf2e-workbench", TOOLBELT = "pf2e-toolbelt", VISIONER = "pf2e-visioner", HUD = "pf2e-hud", GROUND_RADIUS = 10, STEP_MS = 20000, SETTLE_MS = 400, SCENE_MS = 30000, RESUMABLE = ["ready", "running", "held", "stopped", "saves"];
export const runnerName = () => game.settings.get(ID, "runner");
const runner = () => game.users.getName(runnerName());
const isRunner = () => game.user.isGM && runner()?.id === game.user.id;
/** What the card should say when nobody can run a turn; null when the runner is there. */
export function runnerProblem() {
  const u = runner(); if (!u) return `There's no account called ${runnerName()}, so monster turns wait. Change it in the module's settings, or play this turn yourself.`;
  return u.active ? null : `${u.name} is offline, so monster turns wait. They carry on when it's back, or play this turn yourself.`;
}
/** A press another page has to carry out reaches nobody while the runner is away: say so, or the button looks broken (0.67.2). */
function reachRunner() {
  const u = runner(); if (u?.active && game.socket?.connected !== false) return;
  throw new Error(!u || !u.active ? `${u?.name ?? runnerName()} is offline, so that press reached nobody. ${game.user.isGM ? "Press again when it's back." : "Tell the GM, and press again when it's back."}` : "This page has lost its connection to the server, so that press reached nobody. Press again when it's back.");
}
const stored = combat => ({ requests: {}, ...combat.getFlag(ID, "turns") });
const turns = combat => overlaid(stored(combat), kept.get(combat.id));   /* with what Foundry didn't take yet (0.75.0) */
/** Is this combatant the creature of `actor`? By id, never by object (0.56.0, EB-23): an unlinked token's actor is a new object from one hook to
    the next. A token's own actor by the token's id; a linked actor by its id. */
const ofActor = actor => x => !!actor && !!x && (x.actor === actor || (actor.isToken ? !!actor.token?.id && (tidOf(x) === actor.token.id || partsOf(actor.token).some(t => t.id === tidOf(x))) : x.actorId === actor.id && !!x.token?.actorLink));   /* memory can land before the first request */
export const applySetting = () => game.settings.get(ID, "applyMonsterDamage");
/* frequent writes: don't make the tracker redraw for each one. Two browsers write here, so only the change goes: a whole copy of the request could
   put back what the other just wrote. */
/* Each creature's own pronoun (0.30.1, R-2; pronoun.mjs). The module's sentences about a creature are written with markers ("{they} {is|are}")
   and turned into its words: `P(tok)` gives them. A request's note is about the monster whose turn it is, so `save` and `saveTurns` turn a note's
   markers on the way in: nothing with a marker is ever stored. Text about anyone else is turned where it is written. */
const P = (tok, combat = game.combat ?? null) => { try { return pronounOf(tok, sceneOf(combat) === tok?.parent ? combat : null); } catch (e) { console.warn(`${ID} | pronoun`, e); return IT; } };
const voiced = (combat, tokenId, text) => typeof text === "string" && text.includes("{") ? pro(text, P(sceneOf(combat)?.tokens.get(tokenId), combat)) : text;
/* Every change to the fight's record goes through here (0.75.0). Foundry can refuse one, with an error or by dropping it without a word, and the turn, which
   reads its record to know what is done, then did a finished stage again (an attack rolled twice, damage dealt twice). `w` counts this page's writes, so
   one that didn't land is seen. It is tried once more, then kept on this page (`turns` reads it as stored), the turn stops with words, and the next
   write sends it first: nothing goes ahead of it, so what is read here never runs out of order. */
const kept = new Map(), written = new Map(), RETRY_MS = 300, SEND_MS = 10000, NOT_SAVED = "Foundry didn't save the fight's record. Nothing is lost while this page stays open.";
async function send(combat, change) {
  const me = game.user?.id ?? "gm", n = Math.max(stored(combat).w?.[me] ?? 0, written.get(combat.id) ?? 0) + 1; written.set(combat.id, n); let error = null, timer = null, answered = true;
  const late = new Promise((_, no) => { timer = setTimeout(() => { answered = false; no(new Error("no answer")); }, SEND_MS); });   /* an answer that never comes counts as refused, so it can't hold up every later write */
  try { await Promise.race([late, combat.update({ ...Object.fromEntries(Object.entries(change).map(([k, v]) => [`flags.${ID}.turns.${k}`, v])), [`flags.${ID}.turns.w.${me}`]: n }, { render: false, [ID]: { quiet: true } })]); } catch (e) { error = e; } finally { clearTimeout(timer); }
  if ((stored(combat).w?.[me] ?? 0) >= n) return true;
  if (!game.combats.has(combat.id)) { kept.delete(combat.id); if (error && answered) throw error; return true; }   /* the fight is gone: nothing left to write to */
  console.warn(`${ID} | the fight's record didn't take a change`, error ?? "(no error)", change); return false;
}
/* One write at a time: with two on the way, the later one raised the count and hid that the first was refused. */
const writing = new Map();
function write(combat, change) {
  if (!Object.keys(change).length) return Promise.resolve();
  const mine = (writing.get(combat.id) ?? Promise.resolve()).catch(() => {}).then(() => writeOne(combat, change)); writing.set(combat.id, mine);
  const over = () => { if (writing.get(combat.id) === mine) writing.delete(combat.id); }; mine.then(over, over); return mine;
}
async function writeOne(combat, change) {
  const mine = apart(change);
  for (let t = 0; t < 2; t++) {
    if (t) await new Promise(r => setTimeout(r, RETRY_MS));
    let ok = true;
    for (let first; ok && (first = kept.get(combat.id)?.[0]); ) { ok = await send(combat, keepManualTurns(stored(combat).requests, first)); if (ok) sent(combat.id, first); }
    const now = keepManualTurns(stored(combat).requests, mine); if (!Object.keys(now).length) return;   /* Play it myself, pressed while this waited its turn, wins */
    if (ok && await send(combat, now)) return;
  }
  kept.set(combat.id, [...(kept.get(combat.id) ?? []), mine]);
  throw Object.assign(new Error(NOT_SAVED), { notSaved: true });
}
const sent = (id, change) => { const left = (kept.get(id) ?? []).filter(c => c !== change); if (left.length) kept.set(id, left); else kept.delete(id); };
async function save(combat, id, change, more = {}) {   /* more: records for the GM in the same write, by path under `turns` (`owe`, 0.72.0); they stand whoever plays the turn */
  change = keepManual(turns(combat).requests?.[id], change); if (!change || !Object.keys(change).length) return Object.keys(more).length ? write(combat, more) : undefined;   /* 0.54.0 (EB-7, EB-36): Play it myself is final; nothing writes over it */
  for (const k of ["note", "verdict", "changeVerdict"]) if (typeof change[k] === "string") change = { ...change, [k]: voiced(combat, change.tokenId ?? turns(combat).requests?.[id]?.tokenId, change[k]) };
  if (["state", "pos", "log"].some(k => k in change)) change = { ...change, since: clock() };   /* it moved on: the stall check counts from here */
  const tl = stamp(combat, id, change); if (tl) change = { ...change, tl };
  await write(combat, { [`requests.${id}`]: change, ...more, ...pausesOf(combat) }); }
const saveTurns = (combat, change) => write(combat, Object.fromEntries(Object.entries(stamped(combat, keepManualTurns(turns(combat).requests, change))).map(([k, v]) => { const m = /^requests\.([^.]+)\.note$/.exec(k); return [k, m ? voiced(combat, turns(combat).requests?.[m[1]]?.tokenId, v) : v]; })));
const request = (combat, id) => turns(combat).requests[id];
/* ---------- the score card's stamps (0.70.0, score.mjs) ----------
   Each rides in a write the runner's page makes anyway, never one of its own, and a fault here costs a stamp, never a turn. One clock: this page's. */
const waited = new Map(), pausedNow = new Map(), pauseEnds = new Map(), reloadedRuns = new Set();
/** A wait that leaves no state behind (k: "a" Auto's own pause, "p" a reaction question, "c" a choice), kept until the request's next stamp. */
const carry = (id, k, from) => { const c = waited.get(id) ?? {}; c[k] = (c[k] ?? 0) + (performance.now() - from); waited.set(id, c); };
function stamp(combat, id, change) {
  try {
    if (!isRunner()) return null;
    const stored = turns(combat).requests?.[id], v = tlEntry(stored, change, { auto: !!sceneOf(combat)?.tokens.get(stored?.tokenId)?.getFlag(ID, "auto"), carried: waited.get(id), reloaded: reloadedRuns.has(id) });
    if (!v) return null; waited.delete(id); reloadedRuns.delete(id); return { [Date.now().toString(36)]: v };
  } catch (e) { console.warn(`${ID} | score stamp`, e); return null; }
}
/** The same for a change written by keys: `requests.<id>.state` and `.pos` get their stamp; a request written whole has its own `at`. */
function stamped(combat, change) {
  try {
    const ids = {}; for (const [k, v] of Object.entries(change)) { const m = /^requests\.([^.]+)\.(state|pos)$/.exec(k); if (m) (ids[m[1]] ??= {})[m[2]] = v; }
    const out = { ...change, ...(Object.keys(change).length ? pausesOf(combat) : {}) };   /* never a write of its own: an empty change stays empty */
    for (const [id, c] of Object.entries(ids)) for (const [k, v] of Object.entries(stamp(combat, id, c) ?? {})) out[`requests.${id}.tl.${k}`] = v;
    return out;
  } catch (e) { console.warn(`${ID} | score stamp`, e); return change; }
}
/** The game was paused or went on (main.mjs): a pause that ended is written with the fight's next change. */
export function onGamePause(paused) {
  if (!isRunner()) return;
  for (const c of game.combats) {   /* one not begun yet too: it may begin while the game is paused */
    if (paused) { if (!pausedNow.has(c.id)) pausedNow.set(c.id, Date.now()); continue; }
    const from = pausedNow.get(c.id); pausedNow.delete(c.id); if (from) pauseEnds.set(c.id, [...(pauseEnds.get(c.id) ?? []), [from.toString(36), Date.now() - from]]); }
}
const pausesOf = (combat, at = "") => { if (game.paused && !pausedNow.has(combat.id)) pausedNow.set(combat.id, Date.now());   /* paused since before the fight was made, or before this page loaded: counted from its first write */
  const l = pauseEnds.get(combat.id); if (!l) return {}; pauseEnds.delete(combat.id); return Object.fromEntries(l.map(([k, ms]) => [`${at}pz.${k}`, ms])); };
/** When a turn began, for the score: the key its mark is written under. guess: found late (after a reload, a step back), so the time isn't its start. */
const turnMark = (combat, guess = false) => ({ [`marks.${Date.now().toString(36)}`]: `${combat.round}.${combat.combatant.id}${guess ? ".g" : ""}` });
/** The GM marks a monster's turn as wrong (0.70.0), or takes the mark back (kind null): one press in the History, or `api.fight.mark`. Read by score.mjs. */
export async function markWrong(combat, key, kind = null) {
  if (!game.user.isGM || !combat) return false; if (kind && !(kind in WRONG)) throw new Error(`Unknown kind "${kind}": use ${Object.keys(WRONG).join(", ")}.`);
  await saveTurns(combat, { [`wrong.${wrongKey(key)}`]: kind ? whole({ kind, at: Date.now(), by: game.user.name }) : gone() }); return true;
}
export const currentRequest = combat => currentOf(turns(combat).requests, combat.round, combat.combatant?.id);   /* only this turn's: an old unfinished one stays out of the way */
/** The last finished turn, if it left something for the GM to read. */
export const lastNote = combat => latestNote(turns(combat).requests);
/** A party member the GM plays (Rhea, 2026-11-09: "the option is OK to be there, but always have the default be unticked"): a character no player owns.
    Angel can run it like a monster, only when the GM ticks it; the module never ticks it. */
export const partyMember = actor => !!actor?.isOfType?.("character") && !actor.hasPlayerOwner && actor.alliance === "party";   /* a villain built as a character isn't one (0.18.0 review) */
/** A player's own character (0.40.0, F-2; Rhea, 2026-11-24: "If the player isn't there and controling a chat [character], then the option for
    Angel to take ofer should be there"): a party character a player owns. `ownerOnline`: one of its owning players is logged in now. */
export const playerChar = actor => !!actor?.isOfType?.("character") && !!actor.hasPlayerOwner && actor.alliance === "party";
export const ownerOnline = actor => game.users.some(u => !u.isGM && u.active && actor?.testUserPermission?.(u, "OWNER"));
/** Angel can stand in for a player's character while its player is away; once ticked it stays Angel's until the tick clears (her pick, 12:47 AM:
    when the player logs back in Angel finishes any turn in progress, and from the character's next turn it is theirs again: `playerBack`). */
export const standIn = t => playerChar(t?.actor) && (!ownerOnline(t.actor) || !!t.getFlag?.(ID, "back")?.pending);   /* a leftover tick never plays a logged-in player (0.40.0 review 3) */
/** Who Angel can run: a monster (any NPC, on either side) or a party member the GM plays. */
export const runnable = t => (!!t?.actor?.isOfType?.("npc") && !t.actor.hasPlayerOwner) || partyMember(t?.actor) || standIn(t);   /* 0.30.0 (R3-15): the module stops playing a monster once a player owns it */
/** On the party's side (a party member, or an NPC fighting with the party): fleeing off the map is a monster's escape, not theirs. */
const onParty = actor => actor?.alliance === "party";
/** What the thinker calls a character (0.18.0): never its name (the module's rule: no PC's name goes to the thinker), but its ancestry and class. */
const kindOf = actor => [actor?.ancestry?.name, actor?.class?.name].filter(Boolean).join(" ") || (actor?.type === "familiar" ? "familiar" : actor?.isOfType?.("npc") ? "companion" : "party member");
/** Only a monster's own kind of name goes to the thinker: an NPC no player owns. A character, a familiar or a player's companion (often named after its
    master or given a pet's name) goes as what it is (0.18.0 review). */
const nameFor = tok => tok.actor?.isOfType?.("npc") && !tok.actor.hasPlayerOwner ? tok.name : kindOf(tok.actor);
/** HP with temporary HP, for the history's "from 18 to 9" (kept on the step's record when damage is applied). */
const hpNow = tok => (tok?.actor?.hitPoints?.value ?? 0) + (tok?.actor?.hitPoints?.temp ?? 0);
const tokenOf = (combat, c) => c?.token ?? null;
/* a chance to stop before each stage, which the reload tests use */
function stepGate(stage, id) { return Hooks.call(`${ID}.step`, stage, id) !== false; }

/* ---------- the fight's scene ---------- */
/** The runner needs the fight on its canvas: reach, distance and targets all use it, and Visioner answers "observed" for tokens it can't find. Anyone
    activating another scene pulls this page along, so it's checked before everything that uses the canvas. */
async function ensureScene(combat, tok = null, { wait = FLOOR_MS, steal = true } = {}) {   /* tok: the one acting, whose own floor has to be the one in view (0.68.2) */
  if (!levelOf(tok)) return openScene(combat, tok);
  const release = takeFloor(tok);   /* counted as at work while it waits and turns the page */
  try {
    if (!(floorClaims.get(tok.id) === combat.id && onFightScene(combat) && inView(tok))) {
      const t0 = Date.now(); while (floorHeld(combat, tok)) { if (Date.now() - t0 < wait) { await sleep(200); continue; }
        if (!steal) return false;
        console.warn(`${ID} | the floor in view was held for ${FLOOR_MS / 1000} s; ${tok.id} takes it`); for (const id of [...floorClaims.keys()]) if (id !== tok.id && !sameFloor(sceneOf(combat).tokens.get(id) ?? tok, tok)) floorClaims.delete(id); }
    }
    floorClaims.set(tok.id, combat.id);   /* before the page turns, so nobody else starts on it meanwhile (review 2) */
    const open = await openScene(combat, tok); if (!open) floorClaims.delete(tok.id); return open;
  } finally { release(); }
}
async function openScene(combat, tok) {
  for (let tries = 0; tries < 3; tries++) {   /* a view can lose to an activation already on its way, so look again */
    if (onFightScene(combat) && inView(tok)) return true;
    const lv = levelOf(tok);
    try { await within(lv ? sceneOf(combat).view({ level: lv.id }) : sceneOf(combat).view(), SCENE_MS, "Opening the fight map took too long."); } catch (e) { console.error(`${ID} | scene`, e); return false; }
    await new Promise(r => setTimeout(r, 500));
  }
  return onFightScene(combat) && inView(tok);
}
/* One floor in view at a time (0.68.2, review 1): whoever turned the page to its floor keeps it until its check, its run or its packet is done, so a fight
   over two floors never has the view pulled away in the middle of a step. Only the one that has the view is ever waited for; a turn that waited for two
   minutes takes it (each stage of a step opens its own floor again), anything that can do without (`steal: false`) gives up instead. */
const FLOOR_MS = 120000, floorClaims = new Map(), floorJobs = new Map();
function floorHeld(combat, tok) {
  const mine = levelOf(tok), scene = sceneOf(combat);
  for (const [id, fight] of [...floorClaims]) { const at = turns(game.combats.get(fight) ?? combat).requests ?? {};
    if (!(floorJobs.get(id) > 0 || [...judging, ...running].some(x => at[x]?.tokenId === id))) { floorClaims.delete(id); continue; }
    const t = scene?.tokens.get(id); if (t && id !== tok.id && levelOf(t)?.id !== mine.id) return true; }
  return false;
}
/** Marks a token as at work on its floor until the function it returns is called. */
function takeFloor(tok) {
  if (!levelOf(tok)) return () => {};
  let open = true; floorJobs.set(tok.id, (floorJobs.get(tok.id) ?? 0) + 1);
  return () => { if (!open) return; open = false; const n = floorJobs.get(tok.id) - 1; if (n > 0) floorJobs.set(tok.id, n); else floorJobs.delete(tok.id); };
}
/** Keeps a token's floor in view while `fn` runs (a packet, a check): `fn` turns to it with `ensureScene` first. */
async function holdFloor(tok, fn) { const release = takeFloor(tok); try { return await fn(); } finally { release(); } }
/** The page goes to the floor of whoever's turn it is, once nobody works on another: the others on it go on noticing (0.68.2, review 5). */
async function followTurn(combat) {
  const tok = isRunner() && combat?.started ? combat.combatant?.token : null; if (!levelOf(tok)) return;
  const now = () => game.combats.get(combat.id)?.combatant?.token?.id === tok.id;
  for (let t = 0; t < 60 && now(); t++) { if (await ensureScene(combat, tok, { wait: 0, steal: false })) return; await sleep(1000); }
}
/** Is this token's own floor the one this page is looking at? Its light, its cover (Visioner's) and its creatures are drawn only then. */
const inView = tok => { const lv = levelOf(tok); return !lv || canvas.level?.id === lv.id; };
const within = (work, ms, words) => { let timer; return Promise.race([work, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(words)), ms); })]).finally(() => clearTimeout(timer)); };

/* ---------- what a monster perceives ---------- */
/* Worked out here rather than asked of Visioner: with its automatic system off it answers "observed" for a pair with no record, walls or no walls, and a monster
   token isn't a vision source. So: core's own sight and sound tests on the fight scene, the light at the target, the monster's senses, then Visioner's record on top. */
const onFightScene = combat => canvas.ready && canvas.scene?.id === sceneOf(combat)?.id;
/** The monster's Strikes with the ids plans use. */
/* 0.46.0 (live test): a legacy spell and its remastered name are the same spell for Counterspell (a monster's Magic Missile, a wizard's Force Barrage) */
const RENAMED = { "magic-missile": "force-barrage" };
const sameSpellSlug = (a, b) => !!a && !!b && (a === b || (RENAMED[a] ?? a) === (RENAMED[b] ?? b));
const strikesWithIds = actor => { const list = (actor.system.actions ?? []).filter(a => a.type === "strike" && (actor.isOfType?.("npc") || (a.ready !== false && a.visible !== false))),   /* a character's Strike with a stowed weapon isn't ready; an NPC's always counts (a Goblin's worn shortbow shoots) */ ids = strikeIds(list.map(a => ({ slug: a.slug ?? a.item?.id, ranged: !!a.item?.isRanged }))); return list.map((a, i) => ({ id: ids[i], strike: a })); };
const conditionsOn = actor => (actor.conditions?.active ?? []).map(c => c.slug);
const squareOf = (tok, scene) => { const px = scene.grid.size, d = scene.dimensions; return [Math.round((tok.x - d.sceneX) / px), Math.round((tok.y - d.sceneY) / px)]; };
/** Where a token really is for distances, as PF2e's `distanceTo` measures it (its `mechanicalBounds`, PF2e 8.7.0): { pos, span } in squares, pos fractional
    when it sits off the grid (a Small creature dropped between squares), span its real width. A Tiny token counts as the whole square holding its top-left
    corner. Routes, occupancy and the square the thinker is told use squareOf and sizeOf. Rounded to a millionth so pixel arithmetic can't land a hair off a
    whole square. */
const placeOf = (tok, scene) => {
  const px = scene.grid.size, d = scene.dimensions, f = v => Math.round(v * 1e6) / 1e6, x = f((tok.x - d.sceneX) / px), y = f((tok.y - d.sceneY) / px), w = Number(tok.width) || 1;
  return (tok.isTiny ?? w < 1) ? { pos: [Math.floor(x), Math.floor(y)], span: 1 } : { pos: [x, y], span: Math.max(1, w) };
};
/** Is the token off the grid (its top-left corner between squares)? Its square is then the one it rounds to, while distances are from where it is. */
const offGrid = (tok, scene) => { const { pos } = placeOf(tok, scene); return !Number.isInteger(pos[0]) || !Number.isInteger(pos[1]); };
/** How many squares a side a token covers: 1 for Medium and smaller, 2 for Large... */
const sizeOf = tok => Math.max(1, Math.round(tok.width ?? 1));
const same = (a, b) => a?.[0] === b?.[0] && a?.[1] === b?.[1];
function lightOn(point, scene) {   /* point: with its elevation, so a cellar the map darkens reads as dark and the room over it doesn't (0.68.2) */
  const fx = canvas.effects, sources = [], dark = !severalFloors(scene) ? NaN : Number(fx.getDarknessLevel?.({ x: point.x, y: point.y, elevation: point.elevation ?? 0 }));
  for (const s of fx.darknessSources ?? []) if (s.active && s.shape?.contains?.(point.x, point.y)) sources.push({ darkness: true });
  for (const s of fx.lightSources ?? []) { if (!s.active || s instanceof foundry.canvas.sources.GlobalLightSource || !s.shape?.contains?.(point.x, point.y)) continue; sources.push({ reach: Math.hypot(point.x - s.x, point.y - s.y) <= (s.data?.bright ?? 0) ? "bright" : "dim" }); }
  return lightAt({ sceneLevel: Number.isFinite(dark) ? 1 - dark : scene.lightLevel, sources });
}
function enemiesOf(scene, tok) { return scene.tokens.contents.filter(t => t.id !== tok.id && !t.hidden && isLead(t) && t.actor?.isOfType?.("creature") && t.object && t.actor.isEnemyOf?.(tok.actor) && seesFloor(tok, t)); }
/** How one monster perceives any one creature on the fight's map, enemy or not (0.25.0: fight memory asks it of allies and of whoever did a thing).
    Returns a function of the other token. Needs the fight on this page's canvas. */
function senser(combat, tok, memory = {}) {
  const scene = sceneOf(combat), me = tok.actor, conds = conditionsOn(me), level = levelOf(tok), blocked = (type, a, b) => wallHit(type, a, b, level);   /* its own floor's walls (0.68.2) */
  const vis = game.modules.get(VISIONER)?.active ? game.modules.get(VISIONER).api : null, avs = !!vis && !!game.settings.get(VISIONER, "autoVisibilityEnabled") && scene.tokenVision !== false;   /* 0.55.0 (EB-40): with token vision off Visioner stores "observed" for every pair, so its word is not taken there */
  const senses = sensesOf([...(me.perception?.senses ?? [])], { deafened: conds.includes("deafened") }), below = isBelow(tok);   /* burrowed: only tremorsense reaches it (0.16.0) */
  const beliefs = turns(combat).pointed?.[tok.id] ?? {};
  return t => {
    if (!seesFloor(tok, t)) return { id: t.id, token: t, state: "unnoticed", by: null, looks: false, raw: "unnoticed", distance: Infinity, square: squareOf(t, scene) };   /* on another floor, or under its roof (0.68.2) */
    /* a troop senses from, and is sensed at, every one of its tokens (0.67.0, 0.67.1) */
    const pairs = [tok, ...partsOf(tok)].filter(x => x.object).flatMap(x => [t, ...partsOf(t)].filter(y => y.object).map(y => [x.object, y.object])), open = type => pairs.some(([x, y]) => !blocked(type, x.center, y.center));
    const to = t.object.center, distance = Math.min(...pairs.map(([x, y]) => x.distanceTo(y))), theirs = conditionsOn(t.actor);
    const own = perceiveOne({ senses, blinded: conds.includes("blinded"), dazzled: conds.includes("dazzled"), sees: open("sight"), heard: open("sound"), light: lightOn({ x: to.x, y: to.y, elevation: Number(t.elevation) || 0 }, scene), distance, invisible: theirs.includes("invisible"), concealed: theirs.includes("concealed"), stored: vis?.getVisibility(tok.id, t.id) ?? null, avs, known: !!memory[t.id], below, aloft: heightUp(t) > 0, selfAloft: heightUp(tok) > 0 });
    /* Point Out (0.30.0, design review 15): a creature an ally pointed out is hidden to it at the square it believes, only while its own senses
       give it no square; `raw` is what its own senses say, and a believed square can be wrong (`wrong`, never sent to a thinker) */
    const seen = withBelief(own, beliefs[t.id] ?? null);
    if (seen.pointed) return { id: t.id, token: t, state: "hidden", by: "pointed", raw: own.state, pointed: true, wrong: seen.wrong, height: (Number(beliefs[t.id].height) || 0) - baseOf(tok), distance: seen.wrong ? squareFeet(squareOf(tok, scene), seen.square) : distance, square: seen.square };
    return { id: t.id, token: t, state: own.state, by: own.by, looks: !!own.looks, raw: own.state, distance, square: squareOf(t, scene) };
  };
}
/** Does a wall stop movement, sight or sound between two points? level: the floor whose walls count; without it Foundry asks the floor this page is
    looking at. */
const wallHit = (type, a, b, level = null) => !!CONFIG.Canvas.polygonBackends[type].testCollision(a, b, { mode: "any", type, ...(level ? { level } : {}) });
/** Every creature against this monster, with how it stands to each. Needs the fight on this page's canvas. */
function sense(combat, tok, memory = {}) { const one = senser(combat, tok, memory); return enemiesOf(sceneOf(combat), tok).map(one); }
const healthWords = () => healthEntries(game.settings.get("pf2e-hud", "healthStatusData"), game.i18n.localize("pf2e-hud.health-status.default"));
/* dead: core's Dead status, or a monster at 0 HP that isn't dying or unconscious (PF2e's NPCs die at 0); anyone else at 0 HP is "Down" */
const isDeadNow = actor => !!actor.statuses?.has?.("dead") || (actor.type === "npc" && (actor.hitPoints?.value ?? 1) <= 0 && !actor.hasCondition?.("dying") && !actor.hasCondition?.("unconscious"));
const wordsFor = actor => { try { return healthWord(actor.hitPoints ?? {}, healthWords(), { dead: isDeadNow(actor) }); } catch { const h = actor.hitPoints; return h?.max ? (h.value <= 0 ? (isDeadNow(actor) ? "Dead" : "Down") : h.value >= h.max ? "Unhurt" : "Hurt") : null; } };   /* PF2e HUD may be off or renamed its setting */
function gearOf(actor, people = null) {
  /* what it looks like: never a rune or an item's hidden name. PF2e builds "+1 Striking Longsword" from the runes; the source name is the plain one. */
  /* 0.55.0 (EBS-15): a name a player gave an item that holds a party member's name goes as the kind of item it is (its base item), or the item's type */
  const named = n => people && (g => g.unknown.length || g.ambiguous.length)(noteForThinker(String(n ?? ""), people.map(p => ({ names: p.names, label: null }))));
  const plain = i => i.system?.baseItem ? String(i.system.baseItem).replace(/-/g, " ") : i.type === "armor" ? "armor" : i.type;
  const show = i => { const n = i.isIdentified === false ? (i.system.identification?.unidentified?.name ?? i._source?.name ?? i.name) : (i._source?.name ?? i.name); return named(n) ? plain(i) : n; };
  return [...(actor.itemTypes?.weapon ?? []).filter(i => i.system.equipped?.carryType === "held"), ...(actor.itemTypes?.shield ?? []).filter(i => i.system.equipped?.carryType === "held"), ...(actor.itemTypes?.armor ?? []).filter(i => i.isWorn)].map(show);
}
/** 0.47.1 (F1): the scene's plain closed doors (not locked, not secret), as { id, c: [ax, ay, bx, by] } in square corners, for an Interact that opens one. */
function closedDoors(scene, lv = null) {
  const d = scene.dimensions, px = scene.grid.size, ox = d.sceneX, oy = d.sceneY, r = v => Math.round(v * 100) / 100;
  return wallsOn(scene, lv).filter(w => w.door === CONST.WALL_DOOR_TYPES.DOOR && w.ds === CONST.WALL_DOOR_STATES.CLOSED && w.move !== CONST.WALL_MOVEMENT_TYPES.NONE)
    .map(w => ({ id: w.id, c: [r((w.c[0] - ox) / px), r((w.c[1] - oy) / px), r((w.c[2] - ox) / px), r((w.c[3] - oy) / px)] }));
}
/** 0.47.1 (F5): quickened by Haste and nothing else, with no Strike or Stride done yet this turn: its extra action is only for a Strike or a Stride. */
function hasteOnly(actor, req, prior = []) {
  if (!actor.hasCondition?.("quickened")) return false;
  const fx = actor.itemTypes?.effect ?? [], haste = fx.some(e => /(^|-)haste$/.test(e.slug ?? "") || /^Spell Effect: Haste$/i.test(e.name ?? ""));
  if (!haste) return false;
  /* review: a recheck in the middle of a plan also counts the plan's own steps carried out so far (prior) */
  return ![...(req?.done ?? []), ...prior].some(s => !s?.power && !s?.of && (s?.do === "strike" || s?.do === "stride" || s?.fromStride));   /* a power's own Stride isn't the Stride action (0.75.0) */
}
/* The actions stunned took at this turn's start: Angel's Conditions Manager does stunned since its 0.7.0 (cm-6) and answers through its API; else
   PF2e Workbench's flag, read from the data, because getFlag throws for a module that is off (0.48.1: with Workbench off, as in a world without it,
   every fight-start look and Angel turn failed with "Flag scope is not valid or not currently active"). */
function stunTaken(actor, combat) {
  const cm = game.modules.get(CONDITIONS_MANAGER), api = cm?.active ? cm.api : null;
  if (typeof api?.stunReductionOf === "function") return Number(api.stunReductionOf(actor, combat)) || 0;
  const r = actor.flags?.[WORKBENCH]?.stunReduction;
  return r && r.combat === combat.id && r.round === combat.round ? Number(r.reducedBy) || 0 : 0;
}
function actionsOf(actor, combat) {
  const n = s => actor.getCondition?.(s)?.value ?? 0, reduced = stunTaken(actor, combat);
  return actionsFor({ quickened: actor.hasCondition?.("quickened"), slowed: n("slowed"), stunned: n("stunned"), reduced });
}
/* Ammunition (Rhea, 2026-11-08: "Module takes 1 Arrow itself"). PF2e Ranged Combat 8.0.7 reads a monster's ammunition one short (it sees 1 Arrow as none)
   and its shot then takes 2 (a player's takes 1: tested with Valeros). So on a monster's shot the module turns Ranged Combat's counting off with its own
   "skip-post-processing" roll option and takes the weapon's expend itself, from the stack Ranged Combat's check chose. Its check before the shot still
   reads one short, so the last Arrow can't be fired: `shotsLeft` is what that check lets through, read from Ranged Combat itself so it follows its
   version. Without Ranged Combat, PF2e's own count (an NPC's attack has no ammunition linked, so nothing is counted or taken). */
const RANGED = "pf2e-ranged-combat", rangedOn = () => !!game.modules.get(RANGED)?.active;
let rangedSystem = null;
async function rangedWeapons() { if (!rangedOn()) return null; try { rangedSystem ??= (await import(foundry.utils.getRoute(`modules/${RANGED}/scripts/weapons/system.js`))).WeaponSystem; return rangedSystem; } catch (e) { console.warn(`${ID} | Ranged Combat`, e); return null; } }
/** What a Strike's shots use: null if nothing is counted, otherwise { shotsLeft, ammo (its name), stack (the item id it takes from), expend }. */
export async function ammoOf(actor, strike) {
  const item = strike.item; if (!item?.isRanged) return null;
  if (actor.type === "npc" && rangedOn()) {
    const W = await rangedWeapons(); let w = null; try { w = W?.transformWeapon(actor, item); } catch (e) { console.warn(`${ID} | Ranged Combat weapon`, e); }
    if (!W || !w) return { shotsLeft: null, unreadable: true };   /* Ranged Combat changed: it counts this shot itself, and the GM is told */
    if (w.expend == null || w.expend <= 0) return null;
    if (w.isRepeating || w.capacity > 0 || w.reloadActions > 0) return null;   /* weapons it loads: its own loading rules, not counted here */
    /* the stack its check will take from: the selected one (even when it reads it as empty), or the only usable one; several with none chosen,
       Ranged Combat would ask which, where nobody can answer, so no shot until the GM picks one */
    const all = w.compatibleAmmunition ?? [], usable = all.filter(a => a.quantity > 0), sel = w.selectedInventoryAmmunition;
    const pick = sel ? all.find(a => a.id === sel.id) ?? sel : usable.length === 1 ? usable[0] : null;
    if (!pick) return { shotsLeft: 0, ammo: usable.length ? "several kinds, none chosen in Ranged Combat" : (all[0]?.name ?? "ammunition"), stack: null, expend: w.expend };
    const uses = pick.quantity > 0 ? (pick.calculateTotalRemainingUses?.() ?? pick.quantity) : 0;
    return { shotsLeft: Math.max(0, Math.floor(uses / w.expend)), ammo: pick.name ?? "ammunition", stack: pick.id, expend: w.expend };
  }
  const expend = item.system?.expend ?? 0, a = item.ammo; if (!(expend > 0) || !a) return null;
  const left = a.isOfType?.("ammo") && a.system.uses?.max > 1 ? a.system.uses.value + (a.quantity - 1) * a.system.uses.max : a.quantity;
  return { shotsLeft: Math.max(0, Math.floor(left / expend)), ammo: a.name, stack: null, expend };   /* 0.58.0 (EB-54): an empty stack with uses read below 0 */
}
/** A Strike Ranged Combat refused this turn counts as having no shots for the rest of it, so a re-plan can't try it again (turns.noShot). */
const shotsFor = (combat, tok, id, m) => { const b = combat ? turns(combat).noShot?.[tok.id] : null; return b?.round === combat.round && b.items?.includes(id) ? 0 : m?.shotsLeft; };
const ammoFields = (m, left) => m && !m.unreadable ? { shotsLeft: left, ammo: m.ammo, ...(m.stack ? { stack: m.stack } : {}) } : {};
/** Take a monster's shot's ammunition from the stack (uses first, then the stack), as Ranged Combat would for one shot. */
async function takeAmmo(actor, ammo) {
  const it = ammo?.stack ? actor.items.get(ammo.stack) : null; if (!it) return null;
  let q = it.quantity, u = it.system.uses?.value ?? 1; const max = it.system.uses?.max ?? 1;
  for (let n = ammo.expend; n > 0 && q > 0; n--) { u -= 1; if (u <= 0) { q -= 1; u = max; } }
  await it.update({ "system.quantity": Math.max(0, q), ...(max > 1 ? { "system.uses.value": u } : {}) });
  return Math.max(0, q);
}
const rangedLoads = () => { try { return rangedOn() && !!game.settings.get(RANGED, "preventFireNotLoadedNPC"); } catch { return false; } };
/** Reloading (0.75.0): how many Interacts a Strike's weapon takes to load, by its reload trait, and how many it still owes now. A weapon in hand when the
    fight starts is loaded. Only a monster's: PF2e keeps a character's own loaded rounds. Not a repeating weapon or one with a capacity, nor when
    Ranged Combat holds monsters to its own loading (its setting "preventFireNotLoadedNPC", off as it comes). Kept at `turns.loaded.<token>.<Strike>`, the Interacts owed. */
function reloadOf(actor, combat, tok, { id, strike }) {
  if (actor.type !== "npc" || rangedLoads()) return {};
  const traits = strike.item?.system?.traits?.value ?? [], n = Number(traits.map(t => /^reload-(\d+)$/.exec(t)?.[1]).find(Boolean)) || 0;
  if (!n || traits.some(t => t === "repeating" || /^capacity-/.test(t))) return {};
  const owed = combat && tok ? Number(turns(combat).loaded?.[tok.id]?.[id]) || 0 : 0;
  return { reload: n, ...(owed ? { unloaded: owed } : {}) };
}
async function strikesOf(actor, combat = null, tok = null) {
  const out = []; for (const { id, strike: a } of strikesWithIds(actor)) {
    if (droppedWeapon(actor, a)) continue;   /* its weapon lies on the ground (a Release): "you.dropped" says so */
    let damage = null; try { damage = await a.damage({ getFormula: true }); } catch (e) { console.warn(`${ID} | damage formula`, e); }
    const { reload, unloaded } = reloadOf(actor, combat, tok, { id, strike: a });
    out.push({ id, name: a.label, ...(sheathedWeapon(actor, a) ? { sheathed: true, ...(handsFor(weaponOf(actor, a)) === 2 ? { hands: 2 } : {}) } : {}), ...(reload ? { reload } : {}), ...(unloaded ? { toLoad: unloaded } : {}), ...(weaponOf(actor, a)?.system?.usage?.value === "held-in-one-plus-hands" ? { bothHands: true } : {}), mod: strikeMods(a.variants.map(v => v.label)), reach: actor.getReach({ action: "attack", weapon: a.item }), ...(a.item?.isRanged ? { range: a.item.range?.increment ?? null, maxRange: a.item.range?.max ?? null } : {}), damage: typeof damage === "string" ? damage : null, traits: (a.traits ?? []).map(t => t.name).filter(t => t !== "attack"), effects: a.item?.system?.attackEffects?.value ?? [], ...(await ammoOf(actor, a).then(m => ammoFields(m, shotsFor(combat, tok, id, m))).catch(() => ({}))) });
  } return out;
}
const localize = k => game.i18n.localize(k);
/** An item's text with PF2e's shared texts put in (Constrict's own words are one @Localize link), its other links left as they are. */
const localized = html => String(html ?? "").replace(/@Localize\[([^\]]+)\]/g, (_, k) => localize(k));
/** What the Conditions Manager would do with a save against this item (its `api.saveReads`, 0.73.0), asked only when a plan is checked; null without it. */
const readsOf = item => () => { try { return cmApi()?.saveReads?.(item) ?? null; } catch (e) { console.warn(`${ID} | save reads`, e); return null; } };
/** Its recharge, kept on the actor (flags[ID].recharge[id] = { combat, round }): { rechargeRound } while that fight is still before that round. */
function rechargeOf(actor, id) {
  const r = actor.getFlag?.(ID, "recharge")?.[id]; if (!r) return {};
  const c = game.combats?.get(r.combat); return c && (c.round ?? 0) < r.round ? { rechargeRound: r.round } : {};
}
/** How long an item is out of use after it is used (wording.mjs, 0.67.0), PF2e's own frequency aside, told apart from its creature's other abilities. */
const waitOf = (item, actor = item.actor) => abilityWait(item.system?.description?.value, item.name, { frequency: !!item.system?.frequency, others: (actor?.itemTypes?.action ?? []).filter(i => i !== item).map(i => i.name) });
/** A critical hit with a Strike gives back what its text says (0.67.0: a dragon's Draconic Momentum recharges its breath), and the GM is told. */
async function critRecharge(combat, id, tok) {
  const actor = tok.actor, waiting = abilityList(actor).filter(a => a.rechargeRound); if (!waiting.length) return;
  const found = (actor.itemTypes?.action ?? []).map(i => critRecharges(i.system?.description?.value, waiting.map(a => a.name))).filter(Boolean), ready = waiting.filter(a => found.some(f => f.names.includes(a.name)));
  const unsure = found.find(f => f.unsure)?.unsure, choice = found.find(f => f.choice)?.choice;
  if (!ready.length) return unsure ? addNote(combat, id, `A critical hit recharges something of ${tok.name}'s, and I can't tell which: "${unsure}"`) : undefined;
  await actor.setFlag(ID, "recharge", Object.fromEntries(ready.map(a => [a.id, { combat: combat.id, round: 0 }])));
  await addNote(combat, id, `The critical hit recharged ${listWords(ready.map(a => a.name))}: ${tok.name} can use it again.${choice ? ` Its text gives a choice, and I took the recharge: "${choice}"` : ""}`);
}
/** Something the runner couldn't write down, said to the GM instead of only the console (0.67.0): what is hers to keep in mind. */
const unkept = (combat, id, e, what, i = null) => { console.warn(`${ID} | not kept`, e); return (i != null ? leave(combat, id, i, `I couldn't keep ${what}.`, null) : addNote(combat, id, `I couldn't keep ${what}.`)).catch(() => {}); };   /* i: the step it is hers to mind for (0.72.0) */
/** After a use: roll the recharge and keep it (once a step: the record says so), with a line for the GM. */
async function startRecharge(combat, id, i, ab, tok, record, get) {
  const wait = ab.item && waitOf(ab.item, tok.actor); if (!wait || get().recharge) return;
  /* the ones it puts out of use: itself, unless its text names only another ("can't use Consume Light again") */
  const key = x => String(x).replace(/[^\p{L}\p{N}]+/gu, " ").trim().toLowerCase(), out = [...(wait.own === false ? [] : [ab]), ...abilityList(tok.actor).filter(a => a.id !== ab.id && (wait.on ?? []).some(n => key(n) === key(a.name)))]; if (!out.length) return;
  const roll = await new Roll(wait.dice).evaluate(), n = roll.total * wait.times, round = (combat.round ?? 0) + n, dice = /d/.test(wait.dice);
  await record({ recharge: { round, total: n } });
  await tok.actor.setFlag(ID, "recharge", Object.fromEntries(out.map(a => [a.id, { combat: combat.id, round }])));
  /* 0.67.0: a card only when dice were rolled: a wait of a fixed length is on the ability's own card already */
  if (dice) try { await roll.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `<p>${esc(n > LONG_WAIT ? `${listWords(out.map(a => a.name))}: can't be used again this fight (${wait.dice}).` : `${listWords(out.map(a => a.name))}: can't be used again for ${n} round${n === 1 ? "" : "s"} (${wait.dice}${wait.times > 1 ? ` × ${wait.times}` : ""}), until round ${round}.`)}</p>` }); } catch (e) { console.warn(`${ID} | recharge`, e); }
}
/* 0.51.1 (u-203; Rhea at the Darkmoon Vale table, 2026-12-05: "why do that instead of raise shield?"): Raise a Shield lasts until the start of the
   creature's next turn, so on its own turn a raise made before that turn began has ended by the rules, whatever PF2e still holds. Seen: a party
   member's packet read her shield as up at two of her turns with no raise in that fight, so Raise a Shield was refused as "raised already". `began`
   is the epoch time the turn's first request was made (`Date.now()` on the runner's page: `clock()` counts from the server's launch, while an
   effect's `_stats.createdTime` is epoch time on the server; the live test caught that, 0.51.1); only PF2e's own Raise a Shield effect is judged. Known limit (0.51.1 review 2, R1):
   PF2e's `raised` flag doesn't say what set it, so a shield held up by something else while a stale raise effect also sits on it reads down, and
   the plan may spend an action raising it again (harmless: it was up). An effect with no creation time counts as made this turn (PF2e's word stands). */
const RAISE_EFFECT = "Compendium.pf2e.equipment-effects.Item.2YgXoHvJfrDHucMr";
const raiseEffects = actor => (actor?.itemTypes?.effect ?? []).filter(e => e.slug === "raise-a-shield" || e.sourceId === RAISE_EFFECT);
/** The Raise a Shield effects on it made before this turn began (none without `began`). */
const staleRaises = (actor, began) => began ? raiseEffects(actor).filter(e => (e._stats?.createdTime ?? Infinity) < began) : [];
/** Whether its shield is up now by the rules: PF2e says so, and not only because of a raise made before this turn began. */
function shieldUp(actor, began) {
  if (!actor?.attributes?.shield?.raised) return false;
  const raises = raiseEffects(actor); if (!began || !raises.length) return true;
  return raises.length > staleRaises(actor, began).length;
}
/** The monster's abilities (its action items) with the ids plans use: the slug, or the name made into one, with -2 and so on when two share it. kind is
    action, free, reaction or passive; cost the actions an action takes; usesLeft what its frequency has left (null if it has none); followUp the check a
    Grab, Knockdown, Push or Pull rolls (FOLLOW_UPS), with `effect` the word a Strike's effects list for it. */
function abilityList(actor, began = null) {
  const seen = new Map();
  const own = [...(actor.itemTypes?.action ?? []), ...(actor.isOfType?.("npc") ? [] : (actor.itemTypes?.feat ?? []).filter(i => ["action", "free", "reaction"].includes(i.system.actionType?.value)))];   /* a character's actions are mostly feats (0.18.0 review) */
  const strikeNames = strikesWithIds(actor).map(({ strike }) => String(strike.label ?? strike.item?.name ?? ""));
  const asksFor = i => { const raw = localized(i.system.description?.value); return /\bRequirement/i.test(raw) ? needsFor(needsOf(readable(raw, { marks: true })), strikeNames) : null; };   /* 0.75.0 */
  const list = own.map(i => {
    const slug = i.slug ?? game.pf2e.system.sluggify(i.name), n = (seen.get(slug) ?? 0) + 1; seen.set(slug, n);
    const kind = i.system.actionType?.value ?? "passive", f = i.system.frequency;
    return { item: i, id: n === 1 ? slug : `${slug}-${n}`, name: i.name, kind, cost: kind === "action" ? (i.actionCost?.value ?? i.system.actions?.value ?? 1) : kind === "free" ? 0 : null,
      traits: [...(i.system.traits?.value ?? [])], usesLeft: f ? (f.value ?? f.max ?? null) : null, followUp: FOLLOW_UPS[slug] ?? null, effect: FOLLOW_UPS[slug] ? slug : null, ...((q => q ? { needs: q } : {})(!FOLLOW_UPS[slug] && ["action", "free"].includes(kind) ? asksFor(i) : null)), ...((w => w && w.own !== false)(waitOf(i, actor)) ? { waits: true } : {}), ...effectsOfAbility(actor, i, slug), ...rechargeOf(actor, n === 1 ? slug : `${slug}-${n}`) };
  });
  /* 0.75.0: a power that is only moves and a Strike (Pounce, Sudden Charge, Gallop) is done as they are, when nothing else reads it */
  const gait = speedsFor(actor), blows = strikesWithIds(actor).map(({ id, strike }) => ({ id, name: String(strike.label ?? strike.item?.name ?? ""), ranged: !!strike.item?.isRanged }));
  for (const a of list) if (a.item && ["action", "free"].includes(a.kind) && !a.followUp && cardOnly(a)) { const q = partsFor(powerParts(readable(localized(a.item.system.description?.value))), { strikes: blows, speeds: gait }); if (reloadsIn(readable(localized(a.item.system.description?.value)))) a.loads = true; if (q) a.parts = lessToggled(q, a.item.system.rules ?? [], (d, o) => !!actor.rollOptions?.[d]?.[o]); }
  /* A Strike can list Grab or Knockdown with no matching item on the creature (PF2e's attack effects don't need one): it can still use it, as the rules say */
  /* a Strike whose weapon lies on the ground lends none (u-141, 0.39.9; Rhea, 2026-11-18): the follow-up goes with the Strike that is gone */
  for (const { strike } of strikesWithIds(actor)) for (const e of droppedWeapon(actor, strike) ? [] : strike.item?.system?.attackEffects?.value ?? []) {
    if (!FOLLOW_UPS[e] || list.some(a => a.id === e)) continue;
    const free = e.startsWith("improved-");
    list.push({ item: null, id: e, name: e.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" "), kind: free ? "free" : "action", cost: free ? 0 : 1, traits: [], usesLeft: null, followUp: FOLLOW_UPS[e], effect: e });
  }
  /* 0.48.0 (the 2026-11-25 playtest's F9: a monster's Shield Block could never happen): Raise a Shield, the basic action, for a creature holding a shield
     that isn't broken (Player Core: 1 action, the shield's circumstance bonus to AC until the start of its next turn) */
  const sh = actor.attributes?.shield;
  if (sh?.itemId && !sh.broken && !sh.destroyed && (sh.ac ?? 0) > 0) {
    /* the live test (Hobgoblin Soldier): a stat block's own "Raise a Shield" action (id raise-a-shield, run as a self-effect) gives way to the real one,
       which carries the shield's numbers and goes through PF2e's own action */
    for (let k = list.length - 1; k >= 0; k--) if (list[k].id === "raise-a-shield" || list[k].item?.slug === "raise-a-shield") list.splice(k, 1);
    list.push({ item: null, id: "raise-a-shield", name: "Raise a Shield", kind: "action", cost: 1, traits: [], usesLeft: null, followUp: null, effect: null, raiseShield: { raised: shieldUp(actor, began), ac: sh.ac ?? 0, hardness: sh.hardness ?? 0, block: reactionsFor(actor).some(x => x.slug === "shield-block") } });
  }
  /* 0.65.0 (the Darkmoon Vale game, item 4): Battle Medicine and healing potions or elixirs run end to end for the creature using them */
  const bm = list.find(a => a.item?.slug === "battle-medicine");
  if (bm) { const med = actor.skills?.medicine, pick = medicineDc(Number(med?.mod), medicineRank(actor, med));
    bm.medicine = { toolkit: hasToolkit(actor), reach: 5, ...(pick ?? {}), mod: Number(med?.mod) || 0 }; }
  const bySlug = new Map();
  for (const i of actor.itemTypes?.consumable ?? []) {
    const dmg = i.system?.damage, q = Number(i.quantity ?? i.system?.quantity) || 0;
    if (q <= 0 || dmg?.kind !== "healing" || !dmg.formula || !["potion", "elixir"].includes(i.system?.category)) continue;
    const slug = i.slug ?? game.pf2e.system.sluggify(i.name), was = bySlug.get(slug), held = i.system?.equipped?.carryType === "held";
    if (was) { was.usesLeft += q; if (held) { was.item = i; was.consumable.held = true; was.cost = 1; } continue; }
    const reach = Number(actor.getReach?.({ action: "interact" })), e = { item: i, id: `use-${slug}`, name: i.name, kind: "action", cost: held ? 1 : 2, traits: ["manipulate"], usesLeft: q, followUp: null, effect: null,
      consumable: { formula: dmg.formula, vitality: dmg.type === "vitality", held, reach: Number.isFinite(reach) && reach > 0 ? reach : 5 } };
    bySlug.set(slug, e); list.push(e);
  }
  /* 0.49.0 (cm-7, Rhea 2026-11-30: "if the encounter runner is running a monster, then the conditions mod supersedes control of the condition over to
     it where appropriate"): Retch and Escape are choices, so its own plan steps; Angel's Conditions Manager reads their cards (hand-overs) */
  const cm = cmApi();
  if (cm) {
    const sick = actor.getCondition?.("sickened"), rec = sick ? (cm.dcsOf?.(actor) ?? []).find(d => d.slug === "sickened" && d.dc) : null;
    if (sick && rec && cmDoes("retch")) list.push({ item: null, id: "retch", name: "Retch", kind: "action", cost: 1, traits: [], usesLeft: null, followUp: null, effect: null, retch: { dc: rec.dc, value: sick.value ?? 1 } });
    if (cmDoes("escape") && ["grabbed", "restrained", "immobilized"].some(c => actor.hasCondition?.(c))) list.push({ item: null, id: "escape", name: "Escape", kind: "action", cost: 1, traits: [], usesLeft: null, followUp: null, effect: null, escape: true });
  }
  return list;
}
/** An ability's own healing of itself (0.65.0): the formula of its one healing @Damage link when its text says it regains Hit Points and holds no
    other roll, check, save or effect link; else null. */
export function selfHealOf(raw) {
  const t = String(raw ?? ""), dmg = [...t.matchAll(/@Damage\[((?:[^\[\]]|\[[^\]]*\])*)\]/g)];
  if (dmg.length !== 1 || /@Check\[|@Template\[|@UUID\[Compendium\.pf2e\.[\w-]*effects/.test(t) || !/\bregains?\b/i.test(t.replace(/<[^>]+>/g, " ")) || /\b(?:target|an? ally|allies|another)\b/i.test(t.replace(/<[^>]+>/g, " "))) return null;
  const inner = dmg[0][1].split("|")[0], m = /^\(?(.+?)\)?\[(?:[\w-]+,)?healing\]$/.exec(inner.trim());
  return m ? { formula: m[1] } : null;
}
/* 0.65.0: Battle Medicine's needs and leftovers. The immunity is PF2e's own effect, made with this healer as its origin; one with no origin counts
   against every healer (made by hand from the feat's link). */
const BM_IMMUNE = "Compendium.pf2e.feat-effects.Item.2XEYQNZTCGpdkyR6";
/** Medicine rank for Battle Medicine's DC (0.65.0, review 1): a character's own rank; an NPC's Statistic has none (null in PF2e 8.7.2), so a creature
    with the feat counts as trained at least, and a modifier well above its level as expert (level + 8) or master (level + 12): a guess from GM Core's
    skill table. */
export function medicineRank(actor, med = actor?.skills?.medicine) {
  const r = Number(med?.rank);
  if (actor?.type !== "npc" && Number.isFinite(r)) return r;
  if (Number.isFinite(r) && r > 0) return r;
  const over = (Number(med?.mod) || 0) - (Number(actor?.level) || 0);
  return over >= 12 ? 3 : over >= 8 ? 2 : 1;
}
const hasToolkit = actor => (actor?.itemTypes?.equipment ?? []).some(i => (/^healers?-tool-?kit/.test(i.slug ?? "") || /healer'?s'? ?tool ?kit/i.test(i.name ?? "")) && ["held", "worn"].includes(i.system?.equipped?.carryType));
export const bmImmune = (target, healer) => (target?.itemTypes?.effect ?? []).some(e => (e._stats?.compendiumSource ?? e.flags?.core?.sourceId ?? e.sourceId) === BM_IMMUNE && (!e.system?.context?.origin?.actor || e.system.context.origin.actor === healer?.uuid));
/** What the module can do itself with an ability (0.46.0, the live test): a self-effect PF2e names on the action (a stance, Channel Elements), whether
    it is on already (by the effect's source); otherwise one effect its text links that goes to a friend within a range its text gives (Inspiring
    Display: "another kobold within 30 feet"); and a kineticist's Elemental Blast (PF2e's own ElementalBlast: its elements, ranges and whether the
    kinetic aura is up). Nothing for anything else. */
/* in a stance by its effect's name ("Stance: Inspiring Marshal Stance"), however it got there (by hand, from the card) */
const inStance = (actor, name) => /^stance:/i.test(name ?? "") && (actor.itemTypes?.effect ?? []).some(e => e.name === name);
/** A stance whose check critically failed can't be used again for 1 minute (10 rounds of the fight it failed in), kept on the actor by its slug (0.50.0, review 8). */
const stanceBlocked = (actor, slug) => { const b = actor?.getFlag?.(ID, "stanceBlocked")?.[slug]; const c = b && game.combats.get(b.combat); return !!c?.started && c.round < b.until; };
const hasEffect = (actor, uuid) => !!uuid && (actor.itemTypes?.effect ?? []).some(e => (e._stats?.compendiumSource ?? e.flags?.core?.sourceId ?? e.sourceId) === uuid);
function effectsOfAbility(actor, item, slug) {
  const out = {};
  if (slug === "elemental-blast" && actor.isOfType?.("character") && game.pf2e?.ElementalBlast) {
    try { const eb = new game.pf2e.ElementalBlast(actor), gate = "Compendium.pf2e.feat-effects.Item.pLurcSPQb2gjAzoP";
      out.blast = { configs: (eb.configs ?? []).map(c => ({ element: c.element, damageTypes: [...(c.damageTypes ?? []).map(d => d.value ?? d)], range: c.range?.max ?? c.range?.increment ?? null, die: `d${c.dieFaces}` })),
        gate: !!actor.rollOptions?.all?.["self:effect:kinetic-aura"], gateEffect: gate, reach: actor.getReach?.({ action: "attack" }) ?? 5 }; } catch (e) { console.warn(`${ID} | blast`, e); }
    return out;
  }
  const self = item.system.selfEffect;
  /* 0.50.0 (the Darkmoon Vale live fight: Inspiring Marshal Stance posted its card with no Diplomacy check and no effect, and was used again while on):
     a stance whose text makes it a check (one @Check, one linked effect) goes on itself only on a success, rolled by the module. Read before the
     sheet's own self-effect, so a stance that has both still rolls (review 7); a critical failure keeps it off for 1 minute (review 8) */
  { const raw = String(item.system.description?.value ?? ""), checks = [...raw.matchAll(/@Check\[(?:type:)?([a-z-]+)[|\]]/g)], fx = [...raw.matchAll(/@UUID\[(Compendium\.pf2e\.[\w-]*effects\.Item\.\w+)\]\{((?:Stance|Effect):[^}]*)\}/g)];
    const uuid = self?.uuid ?? (new Set(fx.map(m => m[1])).size === 1 ? fx[0][1] : null), name = self?.uuid ? self.name ?? fx.find(m => m[1] === uuid)?.[2] ?? null : fx[0]?.[2] ?? null;
    if ((item.system.traits?.value ?? []).includes("stance") && checks.length === 1 && uuid && /\bSuccess\b/.test(raw) && /\bFailure\b/.test(raw))
      return { selfEffect: uuid, selfEffectName: name, selfOn: hasEffect(actor, uuid) || inStance(actor, name), selfCheck: checks[0][1], ...(stanceBlocked(actor, slug) ? { selfBlocked: true } : {}) }; }
  if (self?.uuid) return { selfEffect: self.uuid, selfEffectName: self.name ?? null, selfOn: hasEffect(actor, self.uuid) };
  /* 0.48.0 (breath weapons and impulses were single-target cards): an action whose text gives one area and one save is aimed and placed like an area spell */
  { const ar = abilityArea(localized(item.system.description?.value)), hp = actor.system?.attributes?.hp;
    /* 0.67.0: a troop at a third of its Hit Points or less is down to 2 segments, and its volley's area shrinks (Troop Defenses) */
    if (ar) return { areaAb: ar.shrunk && hp?.max > 0 && hp.value <= (Number(/(\d+)\s*\(2 segments\)/i.exec(hp.details ?? "")?.[1]) || Math.floor(hp.max / 3)) ? { ...ar, area: ar.shrunk } : ar, reads: readsOf(item) }; }
  /* 0.65.0 (the Darkmoon Vale game: a kobold's No Retreat, "regains 2d6 Hit Points", was a card the GM applied, once to the wrong creature): an action
     whose only roll is one healing @Damage it "regains" itself, with no check or save, heals itself for real */
  { const sh = selfHealOf(item.system.description?.value); if (sh && !(item.system.traits?.value ?? []).includes("attack")) return { selfHeal: sh }; }
  const text = String(item.system.description?.value ?? ""), links = [...text.matchAll(/@UUID\[(Compendium\.pf2e\.[\w-]*effects\.Item\.\w+)\]\{(Effect:[^}]*)\}/g)];
  /* 0.47.0 (P-1, Channeled Protection: "You and all adjacent allies gain..."): one effect for itself and its friends nearby; adjacent is within 5 feet */
  const group = String(text).replace(/<[^>]+>/g, " ").match(/\byou and (?:all |your )?(adjacent )?allies(?: within (\d+) feet)?\b/i);
  if (links.length === 1 && group && (group[1] || group[2]) && !/\bbasic\b|\b(?:attempt|attempts|must make|must succeed at) an? [^.]*sav/i.test(String(text).replace(/<[^>]+>/g, " "))) { out.groupEffect = links[0][1]; out.groupEffectName = links[0][2]; out.groupRange = group[2] ? Number(group[2]) : 5; out.groupOn = hasEffect(actor, links[0][1]); return out; }   /* review 13: not one that asks a save (live test: a bonus "to your Reflex saving throws" is no save asked); review 10: whether it is on already */
  if (links.length === 1 && /\b(?:another|an? ally|allies|ally)\b/i.test(text) && !/saving throw|\bbasic\b|\bReflex\b|\bFortitude\b|\bWill\b/.test(text)) {
    const r = text.match(/within (\d+) feet/i); out.allyEffect = links[0][1]; out.allyEffectName = links[0][2]; out.allyEffectRange = r ? Number(r[1]) : null; if (/\banother\b/i.test(text)) out.allyEffectOthers = true;   /* review 7: "another kobold" isn't itself */
  }
  /* 0.73.0: a power that asks one creature one save (Worry, Terrifying Croak) */
  if (!out.allyEffect) { const P = savePower(localized(text)); if (P) { out.savePower = P; out.reads = readsOf(item); } }
  return out;
}
/** Put an effect on a creature, once (0.46.0 for an ability's own effect; shared with spells in 0.47.0): "on" (put on, or already there from PF2e's own
    card), "missing" (its source can't be found) or "choice" (it asks a choice nobody here can answer). self: the creature uses it on itself, so a
    ChoiceSet with one answer it can take is taken. spell: { tok, item, rank } for an effect from a spell: its level is the cast rank (Heroism's bonus,
    Bless's aura size read it) and its origin the caster, as PF2e's own drop sets them (an aura such as Bless's is spread only from its caster's copy). */
async function putEffect(on, step, { self = false, spell = null, user = null } = {}) {
  if (hasEffect(on, step.effect)) return "on";
  if (spell && immuneTo(on, spell.item)) return "immune";   /* 0.47.0 live test: Courageous Anthem (mental) went on mindless skeletons */
  const src = await fromUuid(step.effect); if (!src) return "missing";
  const data = src.toObject(); delete data._id; data._stats = { ...(data._stats ?? {}), compendiumSource: step.effect };
  if (spell) { if (data.system?.level) data.system.level.value = spell.rank ?? data.system.level.value;
    data.system.context = { origin: { actor: spell.tok.actor.uuid, token: spell.tok.uuid, item: spell.item?.uuid ?? null, spellcasting: null, rollOptions: [] }, target: { actor: on.uuid, token: on.getActiveTokens?.(false, true)?.[0]?.uuid ?? null }, roll: null }; }
  /* live test: an effect that asks a choice (Thermal Nimbus: cold or fire) opens its dialog on the runner's page, where nobody can answer it */
  /* 0.46.1 (self-run playtest: Kinetic Aura asks its radius, and without Aura Shaping only 10 feet passes): a choice with only one answer this creature
     can take is taken; anything that leaves more than one is still the GM's */
  /* review 4: only on itself (on a friend the choice can rest on the user's feats), never past a predicate about another document or one that throws */
  /* 0.47.0 live test (Channeled Protection: +2 only from a level 13 user): a group effect's choice that rests only on its user's level is taken too */
  if (self || user) { const opts = new Set([...(self ? on.getRollOptions?.() ?? [] : []), ...(user?.level != null ? [`item:origin:level:${user.level}`] : [])]);
    for (const r of data.system?.rules ?? []) { if (r.key !== "ChoiceSet" || r.selection != null || !Array.isArray(r.choices)) continue;
      const preds = r.choices.map(c => JSON.stringify(c.predicate ?? [])).join(" ");
      if (/\b(origin|parent|item):/.test(preds.replace(/"item:origin:level"/g, "")) || (!self && /"[^"]+"/.test(preds.replace(/"(gte|lte|gt|lt|item:origin:level)"/g, "")))) continue;   /* on a friend: only a choice that rests on the user's level alone */
      let bad = false; const fit = r.choices.filter(c => { try { return !c.predicate || new game.pf2e.Predicate(c.predicate).test(opts); } catch { bad = true; return false; } });
      if (!bad && fit.length === 1) r.selection = fit[0].value; } }
  if ((data.system?.rules ?? []).some(r => r.key === "ChoiceSet" && r.selection == null)) return "choice";
  /* review 8: entering a stance ends the one it was in (PF2e: one stance at a time) */
  { const isStance = it => (it?.system?.traits?.value ?? []).includes("stance"), mine = on.items.find(i => (i.slug ?? game.pf2e.system.sluggify(i.name)) === String(step.item ?? "").replace(/-\d+$/, ""));
    if (self && !spell && isStance(mine)) { const others = new Set(on.items.filter(i => isStance(i) && i.system.selfEffect?.uuid && i.system.selfEffect.uuid !== step.effect).map(i => i.system.selfEffect.uuid));
      const old = on.itemTypes.effect.filter(e => others.has(e._stats?.compendiumSource ?? e.flags?.core?.sourceId ?? e.sourceId) || (/^stance:/i.test(e.name) && e.name !== src.name)).map(e => e.id); if (old.length) await watched(() => on.deleteEmbeddedDocuments("Item", old)); } }
  const [eff] = await watched(() => on.createEmbeddedDocuments("Item", [data]));
  /* 0.46.1 (self-run playtest: Channeler's Stance gave no healing bonus): a toggle the effect itself carries ("I'm in this stance") is a box a player
     ticks on the sheet, and nobody ticks it for a creature the module plays, so it goes on with the effect; a toggle with a choice of answers stays */
  for (const r of eff?.system?.rules ?? []) if (r.key === "RollOption" && r.toggleable && r.option && !(r.suboptions?.length) && !(r.predicate?.length) && !r.disabledIf && !String(r.option).includes("{"))   /* review 3: a toggle that depends on the situation stays the GM's */
    await watched(() => on.toggleRollOption(r.domain ?? "all", r.option, eff.id, true)).catch(e => console.warn(`${ID} | toggle`, e));
  return "on";
}
/** Does an effect spread itself as an aura from its bearer to its allies (Bless: PF2e's Aura rule that hands out the same effect)? Then only its caster
    gets it (0.47.0): its allies get it from the aura, inside its radius, as long as they stay there. */
async function spreadsItself(uuid) { const src = await fromUuid(uuid); return (src?.system?.rules ?? []).some(r => r.key === "Aura" && (r.effects ?? []).some(e => e.uuid === uuid)); }
/** Run PF2e's Elemental Blast with the plan's action cost (0.46.0): the sheet's own choice (`flags.pf2e.rulesSelections.actionCost` on the action) is set for
    the roll and put back after, so the sheet stays as the player left it. */
async function blastDo(actor, step, work) {
  const item = actor.itemTypes?.action?.find(i => i.slug === "elemental-blast"); if (!item) throw new Error(`${actor.name} has no Elemental Blast now.`);
  /* the cost is the item's RollOption "action-cost" (its rule's selection writes the flag at each prepare, so writing the flag alone is undone: live test) */
  const was = Number(foundry.utils.getProperty(item, "flags.pf2e.rulesSelections.actionCost") ?? 1), want = step.blastActions ?? 1;
  const set = n => actor.toggleRollOption("elemental-blast", "action-cost", item.id, true, String(n));
  if (was !== want) await set(want);
  try { return await work(new game.pf2e.ElementalBlast(actor)); } finally { if (was !== want) await set(was).catch(e => console.warn(`${ID} | blast cost`, e)); }
}
/** Whether using it only puts its card in chat for the GM (0.75.0: the thinker is told, since the turn then waits for her): nothing `checkAbility` runs. */
const cardOnly = a => ["action", "free"].includes(a.kind) && !(a.followUp || a.blast || a.retch || a.escape || a.medicine || a.consumable || a.selfHeal || a.raiseShield || a.selfEffect || a.groupEffect || a.allyEffect || (a.areaAb && placeable(a.areaAb.area)))
  && !(a.savePower && targetHelperOn() && (a.savePower.needs !== "other" || (a.savePower.asks && a.needs?.sure)));
const speedsFor = actor => ({ stride: landSpeed(actor), fly: flySpeedOf(actor), swim: swimSpeedOf(actor) });   /* 0.75.0 */
/** For the packet: what each ability is, in plain words, with what the module does with a follow-up. */
function abilitiesOf(actor, began = null) {
  return abilityList(actor, began).map(a => ({ id: a.id, name: a.name, kind: a.kind, cost: a.cost, ...(a.traits.length ? { traits: a.traits } : {}), ...(a.usesLeft != null ? { usesLeft: a.usesLeft } : {}), ...(a.rechargeRound ? { recharging: a.rechargeRound - (game.combat?.round ?? 0) > LONG_WAIT ? "can't be used again this fight" : `can't be used again until round ${a.rechargeRound}` } : {}),
    ...(a.needs ? { req: a.needs.sure ? "checked" : "judge" } : {}), ...(cardOnly(a) && !a.parts ? { gm: true } : {}),   /* 0.75.0 */
    ...(a.parts ? { runs: partsWords(a.parts, { speeds: speedsFor(actor), strikes: strikesWithIds(actor).map(({ strike }) => ({ name: String(strike.label ?? strike.item?.name ?? ""), ranged: !!strike.item?.isRanged })) }) } : {}),   /* 0.75.0 */
    ...(a.followUp ? { followUp: `${CHECK_WORD[a.followUp]} check, right after a Strike that lists ${a.effect} and hits` } : {}),
    ...(a.blast ? { blast: { elements: a.blast.configs.map(c => `${c.element} (${listWords(c.damageTypes)}, ${c.die}, ranged up to ${c.range} feet)`), reach: a.blast.reach, auraUp: a.blast.gate, how: "1 or 2 actions (\"actions\"), melee or ranged (\"melee\": true or false); the module rolls the attack and damage" } } : {}),
    ...(a.selfHeal ? { heals: `itself only: it regains ${a.selfHeal.formula} HP (no "target"); the module rolls and applies it. Any requirement in its text is yours to meet` } : {}),
    ...(a.selfEffect ? { effect: `puts ${a.selfEffectName ?? "its effect"} on whoever uses it${a.selfCheck ? ` if its ${a.selfCheck[0].toUpperCase()}${a.selfCheck.slice(1)} check succeeds (the module rolls it)` : ""}${a.selfBlocked ? ": its check critically failed, so it can't be used again for 1 minute" : ""}${a.selfOn ? ": already on, so using it again wastes the action" : ""}` } : {}),
    ...(a.groupEffect ? { effect: `puts ${a.groupEffectName} on whoever uses it and every friend within ${a.groupRange} feet${a.groupRange === 5 ? " (adjacent)" : ""}; any requirement in its text is the thinker's to meet` } : {}),
    ...(a.allyEffect ? { effect: `puts ${a.allyEffectName} on the friend it targets${a.allyEffectOthers ? " (another creature, not itself)" : ""}${a.allyEffectRange ? ` (within ${a.allyEffectRange} feet)` : ""}` } : {}),
    ...(a.areaAb ? { area: { shape: `a ${a.areaAb.area.size}-foot ${a.areaAb.area.type}`, ...(a.areaAb.range ? { range: a.areaAb.range } : {}), ...(a.areaAb.byActions ? { actions: `1 to ${a.areaAb.byActions.length} ("actions": how many): more actions, more damage, as its text lists` } : {}), ...(a.areaAb.spares?.foes ? { catches: "foes only: its own side is safe in it" } : {}), aim: aimWords(a.areaAb.area.type), save: `${a.areaAb.save.basic ? "basic " : ""}${a.areaAb.save.stat[0].toUpperCase()}${a.areaAb.save.stat.slice(1)}`,
      how: a.areaAb.later === "only" ? "the module places it; its save comes later, as its text says" : a.areaAb.save.basic && a.areaAb.damaging ? "the module places it; everyone caught rolls the save and takes damage by degree" : "the module places it; everyone caught rolls the save and gets its result" } } : {}),
    ...(a.savePower && !(a.savePower.needs === "other" && !(a.savePower.asks && a.needs?.sure)) ? { saves: `${a.savePower.save.basic ? "basic " : ""}${a.savePower.save.stat[0].toUpperCase()}${a.savePower.save.stat.slice(1)} save by one creature ("target")${a.savePower.needs === "held" ? pro(" {they} {has|have} grabbed or restrained", P(actor.token ?? actor.getActiveTokens?.(false, true)?.[0])) : a.savePower.reach ? " within reach" : a.savePower.range ? ` within ${a.savePower.range} feet` : ""}; the module rolls or asks it and applies the result` } : {}),
    ...(a.retch ? { retch: pro(`a Fortitude save against DC ${a.retch.dc}: a success lowers {their} sickened ${a.retch.value} by 1, a critical success by 2`, P(actor.token ?? actor.getActiveTokens?.(false, true)?.[0])) } : {}),
    ...(a.escape ? { escape: pro(`an Athletics, Acrobatics or unarmed check against the DC of the creature holding {them} ("target": that creature); a success ends its hold. It has the attack trait: it counts toward the multiple attack penalty and takes it`, P(actor.token ?? actor.getActiveTokens?.(false, true)?.[0])) } : {}),
    ...(a.medicine ? { medicine: !a.medicine.toolkit ? "needs a healer's toolkit held or worn, and there is none: it can't be used" : !a.medicine.dc ? "needs Medicine training: it can't be used" : `a Medicine check (+${a.medicine.mod}) against DC ${a.medicine.dc} at a friend within reach or itself ("target"): 2d8${a.medicine.bonus ? `+${a.medicine.bonus}` : ""} HP on a success, 4d8${a.medicine.bonus ? `+${a.medicine.bonus}` : ""} on a critical success, 1d8 damage on a critical failure; then that creature is immune to this healer's Battle Medicine for a day (allies marked "immune to your Battle Medicine" can't get it). The module rolls, heals and adds the immunity` } : {}),
    ...(a.consumable ? { heals: `${a.consumable.formula} HP to itself or a friend within ${a.consumable.reach} feet ("target"; a dying friend too)${a.consumable.held ? "" : ": it isn't in hand, so the cost includes drawing it"}. The module uses it up, rolls the healing and applies it` } : {}),
    ...(a.raiseShield ? { shield: `the shield goes up: +${a.raiseShield.ac} AC until the start of the next turn${a.raiseShield.block ? `, and Shield Block (a reaction) can then take Hardness ${a.raiseShield.hardness} off a physical blow` : ""}${a.raiseShield.raised ? "; it is up already, so raising it again wastes the action" : ""}` } : {}),
    text: a.consumable ? `${a.name} (${a.cost} action${a.cost === 1 ? "" : "s"}): ${a.consumable.held ? "" : "draw it (Interact), then "}drink it or feed it to a creature within reach (Interact).` : a.item ? plainText(a.item.system.description?.value, localize, { level: actor.level }) : a.raiseShield ? "Raise a Shield (1 action): you lift your shield, gaining its circumstance bonus to AC until the start of your next turn." : a.retch ? "Retch (1 action): you try to recover from being sickened." : a.escape ? "Escape (1 action, attack): you try to get free of being grabbed, immobilized or restrained." : "" }));
}
/* ---------- spells ---------- */
/* What it can cast now, from PF2e's own spellcasting sheet data (the list a sheet shows: prepared slots not yet expended, a spontaneous caster's known and
   signature spells by rank with the slots it has left, innate spells with their uses, focus spells and the focus pool, cantrips). One entry per spell per
   spellcasting entry, with the ranks it can be cast at and the pool each rank spends from: a spontaneous caster's slots of a rank are one pool shared by
   every spell of that rank, a prepared caster's copies of one spell at one rank are one pool, an innate spell's uses its own, focus spells the focus pool.
   Cantrips and at-will spells have none. Rituals and staffs, wands and scrolls aren't here. */
const CASTERS = ["prepared", "spontaneous", "innate", "focus"];
async function spellBook(actor) {
  const book = new Map(), counts = {}, focus = Number(actor.system.resources?.focus?.value) || 0, entries = (actor.spellcasting?.regular ?? []).filter(e => e.statistic && !e.isRitual && CASTERS.includes(e.category));
  /* ids stay the same through the turn: a spell known in two entries is "slug" in the first and "slug-2" in the second, whatever is left to cast, so a plan
     can't end up casting from the other entry once one runs out */
  const slugOf = s => s.slug ?? game.pf2e.system.sluggify(s.name), owners = new Map();
  for (const e of entries) for (const s of e.spells?.contents ?? []) { const k = slugOf(s), list = owners.get(k) ?? []; if (!list.includes(e.id)) list.push(e.id); owners.set(k, list); }
  for (const e of entries) {
    let sd; try { sd = await e.getSheetData(); } catch (x) { console.warn(`${ID} | spells`, x); continue; }
    for (const g of sd.groups ?? []) {
      const cantrips = g.id === "cantrips", groupRank = Number(g.id);
      for (const x of g.active ?? []) {
        const sp = x?.spell; if (!sp || x.expended) continue;
        if (shieldLocked(actor, sp.original ?? sp)) continue;   /* 0.65.0: Shield can't be cast again for 10 minutes after its Shield Block */
        const base = sp.original ?? sp, rank = cantrips || !Number.isInteger(groupRank) ? sp.rank : groupRank, fp = Number(base.system.cast?.focusPoints) || 0;
        let pool = null, left = null, cost = 1;
        if (fp > 0 || (e.isFocusPool && !base.isCantrip)) { pool = "focus"; left = focus; cost = Math.max(1, fp); }
        else if (cantrips || base.isCantrip) { /* at will */ }
        else if (e.isInnate) { const u = x.uses ?? base.system.location?.uses; if (!sp.atWill && u?.max > 0) { pool = `innate:${e.id}:${base.id}:${rank}`; left = Number(u.value) || 0; } }
        else if (e.isPrepared && !e.isFlexible) { pool = `prep:${e.id}:${rank}:${base.id}`; left = counts[pool] = (counts[pool] ?? 0) + 1; }
        else { pool = `slots:${e.id}:${rank}`; left = Number(g.uses?.value) || 0; }
        const key = `${e.id}:${base.id}`;
        if (!book.has(key)) {
          const slug = slugOf(base), n = Math.max(1, (owners.get(slug) ?? [e.id]).indexOf(e.id) + 1);
          book.set(key, spellData(e, base, n === 1 ? slug : `${slug}-${n}`, slug));
        }
        const s = book.get(key), had = s.ranks.find(r => r.rank === rank);
        if (had) { if (pool?.startsWith("prep:")) had.left = left; } else s.ranks.push({ rank, pool, left, cost });
      }
    }
  }
  return [...book.values()].map(s => ({ ...s, ranks: s.ranks.sort((a, b) => a.rank - b.rank) }));
}
/** Whom an item's area leaves alone (0.67.0), from its text and a spell's target line ("enemies in the area"). */
const sparesOf = item => areaSpares(`<p>${item?.system?.target?.value ?? ""}</p>${item?.system?.description?.value ?? ""}`);
/** Is this token one of those? */
const sparedBy = (spares, tok, t) => { if (!spares || !t?.actor) return false; const b = beingFlags(t.actor);
  return isSpared(spares, { self: t.id === tok.id, ally: t.id !== tok.id && !!t.actor.isAllyOf?.(tok.actor), undead: b.undead, notLiving: b.notLiving, traits: [...(t.actor.system?.traits?.value ?? [])], name: t.actor.name }); };
/** One spell as the plans see it (its ranks are added by the caller): actions, range, targets, area, attack or save, damage, variants, healing. */
function spellData(e, base, id, slug) {
  const act = spellActions(base.system.time?.value), rng = spellRange(base.system.range?.value), save = base.system.defense?.save, text = plainText(base.system.description?.value, localize, { level: e.actor?.level ?? null, rank: base.rank ?? null });
  const vital = vitalOf(base), spares = vital ? null : sparesOf(base);
  return { id, slug, heal: vital && Object.keys(vital.heal).length ? vital.heal : null, ...(vital ? { vital } : {}), ...(spellEffectOf(base) ? { effect: spellEffectOf(base) } : {}), name: base.name, entryId: e.id, spellId: base.id, ranks: [], minActions: act.min, maxActions: act.max, time: base.system.time?.value ?? "",
    range: rng.range, touch: rng.touch, rangeText: base.system.range?.value ?? "", targets: spellTargets(base.system.target?.value), targetText: base.system.target?.value ?? "",
    area: base.system.area?.type ? { type: base.system.area.type, size: base.system.area.value } : null, attack: !!base.isAttack, save: save?.statistic ? { stat: save.statistic, basic: !!save.basic } : null,
    damaging: Object.keys(base.system.damage ?? {}).length > 0, damage: Object.values(base.system.damage ?? {}).map(d => `${d.formula} ${d.type ?? ""}`.trim()).join(" + "),
    variants: !!base.hasVariants && act.min !== act.max, lasting: !!String(base.system.duration?.value ?? "").trim() || !!base.system.duration?.sustained, sustained: !!base.system.duration?.sustained,
    traits: [...(base.system.traits?.value ?? [])], critText: /critical(ly)? (success|succeed|fail)/i.test(text) || !!beyondDamage(text), ...(spares ? { spares } : {}), ...(l => l ? { later: l } : {})(base.system.area?.type && save?.statistic ? savesLater(localized(base.system.description?.value)) : null), ...(Object.values(base.system.damage ?? {}).some(d => d?.category === "persistent") ? { lastingDamage: true } : {}),
    reads: readsOf(base), dc: e.statistic.dc?.value ?? null, attackMod: e.statistic.check?.mod ?? null, text };
}
/* ---------- sustained spells (0.46.0; Rhea at the live test: "any spell or ability that requires a sustain needs to be factored in") ----------
   A sustained spell the module casts is written down for its caster (`sustain.<token>.<spell id>`: its entry, item, rank, the round it was cast and last
   sustained, its areas). Each later turn its plan may Sustain it (1 action, once a round): an area spell whose Sustain repeats its effect (Earth's Bile,
   Flaming Sphere) is aimed and run again like a fresh cast, with no slot spent; any other just goes on. One not Sustained by the end of its caster's turn
   ends: its areas leave the map and the chat says so. Rules: Sustain, https://2e.aonprd.com/Actions.aspx?ID=2304; Durations (sustained). */
const sustainOf = (combat, tok) => turns(combat).sustain?.[tok.id] ?? {};
/** What it is sustaining now, for the packet and the plan check: { id, name, rank, round, sustained (this round), spell } (spell as spellData gives). */
function sustainingOf(combat, tok) {
  const out = [];
  for (const [key, su] of Object.entries(sustainOf(combat, tok))) {
    if (!su) continue;
    const found = spellFor(tok.actor, su); if (!found) continue;
    out.push({ key, id: su.item, name: su.name, rank: su.rank, round: su.round, sustained: su.sustainedRound === combat.round || su.round === combat.round, spell: { ...spellData(found.entry, found.spell.original ?? found.spell, su.item, su.slug), ranks: [{ rank: su.rank, pool: null, left: null }] } });
  }
  return out;
}
/** After a cast: a sustained spell starts (a fresh cast) or goes on (a Sustain step's cast, whose old areas leave first). */
async function noteSustain(combat, tok, step, spell) {
  if (!spell.system.duration?.sustained) return;
  const key = spell.id, was = sustainOf(combat, tok)[key];
  if (step.sustain && was) { await dropSustainAreas(combat, was); return saveTurns(combat, { [`sustain.${tok.id}.${key}`]: { ...was, sustainedRound: combat.round, regions: [] } }); }
  if (was) await dropSustainAreas(combat, was).catch(e => console.warn(`${ID} | sustain`, e));   /* cast afresh while the old one is up: the old one's areas go (review 5) */
  return saveTurns(combat, { [`sustain.${tok.id}.${key}`]: { item: step.item, slug: spell.slug ?? null, name: step.itemName, entryId: step.entryId, spellId: step.spellId, rank: step.rank, round: combat.round, sustainedRound: combat.round, regions: [] } });
}
async function sustainArea(combat, tok, step, regionId) {
  const key = step.spellId, was = sustainOf(combat, tok)[key]; if (!was || !regionId) return;
  await saveTurns(combat, { [`sustain.${tok.id}.${key}.regions`]: [...(was.regions ?? []), regionId] });
}
async function dropSustainAreas(combat, su) {
  const scene = sceneOf(combat), ids = (su.regions ?? []).filter(r => scene?.regions?.get(r)); if (ids.length) await scene.deleteEmbeddedDocuments("Region", ids);
}
/** The end of a turn: each spell its creature cast in an earlier round and didn't Sustain this round ends. prev: Combat#previous. */
/* 0.59.0 (EB-46): a sustained spell being ended, so a second turn change within the first one's writes (both read the record before its deletion
   came back) doesn't post its "ends" card again; let go after a minute, long after the record is gone */
const sustainEnding = new Set();
function claimEnd(combat, tid, key, su) {
  const k = `${combat.id}.${tid}.${key}.${su?.round ?? ""}`;   /* the cast's round in the key (review): the same spell cast again within the minute is its own */ if (sustainEnding.has(k) || !turns(combat).sustain?.[tid]?.[key]) return false;
  sustainEnding.add(k); setTimeout(() => sustainEnding.delete(k), 60000); return true;
}
/** 0.59.0 (EB-46): at the runner's catch-up, the sustained spells whose caster's turn this round is already over (it comes before the creature up
    now in the order) with no Sustain in it: ended as endUnsustained ends them at that turn's end, which this page missed. The rest (down, two rounds)
    is endUnsustained's own first loop. */
async function endMissed(combat) {
  const order = combat.turns ?? [], now = combat.turn ?? 0;
  for (const [tid, list] of Object.entries(turns(combat).sustain ?? {})) {
    const at = order.findIndex(c => tidOf(c) === tid); if (at < 0 || at >= now) continue;
    const prev = { combatantId: order[at].id, round: combat.round };
    if (Object.values(list ?? {}).some(su => su && su.round < combat.round && su.sustainedRound !== combat.round)) await endUnsustained(combat, prev);
  }
  await endUnsustained(combat, null);
}
async function endUnsustained(combat, prev) {
  /* review 4: a caster that is down, dead or gone, or skipped for a whole round, never ends a turn of its own: its spells end here */
  for (const [tid, list] of Object.entries(turns(combat).sustain ?? {})) {
    /* 0.57.0 (EB-46): a caster at 0 HP but not dead still has its turn, and the spell lasts to the end of it (Sustain); dead, defeated or out of the fight ends it here */
    const t = sceneOf(combat)?.tokens.get(tid), cb = t ? combat.combatants.find(c => tidOf(c) === t.id) : null, down = !t?.actor || isDeadNow(t.actor) || !cb || !!cb.isDefeated;
    for (const [key, su] of Object.entries(list ?? {})) {
      if (!su || !(down || combat.round - Math.max(su.round ?? 0, su.sustainedRound ?? 0) >= 2)) continue;
      if (!claimEnd(combat, tid, key, su)) continue;   /* 0.59.0 (EB-46): two turn changes close together: one "ends" card */
      await dropSustainAreas(combat, su).catch(e => console.warn(`${ID} | sustain`, e));
      await saveTurns(combat, { [`sustain.${tid}.${key}`]: gone() });
      if (t) await ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: t }), content: `<p>${esc(`${su.name} ends: ${t.name} can't Sustain it.`)}</p>` });
    }
  }
  if (!prev?.combatantId || prev.round == null) return;
  const tok = combat.combatants.get(prev.combatantId)?.token; if (!tok) return;
  for (const [key, su] of Object.entries(sustainOf(combat, tok))) {
    if (!su || su.round >= prev.round || su.sustainedRound === prev.round) continue;
    if (!claimEnd(combat, tok.id, key, su)) continue;   /* 0.59.0 (EB-46) */
    await dropSustainAreas(combat, su).catch(e => console.warn(`${ID} | sustain`, e));
    await saveTurns(combat, { [`sustain.${tok.id}.${key}`]: gone() });
    await ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), content: `<p>${esc(`${su.name} ends: ${tok.name} didn't Sustain it this turn.`)}</p>` });
  }
}
/** A Sustain step for a spell that only goes on: its card, and the round written down. */
async function runSustain(combat, id, i, step, tok) {
  const rec = request(combat, id).log?.[i] ?? {}; if (rec.posted) return "next"; if (rec.started) return "ask";
  if (!stepGate("post", id)) return "stopped";
  await save(combat, id, { log: { [i]: { started: true } } });
  const su = sustainOf(combat, tok)[step.key]; if (!su) { await addNote(combat, id, `${step.itemName} had already ended, so there was nothing to Sustain.`); await save(combat, id, { log: { [i]: { posted: true } } }); return "next"; }
  const message = await watched(() => ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), content: `<p>${esc(`${tok.name} Sustains ${step.itemName}.`)}</p>` }));
  await saveTurns(combat, { [`sustain.${tok.id}.${step.key}.sustainedRound`]: combat.round, [`requests.${id}.log.${i}.posted`]: { message: message?.id ?? null } });
  return "next";
}
/** Heal, Harm and their kin by the actions spent (0.46.0 for the healing at one friend; 0.47.0, P-2, everything else): PF2e's own variants, each read for
    its actions, range, area, whether it heals or deals damage, and its save. { mends, hurts, heal: { n: { overlay, range, touch } }, hurt: { n: ... },
    area: { n: { overlay, area } } }: mends is who its healing is for ("living", or "undead" for a void spell), hurts who its damage is for ("undead" for
    a vitality spell, "living" for a void one, null for one that only heals: Soothe). Rules, PF2e's own spell texts (Player Core): Heal restores Hit
    Points to a willing living creature and deals vitality damage to an undead one with a basic Fortitude save; Harm the other way round; 1 action
    touch, 2 actions 30 feet with +8 healing per rank, 3 actions a 30-foot emanation that "targets all living and undead creatures" in it. Null for a
    spell that never heals. */
function vitalOf(base) {
  const traits = base.system.traits?.value ?? [], kinds = sp => Object.values(sp?.system?.damage ?? {}).flatMap(d => [...(d?.kinds ?? [])]);
  const read = (sp, overlay) => { const a = spellActions(sp.system.time?.value), r = spellRange(sp.system.range?.value), k = kinds(sp), save = sp.system.defense?.save;
    return { overlay, n: a.min != null && a.min === a.max ? a.min : null, range: r.range, touch: r.touch, area: sp.system.area?.type ? { type: sp.system.area.type, size: sp.system.area.value } : null,
      targets: spellTargets(sp.system.target?.value), heals: k.includes("healing"), harms: k.includes("damage"), save: save?.statistic ? { stat: save.statistic, basic: !!save.basic } : null }; };
  /* 0.47.0 live test: the overlay's id is its key in the collection (Lay on Hands' overlays carry no _id of their own) */
  const overlays = [...(base.overlays?.keys?.() ?? [])], vs = [];
  if (!overlays.length) vs.push(read(base, null));
  else for (const o of overlays) { let v = null; try { v = base.loadVariant?.({ overlayIds: [o] }); } catch (e) { console.warn(`${ID} | vital variant`, e); } if (v) vs.push(read(v, o)); }
  if (!vs.some(v => v.heals)) return null;
  /* 0.47.1 (F2): healing with neither vitality nor void (Soothe's is mental) mends any creature, the undead too */
  const mends = traits.includes("void") ? "undead" : traits.includes("vitality") ? "living" : "any", hurts = traits.includes("vitality") ? "undead" : traits.includes("void") ? "living" : null;
  const out = { mends, hurts, heal: {}, hurt: {}, area: {} }, aim = v => ({ overlay: v.overlay, range: v.range, touch: v.touch, ...(v.save ? { save: v.save } : {}) });   /* review 1: the save is the variant's (Lay on Hands' base item has none) */
  for (const n of [1, 2, 3]) {
    const at = vs.filter(v => v.n === n), one = at.filter(v => !v.area && v.targets === 1 && (v.range != null || v.touch));
    const mend = one.filter(v => v.heals).sort((a, b) => !!a.save - !!b.save)[0];   /* a pure healing variant first (Heal's 2-action "vs. Living") */
    const hurt = hurts ? one.filter(v => v.harms && v.save?.basic).sort((a, b) => a.heals - b.heals)[0] : null;   /* a pure damage variant first ("vs. Undead") */
    const area = at.find(v => v.area && placeable(v.area) && v.heals);
    if (mend) out.heal[n] = aim(mend); if (hurt) out.hurt[n] = aim(hurt); if (area && (hurts ? area.save?.basic : true)) out.area[n] = { overlay: area.overlay, area: area.area, ...(area.save ? { save: area.save } : {}) };
  }
  /* a spell with no variants that takes one count of actions (Soothe, Lay on Hands' two overlays share its 1 action) */
  if (!Object.keys(out.heal).length && !Object.keys(out.hurt).length && !Object.keys(out.area).length) return null;
  return out;
}
/** Toolbelt's save rows on a variant's cast card (0.47.0 live test: Harm "vs. Living" had none). Toolbelt files the save under "null" when the card is
    made from the variant, then looks it up under the card's variant id when it draws the card: copy it there so the rows show. */
async function variantRows(message, overlay) {
  const sv = message?.flags?.[TOOLBELT]?.targetHelper?.saveVariants; if (!overlay || !sv || sv[overlay] || !sv.null) return;
  await message.update({ [`flags.${TOOLBELT}.targetHelper.saveVariants.${overlay}`]: sv.null });
  for (let t = 0; t < 2000 && !ui.chat?.element?.querySelector?.(`[data-message-id="${message.id}"] .pf2e-toolbelt-target-targetRows`); t += 200) await new Promise(r => setTimeout(r, 200));
}
/** The immunity a creature has to one of a spell's traits (mental, emotion, ...), or null: a mindless skeleton is immune to a mental anthem. */
function immuneTo(actor, item) {
  const traits = new Set(item?.system?.traits?.value ?? []); if (!traits.size) return null;
  return immuneHit((actor?.attributes?.immunities ?? []).map(x => x.type), [...traits]);   /* 0.54.0 (u-191): "death-effects" meets the trait death */
}
/** The one spell effect a spell's text links (0.47.0, P-1: Bless, Haste, Shield, Heroism, Courageous Anthem, Lay on Hands): { uuid, name }, or null when
    it links none or more than one. Other links (a condition, a feat, another spell, Shield's immunity effect, which is "Effect:") don't count. */
function spellEffectOf(base) {
  const links = [...String(base.system.description?.value ?? "").matchAll(/@UUID\[(Compendium\.pf2e\.spell-effects\.Item\.\w+)\]\{(Spell Effect:[^}]*)\}/g)];
  const uniq = [...new Map(links.map(m => [m[1], m[2]])).entries()];
  return uniq.length === 1 ? { uuid: uniq[0][0], name: uniq[0][1] } : null;
}
/** Heal, Harm and their kin in the packet's words (0.47.0, P-2): what each count of actions does, at whom, and that the module runs it. */
function vitalWords(s) {
  const v = s.vital, kind = k => k === "undead" ? "undead" : k === "any" ? "" : "living", out = [];
  for (const n of [1, 2, 3]) {
    const h = v.heal[n], d = v.hurt[n], a = v.area[n], where = x => x.touch ? "by touch" : `within ${x.range} feet`, parts = [];
    if (h) parts.push(`heals one ${kind(v.mends) ? `${kind(v.mends)} ` : ""}friend (or itself) ${where(h)}`);
    if (d) parts.push(`${h ? "or deals" : "deals"} its damage to one ${kind(v.hurts)} foe ${where(d)} (basic ${d.save ? `${d.save.stat[0].toUpperCase()}${d.save.stat.slice(1)}` : "Fortitude"} save)`);
    if (a) parts.push(`a ${a.area.size}-foot ${a.area.type} round itself: heals every ${kind(v.mends) ? `${kind(v.mends)} ` : ""}creature in it, friend or foe, itself included (a ${kind(v.mends) ? `${kind(v.mends)} ` : ""}foe only with "deliberate": it heals them too)${v.hurts ? `, and deals its damage to every ${kind(v.hurts)} creature in it, friend or foe (a ${kind(v.hurts)} friend only with "deliberate")` : ""}`);
    if (parts.length) out.push(`${n} action${n === 1 ? "" : "s"}: ${parts.join(" ")}`);
  }
  return `${out.join("; ")}. The module casts it, rolls the healing or the damage at the rank (see its text for how much), and applies it, so the turn goes on. Every cast spends a slot that could heal later: weigh it (see "Healing or harming" in the instructions).`;
}
/** The best aims for an area from where `tok` stands (0.66.0): area.mjs's candidates, each placed as Foundry would (`coverage`), counted by the foes it
    perceives (labels) and the friends it would catch. [{ at | toward, catches: [labels] }], or null.
    0.66.1 (EB-63): a foe it sees is Down (dying, or at 0 HP) never counts toward an aim; it is still named in "catches", marked "(down)", so the thinker
    sees the cost. One it doesn't see well enough to tell counts as standing: it doesn't know. A dead one is left out.
    0.66.1 (EB-64): a foe known only from an ally's Point Out is tested where the monster believes it stands, never where its token really is.
    0.66.1 (EB-60): areas of the same shape, size and reach share one answer within a packet (`fixed.aims`). */
function aimsFor(combat, tok, area, { range = null, touch = false, spares = null } = {}, labels, others, fixed = {}) {
  if (!placeable(area)) return null;
  const scene = sceneOf(combat), me = { square: squareOf(tok, scene), size: sizeOf(tok), elev: heightOf(tok).elev };
  const reach = touch ? Math.max(5, Number(tok.actor?.getReach?.({ action: "attack" })) || 5) : range, key = `${area.type}:${area.size}:${reach}:${JSON.stringify(spares)}`;
  fixed.aims ??= new Map(); if (fixed.aims.has(key)) return fixed.aims.get(key)?.map(x => ({ ...x })) ?? null;
  const target = others.filter(o => canTarget(o.state) && labels[o.id] && !stoodDown(o.token) && !(o.looks && isDeadNow(o.token.actor)));
  const fallen = new Set(target.filter(o => o.looks && !o.pointed && fallenNow(o.token.actor)).map(o => o.id));
  const foes = target.filter(o => !fallen.has(o.id)).map(o => ({ id: o.id, square: o.square, size: sizeOf(o.token) }));
  if (!foes.length) { fixed.aims.set(key, null); return null; }
  const friends = new Set([tok, ...alliesOf(scene, tok)].filter(t => !sparedBy(spares, tok, t)).map(t => t.id)), foeLabel = new Map(target.map(o => [o.id, labels[o.id]]));
  const walls = fixed.walls ?? solidWalls(scene, levelOf(tok)), tried = [];
  fixed.creatures ??= coverCreatures(scene, tok, me);   /* review 3: the walls and the creatures once a packet, not once a candidate */
  /* EB-64: a pointed-out foe where it is believed to be (its square and the height it was pointed out at), as the plan check does for a hidden target */
  const pointed = new Map(target.filter(o => o.pointed).map(o => [o.id, o]));
  fixed.believed ??= believedCreatures(fixed.creatures, [...pointed.values()]);
  for (const step of aimCandidates(area, me, foes, { range: reach })) {
    const r = aimArea(area, step, me); if (!r.ok || !burstReachable(r.aim, walls)) continue;
    const { ids } = coverage(scene, tok, r.aim, me, { walls, creatures: fixed.believed }), caught = ids.filter(id => foeLabel.has(id));
    tried.push({ step, foes: caught.filter(id => !fallen.has(id)).map(id => foeLabel.get(id)), down: caught.filter(id => fallen.has(id)).map(id => foeLabel.get(id)), friends: ids.filter(id => friends.has(id)).length });
  }
  const out = bestAims(tried).map(t => ({ ...t.step, catches: [...t.foes, ...t.down.map(l => `${l} (down)`)] }));
  fixed.aims.set(key, out); return out.map(x => ({ ...x }));
}
/** The creatures an area is tested against, with each foe known only by Point Out where the monster believes it stands (0.66.1, EB-64): its believed
    square and height, never its token's (review 6: built from the belief, so one that has really died or gone below ground is still there for it). */
function believedCreatures(creatures, pointed) {
  const ids = new Set(pointed.map(o => o.id));
  return [...creatures.filter(c => !ids.has(c.id)), ...pointed.map(o => { const elev = Number(o.height) || 0, size = sizeOf(o.token); return { id: o.id, square: o.square, size, elev, top: elev + (Number(o.token.depth) || size) * 5 }; })];
}
/** Out of the fight but not dead (0.66.1, EB-63): dying, or at 0 HP. An unconscious creature with Hit Points (asleep) is not. */
const fallenNow = actor => !!actor && !isDeadNow(actor) && ((actor.hitPoints?.value ?? 1) <= 0 || !!actor.hasCondition?.("dying"));
/** For the packet: each spell in plain words, with the ranks it can be cast at and what each has left. */
function spellsOf(book) {
  const cap = (t, n) => t.length > n ? `${t.slice(0, n - 1)}…` : t;
  return book.map(s => ({ id: s.id, name: s.name, ranks: Object.fromEntries(s.ranks.map(r => [r.rank, r.pool == null ? "at will" : r.pool === "focus" ? `${r.left} focus point${r.left === 1 ? "" : "s"} (costs ${r.cost})` : r.left])),
    actions: s.time, ...(s.rangeText ? { range: s.rangeText } : {}), ...(s.targetText ? { targets: s.targetText } : {}), ...(s.area ? { area: `${s.area.size}-foot ${s.area.type}`, aim: aimWords(s.area.type) ?? "the GM places it" } : {}),
    ...(s.area && s.lasting && !(s.effect && !s.damaging && !s.save && !s.attack) ? { lasting: "its area stays on the map after the turn" } : {}),   /* 0.47.0 live test: a buff area (Bless) leaves no area on the map */
    ...(s.area && s.effect && !s.damaging && !s.save && !s.attack && s.area.type === "emanation" ? { aim: "nothing: it spreads from every side of the monster's own space, and the monster itself is included" } : {}),
    ...(s.attack ? { defense: "AC", attackMod: s.attackMod } : s.save ? { defense: `${s.save.basic ? "basic " : ""}${s.save.stat[0].toUpperCase()}${s.save.stat.slice(1)} save`, dc: s.dc } : {}),
    ...(s.damage ? { baseDamage: s.damage } : {}),
    ...(s.vital ? { vital: vitalWords(s) } : s.variants ? { variants: "what it does depends on the actions spent: the GM applies it from its card" } : {}),
    ...(s.effect && !s.damaging && !s.save && !s.attack ? { effect: `puts ${s.effect.name} on ${s.area ? "itself and every friend its area catches" : s.targets ? "the friend it targets (or itself)" : "itself"}: the module does it, so the turn goes on` } : {}),
    ...(MISSILES[s.slug] ? { missiles: "always hits: 1 missile per action (and 1 more per action for every 2 ranks above 1st), all at the one target; the module rolls them together and applies the damage" } : {}),
    traits: s.traits, text: cap(s.text, 900) }));
}
/** The spell a step casts, found again by its entry and item. */
const spellFor = (actor, step) => { const entry = actor.spellcasting?.get(step.entryId); const spell = entry?.spells?.get(step.spellId) ?? actor.items.get(step.spellId); return entry && spell ? { entry, spell } : null; };
const isHeld = actor => ["grabbed", "restrained"].some(c => actor?.hasCondition?.(c));
/** Does this monster still hold it: a grip of its own is remembered, the creature is still held, and not only by somebody else (an Escape, then
    another's Grab). A grip the Conditions Manager made (`cm`) is over once the manager no longer has it, whatever else grabs the creature since. */
const holdsNow = (combat, tok, target) => { const grip = turns(combat).grips?.[tok.id]?.[target?.id]; if (!grip || !isHeld(target.actor)) return false;
  const by = cmApi()?.holdersOf?.(target.actor); return !by || (!by.length && !grip.cm) || by.includes(tok.id); };
const heldBy = actor => { try { return cmApi()?.holdersOf?.(actor) ?? []; } catch (e) { console.warn(`${ID} | who holds it`, e); return []; } };
/** Held, and nobody's book says by whom (0.75.0): the GM put Grabbed on by hand, so it may well be this monster's hold, if it reaches that far. */
const maybeHeld = (combat, tok, target) => isHeld(target?.actor) && !holdsNow(combat, tok, target) && feetBetween(tok, target, sceneOf(combat)) <= Math.max(5, Number(tok.actor?.getReach?.({ action: "attack" })) || 5) && !heldBy(target.actor).length && !Object.entries(turns(combat).grips ?? {}).some(([, g]) => g?.[target.id]);
/* Allies know where each other are, by default. */
/* Pack Attack and its kin (0.46.1): a toggleable "pack-attack" damage option, on when the target is within reach of at least two of the
   attacker's allies (2e.aonprd.com, e.g. the wolf). Allies that are down don't count (a guess: the rule says only "allies"). Set on or off before every damage roll. */
async function packAttack(tok, target) {
  const a = tok.actor, rules = [];
  for (const it of a?.items ?? []) for (const r of it.system?.rules ?? []) if (r.key === "RollOption" && r.toggleable && r.option === "pack-attack" && !(r.suboptions?.length)) rules.push({ it, r });
  if (!rules.length) return null; if (!target?.object) { await packOff(tok, false, rules); return null; }
  const near = alliesOf(tok.parent, tok).filter(t => t.object && t.id !== target.id && !isDown(t.actor) && t.actor.canAttack !== false).filter(t => {
    const reach = Number(t.actor.getReach?.({ action: "attack" })); const r = Number.isFinite(reach) ? reach : 5;
    return Math.min(...[t, ...partsOf(t)].filter(x => x.object).map(x => x.object.distanceTo(target.object, { reach: r }))) <= r; }).length;
  const on = near >= 2 && !a.hasCondition?.("confused");   /* confused, it treats no one as its ally */
  await packOff(tok, on, rules);
  return on;
}
/* review 2: set (or, after the damage roll, put back off) only where it differs, so no later roll by another path keeps a stale "on" */
async function packOff(tok, on = false, rules = null) {
  const a = tok.actor; rules ??= (a?.items?.contents ?? []).flatMap(   /* an embedded collection has no flatMap (live retest) */ it => (it.system?.rules ?? []).filter(r => r.key === "RollOption" && r.toggleable && r.option === "pack-attack" && !(r.suboptions?.length)).map(r => ({ it, r })));
  for (const { it, r } of rules) { const domain = r.domain ?? "all";   /* review 1: PF2e's own default domain */
    if (!!a.rollOptions?.[domain]?.[r.option] !== on) await watched(() => a.toggleRollOption(domain, r.option, it.id, on)); }
}
/** Put a creature in the fight, a troop as PF2e itself does. */
async function joinFight(combat, tok) {
  const troop = tok.flags?.pf2e?.troop?.id, sceneId = sceneOf(combat).id;
  return (await combat.createEmbeddedDocuments("Combatant", [troop ? { sceneId, hidden: tok.hidden, flags: { pf2e: { troop } } } : { tokenId: tok.id, actorId: tok.actorId, sceneId }]))[0] ?? null;
}
const isPart = (tok, t) => t.id !== tok.id && partsOf(tok).some(x => x.id === t.id);
function alliesOf(scene, tok) { return scene.tokens.contents.filter(t => t.id !== tok.id && !isPart(tok, t) && isLead(t) && t.actor?.isOfType?.("creature") && t.actor.isAllyOf?.(tok.actor) && floorsMeet(tok, t)); }
/* 0.68.2: an ally on a floor that doesn't meet this one isn't there for the turn: not named, healed or flanked with */
/** The allies a thinker is told of: those the GM hasn't hidden, and a burrowed one (hidden only because it is below ground) unless the GM had hidden it
    before it went down (0.16.0 review). The packet and a Delay use the same list. */
/** A monster's own conditions, and what they cost it (0.73.0), for its packet. */
const condsOf = a => { const conditions = (a.conditions?.active ?? []).map(c => c.value ? `${c.slug} ${c.value}` : c.slug), risks = conditionRisks(conditions); return { conditions, ...(risks.length ? { risks } : {}) }; };
const knownAllies = (scene, tok) => alliesOf(scene, tok).filter(a => !a.hidden || (isBelow(a) && !a.getFlag(ID, "burrowed")?.wasHidden));
/** What its next diagonal costs this turn, 5 or 10 ft: the 5-10 count runs across all its movement in the turn (Rules ID 444), and Foundry keeps that
    movement as the token's history until the turn changes. The thinker can't see the history, so the packet says it. */
function nextDiagonalFt(tok, scene) { const px = scene.grid.size, d = scene.dimensions; return diagonalsIn((tok.movementHistory ?? []).map(w => [Math.round((w.x - d.sceneX) / px), Math.round((w.y - d.sceneY) / px)])) % 2 ? 10 : 5; }
/** A monster's packet as things stand, plus the labels it needs. Writes nothing. turn: what this turn already used ({ spent, attacks, done, note }), on a re-plan. */
async function buildPacket(combat, tok, turn = {}, opts = {}) {
  /* notebook writes give out labels too: let the ones on their way land first, and hold new ones back until this packet's labels are saved by its
     caller (review 2: two creatures could be given the same label) */
  /* 0.54.0 (EB-8): held until the caller's save (`withPackets` lets it go when its work ends), not by a timer; a long backstop only */
  /* 0.59.0 (EB-49): a dry run (the `perceived` API) holds back no labels and draws no ground picture: it only reads */
  await bookQueue; const release = opts.dry ? () => {} : holdPacket();
  try { return { release, ...(await packetBody(combat, tok, turn, opts)) }; } catch (e) { release(); throw e; }   /* review 6: a throw lets it go at once */
}
async function packetBody(combat, tok, turn, opts = {}) {
  const scene = sceneOf(combat), t = turns(combat), memory = t.memory?.[tok.id] ?? {}, others = sense(combat, tok, memory), allies = knownAllies(scene, tok);   /* a GM-hidden or escaped ally isn't there for the thinker; a burrowed one is (it knows where its own are) */
  const known = others.filter(o => canTarget(o.state) || (o.state === "undetected" && memory[o.id])), labels = { ...(t.labels ?? {}) };
  let gearPeople = null;   /* 0.55.0 (EBS-15): the party's names, read once when a creature's gear is shown. Gear, conditions and how hurt it looks go only for
     a creature sight reaches (`looks`: sight, or Visioner's state, which is sight); one found only by a precise sense that isn't sight gives its place */
  const fresh = { ...assignLabels(labels, known.map(o => o.id), "E"), ...assignLabels(labels, [tok.id, ...allies.map(a => a.id)], "M") }; Object.assign(labels, fresh);
  const lv = levelOf(tok), { model, read } = await readMap(scene, { level: lv }), a = tok.actor, h = a.hitPoints, square = squareOf(tok, scene);
  const water = waterKinds(deepWater(scene, model), read), swimming = heightUp(tok) > 0 ? null : waterUnder(square, sizeOf(tok), water);   /* "calm" | "flowing" | null; a flier above the water isn't swimming */
  const speeds = a.system.movement?.speeds ?? {}, extra = Object.fromEntries(["fly", "swim", "climb", "burrow"].filter(k => speeds[k]?.value).map(k => [k, speeds[k].value]));
  const you = { label: labels[tok.id], name: nameFor(tok), ...(onParty(a) ? { side: "party" } : {}), square, size: a.size, nextDiagonal: nextDiagonalFt(tok, scene), actionsLeft: Math.max(0, actionsOf(a, combat) - (turn.spent ?? 0)), attacksMade: turn.attacks ?? 0, hp: `${h.value}/${h.max}`, speed: speeds.land?.value ?? 0, ...(Object.keys(extra).length ? { speeds: extra } : {}), ...(heightUp(tok) ? { height: heightUp(tok) } : {}), ...(swimming ? { swimming } : {}), ...condsOf(a), ...(await forcedNow(combat, tok, Object.fromEntries(Object.entries(labels).map(([i, l]) => [l, i])), !!opts.dry)), ...selfFacts(a), ...beingWord(a), strikes: await strikesOf(a, combat, tok), abilities: abilitiesOf(a, turn.began ?? null) };
  const book = await spellBook(a); if (book.length) you.spells = spellsOf(book);
  /* 0.66.0 (the Darkmoon Vale game: a line spell aimed one square off caught one foe where it could have caught more): for each harmful area spell and
     area ability, the aims from where it stands now that catch the most foes it perceives and none of its friends, as Foundry would place them */
  try { const t0 = Date.now();
    const fixed = { walls: solidWalls(scene, lv) }, one = (fn, what) => { try { fn(); } catch (e) { console.warn(`${ID} | best aims (${what})`, e); } };   /* review 10: one failing spell doesn't drop the rest */
    if (you.spells) book.forEach((s, k) => one(() => { if (s.area && (s.damaging || s.save) && !s.vital && s.ranks.some(x => x.pool == null || (Number(x.left) || 0) >= (x.cost ?? 1))) { const b = aimsFor(combat, tok, s.area, { range: s.range, touch: s.touch, spares: s.spares ?? null }, labels, others, fixed); if (b?.length) you.spells[k].bestAims = b; } }, s.name));
    /* review 4: only an area ability that harms (damage or a save), as for spells */
    if (Array.isArray(you.abilities)) for (const x of abilityList(a, turn.began ?? null)) one(() => { if (!x.areaAb || !(x.areaAb.damaging || x.areaAb.save) || x.usesLeft === 0 || x.rechargeRound) return; const b = aimsFor(combat, tok, x.areaAb.area, { range: x.areaAb.range ?? null, spares: x.areaAb.spares ?? null }, labels, others, fixed), row = you.abilities.find(y => y.id === x.id); if (b?.length && row) row.bestAims = b; }, x.name);
    if (Date.now() - t0 > 400) console.info(`${ID} | best aims for ${tok.name} took ${Date.now() - t0} ms`);
  } catch (e) { console.warn(`${ID} | best aims`, e); }
  { const su = sustainingOf(combat, tok); if (su.length) you.sustaining = su.map(x => ({ id: x.id, name: x.name, rank: x.rank, castInRound: x.round, ...(x.sustained ? { sustainedThisRound: true } : {}),
      ...(x.spell.area ? { area: `${x.spell.area.size}-foot ${x.spell.area.type}`, aim: aimWords(x.spell.area.type) ?? "the GM places it" } : {}), ...(x.spell.damage ? { baseDamage: x.spell.damage } : {}), text: x.spell.text.length > 600 ? `${x.spell.text.slice(0, 599)}…` : x.spell.text })); }   /* 0.46.0 */
  /* Climb and Release (0.15.0): what it holds (a Climb needs both hands free), weapons it let go of, and the trees near it, tallest guess included */
  const held = heldItems(a); if (held.length) you.holding = held.map(({ id, name }) => ({ id, name }));
  const droppedNow = [...new Set(strikesWithIds(a).filter(({ strike }) => droppedWeapon(a, strike)).map(({ strike }) => strike.label))]; if (droppedNow.length) you.dropped = droppedNow;
  const up = treeUp(tok, scene), far = t => Math.max(Math.abs(t.at[0] - square[0]), Math.abs(t.at[1] - square[1]));
  const near = treesOf(read).filter(t => far(t) <= GROUND_RADIUS).sort((x, y) => far(x) - far(y)).slice(0, 12);
  if (up || near.length) you.climb = { trees: near, ...(up ? { up: { tree: up.at, top: up.top } } : {}) };
  /* Burrow (0.16.0): whether it is under the ground now, whether the ground it stands on is soil, and on a map the module can't read whose ground isn't
     judged yet, the request to judge it from a picture (Rhea, 2026-11-08: Angel judges each map in play) */
  const burrows = burrowSpeedOf(a) > 0, glides = burrows && glidesThroughRock(a), isDeep = burrows ? deepWater(scene, model) : null, soil = burrows ? soilOf(scene, model, read, isDeep, glides ? glideBounds(scene, model) : null) : null;
  if (burrows) {
    /* a glider needs no soil judged (rock is no bar to it), but it needs to know which of the map's own walls are stone (0.17.0) */
    const below = isBelow(tok), judge = !glides && !read && !groundJudged(scene, lv), judgeWalls = glides && plainWalls(scene, lv).length > 0 && !wallsJudged(scene, lv);
    const shown = (judge || judgeWalls) && isRunner() && !opts.dry ? await showGroundPicture(scene, lv).catch(e => { console.warn(`${ID} | ground picture`, e); return false; }) : false;
    const picture = { size: mapSquares(scene), picture: shown ? `a picture of the whole map with numbered squares is on the runner's page, element #${GROUND_EL}` : "no picture could be drawn: judge from the ground map, or answer \"none\"" };   /* 0.55.0 (EBS-5): the scene's name is campaign text, so it isn't sent */
    you.burrow = { below, soilHere: footprintAt(square, sizeOf(tok)).every(([i, j]) => soil(i, j)),
      ground: glides ? "it glides through rock and earth alike (\"r\" on the ground map is no bar to it); only deep water, trees, doors and walls that aren't stone stop it, and it comes up only onto open floor"
        : read ? "known: the module read this map (\"r\" on the ground map is rock)" : judge ? "not judged yet: everywhere counts as rock" : "judged: soil is where the GM's soil areas are (\"r\" on the ground map is rock)",
      ...(glides ? { glides: true, walls: !plainWalls(scene, lv).length ? "known: the map's own walls (stone features pass, trunks don't)" : judgeWalls ? "not judged yet: every wall stops it" : "judged: walls inside the GM's stone-walls areas are stone; others stop it" } : {}),
      ...(judge ? { judgeGround: picture } : {}), ...(judgeWalls ? { judgeWalls: picture } : {}) };
  }
  const cover = visionerApi();
  if (offGrid(tok, scene)) you.offGrid = true;
  if (!fleeAllowed(combat)) you.noFlee = true;   /* 0.50.0: the GM's "Monsters may flee" is off for this fight */
  /* already Taking Cover: the cover it has now comes from that, so it isn't listed as cover to Take Cover from (it can't take it again until it moves or attacks) */
  const taking = takingCover(tok), coverList = cover ? others.filter(o => SEES.includes(o.state) && labels[o.id] && STANDARD.includes(coverOf(cover, o.token, tok))).map(o => labels[o.id]) : [];
  you.takeCover = { taking, ...(taking ? { why: "Taking Cover now: the standard cover in stealth.standardCoverFrom comes from that, and Taking Cover ends on moving off this square or attacking." } : {}), nextToCover: nearCoverFor(scene, lv)(square, sizeOf(tok)), standardCoverFrom: taking ? [] : coverList };
  /* what it knows of its own stealth (Rhea, 2026-11-07, B): what it last tried and whether it is still hiding, the light where it stands, its own
     concealment and who it has standard cover from; never whether a secret roll worked, but (Rhea, 2026-12-04) which foes have plainly found it since */
  const tried = t.stealth?.[tok.id] ?? null;
  const found = tried ? foundBy(tok, tried).map(fid => labels[fid]).filter(Boolean) : [];
  you.stealth = { lastTried: tried ? `${tried.did === "sneak" ? "Sneaked" : "Hid"} in round ${tried.round}, and has only Hidden, Sneaked or Stepped since` : null, ...(found.length ? { foundBy: found } : {}), light: lightOn({ x: tok.object.center.x, y: tok.object.center.y, elevation: Number(tok.elevation) || 0 }, scene), concealed: !!a.hasCondition?.("concealed"), standardCoverFrom: coverList };   /* the real list: Taking Cover itself allows a Hide */
  /* its mind (0.24.0): the profile from its layers, with party names turned into the labels of those it perceives or knows as allies and any line
     naming someone else held back (the same gate as the GM's note); `mindHeld` goes with the request so the GM can be told why a line was left out */
  const nameable = new Set([tok.id, ...allies.map(x => x.id), ...others.filter(o => canTarget(o.state)).map(o => o.id)]), minded = mindOf(scene, tok, combat, id => nameable.has(id) ? labels[id] ?? null : null);
  /* its notebook (0.25.0): what it remembers of this fight that its Mind can use, its allies' deeds since its last turn, its side's tally */
  /* its band (0.26.0): by its Discipline, the band's nature, who leads and the plan written at build, and once the leader has fallen, that it has
     (the band knows at once: Rhea, R3-10). A creature with no Discipline shares nothing: no band, and nothing of what the others did or how its
     side stands. The leader is named only by a label this monster already has (a GM-hidden ally stays unnamed). */
  const discipline = minded.assembled.lines.discipline?.pick ?? "loose", banded = onParty(a) ? { band: null, bandNow: null, held: [] } : bandPacket(scene, tok, combat, { labelOf: id => nameable.has(id) ? labels[id] ?? null : null, fallen: fellWord, discipline });
  const notebook = forPacket(books(combat)[tok.id], { rung: rungOf(minded.mind?.pick?.mind), since: deedsSince(combat, tok.id), side: sideOf(combat, tok), shares: onParty(a) || discipline !== "none", forms: P(tok, combat) });
  /* orders (0.28.0): what it has heard from its leader, whom it was told of and hasn't perceived, and for a leader whether it may give one */
  const orders = onParty(a) ? null : ordersBlock(combat, tok, { labels, nameable, memory, discipline });
  /* speech (0.29.0): whether it may say its sentence to the party this round and whether it may yield; and who around it has given itself up */
  const speech = speechForPacket(speechCtx(combat, tok), { party: onParty(a) });
  /* tier 3d (0.30.0): which of the creatures it sees its allies have lost (it could Point one out); a handler's command in force for this turn;
     and for a creature that changed sides, where it came from */
  const lost = lostByAllies(combat, tok, others);
  const cmd = commandNow(combat, tok), command = cmd && (cmd.degree >= 2 || cmd.angel) ? commandForPacket(cmd, { from: nameable.has(cmd.by) ? labels[cmd.by] ?? null : null, sees: !cmd.foe || others.some(o => labels[o.id] === cmd.foe && canTarget(o.state)), forms: P(tok, combat) }) : null;
  const turned = turnedPacket(combat, tok, id => nameable.has(id) ? labels[id] ?? null : null); if (turned) you.changedSides = turned;
  /* earth barriers (0.35.0): what it sees of each slab on the map, its caster by label only when it perceives them */
  const barriers = a.hasCondition?.("blinded") ? [] : barriersNear(combat, tok).map(b => ({ label: b.label, squares: b.squares, by: nameable.has(b.caster) ? labels[b.caster] ?? null : null, ac: b.ac, hardness: b.hardness, hp: `${Math.max(0, b.hp)}/${b.max}` }));
  /* how the fight found it (0.41.0, F-3: "fully integrated with the monster minds"): one line of its mind, the same bytes all fight until it wakes */
  if (!onParty(a)) { const st = startOf(combat, tok), w = startWords(st, P(tok, combat), { woke: turns(combat).woke?.[tok.id] ?? null, asleepNow: st === "asleep" && asleepNow(a) }); if (w) minded.mind = { ...(minded.mind ?? {}), started: w }; }
  /* flanking (0.44.0, F-10): the squares that flank a foe with an ally, how dangerous each is, and its own back; by its mind */
  const flank = await flankFor(combat, tok, { you, others, allies, labels, minded, discipline }).catch(e => { console.warn(`${ID} | flank`, e); return null; });
  const packet = packetOf({ you, flank: flank?.block ?? null, mind: minded.mind, band: banded.band, bandNow: banded.bandNow, orders, speech, command, notebook, round: combat.round, memory, note: turn.note ?? null, done: turn.done ?? [], barriers, ground: groundAround(model, square, GROUND_RADIUS, undefined, takeCoverSquares(scene, lv), water, soil && !glides ? (x, y) => !soil(x, y) && !model.blocked[model.idx(x, y)] && !water(x, y) : null),
    allies: allies.map(x => ({ label: labels[x.id], name: nameFor(x), square: squareOf(x, scene), ...(heightFrom(x, tok) ? { height: heightFrom(x, tok) } : {}), ...(isBelow(x) ? { below: true } : {}), healthWord: wordsFor(x.actor), ...beingWord(x.actor), ...(bmImmune(x.actor, a) ? { bmImmune: "immune to your Battle Medicine" } : {}), conditions: visibleConditions(conditionsOn(x.actor)), ...(stoodDown(x) ? { yielded: true } : {}) })),
    others: others.map(o => ({ id: o.id, state: o.state, label: labels[o.id], square: o.square, ...(o.pointed ? { pointed: true } : {}), ...(lost.has(o.id) && !isDeadNow(o.token.actor) ? { alliesLost: true } : {}), height: o.pointed ? o.height ?? 0 : heightFrom(o.token, tok), offGrid: offGrid(o.token, scene), size: o.token.actor.size, distance: o.distance, ...(o.looks ? { gear: gearOf(o.token.actor, gearPeople ??= partyPeople(scene, () => null)), conditions: visibleConditions(conditionsOn(o.token.actor)), healthWord: wordsFor(o.token.actor) } : { gear: [], conditions: [] }), ...beingWord(o.token.actor), cover: cover?.getAutoCoverState?.(tok.object, o.token.object) ?? "none", ...(stoodDown(o.token) ? { yielded: true } : {}) })) });
  return { packet, labels: labelsOf(others.map(o => ({ id: o.id, state: o.state, label: labels[o.id] }))), fresh, others, mindHeld: [...minded.held.map(h => h.key), ...banded.held.map(k => `band.${k}`)], flank: flank?.open ? { open: flank.open, has: flank.flanking ?? 0, use: flank.use, mind: flank.mind, discipline: flank.discipline } : null };
}
/** The flanking part of a packet (0.44.0, F-10; flank.mjs does the working out): only creatures this monster knows of, each with what shows of it
    (its size, how far its weapon reaches, whether it is up and able to fight), a foe's reaction only once this monster has seen it used (a
    "reactive" line in its notebook, whatever its Mind makes of the rest of that notebook), and routes through the world as it knows it. Nothing
    when PF2e's flanking automation is off, or when it is in the air or under the ground (heights aren't worked out). Returns { block, open, use,
    mind, discipline } or null. */
async function flankFor(combat, tok, { you, others, allies, labels, minded, discipline }) {
  if (game.pf2e?.settings?.automation?.flanking === false) return null;
  const scene = sceneOf(combat), a = tok.actor; if (heightUp(tok) > 0 || isBelow(tok)) return null;
  const mindPick = minded.mind?.pick?.mind ?? minded.assembled?.lines?.mind?.pick ?? null, use = flankUse(mindPick, onParty(a) && !minded.assembled?.lines?.discipline ? null : discipline);
  const flat = t => heightUp(t) === 0 && !isBelow(t) && sameFloor(tok, t), fl = x => x?.attributes?.flanking ?? {}, reachOf = x => { const r = Number(x.getReach?.({ action: "attack" })); return Number.isFinite(r) ? r : 5; }, held = x => ["paralyzed", "petrified", "restrained"].some(c => x.hasCondition?.(c));
  const foes = others.filter(o => canTarget(o.state) && labels[o.id] && flat(o.token) && !stoodDown(o.token)).map(o => { const x = o.token.actor, seen = SEES.includes(o.state) && !o.pointed;
    /* a foe it only hears (hidden, or pointed out) shows nothing: an ordinary reach, able, and no guess from a weapon it can't see (review 4) */
    return { label: labels[o.id], square: o.square, size: sizeOf(o.token), reach: seen ? reachOf(x) : 5, able: !seen || (!isDown(x) && !held(x)), seen, flankable: !(seen && isDeadNow(x)),   /* 0.66.0 live test: no square to flank a foe already dead */
      seenReact: Object.values(books(combat)[tok.id] ?? {}).some(l => l && !l.x && l.k === "reactive" && l.a === labels[o.id]),
      looksMartial: !seen ? false : x.isOfType?.("character") ? x.itemTypes.weapon.some(w => w.isEquipped && (w.handsHeld ?? 0) > 0 && !w.isRanged) : (x.itemTypes?.melee ?? []).some(m => !m.isRanged) }; });
  const friends = allies.filter(t => labels[t.id] && flat(t) && !t.hidden && !stoodDown(t)).map(t => ({ label: labels[t.id], square: squareOf(t, scene), size: sizeOf(t), reach: reachOf(t.actor), able: !isDown(t.actor) && !held(t.actor) && !!t.actor.canAttack && fl(t.actor).canFlank !== false }));
  if (!foes.length) return null;
  const melee = (you.strikes ?? []).filter(s => !("range" in s)), speed = landSpeed(a), prone = !!a.hasCondition?.("prone");
  const me = { label: you.label, square: you.square, size: sizeOf(tok), reach: Math.max(0, ...melee.map(s => Number.isFinite(Number(s.reach)) ? Number(s.reach) : 5)), able: !!a.canAttack && !cantAttack(a) && fl(a).canFlank !== false, flankable: fl(a).flankable !== false, speed, actions: you.actionsLeft, canMove: !cantMove(a) && speed > 0 && !prone, canStep: speed >= 10 };   /* prone: it must Stand before any Stride or Step, so no square is promised (review 1) */
  const route = await mover(combat, tok, speed * 2, knownTo(combat, tok, others));
  const world = { route: (from, to) => route(from, to), step: (from, to) => route(from, to, [], { step: true }), free: route.freeAt };
  const v = flankView({ me, allies: friends, foes, use, world });
  return { ...v, use, mind: lineWords("mind", { pick: mindPick }) , discipline: lineWords("discipline", { pick: discipline }) };
}

/** Has this creature fallen, as its band counts it (R3-2: down, dead or fled)? */
function fallenWord(tok) { const a = tok?.actor; if (!a) return "gone";
  /* asleep is not fallen: the builder puts Unconscious on a monster built asleep, and its band must not run while the boss sleeps (0.26.0 review 1) */
  return tok.getFlag(ID, "escaped") ? "fled" : isDeadNow(a) ? "dead" : (a.hitPoints?.value ?? 1) <= 0 || a.hasCondition?.("dying") ? "down" : null; }
/** Standing for leading (B-11, 0.39.7): not fallen as the band counts it, and not hidden by the GM (a hidden leader is never acted on, so the heir keeps leading). */
const leadsAgain = tok => !fellWord(tok) && !(tok?.hidden && !tok.getFlag(ID, "escaped"));
/** A creature that has yielded in a fight still going (0.29.0): its token's flag, or null. `prisonerOf`: its yield was accepted. `stoodDown`:
    either. `fellWord`: fallen as its band counts it, a leader that gave itself up included (its band acts on that as on a fall). */
const liveFlag = (tok, key) => { const y = tok?.getFlag?.(ID, key); return y && game.combats.get(y.combat)?.started ? y : null; };
/* a prisoner is out of the tracker. One still in it (Accepted cut off by a reload before its combatant went, or the GM putting it back in the
   tracker by hand) reads as yielded: it stands down and its row has the buttons again (0.29.0 review 1) */
const inTracker = (tok, combatId) => !!game.combats.get(combatId)?.combatants.some(c => tidOf(c) === tok.id);
const yieldOf = tok => { const y = liveFlag(tok, "yielded"); if (y) return y; const p = liveFlag(tok, "prisoner"); return p && inTracker(tok, p.combat) ? { ...p, round: p.yielded ?? p.round } : null; };
const prisonerOf = tok => { const p = liveFlag(tok, "prisoner"); return p && !inTracker(tok, p.combat) ? p : null; }, stoodDown = tok => !!(yieldOf(tok) || prisonerOf(tok));
const fellWord = tok => fallenWord(tok) ?? (stoodDown(tok) ? "yielded" : null);
/* Keep what each ticked monster can perceive as the fight moves, so a monster's memory is where it last perceived someone and not where they stood on its own last turn. */
async function noteWhatTheySense(combat) {
  if (!onFightScene(combat)) return;
  const t = turns(combat), change = {};
  for (const c of combat.combatants) { const tok = c.token; if (!tok?.object || !(keepsBook(tok) || (tok.getFlag(ID, "run") && runnable(tok))) || tok.actor?.isDead) continue;   /* every monster, ticked or not (0.25.0): a notebook and a line of hers need to know whom it has perceived */
    const mem = t.memory?.[tok.id] ?? {}, now = remember(mem, sense(combat, tok, mem), combat.round);
    for (const [id, m] of Object.entries(now)) change[`memory.${tok.id}.${id}`] = m; }
  if (Object.keys(change).length) await saveTurns(combat, change);
}
/** What this monster perceives right now, as a packet. GM only, and only on a page with the fight open: anywhere else the sight tests would read the wrong map. */
export async function perceived(tokenId, combat = game.combat) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const tok = sceneOf(combat)?.tokens.get(tokenId); if (!tok) throw new Error("That token isn't in this fight's scene.");
  return holdFloor(tok, async () => {
  if (isRunner() && levelOf(tok)) await ensureScene(combat, tok, { wait: 15000, steal: false });   /* its own floor in view, never taken from a turn at work (0.68.2) */
  if (!onFightScene(combat) || !inView(tok) || !tok.object) throw new Error("This page doesn't have the fight's map open on that creature's floor, so it can't tell.");
  const p = await buildPacket(combat, tok, {}, { dry: true }); p.release(); return p.packet; });   /* writes nothing: no hold, no picture (0.54.0, EB-8; 0.59.0, EB-49) */
}

/* ---------- a turn starts ---------- */
/* pf2e.startTurn fires on Foundry's active GM only, which the runner may not be, so the runner watches the Combat itself. The guard is by round and
   combatant, not turn number: Workbench moves a PC's initiative at 0 HP, which changes the turn number in the middle of a monster's turn. */
const starting = new Set(), turnAt = new Map(); let changedAt = null;
/** A creature in a fight changed (its actor, an item on it, its combatant): the runner notes when, for `settle`. Called from the hooks in main.mjs. */
export function noteChange(doc) {
  if (!isRunner()) return;
  const actor = doc?.documentName === "Actor" ? doc : doc?.documentName === "Combatant" ? doc.actor : doc?.parent?.documentName === "Actor" ? doc.parent : null; if (!actor) return;
  if (game.combats.some(c => c.started && c.combatants.some(ofActor(actor)))) changedAt = performance.now();
}
/** Waits for the start of the turn to settle (`settleWait` in turn.mjs) and returns how long that took, in ms, counted from the turn change. A turn
    asked for some other way (a tick during the turn, a reload) has no turn change to count from, so it waits from now. */
async function settle(combat, combatant) {
  const since = settleFrom(turnAt.get(combat.id) ?? null, performance.now()); turnAt.delete(combat.id);
  /* PF2e's own turn start has arrived once the combatant's flag names this round (already true for a turn that comes back after a Delay) */
  const begun = () => combatant.flags?.pf2e?.roundOfLastTurn === combat.round;
  for (;;) { const ms = settleWait({ since, lastChange: changedAt, now: performance.now(), begun: begun() }); if (ms <= 0) return Math.round(performance.now() - since); await sleep(Math.min(ms, 50)); }
}
async function onTurnChange(combat) {
  if (!isRunner() || !combat?.started) return;
  const fightGone = () => !game.combats.has(combat.id);   /* 0.58.0 (EB-54): a fight deleted during one of the awaits below ends the call, before any write */
  const combatant = combat.combatant, tok = tokenOf(combat, combatant);
  if (tok && yieldOf(tok) && runnable(tok)) return passTurn(combat, combatant, tok);   /* it has yielded (0.29.0): the module passes its turn, ticked or not */
  /* Command an Animal (0.30.0): its handler's command is for this turn. A failure: it does nothing, and the module passes the turn (0.29.0's
     pass request), ticked or not, unless she took it with Play it myself. A critical failure: the turn waits for her (Play it myself, or Let
     Angel plan it). A success goes on as any turn, with the command in its packet. */
  const cmd = tok && runnable(tok) && turns(combat).commands?.[tok.id] ? await commandAtTurn(combat, tok) : null;
  if (fightGone() || combat.combatant?.id !== combatant?.id) return;
  if (cmd && outcomeOf(cmd.degree) === "nothing") return cmd.own ? undefined : passTurn(combat, combatant, tok, "command");   /* taken with Play it myself: hers, and Angel isn't asked */
  if (cmd && outcomeOf(cmd.degree) === "gm" && !cmd.angel) return;
  if (!tok?.getFlag(ID, "run") || !runnable(tok)) { followTurn(combat).catch(e => console.warn(`${ID} | floor`, e)); return; }
  if ((partyMember(tok.actor) || playerChar(tok.actor)) && isDown(tok.actor)) return;   /* dying or unconscious: its turn (the recovery check) is the GM's, and every plan would be refused (0.18.0 review) */
  /* 0.49.0 (cm-7): a monster that is down (dying, or knocked out at 0 HP: the Conditions Manager's dying rules and its recovery check) can't act:
     after its turn's start (the recovery check) the module passes the turn */
  if (monsterDown(tok.actor)) return passTurn(combat, combatant, tok, "down");
  /* a sleeping monster (0.41.0, F-3): its Perception check against the noise at the start of its turn; awake, its turn goes on; still asleep, it passes */
  await startsDone.get(combat.id);   /* the gear at the fight's start is on before the first packet (review 10) */
  if (fightGone()) return;
  if (!partyMember(tok.actor) && !playerChar(tok.actor) && asleepNow(tok.actor)) { const woke = await wakeAtTurn(combat, combatant, tok);
    if (fightGone() || combat.combatant?.id !== combatant?.id) return; if (!woke) return passTurn(combat, combatant, tok, "asleep"); }
  /* the round as this call found it (0.29.0, u-81): a turn asked for late (a tick during the turn) could wait out the settle time while the round
     moved on and the same creature came up again, and was then stamped with the new round beside that round's own request: two for one turn */
  const round = combat.round, key = `${combat.id}.${round}.${combatant.id}`; if (starting.has(key)) return;
  /* a Delay ends the request and the monster comes back later this round for a whole new turn (0.12.0): a delayed request never blocks it */
  const mine = Object.values(turns(combat).requests).filter(r => !r.reaction && r.combatantId === combatant.id && r.round === combat.round);
  if (mine.some(r => !r.delayed && !r.passed)) return;   /* a turn the module passed for a yield that has since ended (Fight on, a blow) is asked for after all */
  const afterDelay = mine.some(r => r.delayed);
  starting.add(key);   /* before the first await (0.39.10): a second call during the flag's round trip found no key and made a second request */
  try { await holdFloor(tok, async () => {
    if (afterDelay && combatant.flags?.[HUD]?.delayed && game.modules.get(HUD)?.active) await combatant.unsetFlag(HUD, "delayed").catch(e => console.warn(`${ID} | HUD delayed flag`, e));   /* back in the order: the tracker's hourglass goes */
    const settled = await settle(combat, combatant);   /* start-of-turn effects: wait until the creatures have stopped changing (0.23.0) */
    if (fightGone() || combat.combatant?.id !== combatant.id || combat.round !== round) return;
    const opened = await ensureScene(combat, tok);
    if (fightGone() || combat.combatant?.id !== combatant.id || combat.round !== round) return;
    if (!tok.getFlag(ID, "run") || !runnable(tok)) return;   /* its tick went while the turn settled: a player back mid-start (0.40.0 review 4) */
    const id = foundry.utils.randomID(8), base = { state: "requested", combatantId: combatant.id, tokenId: tok.id, round, turn: combat.turn, at: Date.now(), since: clock(), began: Date.now(), settled, log: {}, ...(afterDelay ? { afterDelay: true } : {}) };
    if (!opened || !tok.object) return await save(combat, id, { ...base, labels: {}, note: cantOpen() });   /* no map, no packet: words instead of silent wrong answers */
    /* 0.51.0 (W3): no stale hiding either way between it and the others before it is told what it perceives (the Wolf missed a character 10 ft away
       in bright light) */
    await sweeping; await honestHiding(tok, { both: true }).catch(e => console.warn(`${ID} | stale hiding`, e));   /* after the turn-change sweep, never beside it (review 4) */
    if (fightGone() || combat.combatant?.id !== combatant.id || combat.round !== round) return;
    /* with the fight-start look's packets, one at a time (0.33.0): two packets built at once could give one label to two creatures */
    const failed = await withPackets(async () => {
      if (fightGone()) return true;   /* review of 0.58.0: the fight can go while the packets queue */
      let built; try { built = await buildPacket(combat, tok, { began: base.began }); } catch (e) { console.error(`${ID} | packet`, e); await save(combat, id, { ...base, labels: {}, note: `I couldn't work out what ${tok.name} perceives (${e.message}). Play this turn yourself.` }); return true; }
      if (fightGone() || !isRunner()) return true;   /* 0.59.0 (u-210, seen live): a fight deleted while the packet was built: no request write to a gone fight; nor from a page that stopped being the runner meanwhile (review) */
      await saveTurns(combat, { [`requests.${id}`]: { ...base, labels: built.labels, packet: built.packet, ...(built.mindHeld.length ? { mindHeld: built.mindHeld } : {}), ...(built.flank ? { flank: built.flank } : {}), seen: situationNow(combat, tok, built.labels, built.others), nbAt: Date.now(), note: null, tries: 0, pos: 0 }, ...eventChange("turn", id, 0), ...packetExtras(combat, tok, built), ...slimOld(combat, tok) });
      return false; });
    if (failed) return;
    if (!fightGone() && !tok.getFlag(ID, "run")) await playMyself(combat, id);   /* unticked while it was being asked for (0.29.1 review 1): hers, as an untick on the turn is */
  }); } finally { starting.delete(key); }
}
const cantOpen = () => `${game.user.name} couldn't open the fight map. Play this turn yourself.`;
const TOKEN_GONE = "{Their} token is gone from the map, so the turn stopped. Play the rest yourself if {they} should still act.";
/* new labels and memory that come with a packet */
/** The change that slims the older requests' packets as a new one comes for `tok` (`packetsToSlim`): the packet goes, `kept` holds its small part. */
function slimOld(combat, tok) {
  const reqs = turns(combat).requests ?? {}, del = foundry.data.operators.ForcedDeletion.create();
  return Object.fromEntries(packetsToSlim(reqs, tok.id).flatMap(id => [[`requests.${id}.packet`, del], [`requests.${id}.kept`, slimPacket(reqs[id].packet)]]));
}
function packetExtras(combat, tok, built) {
  const change = {}; for (const [k, v] of Object.entries(built.fresh)) change[`labels.${k}`] = v;
  for (const [k, v] of Object.entries(remember(turns(combat).memory?.[tok.id] ?? {}, built.others, combat.round))) change[`memory.${tok.id}.${k}`] = v;
  /* a pointed-out belief ends once its own senses give it a square (0.30.0): it doesn't come back when it loses the creature again */
  const held = turns(combat).pointed?.[tok.id] ?? {}; for (const o of built.others) if (held[o.id] && canTarget(o.raw)) change[`pointed.${tok.id}.${o.id}`] = gone();
  return change;
}
/* Down: no HP left, dying, unconscious or dead. A creature the monster can see falling is the change that matters most. */
export const isDown = actor => !actor || (actor.hitPoints?.value ?? 1) <= 0 || !!actor.isDead || ["dying", "unconscious"].some(c => actor.hasCondition?.(c));
const conditionWords = actor => (actor.conditions?.active ?? []).map(c => c.value ? `${c.slug} ${c.value}` : c.slug);
/** What the rest of the turn rests on, as things stand: the monster itself, and each creature it could name when asked (labels: label to token id). */
function situationNow(combat, tok, labels = {}, others = null) {
  const a = tok.actor, h = a.hitPoints ?? {};
  others ??= sense(combat, tok, turns(combat).memory?.[tok.id] ?? {});
  const byId = new Map(others.map(o => [o.id, o])), seen = {};
  for (const [label, id] of Object.entries(labels)) { const o = byId.get(id); if (o) seen[label] = { square: o.square, state: o.state, down: ["observed", "concealed"].includes(o.state) ? isDown(o.token.actor) : null }; }   /* a hidden one shows its square only: whether it went down isn't the monster's to know (0.33.1, review) */
  return situationOf({ me: { square: squareOf(tok, sceneOf(combat)), hp: (h.value ?? 0) + (h.temp ?? 0), actions: actionsOf(a, combat), conditions: conditionWords(a) }, others: seen });
}
/** The runner's answer to any change on the Combat. */
/* whose turn the runner last handled, by combat: a turn can pass with no `updateCombat` carrying `turn` (0.24.0, below) */
const turnOf = new Map();
/* 0.53.0 (EB-1, EB-35): the creature and round of the last turn the runner handled, by combat, so a write that keeps the turn in place or a step back
   isn't taken for a turn that ended (`turnShift`) */
const lastTurn = new Map();
/* 0.53.0 (review 5): fights the GM has stepped back in since the last real turn change: a waiting request there isn't closed as "moved on", since
   no turn has ended (the same rule `closeLeftWaiting` keeps by not running on a step back) */
const steppedBack = new Set();
/** A fight is over: nothing of it is kept on this page. */
export const onCombatGone = combat => { hitsLeft(combat); kept.delete(combat?.id); written.delete(combat?.id); turnOf.delete(combat?.id); lastTurn.delete(combat?.id); steppedBack.delete(combat?.id); turnAt.delete(combat?.id); pausedNow.delete(combat?.id); pauseEnds.delete(combat?.id); clearTimeout(looking.get(combat?.id)); looking.delete(combat?.id);
  for (const id of Object.keys(combat?.getFlag?.(ID, "turns")?.requests ?? {})) { waited.delete(id); reloadedRuns.delete(id); }
  for (const c of combat?.combatants ?? []) hpSeen.delete(tidOf(c)); };   /* 0.39.10: the next fight's HP baseline starts from its own first turn, not from where this one ended */
/** The current combatant was deleted (Let them get away, or the GM removing it): the turn number stays the same, so core hands the turn to the next
    survivor with `combatTurnChange` and the system's turn start but no `updateCombat` with `turn` in it (14.370, seen live 2026-11-10: the next
    ticked monster was never asked). Called from both `combatTurnChange` and `deleteCombatant`; it waits a moment so an ordinary turn change, which
    `updateCombat` handles, has been noted first, and then handles only a turn nobody handled. */
export function onTurnHandedOn(combat) {
  if (!isRunner() || !combat?.started) return;
  setTimeout(() => { if (!game.combats.has(combat.id) || !combat.started) return; const now = combat.combatant?.id ?? null;
    if (!handedOn(turnOf.has(combat.id), turnOf.get(combat.id) ?? null, now)) return;
    onCombatUpdate(combat, { turn: combat.turn }); }, 150);
}
/* A second look a moment after every turn change (0.29.0, seen live): when two turn changes land within about 200 ms (an Auto monster ends its
   turn and the GM presses next turn in the same moment), this page's `combat.combatant` can read the creature before for an instant, so the look
   above takes the turn for an unticked creature's and nobody asks for the monster's. `onTurnChange` asks at most once for a turn, so looking
   again costs nothing when the first look was right. */
const LOOK_AGAIN_MS = 1200, looking = new Map();
function lookLater(combat) {
  clearTimeout(looking.get(combat.id));
  looking.set(combat.id, setTimeout(() => { looking.delete(combat.id); if (game.combats.get(combat.id)?.started) onTurnChange(combat).catch(e => console.error(`${ID} | turn`, e)); }, LOOK_AGAIN_MS));
}
export function onCombatUpdate(combat, change, options = {}) {
  if (!isRunner()) return;
  /* 0.53.0 (code review EB-1, EB-35): what the update did to the turn, read before anything awaits. Only a turn that really ended ("forward") runs the
     turn-end chain: Previous turn ("back") ended nobody's turn, so the creature up keeps its sustained spells, reaction and effects; the module's own
     write that keeps the turn in place after an initiative change ("same") changes nothing at all. */
  const moved = "turn" in change || "round" in change, now = { cid: combat.combatant?.id ?? null, round: combat.round };
  const shift = !moved ? null : options?.[ID]?.keptTurn ? "same" : turnShift(lastTurn.get(combat.id) ?? null, now, options?.direction ?? 0);   /* the module's own write that keeps the turn (`saveTurn`) is always "same" */
  if (moved && shift !== "same") lastTurn.set(combat.id, now);
  if (shift === "back") steppedBack.add(combat.id); else if (shift === "forward") steppedBack.delete(combat.id);
  const ended = shift === "forward", began = ended || shift === "back";
  if (moved) turnOf.set(combat.id, combat.combatant?.id ?? null);
  if (began) turnAt.set(combat.id, performance.now());
  if (ended) closeLeftWaiting(combat).catch(e => console.warn(`${ID} | left waiting`, e));   /* 0.50.0: a request the table played by hand; never on Previous turn (review 3) */
  if (began && !ended) noteHandled(combat);
  if (ended) booked(() => markTurn(combat));   /* fight memory: allies' deeds count from a monster's last turn */   /* when the turn change arrived: `settle` counts from here */
  if (began && !ended) { onTurnChange(combat).catch(e => console.error(`${ID} | turn`, e)); lookLater(combat); }   /* stepped back: the creature up now is asked as at any turn start (asked at most once a turn), nothing ends */
  if (ended) { turnEnded(combat, { ...(combat.previous ?? {}) }).then(() => onTurnChange(combat)).catch(e => console.error(`${ID} | turn`, e));   /* the turn that just ended, read before anything awaits */
    lookLater(combat); lookCheck(combat).catch(e => console.warn(`${ID} | look`, e)); }   /* the fight-start look (0.33.0): started at the fight's start, dropped once round 1 is over */
  if (began && combat.started) sweeping = sweeping.then(() => sweepHiding(combat)).catch(e => console.warn(`${ID} | stale hiding`, e));   /* 0.51.0: every pair, at each turn change (setting), one sweep at a time */
  fightStart(combat);
  act(combat);
  if (turns(combat).owed) owedLater(combat);   /* a line closed, or the step that left it just saved (0.72.0) */
}
/** What is done once at a fight's start: monsters that start Hidden (B-7, 0.33.2) and their gear (F-3, 0.41.0; a turn waits for it, review 10). */
function fightStart(combat) {
  if (combat.started && !turns(combat).hidStart) hiddenAtStart(combat).catch(e => console.warn(`${ID} | hidden at the start`, e));
  if (combat.started && !turns(combat).starts && !startsDone.has(combat.id)) startsDone.set(combat.id, startsAtStart(combat).catch(e => console.warn(`${ID} | starts`, e)));
}
/** Everything a turn's end sets off, before the next creature is asked for. prev: Combat#previous (or `missedTurns`'s record of it), read by the caller
    before anything awaits. Reactions, waits and a player's return run beside the ordered chain. Never throws. */
function turnEnded(combat, prev) {
  turnReactions(combat, prev.tokenId ?? tidOf(combat.combatants.get(prev.combatantId))).catch(e => console.warn(`${ID} | reactions`, e));   /* monsters' reactions (0.21.0): open offers lapse, the new creature's reaction comes back */
  leaveWaiting(combat).catch(e => console.warn(`${ID} | waiting`, e)).then(() => dropInstantAreas(combat, currentRequest(combat) ? { id: currentRequest(combat).id, pos: 0 } : null)).catch(e => console.warn(`${ID} | areas`, e));
  finishBack(combat, prev).catch(e => console.warn(`${ID} | back`, e));   /* a player came back during that turn (0.40.0, F-2) */
  return fallIfAloft(combat, prev).catch(e => console.warn(`${ID} | fall`, e)).then(() => endUnsustained(combat, prev)).catch(e => console.warn(`${ID} | sustain`, e)).then(() => sinkNote(combat, prev)).catch(e => console.warn(`${ID} | sink`, e)).then(() => settleClimbers(combat)).catch(e => console.warn(`${ID} | climbing`, e)).then(() => settleBurrowers(combat)).catch(e => console.warn(`${ID} | burrowing`, e)).then(() => noteWhatTheySense(combat)).catch(e => console.warn(`${ID} | memory`, e)).then(() => checkSides(combat)).catch(e => console.warn(`${ID} | sides`, e)).then(() => settleBands(combat)).catch(e => console.warn(`${ID} | bands`, e));
}
/* ---------- turns that passed while the runner's page was away (0.67.2, EB-90) ----------
   A page that reloads across a turn change never hears it, and nothing the change sets off happened: the creature now up kept its reaction spent for the
   whole round, a flier hung in the air, a player back from away stayed Angel's. `turns.handled` is the last turn whose change the runner handled. */
/** at: a box ticked after it was ticked while the runner was away; turn: its place in the order, which tells Previous turn from a Delay. */
const handledNow = combat => ({ cid: combat.combatant.id, round: combat.round, turn: combat.turn ?? null, at: Date.now() });
const noteHandled = combat => { const cid = combat.combatant?.id; if (cid && combat.started) saveTurns(combat, { handled: handledNow(combat), ...turnMark(combat, true) }).catch(e => console.warn(`${ID} | handled`, e)); };
async function missedTurns(combat) {
  const was = turns(combat).handled, now = { cid: combat.combatant?.id ?? null, round: combat.round };
  const order = combat.turns ?? [], from = order.findIndex(c => c.id === was?.cid), at = order.findIndex(c => c.id === now.cid);
  /* earlier in the same round is Previous turn, and no turn ended by it; not when the creature that was up has moved in the order since (a Delay) */
  if (was?.cid && now.cid && turnShift(was, now, was.round === now.round && at >= 0 && at < from && (was.turn ?? from) === from ? -1 : 0) === "forward") {
    const change = {}, tid = tidOf(combat.combatants.get(was.cid)), passed = [];
    for (const c of turnsBegun(order.map(c => c.id), was, now)) { const t = tidOf(combat.combatants.get(c)), k = order.findIndex(x => x.id === c), round = was.round === now.round || k < at ? now.round : now.round - 1; if (t) passed.push([t, round]);
      const box = turns(combat).rx?.[t], late = box?.by === "hand" && (box.round > round || (box.round === round && box.at > (was.at ?? Infinity)));   /* ticked by a GM while the runner was away, in the round that turn fell in: used since */
      for (const k of ["reacted", "rx", "ready"]) if (t && turns(combat)[k]?.[t] && !(k === "rx" && late)) change[`${k}.${t}`] = null;
      for (const [on, x] of Object.entries(turns(combat).cloaks ?? {})) if (x && x.by === t) change[`cloaks.${on}`] = null; }
    if (Object.keys(change).length) await saveTurns(combat, change);
    /* what a whole turn that passed would have ended: effects to its start or its end, and a round of its barrier */
    if (now.round - was.round > 1 || (now.round - was.round === 1 && at > from && from >= 0)) passed.unshift([tidOf(combat.combatant), now.round - 1]);   /* more than a round away: the creature now up had a whole turn too */
    for (const [t, round] of passed) try { await dropRxEffects(combat, ["own"], t); await endOwnTurnFx(combat, null, t); await endOwnTurnFx(combat, t, null); await tickBarriers(combat, t, round); } catch (e) { console.warn(`${ID} | missed turn`, e); }
    await closeLeftWaiting(combat).catch(e => console.warn(`${ID} | left waiting`, e));
    await turnEnded(combat, { combatantId: was.cid, tokenId: tid ?? null, round: was.round, turn: from < 0 ? null : from });
  }
  if (was?.cid !== now.cid || was?.round !== now.round) noteHandled(combat);
}
/* ---------- falling ---------- */
/** A ticked monster still in the air at the end of a turn the module ran, with no Fly in that round, falls (Rules ID 2344: "If you're airborne at the end
    of your turn and didn't use a Fly action this round, you fall"). It uses Arrest a Fall (its reaction, needing a fly Speed: Acrobatics or Reflex, the
    better, against DC 15); on a failure it takes bludgeoning damage of half the distance and lands prone (Player Core, falling). A turn the GM played
    herself, or one ended by a Delay, is left alone: the GM may have flown it by hand, and a Delay hasn't ended its turn. prev: Combat#previous. */
async function fallIfAloft(combat, prev) {
  if (!prev?.combatantId || prev.round == null) return;
  const c = combat.combatants.get(prev.combatantId), tok = c?.token; if (!tok?.getFlag(ID, "run") || !runnable(tok)) return;
  const fall = heightUp(tok), mine = Object.entries(turns(combat).requests ?? {}).filter(([, r]) => !r.reaction && r.combatantId === c.id && r.round === prev.round).sort((a, b) => (a[1].at ?? 0) - (b[1].at ?? 0));
  const what = shouldFall({ requests: mine.map(([, r]) => r), height: fall, flies: flySpeedOf(tok.actor) > 0, dead: !!tok.actor?.isDead, forward: movedOn(prev, { round: combat.round, turn: combat.turn, combatantId: combat.combatant?.id }), clinging: !!treeUp(tok, sceneOf(combat)) });
  if (!what) return;
  const lastId = mine.at(-1)[0];
  const before = request(combat, lastId)?.note ?? null, kept = w => [before, w].filter(Boolean).join(" ");   /* the turn's own note stays (0.33.1, review) */
  /* first, so a second turn change can't make it fall twice; the note says what is under way in case a reload cuts it short */
  await save(combat, lastId, { fell: { from: fall }, note: kept(`${tok.name} didn't Fly this round and is falling ${fall} ft. If {they} still {shows|show} in the air, move {them} to the ground and check {their} HP.`) });
  const release = takeFloor(tok); try {
  if (!(await ensureScene(combat, tok) && tok.object)) { await save(combat, lastId, { note: before }, owe(combat, lastId, 0, { s: "down", it: "Fall", to: tok, by: tok, w: `${tok.name} didn't Fly this round and falls ${fall} ft. I couldn't open the map, so move {them} down yourself${what === "fall" ? `; {they} may Arrest the Fall (DC 15), or else {they} {takes|take} ${Math.floor(fall / 2)} bludgeoning damage and {lands|land} prone` : ""}.` })); return; }
  if (what === "drop") { await watched(() => tok.update({ elevation: baseOf(tok) })); await save(combat, lastId, { fell: { from: fall, dead: true }, note: kept(`${tok.name}'s body fell ${fall} ft to the ground.`) }); return; }
  const actor = tok.actor, stats = [actor.skills?.acrobatics, actor.saves?.reflex].filter(Boolean).sort((a, b) => (b.mod ?? 0) - (a.mod ?? 0));
  let saved = false;
  if (stats[0] && !cantAct(actor)) {   /* Arrest a Fall is a reaction: not while it can't act. Reactions used earlier aren't tracked yet. */
    const roll = await watched(() => stats[0].roll({ dc: { value: 15 }, skipDialog: true, label: "Arrest a Fall", extraRollOptions: ["action:arrest-a-fall"], token: tok, rollMode: "publicroll" }));
    saved = (roll?.degreeOfSuccess ?? 0) >= 2;
  }
  await watched(() => tok.update({ elevation: baseOf(tok) }));
  let words = `${tok.name} didn't Fly this round, so {they} fell ${fall} ft`;
  const dmg = saved ? 0 : await fallDamage(tok, fall);
  if (dmg > 0) words += `, took ${dmg} bludgeoning damage and landed prone.`;
  else words += saved ? `; {they} Arrested the Fall and took no damage.` : `${fall <= 5 ? " (no damage from 5 ft or less)" : ""}.`;
  await save(combat, lastId, { fell: { from: fall, saved, damage: saved ? 0 : dmg }, note: kept(words) });
  } finally { release(); }
}
/** Falling damage (Player Core, Falling, Rules ID 2352): a fall of more than 5 ft deals bludgeoning damage of half the distance (at most 750), and a
    creature that takes any lands prone. It is the monster's own, so it is applied whatever the monster-damage setting says. Returns the damage taken.
    (0.15.0: before, a 5-ft fall dealt 2.) */
async function fallDamage(tok, fall) {
  const dmg = fall > 5 ? Math.min(750, Math.floor(fall / 2)) : 0, actor = tok.actor; if (!(dmg > 0)) return 0;
  const DamageRoll = CONFIG.Dice.rolls.find(r => r.name === "DamageRoll"), roll = await new DamageRoll(`${dmg}[bludgeoning]`).evaluate();
  await watched(() => roll.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `Falling ${fall} ft` }, { rollMode: "publicroll" }));
  await watched(() => actor.applyDamage({ damage: roll, token: tok, item: null, shieldBlockRequest: false }));
  if (!actor.isDead) await watched(() => actor.increaseCondition?.("prone"));
  return dmg;
}
/** A ticked monster whose turn the module ran to the end, left in deep water without a successful Swim: the rules sink it 10 ft or let the current take
    it, as the GM decides (Player Core Swim, Actions ID 2381). Swimming is at the surface only for now (Rhea, 2026-11-08), so the module moves nothing and
    says so on its card. Same guards as the fall (`shouldSink`); `sank` is saved with the note so a second turn change can't repeat it. */
async function sinkNote(combat, prev) {
  if (!prev?.combatantId || prev.round == null) return;
  const c = combat.combatants.get(prev.combatantId), tok = c?.token; if (!tok?.getFlag(ID, "run") || !runnable(tok)) return;
  const mine = Object.entries(turns(combat).requests ?? {}).filter(([, r]) => !r.reaction && r.combatantId === c.id && r.round === prev.round).sort((a, b) => (a[1].at ?? 0) - (b[1].at ?? 0));
  const wet = await stillInWater(combat, tok);
  if (!shouldSink({ requests: mine.map(([, r]) => r), wet: !!wet, dead: !!tok.actor?.isDead, forward: movedOn(prev, { round: combat.round, turn: combat.turn, combatantId: combat.combatant?.id }) })) return;
  await save(combat, mine.at(-1)[0], { sank: true }, owe(combat, mine.at(-1)[0], 0, { s: "rule", d: "sink", to: tok, by: tok, w: `${tok.name} ended {their} turn in deep ${wet} water without a successful Swim, so by the rules {they} {sinks|sink} 10 ft or the current carries {them}, as you decide. The module keeps swimmers at the surface for now, so it hasn't moved {them}.` }));
}
/** The deep water under a token now ("calm", "flowing" or null), read from the scene's own documents (no canvas needed). */
async function stillInWater(combat, tok) {
  const scene = sceneOf(combat); if (heightUp(tok) > 0) return null;
  const { model, read } = await readMap(scene, { level: levelOf(tok) }); return waterUnder(squareOf(tok, scene), sizeOf(tok), waterKinds(deepWater(scene, model), read));
}
/** The turn moved on while a monster's spell waited for a save: that request ends, and the note tells the GM what's left on the card. */
async function leaveWaiting(combat) {
  const change = {};
  for (const [id, r] of Object.entries(turns(combat).requests ?? {})) if (["stopped", "held", "manual"].includes(r.state) && !(r.round === combat.round && r.combatantId === combat.combatant?.id)) await looseHits(combat, id);
  for (const [id, r] of Object.entries(turns(combat).requests ?? {})) {
    if (!["saves", "fled"].includes(r.state) || (r.round === combat.round && r.combatantId === combat.combatant?.id)) continue;
    if (r.state === "fled") { change[`requests.${id}.state`] = "done"; change[`requests.${id}.extend`] = null; change[`requests.${id}.note`] = [r.note, "The turn moved on while {they} stood at the map's edge."].filter(Boolean).join(" "); continue; }
    const step = r.steps?.[r.pos ?? 0];
    change[`requests.${id}.state`] = "done"; change[`requests.${id}.note`] = [r.note, `The turn moved on while ${step?.itemName ?? "a spell"} waited for ${step?.area?.aim ? "saves" : `${step?.target ? `${step.target}'s` : "a"} save`}.`].filter(Boolean).join(" ");
    { const scene = sceneOf(combat), l = r.log?.[r.pos ?? 0] ?? {}, ids = l.waiting?.length ? l.waiting : [Object.entries(turns(combat).labels ?? {}).find(([, v]) => v === step?.target)?.[0]];   /* what is left of it follows her (0.72.0) */
      if (step) Object.assign(change, owe(combat, id, r.pos ?? 0, { s: "card", it: step.itemName ?? "A spell", to: ids.map(t => scene?.tokens.get(t)).filter(Boolean), by: scene?.tokens.get(r.tokenId), m: l.cast?.message })); }
  }
  if (Object.keys(change).length) await saveTurns(combat, change);
}
function act(combat) {
  for (const [id, x] of Object.entries(turns(combat).requests ?? {})) if (x.reaction && x.go && x.state === "ready") doReaction(combat, id).catch(e => console.error(`${ID} | reaction`, e));   /* Do it on a monster's reaction, pressed in another GM's browser */
  if (Object.keys(ordersOf(combat).pending ?? {}).length) runPending(combat).catch(e => console.error(`${ID} | order`, e));   /* her Give orders box (0.28.0) */
  if (Object.keys(turns(combat).speech?.pending ?? {}).length) runSpeech(combat).catch(e => console.error(`${ID} | speech`, e));   /* her Speak / Yield box (0.32.0) */
  /* Let Angel plan it, after a command critically failed (0.30.0): the turn that waited for her is asked for now */
  { const ct = combat.combatant?.token ?? null, cc = ct ? turns(combat).commands?.[ct.id] : null;
    if (cc?.angel && cc.used?.round === combat.round && !Object.values(turns(combat).requests ?? {}).some(x => !x.reaction && x.combatantId === combat.combatant.id && x.round === combat.round && !x.delayed && !x.passed)) onTurnChange(combat).catch(e => console.error(`${ID} | turn`, e)); }
  const r = currentRequest(combat); if (!r) return;
  if (r.state === "submitted") judge(combat, r.id).catch(e => console.error(`${ID} | plan`, e));
  else if (r.state === "saves" && Object.values(r.rollFor ?? {}).some(Boolean)) doIt(combat, r.id, { resume: true }).catch(e => console.error(`${ID} | turn`, e));   /* Roll it for them */
  else if ((r.ask || r.edit) && CHANGEABLE.includes(r.state)) runChange(combat, r.id).catch(e => console.error(`${ID} | change`, e));   /* the Change button (0.19.0), before a press */
  else if (r.nbEdit && !r.go && CHANGEABLE.includes(r.state)) runRemember(combat, r.id).catch(e => console.error(`${ID} | notebook`, e));   /* her notebook edit (0.25.0): the rest is thought through again */
  else if (r.go && RESUMABLE.includes(r.state)) doIt(combat, r.id).catch(e => console.error(`${ID} | turn`, e));
  else if (r.state === "fled" && r.extend) runExtend(combat, r.id).catch(e => console.error(`${ID} | extend`, e));
}
/** A monster ticked during its own turn. */
export function onTokenFlag(tok, change) {
  if (!isRunner()) return;
  if (foundry.utils.getProperty(change, `flags.${ID}.run`)) for (const c of game.combats.filter(c => c.started && tidOf(c.combatant) === tok.id)) onTurnChange(c).catch(e => console.error(`${ID} | turn`, e));
  /* unticked during its own turn (0.29.1, F-1; Rhea, 2026-11-12: "Close it as Play it myself"): a request nothing of has run yet closes as Play it
     myself would, so a listening chat can't plan for a monster she has taken over. A turn Angel has started is left alone. */
  if (foundry.utils.getProperty(change, `flags.${ID}.run`) === false) for (const c of game.combats.filter(c => c.started && tidOf(c.combatant) === tok.id)) {
    const r = currentRequest(c);
    if (r?.tokenId === tok.id && untouched(r) && !running.has(r.id)) playMyself(c, r.id).catch(e => console.error(`${ID} | untick`, e));
  }
  /* its yield ended during its own turn (Fight on, a blow; 0.29.0): it gets the turn the module was passing */
  if (foundry.utils.hasProperty(change, `flags.${ID}.yieldOver`) && !yieldOf(tok)) for (const c of game.combats.filter(c => c.started && tidOf(c.combatant) === tok.id)) onTurnChange(c).catch(e => console.error(`${ID} | turn`, e));
  /* Auto ticked while its plan waits on the card (ready: before its first step, or between steps for Next step): it runs as if Auto had been on from the
     start (Rhea, 2026-11-09), waiting out the game's pause like Auto's own start. A held, stopped or running turn is left as it is. */
  if (foundry.utils.getProperty(change, `flags.${ID}.auto`) === true) for (const c of game.combats.filter(c => c.started && tidOf(c.combatant) === tok.id)) {
    const r = currentRequest(c);
    /* a pause the GM has to apply an ability's effects in waits for her Next step, Auto or not; read again after the game's pause (0.17.0 review) */
    if (r && autoWaits(r) && r.tokenId === tok.id && !running.has(r.id)) startAuto(c, r, tok);
    else owedLater(c);   /* what the last step left her is already done: nothing is waited for (0.72.0) */
  }
}
/** Whether Auto would carry this request on by itself: its plan is ready and nobody else is waited for. */
const autoWaits = n => n?.state === "ready" && !n.hold && !n.gmWait;
/** Auto takes a waiting plan up, after the game's pause; everything is read again by then. */
function startAuto(combat, r, tok) {
  const still = n => autoWaits(n) && (n.pos ?? 0) === (r.pos ?? 0) && !!tok.getFlag(ID, "auto");
  (async () => { if (!(await pausedAuto(combat, r.id, tok)) && still(request(combat, r.id))) await doIt(combat, r.id); })().catch(e => console.error(`${ID} | turn`, e));
}
/** 0.59.0 (EB-29): the `runner` setting changed mid-session (the second pass's safe design). A page that is no longer the runner starts nothing new
    (every handler asks `isRunner()` each time) and a run under way there stops before its next step (`runTurn`). The page that is now the runner
    waits until no fight has a request "running" (the old page's step finishing), at most HANDOVER_MS, then catches up as it does on load
    (`onRunnerReady`): open turns are asked for, Auto picks up, a run still marked "running" is stopped with its note. */
const HANDOVER_MS = 120000; let handingOver = null;
export function onRunnerChanged() {
  if (!isRunner() || handingOver) return;
  /* review: this page saw no turn moves while it wasn't the runner (`onCombatUpdate` returns there), so what it last saw is out of date */
  for (const c of game.combats.filter(c => c.started)) lastTurn.set(c.id, { cid: c.combatant?.id ?? null, round: c.round });
  /* review: only this turn's run and this round's reactions; an old record left "running" by a page that went never clears */
  const runningSomewhere = () => game.combats.some(c => c.started && (currentRequest(c)?.state === "running" || Object.values(turns(c).requests ?? {}).some(r => r?.reaction && r.round === c.round && r.state === "running")));
  handingOver = (async () => { for (let t = 0; t < HANDOVER_MS && runningSomewhere(); t += 500) await sleep(500); if (isRunner()) await onRunnerReady({ handover: true }); })()
    .catch(e => console.error(`${ID} | runner`, e)).finally(() => { handingOver = null; });
}
/** The runner has just loaded: pick up whatever happened while it was away. A turn left "running" stopped when the page went, so it waits for Do it,
    which carries on from the record and never repeats a step. */
export async function onRunnerReady(opts = {}) {
  if (!isRunner()) return;
  /* the score: a turn under way at this load has no measured waits, and a pause still on is counted from here */
  for (const c of game.combats) for (const [id, r] of Object.entries(turns(c).requests ?? {})) if (r && !["done", "manual", "fled"].includes(r.state)) reloadedRuns.add(id);
  if (game.paused) onGamePause(true);
  await sweepBarriers().catch(e => console.warn(`${ID} | barrier`, e));   /* earth barriers left by a fight that is gone, or half-made (0.35.0) */
  /* 0.53.0 (EB-35, review 3): the turn up when this page loaded counts as handled, so a write that keeps it in place after a reload isn't a turn change */
  for (const combat of game.combats.filter(c => c.started)) if (!lastTurn.has(combat.id)) lastTurn.set(combat.id, { cid: combat.combatant?.id ?? null, round: combat.round });
  for (const combat of game.combats.filter(c => c.started)) try { await catchUp(combat, opts); owedLater(combat); /* her lines may have been closed while this page was away */ } catch (e) { console.error(`${ID} | catching up fight ${combat.id}`, e); }   /* 0.54.0 (EB-2): one fight's error never stops the rest */
}
async function catchUp(combat, opts = {}) {
  /* 0.57.0 (EB-29): a fight begun before the module was on, or whose start this page missed, gets its route here */
  await fixRoute(combat).catch(e => console.warn(`${ID} | route`, e));
  await endMissed(combat).catch(e => console.warn(`${ID} | sustain`, e));   /* 0.59.0 (EB-46): a caster's turn that ended while this page was away */
  fightStart(combat);   /* 0.67.2 (EB-90): a fight that began while this page was away: gear out before the first plan is asked for */
  await missedTurns(combat).catch(e => console.warn(`${ID} | missed turns`, e));
  {
    const r = currentRequest(combat);
    if (r?.state === "running" && !running.has(r.id)) await save(combat, r.id, { state: "stopped", go: false, note: opts.handover   /* review: a runner change, not a reload: the old page may still be on its step */
      ? `The account that runs monster turns changed to ${game.user.name} while this turn was still running on the old one. Check the chat and HP before Do it: the step it was on may still finish there.`
      : `${game.user.name}'s page reloaded during this turn. Check the chat and HP, then Do it carries on from where it stopped.` });
    /* a reload after the extension was recorded and before the new ask (0.33.1, review): the squares are already moved, so it only asks again */
    if (r?.state === "extending" && !r.extending && r.extended && !running.has(r.id)) { const tok = sceneOf(combat)?.tokens.get(r.tokenId);
      if (tok) await holdFloor(tok, async () => { if (await ensureScene(combat, tok)) await replan(combat, { ...r, id: r.id }, r.pos ?? r.steps?.length ?? 0, [{ who: "me", what: "extended", side: r.extended }], tok, { counted: false }).catch(e => console.error(`${ID} | extend`, e)); }); }
    /* a reload while the map was extending: whether or not it grew, asking again from a fresh packet is right (the monster can flee to the same edge again) */
    if (r?.state === "extending" && r.extending && !running.has(r.id)) { const tok = sceneOf(combat)?.tokens.get(r.tokenId);
      /* the Survey Sheet's job ran on this page and went with it (0.25.0, seen live: the map hadn't grown, and the card said it had): only a map
         that did grow is treated as extended; otherwise the buttons come back, which is safe because the job is gone with the page */
      const [cols, rows] = mapSquares(sceneOf(combat)), grew = !Array.isArray(r.extendFrom) || cols > r.extendFrom[0] || rows > r.extendFrom[1];
      if (tok && grew) await holdFloor(tok, async () => { if (await ensureScene(combat, tok)) await afterExtend(combat, r.id, r.extending, tok, { history: tok.movementHistory?.length ?? 0 }).catch(e => console.error(`${ID} | extend`, e)); });
      else if (tok && !grew) await save(combat, r.id, { state: "fled", extending: null, extendFrom: null, note: `${game.user.name}'s page reloaded while the map was being extended, and the map didn't grow. Extend it again, or let it get away.` }); }
    noteGap(combat);   /* fight memory (0.25.0): what happened while this page was away isn't in any notebook, and the notebooks say so */
    /* a Delay cut off by the reload after its turn ended and before its place moved (0.12.0): the request isn't current any more, so it is closed here */
    for (const [id, x] of Object.entries(turns(combat).requests ?? {})) { const s = x.steps?.[x.pos ?? 0]; if (x.state === "running" && s?.do === "delay" && x.log?.[x.pos ?? 0]?.ended && !x.log[x.pos ?? 0].moved && !running.has(id)) await save(combat, id, { state: "done", delayed: true, note: joinNote(combat, id, `${game.user.name}'s page reloaded as ${sceneOf(combat).tokens.get(x.tokenId)?.name ?? "the monster"} delayed: {their} turn ended, but {their} place in the order may not have moved. Check the tracker and drag {them} to just after ${s.after} if {they} {isn't|aren't}.`) }); }
    /* a monster's reaction cut off by the reload (0.21.0): never repeated; the chat and HP say how far it got */
    for (const [id, x] of Object.entries(turns(combat).requests ?? {})) if (x.reaction && x.state === "running" && !running.has(id)) await save(combat, id, { state: "done", go: false, note: joinNote(combat, id, `${game.user.name}'s page reloaded during this ${x.reaction.falling ?? x.reaction.strike ?? "Reactive Strike"}. Check the chat and HP: it may not have finished.`) });
    /* 0.61.0 (EB-47): an Auto offer the reload caught before it struck is picked up again, as it would have been (still this turn's, still ready) */
    for (const [id, x] of Object.entries(turns(combat).requests ?? {})) { const by = x.reaction?.auto && x.state === "ready" && !x.go && !running.has(id) && !queued.has(id) && x.round === combat.round && x.turnOf === (combat.combatant?.id ?? null) ? sceneOf(combat)?.tokens.get(x.reaction.by) : null;
      if (by && sceneOf(combat).tokens.get(x.tokenId)?.getFlag(ID, "auto")) autoReaction(combat, id, by); }
    noteCarried(combat);
    if (!turnOf.has(combat.id)) turnOf.set(combat.id, combat.combatant?.id ?? null);   /* this page's first look: the turn it finds is the one it handles below */
    await onTurnChange(combat); act(combat);
    /* 0.67.2 (EB-90): an Auto plan that was ready and not begun (waiting out the game's pause, or caught between the check and its start) starts now */
    { const n = currentRequest(combat), t = n ? sceneOf(combat)?.tokens.get(n.tokenId) : null; if (n && autoWaits(n) && t?.getFlag(ID, "auto") && !running.has(n.id)) startAuto(combat, n, t); }
    if (r?.state === "saves" && (!r.hold || saveArrived(combat, r))) doIt(combat, r.id, { resume: true }).catch(e => console.error(`${ID} | turn`, e));   /* a save rolled while this page was away */
  }
}
/** Live values for the legality check. Reach, distance and moves need the canvas on the fight scene. used: what this request's finished steps took. Names
    are labels, because a refusal's reason goes back to the thinker; the card puts names in. */
async function gather(combat, req, used = { actions: 0, attacks: 0 }, { moves = true, before = null, spells = false, prior = [], clip = false } = {}) {
  const scene = sceneOf(combat), tok = scene.tokens.get(req.tokenId); if (!tok) throw new Error("its token is gone from the map");   /* 0.54.0 (EB-3) */
  const actor = tok.actor;
  const holding = heldItems(actor);
  const holders = new Set(cmApi()?.holdersOf?.(actor) ?? []);   /* 0.49.0: who holds it by a Conditions Manager grip (its Escape aims at one of them) */
  const strikes = await Promise.all(strikesWithIds(actor).map(async ({ id, strike: a }) => { const m = await ammoOf(actor, a).catch(() => null), w = weaponOf(actor, a); return { id, name: a.label, weapon: holding.find(h => h.itemId === w?.id)?.id ?? null, dropped: droppedWeapon(actor, a), ...(sheathedWeapon(actor, a) ? { sheathed: true, weaponItem: w.id, hands: handsFor(w) } : {}), ...(w?.system?.usage?.value === "held-in-one-plus-hands" ? { bothToUse: true } : {}), reach: actor.getReach({ action: "attack", weapon: a.item }), ranged: !!a.item?.isRanged, maxRange: a.item?.range?.max ?? null, effects: [...(a.item?.system?.attackEffects?.value ?? [])], ...ammoFields(m, shotsFor(combat, tok, id, m)), ...reloadOf(actor, combat, tok, { id, strike: a }) }; }));
  /* only what it perceived when asked, and still does: a plan can't name anything else */
  const now = new Map(sense(combat, tok, turns(combat).memory?.[tok.id] ?? {}).map(o => [o.id, o])), targets = {};
  for (const [label, tokenId] of Object.entries(req.labels ?? {})) { const o = now.get(tokenId); if (o && canTarget(o.state)) targets[label] = { name: label, square: o.square, ...(o.state === "hidden" ? {} : { ...placeOf(o.token, scene), ...partOffsets(o.token, scene) }), size: sizeOf(o.token), ...heightOf(o.token, tok), ...(o.pointed ? { elev: o.height ?? 0 } : {}), flat: flatDC(o.state),   /* a pointed-out creature: the height it was pointed out at, never where it is now (0.30.0 review 3) */ cat: o.token.actor?.size ?? null, ...beingFlags(o.token.actor), ...(o.token.actor && isDeadNow(o.token.actor) ? { dead: true } : {}),   /* 0.47.0: what Heal or Harm would do to them (review 4: the packet names it even for a hidden one, so the check does too; it saw them); review 5: a destroyed foe */ held: holdsNow(combat, tok, o.token), ...(maybeHeld(combat, tok, o.token) ? { maybeHeld: true } : {}), ...(holders.has(tokenId) ? { holding: true } : {}) }; }
  /* earth barriers standing on this map (0.35.0): a Strike may be aimed at one, counted to the square on its far side from its caster (the side
     a monster comes from); a blinded monster sees none */
  const slabs = {}; if (!actor.hasCondition?.("blinded")) for (const b of barriersNear(combat, tok)) slabs[b.label] = { name: "the earth barrier", square: b.squares[1], pos: b.squares[1], span: 1, size: 1, elev: 0, depth: 1, flat: 0, slab: true };   /* only a Strike may name one (review 6) */
  /* moves are worked out only for a plan that has a Stride, Step or Crawl, so trouble there can't stop a plan of Strikes */
  const speed = landSpeed(actor), flySpeed = flySpeedOf(actor), swimSpeed = swimSpeedOf(actor), burrowSpeed = burrowSpeedOf(actor); let route = null;
  if (moves) { try { route = await mover(combat, tok, speed, knownTo(combat, tok, [...now.values()]), flySpeed, swimSpeed, burrowSpeed); } catch (e) { console.error(`${ID} | moves`, e); const why = `I couldn't work out moves here (${e.message}).`; route = () => ({ ok: false, reason: why }); } }
  /* Take Cover: the cover Visioner gives it now against each creature it sees and could name, and the walls and trunks next to a square */
  const vis = visionerApi(), coverFrom = {};
  if (vis) for (const [label, tokenId] of Object.entries(req.labels ?? {})) { const o = now.get(tokenId); if (o && SEES.includes(o.state)) { const l = coverOf(vis, o.token, tok); if (STANDARD.includes(l)) coverFrom[label] = l; } }
  return { clip, pro: P(tok, combat),   /* its own pronoun, for every reason `checkPlan` gives (0.30.1) */
    actions: Math.max(0, actionsOf(actor, combat) - (req.spent ?? 0) - used.actions), hasteOnly: hasteOnly(actor, req, prior), doors: closedDoors(scene, levelOf(tok)), interactReach: actor.getReach?.({ action: "interact" }) ?? 5, attacksBefore: (req.attacks ?? 0) + used.attacks, strikes, targets, slabs,
    me: { ...partOffsets(tok, scene), square: squareOf(tok, scene), ...placeOf(tok, scene), size: sizeOf(tok), ...heightOf(tok), cat: actor.size ?? null }, speed, flySpeed, swimSpeed, flownBefore: flownThisRound([req, ...Object.values(turns(combat).requests ?? {}).filter(r => r !== req && !r.reaction && r.combatantId === req.combatantId && r.round === req.round)]), waterAt: route?.waterAt, waterIn: route?.waterIn,
    /* Climb and Release (0.15.0): its climb Speed, the trees beside a square, the tree it is up now, what it holds */
    /* Burrow (0.16.0): its burrow Speed, whether it is under the ground now, soil under a footprint, a creature it knows of where it would come up */
    burrowSpeed, below: isBelow(tok), soilAt: route?.soilAt ?? null, occupiedAt: route?.occupiedAt ?? null, glides: glidesThroughRock(actor), surfaceAt: route?.surfaceAt ?? null,
    climbSpeed: climbSpeedOf(actor), treesAt: route?.trees ? sq => treesBeside(sq, sizeOf(tok), route.trees) : null, onTree: treeUp(tok, scene), holding: holding.map(({ id, name, hands }) => ({ id, name, hands })),
    cantAct: cantAct(actor), cantMove: cantMove(actor), cantAttack: cantAttack(actor), prone: !!actor.hasCondition?.("prone"), route,
    tookCover: takingCover(tok), coverFrom, noneSeen: !Object.values(req.labels ?? {}).some(id => { const o = now.get(id); return !!o && SEES.includes(o.state) && !isDown(o.token.actor); }), nearCover: nearCoverFor(scene, levelOf(tok)),
    /* Interact and Delay (0.12.0): grabbed asks a DC 5 flat check of a manipulate action; a Delay needs an untouched turn and a creature still to act this round */
    ...(await forcedNow(combat, tok, req.labels ?? {})),   /* 0.75.0: fleeing from whom, confused at whom */
    grabbed: !!actor.hasCondition?.("grabbed"), fresh: !(req.spent ?? 0) && !used.actions && !(req.done?.length) && !before, order: turnOrder(combat, tok, req),
    /* flee: the map's edges as the scene stands now (an extended map has new bounds), never a stored size */
    edgeAt: (sq, n) => edgeSides(sq, n, ...mapSquares(scene)), mapSize: mapSquares(scene), party: onParty(actor), noFlee: !fleeAllowed(combat),
    /* Hide: the light at a square (where it stands, or will after a move) and its own concealment */
    lightAt: sq => { const px = scene.grid.size, d = scene.dimensions, n = sizeOf(tok); return lightOn({ x: d.sceneX + (sq[0] + n / 2) * px, y: d.sceneY + (sq[1] + n / 2) * px, elevation: Number(tok.elevation) || 0 }, scene); }, concealed: !!actor.hasCondition?.("concealed"),
    /* abilities, and its last action before this plan (a Grab or Knockdown needs it): the step just done, or the last thing done before a re-plan */
    allyLabels: Object.keys(alliesByLabel(combat, tok)),   /* only for words: a Strike at an ally is refused as one (0.19.0) */
    allies: alliesByLabel(combat, tok),   /* always, since 0.30.0 (B-5): an ability may be aimed at a friend, as a spell may */
    command: commandCtx(combat, tok),   /* 0.30.0: which of its allies it can Command as an animal, and why not */
    pointOut: pointCtx(combat, tok, req, now),   /* 0.30.0: which of the creatures it perceives it can Point Out (worked out only when a plan asks) */
    orders: orderCtx(combat, tok),   /* 0.28.0: whether it leads a band and may give this round's order */
    speech: speechCtx(combat, tok), yielded: !!yieldOf(tok),   /* 0.29.0: whether it may speak to the party and yield; a yielded monster's plan is refused */
    abilities: abilityList(actor, req.began ?? null).map(({ item, ...a }) => a), lastPower: before?.step?.power ?? null, last: lastAction({ ...(before ?? { done: acted(req.done) }), strikes }),
    /* spells: what it can cast now, and for a spell at a friend its allies (not hidden by the GM) and itself, by their labels */
    sustaining: sustainingOf(combat, tok),   /* 0.46.0: the spells it is sustaining */
    round: combat.round ?? 0, saveRows: targetHelperOn(), cmSaves: cmDoes("spellSaves"), cmPowers: cmDoes("powerSaves") && !!cmApi()?.saveSettled, reach: actor.getReach?.({ action: "interact" }) ?? 5, areaOf: areaCheck(combat, tok, req, now),   /* 0.48.0: an ability's area too */
    /* 0.55.0 (EB-9): line of effect from a footprint at a to one at b (squares, maybe fractional off the grid), by the same solid walls an area's is */
    effect: (() => { let walls = null; return (a, an, b, bn) => effectBetween(a, an, b, bn, walls ??= solidWalls(scene, levelOf(tok))); })(),
    ...(spells ? { spells: await spellBook(actor) } : {}) };   /* touch: the creature's own reach, not a weapon's */
}
/** Fleeing and Confused (0.75.0), for the plan check and the packet: { fleeing: { from } } (what it flees, by label, when it perceives it; null when that isn't
    known), { confused: { target } } (the creature it was rolled to attack this turn, by label; null when it perceives no one). */
async function forcedNow(combat, tok, labels = {}, dry = false) {
  const a = tok.actor, name = id => Object.entries(labels).find(([, x]) => x === id)?.[0] ?? turns(combat).labels?.[id] ?? null, out = {};
  if (a?.hasCondition?.("fleeing")) { const from = fleesFrom(tok); out.fleeing = { from: from && perceivesNow(tok, from) ? name(from.id) : null }; }
  if (a?.hasCondition?.("confused")) { const pick = await confusedAt(combat, tok, dry); if (pick) out.confused = { target: pick.id ? name(pick.id) : null };
    /* a friend it can't make out well is as hard to hit as a foe */
    const at = pick?.id ? sceneOf(combat).tokens.get(pick.id) : null; if (at && !at.actor?.isEnemyOf?.(a)) { let flat = 0; try { flat = flatDC(visionerApi()?.getVisibility(tok.id, at.id) ?? "observed"); } catch { /* no word from Visioner: seen */ } if (flat) out.confused.flat = flat; } }
  return out;
}
/** The token a creature flees: the origin of its Fleeing, or of the effect that put it on; null when neither says. */
function fleesFrom(tok) {
  const scene = tok.parent;
  for (const c of tok.actor.conditions?.active ?? []) { if (c.slug !== "fleeing") continue;
    const by = tok.actor.items.get(c.flags?.pf2e?.grantedBy?.id ?? ""), o = c.system?.context?.origin ?? by?.system?.context?.origin; if (!o) continue;
    const t = scene.tokens.find(x => (o.token && x.uuid === o.token) || (!o.token && o.actor && x.actor?.uuid === o.actor)); if (t && t.id !== tok.id) return t; }
  return null;
}
/** Whom a confused monster attacks this turn: rolled once a turn, in the open, among the creatures it perceives, friend or foe, that a Stride and its reach
    get to (else the nearest). Kept for the turn, so asking again never rolls again, unless that creature has died or is out of its sight. Off its own turn: null. */
async function confusedAt(combat, tok, dry = false) {
  if (combat.combatant?.token?.id !== tok.id) return null;
  const scene = sceneOf(combat), had = turns(combat).confusedAt?.[tok.id], ok = t => !!t && t.id !== tok.id && !isDeadNow(t.actor) && sameFloor(tok, t);
  const foes = sense(combat, tok, turns(combat).memory?.[tok.id] ?? {}).filter(o => canTarget(o.state) && !o.pointed).map(o => o.token), friends = alliesOf(scene, tok).filter(t => !t.hidden && perceivesNow(tok, t));
  const all = [...foes, ...friends].filter(ok);
  if (had?.round === combat.round && (had.id ? all.some(t => t.id === had.id) : !all.length)) return had;
  const reach = Math.max(5, ...strikesWithIds(tok.actor).filter(x => !x.strike.item?.isRanged).map(x => tok.actor.getReach({ action: "attack", weapon: x.strike.item })));
  const list = dry ? null : confusedChoices(all.map(t => ({ id: t.id, feet: tokenFeet(tok, t, scene), down: isDown(t.actor) })), Math.max(landSpeed(tok.actor), flySpeedOf(tok.actor), swimSpeedOf(tok.actor)) + reach);
  if (dry) return null;   /* a look that writes nothing rolls nothing */
  const roll = list.length > 1 ? await new Roll(`1d${list.length}`).evaluate() : null, n = roll?.total ?? 1, pick = { round: combat.round, id: list[n - 1]?.id ?? null, n, of: list.length };
  let refused = null; await saveTurns(combat, { [`confusedAt.${tok.id}`]: whole(pick) }).catch(e => { refused = e; });   /* kept before it is shown: a page that reloads between the two never rolls again */
  if (roll) {
    /* named as players may read them, as an Interact's card is */
    const say = playerNamer(combat), as = id => { const l = turns(combat).labels?.[id]; return l ? say.named(l) : "a creature"; }, told = list.map((x, k) => ({ k, w: as(x.id) })).filter(x => x.w !== "someone");   /* one the players can't see isn't told */
    await roll.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: esc(`Confused: whom ${pro("{they} {attacks|attack}", P(tok, combat))} this turn${told.length ? ` (${told.map(x => `${x.k + 1} ${x.w}`).join(", ")})` : ""}`) }).catch(e => console.warn(`${ID} | confused roll`, e)); }
  if (refused) throw refused;   /* the roll stands on this page and is written first by the next change */
  return pick;
}
/** What a creature is to Heal and Harm (0.46.0, moved here in 0.47.0): { undead: true }, { notLiving: true } for a construct that isn't living, or nothing
    for a living one. PF2e's own words for it are the actor's `modeOfBeing` ("living", "undead", "construct"); the traits are the fallback. */
const beingWord = actor => { const b = beingFlags(actor); return b.undead ? { being: "undead" } : b.notLiving ? { being: "construct" } : {}; };   /* the packet's word: plain to see, and what Heal or Harm does to them */
export function beingFlags(actor) {
  if (!actor) return {};
  const mode = actor.modeOfBeing ?? (actor.traits?.has?.("undead") ? "undead" : actor.traits?.has?.("construct") && !actor.traits?.has?.("living") ? "construct" : "living");
  return mode === "undead" ? { undead: true } : mode === "living" ? {} : { notLiving: true };
}
/** Its allies the GM hasn't hidden, and itself, by label, for a spell aimed at a friend. */
function alliesByLabel(combat, tok) {
  const labels = turns(combat).labels ?? {}, scene = sceneOf(combat), out = {};
  for (const t of [tok, ...alliesOf(scene, tok).filter(a => !a.hidden)]) { const l = labels[t.id]; if (l) out[l] = { name: l, square: squareOf(t, scene), ...placeOf(t, scene), size: sizeOf(t), ...heightOf(t, tok), flat: 0, ally: true, ...(t === tok ? { self: true } : {}), ...beingFlags(t.actor), ...(t.actor && isDeadNow(t.actor) ? { dead: true } : {}), ...(t.actor?.hitPoints?.max && t.actor.hitPoints.value >= t.actor.hitPoints.max ? { unhurt: true } : {}), ...(bmImmune(t.actor, tok.actor) ? { bmImmune: true } : {}), ...(t.actor?.hasCondition?.("sickened") ? { sickened: true } : {}), ...((t.actor?.attributes?.immunities ?? []).length ? { immune: t.actor.attributes.immunities.map(x => x.type) } : {}) }; }   /* review 6: Heal is for the living, and raises no dead   /* undead (0.46.0): healing would hurt them */
  return out;
}
/** For a Delay: for each creature the monster could name (what it perceived when asked, its allies and itself), whether its turn is still to come this
    round ("later"), has passed ("earlier"), or is the monster's own ("self"). Order is the fight's current order; a creature not in the fight is left out. */
function turnOrder(combat, tok, req) {
  const out = {}, order = combat.turns ?? [], mine = order.findIndex(c => tidOf(c) === tok.id);
  if (mine < 0) return out;   /* not in the order: nothing can be said, so every label reads as unknown */
  const allies = knownAllies(sceneOf(combat), tok);   /* as in the packet: a GM-hidden ally stays out, a burrowed one is there */
  const named = { ...Object.fromEntries(Object.entries(turns(combat).labels ?? {}).filter(([id]) => id === tok.id || allies.some(a => a.id === id)).map(([id, l]) => [l, id])), ...(req.labels ?? {}) };
  for (const [label, tokenId] of Object.entries(named)) { const i = order.findIndex(c => tidOf(c) === tokenId); if (i < 0 || order[i].isDefeated || order[i].initiative == null) continue; out[label] = tokenId === tok.id ? "self" : i > mine ? "later" : "earlier"; }
  return out;
}
/** A label's token: the creatures it perceived when asked, then its allies and itself. */
const tokenIdOf = (combat, r, label) => r.labels?.[label] ?? Object.entries(turns(combat).labels ?? {}).find(([, l]) => l === label)?.[0] ?? null;
/** Toolbelt's Target Helper puts a row per target on a spell's card, where a player rolls their own save (Rhea, 2026-11-07). Without it, a save spell is the GM's. */
const targetHelperOn = () => { try { return !!game.modules.get(TOOLBELT)?.active && !!game.settings.get(TOOLBELT, "targetHelper.enabled"); } catch { return false; } };

/* ---------- moving ---------- */
/* Heights (level.mjs): `heightUp` from the ground of a token's own floor; `elevUp` on the scene's scale, for distances between any two; `heightOf` and
   `spanOf` from the ground of the floor the acting creature stands on, which is what a plan is checked with (0.68.2). */
/** A token's height span in feet, for an area's vertical test: from its elevation up by its depth (squares of 5 ft). at: an elevation to use instead. */
const spanOf = (tok, at = null, me = tok) => { const elev = at != null ? Number(at) || 0 : heightOf(tok, me).elev; return { elev, top: elev + (Number(tok.depth) || sizeOf(tok)) * 5 }; };
/** Height for distances: PF2e counts the vertical gap when two creatures stand at different elevations. */
const heightOf = (tok, me = tok) => ({ elev: (Number(tok.elevation) || 0) - baseOf(me), depth: Number(tok.depth) || sizeOf(tok) });
const hasMove = steps => (steps ?? []).some(s => isMove(s) || s?.do === "climb" || (s?.do === "ability" && Array.isArray(s.to)));   /* a Burrow is a move (0.16.0), so it gets the routes and the soil */   /* a Climb needs the map's trees, which come with the routes */
const hasSpell = steps => (steps ?? []).some(s => s?.do === "spell" || s?.do === "sustain");   /* a Sustain may run an area again (0.46.0) */
/** The creatures a monster knows are there: allies (not hidden by the GM), and those it perceives well enough to know their square. Only these shape
    the routes it's told about, so a refusal never gives away a creature it can't perceive. others: what `sense` gave. */
function knownTo(combat, tok, others) {
  const known = new Set(others.filter(o => canTarget(o.state)).map(o => o.id));
  for (const a of alliesOf(sceneOf(combat), tok)) if (!a.hidden) known.add(a.id);
  /* a creature on nobody's side in plain view (a bystander): not in the packet, but in the way like anyone else (0.33.1, review: unknown, it cut
     every Stride short with no reason the thinker could act on) */
  /* only one it perceives (review of 0.33.1: a refusal never gives away a creature it can't perceive), and never for a creature that is on nobody's
     side itself (to it every creature would be a bystander) */
  if (tok.actor?.alliance) { let one = null;
    for (const t of sceneOf(combat).tokens) if (t.id !== tok.id && !t.hidden && t.actor?.isOfType?.("creature") && !t.actor.alliance && !t.getFlag(ID, "escaped") && t.object && sameFloor(tok, t)) { one ??= senser(combat, tok, turns(combat).memory?.[tok.id] ?? {}); if (canTarget(one(t).state)) known.add(t.id); } }
  return known;
}
/* Foundry has no pathfinding, so move.mjs finds the route; Foundry's own measurement then says what it costs, because that is what a real move charges
   (the same on 5 test routes over difficult terrain, 2026-11-07). Walls are core's own movement test between where the creature would stand. */
const landSpeed = actor => Number(actor.system.movement?.speeds?.land?.value) || 0;
const flySpeedOf = actor => Number(actor.system.movement?.speeds?.fly?.value) || 0;
const swimSpeedOf = actor => Number(actor.system.movement?.speeds?.swim?.value) || 0;
const climbSpeedOf = actor => Number(actor.system.movement?.speeds?.climb?.value) || 0;
/* ---------- burrowing (0.16.0) ---------- */
const burrowSpeedOf = actor => Number(actor?.system?.movement?.speeds?.burrow?.value) || 0;
/** Is this token burrowed under the ground: the module's flag and its token below its floor's ground. A token the GM lifted back to it or above isn't, whatever its flag. */
const isBelow = tok => !!tok?.getFlag?.(ID, "burrowed") && (Number(tok.elevation) || 0) < baseOf(tok);
/** Soil regions on a scene: Angel's judgment (flag `soil`) or any region the GM names "Soil..." (Rhea, 2026-11-08: Angel judges maps the module can't read; she
    can change the result). */
const SOIL_NAME = /^soil\b/i;
const soilRegions = (scene, lv = null) => regionsOn(scene, lv).filter(r => r.getFlag(ID, "soil") || SOIL_NAME.test(r.name ?? ""));
/** Whether the ground of a scene the module can't read has been judged (the scene's flag, or soil regions the GM drew herself). */
const groundJudged = (scene, lv = null) => !!judgedFlag(scene, "ground", lv) || soilRegions(scene, lv).length > 0;
/** A judgment is kept once for a scene, and floor by floor on one with several (0.68.2: a cellar's earth says nothing of the floor over it). */
const judgedFlag = (scene, key, lv) => lv ? scene.getFlag(ID, `${key}On`)?.[lv.id] : scene.getFlag(ID, key);
/** Which squares a burrower can dig through, as (i, j) → boolean. A Survey Sheet encounter map: everything but rock (`rockSquares`: crag, outcrops, big
    boulders, standing stones, ruin walls, caves), solid things (trunks, walls through the square) and deep water. Any other scene: only inside soil
    regions; everywhere else counts as rock (and so does all of it until its ground is judged). */
function soilOf(scene, model, read, isDeep, glide = null) {
  const px = scene.grid.size, d = scene.dimensions, memo = new Map();
  if (glide) return (i, j) => model.inMap(i, j) && !isDeep(i, j) && !glide.hard(i, j);   /* Earth Glide: rock and earth alike (0.17.0) */
  if (read) { const rock = rockSquares(read, model.cols, model.rows); return (i, j) => model.inMap(i, j) && !rock[model.idx(i, j)] && !model.blocked[model.idx(i, j)] && !isDeep(i, j); }
  const regs = soilRegions(scene, model.level), elevation = baseOfLevel(model.level);
  return (i, j) => { if (!model.inMap(i, j)) return false; const k = model.idx(i, j);
    if (!memo.has(k)) memo.set(k, !model.blocked[k] && !isDeep(i, j) && regs.some(r => r.testPoint({ x: d.sceneX + (i + .5) * px, y: d.sceneY + (j + .5) * px, elevation }))); return memo.get(k); };
}
/* ---------- Earth Glide (0.17.0; Rhea, 2026-11-09: "Absolutely") ---------- */
/* Monster Core's abilities that let a burrower through rock: Earth Glide ("can Burrow through any earthen matter, including rock"), Rock Tunneler
   ("can burrow through solid stone") and Unstoppable Burrow. PF2e gives them no slug, so they are read by name. */
const GLIDE = /^(earth glide|rock tunneler|unstoppable burrow)$/i;
/** Whether it burrows through rock and earth by its own ability (it needs a burrow Speed too). */
const glidesThroughRock = actor => burrowSpeedOf(actor) > 0 && !!actor?.items?.some(i => GLIDE.test(String(i.name ?? "").trim()));
/** Stone-walls regions: Angel's judgment (flag `stoneWalls`) or any region the GM names "Stone walls..." (Rhea, 2026-11-09: what the walls are made of is
    Angel's choice for each place; she can change it). */
const STONE_NAME = /^stone walls?\b/i;
const stoneRegions = (scene, lv = null) => regionsOn(scene, lv).filter(r => r.getFlag(ID, "stoneWalls") || STONE_NAME.test(r.name ?? ""));
/** The walls whose material the map doesn't say: anything that stops movement and isn't a door or one of Survey Sheet's (its trunks are wood, its stones,
    ruin walls, outcrops and cave rock are stone). */
const plainWalls = (scene, lv = null) => wallsOn(scene, lv).filter(w => w.move !== CONST.WALL_MOVEMENT_TYPES.NONE && !w.door && !w.flags?.[SURVEY]?.enc && !w.flags?.[ID]?.barrier);   /* an earth barrier (0.35.0) is no wall of the map's own */
/** Whether the walls of a scene have been judged (the scene's flag, or stone-walls regions the GM drew herself). */
const wallsJudged = (scene, lv = null) => !!judgedFlag(scene, "walls", lv) || stoneRegions(scene, lv).length > 0;
/** wall -> whether a glider passes through it: Survey Sheet's features yes and its trunks no; a door never (a way through, wood or metal); any other
    wall when it lies in a stone-walls region (its middle, or a quarter square either side of it, so a wall along a region's edge counts), otherwise not:
    until a scene's walls are judged, they stop it. */
function earthenWall(scene, lv = null) {
  const regs = stoneRegions(scene, lv), elevation = baseOfLevel(lv), q = scene.grid.size / 4;
  return w => { if (w.door) return false; const enc = w.flags?.[SURVEY]?.enc; if (enc) return enc === "feature"; if (!regs.length) return false;
    /* points along it (a long wall can run partly through a stone area: stone when most of it is, 0.17.0 review), each with a quarter square either side */
    const pts = [.1, .3, .5, .7, .9].map(t => [w.c[0] + (w.c[2] - w.c[0]) * t, w.c[1] + (w.c[3] - w.c[1]) * t]);
    const inside = ([x, y]) => [[0, 0], [q, 0], [-q, 0], [0, q], [0, -q]].some(([dx, dy]) => regs.some(r => r.testPoint({ x: x + dx, y: y + dy, elevation })));
    return pts.filter(inside).length >= 3; };
}
/** What stops a glider on this scene: every wall that stops movement and isn't earthen (an open door doesn't stop anything), as the squares those walls
    pass through (`hard`) and the test between two squares (`wallBetween`, for a creature `size` squares across). */
function glideBounds(scene, model) {
  const d = scene.dimensions, px = scene.grid.size, earthen = earthenWall(scene, model.level), open = CONST.WALL_DOOR_STATES.OPEN;
  const walls = wallsOn(scene, model.level).filter(w => w.move !== CONST.WALL_MOVEMENT_TYPES.NONE && !(w.door && w.ds === open) && !earthen(w))
    .map(w => ({ ax: (w.c[0] - d.sceneX) / px, ay: (w.c[1] - d.sceneY) / px, bx: (w.c[2] - d.sceneX) / px, by: (w.c[3] - d.sceneY) / px }));
  const hard = wallSquares(walls, model.cols, model.rows);
  return { hard: (i, j) => model.inMap(i, j) && !!hard[model.idx(i, j)], wallBetween: (a, b, size = 1) => crossesWalls(walls, a, b, size) };
}
/** The open floor of a scene, for where a glider may come up (0.17.0): every square a creature could walk to from where creatures stand on the surface now
    (not below, not escaped), round every wall that stops movement except doors (a door is a way through), over nothing solid and no deep water. On a
    hand-built map the solid rock outside the rooms has no walls through it, so "nothing solid there" alone would let a glider come up inside the rock.
    Returns (i, j) → boolean. */
function openFloor(scene, model, isDeep) {
  const d = scene.dimensions, px = scene.grid.size;
  const walls = wallsOn(scene, model.level).filter(w => w.move !== CONST.WALL_MOVEMENT_TYPES.NONE && !w.door)
    .map(w => ({ ax: (w.c[0] - d.sceneX) / px, ay: (w.c[1] - d.sceneY) / px, bx: (w.c[2] - d.sceneX) / px, by: (w.c[3] - d.sceneY) / px }));
  const ok = (i, j) => model.inMap(i, j) && !model.blocked[model.idx(i, j)] && !isDeep(i, j), seen = new Set(), todo = [];
  for (const t of scene.tokens) { if (isBelow(t) || t.getFlag(ID, "escaped") || !t.actor?.isOfType?.("creature") || (model.level && levelOf(t)?.id !== model.level.id)) continue;
    for (const [i, j] of footprintAt(squareOf(t, scene), sizeOf(t))) if (ok(i, j) && !seen.has(`${i},${j}`)) { seen.add(`${i},${j}`); todo.push([i, j]); } }
  while (todo.length) { const [i, j] = todo.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, k = `${x},${y}`; if (seen.has(k) || !ok(x, y) || crossesWalls(walls, [i, j], [x, y])) continue; seen.add(k); todo.push([x, y]); } }
  return (i, j) => seen.has(`${i},${j}`);
}
/** Into the ground or out of it: the token's flag and its visibility. Underground it is hidden from everyone (Rhea: "unseen while below"), as the GM's own
    hidden toggle does it; coming up it shows again, unless the GM had hidden it before it went down. */
async function setBelow(tok, down) {   /* a troop goes whole (0.67.1) */
  for (const t of [...partsOf(tok), tok]) await setBelowOne(t, down);
}
async function setBelowOne(tok, down) {
  const f = tok.getFlag(ID, "burrowed");
  if (down) { if (!f) await watched(() => tok.update({ hidden: true, [`flags.${ID}.burrowed`]: { wasHidden: !!tok.hidden } })); else if (!tok.hidden) await watched(() => tok.update({ hidden: true })); return; }
  if (f) await watched(() => tok.update({ hidden: !!f.wasHidden, [`flags.${ID}.burrowed`]: gone() }));
}
/** At each turn change: a token flagged as burrowed that the GM brought up to the surface (or above) by hand is above ground again: shown, flag gone. */
async function settleBurrowers(combat) {
  for (const tok of sceneOf(combat)?.tokens ?? []) if (tok.getFlag(ID, "burrowed") && !isBelow(tok) && isLead(tok)) await setBelow(tok, false).catch(e => console.warn(`${ID} | burrowing`, e));
}
/* The picture Angel judges a map's ground from (0.16.0): the scene's own background with the grid and every square numbered, in a small panel on this page
   (the runner's), which the thinker looks at (on the chat route, the bridge's ui_look on the runner with selector #lythara-encounter-builder-ground). */
const GROUND_EL = `${ID}-ground`;
async function showGroundPicture(scene, lv = null) {
  if (typeof document === "undefined") return false;
  const src = (lv ?? scene.levels?.contents?.[0])?.background?.src ?? scene.background?.src ?? null, d = scene.dimensions, px = scene.grid.size;
  const [cols, rows] = gridSquares(d, px), cell = Math.max(12, Math.min(32, Math.floor(1100 / Math.max(cols, rows)))), pad = 22;
  let el = document.getElementById(GROUND_EL);
  if (el && el.dataset.scene === scene.id && el.dataset.src === String(src) && el.dataset.level === (lv?.id ?? "")) return true;
  el?.remove(); el = document.createElement("div"); el.id = GROUND_EL; el.dataset.scene = scene.id; el.dataset.src = String(src); el.dataset.level = lv?.id ?? "";
  el.style.cssText = "position:fixed;left:8px;top:8px;z-index:100000;background:#fff;color:#000;padding:6px;border:2px solid #333;font:12px sans-serif;box-shadow:0 2px 12px #0008";
  const c = document.createElement("canvas"); c.width = pad + cols * cell; c.height = pad + rows * cell; const g = c.getContext("2d");
  g.fillStyle = "#ddd"; g.fillRect(0, 0, c.width, c.height);
  if (src) { const img = new Image(); img.src = src; await new Promise(res => { img.onload = res; img.onerror = res; setTimeout(res, 15000); }); if (img.naturalWidth) g.drawImage(img, pad, pad, cols * cell, rows * cell); }
  /* walls, so a corridor's edges read even on a plain picture */
  g.strokeStyle = "#c00"; g.lineWidth = 2; for (const w of wallsOn(scene, lv)) { g.beginPath(); g.moveTo(pad + (w.c[0] - d.sceneX) / px * cell, pad + (w.c[1] - d.sceneY) / px * cell); g.lineTo(pad + (w.c[2] - d.sceneX) / px * cell, pad + (w.c[3] - d.sceneY) / px * cell); g.stroke(); }
  g.strokeStyle = "#0006"; g.lineWidth = 1; for (let i = 0; i <= cols; i++) { g.beginPath(); g.moveTo(pad + i * cell, pad); g.lineTo(pad + i * cell, pad + rows * cell); g.stroke(); } for (let j = 0; j <= rows; j++) { g.beginPath(); g.moveTo(pad, pad + j * cell); g.lineTo(pad + cols * cell, pad + j * cell); g.stroke(); }
  g.fillStyle = "#000"; g.font = `${Math.min(11, cell - 2)}px sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
  const every = cell >= 18 ? 1 : 2; for (let i = 0; i < cols; i += every) g.fillText(String(i), pad + (i + .5) * cell, pad / 2); for (let j = 0; j < rows; j += every) g.fillText(String(j), pad / 2, pad + (j + .5) * cell);
  const head = document.createElement("div"); head.textContent = "Angel is judging the ground and walls of this map: squares x across, y down. Red lines are walls.";   /* 0.55.0 (EBS-5): no scene name */ head.style.marginBottom = "4px";
  el.append(head, c); document.body.append(el);
  setTimeout(() => { if (document.getElementById(GROUND_EL) === el) el.remove(); }, 10 * 60000);   /* gone after 10 minutes, or as soon as the judgment is in */
  return true;
}
const hideGroundPicture = () => { if (typeof document !== "undefined") document.getElementById(GROUND_EL)?.remove(); };
/** Angel's judgment of a scene's ground, made real: GM-only soil regions (flag `soil`, named "Soil (Angel)"), and the scene's flag so it is asked once.
    ground: brain.mjs's cleanGround ({ soil: "all" | "none" | [[x0, y0, x1, y1]] }). The GM can reshape or delete the regions with the region tools. */
const applyGround = (scene, ground, lv = null, by = "Angel") => applyAreas(scene, ground.soil, { lv, name: `Soil (${by})`, color: "#8b5a2b", flag: "soil", sceneFlag: "ground", by });
/** Angel's judgment of which walls are stone, for a monster that glides through rock (0.17.0): a GM-only region "Stone walls (Angel)" (flag `stoneWalls`)
    over the squares whose walls are stone, and the scene's flag `walls` so it is asked once. walls: brain.mjs's cleanWalls. */
const applyWalls = (scene, walls, lv = null, by = "Angel") => applyAreas(scene, walls.stone, { lv, name: `Stone walls (${by})`, color: "#7a7a7a", flag: "stoneWalls", sceneFlag: "walls", by });
/* areas: "all", "none" or rectangles of squares, made into one GM-only region with a rectangle each; returns how many rectangles */
async function applyAreas(scene, areas, { lv = null, name, color, flag, sceneFlag, by }) {
  const d = scene.dimensions, px = scene.grid.size, [cols, rows] = gridSquares(d, px);
  const rects = areas === "all" ? [[0, 0, cols - 1, rows - 1]] : areas === "none" ? [] : areas.map(([a, b, c, e]) => [Math.max(0, a), Math.max(0, b), Math.min(cols - 1, c), Math.min(rows - 1, e)]).filter(([a, b, c, e]) => a <= c && b <= e);
  if (rects.length) await watched(() => scene.createEmbeddedDocuments("Region", [{ name, color, visibility: CONST.REGION_VISIBILITY.GAMEMASTER, levels: levelIds(lv),
    shapes: rects.map(([a, b, c, e]) => ({ type: "rectangle", x: d.sceneX + a * px, y: d.sceneY + b * px, width: (c - a + 1) * px, height: (e - b + 1) * px, rotation: 0 })), flags: { [ID]: { [flag]: true } } }]));
  await watched(() => scene.setFlag(ID, lv ? `${sceneFlag}On.${lv.id}` : sceneFlag, { by, at: Date.now(), [sceneFlag === "ground" ? "soil" : "stone"]: areas === "all" || areas === "none" ? areas : rects.length }));
  hideGroundPicture();
  return rects.length;
}
/** The trees on a map, for climbing (0.15.0): Survey Sheet's read gives each tree's square and trunk radius, and `treeTop` guesses its height from the
    trunk (Rhea, 2026-11-08: "height by size"). A map with no read has no trees to climb. */
const treesOf = read => (read?.things?.trees ?? []).filter(t => Array.isArray(t?.at)).map(t => ({ at: [...t.at], top: treeTop(t.trunk) }));
/** The tree a token is up: the one its last Climb left on its flag, while it is still off the ground and beside that tree; otherwise null (the GM
    moved it, or it came down some other way). */
function treeUp(tok, scene) {
  const f = tok.getFlag(ID, "climbing"); if (!Array.isArray(f?.at) || !(heightUp(tok) > 0)) return null;
  return treesBeside(squareOf(tok, scene), sizeOf(tok), [{ at: f.at, top: f.top }]).length ? { at: [...f.at], top: Number(f.top) || 0 } : null;
}
/* what a Release drops: by its held id, or, for a weapon drawn earlier in the same plan (held under its Strike's id), by the item's own id (0.39.10) */
const heldOf = (actor, step) => heldItems(actor).find(h => h.id === step.item) ?? (step.itemId ? heldItems(actor).find(h => h.itemId === step.itemId) : undefined);
/** What it holds in its hands (a Climb needs both free; Rhea, 2026-11-08: by the rule): physical items carried "held" in one or two hands, with an
    id a plan can name (the slug, -2 and so on when two share it). */
function heldItems(actor) {
  const seen = new Map();
  return actor.items.filter(i => i.isOfType?.("physical") && i.system.equipped?.carryType === "held" && (Number(i.system.equipped.handsHeld) || 0) > 0).map(i => {
    const base = String(i.slug ?? i.name ?? "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || i.id, k = (seen.get(base) ?? 0) + 1; seen.set(base, k);
    return { id: k > 1 ? `${base}-${k}` : base, name: i.name, itemId: i.id, hands: Number(i.system.equipped.handsHeld) || 1 }; });
}
/** The weapon item a Strike is made with: a PF2e NPC's attack links its weapon by flag (PF2e 8.7.0), a character's Strike is the weapon itself. */
function weaponOf(actor, a) { const it = a?.item; if (!it) return null; if (it.type === "weapon") return it; const w = it.flags?.pf2e?.linkedWeapon; return w ? actor.items.get(w) ?? null : null; }
/** A Strike whose weapon lies on the ground: PF2e still offers an NPC's attack after its weapon is dropped, so the module leaves it out itself. */
const droppedWeapon = (actor, a) => weaponOf(actor, a)?.system?.equipped?.carryType === "dropped";
/** A Strike whose weapon it carries but doesn't hold (worn or stowed): a "draw" step comes first (0.33.2; PF2e still offers an NPC's attack with it). */
const sheathedWeapon = (actor, a) => ["worn", "stowed"].includes(weaponOf(actor, a)?.system?.equipped?.carryType);
const handsFor = item => (item?.hands === "2" || item?.system?.usage?.value === "held-in-two-hands") ? 2 : 1;
/** Why it can't act at all, or null: Paralyzed, Petrified and Unconscious creatures take no actions (and a dead one none either). */
function cantAct(actor) {
  if (actor.isDead) return "{they} {is|are} dead.";
  for (const c of ["paralyzed", "petrified", "unconscious"]) if (actor.hasCondition?.(c)) return `{they} {is|are} ${c} and can't act.`;
  return null;
}
/** Why it can't use a reaction, or null (0.67.2): no actions at all, 0 HP, Stunned or Confused (Player Core). One rule for the question to the party,
    a monster's own reaction and the boxes that say "ready", so they can't disagree. */
function cantReact(actor) {
  if ((actor?.hitPoints?.value ?? 1) <= 0) return "{they} {is|are} at 0 HP.";
  const why = cantAct(actor); if (why) return why;
  for (const c of ["stunned", "confused"]) if (actor.hasCondition?.(c)) return `{they} {is|are} ${c} and can't use reactions.`;
  return null;
}
/** Why it can't attack, or null. Rules: Restrained (Player Core) bars actions with the attack or manipulate trait except to Escape or Force Open. */
function cantAttack(actor) { return actor.hasCondition?.("restrained") ? "{they} {is|are} restrained, so {they} can't attack." : null; }
/** Why it can't use any move action (Stride, Step, Crawl, Stand, Drop Prone), or null. Rules: Immobilized bars every action with the move trait, and Grabbed and
    Restrained creatures are Immobilized. Grabbed and Restrained are named first because PF2e adds Immobilized with them, and the cause is what the reader
    needs. Prone (Stand first) and no land Speed are checkPlan's, because a Stand earlier in the plan changes the first. */
function cantMove(actor) {
  for (const c of ["restrained", "grabbed", "immobilized"]) if (actor.hasCondition?.(c)) return `{they} {is|are} ${c}, so {they} can't use move actions (Stride, Step, Crawl, Sneak, Stand or Drop Prone).`;
  return null;
}
/** The movement action a move is sent and priced with: crawl for a Crawl (a prone token can't walk); otherwise the token's own, except never crawl for a
    Stride or Step (one after a Crawl and a Stand in the same plan). */
const moveAction = (tok, kind) => kind === "crawl" ? "crawl" : kind === "fly" ? "fly" : kind === "swim" ? "swim" : kind === "burrow" ? "burrow" : ["crawl", "fly", "swim", "climb", "burrow"].includes(tok.movementAction) ? "walk" : tok.movementAction;   /* a Stride after a landing or a swim walks */
const DEEP = /deep water/i;   /* Survey Sheet's name for its greater-difficult water. Other greater difficult terrain is just 10 ft more a square. */
/** route(from, to, before, { step, kind }) for checkPlan, for this monster on this scene as it stands now: a Stride's route, or with step a single 5-ft
    square (a Step or a Crawl, which kind names for the words). */
async function mover(combat, tok, speed, known = null, flySpeed = 0, swimSpeed = 0, burrowSpeed = 0) {
  const scene = sceneOf(combat), px = scene.grid.size, d = scene.dimensions, ox = d.sceneX, oy = d.sceneY, size = sizeOf(tok);
  const level = levelOf(tok), { model, read } = await readMap(scene, { except: new Set(scene.tokens.map(t => t.id)), level });   /* creatures are counted below, ally or enemy */
  const isDeep = deepWater(scene, model), terrain = (i, j) => { const c = model.costs[model.idx(i, j)] ?? 0; return c < 2 ? c : isDeep(i, j) ? null : 2; };
  const kind = waterKinds(isDeep, read);
  const who = new Map();
  for (const t of scene.tokens) { if (t.id === tok.id || isPart(tok, t) || !t.actor?.isOfType?.("creature") || (known && !known.has(leadOf(t).id)) || !sameFloor(tok, t)) continue; const rel = t.actor.isAllyOf?.(tok.actor) ? "ally" : "enemy";
    for (const [i, j] of footprintAt(squareOf(t, scene), sizeOf(t))) if (who.get(`${i},${j}`) !== "enemy") who.set(`${i},${j}`, rel); }
  const centre = ([x, y]) => ({ x: ox + (x + size / 2) * px, y: oy + (y + size / 2) * px });
  const world = { cols: model.cols, rows: model.rows, terrain, blocked: (i, j) => !!model.blocked[model.idx(i, j)], creature: (i, j) => who.get(`${i},${j}`) ?? null, shares: tok.actor?.size === "tiny",
    wall: (a, b) => wallHit("move", centre(a), centre(b), level) };
  const costFn = CONFIG.Token.movement.TerrainData.getMovementCostFunction(tok, {});
  /* squares before `from` (the turn so far) go with the token's own action, the new route with the move's own (crawl for a Crawl) */
  const measure = (squares, from = squares.length, kind = "stride") => squares.length < 2 ? 0 : tok.measureMovementPath(tok.object.createTerrainMovementPath(squares.map(([x, y], k) => ({ x: ox + x * px, y: oy + y * px, action: moveAction(tok, k >= from ? kind : "stride") }))), { cost: costFn }).cost;
  /* What it has already moved this turn: Foundry keeps the token's movement history for the turn (cleared when the turn changes) and charges a new move
     as the rest of that path, so diagonals carry on from it, as the rules say. */
  const history = (tok.movementHistory ?? []).map(w => [Math.round((w.x - ox) / px), Math.round((w.y - oy) / px)]);
  const glide = burrowSpeed > 0 && glidesThroughRock(tok.actor) ? glideBounds(scene, model) : null;   /* Earth Glide (0.17.0) */
  const soil = soilOf(scene, model, read, isDeep, glide), occupied = sq => footprintAt(sq, size).some(([i, j]) => !!who.get(`${i},${j}`));
  const route = (from, to, before = [], { step = false, kind = "stride", surface = false, budget: most = null } = {}) => {
    const prefix = [...history]; for (const r of before) prefix.push(...(prefix.length && same(prefix.at(-1), r[0]) ? r.slice(1) : r));
    if (!prefix.length || !same(prefix.at(-1), from)) prefix.push(from);
    const fly = kind === "fly", swim = kind === "swim", dig = kind === "burrow", odd = diagonalsIn(prefix) % 2 === 1, budget = most ?? (fly ? flySpeed : swim ? Math.max(swimSpeed, 20) : dig ? burrowSpeed : speed);
    if (dig && surface && occupied(to)) return { ok: false, reason: `another creature is at [${to[0]}, ${to[1]}], so {they} can't come up there.` };   /* below ground no one is in its way; where it comes up, anyone it knows of is */
    const r = step ? findStep({ from, to, size, odd }, world) : findRoute({ from, to, size, budget, odd }, fly ? flyWorld(world) : swim ? swimWorld(world, isDeep) : dig ? (glide ? glideWorld(world, isDeep, glide.hard, (a, b) => glide.wallBetween(a, b, size)) : burrowWorld(world, soil)) : world);
    if (!r.ok && (r.why !== "far" || !r.route)) return { ok: false, reason: dig && glide && r.why === "terrain" ? `[${to[0]}, ${to[1]}], or a square on the way there, is deep water, which {they} can't glide through.` : dig && glide && r.why === "blocked" ? `something {they} can't glide through (a tree, a door or a wall that isn't stone) is at [${to[0]}, ${to[1]}].` : routeWordsIt(r, to, budget, kind) };   /* "far" with no route: past where the search looked */
    /* a Swim is priced by Foundry with its swim action, which Survey Sheet's regions don't slow; a bank square it climbs out onto keeps its own terrain cost */
    const bank = swim ? Math.max(0, ...footprintAt(to, size).filter(([i, j]) => !isDeep(i, j)).map(([i, j]) => model.costs[model.idx(i, j)] ?? 0)) * FT : 0;
    const base = measure(prefix), cost = measure([...prefix, ...r.route.slice(1)], prefix.length, kind) - base + bank;
    /* 0.50.0 (the Darkmoon Vale live fight: two plans in a row asked for a 35-ft Stride on a 30-ft Speed): how far along the same way it does get, for the
       refusal, so the next plan can use that square instead of guessing again. The last square on the way that it can end on, within `limit` feet. */
    const within = limit => { if (step || fly || swim || dig) return null; for (let k = r.route.length - 2; k >= 1; k--) { const sq = r.route[k]; if (occupied(sq) && !world.shares) continue;
      const c = measure([...prefix, ...r.route.slice(1, k + 1)], prefix.length, kind) - base; if (c <= limit) return { square: [...sq], cost: c }; } return null; };
    /* 0.50.0 (Rhea, the Darkmoon Vale live fight: "Stride 30 ft north, reduced to 15 ft by difficult terrain"): the ground the move covers, by the 5-10
       count alone, so the card can say when difficult terrain made it shorter */
    const ground = step || fly || swim || dig ? null : plainFeet(r.route, odd);
    return { ok: true, route: r.route, cost, within, ...(ground != null && ground < cost ? { ground } : {}) };   /* checkPlan compares the cost with Speed */
  };
  /* the deep water under its footprint at a square, for checkPlan: "calm", "flowing" or null */
  route.waterAt = sq => waterUnder(sq, size, kind); route.waterIn = sq => waterUnder(sq, size, kind, true);
  route.trees = treesOf(read);   /* for a Climb: the trees beside a square */
  route.freeAt = (i, j) => model.inMap(i, j) && !model.blocked[model.idx(i, j)] && terrain(i, j) != null && !who.get(`${i},${j}`);   /* a square a Medium creature could stand in, as far as this monster knows (flanking, 0.44.0) */
  route.soilAt = sq => footprintAt(sq, size).every(([i, j]) => soil(i, j)); route.occupiedAt = occupied;   /* for a Burrow (0.16.0) */
  /* where a Burrow may come up: open floor, nothing solid and no deep water under its footprint (a glider may be below rock, but can't come up in it) */
  const floor = glide ? openFloor(scene, model, isDeep) : null;   /* a glider can be anywhere below, so where it comes up is checked against the open floor */
  route.surfaceAt = sq => footprintAt(sq, size).every(([i, j]) => model.inMap(i, j) && !model.blocked[model.idx(i, j)] && !isDeep(i, j) && (!floor || floor(i, j)));
  return route;
}
/** Whether a square of this scene is deep water: Survey Sheet's greater-difficult region named "Deep water" (other greater difficult terrain isn't).
    Returns a memoised (i, j) → boolean. */
function deepWater(scene, model) {
  const px = scene.grid.size, d = scene.dimensions, ox = d.sceneX, oy = d.sceneY, at = new Map();
  const elevation = baseOfLevel(model.level), deep = regionsOn(scene, model.level).filter(r => DEEP.test(r.name ?? "") && r.behaviors.some(b => b.type === "modifyMovementCost" && !b.disabled));
  return (i, j) => { if (!model.inMap(i, j)) return false; const k = model.idx(i, j); if ((model.costs[k] ?? 0) < 2) return false;
    if (!at.has(k)) at.set(k, deep.some(r => r.testPoint({ x: ox + (i + .5) * px, y: oy + (j + .5) * px, elevation }))); return at.get(k); };
}
/** Hand a plan in. Any GM may call this; the runner checks it. meta says who made it ({ by: "chat" | "api" | "gm", model, generation, usage }); a plan
    from an older chat's generation is ignored. The plan is stored as it came and cleaned by the runner, so tries are counted in one place. */
export async function submitPlan(combat, requestId, plan, meta = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");   /* EBS-6 (0.54.0); the bridge and the API worker hand plans in from a GM page */
  if (requestId === LOOK_ID) return submitLook(combat, plan, meta);   /* the fight-start look (0.33.0) */
  const r = request(combat, requestId); if (!r) throw new Error("No such request.");
  /* a choice in the middle of an action (0.27.0): { choice, reason } where a plan would go; it is no plan and uses up no try */
  if ((r.choice && !r.choice.answer) || isChoice(plan)) {
    if (!r.choice || r.choice.answer) return { state: r.state, reason: "No choice is waiting on that turn." };
    if (stale(brainNow(routeOfMeta(meta)), cleanMeta(meta).generation)) return { state: r.state, ignored: true, reason: SUPERSEDED };
    const off = offRoute(combat, r, meta); if (off) return { state: r.state, ignored: true, reason: off };
    const c = cleanChoice(plan); if (!c.ok) return { state: "choice", reason: `This event asks for a choice, not a plan. ${c.reason}` };
    if (c.seq != null && c.seq !== r.choice.seq) return { state: r.state, reason: "That choice has already been answered; this one is another." };   /* an answer that arrives late never lands on the next question (review 6) */
    await save(combat, requestId, { "choice.answer": c.choice, "choice.answeredBy": "angel", "choice.reason": c.reason || null, "choice.by": whole({ ...cleanMeta(meta), at: Date.now() }) });   /* who answered, for the History's API total (0.31.0) */
    return { state: "chosen", choice: c.choice };
  }
  if (r.state !== "requested" && r.state !== "ready") throw new Error(`That turn is ${r.state}.`);
  if ((r.pos ?? 0) > 0) throw new Error("That turn is under way: its first steps are done, so a new plan can't replace them.");   /* between Next steps */
  const who = cleanMeta(meta); if (stale(brainNow(routeOfMeta(meta)), who.generation)) return { state: r.state, ignored: true, reason: SUPERSEDED };
  const off = offRoute(combat, r, meta); if (off) return { state: r.state, ignored: true, reason: off };
  if (isRunner() && (running.has(requestId) || judging.has(requestId))) throw new Error("That turn's plan is already being checked or run, so a new plan can't replace it.");   /* 0.59.0 (EB-45): between reading the steps and writing "running"; after the superseded and off-route answers (review) */
  if (JSON.stringify(plan ?? null).length > PLAN_BYTES) return { state: r.state, reason: "That plan is far too long to be a plan." };
  if (turnMovedOn(combat, r) && (r.reaction || !steppedBack.has(combat.id))) return { state: "gone", reason: "That turn has moved on." };   /* 0.53.0 (EB-34): a plan for a turn that is over is never saved */
  await save(combat, requestId, { plan: whole(plan), state: "submitted", verdict: null, changeVerdict: null, by: whole({ ...who, at: Date.now() }) });   /* `at` tells one plan's usage from another's (0.31.0) */   /* a new plan: an old change's refusal is about the old one */
  if (isRunner()) await judge(combat, requestId);
  for (let i = 0; i < 40; i++) { await new Promise(res => setTimeout(res, 250)); const n = request(combat, requestId); if (!n || !game.combats.has(combat.id)) return { state: "gone", reason: "The turn is gone (the fight ended or the request was cleared)." }; if (n.state !== "submitted") return answer(n); }   /* 0.39.10: a fight deleted in the wait threw */
  return { state: "submitted", reason: runnerProblem() ?? `${runnerName()} hasn't answered.` };
}
/* accepted: ready, or already running or done when Auto picked it up at once */
const answer = r => ({ state: r.state, ...(["ready", "running", "done"].includes(r.state) ? { steps: forThinker(r.steps) } : { reason: r.verdict, triesLeft: Math.max(0, MAX_TRIES - (r.tries ?? 0)) }) });
/* the plan is checked once, and a turn runs once: the updateCombat hook and the submitter can both arrive here, and Auto calls doIt straight after */
const judging = new Set(), running = new Set();
export async function judge(combat, requestId) {
  if (!isRunner() || judging.has(requestId) || request(combat, requestId)?.state !== "submitted") return null;
  judging.add(requestId);
  try {
    /* 0.53.0 (EB-34): judged after the turn moved on: never "ready" for a turn that is over, and never left waiting (the turn change skipped it) */
    if (await closeIfMovedOn(combat, requestId)) return { state: "gone", reason: "That turn has moved on." };
    const out = await judgeNow(combat, requestId);
    if (await closeIfMovedOn(combat, requestId)) return { state: "gone", reason: "That turn has moved on." };
    return out;
  }
  catch (e) {   /* a throw while checking left the turn "Checking the plan" for good (0.33.1, review): it stops with the reason on the card */
    console.error(`${ID} | judge`, e);
    /* 0.58.0 (EB-54): an error after the plan was saved (as "ready", or closed as gone) tells the caller what was saved, not "requested" */
    try { const now = request(combat, requestId); if (now?.state === "gone") return { state: "gone", reason: "That turn has moved on." }; if (now && now.state !== "submitted") return answer(now); }
    catch (e2) { console.error(`${ID} | judge`, e2); }
    /* shown as a second refusal is: "Couldn't do" on the card with Play it myself (review of 0.33.1: a manual turn's note isn't on the card) */
    if (request(combat, requestId)?.state === "submitted") await save(combat, requestId, { state: "requested", tries: MAX_TRIES, steps: null, verdict: "Couldn't do: I couldn't check Angel's plan (an error; the GM's console has it). Play the turn yourself." }).catch(() => {});   /* 0.55.0 (EBS-19): an error's words can quote data, so they stay in the console */
    return { state: "requested", reason: "The plan couldn't be checked (an error; the GM's console has it).", triesLeft: 0 };
  }
  finally { judging.delete(requestId); }
}
async function judgeNow(combat, requestId) {
  const tok = sceneOf(combat)?.tokens.get(request(combat, requestId)?.tokenId) ?? null;
  /* 0.55.0 (EBS-19): a verdict goes to the thinker, so it carries fixed words, never an account's name */
  if (!await ensureScene(combat, tok)) { console.warn(`${ID} | ${cantOpen()}`); const why = "The runner's page couldn't open the fight map. Play this turn yourself."; await save(combat, requestId, { state: "requested", tries: MAX_TRIES, steps: null, verdict: why }); return { state: "requested", reason: why, triesLeft: 0 }; }   /* 0.67.2 (EB-93): out of tries, as for an error while checking, so the card has Ask Angel again and the wait counts as the GM's */
  const r = request(combat, requestId), clean = cleanPlan(r.plan);
  if (!clean.ok) return reject(combat, requestId, clean.reason);
  /* the ground Angel judged, when its packet asked for it (0.16.0): made real before the check, so this plan's Burrow is judged on it. Once only: a later
     plan's ground is ignored, and the GM changes the regions herself. */
  if (clean.plan.ground && r.packet?.you?.burrow?.judgeGround && !groundJudged(sceneOf(combat), levelOf(tok))) {
    try { const n = await applyGround(sceneOf(combat), clean.plan.ground, levelOf(tok)); await addNote(combat, requestId, `Angel judged this map's ground: ${clean.plan.ground.soil === "all" ? "all soil" : n ? `soil in ${n} area${n === 1 ? "" : "s"}` : "all rock"} (GM-only "Soil (Angel)" regions: reshape or delete them with the region tools).`); }
    catch (e) { console.error(`${ID} | ground`, e); await addNote(combat, requestId, `I couldn't mark the ground Angel judged (${e.message}); everything counts as rock until you draw soil regions (name them "Soil").`); }
  }
  /* which walls are stone, for a monster that glides through rock (0.17.0): the same, once */
  if (clean.plan.walls && r.packet?.you?.burrow?.judgeWalls && !wallsJudged(sceneOf(combat), levelOf(tok))) {
    try { const n = await applyWalls(sceneOf(combat), clean.plan.walls, levelOf(tok)); await addNote(combat, requestId, `Angel judged this map's walls: ${clean.plan.walls.stone === "all" ? "all stone" : n ? `stone in ${n} area${n === 1 ? "" : "s"}` : "none of them stone"} (a GM-only "Stone walls (Angel)" region: reshape or delete it with the region tools; doors are never stone).`); }
    catch (e) { console.error(`${ID} | walls`, e); await addNote(combat, requestId, `I couldn't mark the walls Angel judged (${e.message}); every wall stops it until you draw a region named "Stone walls".`); }
  }
  const c = checkPlan(clean.plan, await gather(combat, r, undefined, { moves: hasMove(clean.plan.steps), spells: hasSpell(clean.plan.steps), clip: true }));
  if (!c.ok) return reject(combat, requestId, c.reason);
  /* 0.69.0 (F9): a Stride that was one square too long is kept as it goes, so the looks to come and the GM's Change start from the same square; the step's own row says it */
  if (c.expanded) clean.plan.steps = c.expanded;   /* 0.75.0: a Pounce is kept as its Stride and its Strike, so each runs, is looked at and resumes by itself */
  if (c.short) { Object.assign(clean.plan.steps[c.short.n], { to: c.short.to, wanted: c.short.wanted }); }
  /* actions left unused with no word why (0.39.11, the live test): asked once to use them or say why; that ask uses up no try, so it never hands a turn
     to the GM. A plan that still leaves them, or says why, goes ahead and the card says so. */
  /* 0.46.0 (live test finding 23: two plans skipped an open flank with no reason): an open flank not taken and no "noFlank" is part of the same one ask */
  const flankWhy = r.flank && !r.reaction && !clean.plan.noFlank && /Angel gave no reason/.test(flankNote({ ...r.flank, block: r.packet?.flank ?? null, steps: clean.plan.steps, noFlank: null }) ?? "");
  const askSpare = c.spare > 0 && !clean.plan.unused && !r.reaction;
  /* 0.66.0 (the Darkmoon Vale game of 2026-12-12): a healer that heals nobody while a friend is low, a caster that casts nothing with spells left, a
     tactician that stays flanked: part of the same one ask */
  const mayAsk = !(r.why ?? []).some(w => w?.who === "gm") && !request(combat, requestId).nudged, tokT = sceneOf(combat).tokens.get(r.tokenId);
  const tactics = !r.reaction && tokT?.actor ? await tacticsFor(combat, r, tokT, clean.plan, c.steps, c.actions, requestId).catch(e => { console.warn(`${ID} | tactics`, e); return []; }) : [];
  const forms = tokT ? P(tokT, combat) : IT;
  if ((askSpare || flankWhy || tactics.length) && mayAsk) return nudge(combat, requestId, [askSpare ? spareAsk(c.spare, c.actions) : "", flankWhy ? FLANK_ASK : "", ...tactics.map(t => pro(t.ask, forms))].filter(Boolean).join(" "));
  if (c.spare > 0 && !r.reaction) await addNote(combat, requestId, spareNote(c.spare, clean.plan.unused));
  /* the card says why a plan didn't heal, cast or step out: the thinker's words, or that it gave none after being asked (review 11) */
  /* 0.66.0 live test: only for an ask that stands without the plan's excuse (a Heal cast with a "noSpell" given anyway said "Casts nothing") */
  const standing = Object.keys(TACTIC_NOTES).some(k => clean.plan[k]) && !r.reaction && tokT?.actor
    ? new Set((await tacticsFor(combat, r, tokT, Object.fromEntries(Object.entries(clean.plan).filter(([k]) => !(k in TACTIC_NOTES))), c.steps, c.actions, requestId).catch(() => [])).map(t => t.key)) : new Set(tactics.map(t => t.key));
  /* 0.66.1 (EB-61): a turn the GM directed in her own words was never asked, so the card says nothing about it (the reason was hers) */
  const gmAsked = (r.why ?? []).some(w => w?.who === "gm");
  for (const [k, words] of Object.entries(TACTIC_NOTES)) { if (!standing.has(k) || r.reaction || (gmAsked && !clean.plan[k])) continue; const why = clean.plan[k] ? String(clean.plan[k]).replace(/\.+$/, "") : "Angel gave no reason"; await addNote(combat, requestId, `${words}: ${why}.`); }
  /* a flank was open and the plan doesn't take it (0.44.0, F-10): the card says why, in the thinker's words or by its mind */
  { const fn = r.flank && !r.reaction ? flankNote({ ...r.flank, block: r.packet?.flank ?? null, steps: clean.plan.steps, noFlank: clean.plan.noFlank ?? null }) : null; if (fn) await addNote(combat, requestId, fn); }
  /* Play it myself pressed while the plan was being checked (0.33.1, review): her press stands; the plan is kept for the card */
  if (request(combat, requestId)?.state === "manual") { await save(combat, requestId, { plan: whole(clean.plan), steps: c.steps, verdict: null }); return { state: "manual", reason: "The GM took this turn over." }; }
  /* unticked while the plan was being checked, or the untick's save landed under the hand-in (0.29.1 review 1): hers, as an untick on the turn is */
  if (tok && !tok.getFlag(ID, "run") && !r.reaction) { await save(combat, requestId, { state: "manual", plan: whole(clean.plan), steps: c.steps, verdict: null }); return { state: "manual", reason: "The GM took this turn over (Angel was unticked)." }; }
  if (await closeIfMovedOn(combat, requestId)) return { state: "gone", reason: "That turn has moved on." };   /* 0.53.0 (EB-34): the turn moved on while it was checked */
  /* a Hold carried over from the plan before (0.67.2): held as any, with its word on the card */
  if (request(combat, requestId)?.hold && !r.reaction) { await save(combat, requestId, { state: "held", hold: false, plan: whole(clean.plan), steps: c.steps, verdict: null, note: joinNote(combat, requestId, "Held before this new plan: press Do it to carry on.") }); return { state: "ready", steps: c.steps }; }
  await save(combat, requestId, { state: "ready", plan: whole(clean.plan), steps: c.steps, verdict: null });
  /* 0.30.0, B-4: an untick whose echo landed after the read above and before that save was acted on by nobody (F-1's handler leaves a `submitted`
     request alone, and the read had already passed): the plan sat `ready`, Do it on the card, for a monster she had taken over. Read the tick again. */
  if (tok && !tok.getFlag(ID, "run") && !r.reaction && untouched(request(combat, requestId))) { await playMyself(combat, requestId); return { state: "manual", reason: "The GM took this turn over (Angel was unticked)." }; }
  { const n = request(combat, requestId); if (tok?.getFlag(ID, "auto") && n && autoWaits(n)) startAuto(combat, { ...n, id: requestId }, tok); }   /* Auto's own start waits out the game's pause; read again after it (0.17.0 review) */
  return { state: "ready", steps: c.steps };
}
/* 0.66.0: the card's line when a plan answers one of the tactics asks with its reason */
const TACTIC_NOTES = { noHeal: "Heals nobody this turn", noSpell: "Casts nothing this turn", stay: "Stays in the flank" };
/** What `tacticsAsks` weighs for this plan, from the creature and its friends as they stand now (real hit points: never sent to the thinker; only the
    friend's label and health word go into the ask). */
async function tacticsFor(combat, r, tok, plan, steps, actions = 3, requestId = null) {
  const a = tok.actor, scene = sceneOf(combat), labels = turns(combat).labels ?? {}, rung = rungOf(r.packet?.mind?.pick?.mind);
  if (rung < 2 || !(actions > 0)) return [];
  const low = t => { const h = t.actor?.hitPoints; return !!h?.max && !isDeadNow(t.actor) && (h.value ?? 0) <= h.max / 2; };
  /* 0.66.1 (EB-58): its Speed from where PF2e keeps it now (the old `attributes.speed.total` is gone, so every creature was read as 25 feet); a flier
     in the air by its fly Speed */
  const speed = (heightUp(tok) > 0 && flySpeedOf(a) > 0 ? flySpeedOf(a) : landSpeed(a)) || flySpeedOf(a), gap = t => t === tok ? 0 : Math.min(Infinity, ...[tok, ...partsOf(tok)].filter(x => x.object).flatMap(x => [t, ...partsOf(t)].filter(y => y.object).map(y => x.object.distanceTo(y.object))));
  const book = await spellBook(a), usable = x => x.pool == null || (Number(x.left) || 0) >= (x.cost ?? 1), kindOf = t => { const b = beingFlags(t.actor); return b.undead ? "undead" : b.notLiving ? "construct" : "living"; };
  /* 0.66.1 (EB-59, EB-65): each way it heals, with the plan check's own tests (checkAbility, the "vital" check), friend by friend, and its own reach after
     one Stride: a touch (Battle Medicine, a potion) its reach, a spell its range. A friend only these can't reach or can't mend isn't asked about. */
  /* review 2: a way it can't pay for with the actions it has left isn't counted; one Stride first only when an action is left over for it */
  const within = (t, cost, far) => cost <= actions && (t === tok || gap(t) <= (actions >= cost + 1 ? speed : 0) + far), ways = [];
  const touchReach = Math.max(5, Number(a.getReach?.({ action: "attack" })) || 5);
  for (const s of book) if (s.heal && s.ranks.some(usable)) {
    const opts = Object.entries(s.heal).map(([n, v]) => ({ cost: Number(n) || 2, far: v.touch ? touchReach : Number(v.range) || 0 })), mends = s.vital?.mends ?? "any";
    ways.push({ name: s.name, id: s.id, can: t => (mends === "any" || kindOf(t) === mends) && opts.some(o => within(t, o.cost, o.far)) });
  }
  for (const x of abilityList(a, r.began ?? null)) {
    if (x.usesLeft === 0) continue;
    const touch = t => within(t, Number(x.cost) || 1, Number((x.medicine ?? x.consumable)?.reach) || 5);
    if (x.medicine?.dc && x.medicine.toolkit) ways.push({ name: x.name, id: x.id, can: t => !beingFlags(t.actor).notLiving && !beingFlags(t.actor).undead && !bmImmune(t.actor, a) && touch(t) });
    else if (x.consumable) ways.push({ name: x.name, id: x.id, can: t => { const b = beingFlags(t.actor); return !b.notLiving && !(b.undead && x.consumable.vitality) && !t.actor?.hasCondition?.("sickened") && touch(t); } });
    else if (x.selfHeal) ways.push({ name: x.name, id: x.id, can: t => t === tok && (Number(x.cost) || 1) <= actions });
  }
  const friends = [tok, ...knownAllies(scene, tok)].filter(t => t.actor && labels[t.id] && low(t) && !stoodDown(t) && ways.some(w => w.can(t))).sort((x, y) => gap(x) - gap(y));
  const hurt = friends.map(t => ({ label: labels[t.id], word: wordsFor(t.actor), self: t === tok }));
  /* review 3: the ways named are the ones that can mend the friend the ask names first */
  const healers = friends.length ? ways.filter(w => w.can(friends[0])).map(w => w.name) : [], healerIds = new Set(ways.map(w => w.id));
  const slotIds = book.filter(s => s.ranks.some(x => x.pool != null)).map(s => s.id);
  const spells = book.filter(s => (s.damaging || s.save || s.attack) && !s.vital).flatMap(s => s.ranks.filter(x => x.pool != null && x.pool !== "focus" && x.rank >= 2 && usable(x)).map(x => ({ name: s.name, rank: x.rank, left: x.left, actions: s.minActions ?? 2 })));
  const top = new Map(); for (const s of spells) if (!top.has(s.name) || top.get(s.name).rank < s.rank) top.set(s.name, s);
  /* 0.66.1 (the second pass's open lead): a foe it sees is Down or dead is no reason to cast; one it can't see well enough to tell still is */
  const idOf = new Map(Object.entries(labels).map(([id, l]) => [l, id]));
  const foes = (r.packet?.perceived ?? []).filter(o => { if (o.yielded) return false; const t = scene.tokens.get(idOf.get(o.label)); return !(o.healthWord && t?.actor && (isDeadNow(t.actor) || fallenNow(t.actor))); }).length;
  const fl = r.packet?.flank ?? null, done = r.done ?? [];
  /* 0.66.1 (EB-67): an ask it already answered on an earlier plan this turn (the module asked for a fresh plan mid-turn) isn't asked again */
  const earlier = Object.entries(turns(combat).requests ?? {}).filter(([id, x]) => id !== requestId && x !== r && !x.reaction && x.round != null && x.combatantId === r.combatantId && x.round === r.round && x.plan)
    .map(([, x]) => { try { return cleanPlan(x.plan).plan ?? {}; } catch { return {}; } });   /* review 1: by id, never the plan being judged */
  const answered = { ...Object.fromEntries(Object.keys(TACTIC_NOTES).filter(k => earlier.some(p => p[k])).map(k => [k, true])), ...plan };
  return tacticsAsks({ rung, steps, plan: answered, hurt, healers: [...new Set(healers)], spells: [...top.values()], slotIds, foes, flankedBy: fl?.flankedBy ?? [], out: !!fl?.out?.length, actions,
    healedBefore: done.some(d => healerIds.has(d.item)), castBefore: done.some(d => d.do === "spell" && slotIds.includes(d.item)) });
}
/* unused actions (0.39.11): the ask to the thinker, and the line on the card when they stay unused */
const spareAsk = (n, of) => `The plan uses ${(of ?? 3) - n} of ${of ?? 3} actions. Use the ${n === 1 ? "last one" : `last ${n}`} (a reload, a Step to a better square, Take Cover, a Seek, another Strike, anything that helps), or, if keeping ${n === 1 ? "it" : "them"} is really better, add "unused" to the plan: a few words saying why.`;
const FLANK_ASK = `"flank.squares" offered a square to flank from and the plan ends on none of them. Take the flank, or, if not flanking really is better, add "noFlank" to the plan: a few words saying why.`;
const spareNote = (n, why) => { const r = String(why || "").trim().replace(/\.+$/, "").trim() || "Angel gave no reason"; return `${n === 1 ? "1 action is" : `${n} actions are`} left unused: ${r}${/[?!]$/.test(r) ? "" : "."}`; };   /* build 4: a reason that ends with its own full stop gave ".." */
/** Asked once to use its spare actions (0.39.11): like a refusal, but no try is used up, so a plan is never handed to the GM for it. */
async function nudge(combat, requestId, reason) {
  if (request(combat, requestId)?.state === "manual") return { state: "manual", reason: "The GM took this turn over." };
  const tries = request(combat, requestId).tries ?? 0, at = `requests.${requestId}`;
  await saveTurns(combat, { [`${at}.state`]: "requested", [`${at}.since`]: clock(), [`${at}.nudged`]: true, [`${at}.steps`]: null, [`${at}.verdict`]: reason, [`${at}.refused.0`]: { reason, plan: cleanPlan(request(combat, requestId).plan).plan ?? null, at: Date.now(), by: request(combat, requestId).by ?? null }, ...eventChange("retry", requestId, tries) });
  return { state: "requested", reason, triesLeft: Math.max(0, MAX_TRIES - tries) };
}
/* The reason goes back to the thinker once, as a retry event. A second refusal goes to the GM. */
async function reject(combat, requestId, reason) {
  if (request(combat, requestId)?.state === "manual") return { state: "manual", reason: "The GM took this turn over." };   /* her Play it myself stands (0.33.1, review) */
  const tries = (request(combat, requestId).tries ?? 0) + 1, last = tries >= MAX_TRIES, at = `requests.${requestId}`;
  /* 0.65.0 (the Darkmoon Vale game, item 5: a beetle's two plans were refused for squares it couldn't stand on, and the GM took the turn): the first
     time a turn's plans are both refused, Angel is asked again by itself (as the card's Ask Angel again would), told why; only a second pair of
     refusals goes to the GM */
  const r0 = request(combat, requestId);
  if (last && !(r0.askedAgain ?? 0) && !r0.gaveUp && r0.packet && !turnMovedOn(combat, r0)) {   /* as askAgain checks (review 8) */
    const stale = Object.fromEntries(Object.entries(turns(combat).events ?? {}).filter(([, e]) => e.requestId === requestId && !["stall", "choice"].includes(e.kind)).map(([k]) => [`events.${k}`, gone()]));
    await saveTurns(combat, { [`${at}.state`]: "requested", [`${at}.since`]: clock(), [`${at}.tries`]: 0, [`${at}.steps`]: null, [`${at}.verdict`]: reason, [`${at}.askedAgain`]: 1, [`${at}.autoAgain`]: true, [`${at}.stall`]: null, [`${at}.refused.${tries}`]: { reason, plan: cleanPlan(r0.plan).plan ?? null, at: Date.now(), by: r0.by ?? null }, ...stale, ...eventChange("retry", requestId, 0) });
    return { state: "requested", reason, triesLeft: MAX_TRIES };
  }
  await saveTurns(combat, { [`${at}.state`]: "requested", [`${at}.since`]: clock(), [`${at}.tries`]: tries, [`${at}.steps`]: null, [`${at}.verdict`]: last ? `Couldn't do: ${reason}` : reason, [`${at}.refused.${(request(combat, requestId).askedAgain ?? 0) * MAX_TRIES + tries}`]: { reason, plan: cleanPlan(request(combat, requestId).plan).plan ?? null, at: Date.now(), by: request(combat, requestId).by ?? null }, ...(last ? {} : eventChange("retry", requestId, tries)) });   /* an earlier plan's steps go: they'd read as this one's */
  return { state: "requested", reason, triesLeft: Math.max(0, MAX_TRIES - tries) };
}

/* ---------- the brain: whoever thinks waits here for an event and hands plans in ---------- */
/* Events live on each Combat's flag with the rest of the fight, numbered across all fights so one cursor serves them all. Only the runner adds them.
   The listener (generation and when it last asked) is a world setting, because a chat can be waiting before any fight exists. */
/* a plan replaces the last one whole: a merge would keep keys the new one doesn't have */
const PLAN_BYTES = 8000, SUPERSEDED = "A newer chat is thinking for the monsters now, so this was ignored.";
/* the generation lives in "brain" and is written only by a hello; when the thinker last asked lives in "brainAt", which every wait renews.
   The API route (0.31.0) has its own three, so the bridge's worker and a chat never retire each other: a hello retires only its own route's
   older thinker. */
const BRAIN_KEYS = { chat: ["brain", "brainAt", "brainLaunch"], api: ["apiBrain", "apiBrainAt", "apiBrainLaunch"] };
const thinkerOf = route => route === "api" ? "api" : "chat";
const brainNow = (route = "chat") => { const [g, a, l] = BRAIN_KEYS[thinkerOf(route)]; return { generation: game.settings.get(ID, g)?.generation ?? 0, at: game.settings.get(ID, a) ?? 0, launch: game.settings.get(ID, l) ?? "" }; };
/* a plan, a choice or a giving-up counts against the generation of the route it came by */
const routeOfMeta = meta => cleanMeta(meta).by === "api" ? "api" : "chat";
/* which launch of the world this is: the server clock restarts with each, so a listening time is only good for its own (0.23.0). The same on every page. */
const launchNow = () => String(game.world?.lastPlayed ?? "");
/* the time first, the launch after: between the two a new time with an old launch reads as not listening, never the other way round */
const renewBrain = async (route = "chat") => { const [, a, l] = BRAIN_KEYS[thinkerOf(route)]; await game.settings.set(ID, a, clock()); if (game.settings.get(ID, l) !== launchNow()) await game.settings.set(ID, l, launchNow()); };
const fights = () => game.combats.filter(c => c.started);
const eventsOf = combat => Object.values(turns(combat).events ?? {}).map(e => ({ ...e, combatId: combat.id }));
let lastSeq = 0;
function eventChange(kind, requestId, tries, extra = {}) {
  /* 0.56.0 (EB-45): never the same seq twice on this page, though two events are written in one millisecond before the first lands */
  const seq = lastSeq = Math.max(nextSeq(Math.max(0, ...game.combats.contents.flatMap(c => Object.keys(turns(c).events ?? {}).map(Number))), Date.now()), lastSeq + 1);
  return { [`events.${seq}`]: { seq, kind, requestId, tries, ...extra } };
}
/** A turn Auto finished but never ended: its END_MS timer lived on a page that reloaded in between (found in the second measured run, 2026-11-08).
    The runner's 10 s check ends it, as endAfter would have. Only the current creature's latest request, done, Auto still ticked. */
function endLeftOver(combat) {
  if (!combat.started || !combat.combatant) return;
  const [id, r] = Object.entries(turns(combat).requests ?? {}).filter(([, x]) => !x.reaction && x.combatantId === combat.combatant.id && x.round === combat.round).sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0))[0] ?? [];
  /* never a delayed request (the monster is back for a new turn), and never one whose last step left a card for the GM to apply (Rhea: Auto ends a turn
     after its last action, never after a card the GM must apply; found by the 0.12.0 review) */
  if (r?.state === "done" && r.autoEnd && !r.delayed && !r.gmEnded && Number.isFinite(r.since) && clock() - r.since > END_MS + 3000) endAfter(combat, id);
}
/** The stall check, on the runner every 10 s (Rhea, 2026-11-08): a turn that has sat past its limit (brain.mjs's stallOf) is marked on its request,
    which turns the GM's card amber, and Angel gets a "stall" event to look into it. Card only, no chat (her rule: no whispered cards). Anything the
    turn does next moves `since` on, which clears the mark. */
let stallTimer = null;
export function watchStalls() { clearInterval(stallTimer); stallTimer = setInterval(() => { if (isRunner()) checkStalls().catch(e => console.warn(`${ID} | stalls`, e)); }, 10000); }
let pausedTill = 0;   /* 0.67.2 (EB-91): until when a turn that Auto holds for the game's pause is no stall */
async function checkStalls() {
  if (game.paused) pausedTill = Date.now() + 15000;   /* and a moment after, for Auto to go on */
  for (const combat of fights()) {
    await lookCheck(combat).catch(e => console.warn(`${ID} | look`, e));   /* started here too, for a runner that was away at the fight's start (0.33.1, review), and dropped once round 1 is over (R4-1) */   /* a look still waiting when round 1 is over is dropped (R4-1), even with no turn change seen here */
    const r = currentRequest(combat);
    if (!r) { endLeftOver(combat); continue; }
    if (!Number.isFinite(r.since)) { await saveTurns(combat, { [`requests.${r.id}.since`]: clock() }); continue; }   /* a request from before 0.9.0 */
    const tok = sceneOf(combat)?.tokens.get(r.tokenId), s = stallOf(r, { now: clock(), auto: !!tok?.getFlag(ID, "auto"), machineMs: Math.max(60000, autoPause() * 1000 + 30000, r.thinker?.who === "api" ? HOLD_MS : 0) });   /* a long Auto pause isn't a stall; 0.59.0 (EB-45): nor an API answer within its own hold time (three tries take up to about 3.5 minutes) */
    if (!s || r.stall?.since === s.since) continue;
    /* 0.67.2 (EB-91): Auto waiting out a break isn't stalled (the card turned amber and Angel was asked to look into it at every long pause) */
    if (Date.now() < pausedTill && !r.react && !r.readied && ["running", "ready"].includes(r.state) && tok?.getFlag(ID, "auto")) continue;
    await saveTurns(combat, { [`requests.${r.id}.stall`]: whole(s), ...eventChange("stall", r.id, r.tries ?? 0, { since: s.since }) });
  }
}
/** The first event after the cursor that is this thinker's (0.31.0): still live, for a turn that is still the fight's own (a turn the GM skipped past
    is never planned: it cost a wait each, and on the API money, seen live 2026-11-11), and offered to this route by the fight's route and who is
    listening (`whoGets`: API, then a listening chat, then the GM). Each goes out with the model the monster is thought for by (`modelOf`). */
function firstEvent(cursor, thinker = "chat") {
  const reqOf = e => request(game.combats.get(e.combatId), e.requestId), api = brainListening("api"), chat = brainListening("chat"), now = clock();
  const mine = e => { const c = game.combats.get(e.combatId), r = reqOf(e); if (!c || !live(e, r)) return false;
    if (["turn", "retry", "replan"].includes(e.kind) && !r.reaction && currentRequest(c)?.id !== e.requestId) return false;
    return whoGets({ route: fightRoute(c), kind: e.kind, api, chat, handedOff: !!r.handedOff, held: r.thinker ?? null, now }) === thinker; };
  /* the fight-start look (0.33.0) comes after every waiting turn, and to each thinker once (`lookEvent`), not by the cursor */
  const ev = pickEvent(fights().flatMap(eventsOf).filter(e => e.kind !== "look"), cursor, mine); if (!ev) return lookEvent(thinker, api, chat, now);
  const c = game.combats.get(ev.combatId), r = reqOf(ev), tok = sceneOf(c)?.tokens.get(r.tokenId), m = tok ? modelOf(tok, c) : null, model = m ? { model: m.model, modelWhy: m.why || null } : {};
  if (ev.kind === "choice") return { ...choiceOut(ev, r, packetFor(c, ev.requestId)), ...model };
  return { ...eventOut(ev, r), ...model };
}
/** Whether monsters may flee in this fight (0.50.0; Rhea, 2026-12-01 and 2026-12-04: a per-fight switch, because the GM had to look up whether the
    ghasts were allowed to run). On unless a GM unticked "Monsters may flee" on Monster Turns; yielding is its own choice and isn't touched. */
export const fleeAllowed = combat => combat?.getFlag?.(ID, "noFlee") !== true;
export async function setFlee(combat, allowed) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  return allowed ? combat.unsetFlag(ID, "noFlee") : combat.setFlag(ID, "noFlee", true);
}
/** A fight's route (0.31.0): its own, else the setting for new fights. */
export const fightRoute = combat => routeOf(combat?.getFlag(ID, "route"), game.settings.get(ID, "defaultRoute"));
/** Her "Thinks by" list on Monster Turns. Any GM. */
export async function setRoute(combat, route) { if (!game.user.isGM) throw new Error("Only a GM can do this."); if (!["api", "chat", "off"].includes(route)) throw new Error(`A route is api, chat or off, not ${route}.`); await combat.setFlag(ID, "route", route); return fightRoute(combat); }
/** Why a thinker's plan for this request no longer counts, or null: the fight moved to another route while it thought, or the API handed the
    turn on. A GM's own hand-in (no generation) always counts. */
function offRoute(combat, r, meta) {
  const m = cleanMeta(meta); if (m.generation == null || m.by === "gm") return null;
  const route = fightRoute(combat);
  if (route === "off") return "Angel is off for this fight, so this was ignored.";
  if (m.by === "api" && route !== "api") return "This fight isn't on the API route any more, so this was ignored.";
  if (m.by === "api" && r.handedOff) return "The API handed this turn on to the chat, so this was ignored.";
  /* the turn was given to the other thinker (0.31.0 review 1): its plan is the one that counts, so a second never replaces it */
  const mine = m.by === "api" ? "api" : "chat";
  if (r.thinker?.who && r.thinker.who !== mine) return `This turn went to ${r.thinker.who === "api" ? "the API" : "the chat"}, so this was ignored.`;
  return null;
}
/** Which model thinks for a monster, and why (`route.mjs` modelFor): her pick on the token, else Opus for a band leader (whoever leads now) or a
    spellcaster two or more levels above the party, else Sonnet. The party's level is the encounter's brief's, else the sheets'. */
export function modelOf(tok, combat = null) {
  const scene = tok?.parent, actor = tok?.actor; if (!actor) return modelFor({});
  const band = scene ? bandOf(scene, tok) : null, leads = !!band && leaderOf(scene, band, combat)?.tok?.id === tok.id;
  const casts = (actor.spellcasting?.regular ?? []).some(e => !e.isRitual && CASTERS.includes(e.category) && (e.spells?.size ?? 0) > 0);
  /* the party's level: the brief's, else the sheets' most common; unknown (no party found) means the rule can't call anyone 2+ above (review 12) */
  const br = scene?.getFlag(ID, "brief"), partyLevel = br?.partyLevelSet && Number.isFinite(br.partyLevel) ? br.partyLevel : partyLevels().length ? suggestedLevel() : null;   /* 0.46.0: a level the GM set, else the sheets */
  const pick = tok.getFlag(ID, "modelPick");
  const m = modelFor({ pick: MODELS.includes(pick) ? pick : null, leads, casts, level: Number.isFinite(actor.level) ? actor.level : null, partyLevel });
  return m.why ? { ...m, why: pro(m.why, P(tok, combat)) } : m;   /* "leads {their} band": its own pronoun (0.32.0, 0.31.0's known gap) */
}
/** Her pick on the Monster Turns window's Model column or on Monster Minds (one setting, two places; 0.40.0, F-4): "sonnet", "opus", "fable",
    or null to follow the rule again. On each token given. Any GM. */
export async function setModelPick(scene, tokenIds, pick) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const v = MODELS.includes(pick) ? pick : null;
  const updates = tokenIds.map(id => scene.tokens.get(id)).filter(Boolean).map(t => ({ _id: t.id, [`flags.${ID}.modelPick`]: v ? v : gone() }));
  if (updates.length) await scene.updateEmbeddedDocuments("Token", updates);
  return updates.length;
}
/** The packet a choice goes out with: the request's own, or (a monster's reaction has none) the one from that monster's latest turn. */
function packetFor(combat, id) {
  const r = request(combat, id); if (r?.packet) return r.packet;
  return Object.values(turns(combat).requests ?? {}).filter(x => x?.tokenId === r?.tokenId && x.packet).sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0]?.packet ?? null;
}
/** Wait for something to think about. With no generation this is a new thinker: it gets `hello` (the prompt, the schemas, its generation) at once and
    any older thinker is retired. Otherwise it returns the first event after `cursor` whose request still waits, holding up to maxSeconds (at most 100)
    for one; { idle: true } if none came. The cursor only moves when the caller asks again with the one it was given, so a dropped call loses nothing. */
export async function waitForEvent(cursor = 0, maxSeconds = 90, { generation = null, route = "chat" } = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  cursor = Number.isFinite(cursor) ? cursor : 0;
  const who = thinkerOf(route);   /* the bridge's API worker waits with route "api" (0.31.0); a chat with none */
  if (generation == null) { const g = (brainNow(who).generation ?? 0) + 1; await game.settings.set(ID, BRAIN_KEYS[who][0], { generation: g, at: 0 }); await renewBrain(who);
    if (who === "api" && game.settings.get(ID, "apiNote")?.state) await game.settings.set(ID, "apiNote", {});   /* listening again: the old note is gone */
    return { cursor, hello: { ...hello(g), route: who } }; }
  if (stale(brainNow(who), generation)) return { cursor, superseded: true, reason: SUPERSEDED };
  await renewBrain(who);
  let got = firstEvent(cursor, who);
  if (!got) got = await new Promise(res => {
    let hook = null, timer = null;
    const done = v => { Hooks.off("updateCombat", hook); clearTimeout(timer); res(v); };
    hook = Hooks.on("updateCombat", () => { const e = firstEvent(cursor, who); if (e) done(e); });
    timer = setTimeout(() => done(null), waitSeconds(maxSeconds) * 1000);
  });
  if (stale(brainNow(who), generation)) return { cursor, superseded: true, reason: SUPERSEDED };
  /* the turn is this thinker's now (0.31.0 review 1): stamped on its request, so the other thinker isn't given it too, and the light renewed,
     since thinking can outlast it */
  if (got && got.kind !== "stall") { const c = game.combats.get(got.combatId), look = got.kind === "look";
    if (c) await saveTurns(c, look ? { "look.thinker": whole({ who, at: clock(), generation }) } : { [`requests.${got.requestId}.thinker`]: whole({ who, at: clock() }) }).catch(e => console.warn(`${ID} | thinker`, e)); await renewBrain(who); }
  /* a look keeps the cursor where it was: its number is older than turns already handed out, which must not come again */
  return got ? { cursor: got.kind === "look" ? cursor : got.seq, event: got } : { cursor, idle: true };
}
/** Foundry's server clock: the same in every browser, so the light means the same on Rhea's computer as on the server PC. */
export const clock = () => game.time.serverTime;
/** Is the thinker there? For the Monster Turns window. */
export const brainListening = (route = "chat") => listening(brainNow(route), clock(), launchNow()) && !(thinkerOf(route) === "api" && apiStopped());
/* the worker wrote that it stopped after it last listened (0.31.0): its light is off from that moment, so the next turn falls back at once */
const apiStopped = () => { const n = game.settings.get(ID, "apiNote"); return (n?.state === "stopped" || n?.state === "capped") && (n.launch ?? "") === launchNow() && (n.at ?? 0) >= (game.settings.get(ID, "apiBrainAt") ?? 0); };
export const brainSeenAt = (route = "chat") => brainNow(route).at ?? 0;
/* 0.65.0 (the Darkmoon Vale game, 2026-12-12): what this page itself has seen of the API thinker's beats, for the card's light (brain.mjs `lightOf`).
   gotAt: this page's own clock when a beat last arrived (main.mjs calls `noteBeat` from the setting's onChange); fresh: the last read of the beat
   straight from the server ({ at, launch, rtt, failed, local }); reconnectAt: this page's clock at its last socket reconnect. */
const beats = { gotAt: 0, fresh: null, reconnectAt: 0, reading: null, hooked: false };
export function noteBeat() { beats.gotAt = Date.now(); }
function hookReconnect() {
  if (beats.hooked || !game.socket?.on) return; beats.hooked = true;
  let first = true; game.socket.on("connect", () => { if (first) { first = false; return; } beats.reconnectAt = Date.now(); beats.fresh = null; });
}
/** Read the API beat from the server itself, not this page's copy (a page that lagged or reconnected may hold a stale one). At most every 15 s;
    8 s with no answer counts as failed. Redraws the card when done. */
export function readBeat(redraw = () => {}) {
  hookReconnect();
  if (beats.reading || (beats.fresh && Date.now() - beats.fresh.local < FRESH_EVERY_MS)) return beats.reading;
  const t0 = Date.now(), Setting = CONFIG.Setting.documentClass;
  const get = key => CONFIG.DatabaseBackend.get(Setting, { query: { key: `${ID}.${key}` } }).then(d => d?.[0]?.value ?? d?.[0]?._source?.value);
  const timeout = new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 8000));
  beats.reading = Promise.race([Promise.all([get("apiBrainAt"), get("apiBrainLaunch")]), timeout])
    .then(([at, launch]) => { const num = Number(typeof at === "string" ? JSON.parse(at) : at), l = typeof launch === "string" && launch.startsWith('"') ? JSON.parse(launch) : launch;
      beats.fresh = { at: Number.isFinite(num) ? num : 0, launch: String(l ?? ""), rtt: Date.now() - t0, failed: false, local: Date.now() }; })
    .catch(e => { beats.fresh = { at: 0, launch: "", rtt: Date.now() - t0, failed: true, timeout: e?.message === "timeout", local: Date.now() }; })
    .finally(() => { beats.reading = null; try { redraw(); } catch {} });
  return beats.reading;
}
/** The card's API light (0.65.0): the server clock, a beat this page got lately, or a fresh read from the server. The runner's fall-back keeps
    `brainListening`. */
export const apiLight = () => lightOf({ server: listening(brainNow("api"), clock(), launchNow()), gotAgo: beats.gotAt ? Date.now() - beats.gotAt : Infinity,
  fresh: beats.fresh && !beats.fresh.failed ? beats.fresh : null, now: clock(), launch: launchNow(), stopped: apiStopped() });
/** Why this page's own connection is the likely trouble ("disconnected", "reconnected", "slow"), or null; "checking" while a first read runs. */
export function apiLinkState() {
  hookReconnect();
  /* a good read made after the reconnect outweighs it: the page has the server's own word since */
  const readSince = beats.fresh && !beats.fresh.failed && beats.fresh.local > beats.reconnectAt;
  const s = slowOf({ connected: game.socket?.connected !== false, reconnectAgo: beats.reconnectAt && !readSince ? Date.now() - beats.reconnectAt : Infinity, read: beats.fresh });
  return s ?? (beats.reading && !beats.fresh ? "checking" : null);
}
/** When the card's light goes out on its own, in ms from now (0 when it's out), for the window's grey timer. */
export function apiLightLeft() {
  if (!apiLight()) return 0;
  const lefts = [];
  if (beats.gotAt) lefts.push(beats.gotAt + LISTEN_MS + BEAT_GRACE - Date.now());
  const b = brainNow("api"); if (listening(b, clock(), launchNow())) lefts.push(b.at + LISTEN_MS - clock());
  if (beats.fresh && !beats.fresh.failed && listening(beats.fresh, clock(), launchNow())) lefts.push(beats.fresh.at + LISTEN_MS - clock());
  return Math.max(0, ...lefts);
}
/** For the bridge's API worker (0.31.0), a read that writes nothing: is a fight on the API route, and Wake Angel's latest press. */
export function apiWanted() {
  return { ok: game.user.isGM, want: fights().some(c => fightRoute(c) === "api"), wake: game.settings.get(ID, "apiWake") ?? {}, launch: launchNow(), listening: brainListening("api"), generation: brainNow("api").generation ?? 0 };
}
/** The worker's note for the card: why it stopped ("stopped", "capped"), that it has no key ("no-key"), or {} to clear. */
export async function setApiNote(note = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const n = note && typeof note === "object" && ["stopped", "capped", "no-key"].includes(note.state) ? { state: note.state, reason: text(note.reason, 200) || null, at: clock(), launch: launchNow() } : {};
  /* a worker that stops is no longer listening: `brainListening("api")` reads this note, so its light goes off at once and the next turn falls
     back to a chat or the GM instead of waiting two minutes for the light to fade */
  await game.settings.set(ID, "apiNote", n); return n;
}
/** The worker's note in words for the card, when it was written in this launch of the world (an older one is about a bridge that has restarted since). */
export const apiNoteNow = () => { const n = game.settings.get(ID, "apiNote"); return n?.state && (n.launch ?? "") === launchNow() ? apiNoteWords(n) : ""; };
/** Where Wake Angel's latest press stands for the card: "waking" (under 20 s, no light yet), "silent" (nothing answered), or null. */
export const apiWakeNow = () => { const b = brainNow("api"); return wakeState(game.settings.get(ID, "apiWake"), { now: clock(), launch: launchNow(), api: apiLight(), seenAt: (b.launch ?? "") === launchNow() ? b.at ?? 0 : 0 }); };
/** Wake Angel on the card: a press the bridge's worker sees at its next look (every few seconds). On a turn the API handed on it also gives
    that turn back to the API, with a fresh event (0.31.0 review 5): otherwise a woken API would never see it. */
export async function wakeAngel(combat = null, requestId = null) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = combat && requestId ? request(combat, requestId) : null;
  if (r?.handedOff && r.state === "requested" && !r.gaveUp) await saveTurns(combat, { [`requests.${requestId}.handedOff`]: null, [`requests.${requestId}.thinker`]: null, ...eventChange((r.tries ?? 0) > 0 ? "retry" : r.why ? "replan" : "turn", requestId, r.tries ?? 0) });
  const w = game.settings.get(ID, "apiWake") ?? {}; const n = { n: (w.n ?? 0) + 1, at: clock(), launch: launchNow() }; await game.settings.set(ID, "apiWake", n); return n;
}
/** Ask Angel again (0.50.0, the Darkmoon Vale live fight: both plans for a ghast's re-plan were refused, and the card offered nothing but Play it myself):
    a turn whose plans were all refused gets a fresh pair of tries. The thinker gets a retry with the last refusal's reason, so it doesn't plan the same
    thing again. Any GM may press it; the event is written here, as Wake Angel's is. */
export async function askAgain(combat, requestId) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, requestId);
  /* 0.50.0 (Rhea's wish in the same fight, 7:32 PM: after switching a creature's model there was no way to ask Angel again this turn): a plan that is
     ready and untouched can be asked for again too, by whichever model is picked now */
  if (r && r.state === "ready" && untouched(r) && r.packet && !r.gaveUp && !turnMovedOn(combat, r)) {
    const at = `requests.${requestId}`, stale = Object.fromEntries(Object.entries(turns(combat).events ?? {}).filter(([, e]) => e.requestId === requestId && !["stall", "choice"].includes(e.kind)).map(([k]) => [`events.${k}`, gone()]));
    await saveTurns(combat, { [`${at}.state`]: "requested", [`${at}.tries`]: 0, [`${at}.plan`]: null, [`${at}.steps`]: null, [`${at}.by`]: null, [`${at}.verdict`]: null, [`${at}.askedAgain`]: (r.askedAgain ?? 0) + 1, [`${at}.since`]: clock(), [`${at}.stall`]: null, [`${at}.handedOff`]: null, [`${at}.thinker`]: null, ...stale, ...eventChange(r.why ? "replan" : "turn", requestId, 0) });
    return true;
  }
  if (!r || r.state !== "requested" || !r.packet || r.gaveUp || (r.tries ?? 0) < MAX_TRIES) throw new Error("That turn isn't waiting on refused plans.");
  if (turnMovedOn(combat, r)) throw new Error("That turn has moved on.");
  /* the request's old events would read as live again once tries is back at 0 (review 2): they go, so only the new retry is waiting */
  const stale = Object.fromEntries(Object.entries(turns(combat).events ?? {}).filter(([, e]) => e.requestId === requestId && !["stall", "choice"].includes(e.kind)).map(([k]) => [`events.${k}`, gone()]));
  const last = r.refused?.[(r.askedAgain ?? 0) * MAX_TRIES + r.tries]?.reason ?? String(r.verdict ?? "").replace(/^Couldn't do: /, ""), at = `requests.${requestId}`;
  await saveTurns(combat, { [`${at}.tries`]: 0, [`${at}.verdict`]: last || null, [`${at}.askedAgain`]: (r.askedAgain ?? 0) + 1, [`${at}.since`]: clock(), [`${at}.stall`]: null, [`${at}.handedOff`]: null, [`${at}.thinker`]: null, ...stale, ...eventChange("retry", requestId, 0) });
  return true;
}
/** A turn that moved on while its request still waited for a plan (0.50.0, the same fight: the table moved the ghast by hand and its request stayed
    "requested" on the fight): it closes as played at the table, the way Play it myself closes one. Reactions and Delays have their own endings. */
async function closeLeftWaiting(combat) {
  const change = {};
  for (const [id, r] of Object.entries(turns(combat).requests ?? {})) {
    if (r.reaction || !["requested", "submitted"].includes(r.state) || running.has(id) || judging.has(id) || !turnMovedOn(combat, r)) continue;
    Object.assign(change, leftWaitingChange(combat, id, r));
  }
  if (Object.keys(change).length) await saveTurns(combat, change);
}
/** The change that closes a turn request whose turn moved on before its plan was carried out: played at the table. */
function leftWaitingChange(combat, id, r) {
  /* delayed from the tracker while it waited (review 5): marked delayed too, so it is asked for a whole new turn when it comes back */
  const delayed = !!combat.combatants.get(r.combatantId)?.flags?.[HUD]?.delayed;
  return { [`requests.${id}.state`]: "manual", [`requests.${id}.leftWaiting`]: true, [`requests.${id}.since`]: clock(), ...(delayed ? { [`requests.${id}.delayed`]: true } : {}),
    [`requests.${id}.note`]: [r.note, delayed ? "{They} delayed before a plan was carried out: {they} {gets|get} a new turn when {they} {comes|come} back." : "The turn moved on before a plan was carried out: it was played at the table."].filter(Boolean).join(" ") };
}
/** A plan that arrived or was judged after its turn moved on (0.53.0, code review EB-34): a turn request closes as played at the table (the turn change
    skipped it while it was being judged); a reaction lapses as the turn change lapses a ready one. Returns true when it closed the request. */
async function closeIfMovedOn(combat, id) {
  const r = request(combat, id); if (!r || !["requested", "submitted"].includes(r.state) || !turnMovedOn(combat, r) || (!r.reaction && steppedBack.has(combat.id))) return false;
  await saveTurns(combat, r.reaction ? { [`requests.${id}.state`]: "done", [`requests.${id}.lapsed`]: true, [`requests.${id}.go`]: false } : leftWaitingChange(combat, id, r));
  return true;
}
/** The worker is thinking (0.31.0 review 1): its light kept on while an answer takes long, for its own generation only. */
export async function apiAlive(generation) { if (!game.user.isGM) throw new Error("Only a GM can do this."); if (stale(brainNow("api"), generation)) return { ok: false, superseded: true }; await renewBrain("api"); return { ok: true }; }
/** What one API answer cost, kept on the fight whether its plan landed or not (0.31.0 review 8): the History's total reads these. */
export async function apiSpend(combat, use = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const num = v => Number.isFinite(v) && v >= 0 ? v : null;
  await saveTurns(combat, { [`apiUse.${Date.now().toString(36)}${foundry.utils.randomID(4)}`]: { model: text(use.model, 60) || null, cost: num(use.cost), in: num(use.in), out: num(use.out), seconds: num(use.seconds), requestId: text(use.requestId, 40) || null, kind: text(use.kind, 10) || null, at: Date.now() } });
  return true;
}
/** A fight started with no route of its own takes the setting's now, so changing the setting later moves only fights not yet begun (review 10). */
export async function fixRoute(combat) { if (!game.user.isGM || !combat || combat.getFlag(ID, "route")) return; await combat.setFlag(ID, "route", routeOf(null, game.settings.get(ID, "defaultRoute"))); }
/** Legality only: what the runner would say, with nothing written. Needs the fight open on this page. */
export async function checkOnly(combat, requestId, plan) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  if (requestId === LOOK_ID) { const c = cleanLook(plan, Object.keys(lookOf(combat)?.monsters ?? {}), lookKinds(lookOf(combat))); return c.ok ? { ok: true, suggestions: c.items.length } : c; }
  const r = request(combat, requestId); if (!r) throw new Error("No such request.");
  if (isChoice(plan)) { const c = cleanChoice(plan); return c.ok ? { ok: true, choice: c.choice } : c; }
  const tok = sceneOf(combat)?.tokens.get(r.tokenId) ?? null;
  return holdFloor(tok, async () => {
  { if (isRunner() && levelOf(tok)) await ensureScene(combat, tok, { wait: 15000, steal: false });
    if (!onFightScene(combat) || !inView(tok)) throw new Error("This page doesn't have the fight's map open on that creature's floor, so it can't tell."); }
  const clean = cleanPlan(plan); if (!clean.ok) return { ok: false, reason: clean.reason };
  const c = checkPlan(clean.plan, await gather(combat, r, undefined, { moves: hasMove(clean.plan.steps), spells: hasSpell(clean.plan.steps), clip: true }));
  return c.ok ? { ...c, steps: forThinker(c.steps) } : c; });
}
/** The thinker can't make a plan: the card says so and the GM plays. */
export async function reportFailure(combat, requestId, reason, meta = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  if (requestId === LOOK_ID) { const l = lookOf(combat); if (l?.state !== "asked") return { state: l?.state ?? "none", reason: "No fight-start look is waiting." };
    if (stale(brainNow(routeOfMeta(meta)), cleanMeta(meta).generation)) return { ignored: true, reason: SUPERSEDED };
    const off = offLook(combat, l, meta); if (off) return { ignored: true, reason: off };
    await saveTurns(combat, { "look.state": "failed", "look.reason": `Angel couldn't make it: ${text(reason, 160) || "no reason given"}` }); return { state: "failed", gaveUp: true }; }
  const r = request(combat, requestId); if (!r) throw new Error("No such request.");
  if (r.choice && !r.choice.answer) { if (stale(brainNow(routeOfMeta(meta)), cleanMeta(meta).generation)) return { ignored: true, reason: SUPERSEDED }; await save(combat, requestId, { "choice.gaveUp": true }); return { state: r.state, gaveUp: true }; }   /* the GM chooses on her card */
  if (r.state !== "requested") throw new Error(`That turn is ${r.state}.`);
  if (stale(brainNow(routeOfMeta(meta)), cleanMeta(meta).generation)) return { ignored: true, reason: SUPERSEDED };
  { const off = offRoute(combat, r, meta); if (off) return { state: r.state, ignored: true, reason: off }; }   /* 0.56.0 (EB-45): a late give-up from the thinker the turn was handed away from doesn't kill it */
  await save(combat, requestId, { gaveUp: true, verdict: `Angel couldn't plan this turn: ${text(reason, 200) || "no reason given"}. Play it yourself.` });
  return { state: "requested", gaveUp: true };
}
/** The API couldn't plan this turn (0.31.0): it falls back to a listening chat, then to the GM, as agreed. The card says why. A fresh event goes out,
    so a chat whose cursor is already past the turn's first event still gets it. Only the API route hands a turn on. */
export async function handOff(combat, requestId, reason, meta = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, requestId); if (!r && requestId !== LOOK_ID) throw new Error("No such request.");
  const who = cleanMeta(meta); if (who.by !== "api") throw new Error("Only the API route hands a turn on.");
  if (stale(brainNow("api"), who.generation)) return { ignored: true, reason: SUPERSEDED };
  /* the look (0.33.0): to a listening chat, as a turn is; with none it waits until round 1 ends (R4-1) */
  if (requestId === LOOK_ID) { const l = lookOf(combat); if (l?.state !== "asked") return { state: l?.state ?? "none", reason: "No fight-start look is waiting." };
    await saveTurns(combat, { "look.handedOff": { reason: text(reason, 200) || "no reason given", at: clock() }, "look.thinker": null }); return { state: "asked", handedOff: true }; }
  const open = !!r.choice && !r.choice.answer && !r.choice.gaveUp;
  if (!open && r.state !== "requested") return { state: r.state, reason: `That turn is ${r.state}.` };
  const ev = open ? eventChange("choice", requestId, r.tries ?? 0, { choiceSeq: r.choice.seq }) : eventChange((r.tries ?? 0) > 0 ? "retry" : r.why ? "replan" : "turn", requestId, r.tries ?? 0);
  await saveTurns(combat, { [`requests.${requestId}.handedOff`]: { reason: text(reason, 200) || "no reason given", at: clock() }, [`requests.${requestId}.thinker`]: null, ...ev });
  return { state: r.state, handedOff: true };
}
/** A short read of where a fight stands, for whoever thinks. */
export function fightState(combat = game.combat) {
  if (!combat) return { fight: false };
  const r = currentRequest(combat);
  return { combatId: combat.id, started: combat.started, round: combat.round, route: fightRoute(combat), listening: brainListening(), apiListening: brainListening("api"), generation: brainNow().generation ?? 0,
    request: r ? { id: r.id, state: r.state, monster: r.packet?.you?.label ?? null, verdict: r.verdict ?? null, triesLeft: Math.max(0, MAX_TRIES - (r.tries ?? 0)), gaveUp: !!r.gaveUp } : null };
}

/* ---------- carrying it out ---------- */
/* Workbench's own auto-damage would open the damage dialog and roll in its own time, so a card this module makes opts out, with Workbench's own
   flag. It only ever fires on the card's author's browser, and this module always rolls the damage itself: one roller, one card. */
/* 0.53.0 (code review EB-33): one box per run, not one for the whole file. A reaction that runs a Strike while a turn's step stands at its hit gate
   (a Reactive Strike set off by a party member's spell reaction) used to empty the one box under the turn, so the turn's `waitFor` threw and its
   damage was rolled but never applied. Each run opens its own box and closes only that one; a card goes to the newest open box of its speaker. */
const boxes = cardBoxes(), openBox = boxes.open, closeBox = boxes.close, boxFor = boxes.of;
/* a card a monster turn makes while a stage has its box open (Strikes, spells, abilities, areas, saves: the stages that wait for their cards) is the
   Runner's: stamped for Angel's Conditions Manager, which then leaves it alone (its card-ownership contract, 0.47.3), so a buff the Runner puts on
   isn't put on a second time. The other stages' cards are NOT stamped (0.59.0, EB-48, the comment corrected): the Swim and Climb checks, Stand and
   Drop Prone, Take Cover, Draw and Release (and their flat checks), the door line and the waking Perception roll. No harm today, as the Conditions
   Manager has no handler for them; opening a box round them would also make `boxes.last()` name the monster as the source of any damage card this
   page posts meanwhile, so a new handler there means stamping those stages deliberately. Since 0.64.0 a save spell's cast card may hand over
   "spellSaves" (`runSpell`), and Mirror Image is asked through `api.mirrorImage` (`mirrorVia`), not by a stamp. */
const CONDITIONS_MANAGER = "angel-conditions-manager";
/** Angel's Conditions Manager's API when it is on, with the hand-overs (0.11.0): null otherwise. */
function cmApi() { const m = game.modules.get(CONDITIONS_MANAGER); return m?.active && typeof m.api?.handOvers === "function" ? m.api : null; }
/** Does the Conditions Manager take this job from a card now ("retch", "escape", "poison": its settings decide; 0.49.0 review)? */
function cmDoes(job) { try { return !!cmApi()?.handOvers().includes(job); } catch { return false; } }
/** A grip through the Conditions Manager, or the plain condition when it can't make one (0.49.0 review: never a grab recorded with nothing on). Answers
    whether the grip is the manager's. */
async function gripVia(tok, target, what) {
  const r = await cmApi()?.grip(tok, target, what).catch(e => { console.warn(`${ID} | grip`, e); return null; });
  if (r && ["grip", "regrip", "immune"].includes(r.state)) return r.state !== "immune";
  if (!target.actor.hasCondition(what)) await target.actor.increaseCondition(what);
  return false;
}
/** Mirror Image through the Conditions Manager (0.64.0): the degree an attack now has at its target. An image hit is a failure, a critical hit on an
    image a success against the creature, a miss that isn't a critical failure destroys an image and stays a miss. The same degree when the manager
    doesn't take the job, the target has no images, or the call fails (then a note says so). The manager rolls the die, takes the image off and writes
    the line on the attack's card. */
async function mirrorVia(combat, id, target, degree, tok, message) {
  if (degree == null || !cmDoes("mirrorImage")) return { degree };
  try {
    const r = await cmApi().mirrorImage({ target, degree, attacker: tok.actor, item: message?.flags?.pf2e?.origin?.uuid ?? null, card: message ?? null });
    return r && [0, 1, 2, 3].includes(r.degree) ? { degree: r.degree, why: r.why } : { degree };
  } catch (e) { console.warn(`${ID} | mirror image`, e); await addNote(combat, id, `I couldn't ask the Conditions Manager about ${target.name}'s Mirror Image (${e.message}): the attack went ahead as rolled.`); return { degree }; }
}
export function onPreCreateMessage(message) {
  const pending = boxFor(message.speaker?.token); if (!pending) return;
  const stamp = { [`flags.${CONDITIONS_MANAGER}.handled`]: true };
  /* 0.49.0 (cm-7): one job on the card handed to the Conditions Manager: its Retch or Escape (the step says), a Strike's poison (any attack card) */
  if (pending.handOver) { stamp[`flags.${CONDITIONS_MANAGER}.handOver`] = pending.handOver; if (pending.handBase) stamp[`flags.${CONDITIONS_MANAGER}.handBase`] = true; }   /* handBase (0.73.0): this module deals each result's share of the damage */
  else if (message.flags?.pf2e?.context?.type === "attack-roll") stamp[`flags.${CONDITIONS_MANAGER}.handOver`] = "poison";
  /* 0.48.1: Workbench's flag only while Workbench is on (a world without it has no use for it) */
  if (game.modules.get(WORKBENCH)?.active && (pending.all || message.flags?.pf2e?.context?.type === "attack-roll")) stamp[`flags.${WORKBENCH}.noAutoDamageRoll`] = true;
  message.updateSource(stamp);
}   /* a spell's cards all opt out: its cast card too, which Workbench reads for save spells */
/* PF2e gives a spell's cast card the context type "spell-cast" only when the spell has a check, damage or save; one without (Mist, found live 2026-11-07)
   has PF2e's casting flag and no context, so that counts as the cast card too */
export function onCreateMessage(message) { const pending = message.author?.id === game.user.id ? boxFor(message.speaker?.token) : null; if (!pending) return; const type = message.flags?.pf2e?.context?.type ?? (message.flags?.pf2e?.casting ? "spell-cast" : undefined); (pending.waiters.get(type) ?? pending.waiters.get("*"))?.(message, type); }
/* a waiter's timer removes only its own waiter: a stage that ended early (no roll) mustn't take the next stage's (found by the 0.9.0 review) */
const waitFor = (box, type) => waitCard(box, type, STEP_MS);
/* the first of several card types: a spell attack's card type isn't pinned down, so take the first attack card that comes */
const waitForAny = (box, types) => waitCard(box, types, STEP_MS);
const clickWith = key => new MouseEvent("click", { shiftKey: !!game.user.settings?.[key] });   /* PF2e flips the dialog on Shift */
/* Nobody can click a window on the runner's page, and a roll waits for its dialog for ever. So a stage gets a time limit, and a dialog ends it at once:
   closing it lets the roll give up, and the record says the stage may not have finished, so it goes to Rhea and nothing is repeated. */
export const openWindows = () => [...foundry.applications.instances.values(), ...Object.values(ui.windows)];
export const isPrompt = a => a instanceof foundry.applications.api.DialogV2 || /dialog|prompt/i.test(a.constructor?.name ?? "");
/* 0.58.0 (EB-54): a stage can be given a longer limit (a move waits for its token, then its animation); the work is handed `over()`, true once the
   stage has given up, so a loop inside it stops instead of running on unseen; and only prompts that opened during the stage are closed on an
   error, never another kind of window (a sheet) */
/* 0.68.2: Foundry asks "Do you want to move … to the upper floor?" on the page that made a move when it touches stairs (a Change Level region; a
   teleporter asks the same way), and the move waits for the answer. The plan is for this floor, so a move this module made is answered "Don't move" at
   once and walks on. Anybody else's move keeps its question, and no question of this kind stops a step. */
const ownMoves = new Set();
export function onRegionAsk(app) { const id = regionAskFor(app.id), tok = id && game.scenes.get(id.scene)?.tokens.get(id.token); if (tok && [tok.movement?.id, ...(tok.movement?.chain ?? [])].some(m => ownMoves.has(m))) app.close(); }
async function watched(work, ms = STEP_MS) {
  const before = new Set(openWindows()), fresh = () => openWindows().filter(a => !before.has(a));
  const stops = a => isPrompt(a) && !regionAskFor(a.id);
  let poll, timer, gaveUp = false;
  const stop = new Promise((_, rej) => {
    poll = setInterval(() => { const p = fresh().find(stops); if (p) rej(new Error(`The window "${p.title ?? p.constructor.name}" opened on ${game.user.name}'s page, where nobody can click it.`)); }, 250);
    timer = setTimeout(() => rej(new Error(`This took over ${Math.round(ms / 1000)} seconds.`)), ms);
  });
  try { return await Promise.race([work({ over: () => gaveUp }), stop]); }
  catch (e) { gaveUp = true; for (const a of fresh().filter(stops)) { try { await a.close?.(); } catch { /* already closing (0.56.0, EB-25) */ } } throw e; }
  finally { clearInterval(poll); clearTimeout(timer); }
}
/* Real targets, on the runner's own account: hers are never touched. Workbench's "Please target" and Toolbelt's Target Helper rows both read them. */
const aimAt = target => target.object?.setTarget(true, { user: game.user, releaseOthers: true, groupSelection: false });
/* With automatic damage on, a damage card's buttons can only apply a second time, and Block comes too late (the reaction pop-up is its proper route). So the
   card is marked, which hides PF2e's buttons from players, and Target Helper's row is taken off. That's done after the card is made, because Toolbelt fills
   the row in a preCreate hook that runs after this module's. If Toolbelt renames its flag the row simply stays. */
async function markApplied(message) {
  const change = { [`flags.${ID}.autoApplied`]: true }; if (message.flags?.[TOOLBELT]?.targetHelper) change[`flags.${TOOLBELT}.targetHelper`] = foundry.data.operators.ForcedDeletion.create();
  await message.update(change).catch(e => console.warn(`${ID} | card`, e));
}
/** Drawing a marked card for a player. It changes only what this browser shows, so if PF2e changes its markup the buttons just show again. */
export function onRenderMessage(message, html) { if (game.user.isGM || !message.getFlag(ID, "autoApplied")) return; for (const el of html.querySelectorAll?.(".damage-application") ?? []) el.remove(); }
const stopAiming = () => { if (game.user.targets.size) canvas.tokens?.setTargets?.([], { mode: "replace" }); };

/** A Strike's hit is settled (0.73.0): the Conditions Manager hears what the blow became, and asks the saves against its poison and its other riders;
    what it leaves is a line for the GM. Its own mark on the attack's card makes a second call (a reload) harmless. A blow that hurt nobody (no HP lost, no
    temporary HP either) says so; with the damage left to the GM it isn't known (null). */
async function strikeSettled(combat, id, i, step, tok, target) {
  const l = request(combat, id)?.log?.[i] ?? {}; if (!l.attack?.handed || l.riders || !(l.attack.degree >= 2)) return;
  const dealt = l.applied ? (l.dealt ?? 0) > 0 || (Array.isArray(l.hp) && l.hp[1] < l.hp[0]) : null, ow = { s: "rider", it: step.itemName, to: target, by: tok, n: l.attack.degree, m: l.attack.message };
  let got = null; try { got = await answered(cmApi()?.strikeHit?.({ card: l.attack.message, degree: l.attack.degree, dealt }), 15000); } catch (e) { console.warn(`${ID} | strike riders`, e); }
  if (!got) { const strike = strikesWithIds(tok.actor).find(x => x.id === step.item)?.strike, more = strike ? strikeRiders(tok.actor, strike, { all: true }) : []; await save(combat, id, { log: { [i]: { riders: { took: [], left: more } } } }, more.length ? owe(combat, id, i, { ...ow, w: listWords(more) }) : {}); return; }
  const left = (got.left ?? []).filter(x => !x.nothing), said = left.map(x => /^[A-Z]/.test(x.why ?? "") ? `${x.name} (“${x.why.replace(/[.]$/, "")}”)` : x.name);
  await save(combat, id, { log: { [i]: { riders: { took: got.took ?? [], left: left.map(x => x.name) } } } }, said.length ? owe(combat, id, i, { ...ow, w: listWords([...new Set(said)]) }) : {});
}
/** A power made of parts begins (0.75.0): PF2e's own use of it, for its card and its frequency, and the wait before it can be used again. Once: one begun before
    a reload isn't posted again. */
async function openPower(combat, id, i, step, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {}; if (get().cardStarted) return;
  const ab = abilityList(tok.actor).find(a => a.id === step.power.of); if (!ab?.item) return;
  await record({ cardStarted: true });
  const message = await watched(() => game.pf2e.rollItemMacro(ab.item.uuid, null)).catch(e => { console.warn(`${ID} | ${step.power.name}`, e); return null; });
  await record({ card: message?.id ?? null });
  if (!message) await addNote(combat, id, `${step.power.name}'s card didn't come: mark its use on ${tok.name}'s sheet if it has a limit.`);
  await startRecharge(combat, id, i, ab, tok, record, get).catch(e => unkept(combat, id, e, `when ${step.power.name} can be used again: hold it back yourself until then`, i));
}
/** What a charge adds to its Strike's roll (0.75.0): its text's bonus, when the move before it went far enough. PF2e shows it on the card and stacks it. */
function powerBonus(r, i, step) {
  const b = step.power?.bonus; if (!b) return [];
  const from = partStart(r.steps, i); if (b.ifMoved && r.steps.slice(from, i).reduce((n, s, k) => n + movedFeet(s, r.log?.[from + k], !!b.start), 0) < b.ifMoved) return [];
  return [new game.pf2e.Modifier({ slug: "power-part", label: step.power.name, modifier: b.n, type: b.n > 0 ? "circumstance" : "untyped" })];
}
/** What a power's own text adds to its Strike's hit (0.75.0: "knocked Prone", "pushed 10 feet"), left to the GM on a line, once. */
async function powerHit(combat, id, i, step, tok, target) {
  const l = request(combat, id)?.log?.[i] ?? {}, d = l.attack?.degree, more = (step.power?.after ?? []).filter(a => d >= (a.crit ? 3 : 2)); if (!more.length || l.powerHit) return;
  await save(combat, id, { log: { [i]: { powerHit: true } } }, owe(combat, id, i, { s: "beyond", d: "power", it: step.power.name, to: target, by: tok, m: request(combat, id).log?.[partStart(request(combat, id).steps, i)]?.card ?? null, n: 1, w: more.map(a => plainText(a.w, localize, { level: tok.actor?.level })).join(" ") }));
}
/** Hits whose riders were never settled (0.73.0): the GM took the turn over, or it moved on, between a Strike's hit and its damage. */
async function looseHits(combat, id) {
  const r = request(combat, id), scene = sceneOf(combat), tok = scene?.tokens.get(r?.tokenId); if (!tok) return;
  for (const [i, l] of Object.entries(r.log ?? {})) { const step = r.steps?.[i]; if (step?.do !== "strike" || !l?.attack?.handed || l.riders) continue;
    const target = scene.tokens.get(tokenIdOf(combat, r, step.target)); if (target) await strikeSettled(combat, id, Number(i), step, tok, target).catch(e => console.warn(`${ID} | strike riders`, e)); }
}
/** The fight ended between a hit and its damage: its venom and riders are asked all the same (nothing can be written on a fight that is gone). */
function hitsLeft(combat) {
  if (!isRunner()) return;
  for (const r of Object.values(turns(combat)?.requests ?? {})) for (const l of Object.values(r?.log ?? {})) if (l?.attack?.handed && !l.riders && l.attack.degree >= 2)
    Promise.resolve(cmApi()?.strikeHit?.({ card: l.attack.message, degree: l.attack.degree, dealt: null })).catch(e => console.warn(`${ID} | strike riders`, e));
}
async function runStrike(combat, id, i, step, tok, target) {
  const record = (change, more) => save(combat, id, { log: { [i]: change } }, more), get = () => request(combat, id).log?.[i] ?? {};
  const strike = strikesWithIds(tok.actor).find(x => x.id === step.item)?.strike; if (!strike) throw new Error(`${tok.name} has no ${step.itemName} now.`);
  /* no shot left: before anything is rolled (a flat check first would be a free reroll on the re-plan; found by the 0.9.0 review) */
  const ammo = await ammoOf(tok.actor, strike).catch(() => null), own = !!ammo?.stack;
  if (ammo && !ammo.unreadable && !Object.keys(get()).length && (shotsFor(combat, tok, step.item, ammo) ?? 1) < 1) return "noShot";   /* unreadable: Ranged Combat counts the shot, the card says so (0.33.1, review: null < 1 refused every shot) */
  const extra = powerBonus(request(combat, id), i, step);   /* 0.75.0: a charge's +2 */
  const rf = rxFlat(combat, id, i, target, !!strike.item?.isRanged), fdc = Math.max(step.flat ?? 0, rf.dc), fwhy = rf.dc > (step.flat ?? 0) ? rf.by : null;   /* Moment A (0.37.0) */
  for (let guard = 0; guard < 8; guard++) {
    const now = nextAction(get(), { apply: applySetting(), flat: fdc });
    if (now === "next") { await strikeSettled(combat, id, i, step, tok, target); await powerHit(combat, id, i, step, tok, target); return "next"; }
    if (now === "ask") return "ask";
    if (!stepGate(now, id)) return "stopped";
    if (now !== "apply" && !(await ensureScene(combat, tok) && tok.object && target.object)) throw new Error(cantOpen());   /* applying needs no canvas */
    const pending = openBox(tok.id);
    try {
      if (now === "flat") {
        await record({ flatStarted: true });
        const roll = await watched(async () => { const r = await new Roll("1d20").evaluate(); await r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `Flat check, DC ${fdc}${fwhy ? ` (${esc(fwhy)})` : ""}` }); return r; });
        await record({ flat: { dc: fdc, total: roll.total, ok: roll.total >= fdc } }, roll.total < fdc ? unload(combat, tok, { id: step.item, strike }) : {});   /* a failed flat check still spends what the attack costs */
        if (roll.total < fdc) await addNote(combat, id, `${step.itemName} at ${step.targetName} failed its DC ${fdc} flat check (${roll.total})${fwhy ? ` (${fwhy})` : ""}. The action is spent.`);
      } else if (now === "attack") {
        aimAt(target); await record({ started: true });
        /* its "no valid ammunition" window, or no roll: nothing was rolled. After a flat check the action is spent (no free reroll), otherwise asked again with it unspent */
        const refused = async () => { await record({ started: false }); return get().flat ? "noShotSpent" : "noShot"; };
        let shot; const handed = cmDoes("strikeHit"); if (handed) pending.handOver = "strikeHit";   /* 0.73.0: the Conditions Manager asks nothing at the roll: `strikeSettled` says what the blow became */
        try { shot = await watched(async () => { const card = waitFor(pending, "attack-roll"), roll = await strike.variants[step.variant].roll({ event: clickWith("showCheckDialogs"), target: target.object, ...(extra.length ? { modifiers: extra } : {}), ...(own ? { options: ["skip-post-processing"] } : {}) }); if (!roll) return { roll: null }; return { message: await card, roll }; }); }
        catch (e) { if (ammo && /ranged combat/i.test(e.message)) return refused(); throw e; }
        if (!shot.roll) { if (ammo) return refused(); throw new Error(`${step.itemName} didn't roll.`); }
        const { message, roll } = shot, left = own ? await takeAmmo(tok.actor, ammo) : null;
        if (ammo?.unreadable) await addNote(combat, id, `I couldn't read Ranged Combat's ammunition for ${tok.name}, so Ranged Combat took this shot's ammunition itself (on version 8.0.7 that is 2 for a monster).`);
        /* Nimble Dodge used before the roll (0.20.0): +2 circumstance to AC against this attack, over what circumstance bonus it already had (they don't
           stack); read against the attack's own DC, and recorded in the same save as the attack (review findings 5 and 17) */
        const base = roll?.degreeOfSuccess ?? message.rolls?.[0]?.degreeOfSuccess ?? 0, raised = acRaised(combat, id, i, target), bonus = raised.bonus, check = message.rolls?.[0] ?? roll;
        const add = bonus ? acAdds(bonus, Math.max(circNow(target.actor), coverInDc(message.flags?.pf2e?.context?.options))) : 0, dc = add ? (message.flags?.pf2e?.context?.dc?.value ?? target.actor.armorClass?.value ?? 0) + add : null, degree = add && check ? degreeAgainst(check.total, check.dice?.[0]?.total, dc) : base;
        const mirror = await mirrorVia(combat, id, target, degree, tok, message);   /* 0.64.0: an image may take the hit */
        await record({ attack: { message: message.id, degree: mirror.degree, ...(handed ? { handed: true } : {}), ...(degree !== base ? { was: base, against: dc } : {}), ...(mirror.why ? { mirror: { why: mirror.why, rolled: degree } } : {}), ...(left != null ? { ammoLeft: left } : {}) } }, unload(combat, tok, { id: step.item, strike }));
        if (degree !== base) await addNote(combat, id, `${raised.by}: against AC ${dc} ${step.itemName}'s ${OUTCOMES[base] ?? "result"} becomes a ${OUTCOMES[degree] ?? "different result"}.`);
        if (base >= 2 && degree < 2) await sayToAll(target, missWords(target.name, raised.by));   /* every reduction says why (Rhea, 2026-11-11) */
        /* Interposing Earth's barrier outlives a miss: since 0.35.0 it stands on the map as a wall with its picture (Rhea, q-36) */
        if (raised.earth && degree < 2) await raiseBarrier(combat, id, i, target, tok, raised.earth.spell?.rank).catch(e => { console.error(`${ID} | barrier`, e); return leave(combat, id, i, `${target.name}'s earth barrier should stand between ${target.name} and ${tok.name} for 3 rounds, but I couldn't put it on the map (${e.message}): yours to rule on.`); });
      } else if (now === "damage") {
        let hr; try { hr = await hitGate(combat, id, i, step, tok, target, { melee: !strike.item?.isRanged, damageTypes: damageTypesOf(strike), magic: isMagical(strike.item) }, get); } catch (e) { console.error(`${ID} | reactions`, e); hr = null; await addNote(combat, id, `I couldn't ask the reactions to ${step.itemName}'s hit (${e.message}); damage went ahead.`); }   /* Shield Block, Reactive Shield (0.20.0) */
        if (hr === "manual") { await strikeSettled(combat, id, i, step, tok, target); return "next"; } if (hr === "held" || hr === "gone" || hr === "ask" || hr === "stopped") return hr; if (hr === "missed") continue;
        const degree = get().attack.degree; aimAt(target); await record({ damageStarted: true });
        if (degree === 3) await critRecharge(combat, id, tok).catch(e => unkept(combat, id, e, `what ${tok.name}'s critical hit recharged: check its text`));
        if (!get().attack.handed) { const more = strikeRiders(tok.actor, strike); if (more.length) await addOwed(combat, id, i, { s: "rider", it: step.itemName, to: target, by: tok, w: listWords(more), n: get().attack.degree, m: get().attack.message }); }
        await packAttack(tok, target).catch(e => console.warn(`${ID} | pack attack`, e));   /* 0.46.1: Pack Attack's toggle set by the map before the damage roll */
        const message = await watched(async () => { const card = waitFor(pending, "damage-roll"); await strike[degree === 3 ? "critical" : "damage"]({ event: clickWith("showDamageDialogs"), target: target.object, mapIncreases: step.variant }); return card; });
        await save(combat, id, { log: { [i]: { damage: { message: message.id } } } }, oweDamage(combat, id, i, step, tok, target, message, { splash: strikeSplashes(strike), how: get().shieldBlock ? blockHow(target) : "" })); await packOff(tok).catch(e => console.warn(`${ID} | pack attack`, e));
        if (applySetting()) await markApplied(message);
        else { const hb = await harmByHand(combat, id, i, tok, [{ target, hit: Math.floor(message.rolls?.[0]?.total ?? 0), block: !!get().shieldBlock, types: typesOf(message.rolls?.[0]), ...strikeFacts(strike) }]); if (hb === "manual") { await strikeSettled(combat, id, i, step, tok, target); return "next"; } if (hb === "held" || hb === "gone" || hb === "stopped") return hb; }
      } else if (now === "apply") {
        const message = game.messages.get(get().damage.message), roll = message?.rolls?.[0]; if (!roll) return "ask";
        /* the party's reactions to the damage (0.27.0): Glimpse of Redemption, before anything is applied */
        const hit = Math.floor(roll.total), hg = await harmGate(combat, id, i, tok, [{ target, hit, types: typesOf(roll), ...strikeFacts(strike) }]);
        if (hg === "manual") { await strikeSettled(combat, id, i, step, tok, target); return "next"; } if (hg === "held" || hg === "gone" || hg === "stopped") return hg;
        const hm = harmFor(combat, id, i, target, hit);
        await record({ applying: true }); const was = hpNow(target);
        const guard = await armGuard(dropGuard(combat, id, i, target));   /* Moment D (0.38.0): armed even when nothing is applied, so an unneeded one is given back (review 5) */
        const dealt = hm.repent ? null : await dealing(target, () => watched(() => applyFromCard(message, roll, target, 1, !!get().shieldBlock, hm)), guard);
        if (guard) await afterDrop(combat, id, i, tok, target, guard, { was, dealt });   /* before the step is recorded applied: a reload can't skip it (review 6) */
        await record({ applied: true, hp: [was, hpNow(target)], dealt });
        await afterHarm(combat, id, i, tok, target, { hit, was, dealt, block: !!get().shieldBlock });
        /* 0.75.0 (rule K-14): a nonlethal blow knocks out, whatever PF2e puts on at 0 HP */
        if (was > 0 && hpNow(target) === 0 && isNonlethal(strike) && target.actor?.isOfType?.("character")) await leave(combat, id, i, `${step.itemName} is nonlethal, so ${target.name} is knocked out, not dying: Unconscious stays on, and take Dying off if it was put on.`, target);
        /* undo restores HP but not what Workbench and PF2e did at 0 HP (seen in test D1) */
        if (target.actor?.isOfType?.("character") && target.actor.hitPoints?.value === 0) await addNote(combat, id, `${target.name} is at 0 HP. If you undo this, PF2e restores the HP but you still need to remove Wounded and Prone and put their initiative back.`);
      }
    } finally { closeBox(pending); }
  }
  return "ask";
}
/** A Stride, a Step or a Crawl, along the route the check found (a Step's or Crawl's is its one square), with the action the token moves by: its own for
    a Stride or Step, crawl for a Crawl (a prone token can't walk). Foundry's crawl action books each square at double (core's costMultiplier 2, tested
    2026-11-07), so a Crawl's charged cost reads 10 ft; the rules distance, which checkPlan uses, is 5 ft. Never sent twice: a move begun before a reload
    counts as done only if the monster is where it was going. Afterwards the monster's own square in `seen` moves with it, so the look before the next
    action doesn't take its own Stride for a change; anything else (an HP change from a reaction, someone now out of sight) still counts. */
/** A move, with a troop's other tokens brought along (0.67.0, EB-85). Where each of them began is written down first (0.67.1), so a reload or
    a move that fails half way still brings them, and a second run moves none of them twice. */
const runMove = (combat, id, i, step, tok) => aurasAsked(combat, id, tok, () => runTogether(combat, id, i, step, tok));
/** A monster with an aura has moved (0.74.0): the Conditions Manager asks the saves of those it came over, and a player's roll takes a moment. The turn
    waits for it as long as for a reaction (`reactionTimer`, and 2 s more; with no countdown, until it is rolled, or Hold), then goes on and says who
    hasn't rolled. */
const AURA_MS = 600;
async function aurasAsked(combat, id, tok, move) {
  const open = () => { try { return cmApi()?.asksOpen?.(combat) ?? []; } catch (e) { console.warn(`${ID} | auras`, e); return []; } };
  if (typeof cmApi()?.asksOpen !== "function" || !(tok.actor?.itemTypes?.action ?? []).some(x => x.system?.traits?.value?.includes?.("aura"))) return move();
  const had = new Set(open().map(a => a.card)), res = await move(); if (res !== "next") return res;
  await new Promise(done => setTimeout(done, AURA_MS)); await answered(cmApi()?.asksSettled?.(), 5000).catch(() => null);   /* its cards come from the active GM's page; on that page, once its jobs are done */
  const secs = reactionTimer(), until = secs ? clock() + secs * 1000 + 2000 : Infinity, waiting = () => open().filter(a => !had.has(a.card));
  if (!secs && waiting().length) await addNote(combat, id, `Waiting for ${[...new Set(waiting().map(a => a.name))].join(", ")} to roll the save against ${tok.name}'s aura. Hold ends the wait.`);
  while (waiting().length && clock() < until) { const n = request(combat, id); if (!n || n.state === "manual" || n.hold || turnMovedOn(combat, n)) return res; await new Promise(done => setTimeout(done, 250)); }
  const left = waiting(); if (left.length) await addNote(combat, id, `${left.map(a => `${a.name} hasn't rolled the save against ${a.source} yet`).join("; ")}: the turn went on, and the Save button on that card still works.`);
  return res;
}
async function runTogether(combat, id, i, step, tok) {
  if (!partsOf(tok).length) return runStride(combat, id, i, step, tok);
  const scene = sceneOf(combat); let was = request(combat, id).log?.[i]?.troopFrom;
  if (!was) { was = { at: squareOf(tok, scene), elev: Number(tok.elevation) || 0, parts: Object.fromEntries(partsOf(tok).map(t => [t.id, squareOf(t, scene)])) }; await save(combat, id, { log: { [i]: { troopFrom: whole(was) } } }); }
  try { return await runStride(combat, id, i, step, tok); }
  finally { await bringParts(combat, id, tok, was).catch(e => unkept(combat, id, e, `${tok.name}'s tokens together: move the others beside the one that moved`)); }
}
/** A troop moves as one: its other tokens go as far and the same way as the one that moved, up and down too. One that has no room there (off the map,
    a wall, water it can't swim in, a creature, one of its own that stayed) goes to the nearest free place beside the others; with none, it stays and
    the GM is told. */
async function bringParts(combat, id, tok, was) {
  const scene = sceneOf(combat), parts = partsOf(tok); if (!parts.length) return;
  const now = squareOf(tok, scene), dx = now[0] - was.at[0], dy = now[1] - was.at[1], elev = Number(tok.elevation) || 0; if (!dx && !dy && elev === was.elev) return;
  const { model } = await readMap(scene, { except: new Set([tok.id, ...parts.map(t => t.id)]), level: levelOf(tok) }), walls = solidWalls(scene, levelOf(tok)), px = scene.grid.size, swim = !!tok.actor?.system?.movement?.speeds?.swim;
  const spots = formUp({ lead: now, size: sizeOf(tok), parts: parts.map(t => ({ id: t.id, size: sizeOf(t), at: was.parts?.[t.id] ?? squareOf(t, scene), now: squareOf(t, scene) })), by: [dx, dy],
    fits: (x, y, n) => model.fits(x, y, n, { swim }) && effectBetween(now, sizeOf(tok), [x, y], n, walls) });
  const go = parts.map(t => { const [x, y] = squareOf(t, scene), [a, b] = spots.get(t.id) ?? [x, y]; return { _id: t.id, x: t.x + (a - x) * px, y: t.y + (b - y) * px, elevation: elev }; }), stay = parts.length - spots.size;
  await watched(() => scene.updateEmbeddedDocuments("Token", go, { teleport: true }));
  if (stay) await addNote(combat, id, `${stay} of ${tok.name}'s ${parts.length + 1} tokens had no room to come along: put ${stay === 1 ? "it" : "them"} beside the others.`);
}
async function runStride(combat, id, i, step, tok) {
  const scene = sceneOf(combat), record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {};
  /* the step's record, the baseline's square and any note go in one save: a reload between two saves would leave the step done with the old square,
     and the look before the next action would re-plan for its own move */
  const fly = step.do === "fly", dig = step.do === "burrow", up = () => heightUp(tok);
  const finish = async (rec, extra = null) => { const at = squareOf(tok, scene), change = { log: { [i]: fly ? { ...rec, ...(rec.moved ? { moved: { ...rec.moved, elev: up() } } : {}) } : dig && rec.moved ? { ...rec, moved: { ...rec.moved, below: isBelow(tok) } } : rec } };
    if (request(combat, id).seen) change.seen = { me: { square: at } };   /* no baseline, nothing to move */
    /* gone under the ground: everyone vanishing from its senses is its own doing, so the baseline starts again from there (no re-plan for it). Coming up,
       what it perceives anew is news, and the look before the next action asks again if it changed (0.16.0). */
    if (dig && isBelow(tok) && !step.fromBelow && request(combat, id).seen) change.seen = whole(situationNow(combat, tok, request(combat, id).labels ?? {}));
    /* the step's own words join the request's note (0.39.10: they replaced it, wiping the reactions line its gates had just written) */
    const words = [];
    if (dig && isBelow(tok) !== !!step.below) words.push(`${tok.name} is ${isBelow(tok) ? "still below ground" : "at the surface"} instead of ${step.below ? "below ground" : "at the surface"}.`);
    if (!same(at, step.to)) words.push(`${tok.name} stopped at square ${at[0]}, ${at[1]} instead of ${step.to[0]}, ${step.to[1]}.`);
    else if (fly && up() !== step.height) words.push(`${tok.name} is ${up()} ft up instead of ${step.height} ft.`);
    if (extra) words.push(extra);   /* Everdistant Defense's ruling, in the same save (0.39.0 review 6) */
    if (words.length) change.note = joinNote(combat, id, words.join(" "));
    await save(combat, id, change); };
  const now = nextMove(get(), squareOf(tok, scene), step.to, fly ? up() : dig ? isBelow(tok) : null, fly ? step.height : dig ? !!step.below : null);
  if (now === "next") return "next";
  if (step.inPlace && same(squareOf(tok, scene), step.to)) { await finish({ moved: { to: [...step.to], cost: 0 } }); return "next"; }   /* a flee from the edge it stands on (0.33.2): nothing to move */
  if (now === "arrived") { if (dig && tok.getFlag(ID, "burrowed") && !isBelow(tok)) await setBelow(tok, false); await finish({ moved: { to: squareOf(tok, scene), cost: null } }); return "next"; }   /* a reload after it came up and before it was shown: show it now (0.16.0 review) */
  if (now === "ask") { await addNote(combat, id, `${tok.name} started a ${WORD[step.do] ?? "Stride"} and isn't where {they} {was|were} going.`); return "ask"; }
  if (!stepGate(step.do, id)) return "stopped";
  if (!(await ensureScene(combat, tok) && tok.object)) throw new Error(cantOpen());
  /* a Swim in flowing water without a swim Speed: PF2e's own Swim (an Athletics check, its card in chat) at the step's DC, rolled once (a reload
     keeps the result); below a success it makes no progress, and the turn goes on to the look before the next step, which asks again */
  if (step.do === "swim" && step.dc) {
    let rolled = get().swim;
    if (!rolled) {
      /* marked before the roll, so a reload between its card and its record asks the GM instead of rolling again (as a follow-up check does) */
      if (get().swimStarted) { await addNote(combat, id, `${tok.name}'s Swim check may already be in chat: check its card, then move {them} or press Next step.`); return "ask"; }
      await record({ swimStarted: true });
      const res = await watched(() => game.pf2e.actions.get("swim").use({ actors: [tok.actor], difficultyClass: { value: step.dc }, event: clickWith("showCheckDialogs") }));
      const got = (Array.isArray(res) ? res : []).find(x => x?.outcome in DEGREE); if (!got) { await addNote(combat, id, `${tok.name}'s Swim check gave no result: check the chat.`); return "ask"; }
      rolled = { dc: step.dc, degree: DEGREE[got.outcome], message: got.message?.id ?? null }; await record({ swim: rolled });
    }
    if (rolled.degree < 2) { await save(combat, id, { log: { [i]: { swim: rolled, moved: { to: squareOf(tok, scene), cost: 0 } } }, note: joinNote(combat, id, `${tok.name} failed {their} Athletics check to Swim (DC ${rolled.dc}) and made no progress.`) }); return "next"; }
  }
  const swum = step.do === "swim" ? { swum: true } : {};   /* an automatic success (a swim Speed, calm water) or a rolled one */
  /* someone it didn't know was there, on the way: the move ends before their space, as the rules say. The thinker is asked again without being told why. */
  const known = knownTo(combat, tok, sense(combat, tok, turns(combat).memory?.[tok.id] ?? {})), taken = new Set();
  for (const t of scene.tokens) if (t.id !== tok.id && !isPart(tok, t) && t.actor?.isOfType?.("creature") && !known.has(leadOf(t).id) && !t.getFlag(ID, "escaped") && !isBelow(t) && sameFloor(tok, t)) for (const [a, b] of footprintAt(squareOf(t, scene), sizeOf(t))) taken.add(`${a},${b}`);   /* an escaped token is gone, not an unknown creature; a burrowed one is under the ground */
  /* a Burrow passes under everyone: only the square it comes up on can be taken (then it stays below, one square short) */
  const endKeys = dig && !step.below ? new Set(footprintAt(step.to, sizeOf(tok)).map(([a, b]) => `${a},${b}`)) : null;
  const surfaceTaken = dig && !step.below && [...(endKeys ?? [])].some(k => taken.has(k));
  /* a Burrow stops one square short of where it would come up into an unseen creature (only the last square: a Large one's footprints overlap along the
     route), or, coming up where it is, doesn't move at all; either way it stays below (0.16.0 review) */
  const route = dig ? (surfaceTaken ? step.route.slice(0, -1) : step.route) : cutShort(step.route, sizeOf(tok), (a, b) => taken.has(`${a},${b}`));
  const below = dig ? (surfaceTaken ? true : !!step.below) : null;
  /* a Fly that stops short ends at the height it had reached there; a hover (Fly 0 ft) moves nothing and is recorded as flown */
  const height = fly ? heightWhenCut(up(), step.height, route.length - 1, route.length !== step.route.length) : null;
  if (route.length < 2 && !(fly && height !== up()) && !(dig && below !== isBelow(tok))) { await finish({ started: true, ...swum, moved: { to: squareOf(tok, scene), cost: 0 } }); return "next"; }   /* a hover, treading water, or cut short at once */
  const px = scene.grid.size, d = scene.dimensions, action = moveAction(tok, step.do), at = ([x, y]) => ({ x: d.sceneX + x * px, y: d.sceneY + y * px });
  /* a Burrow: down on its own square first, along the route at -5 ft, and up at the end; hidden before it goes down, shown again once it is up */
  const ground = baseOf(tok), deep = ground - BURROW_DEPTH, here0 = route[0] ?? squareOf(tok, scene);
  const waypoints = fly ? flyWaypoints(route, up(), height).map(w => ({ ...at(w.square), elevation: ground + w.elev, action }))
    : dig ? [...(isBelow(tok) ? [] : [{ ...at(here0), elevation: deep, action }]), ...route.slice(1).map(sq => ({ ...at(sq), elevation: deep, action })), ...(below ? [] : [{ ...at(route.at(-1)), elevation: ground, action }])]
    : route.slice(1).map(sq => ({ ...at(sq), action }));
  /* player reactions along the way (0.20.0): asked before it leaves the first square in each reactor's reach. A Stride's (Crawl's, flee's) whole route;
     a Fly, Swim or Burrow only where it starts (open item: a flier passing through someone's reach later on its route isn't asked). */
  const gates = (() => { try { return moveGates(combat, tok, step, route); } catch (e) { console.error(`${ID} | reactions`, e); return []; } })(), wasProne = !!tok.actor?.hasCondition?.("prone");
  /* it can't go on after a reaction if it went down, can't move, or was knocked prone (a Crawl is prone all along: review finding 1) */
  const stopped = () => downNow(tok) || !!cantMove(tok.actor) || (!wasProne && !!tok.actor?.hasCondition?.("prone"));
  if (gates.skipped?.length && !Object.keys(request(combat, id)?.gates?.[i] ?? {}).length) await noteSkipped(combat, id, gates.skipped);
  /* a creature whose box was ticked at an earlier square of this move isn't asked again (0.39.0: a creature can have rows at two squares) */
  const fresh = list => askedBefore(combat, id, i, `move:${list.k}`) ? list.list : list.list.filter(x => !reactionUsed(combat, x.token) && !turns(combat).reacted?.[x.token]);
  /* Everdistant Defense used (0.39.0): the move stops in the square it is in, and the turn stops for her ruling */
  const ruling = async (res, cost) => { const x = (res?.list ?? []).find(y => y.answer === "done" && KNOWN[y.slug]?.stops); if (!x) return false;
    await finish({ started: true, moved: { to: squareOf(tok, scene), cost } }, `${x.name} used ${x.reaction} as ${tok.name} moved: each square of ${pro("{their}", P(scene.tokens.get(x.token), combat))} champion's aura counts triple for this move. Move ${tok.name} on yourself as far as the rest of {their} ${WORD[step.do] ?? "Stride"} reaches, then press Do it (the rest of the turn is planned again from where {they} {stands|stand}), or play the rest yourself.`);
    return true; };
  if (gates[0]?.k === 0) { const g = await askReactions(combat, id, i, "move:0", "move", tok, fresh(gates[0])); if (g === "manual") return "next"; if (g === "gone") return "gone";
    if (await ruling(g, 0)) return "stopped";
    if (stopped()) { await finish({ started: true, moved: { to: squareOf(tok, scene), cost: 0 } }); return "next"; } }
  await record({ started: true, ...swum });
  if (dig && !isBelow(tok)) await setBelow(tok, true);
  let inParts = false;
  const go = wps => (async () => { try { return await watched(async ({ over }) => {
    /* a move over the edge of a region can come in parts (stairs do that), and each part is priced as a move of its own, rounded up: a step walked in
       parts to where it was going costs what the plan said, and one that ended elsewhere the sum (0.68.2) */
    let got = null, parts = 0; const hook = Hooks.on("moveToken", (doc, mv) => { if (doc.id !== tok.id) return; parts++; if (mv.method === "api") ownMoves.add(mv.id);
      got = { cost: mv.passed?.cost == null ? got?.cost ?? null : (got?.cost ?? 0) + mv.passed.cost, x: mv.destination?.x, y: mv.destination?.y, elevation: mv.destination?.elevation }; });
    try {
      /* a glider passes through earthen walls, which Foundry would stop it at: its route already keeps to what it may cross (0.17.0) */
      if (dig && glidesThroughRock(tok.actor)) await scene.moveTokens({ [tok.id]: { waypoints: wps, constrainOptions: { ignoreWalls: true } } }); else await tok.move(wps);
      for (let t = 0; t < STEP_MS && !over() && !(got && tok.x === got.x && tok.y === got.y && (got.elevation == null || tok.elevation === got.elevation)); t += 100) await new Promise(res => setTimeout(res, 100));   /* the hook comes before the update lands */
      await within(tok.object?.movementAnimationPromise ?? Promise.resolve(), 10000, "The move's animation didn't finish.").catch(() => {});   /* cover and sight are read from where the token is drawn */
      if (parts > 1) inParts = true;
      return got;
    } finally { Hooks.off("moveToken", hook); }
  }, STEP_MS + 12000); } finally { if (dig) await setBelow(tok, isBelow(tok)).catch(e => console.warn(`${ID} | burrowing`, e)); } })();   /* hidden only while really below, even if the move failed (0.16.0 review) */
  /* a Stride's waypoint w is route square w + 1: to stop on route square k it moves along waypoints 0..k-1, is asked, then goes on (0.20.0) */
  let charged = null, from = 0, held = false; const add = got => { if (got?.cost != null) charged = { cost: (charged?.cost ?? 0) + got.cost }; else if (!charged) charged = got; };
  /* someone readied (0.35.0): the move goes a square at a time, so a Now! stops it in the square it was entering. Not under the ground. */
  /* a Now! stops it in the square it was entering, waits for the readied action, then it goes on unless it can't (as after a reaction) */
  const watchReady = !dig && readiedNow(combat).length > 0;
  const goAll = async wps => { if (!watchReady) { add(await go(wps)); return null; }
    for (const w of wps) { add(await go([w]));
      if (request(combat, id)?.readied?.tokens?.length) { const r = await waitReadied(combat, id, true); if (r !== "ok") return r; if (stopped()) return "stopped"; } }
    return null; };
  for (const g of gates.filter(g => g.k > 0)) {
    const ga = await goAll(waypoints.slice(from, g.k)); if (ga === "manual" || ga === "gone") { await finish({ moved: { to: squareOf(tok, scene), cost: charged?.cost ?? null } }); return ga === "gone" ? "gone" : "next"; } if (ga) { held = true; break; } from = g.k;
    const res = await askReactions(combat, id, i, `move:${g.k}`, "move", tok, fresh(g));
    if (res === "manual" || res === "gone") { await finish({ moved: { to: squareOf(tok, scene), cost: charged?.cost ?? null } }); return res === "gone" ? "gone" : "next"; }
    if (await ruling(res, charged?.cost ?? null)) return "stopped";
    if (stopped()) { held = true; break; }   /* it can't go on: it stops where it is */
  }
  if (!held && from < waypoints.length) { const ga = await goAll(waypoints.slice(from)); if (ga === "gone") { await finish({ moved: { to: squareOf(tok, scene), cost: charged?.cost ?? null } }); return "gone"; } }
  const cost = inParts && step.cost != null && same(squareOf(tok, scene), step.to) ? step.cost : charged?.cost ?? null;
  await finish({ moved: { to: squareOf(tok, scene), cost } });
  if (dig && surfaceTaken) await addNote(combat, id, `${tok.name} couldn't come up at square ${step.to[0]}, ${step.to[1]}: something is there. {They} {stays|stay} below ground.`);
  if (fly && tok.getFlag(ID, "climbing")) await setClimbing(tok, null).catch(e => console.warn(`${ID} | climbing`, e));   /* it flew off its tree: not holding on any more */
  return "next";
}
/* ---------- climbing (0.15.0) ---------- */
/** Up a tree, or back down: its flag (which tree, how tall) and, without a climb Speed, the Off-Guard the rules give a climber (Player Core Climb: "You're
    off-guard while climbing unless you have a climb Speed"). The module removes only the Off-Guard it added itself (its id is on the flag): one from
    another cause stays. */
async function setClimbing(tok, tree, guard) {
  const actor = tok.actor, f = tok.getFlag(ID, "climbing");
  if (!tree) { if (f?.guard && actor) await watched(() => actor.items.get(f.guard)?.delete() ?? null); if (f) await watched(() => tok.unsetFlag(ID, "climbing")); return; }
  if (!actor) return;
  let id = f?.guard && actor.items.get(f.guard) ? f.guard : null;   /* the GM may have deleted it by hand: add it again */
  if (guard && !id) id = (await watched(() => actor.increaseCondition?.("off-guard")))?.id ?? null;   /* null when it was already off-guard from something else */
  if (!guard && id) { await watched(() => actor.items.get(id)?.delete() ?? null); id = null; }
  await watched(() => tok.setFlag(ID, "climbing", { at: [...tree.at], top: tree.top, guard: id }));
}
/** At each turn change: a token whose climbing flag no longer holds (the GM moved it off the tree or down, or it is dead) loses the flag and the
    module's Off-Guard, so a monster on the ground isn't left off-guard. */
async function settleClimbers(combat) {
  for (const tok of sceneOf(combat)?.tokens ?? []) {
    if (!tok.getFlag(ID, "climbing")) continue;
    try {
      const up = treeUp(tok, sceneOf(combat));
      if (!up || !tok.actor || tok.actor.isDead) { if (up && tok.actor?.isDead) await watched(() => tok.update({ elevation: baseOf(tok) })); await setClimbing(tok, null); continue; }   /* a dead climber's body drops, as a dead flier's does */
      /* still up without a climb Speed and no longer off-guard (another cause it shared ended, or the GM removed it): off-guard again */
      if (!(climbSpeedOf(tok.actor) > 0) && !tok.actor.hasCondition?.("off-guard")) await setClimbing(tok, up, true);
    } catch (e) { console.warn(`${ID} | climbing`, e); }
  }
}
/** A Climb (Rhea, 2026-11-08; Player Core Climb, Actions ID 2374; climb Speed, Rules ID 2349): straight up or down the tree beside it, on its own
    square. With a climb Speed no check; without one PF2e's own Climb (an Athletics check, its card in chat) at the step's DC, rolled once (marked
    before the roll, so a reload asks instead of rolling again): below a success no progress, and a critical failure falls from the height it had,
    landing prone if it started on the ground (Player Core Climb) or took damage (Falling). Afterwards the flag and Off-Guard follow where it ends, and
    the look-before baseline takes in the Off-Guard its own Climb added or removed, so it doesn't re-plan for that. */
async function runClimb(combat, id, i, step, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {}, actor = tok.actor;
  const finish = async (rec, before) => { const seen = request(combat, id).seen, change = { log: { [i]: rec } };
    if (seen?.me && before) change.seen = { me: { conditions: absorbOwn(seen.me.conditions ?? [], before, situationOf({ me: { conditions: conditionWords(actor) } }).me.conditions, ["off-guard"]) } };
    if (rec.moved && rec.moved.elev !== step.height) change.note = joinNote(combat, id, `${tok.name} is ${rec.moved.elev} ft up instead of ${step.height} ft.`);
    await save(combat, id, change); };
  for (let guard = 0; guard < 4; guard++) {
    const now = nextClimb(get(), step, heightUp(tok));
    if (now === "next") return "next";
    if (now === "arrived") { const before = situationOf({ me: { conditions: conditionWords(actor) } }).me.conditions.filter(c => c !== "off-guard" || !(step.height > 0 && !step.climbSpeed));   /* after a reload its own Off-Guard may already be on */ await setClimbing(tok, step.height > 0 ? { at: step.tree, top: step.top } : null, !step.climbSpeed); await finish({ ...get(), moved: { elev: heightUp(tok) } }, before); return "next"; }
    if (now === "ask") { const f = get().falling; await addNote(combat, id, f ? `${tok.name} critically failed {their} Climb and was falling ${f.from} ft when the page reloaded: put {them} on the ground, and apply ${f.from > 5 ? `${Math.floor(f.from / 2)} bludgeoning damage and Prone` : f.from ? "no damage" : "Prone"} if that didn't happen.` : `${tok.name}'s Climb was under way when the page reloaded: check its card and height, then move {them} or press Next step.`); return "ask"; }
    if (!stepGate(now === "roll" ? "climb-roll" : "climb", id)) return "stopped";
    if (!(await ensureScene(combat, tok) && tok.object)) throw new Error(cantOpen());
    if (now === "roll") {
      await record({ climbStarted: true });
      const res = await watched(() => game.pf2e.actions.get("climb").use({ actors: [actor], difficultyClass: { value: step.dc }, event: clickWith("showCheckDialogs") }));
      const got = (Array.isArray(res) ? res : []).find(x => x?.outcome in DEGREE); if (!got) { await addNote(combat, id, `${tok.name}'s Climb check gave no result: check the chat.`); return "ask"; }
      const climb = { dc: step.dc, degree: DEGREE[got.outcome], message: got.message?.id ?? null };
      if (climb.degree === 1) { await save(combat, id, { log: { [i]: { climb } }, note: joinNote(combat, id, `${tok.name} failed {their} Athletics check to Climb (DC ${climb.dc}) and made no progress.`) }); return "next"; }
      if (climb.degree === 0) {
        /* a critical failure: it falls from the height it had; from the ground it lands prone (Player Core Climb), from higher by the falling rules */
        const from = heightUp(tok); await record({ climb, falling: { from } });
        if (from > 0) await watched(() => tok.update({ elevation: baseOf(tok) }));
        const dmg = await fallDamage(tok, from), prone = !actor.isDead && (dmg > 0 || from === 0);
        if (prone && !actor.hasCondition?.("prone")) await watched(() => actor.increaseCondition?.("prone"));
        await setClimbing(tok, null);
        await save(combat, id, { log: { [i]: { climb, fell: { from, damage: dmg, prone } } }, note: joinNote(combat, id, `${tok.name} critically failed {their} Athletics check to Climb (DC ${climb.dc}) and fell${from ? ` ${from} ft${dmg ? `, taking ${dmg} bludgeoning damage` : " (no damage from 5 ft or less)"}` : ""}${prone ? " and landed prone" : ""}.`) });
        return "next";
      }
      await record({ climb }); continue;
    }
    /* move: straight up or down on its own square, with Foundry's climb action */
    const before = situationOf({ me: { conditions: conditionWords(actor) } }).me.conditions;
    await record({ started: true });
    await watched(async ({ over }) => {
      const top = baseOf(tok) + step.height;
      const move = foundry.utils.randomID(); ownMoves.add(move);
      await tok.move([{ x: tok.x, y: tok.y, elevation: top, action: "climb" }], { id: move });
      for (let t = 0; t < STEP_MS && !over() && tok.elevation !== top; t += 100) await new Promise(res => setTimeout(res, 100));
      await within(tok.object?.movementAnimationPromise ?? Promise.resolve(), 10000, "The climb's animation didn't finish.").catch(() => {});
    }, STEP_MS + 12000);   /* 0.58.0 (EB-54): the wait and the animation fit inside the limit */
    await setClimbing(tok, heightUp(tok) > 0 ? { at: step.tree, top: step.top } : null, !step.climbSpeed);
    await finish({ ...get(), moved: { elev: heightUp(tok) } }, before);
    return "next";
  }
  return "ask";
}
/** Draw (0.33.2): the weapon from worn or stowed into its hands, by PF2e's own carry change, with a public card "Interact: draws its …". Never done twice: a
    reload after it finds the weapon held and goes on. Grabbed asks the DC 5 flat check first, as Release does. */
async function runDraw(combat, id, i, step, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {}, actor = tok.actor;
  const item = () => actor.items.get(step.weaponItem), held = () => item()?.system?.equipped?.carryType === "held";
  for (let guard = 0; guard < 4; guard++) {
    const rec = get();
    if (rec.drawn || (rec.started && held())) { if (!rec.drawn) await record({ drawn: true }); return "next"; }
    if (rec.flat && !rec.flat.ok) return "next";
    if (step.flat && !rec.flat) {
      if (!stepGate("flat", id)) return "stopped";
      if (rec.flatStarted) { await addNote(combat, id, `${tok.name}'s flat check to draw was under way when the page reloaded: check the chat, then draw {their} ${step.itemName} by hand if it passed.`); return "ask"; }
      await record({ flatStarted: true });
      const roll = await watched(async () => { const r = await new Roll("1d20").evaluate(); await r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `Flat check, DC ${step.flat} (grabbed, a manipulate action)` }); return r; });
      await record({ flat: { dc: step.flat, total: roll.total, ok: roll.total >= step.flat } });
      if (roll.total < step.flat) { await addNote(combat, id, `{Their} draw failed {their} DC ${step.flat} flat check (${roll.total}): {they} {is|are} grabbed. The action is spent.`); return "next"; }
      continue;
    }
    if (!stepGate("draw", id)) return "stopped";
    const w = item(); if (!w) { await addNote(combat, id, `${tok.name} no longer carries {their} ${step.itemName}.`); return "next"; }
    await record({ started: true });
    await watched(() => actor.changeCarryType(w, { carryType: "held", handsHeld: step.hands ?? handsFor(w) }));
    const message = await watched(() => ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), content: `<p><strong>Interact</strong> <span class="action-glyph">1</span>: draws ${pro("{their}", P(tok, combat))} ${foundry.utils.escapeHTML(w.name)}.</p>` }));
    await record({ drawn: true, posted: { message: message?.id ?? null } });
    return "next";
  }
  return "ask";
}
/** A Release (Player Core, Actions ID 2300): a free action that drops what it holds on its square, through PF2e's own carry type ("dropped"), with a
    short public card so everyone sees it let go. Grabbed: a DC 5 flat check first, as for Interact (the same stages, `nextInteract`). It doesn't
    trigger reactions. Picking the item up again is an Interact, which the GM applies. */
async function runRelease(combat, id, i, step, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {}, actor = tok.actor;
  for (let guard = 0; guard < 4; guard++) {
    const now = nextInteract(get(), { flat: step.flat ?? 0 });
    if (now === "gm") return "next";   /* dropped */
    if (now === "next") return "next";
    if (now === "ask") { const item = heldOf(actor, step); if (!item) { await record({ dropped: true, posted: { message: null } }); return "next"; } await addNote(combat, id, `${tok.name}'s Release was under way when the page reloaded: check whether {they} still {holds|hold} {their} ${step.itemName}.`); return "ask"; }
    if (!stepGate(now === "flat" ? "flat" : "release", id)) return "stopped";
    if (now === "flat") {
      await record({ flatStarted: true });
      const roll = await watched(async () => { const r = await new Roll("1d20").evaluate(); await r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `Flat check, DC ${step.flat} (grabbed, a manipulate action)` }); return r; });
      await record({ flat: { dc: step.flat, total: roll.total, ok: roll.total >= step.flat } });
      if (roll.total < step.flat) await addNote(combat, id, `{Their} Release failed {their} DC ${step.flat} flat check (${roll.total}): {they} {is|are} grabbed, and still {holds|hold} {their} ${step.itemName}.`);
      continue;
    }
    await record({ started: true });
    const h = heldOf(actor, step), item = h ? actor.items.get(h.itemId) : null;
    if (!item) { await save(combat, id, { log: { [i]: { dropped: true, posted: { message: null } } }, note: joinNote(combat, id, `${tok.name} no longer holds {their} ${step.itemName}.`) }); return "next"; }
    await watched(() => actor.changeCarryType(item, { carryType: "dropped", handsHeld: 0 }));
    const message = await watched(() => ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), content: `<p><strong>Release</strong> <span class="action-glyph">F</span>: drops ${pro("{their}", P(tok, combat))} ${foundry.utils.escapeHTML(item.name)}.</p>` }));
    await record({ dropped: true, posted: { message: message?.id ?? null } });
    return "next";
  }
  return "ask";
}
/** Stand or Drop Prone: PF2e's own action (`StandActionVariant`, `DropProneActionVariant` in PF2e 8.7.0), which posts its card and then removes or adds
    Prone, with no dialog. Never sent twice: one begun before a reload counts as done if the monster is already as the step leaves it, and the GM looks
    otherwise; one not begun with the monster already like that posts nothing. Afterwards the look-before baseline takes in what the action itself changed
    (`absorbOwn`: Prone and the Off-Guard it brings), so it doesn't re-plan for its own doing, while anything a reaction added still counts. The party's
    reactions these move actions can trigger at the end of the action (Reactive Strike and the like, Rules ID 446) are asked after it by `stayGate`. */
const PRONE_SET = ["prone", "off-guard"];
async function runPosture(combat, id, i, kind, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {}, actor = tok.actor, wantProne = POSTURES[kind];
  const already = () => !!actor.hasCondition?.("prone") === wantProne, words = kind === "stand" ? "Stand" : "Drop Prone";
  /* the step's record and the baseline go in one save, so a reload can't leave the step done with the old conditions */
  const finish = async (rec, before) => { const seen = request(combat, id).seen, change = { log: { [i]: rec } };
    if (seen?.me) change.seen = { me: { conditions: absorbOwn(seen.me.conditions ?? [], before, situationOf({ me: { conditions: conditionWords(actor) } }).me.conditions, PRONE_SET) } };
    await save(combat, id, change); };
  const now = nextPosture(get(), already());
  if (now === "next") return "next";
  if (now === "already") { await finish({ changed: { message: null } }, request(combat, id).seen?.me?.conditions ?? []); return "next"; }
  if (now === "ask") { await addNote(combat, id, `${tok.name} started to ${words} and is ${wantProne ? "not" : "still"} prone.`); return "ask"; }
  if (!stepGate(kind, id)) return "stopped";
  const before = situationOf({ me: { conditions: conditionWords(actor) } }).me.conditions;
  await record({ started: true });
  const out = await watched(() => game.pf2e.actions.get(kind).use({ actors: [actor] }));
  for (let t = 0; t < 2000 && !already(); t += 100) await new Promise(res => setTimeout(res, 100));   /* PF2e awaits its toggle, but give the update a moment */
  if (!already()) { await addNote(combat, id, `${tok.name} used ${words} but is ${wantProne ? "not" : "still"} prone.`); return "ask"; }
  if (!wantProne) await dropOwnCover(tok, true);   /* the greater cover against ranged attacks a prone Take Cover gave lasts only while prone (Visioner removes its own) */
  await finish({ changed: { message: out?.[0]?.message?.id ?? null } }, before);
  return "next";
}
/* ---------- Take Cover ---------- */
/* Rhea, 2026-11-07: rule B for when it's allowed (prone, a wall or thick trunk next to it, or standard cover from a creature it sees), and Visioner's own
   per-creature cover for what it does, because that is how the rules work: standard cover from someone becomes greater, anything less becomes standard.
   PF2e's own "Effect: Cover" gives one bonus against everyone, takes the higher of it and Visioner's wall cover rather than adding (tested: AC 15 behind a
   thick trunk was 17 with it at standard), and never ends by itself. Visioner's public setCover with its takeCover option is what its own Take Cover
   calls. Ending it, and its prone effect, aren't in its API, so those come from its own files; if an update moves them the module falls back: the GM
   clicks Visioner's "Take Cover Should End" card, and a prone monster gets PF2e's effect. With Visioner off, PF2e's effect is used throughout. */
const SEES = ["observed", "concealed"], STANDARD = ["standard", "greater"];
const COVER_EFFECT = "Compendium.pf2e.other-effects.I9lfZUiCwMiGogVi", COVER_BONUS = { standard: 2, greater: 4, "greater-prone": 4 };
const visionerApi = () => game.modules.get(VISIONER)?.active ? game.modules.get(VISIONER).api ?? null : null;
const coverOf = (vis, observer, target) => { try { return vis.getAutoCoverState(observer.id, target.id) ?? "none"; } catch { return "none"; } };
/* the same address Foundry loaded Visioner's own files from, so the import gets its very copies (their state is shared), with any route prefix */
async function visionerFile(name) { if (!visionerApi()) return null; try { return await import(foundry.utils.getRoute(`modules/${VISIONER}/scripts/${name}`)); } catch (e) { console.warn(`${ID} | Visioner's ${name}`, e); return null; } }
const TAKE_COVER_SOURCES = ["take_cover_action"];
/** The PF2e cover effects this module added, flagged with their level; `proneOnly` picks the greater-prone kind, which counts only while prone. */
const ownCover = (tok, proneOnly = false) => (tok.actor?.itemTypes?.effect ?? []).filter(e => { const l = e.getFlag?.(ID, "takeCover"); return l && (!proneOnly || l === "greater-prone"); });
async function dropOwnCover(tok, proneOnly = false) { const ids = ownCover(tok, proneOnly).map(e => e.id); if (ids.length) await tok.actor.deleteEmbeddedDocuments("Item", ids); }
/** Whether it is Taking Cover now: Visioner's record of a Take Cover against anyone (as Visioner's own check reads it, a pending end included), Visioner's
    prone effect, or the PF2e effect this module adds. */
function takingCover(tok) {
  const flags = tok.flags?.[VISIONER] ?? {};
  if (Object.entries(flags).some(([k, f]) => k.startsWith("avs-override-from-") && (f?.coverOnly === true || TAKE_COVER_SOURCES.includes(f?.coverOverrideSource) || (TAKE_COVER_SOURCES.includes(f?.source) && f?.expectedCover)))) return true;
  const prone = !!tok.actor?.hasCondition?.("prone");   /* the prone-only kind gives nothing once it stands (Visioner removes its own then) */
  return (tok.actor?.itemTypes?.effect ?? []).some(e => e.flags?.[VISIONER]?.takeCoverProneRangedOnly === true) || ownCover(tok).some(e => prone || e.getFlag(ID, "takeCover") !== "greater-prone");
}
/** nearCover(square, size) for checkPlan: the scene's walls a creature could take cover behind, as segments in squares: the walls Visioner gives cover
    from (CoverDetector, 8.14.17: one that blocks sight, or one set to give standard or greater cover). An open door doesn't count; neither does a wall set
    to give lesser cover or none, or no cover at all (Survey Sheet's thin trunks: Rhea's rule, under 3 ft across is lesser cover, too thin to hide behind).
    Known gap: an invisible wall round a map's edge blocks sight, so it counts too. */
function coverSegs(scene, lv = null) {
  const px = scene.grid.size, d = scene.dimensions, NONE = 0, open = CONST.WALL_DOOR_STATES?.OPEN ?? 1;
  return wallsOn(scene, lv).filter(w => { const f = w.flags?.[VISIONER] ?? {}; if (w.door && w.ds === open) return false;
      return STANDARD.includes(f.coverOverride) || (w.sight !== NONE && !["lesser", "none"].includes(f.coverOverride) && f.provideCover !== false); })
    .map(w => [(w.c[0] - d.sceneX) / px, (w.c[1] - d.sceneY) / px, (w.c[2] - d.sceneX) / px, (w.c[3] - d.sceneY) / px]);
}
function nearCoverFor(scene, lv = null) {
  let segs = null;
  return (square, size = 1) => { segs ??= coverSegs(scene, lv); return !!square && featureNear(square, size, segs); };
}
/** For the packet's ground map: the squares holding a wall Take Cover can use (a thick trunk, a solid wall), as takeCoverAt(x, y). A segment counts for a
    square it passes through the inside of (sampled every tenth of a square, within its middle 70%, the same margin as the map's own blocking), so a trunk ring marks the square it stands in. */
function takeCoverSquares(scene, lv = null) {
  const at = new Set();
  for (const [x1, y1, x2, y2] of coverSegs(scene, lv)) { const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 10));
    for (let k = 0; k <= n; k++) { const x = x1 + (x2 - x1) * k / n, y = y1 + (y2 - y1) * k / n, fx = x - Math.floor(x), fy = y - Math.floor(y); if (fx > NEAR_MARGIN && fx < 1 - NEAR_MARGIN && fy > NEAR_MARGIN && fy < 1 - NEAR_MARGIN) at.add(`${Math.floor(x)},${Math.floor(y)}`); } }
  return (x, y) => at.has(`${x},${y}`);
}
/** PF2e's own "Effect: Cover" with its level already chosen, so its prompt doesn't open where nobody can click it (a rule's `selection` skips it). */
async function addCoverEffect(actor, level) {
  const src = (await fromUuid(COVER_EFFECT))?.toObject(); if (!src) throw new Error("PF2e's Effect: Cover isn't in its compendium.");
  const choice = src.system.rules.find(r => r.key === "ChoiceSet"); if (!choice) throw new Error("PF2e's Effect: Cover has no choice to set.");
  delete src._id; choice.selection = { bonus: COVER_BONUS[level], level }; foundry.utils.setProperty(src, `flags.${ID}.takeCover`, level);
  await actor.createEmbeddedDocuments("Item", [src]);
}
/** The creatures Take Cover counts against: every creature on the map that isn't its ally, whether it knows of them or not (cover is where it is), except
    tokens the GM has hidden: Visioner keeps no Take Cover record for those, so their cover would never end (Visioner skips them in its own Take Cover). */
const coverSubjects = (scene, tok) => scene.tokens.contents.filter(t => t.id !== tok.id && !t.hidden && t.object && isLead(t) && t.actor?.isOfType?.("creature") && !t.actor.isAllyOf?.(tok.actor) && floorsMeet(tok, t));
async function takeCover(combat, tok) {
  const actor = tok.actor, prone = !!actor.hasCondition?.("prone"), vis = visionerApi();
  const out = await game.pf2e.actions.get("take-cover").use({ actors: [actor], effect: false });   /* its card, without PF2e's effect */
  const message = out?.[0]?.message?.id ?? null;
  if (!vis) { const level = prone ? "greater-prone" : "standard"; await addCoverEffect(actor, level); return { message, by: "pf2e", level }; }
  const levels = {}; let proneRanged = false, failed = 0;
  const subjects = coverSubjects(sceneOf(combat), tok);
  for (const t of subjects) {
    const level = coverAfterTaking(coverOf(vis, t, tok), prone);
    if (level === "prone-ranged") { proneRanged = true; continue; }
    if (await vis.setCover(t.id, tok.id, level, { takeCover: true, skipEphemeralUpdate: false })) levels[t.id] = level; else failed++;
  }
  if (prone && !subjects.length) proneRanged = true;
  let pf2e = false;
  if (proneRanged) { const batch = await visionerFile("cover/batch.js"); if (batch?.applyTakeCoverProneRangedOnlyEffect) await batch.applyTakeCoverProneRangedOnlyEffect(tok.object); else { await addCoverEffect(actor, "greater-prone"); pf2e = true; } }
  return { message, by: "visioner", levels, proneRanged, ...(pf2e ? { pf2eProne: true } : {}), ...(failed ? { failed } : {}), ...(!subjects.length && !prone ? { nobody: true } : {}) };
}
/** Take Cover. Never sent twice: one begun before a reload goes to the GM. Afterwards it checks the cover took (Visioner's setCover reports a failure
    only by returning false); with nobody on the map to take cover from there is nothing to check. */
/* ---------- Interact and Delay (0.12.0) ---------- */
/** An Interact that opens a closed door (0.47.1, F1): the module opens it (a door that has since been locked, or is gone, is left to the GM), posts a line, and
    the turn is asked again ("opened"). Done once: the record says so. */
async function openDoor(combat, id, i, step, tok, record, get) {
  if (get().opened) return "opened";
  if (get().started) return "ask";
  await record({ started: true });
  const w = sceneOf(combat).walls.get(step.wallId);
  if (!w || w.ds !== CONST.WALL_DOOR_STATES.CLOSED) { await addNote(combat, id, `The door at [${step.door.join(", ")}] ${!w ? "is gone" : w.ds === CONST.WALL_DOOR_STATES.LOCKED ? "is locked now" : "is open already"}: play what ${tok.name} does instead.`); return "ask"; }
  await w.update({ ds: CONST.WALL_DOOR_STATES.OPEN });
  try { await ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), content: `<p>${esc(pro(`${tok.name} opens the door.`, P(tok, combat)))}</p>` }); } catch (e) { console.warn(`${ID} | door`, e); }
  await record({ opened: true, posted: true });
  return "opened";
}
/** Whether a Strike is nonlethal, by its attack's or its weapon's trait. */
const isNonlethal = strike => [...(strike?.item?.system?.traits?.value ?? []), ...(strike?.traits ?? []).map(t => t.name)].includes("nonlethal");
/** What a shot leaves of its weapon's load, for the same write as the attack's record: every reload Interact is owed again. */
function unload(combat, tok, x) { const n = reloadOf(tok.actor, combat, tok, x).reload; return n ? { [`loaded.${tok.id}.${x.id}`]: n } : {}; }
/** An Interact that reloads a weapon (0.75.0): one fewer owed, and a line in the chat. In one write with the record, so a reload of the page can't load it twice. */
async function reloadWeapon(combat, id, i, step, tok, get) {
  if (get().reloaded) return "next";
  const owed = Number(turns(combat).loaded?.[tok.id]?.[step.reload]) || 0;
  await save(combat, id, { log: { [i]: { reloaded: true } } }, { [`loaded.${tok.id}.${step.reload}`]: Math.max(0, owed - 1) });
  await sayToAll(tok, `${moverName(tok)} ${owed > 1 ? "starts to reload" : "reloads"} ${pro("{their}", P(tok, combat))} ${step.itemName}.`, { shows: true }).catch(e => console.warn(`${ID} | reload`, e));
  return "next";
}
/** Interact: the module can't know what a monster does with its hands, so it posts a card saying what (the thinker's words, labels only) and the GM
    applies it, as for an ability the module can't run. Grabbed: a DC 5 flat check first; a failure spends the action on nothing (Rules: Grabbed). */
async function runInteract(combat, id, i, step, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {};
  for (let guard = 0; guard < 4; guard++) {
    const rec = get();
    /* a door the module opens (0.47.1, F1); grabbed, it first passes the flat check (review 1) and a failed one asks again, the door still shut */
    if (step.door && step.wallId && (!step.flat || rec.flat?.ok)) return openDoor(combat, id, i, step, tok, record, get);
    if (step.reload && (!step.flat || rec.flat?.ok)) return reloadWeapon(combat, id, i, step, tok, get);
    const now = nextInteract(rec, { flat: step.flat ?? 0 });
    if (now === "next" && step.door && step.wallId) return "stuck";
    if (now === "next" || now === "gm" || now === "ask") return now;
    if (!stepGate(now, id)) return "stopped";
    const pending = openBox(tok.id);
    try {
      if (now === "flat") {
        await record({ flatStarted: true });
        const roll = await watched(async () => { const r = await new Roll("1d20").evaluate(); await r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `Flat check, DC ${step.flat} (grabbed, a manipulate action)` }); return r; });
        await record({ flat: { dc: step.flat, total: roll.total, ok: roll.total >= step.flat } });
        if (roll.total < step.flat) await addNote(combat, id, `{Their} Interact failed {their} DC ${step.flat} flat check (${roll.total}): {they} {is|are} grabbed. The action is spent.`);
      } else if (now === "post") {
        stopAiming(); await record({ started: true });
        /* the thinker writes labels; the card is read by people, so labels become token names (only names the fight already shows in its tracker) */
        /* as players may read them (0.33.1, review): a hidden creature is "someone", a name kept from players "a creature" */
        const what = foundry.utils.escapeHTML(playerNamer(combat).named(String(step.what ?? "")));
        const message = await watched(() => ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), content: `<p><strong>Interact</strong> <span class="action-glyph">1</span>: ${what}</p>` }));
        /* the record and the GM's instruction in one save, so a reload can't keep one without the other */
        const named = namer(turns(combat).labels ?? {}, Object.fromEntries((sceneOf(combat)?.tokens.contents ?? []).map(t => [t.id, t.name]))).named(String(step.what ?? "").trim());   /* her card names everyone */
        await save(combat, id, { log: { [i]: { posted: { message: message?.id ?? null } } } }, owe(combat, id, i, { s: "rule", d: "interact", it: "Interact", by: tok, m: message?.id, h: true, w: `${tok.name}'s Interact${named ? `: ${named.replace(/[.\s]+$/, "")}` : ""}. Carry it out: the module only posted its card.` }));
      }
    } finally { closeBox(pending); }
  }
  return "ask";
}
/** Delay: the turn ends now, as usual (start- and end-of-turn effects happen at once, as the rules say), then the monster's initiative moves to the named
    creature's with a tie-break that puts it right after, so its next turn comes when that creature's ends. The runner keeps the current turn through
    the initiative change (`keepTurn`). If its place can't be moved the turn has still ended, and the note says so. */
async function runDelay(combat, id, i, step, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), rec = request(combat, id).log?.[i] ?? {};
  if (rec.moved) return "delayed";
  if (rec.ended) return "ask";   /* the turn ended but the move wasn't recorded: a reload between the two; the GM checks the tracker */
  const me = combat.combatants.find(c => tidOf(c) === tok.id), afterId = tokenIdOf(combat, request(combat, id), step.after), other = afterId ? combat.combatants.find(c => tidOf(c) === afterId) : null;
  /* nothing has happened yet in these refusals, so the turn stops for the GM with the reason (not "ask", whose words say the turn should have ended) */
  if (!me || !other || other.initiative == null || other.isDefeated) { await addNote(combat, id, `${step.after} isn't in the fight any more${other?.isDefeated ? " (defeated)" : ""}, so it can't delay until after its turn. Play the turn yourself.`); return "stopped"; }
  const order = combat.turns, mineAt = order.findIndex(c => c.id === me.id), otherAt = order.findIndex(c => c.id === other.id);
  if (!(otherAt > mineAt)) { await addNote(combat, id, `${step.after}'s turn this round has passed, so delaying until after it would only lose this turn. Play the turn yourself.`); return "stopped"; }
  if (!stepGate("delay", id)) return "stopped";
  if (combat.combatant?.id !== me.id) { await addNote(combat, id, "It isn't this monster's turn any more. Play the turn yourself."); return "stopped"; }
  /* Rules: start- and end-of-turn effects happen when it Delays, and not again when it comes back. PF2e does the same: it runs a creature's turn start
     and turn end once a round (the combatant's `roundOfLastTurn` and `roundOfLastTurnEnd` flags), so the returned turn fires neither (seen live
     2026-11-10 with persistent damage on the monster). Until 0.23.0 a note here told the GM to undo a second application that never comes. */
  /* right after `other` among ties: a priority just above its own (lower goes first) */
  const priority = (other.overridePriority?.(other.initiative) ?? other.actor?.initiative?.tiebreakPriority ?? 3) + 0.5;
  await record({ ended: true, after: { id: other.id, initiative: other.initiative, priority } });
  await combat.nextTurn();
  const nextId = combat.combatant?.id ?? null;   /* whose turn it is now: the pointer must still name them after the re-sort */
  await combat.setMultipleInitiatives([{ id: me.id, value: other.initiative, statistic: me.actor?.system?.initiative?.statistic ?? "perception", overridePriority: priority }]);
  /* seen live (0.12.0 test build): the server's turn number stayed where nextTurn put it, which after the re-sort named the monster again (core keeps
     the current creature in each page's copy only, and PF2e's own fix sends nothing when the copy already agrees), so save the pointer ourselves */
  const keep = combat.turns.findIndex(c => c.id === nextId);
  if (nextId && keep >= 0) await combat.update({ turn: keep }, { diff: false, turnEvents: false });
  /* PF2e HUD's tracker marks a delayed creature with its own flag (its hourglass button sets it, and a second press brings the creature back right after
     the current one): the module sets the same flag so the tracker shows the monster delayed, and clears it when its turn comes back (onTurnChange) */
  if (game.modules.get(HUD)?.active) await me.setFlag(HUD, "delayed", true).catch(e => console.warn(`${ID} | HUD delayed flag`, e));
  await record({ moved: true, turn: keep });
  return "delayed";
}
async function runTakeCover(combat, id, i, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {};
  const now = nextCover(get(), takingCover(tok));
  if (now === "next") return "next";
  if (now === "already") { await record({ covered: { already: true } }); return "next"; }
  if (now === "ask") { await addNote(combat, id, `${tok.name} started to Take Cover before the page reloaded, so {their} cover may not have reached every creature${takingCover(tok) ? "" : " ({they} {isn't|aren't} Taking Cover now)"}.`); return "ask"; }
  if (!stepGate("take-cover", id)) return "stopped";
  if (!(await ensureScene(combat, tok) && tok.object)) throw new Error(cantOpen());
  await record({ started: true });
  const got = await watched(() => takeCover(combat, tok));
  if (got.failed || (!got.nobody && !takingCover(tok))) { await save(combat, id, { log: { [i]: { tried: got } }, note: joinNote(combat, id, `${tok.name} used Take Cover, but ${got.failed ? `Visioner didn't set {their} cover against ${got.failed === 1 ? "one creature" : `${got.failed} creatures`}` : "{they} {isn't|aren't} Taking Cover"}.`) }); return "ask"; }
  await record({ covered: got });
  return "next";
}
const pendingCoverCard = tok => game.messages.contents.filter(m => { const f = m.flags?.[VISIONER]?.takeCoverExpiration; return f?.tokenId === tok.id && f.status === "pending"; }).at(-1) ?? null;
/** End a Take Cover its own attack or move just ended (the rules: until it moves from its space or makes an attack). Visioner posts its own "Take Cover
    Should End" card for that moment; this waits briefly for it and accepts it, so the card reads as done, or ends it directly if no card comes. Returns a
    note for the GM when it couldn't. */
async function endTakeCover(tok, reason) {
  await dropOwnCover(tok);   /* first: a greater-prone one left after a Stand doesn't count as Taking Cover, but is still there */
  if (!takingCover(tok)) return null;
  const did = reason === "attack" ? "attacked" : "moved";
  const svc = await visionerFile("chat/services/take-cover-expiration-service.js");
  if (!svc?.expireTakeCoverForToken || !svc?.acceptTakeCoverExpirationMessage) return `${tok.name} ${did}, which ends {their} Take Cover: remove it in Visioner (Remove Take Cover on its card, if one came).`;
  let card = null; for (let t = 0; t < 1500 && !(card = pendingCoverCard(tok)); t += 100) await new Promise(res => setTimeout(res, 100));
  if (card) await svc.acceptTakeCoverExpirationMessage(card); else await svc.expireTakeCoverForToken(tok.object, reason);
  /* another GM's browser can post a second card for the same move; left pending, a later click would end a newer Take Cover */
  for (let left = pendingCoverCard(tok), n = 0; left && n < 5; left = pendingCoverCard(tok), n++) if (!(await svc.acceptTakeCoverExpirationMessage(left))) break;   /* capped (0.39.10): a card Visioner says it took but leaves pending can't spin the turn */
  return takingCover(tok) ? `${tok.name}'s Take Cover should have ended ({they} ${did}), and it hasn't: check Visioner's card.` : null;
}
/** After a step: if this request's steps from `from` to `upto` ended its Take Cover, end it, and keep any note for the GM. `coverSettled` (saved with `pos`,
    and with the note) marks the steps already settled, so a Take Cover the GM gives it between steps isn't ended for an earlier Strike, and a reload doesn't
    add the note twice. Run like a stage: a time limit, and a window it opens is closed. */
async function settleCover(combat, id, upto, tok, from = request(combat, id)?.coverSettled ?? 0) {
  const r = request(combat, id); if (!r?.steps || !endsCover(r.steps, r.log, upto, from) || !(takingCover(tok) || ownCover(tok).length)) return;
  let last = null; for (let k = upto - 1; k >= 0 && !last; k--) if (r.steps[k]?.do === "strike" || (["ability", "spell"].includes(r.steps[k]?.do) && r.steps[k].attack) || isMove(r.steps[k]) || r.steps[k]?.do === "climb") last = r.steps[k];   /* a Climb leaves its space too (0.33.1, review) */
  let note; try { note = await watched(() => endTakeCover(tok, isMove(last) || last?.do === "climb" ? "movement" : "attack")); } catch (e) { console.error(`${ID} | take cover`, e); note = `I couldn't end ${tok.name}'s Take Cover (${e.message}): check Visioner's card.`; }
  /* once a turn (0.39.9; Rhea, 2026-11-18, after two shots showed it twice): a turn's note that already warns about this Take Cover gets no second warning */
  const had = request(combat, id).note ?? "", told = note && [`${tok.name}'s Take Cover`, `end ${tok.name}'s Take Cover`, `${tok.name} attacked, which ends`, `${tok.name} moved, which ends`].some(w => had.includes(w));
  await save(combat, id, { coverSettled: upto, ...(note && !told ? { note: [had, note].filter(Boolean).join(" ") } : {}) });
}
/* ---------- abilities ---------- */
/* Rhea, 2026-11-07: the Strike follow-ups (Grab, Knockdown, Push, Pull, and their Improved free-action forms) run for real: PF2e's own Grapple, Trip, Shove or
   Reposition rolls the Athletics check against the target's DC with no dialog, and with no multiple attack penalty passed, as the rules say; PF2e applies
   nothing, so the module applies Grabbed, Restrained or Prone and a critical Trip's 1d6, and leaves moving a pushed or pulled creature, and a target's
   choice on a critical failure, to the GM. Any other ability goes through PF2e's own use (its card, a frequency use, a self-effect button) and the GM applies
   it from the card: the turn waits for Next step. Grab can also keep hold of a creature it has grabbed or restrained: its card, nothing to roll. */
const DEGREE = { criticalFailure: 0, failure: 1, success: 2, criticalSuccess: 3 };
const HARM_SAYS = new Set(["glimpse-of-redemption", "weight-of-guilt"]);   /* their own line after the damage says who, what was chosen and what it did (0.69.0, Fable's review) */
const joinNote = (combat, id, words) => [request(combat, id).note, words].filter(Boolean).join("\n");   /* a line each on her card (0.69.0) */
const addNote = (combat, id, words) => save(combat, id, { note: joinNote(combat, id, words) });
/* ---------- what is left for the GM (0.72.0, owed.mjs; docs/features/hand-overs.md) ----------
   A thing she has to do in Foundry herself is a record under `turns.owed`, never only a sentence in the note: it stays on her card until it is seen to
   happen or she closes it. Made in the step's own write, under a key a reload makes again, so nothing is owed twice. */
/** The change that makes records for a step: spread into `saveTurns`, or given to `save` as its fourth argument. specs: one or several (`owedRec`). */
const owe = (combat, id, i, specs) => { try { return oweChange(turns(combat).owed, id, i, [typeof specs === "function" ? specs() : specs].flat().filter(Boolean).map(x => ({ ...x, by: x.by ?? sceneOf(combat)?.tokens.get(turns(combat).requests?.[id]?.tokenId), ...(x.w ? { w: voiced(combat, turns(combat).requests?.[id]?.tokenId, x.w) } : {}) })), Date.now()); } catch (e) { console.error(`${ID} | left for the GM`, e); return {}; } };
/** The same where nothing else is written at that moment. */
const addOwed = (combat, id, i, specs) => save(combat, id, {}, owe(combat, id, i, specs));
/** A thing left to her in words of its own. to: the creature it is about, if one. */
const leave = (combat, id, i, words, to = null, more = {}) => addOwed(combat, id, i, { s: "rule", w: words, to, ...more });
/** Damage rolled and, with automatic damage off, left to her: a record beside the damage card in the same write. share: what the roll counts for against
    this creature (2 for a spell attack's critical hit, a half after a save). */
const oweDamage = (combat, id, i, step, tok, target, message, { share = 1, splash = false, how = "" } = {}) => applySetting() || !message || !target ? {} : owe(combat, id, i, { s: "dmg", it: step.itemName, to: target, by: tok, m: message.id, n: Math.floor(message.rolls?.[0]?.total ?? 0), ...(share !== 1 ? { sh: { [target.id]: share } } : {}), splash, how });
const blockHow = target => `${target.name} used Shield Block: use the card's Shield Block button.`;
/** How to apply a creature's damage, on the line that asks for it, so it lasts as long as the line does; with no such line, a note. */
async function sayHow(combat, id, i, target, words) {
  const [key, rec] = Object.entries(turns(combat).owed ?? {}).find(([, x]) => x?.r === id && x.i === i && x.s === "dmg" && openFor(x).includes(target.id)) ?? [];
  if (!rec) return addNote(combat, id, words); const was = rec.hw?.[target.id]; if (was?.includes(words)) return;
  await saveTurns(combat, { [`owed.${key}.hw.${target.id}`]: [was, words].filter(Boolean).join(" ") });
}
/** A bomb's splash is put on others from the same card, so damage on somebody else is no mistake there. */
const strikeSplashes = strike => !!strike?.item && (!!strike.item.system?.splashDamage?.value || [...(strike.item.system?.traits?.value ?? [])].some(t => /^splash/.test(t)));
/** The origin PF2e puts on a card, for a roll the module makes itself and leaves to her to apply: the damage-taken card then names its source. */
const originOf = item => !applySetting() && item?.uuid ? { flags: { pf2e: { origin: { uuid: item.uuid, type: item.type, sourceId: item.sourceId ?? null } } } } : {};
async function runAbility(combat, id, i, step, tok, target) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {}, actor = tok.actor;
  const ab = abilityList(actor).find(a => a.id === step.item); if (!ab && !(step.mode === "drink" && get().started)) throw new Error(`${tok.name} has no ${step.itemName} now.`);
  for (let guard = 0; guard < 10; guard++) {
    const now = nextAbility(get(), { mode: step.mode, flat: step.flat ?? 0, apply: applySetting(), selfCheck: !!step.selfCheck });
    if (now === "next" || now === "gm" || now === "ask") return now;
    if (!stepGate(now, id)) return "stopped";
    if (!["effects", "apply", "selfcheck", "medicine", "medheal", "immune", "drink", "selfheal"].includes(now) && !(await ensureScene(combat, tok) && tok.object && (!target || target.object))) throw new Error(cantOpen());   /* conditions and applying need no canvas */
    const pending = openBox(tok.id);
    try {
      if (now === "roll") {
        /* 0.49.0: Retch (the Conditions Manager rolls Fortitude against its remembered DC and lowers sickened) or Escape (PF2e's own action at the holder) */
        const cm = cmApi(); if (!cm) { await addNote(combat, id, `${step.itemName} needs Angel's Conditions Manager, which is off.`); return "gm"; }
        if (target) aimAt(target); else stopAiming();
        await record({ started: true });
        pending.handOver = step.mode;
        if (step.mode === "retch") {
          const card = waitFor(pending, "saving-throw"); await watched(() => cm.retch(actor, "sickened", { skipDialog: true })); const m = await card;
          await record({ rolled: { message: m?.id ?? null, degree: DEGREE[m?.flags?.pf2e?.context?.outcome] ?? null } });
        } else {
          const res = await watched(() => game.pf2e.actions.get("escape").use({ actors: [actor], target: target?.object, multipleAttackPenalty: step.variant ?? 0, event: clickWith("showCheckDialogs") }));
          const got = (Array.isArray(res) ? res : []).find(x => x?.outcome in DEGREE); if (!got) return "ask";
          await record({ rolled: { message: got.message?.id ?? null, degree: DEGREE[got.outcome] } });
        }
      } else if (now === "medicine") {
        /* 0.65.0 (the Darkmoon Vale game, item 4): the healer's own Medicine, at the DC the step chose, never the selected token's */
        const stat = actor.skills?.medicine; if (!stat) { await leave(combat, id, i, `${tok.name} has no Medicine to roll: use Battle Medicine on ${target?.name ?? "its target"} from ${tok.name}'s sheet.`, target, { by: tok, h: true }); await record({ started: true, rolled: { degree: null } }); return "gm"; }
        if (target?.object) aimAt(target); else stopAiming();   /* this stage skips the canvas check (review 10) */
        await record({ started: true });
        const rolled = await watched(async () => { const c = waitFor(pending, "skill-check"); const roll = await stat.roll({ dc: { value: step.dc }, skipDialog: true, traits: ["healing", "manipulate"], extraRollOptions: ["action:treat-wounds", "action:battle-medicine"], label: `${step.itemName} on ${target?.name ?? "a friend"}` }); return { roll, message: await c }; });
        const degree = rolled.roll?.degreeOfSuccess ?? rolled.message?.rolls?.[0]?.degreeOfSuccess ?? null;
        await record({ rolled: { degree, dc: step.dc, total: rolled.roll?.total ?? null, message: rolled.message?.id ?? null } });
        if (degree == null) await leave(combat, id, i, `I couldn't read ${step.itemName}'s Medicine check: heal ${target?.name ?? "the target"} by its result, and put Battle Medicine Immunity on.`, target, { by: tok, m: rolled.message?.id, h: true });
      } else if (now === "medheal") {
        const res = medicineResult(get().rolled.degree, step.bonus ?? 0), on = target ?? tok; await record({ healStarted: true });
        if (!res.heal && !res.hurt) { await record({ healed: true }); continue; }
        const roll = await new (CONFIG.Dice.rolls.find(r => r.name === "DamageRoll") ?? Roll)(res.heal ? `(${res.heal})[healing]` : `(${res.hurt})[untyped]`).evaluate();
        const card = await watched(() => roll.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `${esc(step.itemName)}: ${res.heal ? "healing" : "a critical failure's damage"} for ${esc(on.name)}`, ...originOf(ab?.item) }));
        const amount = Math.max(0, Math.floor(roll.total));
        if (!applySetting()) { await save(combat, id, { log: { [i]: { healed: "gm", amount, ...(res.hurt ? { hurt: true } : {}), card: card?.id ?? null } } }, owe(combat, id, i, { s: res.heal ? "heal" : "dmg", it: step.itemName, to: on, by: tok, m: card?.id, n: amount, h: true })); continue; }
        const was = hpNow(on), dying = !!on.actor?.hasCondition?.("dying");
        await watched(() => on.actor.applyDamage({ damage: res.heal ? -amount : roll, token: on, item: ab?.item ?? null }));
        await record({ healed: true, amount, ...(res.hurt ? { hurt: true } : {}), hp: [was, hpNow(on)], card: card?.id ?? null });
        if (on.id === tok.id && request(combat, id).seen) await saveTurns(combat, { [`requests.${id}.seen.me.hp`]: hpNow(tok) });   /* its own HP change isn't news (review 7) */
        if (dying && res.heal) await addNote(combat, id, `${on.name} was dying: check Dying and Wounded now that ${on.name} is back above 0 HP.`);
      } else if (now === "immune") {
        /* the immunity, whatever the roll (the feat: "The target is then immune to your Battle Medicine for 1 day"), with this healer as its origin */
        const on = (target ?? tok).actor; await record({ immuneStarted: true });
        const src = await fromUuid(BM_IMMUNE).catch(() => null);
        if (src && on && !bmImmune(on, actor)) { const data = src.toObject(); data.system.context = { origin: { actor: actor.uuid, token: tok.document?.uuid ?? tok.uuid ?? null, item: ab?.item?.uuid ?? null }, target: null, roll: null };
          await watched(() => on.createEmbeddedDocuments("Item", [data])); }
        else if (!src) await addOwed(combat, id, i, { s: "effect", it: step.itemName, w: "Battle Medicine Immunity", to: target ?? tok, by: tok, on: [BM_IMMUNE, "effect-battle-medicine-immunity", "battle-medicine-immunity"] });
        await record({ immune: true });
      } else if (now === "selfheal") {
        /* 0.65.0: the ability's own healing, rolled and applied to itself (No Retreat's 2d6 went to another creature when applied from the card) */
        await record({ healStarted: true });
        const roll = await new (CONFIG.Dice.rolls.find(r => r.name === "DamageRoll") ?? Roll)(`(${step.formula})[healing]`, actor.getRollData?.() ?? {}).evaluate();
        const card = await watched(() => roll.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `${esc(step.itemName)}: ${esc(pro("{they} {regains|regain} Hit Points", P(tok, combat)))}`, ...originOf(ab?.item) }));
        const amount = Math.max(0, Math.floor(roll.total));
        if (!applySetting()) { await save(combat, id, { log: { [i]: { healed: "gm", amount, card: card?.id ?? null } } }, owe(combat, id, i, { s: "heal", it: step.itemName, to: tok, by: tok, m: card?.id, n: amount, h: true })); continue; }
        const was = hpNow(tok); await watched(() => actor.applyDamage({ damage: -amount, token: tok, item: ab.item ?? null }));
        await record({ healed: true, amount, hp: [was, hpNow(tok)], card: card?.id ?? null });
        if (request(combat, id).seen) await saveTurns(combat, { [`requests.${id}.seen.me.hp`]: hpNow(tok) });
      } else if (now === "drink") {
        /* 0.65.0 (the Darkmoon Vale game, item 4: "It's using the healing potion, but it's not popping up the healing"): used up and rolled here, as
           PF2e's own consume() does, but for the creature it is fed to */
        const item = ab?.item, on = target ?? tok; if (!item) throw new Error(`${tok.name} has no ${step.itemName} now.`);
        await record({ started: true });
        const { formula, type, kind } = item.system.damage;
        const roll = await new (CONFIG.Dice.rolls.find(r => r.name === "DamageRoll") ?? Roll)(`(${formula})[${type},${kind}]`, item.getRollData?.() ?? {}).evaluate();
        const card = await watched(() => roll.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `${esc(item.name)}: ${on === tok ? pro("{they} {drinks|drink} it", P(tok, combat)) : `fed to ${esc(on.name)}`}${step.draws ? " (drawn first)" : ""}`, flags: { pf2e: { origin: { uuid: item.uuid, type: "consumable", sourceId: item.sourceId ?? null } } } }));
        const u = item.system.uses ?? {}, q = Number(item.quantity ?? item.system.quantity) || 1;
        if (u.autoDestroy !== false && (u.value ?? 1) <= 1) { const left = Math.max(q - 1, 0); await watched(() => left <= 0 ? item.delete() : item.update({ "system.quantity": left, "system.uses.value": u.max ?? 1 })); }
        else await watched(() => item.update({ "system.uses.value": Math.max((u.value ?? 1) - 1, 0) }));
        const amount = Math.max(0, Math.floor(roll.total));
        await save(combat, id, { log: { [i]: { rolled: { message: card?.id ?? null }, amount } } }, applySetting() ? {} : owe(combat, id, i, { s: "heal", it: item.name, to: on, by: tok, m: card?.id, n: amount, h: true }));
      } else if (now === "apply" && step.mode === "drink") {
        const on = target ?? tok, amount = get().amount ?? 0; await record({ applying: true }); const was = hpNow(on), dying = !!on.actor?.hasCondition?.("dying");
        await watched(() => on.actor.applyDamage({ damage: -amount, token: on, item: ab?.item ?? null }));
        await record({ applied: true, hp: [was, hpNow(on)] });
        if (on.id === tok.id && request(combat, id).seen) await saveTurns(combat, { [`requests.${id}.seen.me.hp`]: hpNow(tok) });
        if (dying) await addNote(combat, id, `${on.name} was dying: check Dying and Wounded now that ${on.name} is back above 0 HP.`);
      } else if (now === "raise") {
        /* 0.48.0: PF2e's own Raise a Shield (its card and its effect); `actions.get("raise-a-shield")` is undefined in 8.7.0 (traps) */
        await record({ started: true });
        /* 0.51.1 (u-203): PF2e's Raise a Shield takes an effect it finds off instead of raising, so a raise from before this turn goes first */
        const stale = staleRaises(actor, request(combat, id)?.began); if (stale.length) await watched(() => actor.deleteEmbeddedDocuments("Item", stale.map(e => e.id)));
        await watched(async () => game.pf2e.actions.get?.("raise-a-shield")?.use?.({ actors: [actor] }) ?? game.pf2e.actions.raiseAShield({ actors: [actor] }));
        for (let t = 0; t < 3000 && !actor.attributes?.shield?.raised; t += 100) await new Promise(r => setTimeout(r, 100));
        if (!actor.attributes?.shield?.raised) { await save(combat, id, { log: { [i]: { raiseFailed: true } } }, owe(combat, id, i, { s: "shield", it: "Raise a Shield", to: tok, by: tok, on: ["effect-raise-a-shield", "raise-a-shield"], h: true })); return "gm"; }   /* review 1: not "raised" */
        await record({ raised: true });
      } else if (now === "post") {
        if (target) aimAt(target); else stopAiming();
        await record({ started: true });
        /* PF2e's own use: its card, a frequency use, a self-effect button. A Grab with no item of its own (a Strike's attack effect) gets a plain card. */
        const message = await watched(() => ab.item ? game.pf2e.rollItemMacro(ab.item.uuid, null) : ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), content: `<p><strong>${esc(ab.name)}</strong>: keeps hold of ${esc(target?.name ?? "the creature held")}.</p>` }));   /* names escaped (0.33.1, review) */
        await startRecharge(combat, id, i, ab, tok, record, get).catch(e => unkept(combat, id, e, `when ${step.itemName} can be used again: hold it back yourself until then`, i));   /* 0.47.1 (F10); after its card since 0.57.0 (EB-46) */
        /* the record and the GM's instruction in one save, so a reload can't keep one without the other */
        /* 0.49.0: keeping hold renews the Conditions Manager's grip (until the end of its next turn again) */
        const kept = step.mode === "hold" && target?.actor && cmApi() && await gripVia(tok, target, target.actor.hasCondition?.("restrained") ? "restrained" : "grabbed");
        await save(combat, id, { log: { [i]: { posted: { message: message?.id ?? null } } } }, step.mode === "card" ? { ...owe(combat, id, i, { s: "card", it: step.itemName, to: target, by: tok, m: message?.id, h: true }), ...Object.fromEntries((step.loads ?? []).map(k => [`loaded.${tok.id}.${k}`, Math.max(0, (Number(turns(combat).loaded?.[tok.id]?.[k]) || 0) - 1)])) } : kept ? { [`grips.${tok.id}.${target.id}`]: { round: combat.round, cm: true } } : {});
      } else if (now === "effect") {
        /* 0.46.0: the effect goes on (itself for a self-effect, the friend for one its text gives), once: PF2e's own card may already have put it on */
        if (step.mode === "group") {   /* 0.47.0: itself and every friend within its range, each once */
          await record({ effectStarted: true }); const scene = sceneOf(combat), labels = turns(combat).labels ?? {}, on = [];
          const near = [tok, ...alliesOf(scene, tok).filter(a => a.actor && !a.hidden && !isDeadNow(a.actor) && feetBetween(tok, a, scene) <= (step.range ?? 5))];
          for (const x of near) { const put = await putEffect(x.actor, step, { self: x === tok, user: tok.actor }); if (put === "on") on.push(x === tok ? "itself" : labels[x.id] ?? "a friend"); else await addOwed(combat, id, i, effectOwed(step, tok, x, get().posted?.message, put)); }
          await record({ effected: true, effectOn: on }); continue; }
        const on = step.mode === "effect" ? target?.actor : actor; if (!on) return "ask";
        await record({ effectStarted: true });
        const put = await putEffect(on, step, { self: step.mode === "self" });
        if (put === "missing" || put === "choice") { await save(combat, id, { log: { [i]: { effected: true } } }, owe(combat, id, i, { ...effectOwed(step, tok, step.mode === "effect" ? target : tok, get().posted?.message, put), h: true })); return "gm"; }
        await record({ effected: true });
      } else if (now === "selfcheck") {
        /* 0.50.0: the stance's own check, at the DC its card gives (PF2e works out "@self.level" and any adjustment on the card it posted) */
        await record({ checkStarted: true });
        const card = game.messages.get(get().posted?.message ?? ""), link = card ? new DOMParser().parseFromString(card.content ?? "", "text/html").querySelector(`[data-pf2-check="${step.selfCheck}"]`) : null;
        const dc = selfCheckDc(link?.dataset, actor.level), stat = actor.skills?.[step.selfCheck] ?? actor.getStatistic?.(step.selfCheck);
        if (!stat || !Number.isFinite(dc)) { await save(combat, id, { log: { [i]: { selfChecked: { degree: null } } } }, owe(combat, id, i, { s: "rule", w: `${step.itemName}: roll ${tok.name}'s ${step.selfCheck} check from its card, and put ${step.effectName} on ${tok.name} on a success.`, to: tok, by: tok, m: get().posted?.message, h: true })); return "gm"; }
        const rolled = await watched(async () => { const c = waitFor(pending, "skill-check"); const roll = await stat.roll({ dc: { value: dc }, skipDialog: true, extraRollOptions: [`action:${String(step.item).replace(/-\d+$/, "")}`] }); return { roll, message: await c }; });
        const degree = rolled.roll?.degreeOfSuccess ?? rolled.message?.rolls?.[0]?.degreeOfSuccess ?? null; if (degree == null) return "ask";
        await record({ selfChecked: { degree, dc, total: rolled.roll?.total ?? null, message: rolled.message?.id ?? null } });
        if (degree === 0) await actor.setFlag(ID, "stanceBlocked", { [ab.item.slug ?? game.pf2e.system.sluggify(ab.item.name)]: { combat: combat.id, until: combat.round + 10 } }).catch(e => console.warn(`${ID} | stance block`, e));
        if (degree < 2) await addNote(combat, id, `${step.itemName}: the ${step.selfCheck} check ${degree === 0 ? "critically failed" : "failed"} (DC ${dc}), so ${tok.name} didn't enter the stance${degree === 0 ? " and can't use it again for 1 minute" : ""}.`);
      } else if (now === "attack") {
        /* Elemental Blast (0.46.0): PF2e's own blast, as a Strike rolls (the multiple attack penalty, a real target); a 2-action blast is the sheet's own
           action cost, set for the roll and put back after */
        aimAt(target); await record({ started: true });
        const { message, roll } = await watched(async () => { const card = waitFor(pending, "attack-roll"), roll = await blastDo(actor, step, eb => eb.attack({ element: step.element, damageType: step.damageType, melee: step.melee, mapIncreases: step.variant ?? 0, event: clickWith("showCheckDialogs") })); return { message: await card, roll }; });
        const rolled = roll?.degreeOfSuccess ?? message?.rolls?.[0]?.degreeOfSuccess ?? null;
        if (rolled == null) { await addNote(combat, id, `${step.itemName}'s attack card has no result (did it have a target?).`); return "ask"; }
        const mirror = await mirrorVia(combat, id, target, rolled, tok, message);   /* 0.64.0: an image may take the hit */
        await record({ attack: { message: message?.id ?? null, degree: mirror.degree, ...(mirror.why ? { mirror: { why: mirror.why, rolled } } : {}) } });
      } else if (now === "damage" && step.mode === "blast") {
        const deg = get().attack.degree;
        let hr; try { hr = await hitGate(combat, id, i, step, tok, target, { melee: !!step.melee, strike: false, magic: true, damageTypes: [step.damageType], kind: step.itemName }, get); } catch (e) { console.error(`${ID} | reactions`, e); hr = null; await addNote(combat, id, `I couldn't ask the reactions to ${step.itemName}'s hit (${e.message}); damage went ahead.`); }
        if (hr === "manual") return "next"; if (hr === "held" || hr === "gone" || hr === "ask" || hr === "stopped") return hr; if (hr === "missed") continue;
        aimAt(target); await record({ damageStarted: true });
        const message = await watched(async () => { const card = waitFor(pending, "damage-roll"); await blastDo(actor, step, eb => eb.damage({ element: step.element, damageType: step.damageType, melee: step.melee, actionCost: step.blastActions ?? 1, outcome: deg === 3 ? "criticalSuccess" : "success", event: clickWith("showDamageDialogs") })); return card; });
        await save(combat, id, { log: { [i]: { damage: { message: message.id } } } }, oweDamage(combat, id, i, step, tok, target, message, { how: get().shieldBlock ? blockHow(target) : "" }));
        if (applySetting()) await markApplied(message);
        else { const hb = await harmByHand(combat, id, i, tok, [{ target, hit: Math.floor(message.rolls?.[0]?.total ?? 0), block: !!get().shieldBlock, types: typesOf(message.rolls?.[0]), attack: true, strike: false }]); if (hb === "manual") return "next"; if (hb === "held" || hb === "gone" || hb === "stopped") return hb; }
      } else if (now === "apply" && step.mode === "blast") {
        const message = game.messages.get(get().damage.message), roll = message?.rolls?.[0]; if (!roll) return "ask";
        const hit = Math.floor(roll.total), hg = await harmGate(combat, id, i, tok, [{ target, hit, types: typesOf(roll), attack: true, strike: false }]);
        if (hg === "manual") return "next"; if (hg === "held" || hg === "gone" || hg === "stopped") return hg;
        const hm = harmFor(combat, id, i, target, hit);
        await record({ applying: true }); const was = hpNow(target);
        const guard = await armGuard(dropGuard(combat, id, i, target));
        const dealt = hm.repent ? null : await dealing(target, () => watched(() => applyFromCard(message, roll, target, 1, !!get().shieldBlock, hm)), guard);
        if (guard) await afterDrop(combat, id, i, tok, target, guard, { was, dealt });
        await record({ applied: true, hp: [was, hpNow(target)], dealt });
        await afterHarm(combat, id, i, tok, target, { hit, was, dealt, block: !!get().shieldBlock });
        if (target.actor?.isOfType?.("character") && target.actor.hitPoints?.value === 0) await addNote(combat, id, `${target.name} is at 0 HP. If you undo this, PF2e restores the HP but you still need to remove Wounded and Prone and put their initiative back.`);
      } else if (now === "flat") {
        await record({ flatStarted: true });
        const roll = await watched(async () => { const r = await new Roll("1d20").evaluate(); await r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `Flat check, DC ${step.flat}` }); return r; });
        await record({ flat: { dc: step.flat, total: roll.total, ok: roll.total >= step.flat } });
        if (roll.total < step.flat) await addNote(combat, id, `${step.itemName} at ${step.target} failed its DC ${step.flat} flat check (${roll.total}). The action is spent.`);
      } else if (now === "check") {
        /* the Strike before it must have hit: the look before this step checks that too, but never roll a follow-up without it */
        if (step.needsHit) { const r = request(combat, id), prev = lastAction(lastDone(r.steps, r.log, i) ?? { done: acted(r.done) });
          if (prev?.do !== "strike" || prev.hit !== true) { await addNote(combat, id, `${step.itemName} needs the Strike before it to hit, and it didn't.`); return "ask"; } }
        aimAt(target); await record({ started: true, held: isHeld(target.actor) });
        const res = await watched(() => game.pf2e.actions.get(step.check).use({ actors: [actor], target: target.object, event: clickWith("showCheckDialogs") }));
        const got = (Array.isArray(res) ? res : []).find(x => x?.outcome in DEGREE); if (!got) return "ask";
        await record({ check: { message: got.message?.id ?? null, degree: DEGREE[got.outcome] } });
      } else if (now === "effects") {
        const rec = get(), o = followUpOutcome(step.check, rec.check.degree, { held: !!rec.held, who: step.target, me: tok.name, forms: P(tok, combat) });
        /* 0.49.0 (cm-7): with Angel's Conditions Manager on, a grab is its grip (it ends at the end of this monster's next turn, when it moves, or on an Escape) */
        const cm = cmApi(); let theirs = false;
        for (const c of o.target) { if (cm && step.check === "grapple" && (c === "grabbed" || c === "restrained")) { theirs = await gripVia(tok, target, c); continue; } if (!target.actor.hasCondition(c)) await target.actor.increaseCondition(c); }
        for (const c of o.self) if (!actor.hasCondition(c)) await actor.increaseCondition(c);
        /* one save: the record, the GM's instruction, and the grip its own Grab made (only those can be kept hold of later) */
        await saveTurns(combat, { [`requests.${id}.log.${i}.effects`]: { target: o.target, self: o.self, damage: o.damage, gm: o.gm }, ...(o.gm ? owe(combat, id, i, () => followUpOwed(combat, step, tok, target, rec, o)) : {}),
          ...(step.check === "grapple" && o.target.length ? { [`grips.${tok.id}.${target.id}`]: { round: combat.round, ...(theirs ? { cm: true } : {}) } } : {}) });
      } else if (now === "damage") {
        aimAt(target); await record({ damageStarted: true });
        const DamageRoll = CONFIG.Dice.rolls.find(r => r.name === "DamageRoll"), formula = get().effects.damage;
        const message = await watched(async () => { const roll = await new DamageRoll(formula).evaluate(); return roll.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `${foundry.utils.escapeHTML(String(step.itemName ?? ""))}: critical success, ${formula.replace(/\[(\w+)\]/, " $1")}`, ...originOf(ab?.item) }); });   /* 0.55.0 (EBS-7): the item's name as text */
        await save(combat, id, { log: { [i]: { damage: { message: message?.id ?? null } } } }, oweDamage(combat, id, i, step, tok, target, message, { how: get().shieldBlock ? blockHow(target) : "" }));
        if (applySetting() && message) await markApplied(message);
        else if (message) { const hb = await harmByHand(combat, id, i, tok, [{ target, hit: Math.floor(message.rolls?.[0]?.total ?? 0), types: typesOf(message.rolls?.[0]), attack: true, strike: false }]); if (hb === "manual") return "next"; if (hb === "held" || hb === "gone" || hb === "stopped") return hb; }
      } else if (now === "apply") {
        const message = game.messages.get(get().damage.message), roll = message?.rolls?.[0]; if (!roll) return "ask";
        const hit = Math.floor(roll.total), hg = await harmGate(combat, id, i, tok, [{ target, hit, types: typesOf(roll), attack: true, strike: false }]);   /* Glimpse of Redemption (0.27.0); Moment C (0.37.0): a follow-up check's damage, not a Strike (review 8) */
        if (hg === "manual") return "next"; if (hg === "held" || hg === "gone" || hg === "stopped") return hg;
        const hm = harmFor(combat, id, i, target, hit), fx = rxEffects(hm), less = Math.max(0, Math.min(hm.less ?? 0, hit));
        await record({ applying: true }); const was = hpNow(target);
        const guard = await armGuard(dropGuard(combat, id, i, target));   /* Moment D (0.38.0): armed even when nothing is applied, so an unneeded one is given back (review 5) */
        const dealt = hm.repent ? null : await dealing(target, () => watched(() => (fx.length ? target.actor.getContextualClone([], fx) : target.actor).applyDamage({ damage: less ? roll.alter(1, -less) : roll, token: target, item: null, shieldBlockRequest: false })), guard);
        if (guard) await afterDrop(combat, id, i, tok, target, guard, { was, dealt });   /* before the step is recorded applied: a reload can't skip it (review 6) */
        await record({ applied: true, hp: [was, hpNow(target)], dealt });
        await afterHarm(combat, id, i, tok, target, { hit, was, dealt });
        if (target.actor?.isOfType?.("character") && target.actor.hitPoints?.value === 0) await addNote(combat, id, `${target.name} is at 0 HP. If you undo this, PF2e restores the HP but you still need to remove Wounded and Prone and put their initiative back.`);
      }
    } finally { closeBox(pending); }
  }
  return "ask";
}
/* ---------- spells ---------- */
/* Rhea, 2026-11-07. The module casts with the entry's own cast (the slot or use is spent and the card posted, as a sheet's Cast does), then: a spell attack
   rolls like a Strike (the attack penalty, the flat check, real targets) and a damaging one's damage is applied, doubled on a critical hit (PF2e rolls a
   spell attack's damage as a hit; its DOUBLE button is the critical); a save spell waits for the target's save on Toolbelt's row on the spell card: a
   player rolls their own and the turn waits with no timer, while a creature no player owns, or one whose player is offline, is rolled by the module
   through Toolbelt's own buttons. A basic save's damage is applied by degree. Anything else a spell does is the GM's, from its card. */
/** The degree of a creature's save on a spell's card, from Toolbelt's row (its flag, which Workbench reads too), or null. */
/* ---------- Hide, Sneak and Seek ---------- */
/* Rhea, 2026-11-07: PF2e's own action posts the secret card, and the module presses Visioner's own buttons on it on this page (Apply Changes; Start Sneak
   before a Sneak's move), so Visioner alone decides who the monster is hidden from or finds, what each creature's cover and concealment allow, and the
   off-guard; the GM can Revert from the card. The card's buttons are Visioner's markup (`data-action` apply-now-hide, apply-now-seek, start-sneak,
   apply-now-sneak, apply-now-consequences in 8.14.17): if they aren't there (Visioner off, or an update changed its card), the step goes to the GM.
   Visioner checks every creature on the map for a Seek unless its card names an area, so the module writes the Seek's area into Visioner's own flag on
   the card (`seekTemplate`: a circle by straight distance, or a cone by angle, tested on each token's centre). Visioner's Start Sneak records every
   creature's start as hidden when its automatic system is off (it calls TokenDocument#canObserve, which Foundry 14 doesn't have, found 2026-11-07), so the
   module puts Visioner's own stored states back on the card before the move. */
const HIDDEN = ["hidden", "undetected", "unnoticed"], STEALTH_WORD = { hide: "Hide", sneak: "Sneak", seek: "Seek" };
const sleep = ms => new Promise(res => setTimeout(res, ms));
const cardEl = id => ui.chat?.element?.querySelector?.(`[data-message-id="${id}"]`) ?? null;
async function cardButton(id, action, ms = 3000) { for (let t = 0; t <= ms; t += 100) { const b = cardEl(id)?.querySelector?.(`[data-action="${action}"]`); if (b) return b; await sleep(100); } return null; }
/** Visioner draws its panel with the card and binds its click handler a moment later, with what the page's canvas shows then: a card drawn while this
    page viewed another scene (after a reload, before the fight's map opened) has a panel that finds no token and changes nothing, and a press before the
    handler is bound does nothing at all (both seen live, 2026-11-07). So the card is drawn again with the fight's map open, the handler waited for, and
    the press counted only if Visioner took it (it marks the button "processing" at once); a press it didn't take changed nothing and is tried again. */
const boundPanel = b => { const p = b?.closest?.(".pf2e-visioner-automation-panel"); return !!p && !!window.jQuery?._data?.(p, "events")?.click?.length; };
async function freshButton(id, action) {
  const m = game.messages.get(id); if (!m) return null;
  await redrawn(id, () => ui.chat.updateMessage(m));
  for (let t = 0; t <= 3000; t += 100) { const b = cardEl(id)?.querySelector?.(`[data-action="${action}"]`); if (b && boundPanel(b)) return b; await sleep(100); }
  return cardEl(id)?.querySelector?.(`[data-action="${action}"]`) ?? null;
}
async function press(id, action) {
  for (let k = 0; k < 10; k++) {
    const b = k ? cardEl(id)?.querySelector?.(`[data-action="${action}"]`) : await freshButton(id, action); if (!b) return null;
    b.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    if (b.classList.contains("processing")) return b;
    await sleep(300);
  }
  throw new Error(`Visioner didn't take the press on its ${action} button.`);
}
/** Press Visioner's Apply Changes on a card and wait for its answer: "applied" (Visioner turned the pressed button into Revert), "none" (it found nothing
    to change), or null if the button isn't there. Visioner marks the button "processing" while it works (synchronously, so a press can't run twice) and
    takes that off when done, on the pressed button itself even if the card has been redrawn meanwhile; a redrawn card always shows Apply again, because
    Visioner's panels never draw Revert, so only the pressed button tells. */
async function applyOnCard(id, kind) {
  const b = await press(id, `apply-now-${kind}`); if (!b) return null;
  for (let t = 0; t < STEP_MS; t += 100) {
    if (!b.classList.contains("processing")) return b.dataset.action === `revert-now-${kind}` ? "applied" : "none";
    await sleep(100);
  }
  throw new Error(`Visioner's ${kind} result didn't come within ${STEP_MS / 1000} seconds.`);
}
/** Run a change to a card and wait until the chat log has drawn it again, so a button found after it is the new one. */
async function redrawn(id, change) {
  const old = cardEl(id); await change();
  for (let t = 0; t < 3000 && cardEl(id) === old; t += 100) await sleep(100);
}
/** A Seek's area in Visioner's own terms: a circle at a grid corner, or a cone from the monster's centre toward a square's centre. */
function seekArea(aim, tok, scene) {
  const px = scene.grid.size, d = scene.dimensions, at = sq => ({ x: d.sceneX + sq[0] * px, y: d.sceneY + sq[1] * px });
  if (aim.type === "burst") return { center: at(aim.corner), radiusFeet: aim.size, templateType: "circle", hasTargets: true };
  const c = tok.object.center, to = at([aim.toward[0] + .5, aim.toward[1] + .5]);
  return { center: { x: c.x, y: c.y }, radiusFeet: aim.size, templateType: "cone", geometry: { direction: Math.atan2(to.y - c.y, to.x - c.x) * 180 / Math.PI, angle: 90 }, hasTargets: true };
}
/** Put Visioner's own stored states back as a Sneak's start, where its Start Sneak recorded something else. */
async function fixSneakStart(message, tok) {
  const vis = visionerApi(), f = message.flags?.[VISIONER] ?? {}, change = {};
  for (const [oid, st] of Object.entries(f.sneakStartStates ?? {})) {
    let real; try { real = vis.getVisibility(oid, tok.id) ?? "observed"; } catch { real = "observed"; }
    if (st?.visibility === real) continue;
    change[`flags.${VISIONER}.sneakStartStates.${oid}.visibility`] = real;
    if (f.startStates?.[oid]) change[`flags.${VISIONER}.startStates.${oid}.visibility`] = real;
  }
  if (Object.keys(change).length) await message.update(change);
  return Object.keys(change).length;
}
/** A Sneak's result against each creature it started hidden from or undetected by, by the rules (0.51.0, W5: a critically failed Sneak into bright
    light left the stealth-initiative states standing, and Visioner proposed no change): the card's total with the cover bonus from that creature
    against its Perception DC (`sneakDegree`); a critical failure gives the pair back to Visioner's own reading (seen in the light), a failure leaves it
    hidden, not undetected (`sneakAfter`). Only with Visioner's automatic visibility on, which is where its Sneak results go stale. */
async function sneakByRules(msgId, tok) {
  if (!avsOn()) return;
  const p = await avsTools(), message = game.messages.get(msgId), roll = message?.rolls?.[0]; if (!p || !roll) return;
  const die = roll.dice?.find?.(d => d.faces === 20)?.total ?? null, starts = message.flags?.[VISIONER]?.sneakStartStates ?? {};
  for (const [oid, st] of Object.entries(starts)) {
    const o = tok.parent.tokens.get(oid); if (!o?.object || !tok.object || !HIDDEN.includes(st?.visibility)) continue;
    let cover = "none"; try { cover = p.cd.detectFromPoint(o.object.center, tok.object) ?? "none"; } catch { /* none */ }
    const dc = o.actor?.perception?.dc?.value ?? o.actor?.system?.perception?.dc ?? null;
    const what = sneakAfter(sneakDegree(roll.total, die, Number(dc), cover), stateOf(o, tok), { invisible: !!tok.actor?.hasCondition?.("invisible") });
    if (what === "release" && overrideOf(o, tok)) await p.om.removeOverride(o.id, tok.id);
    else if (what === "hidden") await p.om.applyOverrides(o.object, { target: tok.object, state: "hidden" }, { source: "sneak_action" });   /* a Sneak's, judged by the rules like any (review 2) */
  }
}
async function runStealth(combat, id, i, step, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {}, kind = step.do, word = STEALTH_WORD[kind];
  const toGm = async (why) => { await save(combat, id, { log: { [i]: { gm: true } } }, owe(combat, id, i, { s: "rule", d: kind, to: tok, by: tok, m: get().card?.message, h: true, w: `${why} ${kind === "sneak" ? `Press Start Sneak on its card, move ${tok.name} to square ${step.to[0]}, ${step.to[1]}, then apply its results` : `Apply its results from its card${kind === "seek" ? ` (only creatures in the ${step.aim.size}-foot ${step.aim.type} it searched)` : ""}`}.` })); return "gm"; };
  for (let guard = 0; guard < 10; guard++) {
    const now = nextStealth(get(), kind);
    if (now === "next") return "next";
    if (now === "gm") return "gm";
    if (now === "ask") { await addNote(combat, id, `${tok.name}'s ${word} card may not have been posted.`); return "ask"; }
    if (now === "move") { const moved = await runMove(combat, id, i, step, tok); if (moved !== "next") return moved; continue; }
    if (!stepGate(`${kind}-${now}`, id)) return "stopped";
    if (!(await ensureScene(combat, tok) && tok.object)) throw new Error(cantOpen());
    const msgId = get().card?.message, message = msgId ? game.messages.get(msgId) : null;
    if (now === "roll") {
      await record({ rollStarted: true, seenBefore: kind === "hide" ? seenByFoes(tok) : 0 });
      const pending = openBox(tok.id);
      stopAiming();   /* PF2e would take a target left over from an earlier step into the check's roll options */
      let card; try { card = await watched(async () => { const c = waitForAny(pending, ["skill-check", "perception-check"]); await game.pf2e.actions.get(kind).use({ actors: [tok.actor], event: clickWith("showCheckDialogs") }); return c; }); }
      finally { closeBox(pending); }
      await record({ card: { message: card.id } });
      if (!visionerApi()) return toGm(`Visioner is off, so the module can't apply ${tok.name}'s ${word}.`);
    } else if (now === "start" || now === "check-start") {
      if (!message) return toGm(`${tok.name}'s ${word} card is gone.`);
      if (now === "start") {
        if (!message.flags?.[VISIONER]?.sneakStartStates) {
          if (!(await freshButton(msgId, "start-sneak"))) return toGm(`Visioner's Start Sneak isn't on ${tok.name}'s Sneak card.`);
          await record({ startStarted: true });
          if (!(await press(msgId, "start-sneak"))) { await addNote(combat, id, `Visioner's Start Sneak went from ${tok.name}'s Sneak card before it was pressed.`); return "ask"; }
        } else await record({ startStarted: true });
      }
      /* Start Sneak writes sneakStartStates, sneakStartPosition, then startStates (which its results window reads): wait for all three before correcting */
      const started = () => { const f = game.messages.get(msgId)?.flags?.[VISIONER] ?? {}; return !!(f.sneakStartStates && f.sneakStartPosition && f.startStates); };
      for (let t = 0; t < STEP_MS && !started(); t += 100) await sleep(100);
      if (!started()) { await addNote(combat, id, `Visioner's Start Sneak didn't record ${tok.name}'s start.`); return "ask"; }
      await sleep(300);   /* its last write, then the panel's redraw */
      await fixSneakStart(game.messages.get(msgId), tok);
      await record({ startDone: true });
    } else if (now === "apply" || now === "check") {
      if (!message) return toGm(`${tok.name}'s ${word} card is gone.`);
      if (now === "check") {   /* begun before a reload: a Revert button survives only if the card wasn't redrawn, so usually the GM looks */
        if (await cardButton(msgId, `revert-now-${kind}`, 1500)) { await record({ applied: "applied" }); await rememberStealth(combat, tok, kind); continue; }
        await addNote(combat, id, `I can't tell whether Visioner applied ${tok.name}'s ${word}: look at its card (Open ${word} Results shows it).`); return "ask";
      }
      if (kind === "seek") await redrawn(msgId, () => message.update({ [`flags.${VISIONER}.seekTemplate`]: seekArea(step.aim, tok, sceneOf(combat)) }));   /* before the button, which must be the redrawn one: Visioner reads the flag when pressed */
      if (!(await freshButton(msgId, `apply-now-${kind}`))) return toGm(`Visioner's Apply Changes isn't on ${tok.name}'s ${word} card.`);
      await record({ applyStarted: true });
      const got = await watched(() => applyOnCard(msgId, kind));
      if (!got) { await addNote(combat, id, `Visioner's Apply Changes went from ${tok.name}'s ${word} card before it was pressed.`); return "ask"; }
      await record({ applied: got });
      await rememberStealth(combat, tok, kind);
      /* 0.51.0 (W5): a Sneak's result by the rules against each creature, then no hiding left in the open, before the GM's line reads the states */
      if (kind === "sneak") await sneakByRules(msgId, tok).catch(e => console.warn(`${ID} | sneak result`, e));
      if (kind !== "seek") { const fixed = await honestHiding(tok).catch(e => { console.warn(`${ID} | stale hiding`, e); return []; }); const w = honestWords(tok, fixed); if (w) await addNote(combat, id, w); }
      if (kind !== "seek") await tellStealth(combat, id, tok, kind, get()).catch(e => console.warn(`${ID} | stealth line`, e));
    }
  }
  return "ask";
}
/** How many of its living foes (not hidden by the GM) perceive it in Visioner now, observed or concealed. */
function seenByFoes(tok) {
  const vis = visionerApi(); if (!vis) return 0;
  return tok.parent.tokens.contents.filter(t => t.id !== tok.id && !t.hidden && isLead(t) && t.actor?.isOfType?.("creature") && !isDeadNow(t.actor) && !t.actor.isAllyOf?.(tok.actor) && seesFloor(t, tok))   /* Visioner says "observed" of a pair it never looked at: someone on another floor doesn't see it (0.68.2) */
    .filter(t => { try { return !HIDDEN.includes(vis.getVisibility(t.id, tok.id)); } catch { return false; } }).length;
}
/** What the table sees of a monster's Hide or Sneak (0.50.0; Rhea, 2026-12-04, her sample): the GMs get one plain line on the card, who it is now
    hidden from and who still sees it (its foes, as Visioner has them after Apply); everyone gets a public line that it tried, after a Hide only, never
    the roll or whom it worked on, and none for a creature the GM keeps hidden. */
async function tellStealth(combat, id, tok, kind, rec = {}) {
  const vis = visionerApi(); if (!vis) return;
  const foes = tok.parent.tokens.contents.filter(t => t.id !== tok.id && !t.hidden && isLead(t) && t.actor?.isOfType?.("creature") && !isDeadNow(t.actor) && !t.actor.isAllyOf?.(tok.actor) && seesFloor(t, tok));
  const state = t => { try { return vis.getVisibility(t.id, tok.id); } catch { return null; } };
  const hid = foes.filter(t => HIDDEN.includes(state(t))).map(t => t.name), seen = foes.filter(t => !HIDDEN.includes(state(t))).map(t => t.name);
  if (foes.length) await addNote(combat, id, `${STEALTH_WORD[kind]}: ${hid.length ? `now hidden from ${listWords(hid)}` : "hidden from none of {their} foes"}${seen.length ? `; still seen by ${listWords(seen)}` : ""}.`);
  /* only when a foe perceived it before the Hide (review 2, 6): a line about a monster nobody saw would tell the players it is there */
  if (kind === "hide" && !tok.hidden && rec.seenBefore) { const n = enemyName(tok); await sayToAll(tok, `${n.charAt(0).toUpperCase()}${n.slice(1)} tries to slip out of sight.`); }
}
/** What the monster knows it last did to hide, for its packet; forgotten once it comes out of hiding. A Seek isn't hiding. */
async function rememberStealth(combat, tok, kind) { if (kind !== "seek") await saveTurns(combat, { [`stealth.${tok.id}`]: { did: kind, round: combat.round, at: Date.now(), after: game.messages.contents.at(-1)?.id ?? null } }); }
/** The foes that have plainly found it since it last hid (0.50.0; Rhea, 2026-12-04, "It knows once foes react"): a card since then by a foe that
    targets it (a Strike, a spell, a check, a Point Out at it), or a foe's Seek after which that foe perceives it (0.51.0). The monster never learns the secret roll, only who acted on it. */
function foundBy(tok, tried) {
  if (!tried || (!tried.after && !Number.isFinite(tried.at))) return [];
  /* counted from the last card when it hid, in the chat log's own order (review 2, 8: a card's timestamp is its maker's clock) */
  const all = game.messages.contents, from = tried.after ? all.findIndex(m => m.id === tried.after) : -1;
  const uuid = tok.uuid, who = new Set();
  for (const m of from >= 0 ? all.slice(from + 1) : all.filter(m => (m.timestamp ?? 0) > tried.at)) {
    const t = m.flags?.pf2e?.context?.target?.token, many = m.flags?.["pf2e-toolbelt"]?.targetHelper?.targets ?? [];
    /* 0.51.0 (u-197): a Seek card names no target, so a foe's Seek counts once that foe perceives it (Visioner's result, after the card) */
    const seek = !!m.flags?.pf2e?.context?.options?.includes?.("action:seek");
    if (t !== uuid && !many.includes(uuid) && !seek) continue;
    const by = m.speaker?.token ? tok.parent.tokens.get(m.speaker.token) : null;
    /* only a Seek that changed how that foe perceives it (Visioner's Seek result on it), never any later Seek by a foe that already saw it (review 3) */
    /* live test (0.51.0 build 2): in dim light Visioner's Seek writes "observed", the reading without overrides says "concealed", and the turn-change
       sweep releases the pair as "seen", so a Seek result released since it hid counts too (`seekReleased`, this page's memory) */
    const sought = by && (overrideOf(by, tok)?.source === "seek_action" || (Number.isFinite(tried.at) && (seekReleased.get(`${by.id}>${tok.id}`) ?? 0) >= tried.at));   /* review of build 3, 1: no time, no release counts */
    if (seek && t !== uuid && !many.includes(uuid) && (!sought || HIDDEN.includes(stateOf(by, tok)))) continue;
    if (by && by.id !== tok.id && by.actor && !by.actor.isAllyOf?.(tok.actor)) who.add(by.id);
  }
  return [...who];
}
/* ---------- keeping hiding true with Visioner's automatic visibility (0.51.0; Rhea, 2026-12-04, "Fix all of it") ---------- */
/* Visioner's automatic visibility (AVS) works out light, senses and walls itself, and stores a Hide, Sneak, Seek or stealth-initiative result as an
   override on the creature seen (flag `avs-override-from-<observer id>`), which it doesn't expire when anyone moves or attacks: only a GM's Accept All
   on its badge at a turn change does (the 2026-12-04 self-test, W2 to W6). The module keeps those overrides true by the rules (`hidingHolds`), with
   Visioner's own parts: its calculation without overrides, its cover detector, and its override manager's removeOverride (which recalculates the
   pair). They are files inside Visioner, not its public API, so they are looked for once and checked; if they have moved, nothing is changed. */
const avsOn = () => { try { return !!visionerApi() && game.settings.get(VISIONER, "autoVisibilityEnabled") === true; } catch { return false; } };
let avsParts = null, avsWarned = false;
async function avsTools() {
  if (avsParts) return avsParts;
  const at = p => foundry.utils.getRoute(`modules/${VISIONER}/scripts/${p}`);   /* the same address Visioner loads them from, so the same instances */
  try {
    const [calc, cover, mgr] = await Promise.all([import(at("visibility/auto-visibility/VisibilityCalculator.js")), import(at("cover/auto-cover/CoverDetector.js")), import(at("chat/services/infra/AvsOverrideManager.js"))]);
    const vc = calc.optimizedVisibilityCalculator, cd = cover.default, om = mgr.default;
    if (typeof vc?.calculateVisibilityWithoutOverrides !== "function" || typeof cd?.detectFromPoint !== "function" || typeof om?.removeOverride !== "function") throw new Error("Visioner's parts have changed");
    avsParts = { vc, cd, om };
  } catch (e) { if (!avsWarned) console.warn(`${ID} | Visioner's automatic visibility can't be read, so stale hiding isn't cleared`, e); avsWarned = true; avsParts = null; }   /* not kept: tried again next time (review 10) */
  return avsParts;
}
/** 0.51.0 (live test, 2026-12-05): Visioner's removeOverride takes a pair off its validation badge only on the page that removed it, so after the runner
    cleared a stale Hide the GM's own page still offered the gone pair to accept. On every GM page, a pair whose override flag goes is dropped from
    that page's badge, at once and again two seconds later (the turn-change list can be built while the flag is going). From main.mjs's updateToken. */
export function dropFromBadge(tok, change) {
  if (!game.user.isGM) return;
  const f = change?.flags?.[VISIONER]; if (!f || typeof f !== "object") return;
  const cleared = Object.keys(f).map(k => k.replace(/^-=/, "")).filter(k => k.startsWith("avs-override-from-") && !tok.getFlag?.(VISIONER, k)).map(k => k.slice(18));
  if (!cleared.length) return;
  const drop = async () => {
    try { const badge = (await import(foundry.utils.getRoute(`modules/${VISIONER}/scripts/ui/OverrideValidationIndicator.js`))).default;
      for (const o of cleared) if (!tok.getFlag?.(VISIONER, `avs-override-from-${o}`)) badge?.removeOverridePair?.(o, tok.id); } catch { /* Visioner's badge has moved: nothing to drop */ }
  };
  drop(); setTimeout(drop, 2000);
}
/** The override Visioner keeps for how `observer` sees `target` (on the target), or null; a Take Cover cover-only one doesn't count as hiding. */
const overrideOf = (observer, target) => { const f = target?.getFlag?.(VISIONER, `avs-override-from-${observer?.id}`); return f && f.coverOnly !== true ? f : null; };
const stateOf = (observer, target) => { try { return visionerApi()?.getVisibility(observer.id, target.id) ?? "observed"; } catch { return null; } };
/** The pair's state once Visioner has read it afresh after an override went (up to a second; review 6). */
async function freshState(observer, target, was) { for (let t = 0; t < 1000; t += 100) { const now = stateOf(observer, target); if (now !== was) return now; await sleep(100); } return stateOf(observer, target); }
/** Living foes to name in words (review 11, 13): never a dead creature, never a state that couldn't be read. */
const nameable = (tok, t) => !!t?.actor && !isDeadNow(t.actor) && !t.actor.isAllyOf?.(tok.actor);
/** Is this pair's stored state stale by the rules? "open", "seen" or null (`hidingHolds`). */
async function staleState(p, observer, target) {
  const flag = overrideOf(observer, target); if (!flag || !observer.object || !target.object) return null;
  const state = stateOf(observer, target), live = await p.vc.calculateVisibilityWithoutOverrides(observer.object, target.object);
  let cover = "none"; if (SEEN_RANK[state] >= 2 && !(SEEN_RANK[live] >= 1)) { try { cover = p.cd.detectFromPoint(observer.object.center, target.object) ?? "none"; } catch { /* no cover read: none */ } }
  /* Take Cover (review 5): Visioner keeps its raised cover in the pair's flag, which the detector doesn't read */
  const raw = target.getFlag?.(VISIONER, `avs-override-from-${observer.id}`), took = raw && (raw.coverOnly || raw.coverOverrideSource === "take_cover_action") ? raw.expectedCover : null;
  const CR = { none: 0, lesser: 1, standard: 2, greater: 3 }; if (took && (CR[took] ?? 0) > (CR[cover] ?? 0)) cover = took;
  const legendary = ["feat", "action"].some(k => target.actor?.itemTypes?.[k]?.some?.(f => f.slug === "legendary-sneak"));   /* an NPC's may be an action (review 12) */
  return hidingHolds({ state, live, cover, source: flag.source ?? null, legendary, timed: !!flag.timedOverride });
}
/** Seek results `honestHiding` released ("<observer id>><target id>" → when), so `foundBy` still counts that Seek. On the runner's page, for this page's life. */
const seekReleased = new Map();
/** Clear the stale overrides of every pair in which others see `tok` (and, with `both`, what `tok` sees of them); Visioner then reads each pair
    afresh. Answers what changed: [{ observer, target, why, was, now }]. Nothing with AVS off, or with the fight's map not open on this page. */
async function honestHiding(tok, { both = false } = {}) {
  if (!avsOn() || !tok?.object || canvas.scene?.id !== tok.parent?.id || !inView(tok)) return [];   /* Visioner reads the floor in view (0.68.2) */
  const p = await avsTools(); if (!p) return [];
  const out = [];
  for (const o of tok.parent.tokens.contents) {
    if (o.id === tok.id || o.hidden || !isLead(o) || !o.object || !o.actor?.isOfType?.("creature") || !floorsMeet(tok, o)) continue;
    for (const [obs, tgt] of both ? [[o, tok], [tok, o]] : [[o, tok]]) {
      try { const why = await staleState(p, obs, tgt); if (!why) continue;
        const was = stateOf(obs, tgt), source = overrideOf(obs, tgt)?.source ?? null;
        if (await p.om.removeOverride(obs.id, tgt.id)) {
          if (source === "seek_action") { if (seekReleased.size >= 500) seekReleased.clear(); seekReleased.set(`${obs.id}>${tgt.id}`, Date.now()); }   /* review 3: clear first */
          out.push({ observer: obs, target: tgt, why, was, now: await freshState(obs, tgt, was) });
        }
      } catch (e) { console.warn(`${ID} | stale hiding`, e); }
    }
  }
  return out;
}
/** The card's words for what `honestHiding` changed about the monster: the foes that see it again, and the foes it sees again. */
function honestWords(tok, changed) {
  const shown = changed.filter(c => c.target.id === tok.id && nameable(tok, c.observer) && HIDDEN.includes(c.was) && c.now && !HIDDEN.includes(c.now)).map(c => c.observer.name);   /* only who had it hidden (a released Seek result was already seeing it) */
  const found = changed.filter(c => c.observer.id === tok.id && nameable(tok, c.target) && HIDDEN.includes(c.was) && c.now && !HIDDEN.includes(c.now)).map(c => c.target.name);
  const words = [];
  if (shown.length) words.push(`${listWords(shown)} can see ${tok.name} again ({they} {has|have} no cover or concealment from ${shown.length > 1 ? "them" : shown[0]} there).`);
  if (found.length) words.push(`${tok.name} can see ${listWords(found)} again (no cover or concealment from {them} there).`);
  return words.join(" ");
}
let sweeping = Promise.resolve();
/** Every pair in the fight, at each turn change (0.51.0; Rhea, 2026-12-04, 11:09 PM: "Yes, on by default"): anyone left hidden in the open, monster
    or character, is seen again, so the GM never needs Visioner's badge for it. World setting `honestHiding`. */
async function sweepHiding(combat) {
  if (!avsOn() || !game.settings.get(ID, "honestHiding")) return;
  const scene = sceneOf(combat); if (!scene || canvas.scene?.id !== scene.id) return;
  for (const c of combat.combatants) { const t = scene.tokens.get(tidOf(c)); if (t) await honestHiding(t); }
}
/** The foes it is hidden from or undetected by in Visioner now, not hidden by the GM. With AVS on, only those its own hiding put there (an override:
    a Hide, Sneak, stealth initiative or the GM's manager), never the dark or a wall, which nothing it does changes (W7: notes named allies and
    creatures with no line of sight, again at every action). `allies` adds its allies (Visioner's Hide can hide it from them when its "ignore allies"
    setting is off, seen live 2026-11-07), for clearing, never for words. */
function hiddenFromWho(tok, { allies = false, any = false } = {}) {
  const vis = visionerApi(); if (!vis) return [];
  const avs = avsOn() && !any;   /* `any`: the dark and walls count too (who can see a speaker at all) */
  return tok.parent.tokens.contents.filter(t => { if (t.id === tok.id || t.hidden || !isLead(t) || !t.object || !t.actor?.isOfType?.("creature")) return false;
    if (!allies && t.actor.isAllyOf?.(tok.actor)) return false;
    if (avs && !overrideOf(t, tok)) return false;
    return HIDDEN.includes(stateOf(t, tok)); });
}
/** Out of hiding (Rhea, 2026-11-07, A): a hidden or undetected monster becomes observed by those creatures just before an action other than Hide, Sneak
    or Step, and after an attack (which keeps its off-guard for that attack). After an attack Visioner's own Attack Consequences on its card goes first.
    With Visioner's automatic visibility off, Visioner's public setVisibility makes it observed; with it on (0.51.0, W6: it used to only add a note, and
    the monster stayed hidden until a GM accepted Visioner's badge), its hiding overrides go and Visioner reads each pair afresh: seen in the light,
    still hidden in the dark from a creature that can't see there. The GM can hide it again in Visioner's manager. The note names foes only, once. */
async function comeOut(combat, id, tok, why, cardId = null) {
  /* what it knows it tried is forgotten at any revealing action, whether or not anyone had it hidden: keeping it only when a Hide failed would tell the
     thinker the secret result */
  if (turns(combat).stealth?.[tok.id]) await saveTurns(combat, { [`stealth.${tok.id}`]: foundry.data.operators.ForcedDeletion.create() });
  const foes = hiddenFromWho(tok).filter(t => nameable(tok, t)), all = hiddenFromWho(tok, { allies: true }); if (!all.length) return;
  const vis = visionerApi();
  if (avsOn()) {   /* its own overrides go (Attack Consequences isn't pressed with AVS on, review 7: it would only release the same pairs) */
    const p = await avsTools();
    if (!p) return foes.length ? addNote(combat, id, `${tok.name} was hidden before ${why}; I couldn't read Visioner's automatic visibility, so check who sees {them} in Visioner's manager.`) : undefined;   /* never a lasting "observed" in the dark (review 9) */
    const was = new Map(all.map(t => [t.id, stateOf(t, tok)]));
    for (const t of all) { try { await p.om.removeOverride(t.id, tok.id); } catch (e) { console.warn(`${ID} | out of hiding`, e); } }
    if (!foes.length) return;
    const now = new Map(); for (const t of foes) now.set(t.id, await freshState(t, tok, was.get(t.id)));
    const seen = foes.filter(t => now.get(t.id) && !HIDDEN.includes(now.get(t.id))), still = foes.filter(t => HIDDEN.includes(now.get(t.id)));
    return addNote(combat, id, outOfHidingWords(tok.name, foes.map(t => t.name), why, seen.map(t => t.name), still.map(t => t.name)));
  }
  if (cardId) { try { await applyOnCard(cardId, "consequences"); } catch (e) { console.warn(`${ID} | consequences`, e); } }
  for (const t of hiddenFromWho(tok, { allies: true })) await vis.setVisibility(t.id, tok.id, "observed");
  if (foes.length) await addNote(combat, id, `${outOfHidingWords(tok.name, foes.map(t => t.name), why).slice(0, -1)}: Visioner now has ${tok.name} observed by ${listWords(foes.map(t => t.name))} (hide {them} again in Visioner's manager to allow a quiet action).`);   /* build 4: the same opening as with AVS on */
}
/** A creature the brief starts hidden (B-7, 0.33.2). The build hides it from everyone (Foundry's own hidden), which nothing in a fight reads as hiding:
    no off-guard for its attacks, and nothing ends it. At the fight's start (once, on the runner) it is hidden in Visioner instead, from each creature on
    the other side, by its Stealth initiative against that creature's Perception DC, as Visioner's own stealth-initiative rule reads Avoid Notice: at or
    above the DC undetected, above DC − 10 hidden, otherwise observed. With no initiative yet it is hidden from them. Then Foundry's hidden comes off, so
    each player sees what Visioner shows them and its first revealing action brings it out (`comeOut`, Rhea's rule A). With Visioner off nothing
    changes. The build rolls these creatures' initiative on Stealth (`system.initiative.statistic`). */
async function hiddenAtStart(combat) {
  if (!combat.started || turns(combat).hidStart || startingHidden.has(combat.id)) return;
  const vis = visionerApi(), scene = sceneOf(combat); if (!vis || !scene) return;
  const toks = combat.combatants.contents.map(c => ({ c, t: scene.tokens.get(tidOf(c)) })).filter(x => x.t?.hidden && x.t.getFlag(ID, "startHidden"));
  startingHidden.add(combat.id);
  if (!toks.length) return saveTurns(combat, { hidStart: true }).finally(() => startingHidden.delete(combat.id));
  try {
    const said = []; let failed = false;
    for (const { c, t } of toks) await holdFloor(t, async () => {
      if (!await ensureScene(combat, t)) { failed = true; return; }   /* the others go on; this one is tried again at the next change of the fight (0.68.2) */
      const init = Number.isFinite(c.initiative) ? c.initiative : null, from = [];
      /* the d20 of its initiative roll, for the natural 20 and 1 (a degree up or down, as for any check) */
      const die = game.messages.contents.findLast(m => m.flags?.core?.initiativeRoll && m.speaker?.token === t.id)?.rolls?.[0]?.dice?.[0]?.total ?? null;
      for (const o of scene.tokens.contents) { if (o.id === t.id || o.hidden || !isLead(o) || !o.actor?.isOfType?.("creature") || o.actor.isAllyOf?.(t.actor) || !floorsMeet(o, t)) continue;
        const dc = o.actor.perception?.dc?.value ?? o.actor.system?.perception?.dc ?? null;
        let deg = init == null || !Number.isFinite(dc) ? 1 : init >= dc + 10 ? 3 : init >= dc ? 2 : init > dc - 10 ? 1 : 0;
        if (init != null && die === 20) deg = Math.min(3, deg + 1); else if (init != null && die === 1) deg = Math.max(0, deg - 1);
        const state = deg >= 2 ? "undetected" : deg === 1 ? "hidden" : "observed";
        /* 0.51.0: with Visioner's automatic visibility on, written as its own stealth initiative would be, so the rules keep it true (a GM's own
           state is never judged; review 2) */
        const parts = state !== "observed" && avsOn() && o.object && t.object ? await avsTools() : null;
        if (parts) await parts.om.applyOverrides(o.object, { target: t.object, state }, { source: "encounter_stealth_initiative" });
        else if (state !== "observed") await vis.setVisibility(o.id, t.id, state);
        from.push(`${o.name} ${state}`); }
      await t.update({ hidden: false });
      said.push(`${t.name} (Stealth ${init ?? "not rolled"}): ${from.join(", ") || "nobody to hide from"}`); });
    if (said.length || !failed) await saveTurns(combat, { ...(failed ? {} : { hidStart: true }), hidStartWords: [turns(combat).hidStartWords, ...said].filter(Boolean).join("; ") });
  } finally { startingHidden.delete(combat.id); }
}
const startingHidden = new Set();
/* ---------- how each monster started (0.41.0, F-3) ---------- */
/** Its start: as the fight's start recorded it, else as set on its token (the build, or Monster Minds), else read from it (placed by hand). */
export function startOf(combat, tok) {
  const fixed = combat ? turns(combat).starts?.[tok.id] : null; if (fixed) return fixed;
  const set = tok.getFlag(ID, "start"); if (set) return set;
  const a = tok.actor; return deriveStart({ unconscious: !!a?.hasCondition?.("unconscious"), dying: !!a?.hasCondition?.("dying"), hp: a?.hitPoints?.value ?? 1, startHidden: !!tok.getFlag(ID, "startHidden") });
}
/** At the fight's start (once, on the runner): each monster's start is written down for the fight, and one whose gear nobody set (placed by hand, or a
    start changed in Monster Minds) gets it now by the same rule as a build (Rhea, F-3: "Monsters placed by hand get the same rule"). Party members and
    players' characters are left alone. */
async function startsAtStart(combat) {
  if (!combat.started || turns(combat).starts || startingStarts.has(combat.id)) return;
  const scene = sceneOf(combat); if (!scene) return;
  startingStarts.add(combat.id);
  try {
    const starts = {};
    for (const c of combat.combatants.contents) { const t = scene.tokens.get(tidOf(c)); if (!t?.actor?.isOfType?.("npc") || t.actor.hasPlayerOwner || t.actor.alliance === "party") continue;   /* the party's own NPCs keep their gear */
      const st = startOf(null, t); starts[t.id] = st;
      if (!t.getFlag(ID, "readied")) { try { await readyGear(t.actor, st, t.getFlag(ID, "role") ?? null); await t.setFlag(ID, "readied", true); } catch (e) { console.warn(`${ID} | gear at the start`, e); } } }
    await saveTurns(combat, { starts });
  } finally { startingStarts.delete(combat.id); }
}
const startingStarts = new Set(), startsDone = new Map();
/** Monster Minds' Starts row (0.41.0, F-3): set how these monsters start, before their fight, and make them so now: the gear by the same rule as a build,
    Unconscious on or off for Asleep, and for Hidden the build's hidden start (hidden from the party, initiative on Stealth, `startHidden`); leaving a
    Hidden start shows the token again and puts initiative back on Perception. Refused once their fight has started: the start is the fight's then. */
export async function setStart(scene, tokenIds, state) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  if (!["alert", "hidden", "unaware", "asleep"].includes(state)) throw new Error(`No start "${state}".`);
  if (game.combats.some(c => c.started && sceneOf(c)?.id === scene.id && c.combatants.some(x => tokenIds.includes(tidOf(x))))) throw new Error("Their fight has started: how they started is set for this fight.");
  for (const id of tokenIds) { const t = scene.tokens.get(id), a = t?.actor; if (!a?.isOfType?.("npc")) continue;
    const was = startOf(null, t);
    await readyGear(a, state, t.getFlag(ID, "role") ?? null);
    if (state === "asleep" && !a.hasCondition?.("unconscious")) await a.increaseCondition("unconscious");
    if (state !== "asleep" && was === "asleep" && asleepNow(a)) { await a.decreaseCondition("unconscious", { forceRemove: true }); if (a.hasCondition?.("prone")) await a.decreaseCondition("prone", { forceRemove: true }); }   /* a setup change, not waking: PF2e leaves the Prone that Unconscious brought */
    if (state === "hidden" && was !== "hidden") { await a.update({ "system.initiative.statistic": "stealth" }); await t.update({ hidden: true }); }
    if (state !== "hidden" && was === "hidden") { await a.update({ "system.initiative.statistic": "perception" }); await t.update({ hidden: false }); }
    await t.update({ [`flags.${ID}.start`]: state, [`flags.${ID}.readied`]: true, [`flags.${ID}.startHidden`]: state === "hidden" }); }
}
/** Why a passed turn still passes: a yield, a failed command, or a monster still asleep. */
function passesStill(combat, tok, why) { return why === "command" ? commandPasses(combat, tok) : why === "asleep" ? asleepNow(tok.actor) : why === "down" ? monsterDown(tok.actor) : !!yieldOf(tok); }
/** A monster that is down and not merely asleep (0.49.0): dying, or at 0 HP. Not "unconscious at 0 HP": a recovery check that ends dying takes PF2e's
    unconscious off with it for a moment before the Conditions Manager puts it back, and a turn read in that gap was asked for a plan (live test). A dead
    one isn't asked either (it has no turn to take). */
export function monsterDown(actor) { return !!actor && !partyMember(actor) && !playerChar(actor) && !actor.statuses?.has?.("dead") && (!!actor.hasCondition?.("dying") || (actor.hitPoints?.value ?? 1) <= 0); }
const wakeLine = w => w ? `Perception ${w.total} against DC ${w.dc}, ${w.why}` : "no Perception check";
/** A fight has made noise once an attack, damage or a spell has been rolled since it was made. */
function fightNoisy(combat) {
  const since = combat._stats?.createdTime ?? 0, here = new Set(combat.combatants.contents.map(c => tidOf(c)));   /* only this fight's creatures (review 6) */
  return game.messages.contents.some(m => (m.timestamp ?? 0) >= since && here.has(m.speaker?.token) && (["attack-roll", "spell-attack-roll", "damage-roll", "saving-throw"].includes(m.flags?.pf2e?.context?.type) || m.flags?.pf2e?.origin?.type === "spell"));
}
/** A sleeping monster's turn begins (Unconscious, Player Core: "At the start of your turn, you automatically attempt a Perception check against the
    noise's DC ... waking up if you succeed. If creatures are attempting to stay quiet around you, this Perception check uses their Stealth DCs"). Rolled
    once a turn, publicly (no whispered cards), and kept on the fight, so a second call or a reload reads the same roll. Out: woke or not. */
async function wakeAtTurn(combat, combatant, tok) {
  const key = `${combat.round}-${combatant.id}`, had = turns(combat).wakes?.[key]; if (had) return had.woke;
  if (waking.has(key)) { for (let t = 0; t < 100 && waking.has(key); t++) await sleep(100); return !!turns(combat).wakes?.[key]?.woke; }
  waking.add(key);
  try {
    const scene = sceneOf(combat), foes = combat.combatants.contents.map(c => scene?.tokens.get(tidOf(c))).filter(t => t?.actor && t.id !== tok.id && !t.actor.isAllyOf?.(tok.actor) && !isDeadNow(t.actor));
    const { dc, why } = noiseDC({ noisy: fightNoisy(combat), loudDC: Number(game.settings.get(ID, "wakeNoiseDC")) || 10, quietDCs: foes.map(t => t.actor.skills?.stealth?.dc?.value ?? null) });
    let total = null, woke = false;
    /* public (no whispered cards); PF2e's degree of success, so a natural 1 or 20 counts as for any check (review 4) */
    try { const roll = await tok.actor.perception.roll({ dc: { value: dc }, skipDialog: true, rollMode: "publicroll", extraRollOptions: ["action:wake"], label: "Waking up" }); total = roll?.total ?? null; const deg = roll?.degreeOfSuccess ?? roll?.options?.degreeOfSuccess; woke = Number.isInteger(deg) ? deg >= 2 : Number.isFinite(total) && total >= dc; }
    catch (e) { console.warn(`${ID} | waking`, e); }
    if (woke) await tok.actor.decreaseCondition("unconscious", { forceRemove: true });
    await saveTurns(combat, { [`wakes.${key}`]: { total, dc, why, woke }, ...(woke ? { [`woke.${tok.id}`]: combat.round } : {}) });
    return woke;
  } finally { waking.delete(key); }
}
const waking = new Set();
/** Damage or healing wakes a sleeping monster (Unconscious, Player Core: "You take damage, though if the damage reduces you to 0 Hit Points, you remain
    unconscious ... You receive healing"). On the runner, for a monster in a started fight; a change of its HP while it sleeps with HP left. */
export function wakeOnHarm(actor, change) {
  if (!isRunner() || !actor?.isOfType?.("npc") || actor.hasPlayerOwner) return;
  if (foundry.utils.getProperty(change, "system.attributes.hp.value") === undefined || !asleepNow(actor)) return;
  const combat = startedFight(c => c.combatants.some(ofActor(actor))); if (!combat) return;   /* by token: unlinked tokens share their base actor's id (review 13); by id since 0.56.0 (EB-23) */
  const tok = combat.combatants.find(ofActor(actor))?.token ?? null;
  actor.decreaseCondition("unconscious", { forceRemove: true }).then(() => tok ? saveTurns(combat, { [`woke.${tok.id}`]: combat.round }) : null).catch(e => console.warn(`${ID} | waking`, e));
}
/** A card made by a creature a player can't see (B-8, 0.33.2; per player and hidden since 0.63.0, Rhea 2026-12-12: "spell and action cards from npc's
    should not show to players if they can't see the npc involved"). Marked on the page that makes it (`preCreateChatMessage`, whoever posts it: the
    runner, a GM's click or PF2e itself), with the ids of the players who couldn't see its speaker at that moment (`unseenBy`, `unseenFrom`). A token
    no player owns, GM-hidden (Foundry's hidden) anywhere, or in a started fight and hidden, undetected or unnoticed in Visioner from every creature on
    the map that player owns; a player with no creature there goes with the party (unseen by all of it). Decided once, when the card is made. */
export function markUnseen(message) {
  try {
    const sp = message.speaker ?? {}, tok = sp.token ? game.scenes.get(sp.scene)?.tokens.get(sp.token) : null;
    if (!tok || tok.actor?.hasPlayerOwner || !isActCard(message)) return;
    if (!tok.hidden && !fightOf(tok)) return;
    const by = unseenFrom(tok); if (by.length) message.updateSource({ [`flags.${ID}.unseenBy`]: by });
  } catch (e) { console.warn(`${ID} | unseen`, e); }
}
/** A card that shows the creature (0.63.0 review 2, live test): anything posted for it, a roll, an item, spell, action or check card, the module's own
    action lines ("Sustains", "opens the door") and PF2e's turn-start "Current Conditions" card (which named an invisible monster). Not what is heard,
    nor typed: a line typed in character or as an emote (Foundry's IC and EMOTE styles, a GM speaking as a hidden token), and the module's spoken lines
    and public stealth line (`flags.<id>.say`, `.order`, `.reason`), which go out as "A voice" when the whole party can't see the speaker. */
function isActCard(message) {
  const mine = message.flags?.[ID] ?? {};
  if (["reason", "say", "order"].some(k => mine[k] != null)) return false;
  const S = CONST.CHAT_MESSAGE_STYLES ?? {};
  return ![S.IC, S.EMOTE].filter(v => v != null).includes(message.style);
}
/** The ids of the players who can't see this token now (`markUnseen`; the choice is `whoCantSee`). */
function unseenFrom(tok) {
  const players = game.users.filter(u => !u.isGM); if (!players.length) return [];
  const away = t => !seesFloor(t, tok);   /* eyes on another floor see nothing of it, drawn on this page or not (0.68.2) */
  const eyesOf = u => tok.parent.tokens.contents.filter(t => t.id !== tok.id && !t.hidden && (t.object || away(t)) && t.actor?.isOfType?.("creature") && t.actor.testUserPermission?.(u, "OWNER")).map(t => t.id);
  if (tok.hidden) return whoCantSee(players.map(u => ({ id: u.id })), new Set(), false, true);
  const from = new Set([...hiddenFromWho(tok, { any: true }), ...tok.parent.tokens.contents.filter(away)].map(t => t.id)); if (!from.size) return [];
  return whoCantSee(players.map(u => ({ id: u.id, eyes: eyesOf(u) })), from, unseenByParty(tok));
}
/** In a player's browser a card marked `unseenBy` that player isn't drawn at all, unless it targets a creature that player owns (0.63.0 review 1: its save
    button and what hit them are theirs to see): then its sender reads "An unseen creature", as 0.33.2's B-8 did. A GM's shows who didn't get it. A card from
    before 0.63.0 marked only `unseen` keeps B-8's mask. */
export function maskUnseen(message, html) {
  const by = message.getFlag?.(ID, "unseenBy");
  if (Array.isArray(by)) {
    if (!game.user.isGM) { if (!by.includes(game.user.id)) return; if (targetsMine(message)) maskSender(html); else { html.style.display = "none"; html.classList.add("leb-unseen-hidden"); } return; }
    if (html.querySelector?.(".leb-unseen-note")) return;
    const names = by.map(id => game.users.get(id)?.name).filter(Boolean); if (!names.length) return;
    const note = document.createElement("div"); note.className = "leb-unseen-note"; note.style.cssText = "font-size: var(--font-size-11, 11px); font-style: italic; opacity: 0.75; margin-top: 2px;";
    note.textContent = `Hidden from ${names.join(", ")}: they couldn't see the speaker when this was posted.`;
    (html.querySelector?.(".message-content") ?? html).append(note);
    return;
  }
  if (game.user.isGM || !message.getFlag?.(ID, "unseen")) return;
  maskSender(html);
}
/** The card targets a creature this user owns: PF2e's target, or Toolbelt's Target Helper targets (uuids). */
function targetsMine(message) {
  const f = message.flags ?? {}, uuids = [f.pf2e?.context?.target?.token, f[ID]?.to, ...(f[TOOLBELT]?.targetHelper?.targets ?? [])].filter(u => typeof u === "string");
  return uuids.some(u => { try { return !!fromUuidSync(u)?.isOwner; } catch { return false; } });
}
/** B-8's mask: the sender reads "An unseen creature", with no portrait. */
function maskSender(html) {
  for (const el of html.querySelectorAll?.(".message-sender") ?? []) el.textContent = "An unseen creature";
  /* the header's portrait, whose picture and alt text are the creature's. PF2e 8.7.0 adds it in its own renderHTML after Foundry's render hooks
     have run (seen live 2026-11-15: gone at this hook, back once the card was drawn), so it is taken out again just after */
  const strip = () => { for (const el of html.querySelectorAll?.(".message-header .portrait, .message-header > img") ?? []) el.remove(); html.querySelector?.(".message-header")?.classList.remove("with-image"); };
  strip(); setTimeout(strip, 0);
}
const actWords = step => step.do === "draw" ? `drawing {their} ${step.itemName ?? "weapon"}` : step.do === "say" ? "giving {themself} up" : step.do === "command-animal" ? "commanding an animal" : step.do === "point-out" ? "pointing a creature out" : step.do === "stride" ? "{their} Stride" : step.do === "crawl" ? "{their} Crawl" : step.do === "stand" ? "standing up" : step.do === "drop-prone" ? "dropping prone" : step.do === "take-cover" ? "Taking Cover" : step.do === "interact" ? "{their} Interact" : step.do === "climb" ? "{their} Climb" : step.do === "burrow" ? "burrowing" : step.do === "release" ? "letting go of what {they} {holds|hold}" : step.do === "seek" ? "{their} Seek" : step.do === "spell" ? `casting ${step.itemName}` : step.do === "ability" ? `using ${step.itemName}` : step.do === "strike" ? `{their} ${step.itemName}` : "acting";
function savedDegree(message, tokenId) {
  for (const v of Object.values(message?.flags?.[TOOLBELT]?.targetHelper?.saveVariants ?? {})) { const s = v?.saves?.[tokenId]; if (s?.success in DEGREE) return DEGREE[s.success]; }
  return null;
}
/** Toolbelt's button that rolls this creature's save on the card in this page's chat log: the d20 for creatures no player owns, otherwise its row's own.
    Rows carry no token id, so they're matched in Toolbelt's own order for a GM (no player owner first, then by name; its createTargetsRows) and the name
    is checked. Null if it can't be found. */
async function saveButton(message, target, npc) {
  let el = null; for (let t = 0; t < 3000 && !(el = ui.chat?.element?.querySelector?.(`[data-message-id="${message.id}"]`)); t += 200) await new Promise(r => setTimeout(r, 200));
  if (!el) return null;
  if (npc) { const b = el.querySelector(".pf2e-toolbelt-target-rollSaves"); if (b) return b; }
  const toks = (message.flags?.[TOOLBELT]?.targetHelper?.targets ?? []).map(u => fromUuidSync(u)).filter(Boolean);
  const order = toks.map((t, k) => ({ t, k })).sort((a, b) => (a.t.hasPlayerOwner - b.t.hasPlayerOwner) || (a.t.name < b.t.name ? -1 : a.t.name > b.t.name ? 1 : a.k - b.k)).map(x => x.t);
  const rows = [...el.querySelectorAll(".pf2e-toolbelt-target-targetRows .target-row")], nameOf = r => r.querySelector(".name")?.textContent.trim() ?? "";
  let row = rows[order.findIndex(t => t.id === target.id)];
  if (!row || nameOf(row) !== target.name) { const same = rows.filter(r => nameOf(r) === target.name); row = same.length === 1 ? same[0] : null; }
  return row?.querySelector("[data-action=roll-save]") ?? null;
}
/** A player's own save, pressed in the save window (0.69.0, F14): their row's button on the card in their own chat log, clicked as they would, so their
    own dialog and dice choices hold. False when the row can't be found. */
export async function pressMySave(messageId, tokenId) {
  const message = game.messages.get(messageId), target = message && game.scenes.map(s => s.tokens.get(tokenId)).find(Boolean); if (!target?.actor?.isOwner) return false;
  const b = await saveButton(message, target, false); if (!b) return false;
  b.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); return true;
}
/** Is that creature's save on the card in yet, and which save is it? */
export function saveOnCard(messageId, tokenId) {
  const m = game.messages.get(messageId); if (!m) return { gone: true };
  return { done: savedDegree(m, tokenId) != null, stat: Object.values(m.flags?.[TOOLBELT]?.targetHelper?.saveVariants ?? {})[0]?.statistic ?? null };
}
/** The saves this user is waited on for, in the fights under way. */
export function mySaves() {
  const me = game.user, out = [];
  for (const combat of game.combats) { if (!combat.started) continue; const scene = sceneOf(combat); if (!scene) continue;
    /* one player is asked for each creature: the one it is the character of, else the first owner who is online (the runner waits for any owner) */
    const mine = id => { const a = scene.tokens.get(id)?.actor, base = scene.tokens.get(id)?.baseActor ?? a; if (!a) return false;
      const own = game.users.filter(u => !u.isGM && u.active && a.testUserPermission(u, "OWNER")); return (own.find(u => u.character?.id === base.id) ?? own.sort((x, y) => x.id < y.id ? -1 : 1)[0])?.id === me.id; };
    for (const x of savesWaiting(turns(combat).requests, mine, { round: combat.round, combatantId: combat.combatant?.id })) if (scene.tokens.get(x.token)) out.push({ ...x, combat: combat.id, name: scene.tokens.get(x.token).name, ...saveOnCard(x.message, x.token) }); }
  return out;
}
/** Roll a creature's save on the card through Toolbelt's own button, with the user's dialog rule (Shift flips it, as for Strikes), and wait for the result. */
async function rollSaveOnCard(message, target) {
  const npc = !target.actor?.hasPlayerOwner, button = await saveButton(message, target, npc);
  if (!button) throw new Error(`I couldn't find Toolbelt's save button for ${target.name} on the spell's card.`);
  button.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: !!game.user.settings?.showCheckDialogs }));
  for (let t = 0; t < 12000; t += 250) { await new Promise(r => setTimeout(r, 250)); const d = savedDegree(game.messages.get(message.id), target.id); if (d != null) return d; }
  return null;
}
const SAVE_WORD = s => s[0].toUpperCase() + s.slice(1);
/** A token taken off the map while a turn waits for its save (0.57.0, EB-46): the runner carries on at once, as a save landing would: a single
    target's step then stops with "is gone", an area's goes on without that row. Before, the request stayed in "saves" and the runner stayed busy. */
/** A troop loses a token at each threshold and the GM picks which (0.67.1). When it is the one a fight knows the troop by (its turn, label, memory and
    save row are all under that token's id), it takes another's place and that other one goes instead: the map looks the same and the fight loses
    nothing. False stops the removal asked for. Removing the whole troop still works: with no other left after a moment, this one goes too. Runs on
    the page that removes it. */
export function onPreTokenGone(tok, options = {}) {
  if (options[ID]?.troopDone || !tok?.parent || !partsOf(tok).length || !game.combats.some(c => c.combatants.some(x => tidOf(x) === tok.id))) return true;
  setTimeout(() => giveUpPart(tok).catch(e => { console.error(`${ID} | troop`, e); ui.notifications.error(`${tok.name}'s token wasn't removed: ${e.message}`); }), PART_WAIT);
  return false;
}
const PART_WAIT = 400;   /* the others of one removal are gone by then */
async function giveUpPart(tok) {
  const scene = tok.parent, now = scene.tokens.get(tok.id), other = partsOf(now)[0]; if (!now) return;
  if (!other) { await now.delete({ [ID]: { troopDone: true } }); return; }
  const { x, y, elevation } = other, level = levelOf(other) ? { level: levelOf(other).id } : {};
  await other.delete({ [ID]: { troopDone: true } });
  await scene.updateEmbeddedDocuments("Token", [{ _id: now.id, x, y, elevation, ...level }], { teleport: true });
}
export function onTokenGone(tok) {
  if (!isRunner() || !tok?.id) return;
  try { onOwedGone(tok, { removed: true }); } catch (e) { console.warn(`${ID} | left for the GM`, e); }
  for (const combat of game.combats.filter(c => c.started && sceneOf(c)?.id === tok.parent?.id)) {
    const r = currentRequest(combat);
    if (r?.state === "saves" && !running.has(r.id) && Object.values(r.log ?? {}).some(l => (l?.waiting ?? []).includes(tok.id))) doIt(combat, r.id, { resume: true }).catch(e => console.error(`${ID} | turn`, e));
  }
}
/* ---------- seen done (0.72.0): the runner's page watches chat, items and moves for what is still left to the GM ---------- */
/** The fight as owed.mjs reads it: whose turn, and the order. */
export const fightNow = combat => ({ round: combat.round, turn: combat.turn ?? 0, current: combat.combatant?.id ?? null, order: (combat.turns ?? []).map(c => ({ id: c.id })) });
/** Closed by a card a moment ago and not yet written: two cards in one instant never close the same line. */
const closingNow = new Set();
async function closeSeen(combat, key, rec, how, token) {
  const mark = `${key}.${token}${how === "x" || how === "f" ? ".x" : ""}`, change = closeChange(key, rec, how, { tokens: [token], at: Date.now() }); if (!Object.keys(change).length || closingNow.has(mark) || closingNow.has(`${key}.${token}`)) return;   /* a killing blow's own card still counts while "no longer needed" is on its way */
  closingNow.add(mark); try { await saveTurns(combat, change); } finally { closingNow.delete(mark); }
}
const owedOn = tok => { if (!isRunner() || !tok) return null; const combat = fightOn(tok.parent?.id); return combat && Object.keys(turns(combat).owed ?? {}).length ? combat : null; };
const cardOrigin = rec => rec.m ? game.messages.get(rec.m)?.flags?.pf2e?.origin?.uuid ?? null : null;
/** Damage or healing put on a creature from a chat card (PF2e's "damage taken" card): the line that asked for it is done, or the creature is the wrong one. */
export function onOwedCard(message) {
  if (!isRunner() || message.flags?.pf2e?.context?.type !== "damage-taken") return;
  const tok = game.scenes.get(message.speaker?.scene)?.tokens.get(message.speaker?.token), combat = owedOn(tok); if (!combat) return;
  const lead = leadOf(tok), card = readTaken(message, lead.id); if (!card) return;
  const list = owedAll(turns(combat), fightNow(combat)).filter(x => x.live).sort((a, b) => a.rec.at - b.rec.at).map(x => ({ key: x.key, rec: x.rec, origin: cardOrigin(x.rec) }));
  const hit = matchTaken(list, card, closingNow), rec = hit && turns(combat).owed[hit.close ?? hit.wrong]; if (!hit || (hit.wrong && wrongNow(rec))) return;   /* one mistake at a time: the first stays until it is undone or answered */
  const done = hit.close ? closeSeen(combat, hit.close, rec, card.id, lead.id) : saveTurns(combat, { [`owed.${hit.wrong}.bad`]: { t: lead.id, nm: lead.name, m: card.id, u: null } });
  done.catch(e => console.warn(`${ID} | left for the GM`, e));
}
/** That card taken back (PF2e's undo): what it closed is open again. */
export function onOwedCardUpdate(message, change) {
  if (!isRunner() || !foundry.utils.getProperty(change, "flags.pf2e.appliedDamage.isReverted")) return;
  const tok = game.scenes.get(message.speaker?.scene)?.tokens.get(message.speaker?.token), combat = owedOn(tok); if (!combat) return;
  const back = undoneChange(turns(combat).owed, message.id, leadOf(tok).id, { stands: !!tok.actor && !isDeadNow(tok.actor), live: key => { const x = turns(combat).owed[key]; return owedLive(x, turns(combat).requests?.[x.r], fightNow(combat)); } }); if (Object.keys(back).length) saveTurns(combat, back).catch(e => console.warn(`${ID} | left for the GM`, e));
}
/** A condition or an effect put on a creature. */
export function onOwedItem(item) {
  if (!isRunner() || !["condition", "effect"].includes(item?.type) || !item.actor) return;
  for (const combat of fights()) { const owed = turns(combat).owed; if (!owed) continue; const tok = tokenIn(combat, item.actor); if (!tok) continue;
    for (const x of owedAll(turns(combat), fightNow(combat))) if (x.open && openFor(x.rec).includes(tok.id) && (x.rec.s !== "choice" || ofThisTurn(x.req, fightNow(combat))) && seenCond(x.rec, { slug: item.slug, name: item.name, sourceId: item.sourceId }))
      closeSeen(combat, x.key, x.rec, "s", tok.id).catch(e => console.warn(`${ID} | left for the GM`, e)); }
}
/** A creature moved: a push or a pull she was asked to make, while it is still that monster's turn (later the creature walks by itself). Moved back to
    where it stood, the line is open again. */
export function onOwedMove(doc) {
  const combat = owedOn(doc); if (!combat) return; const tok = leadOf(doc), scene = sceneOf(combat), now = fightNow(combat);
  for (const x of owedAll(turns(combat), now)) { if (x.rec.k !== "move" || !x.rec.t.includes(tok.id) || !ofThisTurn(x.req, now)) continue;
    const by = scene.tokens.get(x.rec.by), [px, py] = squareOf(tok, scene); if (!by) continue; const at = { x: px, y: py, feet: feetBetween(by, tok, scene), by: squareOf(by, scene) };
    if (x.open && seenMove(x.rec, at)) closeSeen(combat, x.key, x.rec, "s", tok.id).catch(e => console.warn(`${ID} | left for the GM`, e));
    else if (x.rec.c?.[tok.id] === "s" && px === x.rec.p[0] && py === x.rec.p[1]) saveTurns(combat, { [`owed.${x.key}.c.${tok.id}`]: null }).catch(e => console.warn(`${ID} | left for the GM`, e)); }
}
/** Damage still owed to a monster that has died (owed again once it stands), or anything owed to a creature taken off the map, is no longer needed. */
export function onOwedFallen(actor, change) {
  if (!isRunner() || !foundry.utils.hasProperty(change ?? {}, "system.attributes.hp.value")) return; const dead = isDeadNow(actor);
  for (const combat of fights()) { const tok = turns(combat).owed ? tokenIn(combat, actor) : null; if (!tok) continue; if (dead) { onOwedGone(tok); continue; }
    const back = standsAgain(owedAll(turns(combat), fightNow(combat)), tok.id); if (Object.keys(back).length) saveTurns(combat, back).catch(e => console.warn(`${ID} | left for the GM`, e)); }
}
function onOwedGone(tok, { removed = false } = {}) {
  const combat = owedOn(tok); if (!combat) return; if (!removed && !(tok.actor && isDeadNow(tok.actor))) return;
  for (const x of owedAll(turns(combat), fightNow(combat))) if (x.open && openFor(x.rec).includes(tok.id) && (removed || x.rec.s === "dmg")) closeSeen(combat, x.key, x.rec, removed ? "x" : "f", tok.id).catch(e => console.warn(`${ID} | left for the GM`, e));
}
/** Her Done or Skip on a line, or "right": the warning on it was no mistake. From any GM's page. */
export async function closeOwed(combat, key, how) {
  if (!game.user.isGM) throw new Error("Only a GM can do this."); const [mark, said] = { done: ["d", "Done"], skip: ["k", "Skip"], right: ["right", "Not a mistake"] }[how] ?? []; if (!mark) throw new Error(`Done or Skip, not "${how}".`);
  const rec = turns(combat).owed?.[key], change = closeChange(key, rec, mark, { at: Date.now(), user: game.user.name }); if (!Object.keys(change).length) return false;   /* closed a moment ago, by the module or another GM */
  const r = turns(combat).requests?.[rec.r];
  await saveTurns(combat, { ...change, ...(r ? { [`requests.${rec.r}.presses.${Date.now()}`]: { do: said, owed: key, user: game.user.name, pos: rec.i + 1 } } : {}) });
  return true;
}
/** Auto goes on by itself once everything a step left her is dealt with (0.72.0): it waited for nothing else. The last step's: Auto ends the turn, as it
    would have. Without Auto the turn waits for her press, as ever. */
const settlingOwed = new Set();
async function owedSettled(combat) {
  if (!isRunner() || !combat?.started || !combat.combatant) return;
  const t = turns(combat), cur = currentRequest(combat), r = cur ?? finishedOf(t.requests, combat.round, combat.combatant.id); if (!r?.id || !(r.pos > 0)) return;
  const waits = cur ? r.state === "ready" && r.gmWait && !r.hold : r.state === "done" && r.gmEnded, tok = sceneOf(combat)?.tokens.get(r.tokenId), key = `${r.id}.${r.pos}`;
  if (!waits || !tok?.getFlag(ID, "auto") || running.has(r.id) || settlingOwed.has(key) || !stepSettled(t, r.id, r.pos - 1)) return;
  const changing = x => x.ask || x.edit || Object.values(x.edits ?? {}).some(e => e?.pos === x.pos); if (changing(r)) return;   /* she is changing the plan here, or cut it short here: the going on is hers */
  settlingOwed.add(key);
  try {
    if (!cur) { await save(combat, r.id, { gmEnded: false, autoEnd: true }); return endAfter(combat, r.id); }
    await pauseBetween(combat, r.id);
    const n = request(combat, r.id); if (n?.state !== "ready" || !n.gmWait || n.hold || changing(n) || (n.pos ?? 0) !== r.pos || turnMovedOn(combat, n) || !tok.getFlag(ID, "auto") || !stepSettled(turns(combat), r.id, r.pos - 1)) return;   /* read again: a Hold, a press or a line opened again in the pause */
    await save(combat, r.id, { gmWait: false }); startAuto(combat, { ...request(combat, r.id), id: r.id }, tok);
  } finally { settlingOwed.delete(key); }
}
const owedLater = combat => { owedSettled(combat).catch(e => console.error(`${ID} | left for the GM`, e)); };
/** The save stage: the target's save from its row, rolled by the module for a creature no player owns, one whose player is offline, or when the GM pressed
    Roll it for them; otherwise "wait" for the player. "saved" once it's in. */
async function awaitSave(combat, id, i, step, tok, target) {
  const get = () => request(combat, id).log?.[i] ?? {}, card = game.messages.get(get().cast?.message);
  if (!card) { await addNote(combat, id, `${step.itemName}'s card is gone, so I can't read ${step.target}'s save.`); return "ask"; }
  if (!card.flags?.[TOOLBELT]?.targetHelper) { await save(combat, id, { log: { [i]: { noRows: true } }, note: joinNote(combat, id, noRowsWhy(step)) }, owe(combat, id, i, { s: "norows", it: step.itemName, to: target, by: tok, m: card.id, h: true })); return "gm"; }
  let degree = savedDegree(card, target.id);
  if (degree == null) {
    const asked = !!request(combat, id).rollFor?.[target.id], npc = !target.actor?.hasPlayerOwner, rolled = get().rollStarted ?? 0;
    if (asked || (!rolled && (npc || !ownerOnline(target.actor)))) {
      if (!stepGate("save", id)) return "stopped";
      if (!(await ensureScene(combat, tok) && tok.object)) throw new Error(cantOpen());
      await saveTurns(combat, { [`requests.${id}.log.${i}.rollStarted`]: rolled + 1, [`requests.${id}.log.${i}.waiting`]: [target.id], ...(asked ? { [`requests.${id}.rollFor.${target.id}`]: null } : {}) });
      degree = await watched(() => rollSaveOnCard(card, target));
    }
  }
  if (degree == null) { if (!get().waiting) await save(combat, id, { log: { [i]: { waiting: [target.id] } } }); return "wait"; }
  /* Moment F after the result (0.38.0): the reactions to it, before the damage; one may change the degree */
  let stopAfter = false, rolled = degree;
  { const fa = await saveAfter(combat, id, i, step, tok, { [target.id]: degree }); if (typeof fa === "string") return fa; degree = fa.saves[target.id] ?? degree; stopAfter = fa.stop; }
  /* 0.73.0 (the bug check): a hero point spent while those reactions were asked: the card's result now, unless a reaction changed it */
  { const now = savedDegree(game.messages.get(card.id) ?? card, target.id); if (now != null && now !== rolled && degree === rolled) degree = rolled = now; }
  /* 0.64.0 (review 1, 2): handed to the Conditions Manager, the result is its job (it reads the row's degree); a reaction that changed the degree is the GM's */
  const handed = !!get().cast?.handed, m = card.id, ow = { it: step.itemName, to: target, by: tok, m };
  const mine = handed ? degree !== rolled ? { ...ow, s: "rule", w: `A reaction made ${target.name}'s save against ${step.itemName} a ${CHECK_OUTCOMES[degree]}, but the Conditions Manager applied the rolled ${CHECK_OUTCOMES[rolled]}: put it right from its card.` } : null
    : !rollsDamage(step) ? { ...ow, s: "result", n: degree, w: SAVE_WORD(step.save), h: true } : riderOwed(step, tok, { ...ow, dg: { [target.id]: CHECK_OUTCOMES[degree] } });
  const gm = handed && degree === rolled && !settles() ? `The Conditions Manager applies ${target.name}'s ${CHECK_OUTCOMES[degree]} against ${step.itemName}: its line on the card says what it did.` : null;
  /* the result, a Roll it for them it made unnecessary, and the GM's note in one save */
  await saveTurns(combat, { [`requests.${id}.log.${i}.save`]: { degree, ...(degree !== rolled ? { rolled } : {}) }, [`requests.${id}.log.${i}.waiting`]: null, [`requests.${id}.rollFor.${target.id}`]: null, ...(gm ? { [`requests.${id}.note`]: joinNote(combat, id, gm) } : {}), ...owe(combat, id, i, mine) });
  rerolled(combat, game.messages.get(card.id) ?? card);
  return stopAfter ? "stopped" : "saved";
}
/* ---------- saves the Conditions Manager answers (0.73.0) ---------- */
/** An answer from another module, never waited for past `ms`: null when it doesn't come. */
const answered = (ask, ms) => { let t; return Promise.race([Promise.resolve(ask), new Promise(done => { t = setTimeout(done, ms, null); })]).finally(() => clearTimeout(t)); };
const settles = () => typeof cmApi()?.saveSettled === "function", ANSWER_MS = 6000;
/** Once every save of a step handed to the Conditions Manager is in, what it did is read back from the card (`saveSettled`), so nothing is said to be done
    that wasn't: its words go in the note, what it leaves (and what the text gives whatever the save) is a line for the GM, and a creature it didn't answer
    for is a line that holds the turn. saves: { tokenId: degree }. Reading again changes nothing, so a reload may run it twice. */
async function settleSaves(combat, id, i, step, tok, saves) {
  const cm = cmApi(), rec = request(combat, id).log?.[i] ?? {}, scene = sceneOf(combat), m = rec.cast?.message, ids = Object.keys(saves).filter(t => saves[t] != null && scene.tokens.get(t)), wait = Math.min(20000, ANSWER_MS + 1500 * (ids.length - 1));
  const got = Object.fromEntries(await Promise.all(ids.map(async t => [t, await answered(cm?.saveSettled?.(m, t, { stat: step.save, wait, base: rollsDamage(step) }), wait + 3000).catch(e => { console.warn(`${ID} | save settled`, e); return null; }) ?? null])));
  const of = list => list.map(t => scene.tokens.get(t)), dg = Object.fromEntries(ids.map(t => [t, CHECK_OUTCOMES[saves[t]]])), ow = { it: step.itemName, by: tok, m, dg }, late = ids.filter(t => !got[t]), specs = [];
  if (late.length) specs.push({ ...ow, s: "result", d: "late", to: of(late), h: true, how: "The Conditions Manager didn't answer." });
  const words = new Map(); for (const t of ids) { const w = (got[t]?.left ?? []).join(" "); if (w) words.set(w, [...(words.get(w) ?? []), t]); }
  let k = 0; for (const [w, list] of words) specs.push({ ...ow, s: "beyond", d: `left${k++}`, n: 1, to: of(list), w });
  const item = itemOfStep(step, tok), asText = html => plainText(html, localize, { level: tok.actor?.level ?? null, rank: step.rank ?? null }), raw = localized(item?.system?.description?.value), more = item && !DRAIN_SPELLS[step.item] ? unconditional(asText(noLists(raw))) : "";
  const none = more ? unaffected(asText(raw)) : [], always = ids.filter(t => !none.includes(saves[t]));
  if (more && always.length) specs.push({ ...ow, s: "beyond", d: "always", n: 1, to: of(always), w: more });
  /* its damage has no share a result gives it (Hallucinatory Breath: a save with no "basic" in PF2e's data): never dropped without a word */
  if (step.damaging && !rollsDamage(step) && ids.length) specs.push({ ...ow, s: "rule", d: "damage", to: of(ids), h: true, w: `${step.itemName}'s damage is left to you: roll it from the card, which says who takes it, how much and when (${ids.map(t => `${scene.tokens.get(t).name}: ${CHECK_OUTCOMES[saves[t]]}`).join(", ")}).` });
  const on = ids.flatMap(t => got[t]?.on ?? []).join(" ");
  await save(combat, id, { log: { [i]: { settled: Object.fromEntries(ids.map(t => [t, got[t] ? (got[t].on ?? []).join(" ") || "nothing" : "no answer"])) } }, ...(on ? { note: joinNote(combat, id, on) } : {}) }, owe(combat, id, i, specs));
}
/** The item a step uses: its ability or its spell. */
const itemOfStep = (step, tok) => step.do === "ability" ? abilityList(tok.actor).find(a => a.id === step.item)?.item : spellFor(tok.actor, step)?.spell;
/** The spell as it is rolled (0.46.0): at the rank it was cast at; missiles with one missile's formula times their count; a healing spell's variant by
    its overlay. Null when the missiles' formula can't be multiplied. */
function spellToRoll(spell, step) {
  if (step.mode === "missiles") {
    const k = Object.keys(spell.system.damage ?? {})[0], f = missileFormula(spell.system.damage?.[k]?.formula, step.missiles); if (!f) return null;
    return spell.clone({ [`system.damage.${k}.formula`]: f, "system.location.heightenedLevel": step.rank });
  }
  if (step.overlay) return spell.loadVariant?.({ castRank: step.rank, overlayIds: [step.overlay] }) ?? null;   /* a healing variant (0.46.0), Heal or Harm's damage by actions (0.47.0) */
  return (step.rank !== spell.rank ? spell.loadVariant?.({ castRank: step.rank }) : null) ?? spell;
}
/* what the GM still applies by hand is a line on her card with a Select button (0.72.0): PF2e's Apply buttons act on the selected tokens, and at 0.46.0's
   live test all six monsters took the party's damage twice */
const cardOwed = (step, tok, target, m) => ({ s: step.area ? "place" : "card", it: step.itemName, to: target, by: tok, m, h: true, ...(step.area ? { w: `${step.area.size}-foot ${step.area.type}${target ? ` aimed at ${target.name}` : ""}` } : {}) });
/** An effect the module couldn't put on (not found, or it asks a choice). `d`: each creature's is its own line. */
const effectOwed = (step, tok, who, m, put) => ({ how: put === "choice" ? "It asks a choice." : put === "missing" ? "The module couldn't find it: if the card has no button for it, put it on by hand." : "", s: "effect", d: who.id, it: step.itemName, w: step.effectName ?? "its effect", to: who, by: tok, m, on: [step.effect, String(step.effectName ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")].filter(Boolean) });
const noRowsWhy = step => `${step.itemName}'s card has no target rows: is Toolbelt's Target Helper on?`;
/** What a follow-up's check leaves her (`followUpOutcome`'s `gm`): a push or a pull with where the creature stands now, a choice, or its own words. */
function followUpOwed(combat, step, tok, target, rec, o) {
  const ow = { it: step.itemName, by: tok, m: rec.check?.message, h: true }, deg = rec.check?.degree, scene = sceneOf(combat);
  if (deg >= 2 && (step.check === "shove" || step.check === "reposition")) { const [x, y] = squareOf(target, scene); return { ...ow, s: step.check === "shove" ? "push" : "pull", to: target, n: deg === 3 ? 10 : 5, p: [x, y, feetBetween(tok, target, scene), ...squareOf(tok, scene)] }; }
  if (deg === 0 && step.check === "grapple") return { ...ow, s: "choice", to: tok, w: target.name, n: rec.held ? 1 : 0, on: ["grabbed", "prone"] };
  return { ...ow, s: "rule", to: step.check === "grapple" ? target : tok, w: followUpOutcome(step.check, deg, { held: !!rec.held, who: target.name, me: tok.name, forms: P(tok, combat) }).gm };
}
/** Before a spell is cast (0.70.0): the caster's own flat checks (`castFlats`). PF2e rolls none, and the Conditions Manager leaves the runner's monsters
    to this module. "cast" when it may go on; "next" when one failed (the spell is lost: its actions and its slot or use are spent, and no card is
    posted). Since 0.73.0 a power owes the same two for its own traits (manipulate while grabbed, auditory while deafened): its action is spent and nothing is
    posted, so PF2e counts no use and starts no recharge. A check a reload cut off is read back from its own card in chat; with no card it was never shown, and is rolled. A sustained spell isn't cast again, so it owes none. */
async function castChecks(combat, id, i, step, tok) {
  const get = () => request(combat, id).log?.[i] ?? {}, isAb = step.do === "ability"; if (step.sustain || get().castStarted || (isAb && (get().started || get().posted || get().flatStarted || ["check", "hold", "retch", "escape"].includes(step.mode)))) return "cast";   /* a follow-up of its own hit, Retch and Escape owe none */
  const ab = isAb ? abilityList(tok.actor).find(x => x.id === step.item) : null, found = isAb ? { entry: null, spell: { system: { traits: { value: [...(ab?.traits ?? ab?.item?.system?.traits?.value ?? []), ...(step.mode === "drink" ? ["manipulate"] : [])] } } } } : spellFor(tok.actor, step); if (!found) throw new Error(`${tok.name} has no ${step.itemName} now.`);
  const { entry, spell } = found, a = tok.actor, flats = castFlats({ spell: !isAb, stupefied: a.getCondition?.("stupefied")?.value ?? 0, grabbed: !!a.hasCondition?.("grabbed"), deafened: !!a.hasCondition?.("deafened"), traits: [...(spell.system?.traits?.value ?? [])] });
  for (;;) {
    /* before every roll and before the slot goes: Play it myself, Hold and a turn that moved on all stop it here */
    const r = request(combat, id); if (!r || turnMovedOn(combat, r)) return "castGone"; if (r.state === "manual") return "next"; if (r.hold) return "castHeld";
    let now = nextCastFlat(get(), flats);
    if (now === "cast") return now;
    const shown = why => game.messages.contents.findLast(m => { const o = m.flags?.[ID]?.ownFlat; return o?.id === id && o.i === i && o.why === why; })?.rolls?.[0]?.total ?? null;
    if (now === "ask") now = { roll: { ...flats.find(x => get().own?.[x.why] && get().own[x.why].ok == null) ?? Object.entries(get().own).filter(([, o]) => o.ok == null).map(([why, o]) => ({ why, dc: o.dc }))[0] } };
    if (now === "lost" && isAb) return "next";
    if (now === "lost") {
      if (get().ownSpent === "going") { await addNote(combat, id, `The page reloaded while ${step.itemName} was being taken off {their} sheet: check that its slot or use is spent.`); await save(combat, id, { log: { [i]: { ownSpent: "done" } } }); }
      if (get().ownSpent) return "next";
      await save(combat, id, { log: { [i]: { ownSpent: "going" } } });   /* marked first: spent once, never twice */
      try { await watched(() => entry.cast(spell, { rank: step.rank, consume: true, message: false })); await save(combat, id, { log: { [i]: { ownSpent: "done" } }, note: joinNote(combat, id, `Its actions and its slot or use are spent.`) }); }
      catch (e) { console.error(`${ID} | lost spell`, e); await addOwed(combat, id, i, { s: "sheet", it: step.itemName, to: tok, by: tok }); }
      return "next";
    }
    if (!stepGate("own-flat", id)) return "stopped";
    const { why, dc } = now.roll;
    await save(combat, id, { log: { [i]: { own: { [why]: { dc } } } } });
    const total = shown(why) ?? await watched(async () => { const r = await new Roll("1d20").evaluate(); await r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `Flat check, DC ${dc} (${why}, ${isAb ? `using ${esc(step.itemName)}` : "casting a spell"}): ${r.total >= dc ? "passed" : `failed, the ${isAb ? "action" : "spell"} is lost`}`, flags: { [ID]: { ownFlat: { id, i, why } } } }); return r.total; }), ok = total >= dc;
    await save(combat, id, { log: { [i]: { own: { [why]: { dc, total, ok } } } } });
    if (!ok) await addNote(combat, id, `${step.itemName} is lost: {they} {is|are} ${why} and failed the DC ${dc} flat check to ${isAb ? "use" : "cast"} it (${total}).${isAb ? " The action is spent; its use, if it has a limit, wasn't counted: yours to rule if it should be." : ""}`);
  }
}
async function runSpell(combat, id, i, step, tok, target) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {};
  /* 0.73.0: a power that asks one creature a save runs the same stages: its card posted as from its sheet, its damage the card's own link */
  const isAb = step.do === "ability", ab = isAb ? abilityList(tok.actor).find(a => a.id === step.item) : null;
  const found = isAb ? (ab?.item ? { entry: null, spell: ab.item } : null) : spellFor(tok.actor, step); if (!found) throw new Error(`${tok.name} has no ${step.itemName} now.`);
  const { entry, spell } = found;
  for (let guard = 0; guard < 12; guard++) {
    const now = nextSpell(get(), { mode: step.mode, flat: step.flat ?? 0, apply: applySetting(), damaging: step.damaging, basic: step.basic, effect: !!step.effect, effectOnFail: !!step.effectOnFail, shares: step.shares ?? null, settle: settles() });
    if (now === "next" || now === "gm" || now === "ask") return now;
    if (now === "save" && (get().spared ?? []).includes(target?.id)) { await record({ save: { degree: null, spared: true } }); return "next"; }   /* Skeptic's Defense (0.38.0): it ignores the spell */
    if (now === "save") { const s = await awaitSave(combat, id, i, step, tok, target); if (s === "saved") continue; return s; }
    if (now === "settle") { await settleSaves(combat, id, i, step, tok, { [target.id]: get().save?.degree }); continue; }
    if (!stepGate(now, id)) return "stopped";
    if (now !== "apply" && now !== "effect" && !(await ensureScene(combat, tok) && tok.object && (!target || target.object))) throw new Error(cantOpen());   /* applying needs no canvas */
    const pending = openBox(tok.id, { all: true });
    try {
      if (now === "cast") {
        if (step.needsHold && !holdsNow(combat, tok, target) && !maybeHeld(combat, tok, target)) return "noHold";   /* the Grab before it failed, or the grip is broken */
        if (target) aimAt(target); else stopAiming();   /* Toolbelt puts a row on the card for each of the runner's targets */
        /* 0.64.0: a single-target save spell's result is the Conditions Manager's when it takes the job now (its degree's damage and conditions) */
        const handed = !!step.cm && step.mode === "save" && !step.effectOnFail && !step.castOverlay && cmDoes(isAb ? "powerSaves" : "spellSaves");   /* review 6, 7: as the plan said, and not Lay on Hands' or Heal's own variants (their effect and damage are this module's) */ if (handed) { pending.handOver = isAb ? "powerSaves" : "spellSaves"; pending.handBase = rollsDamage(step); }
        await record({ castStarted: true });
        if (isAb) {
          const message = await watched(() => game.pf2e.rollItemMacro(spell.uuid, null)); if (!message?.id) throw new Error(`${step.itemName}'s card didn't come.`);
          await save(combat, id, { log: { [i]: { cast: { message: message.id, ...(handed ? { handed: true } : {}) } } } }, step.rest?.length ? owe(combat, id, i, { s: "rule", d: "rest", it: step.itemName, to: tok, by: tok, m: message.id, w: `${step.itemName} can also take ${listWords(step.rest.map(l => sceneOf(combat).tokens.get(tokenIdOf(combat, request(combat, id), l))?.name ?? l))}, held too: roll that save and apply it from its card.` }) : {});
          await startRecharge(combat, id, i, ab, tok, record, get).catch(e => unkept(combat, id, e, `when ${step.itemName} can be used again: hold it back yourself until then`, i));
          continue;
        }
        /* 0.47.0 (P-2): Heal or Harm at a foe is cast as its own variant ("vs. Undead", "vs. Living"), so its card shows that version and its save */
        const cast = step.castOverlay && step.overlay ? spell.loadVariant?.({ castRank: step.rank, overlayIds: [step.overlay] }) ?? spell : spell;
        const message = await watched(async () => { const card = waitFor(pending, "spell-cast"); await entry.cast(cast, { rank: step.rank, consume: !step.sustain }); return card; });   /* a Sustain spends no slot (0.46.0) */
        if (cast !== spell) await variantRows(message, step.overlay);
        /* the record and the GM's instruction in one save, so a reload can't keep one without the other */
        await save(combat, id, { log: { [i]: { cast: { message: message.id, ...(handed ? { handed: true } : {}) } } } }, step.mode === "card" ? owe(combat, id, i, cardOwed(step, tok, target, message.id)) : {});
        await noteSustain(combat, tok, step, spell).catch(e => unkept(combat, id, e, `that ${step.itemName} is being sustained: end it yourself when it isn't`, i));
      } else if (now === "flat") {
        await record({ flatStarted: true });
        const roll = await watched(async () => { const r = await new Roll("1d20").evaluate(); await r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `Flat check, DC ${step.flat}` }); return r; });
        await record({ flat: { dc: step.flat, total: roll.total, ok: roll.total >= step.flat } });
        if (roll.total < step.flat) await addNote(combat, id, `${step.itemName} at ${step.target} failed its DC ${step.flat} flat check (${roll.total}): it doesn't affect them.`);
      } else if (now === "effect") {
        /* a buff (0.47.0, P-1, Rhea: "Apply them automatically"): its spell effect on its target, or on itself; Lay on Hands' on its friend or the undead
           foe that failed its save. Once: PF2e's own card may already have put it on. */
        const who = target ?? tok, on = who.actor; if (!on) return "ask";
        await record({ effectStarted: true });
        const put = await putEffect(on, step, { self: who === tok, spell: { tok, item: spell, rank: step.rank } });
        if (put === "immune") { await addNote(combat, id, `${who.name} is immune to ${step.itemName} (${immuneTo(on, spell)}), so it did nothing.`); await record({ effected: true, effectOn: [] }); continue; }
        if (put !== "on") { await save(combat, id, { log: { [i]: { effected: true, effectOn: [] } } }, owe(combat, id, i, { ...effectOwed(step, tok, who, get().cast?.message, put), h: step.mode === "buff" })); if (step.mode === "buff") return "gm"; continue; }
        await record({ effected: true, effectOn: [who === tok ? "itself" : step.target ?? who.name] });
      } else if (now === "attack") {
        aimAt(target); await record({ started: true });
        const { message, roll } = await watched(async () => { const card = waitForAny(pending, ["spell-attack-roll", "attack-roll"]), roll = await spell.rollAttack(clickWith("showCheckDialogs"), (step.variant ?? 0) + 1); return { message: await card, roll }; });
        const rolled = roll?.degreeOfSuccess ?? message.rolls?.[0]?.degreeOfSuccess ?? null;
        if (rolled == null) { await addNote(combat, id, `${step.itemName}'s attack card has no result (did it have a target?).`); return "ask"; }   /* never a silent critical miss */
        const mirror = await mirrorVia(combat, id, target, rolled, tok, message), degree = mirror.degree;   /* 0.64.0: an image may take the hit */
        const ow = { it: step.itemName, to: target, by: tok, m: message.id, n: degree }, gm = degree < 2 ? null : !step.damaging ? { ...ow, s: "hit", h: true } : step.critText ? { ...ow, s: "beyond", dg: { [target.id]: OUTCOMES[degree] } } : null;
        const words = degree === 3 && step.damaging && applySetting() ? `${step.itemName} critically hit ${target.name}: its damage is doubled.` : null;
        await save(combat, id, { log: { [i]: { attack: { message: message.id, degree, ...(mirror.why ? { mirror: { why: mirror.why, rolled } } : {}) } } }, ...(words ? { note: joinNote(combat, id, words) } : {}) }, owe(combat, id, i, gm));
      } else if (now === "damage") {
        /* a spell attack's hit (0.27.0): Shield Block against its physical damage, asked before the damage as for a Strike */
        if (step.mode === "attack") { let hr; try { hr = await hitGate(combat, id, i, step, tok, target, { melee: false, strike: false, magic: true, damageTypes: Object.values(spell.system.damage ?? {}).map(d => d?.type).filter(Boolean), kind: step.itemName }, get); } catch (e) { console.error(`${ID} | reactions`, e); hr = null; await addNote(combat, id, `I couldn't ask the reactions to ${step.itemName}'s hit (${e.message}); damage went ahead.`); }
          if (hr === "manual") return "next"; if (hr === "held" || hr === "gone" || hr === "ask" || hr === "stopped") return hr; if (hr === "missed") continue; }   /* review 1 (0.37.0): Whisper of Warning can make it a miss */
        aimAt(target); await record({ damageStarted: true });
        const magic = !isAb || isMagical(spell);
        /* the damage at the rank it was cast at (PF2e reads that from the card's button, which a script has none of) */
        const message = isAb ? await watched(() => rollInlineDamage(game.messages.get(get().cast.message), step.damageAt ?? 0, tok)) : await watched(async () => { const card = waitFor(pending, "damage-roll"); const v = spellToRoll(spell, step); if (!v) throw new Error(`I couldn't work out ${step.itemName}'s ${step.mode === "heal" ? "healing" : "damage"} for ${step.missiles ?? 0} missiles.`); await v.rollDamage(clickWith("showDamageDialogs"), step.mode === "attack" ? step.variant ?? 0 : undefined); return card; });
        const total = Math.max(0, Math.floor(message.rolls?.[0]?.total ?? 0));
        await save(combat, id, { log: { [i]: { damage: { message: message.id } } } }, applySetting() ? {} : step.mode === "heal" ? owe(combat, id, i, { s: "heal", it: step.itemName, to: target, by: tok, m: message.id, n: total }) : oweDamage(combat, id, i, step, tok, target, message, { share: spellMultiplier(step, get()), how: get().shieldBlock ? blockHow(target) : "" }));   /* PF2e rolls a spell attack's damage as a hit: her line says to double it */
        if (step.mode === "heal" && !applySetting()) continue;
        if (applySetting()) await markApplied(message);
        else { const hb = await harmByHand(combat, id, i, tok, [{ target, hit: Math.floor((message.rolls?.[0]?.total ?? 0) * spellMultiplier(step, get())), block: !!get().shieldBlock, types: typesOf(message.rolls?.[0]), attack: step.mode === "attack", strike: false, magic }]); if (hb === "manual") return "next"; if (hb === "held" || hb === "gone" || hb === "stopped") return hb; }
      } else if (now === "apply" && step.mode === "heal") {
        /* healing (0.46.0): a negative amount, which PF2e's applyDamage takes as healing received (its healing bonuses apply) */
        const message = game.messages.get(get().damage.message), roll = message?.rolls?.[0]; if (!roll) return "ask";
        await record({ applying: true }); const was = hpNow(target), dying = !!target.actor?.hasCondition?.("dying");
        await watched(() => target.actor.applyDamage({ damage: -Math.max(0, Math.floor(roll.total)), token: target, item: spell }));
        await record({ applied: true, hp: [was, hpNow(target)], healed: hpNow(target) - was });
        /* 0.47.0 live test: healing itself isn't news to the look before its next action (it asked again, "They regained HP") */
        if (target?.id === tok.id && request(combat, id).seen) await saveTurns(combat, { [`requests.${id}.seen.me.hp`]: (tok.actor.hitPoints?.value ?? 0) + (tok.actor.hitPoints?.temp ?? 0) });
        if (dying) await addNote(combat, id, `${target.name} was dying: check Dying and Wounded now that ${target.name} is back above 0 HP.`);
      } else if (now === "apply") {
        const message = game.messages.get(get().damage.message), roll = message?.rolls?.[0]; if (!roll) return "ask";
        const mult = spellMultiplier(step, get()), hit = Math.floor(roll.total * mult), hg = await harmGate(combat, id, i, tok, [{ target, hit, types: typesOf(roll), attack: step.mode === "attack", strike: false, magic: !isAb || isMagical(spell) }]);   /* Glimpse of Redemption (0.27.0) */
        if (hg === "manual") return "next"; if (hg === "held" || hg === "gone" || hg === "stopped") return hg;
        const hm = harmFor(combat, id, i, target, hit);
        await record({ applying: true }); const was = hpNow(target);
        const guard = await armGuard(dropGuard(combat, id, i, target));   /* Moment D (0.38.0): armed even when nothing is applied, so an unneeded one is given back (review 5) */
        const dealt = hm.repent ? null : await dealing(target, () => watched(() => applyFromCard(message, roll, target, mult, !!get().shieldBlock || hm.spellBlock, hm)), guard);
        if (guard) await afterDrop(combat, id, i, tok, target, guard, { was, dealt });   /* before the step is recorded applied: a reload can't skip it (review 6) */
        await record({ applied: true, hp: [was, hpNow(target)], dealt });
        await afterHarm(combat, id, i, tok, target, { hit, was, dealt, block: !!get().shieldBlock || hm.spellBlock });
        if (target.actor?.isOfType?.("character") && target.actor.hitPoints?.value === 0) await addNote(combat, id, `${target.name} is at 0 HP. If you undo this, PF2e restores the HP but you still need to remove Wounded and Prone and put their initiative back.`);
      }
    } finally { closeBox(pending); }
  }
  return "ask";
}
/* ---------- areas (Rhea, 2026-11-07) ----------
   The module places PF2e's own area for a monster's area spell: the Region PF2e's Place button makes (placeRegionFromItem in 8.7.0: a circle for a burst,
   a 90° cone, a line one square wide, an emanation round the caster's token, "coverage" highlighting, PF2e's messageId, origin and areaShape flags, which
   Visioner reads to give each creature its cover on the Reflex save from the area's origin). Who it catches is decided by Foundry's own test of each
   square's centre (what the highlighted squares show), and line of effect is stopped only by solid walls, never trunks. */
const SOLID_SIGHT = (CONST.EDGE_SENSE_TYPES ?? CONST.WALL_SENSE_TYPES).NORMAL, SOLID_MOVE = CONST.WALL_MOVEMENT_TYPES.NORMAL;
/** Solid walls, in squares: ones that block both movement and sight. Never Survey Sheet's trunks (they give cover to the save instead), never an open door. */
function solidWalls(scene, lv = null) {
  const g = scene.grid.size, X = scene.dimensions.sceneX, Y = scene.dimensions.sceneY;
  return wallsOn(scene, lv).filter(w => w.move === SOLID_MOVE && w.sight === SOLID_SIGHT && w.flags?.["lythara-survey-sheet"]?.enc !== "trunk" && !(w.door && w.ds === CONST.WALL_DOOR_STATES.OPEN))
    .map(w => [[(w.c[0] - X) / g, (w.c[1] - Y) / g], [(w.c[2] - X) / g, (w.c[3] - Y) / g]]);
}
/** A shape in squares (area.mjs's shapeOf) as a Region shape in pixels. A token shape's width and height stay in squares. */
function shapePx(shape, scene, tok) {
  const g = scene.grid.size, X = scene.dimensions.sceneX, Y = scene.dimensions.sceneY, out = { ...shape };
  if ("x" in shape) { out.x = X + shape.x * g; out.y = Y + shape.y * g; }
  for (const k of ["radius", "length"]) if (k in shape) out[k] = shape[k] * g;
  if (shape.type === "line") out.width = shape.width * g;
  if (shape.type === "emanation") { delete out.x; delete out.y; out.base = { ...shape.base, x: X + shape.base.x * g, y: Y + shape.base.y * g, shape: tok.shape }; }
  return out;
}
/** What an aim covers and catches on the scene as it stands, writing nothing: a Region made in memory only, Foundry's own test on each square's centre.
    from: { square, size } where the caster stands (after a move earlier in the plan). */
/** The creatures an area could catch, as `coverage` tests them (a creature off the grid by its containment test points). from: where the caster stands. */
function coverCreatures(scene, tok, from) {
  const g = scene.grid.size, X = scene.dimensions.sceneX, Y = scene.dimensions.sceneY;
  const points = t => t.getContainmentTestPoints({ x: t.x, y: t.y, elevation: t.elevation, width: t.width, height: t.height, depth: t.depth, shape: t.shape }).map(p => [(p.x - X) / g, (p.y - Y) / g]);
  return scene.tokens.contents.filter(t => t.actor?.isOfType?.("creature") && !t.actor.isDead && !isBelow(t) && !isPart(tok, t) && floorsMeet(tok, t)).map(t => ({ id: t.id, square: t.id === tok.id ? from.square : squareOf(t, scene), size: sizeOf(t), ...spanOf(t, t.id === tok.id ? from.elev : null, tok), ...(t.id !== tok.id && offGrid(t, scene) ? { points: points(t) } : {}) }));
}
function coverage(scene, tok, aim, from, fixed = {}) {
  const shape = shapePx(shapeOf(aim, from), scene, tok), doc = new foundry.documents.RegionDocument({ name: "area", shapes: [shape], levels: [] }, { parent: scene });
  const g = scene.grid.size, X = scene.dimensions.sceneX, Y = scene.dimensions.sceneY, covered = new Set();
  /* the same test as core's highlighted squares (Region#_getCoveredGridSpaceOffsets): a square's centre inside the shape, with its 0.75 px tolerance */
  for (const [x, y] of squaresNear(aim, from)) if (doc.polygonTree.testPoint({ x: X + (x + 0.5) * g, y: Y + (y + 0.5) * g }, 0.75)) covered.add(`${x},${y}`);
  /* a creature off the grid is tested where it really is, as Foundry tests a token against a placed Region (its containment test points), so the check
     and the area on the map agree; one on the grid by its squares, as before */
  const creatures = fixed.creatures ?? coverCreatures(scene, tok, from);
  const walls = fixed.walls ?? solidWalls(scene, levelOf(tok)), insideAt = ([x, y]) => doc.polygonTree.testPoint({ x: X + x * g, y: Y + y * g }, 0.75);
  /* height (0.13.0), from the ground of the caster's floor: a burst starts on that ground at its corner; a cone, line or emanation at the caster's height */
  const casterElev = Number(from.elev ?? heightOf(tok).elev) || 0, originElev = aim.type === "burst" ? 0 : aim.type === "emanation" ? spanOf(tok, casterElev) : casterElev;
  /* 0.67.1 (EB-87): a troop caught by any of its tokens is caught once: one save, one lot of damage */
  const ids = [...new Set(caughtBy(aim, covered, creatures, walls, tok.id, insideAt, originElev).map(id => { const t = scene.tokens.get(id); return t ? leadOf(t).id : id; }))].filter(id => id !== tok.id || !partsOf(tok).length);
  /* 0.67.0 (EB-85): a troop's emanation spreads from every one of its tokens */
  if (aim.type === "emanation" && !fixed.part) for (const at of partSquares(scene, tok, from)) { const more = coverage(scene, tok, aimArea({ type: "emanation", size: aim.size }, {}, at).aim, at, { ...fixed, creatures, walls, part: true });
    for (const id of more.ids) if (!ids.includes(id)) ids.push(id); }
  return { shape, covered, reachable: burstReachable(aim, walls), ids };
}
/** For the plan check: a troop's other tokens, as squares away from this one ({} for anything else). */
function partOffsets(tok, scene) {
  const parts = partsOf(tok); if (!parts.length) return {};
  const at = squareOf(tok, scene); return { parts: parts.map(t => { const [x, y] = squareOf(t, scene); return [x - at[0], y - at[1]]; }) };
}
/** Where a troop's other tokens stand when the one the runner moves stands at `from`: they come along with it (`bringParts`). */
function partSquares(scene, tok, from) {
  const at = squareOf(tok, scene), dx = from.square[0] - at[0], dy = from.square[1] - at[1];
  return partsOf(tok).map(t => { const [x, y] = squareOf(t, scene); return { ...from, square: [x + dx, y + dy], size: sizeOf(t) }; });
}
/** The plan check's view of an area: who it catches, as labels the monster may know. Allies the GM hid, and creatures it doesn't perceive, are caught but
    never named to the thinker; their token ids go on the step for the GM's card only. now: what `sense` gave. */
function areaCheck(combat, tok, req, now) {
  const allyLabel = new Map(Object.entries(alliesByLabel(combat, tok)).map(([l]) => [tokenIdOf(combat, req, l), l]));
  const enemyLabel = new Map(Object.entries(req.labels ?? {}).filter(([, id]) => canTarget(now.get(id)?.state)).map(([l, id]) => [id, l]));
  return (sp, aimStep, from, target) => {
    const r = aimArea(sp.area, aimStep, from, target); if (!r.ok) return r;
    const scene = sceneOf(combat), { ids: all, reachable } = coverage(scene, tok, r.aim, from);
    /* 0.67.0: whom the text leaves alone ("each enemy", "living creatures", "non-fey") isn't caught. A foe spared is told nothing of: it stays among the
       ones the thinker hears it catches, or a disguised undead would give itself away */
    const ids = sp.spares ? all.filter(x => !sparedBy(sp.spares, tok, scene.tokens.get(x))) : all;
    /* 0.66.1 (EB-64): the labels the thinker is told it catches test a Pointed-Out foe at its believed square; the area still hits where they really are */
    const pointed = [...now.values()].filter(o => o.pointed && enemyLabel.has(o.id)), told = pointed.length ? coverage(sceneOf(combat), tok, r.aim, from, { creatures: believedCreatures(coverCreatures(sceneOf(combat), tok, from), pointed) }).ids : all;
    if (!reachable) return { ok: false, reason: `a solid wall stands between it and the corner [${r.aim.corner[0]}, ${r.aim.corner[1]}], so the burst can't start there.` };
    return { ok: true, aim: r.aim, ids, allies: alliesCaught(ids, id => allyLabel.get(id) ?? null), self: allyLabel.get(tok.id) ?? null, known: told.map(id => enemyLabel.get(id)).filter(Boolean) };
  };
}
/** Target every creature in a list on the runner's own account, so Toolbelt gives each a row on the card. */
function aimAll(tokens) {
  stopAiming();
  for (const t of tokens.filter(Boolean)) t.object?.setTarget(true, { user: game.user, releaseOthers: false, groupSelection: true });
}
const areaFlag = (combat, id, i) => r => { const a = r.flags?.[ID]?.area; return a?.combat === combat.id && a.request === id && a.step === i; };
/** PF2e's own Region for the cast, found again if it already exists (safe after a reload). */
async function placeArea(combat, id, i, step, tok, spell, message) {
  const scene = sceneOf(combat), had = scene.regions.find(areaFlag(combat, id, i)); if (had) return had;
  const from = { square: squareOf(tok, scene), size: sizeOf(tok) }, shape = shapePx(shapeOf(step.area.aim, from), scene, tok), aim = step.area.aim;
  const shapes = [shape, ...(aim.type === "emanation" ? partSquares(scene, tok, from).map(at => shapePx(shapeOf(aimArea({ type: "emanation", size: aim.size }, {}, at).aim, at), scene, tok)) : [])];
  const origin = { name: spell.name, slug: spell.slug, traits: foundry.utils.deepClone(spell.system.traits?.value ?? []), ...(spell.getOriginData?.() ?? {}) };
  const [made] = await scene.createEmbeddedDocuments("Region", [{ name: spell.name, shapes, levels: levelOf(tok) ? levelIds(levelOf(tok)) : canvas.level ? [canvas.level.id] : [], color: game.user.color.toString(),
    highlightMode: "coverage", displayMeasurements: true, visibility: CONST.REGION_VISIBILITY.ALWAYS,
    /* 0.66.2: as PF2e's own `placeRegionFromItem` makes it. Visioner (8.15.7, TemplateManager.registerTemplate) works out the cover a creature in an area
       gets on its save only for a Region with `displayMeasurements` on and `highlightMode` "coverage"; with it off, no trunk gave cover to any save */
    /* Toolbelt's Template Helper opens its "target the tokens in this area?" dialog for any spell area its own user creates; on the runner's page nobody can
       click it (found live 2026-11-07), and the module targets the creatures itself, so it's told to skip (its own flag, read in its createRegion hook) */
    flags: { pf2e: { messageId: message?.id ?? null, origin, areaShape: spell.system.area?.type ?? step.area.type }, [TOOLBELT]: { targetHelper: { skip: true } }, [ID]: { area: { combat: combat.id, request: id, step: i, mode: step.mode, lasting: !!step.lasting || !!step.later } } } }]);
  return made;
}
/** Instant areas go once they're done (Rhea, 2026-11-07); lasting ones stay for the GM. This drops instant card-mode areas, which the GM resolves from
    the card, once the turn goes on (keep: the request and step from which areas still matter). An area the module resolves removes itself when it's done;
    one left unresolved (the turn moved on during its saves) stays for the GM. */
async function dropInstantAreas(combat, keep = null) {
  const ids = sceneOf(combat)?.regions.filter(r => { const a = r.flags?.[ID]?.area; return a?.combat === combat.id && !a.lasting && a.mode !== "area" && !(keep && a.request === keep.id && a.step >= (keep.pos ?? 0)); }).map(r => r.id) ?? [];
  if (ids.length) await sceneOf(combat).deleteEmbeddedDocuments("Region", ids);
}
/** Roll several creatures' saves on a card through Toolbelt's own buttons: the d20 once for those no player owns, then each player's row. Waits for all. */
async function rollSavesOnCard(message, targets) {
  const shift = !!game.user.settings?.showCheckDialogs, click = b => b.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: shift }));
  const settled = async list => { for (let t = 0; t < 12000; t += 250) { await new Promise(r => setTimeout(r, 250)); const m = game.messages.get(message.id); if (list.every(x => savedDegree(m, x.id) != null)) return true; } return false; };
  const npcs = targets.filter(t => !t.actor?.hasPlayerOwner), rows = targets.filter(t => t.actor?.hasPlayerOwner);
  /* Toolbelt's d20 rolls every creature no player owns that hasn't saved yet; without it, each one's own row */
  if (npcs.length) { const b = await saveButton(message, npcs[0], true); if (!b) throw new Error(`I couldn't find Toolbelt's save button on the spell's card.`);
    if (b.classList.contains("pf2e-toolbelt-target-rollSaves")) { click(b); await settled(npcs); } else rows.unshift(...npcs); }
  for (const t of rows) { const b = await saveButton(message, t, false); if (!b) throw new Error(`I couldn't find ${t.name}'s row on the spell's card.`); click(b); await settled([t]); }
}
/** What a damaging save does beyond the damage the module applies, for the GM (0.67.0, the bug check: 378 of PF2e's 1,135 such abilities and 26 spells did
    more, such as persistent damage or a push, and nothing said so): a line with its own sentences, or without when only its degrees say so. Null when it does nothing more. */
function riderOwed(step, tok, ow) {
  const item = itemOfStep(step, tok);
  const more = item ? beyondDamage(plainText(item.system?.description?.value, localize, { level: tok.actor?.level ?? null, rank: step.rank ?? null })) : "";
  return more || step.critText ? { ...ow, s: "beyond", w: more || null } : null;
}
/** Everyone's saves on an area's card: rolled by the module for creatures no player owns, offline players, and any the GM asked it to roll; a player online
    rolls their own and the turn waits ("wait"), with no timer. "saved" once all are in. */
async function awaitAreaSaves(combat, id, i, step, tok) {
  const get = () => request(combat, id).log?.[i] ?? {}, scene = sceneOf(combat), card = game.messages.get(get().cast?.message);
  if (!card) { await addNote(combat, id, `${step.itemName}'s card is gone, so I can't read the saves.`); return "ask"; }
  if (!card.flags?.[TOOLBELT]?.targetHelper) { await save(combat, id, { log: { [i]: { noRows: true } }, note: joinNote(combat, id, noRowsWhy(step)) }, owe(combat, id, i, { s: "norows", it: step.itemName, to: (get().rows ?? []).map(t => scene.tokens.get(t)).filter(Boolean), by: tok, m: card.id, h: true })); return "gm"; }
  const rows = get().rows ?? [], missing = () => rows.filter(t => savedDegree(game.messages.get(card.id), t) == null);
  const asked = request(combat, id).rollFor ?? {}, rolled = get().rollStarted ?? 0;
  const mine = missing().map(t => scene.tokens.get(t)).filter(t => t && (asked[t.id] || (!rolled && (!t.actor?.hasPlayerOwner || !ownerOnline(t.actor)))));
  if (mine.length) {
    if (!stepGate("save", id)) return "stopped";
    if (!(await ensureScene(combat, tok) && tok.object)) throw new Error(cantOpen());
    /* a Roll it for them for a creature whose save already landed is cleared too, so it doesn't restart the run again and again */
    await saveTurns(combat, { [`requests.${id}.log.${i}.rollStarted`]: rolled + 1, [`requests.${id}.log.${i}.waiting`]: missing(), ...Object.fromEntries(Object.keys(asked).filter(t => asked[t] && (mine.some(x => x.id === t) || !missing().includes(t))).map(t => [`requests.${id}.rollFor.${t}`, null])) });
    await watched(() => rollSavesOnCard(card, mine));
  }
  const left = missing().filter(t => scene.tokens.get(t));   /* a creature removed from the map while waiting has nothing left to save */
  if (left.length) { await save(combat, id, { log: { [i]: { waiting: left } } }); return "wait"; }
  const r = request(combat, id), m = game.messages.get(card.id); let saves = Object.fromEntries(rows.filter(t => scene.tokens.get(t)).map(t => [t, savedDegree(m, t)]));
  /* Moment F after the results (0.38.0): the reactions to them, before the damage; one may change a degree */
  let stopAfter = false;
  const rolledAs = { ...saves };
  { const fa = await saveAfter(combat, id, i, step, tok, saves); if (typeof fa === "string") return fa; saves = { ...fa.saves }; stopAfter = fa.stop; }
  for (const t of Object.keys(saves)) { const now = savedDegree(game.messages.get(card.id) ?? card, t); if (now != null && now !== rolledAs[t] && saves[t] === rolledAs[t]) saves[t] = rolledAs[t] = now; }   /* a hero point spent meanwhile, as for one creature */
  /* what the monster learns: the saves of creatures it knows of, by label */
  const known = new Map([...Object.entries(r.labels ?? {}).map(([l, t]) => [t, l]), ...Object.entries(alliesByLabel(combat, tok)).map(([l]) => [tokenIdOf(combat, r, l), l])]);
  const results = Object.entries(saves).filter(([t]) => known.has(t)).map(([t, d]) => `${known.get(t)} ${CHECK_OUTCOMES[d]}`).join(", ");
  /* 0.73.0: what is left to her: nothing yet when the Conditions Manager has them (`settleSaves` says), every result when nothing here applies it */
  const handed = !!get().cast?.handed, to = Object.keys(saves).map(t => scene.tokens.get(t)), changed = to.filter(t => saves[t.id] !== rolledAs[t.id]);
  const ow = { it: step.itemName, to, by: tok, m: card.id, dg: Object.fromEntries(Object.entries(saves).map(([t, d]) => [t, CHECK_OUTCOMES[d]])) };
  const gm = handed ? changed.map(t => ({ ...ow, to: t, s: "rule", w: `A reaction made ${t.name}'s save against ${step.itemName} a ${CHECK_OUTCOMES[saves[t.id]]}, but the Conditions Manager applied the rolled ${CHECK_OUTCOMES[rolledAs[t.id]]}: put it right from its card.` }))
    : !to.length ? [] : rollsDamage(step) || step.vital ? [riderOwed(step, tok, ow)] : [{ ...ow, s: "result", h: true }];
  /* Interposing Earth's barrier outlives a save that takes no damage: since 0.35.0 it stands on the map (Rhea, q-36), between the caster and the monster */
  const stands = (r.gates?.[i]?.before?.list ?? []).filter(x => x.answer === "done" && x.slug === "interposing-earth" && !(saveShare(saves[x.token], step.shares) > 0));
  for (const x of stands) { const caster = scene.tokens.get(x.token); if (caster) await raiseBarrier(combat, id, i, caster, tok, x.spell?.rank).catch(e => { console.error(`${ID} | barrier`, e); gm.push({ s: "rule", to: caster, w: `${x.name}'s earth barrier should stand for 3 rounds, but I couldn't put it on the map (${e.message}): yours to rule on.` }); }); }
  await saveTurns(combat, { [`requests.${id}.log.${i}.saves`]: saves, ...(changed.length ? { [`requests.${id}.log.${i}.rolled`]: Object.fromEntries(changed.map(t => [t.id, rolledAs[t.id]])) } : {}), [`requests.${id}.log.${i}.rows`]: Object.keys(saves), [`requests.${id}.log.${i}.waiting`]: null, [`requests.${id}.log.${i}.results`]: results,
    ...Object.fromEntries(rows.map(t => [`requests.${id}.rollFor.${t}`, null])), ...owe(combat, id, i, gm) });
  rerolled(combat, game.messages.get(card.id) ?? card);
  return stopAfter ? "stopped" : "saved";
}
/** An ability's damage (0.48.0): its card's own inline damage link (the n-th, as `abilityArea` counted them), clicked on this page's chat log as a person
    would, with the same Shift rule; resolves with the damage card it makes (this user's next damage roll; inline rolls may name no token). */
async function rollInlineDamage(card, n, tok) {
  if (!card) throw new Error("The ability's card is gone.");
  let el = null; for (let t = 0; t < 3000 && !(el = ui.chat?.element?.querySelector?.(`[data-message-id="${card.id}"]`)); t += 200) await new Promise(r => setTimeout(r, 200));
  const links = el ? [...new Set(el.querySelectorAll("a.inline-roll[data-damage-roll], .inline-roll[data-formula][data-damage-roll]"))] : [], link = links[n];   /* review 6: never another link in its place */
  if (!link) throw new Error(`I couldn't find the damage link on ${card.flavor ? "the" : "its"} card.`);
  const made = new Promise((res, rej) => { const h = Hooks.on("createChatMessage", m => { if (m.author?.id !== game.user.id || !(m.isDamageRoll ?? m.rolls?.[0]?.constructor?.name === "DamageRoll")) return;
      const sp = m.speaker ?? {}; if ((sp.token && sp.token !== tok.id) || (sp.actor && sp.actor !== tok.actor?.id)) return;   /* review 6: not another creature's roll made meanwhile */ Hooks.off("createChatMessage", h); clearTimeout(t); res(m); });
    const t = setTimeout(() => { Hooks.off("createChatMessage", h); rej(new Error("No damage card came.")); }, STEP_MS); });
  link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: !!game.user.settings?.showDamageDialogs }));
  return made;
}
/** An area spell (Rhea, 2026-11-07): cast with every caught creature targeted, PF2e's area placed, then for a damaging basic save everyone's save and the
    damage by degree; anything else is the GM's from the card. Stages from nextArea; nothing repeats. */
async function runArea(combat, id, i, step, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {}, scene = sceneOf(combat);
  /* 0.48.0: an ability's own area (a breath weapon, an impulse) runs the same stages: PF2e's own Use posts its card (Toolbelt gives an action card with one
     save link its rows), and the damage is the card's own inline link, clicked, so its formula is PF2e's (the creature's level, its bonuses) */
  const isAb = step.do === "ability", ab = isAb ? abilityList(tok.actor).find(a => a.id === step.item) : null;
  const found = isAb ? (ab?.item ? { entry: null, spell: ab.item } : null) : spellFor(tok.actor, step); if (!found) throw new Error(`${tok.name} has no ${step.itemName} now.`);
  const { entry, spell } = found;
  for (let guard = 0; guard < 40; guard++) {
    const now = nextArea(get(), { mode: step.mode, apply: applySetting(), lasting: !!step.lasting || !!step.later, rolls: rollsDamage(step) || !!step.vital, shares: step.shares ?? null, settle: settles() });
    if (now === "next" || now === "gm" || now === "ask") return now;
    if (now === "save") { const s = await awaitAreaSaves(combat, id, i, step, tok); if (s === "saved") continue; return s; }
    if (now === "settle") { await settleSaves(combat, id, i, step, tok, Object.fromEntries((get().rows ?? []).map(t => [t, get().saves?.[t]]))); continue; }
    if (!stepGate(now, id)) return "stopped";
    if (!["apply", "remove", "mend", "effect"].includes(now) && !(await ensureScene(combat, tok) && tok.object)) throw new Error(cantOpen());   /* applying and removing need no canvas */
    const pending = openBox(tok.id, { all: true });
    try {
      if (now === "cast") {
        /* who it catches from where it stands now; GM-hidden creatures get no row on a public card, so the GM resolves them */
        const { ids } = coverage(scene, tok, step.area.aim, { square: squareOf(tok, scene), size: sizeOf(tok), elev: heightOf(tok).elev });
        const spared = get().spared ?? [];
        /* 0.47.0 (P-2): Heal or Harm with 3 actions: only the kind it hurts saves (a row each); every creature of the kind it heals, friend or foe, itself too, is
           healed with no save (review 3: the 3-action version "targets all living and undead creatures", with no willing clause; check refuses a foe it would heal
           unless deliberate); a construct isn't touched; a GM-hidden one is the GM's.
           (P-1) a buff's area: no rows; its effect goes on itself and the friends it catches. */
        const kind = t => { const b = beingFlags(scene.tokens.get(t)?.actor); return b.undead ? "undead" : b.notLiving ? "construct" : "living"; };
                const spares = step.vital || step.mode === "buff" ? null : sparesOf(spell), safe = ids.filter(t => sparedBy(spares, tok, scene.tokens.get(t)));   /* 0.67.0: whom its text leaves alone gets no row */
        const caught = step.vital && step.vital.mends && (step.vital.mends === "any" || kind(tok.id) === step.vital.mends) && !ids.includes(tok.id) ? [...ids, tok.id] : ids.filter(t => !safe.includes(t));
        const live = t => scene.tokens.get(t)?.actor && !isDeadNow(scene.tokens.get(t).actor);
        const rows = step.mode === "buff" ? [] : caught.filter(t => !scene.tokens.get(t)?.hidden && !spared.includes(t) && (!step.vital || (step.vital.hurts && kind(t) === step.vital.hurts && t !== tok.id)));
        const mends = step.vital ? caught.filter(t => (step.vital.mends === "any" || kind(t) === step.vital.mends) && live(t) && !scene.tokens.get(t)?.hidden) : [], hidden = caught.filter(t => scene.tokens.get(t)?.hidden && (!step.vital || kind(t) === step.vital.hurts || ((step.vital.mends === "any" || kind(t) === step.vital.mends) && live(t))));   /* Skeptic's Defense (0.38.0): no row, no save, no damage */
        aimAll(rows.map(t => scene.tokens.get(t)));
        /* 0.73.0: each one's result is the Conditions Manager's when it takes the job now */
        const handed = !!step.cm && step.mode === "area" && !step.castOverlay && rows.length > 0 && settles() && cmDoes(isAb ? "powerSaves" : "spellSaves"); if (handed) { pending.handOver = isAb ? "powerSaves" : "spellSaves"; pending.handBase = rollsDamage(step); }
        await record({ castStarted: true, caught: ids, rows, ...(mends.length ? { mends } : {}), ...(rows.length ? {} : { results: "" }) });
        let message;
        if (isAb) {
          message = await watched(() => game.pf2e.rollItemMacro(spell.uuid, null));
          if (!message?.id) throw new Error(`${step.itemName}'s card didn't come.`);
          /* a breath weapon's recharge (0.47.1), once its card is in (0.57.0, EB-46: a card that failed left it locked out of what it never used) */
          await startRecharge(combat, id, i, ab, tok, record, get).catch(e => unkept(combat, id, e, `when ${step.itemName} can be used again: hold it back yourself until then`, i));
        } else {
          const cast = step.castOverlay && step.overlay ? spell.loadVariant?.({ castRank: step.rank, overlayIds: [step.overlay] }) ?? spell : spell;
          message = await watched(async () => { const card = waitFor(pending, "spell-cast"); await entry.cast(cast, { rank: step.rank, consume: !step.sustain }); return card; });   /* a Sustain spends no slot (0.46.0) */
          if (cast !== spell) await variantRows(message, step.overlay);
          await noteSustain(combat, tok, step, spell).catch(e => unkept(combat, id, e, `that ${step.itemName} is being sustained: end it yourself when it isn't`, i));
        }
        const names = list => listWords(list.map(t => scene.tokens.get(t)?.name ?? "someone"));
        const words = safe.length ? `${step.itemName}'s text asks no save of ${names(safe)}, so ${safe.length === 1 ? "that one has" : "they have"} no row: its card says if it does anything else for ${safe.length === 1 ? "that one" : "them"}.` : "", of = list => list.map(t => scene.tokens.get(t)).filter(Boolean), ow = { it: step.itemName, by: tok, m: message.id };
        await save(combat, id, { log: { [i]: { cast: { message: message.id, ...(handed ? { handed: true } : {}) } } }, ...(words ? { note: joinNote(combat, id, words) } : {}) },
          owe(combat, id, i, [step.mode === "card" && step.later !== "only" ? { ...ow, s: "area", to: of(rows), h: true } : null, hidden.length ? { ...ow, s: "hid", to: of(hidden), n: (isAb ? step.save : spell.system.defense?.save?.statistic) ? 1 : 0 } : null,
            step.later ? { ...ow, s: "rule", to: tok, w: `${step.itemName}'s area stays on the map: a creature that goes in or takes a turn there later saves as its card says.` } : null]));
      } else if (now === "effect") {
        /* an area buff (0.47.0, P-1): its effect on itself and on each friend it caught, none of them hidden from it by the GM; an effect that spreads itself
           as an aura (Bless) only on itself, since the aura hands it to the friends inside */
        await record({ effectStarted: true });
        const aura = await spreadsItself(step.effect), caught = (get().caught ?? []).filter(t => t !== tok.id && !scene.tokens.get(t)?.hidden && scene.tokens.get(t)?.actor?.isAllyOf?.(tok.actor) && !isDeadNow(scene.tokens.get(t).actor));   /* review 9: not a GM-hidden one */
        const who = [tok, ...(aura ? [] : caught.map(t => scene.tokens.get(t)))].filter(x => x?.actor), labels = turns(combat).labels ?? {}, on = [], immune = [];
        for (const x of who) { const put = await putEffect(x.actor, step, { self: x === tok, spell: { tok, item: spell, rank: step.rank } });
          if (put === "on") on.push(x === tok ? "itself" : labels[x.id] ?? "a friend"); else if (put === "immune") immune.push(x.name); else await addOwed(combat, id, i, effectOwed(step, tok, x, get().cast?.message, put)); }
        await record({ effected: true, effectOn: on });
        if (immune.length) await addNote(combat, id, `${listWords(immune)} ${immune.length === 1 ? "is" : "are"} immune to ${step.itemName}, so ${step.effectName} isn't on ${immune.length === 1 ? "that one" : "them"}.`);
        if (aura) await addNote(combat, id, `${step.effectName} is on ${tok.name}: its aura gives it to ${pro("{their}", P(tok, combat))} allies inside it.`);
      } else if (now === "place") {
        const made = await watched(() => placeArea(combat, id, i, step, tok, spell, game.messages.get(get().cast.message)));
        await record({ placed: { region: made.id } });
        if (!isAb && spell.system.duration?.sustained) await sustainArea(combat, tok, step, made.id).catch(e => console.warn(`${ID} | sustain`, e));   /* it leaves when the spell ends (0.46.0) */
      } else if (now === "damage") {
        const hurt = areaHurt(get(), step.shares ?? null); aimAll(Object.keys(hurt).map(t => scene.tokens.get(t)));
        await record({ damageStarted: true });
        const message = isAb ? await watched(() => rollInlineDamage(game.messages.get(get().cast.message), step.damageAt ?? 0, tok))
          : await watched(async () => { const card = waitFor(pending, "damage-roll"); const v = spellToRoll(spell, step) ?? spell; await v.rollDamage(clickWith("showDamageDialogs")); return card; });   /* at its rank, and Heal or Harm's 3-action variant (0.47.0) */
        /* with automatic damage off the GM applies it: her line gives each creature's share, since the damage card isn't tied to the saves */
        const mends = get().mends ?? [];
        const total = Math.max(0, Math.floor(message.rolls?.[0]?.total ?? 0)), of = list => list.map(t => scene.tokens.get(t)).filter(Boolean), ow = { it: step.itemName, by: tok, m: message.id, n: total }, hits = of(Object.keys(hurt)), heals = of(mends);
        await save(combat, id, { log: { [i]: { damage: { message: message.id } } } }, applySetting() ? {} : owe(combat, id, i, [hits.length ? { ...ow, s: "dmg", to: hits, sh: hurt } : null, heals.length ? { ...ow, s: "heal", to: heals } : null]));
        if (applySetting()) await markApplied(message);
        else if (Object.keys(hurt).length) { const hb = await harmByHand(combat, id, i, tok, Object.entries(hurt).map(([x, m]) => ({ target: scene.tokens.get(x), hit: Math.floor((message.rolls?.[0]?.total ?? 0) * m), types: typesOf(message.rolls?.[0]), attack: false, strike: false, magic: isMagical(spell) })).filter(h => h.target)); if (hb === "manual") return "next"; if (hb === "held" || hb === "gone" || hb === "stopped") return hb; }
      } else if (now === "mend") {
        /* Heal or Harm with 3 actions (0.47.0, P-2): the same roll as healing to each creature of the kind it heals (the roll already holds the caster's healing bonuses) */
        const rec = get(), t = (rec.mends ?? []).find(x => !rec.mended?.[x]), target = scene.tokens.get(t), roll = game.messages.get(rec.damage.message)?.rolls?.[0]; if (!roll) return "ask";
        if (!target?.actor) { await record({ mended: { [t]: true } }); continue; }
        await saveTurns(combat, { [`requests.${id}.log.${i}.mending.${t}`]: true }); const was = hpNow(target), dying = !!target.actor.hasCondition?.("dying");
        await watched(() => target.actor.applyDamage({ damage: -Math.max(0, Math.floor(roll.total)), token: target, item: spell }));
        await saveTurns(combat, { [`requests.${id}.log.${i}.mended.${t}`]: true, [`requests.${id}.log.${i}.hp.${t}`]: [was, hpNow(target)], ...(t === tok.id && request(combat, id).seen ? { [`requests.${id}.seen.me.hp`]: (tok.actor.hitPoints?.value ?? 0) + (tok.actor.hitPoints?.temp ?? 0) } : {}) });   /* its own healing isn't news */
        if (dying) await addNote(combat, id, `${target.name} was dying: check Dying and Wounded now that ${target.name} is back above 0 HP.`);
      } else if (now === "apply") {
        const rec = get(), hurt = areaHurt(rec, step.shares ?? null), t = Object.keys(hurt).find(x => !rec.applied?.[x]), target = scene.tokens.get(t);
        const message = game.messages.get(rec.damage.message), roll = message?.rolls?.[0]; if (!roll) return "ask";
        if (!target) { await record({ applied: { [t]: true } }); continue; }   /* removed from the map: nothing to apply to */
        /* the party's reactions to the damage (0.27.0): one question for everyone it hurts, before any of it is applied (a champion picks which ally) */
        const hg = await harmGate(combat, id, i, tok, Object.entries(hurt).map(([x, m]) => ({ target: scene.tokens.get(x), hit: Math.floor(roll.total * m), types: typesOf(roll), attack: false, strike: false, magic: isMagical(spell) })).filter(h => h.target));
        if (hg === "manual") return "next"; if (hg === "held" || hg === "gone" || hg === "stopped") return hg;
        const hit = Math.floor(roll.total * hurt[t]), hm = harmFor(combat, id, i, target, hit);
        await record({ applying: { [t]: true } }); const was = hpNow(target);
        const guard = await armGuard(dropGuard(combat, id, i, target));   /* Moment D (0.38.0): armed even when nothing is applied, so an unneeded one is given back (review 5) */
        const dealt = hm.repent ? null : await dealing(target, () => watched(() => applyFromCard(message, roll, target, hurt[t], hm.spellBlock, hm)), guard);
        if (guard) await afterDrop(combat, id, i, tok, target, guard, { was, dealt });
        await afterHarm(combat, id, i, tok, target, { hit, was, dealt, block: hm.spellBlock });
        /* its own area hurting itself (a deliberate burst it stands in) isn't news to the look before its next action: the record and the baseline in one save */
        const own = t === tok.id && request(combat, id).seen ? { [`requests.${id}.seen.me.hp`]: (tok.actor.hitPoints?.value ?? 0) + (tok.actor.hitPoints?.temp ?? 0) } : {};
        await saveTurns(combat, { [`requests.${id}.log.${i}.applied.${t}`]: true, [`requests.${id}.log.${i}.hp.${t}`]: [was, hpNow(target)], [`requests.${id}.log.${i}.dealt.${t}`]: dealt, ...own });
        if (target.actor?.isOfType?.("character") && target.actor.hitPoints?.value === 0) await addNote(combat, id, `${target.name} is at 0 HP. If you undo this, PF2e restores the HP but you still need to remove Wounded and Prone and put their initiative back.`);
      } else if (now === "remove") {
        const r = scene.regions.find(areaFlag(combat, id, i)); if (r) await r.delete();
        await record({ removed: true });
      }
    } finally { closeBox(pending); }
  }
  return "ask";
}
/** Roll it for them (the card's button for a save still waiting): from any GM's browser; the runner rolls it on the card through Toolbelt. */
export async function rollFor(combat, requestId, tokenId) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, requestId); if (r?.state !== "saves") throw new Error("That turn isn't waiting for a save.");
  await save(combat, requestId, { rollFor: { [tokenId]: true } });   /* no "go": the runner acts on this only while the turn still waits for that save */
  if (isRunner()) return doIt(combat, requestId);
}
/** Whether a turn waiting on a save has it now (the save landed while the step was still deciding to wait). */
function saveArrived(combat, r) {
  const rec = r?.log?.[r.pos ?? 0], card = game.messages.get(rec?.cast?.message);
  return !!card && (rec.waiting ?? []).some(t => savedDegree(card, t) != null);
}
/** A save rolled again (a hero point) after this module dealt its damage (0.73.0): the Conditions Manager puts its own part right by itself, the damage is
    one line for the GM for each creature, put right when it is rolled yet again. */
function rerolled(combat, message) {
  for (const [id, r] of Object.entries(turns(combat).requests ?? {})) for (const [i, l] of Object.entries(r?.log ?? {})) {
    if (l?.cast?.message !== message.id || !(l.saves || l.save?.degree != null)) continue; const step = r.steps?.[i], scene = sceneOf(combat), change = {}, more = [];
    const was = l.saves ?? { [tokenIdOf(combat, r, step.target)]: l.save.degree }, said = t => l.rolled?.[t] ?? l.save?.rolled ?? was[t];
    for (const t of Object.keys(was)) { const now = savedDegree(message, t), tok = scene?.tokens.get(t); if (now == null || !tok) continue; const again = now !== said(t), told = l.settled?.[t];
      /* the History says the new result: what the Conditions Manager had said of the first one is off again */
      const words = `${tok.name} rolled the save again: ${CHECK_OUTCOMES[now]}`; if (told != null && told !== words && (again || / rolled the save again: /.test(told))) change[`requests.${id}.log.${i}.settled.${t}`] = words;
      if (!rollsDamage(step)) continue;
      const spec = { s: "rule", d: `again-${t}`, it: step.itemName, to: tok, m: message.id, w: `${tok.name} rolled the save against ${step.itemName} again: ${CHECK_OUTCOMES[now]} now, and the damage was worked out for a ${CHECK_OUTCOMES[was[t]]}. Put the damage right from its damage card.` }, key = owedKey(id, Number(i), spec), rec = turns(combat).owed?.[key];
      if (!again || saveShare(now, step.shares) === saveShare(was[t], step.shares)) { if (rec) Object.assign(change, closeChange(key, rec, "f", { at: Date.now() })); }   /* rolled back to what the damage was dealt for */
      else if (!rec) more.push(spec); else if (rec.c?.[t] === "f" || !rec.w?.includes(`again: ${CHECK_OUTCOMES[now]} now`)) Object.assign(change, { [`owed.${key}.w`]: spec.w, [`owed.${key}.c.${t}`]: null }); }
    if (more.length || Object.keys(change).length) saveTurns(combat, { ...change, ...(more.length ? owe(combat, id, Number(i), more) : {}) }).catch(e => console.warn(`${ID} | reroll`, e));
  }
}
/** A spell's card changed: a save on its Toolbelt row may be what a waiting turn needs. Runner only. */
export function onMessageUpdate(message, change) {
  if (!isRunner() || !foundry.utils.hasProperty(change, `flags.${TOOLBELT}`)) return;
  for (const combat of game.combats.filter(c => c.started)) {
    rerolled(combat, message);
    const r = currentRequest(combat);
    if (r?.state === "saves" && Object.values(r.log ?? {}).some(l => l?.cast?.message === message.id)) doIt(combat, r.id, { resume: true }).catch(e => console.error(`${ID} | turn`, e));
  }
}
/* what PF2e's own Damage, Half and Double buttons do (applyDamageFromMessage, 8.7.0), for a named target rather than the selected tokens: the roll
   altered by the multiplier, and the target told whether the damage comes from an ally or an enemy. Effects that only count for this one hit aren't read. */
async function applyFromCard(message, roll, target, multiplier = 1, shieldBlock = false, hm = {}) {
  let { less = 0 } = hm;
  /* a reaction's part (0.27.0): Glimpse of Redemption's resistance is on the copy of the creature this one application is worked out on (PF2e does
     the arithmetic by damage type and its card shows it), and Interposing Earth's flat reduction comes off the roll once, after doubling or halving */
  const context = message.flags.pf2e?.context ?? {}, { origin, keep } = damageOptions(context.options ?? []), actor = target.actor.getContextualClone(origin, rxEffects(hm));
  less = Math.max(0, Math.min(less, Math.floor(roll.total * multiplier)));
  const side = target.actor.alliance && message.actor ? [`origin:${target.actor.alliance === message.actor.alliance ? "ally" : "enemy"}`] : [];
  const rollOptions = new Set([...keep, ...side, ...origin, ...actor.getSelfRollOptions()]);
  await actor.applyDamage({ damage: multiplier === 1 && !less ? roll : roll.alter(multiplier, -less), token: target, item: message.item, rollOptions, shieldBlockRequest: !!shieldBlock, outcome: context.outcome });
}
/** PF2e's own figure for one application (0.38.0, Rhea 2026-11-17: "You should be recording the full damage"): the `damageTaken` its update
    carries, which its damage-taken card shows and which goes past 0 HP ("takes 15 damage" for a creature that had 8 left). Watched on this page
    only, around the work that applies it; null when PF2e wrote no update (nothing taken, or the creature already at 0). */
/* Moment D's hold (0.38.0) is one hook registered when this file loads, before other modules register theirs in their init or setup: hooks run in
   the order they were added, and Workbench's own preUpdateActor hook reads the new HP to put Dying on at 0 (seen live in test build 1: Test Hero
   held at 1 HP still got Dying 1 and Unconscious). `dealing` only arms it for one application. */
const holds = new Set();
Hooks.on("preUpdateActor", (d, change, opts) => { for (const h of holds) { try { h(d, change, opts); } catch (e) { console.warn(`${ID} | hold`, e); } } });
async function dealing(target, work, guard = null) {
  let dealt = null;
  const mine = d => !!d && d.id === target.actor?.id && (!target.actor?.isToken || d.token?.id === target.id);
  const take = (d, change, opts) => { if (mine(d) && Number.isFinite(Number(opts?.damageTaken))) dealt = Number(opts.damageTaken); };
  /* Moment D (0.38.0): the update that would take it to 0 HP is changed before it is written, so PF2e, Workbench and the combat tracker never see it
     drop: Martyr's Intervention leaves it at 1 HP, Breath of Life (only if this would kill it) at the HP it regains */
  const hold = (d, change, opts) => { if (!guard || guard.fired || !mine(d)) return;
    const path = "system.attributes.hp.value", now = foundry.utils.getProperty(change, path) ?? change?.[path];
    if (now !== 0 || !((Number(d.hitPoints?.value) || 0) > 0)) return;
    const full = Number(opts?.damageTaken) || 0;
    if (guard.slug === "breath-of-life" && !diesFrom({ character: guard.character, hp: d.hitPoints.value, temp: d.hitPoints.temp ?? 0, max: guard.max, spMax: guard.spMax, hit: full, wounded: guard.wounded, dyingMax: guard.dyingMax, crit: guard.crit })) return;
    const to = guard.slug === "breath-of-life" ? Math.min(guard.max || 1, Math.max(1, guard.heal ?? 1)) : 1;
    if (change && path in change) change[path] = to; else foundry.utils.setProperty(change, path, to);
    guard.fired = { full, to, pre: true }; };
  const a = Hooks.on("preUpdateActor", take), b = Hooks.on("updateActor", take); if (guard) holds.add(hold);
  try { await work(); } finally { Hooks.off("preUpdateActor", a); Hooks.off("updateActor", b); holds.delete(hold); }
  return dealt;
}
/** Glimpse of Redemption, refused: resistance to all damage for one application, as an effect on the copy the damage is worked out on. */
const resistEffect = n => ({ type: "effect", name: "Glimpse of Redemption (refused)", img: "icons/svg/shield.svg", system: { rules: [{ key: "Resistance", type: "all-damage", value: n }], duration: { value: -1, unit: "unlimited" } } });
/** Every resistance the reactions give for one application (0.37.0): Glimpse of Redemption's, and Moment B and C's ({ type, value, except }), as effects on the copy. */
function rxEffects(hm = {}) {
  const out = hm.resist > 0 ? [resistEffect(hm.resist)] : [];
  for (const r of hm.resists ?? []) if (r?.value > 0) out.push({ type: "effect", name: r.by ?? "A reaction", img: "icons/svg/shield.svg", system: { rules: [{ key: "Resistance", type: r.type, value: r.value, ...(r.except ? { exceptions: [r.except] } : {}) }], duration: { value: -1, unit: "unlimited" } } });
  return out;
}
/** Do it (and Next step): on the runner, carry the plan on from where it stands. Without Auto it does one action and waits for Next step; with Auto it
    goes on by itself, with a pause between actions. Safe to call again after a reload: finished work is never repeated. From anyone else's browser it
    asks the runner, through the flag; a turn never runs quietly in the wrong browser. */
export async function doIt(combat, requestId, { resume = false } = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  if (!isRunner()) { const why = runnerProblem(); if (why) throw new Error(why); return save(combat, requestId, { go: true }); }
  if (running.has(requestId)) return;
  /* 0.54.0 (EB-37): a save landing resumes the turn by itself, and a Hold pressed while the turn waited for it stands: the turn stops as held there */
  if (resume) { const w = request(combat, requestId); if (w?.state === "saves" && w.hold) return save(combat, requestId, { state: "held", hold: false, note: joinNote(combat, requestId, "Held while the save was rolled: press Do it to carry on.") }); }
  /* a monster's reaction mid-Strike (0.21.0) finishes first: one roller at a time; one still running after a minute stops this press with a note,
     never runs the step on top of it (0.60.0, EB-47, the mirror of EB-6) */
  /* one wait per turn on this page (review 2: every Combat update while a press's `go` stood started another waiter, and each added a note) */
  if (waitingClear.has(requestId)) return;
  waitingClear.add(requestId); let clear = false; try { clear = await reactionsClear(requestId); } finally { waitingClear.delete(requestId); }
  if (!clear) { if (running.has(requestId)) return; const words = REACTION_BUSY;
    const note = request(combat, requestId)?.note ?? ""; await save(combat, requestId, { go: false, ...(note.includes(words) ? {} : { note: joinNote(combat, requestId, words) }) }); return; }
  if (running.has(requestId)) return;
  running.add(requestId); try { await runTurn(combat, requestId); } catch (e) {
    /* the record couldn't be written (0.75.0): the turn stops in words and Do it goes on from what was done, never left "running" */
    if (!e.notSaved) throw e; await save(combat, requestId, { state: "stopped", go: false, note: joinNote(combat, requestId, `${NOT_SAVED} Press Do it to carry on.`) }).catch(() => ui.notifications.error(NOT_SAVED));
  } finally { running.delete(requestId); stopAiming(); }
  owedLater(combat);   /* what its last step left her may have been dealt with while it still ran (0.72.0) */
  /* a save that landed between reading the card and writing "saves" fired no hook this page would act on: look once more */
  const n = request(combat, requestId); if (n?.state === "saves" && saveArrived(combat, n)) setTimeout(() => doIt(combat, requestId, { resume: true }).catch(e => console.error(`${ID} | turn`, e)), 0);
}
const autoPause = () => Math.max(0, Number(game.settings.get(ID, "autoPause")) || 0);
/* Auto ends the monster's turn itself (Rhea, 2026-11-07: "If it's on auto then yes"), END_MS after its last action, so the last roll can be seen. Only
   when the turn finished by itself: a card for the GM to apply, a stop, Play it myself or a turn handed to the GM leave it to the GM. Nothing ends a
   turn that has moved on, or one with another request still going (a re-plan). */
const END_MS = 2000, ending = new Set();
/* a plan that does nothing at all (turn.mjs's idlePlan): Do it ends the turn too, Auto or not (Rhea, live test 2026-11-23) */
const endsItself = (r, tok) => !!tok?.getFlag(ID, "auto") || (!r?.reaction && idlePlan(r?.steps));   /* a reaction never ends the turn (0.39.11 review) */
function endAfter(combat, requestId) {
  const r = request(combat, requestId), tok = sceneOf(combat)?.tokens.get(r?.tokenId), key = `${combat.id}.${r?.round}.${r?.combatantId}`;
  if (!r || !endsItself(r, tok) || ending.has(key)) return;
  ending.add(key);
  /* marked so the runner's 10 s check ends only a turn Auto was ending (0.33.1, review): never one finished by Next step and ticked Auto later,
     nor one handed to the GM after too many re-plans */
  if (!r.autoEnd) save(combat, requestId, { autoEnd: true }).catch(() => {});
  setTimeout(async () => {
    try {
      while (game.paused && game.combats.has(combat.id)) await new Promise(r => setTimeout(r, 300));   /* paused: the turn ends once the GM unpauses, if it is still this monster's */
      for (let t = 0; t < 400 && (running.has(requestId) || condLater.has(requestId) || request(combat, requestId)?.react); t++) await new Promise(r => setTimeout(r, 300));   /* a Comforting Presence question on the finished turn (0.39.2, review 1): the turn waits for it, at most 2 minutes */
      while (game.paused && game.combats.has(combat.id)) await new Promise(r => setTimeout(r, 300));   /* 0.67.0 (EB-84): paused during that wait too */
      const n = request(combat, requestId);
      if (!game.combats.has(combat.id) || !isRunner() || n?.state !== "done" || !combat.started || combat.round !== r.round || combat.combatant?.id !== r.combatantId || currentRequest(combat) || !endsItself(n, tok)) return;   /* Auto read again: unticked in the 2 s, the GM ends it */
      if (Object.values(turns(combat).owed ?? {}).some(x => x?.r === requestId && x.i === (n.pos ?? 0) - 1 && x.h && !endOf(x))) return save(combat, requestId, { gmEnded: true, autoEnd: false });   /* she took it back in those 2 s (0.72.0): the turn waits for her again */
      await combat.nextTurn();
    } catch (e) { console.error(`${ID} | ending the turn`, e); } finally { ending.delete(key); }
  }, END_MS);
}
/* The game's pause pauses Auto (Rhea, 2026-11-08: "Pause would pause all actions"): while `game.paused`, Auto starts no action and ends no turn, and
   goes on when the GM unpauses. A GM's own press (Do it, Next step) still acts while paused: she asked for it. Returns true when the turn should
   stop instead (Hold, Play it myself, or the turn moved on while waiting). */
async function pausedAuto(combat, requestId, tok) {
  if (!tok?.getFlag(ID, "auto") || !game.paused) return false;
  while (game.paused) {
    await new Promise(r => setTimeout(r, 300));
    const n = request(combat, requestId);
    if (!n || n.hold || n.state === "manual" || n.state === "done" || turnMovedOn(combat, n)) return true;   /* 0.67.2: the round too, and a fight deleted meanwhile */
  }
  return !tok.getFlag(ID, "auto");   /* 0.67.2 (EB-89): Auto unticked while the game was paused: nothing starts by itself */
}
/* Auto's pause between actions, so each roll can be followed. Hold and Play it myself end it at once. */
async function pauseBetween(combat, id) {
  const end = Date.now() + autoPause() * 1000, t0 = performance.now();
  try { while (Date.now() < end) { await new Promise(r => setTimeout(r, Math.min(200, end - Date.now()))); const n = request(combat, id); if (n?.hold || n?.state === "manual" || turnMovedOn(combat, n)) return; } } finally { carry(id, "a", t0); }
}
/** The turn a request belongs to is no longer the one running (the GM pressed next turn, or the fight ended): a monster's reaction belongs to the
    turn it was made on. */
function turnMovedOn(combat, r) {
  if (!r) return true;
  return !game.combats.has(combat.id) || !combat.started || combat.round !== r.round || combat.combatant?.id !== (r.reaction ? r.turnOf : r.combatantId);
}
async function runTurn(combat, requestId) {
  const r = request(combat, requestId); if (!RESUMABLE.includes(r?.state)) throw new Error("That turn isn't ready.");
  const took = r.tookAt ?? null;   /* her last Play it myself as this run read the turn: a newer one stops the run (found live in 0.33.1's test builds) */
  const late = turnMovedOn(combat, r); if (!await ensureScene(combat, sceneOf(combat)?.tokens.get(r.tokenId))) return save(combat, requestId, { state: "stopped", go: false, note: cantOpen() });
  if (!late && turnMovedOn(combat, r)) return save(combat, requestId, { state: "stopped", go: false, note: joinNote(combat, requestId, "The turn moved on while the fight map was opening, so the plan wasn't started.") });
  { const n = request(combat, requestId); if ((n?.state === "manual" && r.state !== "manual") || (n?.tookAt ?? null) !== took) return; }   /* pressed while the map opened: hers */
  /* pressing Do it means go, whatever was held. A note about why it stopped goes; one from an earlier step (a PC at 0 HP) stays with the turn. */
  await save(combat, requestId, { state: "running", go: false, hold: false, gmWait: false, changeVerdict: null, ...(r.state === "held" || r.state === "stopped" ? { note: null } : r.note && withoutAsks(r.note) !== r.note ? { note: withoutAsks(r.note) } : {}) });   /* her instructions for the step before go once the next runs (B-9) */
  const tok = sceneOf(combat).tokens.get(r.tokenId);
  /* 0.54.0 (EB-3): its token deleted (a dead monster removed): the turn stops in words, never with a script error or left "running" */
  const tokGone = () => !sceneOf(combat)?.tokens.get(r.tokenId);
  if (!tok) return save(combat, requestId, { state: "stopped", note: TOKEN_GONE });
  await dropInstantAreas(combat, { id: requestId, pos: r.pos ?? 0 }).catch(e => console.warn(`${ID} | areas`, e));   /* an instant area the GM resolved from its card */
  await settleCover(combat, requestId, r.pos ?? 0, tok);   /* a reload between a step and ending its Take Cover */
  for (let i = r.pos ?? 0; i < r.steps.length; i++) {
    if (i > (r.pos ?? 0)) {   /* the game's pause pauses Auto too (Rhea, 2026-11-08): the step the GM pressed for still runs */
      const was = !!tok.getFlag(ID, "auto"); await pausedAuto(combat, requestId, tok);
      /* 0.67.2 (EB-89): a Hold or a turn change during that wait is handled by the checks below (the run used to end here, its request left "running"
         for good); Auto unticked meanwhile leaves the next step to Next step */
      const n = request(combat, requestId); if (!n || n.state === "done") return;
      if (was && !tok.getFlag(ID, "auto") && n.state !== "manual" && !n.hold && !turnMovedOn(combat, n)) return save(combat, requestId, { pos: i, state: "ready" });
    }
    const now = { ...request(combat, requestId), id: requestId };   /* a stored request doesn't carry its own id; replan needs it */
    let step = r.steps[i];
    if (now.state === "manual") return;
    /* 0.59.0 (EB-29): the runner setting changed during the run: this page stops before the next step, and the new runner (which waits for that) picks
       the turn up; never two pages on one turn */
    if (!isRunner()) return save(combat, requestId, { state: "stopped", go: false, pos: i, note: joinNote(combat, requestId, `The account that runs monster turns changed to ${runnerName()} before step ${i + 1}: press Do it to carry on from there.`) });
    if (tokGone()) return save(combat, requestId, { state: "stopped", pos: i, note: joinNote(combat, requestId, i > (r.pos ?? 0) ? `${tok.name}'s token was removed before step ${i + 1}, so the rest wasn't done.` : TOKEN_GONE) });   /* 0.54.0 (EB-3) */
    if ((now.tookAt ?? null) !== took) return save(combat, requestId, { state: "manual" });   /* Play it myself pressed since this run read the turn */
    if (now.hold) return save(combat, requestId, { state: "held", hold: false, note: "Held before the next step." });
    /* the turn moved on while Auto waited between steps (0.33.1, review): nothing more is done on another creature's turn */
    /* 0.53.0 (EB-34): the first step too when nobody pressed Do it (Auto, or a plan judged late): a monster never starts acting on another creature's turn */
    if ((i > (r.pos ?? 0) || (!r.go && r.state === "ready")) && turnMovedOn(combat, now)) return save(combat, requestId, { state: "stopped", pos: i, note: joinNote(combat, requestId, i === 0 ? "The turn moved on before the plan's first step, so none of it was done." : `The turn moved on before step ${i + 1}, so the rest of the plan wasn't done.`) });
    /* look again before an action that hasn't begun. One begun before a reload carries on, never re-planned halfway. */
    if (!Object.keys(now.log?.[i] ?? {}).length) {
      /* 0.54.0 (EB-38): the look needs the fight's map on this page; another scene there is opened again, never read as "nothing changed" */
      if (!tok.object || !inView(tok)) {
        if (!(await ensureScene(combat, tok) && tok.object)) return save(combat, requestId, { state: "stopped", pos: i, note: joinNote(combat, requestId, tokGone() ? TOKEN_GONE : `${game.user.name} couldn't open the fight map before step ${i + 1}, so ${tok.name} couldn't look again. Press Do it to try again, or play the rest yourself.`) });
        /* review 5: the map took a while to open: a press or a turn change meanwhile wins, as at the top of the loop */
        const w = request(combat, requestId); if (!w || w.state === "manual" || (w.tookAt ?? null) !== took) return;
        if (w.hold) return save(combat, requestId, { state: "held", hold: false, note: "Held before the next step." });
        if (turnMovedOn(combat, w)) return save(combat, requestId, { state: "stopped", pos: i, note: joinNote(combat, requestId, `The turn moved on before step ${i + 1}, so the rest of the plan wasn't done.`) });
      }
      /* 0.51.0 (W2, W3): stale hiding cleared first, so the look sees what it really perceives now and re-plans if that changed */
      if (!(step.power?.hidden && !step.power.first)) { const fixed = await honestHiding(tok, { both: true }).catch(e => { console.warn(`${ID} | stale hiding`, e); return []; }); const w = honestWords(tok, fixed); if (w) await addNote(combat, requestId, w); }
      let look; try { look = await lookAgain(combat, now, i, tok); } catch (e) { console.error(`${ID} | look again`, e); return save(combat, requestId, { state: "stopped", note: `I couldn't check step ${i + 1} before doing it (${e.message}). Play the rest yourself.` }); }
      if (look.drop) { await save(combat, requestId, { log: { [i]: { dropped: look.drop } }, note: joinNote(combat, requestId, `${step.power.name}: the ${step.do === "strike" ? `Strike at ${step.targetName}` : WORD[step.do] ?? "rest"} wasn't done (${look.drop.replace(/[.]\s*$/, "")}). The action is spent.`) });
        if (step.power?.hidden) { const w = honestWords(tok, await honestHiding(tok, { both: true }).catch(e => { console.warn(`${ID} | stale hiding`, e); return []; })); if (w) await addNote(combat, requestId, w); } }   /* kept hidden only for that Strike */
      if (look.gm) { await save(combat, requestId, { nbEdit: null }); return rethinkGm(combat, requestId, i, tok); }
      if (look.changes.length) return replan(combat, { ...request(combat, requestId), id: requestId }, i, look.changes, tok);   /* 0.54.0 (EB-4): a fresh copy, so a note added since `now` (the hiding words above) isn't lost */
      /* a Stride goes by the route just checked: the ground can change under a plan (a wall, someone it can't perceive) without the monster noticing */
      if (isMove(step) && look.next?.do === step.do && JSON.stringify(look.next.route) !== JSON.stringify(step.route)) {
        step = { ...step, to: look.next.to ?? step.to, route: look.next.route, cost: look.next.cost, ...(look.next.wanted ? { wanted: look.next.wanted } : {}) };   /* `to` too: a way grown longer may have been cut short just now (0.69.0) */ r.steps[i] = step; await save(combat, requestId, { steps: r.steps });
      }
      /* an ability as it checks out now: a Grab whose Strike missed may still keep hold of a creature it has grabbed */
      if (step.power && step.do === "strike" && look.next?.do === "strike" && (look.next.flat !== step.flat || look.next.variant !== step.variant)) { step = look.next; r.steps[i] = step; await save(combat, requestId, { steps: r.steps }); }   /* after the move it may see its target better or worse */
      if (step.do === "ability" && look.next?.do === "ability" && (look.next.mode !== step.mode || look.next.target !== step.target || (step.area?.aim && JSON.stringify(look.next.area) !== JSON.stringify(step.area)))) { step = look.next; r.steps[i] = step; await save(combat, requestId, { steps: r.steps }); }
      /* an area as it checks out now: where it stands and who it catches */
      if (step.do === "spell" && step.area?.aim && look.next?.do === "spell" && JSON.stringify(look.next.area) !== JSON.stringify(step.area)) { step = look.next; r.steps[i] = step; await save(combat, requestId, { steps: r.steps }); }
      /* someone readied (0.35.0): the step waits a moment for a Now!, then for the readied action; after one, the look runs again */
      { const rw = await readyWindow(combat, requestId); if (await readyEnd(combat, requestId, i, rw.w)) return; if (rw.took) { i--; continue; } }
      /* out of hiding just before anything but Hide, Sneak, Step or an attack (Rhea, 2026-11-07, A) */
      if (revealsBefore(step) && !step.power?.hidden && !look.drop) await comeOut(combat, requestId, tok, actWords(step)).catch(e => console.warn(`${ID} | out of hiding`, e));
    }
    let work = null, blind = false;
    /* the creature it was aimed at left the map (0.67.2, EB-133, seen live: a spell's first target was deleted while the saves waited, and every Do it stopped
       again): nothing begun, the turn stops and says so; an area already cast goes on for the others it caught; any other action already made is over */
    const begun = () => { const l = request(combat, requestId).log?.[i] ?? {}; return !!(l.castStarted || l.cast || l.attack); };
    const goneName = /^[EM]\d+$/.test(step.targetName ?? "E1") ? "The creature it was aimed at" : step.targetName;   /* a label has no name left to show once its token is gone */
    const lost = () => save(combat, requestId, { state: "stopped", note: `${goneName} is gone from the map.` });
    const over = async () => { await addNote(combat, requestId, `${goneName} is gone from the map, so nothing more of ${step.itemName ?? "that action"} is carried out.`); return "next"; };
    const slab = step.do === "strike" ? barrierByLabel(combat, step.target) : null;
    if (slab || (step.do === "strike" && request(combat, requestId).log?.[i]?.slab)) work = () => runSlabStrike(combat, requestId, i, step, tok, slab);   /* a Strike at an earth barrier (0.35.0); one done before a reload counts as done */
    else if (step.do === "strike" && step.target?.startsWith?.("B") && !r.labels?.[step.target]) return save(combat, requestId, { state: "stopped", note: `The earth barrier ${tok.name} meant to strike is gone.` });
    else if (step.do === "strike") {
      const target = sceneOf(combat).tokens.get(tokenIdOf(combat, r, step.target)); if (!target && !begun()) return lost();   /* a confused monster's may be on its own side (0.75.0) */
      /* a creature it knows only from a pointed-out square that is wrong (0.30.0): the blow goes at the empty square */
      blind = !!target && wrongBelief(combat, tok, target); work = !target ? over : blind ? () => runBlindMiss(combat, requestId, i, step, tok, target) : () => runStrike(combat, requestId, i, step, tok, target);
    } else if (step.do in STEALTH_WORD) work = () => runStealth(combat, requestId, i, step, tok);   /* before moves: a Sneak is a move too */
    else if (isMove(step)) work = () => runMove(combat, requestId, i, step, tok);
    else if (step.do in POSTURES) work = () => runPosture(combat, requestId, i, step.do, tok);
    else if (step.do === "take-cover") work = () => runTakeCover(combat, requestId, i, tok);
    else if (step.do === "interact") work = () => runInteract(combat, requestId, i, step, tok);
    else if (step.do === "order") work = () => runOrder(combat, requestId, i, step, tok);
    else if (step.do === "say") work = () => runSay(combat, requestId, i, step, tok);
    else if (step.do === "command-animal") work = () => runCommand(combat, requestId, i, step, tok);
    else if (step.do === "point-out") work = () => runPointOut(combat, requestId, i, step, tok);
    else if (step.do === "climb") work = () => runClimb(combat, requestId, i, step, tok);
    else if (step.do === "release") work = () => runRelease(combat, requestId, i, step, tok);
    else if (step.do === "draw") work = () => runDraw(combat, requestId, i, step, tok);
    else if (step.do === "delay") work = () => runDelay(combat, requestId, i, step, tok);
    else if (step.do === "sustain") work = () => runSustain(combat, requestId, i, step, tok);
    else if (step.do === "ability") {
      const target = step.target ? sceneOf(combat).tokens.get(tokenIdOf(combat, r, step.target)) : null; if (step.target && !target && !begun()) return lost();   /* 0.30.0 (B-5): an ally's label too */
      if (target && wrongBelief(combat, tok, target)) return save(combat, requestId, { state: "stopped", note: joinNote(combat, requestId, `${tok.name} believes ${target.name} is at a square an ally pointed out, and that square is wrong: ${step.itemName} goes at nothing there. Its action is yours to rule on: play the rest yourself.`) });
      const use = step.area?.aim ? () => runArea(combat, requestId, i, step, tok) : step.target && !target ? over : step.mode === "save" ? () => runSpell(combat, requestId, i, step, tok, target) : () => runAbility(combat, requestId, i, step, tok, target);   /* 0.48.0: an ability's own area */
      work = async () => { const c = await castChecks(combat, requestId, i, step, tok); return c === "cast" ? use() : c; };   /* 0.73.0: its own conditions first */
    } else if (step.do === "spell") {
      const tid = step.target ? tokenIdOf(combat, r, step.target) : null, target = tid ? sceneOf(combat).tokens.get(tid) : null; if (step.target && !target && !begun()) return lost();
      if (target && !step.area?.aim && wrongBelief(combat, tok, target)) return save(combat, requestId, { state: "stopped", note: joinNote(combat, requestId, `${tok.name} believes ${target.name} is at a square an ally pointed out, and that square is wrong: ${step.itemName ?? "{their} spell"} goes at nothing there. {Their} action is yours to rule on: play the rest yourself.`) });
      const cast = step.area?.aim ? () => runArea(combat, requestId, i, step, tok) : step.target && !target ? over : () => runSpell(combat, requestId, i, step, tok, target);
      work = async () => { const c = await castChecks(combat, requestId, i, step, tok); return c === "cast" ? cast() : c; };
    }
    if (step.power?.first && work) { const go = work; work = async () => { await openPower(combat, requestId, i, step, tok); return go(); }; }   /* 0.75.0: its own card first */
    if (request(combat, requestId).log?.[i]?.dropped) work = null;   /* 0.75.0: a part of a power that no longer worked */
    if (request(combat, requestId).log?.[i]?.disrupted || request(combat, requestId).log?.[i]?.countered) work = null;   /* countered (0.36.0) as disrupted */   /* disrupted before a reload: the action is spent, never done after all */
    /* player reactions before the action (0.20.0): a manipulate action, a ranged attack, an attack at a character; once per step, before it begins */
    if (work && !blind && !Object.keys(request(combat, requestId).log?.[i] ?? {}).length && ["strike", "interact", "draw", "release", "ability", "spell", "point-out"].includes(step.do)) {
      const tid = step.target ? tokenIdOf(combat, r, step.target) : null;
      let pre; try { pre = await beforeAction(combat, requestId, i, step, tok, tid ? sceneOf(combat).tokens.get(tid) : null); } catch (e) { console.error(`${ID} | reactions`, e); return save(combat, requestId, { state: "stopped", note: `I couldn't ask the reactions before step ${i + 1} (${e.message}). Press Do it to try again, or play it yourself.` }); }   /* review finding 8 */
      if (pre === "manual") return;
      if (pre === "gone") return save(combat, requestId, { state: "stopped", note: "The turn moved on while reactions were being asked." });
      if (pre === "held") return save(combat, requestId, { state: "held", hold: false, note: `Held before step ${i + 1}, after the reactions to it.` });
      if (pre === "ask") return save(combat, requestId, { state: "stopped", note: `${request(combat, requestId).note ?? ""} Step ${i + 1} hasn't been done. Check the reactions in chat, then press Do it to carry on or play the rest yourself.`.trim() });
      if (pre === "down") { await save(combat, requestId, { pos: i, state: "done", note: joinNote(combat, requestId, `${tok.name} went down to a reaction before {they} could act.`) }); return endAfter(combat, requestId); }
      if (pre === "countered") { await dropEarthCover(combat).catch(e => console.warn(`${ID} | cover`, e));   /* the step is over: its +1 and cover go (review 3) */
        await save(combat, requestId, { log: { [i]: { countered: true } }, note: joinNote(combat, requestId, `${tok.name}'s ${step.itemName ?? "spell"} was countered: the actions are spent and nothing was cast.`) }); work = null; }
      if (pre === "paused") return save(combat, requestId, { state: "stopped" });
      if (pre === "disrupted") { await dropEarthCover(combat).catch(e => console.warn(`${ID} | cover`, e));   /* the step is over, as for a counter: Interposing Earth's cover and the step's effects go (0.39.10) */
        await save(combat, requestId, { log: { [i]: { disrupted: true } }, note: joinNote(combat, requestId, `A critical Reactive Strike disrupted ${tok.name}'s ${actWords(step).replace(/^\{their\} /, "")}: the action is spent (any spell slot or use it costs is your call).`) }); work = null; }
    }
    const stayFrom = ["stand", "drop-prone", "climb"].includes(step.do) && tok.object ? { at: placeOf(tok, sceneOf(combat)).pos, elev: elevUp(tok) } : null;   /* a Climb is asked from where it was (review finding 16) */
    if (work) {
      let result; try { result = await work(); } catch (e) { console.error(e); result = "ask"; await addNote(combat, requestId, e.message); }   /* joined: the gates' notes for this step stay (0.39.10) */
      /* 0.73.0: a result nobody answered for, or damage left to the GM, waits for her as any step left to her does */
      if (result === "next" && request(combat, requestId).log?.[i]?.settled && Object.values(turns(combat).owed ?? {}).some(x => x?.r === requestId && x.i === i && x.h && !endOf(x))) result = "gm";
      if (!["wait", "held", "castHeld", "stopped", "gm"].includes(result)) await dropEarthCover(combat).catch(e => console.warn(`${ID} | cover`, e));
      else if (result === "gm" && !request(combat, requestId).log?.[i]?.noRows) await dropEarthCover(combat, { recognizeOnly: true }).catch(e => console.warn(`${ID} | recognize`, e));   /* 0.39.10: not when the card had no rows, where the GM rolls the save herself and its bonuses must stay */   /* the save is rolled: Recognize Spell's +1 goes (seen live in test build 1: it stayed to the turn's end) */   /* Interposing Earth's cover lasts for the step it answered */
      if (result === "stopped") return save(combat, requestId, { state: "stopped" });
      if (result === "held") return save(combat, requestId, { state: "held", hold: false, note: "Held after the reactions, before the damage." });   /* a Hold during the reactions to a hit (0.20.0) */
      if (result === "gone") return save(combat, requestId, { state: "stopped", note: "The turn moved on while reactions were being asked." });
      /* the same around a caster's own flat check (0.70.0): what it rolled stays on the card, and a lost spell's slot not taken yet is said */
      if (result === "castHeld") return save(combat, requestId, { state: "held", hold: false, note: joinNote(combat, requestId, `Held before ${step.itemName} was ${step.do === "ability" ? "used" : "cast"}.`) });
      if (result === "castGone") { const l = request(combat, requestId)?.log?.[i] ?? {}; return save(combat, requestId, { state: "stopped", note: joinNote(combat, requestId, `The turn moved on before ${step.itemName} was ${step.do === "ability" ? "used" : "cast"}.`) }, step.do === "spell" && Object.values(l.own ?? {}).some(o => o.ok === false) && !l.ownSpent ? owe(combat, requestId, i, { s: "sheet", it: step.itemName, to: tok, by: tok }) : {}); }
      /* a Delay ended the turn itself (the rest of the turn doesn't happen): the request is done, and its new turn comes after the named creature's */
      if (result === "delayed") return save(combat, requestId, { pos: i + 1, coverSettled: i + 1, state: "done", delayed: true });
      /* a shot it couldn't make (no ammunition left, or Ranged Combat refused): nothing was rolled, so ask again with the action unspent */
      if (result === "noShot" || result === "noShotSpent") {
        const b = turns(combat).noShot?.[tok.id], items = b?.round === combat.round ? [...new Set([...(b.items ?? []), step.item])] : [step.item];
        await saveTurns(combat, { [`noShot.${tok.id}`]: whole({ round: combat.round, items }) });   /* no shots with it for the rest of this turn */
        const spent = result === "noShotSpent";   /* after a flat check the action is spent: no free reroll */
        return replan(combat, { ...request(combat, requestId), id: requestId }, spent ? i + 1 : i, [{ who: "me", what: "noShot", item: step.itemName, why: "no ammunition it can use", spent }], tok);
      }
      /* a power that needs a hold, planned with the Grab before it, and the Grab failed (0.73.0): nothing was used, so ask again with the action unspent */
      if (result === "noHold") return replan(combat, { ...request(combat, requestId), id: requestId }, i, [{ who: "me", what: "noHold", item: step.itemName, target: step.target }], tok);
      /* a save the player rolls: the turn waits, with no timer, until their row on the spell's card has it (or the GM presses Roll it for them) */
      if (result === "wait") return save(combat, requestId, { state: request(combat, requestId).state === "manual" ? "manual" : "saves" });
      if (result === "ask") return save(combat, requestId, { state: "stopped", note: `${request(combat, requestId).note ?? ""} Step ${i + 1} may not have finished. ${isMove(step) ? "Put the monster where {they} should be" : step.do in POSTURES ? "Check whether {they} {is|are} prone" : step.do === "take-cover" ? "Check whether {they} {is|are} Taking Cover" : step.do === "interact" ? "Check the chat for {their} Interact card" : step.do === "order" ? "Check the chat for {their} order" : step.do === "say" ? "Check the chat for what {they} said, and {their} row for a yield" : step.do === "command-animal" ? "Check the chat for {their} Nature check, and the animal's row for the command" : step.do === "point-out" ? "Check {their} card: {their} allies may not have been told" : step.do === "delay" ? "Check the tracker: {their} turn should have ended and {their} place moved to just after the creature {they} {waits|wait} for" : step.do === "ability" ? "Check the chat, HP and conditions" : step.do === "spell" ? "Check the chat, the spell's slot or use, HP and conditions" : step.do in STEALTH_WORD ? `Check {their} ${STEALTH_WORD[step.do]} card and apply Visioner's results if they aren't${step.do === "sneak" ? ", and where {they} {stands|stand}" : ""}` : step.do === "strike" && tok.actor?.type === "npc" && rangedOn() && strikesWithIds(tok.actor).find(x => x.id === step.item)?.strike?.item?.isRanged ? "Check the chat, HP and {their} ammunition (the module takes a monster's ammunition after the roll)" : "Check the chat and HP"}, then play the rest yourself.`.trim() });
      noteDeed(combat, tok, step, request(combat, requestId)?.log?.[i], r);   /* fight memory (0.25.0): what its allies saw it do */
      /* 0.51.0 (W2): a Step keeps it hidden only where it still has cover or concealment */
      if (step.do === "step" && result === "next") { const fixed = await honestHiding(tok).catch(e => { console.warn(`${ID} | stale hiding`, e); return []; }); const w = honestWords(tok, fixed); if (w) await addNote(combat, requestId, w); }
      /* it yielded (0.29.0): it stands down, so the turn is over and passes by itself, Auto or not */
      if (result === "yielded") { await save(combat, requestId, { pos: i + 1, coverSettled: i + 1, state: "done", yielded: true }); return passAfter(combat, requestId); }
      /* a move action that leaves no square: reactions such as Reactive Strike at its end (0.20.0) */
      if (["stand", "drop-prone", "climb"].includes(step.do) && result === "next") {
        let g; try { g = await stayGate(combat, requestId, i, step, tok, stayFrom); } catch (e) { console.error(`${ID} | reactions`, e); g = "ask"; }
        if (g === "manual") return;
        if (g === "gone") return save(combat, requestId, { state: "stopped", pos: i + 1, coverSettled: i + 1, note: "The turn moved on while reactions were being asked." });
        if (g === "ask") return save(combat, requestId, { state: "stopped", note: `${request(combat, requestId).note ?? ""} Step ${i + 1} is done. Check the reactions in chat, then press Do it to carry on or play the rest yourself.`.trim(), pos: i + 1, coverSettled: i + 1 });
      }
      /* Moment H (0.39.0): Comforting Presence for anyone who became frightened or stupefied during the step */
      { let cg = null; try { cg = await condGate(combat, requestId, i, tok); } catch (e) { console.error(`${ID} | reactions`, e); await addNote(combat, requestId, `I couldn't ask the reactions to a condition gained in step ${i + 1} (${e.message}).`); }
        if (cg === "manual") return;
        if (cg === "gone") return save(combat, requestId, { state: "stopped", pos: i + 1, coverSettled: i + 1, note: "The turn moved on while reactions were being asked." }); }
      /* the monster went down to a reaction (0.20.0): nothing more this turn */
      if (downNow(tok) && request(combat, requestId).state !== "manual") { await save(combat, requestId, { pos: i + 1, coverSettled: i + 1, state: "done", note: joinNote(combat, requestId, `${tok.name} went down during {their} turn.`) }); return endAfter(combat, requestId); }
      /* an attack from hiding: the target was off-guard to it, and now it is observed (Visioner's Attack Consequences on its card, or the module) */
      if (revealsAfter(step)) await comeOut(combat, requestId, tok, actWords(step), request(combat, requestId).log?.[i]?.attack?.message ?? null).catch(e => console.warn(`${ID} | out of hiding`, e));
      await settleCover(combat, requestId, i + 1, tok, i);   /* its own attack or move ends a Take Cover */
      /* a Seek ends the plan: ask again with what it found, while it has actions left (replan ends the turn otherwise) */
      if (step.do === "burrow" && !step.below && (step.fromBelow || isBelow(tok)) && result !== "gm" && request(combat, requestId).state !== "manual") return replan(combat, { ...request(combat, requestId), id: requestId }, i + 1, [isBelow(tok) ? { who: "me", what: "stopped", at: squareOf(tok, sceneOf(combat)) } : { who: "me", what: "surfaced" }], tok, step.fromBelow ? { counted: false } : {});   /* a reload before this repeats nothing: the Seek's record says it's done, and this is reached again */   /* up out of the ground (0.16.0): asked again at the surface, as after a Seek; and (0.18.0) one meant to come up that was stopped short below, even from the surface and as the last step, so it isn't left underground with actions unspent */
      if (step.do === "interact" && (result === "opened" || result === "stuck") && request(combat, requestId).state !== "manual") return replan(combat, { ...request(combat, requestId), id: requestId }, i + 1, [{ who: "me", what: result }], tok, { counted: false });   /* 0.47.1 (F1): the door is open, so ask again with the way through */
      if (step.do === "seek" && result !== "gm" && request(combat, requestId).state !== "manual") return replan(combat, { ...request(combat, requestId), id: requestId }, i + 1, [{ who: "me", what: "sought" }], tok, { counted: false });   /* a reload before this repeats nothing: the Seek's record says it's done, and this is reached again */
      /* a Stride, Step or Crawl that ended short of its square: the rest was planned from there, so ask again (the reason names the square, never what stopped it) */
      const at = squareOf(tok, sceneOf(combat));
      if (isMove(step) && !morePart(r.steps, i) && result !== "gm" && !same(at, step.to) && (i + 1 < r.steps.length || step.do === "flee") && request(combat, requestId).state !== "manual") return replan(combat, { ...request(combat, requestId), id: requestId }, i + 1, [{ who: "me", what: "stopped", at }], tok);
      /* a Climb that made no progress (a failed check): the rest was planned from higher up, so ask again, as for a Stride stopped short */
      if (step.do === "climb" && result !== "gm" && request(combat, requestId).log?.[i]?.climb?.degree === 1 && i + 1 < r.steps.length && request(combat, requestId).state !== "manual") return replan(combat, { ...request(combat, requestId), id: requestId }, i + 1, [{ who: "me", what: "noClimb", height: heightUp(tok) }], tok);
      /* at the map's edge (Rhea, 2026-11-08): the turn stops, Auto or not, and the GM chooses Extend map or Let them get away on the card */
      if (step.do === "flee" && result !== "gm" && request(combat, requestId).state !== "manual") { const out = await save(combat, requestId, { pos: i + 1, coverSettled: i + 1, state: "fled", fled: { sides: edgeSides(at, sizeOf(tok), ...mapSquares(sceneOf(combat))), at } });
        /* its band was let go as a whole (Rhea, R3-13): it leaves without stopping */
        await leaveWithBand(combat, requestId, tok).catch(e => console.error(`${ID} | band leaves`, e)); return out; }
      /* an ability whose effects are the GM's to apply: the turn waits for Next step, Auto or not (the look before the next action then sees what changed) */
      if (result === "gm" && request(combat, requestId).state !== "manual") { const end = i + 1 >= r.steps.length;
        if (!end && !Object.values(turns(combat).owed ?? {}).some(x => x?.r === requestId && x.i === i)) await addNote(combat, requestId, "Then press Next step.");   /* what the step left her is on her card, which says what comes after (0.72.0) */
        return save(combat, requestId, { pos: i + 1, coverSettled: i + 1, state: end ? "done" : "ready", ...(end ? { gmEnded: true } : { gmWait: true }) }); }   /* gmWait: ticking Auto doesn't run past it (0.17.0 review) */
    }
    if (request(combat, requestId).state === "manual") return;
    /* 0.75.0: a power whose move was cut short is over: what comes after it was planned from somewhere else */
    if (step.power && !morePart(r.steps, i) && i + 1 < r.steps.length) { const log = request(combat, requestId).log ?? {}, from = partStart(r.steps, i);
      if (r.steps.slice(from, i + 1).some((s, k) => isMove(s) && !log[from + k]?.dropped && !same(log[from + k]?.moved?.to, s.to))) return replan(combat, { ...request(combat, requestId), id: requestId }, i + 1, [{ who: "me", what: "stopped", at: squareOf(tok, sceneOf(combat)) }], tok); }
    if (i + 1 >= r.steps.length) {
      /* 0.56.0 (EB-47): a Hold pressed during the last step's reactions stands (the next step's check never came, so the turn passed); the rest of
         the step (Comforting Presence, a monster down) has run first */
      if (request(combat, requestId).hold) return save(combat, requestId, { state: "held", hold: false, pos: i + 1, coverSettled: i + 1, note: `Held after step ${i + 1}, after the reactions to it.` });
      { const rw = await readyWindow(combat, requestId); if (await readyEnd(combat, requestId, i + 1, rw.w)) return; }   /* a readied action set off by its last step (0.35.0) */
      await save(combat, requestId, { pos: i + 1, coverSettled: i + 1, state: "done", ...(endsItself(request(combat, requestId), tok) ? { autoEnd: true } : {}) }); return endAfter(combat, requestId); }   /* autoEnd in the same write (0.67.2): a reload between two left the turn sitting */
    /* an order is speech, not an action: it costs no Next step press and no pause (0.28.0, design review 6) */
    if (step.do === "order" || step.do === "say" || morePart(r.steps, i)) { await save(combat, requestId, { pos: i + 1, coverSettled: i + 1 }); continue; }
    if (!tok.getFlag(ID, "auto")) return save(combat, requestId, { pos: i + 1, coverSettled: i + 1, state: "ready" });   /* Next step */
    await save(combat, requestId, { pos: i + 1, coverSettled: i + 1 });
    await pauseBetween(combat, requestId);
    /* 0.67.2 (EB-89): Auto unticked in the pause between two steps: the next one waits for Next step */
    { const n = request(combat, requestId); if (!tok.getFlag(ID, "auto") && n && !["manual", "done"].includes(n.state) && !n.hold && !turnMovedOn(combat, n)) return save(combat, requestId, { state: "ready" }); }
  }
  if (request(combat, requestId).state !== "manual") { await save(combat, requestId, { state: "done" }); return endAfter(combat, requestId); }
}
/** What changed since the plan was made, or why the next step no longer works (`changes`, empty when it can go on), and the next step as it checks out now (`next`). */
async function lookAgain(combat, r, i, tok) {
  /* 0.75.0: between the parts of one power nothing is planned again: the next part is done if it still works, and otherwise it is lost with the action */
  if (r.steps[i]?.power && !r.steps[i].power.first) {
    const part = [r.plan.steps[i]], c = checkPlan({ steps: part }, await gather(combat, r, spentBy(r.steps.slice(0, i), r.log), { moves: hasMove(part), before: lastDone(r.steps, r.log, i), prior: r.steps.slice(0, i) }));
    return c.ok ? { changes: [], next: c.steps[0] } : { changes: [], drop: String(c.reason ?? "").replace(/^Step \d+(?: \([^)]*\))?: /, "") };
  }
  if (!r.seen || !tok.object) return { changes: [] };   /* a request from before 0.4.0 has no baseline */
  if (r.nbEdit && canRethink(combat, r, i, tok)) return { changes: [{ who: "gm", what: "notebook" }], gm: true };   /* the GM crossed out or added a notebook line while a step ran (0.25.0) */
  const ahead = (r.steps ?? []).slice(i), changes = mattersNow(changesSince(r.seen, situationNow(combat, tok, r.labels)), ahead);   /* 0.69.0 (F10) */
  if (changes.length) return { changes };
  /* an earth barrier rose or fell since the plan was made (0.35.0): it sees a new wall, or one gone */
  if (r.packet && !tok.actor?.hasCondition?.("blinded")) { const was = (r.packet.barriers ?? []).map(b => b.label).sort().join(), now = barriersOf(combat, sceneOf(combat).id).map(b => b.label).sort().join(); if (was !== now) return { changes: [{ who: "me", what: "barrier" }] }; }
  /* a heal or a casting by someone else that it perceived since this plan was asked for (0.25.0, review 4: never a line that follows from its own step) */
  const saw = rethinkFor(books(combat)[tok.id], { rung: rungOf(r.packet?.mind?.pick?.mind), after: r.nbAt ?? r.at ?? 0 }).filter(x => mattersNow([x], ahead).length); if (saw.length) return { changes: [...new Map(saw.map(x => [`${x.who}|${x.what}`, { who: x.who, what: x.what }])).values()] };
  const left = (r.plan?.steps ?? []).slice(i), rest = checkPlan({ steps: left }, await gather(combat, r, spentBy(r.steps.slice(0, i), r.log), { moves: hasMove(left), spells: hasSpell(left), clip: true, before: lastDone(r.steps, r.log, i), prior: r.steps.slice(0, i) }));
  return rest.ok ? { changes: [], next: rest.steps[0] } : { changes: [{ who: "plan", what: "illegal", reason: rest.reason }] };
}
/** Drop the rest of the plan and ask again, for the same turn: a new request with a fresh packet, what's done so far, and why. The old one ends there. */
async function replan(combat, r, i, changes, tok, { counted = true } = {}) {
  if (request(combat, r.id)?.state === "manual") return;   /* Play it myself pressed while it looked again (0.33.1) */
  /* counted: false for the re-ask after a Seek, which is part of the plan, not something that went wrong, so it doesn't use up MAX_REPLANS */
  const used = spentBy(r.steps.slice(0, i), r.log), spent = (r.spent ?? 0) + used.actions, attacks = (r.attacks ?? 0) + used.attacks, replans = (r.replans ?? 0) + (counted ? 1 : 0);
  const done = [...(r.done ?? []), ...r.steps.slice(0, i).map((s, k) => doneStep(s, r.log?.[k], P(tok, combat)))], why = describeChanges(changes, undefined, undefined, P(tok, combat)), at = `requests.${r.id}`,
    whyGm = describeChanges(changes, l => sceneOf(combat)?.tokens.get(r.labels?.[l])?.name ?? l, undefined, P(tok, combat));   /* her card and the history: names, and nothing of the packet's own words (0.69.0) */
  /* with no actions left the turn ends, unless an Improved Grab or the like can still follow the Strike that just hit (a free action) */
  const freeNext = () => { const l = lastAction({ done: acted(done), strikes: strikesWithIds(tok.actor).map(({ id, strike: a }) => ({ id, effects: [...(a.item?.system?.attackEffects?.value ?? [])] })) });
    return l?.do === "strike" && l.hit === true && abilityList(tok.actor).some(a => a.followUp && a.kind === "free" && l.effects.includes(a.effect)); };
  if (actionsOf(tok.actor, combat) - spent <= 0 && !freeNext()) { await saveTurns(combat, { [`${at}.state`]: "done", [`${at}.since`]: clock(), [`${at}.pos`]: i, [`${at}.why`]: changes, [`${at}.note`]: [r.note, `${whyGm} No actions left, so the turn ends here.`].filter(Boolean).join(" ") }); return endAfter(combat, r.id); }   /* keep a note from its steps (out of hiding, 0 HP) */
  if (replans > MAX_REPLANS) return saveTurns(combat, { [`${at}.state`]: "done", [`${at}.pos`]: i, [`${at}.why`]: changes, [`${at}.note`]: [r.note, `${whyGm} That would be re-plan ${replans} this turn, so play the rest yourself.`].filter(Boolean).join(" ") });
  /* one packet at a time with the fight-start look's (0.33.0 review 2): two built at once could give one label to two creatures */
  return withPackets(async () => {
  let built; try { built = await buildPacket(combat, tok, { spent, attacks, done, note: `Asked again mid-turn: ${why}`, began: r.began ?? null }); }
  catch (e) { console.error(`${ID} | packet`, e); return save(combat, r.id, { state: "stopped", note: `Something changed (${whyGm}) and I couldn't work out what ${tok.name} perceives now (${e.message}). Play the rest yourself.` }); }
  if (!game.combats.has(combat.id)) return;   /* 0.59.0 (u-210): the fight was deleted while the packet was built */
  if (request(combat, r.id)?.state === "manual") return;   /* Play it myself pressed while the packet was built (0.33.1, review): no new ask */
  /* 0.67.2 (EB-92): the turn moved on while the packet was built: nothing is asked for a turn that is over */
  if (turnMovedOn(combat, r)) return saveTurns(combat, { [`${at}.state`]: "done", [`${at}.since`]: clock(), [`${at}.pos`]: i, [`${at}.why`]: changes, [`${at}.note`]: [r.note, `${whyGm} The turn moved on, so the rest wasn't planned.`].filter(Boolean).join(" ") });
  const id = foundry.utils.randomID(8);
  await saveTurns(combat, { [`${at}.state`]: "done", [`${at}.pos`]: i, [`${at}.replanned`]: id,
    [`requests.${id}`]: { state: "requested", combatantId: r.combatantId, tokenId: r.tokenId, round: r.round, turn: r.turn, at: Date.now(), since: clock(), ...(r.began ? { began: r.began } : {}), log: {}, labels: built.labels, packet: built.packet, ...(built.mindHeld.length ? { mindHeld: built.mindHeld } : {}), ...(built.flank ? { flank: built.flank } : {}), seen: situationNow(combat, tok, built.labels, built.others), nbAt: Date.now(), note: null, tries: 0, pos: 0, spent, attacks, done, replans, why: changes, parent: r.id, ...(request(combat, r.id)?.hold ? { hold: true } : {}) },   /* 0.67.2: a Hold pressed during the step that led here holds the new plan too: it waits for Do it */
    ...eventChange("replan", id, 0), ...packetExtras(combat, tok, built), ...slimOld(combat, tok) });
  });
}
/* ---------- fleeing off the map (Rhea, 2026-11-08) ---------- */
const SURVEY = "lythara-survey-sheet", EXTEND_SQUARES = 10, EXTEND_MAX = 120, EXTEND_MS = 180000, EXTEND_LATE = "The map took too long to extend.";
/** The map's size in squares as the scene stands now. */
const mapSquares = scene => gridSquares(scene.dimensions, scene.grid.size);
const surveyApi = () => game.modules.get(SURVEY)?.active ? game.modules.get(SURVEY).api ?? null : null;
/** Why the map can't be extended that way, or null. The Survey Sheet grows an encounter map by EXTEND_SQUARES squares and stops at EXTEND_MAX a side. */
export function extendProblem(scene, side) {
  if (!SIDES.includes(side)) return "Pick an edge: north, east, south or west.";
  if (!surveyApi()?.extendEncounter) return "Lythara Survey Sheet isn't on, so the map can't be extended.";
  if (!scene?.flags?.[SURVEY]?.encounter) return "This scene isn't an encounter map, so it can't be extended.";
  const [cols, rows] = mapSquares(scene), horiz = side === "east" || side === "west";
  if ((horiz ? cols : rows) + EXTEND_SQUARES > EXTEND_MAX) return `The map is at its limit (${EXTEND_MAX} squares a side) that way.`;
  return null;
}
/** The XP the party would have earned for this monster: PF2e's own calculation for one creature of its level against the party's level and size. null when it can't be worked out. */
export function escapeXP(tok) {
  try { const level = tok.actor?.level; if (!Number.isFinite(level)) return null; return game.pf2e.gm.calculateXP(suggestedLevel(), partySize(), [level], [], {}).totalXP ?? null; } catch { return null; }
}
const escapedOf = combat => turns(combat).escaped ?? {};   /* keyed by the request that fled, so a monster that escapes twice keeps both records */
const escapeRecord = (combat, tokenId) => Object.entries(escapedOf(combat)).filter(([, e]) => e?.tokenId === tokenId && !e.returned).sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0))[0] ?? null;
/** Let them get away (Rhea, 2026-11-08): the monster leaves the fight. Its token stays on the scene, hidden and flagged, HP and conditions kept; nothing is
    deleted but its combatant. The threat stays as built; the XP not earned is noted on the card and in the history. No chat message. Any GM may press it. */
export async function letGo(combat, requestId, { withBand = false } = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, requestId); if (r?.state !== "fled") throw new Error("That monster isn't at the map's edge.");
  const tok = sceneOf(combat)?.tokens.get(r.tokenId), combatant = combat.combatants.get(r.combatantId); if (!tok) throw new Error("Its token is gone.");
  if (escapedOf(combat)[requestId]) throw new Error("Already done.");   /* two GMs pressing together: the record is written first, so the second press stops here */
  const xp = escapeXP(tok), name = tok.name, at = Date.now(), xpWords = xp != null ? ` (${xp} XP not earned)` : "";
  await saveTurns(combat, { [`escaped.${requestId}`]: whole({ tokenId: tok.id, name, xp, round: combat.round, at, combatantId: r.combatantId }) });
  await save(combat, requestId, { state: "done", extend: null, escaped: { name, xp, at }, note: [r.note, `${name} got away${withBand ? " with {their} band (you let the whole band go)" : ""}${xpWords}.`].filter(Boolean).join(" ") });
  await tok.parent.updateEmbeddedDocuments("Token", [tok, ...partsOf(tok)].map(t => ({ _id: t.id, hidden: true, [`flags.${ID}.escaped`]: { round: combat.round, at, xp, combat: combat.id } })));   /* a troop leaves whole (0.67.1) */
  /* deleting the current combatant is enough: core's Combatant._preDeleteOperation hands the turn to the next survivor with turn events
     (14.370). Calling nextTurn first and then deleting skipped the next creature's turn (seen live 2026-11-08: round 1 → 2, Test Hero's turn lost). */
  if (combatant) await combat.deleteEmbeddedDocuments("Combatant", [combatant.id]);
  return { name, xp };
}
/** How many others of its band are still in the fight (in the tracker, not defeated or dead): the flee card offers "Let the whole band go" when
    there is at least one (Rhea, 2026-11-11, R3-13). */
export function bandStillFighting(combat, tokenId) {
  const scene = sceneOf(combat), tok = scene?.tokens.get(tokenId), key = tok ? bandKeyOf(scene, tok) : ""; if (!key) return 0;
  return membersOf(scene, key).filter(t => t.id !== tok.id && combat.combatants.some(c => tidOf(c) === t.id && !c.defeated) && !isDeadNow(t.actor)).length;
}
/** Let the whole band go (R3-13): this one leaves now, and every other member of its band leaves without stopping when it reaches the map's edge.
    Nothing makes them run: each still flees by its own mind. Bringing one of them back takes the leave away again. */
export async function letBandGo(combat, requestId) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, requestId); if (r?.state !== "fled") throw new Error("That monster isn't at the map's edge.");
  const tok = sceneOf(combat)?.tokens.get(r.tokenId), key = tok ? bandKeyOf(sceneOf(combat), tok) : ""; if (!key) throw new Error("It isn't in a band.");
  await saveTurns(combat, { [`bandGo.${key}`]: { at: Date.now(), round: combat.round } });
  return letGo(combat, requestId, { withBand: true });
}
async function leaveWithBand(combat, requestId, tok) {
  const key = bandKeyOf(sceneOf(combat), tok); if (!key || !turns(combat).bandGo?.[key] || !game.user.isGM) return;
  if (request(combat, requestId)?.state === "fled") await letGo(combat, requestId, { withBand: true });
}
/** Extend map (Rhea, 2026-11-08): the GM's press asks the runner, which grows the map and then asks the thinker again from a fresh packet; the monster keeps its turn. */
export async function extendMap(combat, requestId, side) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, requestId); if (r?.state !== "fled") throw new Error("That monster isn't at the map's edge.");
  if (!(r.fled?.sides ?? []).includes(side)) throw new Error(`It isn't at the ${side} edge.`);
  const why = extendProblem(sceneOf(combat), side); if (why) throw new Error(why);
  return save(combat, requestId, { extend: side });
}
async function runExtend(combat, requestId) {
  if (!isRunner()) return; if (running.has(requestId)) return;
  running.add(requestId);
  try {
    const r = request(combat, requestId), side = r?.extend;
    if (r?.state !== "fled" || !side) { if (r?.extend) await save(combat, requestId, { extend: null }); return; }   /* the state changed under the press (Play it myself): drop it */
    const tok = sceneOf(combat).tokens.get(r.tokenId); if (!tok) return save(combat, requestId, { state: "stopped", extend: null, note: "Its token is gone." });
    await save(combat, requestId, { state: "extending", extend: null, extending: side, extendFrom: mapSquares(sceneOf(combat)) });
    const history = tok.movementHistory?.length ?? 0; let shifted = null;
    try {
      const why = extendProblem(sceneOf(combat), side); if (why) throw new Error(why);
      /* the Survey Sheet keeps drawing after a timeout, so a timeout never offers the buttons again (a second press would grow the map twice): it carries on as if it finished */
      try { shifted = (await within(surveyApi().extendEncounter(sceneOf(combat), side, EXTEND_SQUARES), EXTEND_MS, EXTEND_LATE))?.shifted ?? null; }
      catch (e) { if (e.message !== EXTEND_LATE) throw e; console.warn(`${ID} | extend`, e.message); }
      /* the redraw: every client rebuilds its canvas; the packet needs this page's canvas back on the fight scene with the token drawn */
      for (let t = 0; t < EXTEND_MS && !(await ensureScene(combat, tok) && tok.object && !tok.object.destroyed); t += 500) await sleep(500);
      await sleep(SETTLE_MS);
    } catch (e) { console.error(`${ID} | extend`, e); return save(combat, requestId, { state: "fled", extending: null, note: `The map couldn't be extended (${e.message}).` }); }
    await afterExtend(combat, requestId, side, tok, { shifted: shifted ?? shiftFor(side), history });
  } finally { running.delete(requestId); }
}
/** The pixel shift an extension on that side gives everything on the map (the Survey Sheet grows north and west by moving the content). */
const shiftFor = side => [side === "west" ? EXTEND_SQUARES * 100 : 0, side === "north" ? EXTEND_SQUARES * 100 : 0];
/** The map has grown: the monster keeps its turn and the thinker is asked again from a fresh packet (not counted as a re-plan). The request stays
    `extending` (busy, no buttons) until `replan` closes it, so a Let them get away can't slip in between. Squares this module remembers (where a
    monster last saw someone) move with the content; the token's movement history is cleared if the shift was recorded as movement, so the next
    Stride isn't charged for it. */
async function afterExtend(combat, requestId, side, tok, { shifted = shiftFor(side), history = 0 } = {}) {
  /* how far the squares' numbers moved: the new strip only, and only when the map grew west or north. The Survey Sheet's `shifted` is in pixels
     and includes the change of the scene's padding, which moves every token but no square's number (seen live in 0.26.0: a 40-column map grown
     west gave 1,100 px, and the old pixel sum moved remembered squares and a rally spot by 11 where the tokens moved 10; grown east or south it
     moved them by 1 where nothing moved). The size before is on the request since 0.25.0. */
  const scene = sceneOf(combat), from = request(combat, requestId)?.extendFrom, [cols, rows] = mapSquares(scene);
  const dx = side === "west" ? (Array.isArray(from) ? Math.max(0, cols - from[0]) : EXTEND_SQUARES) : 0, dy = side === "north" ? (Array.isArray(from) ? Math.max(0, rows - from[1]) : EXTEND_SQUARES) : 0, change = { [`requests.${requestId}.extended`]: side, [`requests.${requestId}.extending`]: null };
  if (dx || dy) for (const [who, mem] of Object.entries(turns(combat).memory ?? {})) for (const [id, m] of Object.entries(mem ?? {})) if (Array.isArray(m?.square)) change[`memory.${who}.${id}.square`] = [m.square[0] + dx, m.square[1] + dy];
  /* a held order's square moves with the ground too (0.29.1, found with bug B-1). A pending order from the GM's box is left as it is: it may have
     been picked on the grown map, and it is given within seconds (review 5) */
  if (dx || dy) for (const [id, st] of Object.entries(ordersOf(combat).heard ?? {})) { const moved = shiftHeard(st, dx, dy); if (moved) change[`orders.heard.${id}`] = whole(moved); }
  /* where an animal was told to go, and where a creature believes a pointed-out one is, are squares too (0.67.2) */
  if (dx || dy) { const moved = at => Array.isArray(at) && at.length === 2 ? [at[0] + dx, at[1] + dy] : null;
    for (const [id, c] of Object.entries(turns(combat).commands ?? {})) { const at = moved(c?.to); if (at) change[`commands.${id}.to`] = at; }
    for (const [who, held] of Object.entries(turns(combat).pointed ?? {})) for (const [id, b] of Object.entries(held ?? {})) { const at = moved(b?.square); if (at) change[`pointed.${who}.${id}.square`] = at; } }
  /* a climber's tree is a square on its token (bug B-1, 0.29.1): unshifted, the next turn change found it "no longer up its tree" and took its flag and
     Off-Guard away. Shifted before the request stops being `extending`, so a reload in between resumes here; marked with the request, so a resume
     never shifts it twice (review 4) */
  if (dx || dy) for (const t of scene.tokens) { const f = t.getFlag(ID, "climbing"); if (Array.isArray(f?.at) && f.at.length === 2 && f.shifted !== requestId)
    await watched(() => t.setFlag(ID, "climbing", { ...f, at: [f.at[0] + dx, f.at[1] + dy], shifted: requestId })).catch(e => console.error(`${ID} | climbing`, e)); }
  await saveTurns(combat, change);
  await shiftBandSpots(scene, dx, dy).catch(e => console.error(`${ID} | rally spots`, e));   /* a band's rally spot is a square too */
  if ((tok.movementHistory?.length ?? 0) > history && tok.clearMovementHistory) await tok.clearMovementHistory();
  const r = request(combat, requestId);
  await replan(combat, { ...r, id: requestId }, r.pos ?? r.steps.length, [{ who: "me", what: "extended", side }], tok, { counted: false });
}
/** Escaped monsters still on this fight's scene: their hidden, flagged tokens, newest first. */
export function escapedList(combat) {
  const scene = sceneOf(combat); if (!scene) return [];
  return scene.tokens.contents.filter(t => isLead(t) && t.getFlag(ID, "escaped")?.combat === combat.id && !combat.combatants.some(c => tidOf(c) === t.id)).map(t => { const e = t.getFlag(ID, "escaped"), rec = escapeRecord(combat, t.id)?.[1]; return { id: t.id, name: t.name, round: e.round, xp: e.xp ?? rec?.xp ?? null, at: e.at }; }).sort((a, b) => b.at - a.at);
}
/** Bring back (Rhea, 2026-11-08): the token is shown again, joins the fight where it stands now (the GM may move it first) and rolls initiative as any monster joining a fight. The history keeps the escape line and adds a returned line. */
export async function bringBack(combat, tokenId) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const tok = sceneOf(combat)?.tokens.get(tokenId); if (!tok?.getFlag(ID, "escaped")) throw new Error("That monster hasn't escaped.");
  if (combat.combatants.some(c => tidOf(c) === tok.id)) throw new Error("It is already in the fight.");
  await tok.parent.updateEmbeddedDocuments("Token", [tok, ...partsOf(tok)].map(t => ({ _id: t.id, hidden: false, [`flags.${ID}.escaped`]: gone() })));
  const c = await joinFight(combat, tok);
  if (c) await combat.rollInitiative([c.id], { skipDialog: true });   /* PF2e's roll dialog would wait for ever on a page nobody watches (seen live 2026-11-08) */
  const rec = escapeRecord(combat, tok.id); if (rec) await saveTurns(combat, { [`escaped.${rec[0]}.returned`]: { round: combat.round, at: Date.now() } });
  /* one of a band that was let go as a whole is back: the others stop at the edge and ask again */
  const band = bandKeyOf(sceneOf(combat), tok); if (band && turns(combat).bandGo?.[band]) await saveTurns(combat, { [`bandGo.${band}`]: null });
  return { name: tok.name, initiative: c?.initiative ?? null };
}
/** A creature put (back) into a fight has not got away (0.67.2): the mark of an escape, from this fight or an old one, read it as fled for the whole of
    the new fight. Bring back clears it itself; this is the GM's own way in, the tracker. */
export async function clearEscape(combatant) {
  if (!isRunner()) return; const t = combatant?.token; if (!t?.parent) return;
  const marked = [t, ...partsOf(t)].filter(x => x.getFlag(ID, "escaped")); if (!marked.length) return;
  const here = marked.some(x => x.getFlag(ID, "escaped")?.combat === combatant.parent?.id);
  await t.parent.updateEmbeddedDocuments("Token", marked.map(x => ({ _id: x.id, [`flags.${ID}.escaped`]: gone() })));
  const rec = here ? escapeRecord(combatant.parent, t.id) : null; if (rec) await saveTurns(combatant.parent, { [`escaped.${rec[0]}.returned`]: { round: combatant.parent.round, at: Date.now() } });
}
/** Keep the current turn through an initiative change made on this page. Workbench moves a PC at 0 HP to just ahead of whoever's turn it is, from the
    page that applied the damage: the runner's. PF2e then tries to keep the turn, but that page's copy has already shifted, so its turn update often
    finds nothing to send, and the turn passed to the PC mid-turn, with turn events. Seen with the runner as active GM too (3 in 3), so this runs either way. Two steps on the runner's page:
    `keepTurn` gives the change core's `combatTurn` and `turnEvents: false`, as core's own initiative roll does, so every page keeps the same creature
    current with no turn event; core applies that in each page's copy only, so `saveTurn` then saves the turn for real, forced through (`diff: false`). */
export function keepTurn(combatant, change, options) {
  const combat = combatant.parent;
  if (!isRunner() || !combat?.started || combat.turn == null || typeof options.combatTurn === "number" || !("initiative" in change)) return;
  const current = combat.combatant; if (!current) return;
  const updates = Array.isArray(options.updates) && options.updates.length ? options.updates : [{ ...change, _id: combatant.id }];
  const after = combat.combatants.contents.map(c => { const u = updates.find(x => x._id === c.id); return u ? c.clone(u, { keepId: true, parent: combat }) : c; });
  const keep = after.sort((a, b) => combat._sortCombatants(a, b)).findIndex(c => c.id === current.id);
  if (keep < 0) return;
  options.combatTurn = keep; options.turnEvents = false; options[ID] = { ...(options[ID] ?? {}), keepTurn: keep };
}
export function saveTurn(combatant, options, userId) {
  const keep = options[ID]?.keepTurn; if (typeof keep !== "number" || userId !== game.user.id || !isRunner()) return;
  combatant.parent?.update({ turn: keep }, { diff: false, turnEvents: false, [ID]: { keptTurn: true } }).catch(e => console.error(`${ID} | keeping the turn`, e));
}
/** Is this page working on a turn, or about to? For tools that share the runner's page. The in-memory sets cover the start of a turn, before any request
    exists, so only the runner's own page has the full answer; on any other page it's the flag alone. */
export const busy = () => starting.size > 0 || judging.size > 0 || running.size > 0 || game.combats.filter(c => c.started).some(c => requestBusy(currentRequest(c)));
/* EBS-6 (0.54.0): GM only, and only for a request that is there and still open; a player's console call gets the module's words, not a permission error */
const openRequest = (combat, id) => { if (!game.user.isGM) throw new Error("Only a GM can do this."); const r = request(combat, id); if (!r) throw new Error("No such turn."); return r; };
export const hold = async (combat, id) => { const r = openRequest(combat, id); return ["done", "manual", "fled"].includes(r.state) ? undefined : save(combat, id, { hold: true }); };
/* `tookAt` (0.33.1, found live): a run that read the turn just before her press would write it back to "running"; no run writes this stamp, so a
   run that finds it changed since it read the turn stops before its next step */
export const playMyself = async (combat, id) => { const r = openRequest(combat, id); if (["done", "fled"].includes(r.state)) return; const out = await save(combat, id, { state: "manual", tookAt: clock() }); if (r.state !== "running") await looseHits(combat, id); return out; };   /* a running one settles its own hit */
/* ---------- the Change button (Rhea, 2026-11-09: "Note and step edits") ---------- */
/** Who a GM's note can name, for noteForThinker: every token on the scene by its token and actor names (and, for a character, each long word of
    them: a first name or a surname alone), with its label when the monster perceives it or knows it as an ally and its own label for itself; every
    other character in the world and every user, with no label. Run on whichever GM page converts the note: the labels are on the Combat flag. */
export function notePeople(combat, r, labels = turns(combat).labels ?? {}) {   /* labels: the fight's own, or as they would stand (an order from the GM's box, 0.28.0 review 2) */
  const pk = r?.packet ?? r?.kept, known = new Set([...Object.keys(r?.labels ?? {}), ...(pk?.allies ?? []).map(a => a?.label)].filter(Boolean)), me = pk?.you?.label ?? "it";
  const namesOf = (...ns) => [...new Set(ns.flatMap(n => n ? [n] : []))], out = [], onScene = new Set();
  for (const t0 of sceneOf(combat)?.tokens.contents ?? []) { const t = leadOf(t0), a = t.actor; if (t !== t0) continue; const isChar = !!a?.isOfType?.("character");
    if (a) onScene.add(a.id);
    out.push({ names: namesOf(t.name, a?.name, ...(isChar ? [...nameWords(t.name), ...nameWords(a?.name)] : [])), label: t.id === r?.tokenId ? me : known.has(labels[t.id]) ? labels[t.id] : null }); }
  /* the party actor's members too (0.55.0, EBS-12): a companion or a travelling NPC off this map, as the minds' gate has them */
  const off = new Map(); for (const a of [...game.actors.filter(x => x.isOfType?.("character")), ...(game.actors.party?.members ?? [])]) if (a && !onScene.has(a.id)) off.set(a.id, a);
  for (const a of off.values()) out.push({ names: namesOf(a.name, ...nameWords(a.name)), label: null });
  for (const u of game.users) out.push({ names: [u.name], label: null });
  return out;
}
/** The note as Angel would get it, for the card to show before sending: { text, unknown, ambiguous } (noteForThinker). */
export const previewNote = (combat, requestId, note) => noteForThinker(note, notePeople(combat, request(combat, requestId)));
const noteRefusal = ({ unknown, ambiguous }, tokName, what = "note") => [unknown.length ? `${listWords(unknown)} ${unknown.length === 1 ? "isn't someone" : "aren't creatures"} ${tokName} perceives: take ${unknown.length === 1 ? "that name" : "those names"} out, or the ${what} would tell ${tokName} they're there.` : "", ambiguous.length ? `${listWords(ambiguous)} could mean more than one creature: use the label shown beside the name in the target lists (E2, M3…).` : ""].filter(Boolean).join(" ");
/** A note to Angel from the card: the rest of the turn is planned again with the GM's words, names turned into labels here and checked again on the
    runner. Refused with words when a name is one the monster doesn't perceive or fits several. Never counts as one of the turn's re-plans, and the
    new plan waits for Do it even on Auto: the GM asked, so she sees it first. fp: the plan's fingerprint when she started (planPrint). */
export async function askAngel(combat, requestId, note, fp) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, requestId), why = changeProblem(r, P(sceneOf(combat).tokens.get(r?.tokenId), combat)) ?? runnerProblem(); if (why) throw new Error(why);
  if (fp && fp !== planPrint(r)) throw new Error("The plan changed while you wrote: look at it again.");
  const conv = previewNote(combat, requestId, note); if (!conv.text) throw new Error("Write what you want Angel to do first.");
  const bad = noteRefusal(conv, sceneOf(combat).tokens.get(r.tokenId)?.name ?? "it"); if (bad) throw new Error(bad);
  await save(combat, requestId, { ask: whole({ text: conv.text, user: game.user.name, at: Date.now(), fp: planPrint(r) }), changeVerdict: null });
  if (isRunner()) await runChange(combat, requestId);
}
/** The GM's own edits from the card: `steps` is the plan from the current step on, written as the thinker writes steps (the card makes it with
    applyEdits), fp the fingerprint of the plan they were made from. Checked on the runner by the same rules as any plan; refused, the old plan stays
    and the card says why. An empty list ends the plan. */
export async function changePlan(combat, requestId, steps, fp) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, requestId), why = changeProblem(r, P(sceneOf(combat).tokens.get(r?.tokenId), combat)) ?? runnerProblem(); if (why) throw new Error(why);
  if (fp && fp !== planPrint(r)) throw new Error("The plan changed while you edited it: look at it again.");
  if (!Array.isArray(steps) || JSON.stringify(steps).length > 8000) throw new Error("That isn't a list of steps.");
  await save(combat, requestId, { edit: whole({ steps, user: game.user.name, at: Date.now(), fp: planPrint(r) }), changeVerdict: null });
  if (isRunner()) await runChange(combat, requestId);
}
/** A change waiting for the runner (offline, or not answering) can be taken back from the card. */
export async function cancelChange(combat, requestId) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, requestId); if (r?.ask || r?.edit) await save(combat, requestId, { ask: null, edit: null });
}
/* A change and a run share one guard (`running`): a change never starts while a step runs, and nothing (Do it, Auto's start, ticking Auto) runs
   the turn while a change is being made. */
async function runChange(combat, requestId) {
  if (!isRunner() || running.has(requestId)) return;
  running.add(requestId);
  try {
    const r = request(combat, requestId); if (!r?.ask && !r?.edit) return;
    const what = r.ask ? "note" : "change", c = r.ask ?? r.edit;
    const refuse = reason => save(combat, requestId, { ask: null, edit: null, go: false, changeVerdict: `Your ${what} wasn't used: ${reason}`, edits: { [Date.now()]: { user: c.user, pos: r.pos ?? 0, what, refused: String(reason ?? "") } } });   /* the history says why */   /* a Do it pressed meanwhile doesn't run the old plan */
    const why = changeProblem({ ...r, ask: null, edit: null, go: false }, P(sceneOf(combat).tokens.get(r.tokenId), combat)); if (why) return refuse(why);
    if (c.fp !== planPrint(r)) return refuse("the plan changed after you started. Look at it again.");
    const tok = sceneOf(combat).tokens.get(r.tokenId); if (!tok) return refuse("its token is gone.");
    if (!await ensureScene(combat, tok)) return refuse(cantOpen());
    return r.ask ? await sendNote(combat, requestId, r, tok, refuse) : await useEdit(combat, requestId, r, tok, refuse);
  } finally { running.delete(requestId); }
}
async function sendNote(combat, requestId, r, tok, refuse) {
  /* checked again here: a name that means something now (a token added since) must not go through as typed */
  const again = noteForThinker(r.ask.text, notePeople(combat, r));
  if (again.text !== r.ask.text || again.unknown.length || again.ambiguous.length) return refuse(noteRefusal(again, tok.name) || "a name in it now means a creature: write it again.");
  await save(combat, requestId, { ask: null, go: false });
  await replan(combat, { ...request(combat, requestId), id: requestId }, r.pos ?? 0, [{ who: "gm", what: "note", text: r.ask.text, user: r.ask.user }], tok, { counted: false });
  const next = request(combat, requestId)?.replanned; if (next) await save(combat, next, { gmWait: true });   /* the new plan waits for Do it, Auto or not */
}
async function useEdit(combat, requestId, r, tok, refuse) {
  const i = r.pos ?? 0, steps = r.edit.steps ?? [], user = r.edit.user, mine = P(sceneOf(combat).tokens.get(r.tokenId), combat), before = r.steps.slice(i).map(s => describeStep(s, mine)), at = Date.now();
  const still = () => { const n = request(combat, requestId); return n && CHANGEABLE.includes(n.state) && planPrint(n) === r.edit.fp; };
  if (!steps.length) {   /* the rest taken out: the plan ends here, and ending the turn is the GM's (Auto doesn't end a turn the GM cut short) */
    if (!still()) return refuse("the turn moved on meanwhile.");
    await save(combat, requestId, { ask: null, edit: null, go: false, changeVerdict: null, state: "done", gmEnded: true, plan: whole({ ...(r.plan ?? {}), steps: (r.plan?.steps ?? []).slice(0, i) }), steps: r.steps.slice(0, i), edits: { [at]: { user, pos: i, before, after: [] } } });
    return addNote(combat, requestId, "You took out the rest of the plan: end the turn when you're ready.");
  }
  /* a refusal's "Step N" counts from the card's first step, not from the edited list's */
  const card = reason => String(reason ?? "").replace(/^Step (\d+)/, (m, n) => `Step ${Number(n) + i}`);
  const clean = cleanPlan({ steps, reason: r.plan?.reason }, { more: steps.filter(s => s?.power && !s.power.first).length }); if (!clean.ok) return refuse(card(clean.reason));
  /* 0.75.0: a power's parts stay one power: its square and target may change, no part of it may be left out alone */
  const torn = tornPower((r.plan?.steps ?? []).slice(i), steps); if (torn) return refuse(`${torn} is one power: leave out all of its steps, or none.`);
  clean.plan.steps.forEach((s, k) => { if (steps[k]?.power) s.power = steps[k].power; });
  const left = clean.plan.steps, rest = checkPlan({ steps: left }, await gather(combat, r, spentBy(r.steps.slice(0, i), r.log), { moves: hasMove(left), spells: hasSpell(left), before: lastDone(r.steps, r.log, i), prior: r.steps.slice(0, i) }));
  if (!rest.ok) return refuse(card(rest.reason));
  if (!still()) return refuse("the turn moved on while it was being checked.");
  await save(combat, requestId, { ask: null, edit: null, go: false, changeVerdict: null, verdict: null, since: clock(), plan: whole({ ...(r.plan ?? {}), steps: [...(r.plan?.steps ?? []).slice(0, i), ...left] }), steps: [...r.steps.slice(0, i), ...rest.steps], edits: { [at]: { user, pos: i, before, after: rest.steps.map(s => describeStep(s, mine)) } } });
}
/** A GM's press on the card (Do it, Next step, Hold, Play it myself, Roll it for them), for the history window. Keyed by time so two browsers never
    write over each other. Only real presses: Auto's own runs don't come here. */
export const notePress = (combat, id, what, extra = {}) => save(combat, id, { presses: { [Date.now()]: { do: what, user: game.user.name, pos: request(combat, id)?.pos ?? 0, ...extra } } }).catch(e => console.warn(`${ID} | history`, e));

/** A party member's Angel and Auto ticks last one fight (Rhea: "always have the default be unticked"): cleared when the fight is deleted, on the runner
    only, so a ticked party member doesn't come up ticked in the next fight (0.18.0 review). */
export async function untickParty(combat) {
  if (!isRunner()) return;
  for (const c of combat.combatants) { const tok = c.token; if (!tok || !(partyMember(tok.actor) || playerChar(tok.actor))) continue;   /* a player's character Angel stood in for too (0.40.0) */
    for (const k of ["run", "auto", "back", "modelPick"]) if (tok.getFlag(ID, k) != null) await tok.unsetFlag(ID, k).catch(e => console.warn(`${ID} | untick`, e)); }
}

/* ---------- player reactions during a monster's turn (0.20.0) ---------- */
/* Rhea's design (2026-11-05/06) and her answers of 2026-11-09: a prompt in the player's browser, React or Pass, with a countdown (world setting
   reactionTimer: 5 to 60 s, default 20, 0 = none), only for a player whose character has a reaction that fits; the GM's card always has Continue; a
   reaction with no player online (or a party member the GM plays) is the GM's, on the card. Since 0.27.0 the party's reactions are tracked (below):
   a character whose reaction is used isn't asked. Gates and rules: docs/features/reactions.md. */
const REACT_POLL = 250, SOCKET = `module.${ID}`, NEED_SIGHT = ["reactive-strike", "attack-of-opportunity", "nimble-dodge"];
export const reactionTimer = () => { const v = Math.round(Number(game.settings.get(ID, "reactionTimer")) || 0); return v <= 0 ? 0 : Math.max(5, Math.min(60, v)); };
/** A creature's reactions as react.mjs reads them: its actions and feats (a character's are mostly feats); Shield Block from a held shield that
    grants it without the feat (0.27.0: the module reads what the character can do); and its reaction spells, each with the rank it can be cast at
    now (null when no slot or use is left: its row then fits nothing). */
export function reactionsFor(actor) {
  const items = (actor?.items ?? []).filter(i => ["action", "feat"].includes(i.type)).map(i => ({ slug: i.slug ?? game.pf2e.system.sluggify(i.name), name: i.name, actionType: i.system.actionType?.value, description: localized(i.system.description?.value) }));   /* 0.75.0: a glossary reaction (Ferocity, Buck) is only a link, so its trigger was never read */
  if (!items.some(i => i.slug === "shield-block" && i.actionType === "reaction")) { const id = actor?.attributes?.shield?.itemId, sh = id ? actor.items.get(id) : null;
    /* 0.65.0: a spell's shield (Shield and its kin, an effect that is the creature's shield) grants Shield Block by its own text */
    if (sh && (sh.type === "effect" || shieldGrantsBlock({ slug: sh.slug, text: String(sh.system?.description?.value ?? "").replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/<[^>]+>/g, " ") }))) items.push({ slug: "shield-block", name: "Shield Block", actionType: "reaction", description: "" }); }
  return reactionsOf([...items, ...reactionSpells(actor)]);
}
/** A creature's reaction spells as items for reactionsOf, each with where it is cast from and the lowest rank it can be cast at now. */
function reactionSpells(actor) {
  const out = [], focus = Number(actor?.system?.resources?.focus?.value) || 0;
  for (const e of actor?.spellcasting?.regular ?? []) { if (e.isRitual || !CASTERS.includes(e.category)) continue;
    for (const sp of e.spells?.contents ?? []) { if (sp.system?.time?.value !== "reaction") continue;
      out.push({ slug: sp.slug ?? game.pf2e.system.sluggify(sp.name), name: sp.name, actionType: "reaction", description: sp.system.description?.value ?? "", spell: { entryId: e.id, spellId: sp.id, rank: rankLeft(e, sp, focus) } }); } }
  return out;
}
/* the lowest rank a spell can be cast at now, read straight from the entry (no sheet data: this runs at every gate), or null */
function rankLeft(e, sp, focus) {
  const base = sp.rank ?? 1, slots = e.system?.slots ?? {}, ranks = Array.from({ length: 10 }, (_, k) => k + 1);
  if (sp.isCantrip) return base;
  if (e.isFocusPool) return focus > 0 ? base : null;
  if (e.isInnate) { const u = sp.system?.location?.uses; return !(u?.max > 0) || (Number(u.value) || 0) > 0 ? base : null; }
  if (e.isPrepared && !e.isFlexible) return castRank(base, ranks.map(r => ({ rank: r, left: (Array.isArray(slots[`slot${r}`]?.prepared) ? slots[`slot${r}`].prepared : Object.values(slots[`slot${r}`]?.prepared ?? {})).filter(x => x?.id === sp.id && !x.expended).length })));
  /* spontaneous or flexible: its own rank, and any higher one only when it is a signature spell */
  return castRank(base, ranks.filter(r => r === base || sp.system?.location?.signature).map(r => ({ rank: r, left: Number(slots[`slot${r}`]?.value) || 0 })));
}
/** What a reactor has for a monster's cast (0.36.0, Moment E): who (for `fits`) and the row's own fields (its numbers, its words). cast: { slug,
    name, rank, tradition, rarity, dc, damaging, teleport, monster (as players see it), gmMonster }. dist: feet from the caster. */
function castFacts(actor, x, cast, dist) {
  const entries = (actor?.spellcasting?.regular ?? []).filter(e => !e.isRitual && CASTERS.includes(e.category)), copies = [];
  let knowsIt = false;
  for (const e of entries) { const slots = e.system?.slots ?? {}, same = (e.spells?.contents ?? []).filter(sp => sameSpellSlug(sp.slug ?? "", cast.slug)); if (!same.length) continue;
    if (e.isPrepared && !e.isFlexible) { for (let r = 0; r <= 10; r++) { const list = Array.isArray(slots[`slot${r}`]?.prepared) ? slots[`slot${r}`].prepared : Object.values(slots[`slot${r}`]?.prepared ?? {});
        list.forEach((p, n) => { const sp = same.find(y => y.id === p?.id); if (!sp) return; knowsIt = true; if (!p.expended || sp.isCantrip) copies.push({ entryId: e.id, spellId: sp.id, rank: sp.isCantrip ? Math.max(1, Math.ceil((actor.level || 1) / 2)) : r, slot: n, kind: "prepared" }); }); } }
    else if (["spontaneous", "prepared"].includes(e.category)) { knowsIt = true;   /* a repertoire, or a flexible caster's collection (review 7) */
      const spont = e.category === "spontaneous";
      for (const sp of same) for (let r = sp.rank ?? 1; r <= 10; r++) if ((r === sp.rank || sp.system?.location?.signature) && (Number(slots[`slot${r}`]?.value) || 0) > 0) copies.push({ entryId: e.id, spellId: sp.id, rank: r, kind: spont ? "spontaneous" : "flexible", spontaneous: true }); } }
  const row = KNOWN[x.slug] ?? {}, who = { dist, knowsIt, tradition: x.spell ? actor.spellcasting?.get(x.spell.entryId)?.tradition ?? null : null, spellRank: x.spell?.rank ?? null };
  const counterMod = e => (e?.statistic?.check?.modifiers ?? []).filter(m => m.enabled && ["ability", "proficiency"].includes(m.type)).reduce((n, m) => n + m.modifier, 0);   /* Player Core pg. 431: attribute + proficiency */
  const out = { cast: { slug: cast.slug, name: cast.name, rank: cast.rank, monster: cast.monster } };
  const dcOk = Number.isFinite(Number(cast.dc)) && cast.dc != null;   /* no spell DC to roll against: never a counter (review 1) */
  if (row.counter === "same") { const usable = copies.filter(c => actor.spellcasting?.get(c.entryId)?.category === (row.entries === "spontaneous" ? "spontaneous" : "prepared"));
    const copy = dcOk ? counterCopy(usable, cast.rank) : null; who.hasSame = !!copy; if (copy) Object.assign(out, { copy, mod: counterMod(actor.spellcasting.get(copy.entryId)), dc: cast.dc }); }
  else if (row.counter === "siphon" && !dcOk) who.dist = Infinity;   /* out of its range: not asked */
  else if (row.counter === "siphon") Object.assign(out, { mod: counterMod(actor.spellcasting?.get(x.spell?.entryId)), dc: cast.dc, myRank: (x.spell?.rank ?? 5) + 2 });
  else if (row.counter === "auto") Object.assign(out, { rank: cast.rank });
  else if (row.recognize) { const skill = TRADITION_SKILL[cast.tradition], st = skill ? actor.skills?.[skill] : null, prof = Number(st?.rank) || 0;
    Object.assign(out, { skill, skillName: st?.label ?? skill, mod: Number(st?.mod) || 0, prof, rdc: recognizeDc(cast.rank, cast.rarity), rarity: cast.rarity, auto: prof > 0 && recognizeDegree(0, { prof, rank: cast.rank, rarity: cast.rarity }) >= 2 }); }
  const r = { slug: x.slug, reaction: row.name, ...out };
  out.detail = castDetail(r); out.words = castWords(r, cast.monster, cast.name); out.gmWords = castWords(r, cast.gmMonster, cast.name, true);
  if (out.detail) { out.words = `${out.words} (${out.detail})`; out.gmWords = `${out.gmWords} (${out.detail})`; }
  return { who, row: out };
}
/** The users who answer for an actor: its non-GM owners who are online. None: the GM answers on the card. */
const answerersOf = actor => game.users.filter(u => u.active && !u.isGM && actor?.testUserPermission?.(u, "OWNER")).map(u => u.id);
/** Does this creature perceive the monster now (observed or concealed)? Below ground or GM-hidden it doesn't; without Visioner, seen. */
function perceivesNow(observer, tok) {
  if (tok.hidden || isBelow(tok) || !seesFloor(observer, tok)) return false;
  const vis = visionerApi(); if (!vis) return true;
  try { return !HIDDEN.includes(vis.getVisibility(observer.id, tok.id) ?? "observed"); } catch { return true; }
}
/** The monster as a reactor may see it named: its token name when its name shows to players, otherwise "A creature". */
function moverName(tok) { const N = CONST.TOKEN_DISPLAY_MODES; return [N.ALWAYS, N.HOVER].includes(tok.displayName) ? tok.name : "A creature"; }
/** The highest circumstance bonus on a creature's AC now; without a raised shield's own (review finding 5: circumstance bonuses don't stack, so a new
    one adds only what it beats). */
function circNow(actor, { noShield = false } = {}) {
  return Math.max(0, ...(actor?.armorClass?.modifiers ?? []).filter(m => m.type === "circumstance" && m.enabled && m.modifier > 0 && !(noShield && /shield/i.test(`${m.slug ?? ""} ${m.label ?? ""}`))).map(m => m.modifier));
}
/** Who can react at this gate, with which reaction: characters on the other side, able to act, with a known reaction that fits; Reactive Strike and
    Nimble Dodge also need to perceive the monster (review finding 15: Shield Block and Reactive Shield don't). One row per reaction (`id`).
    o: { target, melee, damageTypes, at, elev (where it was, for reach), anyReach (route gates: reach is checked per square) } */
function reactorsFor(combat, tok, gate, o = {}) {
  const scene = sceneOf(combat), out = [], me = o.at ? { pos: o.at, span: sizeOf(tok) } : placeOf(tok, scene), myElev = o.elev ?? elevUp(tok);
  for (const c of combat.combatants) {
    const t = c.token, a = t?.actor;
    if (!t || t.id === tok.id || !reactsLikeParty(a) || !a.isEnemyOf?.(tok.actor) || t.hidden || t.getFlag(ID, "escaped") || isBelow(t) || !floorsMeet(t, tok)) continue;
    if (cantReact(a)) continue;
    /* no reaction to use (0.27.0; Rhea, PR-6 and PR-11): its box is ticked, or it is Delaying (PF2e HUD's hourglass; Player Core pg. 416) */
    const spent = reactionUsed(combat, t.id) || turns(combat).reacted?.[t.id] ? "used" : game.modules.get(HUD)?.active && c.flags?.[HUD]?.delayed ? "delaying" : null;   /* `reacted`: its own Reactive Strike, when the module runs it too (review 12) */
    const reach = a.getReach?.({ action: "attack" }) ?? 5, p = placeOf(t, scene), sees = perceivesNow(t, tok);
    const dist = Math.min(...[[0, 0], ...(partOffsets(tok, scene).parts ?? [])].map(([a, b]) => distanceBetween({ x: me.pos[0] + a, y: me.pos[1] + b, size: me.span, elev: myElev }, { x: p.pos[0], y: p.pos[1], size: p.span, elev: elevUp(t) }, { reach })));
    const sh = a.attributes?.shield, ally = !!o.target?.actor && o.target.id !== t.id && !!a.isAllyOf?.(o.target.actor);
    const who = { inReach: !cantAttack(a) && (o.anyReach || dist <= reach), isTarget: o.target?.id === t.id, isAlly: ally, shieldRaised: !!sh?.raised && !sh?.broken, hasShield: !!sh?.itemId && !sh?.broken && (sh?.ac ?? 0) > 0,
      /* Moments A to C (0.37.0) */
      dist, isAllyOfTarget: ally, distTarget: o.target && o.target.id !== t.id ? feetBetween(t, o.target, scene) : 0, offGuard: !!a.hasCondition?.("off-guard") || !!o.offGuard, encumbered: !!a.hasCondition?.("encumbered"), spellShield: !!spellShieldOf(a),   /* o.offGuard: against this attack only, by flanking (0.67.2) */
      canBleed: !(a.attributes?.immunities ?? []).some(m => m.type === "bleed"), familiarNear: familiarNear(a, t, scene),
      /* Moments D and F (0.38.0) */
      targetLiving: o.target?.actor ? (o.target.actor.modeOfBeing ?? "living") === "living" : null, wounded: (Number(a.getCondition?.("wounded")?.value ?? a.attributes?.wounded?.value) || 0) > 0, alsoSaves: (o.savers ?? []).includes(t.id),
      /* Moments G to I (0.39.0): your champion's aura (Everdistant Defense) */
      auraFt: auraFeet(t, "champions-aura"), targetInMyAura: !!o.target && (o.target.id === t.id || inAura(t, "champions-aura", [o.target])) };
    for (const x of reactionsFor(a)) { if (!x.known) continue;
      /* 0.39.13 (Rhea, 2026-11-23): a blinded reactor can still Counterspell a spell with a spoken part (the concentrate trait) it can hear (not deafened), and is not offered it for a silent one */
      const canSense = KNOWN[x.slug]?.counter === "same" && a.hasCondition?.("blinded") ? !!o.cast?.spoken && !a.hasCondition?.("deafened") : sees;
      if (!(canSense || !(NEED_SIGHT.includes(x.slug) || KNOWN[x.slug]?.sees))) continue;
      const row = KNOWN[x.slug], cf = gate === "cast" && o.cast ? castFacts(a, x, o.cast, dist) : null, f4 = RX4.has(x.slug) ? rx4Facts(a, x, tok, o, t, gate) : null, w = { ...who, ...(cf?.who ?? {}), ...(f4?.who ?? {}), canCast: !x.spell || x.spell.rank != null, inAura: !!row.aura && (row.own ? !!o.target && o.target.id === t.id && inAura(t, row.aura, [tok]) : ally && inAura(t, row.aura, [tok, o.target])), freqOk: freqOk(a, tok, x.slug) };
      if (row.armor && !(a.wornArmor && !a.wornArmor.isBroken)) continue;
      if (x.slug === "shield-of-reckoning" && !a.items.some(it => it.slug === "glimpse-of-redemption")) continue;   /* its champion's reaction must be one the module runs (review, 0.37.0) */   /* Sacrifice Armor needs armor that isn't broken */
      /* 0.46.0 (the live test: she looked for Counterspell and found only Recognize Spell): a Counterspell it can't use for want of the same spell is said on the card */
      if (gate === "cast" && row.counter === "same" && cf && !w.hasSame && !spent && (canSense || !row.sees)) o.skipped?.push({ name: t.name, reaction: x.name, why: w.knowsIt ? `no unspent ${o.cast?.name ?? "copy of that spell"} left to counter with` : `${o.cast?.name ?? "that spell"} isn't ${x.slug.endsWith("spontaneous") ? "in their repertoire" : "prepared"}, and Counterspell needs the same spell`, token: t.id, pos: p.pos, span: p.span, elev: elevUp(t), reach });
      if (!fits(x.slug, gate, w, { melee: !!o.melee, damageTypes: o.damageTypes ?? [], ranged: !!o.ranged, strike: o.strike, degree: o.degree, close: !!o.close, attack: o.attack, magic: !!o.magic, ...(o.cast ?? {}),
        drops: !!o.drops, dies: !!o.dies, death: !!o.death, isSpell: !!o.isSpell, traits: o.traits ?? [], savers: (o.savers ?? []).length, saveStat: o.saveStat ?? null, cond: o.cond ?? null, foeTraits: o.foeTraits ?? [] })) continue;
      if (spent) { o.skipped?.push({ name: t.name, reaction: x.name, why: spent, token: t.id, pos: p.pos, span: p.span, elev: elevUp(t), reach }); continue; }
      /* Prophet's Luck (0.38.0): the player predicts, so it is two rows, one a button each */
      if (x.slug === "prophets-luck") { for (const predict of ["success", "failure"]) { const r4 = { ...f4.row, predict }; r4.numbers = rx4Detail({ slug: x.slug, ...r4 }); r4.words = `${f4.row.words} (${r4.numbers})`;
          out.push({ id: `${t.id}:${x.slug}:${predict}`, token: t.id, actor: a.id, name: t.name, reaction: `Prophet's Luck: ${predict === "success" ? "it succeeds" : "it fails"}`, slug: x.slug, gate, pos: p.pos, span: p.span, elev: elevUp(t), reach,
            ...(o.kind ? { kind: o.kind } : {}), ...(x.spell ? { spell: x.spell } : {}), ...r4 }); }
        continue; }
      out.push({ id: `${t.id}:${x.slug}`, token: t.id, actor: a.id, name: t.name, reaction: x.name, slug: x.slug, gate, pos: p.pos, span: p.span, elev: elevUp(t), reach,
        ...(o.kind ? { kind: o.kind } : {}), ...(x.spell ? { spell: x.spell } : {}), ...(x.slug === "shield-block" && who.spellShield ? { spellShield: true } : {}), ...(cf?.row ?? {}), ...(row.aura === "champions-aura" ? { value: glimpseResistance(a.level), guilt: a.items.some(it => it.slug === "weight-of-guilt") } : {}),
        ...(RX3.has(x.slug) ? rx3Facts(a, x, tok, o, t) : {}), ...(f4?.row ?? {}), ...(RX5.has(x.slug) ? rx5Facts(a, x, tok, o, t, gate, w) : {}) }); }
  }
  return out;
}
/* ---------- Moments D and F (0.38.0; the full reactions pass, release 4) ---------- */
/* Rhea, 2026-11-16 (q-35, "Run simple, Pause rest"): someone would drop to 0 or die (asked in the damage moment's question when the hit as rolled
   could do it), and a save against a monster's spell (before the roll: asked in the cast moment's question, before the spell is cast; after the
   result: asked once every save is in, before the damage). */
const RX4 = new Set(["martyrs-intervention", "breath-of-life", "loves-sacrifice", "word-of-revision", "divine-grace", "inspiring-resilience", "skeptics-defense", "elemental-counter", "prophets-luck", "keep-up-appearances", "know-oneself", "schadenfreude"]);
const SAVE_BEFORE = ["divine-grace", "inspiring-resilience", "skeptics-defense", "elemental-counter", "prophets-luck"];
/** Attribute + proficiency of a spellcasting entry's check: the counteract modifier (Player Core pg. 431). */
const counterModOf = e => (e?.statistic?.check?.modifiers ?? []).filter(m => m.enabled && ["ability", "proficiency"].includes(m.type)).reduce((n, m) => n + m.modifier, 0);
/** Elemental Counter's requirement: the highest-rank slot this creature could cast a spell of one of these elements from, or null. Prepared: an
    unspent prepared copy; spontaneous: a slot of the spell's rank (or higher for a signature spell). */
function elementSlotOf(actor, elements = []) {
  if (!elements.length) return null; let best = null;
  const take = c => { if (!best || c.rank > best.rank) best = c; };
  for (const e of actor?.spellcasting?.regular ?? []) { if (e.isRitual || !CASTERS.includes(e.category)) continue; const slots = e.system?.slots ?? {};
    const fit = (e.spells?.contents ?? []).filter(sp => !sp.isCantrip && !sp.isFocusSpell && (sp.system?.traits?.value ?? []).some(t => elements.includes(t)));
    if (e.isPrepared && !e.isFlexible) { for (let r = 1; r <= 10; r++) { const list = Array.isArray(slots[`slot${r}`]?.prepared) ? slots[`slot${r}`].prepared : Object.values(slots[`slot${r}`]?.prepared ?? {});
        list.forEach((p, n) => { const sp = fit.find(y => y.id === p?.id); if (sp && !p.expended) take({ entryId: e.id, spellId: sp.id, rank: r, slot: n, name: sp.name }); }); } }
    else for (const sp of fit) for (let r = sp.rank ?? 1; r <= 10; r++) if ((r === sp.rank || sp.system?.location?.signature) && (Number(slots[`slot${r}`]?.value) || 0) > 0) take({ entryId: e.id, spellId: sp.id, rank: r, name: sp.name }); }
  return best;
}
/** What a row of Moments D and F carries: the numbers worked out now and the window's words; who: { elementSlot } for `fits`. */
function rx4Facts(a, x, tok, o, t, gate) {
  const level = a.level ?? 1, rank = x.spell?.rank ?? (x.slug === "elemental-counter" ? cantripRank(level) : 1);
  const dc = x.spell ? a.spellcasting?.get(x.spell.entryId)?.statistic?.dc?.value ?? null : a.classDC?.value ?? null;
  const ally = o.target && o.target.id !== t.id ? o.target.name : null, row = { level, rank, ...(ally ? { ally } : {}) }, who = {};
  if (dc != null && x.slug === "schadenfreude") row.dc = dc;
  if (x.slug === "skeptics-defense") Object.assign(row, { mod: Number(a.skills?.intimidation?.mod) || 0, myRank: skepticRank(level), dc: o.spellDc ?? null, rankOf: o.spellRank ?? 1 });
  if (x.slug === "elemental-counter") { const slot = elementSlotOf(a, counteringElements(o.traits ?? []));
    who.elementSlot = !!slot && o.spellDc != null; if (slot) Object.assign(row, { slot, slotName: slot.name, myRank: slot.rank, mod: counterModOf(a.spellcasting?.get(slot.entryId)), dc: o.spellDc ?? null, rankOf: o.spellRank ?? 1 }); }
  if (x.slug === "inspiring-resilience") row.undead = (tok.actor?.modeOfBeing ?? "") === "undead";
  if (o.degree != null && gate === "saved") row.degree = o.degree;
  const numbers = rx4Detail({ slug: x.slug, reaction: KNOWN[x.slug].name, ...row });
  const words = rx4Words({ slug: x.slug, reaction: KNOWN[x.slug].name, degree: o.degree }, moverName(tok), ally, gate, o.kind && gate !== "harm" ? "spell" : ""), gm = rx4Words({ slug: x.slug, reaction: KNOWN[x.slug].name, degree: o.degree }, tok.name, ally ?? t.name, gate, o.gmKind ?? "");   /* her card names the reactor, never "you" (seen in test build 1) */
  return { who, row: { ...row, ...(numbers && !KNOWN[x.slug].pause ? { numbers } : {}), words: numbers ? `${words} (${numbers})` : words, gmWords: numbers ? `${gm} (${numbers})` : gm, ...(KNOWN[x.slug].deferCast ? { deferCast: true } : {}) } };
}
/* ---------- Moments A to C (0.37.0; the full reactions pass, release 3) ---------- */
/* Rhea, 2026-11-16 (q-35, "Run simple, Pause rest"): before a monster's attack roll, on its hit and just before its damage is applied, each reaction of
   the party that fits is asked in the same question as the others of that moment. Run rows are carried out by the module (a flat check, the monster's
   save with PF2e's own spell effect, a reroll, a resistance or less damage on the copy the damage is worked out on, damage back at the attacker);
   Pause rows are the player's to make, then Done: before or on a hit the turn then stops for the GM ("stops"), on damage it goes on. */
const RX3 = new Set(["retributive-strike", "liberating-step", "selfish-shield", "apparition-cloud", "cloud-dragons-cloak", "curse-of-recoil", "anchoring-air", "unexpected-transposition", "body-of-air", "whispers-of-warning", "sacrifice-armor", "hidebound", "rebounding-barrier", "wooden-double", "drop-dead", "champions-sacrifice", "vanish-weapon", "shield-of-reckoning", "blazing-spirit", "calcifying-sand", "consume-power", "deflecting-wave", "preemptive-reconfiguration", "eat-fire", "scintillating-safeguard", "blood-vendetta", "warping-pull", "volcanic-escape", "pyrefowl-rebuke", "blinding-fury", "overselling-flourish"]);
const BEFORE_RX = ["apparition-cloud", "cloud-dragons-cloak", "curse-of-recoil", "anchoring-air", "unexpected-transposition", "body-of-air", "everdistant-defense"];
/** Feet between two creatures, edge to edge, as reach and ranges are measured. */
/** Feet between two creatures; for a troop, from the nearest of its tokens (0.67.0, EB-85). */
function feetBetween(a, b, scene) { return Math.min(...[a, ...partsOf(a)].flatMap(x => [b, ...partsOf(b)].map(y => tokenFeet(x, y, scene)))); }
function tokenFeet(a, b, scene) { const p = placeOf(a, scene), q = placeOf(b, scene); return distanceBetween({ x: p.pos[0], y: p.pos[1], size: p.span, elev: elevUp(a) }, { x: q.pos[0], y: q.pos[1], size: q.span, elev: elevUp(b) }, {}); }
/** Is this character's familiar adjacent to it or in its space (Apparition Cloud's requirement)? */
function familiarNear(actor, tok, scene) {
  try { return scene.tokens.some(f => f.actor?.type === "familiar" && (f.actor.master?.id ?? f.actor.system?.master?.id) === actor.id && !f.hidden && feetBetween(tok, f, scene) <= 5); } catch { return false; }
}
/** A reaction limited by its frequency (once per 10 minutes, once a day) is free again: read from the stamp in game time on the creature; Calcifying
    Sand: the monster can't set it off again for 1 hour (the stamp on the monster). */
function freqOk(actor, monster, slug) {
  const row = KNOWN[slug], now = Number(game.time?.worldTime) || 0;
  if (slug === "calcifying-sand") { const at = monster?.actor?.getFlag?.(ID, `calcified.${actor.id}`); return at == null || now < at || now - at >= 3600; }
  if (!row?.freq) return true;
  const at = actor?.getFlag?.(ID, `freq.${slug}`); return at == null || now < at || now - at >= row.freq;
}
const stampFreq = async (actor, slug) => { if (KNOWN[slug]?.freq) await actor?.setFlag?.(ID, `freq.${slug}`, Number(game.time?.worldTime) || 0).catch(e => console.warn(`${ID} | frequency`, e)); };
/** What a row of Moments A to C carries: the numbers worked out now, the spell DC for a save, and the window's words. */
function rx3Facts(a, x, tok, o, t) {
  const row = KNOWN[x.slug], rank = x.slug === "eat-fire" ? cantripRank(a.level) : x.spell?.rank ?? 1, level = a.level ?? 1;
  const dc = x.spell ? a.spellcasting?.get(x.spell.entryId)?.statistic?.dc?.value ?? null : a.classDC?.value ?? a.getStatistic?.("class")?.dc?.value ?? null;
  const out = { level, rank, ...(dc != null ? { dc } : {}) };
  if (row.gates[0] === "harm" || x.slug === "hidebound" || x.slug === "rebounding-barrier") { const r = resistFor(x.slug, { level, rank, types: o.damageTypes ?? [] }); if (r) out.resist = r; }
  if (row.armor) out.less = sacrificeLess(a.wornArmor?.level ?? a.wornArmor?.system?.level?.value ?? 0);
  if (x.slug === "shield-of-reckoning") { const sh = a.attributes?.shield; Object.assign(out, { hardness: Number(sh?.hardness) || 0, shieldId: sh?.itemId ?? null }); }
  const other = o.target && o.target.id !== t.id ? o.target.name : null, detail = rxDetail({ slug: x.slug, ...out });
  const words = rxWords({ slug: x.slug, reaction: row.name }, moverName(tok), other), gm = rxWords({ slug: x.slug, reaction: row.name }, tok.name, other ?? t.name);   /* her card names whom it is for (0.39.0: it said "attacks you") */
  return { ...out, ...(detail && !row.pause ? { numbers: detail } : {}), words: detail ? `${words} (${detail})` : words, gmWords: detail ? `${gm} (${detail})` : gm };   /* numbers: shown under its name when it shares a player's window (0.37.1); a Pause row's button already says to make it yourself (review 2) */
}
/* ---------- Moments G, H and I (0.39.0; the full reactions pass, release 5) ---------- */
/* Rhea, 2026-11-16 (q-35, "Run simple, Pause rest"): a monster moving near someone (Everdistant Defense and Zephyr Slip, Pause; Reactive Strike as
   before), a condition gained (Comforting Presence, Run) and a monster beginning a reaction (Miraculous Intervention, Run at or below the
   reactor's level, the reactor's own attack roll above it). */
const RX5 = new Set(["everdistant-defense", "zephyr-slip", "comforting-presence", "miraculous-intervention"]);
/** A champion's aura's radius in feet on this token (0 when it has none, or it is off or suppressed). */
function auraFeet(holder, slug) { const aura = holder?.auras?.get?.(slug) ?? null; return Number(aura?.radius ?? holder?.actor?.auras?.get?.(slug)?.radius) || 0; }
/** A row of Moments G to I: its sentence for the player's window and her card, the aura's feet for a move's zone, and whether Miraculous
    Intervention needs the reactor's own attack roll (`makes`, with the monster's AC on her card only). */
function rx5Facts(a, x, tok, o, t, gate, w) {
  const ally = o.target && o.target.id !== t.id ? o.target.name : null, higher = x.slug === "miraculous-intervention" && (Number(tok.actor?.level) || 0) > (Number(a.level) || 0), ac = tok.actor?.armorClass?.value ?? null;
  const say = (who, gm) => rx5Words(x.slug, gate, who, { ally, cond: o.cond, higher, gm, ac });
  return { words: say(moverName(tok), false), gmWords: say(tok.name, true), ...(x.slug === "everdistant-defense" ? { auraFt: w.auraFt } : {}), ...(higher ? { makes: true, ac } : {}) };
}
/** The damage types of a damage roll, the biggest first (persistent damage left out). */
const typesOf = roll => (roll?.instances ?? []).filter(x => !x.persistent).sort((a, b) => (b.total ?? 0) - (a.total ?? 0)).map(x => x.type).filter((t, k, l) => t && l.indexOf(t) === k);
/** A Strike's facts for the damage rows: melee, and "close" (unarmed or a melee weapon without reach: Calcifying Sand). */
/** Is this item a spell or magical (react.mjs `magicalTraits`)? */
const isMagical = item => !!item && (!!item.isOfType?.("spell") || !!item.isMagical || magicalTraits(item.system?.traits?.value ?? []));
/** Was the target off-guard against this very attack (flanked, or by the attacker's own effect)? PF2e puts it on the attack card's options, not on the creature. */
const caughtOut = rec => (game.messages.get(rec?.attack?.message)?.flags?.pf2e?.context?.options ?? []).includes("target:condition:off-guard");
function strikeFacts(strike) { const it = strike?.item, melee = !!it && !it.isRanged, tr = [...(it?.system?.traits?.value ?? [])]; return { melee, close: melee && !tr.some(x => /^reach/.test(x)), attack: true, strike: true }; }
/** A spell effect from PF2e's compendium on a creature, or the module's own (rules), marked to be taken off by the module: "step" when the step ends,
    "turn" when the turn moves on, "own" when that creature's own turn begins (so "until the start of its next turn" is exact). */
async function rxEffect(actor, { uuid = null, name = null, selection = null, level = null, rules = null, end = "step", by = null } = {}) {
  let src;
  if (uuid) { src = (await fromUuid(uuid))?.toObject(); if (!src) throw new Error(`${name ?? "An effect"} isn't in PF2e's compendium.`); delete src._id;
    if (selection) { const c = src.system.rules.find(r => r.key === "ChoiceSet"); if (c) c.selection = selection; } }
  else src = { type: "effect", name, img: "icons/svg/aura.svg", system: { rules: rules ?? [] } };
  if (name) src.name = name; if (level) foundry.utils.setProperty(src, "system.level.value", level);
  foundry.utils.setProperty(src, "system.duration", { value: -1, unit: "unlimited", expiry: null, sustained: false });   /* the module takes it off at the right moment */
  foundry.utils.setProperty(src, `flags.${ID}.rxEnd`, end); if (by) foundry.utils.setProperty(src, `flags.${ID}.rxBy`, by);
  return actor.createEmbeddedDocuments("Item", [src]);
}
const CONDITION = name => game.packs.get("pf2e.conditionitems")?.index?.find(e => e.name === name)?.uuid ?? null;
const SPELL_FX = { recoilFail: "Compendium.pf2e.spell-effects.Item.sxIEPmpuBfqSeck3", recoilCrit: "Compendium.pf2e.spell-effects.Item.P4PRme5opSzyPIM2", anchoring: "Compendium.pf2e.spell-effects.Item.dIk087Q4V9pS4eMe",
  hidebound: "Compendium.pf2e.spell-effects.Item.70tKwsgD8aOj9SxG", eatFire: "Compendium.pf2e.spell-effects.Item.BGv44XBGtD4zOJBd", bloodFail: "Compendium.pf2e.spell-effects.Item.buXx8Azr4BYWPtFg", consume: "Compendium.pf2e.feat-effects.Item.m5kXngVAHiprZea1" };
/** A creature's condition for a while, as the module's own effect granting PF2e's condition. */
const conditionFx = (actor, cond, name, end, by = null, value = null) => { const uuid = CONDITION(cond); if (!uuid) throw new Error(`PF2e's ${cond} isn't in its compendium.`); return rxEffect(actor, { name, rules: [{ key: "GrantItem", uuid, ...(value ? { alterations: [{ mode: "override", property: "badge-value", value }] } : {}) }], end, by }); };
/** Take the module's timed effects off: "step" ones at a step's end, "turn" ones at a turn change, "own" ones of the creature whose turn begins. */
async function dropRxEffects(combat, ends, ownerId = null) {
  for (const c of combat?.combatants ?? []) { const a = c.token?.actor; if (!a) continue;
    /* "byTurn" (0.38.0): "for 1 round" of a reaction, until the start of its user's next turn (Skeptic's Defense, Schadenfreude) */
    const ids = (a.itemTypes?.effect ?? []).filter(e => { const w = e.getFlag?.(ID, "rxEnd"); return w && ((ends.includes(w) && (w !== "own" || tidOf(c) === ownerId)) || (w === "byTurn" && ends.includes("own") && ownerId && e.getFlag(ID, "rxBy") === ownerId)); }).map(e => e.id);
    if (ids.length) await a.deleteEmbeddedDocuments("Item", ids).catch(e => console.warn(`${ID} | effects`, e)); }
}
/** The fight is over, or a creature left it (0.67.2): no turn of it will come to take these off, so they go now. gone: that creature ({ id: its token's,
    actor }); without one, everyone's. "fight" ones stay: they last past the fight until the GM ends them (Blood Vendetta's weakness). */
export async function dropFightFx(combat, gone = null) {
  if (!isRunner() && !(game.user === game.users.activeGM && !runner()?.active)) return;   /* as clearBarriers */
  if (!combat?.started) return;   /* an encounter that never ran made none */
  const seen = new Set(), elsewhere = a => game.combats.some(c => c.id !== combat.id && c.started && c.combatants.some(x => x.token?.actor?.uuid === a.uuid));   /* in another fight: its turns there end them */
  for (const t of [...(combat?.combatants ?? []).map(c => c.token), gone]) { const a = t?.actor; if (!a || seen.has(a.uuid) || elsewhere(a)) continue; seen.add(a.uuid);
    const ids = (a.itemTypes?.effect ?? []).filter(e => { const w = e.getFlag?.(ID, "rxEnd"); return w && w !== "fight" && (!gone || t.id === gone.id || (w === "byTurn" && e.getFlag(ID, "rxBy") === gone.id)); }).map(e => e.id);
    if (ids.length) await a.deleteEmbeddedDocuments("Item", ids).catch(e => console.warn(`${ID} | effects`, e)); }
}
/** "Until the end of its next turn" (Calcifying Sand, Consume Power): an effect is armed when its holder's turn begins and taken off when that turn
    ends, so one made during the holder's own turn lasts through its next one. ended: the token whose turn just ended; begins: the one starting. */
async function endOwnTurnFx(combat, ended, begins) {
  for (const c of combat?.combatants ?? []) { const a = c.token?.actor; if (!a) continue;
    const fx = (a.itemTypes?.effect ?? []).filter(e => e.getFlag?.(ID, "rxEnd") === "ownEnd");
    const spent = fx.filter(e => tidOf(c) === ended && e.getFlag(ID, "rxArmed")).map(e => e.id); if (spent.length) await a.deleteEmbeddedDocuments("Item", spent).catch(e => console.warn(`${ID} | effects`, e));
    if (tidOf(c) === begins) for (const e of fx.filter(e => !e.getFlag(ID, "rxArmed"))) await e.setFlag(ID, "rxArmed", true).catch(() => {}); }
}
/** A monster's save against a reactor's DC, rolled through PF2e for everyone; the degree (0 to 3), or null when it couldn't be rolled. */
async function monsterSave(tok, stat, dc, label) {
  const st = tok.actor?.saves?.[stat] ?? tok.actor?.getStatistic?.(stat); if (!st || !Number.isFinite(Number(dc))) return null;
  const r = await watched(() => st.roll({ dc: { value: Number(dc), label }, skipDialog: true, extraRollOptions: ["origin:reaction"] }));
  return r?.degreeOfSuccess ?? null;
}
/** Damage back at the attacker (Rebounding Barrier, Blazing Spirit, Blood Vendetta, Volcanic Escape, Pyrefowl Rebuke): rolled for everyone with the
    reason, a basic save first when there is one, and applied by PF2e. formula: a damage formula with its types ({1d6[fire],1[persistent,fire]}). */
async function hitBack(tok, formula, { by, why, save = null, dc = null, mult = null, onCrit = null } = {}) {
  let m = mult ?? 1, worst = false;
  if (save) { const d = await monsterSave(tok, save, dc, `${why} (basic ${save === "reflex" ? "Reflex" : save})`); if (d == null) return `roll ${tok.name}'s basic ${save} save against DC ${dc} and apply ${formula} yourself`; m = SAVE_MULT[d]; worst = d === 0; }
  if (!(m > 0)) return null;
  const DamageRoll = CONFIG.Dice.rolls.find(r => r.name === "DamageRoll"), roll = await new DamageRoll(formula).evaluate(), dmg = m === 1 ? roll : roll.alter(m, 0);
  await watched(() => roll.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: by }), flavor: `<p>${esc(`${why}: ${enemyName(tok).replace(/^t/, "T")} takes ${m === 2 ? "double " : m === 0.5 ? "half " : ""}this damage.`)}</p>` }));
  await tok.actor.applyDamage({ damage: dmg, token: tok });
  if (worst) await onCrit?.();   /* what a critical failure adds to the damage (0.67.2) */
  return null;
}
/** Who is asked and has a reaction box (Rhea, 2026-11-11, PR-11): a character, or an ordinary NPC fighting on the party's side; never a minion. */
const reactsLikeParty = a => !!a && canReact({ type: a.type, traits: [...(a.traits ?? a.system?.traits?.value ?? [])] }) && (a.isOfType?.("character") || a.alliance === "party");
/** Are all of these inside a creature's aura (its champion's aura) now? The aura is PF2e's own, read from the creature: no aura when it is suppressed
    or its bearer is unconscious, and a feat that changes its size is followed (Rhea, PR-8). PF2e's own test where the map is drawn on this page;
    otherwise the distance from the bearer's edge, as an emanation is measured. */
function inAura(holder, slug, others) {
  /* a troop's aura comes from every one of its tokens, and reaches it at any of them (0.67.1) */
  if (partsOf(holder).length || others.some(x => partsOf(x).length)) return others.every(x => !!x && [holder, ...partsOf(holder)].some(h => [x, ...partsOf(x)].some(y => inAuraOf(h, slug, [y]))));
  return inAuraOf(holder, slug, others);
}
function inAuraOf(holder, slug, others) {
  const aura = holder.auras?.get?.(slug) ?? null, radius = Number(aura?.radius ?? holder.actor?.auras?.get?.(slug)?.radius) || 0; if (!(radius > 0)) return false;
  const scene = holder.parent, p = placeOf(holder, scene);
  return others.every(x => { if (!x || !floorsMeet(holder, x)) return false;
    if (typeof aura?.containsToken === "function" && holder.object && x.object) { try { return !!aura.containsToken(x); } catch (e) { console.warn(`${ID} | aura`, e); } }
    const q = placeOf(x, scene); return distanceBetween({ x: p.pos[0], y: p.pos[1], size: p.span, elev: elevUp(holder) }, { x: q.pos[0], y: q.pos[1], size: q.span, elev: elevUp(x) }, { reach: radius }) <= radius; });
}
/** Was this gate of this step asked already (before a reload, a hold or a stop)? Then its stored answers stand and nobody is listed as "not asked". */
const askedBefore = (combat, id, i, key) => !!request(combat, id)?.gates?.[i]?.[key];
/** The note for reactions that fit but weren't asked ("Shield Block not asked (reaction already used)"), once each. */
async function noteSkipped(combat, id, skipped = []) {
  const seen = new Set(), list = skipped.filter(x => { const k = `${x.name}.${x.reaction}`; if (seen.has(k)) return false; seen.add(k); return true; });
  const words = notAskedWords(list); if (words && !String(request(combat, id)?.note ?? "").includes(words)) await addNote(combat, id, words);
}

/* ---------- the party's reaction boxes (0.27.0) ---------- */
/* Rhea, 2026-11-11 (PR-2, PR-3, PR-9): "a checkbox ... to track if a player has their reaction still for that round. It would auto track when an
   action is used that consumes it and it would come back at the start of their turn. I'd treat it like a focus point." The boxes live on the
   Combat's flag (`turns.rx.<token id>`): ticked by the module when React is pressed in one of its questions or a reaction's card shows, or by hand
   (the GM for anyone, a player for their own character, through the runner); cleared when that creature's turn begins. A new fight has none, so
   everyone starts with their reaction ready. Nothing is put on tokens or in PF2e HUD's tracker. */
export const reactionUsed = (combat, tokenId) => turns(combat).rx?.[tokenId] ?? null;
/** The rows of the Party reactions block and the players' chips: every creature on the party's side that can react. */
export function partyReactors(combat) {
  const out = []; if (!combat?.started) return out;
  for (const c of combat.combatants) { const t = c.token, a = t?.actor; if (!t || !a || c.defeated || a.alliance !== "party" || !reactsLikeParty(a)) continue;
    const ready = turns(combat).ready?.[t.id] ?? null, waiting = Object.entries(turns(combat).requests ?? {}).find(([, r]) => r?.readied?.tokens?.includes(t.id) && r.round === combat.round)?.[0] ?? null;
    out.push({ id: t.id, name: t.name, used: reactionUsed(combat, t.id), delaying: !!(game.modules.get(HUD)?.active && c.flags?.[HUD]?.delayed), cant: cantReact(a), mine: !game.user.isGM && !!a.testUserPermission?.(game.user, "OWNER"), ready, waiting }); }
  return out;
}
const writeUsed = (combat, tokenId, v) => saveTurns(combat, { [`rx.${tokenId}`]: v ? whole({ round: combat.round, at: Date.now(), ...v }) : null });
/** Tick or clear a box by hand: a GM for anyone, a player for a character they own (the runner writes it for them). */
export async function setReactionUsed(combat, tokenId, used) {
  const t = sceneOf(combat)?.tokens.get(tokenId); if (!t?.actor || !combat.started) return;
  if (!game.user.isGM) { if (!t.actor.testUserPermission(game.user, "OWNER")) return; reachRunner(); return emitSocket({ t: "rx", combat: combat.id, token: tokenId, used: !!used }); }
  await writeUsed(combat, tokenId, used ? { by: "hand", user: game.user.name } : null);
}
/** The module's own tick: a reaction it saw used. Never over a box already ticked. */
async function markUsed(combat, tokenId, reaction, by = "module") { if (!isRunner() || !combat?.started || reactionUsed(combat, tokenId)) return; await writeUsed(combat, tokenId, { by, reaction }); }
/** A reaction used outside the module's questions (the runner's `createChatMessage` hook): the card of a reaction, or of a reaction spell being
    cast, ticks its owner's box. A card can also be an ability only shown in chat, which is why the box can be cleared with a click. */
export function onReactionCard(message) {
  if (!isRunner()) return;
  const tok = message.speaker?.token ? game.scenes.get(message.speaker.scene)?.tokens.get(message.speaker.token) : null, combat = tok && fightOf(tok);
  if (!combat || tok.actor?.alliance !== "party" || !reactsLikeParty(tok.actor) || reactionUsed(combat, tok.id)) return;
  const f = message.flags?.pf2e ?? {}; if (f.context?.type && f.context.type !== "spell-cast") return;   /* a roll's card follows an action already seen */
  let item = null; try { item = message.item ?? (f.origin?.uuid ? fromUuidSync(f.origin.uuid) : null); } catch { item = null; }
  if (!item) return;
  const used = item.type === "spell" ? item.system?.time?.value === "reaction" && !!f.casting : ["action", "feat"].includes(item.type) && item.system?.actionType?.value === "reaction";
  if (used) markUsed(combat, tok.id, item.name, "card").catch(e => console.warn(`${ID} | reaction box`, e));
}
/* ---------- Ready (0.35.0; Rhea, 2026-11-16, q-37: ""Now!" button (Recommended)") ---------- */
/* A Ready card posted by a party member marks them readied (`turns.ready.<token id>`: the round, and the trigger the player types on the chip, may be
   blank). While anyone readied still has their reaction, each monster step waits READY_WAIT_MS before it resolves (and once after the last), and a
   move goes a square at a time. Now! ticks the reaction box, clears Readied and puts the character on the turn in hand (`readied`): the running step
   waits where it is (before the step, or in the square a move was entering), as it waits for a reaction question, until that player's Done or her
   Continue; then the look before the step runs again (a move goes on from where it stopped). A turn not running when Now! comes waits the same way
   once Do it or Auto runs it. Readied clears at that character's next turn (or a round later if that turn never comes), on Now!, or by Clear on her
   card. Rules: Ready, Player Core pg. 417, checked on Archives of Nethys 2026-11-16 (it uses the reaction; it lasts until the start of the reader's
   next turn). */
async function setReady(combat, tok) {
  if (!isRunner() || !combat?.started || tok.actor?.alliance !== "party" || !reactsLikeParty(tok.actor) || !combat.combatants.some(c => tidOf(c) === tok.id)) return;
  const was = turns(combat).ready?.[tok.id];
  await saveTurns(combat, { [`ready.${tok.id}`]: whole({ round: combat.round, at: Date.now(), trigger: was?.trigger ?? "" }) });
}
/** Who is readied and can still act on it now: their reaction unused, in this fight, standing, and readied this round or the last (a readied
    action lasts until the start of their next turn: a character whose turn never came isn't readied for ever). [{ id, name, trigger }] */
export function readiedNow(combat) {
  const out = []; if (!combat?.started) return out;
  for (const [id, v] of Object.entries(turns(combat).ready ?? {})) { if (!v) continue; const c = combat.combatants.find(x => tidOf(x) === id), t = c?.token;
    if (!t?.actor || c.defeated || reactionUsed(combat, id) || isDown(t.actor) || (Number(v.round) || 0) < combat.round - 1) continue; out.push({ id, name: t.name, trigger: v.trigger ?? "" }); }
  return out;
}
/** The chip's and the card's buttons: a player's go to the runner by socket; on the runner they act at once. op: "text" (the trigger), "now",
    "done" (also her Continue, with the turn's request id), "clear" (a GM's). */
export async function readyAct(combat, tokenId, op, text = "", requestId = null) {
  if (!["text", "now", "done", "clear"].includes(op)) return;
  if (op === "clear" && !game.user.isGM) return;
  if (isRunner()) return readyNowOn(combat, tokenId, op, text, game.user, requestId);
  reachRunner(); emitSocket({ t: "ready", combat: combat.id, token: tokenId, op, text: op === "text" ? cleanTrigger(text) : "", request: requestId });
}
/* Ready presses run one after another per fight (0.39.6, B-10: two Now! in the same instant each read `readied`, then each wrote it back with only
   their own token, and one was lost). A failed press never stops the line. */
const readyLine = new Map();
function readyNowOn(combat, tokenId, op, text, from, requestId = null) {
  const key = combat?.id, run = (readyLine.get(key) ?? Promise.resolve()).catch(() => {}).then(() => readyNowRun(combat, tokenId, op, text, from, requestId));
  const tail = run.catch(() => {}); readyLine.set(key, tail);
  tail.then(() => { if (readyLine.get(key) === tail) readyLine.delete(key); });
  return run.then(v => v);   /* a fresh promise: a caller that drops it still gets the unhandled-rejection signal, and a null combat is a rejection (as before) */
}
async function readyNowRun(combat, tokenId, op, text, from, requestId = null) {
  if (op === "done") {
    /* her Continue ends the wait for everyone on that turn; a player's Done only for their own character, on this round's turn */
    const reqs = Object.entries(turns(combat).requests ?? {}).map(([id, x]) => ({ ...x, id }));
    const r = from?.isGM && requestId ? reqs.find(x => x.id === requestId && x.readied) : reqs.find(x => x.round === combat.round && x.readied?.tokens?.includes(tokenId));
    if (!r) return;
    const left = from?.isGM && requestId ? [] : r.readied.tokens.filter(t => t !== tokenId);
    await save(combat, r.id, { readied: left.length ? whole({ ...r.readied, tokens: left, names: r.readied.names.filter((_, k) => r.readied.tokens[k] !== tokenId) }) : null });
    return;
  }
  const t = sceneOf(combat)?.tokens.get(tokenId); if (!t) return;
  const was = turns(combat).ready?.[tokenId];
  if (op === "text") { if (was) await saveTurns(combat, { [`ready.${tokenId}`]: whole({ ...was, trigger: cleanTrigger(text) }) }); return; }   /* the whole record: never a field on one just cleared */
  if (op === "clear") { await saveTurns(combat, { [`ready.${tokenId}`]: null }); return; }
  /* now */
  if (!was || reactionUsed(combat, tokenId)) return;
  await saveTurns(combat, { [`ready.${tokenId}`]: null, [`rx.${tokenId}`]: whole({ round: combat.round, at: Date.now(), by: "ready", reaction: "Ready", user: from?.name ?? null }) });   /* Now! ticks the box: Ready is the reaction */
  const r = currentRequest(combat);
  if (!r || r.reaction || ["done", "manual", "fled"].includes(r.state)) return;   /* no monster turn to wait: the player acts, the box shows it */
  const rd = r.readied ?? { tokens: [], names: [], moved: false };
  await save(combat, r.id, { readied: whole({ ...rd, tokens: [...rd.tokens, tokenId], names: [...rd.names, t.name], at: Date.now() }) });
}
/** While a readied action is being taken (Now! pressed), the step waits where it is. Returns "ok" once everyone readied pressed Done (or she pressed
    Continue), "manual" (Play it myself), "held" (Hold) or "gone" (the turn moved on). moved: it waits in the middle of a move. */
async function waitReadied(combat, id, moved = false) {
  if (moved && request(combat, id)?.readied?.tokens?.length && !request(combat, id).readied.moved) await save(combat, id, { "readied.moved": true });   /* 0.56.0 (EB-47): never a half record */
  for (;;) {
    const n = request(combat, id); if (!n?.readied?.tokens?.length) return "ok";
    if (n.state === "manual") return "manual"; if (turnMovedOn(combat, n)) return "gone";
    /* Hold ends this wait as anywhere (0.67.2); the readied action still has its Done, and Do it waits for it. Not in the middle of a move, which can't
       be taken up again: there it goes on after Done, and Hold stops the turn before its next step */
    if (n.hold && !moved) return "held";
    await new Promise(r => setTimeout(r, 250));
  }
}
/** Before a monster step resolves, while someone is readied: wait READY_WAIT_MS for a Now!, and then for the readied action. "ok" to go on with the
    step (the caller looks again if a readied action was taken: `took`), "manual", "gone", or "held" (Hold pressed meanwhile). */
async function readyWindow(combat, id) {
  let took = false;
  if (request(combat, id)?.readied) { took = true; const w = await waitReadied(combat, id); if (w !== "ok") return { w }; }
  if (!readiedNow(combat).length) return { w: "ok", took };
  const end = Date.now() + READY_WAIT_MS;
  while (Date.now() < end) {
    await new Promise(r => setTimeout(r, 150)); const n = request(combat, id);
    if (!n || n.state === "manual") return { w: "manual" }; if (turnMovedOn(combat, n)) return { w: "gone" }; if (n.hold) return { w: "held" };
    if (n.readied?.tokens?.length) { const w = await waitReadied(combat, id);   /* 0.56.0 (EB-47): a record with no tokens is nobody readied */ return w === "ok" ? { w: "ok", took: true } : { w }; }
  }
  return { w: "ok", took };
}
/** What the turn does after the wait: null to go on, or the request's ending. */
const readyEnd = (combat, id, i, w) => w === "manual" ? save(combat, id, { state: "manual" }).then(() => true) : w === "gone" ? save(combat, id, { state: "stopped", pos: i, note: joinNote(combat, id, `The turn moved on during a readied action, before step ${i + 1}.`) }).then(() => true) : w === "held" ? save(combat, id, { state: "held", hold: false, pos: i, note: "Held before the next step." }).then(() => true) : null;
/* Attack rolls made while a question is open, from any page (the createChatMessage hook): a Reactive Strike's critical hit disrupts a manipulate action.
   Collected on the runner by the hook, not compared by clocks (review finding 14). */
const rxWatch = new Map();
export function noteReactionRoll(message) {
  if (!rxWatch.size || !["attack-roll", "spell-attack-roll"].includes(message.flags?.pf2e?.context?.type)) return;   /* a spell attack too (0.39.0: Miraculous Intervention) */
  const roll = message.rolls?.[0], r = { actor: message.actor?.id ?? message.speaker?.actor ?? null, target: String(message.flags.pf2e.context.target?.token ?? ""), outcome: message.flags.pf2e.context.outcome ?? null,
    spell: message.flags.pf2e.context.type === "spell-attack-roll" || (message.flags.pf2e.context.options ?? []).some(x => /(?:^|:)item:type:spell$/.test(x)), total: roll?.total ?? null, natural: roll?.dice?.[0]?.results?.find(x => x.active !== false)?.result ?? null };
  for (const w of rxWatch.values()) w.push(r);
}
const strip = ({ users, words, gmWords, pos, span, elev, reach, ...x }) => x;
/** Ask the reactions in `list` and wait: players by a prompt in their browser, the GM on the card. key names the gate within step i ("before",
    "move:<route index>", "stay", "hit"). Returns { done, list (each with its answer), rolls (attack rolls made meanwhile), held } once everyone has
    answered, passed, run out of time, the GM pressed Continue or Hold, or the monster went down; "manual" when the GM took the turn; "gone" when the
    turn moved on. Each gate is asked once: a reload while asking keeps what was answered and skips the rest, with a note (review finding 2). The
    question (`react`) is cleared on every way out (review finding 3). */
async function askReactions(combat, id, i, key, gate, tok, list, kind = "", gmKind = null) {
  /* what was asked once is never worked out again (0.27.0, seen live: after a reload the champion who had reacted had her box ticked, so her row was
     gone from a fresh list, and her answer with it): the stored question wins over whatever `list` holds now */
  const had = request(combat, id).gates?.[i]?.[key];
  if (had?.done) return had;
  if (!had && !list.length) return { done: true, list: [], rolls: [] };
  if (had) {
    const rx = request(combat, id).react, ans = rx?.key === key ? rx.answers ?? {} : {}, final = (rx?.key === key ? rx.list : []).map(x => ({ ...strip(x), answer: ans[x.id] === "react" ? "done" : ans[x.id] ?? "continue" }));   /* a React pressed before the reload was used, as on the normal path (0.56.0, EB-47) */
    await save(combat, id, { react: null, gates: { [i]: { [key]: whole({ done: true, list: final, reloaded: true }) } }, note: joinNote(combat, id, `The page reloaded while ${tok.name}'s ${gate === "hit" ? "hit" : "action"} waited for reactions: what was answered stands and the rest were skipped. Check the chat for a reaction already rolled.`) });
    emitSocket({ t: "close", combat: combat.id, request: id, key });
    /* what was answered before the reload still counts (review 8): its box is ticked, and a reaction spell is cast */
    for (const x of final) if (!x.free && x.answer === "done") { await markUsed(combat, x.token, x.reaction); if (x.spell && !KNOWN[x.slug]?.pause && !KNOWN[x.slug]?.deferCast) await castReaction(combat, id, x); }
    return { done: true, list: final, rolls: [], reloaded: true };
  }
  const who = moverName(tok), start = request(combat, id), watchKey = `${combat.id}.${id}.${i}.${key}`, rolls = [];
  /* each row is worded by its own gate (a question can hold rows of several: a Strike in reach asks Reactive Strike and Nimble Dodge together) */
  const asked = list.map(x => { const users = answerersOf(sceneOf(combat).tokens.get(x.token)?.actor ?? game.actors.get(x.actor)), g = x.gate ?? (x.slug === "nimble-dodge" ? "attack" : gate), k = x.kind ?? kind;
    return { ...strip(x), to: users.length ? "player" : "gm", users, words: x.words ?? gateWords(g, who, { kind: k, reaction: x.reaction }), gmWords: x.gmWords ?? gateWords(g, tok.name, { kind: x.gmKind ?? (x.kind ? k : gmKind ?? k), reaction: x.reaction, whom: x.name || "a creature" }) }; });   /* a spell's name only on her card (0.36.0, review 5) */   /* the GM's card names the monster (seen live: "A creature" on her own card) */
  /* the countdown is for players' windows only: a row the GM answers on her card waits for React, Pass or Continue (Rhea, 2026-11-09, 0.20.1) */
  const until = untilFor(asked, reactionTimer(), clock());
  /* `since` moves on: waiting for a reaction is a wait on a person for the stall check (brain.mjs stallOf, review finding 9) */
  await save(combat, id, { react: whole({ key, step: i, gate, list: asked, until, answers: {}, cont: false }), since: clock(), gates: { [i]: { [key]: { asked: clock() } } } });
  rxWatch.set(watchKey, rolls); const t0 = performance.now();
  emitSocket({ t: "ask", combat: combat.id, request: id, key, until, list: asked.filter(x => x.to === "player") });
  let out = "done", held = false, settled = false; const marked = new Set();
  const skip = async (n, as) => { for (const x of asked) if (!n?.react?.answers?.[x.id] || n.react.answers[x.id] === "react") await save(combat, id, { [`react.answers.${x.id}`]: n?.react?.answers?.[x.id] === "react" ? "done" : as }); };   /* a reactor who pressed React used it (0.33.1, review): "done", not skipped */   /* one key each, so an answer arriving now isn't overwritten (review finding 12) */
  try {
    for (;;) {
      await sleep(REACT_POLL);
      const n = request(combat, id), rx = n?.react;
      if (!n || n.state === "manual") { out = "manual"; break; }
      if (!game.combats.has(combat.id) || combat.round !== start.round || combat.combatant?.id !== (start.reaction ? start.turnOf : start.combatantId)) { out = "gone"; break; }   /* a monster's reaction (0.21.0) belongs to the turn it was made on */   /* review finding 10 */
      if (!rx || rx.key !== key) break;
      if (n.hold) { held = true; await skip(n, "continue"); break; }
      if (rx.cont) { await skip(n, "continue"); break; }
      /* a reaction being used ticks its owner's box at once, and that creature's other rows in this question are skipped: one reaction (0.27.0) */
      for (const x of asked) if (!x.free && ["react", "done"].includes(rx.answers?.[x.id]) && !marked.has(x.token)) { marked.add(x.token); await markUsed(combat, x.token, x.reaction); }
      for (const rid of spentRows(asked, rx.answers ?? {})) { await save(combat, id, { [`react.answers.${rid}`]: "continue" }); emitSocket({ t: "close", combat: combat.id, request: id, key, row: rid }); }
      if (until && clock() >= until) for (const x of asked) if (x.to === "player" && !rx.answers?.[x.id]) await save(combat, id, { [`react.answers.${x.id}`]: "timeout" });
      if (finished(asked.map(x => ({ answer: request(combat, id)?.react?.answers?.[x.id] })))) break;
      if (downNow(tok) && !n.reaction?.falling) { await skip(n, "continue"); break; }   /* a Strike as it falls is made at 0 HP: the window closed as it opened (0.67.2) */
    }
    settled = true;
  } finally { rxWatch.delete(watchKey); carry(id, "p", t0);
    /* 0.56.0 (EB-21): an error inside, or the fight deleted during the question, still closes the players' windows and the stored question */
    if (!settled) { emitSocket({ t: "close", combat: combat.id, request: id, key }); try { if (game.combats.has(combat.id)) await save(combat, id, { react: null }); } catch (e) { console.warn(`${ID} | a reaction question's clean-up failed`, e); } } }
  /* the fight deleted during the question (review of 0.56.0): close the players' windows; nothing is left to write on */
  if (!game.combats.has(combat.id)) { emitSocket({ t: "close", combat: combat.id, request: id, key }); return "gone"; }
  const answers = request(combat, id)?.react?.answers ?? {}, final = asked.map(x => ({ ...strip(x), answer: answers[x.id] ?? "continue" }));
  await save(combat, id, { react: null, since: clock(), gates: { [i]: { [key]: whole({ done: true, list: final, rolls }) } } });
  /* 0.46.0 (the live test: "nothing happened", though Recognize Spell and Glimpse of Redemption had worked): who used what stays on the card */
  { const used = final.filter(x => x.answer === "done" && !HARM_SAYS.has(x.slug)); if (used.length && (out !== "done" || used.every(x => x.free))) await addNote(combat, id, `Reactions: ${answerWords(used).join("; ")}.`); }   /* 0.69.0 (F5): said once, here or in the line below */
  noteReactionAnswers(combat, tok, final);   /* fight memory (0.25.0): who strikes at a move, who blocks */
  emitSocket({ t: "close", combat: combat.id, request: id, key });
  if (out !== "done") return out;
  if (final.some(x => x.answer === "done" && !x.free && !HARM_SAYS.has(x.slug))) await addNote(combat, id, `Reactions: ${answerWords(final.filter(x => !HARM_SAYS.has(x.slug) && (!x.free || x.answer === "done") && !(x.answer === "continue" && (x.group || final.some(y => y !== x && y.token === x.token && y.answer === "done" && !y.free))))).join("; ")}.`);   /* not a champion's rows for the allies it didn't pick */
  /* a reaction spell is cast for real: its slot is spent and its card shows (0.27.0) */
  for (const x of final) if (x.answer === "done" && x.spell && !KNOWN[x.slug]?.pause && !KNOWN[x.slug]?.deferCast) await castReaction(combat, id, x);   /* a Pause row's spell is the player's to cast (0.36.0); Martyr's Intervention and Breath of Life only once they are needed (0.38.0) */
  return { done: true, list: final, rolls, held };
}
const downNow = tok => !!tok.actor?.isDead || (tok.actor?.hitPoints?.value ?? 1) <= 0;
/** The reaction questions still open for this user, shaped as the runner's "ask" (0.61.0, EB-47): a player who reloads or comes back mid-question
    gets the window again, read from the fight's own record instead of the one socket message that page missed. Rows already answered, and a
    question whose countdown has run out (the runner times those rows out), are left out. */
export function openAsksFor(userId) {
  const out = [];
  for (const combat of game.combats.filter(c => c.started)) for (const [id, r] of Object.entries(turns(combat).requests ?? {})) {
    const rx = r?.react; if (r?.state !== "running" || !rx?.key || rx.cont || !Array.isArray(rx.list) || r.gates?.[rx.step]?.[rx.key]?.done) continue;   /* only a question a running step still waits on (review 3) */
    /* a row the player pressed React on waits for its Done, with no countdown (0.67.2: a reload there left the turn waiting for the GM's Continue) */
    const late = rx.until && game.time.serverTime >= rx.until, mine = rx.list.filter(x => x.to === "player" && (x.users ?? []).includes(userId)), using = new Set(mine.filter(x => rx.answers?.[x.id] === "react").map(x => x.token));
    const list = mine.filter(x => rx.answers?.[x.id] === "react" || (!rx.answers?.[x.id] && !late && (x.free || !using.has(x.token)))).map(x => rx.answers?.[x.id] === "react" ? { ...x, pressed: true } : x); if (list.length) out.push({ t: "ask", combat: combat.id, request: id, key: rx.key, until: rx.until ?? null, list });
  }
  return out;
}
/** Cast a reaction spell for its caster (React was pressed for it): the entry's own cast, as a sheet's Cast does. Its card is a manipulate action when
    the spell is, so a monster's Reactive Strike to it is offered by the usual watcher, and one taken by itself (Auto) goes first: the turn's own
    action steps aside for it (one roller at a time). */
async function castReaction(combat, id, x) {
  const i = request(combat, id)?.pos ?? 0;   /* the step it was cast during, for what it may leave the GM (0.72.0) */
  const actor = sceneOf(combat).tokens.get(x.token)?.actor, entry = actor?.spellcasting?.get(x.spell?.entryId), spell = entry?.spells?.get(x.spell?.spellId);
  if (!entry || !spell || x.spell?.rank == null) { await leave(combat, id, i, `I couldn't cast ${x.reaction} for ${x.name}: spend ${pro("{their}", P(sceneOf(combat).tokens.get(x.token ?? x.id), combat))} slot yourself.`); return; }
  try { await watched(() => entry.cast(spell, { rank: x.spell.rank, consume: true })); }
  catch (e) { console.error(`${ID} | reaction spell`, e); await leave(combat, id, i, `I couldn't cast ${x.reaction} for ${x.name} (${e.message}): spend ${pro("{their}", P(sceneOf(combat).tokens.get(x.token ?? x.id), combat))} slot yourself.`); return; }
  const autoOpen = () => queued.size > 0 || openReactions(combat).some(r => r.id !== id && r.reaction?.auto && ["ready", "running"].includes(r.state));   /* never itself: a monster's own Reactive Strike can be the one asking (review 1) */
  let seen = false; for (let t = 0; t < 8 && !seen; t++) { await sleep(250); seen = autoOpen(); }
  if (!seen || !running.has(id)) return;
  running.delete(id); try { for (let t = 0; t < 300 && autoOpen(); t++) await sleep(200); } finally { running.add(id); }
  const own = sceneOf(combat)?.tokens.get(request(combat, id)?.tokenId); if (levelOf(own)) await ensureScene(combat, own);   /* a reaction from another floor may have turned the page (0.68.2) */
}
/** After the reactions to a monster's cast (0.36.0, Moment E): each one used is carried out once. Counterspell spends the reactor's copy and rolls
    the counteract check; Nullify counteracts at once and costs its caster HP; Shadow Siphon rolls and halves the damage on a success; Recognize
    Spell is rolled in secret and told to that player only (in their window, never a whispered card) and to the GM's card; a Pause row (Mimic
    Spell, Spell Riposte, Redirect Teleportation) stops the turn before the spell so the GM can rule on it. Returns "countered", "paused", "ask"
    or null. What was done is kept on the gate (`counter`), so a Do it after a stop never rolls again. */
async function castAnswers(combat, id, i, step, tok, list, cast) {
  const used = list.filter(x => x.answer === "done" && x.gate === "cast"); if (!used.length) return null;
  const had = request(combat, id).gates?.[i]?.counter;
  if (had?.result) return had.result === "paused" ? null : had.result === "countered" ? "countered" : null;   /* paused once: her Do it means go on */
  if (had?.started) { await addNote(combat, id, `The page reloaded while ${tok.name}'s ${cast.name} was being countered: check the chat for the counteract check and spend any slot yourself. If it was countered, play the rest of the turn yourself; if not, Do it casts the spell.`); await save(combat, id, { gates: { [i]: { counter: { result: "ask" } } } }); return "ask"; }
  await save(combat, id, { gates: { [i]: { counter: { started: true } } } });
  const scene = sceneOf(combat); let result = null, siphon = false;
  const roll = async (x, mod, dc, mine, reaction) => {
    const r = await new Roll(`1d20 + ${Number(mod) || 0}`).evaluate(), nat = r.dice[0]?.results?.[0]?.result ?? r.total - mod, degree = degreeAgainst(r.total, nat, dc), ok = counteracts(degree, mine, cast.rank);
    const line = counterLine({ who: x.name, reaction, monster: cast.monster, spell: cast.name, total: r.total, dc, degree, ok, halved: x.slug === "shadow-siphon" });
    await watched(() => r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: scene.tokens.get(x.token) }), flavor: `<p>${esc(line)}</p>` }));   /* for everyone (PR-10) */
    await addNote(combat, id, line); return ok; };
  for (const x of used) { const a = scene.tokens.get(x.token)?.actor; if (!a) continue;
    try {
      if (result === "countered" && (x.slug.startsWith("counterspell") || ["nullify", "shadow-siphon"].includes(x.slug))) { const second = scene.tokens.get(x.token); await addNote(combat, id, `${x.name}'s ${x.reaction} wasn't needed: the spell was already countered, so no spell of ${pro("{theirs}", P(second, combat))} was spent.`);
        await refund(combat, id, second, x.reaction, `${x.name}'s reaction is back.`); continue; }   /* 0.67.2: its box stayed ticked */
      if (x.slug.startsWith("counterspell")) {
        const e = a.spellcasting?.get(x.copy?.entryId), sp = e?.spells?.get(x.copy?.spellId);
        let spent = false; try { spent = !!(e && sp && await e.consume(sp, x.copy.rank, x.copy.slot)); } catch (err) { console.warn(`${ID} | counterspell slot`, err); }
        if (!spent) await leave(combat, id, i, `I couldn't spend ${x.name}'s ${cast.name} for Counterspell: spend it yourself.`);
        if (await roll(x, x.mod, x.dc, x.copy?.rank ?? cast.rank, "Counterspell")) result = "countered";
      } else if (x.slug === "nullify") {
        if (x.spell) await castReaction(combat, id, x);   /* here, not as the question closed (0.67.2) */
        const hp = await new Roll(`${Math.max(1, cast.rank)}d8`).evaluate(), now = a.hitPoints?.value ?? 0, left = Math.max(0, now - hp.total);
        await a.update({ "system.attributes.hp.value": left });
        const line = `${x.name} uses Nullify on ${String(cast.monster).replace(/^A creature$/, "a creature")}'s ${cast.name}: it is counteracted automatically, and the feedback costs ${x.name} ${hp.total} HP (${cast.rank}d8).`;
        await watched(() => hp.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: scene.tokens.get(x.token) }), flavor: `<p>${esc(line)}</p>` }));
        await addNote(combat, id, line); result = "countered";
        if (left === 0) await leave(combat, id, i, `${x.name} is at 0 HP from Nullify: apply Dying as for any drop to 0 (it is HP lost, so the module didn't).`, scene.tokens.get(x.token));   /* review 8 */
      } else if (x.slug === "shadow-siphon") { if (x.spell) await castReaction(combat, id, x); if (await roll(x, x.mod, x.dc, x.myRank, "Shadow Siphon")) siphon = true; }
      else if (x.slug === "recognize-spell") {
        const r = await new Roll(`1d20 + ${Number(x.mod) || 0}`).evaluate(), nat = r.dice[0]?.results?.[0]?.result ?? 10;
        const degree = recognizeDegree(degreeAgainst(r.total, nat, x.rdc), { prof: x.prof, rank: cast.rank, rarity: x.rarity }), words = recognizeWords(degree, cast.name, cast.rank);
        const users = answerersOf(a); if (users.length) emitSocket({ t: "told", users, title: `Recognize Spell: ${x.name}`, lines: [words] });
        await addNote(combat, id, `${x.name}'s Recognize Spell (rolled in secret: ${r.total} vs DC ${x.rdc}, ${CHECK_OUTCOMES[degree]}): ${degree === 0 ? `tell ${pro("{them}", P(scene.tokens.get(x.token), combat))} it is another spell of your choice.` : users.length ? `told ${pro("{them}", P(scene.tokens.get(x.token), combat))}: "${words}"` : `tell ${pro("{them}", P(scene.tokens.get(x.token), combat))}: "${words}"`}`);
        if (degree === 3) await a.createEmbeddedDocuments("Item", [{ name: "Recognize Spell (+1)", type: "effect", img: "icons/svg/eye.svg", system: { rules: ["ac", "saving-throw"].map(selector => ({ key: "FlatModifier", selector, type: "circumstance", value: 1, label: "Recognize Spell", slug: "leb-recognize-spell" })), duration: { value: -1, unit: "unlimited" } }, flags: { [ID]: { recognize: true } } }]);   /* against this spell only: gone when the step ends */
      } else if (KNOWN[x.slug]?.pause) { result = result ?? "paused"; await addNote(combat, id, `${x.name} used ${x.reaction} against ${tok.name}'s ${cast.name}. Rule on it with ${pro("{their}", P(scene.tokens.get(x.token), combat))} player (the counteract and what happens to the spell), then press Do it to cast the spell anyway, or play the rest yourself.`); }
    } catch (err) { console.error(`${ID} | cast reaction`, err); await addNote(combat, id, `I couldn't finish ${x.name}'s ${x.reaction} (${err.message}): resolve it yourself.`); result = result ?? "paused"; }
  }
  if (result === "countered") { const f = spellFor(tok.actor, step);   /* a countered spell is lost: its slot or use is spent all the same */
    try { if (f && !(await f.entry.consume(f.spell, Number(step.rank ?? f.spell.rank) || 1))) await leave(combat, id, i, `Spend ${tok.name}'s ${cast.name} (slot or use) yourself.`, tok); } catch (err) { console.warn(`${ID} | countered slot`, err); await leave(combat, id, i, `Spend ${tok.name}'s ${cast.name} (slot or use) yourself.`, tok); } }
  if (siphon && result !== "countered" && (step.mode === "card" || (step.area?.aim && step.mode !== "area") || !applySetting())) await leave(combat, id, i, `Halve ${step.itemName ?? "the spell"}'s damage for everyone it hurts (Shadow Siphon).`);   /* review 9: damage the module doesn't apply itself */
  await save(combat, id, { gates: { [i]: { counter: { started: true, result: result ?? "none" } } }, ...(siphon ? { log: { [i]: { siphon: true } } } : {}) });
  return result;
}
/** Before an action that isn't a move: a manipulate action (Release excepted: it triggers no such reactions, Player Core pg. 417, review finding 4), a
    ranged attack, a Strike at a character (Nimble Dodge). Returns null to go on, "disrupted", "down", "held", "ask", "manual" or "gone". */
async function beforeAction(combat, id, i, step, tok, target) {
  const w = beforeKinds(tok.actor, step, target);
  if (!w.manipulate && !w.ranged && !w.attack && !w.area && !w.cast && !w.save) return null;
  const list = [], skipped = [], add = l => { for (const x of l) if (!list.some(y => y.id === x.id)) list.push(x); };
  if (w.manipulate) add(reactorsFor(combat, tok, "manipulate", { skipped }));
  if (w.ranged) add(reactorsFor(combat, tok, "ranged", { skipped }));
  if (w.attack && target) add(reactorsFor(combat, tok, "attack", { target, melee: !w.isRanged, ranged: !!w.isRanged, strike: true, skipped }));
  /* a damaging area with a Reflex save (0.27.0): each creature it will catch that can answer it (Interposing Earth), before the spell is cast */
  if (w.area) { const scene = sceneOf(combat); let ids = []; try { ids = coverage(scene, tok, step.area.aim, { square: squareOf(tok, scene), size: sizeOf(tok), elev: heightOf(tok).elev }).ids; } catch (e) { console.warn(`${ID} | area reactions`, e); }
    for (const t of ids) { const caught = scene.tokens.get(t); if (caught && !caught.hidden) add(reactorsFor(combat, tok, "area", { target: caught, kind: "spell", skipped }).map(x => ({ ...x, gmKind: step.itemName }))); } }   /* the players' window says "spell", her card its name (0.36.0, review 5) */
  /* a monster casting (0.36.0, Moment E): Counterspell, Recognize Spell, Nullify, Shadow Siphon and the Pause rows, in the same question */
  if (w.cast) add(reactorsFor(combat, tok, "cast", { target: step.area?.aim ? null : target, cast: w.cast, kind: w.cast.name, skipped }));
  /* a save the spell will call for (0.38.0, Moment F before the roll), for each creature that will roll it, in the same question */
  if (w.save) { const savers = saversOf(combat, tok, step, target);
    for (const sv of savers) add(reactorsFor(combat, tok, "save", { target: sv, savers: savers.map(t => t.id), isSpell: true, saveStat: w.save.stat, traits: w.save.traits, spellDc: w.save.dc, spellRank: w.save.rank, kind: `${sv.name}'s save`, gmKind: w.save.name, skipped })
      .map(x => x.slug === "prophets-luck" ? { ...x, id: `${x.id}:${sv.id}`, ally: sv.id, reaction: `${x.reaction.replace(/^Prophet's Luck: it/, `Prophet's Luck: ${sv.id === x.token ? "you" : sv.name}`).replace(/you succeeds$/, "you succeed").replace(/you fails$/, "you fail")}` } : { ...x, ally: sv.id })); }
  if (request(combat, id)?.reaction) for (let k = list.length - 1; k >= 0; k--) if (KNOWN[list[k].slug]?.stops) list.splice(k, 1);   /* a monster's Reactive Strike can't stop for a ruling (review 2, 0.37.0) */
  if (!askedBefore(combat, id, i, "before")) await noteSkipped(combat, id, skipped);
  const res = await askReactions(combat, id, i, "before", w.manipulate ? "manipulate" : w.ranged ? "ranged" : w.attack ? "attack" : w.area ? "area" : "cast", tok, list, w.kind, w.gmKind ?? null);
  if (typeof res === "string") return res;
  /* Interposing Earth against an area: standard cover on the Reflex save, as PF2e's own Effect: Cover, taken off when the step ends */
  for (const x of res.list) if (x.answer === "done" && x.slug === "interposing-earth" && x.gate === "area") { const a = sceneOf(combat).tokens.get(x.token)?.actor;
    try { if (a && !(a.itemTypes?.effect ?? []).some(e => e.getFlag?.(ID, "earth"))) await addEarthCover(a);   /* once: a step held and started again comes back here (review 9) */
      /* an area the GM resolves from its card (review 2): the cover stays until the turn moves on, and the 2 off is hers to take */
      if (a && step.mode !== "area") await leave(combat, id, i, `${x.name} used Interposing Earth against ${step.itemName}: ${pro("{they} {has|have} cover for {their} save", P(sceneOf(combat).tokens.get(x.token ?? x.id), combat))} until this turn ends; take ${earthLess(x.spell?.rank)} off the damage ${pro("{they} {takes|take}", P(sceneOf(combat).tokens.get(x.token ?? x.id), combat))} yourself (the barrier is then destroyed), or if none is taken it stands for 3 rounds (AC 5, Hardness ${barrierStats(x.spell?.rank).hardness}, ${barrierStats(x.spell?.rank).hp} HP): yours to put on the map and rule on, since you resolve this area.`); } catch (e) { console.error(`${ID} | cover`, e); await leave(combat, id, i, `I couldn't give ${x.name} cover from Interposing Earth (${e.message}): add 2 to ${pro("{their}", P(sceneOf(combat).tokens.get(x.token ?? x.id), combat))} Reflex save.`); } }
  if (downNow(tok) && !request(combat, id)?.reaction?.falling) return "down";   /* a Strike as it falls is made at 0 HP (0.52.0) */
  if (res.held) return "held";
  const struck = new Set(res.list.filter(x => x.answer === "done" && KNOWN[x.slug]?.reach).map(x => x.actor));
  if (w.manipulate && (res.rolls ?? []).some(r => !r.spell && struck.has(r.actor) && r.target.endsWith(tok.id) && r.outcome === "criticalSuccess")) return "disrupted";
  /* Moment A (0.37.0): a flat check for the attack, the monster's save, or a Pause row that stops the turn before the roll */
  { const b = await beforeRx(combat, id, i, step, tok, target, res.list); if (b) return b; }
  /* the counters to a cast (0.36.0) only once the caster is still up, the turn not held and the spell not disrupted (review 2) */
  if (w.cast) { const c = await castAnswers(combat, id, i, step, tok, res.list, w.cast);
    if (c === "countered") for (const x of res.list.filter(y => y.answer === "done" && SAVE_BEFORE.includes(y.slug))) { const r = sceneOf(combat).tokens.get(x.token); if (r) await refund(combat, id, r, x.reaction, `${x.name}'s ${x.reaction} wasn't needed (the spell was countered, so nobody saves): ${pro("{their}", P(r, combat))} reaction is back.`); if (r && x.spell) await leave(combat, id, i, `${x.name}'s ${x.reaction} wasn't needed: give back the spell's slot or use on ${x.name}'s sheet.`, r); }   /* review 5 */
    if (c) return c; }
  if (w.save) { const f = await saveBefore(combat, id, i, step, tok, res.list, w.save); if (f) return f; }
  return null;
}
/** Moment F after the result (0.38.0): once every save of the step is in, before any damage. Asks the "saved" rows (Know Oneself, Schadenfreude,
    Keep Up Appearances, Champion's Sacrifice, Word of Revision) for each creature's degree, carries out the Run ones once (a critical failure made a
    failure; the monster's Will save against Schadenfreude) and settles Prophet's Luck's prophecies. saves: { token id: degree }. Returns { saves,
    stop } (stop: a Pause row that stops the turn for her ruling) or "manual" / "gone". Kept on the gate as `fsa`, so it is never done twice. */
async function saveAfter(combat, id, i, step, tok, saves) {
  const had = request(combat, id).gates?.[i]?.fsa; if (had?.result) return { saves: { ...saves, ...(had.saves ?? {}) }, stop: had.result === "stopped" };
  if (had?.started) { await addNote(combat, id, `The page reloaded while the reactions to the saves against ${tok.name}'s ${step.itemName ?? "spell"} were carried out: check the chat for anything already rolled or given, then press Do it to go on as the saves stand.`);   /* review 4: never rolled or given twice */
    await save(combat, id, { gates: { [i]: { fsa: whole({ started: true, result: "stopped", saves }) } } }); return { saves, stop: true }; }
  const isAb = step.do === "ability", scene = sceneOf(combat), sp = isAb ? abilityList(tok.actor).find(a => a.id === step.item)?.item ?? null : spellFor(tok.actor, step)?.spell, traits = [...(sp?.system?.traits?.value ?? [])], ids = Object.keys(saves), list = [];   /* 0.48.0 live test: an ability's area has no spell to find */
  for (const t of ids) { const sv = scene.tokens.get(t); if (!sv || saves[t] == null) continue;
    for (const x of reactorsFor(combat, tok, "saved", { target: sv, savers: ids, isSpell: !isAb, traits, degree: saves[t], kind: `${sv.name}'s save`, gmKind: step.itemName ?? sp?.name ?? "" }))
      if (!list.some(y => y.id === `${x.id}:${t}`)) list.push({ ...x, id: `${x.id}:${t}`, ally: t }); }
  let res = { list: [] };
  if (list.length || request(combat, id).gates?.[i]?.saved) { res = await askReactions(combat, id, i, "saved", "saved", tok, list); if (typeof res === "string") return res; }
  const out = { ...saves }; let stop = false;
  await save(combat, id, { gates: { [i]: { fsa: { started: true } } } });
  for (const x of (res.list ?? []).filter(y => y.answer === "done" && RX4.has(y.slug) || (y.answer === "done" && y.slug === "champions-sacrifice"))) {
    const r = scene.tokens.get(x.token), sv = scene.tokens.get(x.ally); if (!r?.actor) continue;
    try {
      await stampFreq(r.actor, x.slug);
      if (x.slug === "know-oneself" && out[x.ally] === 0) { out[x.ally] = knowOneself(0); await sayToAll(r, `${x.name} uses Know Oneself: ${pro("{their}", P(r, combat))} critical failure against ${enemyName(tok)}'s ${sp?.name ?? "spell"} is a failure instead.`); }
      else if (x.slug === "schadenfreude") { const deg = await monsterSave(tok, "will", x.dc, "Schadenfreude"), c = deg == null ? undefined : schadenBy(deg);
        if (c === undefined) { await leave(combat, id, i, `I couldn't roll ${tok.name}'s Will save against ${x.name}'s Schadenfreude: rule on it yourself.`, tok); continue; }
        if (c?.penalty) await rxEffect(tok.actor, { uuid: await schadenUuid(), end: "byTurn", by: x.token });
        if (c?.stupefied) await conditionFx(tok.actor, "Stupefied", `Schadenfreude (stupefied ${c.stupefied})`, "byTurn", x.token, c.stupefied);
        if (c?.stunned) await tok.actor.increaseCondition("stunned", { value: c.stunned });
        await sayToAll(tok, `${x.name} casts Schadenfreude: ${enemyName(tok).replace(/^t/, "T")} ${["critically fails", "fails", "succeeds", "critically succeeds"][deg]} at ${pro("{their}", P(tok, combat))} Will save${!c ? " and is unaffected" : c.penalty ? ", -1 status to Perception and Will saves for 1 round" : `, stupefied ${c.stupefied} for 1 round${c.stunned ? " and stunned 1" : ""}`}.`); }
      else if (KNOWN[x.slug]?.stops) { stop = true; await addNote(combat, id, `${x.name} used ${x.reaction} after ${sv?.name ?? "an ally"}'s ${CHECK_OUTCOMES[out[x.ally]] ?? "failed"} save against ${tok.name}'s ${sp?.name ?? "spell"}. Rule on it with ${pro("{their}", P(r, combat))} player (a reroll, or the effects taken in ${pro("{their}", P(sv ?? r, combat))} place), then press Do it to go on as the saves stand, or play the rest yourself.`); }
      else if (KNOWN[x.slug]?.pause) await leave(combat, id, i, `${x.name} used ${x.reaction} (${sp?.name ?? "the spell"}): ${pro("{their}", P(r, combat))} player rolled it; the rest is yours to rule.`);
    } catch (err) { console.error(`${ID} | saved reaction`, err); await leave(combat, id, i, `I couldn't finish ${x.name}'s ${x.reaction} (${err.message}): resolve it yourself.`); }
  }
  /* Prophet's Luck: right, the caster has +1 status to saves for 10 minutes; wrong, the creature it foretold -1 */
  for (const p of request(combat, id).log?.[i]?.prophecy ?? []) { if (!(p.saver in out)) continue; const right = prophetRight(p.predict, out[p.saver]), who = scene.tokens.get(right ? p.by : p.saver); if (!who?.actor) continue;
    try { await who.actor.createEmbeddedDocuments("Item", [{ type: "effect", name: `Prophet's Luck (${right ? "right" : "wrong"})`, img: "icons/svg/eye.svg", system: { rules: [{ key: "FlatModifier", selector: "saving-throw", type: "status", value: right ? 1 : -1, label: "Prophet's Luck" }], duration: { value: 10, unit: "minutes", sustained: false, expiry: "turn-start" } } }]);
      await sayToAll(who, `Prophet's Luck: ${p.name} foretold ${p.predict === "success" ? "a success" : "a failure"} and was ${right ? `right, so ${p.name} has +1 status to saves` : `wrong, so ${who.name} has -1 status to saves`} for 10 minutes.`); }
    catch (err) { console.warn(`${ID} | prophet`, err); } }
  await save(combat, id, { gates: { [i]: { fsa: whole({ started: true, result: stop ? "stopped" : "done", saves: out }) } } });
  return { saves: out, stop };
}
let schadenCache = null;
/** PF2e's own Spell Effect: Schadenfreude (Success), found by name in its spell effects. */
async function schadenUuid() { if (schadenCache) return schadenCache; const pk = game.packs.get("pf2e.spell-effects"), idx = await pk?.getIndex(); const e = idx?.find(x => /^Spell Effect: Schadenfreude/.test(x.name)); if (!e) throw new Error("Schadenfreude's effect isn't in PF2e's compendium."); return (schadenCache = e.uuid ?? `Compendium.pf2e.spell-effects.Item.${e._id}`); }
/** The creatures a spell's save will be rolled by: an area's caught (not GM-hidden), or the target. */
function saversOf(combat, tok, step, target) {
  const scene = sceneOf(combat);
  if (step.area?.aim) { try { return coverage(scene, tok, step.area.aim, { square: squareOf(tok, scene), size: sizeOf(tok), elev: heightOf(tok).elev }).ids.map(t => scene.tokens.get(t)).filter(t => t && !t.hidden && t.id !== tok.id); } catch (e) { console.warn(`${ID} | savers`, e); return []; } }
  return target ? [target] : [];
}
/** Moment F before the roll, once answered (0.38.0), each carried out once (kept on the gate as `fsb`): Divine Grace and Inspiring Resilience as the
    module's own effects for this step (PF2e counts them in the save), Prophet's Luck's bonus or penalty (its prophecy kept for the result),
    Skeptic's Defense's counteract (a success spares that creature: no save, no damage), Elemental Counter's counteract (a success counters the
    spell; the slot is lost either way). Returns "countered", "ask" or null. */
async function saveBefore(combat, id, i, step, tok, list, sv) {
  const used = list.filter(x => x.answer === "done" && SAVE_BEFORE.includes(x.slug)); if (!used.length) return null;
  const had = request(combat, id).gates?.[i]?.fsb;
  if (had?.result) return had.result === "countered" ? "countered" : null;
  if (had?.started) { await addNote(combat, id, `The page reloaded while the reactions to ${tok.name}'s ${sv.name} save were carried out: check the chat for a counteract check already rolled, then press Do it to carry on.`); await save(combat, id, { gates: { [i]: { fsb: { started: true, result: "ask" } } } }); return "ask"; }
  await save(combat, id, { gates: { [i]: { fsb: { started: true } } } });
  const scene = sceneOf(combat), spared = [], prophecy = []; let result = null, end = step.mode === "save" || step.mode === "area" ? "step" : "turn";   /* resolved from its card: the save comes after the step (review 2) */
  const counter = async (x, mod, dc, mine, why) => { const r = await new Roll(`1d20 + ${Number(mod) || 0}`).evaluate(), nat = r.dice[0]?.results?.[0]?.result ?? r.total - mod, degree = degreeAgainst(r.total, nat, dc), ok = counteracts(degree, mine, sv.rank);
    await watched(() => r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: scene.tokens.get(x.token) }), flavor: `<p>${esc(`${x.name}'s ${x.reaction}: counteract check ${r.total} against DC ${dc} (${CHECK_OUTCOMES[degree]}), rank ${mine} against ${sv.name}'s rank ${sv.rank}: ${ok ? why : "it isn't counteracted"}.`)}</p>` })); return ok; };
  for (const x of used) { const r = scene.tokens.get(x.token), a = r?.actor, saver = scene.tokens.get(x.ally) ?? r; if (!a) continue;
    try {
      await stampFreq(a, x.slug);
      if (x.slug === "divine-grace") { await rxEffect(a, { name: "Divine Grace", rules: [{ key: "FlatModifier", selector: "saving-throw", type: "circumstance", value: 2, label: "Divine Grace" }], end, by: x.token }); await sayToAll(r, `${x.name} uses Divine Grace: +2 circumstance to ${pro("{their}", P(r, combat))} save against ${enemyName(tok)}'s spell.`); }
      else if (x.slug === "inspiring-resilience") { const n = x.undead ? 2 : 1, allies = (request(combat, id).steps?.[i]?.area?.aim ? saversOf(combat, tok, step, null) : [scene.tokens.get(x.ally)]).filter(t => t && t.id !== r.id && t.actor?.isAllyOf?.(a) && feetBetween(r, t, scene) <= 30);
        for (const t of allies) await rxEffect(t.actor, { name: "Inspiring Resilience", rules: [{ key: "FlatModifier", selector: "will", type: "circumstance", value: n, label: "Inspiring Resilience" }], end, by: x.token });
        await sayToAll(r, `${x.name} uses Inspiring Resilience: ${allies.length ? `${listWords(allies.map(t => t.name))} get` : "no ally within 30 feet gets"} +${n} circumstance to the Will save against ${enemyName(tok)}'s spell.`); }
      else if (x.slug === "prophets-luck") { const b = prophetBy(x.rank), up = x.predict === "success";
        await rxEffect(saver.actor, { name: "Prophet's Luck", rules: [{ key: "FlatModifier", selector: "saving-throw", type: "status", value: up ? b : -b, label: "Prophet's Luck" }], end, by: x.token });
        prophecy.push({ by: x.token, name: x.name, saver: saver.id, predict: x.predict });
        await sayToAll(r, `${x.name} casts Prophet's Luck and foretells that ${saver.id === r.id ? pro("{they}", P(r, combat)) : saver.name} will ${up ? "succeed" : "fail"}: ${up ? "+" : "-"}${b} status to that save.`); }
      else if (x.slug === "skeptics-defense") { if (x.dc == null) { await leave(combat, id, i, `${x.name}'s Skeptic's Defense: the spell has no DC I can read, so rule on it yourself.`); continue; }
        if (await counter(x, x.mod, x.dc, x.myRank, `${x.name} ignores it`)) { spared.push(r.id);
          const im = Number(tok.actor?.abilities?.int?.mod); if (!Number.isFinite(im) || im >= -3) await conditionFx(tok.actor, "Stupefied", "Skeptic's Defense (stupefied 1)", "byTurn", x.token).catch(e => console.warn(`${ID} | skeptic`, e)); } }
      else if (x.slug === "elemental-counter") { const e = a.spellcasting?.get(x.slot?.entryId), sp = e?.spells?.get(x.slot?.spellId);
        let lost = false; try { lost = !!(e && sp && await e.consume(sp, x.slot.rank, x.slot.slot)); } catch (err) { console.warn(`${ID} | elemental counter slot`, err); }
        if (!lost) await leave(combat, id, i, `I couldn't spend ${x.name}'s ${x.slot?.name ?? "slot"} for Elemental Counter: spend it yourself.`);
        if (await counter(x, x.mod, x.dc, x.myRank, `${sv.name} is countered`)) result = "countered"; }
    } catch (err) { console.error(`${ID} | save reaction`, err); await leave(combat, id, i, `I couldn't finish ${x.name}'s ${x.reaction} (${err.message}): resolve it yourself.`); }
  }
  if (spared.length) await addNote(combat, id, `${listWords(spared.map(t => scene.tokens.get(t)?.name ?? "someone"))} ${spared.length === 1 ? "ignores" : "ignore"} ${tok.name}'s ${sv.name} (Skeptic's Defense): no save, no effect.`);
  if (result === "countered") { const f = spellFor(tok.actor, step);   /* a countered spell is lost: its slot or use is spent all the same */
    try { if (f && !(await f.entry.consume(f.spell, Number(step.rank ?? f.spell.rank) || 1))) await leave(combat, id, i, `Spend ${tok.name}'s ${sv.name} (slot or use) yourself.`, tok); } catch (err) { console.warn(`${ID} | countered slot`, err); await leave(combat, id, i, `Spend ${tok.name}'s ${sv.name} (slot or use) yourself.`, tok); } }
  await save(combat, id, { gates: { [i]: { fsb: { started: true, result: result ?? "none" } } }, log: { [i]: { ...(spared.length ? { spared } : {}), ...(prophecy.length ? { prophecy } : {}) } } });
  return result;
}
/** Moment A's rows once answered (0.37.0), each carried out once (kept on the gate as `rxb`, so a Do it after a stop does nothing again): Apparition
    Cloud and Cloud Dragon's Cloak give the attack a flat check (the Cloak also for the target's ranged attacks until the caster's next turn); Curse of
    Recoil and Anchoring Air roll the monster's save and put PF2e's own spell effect on it; Unexpected Transposition and Body of Air stop the turn
    before the roll so the GM rules on them. Returns "paused", "ask" or null. */
async function beforeRx(combat, id, i, step, tok, target, list) {
  const used = list.filter(x => x.answer === "done" && BEFORE_RX.includes(x.slug)); if (!used.length) return null;
  const had = request(combat, id).gates?.[i]?.rxb;
  if (had?.result) return null;   /* done once (a stop's Do it means go on) */
  if (had?.started) { await addNote(combat, id, `The page reloaded while the reactions to ${tok.name}'s ${step.itemName ?? "attack"} were being carried out: check the chat for a save already rolled, then press Do it to carry on.`); await save(combat, id, { gates: { [i]: { rxb: { ...had, started: true, result: "ask" } } } }); return "ask"; }
  const flatRow = used.filter(x => KNOWN[x.slug]?.flat).sort((a, b) => flatOf(b.slug) - flatOf(a.slug))[0] ?? null;   /* nothing is rolled for it, so it is saved first and kept through a reload (review 6) */
  await save(combat, id, { gates: { [i]: { rxb: { started: true, ...(flatRow ? { flat: flatOf(flatRow.slug), flatBy: flatRow.reaction } : {}) } } } });
  const scene = sceneOf(combat); let result = null, flat = 0, flatBy = null;
  for (const x of used) { const r = scene.tokens.get(x.token), a = r?.actor, row = KNOWN[x.slug]; if (!a) continue;
    try {
      await stampFreq(a, x.slug);
      if (row.flat) { if (row.flat > flat) { flat = row.flat; flatBy = x.reaction; }
        const prot = x.slug === "cloud-dragons-cloak" ? target : r;
        if (x.slug === "cloud-dragons-cloak" && prot) await saveTurns(combat, { [`cloaks.${prot.id}`]: whole({ by: x.token, round: combat.round }) });
        await sayToAll(prot ?? r, `${x.name} uses ${x.reaction}: ${prot?.name ?? x.name} is ${row.flat === 5 ? "concealed" : "hidden"} from ${enemyName(tok)}'s attack (a DC ${row.flat} flat check to hit)${x.slug === "cloud-dragons-cloak" ? ", and from ranged attacks until " + pro("{their}", P(r, combat)) + " next turn" : ""}.`); }
      else if (row.save) {
        const deg = await monsterSave(tok, row.save, x.dc, x.reaction);
        if (deg == null) { await leave(combat, id, i, `I couldn't roll ${tok.name}'s ${row.save === "will" ? "Will" : "Reflex"} save against ${x.name}'s ${x.reaction}: rule on it yourself.`, tok); continue; }
        const c = curseBy(x.slug, deg);
        if (c && x.slug === "curse-of-recoil") {
          if (c.penalty === -1) await rxEffect(tok.actor, { uuid: SPELL_FX.recoilFail, end: "step", by: x.token });
          if (c.penalty === -2) await rxEffect(tok.actor, { uuid: SPELL_FX.recoilCrit, end: "own", by: x.token });   /* its ranged attacks until the start of its next turn, off-guard with it */
          else await conditionFx(tok.actor, "Off-Guard", "Curse of Recoil (off-guard)", "own");
        }
        if (c && x.slug === "anchoring-air") {
          await rxEffect(tok.actor, { uuid: SPELL_FX.anchoring, selection: c.thisAttack ? "success" : "failure", end: c.thisAttack ? "step" : "turn", by: x.token });
          if (c.immobilized) await conditionFx(tok.actor, "Immobilized", "Anchoring Air (immobilized)", "own");
        }
        await sayToAll(tok, curseWords(x.slug, enemyName(tok).replace(/^t/, "T"), deg, x.name, P(tok, combat)));
      } else if (row.stops) { result = "paused"; await addNote(combat, id, `${x.name} used ${x.reaction} against ${tok.name}'s ${step.itemName ?? "attack"}. Rule on it with ${pro("{their}", P(r, combat))} player, then press Do it to make the attack anyway (at whoever is there now), or play the rest yourself.`); }
    } catch (err) { console.error(`${ID} | reaction`, err); await addNote(combat, id, `I couldn't finish ${x.name}'s ${x.reaction} (${err.message}): resolve it yourself.`); result = result ?? "paused"; }
  }
  await save(combat, id, { gates: { [i]: { rxb: { started: true, result: result ?? "none", ...(flat ? { flat, flatBy } : {}) } } } });
  return result;
}
/** The flat check a Strike needs from Moment A (0.37.0): Apparition Cloud or Cloud Dragon's Cloak on this step, or a Cloak still on the target. */
function rxFlat(combat, id, i, target, ranged) {
  const b = request(combat, id)?.gates?.[i]?.rxb, cloak = ranged && target && turns(combat).cloaks?.[target.id] ? flatOf("cloud-dragons-cloak") : 0;
  return { dc: Math.max(b?.flat ?? 0, cloak), by: (b?.flat ?? 0) >= cloak ? b?.flatBy ?? null : "Cloud Dragon's Cloak" };
}
/** What an action is for the reaction gates: { manipulate, ranged, attack, kind (words) }. Nimble Dodge is asked only for a Strike, the one attack whose
    degree the module reads again (review finding 7). */
function beforeKinds(actor, step, target) {
  const pc = reactsLikeParty(target?.actor);   /* a character, or an NPC ally on the party's side (0.27.0) */
  if (step.do === "interact" || step.do === "draw") return { manipulate: true, kind: "Interact" };
  if (step.do === "point-out") return { manipulate: true, kind: "Point Out" };   /* 0.30.0 */
  if (step.do === "strike") { const s = strikesWithIds(actor).find(x => x.id === step.item)?.strike; return { ranged: !!s?.item?.isRanged, isRanged: !!s?.item?.isRanged, attack: pc, kind: "Strike" }; }
  if (step.do === "ability") { const ab = abilityList(actor).find(a => a.id === step.item), tr = ab?.traits ?? []; if (ab?.followUp) return {}; return { manipulate: tr.includes("manipulate"), kind: ab?.name ?? "", ...(step.area?.aim && step.damaging && step.save === "reflex" ? { area: true } : {}) }; }   /* 0.48.0: Interposing Earth before a breath weapon's Reflex area */
  if (step.do === "spell") { const sp = spellFor(actor, step)?.spell, tr = [...(sp?.system?.traits?.value ?? [])];
    const found = spellFor(actor, step), tok = actor?.getActiveTokens?.(false, true)?.[0] ?? null;
    const cast = sp ? { slug: sp.slug ?? "", name: sp.name, rank: Number(step.rank ?? sp.rank) || 1, tradition: found?.entry?.tradition ?? null, rarity: sp.system?.traits?.rarity ?? "common", dc: found?.entry?.statistic?.dc?.value ?? null,
      damaging: !!step.damaging, teleport: tr.includes("teleportation"), spoken: tr.includes("concentrate"), monster: tok ? moverName(tok) : "A creature", gmMonster: tok?.name ?? actor?.name ?? "The monster" } : null;   /* Moment E (0.36.0) */
    const stat = sp?.system?.defense?.save?.statistic ?? null;   /* Moment F (0.38.0): a save the spell will call for */
    return { manipulate: tr.includes("manipulate"), ranged: tr.includes("attack") && !/touch/i.test(String(sp?.system?.range?.value ?? "")), area: !!step.area?.aim && !!step.damaging && sp?.system?.defense?.save?.statistic === "reflex", cast, kind: sp?.name ? "casting a spell" : "", gmKind: sp?.name ? `casting ${sp.name}` : "",
      ...(stat && cast ? { save: { stat, traits: tr, rank: cast.rank, dc: cast.dc, name: sp.name } } : {}) }; }
  return {};
}
/** What the target's reactions before this step's Strike add to its AC against it (Nimble Dodge; Interposing Earth's standard cover), from the answers
    recorded before it: circumstance bonuses, so only the best counts. { bonus, by (the reaction's name), earth (Interposing Earth's row, or null) } */
function acRaised(combat, id, i, target) {
  const rows = (request(combat, id)?.gates?.[i]?.before?.list ?? []).filter(x => x.answer === "done" && AC_ROWS.includes(x.slug) && x.token === target?.id).sort((a, b) => KNOWN[b.slug].ac - KNOWN[a.slug].ac);
  return { bonus: rows.length ? KNOWN[rows[0].slug].ac : 0, by: rows.map(x => x.reaction).join(" and ") || "A reaction", earth: rows.find(x => x.slug === "interposing-earth") ?? null };
}
/* ---------- Interposing Earth's barrier on the map (0.35.0; Rhea, 2026-11-16, q-36: "Wall plus picture (Recommended)") ---------- */
/* When the caster isn't damaged, the barrier stays: a wall on the square edge between the caster and the source (nothing moves across it; Visioner's
   cover override on the wall gives standard cover behind it, both ways, and it doesn't block sight: a 5-ft slab hides nobody) and a slab picture on
   the edge with its HP and rounds. Records live on the fight (`turns.barriers.<key>`); the wall and the pictures carry `flags.<ID>.barrier` so they
   can be found and removed after the fight is gone. Rules: Rage of Elements pg. 95, checked on Archives of Nethys 2026-11-16. */
const SLAB_FILL = "#8b6a43", SLAB_EDGE = "#3b2a17";
/** The barriers standing now (one cut half-made by a reload is left out; its parts go with the fight's end). */
export const barriersOf = (combat, sceneId = null) => Object.entries(turns(combat)?.barriers ?? {}).filter(([, b]) => b && !b.raising && (!sceneId || b.scene === sceneId)).map(([key, b]) => ({ ...b, key }));
const barrierByLabel = (combat, label) => label ? barriersOf(combat).find(b => b.label === label) ?? null : null;
/** The barriers on this creature's own floor (0.68.2). */
const barriersNear = (combat, tok) => barriersOf(combat, tok.parent?.id).filter(b => !b.level || !levelOf(tok) || b.level === levelOf(tok).id);
const senseNone = () => (CONST.EDGE_SENSE_TYPES ?? CONST.WALL_SENSE_TYPES).NONE;
/** The two pictures of a barrier: the slab on the edge and its label above it. */
function barrierPics(scene, b) {
  /* seen on a player's page (test build 2): tokens on both squares hid a slab drawn at the ground, and the tree canopy (tiles at 20 ft) hid the label,
     which also wrapped. So the slab stands 5 ft up, its own height (above creatures on the ground, below anything flying over it), and the label
     sits above everything, one line wide. */
  const px = scene.grid.size, d = scene.dimensions, t = Math.max(8, Math.round(px * 0.16)), [ax, ay] = [d.sceneX + b.edge[0][0] * px, d.sceneY + b.edge[0][1] * px], upright = b.edge[0][0] === b.edge[1][0];
  const flags = { [ID]: { barrier: { combat: b.combat, key: b.key } } }, w = Math.round(px * 3.4), h = Math.round(px * 0.34);
  const slab = { x: upright ? ax - t / 2 : ax, y: upright ? ay : ay - t / 2, elevation: baseOfLevel(scene.levels?.get?.(b.level)) + 5, levels: b.level ? [b.level] : [], shape: { type: "r", width: upright ? t : px, height: upright ? px : t }, fillType: CONST.DRAWING_FILL_TYPES.SOLID, fillColor: SLAB_FILL, fillAlpha: 1, strokeWidth: 2, strokeColor: SLAB_EDGE, strokeAlpha: 1, locked: true, flags };
  const cx = upright ? ax : ax + px / 2, top = upright ? ay : ay - t / 2;
  const text = { x: Math.round(cx - w / 2), y: Math.round(top - h - 6), elevation: 1000, levels: b.level ? [b.level] : [], shape: { type: "r", width: w, height: h }, fillType: CONST.DRAWING_FILL_TYPES.SOLID, fillColor: "#111111", fillAlpha: 0.75, strokeWidth: 0, text: barrierLabel(b), fontSize: Math.max(12, Math.round(px * 0.19)), textColor: "#ffffff", locked: true, flags };
  return [slab, text];
}
/** Put the barrier on the map, once per caster and step (a reload never makes two), and say so on the card. caster: the token that cast it; source:
    the monster whose attack or area it answered. */
async function raiseBarrier(combat, id, i, caster, source, rank) {
  if (!isRunner()) return;
  const scene = sceneOf(combat), key = `${id}-${i}-${caster.id}`; if (!scene || turns(combat).barriers?.[key]) return;
  const q = placeOf(source, scene), e = barrierEdge({ pos: squareOf(caster, scene), span: sizeOf(caster) }, { x: q.pos[0] + q.span / 2, y: q.pos[1] + q.span / 2 });   /* the grid square it mostly stands on: the wall goes on a grid line (review 9) */
  const st = barrierStats(rank), label = `B${Object.keys(turns(combat).barriers ?? {}).length + 1}`, px = scene.grid.size, d = scene.dimensions;
  const b = { key, label, combat: combat.id, scene: scene.id, ...(levelOf(caster) ? { level: levelOf(caster).id } : {}), caster: caster.id, casterName: caster.name, source: source.id, side: e.side, edge: [e.a, e.b], squares: [e.near, e.far], ac: st.ac, hardness: st.hardness, hp: st.hp, max: st.hp, left: st.rounds, rank: Number(rank) || 1, round: combat.round,
    ...(tidOf(combat.combatant) === caster.id ? { ticked: `${combat.round}` } : {}) };   /* raised on the caster's own turn: that turn's start has passed (review nit) */
  await saveTurns(combat, { [`barriers.${key}`]: whole({ ...b, raising: true }) });   /* marked first: a reload in the middle finds it and tidies up, never draws two */
  const flags = { [ID]: { barrier: { combat: combat.id, key } } }, none = senseNone();
  const [wall] = await scene.createEmbeddedDocuments("Wall", [{ c: [d.sceneX + e.a[0] * px, d.sceneY + e.a[1] * px, d.sceneX + e.b[0] * px, d.sceneY + e.b[1] * px], move: CONST.WALL_MOVEMENT_TYPES.NORMAL, sight: none, light: none, sound: none, levels: levelIds(levelOf(caster)), flags: { ...flags, [VISIONER]: { coverOverride: "standard", provideCover: true } } }]);
  const pics = await scene.createEmbeddedDocuments("Drawing", barrierPics(scene, b));
  await saveTurns(combat, { [`barriers.${key}`]: whole({ ...b, wall: wall?.id ?? null, pics: pics.map(x => x.id) }) });
  await addNote(combat, id, pro(barrierCardWords(caster.name, b), P(caster, combat)));
}
/** Change a barrier's record: the whole record read again and written back, so a field never lands on one just removed (review 8). */
async function putBarrier(combat, key, change) { const now = turns(combat).barriers?.[key]; if (!now) return null; const b = { ...now, ...change }; await saveTurns(combat, { [`barriers.${key}`]: whole(b) }); return { ...b, key }; }
/** Redraw a barrier's label after its HP or rounds changed. */
async function showBarrier(combat, b) {
  const scene = game.scenes.get(b.scene), pic = scene?.drawings.get(b.pics?.[1]); if (pic) await pic.update({ text: barrierLabel(b) }).catch(e => console.warn(`${ID} | barrier`, e));
}
/** Take a barrier off the map and out of the fight's records. why: a short reason for the card's note, or null. */
async function dropBarrier(combat, key, why = null) {
  const b = turns(combat).barriers?.[key]; if (!b) return;
  const scene = game.scenes.get(b.scene);
  if (scene) { const walls = scene.walls.filter(w => w.flags?.[ID]?.barrier?.key === key).map(w => w.id), pics = scene.drawings.filter(x => x.flags?.[ID]?.barrier?.key === key).map(x => x.id);
    if (walls.length) await scene.deleteEmbeddedDocuments("Wall", walls).catch(e => console.warn(`${ID} | barrier`, e));
    if (pics.length) await scene.deleteEmbeddedDocuments("Drawing", pics).catch(e => console.warn(`${ID} | barrier`, e)); }
  await saveTurns(combat, { [`barriers.${key}`]: null });
  const r = currentRequest(combat); if (why && r) await addNote(combat, r.id, `${b.casterName}'s earth barrier is gone: ${why}.`);
}
/** Remove now, from her card (any GM). */
export async function removeBarrier(combat, key) { if (!game.user.isGM) throw new Error("Only a GM can do this."); await dropBarrier(combat, key, "you removed it"); }
/** A fight that ended (End Encounter, or the fight deleted): every barrier it made goes, found by the flag on the map (the fight's records are gone). */
export async function clearBarriers(combat) {
  if (!isRunner() && !(game.user === game.users.activeGM && !runner()?.active)) return;   /* the runner, or the active GM while it is away (review 7) */
  for (const scene of game.scenes) {
    const walls = scene.walls.filter(w => w.flags?.[ID]?.barrier?.combat === combat.id).map(w => w.id), pics = scene.drawings.filter(x => x.flags?.[ID]?.barrier?.combat === combat.id).map(x => x.id);
    if (walls.length) await scene.deleteEmbeddedDocuments("Wall", walls).catch(e => console.warn(`${ID} | barrier`, e));
    if (pics.length) await scene.deleteEmbeddedDocuments("Drawing", pics).catch(e => console.warn(`${ID} | barrier`, e));
  }
}
/** On the runner's start: barriers of fights that are gone, and parts of one whose raising a reload cut off, are taken off the map (review 7). */
async function sweepBarriers() {
  for (const scene of game.scenes) {
    const stale = x => { const f = x.flags?.[ID]?.barrier; if (!f) return false; const c = game.combats.get(f.combat); return !c || !c.getFlag(ID, "turns")?.barriers?.[f.key] || !!c.getFlag(ID, "turns").barriers[f.key].raising; };
    const walls = scene.walls.filter(stale).map(w => w.id), pics = scene.drawings.filter(stale).map(x => x.id);
    if (walls.length) await scene.deleteEmbeddedDocuments("Wall", walls).catch(e => console.warn(`${ID} | barrier`, e));
    if (pics.length) await scene.deleteEmbeddedDocuments("Drawing", pics).catch(e => console.warn(`${ID} | barrier`, e));
  }
}
/** At the start of a caster's turn one round comes off; at none left the barrier goes (a duration in rounds counts down at its caster's turns). */
async function tickBarriers(combat, whose = null, round = combat.round) {   /* whose: a turn that passed while the runner was away (0.67.2) */
  const now = whose ?? tidOf(combat.combatant); if (!now) return;
  /* a caster with no turn of its own any more (removed from the fight or defeated): its rounds come off at the start of each round instead (review 14) */
  const turnless = b => !combat.combatants.some(c => tidOf(c) === b.caster && !c.defeated);
  for (const b of barriersOf(combat).filter(x => x.caster === now || (!whose && turnless(x) && combat.turn === 0))) {
    if (b.ticked === `${round}`) continue;   /* once a turn, whatever redraws */
    const left = b.left - 1; if (left <= 0) { await dropBarrier(combat, b.key, "its 3 rounds are over"); continue; }
    const nb = await putBarrier(combat, b.key, { left, ticked: `${round}` }); if (nb) await showBarrier(combat, nb);
  }
}
/** A monster's Strike at a barrier (0.35.0): rolled against the barrier's AC with no creature targeted; on a hit its damage less the Hardness comes
    off the barrier's HP, and it crumbles at 0. Recorded before and after the roll, so a reload never rolls it twice. */
async function runSlabStrike(combat, id, i, step, tok, b) {
  const record = (change, more = {}) => save(combat, id, { log: { [i]: change } }, more), get = () => request(combat, id).log?.[i] ?? {};
  if (get().slab) return "next";   /* done before a reload (the barrier may be gone since) */
  if (!b) return "gone";
  const strike = strikesWithIds(tok.actor).find(x => x.id === step.item)?.strike; if (!strike) throw new Error(`${tok.name} has no ${step.itemName} now.`);
  const ammo = await ammoOf(tok.actor, strike).catch(() => null), own = !!ammo?.stack;
  if (get().started) { await addNote(combat, id, `${tok.name}'s ${step.itemName} at the earth barrier may already be in chat: check its cards and the barrier's HP, then press Next step.`); return "ask"; }
  if (ammo && !ammo.unreadable && (shotsFor(combat, tok, step.item, ammo) ?? 1) < 1) return "noShot";
  if (!stepGate("attack", id)) return "stopped";
  if (!(await ensureScene(combat, tok) && tok.object)) throw new Error(cantOpen());
  stopAiming(); const pending = openBox(tok.id);
  let degree = 0, rolled = 0, attack = null;
  try {
    await record({ started: true });
    const shot = await watched(async () => { const card = waitFor(pending, "attack-roll"), roll = await strike.variants[step.variant].roll({ event: clickWith("showCheckDialogs"), ...(own ? { options: ["skip-post-processing"] } : {}) }); if (!roll) return { roll: null }; return { message: await card, roll }; });
    if (!shot.roll) { await record({ started: false }); if (ammo) return "noShot"; throw new Error(`${step.itemName} didn't roll.`); }
    if (own) await takeAmmo(tok.actor, ammo);
    const check = shot.message.rolls?.[0] ?? shot.roll; attack = shot.message.id;
    degree = degreeAgainst(check.total, check.dice?.[0]?.total, b.ac);
    if (degree >= 2) { const dm = await watched(async () => { const card = waitFor(pending, "damage-roll"); await strike[degree === 3 ? "critical" : "damage"]({ event: clickWith("showDamageDialogs"), mapIncreases: step.variant }); return card; }); rolled = Math.floor(dm.rolls?.[0]?.total ?? 0); }
  } finally { closeBox(pending); }
  /* the barrier's HP first, then the step's record: a reload between them asks the GM instead of losing the damage (review 15) */
  const dealt = degree >= 2 ? slabHit(rolled, b.hardness) : 0, now = turns(combat).barriers?.[b.key], hp = now ? now.hp - dealt : null;
  if (now && hp <= 0) await dropBarrier(combat, b.key, `${tok.name} broke it`);
  else if (now && dealt) { const nb = await putBarrier(combat, b.key, { hp }); if (nb) await showBarrier(combat, nb); }
  await record({ attack: { message: attack, degree }, slab: { key: b.key, degree, rolled, dealt } }, unload(combat, tok, { id: step.item, strike }));
  await sayToAll(tok, slabWords({ who: moverName(tok), outcome: OUTCOMES[degree], rolled, dealt, hardness: b.hardness, hp: hp ?? 0, max: b.max, gone: !now }));
  return "next";
}
/** Interposing Earth used by this creature against this step (a Strike at it, or an area that catches it): its row, or null. */
const earthUsed = (combat, id, i, target) => (request(combat, id)?.gates?.[i]?.before?.list ?? []).find(x => x.answer === "done" && x.slug === "interposing-earth" && x.token === target?.id) ?? null;
/** PF2e's own Effect: Cover at standard, for Interposing Earth against an area (its +2 to the Reflex save); marked as this module's so it is taken
    off when the step ends (`dropEarthCover`). Its level is chosen on the source so no prompt opens. */
async function addEarthCover(actor) {
  const src = (await fromUuid(COVER_EFFECT))?.toObject(); if (!src) throw new Error("PF2e's Effect: Cover isn't in its compendium.");
  const choice = src.system.rules.find(r => r.key === "ChoiceSet"); if (!choice) throw new Error("PF2e's Effect: Cover has no choice to set.");
  delete src._id; choice.selection = { bonus: COVER_BONUS.standard, level: "standard" }; src.name = "Interposing Earth (cover)"; foundry.utils.setProperty(src, `flags.${ID}.earth`, true);
  await actor.createEmbeddedDocuments("Item", [src]);
}
async function dropEarthCover(combat, { recognizeOnly = false } = {}) {
  await dropRxEffects(combat, ["step"]).catch(e => console.warn(`${ID} | effects`, e));   /* 0.37.0: a step's own effects (Curse of Recoil's -1, Anchoring Air's success) */
  for (const c of combat?.combatants ?? []) { const a = c.token?.actor, ids = (a?.itemTypes?.effect ?? []).filter(e => (!recognizeOnly && e.getFlag?.(ID, "earth")) || e.getFlag?.(ID, "recognize")).map(e => e.id); if (ids.length) await a.deleteEmbeddedDocuments("Item", ids).catch(e => console.warn(`${ID} | cover`, e)); }
}
/** At the end of a move action that leaves no square (Stand, Drop Prone, a Climb), measured from where it was (a Climb can take it out of reach). */
async function stayGate(combat, id, i, step, tok, from) {
  const skipped = [], list = reactorsFor(combat, tok, "stay", { ...(from ?? {}), skipped }); if (!askedBefore(combat, id, i, "stay")) await noteSkipped(combat, id, skipped);
  return askReactions(combat, id, i, "stay", "stay", tok, list, step.do === "stand" ? "stands up" : step.do === "drop-prone" ? "drops prone" : "climbs");
}
/** The answers of a socket message: from the player (only for a reactor that player owns) or a GM's page; the runner writes them on the request. */
export function onSocket(data, senderId) {
  if (!data || typeof data !== "object") return;
  if (data.t === "answer") {
    if (!isRunner()) return;
    const combat = game.combats.get(data.combat), n = combat && request(combat, data.request), rx = n?.react; if (!rx || rx.key !== data.key) return;
    const from = game.users.get(senderId), x = rx.list.find(y => y.id === data.row); if (!from || !x) return;   /* the sender as Foundry reports it, never as the message claims (review finding 13) */
    if (!from.isGM && !game.actors.get(x.actor)?.testUserPermission(from, "OWNER")) return;   /* only the player who owns that character */
    if (!["react", "done", "pass"].includes(data.answer)) return;
    if (["done", "pass", "timeout", "continue"].includes(rx.answers?.[x.id])) return;
    if (rx.answers?.[x.id] === "react" && data.answer !== "done") return;   /* being used: another owner's Pass, or their window running out, doesn't take it back (0.67.2) */
    save(combat, data.request, { [`react.answers.${x.id}`]: data.answer }).catch(e => console.warn(`${ID} | reaction`, e));
    return;
  }
  /* a player's own reaction box (0.27.0): only for a character that player owns */
  if (data.t === "rx") {
    if (!isRunner()) return;
    const combat = game.combats.get(data.combat), t = sceneOf(combat)?.tokens.get(data.token), from = game.users.get(senderId); if (!combat?.started || !t?.actor || !from) return;
    if (!from.isGM && !t.actor.testUserPermission(from, "OWNER")) return;
    if (t.actor.alliance !== "party" || !reactsLikeParty(t.actor) || !combat.combatants.some(c => tidOf(c) === t.id)) return;
    writeUsed(combat, t.id, data.used ? { by: "hand", user: from.name } : null).catch(e => console.warn(`${ID} | reaction box`, e));
    return;
  }
  /* Ready (0.35.0): the trigger typed on the chip, Now! and Done, only for a character the sender owns (Clear: a GM only) */
  if (data.t === "ready") {
    if (!isRunner()) return;
    const combat = game.combats.get(data.combat), from = game.users.get(senderId); if (!combat?.started || !from) return;
    /* her Continue from another GM page names the turn, not a character (found live in 0.35.0's test build 1) */
    if (data.op === "done" && from.isGM && typeof data.request === "string") { readyNowOn(combat, null, "done", "", from, data.request).catch(e => console.warn(`${ID} | ready`, e)); return; }
    const t = sceneOf(combat)?.tokens.get(data.token); if (!t?.actor) return;
    if (!from.isGM && (!t.actor.testUserPermission(from, "OWNER") || data.op === "clear")) return;
    readyNowOn(combat, t.id, data.op, data.text, from, typeof data.request === "string" ? data.request : null).catch(e => console.warn(`${ID} | ready`, e));
    return;
  }
  /* "Two Steps, or a Stride?" (0.34.0): only from a player who owns the mover */
  if (data.t === "stepsAnswer") {
    if (!isRunner()) return;
    const a = stepAsks.get(data.key), from = game.users.get(senderId); if (!a || !from || !["steps", "stride"].includes(data.answer)) return;
    const c = game.combats.get(a.combat), t = c && sceneOf(c)?.tokens.get(a.by); if (!from.isGM && !t?.actor?.testUserPermission(from, "OWNER")) return;   /* the sender as Foundry reports it */
    answerSteps(data.key, data.answer, from.name).catch(e => console.warn(`${ID} | steps`, e));
    return;
  }
  /* 0.53.0 (code review): "ask", "close", "told", "steps" and "stepsClose" come only from the runner, a GM: one player's page can't open or close
     a window that looks like the module's on another player's page */
  if (!game.users.get(senderId)?.isGM) return;
  Hooks.callAll(`${ID}.reactionPrompt`, data);   /* "ask" and "close": the prompt window in a player's browser (ui/react.mjs) */
}
function emitSocket(data) { try { game.socket.emit(SOCKET, data); } catch (e) { console.warn(`${ID} | socket`, e); } }
/** A player's answer to "Two Steps, or a Stride?": to the runner by socket (the runner's own page answers directly). */
export function answerStepsQuestion(key, answer) {
  if (isRunner()) return answerSteps(key, answer, game.user.name);
  reachRunner(); emitSocket({ t: "stepsAnswer", key, answer });
}
/** An answer to one reaction row: a player's goes to the runner by socket; a GM writes it on the request. */
export async function answerReaction(combatId, requestId, key, row, answer) {
  const combat = game.combats.get(combatId), rx = combat && request(combat, requestId)?.react; if (!rx || rx.key !== key) return;
  if (game.user.isGM) return save(combat, requestId, { [`react.answers.${row}`]: answer });
  reachRunner(); emitSocket({ t: "answer", combat: combatId, request: requestId, key, row, answer });
}
/** The GM's Continue: everyone not yet answered is skipped and the turn goes on. */
export async function continueReactions(combat, requestId) { if (!game.user.isGM) return; const rx = request(combat, requestId)?.react; if (rx) await save(combat, requestId, { "react.cont": true }); }
/** The reactions on the other side the module doesn't know (shown to the GM on the card with their trigger, never asked). */
export function otherReactions(combat, tok, steps = null) {
  const out = [];   /* steps given: only those this turn's plan could set off (0.33.2) */
  for (const c of combat?.combatants ?? []) { const a = c.token?.actor; if (!reactsLikeParty(a) || !a.isEnemyOf?.(tok?.actor)) continue;
    for (const x of reactionsFor(a)) if (!x.known && !TRACK.includes(x.slug) && (!steps || couldSetOff(x.trigger, steps))) out.push({ name: c.token.name, reaction: x.name, trigger: x.trigger }); }   /* a Track one is on the "Yours to play" line (0.39.0) */
  return out;
}
/** Her card's "Yours to play, no moment the module sees" line (0.39.0, the pass's sample 6): the Track reactions each party-side creature has, then
    the three any character has. */
export function trackLine(combat) {
  const list = [];
  for (const c of combat?.combatants ?? []) { const a = c.token?.actor; if (!reactsLikeParty(a) || c.defeated) continue;
    for (const x of reactionsFor(a)) if (TRACK.includes(x.slug)) list.push({ name: c.token.name, reaction: x.name, slug: x.slug }); }
  return trackWords(list);
}
/** `routeGates` for every token of a mover: a troop leaves a square in a creature's reach as soon as any of its tokens does, so its gate is the earliest
    any of them gives (0.67.1). One token: `routeGates` as it is. */
function troopGates(tok, path, mover, list, gates = routeGates) {
  const parts = partOffsets(tok, tok.parent).parts ?? []; if (!parts.length) return gates(path, mover, list);
  const first = new Map();
  for (const [a, b] of [[0, 0], ...parts]) for (const g of gates(path.map(([x, y, ...z]) => [x + a, y + b, ...z]), mover, list)) for (const id of g.ids) first.set(id, Math.min(first.get(id) ?? Infinity, g.k));
  const by = new Map(); for (const [id, k] of first) by.set(k, [...(by.get(k) ?? []), id]);
  return [...by].sort((a, b) => a[0] - b[0]).map(([k, ids]) => ({ k, ids }));
}
/** Where a move's reaction gates fall: [{ k, list }] by route index (see react.mjs routeGates). */
function moveGates(combat, tok, step, route) {
  if (step.do === "step" || (step.do === "burrow" && isBelow(tok)) || (route?.length ?? 0) < 2) return [];
  const skipped = [], all = reactorsFor(combat, tok, "move", { anyReach: true, skipped }), path = ["fly", "swim", "burrow"].includes(step.do) ? route.slice(0, 2) : route;
  /* those whose reach the move leaves but who have no reaction to use: named on the card (0.27.0) */
  const near = new Set(troopGates(tok, path, { size: sizeOf(tok), elev: elevUp(tok) }, skipped.map(x => ({ id: x.token, pos: x.pos, span: x.span, elev: x.elev, reach: x.reach }))).flatMap(g => g.ids));
  const out = []; out.skipped = skipped.filter(x => near.has(x.token)); if (!all.length) return out;
  const mover = { size: sizeOf(tok), elev: elevUp(tok) }, at = new Map(), put = (k, x) => { if (!at.has(k)) at.set(k, []); at.get(k).push(x); };
  /* Reactive Strike: where the mover leaves its reach, one per creature per move action */
  const one = new Map(); for (const x of all) if (KNOWN[x.slug]?.reach && !one.has(x.token)) one.set(x.token, x);
  for (const g of troopGates(tok, path, mover, [...one.values()].map(x => ({ id: x.token, pos: x.pos, span: x.span, elev: x.elev, reach: x.reach })))) for (const x of one.values()) if (g.ids.includes(x.token)) put(g.k, x);
  /* the zone rows (0.39.0, Moment G): Zephyr Slip as it enters a space within 5 feet, Everdistant Defense before it moves through the aura. A
     creature asked at an earlier square who used its reaction there isn't asked again (`runStride` drops a ticked box at each gate). */
  const zoned = step.do === "burrow" ? [] : all.filter(x => !KNOWN[x.slug]?.reach && (KNOWN[x.slug]?.zone || KNOWN[x.slug]?.myAura));   /* a Burrow's first waypoint goes down in place, so its route squares and waypoints don't line up (0.39.0 review 5) */
  for (const g of troopGates(tok, path, mover, zoned.map(x => ({ id: x.id, pos: x.pos, span: x.span, elev: x.elev, ft: KNOWN[x.slug].zone ?? x.auraFt, enter: !!KNOWN[x.slug].zone })), zoneGates)) for (const x of zoned) if (g.ids.includes(x.id)) put(g.k, x);
  for (const [k, list] of [...at].sort((a, b) => a[0] - b[0])) out.push({ k, list });
  return out;
}
/** A Strike's damage types, for Shield Block (physical only); empty when unknown. */
const damageTypesOf = strike => { const it = strike?.item; return [...Object.values(it?.system?.damageRolls ?? {}).map(d => d?.damageType), it?.system?.damage?.damageType].filter(Boolean); };
/** A hit, before its damage: Shield Block and Reactive Shield. Returns null to go on, "missed" (Reactive Shield turned the hit into a miss), "held",
    "ask", "manual" or "gone". Reactive Shield raises the shield (the module does it if the player didn't) and the attack is read again against the
    attack's own DC plus what the shield adds over the circumstance bonus the target had (review finding 5). */
async function hitGate(combat, id, i, step, tok, target, what, get) {
  const rec = get(); if (rec.reacted || !target?.actor) return null;
  const skipped = [], list = reactorsFor(combat, tok, "hit", { target, melee: !!what.melee, damageTypes: what.damageTypes ?? [], strike: what.strike !== false, magic: !!what.magic, degree: rec.attack?.degree, skipped }).filter(x => !(request(combat, id)?.reaction && KNOWN[x.slug]?.stops)), again = askedBefore(combat, id, i, "hit"); if (!again) await noteSkipped(combat, id, skipped); if (!list.length && !again) return null;
  const res = await askReactions(combat, id, i, "hit", "hit", tok, list, what.kind ?? ""); if (typeof res === "string") return res;
  const used = slug => res.list.some(x => x.answer === "done" && x.slug === slug), change = { reacted: true };
  let degree = rec.attack.degree;
  if (used("reactive-shield")) {
    const before = circNow(target.actor, { noShield: true });
    if (!target.actor.attributes?.shield?.raised) await watched(async () => game.pf2e.actions.get?.("raise-a-shield")?.use?.({ actors: [target.actor] }) ?? game.pf2e.actions.raiseAShield?.({ actors: [target.actor] })).catch(e => console.warn(`${ID} | raise a shield`, e));
    const m = game.messages.get(rec.attack.message), check = m?.rolls?.[0], add = acAdds(target.actor.attributes?.shield?.ac ?? 0, Math.max(before, coverInDc(m?.flags?.pf2e?.context?.options))), dc = (m?.flags?.pf2e?.context?.dc?.value ?? target.actor.armorClass?.value ?? 0) + add;
    if (check && add) { degree = degreeAgainst(check.total, check.dice?.[0]?.total, dc); if (degree !== rec.attack.degree) { change.attack = { ...rec.attack, degree, was: rec.attack.degree, against: dc }; await addNote(combat, id, `Reactive Shield: against AC ${dc} ${step.itemName}'s ${OUTCOMES[rec.attack.degree]} becomes a ${OUTCOMES[degree]}.`);
      if (degree < 2) await sayToAll(target, missWords(target.name, "Reactive Shield")); } }
  }
  if (used("shield-block") && degree >= 2) { change.shieldBlock = true; }   /* with automatic damage off the damage's own line says it (0.72.0) */
  /* Moment B (0.37.0): carried out once; a reload in the middle leaves it to the GM rather than roll or apply it again (review 3) */
  let stop = false; const scene = sceneOf(combat), rxHit = {}, mineB = res.list.filter(y => y.answer === "done" && RX3.has(y.slug));
  if (mineB.length && rec.rxHitStarted) { await addNote(combat, id, `The page reloaded while the reactions to ${tok.name}'s hit were carried out (${mineB.map(x => `${x.name}'s ${x.reaction}`).join(", ")}): check the chat for a roll or effect already made and finish them yourself.`); await save(combat, id, { log: { [i]: { ...change, rxHit: rec.rxHit ?? null } } }); return degree < 2 ? "missed" : "ask"; }
  if (mineB.length) await save(combat, id, { log: { [i]: { rxHitStarted: true } } });
  for (const x of mineB) { const r = scene.tokens.get(x.token), a = r?.actor; if (!a) continue;
    try {
      await stampFreq(a, x.slug);
      if (x.slug === "whispers-of-warning" && degree === 2) {
        const m = game.messages.get(rec.attack.message), check = m?.rolls?.[0], dc = change.attack?.against ?? rec.attack.against ?? m?.flags?.pf2e?.context?.dc?.value;
        if (!check || dc == null) { await leave(combat, id, i, `${x.name} used Whisper of Warning: roll ${tok.name}'s attack again yourself and keep the lower.`); continue; }
        const again = await new Roll("1d20").evaluate(), kept = rerollLower({ total: check.total, natural: check.dice?.[0]?.total ?? 10 }, again.total), nd = degreeAgainst(kept.total, kept.natural, dc);
        await watched(() => again.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: r }), flavor: `<p>${esc(`Whisper of Warning: ${enemyName(tok)}'s attack is rolled again (${again.total} on the die, ${check.total - (check.dice?.[0]?.total ?? 0) + again.total} in all against AC ${dc}); the lower is kept: ${kept.total}, ${OUTCOMES[nd] ?? "a result"}.`)}</p>` }));
        if (nd !== degree) { change.attack = { ...(change.attack ?? rec.attack), degree: nd, was: degree, against: dc }; degree = nd; if (nd < 2) await sayToAll(r, missWords(r.name, "Whisper of Warning")); }
      } else if (x.slug === "sacrifice-armor") rxHit[x.token] = { ...(rxHit[x.token] ?? {}), sacrifice: { less: x.less ?? 0, by: x.name } };
      else if (x.slug === "hidebound") { await rxEffect(target.actor, { uuid: SPELL_FX.hidebound, level: x.rank, end: "own", by: x.token }); await sayToAll(target, `${x.name} casts Hidebound: ${target.name} has resistance ${x.resist?.value ?? 5} to physical damage (except adamantine) until the start of ${pro("{their}", P(target, combat))} next turn.`); }
      else if (x.slug === "rebounding-barrier" && x.resist) rxHit[x.token] = { ...(rxHit[x.token] ?? {}), rebound: { ...x.resist, back: reboundBack(x.rank), by: x.name } };
      else if (KNOWN[x.slug]?.stops) { stop = true; await addNote(combat, id, `${x.name} used ${x.reaction} against ${tok.name}'s hit. Rule on it with ${pro("{their}", P(r, combat))} player (where the hit goes now), then press Do it to roll and apply the damage as usual, or play the rest yourself.`); }
    } catch (err) { console.error(`${ID} | reaction`, err); await leave(combat, id, i, `I couldn't finish ${x.name}'s ${x.reaction} (${err.message}): resolve it yourself.`); }
  }
  if (Object.keys(rxHit).length) change.rxHit = rxHit;
  await save(combat, id, { log: { [i]: change } });
  if (degree < 2) return "missed";
  if (stop) return "stopped";   /* 0.37.1 (seen live 2026-11-17): "ask" added "Step N may not have finished… play the rest yourself" to the row's own "press Do it" note */
  return res.held ? "held" : null;
}

/* ---------- the party's reactions to damage (0.27.0) ---------- */
/* Rhea, 2026-11-11 (docs/features/reactions.md, PR-1 to PR-11). Just before a monster's damage is applied, a champion whose aura holds both the
   monster and the damaged ally is asked Glimpse of Redemption; once React is pressed (and only then: PR-6) the monster repents or refuses: by the
   rule when it is mindless, by the thinker through its mind when Angel runs it, otherwise by the GM's buttons (which are always on her card, so she
   can answer for a thinker that doesn't). What came of it is kept on the step's record (`harm.<token id>`, `choices.<token id>`), so a reload asks
   and applies nothing twice, and it is said in chat for everyone with the numbers (PR-10). */
/** The monster as players may name it, inside a sentence. */
const enemyName = tok => { const n = moverName(tok); return n === "A creature" ? "the creature" : n; };
/** A line for everyone, spoken as the creature it is about. Never whispered (the module's rule). */
async function sayToAll(target, words, { shows = false, to = null } = {}) {   /* shows (0.75.0): the line tells of something it was seen doing, so a player who can't see it doesn't get it (`markUnseen`), but for the owner of `to`, whom it is about */
  if (!words) return; words = words[0].toUpperCase() + words.slice(1);
  try { await ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: target }), content: `<p>${esc(words)}</p>`, flags: { [ID]: shows ? { act: true, ...(to ? { to } : {}) } : { reason: true } } }); }
  catch (e) { console.warn(`${ID} | reason`, e); }
}
/** Before a monster's damage is applied. hits: [{ target, hit }] (the damage each would take as rolled, after doubling or halving): one question for
    all of them, so a champion picks which ally. Returns null to go on, or "manual", "held", "gone". */
async function harmGate(combat, id, i, tok, hits) {
  const rec = () => request(combat, id).log?.[i] ?? {}, open = hits.filter(h => h.target?.actor && h.hit > 0 && !rec().harm?.[h.target.id]?.asked); if (!open.length) return null;
  const skipped = [], list = [];
  for (const h of open) for (const x of reactorsFor(combat, tok, "harm", { target: h.target, damageTypes: h.types ?? [], melee: !!h.melee, close: !!h.close, attack: h.attack, strike: h.strike, magic: !!h.magic, offGuard: caughtOut(rec()), skipped, ...dropFacts(combat, id, i, h.target, h.hit) })) {
    if (x.slug === "scintillating-safeguard" && list.some(y => y.slug === x.slug && y.token === x.token)) continue;   /* one row: it shields everyone in range it can (up to 5) */
    /* the Shield spell against a spell that made no attack roll (0.67.2): its own words, since "your ally" and the aura are a champion's */
    if (x.slug === "shield-block") Object.assign(x, blockWords(moverName(tok), tok.name, h.target.name, h.hit));
    const g = harmGroup(x, h.target.id); list.push({ ...x, id: `${x.id}:${h.target.id}`, ally: h.target.id, kind: `${h.target.name} (${h.hit} damage)`, ...(g ? { group: g } : {}), label: h.target.name }); }   /* 0.37.1: a reactor's own rows share its one window */
  const again = askedBefore(combat, id, i, "harm"); if (!again) await noteSkipped(combat, id, skipped);
  const change = Object.fromEntries(open.map(h => [h.target.id, { asked: true }]));
  if (list.length || again) {
    const res = await askReactions(combat, id, i, "harm", "harm", tok, list); if (typeof res === "string") return res;
    for (const used of res.list.filter(x => x.answer === "done" && ["glimpse-of-redemption", "shield-of-reckoning"].includes(x.slug))) {
      const ally = sceneOf(combat).tokens.get(used.ally); if (!ally) continue;
      if (change[used.ally]?.glimpse) { const second = sceneOf(combat).tokens.get(used.token); if (second) await refund(combat, id, second, used.reaction, `${used.name}'s Glimpse of Redemption wasn't needed (${change[used.ally].glimpse.by} had already answered for ${ally.name}): ${pro("{their}", P(second, combat))} reaction is back.`); continue; }
      const c = await glimpseChoice(combat, id, i, tok, ally, used); if (typeof c === "string") { await glimpseLeft(combat, id, c, used, ally); return c; }
      let guilt = "enfeebled";
      if (c.choice === "refuse" && used.guilt) { const g = await guiltPick(combat, id, i, tok, used); if (!(g in GUILT)) { await glimpseLeft(combat, id, g, used, ally, c.choice); return g; } guilt = g; }
      change[used.ally] = { asked: true, glimpse: { by: used.name, token: used.token, choice: c.choice, who: c.by, ...(c.reason ? { reason: c.reason } : {}), ...(c.choice === "refuse" ? { resist: used.value, guilt } : {}) },
        ...(used.slug === "shield-of-reckoning" ? { reckon: { by: used.name, token: used.token, hardness: used.hardness ?? 0, shieldId: used.shieldId ?? null, types: [...(open.find(o => o.target.id === used.ally)?.types ?? [])] } } : {}) };   /* types: for the resistances that come before the block (0.61.0, EB-47) */
    }
    /* Moment C (0.37.0): what each other row does to whose share, kept for harmFor and afterHarm */
    for (const used of res.list.filter(x => x.answer === "done" && RX3.has(x.slug) && x.slug !== "shield-of-reckoning")) {
      const r = sceneOf(combat).tokens.get(used.token); await stampFreq(r?.actor, used.slug);
      const who = used.slug === "scintillating-safeguard" ? open.filter(h => h.target.id === used.token || (r && !h.target.actor?.isEnemyOf?.(r.actor) && feetBetween(r, h.target, sceneOf(combat)) <= 30)).sort((x, y) => (y.target.id === used.token) - (x.target.id === used.token)).slice(0, 5).map(h => h.target.id) : [used.ally];   /* the caster's side, the caster first (review 12) */
      for (const t of who) change[t] = { ...(change[t] ?? { asked: true }), rx: [...(change[t]?.rx ?? []), whole({ slug: used.slug, by: used.name, token: used.token, reaction: used.reaction, level: used.level, rank: used.rank, dc: used.dc ?? null, resist: used.resist ? { ...used.resist, by: `${used.reaction} (${used.name})` } : null })] };
    }
    for (const used of res.list.filter(x => x.answer === "done" && x.slug === "shield-block")) change[used.ally] = { ...(change[used.ally] ?? { asked: true }), spellBlock: true };
    /* Moment D (0.38.0): Martyr's Intervention and Breath of Life are kept on the creature's share and carried out as its damage lands (`dropGuard`);
       Love's Sacrifice and Word of Revision stop the turn before the damage for her ruling */
    let stop = false;
    for (const used of res.list.filter(x => x.answer === "done" && RX4.has(x.slug))) {
      if (KNOWN[used.slug]?.stops) { stop = true; const r = sceneOf(combat).tokens.get(used.token);
        await addNote(combat, id, `${used.name} used ${used.reaction} as ${tok.name}'s damage was about to ${used.ally === used.token ? `drop ${pro("{them}", P(r, combat))}` : `drop ${sceneOf(combat).tokens.get(used.ally)?.name ?? "an ally"}`}. Rule on it with ${pro("{their}", P(r, combat))} player, then press Do it to apply the damage as usual, or apply it yourself and play the rest.`); continue; }
      if (change[used.ally]?.drop) { const second = sceneOf(combat).tokens.get(used.token); if (second) await refund(combat, id, second, used.reaction, `${used.name}'s ${used.reaction} wasn't needed (${change[used.ally].drop.by} had already answered for that blow): ${pro("{their}", P(second, combat))} reaction is back.`); continue; }
      change[used.ally] = { ...(change[used.ally] ?? { asked: true }), drop: whole({ slug: used.slug, by: used.name, token: used.token, reaction: used.reaction, rank: used.rank, spell: used.spell ?? null }) };
    }
    if (res.held) { await save(combat, id, { log: { [i]: { harm: change } } }); return "held"; }
    if (stop) { await save(combat, id, { log: { [i]: { harm: change } } }); return "stopped"; }
  }
  await save(combat, id, { log: { [i]: { harm: change } } });
  return null;
}
/** Moment D's facts for one creature's share (0.38.0): could the hit as rolled take it to 0 HP, and would that kill it. A critical (the Strike's,
    or a critically failed save) knocks a character out at dying 2. */
function dropFacts(combat, id, i, target, hit) {
  const a = target?.actor, hp = a?.hitPoints ?? {}, log = request(combat, id)?.log?.[i] ?? {}, crit = log.attack?.degree === 3 || log.save?.degree === 0 || log.saves?.[target?.id] === 0;
  const f = { hp: Number(hp.value) || 0, temp: Number(hp.temp) || 0, sp: Number(hp.sp?.value) || 0, hit: Number(hit) || 0 };
  const r = request(combat, id), step = r?.steps?.[i], me = sceneOf(combat)?.tokens.get(r?.tokenId);
  let traits = []; try { traits = !me?.actor ? [] : step?.do === "spell" ? [...(spellFor(me.actor, step)?.spell?.system?.traits?.value ?? [])] : step?.do === "ability" ? abilityList(me.actor).find(x => x.id === step.item)?.traits ?? [] : []; } catch { traits = []; }
  const death = traits.includes("death");   /* Breath of Life can't answer a death effect (or one that leaves no remains: hers to rule) */
  /* 0.61.0 (EB-47): a nonlethal Strike knocks out, it doesn't kill (Player Core, nonlethal): the drop gates still see the drop, the "would die" ones don't */
  let nonlethal = traits.includes("nonlethal"); try { nonlethal ||= step?.do === "strike" && !!me?.actor && (strikesWithIds(me.actor).find(x => x.id === step.item)?.strike?.item?.system?.traits?.value ?? []).includes("nonlethal"); } catch { /* keeps the spell's or ability's answer */ }
  return { drops: dropsFrom(f), dies: !nonlethal && diesFrom({ ...f, character: !!a?.isOfType?.("character"), max: Number(hp.max) || 0, spMax: Number(hp.sp?.max) || 0, wounded: Number(a?.getCondition?.("wounded")?.value) || 0, dyingMax: Number(a?.attributes?.dying?.max) || 4, crit }), death };
}
/** A creature kept up by Martyr's Intervention or Breath of Life: Dying, Unconscious and the defeated mark off if anything put them on, its wounded
    value as it was before (PF2e raises it when Dying goes; the spell decides the wounded value itself; review 8). */
async function keepUp(combat, target) {
  const a = target.actor; if (!a) return; const w0 = Number(a.getCondition?.("wounded")?.value) || 0;
  for (const c of ["dying", "unconscious"]) if (a.hasCondition?.(c)) await a.decreaseCondition(c, { forceRemove: true });
  for (let n = 0; n < 4 && (Number(a.getCondition?.("wounded")?.value) || 0) > w0; n++) await a.decreaseCondition("wounded");
  const cb = combat.combatants.find(c => tidOf(c) === target.id); if (cb?.defeated) await cb.update({ defeated: false });
}
/** Breath of Life's healing is rolled before the damage lands (the hook that keeps the creature from dying can't wait for a roll). */
async function armGuard(guard) {
  if (guard?.slug === "breath-of-life") { const roll = await new Roll(breathDice(guard.rank)).evaluate(); guard.heal = roll.total; guard.roll = roll; }
  return guard;
}
/** After the damage of a share Martyr's Intervention or Breath of Life was kept for (0.38.0): if it would have dropped (Martyr's) or killed (Breath)
    the creature, the spell is cast now (its slot spent, its card shown) and the rest is done: the caster takes what the creature was spared and both
    become wounded, or the healing is said; if it wasn't needed, nothing is spent and the reaction is given back. Once per share (a reload never
    does it twice). A token whose update the hook couldn't change (seen only as a fallback) is put right afterwards. */
async function afterDrop(combat, id, i, tok, target, guard, { was = null, dealt = null } = {}) {
  const key = `requests.${id}.log.${i}.harm.${target.id}.dropDone`; if (request(combat, id)?.log?.[i]?.harm?.[target.id]?.dropDone) return;
  await saveTurns(combat, { [key]: true });
  const scene = sceneOf(combat), by = scene.tokens.get(guard.token), full = fullDamage({ dealt, was, now: hpNow(target) }) ?? 0;
  if (!guard.fired && was > 0 && hpNow(target) === 0 && (guard.slug === "martyrs-intervention" || diesFrom({ character: guard.character, hp: was, max: guard.max, spMax: guard.spMax, hit: full, wounded: guard.wounded, dyingMax: guard.dyingMax, crit: guard.crit }))) {
    const to = guard.slug === "breath-of-life" ? Math.min(guard.max || 1, Math.max(1, guard.heal ?? 1)) : 1;
    try { await target.actor.update({ "system.attributes.hp.value": to }); await keepUp(combat, target);
      guard.fired = { full, to, post: true };
      await addNote(combat, id, `${target.name} had already dropped when ${guard.reaction} was carried out: I put ${pro("{them}", P(target, combat))} back at ${to} HP and took off Dying and Unconscious. Check Prone and ${pro("{their}", P(target, combat))} initiative (Workbench moves a character at 0 HP).`);
    } catch (e) { console.error(`${ID} | ${guard.slug}`, e); await leave(combat, id, i, `I couldn't carry out ${guard.by}'s ${guard.reaction} for ${target.name} (${e.message}): rule on it yourself.`, target); return; }
  }
  if (guard.fired?.pre) { try { await keepUp(combat, target); } catch (e) { console.warn(`${ID} | ${guard.slug}`, e); } }   /* review 1: another module's hook may have seen the 0 before ours changed it */
  if (!guard.fired) { if (by) await refund(combat, id, by, guard.reaction, `${guard.by}'s ${guard.reaction} wasn't needed (${target.name} ${guard.slug === "breath-of-life" ? "wasn't going to die" : "didn't drop"}): nothing was cast, and ${pro("{their}", P(by, combat))} reaction is back.`); return; }
  if (guard.spell) await castReaction(combat, id, { token: guard.token, spell: guard.spell, reaction: guard.reaction, name: guard.by }); else await leave(combat, id, i, `Spend ${guard.by}'s ${guard.reaction} (slot or use) yourself: I couldn't find the spell to cast.`);   /* review 7 */
  const dmg = guard.fired.full || full;
  if (guard.slug === "martyrs-intervention") {
    const share = martyrShare(guard.before, dmg), casterWounded = Number(by?.actor?.getCondition?.("wounded")?.value) || 0;
    await sayToAll(target, `${guard.by} casts Martyr's Intervention: ${target.name} stays at 1 HP (the blow was ${dmg}), ${guard.by} takes the other ${share}, and both are wounded.`);
    try { if (share > 0 && by?.actor) { const DamageRoll = CONFIG.Dice.rolls.find(r => r.name === "DamageRoll"), roll = await new DamageRoll(`${share}`).evaluate(); await watched(() => by.actor.applyDamage({ damage: roll, token: by })); }   /* an evaluated roll: PF2e reads its totals */
      /* the caster's wounded comes after the knock-out has settled: Workbench puts Dying on (1 + wounded) a moment after the HP drops, and read the new
         wounded value when it came first (seen in test build 2: the caster went to Dying 2 instead of 1) */
      if (by?.actor && (by.actor.hitPoints?.value ?? 1) <= 0) { for (let t = 0; t < 20 && !by.actor.hasCondition?.("dying"); t++) await sleep(100);
        /* the share is no critical hit: Dying 1 plus the wounded value it had (Player Core pg. 411). Workbench counts the latest attack's critical
           for any knock-out (its autoGainDyingIgnoresTargeting), so a caster dropped by a monster's critical got Dying 2 (seen in test build 3) */
        const want = 1 + casterWounded; for (let t = 0; t < 3 && (Number(by.actor.getCondition?.("dying")?.value) || 0) > want; t++) await by.actor.decreaseCondition("dying"); }
      for (const a of [target.actor, by?.actor]) if (a) await a.increaseCondition("wounded"); }
    catch (e) { console.error(`${ID} | martyr`, e); await leave(combat, id, i, `I couldn't finish Martyr's Intervention (${e.message}): give ${guard.by} ${share} damage and make both wounded yourself.`); }
    await addNote(combat, id, `${guard.by}'s Martyr's Intervention: ${target.name} stays at 1 HP; ${guard.by} took the other ${share} of the ${dmg} damage, and both are wounded 1 (or 1 more).`);
  } else {
    const healed = guard.fired.to ?? guard.heal ?? 0;
    try { if (guard.roll) await watched(() => guard.roll.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: by ?? target }), flavor: `<p>${esc(`${guard.by} casts Breath of Life: ${target.name} doesn't die from the blow (${dmg} damage) and regains ${healed} HP (${breathDice(guard.rank)}).`)}</p>` })); }
    catch (e) { console.warn(`${ID} | breath`, e); }
    await addNote(combat, id, `${guard.by}'s Breath of Life: the ${dmg} damage would have killed ${target.name}; ${pro("{they} {is|are}", P(target, combat))} at ${healed} HP instead.`);
  }
}
/** Martyr's Intervention or Breath of Life, kept on this creature's share (0.38.0): the guard `dealing` uses as the damage lands, or null. */
function dropGuard(combat, id, i, target) {
  const d = request(combat, id)?.log?.[i]?.harm?.[target?.id]?.drop; if (!d || !["martyrs-intervention", "breath-of-life"].includes(d.slug)) return null;
  const a = target.actor, hp = a?.hitPoints ?? {}, log = request(combat, id).log[i];
  return { ...d, before: (Number(hp.value) || 0) + (Number(hp.temp) || 0), max: Number(hp.max) || 0, crit: log.attack?.degree === 3 || log.save?.degree === 0 || log.saves?.[target.id] === 0,
    character: !!a?.isOfType?.("character"), wounded: Number(a?.getCondition?.("wounded")?.value) || 0, dyingMax: Number(a?.attributes?.dying?.max) || 4, spMax: Number(hp.sp?.max) || 0, fired: false };
}
/** A creature's own resistances as PF2e lists them ({ type, value }); the exceptions aren't read (0.61.0). */
const actorResists = a => { try { return (a?.attributes?.resistances ?? []).map(r => ({ type: r.type, value: Number(r.value) || 0, exceptions: [...(r.exceptions ?? [])] })); } catch { return []; } };
/** What the reactions do to this creature's share of the damage: { repent, resist, less }. less: Interposing Earth, when it is still damaged. */
function harmFor(combat, id, i, target, hit = 0) {
  const log = request(combat, id).log?.[i] ?? {}, h = log.harm?.[target.id] ?? {}, g = h.glimpse ?? null, earth = earthUsed(combat, id, i, target);
  const el = earth && g?.choice !== "repent" ? Math.min(earthLess(earth.spell?.rank), Math.max(0, hit)) : 0;
  /* Moments B and C (0.37.0): resistances on the copy, and flat amounts off the roll (Sacrifice Armor; Shield of Reckoning's block for an ally) */
  const mine = log.rxHit?.[target.id] ?? {}, resists = [...(h.rx ?? []).map(r => r.resist).filter(Boolean), ...(mine.rebound ? [{ type: mine.rebound.type, value: mine.rebound.value, by: `Rebounding Barrier (${mine.rebound.by})` }] : [])];
  /* 0.61.0 (EB-47): resistances come off before the shield's Hardness, as PF2e applies a Shield Block after IWR, so the shield isn't charged for damage the ally resists */
  const kept = h.reckon && g?.choice !== "repent" ? resistedOf(hit, h.reckon.types ?? [], [...actorResists(target.actor), ...resists, ...(g?.choice === "refuse" && g.resist ? [{ type: "all-damage", value: g.resist }] : [])]) : 0;   /* the refused Glimpse's resistance too (review 2) */
  const sac = g?.choice !== "repent" ? mine.sacrifice?.less ?? 0 : 0, block = h.reckon && g?.choice !== "repent" ? Math.min(h.reckon.hardness ?? 0, Math.max(0, hit - kept - el - sac)) : 0;
  return { repent: g?.choice === "repent", spellBlock: !!h.spellBlock, resist: g?.choice === "refuse" ? g.resist ?? 0 : 0, less: Math.min(Math.max(0, hit), el + sac + block), earth: el, sacrifice: sac, block, resisted: kept, resists };
}
/** A drain spell (DRAIN_SPELLS: Vampiric Touch and the like) gives its caster temporary HP from the damage a creature took: the larger of what it has
    and the best gain of the step, since they never add up (0.51.2, dl-1; at a real table the GM added them by hand). Each creature's gain is logged
    first, so a reload can't give it twice; damage applied by hand (automatic damage off) has no figure, so the GM is told. */
async function drainAfter(combat, id, i, tok, target, { dealt = null, byHand = false } = {}) {
  const r = request(combat, id), step = r?.steps?.[i];
  if (step?.do !== "spell" || !DRAIN_SPELLS[step.item] || !tok?.actor || r.log?.[i]?.drain?.[target.id] !== undefined) return;
  if (byHand || !Number.isFinite(Number(dealt))) { await save(combat, id, { log: { [i]: { drain: { [target.id]: 0 } } } });
    await leave(combat, id, i, `${step.itemName ?? "The spell"} gives ${tok.name} temporary HP from the damage ${target.name} took (${DRAIN_SPELLS[step.item].share === 1 ? "all of it" : "half of it"}, the larger amount kept, never added): give them by hand.`, tok); return; }
  const gain = drainGain(step.item, dealt);
  await save(combat, id, { log: { [i]: { drain: { [target.id]: gain } } } });
  if (!gain) return;
  const hp = tok.actor.hitPoints ?? tok.actor.system?.attributes?.hp ?? {}, has = Number(hp.temp) || 0, to = drainTemp(has, { [target.id]: gain }), name = step.itemName ?? "The spell";   /* this creature's gain only: one a reaction took back since isn't given again (review F1) */
  if (to <= has) { if (!Object.entries(request(combat, id).log?.[i]?.drain ?? {}).some(([t, g]) => t !== target.id && g > 0)) await addNote(combat, id, `${name}: ${tok.name} already has ${has} temporary HP, more than the ${gain} from ${target.name}'s damage, so nothing changes (they don't add up).`); return; }
  try { await tok.actor.update({ "system.attributes.hp.temp": to }); }
  catch (e) { console.error(`${ID} | drain`, e); await leave(combat, id, i, `I couldn't give ${tok.name} ${to} temporary HP from ${name} (${e.message}): give them by hand.`, tok); return; }
  await sayToAll(tok, `${enemyName(tok).replace(/^./, c => c.toUpperCase())} draws life from ${target.name}: ${to} temporary HP (${DRAIN_SPELLS[step.item].share === 1 ? "all" : "half"} of the ${Math.floor(Number(dealt))} damage taken), for 1 minute.`);
  if (r.seen) await saveTurns(combat, { [`requests.${id}.seen.me.hp`]: (tok.actor.hitPoints?.value ?? 0) + (tok.actor.hitPoints?.temp ?? 0) });
}
/** After the damage: the refused monster's condition (enfeebled 2, or stupefied 2 with Weight of Guilt, until the end of its next turn), the line
    for everyone, and the same on the GM's card with who decided. Once per creature per step. */
async function afterHarm(combat, id, i, tok, target, { hit = 0, was = null, dealt = null, block = false, byHand = false } = {}) {
  await drainAfter(combat, id, i, tok, target, { dealt, byHand });   /* a drain spell's temporary HP for the caster (0.51.2, dl-1) */
  const h = request(combat, id).log?.[i]?.harm?.[target.id] ?? {}, g = h.glimpse ?? null, hm = harmFor(combat, id, i, target, hit), mine = request(combat, id).log?.[i]?.rxHit?.[target.id] ?? null;
  if (h.said || (!g && !hm.less && !h.rx?.length && !mine)) return;
  await save(combat, id, { log: { [i]: { harm: { [target.id]: { said: true } } } } });   /* first: a reload can't say or apply it twice */
  await rxAfter(combat, id, i, tok, target, { hit, was, dealt, byHand, hm, h, mine });   /* Moments B and C (0.37.0) */
  if (!g && !hm.earth) return;
  const refused = g?.choice === "refuse";
  if (refused) { try { await guiltEffect(combat, tok, g.guilt); } catch (e) { console.error(`${ID} | glimpse`, e); await leave(combat, id, i, `I couldn't make ${tok.name} ${GUILT[g.guilt]?.name ?? "Enfeebled 2"} (${e.message}): add it yourself, until the end of {their} next turn.`, tok); } }
  const taken = fullDamage({ dealt, was, now: hpNow(target) }), cond = refused ? GUILT[g.guilt]?.name ?? "Enfeebled 2" : null;
  const decided = !g ? "" : g.who === "rule" ? pro(" (mindless: {they} {refuses|refuse} by the rule)", P(tok, combat)) : g.who === "angel" ? ` (Angel chose${g.reason ? `: ${g.reason}` : ""})` : " (your choice)";
  if (byHand) {   /* automatic damage is off: the GM applies it, so she is told what to apply */
    const parts = [g?.choice === "repent" ? `${tok.name} repented${decided}: don't apply this damage to ${target.name}` : null, refused ? `${tok.name} refused${decided}: apply it to ${target.name} with resistance ${hm.resist} to all damage; ${tok.name} is ${cond} until the end of {their} next turn` : null,
      hm.earth ? `Interposing Earth: take ${hm.earth} off what ${target.name} takes; the barrier is destroyed` : null].filter(Boolean);
    const e = enemyName(tok), E = e.replace(/^t/, "T");
    await sayToAll(target, [g?.choice === "repent" ? `${target.name} is unharmed by this: ${e} repented (Glimpse of Redemption).` : null, refused ? `Glimpse of Redemption: ${e} refused, so ${target.name} resists ${hm.resist} of each kind of this damage. ${E} is ${cond} until the end of ${pro("{their}", P(tok, combat))} next turn.` : null,
      hm.earth ? `Interposing Earth: ${target.name} takes ${hm.earth} less of this damage, and the barrier is destroyed.` : null].filter(Boolean).join(" "));
    return addNote(combat, id, `${g ? `Glimpse of Redemption (${g.by}). ` : ""}${parts.join(". ")}.`);
  }
  const words = harmWords({ name: target.name, enemy: enemyName(tok), hit, taken: taken ?? 0, repent: g?.choice === "repent", resist: hm.resist, less: hit > (hm.resist ?? 0) ? hm.earth : 0, block });
  await addNote(combat, id, `${g ? `Glimpse of Redemption (${g.by}${decided}): ` : ""}${harmWords({ name: target.name, enemy: tok.name, hit, taken: taken ?? 0, repent: g?.choice === "repent", resist: hm.resist, less: hit > (hm.resist ?? 0) ? hm.earth : 0, block })}${refused ? ` ${tok.name} is ${cond} until the end of ${pro("{their}", P(tok, combat))} next turn.` : ""}`);   /* 0.46.0: plain on her card too, not only in chat */
  await sayToAll(target, refused ? `${words} ${enemyName(tok).replace(/^t/, "T")} is ${cond} until the end of ${pro("{their}", P(tok, combat))} next turn.` : words);
  /* 0.56.0 (EB-22): the GM's line above is the only one; a second copy of it was added here */
  /* a Shield Block that the monster's repentance made needless isn't spent (review 13): nothing was applied, so nothing was blocked */
  if (g?.choice === "repent" && block) await refund(combat, id, target, "Shield Block", `${target.name}'s Shield Block wasn't needed (the blow did no harm): ${pro("{their}", P(target, combat))} reaction is back.`);
}
/** After the damage (0.37.0, Moments B and C): the line for everyone with each reaction's part, then what each does next: armor broken, the
    champion's shield damaged, damage or a save back at the attacker, an effect left on the reactor. With automatic damage off, the GM is told
    what to apply instead (nothing is applied by the module then but the after-effects). */
async function rxAfter(combat, id, i, tok, target, { hit = 0, was = null, dealt = null, byHand = false, hm = {}, h = {}, mine = null } = {}) {
  const scene = sceneOf(combat), rx = h.rx ?? [], parts = [], todo = [];
  for (const r of rx) { const row = KNOWN[r.slug] ?? {};
    if (r.resist) parts.push(`${r.reaction} (${r.by}): resistance ${r.resist.value} to ${r.resist.type === "all-damage" ? "all of it" : r.resist.type}`);
    else if (!row.pause) parts.push(`${r.reaction} (${r.by})`); }
  if (mine?.rebound) parts.push(`Rebounding Barrier (${mine.rebound.by}): resistance ${mine.rebound.value} to ${mine.rebound.type}`);
  if (hm.sacrifice) parts.push(`Sacrifice Armor (${mine?.sacrifice?.by ?? target.name}): ${hm.sacrifice} less, the armor is broken`);
  /* the champion's shield takes what its Hardness didn't stop (Shield Block for the ally); read before the line, so the line can say it (0.62.0) */
  const champSh = hm.block && h.reckon ? scene.tokens.get(h.reckon.token)?.actor?.items?.get(h.reckon.shieldId) ?? null : null, over = hm.block && h.reckon ? Math.max(0, hit - (hm.resisted ?? 0) - (hm.earth ?? 0) - (hm.sacrifice ?? 0) - (h.reckon.hardness ?? 0)) : 0;
  const shHp = Number(champSh?.system?.hp?.value), shLeft = champSh && Number.isFinite(shHp) ? Math.max(0, shHp - over) : null;   /* review: an unreadable HP is never called destroyed */
  if (hm.block) parts.push(reckonWords({ by: h.reckon?.by, block: hm.block, resisted: hm.resisted ?? 0, over, shield: shLeft !== null ? { name: champSh.name, left: shLeft, threshold: champSh.system?.hp?.brokenThreshold } : null }));
  if (!parts.length && !rx.length) return;
  if (hm.repent) parts.length = 0;   /* nothing was applied: no "takes 0" line (review 11) */
  const taken = fullDamage({ dealt, was, now: hpNow(target) });   /* the full damage, as PF2e's card gives it (0.38.0), not only the HP lost */
  if (parts.length) { const line = byHand ? `${target.name}: ${parts.join("; ")}.` : `${target.name} takes ${taken ?? "?"} (the hit was ${hit}; ${parts.join("; ")}).`;
    await sayToAll(target, line); if (byHand) await sayHow(combat, id, i, target, `For ${target.name}: ${parts.join("; ")}.`); else await addNote(combat, id, line); }
  /* armor broken (destroyed if it was already damaged), by Sacrifice Armor */
  if (hm.sacrifice) { const armor = target.actor?.wornArmor; try { if (armor) { const hp = armor.system?.hp ?? {}, damaged = (hp.value ?? 0) < (hp.max ?? 0); await armor.update({ "system.hp.value": damaged ? 0 : Math.min(hp.value ?? 0, armor.system?.hp?.brokenThreshold ?? Math.floor((hp.max ?? 0) / 2)) }); if (damaged) await addNote(combat, id, `${target.name}'s ${armor.name} was already damaged, so Sacrifice Armor destroyed it.`); } }
    catch (e) { todo.push(`break ${target.name}'s armor yourself (${e.message})`); } }
  if (hm.block && h.reckon && over) { try { if (!champSh) throw new Error("the shield isn't found"); if (shLeft === null) throw new Error("its HP can't be read"); await champSh.update({ "system.hp.value": shLeft }); } catch (e) { todo.push(`take ${over} off ${h.reckon.by}'s shield yourself (${e.message})`); } }
  if (mine?.rebound) { const n = await hitBack(tok, `${mine.rebound.back}[${mine.rebound.type}]`, { by: target, why: `Rebounding Barrier (${mine.rebound.by})` }); if (n) todo.push(n); }
  for (const r of rx) { const by = scene.tokens.get(r.token), a = by?.actor; if (!by || !a) continue;
    if (hm.repent && r.slug !== "volcanic-escape" && r.slug !== "pyrefowl-rebuke") continue;   /* the monster repented: it damaged no one, so "damages you" never happened (review 11) */
    try {
      if (r.slug === "selfish-shield") todo.push(`put Effect: Champion's Extra Damage on ${r.by} from Selfish Shield's card with ${tok.name} targeted (PF2e marks the target, so it can't be put on without one): ${pro("{their}", P(by, combat))} Strikes at ${tok.name} deal extra spirit damage until the end of ${pro("{their}", P(by, combat))} next turn`);   /* 0.51.2 */
      else if (r.slug === "blazing-spirit") { const b = blazingBack(r.level); const n = await hitBack(tok, `{${b.dice}[fire],${b.persistent}[persistent,fire]}`, { by, why: `Blazing Spirit (${r.by})` }); if (n) todo.push(n); }
      else if (r.slug === "calcifying-sand") { await tok.actor?.setFlag?.(ID, `calcified.${a.id}`, Number(game.time?.worldTime) || 0);
        const d = await monsterSave(tok, "fortitude", r.dc, `Calcifying Sand (${r.by})`), c = d == null ? null : calcifyBy(d);
        if (d == null) todo.push(`roll ${tok.name}'s Fortitude save against ${r.by}'s class DC ${r.dc} for Calcifying Sand`);
        else { if (c) await conditionFx(tok.actor, c === "slowed" ? "Slowed" : "Petrified", `Calcifying Sand (${c})`, "ownEnd");
          await sayToAll(tok, pro(`Calcifying Sand (${r.by}): ${enemyName(tok).replace(/^t/, "T")} ${["critically fails", "fails", "succeeds", "critically succeeds"][d]} at {their} Fortitude save${c ? ` and {is|are} ${c === "slowed" ? "slowed 1" : "petrified"} until the end of {their} next turn` : ""}.`, P(tok, combat)));   /* 0.57.0 (EB-28): its own pronoun */ } }
      else if (r.slug === "blood-vendetta") { const d = await monsterSave(tok, "will", r.dc, `Blood Vendetta (${r.by})`);
        if (d == null) { todo.push(`roll ${tok.name}'s Will save against ${r.by}'s spell DC for Blood Vendetta`); continue; }
        const b = bloodBy(d), n = Number(bloodDice(r.rank).split("d")[0]), dice = Math.round(n * b.mult);
        if (dice > 0) { const x = await hitBack(tok, `${dice}d6[persistent,bleed]`, { by, why: `Blood Vendetta (${r.by})` }); if (x) todo.push(x); }
        if (b.weak) await rxEffect(tok.actor, { uuid: SPELL_FX.bloodFail, end: "fight", by: r.token }); }
      else if (r.slug === "eat-fire") await rxEffect(a, { uuid: SPELL_FX.eatFire, level: r.rank, end: "turn", by: r.token });   /* the rest of this turn */
      else if (r.slug === "consume-power" && taken != null && taken < hit) { await rxEffect(a, { uuid: SPELL_FX.consume, end: "ownEnd", by: r.token }); await addNote(combat, id, `${r.by}'s Consume Power prevented damage: +${Math.floor((r.level ?? 1) / 2)} status to the damage of ${pro("{their}", P(by, combat))} next metal impulse before the end of ${pro("{their}", P(by, combat))} next turn.`); }
      else if (r.slug === "volcanic-escape") { const n = await hitBack(tok, `${volcanicDice(r.level)}[fire]`, { by, why: `Volcanic Escape (${r.by})`, save: "reflex", dc: r.dc }); if (n) todo.push(n); }
      else if (r.slug === "pyrefowl-rebuke") { const n = await hitBack(tok, `${pyrefowlDice(r.rank)}[fire]`, { by, why: `Pyrefowl Rebuke (${r.by})`, save: "reflex", dc: r.dc,
        onCrit: async () => { await conditionFx(tok.actor, "Dazzled", "Pyrefowl Rebuke (dazzled)", "ownEnd"); await sayToAll(tok, pro(`Pyrefowl Rebuke (${r.by}): ${enemyName(tok).replace(/^t/, "T")} critically failed {their} save and {is|are} dazzled until the end of {their} next turn, and ${r.by}'s flight doesn't provoke {their} reactions.`, P(tok, combat))); } }); if (n) todo.push(n); }
      else if (["blinding-fury", "overselling-flourish"].includes(r.slug)) todo.push(`rule on ${r.by}'s ${r.reaction} with ${pro("{their}", P(by, combat))} player (the save and what it does)`);
    } catch (e) { console.error(`${ID} | reaction`, e); todo.push(`finish ${r.by}'s ${r.reaction} yourself (${e.message})`); }
  }
  if (todo.length) await leave(combat, id, i, `Still to do: ${todo.join("; ")}.`);
}
/** Give a reaction back that the module ticked for something that then came to nothing: only its own tick for that reaction, never one made by hand. */
async function refund(combat, id, target, reaction, words) {
  const u = reactionUsed(combat, target.id); if (!u || u.by !== "module" || u.reaction !== reaction) return;
  await writeUsed(combat, target.id, null); await addNote(combat, id, words);
}
/** What a step left her for one creature isn't wanted after all (0.72.0): its line goes, counted as no longer needed. */
async function noLonger(combat, id, i, s, token) {
  const owed = turns(combat).owed ?? {}; for (const [key, rec] of Object.entries(owed)) if (rec?.r === id && rec.i === i && rec.s === s && openFor(rec).includes(token)) await saveTurns(combat, closeChange(key, rec, "x", { tokens: [token], at: Date.now() }));
}
/** With automatic damage off the GM applies the damage from its card: the question is still asked, and the card tells her what to apply. */
async function harmByHand(combat, id, i, tok, hits) {
  try { const hg = await harmGate(combat, id, i, tok, hits);
    /* the damage is already rolled and the step doesn't come back here, so a question cut short is the GM's to finish (review 3) */
    if (typeof hg === "string" && hg !== "stopped") { if (hg !== "manual") await leave(combat, id, i, "The reactions to this damage weren't finished: ask them yourself before you apply it."); return hg; }   /* "stopped" (0.38.0): her instructions for the other rows are still given (review 3) */
    for (const h of hits) if (h.target) { const mine = request(combat, id).log?.[i]?.harm?.[h.target.id], d = mine?.drop;
      if (mine?.spellBlock) await sayHow(combat, id, i, h.target, blockHow(h.target));   /* Moment D (0.38.0): she applies the damage, so the spell is hers to carry out */
      if (d) await sayHow(combat, id, i, h.target, `${d.by} used ${d.reaction} for ${h.target.name}: if this damage would ${d.slug === "breath-of-life" ? `kill ${h.target.name}, ${h.target.name} doesn't die and regains ${breathDice(d.rank)} HP` : `take ${h.target.name} to 0 HP, ${h.target.name} stays at 1 HP, ${d.by} takes the rest, and both become wounded 1 (or 1 more)`}; cast it from ${d.by}'s sheet then, or give the reaction back on the Party reactions row if it wasn't needed.`);
      await afterHarm(combat, id, i, tok, h.target, { hit: h.hit, byHand: true });
      if (harmFor(combat, id, i, h.target, h.hit).repent) await noLonger(combat, id, i, "dmg", h.target.id); }   /* it repented: nothing is to be applied (0.72.0) */
    if (hg === "stopped") return "stopped"; }
  catch (e) { console.error(`${ID} | reactions`, e); await addNote(combat, id, `I couldn't ask the reactions to this damage (${e.message}).`); }
  return null;
}
/** The monster's answer to Glimpse of Redemption: { choice: "repent" | "refuse", by: "rule" | "angel" | "gm", reason }, or "manual", "held",
    "gone". The question sits on the request (`choice`) while it is open: the GM's card shows Repent and Refuse, and when Angel runs the monster a
    "choice" event goes to the thinker with the packet its turn began with. */
/** The turn was taken over, or moved on, with a Glimpse of Redemption used and its damage not done: `afterHarm` never says it, so the card does (0.69.0, Fable's second
    review). A held turn says nothing: it comes back to the same question. */
async function glimpseLeft(combat, id, out, used, ally, choice = null) {
  if (out === "held") return;
  const words = glimpseLeftWords({ by: used.name, reaction: used.reaction, ally: ally.name, resist: used.value, choice, guilt: !!used.guilt });
  await save(combat, id, { note: joinNote(combat, id, words), leftNote: words });   /* a turn played by hand shows no other note */
}
async function glimpseChoice(combat, id, i, tok, ally, used) {
  const had = request(combat, id).log?.[i]?.choices?.[ally.id]; if (had?.choice) return had;
  const done = async (choice, by, reason = null) => { const v = { choice, by, ...(reason ? { reason } : {}) }; await save(combat, id, { choice: null, log: { [i]: { choices: { [ally.id]: v } } } }); return v; };
  if (tok.actor?.traits?.has?.("mindless") || (tok.actor?.system?.traits?.value ?? []).includes("mindless")) return done("refuse", "rule");   /* Player Core 2 pg. 93 */
  const r = request(combat, id), packet = tok.getFlag(ID, "run") && runnable(tok) ? packetFor(combat, id) : null;
  /* the creature its blow lands on, as it knows it: this turn's label, or (a reaction has none of its own) the fight's */
  const label = (r.reaction ? null : Object.entries(r.labels ?? {}).find(([, t]) => t === ally.id)?.[0]) ?? (r.reaction ? turns(combat).labels?.[ally.id] : null) ?? null;
  /* a question left open by a reload of the runner's page is the same question: it isn't asked, or sent to the thinker, a second time (review 5) */
  const open = r.choice?.step === i && r.choice.allyId === ally.id ? r.choice : null;
  if (open && CHOICES.includes(open.answer)) return done(open.answer, open.answeredBy === "angel" ? "angel" : "gm", open.reason ?? null);
  const ev = packet && !open ? eventChange("choice", id, 0) : {}, seq = open ? open.seq : packet ? Number(Object.keys(ev)[0].split(".")[1]) : Date.now(); if (packet && !open) Object.values(ev)[0].choiceSeq = seq;
  if (!open) await saveTurns(combat, { [`requests.${id}.choice`]: whole({ seq, kind: "glimpse-of-redemption", ally: label, allyId: ally.id, allyName: ally.name, by: used.name, words: choiceWords(label), angel: !!packet, step: i }), [`requests.${id}.since`]: clock(), ...ev });
  const start = request(combat, id), t0 = performance.now();
  try { for (;;) {
    await sleep(REACT_POLL);
    const n = request(combat, id), c = n?.choice;
    if (!n || n.state === "manual") { if (n) await save(combat, id, { choice: null }); return "manual"; }
    if (!game.combats.has(combat.id) || combat.round !== start.round || combat.combatant?.id !== (start.reaction ? start.turnOf : start.combatantId)) { await save(combat, id, { choice: null }); return "gone"; }
    if (CHOICES.includes(c?.answer)) return done(c.answer, c.answeredBy === "angel" ? "angel" : "gm", c.reason ?? null);
    if (!c || c.seq !== seq) return done("refuse", "gm");   /* the question was cleared from under it: the rule's default */
    if (n.hold) { await save(combat, id, { choice: null }); return "held"; }
  } } finally { carry(id, "c", t0); }
}
/** The GM's Repent or Refuse on her card: hers to press for any monster, and for Angel's when the thinker doesn't answer. */
export async function chooseFor(combat, requestId, choice) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, requestId); if (!r?.choice || r.choice.answer || !CHOICES.includes(choice)) return;
  await save(combat, requestId, { "choice.answer": choice, "choice.answeredBy": "gm" });
}
/** Weight of Guilt: after a refusal the champion's player picks Enfeebled 2 or Stupefied 2, in a window that says what each does; no answer in time
    is Enfeebled 2. It is no reaction, so it ticks no box. Returns "enfeebled", "stupefied", or "manual", "held", "gone". */
async function guiltPick(combat, id, i, tok, used) {
  const row = { id: `${used.token}:weight-of-guilt`, token: used.token, actor: used.actor, name: used.name, reaction: "Weight of Guilt", slug: "weight-of-guilt", free: true,
    words: guiltWords(enemyName(tok).replace(/^t/, "T"), P(tok, combat)), lines: guiltLines(enemyName(tok).replace(/^t/, "T"), P(tok, combat)), gmWords: guiltWords(tok.name, P(tok, combat)), labels: { react: GUILT.stupefied.name, pass: GUILT.enfeebled.name } };
  const res = await askReactions(combat, id, i, `guilt:${used.ally}`, "harm", tok, [row]); if (typeof res === "string") return res;   /* one question for each refusal (review 4) */
  return res.list[0]?.answer === "done" ? "stupefied" : "enfeebled";
}
/** The refused monster's condition, as a PF2e effect that grants it and runs out at the end of the monster's next turn (counted from its own
    initiative: `untilNextTurnEnds`). PF2e sets an effect's start itself when it is made, so the initiative is written just after. */
const GUILT_CONDITION = { enfeebled: "Compendium.pf2e.conditionitems.Item.MIRkyAjyBeXivMa7", stupefied: "Compendium.pf2e.conditionitems.Item.e1XGnhKNSQIm5IXg" };
async function guiltEffect(combat, tok, kind = "enfeebled") {
  if (!(kind in GUILT_CONDITION)) kind = "enfeebled";
  const order = combat.turns.map(x => x.id), mine = combat.combatants.find(x => tidOf(x) === tok.id), at = order.indexOf(mine?.id), now = order.indexOf(combat.combatant?.id);
  const rounds = untilNextTurnEnds({ ownTurn: at === now, acted: at >= 0 && at < now });
  const src = { type: "effect", name: `Glimpse of Redemption: ${GUILT[kind].name}`, img: kind === "stupefied" ? "systems/pf2e/icons/conditions/stupefied.webp" : "systems/pf2e/icons/conditions/enfeebled.webp", flags: { [ID]: { glimpse: kind } },
    system: { rules: [{ key: "GrantItem", uuid: GUILT_CONDITION[kind], onDeleteActions: { grantee: "restrict" }, alterations: [{ mode: "override", property: "badge-value", value: 2 }] }], duration: { value: rounds, unit: "rounds", expiry: "turn-end", sustained: false }, tokenIcon: { show: true } } };
  const [e] = await tok.actor.createEmbeddedDocuments("Item", [src]);
  if (e && mine?.initiative != null) await e.update({ "system.start": { value: game.time.worldTime, initiative: mine.initiative } });
}

/* ---------- monsters reacting on players' turns (0.21.0) ---------- */
/* Rhea's answers of 2026-11-09 (docs/features/reactions.md): a monster with Angel and Auto ticked takes a Reactive Strike by itself, any other is
   Do it / Skip on her card; every trigger the rule names; a trigger the module isn't sure of always comes to her card. The runner's page watches token
   moves, chat cards, items changing hands and Prone coming off; each offer is its own request (`reaction`), run with the same Strike code as a turn's,
   so a player's Shield Block and Reactive Shield are asked as usual. The reaction comes just after the action shows (the design's first version: a
   player's drag isn't interrupted). A monster reacts once a round; its reaction comes back when its own turn begins. */
const CARD_MS = 15000, stepCards = new Map(), strideCards = new Map(), stepAsks = new Map(), stepsSettling = new Set(), standCards = new Map(), castCards = new Map(), carried = new Map(), queued = new Set(), reactionIds = new Set(), offering = new Set();
let reactionLine = Promise.resolve();
/* A fight's scene (B-6, 0.33.2): Foundry 14 makes a new encounter unlinked (its `scene` null) from the tracker's + and the token HUD's
   combat toggle, so the scene is read from the combatants' tokens when the encounter names none. Every "the fight's scene" in the module
   goes through this. */
export const sceneOf = combat => { if (!combat) return null; if (combat.scene) return combat.scene;
  for (const x of combat.combatants ?? []) { const s = x.sceneId ? game.scenes.get(x.sceneId) : x.token?.parent; if (s) return s; } return null; };
/** The started fight that passes the test, the active one first (0.60.0: a token left in an older started fight on the same scene had its triggers
    offered in that fight, found live testing u-211). */
const startedFight = test => { const all = game.combats.filter(c => c.started && test(c)); return all.find(c => c.active) ?? all[0] ?? null; };
const fightOf = tok => startedFight(c => sceneOf(c)?.id === tok?.parent?.id && c.combatants.some(x => tidOf(x) === tok.id));
const tokenIn = (combat, actor) => combat.combatants.find(c => c.token && ofActor(actor)(c))?.token ?? null;
/** The reaction requests of a fight that aren't finished: [{ id, ...request }]. */
export const openReactions = combat => Object.entries(turns(combat).requests ?? {}).filter(([, r]) => r?.reaction && r.state !== "done").map(([id, r]) => ({ id, ...r }));
/** What a Strike's hit gives beyond its damage that nobody else applies (0.67.0: a ghoul's Paralysis, a wight's Drain Life went unsaid): the names of its
    listed attack effects, less the follow-ups a plan uses (Grab, Knockdown) and the poisons and diseases Angel's Conditions Manager asks the save for. */
function strikeRiders(actor, strike, { all = false } = {}) {   /* all: poisons and diseases too (nobody asks their saves) */
  const items = [...(actor.itemTypes?.action ?? [])], cm = !!cmApi(), out = [];
  for (const e of strike.item?.system?.attackEffects?.value ?? []) {
    if (FOLLOW_UPS[e]) continue;
    const it = items.find(x => (x.slug ?? game.pf2e.system.sluggify(x.name)) === e), traits = it?.system?.traits?.value ?? [];
    if (cm && !all && it && traits.some(t => ["poison", "disease"].includes(t)) && /@Check\[[^\]]*\bdc:\d+/.test(it.system?.description?.value ?? "")) continue;
    out.push(it?.name ?? e.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" "));
  }
  return [...new Set(out)];
}
/** A monster's melee Strikes for reactionStrike, and its longest melee reach. */
function meleeOf(actor) {
  const list = strikesWithIds(actor).filter(({ strike: a }) => !droppedWeapon(actor, a)).map(({ id, strike: a }) => ({ id, name: a.label, ranged: !!a.item?.isRanged, reach: actor.getReach?.({ action: "attack", weapon: a.item }) ?? 5, mod: strikeMods((a.variants ?? []).map(v => v.label))[0] ?? 0, dmg: Object.values(a.item?.system?.damageRolls ?? {}).reduce((n, d) => n + meanDamage(d?.damage), 0) })).filter(s => !s.ranged);
  return { list, reach: Math.max(0, ...list.map(s => s.reach)) };
}
/** A monster's Shield Block on a player's blow (0.48.0; the 2026-11-25 playtest's F9). PF2e's `applyDamage` is wrapped (libWrapper, from main.mjs): on the
    page that applies damage to a monster in a fight, with Angel and Auto ticked, its shield raised and whole, Shield Block among its reactions and its
    reaction unspent this round, a physical blow from an enemy's attack (a weapon, an NPC's attack or a shield, or an item with the attack trait) is blocked
    by itself, as a Reactive Strike is (Rhea, 2026-11-09: Auto takes it at once): PF2e's own shield block (Hardness off, the rest split with the shield),
    its reaction spent, a line in chat. Any other monster's block is the GM's, with the shield button on PF2e's damage card, and a block she asks for there
    spends the reaction too. Rules: Shield Block (Player Core; https://2e.aonprd.com/Actions.aspx?ID=2317). */
/* 0.65.0 (the Darkmoon Vale game, item 9: "The King cast Shield every turn but never blocked"): the Shield spell. PF2e's effect makes the creature's
   `attributes.shield` (raised, Hardness 5 per 2 ranks), but neither grants the Shield Block reaction to a creature without the feat nor ends the spell
   when it blocks. Its text (https://2e.aonprd.com/Spells.aspx?ID=1569): Shield Block with it, against any spell or magical effect too; after the
   block the spell ends and it can't be cast again for 10 minutes (PF2e's Effect: Shield Immunity). */
const SHIELD_SPELLS = ["Compendium.pf2e.spell-effects.Item.Jemq5UknGdMO7b73", "Compendium.pf2e.spell-effects.Item.N1b28wOrZmuSjN9i"], SHIELD_IMMUNE = "Compendium.pf2e.spell-effects.Item.QF6RDlCoTvkVHRo4";
const sourceOf = i => i?._stats?.compendiumSource ?? i?.flags?.core?.sourceId ?? i?.sourceId ?? null;
/** The effect that is a creature's shield now (a spell's: Shield, Glass Shield...), or null for a real shield or none. */
export const spellShieldOf = actor => { const id = actor?.attributes?.shield?.itemId, it = id ? actor.items?.get?.(id) : null; return it?.type === "effect" ? it : null; };
const shieldLocked = (actor, spell) => (spell?.slug ?? "") === "shield" && (actor?.itemTypes?.effect ?? []).some(e => sourceOf(e) === SHIELD_IMMUNE);
/** After a Shield spell's block: the spell ends and Shield Immunity goes on (10 minutes). */
const shieldEnding = new Set();
async function endSpellShield(actor, effect) {
  if (!effect || !SHIELD_SPELLS.includes(sourceOf(effect)) || shieldEnding.has(effect.uuid)) return;
  shieldEnding.add(effect.uuid); if (shieldEnding.size > 50) shieldEnding.clear();
  const ended = await effect.delete().then(() => true).catch(e => { console.warn(`${ID} | shield end`, e); return false; });
  if (!ended) return;   /* another page ended it first, and adds the immunity */
  /* the live test: Angel's Conditions Manager (its after-effects setting) adds Shield Immunity itself when the spell's effect ends, so two landed; with
     it on, the module waits and adds the immunity only if none came */
  const cm = game.modules.get("angel-conditions-manager"), cmAfter = !!cm?.active && (() => { try { return game.settings.get("angel-conditions-manager", "afterEffects") !== false; } catch { return false; } })();
  if (cmAfter) await new Promise(r => setTimeout(r, 2500));
  /* the live recheck: an unlinked token's actor is made anew when its items change, so the one held from before the wait doesn't see what came since */
  const live = (actor.uuid ? fromUuidSync(actor.uuid) : null) ?? actor.token?.actor ?? actor;
  const src = await fromUuid(SHIELD_IMMUNE).catch(() => null); if (src && !(live.itemTypes?.effect ?? []).some(e => sourceOf(e) === SHIELD_IMMUNE)) await live.createEmbeddedDocuments("Item", [src.toObject()]).catch(e => console.warn(`${ID} | shield immunity`, e));
}
const PHYSICAL = ["bludgeoning", "piercing", "slashing"], blocking = new Map();   /* review 2: counted at once, before the flag's write lands, so two blows back to back don't share one reaction */
export function monsterBlock(actor, args = {}) {
  if (!game.user.isGM || !actor?.isOfType?.("npc")) return false;
  const tok = args.token?.document ?? args.token ?? null; if (!tok?.id) return false;
  const combat = fightOf(tok); if (!combat) return false;
  const t0 = turns(combat), key = `${combat.id}|${tok.id}`; if (!reactionLeft(combat, tok, "block") || t0.rx?.[tok.id]) return false;
  const item = args.item ?? null, by = item?.actor ?? null, spellShield = spellShieldOf(actor), enemy = !by || (typeof by.isEnemyOf === "function" ? by.isEnemyOf(actor) : by.alliance !== actor.alliance);
  const attack = !!item && (item.isOfType?.("weapon", "melee", "shield") || (item.system?.traits?.value ?? []).includes("attack")) && enemy;
  const types = (args.damage?.instances ?? []).map(x => x.type), physical = types.some(t => PHYSICAL.includes(t));
  /* 0.65.0: a Shield spell blocks any spell or magical effect too, physical or not */
  const magic = !!spellShield && isMagical(item) && enemy;
  if (!((attack && physical) || magic)) return false;
  const spend = why => { const rec = spentReaction(combat, tok, "block", { block: why }), n = blocking.get(key) ?? 0; blocking.set(key, n + 1);
    return saveTurns(combat, { [`reacted.${tok.id}`]: rec }).catch(e => console.warn(`${ID} | shield block`, e)).finally(() => { const k = (blocking.get(key) ?? 1) - 1; k > 0 ? blocking.set(key, k) : blocking.delete(key); }); };
  if (args.shieldBlockRequest) { spend("gm"); return false; }   /* her own press on the card: the reaction is spent */
  const sh = actor.attributes?.shield; if (!sh?.raised || sh.broken || sh.destroyed) return false;
  /* 0.65.0 (item 9): any monster Angel runs blocks, Auto ticked or not: the blow is being applied now, so there is no moment to offer it to the GM */
  if (!tok.getFlag(ID, "run") || cantAct(actor) || isDown(actor)) return false;
  if (!reactionsFor(actor).some(x => x.slug === "shield-block")) return false;
  spend("auto");
  if (spellShield) blockEnds.set(actor.uuid, spellShield);
  ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), content: `<p>${esc(pro(`${tok.name} blocks with {their} shield (Shield Block).`, P(tok, combat)))}</p>` }).catch(e => console.warn(`${ID} | shield block`, e));
  return true;
}
/** libWrapper's WRAPPER for `applyDamage` (main.mjs): adds the shield block when `monsterBlock` says so; anything wrong leaves the call as it came. */
const blockEnds = new Map();
export function applyDamageWrap(wrapped, args = {}, ...rest) {
  if (this?.uuid && [...(args.rollOptions ?? [])].includes("item:trait:death") && !(this.attributes?.immunities ?? []).some(x => x.type === "death-effects")) slain.set(this.uuid, clock());   /* 0.75.0: `beforeFallen` */
  let a = args; try { if (monsterBlock(this, args)) a = { ...args, shieldBlockRequest: true }; } catch (e) { console.warn(`${ID} | shield block`, e); }
  /* review 9: the GM's press ends the spell only when PF2e can block with it (raised and whole, as its own block needs) */
  const sh0 = this?.attributes?.shield, canBlock = !!sh0?.raised && !sh0.broken && !sh0.destroyed;
  const out = wrapped(a, ...rest), fx = blockEnds.get(this?.uuid);
  /* 0.65.0: a Shield spell that blocked ends once the damage is in (the GM's own press on the card's shield button too) */
  const gmFx = !fx && args.shieldBlockRequest && canBlock && game.user.isGM ? spellShieldOf(this) : null;
  if (fx || gmFx) { blockEnds.delete(this?.uuid); Promise.resolve(out).then(() => endSpellShield(this, fx ?? gmFx)).catch(e => console.warn(`${ID} | shield end`, e)); }
  return out;
}
/** Has it a reaction left this round (0.67.0), for a "strike" or a "block"? `reacted` counts both; some creatures have extra ones for one or the other
    (a marilith's 5 for Reactive Strike, a champion's for either). */
const usedReactions = (combat, tok) => { const r = turns(combat).reacted?.[tok.id], now = blocking.get(`${combat.id}|${tok.id}`) ?? 0;
  const u = !r ? {} : r.strike || r.blocks ? { strike: r.strike ?? 0, block: r.blocks ?? 0 } : r.block ? { block: 1 } : { strike: 1 }; return now ? { ...u, block: (u.block ?? 0) + now } : u; };
const extrasOf = actor => ["action", "feat"].flatMap(k => actor?.itemTypes?.[k] ?? []).map(i => extraReactions(i.system?.description?.value));
const reactionLeft = (combat, tok, kind) => reactionFree(usedReactions(combat, tok), extrasOf(tok.actor), kind);
/** The record of one more reaction used this round. more: { block: why } or { request }; struck: the creature a Strike was at, in which turn, with what
    ({ by, on, item }), added to those before it. */
const spentReaction = (combat, tok, kind, more, struck = null) => { const u = usedReactions(combat, tok), was = turns(combat).reacted?.[tok.id]?.struck ?? [];
  return whole({ round: combat.round, strike: (u.strike ?? 0) + (kind === "strike" ? 1 : 0), blocks: (u.block ?? 0) + (kind === "block" ? 1 : 0), struck: struck ? [...was, struck] : was, ...more }); };
/** Is this item its Reactive Strike, under its own name or as "As Reactive Strike, but ..." (0.67.0)? */
const isReactive = i => i.system?.actionType?.value === "reaction" && (MONSTER_REACTIONS.includes(i.slug ?? game.pf2e.system.sluggify(i.name)) || strikeKin(i.system?.description?.value));
/** What limits its Reactive Strike (0.67.0), from its own item: wording.mjs's reactiveLimit. */
function reactiveOf(actor) {
  const it = ["action", "feat"].flatMap(k => actor.itemTypes?.[k] ?? []).find(isReactive); if (!it) return {};
  return reactiveLimit(it.name, it.system?.description?.value);
}
/** Could this monster use a reaction now (its trigger aside)? kind: as in `reactionLeft`; open: the tokens with an offer waiting. */
function ableReactor(combat, t, kind = "other", open = new Set(openReactions(combat).map(r => r.tokenId))) {
  const a = t?.actor;
  if (!t || t.hidden || !a?.isOfType?.("npc") || t.getFlag(ID, "escaped") || stoodDown(t) || isBelow(t) || isDown(a)) return false;   /* a GM-hidden monster stays hidden (review finding 6) */   /* one that has yielded takes no reactions (0.29.0, design review 3) */
  if (cantReact(a)) return false;
  return reactionLeft(combat, t, kind) && !turns(combat).rx?.[t.id] && !open.has(t.id) && !offering.has(t.id);   /* `rx`: a party-side creature's reaction box (0.27.0, review 12) */   /* `offering`: two triggers in the same moment make one offer (review finding 3) */
}
/** How a monster perceives a creature that sets off a reaction: "observed" or "concealed", or null when it doesn't. As its turns work it out (sight, light,
    its senses, then Visioner's record): Visioner alone answers "observed" for a pair with no record (review finding 5). Off the fight map the runner
    can't tell, so Visioner's record is all there is. */
function reactorSees(combat, t, by) {
  let state = null;
  if (!seesFloor(t, by)) return null;   /* on another floor: someone in the room under it is no trigger (0.68.2) */
  if (onFightScene(combat) && t.object && by.object) { try { state = sense(combat, t, turns(combat).memory?.[t.id] ?? {}).find(o => o.id === by.id)?.state ?? "unnoticed"; } catch (e) { console.warn(`${ID} | reaction sight`, e); } }
  if (state == null) { if (!perceivesNow(t, by) || (levelOf(t) && onFightScene(combat) && wallHit("sight", t.getCenterPoint(), by.getCenterPoint(), levelOf(t)))) return null; try { state = visionerApi()?.getVisibility(t.id, by.id) ?? "observed"; } catch { state = "observed"; } }
  return ["observed", "concealed"].includes(state) ? state : null;
}
/** The monsters that could react to this creature now: NPCs in the fight that are its enemies, able to act and attack, with Reactive Strike, perceiving
    it, their reaction unspent and no offer open. [{ c, t, a, melee }] */
function monsterReactors(combat, by, { concentrate = false } = {}) {
  const open = new Set(openReactions(combat).map(r => r.tokenId)), out = [];
  /* a monster the module is running right now: the party's side was already asked in its own reaction pass (0.33.1, review: a party-side NPC was
     offered the same trigger twice) */
  const cr = currentRequest(combat), modulesTurn = !!by.getFlag?.(ID, "run") && cr?.tokenId === by.id && (running.has(cr.id) || cr.state === "running");   /* only while the module is acting (review of 0.33.1) */
  for (const c of combat.combatants) {
    const t = c.token, a = t?.actor;
    if (modulesTurn && a && onParty(a)) continue;
    if (c.defeated || !ableReactor(combat, t, "strike", open) || t.id === by.id || !a.isEnemyOf?.(by.actor) || cantAttack(a)) continue;
    if (!["action", "feat"].flatMap(k => a.itemTypes?.[k] ?? []).some(isReactive)) continue;
    const state = reactorSees(combat, t, by); if (!state) continue;
    /* 0.67.0: "Reactive Strike (Jaws Only)" reacts with its jaws, at their reach; a condition in its text makes the offer not certain */
    const limit = reactiveOf(a); if (concentrate && !limit.concentrate) continue;
    const all = meleeOf(a), keep = limitStrikes(all.list, limit.only ?? []), melee = keep.matched ? { list: keep.strikes, reach: Math.max(0, ...keep.strikes.map(s => s.reach)) } : all; if (!melee.list.length) continue;
    const each = ["action", "feat"].flatMap(k => a.itemTypes?.[k] ?? []).map(i => oneEach(i.system?.description?.value)).find(Boolean) ?? null;
    const heads = usedReactions(combat, t).strike && extrasOf(a).some(e => e?.heads) ? "one extra reaction for each head beyond the first: count the heads it has left" : null;
    const unsure = [limit.unsure, heads, keep.matched ? null : `only with ${listWords(limit.only)}`].filter(Boolean).join(" ") || null;
    out.push({ c, t, a, melee, state, unsure, each, says: limit.says ?? null });
  }
  return out;
}
/** Offer one monster's Reactive Strike at a creature: a request of its own. from: { at: [x, y], elev } where the creature was (a move), or null for
    where it is. Sure and Angel and Auto ticked: it runs at once (waiting out the game's pause); otherwise it waits for Do it or Skip on the card. */
async function offerReaction(combat, m, by, trig, from = null) {
  /* 0.67.0: with extra reactions it can strike again in the same turn, but never twice at one action; a Stride dragged in pieces looks like several */
  const struck = turns(combat).reacted?.[m.t.id]?.struck ?? [];
  if (struck.some(x => x.by === by.id && x.on === `${combat.round}.${combat.turn}`)) trig = { ...trig, sure: false, why: [trig.why, `Already reacted to ${by.name} this turn: only if this is another action.`].filter(Boolean).join(" ") };
  if (m.unsure) trig = { ...trig, sure: false, why: [trig.why, `The reaction's own text: "${m.unsure}"`].filter(Boolean).join(" ") };
  const scene = sceneOf(combat), me = placeOf(m.t, scene), there = from ? { pos: from.at, span: sizeOf(by) } : placeOf(by, scene);
  const dist = Math.min(...[me, ...partsOf(m.t).map(x => placeOf(x, scene))].map(p => distanceBetween({ x: there.pos[0], y: there.pos[1], size: there.span, elev: from?.elev ?? elevUp(by) }, { x: p.pos[0], y: p.pos[1], size: p.span, elev: elevUp(m.t) }, { reach: m.melee.reach })));   /* a troop reaches from any of its tokens (0.67.1) */
  /* "a different head for each reaction" (a chimera): one it hasn't used this round first; none left makes the offer not certain */
  const fresh = m.each && struck.length ? m.melee.list.filter(s => !struck.some(x => x.item === s.id)) : m.melee.list;
  const pick = reactionStrike(fresh, dist) ?? reactionStrike(m.melee.list, dist); if (!pick) return null;
  if (m.each && struck.some(x => x.item === pick.id) && m.melee.list.length > 1) trig = { ...trig, sure: false, why: [trig.why, `Each reaction needs a different ${m.each}, and ${pick.name} has been used.`].filter(Boolean).join(" ") };
  const state = m.state ?? "observed";
  const id = foundry.utils.randomID(8), auto = !!trig.sure && !!m.t.getFlag(ID, "run") && !!m.t.getFlag(ID, "auto");
  const step = { do: "strike", item: pick.id, itemName: pick.name, target: "T", targetName: by.name, variant: ownTurnAttacks(combat, m.t), flat: flatDC(state) };   /* a reaction takes the multiple attack penalty only on its own turn (0.59.0, EB-47) */
  reactionIds.add(id);
  await saveTurns(combat, { [`requests.${id}`]: { state: "ready", reaction: whole({ by: by.id, gate: trig.gate, sure: !!trig.sure, kind: trig.kind ?? "", why: trig.why ?? null, strike: pick.name, auto }), combatantId: m.c.id, tokenId: m.t.id, turnOf: combat.combatant?.id ?? null, round: combat.round, turn: combat.turn, at: Date.now(), since: clock(), log: {}, labels: { T: by.id }, steps: [step], pos: 0, tries: 0, note: m.says ? `Its Reactive Strike's text also says: "${m.says}"` : null } });
  if (auto) autoReaction(combat, id, by);
  return id;
}
/** A sure offer to a monster with Angel and Auto ticked: it strikes by itself once the move shows, waiting out the game's pause. */
function autoReaction(combat, id, by) {
  (async () => {
    const moving = by.object?.movementAnimationPromise; if (moving) await Promise.race([moving, sleep(5000)]).catch(() => {});   /* let the move be seen first */
    while (game.paused) { await sleep(300); if (request(combat, id)?.state !== "ready") return; }   /* the game's pause pauses Auto (Rhea, 2026-11-08) */
    if (request(combat, id)?.state === "ready") await doReaction(combat, id);
  })().catch(e => console.error(`${ID} | reaction`, e));
}
/** Offer every monster that the trigger reaches. route: the squares of a move (reach is tested for each square left), or null. Returns the
    ids of the offers made. */
async function offerAll(combat, by, trig, route = null, elev = null, elevs = null, asked = null) {   /* elevs: the height at each square of route (0.61.0, EB-47) */
  const made = [];
  if (!trig?.gate || !isRunner() || !combat?.started || !by?.actor || isDown(by.actor) || (by.hidden && !by.actor.hasPlayerOwner)) return made;   /* a body dragged past a monster triggers nothing */
  const scene = sceneOf(combat), here = placeOf(by, scene);
  for (const m of monsterReactors(combat, by, { concentrate: trig.gate === "concentrate" })) {
    if (trig.cast === "concentrate" && reactiveOf(m.a).concentrate) continue;   /* asked already at this spell's cast card */
    const spots = [m.t, ...partsOf(m.t)].map(x => placeOf(x, scene)); let from = null;   /* a troop reaches from any of its tokens (0.67.1) */
    if (route) { const g = routeGates(route, { size: sizeOf(by), elev: elev ?? elevUp(by), elevs }, spots.map(p => ({ id: m.t.id, pos: p.pos, span: p.span, elev: elevUp(m.t), reach: m.melee.reach })))[0]; if (!g) continue; from = { at: route[g.k], elev: elevs?.[g.k] ?? elev ?? elevUp(by) }; }
    else if (spots.every(p => distanceBetween({ x: here.pos[0], y: here.pos[1], size: here.span, elev: elevUp(by) }, { x: p.pos[0], y: p.pos[1], size: p.span, elev: elevUp(m.t) }, { reach: m.melee.reach }) > m.melee.reach)) continue;
    if (offering.has(m.t.id) || openReactions(combat).some(r => r.tokenId === m.t.id)) continue;   /* asked meanwhile by a second hook for the same action (an Interact card and its item update) while this loop awaited an earlier monster (0.39.10) */
    if (asked) { if (asked.has(m.t.id)) continue; asked.add(m.t.id); }   /* once a walk, though it comes in parts and the first offer was skipped or answered (0.68.2) */
    offering.add(m.t.id);
    try { const id = await offerReaction(combat, m, by, trig, from); if (id) made.push(id); } catch (e) { console.error(`${ID} | reaction offer`, e); } finally { offering.delete(m.t.id); }
  }
  return made;
}
/** Do it on a monster's reaction (or its own start, with Auto): the runner makes the Strike. From another GM's browser it asks the runner. */
export async function doReaction(combat, id) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  if (!isRunner()) { const why = runnerProblem(); if (why) throw new Error(why); return save(combat, id, { go: true }); }
  if (running.has(id) || queued.has(id)) return;
  if (stepsSettling.has(id)) { for (let t = 0; t < 50 && stepsSettling.has(id); t++) await sleep(100); if (request(combat, id)?.state !== "ready") return; }   /* a player's Steps answer being written wins (0.34.0, review 1) */
  /* one roller at a time: a reaction waits (since 0.53.0 each run has its own card box, EB-33, so one that runs anyway no longer breaks the turn's waits) for whatever is running (a turn's
     action, another reaction) and reactions go in the order they were asked (review finding 1) */
  queued.add(id);
  const mine = reactionLine = reactionLine.catch(() => {}).then(async () => {
    for (let t = 0; t < 600 && running.size; t++) await sleep(200);
    /* 0.54.0 (EB-6): still busy after 2 minutes (a step waiting on a person): the reaction never runs on top of it. The offer stays for Do it. */
    if (running.size) { queued.delete(id); return save(combat, id, { go: false, note: joinNote(combat, id, "Something else was still being carried out after 2 minutes, so this waited. Press Do it again once it's done.") }); }
    queued.delete(id); running.add(id); try { await runReaction(combat, id); } finally { running.delete(id); stopAiming(); followTurn(combat).catch(e => console.warn(`${ID} | floor`, e)); }
  });
  try { await mine; } finally { queued.delete(id); }
}
/* ---------- a monster's own reactions with nothing to choose (0.75.0; the coordinator's pick for Rhea, 2026-12-24, hers to overrule) ----------
   A burglar's Nimble Dodge and a boar's Ferocity were names in the GM's list, and at the table nobody used them. A monster Angel runs takes these by
   itself, Auto ticked or not, as its Shield Block (0.65.0): the attack or the damage is happening now, so there is no moment to offer it. trigger.mjs
   reads which ones they are; any other stays in the list with its trigger. */
/** The reactions of a creature trigger.mjs understands whole: [{ name, when, does, ... }]. */
const ownReactions = actor => { try { return !actor?.isOfType?.("npc") || reactsLikeParty(actor) ? [] : actionItems(actor).filter(i => i.actionType === "reaction").map(i => ({ name: i.name, ...readReaction(readable(i.description)) })).filter(x => x.sure); } catch (e) { console.warn(`${ID} | own reactions`, e); return []; } };   /* one on the party's side is asked with the party's */
/** The record of a reaction a monster took by itself: done, with its words, on the card until the turn moves on and in the History. */
const tookRequest = (combat, c, by, name, note, more = {}) => ({ state: "done", reaction: whole({ by: by?.id ?? null, gate: "own", sure: true, kind: "", took: name, strike: null, ...more }), combatantId: c.id, tokenId: tidOf(c), turnOf: combat.combatant?.id ?? null, round: combat.round, turn: combat.turn, at: Date.now(), since: clock(), log: {}, labels: {}, steps: [], pos: 0, tries: 0, note });
/** Its one reaction goes on this now: what was offered it and still waits lapses, in the same write. */
const lapse = (combat, tokenId) => Object.fromEntries(openReactions(combat).filter(r => r.tokenId === tokenId && r.state === "ready" && !running.has(r.id)).flatMap(r => [[`requests.${r.id}.state`, "done"], [`requests.${r.id}.lapsed`, true], [`requests.${r.id}.go`, false]]));
/* the last dodge against each attacker: a hero point's second roll is the same attack, so the raised AC holds for it and costs nothing more */
const dodges = new Map();
/** An attack roll at a monster with a reaction that raises its AC against it (Nimble Dodge and its kin). It never waits to see whether the roll would hit:
    the trigger is being targeted (Retract Body's is being hit). by: the attacker's token; ranged, spell: of the attack. */
async function dodgeAttack(combat, by, message, how = {}) {
  let id = null; try { id = fromUuidSync(message.flags?.pf2e?.context?.target?.token)?.id ?? null; } catch { /* no token to dodge */ } if (!id) return;
  /* two attacks at once: one reaction, so the second waits for the first's record and finds it spent (`offering` is not asked here: it would lose the attack) */
  const mine = (dodging.get(id) ?? Promise.resolve()).catch(() => {}).then(() => dodgeOne(combat, by, message, how)); dodging.set(id, mine);
  try { return await mine; } finally { if (dodging.get(id) === mine) dodging.delete(id); }
}
const dodging = new Map();
async function dodgeOne(combat, by, message, { ranged = false, spell = false } = {}) {
  const ctx = message.flags?.pf2e?.context ?? {}, uuid = ctx.target?.token; if (ctx.type !== "attack-roll" || typeof uuid !== "string") return;
  let t = null; try { t = fromUuidSync(uuid); } catch { return; } if (t?.parent?.id !== sceneOf(combat)?.id) return;
  const c = combat.combatants.find(x => tidOf(x) === t.id), a = t.actor; if (!c || c.defeated || !t.getFlag?.(ID, "run") || t.id === by.id) return;
  if (Object.entries(turns(combat).requests ?? {}).some(([id, r]) => r?.tokenId === by.id && running.has(id))) return;   /* an attack the module is rolling itself: its own steps know nothing of this */
  const check = message.rolls?.[0], dc = Number(ctx.dc?.value ?? a?.armorClass?.value); if (!check || !Number.isFinite(dc)) return;
  const degree = ({ criticalFailure: 0, failure: 1, success: 2, criticalSuccess: 3 })[ctx.outcome] ?? null, natural = check.dice?.[0]?.total; let paid = null;
  /* the same attack rolled again: PF2e takes the first card away. A later attack with the same weapon, rolled again, leaves the dodged one's card standing */
  const item = ctx.origin?.item ?? message.flags?.pf2e?.origin?.uuid ?? null, was = dodges.get(by.id), again = !!was && was.t === t.id && was.item === item && clock() - was.at < 120000 && !!ctx.isReroll && !game.messages.get(was.message);
  let read = again ? was.read : null;
  if (!read && !was && ctx.isReroll) { const [k, r] = Object.entries(turns(combat).requests ?? {}).find(([, x]) => x?.reaction?.took && x.reaction.gate === "own" && x.tokenId === t.id && x.reaction.by === by.id && x.round === combat.round && x.turn === combat.turn && x.reaction.item === item && x.reaction.card && !game.messages.get(x.reaction.card)) ?? []; read = r ? ownReactions(a).find(x => x.does === "ac" && x.name === r.reaction.took) ?? null : null; if (read) paid = k; }   /* the page reloaded between the two rolls */
  if (!read) {
    if (!ableReactor(combat, t, "other", new Set())) return;   /* an offer still waiting on the GM's card hasn't spent its reaction */
    const seen = !!reactorSees(combat, t, by), dist = feetBetween(t, by, sceneOf(combat));
    read = ownReactions(a).find(x => x.does === "ac" && targetedBy(x, { ranged, spell, seen, dist, hit: (degree ?? degreeAgainst(check.total, natural, dc)) >= 2 })); if (!read) return;
  }
  const add = read.status ? read.n : acAdds(read.n, Math.max(circNow(a), coverInDc(ctx.options))), d = dodged({ total: check.total, natural, dc, add, degree }, degreeAgainst);
  dodges.set(by.id, { t: t.id, read, message: message.id, item, at: clock(), request: paid ?? (again ? was.request : null) }); if (dodges.size > 200) dodges.clear();
  let unseen = []; try { unseen = unseenFrom(t); } catch (e) { console.warn(`${ID} | dodge`, e); }
  const words = dodgeWords(unseen.length ? "The creature" : enemyName(t), read.name, d), gmWords = dodgeWords(t.name, read.name, d), line = { shows: true, to: by.uuid }, more = dodgeAfter(read, d.now).map(w => plainText(w, localize, { level: a.level })), low = add ? `AC ${dc + add} against this attack, not ${dc}` : `AC ${dc} all the same: its cover or shield gave as much already`;
  if (paid || again) { await sayToAll(t, `${words} (The same attack, rolled again.)`, line); return addNote(combat, paid ?? was.request, `Rolled again: ${check.total} against ${dc + add}. ${gmWords}`); }
  const id = foundry.utils.randomID(8); dodges.get(by.id).request = id;
  await saveTurns(combat, { ...lapse(combat, t.id), [`reacted.${t.id}`]: spentReaction(combat, t, "strike", { request: id }), [`requests.${id}`]: tookRequest(combat, c, by, read.name, [`${low}. ${gmWords}`, d.was !== d.now ? "PF2e's card still shows the first result: go by this one." : "", more.length ? `Yours to do: ${more.join(" ")}` : ""].filter(Boolean).join(" "), { card: message.id, item }) });
  await sayToAll(t, words, line);
}
/* Ferocity: seen on the page that applies the damage, before it is written, so nobody ever reads 0 HP. `slain`: creatures a death effect is hitting now
   (PF2e: slain at once at 0 HP, so nothing keeps them up); `stayed`: used a moment ago, before the runner's record of it has arrived. */
const slain = new Map(), stayed = new Map();
export function beforeFallen(actor, change, options = {}) {
  if (!game.user.isGM || !actor?.isOfType?.("npc") || !(Number(actor.hitPoints?.value) > 0)) return;
  if (!isRunner() && runnerProblem()) return;   /* the runner is away: nobody would spend the reaction, raise Wounded or say why it still stands */
  const path = "system.attributes.hp.value", now = foundry.utils.getProperty(change, path) ?? change?.[path]; if (now !== 0) return;
  const max = Number(actor.hitPoints?.max) || 0, dealt = Number(options?.damageTaken); if (!Number.isFinite(dealt)) return;   /* a GM who types 0 means 0: only PF2e's damage counts */
  if (options.finePowder || (max && dealt >= max * 2) || clock() - (slain.get(actor.uuid) ?? 0) < 5000) return;   /* dead outright: disintegrated, massive damage, a death effect */
  const combat = startedFight(c => c.combatants.some(ofActor(actor))), c = combat?.combatants.find(ofActor(actor)), t = c?.token; if (!t?.getFlag(ID, "run") || c.defeated || clock() - (stayed.get(actor.uuid) ?? 0) < 5000 || !ableReactor(combat, t, "other", new Set())) return;   /* an offer still waiting on the GM's card hasn't spent its reaction */
  const read = ownReactions(actor).find(x => x.does === "stay1"); if (!read || (Number(actor.getCondition?.("wounded")?.value) || 0) >= read.upTo) return;
  stayed.set(actor.uuid, clock());
  if (path in change) change[path] = 1; else foundry.utils.setProperty(change, path, 1);
  foundry.utils.setProperty(change, `flags.${ID}.stay1`, { name: read.name, at: clock() });
}
/** The runner's `updateActor` after it: the reaction spent, Wounded up by 1, and the words. */
export async function onStayedUp(actor, change) {
  const f = foundry.utils.getProperty(change ?? {}, `flags.${ID}.stay1`); if (!isRunner() || !f?.at) return;
  const combat = startedFight(c => c.combatants.some(ofActor(actor))), c = combat?.combatants.find(ofActor(actor)), t = c?.token; if (!t) return;
  const id = foundry.utils.randomID(8), before = Number(actor.getCondition?.("wounded")?.value) || 0;
  await saveTurns(combat, { ...lapse(combat, t.id), [`reacted.${t.id}`]: spentReaction(combat, t, "strike", { request: id }), [`requests.${id}`]: tookRequest(combat, c, null, f.name, `The damage would have taken ${pro("{them}", P(t, combat))} to 0 HP: ${pro("{they} {stays|stay}", P(t, combat))} at 1 HP and ${pro("{is|are}", P(t, combat))} Wounded ${before + 1}. If it was a death effect, ${pro("{they} {is|are}", P(t, combat))} dead all the same.`) }).catch(e => console.warn(`${ID} | stays up`, e));   /* kept on this page if Foundry refused it: it is up at 1 HP all the same, so Wounded and the words still follow */
  await actor.increaseCondition("wounded").catch(async e => { console.warn(`${ID} | stays up`, e); await addNote(combat, id, `I couldn't raise ${pro("{their}", P(t, combat))} Wounded value: make it ${before + 1}.`); });
  await sayToAll(t, `${enemyName(t)} refuses to fall (${f.name}).`, { shows: true });
}
/** Goblin Scuttle: an ally of the right kind ended a move beside it. Where to Step is a choice, so it is only offered, and only with an enemy it perceives
    within 10 feet: a pack crossing a room makes no offers. Do it spends the reaction and she makes the Step. */
async function offerSteps(combat, mover) {
  const scene = sceneOf(combat), change = {}, asked = [];
  for (const c of combat.combatants) { const t = c.token, a = t?.actor;
    if (!t || t.id === mover.id || c.defeated || !t.getFlag?.(ID, "run") || !ableReactor(combat, t) || ["immobilized", "grabbed", "restrained", "prone"].some(k => a.hasCondition?.(k))) continue;
    const read = ownReactions(a).find(x => x.when === "moveEnds" && x.does === "step"); if (!read) continue;
    if ((read.side === "ally" && !a.isAllyOf?.(mover.actor)) || (read.side === "foe" && !a.isEnemyOf?.(mover.actor)) || (read.trait && ![...(mover.actor?.traits ?? [])].includes(read.trait)) || feetBetween(t, mover, scene) > 5 || !perceivesNow(t, mover)) continue;
    if (!combat.combatants.some(x => x.token && !x.defeated && !x.token.hidden && x.token.actor?.isEnemyOf?.(a) && !isDown(x.token.actor) && feetBetween(t, x.token, scene) <= 10 && perceivesNow(t, x.token))) continue;
    change[`requests.${foundry.utils.randomID(8)}`] = { ...tookRequest(combat, c, mover, null, null), state: "ready", reaction: whole({ by: mover.id, gate: "own", sure: false, kind: "", byHand: read.name, strike: null, auto: false }) }; asked.push(t.id); offering.add(t.id); }   /* `offering`: two moves ending together make one offer */
  try { if (asked.length) await saveTurns(combat, change); } finally { for (const id of asked) offering.delete(id); }
}
/** A turn's action waits while a monster's reaction is mid-Strike or queued (at most a minute). */
const waitingClear = new Set();
const REACTION_BUSY = "A reaction is still being rolled, so this step didn't start (Auto waits too): press Do it again once it has finished.";
/** Wait (up to a minute) until no other reaction runs or waits in line. True when clear; false when one still runs (0.60.0, EB-47: the step then
    doesn't start on top of it). */
async function reactionsClear(butId) { const busyNow = () => [...running].some(x => x !== butId && reactionIds.has(x)) || queued.size > 0;
  for (let t = 0; t < 300 && busyNow(); t++) await sleep(200); return !busyNow(); }
/** Skip: the offer ends and the monster keeps its reaction. */
export async function skipReaction(combat, id) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const r = request(combat, id); if (!r?.reaction || r.state !== "ready" || running.has(id)) return;
  await save(combat, id, { state: "done", go: false, skipped: true });
}
/** A reaction that never happened after all (nothing rolled): the monster keeps it, and a party member's box the module ticked for it is cleared too.
    A box the player or GM ticked, or one for another reaction, stays (0.54.0, EB-5). */
async function unspend(combat, tok, rxName) {
  const was = turns(combat).reacted?.[tok.id]; await saveTurns(combat, { [`reacted.${tok.id}`]: (was?.strike ?? 1) + (was?.blocks ?? 0) > 1 ? whole({ ...was, strike: Math.max(0, was.strike - 1), struck: (was.struck ?? []).slice(0, -1) }) : null });   /* 0.67.0: only this one comes back */
  const u = reactionUsed(combat, tok.id); if (u && u.by === "module" && u.reaction === rxName) await writeUsed(combat, tok.id, null);
}
async function runReaction(combat, id) {
  const r = request(combat, id); if (!r?.reaction || r.state !== "ready") return;
  const tok = sceneOf(combat).tokens.get(r.tokenId), target = sceneOf(combat).tokens.get(r.reaction.by), end = note => save(combat, id, { state: "done", go: false, note: joinNote(combat, id, note) });
  if (tok && r.reaction.byHand) {   /* 0.75.0: a Step she makes; the reaction is spent */
    const cant = cantReact(tok.actor); if (cant || !reactionLeft(combat, tok, "other")) return end(cant ? pro(cant, P(tok, combat)) : `${tok.name} has already used {their} reaction this round.`);
    await saveTurns(combat, { [`reacted.${tok.id}`]: spentReaction(combat, tok, "strike", { request: id }) }); return end(`Move ${tok.name} one square: that is the Step. {Their} reaction is spent.`); }
  if (!tok || !target) return end("One of them is gone.");
  if (!reactionLeft(combat, tok, r.reaction.falling ? "other" : "strike") || turns(combat).rx?.[tok.id]) return end(`${tok.name} has already used {their} reaction this round.`);   /* `rx`: a party-side creature's box ticked since the offer (0.60.0, EB-47) */
  const falling = r.reaction.falling ?? null, rxName = falling ?? "Reactive Strike";   /* 0.52.0: a Strike as it falls is made at 0 HP, before it is destroyed */
  if (falling ? fallingCant(tok.actor) : isDown(tok.actor) || cantAct(tok.actor) || cantAttack(tok.actor) || ["stunned", "confused"].some(k => tok.actor.hasCondition?.(k))) return end(`${tok.name} can't react now.`);   /* stunned or confused since the offer too, as monsterReactors asks (0.60.0, EB-47) */
  if (!await ensureScene(combat, tok)) return save(combat, id, { go: false, note: cantOpen() });
  if (levelOf(tok) && request(combat, id)?.state !== "ready") return;   /* the offer lapsed while another floor was in view (0.68.2) */
  await saveTurns(combat, { [`requests.${id}.state`]: "running", [`requests.${id}.go`]: false, [`requests.${id}.since`]: clock(), [`reacted.${tok.id}`]: spentReaction(combat, tok, "strike", { request: id }, { by: r.reaction.by, on: `${combat.round}.${combat.turn}`, item: r.steps?.[0]?.item ?? null }) });
  if (tok.actor?.alliance === "party" && reactsLikeParty(tok.actor)) await markUsed(combat, tok.id, rxName);   /* its box on the Party reactions block shows it too */
  /* Moment I (0.39.0): Miraculous Intervention, before anything else is asked; disrupted, the reaction is spent and nothing is rolled */
  let mi = null; try { mi = await interveneGate(combat, id, tok); } catch (e) { console.error(`${ID} | reactions`, e); await addNote(combat, id, `I couldn't ask the reactions to ${tok.name}'s ${rxName} beginning (${e.message}); it went ahead.`); }
  if (mi === "manual") return;
  if (mi === "gone") { await unspend(combat, tok, rxName); return end("The turn moved on while reactions to it were being asked."); }
  if (mi === "disrupted") return end(`${tok.name}'s ${rxName} was disrupted: {their} reaction is spent and nothing was rolled.`);
  if (mi === "ask") return end(`Rule on the Miraculous Intervention, then roll ${tok.name}'s ${rxName} yourself if it wasn't disrupted ({their} reaction is spent either way).`);
  /* the reactions before its Strike (0.27.0): Nimble Dodge and Interposing Earth, as for a Strike on its own turn */
  let pre = null; try { pre = await beforeAction(combat, id, 0, r.steps[0], tok, target); } catch (e) { console.error(`${ID} | reactions`, e); await addNote(combat, id, `I couldn't ask the reactions before its ${rxName} (${e.message}); it went ahead.`); }
  if (pre === "manual") return;
  if (pre === "ask" || pre === "paused") { await dropEarthCover(combat).catch(e => console.warn(`${ID} | cover`, e)); return end(`The page reloaded while the reactions to ${tok.name}'s ${rxName} were carried out: check the chat (a save may be rolled), then roll the Strike yourself if it should go on.`); }   /* review 2 (0.37.0) */
  /* nothing was rolled: the monster keeps its reaction, and Interposing Earth's cover doesn't linger (review 10) */
  if (pre === "gone" || pre === "down") { await unspend(combat, tok, rxName); await dropEarthCover(combat).catch(e => console.warn(`${ID} | cover`, e));
    return end(pre === "gone" ? "The turn moved on while reactions to it were being asked." : `${tok.name} went down before {they} could strike.`); }
  let result; try { result = await runStrike(combat, id, 0, r.steps[0], tok, target); } catch (e) { console.error(e); result = "ask"; await addNote(combat, id, e.message); }
  await dropEarthCover(combat).catch(e => console.warn(`${ID} | cover`, e));
  if (request(combat, id)?.state === "manual") return;
  const rec = request(combat, id)?.log?.[0] ?? {}, degree = rec.attack?.degree, words = [];
  if (!rec.started && !rec.flatStarted && !rec.attack) await unspend(combat, tok, rxName);   /* nothing was rolled: the reaction isn't spent (review finding 10) */
  if (rec.flat && !rec.flat.ok) words.push(`${tok.name}'s ${rxName} failed its flat check.`);
  else if (degree != null) words.push(`${tok.name}'s ${rxName} at ${target.name}: ${OUTCOMES[degree] ?? "rolled"}.`);
  if (falling && r.reaction.rider && degree >= 2) words.push(`A hit also gives ${r.reaction.rider}: put that on ${target.name}.`);
  /* a critical hit disrupts a manipulate action (the rule): the action already shows, so undoing it is the GM's call */
  if (degree === 3 && r.reaction.gate === "manipulate") words.push(`By the rules a critical ${rxName} disrupts the manipulate action (${target.name} ${r.reaction.kind}): undo what it did if you rule so.`);
  if (result === "gone") words.push("The turn moved on while reactions to it were being asked.");
  else if (result !== "next") words.push("It may not have finished: check the chat and HP.");
  await save(combat, id, { state: "done", pos: 1, note: joinNote(combat, id, words.join(" ")) });
}
/** Moment I (0.39.0): a fiend or undead the module is about to have use its Reactive Strike. Asks Miraculous Intervention of the party beside it;
    at or below the reactor's level the reaction is disrupted, above it the reactor's own attack roll or spell attack roll made while the question
    was open (read from its card) disrupts it on a success. Returns "disrupted", "ask" (no roll seen), null to go on, "manual" or "gone". What came
    of it is kept on the gate (`mi`), so a reload never decides twice. */
async function interveneGate(combat, id, tok) {
  const traits = [...(tok.actor?.traits ?? tok.actor?.system?.traits?.value ?? [])];
  if (!KNOWN["miraculous-intervention"].foe.some(t => traits.includes(t))) return null;
  const had = request(combat, id).gates?.[0]?.mi; if (had?.result) return had.result === "none" ? null : had.result;
  const skipped = [], list = reactorsFor(combat, tok, "react", { foeTraits: traits, skipped });
  if (!askedBefore(combat, id, 0, "intervene")) await noteSkipped(combat, id, skipped);
  const res = await askReactions(combat, id, 0, "intervene", "react", tok, list);
  if (typeof res === "string") return res;
  const used = res.list.filter(x => x.answer === "done" && x.slug === "miraculous-intervention"); if (!used.length) return null;
  let result = "none";
  for (const x of used) { const r = sceneOf(combat).tokens.get(x.token); if (!r) continue;
    if (!x.makes) { result = "disrupted"; await sayToAll(r, `${x.name} uses Miraculous Intervention: ${enemyName(tok)}'s reaction is disrupted.`); break; }
    const ac = Number(tok.actor?.armorClass?.value), roll = (res.rolls ?? []).filter(y => y.actor === x.actor).at(-1);
    /* a roll aimed at someone else isn't judged against this monster (0.39.0 review 2): her card asks */
    const degree = !roll || (roll.target && !roll.target.endsWith(tok.id)) ? null : roll.outcome ? ({ criticalFailure: 0, failure: 1, success: 2, criticalSuccess: 3 })[roll.outcome] ?? null : roll.total != null && Number.isFinite(ac) ? degreeAgainst(roll.total, roll.natural, ac) : null;
    if (degree == null) { result = result === "disrupted" ? result : "ask"; await addNote(combat, id, `${x.name} used Miraculous Intervention against ${tok.name} (above ${pro("{their}", P(r, combat))} level), but I saw no attack roll at it: a success against AC ${Number.isFinite(ac) ? ac : "?"} disrupts the Reactive Strike.`); continue; }
    if (degree >= 2) { result = "disrupted"; await sayToAll(r, `${x.name} uses Miraculous Intervention and ${pro("{their}", P(r, combat))} attack succeeds: ${enemyName(tok)}'s reaction is disrupted.`); break; }
    await sayToAll(r, `${x.name} uses Miraculous Intervention, but ${pro("{their}", P(r, combat))} attack fails: ${enemyName(tok)}'s reaction goes on.`); }
  await save(combat, id, { gates: { 0: { mi: { result } } } });
  return result === "none" ? null : result;
}
/** Was this creature's latest turn the GM's own (Play it myself)? */
const handPlayed = (combat, tokenId) => { const mine = Object.values(turns(combat).requests ?? {}).filter(r => r && !r.reaction && r.tokenId === tokenId), last = Math.max(...mine.map(r => r.round ?? 0)); return mine.length > 0 && tookTurn(turns(combat).requests, last, mine[0].combatantId); };
/** A turn or round change: offers nobody answered lapse (the moment has passed), and the creature whose turn begins has its reaction back. */
async function turnReactions(combat, ended = null) {
  if (!isRunner()) return;
  const change = {};
  for (const r of openReactions(combat)) if (r.state === "ready" && !running.has(r.id)) { change[`requests.${r.id}.state`] = "done"; change[`requests.${r.id}.lapsed`] = true; change[`requests.${r.id}.go`] = false; }
  const now = tidOf(combat.combatant); if (now && turns(combat).reacted?.[now]) change[`reacted.${now}`] = null;
  if (now && turns(combat).rx?.[now]) change[`rx.${now}`] = null;   /* a party member's reaction comes back when its turn begins (0.27.0) */
  if (now && turns(combat).ready?.[now]) change[`ready.${now}`] = null;   /* a readied action lasts until the start of that character's next turn (0.35.0) */
  /* a turn the GM played by hand: what was shot and loaded in it isn't known here, so its weapons count as loaded again (0.75.0) */
  if (ended && turns(combat).loaded?.[ended] && handPlayed(combat, ended)) change[`loaded.${ended}`] = null;
  for (const [t, c] of Object.entries(turns(combat).cloaks ?? {})) if (c && c.by === now) change[`cloaks.${t}`] = null;   /* Cloud Dragon's Cloak: 1 round, to its caster's next turn (0.37.0) */
  if (Object.keys(change).length) await saveTurns(combat, change);
  for (const [key, a] of stepAsks) if (a.combat === combat.id) { stepAsks.delete(key); emitSocket({ t: "stepsClose", key }); }   /* the moment has passed (0.34.0) */
  await dropEarthCover(combat).catch(e => console.warn(`${ID} | cover`, e));   /* Interposing Earth's cover never outlives the turn it was used on */
  await dropRxEffects(combat, ["step", "turn", "own"], now).catch(e => console.warn(`${ID} | effects`, e));   /* 0.37.0: a step's and a turn's effects end; the effects of the creature whose turn begins */
  await endOwnTurnFx(combat, ended, now).catch(e => console.warn(`${ID} | effects`, e));   /* "until the end of its next turn" */
  await tickBarriers(combat).catch(e => console.warn(`${ID} | barrier`, e));   /* its barrier's rounds count down at the caster's turns (0.35.0) */
  noteCarried(combat);
}
/** What everyone in the fight holds now, for items changing hands (read on every turn change; an item never seen is not guessed at). */
function noteCarried(combat) { for (const c of combat.combatants) for (const it of c.actor?.items ?? []) if (it.system?.equipped && !carried.has(it.uuid)) carried.set(it.uuid, { carry: it.system.equipped.carryType, hands: it.system.equipped.handsHeld ?? 0 }); }
/** A token moved (the runner's `moveToken` hook): a move action out of a monster's reach. */
const walks = new Map();
const changedFloor = (doc, movement) => { const now = levelOf(doc)?.id, from = movement.origin?.level; return !!now && !!from && from !== now; };
export function onTokenMoved(doc, movement) {
  if (!isRunner() || !movement || ["undo", "config", "paste"].includes(movement.method)) return;
  const combat = fightOf(doc); if (!combat || !doc.actor?.isOfType?.("creature")) return;
  if (changedFloor(doc, movement)) { walks.delete(movement.chain?.[0]); stepCards.delete(doc.actor.id); strideCards.delete(doc.actor.id); return; }   /* stairs or a hand move to another floor: the walk to the stairs was its own move, and this one's squares mean nothing on the new floor (0.68.2) */
  const scene = sceneOf(combat), px = scene.grid.size, d = scene.dimensions, near = (doc.width ?? 1) < 1 ? Math.floor : Math.round, sq = w => [near((w.x - d.sceneX) / px), near((w.y - d.sceneY) / px)];   /* a Tiny token counts as the square holding its corner, as placeOf has it */
  const way = movement.passed?.waypoints ?? [], route = squaresAlong([sq(movement.origin), ...way.map(sq)]);
  /* 0.68.2: a walk over the edge of stairs comes in parts, each a move of its own. It is judged as the whole walk it is part of (a 25 ft Stride whose
     first part is one square isn't a Step), and each part offers what its own squares leave. */
  const walk = wholeWalk(walks, movement, clock()), full = walk.first ? squaresAlong([sq(movement.origin), ...way.map(sq), ...(movement.pending?.waypoints ?? []).map(sq)]) : walk.full; walk.full = full;
  if (route.length < 2) return;
  if (!movement.pending?.waypoints?.length) offerSteps(combat, doc).catch(e => console.warn(`${ID} | steps`, e));   /* 0.75.0: a move that ended, whole */
  const hUp = w => w?.elevation == null ? null : elevAt(doc, w.elevation), elevs = elevAlong([[...sq(movement.origin), hUp(movement.origin)], ...way.map(w => [...sq(w), hUp(w)])]);   /* each square's own height (0.61.0, EB-47) */
  /* PF2e's "travel" is walking out of an encounter, and a token keeps its last move's action: a creature's first drag in a fight after moving
     outside one comes as "travel" (B-10, seen live 2026-11-16 on 0.33.2: a real Stride read as Not certain). In a fight it is a walk. */
  const raw = way.find(w => w.action)?.action ?? doc.movementAction ?? "walk", action = raw === "travel" ? "walk" : raw, at = stepCards.get(doc.actor.id), stepped = walk.stepped ??= !!at && clock() - at < CARD_MS; if (stepped) stepCards.delete(doc.actor.id);
  const sAt = strideCards.get(doc.actor.id), strode = walk.strode ??= !!sAt && clock() - sAt < CARD_MS; if (strode) strideCards.delete(doc.actor.id);
  /* a Step can't go into difficult terrain or be made with a Speed under 10 ft (q-33): read for a walk of up to three squares only */
  const short = action === "walk" && full.length <= 4, elev = elevAt(doc, movement.origin?.elevation);
  const land = short ? Number(doc.actor.system?.movement?.speeds?.land?.value) : NaN, difficult = short && difficultIn(scene, full, sizeOf(doc), movement.origin?.elevation ?? 0, levelOf(doc));
  let trig = moveTrigger({ action, squares: full.length - 1, ownTurn: tidOf(combat.combatant) === doc.id, stepped, strode, difficult, landSpeed: Number.isFinite(land) ? land : null, keyboard: movement.method === "keyboard", script: movement.method === "api" });
  if (trig?.sure && movement.method === "api") trig = { ...trig, sure: false, why: "It was moved by a script or another module, which may not be its own move action." };
  if (trig) offerAll(combat, doc, trig, route, elev, elevs.length === route.length ? elevs : null, walk.asked ??= new Set()).then(ids => trig.steps && ids.length ? askSteps(combat, doc, trig.steps, ids) : null).catch(e => console.error(`${ID} | reactions`, e));
}
/** Whether a move entered difficult terrain: any square its footprint enters (not the one it started on) lies in a region that makes walking cost
    more (PF2e's and Survey Sheet's `modifyMovementCost`), at the height it moved at. */
function difficultIn(scene, route, size, elevation = 0, lv = null) {
  const px = scene.grid.size, d = scene.dimensions, start = new Set(footprintAt(route[0], size).map(p => p.join())), hard = [];
  for (const r of regionsOn(scene, lv)) if (r.behaviors.some(b => b.type === "modifyMovementCost" && !b.disabled && (Number(b.system?.difficulties?.walk) || 1) > 1)) hard.push(r);
  if (!hard.length) return false;
  for (const sq of route.slice(1)) for (const [i, j] of footprintAt(sq, size)) { if (start.has(`${i},${j}`)) continue;
    const pt = { x: d.sceneX + (i + .5) * px, y: d.sceneY + (j + .5) * px, elevation };
    if (hard.some(r => { try { return r.testPoint(pt); } catch { return false; } })) return true; }
  return false;
}
/* ---------- "Two Steps, or a Stride?" (0.34.0; Rhea, 2026-11-15, q-33: "Ask the player") ----------
   One walk of 10 or 15 ft on the mover's own turn could be Steps (no reaction) or a Stride. The offers are made as Not certain at once (Do it and Skip
   stay on her card), and the mover's player is asked in a small window. Steps: the offers end with a note. Stride: they become sure, and a monster on
   Auto strikes. No answer in the reaction timer's time, or nobody playing the mover: the offers stay hers, saying so. */
async function askSteps(combat, by, n, ids) {
  const users = game.users.filter(u => u.active && !u.isGM && by.actor?.testUserPermission?.(u, "OWNER"));
  if (!users.length) return;
  const key = foundry.utils.randomID(8), secs = reactionTimer(), until = secs ? clock() + secs * 1000 : 0, names = users.map(u => u.name).join(" or ");
  stepAsks.set(key, { combat: combat.id, by: by.id, actor: by.actor.id, n, ids, users: users.map(u => u.id), names });
  const ch = {}; for (const id of ids) ch[`requests.${id}.reaction.ask`] = { key, n, who: names, until };
  await saveTurns(combat, ch);
  /* the monsters as the mover's player knows them: a name only when the token shows it and the character perceives that monster (review 2) */
  const monsters = ids.map(id => sceneOf(combat).tokens.get(request(combat, id)?.tokenId)).filter(Boolean).map(m => seenBy(by, m) ? moverName(m) : "a creature");
  emitSocket({ t: "steps", combat: combat.id, key, token: by.id, n, monsters, users: users.map(u => u.id), until });
  /* closes on the timer, or as soon as the GM has answered every offer (Do it or Skip), or the fight is gone (review 5) */
  const poll = setInterval(() => {
    if (!stepAsks.has(key)) return clearInterval(poll);
    const c = game.combats.get(combat.id), open = c && ids.some(id => { const r = request(c, id); return r?.state === "ready" && !r.go; });
    if (!open) { clearInterval(poll); answerSteps(key, "gm").catch(e => console.warn(`${ID} | steps`, e)); }
    else if (until && clock() >= until) { clearInterval(poll); answerSteps(key, "timeout").catch(e => console.warn(`${ID} | steps`, e)); }
  }, 500);
}
/** Whether a creature perceives another as the module's other player-facing words read it: seen, or concealed (Visioner's record when it has one). */
function seenBy(viewer, tok) {
  if (tok.hidden) return false;
  try { const v = visionerApi()?.getVisibility(viewer.id, tok.id); if (v) return ["observed", "concealed"].includes(v); } catch { /* no Visioner record */ }
  return true;
}
/** The player's answer (or the timer's): "steps", "stride" or "timeout". Offers the GM already answered are left as they are. */
async function answerSteps(key, answer, user = null) {
  const a = stepAsks.get(key); if (!a) return; stepAsks.delete(key);
  emitSocket({ t: "stepsClose", key });
  const combat = game.combats.get(a.combat); if (!combat) return;
  const by = sceneOf(combat)?.tokens.get(a.by), name = by?.name ?? "The creature";
  for (const id of a.ids) {
    const r = request(combat, id); if (!r?.reaction || r.reaction.ask?.key !== key) continue;
    /* `stepsSettling` holds Do it off while this offer's answer is written (review 1: Do it in that moment struck and was then marked Steps) */
    if (answer === "gm" || !by || r.state !== "ready" || running.has(id) || queued.has(id) || r.go) { await save(combat, id, { "reaction.ask": null }); continue; }
    stepsSettling.add(id);
    try {
      if (answer === "steps") { await save(combat, id, { state: "done", go: false, stepped: true, "reaction.ask": null, note: stepsAnswerWords("steps", name, user ?? a.names, a.n) }); continue; }
      if (answer === "stride") { const m = sceneOf(combat).tokens.get(r.tokenId), auto = !!m?.getFlag(ID, "run") && !!m?.getFlag(ID, "auto");
        await save(combat, id, { "reaction.ask": null, "reaction.sure": true, "reaction.why": null, "reaction.kind": stepsAnswerWords("stride", name, user ?? a.names, a.n), "reaction.auto": auto });
        if (auto) autoReaction(combat, id, by); continue; }
      await save(combat, id, { "reaction.ask": null, "reaction.why": `${r.reaction.why ?? ""} ${stepsAnswerWords("timeout", name, a.names, a.n)}`.trim() });
    } finally { stepsSettling.delete(id); }
  }
}
/** A chat card (the runner's `createChatMessage` hook): a ranged attack, a manipulate spell or action, a move action that leaves no square. */
export async function onActionCard(message) {
  if (!isRunner()) return;
  const tok = message.speaker?.token ? game.scenes.get(message.speaker.scene)?.tokens.get(message.speaker.token) : null, combat = tok && fightOf(tok); if (!combat) return;
  const f = message.flags?.pf2e ?? {}, c = f.context ?? {}, o = f.origin ?? null, html = `${message.flavor ?? ""} ${message.content ?? ""}`;
  const opts = [...(c.options ?? []), ...(o?.rollOptions ?? [])], read = readCard(html, opts, (c.traits ?? []).map(x => x?.name ?? x)), traits = new Set(read.traits);
  let item = null; if (o?.uuid) { try { item = fromUuidSync(o.uuid); } catch { item = null; } }
  const name = item?.name ?? read.title ?? null, slug = read.slug ?? (name ? game.pf2e.system.sluggify(name) : null);
  if (slug === "ready") return setReady(combat, tok);   /* a Ready card (0.35.0): the character is readied, and Ready itself triggers nothing */
  let consumable = null, srcName = null;
  if (o?.type === "consumable") {
    if (read.itemCard) return;   /* an item shown in chat, not used (review finding 4) */
    let src = item; if (!src && o.sourceId) src = await fromUuid(o.sourceId).catch(() => null); consumable = src?.system?.category ?? true; srcName = src?.name ?? null; for (const x of src?.system?.traits?.value ?? []) traits.add(x); }
  /* a ranged attack: a ranged weapon's roll, or a spell attack whose spell isn't touch (review finding 9) */
  const spellAttack = c.type === "attack-roll" && opts.some(x => /(?:^|:)item:type:spell$/.test(x)), ranged = spellAttack ? !/touch/i.test(String(item?.system?.range?.value ?? "")) : opts.includes("item:ranged") || (c.domains ?? []).includes("ranged-attack-roll");
  if (c.type === "attack-roll") await dodgeAttack(combat, tok, message, { ranged, spell: spellAttack }).catch(e => console.warn(`${ID} | dodge`, e));
  const trig = cardTrigger({ type: c.type ?? null, ranged, spell: !!f.casting, consumable, traits: [...traits], slug, name: name ?? srcName });
  if (!trig) return;
  /* one Cast a Spell is one trigger: its cast card (manipulate) and then its attack roll (ranged) would offer twice (seen live, 0.21.0) */
  if (f.casting && ["manipulate", "concentrate"].includes(trig.gate)) castCards.set(tok.actor.id, { at: clock(), gate: trig.gate });
  if (spellAttack) { const was = castCards.get(tok.actor.id); castCards.delete(tok.actor.id); if (was && clock() - was.at < 60000) { if (was.gate === "manipulate") return; trig.cast = "concentrate"; } }
  if (slug === "stand") standCards.set(tok.actor.id, clock());
  if (trig.step) { stepCards.set(tok.actor.id, clock()); return; }
  if (trig.stride) { strideCards.set(tok.actor.id, clock()); return; }
  await offerAll(combat, tok, trig);
}
/** An item changed hands with no card (the runner's `updateItem` hook): drawing, stowing or picking up is an Interact, if it was an action. */
export function onItemHands(item, change) {
  const eq = change?.system?.equipped; if (!isRunner() || !eq || !("carryType" in eq || "handsHeld" in eq) || !item.actor) return;   /* invested and the like are not hands (review finding 7) */
  const now = { carry: item.system.equipped?.carryType, hands: item.system.equipped?.handsHeld ?? 0 }, before = carried.get(item.uuid) ?? null; carried.set(item.uuid, now);
  if (!before) return;   /* never seen (picked up new, or the page reloaded this turn): no guessing which way it went */
  const combat = startedFight(c => tokenIn(c, item.actor)), tok = combat && tokenIn(combat, item.actor); if (!tok) return;
  const trig = equipTrigger(before, now, item.name, tidOf(combat.combatant) === tok.id); if (trig) offerAll(combat, tok, trig).catch(e => console.error(`${ID} | reactions`, e));
}
/** Prone came off (the runner's `deleteItem` hook): if no Stand card comes with it, the GM is asked whether it stood up. */
/* Moment H (0.39.0): a party-side creature becoming frightened or stupefied during a monster's turn. While a step runs it is kept by request and
   asked when the step ends (`condGate` after the step); while the turn waits (for Next step, a ruling, a save the GM rolls) it is asked at once,
   the turn kept from going on meanwhile (0.39.0 review 4: frightened is usually clicked on from a card after the step); and once the last step is done
   while it is still the monster's turn (0.39.2: a Fear that is the whole turn left its condition unasked). In memory: a reload of the
   runner's page loses what wasn't asked yet. `comforting`: the user's own rise from Comforting Presence asks nothing (review 7). */
const condSeen = new Map(), comforting = new Set(), condLater = new Map();
export function onConditionGained(item) {
  if (!isRunner() || item?.type !== "condition" || !KNOWN["comforting-presence"].conds.includes(item.slug) || !item.actor || !reactsLikeParty(item.actor) || comforting.has(item.actor.id)) return;
  for (const c of game.combats) { if (!c.started) continue; const cr = currentRequest(c) ?? finishedOf(turns(c).requests, c.round, c.combatant?.id), tok = tokenIn(c, item.actor);   /* 0.39.2: also once its last step is done, while it is still its turn */
    if (!cr || !tok || cr.state === "manual") continue;
    for (const k of [...condSeen.keys()]) if (k !== cr.id) condSeen.delete(k);   /* only the turn in hand's */
    const l = condSeen.get(cr.id) ?? []; if (!l.some(x => x.token === tok.id && x.cond === item.slug)) l.push({ token: tok.id, cond: item.slug }); condSeen.set(cr.id, l);
    if (!running.has(cr.id) && cr.state !== "running") { clearTimeout(condLater.get(cr.id)); condLater.set(cr.id, setTimeout(() => { condLater.delete(cr.id); condNow(c, cr.id).catch(e => console.error(`${ID} | reactions`, e)); }, 1500)); } }   /* conditions clicked on together make one question */
}
/** Comforting Presence asked while the monster's turn waits: the request is marked running (Do it waits) while the question is open. */
async function condNow(combat, id) {
  const r = request(combat, id); if (!r || running.has(id) || ["manual", "running"].includes(r.state) || !condSeen.get(id)?.length) return;
  if (r.state === "done" && finishedOf(turns(combat).requests, combat.round, combat.combatant?.id)?.id !== id) return;   /* a finished turn only while it is still its turn (0.39.2) */
  const tok = sceneOf(combat)?.tokens.get(r.tokenId); if (!tok) return;
  running.add(id); try { await condGate(combat, id, Math.max(0, (r.pos ?? 1) - 1), tok, `cond-${clock().toString(36)}`); } finally { running.delete(id); }
}
/** Comforting Presence for each creature that became frightened or stupefied (0.39.0, Moment H), in one question (key `cond` after a step, or its
    own key while the turn waits). Returns null to go on, "manual" or "gone". */
async function condGate(combat, id, i, tok, key = "cond") {
  const seen = condSeen.get(id) ?? []; condSeen.delete(id);
  const asked = askedBefore(combat, id, i, key); if (!seen.length && !asked) return null;
  const scene = sceneOf(combat), list = [], skipped = [];
  for (const g of seen) { const t = scene.tokens.get(g.token); if (!t) continue;
    for (const x of reactorsFor(combat, tok, "cond", { target: t, cond: g.cond, skipped })) if (!list.some(y => y.token === x.token)) list.push({ ...x, ally: t.id }); }
  if (!asked) await noteSkipped(combat, id, skipped);
  const res = await askReactions(combat, id, i, key, "cond", tok, list);
  if (typeof res === "string") return res;
  for (const x of res.list.filter(y => y.answer === "done" && y.slug === "comforting-presence")) {
    const done = `${key}_${x.token}`; if (request(combat, id).gates?.[i]?.comfort?.[done]) continue;   /* done once: a reload never applies it twice */
    await save(combat, id, { gates: { [i]: { comfort: { [done]: true } } } });
    try { await comfort(combat, id, x); } catch (e) { console.error(`${ID} | comforting presence`, e); await leave(combat, id, i, `I couldn't finish ${x.name}'s Comforting Presence (${e.message}): lower ${pro("{their}", P(scene.tokens.get(x.token), combat))} adjacent allies' frightened and stupefied by 1 and raise ${pro("{their}", P(scene.tokens.get(x.token), combat))} own yourself.`); } }
  return null;
}
/** Comforting Presence carried out: every adjacent ally's frightened and stupefied down by 1, the user's up by 1 for each kind lowered (Angel's
    reading of "by the same amount"), said for everyone (PR-10). */
async function comfort(combat, id, x) {
  const scene = sceneOf(combat), me = scene.tokens.get(x.token), a = me?.actor; if (!a) return;
  const near = combat.combatants.map(c => c.token).filter(t => t && t.id !== me.id && t.actor && !t.hidden && a.isAllyOf?.(t.actor) && feetBetween(me, t, scene) <= 5);
  const plan = comfortPlan(near.map(t => ({ name: t.name, id: t.id, frightened: t.actor.getCondition?.("frightened")?.value ?? 0, stupefied: t.actor.getCondition?.("stupefied")?.value ?? 0 })));
  for (const l of plan.lowered) { const t = near.find(y => y.id === l.id); for (const c of l.conds) await t.actor.decreaseCondition(c); }
  comforting.add(a.id); try { for (const c of plan.up) await a.increaseCondition(c); } finally { setTimeout(() => comforting.delete(a.id), 1000); }   /* its own rise asks nothing (review 7) */
  const words = plan.lowered.length ? `${x.name} uses Comforting Presence: ${plan.lowered.map(l => `${l.name} (${l.conds.join(" and ")} 1 lower)`).join(", ")}; ${x.name} takes it on (${plan.up.join(" and ")} 1 higher).` : `${x.name} uses Comforting Presence, but no adjacent ally is frightened or stupefied any more: nothing changes.`;
  await sayToAll(me, words); await addNote(combat, id, words);
}
export function onConditionGone(item) {
  if (!isRunner() || item.type !== "condition" || item.slug !== "prone" || !item.actor) return;
  const actor = item.actor, combat = startedFight(c => tokenIn(c, actor)), tok = combat && tokenIn(combat, actor); if (!tok) return;
  const ownTurn = tidOf(combat.combatant) === tok.id;   /* whose turn it was when Prone came off, not 1.5 s later (0.34.0, review 9) */
  setTimeout(() => { const at = standCards.get(actor.id), stood = !!at && clock() - at < CARD_MS;   /* the Stand card can land just after the condition goes */
    const trig = proneOffTrigger({ ownTurn, stood }); if (trig) offerAll(combat, tok, trig).catch(e => console.error(`${ID} | reactions`, e)); }, 1500);
}
/** The monsters' reactions the module doesn't run (anything but Reactive Strike), for the GM's card: [{ name, reaction, trigger }], one per kind of monster. */
/* ---------- a Strike as it falls (0.52.0; the 2026-12-05 game review, finding 1) ----------
   A wight's Final Spite fired at a real table and nobody made its Strike. A monster in a fight whose reaction makes a Strike when it is reduced to
   0 HP (react.mjs `fallingStrike`: Final Spite and its kind) is offered it the moment it falls, on anyone's turn, as a Reactive Strike is (Rhea,
   2026-11-09): sure, with Angel and Auto ticked, it strikes at once; otherwise Do it / Skip on her card, with what the module can't judge. The
   target: an enemy it perceives in its reach (the creature whose turn it is first, as the likeliest to have felled it, then the nearest). Once a
   fight per monster; its reaction must be unspent. */
const fellSeen = new Set();
const actionItems = actor => (actor?.items ?? []).filter(i => ["action", "feat"].includes(i.type)).map(i => ({ name: i.name, slug: i.slug, actionType: i.system?.actionType?.value, description: localized(i.system?.description?.value) }));
const fallingOf = actor => { try { return actor?.isOfType?.("npc") ? fallingStrike(actionItems(actor)) : null; } catch { return null; } };
/** Why a falling monster can't make its Strike, or null: at 0 HP it is dead by PF2e's count, so only the conditions that stop any action count. */
function fallingCant(actor) {
  for (const k of ["paralyzed", "petrified", "stunned", "restrained"]) if (actor?.hasCondition?.(k)) return k;
  return null;
}
/** The runner's `updateActor`: a monster in a started fight fell to 0 HP. */
export function onFallen(actor, change) {
  if (!isRunner() || !foundry.utils.hasProperty(change ?? {}, "system.attributes.hp.value") || !actor?.isOfType?.("npc") || (actor.hitPoints?.value ?? 1) > 0) return;
  const mine = ofActor(actor);   /* review 4: by id, not by object */
  const fights = game.combats.filter(c => c.started && c.combatants.some(mine)), combat = fights.find(c => c.active) ?? fights[0]; if (!combat) return;
  for (const c of combat.combatants.filter(mine)) { const t = c.token; if (!t || t.hidden || (t.actor?.hitPoints?.value ?? 1) > 0) continue;
    const key = `${combat.id}|${t.id}|${combat.round}`, was = turns(combat).fell?.[t.id];   /* review 5: healed and felled in a later round, it may react again */
    if (fellSeen.has(key) || (was && was.round === combat.round)) continue;
    const f = fallingOf(t.actor); if (!f) continue;   /* 0.56.0 (EB-25): the next token, not the end */
    fellSeen.add(key); if (fellSeen.size > 500) fellSeen.clear();
    offerFalling(combat, c, t, f).catch(e => console.error(`${ID} | falling strike`, e)); }
}
/** The multiple attack penalty's step for a reaction Strike by tok now (0.59.0, EB-47): 0 off its own turn (Player Core: the penalty applies only
    during your turn); on its own turn, the attacks its running plan has made so far (steps before the one it is on), at most 2. A turn the GM plays is
    not counted (the module doesn't see her attacks): 0. */
function ownTurnAttacks(combat, tok) {
  if (!tok || tidOf(combat.combatant) !== tok.id) return 0;
  /* review: also once its plan is done while it is still its turn; and the step it is on once begun (a foe falls during the Strike that dropped it) */
  const r = currentRequest(combat) ?? finishedOf(turns(combat).requests, combat.round, combat.combatant?.id); if (!r || r.reaction || r.tokenId !== tok.id || !Array.isArray(r.steps)) return 0;
  const pos = r.pos ?? 0, upto = r.state === "done" ? r.steps.length : pos + (r.state === "running" && Object.keys(r.log?.[pos] ?? {}).length ? 1 : 0);
  return Math.max(0, Math.min(2, (r.attacks ?? 0) + spentBy(r.steps.slice(0, upto), r.log).attacks));
}
async function offerFalling(combat, c, t, f) {
  const scene = sceneOf(combat), t0 = turns(combat), a = t.actor;
  const note = async words => { const id = foundry.utils.randomID(8); await saveTurns(combat, { [`fell.${t.id}`]: whole({ round: combat.round, name: f.name, none: words }), [`requests.${id}`]: { state: "done", reaction: whole({ by: null, gate: "falling", sure: false, kind: "fell", falling: f.name, strike: null }), combatantId: c.id, tokenId: t.id, turnOf: combat.combatant?.id ?? null, round: combat.round, turn: combat.turn, at: Date.now(), since: clock(), log: {}, labels: {}, steps: [], pos: 0, tries: 0, note: words } }); };
  if (!reactionLeft(combat, t, "other") || t0.rx?.[t.id]) return note(`${t.name} fell to 0 HP with ${f.name}, but ${pro("{their}", P(t, combat))} reaction was already spent this round.`);
  const cant = fallingCant(a); if (cant) return note(`${t.name} fell to 0 HP with ${f.name}, but ${pro("{they} {is|are}", P(t, combat))} ${cant} and can't strike.`);
  const strikes = strikesWithIds(a).filter(({ strike: s }) => !droppedWeapon(a, s)).map(({ id, strike: s }) => ({ id, name: s.label, ranged: !!s.item?.isRanged, reach: a.getReach?.({ action: "attack", weapon: s.item }) ?? 5, range: Number(s.item?.range?.increment ?? s.item?.system?.range?.increment ?? 0) || 0, mod: strikeMods((s.variants ?? []).map(v => v.label))[0] ?? 0 }));
  if (!strikes.length) return note(`${t.name} fell to 0 HP with ${f.name}, but has no Strike to make.`);
  const me = placeOf(t, scene), cands = [];
  for (const x of combat.combatants) { const o = x.token, oa = o?.actor;
    if (!o || o.id === t.id || o.hidden || !oa?.isOfType?.("creature") || !oa.isEnemyOf?.(a) || isDeadNow(oa) || !seesFloor(t, o)) continue;
    let state = null;
    if (onFightScene(combat) && t.object && o.object) { try { state = sense(combat, t, t0.memory?.[t.id] ?? {}).find(z => z.id === o.id)?.state ?? "unnoticed"; } catch (e) { console.warn(`${ID} | falling sight`, e); } }
    if (state == null) { try { state = visionerApi()?.getVisibility(t.id, o.id) ?? "observed"; } catch { state = "observed"; } }
    if (!["observed", "concealed"].includes(state)) continue;
    const p = placeOf(o, scene), dist = distanceBetween({ x: p.pos[0], y: p.pos[1], size: p.span, elev: elevUp(o) }, { x: me.pos[0], y: me.pos[1], size: me.span, elev: elevUp(t) }, { reach: Math.max(5, ...strikes.map(s => s.reach)) });
    const pick = fallingPick(strikes, dist, f); if (!pick) continue;
    cands.push({ o, pick, dist, state, now: tidOf(combat.combatant) === o.id }); }
  if (!cands.length) return note(`${t.name} fell to 0 HP with ${f.name}, but no enemy ${pro("{they} {perceives|perceive}", P(t, combat))} is in reach of a Strike.`);
  cands.sort((x, y) => (y.now - x.now) || (x.dist - y.dist));
  const best = cands[0], id = foundry.utils.randomID(8), auto = !!f.sure && !!t.getFlag(ID, "run") && !!t.getFlag(ID, "auto");
  /* 0.59.0 (EB-47): the multiple attack penalty applies only during your own turn (Player Core): a reaction on someone else's turn takes none, but a
     monster that falls on its own turn after attacking strikes at that turn's penalty */
  const step = { do: "strike", item: best.pick.id, itemName: best.pick.name, target: "T", targetName: best.o.name, variant: ownTurnAttacks(combat, t), flat: flatDC(best.state) };
  reactionIds.add(id);
  await saveTurns(combat, { [`fell.${t.id}`]: whole({ round: combat.round, name: f.name, request: id }), [`requests.${id}`]: { state: "ready", reaction: whole({ by: best.o.id, gate: "falling", sure: !!f.sure, kind: "fell", why: f.why ?? null, strike: best.pick.name, auto, falling: f.name, rider: f.rider ?? null }), combatantId: c.id, tokenId: t.id, turnOf: combat.combatant?.id ?? null, round: combat.round, turn: combat.turn, at: Date.now(), since: clock(), log: {}, labels: { T: best.o.id }, steps: [step], pos: 0, tries: 0, note: null } });
  if (auto) autoReaction(combat, id, best.o);
}
export function monsterReactionsLeft(combat) {
  const out = [], seen = new Set();
  for (const c of combat?.combatants ?? []) { const a = c.token?.actor; if (!a?.isOfType?.("npc") || c.defeated) continue;
    const fs = fallingOf(a)?.name;   /* 0.52.0: offered when it falls */
    const selfBlocks = !!c.token?.getFlag?.(ID, "run");   /* 0.65.0 (the live test): a monster Angel runs Shield Blocks by itself, Auto or not */
    const own = new Set(["action", "feat"].flatMap(k => a.itemTypes?.[k] ?? []).filter(isReactive).map(i => i.name)); if (selfBlocks) for (const x of ownReactions(a)) own.add(x.name);   /* 0.75.0: taken by itself, or offered */
    for (const x of reactionsFor(a)) { if (MONSTER_REACTIONS.includes(x.slug) || own.has(x.name) || x.name === fs || (selfBlocks && x.slug === "shield-block")) continue; const k = `${a.name}.${x.name}`; if (seen.has(k)) continue; seen.add(k); out.push({ name: a.name, reaction: x.name, trigger: x.trigger ?? null }); } }
  return out;
}

/* ---------- fight memory (0.25.0, monster minds release 2): each monster's notebook ---------- */
/* The rules are memory.mjs's; this is who perceived what, and the writing. Lines live on the Combat's flag `notebook` (`memory` already means
   last-seen squares): notebook.<token id>.<key> = one line, written once by the runner in one update per event; a GM's page crosses a line out
   (a field on it) or adds her own (its own key). A line holds labels and fixed words only. The sources are PF2e's own cards (the feature doc's
   source table, from a live probe): a card is the event, and an HP drop with no card is "unsure what". */
const HP_WAIT = 1500;
const books = combat => combat?.getFlag(ID, "notebook") ?? {};
/** Who keeps a notebook: every creature that isn't a player's, ticked for Angel or not (a party member the GM plays too). */
const keepsBook = tok => runnable(tok) && !tok.actor?.hasPlayerOwner;
/** Unconscious and dead creatures write nothing (review 2); nor does one that got away. */
const awake = tok => !!tok?.actor && !tok.getFlag(ID, "escaped") && !isDeadNow(tok.actor) && !["unconscious", "dying"].some(c => tok.actor.hasCondition?.(c));
/** When a monster's last turn began, for "its allies' deeds since its last turn": during its own turn the turn before this one, otherwise this one. */
const deedsSince = (combat, tokenId) => { const m = turns(combat).nbTurn?.[tokenId] ?? [0, 0]; return tidOf(combat.combatant) === tokenId ? (m[0] ?? 0) : (m[1] ?? 0); };
async function markTurn(combat) { hpBaseline(combat); const id = tidOf(combat.combatant); if (!id || !combat.started) return; const was = turns(combat).nbTurn?.[id] ?? [0, 0]; await saveTurns(combat, { [`nbTurn.${id}`]: [was[1] ?? 0, Date.now()], handled: handledNow(combat), ...turnMark(combat) }); }   /* handled: `missedTurns` */
/** Its side's tally: itself and its allies in this fight, counted as standing, down, or fled (an escaped monster no longer in the tracker). */
function sideOf(combat, tok) {
  /* a GM-hidden ally isn't counted (it never reaches the thinker; a burrowed one is there), and one asleep isn't down: the builder puts Unconscious on a monster built asleep
     (0.33.1, review, as fallenWord has it) */
  const mine = t => t.id === tok.id || (!!t.actor?.isAllyOf?.(tok.actor) && (!t.hidden || isBelow(t))), inFight = combat.combatants.filter(c => c.token && mine(c.token));
  const fled = (sceneOf(combat)?.tokens.contents ?? []).filter(t => (t.id === tok.id || !!t.actor?.isAllyOf?.(tok.actor)) && isLead(t) && t.getFlag(ID, "escaped")?.combat === combat.id && !inFight.some(c => tidOf(c) === t.id)).length;
  const isOut = c => c.defeated || fallenWord(c.token) === "down" || isDeadNow(c.token.actor), down = inFight.filter(isOut).length;
  /* yielded (0.29.0): standing down in the tracker, or a prisoner out of it */
  const prisoners = (sceneOf(combat)?.tokens.contents ?? []).filter(t => mine(t) && prisonerOf(t)?.combat === combat.id && !inFight.some(c => tidOf(c) === t.id)).length, yielding = inFight.filter(c => !isOut(c) && !!yieldOf(c.token)).length;
  return { started: inFight.length + fled + prisoners, standing: inFight.length - down - yielding, down, fled, yielded: yielding + prisoners };
}
/* one write at a time: events arrive in bursts (a card, its HP update, a save's flag) and each write reads the notebooks as they stand */
let bookQueue = Promise.resolve(), packetsBuilding = 0;
const packetHolds = new Set();
/** A packet's hold on new labels, let go by `withPackets` once its caller has saved them (or after a minute, as a backstop). */
function holdPacket() {
  let done = false; const release = () => { if (done) return; done = true; packetHolds.delete(release); packetsBuilding = Math.max(0, packetsBuilding - 1); };
  packetsBuilding++; packetHolds.add(release); setTimeout(release, 60000); return release;
}
const releasePackets = () => { for (const r of [...packetHolds]) r(); };
const packetsDone = async () => { for (let i = 0; i < 50 && packetsBuilding > 0; i++) await new Promise(r => setTimeout(r, 100)); };
const booked = work => { bookQueue = bookQueue.then(work).catch(e => console.warn(`${ID} | notebook`, e)); return bookQueue; };
/** Write lines ([{ id: token id, line }]) and any labels given out for them, in one update; a notebook over its cap loses its least useful lines. */
async function writeLines(combat, pairs, fresh = {}) {
  if (!pairs.length) { if (Object.keys(fresh).length) await saveTurns(combat, Object.fromEntries(Object.entries(fresh).map(([k, v]) => [`labels.${k}`, v]))); return; }
  const change = {}, added = {}, at = Date.now(); let n = 0;
  for (const { id, line } of pairs) { const key = lineKey(line.at || at, n++, foundry.utils.randomID(3)); (added[id] ??= {})[key] = line; }
  for (const [id, lines] of Object.entries(added)) {
    const evicted = new Set(evict({ ...(books(combat)[id] ?? {}), ...lines }, STORE_MAX, deedsSince(combat, id)));
    for (const [key, line] of Object.entries(lines)) if (!evicted.has(key)) change[`flags.${ID}.notebook.${id}.${key}`] = line;
    for (const key of evicted) if (!(key in lines)) change[`flags.${ID}.notebook.${id}.${key}`] = foundry.data.operators.ForcedDeletion.create();
  }
  for (const [k, v] of Object.entries(fresh)) change[`flags.${ID}.turns.labels.${k}`] = v;
  if (Object.keys(change).length) await combat.update(change, { render: false, [ID]: { quiet: true } });
}
/** Every notebook keeper in the fight with how it perceives the one who did a thing and the one it was done to, right now (the moment the effect
    lands). A label is given out only for a creature the witness sees. */
function witnessList(combat, actorTok, targetTok) {
  const t = turns(combat), labels = { ...(t.labels ?? {}) }, fresh = {}, list = [];
  const labelOf = (x, rel) => { if (!labels[x.id]) { const f = assignLabels(labels, [x.id], rel === "enemy" ? "E" : "M"); Object.assign(labels, f); Object.assign(fresh, f); } return labels[x.id]; };
  for (const c of combat.combatants) { const w = c.token; if (!w?.object || !keepsBook(w) || !awake(w)) continue;
    const one = senser(combat, w, t.memory?.[w.id] ?? {});
    const side = x => !x ? null : x.id === w.id ? "self" : x.actor?.isAllyOf?.(w.actor) ? "ally" : x.actor?.isEnemyOf?.(w.actor) ? "enemy" : null;
    const view = x => { if (!x) return {}; const rel = side(x); if (rel === "self") return { state: "self", label: labelOf(x, rel) };
      const state = !x.object || (x.hidden && !isBelow(x)) ? "unnoticed" : one(x).state; return { state, label: SEES.includes(state) ? labelOf(x, rel) : null }; };
    list.push({ id: w.id, isActor: actorTok?.id === w.id, isTarget: targetTok?.id === w.id, actorIs: side(actorTok), targetIs: side(targetTok), actor: view(actorTok), target: view(targetTok), knows: (w.actor.itemTypes?.spell ?? []).map(s => s.slug).filter(Boolean) }); }
  return { list, fresh };
}
/** Something happened: every creature that perceived it gets its lines. Runner only; off the fight's map the notebooks get a gap line instead. */
function noteEvent(combat, event, actorTok = null, targetTok = null) {
  if (!isRunner() || !combat?.started) return;
  if (!onFightScene(combat)) { noteGap(combat); return; }
  booked(async () => { await packetsDone(); const { list, fresh } = witnessList(combat, actorTok, targetTok); await writeLines(combat, witnessLines(event, list, { round: combat.round, at: Date.now() }), fresh); });
}
/* a gap line once a round at most, from this page */
const gapAt = new Map();
/** The runner was away (a reload, another scene on its page): every notebook says it missed part of this round, instead of silence (review 2). */
function noteGap(combat) {
  hpBaseline(combat);
  if (!isRunner() || !combat?.started || gapAt.get(combat.id) === combat.round) return;
  gapAt.set(combat.id, combat.round);
  booked(() => writeLines(combat, witnessLines({ kind: "gap" }, combat.combatants.filter(c => c.token && keepsBook(c.token) && awake(c.token)).map(c => ({ id: tidOf(c) })), { round: combat.round, at: Date.now() })));
}
const fightOn = sceneId => startedFight(c => sceneOf(c)?.id === sceneId);
/** The token a card's actor uuid means: its own token when the uuid names one, else the linked actor's token on the fight's map. */
const tokenByUuid = (scene, uuid) => { const u = String(uuid ?? ""), t = /Token\.([A-Za-z0-9]+)/.exec(u); if (t) return scene.tokens.get(t[1]) ?? null; const a = /Actor\.([A-Za-z0-9]+)/.exec(u); return a ? (scene.tokens.find(x => x.actorLink && x.actorId === a[1]) ?? scene.tokens.find(x => x.actorId === a[1]) ?? null) : null; };
/* when each creature's last damage-taken card came, so an HP drop with no card can be told apart; and the HP this page last saw for each */
const cardAt = new Map(), hpSeen = new Map();
const hpBaseline = combat => { for (const c of combat?.combatants ?? []) if (c.token?.actor && !hpSeen.has(tidOf(c))) hpSeen.set(tidOf(c), hpNow(c.token)); };
/** The blow that took a creature to 0 hit points (0.28.0 live test): a creature that is down writes nothing in its own notebook, so who struck
    it down is kept on the turns flag (`dropped.<token>`: { by, round }) for a band that fights harder (`dropperOf`). The striker is named only
    when one of the fallen creature's own side, awake, saw it at that moment (observed or concealed), as a notebook names only whom its keeper
    saw; else `by` is null (lasting damage, a striker nobody saw). A card that leaves the creature above 0 again takes the entry away, so an old
    name never stands for a later fall (0.28.0 build-2 review 1 and 3). Written in the notebooks' queue, by the runner. */
function noteDropped(combat, tok, striker) {
  if (!isRunner() || !combat?.started || !tok?.actor) return;
  const down = (tok.actor.hitPoints?.value ?? 1) <= 0, id = tok.id;
  booked(async () => {
    const was = turns(combat).dropped?.[id] ?? null;
    if (!down) { if (was) await saveTurns(combat, { [`dropped.${id}`]: gone() }); return; }
    let by = null;
    if (striker && onFightScene(combat)) { await packetsDone(); by = witnessList(combat, striker, tok).list.some(w => w.id !== striker.id && w.targetIs === "ally" && SEES.includes(w.actor?.state)) ? striker.id : null; }
    await saveTurns(combat, { [`dropped.${id}`]: whole({ by, round: combat.round }) });
  });
}
/** A chat card that says something happened in a fight (the source table in docs/features/memory.md). */
export function onMemoryCard(message) {
  if (!isRunner()) return;
  const f = message.flags?.pf2e ?? {}, ctx = f.context ?? {}, combat = fightOn(message.speaker?.scene); if (!combat) return;
  const scene = sceneOf(combat), lead = t => t ? leadOf(t) : null, speaker = lead(scene.tokens.get(message.speaker?.token));   /* a troop's card can speak from any of its tokens; the notebook and the fight know its one (0.67.2) */
  if (ctx.type === "damage-taken") {
    if (!speaker?.actor) return; cardAt.set(speaker.id, performance.now());
    const applied = f.appliedDamage ?? null, origin = f.origin ?? null, lasting = origin?.type === "condition";
    let iwr = []; try { const m = /data-applications="([^"]*)"/.exec(message.content ?? ""); if (m) iwr = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&")); } catch { iwr = []; }
    if (!Array.isArray(iwr)) iwr = [];
    /* who did it: the card's origin; a card with none while this page is carrying out a monster's step is that monster's own hit */
    const actor = lead(lasting ? null : origin?.actor ? tokenByUuid(scene, origin.actor) : boxes.last()?.tokenId && boxes.last().tokenId !== speaker.id && message.author?.id === game.user.id ? scene.tokens.get(boxes.last().tokenId) ?? null : null);   /* only a card this page posted itself (review 4) */
    noteDropped(combat, speaker, applied?.isHealing ? null : actor);
    /* struck after it yielded (0.29.0, R3-7): only an enemy's blow ends it, never healing, lasting damage or a card that names nobody */
    if (yieldOf(speaker) && breaksYield({ healing: !!applied?.isHealing, lasting, enemy: !!actor?.actor && !!speaker.actor.isEnemyOf?.(actor.actor) })) endYield(combat, speaker, "struck", actor.id).catch(e => console.warn(`${ID} | yield`, e));
    if (applied?.isHealing) { if (actor) noteEvent(combat, { kind: "heal" }, actor, speaker); return; }
    /* how much: the card keeps what it took off its HP and temporary HP, to give back on a revert (seen in the probe: 23 for a hit that left 57 of 80; 20 for one that took a creature's last 20) */
    const hp = speaker.actor.hitPoints ?? {}, HP_PATHS = ["system.attributes.hp.value", "system.attributes.hp.temp"];
    const amount = applied ? Math.max(0, (applied.updates ?? []).reduce((sum, u) => HP_PATHS.includes(u.path) ? sum + (Number(u.value) || 0) : sum, 0)) : 0;
    let kind = null; if (lasting) { try { kind = fromUuidSync(origin.uuid)?.system?.persistent?.damageType ?? "lasting"; } catch { kind = "lasting"; } }
    noteEvent(combat, { kind: "damage", amount, max: hp.max ?? 0, iwr, actor: !!actor, ...(kind ? { persistent: kind } : {}) }, actor, speaker);
    if (applied?.shield) noteEvent(combat, { kind: "block" }, speaker, actor);   /* a shield took part of it */
    return;
  }
  if (ctx.type === "spell-cast" || (f.casting && !ctx.type)) {
    if (!speaker) return; let item = message.item ?? null; if (!item && f.origin?.uuid) { try { item = fromUuidSync(f.origin.uuid); } catch { item = null; } }
    noteEvent(combat, { kind: "cast", slug: item?.slug ?? null, words: spellWords({ traits: [...(item?.system?.traits?.value ?? [])], area: item?.system?.area ?? null, attack: !!item?.isAttack, save: item?.system?.defense?.save?.statistic ?? null }) }, speaker, null);
    return;
  }
  if (ctx.type === "attack-roll" && ctx.target?.token && ctx.outcome in DEGREE) {
    const actor = lead(scene.tokens.get(ctx.token ?? message.speaker?.token)) ?? speaker, target = lead(tokenByUuid(scene, ctx.target.token));
    if (actor && target && (keepsBook(actor) || combat.combatants.some(c => c.token && keepsBook(c.token) && c.token.actor?.isAllyOf?.(actor.actor)))) noteEvent(combat, { kind: "attack", degree: DEGREE[ctx.outcome] }, actor, target);
  }
}
/** A save rolled on Toolbelt's row leaves no card: it arrives as a flag on the spell's or the damage card. A creature that saved against a
    monster's own magic is something that monster tried that failed. */
export function onMemoryUpdate(message, change) {
  if (!isRunner()) return;
  const variants = change?.flags?.[TOOLBELT]?.targetHelper?.saveVariants; if (!variants || typeof variants !== "object") return;
  const combat = fightOn(message.speaker?.scene), from = sceneOf(combat)?.tokens.get(message.speaker?.token), caster = from ? leadOf(from) : null; if (!caster || !keepsBook(caster)) return;
  for (const v of Object.values(variants)) for (const [tid, sv] of Object.entries(v?.saves ?? {})) { const target = sceneOf(combat).tokens.get(tid);
    if (target && (sv?.success === "success" || sv?.success === "criticalSuccess")) noteEvent(combat, { kind: "saved", item: message.item?.name ?? null }, caster, target); }
}
/** An HP drop: if no damage-taken card comes for that creature, nobody knows what did it (HP typed by hand): "something hurt it, unsure what". */
export function onMemoryHp(actor, change, options) {
  if (!isRunner() || options?.fromTroop || !foundry.utils.hasProperty(change ?? {}, "system.attributes.hp")) return;   /* fromTroop: PF2e passing one blow on to the troop's other tokens (0.67.2) */
  const combat = startedFight(c => c.combatants.some(ofActor(actor))), tok = combat?.combatants.find(ofActor(actor))?.token; if (!tok || !keepsBook(tok)) return;
  /* how much: PF2e's own figure when the update carries one (a card's damage, and a linked actor's hand edit), else against the HP this page last
     saw for it (an unlinked token's hand edit carries none: seen live in 0.25.0's test) */
  const now = hpNow({ actor }), was = hpSeen.get(tok.id);   /* the actor that was hit: a troop's other tokens follow a moment later */ hpSeen.set(tok.id, now);
  const taken = Number(options?.damageTaken) > 0 ? Number(options.damageTaken) : was != null ? was - now : 0; if (taken <= 0) return;
  const at = performance.now();
  setTimeout(() => { if ((cardAt.get(tok.id) ?? -1e9) >= at - 500 || !game.combats.get(combat.id)?.started || !awake(tok)) return;
    booked(() => writeLines(combat, [{ id: tok.id, line: { k: "hurt", s: severity(taken, actor.hitPoints?.max ?? 0), sure: 0, r: combat.round, at: Date.now() } }])); }, HP_WAIT);
}
/** The answers to a monster's action (0.20.0's reactions): who struck as it moved or lowered its guard, who blocked. */
function noteReactionAnswers(combat, tok, final) {
  for (const x of final ?? []) { if (x.answer !== "done") continue; const who = sceneOf(combat).tokens.get(x.token); if (!who) continue;
    if (["reactive-strike", "attack-of-opportunity"].includes(x.slug)) noteEvent(combat, { kind: "reactive" }, who, tok);
    else if (x.slug === "shield-block") noteEvent(combat, { kind: "block" }, who, tok); }
}
/* ---------- the leader's orders in the fight (0.28.0, monster minds release 3, tier 3b; docs/features/orders.md) ---------- */
/* Everything lives in the turns flag under `orders`: `log` (the band log the History reads, append-only), `heard` (each hearer's standing orders),
   `last` (the round of each band's last order), `calls` (the GM's own "can't hear" calls, for one round), `pending` (an order from her Give orders
   box, waiting for the runner) and `refused` (why the runner turned one down). What a leader's fall changed for the rest of the fight is on the
   Combat's `bands` and `minds` flags (the this-fight layers bands.mjs and minds.mjs already read). The runner is the only writer of all but
   `calls` and `pending`. */
const ordersOf = combat => turns(combat).orders ?? {};
const langName = slug => { const k = CONFIG.PF2E?.languages?.[slug]; return k ? game.i18n.localize(k) : String(slug ?? "").replace(/^./, c => c.toUpperCase()); };
/** Does something stop a voice between two tokens drawn on this page: a wall of the floor between them, or that floor itself (0.68.2)? */
const soundBlocked = (a, b) => !floorsMeet(a, b) || wallHit("sound", a.object.center, b.object.center, wallsBetween(a, b));
/** The band log, oldest first: [{ key, ...entry }]. */
export const bandLog = combat => Object.entries(ordersOf(combat).log ?? {}).filter(([, e]) => e && typeof e === "object").sort((a, b) => a[0] < b[0] ? -1 : 1).map(([key, e]) => ({ key, ...e }));
/** A creature's band as an order sees it: whether it leads now, the others, those who follow orders and still stand, and the kinds. Null without a band. */
function orderFacts(combat, tok) {
  const scene = sceneOf(combat), band = tok ? bandOf(scene, tok) : null; if (!band) return null;
  const lead = leaderOf(scene, band, combat, { standing: leadsAgain }), members = membersOf(scene, band.key).filter(t => t.id !== tok.id), follows = t => PLANNED.includes(disciplineOf(scene, t, combat)) && !fellWord(t);
  const fell = fightBand(combat, band.key)?.fell, turnedAway = fell?.state === "turned" && !lead.took && lead.tok?.id !== fell.was;   /* its leader changed sides: nobody leads by the guess now (0.33.1, review) */
  return { band, leads: !turnedAway && lead.tok?.id === tok.id && follows(tok), members, followers: members.filter(follows), groups: jobGroups(scene, band) };
}
/** A kind's name as the thinker may read it: a brief row's name is typed by someone, so one that names a party member is left out (0.33.1, review,
    as the band's jobs are gated in bands.mjs). */
const kindWord = (scene, name) => { const g = noteForThinker(String(name ?? ""), partyPeople(scene, () => null)); return g.unknown.length || g.ambiguous.length ? "" : String(name ?? ""); };
/** For the plan check and the packet: null when it leads no band, else { ok, why, jobs: [{ id, name }], fallBack }. */
function orderCtx(combat, tok) {
  const f = orderFacts(combat, tok); if (!f?.leads) return null;
  const can = canOrder({ leads: true, followers: f.followers.length, cantAct: cantAct(tok.actor), langs: spokenLangsOf(tok.actor), below: isBelow(tok), round: combat.round, last: ordersOf(combat).last?.[f.band.key] ?? null, forms: P(tok, combat) });
  /* a kind's job can be ordered only when someone of that kind besides the leader takes spoken orders (0.28.0 live test: the list offered the
     leader's own kind when it was alone in it, and a wolf's) */
  const told = new Set(f.followers.map(t => t.id));
  /* 0.55.0 (EBS-11): a kind's name goes through the same gate as in the packet, since the plan check's words go back to the thinker */
  return { ...can, jobs: f.groups.filter(g => g.tokens.some(id => told.has(id))).map(g => ({ id: g.id, name: kindWord(sceneOf(combat), g.name) || "some of the band" })), fallBack: fallBackWords(planOf(sceneOf(combat), f.band, combat).fallBack) };
}
/** Who of its band gets an order from this leader as things stand: { lang, canTest, list: [{ id, name, hears, why, called, listens }] }. The sound
    test needs the fight on this page's canvas (`canTest`); without it only the conditions, the language and the GM's calls decide. Membership is
    the band's own data, never the list of allies a monster is told of, so an ambusher the GM has hidden hears its leader (design review 9). */
function hearersOf(combat, lead, f = orderFacts(combat, lead), named = []) {
  const scene = sceneOf(combat), calls = ordersOf(combat).calls ?? {}, canTest = onFightScene(combat) && !!lead.object, memory = turns(combat).memory ?? {};
  /* `named`: the creatures the order names. A hearer that has never perceived one of them (nothing in its last-seen memory) and isn't on its
     side is told it exists, not where (R3-14): the cards say so beside its name, as the sample Rhea approved showed. */
  const foes = named.map(id => scene.tokens.get(id)).filter(x => x?.actor);
  const lang = orderLanguage(spokenLangsOf(lead.actor), f.followers.map(t => langsOf(t.actor)));
  const list = f.members.map(t => { const call = calls[t.id]?.round === combat.round ? calls[t.id].v : null, a = t.actor, discipline = disciplineOf(scene, t, combat);
    const h = hearing({ member: { fallen: !!fallenWord(t), yielded: stoodDown(t), discipline, asleep: !!a?.hasCondition?.("unconscious"), deafened: !!a?.hasCondition?.("deafened"), below: isBelow(t), langs: langsOf(a), path: !floorsMeet(lead, t) ? false : canTest && t.object ? !soundBlocked(lead, t) : null }, lang, call });
    const unseen = h.hears ? foes.filter(x => x.id !== t.id && !memory[t.id]?.[x.id] && !!a && !x.actor.isAllyOf?.(a)).map(x => x.name) : [];
    return { id: t.id, name: t.name, ...h, called: call != null, listens: PLANNED.includes(discipline) && !fellWord(t), unseen }; });
  return { lang, canTest, list };
}
/** An order worked out, nothing written: { ok, why } or { ok, key, change (for the turns flag), entry, heard, band }. */
function orderOut(combat, lead, order, { by = "angel" } = {}) {
  const f = orderFacts(combat, lead), ctx = f?.leads ? orderCtx(combat, lead) : { ok: false, why: "it doesn't lead a band" }; if (!ctx.ok) return { ok: false, why: ctx.why };
  const { lang, list } = hearersOf(combat, lead, f), heard = list.filter(x => x.hears), missed = Object.fromEntries(list.filter(x => !x.hears && x.listens).map(x => [x.id, x.why]));
  const { say, ...o0 } = order, labels = turns(combat).labels ?? {}, tid = o0.target ? Object.keys(labels).find(id => labels[id] === o0.target) : null, t = tid ? sceneOf(combat).tokens.get(tid) : null;
  /* 0.57.0 (EB-50): whether it names an ally is kept with the order as given, so "protect" stays "protect" for as long as it stands */
  const ally = !!t && (t.id === lead.id || !!t.actor?.isAllyOf?.(lead.actor)), o = o0.target ? { ...o0, ally } : o0;
  const words = orderWords(o, { ally, jobName: f.groups.find(g => g.id === o.job)?.name ?? "", fallBack: ctx.fallBack });
  const key = lineKey(Date.now(), 0, foundry.utils.randomID(3)), standing = ordersOf(combat).heard ?? {};
  const entry = { k: "order", band: f.band.key, r: combat.round, at: Date.now(), by, from: lead.id, o, words, ...(say ? { say } : {}), ...(lang ? { lang } : {}), heard: heard.map(x => x.id), missed };
  const change = { [`orders.log.${key}`]: entry, [`orders.last.${f.band.key}`]: combat.round };
  /* the leader keeps its own order too (review 3): its later packets say what it last ordered, and it follows it itself */
  for (const id of [lead.id, ...heard.map(x => x.id)]) change[`orders.heard.${id}`] = whole(applyHeard(standing[id], o, combat.round));
  return { ok: true, key, change, entry, heard, band: f.band };
}
/** The order's line in chat (R3-4, as far as tier 3b goes): one public line from the leader. Everyone's browser holds "Shouts something in
    <language>."; a GM's browser shows the words, the order and how many heard instead (`onRenderOrder`). The words by each player's languages come
    with tier 3c. A leader whose token the GM has hidden says nothing in chat: the line would give the ambush away. Out: the message's id or null. */
async function orderChat(combat, lead, entry) {
  if (lead.hidden) return null;
  const lang = entry.lang ? langName(entry.lang) : null, n = namer(turns(combat).labels ?? {}, Object.fromEntries(sceneOf(combat).tokens.contents.map(x => [x.id, x.name])));
  /* a leader every character has hidden or undetected (Visioner) shouts as "A voice", as its spoken lines do (0.33.1, review) */
  const voice = unseenByParty(lead), speaker = voice ? { scene: sceneOf(combat).id, actor: null, token: null, alias: "A voice" } : ChatMessage.implementation.getSpeaker({ token: lead });
  const m = await ChatMessage.implementation.create({ speaker, whisper: [], blind: false, content: `<p>Shouts something${lang ? ` in ${esc(lang)}` : ""}.</p>`,
    /* slug and pwords (0.29.0, R3-4): a player whose character knows the language reads the sentence, or the order in names made for players */
    flags: { [ID]: { order: { say: entry.say ?? null, lang, slug: entry.lang ?? null, words: n.named(entry.words), pwords: playerWords(combat, lead, entry), heard: entry.heard.length, of: entry.heard.length + Object.keys(entry.missed ?? {}).length, ...(voice ? { voice: true, who: lead.name } : {}) } } } });
  return m?.id ?? null;
}
/** On a GM's page, an order's chat line shows what was said and ordered; players keep the line as it is stored. */
export function onRenderOrder(message, html) {
  const o = message.getFlag?.(ID, "order"); if (!o || !message.author?.isGM) return;   /* only a GM's own message is an order's line (review 9) */
  const body = html.querySelector?.(".message-content"); if (!body) return;
  if (!game.user.isGM) { const h = understands(myLanguages(), o.slug) ? orderHtml(o, P(game.scenes.get(message.speaker?.scene)?.tokens.get(message.speaker?.token))) : ""; if (h) body.innerHTML = h; return; }   /* 0.29.0: by the player's own languages */
  body.innerHTML = `<p><strong>Order</strong>${o.voice ? ` (${esc(o.who ?? "")}, unseen)` : ""} <span class="action-glyph">F</span> ${o.say ? `“${esc(o.say)}”` : esc(o.words ?? "")}</p><p style="font-size:var(--font-size-12);opacity:.75;border-top:1px solid #8884;margin-top:4px;padding-top:3px">${[o.lang ? `In ${esc(o.lang)}` : "", o.say ? esc(o.words ?? "") : "", `heard by ${Number(o.heard) || 0} of its ${Number(o.of) || 0}`].filter(Boolean).join(" · ")}</p>`;
}
/** The `order` step of a leader's plan: speech, so no roll and no card of PF2e's. One write gives the order to every hearer, logs it and marks
    the step, so a reload can't give it twice or leave it half given. */
async function runOrder(combat, id, i, step, tok) {
  const rec = request(combat, id).log?.[i] ?? {}; if (rec.given || rec.skipped) return "next";
  if (!stepGate("order", id)) return "stopped";
  const out = orderOut(combat, tok, step.order, { by: "angel" });
  if (!out.ok) { await save(combat, id, { log: { [i]: { skipped: out.why } }, note: joinNote(combat, id, `${tok.name} gave no order: ${out.why}.`) }); return "next"; }
  await saveTurns(combat, { ...out.change, [`requests.${id}.log.${i}`]: { given: out.key, heard: out.entry.heard, missed: out.entry.missed, ...(out.entry.lang ? { lang: out.entry.lang } : {}) }, [`requests.${id}.since`]: clock() });
  const msg = await orderChat(combat, tok, out.entry).catch(e => { console.warn(`${ID} | order chat`, e); return null; });
  if (msg) await saveTurns(combat, { [`orders.log.${out.key}.msg`]: msg, [`requests.${id}.log.${i}.message`]: msg });
  return "next";
}
/** What a monster's packet carries of orders (orders.mjs `ordersForPacket`). Only for a member that follows a leader. */
function ordersBlock(combat, tok, { labels = {}, nameable = new Set(), memory = {}, discipline = "loose" } = {}) {
  const scene = sceneOf(combat), band = bandOf(scene, tok); if (!band || !PLANNED.includes(discipline)) return null;
  const standing = ordersOf(combat).heard?.[tok.id] ?? {}, groups = jobGroups(scene, band), mine = groups.find(g => g.tokens.includes(tok.id))?.id ?? null;
  const byLabel = Object.fromEntries(Object.entries(labels).map(([id, l]) => [l, id])), fb = fallBackWords(planOf(scene, band, combat).fallBack);
  const wordsOf = o => { const t = o.target ? scene.tokens.get(byLabel[o.target]) : null, self = !!t && t.id === tok.id;
    /* 0.57.0 (EB-50): an order whose creature has left the map (gone, or got away) no longer stands; one given before 0.57.0 has no `ally` and is read as before */
    if (o.target && (!t || t.getFlag(ID, "escaped"))) return "";
    const ally = self || (typeof o.ally === "boolean" ? o.ally : !!t.actor?.isAllyOf?.(tok.actor));   /* the hearers share the leader's side, so the leader's word stands for them */
    return orderWords(self ? { ...o, target: "yourself" } : o, { ally, mine: !!o.job && o.job === mine, jobName: kindWord(scene, groups.find(g => g.id === o.job)?.name ?? ""), fallBack: fb }); };
  /* told of, not seen (Rhea, R3-14): a creature an order names that it neither perceives nor remembers: it exists for it, with no square */
  const named = [...labelsIn(standing), ...(String(fightBand(combat, band.key)?.objective ?? "").match(/\b[EM]\d{1,3}\b/g) ?? [])];
  const unseen = [...new Set(named)].filter(l => { const id = byLabel[l]; return !!id && !nameable.has(id) && !memory[id]; });
  const give = orderCtx(combat, tok);   /* the kinds' names as the thinker may read them (her box keeps the real ones) */
  return ordersForPacket({ standing, wordsOf, unseen, give: give ? { ...give, jobs: (give.jobs ?? []).map(j => ({ ...j, name: kindWord(scene, j.name) || "some of the band" })) } : give });
}
/** A band's leader has fallen: the module does what the band's pick says (R3-2; tier 3a only told the thinker). Runner only, at every turn change,
    once for each fall (`fell.was` on the Combat's `bands` flag). A leader the GM has hidden isn't reported fallen (bands, open items). */
const settling = new Map();
async function settleBands(combat) {
  if (!isRunner() || !combat?.started || !sceneOf(combat)) return;
  /* two turn changes close together must not both act on one fall (review 8): the second waits for the first, so its turn is still asked for
     only after the fall is settled (build-2 review 5). The work runs in the notebooks' queue: who struck a leader down is written there from
     the blow's card, and a label given out here must not cross one given out there (build-2 review 2). The queue swallows errors, so they are
     caught and said here. */
  const going = settling.get(combat.id); if (going) return going;
  const work = booked(() => settleBandsNow(combat).catch(e => console.error(`${ID} | bands`, e))).finally(() => settling.delete(combat.id));
  settling.set(combat.id, work); return work;
}
async function settleBandsNow(combat) {
  const scene = sceneOf(combat), change = {}, fresh = {};
  for (const band of bandsOf(scene)) {
    /* B-11 (0.39.7, Rhea, 2026-11-18): the one who took over hands the band back when the leader the module acted on (`orig`) is on its side and
       standing again, whether it got back up or came back from a side change. The fall is forgotten, so a second fall is acted on afresh. The
       packets already read it that way at once (bandlib `leaderOf` with `standing`); this clears what the fight stored. */
    /* 0.39.9 (Rhea, 2026-11-18): a band that fell apart or fights harder re-forms too when the leader gets back up, if most of its members that
       follow a leader were Drilled or Trained before the fall (`fell.reforms`, decided at the fall: orders.mjs `reformsOnReturn`). Falls apart: the
       plan comes back and the members the fall made Loose get the Discipline they had. Fights harder: the objective and "never gives up" stay; the
       leader gives orders again from its next turn. Either way the fall is forgotten, so a second one is acted on afresh. A Loose band undoes nothing. */
    const was0 = fightBand(combat, band.key), pick0 = was0?.fell?.pick ?? null, heired = !!was0?.leader?.token || pick0 === "next", reform = !!was0?.fell?.reforms && (pick0 === "apart" || pick0 === "harder");
    const back = was0?.orig && (heired || reform) ? membersOf(scene, band.key).find(t => t.id === was0.orig) : null;
    if (back && leadsAgain(back)) { const at0 = `flags.${ID}.bands.${band.key}`, restored = [];
      change[`${at0}.leader`] = gone(); change[`${at0}.fell`] = gone(); change[`${at0}.orig`] = gone(); change[`flags.${ID}.turns.leads.${band.key}`] = back.id;
      if (heired) {
        change[`flags.${ID}.turns.orders.last.${band.key}`] = gone();   /* as when the heir took over: the leader may give its own order this round too */
        if (was0.leader?.token && turns(combat).turned?.[band.key]?.token === was0.leader.token) change[`flags.${ID}.turns.turned.${band.key}`] = gone();   /* the heir changed sides before the band was handed back: nobody's fall to act on (review) */
      } else if (pick0 === "apart") {
        change[`${at0}.planGone`] = gone(); const own = combat.getFlag(ID, "minds")?.own ?? {};
        /* only a line the fall wrote and nobody has changed since: one the GM set in the meantime stays hers */
        for (const [id, prev] of Object.entries(was0.fell.loosened ?? {})) { const now = own[id]?.discipline; if (now?.by !== "module" || now.pick !== "loose" || !scene.tokens.get(id)) continue;   /* one gone from the map stays as it is (review 5) */
          change[`flags.${ID}.minds.own.${id}.discipline`] = prev && typeof prev === "object" ? whole(prev) : gone(); restored.push(id); }
      }
      change[`flags.${ID}.turns.orders.log.${lineKey(Date.now(), Object.keys(change).length % 36, foundry.utils.randomID(3))}`] = { k: "leaderBack", band: band.key, r: combat.round, at: Date.now(), was: back.id, heir: was0.leader?.token ?? null, pick: heired ? "next" : pick0, restored };
      continue; }
    /* a leader that changed sides (0.30.0, R3-15): "If the leader falls" fires once, as for any fall; it no longer counts as a member, so the
       marked leader reads as gone and a guessed one is silently passed over: the books (`turned`) say who it was */
    const tn = turns(combat).turned?.[band.key] ?? null, lead0 = leaderOf(scene, band, combat), useTurned = !!tn && !tn.done;   /* `done` is written with the fall itself: a later fall of the heir rewrites `fell.was`, which so can't say (0.30.0 review 1) */
    const heir0 = fightBand(combat, band.key)?.leader?.token, f0 = fightBand(combat, band.key)?.fell;
    /* its leader changed sides and the module acted on it with a pick other than Next in line: nobody leads by the guess, so a guessed member's fall
       is no leader's fall (review of 0.33.1; bandlib's `bandPacket` and `orderFacts` read it the same way) */
    if (!useTurned && f0?.state === "turned" && !lead0.took && lead0.tok?.id !== f0.was) continue;
    if (tn && !useTurned && lead0.gone && !(heir0 && !scene.tokens.get(heir0))) continue;   /* already acted on: the mark still points at the one that left; unless the heir has left the map since (0.33.1, review) */
    const lead = useTurned ? { tok: scene.tokens.get(tn.token) ?? null, gone: false } : lead0, state = useTurned ? "turned" : lead.gone ? "gone" : lead.tok ? fellWord(lead.tok) : null; if (!state) continue;
    if (!useTurned && lead.tok?.hidden && !lead.tok.getFlag(ID, "escaped")) continue;
    /* acted on already, unless the one who took over has since left the map: then the next in line is found again (review 13) */
    const was = useTurned ? tn.token : lead.tok?.id ?? "gone", now = fightBand(combat, band.key), heirGone = !!now?.leader?.token && !scene.tokens.get(now.leader.token); if (now?.fell?.was === was && !heirGone && !((["yielded", "turned"].includes(now.fell.state) || state === "turned") && state !== now.fell.state)) continue;   /* one that gave itself up and was later struck down has fallen again (0.29.0 review 2) */
    const members = membersOf(scene, band.key), pick = natureOf(natureLayers(scene, band, combat)).ifLeaderFalls?.pick ?? null;
    /* who struck it down: the blow that took it to 0 hit points, else the last sure blow in its notebook; an enemy of the leader only. One that
       has no label yet gets one here, so the new objective can name it */
    const labels = { ...(turns(combat).labels ?? {}), ...fresh }, dropper = lead.tok && !useTurned ? dropperOf({ dropped: turns(combat).dropped?.[lead.tok.id] ?? null, book: books(combat)[lead.tok.id], labels, isEnemy: id => !!scene.tokens.get(id)?.actor?.isEnemyOf?.(lead.tok.actor) }) : null;
    if (dropper && !dropper.label && pick === "harder") { const f = assignLabels(labels, [dropper.id], "E"); Object.assign(fresh, f); dropper.label = f[dropper.id]; change[`flags.${ID}.turns.labels.${dropper.id}`] = dropper.label; }
    const out = fallOutcome({ pick, state, leaderId: lead.tok?.id ?? null, second: secondOf(scene, band)?.id ?? null, dropper: dropper?.label ?? null,
      members: members.map(t => ({ id: t.id, level: t.actor?.level ?? 0, speaks: spokenLangsOf(t.actor).length > 0, discipline: disciplineOf(scene, t, combat), standing: !fellWord(t) && !(t.hidden && !t.getFlag(ID, "escaped") && !isBelow(t)) })) });
    const at = `flags.${ID}.bands.${band.key}`;
    const own0 = combat.getFlag(ID, "minds")?.own ?? {};   /* what each member the fall makes Loose had in this fight's layer, for a band that re-forms (0.39.9) */
    /* the same leader acted on again (down, then it changed sides while down): the first fall's re-form record stands, since the members it made
       Loose now read Loose and would decide nothing (0.39.11, the close-out test) */
    const keep = now?.fell?.was === was ? now.fell : null, loosened = { ...Object.fromEntries(out.loosen.map(id => [id, own0[id]?.discipline ?? null])), ...(keep?.loosened ?? {}) };
    change[`${at}.fell`] = whole({ was, state, round: combat.round, pick, ...(out.reforms || keep?.reforms ? { reforms: true } : {}), ...(Object.keys(loosened).length ? { loosened } : {}) });
    if (!lead0.took && was !== "gone") change[`${at}.orig`] = was;   /* the leader this fall is of, kept for B-11: the heir hands the band back to it (a later fall of the heir leaves it) */
    if (useTurned) change[`flags.${ID}.turns.turned.${band.key}.done`] = true;
    if (out.leader) { change[`${at}.leader`] = whole({ token: out.leader }); change[`flags.${ID}.turns.orders.last.${band.key}`] = gone(); }   /* the new leader may give its own order on its turn, this round too (R3-2) */
    else if (heirGone) change[`${at}.leader`] = gone();
    if (out.planGone) { change[`${at}.planGone`] = true; for (const t of members) if (ordersOf(combat).heard?.[t.id]) change[`flags.${ID}.turns.orders.heard.${t.id}`] = gone(); }   /* with the plan, the orders that changed it */
    /* the new objective takes the place of whatever the fallen leader last ordered the whole band to do (review 4): orders heard rank above the plan */
    if (out.objective) { change[`${at}.objective`] = out.objective; for (const t of members) if (ordersOf(combat).heard?.[t.id]?.goal) change[`flags.${ID}.turns.orders.heard.${t.id}.goal`] = gone(); }
    for (const id of out.loosen) change[`flags.${ID}.minds.own.${id}.discipline`] = whole({ pick: "loose", text: "", by: "module" });
    for (const id of out.never) change[`flags.${ID}.minds.own.${id}.givesUp`] = whole({ text: NEVER_GIVES_UP, by: "module" });
    change[`flags.${ID}.turns.orders.log.${lineKey(Date.now(), Object.keys(change).length % 36, foundry.utils.randomID(3))}`] = { k: "fell", band: band.key, r: combat.round, at: Date.now(), was, state, pick, leader: out.leader, loosen: out.loosen, objective: out.objective, never: out.never };
  }
  if (Object.keys(change).length) await combat.update(change, { render: false, [ID]: { quiet: true } });
}
/** Who a GM's own order can name (design review 8: gated against the leader's perception, once, when it is given): as for a line she adds to
    its notebook. */
function orderGate(combat, tok, text, labels = labelsFor(combat, tok).labels) {
  const t = turns(combat), ids = [...Object.keys(t.memory?.[tok.id] ?? {}), ...knownAllies(sceneOf(combat), tok).map(a => a.id)];
  return noteForThinker(String(text ?? ""), notePeople(combat, { tokenId: tok.id, labels: Object.fromEntries(ids.filter(id => labels[id]).map(id => [labels[id], id])), packet: { you: { label: labels[tok.id] ?? "it" }, allies: [] } }, labels), 120);
}
/** The fight's labels as they would stand once every creature this leader has perceived has one: { labels, fresh }. Only the runner saves `fresh`
    (when the order is given); another GM's page uses them to show her words as they would be stored. */
function labelsFor(combat, tok) {
  const labels = { ...(turns(combat).labels ?? {}) }, need = Object.keys(turns(combat).memory?.[tok.id] ?? {}).filter(id => !labels[id] && sceneOf(combat).tokens.get(id));
  const fresh = { ...assignLabels(labels, need, "E") }; Object.assign(labels, fresh);
  /* itself and its allies too (review 2: "protect the shaman" in a fight where no packet has given out labels yet) */
  const own = { ...assignLabels(labels, [tok.id, ...knownAllies(sceneOf(combat), tok).map(a => a.id)], "M") }; Object.assign(labels, own, fresh);
  return { labels, fresh: { ...fresh, ...own } };
}
/** The Give orders box, on any GM's page (R3-5): whether this creature may give an order now, the kinds whose job it can change, the creatures it
    perceives this round (for "Everyone on that one"), who would hear it, and how her own words would be stored. Null for a creature that leads
    no band. order: what the box holds now ({ part, targetId, at, job, text, say }), or nothing. */
export function orderPreview(combat, tokenId, order = null) {
  const tok = sceneOf(combat)?.tokens.get(tokenId), f = tok ? orderFacts(combat, tok) : null; if (!f?.leads) return null;
  const ctx = orderCtx(combat, tok), t = turns(combat), mem = t.memory?.[tokenId] ?? {}, o = ordersOf(combat);
  const targets = Object.entries(mem).filter(([, m]) => m?.round === combat.round).map(([id]) => sceneOf(combat).tokens.get(id)).filter(x => x?.actor && !x.hidden && x.actor.isEnemyOf?.(tok.actor)).map(x => ({ id: x.id, name: x.name }));
  const lf = labelsFor(combat, tok), back = Object.fromEntries(Object.entries(lf.labels).map(([id, l]) => [l, sceneOf(combat).tokens.get(id)?.name ?? l]));
  const g0 = order?.text ? orderGate(combat, tok, order.text, lf.labels) : null, gate = g0 ? { ...g0, shown: g0.text.replace(/\b[EM]\d{1,3}\b/g, l => back[l] ?? l) } : null, last = bandLog(combat).filter(e => e.k === "order" && e.band === f.band.key).at(-1) ?? null;
  /* the creatures this order would name: the one picked, or the labels her own words came to */
  const named = order?.targetId ? [order.targetId] : g0 ? [...new Set(g0.text.match(/\b[EM]\d{1,3}\b/g) ?? [])].map(l => Object.keys(lf.labels).find(id => lf.labels[id] === l)).filter(Boolean) : [];
  return { can: ctx, band: f.band.name, jobs: ctx.jobs, targets, hearers: hearersOf(combat, tok, f, named), gate, refusal: gate ? noteRefusal(gate, tok.name, "order") || null : null,
    pending: !!o.pending?.[f.band.key], refused: o.refused?.[f.band.key]?.round === combat.round ? o.refused[f.band.key].why ?? null : null, last: last?.r === combat.round ? last : null, square: squareOf(tok, sceneOf(combat)), langName };
}
/** The GM gives an order as the leader she plays (R3-5). It waits on the flag for the runner, which works out who hears it on the fight's own map,
    exactly as for an order from a plan. order: { part, targetId (a token), at ([x, y]), job (a kind's id), text (her own words for the objective
    or a job), say (the sentence said aloud, for chat and the History) }. */
export async function giveOrder(combat, tokenId, order = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const tok = sceneOf(combat)?.tokens.get(tokenId), f = tok ? orderFacts(combat, tok) : null; if (!f?.leads) throw new Error(`${tok?.name ?? "That creature"} doesn't lead a band.`);
  const ctx = orderCtx(combat, tok); if (!ctx.ok) throw new Error(`${tok.name} can't give an order now: ${ctx.why}.`);
  const away = runnerProblem(); if (away) throw new Error(away);   /* nobody to give it: say so now, as a Change does (review 5) */
  if (order.text) { const bad = noteRefusal(orderGate(combat, tok, order.text), tok.name, "order"); if (bad) throw new Error(bad); }
  const c = cleanOrder({ ...order, text: order.text ? "x" : "", target: order.targetId ? "E1" : null }, { gm: true }); if (!c.ok) throw new Error(c.reason.replace(/^an order/, "An order"));
  if (c.order.job && !ctx.jobs.some(j => j.id === c.order.job)) throw new Error("Its band has no such kind.");
  await saveTurns(combat, { [`orders.pending.${f.band.key}`]: whole(toPending(order, { from: tokenId, round: combat.round, ts: Date.now() })), [`orders.refused.${f.band.key}`]: null });
}
/** Her call on who hears this round's order ("for what the module can't know"): v "yes" | "no", or null to leave it to the module again. */
export async function setHearCall(combat, tokenId, v) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  await saveTurns(combat, { [`orders.calls.${tokenId}`]: v === "yes" || v === "no" ? whole({ v, round: combat.round }) : gone() });
}
const pendingNow = new Set();
/** The runner picks up an order from the GM's box: the creature she named gets a label if it has none, her own words go through the name gate,
    and the order is given like any other. A refusal is written where the box shows it. */
async function runPending(combat) {
  if (!isRunner()) return;
  for (const [key, p] of Object.entries(ordersOf(combat).pending ?? {})) {
    const lock = `${combat.id}.${key}`; if (!p || pendingNow.has(lock)) continue; pendingNow.add(lock);
    let release = null; try {
      const refuse = why => saveTurns(combat, { [`orders.pending.${key}`]: gone(), [`orders.refused.${key}`]: whole({ why, round: combat.round, at: Date.now() }) });
      const lead = sceneOf(combat).tokens.get(p.from); if (!lead) { await refuse("its leader is gone"); continue; }
      if (p.round !== combat.round) { await refuse("the round moved on before it was given"); continue; }
      release = takeFloor(lead); if (!await ensureScene(combat, lead)) { await refuse(cantOpen()); continue; }
      await booked(async () => { try {   /* labels are given out one writer at a time (as for the notebooks); the queue swallows an error, so it is caught here and told to the box */
        await packetsDone();
        const { labels, fresh } = labelsFor(combat, lead), target = p.targetId ? sceneOf(combat).tokens.get(p.targetId) : null;
        if (p.targetId && !target) return refuse("that creature is gone");
        if (target && !(turns(combat).memory?.[lead.id]?.[target.id]?.round === combat.round) && !target.actor?.isAllyOf?.(lead.actor)) return refuse(`${lead.name} doesn't perceive that creature this round`);
        if (target && !labels[target.id]) { const f = assignLabels(labels, [target.id], target.actor?.isAllyOf?.(lead.actor) ? "M" : "E"); Object.assign(fresh, f); Object.assign(labels, f); }
        let text = ""; if (p.text) { const g = orderGate(combat, lead, p.text, labels), bad = noteRefusal(g, lead.name, "order"); if (bad) return refuse(bad); text = g.text; }
        const c = fromPending(p, { text, target: target ? labels[target.id] : null }); if (!c.ok) return refuse(c.reason);
        if (Object.keys(fresh).length) await saveTurns(combat, Object.fromEntries(Object.entries(fresh).map(([k, v]) => [`labels.${k}`, v])));
        const out = orderOut(combat, lead, c.order, { by: "gm" }); if (!out.ok) return refuse(out.why);
        await saveTurns(combat, { ...out.change, [`orders.pending.${key}`]: gone(), [`orders.refused.${key}`]: null });
        const msg = await orderChat(combat, lead, out.entry).catch(e => { console.warn(`${ID} | order chat`, e); return null; });
        if (msg) await saveTurns(combat, { [`orders.log.${out.key}.msg`]: msg });
      } catch (e) { console.error(`${ID} | order`, e); await refuse(`something went wrong (${e.message})`).catch(() => {}); } });
    } catch (e) { console.error(`${ID} | order`, e); await saveTurns(combat, { [`orders.pending.${key}`]: gone(), [`orders.refused.${key}`]: whole({ why: e.message, round: combat.round, at: Date.now() }) }).catch(() => {}); }
    finally { release?.(); pendingNow.delete(lock); }
  }
}
/** For the cards (any GM's page): what a creature's card says about orders. For the leader of a band: who would hear an order now. For a member:
    this round's order (heard, or missed and why) and how firmly it holds. Null when there is nothing to say. */
export function orderCard(combat, tokenId, order = null) {
  const tok = sceneOf(combat)?.tokens.get(tokenId), f = tok ? orderFacts(combat, tok) : null; if (!f) return null;
  const n = namer(turns(combat).labels ?? {}, Object.fromEntries(sceneOf(combat).tokens.contents.map(x => [x.id, x.name])));
  /* `order`: the order its plan still holds (a step's own `order`), so the hearers can be told apart by who has seen the creature it names */
  const lab = turns(combat).labels ?? {}, namedId = order?.target ? Object.keys(lab).find(id => lab[id] === order.target) : null;
  if (f.leads) return { leads: true, band: f.band.name, hearers: hearersOf(combat, tok, f, namedId ? [namedId] : []), langName };
  const line = roundLine(bandLog(combat).filter(e => e.band === f.band.key), tokenId, combat.round); if (!line) return null;
  return { leads: false, heard: line.heard, why: line.why ?? null, words: n.named(line.entry.words ?? ""), holds: holdWords(disciplineOf(sceneOf(combat), tok, combat), P(tok, combat)) };
}
/** The band log in the GM's words, for the History: [{ key, r, k, by, from, text, msg }]. */
export function bandLogWords(combat) {
  const scene = sceneOf(combat), names = Object.fromEntries((scene?.tokens.contents ?? []).map(x => [x.id, x.name])), n = namer(turns(combat).labels ?? {}, names), bands = new Map(bandsOf(scene).map(b => [b.key, b.name]));
  return bandLog(combat).map(e => ({ key: e.key, r: e.r, k: e.k, by: e.by ?? null, from: e.from ?? e.was ?? e.tok ?? null, msg: e.msg ?? null, text: logWords(e, { nameOf: id => names[id] ?? "a creature that is gone", named: n.named, langName, bandName: bands.get(e.band) ?? "", formsOf: id => P(scene?.tokens.get(id), combat) }) }));
}
/* ---------- speech to the party and yielding (0.29.0, monster minds release 3, tier 3c; docs/features/speech.md) ---------- */
/* On the turns flag: `speech.last.<token>` (the round it last spoke in). On the token: `yielded` ({ round, at, combat, words, lang }: it stands
   down until the GM answers), `prisoner` (its yield was accepted: out of the tracker, still on the map) and `yieldOver` ({ round, how, combat }:
   an earlier yield of this fight that ended, so it doesn't yield again). The log lines share the band log (`orders.log`). */
function speechCtx(combat, tok) {
  const a = tok.actor, over = tok.getFlag(ID, "yieldOver");
  return speechFor({ forms: P(tok, combat), party: onParty(a), cantAct: cantAct(a), langs: spokenLangsOf(a), below: isBelow(tok), round: combat.round, last: turns(combat).speech?.last?.[tok.id] ?? null, yielded: !!yieldOf(tok), over: over?.combat === combat.id ? over : null });
}
/** Names for a line players read: a creature the GM has hidden is "someone", one whose name doesn't show is "a creature". */
const playerNamer = combat => namer(turns(combat).labels ?? {}, Object.fromEntries(sceneOf(combat).tokens.contents.map(x => [x.id, x.hidden || (!x.actor?.hasPlayerOwner && unseenByParty(x)) ? "someone" : x.actor?.hasPlayerOwner ? x.name : moverName(x) === "A creature" ? "a creature" : x.name])));
/** An order in words a player may read (review 3): labels as players' names, the kind it names as "some of its band" (a kind's name can be a
    hidden creature's), and nothing at all for an order in the GM's own words. */
function playerWords(combat, lead, entry) {
  if (!entry?.o || entry.o.text) return null;
  const kind = entry.o.job ? orderFacts(combat, lead)?.groups.find(g => g.id === entry.o.job)?.name ?? "" : "";
  const words = kind ? String(entry.words ?? "").replace(`the job of ${kind} now`, "the job of some of its band now") : String(entry.words ?? "");
  return entry.o.job && !words.includes("some of its band") ? null : playerNamer(combat).named(words);
}
/** Is the speaker out of the party's sight: hidden by the GM, or hidden from or undetected by every player's character on the map (review 10)? */
function unseenByParty(tok) {
  if (tok.hidden) return true;
  const pcs = tok.parent.tokens.contents.filter(t => !t.hidden && t.actor?.isOfType?.("character") && t.actor.hasPlayerOwner); if (!pcs.length) return false;
  const from = new Set(hiddenFromWho(tok, { any: true }).map(t => t.id)); return pcs.every(p => from.has(p.id));
}
/** The languages of the characters this user owns: those in a fight that is going, else the user's own character. Read only in that player's
    browser, to choose what a line shows (R3-4); it never goes to a thinker. */
function myLanguages() {
  const mine = game.combats.filter(c => c.started).flatMap(c => c.combatants.contents).map(c => c.actor).filter(a => a?.isOfType?.("character") && a.testUserPermission?.(game.user, "OWNER"));
  const list = mine.length ? mine : [game.user.character].filter(Boolean);
  return [...new Set(list)].map(a => langsOf(a));
}
/** How many of the party's characters in the fight understand a language, for the GM's line: [n, m], or null with no fight on that scene. */
function partyUnderstands(sceneId, lang) {
  const combat = fightOn(sceneId); if (!combat) return null;
  const party = [...new Set(combat.combatants.contents.map(c => c.actor).filter(a => a?.isOfType?.("character") && a.alliance === "party"))];
  return [party.filter(a => langsOf(a).includes(lang)).length, party.length];
}
/** The line in chat (R3-7, R3-4): one public message. It stores what a player who doesn't know the language reads; each browser's render hook
    shows the words to a GM and to a player whose character knows the language (`onRenderSay`). A monster the GM has hidden speaks as "A voice"
    (Rhea, 2026-11-11). Out: the message's id, or null when there is nothing a player may see (a hidden monster yielding without words). */
async function sayChat(combat, tok, flag) {
  const content = sayHtml(flag, {}, P(tok, combat)); if (!content) return null;
  const speaker = flag.voice ? { scene: sceneOf(combat).id, actor: null, token: null, alias: "A voice" } : ChatMessage.implementation.getSpeaker({ token: tok });
  const m = await ChatMessage.implementation.create({ speaker, whisper: [], blind: false, content, flags: { [ID]: { say: flag } } });
  return m?.id ?? null;
}
/** A spoken line as this browser shows it: a GM reads the words, who and how many of the party understood; a player reads the words when a
    character of theirs knows the language. */
export function onRenderSay(message, html) {
  const s = message.getFlag?.(ID, "say"); if (!s || !message.author?.isGM) return;
  const body = html.querySelector?.(".message-content"); if (!body) return;
  if (game.user.isGM) body.innerHTML = sayHtml(s, { gm: true, understood: s.lang ? partyUnderstands(message.speaker?.scene, s.lang) : null }, P(game.scenes.get(message.speaker?.scene)?.tokens.get(message.speaker?.token)));
  else if (understands(myLanguages(), s.lang)) body.innerHTML = sayHtml(s, { knows: true }, P(game.scenes.get(message.speaker?.scene)?.tokens.get(message.speaker?.token)));
}
/** The `say` step: speech, so no roll. The step's record and the round's sentence are one write; a yield then marks the token (written again
    after a reload that fell between the two) and the turn ends. */
async function runSay(combat, id, i, step, tok) {
  const rec = request(combat, id).log?.[i] ?? {}, isYield = step.intent === "yield", mark = () => tok.setFlag(ID, "yielded", { round: combat.round, at: Date.now(), combat: combat.id, words: rec.words !== undefined ? rec.words : step.say ?? null, lang: rec.lang ?? null });   /* the words as said (0.60.0, EB-50): a creature that couldn't speak said none; a log from before 0.60.0 has none kept (review 5) */
  if (rec.skipped) return "next";
  if (rec.said) { if (isYield && rec.yielded && !yieldOf(tok) && tok.getFlag(ID, "yieldOver")?.combat !== combat.id && !prisonerOf(tok)) await mark(); return isYield && rec.yielded ? "yielded" : "next"; }
  if (!stepGate("say", id)) return "stopped";
  const ctx = speechCtx(combat, tok), why = isYield ? (ctx.yield.ok ? null : ctx.yield.why) : (ctx.say.ok ? null : ctx.say.why);
  if (why) { await save(combat, id, { log: { [i]: { skipped: why } }, note: joinNote(combat, id, `${tok.name} ${isYield ? "didn't yield" : "said nothing"}: ${why}.`) }); return "next"; }
  const words = ctx.say.ok ? step.say ?? "" : "", lang = words ? speechLanguage(spokenLangsOf(tok.actor)) : null;
  const gesture = isYield ? gestureWords({ armed: heldItems(tok.actor).length > 0, forms: P(tok, combat) }) : null;
  await saveTurns(combat, { [`requests.${id}.log.${i}`]: { said: true, words: words || null, ...(lang ? { lang, langName: langName(lang) } : {}), ...(isYield ? { yielded: true } : {}) }, ...(words ? { [`speech.last.${tok.id}`]: combat.round } : {}), [`requests.${id}.since`]: clock() });
  if (isYield) await tok.setFlag(ID, "yielded", { round: combat.round, at: Date.now(), combat: combat.id, words: words || null, lang });
  const msg = await sayChat(combat, tok, { words, lang, langName: lang ? langName(lang) : null, intent: step.intent, gesture, voice: unseenByParty(tok), who: tok.name }).catch(e => { console.warn(`${ID} | say chat`, e); return null; });
  if (msg) await save(combat, id, { log: { [i]: { message: msg } } });
  return isYield ? "yielded" : "next";
}
/** A yielded monster's turn (design review 3): the module passes it. One request says so, for the card and the History; nothing is asked of the
    thinker. The turn then ends by itself, Auto or not (her sample: "its turns pass on their own"). */
async function passTurn(combat, combatant, tok, why = "yielded") {
  const round = combat.round, key = `${combat.id}.${round}.${combatant.id}`; if (starting.has(key)) return;
  const still = () => passesStill(combat, tok, why);   /* 0.30.0: an animal whose handler's command failed does nothing too */
  const had = Object.entries(turns(combat).requests).filter(([, r]) => !r.reaction && r.combatantId === combatant.id && r.round === round && !r.delayed);
  /* this turn is already passing, or is the one it yielded on: the timer lives on this page only, so a reload starts it again (review 5) */
  if (had.length) { const p = had.find(([, r]) => (r.passed || r.yielded) && r.state === "done"); if (p) passAfter(combat, p[0]);
    /* she played this turn and yielded from her box (0.32.0, review 4): the runner's timer died with a reload, so the turn is ended here */
    else if (why === "yielded" && bandLog(combat).some(e => e.k === "gave" && e.tok === tok.id && e.r === round)) endYieldTurn(combat, tok, combatant.id, round);
    return; }
  starting.add(key); let again = false;
  try {
    const settled = await settle(combat, combatant);   /* its start-of-turn effects first, as for any turn */
    if (!game.combats.has(combat.id) || combat.combatant?.id !== combatant.id || combat.round !== round) return;
    if (!still()) { again = true; return; }   /* its yield ended while this waited (review 4): the turn is asked for after all */
    const id = foundry.utils.randomID(8), c = why === "command" ? turns(combat).commands?.[tok.id] : null, by = c ? sceneOf(combat).tokens.get(c.by)?.name ?? "its handler" : "";
    await save(combat, id, { state: "done", passed: why, combatantId: combatant.id, tokenId: tok.id, round, turn: combat.turn, at: Date.now(), settled, log: {}, labels: {}, steps: [], pos: 0, note: why === "down" ? `${tok.name} is ${tok.actor?.hasCondition?.("dying") ? `dying ${tok.actor.getCondition?.("dying")?.value ?? ""}`.trim() : "at 0 HP"} and can't act: {their} turn passes${tok.actor?.hasCondition?.("dying") ? " after {their} recovery check" : ""}.` : why === "asleep" ? `${tok.name} is asleep and didn't wake (${wakeLine(turns(combat).wakes?.[`${round}-${combatant.id}`])}): {their} turn passes.` : why === "command" ? `${tok.name}: {their} handler's command failed (${by}, Nature ${c?.total} vs Will DC ${c?.dc}); {they} {does|do} nothing this turn (turn passed).` : `${tok.name} has yielded and stands down: {their} turn passes. Accepted or Fight on is yours to press on {their} row.` });
    passAfter(combat, id);
  } finally { starting.delete(key); if (again) onTurnChange(combat).catch(e => console.error(`${ID} | turn`, e)); }
}
/** End a stood-down monster's turn, END_MS after it began to pass, once the game is unpaused, if it is still its turn and it still stands down. */
function passAfter(combat, requestId) {
  const r = request(combat, requestId), tok = sceneOf(combat)?.tokens.get(r?.tokenId), key = `${combat.id}.${r?.round}.${r?.combatantId}`;
  if (!r || !tok || ending.has(key)) return;
  ending.add(key);
  setTimeout(async () => {
    try {
      while (game.paused && game.combats.has(combat.id)) await new Promise(r => setTimeout(r, 300));   /* 0.58.0 (EB-54): a fight deleted meanwhile ends the wait */
      if (!game.combats.has(combat.id) || !isRunner() || !combat.started || combat.round !== r.round || combat.combatant?.id !== r.combatantId || currentRequest(combat) || request(combat, requestId)?.state === "manual" || !passesStill(combat, tok, r.passed)) return;   /* 0.54.0 (EB-36): Play it myself pressed meanwhile: hers to end */
      await combat.nextTurn();
    } catch (e) { console.error(`${ID} | passing the turn`, e); } finally { ending.delete(key); }
  }, END_MS);
}
const speechLog = (combat, entry) => ({ [`orders.log.${lineKey(Date.now(), 0, foundry.utils.randomID(3))}`]: { r: combat.round, at: Date.now(), ...entry } });
/** Its open requests, closed with a note (as Let them get away closes the one that fled). */
function closeRequests(combat, tokenId, note) {   /* a reaction still being rolled is left to finish and close itself (0.60.0, EB-47) */
  const change = {}; for (const [id, r] of Object.entries(turns(combat).requests ?? {})) if (r?.tokenId === tokenId && r.state !== "done" && !(r.reaction && (r.state === "running" || running.has(id)))) { change[`requests.${id}.state`] = "done"; change[`requests.${id}.go`] = false; change[`requests.${id}.note`] = [r.note, note].filter(Boolean).join(" "); }
  return change;
}
/** Accepted (Rhea, R3-7): the monster is a prisoner. It leaves the tracker and stays on the map, shown, with its HP and conditions; nothing is
    deleted but its combatant. Any GM may press it. */
export async function acceptYield(combat, tokenId) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const tok = sceneOf(combat)?.tokens.get(tokenId), y = tok ? yieldOf(tok) : null; if (!tok) throw new Error("Its token is gone.");
  if (prisonerOf(tok)) throw new Error("Already done."); if (!y) throw new Error("That monster hasn't yielded.");
  const combatant = combat.combatants.find(c => tidOf(c) === tok.id), at = Date.now();
  /* the token first; cut off after it, the monster still reads as yielded (a prisoner in the tracker) and Accepted finishes the rest (review 1) */
  await tok.update({ [`flags.${ID}.yielded`]: gone(), [`flags.${ID}.prisoner`]: { round: combat.round, at, combat: combat.id, yielded: y.round, words: y.words ?? null, lang: y.lang ?? null } });
  await saveTurns(combat, { ...closeRequests(combat, tok.id, pro(`${tok.name}'s yield was accepted: {they} {is|are} a prisoner, out of the fight.`, P(tok, combat))), ...speechLog(combat, { k: "accepted", tok: tok.id }) });
  /* deleting the current combatant hands the turn on by itself (core, 14.370): never nextTurn first. Another GM's press may have deleted it already. */
  if (combatant && combat.combatants.has(combatant.id)) await combat.deleteEmbeddedDocuments("Combatant", [combatant.id]).catch(e => { if (combat.combatants.has(combatant.id)) throw e; });
  return { name: tok.name };
}
/** A yield ends without a prisoner: "refused" (Fight on: the party refuses), "own" (Play it myself: the GM plays it, and its Angel tick goes),
    "struck" (an enemy's blow after it yielded; the runner's own call). It goes back to its own mind and doesn't yield again in this fight. */
async function endYield(combat, tok, how, by = null) {
  if (!yieldOf(tok)) return false;
  await tok.update({ [`flags.${ID}.yielded`]: gone(), [`flags.${ID}.prisoner`]: gone(), [`flags.${ID}.yieldOver`]: { round: combat.round, how, combat: combat.id }, ...(how === "own" ? { [`flags.${ID}.run`]: false, [`flags.${ID}.auto`]: false } : {}) });
  /* ended on the very turn it yielded (review 6): that turn's plan is over and nothing passes it now, so the card says who ends it */
  const mine = Object.entries(turns(combat).requests ?? {}).find(([, r]) => r?.yielded && r.tokenId === tok.id && r.round === combat.round && tidOf(combat.combatant) === tok.id);
  await saveTurns(combat, { ...speechLog(combat, { k: how === "refused" ? "fighton" : how, tok: tok.id, ...(by ? { by } : {}) }), ...(mine ? { [`requests.${mine[0]}.note`]: [mine[1].note, `{Their} yield ended on the turn it was made: this turn is over (end it yourself), and {they} {acts|act} again on {their} next turn.`].filter(Boolean).join(" ") } : {}) });
  return true;
}
export async function refuseYield(combat, tokenId, { own = false } = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const tok = sceneOf(combat)?.tokens.get(tokenId); if (!tok) throw new Error("Its token is gone.");
  if (!await endYield(combat, tok, own ? "own" : "refused")) throw new Error("That monster hasn't yielded.");
  return { name: tok.name };
}
/** Back in the fight: a prisoner joins again where it stands and rolls initiative, as a monster brought back does. */
export async function backInFight(combat, tokenId) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const tok = sceneOf(combat)?.tokens.get(tokenId); if (!tok || !prisonerOf(tok)) throw new Error("That monster isn't a prisoner of this fight.");
  if (combat.combatants.some(c => tidOf(c) === tok.id)) throw new Error("It is already in the fight.");
  /* the combatant first (review 7): cut off after it, the monster reads as yielded with its buttons, never as nothing at all */
  const c = await joinFight(combat, tok);
  await tok.update({ [`flags.${ID}.prisoner`]: gone(), [`flags.${ID}.yieldOver`]: { round: combat.round, how: "back", combat: combat.id } });
  /* 0.59.0 (EB-48): rolled from any GM's page, where the runner's turn guard (`keepTurn`) doesn't run: the creature whose turn it is keeps it, put
     back as core's own initiative roll does (no turn events), the way `saveTurn` saves it */
  const upNow = combat.started ? combat.combatant?.id ?? null : null, round0 = combat.round;
  if (c) await combat.rollInitiative([c.id], { skipDialog: true });
  /* always written: core keeps the turn in each page's copy only (`combatTurn`) and the server may still hold the old index (foundry-traps, section 8) */
  if (upNow && game.combats.has(combat.id) && combat.round === round0) { const at = combat.turns.findIndex(x => x.id === upNow); if (at >= 0) await combat.update({ turn: at }, { diff: false, turnEvents: false, [ID]: { keptTurn: true } }); }
  await saveTurns(combat, speechLog(combat, { k: "back", tok: tok.id }));
  return { name: tok.name, initiative: c?.initiative ?? null };
}
/* ---------- her Speak / Yield box (0.32.0; Rhea's q-19, samples approved 2026-11-12: "That looks ok") ---------- */
/* On the card of a monster she plays herself: one sentence to the party, shown by languages as Angel's are, or Yield (it stands down with Accepted
   and Fight on, the same as a yield Angel plans). Her press waits on the turns flag (`speech.pending.<token>`) for the runner, as her Give orders
   box does, so the line, the yield, the allies' notebooks and the end of the turn are done on the page that does them for Angel's monsters. */
const speakingNow = new Set();
/** The box, on any GM's page: null when there is no box (no fight, not its turn, a creature Angel runs, the party's side, one that stands down).
    Out: { id, name, can: { say, yield }, langs: [{ slug, name }], lang, party: [{ name, langs }], voice, pending, refused, last }. */
export function speakPreview(combat, tokenId) {
  const tok = sceneOf(combat)?.tokens.get(tokenId); if (!tok || !combat.started || tidOf(combat.combatant) !== tok.id || !runnable(tok)) return null;
  if (onParty(tok.actor) || partyMember(tok.actor) || yieldOf(tok)) return null;
  if (tok.getFlag(ID, "run") && !tookTurn(turns(combat).requests, combat.round, combat.combatant?.id)) return null;   /* Angel's, until she takes the turn with Play it myself */
  const ctx = speechCtx(combat, tok), langs = spokenLangsOf(tok.actor), sp = turns(combat).speech ?? {};
  const party = [...new Set(combat.combatants.contents.map(c => c.actor).filter(a => a?.isOfType?.("character") && a.alliance === "party"))].map(a => ({ name: a.name, langs: langsOf(a) }));
  const last = bandLog(combat).filter(e => (e.k === "said" || e.k === "gave") && e.tok === tok.id && e.r === combat.round).at(-1) ?? null;
  const refused = sp.refused?.[tok.id]?.round === combat.round ? sp.refused[tok.id].why ?? null : null;
  return { id: tok.id, name: tok.name, can: ctx, langs: langs.map(slug => ({ slug, name: langName(slug) })), lang: speechLanguage(langs), party, voice: unseenByParty(tok), pending: !!sp.pending?.[tok.id], refused, last,
    sign: gestureWords({ armed: heldItems(tok.actor).length > 0, forms: P(tok, combat) }) };
}
/** Her press: Speak (words, lang) or Yield (words optional). Checked here so the box answers at once; the runner checks again when it says it. */
export async function gmSpeak(combat, tokenId, { words = "", lang = null, yield: gives = false } = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const p = speakPreview(combat, tokenId); if (!p) throw new Error("That creature can't speak through this box now.");
  const tok = sceneOf(combat).tokens.get(tokenId), forms = P(tok, combat), gate = gives ? p.can.yield : p.can.say;
  if (!gate.ok) throw new Error(`${tok.name} can't ${gives ? "yield" : "speak"} now: ${gate.why}.`);
  const c = cleanGmSay({ words: gives && !p.can.say.ok ? "" : words, lang, yield: gives }, spokenLangsOf(tok.actor), forms); if (!c.ok) throw new Error(c.why);
  if (p.pending) throw new Error("A line is already waiting to be said.");   /* review 5: a second press would wipe out the first */
  const away = runnerProblem(); if (away) throw new Error(away);   /* nobody to say it: told now, as for her orders */
  await saveTurns(combat, { [`speech.pending.${tok.id}`]: whole({ words: c.words, lang: c.lang, yield: !!gives, round: combat.round, ts: Date.now() }), [`speech.refused.${tok.id}`]: gone() });
}
/** Her press taken back while it waits for the runner (review 6: a runner that went away left the box with no buttons). */
export async function cancelSpeak(combat, tokenId) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  await saveTurns(combat, { [`speech.pending.${tokenId}`]: gone() });
}
/** The runner says her line: the round's sentence and the log line in one write, the token marked for a yield, the chat line, the allies'
    notebooks for a yield, and a yield ends the turn (waiting out the game's pause). A refusal is written where the box shows it. */
async function runSpeech(combat) {
  if (!isRunner()) return;
  for (const [tokenId, p] of Object.entries(turns(combat).speech?.pending ?? {})) {
    const lock = `${combat.id}.${tokenId}`; if (!p || speakingNow.has(lock)) continue; speakingNow.add(lock);
    const refuse = why => saveTurns(combat, { [`speech.pending.${tokenId}`]: gone(), [`speech.refused.${tokenId}`]: whole({ why, round: combat.round, at: Date.now() }) });
    let release = null; try {
      const tok = sceneOf(combat).tokens.get(tokenId); if (!tok) { await refuse("its token is gone"); continue; }
      if (p.round !== combat.round || tidOf(combat.combatant) !== tok.id) { await refuse("the turn moved on before it was said"); continue; }
      const cid = combat.combatant.id;   /* whose turn a yield ends: read before anything waits (review 1) */
      /* a yield cut off after its token mark (a reload): this press marked it, so it carries on from there (review 3) */
      const y0 = tok.getFlag(ID, "yielded"), resumed = p.yield && yieldOf(tok)?.combat === combat.id && y0?.round === p.round && (y0?.at ?? 0) >= (p.ts ?? Infinity) - 30000;   /* p.ts is the pressing page's clock, y0.at the runner's: 30 s of leeway (0.33.1, review); her box can't press over a yield already standing */
      const ctx = speechCtx(combat, tok), gate = p.yield ? ctx.yield : ctx.say; if (!gate.ok && !resumed) { await refuse(gate.why); continue; }
      release = takeFloor(tok); if (!await ensureScene(combat, tok)) { await refuse(cantOpen()); continue; }
      const words = p.words && (ctx.say.ok || resumed) ? String(p.words) : "", lang = words ? (spokenLangsOf(tok.actor).includes(p.lang) ? p.lang : speechLanguage(spokenLangsOf(tok.actor))) : null, ln = lang ? langName(lang) : null;
      /* giving itself up shows it, as a planned yield does (0.29.0 review 10); speaking keeps it hidden */
      let shown = ""; if (p.yield && !resumed) shown = await showYielder(combat, tok).catch(e => { console.warn(`${ID} | out of hiding`, e); return ""; });
      /* the token first: cut off after it, the press is still waiting and `resumed` finishes it; the other way round left a logged yield that wasn't one */
      if (p.yield && !resumed) await tok.setFlag(ID, "yielded", { round: combat.round, at: Date.now(), combat: combat.id, words: words || null, lang });
      const key = lineKey(Date.now(), 0, foundry.utils.randomID(3)), entry = { r: combat.round, at: Date.now(), k: p.yield ? "gave" : "said", tok: tok.id, by: "gm", ...(words ? { words } : {}), ...(lang ? { lang, langName: ln } : {}), ...(shown ? { shown } : {}) };
      await saveTurns(combat, { [`orders.log.${key}`]: entry, ...(words ? { [`speech.last.${tok.id}`]: combat.round } : {}), [`speech.pending.${tokenId}`]: gone(), [`speech.refused.${tokenId}`]: gone() });
      if (p.yield) noteEvent(combat, { kind: "deed", pre: "gave itself up", hasTarget: false }, tok);
      const gesture = p.yield ? gestureWords({ armed: heldItems(tok.actor).length > 0, forms: P(tok, combat) }) : null;
      const msg = await sayChat(combat, tok, { words, lang, langName: ln, intent: p.yield ? "yield" : "gm", gesture, voice: unseenByParty(tok), who: tok.name }).catch(e => { console.warn(`${ID} | say chat`, e); return null; });
      if (msg) await saveTurns(combat, { [`orders.log.${key}.msg`]: msg });
      if (p.yield) endYieldTurn(combat, tok, cid);
    } catch (e) { console.error(`${ID} | speech`, e); await refuse(`something went wrong (${e.message})`).catch(() => {}); }
    finally { release?.(); speakingNow.delete(lock); }
  }
}
/** A yield from her box brings it out of hiding (Visioner), as any action but Hide, Sneak or Step does; out: a line for her, or "". */
async function showYielder(combat, tok) {
  if (turns(combat).stealth?.[tok.id]) await saveTurns(combat, { [`stealth.${tok.id}`]: gone() });
  const who = hiddenFromWho(tok).filter(t => nameable(tok, t)), all = hiddenFromWho(tok, { allies: true }); if (!all.length) return "";
  const vis = visionerApi();
  if (avsOn()) {   /* 0.51.0 (W6): its hiding goes, and Visioner reads each pair afresh (still hidden in the dark from a creature that can't see there) */
    const p = await avsTools(); if (!p) return who.length ? `${tok.name} ${pro("was hidden; check who sees {them} now in Visioner's manager.", P(tok, combat))}` : "";
    const was = new Map(all.map(t => [t.id, stateOf(t, tok)]));
    for (const t of all) { try { await p.om.removeOverride(t.id, tok.id); } catch (e) { console.warn(`${ID} | out of hiding`, e); } }
    if (!who.length) return "";
    const seen = []; for (const t of who) { const n = await freshState(t, tok, was.get(t.id)); if (n && !HIDDEN.includes(n)) seen.push(t); }
    return `${tok.name} was hidden from ${listWords(who.map(t => t.name))}; ${pro(`giving {themself} up shows {them}${seen.length ? ` to ${listWords(seen.map(t => t.name))}` : ", though it is too dark there to see {them}"}.`, P(tok, combat))}`;
  }
  for (const t of all) await vis.setVisibility(t.id, tok.id, "observed");
  if (!who.length) return "";
  return `${tok.name} was hidden from ${listWords(who.map(t => t.name))}; ${pro("giving {themself} up makes {them} observed by them.", P(tok, combat))}`;
}
/** Her Yield ends its turn ("Yield ends its turn", her sample), once the game is unpaused, if it is still its turn and it still stands down. */
function endYieldTurn(combat, tok, cid, round = combat.round) {
  const key = `${combat.id}.${round}.${cid}`; if (ending.has(key)) return; ending.add(key);   /* one end a turn, shared with passAfter */
  setTimeout(async () => {
    try { while (game.paused) await new Promise(r => setTimeout(r, 300));
      if (combat.started && combat.round === round && combat.combatant?.id === cid && tidOf(combat.combatant) === tok.id && yieldOf(tok)) await combat.nextTurn();
    } catch (e) { console.error(`${ID} | ending a yielded turn`, e); } finally { ending.delete(key); }
  }, 300);
}
/** For the window: who stands down now ([{ id, name, round, words, lang }]) and this fight's prisoners ([{ id, name, round }]). */
export function yieldedList(combat) {
  return (combat?.combatants.contents ?? []).map(c => c.token).filter(t => t && yieldOf(t)?.combat === combat.id).map(t => { const y = yieldOf(t); return { id: t.id, name: t.name, round: y.round, words: y.words ?? null, lang: y.lang ? langName(y.lang) : null }; });
}
export function prisonerList(combat) {
  return (sceneOf(combat)?.tokens.contents ?? []).filter(t => prisonerOf(t)?.combat === combat.id && !combat.combatants.some(c => tidOf(c) === t.id)).map(t => ({ id: t.id, name: t.name, round: prisonerOf(t).round, at: prisonerOf(t).at })).sort((a, b) => b.at - a.at);
}
/** What a monster's allies saw it do, from a step the module carried out. Strikes come from their cards; a plain move says nothing
    its allies' own packets don't (they know where it is); Hide and Sneak are secret. */
function noteDeed(combat, tok, step, rec = {}, r = null) {
  const target = step.target ? sceneOf(combat).tokens.get(r?.labels?.[step.target]) ?? null : null, to = target ? " on" : "";
  const words = step.do === "ability" ? { pre: `used ${step.itemName ?? step.item}${to}`, post: rec?.check ? ` (${CHECK_OUTCOMES[rec.check.degree] ?? "done"})` : "" }
    : step.do === "spell" && rec?.cast ? { pre: `cast ${step.itemName ?? "a spell"}${to}` }   /* 0.69.0 (F17): a Breathe Fire was nowhere in "allies did" */
    : step.do === "flee" ? { pre: "ran for the map's edge" } : step.do === "take-cover" ? { pre: "took cover" } : step.do === "stand" ? { pre: "stood up" } : step.do === "drop-prone" ? { pre: "dropped prone" }
    : step.do === "burrow" ? { pre: step.below ? "went below ground" : "came up out of the ground" } : step.do === "say" && step.intent === "yield" && rec?.yielded ? { pre: "gave itself up" }
    : step.do === "command-animal" && rec?.check ? { pre: "gave an animal a command", post: rec.check.degree >= 2 ? " (it obeys)" : " (it didn't take)" } : step.do === "point-out" && rec?.pointed ? { pre: "pointed out" } : null;
  if (words) noteEvent(combat, { kind: "deed", ...words, hasTarget: !!target }, tok, target);
}
/** The fold-out's content for one creature, on any GM's page: what is sent to the thinker, what it perceived and makes nothing of, what was crossed out. */
export function notebookOf(combat, tokenId) {
  const tok = sceneOf(combat)?.tokens.get(tokenId); if (!tok?.actor || !keepsBook(tok)) return null;
  const minded = mindOf(sceneOf(combat), tok, combat), rung = rungOf(minded.mind?.pick?.mind), r = render(books(combat)[tokenId], { rung, since: deedsSince(combat, tokenId), forms: P(tok, combat) });
  /* a creature with no Discipline is sent nothing of its allies or its side (0.26.0): the fold-out shows what is sent */
  const shares = onParty(tok.actor) || (minded.assembled.lines.discipline?.pick ?? "loose") !== "none";
  return { ...r, allies: shares ? r.allies : [], rung, mind: RUNGS[rung], side: rung > 0 && shares ? sideWords(sideOf(combat, tok), P(tok, combat)) : null };
}
/** Who a GM's notebook line can name: as for a note to Angel (`notePeople`), with a label for every creature this monster has perceived at some
    point in the fight (its last-seen memory, kept for every monster) or knows as an ally (review 5: gated once, at save). */
function bookPeople(combat, tok) {
  const t = turns(combat), labels = t.labels ?? {}, ids = [...Object.keys(t.memory?.[tok.id] ?? {}), ...knownAllies(sceneOf(combat), tok).map(a => a.id)];
  return notePeople(combat, { tokenId: tok.id, labels: Object.fromEntries(ids.filter(id => labels[id]).map(id => [labels[id], id])), packet: { you: { label: labels[tok.id] ?? "it" }, allies: [] } });
}
/** The line as it would be stored, for the fold-out to show before saving: { text, unknown, ambiguous }. */
export function previewRemember(combat, tokenId, text) { const tok = sceneOf(combat)?.tokens.get(tokenId); return tok ? noteForThinker(text, bookPeople(combat, tok), GM_LINE_MAX) : { text: "", unknown: [], ambiguous: [] }; }
/* her edit reaches a monster in the middle of its turn: the rest is thought through again once no step is running (review 4) */
async function touchTurn(combat, tokenId) { const r = currentRequest(combat); if (r?.tokenId === tokenId && Array.isArray(r.steps) && [...RESUMABLE].includes(r.state) && (r.pos ?? 0) < r.steps.length) await save(combat, r.id, { nbEdit: Date.now() }); }
/** The GM adds a line of her own to a monster's notebook, in a few words. A party member's name becomes its label here, once (refused in words
    when the monster has never perceived that creature); what is stored holds labels only. Angel never changes or removes it. */
export async function rememberAdd(combat, tokenId, text) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const tok = sceneOf(combat)?.tokens.get(tokenId); if (!tok || !keepsBook(tok)) throw new Error("That creature keeps no notebook.");
  const conv = previewRemember(combat, tokenId, text); if (!conv.text) throw new Error("Write the line first.");
  const bad = noteRefusal(conv, tok.name); if (bad) throw new Error(bad);
  const key = lineKey(Date.now(), 0, foundry.utils.randomID(3));
  await combat.update({ [`flags.${ID}.notebook.${tokenId}.${key}`]: gmLine(conv.text, { round: combat.round, at: Date.now() }) }, { render: false, [ID]: { quiet: true } });
  await touchTurn(combat, tokenId); return key;
}
/** The GM crosses lines out (or puts them back): a field on each line, so the runner's writes and hers never collide (review 7). */
export async function rememberCross(combat, tokenId, keys, on = true) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const book = books(combat)[tokenId] ?? {}, list = (Array.isArray(keys) ? keys : [keys]).filter(k => book[k]); if (!list.length) return 0;
  await combat.update(Object.fromEntries(list.map(k => [`flags.${ID}.notebook.${tokenId}.${k}.x`, on ? true : null])), { render: false, [ID]: { quiet: true } });
  await touchTurn(combat, tokenId); return list.length;
}
/** Her notebook edit, with a plan waiting: the rest of the turn is planned again. Not one of the turn's re-plans, and the new plan waits for Do it. */
const canRethink = (combat, r, i, tok) => actionsOf(tok.actor, combat) - ((r.spent ?? 0) + spentBy((r.steps ?? []).slice(0, i), r.log).actions) > 0;   /* with no actions left a re-plan would end the turn (review 5): the plan in hand goes on */
async function rethinkGm(combat, requestId, i, tok) {
  if (!canRethink(combat, request(combat, requestId), i, tok)) return;
  await replan(combat, { ...request(combat, requestId), id: requestId }, i, [{ who: "gm", what: "notebook" }], tok, { counted: false });
  const next = request(combat, requestId)?.replanned; if (next) await save(combat, next, { gmWait: true });
}
async function runRemember(combat, requestId) {
  if (!isRunner() || running.has(requestId)) return;
  running.add(requestId);
  try {
    const r = request(combat, requestId); if (!r?.nbEdit || !CHANGEABLE.includes(r.state)) return;
    const tok = sceneOf(combat).tokens.get(r.tokenId);
    await save(combat, requestId, { nbEdit: null });
    /* a step already begun is finished by hand, as for a Change. 0.58.0 (EB-54): the edit was dropped without a word; the card now says so */
    if (!tok || changeProblem({ ...r, go: false }) || !await ensureScene(combat, tok)) { const r2 = request(combat, requestId); if (r2 && !String(r2.note ?? "").includes("Your notebook edit is saved")) await save(combat, requestId, { note: joinNote(combat, requestId, "Your notebook edit is saved, but this turn's plan wasn't thought through again with it (the token is gone, a step has begun, or the map couldn't open).") }); return; }
    await rethinkGm(combat, requestId, r.pos ?? 0, tok);
  } finally { running.delete(requestId); }
}

/* ---------- Command an Animal (0.30.0, monster minds release 3, tier 3d; docs/features/command-animal.md) ---------- */
/* On the turns flag: `commands.<animal token>` = { by (the handler's token), round, at, instruction, foe?, to?, degree, total, dc, used: { round }
   (stamped when the animal's next turn begins), own (the GM took a failed turn), angel (the GM let Angel plan a critical failure) }. One at a
   time an animal; the runner is the only writer of all but `own` and `angel`. */
const traitsOf = actor => [...(actor?.traits ?? actor?.system?.traits?.value ?? [])];
/** For the plan check: each ally it could name, by label, with whether it can be commanded and why not; and whether the handler is deafened. */
function commandCtx(combat, tok) {
  const scene = sceneOf(combat), labels = turns(combat).labels ?? {}, cmds = turns(combat).commands ?? {}, animals = {}, below = isBelow(tok);
  for (const a of knownAllies(scene, tok)) { const l = labels[a.id]; if (!l) continue; const act = a.actor, c = cmds[a.id];
    animals[l] = { name: l, pro: P(a, combat), ...canCommand({ handlerBelow: below, forms: P(tok, combat), animal: { pro: P(a, combat), ally: true, played: runnable(a), inFight: combat.combatants.some(c => tidOf(c) === a.id && !c.defeated), traits: traitsOf(act), fallen: !!fallenWord(a), yielded: stoodDown(a), asleep: !!act?.hasCondition?.("unconscious"), deafened: !!act?.hasCondition?.("deafened"), below: isBelow(a),
      path: tok.object && a.object && onFightScene(combat) ? !soundBlocked(tok, a) : null, pending: !!c && !c.used } }) }; }
  if (labels[tok.id]) animals[labels[tok.id]] = { name: labels[tok.id], ...canCommand({ animal: { self: true }, forms: P(tok, combat) }) };
  return { animals, deafened: !!tok.actor?.hasCondition?.("deafened") };
}
/** The command in force for this creature's turn as things stand, or null. */
function commandNow(combat, tok) { const c = turns(combat).commands?.[tok.id] ?? null; return c && commandInForce(c, combat.round) && c.used ? c : null; }
/** Does a failed command still pass this animal's turn (it wasn't taken with Play it myself)? */
function commandPasses(combat, tok) { const c = commandNow(combat, tok); return !!c && outcomeOf(c.degree) === "nothing" && !c.own; }
/** At the start of the animal's turn (the runner): a command it hasn't acted on is stamped for this turn; one whose turn has gone is taken
    away. Out: the command in force, or null. */
async function commandAtTurn(combat, tok) {
  const c = turns(combat).commands?.[tok.id] ?? null; if (!c) return null;
  if (commandSpent(c, combat.round)) { await saveTurns(combat, { [`commands.${tok.id}`]: gone() }); return null; }
  if (!c.used) await saveTurns(combat, { [`commands.${tok.id}.used`]: { round: combat.round } });
  return commandNow(combat, tok);
}
/** The `command-animal` step: a deafened handler's DC 5 flat check, then a real, public Nature check against the animal's Will DC (as Arrest a
    Fall rolls an NPC's check). The result and the animal's command are one write, so a reload can't keep one without the other. */
async function runCommand(combat, id, i, step, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {};
  const aid = tokenIdOf(combat, request(combat, id), step.target), animal = aid ? sceneOf(combat).tokens.get(aid) : null;
  for (let guard = 0; guard < 4; guard++) {
    /* deafened as it acts, not as planned (0.61.0, EB-50): a flat check already begun stands; otherwise its state now decides */
    const rec0 = get(), flat = rec0.flatStarted || rec0.flat ? (rec0.flat?.dc ?? step.flat ?? DEAF_FLAT) : rec0.started ? 0 : tok.actor?.hasCondition?.("deafened") ? DEAF_FLAT : 0;
    const now = nextCommand(rec0, { flat });
    if (now === "next" || now === "ask") return now;
    if (!stepGate(now, id)) return "stopped";
    /* as things stand now: the animal may have fallen, gone out of earshot or been commanded by another since the plan was checked */
    const can = animal?.actor ? commandCtx(combat, tok).animals[step.target] ?? { ok: false, why: pro("{they2} {is|are|2} no longer one of {their} allies", P(tok, combat), P(animal, combat)) } : { ok: false, why: "the animal is gone" };
    if (!can.ok) { await save(combat, id, { log: { [i]: { skipped: can.why } }, note: joinNote(combat, id, `${tok.name} gave ${animal?.name ?? "the animal"} no command: ${can.why}. The action is spent.`) }); return "next"; }
    const pending = openBox(tok.id);
    try {
      if (now === "flat") {
        await record({ flatStarted: true });
        const roll = await watched(async () => { const r = await new Roll("1d20").evaluate(); await r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `Flat check, DC ${flat} (deafened, an auditory action)` }); return r; });
        await record({ flat: { dc: flat, total: roll.total, ok: roll.total >= flat } });
        if (roll.total < flat) await addNote(combat, id, `{Their} Command an Animal failed {their} DC ${flat} flat check (${roll.total}): {they} {is|are} deafened. The action is spent.`);
      } else if (now === "check") {
        const stat = tok.actor.skills?.nature; if (!stat) throw new Error(`${tok.name} has no Nature skill to roll.`);
        const will = animal.actor.saves?.will, dc = will?.dc?.value ?? 10 + (will?.mod ?? 0);
        await record({ started: true });
        const card = waitForAny(pending, ["skill-check", "check"]);
        const roll = await watched(() => stat.roll({ dc: { value: dc }, skipDialog: true, label: `Command an Animal: Nature check${animal.hidden || moverName(animal) === "A creature" ? "" : ` (${esc(animal.name)})`}`, extraRollOptions: ["action:command-an-animal"], traits: ["auditory", "concentrate"], token: tok, rollMode: "publicroll" }));
        if (!roll) throw new Error("The Nature check didn't roll.");
        const message = await Promise.race([card, sleep(1500).then(() => null)]).catch(() => null);
        const die = roll.dice?.[0]?.total ?? null, degree = Number.isInteger(roll.degreeOfSuccess) ? roll.degreeOfSuccess : degreeOf(roll.total, dc, die);
        const cmd = { by: tok.id, round: combat.round, at: Date.now(), instruction: step.instruction, ...(step.foe ? { foe: step.foe } : {}), ...(step.to ? { to: step.to } : {}), degree, total: roll.total, dc };
        /* the result also goes on the request's note (0.30.0 live test: a plan whose last step was the command left nothing on the card once the
           turn was done); the card turns its labels into names, and a note never goes to the thinker */
        await saveTurns(combat, { [`requests.${id}.log.${i}.check`]: { degree, total: roll.total, die, dc, message: message?.id ?? null }, [`requests.${id}.log.${i}.words`]: step.words, [`commands.${animal.id}`]: whole(cmd), [`requests.${id}.since`]: clock(),
          [`requests.${id}.note`]: joinNote(combat, id, `Command an Animal: ${resultWords({ check: { degree, total: roll.total, die, dc }, words: step.words }, step.target, { forms: P(tok, combat), animalForms: P(animal, combat) })}`) });
      }
    } finally { closeBox(pending); }
  }
  return "ask";
}
/** For any GM's page: the commands in force, for the rows' tags and the animal's card. [{ id, name, by, tag: { kind, text }, degree, own, angel,
    isTurn, words, total, dc }], names in place of labels. */
export function commandList(combat) {
  const scene = sceneOf(combat), cmds = turns(combat).commands ?? {}, labels = turns(combat).labels ?? {}, n = namer(labels, Object.fromEntries((scene?.tokens.contents ?? []).map(x => [x.id, x.name])));
  return Object.entries(cmds).map(([id, c]) => { const tok = scene?.tokens.get(id); if (!tok || !c || !commandInForce(c, combat.round)) return null;
    if (c.used && tidOf(combat.combatant) !== id) return null;   /* its commanded turn is over (the entry itself goes when its next turn begins): no tag for the rest of the round (0.30.0 live test) */
    const isTurn = tidOf(combat.combatant) === id && c.used?.round === combat.round, tag = commandTag(c, combat.round, isTurn, P(tok, combat));
    return { id, name: tok.name, by: scene.tokens.get(c.by)?.name ?? pro("{their} handler", P(tok, combat)), tag: tag ? { ...tag, text: n.named(tag.text) } : null, degree: c.degree, own: !!c.own, angel: !!c.angel, isTurn, words: n.named(commandWords(c, P(tok, combat))), total: c.total, dc: c.dc, ticked: !!tok.getFlag(ID, "run") }; }).filter(Boolean);
}
/** The handler's result line for its card, in names. */
export function commandResult(combat, requestId, i) {
  const r = request(combat, requestId), step = r?.steps?.[i], rec = r?.log?.[i]; if (step?.do !== "command-animal" || !rec) return "";
  const labels = turns(combat).labels ?? {}, n = namer(labels, Object.fromEntries(sceneOf(combat).tokens.contents.map(x => [x.id, x.name])));
  return n.named(resultWords({ ...rec, words: step.words }, step.target, { forms: P(sceneOf(combat).tokens.get(r.tokenId), combat), animalForms: P(sceneOf(combat).tokens.get(tokenIdOf(combat, r, step.target)), combat) }));
}
/** Her answers on an animal whose handler's command failed (any GM): "own", Play it myself (the module doesn't pass the turn, or stops waiting:
    she plays it), or "angel", Let Angel plan it (only after a critical failure: Angel plans what it does instead, and its Angel tick goes on). */
export async function answerCommand(combat, tokenId, answer) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const tok = sceneOf(combat)?.tokens.get(tokenId), c = tok ? turns(combat).commands?.[tokenId] : null; if (!tok || !c || !commandInForce(c, combat.round)) throw new Error("That command is over.");
  if (c.own || c.angel) throw new Error("Already done.");
  if (answer === "angel") { if (outcomeOf(c.degree) !== "gm") throw new Error("Angel plans it only after a critical failure."); if (!tok.getFlag(ID, "run")) await tok.setFlag(ID, "run", true);
    await saveTurns(combat, { [`commands.${tokenId}.angel`]: true, ...speechLog(combat, { k: "commandAngel", tok: tokenId, degree: c.degree }) }); }
  else { const passed = Object.entries(turns(combat).requests ?? {}).find(([, r]) => r?.passed === "command" && r.tokenId === tokenId && r.round === combat.round);
    await saveTurns(combat, { [`commands.${tokenId}.own`]: true, ...speechLog(combat, { k: "commandOwn", tok: tokenId, degree: c.degree }), ...(passed ? { [`requests.${passed[0]}.note`]: `${tok.name}: {their} handler's command failed, and you took the turn with Play it myself: the turn is yours to play and to end.` } : {}) }); }
  return { name: tok.name };
}

/* ---------- Point Out (0.30.0, tier 3d; docs/features/point-out.md) ---------- */
/* On the turns flag: `pointed.<observer token>.<creature token>` = { square, round, by, wrong? }: where the observer believes the creature is,
   from an ally's gesture. `senser` reads it only while the observer's own senses give it no square. It ends when the creature moves
   (`dropBeliefs`), when the observer's own senses find it (`packetExtras`) or after a blow at a wrong square (`runBlindMiss`). */
/** Which of the creatures this one sees have been lost by at least one of its allies: a Set of token ids. Needs the fight on this page's canvas. */
function lostByAllies(combat, tok, others) {
  const out = new Set(), seen = (others ?? []).filter(o => SEES.includes(o.state)); if (!seen.length || !onFightScene(combat)) return out;
  const memory = turns(combat).memory ?? {};
  for (const a of alliesOf(sceneOf(combat), tok)) { if (!a.object || !runnable(a) || fellWord(a) || a.actor?.hasCondition?.("unconscious")) continue;
    const one = senser(combat, a, memory[a.id] ?? {}); for (const o of seen) if (!out.has(o.id) && o.token.object && seesFloor(a, o.token) && hasLost(one(o.token).state)) out.add(o.id); }
  return out;
}
/** For the plan check: for each creature it perceives, by label, whether it can be pointed out and why not. Worked out only when asked for. */
function pointCtx(combat, tok, req, now) {
  let memo = null;
  const all = () => { if (memo) return memo; const others = [...now.values()], lost = lostByAllies(combat, tok, others); memo = {};
    for (const [label, id] of Object.entries(req.labels ?? {})) { const o = now.get(id); if (o) memo[label] = canPointOut({ state: o.state, lostBy: lost.has(id) ? 1 : 0, below: isBelow(tok), forms: P(tok, combat) }); }
    return memo; };
  return new Proxy({}, { get: (_, k) => typeof k === "string" ? all()[k] : undefined });
}
/** What each ally would get, or got, from the gesture: [{ id, name, how }] (pointout.mjs `allyGets`), and the pointer's language. */
function pointHearers(combat, tok, target) {
  const scene = sceneOf(combat), memory = turns(combat).memory ?? {}, mine = spokenLangsOf(tok.actor), list = [];
  for (const a of alliesOf(scene, tok)) { if (!a.object || !runnable(a) || fellWord(a) || !seesFloor(a, target)) continue;   /* one whose floor doesn't look onto the creature's gets nothing from the gesture (0.68.2) */
    const one = senser(combat, a, memory[a.id] ?? {}), act = a.actor, me = one(tok), it = one(target);
    list.push({ id: a.id, name: a.name, pro: P(a, combat), ...(a.hidden ? { hidden: true } : {}), how: allyGets({ asleep: !!act.hasCondition?.("unconscious"), knows: canTarget(it.state), seesPointer: SEES.includes(me.state),
      hears: !act.hasCondition?.("deafened") && !isBelow(a) && !soundBlocked(tok, a), sharesLanguage: langsOf(act).some(l => mine.includes(l)) }) }); }
  return { list, lang: mine.length ? langName(speechLanguage(mine)) : null };
}
/** The `point-out` step: the grabbed flat check of a manipulate action, then the gesture. Each ally that had lost the creature gets what it
    could take from it; one that only saw the gesture rolls Perception against the creature's Stealth DC (no card: only the GM is told), and on
    a failure believes a square near the real one. The step's record and every belief are one write. */
async function runPointOut(combat, id, i, step, tok) {
  const record = change => save(combat, id, { log: { [i]: change } }), get = () => request(combat, id).log?.[i] ?? {};
  const tid = request(combat, id).labels?.[step.target], target = tid ? sceneOf(combat).tokens.get(tid) : null;
  for (let guard = 0; guard < 4; guard++) {
    const now = nextPoint(get(), { flat: step.flat ?? 0 });
    if (now === "next" || now === "ask") return now;
    if (!stepGate(now, id)) return "stopped";
    if (!target || !await ensureScene(combat, tok) || !target.object || !tok.object) { await save(combat, id, { log: { [i]: { skipped: target ? "the map couldn't be opened" : "that creature is gone" } } }); return "next"; }
    const pending = openBox(tok.id);
    try {
      if (now === "flat") {
        await record({ flatStarted: true });
        const roll = await watched(async () => { const r = await new Roll("1d20").evaluate(); await r.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), flavor: `Flat check, DC ${step.flat} (grabbed, a manipulate action)` }); return r; });
        await record({ flat: { dc: step.flat, total: roll.total, ok: roll.total >= step.flat } });
        if (roll.total < step.flat) await addNote(combat, id, `{Their} Point Out failed {their} DC ${step.flat} flat check (${roll.total}): {they} {is|are} grabbed. The action is spent.`);
      } else {
        /* as things stand now: it must still see the creature itself */
        const mine = senser(combat, tok, turns(combat).memory?.[tok.id] ?? {})(target);
        if (!SEES.includes(mine.state)) { await save(combat, id, { log: { [i]: { skipped: pro("{they} no longer {sees|see} that creature {themself}", P(tok, combat)) } }, note: joinNote(combat, id, `${tok.name} pointed nothing out: {they} no longer {sees|see} ${target.name} {themself}. The action is spent.`) }); return "next"; }
        await record({ started: true });
        const scene = sceneOf(combat), real = squareOf(target, scene), { list, lang } = pointHearers(combat, tok, target), dc = target.actor.skills?.stealth?.dc?.value ?? 10 + (target.actor.skills?.stealth?.mod ?? 0), out = [], change = {};
        /* a wrong square is never one a creature stands on (the creature's own space, the observer's, anyone's): review 9 */
        const full = new Set(scene.tokens.contents.filter(t => t.actor?.isOfType?.("creature")).flatMap(t => footprintAt(squareOf(t, scene), sizeOf(t)).map(([a, b]) => `${a},${b}`))), taken = (a, b) => full.has(`${a},${b}`);
        for (const x of list) {
          let total = null, die = null; if (x.how === "roll") { const r = await new Roll("1d20").evaluate(); die = r.total; total = r.total + (scene.tokens.get(x.id)?.actor?.perception?.mod ?? 0); }
          const res = allyResult(x.id, x.how, { real, total, die, dc, wrongAt: x.how === "roll" ? wrongSquare(real, mapSquares(scene), () => CONFIG.Dice.randomUniform(), taken) : null }); out.push(res);
          if (res.square) change[`pointed.${x.id}.${target.id}`] = whole({ square: res.square, height: elevUp(target), round: combat.round, by: tok.id, ...(res.wrong ? { wrong: true } : {}) });   /* the height as pointed out, right square or wrong: what it is told must not differ between the two (review 3) */
        }
        /* the action shows like any other: one plain public card, unless the GM has hidden the pointer (the line would give it away) */
        let message = null;
        if (!tok.hidden) message = await watched(() => ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), content: `<p><strong>Point Out</strong> <span class="action-glyph">1</span>: points ${target.hidden ? "at something" : `at ${esc(moverName(target) === "A creature" && !target.actor?.hasPlayerOwner ? "a creature" : target.name)}`} for ${pro("{their}", P(tok, combat))} allies.</p>` })).catch(e => { console.warn(`${ID} | point out card`, e); return null; });
        await saveTurns(combat, { ...change, [`requests.${id}.log.${i}.pointed`]: whole({ list: out, real, ...(lang ? { lang } : {}) }), [`requests.${id}.log.${i}.posted`]: { message: message?.id ?? null }, [`requests.${id}.since`]: clock() });
      }
    } finally { closeBox(pending); }
  }
  return "ask";
}
/** Does this creature know that one only from a pointed-out square that is wrong? (Its own senses give it nothing, and the belief is off.) */
function wrongBelief(combat, tok, target) {
  const b = turns(combat).pointed?.[tok.id]?.[target.id]; if (!b?.wrong || !tok.object || !target.object || !onFightScene(combat)) return false;
  const o = senser(combat, tok, turns(combat).memory?.[tok.id] ?? {})(target); return !!o.pointed && !!o.wrong;
}
/** A Strike at a creature it believes is somewhere it isn't: the blow goes at the empty square. To the thinker it reads as the hidden creature's
    flat check failing, which is all it could tell; the GM's note says what happened. The belief stays, as a hidden creature stays hidden after a
    failed flat check: taking it away would tell the thinker the square was wrong (review 4). The party's reactions aren't asked: no blow reaches anyone. */
async function runBlindMiss(combat, id, i, step, tok, target) {
  const rec = request(combat, id).log?.[i] ?? {}; if (rec.flat) return "next"; if (rec.flatStarted) return "ask";
  if (!stepGate("flat", id)) return "stopped";
  const b = turns(combat).pointed?.[tok.id]?.[target.id], at = b?.square ?? [0, 0];
  await save(combat, id, { log: { [i]: { flatStarted: true } } });
  if (!tok.hidden) await ChatMessage.implementation.create({ speaker: ChatMessage.implementation.getSpeaker({ token: tok }), content: `<p><strong>${esc(step.itemName ?? "Strike")}</strong> <span class="action-glyph">1</span>: strikes at a square where ${pro("{they} {believes|believe}", P(tok, combat))} a creature is hiding. Nothing is there.</p>` }).catch(e => console.warn(`${ID} | blind miss card`, e));
  const shot = strikesWithIds(tok.actor).find(x => x.id === step.item);
  await saveTurns(combat, { ...(shot ? unload(combat, tok, shot) : {}), [`requests.${id}.log.${i}.flat`]: { dc: 11, total: 0, ok: false, blind: true }, [`requests.${id}.note`]: joinNote(combat, id, `${tok.name} struck at square ${at[0]}, ${at[1]}, where {they} {believes|believe} ${target.name} is (a pointed-out square {they} misread): nothing was there. {They} can't tell that from a hidden creature's flat check failing, so {they} still {believes|believe} the square until ${target.name} moves or {their} own senses find ${target.name}.`), [`requests.${id}.since`]: clock() });
  return "next";
}
/** A creature moved (the runner's `moveToken`): what others believed of its square from a Point Out no longer holds. */
export function dropBeliefs(doc) {
  if (!isRunner()) return;
  for (const combat of game.combats.filter(c => c.started && sceneOf(c)?.id === doc?.parent?.id)) { const change = {};
    for (const [obs, held] of Object.entries(turns(combat).pointed ?? {})) if (held?.[doc.id]) change[`pointed.${obs}.${doc.id}`] = gone();
    if (Object.keys(change).length) saveTurns(combat, change).catch(e => console.warn(`${ID} | point out`, e)); }
}
/** For the card on any GM's page: the box under a Point Out step. Done: what each ally got (with the GM-only line for a wrong square). To come:
    what each would get, when this page has the fight's map open. Out: { title, lines: [{ name, text, gm? }] } or null. */
export function pointCard(combat, requestId, i) {
  const r = request(combat, requestId), step = r?.steps?.[i]; if (step?.do !== "point-out") return null;
  const scene = sceneOf(combat), tok = scene.tokens.get(r.tokenId), target = scene.tokens.get(r.labels?.[step.target]), rec = r.log?.[i] ?? {}; if (!tok || !target) return null;
  const nameOf = id => scene.tokens.get(id)?.name ?? "a creature";
  if (rec.pointed) return { title: pro("What {their} allies know now", P(tok, combat)), lines: pointLines((rec.pointed.list ?? []).map(x => ({ ...x, name: nameOf(x.id), pro: P(scene.tokens.get(x.id), combat) })), { target: target.name, real: rec.pointed.real, pointer: tok.name, lang: rec.pointed.lang ?? null, forms: P(tok, combat) }) };
  if (rec.skipped || Object.keys(rec).length || !onFightScene(combat) || !tok.object || !target.object) return null;
  const { list, lang } = pointHearers(combat, tok, target); return { title: pro("What {their} allies would learn", P(tok, combat)), lines: previewLines(list, { target: target.name, pointer: tok.name, lang, forms: P(tok, combat) }) };
}

/* ---------- monsters changing sides (0.30.0, tier 3d; docs/features/sides.md) ---------- */
/* The simple rule (Rhea, q-16, R3-15): the side is PF2e's, at once, for everyone. The books on the turns flag: `sides.<token>` = { side, from
   (the side it began the fight on), home (the band it began in), owned, changed? (the round it left its side) }, `leads.<band>` (who led it at
   the last look: a guessed leader leaves no mark when it goes) and `turned.<band>` = { token, round } (its leader changed sides: `settleBandsNow`
   acts on it once). Band membership itself needs no write: a creature that isn't on the monsters' side belongs to no band (bandlib `bandKeyOf`),
   and belongs to its band again when it flips back. Runner only; in the notebooks' queue, as the bands are settled there. */
export function checkSides(combat) { if (!isRunner() || !combat?.started || !sceneOf(combat)) return Promise.resolve(); return booked(() => checkSidesNow(combat).catch(e => console.error(`${ID} | sides`, e))); }
async function checkSidesNow(combat) {
  const scene = sceneOf(combat), t = turns(combat), books = t.sides ?? {}, change = {}, log = []; let flipped = false;
  for (const tok of combat.combatants.contents.map(c => c.token).filter(x => x?.actor?.isOfType?.("npc"))) {
    const was = books[tok.id] ?? null, now = { side: sideWord(tok.actor.alliance), band: bandKeyOf(scene, tok), owned: !!tok.actor.hasPlayerOwner };
    const { entry, events } = sideChange(was, now, combat.round);
    if (events.length || (was && entry.home !== was.home)) change[`sides.${tok.id}`] = whole(entry);
    for (const e of events) {
      if (e.kind === "turned") { flipped = true; log.push({ k: "side", tok: tok.id, from: e.from, to: e.to, band: e.band }); if (e.band && t.leads?.[e.band] === tok.id) change[`turned.${e.band}`] = whole({ token: tok.id, round: combat.round }); }
      else if (e.kind === "back") { flipped = true; log.push({ k: "sideBack", tok: tok.id, from: e.from, to: e.to, band: e.band }); if (e.band && t.turned?.[e.band]?.token === tok.id) change[`turned.${e.band}`] = gone(); }
      else if (e.kind === "owned") { log.push({ k: "owned", tok: tok.id }); Object.assign(change, closeRequests(combat, tok.id, pro(`${tok.name} is a player's now: the module no longer plays {them}.`, P(tok, combat)))); }
      else if (e.kind === "unowned") log.push({ k: "unowned", tok: tok.id });
    }
  }
  /* who leads each band as things stand, for the next look; not in the pass its leader turned in (the band hasn't been settled yet) */
  for (const band of bandsOf(scene)) { if (change[`turned.${band.key}`]) continue; const lead = leaderOf(scene, band, combat, { standing: leadsAgain }).tok?.id ?? null; if (lead && t.leads?.[band.key] !== lead) change[`leads.${band.key}`] = lead; }
  log.forEach((e, k) => { change[`orders.log.${lineKey(Date.now(), k % 36, foundry.utils.randomID(3))}`] = { r: combat.round, at: Date.now(), ...e }; });
  if (Object.keys(change).length) await saveTurns(combat, change);
  if (flipped) await settleBandsNow(combat);   /* already in the queue the bands are settled in: "If the leader falls" at once */
}
/** An actor's side or owners changed (the runner's `updateActor` and `updateToken`): look at the fights it is in. */
export function onSideChange(doc, change) {
  if (!isRunner()) return;
  const hit = c => !!c && (foundry.utils.hasProperty(c, "system.details.alliance") || "ownership" in c || "==ownership" in c);
  if (!(hit(change) || hit(change?.delta))) return;
  for (const combat of game.combats.filter(c => c.started)) checkSides(combat);
}
/** What a turncoat's own packet says of where it came from: that it changed sides, and the orders it last heard from its old band, as data
    (an order's own words, in labels; a label of a creature it can't name itself reads "a creature it hasn't seen"). The band's plan as the GM
    wrote it is left out: her words pass the name gate only as part of a band's packet, and it has none now. labelOf: a token id's label when
    this creature may name it. */
function turnedPacket(combat, tok, labelOf) {
  const e = turns(combat).sides?.[tok.id]; if (e?.changed == null) return null;
  const scene = sceneOf(combat), band = e.home ? bandsOf(scene).find(b => b.key === e.home) ?? null : null, heard = [], labels = turns(combat).labels ?? {};
  const mayName = l => { const id = Object.keys(labels).find(k => labels[k] === l); return !!id && labelOf(id) === l; };
  const st = ordersOf(combat).heard?.[tok.id];
  if (band && st) for (const o of [st.goal, ...Object.values(st.jobs ?? {})]) { if (!o?.o) continue;
    const w = orderWords(o.o, { ally: !!o.o.ally, fallBack: fallBackWords(planOf(scene, band, combat).fallBack) }).replace(/\b[EM]\d{1,3}\b/g, l => mayName(l) ? l : pro("a creature {they} {hasn't|haven't} seen", P(tok, combat))); if (w) heard.push(`${pro("An order {they} heard", P(tok, combat))} in round ${o.r}: ${w}`); }
  return changedForPacket(e, { bandName: band?.name ?? "", heard, forms: P(tok, combat) });
}
/** For any GM's page: each monster's side tag and card. [{ id, name, tag, party (it fights for the party now), owned, lines (the card's words,
    only in the round it changed), leaderLine }]. */
export function sideList(combat) {
  const scene = sceneOf(combat), books = turns(combat).sides ?? {}, bands = new Map(bandsOf(scene).map(b => [b.key, b]));
  return Object.entries(books).map(([id, e]) => { const tok = scene?.tokens.get(id), tag = sideTag(e); if (!tok || !tag) return null;
    return { id, name: tok.name, tag, party: tok.actor?.alliance === "party", owned: !!e.owned, changed: e.changed ?? null, lines: e.changed === combat.round ? sideCardWords(e, { bandName: bands.get(e.home)?.name ?? "", forms: P(tok, combat) }) : null }; }).filter(Boolean);
}

/* ---------- the fight-start look (monster minds release 4, 0.33.0; docs/features/look.md) ----------
   Rhea, 2026-11-10 (decisions 4 and 5): when the fight starts, Angel looks at the situation from what the monsters perceive and suggests updates to
   their minds; everything waits for her OK (Accept / Keep, Accept all / Keep all), the stored profiles in force until she answers, and what she
   accepts lasts this fight only (the fight layer, `minds` on the Combat). 2026-11-12 (R4-1): with nothing listening it waits, but only until
   round 1 ends. One a fight, on `turns.look`, with its own event kind ("look") and request id (`LOOK_ID`). */
const lookStarting = new Set();
/* packets give out labels: two built at once (the first turn and the look) could give one label to two creatures, so a look's packets and a turn's
   wait for each other (review 2 of 0.25.0 is the same trap for notebooks) */
let packetChain = Promise.resolve();
const withPackets = fn => { const run = async () => { try { return await fn(); } finally { releasePackets(); } }; const p = packetChain.then(run, run); packetChain = p.catch(() => {}); return p; };   /* 0.54.0 (EB-8): the labels are saved by now */
const lookOf = combat => turns(combat).look ?? null;
/** The runner, at every turn or round change: start the look at the fight's start; drop one still waiting once round 1 is over (R4-1). */
async function lookCheck(combat) {
  if (!isRunner() || !combat?.started) return;
  const l = lookOf(combat);
  if (!l && combat.round <= 1) return startLook(combat);
  if (l?.state === "asked" && combat.round >= 2) await saveTurns(combat, { "look.state": "missed", "look.endedAt": Date.now() });
}
/** Who the look is about: every monster Angel plays in this fight (ticked, the module's to run, on the monsters' side, alive). */
const lookTokens = combat => [...new Map(combat.combatants.map(c => c.token).filter(t => t?.actor && t.getFlag(ID, "run") && runnable(t) && !onParty(t.actor) && !t.actor.isDead).map(t => [t.id, t])).values()];
async function startLook(combat) {
  if (lookStarting.has(combat.id) || !lookTokens(combat).length) return;   /* nobody of Angel's in this fight: no look and no card */
  lookStarting.add(combat.id);
  try {
    /* the first turn's request goes first: the fight doesn't wait on the look (0.33.0 review 3). Up to 15 s for it to be asked for. */
    const t0 = Date.now(), firstAsked = () => { const cur = combat.combatant, tok = cur?.token; return !tok?.getFlag(ID, "run") || !runnable(tok) || Object.values(turns(combat).requests ?? {}).some(r => !r.reaction && r.combatantId === cur.id && r.round === combat.round); };
    await sleep(1500); while (Date.now() - t0 < 15000 && game.combats.has(combat.id) && (!firstAsked() || [...starting].some(k => k.startsWith(`${combat.id}.`)))) await sleep(500);
    if (!game.combats.has(combat.id) || lookOf(combat) || combat.round > 1) return;
    const toks = lookTokens(combat); if (!toks.length) return;
    if (fightRoute(combat) === "off") return void await saveTurns(combat, { look: whole({ state: "off", at: Date.now() }) });
    if (!await ensureScene(combat, toks[0])) return void await saveTurns(combat, { look: whole({ state: "failed", at: Date.now(), reason: `${game.user.name} couldn't open the fight map` }) });
    const monsters = {}, packets = {};
    for (const tok of toks) await holdFloor(tok, async () => {
      if (!await ensureScene(combat, tok, { wait: 30000, steal: false }) || !tok.object) return;   /* each on its own floor (0.68.2) */
      await withPackets(async () => {
        const built = await buildPacket(combat, tok);
        await saveTurns(combat, packetExtras(combat, tok, built));   /* its labels and what it perceives now, as a turn's packet keeps them */
        const label = built.packet?.you?.label; if (!label) return;
        const k = kindFacts(tok.actor); monsters[label] = { tokenId: tok.id, name: tok.name, kind: k.key, kindName: k.kindName }; packets[label] = lookPacket(built.packet);
      });
    });
    if (!Object.keys(monsters).length || !game.combats.has(combat.id) || lookOf(combat)) return;
    const ev = eventChange("look", LOOK_ID, 0), seq = Object.values(ev)[0].seq;
    await saveTurns(combat, { look: whole({ state: "asked", seq, at: Date.now(), since: clock(), monsters, packets, tries: 0 }), ...ev });
  } catch (e) { console.error(`${ID} | look`, e); await saveTurns(combat, { look: whole({ state: "failed", at: Date.now(), reason: text(e.message, 120) }) }).catch(() => {}); }
  finally { lookStarting.delete(combat.id); followTurn(combat).catch(e => console.warn(`${ID} | floor`, e)); }
}
/** label → kind key, for telling two suggestions about one kind apart from two about two kinds. */
const lookKinds = l => Object.fromEntries(Object.entries(l?.monsters ?? {}).map(([label, m]) => [label, m.kind ?? m.kindName ?? label]));
/** The model a look goes with: the strongest any of its monsters is thought for by (`modelOf`): Fable, then Opus, else Sonnet. */
function lookModel(combat, l) {
  const ms = Object.values(l.monsters ?? {}).map(m => sceneOf(combat)?.tokens.get(m.tokenId)).filter(Boolean).map(t => modelOf(t, combat));
  /* 0.56.0 (EB-51): the strongest pick among them, Fable too, as the Model row offers */
  for (const k of ["fable", "opus"]) { const top = ms.find(m => m.model === k); if (top) return { model: k, modelWhy: top.why || null }; }
  return { model: "sonnet", modelWhy: null };
}
/** The look waiting for this thinker, if any (the first event after every live turn event: R4-1 and design review 6, "delivered after any
    waiting turn and again at the first hello"): not by the cursor (a turn handed out first would carry the cursor past it) but once to each
    thinker's generation. */
function lookEvent(thinker, api, chat, now) {
  for (const c of fights()) {
    const l = lookOf(c); if (!lookWaiting(l, c.round)) continue;
    if (l.thinker?.who === thinker && l.thinker.generation === (brainNow(thinker).generation ?? 0) && now - (l.thinker.at ?? 0) < HOLD_MS) continue;   /* already given to this thinker (again after the hold time, if its answer never came: review 6) */
    if (whoGets({ route: fightRoute(c), kind: "look", api, chat, handedOff: !!l.handedOff, held: l.thinker ?? null, now }) !== thinker) continue;
    return { ...lookOut(l, { combatId: c.id, round: c.round }), ...lookModel(c, l) };
  }
  return null;
}
/* why a thinker's look no longer counts, or null (as `offRoute` for a turn) */
function offLook(combat, l, meta) {
  const m = cleanMeta(meta); if (m.generation == null || m.by === "gm") return null;
  const route = fightRoute(combat);
  if (route === "off") return "Angel is off for this fight, so this was ignored.";
  if (m.by === "api" && route !== "api") return "This fight isn't on the API route any more, so this was ignored.";
  if (m.by === "api" && l.handedOff) return "The API handed the look on to the chat, so this was ignored.";
  const mine = m.by === "api" ? "api" : "chat"; if (l.thinker?.who && l.thinker.who !== mine) return `The look went to ${l.thinker.who === "api" ? "the API" : "the chat"}, so this was ignored.`;
  return null;
}
/** A look handed in (by `submitPlan` with `LOOK_ID`): checked, its suggestions kept with the line each changes as it stands now, for her card. */
async function submitLook(combat, raw, meta = {}) {
  const l = lookOf(combat); if (!l) return { state: "none", reason: "This fight has no fight-start look." };
  if (l.state !== "asked") return { state: l.state, ignored: true, reason: l.state === "missed" ? "Round 1 has ended: the look didn't happen, so this was ignored." : "The look has already been answered." };
  if (combat.round > 1) { await saveTurns(combat, { "look.state": "missed", "look.endedAt": Date.now() }); return { state: "missed", ignored: true, reason: "Round 1 has ended: the look didn't happen, so this was ignored." }; }
  if (stale(brainNow(routeOfMeta(meta)), cleanMeta(meta).generation)) return { state: l.state, ignored: true, reason: SUPERSEDED };
  const off = offLook(combat, l, meta); if (off) return { state: l.state, ignored: true, reason: off };
  if (JSON.stringify(raw ?? null).length > PLAN_BYTES) return { state: l.state, reason: "That look is far too long." };
  const c = cleanLook(raw, Object.keys(l.monsters ?? {}), lookKinds(l));
  if (c.ok && c.seq != null && c.seq !== l.seq) return { state: l.state, ignored: true, reason: "That look answers another fight's look." };
  /* refused: once more, as a new event (a fresh number: the API worker answers each number once) with the reason, to the same thinker; a second refusal fails it.
     The answer reads "requested" with the tries left, as a turn's refusal does, so the worker counts it as landed (0.33.0 review 1) */
  if (!c.ok) { const tries = (l.tries ?? 0) + 1, last = tries >= LOOK_TRIES;
    const again = last ? {} : (() => { const ev = eventChange("look", LOOK_ID, tries); return { ...ev, "look.seq": Object.values(ev)[0].seq, "look.thinker": null, "look.refused": text(c.reason, 300) }; })();
    await saveTurns(combat, { "look.tries": tries, ...again, ...(last ? { "look.state": "failed", "look.reason": `Angel's look was refused twice (${c.reason})` } : {}) });
    return last ? { state: "failed", reason: c.reason } : { state: "requested", reason: c.reason, triesLeft: LOOK_TRIES - tries }; }
  const scene = sceneOf(combat), items = {};
  c.items.forEach((x, i) => {
    const m = l.monsters[x.label], tok = scene?.tokens.get(m?.tokenId), same = Object.values(l.monsters).filter(o => o.kind === m.kind);
    const now = tok ? mindOf(scene, tok, combat).assembled.lines[x.line] : null;
    items[i] = { ...x, tokenId: m.tokenId, name: m.name, kind: m.kind, kindName: m.kindName, count: x.to === "kind" ? same.length : 1, now: now ? lineWords(x.line, now) : "", nowBy: now?.by ?? null };
  });
  await saveTurns(combat, { "look.state": "ready", "look.items": whole(items), "look.fits": c.fits, "look.answeredAt": Date.now(), "look.by": whole({ ...cleanMeta(meta), at: Date.now() }) });
  return { state: "looked", suggestions: c.items.length };
}
/** Her answer on the look's card: one suggestion (its number) or "all" of those still open, "accept" or "keep". An accepted line goes on this
    fight's layer: for the kind (every monster of it in this fight) or for the one monster, marked Angel's. Any GM. */
export async function answerLook(combat, which, answer) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  if (answer !== "accept" && answer !== "keep") throw new Error(`An answer is accept or keep, not ${answer}.`);
  const l = lookOf(combat); if (l?.state !== "ready") throw new Error("No fight-start look is waiting for an answer.");
  const ids = which === "all" ? openItems(l) : openItems(l).filter(i => i === String(which)); if (!ids.length) return 0;
  const change = {}, at = Date.now();
  if (answer === "accept") {
    const kinds = [...(combat.getFlag(ID, "minds")?.kinds ?? [])].map(x => ({ ...x, lines: { ...(x.lines ?? {}) } }));
    let kindsChanged = false;
    for (const i of ids) { const x = l.items[i], line = { ...(x.pick ? { pick: x.pick } : {}), text: x.text ?? "", by: "angel", at };
      if (x.to === "one") change[`flags.${ID}.minds.own.${x.tokenId}.${x.line}`] = whole(line);
      else { let k = kinds.find(e => e.kind === x.kind); if (!k) { k = { kind: x.kind, lines: {} }; kinds.push(k); } k.lines[x.line] = line; kindsChanged = true; } }
    if (kindsChanged) change[`flags.${ID}.minds.kinds`] = kinds;   /* a list: replaced whole, so read and written in one step */
  }
  for (const i of ids) { change[`flags.${ID}.turns.look.items.${i}.answer`] = answer; change[`flags.${ID}.turns.look.items.${i}.by`] = game.user.name; }
  await combat.update(change);
  /* the kinds list is written whole: a second GM page accepting another kind's line at the same moment can write over this one (found 0.33.1).
     Read it back and put any accepted kind line that went missing in again, keeping what the other page wrote. */
  if (answer === "accept" && Object.keys(change).some(k => k.endsWith(".minds.kinds"))) for (let tries = 0; tries < 3; tries++) {
    await new Promise(r => setTimeout(r, 300 + Math.random() * 300));   /* time for the other page's write to arrive */
    const want = ids.map(i => l.items[i]).filter(x => x.to !== "one"), now = [...(combat.getFlag(ID, "minds")?.kinds ?? [])].map(x => ({ ...x, lines: { ...(x.lines ?? {}) } }));
    const lost = want.filter(x => !now.find(e => e.kind === x.kind)?.lines?.[x.line]); if (!lost.length) break;
    for (const x of lost) { let k = now.find(e => e.kind === x.kind); if (!k) { k = { kind: x.kind, lines: {} }; now.push(k); } k.lines[x.line] = { ...(x.pick ? { pick: x.pick } : {}), text: x.text ?? "", by: "angel", at }; }
    await combat.update({ [`flags.${ID}.minds.kinds`]: now });
  }
  return ids.length;
}
/** Dismiss on the look's card (any state but asked). */
export async function dismissLook(combat) { if (!game.user.isGM) throw new Error("Only a GM can do this."); if (lookOf(combat)) await saveTurns(combat, { "look.dismissed": true }); }
/** For the card: the look as it stands, or null. */
export const lookNow = combat => lookOf(combat);

/* ---------- an escaped monster's lines at End Encounter (R4-2, R4-4) ---------- */
/** What each monster that got away from this fight (fled off the map; not the dead, down or the prisoners) saw of its enemies, offered for its own
    "Knows about its enemies": [{ tokenId, name, round, lines: [{ id, text }], hers }]. `hers`: her own words are on that line, so Angel adds
    nothing to it. Lines it already knows aren't offered again. GM pages. */
export function escapeOffers(combat) {
  if (!game.user.isGM || !sceneOf(combat)) return [];
  const t = turns(combat), labels = t.labels ?? {}, scene = sceneOf(combat), byLabel = Object.fromEntries(Object.entries(labels).map(([id, l]) => [l, id]));
  const nameOf = l => { const tok = scene.tokens.get(byLabel[l]); return tok && (onParty(tok.actor) || tok.actor?.hasPlayerOwner) ? tok.name : null; };   /* only the party's side: the line is about its enemies */
  return escapedList(combat).map(e => { const tok = scene.tokens.get(e.id); if (!tok) return null;
    /* the line as its own profile will have it: the layers without this fight's (review 5: a fight line made her own words look like Angel's) */
    const nb = notebookOf(combat, e.id), knows = mindOf(scene, tok).assembled.lines.knows ?? null;
    const lines = escapeLines(books(combat)[e.id], { rung: nb?.rung ?? 3, nameOf }).filter(x => !String(knows?.text ?? "").includes(x.text));
    return lines.length ? { tokenId: e.id, name: e.name, round: e.round, lines, hers: knows?.by === "gm" && !!String(knows.text ?? "").trim(), forms: P(tok, combat) } : null; }).filter(Boolean);
}
/** Her answers to the offer, written when the fight ends (saved or discarded alike: R4-4). accepted: { tokenId: [texts] }. Each monster with a line
    accepted is given its own profile (a copy of what it follows now, as Give one monster its own profile does) if it has none, and the lines go
    on its "Knows about its enemies", marked Angel's: never its kind, this encounter or the library. Out: names written. */
export async function acceptEscapeLines(combat, accepted = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const scene = sceneOf(combat), done = [];
  for (const [tokenId, texts] of Object.entries(accepted)) {
    const tok = scene?.tokens.get(tokenId); if (!tok || !texts?.length) continue;
    try {
      if (!mindLayers(scene, tok).some(l => l.from === "own")) await giveOwn(scene, tok);
      const own = mindLayers(scene, tok).find(l => l.from === "own")?.lines?.knows ?? null, words = knowsAfter(own, texts); if (!words) continue;   /* her own words: never replaced */
      await setLines(scene, { token: tok.id }, { knows: { text: words, by: "angel" } }, { by: "angel" }); done.push(tok.name);
    } catch (e) { console.error(`${ID} | escape lines`, e); ui.notifications?.warn(`I couldn't add what ${tok.name} saw: ${e.message}`, { escape: true }); }
  }
  return done;
}

/* ---------- the Monster Turns window's End turn and a player coming back (0.40.0, F-1 and F-2) ---------- */
/** What End turn would leave undone for the creature whose turn it is: { left } plan steps not yet carried out (0 when there is no plan, or it is
    done), and `busy` while a step is being carried out or a save is awaited, when ending would cut it off half way. */
export function endTurnState(combat) {
  if (!combat?.started) return { can: false, why: "The fight hasn't started." };
  const r = currentRequest(combat), open = owedHere(turns(combat), fightNow(combat)); if (!r) return { can: true, left: 0, open };   /* open: what this turn still leaves her (0.72.0) */
  if (r.state === "running" || r.go) return { can: false, busy: true, why: "A step is being carried out: wait for it, or press Hold." };
  const n = r.steps?.length ?? 0, pos = r.pos ?? 0, left = ["ready", "held", "stopped"].includes(r.state) && !idlePlan(r.steps) ? Math.max(0, n - pos) : 0;
  return { can: true, left, id: r.id, open };
}
/** End turn (F-1; Rhea, 2026-11-24: works like the tracker's Next turn). The turn's request, if any, is the GM's from here (as Play it myself),
    with a note of what was left, and the next creature is up. `left` is what the window asked her about, so a plan that moved on meanwhile is
    refused rather than ended on a question she didn't see. */
export async function endTurn(combat, { left = 0, open = null, skip = false, round = null, combatantId = null } = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  if (round != null && (combat.round !== round || combat.combatant?.id !== combatantId)) throw new Error("The turn has already moved on.");
  const st = endTurnState(combat); if (!st.can) throw new Error(st.why);
  if (st.left !== left) throw new Error("The plan changed while you were asked: press End turn again.");
  /* the lines she was asked about (0.72.0): one more since is a question she didn't see. open null: a caller that doesn't ask (a script) */
  if (open && st.open.some(x => !open.includes(x.key))) throw new Error("There is something new to do: press End turn again.");
  if (skip && st.open.length) await saveTurns(combat, Object.assign({}, ...st.open.map(x => closeChange(x.key, turns(combat).owed[x.key], "k", { at: Date.now(), user: game.user.name }))));
  if (st.id) { const r = request(combat, st.id);
    if (r && !["done", "manual", "saves", "fled"].includes(r.state)) await save(combat, st.id, { state: "manual", tookAt: clock(), endedBy: game.user.name, ...(st.left ? { note: joinNote(combat, st.id, `Ended with End turn, ${st.left} step${st.left === 1 ? "" : "s"} not taken.`) } : {}) }); }
  await combat.nextTurn();
}
/** A player logged back in (F-2; her pick at 12:47 AM): each of their characters Angel stands in for is theirs again. One whose turn is in progress
    keeps Angel until that turn ends (`back.pending`, finished at the turn change); the others are unticked now. The row then says they're back.
    On the runner only. A player logging out clears the tag: the row says "player away" again. */
export async function playerBack(user, connected) {
  if (!isRunner() || !user || user.isGM) return;
  for (const combat of game.combats) { const scene = sceneOf(combat); if (!scene) continue;
    for (const c of combat.combatants) { const tok = c.token; if (!tok || !playerChar(tok.actor) || !tok.actor.testUserPermission(user, "OWNER")) continue;
      if (!connected) { if (tok.getFlag(ID, "back") != null && !ownerOnline(tok.actor)) await tok.unsetFlag(ID, "back").catch(e => console.warn(`${ID} | back`, e)); continue; }
      if (!tok.getFlag(ID, "run") && !tok.getFlag(ID, "auto")) continue;
      const inTurn = combat.started && tidOf(combat.combatant) === tok.id;
      await tok.update({ [`flags.${ID}.back`]: { round: combat.round, pending: inTurn, user: user.name }, ...(inTurn ? {} : { [`flags.${ID}.run`]: gone(), [`flags.${ID}.auto`]: gone() }) }).catch(e => console.warn(`${ID} | back`, e)); } }
}
/** The turn of a character whose player came back has ended: Angel's ticks go now (F-2). prev: Combat#previous, read before anything awaits. */
async function finishBack(combat, prev) {
  const tok = prev?.combatantId ? combat.combatants.get(prev.combatantId)?.token : null; const b = tok?.getFlag(ID, "back"); if (!b?.pending) return;
  await tok.update({ [`flags.${ID}.back`]: { ...b, pending: false }, [`flags.${ID}.run`]: gone(), [`flags.${ID}.auto`]: gone() });
}
