**Developing the Encounter Builder**
How the code works and why, for anyone changing it. What it does for a GM is in the README.

Per-feature detail (decisions, how it works, checks, traps, open items) is in `docs/features/<name>.md`; `guide` prints what a change needs. Releases are recorded in `docs/changes/<version>.md`. This file keeps what applies to the whole module. The pre-migration text is in git at commit 927b98f (0.10.0).

## Layout
Every file under `scripts/`, by job. Pure files have no Foundry globals and run in the unit tests; Foundry glue doesn't load there and is checked live. Which feature owns each file is in the feature index below; per-function ownership of `fight.mjs` and `turn.mjs` is in the feature docs' frontmatter.

| File | Role | Foundry globals? |
|---|---|---|
| **Building an encounter** | | |
| `scripts/brief.mjs` | The brief: `cleanBrief` fills and range-checks it, `expandCreatures` gives one entry per creature | no |
| `scripts/budget.mjs` | Treasure tables, `adjustedLevel`, the running total (`ledgerLine`), `chooseTreasure`, claim and party size notes | no |
| `scripts/journal.mjs` | `journalPages`: the journal as page data. Brief text is escaped here | no |
| `scripts/mapread.mjs` | `buildModel`: the per-square model (footing, deep water, cover, exposure, approach, rooms, anchors) and its `sees` and `fits` tests; `summarise` | no |
| `scripts/place.mjs` | `layout`: scoring and placement; `nearestFree`, `hiddenNextTo` | no |
| `scripts/room.mjs` | Rooms: the list, the map's own pick, Angel's answer cleaned | no |
| `scripts/start.mjs` | How a monster starts (Alert, Hidden, Unaware, Asleep): its gear, its words, a sleeper waking | no |
| `scripts/builder.mjs` | Gathers documents (`readMap`), resolves creatures, `prepare` (plans, creates nothing), `place`, `clear`, `prepareReplace` (from the brief as built), `applyReplace`, previews, `submitBrief`; `ID` and `gone` (the one way a key is deleted). The unit tests can't import it (Foundry-only imports): a pure helper a test needs goes in `place.mjs` or `journal.mjs` (`gridSquares`, `paragraphs`) | yes |
| `scripts/roomask.mjs` | Angel's room pick: the ask on the scene and the API worker's calls | yes |
| `scripts/askprompt.mjs` | Ask Angel: the instructions, tools and cleaning of an answer | no |
| `scripts/askangel.mjs` | Ask Angel: the ask on the scene, the tools' reads, the answer into the Build window | yes |
| `scripts/ui/build.mjs` | The Build Encounter window and the preview loop | yes |
| **A monster's turn** | | |
| `scripts/turn.mjs` | A turn as data: `checkPlan` (legality, every step kind), `describeStep`, where a step stands (`nextAction`, `nextMove`, `nextSpell`, `nextArea`, `nextAbility` and the rest), spell numbers | no |
| `scripts/brain.mjs` | The brain interface: `cleanPlan` and `cleanMeta`, the event queue (`nextSeq`, `pickEvent`, `eventOut`), `listening`, stale generations, `hello` | no |
| `scripts/prompt.mjs` | `promptText`: the thinker's instructions, the same for a chat and the API | no |
| `scripts/route.mjs` | The API route: who thinks for a fight, which model, the spend | no |
| `scripts/perceive.mjs` | What a monster perceives: `perceiveOne`, `sensesOf`, `lightAt`, `packetOf` (the only way anything about others gets into a packet), labels, health words | no |
| `scripts/move.mjs` | Moving: `distanceBetween`, `findRoute`, `findStep`, Fly, Swim, Climb and Burrow worlds, `routeWords` | no |
| `scripts/area.mjs` | Spell and ability areas: `aimArea`, `shapeOf`, `caughtBy`, `crossesWall`, `alliesCaught`, `aimWords` | no |
| `scripts/flank.mjs` | Flanking: the squares that flank, the danger there, ways out | no |
| `scripts/wording.mjs` | What PF2e's wording says: waits, ranges, who an area spares, a reaction's limits, extra reactions (0.67.0) | no |
| `scripts/react.mjs` | Reactions: which the module knows (`KNOWN`), the gates, `routeGates`, what each does to a roll | no |
| `scripts/memory.mjs` | A monster's notebook: lines from events, `render` | no |
| `scripts/look.mjs` | The fight-start look and what an escaped monster saw | no |
| `scripts/minds.mjs` | Monster minds: the six lines, layers, `assemble`, `forPacket`, `mergeBrief`, the library file | no |
| `scripts/bands.mjs` | Bands: their shape, `applyBand`, the leader's guess | no |
| `scripts/orders.mjs` | The leader's orders: `cleanOrder`, `orderWords`, `applyHeard`, `canOrder`, `hearing`, `ordersForPacket` | no |
| `scripts/speech.mjs` | Speech and yielding: `speechFor`, the language, the log's words | no |
| `scripts/command.mjs` | Command an Animal | no |
| `scripts/pointout.mjs` | Point Out: who learns what, the lines for the GM | no |
| `scripts/sides.mjs` | Changing sides: the books and their words | no |
| `scripts/pronoun.mjs` | Each creature's own pronoun: `pro`, the forms, `strayMarkers` (the tests' check for a typo in a marker) | no |
| `scripts/party.mjs` | A party member's mind learned from play: lines, suggestions, `applyPartyLines` | no |
| `scripts/library.mjs` | Minds in Foundry: the Minds Library journal, a token's layers, `pronounOf`, the party's entries | yes |
| `scripts/bandlib.mjs` | Bands in Foundry: members, the leader, `langsOf` and `spokenLangsOf` (a stat block's "can't speak"), the packet's band part | yes |
| `scripts/partyrec.mjs` | The party record: each party member's turn, written on the runner's page | yes |
| `scripts/fight.mjs` | The runner: turn requests on the Combat flag, the packet (`sense`, `buildPacket`), `submitPlan`, `judge`, `doIt`, `runTurn` one step at a time and every `run*` step runner, reactions both ways, Sustain and recharge, orders, speech, sides, notebooks, fleeing, the stall watch | yes |
| **Windows and the page** | | |
| `scripts/ui/turns.mjs` | The Monster Turns window: who's ticked, the plan card, Change, orders and speech boxes, End turn. It shows the fight on the scene this browser views, so `main.mjs` redraws it on `canvasReady`, fight and token changes and every `updateCombat` that matters | yes |
| `scripts/ui/hold.mjs` | Every redrawing window's manners: a press or an open list holds redraws, the box in use keeps its text and caret | yes |
| `scripts/ui/ticks.mjs` | The group ticks' rules | no |
| `scripts/ui/history.mjs` | The history window (`HistoryApp`), `saveHistory`, Save or Discard at End Encounter (`onPreDeleteCombat`) | yes |
| `scripts/history.mjs` | The history as data: `historyOf`, `stepResult`, `historyHTML`, `journalHTML` | no |
| `scripts/ui/minds.mjs` | The Monster Minds and Minds Library windows | yes |
| `scripts/ui/react.mjs` | A player's reaction prompt | yes |
| `scripts/ui/chip.mjs` | A player's reaction chip | yes |
| `scripts/ui/ding.mjs` | The turn ding on a player's page | yes |
| `scripts/main.mjs` | Settings, the left-bar group "Fights", the hooks (one `updateCombat` and one `deleteCombat` handler, their parts in a fixed order), the API | yes |

`checkPlan` in `turn.mjs` is the plan's legality check for every step kind the packet offers (the design's `legal.mjs` was never made a file of its own).

## Feature index

Generated by `guide --index`; never edit by hand.

<!-- feature-index:start -->
| Feature | Doc | Owns | Checks |
|---|---|---|---|
| abilities | `docs/features/abilities.md` | scripts/wording.mjs, scripts/needs.mjs | 43 |
| ammunition | `docs/features/ammunition.md` | 10 functions | 3 |
| announcer | `docs/features/announcer.md` | scripts/announce.mjs, scripts/wishlib.mjs | 5 |
| api-route | `docs/features/api-route.md` | scripts/route.mjs | 19 |
| areas | `docs/features/areas.md` | scripts/area.mjs | 17 |
| ask-angel | `docs/features/ask-angel.md` | scripts/askprompt.mjs, scripts/askangel.mjs | 9 |
| bands | `docs/features/bands.md` | scripts/bands.mjs, scripts/bandlib.mjs | 9 |
| brain | `docs/features/brain.md` | scripts/brain.mjs, scripts/prompt.mjs | 5 |
| builder | `docs/features/builder.md` | scripts/brief.mjs, scripts/budget.mjs, scripts/journal.mjs, scripts/mapread.mjs, scripts/place.mjs, scripts/builder.mjs, scripts/ui/build.mjs | 18 |
| card-ui | `docs/features/card-ui.md` | scripts/ui/hold.mjs, scripts/ui/frame.mjs, scripts/ui/turns.mjs, scripts/ui/ticks.mjs | 15 |
| change | `docs/features/change.md` | 19 functions | 9 |
| command-animal | `docs/features/command-animal.md` | scripts/command.mjs | 8 |
| distances | `docs/features/distances.md` | 11 functions | 1 |
| fear | `docs/features/fear.md` | scripts/fear.mjs | 4 |
| flanking | `docs/features/flanking.md` | scripts/flank.mjs | 12 |
| fleeing | `docs/features/fleeing.md` | 20 functions | 14 |
| floors | `docs/features/floors.md` | scripts/level.mjs | 9 |
| forced-turns | `docs/features/forced-turns.md` | scripts/forced.mjs | 4 |
| hand-overs | `docs/features/hand-overs.md` | scripts/owed.mjs, scripts/ui/owed.mjs | 8 |
| hand-reactions | `docs/features/hand-reactions.md` | scripts/hand.mjs, scripts/ui/hand.mjs | 12 |
| hearing | `docs/features/hearing.md` | scripts/hear.mjs | 5 |
| history | `docs/features/history.md` | scripts/history.mjs, scripts/ui/history.mjs | 6 |
| hurt-words | `docs/features/hurt-words.md` | scripts/ui/hurt.mjs | 2 |
| interact-delay | `docs/features/interact-delay.md` | 13 functions | 13 |
| look | `docs/features/look.md` | scripts/look.mjs | 12 |
| matrix | `docs/features/matrix.md` | scripts/matrix.mjs | 4 |
| memory | `docs/features/memory.md` | scripts/memory.mjs | 12 |
| minds | `docs/features/minds.md` | scripts/minds.mjs, scripts/library.mjs, scripts/ui/minds.mjs | 14 |
| module | `docs/features/module.md` | scripts/main.mjs | 3 |
| monster-art | `docs/features/monster-art.md` | scripts/monsterart.mjs | 3 |
| moves | `docs/features/moves.md` | scripts/move.mjs | 40 |
| openings | `docs/features/openings.md` | scripts/openings.mjs | 4 |
| orders | `docs/features/orders.md` | scripts/orders.mjs | 13 |
| own-reactions | `docs/features/own-reactions.md` | scripts/trigger.mjs | 15 |
| packet | `docs/features/packet.md` | scripts/perceive.mjs | 18 |
| party-minds | `docs/features/party-minds.md` | scripts/party.mjs, scripts/partyrec.mjs | 17 |
| places | `docs/features/places.md` | scripts/building.mjs, scripts/posts.mjs, scripts/stand.mjs, scripts/postask.mjs, scripts/ui/places.mjs | 7 |
| point-out | `docs/features/point-out.md` | scripts/pointout.mjs | 7 |
| posture | `docs/features/posture.md` | 3 functions | 4 |
| power-parts | `docs/features/power-parts.md` | scripts/parts.mjs | 7 |
| pronouns | `docs/features/pronouns.md` | scripts/pronoun.mjs | 8 |
| reactions | `docs/features/reactions.md` | scripts/react.mjs, scripts/ui/react.mjs, scripts/ui/chip.mjs | 93 |
| rooms | `docs/features/rooms.md` | scripts/room.mjs, scripts/roomask.mjs | 8 |
| save-window | `docs/features/save-window.md` | scripts/ui/saves.mjs | 3 |
| saves-by-degree | `docs/features/saves-by-degree.md` | 24 functions | 10 |
| score | `docs/features/score.md` | scripts/score.mjs | 6 |
| sides | `docs/features/sides.md` | scripts/sides.mjs | 8 |
| sight-mend | `docs/features/sight-mend.md` | scripts/sightmend.mjs | 0 |
| speech | `docs/features/speech.md` | scripts/speech.mjs | 17 |
| spells | `docs/features/spells.md` | 52 functions | 27 |
| standard-powers | `docs/features/standard-powers.md` | scripts/standard.mjs | 30 |
| starts | `docs/features/starts.md` | scripts/start.mjs | 6 |
| stealth | `docs/features/stealth.md` | 47 functions | 27 |
| strike-damage | `docs/features/strike-damage.md` | 20 functions | 16 |
| table-help | `docs/features/table-help.md` | scripts/table.mjs, scripts/tablelib.mjs, scripts/follow.mjs | 11 |
| take-cover | `docs/features/take-cover.md` | 19 functions | 10 |
| together | `docs/features/together.md` | scripts/together.mjs | 7 |
| traps | `docs/features/traps.md` | scripts/traps.mjs | 3 |
| turn-ding | `docs/features/turn-ding.md` | scripts/ui/ding.mjs, scripts/ui/tones.mjs | 3 |
| turn-loop | `docs/features/turn-loop.md` | scripts/kept.mjs, scripts/calm.mjs | 44 |
<!-- feature-index:end -->

## Data
All flags use the module id as their scope: a made-up scope throws.
- **Tokens:** `built`, `key`, `group`, `role`, `run`, `auto`, `model`, `opus`, `modelPick` (her model pick: sonnet, opus or fable), `back` (a player returned: { round, pending, user }, since 0.40.0); `cache` on a cache's token. Per token, not actor, so each monster has its own checkbox later.
- **World settings:** `partySize`, `applyMonsterDamage`, `autoPause`, `reactionTimer` and `runner` (in the settings menu), `treasure` (`manual` by level, `builds` by id), `brain` (`generation`: who is thinking; its old `at` is no longer read), `brainAt` (when the thinker last asked, on the server clock) and `brainLaunch` (the world launch that time was written in, 0.23.0).

## Hooks must return nothing
Core fires `canvasReady` with `Hooks.call`, where a handler returning `false` stops every later handler, from every module. 0.1.0 to 0.2.4 had `c => markReady(id)`, and `Set#delete` returns false for an id it doesn't hold, so on every client the 20 `canvasReady` handlers registered after it never ran. Every hook here has a block body, and `unit.mjs` fails if one doesn't (every file under `scripts/`, a handler passed by name too, since 0.57.0). Two return `false` on purpose: `activateNote` (to open a clue's page itself) and `preDeleteCombat` (to ask Save or Discard first).

## Tests
For flows a change touches, by real clicks as Angel (a hidden session through the bridge, or the browser pane), with Test Player in a second session:
- Regression: the smoke test.
- **Local:** the unit tests and the lint (`tools/test/README.md`); both are the repo's `tests`, so the gate runs them.
- **On GitHub:** `.github/workflows/check.yml` runs the unit tests (the real-map part skips without the private map data), the lint and `tools/test/zipcheck.py` (the released zip matches the tree) on every push to `main`. It catches a push from a clone whose pre-push hook was never switched on; it doesn't replace the gate.
- **In Foundry:** real clicks in PF2 Test as GM and as Test Player. Check that a real click builds, that threat matches `calculateXP`, that a player sees only what they should, that a hand-placed token survives Rebuild and Clear, and that Extend keeps tokens and notes on their spots.
- Each feature doc's **Checks** lists what to run when it or a feature it shares with changes; `guide --diff` prints the set, and `gate` refuses a release until each id is recorded in the change record.

## Releasing
Bump `version` in `module.json` for every release (the gate refuses an unbumped one). Start with `python3 ../foundry-mod-tools/guide.py start <version>`, then the release's title in quotes and `--plan` with the path of a local copy of the plan doc (checks and writes the plan's Build lock, creates `docs/changes/<version>.md`, switches the pre-push hook on, and prints the page checks in `tools/setup/` to run on every page the chat uses and whether a close-out pass of `docs/unverified.md`, the one running list of unverified items, is due). Before release run `gate`: it runs doccheck (names, ownership, check ids, the generated index), the privacy scan, the unit tests, reads the diff and the record, then builds `dist/lythara-encounter-builder.zip` from the tree and stamps it. The hook refuses a push to `main` that isn't stamped. Install and check as foundry-module-dev section 5 says. A bad release is rolled back from the server's own copy: the bridge's install backs up the old folder to `module-backups` before each swap. Release tags would give a second way back, but a cloud thread can't push a tag (the git proxy drops the push and GitHub's API refuses the write, 0.57.0); `manifest` and `download` point at `main`, which the bridge's install checks.

## Rules
Rules: [Combat Threats](https://2e.aonprd.com/Rules.aspx?ID=2716&Redirected=1), [Treasure by Encounter](https://2e.aonprd.com/Rules.aspx?ID=2738), [Treasure by Level](https://2e.aonprd.com/Rules.aspx?ID=2656), [Reactive Strike](https://2e.aonprd.com/Actions.aspx?ID=2256), [Move Actions that Trigger Reactions](https://2e.aonprd.com/Rules.aspx?ID=446), [Imprecise Senses](https://2e.aonprd.com/Rules.aspx?ID=2407), [Perception and Detection](https://2e.aonprd.com/Rules.aspx?ID=2400).

## Labels in design-era text
Some feature docs carry text from the design plan with these labels:
**Labels:** [LIVE] run on PF2 Test on 2026-11-05 (core 14.370, PF2e 8.7.0). [CODE] read in the installed code or repos that day. [RULES] read on Archives of Nethys that day. [DOC] from a project doc, tested earlier and not re-run. [UNVERIFIED] not checked; treat as a guess until tested. [ASSUMPTION] a working choice Rhea can change.

## Keep out of this repo
Campaign content: place names, plot, real test data. The repo is public. Briefs hold campaign text and live in the world, never here.
The privacy scan (`scan.py`) reads the git-ignored `.private-words` and the gate fails closed without it.
