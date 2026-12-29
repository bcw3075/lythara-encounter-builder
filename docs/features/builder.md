---
feature: builder
files: [scripts/brief.mjs, scripts/budget.mjs, scripts/journal.mjs, scripts/mapread.mjs, scripts/place.mjs, scripts/builder.mjs, scripts/ui/build.mjs]
functions: []
dependsOn: []
since: 0.10.0
---
Building an encounter from a brief: read the map, place monsters, treasure and journal notes, the Build Encounter window.

## Decisions
- **A creature dragged out of the module's own Actors folder is kept (0.85.0):** it is the last build's actor, and clearing that build deleted it, so the new build stopped half way with nothing on the map. `sources` lists every creature any brief is built from; Clear leaves those in the sidebar as the GM's own.
- **GM notes are only taken from a scene when its brief or its minds change (0.85.0):** trying another layout while the room choice waited put the notes back to their old text (`updateScene` in main.mjs).
- **"Build this?" keeps its labels inside its buttons (0.69.0, F13):** they wrap, two a row.
- **Trunk outlines are not listed as walls (0.69.0, F1):** `wallsIn` leaves out a one-way piece lying wholly inside squares the ground rows already show as blocked. A forest sent 100 to 130 of them with every monster's turn.
- **Round 2 (0.68.1, R-EB-3).** One way to reach Angel: the box and Send to Angel under it; the foot's "Ask Angel", which only scrolled to that box, is gone. Every field is a Foundry form row, label left and field right, so Name and Mood have a row each. The moods start with a capital. In the Preview question Cancel is first and Place it last and filled. The window's icon and its tool are a hammer; the dragon is the group's alone.
- **The Build window redesigned (0.68.0, EBW-5).** The help box at the top is gone: it explained in a paragraph what the Preview button's tooltip and one hint say. That goes back on part of F-5 (0.41.0, "ok, lets try this layout"), whose fields, headings, merging and splitting all stand. Ask Angel, the party, creatures and the encounter are headed sections with the labels at the left; the foot stays on screen with Ask Angel (to its box), the threat, and Preview.
- **The Build window keeps what is being typed (0.67.2, EB-116 to EB-118, EB-124).** Words go into the brief as they are typed; a redraw keeps the box in use, its caret and its text (`keepField`, ui/hold.mjs), and waits for a press or an open list. The toolbar button brings an open window to the front instead of making it anew; a brief sent to a map with a build meanwhile is offered then, never loaded unasked. An ask to Angel that failed or lapsed puts its words back in the box of the GM who sent it. The troop helpers `partsOf`, `leadOf` and `isLead` live in builder.mjs.
- **Who has treasure on it, and where a fish starts (0.67.0, the bug check that ran every creature of PF2e through the builder's rules; Rhea's rule "nothing random where it should make sense").** `carriesTreasure`: animals, beasts, oozes, swarms, mindless and incorporeal creatures never carry any; an elemental, plant, fungus, construct or spirit only when its stat block lists gear of its own (a fire elemental had been given coins), unless it is also a dragon, giant, leshy, fey, fiend or humanoid. A creature whose only Speed is swim (41 in PF2e: sharks, squid) starts in deep water when the map has room for it there; with none it is placed on dry ground and the Preview says it can't move there (`waterOnly`, `model.isWater`).
- **Whole squares (0.61.0, EB-52):** a map's size is counted in whole squares (`gridSquares`, place.mjs): a part square left at the right or bottom edge isn't one. The builder, the fight's packets, edges and ground picture, and the windows' square picks all use it (before, one rounded, one rounded up).
- **Notes (0.61.0, EB-52):** a brief's note of several lines becomes one paragraph per line on its journal page (`paragraphs`), each escaped.
- **Compendium indexes (0.61.0, EB-52):** the creature and item indexes are dropped when a compendium's creature or item is made, changed or deleted, so a homebrew creature added to a pack mid-session is found without a reload.
- **Party size and treasure (0.61.0, EB-52):** GM Core's treasure tables are for four characters. With a party size above 4 the Treasure box says what GM Core adds per character past four (a permanent item of the level or one higher, two consumables and the Currency per Additional PC: `PER_EXTRA_PC`, read on Archives of Nethys, Treasure by Level); the module doesn't place those itself. Under four, it says GM Core gives no rule. The party is 4 today, so nothing shows.
- **The Build window's layout (0.41.0, F-5, Rhea 2026-11-24, 1:00 AM: "ok, lets try this layout", on the artifact "Build Window Sample"):** a purpose box at the top (what the window is for, in four steps, or Ask Angel, whose chat box sits under it since 0.43.0; no "Show me how" link: the tutorial was dropped, F-8); column headers you can see (Creature (level), How many, Strength, Role, Starts, Angel); the adjustment column named **Strength** (Weak / Normal / Elite) and wide enough for "Normal"; **Starts** is the old alert column with Unaware added (F-3, `docs/features/starts.md`); one row per creature, identical ones merged as a count, split only when settings or notes differ; drag and drop from the Actors sidebar or a compendium as well as the search; each row's notes folded under it. The encounter and Treasure sections stay full editable fields (she asked, 12:56 AM).
  - Angel's calls on the small points: a row of several has a "split one off" button (a new row of one just below, with the same notes); a row merges again when a change to that row (or a creature added) makes it match another (a row split off stays apart while other rows change, 0.41.0 review 1) (a row a band names, or with a single monster's own profile, never merges: those point at a monster by row and number); a dropped folder, character or anything not an NPC is refused in words; the notes' summary shows the first words of what is written.
- **Picking a room (0.42.0, F-6, Rhea's "Angel suggests, I can change"):** on a map with several rooms, Preview places the creatures inside one, the builder's pick first, then Angel's, changed with a click; everything about it is in `docs/features/rooms.md`. `readMap` keeps an open door in the wall list as no wall at all, only so it bounds a room.
- **Closed doors don't stop the approach (0.39.11, the coordinator's build-time findings in the 2026-11-23 live test):** `readMap` read a closed door as a solid wall, so every room behind one had no approach at all: ambush and lair layouts put the monsters in the party's own room, and patrol and standoff layouts had almost nowhere to vary with a new seed. A closed (not locked) ordinary door now stops no walking but still blocks sight (a secret door stays a wall: the party doesn't know of it; 0.39.11 review 5), so a monster behind it is out of the party's first view; an open door is no wall, a locked one is a wall.
- Treasure when Notion lists none: the published Treasure by Encounter table with a running total.
**Design-era decisions (from the 2026-11-05/06 plan; the lines above are the skill's summary of the same choices):**
  - **Treasure when Notion lists none:** the published Treasure by Encounter table, with a running total.
- **Party size comes from the Standing Rules (4, counting the GM-run party member).** For a party of 4 the budgets match the rules. For other sizes the Low budget differs: PF2e uses +15 per PC (3 PCs 45, 5 PCs 75) and Archives of Nethys lists +20 [LIVE, RULES]. If the size is ever changed from 4, the dialog must say so.
- **Party level is never taken silently from the Party actor.** It reports level 3 for members at 1, 1 and 7 [LIVE]. The dialog shows the sheets' levels and asks.
- **Mood sets the distance** from the party's entry [ASSUMPTION, starting points to judge on samples]: first contact by about round 2 (40 to 80 ft on a 40×40 map) by default; ambush closer, patrol further, lair wherever its anchor is, standoff with clear space between.
- **One number per kind across the build (0.33.2, Rhea's pick from the live test):** three rows of the same creature were three "Goblin Warrior"s she couldn't tell apart; now any kind that appears more than once is numbered across the whole build ("Goblin Warrior 1", "2", "3"), and a kind that appears once keeps its plain name.
- **A lookout keeps near what it watches (0.33.2, Angel's pick from the live test, Rhea: "I'll trust you to pick what can fit in the build"):** a hidden ranged creature on a map with a camp, cave, ruin or fallen tree stays within 10 squares of it, out toward the way the party comes, instead of the back-line rule that set the lookout 34 squares off; its out-of-view pass looks only within 20 squares, so with the party already close it stands near the camp in their view (with the warning) rather than far off unseen.
- **A ranged creature starts with its ranged weapon in hand (0.33.2, Angel's, from the first test build; since 0.41.0 part of every start's gear, `docs/features/starts.md`):** the hidden lookout had to draw its worn bow, and drawing (an Interact) brought it out of hiding by Rhea's rule A before it could shoot; now a row with the ranged role starts with its first ranged weapon held and its melee weapons worn.
- **A creature the brief starts hidden rolls initiative on Stealth (0.33.2, B-7):** the build sets its `system.initiative.statistic` to stealth and flags it `startHidden`; the fight's start hides it in Visioner by that roll (`docs/features/stealth.md`).
- **Party level follows the sheets (0.46.0; Rhea at the 2026-11-24 live test: "that should default to the real party level").** A brief's `partyLevel` counts only when a GM typed it for this fight (`partyLevelSet`), or Ask Angel set one the GM asked for; otherwise the window, Ask Angel, the build and the model rule use PF2e's active party's level now (`fightLevel`). A level set by hand that differs from the sheets says so under the box; typing the sheets' level back follows them again.
- **The map model lists walls by box (0.46.1).** `buildModel` gives `wallsIn(x0, y0, x1, y1)`: the movement-blocking walls inside a box of squares, for the packet's `ground.walls` (`docs/features/packet.md`).
- **0.57.0 (EB-18, EB-19, EB-25):** the build record keeps the brief it was built from (the `build` flag's brief), and Re-place lays the tokens out from that, not from a brief handed in since (Ask Angel or `submitBrief` can change the map's brief between a build and Re-place); a build from before 0.57.0 has none and uses the map's brief, as before. Deep water is told by its region's name (`deep water`, as the fight side's `DEEP`), so other greater difficult ground (rubble, deep snow) takes a walker; `buildModel` takes a `water` grid, and without one a square of cost 2 is water, as before. A key is deleted one way everywhere: `gone()` in `builder.mjs` (Foundry's `ForcedDeletion`, which v14 wants; the `-=key` form warns there).

## How it works
- **0.56.0 (code review EB-27, EB-52):** with no mood or a misspelled one, the creatures' start state follows the mood the brief keeps (ambush: hidden); a junk party level is no level set; `claimedXP: true` is no XP; a note's square must be on a map (0 to 999). In a room nobody can walk into (behind a locked door) the distance is scored as the far end of the window instead of Infinity, so the scores stay finite and the seed changes the layout.
- **Scene:** `brief` (the last brief, or one sent from a chat), `build` (`id`, `seed`, `threat`, `rev`, `at`, `entry` the journal id, `lines` each creature's journal line by its key, since 0.71.0), `askAngel` (the Ask Angel box's conversation and its answer, since 0.43.0: `docs/features/ask-angel.md`; it replaced the `design` flag, a request for a chat).
- **Actors, journal, notes:** `built`. Folders carry `own`.
- **Every document a build makes carries `built` = its id.** `clear` deletes only those, by id, so hand-placed things and Survey Sheet's documents stay. A build's actors stay if a token on any scene still uses them.
`surveyRead` calls `api.readEncounterMap` on Lythara Survey Sheet and caches by `rev` and heading, because the read's `entry` follows a live setting. It refuses a `schema` it doesn't know, with a plain message. If the module is missing or too old, or the scene isn't one of its maps, the read is null and the model is partial: walls and regions only, entry at the south edge, no anchors.
**The documents are the truth for anything a GM can edit.** Walls and movement costs come from the scene, not the read, so a hand-drawn wall or region counts. The read supplies what documents can't say: brush, canopy, anchors, the party's heading.
`entry` comes from the party's tokens if any are on the map, otherwise from the read. The preview says which.
**The model**
- **Geometry is in squares, y down,** relative to the map's corner, so Extend's changed offsets don't matter once gathered.
- **`sees`** copies core's rules for what Survey Sheet makes: past one limited wall yes, past two no, a blocking wall stops it. **One-way rings count once:** with `dir` LEFT and vertices clockwise on screen, a point outside has a negative cross product (`facing`). `crosses` is half-open, so a line through a ring's corner still counts once. Core's own sight test needs the canvas on that scene; the pure copy doesn't, so it works from the bridge or with the map closed. On a real woods map it agreed with core's `testCollision` on 2,997 of 3,000 random pairs (the rest grazed a wall's end), which also shows core counts one-way rings as a single wall.
- **`blocked`:** a movement wall crosses the square's middle 70%, so a token doesn't stand on a trunk.
- **`exposure`:** the share of the party's starting squares that can see this square. Five samples around a single entry square, so "in view" isn't judged from one point.
- **`approach`:** walking feet from the entry by Dijkstra, doubling for difficult and tripling for greater, diagonals half as much again (the 5-10 rule, averaged).
- **Height is advisory:** on a map with one level tokens stay at elevation 0 and high ground has no rules effect. On a place with floors each token gets its floor's height (`places.md`).
**The Build window (`ui/build.mjs`, since 0.41.0's layout):** whatever the form holds goes into `this.brief` at once, so a redraw loses nothing; a change to a row's settings or notes runs `mergeRows` (brief.mjs), and Split one off runs `splitRow`; both move the bands' row marks as removing a row does (`rowRemoved`). Drops on the Creatures section are read with TextEditor's `getDragEventData` and must be an NPC. Adding a creature (search or drop) appends a row with the new-row settings and merges, so a second of the same creature counts up the first row.
**Placing**
`layout` scores every square that fits for each creature in role order (guard, brute, ambusher, beast, ranged, caster), so the back line can read where the front went. Same model, creatures and seed give the same layout: "Try another layout" only adds 1 to the seed.
- **First a strict pass:** a creature that doesn't start alert avoids every square the party can see. If nothing fits, a second pass allows them and warns.
- **A guard stays by what it guards** (within `GUARD_REACH` squares), in view or not, and the warning says so. Otherwise a camp in plain sight sent its guard to the far side of the map.
- **`MOOD_WINDOW`** sets the walking distance from the entry: first contact by about round 2. These are starting points to judge on samples.
- **Never** in a wall, on a token, on a footprint that doesn't fit, in deep water without a swim speed, or within 15 ft of walking from the entry (except inside a chosen room nobody can walk into, where every square has no way in, and a swim-only creature whose only deep water is that close or cut off: it starts there and the warning says so, 0.67.0).
**The numbers**
- **XP is PF2e's `calculateXP`.** Before placing, levels come from `adjustedLevel`; after placing, from the real tokens. If the rating changes the report says so.
- **Party level is never taken silently from the Party actor,** which reports a level no member has. `suggestedLevel` is the sheets' most common level, and the window shows the sheets and asks.
- **Treasure:** the brief's list first; otherwise Treasure by Encounter (GM Core, https://2e.aonprd.com/Rules.aspx?ID=2738) with Treasure by Level's totals (https://2e.aonprd.com/Rules.aspx?ID=2656). Trivial has no column, so it places none. `chooseTreasure` keeps it sensible: nothing for what has none on it (`carriesTreasure`), a cache for a lair. Items are common, within a level of the party's: healing potions and elixirs, and talismans, from the equipment pack; a lair's goods are gems and art from KCTG Trade Goods and the equipment pack, by category, because KCTG's other treasure includes livestock and rubble.
- **`chooseTreasure` doesn't pick permanent items.** The rule borrows their value from other encounters, so those are the GM's or the brief's to place.
**Placing documents**
- `prepare` creates nothing, and ignores the tokens and treasure of the build it would replace. `place` clears the old build first, but only after it has looked up every creature and treasure item it will use: one deleted since Preview stops it with "Nothing was changed" and the old encounter stays (0.60.0, EB-52). The treasure ledger's line is written right after the tokens, so a build cut off later still counts its treasure and Clear takes it off. Every whole value the module writes (a brief, a build record, a mind, the party record's open turn) replaces what is stored (`whole`, v14's ForcedReplacement; the `==key` form warns in 14.371).
- **Tokens are unlinked and the imported actors are copies.** One world actor per creature and adjustment per build, in the "Encounter Builder" folder, never a compendium original. Adjustments use `applyAdjustment` on the copy. Items and coins go on the token's own actor, so each creature carries its own. Conditions for asleep use the token's actor too.
- **A cache** is a loot actor with a core-hidden token. PF2e sets loot actors to LIMITED for all whatever is asked for, which is enough for a player to open it once revealed. Visioner's per-token Stealth DC isn't set by the builder yet.
- **The journal** has no ownership by default. GM truth goes in `section.secret`. There is no Tactics page since 0.24.0: how a monster behaves is its mind (`docs/features/minds.md`), and a row's `tactics` text becomes that kind's Notes for the encounter. With no brief text it holds only the maths and creature list: it makes up no story.
- **Map notes** only where the brief asks, each with its own page. **A clue players may find has OBSERVER on its page, not LIMITED:** core's `Note#_canView` refuses a page with exact LIMITED unless it's an image, and a double-click then does nothing (tested 14.370). LIMITED on the journal itself would list it in their sidebar, so the journal stays at none and an `activateNote` hook shows the page in a small window, with its @Check links working.
- **Foundry's redraw rule:** never create placeables while a client redraws (see Survey Sheet's DEVELOPING.md). `canvasSettled` waits for `canvasReady` when the GM's canvas is on that scene and a draw just happened.
- **Survey Sheet's redraw** removes only its own `enc` documents, and its Extend shifts everything else, so builder documents move with the map.
**Design-era text (from the plan; where it and the lines above disagree, the lines above, written from the code, win):**
**Step 1: the builder**
**What Survey Sheet must expose (a new release; no drawing changes, no monster logic)**
Today the scene flag stores the generator's inputs: `version, cx, cy, cols, rows, from, tune, features, notes, unknown, cover, slot, rev, drawnFor, yearFrac` [LIVE]. `planEncounter` is exported from its file but not on the API; `encounterInput` and `squareCosts` are private; no hook fires when a map is drawn [LIVE, CODE]. So add:
**`api.readEncounterMap(scene)`**, pure data computed from the same `planEncounter` the draw uses:
| Field | Contents |
|---|---|
| `schema` | Number. The builder refuses a schema it doesn't know, with a plain message |
| `rev` | Changes on each redraw; the builder's cache key |
| `cols, rows, sqFt, pxPerSq, originPx` | Grid and live offsets. Extend changes the offsets, so read them fresh |
| `world` | Centre in miles, source sheet id |
| `when` | Stored `yearFrac` and `drawnFor`. **Must use the stored value, not today's calendar**, so the read matches the picture [CODE] |
| `tune, features, notes, unknown` | From the flag |
| `grids` | One value per square: `terrain` code, `cost` (0 plain, 1 difficult, 2 greater, from `squareCosts`), `elev` in feet, `water`, `canopy` and `brush` share |
| `things` | Trees (square, trunk size, species, dead), big rocks, logs, stones, ruins, outcrops, camps, caves |
| `lines` | Kind and squares crossed. **No line names and no pins**, so nothing named leaks into the builder |
| `entry` | The heading setting and the edge Fight Here would use right now. It's a live world setting, not stored on the map [CODE], so tokens win if the party is already placed |
**Hook `lythara-survey-sheet.encounterDrawn(scene, {rev, reason})`** at the end of build, redraw and Extend. The builder marks its read as stale.
**Fix alongside:** `placeMembers` also skips squares that already hold a token. Today it avoids difficult squares and party members only [CODE], so the party can land on a monster.
**The documents stay the truth for anything the GM can edit.** Walls and regions are read from the scene, not the plan, so a hand-drawn wall counts. Survey Sheet makes one-way trunk rings (NORMAL movement, LIMITED or NORMAL sight, no sound) and `modifyMovementCost` regions with walk and travel set [LIVE, CODE].
**If Survey Sheet is missing or older,** the builder works from walls and regions alone, says the read is partial, and places by open space only.
**What the builder works out from the read**
One pure record per square: **footing** (can stand, cost, for which size; Large needs the whole footprint), **cover score** (trunks, brush, rocks, stones), **exposure** (how many sampled squares near the party's entry can see it), **approach** (walking cost from the entry), **anchors** (camps, caves, ruins, fallen trees, water and road edges). **Height is advisory only:** tokens stay at elevation 0 because a map is one level, so "high ground" is a placement preference with no rules effect.
**The Build dialog and the brief**
GM only, from the "Fights" control group ("Encounters" before 0.68.0). **The mod can't read Notion, and campaign content can't live in its public repo,** so every build runs from a brief. The mod doesn't invent creatures.
| Route | How |
|---|---|
| **Ask Angel** (main route) | Since 0.43.0 a chat box in the window, answered by the bridge's API worker, which reads the map's journal notes (and Notion with a read-only key) and fills the window in (`docs/features/ask-angel.md`). Until 0.42.0 the button stored the map summary on the scene (the `design` flag) for a chat. A prep thread can still send a brief through `api.submitBrief` with `run_script` |
| **By hand** | Editable rows: creature (compendium search), count, weak or elite, role. Always works with no chat open |
**The brief holds:** name, beat, and the workflow's why here / what they want / what they were doing / how they retreat; **mood** (ambush, lair, patrol, chase, standoff); creatures (UUID, count, adjustment, role, this encounter's mind lines and single monsters' own profiles (`mind`, `own`; an old `tactics` text is read as the Notes line; through `api.submitBrief` they are marked Angel's unless a line says it is the GM's), `band` and `leader` (stored for the group releases), Angel-runs default, Opus suggestion); starting state (alert, hidden, asleep) and anchors; treasure list; journal text by layer (GM truth, what locals believe, what the party can learn).

**Bands (0.26.0):** the brief also holds `bands` (each band's name, leader, nature and plan: `docs/features/bands.md`), and each creature row's `band` is the key of the band it belongs to. The builder copies the band's key and whether it is the leader onto each token for the eye; the module reads them from the brief. Taking a row out in the Build window moves the marks of the rows behind it; the Build window takes the scene's bands into its own copy when they change, while its rows are still the scene's.
**The maths, fresh each time**
- `game.pf2e.gm.calculateXP(level, 4, levels, hazards, {})`: four level −1 creatures against a level 1 party of 4 is 80, moderate [LIVE].
- A figure written in Notion is a claim: if it differs from the calculation, the dialog shows both.
- After placing, it re-rates the threat from the real tokens, including adjustments (`actor.applyAdjustment("weak"|"elite")` [LIVE: function exists; DOC: tested]). Workbench's scaler only if a brief asks to re-level.
**Finding creatures**
Search every Actor compendium: Kobold Tunnelrunner exists only in `pf2e.blog-bestiary` [LIVE]. Names repeat (Bandit is level 2 in NPC Core and level 1 in a PFS pack; Skeleton Guard is in two packs [LIVE]), so a brief keeps the UUID once found. Order: world actors and packs, Monster Core and NPC Core, then everything else. Several matches means the dialog asks. Import one world actor per creature and adjustment into a mod-owned folder, flagged; tokens are unlinked; never edit compendium originals.
**Placing**
Scores each square for each role, then places groups together:
| Role | Prefers |
|---|---|
| Ambusher | High cover, low exposure, within two Strides of the expected path |
| Brute | Short approach, open footing |
| Ranged | Clear lines to the entry, cost or water between it and the party |
| Caster or leader | Behind the group, cover, within sight of allies |
| Guard | Next to the anchor it protects |
| Pack beast | Spread to flank, not in a line |
- **Always:** never in a wall, on another token, or on a footprint that doesn't fit; no deep water unless it can swim; no square in the players' first view unless the brief says alert, except as the strict pass above allows (a second pass with a warning when nothing else fits, and a guard kept by what it guards).
- **Preview before any token exists:** highlighted squares as a temporary flagged Drawing, removed on confirm or cancel. "Try another layout" changes only the seed. The same brief and seed give the same layout.
- **Re-place around the party** button, plus a warning if the party lands on or next to a hidden monster. If the party isn't placed, entry comes from `entry` and the preview says so.
- **Hidden starts** use core `hidden`, plus Visioner states once a fight starts. Scripted Stealth initiative is blocked by Visioner's cover prompt when that setting is on [DOC]; it's off in PF2 Test and on in pf2, so leave those rolls to Rhea's normal flow and test before go-live.
**Treasure**
1. **Notion first.** If the brief lists treasure, that's what gets placed.
2. **Otherwise the published Treasure by Encounter table** [RULES; optional rule meant for single encounters and sandbox play]. Level 1: Low 13 gp, Moderate 18, Severe 26, Extreme 35. Level 2: 23, 30, 45, 60. Level 3: 38, 50, 75, 100. Read higher levels from the rules page when building. There's no Trivial column, so trivial fights place none [ASSUMPTION]. The rules expect some encounters to carry nothing, and permanent items have to borrow from other encounters' value.
3. **Nothing random where it should make sense:** wolves carry nothing, a bandit carries coins and a weapon, a lair has a cache.
4. **Items** from `pf2e.equipment-srd` (6,003 entries [LIVE]) and KCTG trade goods (1,044, by UUID because names repeat [LIVE, DOC]). Levels stay within Treasure by Level's bands. Common only unless the brief says.
5. **Running total** per party level against the level's total (175 gp at level 1 [RULES]); warns before overspending. Treasure Rhea adds by hand in Notion counts against the same total, so the dialog shows it and lets her adjust it.
6. **Where it goes:** on creatures that would carry it (Lootable NPCs is on [LIVE]), or a flagged loot actor at an anchor. A cache can be hidden with Visioner's Stealth DC on loot tokens (on in PF2 Test [LIVE]). Not Droppeth, which uses the GM's viewed scene [DOC].
**Journal and map notes**
One JournalEntry per build, in a mod-owned folder, default ownership none, linked as the scene's journal.
- **Pages:** Overview (threat maths, setup), What can be learned (by layer), Treasure. (A Tactics page until 0.23.0.)
- **A monster's mind is what the packet carries on each of its turns** (0.24.0), read fresh from the brief and the library, so Rhea can edit it mid-fight in Monster Minds and change the fight.
- GM-only text goes in `section.secret`, verified absent from a player's page [DOC]. Checks as `@Check` links.
- Map notes only where the brief asks. GM-only by default. A player-visible clue has **OBSERVER** on its page, not LIMITED: core refuses to view a page at exact LIMITED unless it's an image [LIVE, corrected 2026-11-05]. The module opens the page itself, so the journal stays out of the player's sidebar.
- With no brief text, it writes only the maths and creature list. It doesn't make up story. Nothing is written to Notion.
**Rebuild and living with Survey Sheet**
- Rebuild and Clear delete only documents flagged with that build id, by id. Hand-placed tokens and Survey Sheet's own documents are untouched.
- Survey Sheet's redraw removes only its own `enc` documents, and Extend shifts everything else [DOC], so builder documents move with the map.
- **Never create placeables right after an update that redraws clients** (the pale-patch bug, section 8.3). If Build follows Fight Here, wait for `canvasReady` on the active GM. (Building stays in the browser of the GM who clicks Build.)
**Step 1 is done when:** from a real click on a real map, a brief makes tokens, journal and loot; the threat matches `calculateXP`; a player sees only what they should; a hand-placed token survives Rebuild and Clear; Extend keeps tokens and notes on their spots.
- **0.33.1:** a build writes its id on the scene before making anything, so Clear removes what a build cut off half way had made; `submitBrief` lays Angel's brief over the one there with `mergeBrief` (minds.md).
- **Since 0.54.0 (EB-13, EB-14):** `cleanBrief` never throws: a missing brief and rows that aren't objects (creatures, treasure, notes, bands) are left out, and Ask Angel writes a brief that still can't be read as the answer's error. The party's entry squares are taken to the nearest square on the map (a token dragged past the edge, the default square on a map two rows high), and when nothing could be placed the Preview says so (a room too small: pick another room or the whole map) and `place` refuses, so no cache, ledger line or journal is made for an empty encounter. Row references in a brief's bands are moved to the rows kept (`rowsMoved`).
- **0.55.0 (EB-42, EBS-7, EBS-17):** `layout` judges a creature bigger than one square by its whole footprint: its nearest square to the party for the approach window and its most exposed square for first view (a Huge or Gargantuan creature was placed partly in view or next to the party by its top-left square); the placed record's `approach` and `exposure` are the footprint's. The Build and Re-place warnings are shown as text (`escape: true`). `showPreview`, `clearPreview` and `applyReplace` start with the GM check.

- **0.59.0 (EB-52):** a scene with more than one Foundry level was refused at Preview until 0.71.0, which reads every floor (`places.md`); a second Place on a map while one is building is refused in words; a cache with no free square is put at the top-left corner and the warnings say so.

## Checks
Record every id below in the release's change record when this feature, or a feature a `shared:` tag names, changes.
- (bu-1) {live} Fights group: Build (search, rows, threat line), Preview, Try another layout, Cancel, Place; Re-place; Journal; Clear with Clear it.
- (bu-2) {unit} The threat equals `calculateXP` on the real tokens.
- (bu-3) {live} A brief through `api.submitBrief` from the bridge shows in an open window.
- (bu-4) {live} Rebuild and Clear leave a hand-placed token and note alone.
- (bu-5) {live} Extend keeps tokens and notes on their spots.
- (bu-6) {live,player} As the player: no Fights group from this module, hidden tokens and the GM note not on their canvas, the journal not in their sidebar, a clue opens with a real hover then double-click, a revealed cache opens.
- (bu-7) {unit} Local: `node tools/test/unit.mjs`, then `python3 tools/test/contact.py` and look at the picture after any scoring change.
- (bu-9) {unit} Identical rows of a creature merge into one with the summed count; another creature between them stays.
- (bu-10) {unit} Rows that differ in start, strength or notes, a row with a monster's own profile, and a merge past 30 stay apart.
- (bu-11) {unit} A merge moves a band's marks on the rows behind it; a row a band names stays apart.
- (bu-12) {unit} Splitting one off makes a row of one just below with the same notes and moves the band marks behind it; a row of one doesn't split.
- (bu-14) {unit} A split row stays apart when another row changes and merges back only when it is the row changed; a band mark on the row's last monster moves with the split.
- (bu-13) {live} The Build window by real clicks as AI: the purpose box, the headers, "Normal" not cut off, Starts with Unaware and its hint; adding the same creature twice (search, then a drag from the Actors sidebar and one from a compendium) gives one row with a count of 2 or 3; split one off, change its Starts, it stays apart; set it back, the rows merge; the notes fold open and shut and keep what was typed; a dropped character is refused in words; a Preview and Place it from that brief.
- (bu-8) {live} A build from a brief with the same creature in three rows and a hidden ranged row at a camp: the tokens are numbered 1 to 3, the lookout stands within 10 squares of the camp, its token is flagged `startHidden` with initiative on Stealth, and holds its shortbow (`carryType` held) with its dogslicer worn.
- (bu-15) {live} A scene whose brief still says level 1 (no `partyLevelSet`) with the level 5 party active: the window opens on 5; type 3: the note shows, a reopen keeps 3; type 5: the note goes.
- (bu-16) {unit} `carriesTreasure` and a swim-only creature's start: a pond, no water, a pond too small, the only water right by the party.
- (bu-17) {live} Build one goblin, drag that goblin from the "Encounter Builder" folder into the creature list, build again: it stands on the map and is still in the sidebar.
- (bu-18) {live} Edit a GM note, press Try another layout with the room choice on: the note keeps the new text.

## Traps
- `scene.tokens` and the like are collections: `.map` and `.filter` work, `.flatMap` doesn't. Use `.contents`.
- A clue page at exact LIMITED shows its note but can't be opened: core's `Note#_canView` allows that only for images. Use OBSERVER on the page; the journal stays at none.
- PF2e sets loot actors to LIMITED for all whatever you pass. A player's `actor.visible` is still false, so it stays out of their sidebar.
- Compendium names repeat, and world actors come first in a search. A brief keeps the UUID.
- KCTG Trade Goods' "treasure" includes livestock and rubble, and consumables "other" include blank runestones. Filter by category.
- The first Preview after a reload takes about 3 s while indexes load.
- A map in plain view gives "every free square is in the party's first view". That's true, not a bug: an open field has nowhere to hide.
- **Preview minimizes the Build window first (0.39.10, code review):** a brief that `prepare` refuses (no creatures, an unknown name) threw with the window still minimized; it is maximized again before the error shows.
- **The window's form is not read between taking Ask Angel's answer and the next draw** (0.44.0, `formStale` in `ui/build.mjs`): the answer's own scene write fires the window's update hook while the old screen is still up, and reading that screen put its empty fields over the answer. The whole story is in `docs/features/ask-angel.md` Traps.

## Open items
- A real encounter from Notion.
- Visioner's per-token Stealth DC on a cache.
- Hazards.
- From the 0.33.1 review, not changed: Place it in the preview dialog places the brief as it was when the dialog opened, so a mind line saved in Monster Minds while it is open is written back over.
