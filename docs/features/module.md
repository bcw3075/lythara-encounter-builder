---
feature: module
files: [scripts/main.mjs]
functions: []
dependsOn: []
since: 0.10.0
---
The module's glue: settings, the "Fights" left-bar group, hooks and the `api` (`main.mjs`).

## Decisions
- **The monster pictures are named first at `init` (0.84.0):** `main.mjs` calls `linkArt` before the settings, in its own try (`monster-art.md`).
- **Setting added (0.87.4):** `mendSight` ("Put Visioner's sight right", on by default, no reload); `main.mjs` calls `mendSight()` at the end of `init` (`sight-mend.md`).
- **Hooks added (0.87.5):** `deleteCombat`, `moveToken`, `updateToken`, wall, light and scene changes, and whatever may light or put out a carried torch, all through `seeing`/`lit` in `main.mjs`, which only hand on to `watchLights` (sight-mend.md) and `hidingAtOnce`, `onHidingWritten` (stealth.md). A fault there is written to the console and stops nothing.
- **Settings added (0.79.0):** `natures` (hidden, the written natures themselves) and `useNatures` ("Written natures", on by default, no reload); API `api.minds.natures.{ put, info, of }` (`minds.md`).
- **Quiet saves are set up at ready (0.78.1):** `main.mjs` calls `calmSaves` beside the `applyDamage` wrapper; why and what they skip: `turn-loop.md`.
- **Pictures that differ (0.68.1, R-EB-5):** the dragon is the group's; Build an encounter is a hammer, Minds Library a book with a skull, This build's journal an open book. A unit check refuses two alike.
- **The left bar's "Fights" group (0.68.0, TB-4; Rhea, 2026-12-22, 5:36 PM: "A: two buttons, Fights and Maps").** Our fight tools share one group named Fights, ordered by how often each is pressed: Select tokens 1, Monster Turns 2, Build an encounter 5, Re-place the build 6, This build's journal 7, Monster Minds 8, Minds Library 9, and Clear this build at 20 with a gap before it. Orders 3 and 4 are Timers and Recall Knowledge, which those modules add themselves when they are on. The group's key is still this module's, so the others find it. Select tokens carries `interaction` and `control`, so tokens can be selected and targeted while the group is open. The clear tool's key is `clearBuild`: Foundry's own groups have a `clear`.
- **The key N (0.68.0; Angel's choice, changeable in Configure Controls):** presses Monster Turns' main button, GMs only.
- **Window places (0.68.0):** the client setting `windowPlaces`, not shown in the settings window (card-ui.md).
- **Hooks added (0.61.0):** `createActor`, `updateActor`, `deleteActor`, `createItem`, `updateItem` and `deleteItem` drop the builder's compendium indexes for a pack's document; `createJournalEntry` and `updateJournalEntry` drop the Minds Library's cache for a library journal (one made on another GM's page, or whose flag changed); at `ready` a player's page reopens a reaction question still waiting on them.
- **0.52.0 in main.mjs:** the `updateActor` hook also calls `onFallen` (a monster's reaction as it falls, reactions.md), wrapped so an error there never stops the hook.
- **The Build window's brief hooks (0.39.11, P-1):** an `updateScene` carrying `mindsWrite` (a Monster Minds write) goes to `takeMinds`, built or not; a brief change without it, before a build, reloads the window (`loadBrief`).
- **Cards stamped for the Conditions Manager (0.47.3, Rhea's cm-1, 2026-11-28: the Runner's cards are the Runner's):** every card a monster's step makes on the runner's page (while `pending` names its token: Strikes, casts, abilities, the recharge note; not a Sustain or a turn-end card, which no cast is) carries the Conditions Manager's `handled` flag (under its id, angel-conditions-manager), so Angel's Conditions Manager leaves it alone and never puts on a second copy of an effect the Runner already put on. Set in `onPreCreateMessage`, beside Workbench's opt-out; nothing else in the card changes.
- **0.50.0 in main.mjs:** the `combatStart` hook warns GMs when PF2e Visioner is off and a fight has Angel-ticked monsters (stealth.md, st-dv1); `updateCombat` passes its options on, so a request left waiting closes only on a forward turn change (turn-loop.md); the API's fight `flee: { allowed, set }` gives `fleeAllowed` and `setFlee` for the per-fight fleeing tick (fleeing.md).
- **0.57.0 in main.mjs (EB-29, EB-46):** one `updateCombat` handler calls its parts in a fixed order (the chip, the turn ding, the windows and the runner's turn work, the party record), each in its own try so one error doesn't stop the rest; one `deleteCombat` handler; the clue's `activateNote` dialog has a catch; the runner's start-up gives a started fight with no route the default one (`fixRoute` in `catchUp`), so a fight begun before the module was on, or whose start the runner missed, gets one; a `deleteToken` handler ends a save's wait for a creature taken off the map (`onTokenGone`, spells.md). The comments name both handlers that return `false` on purpose (`activateNote`, `preDeleteCombat`). The runner setting still has no `onChange`: changing the runner mid-fight needs the old page to stop its own run first (EB-29's second pass), so it is left for a release of its own.

## How it works
- **The party record and the Party section (0.45.0, `docs/features/party-minds.md`):** `createChatMessage` also goes to `onPartyCard` (inside its own try); `combatTurnChange`, and `updateCombat` with a turn or round in it, go to `onPartyTurn` on the runner; `api.minds.party` (`lines`, `list`, `get`, `ensure`, `set`, `suggest`, `answer`, `relink`, `lost`, `records`, `recordOf`, `open`). No new setting.
- **Settings and hooks (0.41.0):** the world setting `wakeNoiseDC` (a sleeping monster's noise DC, default 10); `updateActor` also calls `wakeOnHarm`; `startOf` on `api.fight` (combat, token) (`docs/features/starts.md`).
- **Settings and the room door (0.42.0):** the world setting `roomByAngel` (Angel picks the room at Preview, default on); `api.room` with `pending`, `show` and `answer` for the bridge's API worker (`docs/features/rooms.md`). **Ask Angel (0.43.0):** the world setting `askModel` (Ask Angel's model, Sonnet by default); `api.ask` with `pending`, `tool` and `answer` for the worker (`docs/features/ask-angel.md`).
- **The API route (0.31.0, `docs/features/api-route.md`):** settings `defaultRoute` (in Configure Settings: "Angel thinks by (new fights)", API, a chat, or off; default API), and, hidden, `apiBrain`, `apiBrainAt`, `apiBrainLaunch`, `apiNote` and `apiWake`, each redrawing Monster Turns when it changes. `route` on `api.fight` (`of`, `set`, `model`, `pick`, `wanted`, `note`, `wake`) and `handOff` are the route's door; `waitForEvent` takes `{ route: "api" }`.
- **Bands (0.26.0):** `api.minds.bands` (`list`, `of`, `set`, `join`, `remove`; a write with no `by` is Angel's, as for `api.minds.set`); the bands themselves are `docs/features/bands.md`.
- **Fight memory's hooks (0.25.0):** `createChatMessage` also goes to `onMemoryCard`, `updateChatMessage` to `onMemoryUpdate` and `updateActor` (now with its change and options) to `onMemoryHp`, each inside a try so a notebook fault can't stop the turn's own handlers; the fight API has `memory` (`of`, `preview`, `add`, `cross`).
- **Monster minds (0.24.0):** two more tools in the left-bar group (Monster Minds for the scene in view, Minds Library), `api.minds` beside `api.fight`, and hooks that keep them fresh: the journal-page hooks drop the library's cache and redraw the windows, and a scene's or token's flag change redraws that scene's Monster Minds unless an edit is in progress. `combatTurnChange` and `deleteCombatant` call the runner's `onTurnHandedOn` (a turn that passes with no `updateCombat`: `docs/features/turn-loop.md` Traps).
- **Settle time and the launch (0.23.0):** `main.mjs` adds the runner's hooks `updateActor` and `createItem` and a call to `noteChange` in `updateItem`, `deleteItem` and `updateCombatant` (block bodies), for the wait at the start of a turn (`docs/features/turn-loop.md`); and one hidden world setting, `brainLaunch` (the world launch the thinker's listening time was written in; `docs/features/brain.md`). 9 settings now, 5 in the menu.
- **Monsters' reactions (0.21.0):** `main.mjs` adds the runner's hooks `moveToken`, `updateItem`, `deleteItem` and a third reader of `createChatMessage` (`onActionCard`), all with block bodies, and the API's `fight.reactions`, `fight.doReaction`, `fight.skipReaction`. No new setting.
- **Reactions (0.20.0):** the world setting `reactionTimer` ("Time to answer a reaction", 0 to 60 in steps of 5, default 20, 0 = no countdown; since 0.20.1 its hint says the GM's own rows have none), `"socket": true` in `module.json`, `game.socket.on("module.<id>")` in `ready` handing messages to `onSocket`, and the `<id>.reactionPrompt` hook for the player's window (`docs/features/reactions.md`).
- **`deleteCombat` (0.18.0):** besides redrawing Monster Turns, the runner clears a party member's Angel and Auto ticks (`untickParty`, `docs/features/turn-loop.md`).
- **`pauseGame` hook (0.11.0):** redraws the Monster Turns window, whose card says when Auto is waiting on the game's pause (`docs/features/turn-loop.md`).
**Design-era text (from the plan; where it and the lines above disagree, the lines above, written from the code, win):**
**The design in one page**
1. **Rhea clicks Build Encounter on a Survey Sheet map.** The mod reads the map. A Claude chat or Rhea by hand fills in a brief: which creatures, why they are here, what treasure. She sees a preview, then the mod places everything and files a GM journal. Numbers and names come from Notion or the rules, not the mod.
2. **Each monster in a fight has an "Angel runs this" checkbox.** On a ticked monster's turn, the mod writes down what that monster can perceive (the packet) and asks for a plan.
3. **Whoever is thinking returns a plan as plain data.** Now that is a Claude chat waiting on the bridge; later it is the API. The mod can't tell the difference.
4. **The mod checks the plan against the rules and shows Rhea a private card:** Do it, Change, or Play it myself.
5. **The mod carries the plan out one step at a time,** stopping whenever a player could react.
6. **If nobody is thinking, the card says so** and Rhea plays the turn.
Three choices do most of the work:
- **The thinker never touches the world.** It only returns a plan. The legality check, dice and token moves belong to the mod, which is what lets the API slot in later.
- **The mod's work runs on the Claude Bridge account's page ("the runner"), with the fight scene open there.** See "Who runs a turn" in step 2. Visioner's `getVisibility` looks tokens up on the viewed scene and answers "observed" when it can't find them [LIVE, CODE], so if the runner isn't on the fight scene it opens it, and if it can't, the card says so instead of giving silent wrong answers.
- **Everything is kept in Foundry, not in the chat.** A summarized chat or a browser reload loses nothing.
**Overlap with installed modules**
Checked against `angel-mod-private/docs/foundry-section-8-modules.md` and a live settings scan (103 third-party settings matched the keywords, none an encounter builder or AI turn) [LIVE]. **Nothing installed builds encounters or runs monster turns.**
| Job | Owner | What the mod does |
|---|---|---|
| XP and threat | PF2e `calculateXP` | Calls it |
| Budget hover, tracker, force turn, delay | PF2e HUD | Leaves it alone; doesn't change its markup |
| Elite and weak; re-levelling | PF2e `applyAdjustment`; Workbench | Elite and weak through PF2e; Workbench only if a brief asks |
| Loot generation by hand | Workbench | Leaves it for Rhea |
| Hidden states, Seek, Sneak, cover, hidden loot | Visioner | Reads its answers; never keeps a parallel system |
| Saves and per-target damage | Toolbelt Target Helper | Used for area effects at step 4 |
| NPC action secrecy | Toolbelt Anonymous (on in PF2 Test [LIVE]) | Monster cards go through it unchanged |
| Auto-damage, Frightened, Stunned, persistent damage, dying | Workbench | Doesn't do these too; D1 covers damage |
| Spell effects from casts (players' buffs) | Angel's Conditions Manager | Its own cards are stamped `handled`; the Conditions Manager does the players' and the GM's casts |
| Summons | Foundry Summons + Assistant | Summon abilities use them, not a copy |
| 3D dice delay | Dice So Nice | About 5 s per card is part of a turn's time |
| Maps, Fight Here, party placement | Lythara Survey Sheet | Read through the new call; never writes to its documents |
The "Fights" control group uses no Ctrl or Shift click variants; both are taken (section 8.3).
- **0.27.0:** the client setting `chipPlace` (where a player put their reaction chip, registered by `registerChip`); `createChatMessage` also calls `onReactionCard` (a reaction's card ticks its owner's box); `updateCombat` and every redraw of Monster Turns call `drawChip` (a no-op on a GM's page), and so does `ready`; on the api's `fight`: `partyReactions` (`list(combat)`, `set(combat, tokenId, used)`) and `choose` (`choose(combat, requestId, "repent" | "refuse")`, which is `chooseFor`).

- **0.28.0:** `renderChatMessageHTML` also calls `onRenderOrder` (a GM's page shows an order's words on its chat line); `api.fight.orders` (`preview`, `give`, `hear`, `card`, `log`, `words`).
- **0.29.0:** `api.fight` has a `speech` group (`yielded`, `prisoners`, `accept`, `fightOn`, `back`: the GM's buttons), and the chat render hook also runs `onRenderSay`.
- **0.30.0:** under `api.fight`: `commands` (`list`, `answer`), `pointOut` (`card`) and `sides` (`list`, `check`). Hooks: `moveToken` also ends pointed-out beliefs about the token that moved; `updateActor` and `updateToken` also look for a side or ownership change (`onSideChange`).
- **0.33.1:** the chat pronoun net runs only on a GM's page: a player's own words are never changed.
- **0.51.0 in main.mjs:** the world setting "Clear stale hiding at each turn" (`honestHiding`, Boolean, default on; Rhea, 2026-12-04, 11:09 PM Eastern, "Yes, on by default"): with Visioner's automatic visibility on, the runner clears everyone's stale hiding at every turn change (stealth.md).
- **0.55.0 (EBS-17):** the History window opens for a GM only, from the hook and the API alike.

- **0.59.0:** `module.json` names the versions it was last checked on (core 14.371, PF2e 8.7.2); the `runner` setting has an `onChange` (the handover, turn-loop.md).
- **The licence (0.64.1, code review EB-30; Rhea's choice 2026-12-13, "MIT licence" on a decision card, Angel's recommendation):** the repo has an MIT `LICENSE` (copyright bcw3075), `module.json` names it (`"license": "LICENSE"`), and the zip carries it.

## Checks
Record every id below in the release's change record when this feature, or a feature a `shared:` tag names, changes.
- (mod-1) {live} The module's main flows that use this feature still work (no checklist was written for it before 0.10.0; add real items as it changes)
- (mod-2) {live} A monster turn's cards (a buff spell's cast card, a Strike) carry the Conditions Manager's `handled` flag; the Conditions Manager writes no line on them and puts on no second copy; a player's own cast card carries no stamp
- (mod-3) {live,player} The left bar: the Fights group with its tools in order, each pressed once, the gap before Clear this build in both themes and after a redraw; tokens selected and targeted with the group open; as a player no group from this module.

## Traps
- **No hook handler here may return a value.** Core fires `canvasReady` with `Hooks.call`, and 0.1.0 to 0.2.4 cut off 20 other handlers with a `Set#delete` that returned false. `unit.mjs` fails on a handler with an expression body, written inline or passed by name (0.57.0). (The one exception is `preDeleteCombat`, which returns false only to cancel that one delete for End Encounter's question.)
- **Unit tests need the Survey Sheet repo beside this one** (`/home/claude/lythara-survey-sheet`, a read clone) and the test data in `tools/test/data/`, or `unit.mjs` stops at its imports.
- **Each release restarts PF2 Test** (about 2 minutes). Batch the fixes a test round finds into one release, and keep test helpers in a scratch file: `window` helpers go with any reload of the runner.
- **After building a feature, have an independent reviewer read the diff before saving** (foundry-module-dev section 2). On 2026-11-07 it found six real problems that a night of live tests hadn't, then four in 0.5.0, several in 0.5.1, 4 bugs and 7 risks in the spells change (0.6.0), 4 bugs and 5 risks in the areas change (0.7.0), and 3 bugs and 7 risks in the stealth change (0.8.0), among them a Sneak that never reached its runner; 3 bugs and 3 display bugs in the history window (0.10.0).
- **Fix dice by stage, not by a queue:** on the runner, `CONFIG.Dice.randomUniform = () => window.__rigNow ?? original` and a `lythara-encounter-builder.step` hook that sets `__rigNow` from a map of stage to value (attack, damage, check, flat, save; 0.28 gives a d20 of 15, 0.5 of 10, 0.96 of 1, 0.01 of 20). The hook must return nothing except to stop. A reload drops it. Toolbelt's save rolls run on the runner's page when the module clicks them, so the `save` stage fixes them too.
- **Test setup trap: a token's `x` already includes the scene's padding.** Squares are `(x - scene.dimensions.sceneX) / grid.size`; a list read as `x / size` and then placed with `sceneX` added again put the test Pyro 95 ft away.
- **A pushed work branch is fine when a stop hook asks for a push mid-build:** push `spells`-style branches and move `main` only at release, because `main` is what the manifest installs from (2026-11-07). Set the branch's upstream with `git push -u` the first time, or the stop hook keeps reporting it as unpushed.
- **The measured fight harness is `angel-mod-private/docs/encounter-builder-fight-harness.md`:** the fight chat (Sonnet 5.5 medium) with the prompt there, stand-ins in the AI and Test Player sessions, the usage note (private doc). The old Wolf id `Actor.PfLLF0V7UOMgTcEb` no longer resolves; Monster Core's Wolf is `Compendium.pf2e.pathfinder-monster-core.Actor.BN5Lb6IsQ9Wyu3rL`.
- Before recommending a change to the design, read what the plan already says about it and give her the old reasons, including her standing rules (the stall whisper was recommended against "no whispered chat cards"). The Bridge choice reversed a line in the plan, and she heard that only after saying yes.
- **Viewing a scene from the bridge can create or re-save a fog record,** so viewing an encounter scene is a change: fine in build testing, but not during a "change nothing" check.
- **The Monster Turns window's redraws are throttled (0.39.10, code review):** `main.mjs` draws it at most once a tenth of a second (`renderTurns`), as the History window is at a quarter second: a monster's step writes the fight's flag several times in a burst, and each write drew the whole card again.

## Open items
- The smoke test still needs its monster-turn line.
