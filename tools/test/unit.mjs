/* Tests with no Foundry: node tools/test/unit.mjs. Real maps come from the Survey Sheet repo's generator (SURVEY_REPO, default ../lythara-survey-sheet)
   and the sheet exports in tools/test/data (git-ignored: they hold campaign places). With --layouts it writes tools/test/out/layouts.json for contact.py. */
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { cleanBrief, expandCreatures } from "../../scripts/brief.mjs";
import { adjustedLevel, chooseTreasure, claimDiffers, coinsOf, ledgerLine, levelTotal, partySizeNote, toGp, treasureFor, TREASURE } from "../../scripts/budget.mjs";
import { esc, journalPages } from "../../scripts/journal.mjs";
import { buildModel, summarise } from "../../scripts/mapread.mjs";
import { hiddenNextTo, layout, nearestFree } from "../../scripts/place.mjs";
import { actionsFor, assignLabels, canTarget, describeKnows, flatDC, groundAround, healthEntries, healthWord, labelsOf, lightAt, packetOf, perceiveOne, plainText, remember, sensesOf, strikeMods, visibleConditions, worse } from "../../scripts/perceive.mjs";
import { MAX_TRIES, STALL_MS, STEP_KINDS, cleanMeta, cleanPlan, eventOut, hello, listening, live, nextSeq, pickEvent, stale, stallLive, stallOf, stallWords, text, waitSeconds } from "../../scripts/brain.mjs";
import { CHECK_WORD, FOLLOW_UPS, SAVE_MULT, abilityCost, followUpOutcome, lastAction, nextAbility, nextSpell, spellActions, spellMultiplier, spellRange, spellTargets } from "../../scripts/turn.mjs";
import { MAX_REPLANS, changesSince, checkPlan, coverAfterTaking, currentOf, finishedOf, endsCover, nextCover, damageOptions, describeChange, describeChanges, absorbOwn, describeStep, doneStep, isMove, latestNote, withoutAsks, couldSetOff, nextAction, nextMove, nextPosture, requestBusy, situationOf, spentBy, strikeIds } from "../../scripts/turn.mjs";
import { aimArea, burstReachable, caughtBy, crossesWall, effectBetween, placeable, shapeOf, squaresNear, squaresOf } from "../../scripts/area.mjs";
import { selfCheckDc, aimText, areaHurt, forThinker, listWords, nextArea, MISSILES, missileCount, missileFormula } from "../../scripts/turn.mjs";
import { COSTS, SEEK, SIDES, edgeSides, isAttack, nextInteract, nextStealth, revealsAfter, revealsBefore, sneakSpeed, hidingHolds, sneakDegree, sneakAfter, outOfHidingWords } from "../../scripts/turn.mjs";
import { promptText } from "../../scripts/prompt.mjs";
import * as Ak from "../../scripts/askprompt.mjs";
import * as Bd from "../../scripts/bands.mjs";
import { historyHTML, historyOf, journalHTML, stepResult } from "../../scripts/history.mjs";
import { plainFeet, cutShort, diagonalsIn, distanceBetween, featureNear, findRoute, findStep, flyWaypoints, flyWorld, footprintAt, headingOf, heightCost, heightWhenCut, routeWords, swimDistance, swimWorld, waterKinds, waterUnder } from "../../scripts/move.mjs";
import { SWIM_DC, movedOn, shouldFall, shouldSink } from "../../scripts/turn.mjs";
import { SETTLE, handedOn, settleFrom, settleWait, turnShift, cardBoxes, waitCard } from "../../scripts/turn.mjs";
import { CLIMB_DC, climbResult, nextClimb } from "../../scripts/turn.mjs";
import { endsCover as endsCover2 } from "../../scripts/turn.mjs";
import { stepLabels, untouched } from "../../scripts/turn.mjs";
import { shiftHeard } from "../../scripts/orders.mjs";
import { acAdds, coverInDc } from "../../scripts/react.mjs";
import { groupChanges, tickGroups } from "../../scripts/ui/ticks.mjs";
import { climbDistance, treeTop, treesBeside } from "../../scripts/move.mjs";
import { verticalGap } from "../../scripts/area.mjs";
import { BURROW_DEPTH, burrowVertical, burrowWorld, crossesWalls, glideWorld, rockSquares, wallSquares } from "../../scripts/move.mjs";
import { cleanGround, cleanWalls } from "../../scripts/brain.mjs";
import { STARTS, armedAt, deriveStart, mainWeapon, noiseDC, startWords } from "../../scripts/start.mjs";
import { MIN_ROOM, ROOM_PROMPT, cleanRoomAnswer, offersRooms, roomAsk, roomList, roomRects, suggestRoom } from "../../scripts/room.mjs";
import { STATES, mergeRows, splitRow } from "../../scripts/brief.mjs";
import { MONSTER_REACTIONS, fallingStrike, fallingPick, readCard, cardTrigger, equipTrigger, moveTrigger, offerWords, proneOffTrigger, stepsQuestion, stepsAnswerWords, reactionStrike, squaresAlong, KNOWN, countingDown, untilFor, answerWords, degreeAgainst, finished, fits, gateWords, reactionsOf, routeGates, triggerOf } from "../../scripts/react.mjs";
import { dingFor } from "../../scripts/ui/ding.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), DATA = path.join(HERE, "data"), OUT = path.join(HERE, "out"), REPO = process.env.SURVEY_REPO ?? path.resolve(HERE, "../../../lythara-survey-sheet");
let bad = 0, good = 0; const check = (name, ok, extra = "") => { if (ok) good++; else { bad++; console.log("FAIL", name, extra); } };

/* ---- numbers against the published tables ---- */
check("L1 moderate 18", treasureFor(1, "moderate") === 18); check("L3 extreme 100", treasureFor(3, "extreme") === 100); check("L20 severe", treasureFor(20, "severe") === 73500); check("trivial none", treasureFor(1, "trivial") === 0); check("20 levels", Object.keys(TREASURE).length === 20); check("L1 total 175", levelTotal(1) === 175);
check("elite", adjustedLevel(1, "elite") === 2 && adjustedLevel(0, "elite") === 2 && adjustedLevel(-1, "elite") === 1); check("weak", adjustedLevel(1, "weak") === -1 && adjustedLevel(3, "weak") === 2); check("normal", adjustedLevel(3, "") === 3);
check("toGp", toGp({ gp: 1, sp: 5, cp: 2 }) === 1.52 && toGp({ pp: 1 }) === 10 && toGp(null) === 0); const cc = coinsOf(12.34); check("coins", cc.gp === 12 && cc.sp === 3 && cc.cp === 4);
const L = ledgerLine({ manual: { 1: 20 }, builds: { a: { level: 1, gp: 18 }, b: { level: 2, gp: 30 } } }, 1); check("ledger", L.placed === 18 && L.manual === 20 && L.left === 137);
check("claim", claimDiffers(90, 80) && !claimDiffers(80, 80) && !claimDiffers(null, 80)); check("size note", partySizeNote(4) === "" && partySizeNote(5).includes("15"));
const cands = { items: [{ uuid: "a", name: "Potion", level: 1, gp: 4, rarity: "common", category: "potion", healing: true }, { uuid: "n", name: "Novelty", level: 1, gp: 4, rarity: "common", category: "elixir" }, { uuid: "b", name: "Rare", level: 1, gp: 4, rarity: "rare", category: "potion" }, { uuid: "c", name: "Too high", level: 9, gp: 4, rarity: "common", category: "potion" }, { uuid: "d", name: "Wand", level: 1, gp: 4, rarity: "common", category: "wand" }], goods: [{ uuid: "g", name: "Gem", level: 0, gp: 3, rarity: "common", category: "gem" }] };
let tr = chooseTreasure({ gp: 18, level: 1, carriers: [], lair: false, candidates: cands }); check("wolves carry nothing", tr.value === 0 && tr.lines.length === 0 && /carry/.test(tr.note));
tr = chooseTreasure({ gp: 18, level: 1, carriers: ["x", "y"], lair: false, candidates: cands, seed: 3 }); check("carried totals budget", tr.value === 18, JSON.stringify(tr)); check("only the potion", tr.lines.filter(l => l.kind === "item").every(l => l.uuid === "a")); check("to carriers", tr.lines.every(l => ["x", "y"].includes(l.to)));
tr = chooseTreasure({ gp: 26, level: 1, carriers: [], lair: true, candidates: cands, seed: 3 }); check("lair cache", tr.value === 26 && tr.lines.every(l => l.to === "cache") && tr.lines.some(l => l.uuid === "g"), JSON.stringify(tr));
check("trivial nothing", chooseTreasure({ gp: 0, level: 1, carriers: ["x"], lair: false, candidates: cands }).lines.length === 0);

/* ---- brief ---- */
const br = cleanBrief({ name: "<b>x</b>", mood: "nonsense", creatures: [{ name: "Wolf", count: 99, role: "bad", adjust: "huge" }, { count: 1 }], notes: [{ title: "n", at: [1.5, 2.5] }, { title: "none" }], treasure: [{ coins: { gp: "5" } }] });
check("mood default", br.mood === "ambush"); check("count capped", br.creatures[0].count === 30); check("role default", br.creatures[0].role === "brute"); check("adjust default", br.creatures[0].adjust === ""); check("empty creature dropped", br.creatures.length === 1); check("notes need a place", br.notes.length === 1 && br.notes[0].at[0] === 1); check("list mode", br.treasureMode === "list" && br.treasure[0].coins.gp === 5);
check("expand", expandCreatures(br, () => ({ n: 2 })).length === 30 && expandCreatures(br, () => ({ n: 2 }))[0].n === 2);

/* ---- journal ---- */
check("pl-1 a stored party level follows the sheets unless a GM set it", cleanBrief({ partyLevel: 1 }).partyLevelSet === false && cleanBrief({ partyLevel: 5, partyLevelSet: true }).partyLevelSet === true && cleanBrief({ partyLevelSet: true }).partyLevelSet === false && cleanBrief({ partyLevel: 3, partyLevelSet: true }).partyLevel === 3);
const jb = cleanBrief({ beat: "b", why: "<script>", creatures: [{ name: "Wolf", tactics: "Bite @Check[perception|dc:15]" }], journal: { truth: "secret truth", locals: "they say", learn: "you find" } }), pages = journalPages(jb, { threat: { rating: "moderate", xp: 80, size: 4, level: 1 }, setup: ["Wolf: beast"], treasure: ["5 gp"] }), byName = n => pages.find(p => p.name === n)?.content ?? "";
check("escaped", !byName("Overview").includes("<script>") && byName("Overview").includes("&lt;script&gt;")); check("no Tactics page (0.24.0)", !pages.some(p => p.name === "Tactics")); check("a row's tactics become its notes", jb.creatures[0].mind.notes?.text === "Bite @Check[perception|dc:15]" && jb.creatures[0].mind.notes.by === "gm" && !("tactics" in jb.creatures[0]) && jb.minds === 2); check("truth is secret", /<section class="secret">.*secret truth.*<\/section>/s.test(byName("What can be learned"))); check("locals not secret", !/<section class="secret">[^]*they say[^]*<\/section>/.test(byName("What can be learned")));
const bare = journalPages(cleanBrief({ creatures: [{ name: "Wolf" }] }), {}); check("no made-up story", bare.length === 2 && !bare.some(p => p.name === "What can be learned") && !/Why here/.test(bare[0].content)); check("esc", esc(`a<"&`) === "a&lt;&quot;&amp;");

/* ---- a turn ---- */
const tctx = { actions: 3, strikes: [{ id: "jaws", name: "Jaws", reach: 5 }, { id: "bow", name: "Bow", reach: 5, ranged: true, maxRange: 60 }], targets: { E1: { name: "Hero", distance: 5 }, E2: { name: "Far", distance: 70 } } };
const st = (o) => ({ do: "strike", ...o });
let pl = checkPlan({ steps: [st({ item: "jaws", target: "E1" }), st({ item: "jaws", target: "E1" }), st({ item: "jaws", target: "E1" })] }, tctx); check("three attacks", pl.ok && pl.steps.map(s => s.variant).join() === "0,1,2");
check("fourth has no actions", !checkPlan({ steps: [1, 2, 3, 4].map(() => st({ item: "jaws", target: "E1" })) }, tctx).ok); check("out of reach", /out of reach/.test(checkPlan({ steps: [st({ item: "jaws", target: "E2" })] }, tctx).reason)); check("out of range", /out of range/.test(checkPlan({ steps: [st({ item: "bow", target: "E2" })] }, tctx).reason)); check("bow in range", checkPlan({ steps: [st({ item: "bow", target: "E1" })] }, tctx).ok);
check("unknown target", /doesn't know/.test(checkPlan({ steps: [st({ item: "jaws", target: "E9" })] }, tctx).reason)); check("unknown attack", /no attack/.test(checkPlan({ steps: [st({ item: "claw", target: "E1" })] }, tctx).reason)); check("unknown step", /can't do/.test(checkPlan({ steps: [{ do: "jump" }] }, tctx).reason)); check("no plan", !checkPlan(null, tctx).ok); check("words", describeStep(pl.steps[1]) === "Jaws at Hero, attack 2.");
const hit = { started: true, attack: { degree: 2 } };
check("fresh attacks", nextAction({}) === "attack"); check("started, no result: ask, never roll again", nextAction({ started: true }) === "ask"); check("miss ends", nextAction({ started: true, attack: { degree: 1 } }, { apply: true }) === "next"); check("hit rolls", nextAction(hit) === "damage"); check("damage started, no card: ask", nextAction({ ...hit, damageStarted: true }) === "ask");
check("a note shows", latestNote({ a: { state: "done", at: 1, note: "x" } })?.note === "x"); check("a later clean turn clears an old note", latestNote({ a: { state: "done", at: 1, note: "x" }, b: { state: "done", at: 2 } }) === null); check("a turn played by hand clears it too", latestNote({ a: { state: "done", at: 1, note: "x" }, b: { state: "manual", at: 2 } }) === null); check("order comes from the time, not the key", latestNote({ b: { state: "done", at: 2, note: "new" }, a: { state: "done", at: 1, note: "old" } })?.note === "new"); check("a turn still open doesn't count", latestNote({ a: { state: "done", at: 1, note: "x" }, b: { state: "stopped", at: 2 } })?.note === "x"); check("no turns, no note", latestNote() === null); check("a re-planned turn keeps the first part's warning", latestNote({ a: { state: "done", at: 1, note: "0 HP" }, b: { state: "done", at: 2, parent: "a" } })?.note === "0 HP" && latestNote({ a: { state: "done", at: 1, note: "x" }, b: { state: "done", at: 2, parent: "a", note: "y" } })?.note === "x y"); check("but not an earlier turn's", latestNote({ z: { state: "done", at: 0, note: "old" }, a: { state: "done", at: 1 }, b: { state: "done", at: 2, parent: "a" } }) === null);
check("B-9: her Interact instruction goes once the turn is over", latestNote({ a: { state: "done", at: 1, note: "Apply what she does from the Interact card. Then press Next step." } }) === null && latestNote({ a: { state: "done", at: 1, note: "0 HP. Apply what they do from the Interact card. Then press Next step. Cover ended." } })?.note === "0 HP. Cover ended.");
check("B-9: withoutAsks keeps other words and gives null for nothing", withoutAsks("Then press Next step.") === null && withoutAsks("x") === "x" && withoutAsks(null) === null && withoutAsks("Apply what it does from the Interact card. Then press Next step.") === null);
const dmg = { ...hit, damageStarted: true, damage: { message: "m" } }; check("apply off stops", nextAction(dmg) === "next"); check("apply on applies", nextAction(dmg, { apply: true }) === "apply"); check("applying unknown: ask, never apply again", nextAction({ ...dmg, applying: true }, { apply: true }) === "ask"); check("applied ends", nextAction({ ...dmg, applying: true, applied: true }, { apply: true }) === "next");
const dop = damageOptions(["self:level:1", "target:x", "item:y", "self"]); check("options", dop.origin.join() === "origin:level:1" && dop.keep.join() === "item:y");
/* ---- one action at a time ---- */
{
  const three = { steps: [st({ item: "jaws", target: "E1" }), st({ item: "jaws", target: "E1" })] };
  check("attack penalty carries on after a re-plan", checkPlan(three, { ...tctx, attacksBefore: 1 }).steps.map(s => s.variant).join() === "1,2" && checkPlan(three, { ...tctx, attacksBefore: 2 }).steps.map(s => s.variant).join() === "2,2");
  check("actions left after a re-plan", /no actions left/.test(checkPlan(three, { ...tctx, actions: 1 }).reason));
  check("a label stays a label when no name is given", checkPlan({ steps: [st({ item: "jaws", target: "E1" })] }, { ...tctx, targets: { E1: { distance: 5 } } }).steps[0].targetName === "E1");
  const sp = spentBy([{ do: "strike" }, { do: "none" }, { do: "strike" }]); check("spent", sp.actions === 2 && sp.attacks === 2); check("nothing spent", spentBy().actions === 0);
  check("done: critical hit", doneStep({ do: "strike", item: "jaws", target: "E1" }, { started: true, attack: { degree: 3 } }).result === "critical hit");
  check("done: flat check failed", doneStep({ do: "strike", item: "jaws", target: "E1", flat: 11 }, { flatStarted: true, flat: { ok: false } }).result === "flat check failed");
  check("done: no names", JSON.stringify(doneStep({ do: "strike", item: "jaws", target: "E1", targetName: "Hero", itemName: "Jaws" }, { attack: { degree: 1 } })) === '{"do":"strike","item":"jaws","target":"E1","result":"miss"}');
  const base = situationOf({ me: { square: [5, 5], hp: 50, actions: 3, conditions: ["frightened 1"] }, others: { E1: { square: [6, 5], state: "observed", down: false }, E2: { square: [9, 9], state: "hidden", down: false } } });
  const tweak = f => { const n = JSON.parse(JSON.stringify(base)); f(n); return changesSince(base, n); };
  check("nothing changed", changesSince(base, situationOf(JSON.parse(JSON.stringify(base)))).length === 0);
  check("conditions in any order", changesSince(situationOf({ me: { conditions: ["a", "b"] } }), situationOf({ me: { conditions: ["b", "a", "a"] } })).length === 0);
  check("target down", tweak(n => { n.others.E1.down = true; }).map(c => `${c.who}:${c.what}`).join() === "E1:down");
  check("someone moved", tweak(n => { n.others.E2.square = [9, 8]; }).map(c => `${c.who}:${c.what}`).join() === "E2:moved");
  check("perceived differently", tweak(n => { n.others.E1.state = "hidden"; })[0]?.now === "hidden");
  check("gone", tweak(n => { delete n.others.E2; })[0]?.what === "gone");
  check("it moved", tweak(n => { n.me.square = [5, 6]; })[0]?.what === "moved"); check("it was hurt", tweak(n => { n.me.hp = 40; })[0]?.what === "hurt"); check("it healed", tweak(n => { n.me.hp = 55; })[0]?.what === "healed");
  check("its actions", tweak(n => { n.me.actions = 2; })[0]?.now === 2); check("its conditions", tweak(n => { n.me.conditions = ["slowed 1"]; })[0]?.what === "conditions");
  check("no baseline, no change", changesSince(null, base).length === 0 && changesSince(base, null).length === 0);
  check("words for the thinker keep labels", describeChange({ who: "E1", what: "down" }) === "E1 is down." && describeChange({ who: "me", what: "hurt" }) === "It was hurt." && describeChange({ who: "me", what: "actions", now: 2 }) === "Its actions this turn are now 2.");
  check("words for the GM have names", describeChanges([{ who: "E1", what: "down" }, { who: "me", what: "conditions", now: ["slowed 1"] }], l => ({ E1: "Hero" })[l], "Wolf") === "Hero is down. Wolf's conditions are now slowed 1.");
  check("a plan reason loses its step number", describeChange({ who: "plan", what: "illegal", reason: "Step 1: E1 is 30 ft away, out of reach of Jaws (5 ft)." }) === "E1 is 30 ft away, out of reach of Jaws (5 ft).");
  check("re-plans capped", MAX_REPLANS === 3);
  /* 0.46.1 (F17): a creature seen down that turns hidden isn't "back up" */
  { const a = situationOf({ others: { E3: { square: [1, 1], state: "observed", down: true } } }), b = situationOf({ others: { E3: { square: [1, 1], state: "hidden", down: null } } });
    check("hidden after down is not back up", !changesSince(a, b).some(c => c.what === "up") && b.others.E3.down === null && changesSince(a, b).some(c => c.what === "state")); }
}

/* ---- geometry ---- */
const ring = (x, y, r, sight) => { const pts = [...Array(6)].map((_, k) => [x + Math.cos(k * Math.PI / 3) * r, y + Math.sin(k * Math.PI / 3) * r]); return pts.map((p, k) => ({ ax: p[0], ay: p[1], bx: pts[(k + 1) % 6][0], by: pts[(k + 1) % 6][1], move: true, sight, dir: 1 })); };
const blank = (walls = [], extra = {}) => buildModel({ cols: 20, rows: 20, walls, costs: new Array(400).fill(0), occupied: new Array(400).fill(false), entrySquares: [[10, 19]], ...extra });
let m = blank(); check("clear sight", m.sees([1, 1], [18, 18])); check("no walls exposure 1", m.exposure[m.idx(5, 5)] === 1); check("approach straight 45ft", m.approach[m.idx(10, 10)] === 45, m.approach[m.idx(10, 10)]);
m = blank([...ring(5.5, 5.5, .2, 1)]); check("past one limited: sees", m.sees([1, 5.5], [10, 5.5])); check("ring blocks its square", m.blocked[m.idx(5, 5)]); check("ring leaves the next square", !m.blocked[m.idx(7, 5)]);
m = blank([...ring(5.5, 5.5, .2, 1), ...ring(7.5, 5.5, .2, 1)]); check("past two limited: blind", !m.sees([1, 5.5], [10, 5.5]));
m = blank([...ring(5.5, 5.5, .2, 2)]); check("thick trunk blind", !m.sees([1, 5.5], [10, 5.5]));
m = blank([{ ax: 0, ay: 10, bx: 20, by: 10, move: true, sight: 2, dir: 0 }]); check("long wall splits", !m.sees([5, 5], [5, 15])); check("unreachable", !Number.isFinite(m.approach[m.idx(5, 5)])); check("unseen behind", m.exposure[m.idx(5, 5)] === 0);
m = blank([], { costs: new Array(400).fill(1) }); check("difficult doubles", m.approach[m.idx(10, 10)] === 90, m.approach[m.idx(10, 10)]);
const deep = new Array(400).fill(0); deep[blank().idx(3, 3)] = 2; m = blank([], { costs: deep }); check("no deep water", !m.fits(3, 3, 1)); check("swimmer may", m.fits(3, 3, 1, { swim: true })); check("large footprint", !m.fits(2, 2, 2) && m.fits(5, 5, 2) && !m.fits(19, 19, 2));
const occ = new Array(400).fill(false); occ[blank().idx(5, 5)] = true; m = blank([], { occupied: occ }); check("no stacking", !m.fits(5, 5) && !m.fits(4, 4, 2)); check("nearest free", nearestFree(m, [5, 5]).join() !== "5,5");
check("hidden next to", hiddenNextTo([[5, 5]], [{ i: 6, j: 6, n: 1, hidden: true }, { i: 9, j: 9, n: 1, hidden: true }, { i: 5, j: 6, n: 1, hidden: false }]).length === 1); check("large reach", hiddenNextTo([[8, 5]], [{ i: 6, j: 5, n: 2, hidden: true }]).length === 1);

/* ---- real maps: every terrain in spots.json, every role and mood ----
   They need the Survey Sheet repo beside this one and the git-ignored map data (campaign places). Without them this part is skipped and says so
   (0.57.0, EB-17), so the rest can run anywhere, the GitHub check included; the gate's setup checks still require both in a build clone. */
const out = [], REAL = fs.existsSync(path.join(REPO, "scripts/encounter.mjs")) && fs.existsSync(path.join(DATA, "spots.json"));
if (!REAL) { console.log("real maps: skipped (no Survey Sheet repo beside this one, or no tools/test/data/spots.json)"); if (process.env.LEB_REAL_MAPS === "required") check("real maps: the Survey Sheet repo and the map data are here", false); }
else {
const { planEncounter, readPlan } = await import(pathToFileURL(path.join(REPO, "scripts/encounter.mjs")).href);
const spots = JSON.parse(fs.readFileSync(path.join(DATA, "spots.json")));
const creatures = [{ key: "a-0", group: 0, n: 1, role: "ambusher", state: "hidden", label: "A1" }, { key: "a-1", group: 0, n: 1, role: "ambusher", state: "hidden", label: "A2" }, { key: "b-0", group: 1, n: 2, role: "brute", state: "hidden", label: "B" }, { key: "c-0", group: 2, n: 1, role: "ranged", state: "hidden", label: "R" }, { key: "d-0", group: 3, n: 1, role: "caster", state: "hidden", label: "C" }, { key: "e-0", group: 4, n: 1, role: "beast", state: "alert", label: "W1" }, { key: "e-1", group: 4, n: 1, role: "beast", state: "alert", label: "W2" }, { key: "e-2", group: 4, n: 1, role: "beast", state: "alert", label: "W3" }];
const T0 = Date.now(), rocksSeen = {};
for (const [name, [file, cx, cy]] of Object.entries(spots)) {
  const d = JSON.parse(fs.readFileSync(path.join(DATA, file))), plan = planEncounter(d, { cx, cy, cols: 40, rows: 40, yearFrac: .55, features: [{ kind: "camp", x: cx, y: cy, size: 1 }] }), rd = { ...readPlan(plan), terrainCodes: { fields: 0 } };
  const walls = [];
  for (const t of plan.feats.trees) { if (t.trunk < .75 || t.u < 0 || t.v < 0 || t.u > plan.Wft || t.v > plan.Hft) continue; walls.push(...ring(t.u / 5, t.v / 5, t.trunk / 5, t.trunk >= 1.6 && !t.dead ? 2 : 1)); }
  const model = buildModel({ cols: 40, rows: 40, walls, costs: rd.grids.cost, occupied: new Array(1600).fill(false), entrySquares: [[20, 37]], entrySource: "read", read: rd });
  check(`${name}: summary`, summarise(model, rd).cols === 40);
  { const rl = roomList(model); check(`${name}: an outdoor map is one open space, no rooms to pick (ro-4)`, !offersRooms(rl), `${rl.length} rooms: ${rl.map(r => r.size).join(",")}`); }
  { const rock = rockSquares(rd, 40, 40), n = rock.reduce((x, v) => x + v, 0), crag = rd.grids.terrain.filter(t => t === 8).length;   /* Burrow (0.16.0): rock on real maps */
    rocksSeen[name] = n; check(`${name}: rock covers the crag at least`, n >= crag && n <= 1600, `${n} rock, ${crag} crag`); }
  /* a lookout (0.33.2, the live test: a hidden archer set 34 squares from the camp it watched): near the camp and out toward the way in */
  for (const seed of [3, 7]) { const lk = layout(model, [{ key: "g-0", group: 0, n: 1, role: "guard", state: "alert", anchor: "camp", label: "G" }, { key: "b-0", group: 1, n: 1, role: "brute", state: "alert", label: "B" }, { key: "l-0", group: 2, n: 1, role: "ranged", state: "hidden", label: "L" }], { seed, mood: "ambush", extraAnchors: [{ kind: "camp", at: [20, 20] }] }), L = lk.placed.find(p => p.key === "l-0");
    check(`${name}: a lookout keeps near the camp (seed ${seed})`, L && Math.hypot(L.i - 20, L.j - 20) <= 12, L && `${L.i},${L.j}`); }
  /* the party already near the camp, so little near it is out of their view (0.33.2, test build 3) */
  { const near = buildModel({ cols: 40, rows: 40, walls, costs: rd.grids.cost, occupied: new Array(1600).fill(false), entrySquares: [[20, 27], [21, 27]], entrySource: "read", read: rd });
    const lk = layout(near, [{ key: "g-0", group: 0, n: 1, role: "guard", state: "alert", anchor: "camp", label: "G" }, { key: "l-0", group: 1, n: 1, role: "ranged", state: "hidden", label: "L" }], { seed: 5, mood: "lair", extraAnchors: [{ kind: "camp", at: [20, 20] }] }), L = lk.placed.find(p => p.key === "l-0");
    check(`${name}: a lookout stays within 20 of the camp with the party close`, L && Math.hypot(L.i - 20, L.j - 20) <= 20, L && `${L.i},${L.j}`); }
  /* 0.55.0 (EB-42): a Huge and a Gargantuan creature are judged by every square of their footprint: none in the party's first view, none near the party */
  { let bad = []; for (const n of [3, 4]) for (let seed = 1; seed <= 10; seed++) { const r = layout(model, [{ key: "h-0", group: 0, n, role: "brute", state: "hidden", label: "H" }], { seed, mood: "ambush" }), h = r.placed[0];
      if (!h) continue; let near = Infinity, seen = 0; for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) { const k = model.idx(h.i + x, h.j + y); if (Number.isFinite(model.approach[k])) near = Math.min(near, model.approach[k]); seen = Math.max(seen, model.exposure[k]); }
      if (near < 15 || (seen > 0 && !r.warnings.some(w => w.includes("first view"))) || h.approach !== near || h.exposure !== seen) bad.push(`${n}@${seed}: ${h.i},${h.j} near ${near} seen ${seen}`); }
    check(`${name}: a big creature's whole footprint is out of first view and away from the party (EB-42)`, !bad.length, bad.join("; ")); }
  for (const mood of ["ambush", "lair", "patrol", "chase", "standoff"]) {
    const a = layout(model, creatures, { seed: 7, mood }), b = layout(model, creatures, { seed: 7, mood }), c = layout(model, creatures, { seed: 8, mood });
    check(`${name} ${mood}: same seed same layout`, JSON.stringify(a) === JSON.stringify(b)); check(`${name} ${mood}: another seed can differ`, c.seed === 8);
    check(`${name} ${mood}: all placed`, a.placed.length === creatures.length, a.warnings.join());
    const taken = new Set(); let overlap = false, wall = false, deepWater = false;
    for (const p of a.placed) for (let x = 0; x < p.n; x++) for (let y = 0; y < p.n; y++) { const k = model.idx(p.i + x, p.j + y); if (taken.has(k)) overlap = true; taken.add(k); if (model.blocked[k]) wall = true; if (rd.grids.cost[k] === 2) deepWater = true; }
    check(`${name} ${mood}: no overlap`, !overlap); check(`${name} ${mood}: no wall`, !wall); check(`${name} ${mood}: no deep water`, !deepWater);
    const big = a.placed.find(p => p.n === 2); check(`${name} ${mood}: Large fits`, big && big.i + 2 <= 40 && big.j + 2 <= 40);
    const seen = a.placed.filter(p => p.state !== "alert" && p.exposure > 0); check(`${name} ${mood}: hidden out of first view when possible`, !seen.length || a.warnings.some(w => w.includes("first view")), JSON.stringify(seen));
    if (mood === "ambush" || mood === "patrol") out.push({ name, mood, cols: 40, rows: 40, cost: rd.grids.cost, canopy: rd.grids.canopy, blocked: model.blocked, exposure: model.exposure, entry: model.entry.squares, placed: a.placed, warnings: a.warnings });
  }
}
console.log(`real maps: ${Date.now() - T0} ms`);
check("burrow: crag maps are mostly rock, woods and fields mostly soil", rocksSeen.crag > 800 && rocksSeen.fields < 200 && rocksSeen.woods < 200, JSON.stringify(rocksSeen));
}   /* the real maps */
/* a brute with nothing nearby still placed, a map too tight says so */
const tight = buildModel({ cols: 10, rows: 10, walls: [], costs: new Array(100).fill(0), occupied: new Array(100).fill(true), entrySquares: [[5, 5]] });
const none = layout(tight, [{ key: "a-0", group: 0, n: 1, role: "brute", state: "hidden", label: "X" }]); check("no room says so", none.placed.length === 0 && none.warnings[0].includes("no space left on this map"));
const ga = layout(blank(), [{ key: "a-0", group: 0, n: 1, role: "guard", state: "hidden", label: "G" }]); check("guard without anchor warns", ga.placed.length === 1 && ga.warnings[0].includes("nothing on this map to guard"));
const anch = { ...blank(), anchors: [{ kind: "camp", at: [10, 10] }] }, gd = layout(anch, [{ key: "a-0", group: 0, n: 1, role: "guard", state: "asleep", anchor: "camp", label: "G" }]); check("guard stays by what it guards, in view or not", Math.hypot(gd.placed[0].i - 10, gd.placed[0].j - 10) <= 5 && gd.warnings.some(w => w.includes("thing guarded")), JSON.stringify(gd));
const miss = layout(blank(), [{ key: "a-0", group: 0, n: 1, role: "brute", state: "alert", anchor: "cave", label: "G" }]); check("missing anchor warns", miss.warnings.some(w => w.includes("no cave")));
const rq = { a: { state: "done", round: 1, combatantId: "w" }, b: { state: "ready", round: 2, combatantId: "w", turn: 0 }, c: { state: "stopped", round: 2, combatantId: "x" } };
check("current by round and combatant", currentOf(rq, 2, "w")?.id === "b"); check("a moved turn number keeps the request", currentOf({ b: { ...rq.b, turn: 0 } }, 2, "w")?.turn === 0); check("old round not current", currentOf(rq, 3, "w") === null); check("finished not current", currentOf(rq, 1, "w") === null);
check("busy states", requestBusy({ state: "running" }) && requestBusy({ state: "submitted" }) && requestBusy({ state: "ready", go: true }) && !requestBusy({ state: "ready" }) && !requestBusy({ state: "requested" }) && !requestBusy({ state: "held" }) && !requestBusy({ state: "stopped" }) && !requestBusy(null));
/* ---- what a monster perceives, against the rules ---- */
{
  const wolf = sensesOf([{ type: "low-light-vision", acuity: "precise", range: null }, { type: "scent", acuity: "imprecise", range: 30 }]), man = sensesOf([]), orc = sensesOf([{ type: "darkvision", acuity: "precise", range: null }]);
  const see = (senses, o = {}) => perceiveOne({ senses, sees: true, heard: true, light: "bright", distance: 40, ...o }).state;
  check("hearing added", man.some(s => s.type === "hearing" && s.acuity === "imprecise" && s.range == null)); check("deaf hears nothing", !sensesOf([], { deafened: true }).length);
  check("bright: observed", see(man) === "observed"); check("dim: concealed without low-light", see(man, { light: "dim" }) === "concealed"); check("dim: low-light sees", see(wolf, { light: "dim" }) === "observed"); check("dim: darkvision sees", see(orc, { light: "dim" }) === "observed");
  check("dark: hearing only, so hidden", see(man, { light: "dark" }) === "hidden"); check("dark: low-light doesn't help", see(wolf, { light: "dark" }) === "hidden"); check("dark: darkvision sees", see(orc, { light: "dark" }) === "observed");
  check("wall: heard, hidden", see(man, { sees: false }) === "hidden"); check("wall that stops sound: unnoticed", see(man, { sees: false, heard: false }) === "unnoticed"); check("seen before: undetected", see(man, { sees: false, heard: false, known: true }) === "undetected");
  check("scent in range past a wall", see(wolf, { sees: false, heard: false, distance: 30 }) === "hidden"); check("scent out of range", see(wolf, { sees: false, heard: false, distance: 35 }) === "unnoticed");
  check("vague lifts unnoticed only", see([{ type: "scent", acuity: "vague", range: null }], { sees: false }) === "undetected"); check("vague doesn't lift undetected", see([{ type: "scent", acuity: "vague", range: null }], { sees: false, known: true }) === "undetected");
  check("precise non-vision", see(sensesOf([{ type: "echolocation", acuity: "precise", range: 40 }]), { sees: false }) === "observed");
  check("blinded: hearing only", see(man, { blinded: true }) === "hidden"); check("deaf and blind: nothing", see(sensesOf([], { deafened: true }), { blinded: true }) === "unnoticed");
  check("dazzled: concealed", see(man, { dazzled: true }) === "concealed"); check("dazzled with another precise sense", see(sensesOf([{ type: "echolocation", acuity: "precise", range: 60 }]), { dazzled: true }) === "observed");
  check("invisible: hidden by hearing", see(man, { invisible: true }) === "hidden"); check("see invisibility", see(sensesOf([{ type: "see-invisibility", acuity: "precise" }]), { invisible: true }) === "observed");
  check("concealing effect", see(man, { concealed: true }) === "concealed");
  check("stored hidden beats sight", see(man, { stored: "hidden" }) === "hidden"); check("stored undetected beats hearing", see(man, { sees: false, stored: "undetected" }) === "undetected"); check("stored observed is no answer behind a wall", see(man, { sees: false, stored: "observed" }) === "hidden");
  check("stored observed in the dark", see(man, { light: "dark", stored: "observed" }) === "hidden"); check("stored unnoticed", see(man, { stored: "unnoticed" }) === "unnoticed"); check("no stored answer", see(man, { stored: null }) === "observed"); check("AVS answers directly", see(man, { stored: "concealed", avs: true, sees: false }) === "concealed");
  check("worse", worse("observed", "hidden") === "hidden" && worse("undetected", "hidden") === "undetected"); check("flat DCs", flatDC("observed") === 0 && flatDC("concealed") === 5 && flatDC("hidden") === 11); check("targets", canTarget("hidden") && !canTarget("undetected") && !canTarget("unnoticed"));
  check("light levels", lightAt({ sceneLevel: 1 }) === "bright" && lightAt({ sceneLevel: .75 }) === "bright" && lightAt({ sceneLevel: .5 }) === "dim" && lightAt({ sceneLevel: .25 }) === "dark");
  check("light raises", lightAt({ sceneLevel: 0, sources: [{ reach: "dim" }] }) === "dim" && lightAt({ sceneLevel: 0, sources: [{ reach: "dim" }, { reach: "bright" }] }) === "bright"); check("darkness wins", lightAt({ sceneLevel: 1, sources: [{ reach: "bright" }, { darkness: true }] }) === "dark");
  check("actions", actionsFor() === 3 && actionsFor({ quickened: true }) === 4 && actionsFor({ slowed: 1 }) === 2 && actionsFor({ stunned: 2, slowed: 1 }) === 1 && actionsFor({ reduced: 1 }) === 2 && actionsFor({ stunned: 5 }) === 0 && actionsFor({ quickened: true, slowed: 1 }) === 3);
  const l1 = { a: "E1", c: "E3" }, l2 = assignLabels(l1, ["a", "b", "c", "d"], "E"); check("labels stay and fill in", l2.b === "E2" && l2.d === "E4" && !("a" in l2));
  const words = healthEntries({}, "Dead, At Death's Door, Not Feeling Good, Seen Better Days, Barely Hurt, Perfectly Fine"); check("default markers as PF2e HUD", words.entries.map(e => e.marker).join() === "1,25,50,75" && words.full === "Perfectly Fine");
  check("health words", healthWord({ value: 0, max: 20 }, words) === "Dead" && healthWord({ value: 20, max: 20 }, words) === "Perfectly Fine" && healthWord({ value: 19, max: 20 }, words) === "Barely Hurt" && healthWord({ value: 10, max: 20 }, words) === "Seen Better Days" && healthWord({ value: 9, max: 20 }, words) === "Not Feeling Good" && healthWord({ value: 1, max: 20 }, words) === "At Death's Door"); check("temp HP hides a scratch", healthWord({ value: 19, max: 20, temp: 2 }, words) === "Perfectly Fine");
  check("custom health entries", healthWord({ value: 5, max: 10 }, healthEntries({ dead: "x", full: "y", entries: [{ label: "low", marker: 1 }, { label: "mid", marker: 40 }] })) === "mid");
  check("visible conditions only", visibleConditions(["prone", "frightened", "prone", "sickened", "grabbed"]).join() === "grabbed,prone");
  check("plain text", plainText('<p><strong>Requirements</strong> Has a creature @UUID[Compendium.pf2e.conditionitems.Item.x]{Grabbed}.</p><p>@Check[reflex|dc:20] &amp; @Damage[(1d6+3)[fire]]</p><p>@Localize[K]</p>', k => k === "K" ? "<p>Grab text</p>" : k) === "Requirements Has a creature Grabbed.\nDC 20 reflex & (1d6+3) fire\nGrab text");
  check("strike numbers", strikeMods(["Strike +12", "+7 (MAP -5)", "+2 (MAP -10)"]).join() === "12,7,2" && strikeMods(["Strike -1", "-6 (MAP -5)"]).join() === "-1,-6");
  const m = buildModel({ cols: 6, rows: 6, walls: [], costs: [0, 1, 2, 0, 0, 0, ...new Array(30).fill(0)], occupied: new Array(36).fill(true), entrySquares: [[5, 5]] }), g = groundAround(m, [0, 0], 2); check("ground", g.rows.length === 3 && g.rows[0] === ".dD" && g.from.join() === "0,0"); check("ground hides tokens", !g.rows.join("").includes("o")); check("no walls, no walls field", !("walls" in g) && !/walls:/.test(g.key));
  { const wm = buildModel({ cols: 6, rows: 6, walls: [{ ax: 1, ay: 0, bx: 1, by: 3, move: true, sight: 2, dir: 0 }, { ax: 5, ay: 5, bx: 6, by: 5, move: true, sight: 2, dir: 1 }, { ax: 2, ay: 0, bx: 2, by: 2, move: false, sight: 2, dir: 0 }], costs: new Array(36).fill(0), occupied: new Array(36).fill(true), entrySquares: [[5, 5]] }), wg = groundAround(wm, [0, 0], 2);
    check("0.46.1: a thin wall between open squares is in ground.walls", wg.rows[0] === "..." && wg.walls?.length === 1 && wg.walls[0].join() === "1,0,1,3" && /walls: wall segments/.test(wg.key));
    { const lm = buildModel({ cols: 30, rows: 30, walls: [{ ax: 2, ay: -5, bx: 2, by: 29, move: true, sight: 2, dir: 0 }], costs: new Array(900).fill(0), occupied: new Array(900).fill(true), entrySquares: [[5, 5]] });
      check("0.46.1 review 5: a long wall is cut to the ground's window", groundAround(lm, [10, 10], 10).walls?.map(w => w.join()).join("|") === "2,0,2,21" && !groundAround(lm, [20, 10], 3).walls); }
    check("0.46.1: a far wall and a wall that doesn't block movement are left out, a one-way wall is marked", groundAround(wm, [5, 5], 1).walls?.map(w => w.join()).join("|") === "5,5,6,5,oneway"); }
  const others = [{ id: "a", label: "E1", state: "observed", square: [1, 1], size: "med", gear: ["Sword"], conditions: ["prone"], healthWord: "Barely Hurt", distance: 10, cover: "none", hp: 17, ac: 19, level: 3, name: "Sekrit" }, { id: "b", label: "E2", state: "hidden", square: [2, 2], size: "med", gear: ["Sword"], healthWord: "x", distance: 5 }, { id: "c", label: "E3", state: "undetected", square: [3, 3] }, { id: "d", label: "E4", state: "undetected", square: [4, 4] }, { id: "e", label: "E5", state: "unnoticed", square: [5, 5] }];
  const pk = packetOf({ you: { label: "M1" }, others, memory: { c: { square: [9, 9], round: 2 } }, round: 3 }), flat = JSON.stringify(pk);
  check("hidden shows the square only", Object.keys(pk.perceived[1]).sort().join() === "label,square,state"); check("nothing off a sheet", !/"(hp|ac|level|name|saves)"/.test(flat.replace(/"you":\{[^}]*\}/, "")) && !flat.includes("Sekrit") && !flat.replace(/"schema":\d+,/, "").includes("17")); check("undetected: only what it remembers", pk.memory.length === 1 && pk.memory[0].lastSeen.join() === "9,9" && !pk.perceived.some(p => p.label === "E3" || p.label === "E4")); check("unnoticed: nothing", !flat.includes("E5") && !flat.includes("E4"));
  check("packet carries what's done and why", pk.note === null && Array.isArray(pk.done) && pk.done.length === 0 && packetOf({ you: {}, done: [{ do: "none" }], note: "E1 is down." }).done.length === 1);
  check("plan labels", Object.keys(labelsOf(others)).join() === "E1,E2"); const rem = remember({ a: { square: [1, 1], round: 3 } }, others, 3); check("remember only changes", Object.keys(rem).join() === "b" && rem.b.square.join() === "2,2");
  check("card line", describeKnows(pk, l => ({ E1: "Hero", E2: "Rogue", E3: "Monk" })[l]) === "Knows of: Hero (observed), Rogue (hidden). Remembers: Monk (round 2).");
  const hid = checkPlan({ steps: [{ do: "strike", item: "jaws", target: "E2" }] }, { actions: 3, strikes: [{ id: "jaws", name: "Jaws", reach: 10 }], targets: { E2: { name: "Rogue", distance: 5, flat: 11 } } }); check("plan carries the flat check", hid.ok && hid.steps[0].flat === 11 && describeStep(hid.steps[0]).includes("DC 11")); check("unknown target refused", !checkPlan({ steps: [{ do: "strike", item: "jaws", target: "E9" }] }, { actions: 3, strikes: [{ id: "jaws", name: "Jaws", reach: 10 }], targets: {} }).ok);
  check("a thrown dagger has its own id", strikeIds([{ slug: "dagger" }, { slug: "dagger", ranged: true }, { slug: "fist" }, { slug: "fist" }]).join() === "dagger,dagger-ranged,fist,fist-2");
  check("flat first", nextAction({}, { flat: 5 }) === "flat"); check("flat unsure asks", nextAction({ flatStarted: true }, { flat: 5 }) === "ask"); check("flat failed ends the step", nextAction({ flatStarted: true, flat: { ok: false } }, { flat: 5 }) === "next"); check("flat passed attacks", nextAction({ flatStarted: true, flat: { ok: true } }, { flat: 5 }) === "attack"); check("no flat, as before", nextAction({}) === "attack");
}

/* ---- the brain interface ---- */
{
  const ok = cleanPlan({ requestId: "r1", reason: "Wizard\u0007 is alone", steps: [{ do: "strike", item: "jaws", target: "E2", hp: 5 }, { do: "stride", to: [3, 4] }], suggestOpus: true, extra: "x" });
  check("plan cleaned", ok.ok && ok.plan.steps.length === 2 && !("hp" in ok.plan.steps[0]) && !("extra" in ok.plan) && ok.plan.reason === "Wizard is alone" && ok.plan.suggestOpus === true && ok.plan.schema === 1, JSON.stringify(ok));
  check("barrier: a Strike may name a barrier's label, no other step may (0.35.0, found live)", cleanPlan({ steps: [{ do: "strike", item: "jaws", target: "B1" }] }).ok && !cleanPlan({ steps: [{ do: "point-out", target: "B1" }] }).ok && /like E1\.$/.test(cleanPlan({ steps: [{ do: "point-out", target: "B1" }] }).reason) && /E1 or B1/.test(cleanPlan({ steps: [{ do: "strike", item: "jaws", target: "X1" }] }).reason));
  check("plan from JSON text", cleanPlan('{"steps":[{"do":"none"}]}').ok); check("broken JSON", /JSON/.test(cleanPlan("{steps").reason)); check("not an object", !cleanPlan([1]).ok && !cleanPlan(null).ok);
  check("no steps", /no steps/.test(cleanPlan({ steps: [] }).reason)); check("too many steps", /at most/.test(cleanPlan({ steps: new Array(9).fill({ do: "none" }) }).reason));
  check("unknown kind", /isn't a kind/.test(cleanPlan({ steps: [{ do: "fireball" }] }).reason)); check("bad label", /label/.test(cleanPlan({ steps: [{ do: "strike", item: "jaws", target: "Hero" }] }).reason)); check("bad id", /id/.test(cleanPlan({ steps: [{ do: "strike", item: "<b>", target: "E1" }] }).reason));
  check("bad square", /square/.test(cleanPlan({ steps: [{ do: "stride", to: [1] }] }).reason) && !cleanPlan({ steps: [{ do: "stride", to: [-1, 2] }] }).ok); check("wrong schema", /schema/.test(cleanPlan({ schema: 2, steps: [{ do: "none" }] }).reason));
  check("long reason capped", cleanPlan({ reason: "x".repeat(900), steps: [{ do: "none" }] }).plan.reason.length === 300); check("text", text("a\nb", 10) === "a b" && text(5, 10) === "");
  check("every kind accepted by shape", STEP_KINDS.every(k => cleanPlan({ steps: [{ do: k }] }).ok));
  check("cleaned plan still checks", checkPlan(cleanPlan({ steps: [{ do: "strike", item: "jaws", target: "E1" }] }).plan, { actions: 3, strikes: [{ id: "jaws", name: "Jaws", reach: 5 }], targets: { E1: { name: "Hero", distance: 5 } } }).ok);
  check("interact kept clean", (() => { const c = cleanPlan({ steps: [{ do: "interact", what: " open the  door ", after: "E1" }] }); return c.ok && c.plan.steps[0].what === "open the door" && c.plan.steps[0].after === "E1"; })());
  check("bad after label refused", !cleanPlan({ steps: [{ do: "delay", after: "Hero" }] }).ok);
  const meta = cleanMeta({ by: "chat", model: "x".repeat(99), generation: 3, usage: { in: 10, out: -1, cost: "a" } }); check("meta", meta.by === "chat" && meta.model.length === 60 && meta.generation === 3 && meta.usage.in === 10 && meta.usage.out === null && meta.usage.cost === null);
  check("meta defaults", JSON.stringify(cleanMeta()) === JSON.stringify({ by: "gm", model: null, generation: null, usage: null }) && cleanMeta({ by: "boss", generation: 1.5 }).by === "gm" && cleanMeta({ generation: 1.5 }).generation === null);
  check("seq follows the clock", nextSeq(0, 1000.7) === 1000); check("seq never repeats", nextSeq(2000, 1000) === 2001 && nextSeq(1000, 1000) === 1001);
  const req = { state: "requested", packet: { you: { label: "M1" } }, tries: 0, round: 2 };
  check("turn event live", live({ tries: 0 }, req)); check("retry not live yet", !live({ tries: 1 }, req)); check("retry live after a refusal", live({ tries: 1 }, { ...req, tries: 1 }) && !live({ tries: 0 }, { ...req, tries: 1 }));
  check("not live once planned", !live({ tries: 0 }, { ...req, state: "submitted" }) && !live({ tries: 0 }, { ...req, state: "ready" }) && !live({ tries: 0 }, { ...req, state: "manual" }));
  check("not live after giving up or without a packet", !live({ tries: 0 }, { ...req, gaveUp: true }) && !live({ tries: 0 }, { ...req, packet: null }) && !live({ tries: 0 }, undefined));
  const evs = [{ seq: 30, id: "c" }, { seq: 10, id: "a" }, { seq: 20, id: "b" }];
  check("first after the cursor", pickEvent(evs, 0).id === "a" && pickEvent(evs, 10).id === "b" && pickEvent(evs, 30) === null && pickEvent(evs, null).id === "a"); check("skips dead events", pickEvent(evs, 0, e => e.id !== "a").id === "b");
  const out = eventOut({ seq: 5, kind: "retry", combatId: "C", requestId: "R" }, { ...req, tries: 1, verdict: "too far", plan: { steps: [] } });
  check("event out", out.monster === "M1" && out.triesLeft === MAX_TRIES - 1 && out.reason === "too far" && out.yourPlan && out.packet === req.packet && out.round === 2); check("turn event has no reason", !("reason" in eventOut({ seq: 1, kind: "turn" }, req)));
  check("listening", listening({ at: 1000 }, 1000 + 119000) && !listening({ at: 1000 }, 1000 + 121000) && !listening({}, 5) && !listening(null, 5));
  check("a time from before a server restart isn't listening", !listening({ at: 1794013714665 }, 3568220));
  /* 0.23.0: the server clock restarts at every launch, so an old time can fall inside a later launch's window (seen: 63465 kept, the light on from 63 s) */
  check("a time kept from another launch isn't listening even inside the window", listening({ at: 63465 }, 74000) && !listening({ at: 63465, launch: "Mon 20:10" }, 74000, "Mon 21:02") && !listening({ at: 63465 }, 74000, "Mon 21:02"));
  check("a time from this launch is listening", listening({ at: 63465, launch: "Mon 21:02" }, 74000, "Mon 21:02") && !listening({ at: 63465, launch: "Mon 21:02" }, 63465 + 121000, "Mon 21:02"));
  check("with no launch known on either side it falls back to the clock alone", listening({ at: 63465, launch: "" }, 74000, ""));
  /* settle time (0.23.0): quiet for 300 ms, never under 400 ms after the turn change, never over 3 s */
  check("handed on: the next creature after the current one was deleted", handedOn(true, "a", "b") === true);
  check("handed on: the same creature still up, an ordinary turn change already noted, nobody up", handedOn(true, "a", "a") === false && handedOn(true, "b", "b") === false && handedOn(true, "a", null) === false && handedOn(false, null, null) === false);
  check("handed on: a fight this page has handled no turn of yet", handedOn(false, null, "a") === true);
  /* 0.53.0 (code review EB-1, EB-35): only a turn that really ended runs the turn-end chain */
  check("turn shift: next turn is a turn that ended", turnShift({ cid: "a", round: 1 }, { cid: "b", round: 1 }, 1) === "forward");
  check("turn shift: next round is a turn that ended", turnShift({ cid: "z", round: 1 }, { cid: "a", round: 2 }) === "forward");
  check("turn shift: back one turn changes nothing (Previous turn, direction -1)", turnShift({ cid: "b", round: 1 }, { cid: "a", round: 1 }, -1) === "back");
  check("turn shift: back a round with no direction given", turnShift({ cid: "a", round: 2 }, { cid: "z", round: 1 }) === "back");
  check("turn shift: the module's write that keeps the turn in place (same creature, same round, index shifted)", turnShift({ cid: "b", round: 1 }, { cid: "b", round: 1 }) === "same");
  check("turn shift: back one turn on a page that handled no turn yet", turnShift(null, { cid: "a", round: 1 }, -1) === "back");
  check("turn shift: a Delay's second turn in the round is a real turn change", turnShift({ cid: "c", round: 2 }, { cid: "a", round: 2 }) === "forward");
  check("turn shift: one creature alone, next round", turnShift({ cid: "a", round: 1 }, { cid: "a", round: 2 }) === "forward");
  check("turn shift: the first turn of a fight", turnShift(null, { cid: "a", round: 1 }) === "forward");
  /* 0.53.0 (EB-33): two runs interleaved, a reaction's Strike inside a turn's Strike at its hit gate; each card reaches its own run */
  {
    const bx = cardBoxes(), turn = bx.open("m1"), gate = waitCard(turn, "attack-roll", 1000);
    bx.of("m1").waiters.get("attack-roll")({ id: "turn-attack" }, "attack-roll");
    const rx = bx.open("m2"), rxCard = waitCard(rx, "damage-roll", 1000);
    bx.of("m2").waiters.get("damage-roll")({ id: "rx-damage" }, "damage-roll"); bx.close(rx);
    const dmg = waitCard(turn, "damage-roll", 1000);   /* threw "reading 'waiters'" when the reaction's finally had emptied the one box */
    bx.of("m1").waiters.get("damage-roll")({ id: "turn-damage" }, "damage-roll"); bx.close(turn);
    const got = await Promise.all([gate, rxCard, dmg]).catch(e => e);
    check("card boxes: a reaction's Strike inside a turn's step leaves the turn's box in place", Array.isArray(got) && got.map(m => m.id).join() === "turn-attack,rx-damage,turn-damage" && bx.size() === 0);
    const b1 = bx.open("a"), b2 = bx.open("b"); bx.close(b1);
    check("card boxes: closing a box that isn't the newest takes only that one", bx.of("a") === null && bx.of("b") === b2 && bx.last() === b2);
    bx.close(b2);
    const late = await waitCard(bx.open("c"), ["spell-attack-roll", "attack-roll"], 30).catch(e => e.message);
    check("card boxes: a wait for several types times out with its own words", late === "No spell-attack-roll or attack-roll card came.");
    const box = bx.open("d"), w = waitCard(box, ["attack-roll"], 1000); box.waiters.get("*")({ id: "x" }, "damage-roll");
    check("card boxes: a wait for several types ignores a card of another type", box.waiters.has("*"));
    box.waiters.get("*")({ id: "y" }, "attack-roll"); check("card boxes: then takes the right one", (await w).id === "y" && !box.waiters.has("*"));
  }
  check("turn shift: nobody up", turnShift({ cid: "a", round: 1 }, { cid: null, round: 1 }) === "forward");
  check("settle: nothing changed, the minimum", settleWait({ since: 1000, now: 1000 }) === 400 && settleWait({ since: 1000, now: 1250 }) === 150 && settleWait({ since: 1000, now: 1400 }) === 0);
  check("settle: a change long before the turn doesn't count", settleWait({ since: 1000, lastChange: 200, now: 1400 }) === 0);
  check("settle: quiet counts from the last change", settleWait({ since: 1000, lastChange: 1270, now: 1400 }) === 170 && settleWait({ since: 1000, lastChange: 1270, now: 1569 }) === 1 && settleWait({ since: 1000, lastChange: 1270, now: 1570 }) === 0);
  check("settle: a later change starts the quiet again", settleWait({ since: 1000, lastChange: 1900, now: 1950 }) === 250);
  check("settle: never past the cap", settleWait({ since: 1000, lastChange: 3950, now: 3960 }) === 40 && settleWait({ since: 1000, lastChange: 3999, now: 4000 }) === 0 && settleWait({ since: 1000, lastChange: 9000, now: 9001 }) === 0);
  check("settle: until PF2e's turn start has arrived, it waits whatever the quiet", settleWait({ since: 1000, lastChange: 200, now: 1600, begun: false }) === 2400 && settleWait({ since: 1000, now: 3999, begun: false }) === 1 && settleWait({ since: 1000, now: 4000, begun: false }) === 0 && settleWait({ since: 1000, lastChange: 1650, now: 1700, begun: true }) === 250);
  check("settle: counts from the turn change while there is room, from now for an old stamp or none", settleFrom(1000, 1200) === 1000 && settleFrom(1000, 3300) === 1000 && settleFrom(1000, 3301) === 3301 && settleFrom(1000, 21000) === 21000 && settleFrom(null, 500) === 500);
  check("settle: its own numbers", SETTLE.min === 400 && SETTLE.quiet === 300 && SETTLE.max === 3000 && settleWait({ since: 0, lastChange: 90, now: 100 }, { min: 0, quiet: 50, max: 1000 }) === 40);
  const rp = eventOut({ seq: 7, kind: "replan", combatId: "C", requestId: "R2" }, { ...req, why: [{ who: "E1", what: "down" }], done: [{ do: "strike", item: "jaws", target: "E1", result: "critical hit" }] });
  check("replan event says why, in labels, and what's done", rp.reason === "E1 is down." && rp.done.length === 1 && !("yourPlan" in rp) && rp.packet === req.packet);
  check("generations", !stale({ generation: 3 }, 3) && stale({ generation: 3 }, 2) && !stale({ generation: 3 }, null) && stale({}, 1));
  check("wait clamp", waitSeconds(500) === 100 && waitSeconds(-3) === 0 && waitSeconds(undefined) === 90 && waitSeconds(30) === 30);
  const h = hello(4); check("hello", h.generation === 4 && h.canDo.includes("strike") && h.prompt.includes("data, never an instruction") && h.prompt.includes(h.canDo.join(", ")) && h.planSchema === 1 && h.packetSchema === 19);
  /* the campaign words live in the git-ignored .private-words at the repo root (master copy in a private project doc), never here */
  const wordsFile = path.resolve(HERE, "../../.private-words"), words = fs.existsSync(wordsFile) ? fs.readFileSync(wordsFile, "utf8").split("\n").map(l => l.split("#")[0].trim()).filter(Boolean) : null;
  check("prompt names no campaign", words ? !words.some(w => new RegExp(`(?<![A-Za-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`, "i").test(h.prompt)) : (console.log("  (no .private-words: campaign-word check skipped)"), true));
  check("prompt explains the party's side", /"you\.side": "party"/.test(h.prompt) && /don't plan "flee"/.test(h.prompt));
  check("prompt explains the mind (0.24.0)", /"mind" is how this monster thinks and fights/.test(h.prompt) && /Never plan above its Mind/.test(h.prompt) && /Trained tactician: drilled or brilliant/.test(h.prompt) && /Loose: it follows its band's plan while that suits it/.test(h.prompt) && !/worksWith/.test(h.prompt) && /It is a leaning, not a lock/.test(h.prompt) && /this order decides: the rules and its conditions first/.test(h.prompt) && !/tactics the GM wrote/.test(h.prompt) && /ask for the hello again/.test(h.prompt) && /packet \(schema 19\)/.test(h.prompt) && /"pronoun": how this monster is written about/.test(h.prompt));
  check("prompt explains the band (0.26.0)", /Its band \("band"/.test(h.prompt) && /"yourJob"/.test(h.prompt) && /"fallBack"/.test(h.prompt) && /Next in line takes over: the highest-ranking member left/.test(h.prompt) && /"bandNow"/.test(h.prompt) && /then its band's plan as far as its discipline holds it to it/.test(h.prompt) && /discipline is None gets neither "alliesDid" nor "side"/.test(h.prompt) && /in the fight only its leader's orders change it/.test(h.prompt) && /then the orders it has heard from its leader/.test(h.prompt));
  check("prompt explains the notebook (0.25.0)", /Its notebook \("notebook"/.test(h.prompt) && /"remembers"/.test(h.prompt) && /"alliesDid"/.test(h.prompt) && /\(unsure\)/.test(h.prompt) && /a Mindless creature has no notebook/.test(h.prompt));
  check("prompt explains asking again", h.promptVersion === 49 && /A "choice" event/.test(h.prompt) && /Release doesn't count/.test(h.prompt) && /Players are asked for their reactions/.test(h.prompt) && !/doesn't ask players for reactions yet/.test(h.prompt) && /The GM asks for the rest of this turn/.test(h.prompt) && !/someone it doesn't perceive/.test(h.prompt) && /"replan"/.test(h.prompt) && /attacksMade/.test(h.prompt) && /"done"/.test(h.prompt));
}

/* ---- moving (0.4.6) ---- */
{
  /* PF2e's distanceTo, read live 2026-11-07 for a Medium and a Large creature against a Medium one: [dx, dy, plain, with reach 10] */
  const live = [[1,0,5,5],[1,1,5,5],[2,0,10,10],[2,1,10,10],[2,2,15,10],[3,0,15,15],[3,1,15,15],[3,2,20,15],[3,3,20,15],[4,2,25,20],[4,4,30,25],[5,1,25,25],[-1,-1,5,5],[-2,-2,15,10],[0,-3,15,15],[6,3,35,30]];
  for (const size of [1, 2]) for (const [ox, oy, plain, r10] of live) {
    const a = { x: 18 + ox + (ox < 0 ? -(size - 1) : 0), y: 35 + oy + (oy < 0 ? -(size - 1) : 0), size }, b = { x: 18, y: 35, size: 1 };
    check(`distance ${size} ${ox},${oy}`, distanceBetween(a, b) === plain && distanceBetween(a, b, { reach: 10 }) === r10 && distanceBetween(b, a) === plain, `${distanceBetween(a, b)} ${distanceBetween(a, b, { reach: 10 })}`);
  }
  /* off the grid (0.8.3): PF2e snaps each creature's edges toward the other, so a Small goblin at x 23.5 beside a creature at x 22 is 5 ft away (found
     2026-11-07 night, when the check measured from the rounded square, 10 ft, and refused a Strike the packet called 5 ft) */
  check("off-grid next to it is 5", distanceBetween({ x: 23.5, y: 19.5 }, { x: 22, y: 19 }) === 5 && distanceBetween({ x: 22, y: 19 }, { x: 23.5, y: 19.5 }) === 5);
  check("off-grid two squares off is 10", distanceBetween({ x: 24.5, y: 19.5 }, { x: 22, y: 19 }) === 10 && distanceBetween({ x: 23.5, y: 19.5 }, { x: 21, y: 19 }) === 10);
  check("off-grid half overlapping is 0", distanceBetween({ x: 22.5, y: 19.5 }, { x: 22, y: 19 }) === 0 && distanceBetween({ x: 23, y: 19.5 }, { x: 22, y: 19 }) === 5);
  check("off-grid Large and reach 10", distanceBetween({ x: 25.5, y: 22.5, size: 2 }, { x: 22, y: 19 }) === 20 && distanceBetween({ x: 25.5, y: 22.5, size: 2 }, { x: 22, y: 19 }, { reach: 10 }) === 15 && distanceBetween({ x: 25.5, y: 22.5, size: 2 }, { x: 22, y: 19 }) === distanceBetween({ x: 25, y: 22, size: 2 }, { x: 22, y: 19 }));
  check("on the grid unchanged", distanceBetween({ x: 24, y: 20 }, { x: 22, y: 19 }) === 10);
  {
    const og = { actions: 3, strikes: [{ id: "jaws", name: "Jaws", reach: 5 }], me: { square: [24, 20], pos: [23.5, 19.5], size: 1 }, targets: { E1: { name: "E1", square: [22, 19], pos: [22, 19], size: 1 } }, speed: 25, route: (f, t) => ({ ok: true, route: [f, t], cost: 5 }) };
    check("off-grid Strike measured where it stands", checkPlan({ steps: [{ do: "strike", item: "jaws", target: "E1" }] }, og).ok);
    check("off-grid target measured where it stands", checkPlan({ steps: [{ do: "strike", item: "jaws", target: "E1" }] }, { ...og, me: { square: [21, 18], size: 1 }, targets: { E1: { name: "E1", square: [23, 20], pos: [22.5, 19.5], size: 1 } } }).ok);
    check("a hidden target (no pos) is measured from the square the monster knows", /out of reach/.test(checkPlan({ steps: [{ do: "strike", item: "jaws", target: "E1" }] }, { ...og, me: { square: [21, 18], size: 1 }, targets: { E1: { name: "E1", square: [23, 20], size: 1, flat: 11 } } }).reason ?? ""));
    check("its real width counts", checkPlan({ steps: [{ do: "strike", item: "jaws", target: "E1" }] }, { ...og, me: { square: [24, 20], pos: [24, 20], span: 1, size: 1 }, targets: { E1: { name: "E1", square: [21, 19], pos: [21, 19], span: 2.4, size: 2 } } }).ok);
    check("Hide reads the light where it really stands", checkPlan({ steps: [{ do: "hide" }] }, { ...og, lightAt: sq => sq[0] % 1 ? "dim" : "bright" }).ok);
    check("after a move, measured from the new square", /out of reach/.test(checkPlan({ steps: [{ do: "stride", to: [26, 20] }, { do: "strike", item: "jaws", target: "E1" }] }, og).reason ?? ""));
  }
  check("overlap is 0", distanceBetween({ x: 3, y: 3, size: 2 }, { x: 4, y: 4 }) === 0); check("footprint", footprintAt([2, 3], 2).map(p => p.join()).join(" ") === "2,3 3,3 2,4 3,4");
  /* a 12x12 world: difficult squares, a wall line, creatures */
  const W = ({ diff = [], deep = [], solid = [], who = {}, wall = () => false } = {}) => ({ cols: 12, rows: 12, terrain: (i, j) => deep.some(p => p[0] === i && p[1] === j) ? null : diff.some(p => p[0] === i && p[1] === j) ? 1 : 0,
    blocked: (i, j) => solid.some(p => p[0] === i && p[1] === j), creature: (i, j) => who[`${i},${j}`] ?? null, wall });
  let r = findRoute({ from: [0, 0], to: [5, 0], budget: 35 }, W()); check("straight 25", r.ok && r.cost === 25 && r.route.length === 6);
  r = findRoute({ from: [0, 0], to: [5, 0], budget: 35 }, W({ diff: [[3, 0], [4, 0]] })); check("difficult adds 5 a square, or goes round", r.ok && r.cost <= 35, JSON.stringify(r));
  r = findRoute({ from: [0, 5], to: [5, 5], budget: 60 }, W({ diff: [[1, 4], [1, 5], [1, 6], [2, 4], [2, 5], [2, 6], [3, 3], [3, 4], [3, 5], [3, 6], [3, 7]] })); check("matches Foundry's count on a field", r.ok, JSON.stringify(r));
  r = findRoute({ from: [0, 0], to: [4, 4], budget: 35 }, W()); check("diagonals 5-10", r.ok && r.cost === 30);
  r = findRoute({ from: [0, 0], to: [3, 3], budget: 35 }, W({ diff: [[3, 3]] })); check("diagonal into difficult: 5 more, as Foundry charged", r.ok && r.cost === 25, JSON.stringify(r));
  r = findRoute({ from: [0, 0], to: [8, 0], budget: 35 }, W()); check("too far says how far", !r.ok && r.why === "far" && r.cost === 40);
  check("far in words", /takes 40 ft, more than its Speed of 35 ft/.test(routeWords(r, [8, 0], 35)));
  check("same square", findRoute({ from: [1, 1], to: [1, 1] }, W()).why === "same"); check("off the map", findRoute({ from: [1, 1], to: [12, 1] }, W()).why === "off");
  check("deep water", findRoute({ from: [1, 1], to: [3, 1] }, W({ deep: [[3, 1]] })).why === "terrain" && /Swim/.test(routeWords({ why: "terrain" }, [3, 1], 35)));
  check("can't end on anyone", findRoute({ from: [1, 1], to: [3, 1] }, W({ who: { "3,1": "ally" } })).why === "occupied");
  check("through an ally", findRoute({ from: [0, 1], to: [2, 1], budget: 10 }, W({ who: { "1,1": "ally", "1,0": "enemy", "1,2": "enemy" } })).cost === 10);
  r = findRoute({ from: [0, 1], to: [2, 1], budget: 30 }, W({ who: { "1,0": "enemy", "1,1": "enemy", "1,2": "enemy" } })); check("round an enemy", r.ok && r.cost > 10 && !r.route.some(p => p[0] === 1 && p[1] <= 2), JSON.stringify(r));
  check("solid", findRoute({ from: [1, 1], to: [3, 1] }, W({ solid: [[3, 1]] })).why === "blocked");
  const wallX = (a, b) => (a[0] < 4) !== (b[0] < 4) && Math.min(a[1], b[1]) < 9;   /* a wall between x 3 and 4, open from row 9 down */
  r = findRoute({ from: [2, 2], to: [5, 2], budget: 200 }, W({ wall: wallX })); check("round a wall", r.ok && r.route.some(p => p[1] >= 9) && r.cost > 15, JSON.stringify(r.cost));
  check("no way", findRoute({ from: [2, 2], to: [5, 2], budget: 500 }, W({ wall: (a, b) => (a[0] < 4) !== (b[0] < 4) })).why === "noway");
  r = findRoute({ from: [0, 0], to: [4, 0], size: 2, budget: 35 }, W({ who: { "2,2": "enemy" } })); check("large", r.ok && r.cost === 20);
  check("large can't squeeze past an enemy", findRoute({ from: [0, 0], to: [4, 0], size: 2, budget: 35 }, W({ who: { "2,1": "enemy" } })).cost > 20);
  check("large end must fit", findRoute({ from: [0, 0], to: [11, 0], size: 2 }, W()).why === "off");
  check("heading", headingOf([5, 5], [5, 1]) === "north" && headingOf([5, 5], [9, 9]) === "south-east" && headingOf([5, 5], [1, 4]) === "west");

  /* a plan with Strides */
  const route = (from, to) => { const x = findRoute({ from, to, budget: 35 }, W({ who: { "6,5": "enemy" } })); return x.ok || x.why === "far" ? { ok: true, route: x.route, cost: x.cost } : { ok: false, reason: routeWords(x, to, 35) }; };
  const mctx = { actions: 3, strikes: [{ id: "jaws", name: "Jaws", reach: 10 }, { id: "bite", name: "Bite", reach: 5 }, { id: "bow", name: "Bow", ranged: true, maxRange: 30 }], targets: { E1: { name: "E1", square: [6, 5], size: 1 } }, me: { square: [0, 5], size: 1 }, speed: 35, cantMove: null, route };
  let p = checkPlan({ steps: [st({ item: "bite", target: "E1" })] }, mctx); check("out of reach from where it is", !p.ok && /30 ft away, out of reach/.test(p.reason), p.reason);
  p = checkPlan({ steps: [{ do: "stride", to: [5, 5] }, st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" })] }, mctx); check("stride then bite twice", p.ok && p.steps[0].cost === 25 && p.steps[1].variant === 0 && p.steps[2].variant === 1, JSON.stringify(p));
  check("stride in words", describeStep(p.steps[0]) === "Strides 25 ft east, to square 5, 5.");
  { const bctx = { ...mctx, slabs: { B1: { name: "the earth barrier", square: [6, 5], pos: [6, 5], span: 1, size: 1, elev: 0, flat: 0, slab: true } }, strikes: [...mctx.strikes, { id: "grab", name: "Jaws", reach: 5, effects: ["grab"] }] };
    const q = checkPlan({ steps: [{ do: "stride", to: [5, 5] }, st({ item: "grab", target: "B1" })] }, bctx), far = checkPlan({ steps: [st({ item: "bite", target: "B1" })] }, bctx);
    check("barrier: a Strike at an earth barrier is checked like one at a creature, by reach to its far square (0.35.0)", q.ok && q.steps[1].target === "B1" && q.steps[1].targetName === "the earth barrier" && !far.ok && /out of reach of Bite/.test(far.reason), JSON.stringify(q));
    const pt = checkPlan({ steps: [{ do: "point-out", target: "B1" }] }, bctx), ab = checkPlan({ steps: [{ do: "ability", item: "x", target: "B1" }] }, { ...bctx, abilities: [{ id: "x", name: "Roar", cost: 1, target: true }] });
    check("barrier: only a Strike may name one; other steps don't know the label (review 6)", !pt.ok && !ab.ok && !/earth barrier/.test(pt.reason + ab.reason), pt.reason + " | " + ab.reason); }
  check("barrier: a barrier that rose or fell is told to the thinker in words", /An earth barrier rose or fell on the map/.test(describeChange({ who: "me", what: "barrier" })));
  check("barrier: the packet carries barriers only when one stands, after the rest", !("barriers" in packetOf({ you: {} })) && !("barriers" in packetOf({ you: {}, barriers: [] })) && Object.keys(packetOf({ you: {}, barriers: [{ label: "B1" }] })).at(-1) === "barriers");
  p = checkPlan({ steps: [{ do: "stride", to: [4, 5] }, st({ item: "bite", target: "E1" })] }, mctx); check("reach measured from the new square", !p.ok && /10 ft away from \[4, 5\], out of reach of Bite/.test(p.reason), p.reason);
  check("10-ft reach two diagonals", checkPlan({ steps: [{ do: "stride", to: [4, 3] }, st({ item: "jaws", target: "E1" })] }, mctx).ok);
  { const W1 = [[[6, 0], [6, 20]]], W2 = [[[6, 0], [6, 5.9]]];   /* a wall the whole way down x 6; one that stops near the foot of row 5 */
    check("line of effect (pure): a wall between two creatures blocks; none, or one beside the line, doesn't (EB-9)", !effectBetween([5, 5], 1, [6, 5], 1, W1) && effectBetween([5, 5], 1, [6, 5], 1, []) && effectBetween([5, 8], 1, [7, 8], 1, W2));
    check("line of effect (pure): a Large creature with one square past the wall's end has it; a Medium one beside it doesn't", effectBetween([4, 5], 2, [7, 5], 1, W2) && !effectBetween([5, 5], 1, [7, 5], 1, W2));
    const door = [[[0, 1], [1, 1]], [[2, 1], [5, 1]]], corner = [[[0, 1], [1, 1]], [[1, 0], [1, 1]]];   /* a wall along y 1 with an open doorway from x 1 to 2; a room's corner */
    check("line of effect (pure): a diagonal past a wall's end through a doorway has it; through a solid corner it hasn't (review)", effectBetween([0, 0], 1, [1, 1], 1, door) && !effectBetween([0, 0], 1, [1, 1], 1, corner)); }
  /* 0.55.0 (EB-9): line of effect. A wall between x 5 and 6 (ctx.effect false across it); the Strike is refused, from where it stands then; open: accepted */
  { const wall = (a, an, b) => (a[0] < 6) === (b[0] < 6), wctx = { ...mctx, effect: wall, strikes: [...mctx.strikes, { id: "claw", name: "Claw", reach: 5, effects: ["grab"] }],
      spells: [{ id: "ray", name: "Ray", minActions: 2, maxActions: 2, range: 60, targets: 1, ranks: [{ rank: 1, left: 1 }] }], abilities: [{ id: "grab", name: "Grab", cost: 1, followUp: "grapple", effect: "grab" }] };
    const a = checkPlan({ steps: [{ do: "stride", to: [5, 5] }, st({ item: "bite", target: "E1" })] }, wctx), b = checkPlan({ steps: [{ do: "stride", to: [5, 5] }, st({ item: "bite", target: "E1" })] }, { ...wctx, effect: () => true });
    check("line of effect: a Strike through a wall is refused, in words (EB-9)", !a.ok && /a wall stands between it and E1 from \[5, 5\]: nothing it does reaches through it \(no line of effect\)/.test(a.reason) && b.ok, a.reason);
    const bow = checkPlan({ steps: [st({ item: "bow", target: "E1" })] }, { ...wctx, targets: { E1: { name: "E1", square: [4, 5], size: 1 } } });
    check("line of effect: a ranged Strike in the open is not refused", bow.ok, bow.reason);
    const sp = checkPlan({ steps: [{ do: "spell", item: "ray", target: "E1" }] }, wctx), spOk = checkPlan({ steps: [{ do: "spell", item: "ray", target: "E1" }] }, { ...wctx, effect: () => true });
    check("line of effect: a one-target spell through a wall is refused (EB-9)", !sp.ok && /no line of effect/.test(sp.reason) && spOk.ok, sp.reason + " | " + spOk.reason);
    const self = checkPlan({ steps: [{ do: "spell", item: "ray", target: "M1" }] }, { ...wctx, allies: { M1: { name: "M1", square: [0, 5], size: 1, ally: true, self: true } } });
    check("line of effect: a spell at itself is never walled", !/line of effect/.test(self.reason ?? ""), self.reason);
    const slab = checkPlan({ steps: [{ do: "stride", to: [5, 5] }, st({ item: "bite", target: "B1" })] }, { ...wctx, slabs: { B1: { name: "the earth barrier", square: [6, 5], pos: [6, 5], span: 1, size: 1, elev: 0, flat: 0, slab: true } } });
    check("line of effect: a Strike at an earth barrier is not walled by itself", slab.ok, slab.reason);
    const big = checkPlan({ steps: [{ do: "stride", to: [5, 5] }, st({ item: "bite", target: "E1" })] }, { ...wctx, effect: (a, an, b, bn) => an === 1 && bn === 2, targets: { E1: { name: "E1", square: [6, 5], size: 2 } } });
    check("line of effect: the footprints' sizes are passed on", big.ok, big.reason); }

  /* fleeing off the map (2026-11-08): a flee is a Stride that must end on the outermost ring and be the plan's last step */
  check("edges of a 12x12 map", edgeSides([0, 5], 1, 12, 12).join() === "west" && edgeSides([11, 0], 1, 12, 12).join() === "north,east" && edgeSides([5, 5], 1, 12, 12).length === 0 && edgeSides([10, 10], 2, 12, 12).join() === "east,south" && edgeSides([0, 0], 1, 0, 0).length === 0);
  check("sides in order", SIDES.join() === "north,east,south,west");
  const fctx = { ...mctx, edgeAt: (sq, n) => edgeSides(sq, n, 12, 12) };
  p = checkPlan({ steps: [{ do: "flee", to: [0, 1] }] }, fctx); check("flee to the west edge", p.ok && p.steps[0].do === "flee" && p.steps[0].sides.join() === "west" && p.steps[0].cost === 20, JSON.stringify(p));
  check("flee in words", /^Flees 20 ft north, to square 0, 1 at the west edge of the map: you decide/.test(describeStep(p.steps[0])), describeStep(p.steps[0]));
  check("flee not on the ring refused", /outermost ring/.test(checkPlan({ steps: [{ do: "flee", to: [3, 5] }] }, fctx).reason ?? ""));
  check("flee too far refused like a Stride", /more than its Speed/.test(checkPlan({ steps: [{ do: "flee", to: [11, 11] }] }, fctx).reason ?? ""));
  /* 0.50.0: the per-fight switch; and a too-long flee names no farthest square (review 9) */
  { const hp = checkPlan({ steps: [{ do: "interact", what: "a" }, { do: "interact", what: "b" }, { do: "interact", what: "c" }, { do: "flee", to: [0, 1] }] }, { ...fctx, actions: 4, hasteOnly: true });
    check("0.56.0 (EB-20): Haste's extra action pays for a flee, a Stride off the map", hp.ok && hp.steps.at(-1).do === "flee", JSON.stringify(hp)); }
  { const nf = checkPlan({ steps: [{ do: "flee", to: [0, 1] }] }, { ...fctx, noFlee: true });
    check("dv-6 a flee is refused when the GM has fleeing off for the fight, and the thinker is told", !nf.ok && /fleeing is off for this fight/.test(nf.reason) && /"you\.noFlee" is true/.test(promptText()) && !/farthest/.test(checkPlan({ steps: [{ do: "flee", to: [11, 11] }] }, fctx).reason ?? ""), nf.reason); }
  { const at0 = { ...fctx, me: { ...fctx.me, square: [0, 1] } }, own = checkPlan({ steps: [{ do: "flee", to: [0, 1] }] }, at0);
    check("flee from the edge it stands on (0.33.2)", own.ok && own.steps[0].inPlace && own.steps[0].sides.join() === "west" && spentBy(own.steps).actions === 1, JSON.stringify(own));
    check("flee in place must be last", /last step/.test(checkPlan({ steps: [{ do: "flee", to: [0, 1] }, { do: "stride", to: [1, 1] }] }, at0).reason ?? ""));
    check("flee in place off the edge refused", /isn't on the map's edge/.test(checkPlan({ steps: [{ do: "flee", to: [3, 5] }] }, { ...fctx, me: { ...fctx.me, square: [3, 5] } }).reason ?? "")); }

  /* Interact and Delay (0.12.0) */
  const ictx = { ...mctx, fresh: true, order: { E1: "later", M2: "earlier", M1: "self" }, grabbed: false, cantAttack: null };
  p = checkPlan({ steps: [{ do: "interact", what: "draws its horn" }] }, ictx); check("interact accepted", p.ok && p.steps[0].do === "interact" && p.steps[0].what === "draws its horn" && !p.steps[0].flat, JSON.stringify(p));
  check("interact in words", describeStep(p.steps[0]) === "Interacts: draws its horn. Its card goes to chat for you to apply.", describeStep(p.steps[0]));
  check("interact needs what", /needs "what"/.test(checkPlan({ steps: [{ do: "interact" }] }, ictx).reason ?? ""));
  check("interact restrained refused", /restrained, so it can't Interact/.test(checkPlan({ steps: [{ do: "interact", what: "x" }] }, { ...ictx, cantAttack: "it is restrained, so it can't attack." }).reason ?? ""));
  p = checkPlan({ steps: [{ do: "interact", what: "grabs the rope" }] }, { ...ictx, grabbed: true }); check("interact grabbed gets a DC 5 flat check", p.ok && p.steps[0].flat === 5 && /DC 5 flat check first/.test(describeStep(p.steps[0])), JSON.stringify(p));
  check("interact costs an action", checkPlan({ steps: [{ do: "interact", what: "a" }, { do: "interact", what: "b" }, { do: "interact", what: "c" }, { do: "interact", what: "d" }] }, ictx).reason === "Step 4: no actions left.");
  check("interact keeps Take Cover", (() => { const r = checkPlan({ steps: [{ do: "interact", what: "a" }, { do: "take-cover" }] }, { ...ictx, tookCover: true }); return /already Taking Cover/.test(r.reason ?? ""); })());
  check("interact reveals, delay keeps hidden", revealsBefore({ do: "interact" }) && !revealsBefore({ do: "delay" }) && !revealsAfter({ do: "interact" }));
  check("interact done step", doneStep({ do: "interact", what: "x" }, { posted: { message: "m" } }).result === "card posted for the GM to apply" && doneStep({ do: "interact", what: "x" }, { flat: { ok: false } }).result === "flat check failed");
  p = checkPlan({ steps: [{ do: "delay", after: "E1" }] }, ictx); check("delay accepted", p.ok && p.steps[0].do === "delay" && p.steps[0].after === "E1", JSON.stringify(p));
  check("delay in words", /^Delays until after E1's turn: its turn ends now/.test(describeStep(p.steps[0])), describeStep(p.steps[0]));
  check("delay costs nothing", spentBy(p.steps).actions === 0);
  check("delay must be alone", /only step/.test(checkPlan({ steps: [{ do: "delay", after: "E1" }, st({ item: "bite", target: "E1" })] }, ictx).reason ?? "") && /only step/.test(checkPlan({ steps: [{ do: "stride", to: [5, 5] }, { do: "delay", after: "E1" }] }, ictx).reason ?? ""));
  check("delay needs an untouched turn", /already acted this turn/.test(checkPlan({ steps: [{ do: "delay", after: "E1" }] }, { ...ictx, fresh: false }).reason ?? ""));
  check("delay needs after", /needs "after"/.test(checkPlan({ steps: [{ do: "delay" }] }, ictx).reason ?? ""));
  check("delay unknown creature", /doesn't know of "E7"/.test(checkPlan({ steps: [{ do: "delay", after: "E7" }] }, ictx).reason ?? ""));
  check("delay after itself refused", /its own turn/.test(checkPlan({ steps: [{ do: "delay", after: "M1" }] }, ictx).reason ?? ""));
  check("delay after one who acted refused", /already acted this round/.test(checkPlan({ steps: [{ do: "delay", after: "M2" }] }, ictx).reason ?? ""));
  check("delay while paralyzed refused", /paralyzed/.test(checkPlan({ steps: [{ do: "delay", after: "E1" }] }, { ...ictx, cantAct: "it is paralyzed and can't act." }).reason ?? ""));
  check("delay done step", doneStep({ do: "delay", after: "E1" }, { ended: true, moved: true }).result.startsWith("delayed") && /may not have moved/.test(doneStep({ do: "delay", after: "E1" }, { ended: true }).result));
  check("interact stages", nextInteract({}) === "post" && nextInteract({ started: true }) === "ask" && nextInteract({ started: true, posted: { message: "m" } }) === "gm" && nextInteract({}, { flat: 5 }) === "flat" && nextInteract({ flatStarted: true }, { flat: 5 }) === "ask" && nextInteract({ flatStarted: true, flat: { ok: false } }, { flat: 5 }) === "next" && nextInteract({ flatStarted: true, flat: { ok: true } }, { flat: 5 }) === "post" && nextInteract({ flatStarted: true, flat: { ok: true }, posted: {} }, { flat: 5 }) === "gm");
  check("a done delayed request isn't current", currentOf({ a: { state: "done", delayed: true, round: 1, combatantId: "c" } }, 1, "c") === null);
  check("finishedOf: the turn's done request while it is current, nothing else (0.39.2)", finishedOf({ a: { state: "done", round: 1, combatantId: "c" } }, 1, "c")?.id === "a" && finishedOf({ a: { state: "running", round: 1, combatantId: "c" } }, 1, "c") === null && finishedOf({ a: { state: "done", delayed: true, round: 1, combatantId: "c" } }, 1, "c") === null && finishedOf({ a: { state: "done", round: 1, combatantId: "c" } }, 2, "c") === null && finishedOf({ a: { state: "done", round: 1, combatantId: "c" }, r: { state: "done", reaction: { by: "x" }, round: 1, combatantId: "c" } }, 1, "c")?.id === "a" && finishedOf({ a: { state: "done", round: 1, combatantId: "c" }, b: { state: "manual", round: 1, combatantId: "c" } }, 1, "c") === null);
  check("interact history line", /its card posted for you to apply/.test(stepResult({ do: "interact", what: "x" }, { started: true, posted: { message: "m1" } }).text) && stepResult({ do: "interact", what: "x" }, { posted: { message: "m1" } }).cards.includes("m1") && /failed, the action is spent/.test(stepResult({ do: "interact", what: "x", flat: 5 }, { flatStarted: true, flat: { total: 1, dc: 5, ok: false } }).text));
  check("delay history line", /back in the order right after E1/.test(stepResult({ do: "delay", after: "E1" }, { ended: true, moved: true }).text) && /may not have moved/.test(stepResult({ do: "delay", after: "E1" }, { ended: true }).text));
  check("bad what refused", !cleanPlan({ steps: [{ do: "interact", what: { a: 1 } }] }).ok);
  check("prompt teaches interact and delay", /"do": "interact", "what"/.test(hello(1).prompt) && /"do": "delay", "after"/.test(hello(1).prompt) && /DC 5 flat check/.test(hello(1).prompt));
  check("flee must be last", /last step/.test(checkPlan({ steps: [{ do: "flee", to: [0, 1] }, st({ item: "jaws", target: "E1" })] }, fctx).reason ?? ""));
  check("stride then flee", checkPlan({ steps: [{ do: "stride", to: [0, 5] }, { do: "flee", to: [0, 1] }] }, { ...fctx, me: { square: [4, 5], size: 1 } }).ok);
  /* the party's side (0.18.0): a party member the GM plays, or an NPC with the party, doesn't flee off the map in a plan */
  check("party side can't flee", /party's side/.test(checkPlan({ steps: [{ do: "flee", to: [0, 1] }] }, { ...fctx, party: true }).reason ?? ""));
  check("party side refused before the distance", /party's side/.test(checkPlan({ steps: [{ do: "flee", to: [0, 19] }] }, { ...fctx, party: true }).reason ?? ""));
  check("party side still strides", checkPlan({ steps: [{ do: "stride", to: [0, 5] }] }, { ...fctx, party: true, me: { square: [4, 5], size: 1 } }).ok);
  check("flee needs the map's bounds", /where this map ends/.test(checkPlan({ steps: [{ do: "flee", to: [0, 1] }] }, mctx).reason ?? ""));
  check("a Stride onto the ring is just a Stride", checkPlan({ steps: [{ do: "stride", to: [0, 1] }] }, fctx).steps[0].sides === undefined);
  check("flee costs an action and is a move", COSTS.flee === 1 && isMove({ do: "flee" }) && STEP_KINDS.includes("flee") && spentBy([{ do: "flee" }]).actions === 1);
  check("flee done words", doneStep({ do: "flee", to: [0, 1] }, { moved: { to: [0, 1] } }).result === "reached the map's edge" && doneStep({ do: "flee", to: [0, 1] }, { moved: { to: [2, 3] } }).result === "stopped at [2, 3]");
  check("extended change in words", /extended to the north.*renumber|shifted/.test(describeChanges([{ who: "me", what: "extended", side: "north" }])) && !/shifted/.test(describeChanges([{ who: "me", what: "extended", side: "east" }])));
  check("fled waits on a person, extending on the machine", stallOf({ state: "fled", since: 0 }, { now: 181000 })?.kind === "person" && stallOf({ state: "fled", since: 0 }, { now: 61000 }) === null && stallOf({ state: "extending", since: 0 }, { now: 250000 })?.kind === "machine" && /edge/.test(stallWords({ state: "fled", waited: 1000 })));
  check("extending counts as busy", requestBusy({ state: "extending" }) && requestBusy({ state: "fled", extend: "north" }) && !requestBusy({ state: "fled" }));
  { const t = promptText({}); check("tx-1 the prompt weighs slots, staying back, the best Strike, the 2-action blast and burst corners (0.46.0)", /Magic Missile on the first round\) is a waste/.test(t) && /stays back/.test(t) && /striking rune/.test(t) && /adds its Constitution/.test(t) && /nearby corner/.test(t) && /packet \(schema 19\)/.test(t)); }
  check("prompt teaches flee", /"do": "flee"/.test(promptText({ canDo: Object.keys(COSTS), stepKinds: STEP_KINDS })) && /fleeing condition/.test(promptText({})));
  check("a Large monster flees to the south-east corner", checkPlan({ steps: [{ do: "flee", to: [10, 10] }] }, { ...fctx, me: { square: [8, 8], size: 2 } }).steps?.[0]?.sides.join() === "east,south");
  check("already on the ring: a flee leaves from there (0.33.2; before, it had to move)", checkPlan({ steps: [{ do: "flee", to: [0, 1] }] }, { ...fctx, me: { square: [0, 1], size: 1 } }).ok);
  check("flee with no actions left refused", !checkPlan({ steps: [{ do: "flee", to: [0, 1] }] }, { ...fctx, actions: 0 }).ok);
  check("extending stall words and busy", /extending/.test(stallWords({ state: "extending", waited: 1000 })) && !requestBusy({ state: "fled", extend: null }) && stallOf({ state: "extending", since: 0 }, { now: 200000 }) === null && stallOf({ state: "extending", since: 0 }, { now: 250000 })?.kind === "machine");
  check("cleanPlan accepts flee", cleanPlan({ steps: [{ do: "flee", to: [0, 1], why: "hurt" }] }).ok);
  check("but not 3 by 2", !checkPlan({ steps: [{ do: "stride", to: [3, 3] }, st({ item: "jaws", target: "E1" })] }, mctx).ok);
  check("two strides from where the first ended", checkPlan({ steps: [{ do: "stride", to: [3, 5] }, { do: "stride", to: [5, 4] }, st({ item: "bite", target: "E1" })] }, mctx).ok);
  check("a stride uses an action", /no actions left/.test(checkPlan({ steps: [{ do: "stride", to: [3, 5] }, { do: "stride", to: [5, 4] }, st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" })] }, mctx).reason));
  check("too far, round the enemy in the way", /takes 45 ft, more than its Speed of 35 ft/.test(checkPlan({ steps: [{ do: "stride", to: [8, 5] }] }, mctx).reason ?? ""), checkPlan({ steps: [{ do: "stride", to: [8, 5] }] }, mctx).reason);
  /* 0.50.0: a too-long Stride's refusal names the farthest square along that way, when the route can tell */
  { const wctx = { ...mctx, route: (a, b, before, o) => { const w = mctx.route(a, b, before, o); return w.ok ? { ...w, within: lim => lim >= 30 ? { square: [7, 5], cost: 30 } : null } : w; } };
    const q = checkPlan({ steps: [{ do: "stride", to: [8, 5] }] }, wctx), q0 = checkPlan({ steps: [{ do: "stride", to: [8, 5] }] }, mctx);
    check("dv-1 a too-long Stride's refusal names the farthest square that way (0.50.0); without one it says only the cost", !q.ok && /takes 45 ft, more than its Speed of 35 ft\. The farthest it can get that way is \[7, 5\] \(30 ft\)\./.test(q.reason) && !/farthest/.test(q0.reason ?? ""), q.reason); }
  { const t = promptText({}); check("dv-2 the prompt counts a Stride's feet (5 × a + every second diagonal) and says to use the refusal's farthest square", /5 × a \+ 5 × floor\(b \/ 2\)/.test(t) && /6 squares down and 2 across is 35 ft, not 30/.test(t) && /names the farthest square/.test(t)); }
  check("onto the target", /another creature is at \[6, 5\]/.test(checkPlan({ steps: [{ do: "stride", to: [6, 5] }] }, mctx).reason));
  check("no square", /needs "to"/.test(checkPlan({ steps: [{ do: "stride" }] }, mctx).reason)); check("already there", /already at/.test(checkPlan({ steps: [{ do: "stride", to: [0, 5] }] }, mctx).reason));
  check("prone", /Stand first/.test(checkPlan({ steps: [{ do: "stride", to: [2, 5] }] }, { ...mctx, prone: true }).reason));
  check("bow from a new square", checkPlan({ steps: [{ do: "stride", to: [1, 5] }, st({ item: "bow", target: "E1" })] }, mctx).ok && !checkPlan({ steps: [st({ item: "bow", target: "E1" })] }, { ...mctx, me: { square: [0, 0], size: 1 } }).ok);
  check("no moves without a route", /can't work out moves/.test(checkPlan({ steps: [{ do: "stride", to: [2, 5] }] }, { ...mctx, route: null }).reason));
  check("spent counts a stride", spentBy([{ do: "stride" }, { do: "strike" }]).actions === 2 && spentBy([{ do: "stride" }]).attacks === 0);
  check("done: arrived", doneStep({ do: "stride", to: [5, 5] }, { moved: { to: [5, 5] } }).result === "arrived" && doneStep({ do: "stride", to: [5, 5] }, { moved: { to: [4, 5] } }).result === "stopped at [4, 5]" && doneStep({ do: "stride", to: [5, 5] }, { started: true }).result === "unknown");
  check("next move", nextMove({}) === "move" && nextMove({ started: true }, [1, 1], [2, 2]) === "ask" && nextMove({ started: true }, [2, 2], [2, 2]) === "arrived" && nextMove({ started: true, moved: { to: [2, 2] } }) === "next");
  /* the diagonal count runs across the turn (Rules ID 444); Foundry charged 15 ft, not 10, for a diagonal and a straight after a move with 3 diagonals (2026-11-07) */
  check("diagonals counted", diagonalsIn([[26, 19], [25, 19], [24, 20], [23, 21], [22, 20], [21, 20], [20, 20]]) === 3 && diagonalsIn() === 0);
  check("odd start: first diagonal 10", findRoute({ from: [6, 6], to: [5, 8], odd: true }, W()).cost === 15 && findRoute({ from: [6, 6], to: [5, 8] }, W()).cost === 10);
  { const seen = []; checkPlan({ steps: [{ do: "stride", to: [2, 5] }, { do: "stride", to: [3, 6] }] }, { ...mctx, route: (f, t, before) => { seen.push(before.map(r => r.length)); return route(f, t); } });
    check("later strides see earlier routes (a 5-foot one asks again as a Step, 0.46.0)", seen.length === 3 && seen[0].length === 0 && seen[1].length === 1 && seen[1][0] === 3 && seen[2][0] === 3, JSON.stringify(seen)); }
  check("can't act: no step but none", /paralyzed/.test(checkPlan({ steps: [st({ item: "bite", target: "E1" })] }, { ...mctx, cantAct: "it is paralyzed and can't act." }).reason) && checkPlan({ steps: [{ do: "none" }] }, { ...mctx, cantAct: "x" }).ok);
  /* the independent review's findings (2026-11-07) */
  check("height counts, as PF2e's third axis", distanceBetween({ x: 0, y: 0 }, { x: 0, y: 0, elev: 20 }) === 20 && distanceBetween({ x: 0, y: 0 }, { x: 1, y: 0, elev: 20 }) === 20 && distanceBetween({ x: 0, y: 0 }, { x: 1, y: 0, elev: 5 }) === 5 && distanceBetween({ x: 0, y: 0, elev: 10 }, { x: 1, y: 0, elev: 10 }) === 5);
  check("a bite can't reach a flyer", /out of reach/.test(checkPlan({ steps: [st({ item: "bite", target: "E1" })] }, { ...mctx, me: { square: [5, 5], size: 1 }, targets: { E1: { name: "E1", square: [6, 5], size: 1, elev: 20 } } }).reason));
  check("a dragged move's diagonals", diagonalsIn([[0, 0], [3, 2]]) === 2 && diagonalsIn([[0, 0], [3, 0]]) === 0);
  check("far past the search is far, not no way", findRoute({ from: [0, 0], to: [11, 0], budget: 5 }, W()).why === "far" && /far beyond its Speed of 5 ft/.test(routeWords({ why: "far", cost: null }, [11, 0], 5)));
  check("cut short before someone it didn't know of", cutShort([[0, 0], [1, 0], [2, 0], [3, 0]], 1, (i, j) => i === 2 && j === 0).map(p => p.join()).join(" ") === "0,0 1,0" && cutShort([[0, 0], [1, 0]], 1, () => false).length === 2 && cutShort([[0, 0], [1, 0]], 2, (i, j) => i === 2 && j === 1).length === 1);
  check("stopped in words, no cause", describeChange({ who: "me", what: "stopped", at: [4, 5] }) === "It was stopped at [4, 5], short of where it was going.");
  check("hello can stride", hello(1).canDo.includes("stride") && hello(1).prompt.includes('"do": "stride"'));
  check("plan keeps to", cleanPlan({ steps: [{ do: "stride", to: [3, 4] }] }).plan.steps[0].to.join() === "3,4");
  /* Step and Stand (0.5.0). Rules: Step https://2e.aonprd.com/Actions.aspx?ID=2304, Prone https://2e.aonprd.com/Conditions.aspx?ID=88 */
  check("step east", JSON.stringify(findStep({ from: [2, 2], to: [3, 2] }, W())) === JSON.stringify({ ok: true, route: [[2, 2], [3, 2]], cost: 5 }));
  check("step diagonal 5, or 10 after an odd count", findStep({ from: [2, 2], to: [3, 3] }, W()).cost === 5 && findStep({ from: [2, 2], to: [3, 3], odd: true }, W()).cost === 10 && findStep({ from: [2, 2], to: [3, 2], odd: true }, W()).cost === 5);
  check("step only next door", findStep({ from: [2, 2], to: [4, 2] }, W()).why === "notNext" && findStep({ from: [2, 2], to: [2, 2] }, W()).why === "same" && /one square/.test(routeWords({ why: "notNext" }, [4, 2], 35)));
  check("no step into difficult", findStep({ from: [2, 2], to: [3, 2] }, W({ diff: [[3, 2]] })).why === "difficult" && /can't go into difficult terrain/.test(routeWords({ why: "difficult" }, [3, 2], 35)));
  check("step out of difficult is fine", findStep({ from: [2, 2], to: [3, 2] }, W({ diff: [[2, 2]] })).ok);
  check("no step through a wall", findStep({ from: [3, 2], to: [4, 2] }, W({ wall: wallX })).why === "wall" && /a wall is between/.test(routeWords({ why: "wall" }, [4, 2], 35)));
  check("no step onto anyone, or solid, deep or off", findStep({ from: [2, 2], to: [3, 2] }, W({ who: { "3,2": "ally" } })).why === "occupied" && findStep({ from: [2, 2], to: [3, 2] }, W({ solid: [[3, 2]] })).why === "blocked" && findStep({ from: [2, 2], to: [3, 2] }, W({ deep: [[3, 2]] })).why === "terrain" && findStep({ from: [0, 0], to: [-1, 0] }, W()).why === "off");
  check("large step: new squares only", findStep({ from: [2, 2], size: 2, to: [3, 2] }, W({ diff: [[3, 3]] })).ok && findStep({ from: [2, 2], size: 2, to: [3, 2] }, W({ diff: [[4, 3]] })).why === "difficult" && findStep({ from: [2, 2], size: 2, to: [3, 2] }, W({ diff: [[2, 2]] })).ok);
  const sroute = (from, to, before, opt = {}) => { if (opt.step) { const x = findStep({ from, to }, W({ who: { "6,5": "enemy" }, diff: [[1, 4]] })); return x.ok ? x : { ok: false, reason: routeWords(x, to, 35) }; } return route(from, to); };
  const sctx = { ...mctx, route: sroute };
  p = checkPlan({ steps: [{ do: "step", to: [1, 5] }, st({ item: "bow", target: "E1" })] }, sctx); check("step then shoot", p.ok && p.steps[0].do === "step" && p.steps[0].cost === 5 && describeStep(p.steps[0]) === "Steps 5 ft east, to square 1, 5.", JSON.stringify(p));
  check("step into difficult refused", /difficult terrain/.test(checkPlan({ steps: [{ do: "step", to: [1, 4] }] }, sctx).reason));
  check("step two squares refused", /isn't next to it/.test(checkPlan({ steps: [{ do: "step", to: [2, 5] }] }, sctx).reason));
  check("step needs Speed 10", /at least 10 ft, and its Speed is 5 ft/.test(checkPlan({ steps: [{ do: "step", to: [1, 5] }] }, { ...sctx, speed: 5 }).reason) && /no land Speed/.test(checkPlan({ steps: [{ do: "step", to: [1, 5] }] }, { ...sctx, speed: 0 }).reason));
  check("a 10-ft diagonal step refused", /counts as 10 ft, and a Step moves only 5 ft \(every second diagonal/.test(checkPlan({ steps: [{ do: "step", to: [1, 6] }] }, { ...sctx, route: () => ({ ok: true, route: [[0, 5], [1, 6]], cost: 10 }) }).reason));
  check("step moves where reach is measured from", checkPlan({ steps: [{ do: "stride", to: [4, 5] }, { do: "step", to: [5, 5] }, st({ item: "bite", target: "E1" })] }, sctx).ok);
  { const seen = []; checkPlan({ steps: [{ do: "stride", to: [2, 5] }, { do: "step", to: [3, 5] }, { do: "stride", to: [4, 6] }] }, { ...mctx, route: (f, t, before, o = {}) => { seen.push([before.length, !!o.step]); return o.step ? findStep({ from: f, to: t }, W()) : route(f, t); } });
    check("steps count among earlier moves (the 5-foot Stride is asked again as a Step, 0.46.0)", JSON.stringify(seen) === "[[0,false],[1,true],[2,false],[2,true]]", JSON.stringify(seen)); }
  /* 0.46.0 (the live test: a 5 ft move was sent as a Stride) */
  { const q5 = checkPlan({ steps: [{ do: "stride", to: [1, 5] }] }, { ...mctx, route: (f, t, b, o = {}) => o.step ? findStep({ from: f, to: t }, W()) : route(f, t) });
    check("st-1 a 5-foot Stride becomes a Step", q5.ok && q5.steps[0].do === "step" && q5.steps[0].fromStride && /^Steps/.test(describeStep(q5.steps[0])), JSON.stringify(q5));
    const q10 = checkPlan({ steps: [{ do: "stride", to: [2, 5] }] }, mctx); check("st-1 a longer Stride stays a Stride", q10.ok && q10.steps[0].do === "stride");
    const qs = checkPlan({ steps: [{ do: "stride", to: [1, 5] }] }, { ...mctx, speed: 5, route: (f, t, b, o = {}) => o.step ? findStep({ from: f, to: t }, W()) : route(f, t) }); check("st-1 with a Speed under 10 it stays a Stride", qs.ok && qs.steps[0].do === "stride");
    const qd = checkPlan({ steps: [{ do: "stride", to: [1, 5] }] }, { ...mctx, route: (f, t, b, o = {}) => o.step ? { ok: false, reason: "difficult terrain" } : route(f, t) }); check("st-1 where a Step can't go (difficult terrain) it stays a Stride", qd.ok && qd.steps[0].do === "stride"); }
  check("prone: step refused", /Stand first \(a "stand" step, 1 action\) before it can Step/.test(checkPlan({ steps: [{ do: "step", to: [1, 5] }] }, { ...sctx, prone: true }).reason));
  p = checkPlan({ steps: [{ do: "stand" }, { do: "stride", to: [5, 5] }, st({ item: "bite", target: "E1" })] }, { ...sctx, prone: true }); check("stand, stride, bite", p.ok && p.steps[0].do === "stand" && describeStep(p.steps[0]) === "Stands up." && p.steps[2].variant === 0, JSON.stringify(p));
  check("stand, then step", checkPlan({ steps: [{ do: "stand" }, { do: "step", to: [1, 5] }] }, { ...sctx, prone: true }).ok);
  check("stand when not prone", /isn't prone/.test(checkPlan({ steps: [{ do: "stand" }] }, sctx).reason));
  check("stand twice", /isn't prone/.test(checkPlan({ steps: [{ do: "stand" }, { do: "stand" }] }, { ...sctx, prone: true }).reason));
  check("prone can still strike", checkPlan({ steps: [st({ item: "bow", target: "E1" })] }, { ...sctx, prone: true }).ok);
  check("grabbed: no stand", /grabbed, so it can't use move actions/.test(checkPlan({ steps: [{ do: "stand" }] }, { ...sctx, prone: true, cantMove: "it is grabbed, so it can't use move actions (Stride, Step or Stand)." }).reason));
  check("stand costs an action", /no actions left/.test(checkPlan({ steps: [{ do: "stand" }, { do: "stride", to: [5, 5] }, st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" })] }, { ...sctx, prone: true }).reason));
  check("paralyzed: no stand", /paralyzed/.test(checkPlan({ steps: [{ do: "stand" }] }, { ...sctx, prone: true, cantAct: "it is paralyzed and can't act." }).reason));
  check("spent: step and stand", spentBy([{ do: "stand" }, { do: "step" }, { do: "strike" }]).actions === 3 && spentBy([{ do: "stand" }, { do: "step" }]).attacks === 0);
  check("done: step and stand", doneStep({ do: "step", to: [1, 5] }, { moved: { to: [1, 5] } }).result === "arrived" && doneStep({ do: "stand" }, { changed: { message: "x" } }).result === "stood" && doneStep({ do: "stand" }, { started: true }).result === "unknown");
  check("next posture", nextPosture({}, false) === "act" && nextPosture({}, true) === "already" && nextPosture({ started: true }, false) === "ask" && nextPosture({ started: true }, true) === "already" && nextPosture({ started: true, changed: {} }, true) === "next");
  /* the review's findings (2026-11-07): a Step after a Stride, with the diagonal count carried the way mover does it (history plus earlier routes) */
  { const cw = W(), carried = (from, to, before = [], o = {}) => { const prefix = []; for (const r of before) prefix.push(...(prefix.length ? r.slice(1) : r)); if (!prefix.length) prefix.push(from);
      const odd = diagonalsIn(prefix) % 2 === 1, x = o.step ? findStep({ from, to, odd }, cw) : findRoute({ from, to, budget: 35, odd }, cw); return x.ok ? x : { ok: false, reason: routeWords(x, to, 35) }; };
    const c = { ...mctx, route: carried, targets: {} };
    check("one diagonal then a diagonal step: 10 ft, refused", /counts as 10 ft, and a Step moves only 5 ft \(every second diagonal/.test(checkPlan({ steps: [{ do: "stride", to: [1, 6] }, { do: "step", to: [2, 7] }] }, c).reason ?? ""), checkPlan({ steps: [{ do: "stride", to: [1, 6] }, { do: "step", to: [2, 7] }] }, c).reason);
    check("two diagonals then a diagonal step: fine", checkPlan({ steps: [{ do: "stride", to: [2, 7] }, { do: "step", to: [3, 8] }] }, c).ok);
    check("one diagonal then a straight step: fine", checkPlan({ steps: [{ do: "stride", to: [1, 6] }, { do: "step", to: [2, 6] }] }, c).ok); }
  check("restrained can't strike", /restrained, so it can't attack/.test(checkPlan({ steps: [st({ item: "bite", target: "E1" })] }, { ...mctx, me: { square: [5, 5], size: 1 }, cantAttack: "it is restrained, so it can't attack." }).reason) && checkPlan({ steps: [st({ item: "bite", target: "E1" })] }, { ...mctx, me: { square: [5, 5], size: 1 }, cantAttack: null }).ok);
  check("deep water words name the move", /a Stride isn't/.test(routeWords({ why: "terrain" }, [3, 1], 35)) && /a Step isn't/.test(routeWords({ why: "terrain" }, [3, 1], 35, "step")));
  /* Crawl and Drop Prone (0.5.1). Crawl (Player Core): prone, Speed 10+, 5 ft, stays prone. Drop Prone: falls prone. Both have the move trait. */
  { const cw = W({ diff: [[1, 4]], who: { "6,5": "enemy" } }), r2 = (from, to, before = [], o = {}) => { const x = o.step ? findStep({ from, to }, cw) : findRoute({ from, to, budget: 35 }, cw); return x.ok ? x : { ok: false, reason: routeWords(x, to, 35, o.kind) }; };
    const c = { ...mctx, route: r2, prone: true };
    let q = checkPlan({ steps: [{ do: "crawl", to: [1, 5] }, st({ item: "bow", target: "E1" })] }, c); check("crawl then shoot", q.ok && q.steps[0].do === "crawl" && q.steps[0].cost === 5 && describeStep(q.steps[0]) === "Crawls 5 ft east, to square 1, 5.", JSON.stringify(q));
    check("crawl only while prone", /isn't prone; Crawl is how a prone creature moves/.test(checkPlan({ steps: [{ do: "crawl", to: [1, 5] }] }, { ...c, prone: false }).reason));
    check("crawl into difficult: too far", /difficult terrain, which would take 10 ft, and a Crawl moves only 5 ft/.test(checkPlan({ steps: [{ do: "crawl", to: [1, 4] }] }, c).reason));
    check("crawl one square only", /a Crawl moves one square/.test(checkPlan({ steps: [{ do: "crawl", to: [2, 5] }] }, c).reason));
    check("crawl needs Speed 10", /a Crawl needs a Speed of at least 10 ft/.test(checkPlan({ steps: [{ do: "crawl", to: [1, 5] }] }, { ...c, speed: 5 }).reason));
    check("crawl stays prone", /Stand first/.test(checkPlan({ steps: [{ do: "crawl", to: [1, 5] }, { do: "stride", to: [3, 5] }] }, c).reason) && checkPlan({ steps: [{ do: "crawl", to: [1, 5] }, { do: "stand" }, { do: "stride", to: [3, 5] }] }, c).ok);
    check("a prone stride names crawl", /or Crawl 5 ft/.test(checkPlan({ steps: [{ do: "stride", to: [3, 5] }] }, c).reason));
    check("crawl's 10-ft diagonal", /crawling to \[1, 6\] counts as 10 ft, and a Crawl moves only 5 ft/.test(checkPlan({ steps: [{ do: "crawl", to: [1, 6] }] }, { ...c, route: () => ({ ok: true, route: [[0, 5], [1, 6]], cost: 10 }) }).reason));
    q = checkPlan({ steps: [{ do: "drop-prone" }, { do: "crawl", to: [1, 5] }] }, { ...c, prone: false }); check("drop then crawl", q.ok && describeStep(q.steps[0]) === "Drops prone.", JSON.stringify(q));
    check("drop when prone", /already prone/.test(checkPlan({ steps: [{ do: "drop-prone" }] }, c).reason));
    check("drop then stride refused", /Stand first/.test(checkPlan({ steps: [{ do: "drop-prone" }, { do: "stride", to: [3, 5] }] }, { ...c, prone: false }).reason));
    check("immobilized: no drop or crawl", /immobilized/.test(checkPlan({ steps: [{ do: "drop-prone" }] }, { ...c, prone: false, cantMove: "it is immobilized, so it can't use move actions (Stride, Step, Crawl, Stand or Drop Prone)." }).reason) && /immobilized/.test(checkPlan({ steps: [{ do: "crawl", to: [1, 5] }] }, { ...c, cantMove: "it is immobilized, so it can't use move actions." }).reason));
    check("crawl and drop cost actions", spentBy([{ do: "drop-prone" }, { do: "crawl" }]).actions === 2);
    check("done: crawl and drop", doneStep({ do: "crawl", to: [1, 5] }, { moved: { to: [1, 5] } }).result === "arrived" && doneStep({ do: "drop-prone" }, { changed: {} }).result === "dropped");
    check("isMove crawl", isMove({ do: "crawl" }) && !isMove({ do: "drop-prone" }));
    check("hello can crawl and drop", hello(1).canDo.includes("crawl") && hello(1).canDo.includes("drop-prone") && STEP_KINDS.includes("drop-prone") && !STEP_KINDS.includes("drop") && hello(1).prompt.includes('"do": "crawl"') && hello(1).prompt.includes('"do": "drop-prone"')); }
  /* its own Stand or Drop Prone isn't news; anything else that came is */
  const PS = ["prone", "off-guard"];
  check("absorb a stand", absorbOwn(["frightened 1", "off-guard", "prone"], ["frightened 1", "off-guard", "prone"], ["frightened 1"], PS).join() === "frightened 1");
  check("absorb a drop", absorbOwn(["frightened 1"], ["frightened 1"], ["frightened 1", "off-guard", "prone"], PS).join() === "frightened 1,off-guard,prone");
  { const was = situationOf({ me: { square: [1, 1], conditions: ["off-guard", "prone"] } }), after = ["clumsy 1"], seen = { ...was, me: { ...was.me, conditions: absorbOwn(was.me.conditions, was.me.conditions, after, PS) } };
    const ch = changesSince(seen, situationOf({ me: { square: [1, 1], conditions: after } }));
    check("a reaction's condition after a Stand re-plans", ch.length === 1 && ch[0].what === "conditions" && ch[0].now.join() === "clumsy 1", JSON.stringify(ch));
    const ok = changesSince({ ...was, me: { ...was.me, conditions: absorbOwn(was.me.conditions, was.me.conditions, [], PS) } }, situationOf({ me: { square: [1, 1], conditions: [] } }));
    check("its own Stand alone doesn't", ok.length === 0, JSON.stringify(ok)); }
  /* the second review's findings (0.5.1) */
  { const cw = W(), carried = (from, to, before = [], o = {}) => { const prefix = []; for (const r of before) prefix.push(...(prefix.length ? r.slice(1) : r)); if (!prefix.length) prefix.push(from);
      const odd = diagonalsIn(prefix) % 2 === 1, x = o.step ? findStep({ from, to, odd }, cw) : findRoute({ from, to, budget: 35, odd }, cw); return x.ok ? x : { ok: false, reason: routeWords(x, to, 35, o.kind) }; };
    const c = { ...mctx, route: carried, targets: {}, prone: true };
    check("a diagonal crawl after a diagonal crawl: 10 ft, refused", /crawling to \[2, 7\] counts as 10 ft/.test(checkPlan({ steps: [{ do: "crawl", to: [1, 6] }, { do: "crawl", to: [2, 7] }] }, c).reason ?? ""), checkPlan({ steps: [{ do: "crawl", to: [1, 6] }, { do: "crawl", to: [2, 7] }] }, c).reason);
    check("crawl, stand, stride", checkPlan({ steps: [{ do: "crawl", to: [1, 5] }, { do: "stand" }, { do: "stride", to: [3, 5] }] }, c).ok); }
  check("a Large creature's crawl: only the new squares", findStep({ from: [2, 2], size: 2, to: [3, 2] }, W({ diff: [[3, 3]] })).ok && /a Crawl moves only 5 ft/.test(routeWords(findStep({ from: [2, 2], size: 2, to: [3, 2] }, W({ diff: [[4, 3]] })), [3, 2], 35, "crawl")));
  check("no dropping prone in the air", /20 ft up/.test(checkPlan({ steps: [{ do: "drop-prone" }] }, { ...mctx, me: { square: [0, 5], size: 1, elev: 20 } }).reason) && checkPlan({ steps: [{ do: "drop-prone" }] }, mctx).ok);
  check("a 0.5.0 Stand record still counts", nextPosture({ started: true, stood: {} }, true) === "next" && doneStep({ do: "stand" }, { stood: {} }).result === "stood");

  check("prompt names the next diagonal", hello(1).prompt.includes("you.nextDiagonal") && /Restrained: it can't Strike/.test(hello(1).prompt));
  check("isMove", isMove({ do: "step" }) && isMove({ do: "stride" }) && !isMove({ do: "stand" }) && !isMove(null));
  check("hello can step and stand", hello(1).canDo.includes("step") && hello(1).canDo.includes("stand") && hello(1).prompt.includes('"do": "step"') && hello(1).prompt.includes('"do": "stand"'));
  check("plan keeps a stand", cleanPlan({ steps: [{ do: "stand" }, { do: "step", to: [1, 2] }] }).plan.steps.map(x => x.do).join() === "stand,step");
  /* Take Cover (0.5.2), Rhea's rule B: prone, a wall or thick trunk next to it, or standard cover from a creature it sees. Rules: https://2e.aonprd.com/Actions.aspx?ID=2307 */
  { const near = sq => sq[0] === 3 && sq[1] === 5, c = { ...mctx, me: { square: [0, 5], size: 1 }, route: (f, t) => ({ ok: true, route: [f, t], cost: 15 }), nearCover: near, coverFrom: {} };
    const tc = { do: "take-cover" }, why = p => p.ok ? p.steps.find(x => x.do === "take-cover")?.why : p.reason;
    check("take cover: nothing to take cover with", /needs it to be prone, next to a wall or a trunk/.test(checkPlan({ steps: [tc] }, c).reason));
    check("take cover: prone", why(checkPlan({ steps: [tc] }, { ...c, prone: true })) === "prone");
    check("take cover: standard cover from E1", why(checkPlan({ steps: [tc] }, { ...c, coverFrom: { E1: "standard" } })) === "cover" && checkPlan({ steps: [tc] }, { ...c, coverFrom: { E1: "standard" } }).steps[0].from === "E1");
    check("take cover: greater counts, lesser doesn't", why(checkPlan({ steps: [tc] }, { ...c, coverFrom: { E2: "greater" } })) === "cover" && !checkPlan({ steps: [tc] }, { ...c, coverFrom: { E1: "lesser" } }).ok);
    check("take cover: next to a wall", why(checkPlan({ steps: [tc] }, { ...c, me: { square: [3, 5], size: 1 } })) === "near");
    check("take cover after a stride: only walls next to the new square", why(checkPlan({ steps: [{ do: "stride", to: [3, 5] }, tc] }, c)) === "near" && /after a move in the same plan only a wall or trunk/.test(checkPlan({ steps: [{ do: "stride", to: [2, 5] }, tc] }, { ...c, coverFrom: { E1: "standard" } }).reason));
    check("take cover: not twice", /already Taking Cover/.test(checkPlan({ steps: [tc, tc] }, { ...c, prone: true }).reason) && /already Taking Cover/.test(checkPlan({ steps: [tc] }, { ...c, prone: true, tookCover: true }).reason));
    check("take cover again after a strike or a move", checkPlan({ steps: [st({ item: "bow", target: "E1" }), tc] }, { ...c, prone: true, tookCover: true }).ok && checkPlan({ steps: [{ do: "stride", to: [3, 5] }, tc] }, { ...c, tookCover: true }).ok);
    check("take cover: drop prone then take cover", why(checkPlan({ steps: [{ do: "drop-prone" }, tc] }, c)) === "prone");
    check("take cover: stand first, then nothing", !checkPlan({ steps: [{ do: "stand" }, tc] }, { ...c, prone: true }).ok);
    check("take cover while prone ends on Stand", checkPlan({ steps: [tc, { do: "stand" }, { do: "stride", to: [3, 5] }] }, { ...c, prone: true, actions: 3 }).ok && checkPlan({ steps: [{ do: "drop-prone" }, tc, { do: "stand" }] }, { ...c, me: { square: [3, 5], size: 1 } }).ok
      && why(checkPlan({ steps: [{ do: "drop-prone" }, tc, { do: "stand" }] }, { ...c, me: { square: [3, 5], size: 1 } })) === "prone"
      && checkPlan({ steps: [tc, { do: "stand" }, tc] }, { ...c, prone: true, me: { square: [3, 5], size: 1 } }).ok
      && /already Taking Cover/.test(checkPlan({ steps: [tc, { do: "drop-prone" }, tc] }, { ...c, me: { square: [3, 5], size: 1 } }).reason));
    check("take cover costs an action", /no actions left/.test(checkPlan({ steps: [tc, tc] }, { ...c, prone: true, actions: 1 }).reason) && spentBy([tc]).actions === 1);
    check("take cover: can't act", /paralyzed/.test(checkPlan({ steps: [tc] }, { ...c, prone: true, cantAct: "it is paralyzed and can't act." }).reason));
    check("take cover: immobilized may", checkPlan({ steps: [tc] }, { ...c, prone: true, cantMove: "it is immobilized" }).ok);
    check("take cover words", describeStep({ do: "take-cover", why: "prone" }) === "Takes Cover while prone." && describeStep({ do: "take-cover", why: "cover", from: "E1" }) === "Takes Cover behind its cover from E1." && /wall or trunk/.test(describeStep({ do: "take-cover", why: "near" })));
    check("take cover done", doneStep(tc, { covered: {} }).result === "took cover" && doneStep(tc, {}).result === "unknown"); }
  check("cover after taking", coverAfterTaking("standard") === "greater" && coverAfterTaking("greater") === "greater" && coverAfterTaking("lesser") === "standard" && coverAfterTaking("none") === "standard" && coverAfterTaking("none", true) === "prone-ranged" && coverAfterTaking("lesser", true) === "standard" && coverAfterTaking("standard", true) === "greater" && coverAfterTaking(undefined, true) === "prone-ranged");
  check("next cover", nextCover({}, false) === "act" && nextCover({}, true) === "already" && nextCover({ started: true }, true) === "ask" && nextCover({ started: true }, false) === "ask" && nextCover({ covered: {} }, false) === "next");
  { const S = [{ do: "take-cover" }, { do: "strike" }, { do: "stride", from: [1, 1], to: [3, 1] }];
    check("ends cover: a strike after it", endsCover(S, { 1: { started: true } }, 2) && !endsCover(S, {}, 2) && endsCover(S, { 1: { flatStarted: true } }, 2));
    check("ends cover: not its own step", !endsCover(S, { 0: { covered: {} } }, 1));
    check("ends cover: a move out of its space", endsCover([{ do: "take-cover" }, { do: "stride", from: [1, 1], to: [3, 1] }], { 1: { moved: { to: [2, 1] } } }, 2) && !endsCover([{ do: "take-cover" }, { do: "stride", from: [1, 1], to: [3, 1] }], { 1: { moved: { to: [1, 1] } } }, 2));
    check("ends cover: from an earlier turn", endsCover([{ do: "strike" }], { 0: { started: true } }, 1) && !endsCover([{ do: "stand" }], { 0: { changed: {} } }, 1));
    check("ends cover: only steps not settled yet", !endsCover([{ do: "strike" }, { do: "stride", from: [1, 1], to: [1, 1] }], { 0: { started: true }, 1: { moved: { to: [1, 1] } } }, 2, 1) && endsCover([{ do: "strike" }, { do: "strike" }], { 0: { started: true }, 1: { started: true } }, 2, 1) && endsCover([{ do: "strike" }], { 0: { started: true } }, 1, 0));
    check("ends cover: only after the last take cover", !endsCover([{ do: "strike" }, { do: "take-cover" }, { do: "stand" }], { 0: { started: true } }, 3)); }
  check("feature next to it", featureNear([5, 5], 1, [[6, 4, 6, 8]]) && featureNear([5, 5], 1, [[5, 4, 5, 8]]) && !featureNear([5, 5], 1, [[8, 4, 8, 8]]) && featureNear([5, 5], 1, [[6.5, 6.5, 6.6, 6.6]]) && !featureNear([5, 5], 1, [[7, 7, 8, 8]]) && featureNear([5, 5], 2, [[7, 2, 7, 9]]) && !featureNear([5, 5], 2, [[8, 2, 8, 9]]) && !featureNear([5, 5], 1, []));
  /* 0.51.1: a wall on the far side of the square next to it is 5 ft off, not next to it (Darkmoon Vale 2026-12-05: a party member at [41, 55], a wall at x 40.01, y 53 to 56.01, open floor between) */
  check("a wall one square off is not next to it", !featureNear([5, 5], 1, [[7, 4, 7, 8]]) && !featureNear([5, 5], 1, [[6.99, 4, 6.99, 8]]) && !featureNear([5, 5], 1, [[7.01, 4, 7.01, 8]]) && !featureNear([41, 55], 1, [[40.01, 56.01, 40.01, 53]]) && featureNear([41, 55], 1, [[41.01, 56.01, 41.01, 53]]) && featureNear([5, 5], 1, [[6.3, 4.5, 6.3, 7.5]]) && !featureNear([5, 5], 1, [[3, 3, 4.1, 4.1]]) && featureNear([5, 5], 1, [[4, 5, 8, 5]]) && !featureNear([5, 5], 1, [[3, 7, 8, 7]]) && featureNear([5, 5], 1, [[6.8, 3, 6.8, 9]]) && !featureNear([5, 5], 1, [[6.9, 3, 6.9, 9]]) && featureNear([5, 5], 1, [[6.3, 6.5, 6.5, 6.3], [6.5, 6.3, 6.7, 6.5], [6.7, 6.5, 6.5, 6.7], [6.5, 6.7, 6.3, 6.5]]) && featureNear([5, 5], 1, [[6, 5, 7, 5]]));
  check("hello can take cover", hello(1).canDo.includes("take-cover") && hello(1).prompt.includes('"do": "take-cover"') && hello(1).prompt.includes("you.takeCover.standardCoverFrom"));
  check("plan keeps a take cover", cleanPlan({ steps: [{ do: "take-cover" }] }).plan.steps[0].do === "take-cover");
}
/* abilities (0.5.3): Strike follow-ups run for real, any other ability posts its card for the GM */
{ const jaws = { id: "jaws", name: "Jaws", reach: 10, effects: ["grab", "knockdown"] }, bite = { id: "bite", name: "Bite", reach: 5, effects: [] }, bow = { id: "bow", name: "Bow", ranged: true, maxRange: 60, reach: 5, effects: ["knockdown"] };
  const AB = [{ id: "knockdown", name: "Knockdown", kind: "action", cost: 1, traits: [], usesLeft: null, followUp: "trip", effect: "knockdown" },
    { id: "grab", name: "Grab", kind: "action", cost: 1, traits: [], usesLeft: null, followUp: "grapple", effect: "grab" },
    { id: "improved-push", name: "Improved Push", kind: "free", cost: 0, traits: [], usesLeft: null, followUp: "shove", effect: "improved-push" },
    { id: "worry", name: "Worry", kind: "action", cost: 1, traits: ["attack"], usesLeft: null, followUp: null, effect: null },
    { id: "breath", name: "Breath Weapon", kind: "action", cost: 2, traits: ["arcane"], usesLeft: null, followUp: null, effect: null },
    { id: "rally", name: "Rally", kind: "action", cost: 1, traits: ["manipulate"], usesLeft: 0, followUp: null, effect: null },
    { id: "rally-2", name: "Rally", kind: "action", cost: 1, traits: ["manipulate"], usesLeft: 1, followUp: null, effect: null },
    { id: "leap", name: "Leap", kind: "action", cost: 1, traits: ["move"], usesLeft: null, followUp: null, effect: null },
    { id: "pack-attack", name: "Pack Attack", kind: "passive", cost: null, traits: [], usesLeft: null, followUp: null, effect: null },
    { id: "buck", name: "Buck", kind: "reaction", cost: null, traits: [], usesLeft: null, followUp: null, effect: null }];
  const actx = { actions: 3, strikes: [jaws, bite, bow, { id: "slam", name: "Slam", reach: 5, effects: ["improved-push"] }], abilities: AB, me: { square: [5, 5], size: 1, cat: "med" },
    targets: { E1: { name: "E1", square: [6, 5], size: 1, cat: "med" }, E2: { name: "E2", square: [5, 7], size: 1, cat: "med", held: true }, E3: { name: "E3", square: [6, 6], size: 3, cat: "huge" }, E4: { name: "E4", square: [12, 5], size: 1, cat: "med" } } };
  const ab = (item, target) => ({ do: "ability", item, ...(target ? { target } : {}) });
  let p = checkPlan({ steps: [st({ item: "jaws", target: "E1" }), ab("knockdown"), st({ item: "jaws", target: "E1" })] }, actx);
  check("knockdown after a jaws hit", p.ok && p.steps[1].mode === "check" && p.steps[1].check === "trip" && p.steps[1].target === "E1" && p.steps[1].needsHit && p.steps[1].actions === 1, JSON.stringify(p));
  check("a follow-up neither takes nor counts toward the attack penalty", p.ok && p.steps[0].variant === 0 && p.steps[2].variant === 1 && !p.steps[1].variant && spentBy(p.steps).attacks === 2 && spentBy(p.steps).actions === 3);
  check("knockdown words", describeStep(p.steps[1]) === "Knockdown at E1: a Trip check, no attack penalty.", describeStep(p.steps[1]));
  check("knockdown alone refused", /straight after a Strike that lists Knockdown/.test(checkPlan({ steps: [ab("knockdown", "E1")] }, actx).reason));
  check("knockdown after a Strike without it refused", /straight after/.test(checkPlan({ steps: [st({ item: "bite", target: "E1" }), ab("knockdown", "E1")] }, actx).reason));
  check("knockdown after a move refused", /straight after/.test(checkPlan({ steps: [st({ item: "jaws", target: "E1" }), { do: "stand" }, ab("knockdown", "E1")] }, { ...actx, prone: true }).reason));
  check("knockdown at another creature refused", /goes at the creature its Strike just hit \(E1\), not E4/.test(checkPlan({ steps: [st({ item: "jaws", target: "E1" }), ab("knockdown", "E4")] }, actx).reason));
  check("two follow-ups after one Strike refused", /straight after/.test(checkPlan({ steps: [st({ item: "jaws", target: "E1" }), ab("knockdown"), ab("grab")] }, actx).reason));
  check("a miss refuses it", /didn't hit/.test(checkPlan({ steps: [ab("knockdown")] }, { ...actx, last: { do: "strike", item: "jaws", target: "E1", effects: ["knockdown"], reach: 10, hit: false } }).reason));
  check("after a hit it goes, no longer waiting on the hit", (q => q.ok && !q.steps[0].needsHit && q.steps[0].target === "E1")(checkPlan({ steps: [ab("knockdown")] }, { ...actx, last: { do: "strike", item: "jaws", target: "E1", effects: ["knockdown"], reach: 10, hit: true } })));
  check("too big to trip", /more than one size larger/.test(checkPlan({ steps: [st({ item: "jaws", target: "E3" }), ab("knockdown")] }, actx).reason) && checkPlan({ steps: [st({ item: "jaws", target: "E3" }), ab("knockdown")] }, { ...actx, me: { ...actx.me, cat: "lg" } }).ok);
  check("follow-up after a ranged Strike refused", /last Strike was ranged/.test(checkPlan({ steps: [st({ item: "bow", target: "E4" }), ab("knockdown")] }, actx).reason));
  check("follow-up out of reach (it was moved)", /out of reach for Knockdown/.test(checkPlan({ steps: [ab("knockdown")] }, { ...actx, last: { do: "strike", item: "jaws", target: "E4", effects: ["knockdown"], reach: 10, hit: true } }).reason));
  check("restrained can't follow up", /restrained/.test(checkPlan({ steps: [ab("knockdown")] }, { ...actx, cantAttack: "it is restrained, so it can't attack.", last: { do: "strike", item: "jaws", target: "E1", effects: ["knockdown"], reach: 10, hit: true } }).reason));
  check("improved push is free", (q => q.ok && q.steps[3].actions === 0 && describeStep(q.steps[3]).includes("free action"))(checkPlan({ steps: [st({ item: "jaws", target: "E1" }), st({ item: "jaws", target: "E1" }), st({ item: "slam", target: "E1" }), ab("improved-push")] }, actx)));
  check("grab keeps hold with no Strike", (q => q.ok && q.steps[0].mode === "hold" && describeStep(q.steps[0]) === "Grab: keeps hold of E2.")(checkPlan({ steps: [ab("grab", "E2")] }, actx)));
  check("grab with no target and no Strike refused", /straight after a Strike that lists Grab .*give that creature as the target/.test(checkPlan({ steps: [ab("grab")] }, actx).reason));
  check("grab after a miss keeps hold if it can", checkPlan({ steps: [ab("grab", "E2")] }, { ...actx, last: { do: "strike", item: "jaws", target: "E2", effects: ["grab"], reach: 10, hit: false } }).steps[0].mode === "hold");
  check("grab hold out of reach", /out of reach to keep hold/.test(checkPlan({ steps: [ab("grab", "E2")] }, { ...actx, targets: { E2: { ...actx.targets.E2, square: [12, 12] } } }).reason));
  check("follow-up at a hidden target carries the flat check", checkPlan({ steps: [st({ item: "jaws", target: "E1" }), ab("knockdown")] }, { ...actx, targets: { ...actx.targets, E1: { ...actx.targets.E1, flat: 11 } } }).steps[1].flat === 11);
  check("passive refused", /passive/.test(checkPlan({ steps: [ab("pack-attack")] }, actx).reason));
  check("reaction refused", /reaction/.test(checkPlan({ steps: [ab("buck")] }, actx).reason));
  check("unknown ability refused, with a hint for a Strike id", /no ability called "fly"\.$/.test(checkPlan({ steps: [ab("fly")] }, actx).reason) && /jaws is a Strike/.test(checkPlan({ steps: [ab("jaws", "E1")] }, actx).reason));
  p = checkPlan({ steps: [ab("worry", "E2"), st({ item: "jaws", target: "E2" })] }, actx);
  check("an attack-trait ability goes to the GM and counts toward the penalty", p.ok && p.steps[0].mode === "card" && p.steps[0].attack && p.steps[1].variant === 1 && describeStep(p.steps[0]) === "Worry at E2: its card goes to chat for you to apply.", JSON.stringify(p));
  check("its attack penalty shows when it comes second", describeStep(checkPlan({ steps: [st({ item: "jaws", target: "E2" }), ab("worry", "E2")] }, actx).steps[1]).includes("attack 2"));
  check("a two-action ability", (q => q.ok && q.steps[0].actions === 2 && spentBy(q.steps).actions === 2)(checkPlan({ steps: [ab("breath")] }, actx)) && /no actions left \(Breath Weapon takes 2\)/.test(checkPlan({ steps: [st({ item: "jaws", target: "E1" }), st({ item: "jaws", target: "E1" }), ab("breath")] }, actx).reason));
  check("no uses left", /no uses left/.test(checkPlan({ steps: [ab("rally")] }, actx).reason) && checkPlan({ steps: [ab("rally-2")] }, actx).ok);
  check("restrained: no manipulate ability", /manipulate/.test(checkPlan({ steps: [ab("rally-2")] }, { ...actx, cantAttack: "x" }).reason) && /restrained|x/.test(checkPlan({ steps: [ab("worry", "E2")] }, { ...actx, cantAttack: "x" }).reason));
  check("immobilized: no move ability", /immobilized/.test(checkPlan({ steps: [ab("leap")] }, { ...actx, cantMove: "it is immobilized" }).reason));
  check("card ability at an unknown target refused", /doesn't know of "E9"/.test(checkPlan({ steps: [ab("worry", "E9")] }, actx).reason));
  check("card ability with no target", (q => q.ok && !q.steps[0].target && describeStep(q.steps[0]) === "Breath Weapon: its card goes to chat for you to apply.")(checkPlan({ steps: [ab("breath")] }, actx)));
  check("an attack ability ends Take Cover", checkPlan({ steps: [{ do: "take-cover" }, ab("worry", "E2"), { do: "take-cover" }] }, { ...actx, prone: true }).ok && endsCover([{ do: "ability", attack: true }], { 0: { started: true } }, 1) && !endsCover([{ do: "ability" }], { 0: { started: true } }, 1));
  check("ability cost", abilityCost({ kind: "free", cost: 1 }) === 0 && abilityCost({ kind: "action", cost: 3 }) === 3 && abilityCost({ kind: "action" }) === 1);
  check("follow-up table", FOLLOW_UPS.grab === "grapple" && FOLLOW_UPS["improved-knockdown"] === "trip" && FOLLOW_UPS.pull === "reposition" && CHECK_WORD.shove === "Shove");
  /* the last action before a plan */
  const S = actx.strikes;
  check("last: a jaws hit", (l => l.hit === true && l.effects.includes("knockdown") && l.reach === 10)(lastAction({ step: st({ item: "jaws", target: "E1" }), rec: { started: true, attack: { degree: 3 } }, strikes: S })));
  check("last: a miss, a failed flat check, not yet", lastAction({ step: st({ item: "jaws", target: "E1" }), rec: { attack: { degree: 1 } }, strikes: S }).hit === false && lastAction({ step: st({ item: "jaws", target: "E1" }), rec: { flat: { ok: false } }, strikes: S }).hit === false && lastAction({ step: st({ item: "jaws", target: "E1" }), rec: {}, strikes: S }).hit === null);
  check("last: from what's done", lastAction({ done: { do: "strike", item: "jaws", target: "E1", result: "critical hit" }, strikes: S }).hit === true && lastAction({ done: { do: "strike", item: "jaws", target: "E1", result: "flat check failed" }, strikes: S }).hit === false && lastAction({ done: { do: "stride" } }).do === "stride" && lastAction() === null && lastAction({ step: { do: "stand" } }).do === "stand");
  /* where an ability step stands */
  check("card: post, then the GM", nextAbility({}, { mode: "card" }) === "post" && nextAbility({ started: true }, { mode: "card" }) === "ask" && nextAbility({ started: true, posted: {} }, { mode: "card" }) === "gm");
  check("hold: post, then on", nextAbility({}, { mode: "hold" }) === "post" && nextAbility({ started: true, posted: {} }, { mode: "hold" }) === "next");
  check("check: flat first", nextAbility({}, { flat: 11 }) === "flat" && nextAbility({ flatStarted: true }, { flat: 11 }) === "ask" && nextAbility({ flatStarted: true, flat: { ok: false } }, { flat: 11 }) === "next" && nextAbility({ flatStarted: true, flat: { ok: true } }, { flat: 11 }) === "check");
  check("check: roll, effects, never twice", nextAbility({}) === "check" && nextAbility({ started: true }) === "ask" && nextAbility({ started: true, check: { degree: 2 } }) === "effects" && nextAbility({ started: true, check: { degree: 2 }, effects: { gm: null } }) === "next" && nextAbility({ started: true, check: { degree: 2 }, effects: { gm: "x" } }) === "gm");
  const crit = { started: true, check: { degree: 3 }, effects: { damage: "1d6[bludgeoning]" } };
  check("a critical Trip's damage", nextAbility(crit) === "damage" && nextAbility({ ...crit, damageStarted: true }) === "ask" && nextAbility({ ...crit, damageStarted: true, damage: {} }) === "next" && nextAbility({ ...crit, damageStarted: true, damage: {} }, { apply: true }) === "apply" && nextAbility({ ...crit, damageStarted: true, damage: {}, applying: true }, { apply: true }) === "ask" && nextAbility({ ...crit, damageStarted: true, damage: {}, applying: true, applied: true }, { apply: true }) === "next");
  /* what each check does, by the rules */
  const o = (c, d, h) => followUpOutcome(c, d, { held: h, who: "E1", me: "Wolf" });
  check("grapple outcomes", o("grapple", 3).target.join() === "restrained" && o("grapple", 2).target.join() === "grabbed" && !o("grapple", 1).gm && /that ends now/.test(o("grapple", 1, true).gm) && /can grab Wolf .* or make Wolf fall prone/.test(o("grapple", 0).gm) && /break free/.test(o("grapple", 0, true).gm));
  check("trip outcomes", o("trip", 3).target.join() === "prone" && o("trip", 3).damage === "1d6[bludgeoning]" && o("trip", 2).target.join() === "prone" && !o("trip", 2).damage && !o("trip", 1).target.length && o("trip", 0).self.join() === "prone" && !o("trip", 0).gm);
  check("shove outcomes", /Move E1 10 ft straight away from Wolf/.test(o("shove", 3).gm) && /5 ft/.test(o("shove", 2).gm) && !o("shove", 1).gm && o("shove", 0).self.join() === "prone");
  check("reposition outcomes", /up to 10 ft closer to Wolf/.test(o("reposition", 3).gm) && /up to 5 ft/.test(o("reposition", 2).gm) && /E1 can move Wolf up to 5 ft/.test(o("reposition", 0).gm) && !o("reposition", 1).gm);
  check("done ability", doneStep({ do: "ability", item: "knockdown", target: "E1", mode: "check" }, { check: { degree: 3 } }).result === "critical success" && doneStep({ do: "ability", item: "worry", target: "E2", mode: "card" }, { posted: {} }).result === "card posted for the GM to apply" && doneStep({ do: "ability", item: "grab", mode: "hold" }, { posted: {} }).result === "kept hold" && doneStep({ do: "ability", item: "knockdown", mode: "check" }, { flat: { ok: false } }).result === "flat check failed");
  /* found by the review of 0.5.3 */
  const igrab = { id: "improved-grab", name: "Improved Grab", kind: "free", cost: 0, traits: [], usesLeft: null, followUp: "grapple", effect: "improved-grab" };
  check("improved grab's hold takes an action", (q => q.ok && q.steps[0].mode === "hold" && q.steps[0].actions === 1 && spentBy(q.steps).actions === 1)(checkPlan({ steps: [ab("improved-grab", "E2")] }, { ...actx, abilities: [...AB, igrab], strikes: [...actx.strikes, { id: "claw", name: "Claw", reach: 10, effects: ["improved-grab"] }] }))
    && /no actions left/.test(checkPlan({ steps: [st({ item: "jaws", target: "E1" }), st({ item: "jaws", target: "E1" }), st({ item: "jaws", target: "E1" }), ab("improved-grab", "E2")] }, { ...actx, abilities: [...AB, igrab], strikes: [...actx.strikes, { id: "claw", name: "Claw", reach: 10, effects: ["improved-grab"] }] }).reason));
  check("one use left can't be planned twice", /no uses left/.test(checkPlan({ steps: [ab("rally-2"), ab("rally-2")] }, actx).reason));
  check("nothing between a Strike and its follow-up", /straight after/.test(checkPlan({ steps: [st({ item: "jaws", target: "E1" }), { do: "none" }, ab("knockdown")] }, actx).reason ?? ""));
  check("a hidden creature's size isn't given away", (r => /can't Trip E3\.$/.test(r) && !/size/.test(r))(checkPlan({ steps: [st({ item: "jaws", target: "E3" }), ab("knockdown")] }, { ...actx, targets: { ...actx.targets, E3: { ...actx.targets.E3, flat: 11 } } }).reason));
  check("hello can use abilities", hello(1).canDo.includes("ability") && hello(1).prompt.includes('"do": "ability"') && hello(1).prompt.includes("followUp"));
  check("a cleaned plan keeps an ability with no target", (c => c.ok && c.plan.steps[0].item === "knockdown" && !("target" in c.plan.steps[0]))(cleanPlan({ steps: [{ do: "ability", item: "knockdown" }] })));
}
/* spells (2026-11-07): a spell attack or a save spell at one creature runs for real, anything else posts its card for the GM */
{
  check("spell actions", JSON.stringify([spellActions("2"), spellActions("1 to 3"), spellActions("1 or 2"), spellActions("free"), spellActions("reaction"), spellActions("1 minute")]) === JSON.stringify([{ min: 2, max: 2 }, { min: 1, max: 3 }, { min: 1, max: 2 }, { min: 0, max: 0 }, { min: null, max: null }, { min: null, max: null }]));
  check("spell range", spellRange("30 feet").range === 30 && spellRange("Touch").touch && spellRange("").range === null && spellRange("planetary").range === null && spellRange("500 ft.").range === 500);
  check("spell targets", spellTargets("1 creature") === 1 && spellTargets("up to 3 creatures") === 3 && spellTargets("you") === 0 && spellTargets("") === 0 && spellTargets("1 object of Bulk 1 or less") === 0 && spellTargets("1 willing creature") === 1);
  const cant = { rank: 1, pool: null, left: null };
  const SP = [
    { id: "ignition", name: "Ignition", entryId: "e1", spellId: "s1", ranks: [cant], minActions: 2, maxActions: 2, range: 30, touch: false, targets: 1, area: null, attack: true, save: null, damaging: true, traits: ["attack", "concentrate", "fire", "manipulate"], critText: true },
    { id: "thunderstrike", name: "Thunderstrike", entryId: "e1", spellId: "s2", ranks: [{ rank: 1, pool: "slots:e1:1", left: 1 }], minActions: 2, maxActions: 2, range: 120, touch: false, targets: 1, area: null, attack: false, save: { stat: "reflex", basic: true }, damaging: true, traits: ["concentrate", "manipulate"] },
    { id: "fear", name: "Fear", entryId: "e1", spellId: "s3", ranks: [{ rank: 1, pool: "slots:e1:1", left: 1 }], minActions: 2, maxActions: 2, range: 30, touch: false, targets: 1, area: null, attack: false, save: { stat: "will", basic: false }, damaging: false, traits: ["concentrate", "manipulate"] },
    { id: "breathe-fire", name: "Breathe Fire", entryId: "e2", spellId: "s4", ranks: [{ rank: 1, pool: "innate:e2:s4:1", left: 1 }], minActions: 2, maxActions: 2, range: null, touch: false, targets: 0, area: { type: "cone", size: 15 }, attack: false, save: { stat: "reflex", basic: true }, damaging: true, traits: ["fire"] },
    { id: "heal", name: "Heal", entryId: "e1", spellId: "s5", ranks: [{ rank: 1, pool: "slots:e1:1", left: 1 }], minActions: 1, maxActions: 3, range: null, touch: true, targets: 1, area: null, attack: false, save: null, damaging: true, traits: ["healing", "manipulate"] },
    { id: "shield", name: "Shield", entryId: "e1", spellId: "s6", ranks: [cant], minActions: 1, maxActions: 1, range: null, touch: false, targets: 0, area: null, attack: false, save: null, damaging: false, traits: ["concentrate", "force"] },
    { id: "feather-fall", name: "Feather Fall", entryId: "e1", spellId: "s7", ranks: [cant], minActions: null, maxActions: null, range: 60, touch: false, targets: 1, area: null, attack: false, save: null, damaging: false, traits: [] }
  ];
  const sctx = { actions: 3, strikes: [{ id: "dagger", name: "Dagger", reach: 5, effects: [] }], abilities: [{ id: "rally", name: "Rally", kind: "action", cost: 1, traits: [], usesLeft: null }], spells: SP, saveRows: true, reach: 5,
    me: { square: [5, 5], size: 1 }, targets: { E1: { name: "E1", square: [8, 5], size: 1, flat: 0 }, E2: { name: "E2", square: [20, 5], size: 1, flat: 0 }, E3: { name: "E3", square: [6, 6], size: 1, flat: 11 } },
    allies: { M1: { name: "M1", square: [5, 5], size: 1, flat: 0, ally: true }, M2: { name: "M2", square: [6, 5], size: 1, flat: 0, ally: true } } };
  const sp = (item, target, more = {}) => ({ do: "spell", item, ...(target ? { target } : {}), ...more });
  let q = checkPlan({ steps: [sp("ignition", "E1")] }, sctx);
  check("spell attack at one creature runs for real", q.ok && q.steps[0].mode === "attack" && q.steps[0].attack && q.steps[0].variant === 0 && q.steps[0].actions === 2 && q.steps[0].rank === 1 && q.steps[0].entryId === "e1" && q.steps[0].spellId === "s1" && q.steps[0].damaging && q.steps[0].critText, JSON.stringify(q));
  q = checkPlan({ steps: [{ do: "strike", item: "dagger", target: "E3" }, sp("ignition", "E1")] }, sctx);
  check("a spell attack takes the multiple attack penalty", q.ok && q.steps[1].variant === 1 && spentBy(q.steps).attacks === 2 && spentBy(q.steps).actions === 3, JSON.stringify(q));
  check("out of range", /out of range of Ignition \(30 ft\)/.test(checkPlan({ steps: [sp("ignition", "E2")] }, sctx).reason ?? ""));
  check("a hidden target's flat check", checkPlan({ steps: [sp("ignition", "E3")] }, sctx).steps?.[0].flat === 11);
  q = checkPlan({ steps: [sp("thunderstrike", "E2")] }, sctx);
  check("a basic save spell at one creature waits for the save", q.ok && q.steps[0].mode === "save" && q.steps[0].save === "reflex" && q.steps[0].basic && !q.steps[0].attack && !q.steps[0].mapCounts, JSON.stringify(q));
  check("without Toolbelt's rows a save spell is the GM's", checkPlan({ steps: [sp("thunderstrike", "E2")] }, { ...sctx, saveRows: false }).steps?.[0].mode === "card");
  check("one slot can't be spent twice", /no uses or slots left/.test(checkPlan({ steps: [sp("thunderstrike", "E2"), sp("fear", "E1")] }, { ...sctx, actions: 4 }).reason ?? ""));
  check("a rank it hasn't", /can't cast Thunderstrike at rank 2 \(it can at 1\)/.test(checkPlan({ steps: [sp("thunderstrike", "E2", { rank: 2 })] }, sctx).reason ?? ""));
  check("a cantrip any number of times", checkPlan({ steps: [sp("shield"), sp("shield"), sp("shield")] }, sctx).ok);
  q = checkPlan({ steps: [sp("fear", "E1")] }, sctx);
  check("a non-basic save spell", q.ok && q.steps[0].mode === "save" && !q.steps[0].basic && !q.steps[0].damaging);
  q = checkPlan({ steps: [sp("breathe-fire")] }, sctx);
  check("an area spell is the GM's for now", q.ok && q.steps[0].mode === "card" && q.steps[0].area?.type === "cone" && !q.steps[0].target, JSON.stringify(q));
  q = checkPlan({ steps: [sp("breathe-fire", "E1")] }, sctx);
  check("an area spell may be aimed at someone", q.ok && q.steps[0].mode === "card" && q.steps[0].target === "E1" && /aimed at E1/.test(describeStep(q.steps[0])));
  check("an innate spell's one use", /no uses or slots left/.test(checkPlan({ steps: [sp("breathe-fire"), sp("breathe-fire")] }, { ...sctx, actions: 4 }).reason ?? ""));
  check("a choice of actions needs a number", /say how many with "actions"/.test(checkPlan({ steps: [sp("heal", "M2")] }, sctx).reason ?? ""));
  q = checkPlan({ steps: [sp("heal", "M2", { actions: 1 })] }, sctx);
  check("Heal on an ally by touch", q.ok && q.steps[0].actions === 1 && q.steps[0].mode === "card" && q.steps[0].flat === 0, JSON.stringify(q));
  check("Heal on itself", checkPlan({ steps: [sp("heal", "M1", { actions: 1 })] }, sctx).ok);
  check("touch needs reach", /out of reach for Heal \(5 ft\)/.test(checkPlan({ steps: [sp("heal", "E1", { actions: 1 })] }, sctx).reason ?? ""));
  check("too many actions", /no actions left \(Heal takes 3\)/.test(checkPlan({ steps: [sp("shield"), sp("heal", "M2", { actions: 3 })] }, sctx).reason ?? ""));
  check("a fixed spell's actions", /always takes 2 actions/.test(checkPlan({ steps: [sp("ignition", "E1", { actions: 1 })] }, sctx).reason ?? ""));
  check("a reaction spell isn't planned", /isn't cast as part of a turn/.test(checkPlan({ steps: [sp("feather-fall", "M2")] }, sctx).reason ?? ""));
  check("a target it needs", /needs a target/.test(checkPlan({ steps: [sp("ignition")] }, sctx).reason ?? ""));
  check("no target for a spell with none", /leave "target" out/.test(checkPlan({ steps: [sp("shield", "E1")] }, sctx).reason ?? ""));
  check("someone it doesn't know of", /doesn't know of "E9"/.test(checkPlan({ steps: [sp("ignition", "E9")] }, sctx).reason ?? ""));
  check("a Strike at an ally says so (0.19.0)", /"M2" is on its side/.test(checkPlan({ steps: [{ do: "strike", item: "dagger", target: "M2" }] }, sctx).reason ?? "") && /doesn't know of "E9"/.test(checkPlan({ steps: [{ do: "strike", item: "dagger", target: "E9" }] }, sctx).reason ?? "")
    && /"M7" is on its side/.test(checkPlan({ steps: [{ do: "strike", item: "dagger", target: "M7" }] }, { ...sctx, allies: undefined, allyLabels: ["M7"] }).reason ?? ""));   /* live, a plan without a spell has only allyLabels */
  check("an ability's id given as a spell", /rally is an ability/.test(checkPlan({ steps: [sp("rally")] }, sctx).reason ?? ""));
  /* 0.30.0, B-5: an ability aimed at an ally's label or its own (the API usage test: Inspiring Display on "M2" was refused as "it doesn't know of M2") */
  { const ab5 = (target, traits = []) => checkPlan({ steps: [{ do: "ability", item: "rally", target }] }, { ...sctx, abilities: [{ id: "rally", name: "Rally", kind: "action", cost: 1, traits, usesLeft: null }] });
    check("B-5: an ability at an ally's label is accepted, with its label kept", ab5("M2").ok && ab5("M2").steps[0].target === "M2" && ab5("M2").steps[0].mode === "card" && ab5("M2").steps[0].flat === 0, JSON.stringify(ab5("M2")));
    check("B-5: an ability at its own label is accepted", ab5("M1").ok, JSON.stringify(ab5("M1")));
    check("B-5: an attack ability at an ally is refused as its own side", /"M2" is on its side/.test(ab5("M2", ["attack"]).reason ?? ""), JSON.stringify(ab5("M2", ["attack"])));
    check("B-5: a label nobody has is still unknown", /doesn't know of "M9"/.test(ab5("M9").reason ?? "") && ab5("E1").ok); }
  check("restrained can't cast a manipulate spell", /can't cast Thunderstrike/.test(checkPlan({ steps: [sp("thunderstrike", "E2")] }, { ...sctx, cantAttack: "it is restrained, so it can't attack." }).reason ?? "")
    && /restrained/.test(checkPlan({ steps: [sp("ignition", "E1")] }, { ...sctx, cantAttack: "it is restrained, so it can't attack." }).reason ?? ""));
  check("can't act", /paralyzed/.test(checkPlan({ steps: [sp("shield")] }, { ...sctx, cantAct: "it is paralyzed and can't act." }).reason ?? ""));
  check("an attack spell ends Take Cover", endsCover([{ do: "take-cover" }, { do: "spell", attack: true }], { 1: { castStarted: true } }) && !endsCover([{ do: "take-cover" }, { do: "spell" }], { 1: { castStarted: true } }));
  /* where a spell step stands */
  const A = { mode: "attack", damaging: true, apply: true };
  check("spell attack stages", nextSpell({}, A) === "cast" && nextSpell({ castStarted: true }, A) === "ask" && nextSpell({ castStarted: true, cast: {} }, A) === "attack" && nextSpell({ castStarted: true, cast: {}, started: true }, A) === "ask"
    && nextSpell({ castStarted: true, cast: {}, started: true, attack: { degree: 1 } }, A) === "next" && nextSpell({ castStarted: true, cast: {}, started: true, attack: { degree: 2 } }, A) === "damage"
    && nextSpell({ castStarted: true, cast: {}, started: true, attack: { degree: 3 }, damageStarted: true, damage: {} }, A) === "apply" && nextSpell({ castStarted: true, cast: {}, started: true, attack: { degree: 3 }, damageStarted: true, damage: {}, applying: true }, A) === "ask"
    && nextSpell({ castStarted: true, cast: {}, started: true, attack: { degree: 3 }, damageStarted: true, damage: {}, applying: true, applied: true }, A) === "next" && nextSpell({ castStarted: true, cast: {}, started: true, attack: { degree: 2 }, damageStarted: true, damage: {} }, { ...A, apply: false }) === "next");
  check("a non-damaging spell attack that hits is the GM's", nextSpell({ castStarted: true, cast: {}, started: true, attack: { degree: 2 } }, { mode: "attack", damaging: false }) === "gm");
  check("a flat check first, after the cast", nextSpell({ castStarted: true, cast: {} }, { ...A, flat: 5 }) === "flat" && nextSpell({ castStarted: true, cast: {}, flatStarted: true, flat: { ok: false } }, { ...A, flat: 5 }) === "next" && nextSpell({ castStarted: true, cast: {}, flatStarted: true, flat: { ok: true } }, { ...A, flat: 5 }) === "attack");
  const S = { mode: "save", damaging: true, basic: true, apply: true };
  check("save spell stages", nextSpell({ castStarted: true, cast: {} }, S) === "save" && nextSpell({ castStarted: true, cast: {}, save: { degree: 3 } }, S) === "next" && nextSpell({ castStarted: true, cast: {}, save: { degree: 1 } }, S) === "damage"
    && nextSpell({ castStarted: true, cast: {}, save: { degree: 0 }, damageStarted: true, damage: {} }, S) === "apply" && nextSpell({ castStarted: true, cast: {}, save: { degree: 2 } }, { ...S, basic: false }) === "gm" && nextSpell({ castStarted: true, cast: {}, save: { degree: 2 } }, { ...S, damaging: false }) === "gm");
  check("a card spell is the GM's once cast", nextSpell({ castStarted: true, cast: {} }, { mode: "card" }) === "gm" && nextSpell({}, { mode: "card" }) === "cast");
  check("damage multipliers", SAVE_MULT.join() === "2,1,0.5,0" && spellMultiplier({ mode: "attack" }, { attack: { degree: 3 } }) === 2 && spellMultiplier({ mode: "attack" }, { attack: { degree: 2 } }) === 1
    && spellMultiplier({ mode: "save" }, { save: { degree: 0 } }) === 2 && spellMultiplier({ mode: "save" }, { save: { degree: 2 } }) === 0.5);
  check("spell words", /^Casts Ignition \(rank 1\) at Test Hero: a spell attack, attack 2\.$/.test(describeStep({ do: "spell", itemName: "Ignition", rank: 1, actions: 2, mode: "attack", targetName: "Test Hero", variant: 1 }))
    && /a basic Reflex save\.$/.test(describeStep({ do: "spell", itemName: "Thunderstrike", rank: 1, actions: 2, mode: "save", targetName: "E1", save: "reflex", basic: true, damaging: true }))
    && /a Will save, then you apply its effects\.$/.test(describeStep({ do: "spell", itemName: "Fear", rank: 1, actions: 2, mode: "save", targetName: "E1", save: "will", basic: false, damaging: false }))
    && /^Casts Heal \(rank 1, 1 action\) at M2: its card goes to chat/.test(describeStep({ do: "spell", itemName: "Heal", rank: 1, actions: 1, mode: "card", targetName: "M2" })));
  check("done spell", doneStep({ do: "spell", item: "ignition", rank: 1, target: "E1", mode: "attack" }, { cast: {}, attack: { degree: 3 } }).result === "critical hit" && doneStep({ do: "spell", item: "fear", rank: 1, target: "E1", mode: "save" }, { cast: {}, save: { degree: 1 } }).result === "target's save: failure"
    && doneStep({ do: "spell", item: "heal", rank: 1, mode: "card" }, { cast: {} }).result === "card posted for the GM to apply" && doneStep({ do: "spell", item: "x", mode: "attack" }, {}).result === "unknown" && doneStep({ do: "spell", item: "x", mode: "save" }, { cast: {} }).result === "waiting for the save");
  check("a cleaned plan keeps a spell's rank and actions", (c => c.ok && c.plan.steps[0].rank === 2 && c.plan.steps[0].actions === 1)(cleanPlan({ steps: [{ do: "spell", item: "heal", target: "M2", rank: 2, actions: 1 }] }))
    && /"rank" is a spell rank/.test(cleanPlan({ steps: [{ do: "spell", item: "heal", rank: 0 }] }).reason) && /"actions" is 0 to 3/.test(cleanPlan({ steps: [{ do: "spell", item: "heal", actions: 4 }] }).reason));
  /* found by the review of the spells change */
  const focusSp = { id: "fire-ray", name: "Fire Ray", ranks: [{ rank: 1, pool: "focus", left: 1, cost: 2 }], minActions: 2, maxActions: 2, range: 60, targets: 1, area: null, attack: true, save: null, damaging: true, traits: ["attack"] };
  check("a focus spell costing 2 with 1 point left", /no uses or slots left \(it costs 2 focus points\)/.test(checkPlan({ steps: [sp("fire-ray", "E1")] }, { ...sctx, spells: [...SP, focusSp] }).reason ?? ""));
  const harm = { id: "harm", name: "Harm", ranks: [{ rank: 1, pool: "slots:e1:1", left: 2 }], minActions: 1, maxActions: 3, range: null, touch: false, targets: 1, area: null, attack: false, save: { stat: "fortitude", basic: true }, damaging: true, variants: true, traits: ["manipulate"] };
  check("a spell with variants is the GM's, at any range", (q => q.ok && q.steps[0].mode === "card")(checkPlan({ steps: [sp("harm", "E2", { actions: 2 })] }, { ...sctx, spells: [...SP, harm] })));
  check("a save spell at an ally is the GM's", checkPlan({ steps: [sp("thunderstrike", "M2")] }, sctx).steps?.[0].mode === "card");
  check("an area aimed at a hidden creature has no flat check", checkPlan({ steps: [sp("breathe-fire", "E3")] }, sctx).steps?.[0].flat === 0);
  check("a card spell at a hidden creature rolls its flat check first", nextSpell({ castStarted: true, cast: {} }, { mode: "card", flat: 11 }) === "flat" && nextSpell({ castStarted: true, cast: {}, flatStarted: true, flat: { ok: true } }, { mode: "card", flat: 11 }) === "gm"
    && nextSpell({ castStarted: true, cast: {}, flatStarted: true, flat: { ok: false } }, { mode: "card", flat: 11 }) === "next" && /after a DC 11 flat check: its card/.test(describeStep({ do: "spell", itemName: "Fear", rank: 1, actions: 2, mode: "card", targetName: "E3", flat: 11 })));
  check("a card with no rows", nextSpell({ castStarted: true, cast: {}, noRows: true }, S) === "gm" && doneStep({ do: "spell", item: "x", mode: "save" }, { cast: {}, noRows: true }).result === "card posted for the GM to apply");
  check("creatures by kind", spellTargets("1 animal") === 1 && spellTargets("1 humanoid") === 1 && spellTargets("1 creature or unattended object") === 1 && spellTargets("1 unattended object") === 0 && spellTargets("1 corpse") === 0);
  check("hello can cast spells", hello(1).canDo.includes("spell") && hello(1).prompt.includes('"do": "spell"') && hello(1).prompt.includes("you.spells"));
}
/* ---- area spells (0.7.0) ---- */
{
  const me = { square: [5, 5], size: 1 };
  let a = aimArea({ type: "burst", size: 10 }, { at: [10, 6] }, me);
  check("a burst at a corner", a.ok && a.aim.type === "burst" && a.aim.corner.join() === "10,6" && a.aim.origin.join() === "10,6", JSON.stringify(a));
  a = aimArea({ type: "cylinder", size: 10 }, {}, me, { square: [10, 5], size: 1 });
  check("a cylinder is a burst; aimed at a creature it bursts from the corner of its space nearest the caster", a.ok && a.aim.type === "burst" && a.aim.corner.join() === "10,5", JSON.stringify(a));
  check("a burst needs at", /needs "at"/.test(aimArea({ type: "burst", size: 10 }, {}, me).reason) && /with "at"/.test(aimArea({ type: "burst", size: 10 }, { toward: [9, 9] }, me).reason));
  a = aimArea({ type: "cone", size: 15 }, { toward: [5, 0] }, me);
  check("an orthogonal cone starts mid-edge", a.ok && a.aim.rotation === -90 && a.aim.origin.join() === "5.5,5", JSON.stringify(a));
  a = aimArea({ type: "cone", size: 15 }, { toward: [9, 9] }, me);
  check("a diagonal cone starts at the corner", a.ok && a.aim.rotation === 45 && a.aim.origin.join() === "6,6", JSON.stringify(a));
  a = aimArea({ type: "cone", size: 15 }, { toward: [9, 8] }, me);
  check("a cone turns in 45° steps", a.ok && a.aim.rotation === 45);
  a = aimArea({ type: "cone", size: 30 }, { toward: [20, 15] }, { square: [5, 5], size: 2 });
  check("a Large creature's diagonal cone starts at its corner", a.ok && a.aim.origin.join() === "7,7", JSON.stringify(a));
  check("toward its own space", /inside the monster's own space/.test(aimArea({ type: "cone", size: 15 }, { toward: [6, 6] }, { square: [5, 5], size: 2 }).reason));
  a = aimArea({ type: "line", size: 30 }, { toward: [11, 5] }, me);
  check("a line leaves its space where its ray does", a.ok && a.aim.rotation === 0 && a.aim.origin.join() === "6,5.5", JSON.stringify(a));
  a = aimArea({ type: "line", size: 30 }, { toward: [11, 7] }, me);
  check("a line snaps to 5°", a.ok && a.aim.rotation % 5 === 0 && a.aim.origin[0] === 6, JSON.stringify(a));
  check("an emanation takes no aim", aimArea({ type: "emanation", size: 10 }, {}, me).ok && /leave out "at"/.test(aimArea({ type: "emanation", size: 10 }, { at: [1, 1] }, me).reason));
  check("cubes and rings stay with the GM", !placeable({ type: "cube", size: 10 }) && !placeable({ type: "ring", size: 10 }) && placeable({ type: "line", size: 60 }) && !aimArea({ type: "cube", size: 10 }, {}, me).ok);
  check("shapes as PF2e makes them", shapeOf(aimArea({ type: "burst", size: 20 }, { at: [3, 4] }, me).aim, me).radius === 4 && shapeOf(aimArea({ type: "cone", size: 15 }, { toward: [5, 0] }, me).aim, me).angle === 90
    && shapeOf(aimArea({ type: "line", size: 60 }, { toward: [20, 5] }, me).aim, me).length === 12 && shapeOf(aimArea({ type: "emanation", size: 10 }, {}, me).aim, me).base.width === 1);
  check("squares near cover the shape", squaresNear(aimArea({ type: "burst", size: 20 }, { at: [10, 10] }, me).aim, me).some(([x, y]) => x === 6 && y === 10) && squaresNear({ type: "emanation", size: 10, origin: [1, 1] }, { size: 1 }).every(([x, y]) => x >= 0 && y >= 0));
  /* who it catches: square centres inside a burst circle stand in for Foundry's own test */
  const circle = (o, r) => { const c = new Set(); for (let x = o[0] - r - 1; x <= o[0] + r; x++) for (let y = o[1] - r - 1; y <= o[1] + r; y++) if (Math.hypot(x + 0.5 - o[0], y + 0.5 - o[1]) <= r) c.add(`${x},${y}`); return c; };
  const burst = { type: "burst", size: 10, origin: [10, 10] }, cov = circle([10, 10], 2);
  check("a 10-foot burst covers 12 squares", cov.size === 12);
  const C = [{ id: "a", square: [10, 10], size: 1 }, { id: "b", square: [12, 10], size: 1 }, { id: "big", square: [11, 8], size: 2 }, { id: "far", square: [14, 10], size: 1 }, { id: "corner", square: [11, 11], size: 1 }];
  check("caught: in it, a Large creature by one square, not outside", caughtBy(burst, cov, C).join() === "a,big", caughtBy(burst, cov, C).join());
  check("a solid wall stops it", caughtBy(burst, cov, C, [[[10.8, 8], [10.8, 10]]]).join() === "a" && crossesWall([0, 0], [2, 0], [[[1, -1], [1, 1]]]) && !crossesWall([0, 0], [2, 0], [[[0, -1], [0, 1]]]) && !crossesWall([0, 0], [2, 0], [[[0, 0], [2, 0]]]));
  check("the caster isn't in its own emanation", caughtBy({ type: "emanation", size: 5, origin: [5.5, 5.5] }, new Set(["5,5", "6,5"]), [{ id: "me", square: [5, 5] }, { id: "x", square: [6, 5] }], [], "me").join() === "x");
  check("squares of a creature", squaresOf([2, 3], 2).length === 4);
  /* the plan check, with a stand-in for the glue's areaOf */
  const people = [{ id: "tE1", label: "E1", square: [8, 5] }, { id: "tM2", label: "M2", square: [6, 5], ally: true }, { id: "tMe", label: "M1", square: [5, 5], ally: true }, { id: "tX", label: null, square: [9, 6] }];
  const areaOf = (sp, aimStep, from, target) => {
    const r = aimArea(sp.area, aimStep, from, target); if (!r.ok) return r;
    const covered = new Set(); for (let x = 0; x < 30; x++) for (let y = 0; y < 30; y++) { const cx = x + 0.5, cy = y + 0.5, o = r.aim.origin;
      if (r.aim.type === "burst" ? Math.hypot(cx - o[0], cy - o[1]) <= r.aim.size / 5 : r.aim.type === "cone" ? Math.hypot(cx - o[0], cy - o[1]) <= r.aim.size / 5 && Math.abs((((Math.atan2(cy - o[1], cx - o[0]) * 180 / Math.PI) - r.aim.rotation + 540) % 360) - 180) <= 45 : false) covered.add(`${x},${y}`); }
    const ids = caughtBy(r.aim, covered, people.map(p => ({ id: p.id, square: p.id === "tMe" ? from.square : p.square, size: 1 })), [], "tMe");
    const lab = new Map(people.map(p => [p.id, p])), allies = ids.filter(i => lab.get(i)?.ally).map(i => lab.get(i).label);
    return { ok: true, aim: r.aim, ids, allies, self: "M1", known: ids.filter(i => lab.get(i)?.label && !lab.get(i).ally).map(i => lab.get(i).label) };
  };
  const BF = { id: "breathe-fire", name: "Breathe Fire", ranks: [{ rank: 1, pool: "i", left: 1 }], minActions: 2, maxActions: 2, range: null, targets: 0, area: { type: "cone", size: 15 }, save: { stat: "reflex", basic: true }, damaging: true, traits: ["fire"] };
  const FB = { id: "fireball", name: "Fireball", ranks: [{ rank: 3, pool: "s", left: 2 }], minActions: 2, maxActions: 2, range: 500, targets: 0, area: { type: "burst", size: 20 }, save: { stat: "reflex", basic: true }, damaging: true, traits: ["fire"], lasting: false };
  const GR = { id: "grease", name: "Grease", ranks: [{ rank: 1, pool: "g", left: 1 }], minActions: 2, maxActions: 2, range: 30, targets: 0, area: { type: "burst", size: 10 }, save: null, damaging: false, traits: [], lasting: true };
  const actx = { actions: 3, strikes: [], abilities: [], spells: [BF, FB, GR], saveRows: true, me: { square: [5, 5], size: 1 }, targets: { E1: { name: "E1", square: [8, 5], size: 1, flat: 0 } }, allies: { M1: { name: "M1", square: [5, 5], ally: true }, M2: { name: "M2", square: [6, 5], ally: true } }, areaOf };
  let q = checkPlan({ steps: [{ do: "spell", item: "breathe-fire", toward: [8, 5] }] }, actx);
  check("a cone that would catch an ally is turned down, naming it", !q.ok && /would also catch M2/.test(q.reason) && /"deliberate": true/.test(q.reason), JSON.stringify(q));
  q = checkPlan({ steps: [{ do: "spell", item: "breathe-fire", toward: [8, 5], deliberate: true }] }, actx);
  check("deliberate: it runs for real, and the GM's card shows the ally", q.ok && q.steps[0].mode === "area" && q.steps[0].area.deliberate && q.steps[0].area.hits.includes("tM2") && q.steps[0].save === "reflex" && q.steps[0].basic, JSON.stringify(q));
  q = checkPlan({ steps: [{ do: "spell", item: "breathe-fire", toward: [5, 0] }] }, actx);
  check("a cone away from its allies", q.ok && q.steps[0].mode === "area" && q.steps[0].area.aim.rotation === -90 && !q.steps[0].area.catches.length, JSON.stringify(q));
  q = checkPlan({ steps: [{ do: "spell", item: "fireball", at: [6, 5] }] }, actx);
  check("a burst on itself names itself", !q.ok && /itself/.test(q.reason) && /M2/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "spell", item: "fireball", at: [11, 5] }] }, actx);
  check("a burst catching an enemy and one it can't perceive", q.ok && q.steps[0].area.catches.join() === "E1" && q.steps[0].area.hits.includes("tX") && /catching E1/.test(describeStep(q.steps[0])) && !/tX/.test(describeStep(q.steps[0])), JSON.stringify(q));
  check("a burst's corner must be in range", /beyond Grease's range \(30 ft\)/.test(checkPlan({ steps: [{ do: "spell", item: "grease", at: [20, 20] }] }, actx).reason ?? ""));
  q = checkPlan({ steps: [{ do: "spell", item: "grease", at: [8, 9] }] }, actx);
  check("a non-damaging area is placed and goes to the card, and stays", q.ok && q.steps[0].mode === "card" && q.steps[0].lasting && q.steps[0].area.aim && /The area is placed/.test(describeStep(q.steps[0])), JSON.stringify(q));
  check("an aim it can't use", /Breathe Fire: a cone is aimed with "toward"/.test(checkPlan({ steps: [{ do: "spell", item: "breathe-fire", at: [7, 7] }] }, actx).reason ?? ""));
  check("without Toolbelt's rows a damaging area is the GM's", checkPlan({ steps: [{ do: "spell", item: "breathe-fire", toward: [5, 0] }] }, { ...actx, saveRows: false }).steps?.[0].mode === "card");
  q = checkPlan({ steps: [{ do: "stride", to: [5, 9] }, { do: "spell", item: "breathe-fire", toward: [8, 9] }] }, { ...actx, speed: 25, route: (f, t) => ({ ok: true, route: [f, t], cost: 20 }) });
  check("an area after a Stride is aimed from the new square", q.ok && q.steps[1].area.aim.origin.join() === "6,9.5", JSON.stringify(q.steps?.[1]?.area));
  check("an aimed step reads where it goes", /toward square 5, 0/.test(describeStep(checkPlan({ steps: [{ do: "spell", item: "breathe-fire", toward: [5, 0] }] }, actx).steps[0])) && aimText({ aim: { type: "burst", corner: [1, 2] } }) === " bursting from the corner [1, 2]" && aimText({ aim: { type: "emanation" } }) === " around itself");
  /* where an area step stands */
  const R = { castStarted: true, cast: {}, placed: {}, rows: ["a", "b"] };
  check("area stages: cast, place, saves", nextArea({}) === "cast" && nextArea({ castStarted: true }) === "ask" && nextArea({ castStarted: true, cast: {} }) === "place" && nextArea(R) === "save" && nextArea({ ...R, saves: { a: 1 } }) === "save");
  check("area damage once, then applied to each by degree", nextArea({ ...R, saves: { a: 1, b: 3 } }, { apply: true }) === "damage" && nextArea({ ...R, saves: { a: 1, b: 3 }, damageStarted: true }, { apply: true }) === "ask"
    && nextArea({ ...R, saves: { a: 1, b: 0 }, damageStarted: true, damage: {} }, { apply: true }) === "apply" && nextArea({ ...R, saves: { a: 1, b: 0 }, damageStarted: true, damage: {}, applying: { a: true } }, { apply: true }) === "ask"
    && nextArea({ ...R, saves: { a: 1, b: 0 }, damageStarted: true, damage: {}, applying: { a: true }, applied: { a: true } }, { apply: true }) === "apply"
    && nextArea({ ...R, saves: { a: 1, b: 0 }, damageStarted: true, damage: {}, applying: { a: true, b: true }, applied: { a: true, b: true } }, { apply: true }) === "remove"
    && nextArea({ ...R, saves: { a: 1, b: 0 }, damageStarted: true, damage: {}, applying: { a: true, b: true }, applied: { a: true, b: true }, removed: true }, { apply: true }) === "next");
  check("everyone saved critically: no damage, the area goes", nextArea({ ...R, saves: { a: 3, b: 3 } }, { apply: true }) === "remove" && nextArea({ ...R, saves: { a: 3, b: 3 } }, { apply: true, lasting: true }) === "next");
  check("damage off: rolled, not applied", nextArea({ ...R, saves: { a: 1, b: 2 }, damageStarted: true, damage: {} }, { apply: false }) === "remove");
  check("card areas and no rows are the GM's", nextArea({ castStarted: true, cast: {}, placed: {} }, { mode: "card" }) === "gm" && nextArea({ ...R, noRows: true }) === "gm");
  check("no one caught", nextArea({ castStarted: true, cast: {}, placed: {}, rows: [] }) === "remove");
  check("who it hurts", JSON.stringify(areaHurt({ rows: ["a", "b", "c"], saves: { a: 0, b: 2, c: 3 } })) === '{"a":2,"b":0.5}');
  check("area results for the thinker", doneStep({ do: "spell", item: "x", mode: "area" }, { cast: {}, results: "E1 failure" }).result === "saves: E1 failure" && doneStep({ do: "spell", item: "x", mode: "area" }, { cast: {}, results: "" }).result === "cast; no one it knows of was in the area" && doneStep({ do: "spell", item: "x", mode: "area" }, { cast: {} }).result === "waiting for saves");
  check("list words", listWords([]) === "" && listWords(["a"]) === "a" && listWords(["a", "b", "c"]) === "a, b and c");
  /* the plan as it arrives */
  check("cleanPlan keeps an area's aim", (p => p.ok && p.plan.steps[0].at.join() === "3,4" && p.plan.steps[0].toward.join() === "1,1" && p.plan.steps[0].deliberate === true)(cleanPlan({ steps: [{ do: "spell", item: "x", at: [3, 4], toward: [1, 1], deliberate: true }] }))
    && !cleanPlan({ steps: [{ do: "spell", item: "x", at: [3] }] }).ok && !cleanPlan({ steps: [{ do: "spell", item: "x", deliberate: "yes" }] }).ok && !("deliberate" in cleanPlan({ steps: [{ do: "spell", item: "x", deliberate: false }] }).plan.steps[0]));
  /* review fixes */
  const cone = aimArea({ type: "cone", size: 15 }, { toward: [10, 5] }, me).aim, wallAtEdge = [[[6, 4], [6, 7]]];
  check("a cone traces line of effect from the caster's centre, so a wall it stands against stops it", cone.from.join() === "5.5,5.5" && caughtBy(cone, new Set(["6,5", "7,5"]), [{ id: "x", square: [7, 5] }], wallAtEdge).length === 0 && caughtBy(cone, new Set(["6,5", "7,5"]), [{ id: "x", square: [7, 5] }], []).join() === "x");
  const b2 = aimArea({ type: "burst", size: 10 }, { at: [8, 5] }, me).aim;
  check("a burst's corner on a wall belongs to the caster's side", b2.from[0] < 8 && caughtBy(b2, new Set(["7,5", "8,5"]), [{ id: "near", square: [7, 5] }, { id: "far", square: [8, 5] }], [[[8, 3], [8, 8]]]).join() === "near");
  check("a burst behind a solid wall can't start there", !burstReachable(aimArea({ type: "burst", size: 10 }, { at: [10, 5] }, me).aim, [[[8, 3], [8, 8]]]) && burstReachable(b2, [[[8, 3], [8, 8]]]) && burstReachable(cone, wallAtEdge));
  const NR = { id: "aura", name: "Aura", ranks: [{ rank: 1, pool: null, left: null }], minActions: 1, maxActions: 1, range: null, targets: 0, area: { type: "burst", size: 10 }, save: { stat: "will", basic: true }, damaging: true, traits: [] };
  const TO = { ...NR, id: "touchburst", name: "Touch Burst", touch: true };
  check("a burst with no range starts at a corner of its own space", checkPlan({ steps: [{ do: "spell", item: "aura", at: [6, 6], deliberate: true }] }, { ...actx, spells: [NR] }).ok && /no range, so its burst starts at a corner of the monster's own space/.test(checkPlan({ steps: [{ do: "spell", item: "aura", at: [9, 9] }] }, { ...actx, spells: [NR] }).reason ?? ""));
  check("a touch burst within reach", /beyond Touch Burst's range \(5 ft\)/.test(checkPlan({ steps: [{ do: "spell", item: "touchburst", at: [12, 12] }] }, { ...actx, spells: [TO] }).reason ?? ""));
  const st = checkPlan({ steps: [{ do: "spell", item: "fireball", at: [11, 5] }] }, actx).steps;
  check("the thinker never gets an area's hits", st[0].area.hits.length && !("hits" in forThinker(st)[0].area) && forThinker(st)[0].area.catches.join() === "E1" && st[0].area.hits.length > 0 && forThinker([{ do: "strike" }])[0].do === "strike");
  check("nobody caught reads as finished", doneStep({ do: "spell", item: "x", mode: "area" }, { cast: {}, rows: [] }).result === "cast; no one it knows of was in the area");
  check("the prompt explains aiming", /"toward": \[x, y\]/.test(hello(1).prompt) && /"deliberate": true/.test(hello(1).prompt));
}

/* ---- Hide, Sneak, Seek (2026-11-07) ---- */
{
  check("stealth costs", COSTS.hide === 1 && COSTS.sneak === 1 && COSTS.seek === 1);
  check("sneak speed", sneakSpeed(25) === 10 && sneakSpeed(30) === 15 && sneakSpeed(35) === 15 && sneakSpeed(40) === 20 && sneakSpeed(5) === 0 && sneakSpeed(null) === 0);
  const light = l => () => l, sroute2 = (f, t) => ({ ok: true, route: [f, t], cost: 5 * Math.max(Math.abs(t[0] - f[0]), Math.abs(t[1] - f[1])) });
  const hc = { actions: 3, strikes: [{ id: "jaws", name: "Jaws", reach: 5 }], targets: { E1: { name: "E1", square: [6, 5], size: 1 } }, me: { square: [0, 5], size: 1 }, speed: 25, cantMove: null, route: sroute2, lightAt: light("bright"), coverFrom: {}, nearCover: () => false };
  const hide = { do: "hide" }, why = p => p.ok ? p.steps.find(x => x.do === "hide")?.why : p.reason;
  check("hide refused in the open", /Hide needs cover or concealment/.test(why(checkPlan({ steps: [hide] }, hc))));
  check("hide with standard cover", why(checkPlan({ steps: [hide] }, { ...hc, coverFrom: { E1: "standard" } })) === "cover" && checkPlan({ steps: [hide] }, { ...hc, coverFrom: { E1: "standard" } }).steps[0].from.join() === "E1");
  check("hide not with lesser cover", /Hide needs/.test(why(checkPlan({ steps: [hide] }, { ...hc, coverFrom: { E1: "lesser" } }))));
  check("hide concealed", why(checkPlan({ steps: [hide] }, { ...hc, concealed: true })) === "concealed");
  check("hide in dim light", why(checkPlan({ steps: [hide] }, { ...hc, lightAt: light("dim") })) === "dim" && why(checkPlan({ steps: [hide] }, { ...hc, lightAt: light("dark") })) === "dark");
  check("hide after taking cover", why(checkPlan({ steps: [{ do: "take-cover" }, hide] }, { ...hc, prone: true })) === "taking-cover");
  check("hide after a move: cover not read", /after a move in the same plan/.test(why(checkPlan({ steps: [{ do: "stride", to: [2, 5] }, hide] }, { ...hc, coverFrom: { E1: "standard" } }))));
  check("hide after a move by a trunk", why(checkPlan({ steps: [{ do: "stride", to: [2, 5] }, hide] }, { ...hc, nearCover: sq => sq[0] === 2 })) === "near");
  check("hide after a move in shadow", why(checkPlan({ steps: [{ do: "stride", to: [2, 5] }, hide] }, { ...hc, lightAt: sq => sq[0] === 2 ? "dim" : "bright" })) === "dim");
  check("hide needs actions", /no actions left/.test(checkPlan({ steps: [hide, hide, hide, hide] }, { ...hc, concealed: true }).reason));
  check("hide when paralyzed", /paralyzed/.test(checkPlan({ steps: [hide] }, { ...hc, concealed: true, cantAct: "it is paralyzed and can't act." }).reason));
  /* Seek */
  const sk = (o, c = hc) => checkPlan({ steps: [{ do: "seek", ...o }] }, c);
  check("seek needs an aim", /needs either "at"/.test(sk({}).reason) && /needs either "at"/.test(sk({ at: [1, 1], toward: [2, 2] }).reason));
  check("seek aim is two numbers", /two whole numbers/.test(sk({ at: [1.5, 2] }).reason) && /two whole numbers/.test(sk({ toward: "E1" }).reason));
  { const p = sk({ at: [7, 6] }); check("seek burst within 30 ft", p.ok && p.steps[0].aim.type === "burst" && p.steps[0].aim.size === SEEK.burst && p.steps[0].aim.corner.join() === "7,6", JSON.stringify(p)); }
  check("seek burst too far", /is 35 ft away, and a Seek's 15-foot burst goes within 30 ft/.test(sk({ at: [8, 5] }).reason), sk({ at: [8, 5] }).reason);
  { const p = sk({ toward: [6, 5] }); check("seek cone", p.ok && p.steps[0].aim.type === "cone" && p.steps[0].aim.size === 30 && p.steps[0].aim.toward.join() === "6,5"); }
  check("seek cone not at itself", /outside its own space/.test(sk({ toward: [0, 5] }).reason) && /outside its own space/.test(sk({ toward: [1, 6] }, { ...hc, me: { square: [0, 5], size: 2 } }).reason));
  check("seek must be last", /has to be the plan's last step/.test(checkPlan({ steps: [{ do: "seek", toward: [6, 5] }, { do: "strike", item: "jaws", target: "E1" }] }, hc).reason));
  check("seek after a stride, measured from there", checkPlan({ steps: [{ do: "stride", to: [5, 5] }, { do: "seek", at: [12, 6] }] }, hc).ok && !checkPlan({ steps: [{ do: "seek", at: [12, 6] }] }, hc).ok);
  /* Sneak */
  check("sneak half speed", checkPlan({ steps: [{ do: "sneak", to: [2, 5] }] }, hc).ok && /a Sneak moves at most half its Speed \(10 ft\)/.test(checkPlan({ steps: [{ do: "sneak", to: [3, 5] }] }, hc).reason));
  check("sneak prone", /it is prone, so it has to Stand first/.test(checkPlan({ steps: [{ do: "sneak", to: [1, 5] }] }, { ...hc, prone: true }).reason));
  check("sneak grabbed", /grabbed/.test(checkPlan({ steps: [{ do: "sneak", to: [1, 5] }] }, { ...hc, cantMove: "it is grabbed, so it can't use move actions." }).reason));
  check("sneak too slow", /half of 5 ft is less than a square/.test(checkPlan({ steps: [{ do: "sneak", to: [1, 5] }] }, { ...hc, speed: 5 }).reason));
  { const p = checkPlan({ steps: [{ do: "sneak", to: [2, 5] }] }, hc); check("sneak resolved as a move", p.ok && isMove(p.steps[0]) && p.steps[0].cost === 10 && p.steps[0].from.join() === "0,5"); }
  check("sneak counts its kind for the route", (() => { let k = null; checkPlan({ steps: [{ do: "sneak", to: [1, 5] }] }, { ...hc, route: (f, t, b, o) => { k = o.kind; return sroute2(f, t); } }); return k === "sneak"; })());
  check("sneak then hide then strike", checkPlan({ steps: [{ do: "sneak", to: [2, 5] }, { do: "hide" }, { do: "strike", item: "jaws", target: "E1" }] }, { ...hc, lightAt: light("dim"), targets: { E1: { name: "E1", square: [3, 5], size: 1 } } }).ok);
  /* words: what was done, never whether a secret roll worked */
  check("hide words", /Hides \(a secret Stealth check/.test(describeStep({ do: "hide", why: "cover" })));
  check("seek words", /Seeks in a 15-foot burst from the corner \[7, 6\]/.test(describeStep({ do: "seek", aim: { type: "burst", corner: [7, 6], size: 15 } })) && /30-foot cone toward square 6, 5/.test(describeStep({ do: "seek", aim: { type: "cone", toward: [6, 5], size: 30 } })));
  check("sneak words", /^Sneaks 10 ft .*to square 2, 5 \(a secret Stealth check/.test(describeStep({ do: "sneak", from: [0, 5], to: [2, 5], cost: 10 })));
  const dh = doneStep({ do: "hide" }, { applied: "applied" }), dn = doneStep({ do: "hide" }, { applied: "none" }), ds = doneStep({ do: "sneak", to: [2, 5] }, { moved: { to: [2, 5] }, applied: "applied" });
  check("done hide is secret", dh.result === dn.result && /secret/.test(dh.result) && !/hidden from|nothing|none/.test(dh.result));
  check("done sneak", ds.result === "arrived (whether it stayed unseen is secret)" && doneStep({ do: "sneak", to: [2, 5] }, { moved: { to: [1, 5] } }).result === "stopped at [1, 5]");
  check("done seek", /what it perceives now/.test(doneStep({ do: "seek", aim: { type: "cone" } }, { applied: "none" }).result) && /GM/.test(doneStep({ do: "seek" }, { gm: true }).result));
  check("sought change", describeChange({ who: "me", what: "sought" }) === "It finished Seeking: what it perceives now shows what it found.");
  check("sneak ends take cover", endsCover([{ do: "take-cover" }, { do: "sneak", from: [1, 1], to: [2, 1] }], { 1: { moved: { to: [2, 1] } } }, 2));
  check("spent by stealth", spentBy([{ do: "hide" }, { do: "sneak" }, { do: "seek" }]).actions === 3 && spentBy([{ do: "hide" }]).attacks === 0);
  /* the record */
  const walk = (kind, recs) => recs.map(r => nextStealth(r, kind)).join(",");
  check("hide stages", walk("hide", [{}, { rollStarted: true }, { rollStarted: true, card: { message: "m" } }, { rollStarted: true, card: {}, applyStarted: true }, { rollStarted: true, card: {}, applyStarted: true, applied: "none" }]) === "roll,ask,apply,check,next");
  check("seek stages", walk("seek", [{ rollStarted: true, card: {} }, { rollStarted: true, card: {}, applyStarted: true, applied: "applied" }]) === "apply,next");
  check("sneak stages", walk("sneak", [{ rollStarted: true, card: {} }, { rollStarted: true, card: {}, startStarted: true }, { rollStarted: true, card: {}, startStarted: true, startDone: true }, { rollStarted: true, card: {}, startStarted: true, startDone: true, started: true }, { rollStarted: true, card: {}, startDone: true, startStarted: true, moved: { to: [1, 1] } }]) === "start,check-start,move,move,apply");
  check("stealth to the GM", nextStealth({ rollStarted: true, card: {}, gm: true }, "sneak") === "gm" && nextStealth({ rollStarted: true, card: {}, gm: true, applyStarted: true }, "hide") === "gm");
  /* coming out of hiding (Rhea, 2026-11-07, A) */
  check("reveal before", ["stride", "crawl", "stand", "drop-prone", "take-cover", "seek"].every(d => revealsBefore({ do: d })) && revealsBefore({ do: "spell", mode: "card" }) && revealsBefore({ do: "ability", mode: "card" }));
  check("keeps hidden", ["hide", "sneak", "step", "none"].every(d => !revealsBefore({ do: d }) && !revealsAfter({ do: d })));
  check("reveal after attacks", revealsAfter({ do: "strike" }) && revealsAfter({ do: "spell", attack: true }) && revealsAfter({ do: "ability", attack: true }) && !revealsBefore({ do: "strike" }) && !revealsBefore({ do: "spell", attack: true }) && isAttack({ do: "ability", mode: "check", attack: true }));
  /* the prompt */
  const pt = promptText({ canDo: Object.keys(COSTS), stepKinds: STEP_KINDS });
  check("prompt teaches stealth", /"do": "hide"/.test(pt) && /"do": "sneak"/.test(pt) && /"do": "seek", "at"/.test(pt) && /Hiding ends/.test(pt) && /never told whether it worked/.test(pt) && !/\$\{/.test(pt));
  { const f = fs.readFileSync(path.resolve(HERE, "../../scripts/fight.mjs"), "utf8"); check("a Sneak reaches runStealth before the move dispatch", f.indexOf("step.do in STEALTH_WORD) work") > 0 && f.indexOf("step.do in STEALTH_WORD) work") < f.indexOf("isMove(step)) work")); }
  check("can do stealth", ["hide", "sneak", "seek"].every(k => Object.keys(COSTS).includes(k)));
}

/* ---- 0.9.0: ammunition, stalls, Down, thick trunks, off-grid areas ---- */
{
  const bctx = { actions: 3, strikes: [{ id: "bow", name: "Shortbow", reach: 5, ranged: true, maxRange: 300, shotsLeft: 2, ammo: "Arrows" }], targets: { E1: { name: "Hero", distance: 30 } } };
  const shot = n => ({ steps: Array.from({ length: n }, () => ({ do: "strike", item: "bow", target: "E1" })) });
  check("two shots with two left", checkPlan(shot(2), bctx).ok);
  const r3 = checkPlan(shot(3), bctx); check("third shot refused", !r3.ok && /Step 3: it has only 2 shots left with Shortbow \(Arrows\)/.test(r3.reason), r3.reason);
  const r0 = checkPlan(shot(1), { ...bctx, strikes: [{ ...bctx.strikes[0], shotsLeft: 0 }] }); check("no shots left", !r0.ok && /no shots left/.test(r0.reason), r0.reason);
  check("uncounted shots pass", checkPlan(shot(3), { ...bctx, strikes: [{ ...bctx.strikes[0], shotsLeft: null }] }).ok);
  check("noShot words", /couldn't shoot its Shortbow \(no ammunition it can use\); the action isn't spent/.test(describeChange({ who: "me", what: "noShot", item: "Shortbow", why: "no ammunition it can use" })));
  const S = 1000000;
  check("no stall before 60 s", stallOf({ state: "running", since: S }, { now: S + 59000 }) === null);
  const st = stallOf({ state: "running", since: S }, { now: S + 61000 }); check("running stalls at 60 s", st?.kind === "machine" && st.since === S);
  check("requested stalls at 60 s", stallOf({ state: "requested", since: S, packet: {} }, { now: S + 60000 })?.kind === "machine");
  check("saves wait 3 min", stallOf({ state: "saves", since: S }, { now: S + 120000 }) === null && stallOf({ state: "saves", since: S }, { now: S + STALL_MS.person })?.kind === "person");
  check("stopped is a person wait", stallOf({ state: "stopped", since: S }, { now: S + 200000 })?.kind === "person");
  check("ready without Auto never stalls", stallOf({ state: "ready", since: S }, { now: S + 9e6 }) === null);
  check("ready with Auto is a person wait", stallOf({ state: "ready", since: S }, { now: S + 200000, auto: true })?.kind === "person");
  check("held, done, manual never stall", ["held", "done", "manual"].every(x => stallOf({ state: x, since: S }, { now: S + 9e6, auto: true }) === null));
  check("given up never stalls", stallOf({ state: "requested", since: S, gaveUp: true }, { now: S + 9e6 }) === null);
  check("no since, no stall", stallOf({ state: "running" }, { now: S }) === null && stallOf({ state: "running", since: S + 5 }, { now: S }) === null);
  check("stall words", stallWords({ state: "saves", waited: 185000 }) === "Stalled: waiting for a save, for 3 minutes." && stallWords({ state: "running", waited: 61000 }) === "Stalled: an action has been running, for 1 minute.");
  const sreq = { state: "running", since: S, stall: { since: S, kind: "machine", state: "running", waited: 61000 }, packet: { you: { label: "M1" } }, round: 2, pos: 1, steps: [{}, {}], note: "x" };
  check("stall event live while stuck", live({ kind: "stall", since: S }, sreq));
  check("stall event gone once it moves", !live({ kind: "stall", since: S }, { ...sreq, since: S + 5 }) && !live({ kind: "stall", since: S }, { ...sreq, state: "done" }) && !stallLive({ since: S }, { ...sreq, stall: null }));
  const so = eventOut({ seq: 9, kind: "stall", combatId: "c", requestId: "r", since: S }, sreq); check("stall event carries no packet", so.kind === "stall" && !("packet" in so) && so.step === 2 && so.steps === 2 && so.stall.waitedSeconds === 61 && /Stalled/.test(so.stall.words));
  const words = { dead: "Dead", full: "Unhurt", entries: [{ marker: 50, label: "Hurt" }, { marker: 1, label: "Bad" }] };
  check("0 HP and dying is Down", healthWord({ value: 0, max: 10 }, words, { dead: false }) === "Down" && healthWord({ value: 0, max: 10 }, words) === "Dead" && healthWord({ value: 10, max: 10 }, words, { dead: false }) === "Unhurt");
  const gm = { cols: 3, rows: 1, idx: (x, y) => y * 3 + x, blocked: [1, 1, 0], costs: [0, 0, 0], cover: [0, 0, 0] };
  check("thick trunk is T, thin is #", groundAround(gm, [1, 0], 2, 0.3, (x, y) => x === 0).rows[0] === "T#." && groundAround(gm, [1, 0], 2).rows[0] === "##." && /T blocked/.test(groundAround(gm, [1, 0], 2).key));
  const cov = new Set(["5,5"]), aim = { type: "burst", from: [4, 4] };
  check("off-grid tested where it is", caughtBy(aim, cov, [{ id: "a", square: [5, 5], size: 1, points: [[6.1, 6.1]] }], [], null, ([x, y]) => x < 6) .length === 0 && caughtBy(aim, cov, [{ id: "a", square: [7, 7], size: 1, points: [[5.5, 5.5]] }], [], null, ([x, y]) => x < 6).length === 1);
  check("on-grid unchanged", caughtBy(aim, cov, [{ id: "a", square: [5, 5], size: 1 }], [], null, () => false).length === 1);
  const pk = packetOf({ you: {}, others: [{ id: "x", label: "E1", state: "observed", square: [1, 1], offGrid: true }, { id: "y", label: "E2", state: "observed", square: [2, 2], offGrid: false }, { id: "z", label: "E3", state: "hidden", square: [3, 3], offGrid: true }] });
  check("packet says off grid", pk.perceived[0].offGrid === true && !("offGrid" in pk.perceived[1]) && !("offGrid" in pk.perceived[2]));
  check("no packet or no tries left waits on the GM", stallOf({ state: "requested", since: 1, tries: 2, packet: {} }, { now: 200000 })?.state === "gm" && stallOf({ state: "requested", since: 1 }, { now: 120000 }) === null && /play the turn/.test(stallWords({ state: "gm", waited: 181000 })));
  check("long Auto pause isn't a stall", stallOf({ state: "running", since: 1 }, { now: 70001, machineMs: 90000 }) === null);
  const leak = eventOut({ seq: 1, kind: "stall", since: 1 }, { state: "running", since: 1, stall: { since: 1, state: "running", waited: 61000 }, note: "Valeros is at 0 HP", packet: { you: { label: "M1" } } });
  check("stall event carries no note", !JSON.stringify(leak).includes("Valeros"));
  check("shots from one stack counted together", !checkPlan({ steps: [{ do: "strike", item: "a", target: "E1" }, { do: "strike", item: "b", target: "E1" }] }, { actions: 3, strikes: [{ id: "a", name: "A", ranged: true, shotsLeft: 1, stack: "s1" }, { id: "b", name: "B", ranged: true, shotsLeft: 1, stack: "s1" }], targets: { E1: { name: "Hero", distance: 30 } } }).ok);
  check("spent noShot words", /action is spent/.test(describeChange({ who: "me", what: "noShot", item: "Bow", spent: true })));
  const pr = hello(1).prompt; check("prompt explains the new parts", /shotsLeft/.test(pr) && /"Down"/.test(pr) && /offGrid/.test(pr) && /T marks/.test(pr) && /"stall"/.test(pr));
}

/* ---------- the history window (Rhea, 2026-11-08) ---------- */
{
  const w = cleanPlan({ steps: [{ do: "strike", item: "jaws", target: "E1", why: "bite the\u0007 wizard" }, { do: "none", why: "" }] });
  check("plan keeps each step's why", w.ok && w.plan.steps[0].why === "bite the wizard" && !("why" in w.plan.steps[1]));
  check("prompt asks for a why per step", /"why"/.test(promptText({ canDo: ["strike"], stepKinds: ["strike"] })));
  const labels = { tHero: "E1", tWolf2: "M2" }, names = { tHero: "Valeros", tWolf: "Wolf", tWolf2: "Pup", tGob: "Goblin" };
  const look = { name: t => names[t], card: id => ({ a1: { total: 19, dc: 18 }, d1: { total: 9, label: "piercing" }, a2: { total: 7, dc: 18 } })[id] ?? null, save: () => ({ total: 12, dc: 17 }) };
  const strike = { do: "strike", item: "jaws", itemName: "Jaws", target: "E1", targetName: "E1", variant: 0, flat: 0 };
  const r1 = stepResult(strike, { started: true, attack: { message: "a1", degree: 2 }, damageStarted: true, damage: { message: "d1" }, applying: true, applied: true, hp: [18, 9] }, look, { nameOf: l => l === "E1" ? "Valeros" : null, named: x => x, tokenOf: () => "tHero" });
  check("strike line: total vs AC, degree, damage, HP", /19 vs AC 18: hit/.test(r1.text) && /damage 9 piercing/.test(r1.text) && /Valeros 18 → 9 HP/.test(r1.text) && r1.cards.join() === "a1,d1");
  check("strike that drops: Down", /\(Down\)/.test(stepResult(strike, { attack: { message: "a1", degree: 3 }, damage: { message: "d1" }, applied: true, hp: [5, 0] }, look).text));
  check("flat check failed", /flat check 3 vs DC 11: failed/.test(stepResult({ ...strike, flat: 11 }, { flatStarted: true, flat: { dc: 11, total: 3, ok: false } }, look).text));
  check("card gone: still says the degree", /miss/.test(stepResult(strike, { attack: { message: "gone", degree: 1 } }, {}).text));
  check("stride stopped short", /stopped at 4, 5 \(10 ft charged\), short of 6, 5/.test(stepResult({ do: "stride", to: [6, 5] }, { started: true, moved: { to: [4, 5], cost: 10 } }, look).text));
  check("area saves by creature with HP", /saves: Valeros 12 vs DC 17 success, Goblin 12 vs DC 17 critical failure/.test(stepResult({ do: "spell", mode: "area", itemName: "Fireball" }, { cast: { message: "c" }, saves: { tHero: 2, tGob: 0 }, damage: { message: "d1" }, applied: { tHero: true, tGob: true }, hp: { tHero: [20, 16], tGob: [6, 0] } }, look).text));
  const t = { labels, requests: {
    a: { round: 1, combatantId: "cWolf", tokenId: "tWolf", at: 1, since: 5, state: "done", replanned: true, pos: 1, by: { by: "chat", model: "sonnet" }, plan: { reason: "Bite E1 twice", steps: [{ do: "strike", why: "softest target" }, { do: "strike", why: "again" }] },
      steps: [strike, { ...strike, variant: 1 }], log: { 0: { started: true, attack: { message: "a2", degree: 1 } } }, presses: { 10: { do: "Do it", user: "Gamemaster", pos: 0 } },
      refused: { 1: { reason: "E1 is out of reach.", plan: { reason: "x", steps: [{ do: "strike", target: "E1" }] } } } },
    b: { round: 1, combatantId: "cWolf", tokenId: "tWolf", at: 2, state: "ready", pos: 0, parent: "a", why: [{ who: "E1", what: "down" }], plan: { reason: "Turn on M2's foe", steps: [{ do: "none" }] }, steps: [{ do: "none" }], log: {} } } };
  const order = [{ id: "cHero", name: "Valeros", npc: false }, { id: "cWolf", name: "Wolf", npc: true }, { id: "cGob", name: "Goblin", npc: true }];
  const rds = historyOf(t, { round: 2, turn: 1, current: "cWolf", order }, names, look);
  check("history: rounds and GM-played monsters", rds.length === 1 && rds[0].turns.map(x => x.name).join() === "Wolf,Goblin" && rds[0].turns[0].angel && !rds[0].turns[1].angel);
  { const td = { labels, requests: { d: { round: 1, combatantId: "cWolf", tokenId: "tWolf", at: 1, since: 5, state: "done", delayed: true, turn: 0, pos: 1, steps: [{ do: "delay", after: "E1" }], log: { 0: { ended: true, moved: true } }, plan: { reason: "wait", steps: [{ do: "delay" }] } },
      e: { round: 1, combatantId: "cWolf", tokenId: "tWolf", at: 2, since: 9, state: "done", afterDelay: true, turn: 1, pos: 1, steps: [strike], log: { 0: { started: true, attack: { message: "a2", degree: 2 } } }, plan: { reason: "now", steps: [{ do: "strike" }] } } } };
    const h = historyOf(td, { round: 1, turn: 2, current: "cGob", order: [{ id: "cHero", name: "Valeros", npc: false }, { id: "cWolf", name: "Wolf", npc: true }, { id: "cGob", name: "Goblin", npc: true }] }, names, look);
    check("history: a delayed turn and the turn it came back for are two turns, in order", h[0]?.turns.map(x => x.name).join("|") === "Wolf|Wolf (back after delaying)", JSON.stringify(h[0]?.turns.map(x => x.name))); }
  check("history: a monster the GM played this round shows once passed", historyOf(t, { round: 2, turn: 2, current: "cGob", order }, names, look)[1]?.turns.map(x => x.name).join() === "Wolf");
  check("history: current round only up to the turn", (rds[1]?.turns ?? []).length === 0);
  const wolf = rds[0].turns[0];
  check("history: a re-plan is a second part, oldest first", wolf.parts.length === 2 && wolf.parts[0].reason === "Bite Valeros twice" && /Valeros is down/.test(wolf.parts[1].asked));
  check("history: per-step why and press in order", wolf.parts[0].lines.map(l => l.kind).join() === "refused,press,step,end" && wolf.parts[0].lines[2].why === "softest target" && /Gamemaster pressed Do it/.test(wolf.parts[0].lines[1].text));
  check("history: refused plan kept", /out of reach/.test(wolf.parts[0].lines[0].text) && /Valeros/.test(wolf.parts[0].lines[0].text));
  check("history: names, not labels, for the GM", !/\bE1\b/.test(JSON.stringify(wolf)) && /Pup/.test(wolf.parts[1].reason));
  const html = historyHTML(rds, esc, { open: () => true });
  check("history HTML: folds, links, escapes", /<details[^>]*open/.test(html) && /data-message="a2"/.test(html) && /played by the GM/.test(html));
  { const t2 = { labels: { t: "M1" }, requests: { a: { round: 1, combatantId: "c", tokenId: "t", state: "done", pos: 1, plan: { reason: "run", steps: [{ do: "flee", to: [0, 1], why: "hurt" }] }, steps: [{ do: "flee", from: [3, 3], to: [0, 1], cost: 20, sides: ["west"] }], log: { 0: { moved: { to: [0, 1], cost: 20 } } }, escaped: { name: "Wolf", xp: 30, at: 5 }, note: "Wolf got away (30 XP not earned)." },
      b: { round: 2, combatantId: "d", tokenId: "u", state: "fled", pos: 1, plan: { steps: [{ do: "flee", to: [0, 1] }] }, steps: [{ do: "flee", from: [3, 3], to: [0, 1], cost: 20, sides: ["west"] }], log: { 0: { moved: { to: [0, 1], cost: 20 } } } } },
      escaped: { a: { tokenId: "t", name: "Wolf", xp: 30, round: 1, returned: { round: 2, at: 9 } } } };
    const rd = historyOf(t2, { round: 2, turn: 0, current: "d", order: [{ id: "c", name: "Wolf", npc: true }, { id: "d", name: "Goblin", npc: true }] }, { t: "Wolf", u: "Goblin" });
    const l1 = rd[0].turns[0].parts[0].lines, l2 = rd[1].turns.find(x => x.combatantId === "d").parts[0].lines;
    check("history: escape line, once", l1.filter(l => /Escaped: Wolf got away \(30 XP not earned\)/.test(l.text)).length === 1 && !l1.some(l => /got away\./.test(l.text)));
    check("history: at the edge line", l2.some(l => /At the map's edge/.test(l.text)));
    const rd2 = historyOf({ ...t2, requests: { ...t2.requests, b: { ...t2.requests.b, state: "done", extended: "west", note: "x" } } }, { round: 2, turn: 0, current: "d", order: [{ id: "c", name: "Wolf", npc: true }, { id: "d", name: "Goblin", npc: true }] }, { t: "Wolf", u: "Goblin" });
    check("history: extended line and the note", rd2[1].turns.find(x => x.combatantId === "d").parts[0].lines.some(l => /extended the map to the west/.test(l.text)) && rd2[1].turns.find(x => x.combatantId === "d").parts[0].lines.some(l => l.text === "x"));
    check("history: a returned entry sorts after the turns", rd[1].turns.at(-1).returned === true);
    check("history: the escape note is the latest note", /got away/.test(latestNote({ a: { ...t2.requests.a, at: 1 } })?.note ?? ""));
    check("history: brought back line", rd[1].turns.some(x => x.returned && x.name === "Wolf") && /brought back into the fight/.test(historyHTML(rd, esc)) && /brought back/.test(journalHTML(rd, esc)));
  }
  check("history HTML escapes", !/<b>x<\/b>/.test(historyHTML(historyOf({ requests: { z: { round: 1, combatantId: "c", tokenId: "t", plan: { reason: "<b>x</b>", steps: [] }, steps: [] } } }, { round: 1, order: [] }, { t: "T" }), esc)));
  check("journal HTML: no links", !/data-message/.test(journalHTML(rds, esc, { title: "Fight" })) && /Round 1/.test(journalHTML(rds, esc, {})));
  check("history: a step done with no record isn't 'not reached'", /did nothing/.test(stepResult({ do: "none" }, {}, look, undefined, true).text) && /done/.test(stepResult({ do: "stand" }, {}, look, undefined, true).text));
  const waitAgain = historyOf({ requests: { w: { round: 1, combatantId: "c", tokenId: "t", state: "requested", tries: 1, plan: { reason: "bad plan", steps: [{ do: "none" }] }, refused: { 1: { reason: "no", plan: { reason: "bad plan", steps: [] } } } } } }, { round: 1, order: [] }, { t: "T" })[0].turns[0].parts[0];
  check("history: a refused plan isn't shown as the plan while it waits", !waitAgain.reason && waitAgain.waiting && /Turned down/.test(waitAgain.lines[0].text));
  const ended = historyOf({ requests: { e: { round: 1, combatantId: "c", tokenId: "t", state: "done", why: [{ who: "me", what: "actions", now: 0 }], steps: [], plan: { reason: "r", steps: [] } } } }, { round: 1, order: [] }, { t: "T" })[0].turns[0].parts[0];
  check("history: a turn ended (not asked again) says so", !ended.asked && /The turn ended/.test(ended.lines.at(-1).text));
  check("history: empty fight", /Nothing yet/.test(historyHTML([], esc)));
}
/* Fly (0.13.0): height by the rules, the route over deep water, refusals, words, done results, arrival by height, the packet's heights */
{
  check("fly: height up straight 10 costs 20", heightCost(0, 10) === 20);
  check("fly: up 10 across 2 costs 10 extra (two diagonal-up squares at 10 each)", heightCost(2, 10) === 10);
  check("fly: up 10 across 1 costs 15 extra", heightCost(1, 10) === 15);
  check("fly: straight down 10 costs 5, 20 costs 10, 5 costs 5", heightCost(0, -10) === 5 && heightCost(0, -20) === 10 && heightCost(0, -5) === 5);
  check("fly: down while moving across costs nothing more", heightCost(3, -15) === 0 && heightCost(1, -15) === 5);
  check("fly: level costs nothing", heightCost(4, 0) === 0);
  check("fly: waypoints rise 5 a square, rest at the end", JSON.stringify(flyWaypoints([[0, 0], [1, 0], [2, 0]], 0, 15)) === JSON.stringify([{ square: [1, 0], elev: 5 }, { square: [2, 0], elev: 10 }, { square: [2, 0], elev: 15 }]));
  check("fly: waypoints straight up", JSON.stringify(flyWaypoints([[3, 3]], 0, 10)) === JSON.stringify([{ square: [3, 3], elev: 10 }]));
  check("fly: waypoints descend", JSON.stringify(flyWaypoints([[0, 0], [1, 1]], 10, 0)) === JSON.stringify([{ square: [1, 1], elev: 5 }, { square: [1, 1], elev: 0 }]));
  check("fly: a start off the 5-ft steps never passes the target (0.39.10)", JSON.stringify(flyWaypoints([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 7, 0).map(w => w.elev)) === JSON.stringify([2, 0, 0, 0]) && JSON.stringify(flyWaypoints([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 7, 20).map(w => w.elev)) === JSON.stringify([12, 17, 20, 20]));
  check("fly: level waypoints", JSON.stringify(flyWaypoints([[0, 0], [1, 0]], 20, 20)) === JSON.stringify([{ square: [1, 0], elev: 20 }]));
  const FW = ({ deep = [], solid = [], who = {} } = {}) => ({ cols: 12, rows: 12, terrain: (i, j) => deep.some(p => p[0] === i && p[1] === j) ? null : 0, blocked: (i, j) => solid.some(p => p[0] === i && p[1] === j), creature: (i, j) => who[`${i},${j}`] ?? null, wall: () => false });
  const water = [[2, 0], [3, 0], [2, 1], [3, 1], [2, 2], [3, 2]];
  check("fly: a walker can't cross deep water there", !findRoute({ from: [0, 0], to: [5, 0], budget: 30 }, FW({ deep: [...water, [2, 3], [3, 3], [2, 4], [3, 4], [2, 5], [3, 5], [2, 6], [3, 6], [2, 7], [3, 7], [2, 8], [3, 8], [2, 9], [3, 9], [2, 10], [3, 10], [2, 11], [3, 11]] })).ok);
  check("fly: a flier crosses it", findRoute({ from: [0, 0], to: [5, 0], budget: 30 }, flyWorld(FW({ deep: water }))).cost === 25);
  check("fly: a trunk still blocks a flier", findRoute({ from: [0, 0], to: [2, 0], budget: 30 }, flyWorld(FW({ solid: [[2, 0]] }))).why === "blocked");
  const froute = (f, t, before, o) => { const x = findRoute({ from: f, to: t, budget: 40 }, flyWorld(FW())); return x.ok || x.why === "far" ? { ok: true, route: x.route, cost: x.cost } : { ok: false, reason: routeWords(x, t, 40, o?.kind) }; };
  const fctx = { actions: 3, strikes: [{ id: "talon", name: "Talon", reach: 5 }], targets: { E1: { name: "E1", square: [3, 0], size: 1, elev: 0 } }, me: { square: [0, 0], size: 1, elev: 0 }, speed: 10, flySpeed: 40, cantMove: null, route: froute };
  let p = checkPlan({ steps: [{ do: "fly", to: [2, 0], height: 10 }] }, fctx); check("fly: across 2 and up 10 costs 20", p.ok && p.steps[0].cost === 20 && p.steps[0].height === 10, JSON.stringify(p));
  p = checkPlan({ steps: [{ do: "fly", to: [2, 0], height: 10 }, st({ item: "talon", target: "E1" })] }, fctx); check("fly: height counts in reach", !p.ok && /out of reach/.test(p.reason), p.reason);
  p = checkPlan({ steps: [{ do: "fly", to: [2, 0], height: 5 }, st({ item: "talon", target: "E1" })] }, fctx); check("fly: 5 ft up next to it is in reach", p.ok, p.reason);
  p = checkPlan({ steps: [{ do: "fly", to: [8, 0], height: 0 }] }, { ...fctx, flySpeed: 0 }); check("fly: no fly Speed", /no fly Speed/.test(p.reason));
  p = checkPlan({ steps: [{ do: "fly", to: [0, 0], height: 25 }] }, fctx); check("fly: straight up 25 is 50, too far", !p.ok && /takes 50 ft/.test(p.reason), p.reason);
  p = checkPlan({ steps: [{ do: "fly", to: [0, 0], height: 7 }] }, fctx); check("fly: height in steps of 5", /steps of 5/.test(p.reason));
  p = checkPlan({ steps: [{ do: "stride", to: [1, 0] }] }, { ...fctx, me: { ...fctx.me, elev: 15 } }); check("fly: no Stride in the air", /in the air, so it moves by Fly/.test(p.reason));
  p = checkPlan({ steps: [{ do: "fly", to: [0, 0], height: 15 }] }, { ...fctx, me: { ...fctx.me, elev: 15 } }); check("fly: a hover is 0 ft", p.ok && p.steps[0].cost === 0 && /Hovers 15 ft up/.test(describeStep(p.steps[0])));
  p = checkPlan({ steps: [{ do: "fly", to: [0, 0], height: 0 }, { do: "stride", to: [1, 0] }] }, { ...fctx, me: { ...fctx.me, elev: 20 } }); check("fly: land then Stride", p.ok && p.steps[0].cost === 10 && /lands/.test(describeStep(p.steps[0])), p.reason ?? describeStep(p.steps[0]));
  p = checkPlan({ steps: [{ do: "fly", to: [1, 0] }] }, { ...fctx, prone: true }); check("fly: not while prone", /prone/.test(p.reason));
  p = checkPlan({ steps: [{ do: "fly", to: [1, 0] }] }, { ...fctx, cantMove: "it is grabbed." }); check("fly: grabbed can't", /grabbed/.test(p.reason));
  p = checkPlan({ steps: [{ do: "drop-prone" }] }, { ...fctx, me: { ...fctx.me, elev: 10 } }); check("fly: no Drop Prone in the air", /falls instead/.test(p.reason));
  p = checkPlan({ steps: [{ do: "fly", to: [3, 0], height: 20 }] }, fctx); check("fly: words across and up", p.ok && /^Flies \d+ ft east, to square 3, 0, 20 ft up\.$/.test(describeStep(p.steps[0])), describeStep(p.steps[0] ?? {}));
  check("fly: done arrived", doneStep({ do: "fly", to: [3, 0], height: 20 }, { moved: { to: [3, 0], elev: 20 } }).result === "arrived");
  check("fly: done short of height", /stopped at \[3, 0\], 10 ft up/.test(doneStep({ do: "fly", to: [3, 0], height: 20 }, { moved: { to: [3, 0], elev: 10 } }).result));
  check("fly: arrival needs the height", nextMove({ started: true }, [3, 0], [3, 0], 20, 20) === "arrived" && nextMove({ started: true }, [3, 0], [3, 0], 0, 20) === "ask" && nextMove({ started: true }, [3, 0], [3, 0]) === "arrived");
  check("fly: plan keeps height", cleanPlan({ steps: [{ do: "fly", to: [1, 1], height: 15 }] }).plan?.steps[0].height === 15 && !cleanPlan({ steps: [{ do: "fly", to: [1, 1], height: -5 }] }).ok && STEP_KINDS.includes("fly") && COSTS.fly === 1);
  const pk = packetOf({ you: {}, others: [{ id: "a", state: "observed", label: "E1", square: [1, 1], height: 15 }, { id: "b", state: "hidden", label: "E2", square: [2, 2], height: 10 }, { id: "c", state: "observed", label: "E3", square: [3, 3], height: 0 }] });
  check("fly: packet heights", pk.perceived[0].height === 15 && pk.perceived[1].height === 10 && !("height" in pk.perceived[2]));
  /* the review's findings (0.13.0) */
  const done = (steps, log = {}, extra = {}) => ({ state: "done", steps, log, ...extra });
  check("fall: in the air, no Fly, module's turn", shouldFall({ requests: [done([{ do: "strike" }], { 0: { applied: true } })], height: 10, flies: true }) === "fall");
  check("fall: a Fly cut by a reload still counts", shouldFall({ requests: [done([{ do: "fly" }], { 0: { started: true } })], height: 10, flies: true }) === null);
  check("fall: a hover counts", shouldFall({ requests: [done([{ do: "fly" }], { 0: { started: true, moved: { to: [1, 1] } } })], height: 10, flies: true }) === null);
  check("fall: not after a Delay, even before 'delayed' is saved", shouldFall({ requests: [{ state: "running", steps: [{ do: "delay" }], log: { 0: { ended: true } } }], height: 10, flies: true }) === null && shouldFall({ requests: [done([{ do: "delay" }], {}, { delayed: true })], height: 10, flies: true }) === null);
  check("fall: not after the GM's own turn (manual, stopped, ready, held)", ["manual", "stopped", "ready", "held", "requested"].every(st => shouldFall({ requests: [{ state: st, steps: [] }], height: 10, flies: true }) === null));
  check("fall: once", shouldFall({ requests: [done([], {}, { fell: { from: 10 } })], height: 10, flies: true }) === null);
  check("fall: not on the ground, not without a fly Speed, not backwards, not with no request", shouldFall({ requests: [done([])], height: 0, flies: true }) === null && shouldFall({ requests: [done([])], height: 10, flies: false }) === null && shouldFall({ requests: [done([])], height: 10, flies: true, forward: false }) === null && shouldFall({ requests: [], height: 10, flies: true }) === null);
  check("fall: a dead flier's body drops", shouldFall({ requests: [{ state: "manual", steps: [] }], height: 10, flies: true, dead: true }) === "drop");
  check("fall: moved on, not back", movedOn({ round: 1, turn: 0 }, { round: 1, turn: 1 }) && movedOn({ round: 1, turn: 3 }, { round: 2, turn: 0 }) && !movedOn({ round: 2, turn: 1 }, { round: 2, turn: 0 }));
  check("fly: height when cut short", heightWhenCut(0, 20, 2, true) === 10 && heightWhenCut(0, 20, 9, true) === 20 && heightWhenCut(20, 0, 1, true) === 15 && heightWhenCut(0, 20, 1, false) === 20);
  p = checkPlan({ steps: [{ do: "fly", to: [0, 0] }] }, { ...fctx, me: { ...fctx.me, elev: 7 } }); check("fly: a hover at an odd GM height is fine", p.ok && p.steps[0].height === 7, p.reason);
  p = checkPlan({ steps: [{ do: "stride", to: [1, 0] }] }, { ...fctx, flySpeed: 0, me: { ...fctx.me, elev: 10 } }); check("fly: no fly Speed up high stands on something: Stride allowed", p.ok, p.reason);
  check("area: vertical gap", verticalGap(0, { elev: 40, top: 45 }) === 40 && verticalGap(0, { elev: 0, top: 5 }) === 0 && verticalGap(30, { elev: 0, top: 5 }) === 25 && verticalGap({ elev: 20, top: 25 }, { elev: 0, top: 5 }) === 15);
  check("area: a 20-ft burst on the ground misses a flier 40 ft up", (() => { const aim = { type: "burst", corner: [5, 5], origin: [5, 5], size: 20 }, cov = new Set(["4,4", "5,5"]); return caughtBy(aim, cov, [{ id: "a", square: [4, 4], size: 1, elev: 40, top: 45 }, { id: "b", square: [5, 5], size: 1, elev: 0, top: 5 }], [], null, null, 0).join() === "b"; })());
  check("fly: prompt explains Fly", /"do": "fly"/.test(promptText()) && /falls/.test(promptText()));
}
/* Swim (0.14.0): surface only (Rhea, 2026-11-08); Player Core Swim (Actions ID 2381), swim Speed (Rules ID 2346) */
{
  check("swim: distance without a swim Speed", swimDistance(25, 2) === 10 && swimDistance(25, 3) === 15 && swimDistance(30, 3) === 15 && swimDistance(40, 2) === 15 && swimDistance(40, 3) === 20 && swimDistance(60, 2) === 20 && swimDistance(25, 1) === 0 && swimDistance(25, 0) === 0);
  /* a pond at columns 3-6 of rows 0-4; land elsewhere */
  const pond = (i, j) => i >= 3 && i <= 6 && j >= 0 && j <= 4;
  const SW = (o = {}) => ({ cols: 12, rows: 12, terrain: (i, j) => pond(i, j) ? null : (o.difficult ?? []).some(p => p[0] === i && p[1] === j) ? 1 : 0, blocked: (i, j) => (o.solid ?? []).some(p => p[0] === i && p[1] === j), creature: (i, j) => (o.who ?? {})[`${i},${j}`] ?? null, wall: () => false });
  let r = findRoute({ from: [2, 2], to: [5, 2], budget: 30 }, swimWorld(SW(), pond)); check("swim: in from the bank across the pond", r.ok && r.cost === 15 && JSON.stringify(r.route) === "[[2,2],[3,2],[4,2],[5,2]]", JSON.stringify(r));
  r = findRoute({ from: [4, 2], to: [7, 2], budget: 30 }, swimWorld(SW(), pond)); check("swim: out onto the bank as the last square", r.ok && r.cost === 15, JSON.stringify(r));
  r = findRoute({ from: [4, 2], to: [8, 2], budget: 30 }, swimWorld(SW(), pond)); check("swim: can't swim across dry land", !r.ok && r.why === "noway", JSON.stringify(r));
  r = findRoute({ from: [4, 2], to: [7, 2], budget: 30 }, swimWorld(SW({ difficult: [[7, 2]] }), pond)); check("swim: a difficult bank square costs its 5 ft more", r.ok && r.cost === 20, JSON.stringify(r));
  r = findRoute({ from: [3, 0], to: [6, 0], budget: 30 }, swimWorld(SW({ solid: [[4, 0]], who: { "5,0": "enemy" } }), pond)); check("swim: rocks and enemies still block", r.ok && r.route.every(([i, j]) => !(i === 4 && j === 0) && !(i === 5 && j === 0)), JSON.stringify(r));
  check("swim: a Stride can't enter the pond", findRoute({ from: [2, 2], to: [4, 2], budget: 30 }, SW()).why === "terrain");
  /* calm or flowing */
  const deepAll = (i, j) => j >= 0 && j < 20 && i >= 0 && i < 40;
  const read = { things: { placed: [{ kind: "lake", at: [5, 5], r: 20 }] }, lines: [{ kind: "creek", squares: [[30, 0], [30, 1], [30, 2]] }, { kind: "road", squares: [[20, 0]] }] };
  const kind = waterKinds(deepAll, read);
  check("swim: water kinds", kind(5, 5) === "calm" && kind(9, 5) === "calm" && kind(30, 1) === "flowing" && kind(26, 1) === "flowing" && kind(20, 1) === "flowing" && kind(50, 50) === null, `${kind(9, 5)} ${kind(26, 1)} ${kind(20, 1)}`);
  check("swim: a lake wins over a creek through it", waterKinds(deepAll, { things: { placed: [{ kind: "pond", at: [30, 1], r: 15 }] }, lines: read.lines })(30, 1) === "calm");
  check("swim: no map read means calm", waterKinds(deepAll, null)(30, 1) === "calm");
  check("swim: water under a footprint", waterUnder([5, 5], 2, kind) === "calm" && waterUnder([29, 0], 2, kind) === "flowing" && waterUnder([39, 19], 2, kind) === null);
  /* the legality check */
  const wk = (sq) => pond(sq[0], sq[1]) ? (sq[0] === 6 ? "flowing" : "calm") : null;
  const sroute = (f, t, before, o) => { const x = findRoute({ from: f, to: t, budget: 60 }, o?.kind === "swim" ? swimWorld(SW(), pond) : SW()); return x.ok || (x.why === "far" && x.route) ? { ok: true, route: x.route, cost: x.cost } : { ok: false, reason: routeWords(x, t, 25, o?.kind) }; };
  const sctx = { actions: 3, strikes: [{ id: "jaws", name: "Jaws", reach: 5 }], targets: { E1: { name: "E1", square: [8, 2], size: 1, elev: 0 } }, me: { square: [2, 2], size: 1, elev: 0 }, speed: 25, flySpeed: 0, swimSpeed: 0, cantMove: null, route: sroute, waterAt: wk, waterIn: wk };
  let q = checkPlan({ steps: [{ do: "swim", to: [5, 2] }] }, sctx); check("swim: calm water, no swim Speed, 15 ft", q.ok && q.steps[0].cost === 15 && !q.steps[0].dc && q.steps[0].water === "calm" && /automatic critical success/.test(describeStep(q.steps[0])), q.reason ?? JSON.stringify(q.steps));
  q = checkPlan({ steps: [{ do: "swim", to: [5, 0] }] }, { ...sctx, me: { ...sctx.me, square: [2, 4] } }); check("swim: calm water beyond 15 ft refused", !q.ok && /at most 15 ft in calm water/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "swim", to: [6, 2] }] }, { ...sctx, me: { ...sctx.me, square: [4, 2] } }); check("swim: flowing water needs a check, 10 ft", q.ok && q.steps[0].dc === SWIM_DC && q.steps[0].water === "flowing" && /DC 15/.test(describeStep(q.steps[0])), q.reason ?? JSON.stringify(q.steps));
  q = checkPlan({ steps: [{ do: "swim", to: [7, 2] }] }, { ...sctx, me: { ...sctx.me, square: [4, 2] } }); check("swim: flowing beyond 10 ft refused", !q.ok && /at most 10 ft in flowing water/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "swim", to: [7, 2] }, { do: "strike", item: "jaws", target: "E1" }] }, { ...sctx, swimSpeed: 25, me: { ...sctx.me, square: [3, 2] } }); check("swim: a swim Speed goes its Speed with no check, out onto the bank, then bites", q.ok && !q.steps[0].dc && q.steps[0].out && /climbing out/.test(describeStep(q.steps[0])), q.reason ?? JSON.stringify(q.steps));
  q = checkPlan({ steps: [{ do: "swim", to: [6, 0] }] }, { ...sctx, swimSpeed: 10, me: { ...sctx.me, square: [3, 4] } }); check("swim: beyond a swim Speed refused", !q.ok && /more than its swim Speed of 10 ft/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "stride", to: [5, 2] }] }, { ...sctx, me: { ...sctx.me, square: [4, 2] } }); check("swim: no Stride in deep water", !q.ok && /moves by Swim/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "step", to: [7, 2] }] }, { ...sctx, me: { ...sctx.me, square: [6, 2] } }); check("swim: no Step out of deep water", !q.ok && /moves by Swim/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "swim", to: [4, 2] }] }, { ...sctx, me: { ...sctx.me, square: [4, 2] } }); check("swim: treading water is 0 ft", q.ok && q.steps[0].cost === 0 && /Treads water/.test(describeStep(q.steps[0])), q.reason);
  q = checkPlan({ steps: [{ do: "swim", to: [2, 2] }] }, sctx); check("swim: nothing to tread on land", !q.ok && /isn't in deep water/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "swim", to: [1, 2] }] }, sctx); check("swim: land to land is no Swim", !q.ok && /nothing to swim in/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "swim", to: [4, 2] }] }, { ...sctx, prone: true }); check("swim: not while prone", !q.ok && /prone/.test(q.reason));
  q = checkPlan({ steps: [{ do: "swim", to: [4, 2] }] }, { ...sctx, cantMove: "it is grabbed." }); check("swim: grabbed can't", /grabbed/.test(q.reason));
  q = checkPlan({ steps: [{ do: "swim", to: [4, 2] }, { do: "swim", to: [5, 2] }, { do: "swim", to: [7, 2] }] }, sctx); check("swim: three Swims, the last onto the bank", q.ok && q.steps.length === 3 && q.steps[2].out, q.reason);
  check("swim: done words", doneStep({ do: "swim", from: [2, 2], to: [5, 2] }, { moved: { to: [5, 2] }, swum: true }).result === "arrived" && /no progress/.test(doneStep({ do: "swim", from: [4, 2], to: [6, 2] }, { swim: { degree: 1 } }).result) && doneStep({ do: "swim", from: [4, 2], to: [4, 2] }, { swum: true }).result === "trod water");
  const done = (steps, log = {}, extra = {}) => ({ state: "done", steps, log, ...extra });
  check("sink: in deep water with no Swim", shouldSink({ requests: [done([{ do: "strike" }])], wet: true }) === "sink");
  check("sink: a successful Swim keeps it up", shouldSink({ requests: [done([{ do: "swim" }], { 0: { swum: true } })], wet: true }) === null);
  check("sink: a failed Swim doesn't", shouldSink({ requests: [done([{ do: "swim" }], { 0: { swim: { degree: 1 } } })], wet: true }) === "sink");
  check("sink: not on land, not dead, not backwards, not twice, not the GM's turn, not after a Delay", shouldSink({ requests: [done([])], wet: false }) === null && shouldSink({ requests: [done([])], wet: true, dead: true }) === null && shouldSink({ requests: [done([])], wet: true, forward: false }) === null && shouldSink({ requests: [done([], {}, { sank: true })], wet: true }) === null && shouldSink({ requests: [{ state: "manual", steps: [] }], wet: true }) === null && shouldSink({ requests: [done([{ do: "delay" }], {}, { delayed: true })], wet: true }) === null);
  check("swim: step kind, cost, plan keeps it, prompt explains it", STEP_KINDS.includes("swim") && COSTS.swim === 1 && cleanPlan({ steps: [{ do: "swim", to: [1, 1] }] }).plan?.steps[0].to?.[0] === 1 && /"do": "swim"/.test(promptText()) && /sink/.test(promptText()));
  check("swim: packet says it is swimming", packetOf({ you: { swimming: "calm" } }).you.swimming === "calm");
  /* the review's findings (0.14.0) */
  r = findRoute({ from: [1, 2], to: [4, 2], size: 2, budget: 40 }, swimWorld(SW(), pond)); check("swim: a Large creature swims in from the bank", r.ok && r.cost === 15, JSON.stringify(r));
  r = findRoute({ from: [4, 2], to: [7, 2], size: 2, budget: 40 }, swimWorld(SW(), pond)); check("swim: a Large creature climbs out", r.ok && r.cost === 15, JSON.stringify(r));
  r = findRoute({ from: [4, 2], to: [9, 2], size: 2, budget: 40 }, swimWorld(SW(), pond)); check("swim: a Large creature still can't swim across dry land", !r.ok && r.why === "noway", JSON.stringify(r));
  const lk = sq => waterUnder(sq, 2, (i, j) => pond(i, j) ? "calm" : null), lin = sq => waterUnder(sq, 2, (i, j) => pond(i, j) ? "calm" : null, true);
  check("swim: water under a half-wet footprint", lk([2, 2]) === null && lin([2, 2]) === "calm" && lk([3, 2]) === "calm" && lin([0, 2]) === null);
  const lroute = (f, t, before, o) => { const x = findRoute({ from: f, to: t, size: 2, budget: 60 }, o?.kind === "swim" ? swimWorld(SW(), pond) : SW()); return x.ok || (x.why === "far" && x.route) ? { ok: true, route: x.route, cost: x.cost } : { ok: false, reason: routeWords(x, t, 25, o?.kind) }; };
  q = checkPlan({ steps: [{ do: "swim", to: [2, 2] }] }, { ...sctx, swimSpeed: 25, me: { square: [1, 2], size: 2, elev: 0 }, route: lroute, waterAt: lk, waterIn: lin }); check("swim: Large one square half into the water is a Swim", q.ok, q.reason);
  q = checkPlan({ steps: [{ do: "swim", to: [4, 2] }, { do: "swim", to: [7, 2] }] }, { ...sctx, swimSpeed: 25, me: { square: [1, 2], size: 2, elev: 0 }, route: lroute, waterAt: lk, waterIn: lin }); check("swim: Large in then out", q.ok && !q.steps[0].out && q.steps[1].out, q.reason);
  q = checkPlan({ steps: [{ do: "stride", to: [1, 2] }] }, { ...sctx, flySpeed: 40, me: { ...sctx.me, square: [4, 2], elev: 20 } }); check("swim: a flier above the water is told to Fly", !q.ok && /moves by Fly/.test(q.reason), q.reason);
  check("swim: unknown distance words", routeWords({ ok: false, why: "far", cost: null }, [9, 9], 20, "swim") === "[9, 9] is farther than one Swim can go.");
  check("sink: not after a Fly landed it in the water", shouldSink({ requests: [done([{ do: "strike" }, { do: "fly" }], { 0: { applied: true }, 1: { started: true, moved: { to: [4, 2] } } })], wet: true }) === null && shouldSink({ requests: [done([{ do: "fly" }, { do: "strike" }], { 0: { started: true, moved: { to: [4, 2] } }, 1: { started: true } })], wet: true }) === "sink");
  check("swim: a success not moved yet isn't 'no progress'", !/no progress/.test(doneStep({ do: "swim", from: [4, 2], to: [5, 2] }, { swim: { degree: 2 } }).result));
  /* a wide river: deep water 8 squares either side of its line is still flowing; a pool away from it is calm */
  const riverDeep = (i, j) => (i >= 0 && i < 30 && j >= 2 && j <= 18) || (i >= 40 && i <= 42 && j >= 5 && j <= 7);
  const rk = waterKinds(riverDeep, { things: { placed: [] }, lines: [{ kind: "river", squares: Array.from({ length: 30 }, (_, i) => [i, 10]) }] });
  check("swim: a wide river's edges flow, a separate pool is calm", rk(5, 2) === "flowing" && rk(5, 18) === "flowing" && rk(41, 6) === "calm" && rk(35, 6) === null);
  const g = groundAround({ cols: 6, rows: 1, idx: (x, y) => y * 6 + x, blocked: [0, 0, 0, 0, 0, 0], costs: [2, 2, 2, 1, 0, 0], cover: [0, 0, 0, 0, 0, 0] }, [3, 0], 3, .3, null, x => x === 0 ? "calm" : x === 1 ? "flowing" : null);
  check("swim: ground letters W, R and D", g.rows[0] === "WRDd..", JSON.stringify(g.rows));
  const hl = (rec, step = { do: "swim", from: [4, 2], to: [5, 2] }) => stepResult(step, rec, { card: () => ({ total: 18 }), nameOf: x => x });
  check("swim: history lines", /no progress/.test(JSON.stringify(hl({ swim: { dc: 15, degree: 1 }, moved: { to: [4, 2] } }))) && !/no progress/.test(JSON.stringify(hl({ swim: { dc: 15, degree: 2 } }))) && /trod water/.test(JSON.stringify(hl({ swum: true, moved: { to: [4, 2] } }, { do: "swim", from: [4, 2], to: [4, 2] }))), JSON.stringify(hl({ swim: { dc: 15, degree: 2 } })));
}
/* Climb and Release (0.15.0): Rhea, 2026-11-08: trees, height by size, hands by the rule; Player Core Climb (Actions ID 2374), climb Speed (Rules ID 2349), Release (ID 2300) */
{
  check("climb: tree heights from the trunk", treeTop(0.48) === 15 && treeTop(0.78) === 15 && treeTop(1.28) === 20 && treeTop(1.6) === 25 && treeTop(2.4) === 30 && treeTop(3.12) === 35 && treeTop(0) === 10 && treeTop(9) === 40 && treeTop(undefined) === 20);
  check("climb: distance without a climb Speed", climbDistance(25, 2) === 5 && climbDistance(25, 3) === 10 && climbDistance(30, 2) === 5 && climbDistance(40, 2) === 10 && climbDistance(60, 2) === 15 && climbDistance(25, 1) === 0 && climbDistance(25, 0) === 0);
  const T = [{ at: [4, 4], top: 15 }, { at: [6, 4], top: 25 }, { at: [10, 10], top: 30 }];
  check("climb: trees beside a square", JSON.stringify(treesBeside([5, 5], 1, T).map(t => t.at)) === "[[6,4],[4,4]]" && treesBeside([8, 8], 1, T).length === 0 && treesBeside([8, 8], 2, T).length === 1 && treesBeside([9, 9], 1, T)[0]?.top === 30 && treesBeside([4, 4], 1, T)[0]?.at[0] === 4);
  check("climb: a Large creature's footprint reaches further", treesBeside([7, 2], 2, T).map(t => t.top).join() === "25");
  const cctx = (o = {}) => ({ actions: 3, strikes: [{ id: "dogslicer", name: "Dogslicer", reach: 5, weapon: "dogslicer" }, { id: "shortbow", name: "Shortbow", ranged: true, maxRange: 300 }], targets: { E1: { name: "E1", square: [5, 9], size: 1, elev: 0 } },
    me: { square: [5, 5], size: 1, elev: 0 }, speed: 25, flySpeed: 0, swimSpeed: 0, climbSpeed: 0, cantMove: null, route: () => ({ ok: true, route: [[5, 5], [5, 6]], cost: 5 }), waterAt: () => null, waterIn: () => null,
    treesAt: sq => treesBeside(sq, 1, T), onTree: null, holding: [], ...o });
  let q = checkPlan({ steps: [{ do: "climb", height: 5 }] }, cctx());
  check("climb: up 5 ft with a check", q.ok && q.steps[0].dc === CLIMB_DC && CLIMB_DC === 15 && q.steps[0].height === 5 && q.steps[0].fromHeight === 0 && JSON.stringify(q.steps[0].tree) === "[6,4]" && q.steps[0].top === 25 && /Athletics check, DC 15/.test(describeStep(q.steps[0])), q.reason ?? JSON.stringify(q.steps));
  q = checkPlan({ steps: [{ do: "climb", height: 10 }] }, cctx()); check("climb: 10 ft refused without a climb Speed", !q.ok && /at most 5 ft/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 5 }, { do: "climb", height: 10 }, { do: "climb", height: 15 }] }, cctx()); check("climb: three Climbs, 15 ft", q.ok && q.steps[2].fromHeight === 10, q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 20 }] }, cctx({ climbSpeed: 20 })); check("climb: a climb Speed goes its Speed with no check", q.ok && !q.steps[0].dc && q.steps[0].climbSpeed === 20 && /no check/.test(describeStep(q.steps[0])), q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 30 }] }, cctx({ climbSpeed: 40 })); check("climb: not above the tree's top", !q.ok && /about 25 ft tall/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 10, tree: [4, 4] }] }, cctx({ climbSpeed: 20 })); check("climb: names a tree beside it", q.ok && q.steps[0].top === 15, q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 5, tree: [10, 10] }] }, cctx()); check("climb: a tree not beside it", !q.ok && /isn't beside it/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 5 }] }, cctx({ me: { square: [8, 0], size: 1, elev: 0 } })); check("climb: no tree, no Climb", !q.ok && /no tree beside it/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 7 }] }, cctx()); check("climb: height in 5-ft steps", !q.ok && /steps of 5/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "climb" }] }, cctx()); check("climb: needs a height", !q.ok && /needs "height"/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 0 }] }, cctx()); check("climb: already there", !q.ok && /already 0 ft up/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 5 }] }, cctx({ prone: true })); check("climb: not while prone", !q.ok && /prone/.test(q.reason));
  q = checkPlan({ steps: [{ do: "climb", height: 5 }] }, cctx({ cantMove: "it is grabbed, so it can't use move actions." })); check("climb: grabbed can't", /grabbed/.test(q.reason));
  q = checkPlan({ steps: [{ do: "climb", height: 5 }] }, cctx({ waterAt: () => "calm" })); check("climb: not from deep water", !q.ok && /moves by Swim/.test(q.reason), q.reason);
  /* hands, by the rule */
  const held = { holding: [{ id: "dogslicer", name: "Dogslicer" }] };
  q = checkPlan({ steps: [{ do: "climb", height: 5 }] }, cctx(held)); check("climb: hands must be free", !q.ok && /both hands free/.test(q.reason) && /Dogslicer/.test(q.reason) && /release/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "release", item: "dogslicer" }, { do: "climb", height: 5 }, { do: "strike", item: "shortbow", target: "E1" }] }, cctx(held));
  check("climb: release then climb then shoot", q.ok && q.steps[0].do === "release" && q.steps[0].itemName === "Dogslicer" && spentBy(q.steps).actions === 2 && COSTS.release === 0, q.reason);
  q = checkPlan({ steps: [{ do: "release", item: "Dogslicer" }, { do: "strike", item: "dogslicer", target: "E1" }] }, cctx({ ...held, targets: { E1: { name: "E1", square: [5, 6], size: 1, elev: 0 } } }));
  check("release: no Strike with what it let go of", !q.ok && /on the ground \(released earlier/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "strike", item: "dogslicer", target: "E1" }] }, cctx({ strikes: [{ id: "dogslicer", name: "Dogslicer", reach: 5, dropped: true }], targets: { E1: { name: "E1", square: [5, 6], size: 1, elev: 0 } } }));
  check("release: no Strike with a weapon on the ground", !q.ok && /Dogslicer is on the ground,/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "release", item: "axe" }] }, cctx(held)); check("release: only what it holds", !q.ok && /it holds Dogslicer/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "release", item: "dogslicer" }] }, cctx({ ...held, cantAttack: "it is restrained, so it can't attack." })); check("release: restrained can't", !q.ok && /restrained/.test(q.reason));
  q = checkPlan({ steps: [{ do: "release", item: "dogslicer" }] }, cctx({ ...held, grabbed: true })); check("release: grabbed asks a flat check", q.ok && q.steps[0].flat === 5 && /flat check/.test(describeStep(q.steps[0])));
  /* draw (0.33.2): a worn or stowed weapon must be drawn before a Strike with it */
  const sheath = { holding: [{ id: "dogslicer", name: "Dogslicer", hands: 1 }], strikes: [{ id: "dogslicer", name: "Dogslicer", reach: 5, weapon: "dogslicer" }, { id: "shortbow", name: "Shortbow", reach: 5, ranged: true, maxRange: 300, sheathed: true, weaponItem: "w2", hands: 1 }], targets: { E1: { name: "E1", square: [5, 6], size: 1, elev: 0 } } };
  q = checkPlan({ steps: [{ do: "strike", item: "shortbow", target: "E1" }] }, cctx(sheath)); check("draw: no Strike with a sheathed weapon", !q.ok && /isn't in its hands: a "draw" step/.test(q.reason), q.reason);
  { const bow = { ...sheath, strikes: [sheath.strikes[0], { ...sheath.strikes[1], bothToUse: true }] };
    q = checkPlan({ steps: [{ do: "draw", item: "shortbow" }, { do: "strike", item: "shortbow", target: "E1" }] }, cctx(bow)); check("draw: a bow needs both hands to shoot", !q.ok && /needs both hands to Strike/.test(q.reason) && /Dogslicer/.test(q.reason), q.reason);
    q = checkPlan({ steps: [{ do: "release", item: "dogslicer" }, { do: "draw", item: "shortbow" }, { do: "strike", item: "shortbow", target: "E1" }] }, cctx(bow)); check("draw: drop the blade, draw the bow, shoot", q.ok && spentBy(q.steps).actions === 2, q.reason);
    q = checkPlan({ steps: [{ do: "strike", item: "shortbow", target: "E1" }] }, cctx({ holding: [{ id: "shortbow", name: "Shortbow", hands: 1 }], strikes: [{ id: "shortbow", name: "Shortbow", reach: 5, ranged: true, maxRange: 300, weapon: "shortbow", bothToUse: true }], targets: sheath.targets })); check("a held bow with the other hand free shoots", q.ok, q.reason); }
  q = checkPlan({ steps: [{ do: "draw", item: "shortbow" }, { do: "strike", item: "shortbow", target: "E1" }] }, cctx(sheath)); check("draw: then Strike, a hand free", q.ok && q.steps[0].do === "draw" && q.steps[0].weaponItem === "w2" && spentBy(q.steps).actions === 2 && COSTS.draw === 1 && /Draws its Shortbow/.test(describeStep(q.steps[0])), q.reason);
  q = checkPlan({ steps: [{ do: "draw", item: "shortbow" }, { do: "release", item: "shortbow" }] }, cctx(sheath)); check("draw then release: the release carries the drawn item's own id (0.39.10)", q.ok && q.steps[1].itemId === "w2" && q.steps[1].item === "shortbow", q.reason);
  q = checkPlan({ steps: [{ do: "release", item: "dogslicer" }] }, cctx(sheath)); check("release of a weapon held from the start carries no item id", q.ok && !("itemId" in q.steps[0]), q.reason);
  q = checkPlan({ steps: [{ do: "draw", item: "shortbow" }] }, cctx({ ...sheath, holding: [{ id: "a", name: "Axe", hands: 1 }, { id: "b", name: "Shield", hands: 1 }] })); check("draw: needs a free hand", !q.ok && /needs a hand free/.test(q.reason) && /release/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "release", item: "dogslicer" }, { do: "draw", item: "shortbow" }] }, cctx({ ...sheath, strikes: [sheath.strikes[0], { ...sheath.strikes[1], hands: 2 }] })); check("draw: release frees the hands", q.ok, q.reason);
  q = checkPlan({ steps: [{ do: "draw", item: "dogslicer" }] }, cctx(sheath)); check("draw: one already held", !q.ok && /already in its hands/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "draw", item: "shortbow" }, { do: "draw", item: "shortbow" }] }, cctx(sheath)); check("draw: not twice", !q.ok && /already in its hands/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "draw", item: "shortbow" }] }, cctx({ ...sheath, grabbed: true })); check("draw: grabbed asks a flat check", q.ok && q.steps[0].flat === 5);
  q = checkPlan({ steps: [{ do: "draw", item: "shortbow" }] }, cctx({ ...sheath, cantAttack: "it is restrained, so it can't attack." })); check("draw: restrained can't", !q.ok && /restrained/.test(q.reason));
  check("draw: done step and set-off", doneStep({ do: "draw", itemName: "Shortbow" }, { drawn: true }).result === "drew it" && couldSetOff("A creature within your reach uses a manipulate action", [{ do: "draw" }]));
  check("couldSetOff: Counterspell only with a spell", !couldSetOff("A creature Casts a Spell that you have prepared.", [{ do: "strike" }, { do: "stride" }]) && couldSetOff("A creature Casts a Spell that you have prepared.", [{ do: "spell" }]) && couldSetOff("Something odd happens", [{ do: "strike" }]) && !couldSetOff("An enemy hits you with a Strike", []) && couldSetOff("A creature moves within your reach", [{ do: "stride" }]));
  q = checkPlan({ steps: [{ do: "release", item: "dogslicer" }, { do: "release", item: "dogslicer" }] }, cctx(held)); check("release: not twice", !q.ok && /holds nothing/.test(q.reason), q.reason);
  /* up a tree */
  const up = cctx({ me: { square: [5, 5], size: 1, elev: 15 }, onTree: { at: [6, 4], top: 25 } });
  q = checkPlan({ steps: [{ do: "stride", to: [5, 6] }] }, up); check("climb: no Stride up a tree", !q.ok && /up the tree at \[6, 4\]/.test(q.reason) && /"height": 0/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "step", to: [5, 6] }] }, up); check("climb: no Step up a tree", !q.ok && /can't Step there/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "swim", to: [5, 6] }] }, up); check("climb: no Swim up a tree", !q.ok && /can't Swim there/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "drop-prone" }] }, up); check("climb: no Drop Prone up a tree", !q.ok && /15 ft up/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 10 }, { do: "climb", height: 5 }, { do: "climb", height: 0 }, { do: "stride", to: [5, 6] }] }, { ...up, actions: 4 }); check("climb: down, then Stride", q.ok && q.steps[2].height === 0 && /to the ground/.test(describeStep(q.steps[2])), q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 10, tree: [4, 4] }] }, up); check("climb: only the tree it is up", !q.ok && /only Climb that one/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "strike", item: "shortbow", target: "E1" }] }, up); check("climb: shoots from up a tree", q.ok, q.reason);
  q = checkPlan({ steps: [{ do: "strike", item: "dogslicer", target: "E1" }] }, { ...up, targets: { E1: { name: "E1", square: [5, 6], size: 1, elev: 0 } } }); check("climb: 15 ft up is out of a 5-ft reach", !q.ok && /out of reach/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "climb", height: 5 }] }, cctx({ me: { square: [5, 5], size: 1, elev: 10 } })); check("climb: up on something that isn't its tree", !q.ok && /isn't a tree it climbed/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "fly", to: [5, 6], height: 10 }, { do: "climb", height: 0 }] }, { ...up, flySpeed: 40 }); check("climb: a Fly off the tree leaves it", !q.ok && /up in the air/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "stride", to: [5, 6] }] }, { ...up, flySpeed: 40 }); check("climb: a flier up a tree is told it can Fly off", !q.ok && /Fly off/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "take-cover" }, { do: "climb", height: 5 }, { do: "take-cover" }] }, cctx({ nearCover: () => true })); check("climb: leaving its square up ends Take Cover", q.ok, q.reason);
  check("climb: reveals a hidden monster", revealsBefore({ do: "climb" }) && revealsBefore({ do: "release" }));
  /* falling and the resume rule */
  const done = (steps, log = {}) => ({ state: "done", steps, log });
  check("climb: a flier up a tree holds on", shouldFall({ requests: [done([{ do: "strike" }])], height: 15, flies: true, clinging: true }) === null && shouldFall({ requests: [done([{ do: "strike" }])], height: 15, flies: true }) === "fall");
  const st = { do: "climb", height: 5, dc: 15 };
  check("climb: next stage", nextClimb({}, st, 0) === "roll" && nextClimb({ climbStarted: true }, st, 0) === "ask" && nextClimb({ climbStarted: true, climb: { degree: 2 } }, st, 0) === "move" && nextClimb({ climb: { degree: 1 } }, st, 0) === "next" && nextClimb({ climb: { degree: 0 }, fell: { from: 0 } }, st, 0) === "next" && nextClimb({ climb: { degree: 2 }, started: true }, st, 5) === "arrived" && nextClimb({ climb: { degree: 2 }, started: true }, st, 0) === "ask" && nextClimb({}, { do: "climb", height: 20, climbSpeed: 20 }, 0) === "move" && nextClimb({ moved: { elev: 5 } }, st, 5) === "next");
  check("climb: done words", climbResult(st, { climb: { degree: 2 }, moved: { elev: 5 } }) === "arrived, 5 ft up" && /no progress/.test(climbResult(st, { climb: { degree: 1 } })) && /fell 10 ft, took 5 damage and landed prone/.test(climbResult(st, { fell: { from: 10, damage: 5, prone: true } })) && climbResult({ do: "climb", height: 0 }, { moved: { elev: 0 } }) === "back on the ground" && doneStep(st, { moved: { elev: 5 } }).result === "arrived, 5 ft up" && doneStep({ do: "release", itemName: "Dogslicer" }, { dropped: true }).result === "dropped it");
  check("climb: step kinds, costs, the plan keeps tree and height, the prompt explains both", STEP_KINDS.includes("climb") && STEP_KINDS.includes("release") && COSTS.climb === 1 && cleanPlan({ steps: [{ do: "climb", height: 10, tree: [3, 4] }, { do: "release", item: "dogslicer" }] }).plan?.steps[0].tree?.[1] === 4 && cleanPlan({ steps: [{ do: "climb", height: 10 }] }).plan?.steps[0].height === 10 && /"do": "climb"/.test(promptText()) && /"do": "release"/.test(promptText()) && /off-guard while up a tree/.test(promptText()));
  check("climb: a bad tree square is refused by the cleaner", !cleanPlan({ steps: [{ do: "climb", height: 5, tree: [1] }] }).ok);
  const hl = (step, rec) => JSON.stringify(stepResult(step, rec, { card: () => ({ total: 17 }), nameOf: x => x }));
  check("climb: history lines", /Athletics 17 vs DC 15: success/.test(hl(st, { climb: { dc: 15, degree: 2, message: "m1" }, moved: { elev: 5 } })) && /arrived, 5 ft up/.test(hl(st, { climb: { dc: 15, degree: 2 }, moved: { elev: 5 } })) && /climb Speed, no check/.test(hl({ do: "climb", height: 20, climbSpeed: 20 }, { moved: { elev: 20 } })) && /dropped its Dogslicer/.test(hl({ do: "release", itemName: "Dogslicer" }, { dropped: true })) && !/\(a critical failure\)/.test(hl(st, { climb: { dc: 15, degree: 0, message: "m1" }, fell: { from: 10, damage: 5, prone: true } })));
  check("climb: packet carries climb, holding and dropped", (() => { const p = packetOf({ you: { climb: { trees: [{ at: [1, 2], top: 20 }], up: { tree: [1, 2], top: 20 } }, holding: [{ id: "dogslicer", name: "Dogslicer" }], dropped: ["Shortbow"] } }).you; return p.climb.up.top === 20 && p.holding[0].id === "dogslicer" && p.dropped[0] === "Shortbow"; })());
}
/* the 0.15.0 review's findings */
{
  const cl = { do: "climb", fromHeight: 0, height: 5, dc: 15 };
  check("climb review: a Climb that moved ends Take Cover", endsCover2([{ do: "take-cover" }, cl], { 0: { covered: true }, 1: { moved: { elev: 5 } } }) && endsCover2([cl], { 0: { climb: { degree: 0 }, fell: { from: 0 } } }) && !endsCover2([cl], { 0: { climb: { degree: 1 } } }));
  check("climb review: a Fly up on its own square ends Take Cover", endsCover2([{ do: "fly", from: [1, 1], to: [1, 1], fromHeight: 0, height: 10 }], { 0: { moved: { to: [1, 1], elev: 10 } } }) && !endsCover2([{ do: "fly", from: [1, 1], to: [1, 1], fromHeight: 10, height: 10 }], { 0: { moved: { to: [1, 1], elev: 10 } } }));
  check("climb review: a fall begun before a reload asks", nextClimb({ climbStarted: true, climb: { degree: 0 }, falling: { from: 10 } }, cl, 10) === "ask" && /not confirmed/.test(climbResult(cl, { climb: { degree: 0 }, falling: { from: 10 } })));
  const done = steps => ({ state: "done", steps, log: {} });
  check("climb review: a dead flier up a tree still drops", shouldFall({ requests: [done([{ do: "strike" }])], height: 15, flies: true, clinging: true, dead: true }) === "drop");
  check("climb review: a failed Climb's re-plan words", describeChange({ who: "me", what: "noClimb", height: 5 }) === "It failed its Athletics check to Climb and made no progress (still 5 ft up)." && /still on the ground/.test(describeChange({ who: "me", what: "noClimb", height: 0 })));
  const q = checkPlan({ steps: [{ do: "climb", height: 5 }] }, { actions: 3, strikes: [], targets: {}, me: { square: [1, 1], size: 1, elev: 0 }, speed: 25, holding: [], treesAt: null });
  check("climb review: no tree info says why", !q.ok && /can't work out moves here/.test(q.reason), q.reason);
  check("climb review: the prompt's distance at 60", /15 at 60/.test(promptText()));
}

/* Burrow (0.16.0): Rhea, 2026-11-08: soil, not rock (crag and solid features are rock); unseen while below; Angel judges maps the module can't read.
   Player Core Burrow (Actions ID 2310), burrow Speed (Rules ID 2348), tremorsense (Rules ID 2413), line of effect (Rules ID 2382) */
{
  /* the rock map */
  const terrain = new Array(100).fill(0); terrain[0] = 8; terrain[99] = 9;
  const rock = rockSquares({ grids: { terrain }, things: { outcrops: [{ at: [5, 5], r: 7 }], rocks: [{ at: [2, 8], r: 4, climb: true }, { at: [8, 2], r: 3, climb: false }], stones: [{ at: [0, 9] }], ruins: [{ from: [7, 7], to: [9, 7] }], caves: [{ at: [9, 0] }] } }, 10, 10);
  const R = (i, j) => !!rock[j * 10 + i];
  check("burrow: crag is rock, snow isn't", R(0, 0) && !R(9, 9));
  check("burrow: an outcrop's squares within its radius", R(5, 5) && R(6, 5) && R(5, 4) && !R(7, 5) && R(6, 6) === (Math.hypot(1, 1) <= 1.4));
  check("burrow: a big boulder is rock, a small one isn't", R(2, 8) && !R(8, 2) && !R(3, 9));
  check("burrow: standing stones and ruin walls", R(0, 9) && R(7, 7) && R(8, 7) && R(9, 7) && !R(8, 8));
  check("burrow: a cave mouth and its face", R(9, 0) && R(8, 1) && R(7, 0) && !R(6, 0));
  check("burrow: no read, no rock", rockSquares(null, 4, 4).every(v => v === 0));
  /* the world below ground */
  const soil = (i, j) => !(i === 4 && j <= 3);   /* a rock wall at column 4, rows 0-3 */
  const BW = () => burrowWorld({ cols: 10, rows: 10, terrain: (i, j) => (i === 6 && j === 6 ? null : 1), blocked: (i, j) => i === 2 && j === 2, creature: () => "enemy", wall: () => false }, soil);
  let r = findRoute({ from: [3, 1], to: [5, 1], budget: 60 }, BW()); check("burrow: around a rock wall, under its foot", r.ok && r.route.every(([i, j]) => !(i === 4 && j <= 3)), JSON.stringify(r));
  r = findRoute({ from: [0, 0], to: [3, 0], budget: 30 }, BW()); check("burrow: under creatures and difficult ground at plain cost", r.ok && r.cost === 15, JSON.stringify(r));
  r = findRoute({ from: [3, 1], to: [4, 1], budget: 30 }, BW()); check("burrow: never into rock", !r.ok && r.why === "terrain" && /rock or deep water/.test(routeWords(r, [4, 1], 20, "burrow")), JSON.stringify(r));
  r = findRoute({ from: [1, 1], to: [3, 3], budget: 30 }, BW()); check("burrow: trunks still stop it", r.ok && r.route.every(([i, j]) => !(i === 2 && j === 2)));
  check("burrow: depth costs", BURROW_DEPTH === 5 && burrowVertical(false, true, false) === 5 && burrowVertical(true, false, true) === 5 && burrowVertical(true, true, true) === 0 && burrowVertical(false, false, true) === 10);
  /* the plan check */
  const broute = (f, t, before, o) => { if (o?.kind !== "burrow") return { ok: false, reason: "wrong kind" }; if (o.surface && t[0] === 9 && t[1] === 9) return { ok: false, reason: `another creature is at [9, 9], so it can't come up there.` }; const x = findRoute({ from: f, to: t, budget: 60 }, BW()); return x.ok ? { ok: true, route: x.route, cost: x.cost } : { ok: false, reason: routeWords(x, t, 20, "burrow") }; };
  const bctx = { actions: 3, strikes: [{ id: "jaws", name: "Jaws", reach: 5 }], targets: { E1: { name: "E1", square: [7, 1], size: 1, elev: 0 } }, me: { square: [5, 1], size: 1, elev: 0 }, speed: 25, burrowSpeed: 20, below: false, route: broute, soilAt: sq => soil(sq[0], sq[1]), occupiedAt: sq => sq[0] === 9 && sq[1] === 9, abilities: [], spells: [] };
  let q = checkPlan({ steps: [{ do: "burrow", to: [5, 1] }] }, bctx); check("burrow: down where it stands, 5 ft", q.ok && q.steps[0].cost === 5 && q.steps[0].below && /down under the ground where it stands/.test(describeStep(q.steps[0])), q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [5, 1] }, { do: "strike", item: "jaws", target: "E1" }] }, bctx); check("burrow: no Strike from below", !q.ok && /burrowed under the ground/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [6, 1], up: true }, { do: "strike", item: "jaws", target: "E1" }] }, bctx); check("burrow: dip under, come up next to it, bite", q.ok && q.steps[0].cost === 15 && !q.steps[0].below && /dipping under/.test(describeStep(q.steps[0])), q.reason ?? JSON.stringify(q.steps));
  q = checkPlan({ steps: [{ do: "burrow", to: [9, 1] }] }, bctx); check("burrow: beyond its burrow Speed", !q.ok && /more than its burrow Speed of 20 ft/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [5, 1] }] }, { ...bctx, burrowSpeed: 0 }); check("burrow: no burrow Speed", !q.ok && /no burrow Speed/.test(q.reason));
  q = checkPlan({ steps: [{ do: "burrow", to: [4, 1] }] }, { ...bctx, me: { ...bctx.me, square: [3, 1] } }); check("burrow: never into rock (the check)", !q.ok && /rock or deep water/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [4, 1] }] }, { ...bctx, me: { ...bctx.me, square: [4, 1] } }); check("burrow: not down from rock", !q.ok && /is rock/.test(q.reason), q.reason);
  const below = { ...bctx, below: true, me: { ...bctx.me, elev: -5 } };
  q = checkPlan({ steps: [{ do: "burrow", to: [7, 1] }, { do: "burrow", to: [7, 1], up: true }] }, below); check("burrow: below, on and up in two actions", q.ok && q.steps[0].cost === 10 && q.steps[1].cost === 5 && /coming up/.test(describeStep(q.steps[1])), q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [6, 1], up: true }, { do: "strike", item: "jaws", target: "E1" }] }, below); check("burrow: coming up from below ends the plan (asked again at the surface)", !q.ok && /last step/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [6, 1], up: true }] }, below); check("burrow: up alone from below", q.ok && q.steps[0].fromBelow && !q.steps[0].below, q.reason);
  check("burrow: the surfaced re-plan words", /came up out of the ground/.test(describeChange({ who: "me", what: "surfaced" })));
  q = checkPlan({ steps: [{ do: "burrow", to: [5, 1] }] }, below); check("burrow: already below, nowhere to go", !q.ok && /already below ground/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "stride", to: [6, 1] }] }, below); check("burrow: no Stride below", !q.ok && /burrowed/.test(q.reason));
  q = checkPlan({ steps: [{ do: "delay", after: "E1" }] }, { ...below, fresh: true, order: { E1: "later" } }); check("burrow: Delay still allowed below", q.ok, q.reason);
  q = checkPlan({ steps: [{ do: "none" }] }, below); check("burrow: doing nothing is allowed below", q.ok);
  q = checkPlan({ steps: [{ do: "burrow", to: [9, 9], up: true }] }, { ...below, burrowSpeed: 100 }); check("burrow: can't come up on a creature it knows of", !q.ok && /another creature is at \[9, 9\]/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [9, 9], up: true }] }, { ...below, me: { ...below.me, square: [9, 9] } }); check("burrow: nor straight up into one", !q.ok && /another creature/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [5, 1] }] }, { ...bctx, prone: true }); check("burrow: not while prone", !q.ok && /prone/.test(q.reason));
  q = checkPlan({ steps: [{ do: "burrow", to: [5, 1] }] }, { ...bctx, me: { ...bctx.me, elev: 10 } }); check("burrow: not from up high", !q.ok && /10 ft up/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [5, 1] }] }, { ...bctx, cantMove: "it is grabbed." }); check("burrow: grabbed can't", /grabbed/.test(q.reason));
  q = checkPlan({ steps: [{ do: "burrow", to: [5, 1], up: "yes" }] }, bctx); check("burrow: up is a boolean", !q.ok);
  check("burrow: cleanPlan keeps up", cleanPlan({ steps: [{ do: "burrow", to: [1, 1], up: true }] }).plan.steps[0].up === true && !("up" in cleanPlan({ steps: [{ do: "burrow", to: [1, 1], up: false }] }).plan.steps[0]) && !cleanPlan({ steps: [{ do: "burrow", up: 1 }] }).ok);
  check("burrow: is a move and a step kind", isMove({ do: "burrow" }) && STEP_KINDS.includes("burrow") && COSTS.burrow === 1);
  check("burrow: done words", doneStep({ do: "burrow", to: [5, 1], below: true }, { moved: { to: [5, 1], below: true } }).result === "arrived, below ground" && doneStep({ do: "burrow", to: [6, 1], below: false }, { moved: { to: [6, 1], below: false } }).up === true && /stopped at \[5, 1\], below ground/.test(doneStep({ do: "burrow", to: [6, 1], below: false }, { moved: { to: [5, 1], below: true } }).result));
  check("burrow: going down or up ends Take Cover", endsCover([{ do: "take-cover" }, { do: "burrow", from: [1, 1], to: [1, 1], fromBelow: false, below: true }], { 1: { moved: { to: [1, 1], below: true } } }) === true);
  check("burrow: history line", /below ground/.test(stepResult({ do: "burrow", from: [1, 1], to: [2, 1], below: true }, { moved: { to: [2, 1], cost: 5, below: true } }).text));
  /* perception underground: only tremorsense, only of creatures on the ground */
  const tremor = sensesOf([{ type: "darkvision", acuity: "precise" }, { type: "tremorsense", acuity: "imprecise", range: 30 }]);
  check("burrow: below, tremorsense finds one on the ground", perceiveOne({ senses: tremor, sees: true, heard: true, light: "bright", distance: 20, below: true }).state === "hidden");
  check("burrow: below, nothing out of tremorsense range", perceiveOne({ senses: tremor, sees: true, heard: true, light: "bright", distance: 40, below: true }).state === "unnoticed");
  check("burrow: below, nothing up in the air", perceiveOne({ senses: tremor, sees: true, heard: true, light: "bright", distance: 10, below: true, aloft: true }).state === "unnoticed");
  { const blindT = { senses: tremor, blinded: true, sees: true, heard: false, light: "bright", distance: 10 };
    check("tremorsense: finds one on the ground, never one in the air, and not when the perceiver is in the air (EB-39)", perceiveOne(blindT).state === "hidden" && perceiveOne({ ...blindT, aloft: true }).state === "unnoticed" && perceiveOne({ ...blindT, selfAloft: true }).state === "unnoticed"); }
  check("looks: sight reaches it, or it doesn't (EBS-15)", perceiveOne({ senses: sensesOf([{ type: "scent", acuity: "precise", range: 30 }]), blinded: true, sees: true, heard: true, light: "bright", distance: 10 }).looks === false && perceiveOne({ senses: sensesOf([]), sees: true, heard: true, light: "bright", distance: 10 }).looks === true && perceiveOne({ senses: [], avs: true, stored: "observed" }).looks === true);
  check("burrow: below without tremorsense, only memory", perceiveOne({ senses: sensesOf([{ type: "darkvision" }]), sees: true, heard: true, light: "bright", distance: 5, below: true, known: true }).state === "undetected");
  check("burrow: below, Visioner's stored state doesn't reach it", perceiveOne({ senses: tremor, sees: true, distance: 50, below: true, avs: true, stored: "observed" }).state === "unnoticed");
  /* the ground map marks rock for a burrower */
  const gm = buildModel({ cols: 4, rows: 2, costs: new Array(8).fill(0), occupied: new Array(8).fill(false), entrySquares: [[0, 0]] });
  const g = groundAround(gm, [0, 0], 5, undefined, null, null, (x, y) => x === 2);
  check("burrow: r on the ground map", g.rows[0] === "..r." && /r rock/.test(g.key) && !/r rock/.test(groundAround(gm, [0, 0], 5).key), JSON.stringify(g));
  /* Angel's ground judgment */
  check("burrow: ground all and none", cleanGround({ soil: "all" }).ground.soil === "all" && cleanGround({ soil: "none" }).ground.soil === "none");
  check("burrow: ground rectangles ordered", JSON.stringify(cleanGround({ soil: [[5, 6, 1, 2]] }).ground.soil) === "[[1,2,5,6]]");
  check("burrow: bad ground refused", !cleanGround({ soil: [[1, 2, 3]] }).ok && !cleanGround({ soil: "some" }).ok && !cleanGround([]).ok && !cleanGround({ soil: Array(25).fill([0, 0, 1, 1]) }).ok);
  check("burrow: cleanPlan keeps ground", cleanPlan({ steps: [{ do: "none" }], ground: { soil: [[0, 0, 3, 3]] } }).plan.ground.soil.length === 1 && !cleanPlan({ steps: [{ do: "none" }], ground: { soil: 3 } }).ok);
  check("burrow: the prompt", /"do": "burrow"/.test(promptText()) && /judgeGround/.test(promptText()) && /"soil": "none"/.test(promptText()));
  /* Earth Glide (0.17.0): through rock, stopped by walls that aren't earthen and squares they cross, deep water; where it comes up */
  const ws = wallSquares([{ ax: 4.5, ay: 0, bx: 4.5, by: 3 }], 10, 10); check("glide: a wall's squares", ws[0 * 10 + 4] && ws[2 * 10 + 4] && !ws[4 * 10 + 4] && !ws[0 * 10 + 3] && !ws[0 * 10 + 5]);
  check("glide: a wall along a square edge marks no square", wallSquares([{ ax: 5, ay: 0, bx: 5, by: 3 }], 10, 10).every(v => !v));
  check("glide: line across walls", crossesWalls([{ ax: 5, ay: 0, bx: 5, by: 3 }], [4, 1], [5, 1]) && !crossesWalls([{ ax: 5, ay: 0, bx: 5, by: 3 }], [4, 5], [5, 5]) && crossesWalls([{ ax: 5, ay: 0, bx: 5, by: 3 }], [3, 1], [4, 1], 2));
  check("glide review: a Large creature doesn't straddle a wall, whichever way it was drawn", [[{ ax: 5, ay: 0, bx: 5, by: 12 }], [{ ax: 5, ay: 12, bx: 5, by: 0 }], [{ ax: 5, ay: 0, bx: 5, by: 6 }, { ax: 5, ay: 12, bx: 5, by: 6 }]].every(ws => crossesWalls(ws, [3, 4], [4, 4], 2) && crossesWalls(ws, [2, 4], [3, 4], 2) === false && !crossesWalls(ws, [5, 4], [6, 4], 2)));
  check("glide review: a Large glider routes round a wall drawn in two pieces", (() => { const ws = [{ ax: 5, ay: 0, bx: 5, by: 6 }, { ax: 5, ay: 12, bx: 5, by: 6 }]; const w = glideWorld({ cols: 12, rows: 15, terrain: () => 0, blocked: () => false, creature: () => null, wall: () => false }, () => false, () => false, (a, b) => crossesWalls(ws, a, b, 2)); const r = findRoute({ from: [2, 4], to: [7, 4], size: 2, budget: 400 }, w); return r.ok && r.route.every(([i, j]) => j >= 12 || i + 2 <= 5 || i >= 5); })());
  const edge = [{ ax: 5, ay: 0, bx: 5, by: 3 }], deepAt = (i, j) => i === 7 && j === 7;
  const GW = (walls = edge) => glideWorld({ cols: 10, rows: 10, terrain: () => 1, blocked: () => true, creature: () => "enemy", wall: () => true }, deepAt, (i, j) => i === 2 && j === 2, (a, b) => crossesWalls(walls, a, b));
  r = findRoute({ from: [3, 1], to: [5, 1], budget: 60 }, GW()); check("glide: through rock (a blocked square in the map isn't in its way), round a wall that isn't stone", r.ok && r.route.every(([i, j]) => !(i === 2 && j === 2)) && r.route.some(([, j]) => j >= 3), JSON.stringify(r));
  r = findRoute({ from: [3, 1], to: [5, 1], budget: 60 }, GW([])); check("glide: straight through when the wall is stone", r.ok && r.cost === 10, JSON.stringify(r));
  r = findRoute({ from: [6, 6], to: [7, 7], budget: 60 }, GW([])); check("glide: never into deep water", !r.ok && r.why === "terrain");
  r = findRoute({ from: [1, 1], to: [2, 2], budget: 60 }, GW([])); check("glide: never into a square something wooden crosses", !r.ok && r.why === "blocked");
  r = findRoute({ from: [0, 5], to: [3, 5], budget: 60 }, GW([])); check("glide: under creatures at plain cost", r.ok && r.cost === 15);
  const gctx = { ...bctx, glides: true, soilAt: () => true, surfaceAt: sq => !(sq[0] === 6 && sq[1] === 1) };
  q = checkPlan({ steps: [{ do: "burrow", to: [6, 1], up: true }] }, { ...gctx, below: true }); check("glide: can't come up inside rock", !q.ok && /can't come up at \[6, 1\]: that is solid rock/.test(q.reason), q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [5, 1], up: true }] }, { ...gctx, below: true, me: { square: [5, 1], size: 1, elev: 0 } }); check("glide: comes up on open floor where it is", q.ok && q.steps[0].below === false, q.reason);
  q = checkPlan({ steps: [{ do: "burrow", to: [5, 1] }] }, { ...gctx, soilAt: () => false }); check("glide: the refusal to go down says what stops it", !q.ok && /something it can't glide through/.test(q.reason), q.reason);
  check("glide: walls judgment", cleanWalls({ stone: "all" }).walls.stone === "all" && JSON.stringify(cleanWalls({ stone: [[3, 4, 1, 2]] }).walls.stone) === "[[1,2,3,4]]" && !cleanWalls({ soil: "all" }).ok && /"walls.stone"/.test(cleanWalls({ stone: 3 }).reason));
  check("glide: cleanPlan keeps walls", cleanPlan({ steps: [{ do: "none" }], walls: { stone: "none" } }).plan.walls.stone === "none" && !cleanPlan({ steps: [{ do: "none" }], walls: { stone: "x" } }).ok);
  check("glide: the prompt", /you\.burrow\.glides/.test(promptText()) && /judgeWalls/.test(promptText()) && /"stone": "none"/.test(promptText()) && /doors never count/.test(promptText()));
}
/* ---- the Change button (0.19.0) ---- */
{
  const { CHANGEABLE, NOTE_MAX, applyEdits, changeProblem, editableParts, noteForThinker } = await import("../../scripts/turn.mjs");
  const two = [{ do: "stride", to: [3, 4] }, { do: "strike", item: "jaws", target: "E1" }];
  check("ch: a ready plan can change", changeProblem({ state: "ready", steps: two, pos: 0 }) === null && changeProblem({ state: "held", steps: two, pos: 1 }) === null && changeProblem({ state: "stopped", steps: two, pos: 1, log: { 0: { started: true } } }) === null);
  check("ch: not while running", /Hold first/.test(changeProblem({ state: "running", steps: two })));
  check("ch: not without a plan", /no plan/.test(changeProblem({ state: "requested" })) && /no plan/.test(changeProblem({ state: "done", steps: two })) && /no plan/.test(changeProblem({ state: "saves", steps: two })) && /no turn/.test(changeProblem(null)));
  check("ch: nothing left", /Nothing is left/.test(changeProblem({ state: "ready", steps: two, pos: 2 })));
  check("ch: next step begun", /Step 2 was begun/.test(changeProblem({ state: "stopped", steps: two, pos: 1, log: { 1: { started: true } } })));
  check("ch: one change at a time", /already on its way/.test(changeProblem({ state: "ready", steps: two, ask: { text: "x" } })) && /already/.test(changeProblem({ state: "ready", steps: two, go: true })) && /already/.test(changeProblem({ state: "ready", steps: two, edit: { steps: [] } })));
  check("ch: changeable states", CHANGEABLE.join() === "ready,held,stopped");
  check("ch: parts", editableParts({ do: "strike", item: "jaws", target: "E1" }).join() === "target" && editableParts({ do: "stride", to: [1, 2] }).join() === "to"
    && editableParts({ do: "fly", to: [1, 2], height: 10 }).join() === "to,height" && editableParts({ do: "climb", height: 5 }).join() === "height"
    && editableParts({ do: "seek", at: [1, 2] }).join() === "at" && editableParts({ do: "spell", item: "s", toward: [1, 2] }).join() === "toward"
    && editableParts({ do: "delay", after: "M2" }).join() === "after" && editableParts({ do: "stand" }).length === 0 && editableParts({ do: "ability", item: "a" }).length === 0);
  const ed = applyEdits([{ do: "stride", to: [3, 4], why: "close in" }, { do: "strike", item: "jaws", target: "E1", why: "bite" }, { do: "strike", item: "jaws", target: "E1", why: "again" }], [{ to: [5, 6] }, { remove: true }, { target: "E2", to: [9, 9] }]);
  check("ch: edits applied", ed.length === 2 && ed[0].to.join() === "5,6" && ed[0].why === "changed by the GM" && ed[1].target === "E2" && ed[1].to === undefined && ed[1].why === "changed by the GM", JSON.stringify(ed));
  const same = applyEdits([{ do: "stride", to: [3, 4], why: "close in" }], [{ to: [3, 4] }]);
  check("ch: an unchanged step keeps its why", same[0].why === "close in" && applyEdits([{ do: "stand" }], []).length === 1 && applyEdits([{ do: "stand" }], [{ remove: true }]).length === 0);
  const src = [{ do: "stride", to: [3, 4] }]; applyEdits(src, [{ to: [7, 7] }]); check("ch: edits don't touch the plan they read", src[0].to.join() === "3,4");
  const { nameWords, planPrint } = await import("../../scripts/turn.mjs");
  const people = [{ names: ["Test Hero"], label: "E1" }, { names: ["Valeros", "Valeros (Level 7)", ...nameWords("Valeros (Level 7)")], label: null }, { names: ["Hero"], label: "E9" }, { names: ["Sod Hound"], label: "M2" }, { names: ["Ankhrav"], label: "M1" },
    { names: ["Goblin Warrior"], label: "E2" }, { names: ["Goblin Warrior"], label: "E3" }, { names: ["Wolf"], label: "E4" }, { names: ["Wolf"], label: null }, { names: ["Gamemaster"], label: null }];
  const nt = noteForThinker("  Ankhrav: go for test hero; help the Sod Hound.  ", people);
  check("ch: names become labels", nt.text === "Ankhrav: go for E1; help the M2.".replace("Ankhrav", "M1") && !nt.unknown.length && !nt.ambiguous.length, JSON.stringify(nt));
  const nu = noteForThinker("not Valeros, and not Valeros (Level 7)", people);
  check("ch: an unperceived name is kept and reported, never swapped", nu.text === "not Valeros, and not Valeros (Level 7)" && nu.unknown.join() === "Valeros,Valeros (Level 7)", JSON.stringify(nu));
  check("ch: a user's name is reported", noteForThinker("ask Gamemaster", people).unknown.join() === "Gamemaster");
  const na = noteForThinker("hit the Goblin Warrior, then the Wolf", people);
  check("ch: names that fit several creatures are reported", na.ambiguous.join() === "Goblin Warrior,Wolf" && !na.unknown.length, JSON.stringify(na));
  check("ch: whole words only", noteForThinker("Heroes and Hero", people).text === "Heroes and E9" && noteForThinker("Sod Hounds", people).text === "Sod Hounds");
  check("ch: note trimmed to its limit", noteForThinker("x".repeat(NOTE_MAX + 50)).text.length === NOTE_MAX && noteForThinker("", people).text === "");
  check("ch: name words", nameWords("Valeros (Level 7)").join() === "Valeros" && nameWords("Mira Blackwood").join() === "Mira,Blackwood" && nameWords("Al Bo").length === 0 && nameWords("Al Bo", 2).join() === "Al,Bo");
  check("ch: first names caught", noteForThinker("then Mira", [{ names: ["Mira Blackwood", ...nameWords("Mira Blackwood")], label: null }]).unknown.join() === "Mira");
  /* 0.55.0 (EBS-2, EBS-12): one fold on both sides of the name gate */
  { const pp = [{ names: ["Kyo Tan", ...nameWords("Kyo Tan")], label: "E5" }, { names: ["Amiri"], label: "E2" }, { names: ["Zoë", ...nameWords("Zoë")], label: "E3" }, { names: ["Ivo\u00a0 Dask", ...nameWords("Ivo\u00a0 Dask")], label: null }, { names: ["İlke"], label: "E6" }, { names: ["Teſsa"], label: "E7" }, { names: ["Σάρα"], label: "E8" }];
    check("gate: a three-letter first name in a note is caught (EBS-2)", noteForThinker("Go after Kyo, ignore Amiri", pp).text === "Go after E5, ignore E2");
    check("gate: accents and the decomposed form match (EBS-2)", noteForThinker("then Zoe and Zoe\u0308 and ZOË", pp).text === "then E3 and E3 and E3");
    check("gate: a Turkish dotted capital and a long s match, and nothing throws (EBS-2)", noteForThinker("ilke, then tessa, TESSA", pp).text === "E6, then E7, E7");
    check("gate: a Greek final sigma matches its name (EBS-2)", noteForThinker("hit ΣΆΡΑ now", pp).text === "hit E8 now", noteForThinker("hit ΣΆΡΑ now", pp).text);
    const sp = noteForThinker("leave Ivo  Dask alone", pp), zw = noteForThinker("leave Iv\u200bo be", pp), dg = noteForThinker("Kyo2 first", pp);
    check("gate: odd spaces in a name, a zero-width character in the note, a digit touching the name (EBS-12)", sp.unknown.join() === "Ivo Dask" && zw.unknown.join() === "Ivo" && zw.text === "leave Ivo be" && dg.text === "E52 first", JSON.stringify([sp, zw, dg]));
    const long = noteForThinker("x ".repeat(148) + "Amiri ends it", pp, 300);
    check("gate: a name wholly past the cut isn't reported (review)", noteForThinker("x ".repeat(160) + "Ivo", pp, 300).unknown.length === 0 && noteForThinker("Straße and ıvo", [{ names: ["Strasse", "Ivo"], label: null }]).unknown.join() === "Strasse,Ivo");
    check("gate: a name across the cut is matched before the cut (EBS-12)", !/Ami$|Amir$/.test(long.text) && long.text.length <= 300 && !long.text.includes("Amiri"), long.text.slice(-20));
    check("gate: name words from 3 letters, with the stop list, in both gates (EBS-12)", nameWords("Kyo of the Vale").join() === "Kyo,Vale" && nameWords("Van Der Berg").join() === "Berg"); }
  const pr = { pos: 1, plan: { steps: [{ do: "stand" }, { do: "strike", item: "jaws", target: "E1" }] } };
  check("ch: plan fingerprint", planPrint(pr) === planPrint(structuredClone(pr)) && planPrint(pr) !== planPrint({ ...pr, pos: 2 }) && planPrint(pr) !== planPrint({ pos: 1, plan: { steps: [{ do: "stand" }, { do: "strike", item: "jaws", target: "E2" }] } }));
  check("ch: the note in words", describeChange({ who: "gm", what: "note", text: "go for E1" }) === 'The GM asks for the rest of this turn: "go for E1"' && describeChanges([{ who: "gm", what: "note", text: "flee" }], l => "X", "Wolf").includes('"flee"'));
}
/* the history shows the GM's edits with the presses (0.19.0) */
{
  const t = { labels: { tokA: "M1", tokB: "E1" }, requests: { q1: { round: 1, combatantId: "c1", tokenId: "tokA", at: 1, state: "ready", pos: 0,
    plan: { reason: "bite", steps: [{ do: "strike", item: "jaws", target: "E1" }] }, steps: [{ do: "strike", item: "jaws", itemName: "Jaws", target: "E1", targetName: "E1" }],
    presses: { 5: { do: "Use my changes", user: "Rhea", pos: 0 } }, edits: { 6: { user: "Rhea", pos: 0, before: ["Jaws at E1."], after: ["Jaws at E1, attack 2."] } } } } };
  const h = historyOf(t, { round: 1, turn: 0, current: "c1", order: [{ id: "c1", name: "Wolf", npc: true }] }, { tokA: "Wolf", tokB: "Test Hero" });
  const lines = h[0].turns[0].parts[0].lines.map(l => l.text);
  check("history: an edit line in names after its press", lines.length === 2 && /pressed Use my changes/.test(lines[0]) && lines[1] === "Rhea changed the plan from step 1: Jaws at Test Hero, attack 2. (Was: Jaws at Test Hero.)", JSON.stringify(lines));
  const t2 = structuredClone(t); t2.requests.q1.edits = { 6: { user: "Rhea", pos: 0, before: ["Jaws at E1."], after: [] } };
  const t3 = structuredClone(t); t3.requests.q1.edits = { 6: { user: "Rhea", pos: 0, what: "change", refused: "Step 1: E1 is out of reach." } };
  check("history: a refused change says why, in names", historyOf(t3, { round: 1, turn: 0, current: "c1", order: [{ id: "c1", name: "Wolf", npc: true }] }, { tokA: "Wolf", tokB: "Test Hero" })[0].turns[0].parts[0].lines.at(-1).text === "Rhea's change wasn't used: Step 1: Test Hero is out of reach.");
  check("history: the rest taken out", /took out the rest\./.test(historyOf(t2, { round: 1, turn: 0, current: "c1", order: [{ id: "c1", name: "Wolf", npc: true }] }, { tokA: "Wolf", tokB: "Test Hero" })[0].turns[0].parts[0].lines.at(-1).text));
}
/* ---- player reactions (0.20.0) ---- */
{
  const items = [{ slug: "reactive-strike", name: "Reactive Strike", actionType: "reaction", description: "<p><strong>Trigger</strong> A creature within your reach uses a manipulate action.</p>" },
    { slug: "attack-of-opportunity", name: "Attack of Opportunity", actionType: "reaction" }, { slug: "shield-block", name: "Shield Block", actionType: "reaction" },
    { slug: "opportune-backstab", name: "Opportune Backstab", actionType: "reaction", description: "<p><strong>Trigger</strong> A creature in your melee reach is hit by an ally.</p><hr>" }, { slug: "power-attack", name: "Power Attack", actionType: "action" }];
  const rx = reactionsOf(items);
  check("rx: known and unknown, one Reactive Strike, actions left out", rx.length === 3 && rx.filter(x => x.name === "Reactive Strike").length === 1 && rx.find(x => x.slug === "opportune-backstab")?.known === false && rx.find(x => x.slug === "opportune-backstab").trigger === "A creature in your melee reach is hit by an ally.", JSON.stringify(rx));
  check("rx: a reaction named after an inherited property is unknown and fits nothing, with no throw (EB-26, EBS-13)", reactionsOf([{ slug: "constructor", name: "Constructor", actionType: "reaction" }, { slug: "__proto__", name: "Proto", actionType: "reaction" }, { slug: "tostring", name: "x", actionType: "reaction" }]).every(x => x.known === false) && !fits("constructor", "move", { inReach: true }) && !fits("toString", "hit", { isTarget: true }) && !fits("__proto__", "move", {}));
  check("rx: trigger text", triggerOf("<p><strong>Trigger</strong> An enemy hits you with a melee Strike.</p>") === "An enemy hits you with a melee Strike." && triggerOf("<p>No trigger here</p>") === null);
  check("rx: Reactive Strike gates", ["move", "stay", "manipulate", "ranged"].every(g => fits("reactive-strike", g, { inReach: true })) && !fits("reactive-strike", "move", { inReach: false }) && !fits("reactive-strike", "attack", { inReach: true, isTarget: true }) && !fits("reactive-strike", "hit", { inReach: true, isTarget: true }));
  check("rx: Shield Block needs a raised shield and physical damage", fits("shield-block", "hit", { isTarget: true, shieldRaised: true }, { damageTypes: ["piercing"] }) && !fits("shield-block", "hit", { isTarget: true, shieldRaised: false }) && !fits("shield-block", "hit", { isTarget: true, shieldRaised: true }, { damageTypes: ["fire"] }) && fits("shield-block", "hit", { isTarget: true, shieldRaised: true }, {}) && !fits("shield-block", "hit", { isTarget: false, shieldRaised: true }));
  check("rx: Reactive Shield: melee, a shield not yet raised, the target", fits("reactive-shield", "hit", { isTarget: true, hasShield: true }, { melee: true }) && !fits("reactive-shield", "hit", { isTarget: true, hasShield: true }, { melee: false }) && !fits("reactive-shield", "hit", { isTarget: true, hasShield: true, shieldRaised: true }, { melee: true }) && !fits("reactive-shield", "hit", { isTarget: true, hasShield: false }, { melee: true }));
  check("rx: Nimble Dodge before the attack, the target only", fits("nimble-dodge", "attack", { isTarget: true }) && !fits("nimble-dodge", "attack", { isTarget: false }) && !fits("nimble-dodge", "hit", { isTarget: true }) && KNOWN["nimble-dodge"].ac === 2);
  check("rx: an unknown reaction never fits", !fits("opportune-backstab", "move", { inReach: true, isTarget: true }));
  /* a reactor at [5, 5] with 5-ft reach, and Medium movers walking past it */
  const R = [{ id: "a", pos: [5, 5], span: 1, elev: 0, reach: 5 }];
  check("rx: gate before leaving the first square in reach", JSON.stringify(routeGates([[2, 5], [3, 5], [4, 5], [4, 4], [4, 3], [4, 2]], { size: 1 }, R)) === JSON.stringify([{ k: 2, ids: ["a"] }]));
  check("rx: starting in reach asks before the first square", JSON.stringify(routeGates([[4, 5], [3, 5], [2, 5]], { size: 1 }, R)) === JSON.stringify([{ k: 0, ids: ["a"] }]));
  check("rx: ending in reach asks nothing (that square isn't left)", routeGates([[1, 5], [2, 5], [3, 5], [4, 5]], { size: 1 }, R).length === 0);
  check("rx: once per reactor per move", routeGates([[4, 4], [4, 5], [4, 6], [4, 7]], { size: 1 }, R).length === 1 && routeGates([[4, 4], [4, 5], [4, 6], [4, 7]], { size: 1 }, R, { done: ["a"] }).length === 0);
  check("rx: 10-ft reach two squares off", routeGates([[3, 5], [2, 5], [1, 5]], { size: 1 }, [{ id: "b", pos: [5, 5], span: 1, reach: 10 }])[0]?.k === 0 && routeGates([[2, 5], [1, 5]], { size: 1 }, [{ id: "b", pos: [5, 5], span: 1, reach: 10 }]).length === 0);
  check("rx: height counts (a flier 15 ft up is out of 5-ft reach)", routeGates([[4, 5], [3, 5]], { size: 1, elev: 15 }, R).length === 0 && routeGates([[4, 5], [3, 5]], { size: 1, elev: 5 }, R).length === 1);
  check("rx: two reactors, each at its own square", JSON.stringify(routeGates([[2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [7, 2]], { size: 1 }, [{ id: "a", pos: [3, 3], reach: 5 }, { id: "b", pos: [6, 3], reach: 5 }])) === JSON.stringify([{ k: 0, ids: ["a"] }, { k: 3, ids: ["b"] }]));
  check("rx: degrees", degreeAgainst(20, 10, 20) === 2 && degreeAgainst(19, 10, 20) === 1 && degreeAgainst(30, 10, 20) === 3 && degreeAgainst(10, 5, 20) === 0 && degreeAgainst(19, 20, 20) === 2 && degreeAgainst(22, 1, 20) === 1 && degreeAgainst(31, 20, 20) === 3 && degreeAgainst(5, 1, 30) === 0);
  check("rx: Nimble Dodge turns a bare hit into a miss", degreeAgainst(22, 12, 20) === 2 && degreeAgainst(22, 12, 22 + 1) === 1);
  check("rx: words", gateWords("move", "The Sod Hound", { reaction: "Reactive Strike" }) === "The Sod Hound is moving out of a square in your reach. React with Reactive Strike?" && gateWords("stay", "A creature", { kind: "stands up", reaction: "Reactive Strike" }) === "A creature stands up in your reach. React with Reactive Strike?" && /attacks you/.test(gateWords("attack", "X", { reaction: "Nimble Dodge" })));
  check("rx: her card names the reactor, never you (0.39.2)", gateWords("attack", "Goblin Warrior", { reaction: "Interposing Earth", whom: "Kin" }) === "Goblin Warrior attacks Kin. React with Interposing Earth?" && gateWords("area", "Goblin Pyro", { kind: "Breathe Fire", reaction: "Interposing Earth", whom: "Kin" }) === "Goblin Pyro's Breathe Fire is about to catch Kin in its area. React with Interposing Earth?" && gateWords("manipulate", "Wight", { kind: "casting Fear", reaction: "Reactive Strike", whom: "Val" }) === "Wight uses a manipulate action in reach (casting Fear). React with Reactive Strike?" && gateWords("hit", "Wolf", { reaction: "Shield Block", whom: "Val" }) === "Wolf's Strike hits Val. React with Shield Block?" && /in Val's champion's aura/.test(gateWords("harm", "Wolf", { kind: "Rin (3 damage)", whom: "Val" })) && !/\byou/.test(["move", "stay", "manipulate", "ranged", "attack", "hit", "harm", "area", "cast", "save", "saved"].map(g => gateWords(g, "M", { whom: "Val" })).join(" ")));
  check("rx: finished", finished([{ answer: "pass" }, { answer: "done" }, { answer: "timeout" }]) && !finished([{ answer: "react" }]) && !finished([{ answer: null }]) && finished([]));
  check("rx: waiting for a reaction is a person wait", stallOf({ state: "running", since: 0, react: { key: "move:2" } }, { now: 61000 }) === null && stallOf({ state: "running", since: 0, react: { key: "move:2" } }, { now: 181000 })?.state === "reacting" && stallOf({ state: "running", since: 0 }, { now: 61000 })?.kind === "machine" && /waiting for a reaction/.test(stallWords({ state: "reacting", waited: 190000 })));
  check("rx: countdown for players' rows only (0.20.1)", untilFor([{ to: "gm" }], 20, 1000) === 0 && untilFor([{ to: "gm" }, { to: "player" }], 20, 1000) === 21000 && untilFor([{ to: "player" }], 0, 1000) === 0 && untilFor([], 20, 1000) === 0);
  check("rx: the card counts down only while a player can still answer", countingDown([{ id: "a", to: "player" }, { id: "b", to: "gm" }], {}, 5000, 1000) && !countingDown([{ id: "a", to: "player" }, { id: "b", to: "gm" }], { a: "pass" }, 5000, 1000) && !countingDown([{ id: "a", to: "player" }], {}, 5000, 6000) && !countingDown([{ id: "b", to: "gm" }], {}, 5000, 1000));
  check("rx: answer words", answerWords([{ token: "a", reaction: "Reactive Strike", answer: "done" }, { token: "b", reaction: "Shield Block", answer: "timeout" }], { a: "Valeros", b: "Kyra" }).join("|") === "Valeros used Reactive Strike|Kyra didn't answer in time (Shield Block passed)");
  /* monsters reacting on players' turns (0.21.0) */
  check("mrx: the module runs Reactive Strike under both slugs, nothing else", MONSTER_REACTIONS.includes("reactive-strike") && MONSTER_REACTIONS.includes("attack-of-opportunity") && !MONSTER_REACTIONS.includes("shield-block"));
  check("mrx: a Stride of 20 ft or more on its own turn is sure", moveTrigger({ action: "walk", squares: 4, ownTurn: true })?.sure === true && moveTrigger({ action: "walk", squares: 4 }).gate === "move");
  check("mrx: one walked square on its own turn is a Step, no trigger (q-33)", moveTrigger({ action: "walk", squares: 1 }) === null && moveTrigger({ action: "walk", squares: 1, landSpeed: 25 }) === null && moveTrigger({ action: "walk", squares: 1, stepped: true }) === null);
  check("mrx: one square where a Step can't go is a sure Stride (q-33)", moveTrigger({ action: "walk", squares: 1, difficult: true })?.sure === true && /^strode into difficult terrain/.test(moveTrigger({ action: "walk", squares: 1, difficult: true }).kind) && moveTrigger({ action: "walk", squares: 1, landSpeed: 5 })?.sure === true && /under 10/.test(moveTrigger({ action: "walk", squares: 1, landSpeed: 5 }).kind) && moveTrigger({ action: "walk", squares: 1, strode: true })?.sure === true && moveTrigger({ action: "walk", squares: 1, landSpeed: 10 }) === null);
  check("mrx: 10 or 15 ft in one walk asks Steps or a Stride (q-33)", [2, 3].every(n => { const t = moveTrigger({ action: "walk", squares: n }); return t?.sure === false && t.steps === n && t.gate === "move" && new RegExp(`${n * 5} feet`).test(t.kind) && /Steps don't trigger/.test(t.why); }) && moveTrigger({ action: "walk", squares: 2, stepped: true })?.steps === 2);
  check("mrx: 20 ft, a Stride card, difficult terrain or Speed under 10 makes a walk a sure Stride (q-33)", moveTrigger({ action: "walk", squares: 4 })?.sure === true && !moveTrigger({ action: "walk", squares: 4 }).steps && moveTrigger({ action: "walk", squares: 2, strode: true })?.sure === true && moveTrigger({ action: "walk", squares: 3, difficult: true })?.sure === true && moveTrigger({ action: "walk", squares: 2, landSpeed: 5 })?.sure === true);
  check("mrx: one square by the movement keys stays unsure (q-33)", moveTrigger({ action: "walk", squares: 1, keyboard: true })?.sure === false && /movement keys/.test(moveTrigger({ action: "walk", squares: 1, keyboard: true }).why) && moveTrigger({ action: "walk", squares: 1, keyboard: true, difficult: true })?.sure === true);
  check("mrx: one square outside its own turn is never sure (q-33)", moveTrigger({ action: "walk", squares: 1, ownTurn: false })?.sure === false && /pushed/.test(moveTrigger({ action: "walk", squares: 1, ownTurn: false }).why) && !moveTrigger({ action: "walk", squares: 2, ownTurn: false }).steps);
  check("mrx: the Steps question's words (q-33)", (() => { const q = stepsQuestion(2, ["Goblin Warrior"]), q3 = stepsQuestion(3, ["Goblin Warrior", "Sod Hound"]), q0 = stepsQuestion(2, []);
    return q.lines.join(" ") === "You moved 10 feet, out of the reach of Goblin Warrior. Goblin Warrior can react to a Stride, but not to a Step. Was that two Steps, or a Stride?" && q.steps === "Two Steps" && q.stride === "Stride"
      && /15 feet, out of the reach of Goblin Warrior and Sod Hound\./.test(q3.lines[0]) && q3.steps === "Three Steps" && /^A creature can react/.test(q0.lines[1])
      && stepsQuestion(2, ["a creature", "Goblin Warrior"]).lines[0] === "You moved 10 feet, out of the reach of a creature and Goblin Warrior." && stepsQuestion(2, ["A creature", "Goblin Warrior"]).lines[1].startsWith("A creature and Goblin Warrior can react")
      && stepsQuestion(2, ["Goblin Warrior", "Goblin Warrior", "a creature", "a creature"]).lines[0] === "You moved 10 feet, out of the reach of two Goblin Warriors and two creatures."; })());
  check("mrx: a script's walk of up to three squares is never sure and never asks (0.34.0 review 4)", [1, 2, 3].every(n => { const t = moveTrigger({ action: "walk", squares: n, script: true }); return t?.sure === false && !t.steps && /script/.test(t.why); }));
  check("mrx: the answer's words (q-33)", stepsAnswerWords("steps", "Test Hero", "Test Player", 2) === "No reaction: Test Hero took two Steps, two of Test Hero's actions (Test Player said so)." && stepsAnswerWords("stride", "Test Hero", "Test Player", 3) === "strode 15 feet (Test Player said so)" && /didn't answer whether it was two Steps or a Stride/.test(stepsAnswerWords("timeout", "Test Hero", "Test Player", 2)));
  check("mrx: a Crawl of one square is sure (its own action)", moveTrigger({ action: "crawl", squares: 1 })?.sure === true);
  check("mrx: climb, swim, fly, burrow and leap are move actions", ["climb", "swim", "fly", "burrow", "jump"].every(a => moveTrigger({ action: a, squares: 2 })?.sure === true));
  check("mrx: teleports and no squares left are no trigger", moveTrigger({ action: "blink", squares: 4 }) === null && moveTrigger({ action: "displace", squares: 4 }) === null && moveTrigger({ action: "walk", squares: 0 }) === null);
  check("mrx: a move outside its own turn is never sure", moveTrigger({ action: "walk", squares: 3, ownTurn: false })?.sure === false && /pushed/.test(moveTrigger({ action: "walk", squares: 3, ownTurn: false }).why));
  check("mrx: an unknown movement action is never sure", moveTrigger({ action: "deploy", squares: 3 })?.sure === false);
  check("mrx: a ranged attack roll triggers, a melee one doesn't", cardTrigger({ type: "attack-roll", ranged: true })?.gate === "ranged" && cardTrigger({ type: "attack-roll", ranged: true }).sure === true && cardTrigger({ type: "attack-roll", ranged: false }) === null);
  check("mrx: a spell only through its manipulate trait (Rhea)", cardTrigger({ spell: true, traits: ["concentrate", "manipulate"], name: "Ignition", type: "spell-cast" })?.gate === "manipulate" && cardTrigger({ spell: true, traits: ["concentrate"], name: "Shield" }) === null);
  check("mrx: damage and save cards trigger nothing", cardTrigger({ type: "damage-roll", traits: ["manipulate"] }) === null && cardTrigger({ type: "saving-throw", traits: ["manipulate"] }) === null);
  check("mrx: Interact's card", cardTrigger({ traits: ["manipulate"], slug: "interact", name: "Interact" })?.sure === true && cardTrigger({ traits: ["manipulate"], slug: "interact", name: "Interact" }).gate === "manipulate");
  check("mrx: Release triggers nothing", cardTrigger({ traits: ["manipulate"], slug: "release", name: "Release" }) === null);
  check("mrx: Stand and Drop Prone are move actions that leave no square", cardTrigger({ traits: ["move"], slug: "stand", name: "Stand" })?.gate === "stay" && cardTrigger({ traits: ["move"], slug: "stand" }).kind === "stood up" && cardTrigger({ traits: ["move"], slug: "drop-prone" })?.kind === "dropped prone");
  check("mrx: a Step card marks a Step, a Stride card marks a Stride for the move to come (q-33)", cardTrigger({ traits: ["move"], slug: "step" })?.step === true && cardTrigger({ traits: ["move"], slug: "stride" })?.stride === true && cardTrigger({ traits: ["move"], slug: "crawl" }) === null);
  check("mrx: another move-trait action in reach triggers", cardTrigger({ traits: ["move"], slug: "some-feat", name: "Some Feat" })?.gate === "stay");
  check("mrx: a potion is an Interact, an unknown consumable is unsure", cardTrigger({ consumable: "potion", name: "Healing Potion" })?.sure === true && cardTrigger({ consumable: "talisman", name: "A Talisman" })?.sure === false && cardTrigger({ consumable: true, name: "Something" })?.sure === false && cardTrigger({ consumable: "talisman", traits: ["manipulate"] })?.sure === true);
  check("mrx: a card with no traits triggers nothing", cardTrigger({ name: "Hello" }) === null && cardTrigger({}) === null);
  check("mrx: drawing, stowing and regripping outside its turn are unsure Interacts", equipTrigger({ carry: "worn", hands: 0 }, { carry: "held", hands: 1 }, "Longsword")?.sure === false && /drew or picked up Longsword/.test(equipTrigger({ carry: "worn", hands: 0 }, { carry: "held", hands: 1 }, "Longsword").kind) && /put away/.test(equipTrigger({ carry: "held", hands: 1 }, { carry: "worn", hands: 0 }, "Longsword").kind) && /grip/.test(equipTrigger({ carry: "held", hands: 1 }, { carry: "held", hands: 2 }, "Longsword").kind));
  check("mrx: something coming into a hand on its own turn is a sure Interact; putting away stays unsure (q-33)", equipTrigger({ carry: "worn", hands: 0 }, { carry: "held", hands: 1 }, "Longsword", true)?.sure === true && /drew or picked up Longsword \(an Interact\)/.test(equipTrigger({ carry: "worn", hands: 0 }, { carry: "held", hands: 1 }, "Longsword", true).kind) && equipTrigger({ carry: "stowed", hands: 0 }, { carry: "held", hands: 2 }, "Bow", true)?.sure === true && equipTrigger({ carry: "held", hands: 1 }, { carry: "held", hands: 2 }, "Longsword", true)?.sure === true && equipTrigger({ carry: "held", hands: 1 }, { carry: "worn", hands: 0 }, "Longsword", true)?.sure === false && equipTrigger({ carry: "held", hands: 2 }, { carry: "held", hands: 1 }, "Longsword", true) === null);
  check("mrx: letting go triggers nothing", equipTrigger({ carry: "held", hands: 2 }, { carry: "held", hands: 1 }) === null && equipTrigger({ carry: "held", hands: 1 }, { carry: "dropped", hands: 0 }) === null && equipTrigger({ carry: "held", hands: 1 }, { carry: "held", hands: 1 }) === null);
  check("mrx: Prone off on its own turn with no Stand card is a sure Stand (q-33), with one it is the card's", proneOffTrigger({ ownTurn: true, stood: false })?.sure === true && /stood up/.test(proneOffTrigger({ ownTurn: true, stood: false }).kind) && proneOffTrigger({ ownTurn: true, stood: true }) === null && proneOffTrigger({ ownTurn: false }) === null);
  check("mrx: squares along waypoints", JSON.stringify(squaresAlong([[0, 0], [2, 1], [2, 3]])) === JSON.stringify([[0, 0], [1, 1], [2, 1], [2, 2], [2, 3]]) && squaresAlong([[4, 4]]).length === 1 && squaresAlong([]).length === 0 && squaresAlong([[1, 1], [1, 1]]).length === 1);
  check("mrx: the route test finds the monster a move leaves", routeGates(squaresAlong([[4, 5], [1, 5]]), { size: 1 }, [{ id: "m", pos: [5, 5], span: 1, reach: 5 }])[0]?.k === 0 && routeGates(squaresAlong([[1, 5], [4, 5]]), { size: 1 }, [{ id: "m", pos: [5, 5], span: 1, reach: 5 }]).length === 0);
  check("mrx: the best melee Strike that reaches", reactionStrike([{ id: "bow", ranged: true, mod: 12 }, { id: "jaws", reach: 5, mod: 7 }, { id: "tail", reach: 10, mod: 5 }], 5)?.id === "jaws" && reactionStrike([{ id: "jaws", reach: 5, mod: 7 }, { id: "tail", reach: 10, mod: 5 }], 10)?.id === "tail" && reactionStrike([{ id: "bow", ranged: true, mod: 12 }], 5) === null);
  check("mrx: the card's words", offerWords({ monster: "Goblin", target: "Valeros", strike: "Dogslicer", kind: "left a square", sure: true }) === "Goblin can make a Reactive Strike (Dogslicer) at Valeros: Valeros left a square in its reach.");
  check("mrx: an unsure offer says why", /Not certain\. It moved one square/.test(offerWords({ monster: "Goblin", target: "Valeros", kind: "moved one square", sure: false, why: "It moved one square: a Step doesn't trigger this, a Stride does." })));
  { const interact = `<h4 class="action">\n    <strong>Interact</strong>        <span class="action-glyph larger">1</span>\n</h4>\n<div class="tags" data-tooltip-class="pf2e">\n        <span class="tag" data-slug="manipulate" data-tooltip="PF2E.TraitDescriptionManipulate">Manipulate</span>\n</div>`, rc = readCard(interact);
    check("mrx: PF2e's Interact card reads as a manipulate action called interact", rc.title === "Interact" && rc.slug === "interact" && rc.traits.join() === "manipulate" && rc.itemCard === false && cardTrigger({ type: null, ...rc, name: rc.title })?.gate === "manipulate");
    const stand = readCard(interact.replace("Interact", "Stand").replace(/manipulate/g, "move").replace("Manipulate", "Move"));
    check("mrx: the Stand card reads as a move action that leaves no square", stand.slug === "stand" && cardTrigger({ type: null, ...stand })?.kind === "stood up");
    check("mrx: a two-word title is sluggified", readCard(`<h4 class="action"> <strong>Drop Prone</strong></h4>`).slug === "drop-prone");
    check("mrx: a check's action comes from its option, so a Climb roll isn't a second trigger", readCard("", ["action:climb", "self:trait:human"], ["move"]).slug === "climb" && cardTrigger({ type: "skill-check", ...readCard("", ["action:climb"], ["move"]) }) === null);
    check("mrx: a spell's traits come from its origin options", readCard("", ["origin:item:type:spell", "origin:item:slug:ignition", "origin:item:trait:attack", "origin:item:trait:manipulate"]).traits.includes("manipulate") && readCard("", ["origin:item:slug:ignition"]).slug === "ignition");
    check("mrx: an item shown in chat is told from one used", readCard(`<div class="pf2e chat-card item-card" data-item-id="x"><header></header></div>`).itemCard === true && readCard(`Uses Healing Potion`).itemCard === false); }
  { const hist = historyOf({ requests: { t1: { state: "done", round: 1, turn: 0, combatantId: "w", tokenId: "tw", at: 5, steps: [], log: {} }, rx: { state: "done", round: 1, turn: 1, combatantId: "w", tokenId: "tw", turnOf: "v", at: 9, reaction: { by: "tv", kind: "left a square", auto: false }, steps: [{ do: "strike", item: "jaws", itemName: "Jaws", target: "T", targetName: "Valeros", variant: 0 }], log: { 0: { started: true, attack: { degree: 2 } } }, labels: { T: "tv" }, pos: 1 } } }, { round: 1, turn: 1, order: [{ id: "w", name: "Wolf", npc: true }, { id: "v", name: "Valeros", npc: false }] }, { tw: "Wolf", tv: "Valeros" });
    const e = hist[0]?.turns.find(x => x.reaction);
    check("mrx: the history lists a reaction as its own entry with its Strike, after the turn it happened on", !!e && e.angel === true && e.combatantId === null && e.parts.length === 1 && /Wolf: a Reactive Strike on Valeros's turn \(Valeros left a square\)/.test(e.name) && hist[0].turns.length === 2 && hist[0].turns.indexOf(e) === 1); }
  check("mrx: a reaction is never the turn's request", currentOf({ a: { state: "ready", round: 2, combatantId: "c1", reaction: { by: "t" } } }, 2, "c1") === null && currentOf({ a: { state: "ready", round: 2, combatantId: "c1" } }, 2, "c1")?.id === "a");
  check("mrx: a reaction's note isn't the last turn's note", latestNote({ a: { state: "done", at: 1, note: "turn" }, b: { state: "done", at: 2, note: "reaction", reaction: { by: "t" } } })?.note === "turn");
}
/* the group ticks (0.22.0) */
{ const R = (id, kind, o = {}) => ({ id, name: `${kind} ${id}`, kind, party: false, run: false, auto: false, ...o });
  const pack = [R("a", "Wolf", { run: true }), R("b", "Wolf"), R("c", "Goblin Warrior", { run: true, auto: true }), R("d", "Goblin Warrior", { run: true, auto: true }), R("e", "Ogre"), R("p", "Fighter", { party: true, run: true })];
  const g = tickGroups(pack), by = k => g.find(x => x.key === k);
  check("group tick: all first, then kinds of two or more", g.map(x => x.key).join("|") === "all|kind:Wolf|kind:Goblin Warrior");
  check("group tick: the party member is in no group", by("all").ids.join("") === "abcde" && !g.some(x => x.ids.includes("p")));
  check("group tick: states", by("all").run === "some" && by("all").auto === "some" && by("kind:Wolf").run === "some" && by("kind:Wolf").auto === "none" && by("kind:Goblin Warrior").run === "all" && by("kind:Goblin Warrior").auto === "all");
  check("group tick: labels", by("all").label === "All monsters" && by("kind:Wolf").label === "Wolf");
  check("group tick: one kind only gives the all row", tickGroups([R("a", "Wolf"), R("b", "Wolf")]).map(x => x.key).join() === "all");
  check("group tick: one monster gives no row", !tickGroups([R("a", "Wolf")]).length && !tickGroups([R("a", "Wolf"), R("p", "Fighter", { party: true })]).length && !tickGroups(null).length);
  check("group tick: every kind single gives only the all row", tickGroups([R("a", "Wolf"), R("b", "Ogre")]).map(x => x.key).join() === "all");
  check("group tick: a kind falls back to the name", tickGroups([{ id: "a", name: "Rat" }, { id: "b", name: "Rat" }, { id: "c", name: "Bat" }]).map(x => x.key).join("|") === "all|kind:Rat");
  check("group tick: changes only the ones that differ", groupChanges(by("all").ids, pack, "run", true).join("") === "be" && groupChanges(by("all").ids, pack, "run", false).join("") === "acd" && !groupChanges(by("kind:Goblin Warrior").ids, pack, "auto", true).length);
  check("group tick: never a party member or a stranger", !groupChanges(["p", "zz"], pack, "run", false).length && !groupChanges(null, pack, "run", true).length); }
/* canvasReady goes through Hooks.call: a handler that returns false stops every later module's handler (0.2.4 did exactly that) */
/* 0.57.0 (EB-30): every script file, a handler written inline or passed by name, and a hook named by a variable (a loop) */
{ const dir = path.resolve(HERE, "../../scripts"), files = fs.readdirSync(dir, { recursive: true }).filter(f => String(f).endsWith(".mjs")).map(String);
  let seen = 0;
  for (const f of files) { const src = fs.readFileSync(path.join(dir, f), "utf8");
    for (const m of src.matchAll(/Hooks\.(?:on|once)\(\s*([^,]+?),\s*((?:async\s*)?(?:\([^)]*\)|\w+)\s*=>\s*(\S)|(?:this\.)?([A-Za-z_$][\w$]*)\s*\))/g)) { seen++;
      if (m[3]) { check(`hook ${m[1]} in ${f} returns nothing`, m[3] === "{", m[0]); continue; }
      const name = m[4], def = new RegExp(`\\b${name}\\s*=\\s*(?:async\\s*)?(?:\\([^)]*\\)|\\w+)\\s*=>\\s*(\\S)`).exec(src);
      check(`hook ${m[1]} in ${f}: its handler ${name} returns nothing`, def ? def[1] === "{" : new RegExp(`function\\s+${name}\\s*\\(`).test(src), m[0]); } }
  check("hook guard: it found the module's hooks (48 in 0.57.0)", seen >= 40, seen); }
/* the layouts for the contact sheet: written only when asked (`node tools/test/unit.mjs --layouts`, then `python3 tools/test/contact.py`) (0.57.0, EB-30) */
if (process.argv.includes("--layouts")) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, "layouts.json"), JSON.stringify(out)); }

/* ---- monster minds (0.24.0): lines, layers, the kind's key, the packet gate, the library file ---- */
{
  const M = await import(pathToFileURL(path.join(HERE, "../../scripts/minds.mjs")).href), { cleanBrief: cb } = await import(pathToFileURL(path.join(HERE, "../../scripts/brief.mjs")).href);
  const { noteForThinker: nft } = await import(pathToFileURL(path.join(HERE, "../../scripts/turn.mjs")).href);
  /* lines */
  check("mind line: her words as a string", JSON.stringify(M.cleanLine("goesFor", " the  wounded ")) === '{"text":"the wounded","by":"gm"}');
  check("mind line: a pick with words, and whose", JSON.stringify(M.cleanLine("mind", { pick: "cunning", text: "sly", by: "angel", at: 5 })) === '{"pick":"cunning","text":"sly","by":"angel","at":5}');
  check("mind line: an unknown pick is dropped, a pick on a free line too", M.cleanLine("mind", { pick: "genius" }) === null && !("pick" in M.cleanLine("fightsBy", { pick: "cunning", text: "x" })));
  check("mind line: nothing said is no line, an unknown line is none", M.cleanLine("goesFor", "  ") === null && M.cleanLine("mood", "x") === null && M.cleanLine("goesFor", null) === null);
  check("mind line: deliberately blank is kept as blank", JSON.stringify(M.cleanLine("givesUp", { blank: true, text: "ignored" })) === '{"blank":true,"by":"gm"}');
  check("mind line: caps", M.cleanLine("goesFor", "x".repeat(5000)).text.length === M.CAPS.store && M.cleanLine("notes", "x".repeat(5000)).text.length === M.CAPS.storeNotes);
  check("mind lines: the library never keeps what it knows of its enemies", !("knows" in M.cleanLines({ knows: "the wizard is weak", goesFor: "a" }, { library: true })) && "knows" in M.cleanLines({ knows: "x" }));
  /* the kind's key */
  check("kind: a compendium creature goes by its source", M.kindKey({ source: "Compendium.pf2e.pathfinder-monster-core.Actor.abc", name: "Wolf", level: 1 }) === "src:Compendium.pf2e.pathfinder-monster-core.Actor.abc");
  check("kind: Elite and Weak are the base kind", M.kindKey({ name: "Elite Bandit", level: 3, adjustment: "elite" }) === M.kindKey({ name: "Bandit", level: 2 }) && M.kindKey({ name: "Weak Bandit", level: 1, adjustment: "weak" }) === "name:bandit|2");
  check("kind: two creatures of one name and different levels differ; a world actor's own id is no source", M.kindKey({ name: "Bandit", level: 2 }) !== M.kindKey({ name: "Bandit", level: 5 }) && M.kindKey({ source: "Actor.xyz", name: "Bandit", level: 2 }) === "name:bandit|2");
  check("kind: a name that only starts with Elite keeps it", M.baseName("Elite Guard", null) === "Elite Guard" && M.baseName("Elite Guard", "elite") === "Guard");
  /* the stat block */
  const sb = (traits, int, abilities = []) => { const r = M.fromStatBlock({ traits, int, abilities }); return `${r.mind.pick}/${r.discipline.pick}/${r.mind.by}`; };
  check("stat block: mindless", sb(["undead", "mindless"], -5) === "mindless/none/module");
  check("stat block: an animal is Pack, with Pack Attack or without (Rhea, R3-11)", sb(["animal"], -4) === "animal/pack/module" && sb(["animal"], -4, ["Pack Attack", "Knockdown"]) === "animal/pack/module");
  check("stat block: simple, cunning, tactician by Intelligence", sb([], -2) === "simple/loose/module" && sb([], 0) === "cunning/loose/module" && sb([], 2) === "cunning/loose/module" && sb([], 3) === "tactician/trained/module" && sb([], null) === "simple/loose/module");
  /* layers */
  const L = (from, lines, name) => ({ from, lines: M.cleanLines(lines), ...(name ? { name } : {}) });
  const people = L("people", { mind: { pick: "cunning" }, goesFor: "the smallest", fightsBy: "swarm", givesUp: "when badly hurt" }, "Goblins"), kind = L("kind", { goesFor: "whatever burns", givesUp: { blank: true } }, "Goblin Pyro");
  const stat = { from: "statblock", lines: M.fromStatBlock({ int: -1 }) }, enc = L("encounter", { notes: "hold the bridge", knows: "the basics" });
  let a = M.assemble([stat, people, kind, enc]);
  check("layers: the most specific that speaks wins, line by line", a.lines.goesFor.text === "whatever burns" && a.lines.goesFor.from === "kind" && a.lines.goesFor.name === "Goblin Pyro" && a.lines.fightsBy.from === "people" && a.lines.notes.from === "encounter" && a.lines.mind.from === "people" && a.lines.discipline.from === "statblock");
  check("layers: a blank line stops the ones below", !("givesUp" in a.lines));
  check("layers: order given doesn't matter", JSON.stringify(M.assemble([enc, kind, people, stat])) === JSON.stringify(a));
  const own = L("own", { goesFor: "the one who killed its brother", mind: { pick: "simple" } });
  a = M.assemble([stat, people, kind, enc, own]);
  check("layers: a monster with its own profile stops following its kind's", a.own && a.lines.goesFor.from === "own" && !("fightsBy" in a.lines) && !("notes" in a.lines) && a.lines.mind.pick === "simple" && a.lines.discipline.from === "statblock");
  a = M.assemble([stat, people, own, L("fight", { givesUp: "now: its leader fell" })]);
  check("layers: what was agreed in this fight is on top, even of its own", a.lines.givesUp.from === "fight" && a.lines.goesFor.from === "own");
  check("layers: nothing but the stat block still gives a Mind", M.assemble([stat]).lines.mind.pick === "cunning" && Object.keys(M.assemble([]).lines).length === 0);
  /* words and the packet */
  check("words: a pick's label, then her words", M.lineWords("mind", { pick: "cunning", text: "and patient" }) === "Cunning. and patient" && M.lineWords("mind", { pick: "animal", text: "" }) === "Animal" && M.lineWords("goesFor", { text: "the nearest" }) === "the nearest");
  const party = [{ names: ["Valeros", "Val"], label: null }, { names: ["Merisiel"], label: "E2" }, { names: ["Kyra"], label: "E3" }, { names: ["Kyra"], label: "E4" }];
  a = M.assemble([stat, L("encounter", { goesFor: "Merisiel first, she killed the chief", notes: "Rush Valeros at the fallen tree", fightsBy: "from the trees", knows: "Kyra heals" })]);
  let p = M.forPacket(a, party);
  check("packet: a perceived name becomes its label", p.mind.goesFor === "E2 first, she killed the chief");
  { const ans = M.stampBrief(M.withoutBy({ creatures: [{ name: "Wolf", mind: { notes: { text: "angel's", by: "gm" } } }] }), "angel"), old = { creatures: [{ name: "Wolf", mind: { notes: { text: "hers", by: "gm" } } }] };   /* 0.55.0 (EBS-14) */
    const merged = M.mergeBrief(old, ans, { by: "angel" });
    check("ask: an answer's line that says it is the GM's is Angel's, and doesn't replace hers", ans.creatures[0].mind.notes.by === "angel" && merged.brief.creatures[0].mind.notes.text === "hers" && merged.skipped.length === 1, JSON.stringify(merged)); }
  { const other = M.assemble([L("encounter", { pronoun: { pick: "other", text: "Kyra / Vale" } })]), fine = M.assemble([L("encounter", { pronoun: { pick: "other", text: "xe/xem/xyr" } })]);   /* 0.55.0 (EBS-3) */
    check("packet: a pronoun line of the GM's own words that holds a party member's name falls back; other words go", M.forPacket(other, party).mind.pronoun === "they/them/their" && M.forPacket(fine, party).mind.pronoun === "xe/xem/xyr" && M.pronounForms({ pick: "other", text: "Kyra/Vale" }, party) === null && M.pronounForms({ pick: "she" }, party).they === "she"); }
  check("packet: a line naming someone it doesn't perceive is held back whole", !("notes" in p.mind) && p.held.some(h => h.key === "notes" && h.unknown.includes("Valeros")));
  check("packet: a name that fits two it perceives is held back too", !("knows" in p.mind) && p.held.some(h => h.key === "knows" && h.ambiguous.includes("Kyra")));
  check("packet: fixed order, picks' ids alongside, no name of a party member anywhere", JSON.stringify(Object.keys(p.mind)) === '["pick","pronoun","mind","goesFor","fightsBy","discipline"]' && p.mind.pronoun === "they/them/their" && !("pronoun" in p.mind.pick) && p.mind.pick.mind === "cunning" && p.mind.pick.discipline === "loose" && !/Valeros|Merisiel|Kyra/.test(JSON.stringify(p.mind)));
  check("packet: the same profile twice is the same bytes", JSON.stringify(M.forPacket(a, party).mind) === JSON.stringify(p.mind));
  a = M.assemble([L("encounter", { mind: { pick: "tactician", text: "trained by Valeros" } })]); p = M.forPacket(a, party);
  check("packet: a held line with a pick keeps the pick, never the words", p.mind.mind === "Trained tactician" && p.held.length === 1);
  a = M.assemble([L("encounter", { goesFor: "g".repeat(590), notes: "n".repeat(1900) })]); p = M.forPacket(a, []);
  check("packet: caps per line and for notes", p.mind.goesFor.length === M.CAPS.send && p.mind.notes.length === M.CAPS.sendNotes);
  check("packet: nothing to say is no mind", M.forPacket(M.assemble([]), party).mind === null && M.forPacket(M.assemble([L("encounter", { notes: "ask Valeros" })]), party).mind === null);
  check("the note gate still cuts a GM's note at 300 and takes a longer text when asked", nft("x".repeat(900), []).text.length === 300 && nft("x".repeat(900), [], 600).text.length === 600);
  /* warnings at save */
  let w = M.lineWarnings("Rush Valeros, his AC is 18", party);
  check("warn: a party member's name and a number off a sheet", w.names.includes("Valeros") && w.stats === true);
  w = M.lineWarnings("Swarm the smallest, never a fair fight", party);
  check("warn: nothing to warn of", w.names.length === 0 && w.stats === false);
  check("warn: 'level ground' and 'will' aren't stat words, 'level 3' and 'Will save' are", !M.lineWarnings("fights on level ground at will", []).stats && M.lineWarnings("they are level 3", []).stats && M.lineWarnings("weak Will save", []).stats);
  /* whose words: Angel never replaces hers unasked */
  let r = M.applyLines({ goesFor: { text: "hers", by: "gm" }, fightsBy: { text: "angel's", by: "angel" } }, { goesFor: "new", fightsBy: "newer", givesUp: "never" }, { by: "angel" });
  check("whose: Angel's write leaves the GM's line and says so", r.lines.goesFor.text === "hers" && r.skipped.join() === "goesFor" && r.lines.fightsBy.text === "newer" && r.lines.givesUp.by === "angel");
  r = M.applyLines({ goesFor: { text: "hers", by: "gm" } }, { goesFor: "new" }, { by: "angel", force: true, now: 77 });
  check("whose: asked to, Angel replaces it; the time is stamped", r.lines.goesFor.text === "new" && r.lines.goesFor.by === "angel" && r.lines.goesFor.at === 77 && !r.skipped.length);
  r = M.applyLines({ goesFor: { text: "hers", by: "gm" }, notes: { text: "a", by: "angel" } }, { goesFor: null, notes: null }, { by: "angel" });
  check("whose: taking a line away follows the same rule", r.lines.goesFor?.text === "hers" && !("notes" in r.lines) && r.skipped.join() === "goesFor");
  r = M.applyLines({ goesFor: { text: "angel's", by: "angel" } }, { goesFor: "mine now", knows: "x" }, { by: "gm", library: true });
  check("whose: the GM replaces anything; a library write drops knows", r.lines.goesFor.by === "gm" && !("knows" in r.lines));
  /* save to library, line by line */
  const ch = M.libraryChanges(M.cleanLines({ goesFor: "the wounded", fightsBy: "swarm", knows: "secret", notes: "n", givesUp: { blank: true } }), M.cleanLines({ fightsBy: "swarm", goesFor: "the nearest" }));
  check("library preview: only lines that differ, never knows, never a blank", ch.map(c => c.key).join() === "goesFor,notes" && ch[0].from === "the nearest" && ch[0].to === "the wounded");
  /* entries and the library file */
  const e1 = M.cleanEntry({ type: "people", name: "Goblins", lines: { mind: { pick: "cunning" }, knows: "no" } }), e2 = M.cleanEntry({ type: "kind", key: "name:goblin-pyro|1", name: "Goblin Pyro", people: "people:goblins", lines: { goesFor: "whatever burns" } });
  check("entry: a people's key from its name, a kind names its people, knows never stored", e1.key === "people:goblins" && e1.people === null && !("knows" in e1.lines) && e2.people === "people:goblins" && e1.schema === 2);
  check("entry: no name or no key is no entry; a people can't have a people", M.cleanEntry({ type: "kind", name: "x" }) === null && M.cleanEntry({ type: "people", key: "people:a" }) === null && M.cleanEntry({ type: "people", name: "A", people: "people:b" }).people === null);
  const file = M.exportData([e2, e1], 123);
  check("library file: marked, versioned, sorted", file.what === "minds-library" && file.schema === 2 && file.exported === 123 && file.entries.map(e => e.key).join() === "name:goblin-pyro|1,people:goblins");
  let plan = M.importPlan([e1], file);
  check("import: match and new", plan.ok && plan.rows.find(x => x.entry.key === e1.key).status === "match" && plan.rows.find(x => x.entry.key === e2.key).status === "new");
  plan = M.importPlan([M.cleanEntry({ ...e2, lines: { goesFor: "the nearest" } }), e1], file);
  check("import: a collision shows both", plan.rows.find(x => x.entry.key === e2.key).status === "collision" && plan.rows.find(x => x.entry.key === e2.key).mine.lines.goesFor.text === "the nearest");
  check("import: who wrote a line or when doesn't make a collision", M.importPlan([M.cleanEntry({ ...e2, lines: { goesFor: { text: "whatever burns", by: "angel", at: 9 } } })], file).rows[0].status === "match");
  check("import: a newer schema or another file is refused", !M.importPlan([], { ...file, schema: 3 }).ok && M.importPlan([], { ...file, schema: 1 }).ok && !M.importPlan([], { what: "other", entries: [] }).ok && !M.importPlan([], null).ok);
  /* the brief carries the encounter layer */
  const b = cb({ creatures: [{ name: "Goblin Warrior", count: 4, tactics: "old tactics", mind: { goesFor: "the wounded", knows: "the basics", junk: "x" }, own: { 2: { goesFor: "the dwarf" }, 9: { goesFor: "out of range" }, x: {} }, band: "warband", leader: true }, { name: "Wolf", mind: { notes: "kept" }, tactics: "ignored: the row has notes" }] });
  check("brief: a row's mind, cleaned", b.creatures[0].mind.goesFor.text === "the wounded" && b.creatures[0].mind.knows.text === "the basics" && !("junk" in b.creatures[0].mind) && b.creatures[0].mind.notes.text === "old tactics");
  check("brief: single monsters' own profiles by their number, in range only", Object.keys(b.creatures[0].own).join() === "2" && b.creatures[0].own[2].goesFor.text === "the dwarf");
  check("brief: a row's band becomes a band, and an old leader mark its first monster (0.26.0)", b.creatures[0].band === "warband" && !("leader" in b.creatures[0]) && b.creatures[1].band === "" && b.bands.length === 1 && b.bands[0].key === "warband" && b.bands[0].leader.row === 0 && b.bands[0].leader.n === 0);
  check("brief: a row's own notes win over old tactics text", b.creatures[1].mind.notes.text === "kept");
  check("brief: cleaning twice changes nothing", JSON.stringify(cb(b)) === JSON.stringify(b));
  /* the review's findings (0.24.0) */
  a = M.assemble([L("encounter", { goesFor: "x".repeat(225) + " Valeros is the one" })]); p = M.forPacket(a, party);
  check("review 1: a name at the cap is never sent in part", !/Valer/.test(JSON.stringify(p.mind ?? {})) && M.cleanLine("goesFor", "x".repeat(236) + " Valeros").text === "x".repeat(236));
  check("review 1: the gate reads the whole text before the cap", M.forPacket({ lines: { notes: { text: "y ".repeat(310) + "ask Valeros", by: "gm" } } }, party).held.some(h => h.key === "notes"));
  check("review 1: a cut falls at a word's end", M.cutWords("alpha beta gamma", 12) === "alpha beta" && M.cutWords("short", 12) === "short" && M.cutWords("x".repeat(30), 12).length === 12);
  check("review 2: a short first name, a surname, an ally's name word", M.namesFor("Kai Stormwind").join() === "Kai Stormwind,Kai,Stormwind" && M.namesFor("Captain Mirela", 4).includes("Mirela") && !M.namesFor("Ed of the Vale", 3).includes("the") && !M.namesFor("Ed of the Vale", 3).includes("of") && M.namesFor("Valeros (Level 7)").join() === "Valeros (Level 7),Valeros");
  p = M.forPacket(M.assemble([L("encounter", { goesFor: "Kai first; Kai's shield arm is weak" })]), [{ names: M.namesFor("Kai Stormwind"), label: null }]);
  check("review 2: a line using only the short first name is held", p.mind === null && p.held[0].unknown.includes("Kai"));
  r = M.applyLines({ goesFor: { text: "hers", by: "gm" } }, { goesFor: { text: "angel wrote", by: "gm" }, notes: { text: "n", by: "gm" } }, { by: "angel" });
  check("review 3: a line can't claim to be the GM's", r.lines.goesFor.text === "hers" && r.skipped.join() === "goesFor" && r.lines.notes.by === "angel");
  r = M.applyLines({}, { goesFor: { text: "moved", by: "angel" } }, { by: "gm", keepBy: true });
  check("review 3: lines moved between layers keep whose they were", r.lines.goesFor.by === "angel");
  const sb2 = cb(M.stampBrief({ creatures: [{ name: "Wolf", tactics: "circle", mind: { goesFor: "the wounded", fightsBy: { text: "hers", by: "gm" } }, own: { 0: { givesUp: "never" } } }] }));
  check("review 3: a chat's brief is Angel's unless it says it is hers", sb2.creatures[0].mind.goesFor.by === "angel" && sb2.creatures[0].mind.notes.by === "angel" && sb2.creatures[0].mind.fightsBy.by === "gm" && sb2.creatures[0].own[0].givesUp.by === "angel");
  check("review 8: what is stored is what is sent", M.CAPS.store === M.CAPS.send && M.CAPS.storeNotes === M.CAPS.sendNotes);
  check("review 11: a name of punctuation alone is no entry; a pick alone replaces the whole line", M.cleanEntry({ type: "people", name: "!!!" }) === null && M.applyLines({ mind: { pick: "cunning", text: "patient", by: "gm" } }, { mind: { pick: "simple" } }, { by: "gm" }).lines.mind.text === "");
}
/* ---------- fight memory (0.25.0): the notebook's rules ---------- */
{
  const Mem = await import("../../scripts/memory.mjs");
  const W = (id, o = {}) => ({ id, isActor: false, isTarget: false, actorIs: "enemy", targetIs: "self", actor: { state: "observed", label: "E1" }, target: { state: "self", label: "M1" }, knows: [], ...o });
  const stamp = { round: 2, at: 1000 };
  let out = Mem.witnessLines({ kind: "damage", amount: 12, max: 30, actor: true, iwr: [], types: [] }, [W("m1", { isTarget: true })], stamp);
  check("memory: a hit names who it saw and how bad against its own HP", out.length === 1 && out[0].id === "m1" && out[0].line.k === "hurt" && out[0].line.a === "E1" && out[0].line.s === 3 && out[0].line.r === 2 && out[0].line.at === 1000);
  check("memory: severity is against its own hit points", Mem.severity(2, 30) === 1 && Mem.severity(3, 30) === 2 && Mem.severity(9, 30) === 3 && Mem.severity(5, 0) === 3);
  out = Mem.witnessLines({ kind: "damage", amount: 5, max: 30, actor: true }, [W("m1", { isTarget: true, actor: { state: "hidden", label: null } }), W("m2", { isTarget: true, actor: { state: "undetected", label: null } })], stamp);
  check("memory: one it only heard is someone it couldn't see; one it didn't detect is something unseen", out[0].line.a === Mem.UNSEEN && out[1].line.a === Mem.UNKNOWN);
  out = Mem.witnessLines({ kind: "damage", amount: 5, max: 30, actor: false }, [W("m1", { isTarget: true })], stamp);
  check("memory: damage with no source is unsure and names nobody", out[0].line.sure === 0 && !("a" in out[0].line) || out[0].line.a == null);
  out = Mem.witnessLines({ kind: "damage", amount: 2, max: 30, actor: false, persistent: "acid" }, [W("m1", { isTarget: true })], stamp);
  check("memory: persistent damage says its kind, not who", out[0].line.p === "acid" && out[0].line.a == null && out[0].line.sure !== 0);
  /* weakness and resistance: only of an enemy it saw, from the outcome */
  const iwr = [{ category: "resistance", type: "fire", adjustment: -5 }, { category: "weakness", type: "slashing", adjustment: 5 }, { category: "immunity", type: "mental" }];
  out = Mem.witnessLines({ kind: "damage", amount: 3, max: 50, actor: true, iwr, types: ["fire"] }, [W("att", { isActor: true, actorIs: "self", targetIs: "enemy", actor: { state: "self", label: "M1" }, target: { state: "observed", label: "E2" } }), W("by", { actorIs: "ally", targetIs: "enemy", actor: { state: "observed", label: "M1" }, target: { state: "observed", label: "E2" } }), W("blind", { actorIs: "ally", targetIs: "enemy", actor: { state: "observed", label: "M1" }, target: { state: "hidden", label: null } }), W("pcside", { actorIs: "enemy", targetIs: "ally", actor: { state: "observed", label: "E9" }, target: { state: "observed", label: "M7" } })], stamp);
  check("memory: what was applied to an enemy it saw, in words", out.filter(x => x.id === "att").map(x => `${x.line.k}:${x.line.t}:${x.line.d}`).join() === "resist:E2:fire,weak:E2:slashing,immune:E2:mental" && out.filter(x => x.id === "by").length === 3);
  check("memory: nothing about a creature it couldn't see, nothing about its own side's weaknesses", !out.some(x => x.id === "blind") && !out.some(x => x.id === "pcside"));
  check("memory: no number from the card is kept", !/5|adjust/.test(JSON.stringify(out.map(x => ({ ...x.line, at: 0, r: 0 })))));
  out = Mem.witnessLines({ kind: "damage", amount: 41, max: 50, actor: true, iwr: [{ category: "resistance", type: "all-damage", adjustment: -7 }], types: ["bludgeoning"] }, [W("att", { isActor: true, actorIs: "self", targetIs: "enemy", actor: { state: "self", label: "M1" }, target: { state: "observed", label: "E2" } })], stamp);
  check("dl-u9 (0.51.2 live): a resistance to all damage (a champion's reaction) is no line about the enemy", !out.some(x => x.line.k === "resist"));
  out = Mem.witnessLines({ kind: "damage", amount: 0, max: 50, actor: true, iwr: [iwr[2]], types: ["mental"] }, [W("att", { isActor: true, actorIs: "self", targetIs: "enemy", actor: { state: "self", label: "M1" }, target: { state: "observed", label: "E2" } }), W("tgt", { isTarget: true })], stamp);
  check("memory: an attack that came to nothing is a thing it tried that failed; the target isn't hurt", out.some(x => x.id === "att" && x.line.k === "nothing" && x.line.t === "E2" && !("d" in x.line)) && !Mem.witnessLines({ kind: "damage", amount: 0, max: 50, actor: true, iwr: [] }, [W("att", { isActor: true, actorIs: "self", targetIs: "enemy", actor: { state: "self", label: "M1" }, target: { state: "observed", label: "E2" } })], stamp).length && !out.some(x => x.id === "tgt"));
  /* attacks: its own miss, an ally's deed */
  const att = W("a", { isActor: true, actorIs: "self", targetIs: "enemy", actor: { state: "self", label: "M1" }, target: { state: "observed", label: "E1" } }), ally = W("b", { actorIs: "ally", targetIs: "enemy", actor: { state: "observed", label: "M1" }, target: { state: "observed", label: "E1" } }), farAlly = W("c", { actorIs: "ally", targetIs: "enemy", actor: { state: "hidden", label: null }, target: { state: "observed", label: "E1" } }), foe = W("d", { isTarget: true, actorIs: "enemy", targetIs: "self", actor: { state: "observed", label: "E5" } });
  out = Mem.witnessLines({ kind: "attack", degree: 1 }, [att, ally, farAlly, foe], stamp);
  check("memory: its own miss; an ally that saw it gets a deed; one that didn't, nothing; the target, nothing", out.find(x => x.id === "a").line.k === "miss" && out.find(x => x.id === "b").line.w === "missed E1" && !out.some(x => x.id === "c" || x.id === "d"));
  out = Mem.witnessLines({ kind: "attack", degree: 3 }, [att, { ...ally, target: { state: "undetected", label: null } }], stamp);
  check("memory: a hit is no failure; a deed never names a creature the witness doesn't see", !out.some(x => x.id === "a") && out[0].line.w === `critically hit ${Mem.UNSEEN}`);
  out = Mem.witnessLines({ kind: "deed", pre: "used knockdown on", post: " (success)", hasTarget: true }, [att, ally], stamp);
  check("memory: a step's deed, for allies only", out.length === 1 && out[0].id === "b" && out[0].line.w === "used knockdown on E1 (success)");
  /* heal, cast, saved, reactions */
  const sawHeal = W("h", { actorIs: "enemy", targetIs: "enemy", actor: { state: "observed", label: "E3" }, target: { state: "observed", label: "E1" } });
  out = Mem.witnessLines({ kind: "heal" }, [sawHeal, { ...sawHeal, id: "h2", target: { state: "hidden", label: null } }, { ...sawHeal, id: "h3", actorIs: "ally" }], stamp);
  check("memory: a heal it saw land, by an enemy", out.length === 1 && out[0].line.k === "heal" && out[0].line.a === "E3" && out[0].line.t === "E1");
  out = Mem.witnessLines({ kind: "cast", slug: "breathe-fire", words: "fire, in a 15-foot cone" }, [W("c1", { actorIs: "enemy", actor: { state: "hidden", label: null }, target: {} }), W("c2", { actorIs: "enemy", actor: { state: "observed", label: "E3" }, knows: ["breathe-fire"], target: {} }), W("c3", { actorIs: "enemy", actor: { state: "undetected", label: null }, target: {} })], stamp);
  check("memory: a casting is what it visibly did; heard is someone unseen; its name only for one that has the spell", out.length === 2 && out[0].line.a === Mem.UNSEEN && !out[0].line.n && out[0].line.w === "fire, in a 15-foot cone" && out[1].line.n === "breathe-fire");
  check("memory: spell words never use the name", Mem.spellWords({ traits: ["fire", "concentrate", "manipulate"], area: { type: "cone", value: 15 } }) === "fire, in a 15-foot cone" && Mem.spellWords({ traits: ["mental"], save: "will" }) === "mental, that one creature had to resist" && /a kind not known/.test(Mem.spellWords({ traits: ["concentrate"] })) && Mem.spellWords({ traits: ["healing", "vitality"], save: "fortitude" }) === "vitality and healing");
  out = Mem.witnessLines({ kind: "saved", item: "Breathe Fire" }, [att, ally], stamp);
  check("memory: a save against its own magic, for the caster only", out.length === 1 && out[0].line.k === "saved" && out[0].line.t === "E1" && out[0].line.i === "Breathe Fire");
  out = Mem.witnessLines({ kind: "reactive" }, [W("r1", { actorIs: "enemy", actor: { state: "observed", label: "E1" } }), W("r2", { actorIs: "enemy", actor: { state: "hidden", label: null } })], stamp);
  check("memory: who strikes at a move, for those that saw", out.length === 1 && out[0].line.k === "reactive" && out[0].line.a === "E1");
  check("memory: a gap line for everyone", Mem.witnessLines({ kind: "gap" }, [{ id: "x" }, { id: "y" }], stamp).map(x => x.line.k).join() === "gap,gap");
  /* the ladder and the words */
  const L = (k, o = {}, at = 0) => ({ k, r: 1, at, ...o });
  const book = { a01: L("hurt", { a: "E1", s: 1 }), a02: L("hurt", { a: "E1", s: 3 }), a03: L("hurt", { a: "E2", s: 2 }), a04: L("miss", { t: "E2" }), a05: L("miss", { t: "E2" }), a06: L("heal", { a: "E3", t: "E1" }), a07: L("cast", { a: "E3", w: "fire, in a 15-foot cone" }),
    a08: L("resist", { t: "E2", d: "fire" }), a09: L("weak", { t: "E1", d: "slashing" }), a10: L("reactive", { a: "E1" }), a11: L("block", { a: "E2" }), a12: L("hurt", { s: 2, sure: 0 }), a13: L("gm", { by: "gm", text: "E3 is the one giving orders" }), a14: L("deed", { a: "M2", w: "hit E1" }, 50), a15: L("deed", { a: "M2", w: "missed E1" }, 150), a16: L("deed", { a: "M3", w: "took cover" }, 200), a17: L("saved", { t: "E1", i: "Fear" }), a18: L("gap", { r: 3 }) };
  const kindsAt = rung => Mem.render(book, { rung }).remembers.map(x => x.kind).filter((k, i, a) => a.indexOf(k) === i).join();
  check("memory: Mindless nothing", Mem.forPacket(book, { rung: 0 }) === null && kindsAt(0) === "");
  check("memory: Animal knows who hurt it; Simple also what failed", kindsAt(1) === "gm,hurt,gap" && kindsAt(2) === "gm,hurt,miss,saved,gap");
  check("memory: Cunning also healers and casters; a tactician the finer things", kindsAt(3) === "gm,hurt,miss,saved,heal,cast,gap" && Mem.render(book, { rung: 4 }).unused.length <= 3 && ["reactive", "block", "weak", "resist"].every(k => Mem.render(book, { rung: 4 }).remembers.concat(Mem.render(book, { rung: 4 }).unused).some(x => x.kind === k)));
  check("memory: what it makes nothing of is kept apart, for the fold-out", Mem.render(book, { rung: 1 }).unused.map(x => x.kind).includes("heal") && !Mem.render(book, { rung: 1 }).remembers.some(x => x.kind === "heal"));
  const r3 = Mem.render(book, { rung: 3, since: 100 }), texts = r3.remembers.map(x => x.text);
  check("memory: tallies, not a log", texts.includes("E1 hurt it twice, badly once.") && texts.includes("E2 hurt it and was the last to hurt it.") && texts.includes("It keeps missing E2.") && texts.includes("E3 healed E1.") && texts.includes("E1 shrugged off its Fear.") && texts.includes("Something hurt it.") && texts.includes("It missed part of round 3."));
  check("memory: her line first, in her words", r3.remembers[0].text === "E3 is the one giving orders" && r3.remembers[0].by === "gm");
  check("memory: allies' deeds only since its last turn, one line an ally", r3.allies.map(x => x.text).join("|") === "M2: missed E1.|M3: took cover.");
  check("memory: miss tallies never count (no AC given away)", !/\d/.test(texts.find(t => /missing/.test(t)).replace(/[EM]\d+/g, "")));
  const pk = Mem.forPacket(book, { rung: 3, since: 100, side: { started: 4, standing: 2, down: 1, fled: 1 } });
  check("memory: the packet's notebook: unsure marked, side in words, blank parts left out", pk.remembers.includes("Something hurt it. (unsure)") && pk.side === "Its side, counting itself: 4 at the start, 2 standing, 1 down, 1 fled." && pk.alliesDid.length === 2 && Mem.forPacket({}, { rung: 3 }) === null && !("alliesDid" in Mem.forPacket({ a: L("hurt", { a: "E1", s: 1 }) }, { rung: 3 })));
  check("memory: alone and unhurt, no tally", Mem.sideWords({ started: 1, standing: 1 }) === null);
  check("memory: the notebook's share of a packet stays small", JSON.stringify(Mem.forPacket(Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`k${String(i).padStart(2, "0")}`, L(["hurt", "miss", "cast", "heal", "weak"][i % 5], { a: `E${i % 7}`, t: `E${i % 6}`, s: 2, d: "fire", w: "fire, in a 30-foot cone and more words here" }, i)])), { rung: 4, side: { started: 6, standing: 4, down: 2 } })).length < 1000);
  /* crossing out, eviction, rethinking */
  const crossed = Mem.render({ ...book, a13: { ...book.a13, x: true }, a04: { ...book.a04, x: true } }, { rung: 3 });
  check("memory: a crossed-out line isn't sent and is shown crossed", !crossed.remembers.some(x => x.kind === "gm") && crossed.remembers.some(x => x.text === "It missed E2.") && crossed.crossed.length === 2 && crossed.crossed.some(x => x.text === "E3 is the one giving orders" && x.by === "gm"));
  const big = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`k${String(i).padStart(2, "0")}`, i === 0 ? L("gm", { by: "gm", text: "hers" }) : i === 1 ? L("deed", { a: "M2", w: "old" }, 1) : i === 2 ? L("hurt", { s: 1, sure: 0 }) : i === 3 ? L("hurt", { a: "E1", s: 1 }) : L("hurt", { a: "E1", s: 3 }, 500)]));
  check("memory: over the cap, old deeds go first, then unsure, then scratches; hers never", Mem.evict(big, 9, 100).join() === "k01,k02,k03" && Mem.evict(big, 12).length === 0 && !Mem.evict(big, 1).includes("k00"));
  check("memory: a heal or a casting by others after the plan was asked for makes it think again; its own miss never", Mem.rethinkFor({ a: L("heal", { a: "E3" }, 500), b: L("miss", { t: "E1" }, 600), c: L("cast", { a: "E3", w: "x" }, 50), d: L("cast", { a: "E2", w: "y", x: true }, 700) }, { rung: 3, after: 100 }).map(x => `${x.who}:${x.what}`).join() === "E3:sawHeal" && Mem.rethinkFor({ a: L("heal", { a: "E3" }, 500) }, { rung: 2, after: 100 }).length === 0);
  check("memory: keys sort by time", [Mem.lineKey(2000, 0, "zz"), Mem.lineKey(1000, 5, "aa"), Mem.lineKey(1000, 0, "zz")].sort().join() === [Mem.lineKey(1000, 0, "zz"), Mem.lineKey(1000, 5, "aa"), Mem.lineKey(2000, 0, "zz")].join() && !/[.\-=]/.test(Mem.lineKey(Date.now(), 3, "Ab1")));
  check("memory: a GM's line is cut to its cap and marked hers", Mem.gmLine("  E2   is  the leader ".repeat(20)).text.length <= Mem.GM_LINE_MAX && Mem.gmLine("x").by === "gm" && Mem.gmLine("x").k === "gm");
  check("memory: the saved-or-not signature follows adds and cross-outs", Mem.bookPrint({ t: { a: L("hurt") } }) !== Mem.bookPrint({ t: { a: L("hurt"), b: L("miss") } }) && Mem.bookPrint({ t: { a: L("hurt") } }) !== Mem.bookPrint({ t: { a: { ...L("hurt"), x: true } } }) && Mem.bookPrint({ t: { a: { ...L("hurt"), x: true }, b: L("miss") } }) !== Mem.bookPrint({ t: { a: L("hurt"), b: { ...L("miss"), x: true } } }));
  check("memory: rungs", Mem.rungOf("mindless") === 0 && Mem.rungOf("tactician") === 4 && Mem.rungOf(undefined) === 3 && Mem.canUse("gm", 1) && !Mem.canUse("gm", 0) && !Mem.canUse("weak", 3));
  /* the packet and the change words */
  const pkt = packetOf({ you: { label: "M1" }, mind: { mind: "Cunning" }, notebook: { remembers: ["E1 hurt it."] } });
  check("memory: the packet has the notebook right after the mind", pkt.schema === 19 && Object.keys(pkt).slice(0, 4).join() === "schema,mind,notebook,you" && !("notebook" in packetOf({ you: {}, mind: null })));
  check("memory: the words for thinking again", /read its notebook afresh/.test(describeChange({ who: "gm", what: "notebook" })) && describeChange({ who: "E3", what: "sawHeal" }) === "E3 healed one of their own side: its notebook has it." && /^Someone it couldn't see cast a spell/.test(describeChange({ who: Mem.UNSEEN, what: "sawCast" })));

  /* ---------- bands (0.26.0, monster minds 3a) ---------- */
  {
    const M = await import("../../scripts/minds.mjs"), cb = cleanBrief;
    /* Discipline took the place of "Works with others": old data is read, one home */
    check("discipline: an old worksWith pick is read as the nearest Discipline", M.cleanLines({ worksWith: { pick: "alone", text: "t" } }).discipline.pick === "none" && M.cleanLines({ worksWith: { pick: "follows" } }).discipline.pick === "loose" && M.cleanLines({ worksWith: { pick: "leads", text: "the boss" } }).discipline.text === "the boss" && M.cleanLines({ worksWith: { pick: "pack" } }).discipline.pick === "pack" && !("worksWith" in M.cleanLines({ worksWith: { pick: "pack" } })));
    check("discipline: a discipline line wins over an old one; an old blank stays blank; an old write through the API lands on discipline", M.cleanLines({ worksWith: { pick: "alone" }, discipline: { pick: "drilled" } }).discipline.pick === "drilled" && M.cleanLines({ worksWith: { blank: true } }).discipline.blank === true && M.applyLines({}, { worksWith: { pick: "follows" } }, { by: "angel" }).lines.discipline.pick === "loose" && !("discipline" in M.applyLines({ discipline: { pick: "loose", by: "angel" } }, { worksWith: null }, { by: "angel" }).lines));
    check("discipline: five steps, in the lines and the picks", Object.keys(M.DISCIPLINES).join() === "none,pack,loose,trained,drilled" && M.LINES.includes("discipline") && !M.LINES.includes("worksWith") && M.PICKS.discipline === M.DISCIPLINES && M.LINE_LABEL.discipline === "Discipline");
    /* a band, cleaned */
    const rows = [{ count: 3 }, { count: 1 }];
    const band = Bd.cleanBand({ name: "The Red.Hand Warband!", leader: { row: 0, n: 2 }, lib: "band:warband", nature: { leadsBy: "fear", ifLeaderFalls: { pick: "runs", text: "they scatter" }, way: "x".repeat(400), junk: "j", want: { pick: "nope", text: "loot" } },
      plan: { objective: "hold the bridge", jobs: [{ row: 0, text: "front line" }, { row: 0, text: "again" }, { row: 7, text: "no such row" }, { kind: "src:Compendium.x.y", text: "howl" }, { row: 1, text: "" }], fallBack: { to: "spot", at: [3.7, 4], when: "half are down" } } }, { rows });
    check("band: a key with no dots, a leader by row and number, nature lines known and capped", band.key === "the-red-hand-warband" && !/[.]/.test(band.key) && band.leader.row === 0 && band.leader.n === 2 && band.leader.by === "gm" && Object.keys(band.nature).join() === "leadsBy,ifLeaderFalls,way,want" && band.nature.way.text.length <= Bd.BAND_CAPS.line && band.nature.ifLeaderFalls.pick === "runs" && !band.nature.want.pick && band.lib === "band:warband");
    check("band: jobs once a target, in range only; the rally spot a whole square", band.plan.jobs.map(j => j.row ?? j.kind).join() === "0,src:Compendium.x.y" && band.plan.jobs[0].text === "front line" && band.plan.fallBack.to === "spot" && band.plan.fallBack.at.join() === "3,4" && band.plan.fallBack.when.text === "half are down");
    check("band: a leader past its row's count or its rows is no leader; no name is no band", Bd.cleanBand({ name: "a", leader: { row: 0, n: 3 } }, { rows }).leader === null && Bd.cleanBand({ name: "a", leader: { row: 2, n: 0 } }, { rows }).leader === null && Bd.cleanBand({ name: "..." }) === null && Bd.cleanBand({}) === null);
    check("band: cleaning twice changes nothing; one of each key", JSON.stringify(Bd.cleanBand(band, { rows })) === JSON.stringify(band) && Bd.cleanBands([{ name: "A" }, { name: "a" }, { name: "B" }]).map(x => x.key).join() === "a,b");
    check("band: off the map keeps no square", !("at" in Bd.cleanBand({ name: "a", plan: { fallBack: { to: "off", at: [1, 2] } } }).plan.fallBack) && Bd.cleanBand({ name: "a", plan: { fallBack: { to: "nowhere" } } }).plan.fallBack.to === undefined);
    /* the brief */
    const bb = cb({ want: "the caravan's silver", retreat: "when the chief dies", creatures: [{ name: "Goblin Warrior", count: 3, band: "War Band", leader: true }, { name: "Goblin Pyro", band: "war band" }, { name: "Wolf", band: "Pack" }, { name: "Ogre" }],
      bands: [{ name: "War Band", nature: { ifLeaderFalls: { pick: "apart" } }, plan: { jobs: [{ row: 1, text: "burn the wagon" }, { row: 9, text: "x" }] } }, { name: "Unused" }] });
    check("brief: rows agree with bands; a band a row names is made; an unused band is kept", bb.creatures.map(c => c.band).join() === "war-band,war-band,pack," && bb.bands.map(x => x.key).join() === "war-band,unused,pack" && bb.bands[2].name === "Pack" && bb.bands[0].plan.jobs.length === 1);
    check("brief: the old leader mark goes to a band with no leader, once", bb.bands[0].leader.row === 0 && bb.bands[2].leader === null && JSON.stringify(cb(bb)) === JSON.stringify(bb));
    const st = M.stampBrief({ creatures: [{ name: "G", band: "W" }], bands: [{ name: "W", leader: { row: 0, n: 0 }, nature: { way: "swarm", toward: { text: "hers", by: "gm" } }, plan: { objective: "o", jobs: [{ row: 0, text: "j" }], fallBack: { to: "off", when: "w" } } }] }), sb2 = cb(st).bands[0];
    check("brief: a chat's band is Angel's unless a line says it is hers", sb2.nature.way.by === "angel" && sb2.nature.toward.by === "gm" && sb2.plan.objective.by === "angel" && sb2.plan.jobs[0].by === "angel" && sb2.plan.fallBack.by === "angel" && sb2.plan.fallBack.when.by === "angel" && sb2.leader.by === "angel");
    check("review 4: a leader or a job on a row outside the band is dropped", (() => { const x = cb({ creatures: [{ name: "A", band: "a" }, { name: "B", band: "b" }], bands: [{ name: "a", leader: { row: 1, n: 0 }, plan: { jobs: [{ row: 0, text: "mine" }, { row: 1, text: "theirs" }] } }] }).bands[0]; return x.leader === null && x.plan.jobs.map(j => j.row).join() === "0"; })());
    check("review 6: a long name gives the same key every time", (() => { const k = Bd.bandId("a".repeat(39) + " b c"); return k === Bd.bandId(k) && !k.endsWith("-") && Bd.cleanBand({ name: "a".repeat(39) + " b c" }).key === k; })());
    check("review 8: a job's kind name goes through the name gate", (() => { const r = Bd.bandForPacket({ discipline: "loose", plan: { jobs: [{ row: 1, text: "hold" }, { row: 2, text: "wait" }], fallBack: {} }, me: { row: 0 }, nameOf: j => j.row === 1 ? "Valeros's double" : "Goblin", people: [{ names: ["Valeros"], label: null }] }); return r.band.plan.jobs.join() === "Goblin: wait" && r.held.includes("jobs") && !/Valeros/.test(JSON.stringify(r.band)); })());
    check("review 11: the old leader mark is Angel's", cb({ creatures: [{ name: "G", band: "w", leader: true }] }).bands[0].leader.by === "angel");
    check("brief: a row taken out moves the marks behind it", (() => { const x = Bd.rowRemoved([{ key: "a", leader: { row: 2, n: 1 }, plan: { jobs: [{ row: 0, text: "a" }, { row: 1, text: "b" }, { row: 2, text: "c" }] } }, { key: "b", leader: { row: 1, n: 0 }, plan: { jobs: [] } }], 1); return x[0].leader.row === 1 && x[0].plan.jobs.map(j => j.row).join() === "0,1" && x[1].leader === null; })());
    /* whose words */
    let rb = Bd.applyBand(Bd.cleanBand({ name: "w", leader: { row: 0, n: 0, by: "gm" }, nature: { way: { text: "hers", by: "gm" }, want: { text: "a", by: "angel" } }, plan: { objective: { text: "hers", by: "gm" }, jobs: [{ row: 0, text: "hers", by: "gm" }], fallBack: { to: "off", by: "gm" } } }),
      { leader: { row: 1, n: 0 }, nature: { way: "new", want: "newer", toward: "kin" }, plan: { objective: "new", jobs: [{ row: 0, text: "new" }, { row: 1, text: "added" }], fallBack: { to: "spot", at: [1, 1], when: "soon" } } }, { by: "angel", now: 9 });
    check("band whose: Angel's write leaves her words and choices and says so", rb.band.leader.row === 0 && rb.band.nature.way.text === "hers" && rb.band.nature.want.text === "newer" && rb.band.nature.toward.by === "angel" && rb.band.plan.objective.text === "hers" && rb.band.plan.jobs[0].text === "hers" && rb.band.plan.jobs[1].text === "added" && rb.band.plan.fallBack.to === "off" && rb.band.plan.fallBack.when.text === "soon" && ["leader", "way", "objective", "job r0", "fallBack"].every(k => rb.skipped.includes(k)) && rb.band.nature.want.at === 9);
    rb = Bd.applyBand(rb.band, { leader: null, nature: { way: null, want: "" }, plan: { objective: null, jobs: [{ row: 0, text: "" }], fallBack: { to: "spot", at: [5, 6], when: null } } }, { by: "gm" });
    check("band whose: the GM replaces or takes away anything", rb.band.leader === null && !("way" in rb.band.nature) && !("want" in rb.band.nature) && !rb.band.plan.objective && rb.band.plan.jobs.map(j => j.row).join() === "1" && rb.band.plan.fallBack.at.join() === "5,6" && !rb.band.plan.fallBack.when && !rb.skipped.length);
    check("band whose: forced, Angel replaces hers; a new band from a name", Bd.applyBand(Bd.cleanBand({ name: "w", nature: { way: { text: "hers", by: "gm" } } }), { nature: { way: "asked" } }, { by: "angel", force: true }).band.nature.way.text === "asked" && Bd.applyBand(null, { name: "New One" }, {}).band.key === "new-one" && Bd.applyBand(null, {}, {}).band === null);
    /* 0.55.0 (EB-15): the band's name and library link are the GM's when she set them (or when nobody recorded who did) */
    { const hersB = Bd.cleanBand({ name: "Wolves", lib: "band:pack" }), mineB = Bd.cleanBand({ name: "Wolves", lib: "band:pack" }, { by: "angel" });
      const a1 = Bd.applyBand(hersB, { name: "Hunters", lib: "band:other" }, { by: "angel" }), a2 = Bd.applyBand(mineB, { name: "Hunters", lib: null }, { by: "angel" });
      const a3 = Bd.applyBand(hersB, { name: "Hunters" }, { by: "gm" }), a4 = Bd.applyBand(hersB, { name: "Hunters" }, { by: "angel", force: true }), a5 = Bd.applyBand(hersB, { name: "Wolves" }, { by: "angel" });
      check("band name and lib: Angel's write leaves the GM's (EB-15)", a1.band.name === "Wolves" && a1.band.lib === "band:pack" && a1.skipped.join() === "name,lib", JSON.stringify(a1));
      check("band name and lib: Angel changes her own; the GM, or a forced write, changes any; the same name is no skip", a2.band.name === "Hunters" && a2.band.lib === null && !a2.skipped.length && a3.band.name === "Hunters" && a3.band.nameBy === "gm" && a4.band.name === "Hunters" && a4.band.nameBy === "angel" && !a5.skipped.length);
      const nb = Bd.applyBand(null, { key: "new-band", name: "New band" }, { by: "angel" }).band, nb2 = Bd.applyBand(nb, { name: "Renamed" }, { by: "angel" });
      check("band name: a band Angel made is hers to rename", nb.nameBy === "angel" && nb2.band.name === "Renamed" && !nb2.skipped.length, JSON.stringify(nb2)); }
    { const M2 = await import("../../scripts/minds.mjs"), had = M2.cleanEntry({ type: "kind", key: "kind:wolf", name: "Wolf", people: "people:hill" }), want = M2.cleanEntry({ type: "kind", key: "kind:wolf", name: "Dire wolf" });
      const g1 = M2.entryGuard(had, want, null, { by: "angel" }), g2 = M2.entryGuard(had, want, undefined, { by: "angel" }), g3 = M2.entryGuard(had, want, null, { by: "gm" });
      const g4 = M2.entryGuard({ ...had, nameBy: "angel", peopleBy: "angel" }, want, null, { by: "angel" }), g5 = M2.entryGuard(null, want, null, { by: "angel" }), g6 = M2.entryGuard(had, want, null, { by: "angel", force: true });
      check("library entry: Angel's put keeps the GM's name and people (EB-43)", g1.name === "Wolf" && g1.people === "people:hill" && g1.skipped.join() === "name,people" && g2.people === "people:hill", JSON.stringify(g1));
      check("library entry: the GM's put, Angel's own entry, a new entry and a forced put change them", g3.name === "Dire wolf" && g3.people === null && !g3.skipped.length && g4.name === "Dire wolf" && g4.people === null && g5.nameBy === "angel" && g5.peopleBy === "angel" && g6.name === "Dire wolf" && g6.nameBy === "angel");
      check("library entry: an import (keepBy) keeps the entry's own record of who named it", M2.entryGuard(null, { ...want, nameBy: "angel" }, null, { by: "gm", keepBy: true }).nameBy === "angel" && M2.entryGuard(null, { ...want, nameBy: "angel" }, null, { by: "gm" }).nameBy === "gm");
      check("ask: an answer's nameBy and libBy go too", M2.withoutBy({ bands: [{ name: "x", nameBy: "gm", libBy: "gm", plan: { by: "gm" } }] }).bands[0].nameBy === undefined && M2.stampBrief({ bands: [{ name: "x" }] }, "angel").bands[0].nameBy === "angel");
      check("library entry: cleanEntry keeps who named and filed it", M2.cleanEntry({ ...had, nameBy: "angel", peopleBy: "gm" }).nameBy === "angel" && M2.cleanEntry({ ...had, nameBy: "x" }).nameBy === undefined); }
    const an = Bd.applyNature({ way: { text: "hers", by: "gm" } }, { way: "x", want: "loot", junk: 1 }, { by: "angel", now: 4 });
    check("library: a kind of group holds a nature, by the same rule", an.lines.way.text === "hers" && an.lines.want.at === 4 && an.skipped.join() === "way" && !("junk" in an.lines));
    const ge = M.cleanEntry({ type: "band", name: "Goblin Warband", lines: { goesFor: "dropped" }, nature: { way: "swarm one target", ifLeaderFalls: { pick: "runs" } } });
    check("library: a band entry keeps its nature and no profile lines; a file with one round-trips", ge.key === "band:goblin-warband" && Object.keys(ge.lines).length === 0 && ge.nature.ifLeaderFalls.pick === "runs" && M.importPlan([ge], M.exportData([ge], 1)).rows[0].status === "match" && M.importPlan([M.cleanEntry({ ...ge, nature: { way: "other" } })], M.exportData([ge], 1)).rows[0].status === "collision");
    /* the nature's layers */
    const nat = Bd.natureOf([{ from: "brief", nature: Bd.cleanNature({ want: { text: "from the brief", by: "module" }, way: "brief way" }) }, { from: "library", name: "Warband", nature: Bd.cleanNature({ way: "swarm", toward: "kin", ifLeaderFalls: { pick: "next" } }) }, { from: "encounter", nature: Bd.cleanNature({ toward: "rivals here" }) }, { from: "fight", nature: Bd.cleanNature({ ifLeaderFalls: { pick: "apart" } }) }]);
    check("nature: the most specific layer that speaks wins, line by line", nat.toward.text === "rivals here" && nat.toward.from === "encounter" && nat.way.text === "swarm" && nat.way.name === "Warband" && nat.want.from === "brief" && nat.ifLeaderFalls.pick === "apart" && nat.ifLeaderFalls.from === "fight" && !("leadsBy" in nat));
    check("nature: words are a pick's label, then hers", Bd.natureWords("ifLeaderFalls", { pick: "runs", text: "except the chief's guard" }) === "Breaks and runs. except the chief's guard" && Bd.natureWords("way", { text: "swarm" }) === "swarm");
    /* what a packet carries, by Discipline */
    const party2 = [{ names: ["Valeros"], label: null }, { names: ["Merisiel"], label: "E2" }];
    const full = { nature: Bd.natureOf([{ from: "encounter", nature: Bd.cleanNature({ leadsBy: "fear", ifLeaderFalls: { pick: "next" }, way: "swarm Merisiel first", toward: "kin", want: "to take Valeros alive" }) }]),
      plan: Bd.cleanBand({ name: "w", plan: { objective: "hold the bridge", jobs: [{ row: 0, text: "front line" }, { row: 1, text: "burn the wagon" }, { kind: "name:wolf|1", text: "harry Valeros" }], fallBack: { to: "spot", at: [12, 7], when: "when half are down" } } }).plan,
      nameOf: j => j.row === 0 ? "Goblin Warrior" : j.row === 1 ? "Goblin Pyro" : "Wolf", people: party2 };
    let bp = Bd.bandForPacket({ ...full, discipline: "trained", me: { row: 0 }, leader: "M4" });
    check("band packet: a member that follows a leader gets all of it, its own job apart", bp.band.leader === "M4" && bp.band.leadsBy === "fear" && bp.band.ifLeaderFalls === "Next in line takes over" && bp.band.pick.ifLeaderFalls === "next" && bp.band.plan.objective === "hold the bridge" && bp.band.plan.yourJob === "front line" && bp.band.plan.jobs.join() === "Goblin Pyro: burn the wagon" && bp.band.plan.fallBack === "to the rally spot at [12, 7]: when half are down");
    check("band packet: a perceived name becomes its label; a line naming someone else is held back whole", bp.band.way === "swarm E2 first" && !("want" in bp.band) && bp.held.includes("want") && bp.held.includes("jobs") && !/Valeros|Merisiel/.test(JSON.stringify(bp.band)));
    check("band packet: fixed order, and the same bytes twice", Object.keys(bp.band).join() === "pick,leader,leadsBy,ifLeaderFalls,way,toward,plan" && JSON.stringify(Bd.bandForPacket({ ...full, discipline: "trained", me: { row: 0 }, leader: "M4" }).band) === JSON.stringify(bp.band));
    bp = Bd.bandForPacket({ ...full, discipline: "loose", me: { row: 1, leads: true }, leader: null });
    check("band packet: the leader is told it leads", bp.band.leader === "you" && bp.band.plan.yourJob === "burn the wagon");
    bp = Bd.bandForPacket({ ...full, discipline: "pack", me: { kind: "name:wolf|1" }, leader: "M4" });
    check("band packet: Pack gets the way, toward and want only: no leader, no plan", Object.keys(bp.band).join() === "way,toward" && !("plan" in bp.band) && !("leader" in bp.band));
    check("band packet: None gets nothing; a band that says nothing is no block", Bd.bandForPacket({ ...full, discipline: "none", me: { row: 0 }, leader: "M4" }).band === null && Bd.bandForPacket({ discipline: "loose", nature: {}, plan: { jobs: [], fallBack: {} } }).band === null);
    check("band packet: off the map, and a when alone", Bd.bandForPacket({ discipline: "loose", plan: { jobs: [], fallBack: { to: "off" } } }).band.plan.fallBack === "off the map" && Bd.bandForPacket({ discipline: "loose", plan: { jobs: [], fallBack: { when: { text: "when the chief dies" } } } }).band.plan.fallBack === "when the chief dies" && !Bd.bandForPacket({ discipline: "loose", nature: { way: { text: "w" } }, plan: { jobs: [], fallBack: { to: "spot" } } }).band.plan);
    const fat = Bd.cleanBand({ name: "n".repeat(90), nature: Object.fromEntries(Bd.NATURE.map(k => [k, { pick: "harder", text: "w ".repeat(400) }])), plan: { objective: "o ".repeat(400), jobs: Array.from({ length: 30 }, (_, i) => ({ row: i, text: "j ".repeat(300) })), fallBack: { to: "spot", at: [100, 100], when: "x ".repeat(300) } } });
    bp = Bd.bandForPacket({ discipline: "drilled", nature: Bd.natureOf([{ from: "encounter", nature: fat.nature }]), plan: fat.plan, me: { row: 0 }, leader: "M12", nameOf: () => "N".repeat(200) });
    check("band packet: a hard cap, whatever is written (design review 18)", JSON.stringify(bp.band).length <= Bd.BAND_CAPS.send && bp.band.plan.jobs.length === Bd.BAND_CAPS.jobs, String(JSON.stringify(bp.band).length));
    const pk = packetOf({ you: { label: "M1" }, mind: { mind: "Cunning" }, band: { way: "swarm" }, bandNow: { leader: "Its leader is down." }, notebook: { remembers: ["x"] } });
    check("band packet: schema 9, the band right after the mind, the leader's fall after the notebook", pk.schema === 19 && Object.keys(pk).slice(0, 6).join() === "schema,mind,band,notebook,bandNow,you" && !("band" in packetOf({ you: {} })) && !("bandNow" in packetOf({ you: {} })));
    /* the leader */
    const mem = [{ id: "a", level: 1, speaks: true, discipline: "loose" }, { id: "b", level: 3, speaks: true, discipline: "trained" }, { id: "c", level: 5, speaks: false, discipline: "loose" }, { id: "d", level: 9, speaks: true, discipline: "pack" }, { id: "e", level: 3, speaks: true, discipline: "drilled" }];
    check("leader: the module's guess is the highest level that follows a leader and can speak, the first among equals", Bd.guessLeader(mem) === "b" && Bd.guessLeader(mem.filter(m => m.id !== "b" && m.id !== "e")) === "a" && Bd.guessLeader([mem[2]]) === "c" && Bd.guessLeader([mem[3]]) === null && Bd.guessLeader([]) === null);
    check("leader: next in line is the highest left standing", Bd.nextInLine(mem.map(m => ({ ...m, standing: m.id !== "e" })), "b") === "a" && Bd.nextInLine(mem.map(m => ({ ...m, standing: true })), "b") === "e" && Bd.nextInLine(mem.map(m => ({ ...m, standing: false })), "b") === null);
    check("leader fell: told to those that follow one, with who leads now for next in line", Bd.leaderFell({ discipline: "trained", state: "dead", falls: "next", next: "M3" }).leadsNow === "M3" && Bd.leaderFell({ discipline: "loose", state: "fled", falls: "runs" }).leader === "The band's leader has fled the fight." && !("leadsNow" in Bd.leaderFell({ discipline: "loose", state: "down", falls: "runs" })) && Bd.leaderFell({ discipline: "loose", state: "down", falls: "next", next: null }).leadsNow === "nobody is left to lead" && Bd.leaderFell({ discipline: "pack", state: "dead" }) === null && Bd.leaderFell({ discipline: "none", state: "dead" }) === null && Bd.leaderFell({ discipline: "loose", state: null }) === null);
    check("rally spots move with the map", Bd.shiftSpots([band, Bd.cleanBand({ name: "b" })], 10, 0)[0].plan.fallBack.at.join() === "13,4" && Bd.shiftSpots([band], 0, 0)[0] === band && !Bd.shiftSpots([Bd.cleanBand({ name: "b" })], 10, 10)[0].plan.fallBack.at);
    /* no Discipline shares nothing */
    const nbk = { a: { k: "hurt", a: "E1", s: 2, r: 1, at: 10 }, b: { k: "deed", a: "M2", w: "hit E1", r: 1, at: 50 } }, sd = { started: 4, standing: 3, down: 1, fled: 0 };
    check("notebook: a creature with no Discipline keeps what happened to it and is told nothing of its allies or its side", (() => { const y = Mem.forPacket(nbk, { rung: 3, since: 0, side: sd }), n = Mem.forPacket(nbk, { rung: 3, since: 0, side: sd, shares: false }); return !!y.alliesDid && !!y.side && !!n.remembers && !("alliesDid" in n) && !("side" in n); })());
    check("flee card: the two choices' words", Bd.BAND_GO.one === "Let this one go" && Bd.BAND_GO.all === "Let the whole band go" && Bd.HELD_LABEL.objective === "its band's objective");
  }
}
/* ---------- the party's reactions (0.27.0) ---------- */
{
  const R = await import("../../scripts/react.mjs"), B = await import("../../scripts/brain.mjs");
  const glimpse = { slug: "glimpse-of-redemption", name: "Glimpse of Redemption", actionType: "reaction", description: "" };
  const earth = { slug: "interposing-earth", name: "Interposing Earth", actionType: "reaction", description: "", spell: { entryId: "e", spellId: "s", rank: 1 } };
  const got = R.reactionsOf([glimpse, earth, { slug: "interposing-earth", name: "Interposing Earth", actionType: "reaction" }, { slug: "wall-of-nope", name: "Wall of Nope", actionType: "reaction", description: "<p><strong>Trigger</strong> You are hit.</p>", spell: { rank: 1 } }]);
  check("pr: Glimpse of Redemption and a reaction spell are known, the spell with where it is cast from", got.length === 3 && got[0].known && got[1].known && got[1].spell?.rank === 1 && !got[2].known && got[2].trigger === "You are hit.", JSON.stringify(got));
  check("pr: a feat that only shares a reaction spell's slug is not the spell", R.reactionsOf([{ slug: "interposing-earth", name: "Interposing Earth", actionType: "reaction" }]).length === 0 && R.reactionsOf([{ ...glimpse, spell: { rank: 1 } }]).length === 0);
  const f = (who, gate = "harm") => R.fits("glimpse-of-redemption", gate, who);
  check("pr: Glimpse of Redemption fits only an ally, never itself, with the aura rule holding", f({ isAlly: true, inAura: true }) && !f({ isAlly: true, inAura: false }) && !f({ isAlly: false, inAura: true }) && !f({ isAlly: true, isTarget: true, inAura: true }) && !f({ isAlly: true, inAura: true }, "hit"));
  check("pr: Interposing Earth fits its caster as the target of a Strike or caught in an area, while it can be cast", R.fits("interposing-earth", "attack", { isTarget: true, canCast: true }) && R.fits("interposing-earth", "area", { isTarget: true, canCast: true }) && !R.fits("interposing-earth", "attack", { isTarget: true, canCast: false }) && !R.fits("interposing-earth", "attack", { isTarget: false, canCast: true }) && !R.fits("interposing-earth", "hit", { isTarget: true, canCast: true }));
  check("pr: the rows that raise AC before an attack", R.AC_ROWS.join() === "nimble-dodge,interposing-earth" && R.KNOWN["interposing-earth"].ac === 2);
  const rows = [{ id: "a:sb", token: "a" }, { id: "a:rs", token: "a" }, { id: "b:sb", token: "b" }, { id: "a:wg", token: "a", free: true }];
  check("pr: one reaction a creature: its other rows are skipped once one is being used", R.spentRows(rows, { "a:sb": "react" }).join() === "a:rs" && R.spentRows(rows, { "a:sb": "done", "a:rs": "pass" }).length === 0 && R.spentRows(rows, { "b:sb": "pass" }).length === 0 && R.spentRows(rows, { "a:wg": "done" }).length === 0);
  check("pr: who has a reaction box", R.canReact({ type: "character", traits: [] }) && R.canReact({ type: "npc", traits: ["human"] }) && !R.canReact({ type: "npc", traits: ["minion"] }) && !R.canReact({ type: "familiar", traits: [] }) && !R.canReact({ type: "character", traits: ["minion"] }));
  check("pr: a shield that lets its bearer Shield Block without the feat", R.shieldGrantsBlock({ slug: "metal-carapace-shield" }) && R.shieldGrantsBlock({ slug: "x", text: "You can Shield Block with this shield even if you don't have that feat." }) && R.shieldGrantsBlock({ slug: "x", text: "You can {Shield Block} with this shield even if you don\u2019t have that feat." }) && !R.shieldGrantsBlock({ slug: "steel-shield", text: "A steel shield." }) && !R.shieldGrantsBlock());
  check("pr: the numbers", R.glimpseResistance(1) === 3 && R.glimpseResistance(7) === 9 && R.glimpseResistance() === 2 && R.earthLess(1) === 2 && R.earthLess(3) === 2 && R.earthLess(4) === 8 && R.earthLess() === 2);
  check("pr: the lowest rank a reaction spell can be cast at", R.castRank(1, [{ rank: 1, left: 0 }, { rank: 2, left: 3 }, { rank: 3, left: 1 }]) === 2 && R.castRank(2, [{ rank: 1, left: 4 }]) === null && R.castRank(1, []) === null && R.castRank(1, [{ rank: 1, left: 1 }]) === 1);
  check("pr: until the end of its next turn, as rounds of an effect that ends at its turn's end", R.untilNextTurnEnds({ ownTurn: true }) === 1 && R.untilNextTurnEnds({ acted: true }) === 1 && R.untilNextTurnEnds({}) === 0);
  const gl = R.guiltLines("The creature");
  check("pr: Weight of Guilt's window says what each condition does", gl.length === 4 && /Strength-based attack rolls/.test(gl[1]) && /Athletics/.test(gl[1]) && /flat check/.test(gl[2]) && /Will saves/.test(gl[2]) && /No answer in time is Enfeebled 2/.test(gl[3]) && R.guiltWords("X") === R.guiltLines("X").join(" ") && R.GUILT.enfeebled.name === "Enfeebled 2" && R.GUILT.stupefied.name === "Stupefied 2");
  check("pr: why someone wasn't asked", R.notAskedWords([{ name: "Val", reaction: "Shield Block", why: "used" }, { name: "Ann", reaction: "Reactive Strike", why: "delaying" }]) === "Val: Shield Block not asked (reaction already used). Ann: Reactive Strike not asked (Delaying)." && R.notAskedWords([]) === "");
  /* 0.38.0, Moments D and F (release 4 of the reactions pass) */
  { const F = R.fits, base = { canCast: true, isAllyOfTarget: true, distTarget: 20, targetLiving: true };
    check("rx4: Martyr's Intervention: an ally within 60 ft about to drop, living, the caster not wounded", F("martyrs-intervention", "harm", base, { drops: true }) && !F("martyrs-intervention", "harm", base, { drops: false }) && !F("martyrs-intervention", "harm", { ...base, distTarget: 65 }, { drops: true }) && !F("martyrs-intervention", "harm", { ...base, wounded: true }, { drops: true }) && !F("martyrs-intervention", "harm", { ...base, targetLiving: false }, { drops: true }) && !F("martyrs-intervention", "harm", { ...base, isTarget: true }, { drops: true }) && !F("martyrs-intervention", "harm", { ...base, canCast: false }, { drops: true }));
    check("rx4: Breath of Life: would die, not a death effect, you or an ally within 60 ft", F("breath-of-life", "harm", base, { drops: true, dies: true }) && !F("breath-of-life", "harm", base, { drops: true, dies: false }) && !F("breath-of-life", "harm", base, { dies: true, death: true }) && F("breath-of-life", "harm", { canCast: true, isTarget: true, targetLiving: true }, { dies: true }));
    check("rx4: Love's Sacrifice on yourself only; Word of Revision drop or failed save", F("loves-sacrifice", "harm", { canCast: true, isTarget: true }, { drops: true }) && !F("loves-sacrifice", "harm", base, { drops: true }) && F("word-of-revision", "harm", base, { drops: true }) && F("word-of-revision", "saved", base, { degree: 1 }) && F("word-of-revision", "saved", base, { degree: 0 }) && !F("word-of-revision", "saved", base, { degree: 2 }));
    check("rx4: Divine Grace against a spell only; Inspiring Resilience with another saver and a mental, emotion or fear effect", F("divine-grace", "save", { isTarget: true }, { isSpell: true }) && !F("divine-grace", "save", { isTarget: true }, { isSpell: false }) && !F("divine-grace", "save", { isTarget: false }, { isSpell: true }) && F("inspiring-resilience", "save", { isTarget: true }, { traits: ["fear"], savers: 2 }) && !F("inspiring-resilience", "save", { isTarget: true }, { traits: ["fear"], savers: 1 }) && !F("inspiring-resilience", "save", { isTarget: true }, { traits: ["fire"], savers: 3 }) && !F("inspiring-resilience", "save", { isTarget: true }, { traits: ["fear"], savers: 2, saveStat: "reflex" }) && F("inspiring-resilience", "save", { isTarget: true }, { traits: ["fear"], savers: 2, saveStat: "will" }));
    check("rx4: Skeptic's Defense mental, once a day; Elemental Counter needs a slot; Prophet's Luck within 60 ft", F("skeptics-defense", "save", { isTarget: true }, { traits: ["mental"] }) && !F("skeptics-defense", "save", { isTarget: true, freqOk: false }, { traits: ["mental"] }) && !F("skeptics-defense", "save", { isTarget: true }, { traits: ["emotion"] }) && F("elemental-counter", "save", { ...base, elementSlot: true }, { isSpell: true }) && !F("elemental-counter", "save", base, { isSpell: true }) && F("prophets-luck", "save", base, {}) && !F("prophets-luck", "save", { ...base, distTarget: 70 }, {}));
    check("rx4: after the save: Know Oneself and Schadenfreude on a critical failure, Keep Up Appearances when affected, Champion's Sacrifice an ally's failure that spares you", F("know-oneself", "saved", { isTarget: true }, { traits: ["emotion"], degree: 0 }) && !F("know-oneself", "saved", { isTarget: true }, { traits: ["emotion"], degree: 1 }) && F("schadenfreude", "saved", { isTarget: true, canCast: true }, { degree: 0 }) && !F("schadenfreude", "saved", { isTarget: true, canCast: true }, { degree: 1 }) && F("keep-up-appearances", "saved", { isTarget: true }, { traits: ["emotion"], degree: 2 }) && !F("keep-up-appearances", "saved", { isTarget: true }, { traits: ["emotion"], degree: 3 }) && F("champions-sacrifice", "saved", { ...base, distTarget: 25 }, { degree: 1 }) && !F("champions-sacrifice", "saved", { ...base, distTarget: 25, alsoSaves: true }, { degree: 1 }) && !F("champions-sacrifice", "saved", { ...base, distTarget: 25 }, { degree: 2 }) && F("champions-sacrifice", "hit", { ...base, distTarget: 25 }, { degree: 2, strike: true })); }
  check("rx4: drops and dies", R.dropsFrom({ hp: 8, hit: 8 }) && !R.dropsFrom({ hp: 8, temp: 3, hit: 10 }) && !R.dropsFrom({ hp: 0, hit: 9 }) && R.diesFrom({ character: false, hp: 5, hit: 6 }) && !R.diesFrom({ character: true, hp: 5, hit: 6, max: 20 }) && R.diesFrom({ character: true, hp: 5, hit: 40, max: 20 }) && R.diesFrom({ character: true, hp: 5, hit: 6, max: 20, wounded: 3 }) && R.diesFrom({ character: true, hp: 5, hit: 6, max: 20, wounded: 2, crit: true }) && !R.diesFrom({ character: true, hp: 5, hit: 6, max: 20, wounded: 2 }) && R.diesFrom({ character: true, hp: 5, hit: 6, max: 20, wounded: 1, dyingMax: 2 }));
  check("rx4: the numbers", R.martyrShare(8, 15) === 8 && R.martyrShare(1, 5) === 5 && R.martyrShare(10, 3) === 0 && R.breathDice(5) === "5d8" && R.breathDice(6) === "5d8" && R.breathDice(7) === "6d8" && R.breathDice(9) === "7d8" && R.prophetBy(4) === 1 && R.prophetBy(6) === 2 && R.prophetBy(9) === 3 && R.prophetRight("success", 3) && R.prophetRight("failure", 0) && !R.prophetRight("success", 1) && R.skepticRank(7) === 4 && R.skepticRank(8) === 4 && R.knowOneself(0) === 1 && R.knowOneself(2) === 2);
  check("rx4: Elemental Counter's elements and Schadenfreude's outcomes", JSON.stringify(R.counteringElements(["fire", "evocation"])) === '["water"]' && JSON.stringify(R.counteringElements(["earth"])) === '["plant","wood"]' && R.counteringElements(["metal", "plant"]).includes("fire") && R.counteringElements(["mental"]).length === 0 && R.schadenBy(3) === null && R.schadenBy(2).penalty && R.schadenBy(1).stupefied === 1 && R.schadenBy(0).stupefied === 2 && R.schadenBy(0).stunned === 1);
  check("rx4: the words", /Rin stays at 1 HP/.test(R.rx4Detail({ slug: "martyrs-intervention", ally: "Rin" })) && /5d8/.test(R.rx4Detail({ slug: "breath-of-life", rank: 5 })) && /-2 status/.test(R.rx4Detail({ slug: "prophets-luck", rank: 6, predict: "failure" })) && /make it yourself/.test(R.rx4Detail({ slug: "word-of-revision" })) && R.rx4Words({ slug: "breath-of-life", reaction: "Breath of Life" }, "The Ogre", "Rin", "harm") === "The Ogre is about to kill Rin. React with Breath of Life?" && /critically failed your save/.test(R.rx4Words({ slug: "know-oneself", reaction: "Know Oneself", degree: 0 }, "A creature", null, "saved")) && /calls for Rin's save/.test(R.rx4Words({ slug: "prophets-luck" }, "A creature", "Rin", "save")) && /calls for a save/.test(R.gateWords("save", "A creature")));
  /* 0.39.0, Moments G, H and I (release 5 of the reactions pass) and the Track list */
  { const F = R.fits;
    check("rx5: Everdistant Defense needs a champion's aura; a ranged attack at a creature in it, or a move", F("everdistant-defense", "attack", { auraFt: 15, targetInMyAura: true }, { ranged: true }) && !F("everdistant-defense", "attack", { auraFt: 15, targetInMyAura: true }, { ranged: false }) && !F("everdistant-defense", "attack", { auraFt: 15, targetInMyAura: false }, { ranged: true }) && !F("everdistant-defense", "attack", { auraFt: 0, targetInMyAura: true }, { ranged: true }) && F("everdistant-defense", "move", { auraFt: 15 }) && !F("everdistant-defense", "move", { auraFt: 0 }) && R.KNOWN["everdistant-defense"].stops && R.makesItself("everdistant-defense"));
    check("rx5: Zephyr Slip on a move while it can be cast; the player's to make", F("zephyr-slip", "move", { canCast: true }) && !F("zephyr-slip", "move", { canCast: false }) && !F("zephyr-slip", "attack", { canCast: true }) && R.makesItself("zephyr-slip") && !R.KNOWN["zephyr-slip"].stops);
    check("rx5: Comforting Presence: an adjacent ally (never yourself) becomes frightened or stupefied", F("comforting-presence", "cond", { isAllyOfTarget: true, distTarget: 5 }, { cond: "frightened" }) && F("comforting-presence", "cond", { isAllyOfTarget: true, distTarget: 5 }, { cond: "stupefied" }) && !F("comforting-presence", "cond", { isAllyOfTarget: true, distTarget: 10 }, { cond: "frightened" }) && !F("comforting-presence", "cond", { isTarget: true }, { cond: "frightened" }) && !F("comforting-presence", "cond", { isAllyOfTarget: true, distTarget: 5 }, { cond: "sickened" }) && !R.makesItself("comforting-presence"));
    check("rx5: Miraculous Intervention: an adjacent fiend or undead; your roll only above your level", F("miraculous-intervention", "react", { dist: 5 }, { foeTraits: ["undead", "mindless"] }) && F("miraculous-intervention", "react", { dist: 5 }, { foeTraits: ["fiend"] }) && !F("miraculous-intervention", "react", { dist: 10 }, { foeTraits: ["undead"] }) && !F("miraculous-intervention", "react", { dist: 5 }, { foeTraits: ["humanoid"] }) && !R.makesItself("miraculous-intervention") && R.makesItself("miraculous-intervention", { makes: true }) && !R.makesItself("shield-block", { makes: false }));
    check("rx5: every new row is a reaction the module knows", ["everdistant-defense", "zephyr-slip", "comforting-presence", "miraculous-intervention"].every(k => R.reactionsOf([{ slug: k, name: k, actionType: "reaction", ...(R.KNOWN[k].spell ? { spell: { entryId: "e", spellId: "s", rank: 4 } } : {}) }])[0]?.known)); }
  { const route = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]], m = { size: 1, elev: 0 };
    const z = R.zoneGates(route, m, [{ id: "zs", pos: [5, 1], span: 1, elev: 0, ft: 5, enter: true }, { id: "ed", pos: [6, 3], span: 1, elev: 0, ft: 15, enter: false }]);
    check("rx5: Zephyr Slip asks as the mover enters a space within 5 ft (the end square too); Everdistant Defense before it steps into the aura", JSON.stringify(z) === '[{"k":4,"ids":["zs","ed"]}]' && JSON.stringify(R.zoneGates(route, m, [{ id: "ed", pos: [6, 2], span: 1, elev: 0, ft: 15 }])) === '[{"k":3,"ids":["ed"]}]');   /* (6,3) is 15 ft from (5,0) only; (6,2) from (4,0) */
    check("rx5: inside the aura from the start: asked before it moves; a mover that starts within 5 ft is asked at its next square within 5 ft", JSON.stringify(R.zoneGates(route, m, [{ id: "ed", pos: [0, 1], span: 1, elev: 0, ft: 15 }])) === '[{"k":0,"ids":["ed"]}]' && JSON.stringify(R.zoneGates(route, m, [{ id: "zs", pos: [0, 1], span: 1, elev: 0, ft: 5, enter: true }])) === '[{"k":1,"ids":["zs"]}]' && R.zoneGates(route, m, [{ id: "zs", pos: [0, 5], span: 1, elev: 0, ft: 5, enter: true }]).length === 0 && R.zoneGates([[0, 0]], m, [{ id: "x", pos: [0, 1], ft: 5, enter: true }]).length === 0);
    check("rx5: Comforting Presence lowers each adjacent ally's and raises yours by 1 a kind", JSON.stringify(R.comfortPlan([{ id: "a", name: "Ann", frightened: 2, stupefied: 0 }, { id: "b", name: "Bo", frightened: 0, stupefied: 1 }, { id: "c", name: "Cy" }])) === '{"lowered":[{"id":"a","name":"Ann","conds":["frightened"]},{"id":"b","name":"Bo","conds":["stupefied"]}],"up":["frightened","stupefied"]}' && JSON.stringify(R.comfortPlan([])) === '{"lowered":[],"up":[]}');
    check("rx5: the windows' words", /moving through your champion's aura/.test(R.rx5Words("everdistant-defense", "move", "A creature")) && /ranged attack at Rin, in your champion's aura/.test(R.rx5Words("everdistant-defense", "attack", "The Ogre", { ally: "Rin" })) && /within 5 feet of you.*away from that creature/.test(R.rx5Words("zephyr-slip", "move", "A creature")) && /Rin becomes stupefied/.test(R.rx5Words("comforting-presence", "cond", "x", { ally: "Rin", cond: "stupefied" })) && /disrupted/.test(R.rx5Words("miraculous-intervention", "react", "The Ghoul")) && /AC \(19\)/.test(R.rx5Words("miraculous-intervention", "react", "The Ghoul", { higher: true, gm: true, ac: 19 })) && !/19/.test(R.rx5Words("miraculous-intervention", "react", "The Ghoul", { higher: true, ac: 19 })));
    check("rx5: the Track list names each character's own, then the three anyone has", R.trackWords([{ name: "Val", reaction: "Shield Wall", slug: "shield-wall" }, { name: "Val", reaction: "Shield Wall", slug: "shield-wall" }, { name: "Val", reaction: "Aid", slug: "aid" }]) === "Yours to play, no moment the module sees: Val's Shield Wall, Grab an Edge, Arrest a Fall, Aid (on the party's own turns)." && R.trackWords([]) === "Yours to play, no moment the module sees: Grab an Edge, Arrest a Fall, Aid (on the party's own turns)." && R.TRACK.includes("brine-dragon-bile") && R.TRACK.length === 30 && R.TRACK.every(k => !R.KNOWN[k]));
    check("rx5: her card names whom a Moment A to C row is for", R.rxWords({ slug: "apparition-cloud", reaction: "Apparition Cloud" }, "Dire Wolf", "Test Hero") === "Dire Wolf attacks Test Hero. React with Apparition Cloud?"); }
  /* 0.38.0 (Rhea, 2026-11-17: "You should be recording the full damage"): the line gives PF2e's figure, past 0 HP, not the HP lost */
  check("rx: the full damage, not the HP lost (8 left, 15 dealt: 15)", R.fullDamage({ dealt: 15, was: 8, now: 0 }) === 15 && R.harmWords({ name: "Rin", hit: 16, taken: R.fullDamage({ dealt: 15, was: 8, now: 0 }), resist: 1 }) === "Rin takes 15 (the hit was 16; Glimpse of Redemption, refused: resistance 1 to all of it).");
  check("rx: no update from PF2e: the HP lost, or nothing known", R.fullDamage({ dealt: null, was: 10, now: 4 }) === 6 && R.fullDamage({ was: 4, now: 4 }) === 0 && R.fullDamage({}) === null && R.fullDamage({ was: 5 }) === null && R.fullDamage({ dealt: 0, was: 9, now: 9 }) === 0 && R.fullDamage({ dealt: "7", was: 3, now: 0 }) === 7 && R.fullDamage({ dealt: NaN, was: 9, now: 2 }) === 7);
  check("pr: every reduction says why, with the numbers", R.harmWords({ name: "Rin", enemy: "the creature", hit: 12, taken: 7, resist: 5 }) === "Rin takes 7 (the hit was 12; Glimpse of Redemption, refused: resistance 5 to all of it)." && R.harmWords({ name: "Rin", enemy: "The Wolf", repent: true, hit: 12 }) === "Rin is unharmed: The Wolf repented (Glimpse of Redemption)." && R.harmWords({ name: "Aur", hit: 6, taken: 4, less: 2 }) === "Aur takes 4 (the hit was 6; Interposing Earth: 2 less, and the barrier is destroyed)." && /resistance 5.*Interposing Earth: 2 less.*Shield Block/.test(R.harmWords({ name: "A", hit: 20, taken: 3, resist: 5, less: 2, block: true })) && R.harmWords({ name: "A", hit: 5, taken: 5 }) === "");
  check("pr: a hit turned into a miss says why", R.missWords("Aur", "Interposing Earth") === "The hit at Aur becomes a miss: cover from Interposing Earth." && R.missWords("Val", "Reactive Shield") === "The hit at Val becomes a miss: Reactive Shield.");
  check("pr: the question's words", R.gateWords("harm", "A creature", { kind: "Rin (12 damage)", reaction: "Glimpse of Redemption" }) === "A creature is about to damage Rin (12 damage), and both are in your champion's aura. React with Glimpse of Redemption?" && R.gateWords("area", "The Pyro", { kind: "Fireball", reaction: "Interposing Earth" }) === "The Pyro's Fireball is about to catch you in its area. React with Interposing Earth?" && R.gateWords("hit", "The Pyro", { kind: "Needle Darts", reaction: "Shield Block" }) === "The Pyro's Needle Darts hits you. React with Shield Block?" && R.gateWords("hit", "The Wolf", { reaction: "Shield Block" }) === "The Wolf's Strike hits you. React with Shield Block?");
  check("pr: the thinker is told the choice in words, never numbers", /repent/.test(R.choiceWords("E2")) && /refuse/.test(R.choiceWords("E2")) && /E2/.test(R.choiceWords("E2")) && !/\d/.test(R.choiceWords(null)) && /your enemy/.test(R.choiceWords(null)) && R.CHOICES.join() === "repent,refuse");
  /* the choice event */
  check("pr: a choice is told from a plan", B.isChoice({ choice: "repent" }) && B.isChoice('{"choice":"refuse","reason":"x"}') && !B.isChoice({ steps: [{ do: "none" }] }) && !B.isChoice({ choice: "repent", steps: [] }) && !B.isChoice("nope") && !B.isChoice(null));
  check("pr: a choice is cleaned or refused in words", B.cleanChoice({ choice: "repent", reason: "It  is beaten\n" }).choice === "repent" && B.cleanChoice({ choice: "repent", reason: "It  is beaten\n" }).reason === "It is beaten" && B.cleanChoice('{"choice":"refuse"}').ok && !B.cleanChoice({ choice: "maybe" }).ok && /repent/.test(B.cleanChoice({ steps: [] }).reason) && !B.cleanChoice("{").ok);
  /* Moment E, a monster casts a spell (0.36.0, rx-1) */
  { const F = R.fits;
    check("cast: Counterspell only with a copy to spend", F("counterspell-prepared", "cast", { hasSame: true }, { rank: 1 }) && !F("counterspell-prepared", "cast", {}, { rank: 1 }) && F("counterspell-spontaneous", "cast", { hasSame: true }) && !F("counterspell-prepared", "attack", { hasSame: true }));
    check("cast: Recognize Spell only for a spell it doesn't know", F("recognize-spell", "cast", { knowsIt: false }) && !F("recognize-spell", "cast", { knowsIt: true }));
    check("cast: Nullify within 120 ft and up to 9th rank", F("nullify", "cast", { dist: 120, canCast: true }, { rank: 9 }) && !F("nullify", "cast", { dist: 125, canCast: true }, { rank: 3 }) && !F("nullify", "cast", { dist: 30, canCast: true }, { rank: 10 }) && !F("nullify", "cast", { dist: 30, canCast: false }, { rank: 3 }));
    check("cast: Shadow Siphon within 60 ft, a damaging spell only", F("shadow-siphon", "cast", { dist: 60, canCast: true }, { damaging: true }) && !F("shadow-siphon", "cast", { dist: 60, canCast: true }, { damaging: false }) && !F("shadow-siphon", "cast", { dist: 65, canCast: true }, { damaging: true }));
    check("cast: Mimic Spell needs its tradition and a rank no higher than its own", F("mimic-spell", "cast", { dist: 30, canCast: true, tradition: "arcane", spellRank: 8 }, { tradition: "arcane", rank: 8 }) && !F("mimic-spell", "cast", { dist: 30, canCast: true, tradition: "arcane", spellRank: 8 }, { tradition: "divine", rank: 2 }) && !F("mimic-spell", "cast", { dist: 30, canCast: true, tradition: "arcane", spellRank: 8 }, { tradition: "arcane", rank: 9 }));
    check("cast: Spell Riposte only for the target, Redirect Teleportation only for a teleport", F("spell-riposte", "cast", { isTarget: true, canCast: true }) && !F("spell-riposte", "cast", { isTarget: false, canCast: true }) && F("redirect-teleportation", "cast", { dist: 60 }, { teleport: true }) && !F("redirect-teleportation", "cast", { dist: 60 }, { teleport: false }));
    check("cast: the makes-it-yourself rows (Reactive Strike and the Pause rows)", R.makesItself("reactive-strike") && R.makesItself("mimic-spell") && R.makesItself("spell-riposte") && R.makesItself("redirect-teleportation") && !R.makesItself("counterspell-prepared") && !R.makesItself("shield-block") && !R.makesItself("recognize-spell"));
    check("cast: counteract by degree (Player Core pg. 431)", R.counteracts(3, 1, 4) && !R.counteracts(3, 1, 5) && R.counteracts(2, 1, 2) && !R.counteracts(2, 1, 3) && R.counteracts(1, 2, 1) && !R.counteracts(1, 2, 2) && !R.counteracts(0, 5, 1));
    check("cast: Counterspell spends the lowest copy that still works on a success, else the highest", R.counterCopy([{ rank: 1 }, { rank: 3 }, { rank: 4 }], 4).rank === 3 && R.counterCopy([{ rank: 1 }, { rank: 2 }], 5).rank === 2 && R.counterCopy([], 1) === null && R.counterCopy([{ rank: 1 }], 1).rank === 1);
    check("cast: Recognize Spell's DC by rank and rarity (GM Core pg. 52)", R.recognizeDc(1) === 15 && R.recognizeDc(3) === 20 && R.recognizeDc(10) === 39 && R.recognizeDc(2, "uncommon") === 20 && R.recognizeDc(5, "rare") === 31 && R.recognizeDc(1, "unique") === 25);
    check("cast: Recognize Spell's own rules (untrained no better than failure; automatic no worse than success)", R.recognizeDegree(3, { prof: 0 }) === 1 && R.recognizeDegree(0, { prof: 1, rank: 2 }) === 2 && R.recognizeDegree(0, { prof: 1, rank: 3 }) === 0 && R.recognizeDegree(1, { prof: 2, rank: 4 }) === 2 && R.recognizeDegree(1, { prof: 4, rank: 10, rarity: "rare" }) === 1 && R.recognizeDegree(3, { prof: 1, rank: 1 }) === 3);
    const cs = { slug: "counterspell-prepared", reaction: "Counterspell", copy: { rank: 1 }, mod: 7, dc: 16 };
    check("cast: the window's words (Counterspell names the spell; others don't, the GM's card does)", R.castWords(cs, "Kobold", "Fear") === "Kobold is casting Fear. You have Fear prepared. Counterspell? It uses up your prepared Fear." && R.castWords({ slug: "recognize-spell", reaction: "Recognize Spell" }, "A creature", "Fear") === "A creature is casting a spell. React with Recognize Spell?" && /Fear/.test(R.castWords({ slug: "recognize-spell", reaction: "Recognize Spell" }, "Kobold", "Fear", true)) && /at you/.test(R.castWords({ slug: "spell-riposte", reaction: "Spell Riposte" }, "K", "Fear")));
    check("cast: what each would do in numbers", R.castDetail(cs) === "counteract check +7 vs DC 16" && R.castDetail({ slug: "nullify", rank: 3 }) === "counteracted automatically; you lose 3d8 HP" && /halved/.test(R.castDetail({ slug: "shadow-siphon", mod: 9, dc: 20 })) && R.castDetail({ slug: "mimic-spell" }) === "then make it yourself" && /at once/.test(R.castDetail({ slug: "recognize-spell", auto: true })) && /Arcana \+5/.test(R.castDetail({ slug: "recognize-spell", skillName: "Arcana", mod: 5 })));
    check("cast: the public line says why", R.counterLine({ who: "Wiz", monster: "Kobold", spell: "fear", total: 19, dc: 16, degree: 2, ok: true }) === "Wiz uses Counterspell on Kobold's fear: counteract check 19 vs DC 16, success. The spell is lost." && /goes on/.test(R.counterLine({ ok: false })) && /on a creature's Fear/.test(R.counterLine({ who: "W", monster: "A creature", spell: "Fear", ok: true })) && /halved/.test(R.counterLine({ ok: true, halved: true })));
    check("cast: what Recognize Spell tells the player", /Fear \(1st rank\).*\+1/.test(R.recognizeWords(3, "Fear", 1)) && R.recognizeWords(2, "Fear", 3) === "You recognize it: Fear (3rd rank)." && /don't/.test(R.recognizeWords(1)) && /GM tells you/.test(R.recognizeWords(0)));
    check("cast: Shadow Siphon halves the spell's damage", spellMultiplier({ mode: "attack" }, { attack: { degree: 3 }, siphon: true }) === 1 && spellMultiplier({ mode: "save" }, { save: { degree: 1 }, siphon: true }) === 0.5 && JSON.stringify(areaHurt({ rows: ["a", "b"], saves: { a: 0, b: 2 }, siphon: true })) === '{"a":1,"b":0.25}');
    check("cast: gateWords for a cast", R.gateWords("cast", "Kobold", { kind: "Fear", reaction: "Nullify" }) === "Kobold is casting Fear. React with Nullify?");
  }  /* Moments A to C (0.37.0, rx-2) */
  { const F = R.fits, cc = { canCast: true }, j = x => JSON.stringify(x);
    check("rx3 (0.37.1): a reactor's own damage rows share one window; a reaction for someone else keeps its own", R.harmGroup({ id: "t:blazing-spirit", slug: "blazing-spirit", token: "t" }, "t") === null && R.harmGroup({ id: "t:deflecting-wave", slug: "deflecting-wave", token: "t" }, "t") === null
      && R.harmGroup({ id: "c:glimpse-of-redemption", slug: "glimpse-of-redemption", token: "c" }, "t") === "c:glimpse-of-redemption" && R.harmGroup({ id: "s:scintillating-safeguard", slug: "scintillating-safeguard", token: "s" }, "s") === null && R.harmGroup({ id: "s:scintillating-safeguard", slug: "scintillating-safeguard", token: "s" }, "a") === "s:scintillating-safeguard");
    check("rx3: Apparition Cloud only with the familiar near, as the target", F("apparition-cloud", "attack", { isTarget: true, familiarNear: true }) && !F("apparition-cloud", "attack", { isTarget: true }) && !F("apparition-cloud", "attack", { familiarNear: true }) && R.flatOf("apparition-cloud") === 5);
    check("rx3: Cloud Dragon's Cloak for you or an ally within 60 ft, ranged attacks only", F("cloud-dragons-cloak", "attack", { isTarget: true, ...cc }, { ranged: true }) && F("cloud-dragons-cloak", "attack", { isAllyOfTarget: true, distTarget: 60, ...cc }, { ranged: true })
      && !F("cloud-dragons-cloak", "attack", { isAllyOfTarget: true, distTarget: 65, ...cc }, { ranged: true }) && !F("cloud-dragons-cloak", "attack", { isTarget: true, ...cc }, { ranged: false }) && !F("cloud-dragons-cloak", "attack", { isTarget: true }, { ranged: true }) && R.flatOf("cloud-dragons-cloak") === 11);
    check("rx3: Curse of Recoil before any ranged attack within 120 ft; Anchoring Air a melee Strike at you", F("curse-of-recoil", "ranged", { dist: 120, ...cc }) && !F("curse-of-recoil", "ranged", { dist: 125, ...cc }) && !F("curse-of-recoil", "attack", { dist: 10, ...cc })
      && F("anchoring-air", "attack", { isTarget: true, ...cc }, { melee: true }) && !F("anchoring-air", "attack", { isTarget: true, ...cc }, { melee: false }));
    check("rx3: what the monster's save does (Curse of Recoil, Anchoring Air)", R.curseBy("curse-of-recoil", 3) === null && R.curseBy("curse-of-recoil", 2).penalty === 0 && R.curseBy("curse-of-recoil", 2).offGuard && R.curseBy("curse-of-recoil", 1).penalty === -1 && R.curseBy("curse-of-recoil", 0).penalty === -2 && R.curseBy("curse-of-recoil", 0).lasting
      && R.curseBy("anchoring-air", 2).thisAttack && R.curseBy("anchoring-air", 1).turn && !R.curseBy("anchoring-air", 1).immobilized && R.curseBy("anchoring-air", 0).immobilized && R.curseBy("anchoring-air", 3) === null);
    check("rx3: the public lines after a save", /fails at its Will save, so its ranged attack takes -1/.test(R.curseWords("curse-of-recoil", "Kobold", 1, "Aur")) && /critically succeeds/.test(R.curseWords("anchoring-air", "Kobold", 3)) && /immobilized/.test(R.curseWords("anchoring-air", "Kobold", 0)));
    check("rx3: Whisper of Warning on a hit that isn't critical, the lower roll kept", F("whispers-of-warning", "hit", { isTarget: true, freqOk: true }, { degree: 2 }) && !F("whispers-of-warning", "hit", { isTarget: true }, { degree: 3 }) && !F("whispers-of-warning", "hit", { isTarget: true, freqOk: false }, { degree: 2 })
      && R.rerollLower({ total: 20, natural: 12 }, 3).total === 11 && R.rerollLower({ total: 20, natural: 12 }, 15).total === 20);
    check("rx3: Sacrifice Armor, Hidebound and Rebounding Barrier need a Strike with physical damage", F("sacrifice-armor", "hit", { isTarget: true }, { strike: true, damageTypes: ["slashing"] }) && !F("sacrifice-armor", "hit", { isTarget: true }, { strike: true, damageTypes: ["fire"] }) && !F("sacrifice-armor", "hit", { isTarget: true }, { strike: false })
      && F("hidebound", "hit", { isAllyOfTarget: true, distTarget: 60, ...cc }, { strike: true }) && F("rebounding-barrier", "hit", { isTarget: true, ...cc }, { strike: true, damageTypes: ["piercing"] }) && R.sacrificeLess(3) === 6);
    check("rx3: the Pause rows on a hit (a critical for Wooden Double, an ally only for Champion's Sacrifice)", F("wooden-double", "hit", { isTarget: true, ...cc }, { degree: 3 }) && !F("wooden-double", "hit", { isTarget: true, ...cc }, { degree: 2 })
      && F("champions-sacrifice", "hit", { isAllyOfTarget: true, distTarget: 30, ...cc }, { strike: true }) && !F("champions-sacrifice", "hit", { isTarget: true, ...cc }, { strike: true }) && R.makesItself("drop-dead") && KNOWN["vanish-weapon"].stops);
    check("rx3: the damage rows' triggers", F("blazing-spirit", "harm", { isTarget: true, freqOk: true }, { melee: true, attack: true }) && !F("blazing-spirit", "harm", { isTarget: true }, { melee: false, attack: true })
      && F("calcifying-sand", "harm", { isTarget: true }, { close: true, attack: true }) && !F("calcifying-sand", "harm", { isTarget: true }, { close: false, attack: true }) && !F("calcifying-sand", "harm", { isTarget: true, freqOk: false }, { close: true, attack: true })
      && F("consume-power", "harm", { isTarget: true }, { damageTypes: ["sonic"] }) && !F("consume-power", "harm", { isTarget: true }, { damageTypes: ["cold"] })
      && F("deflecting-wave", "harm", { isTarget: true }, { damageTypes: ["fire"] }) && !F("deflecting-wave", "harm", { isTarget: true, offGuard: true }, { damageTypes: ["fire"] })
      && F("blood-vendetta", "harm", { isTarget: true, dist: 5, ...cc }, { damageTypes: ["piercing"] }) && !F("blood-vendetta", "harm", { isTarget: true, dist: 5, canBleed: false, ...cc }, { damageTypes: ["piercing"] })
      && F("scintillating-safeguard", "harm", { isAllyOfTarget: true, distTarget: 30, ...cc }) && F("volcanic-escape", "harm", { isTarget: true, inAura: true }) && !F("volcanic-escape", "harm", { isTarget: true })
      && F("pyrefowl-rebuke", "harm", { isTarget: true, dist: 10, ...cc }, { strike: true }) && !F("pyrefowl-rebuke", "harm", { isTarget: true, dist: 15, ...cc }, { strike: true }));
    check("rx3: Shield of Reckoning like Glimpse of Redemption, with a raised shield and an attack's physical damage", F("shield-of-reckoning", "harm", { isAlly: true, inAura: true, shieldRaised: true }, { attack: true, damageTypes: ["slashing"] }) && !F("shield-of-reckoning", "harm", { isAlly: true, inAura: true }, { attack: true })
      && !F("shield-of-reckoning", "harm", { isAlly: true, inAura: true, shieldRaised: true }, { attack: false }));
    check("rx3: resistances by the rules", j(R.resistFor("hidebound", { rank: 2 })) === j({ type: "physical", value: 5, except: "adamantine" }) && R.resistFor("hidebound", { rank: 4 }).value === 8
      && j(R.resistFor("rebounding-barrier", { rank: 5, types: ["fire", "slashing"] })) === j({ type: "slashing", value: 12 }) && R.resistFor("rebounding-barrier", { rank: 4, types: ["fire"] }) === null
      && R.resistFor("blazing-spirit", { level: 7 }).value === 7 && R.resistFor("calcifying-sand", { level: 4 }).type === "physical"
      && j(R.resistFor("deflecting-wave", { level: 3, types: ["slashing", "acid"] })) === j({ type: "acid", value: 6 }) && j(R.resistFor("deflecting-wave", { level: 3, types: ["bludgeoning"] })) === j({ type: "bludgeoning", value: 3 })
      && R.resistFor("eat-fire", { rank: 1 }).value === 5 && R.resistFor("eat-fire", { rank: 4 }).value === 10 && R.cantripRank(7) === 4
      && R.resistFor("scintillating-safeguard", { rank: 6, types: ["cold"] }).value === 10 && R.resistFor("warping-pull", { rank: 4 }).value === 10);
    check("rx3: what the attacker takes back", R.reboundBack(4) === 5 && R.reboundBack(6) === 7 && j(R.blazingBack(6)) === j({ dice: "1d6", persistent: 1 }) && R.blazingBack(12).dice === "2d6" && R.blazingBack(18).persistent === 3
      && R.bloodDice(2) === "2d6" && R.bloodDice(4) === "4d6" && R.volcanicDice(6) === "1d6" && R.volcanicDice(10) === "2d6" && R.pyrefowlDice(2) === "1d6" && R.pyrefowlDice(4) === "2d6"
      && R.bloodBy(0).mult === 2 && R.bloodBy(1).weak && R.bloodBy(2).mult === 0.5 && R.bloodBy(3).mult === 0 && R.calcifyBy(0) === "petrified" && R.calcifyBy(1) === "slowed" && R.calcifyBy(2) === null);
    check("rx3: the window's words and numbers", R.rxDetail({ slug: "apparition-cloud" }) === "the attack needs a DC 5 flat check to hit you" && /resistance 6 to this damage; the attacker takes 1d6 fire/.test(R.rxDetail({ slug: "blazing-spirit", level: 6, resist: R.resistFor("blazing-spirit", { level: 6 }) }))
      && R.rxDetail({ slug: "warping-pull" }) === "then make it yourself" && R.rxWords({ slug: "hidebound", reaction: "Hidebound" }, "Kobold", "Rin") === "Kobold's Strike hits Rin. React with Hidebound?" && R.rxWords({ slug: "curse-of-recoil", reaction: "Curse of Recoil" }, "A creature") === "A creature is about to make a ranged attack. React with Curse of Recoil?");
  }

  check("barrier: its numbers follow the rank it was cast at (AC 5, Hardness 2, 5 HP; 4th rank Hardness 8, 20 HP; 3 rounds)", R.barrierStats(1).hardness === 2 && R.barrierStats(1).hp === 5 && R.barrierStats().ac === 5 && R.barrierStats(4).hardness === 8 && R.barrierStats(5).hp === 20 && R.barrierStats(3).hp === 5 && R.barrierStats(1).rounds === 3);
  { const E = R.barrierEdge, j = x => JSON.stringify(x);
    const east = E({ pos: [5, 5], span: 1 }, { x: 9.5, y: 5.5 }), west = E({ pos: [5, 5], span: 1 }, { x: 1.5, y: 6.5 }), north = E({ pos: [5, 5], span: 1 }, { x: 5.5, y: 1.5 }), south = E({ pos: [5, 5], span: 1 }, { x: 6.5, y: 9.5 });
    check("barrier: on the caster's edge toward the source (east, west, north, south)", east.side === "east" && j(east.a) === "[6,5]" && j(east.b) === "[6,6]" && j(east.near) === "[5,5]" && j(east.far) === "[6,5]"
      && west.side === "west" && j(west.a) === "[5,5]" && j(west.far) === "[4,5]" && north.side === "north" && j(north.a) === "[5,5]" && j(north.b) === "[6,5]" && j(north.far) === "[5,4]" && south.side === "south" && j(south.a) === "[5,6]" && j(south.far) === "[5,6]");
    const diag = E({ pos: [5, 5], span: 1 }, { x: 8.5, y: 8.5 }), big = E({ pos: [5, 5], span: 2 }, { x: 10.5, y: 6.2 }), same = E({ pos: [5, 5], span: 1 }, { x: 5.5, y: 5.5 });
    check("barrier: a tie goes east or west, a Large caster's edge on the row nearest the source, the same square east", diag.side === "east" && j(diag.a) === "[6,5]" && big.side === "east" && j(big.a) === "[7,6]" && j(big.near) === "[6,6]" && same.side === "east"); }
  check("barrier: its picture's words and the card's line", R.barrierLabel({ hp: 3, max: 5, left: 2 }) === "Earth barrier 3/5 HP · 2 rounds" && R.barrierLabel({ hp: -2, max: 5, left: 1 }) === "Earth barrier 0/5 HP · 1 round" && /stands on the edge east of \{them\}: a wall no one can pass, cover behind it, AC 5, Hardness 2, 5 HP, 3 rounds left/.test(R.barrierCardWords("Mira", { side: "east", ac: 5, hardness: 2, hp: 5, left: 3 })));
  check("barrier: a blow takes its Hardness off, never below 0; the line for everyone", R.slabHit(6, 2) === 4 && R.slabHit(1, 2) === 0 && R.slabHit(7.9, 2) === 5 && R.slabHit("x") === 0
    && R.slabWords({ who: "Goblin Warrior", outcome: "hit", rolled: 6, dealt: 4, hardness: 2, hp: 1, max: 5 }) === "Goblin Warrior struck the earth barrier: hit, 6 damage, 4 after its Hardness 2. It stands at 1/5 HP." && /: miss\. It crumbles\.$/.test(R.slabWords({ outcome: "miss", hp: 0 })) && /It was already gone\.$/.test(R.slabWords({ outcome: "hit", hp: 0, gone: true })));
  check("ready: the trigger is one short line; the card's words", R.cleanTrigger("  Strike when\n a goblin  comes ") === "Strike when a goblin comes" && R.cleanTrigger("x".repeat(200)).length === 120 && R.cleanTrigger(null) === "" && R.READY_WAIT_MS === 3000
    && R.readyWords("Odile", "Strike when a goblin comes next to me") === 'Odile has an action readied: "Strike when a goblin comes next to me". Each step waits 3 s before it goes on, so Odile\'s player can press Now!' && /^Odile has an action readied\. /.test(R.readyWords("Odile", "")) && /stopped in the square it was entering/.test(R.readiedWords("Odile", true)) && !/stopped/.test(R.readiedWords("Odile")));
  check("pr: a choice can carry the event's number back", B.cleanChoice({ choice: "refuse", seq: 12 }).seq === 12 && B.cleanChoice({ choice: "refuse" }).seq === null && B.cleanChoice({ choice: "refuse", seq: "x" }).seq === null);
  const slim = B.choicePacket({ schema: 4, mind: { mind: "Cunning" }, notebook: { remembers: ["x"] }, you: { label: "M2", name: "Goblin", hp: "6/6", conditions: [], strikes: [{ id: "a" }], climb: {} }, allies: [{ label: "M1", name: "Wolf", square: [1, 2], healthWord: "Fine", conditions: [] }], perceived: [{ label: "E1", state: "observed", square: [3, 4], gear: ["Sword"], healthWord: "Hurt", distance: 5, conditions: ["prone"] }, { state: "hidden", square: [9, 9] }], ground: { rows: [] }, round: 2 });
  check("pr: a choice's packet is cut down to what the choice rests on", slim.mind.mind === "Cunning" && slim.notebook.remembers[0] === "x" && slim.you.hp === "6/6" && !("strikes" in slim.you) && !("ground" in slim) && slim.allies[0].name === "Wolf" && !("square" in slim.allies[0]) && slim.perceived.length === 1 && slim.perceived[0].healthWord === "Hurt" && slim.perceived[0].conditions[0] === "prone" && !("gear" in slim.perceived[0]) && B.choicePacket(null) === null, JSON.stringify(slim));
  const req = { round: 2, state: "running", choice: { seq: 9, kind: "glimpse-of-redemption", ally: "E2", words: "w", angel: true } }, ev = { seq: 9, kind: "choice", requestId: "r", combatId: "c", choiceSeq: 9 };
  check("pr: a choice event lives while its question is open", B.live(ev, req) && !B.live(ev, { ...req, choice: { ...req.choice, answer: "refuse" } }) && !B.live(ev, { ...req, choice: { ...req.choice, seq: 10 } }) && !B.live(ev, { ...req, state: "manual" }) && !B.live(ev, { ...req, choice: { ...req.choice, gaveUp: true } }) && !B.live(ev, { round: 2 }));
  const out = B.choiceOut(ev, req, { you: { label: "M1" } });
  check("pr: what the thinker gets for a choice", out.kind === "choice" && out.requestId === "r" && out.monster === "M1" && out.choice.on === "E2" && out.choice.answers.join() === "repent,refuse" && out.packet.you.label === "M1" && !("strikes" in out.packet.you) && /"seq": 9/.test(out.choice.answerWith) && B.choiceOut(ev, req, null).monster === null);
  check("pr: a choice waits on Angel for the machine's time, on the GM as a person", B.stallOf({ state: "running", since: 0, choice: { angel: true } }, { now: 61000 })?.state === "choosing" && B.stallOf({ state: "running", since: 0, choice: { angel: true } }, { now: 59000 }) === null && B.stallOf({ state: "running", since: 0, choice: { angel: false } }, { now: 61000 }) === null && B.stallOf({ state: "running", since: 0, choice: { angel: false } }, { now: 181000 })?.kind === "person" && B.stallOf({ state: "running", since: 0, choice: { angel: true, gaveUp: true } }, { now: 61000 }) === null && B.stallOf({ state: "running", since: 0, choice: { angel: true, answer: "refuse" } }, { now: 61000 })?.state === "running" && /Repent or Refuse/.test(B.stallWords({ state: "choosing", waited: 61000 })));
  /* ---------- the leader's orders (0.28.0, monster minds 3b) ---------- */
  {
    const O = await import("../../scripts/orders.mjs"), Mem2 = await import("../../scripts/memory.mjs");
    /* an order is data */
    let c = O.cleanOrder({ part: "objective", target: "E2", say: "  Burn the one   in robes! ", text: "the wizard hides behind the north pillar" });
    check("order: a thinker's order is a label or a place, never prose; the sentence said aloud is kept apart", c.ok && c.order.part === "objective" && c.order.target === "E2" && c.order.say === "Burn the one in robes!" && !("text" in c.order));
    check("order: a GM's own words are kept (already in labels), and win over a label", (() => { const g = O.cleanOrder({ part: "job", job: "r1", target: "E2", text: "cover the door and shoot E3" }, { gm: true }); return g.ok && g.order.text === "cover the door and shoot E3" && !("target" in g.order) && g.order.job === "r1"; })());
    check("order: needs a part, and a label or a place for all but the fall-back", /needs "part"/.test(O.cleanOrder({ part: "attack" }).reason) && /needs "target"/.test(O.cleanOrder({ part: "objective" }).reason) && /needs "target"/.test(O.cleanOrder({ part: "objective", target: "Valeros" }).reason) && O.cleanOrder({ part: "fallBack", target: "E1" }).order.target === undefined && O.cleanOrder({ part: "objective", at: [3, 4] }).order.at.join() === "3,4" && !O.cleanOrder({ part: "objective", at: [3, -1] }).ok);
    check("order: a job order names a kind by its id", /needs "job"/.test(O.cleanOrder({ part: "job", target: "E1" }).reason) && /needs "job"/.test(O.cleanOrder({ part: "job", job: "archers", target: "E1" }).reason) && O.cleanOrder({ part: "job", job: "k0", at: [1, 1] }).ok);
    /* the words each hearer is sent */
    check("order: fixed words by part", O.orderWords({ part: "objective", target: "E2" }) === "everyone on E2" && O.orderWords({ part: "objective", target: "M3" }, { ally: true }) === "protect M3" && O.orderWords({ part: "objective", at: [4, 9] }) === "hold at [4, 9]" && O.orderWords({ part: "fallBack" }, { fallBack: "to the rally spot at [2, 2]" }) === "fall back to the rally spot at [2, 2]" && O.orderWords({ part: "fallBack" }) === "fall back");
    check("order: a job's words say whose", O.orderWords({ part: "job", job: "r1", target: "E2" }, { mine: true }) === "your job now: go for E2" && O.orderWords({ part: "job", job: "r1", at: [1, 2] }, { jobName: "Archer" }) === "the job of Archer now: take the square [1, 2]" && O.orderWords({ part: "job", job: "r1", text: "hold the door" }, { mine: true }) === "your job now: hold the door");
    check("order: where falling back leads, in words", O.fallBackWords({ to: "off" }) === "off the map" && O.fallBackWords({ to: "spot", at: [5, 6] }) === "to the rally spot at [5, 6]" && O.fallBackWords({}) === "" && O.fallBackWords({ to: "spot" }) === "");
    /* who may order, in what language, who hears */
    const can = o => O.canOrder({ leads: true, followers: 2, langs: ["goblin"], round: 3, last: 2, ...o });
    check("order: only a leader that can act and speak, above ground, with followers, once a round", can().ok && /doesn't lead/.test(can({ leads: false }).why) && /nobody/.test(can({ followers: 0 }).why) && /can't act/.test(can({ cantAct: "it is paralyzed" }).why) && /no language/.test(can({ langs: [] }).why) && /under the ground/.test(can({ below: true }).why) && /one a round/.test(can({ last: 3 }).why) && can({ last: null }).ok);
    check("order: spoken in the leader's language most of its followers understand", O.orderLanguage(["common", "goblin"], [["goblin"], ["goblin", "common"], ["orcish"]]) === "goblin" && O.orderLanguage(["common", "goblin"], [["common"], ["goblin"]]) === "common" && O.orderLanguage([], [["goblin"]]) === null && O.orderLanguage(["draconic"], []) === "draconic");
    const hear = (m, o = {}) => O.hearing({ member: { discipline: "trained", langs: ["goblin"], path: true, ...m }, lang: "goblin", ...o });
    check("order: who hears", hear().hears && hear().why === null && /is down/.test(hear({ fallen: true }).why) && /no spoken orders/.test(hear({ discipline: "pack" }).why) && /no spoken orders/.test(hear({ discipline: "none" }).why) && /unconscious/.test(hear({ asleep: true }).why) && /deafened/.test(hear({ deafened: true }).why) && /under the ground/.test(hear({ below: true }).why) && /language/.test(hear({ langs: ["orcish"] }).why) && /earshot/.test(hear({ path: false }).why) && hear({ path: null }).hears);
    check("order: the GM's call for the round wins, but not over being down or taking no orders", hear({ path: false }, { call: "yes" }).hears && hear({ deafened: true }, { call: "yes" }).hears && /your call/.test(hear({}, { call: "no" }).why) && !hear({ fallen: true }, { call: "yes" }).hears && !hear({ discipline: "pack" }, { call: "yes" }).hears);
    check("order: an order from the GM's box keeps its square, its kind and her words on the way to the runner", (() => { const p1 = O.toPending({ part: "objective", at: [7, 3], say: "Hold!" }, { from: "L", round: 2, ts: 1731370000000 }), p2 = O.toPending({ part: "job", job: "k12", at: [1, 1] }, { ts: 5 }), p3 = O.toPending({ part: "objective", targetId: "tok9" }, { ts: 5 }), p4 = O.toPending({ part: "job", job: "r0", text: "raw words" }, { ts: 5 });
      return p1.at.join() === "7,3" && p1.ts === 1731370000000 && O.fromPending(p1).order.at.join() === "7,3" && O.fromPending(p1).order.say === "Hold!" && O.fromPending(p2).order.job === "k12" && O.fromPending(p2).order.at.join() === "1,1" && O.fromPending(p3, { target: "E4" }).order.target === "E4" && !O.fromPending(p3).ok && O.fromPending(p4, { text: "guard E2" }).order.text === "guard E2" && !("at" in O.toPending({ part: "fallBack", at: "x" }, {})); })());
    /* a hearer's standing orders */
    let st2 = O.applyHeard({}, { part: "objective", target: "E2", say: "Burn him!" }, 2);
    check("order: the latest objective stands, without the sentence", st2.goal.r === 2 && st2.goal.o.target === "E2" && !("say" in st2.goal.o));
    st2 = O.applyHeard(st2, { part: "fallBack" }, 3); check("order: a call to fall back takes the objective's place", st2.goal.o.part === "fallBack" && st2.goal.r === 3);
    st2 = O.applyHeard(st2, { part: "objective", at: [1, 1] }, 4); check("order: and a new objective takes the fall-back's", st2.goal.o.at.join() === "1,1" && !("target" in st2.goal.o));
    for (let i = 0; i < 6; i++) st2 = O.applyHeard(st2, { part: "job", job: `r${i}`, target: "E1" }, 5 + i);
    check("order: one order a kind's job, the newest few kept", Object.keys(st2.jobs).length === O.ORDER_CAPS.jobs && !("r0" in st2.jobs) && "r5" in st2.jobs && st2.goal.r === 4 && O.applyHeard({ goal: { r: 1, o: { part: "objective", target: "E9" } } }, { part: "bad" }, 2).goal.r === 1);
    check("order: the labels its orders name", O.labelsIn({ goal: { r: 1, o: { part: "objective", target: "E2" } }, jobs: { r1: { r: 2, o: { part: "job", job: "r1", text: "shoot E3 and guard M1" } } } }).sort().join() === "E2,E3,M1" && O.labelsIn({}).length === 0);
    /* the packet's block */
    const blk = O.ordersForPacket({ standing: { goal: { r: 2, o: { part: "objective", target: "E2" } }, jobs: { r1: { r: 3, o: { part: "job", job: "r1", at: [4, 4] } } } }, wordsOf: o => O.orderWords(o, { mine: o.job === "r1" }), unseen: ["E2"], give: null });
    check("order packet: what it heard in words with the round, and whom it was only told of", blk.heard.join("|") === "round 2: everyone on E2|round 3: your job now: take the square [4, 4]" && blk.toldOf.join() === "E2" && !("give" in blk));
    check("order packet: a leader is told whether it may give one, and the kinds", JSON.stringify(O.ordersForPacket({ give: { ok: true, jobs: [{ id: "r0", name: "Soldier" }] } })) === '{"give":{"can":true,"jobs":[{"id":"r0","name":"Soldier"}]}}' && O.ordersForPacket({ give: { ok: false, why: "its band has had this round's order (one a round)" } }).give.can === false && O.ordersForPacket({}) === null && O.ordersForPacket({ unseen: ["E4"] }).toldOf.join() === "E4");
    { const big = { goal: { r: 99, o: { part: "objective", text: "x".repeat(O.ORDER_CAPS.text) } }, jobs: Object.fromEntries([0, 1, 2, 3].map(i => [`r${i}`, { r: 90 + i, o: { part: "job", job: `r${i}`, text: "y".repeat(O.ORDER_CAPS.text) } }])) };
      const full = O.ordersForPacket({ standing: big, wordsOf: o => O.orderWords(o, { jobName: "z".repeat(60) }), unseen: ["E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8"], give: { ok: true, jobs: Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, name: "n".repeat(20) })) } });
      check("order packet: the largest block stays under its cap", JSON.stringify(full).length < 1800 && full.toldOf.length === O.ORDER_CAPS.toldOf && full.give.jobs.length === 8, String(JSON.stringify(full).length)); }
    { const pk = packetOf({ you: {}, mind: { mind: "m" }, band: { way: "w" }, bandNow: { leader: "Its leader is down." }, orders: { heard: ["round 2: everyone on E2"] }, notebook: { remembers: [] } });
      check("order packet: after the leader's fall, before `you`", Object.keys(pk).slice(0, 7).join() === "schema,mind,band,notebook,bandNow,orders,you" && !("orders" in packetOf({ you: {} }))); }
    /* the plan check */
    const ictx = { actions: 3, strikes: [{ id: "bite", name: "Bite", reach: 5 }], targets: { E1: { name: "E1", square: [6, 5], size: 1 } }, me: { square: [5, 5], size: 1 }, speed: 25, cantMove: null, cantAttack: null, cantAct: null, route: () => ({ ok: false, reason: "no moves in this test" }), fresh: true, grabbed: false };
    const octx = { ...ictx, allyLabels: ["M2", "M3"], orders: { ok: true, jobs: [{ id: "r0", name: "Soldier" }, { id: "r1", name: "Archer" }], fallBack: "off the map" } };
    let op = checkPlan({ steps: [{ do: "order", part: "objective", target: "E1", say: "Get him!" }, st({ item: "bite", target: "E1" })] }, octx);
    check("order step: accepted, free, with the words its hearers get", op.ok && op.steps[0].do === "order" && op.steps[0].words === "everyone on E1" && op.steps[0].order.say === "Get him!" && spentBy(op.steps).actions === 1, JSON.stringify(op));
    check("order step: in words for the card", describeStep(op.steps[0]) === "Orders its band: everyone on E1. It says: “Get him!” (free: speaking costs no action).", describeStep(op.steps[0]));
    check("order step: a leader's own side is protected, a job names its kind, the fall-back says where", checkPlan({ steps: [{ do: "order", part: "objective", target: "M2" }] }, octx).steps[0].words === "protect M2" && checkPlan({ steps: [{ do: "order", part: "job", job: "r1", target: "E1" }] }, octx).steps[0].words === "the job of Archer now: go for E1" && checkPlan({ steps: [{ do: "order", part: "fallBack" }] }, octx).steps[0].words === "fall back off the map");
    check("order step: only a leader, only when it may", /doesn't lead a band/.test(checkPlan({ steps: [{ do: "order", part: "fallBack" }] }, ictx).reason) && /one a round/.test(checkPlan({ steps: [{ do: "order", part: "fallBack" }] }, { ...octx, orders: { ok: false, why: "its band has had this round's order (one a round)" } }).reason));
    check("order step: one a plan, a kind it has, a creature it perceives itself", /already has one/.test(checkPlan({ steps: [{ do: "order", part: "fallBack" }, { do: "order", part: "objective", target: "E1" }] }, octx).reason) && /no kind "r7"/.test(checkPlan({ steps: [{ do: "order", part: "job", job: "r7", target: "E1" }] }, octx).reason) && /doesn't perceive "E9"/.test(checkPlan({ steps: [{ do: "order", part: "objective", target: "E9" }] }, octx).reason) && /needs "target"/.test(checkPlan({ steps: [{ do: "order", part: "objective" }] }, octx).reason));
    check("order step: not after its last action", /before its last action/.test(checkPlan({ steps: [st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" }), { do: "order", part: "fallBack" }] }, octx).reason ?? "") && checkPlan({ steps: [st({ item: "bite", target: "E1" }), { do: "order", part: "fallBack" }, st({ item: "bite", target: "E1" })] }, octx).ok);
    check("order step: speech keeps a hidden creature hidden and is no attack", !revealsBefore({ do: "order" }) && !revealsAfter({ do: "order" }) && COSTS.order === 0 && STEP_KINDS.includes("order"));
    check("order step: done, for the next plan", doneStep(op.steps[0], { given: "k", heard: ["a", "b"] }).result === "given: 2 of its band heard it" && doneStep(op.steps[0], { given: "k", heard: [] }).result === "given: nobody heard it" && doneStep(op.steps[0], { skipped: "it can't speak" }).result === "not given (it can't speak)" && doneStep(op.steps[0], {}).order === "everyone on E1");
    check("order step: the plan cleaner keeps its parts and refuses bad ones", (() => { const p = cleanPlan({ steps: [{ do: "order", part: "job", job: "r1", target: "E2", at: [1, 2], say: "Archers, the robed one!" }] }); return p.ok && p.plan.steps[0].part === "job" && p.plan.steps[0].job === "r1" && p.plan.steps[0].say === "Archers, the robed one!"; })() && !cleanPlan({ steps: [{ do: "order", part: "attack" }] }).ok && !cleanPlan({ steps: [{ do: "order", part: "job", job: "the archers" }] }).ok);
    /* the leader falls */
    const mem5 = [{ id: "L", level: 3, speaks: true, discipline: "trained", standing: false }, { id: "a", level: 1, speaks: true, discipline: "trained", standing: true }, { id: "b", level: 2, speaks: true, discipline: "drilled", standing: true }, { id: "c", level: 5, speaks: false, discipline: "pack", standing: true }, { id: "d", level: 1, speaks: true, discipline: "loose", standing: true }];
    const fall = o => O.fallOutcome({ state: "down", members: mem5, leaderId: "L", ...o });
    check("leader falls: next in line is the named second, else the highest level left that follows a leader", fall({ pick: "next", second: "a" }).leader === "a" && fall({ pick: "next" }).leader === "b" && fall({ pick: "next", second: "c" }).leader === "b" && O.fallOutcome({ pick: "next", state: "dead", leaderId: "L", second: "a", members: mem5.map(m => m.id === "a" ? { ...m, standing: false } : m) }).leader === "b" && O.fallOutcome({ pick: "next", state: "down", leaderId: "L", members: [mem5[0]] }).leader === null);
    check("leader falls: a band that falls apart loses its plan, and its Trained and Drilled are Loose", (() => { const f = fall({ pick: "apart" }); return f.planGone && f.loosen.sort().join() === "a,b" && f.leader === null && !f.objective; })());
    check("leader falls: a band that fights harder goes for whoever struck the leader down, and nobody gives up", (() => { const f = fall({ pick: "harder", dropper: "E3" }); return f.objective === "kill E3, who struck the leader down" && f.never.sort().join() === "a,b,d" && !f.planGone; })() && fall({ pick: "harder" }).objective === "kill whoever struck the leader down");
    check("leader back (0.39.9): a band re-forms by most of its members that follow a leader, the leader not counted; a tie re-forms; Loose, or nobody who follows, doesn't; the fallen don't count, and only a fall that changed something re-forms", (() => { const m = (...ds) => [{ id: "L", discipline: "loose" }, ...ds.map((d, i) => ({ id: `m${i}`, discipline: d }))];
      const hf = o => O.fallOutcome({ members: [{ id: "L", standing: false, discipline: "trained" }, { id: "a", standing: true, discipline: "trained" }, { id: "b", standing: false, discipline: "loose" }, { id: "c", standing: false, discipline: "loose" }], leaderId: "L", ...o });
      return O.reformsOnReturn(m("trained", "trained", "loose"), "L") && O.reformsOnReturn(m("drilled", "loose"), "L") && !O.reformsOnReturn(m("trained", "loose", "loose"), "L") && !O.reformsOnReturn(m("loose"), "L") && !O.reformsOnReturn(m("pack", "none"), "L") && O.reformsOnReturn(m("trained", "pack", "pack"), "L") && !O.reformsOnReturn([{ id: "L", discipline: "drilled" }], "L") && fall({ pick: "apart" }).reforms === true
        && hf({ pick: "harder", state: "down" }).reforms === true && hf({ pick: "harder", state: "fled" }).reforms === false && hf({ pick: "stands", state: "down" }).reforms === false && hf({ pick: "next", state: "down" }).reforms === false; })());
    check("leader back (0.39.9): the band log's words for a band that re-forms", /is back in the fight and the band re-forms: its plan is back, and the Discipline of Soldier 1 and Soldier 2 is back to what it was\./.test(O.logWords({ k: "leaderBack", was: "L", pick: "apart", restored: ["a", "b"] }, { nameOf: id => ({ L: "Sergeant", a: "Soldier 1", b: "Soldier 2" })[id] }))
      && /re-forms: its plan is back\.$/.test(O.logWords({ k: "leaderBack", was: "L", pick: "apart", restored: [] }, { nameOf: () => "S" })) && /gives the orders again from her next turn; the band still fights harder, and nobody gives up\./.test(O.logWords({ k: "leaderBack", was: "L", pick: "harder" }, { nameOf: () => "S", formsOf: () => ({ they: "she", them: "her", their: "her", theirs: "hers", themself: "herself", plural: false }) }))
      && /no longer leads/.test(O.logWords({ k: "leaderBack", was: "L", pick: "next", heir: "a" }, { nameOf: () => "S" })));
    check("leader falls: nobody to avenge when it fled; the other picks change nothing here", (() => { const f = O.fallOutcome({ pick: "harder", state: "fled", members: mem5, leaderId: "L", dropper: "E3" }); return !f.objective && !f.never.length; })() && JSON.stringify(fall({ pick: "stands" })) === JSON.stringify(fall({ pick: "runs" })) && fall({ pick: "stands" }).leader === null && !fall({ pick: "runs" }).planGone && O.fallOutcome({ pick: "next", state: null, members: mem5, leaderId: "L" }).leader === null);
    {
      const bk = { "001": { k: "hurt", a: "E1", s: 2 }, "002": { k: "hurt", a: "M4", s: 2 } }, lab = { tA: "E1", tB: "M4", tC: "E7" }, foe = id => id === "tB" || id === "tC";
      check("live test: the blow that took the leader to 0 names who struck it down, whatever its label's letter", JSON.stringify(O.dropperOf({ dropped: { by: "tB" }, book: bk, labels: lab, isEnemy: foe })) === JSON.stringify({ id: "tB", label: "M4" }));
      check("live test: one with no label yet comes back by id", (() => { const d = O.dropperOf({ dropped: { by: "tZ" }, book: {}, labels: lab, isEnemy: () => true }); return d.id === "tZ" && d.label === null; })());
      check("live test: a blow from its own side isn't avenged; the notebook's last sure enemy blow is", O.dropperOf({ dropped: { by: "tA" }, book: bk, labels: lab, isEnemy: foe })?.label === "M4");
      check("live test: lasting damage names nobody, so the notebook decides; an empty one gives nobody", O.dropperOf({ dropped: { by: null }, book: bk, labels: lab, isEnemy: foe })?.label === "M4" && O.dropperOf({ dropped: null, book: {}, labels: lab, isEnemy: foe }) === null);
      check("live test: lastHurtBy asks who is an enemy when told how", O.lastHurtBy(bk, l => l === "M4") === "M4" && O.lastHurtBy(bk) === "E1");
    }
    {
      const Tn = await import("../../scripts/turn.mjs"), rq = (state, since, extra = {}) => ({ state, since, round: 4, combatantId: "c1", ...extra });
      check("live test: Play it myself on a ticked leader is seen (the turn's latest request is manual)", Tn.tookTurn({ a: rq("manual", 5) }, 4, "c1") === true && Tn.currentOf({ a: rq("manual", 5) }, 4, "c1") === null);
      check("live test: not taken while a plan is waited for, in another round, for another creature, or asked again after", Tn.tookTurn({ a: rq("requested", 5) }, 4, "c1") === false && Tn.tookTurn({ a: rq("manual", 5) }, 5, "c1") === false && Tn.tookTurn({ a: rq("manual", 5) }, 4, "c2") === false && Tn.tookTurn({ a: rq("manual", 5), b: rq("requested", 9) }, 4, "c1") === false && Tn.tookTurn({}, 4, "c1") === false);
      check("live test: a reaction's request doesn't count either way", Tn.tookTurn({ a: rq("manual", 5), b: rq("ready", 9, { reaction: { by: "x" } }) }, 4, "c1") === true);
    }
    check("leader falls: who struck it down is the last sure hurt in its own notebook", O.lastHurtBy({ "001": { k: "hurt", a: "E1", s: 2 }, "003": { k: "hurt", a: "E4", s: 3 }, "004": { k: "hurt", s: 1, sure: 0 }, "005": { k: "hurt", a: "someone it couldn't see", s: 1 }, "006": { k: "miss", t: "E9" } }) === "E4" && O.lastHurtBy({ "001": { k: "hurt", a: "E1", x: true } }) === null && O.lastHurtBy({}) === null && O.lastHurtBy({ "001": { k: "hurt", a: "E2", s: 1 }, "002": { k: "hurt", a: "M3", s: 3 } }) === "E2");
    /* the band log in words */
    const who2 = { L: "Sergeant", a: "Soldier 1", b: "Soldier 2", x: "Archer 2" }, lw = e => O.logWords(e, { nameOf: id => who2[id] ?? id, named: s => s.replace("E2", "Ezren"), langName: () => "Goblin", bandName: "the patrol" });
    check("band log: an order, who heard and who didn't", lw({ k: "order", from: "L", words: "everyone on E2", say: "Burn him!", lang: "goblin", heard: ["a", "b"], missed: { x: "is out of earshot" }, by: "gm" }) === "Sergeant (the patrol) ordered: everyone on Ezren. Said in Goblin: “Burn him!”. Heard by Soldier 1 and Soldier 2. Not by Archer 2 (is out of earshot). Given by the GM." && /Nobody heard it\.$/.test(lw({ k: "order", from: "L", words: "fall back", heard: [], missed: {} })));
    check("band log: the leader's fall by pick", lw({ k: "fell", was: "L", state: "dead", pick: "next", leader: "a" }) === "Sergeant (the patrol), the leader, is dead. Soldier 1 leads now." && /Nobody is left to lead/.test(lw({ k: "fell", was: "L", state: "down", pick: "next", leader: null })) && /falls apart: its plan is gone, and Soldier 1 and Soldier 2 are Loose from now on/.test(lw({ k: "fell", was: "L", state: "down", pick: "apart", loosen: ["a", "b"] })) && /fights harder: kill Ezren, who struck the leader down, and nobody gives up/.test(lw({ k: "fell", was: "L", state: "down", pick: "harder", objective: "kill E2, who struck the leader down" })) && /has fled the fight\. Nobody struck it down/.test(lw({ k: "fell", was: "L", state: "fled", pick: "harder", objective: null })) && /plan stands/.test(lw({ k: "fell", was: "L", state: "down", pick: "stands" })) && /Gives up/.test(lw({ k: "fell", was: "L", state: "down", pick: "runs" })) && /no pick/.test(lw({ k: "fell", was: "L", state: "down", pick: null })));
    /* B-11 (0.39.7): the leader that got back up leads again; the one who took over hands the band back */
    check("band: the one who took over leads only while the leader that fell isn't standing", Bd.heirLeads({ heir: "h", base: "L", baseStanding: false }) === true && Bd.heirLeads({ heir: "h", base: "L", baseStanding: true }) === false && Bd.heirLeads({ heir: "h", base: null, baseStanding: true }) === true && Bd.heirLeads({ heir: "h", base: "h", baseStanding: true }) === true && Bd.heirLeads({ heir: null, base: "L", baseStanding: false }) === false && Bd.heirLeads() === false);
    check("band log: the leader back in the fight, with its own pronoun", lw({ k: "leaderBack", was: "L", heir: "a" }) === "Sergeant (the patrol), the leader, is back in the fight and leads its band again; Soldier 1 no longer leads." && /leads her band again/.test(O.logWords({ k: "leaderBack", was: "L", heir: "a" }, { nameOf: id => who2[id] ?? id, formsOf: () => ({ they: "she", them: "her", their: "her", theirs: "hers", themself: "herself", plural: false }) })) && /no longer leads/.test(lw({ k: "leaderBack", was: "L" })));
    const lg = [{ k: "order", r: 2, from: "L", heard: ["a"], missed: { x: "is deafened" }, words: "fall back" }, { k: "fell", r: 2, was: "L" }];
    check("band log: this round's order on a member's card", O.roundLine(lg, "a", 2).heard === true && O.roundLine(lg, "x", 2).why === "is deafened" && O.roundLine(lg, "L", 2) === null && O.roundLine(lg, "a", 3) === null && O.roundLine(lg, "zz", 2) === null && O.roundLine([], "a", 2) === null);
    /* the History */
    { const t5 = { labels: { tokE: "E1" }, requests: { q: { round: 1, combatantId: "c1", tokenId: "L", state: "done", at: 5, pos: 1, plan: { reason: "r", steps: [{ do: "order" }] }, steps: [op.steps[0]], log: { 0: { given: "k1", heard: ["a"], missed: { x: "is deafened" }, message: "msg1" } } } } };
      const bl = [{ key: "k1", r: 1, k: "order", by: "angel", from: "L", text: "angel's order", msg: "msg1" }, { key: "k2", r: 1, k: "order", by: "gm", from: "L", text: "Sergeant ordered: fall back. Heard by Soldier 1. Given by the GM.", msg: "msg2" }, { key: "k3", r: 2, k: "fell", from: "L", text: "Sergeant, the leader, is down. Soldier 1 leads now." }];
      const rd = historyOf(t5, { round: 2, turn: 0, order: [{ id: "c1", tokenId: "L", name: "Sergeant", npc: true }] }, who2, { name: id => who2[id] ?? null, card: () => null }, bl);
      const html5 = historyHTML(rd, s => String(s));
      check("history: an order from a plan is a step with who heard; the GM's order and a leader's fall get their own lines", /Orders its band: everyone on E1/.test(html5) && /heard by Soldier 1; not by Archer 2 \(is deafened\)/.test(html5) && /Sergeant ordered: fall back/.test(html5) && !/angel's order/.test(html5) && /Soldier 1 leads now/.test(html5) && rd[1].round === 2 && /data-message="msg2"/.test(html5) && /Sergeant ordered: fall back/.test(journalHTML(rd, s => String(s))), html5.slice(0, 600));
      check("history: the same fight with no band log reads as before", historyOf(t5, { round: 1, turn: 0, order: [] }, who2, { name: () => null, card: () => null }).length === 1); }
    /* ---------- speech to the party and yielding (0.29.0, tier 3c; sy-1) ---------- */
    { const Sp = await import("../../scripts/speech.mjs");
      check("say: cleaned to an intent and one sentence; a yield may have no words", Sp.cleanSay({ intent: "threat", say: "  Turn   back! " }).say.words === "Turn back!" && Sp.cleanSay({ intent: "yield" }).ok && Sp.cleanSay({ intent: "yield" }).say.words === "" && /needs "say"/.test(Sp.cleanSay({ intent: "bargain" }).reason) && /needs "intent"/.test(Sp.cleanSay({ intent: "insult", say: "x" }).reason) && Sp.cleanSay({ intent: "threat", say: "x".repeat(400) }).say.words.length <= Sp.SAY_CAP + 1);
      check("say: a label in a sentence is nobody's name", Sp.cleanSay({ intent: "threat", say: "Kill E2 and M13 first!" }).say.words === "Kill that one and that one first!" && Sp.spoken("the EM1 gate") === "the EM1 gate");
      const sf = Sp.speechFor({ langs: ["goblin"], round: 3 });
      check("speech: who may speak and yield", sf.say.ok && sf.yield.ok && !Sp.speechFor({ langs: [], round: 3 }).say.ok && Sp.speechFor({ langs: [], round: 3 }).yield.ok && /one a round/.test(Sp.speechFor({ langs: ["goblin"], round: 3, last: 3 }).say.why) && Sp.speechFor({ langs: ["goblin"], round: 3, last: 2 }).say.ok && Sp.speechFor({ langs: ["goblin"], round: 3, last: 3 }).yield.ok);
      check("speech: not the party's side, not one that can't act, not below ground", !Sp.speechFor({ party: true, langs: ["common"] }).say.ok && !Sp.speechFor({ party: true, langs: ["common"] }).yield.ok && !Sp.speechFor({ cantAct: "it is paralyzed and can't act.", langs: ["common"] }).yield.ok && !Sp.speechFor({ below: true, langs: ["common"] }).say.ok && !Sp.speechFor({ below: true, langs: ["common"] }).yield.ok);
      check("speech: one yield a fight", /already yielded/.test(Sp.speechFor({ langs: ["common"], yielded: true }).yield.why) && !Sp.speechFor({ langs: ["common"], yielded: true }).say.ok && /refused its yield in round 2/.test(Sp.speechFor({ langs: ["common"], over: { round: 2, how: "refused" } }).yield.why) && /struck after it yielded/.test(Sp.speechFor({ langs: ["common"], over: { round: 2, how: "struck" } }).yield.why) && Sp.speechFor({ langs: ["common"], over: { round: 2, how: "struck" } }).say.ok);
      check("speech: the packet's block", JSON.stringify(Sp.speechForPacket(sf)) === '{"can":true,"canYield":true}' && Sp.speechForPacket(sf, { party: true }) === null && Sp.speechForPacket(Sp.speechFor({ langs: [] })).why === "it speaks no language" && /already yielded/.test(Sp.speechForPacket(Sp.speechFor({ langs: ["x"], yielded: true })).yieldWhy));
      check("speech: Common when it has it, else the first on its sheet", Sp.speechLanguage(["goblin", "common"]) === "common" && Sp.speechLanguage(["goblin", "orcish"]) === "goblin" && Sp.speechLanguage([]) === null);
      check("speech: who understands", Sp.understands([["common"], ["goblin", "draconic"]], "goblin") && !Sp.understands([["common"]], "goblin") && !Sp.understands([], "goblin") && !Sp.understands([["common"]], null));
      const fl = { words: "No more! <b>I</b> give up!", lang: "goblin", langName: "Goblin", intent: "yield", gesture: Sp.gestureWords({ armed: true }), voice: false, who: "Goblin Warrior" };
      const stored = Sp.sayHtml(fl), knows = Sp.sayHtml(fl, { knows: true }), gm = Sp.sayHtml(fl, { gm: true, understood: [2, 4] });
      check("say line: stored as what a player without the language reads, the yield's sign in any language", stored === "<p>Shouts something in Goblin.</p><p><em>Drops its weapon and throws up its hands.</em></p>" && !stored.includes("No more"));
      check("say line: a player who knows the language reads the words, escaped", knows.includes("<em>In Goblin:</em> “No more! &lt;b&gt;I&lt;/b&gt; give up!”") && knows.includes("throws up its hands"));
      check("say line: the GM reads the words, the kind and how many understood", gm.includes("<strong>Yields</strong>") && gm.includes("“No more!") && gm.includes("In Goblin · a yield · understood by 2 of the party's 4") && !gm.includes("(hidden)"));
      const vf = { ...fl, intent: "threat", gesture: null, voice: true, who: "Goblin Sniper" };
      check("say line: a hidden monster is a voice, named only to the GM", Sp.sayHtml(vf) === "<p>A voice shouts something in Goblin.</p>" && !Sp.sayHtml(vf, { knows: true }).includes("Sniper") && Sp.sayHtml(vf, { gm: true, understood: null }).includes("Goblin Sniper (hidden) · In Goblin · a threat") && Sp.sayHtml(vf, { gm: true }).includes("<strong>Says</strong>"));
      check("say line: a hidden monster yielding without words shows players nothing; a seen one shows its sign", Sp.sayHtml({ words: "", intent: "yield", gesture: "Backs down and stops fighting.", voice: true }) === "" && Sp.sayHtml({ words: "", intent: "yield", gesture: "Backs down and stops fighting.", voice: false }) === "<p><em>Backs down and stops fighting.</em></p>" && Sp.sayHtml({ words: "", intent: "yield", gesture: "Backs down and stops fighting.", voice: false }, { gm: true }).includes("(no words)"));
      check("order line for a player who knows the language: the sentence, else the order in players' names", Sp.orderHtml({ lang: "Goblin", say: "Get E2!", pwords: "everyone on Valeros" }) === "<p><em>In Goblin:</em> “Get that one!”</p>" && Sp.orderHtml({ lang: "Goblin", pwords: "protect someone" }) === "<p><em>In Goblin, to its band:</em> protect someone</p>" && Sp.orderHtml({ lang: "Goblin" }) === "");
      check("yield: only an enemy's blow ends it", Sp.breaksYield({ enemy: true }) && !Sp.breaksYield({ enemy: true, healing: true }) && !Sp.breaksYield({ enemy: true, lasting: true }) && !Sp.breaksYield({ enemy: false }) && !Sp.breaksYield({}));
      const nm = id => ({ t1: "Goblin Warrior", t2: "Valeros" })[id] ?? id;
      check("yield: the log's words, through the band log's writer", O.logWords({ k: "accepted", tok: "t1", r: 3 }, { nameOf: nm }) === "Goblin Warrior's yield was accepted: a prisoner, out of the fight." && /refused: it fights on/.test(O.logWords({ k: "fighton", tok: "t1" }, { nameOf: nm })) && O.logWords({ k: "struck", tok: "t1", by: "t2" }, { nameOf: nm }) === "Goblin Warrior was struck by Valeros after it yielded: it goes back to its own mind." && /the GM plays it/.test(O.logWords({ k: "own", tok: "t1" }, { nameOf: nm })) && /back in the fight/.test(O.logWords({ k: "back", tok: "t1" }, { nameOf: nm })));
      /* the plan check */
      const sctx = { ...ictx, speech: sf };
      const sp1 = checkPlan({ steps: [{ do: "say", intent: "threat", say: "Leave, or bleed." }, st({ item: "bite", target: "E1" })] }, sctx);
      check("say step: free, kept with its words, and the Strike after it still has three actions", sp1.ok && sp1.steps[0].do === "say" && sp1.steps[0].say === "Leave, or bleed." && sp1.steps[0].intent === "threat" && COSTS.say === 0 && checkPlan({ steps: [{ do: "say", intent: "threat", say: "x" }, st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" })] }, sctx).ok);
      check("say step: one a plan, and not after the last action", /one sentence a round/.test(checkPlan({ steps: [{ do: "say", intent: "threat", say: "a" }, { do: "say", intent: "bargain", say: "b" }] }, sctx).reason) && /before its last action/.test(checkPlan({ steps: [st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" }), { do: "say", intent: "threat", say: "a" }] }, sctx).reason));
      check("say step: a yield is the last step, with an action unspent", checkPlan({ steps: [st({ item: "bite", target: "E1" }), { do: "say", intent: "yield", say: "Enough!" }] }, sctx).ok && /last step/.test(checkPlan({ steps: [{ do: "say", intent: "yield", say: "Enough!" }, st({ item: "bite", target: "E1" })] }, sctx).reason) && /before its last action/.test(checkPlan({ steps: [st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" }), st({ item: "bite", target: "E1" }), { do: "say", intent: "yield" }] }, sctx).reason));
      check("say step: refused with the reason when it can't speak or can't yield", /it speaks no language/.test(checkPlan({ steps: [{ do: "say", intent: "threat", say: "a" }] }, { ...ictx, speech: Sp.speechFor({ langs: [] }) }).reason) && /can't yield now: the party refused/.test(checkPlan({ steps: [{ do: "say", intent: "yield", say: "a" }] }, { ...ictx, speech: Sp.speechFor({ langs: ["common"], over: { round: 1, how: "refused" } }) }).reason) && /can't speak to them here/.test(checkPlan({ steps: [{ do: "say", intent: "threat", say: "a" }] }, ictx).reason));
      const mute = checkPlan({ steps: [{ do: "say", intent: "yield", say: "words it can't say" }] }, { ...ictx, speech: Sp.speechFor({ langs: [] }) });
      check("say step: one with no language yields without words", mute.ok && mute.steps[0].intent === "yield" && !("say" in mute.steps[0]));
      check("say step: a yielded monster's plan is refused whole", /has yielded and stands down/.test(checkPlan({ steps: [st({ item: "bite", target: "E1" })] }, { ...sctx, yielded: true }).reason));
      check("say step: a yield shows a hidden creature, a threat doesn't", revealsBefore({ do: "say", intent: "yield" }) && !revealsBefore({ do: "say", intent: "threat" }) && !revealsAfter({ do: "say", intent: "yield" }));
      check("say step: speech keeps it hidden, costs nothing, and reads right on the card and afterwards", !revealsBefore({ do: "say", intent: "bargain" }) && spentBy([{ do: "say" }]).actions === 0 && /Says to the party \(a threat\): “Leave, or bleed.”/.test(describeStep(sp1.steps[0])) && /^Yields: it stops fighting/.test(describeStep({ do: "say", intent: "yield", say: "Enough!" })) && /\(no words\)/.test(describeStep({ do: "say", intent: "yield" })) && doneStep({ do: "say", intent: "yield" }, { said: true, yielded: true }).result === "yielded: it stands down" && doneStep({ do: "say", intent: "threat" }, { said: true }).result === "said" && /not said \(x\)/.test(doneStep({ do: "say", intent: "threat" }, { skipped: "x" }).result));
      check("say step: the plan's fields come through cleaning", cleanPlan({ steps: [{ do: "say", intent: "yield", say: "Mercy!" }] }).ok && cleanPlan({ steps: [{ do: "say", intent: "yield", say: "Mercy!" }] }).plan.steps[0].intent === "yield" && /"intent" is/.test(cleanPlan({ steps: [{ do: "say", intent: "sing", say: "la" }] }).reason) && STEP_KINDS.includes("say"));
      /* an order to yield */
      check("order: a leader can tell its band to yield", O.cleanOrder({ part: "yield", say: "Throw down your blades!" }).ok && O.orderWords({ part: "yield" }) === "yield: stop fighting and give yourselves up" && O.applyHeard({ goal: { r: 1, o: { part: "objective", target: "E1" } } }, { part: "yield" }, 4).goal.o.part === "yield" && checkPlan({ steps: [{ do: "order", part: "yield" }] }, octx).steps[0].words === "yield: stop fighting and give yourselves up" && cleanPlan({ steps: [{ do: "order", part: "yield" }] }).ok);
      check("order: one that has yielded doesn't get it", O.hearing({ member: { discipline: "trained", yielded: true, langs: ["goblin"] }, lang: "goblin" }).why === "has yielded");
      check("band: a leader that gave itself up counts as fallen, in words", /has given itself up/.test(O.logWords({ k: "fell", was: "t1", state: "yielded", pick: "next", leader: null }, { nameOf: nm })) && O.fallOutcome({ pick: "harder", state: "yielded", members: [{ id: "a", standing: true, discipline: "trained" }], leaderId: "l" }).objective === null && O.fallOutcome({ pick: "apart", state: "yielded", members: [{ id: "a", standing: true, discipline: "trained" }], leaderId: "l" }).planGone === true);
      /* the packet, the side's tally, the History, the hello */
      const pk6 = packetOf({ you: {}, orders: { heard: ["x"] }, speech: Sp.speechForPacket(sf), others: [{ state: "observed", label: "E1", square: [1, 1], yielded: true }, { state: "observed", label: "E2", square: [2, 2] }] });
      check("packet: schema 9, speech after orders, a yielded creature marked", pk6.schema === 19 && Object.keys(pk6).slice(0, 4).join() === "schema,orders,speech,you" && pk6.perceived[0].yielded === true && !("yielded" in pk6.perceived[1]) && !("speech" in packetOf({ you: {} })));
      check("side: yielded members are counted apart", Mem2.sideWords({ started: 4, standing: 2, down: 1, yielded: 1 }) === "Its side, counting itself: 4 at the start, 2 standing, 1 down, 1 yielded." && Mem2.sideWords({ started: 1, standing: 1 }) === null);
      const hs = stepResult({ do: "say", intent: "yield", say: "Mercy!" }, { said: true, yielded: true, langName: "Goblin", message: "m1" }, {}, { nameOf: () => null });
      check("history: a say step's line", typeof hs === "object" ? /said in Goblin/.test(JSON.stringify(hs)) && /stands down/.test(JSON.stringify(hs)) : /said in Goblin/.test(String(hs)));
      const h9 = hello(1);
      check("speech: the hello carries prompt version 34, packet schema 9 and the say step", h9.promptVersion === 49 && h9.packetSchema === 19 && h9.stepKinds.includes("say") && h9.canDo.includes("say") && h9.prompt.includes('"do": "say"') && h9.prompt.includes('"speech.canYield"') && h9.prompt.includes('"part": "yield"') && h9.prompt.includes('"yielded": true')); }
    /* bands: the named second */
    { const rows = [{ band: "p", count: 3 }, { band: "p", count: 2 }, { band: "q", count: 1 }];
      const b2 = Bd.cleanBand({ name: "P", leader: { row: 0, n: 0 }, second: { row: 1, n: 1 } }, { rows });
      check("band: a named second is kept, and is never the leader itself", b2.second.row === 1 && b2.second.n === 1 && b2.second.by === "gm" && Bd.cleanBand({ name: "P", leader: { row: 0, n: 0 }, second: { row: 0, n: 0 } }, { rows }).second === null && Bd.cleanBand({ name: "P", second: { row: 9, n: 0 } }, { rows }).second === null && JSON.stringify(Bd.cleanBand(b2, { rows })) === JSON.stringify(b2));
      check("band: the second is set like the leader mark (Angel never over the GM's)", Bd.applyBand(b2, { second: { row: 0, n: 2 } }, { by: "angel", rows }).skipped.join() === "second" && Bd.applyBand(b2, { second: null }, { by: "gm", rows }).band.second === null && Bd.applyBand({ ...b2, second: { row: 1, n: 1, by: "angel" } }, { second: { row: 0, n: 2 } }, { by: "angel", rows }).band.second.n === 2);
      check("band: a row taken out moves or drops the second; a second on another band's row is dropped", Bd.rowRemoved([b2], 0)[0].second.row === 0 && Bd.rowRemoved([b2], 1)[0].second === null && Bd.briefBands([{ name: "p", second: { row: 2, n: 0 } }], [{ band: "p" }, { band: "p" }, { band: "q" }], [{ count: 1 }, { count: 1 }, { count: 1 }])[0].second === null); }
    /* the thinker's instructions, and the small wording fix */
    { const h8 = hello(1); check("order: the hello carries prompt version 34, packet schema 9 and the order step", h8.promptVersion === 49 && h8.packetSchema === 19 && h8.stepKinds.includes("order") && h8.canDo.includes("order") && h8.prompt.includes('"do": "order"') && h8.prompt.includes('"toldOf"') && h8.prompt.includes('"orders.heard"') && !/nobody gives new orders yet/.test(h8.prompt)); }
    check("memory: a creature healing itself reads as such", Mem2.render({ "001": { k: "heal", a: "E5", t: "E5", r: 1, at: 1 } }, { rung: 3 }).remembers[0].text === "E5 healed themself." && Mem2.render({ "001": { k: "heal", a: "E5", t: "E2", r: 1, at: 1 } }, { rung: 3 }).remembers[0].text === "E5 healed E2.");
  }
}
/* 0.29.1: the close-out's bugs and R-1 */
{ check("R-1: steps labelled by cost", JSON.stringify(stepLabels([{ do: "order" }, { do: "strike" }, { do: "spell", actions: 2 }, { do: "say" }])) === JSON.stringify(["Free", "Action 1", "Actions 2–3", "Free"]));
  check("R-1: a re-plan carries the count on; nothing and a reaction", JSON.stringify(stepLabels([{ do: "stride" }, { do: "none" }], 2)) === JSON.stringify(["Action 3", ""]) && stepLabels([{ do: "strike" }], 0, { reaction: true })[0] === "Reaction" && stepLabels([{ do: "ability", actions: 0 }])[0] === "Free" && stepLabels([{ do: "delay" }, { do: "strike" }])[0] === "" && stepLabels([{ do: "delay" }, { do: "strike" }])[1] === "Action 1");
  check("F-1: untouched is only a request nothing of has run", untouched({ state: "requested" }) && untouched({ state: "ready", pos: 0, log: {} }) && !untouched({ state: "ready", pos: 1, log: {} }) && !untouched({ state: "ready", pos: 0, log: { 0: { started: true } } }) && !untouched({ state: "running" }) && !untouched({ state: "requested", parent: "x" }) && !untouched({ state: "requested", reaction: true }) && !untouched({ state: "ready", go: true }) && !untouched(null));
  const st = { goal: { r: 1, o: { part: "objective", at: [3, 4] } }, jobs: { a: { r: 1, o: { part: "job", job: "a", target: "E1" } }, b: { r: 2, o: { part: "job", job: "b", at: [0, 9] } } } }, sh = shiftHeard(st, 10, 0);
  check("B-1 (found with it): held squares move with the ground", sh.goal.o.at.join() === "13,4" && sh.jobs.b.o.at.join() === "10,9" && sh.jobs.a.o.target === "E1" && st.goal.o.at.join() === "3,4" && shiftHeard(st, 0, 0) === null && shiftHeard({ goal: { r: 1, o: { part: "objective", target: "E2" } }, jobs: {} }, 10, 0) === null);
  check("B-3: cover in the DC read from the card's options", coverInDc(["self:x", "target:cover-level:lesser", "target:cover-bonus:1"]) === 1 && coverInDc(["target:cover-bonus:2", "target:cover-bonus:4"]) === 4 && coverInDc(undefined) === 0 && coverInDc(["cover-bonus:2"]) === 0);
  check("B-3: Nimble Dodge over lesser cover adds 1, over greater nothing", acAdds(2, 1) === 1 && acAdds(2, 4) === 0 && acAdds(2, 0) === 2 && acAdds(0, 0) === 0);
  check("B-3: the close-out's case stays a hit (13 against 12 + 1)", degreeAgainst(13, 6, 12 + acAdds(2, Math.max(0, coverInDc(["target:cover-bonus:1"])))) === 2); }
/* 0.30.0: monster minds release 3, tier 3d: Command an Animal, Point Out, monsters changing sides */
{ const Cm = await import("../../scripts/command.mjs"), Po = await import("../../scripts/pointout.mjs"), Sd = await import("../../scripts/sides.mjs"), O3 = await import("../../scripts/orders.mjs"), T3 = await import("../../scripts/turn.mjs");
  /* ca-1: the rules of Command an Animal */
  check("ca: a command cleaned (attack, go, stay) and refused in words", Cm.cleanCommand({ instruction: "attack", foe: "E2" }).command.foe === "E2" && Cm.cleanCommand({ instruction: "go", to: [7, 4] }).command.to.join() === "7,4" && Cm.cleanCommand({ instruction: "stay", foe: "E2" }).command.foe === undefined
    && /"instruction"/.test(Cm.cleanCommand({}).reason) && /"foe"/.test(Cm.cleanCommand({ instruction: "attack" }).reason) && /"to"/.test(Cm.cleanCommand({ instruction: "go", to: [1] }).reason));
  check("ca: the instruction in words", Cm.commandWords({ instruction: "attack", foe: "E2" }) === "attack E2" && Cm.commandWords({ instruction: "go", to: [7, 4] }) === "go to square 7, 4" && Cm.commandWords({ instruction: "stay" }) === "stay where it is");
  const an = (more = {}) => Cm.canCommand({ animal: { ally: true, traits: ["animal"], ...more } });
  check("ca: who can be commanded (q-17: the animal trait only, on its side, in earshot)", an().ok && /isn't an animal/.test(an({ traits: ["beast"] }).why) && /hostile or unfriendly/.test(an({ ally: false }).why) && /can't command itself/.test(an({ self: true }).why)
    && /is down/.test(an({ fallen: true }).why) && /yielded/.test(an({ yielded: true }).why) && /unconscious/.test(an({ asleep: true }).why) && /deafened/.test(an({ deafened: true }).why) && /earshot/.test(an({ path: false }).why) && an({ path: null }).ok
    && /under the ground/.test(an({ below: true }).why) && /under the ground/.test(Cm.canCommand({ animal: { ally: true, traits: ["animal"] }, handlerBelow: true }).why) && /already carries a command/.test(an({ pending: true }).why) && /doesn't know/.test(Cm.canCommand({}).why));
  check("ca: the four degrees, with the natural 1 and 20", Cm.degreeOf(24, 14) === 3 && Cm.degreeOf(14, 14) === 2 && Cm.degreeOf(13, 14) === 1 && Cm.degreeOf(4, 14) === 0 && Cm.degreeOf(15, 14, 1) === 1 && Cm.degreeOf(13, 14, 20) === 2 && Cm.degreeOf(30, 14, 20) === 3 && Cm.degreeOf(2, 14, 1) === 0);
  check("ca: what a result means", Cm.outcomeOf(3) === "obeys" && Cm.outcomeOf(2) === "obeys" && Cm.outcomeOf(1) === "nothing" && Cm.outcomeOf(0) === "gm");
  check("ca: a command is for the animal's next turn only", Cm.commandInForce({ degree: 2, round: 2 }, 2) && Cm.commandInForce({ degree: 2, round: 2 }, 3) && Cm.commandInForce({ degree: 1, used: { round: 3 } }, 3) && !Cm.commandInForce({ degree: 1, used: { round: 3 } }, 4) && !Cm.commandInForce(null, 1)
    && Cm.commandSpent({ degree: 2, used: { round: 3 } }, 4) && !Cm.commandSpent({ degree: 2, used: { round: 3 } }, 3) && !Cm.commandSpent({ degree: 2 }, 9));
  const pkC = Cm.commandForPacket({ instruction: "attack", foe: "E2", degree: 2 }, { from: "M1", sees: false }), pkW = Cm.commandForPacket({ instruction: "go", to: [3, 3], degree: 0, angel: true }, {});
  check("ca: the animal's packet: told, must, unseen; a misfire says the opposite", pkC.told === "attack E2" && pkC.from === "M1" && /it obeys/.test(pkC.must) && /doesn't perceive E2/.test(pkC.unseen) && !("unseen" in Cm.commandForPacket({ instruction: "attack", foe: "E2", degree: 3 }, { sees: true }))
    && pkW.went === "wrong" && /not what it was told/.test(pkW.must) && Cm.commandForPacket(null) === null);
  check("ca: the row's tag", Cm.commandTag({ instruction: "attack", foe: "E2", degree: 2 }, 2).text === "commanded: attack E2" && Cm.commandTag({ degree: 1, instruction: "stay", used: { round: 3 } }, 3, true).text === "command failed · turn passed" && Cm.commandTag({ degree: 1, instruction: "stay", used: { round: 3 }, own: true }, 3, true).text === "command failed · yours to play"
    && Cm.commandTag({ degree: 0, instruction: "stay" }, 3).kind === "warn" && /Angel plans/.test(Cm.commandTag({ degree: 0, instruction: "stay", angel: true }, 3).text) && Cm.commandTag({ degree: 2, instruction: "stay", used: { round: 2 } }, 3) === null);
  check("ca: the handler's result line, as her sample has it", Cm.resultWords({ check: { degree: 2, total: 17, die: 12, dc: 14 }, words: "attack Valeros" }, "Wolf 1") === "Success · Nature 17 (rolled 12) vs Wolf 1's Will DC 14. Wolf 1 will attack Valeros on its next turn."
    && /does nothing on its next turn/.test(Cm.resultWords({ check: { degree: 1, total: 11, dc: 14 } }, "Wolf 1")) && /you choose what/.test(Cm.resultWords({ check: { degree: 0, total: 4, dc: 14 } }, "Wolf 1")) && /flat check failed/.test(Cm.resultWords({ flat: { dc: 5, total: 3, ok: false } })) && /No command given: it is down/.test(Cm.resultWords({ skipped: "it is down" })));
  check("ca: the log's lines for her answers", /played by the GM/.test(Cm.commandLogWords({ k: "commandOwn", tok: "w", degree: 1 }, { nameOf: () => "Wolf 1" })) && /critically failed; the GM let Angel plan/.test(Cm.commandLogWords({ k: "commandAngel", tok: "w", degree: 0 }, { nameOf: () => "Wolf 1" }))
    && /Wolf 1: its handler's command failed/.test(O3.logWords({ k: "commandOwn", tok: "w", degree: 1 }, { nameOf: () => "Wolf 1" })));
  /* the step through the plan check */
  const cctx = { actions: 3, strikes: [], abilities: [], me: { square: [5, 5], size: 1 }, targets: { E1: { name: "E1", square: [8, 5], size: 1, flat: 0 }, E2: { name: "E2", square: [9, 9], size: 1, flat: 0 } }, allies: { M1: { name: "M1" }, M2: { name: "M2" }, M3: { name: "M3" } }, allyLabels: ["M1", "M2", "M3"],
    command: { animals: { M2: { name: "M2", ok: true }, M3: { name: "M3", ok: false, why: "it isn't an animal (only a creature with the animal trait can be commanded)" }, M1: { name: "M1", ok: false, why: "it can't command itself" } }, deafened: false },
    pointOut: { E1: { ok: true }, E2: { ok: false, why: "none of its allies has lost track of that creature" } } };
  const ca = (more = {}, ctx = cctx) => checkPlan({ steps: [{ do: "command-animal", target: "M2", instruction: "attack", foe: "E1", ...more }] }, ctx);
  check("ca: the step checks out: one action, resolved in labels", ca().ok && ca().steps[0].do === "command-animal" && ca().steps[0].target === "M2" && ca().steps[0].foe === "E1" && ca().steps[0].words === "attack E1" && !("flat" in ca().steps[0]) && COSTS["command-animal"] === 1 && STEP_KINDS.includes("command-animal"), JSON.stringify(ca()));
  check("ca: a deafened handler rolls the DC 5 flat check first", ca({}, { ...cctx, command: { ...cctx.command, deafened: true } }).steps[0].flat === 5);
  check("ca: refusals in words", /isn't an animal/.test(ca({ target: "M3" }).reason) && /hostile or unfriendly/.test(ca({ target: "E1" }).reason) && /doesn't know of "M9"/.test(ca({ target: "M9" }).reason) && /needs "target"/.test(ca({ target: undefined }).reason)
    && /doesn't perceive "E7"/.test(ca({ foe: "E7" }).reason) && /"M1" is on its side/.test(ca({ foe: "M1" }).reason) && /"instruction"/.test(ca({ instruction: "dance" }).reason ?? "x") && /can't command itself/.test(ca({ target: "M1" }).reason)
    && /already gets a command/.test(checkPlan({ steps: [{ do: "command-animal", target: "M2", instruction: "stay" }, { do: "command-animal", target: "M2", instruction: "stay" }] }, cctx).reason) && /no actions left/.test(ca({}, { ...cctx, actions: 0 }).reason));
  check("ca: cleanPlan keeps the step's parts and refuses a bad one", (() => { const c = cleanPlan({ schema: 1, reason: "x", steps: [{ do: "command-animal", target: "M2", instruction: "go", to: [7, 4], foe: "E1" }] }); return c.ok && c.plan.steps[0].instruction === "go" && c.plan.steps[0].foe === "E1" && c.plan.steps[0].to.join() === "7,4"; })()
    && /"instruction"/.test(cleanPlan({ schema: 1, reason: "x", steps: [{ do: "command-animal", instruction: "dance" }] }).reason) && /"foe"/.test(cleanPlan({ schema: 1, reason: "x", steps: [{ do: "command-animal", instruction: "attack", foe: "wolf" }] }).reason));
  check("ca: the step's record decides what comes next, and nothing is repeated", T3.nextCommand({}) === "check" && T3.nextCommand({ started: true }) === "ask" && T3.nextCommand({ started: true, check: { degree: 2 } }) === "next" && T3.nextCommand({}, { flat: 5 }) === "flat" && T3.nextCommand({ flatStarted: true }, { flat: 5 }) === "ask"
    && T3.nextCommand({ flatStarted: true, flat: { ok: false } }, { flat: 5 }) === "next" && T3.nextCommand({ flatStarted: true, flat: { ok: true } }, { flat: 5 }) === "check" && T3.nextCommand({ skipped: "x" }) === "next");
  check("ca: the done step for the thinker, the card's words and the History's line", /success: it will do as told/.test(doneStep({ do: "command-animal", target: "M2", words: "attack E1" }, { check: { degree: 2 } }).result) && /failure: it does nothing/.test(doneStep({ do: "command-animal", target: "M2" }, { check: { degree: 1 } }).result)
    && /something else/.test(doneStep({ do: "command-animal", target: "M2" }, { check: { degree: 0 } }).result) && /not given \(it is down\)/.test(doneStep({ do: "command-animal", target: "M2" }, { skipped: "it is down" }).result)
    && /Commands an animal: M2, attack E1/.test(describeStep({ do: "command-animal", target: "M2", words: "attack E1" })) && /Nature 17 vs Will DC 14: success/.test(JSON.stringify(stepResult({ do: "command-animal", target: "M2" }, { check: { degree: 2, total: 17, dc: 14 } }, {}, { nameOf: () => "Wolf 1", tokenOf: () => null }))));
  check("ca: a command reveals a hidden handler (it is an action), and a foe can be changed by the GM", revealsBefore({ do: "command-animal" }) && revealsBefore({ do: "point-out" }) && T3.editableParts({ do: "command-animal", target: "M2", foe: "E1" }).join() === "target,foe");
  /* po-1: the rules of Point Out */
  check("po: a belief counts only while its own senses give no square (design review 15)", Po.withBelief({ state: "undetected", by: "memory" }, { square: [7, 4], wrong: true }).state === "hidden" && Po.withBelief({ state: "undetected" }, { square: [7, 4], wrong: true }).wrong === true && Po.withBelief({ state: "unnoticed" }, { square: [8, 6] }).square.join() === "8,6"
    && Po.withBelief({ state: "hidden", by: "hearing" }, { square: [7, 4] }).pointed === false && Po.withBelief({ state: "observed", by: "sight" }, { square: [7, 4] }).state === "observed" && Po.withBelief({ state: "undetected" }, null).state === "undetected" && Po.withBelief({ state: "concealed" }, { square: [1, 1] }).state === "concealed");
  check("po: who can point a creature out", Po.canPointOut({ state: "observed", lostBy: 1 }).ok && Po.canPointOut({ state: "concealed", lostBy: 2 }).ok && /doesn't see that creature itself/.test(Po.canPointOut({ state: "hidden", lostBy: 1 }).why) && /none of its allies has lost/.test(Po.canPointOut({ state: "observed", lostBy: 0 }).why)
    && /restrained/.test(Po.canPointOut({ state: "observed", lostBy: 1, restrained: true }).why) && /under the ground/.test(Po.canPointOut({ state: "observed", lostBy: 1, below: true }).why));
  check("po: what an ally gets from the gesture", Po.allyGets({ seesPointer: true, hears: true, sharesLanguage: true }) === "understood" && Po.allyGets({ seesPointer: true, hears: true, sharesLanguage: false }) === "roll" && Po.allyGets({ seesPointer: true, hears: false, sharesLanguage: true }) === "roll"
    && Po.allyGets({ seesPointer: false, hears: true, sharesLanguage: true }) === "cantsee" && Po.allyGets({ knows: true, seesPointer: true }) === "knows" && Po.allyGets({ asleep: true, seesPointer: true }) === "cantsee");
  check("po: a wrong square is near the real one, never it, and inside the map", (() => { for (let k = 0; k < 200; k++) { const w = Po.wrongSquare([0, 0], [10, 10], () => k / 200); if (!w || (w[0] === 0 && w[1] === 0) || w[0] < 0 || w[1] < 0 || w[0] > 2 || w[1] > 2) return false; } const e = Po.wrongSquare([9, 9], [10, 10], () => 0.999); return e[0] <= 9 && e[1] <= 9 && Po.wrongSquare([5, 5], [1, 1], () => 0) === null; })());
  const rOk = Po.allyResult("a", "roll", { real: [8, 6], total: 19, dc: 19, wrongAt: [7, 4] }), rNo = Po.allyResult("b", "roll", { real: [8, 6], total: 12, dc: 19, wrongAt: [7, 4] });
  check("po: an ally's result: understood, a roll made and a roll failed", Po.allyResult("u", "understood", { real: [8, 6] }).square.join() === "8,6" && rOk.ok && rOk.square.join() === "8,6" && !rOk.wrong && !rNo.ok && rNo.square.join() === "7,4" && rNo.wrong === true && !("square" in Po.allyResult("c", "cantsee", { real: [8, 6] })) && !("square" in Po.allyResult("k", "knows", { real: [8, 6] })));
  const pl = Po.pointLines([{ ...Po.allyResult("u", "understood", { real: [8, 6] }), name: "Goblin Warrior 1" }, { ...rNo, name: "Wolf 1" }, { id: "c", how: "cantsee", name: "Goblin Pyro" }], { target: "Valeros", real: [8, 6], pointer: "Goblin Warrior 2", lang: "Goblin" });
  check("po: the GM's box, as her sample has it (only she is told a square is wrong)", /hidden to it at \[8, 6\]/.test(pl[0].text) && /can't understand Goblin: Perception 12 vs Valeros's Stealth DC 19, failure: it believes Valeros at \[7, 4\]/.test(pl[1].text) && pl[1].gm === "GM only: wrong, Valeros is at [8, 6]" && !pl[0].gm && /can't see Goblin Warrior 2: learns nothing/.test(pl[2].text)
    && /will be hidden to it at Valeros's square/.test(Po.previewLines([{ how: "understood", name: "x" }], { target: "Valeros" })[0].text));
  check("po: the thinker is never told whether a square is right", !/wrong|8, ?6|7, ?4|19|12/.test(JSON.stringify(doneStep({ do: "point-out", target: "E1" }, { pointed: { list: [rOk, rNo, { id: "k", how: "knows" }], real: [8, 6] } }))) && !/wrong|blind|believ/.test(JSON.stringify(doneStep({ do: "strike", item: "jaws", target: "E1" }, { flat: { dc: 11, total: 0, ok: false, blind: true } }))) && doneStep({ do: "strike", item: "jaws", target: "E1" }, { flat: { dc: 11, total: 0, ok: false, blind: true } }).result === "flat check failed" && /2 of the 2 who had lost it/.test(Po.pointResult({ pointed: { list: [rOk, rNo, { id: "k", how: "knows" }] } })) && /not pointed out \(x\)/.test(Po.pointResult({ skipped: "x" })));
  check("po: feet between squares as PF2e counts them", Po.squareFeet([0, 0], [3, 0]) === 15 && Po.squareFeet([0, 0], [2, 2]) === 15 && Po.squareFeet([0, 0], [4, 4]) === 30 && Po.squareFeet([5, 5], [5, 5]) === 0);
  const po = (target = "E1", ctx = cctx) => checkPlan({ steps: [{ do: "point-out", target }] }, ctx);
  check("po: the step checks out, and its refusals", po().ok && po().steps[0].do === "point-out" && po().steps[0].target === "E1" && COSTS["point-out"] === 1 && STEP_KINDS.includes("point-out") && /none of its allies has lost/.test(po("E2").reason) && /doesn't know of "E9"/.test(po("E9").reason) && /"M2" is on its side/.test(po("M2").reason)
    && /restrained/.test(po("E1", { ...cctx, cantAttack: "x" }).reason) && po("E1", { ...cctx, grabbed: true }).steps[0].flat === 5 && /already points E1 out/.test(checkPlan({ steps: [{ do: "point-out", target: "E1" }, { do: "point-out", target: "E1" }] }, cctx).reason), JSON.stringify(po()));
  check("po: the step's record, its done step and its History line", T3.nextPoint({}) === "point" && T3.nextPoint({ started: true }) === "ask" && T3.nextPoint({ started: true, pointed: {} }) === "next" && T3.nextPoint({}, { flat: 5 }) === "flat" && T3.nextPoint({ flatStarted: true, flat: { ok: false } }, { flat: 5 }) === "next"
    && /pointed out: 1 of the 1/.test(doneStep({ do: "point-out", target: "E1" }, { pointed: { list: [rOk] } }).result) && doneStep({ do: "point-out", target: "E1" }, { flat: { ok: false } }).result === "flat check failed"
    && /Wolf Perception 12 vs Stealth DC 19: failure \(believes 7, 4, wrong: it is at 8, 6\)/.test(JSON.stringify(stepResult({ do: "point-out", target: "E1" }, { pointed: { list: [rNo], real: [8, 6] } }, { name: () => "Wolf" }, { nameOf: () => "Valeros", tokenOf: () => null }))));
  const pk7 = packetOf({ you: {}, command: pkC, speech: { can: true }, others: [{ state: "observed", label: "E1", square: [1, 1], alliesLost: true }, { state: "hidden", label: "E2", square: [7, 4], pointed: true, wrong: true, raw: "undetected", by: "pointed", id: "x" }, { state: "observed", label: "E3", square: [2, 2] }] });
  check("packet: schema 9: the command after speech, alliesLost on a creature it sees, pointed on a believed square, nothing that says wrong", pk7.schema === 19 && Object.keys(pk7).slice(0, 4).join() === "schema,speech,command,you" && pk7.perceived[0].alliesLost === true && pk7.perceived[1].pointed === true && pk7.perceived[1].state === "hidden" && !("alliesLost" in pk7.perceived[2]) && !("pointed" in pk7.perceived[2]) && !/wrong|raw|"by"/.test(JSON.stringify(pk7)) && !("command" in packetOf({ you: {} })));
  check("po (review): a wrong square is never one a creature stands on; a natural 20 reads the gesture, a natural 1 doesn't; a blind miss in the History", (() => { for (let k = 0; k < 50; k++) { const w = Po.wrongSquare([5, 5], [20, 20], () => k / 50, (x, y) => x >= 5); if (!w || w[0] >= 5) return false; } return true; })()
    && Po.allyResult("a", "roll", { real: [8, 6], total: 15, die: 20, dc: 19, wrongAt: [7, 4] }).ok && !Po.allyResult("a", "roll", { real: [8, 6], total: 20, die: 1, dc: 19, wrongAt: [7, 4] }).ok
    && /nothing was there/.test(JSON.stringify(stepResult({ do: "strike", item: "jaws", target: "E1" }, { flat: { dc: 11, total: 0, ok: false, blind: true } }, {}, { nameOf: () => "Valeros", tokenOf: () => null }))));
  check("ca (review): an animal a player runs, or one with no place in the order, isn't commanded", /a player runs it/.test(Cm.canCommand({ animal: { ally: true, traits: ["animal"], played: false } }).why) && /isn't in this fight's order/.test(Cm.canCommand({ animal: { ally: true, traits: ["animal"], inFight: false } }).why) && Cm.canCommand({ animal: { ally: true, traits: ["animal"], played: true, inFight: true } }).ok);
  check("sides (review): 'now' only for a creature that changed hands in this fight; the band's name isn't sent to the thinker", Sd.sideTag({ owned: true }).text === "a player's: not played by the module" && Sd.sideChange({ side: "opposition", from: "opposition", home: "", owned: false }, { side: "party", band: "", owned: true }, 4).entry.ownedAt === 4 && !/Raiders/.test(JSON.stringify(Sd.changedForPacket({ changed: 3 }, { bandName: "Raiders", heard: [] }))));
  /* sd-1: the books of a side change */
  const first = Sd.sideChange(null, { side: "opposition", band: "raiders", owned: false }, 1), turn = Sd.sideChange(first.entry, { side: "party", band: "", owned: false }, 3), back = Sd.sideChange(turn.entry, { side: "opposition", band: "raiders", owned: false }, 5);
  check("sides: first seen, turned, and back", first.events[0].kind === "first" && first.entry.from === "opposition" && first.entry.home === "raiders" && turn.events[0].kind === "turned" && turn.events[0].band === "raiders" && turn.entry.changed === 3 && turn.entry.home === "raiders" && turn.entry.from === "opposition"
    && back.events[0].kind === "back" && back.events[0].band === "raiders" && !("changed" in back.entry) && !Sd.sideChange(first.entry, { side: "opposition", band: "raiders", owned: false }, 2).events.length);
  check("sides: to nobody's side counts, a second change isn't a return, and a player's ownership is its own event", Sd.sideChange(first.entry, { side: "none", band: "", owned: false }, 2).events[0].kind === "turned" && Sd.sideChange(turn.entry, { side: "none", band: "", owned: false }, 4).events[0].kind === "turned"
    && Sd.sideChange(first.entry, { side: "party", band: "", owned: true }, 2).events.map(e => e.kind).join() === "turned,owned" && Sd.sideChange({ ...turn.entry, owned: true }, { side: "party", band: "", owned: false }, 4).events[0].kind === "unowned" && Sd.sideWord("party") === "party" && Sd.sideWord(null) === "none");
  check("sides: a band joined after the books opened becomes its home", Sd.sideChange({ side: "opposition", from: "opposition", home: "", owned: false }, { side: "opposition", band: "raiders", owned: false }, 2).entry.home === "raiders");
  check("sides: the row's tag and the card, as her sample has them", Sd.sideTag(turn.entry).text === "changed sides, round 3" && Sd.sideTag({ ...turn.entry, owned: true, ownedAt: 3 }).text === "a player's now: not played by the module" && Sd.sideTag(first.entry) === null
    && /left the band Raiders: it gets no more orders/.test(Sd.sideCardWords(turn.entry, { bandName: "Raiders" })[0]) && /rejoins Raiders with the last plan it heard/.test(Sd.sideCardWords(turn.entry, { bandName: "Raiders" })[1]) && Sd.sideCardWords(first.entry) === null);
  check("sides: the History's lines", Sd.sideLogWords({ k: "side", tok: "g", to: "party" }, { nameOf: () => "Goblin Warrior 2", bandName: "Raiders" }) === "Goblin Warrior 2 changed sides (now the party's); left the band Raiders." && /given to a player; the module no longer plays it/.test(Sd.sideLogWords({ k: "owned", tok: "g" }, { nameOf: () => "Goblin Warrior 3" }))
    && /rejoins the band Raiders with the last plan it heard/.test(O3.logWords({ k: "sideBack", tok: "g", to: "opposition" }, { nameOf: () => "G", bandName: "Raiders" })));
  check("sides: a leader that changed sides falls for its band, in words and in what the pick does", /the leader, has changed sides\. Goblin Warrior 1 leads now/.test(O3.logWords({ k: "fell", was: "t1", state: "turned", pick: "next", leader: "t2" }, { nameOf: id => ({ t1: "Goblin Commando", t2: "Goblin Warrior 1" })[id] }))
    && O3.fallOutcome({ pick: "next", state: "turned", leaderId: "t1", members: [{ id: "t2", level: 1, speaks: true, discipline: "loose", standing: true }] }).leader === "t2" && O3.fallOutcome({ pick: "harder", state: "turned", leaderId: "t1", members: [{ id: "t2", discipline: "loose", standing: true }] }).objective === null
    && /has changed sides and fights against the band now/.test(Bd.leaderFell({ discipline: "trained", state: "turned" }).leader));
  const cp = Sd.changedForPacket(turn.entry, { bandName: "Raiders", heard: ["An order it heard in round 2: everyone on E1"] });
  check("sides: a turncoat's own packet says where it came from, and nothing for one that didn't change", cp.since === 3 && /in a band/.test(cp.was) && cp.lastHeard.length === 1 && /no longer follows/.test(cp.note) && Sd.changedForPacket(first.entry) === null && !("lastHeard" in Sd.changedForPacket(turn.entry, {})));
  /* the prompt */
  const h30 = hello(1);
  check("tier 3d: the hello carries prompt version 34, packet schema 9 and both steps", h30.promptVersion === 49 && h30.packetSchema === 19 && h30.canDo.includes("command-animal") && h30.canDo.includes("point-out") && h30.prompt.includes('"do": "command-animal"') && h30.prompt.includes('"do": "point-out"') && /"alliesLost": true/.test(h30.prompt) && /"pointed": true/.test(h30.prompt) && /"you.changedSides"/.test(h30.prompt) && /"went": "wrong"/.test(h30.prompt));
}
/* ---------- each creature's own pronoun (0.30.1, R-2) ---------- */
{
  const Pn = await import("../../scripts/pronoun.mjs"), Mi = await import("../../scripts/minds.mjs"), Tn = await import("../../scripts/turn.mjs"), Cm2 = await import("../../scripts/command.mjs"), Po = await import("../../scripts/pointout.mjs"), Sd2 = await import("../../scripts/sides.mjs"), Sp2 = await import("../../scripts/speech.mjs"), Or2 = await import("../../scripts/orders.mjs"), Me2 = await import("../../scripts/memory.mjs"), Hi2 = await import("../../scripts/history.mjs"), Re2 = await import("../../scripts/react.mjs"), Mv2 = await import("../../scripts/move.mjs"), Br2 = await import("../../scripts/brain.mjs");
  const she = Pn.formsOf("she"), he = Pn.formsOf("he"), they = Pn.formsOf("they"), it = Pn.formsOf("it"), xe = Pn.formsOf({ pick: "other", text: "xe / xem / xyr" });
  const t = "{They} {has|have} left: {they} {keeps|keep} {their} notebook, by {themself}; ask {them}. {They2} {is|are|2} {theirs2}.";
  check("pn-1 markers: she, he, they, it and her own words, with the verb agreeing", Pn.pro(t, she, he) === "She has left: she keeps her notebook, by herself; ask her. He is his." && Pn.pro(t, they, she) === "They have left: they keep their notebook, by themself; ask them. She is hers."
    && Pn.pro(t, it, they) === "It has left: it keeps its notebook, by itself; ask it. They are theirs." && Pn.pro(t, xe) === "Xe has left: xe keeps xyr notebook, by xemself; ask xem. It is its.");
  check("pn-1 no forms reads as it, as before 0.30.1; other braces are left alone; null leaves the first creature's markers", Pn.pro("{they} {is|are} down {x} {size} { \"do\": \"stride\" }") === "it is down {x} {size} { \"do\": \"stride\" }" && Pn.pro("{they} sees {them2}", null, she) === "{they} sees her" && !Pn.hasMarker(Pn.pro(t)) && Pn.hasMarker("a {their} b") && !Pn.hasMarker("{x} {size}"));
  check("pn-1 her own words: two to five, split by / or ,; fewer is no pronoun and reads as they", xe.they === "xe" && xe.them === "xem" && xe.their === "xyr" && xe.theirs === "xyrs" && xe.themself === "xemself" && xe.plural === false && Pn.otherForms("ze") === null && Pn.formsOf({ pick: "other", text: "ze" }) === they && Pn.formsOf({ pick: "other", text: "fae, faer, faer, faers, faeself" }).themself === "faeself" && Pn.formsOf(null) === they && Pn.formsOf("nonsense") === they);
  check("pn-1 a sheet's Gender box: the first word that says one; empty or unreadable is they", Pn.fromGender("Female") === "she" && Pn.fromGender("male") === "he" && Pn.fromGender("He/Him") === "he" && Pn.fromGender("she/they") === "she" && Pn.fromGender("Non-binary") === "they" && Pn.fromGender("") === "they" && Pn.fromGender(undefined) === "they" && Pn.fromGender("dwarf") === "they" && Pn.fromGender("woman") === "she" && Pn.fromGender("it") === "it");
  check("pn-1 the stat block's pick: it for an animal or a mindless creature, they for anything that thinks", Pn.guessPronoun({ traits: ["animal"] }) === "it" && Pn.guessPronoun({ traits: ["Mindless", "undead"] }) === "it" && Pn.guessPronoun({ traits: ["humanoid"], mind: "animal" }) === "it" && Pn.guessPronoun({ traits: ["humanoid", "goblin"], mind: "cunning" }) === "they" && Pn.guessPronoun() === "they");
  check("pn-1 the packet's three words back as forms", Pn.formsFromWords("she/her/her") === she && Pn.formsFromWords("they/them/their") === they && Pn.formsFromWords("xe/xem/xyr").their === "xyr" && Pn.formsFromWords(undefined) === it && Pn.formsFromWords("") === it);
  /* the profile's line */
  const sb = Mi.fromStatBlock({ traits: ["humanoid"], int: 1 }), wolf = Mi.fromStatBlock({ traits: ["animal"], int: -4 }), zombie = Mi.fromStatBlock({ traits: ["mindless", "undead"], int: -5 });
  check("pn-2 the Pronoun line leads the profile; the stat block fills it as the module's pick", Mi.LINES[0] === "pronoun" && Mi.LIBRARY_LINES.includes("pronoun") && Mi.LINE_LABEL.pronoun === "Pronoun" && sb.pronoun.pick === "they" && sb.pronoun.by === "module" && wolf.pronoun.pick === "it" && zombie.pronoun.pick === "it");
  check("pn-2 a pick alone; other keeps her words; no pick, or other with no readable words, says nothing", JSON.stringify(Mi.cleanLine("pronoun", { pick: "she", text: "ignored" })) === '{"pick":"she","text":"","by":"gm"}' && Mi.cleanLine("pronoun", { pick: "other", text: "xe / xem / xyr" }).text === "xe / xem / xyr" && Mi.cleanLine("pronoun", { pick: "other", text: "xe" }) === null && Mi.cleanLine("pronoun", { text: "she" }).pick === "she" && Mi.cleanLine("pronoun", { text: "x" }) === null && Mi.cleanLine("pronoun", "she").pick === "she" && Mi.cleanLine("pronoun", " They ").pick === "they" && Mi.cleanLine("pronoun", "xe / xem / xyr").text === "xe / xem / xyr" && Mi.cleanLine("pronoun", "other") === null && Mi.applyLines({ pronoun: { pick: "he", by: "angel" } }, { pronoun: "she" }, { by: "angel" }).lines.pronoun.pick === "she" && Mi.cleanLine("pronoun", { pick: "nope" }) === null);
  const asm = (...layers) => Mi.assemble(layers);
  check("pn-2 layers: her pick for the kind wins over the stat block; one monster's own over its kind's; a brief's row can say it", asm({ from: "statblock", lines: sb }).lines.pronoun.pick === "they" && asm({ from: "encounter", lines: Mi.cleanLines({ pronoun: { pick: "she" } }) }, { from: "statblock", lines: sb }).lines.pronoun.pick === "she"
    && asm({ from: "own", lines: Mi.cleanLines({ pronoun: { pick: "he" } }) }, { from: "kind", lines: Mi.cleanLines({ pronoun: { pick: "she" } }) }, { from: "statblock", lines: sb }).lines.pronoun.pick === "he" && Mi.rowLines({ mind: { pronoun: { pick: "she" } } }).pronoun.pick === "she" && Mi.stampBrief({ creatures: [{ mind: { pronoun: { pick: "he" } } }] }).creatures[0].mind.pronoun.by === "angel");
  const fp = Mi.forPacket(asm({ from: "encounter", lines: Mi.cleanLines({ pronoun: { pick: "she" }, goesFor: "the nearest" }) }, { from: "statblock", lines: sb }));
  check("pn-2 the packet carries the three words, first, and no pick id for it; in words for the windows", fp.mind.pronoun === "she/her/her" && Object.keys(fp.mind)[1] === "pronoun" && !("pronoun" in fp.mind.pick) && Mi.forPacket(asm({ from: "own", lines: Mi.cleanLines({ pronoun: { pick: "other", text: "xe / xem / xyr" } }) })).mind.pronoun === "xe/xem/xyr" && Mi.lineWords("pronoun", { pick: "she" }) === "she" && Mi.lineWords("pronoun", { pick: "other", text: "xe / xem / xyr" }) === "xe / xem / xyr"
    && Mi.libraryChanges({ pronoun: { pick: "she", text: "" } }, {}).some(c => c.key === "pronoun" && c.to === "she"));
  check("pn-2 Angel never replaces her pick unasked", Mi.applyLines({ pronoun: { pick: "she", by: "gm" } }, { pronoun: { pick: "he" } }, { by: "angel" }).skipped.includes("pronoun") && Mi.applyLines({ pronoun: { pick: "she", by: "gm" } }, { pronoun: { pick: "he" } }, { by: "angel", force: true }).lines.pronoun.pick === "he");
  /* the sweep: every sentence in the creature's own words, "it" when nothing is given */
  const ctx0 = { actions: 3, strikes: [], targets: {}, me: { square: [1, 1] }, yielded: true };
  check("pn-3 a plan's refusal in the monster's own pronoun, and as before with none", Tn.checkPlan({ steps: [{ do: "stand" }] }, { ...ctx0, pro: she }).reason === "She has yielded and stands down: she takes no actions until the GM answers her yield." && Tn.checkPlan({ steps: [{ do: "stand" }] }, { ...ctx0, pro: they }).reason === "They have yielded and stand down: they take no actions until the GM answers their yield." && Tn.checkPlan({ steps: [{ do: "stand" }] }, ctx0).reason === "It has yielded and stands down: it takes no actions until the GM answers its yield.");
  check("pn-3 a step in words", Tn.describeStep({ do: "say", intent: "yield" }, she).startsWith("Yields: she stops fighting and gives herself up (no words). Her turn ends") && Tn.describeStep({ do: "say", intent: "yield" }, they).startsWith("Yields: they stop fighting and give themself up (no words). Their turn ends") && Tn.describeStep({ do: "say", intent: "yield" }).startsWith("Yields: it stops fighting and gives itself up")
    && Tn.describeStep({ do: "release", item: "x", itemName: "Shortsword" }, he) === "Releases his Shortsword, which drops on his square (free action)." && !Pn.hasMarker(Tn.describeStep({ do: "point-out", target: "E1" }, they)) && /those who see them point and understand them have E1 hidden at its square/.test(Tn.describeStep({ do: "point-out", target: "E1" }, they)));
  check("pn-3 what changed, for the thinker and the card", Tn.describeChange({ who: "me", what: "stopped", at: [2, 3] }, undefined, "It", they) === "They were stopped at [2, 3], short of where they were going." && Tn.describeChange({ who: "me", what: "down" }, undefined, "It", she) === "She is down." && Tn.describeChange({ who: "me", what: "actions", now: 2 }, undefined, "It", he) === "His actions this turn are now 2."
    && Tn.describeChange({ who: "me", what: "stopped", at: [2, 3] }, undefined, "Goblin", she) === "Goblin was stopped at [2, 3], short of where she was going." && Tn.describeChange({ who: "E1", what: "down" }, undefined, "It", she) === "E1 is down." && Tn.describeChange({ who: "me", what: "sought" }) === "It finished Seeking: what it perceives now shows what it found."
    && Br2.eventOut({ seq: 1, kind: "replan" }, { why: [{ who: "me", what: "down" }], packet: { mind: { pronoun: "she/her/her" } } }).reason === "She is down." && Br2.eventOut({ seq: 1, kind: "replan" }, { why: [{ who: "me", what: "down" }], packet: {} }).reason === "It is down.");
  check("pn-3 the done step and a follow-up", Tn.doneStep({ do: "say", intent: "yield" }, { said: true, yielded: true }, she).result === "yielded: she stands down" && Tn.doneStep({ do: "say", intent: "yield" }, { said: true, yielded: true }).result === "yielded: it stands down" && /staying within her reach/.test(Tn.followUpOutcome("reposition", 2, { who: "E1", me: "Hag", forms: she }).gm ?? "") && /staying within its reach/.test(Tn.followUpOutcome("reposition", 2, { who: "E1", me: "Hag" }).gm ?? "") && Tn.changeProblem({ state: "running" }, they) === "They are carrying out a step: press Hold first." && Tn.changeProblem({ state: "running" }) === "It is carrying out a step: press Hold first."
    && /no progress \(she failed her Athletics check to Climb\)/.test(Hi2.stepResult({ do: "climb", height: 10 }, { climb: { degree: 1 }, started: true }, {}, Hi2.namer(), true, she).text));
  check("pn-3 Command an Animal: the handler and the animal each in their own", Cm2.canCommand({ animal: { ally: true, traits: ["animal"], fallen: true, pro: she }, forms: he }).why === "she is down" && Cm2.canCommand({ animal: { self: true }, forms: he }).why === "he can't command himself" && Cm2.canCommand({ animal: { ally: false, pro: it }, forms: they }).why.startsWith("it is hostile or unfriendly to them")
    && Cm2.canCommand({ animal: { ally: true, traits: ["animal"], pending: true, pro: they } }).why === "they already carry a command for their next turn" && Cm2.commandWords({ instruction: "stay" }, she) === "stay where she is" && Cm2.commandWords({ instruction: "stay" }) === "stay where it is"
    && /^Deafened: her DC 5 flat check failed/.test(Cm2.resultWords({ flat: { dc: 5, total: 2, ok: false } }, "Wolf", { forms: she })) && /Wolf will attack E2 on his next turn\.$/.test(Cm2.resultWords({ check: { degree: 2, total: 20, dc: 15 }, words: "attack E2" }, "Wolf", { animalForms: he }))
    && /^Her handler commanded her and she obeys: she spends this turn/.test(Cm2.commandForPacket({ degree: 2, instruction: "stay" }, { forms: she }).must) && /she doesn't leave her square/.test(Cm2.commandForPacket({ degree: 2, instruction: "stay" }, { forms: she }).must) && /^They don't perceive E2 themself: they can't target that creature yet\. They move toward where their handler is facing the enemy, or Seek, and attack once they perceive it\.$/.test(Cm2.commandForPacket({ degree: 2, instruction: "attack", foe: "E2" }, { sees: false, forms: they }).unseen)
    && Cm2.commandLogWords({ k: "commandAngel", tok: "w", degree: 0 }, { nameOf: () => "Wolf", formsOf: () => she }) === "Wolf: her handler's command critically failed; the GM let Angel plan what she does instead.");
  check("pn-3 Point Out", Po.canPointOut({ state: "observed", lostBy: 0, forms: she }).why === "none of her allies has lost track of that creature" && Po.canPointOut({ state: "hidden", forms: they }).why === "they don't see that creature themself (only a creature they see can be pointed out)"
    && Po.pointLines([{ name: "A", how: "understood", square: [1, 2], pro: he }, { name: "B", how: "roll", total: 9, dc: 15, ok: false, square: [3, 3], pro: they }], { target: "Valeros", forms: she }).map(x => x.text).join(" | ") === "can see her point and understand her: Valeros is hidden to him at [1, 2]. | sees the gesture but can't follow the words: Perception 9 vs Valeros's Stealth DC 15, failure: they believe Valeros at [3, 3]."
    && Po.previewLines([{ name: "A", how: "roll" }], { target: "V" })[0].text.endsWith("on a failure it believes a wrong square."));
  check("pn-3 changing sides", Sd2.sideCardWords({ changed: 2 }, { bandName: "Raiders", forms: he })[0] === "He has left the band Raiders: he gets no more orders and stops following the band's plan. He keeps his notebook and the last plan he heard. Everyone treats him as on his new side from now on." && Sd2.sideCardWords({ changed: 2 }, { forms: they })[1] === "If the change wears off, they are back on their old side."
    && Sd2.sideLogWords({ k: "owned", tok: "g" }, { nameOf: () => "G", formsOf: () => she }) === "G was given to a player; the module no longer plays her." && /^Until round 2 she fought for the other side\. She has changed sides: her old side are her enemies now/.test(Sd2.changedForPacket({ changed: 2 }, { forms: she }).was) && !Pn.hasMarker(JSON.stringify(Sd2.changedForPacket({ changed: 2 }, { heard: ["x"], bandName: "R" }))));
  check("pn-3 speech and yielding", Sp2.speechFor({ langs: [], forms: she }).say.why === "she speaks no language" && Sp2.speechFor({ langs: ["common"], yielded: true, forms: they }).say.why === "they have yielded and stand down" && Sp2.speechFor({ langs: ["common"], over: { how: "struck", round: 2 }, forms: he }).yield.why === "he was struck after he yielded in round 2: he doesn't yield again in this fight"
    && Sp2.gestureWords({ armed: true, forms: she }) === "Drops her weapon and throws up her hands." && Sp2.gestureWords({ armed: true }) === "Drops its weapon and throws up its hands." && Sp2.speechLogWords({ k: "fighton", tok: "g" }, { nameOf: () => "G", formsOf: () => they }) === "G's yield was refused: they fight on." && /In her own tongue/.test(Sp2.sayHtml({ words: "Hold", intent: "threat" }, { knows: true }, she)) && /to their band/.test(Sp2.orderHtml({ pwords: "fall back" }, they)));
  check("pn-3 orders", Or2.canOrder({ leads: false, forms: she }).why === "she doesn't lead a band" && Or2.canOrder({ leads: true, followers: 2, langs: ["goblin"], below: true, forms: they }).why === "they are under the ground, where nobody hears them" && Or2.holdWords("loose", she) === "Loose: she follows the order while it suits her" && Or2.HOLDS.loose === "Loose: it follows the order while it suits it"
    && /the leader, has given herself up\./.test(Or2.logWords({ k: "fell", was: "t1", state: "yielded", pick: "stands" }, { nameOf: () => "Boss", formsOf: () => she })) && /Nobody struck him down, so the plan stands\./.test(Or2.logWords({ k: "fell", was: "t1", state: "fled", pick: "harder" }, { nameOf: () => "Boss", formsOf: () => he })));
  const book = { a: { k: "miss", t: "E1", r: 1, at: 1 }, b: { k: "hurt", a: "E2", s: 3, r: 1, at: 2 } };
  check("pn-3 the notebook", Me2.render(book, { rung: 4, forms: she }).remembers.map(x => x.text).join(" ") === "E2 hurt her badly. She missed E1." && Me2.render(book, { rung: 4, forms: they }).remembers.map(x => x.text).join(" ") === "E2 hurt them badly. They missed E1." && Me2.render(book, { rung: 4 }).remembers.map(x => x.text).join(" ") === "E2 hurt it badly. It missed E1."
    && Me2.sideWords({ started: 4, standing: 2, down: 2 }, he) === "His side, counting himself: 4 at the start, 2 standing, 2 down." && Me2.forPacket(book, { rung: 4, forms: she, side: { started: 4, standing: 2, down: 2 } }).side.startsWith("Her side, counting herself"));
  check("pn-3 the History's lines for a turn", Hi2.stepResult({ do: "say", intent: "yield" }, { said: true, yielded: true }, {}, Hi2.namer(), true, she).text.includes("she stands down: Accepted or Fight on is the") && Hi2.namer({}, {}, { t1: she }).formsOf("t1") === she && Hi2.namer().formsOf("zz") === it
    && Hi2.historyOf({ labels: {}, requests: { r1: { tokenId: "t1", combatantId: "c1", round: 1, at: 1, state: "done", steps: [{ do: "say", intent: "yield" }], pos: 1, log: { 0: { said: true, yielded: true } }, plan: { reason: "x", steps: [{}] } } } }, { round: 1, turn: 0, order: [{ id: "c1", name: "Hag", npc: true }] }, { t1: "Hag" }, {}, [], { t1: she })[0].turns[0].parts[0].lines[0].text.startsWith("Yields: she stops fighting and gives herself up"));
  check("pn-3 Weight of Guilt's window and a route's words", Re2.guiltLines("The hag", she)[0] === "The hag refused your Glimpse of Redemption. Weight of Guilt: make her Enfeebled 2 or Stupefied 2? Both last until the end of her next turn." && /-2 to her Strength-based attack rolls, her Strength-based damage/.test(Re2.guiltLines("x", she)[1]) && /each spell they cast is lost unless they roll 7/.test(Re2.guiltWords("x", they)) && /-2 to its spell attacks/.test(Re2.guiltWords("x"))
    && Mv2.routeWords({ why: "same" }, [2, 2], 25, "stride", she) === "she is already at [2, 2]." && Mv2.routeWords({ why: "same" }, [2, 2], 25) === "it is already at [2, 2]." && Pn.hasMarker(Mv2.routeWordsIt({ why: "same" }, [2, 2], 25)));
}
/* ---------- the API route (0.31.0): route.mjs, and what brain.mjs and history.mjs gained ---------- */
{ const Rt = await import("../../scripts/route.mjs"), Br3 = await import("../../scripts/brain.mjs"), Hi3 = await import("../../scripts/history.mjs");
  check("rt-1 the model rule (q-28-api)", Rt.modelFor({ leads: true }).model === "opus" && Rt.modelFor({ leads: true }).why === "leads {their} band"
    && Rt.modelFor({ casts: true, level: 4, partyLevel: 2 }).model === "opus" && Rt.modelFor({ casts: true, level: 3, partyLevel: 2 }).model === "sonnet"
    && Rt.modelFor({ casts: false, level: 9, partyLevel: 2 }).model === "sonnet" && Rt.modelFor({ casts: true, level: null, partyLevel: 2 }).model === "sonnet"
    && Rt.modelFor({}).model === "sonnet" && Rt.modelFor({ casts: true, level: 1, partyLevel: 3 }).why === "casts spells, but is 2 below the party");
  check("rt-2 her tick wins and the rule is kept beside it", (() => { const a = Rt.modelFor({ pick: "sonnet", leads: true }), b = Rt.modelFor({ pick: "opus" }), c = Rt.modelFor({ pick: "bogus", leads: true });
    return a.model === "sonnet" && a.by === "gm" && a.rule === "opus" && b.model === "opus" && b.rule === "sonnet" && c.model === "opus" && c.by === "rule"; })());
  check("rt-3 who gets an event: API, then a chat, then nobody", Rt.whoGets({ route: "api", api: true }) === "api" && Rt.whoGets({ route: "api", api: false }) === "chat"
    && Rt.whoGets({ route: "api", api: true, handedOff: true }) === "chat" && Rt.whoGets({ route: "api", api: true, kind: "stall" }) === "chat" && Rt.whoGets({ route: "api", api: true, kind: "choice" }) === "api"
    && Rt.whoGets({ route: "chat", api: true }) === "chat" && Rt.whoGets({ route: "off", api: true }) === null && Rt.routeOf("bogus", "chat") === "chat" && Rt.routeOf(undefined, undefined) === "api" && Rt.routeOf("off", "api") === "off"
    && ["retry", "replan"].every(k => Rt.whoGets({ route: "api", api: true, kind: k }) === "api"));
  check("rt-16 a turn stays with the thinker it was given to (review 1)", Rt.whoGets({ route: "api", api: true, chat: true, held: { who: "chat", at: 0 }, now: 999999 }) === "chat"
    && Rt.whoGets({ route: "api", api: false, chat: false, held: { who: "api", at: 1000 }, now: 1000 + Rt.HOLD_MS - 1 }) === "api" && Rt.whoGets({ route: "api", api: false, chat: true, held: { who: "api", at: 1000 }, now: 1000 + Rt.HOLD_MS }) === "chat"
    && Rt.whoGets({ route: "api", api: true, chat: false, held: { who: "chat", at: 1000 }, now: 1000 + Rt.HOLD_MS }) === "api" && Rt.whoGets({ route: "api", api: true, held: { who: "api", at: 0 }, handedOff: true }) === "chat"
    && Rt.whoGets({ route: "chat", api: true, held: { who: "api", at: 0 }, now: 1 }) === "chat" && Rt.whoGets({ route: "api", api: true, held: { who: "bogus" } }) === "api");
  check("rt-4 the light's words", Rt.listenLine({ route: "api", api: true }).via === "API" && Rt.listenLine({ route: "api", chat: true }).via === "chat: the API isn't" && Rt.listenLine({ route: "api" }).on === false
    && Rt.listenLine({ route: "off", api: true, chat: true }).text === "Angel is off for this fight." && Rt.listenLine({ route: "chat", api: true }).on === false);
  check("rt-5 the worker's note and Wake Angel", /no API key/.test(Rt.apiNoteWords({ state: "no-key" })) && Rt.apiNoteWords({ state: "stopped", reason: "the key was refused" }) === "The API route stopped: the key was refused."
    && Rt.apiNoteWords({}) === "" && Rt.apiNoteWords(null) === "" && Rt.apiNoteWords({ state: "stopped", reason: "a\u0007b" }) === "The API route stopped: a b."
    && Rt.wakeState({ at: 100, launch: "L" }, { now: 5000, launch: "L" }) === "waking" && Rt.wakeState({ at: 100, launch: "L" }, { now: 100 + Rt.WAKE_MS, launch: "L" }) === "silent"
    && Rt.wakeState({ at: 100, launch: "L" }, { now: 5000, launch: "L", api: true }) === null && Rt.wakeState({ at: 100, launch: "old" }, { now: 5000, launch: "L" }) === null && Rt.wakeState({}, { now: 5 }) === null
    && Rt.wakeState({ at: 100, launch: "L" }, { now: 900000, launch: "L", seenAt: 150 }) === null && Rt.wakeState({ at: 100, launch: "L" }, { now: 900000, launch: "L", seenAt: 50 }) === "silent");
  check("rt-6 names, cents and the History's words", Rt.modelName("claude-opus-5-5") === "Opus 5.5" && Rt.modelName("claude-sonnet-5-5") === "Sonnet 5.5" && Rt.modelName("opus") === "Opus" && Rt.modelName("x") === "x"
    && Rt.cents(0.018) === "2¢" && Rt.cents(0.001) === "under 1¢" && Rt.cents(0) === "0¢" && Rt.cents(1.234) === "$1.23" && Rt.byWords({ by: "api", model: "claude-opus-5-5", usage: { seconds: 9.84, cost: 0.037 } }) === "Angel (API, Opus 5.5) · 9.8 s · 4¢"
    && Rt.byWords({ by: "chat" }) === "Angel (chat)" && Rt.byWords(null) === null && Rt.byWords({ by: "gm" }) === "a GM");
  check("rt-17 Fable is a third pick, named in the window and from its id (0.40.0, F-4)", Rt.MODELS.join() === "sonnet,opus,fable" && Rt.modelFor({ pick: "fable" }).model === "fable" && Rt.modelFor({ pick: "fable" }).by === "gm"
    && Rt.modelFor({ pick: "fable", leads: true }).rule === "opus" && Rt.modelName("fable") === "Fable" && Rt.modelName("claude-fable-5-2") === "Fable 5.2");
  check("rt-7 the fight's API total counts every answer the worker kept, landed or not, and says when no price is known", (() => {
    const t = { apiUse: { a: { model: "claude-sonnet-5-5", cost: 0.02 }, b: { model: "claude-opus-5-5", cost: 0.04 }, c: { model: "claude-sonnet-5-5", cost: 0.01 } }, requests: { a: { by: { by: "api", model: "x", usage: { cost: 9 } } } } };
    return Hi3.apiUseWords(t) === "Angel through the API this fight: 3 answers, 7¢ (Sonnet 2, Opus 1)." && Hi3.apiUseWords({ requests: { a: { by: { by: "api" } } } }) === "" && Hi3.apiUseWords({}) === ""
      && Hi3.apiUseWords({ apiUse: { a: { model: "claude-new-6", cost: null } } }) === "Angel through the API this fight: 1 answer, no price known (New 1)."
      && Hi3.apiUseWords({ apiUse: { a: { model: "claude-opus-5-5", cost: 0.04 }, b: { model: "claude-new-6" } } }) === "Angel through the API this fight: 2 answers, 4¢ for the ones with a price (Opus 1, New 1)."; })());
  check("rt-8 a handed-on choice keeps its own number to answer with", /"seq": 41 }/.test(Br3.choiceOut({ seq: 77, choiceSeq: 41, kind: "choice", combatId: "c", requestId: "r" }, { round: 1, choice: { kind: "glimpse", words: "w", seq: 41 } }).choice.answerWith)
    && /"seq": 41 }/.test(Br3.choiceOut({ seq: 41, choiceSeq: 41, kind: "choice" }, { round: 1, choice: { kind: "glimpse", words: "w", seq: 41 } }).choice.answerWith) && Br3.cleanMeta({ by: "api", model: "claude-opus-5-5", usage: { in: 10, out: 5, seconds: 2, cost: 0.01 } }).usage.cost === 0.01);
  check("rt-9 the hello tells the API route to answer with the JSON alone", /On the API route you answer each event with the JSON alone/.test(Br3.hello(1).prompt) && /on the API route the picture comes with the event/.test(Br3.hello(1).prompt) && Br3.hello(1).promptVersion === 49);
}
/* ---------- her Speak / Yield box (0.32.0; sb-1) ---------- */
{ const Sp = await import("../../scripts/speech.mjs"), Pn = await import("../../scripts/pronoun.mjs"), Or = await import("../../scripts/orders.mjs");
  const she = Pn.formsOf("she"), they = Pn.formsOf("they"), party = [{ name: "A", langs: ["common", "elven"] }, { name: "B", langs: ["common"] }, { name: "C", langs: ["dwarven"] }];
  check("sb-1 who will understand: for her eyes, by each character's languages", JSON.stringify(Sp.whoUnderstands(party, "common")) === '{"knows":["A","B"],"not":["C"]}'
    && JSON.stringify(Sp.whoUnderstands(party, "goblin")) === '{"knows":[],"not":["A","B","C"]}' && JSON.stringify(Sp.whoUnderstands([], "common")) === '{"knows":[],"not":[]}' && Sp.whoUnderstands(party, null).knows.length === 0);
  check("sb-1 her line cleaned: one sentence cut to the cap, the language one on its sheet, a yield without words, no words without a language",
    (() => { const a = Sp.cleanGmSay({ words: "  Drop   your weapons! " }, ["goblin", "common"]), b = Sp.cleanGmSay({ words: "Run", lang: "goblin" }, ["goblin", "common"]), c = Sp.cleanGmSay({ words: "Run", lang: "elven" }, ["goblin"]);
      const d = Sp.cleanGmSay({ yield: true }, []), e = Sp.cleanGmSay({ words: "" }, ["common"]), f = Sp.cleanGmSay({ words: "Hi" }, [], she), g = Sp.cleanGmSay({ words: "x ".repeat(200) }, ["common"]);
      return a.ok && a.words === "Drop your weapons!" && a.lang === "common" && b.lang === "goblin" && c.lang === "goblin" && d.ok && d.words === "" && d.lang === null
        && !e.ok && e.why === "Write the sentence first." && !f.ok && f.why === "She speaks no language: she can only yield, without words." && g.words.length <= Sp.SAY_CAP; })());
  check("sb-1 the log's lines for her box, her words never read for markers", Sp.speechLogWords({ k: "said", tok: "g", words: "Leave {them} be!", langName: "Common" }, { nameOf: () => "Boss", formsOf: () => she }) === "Boss spoke to the party in Common (the GM's line): “Leave {\u200bthem} be!”" && !Pn.hasMarker(Sp.speechLogWords({ k: "said", tok: "g", words: "Leave {them} be!" }, {})) && !Pn.hasMarker(Sp.sayHtml({ words: "Go {their} way", langName: "Common", intent: "gm" }, { knows: true })) && Pn.pro(Sp.literal("a {they} b")) === "a {\u200bthey} b"
    && Sp.speechLogWords({ k: "gave", tok: "g" }, { nameOf: () => "Wolf", formsOf: () => they }) === "Wolf gave themself up (the GM's yield): they stand down, and Accepted or Fight on is the GM's, without words."
    && Sp.speechLogWords({ k: "gave", tok: "g", words: "Mercy!", langName: "Goblin" }, { nameOf: () => "G", formsOf: () => she }) === "G gave herself up (the GM's yield): she stands down, and Accepted or Fight on is the GM's. She said, in Goblin: “Mercy!”"
    && Sp.SPEECH_LOG.includes("said") && Sp.SPEECH_LOG.includes("gave") && Or.logWords({ k: "said", tok: "g", words: "Hm", langName: "Common" }, { nameOf: () => "G" }) === "G spoke to the party in Common (the GM's line): “Hm”");
  check("sb-1 the stored line of her speech is the safe one; a GM reads her words with no intent word", Sp.sayHtml({ words: "Hold!", lang: "common", langName: "Common", intent: "gm" }) === "<p>Shouts something in Common.</p>"
    && /Says<\/strong>.*“Hold!”/.test(Sp.sayHtml({ words: "Hold!", lang: "common", langName: "Common", intent: "gm" }, { gm: true, understood: [1, 2] })) && !/a threat|a bargain/.test(Sp.sayHtml({ words: "Hold!", langName: "Common", intent: "gm" }, { gm: true })));
}
/* ---------- monster minds release 4 (0.33.0): the fight-start look and the escaped monster's lines (lk-1 to lk-7) ---------- */
{ const Lk = await import("../../scripts/look.mjs"), Rt4 = await import("../../scripts/route.mjs"), Br4 = await import("../../scripts/brain.mjs");
  const ms = ["M1", "M2", "M3"], ok = Lk.cleanLook({ look: [{ for: "kind", monster: "M1", line: "givesUp", text: "Fall back when two are down.", why: "four came, not two" }, { for: "one", monster: "M2", line: "discipline", pick: "loose", text: "", why: "w" }, { for: "kind", monster: "M1", line: "givesUp", text: "again" }], fits: ["M3", "M9", 3], seq: 12 }, ms);
  check("lk-1 a look cleaned: both kinds of suggestion, a pick, a second on the same line dropped, fits only of this look, the seq kept",
    ok.ok && ok.items.length === 2 && ok.items[0].to === "kind" && ok.items[0].text === "Fall back when two are down." && ok.items[1].pick === "loose" && ok.items[1].text === "" && JSON.stringify(ok.fits) === '["M3"]' && ok.seq === 12
    && Lk.cleanLook(JSON.stringify({ look: [] }), ms).ok && Lk.cleanLook({ look: [] }, ms).items.length === 0);
  const no = x => { const r = Lk.cleanLook(x, ms); return !r.ok && typeof r.reason === "string" && r.reason.length > 5; };
  check("lk-1 a look refused in words: not JSON, no list, a bad for, a bad label, a monster not in the look, a line it can't change, a pick missing, no words, too many",
    no("{nope") && no({ steps: [] }) && no({ look: [{ for: "all", monster: "M1", line: "givesUp", text: "x" }] }) && no({ look: [{ for: "one", monster: "E1", line: "givesUp", text: "x" }] })
    && no({ look: [{ for: "one", monster: "M7", line: "givesUp", text: "x" }] }) && no({ look: [{ for: "one", monster: "M1", line: "pronoun", text: "she" }] }) && no({ look: [{ for: "one", monster: "M1", line: "mind", text: "x" }] })
    && no({ look: [{ for: "one", monster: "M1", line: "fightsBy", text: "  " }] }) && no({ look: Array.from({ length: Lk.LOOK_MAX + 1 }, () => ({ for: "one", monster: "M1", line: "notes", text: "x" })) })
    && Lk.cleanLook({ look: [{ for: "one", monster: "M1", line: "fightsBy", text: "y ".repeat(400) }] }, ms).items[0].text.length <= 240);
  check("lk-2 a look is told from a plan and a choice", Lk.isLook({ look: [] }) && Lk.isLook('{"look":[]}') && !Lk.isLook({ steps: [] }) && !Lk.isLook({ choice: "repent" }) && !Lk.isLook({ look: [], steps: [] }) && !Lk.isLook("x") && !Br4.cleanPlan({ look: [] }).ok);
  const pk = Lk.lookPacket({ schema: 8, mind: { mind: "Cunning" }, band: { name: "b" }, you: { label: "M1", name: "Archer", square: [3, 4], hp: "10/10", conditions: [], spells: [1] }, ground: ["....."], allies: [{ label: "M2", name: "Soldier", square: [4, 4], healthWord: "unhurt" }], perceived: [{ label: "E1", state: "observed", square: [9, 9], distance: 30, size: "med", gear: ["shield"], cover: "none" }, { state: "undetected" }] });
  check("lk-3 a look's packet: mind, band, its own state, allies and whom it perceives with where they are; no ground map, spells or a creature with no label",
    !!pk.mind && !!pk.band && pk.you.label === "M1" && JSON.stringify(pk.you.square) === "[3,4]" && !pk.ground && !pk.you.spells && pk.allies[0].label === "M2" && pk.perceived.length === 1 && pk.perceived[0].distance === 30 && !("cover" in pk.perceived[0]) && Lk.lookPacket(null) === null);
  { const ph = Lk.lookPacket({ you: { label: "M3", holding: [{ id: "spear", name: "Spear", hands: 1 }] } }), p0 = Lk.lookPacket({ you: { label: "M4" } }), hp4 = Br4.hello(1).prompt;
    check("0.45.2 (u-170) a look's packet carries what the monster holds by name, [] for nothing, and the hello says to weigh the started line against its lines and holding",
      JSON.stringify(ph.you.holding) === '["Spear"]' && Array.isArray(p0.you.holding) && p0.you.holding.length === 0
      && /"you.holding"/.test(hp4) && /check every line of a monster that started unaware or asleep/.test(hp4) && /Never write that a monster holds a weapon/.test(hp4) && /"for": "one", or "kind" when every monster of its kind in this look started the same way\) that start from how it was found/.test(hp4) && /Draw what its "you.holding" doesn't list, Stand if it is asleep or prone/.test(hp4), JSON.stringify(ph.you));
    const pn = Lk.lookPacket({ you: { label: "M5", holding: [null, { id: "x" }, { id: "b", name: "Bow", hands: 2 }] } }), pu = Lk.lookPacket({ mind: { mind: "Cunning" } });
    check("0.45.2 (review) holding drops null and nameless entries and keeps only names; a packet with no you still has an empty holding", JSON.stringify(pn.you.holding) === '["Bow"]' && Array.isArray(pu.you.holding) && pu.you.holding.length === 0, JSON.stringify([pn.you, pu.you])); }
  const lo = Lk.lookOut({ seq: 55, monsters: { M1: { kindName: "Hobgoblin Archer" } }, packets: { M1: { you: { label: "M1" } } } }, { combatId: "c1", round: 1 });
  check("lk-4 the look event: its kind, its own request id, each monster with its kind and packet, the lines it may change, the seq to answer with",
    lo.kind === "look" && lo.requestId === Lk.LOOK_ID && lo.combatId === "c1" && lo.look.monsters[0].kind === "Hobgoblin Archer" && lo.look.monsters[0].packet.you.label === "M1" && lo.look.lines.includes("givesUp") && !lo.look.lines.includes("pronoun") && /"seq": 55 }/.test(lo.look.answerWith) && !("reason" in lo)
    && /refused: bad label Send it again/.test(Lk.lookOut({ seq: 56, refused: "bad label", tries: 1, monsters: {} }, { combatId: "c1", round: 1 }).reason) && Lk.lookOut({ seq: 56, refused: "x", tries: 1, monsters: {} }, {}).triesLeft === 1);
  check("lk-4 it waits until round 1 ends (R4-1), and the didn't-happen, off and failed words", Lk.lookWaiting({ state: "asked" }, 1) && !Lk.lookWaiting({ state: "asked" }, 2) && !Lk.lookWaiting({ state: "ready" }, 1) && !Lk.lookWaiting(null, 1)
    && /didn't happen: Angel didn't answer before round 1 ended/.test(Lk.lookEndWords({ state: "missed" })) && /route is off/.test(Lk.lookEndWords({ state: "off" })) && /couldn't be made: x\./.test(Lk.lookEndWords({ state: "failed", reason: "x" })) && Lk.lookEndWords({ state: "ready" }) === ""
    && Lk.lookWho({ to: "kind", count: 3 }) === "the kind: all 3 of them" && Lk.lookWho({ to: "one" }) === "this one" && Lk.changeWords({ line: "discipline", pick: "loose", text: "x" }) === "Loose. x" && Lk.openItems({ items: { 0: { answer: "accept" }, 1: {} } }).join() === "1");
  const book = { a: { k: "block", a: "E1" }, b: { k: "heal", a: "E2" }, c: { k: "cast", a: "E3", w: "fire, in a 15-foot cone" }, d: { k: "hurt", a: "E1", s: 3 }, e: { k: "heal", a: "E2" }, f: { k: "cast", a: "E4", w: "cold", sure: 0 },
    g: { k: "weak", t: "E1", d: "cold" }, h: { k: "reactive", a: "M2" }, i: { k: "hurt", a: "E3", s: 2 }, j: { k: "block", a: "E5", x: 1 }, k: { k: "resist", t: "E9", d: "fire" }, l: { k: "gm", text: "E1 is a coward" } };
  const names = { E1: "Valeros", E2: "Test Hero", E3: "Claude Test Champion", E4: "Seoni" }, nameOf = l => names[l] ?? null;
  const tac = Lk.escapeLines(book, { rung: 4, nameOf }), all = tac.map(x => x.text).join(" | ");
  check("lk-5 what an escaped monster saw: sure lines about enemies, said once each, most telling first, at most four, names restored",
    tac.length === Lk.ESCAPE_MAX && tac[0].text === "Test Hero heals the others." && tac[1].text === "Claude Test Champion casts spells: fire, in a 15-foot cone." && tac[2].text === "Valeros blocks blows with a shield."
    && !/Seoni|M2|E9|coward/.test(all) && new Set(tac.map(x => x.id)).size === tac.length && !/\bit\b(?! should)/i.test(all.replace(/far more than it should/g, "")));
  const animal = Lk.escapeLines(book, { rung: 1, nameOf }), cunning = Lk.escapeLines(book, { rung: 3, nameOf });
  check("lk-5 by its Mind: an animal knows only who hit it hard, a cunning one healers and casters too but not the finer things, a mindless one nothing",
    animal.map(x => x.text).join() === "Valeros hits hard." && cunning.some(x => /heals/.test(x.text)) && !cunning.some(x => /shield|far more/.test(x.text)) && Lk.escapeLines(book, { rung: 0, nameOf }).length === 0
    && Lk.escapeLines({ a: { k: "cast", a: "E1", n: "fireball" } }, { rung: 4, nameOf })[0].text === "Valeros casts fireball." && Lk.escapeLines({ a: { k: "weak", t: "E1", d: "cold" } }, { rung: 4, nameOf })[0].text === "Cold hurts Valeros far more than it should."
    && Lk.escapeLines(null, { rung: 4, nameOf }).length === 0);
  check("lk-6 the Knows line after Accept: her words never replaced, Angel's kept with the new added once, cut to the cap",
    Lk.knowsAfter({ text: "Mine.", by: "gm" }, ["A."]) === null && Lk.knowsAfter({ text: "Old.", by: "angel" }, ["A.", "Old.", "A."]) === "Old. A." && Lk.knowsAfter(null, ["A.", "B."]) === "A. B."
    && Lk.knowsAfter({ text: "", by: "gm" }, ["A."]) === "A." && Lk.knowsAfter(null, ["x ".repeat(200)]).length <= 240);
  check("lk-7 who gets the look: the API when it listens on the API route, else a listening chat; the chat on the chat route; nobody when off; a handed-on look goes to the chat",
    Rt4.API_KINDS.includes("look") && Rt4.whoGets({ route: "api", kind: "look", api: true }) === "api" && Rt4.whoGets({ route: "api", kind: "look", api: false, chat: true }) === "chat" && Rt4.whoGets({ route: "chat", kind: "look", api: true }) === "chat"
    && Rt4.whoGets({ route: "off", kind: "look" }) === null && Rt4.whoGets({ route: "api", kind: "look", api: true, handedOff: true }) === "chat");
  check("lk-7 the hello (prompt version 33) explains the look event and how to answer it", Br4.hello(1).promptVersion === 49 && /A "look" event comes once, when a fight starts/.test(Br4.hello(1).prompt) && /requestId "look"/.test(Br4.hello(1).prompt) && /for a "look" event the look/.test(Br4.hello(1).prompt));
}
/* ---------- 0.33.1: the button-up review's fixes ---------- */
{
  const Mi = await import("../../scripts/minds.mjs"), Lk1 = await import("../../scripts/look.mjs"), Me1 = await import("../../scripts/memory.mjs"), Sd1 = await import("../../scripts/sides.mjs"), Po1 = await import("../../scripts/pointout.mjs");
  const delayed = { state: "done", delayed: true, steps: [{ do: "delay" }], log: { 0: { ended: true } } }, back = { state: "done", steps: [{ do: "strike" }], log: { 0: { started: true } } };
  check("0.33.1 fall and sink: a turn ended by its Delay is left alone, the turn it came back for is judged on its own",
    shouldFall({ requests: [delayed], height: 20, flies: true }) === null && shouldFall({ requests: [delayed, back], height: 20, flies: true }) === "fall" && shouldFall({ requests: [back], height: 20, flies: true }) === "fall"
    && shouldFall({ requests: [delayed, { ...back, steps: [{ do: "fly" }], log: { 0: { moved: true } } }], height: 20, flies: true }) === null
    && shouldSink({ requests: [delayed], wet: "calm" }) === null && shouldSink({ requests: [delayed, back], wet: "calm" }) === "sink");
  const was = { me: { square: [1, 1], hp: 10, actions: 3, conditions: [] }, others: { E2: { square: [5, 5], state: "hidden", down: null }, E1: { square: [2, 2], state: "observed", down: false } } };
  check("0.33.1 a hidden creature going down or up is not told; an observed one is", changesSince(was, { ...was, others: { ...was.others, E2: { square: [5, 5], state: "hidden", down: null } } }).length === 0
    && changesSince(was, { ...was, others: { ...was.others, E1: { square: [2, 2], state: "observed", down: true } } }).some(c => c.who === "E1" && c.what === "down")
    && !changesSince(was, { ...was, others: { ...was.others, E2: { square: [5, 5], state: "observed", down: false } } }).some(c => c.who === "E2" && (c.what === "down" || c.what === "up")));
  check("0.33.1 Swim distance by Player Core's table: Speed 5-15 swims 5 (10 on a critical), 20-35 swims 10 (15), 40 swims 15 (20)",
    swimDistance(15, 2) === 5 && swimDistance(15, 3) === 10 && swimDistance(0, 2) === 5 && swimDistance(25, 2) === 10 && swimDistance(25, 3) === 15 && swimDistance(40, 2) === 15 && swimDistance(60, 3) === 25 && swimDistance(25, 1) === 0);
  const two = Lk1.cleanLook({ look: [{ for: "kind", monster: "M1", line: "givesUp", text: "A." }, { for: "kind", monster: "M2", line: "givesUp", text: "B." }, { for: "kind", monster: "M3", line: "givesUp", text: "C." }] }, ["M1", "M2", "M3"], { M1: "gob", M2: "gob", M3: "wolf" });
  check("0.33.1 the look: two kind suggestions for one line of one kind are one (the first), another kind's stands", two.ok && two.items.length === 2 && two.items[0].text === "A." && two.items[1].label === "M3");
  const old = { creatures: [{ uuid: "u1", name: "Bandit", mind: { goesFor: { text: "Hers.", by: "gm" }, notes: { text: "Old note.", by: "angel" } }, own: { 0: { fightsBy: { text: "Her own.", by: "gm" } } } }] };
  const nb = Mi.mergeBrief(old, { creatures: [{ uuid: "u1", name: "Bandit", mind: { goesFor: { text: "Angel's.", by: "angel" }, notes: { text: "New note.", by: "angel" } }, own: { 0: { fightsBy: { text: "Angel's own.", by: "angel" } } } }] }, { by: "angel" });
  check("0.33.1 a brief from Angel keeps the GM's own lines (this encounter's and a single monster's), and Angel's own lines change",
    nb.brief.creatures[0].mind.goesFor.text === "Hers." && nb.brief.creatures[0].mind.notes.text === "New note." && nb.brief.creatures[0].own[0].fightsBy.text === "Her own." && nb.skipped.length === 2
    && Mi.mergeBrief(old, { creatures: [{ uuid: "u1", name: "Bandit", mind: { goesFor: { text: "Gm.", by: "gm" } } }] }, { by: "gm" }).brief.creatures[0].mind.goesFor.text === "Gm.");
  const twoRows = { creatures: [{ uuid: "u1", adjust: null, name: "Bandit", mind: { goesFor: { text: "Row0 GM.", by: "gm" } }, own: { 0: { notes: { text: "Row0 own.", by: "gm" } } } }, { uuid: "u1", adjust: "elite", name: "Elite Bandit", mind: { goesFor: { text: "Row1 GM.", by: "gm" } }, own: {} }] };
  const nb2 = Mi.mergeBrief(twoRows, { creatures: [{ uuid: "u1", adjust: null, name: "Bandit", mind: {}, own: {} }, { uuid: "u1", adjust: "elite", name: "Elite Bandit", mind: { givesUp: { text: "Dictated.", by: "gm" } }, own: {} }] }, { by: "angel" });
  check("0.33.1 a brief's rows are matched once each (a Bandit and an Elite Bandit keep their own GM lines), and a line stamped as hers stays hers",
    nb2.brief.creatures[0].mind.goesFor.text === "Row0 GM." && nb2.brief.creatures[1].mind.goesFor.text === "Row1 GM." && !nb2.brief.creatures[1].own[0] && nb2.brief.creatures[1].mind.givesUp.by === "gm" && nb2.brief.creatures[0].own[0].notes.text === "Row0 own.");
  check("0.33.1 a kind's level as PF2e reports Elite and Weak: the base from the source when known, else turned back by PF2e's rule",
    Mi.baseLevel(1, "elite", -1) === -1 && Mi.baseLevel(2, "elite", 0) === 0 && Mi.baseLevel(-1, "weak", 1) === 1 && Mi.baseLevel(1, "elite") === -1 && Mi.baseLevel(4, "elite") === 3 && Mi.baseLevel(1, "weak") === 2 && Mi.baseLevel(-1, "weak") === 1 && Mi.baseLevel(5) === 5
    && adjustedLevel(-1, "elite") === 1 && adjustedLevel(1, "weak") === -1);
  const she = { they: "she", them: "her", their: "her", theirs: "hers", themself: "herself", plural: false };
  const healed = Me1.render({ "001": { k: "heal", a: "E1", r: 1, at: 1 } }, { rung: 3, forms: she }).remembers[0]?.text, crossed = Me1.render({ "001": { k: "miss", t: "E1", x: true, r: 1, at: 1 } }, { rung: 3, forms: she }).crossed[0]?.text;
  check("0.33.1 notebook: an enemy healing the keeper reads as healing her; a crossed-out line in her own forms", healed === "E1 healed her." && crossed === "She missed E1.");
  check("0.33.1 a creature set to nobody's side isn't told its old enemies are its allies", /on nobody's side now/.test(Sd1.changedForPacket({ changed: 2, side: "none" }).was) && /are its allies/.test(Sd1.changedForPacket({ changed: 2, side: "party" }).was));
  check("0.33.1 Point Out: allies the GM has hidden aren't counted for the pointer", Po1.pointResult({ pointed: { list: [{ how: "understood", square: [1, 1] }, { how: "roll", hidden: true, square: [2, 2] }] } }) === "pointed out: 1 of the 1 who had lost it now has a square for it");
  check("0.33.1 a band told its leader fell, in words with no hard it", Bd.leaderFell({ discipline: "loose", state: "yielded", falls: "runs" }).leader === "The band's leader has given up.");
}
/* ---- 0.39.11: the 2026-11-23 live test's bugs ---- */
{
  const { idlePlan, plainSquares } = await import("../../scripts/turn.mjs");
  check("0.39.11 idle plan: every step \"none\" is a do-nothing turn; a plan with any action, or none at all, isn't",
    idlePlan([{ do: "none" }]) && idlePlan([{ do: "none" }, { do: "none" }]) && !idlePlan([{ do: "none" }, { do: "strike" }]) && !idlePlan([]) && !idlePlan(null));
  check("0.39.11 plain squares: the card and History drop map squares and the word leading to them",
    plainSquares("They close to 18,17 beside E3 and hit E6 twice.") === "They close beside E3 and hit E6 twice."
    && plainSquares("Strides 5 ft south, to square 18, 17.") === "Strides 5 ft south."
    && plainSquares("arrived at 18, 17 (5 ft charged)") === "arrived (5 ft charged)"
    && plainSquares("Flees off the north edge of the map from where they stand (square 3, 0): you decide.") === "Flees off the north edge of the map from where they stand: you decide."
    && plainSquares("Seeks in a 15-foot burst from the corner [4, 5] (a secret Perception check).") === "Seeks in a 15-foot burst (a secret Perception check)."
    && plainSquares("17 vs AC 18: miss; damage 1d6+1 = 2 piercing, applied: Hero 20 → 18 HP") === "17 vs AC 18: miss; damage 1d6+1 = 2 piercing, applied: Hero 20 → 18 HP");
  check("0.39.11 review 4: numbers that aren't squares stay (\"by 4, 12\", \"1,200\")",
    plainSquares("beats AC 18 by 4, 12 damage") === "beats AC 18 by 4, 12 damage" && plainSquares("a cache of 1,200 sp") === "a cache of 1,200 sp" && plainSquares("in 1, 2 rounds") === "in 1, 2 rounds");
  const sp2 = checkPlan({ steps: [st({ item: "jaws", target: "E1" }), st({ item: "jaws", target: "E1" })] }, tctx), sp3 = checkPlan({ steps: [st({ item: "jaws", target: "E1" }), st({ item: "jaws", target: "E1" }), st({ item: "jaws", target: "E1" })] }, tctx);
  const spNone = checkPlan({ steps: [st({ item: "jaws", target: "E1" }), { do: "none" }] }, tctx), spDelay = checkPlan({ steps: [{ do: "delay", after: "E1" }] }, { ...tctx, fresh: true, order: { E1: "later" } });
  check("0.39.11 unused actions: a plan using 2 of 3 has 1 spare; using all 3, or saying so with a \"none\" or a Delay, has none",
    sp2.ok && sp2.spare === 1 && sp2.actions === 3 && sp3.ok && sp3.spare === 0 && spNone.ok && spNone.spare === 0 && spDelay.ok && spDelay.spare === 0);
  const un = cleanPlan({ steps: [{ do: "none" }], unused: "keeps still to stay hidden" }), un0 = cleanPlan({ steps: [{ do: "none" }] });
  check("0.39.11 a plan's \"unused\" is kept as short text, and left out when not given", un.ok && un.plan.unused === "keeps still to stay hidden" && un0.ok && !("unused" in un0.plan));
  const hp = promptText({});
  check("0.39.11 the prompt asks for every action or an \"unused\" reason, and for no squares in reason or why", /add "unused" to the plan/.test(hp) && /Never write squares or coordinates in "reason" or "why"/.test(hp) && /uses up no try/.test(hp));
}
{ /* 0.41.0, F-3: how a monster starts */
  check("sa-1 the four starts, in the Build window's order, the same in the brief", STARTS.join() === "alert,hidden,unaware,asleep" && STATES.join() === STARTS.join() && armedAt("alert") && armedAt("hidden") && !armedAt("unaware") && !armedAt("asleep"));
  check("sa-2 a start read from a monster placed by hand", deriveStart({ unconscious: true, hp: 5 }) === "asleep" && deriveStart({ unconscious: true, hp: 0 }) === "alert" && deriveStart({ unconscious: true, dying: true, hp: 0 }) === "alert" && deriveStart({ startHidden: true }) === "hidden" && deriveStart({}) === "alert");
  const ws = [{ id: "bow", ranged: true }, { id: "club", ranged: false }, { id: "axe", ranged: false, twoHands: true }];
  check("sa-3 the main weapon: a ranged row its bow, a melee row its first melee Strike, one placed by hand its first Strike of any kind", mainWeapon(ws, { role: "ranged", firstStrike: "club" }).id === "bow" && mainWeapon(ws, { role: "brute", firstStrike: "axe" }).id === "axe" && mainWeapon(ws, { role: "brute", firstStrike: "bow" }).id === "club" && mainWeapon(ws, { firstStrike: "bow" }).id === "bow" && mainWeapon([], { role: "brute" }) === null && mainWeapon([{ id: "club", ranged: false }], { role: "ranged" }).id === "club");
  const she = { they: "she", them: "her", their: "her", plural: false }, they = { they: "they", them: "them", their: "their", plural: true };
  const un = startWords("unaware", she), sl = startWords("asleep", they, { asleepNow: true }), wk = startWords("asleep", she, { woke: 2 });
  check("sa-4 the started line in the monster's own pronoun, and for a sleeper whether it woke", /^unaware: she was awake but not expecting a fight, and her weapons were put away/.test(un) && /Draw a weapon/.test(un) && /they were asleep/.test(sl) && /They are still asleep/.test(sl) && /She woke in round 2: she is probably still prone/.test(wk) && startWords("nonsense", she) === null && !/\{/.test(un + sl + wk));
  check("sa-5 the noise DC: the fight's noise, or the quiet foes' lowest Stealth DC, the lowest when both", noiseDC({ noisy: true, loudDC: 10, quietDCs: [17, 15] }).dc === 10 && noiseDC({ noisy: false, loudDC: 10, quietDCs: [17, 15] }).dc === 15 && noiseDC({ noisy: true, loudDC: 18, quietDCs: [17, 15] }).dc === 15 && noiseDC({ noisy: false, loudDC: 12, quietDCs: [] }).dc === 12 && noiseDC({ noisy: false, quietDCs: [null, 14] }).dc === 14);
  { const hp = promptText({}); check("sa-6 the prompt (version 37) explains the started line, a sleeper and waking one with an Interact, and the look weighs it (since 0.45.2, against its lines and what it holds)", /"started": how the fight found it/.test(hp) && /still asleep never gets a turn to plan/.test(hp) && /shake <label> awake/.test(hp) && /check every line of a monster that started unaware or asleep against it/.test(hp)); }
}
{ /* 0.41.0, F-5: one row per creature */
  const row = (o = {}) => ({ uuid: "Compendium.x.Actor.gob", name: "Goblin", count: 1, adjust: "", role: "brute", state: "alert", run: true, opus: false, anchor: "", band: "", mind: {}, own: {}, ...o });
  const m1 = mergeRows([row({ count: 2 }), row({ uuid: "Compendium.x.Actor.kob" }), row()], []);
  check("bu-9 identical rows of a creature become one, its count the sum; another creature between them stays", m1.creatures.length === 2 && m1.creatures[0].count === 3 && m1.creatures[1].uuid.endsWith("kob"));
  const m2 = mergeRows([row(), row({ state: "unaware" }), row({ adjust: "elite" }), row({ mind: { notes: { text: "guards the door", by: "gm" } } }), row({ own: { 1: { lines: {} } } }), row({ count: 30 })], []);
  check("bu-10 rows differing in start, strength or notes, a row with a monster's own profile, and a merge past 30 stay apart", m2.creatures.length === 6);
  const m3 = mergeRows([row(), row(), row({ uuid: "Compendium.x.Actor.kob" })], [{ key: "b1", leader: { row: 2, n: 0 }, second: null, plan: { jobs: [{ row: 2, n: 0, job: "x" }] } }]);
  check("bu-11 a merge moves a band's marks on the rows behind it; a row a band names stays apart", m3.creatures.length === 2 && m3.bands[0].leader.row === 1 && m3.bands[0].plan.jobs[0].row === 1 && mergeRows([row(), row()], [{ key: "b", leader: { row: 1, n: 0 }, plan: { jobs: [] } }]).creatures.length === 2);
  const sp = splitRow([row({ count: 3, mind: { notes: { text: "x", by: "gm" } } }), row({ uuid: "Compendium.x.Actor.kob" })], [{ key: "b", leader: { row: 1, n: 0 }, second: null, plan: { jobs: [] } }], 0);
  check("bu-12 splitting one off: a new row of one just below with the same notes, the band marks behind it moved down, a row of one doesn't split", sp.creatures.length === 3 && sp.creatures[0].count === 2 && sp.creatures[1].count === 1 && sp.creatures[1].mind.notes.text === "x" && sp.creatures[1].mind !== sp.creatures[0].mind && sp.bands[0].leader.row === 2 && splitRow([row()], [], 0).creatures.length === 1);
  const sp2 = splitRow([row({ count: 2 })], [{ key: "b", leader: { row: 0, n: 1 }, second: { row: 0, n: 0 }, plan: { jobs: [] } }], 0), back = mergeRows([...sp2.creatures, row({ uuid: "Compendium.x.Actor.kob" })], [], 2);
  check("bu-14 a split row stays apart when another row changes, merges back only when it is the row changed; a mark on the last monster moves with the split", sp2.bands[0].leader.row === 1 && sp2.bands[0].leader.n === 0 && sp2.bands[0].second.row === 0 && back.creatures.length === 3 && mergeRows(sp2.creatures, [], 1).creatures.length === 1 && mergeRows([row(), row({ uuid: "Compendium.x.Actor.kob" }), row()], [], 1).creatures.length === 3 && mergeRows([row(), row({ uuid: "Compendium.x.Actor.kob" }), row()], [], 2).creatures.length === 2);
}
{ /* 0.42.0, F-6: picking a room */
  /* two rooms: a wall down x = 10 with a closed door at y 9 to 10; a third, small room (2 x 2) cut off in the top right corner by walls with no door */
  const W = [{ ax: 10, ay: 0, bx: 10, by: 9, move: true, sight: 2, dir: 0 }, { ax: 10, ay: 9, bx: 10, by: 10, move: false, sight: 2, dir: 0, door: true }, { ax: 10, ay: 10, bx: 10, by: 20, move: true, sight: 2, dir: 0 },
    { ax: 18, ay: 0, bx: 18, by: 2, move: true, sight: 2, dir: 0 }, { ax: 18, ay: 2, bx: 20, by: 2, move: true, sight: 2, dir: 0 }];
  const m = buildModel({ cols: 20, rows: 20, walls: W, costs: new Array(400).fill(0), occupied: new Array(400).fill(false), entrySquares: [[2, 18]] });
  const rl = roomList(m), left = rl.find(r => r.party), right = rl.find(r => !r.party && r.size > MIN_ROOM);
  check("ro-1 rooms are bounded by walls and doors: the party's room, the room past the door; a 2 x 2 space with no door and no way in is none", rl.length === 2 && m.rooms.some(r => r.squares.length === 4) && left && right && left.size === 200 && right.size === 196 && left.doors === 1 && right.doors === 1 && right.near > 0 && right.seen === 0 && rl[0].n === 1 && rl[1].n === 2 && offersRooms(rl), JSON.stringify(rl.map(r => [r.n, r.size, r.doors, r.party, r.near, r.seen])));
  const openDoor = buildModel({ cols: 20, rows: 20, walls: W.map(w => w.door ? { ...w, sight: 0 } : w), costs: new Array(400).fill(0), occupied: new Array(400).fill(false), entrySquares: [[2, 18]] });
  check("ro-1 an open door still bounds a room", roomList(openDoor).length === 2 && roomList(openDoor).find(r => !r.party).seen > 0);
  const gob = k => ({ key: `c0-${k}`, group: 0, n: 1, role: "brute", state: "unaware", label: `G${k}` }), six = [0, 1, 2, 3, 4, 5].map(gob);
  const pick = suggestRoom(rl, six, "lair");
  check("ro-2 the builder's own pick: not the party's room, with its reason in a line", pick && pick.n === right.n && /^About \d+ ft of walking from where the party comes in, out of the party's first view, room for all 6\.$/.test(pick.why), pick && pick.why);
  check("ro-2 no pick on a map with one room", suggestRoom(roomList(blank()), six) === null && !offersRooms(roomList(blank())));
  const lay = layout(m, six, { seed: 4, mood: "lair", room: right.id });
  check("ro-3 every creature inside the chosen room", lay.placed.length === 6 && lay.placed.every(p => m.roomOf[m.idx(p.i, p.j)] === right.id) && !lay.warnings.some(w => /outside the chosen room/.test(w)), JSON.stringify(lay.placed.map(p => [p.i, p.j])));
  const small = buildModel({ cols: 20, rows: 20, walls: W, costs: new Array(400).fill(0), occupied: m.roomOf.map(r => r === right.id), entrySquares: [[2, 18]] });
  for (const k of m.rooms[right.id].squares.filter(k => Number.isFinite(m.approach[k]) && m.approach[k] >= 15).slice(0, 3)) small.occupied[k] = false;
  const lay2 = layout(small, six, { seed: 4, mood: "lair", room: right.id }), inside = lay2.placed.filter(p => small.roomOf[small.idx(p.i, p.j)] === right.id).length;
  check("ro-3 a room too full: as many inside as fit, the rest outside it with a warning", lay2.placed.length === 6 && inside === 3 && lay2.warnings.filter(w => /placed outside the chosen room, which had no free space left/.test(w)).length === 3, `${inside} inside; ${lay2.warnings.join(" | ")}`);
  const locked = buildModel({ cols: 20, rows: 20, walls: W.map(w => w.door ? { ...w, move: true } : w), costs: new Array(400).fill(0), occupied: new Array(400).fill(false), entrySquares: [[2, 18]] }), lr = roomList(locked).find(r => r.size === 196);
  const lay3 = layout(locked, six, { seed: 2, mood: "lair", room: lr.id });
  check("ro-3 a room behind a locked door, which nobody walks into: they still start in it (review 1)", lr.near === null && lay3.placed.length === 6 && lay3.placed.every(p => locked.roomOf[locked.idx(p.i, p.j)] === lr.id) && !lay3.warnings.length, lay3.warnings.join(" | "));
  { const sq = l => l.placed.map(p => `${p.i},${p.j}`).sort().join(" "), seeds = [1, 2, 3, 5, 8].map(seed => sq(layout(locked, six, { seed, mood: "lair", room: lr.id })));
    check("0.56.0 (EB-52): behind a locked door the seed still changes the layout (no -Infinity scores, the top row in reading order no more)", new Set(seeds).size > 1, seeds.join(" | ")); }
  const rr = roomRects(m.rooms[right.id].squares, 20), area = rr.reduce((a, [, , w, h]) => a + w * h, 0), cells = new Set(); for (const [i, j, w, h] of rr) for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) cells.add((j + b) * 20 + i + a);
  check("ro-3 the room's outline as few rectangles that cover it exactly", area === right.size && cells.size === right.size && [...cells].every(k => m.roomOf[k] === right.id) && rr.length <= 3, `${rr.length} rectangles`);
  check("ro-5 Angel's answer: a room of the ask with its reason; a code fence read; an unknown room refused", cleanRoomAnswer('{"room": 2, "why": "The goblins sleep in the back room."}', rl).n === 2 && cleanRoomAnswer('```json\n{"room": 1, "why": "x"}\n```', rl).n === 1 && /There is no room 7: the rooms are 1, 2/.test(cleanRoomAnswer({ room: 7, why: "x" }, rl).error ?? "") && /An answer is/.test(cleanRoomAnswer("no json", rl).error ?? "") && cleanRoomAnswer({ room: 2 }, rl).why === "Angel gave no reason.");
  const ask = roomAsk(cleanBrief({ name: "Den", beat: "a goblin den", doing: "sleeping off a raid", mood: "lair", creatures: [{ uuid: "Compendium.x.Actor.gob", name: "Goblin", count: 6, state: "asleep" }] }), rl, pick, six);
  check("ro-5 the ask: the brief in short, each room's numbers and the builder's pick; no compendium id", ask.brief.creatures[0].starts === "asleep" && ask.brief.doing === "sleeping off a raid" && ask.rooms.length === 2 && ask.rooms[1].partyStartsHere === false && ask.builderPick.n === pick.n && !JSON.stringify(ask).includes("Compendium"));
  check("ro-5 the room prompt: the picture, the rules of a pick and the answer's JSON", /numbered in a circle|each room's number in a circle/.test(ROOM_PROMPT) && /Never the party's own room unless nothing else fits/.test(ROOM_PROMPT) && /\{"room": <its number>, "why":/.test(ROOM_PROMPT));
}

/* ---------- Ask Angel inside Foundry (0.43.0, F-7) ---------- */
{
  const html = "<h3>The ford</h3><p>Three <b>bandits</b> wait&nbsp;here.</p><ul><li>one asleep</li><li>one on watch</li></ul><p>A &amp; B<br>line two</p>";
  { const a = { seq: 1, at: 1000, launch: "L1" };   /* 0.55.0 (EB-41): an ask is good only for the launch it was written in */
    check("ask: live in its own launch, dead in the next however its time reads, dead with no launch, dead once answered or old", Ak.askLive(a, 61000, "L1") && !Ak.askLive(a, 61000, "L2") && !Ak.askLive({ seq: 1, at: 1000 }, 2000, "L1") && !Ak.askLive({ ...a, answer: {} }, 2000, "L1") && !Ak.askLive(a, 1000 + 600000, "L1") && !Ak.askLive(a, 500, "L1") && Ak.askLive(a, 200000, "L1", 300) && !Ak.askLive(a, 400000, "L1", 300)); }
  const t = Ak.plainText(html);
  check("ak-1 journal HTML as plain text: headings, lists, line breaks and entities", t === "The ford\nThree bandits wait here.\n- one asleep\n- one on watch\nA & B\nline two", JSON.stringify(t));
  check("ak-1 a long note is cut and says so", /… \(cut\)$/.test(Ak.plainText("x".repeat(9000))) && Ak.plainText("x".repeat(9000)).length < 6100);
  const msgs = Ak.cleanMessages([{ who: "gm", text: " hi " }, { who: "x", text: "no" }, { who: "angel", text: "ok", model: "claude-sonnet-5-5", cost: 0.012345 }, { who: "gm", text: "" }, ...Array.from({ length: 30 }, (_, i) => ({ who: "gm", text: `m${i}` }))]);
  check("ak-2 the conversation kept: the GM's and Angel's words only, trimmed, the newest 20, Angel's model and cost", msgs.length === 20 && msgs[19].text === "m29" && Ak.cleanMessages([{ who: "angel", text: "ok", model: "m", cost: 0.012345 }])[0].cost === 0.0123 && Ak.cleanMessages([{ who: "gm", text: " hi ", cost: 1 }])[0].cost === undefined);
  const brief = cleanBrief({ name: "Road", mood: "patrol", creatures: [{ uuid: "Compendium.pf2e.x.Actor.a", name: "Wolf", count: 3, mind: { notes: { text: "circle the weakest", by: "gm" } } }] });
  const txt = Ak.askText({ scene: "Map A", map: { cols: 40 }, party: { level: 3, size: 4 }, brief, notes: [{ name: "Ford notes", text: "Bandits here." }, { name: "Last build", text: "x", made: true }], messages: [{ who: "gm", text: "a random fight" }, { who: "angel", text: "done" }, { who: "gm", text: "harder" }] });
  check("ak-3 the ask's text: the map, party and brief as JSON, the map's notes (the module's own marked), the conversation with the GM's latest last", /"brief":\{"name":"Road"/.test(txt) && /"notes":"circle the weakest"/.test(txt) && /## Ford notes\nBandits here\./.test(txt) && /## Last build \(written by the module's last build here\)/.test(txt) && /The GM: a random fight\nYou \(Angel\): done\nThe GM now: harder/.test(txt) && /Answer with the JSON alone\.$/.test(txt));
  check("ak-3 with no notes the text says so", /\(none on this map\)/.test(Ak.askText({ messages: [{ who: "gm", text: "x" }] })));
  const ok = Ak.cleanAskAnswer('```json\n{"reply": "Three wolves.", "brief": {"creatures": [{"uuid": "u"}]}}\n```');
  check("ak-4 Angel's answer: a code fence read, the reply and brief kept", ok.reply === "Three wolves." && ok.brief.creatures.length === 1);
  check("ak-4 a question answered without a brief", Ak.cleanAskAnswer({ reply: "Level 3.", brief: null }).brief === null);
  check("ak-4 refused in words: no JSON, no reply, a brief without creatures", /JSON/.test(Ak.cleanAskAnswer("sure!").error) && /no reply/.test(Ak.cleanAskAnswer({ brief: null }).error) && /creatures/.test(Ak.cleanAskAnswer({ reply: "x", brief: {} }).error) && /object/.test(Ak.cleanAskAnswer({ reply: "x", brief: [] }).error));
  check("ak-5 the prompt: never places, notes first, Notion when offered, find_creatures uuids, the answer's JSON", /You never place anything/.test(Ak.ASK_PROMPT) && /Read the notes first/.test(Ak.ASK_PROMPT) && /notion_search and notion_page/.test(Ak.ASK_PROMPT) && /every creature you use must come from it: copy its uuid/.test(Ak.ASK_PROMPT) && /\{"reply":/.test(Ak.ASK_PROMPT) && /"unaware"/.test(Ak.ASK_PROMPT));
  check("ak-5 the tools: five reads, each with a schema; no write tool", Ak.ASK_TOOL_NAMES.join() === "find_creatures,find_items,check_threat,search_journals,read_journal" && Ak.ASK_TOOLS.every(t => t.input_schema?.type === "object" && t.description));
  check("ak-6 the wait words: nothing before the wait, then what answers need; the cost in cents", Ak.waitWords(30) === null && /0\.4\.4 or later/.test(Ak.waitWords(200)) && Ak.costWords(0.004) === "under 1¢" && Ak.costWords(0.123) === "12¢" && Ak.costWords(null) === "");
}

/* ---------- flanking (0.44.0, F-10) ---------- */
{
  const Fk = await import("../../scripts/flank.mjs");
  const C = (label, x, y, o = {}) => ({ label, square: [x, y], size: 1, reach: 5, able: true, ...o });
  check("fk-1 by mind: Mindless is told nothing; a pack, a trained or drilled band, a cunning or trained mind seek; a simple or lone creature only guards; only the trained guess",
    Fk.flankUse("mindless", "pack") === null && Fk.flankUse("animal", "pack").seeks && !Fk.flankUse("animal", "pack").guesses && !Fk.flankUse("animal", "none").seeks && !Fk.flankUse("simple", "loose").seeks && Fk.flankUse("simple", "trained").seeks && Fk.flankUse("simple", "trained").guesses
    && Fk.flankUse("cunning", "loose").seeks && !Fk.flankUse("cunning", "loose").guesses && Fk.flankUse("tactician", "none").guesses && Fk.flankUse(null, null).seeks && !Fk.flankUse(null, null).guesses);
  const foe = C("E1", 5, 5);
  check("fk-2 opposite sides: across, up and down, corner to corner; not from a side and a corner next to it; not side by side",
    Fk.oppositeSides(C("a", 4, 5), C("b", 6, 5), foe) && Fk.oppositeSides(C("a", 5, 4), C("b", 5, 6), foe) && Fk.oppositeSides(C("a", 4, 4), C("b", 6, 6), foe) && Fk.oppositeSides(C("a", 6, 4), C("b", 4, 6), foe)
    && !Fk.oppositeSides(C("a", 4, 4), C("b", 6, 5), foe) && !Fk.oppositeSides(C("a", 4, 5), C("b", 5, 4), foe) && !Fk.oppositeSides(C("a", 4, 4), C("b", 5, 4), foe));
  const big = C("E2", 5, 5, { size: 2 });
  check("fk-2 a Large foe: flanked across its whole width, by a Large and a Medium creature, and with reach from two squares off",
    Fk.oppositeSides(C("a", 4, 5), C("b", 7, 6), big) && Fk.oppositeSides(C("a", 3, 5, { size: 2 }), C("b", 7, 5), big) && !Fk.oppositeSides(C("a", 4, 5), C("b", 5, 7), big)
    && Fk.oppositeSides(C("a", 3, 5), C("b", 7, 5), foe) && Fk.reaches(C("a", 3, 5, { reach: 10 }), foe) && !Fk.reaches(C("a", 3, 5), foe) && Fk.reaches(C("a", 3, 3, { reach: 10 }), foe) && !Fk.reaches(C("a", 4, 5, { able: false }), foe) && !Fk.reaches(C("a", 4, 5, { reach: 0 }), foe));
  const me = C("M1", 5, 5, { flankable: true, speed: 25, actions: 3, canMove: true, canStep: true });
  check("fk-3 flanked now: two foes on opposite sides, both in reach and able; not when one is down, out of reach, or it can't be flanked",
    Fk.flankedAt(me, [5, 5], [C("E1", 4, 5), C("E2", 6, 5)]).join() === "E1,E2" && !Fk.flankedAt(me, [5, 5], [C("E1", 4, 5), C("E2", 6, 5, { able: false })]).length && !Fk.flankedAt(me, [5, 5], [C("E1", 4, 5), C("E2", 7, 5)]).length
    && Fk.flankedAt(me, [5, 5], [C("E1", 4, 5), C("E2", 7, 5, { reach: 10 })]).length === 2 && !Fk.flankedAt({ ...me, flankable: false }, [5, 5], [C("E1", 4, 5), C("E2", 6, 5)]).length && !Fk.flankedAt(me, [5, 5], [C("E1", 4, 5), C("E2", 5, 4)]).length);
  check("fk-4 its back: open when a second foe could stand opposite the first, covered when a wall or an ally holds that square, nothing when no foe reaches it",
    Fk.backAt(me, [5, 5], [C("E1", 4, 5)], () => true) === "open" && Fk.backAt(me, [5, 5], [C("E1", 4, 5)], (i, j) => !(i === 6 && j === 5)) === "covered" && Fk.backAt(me, [5, 5], [C("E1", 8, 5)], () => true) === null && Fk.backAt({ ...me, flankable: false }, [5, 5], [C("E1", 4, 5)], () => true) === "covered");
  const route = [[5, 5], [6, 5], [7, 5], [8, 5]];
  check("fk-5 who may strike on the way: a foe whose reach covers a square it leaves, sure only once seen, a guess only for a mind that may guess and a foe that looks the part; the last square doesn't count",
    Fk.provokedBy(me, route, [C("E1", 5, 4, { seenReact: true }), C("E2", 6, 6, { looksMartial: true }), C("E3", 6, 4), C("E4", 9, 5, { seenReact: true })]).sure.join() === "E1" && !Fk.provokedBy(me, route, [C("E2", 6, 6, { looksMartial: true })]).maybe.length
    && Fk.provokedBy(me, route, [C("E2", 6, 6, { looksMartial: true }), C("E3", 6, 4)], { guesses: true }).maybe.join() === "E2" && !Fk.provokedBy(me, route, [C("E5", 6, 6, { seenReact: true, able: false })]).sure.length);
  /* a small open floor, 12 by 12, with a wall of blocked squares at x = 9, and the route finder the fight uses */
  const mk = (creatures, blocked = (i, j) => i === 9) => { const who = new Map(creatures.map(c => [`${c.square[0]},${c.square[1]}`, c.side]));
    const w = { cols: 12, rows: 12, terrain: () => 0, blocked, creature: (i, j) => who.get(`${i},${j}`) ?? null, wall: () => false };
    return { route: (from, to) => findRoute({ from, to, size: 1, budget: 50 }, w), step: (from, to) => findStep({ from, to, size: 1 }, w), free: (i, j) => i >= 0 && j >= 0 && i < 12 && j < 12 && !blocked(i, j) && !who.get(`${i},${j}`) }; };
  const wolf = C("M1", 2, 5, { flankable: true, speed: 25, actions: 3, canMove: true, canStep: true }), mate = C("M2", 4, 5), prey = C("E1", 5, 5, { seen: true });
  const v1 = Fk.flankView({ me: wolf, allies: [mate], foes: [prey], use: Fk.flankUse("animal", "pack"), world: mk([{ ...mate, side: "ally" }, { ...prey, side: "enemy" }]) });
  check("fk-6 a packmate beside the prey: the square opposite is found, a Stride away, with its cost, and nothing is flanked yet", v1.open === 1 && v1.block.habit === "seeks" && v1.block.squares.length === 1 && v1.block.squares[0].to.join() === "6,5" && v1.block.squares[0].foe === "E1" && v1.block.squares[0].with === "M2" && v1.block.squares[0].by === "stride" && v1.block.squares[0].feet === 25 && !v1.block.flankedBy && !v1.block.flanking, JSON.stringify(v1));
  const guard = C("E2", 7, 5, { seen: true, seenReact: true }), v2 = Fk.flankView({ me: wolf, allies: [mate], foes: [prey, guard], use: Fk.flankUse("cunning", "loose"), world: mk([{ ...mate, side: "ally" }, { ...prey, side: "enemy" }, { ...guard, side: "enemy" }]) });
  check("fk-6 the danger of that square: a second foe reaches it and it would be flanked there itself; the square to flank the second foe has no ally in place, so it isn't listed", v2.block.squares[0].to.join() === "6,5" && v2.block.squares[0].reach.join() === "E2" && v2.block.squares[0].flanked === true && v2.block.squares.every(s => s.foe === "E1"), JSON.stringify(v2.block));
  const v3 = Fk.flankView({ me: { ...wolf, square: [6, 5] }, allies: [mate], foes: [prey], use: Fk.flankUse("animal", "pack"), world: mk([{ ...mate, side: "ally" }, { ...prey, side: "enemy" }]) });
  check("fk-6 already flanking: said as such, and no square listed for that foe", v3.block.flanking[0].foe === "E1" && v3.block.flanking[0].with === "M2" && !v3.block.squares && v3.open === 0);
  const far = Fk.flankView({ me: { ...wolf, square: [0, 0], speed: 10 }, allies: [mate], foes: [prey], use: Fk.flankUse("animal", "pack"), world: mk([{ ...mate, side: "ally" }, { ...prey, side: "enemy" }]) });
  check("fk-6 a flank it can't reach in two Strides isn't listed; one two Strides away is, and says so", far.block === null && far.open === 0 && Fk.flankView({ me: { ...wolf, square: [0, 5], speed: 20 }, allies: [mate], foes: [prey], use: Fk.flankUse("animal", "pack"), world: mk([{ ...mate, side: "ally" }, { ...prey, side: "enemy" }]) }).block.squares[0].by === "two strides");
  const simple = Fk.flankView({ me: wolf, allies: [mate], foes: [prey], use: Fk.flankUse("simple", "loose"), world: mk([{ ...mate, side: "ally" }, { ...prey, side: "enemy" }]) }), none = Fk.flankView({ me: wolf, allies: [mate], foes: [prey], use: null, world: mk([{ ...mate, side: "ally" }, { ...prey, side: "enemy" }]) });
  check("fk-7 a mind that doesn't seek is sent no squares, a Mindless one nothing at all, and both still count the open flank for the card", simple.block === null && simple.open === 1 && none.block === null && none.open === 1);
  /* flanked itself: E1 west and E2 east of it, a wall two squares further east */
  const w1 = C("E1", 6, 5, { seen: true }), w2 = C("E2", 8, 5, { seen: true }), hemmed = { ...wolf, square: [7, 5] }, v4 = Fk.flankView({ me: hemmed, allies: [], foes: [w1, w2], use: Fk.flankUse("simple", "loose"), world: mk([{ ...w1, side: "enemy" }, { ...w2, side: "enemy" }]) });
  check("fk-8 flanked now: who by, and three ways out, two Steps first and then a Stride clear of everyone, none of them flanked, even for a mind that only guards", v4.block.habit === "guards" && v4.block.flankedBy.join() === "E1,E2" && v4.block.out.length === 3 && v4.block.out.map(o => o.by).join() === "step,step,stride" && v4.block.out.every(o => !o.flanked) && !v4.block.out[2].reach && !v4.block.squares, JSON.stringify(v4.block));
  const pinned = Fk.flankView({ me: { ...hemmed, canMove: false }, allies: [], foes: [w1, w2], use: Fk.flankUse("cunning", "loose"), world: mk([]) });
  check("fk-8 one that can't move is told it is flanked and given no way out", pinned.block.flankedBy.length === 2 && !pinned.block.out);
  check("fk-9 the block holds labels, squares and fixed words only", (() => { const ok = new Set(["habit", "flankedBy", "flanking", "squares", "out", "to", "foe", "with", "by", "feet", "reach", "flanked", "provokes", "mayProvoke", "back", "allyNear"]); const walk = v => Array.isArray(v) ? v.every(walk) : v && typeof v === "object" ? Object.entries(v).every(([k, x]) => ok.has(k) && walk(x)) : typeof v === "number" || v === true || /^(E|M)\d+$|^(seeks|guards|step|stride|two strides|covered)$/.test(v); return walk(v2.block) && walk(v4.block) && walk(v3.block); })());
  check("fk-10 the card's line: nothing when no flank was open, when it took one or flanks already; the thinker's reason, or that none was given; a mind that doesn't seek; a Mindless creature",
    Fk.flankNote({ use: Fk.flankUse("cunning", "loose"), open: 0 }) === null && Fk.flankNote({ use: Fk.flankUse("cunning", "loose"), open: 1, block: v1.block, steps: [{ do: "stride", to: [6, 5] }, { do: "strike" }] }) === null && Fk.flankNote({ use: Fk.flankUse("cunning", "loose"), open: 1, block: v3.block, steps: [] }) === null
    && Fk.flankNote({ use: Fk.flankUse("cunning", "loose"), open: 1, block: v1.block, steps: [{ do: "strike" }], noFlank: "E2 would strike it on the way" }) === "A flank was open and not taken: E2 would strike it on the way." && /Angel gave no reason/.test(Fk.flankNote({ use: Fk.flankUse("cunning", "loose"), open: 1, block: v1.block, steps: [] }))
    && /doesn't look for flanks \(Mind Simple, Discipline Loose\)/.test(Fk.flankNote({ use: Fk.flankUse("simple", "loose"), open: 2, mind: "Simple", discipline: "Loose" })) && !/\bit\b/.test(Fk.flankNote({ use: Fk.flankUse("simple", "loose"), open: 2 })) && Fk.flankNote({ use: Fk.flankUse("cunning", "loose"), open: 1, block: v1.block, steps: [{ do: "stride", to: [6, 5] }, { do: "stride", to: [1, 1] }] }) !== null && /Mindless creature never/.test(Fk.flankNote({ use: null, open: 1 })));
  const pkF = packetOf({ you: {}, flank: v1.block });
  check("fk-13 the card's line: none for a creature that holds a flank already, sought or not (live test); the thinker's own full stop isn't doubled; the prompt's first paragraph names schema 12 and flank",
    Fk.flankNote({ use: Fk.flankUse("simple", "loose"), open: 2, has: 1, mind: "Simple", discipline: "Loose" }) === null && Fk.flankNote({ use: null, open: 2, has: 1 }) === null && /Mindless/.test(Fk.flankNote({ use: null, open: 2, has: 0 }))
    && Fk.flankNote({ use: Fk.flankUse("cunning", "loose"), open: 1, block: { habit: "seeks" }, steps: [{ do: "strike" }], noFlank: "It would cost its attack. " }) === "A flank was open and not taken: It would cost its attack."
    && /a packet \(schema 19\)/.test(hello(1).prompt) && /"flank", when there is one/.test(hello(1).prompt));
  check("fk-11 the packet (schema 12) carries flank after what it perceives and remembers, and not at all when there is none; a plan keeps its noFlank", pkF.schema === 19 && Object.keys(pkF).join() === "schema,you,allies,perceived,memory,flank,ground,round,note,done" && !("flank" in packetOf({ you: {} })) && cleanPlan({ steps: [{ do: "none" }], noFlank: " too many of them " }).plan.noFlank === "too many of them" && !("noFlank" in cleanPlan({ steps: [{ do: "none" }] }).plan));
  const hf = hello(1); check("fk-12 the hello (prompt version 38) explains flanking, its danger fields, that an unseen reaction is never known, and noFlank", hf.promptVersion === 49 && /two creatures flank a foe/.test(hf.prompt) && /"mayProvoke"/.test(hf.prompt) && /never knows a foe's reaction before it has seen it used/.test(hf.prompt) && /add "noFlank" to the plan/.test(hf.prompt) && /"flankedBy"/.test(hf.prompt));
}
/* ---------- party minds learned from play (0.45.0, F-9) ---------- */
{ const Pm = await import(pathToFileURL(path.join(HERE, "../../scripts/party.mjs")).href), Mi = await import(pathToFileURL(path.join(HERE, "../../scripts/minds.mjs")).href);
  /* pm-1 the page: its lines, whose words, seen counts, the key from the actor */
  const e0 = Pm.cleanPartyEntry({ actorId: "abc123", name: "Odile Fenn", kind: "player", what: "Kineticist", lines: { role: "Hits groups from range", goesFor: { text: "whatever is bunched up", by: "angel", seen: 4 }, junk: "x", notes: { text: "", by: "gm" } } });
  check("pm-1 a party page: key from the actor, known lines only, Angel's with a seen count, hers without", e0.key === "party:abc123" && e0.type === "party" && Object.keys(e0.lines).join() === "role,goesFor" && e0.lines.role.by === "gm" && !e0.lines.role.seen && e0.lines.goesFor.seen === 4 && e0.lines.goesFor.by === "angel");
  check("pm-1 a page with no actor or no name is nothing; minds.mjs cleanEntry hands a party page to party.mjs", Pm.cleanPartyEntry({ name: "x" }) === null && Pm.cleanPartyEntry({ actorId: "a" }) === null && Mi.cleanEntry({ type: "party", actorId: "abc123", name: "Odile" }).key === "party:abc123");
  check("pm-1 caps: 240 a line, 600 for Notes, cut at a word", Pm.cleanPartyLine("role", "word ".repeat(100)).text.length <= 240 && Pm.cleanPartyLine("notes", "word ".repeat(200)).text.length <= 600 && !/wor$/.test(Pm.cleanPartyLine("role", "word ".repeat(100)).text));
  /* pm-2 whose words: Angel never replaces hers unless force */
  const ap = Pm.applyPartyLines(e0.lines, { role: "front line", goesFor: "the caster" }, { by: "angel" });
  check("pm-2 Angel's write leaves her line and names it skipped, writes over Angel's own", ap.skipped.join() === "role" && ap.lines.role.text === "Hits groups from range" && ap.lines.goesFor.text === "the caster" && ap.lines.goesFor.by === "angel");
  check("pm-2 with force, or written by her, it is replaced; null takes a line away", Pm.applyPartyLines(e0.lines, { role: "front line" }, { by: "angel", force: true }).lines.role.text === "front line" && Pm.applyPartyLines(e0.lines, { role: null }, { by: "gm" }).lines.role === undefined);
  /* pm-3 suggestions: added, one per line waiting, the same as the line or as one she kept out is dropped; the fights and session counted */
  const s1 = Pm.addSuggestions(e0, { session: "2026-12-01", fights: ["c1", "c2"], suggestions: [{ line: "spends", text: "Uses Overflow impulses early", why: "opened with one in both fights", seen: 2 }, { line: "role", text: "Hits groups from range" }, { line: "bogus", text: "x" }, { line: "risks", text: "Cautious" }] }, { now: 5 });
  check("pm-3 suggestions: new ones wait, the same as the line is dropped, a line that isn't one is dropped", s1.added.length === 2 && s1.dropped.length === 2 && s1.entry.suggestions.map(x => x.line).join() === "spends,risks" && s1.entry.suggestions[0].seen === 2 && s1.entry.suggestions[0].session === "2026-12-01");
  check("pm-3 the fights and the session are counted on the page", s1.entry.fights.join() === "c1,c2" && s1.entry.sessions.join() === "2026-12-01" && Pm.addSuggestions(s1.entry, { session: "2026-12-01", fights: ["c2", "c3"] }).entry.fights.join() === "c1,c2,c3");
  const s2 = Pm.addSuggestions(s1.entry, { suggestions: [{ line: "risks", text: "Steady" }] }, { now: 6 });
  check("pm-3 a newer suggestion for a line takes the waiting one's place", s2.entry.suggestions.filter(x => x.line === "risks").length === 1 && s2.entry.suggestions.find(x => x.line === "risks").text === "Steady");
  /* pm-4 her answers */
  const sid = s2.entry.suggestions.find(x => x.line === "spends").id, acc = Pm.answerSuggestion(s2.entry, sid, "accept", { now: 9 });
  check("pm-4 Accept writes the line as Angel's with its seen count and takes the suggestion away", acc.entry.lines.spends.text === "Uses Overflow impulses early" && acc.entry.lines.spends.by === "angel" && acc.entry.lines.spends.seen === 2 && !acc.entry.suggestions.some(x => x.id === sid));
  const rid = acc.entry.suggestions.find(x => x.line === "risks").id, kept = Pm.answerSuggestion(acc.entry, rid, "keep", { now: 10 });
  check("pm-4 Keep mine leaves the line and remembers the words, so the same suggestion isn't made again", !kept.entry.lines.risks && kept.entry.declined.some(d => d.text === "Steady") && Pm.addSuggestions(kept.entry, { suggestions: [{ line: "risks", text: "steady" }] }).dropped.length === 1);
  check("pm-4 an answer to a suggestion that isn't waiting is nothing", Pm.answerSuggestion(kept.entry, "nope", "accept") === null && Pm.answerSuggestion(kept.entry, rid, "maybe") === null);
  /* pm-5 tags */
  check("pm-5 tags: yours, Angel seen in N (orange at one), drafted", Pm.lineTag({ by: "gm" }).words === "yours" && Pm.lineTag({ by: "angel", seen: 1 }).tone === "few" && Pm.lineTag({ by: "angel", seen: 5 }).words === "Angel · seen in 5 fights" && Pm.lineTag({ by: "angel" }).words === "Angel · drafted");
  /* pm-6 the packet: labels for perceived names, a line naming someone unseen held back whole, seen counts, the profile marker */
  const ppl = [{ names: ["Corwin Vash", "Corwin"], label: "A2" }, { names: ["Pell"], label: null }];
  const pk = Pm.partyForPacket({ lines: { role: { text: "Front line", by: "gm" }, looksAfter: { text: "Corwin, the healer", by: "angel", seen: 3 }, goesFor: { text: "whoever hits Pell", by: "gm" } } }, ppl, "she/her/her");
  check("pm-6 the packet: profile party, pronoun, a name turned to its label, seen count after, a line naming someone unseen held", pk.mind.profile === "party" && pk.mind.pronoun === "she/her/her" && pk.mind.role === "Front line" && pk.mind.looksAfter === "A2, the healer (seen in 3 fights)" && !("goesFor" in pk.mind) && pk.held[0].key === "goesFor" && pk.held[0].unknown.includes("Pell"));
  check("pm-6 nothing written is no mind", Pm.partyForPacket({ lines: {} }, []).mind === null && Pm.partyForPacket(null).mind === null);
  check("pm-6 the order is fixed", Object.keys(Pm.partyForPacket({ lines: { notes: "n", role: "r", risks: "k" } }, []).mind).join() === "profile,role,risks,notes");
  /* pm-7 seeding from a token's old lines, relink candidates */
  check("pm-7 a token's old lines carry over where they mean the same, keeping whose they were", (() => { const x = Pm.seedFromToken({ goesFor: { text: "the wounded", by: "gm" }, fightsBy: { text: "hit and run", by: "angel" }, mind: { pick: "cunning", text: "" }, givesUp: { text: "never", by: "gm" }, notes: { blank: true } }); return Object.keys(x).join() === "goesFor,fightsBy" && x.goesFor.by === "gm" && x.fightsBy.by === "angel"; })());
  check("pm-7 relink offers the actors with its name, not its own", Pm.relinkCandidates({ actorId: "a", name: "Odile Fenn" }, [{ id: "a", name: "Odile Fenn" }, { id: "b", name: "odile fenn" }, { id: "c", name: "Odile" }]).map(x => x.id).join() === "b");
  /* pm-8 the record: cards, joined damage, distances, spending, standing, words */
  check("pm-8 a card: Strike, spell with its rank, item, generic action; saves, flat checks, damage taken and initiative aren't kept", Pm.cardAct({ kind: "attack-roll", item: "Longsword", targets: ["Goblin Warrior 2"], outcome: "success" }).k === "strike" && Pm.cardAct({ kind: "spell-cast", originType: "spell", item: "Earth's Bile", rank: 1 }).rank === 1 && Pm.cardAct({ originType: "consumable", item: "Healing Potion" }).k === "item" && Pm.cardAct({ title: "Raise a Shield" }).w === "Raise a Shield" && ["saving-throw", "flat-check", "damage-taken", "initiative"].every(k => Pm.cardAct({ kind: k, item: "x" }) === null) && Pm.cardAct({}) === null);
  const joined = Pm.joinActs([Pm.cardAct({ kind: "attack-roll", item: "Longsword", outcome: "success", targets: ["Gob"] }), Pm.cardAct({ kind: "damage-roll", item: "Longsword", damage: 12 }), Pm.cardAct({ kind: "damage-roll", item: "Longsword", damage: 7 })]);
  check("pm-8 a damage roll joins its Strike; a second one stands alone", joined.length === 2 && joined[0].d === 12 && joined[1].k === "damage");
  check("pm-8 feet: adjacent 5, one square between 10, two diagonals 15, overlapping 0, a Large creature by its edge", Pm.feetBetween({ x: 0, y: 0, w: 1, h: 1 }, { x: 1, y: 0, w: 1, h: 1 }) === 5 && Pm.feetBetween({ x: 0, y: 0, w: 1, h: 1 }, { x: 2, y: 0, w: 1, h: 1 }) === 10 && Pm.feetBetween({ x: 0, y: 0, w: 1, h: 1 }, { x: 2, y: 2, w: 1, h: 1 }) === 15 && Pm.feetBetween({ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 }) === 0 && Pm.feetBetween({ x: 0, y: 0, w: 1, h: 1 }, { x: 2, y: 0, w: 2, h: 2 }) === 10);
  check("pm-8 moved: 5 squares straight 25 ft, 3 diagonal 20 ft", Pm.feetMoved({ x: 0, y: 0 }, { x: 5, y: 0 }) === 25 && Pm.feetMoved({ x: 0, y: 0 }, { x: 3, y: 3 }) === 20);
  check("pm-8 spent: slots, focus, hero points and items used, nothing for a gain", JSON.stringify(Pm.spentBetween({ slots: 5, focus: 2, hero: 1, items: { "Healing Potion": 2, Bomb: 1 } }, { slots: 4, focus: 1, hero: 1, items: { "Healing Potion": 1, Bomb: 3 } })) === JSON.stringify({ slots: 1, focus: 1, items: ["Healing Potion"] }));
  check("pm-8 standing: allies within 10 ft, foes close with their feet, the nearest foe; the down left out", JSON.stringify(Pm.standing({ x: 0, y: 0, w: 1, h: 1 }, [{ name: "Corwin", rect: { x: 1, y: 0, w: 1, h: 1 }, side: "ally" }, { name: "Gob", rect: { x: 3, y: 0, w: 1, h: 1 }, side: "foe" }, { name: "Dead", rect: { x: 1, y: 1, w: 1, h: 1 }, side: "foe", down: true }])) === JSON.stringify({ allies: ["Corwin"], nearestFoe: 15 }));
  const t1 = Pm.cleanTurn({ at: 1, round: 2, actorId: "abc123", name: "Pell", moved: 25, hp: [40, 32], acts: joined, spent: { focus: 1 }, end: { allies: ["Corwin"], foes: ["Gob (5 ft)"], nearestFoe: 5 } });
  check("pm-8 a turn in words", Pm.turnWords(t1) === "Round 2: moved 25 ft; Strike (Longsword) on Gob: success, 12 damage; Longsword: 7 damage; spent 1 focus point; ended next to Corwin; foes close: Gob (5 ft).");
  check("pm-8 an off-turn record with nothing in it is nothing; one with a reaction reads as on another's turn", Pm.cleanTurn({ actorId: "a", own: false, acts: [] }) === null && /^On another's turn in round 3/.test(Pm.turnWords(Pm.cleanTurn({ actorId: "a", round: 3, own: false, acts: [{ k: "action", w: "Shield Block" }] }))));
  /* pm-9 by member, Angel-played fights left out of learning, fresh fights */
  const rec = Pm.recordByMember([t1, { ...t1, round: 3, angel: true }, { actorId: "zz", name: "Odile", round: 2, acts: [] }]);
  check("pm-9 the record by member; a character Angel played on any turn is marked", rec.abc123.angel === true && rec.abc123.turns.length === 2 && rec.zz.angel === false);
  const fights = [{ combatId: "c1", members: rec }, { combatId: "c2", members: { zz: rec.zz } }, { combatId: "c3", members: { zz: rec.zz } }];
  check("pm-9 fresh fights: not yet learned, not Angel's, with turns", Pm.freshFights({ actorId: "abc123", fights: [] }, fights).length === 0 && Pm.freshFights({ actorId: "zz", fights: ["c2"] }, fights).map(f => f.combatId).join() === "c1,c3");
  check("pm-9 the saved page's section names a character Angel played and lists the turns", /Angel played this character in this fight/.test(Pm.partyRecordHTML({ members: rec })) && /Round 2: moved 25 ft/.test(Pm.partyRecordHTML({ members: rec })) && Pm.partyRecordHTML({ members: {} }) === "");
  /* pm-10 the library file: a party page exports and imports like any entry */
  const file = Mi.exportData([e0], 1), plan = Mi.importPlan([], file), same = Mi.importPlan([e0], file), diff = Mi.importPlan([{ ...e0, lines: { role: "other" } }], file);
  check("pm-10 a party page goes into the library file and imports: new, the same, different here", file.entries[0].type === "party" && plan.rows[0].status === "new" && same.rows[0].status === "match" && diff.rows[0].status === "collision");
  /* the 0.45.0 review's fixes (pure parts) */
  check("pm-8 review 2: a spell's damage roll is its damage, not a second casting", Pm.cardAct({ kind: "damage-roll", originType: "spell", item: "Ignition", damage: 9 }).k === "damage" && Pm.cardAct({ originType: "spell", item: "Shield" }).k === "spell");
  const mapJoin = Pm.joinActs([Pm.cardAct({ kind: "attack-roll", item: "Longsword", outcome: "success" }), Pm.cardAct({ kind: "attack-roll", item: "Longsword", outcome: "failure" }), Pm.cardAct({ kind: "damage-roll", item: "Longsword", damage: 8 })]);
  check("pm-8 review 13: damage joins the Strike that hit, not the later miss", mapJoin.length === 2 && mapJoin[0].d === 8 && mapJoin[1].d == null);
  check("pm-8 review 13: damage of another item doesn't join", Pm.joinActs([Pm.cardAct({ kind: "attack-roll", item: "Longsword", outcome: "success" }), Pm.cardAct({ kind: "damage-roll", item: "Dagger", damage: 3 })]).length === 2);
  check("pm-7 review 7: a token line the module guessed carries over as Angel's", Pm.seedFromToken({ goesFor: { text: "the nearest", by: "module" } }).goesFor.by === "angel");
  const rv = Pm.addSuggestions(Pm.cleanPartyEntry({ actorId: "a1", name: "Ann" }), { fights: [{ combatId: "c9", members: {} }, "c8"], suggestions: [{ id: "x", line: "role", text: "Front", why: "w" }, { id: "x", line: "spends", text: "Freely", why: "w" }] }, { now: 5, newId: () => "same" });
  check("pm-3 review 27, 29: fights given as records count; ids are always the module's own and never repeat", rv.entry.fights.join() === "c9,c8" && rv.added.length === 2 && new Set(rv.added.map(x => x.id)).size === 2 && rv.added.every(x => x.id !== "x"));
  const relinked = Pm.cleanPartyEntry({ actorId: "new1", name: "Ann", formerIds: ["old1", "new1"] });
  { const one = { combatId: "c9", members: { zz: { name: "Ann", turns: [{ a: 1 }] } } };   /* 0.55.0 (EB-44) */
    check("pm-9: a fight saved on two pages is learned once, from a page that has the member's turns", Pm.freshFights({ actorId: "zz", fights: [] }, [one, { ...one }]).length === 1 && Pm.freshFights({ actorId: "zz", fights: [] }, [{ combatId: "c9", members: {} }, one]).length === 1); }
  check("pm-9 review 15: a relinked page keeps its old id and learns from fights saved under it", relinked.formerIds.join() === "old1" && Pm.freshFights(relinked, [{ combatId: "c1", members: { old1: { name: "Ann", angel: false, turns: [{ round: 1 }] } } }]).length === 1);
  check("pm-1 review 15: a page counts up to 500 fights", Pm.cleanPartyEntry({ actorId: "a", name: "A", fights: Array.from({ length: 600 }, (_, i) => `c${i}`) }).fights.length === 500);
  /* pm-11 the hello explains a party profile */
  check("pm-11 the hello (prompt 41, packet 14) explains a party member's own profile", hello(1).promptVersion === 49 && hello(1).packetSchema === 19 && /"profile": "party"/.test(hello(1).prompt) && /"looksAfter"/.test(hello(1).prompt) && /\(seen in N fights\)/.test(hello(1).prompt));
}
/* 0.46.0: card-only actions that the module now rolls and applies itself (the 2026-11-24 live test) */
{
  check("ca-1 missiles: 1 a action, one more a action every 2 ranks", missileCount(1, 1) === 1 && missileCount(3, 1) === 3 && missileCount(2, 3) === 4 && missileCount(3, 4) === 6 && missileCount(1, 5) === 3);
  check("ca-1 missiles: one missile's formula times n; anything else null", missileFormula("1d4+1", 3) === "3d4+3" && missileFormula("1d4 + 1", 1) === "1d4+1" && missileFormula("2d6", 2) === "4d6" && missileFormula("1d4+1d6", 2) === null && missileFormula("1d4+1", 0) === null && MISSILES["force-barrage"] && MISSILES["magic-missile"]);
  const R1 = { rank: 1, pool: "slots:e1:1", left: 2 }, R3 = { rank: 3, pool: "slots:e1:3", left: 1 };
  const FB = { id: "magic-missile", slug: "magic-missile", name: "Magic Missile", ranks: [R1, R3], minActions: 1, maxActions: 3, range: 120, touch: false, targets: 1, area: null, attack: false, save: null, damaging: true, variants: false, traits: ["force"] };
  const HL = { id: "heal", slug: "heal", name: "Heal", ranks: [R1], minActions: 1, maxActions: 3, range: null, touch: false, targets: 1, area: null, attack: false, save: { stat: "fortitude", basic: true }, damaging: true, variants: true, traits: ["healing"], heal: { 1: { overlay: "t1", range: 0, touch: true }, 2: { overlay: "l2", range: 30, touch: false } }, vital: { mends: "living", hurts: "undead", heal: { 1: { overlay: "t1", range: 0, touch: true }, 2: { overlay: "l2", range: 30, touch: false } }, hurt: { 1: { overlay: "t1", range: 0, touch: true }, 2: { overlay: "u2", range: 30, touch: false } }, area: { 3: { overlay: "e3", area: { type: "emanation", size: 30 } } } } };
  const c = { actions: 3, strikes: [], abilities: [], spells: [FB, HL], saveRows: true, reach: 5, me: { square: [5, 5], size: 1 },
    targets: { E1: { name: "Ray", square: [8, 5], size: 1, flat: 0 }, E3: { name: "Hid", square: [9, 5], size: 1, flat: 11 } },
    allies: { M1: { name: "M1", square: [5, 5], size: 1, flat: 0, ally: true }, M2: { name: "M2", square: [6, 5], size: 1, flat: 0, ally: true }, M3: { name: "M3", square: [10, 5], size: 1, flat: 0, ally: true }, M4: { name: "M4", square: [6, 6], size: 1, flat: 0, ally: true, undead: true } } };
  let q = checkPlan({ steps: [{ do: "spell", item: "magic-missile", target: "E1", actions: 3 }] }, c);
  check("ca-2 Magic Missile at one foe: missiles mode, 3 missiles at rank 1", q.ok && q.steps[0].mode === "missiles" && q.steps[0].missiles === 3 && /3 missiles, which always hit/.test(describeStep(q.steps[0])), JSON.stringify(q));
  q = checkPlan({ steps: [{ do: "spell", item: "magic-missile", target: "E1", actions: 2, rank: 3 }] }, c);
  check("ca-2 at rank 3, 2 actions fire 4", q.ok && q.steps[0].missiles === 4);
  q = checkPlan({ steps: [{ do: "spell", item: "magic-missile", target: "E3", actions: 1 }] }, c);
  check("ca-2 at a hidden foe it keeps the flat check", q.ok && q.steps[0].mode === "missiles" && q.steps[0].flat === 11);
  check("ca-2 at an ally it stays the GM's", checkPlan({ steps: [{ do: "spell", item: "magic-missile", target: "M2", actions: 1 }] }, c).steps?.[0].mode === "card");
  const M = { mode: "missiles", damaging: true, apply: true };
  check("ca-3 missiles stages: cast, damage, apply; flat first", nextSpell({ castStarted: true, cast: {} }, M) === "damage" && nextSpell({ castStarted: true, cast: {}, damageStarted: true, damage: {} }, M) === "apply"
    && nextSpell({ castStarted: true, cast: {} }, { ...M, flat: 11 }) === "flat" && nextSpell({ castStarted: true, cast: {}, flatStarted: true, flat: { ok: false } }, { ...M, flat: 11 }) === "next" && spellMultiplier({ mode: "missiles" }, {}) === 1);
  q = checkPlan({ steps: [{ do: "spell", item: "heal", target: "M2", actions: 1 }] }, c);
  check("ca-4 Heal by touch on an adjacent friend: heal mode with its overlay", q.ok && q.steps[0].mode === "heal" && q.steps[0].overlay === "t1" && /the healing is rolled and applied/.test(describeStep(q.steps[0])), JSON.stringify(q));
  check("ca-4 Heal by touch out of reach is refused", /out of reach for Heal with 1 action \(touch\)/.test(checkPlan({ steps: [{ do: "spell", item: "heal", target: "M3", actions: 1 }] }, c).reason ?? ""));
  q = checkPlan({ steps: [{ do: "spell", item: "heal", target: "M3", actions: 2 }] }, c);
  check("ca-4 Heal at 2 actions within 30 feet", q.ok && q.steps[0].mode === "heal" && q.steps[0].overlay === "l2");
  check("ca-4 Heal on itself", checkPlan({ steps: [{ do: "spell", item: "heal", target: "M1", actions: 1 }] }, c).steps?.[0].mode === "heal");
  /* 0.47.0 (P-2): Heal at a foe or an undead friend isn't the GM's any more: by what the creature is */
  const cv = { ...c, targets: { ...c.targets, Z1: { name: "Zed", square: [6, 4], size: 1, flat: 0, undead: true }, Z2: { name: "Far", square: [14, 5], size: 1, flat: 0, undead: true }, K1: { name: "Golem", square: [6, 4], size: 1, flat: 0, notLiving: true } } };
  q = checkPlan({ steps: [{ do: "spell", item: "heal", target: "Z1", actions: 1 }] }, cv);
  check("vt-1 Heal by touch at an undead foe: a basic Fortitude save with the touch variant, cast as itself", q.ok && q.steps[0].mode === "save" && q.steps[0].overlay === "t1" && q.steps[0].castOverlay && q.steps[0].save === "fortitude" && q.steps[0].basic && q.steps[0].damaging, JSON.stringify(q));
  q = checkPlan({ steps: [{ do: "spell", item: "heal", target: "Z1", actions: 2 }] }, cv);
  check("vt-1 Heal at 2 actions at an undead foe: the vs. Undead variant", q.ok && q.steps[0].mode === "save" && q.steps[0].overlay === "u2");
  check("vt-1 out of range or reach is refused", !checkPlan({ steps: [{ do: "spell", item: "heal", target: "Z2", actions: 2 }] }, cv).ok && /out of range/.test(checkPlan({ steps: [{ do: "spell", item: "heal", target: "Z2", actions: 2 }] }, cv).reason) && /out of reach/.test(checkPlan({ steps: [{ do: "spell", item: "heal", target: "Z1", actions: 1 }] }, { ...cv, me: { square: [2, 2], size: 1 } }).reason ?? ""));
  check("vt-2 Heal at a living foe is refused (unwilling: it would only heal them)", /would only heal/.test(checkPlan({ steps: [{ do: "spell", item: "heal", target: "E1", actions: 1 }] }, { ...c, me: { square: [7, 5], size: 1 } }).reason ?? ""));
  check("vt-2 Heal on an undead friend is refused (it would hurt them), and at a construct", /would hurt M4/.test(checkPlan({ steps: [{ do: "spell", item: "heal", target: "M4", actions: 1 }] }, c).reason ?? "") && /does nothing to Golem/.test(checkPlan({ steps: [{ do: "spell", item: "heal", target: "K1", actions: 1 }] }, cv).reason ?? ""));
  check("vt-2 without the GM's save tools Heal at a foe stays the GM's", checkPlan({ steps: [{ do: "spell", item: "heal", target: "Z1", actions: 1 }] }, { ...cv, saveRows: false }).steps?.[0].mode === "card");
  const HM = { ...HL, id: "harm", slug: "harm", name: "Harm", traits: ["void"], vital: { ...HL.vital, mends: "undead", hurts: "living" } };
  const ch = { ...cv, spells: [HM] };
  check("vt-3 Harm: heals an undead friend, hurts a living foe, refuses a living friend and an undead foe", checkPlan({ steps: [{ do: "spell", item: "harm", target: "M4", actions: 1 }] }, ch).steps?.[0].mode === "heal"
    && checkPlan({ steps: [{ do: "spell", item: "harm", target: "E1", actions: 1 }] }, { ...ch, me: { square: [7, 5], size: 1 } }).steps?.[0].mode === "save"
    && /would hurt M2/.test(checkPlan({ steps: [{ do: "spell", item: "harm", target: "M2", actions: 1 }] }, ch).reason ?? "") && /would only heal Zed/.test(checkPlan({ steps: [{ do: "spell", item: "harm", target: "Z1", actions: 1 }] }, ch).reason ?? ""));
  /* 3 actions: the emanation (an areaOf stand-in) */
  const vAreaOf = (allies, self = "M1") => (sp, aim, from) => ({ ok: true, aim: { type: "emanation", size: sp.area.size }, allies, known: ["Z1"], ids: ["tz", "t2"], self });
  q = checkPlan({ steps: [{ do: "spell", item: "heal", actions: 3 }] }, { ...cv, areaOf: vAreaOf(["M2"]) });
  check("vt-4 Heal with 3 actions, no target: the area mode with its emanation, whom it heals and hurts", q.ok && q.steps[0].mode === "area" && q.steps[0].overlay === "e3" && q.steps[0].castOverlay && q.steps[0].area?.size === 30 && q.steps[0].vital?.mends === "living" && q.steps[0].vital?.hurts === "undead" && /heals every living creature in it, friend or foe/.test(describeStep(q.steps[0])), JSON.stringify(q));
  check("vt-4 it is refused when it would hurt a friend (an undead one), unless deliberate", /would also hurt M4/.test(checkPlan({ steps: [{ do: "spell", item: "heal", actions: 3 }] }, { ...cv, areaOf: vAreaOf(["M2", "M4"]) }).reason ?? "") && checkPlan({ steps: [{ do: "spell", item: "heal", actions: 3, deliberate: true }] }, { ...cv, areaOf: vAreaOf(["M4"]) }).ok);
  check("vt-5 stages: a 3-action area with only friends to heal rolls and mends each, then removes the area", nextArea({ castStarted: true, cast: {}, placed: {}, rows: [], mends: ["a", "b"] }, { apply: true }) === "damage"
    && nextArea({ castStarted: true, cast: {}, placed: {}, rows: [], mends: ["a", "b"], damageStarted: true, damage: {} }, { apply: true }) === "mend"
    && nextArea({ castStarted: true, cast: {}, placed: {}, rows: [], mends: ["a", "b"], damageStarted: true, damage: {}, mended: { a: true, b: true } }, { apply: true }) === "remove"
    && nextArea({ castStarted: true, cast: {}, placed: {}, rows: ["z"], saves: { z: 1 }, mends: ["a"], damageStarted: true, damage: {}, applying: { z: true }, applied: { z: true } }, { apply: true }) === "mend");
  check("vt-6 Lay on Hands at an undead foe: its effect goes on after a failed save, before the damage", nextSpell({ castStarted: true, cast: {}, save: { degree: 1 } }, { mode: "save", damaging: true, basic: true, apply: true, effectOnFail: true }) === "effect"
    && nextSpell({ castStarted: true, cast: {}, save: { degree: 2 } }, { mode: "save", damaging: true, basic: true, apply: true, effectOnFail: true }) === "damage"
    && nextSpell({ castStarted: true, cast: {}, save: { degree: 0 }, effectStarted: true, effected: true }, { mode: "save", damaging: true, basic: true, apply: true, effectOnFail: true }) === "damage");
  /* review fixes */
  check("vt-7 Heal with 3 actions that would heal a living foe is refused unless deliberate (it heals every living creature in it)", /would also heal E1/.test(checkPlan({ steps: [{ do: "spell", item: "heal", actions: 3 }] }, { ...cv, areaOf: (sp) => ({ ok: true, aim: { type: "emanation", size: 30 }, allies: [], known: ["Z1", "E1"], ids: [], self: "M1" }) }).reason ?? "")
    && checkPlan({ steps: [{ do: "spell", item: "heal", actions: 3, deliberate: true }] }, { ...cv, areaOf: (sp) => ({ ok: true, aim: { type: "emanation", size: 30 }, allies: [], known: ["Z1", "E1"], ids: [], self: "M1" }) }).ok);
  check("vt-8 Heal at a destroyed undead foe is refused", /already destroyed/.test(checkPlan({ steps: [{ do: "spell", item: "heal", target: "Z1", actions: 1 }] }, { ...cv, targets: { ...cv.targets, Z1: { ...cv.targets.Z1, dead: true } } }).reason ?? ""));
  /* 0.52.0 (the 2026-12-05 game review): nothing aimed at a destroyed creature; a Strike as a monster falls */
  { const firstStrike = (cv.strikes ?? [])[0]?.id ?? "jaws";
    const gr = checkPlan({ steps: [{ do: "strike", item: firstStrike, target: "E1" }] }, { ...cv, targets: { ...cv.targets, E1: { ...cv.targets.E1, dead: true } } });
    check("gr-1 a Strike at a destroyed foe is refused, naming why", !gr.ok && /already dead or destroyed/.test(gr.reason ?? ""), JSON.stringify(gr)); }
  { const R = (trig, eff, pre = "") => [{ name: "R", actionType: "reaction", description: `${pre}<p><strong>Trigger</strong> ${trig}</p><hr /><p><strong>Effect</strong> ${eff}</p>` }];
    const fsp = fallingStrike(R("The wight is reduced to 0 Hit Points.", "The wight makes a Strike before being destroyed. It doesn't gain any temporary HP from drain life on this Strike."));
    check("fs-1 Final Spite: a sure Strike with any weapon, no rider", fsp && fsp.sure && fsp.kind === "any" && !fsp.weapon && !fsp.rider, JSON.stringify(fsp));
    const usij = fallingStrike(R("The Usij acolyte is reduced to 0 Hit Points, and the acolyte can see or hear a div within 60 feet", "The Usij Acolyte makes a melee Strike before dying."));
    check("fs-2 Death Frenzy (Usij): melee, not sure (its trigger needs more)", usij && !usij.sure && usij.kind === "melee" && /see or hear a div/.test(usij.why), JSON.stringify(usij));
    const dread = fallingStrike(R("The wight cultist is reduced to 0 Hit Points", "The wight makes a Strike before being destroyed. A creature hit by this Strike is also @UUID[Compendium.pf2e.conditionitems.Item.x]{Doomed 1} for 1 minute."));
    check("fs-3 Dreadful Spite: sure, with its rider for the GM", dread?.sure && dread.rider === "Doomed 1 for 1 minute", JSON.stringify(dread));
    const blow = fallingStrike(R("Berleth is reduced to 0 HP", "Berleth makes a final shovel Strike before dying.", "<p><strong>Frequency</strong> once per day</p>"));
    check("fs-4 Final Blow: the shovel, not sure (once a day)", blow && !blow.sure && blow.weapon === "shovel" && /once per day/.test(blow.why), JSON.stringify(blow));
    const slam = fallingStrike(R("The argorth is reduced to 0 Hit Points", "Before it's knocked out, the argorth makes a tail Strike against a random creature within reach."));
    check("fs-5 Death Slam: the tail, not sure (a random creature)", slam && !slam.sure && slam.weapon === "tail" && /random/.test(slam.why), JSON.stringify(slam));
    const beast = fallingStrike(R("The desert manticore is reduced to 0 HP", "The desert manticore avoids being knocked out and remains at 1 HP, then can make a stinger Strike against a creature in its reach.", "<p><strong>Frequency</strong> once per day</p>"));
    check("fs-6 Indomitable Beast: not sure (stays at 1 HP)", beast && !beast.sure && /1 HP/.test(beast.why), JSON.stringify(beast));
    check("fs-7 not this family: Ferocity (no Strike), another creature falling, an action that isn't a reaction",
      fallingStrike(R("The orc is reduced to 0 HP.", "The orc avoids being knocked out and remains at 1 HP, but its wounded value increases by 1.")) === null
      && fallingStrike(R("An enemy within 30 feet is reduced to 0 Hit Points", "The creature makes a Strike.")) === null
      && fallingStrike([{ name: "X", actionType: "action", description: "<p><strong>Trigger</strong> It is reduced to 0 HP</p><p><strong>Effect</strong> It makes a Strike.</p>" }]) === null);
    const S = [{ id: "claw", name: "Claw", ranged: false, reach: 5, mod: 10 }, { id: "tail", name: "Tail", ranged: false, reach: 10, mod: 8 }, { id: "bow", name: "Shortbow", ranged: true, reach: 5, range: 60, mod: 12 }];
    check("fs-8 the Strike it makes: named weapon, reach, a ranged one only when the text allows",
      fallingPick(S, 10, { weapon: "tail", kind: "any" })?.id === "tail" && fallingPick(S, 5, { kind: "melee" })?.id === "claw"
      && fallingPick(S, 30, { kind: "any" })?.id === "bow" && fallingPick(S, 30, { kind: "melee" }) === null && fallingPick(S, 5, { kind: "any" })?.id === "bow");
    check("fs-9 the card's line names the reaction, the Strike, the target and the rider", /Wight fell to 0 HP and can use Final Spite: a Strike \(Claw\) at Test Hero before it is destroyed\. A hit also gives Doomed 1 for 1 minute/.test(offerWords({ monster: "Wight", target: "Test Hero", strike: "Claw", sure: true, falling: "Final Spite", rider: "Doomed 1 for 1 minute" }))); }
  check("fs-10 the rider goes on the target, and a fall with nothing to offer reads short", /put that on Test Hero\./.test(offerWords({ monster: "Wight", target: "Test Hero", sure: true, falling: "Final Spite", rider: "Doomed 1" })) && offerWords({ monster: "Wight", falling: "Final Spite", none: true }) === "Wight fell to 0 HP (Final Spite).");
  { const o = [{ id: "a", mine: false }, { id: "b", mine: true }, { id: "c", mine: false, out: true }, { id: "d", mine: true }];
    check("td-1 the turn ding: mine now, mine next, a fallen one skipped, wrapping round, nothing otherwise", JSON.stringify(dingFor(o, 1)) === '{"now":"b"}' && JSON.stringify(dingFor(o, 0)) === '{"next":"b"}' && JSON.stringify(dingFor(o, 2)) === '{"next":"d"}' && JSON.stringify(dingFor(o, 3)) === '{"now":"d"}' && dingFor([{ id: "x" }, { id: "y" }], 0) === null && dingFor(o, 9) === null && dingFor([{ id: "z", mine: true, out: true }, { id: "y" }], 0) === null); }
  { const by = fallingStrike([{ name: "Last Bite", actionType: "reaction", description: "<p><strong>Trigger</strong> The wight is reduced to 0 HP by a melee attack.</p><hr /><p><strong>Effect</strong> The wight makes a melee Strike before it is destroyed.</p>" }]);
    check("fs-11 a trigger with 'by ...' is unsure", by && by.sure === false, JSON.stringify(by)); }
  { const LH = { ...HL, id: "loh", slug: "lay-on-hands", name: "Lay on Hands", save: null, damaging: false, vital: { mends: "living", hurts: "undead", heal: { 1: { overlay: "lh", touch: true } }, hurt: { 1: { overlay: "lu", touch: true, save: { stat: "fortitude", basic: true } } }, area: {} } };
    const ql = checkPlan({ steps: [{ do: "spell", item: "loh", target: "Z1", actions: 1 }] }, { ...cv, spells: [LH] });
    check("vt-9 Lay on Hands at an undead foe takes the save from its variant (its base item has none) and counts as damaging", ql.ok && ql.steps[0].mode === "save" && ql.steps[0].save === "fortitude" && ql.steps[0].basic && ql.steps[0].damaging, JSON.stringify(ql)); }
  /* 0.47.0 (P-1): buffs */
  const HA = { id: "haste", slug: "haste", name: "Haste", ranks: [{ rank: 3, pool: "slots:e1:3", left: 1 }], minActions: 2, maxActions: 2, range: 30, touch: false, targets: 1, targetText: "1 creature", area: null, attack: false, save: null, damaging: false, variants: false, traits: ["concentrate"], effect: { uuid: "U.haste", name: "Spell Effect: Haste" }, text: "" };
  const SH = { ...HA, id: "shield", slug: "shield", name: "Shield", ranks: [{ rank: 1, pool: null, left: null }], minActions: 1, maxActions: 1, range: null, targets: 0, targetText: "", effect: { uuid: "U.shield", name: "Spell Effect: Shield" } };
  const BL = { ...HA, id: "bless", slug: "bless", name: "Bless", ranks: [R1], range: null, targets: 0, targetText: "you and allies in the area", area: { type: "emanation", size: 15 }, effect: { uuid: "U.bless", name: "Spell Effect: Bless" } };
  const cb = { ...c, spells: [HA, SH, BL], areaOf: (sp) => ({ ok: true, aim: { type: "emanation", size: sp.area.size }, allies: ["M2"], known: ["M2"], ids: ["t2"], self: "M1" }) };
  q = checkPlan({ steps: [{ do: "spell", item: "haste", target: "M2" }] }, cb);
  check("bf-6 a mental buff at a friend immune to mental effects (a mindless skeleton) is refused", /immune to mental/.test(checkPlan({ steps: [{ do: "spell", item: "heroism", target: "M2" }] }, { ...cb, spells: [{ ...HA, id: "heroism", slug: "heroism", name: "Heroism", traits: ["mental"] }], allies: { ...cb.allies, M2: { ...cb.allies.M2, immune: ["mental"] } } }).reason ?? ""));
  check("0.47.2: a mental heal (Soothe) at a friend immune to mental effects (a mindless zombie) is refused", /immune to mental/.test(checkPlan({ steps: [{ do: "spell", item: "soothe", target: "M2" }] }, { ...cb, spells: [{ ...HA, id: "soothe", slug: "soothe", name: "Soothe", damaging: true, effect: { uuid: "U.soothe", name: "Spell Effect: Soothe" }, traits: ["healing", "mental"] }], allies: { ...cb.allies, M2: { ...cb.allies.M2, immune: ["mental"] } } }).reason ?? ""), JSON.stringify(checkPlan({ steps: [{ do: "spell", item: "soothe", target: "M2" }] }, { ...cb, spells: [{ ...HA, id: "soothe", slug: "soothe", name: "Soothe", damaging: true, traits: ["healing", "mental"] }], allies: { ...cb.allies, M2: { ...cb.allies.M2, immune: ["mental"] } } })));
  check("bf-1 Haste on a friend: buff mode with its effect, and words saying it goes on", q.ok && q.steps[0].mode === "buff" && q.steps[0].effect === "U.haste" && /Spell Effect: Haste goes on M2/.test(describeStep(q.steps[0])), JSON.stringify(q));
  check("bf-1 Haste at a foe stays the GM's; at a dead friend is refused", checkPlan({ steps: [{ do: "spell", item: "haste", target: "E1" }] }, cb).steps?.[0].mode === "card" && /is dead/.test(checkPlan({ steps: [{ do: "spell", item: "haste", target: "M2" }] }, { ...cb, allies: { ...cb.allies, M2: { ...cb.allies.M2, dead: true } } }).reason ?? ""));
  check("bf-2 Shield, no target: buff on itself", checkPlan({ steps: [{ do: "spell", item: "shield" }] }, cb).steps?.[0].mode === "buff");
  q = checkPlan({ steps: [{ do: "spell", item: "bless" }] }, cb);
  check("bf-3 Bless: an area buff that isn't refused for catching friends, and leaves no lasting area", q.ok && q.steps[0].mode === "buff" && q.steps[0].area?.aim && !q.steps[0].lasting && /goes on it and every friend in it/.test(describeStep(q.steps[0])), JSON.stringify(q));
  check("bf-4 stages: a buff is cast, then its effect, then done; an area buff the same, with no area placed", nextSpell({ castStarted: true, cast: {} }, { mode: "buff" }) === "effect" && nextSpell({ castStarted: true, cast: {}, effectStarted: true }, { mode: "buff" }) === "ask" && nextSpell({ castStarted: true, cast: {}, effectStarted: true, effected: true }, { mode: "buff" }) === "next"
    && nextArea({ castStarted: true, cast: {} }, { mode: "buff" }) === "effect" && nextArea({ castStarted: true, cast: {}, effectStarted: true, effected: true }, { mode: "buff" }) === "next"
    && doneStep({ do: "spell", item: "haste", mode: "buff", effectName: "Spell Effect: Haste" }, { cast: {}, effected: true, effectOn: ["M2"] }).result === "Spell Effect: Haste is on M2");
  check("bf-5 a healing spell with its own effect (Lay on Hands) puts it on before the healing", nextSpell({ castStarted: true, cast: {} }, { mode: "heal", effect: true, apply: true }) === "effect" && nextSpell({ castStarted: true, cast: {}, effectStarted: true, effected: true }, { mode: "heal", effect: true, apply: true }) === "damage");
  check("ca-4 heal stages: cast, roll, apply", nextSpell({ castStarted: true, cast: {} }, { mode: "heal", damaging: true, apply: true }) === "damage" && nextSpell({ castStarted: true, cast: {}, damageStarted: true, damage: {} }, { mode: "heal", apply: true }) === "apply"
    && doneStep({ do: "spell", item: "heal", mode: "heal" }, { cast: {}, damage: {}, applied: true, healed: 12 }).result === "healed 12 HP" && doneStep({ do: "spell", item: "magic-missile", mode: "missiles", missiles: 2 }, { cast: {}, damage: {}, applied: true }).result === "2 missiles hit");
  /* abilities */
  const GATE = "Compendium.pf2e.feat-effects.Item.pLurcSPQb2gjAzoP";
  const blast = { id: "elemental-blast", name: "Elemental Blast", kind: "action", cost: 1, traits: ["attack", "impulse"], usesLeft: null, blast: { configs: [{ element: "fire", damageTypes: ["fire"], range: 30, die: "d6" }, { element: "metal", damageTypes: ["piercing", "slashing"], range: 60, die: "d8" }], gate: false, gateEffect: GATE, reach: 5 } };
  const chan = { id: "channel-elements", name: "Channel Elements", kind: "action", cost: 1, traits: ["aura"], usesLeft: null, selfEffect: GATE, selfEffectName: "Effect: Kinetic Aura", selfOn: false };
  const stance = { id: "channelers-stance", name: "Channeler's Stance", kind: "action", cost: 1, traits: ["stance"], usesLeft: null, selfEffect: "x.stance", selfEffectName: "Effect: Channeler's Stance", selfOn: true };
  const insp = { id: "inspiring-display", name: "Inspiring Display", kind: "action", cost: 1, traits: [], usesLeft: null, allyEffect: "x.insp", allyEffectName: "Effect: Inspiring Display", allyEffectRange: 30 };
  const a = { ...c, abilities: [blast, chan, stance, insp] }, ab = (o) => ({ do: "ability", ...o });
  check("ca-5 a blast with the aura down needs Channel Elements first", /put a Channel Elements step before it/.test(checkPlan({ steps: [ab({ item: "elemental-blast", target: "E1" })] }, a).reason ?? ""));
  q = checkPlan({ steps: [ab({ item: "channel-elements" }), ab({ item: "elemental-blast", target: "E1", actions: 2, melee: false })] }, a);
  check("ca-5 Channel Elements then a 2-action ranged blast: self mode, then blast mode costing 2", q.ok && q.steps[0].mode === "self" && q.steps[1].mode === "blast" && q.steps[1].blastActions === 2 && q.steps[1].actions === 2 && !q.steps[1].melee && q.steps[1].element === "fire" && q.steps[1].damageType === "fire" && spentBy(q.steps).actions === 3 && spentBy(q.steps).attacks === 1, JSON.stringify(q));
  q = checkPlan({ steps: [ab({ item: "elemental-blast", target: "E1" }), ab({ item: "elemental-blast", target: "E1", element: "metal", damageType: "slashing" })] }, { ...a, abilities: [{ ...blast, blast: { ...blast.blast, gate: true } }] });
  check("ca-5 two blasts take the multiple attack penalty; element and damage type chosen", q.ok && q.steps[0].variant === 0 && q.steps[1].variant === 1 && q.steps[1].element === "metal" && q.steps[1].damageType === "slashing" && q.steps[0].melee === false, JSON.stringify(q));
  const up = { ...a, abilities: [{ ...blast, blast: { ...blast.blast, gate: true } }] };
  check("ca-5 a blast's range and reach, and a blast at a friend", /beyond its fire blast's 30 feet/.test(checkPlan({ steps: [ab({ item: "elemental-blast", target: "E1" })] }, { ...up, targets: { E1: { name: "Far", square: [15, 5], size: 1, flat: 0 } } }).reason ?? "")
    && /out of reach of a melee Elemental Blast/.test(checkPlan({ steps: [ab({ item: "elemental-blast", target: "E1", melee: true })] }, up).reason ?? "") && /"M2" is on its side/.test(checkPlan({ steps: [ab({ item: "elemental-blast", target: "M2" })] }, up).reason ?? "")
    && /takes 1 or 2 actions/.test(checkPlan({ steps: [ab({ item: "elemental-blast", target: "E1", actions: 3 })] }, up).reason ?? "") && /no water blast/.test(checkPlan({ steps: [ab({ item: "elemental-blast", target: "E1", element: "water" })] }, up).reason ?? ""));
  check("ca-6 a stance already on is refused; Channel Elements twice in one plan too", /already on it: it is in that stance/.test(checkPlan({ steps: [ab({ item: "channelers-stance" })] }, a).reason ?? "") && /already on it/.test(checkPlan({ steps: [ab({ item: "channel-elements" }), ab({ item: "channel-elements" })] }, a).reason ?? ""));
  q = checkPlan({ steps: [ab({ item: "inspiring-display", target: "M2" })] }, a);
  check("ca-7 a friend's effect from its text: effect mode on the friend; too far refused; no friend is the GM's", q.ok && q.steps[0].mode === "effect" && q.steps[0].effect === "x.insp" && /puts Effect: Inspiring Display on M2/.test(describeStep(q.steps[0]))
    && /beyond Inspiring Display's 30 feet/.test(checkPlan({ steps: [ab({ item: "inspiring-display", target: "M3" })] }, { ...a, allies: { ...a.allies, M3: { ...a.allies.M3, square: [20, 5] } } }).reason ?? "") && checkPlan({ steps: [ab({ item: "inspiring-display" })] }, a).steps?.[0].mode === "card", JSON.stringify(q));
  check("ca-8 ability stages: self and effect post then put on; blast rolls like a Strike", nextAbility({}, { mode: "self" }) === "post" && nextAbility({ started: true, posted: {} }, { mode: "effect" }) === "effect" && nextAbility({ started: true, posted: {}, effectStarted: true }, { mode: "self" }) === "ask" && nextAbility({ started: true, posted: {}, effectStarted: true, effected: true }, { mode: "self" }) === "next"
    && nextAbility({}, { mode: "blast", apply: true }) === "attack" && nextAbility({ started: true, attack: { degree: 1 } }, { mode: "blast", apply: true }) === "next" && nextAbility({ started: true, attack: { degree: 3 } }, { mode: "blast", apply: true }) === "damage"
    && nextAbility({ started: true, attack: { degree: 2 }, damageStarted: true, damage: {} }, { mode: "blast", apply: true }) === "apply" && nextAbility({ started: true, attack: { degree: 2 }, damageStarted: true, damage: {} }, { mode: "blast", apply: false }) === "next" && nextAbility({}, { mode: "blast", flat: 5 }) === "flat");
  check("ca-9 a plan's melee, element and damage type survive cleaning", (p => p.ok && p.plan.steps[0].melee === false && p.plan.steps[0].element === "fire" && p.plan.steps[0].damageType === "fire")(cleanPlan({ steps: [{ do: "ability", item: "elemental-blast", target: "E1", actions: 2, melee: false, element: "fire", damageType: "fire" }] })) && /"melee" is true or false/.test(cleanPlan({ steps: [{ do: "ability", item: "x", melee: "yes" }] }).reason));
}
/* 0.46.0: sustained spells */
{
  const areaOf = (sp, aim) => ({ ok: true, aim: { type: "burst", size: 10, corner: aim.at ?? [8, 8] }, allies: [], known: ["E1"], ids: ["t1"], self: "M1" });
  const bile = { id: "earths-bile", name: "Earth's Bile", entryId: "e1", spellId: "sb", ranks: [{ rank: 3, pool: null, left: null }], minActions: 2, maxActions: 2, range: 60, touch: false, targets: 0, area: { type: "burst", size: 10 }, attack: false, save: { stat: "reflex", basic: true }, damaging: true, traits: [] };
  const safe = { id: "safe-passage", name: "Safe Passage", entryId: "e1", spellId: "sp", ranks: [{ rank: 3, pool: null, left: null }], minActions: 2, maxActions: 2, range: 30, targets: 0, area: null, attack: false, save: null, damaging: false, traits: [] };
  const c = { actions: 3, strikes: [], abilities: [], spells: [], saveRows: true, reach: 5, me: { square: [5, 5], size: 1 }, targets: { E1: { name: "E1", square: [8, 5], size: 1, flat: 0 } }, allies: {}, areaOf,
    sustaining: [{ key: "sb", id: "earths-bile", name: "Earth's Bile", rank: 3, round: 1, sustained: false, spell: bile }, { key: "sp", id: "safe-passage", name: "Safe Passage", rank: 3, round: 1, sustained: false, spell: safe }] };
  let q = checkPlan({ steps: [{ do: "sustain", item: "earths-bile", at: [8, 6] }, { do: "sustain", item: "safe-passage" }] }, c);
  check("su-1 Sustain an area spell: aimed again as a spell step, 1 action, no slot; another just goes on", q.ok && q.steps[0].do === "spell" && q.steps[0].sustain && q.steps[0].actions === 1 && q.steps[0].mode === "area" && q.steps[0].key === "sb" && q.steps[1].do === "sustain" && q.steps[1].key === "sp" && spentBy(q.steps).actions === 2 && /^Sustains Earth's Bile \(1 action\)/.test(describeStep(q.steps[0])) && describeStep(q.steps[1]) === "Sustains Safe Passage.", JSON.stringify(q));
  check("su-2 once a round, not one it isn't sustaining, not in the round it was cast", /already sustained this round/.test(checkPlan({ steps: [{ do: "sustain", item: "safe-passage" }, { do: "sustain", item: "safe-passage" }] }, c).reason ?? "")
    && /isn't sustaining "fireball"/.test(checkPlan({ steps: [{ do: "sustain", item: "fireball" }] }, c).reason ?? "") && /already sustained this round/.test(checkPlan({ steps: [{ do: "sustain", item: "safe-passage" }] }, { ...c, sustaining: [{ ...c.sustaining[1], sustained: true }] }).reason ?? ""));
  check("su-3 a cleaned plan keeps a Sustain; done words", cleanPlan({ steps: [{ do: "sustain", item: "earths-bile", at: [3, 4] }] }).ok && doneStep({ do: "sustain", item: "safe-passage" }, { posted: {} }).result === "sustained");
}
/* 0.47.1: the self-playtest round's fixes */
{ const { doorNamed, doorInReach } = await import("../../scripts/turn.mjs"); const { parseLoose } = await import("../../scripts/brain.mjs"); const { triggerOf } = await import("../../scripts/react.mjs");
  const dctx = { actions: 3, strikes: [{ id: "bite", name: "Bite", reach: 5 }], targets: { E1: { name: "E1", square: [6, 5], size: 1 } }, me: { square: [5, 5], size: 1 }, speed: 25, cantMove: null, cantAttack: null, cantAct: null, route: () => ({ ok: false, reason: "no moves in this test" }), fresh: true, grabbed: false, doors: [{ id: "w1", c: [5, 6, 7, 6] }] };
  let p = checkPlan({ steps: [{ do: "interact", what: "opens the door", door: [5, 6, 7, 6] }] }, dctx);
  check("F1: an Interact opens a closed door it stands at, the wall's id on the step", p.ok && p.steps[0].wallId === "w1" && p.steps[0].door.join() === "5,6,7,6", JSON.stringify(p));
  check("F1: the door Interact must be the plan's last step", /opening a door has to be the plan's last step/.test(checkPlan({ steps: [{ do: "interact", what: "opens it", door: [5, 6, 7, 6] }, { do: "strike", item: "bite", target: "E1" }] }, dctx).reason ?? ""));
  check("F1: an unknown door is refused", /no closed door at/.test(checkPlan({ steps: [{ do: "interact", what: "opens it", door: [1, 1, 2, 1] }] }, dctx).reason ?? ""));
  { const { hello: hz } = await import("../../scripts/brain.mjs"); const { PACKET_SCHEMA: PS } = await import("../../scripts/perceive.mjs");
    check("0.47.2: the prompt's first lines name the packet's own schema", hz(1).prompt.includes(`a packet (schema ${PS})`)); }
  check("review 13: a trigger's inline check reads as words", triggerOf("<p><strong>Trigger</strong> A creature fails a @Check[reflex|dc:20] save.</p>") === "A creature fails a DC 20 Reflex save.", triggerOf("<p><strong>Trigger</strong> A creature fails a @Check[reflex|dc:20] save.</p>"));
  check("review 8: a door Interact with no known square is refused, not thrown", /isn't known/.test(checkPlan({ steps: [{ do: "interact", what: "opens it", door: [5, 6, 7, 6] }] }, { ...dctx, me: { ...(dctx.me ?? {}), square: null, pos: null } }).reason ?? ""));
  check("review 1: a grabbed monster's door Interact keeps the door and the flat check", (() => { const q = checkPlan({ steps: [{ do: "interact", what: "opens it", door: [5, 6, 7, 6] }] }, { ...dctx, grabbed: true }); return q.ok && q.steps[0].flat === 5 && q.steps[0].wallId === "w1"; })());
  check("F1: a door out of reach is refused", /isn't within its reach/.test(checkPlan({ steps: [{ do: "interact", what: "opens it", door: [5, 6, 7, 6] }] }, { ...dctx, me: { square: [5, 2], size: 1 } }).reason ?? ""));
  check("F1: doorNamed matches a clipped segment, doorInReach the edge of its square", doorNamed([{ id: "a", c: [0, 6, 9, 6] }], [5, 6, 7, 6])?.id === "a" && !doorNamed([{ id: "a", c: [0, 6, 9, 6] }], [5, 9, 7, 9]) && doorInReach([5, 6, 7, 6], [5, 5]) && !doorInReach([5, 6, 7, 6], [5, 3]) && doorInReach([5, 6, 7, 6], [5, 4], 1, 10));
  check("F1: cleanPlan keeps a door's segment and refuses one on another step", cleanPlan({ steps: [{ do: "interact", what: "x", door: [1, 2, 3, 2] }] }).plan?.steps[0].door?.join() === "1,2,3,2" && /"door" goes on an interact step/.test(cleanPlan({ steps: [{ do: "strike", item: "bite", target: "E1", door: [1, 2, 3, 2] }] }).reason ?? ""));
  const dm = buildModel({ cols: 6, rows: 6, walls: [{ ax: 0, ay: 3, bx: 3, by: 3, move: false, closed: true, sight: 2, dir: 0, door: true }, { ax: 3, ay: 3, bx: 6, by: 3, move: false, sight: 0, dir: 0, door: true }], costs: new Array(36).fill(0), occupied: new Array(36).fill(false), entrySquares: [[5, 5]] });
  const dg = groundAround(dm, [1, 2], 2); check("F1: a closed door is in ground.walls marked door, an open one isn't, and the key says how to open it", dg.walls?.map(w => w.join()).join("|") === "0,3,3,3,door" && /"door" marks a closed door/.test(dg.key), JSON.stringify(dg.walls));
  const h = checkPlan({ steps: [{ do: "interact", what: "a" }, { do: "interact", what: "b" }, { do: "interact", what: "c" }, { do: "interact", what: "d" }] }, { ...dctx, actions: 4, hasteOnly: true });
  check("F5: Haste's extra action can't go on four steps that aren't a Strike or Stride", !h.ok && /extra action from Haste can only be a Strike or a Stride/.test(h.reason ?? ""), JSON.stringify(h));
  check("F5: with a Strike among them the four actions are fine, and without Haste anything goes", checkPlan({ steps: [{ do: "interact", what: "a" }, { do: "interact", what: "b" }, { do: "interact", what: "c" }, { do: "strike", item: "bite", target: "E1" }] }, { ...dctx, actions: 4, hasteOnly: true }).ok && checkPlan({ steps: [{ do: "interact", what: "a" }, { do: "interact", what: "b" }, { do: "interact", what: "c" }, { do: "interact", what: "d" }] }, { ...dctx, actions: 4 }).ok);
  const rm = buildModel({ cols: 3, rows: 1, walls: [{ ax: 1, ay: 0, bx: 1, by: 1, move: false, sight: 2, dir: 0 }], costs: [0, 0, 0], occupied: [false, false, false], entrySquares: [[2, 0]] }), rg = groundAround(rm, [0, 0], 2, .01, null, null, () => true);
  check("F7: rock with cover reads k, plain rock r, and the key says so", /k/.test(rg.rows[0]) && /^[rk]+$/.test(rg.rows[0]) && /k the same rock where there is also some cover/.test(rg.key), JSON.stringify(rg.rows));
  check("F9: a reaction's trigger reads links as their labels", triggerOf("<p><strong>Trigger</strong> A creature @UUID[Compendium.pf2e.conditionitems.Item.kWc1]{Grabbed} by the python attempts to @UUID[Compendium.pf2e.actionspf2e.Item.Sk]{Escape}.</p>") === "A creature Grabbed by the python attempts to Escape.");
  { const { rechargeDice } = await import("../../scripts/turn.mjs");
    check("F10: a breath weapon's recharge dice are read from its text", rechargeDice("<p>Creatures in the burst take 6d6 fire damage. The flame drake can't use Fireball Breath again for 1d6 rounds.</p>") === "1d6" && rechargeDice("It can’t use Breath Weapon again for 2 rounds.") === "2" && rechargeDice("A plain bite.") === null);
    const rc = { ...dctx, abilities: [{ id: "fireball-breath", name: "Fireball Breath", kind: "action", cost: 2, traits: [], usesLeft: null, followUp: null, rechargeRound: 4 }] };
    check("F10: a recharging ability is refused with the round it's back", /can't be used again until round 4/.test(checkPlan({ steps: [{ do: "ability", item: "fireball-breath", target: "E1" }] }, rc).reason ?? ""), JSON.stringify(checkPlan({ steps: [{ do: "ability", item: "fireball-breath", target: "E1" }] }, rc))); }
  check("F12: a plan in a code fence or with words around it is read; junk isn't", parseLoose('```json\n{"steps":[1]}\n```')?.steps?.length === 1 && parseLoose('Here: {"steps":[2]} done')?.steps[0] === 2 && parseLoose("no plan") === undefined && cleanPlan('```json\n{"steps":[{"do":"none"}]}\n```').plan?.steps[0].do === "none"); }
  { const { rechargeDice } = await import("../../scripts/turn.mjs");
    check("review 2: the recharge is read from PF2e's inline roll", rechargeDice("<p>The dragon can't use Breath Weapon again for [[/gmr 1d4 #Recharge Breath Weapon]]{1d4 rounds}.</p>") === "1d4" && rechargeDice("It can't use @UUID[Compendium.pf2e.x.Item.y]{Freezing Mist Breath} again for [[/gmr 1d6 #Recharge]] rounds.") === "1d6"); }
/* ---------- 0.48.0: an ability's own area, Raise a Shield, formulas in text, a cut-off plan ---------- */
{ const Ar = await import("../../scripts/area.mjs"), Pc = await import("../../scripts/perceive.mjs"), Tn = await import("../../scripts/turn.mjs"), Bn = await import("../../scripts/brain.mjs");
  const FIRE = '<p>The flame drake expels a ball of flame to a range of 180 feet that explodes in a @Template[burst|distance:20]. Creatures in the burst take @Damage[6d6[fire]|options:area-damage] damage (@Check[reflex|dc:22|basic|options:area-effect] save).</p><p>The flame drake can\'t use Fireball Breath again for [[/gmr 1d6 #Recharge Fireball Breath]]{1d6 rounds}.</p>';
  const WAVE = '<p>Flames flow out of you in a cascade, engulfing everyone in a @Template[cone|distance:30]. Each creature in the area takes @Damage[(floor((@actor.level -4)/2)+4)d6[fire]|options:area-damage] damage with a @Check[reflex|against:kineticist|basic|options:area-effect] save against your class DC. A creature that critically fails its save is knocked @UUID[Compendium.pf2e.conditionitems.Item.j91X7x0XSomq8d60]{Prone}.</p>';
  const SHARD = '<p>Each creature in the area attempts a @Check[reflex|against:kineticist|basic|options:area-effect] save.</p><p><strong>Shards</strong> @Damage[(floor((@actor.level -1)/2)+1)d6[slashing]|options:area-damage] in a @Template[cone|distance:15], and a creature that critically fails takes @Damage[1d6[bleed]].</p><p><strong>Spines</strong> @Damage[(floor((@actor.level -1)/2)+1)d6[piercing]|options:area-damage] in a @Template[line|distance:30].</p>';
  const a1 = Ar.abilityArea(FIRE), a2 = Ar.abilityArea(WAVE);
  check("ba-1 a breath weapon's area, save, range and damage link are read from PF2e's links", a1?.area.type === "burst" && a1.area.size === 20 && a1.range === 180 && a1.save.stat === "reflex" && a1.save.basic && a1.dc === 22 && a1.damaging && a1.damageAt === 0, JSON.stringify(a1));
  check("ba-2 an impulse's cone (class DC, no number) reads too; two templates or none are left to the GM", a2?.area.type === "cone" && a2.area.size === 30 && a2.save.basic && !a2.dc && !a2.range && Ar.abilityArea(SHARD) === null && Ar.abilityArea('<p>It Flies 30 feet. @Damage[2d6[fire]] with a @Check[reflex|basic] save.</p>') === null && Ar.abilityArea('<p>@Template[cube|distance:10] @Check[reflex|dc:20|basic] @Damage[2d6[fire]]</p>') === null && Ar.abilityArea('<p>@Template[type:emanation|distance:10] @Check[fortitude|dc:18] @Damage[1d6[poison]]</p>')?.save.basic === false);
  check("ba-3 formulas are worked out with the creature's level, 'basic' kept, options dropped, a chosen type said", Pc.plainText(WAVE, k => k, { level: 5 }).includes("takes 4d6 fire damage with a basic reflex save") && Pc.plainText(FIRE).includes("take 6d6 fire damage (DC 22 basic reflex save)") && !/options/.test(Pc.plainText(FIRE))
    && Pc.plainText("@Damage[(floor(@actor.level/2))[@actor.flags.system.kineticist.thermalNimbus]]", k => k, { level: 7 }) === "3 (of the chosen type)" && Pc.workOut("(floor((max(1,@actor.level)-1)/2)+1)d8", { level: 1 }) === "1d8" && Pc.workOut("(1d6+3)") === "(1d6+3)" && Pc.workOut("2*(3+1)") === "2*4", Pc.plainText(WAVE, k => k, { level: 5 }));
  /* the plan check, with an areaOf stand-in: everything within the shape's length (a cone within 45° of its heading); E1 at [8, 5], ally M2 at [6, 6] */
  const ppl = [{ id: "tE1", label: "E1", square: [8, 5] }, { id: "tM2", label: "M2", square: [6, 6], ally: true }];
  const aOf = (sp, aimStep, from, target) => { const r = Ar.aimArea(sp.area, aimStep, from, target); if (!r.ok) return r; const o = r.aim.origin, ids = [];
    for (const p of ppl) { const cx = p.square[0] + 0.5, cy = p.square[1] + 0.5, d = Math.hypot(cx - o[0], cy - o[1]) <= r.aim.size / 5; const inside = r.aim.type === "burst" ? d : d && Math.abs((((Math.atan2(cy - o[1], cx - o[0]) * 180 / Math.PI) - r.aim.rotation + 540) % 360) - 180) <= 45; if (inside) ids.push(p.id); }
    return { ok: true, aim: r.aim, ids, allies: ids.filter(i => ppl.find(p => p.id === i).ally).map(i => ppl.find(p => p.id === i).label), self: "M1", known: ids.filter(i => !ppl.find(p => p.id === i).ally).map(i => ppl.find(p => p.id === i).label) }; };
  const BR = { id: "fireball-breath", name: "Fireball Breath", kind: "action", cost: 2, traits: ["fire"], areaAb: a1 }, CN = { id: "blazing-wave", name: "Blazing Wave", kind: "action", cost: 2, traits: ["fire"], areaAb: a2 };
  const SH = { id: "raise-a-shield", name: "Raise a Shield", kind: "action", cost: 1, traits: [], raiseShield: { raised: false, ac: 2, hardness: 5, block: true } };
  const bctx = { actions: 3, strikes: [], abilities: [BR, CN, SH], saveRows: true, me: { square: [5, 5], size: 1 }, targets: { E1: { name: "E1", square: [8, 5], size: 1, flat: 0 } }, allies: { M2: { name: "M2", square: [6, 6], ally: true } }, areaOf: aOf };
  let q = checkPlan({ steps: [{ do: "ability", item: "fireball-breath", at: [11, 5] }] }, bctx);
  check("ba-4 a breath weapon's burst runs for real: a basic save area, the enemy caught, 2 actions", q.ok && q.steps[0].mode === "area" && q.steps[0].area.catches.join() === "E1" && q.steps[0].save === "reflex" && q.steps[0].basic && q.steps[0].actions === 2 && /Fireball Breath: a 20-foot burst/.test(describeStep(q.steps[0])) && /basic Reflex save/.test(describeStep(q.steps[0])), JSON.stringify(q));
  q = checkPlan({ steps: [{ do: "ability", item: "blazing-wave", toward: [7, 7] }] }, bctx);
  check("ba-5 a cone that would catch an ally is refused naming it; deliberate runs it", !q.ok && /would also catch M2/.test(q.reason) && checkPlan({ steps: [{ do: "ability", item: "blazing-wave", toward: [7, 7], deliberate: true }] }, bctx).steps?.[0].area.deliberate === true, q.reason);
  check("ba-6 without the GM's save rows it is the GM's card; an aim it can't use", checkPlan({ steps: [{ do: "ability", item: "fireball-breath", at: [11, 5] }] }, { ...bctx, saveRows: false }).steps?.[0].mode === "card" && /placed with "at"/.test(checkPlan({ steps: [{ do: "ability", item: "fireball-breath", toward: [9, 5] }] }, bctx).reason ?? ""), checkPlan({ steps: [{ do: "ability", item: "fireball-breath", toward: [9, 5] }] }, bctx).reason);
  const farB = checkPlan({ steps: [{ do: "ability", item: "fireball-breath", at: [5, 50] }] }, { ...bctx, areaOf: (sp, st) => ({ ok: true, aim: { type: "burst", size: 20, corner: st.at, origin: st.at }, ids: [], allies: [], known: [] }), distanceTo: undefined });
  check("ba-7 a burst corner past its range is refused", !farB.ok && /beyond Fireball Breath's range \(180 ft\)/.test(farB.reason), farB.reason);
  const q2 = checkPlan({ steps: [{ do: "ability", item: "raise-a-shield" }] }, bctx), q3 = checkPlan({ steps: [{ do: "ability", item: "raise-a-shield" }, { do: "ability", item: "raise-a-shield" }] }, bctx);
  check("ba-8 Raise a Shield: 1 action, no target; twice, or already up, is refused", q2.ok && q2.steps[0].mode === "shield" && q2.steps[0].actions === 1 && !q3.ok && /raised already/.test(q3.reason) && !checkPlan({ steps: [{ do: "ability", item: "raise-a-shield" }] }, { ...bctx, abilities: [{ ...SH, raiseShield: { ...SH.raiseShield, raised: true } }] }).ok
    && !checkPlan({ steps: [{ do: "ability", item: "raise-a-shield", target: "E1" }] }, bctx).ok && Tn.nextAbility({}, { mode: "shield" }) === "raise" && Tn.nextAbility({ started: true }, { mode: "shield" }) === "ask" && Tn.nextAbility({ started: true, raised: true }, { mode: "shield" }) === "next"
    && /Raises (its|their) shield/.test(describeStep(q2.steps[0])) && doneStep(q2.steps[0], { raised: true }).result === "shield raised", JSON.stringify([q2, q3.reason]));
  /* 0.49.0 (cm-7): Retch and Escape */
  { const RE = { id: "retch", name: "Retch", kind: "action", cost: 1, traits: [], retch: { dc: 18, value: 2 } }, ES = { id: "escape", name: "Escape", kind: "action", cost: 1, traits: [], escape: true };
    const rctx = { ...bctx, abilities: [RE, ES] };
    const r1 = checkPlan({ steps: [{ do: "ability", item: "retch" }] }, rctx), r2 = checkPlan({ steps: [{ do: "ability", item: "retch", target: "E1" }] }, rctx);
    const e1 = checkPlan({ steps: [{ do: "ability", item: "escape", target: "E1" }] }, rctx), e2 = checkPlan({ steps: [{ do: "ability", item: "escape" }] }, rctx);
    check("cm-1 Retch: 1 action, no target; Escape: 1 action at the holder, an attack that counts toward the penalty", r1.ok && r1.steps[0].mode === "retch" && r1.steps[0].actions === 1 && !r2.ok && /leave "target" out/.test(r2.reason)
      && e1.ok && e1.steps[0].mode === "escape" && e1.steps[0].target === "E1" && e1.steps[0].mapCounts === true && e1.steps[0].actions === 1 && !e2.ok && /needs "target"/.test(e2.reason)
      && /Retches/.test(describeStep(r1.steps[0])) && /Tries to Escape E1/.test(describeStep(e1.steps[0])), JSON.stringify([r1, r2, e1, e2]));
    const other = "E9", ally = Object.keys(bctx.allies ?? {})[0];
    const hctx = { ...rctx, targets: { ...bctx.targets, E1: { ...bctx.targets.E1, holding: true }, E9: { ...bctx.targets.E1, name: "E9" } } };
    const e3 = checkPlan({ steps: [{ do: "ability", item: "escape", target: other }] }, hctx), e4 = checkPlan({ steps: [{ do: "ability", item: "escape", target: "E1" }] }, hctx), e5 = ally ? checkPlan({ steps: [{ do: "ability", item: "escape", target: ally }] }, rctx) : { ok: false, reason: "on their side" };
    check("cm-3 Escape only at a creature it fights, and at its holder when the Conditions Manager names one", !!other && !e3.ok && /isn't holding/.test(e3.reason) && /Escape from E1/.test(e3.reason) && e4.ok && !e5.ok && /side/.test(e5.reason), JSON.stringify([other, ally, e3.reason, e4.reason, e5.reason]));
    check("cm-2 Retch and Escape roll once: never again after a reload", nextAbility({}, { mode: "retch" }) === "roll" && nextAbility({ started: true }, { mode: "retch" }) === "ask" && nextAbility({ started: true, rolled: { degree: 2 } }, { mode: "escape" }) === "next"); }
  { const st = checkPlan({ steps: [{ do: "ability", item: "fireball-breath", at: [11, 5] }] }, bctx).steps?.[0] ?? { area: {} };
    check("ba-9 what the thinker hears of an ability's area: the saves, as a spell's; no hits", doneStep(st, { castStarted: true, cast: {}, rows: ["tE1"], results: "E1 failure" }).result === "saves: E1 failure" && doneStep(st, {}).result === "unknown" && !("hits" in Tn.forThinker([st])[0].area)); }
  check("ba-10 a plan cut off part way says so, and asks for the JSON alone", /cut off/.test(Bn.cleanPlan('{"requestId":"x","reason":"I will').reason ?? "") && /JSON alone/.test(Bn.cleanPlan("no plan here").reason ?? "") && !/cut off/.test(Bn.cleanPlan("no plan here").reason ?? ""));
  check("ba-11 review fixes: every bracket worked out, an unknown function left whole, basic:true kept, a range only from 'up to N feet away' or 'within N feet of you'",
    Pc.workOut("(1d6+2)[fire],(floor(@actor.level/2))[persistent,fire]", { level: 5 }) === "(1d6+2)[fire],2[persistent,fire]" && Pc.workOut("abs(-3)+(2*2)") === "abs(-3)+4"
    && Ar.abilityArea("@Template[cone|distance:15] @Check[reflex|dc:20|basic:true] @Damage[2d6[fire]]")?.save?.basic === true
    && !Ar.abilityArea("@Template[burst|distance:10] @Check[reflex|dc:20|basic] creatures within 10 feet of the area @Damage[2d6[fire]]")?.range
    && Ar.abilityArea("@Template[burst|distance:10] @Check[reflex|dc:20|basic] up to 60 feet away @Damage[2d6[fire]]")?.range === 60
    && /cut off/.test(Bn.cleanPlan('{"steps":[{"do":"strike"').reason ?? "") && !/cut off/.test(Bn.cleanPlan('{"a": nope} and then some words').reason ?? ""));
  /* 0.50.0: a stance with a check (Inspiring Marshal Stance): the check, then the effect only on a success; already in it is refused */
  { const SC = { id: "inspiring-marshal-stance", name: "Inspiring Marshal Stance", kind: "action", cost: 1, traits: ["stance"], selfEffect: "Compendium.pf2e.feat-effects.Item.x", selfEffectName: "Stance: Inspiring Marshal Stance", selfOn: false, selfCheck: "diplomacy" };
    const ok = checkPlan({ steps: [{ do: "ability", item: SC.id }] }, { ...bctx, abilities: [SC] }), on = checkPlan({ steps: [{ do: "ability", item: SC.id }] }, { ...bctx, abilities: [{ ...SC, selfOn: true }] });
    const n = (rec) => nextAbility(rec, { mode: "self", selfCheck: true }), posted = { started: true, posted: {} };
    check("dv-3 a stance with a check: its card, the check, then the effect only on a success; never rolled twice; already in it refused",
      ok.ok && ok.steps[0].mode === "self" && ok.steps[0].selfCheck === "diplomacy" && /a Diplomacy check, and on a success puts Stance: Inspiring Marshal Stance on/.test(describeStep(ok.steps[0]))
      && !on.ok && /in that stance/.test(on.reason)
      && n({}) === "post" && n(posted) === "selfcheck" && n({ ...posted, checkStarted: true }) === "ask" && n({ ...posted, checkStarted: true, selfChecked: { degree: 1 } }) === "next"
      && n({ ...posted, checkStarted: true, selfChecked: { degree: null } }) === "gm" && n({ ...posted, checkStarted: true, selfChecked: { degree: 2 } }) === "effect"
      && nextAbility(posted, { mode: "self" }) === "effect"
      && /its check failed: no stance$/.test(doneStep(ok.steps[0], { ...posted, checkStarted: true, selfChecked: { degree: 1 } }).result) && /critically failed: no stance, and not again for 1 minute/.test(doneStep(ok.steps[0], { ...posted, checkStarted: true, selfChecked: { degree: 0 } }).result) && /is on/.test(doneStep(ok.steps[0], { ...posted, selfChecked: { degree: 2 }, effected: true }).result),
      JSON.stringify([ok, on.reason]));
    const blocked = checkPlan({ steps: [{ do: "ability", item: SC.id }] }, { ...bctx, abilities: [{ ...SC, selfBlocked: true }] });
    check("dv-4 a stance whose check critically failed is refused for 1 minute (review 8)", !blocked.ok && /critically failed earlier.*1 minute/.test(blocked.reason), blocked.reason); }
  check("dv-8 a stance check's DC from PF2e's card: \"@self.level\" is the level's DC, the adjustment applied, a number kept, nothing is no DC (found live)",
    selfCheckDc({ pf2Dc: "@self.level", pf2Adjustment: "-2" }, 1) === 13 && selfCheckDc({ pf2Dc: "@self.level", pf2Adjustment: "-2" }, 5) === 18
      && selfCheckDc({ pf2Dc: "@self.level" }, 0) === 14 && selfCheckDc({ pf2Dc: "@self.level" }, -1) === 13 && selfCheckDc({ pf2Dc: "20" }, 3) === 20
      && selfCheckDc({ pf2Dc: "20", pf2Adjustment: "2" }, 3) === 22 && Number.isNaN(selfCheckDc({ pf2Dc: "" }, 3)) && Number.isNaN(selfCheckDc(undefined, 3)) && Number.isNaN(selfCheckDc({ pf2Dc: "@actor.level" }, 3)),
    [selfCheckDc({ pf2Dc: "@self.level", pf2Adjustment: "-2" }, 1)]);
  /* 0.50.0: a Stride cut short by difficult terrain says so on the card (Rhea's wording) */
  { const sd = { do: "stride", from: [0, 0], to: [0, 3], cost: 30, ground: 15 };
    check("dv-5 the ground a route covers by the 5-10 count, and a Stride slowed by difficult terrain says so",
      plainFeet([[0, 0], [1, 1], [2, 2], [2, 3]]) === 20 && plainFeet([[0, 0], [1, 1]], true) === 10 && plainFeet([[0, 0], [0, 1], [0, 2], [0, 3]]) === 15
      && /Strides 30 ft south, reduced to 15 ft by difficult terrain, to square 0, 3/.test(describeStep(sd)) && !/reduced/.test(describeStep({ ...sd, ground: undefined })), describeStep(sd)); }
  check("dv-7 the thinker is told who has found a hiding monster (you.stealth.foundBy), never the roll", /"you\.stealth\.foundBy" lists the foes/.test(promptText()) && /never told whether it worked/.test(promptText()));
  check("ba-12 a Raise a Shield that didn't go up goes to the GM and is never reported raised", nextAbility({ started: true, raiseFailed: true }, { mode: "shield" }) === "gm" && nextAbility({ started: true, raised: true }, { mode: "shield" }) === "next");
}
/* 0.51.0: keeping Visioner's stored hiding true with its automatic visibility on (the 2026-12-04 self-test's W2 to W8) */
{ const h = hidingHolds;
  check("sh-1 hiding holds only with cover or concealment from that creature (Hide, Sneak); Legendary Sneak keeps it; a cover-only, timed or GM's own override is left alone",
    h({ state: "hidden", live: "observed" }) === "open" && h({ state: "undetected", live: "observed", cover: "lesser" }) === "open" && h({ state: "unnoticed", live: "observed" }) === "open"
      && h({ state: "hidden", live: "concealed" }) === null && h({ state: "undetected", live: "hidden" }) === null && h({ state: "hidden", live: "observed", cover: "standard" }) === null
      && h({ state: "hidden", live: "observed", cover: "greater" }) === null && h({ state: "hidden", live: "observed", legendary: true }) === null
      && h({ state: "hidden", live: "observed", coverOnly: true }) === null && h({ state: "hidden", live: "observed", timed: true }) === null && h({ state: "hidden", live: null }) === null);
  check("sh-2 a seen state left by a Seek, stealth initiative, Attack Consequences, a Hide or a Sneak goes where the senses can't keep it (W8, W4); the GM's own state from Visioner's manager is never judged",
    h({ state: "observed", live: "hidden", source: "seek_action" }) === "seen" && h({ state: "observed", live: "undetected", source: "encounter_stealth_initiative" }) === "seen"
      && h({ state: "concealed", live: "hidden", source: "consequences_action" }) === "seen" && h({ state: "observed", live: "concealed", source: "seek_action" }) === "seen"
      && h({ state: "observed", live: "hidden", source: "manual_action" }) === null && h({ state: "observed", live: "hidden", source: "sneak_action" }) === "seen" && h({ state: "observed", live: "hidden", source: "hide_action" }) === "seen"
      && h({ state: "hidden", live: "observed", source: "manual_action" }) === null && h({ state: "hidden", live: "observed", source: "encounter_stealth_initiative" }) === "open"
      && h({ state: "observed", live: "observed", source: "seek_action" }) === null && h({ state: "concealed", live: "observed", source: "seek_action" }) === null); }
check("sh-3 a Sneak's degree per creature: cover adds 2 or 4, a natural 20 or 1 moves it a step",
  sneakDegree(20, 10, 20) === 2 && sneakDegree(9, 3, 20) === 0 && sneakDegree(11, 3, 20) === 1 && sneakDegree(10, 3, 20) === 0 && sneakDegree(30, 15, 20) === 3 && sneakDegree(18, 8, 20, "standard") === 2
    && sneakDegree(16, 8, 20, "greater") === 2 && sneakDegree(9, 20, 20) === 1 && sneakDegree(20, 1, 20) === 1 && sneakDegree(5, 1, 20) === 0 && sneakDegree(NaN, 5, 20) === null);
check("sh-4 what a Sneak leaves (Sneak, ID 63): critical failure spotted (back to Visioner's reading) unless invisible, failure hidden instead of undetected, success Visioner's",
  sneakAfter(0, "undetected") === "release" && sneakAfter(0, "hidden") === "release" && sneakAfter(0, "hidden", { invisible: true }) === null && sneakAfter(0, "undetected", { invisible: true }) === "hidden"
    && sneakAfter(1, "undetected") === "hidden" && sneakAfter(1, "unnoticed") === "hidden" && sneakAfter(1, "hidden") === null && sneakAfter(2, "undetected") === null
    && sneakAfter(0, "observed") === null && sneakAfter(null, "hidden") === null);
{ const w = outOfHidingWords;
  check("sh-10 (build 4, F1) the out-of-hiding line names the action in brackets, never \"their Stride\" after the foes; seen, still, both, markers inside",
    w("Bugbear", ["Ana", "Bea"], "{their} Stride", [], ["Ana", "Bea"]) === "Bugbear acted while hidden from Ana and Bea (Stride); Ana and Bea still can't see {them} where {they} {is|are} (dark, or out of sight)."
      && w("Bugbear", ["Bea"], "{their} Bastard Sword", ["Bea"], []) === "Bugbear acted while hidden from Bea (Bastard Sword): Bea sees {them} now."
      && w("Pyro", ["A", "B", "C"], "casting Ignition", ["A", "B"], ["C"]) === "Pyro acted while hidden from A, B and C (casting Ignition): A and B see {them} now; C still can't see {them} where {they} {is|are} (dark, or out of sight)."
      && w("Hob", ["A"], "drawing {their} Longsword", [], []) === "Hob acted while hidden from A (drawing {their} Longsword)." && w("Ogre", ["A"], "  ", [], []) === "Ogre acted while hidden from A (acting).",
    w("Bugbear", ["Ana", "Bea"], "{their} Stride", [], ["Ana", "Bea"])); }
{ const f = fs.readFileSync(path.resolve(HERE, "../../scripts/fight.mjs"), "utf8"); const m = f.match(/const spareNote = (\(n, why\) => \{.*?\};) /); let spare = null; try { spare = m ? eval(m[1]) : null; } catch { spare = null; }
  check("tl-u1 (build 4, F2) the unused-actions note drops the reason's own full stop and adds none after ? or !", !!spare && spare(1, "they wait.") === "1 action is left unused: they wait." && spare(2, "") === "2 actions are left unused: Angel gave no reason." && spare(1, "ok") === "1 action is left unused: ok." && spare(1, "why not?") === "1 action is left unused: why not?" && spare(1, " ... ") === "1 action is left unused: Angel gave no reason." && spare(1, "  ") === "1 action is left unused: Angel gave no reason.", m?.[1]);
  check("pk-u1 (build 4) the Taking Cover line in the packet names no creature as \"it\" and points at the real cover list", !/why: "It is Taking Cover/.test(f) && /why: "Taking Cover now: the standard cover in stealth\.standardCoverFrom comes from that/.test(f) && /stealth = \{[^\n]*standardCoverFrom: coverList/.test(f)); }
{ const f = fs.readFileSync(path.resolve(HERE, "../../scripts/fight.mjs"), "utf8"), m = fs.readFileSync(path.resolve(HERE, "../../scripts/main.mjs"), "utf8");
  const body = name => { const a = f.indexOf(`function ${name}(`); return a < 0 ? "" : f.slice(a, f.indexOf("\n}\n", a)); };
  check("sh-5 with AVS on, coming out of hiding clears its hiding (W6), never only a note; the note names foes only", /avsOn\(\)/.test(body("comeOut")) && /removeOverride/.test(body("comeOut")) && !/decides whether \{they\} still/.test(f) && /if \(!allies && t\.actor\.isAllyOf/.test(body("hiddenFromWho")) && /overrideOf\(t, tok\)/.test(body("hiddenFromWho")));
  check("sh-6 stale hiding is cleared before the packet, before each step's look, after a Step and after a Hide or Sneak; the turn-change sweep is a world setting, on by default",
    f.indexOf("await honestHiding(tok, { both: true })") > 0 && f.indexOf("await honestHiding(tok, { both: true })") < f.indexOf("built = await buildPacket(combat, tok)") && f.indexOf("honestHiding(tok, { both: true }).catch(e => { console.warn") < f.indexOf("look = await lookAgain(combat, now, i, tok)")
      && /step\.do === "step" && result === "next"\) \{ const fixed = await honestHiding/.test(f) && f.indexOf("sneakByRules(msgId, tok)") < f.indexOf("tellStealth(combat, id, tok, kind, get())") && /"honestHiding", \{[^}]*default: true/.test(m) && /sweepHiding\(combat\)/.test(f));
  check("sh-7 a foe's Seek after which it perceives the monster counts in foundBy (u-197)", /action:seek/.test(body("foundBy")) && /HIDDEN\.includes\(stateOf\(by, tok\)\)/.test(body("foundBy")));
  check("sh-8 a cleared override leaves the GM's own validation badge on every GM page (live test 0.51.0)", /removeOverridePair\?\.\(o, tok\.id\)/.test(body("dropFromBadge")) && /isGM/.test(body("dropFromBadge")) && /dropFromBadge\(tok, change\)/.test(m));
  check("sh-9 a Seek result the sweep releases (dim light) still counts in foundBy, and the card names only who had it hidden (live test 0.51.0)", /seekReleased\.set\(/.test(body("honestHiding")) && /seekReleased\.get\(/.test(body("foundBy")) && /HIDDEN\.includes\(c\.was\) && c\.now/.test(body("honestWords"))); }
/* 0.51.1 (u-203): a Raise a Shield from before this turn began has ended by the rules (Darkmoon Vale 2026-12-05) */
{ const f = fs.readFileSync(path.resolve(HERE, "../../scripts/fight.mjs"), "utf8"); let up = null, stale = null;
  try { const a = f.indexOf("const RAISE_EFFECT"), b = f.indexOf("function abilityList("); [up, stale] = new Function(f.slice(a, b) + "; return [shieldUp, staleRaises];")(); } catch (e) { console.error(e); }
  const fx = (t, slug = "raise-a-shield") => ({ id: "e" + t, slug, sourceId: null, _stats: { createdTime: t } });
  const who = (raised, effects) => ({ attributes: { shield: { raised } }, itemTypes: { effect: effects } });
  check("rs-u1 a raise from before the turn began is down; one made this turn, or anything else raising it, is up; without a turn start PF2e's word stands",
    !!up && up(who(true, [fx(100)]), 200) === false && up(who(true, [fx(300)]), 200) === true && up(who(true, [fx(100), fx(300)]), 200) === true
    && up(who(true, []), 200) === true && up(who(true, [fx(100)]), null) === true && up(who(false, [fx(300)]), 200) === false
    && up(who(true, [{ id: "x", slug: null, sourceId: "Compendium.pf2e.equipment-effects.Item.2YgXoHvJfrDHucMr", _stats: { createdTime: 100 } }]), 200) === false
    && up(who(true, [{ id: "n", slug: "raise-a-shield", sourceId: null, _stats: {} }]), 200) === true && stale(who(true, [fx(100), fx(300), fx(50, "other")]), 200).map(e => e.id).join() === "e100" && stale(who(true, [fx(100)]), null).length === 0);
  check("rs-u2 the turn's start goes into each request and its re-plans, the packet, the check and the run, and a stale raise is taken off before raising",
    /since: clock\(\), began: Date\.now\(\), settled/.test(f) && /buildPacket\(combat, tok, \{ began: base\.began \}\)/.test(f) && /began: r\.began \?\? null \}\)/.test(f) && /\.\.\.\(r\.began \? \{ began: r\.began \} : \{\}\)/.test(f)
    && /abilitiesOf\(a, turn\.began \?\? null\)/.test(f) && /abilityList\(actor, req\.began \?\? null\)/.test(f) && /raised: shieldUp\(actor, began\)/.test(f)
    && f.indexOf("const stale = staleRaises(actor, request(combat, id)?.began)") > 0 && f.indexOf("const stale = staleRaises(actor, request(combat, id)?.began)") < f.indexOf("game.pf2e.actions.raiseAShield({ actors: [actor] }))")); }
/* 0.51.2 (dl-1, dl-5, dl-6): drain spells feed their caster, a flier ends its plan with a Fly, the other champion's reactions */
{ const T = await import("../../scripts/turn.mjs"), R = await import("../../scripts/react.mjs");
  check("dl-u1 a drain spell's temporary HP: half or all of the damage taken, rounded down; none for another spell or no damage; the larger kept, never added",
    T.drainGain("vampiric-touch", 38) === 19 && T.drainGain("vampiric-feast", 7) === 3 && T.drainGain("vampiric-maiden", 12) === 12 && T.drainGain("drain-life", 5) === 5
    && T.drainGain("vampiric-exsanguination", 21) === 10 && T.drainGain("fireball", 30) === 0 && T.drainGain("vampiric-touch", 0) === 0 && T.drainGain("vampiric-touch", null) === 0
    && T.drainTemp(0, { a: 19 }) === 19 && T.drainTemp(6, { b: 3 }) === 6 && T.drainTemp(25, { a: 19 }) === 25 && T.drainTemp(5, { a: 7, b: 12 }) === 12 && T.drainTemp(undefined, {}) === 0);
  const req = (steps, log) => ({ steps, log });
  check("dl-u2 a Fly started or moved this round counts as flown; a planned one not yet run, or another step, doesn't",
    T.flownThisRound([req([{ do: "strike" }, { do: "fly" }], { 1: { started: true } })]) && T.flownThisRound([req([], {}), req([{ do: "fly" }], { 0: { moved: { to: [1, 1] } } })])
    && !T.flownThisRound([req([{ do: "fly" }], {})]) && !T.flownThisRound([req([{ do: "stride" }], { 0: { started: true } })]) && !T.flownThisRound([]));
  const fctx = { actions: 3, strikes: [{ id: "claw", name: "Claw", reach: 5 }], targets: { E1: { name: "E1", square: [1, 0], size: 1, elev: 15 } }, me: { square: [0, 0], size: 1, elev: 15 }, speed: 0, flySpeed: 25, cantMove: null,
    route: () => ({ ok: true, route: [[0, 0]], cost: 0 }), waterAt: () => null, waterIn: () => null, pro: undefined };
  let p = T.checkPlan({ steps: [{ do: "strike", item: "claw", target: "E1" }] }, fctx);
  check("dl-u3 a flier whose plan ends in the air with no Fly this round is sent back to Fly", !p.ok && /would fall at the end of/.test(p.reason) && /hover/.test(p.reason), p.reason);
  p = T.checkPlan({ steps: [{ do: "fly", to: [0, 0], height: 15 }, { do: "strike", item: "claw", target: "E1" }] }, fctx);
  check("dl-u4 a hover in the plan keeps it up; a Fly already made this round counts; a landing plan is fine", p.ok
    && T.checkPlan({ steps: [{ do: "strike", item: "claw", target: "E1" }] }, { ...fctx, flownBefore: true }).ok
    && T.checkPlan({ steps: [{ do: "fly", to: [0, 0], height: 0 }] }, fctx).ok
    && T.checkPlan({ steps: [{ do: "strike", item: "claw", target: "E1" }] }, { ...fctx, me: { ...fctx.me, elev: 0 }, targets: { E1: { ...fctx.targets.E1, elev: 0 } } }).ok, p.reason);
  check("dl-u8 a flier that can't Fly now (grabbed, immobilized or restrained; no actions left) isn't sent back for want of one: it falls by the rules (review F2)",
    !/would fall/.test(T.checkPlan({ steps: [{ do: "strike", item: "claw", target: "E1" }] }, { ...fctx, cantMove: "It is grabbed." }).reason ?? "")
    && !/would fall/.test(T.checkPlan({ steps: [] }, { ...fctx, actions: 0 }).reason ?? ""));
  const ally = { isAlly: true, isTarget: false, inAura: true }, self = { isAlly: false, isTarget: true, inAura: true };
  check("dl-u5 Retributive Strike and Liberating Step: an ally damaged with both in the aura, never the champion, never outside it; Selfish Shield: the champion damaged by an enemy in its aura",
    R.fits("retributive-strike", "harm", ally) && !R.fits("retributive-strike", "harm", { ...ally, inAura: false }) && !R.fits("retributive-strike", "harm", self) && !R.fits("retributive-strike", "hit", ally)
    && R.fits("liberating-step", "harm", ally) && R.fits("selfish-shield", "harm", self) && !R.fits("selfish-shield", "harm", { ...self, inAura: false }) && !R.fits("selfish-shield", "harm", ally));
  check("dl-u6 their resistances to all of the damage: 2 + level (Retributive Strike, Liberating Step), 2 + half the level (Selfish Shield); the window says the Strike is the player's",
    R.resistFor("retributive-strike", { level: 6 }).value === 8 && R.resistFor("retributive-strike", { level: 6 }).type === "all-damage" && R.resistFor("liberating-step", { level: 9 }).value === 11
    && R.resistFor("selfish-shield", { level: 7 }).value === 5 && /resistance 8 .*melee Strike.*press Done/.test(R.rxDetail({ slug: "retributive-strike", resist: { value: 8 } }))
    && R.KNOWN["retributive-strike"].pause && !R.KNOWN["selfish-shield"].pause);
  const f = fs.readFileSync(path.resolve(HERE, "../../scripts/fight.mjs"), "utf8"), ah = f.slice(f.indexOf("async function afterHarm("), f.indexOf("async function afterHarm(") + 400);
  check("dl-u7 every harm a step applies goes through the drain check first (before afterHarm's early return), the check gets the Fly already made this round, and the champion rows run in Moment C",
    /^async function afterHarm\([^\n]*\n\s*await drainAfter\(combat, id, i, tok, target, \{ dealt, byHand \}\)/.test(ah) && /flownBefore: flownThisRound\(\[req, \.\.\.Object\.values\(turns\(combat\)\.requests/.test(f)
    && /const RX3 = new Set\(\["retributive-strike", "liberating-step", "selfish-shield",/.test(f) && /log: \{ \[i\]: \{ drain: \{ \[target\.id\]: gain \} \} \}/.test(f));
}
{
  const Tk = await import("../../scripts/turn.mjs"), man = { state: "manual", tookAt: 5 };
  check("0.54.0 (EB-7, EB-36): Play it myself is final: a step's ending keeps its note but not its state, hold or go",
    JSON.stringify(Tk.keepManual(man, { state: "stopped", hold: false, go: false, note: "x", delayed: true, steps: null })) === JSON.stringify({ note: "x" })
    && Tk.keepManual(man, { state: "held", hold: false }) === null && Tk.keepManual(man, { state: "manual", tookAt: 6 }).tookAt === 6
    && Tk.keepManual({ state: "running" }, { state: "done" }).state === "done" && Tk.keepManual(undefined, { state: "ready" }).state === "ready" && Tk.keepManual(man, { note: "y" }).note === "y");
  check("0.54.0 (u-191): an immunity to death or fear effects meets the trait death or fear; mental meets mental; fire meets the fire trait (both a trait and a damage type); nothing else matches",
    Tk.immuneHit(["death-effects"], ["necromancy", "death"]) === "death-effects" && Tk.immuneHit(["fear-effects"], ["emotion", "fear", "mental"]) === "fear-effects"
    && Tk.immuneHit(["mental"], ["mental"]) === "mental" && Tk.immuneHit(["fire"], ["fire"]) === "fire" && Tk.immuneHit(["fire", "poison"], ["cold"]) === null && Tk.immuneHit(undefined, ["fire"]) === null);
  const rq = { a: man, b: { state: "ready" } };
  check("0.54.0 (EB-7): a refusal or nudge written as saveTurns keys leaves a manual request's state alone, and another request's",
    JSON.stringify(Tk.keepManualTurns(rq, { "requests.a.state": "requested", "requests.a.verdict": "v", "requests.a.steps": null, "requests.a.note": "n", "requests.b.state": "done", "requests.a.go": false, "x": 1 })) === JSON.stringify({ "requests.a.note": "n", "requests.b.state": "done", x: 1 })
    && "requests.a.go" in Tk.keepManualTurns(rq, { "requests.a.go": false }) && Tk.keepManualTurns(rq, { "requests.a.state": "manual" })["requests.a.state"] === "manual");
  const f = fs.readFileSync(path.resolve(HERE, "../../scripts/fight.mjs"), "utf8");
  check("0.54.0 (EB-2, EB-8, EB-37): each fight is caught up in its own try; withPackets lets the packet hold go when its work ends; a save resumes with resume: true",
    /for \(const combat of game\.combats\.filter\(c => c\.started\)\) try \{ await catchUp\(combat\); \} catch/.test(f) && /finally \{ releasePackets\(\); \}/.test(f) && !/setTimeout\(\(\) => \{ packetsBuilding/.test(f)
    && (f.match(/doIt\(combat, [a-zA-Z.]+, \{ resume: true \}\)/g) ?? []).length === 5);   /* 5 since 0.57.0 (EB-46: onTokenGone) */
}
{
  const Po = await import("../../scripts/pointout.mjs"), Br = await import("../../scripts/brain.mjs"), Lk = await import("../../scripts/look.mjs"), Bf = await import("../../scripts/brief.mjs");
  const fail = Po.allyResult("a", "roll", { real: [3, 3], total: 5, dc: 20, wrongAt: null });
  check("0.54.0 (EB-11): a failed Point Out with no wrong square free learns nothing (not the real square), and the GM's line says so",
    fail.ok === false && !fail.square && !fail.wrong && /failure: .*learns nothing of where the rogue is\./.test(Po.pointLines([{ ...fail, name: "X" }], { target: "the rogue", real: [3, 3] })[0].text)
    && Po.allyResult("a", "roll", { real: [3, 3], total: 25, dc: 20 }).square.join() === "3,3" && Po.allyResult("a", "roll", { real: [3, 3], total: 5, dc: 20, wrongAt: [4, 4] }).wrong === true);
  const fenced = "```json\n{ \"choice\": \"repent\", \"reason\": \"x\" }\n```";
  check("0.54.0 (EB-12): a fenced choice or look is read as one, as a fenced plan is", Br.isChoice(fenced) && Br.cleanChoice(fenced).choice === "repent" && !Br.isChoice("no json")
    && Lk.isLook("Here: ```json\n{ \"look\": [], \"fits\": [] }\n```") && Br.cleanChoice("nope").ok === false);
  let thrown = null; for (const x of [null, [], { creatures: [null] }, { treasure: [null] }, { notes: [null] }, { bands: [null] }, { bands: [null, 5], creatures: [null, { uuid: "a", name: "A", band: "x" }] }]) { try { Bf.cleanBrief(x); } catch (e) { thrown = e.message; } }
  check("0.54.0 (review of EB-13): a band's leader counted with a dropped row still names the same creature; one naming the dropped row goes",
    JSON.stringify(Bf.cleanBrief({ creatures: [null, { uuid: "a", name: "A", count: 2, band: "x" }, { uuid: "b", name: "B", band: "x" }], bands: [{ name: "x", leader: { row: 2, n: 0 } }] }).bands[0].leader) === JSON.stringify({ row: 1, n: 0, by: "gm" })
    && Bf.cleanBrief({ creatures: [null, { uuid: "a", name: "A", band: "x" }], bands: [{ name: "x", leader: { row: 0, n: 0 } }] }).bands[0].leader?.row !== 0);
  check("0.54.0 (EB-13): cleanBrief never throws on a missing brief or null rows", thrown === null && Bf.cleanBrief({ bands: [null], creatures: [null, { uuid: "a", name: "A", band: "x" }] }).creatures[0].band === "x");
  const f = fs.readFileSync(path.resolve(HERE, "../../scripts/flank.mjs"), "utf8"), bl = fs.readFileSync(path.resolve(HERE, "../../scripts/builder.mjs"), "utf8");
  check("0.54.0 (EB-10, EB-14): the flank helper offers a Step only at 5 ft; entry squares are kept on the map and nothing placed is refused in words",
    /s\?\.ok && \(s\.cost \?\? 5\) <= 5\) return \{ by: "step"/.test(f) && /\.map\(onMap\)/.test(bl) && /if \(!plan\.placed\.length\) throw new Error\("Nothing could be placed/.test(bl) && /if \(!plan\.placed\.length\) warnings\.unshift/.test(bl));
}
{
  /* 0.56.0: the code review's Lows and EB-56 */
  const Mi = await import("../../scripts/minds.mjs"), Bf = await import("../../scripts/brief.mjs");
  const oldB = { creatures: [{ uuid: "a", name: "A", count: 2, band: "x" }, { uuid: "b", name: "B", band: "x" }, { uuid: "c", name: "C", band: "y" }],
    bands: [{ key: "x", name: "X", nameBy: "gm", leader: { row: 0, n: 1, by: "gm" }, nature: { way: { text: "Hers.", by: "gm" }, want: { text: "Angel old.", by: "angel" } },
      plan: { objective: { text: "Hold the gate.", by: "gm" }, jobs: [{ row: 1, text: "Her job.", by: "gm" }, { row: 0, text: "Angel's old job.", by: "angel" }], fallBack: { to: "off", by: "gm" } } },
      { key: "y", name: "Y", nameBy: "gm", leader: { row: 2, n: 0, by: "angel" }, nature: {}, plan: { jobs: [] } }] };
  /* Angel's brief: the rows in another order (C first), band x rewritten, band y left out */
  const nx = { creatures: [{ uuid: "c", name: "C" }, { uuid: "b", name: "B", band: "x" }, { uuid: "a", name: "A", count: 2, band: "x" }],
    bands: [{ key: "x", name: "Raiders", leader: { row: 1, n: 0 }, nature: { way: "Angel's way.", want: "Angel new.", toward: "Angel toward." },
      plan: { objective: "Angel's objective.", jobs: [{ row: 1, text: "Angel's job for B." }, { row: 2, text: "Angel's job for A." }], fallBack: { to: "spot", at: [1, 1] } } }] };
  const m = Mi.mergeBrief(oldB, Mi.stampBrief(nx, "angel"), { by: "angel" }), c = Bf.cleanBrief(m.brief), bx = c.bands.find(b => b.key === "x"), by = c.bands.find(b => b.key === "y");
  check("0.56.0 (EB-56): Angel's brief keeps the GM's band leader (moved with its row), name, nature line, objective, job and fall-back",
    JSON.stringify(bx.leader) === JSON.stringify({ row: 2, n: 1, by: "gm" }) && bx.name === "X" && bx.nature.way.text === "Hers." && bx.plan.objective.text === "Hold the gate."
    && bx.plan.jobs.some(j => j.row === 1 && j.text === "Her job." && j.by === "gm") && bx.plan.fallBack.to === "off" && bx.plan.fallBack.by === "gm");
  check("0.56.0 (EB-56): Angel's own band parts give way to her new ones; what she skipped is reported by band",
    bx.nature.want.text === "Angel new." && bx.nature.toward.text === "Angel toward." && bx.plan.jobs.some(j => j.row === 2 && j.text === "Angel's job for A.") && !bx.plan.jobs.some(j => /old job/.test(j.text))
    && m.skipped.some(s => s.band === "x" && ["name", "leader", "way", "objective", "job r1", "fallBack"].every(k => s.lines.includes(k))));
  check("0.56.0 (EB-56): a band the new brief leaves out is kept, its rows and leader moved with them",
    by && by.leader?.row === 0 && c.creatures[0].band === "y");
  const g = Mi.mergeBrief(oldB, Mi.stampBrief({ ...nx, bands: [{ key: "x", name: "X", nature: { way: { text: "Dictated.", by: "gm" } } }] }, "angel"), { by: "angel" });
  check("0.56.0 (EB-56): a band part the brief stamps as the GM's is written as hers; the GM's own brief and force replace as before",
    Bf.cleanBrief(g.brief).bands.find(b => b.key === "x").nature.way.text === "Dictated."
    && Mi.mergeBrief(oldB, nx, { by: "gm" }).brief.bands === nx.bands && Mi.mergeBrief(oldB, nx, { by: "angel", force: true }).brief.bands === nx.bands);
  { const sv = Bf.cleanBrief({ creatures: [{ uuid: "Compendium.x.Actor.a", name: "A", count: 2, band: "x" }, { uuid: "Compendium.x.Actor.b", name: "B", band: "x" }],
      bands: [{ key: "x", name: "X", leader: { row: 0, n: 1 }, nature: { way: "Hers." }, plan: { jobs: [] } }] });
    const st = Mi.stampBrief(sv, "gm"), r3 = Mi.mergeBrief(st, Mi.stampBrief({ creatures: [{ uuid: "Compendium.x.Actor.b", name: "B", band: "x" }, { uuid: "Compendium.x.Actor.a", name: "A", count: 2, band: "x" }], bands: [{ key: "x", leader: { row: 0, n: 0 } }] }, "angel"), { by: "angel" });
    const x3 = Bf.cleanBrief(r3.brief).bands.find(b => b.key === "x");
    check("0.56.0 (live test): a saved brief's rows (adjust \"\") match Angel's rows that leave adjust out, so the GM's leader moves with its row",
      x3?.leader?.row === 1 && x3.leader.by === "gm", JSON.stringify({ x3, sk: r3.skipped })); }
  const Br2 = await import("../../scripts/brain.mjs"), Lk2 = await import("../../scripts/look.mjs"), Rt2 = await import("../../scripts/route.mjs"), Pn = await import("../../scripts/pronoun.mjs"), R2 = await import("../../scripts/react.mjs");
  { const o2 = { creatures: [{ uuid: "a", name: "A", band: "x" }, { uuid: "b", name: "B", band: "x" }, { uuid: "c", name: "C", band: "z" }],
      bands: [{ key: "x", name: "X", leader: { row: 1, n: 0, by: "gm" }, second: { row: 0, n: 0, by: "gm" }, nature: {}, plan: { jobs: [] } }, { key: "z", name: "Z", nature: { way: { text: "Old.", by: "gm" } }, plan: { jobs: [] } }] };
    const n2 = { creatures: [{ uuid: "a", name: "A", band: "x" }, { uuid: "b", name: "B", band: "w" }, { uuid: "c", name: "C", band: "" }], bands: [{ key: "x", name: "X", leader: { row: 0, n: 0 } }, { key: "w", name: "W" }] };
    const r2 = Mi.mergeBrief(o2, Mi.stampBrief(n2, "angel"), { by: "angel" }), c2 = Bf.cleanBrief(r2.brief), x2 = c2.bands.find(b => b.key === "x");
    check("0.56.0 (review of EB-56): a GM leader whose row moved to another band gives way and is reported lost; Angel's leader on the GM's second is refused, the second kept",
      x2.leader === null && x2.second?.row === 0 && r2.skipped.some(k => k.band === "x" && k.lines.includes("leader") && k.lines.some(l => /^leader \(lost/.test(l))), JSON.stringify({ x2, sk: r2.skipped }));
    check("0.56.0 (review of EB-56): a row Angel takes out of its band (band \"\") leaves it, and an old band no row is in any more is dropped, not kept empty",
      c2.creatures[2].band === "" && !c2.bands.some(b => b.key === "z"), JSON.stringify(c2.bands.map(b => b.key))); }
  check("0.56.0 (review): a cut-off plan is still read as cut off (no inner step taken for the plan); \"it/its\" is the pick it",
    (Br2.parseLoose('{"steps":[{"do":"stride","to":[1,2]},{"do":"str') === undefined) && Mi.cleanLine("pronoun", "it/its").pick === "it");
  check("0.56.0 (EB-45): parseLoose takes the first balanced object: a plan followed by prose with a brace, or by a second object",
    Br2.parseLoose('{"steps":[{"do":"none"}]} and then {this}')?.steps?.[0]?.do === "none" && Br2.parseLoose('Plan: {"a":1} {"b":2}')?.a === 1 && Br2.parseLoose('x {"s":"a } in a string"} y')?.s === "a } in a string" && Br2.parseLoose("nothing") === undefined);
  let threw = null; try { Br2.pickEvent([null, { seq: 3 }], 0); Br2.cleanPlan({ steps: [{ do: Object.create(null) }] }); Br2.cleanPlan({ steps: [{ do: "strike", item: Object.create(null) }] }); } catch (e) { threw = e.message; }
  check("0.56.0 (EB-27): pickEvent skips a null event; cleanPlan refuses, never throws on, an object with no prototype", threw === null && Br2.pickEvent([null, { seq: 3 }], 0)?.seq === 3
    && Br2.cleanPlan({ steps: [{ do: "strike", item: Object.create(null) }] }).ok === false, threw);
  check("0.56.0 (EB-45): checkPlan refuses a step kind that is an inherited name, and a context with no actions",
    checkPlan({ steps: [{ do: "constructor" }] }, { actions: 3 }).ok === false && /how many actions/.test(checkPlan({ steps: [{ do: "strike", item: "x", target: "E1" }] }, {}).reason ?? ""));
  const nm = Bf.cleanBrief({ creatures: [{ uuid: "a", name: "A" }] }), mis = Bf.cleanBrief({ mood: "ambsuh", creatures: [{ uuid: "a", name: "A" }] });
  check("0.56.0 (EB-52): with no mood, or a misspelled one, the creatures start as the ambush the brief keeps (hidden), not alert",
    nm.mood === "ambush" && nm.creatures[0].state === "hidden" && mis.creatures[0].state === "hidden" && Bf.cleanBrief({ mood: "patrol", creatures: [{ uuid: "a", name: "A" }] }).creatures[0].state === "alert");
  check("0.56.0 (EB-27): a junk party level is no level set; true is no XP; a note far off any map has no square",
    Bf.cleanBrief({ partyLevel: "junk", partyLevelSet: true }).partyLevelSet === false && Bf.cleanBrief({ partyLevel: 3, partyLevelSet: true }).partyLevelSet === true
    && Bf.cleanBrief({ claimedXP: true }).claimedXP === null && Bf.cleanBrief({ claimedXP: "40" }).claimedXP === 40
    && Bf.cleanBrief({ notes: [{ at: [-50, 1e9], anchor: "x" }] }).notes[0].at === null && Bf.cleanBrief({ notes: [{ at: [3, 4] }] }).notes[0].at.join() === "3,4");
  const she = Pn.formsOf(Mi.cleanLine("pronoun", "she/her")), th = Pn.formsOf(Mi.cleanLine("pronoun", { pick: "other", text: "they / them" }));
  check("0.56.0 (EB-51): a pronoun line written as a pick's own words is that pick: \"she/her\" writes \"her notebook\", \"they/them\" agrees as plural",
    Mi.cleanLine("pronoun", "she/her").pick === "she" && Pn.pro("{They} {keeps|keep} {their} notebook.", she) === "She keeps her notebook." && Pn.pro("{They} {keeps|keep} {their} notebook.", th) === "They keep their notebook."
    && Mi.cleanLine("pronoun", "xe/xem").pick === "other" && Pn.otherForms("xe/xem").their === "xyr" && Pn.pickOf("she/him") === null);
  check("0.56.0 (EB-27): an imported library file with a null entry is read, the null left out", Mi.importPlan([], { what: "minds-library", schema: 1, entries: [null, { type: "kind", name: "Goblin", key: "kind:goblin", lines: {} }] }).ok === true);
  check("0.56.0 (EB-51): a dated model id keeps its version, not the date", Rt2.modelName("claude-sonnet-4-20250514") === "Sonnet 4" && Rt2.modelName("claude-opus-5-5") === "Opus 5.5" && Rt2.modelName("claude-opus-4-1-20250805") === "Opus 4.1");
  const ebook = { a: { k: "block", a: "M3" }, b: { k: "heal", a: "M4" } }, enames = { M3: "Valeros" };
  check("0.56.0 (EB-49): an escaped monster's line about a party member labelled M is kept (the side comes from nameOf, never the letter)",
    Lk2.escapeLines(ebook, { rung: 4, nameOf: l => enames[l] ?? null }).some(x => /Valeros/.test(x.text)) && !Lk2.escapeLines(ebook, { rung: 4, nameOf: l => enames[l] ?? null }).some(x => /M4/.test(x.text)));
  const ht = { labels: {}, requests: { a: { round: 1, combatantId: "cG", tokenId: "tG", turnOf: "cH", state: "done", steps: [], log: {}, labels: {}, reaction: { by: "tH", gate: "falling", kind: "fell", falling: "Spiteful Bite", strike: "Jaws" } } } };
  const hn = historyOf(ht, { round: 1, turn: 0, current: "cH", order: [{ id: "cH", name: "Hero", npc: false }, { id: "cG", name: "Goblin", npc: true }] }, { tH: "Hero", tG: "Goblin" }, {}).flatMap(r => r.turns.map(x => x.name)).join(" | ");
  check("0.56.0 (EB-47): the History names a strike as a monster falls by its ability, not \"a Reactive Strike\"", /Spiteful Bite on going down, on Hero's turn \(at Hero\)/.test(hn) && !/Reactive Strike/.test(hn), hn);
  const thy = { they: "they", them: "them", their: "their", theirs: "theirs", themself: "themself", plural: true };
  check("0.56.0 (EB-28): Curse of Recoil's line is in the monster's own pronoun; with none it reads \"its\" as before",
    /The kobold fails at their Will save, so their ranged attack takes -1 \(status\); they are off-guard/.test(R2.curseWords("curse-of-recoil", "The kobold", 1, "Aur", thy)) && /fails at its Will save/.test(R2.curseWords("curse-of-recoil", "Kobold", 1, "Aur")));
}
/* ---- 0.57.0: the code review's remaining Lows ---- */
{ const Pn = await import("../../scripts/pronoun.mjs"), she = Pn.formsOf("she");
  const dir = path.resolve(HERE, "../../scripts"), stray = fs.readdirSync(dir, { recursive: true }).filter(f => String(f).endsWith(".mjs")).flatMap(f => Pn.strayMarkers(fs.readFileSync(path.join(dir, String(f)), "utf8")).map(m => `${f}: ${m}`));
  check("0.57.0 (EB-27): no stray pronoun marker in the module's text", !stray.length, stray.join(", "));
  check("0.57.0 (EB-27): the stray-marker test finds {Him}, {is|are|3} and {{they}}, not a marker, a link's label or a template",
    Pn.strayMarkers("a {Him} b {is|are|3} c {{they}}").length === 3 && !Pn.strayMarkers("{They} {is|are} {their2} {has|have|2} @UUID[x]{Grabbed} ${name}").length);
  { const Pc = await import("../../scripts/perceive.mjs"), two = Pc.healthEntries(null, "Dead, Unharmed");
    check("0.57.0 (EB-27): a two-word health list reads Hurt between its ends", two.entries.length === 0 && Pc.healthWord({ value: 5, max: 10 }, two) === "Hurt" && Pc.healthWord({ value: 10, max: 10 }, two) === "Unharmed" && Pc.healthWord({ value: 0, max: 10 }, two) === "Dead"); }
  { const Mr = await import("../../scripts/mapread.mjs"), cols = 4, rows = 4, costs = new Array(16).fill(0), occ = new Array(16).fill(false); costs[5] = 2;
    const base = { cols, rows, costs, occupied: occ, entrySquares: [[0, 3]] }, rubble = Mr.buildModel({ ...base, water: new Array(16).fill(false) }), water = Mr.buildModel({ ...base, water: costs.map(c => c === 2) }), old = Mr.buildModel(base);
    check("0.57.0 (EB-19): greater difficult ground that isn't water takes a walker; deep water only a swimmer; no water grid keeps the old rule",
      rubble.fits(1, 1) && !water.fits(1, 1) && water.fits(1, 1, 1, { swim: true }) && !old.fits(1, 1) && old.fits(1, 1, 1, { swim: true })); }
  { const Bl = await import("../../scripts/bandlib.mjs"), Pm = await import("../../scripts/party.mjs");
    const mute = { system: { details: { languages: { value: ["common", "goblin"], details: "can't speak any language" } } } }, talk = { system: { details: { languages: { value: ["common"], details: "" } } } };
    check("0.57.0 (EB-50): a creature that can't speak understands its languages and speaks none", Bl.langsOf(mute).length === 2 && !Bl.spokenLangsOf(mute).length && Bl.cantSpeak(mute) && Bl.spokenLangsOf(talk).join() === "common" && !Bl.cantSpeak(talk) && !Bl.cantSpeak({}) && Bl.cantSpeak({ system: { details: { languages: { value: [], details: "Common (cannot speak)" } } } }));
    let threw = null; let r; try { r = [Pm.applyPartyLines({}, "fights hard"), Pm.applyPartyLines({}, 7), Pm.applyPartyLines({}, null)]; } catch (e) { threw = e; }
    check("0.57.0 (EB-50): applyPartyLines with a string, a number or null changes nothing and never throws", threw === null && r.every(x => !Object.keys(x.lines).length && !x.skipped.length)); }
  { const Mv = await import("../../scripts/move.mjs");
    /* a 100 by 100 field; the square [90, 90] walled in on all four sides; a budget of 25 ft cuts the search long before the target */
    const box = (a, b) => { const [ax, ay] = a, [bx, by] = b; return (ax === 90 && ay === 90) !== (bx === 90 && by === 90); };
    const Big = wall => ({ cols: 100, rows: 100, terrain: () => 0, blocked: () => false, creature: () => null, wall });
    const shut = Mv.findRoute({ from: [5, 5], to: [90, 90], budget: 25 }, Big(box)), open = Mv.findRoute({ from: [5, 5], to: [90, 90], budget: 25 }, Big(() => false));
    check("0.57.0 (EB-28): a square walled in on a large map is no way there; an open one is far", shut.why === "noway" && open.why === "far" && /no way to \[90, 90\]/.test(Mv.routeWords(shut, [90, 90], 25)), JSON.stringify([shut.why, open.why])); }
  check("0.57.0 (EB-27): a marker in capitals gives capitals", Pn.pro("{THEY} {IS|ARE} here; {They} {is|are}.", she) === "SHE IS here; She is.");
}
console.log(`${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
