/* Hooks, settings, the left-bar group and the API. The work is in builder.mjs (Foundry) and the pure files. */
import { calmSaves } from "./calm.mjs";
import { linkArt } from "./monsterart.mjs";
import { lightsAsTheyAre, mendSight, resee, watchLights } from "./sightmend.mjs";
import { ID, build, clear, dropIndexes, findCreatures, markDrawn, markReady, nextToParty, place, prepare, readMap, submitBrief, summary, tidOf } from "./builder.mjs";
import { BuildApp, askClear, askReplace } from "./ui/build.mjs";
import { TurnsApp } from "./ui/turns.mjs";
import { HistoryApp, onPreDeleteCombat, saveHistory, scoreNow, tableZone } from "./ui/history.mjs";
import { TIME_TOKEN } from "./history.mjs";
import { onReactionPrompt, reopenAsks } from "./ui/react.mjs";
import { drawChip, registerChip } from "./ui/chip.mjs";
import { drawHand, redrawHand, refreshHand } from "./ui/hand.mjs";
import { addStyle, registerPlaces } from "./ui/frame.mjs";
import { onTurnDing, registerDing } from "./ui/ding.mjs";
import { onHurtChange, onTokenDrawn, registerHurt } from "./ui/hurt.mjs";
import { onAnnounceCard, onAnnounceTurn, onUnharmed, registerAnnouncer } from "./announce.mjs";
import { refreshSaves } from "./ui/saves.mjs";
import { besideSoon, coverReady, drawHeroHit, onHeroCard, onHeroHit, heroPut, registerTable, seenFresh, seenSoon, deadUnder, hidByHand } from "./table.mjs";
import { MindsApp, openLibrary, redrawLibrary } from "./ui/minds.mjs";
import { LINES, MIND_SCHEMA } from "./minds.mjs";
import { bandOf, bandViews, joinBand, removeBand, setBand } from "./bandlib.mjs";
import { hasMarker, pro } from "./pronoun.mjs";
import { natureFor, naturesInfo, naturesPut, dropLibraryCache, dropOwn, giveOwn, kindFacts, libraryEntries, libraryExport, libraryGet, libraryImport, libraryPut, libraryRemove, mindLayers, mindOf, mindRows, pronounOf, rowProfile, setLines, partyAnswer, partyEnsure, partyEntries, partyFor, partyLost, partyRecords, partyRelink, partySet, partySuggest } from "./library.mjs";
import { partyGoal, setPartyGoal, hidingAtOnce, onHidingWritten, backGone, onHandCard, onHandSaves, markHand, beforeFallen, onHurt, onSpatOut, reactionReady, onKeptUp, onStayedUp, onGamePause, markWrong, clearEscape, dropFightFx, noteBeat, bandLog, bandLogWords, giveOrder, onRenderOrder, orderCard, orderPreview, setHearCall, acceptYield, backInFight, gmSpeak, onRenderSay, prisonerList, refuseYield, speakPreview, yieldedList, answerCommand, checkSides, commandList, dropBeliefs, onSideChange, pointCard, sideList, apiAlive, apiSpend, apiWanted, endTurn, endTurnState, fightRoute, fixRoute, fleeAllowed, setFlee, handOff, modelOf, playerBack, setApiNote, setModelPick, setRoute, wakeAngel, acceptEscapeLines, answerLook, dismissLook, escapeOffers, lookNow, startOf, wakeOnHarm, applyDamageWrap, dropFromBadge, onFallen, onTokenGone, onOwedCard, onOwedCardUpdate, onOwedItem, onOwedMove, onOwedFallen, onPreTokenGone, barriersOf, clearBarriers, readiedNow, readyAct, removeBarrier, markUnseen, maskUnseen, chooseFor, onReactionCard, partyReactors, setReactionUsed, doReaction, skipReaction, openReactions, onRegionAsk, onTokenMoved, onActionCard, onItemHands, onConditionGone, onConditionGained, askAngel, changePlan, onSocket, noteReactionRoll, busy, untickParty, checkOnly, keepTurn, saveTurn, noteChange, currentRequest, doIt, fightState, hold, onCombatUpdate, onTurnHandedOn, onCombatGone, onCreateMessage, onMessageUpdate, onPreCreateMessage, onRenderMessage, onRunnerReady, onRunnerChanged, onTokenFlag, onMemoryCard, onMemoryUpdate, onMemoryGone, onMemoryHp, notebookOf, previewRemember, rememberAdd, rememberCross, perceived, playMyself, askAgain, reportFailure, rollFor, submitPlan, waitForEvent, watchStalls, onRiderSave, ridersMissed, onSummonAsk, onPlayerSeek, checkEmpty, clearAreas, acceptOver, acceptTicked } from "./fight.mjs";
import { answerRoom, dropMyRoomAsks, roomPending, showRoomPicture } from "./roomask.mjs";
import { answerAsk, askPending, askTool } from "./askangel.mjs";
import { onPartyCard, onPartyTurn, partyRecordOf } from "./partyrec.mjs";
import { PARTY_LINES } from "./party.mjs";

const CONTROL = "encounters", apps = new Map(), mindsApps = new Map(); let turnsApp = null, historyApp = null, historyTimer = null, turnsTimer = null;
/* the history window fills in live; many flag writes come in a burst during a turn, so one redraw per quarter second */
const redrawHistory = () => { if (!historyApp?.rendered || historyTimer) return; historyTimer = setTimeout(() => { historyTimer = null; if (historyApp?.rendered) historyApp.render(); }, 250); };
const openHistory = () => { if (!game.user.isGM) return; historyApp ??= new HistoryApp(); historyApp.render(true); };   /* 0.55.0 (EBS-17): the GM's window only */
/* The Monster Turns window shows the fight on the scene this browser is looking at, so it redraws when that scene, its fight or a ticked box changes. */
/* one redraw per tenth of a second (0.39.10): a monster's step writes the fight's flag several times in a burst, and each write drew the whole card again */
const renderTurns = () => { if (!turnsApp?.rendered || turnsTimer) return; turnsTimer = setTimeout(() => { turnsTimer = null; if (turnsApp?.rendered) turnsApp.render(); }, 100); };
const redrawTurns = () => { renderTurns(); redrawHistory(); redrawChip(); };
/* the player's reaction chip (0.27.0): drawn again whenever a fight, its creatures or its reaction boxes change; never on a GM's page */
/** A condition that stops reactions came or went (0.67.2): the chip and the party's boxes say so at once, on every page. */
const STOPS_REACTING = ["paralyzed", "petrified", "unconscious", "stunned", "confused"];
const onConditionShown = item => { if (item?.type === "condition" && STOPS_REACTING.includes(item.slug) && game.combats.some(c => c.started && c.combatants.some(x => x.actor?.uuid === item.parent?.uuid))) redrawTurns(); };
const redrawChip = () => { try { drawChip(); } catch (e) { console.warn(`${ID} | chip`, e); } };
Hooks.once("init", () => {
  try { linkArt(); } catch (e) { console.warn(`${ID} | monster pictures`, e); }   /* 0.84.0: before Foundry reads its art lists; a fault here never stops the settings below */
  game.settings.register(ID, "partySize", { name: "Party size for balance", hint: "How many PCs threat is worked out for. The campaign's rules say how many; PF2e's Low budget differs from the published one away from 4.", scope: "world", config: true, type: Number, default: 4 });
  game.settings.register(ID, "applyMonsterDamage", { name: "Apply monster damage automatically", hint: "A monster's hit changes HP at once, with PF2e's undo card. Off: damage is rolled and you apply it from the card.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(ID, "autoGoesOn", { name: "Auto goes on past what is left to you", hint: "On Auto, a power with something the Runner can't do itself no longer stops the turn: what is left stays as a line on the card, and the monster goes on with its next action and ends its turn.", scope: "world", config: true, type: Boolean, default: true });
  registerTable(); registerHurt(); registerAnnouncer();
  game.settings.register(ID, "handReactions", { name: "Ask the party's reactions when you play a monster by hand", hint: "In a fight, when a monster's attack you roll yourself hits, or its damage or spell is rolled, the players whose reactions fit are asked, and the damage card waits for them. Off: only the monsters Angel runs set those questions off.", scope: "world", config: true, type: Boolean, default: true });
  /* 0.79.0: natures, the words themselves; useNatures, her off switch */
  const mindsRedraw = () => { for (const app of mindsApps.values()) if (app.rendered && !app.dirty) app.render(); };
  game.settings.register(ID, "compareSquares", { scope: "world", config: false, type: Boolean, default: true });   /* 0.86.0: off by script, monsters are told of squares as in 0.85.0 */
  game.settings.register(ID, "weighThird", { scope: "world", config: false, type: Boolean, default: true });   /* 0.86.0: a weak third Strike is called so and asked about once; off = as in 0.85.0 */
  game.settings.register(ID, "spareFallen", { scope: "world", config: false, type: Boolean, default: true });   /* 0.86.0 (Rhea, 2026-12-29): no monster picks someone who is down; off = its mind decides, as before */
  game.settings.register(ID, "easyTurns", { name: "Play easy turns without asking Angel", hint: "A plain turn of a healthy goblin (someone in reach to stab, nobody hidden, no orders or special powers in play) is played at once by the module's own rules and costs nothing; every other turn is still thought through. The History says which. Off: every turn is thought through.", scope: "world", config: true, type: Boolean, default: false });   /* 0.87.0 (matrix.mjs) */
  game.settings.register(ID, "natures", { scope: "world", config: false, type: Object, default: {}, onChange: mindsRedraw });
  game.settings.register(ID, "useNatures", { name: "Monsters play by their written natures", hint: "A monster whose book entry has been written up as a nature (what it wants, whom it goes for, when it gives up) thinks with it. Anything you or Angel wrote for a monster in Monster Minds or its library comes first. Off: monsters think as they did before, from their stat block and your words alone; a monster given its own profile meanwhile keeps the lines it was given.", scope: "world", config: true, type: Boolean, default: true, onChange: mindsRedraw });
  /* a sleeping monster's wake check (0.41.0, F-3): the DC of a fight's noise. PF2e names no number; 10 is the Simple DC for an untrained task, Angel's
     pick that a fight next to it is easy to hear (a quiet party uses its own Stealth DCs instead) */
  game.settings.register(ID, "wakeNoiseDC", { name: "Noise DC to wake a sleeping monster", hint: "A monster that starts Asleep rolls Perception at the start of each of its turns against this DC once the fight has made noise (an attack, damage or a spell); before that, against the lowest Stealth DC of its foes. Damage, healing or an ally's Interact also wake it.", scope: "world", config: true, type: Number, range: { min: 5, max: 40, step: 1 }, default: 10 });
  game.settings.register(ID, "roomByAngel", { name: "Angel picks the room at Preview", hint: "On a map with several rooms (spaces bounded by walls and doors), Preview starts in the builder's own pick and asks Angel, through the bridge's API worker, which room the creatures would really be in; Angel's pick replaces it unless you have clicked a room yourself. A cent or two a build on the API. Off: the builder's pick, which you can still change.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(ID, "askModel", { name: "Ask Angel's model", hint: "Which model answers the Build window's Ask Angel box through the bridge's API worker: Sonnet (a few cents an ask), Opus (about twice that) or Fable (about four times). Each answer shows what it cost.", scope: "world", config: true, type: String, choices: { sonnet: "Sonnet", opus: "Opus", fable: "Fable" }, default: "sonnet" });
  game.settings.register(ID, "autoPause", { name: "Pause between a monster's actions (seconds)", hint: "With a monster's Auto ticked, how long to wait after each action before the next, so each roll can be followed. Without Auto, each press of the main button does one action.", scope: "world", config: true, type: Number, range: { min: 0, max: 15, step: 0.5 }, default: 3 });
  game.settings.register(ID, "reactionTimer", { name: "Time to answer a reaction (seconds)", hint: "When a monster's action lets a player react (Reactive Strike and the like), how long the question on their screen waits before the reaction passes. 0: no countdown; the turn waits for them or your Skip the rest. Reactions you answer on your own card have no countdown.", scope: "world", config: true, type: Number, range: { min: 0, max: 60, step: 5 }, default: 20 });
  /* 0.51.0 (Rhea, 2026-12-04, 11:09 PM Eastern: "Yes, on by default"): stale hiding cleared for everyone at each turn change, with Visioner's
     automatic visibility on */
  game.settings.register(ID, "honestHiding", { name: "Clear stale hiding at each turn", hint: "With PF2e Visioner's automatic visibility on: at every turn change in a fight, and at once when somebody moves, anyone (monster or character) still hidden or undetected from a creature they no longer have cover or concealment from becomes seen again, as Hide and Sneak say, so you don't need Visioner's badge for it. A Seek, stealth initiative, Hide or Sneak that left someone seen where the senses can't see them is put right too. Anything you set yourself in Visioner's manager is left alone. Angel's own monsters are always kept true, whatever this says.", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(ID, "mendSight", { name: "Put Visioner's sight right", hint: "With PF2e Visioner's automatic visibility on: past an edge a hero and a monster see each other or neither does, an ambush from a far darkness can go unnoticed, and hiding ends as soon as it should. The rest stays as Visioner has it; it needs Visioner 8.18.6 or newer. Off: Visioner as it comes.", scope: "world", config: true, type: Boolean, default: true, onChange: () => resee() });
  game.settings.register(ID, "runner", { name: "Account that runs monster turns", hint: "The GM account whose page carries out monster turns: its name, exactly. It targets for real on its own account, so yours are never touched. If it's offline, turns wait and the card says so.", scope: "world", config: true, type: String, default: "Angel Bridge", onChange: () => { onRunnerChanged(); redrawTurns(); } });   /* 0.59.0 (EB-29): a new runner picks up the fights once the old page's step is done */
  /* who is thinking for the monsters: the chat's generation and when it last asked for an event. A newer chat retires an older one. */
  game.settings.register(ID, "brain", { scope: "world", config: false, type: Object, default: { generation: 0, at: 0 }, onChange: () => { redrawTurns(); } });
  /* when the thinker last asked, on the server clock: its own setting, so a wait renewing it never writes the generation back (a page's copy of
     "brain" can be a moment old, and an old chat renewing it just after a new chat's hello would undo the takeover) */
  game.settings.register(ID, "brainAt", { scope: "world", config: false, type: Number, default: 0, onChange: () => { redrawTurns(); } });
  /* the world launch that time was written in: the server clock restarts at every launch, so a time from another launch never counts (0.23.0) */
  game.settings.register(ID, "brainLaunch", { scope: "world", config: false, type: String, default: "", onChange: () => { redrawTurns(); } });
  /* the API route (0.31.0): the route a new fight starts on (each fight's own is on its Combat flag, her "Thinks by" list); the API thinker's own
     generation, listening time and launch, apart from the chat's so neither retires the other; the bridge worker's note (why it stopped, or no key);
     and Wake Angel's latest press, which the worker looks for every few seconds */
  game.settings.register(ID, "defaultRoute", { name: "Angel thinks by (new fights)", hint: "Who thinks for the monsters Angel runs when a fight starts: the Claude API through the bridge (Opus, Sonnet for mindless ones that don't lead a band or cast spells well above the party), a chat through the bridge, or nobody. Each fight can be switched on Monster Turns. If the API can't plan a turn it goes to a listening chat, then to you.", scope: "world", config: true, type: String, choices: { api: "The API (through the bridge)", chat: "A chat", off: "Off: I play them" }, default: "api", onChange: () => { redrawTurns(); } });
  game.settings.register(ID, "apiBrain", { scope: "world", config: false, type: Object, default: { generation: 0, at: 0 }, onChange: () => { redrawTurns(); } });
  game.settings.register(ID, "apiBrainAt", { scope: "world", config: false, type: Number, default: 0, onChange: () => { noteBeat(); redrawTurns(); } });
  game.settings.register(ID, "apiBrainLaunch", { scope: "world", config: false, type: String, default: "", onChange: () => { redrawTurns(); } });
  game.settings.register(ID, "apiNote", { scope: "world", config: false, type: Object, default: {}, onChange: () => { redrawTurns(); } });
  game.settings.register(ID, "apiWake", { scope: "world", config: false, type: Object, default: {}, onChange: () => { redrawTurns(); } });
  registerChip();   /* where each player put their reaction chip, per browser (0.27.0) */
  registerPlaces();   /* where each window was last, per browser (0.68.0) */
  /* the main button of Monster Turns from the keyboard (0.68.0): N for next, changed in Configure Controls; the button shows the key it has */
  game.keybindings.register(ID, "mainStep", { name: "Monster Turns: do the next step", hint: "Presses the main button of the Monster Turns window while it is open and the button is lit.", editable: [{ key: "KeyN" }], restricted: true, onDown: () => turnsApp?.pressMain() ?? false });
  /* 0.70.0 (F12): the table's time zone, learned at the first save of a history, and the clock times on saved pages told in each reader's own */
  game.settings.register(ID, "historyZone", { scope: "world", config: false, type: String, default: "" });
  CONFIG.TextEditor?.enrichers?.push({ pattern: TIME_TOKEN, enricher: async m => { const d = new Date(Number(m[1])), el = document.createElement("span"); el.className = "leb-time"; el.textContent = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }); el.dataset.tooltip = d.toLocaleString(); return el; } });
  registerDing();   /* the turn sound, on or off per browser (0.52.0) */
  mendSight();   /* before Visioner's first look at a scene */
  game.settings.register(ID, "treasure", { scope: "world", config: false, type: Object, default: { manual: {}, builds: {} } });
});
/* Monster Minds (0.24.0): one window per scene; it redraws when the scene's brief or a token's own profile changes, unless she is in the middle of an edit */
function openMinds(scene = canvas.scene) { if (!scene || !game.user.isGM) return null; let app = mindsApps.get(scene.id); if (!app) { app = new MindsApp(scene); mindsApps.set(scene.id, app); } app.render(true); return app; }
const redrawMinds = scene => { const app = scene && mindsApps.get(scene.id); if (app?.rendered && !app.dirty) app.render(); };
const onLibraryPage = page => { if (!page?.parent?.getFlag?.(ID, "mindsLibrary")) return; dropLibraryCache(); redrawLibrary(); for (const app of mindsApps.values()) if (app.rendered && !app.dirty) app.render(); };
/* pressed again while the window is open, it comes to the front: it used to be made anew, and an encounter not placed yet was gone (0.67.2) */
function openBuild() { const scene = canvas.scene; if (!scene) return; const old = apps.get(scene.id); if (old?.rendered) { old.again().catch(e => ui.notifications.error(e.message)); return; } const app = new BuildApp(scene); apps.set(scene.id, app); app.render(true); }
const guard = fn => () => { const s = canvas.scene; if (!s) return; fn(s).catch(e => { ui.notifications.error(e.message); console.error(e); }); };
Hooks.on("getSceneControlButtons", controls => {
  if (!game.user.isGM) return;
  addStyle("leb-tools", `#scene-controls-tools button[data-tool="clearBuild"]{margin-top:1rem}`);   /* the one tool that takes things away sits apart */
  /* "Fights" (0.68.0; Rhea's pick of 2026-12-22): our fight tools of every mod in one list, by how often they are pressed. Conditions Manager puts its
     Timers at 3 and Recall Knowledge its card at 4. The select tool needs `interaction` and `control`, as Foundry's own has: without them no token can
     be clicked or selected while this group is open. */
  controls[CONTROL] = { name: CONTROL, title: "Fights", icon: "fa-solid fa-dragon", layer: "tokens", order: (controls.notes?.order ?? 10) + .6, activeTool: "select",
    tools: {
      select: { name: "select", title: "Select tokens", icon: "fa-solid fa-expand", order: 1, interaction: true, control: true },
      turns: { name: "turns", title: "Monster Turns", icon: "fa-solid fa-list-check", button: true, order: 2, onChange: () => { turnsApp ??= Object.assign(new TurnsApp(), { onBuild: openBuild }); turnsApp.render(true); } },
      build: { name: "build", title: "Build an encounter", icon: "fa-solid fa-hammer", button: true, order: 5, onChange: () => openBuild() },
      replace: { name: "replace", title: "Re-place the build", icon: "fa-solid fa-people-arrows", button: true, order: 6, onChange: guard(askReplace) },
      journal: { name: "journal", title: "This build's journal", icon: "fa-solid fa-book-open", button: true, order: 7, onChange: () => { const id = canvas.scene?.getFlag(ID, "build")?.entry; const e = id && game.journal.get(id); if (e) e.sheet.render(true); else ui.notifications.info(canvas.scene?.getFlag(ID, "build") ? "This build's journal has been deleted." : "This map has no build."); } },
      minds: { name: "minds", title: "Monster Minds", icon: "fa-solid fa-chess-knight", button: true, order: 8, onChange: () => { openMinds(); } },
      library: { name: "library", title: "Minds Library", icon: "fa-solid fa-book-skull", button: true, order: 9, onChange: () => { openLibrary(); } },
      clearBuild: { name: "clearBuild", title: "Clear this build", icon: "fa-solid fa-trash", button: true, order: 20, onChange: guard(askClear) }
    } };
});
/* a redraw makes any earlier read stale */
/* canvasReady goes through Hooks.call, so a handler returning false stops every later module's handler. No handler here returns anything,
   except two on purpose: `activateNote` (false opens a clue's page instead of the journal) and `preDeleteCombat` (false only to ask Save or Discard first). */
Hooks.on("lythara-survey-sheet.encounterDrawn", scene => { markDrawn(scene); });
Hooks.on("canvasReady", c => { markReady(c.scene?.id); redrawTurns(); });
/* a party member's ticks last one fight (0.18.0): the runner clears them when the fight is deleted */
Hooks.on("deleteCombat", combat => { try { refreshSaves(); refreshHand(); } catch (e) { console.warn(`${ID} | save window`, e); } onCombatGone(combat); untickParty(combat).catch(e => console.warn(`${ID} | untick`, e)); clearBarriers(combat).catch(e => console.warn(`${ID} | barrier`, e)); clearAreas(combat).catch(e => console.warn(`${ID} | area`, e)); dropFightFx(combat).catch(e => console.warn(`${ID} | effects`, e)); try { redrawTurns(); } catch (e) { console.warn(`${ID} | redraw`, e); } });   /* its earth barriers (0.35.0) and instant areas (0.74.1) go with it */
for (const h of ["createCombat", "createCombatant", "updateCombatant", "deleteCombatant", "deleteToken"]) Hooks.on(h, () => { redrawTurns(); });
/* a reaction's effect counted in turns goes with the creature that leaves the fight (0.67.2) */
Hooks.on("deleteCombatant", c => { if (c.parent) dropFightFx(c.parent, { id: tidOf(c), actor: c.actor }).catch(e => console.warn(`${ID} | effects`, e)); });
/* a brief sent from a chat shows up in an open window */
Hooks.on("updateScene", (scene, change) => { if (!foundry.utils.hasProperty(change, `flags.${ID}`)) return; redrawMinds(scene);
  /* an open Build window holds its own copy of the brief: minds saved meanwhile go into it, or its next Build would write the old ones back (0.24.0 review 4) */
  /* P-1 (0.39.11): a Monster Minds write before any build is taken in the same way, never loaded whole: loading wiped the window's unsaved rows */
  const app = apps.get(scene.id), fromMinds = foundry.utils.hasProperty(change, `flags.${ID}.mindsWrite`);
  if (app?.rendered && !fromMinds && foundry.utils.hasProperty(change, `flags.${ID}.brief`) && scene.getFlag(ID, "build")) app.heard(scene.getFlag(ID, "brief"));   /* offered when the button is pressed again */
  /* 0.85.0 (ER 36/08): only a write of the brief brings minds in; the ask for Angel's room, written at each Preview, took back every note not built yet */
  if (app?.rendered && (scene.getFlag(ID, "build") || fromMinds)) { if (fromMinds || foundry.utils.hasProperty(change, `flags.${ID}.brief`)) app.takeMinds(scene.getFlag(ID, "brief")); app.render(); } });
Hooks.on("updateScene", (scene, change) => { if (foundry.utils.hasProperty(change, `flags.${ID}.brief`) && !foundry.utils.hasProperty(change, `flags.${ID}.mindsWrite`) && !scene.getFlag(ID, "build")) { const app = apps.get(scene.id); if (app?.rendered) { app.loadBrief(); app.render(); } } });
/* the party landing beside a hidden monster is worth a word; nothing moves on its own */
Hooks.on("createToken", (tok, opts, userId) => { if (game.users.activeGM?.id !== game.user.id || !tok.parent?.getFlag(ID, "build") || !tok.isOwner) return; if (!game.actors.party?.members.some(m => m.id === tok.actorId)) return; setTimeout(() => { for (const w of nextToParty(tok.parent)) ui.notifications.warn(w); }, 200); });
/* a clue's page is OBSERVER but its journal has no ownership, so the journal stays out of the player's sidebar. A build's clue opens on
   its own instead of through the journal's sheet. */
Hooks.on("activateNote", note => {
  const { entry, page } = note.document; if (game.user.isGM || !page || !entry?.getFlag(ID, "built") || entry.testUserPermission(game.user, "LIMITED") || !page.testUserPermission(game.user, "LIMITED")) return;
  foundry.applications.ux.TextEditor.implementation.enrichHTML(page.text.content, { secrets: false, relativeTo: page }).then(content => foundry.applications.api.DialogV2.prompt({ window: { title: page.name }, position: { width: 420 }, content, ok: { label: "Close" }, rejectClose: false }))
    .catch(e => { console.warn(`${ID} | clue`, e); ui.notifications.warn(`Couldn't open "${page.name}".`); });   /* 0.57.0 (EB-29) */
  return false;
});
/* the fight */
Hooks.on("preCreateChatMessage", message => { onPreCreateMessage(message); markUnseen(message); try { markHand(message); } catch (e) { console.warn(`${ID} | held damage`, e); }
  /* a net (0.30.1): a pronoun marker nothing turned reads as "it" in chat, never as a brace; only on a GM's page, where the module writes (0.33.1, review: a player's own words are theirs) */
  if (game.user.isGM) try { const fix = {}; for (const k of ["content", "flavor"]) if (hasMarker(message[k])) fix[k] = pro(message[k]); if (Object.keys(fix).length) message.updateSource(fix); } catch (e) { console.warn(`${ID} | pronoun`, e); } });
/* what a step left to the GM, seen done (0.72.0): the runner watches the damage cards, the items and the moves; a fault here never stops the rest */
const owedPart = f => { try { f(); } catch (e) { console.warn(`${ID} | left for the GM`, e); } };
Hooks.on("createChatMessage", message => { onHandCard(message).catch(e => console.warn(`${ID} | reactions to a blow played by hand`, e)); onCreateMessage(message); onPartyCard(message); noteReactionRoll(message); onActionCard(message).catch(e => console.warn(`${ID} | reactions`, e)); try { onReactionCard(message); } catch (e) { console.warn(`${ID} | reaction box`, e); } try { onMemoryCard(message); } catch (e) { console.warn(`${ID} | notebook`, e); } owedPart(() => onOwedCard(message)); try { onPlayerSeek(message); } catch (e) { console.warn(`${ID} | a player's Seek`, e); } onKeptUp(message).catch(e => console.warn(`${ID} | stays up`, e)); });
/* monsters reacting on players' turns (0.21.0): the runner watches moves, cards, items changing hands and Prone coming off. Block bodies: no handler returns anything. */
Hooks.on("renderDialogV2", app => { onRegionAsk(app); onSummonAsk(app); });
Hooks.on("moveToken", (doc, movement) => { onTokenMoved(doc, movement); owedPart(() => onOwedMove(doc)); try { dropBeliefs(doc); } catch (e) { console.warn(`${ID} | point out`, e); } });
Hooks.on("updateItem", (item, change) => { onItemHands(item, change); noteChange(item); });
Hooks.on("deleteItem", item => { onConditionGone(item); onSpatOut(item).catch(e => console.warn(`${ID} | swallowed`, e)); noteChange(item); onConditionShown(item); });
/* the start of a turn settles (0.23.0): the runner notes every change to a creature in a fight, and reads a monster only once they have stopped */
Hooks.on("createItem", item => { onConditionGained(item); noteChange(item); onConditionShown(item); owedPart(() => onOwedItem(item)); });
Hooks.on("preUpdateActor", (actor, change, options) => { try { beforeFallen(actor, change, options); } catch (e) { console.warn(`${ID} | stays up`, e); } });   /* 0.75.0: Ferocity */
Hooks.on("updateActor", (actor, change, options) => { noteChange(actor); onStayedUp(actor, change).catch(e => console.warn(`${ID} | stays up`, e)); try { onSideChange(actor, change); if ("ownership" in change || "==ownership" in change || foundry.utils.hasProperty(change, "system.attributes.hp")) redrawTurns();   /* 0 HP strikes a name through; a heal takes the line away (0.67.2) */ } catch (e) { console.warn(`${ID} | sides`, e); } try { onMemoryHp(actor, change, options); } catch (e) { console.warn(`${ID} | notebook`, e); } try { wakeOnHarm(actor, change); } catch (e) { console.warn(`${ID} | waking`, e); } onHurt(actor, change, options).catch(e => console.warn(`${ID} | own reaction`, e)); try { onFallen(actor, change); } catch (e) { console.warn(`${ID} | falling strike`, e); } owedPart(() => onOwedFallen(actor, change)); });
Hooks.on("updateChatMessage", (message, change) => { onHandSaves(message, change).catch(e => console.warn(`${ID} | reactions to a blow played by hand`, e)); onMessageUpdate(message, change); try { refreshSaves(); } catch (e) { console.warn(`${ID} | save window`, e); } try { onMemoryUpdate(message, change); } catch (e) { console.warn(`${ID} | notebook`, e); } owedPart(() => onOwedCardUpdate(message, change)); if (foundry.utils.hasProperty(change, "flags.angel-conditions-manager.spellSaves")) owedPart(() => onRiderSave(message)); onKeptUp(message, change).catch(e => console.warn(`${ID} | stays up`, e)); });
Hooks.on("preUpdateCombatant", (combatant, change, options) => { keepTurn(combatant, change, options); });
Hooks.on("updateCombatant", (combatant, change, options, userId) => { saveTurn(combatant, options, userId); noteChange(combatant); });
Hooks.on("renderChatMessageHTML", (message, html) => { onRenderMessage(message, html); try { drawHand(message, html); } catch (e) { console.warn(`${ID} | reactions strip`, e); } try { maskUnseen(message, html); } catch (e) { console.warn(`${ID} | unseen`, e); } try { onRenderOrder(message, html); onRenderSay(message, html); } catch (e) { console.warn(`${ID} | order line`, e); } });
Hooks.on("pauseGame", paused => { try { onGamePause(!!paused); } catch (e) { console.warn(`${ID} | score pause`, e); } redrawTurns(); });   /* the card says when Auto is waiting on the pause */
/* 0.57.0 (EB-29): one updateCombat handler, its parts in a fixed order, each kept apart so one error doesn't stop the rest:
   the chip, the turn ding on a player's page (0.52.0), the windows and the runner's turn work, then the party record (0.45.0): the first turn
   (combatStart's round 1) and any turn change combatTurnChange misses; the record's own guard skips the same change heard twice */
Hooks.on("updateCombat", (combat, change, options) => {
  const ours = foundry.utils.hasProperty(change, `flags.${ID}`), turned = "turn" in change || "round" in change;
  const part = (name, f) => { try { f(); } catch (e) { console.warn(`${ID} | ${name}`, e); } };
  part("chip", () => { redrawChip(); });
  part("ding", () => { onTurnDing(combat, change); });
  part("save window", () => { refreshSaves(); });   /* a player's own save the turn waits on (0.69.0) */
  part("windows", () => { if (ours || turned) redrawHistory(); if (turnsApp?.rendered && (ours || turned)) renderTurns(); });
  part("reactions strip", () => { if (ours) redrawHand(combat); });   /* 0.77.0 */
  part("turn", () => { onCombatUpdate(combat, change, options); if (turned) checkEmpty(combat); });
  part("party record", () => { if (turned) onPartyTurn(combat, options); });
});
/* a turn handed on with no `updateCombat` (the current combatant deleted, 0.24.0): `combatTurnChange` on the pages core tells, `deleteCombatant` on every page */
Hooks.on("combatTurnChange", (combat, prior, current) => { onTurnHandedOn(combat);
  /* 0.53.0 (review 1): core fires this on Previous turn too, before updateCombat: a step back ends no party member's turn */
  const back = (current?.round ?? 0) < (prior?.round ?? 0) || ((current?.round ?? 0) === (prior?.round ?? 0) && (current?.turn ?? 0) < (prior?.turn ?? 0));
  onPartyTurn(combat, back ? { direction: -1 } : {}); });   /* the party record (0.45.0, F-9) */
Hooks.on("deleteCombatant", combatant => { backGone(combatant).catch(e => console.warn(`${ID} | back`, e)); onTurnHandedOn(combatant.parent); });
/* B-6 (0.31.0): a creature that joins a fight already begun gets its side books at once (the runner's `checkSides`), so a first change of side
   is kept as a change and not as the side it started on */
Hooks.on("createCombatant", combatant => { clearEscape(combatant).catch(e => console.warn(`${ID} | escaped`, e)); if (combatant.parent?.started) checkSides(combatant.parent); });
/* the API route (0.31.0 review 10): a fight that starts takes the route the setting names now, so changing the setting later leaves it be */
Hooks.on("combatStart", combat => { fixRoute(combat).catch(e => console.warn(`${ID} | route`, e));
  /* 0.50.0 (the Darkmoon Vale live fight: the world was onboarded with PF2e Visioner off, and every monster Hide went to the GM): say so at the start */
  if (game.user.isGM && !game.modules.get("pf2e-visioner")?.active && combat.combatants.some(c => c.token?.getFlag(ID, "run")))
    ui.notifications.warn("Encounter Runner: PF2e Visioner is off in this world, so the monsters' Hide, Sneak and Seek will be left to you. Turn it on to let the Runner do them.", { permanent: true }); });
Hooks.on("updateToken", (tok, change) => { if (foundry.utils.hasProperty(change, `flags.${ID}`)) { redrawTurns(); redrawMinds(tok.parent); } onTokenFlag(tok, change); try { dropFromBadge(tok, change); } catch (e) { console.warn(`${ID} | badge`, e); } try { onSideChange(tok, change); } catch (e) { console.warn(`${ID} | sides`, e); } });
/* 0.87.5 (sight-mend.md, stealth.md): who sees whom right at once: a light that walks, is lit or put out; a hidden creature that walks into the open; a result Visioner wrote that the light or the walls can't bear */
const seeing = f => { try { f(); } catch (e) { console.warn(`${ID} | who sees whom`, e); } };
const lit = () => seeing(() => watchLights(() => hidingAtOnce(null, { all: true })));
Hooks.on("moveToken", (doc, mv) => { seeing(() => { if (doc.parent?.id !== canvas.scene?.id) return; hidingAtOnce(doc, { moved: !mv?.origin || !mv.destination || mv.origin.x !== mv.destination.x || mv.origin.y !== mv.destination.y, walked: (mv?.passed?.distance ?? 0) > 5 }); setTimeout(lit, 0); }); });
Hooks.on("updateToken", (tok, change) => { if (tok.parent?.id !== canvas.scene?.id) return; seeing(() => onHidingWritten(tok, change)); if (change.light || "hidden" in change || "rotation" in change) lit(); });
for (const h of ["updateActor", "createItem", "updateItem", "deleteItem", "createToken", "deleteToken"]) Hooks.on(h, () => { setTimeout(lit, 0); });
for (const h of ["updateWall", "createWall", "deleteWall", "createAmbientLight", "updateAmbientLight", "deleteAmbientLight"]) Hooks.on(h, doc => { if (doc.parent?.id === canvas.scene?.id) seeing(() => hidingAtOnce(null, { all: true })); });
Hooks.on("updateScene", (scene, change) => { if (scene.id === canvas.scene?.id && change.environment) seeing(() => hidingAtOnce(null, { all: true })); });
Hooks.on("canvasReady", () => { seeing(lightsAsTheyAre); });
Hooks.on("deleteCombat", () => { seeing(() => hidingAtOnce(null, { all: true })); });   /* a fight's hiding doesn't outlive it in the open */
/* 0.87.10 (table-help.md): a hidden creature shows itself when a hero sees it; the other side's saves and a hero's weapon damage go by themselves */
for (const h of ["drawToken", "refreshToken"]) Hooks.on(h, token => { onTokenDrawn(token); });
const tabled = f => { try { f(); } catch (e) { console.warn(`${ID} | the table's help`, e); } };
for (const h of ["moveToken", "createToken", "updateWall", "createWall", "deleteWall", "createAmbientLight", "updateAmbientLight", "deleteAmbientLight"]) Hooks.on(h, doc => { tabled(() => seenSoon(doc.parent)); tabled(() => besideSoon(doc.parent)); });
Hooks.on("updateToken", (tok, change) => { if (change.hidden === true) tabled(() => hidByHand(tok)); if (change.hidden === false) tabled(() => heroPut(tok)); if ("hidden" in change || change.light || change.sight || change.flags?.["pf2e-visioner"]) tabled(() => seenSoon(tok.parent)); if (change.flags?.["pf2e-visioner"]) tabled(() => besideSoon(tok.parent)); });
Hooks.on("updateScene", (scene, change) => { if (change.environment) tabled(() => seenSoon(scene)); });
Hooks.on("canvasReady", () => { tabled(() => seenFresh()); });
Hooks.on("createToken", tok => { tabled(() => heroPut(tok)); });
Hooks.on("createCombatant", c => { tabled(() => seenSoon(c.parent?.scene ?? canvas.scene)); });
Hooks.on("updateCombat", (combat, change) => { if ("turn" in change || "round" in change) tabled(() => seenSoon(combat.scene ?? canvas.scene)); });
Hooks.on("createChatMessage", message => { tabled(() => onHeroCard(message)); tabled(() => onHeroHit(message)); });
Hooks.on("updateChatMessage", message => { tabled(() => onHeroCard(message)); });
Hooks.on("renderChatMessageHTML", (message, html) => { tabled(() => drawHeroHit(message, html)); });
/* the wishes of 2027-01-01 (hurt-words.md, announcer.md, table-help.md) */
Hooks.on("updateActor", actor => { tabled(() => onHurtChange(actor)); tabled(() => deadUnder(actor)); });
for (const h of ["createItem", "deleteItem"]) Hooks.on(h, item => { if (item.type !== "condition" || !item.actor) return; tabled(() => onHurtChange(item.actor)); tabled(() => deadUnder(item.actor)); });
Hooks.on("updateCombatant", (c, change) => { if ("defeated" in change && c.actor) { tabled(() => onHurtChange(c.actor)); tabled(() => deadUnder(c.actor)); } });
Hooks.on("updateCombat", (combat, change, options) => { if (!("turn" in change || "round" in change)) return; tabled(() => onAnnounceTurn(combat, { back: options?.direction === -1 })); acceptOver(combat).catch(e => console.warn(`${ID} | accept`, e)); });
Hooks.on("deleteCombat", combat => { tabled(() => onAnnounceTurn(combat, { over: true })); acceptOver(combat, { gone: true }).catch(e => console.warn(`${ID} | accept`, e)); });
Hooks.on("updateToken", (tok, change) => { tabled(() => acceptTicked(tok, change)); });
Hooks.on("createChatMessage", message => { tabled(() => onAnnounceCard(message)); });
Hooks.on(`${ID}.unharmed`, (combat, tok, target) => { tabled(() => onUnharmed(combat, tok, target)); });
/* monster minds (0.24.0): the library is pages of one GM-only journal, read from a cache; the windows follow the scene's brief and tokens */
for (const h of ["createJournalEntryPage", "updateJournalEntryPage", "deleteJournalEntryPage"]) Hooks.on(h, page => { onLibraryPage(page); });
for (const h of ["createActor", "updateActor", "deleteActor", "createItem", "updateItem", "deleteItem"]) Hooks.on(h, doc => { dropIndexes(doc); });   /* a pack's creature or item changed (0.61.0, EB-52) */
/* a library journal made on another GM's page, or one whose flag changed, is read again (0.61.0, EB-52) */
Hooks.on("createJournalEntry", entry => { if (entry.getFlag(ID, "mindsLibrary")) { dropLibraryCache(); redrawLibrary(); } });
Hooks.on("updateJournalEntry", (entry, change) => { if (entry.getFlag(ID, "mindsLibrary") || "flags" in (change ?? {})) { dropLibraryCache(); redrawLibrary(); } });   /* any flag change: a removed flag's form differs between versions */
Hooks.on("deleteJournalEntry", entry => { if (entry.getFlag(ID, "mindsLibrary")) { dropLibraryCache(); redrawLibrary(); } });
for (const h of ["createToken", "deleteToken"]) Hooks.on(h, tok => { redrawMinds(tok.parent); });
Hooks.on("preDeleteToken", (tok, opts) => { try { return onPreTokenGone(tok, opts); } catch (e) { console.warn(`${ID} | troop`, e); } });   /* the token a fight knows a troop by (0.67.1) */
Hooks.on("deleteToken", tok => { try { onTokenGone(tok); } catch (e) { console.warn(`${ID} | save wait`, e); } });   /* a save's wait ends when its creature leaves the map (0.57.0, EB-46) */
Hooks.on("deleteChatMessage", (message, options) => { try { refreshSaves(); } catch (e) { console.warn(`${ID} | save window`, e); } try { onMemoryGone(message, options); } catch (e) { console.warn(`${ID} | notebook`, e); } });
Hooks.on("userConnected", (user, connected) => { redrawTurns(); try { refreshSaves(); refreshHand(); } catch (e) { console.warn(`${ID} | save window`, e); } playerBack(user, connected).catch(e => console.warn(`${ID} | back`, e)); });   /* a player back: their characters are theirs again (0.40.0, F-2) */
/* the history: opened from Monster Turns; at End Encounter a GM is asked Save or Discard. This pre-hook returns false only to cancel that one delete
   (it then deletes again once asked); otherwise it returns nothing, like every other handler here but `activateNote`'s. */
Hooks.on(`${ID}.openHistory`, () => { openHistory(); });
/* player reactions (0.20.0): the runner's questions and the players' answers go through the module's socket */
Hooks.on(`${ID}.reactionPrompt`, data => { onReactionPrompt(data); });
Hooks.on("preDeleteCombat", (combat, options, userId) => { if (onPreDeleteCombat(combat, options, userId) === false) return false; });
Hooks.once("ready", () => {
  /* a monster's own Shield Block on a player's blow (0.48.0): PF2e's applyDamage, wrapped where it runs (the page that applies the damage) */
  calmSaves();   /* 0.78.1 */ coverReady();
  if (globalThis.libWrapper) { try { globalThis.libWrapper.register(ID, "CONFIG.Actor.documentClass.prototype.applyDamage", applyDamageWrap, "WRAPPER"); } catch (e) { console.warn(`${ID} | shield block`, e); } }
  onRunnerReady().catch(e => console.error(`${ID} | runner`, e));
  dropMyRoomAsks().catch(e => console.warn(`${ID} | room asks`, e));   /* a Preview this user left behind (0.42.0, review 6) */
  watchStalls();
  setTimeout(() => owedPart(ridersMissed), 5000);   /* a rider's save rolled while the runner's page was away (0.73.0); the Conditions Manager is up by then */
  game.socket.on(`module.${ID}`, (data, senderId) => { onSocket(data, senderId); });
  redrawChip();
  if (game.user.isGM) tableZone().catch(e => console.warn(`${ID} | time zone`, e));   /* the table's time zone, from a GM's own browser (0.70.0) */
  try { refreshSaves(); } catch (e) { console.warn(`${ID} | save window`, e); }
  try { reopenAsks(); } catch (e) { console.warn(`${ID} | reaction prompt`, e); }   /* a player back mid-question gets the window again (0.61.0, EB-47) */
  game.modules.get(ID).api = { readMap, summary, findCreatures, submitBrief, prepare, place, build, clear, nextToParty, room: { pending: roomPending, show: showRoomPicture, answer: answerRoom },
    /* Ask Angel (0.43.0, F-7): the bridge's API worker reads the oldest unanswered ask with `ask.pending(skip)`, calls `ask.tool(sceneId, name, input)` for
       the module's tools (reads only) and hands in its reply and brief with `ask.answer(sceneId, seq, answer, meta)`; the GM's window fills itself, nothing is placed */
    ask: { pending: askPending, tool: askTool, answer: answerAsk }, fight: { current: currentRequest, busy, reactions: openReactions, reactionReady, doReaction, skipReaction, partyReactions: { list: partyReactors, set: setReactionUsed }, ready: { list: readiedNow, act: readyAct }, barriers: { list: barriersOf, remove: removeBarrier }, choose: chooseFor, perceived, submitPlan, doIt, hold, playMyself, askAgain, askAngel, changePlan, rollFor, waitForEvent, checkPlan: checkOnly, reportFailure, state: fightState, saveHistory, openHistory, score: scoreNow, mark: markWrong, memory: { of: notebookOf, preview: previewRemember, add: rememberAdd, cross: rememberCross },
      /* the leader's orders (0.28.0): `orders.preview(combat, tokenId)` says whether that creature may give one now and who would hear it;
         `orders.give(combat, tokenId, order)` is the GM's Give orders box (never Angel's door: Angel's leader orders from its plan, with an "order"
         step); `orders.hear` is her call on one member for this round; `orders.log` and `orders.words` read the band log */
      orders: { preview: orderPreview, give: giveOrder, hear: setHearCall, card: orderCard, log: bandLog, words: bandLogWords },
      /* speech and yielding (0.29.0): who stands down and this fight's prisoners; `accept`, `fightOn` (`{ own: true }` is Play it myself) and
         `back` are the GM's buttons on Monster Turns: never Angel's door (a monster yields from its plan, with a "say" step) */
      speech: { yielded: yieldedList, prisoners: prisonerList, accept: acceptYield, fightOn: refuseYield, back: backInFight, box: speakPreview, say: gmSpeak },
      /* tier 3d (0.30.0): `commands.list` the commands in force (an animal's row and card) and `commands.answer(combat, tokenId, "own" | "angel")`,
         the GM's buttons after a failed command (never Angel's door: a handler commands from its plan, with a "command-animal" step);
         `pointOut.card` the GM's box under a Point Out step; `sides.list` who changed sides or became a player's, and `sides.check(combat)`,
         the runner's look at every monster's side (it runs by itself at each turn change and when an actor's side or owners change) */
      commands: { list: commandList, answer: answerCommand }, pointOut: { card: pointCard }, sides: { list: sideList, check: checkSides },
      /* the API route (0.31.0): `route.of(combat)` / `route.set(combat, "api" | "chat" | "off")` her "Thinks by" list; `route.model(token)` which
         model thinks for it and why; `route.pick(scene, tokenIds, "sonnet" | "opus" | "fable" | null)` her Model pick (null: the rule again; Fable since 0.40.0). The rest is the
         bridge worker's door: `route.wanted()` (a read: is a fight on the API route, Wake Angel's latest press), `route.note(note)`, and
         `handOff(combat, requestId, reason, meta)` when the API can't plan a turn (it falls back to a chat, then the GM), `route.alive(generation)`
         while an answer takes long, `route.spend(combat, use)` for every answer the API gave. `route.wake(combat?, requestId?)` is the card's Wake
         Angel. The worker waits with `waitForEvent(cursor, s, { generation, route: "api" })` and hands in with `by: "api"`. */
      /* End turn on the Monster Turns window (0.40.0, F-1): `endTurn.state(combat)` { can, left, busy, why }; `endTurn.end(combat, { left, round,
         combatantId })` ends it like the tracker's Next turn (the GM's button; `left` is what she was asked about) */
      endTurn: { state: endTurnState, end: endTurn }, startOf,
      flee: { allowed: fleeAllowed, set: setFlee }, partyGoal: { of: partyGoal, set: setPartyGoal }, route: { of: fightRoute, set: setRoute, model: modelOf, pick: setModelPick, wanted: apiWanted, note: setApiNote, wake: wakeAngel, alive: apiAlive, spend: apiSpend }, handOff,
      /* the fight-start look (0.33.0): `look.now(combat)` the look as it stands; `look.answer(combat, i | "all", "accept" | "keep")` and
         `look.dismiss(combat)` are the GM's buttons on its card (never Angel's door: Angel answers the "look" event through submitPlan with
         requestId "look"); `look.escapes(combat)` what the monsters that got away offer at End Encounter, `look.acceptEscapes(combat, { tokenId:
         [lines] })` her Accepts there */
      look: { now: lookNow, answer: answerLook, dismiss: dismissLook, escapes: escapeOffers, acceptEscapes: acceptEscapeLines } },
    /* monster minds (0.24.0), `api.minds`: how a chat reads and writes profiles (api.minds.set, api.minds.open, api.minds.library.put and the rest). `by: "angel"` never replaces a line whose words are the GM's unless `force`.
       This is the chat's door, so a write with no `by` is Angel's (the windows say "gm" themselves): only `by: "gm"` for words she dictated, and
       `giveOwn`, `dropOwn`, `library.remove` and `library.import` only when she asked for them. */
    minds: { schema: MIND_SCHEMA, lines: LINES, rows: mindRows, profile: rowProfile, layers: mindLayers, of: mindOf, pronounOf, kindOf: kindFacts, giveOwn, dropOwn, open: openMinds, openLibrary,
      /* written natures (0.79.0): `natures.put([{ name, level, lines }], { replace })` stores them in this world, `natures.info()` says how many there are and whether they are used */
      natures: { put: naturesPut, info: naturesInfo, of: actor => natureFor(kindFacts(actor)) },
      set: (scene, ref, lines, { by = "angel", force = false } = {}) => setLines(scene, ref, lines, { by, force }),
      /* bands (0.26.0): `bands.list(scene)` reads every band with its members, leader, nature and plan; `bands.set(scene, key, change)` changes or
         makes one (as Angel unless `by: "gm"`; never over her words or choices without `force`); `bands.join(scene, ref, key)` puts a row, a kind or
         a token into a band; `bands.remove` only when she asked. */
      bands: { list: bandViews, of: bandOf, join: joinBand, remove: removeBand, set: (scene, key, change, { by = "angel", force = false } = {}) => setBand(scene, key, change, { by, force }) },
      library: { list: libraryEntries, get: libraryGet, remove: libraryRemove, export: libraryExport, import: libraryImport, put: (entry, { by = "angel", force = false } = {}) => libraryPut(entry, { by, force }) },
      /* api.minds.party, the Party section (0.45.0, F-9): a party member's page, by its actor (or the actor's id, or the page's key). The daily check and Angel's
         first draft use `records` (api.minds.party.records) (the saved fights' party records, with what each page hasn't learned from yet) and `suggest` (suggestions with
         their reasons, waiting for her Accept or Keep mine; `fights` and `session` count what was learned from). `set` writes her own words
         (only what she asked for: Angel's words reach a page as suggestions, 9-3); `set`, `answer`, `relink` and `library.remove` are hers, used only when she asked. */
      party: { lines: PARTY_LINES, list: partyEntries, get: partyFor, ensure: partyEnsure, set: (ref, lines) => partySet(ref, lines),
        suggest: partySuggest, answer: partyAnswer, relink: partyRelink, lost: partyLost, records: partyRecords, recordOf: partyRecordOf, open: ref => openLibrary(partyFor(ref)?.key ?? null) } } };
});
