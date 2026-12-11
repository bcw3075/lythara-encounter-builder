# Code review of the Encounter Builder (2026-12-11)

Rhea, 2026-12-11: "look for bugs, poorly written code, ways to improve each project... Make these notes that the projects can see and act on." This file is that review for this module.

**How to use this file.** It is a working list, not a release record. Each finding has an id (EB-1, EB-2...), a severity, where it is, what is wrong, why it matters, a suggested fix, and how it was checked. Nothing here has been fixed: the review changed no code and no other file. When a thread fixes a finding, it changes that finding's **Status** line in place (for example `fixed in 0.53.0`), and files the lesson where `guide` says. Line numbers are those of version 0.52.0; search for the quoted code if they have moved.

**State reviewed:** `main` at `fc7a077`, version 0.52.0, in a cloud sandbox with Node 22. Nothing on a Foundry server or in any world was touched or read, so nothing here was seen live.

**How it was done.** Ten independent reviewers each read one slice of the repo line by line (all 45 files under `scripts/`, `tools/test/unit.mjs`, the tools and the manifest), with the feature docs for their slice. The lead then read the cited code for the High and Medium findings and re-ran the reviewers' small proof scripts. The "Checked" line of each finding says which of three it is:

- **read**: the lead read the cited lines and the fault is plain from the code;
- **proved**: a small Node script against the real module file shows it;
- **reported**: a reviewer who read the whole file reported it, and the lead did not re-read it. Treat it as a lead to confirm.

"To check live" means the code path is real but whether it bites depends on timing or on Foundry or PF2e behaviour that only a live test shows.

**Security and privacy notes are kept privately.** Findings about who may call what, what a player's client can do, text that reaches a window unescaped, and the name gate are not in this public file. They are in the private plan repo; its docs index names the file. A thread fixing things from this list should read that file too.

## The short list

| Id | Severity | What |
|---|---|---|
| EB-1 | High | Stepping the tracker back to the previous turn ends the acting caster's sustained spells |
| EB-2 | Medium | One fight's error when the runner loads stops the catch-up for every later fight |
| EB-3 | Medium | A token deleted in the middle of its turn crashes the turn runner |
| EB-4 | Medium | A turn's note is written back from a stale copy, so the "acted while hidden" words are lost |
| EB-5 | Medium | A party reaction that is skipped or fails stays marked as used |
| EB-6 | Medium | A waiting reaction runs anyway after 120 s, on top of the step still running |
| EB-7 | Medium | Handing in or judging a plan can race with "I'll play this turn myself" |
| EB-8 | Medium | The packet counter is let go by a 4-second timer, not when the labels are saved |
| EB-9 | Medium | `checkPlan` has no line-of-effect test for a Strike, though the turn-loop doc lists one |
| EB-10 | Medium | The flanking helper offers a 10-ft "step" that `checkPlan` then refuses |
| EB-11 | Medium | Point Out: a failed check with no wrong square to give hands over the real square |
| EB-12 | Medium | A "repent or refuse" choice wrapped in a code fence is refused; a fenced plan is read |
| EB-13 | Medium | One `null` row in a brief makes `cleanBrief` throw, and Ask Angel's answer never lands |
| EB-14 | Medium | Party squares off the map: nothing is placed, and the warning blames the map's space |
| EB-15 | Medium | Angel's write can rename a band and repoint its library link that the GM chose; a library write over party lines drops them |
| EB-16 | Medium | Every push to `main` is a release, and nothing on the server side checks it |
| EB-17 | Medium | The unit tests stop at the first exception, need private data, and never load 63% of the code |
| EB-18 | Low | Re-place uses the map's current brief, which may no longer be the one that was built |
| EB-19 | Low | Greater difficult terrain is treated as deep water when placing |
| EB-20 | Low | Haste's extra action: a flee isn't counted as a Stride |
| EB-21 | Low | Reaction prompt clean-up sits after the `try`, so an error leaves the prompt state behind |
| EB-22 | Low | The harm line is added to a turn's note twice |
| EB-23 | Low | Two places still match an actor by object identity, not by id |
| EB-24 | Low | Curse of Recoil: an `else` that belongs to the second `if` only |
| EB-25 | Low | Small faults in `fight.mjs`: `return` for `continue`, two deletion syntaxes, a 12-second wait |
| EB-26 | Low | Look-ups on plain objects reach inherited properties (`constructor`) |
| EB-27 | Low | Small input guards missing in the pure files |
| EB-28 | Low | Words that still say "it", and two wrong reasons given to the thinker |
| EB-29 | Low | Settings and window handlers: unhandled promises, no `onChange`, an unchecked pick |
| EB-30 | Low | Test and tool leftovers: guards that can't fail, a hook check that sees 7 files, a stale `tools/doccheck.py` |
| EB-31 | Low | Docs and comments that no longer match the code |
| EB-32 | Low | Lint leftovers: unused names, duplicate imports |

After the findings: [Holding up through updates](#holding-up-through-foundry-and-pf2e-updates), [Structure](#structure-and-code-that-is-hard-to-change), [Dead code](#dead-and-needless-exports), [Performance](#performance), [Already recorded](#already-recorded-not-new), [What was checked](#what-was-checked), [What was not checked](#what-was-not-checked).

## Findings

### EB-1 (High): stepping the tracker back ends the acting caster's sustained spells

- **Status:** open.
- **Where:** `scripts/fight.mjs:487-494` (`endUnsustained`), called from the turn-change chain at `:865-867`.
- **What is wrong:** the turn-change chain calls `endUnsustained` with `prev = { ...(combat.previous ?? {}) }` whatever way the turn moved. Its second loop ends every spell whose caster was `prev` and that wasn't sustained in `prev.round`: it deletes the areas, removes the `sustain` record and posts the public "didn't Sustain it this turn" card. When the GM presses Previous turn during a caster's turn, `combat.previous` is that caster, whose turn has not ended, so its sustained spells end. The neighbouring call at `:861` (`closeLeftWaiting`) does skip a backward step (`options?.direction !== -1`), and `turn.mjs:997` has `movedOn(prev, now)` for exactly this.
- **Why it matters:** one mis-click on the tracker deletes a live area and its record and posts a public card; stepping forward again does not bring them back.
- **Suggested fix:** guard the call the way `:861` is guarded (direction, or `movedOn`), and add a unit test for "back one turn changes nothing".
- **Checked:** read. Not reproduced live.

### EB-2 (Medium): one fight's error at runner start-up stops the catch-up for the rest

- **Status:** open.
- **Where:** `scripts/fight.mjs:982-1004` (`onRunnerReady`), `await onTurnChange(combat); act(combat);` at `:1002`.
- **What is wrong:** the loop over the world's fights has no `try`/`catch` per fight. If the catch-up of one fight throws (a scene that is gone, a broken flag), the loop ends and no later fight is picked up.
- **Why it matters:** after a reload in the middle of a session, a stale fight left in the world can stop the live one from resuming, with only a console error to show for it.
- **Suggested fix:** wrap each fight's body in `try`/`catch`, log with the fight's id, and carry on.
- **Checked:** read.

### EB-3 (Medium): a token deleted in the middle of its turn crashes the turn runner

- **Status:** open.
- **Where:** `scripts/fight.mjs:3421` (`runTurn`), used at `:3500` and `:3573`.
- **What is wrong:** `const tok = sceneOf(combat).tokens.get(r.tokenId);` has no check for a missing token, and later lines read `tok.object`. If the token was deleted (the GM removes a dead monster while its plan runs or waits), the run throws.
- **Why it matters:** the request is left in whatever state it had, and the turn needs the GM to notice and take it over.
- **Suggested fix:** when `tok` is missing, close the request in words ("its token is gone") the way other give-ups do, and return.
- **Checked:** read.

### EB-4 (Medium): a turn's note is written back from a stale copy

- **Status:** open.
- **Where:** `scripts/fight.mjs:3426-3439` and `:3593-3594` (`runTurn`).
- **What is wrong:** `runTurn` takes a copy of the request (`now`) at `:3426`, then `addNote` at `:3436` writes the "acted while hidden" words to the stored request. Later writes at `:3593-3594` build the note as `[r.note, ...]` from the copy taken before that, so the words added in between are overwritten.
- **Why it matters:** the note is what the GM reads on the card and what the history keeps; a hiding break that happened is silently dropped from it.
- **Suggested fix:** read the request again before each note write, or route every note change through `addNote`.
- **Checked:** read.

### EB-5 (Medium): a party reaction that is skipped or fails stays marked as used

- **Status:** open.
- **Where:** `scripts/fight.mjs:5299-5318` (`runReaction`); `markUsed` writes `rx.<token>` through `writeUsed` (`:4151`); `monsterReactors` skips on it at `:5217`.
- **What is wrong:** `runReaction` writes `reacted.<token>` and, for a party-side reactor, marks the reaction used (`rx.<token>`). The three early exits at `:5304`, `:5312` and `:5318` clear only `reacted.<token>`. The "used" mark stays although no reaction happened.
- **Why it matters:** that creature gets no reaction offer for the rest of the round.
- **Suggested fix:** clear both in one helper, or mark used only once the reaction's first step has gone through.
- **Checked:** read.

### EB-6 (Medium): a waiting reaction runs anyway after 120 s

- **Status:** open. To check live.
- **Where:** `scripts/fight.mjs:5277-5279` (`doReaction`); the shared `let pending = null;` at `:1702`.
- **What is wrong:** `doReaction` waits for the running steps to finish with `for (let t = 0; t < 600 && running.size; t++) await sleep(200);` and then runs the reaction whether or not anything is still running. The step runner keeps its in-flight state in one module-wide `pending`, so two runs at once share it.
- **Why it matters:** a step that waits on a person (a save dialog, a player's reaction prompt) can easily last two minutes. The reaction then starts on top of it and both write the same `pending`.
- **Suggested fix:** when the wait runs out, give the reaction up in words (or keep waiting while the request shows it is waiting on a person) instead of running; longer term, make `pending` per run.
- **Checked:** read. Whether it has happened in a real fight is unknown.

### EB-7 (Medium): handing in or judging a plan can race with "I'll play this turn myself"

- **Status:** open. To check live.
- **Where:** `scripts/fight.mjs:1351-1356` (`submitPlan`), `:1405` (`judgeNow`), `:1421` (`nudge`), `:1428` (`reject`), `:3761` (`playMyself`), `:3416-3429` (`runTurn`).
- **What is wrong:** `playMyself` saves `{ state: "manual", tookAt }`. `submitPlan` checks the state and then saves `state: "submitted"` in a later step; `judgeNow`, `nudge` and `reject` check only `state === "manual"`. A plan that arrives between the GM's press and the saved flag can put the request back to "submitted". Only `runTurn` looks at `tookAt`.
- **Why it matters:** the GM has taken the turn, and the monster's plan runs anyway.
- **Suggested fix:** have every writer refuse when `tookAt` is set (one shared `taken(r)` test), and re-read the request just before the save.
- **Checked:** read. The window is small; not reproduced.

### EB-8 (Medium): the packet counter is let go by a timer

- **Status:** open. To check live.
- **Where:** `scripts/fight.mjs:614-616` (`buildPacket`), `:5625` (`packetsDone`).
- **What is wrong:** the comment says the counter holds "until this packet's labels are saved by its caller", but the code is `packetsBuilding++; setTimeout(() => { packetsBuilding = Math.max(0, packetsBuilding - 1); }, 4000);`. `packetsDone` itself gives up after 5 s. On a slow machine or a big fight, a save that takes longer than that is no longer guarded.
- **Why it matters:** whatever waits on `packetsDone` (reading the labels a packet just made) can read them before they are saved.
- **Suggested fix:** have the caller release the counter in a `finally` after its save; keep the timer only as a long backstop.
- **Checked:** read.

### EB-9 (Medium): `checkPlan` has no line-of-effect test for a Strike

- **Status:** open. To check.
- **Where:** `scripts/turn.mjs:575-588` (the strike step in `checkPlanIt`); `docs/features/turn-loop.md:119`.
- **What is wrong:** the strike step checks the weapon, hands, ammunition, range and reach, and nothing about a wall between attacker and target. The turn-loop doc's table lists "Line of effect: Core collision check on the fight scene [ASSUMPTION...]". A reviewer reports the same for single-target spells.
- **Why it matters:** a monster that perceives a target through a window or by sound can plan a melee or ranged Strike through the wall, and nothing in the plan check stops it.
- **Suggested fix:** trace whether the packet already leaves such targets out (in which case say so in the doc and add a test); if not, add a `ctx` test for the Strike step with the reason in words.
- **Checked:** read for the strike step; the packet side and the run step were not traced, so this may be covered elsewhere.

### EB-10 (Medium): the flanking helper offers a "step" the plan check refuses

- **Status:** open.
- **Where:** `scripts/flank.mjs:80` (`moveNow`); `scripts/turn.mjs:555`.
- **What is wrong:** `moveNow` offers `by: "step"` for any neighbouring square where `world.step` says ok, and passes on its cost. When the monster has already used one diagonal this turn, the next diagonal costs 10 ft, and the block tells the thinker "step, 10 ft". `checkPlan` refuses a step that costs more than 5 ft.
- **Why it matters:** the thinker is told a move is available, plans it, and gets a refusal and a second round for the turn.
- **Suggested fix:** in `moveNow`, offer a step only when `s.cost <= 5`; otherwise fall through to the Stride.
- **Checked:** proved (`flankView` returns `"by":"step","feet":10`).

### EB-11 (Medium): Point Out gives the real square when no wrong square is found

- **Status:** open.
- **Where:** `scripts/pointout.mjs:55` (`allyResult`); the caller is `scripts/fight.mjs:6489`.
- **What is wrong:** `return ok || !wrongAt ? { ..., ok: true, square: [...real] } : { ..., ok: false, square: [...wrongAt], wrong: true };`. An ally that fails its check, when `wrongSquare` finds no square to offer, is recorded as having succeeded, with the true square.
- **Why it matters:** a failed Perception check should leave that ally believing a wrong square; here a crowded or small map turns a failure into a success.
- **Suggested fix:** keep `ok: false` and record "no square believed" (the target stays unnoticed to that ally), and test it.
- **Checked:** proved.

### EB-12 (Medium): a fenced choice is refused

- **Status:** open.
- **Where:** `scripts/brain.mjs:132` (`isChoice`), `:136` (`cleanChoice`); compare `parseLoose` at `:22`, used by `cleanPlan` at `:30`.
- **What is wrong:** plans are read with `parseLoose`, which accepts JSON inside a code fence. A choice (`{ "choice": "repent" }`) is read with strict `JSON.parse`. A fenced choice is not seen as a choice, goes down the plan path and is refused with "The plan has no steps."
- **Why it matters:** the thinker gets a wrong reason and spends another round on a one-word answer, while a champion's reaction waits.
- **Suggested fix:** use `parseLoose` in both, and add the fenced case to the tests.
- **Checked:** proved.

### EB-13 (Medium): one `null` row makes `cleanBrief` throw

- **Status:** open.
- **Where:** `scripts/brief.mjs:18`, `:31`, `:32` (`cleanBrief`); `scripts/askangel.mjs:101-112` (`answerAsk`).
- **What is wrong:** `cleanBrief` maps over `creatures`, `treasure` and `notes` and reads `c.uuid`, `t.uuid`, `n.title` without testing the entry. `cleanBrief({ creatures: [null] })`, `{ treasure: [null] }`, `{ notes: [null] }` and `cleanBrief(null)` all throw. A reviewer reports that `answerAsk` passes a model's raw notes into it, so a `null` in the answer throws before the answer is written, and the Ask Angel box waits out its 10-minute limit.
- **Why it matters:** the function's own comment says "a brief with every field present and in range"; it is the gate for text that comes from a model and from the public API, and it should never throw.
- **Suggested fix:** filter non-objects first (`.filter(x => x && typeof x === "object")`), take `b ?? {}`, and catch in `answerAsk` so a bad answer is written as an error.
- **Checked:** proved for `cleanBrief`; the `answerAsk` path is reported.

### EB-14 (Medium): party squares off the map place nothing

- **Status:** open.
- **Where:** `scripts/place.mjs:75` (`layout`), with the entry squares from `scripts/mapread.mjs` (`buildModel`).
- **What is wrong:** when every party entry square is outside the map (a party token dragged past the edge), `layout` places nothing and warns "<creature>: no space left on this map." for each creature.
- **Why it matters:** the map has space; the real reason is the party's position, and the GM is sent looking in the wrong place.
- **Suggested fix:** test the entry squares first and warn in words ("the party's tokens are off the map"), or clamp them to the nearest map square.
- **Checked:** proved on the pure functions; not seen through the Build window.

### EB-15 (Medium): Angel's write can change what the GM chose on a band, and a library write over party lines drops them

- **Status:** open.
- **Where:** `scripts/bands.mjs:109-110` (`applyBand`); `scripts/library.mjs:40-51` (`libraryPut`) with `applyLines` in `scripts/minds.mjs`.
- **What is wrong:** in `applyBand`, `leader`, `second`, the nature lines and the plan are guarded by `hers(...)` (a line by the GM is not replaced by Angel unless forced). `name` and `lib` are not: a change with `by: "angel"` renames the band and repoints its library link. Separately, `applyLines(..., { library: true })` over lines that hold party-only keys returns only the library keys, so a `libraryPut` on such a page writes the entry back without them (`==mind` replaces the whole flag).
- **Why it matters:** the module's rule is that Angel never replaces what is Rhea's unless she asked. These are two quiet ways around it.
- **Suggested fix:** record who set `name` and `lib` and guard them like `leader`; in `libraryPut`, refuse a page that isn't a library entry or carry the other keys over.
- **Checked:** proved for `applyBand` and for `applyLines`; whether a party page can reach `libraryPut` in normal use is reported, not traced.

### EB-16 (Medium): every push to `main` is a release, and nothing on the server side checks it

- **Status:** open. A process finding.
- **Where:** `module.json:9-10` (manifest and download are raw `main` URLs); `tools/githooks/pre-push`; no `.github/` folder.
- **What is wrong:** the only thing between a commit and every installed copy is the `pre-push` hook, and the hook is switched on per clone (`guide start` does it). A fresh clone has `core.hooksPath` unset (it was unset in the clone this review used), so a push from it goes straight out. There is no CI run, no tag per version, and the download URL has no version in it, so there is no earlier build to go back to except by reverting `main`.
- **Why it matters:** the gate is strong, but it is opt-in. One push from a clone that never ran `guide start` can ship a tree whose zip, tests or privacy scan were never checked, to a world that is in use.
- **Suggested fix:** in order of cost: (1) a small GitHub Action that runs `node tools/test/unit.mjs` (the part that needs no private data, see EB-17) and checks that `dist/` matches the tree; (2) tag each release and keep the tagged zip, so a bad release can be rolled back by pointing at a tag; (3) point `download` at a tagged or versioned URL.
- **Checked:** read (`module.json`, the hook, `git config --get core.hooksPath`). One good sign: the committed zip matches the tree exactly (46 files, every hash equal).

### EB-17 (Medium): the unit tests stop at the first exception, need private data, and never load most of the code

- **Status:** open.
- **Where:** `tools/test/unit.mjs:39` (`check`), `:120-154` and `:1460` (the real-map part), the import list at the top.
- **What is wrong:**
  1. `check(name, ok)` only counts. The file is one long top-level script, so the first uncaught exception ends the run and nothing after it is tested; a failure prints a name, not a place.
  2. The run needs the sibling map module's repo and git-ignored map data (`:121-122`). Without them it stops near the top, so the other 2,000 checks cannot run anywhere but a prepared clone. The real-map part is one block and its output write, easy to split off.
  3. No test imports `fight.mjs`, `builder.mjs`, `library.mjs`, `bandlib.mjs`, `partyrec.mjs`, `roomask.mjs`, `askangel.mjs`, `main.mjs` or anything in `ui/`: 63.4% of the bytes under `scripts/` (1,201,344 of 1,895,960). `fight.mjs` has 149 exports and none is called by a test. Three checks read `fight.mjs` as text and run a slice of it with `eval` (`:2813`) or `new Function` (`:2827`), which breaks the moment that code is reshaped.
- **Why it matters:** every High and Medium bug in this list that is in `fight.mjs` is in code no test can reach. The live checks carry that weight, at a much higher cost per run.
- **Suggested fix:** (a) wrap groups in a small `group(name, fn)` that catches and reports; (b) move the real-map block into its own file that skips cleanly when the data is missing; (c) each time `fight.mjs` is touched, move the pure part of that function into a file the tests import (the pattern `turn.mjs`, `react.mjs` and `pointout.mjs` already follow), starting with the ones behind EB-1, EB-4 and EB-5.
- **Checked:** read, and measured with a script over the imports. The suite itself passes: 2,170 passed, 0 failed.

### EB-18 (Low): Re-place uses the map's current brief

- **Status:** open. To check live.
- **Where:** `scripts/builder.mjs:280-283` (`prepareReplace`).
- **What is wrong:** Re-place lays the built tokens out again from `scene.getFlag(ID, "brief")`. If Ask Angel or `submitBrief` has put a new brief on the map since the build, the layout follows the new brief's roles and states for tokens made from the old one.
- **Suggested fix:** keep the built brief (or its creature rows) on the build record and use that.
- **Checked:** read; the effect is reported.

### EB-19 (Low): greater difficult terrain is treated as deep water when placing

- **Status:** open. To check.
- **Where:** `scripts/builder.mjs:53` (a region's walk difficulty becomes cost 0, 1 or 2); `scripts/mapread.mjs:62` (`fits`: `costs[k] === 2 && !swim` refuses the square).
- **What is wrong:** any square of cost 2 is open only to a swimmer. A region of greater difficult ground that isn't water (rubble, deep snow) gets cost 2 the same way.
- **Suggested fix:** carry "water" as its own grid, or name the assumption in `docs/features/builder.md` if every cost-2 region on these maps is water.
- **Checked:** read.

### EB-20 (Low): Haste's extra action doesn't count a flee

- **Status:** open.
- **Where:** `scripts/turn.mjs:601-602`.
- **What is wrong:** the count of steps that the Haste action may pay for takes `strike`, `stride` and steps marked `fromStride`. A `flee` step is a Stride to the map's edge and isn't counted, so a hasted monster can be refused a plan the rules allow.
- **Suggested fix:** count `flee` (or mark it `fromStride`), with a test.
- **Checked:** read for the filter; whether a flee step carries `fromStride` was not traced.

### EB-21 (Low): reaction prompt clean-up sits after the `try`

- **Status:** open.
- **Where:** `scripts/fight.mjs:4300-4322` (`askReactions`).
- **What is wrong:** the `finally` clears only `rxWatch`. Setting `react: null` and sending the "close" message come after the `try`, so an error inside leaves the stored prompt and the players' open windows behind.
- **Suggested fix:** move both into the `finally`.
- **Checked:** read.

### EB-22 (Low): the harm line is added to the note twice

- **Status:** open.
- **Where:** `scripts/fight.mjs:5029-5032`; `joinNote` at `:2304`.
- **What is wrong:** the same `harmWords` are added once by `addNote` and again inside `gmWords`; `joinNote` doesn't drop repeats.
- **Suggested fix:** add it once, or make `joinNote` drop a line it already holds.
- **Checked:** read.

### EB-23 (Low): two places match an actor by object identity

- **Status:** open.
- **Where:** `scripts/fight.mjs:5167` (`tokenIn`), `:5736` (`onMemoryHp`).
- **What is wrong:** both compare `x.actor === actor`. `onFallen` (`:5556`) was changed to match by id because an unlinked token's actor is a different object from one hook to the next; these two were not.
- **Suggested fix:** compare ids (and the token's own id for unlinked actors), as `onFallen` does.
- **Checked:** read.

### EB-24 (Low): Curse of Recoil's `else` belongs to the second `if` only

- **Status:** open. To check.
- **Where:** `scripts/fight.mjs:4542-4544`.
- **What is wrong:** `if (c.penalty === -1) ...; if (c.penalty === -2) ...; else await conditionFx(... "Off-Guard" ...)`. As written, off-guard is applied on every result except the -2 one, including the -1 one. That may be what is meant (the -2 effect carries off-guard itself, by its comment), but the layout reads like an `else if` chain that lost a word.
- **Suggested fix:** write the three cases out, and check the spell's text for which results make the target off-guard.
- **Checked:** read; the rule itself was not checked.

### EB-25 (Low): small faults in `fight.mjs`

- **Status:** open.
- `:5561`: `if (!f) return;` inside a `for` loop over tokens, where `continue` is meant. Harmless today (one token per call), wrong the day it isn't. **Checked:** read.
- Flag deletion is written two ways: 14 uses of the `-=key` syntax and 23 of the `gone()` helper (`:5760`). One way, in one helper, is what survives the next Foundry change. **Checked:** read (counted).
- `:3128` (`rollSavesOnCard`): the wait for area saves gives up after 12 s and the run carries on; a slow client or a dialog left open reads as "not saved". **Checked:** reported.
- `:1746`: `a.close?.().catch?.(() => {})` in the clean-up of `watched` assumes `close()` returns a promise and never throws at once. **Checked:** reported.

### EB-26 (Low): look-ups on plain objects reach inherited properties

- **Status:** open.
- **Where:** `scripts/route.mjs:37` (`modelName`: `MODEL_WORDS[s]`); `scripts/react.mjs:498` (`cardTrigger`: `card.slug in STAYS`).
- **What is wrong:** a key such as `constructor` or `__proto__` finds the object's inherited property. `apiTotalWords` prints `function Object() { [native code] }` for a model called `constructor`; `cardTrigger` returns a function as `kind` for a slug of `constructor`.
- **Suggested fix:** `Object.hasOwn(table, key)` before reading, or tables made with `Object.create(null)` / `Map`.
- **Checked:** proved. No way for a player to reach either was found; it is tidiness.

### EB-27 (Low): small input guards missing in the pure files

- **Status:** open. Each was run against the real file.
- `brain.mjs` `pickEvent([null, ...])` throws on a `null` entry; `cleanPlan` throws on a step whose `do` is an object without a prototype.
- `minds.mjs` `importPlan` throws when the imported file's `entries` holds a `null`.
- `brief.mjs`: `partyLevelSet` stays `true` when the level given is junk (the level comes out `null`); `claimedXP: true` becomes 1; a note's `at` far off the map (`[-50, 1e9]`) is kept.
- `budget.mjs`: `treasureFor(NaN, ...)` throws; `ledgerLine` matches builds by level with `===`, so a build stored with level `"3"` is not counted at level 3.
- `perceive.mjs:65` `healthEntries` with a two-word list returns no entries, and `healthWord` then gives `???`.
- `react.mjs:737` `castDetail` with no modifier or DC prints "counteract check undefined vs DC undefined".
- `pronoun.mjs` `pro()` leaves an unknown marker (`{Him}`, `{is|are|3}`) in the text without a warning; a test that fails on any `{` left in thinker text would catch the next typo.
- `mapread.mjs` `summarise` overflows the stack on a very large map (a 400 by 400 grid): a spread of the whole grid into `Math.min`/`Math.max`. Real maps are far smaller; a loop costs nothing.
- **Suggested fix:** one line each, with the case added to the unit tests.

### EB-28 (Low): words that still say "it", and two wrong reasons

- **Status:** open.
- `scripts/react.mjs:808-810` (`curseWords`): "fails at its Will save, so its ranged attack... it is off-guard"; `:218`, `:220` (`rx5Words`); `scripts/memory.mjs:122` ("strikes at those who move away from it"). The pronoun rule (`docs/features/pronouns.md`) wants markers and `pro()`. Its own leftover list at line 60 names some places; these are not on it. **Checked:** proved for the first and third, reported for `rx5Words`.
- `scripts/move.mjs:295` (`routeWords`): a target square walled in on all sides, on a large map, is refused as "far beyond its Speed" (the search runs out of budget) where the true reason is "no way there". On a small map the same case says "no way". **Checked:** proved.
- `scripts/area.mjs:113` (`crossesWall`): a line that only touches the end point of a wall counts as crossing it, so a creature diagonally past a wall's tip is left out of an area. **Checked:** proved; which reading PF2e intends was not checked.

### EB-29 (Low): settings and window handlers

- **Status:** open.
- `scripts/main.mjs:144`: the fight's route is fixed on `combatStart` only. A fight that was begun before the module was switched on, or whose start the runner missed, has no route until something else sets it. **Checked:** reported.
- `scripts/main.mjs`: the `runner` setting has no `onChange`. The runner's start-up (`onRunnerReady`, called once on `ready` at `:163`) is therefore not run for a newly named runner until that client reloads, so a fight in progress is not picked up when the runner is changed mid-session. **Checked:** read.
- `scripts/main.mjs:114`: the `enrichHTML(...).then(...)` chain in `activateNote` has no `catch`. `scripts/ui/turns.mjs:491`: `setFlag(...)` in a checkbox handler is not awaited or caught, so a refused write shows nothing and the box stays ticked. **Checked:** read.
- `scripts/ui/turns.mjs:452`: a square picked on the canvas is stored without testing that it is on the map. **Checked:** read.
- `scripts/main.mjs:93` and `:154` say only `preDeleteCombat` returns a value from a hook, but `activateNote` (`:115`) returns `false` on purpose. The comments should name both. **Checked:** read.
- `scripts/main.mjs`: four separate `updateCombat` handlers. They work; one handler that calls four named functions in a fixed order would make the order a decision instead of an accident of the file. **Checked:** read.

### EB-30 (Low): test and tool leftovers

- **Status:** open.
- `tools/test/unit.mjs:1459`: the "hook handlers return nothing" guard scans seven files with one regular expression. It misses a handler passed by name and one registered in a loop, and the other 38 files. **Checked:** read; a reviewer's probe shows the misses.
- Checks that cannot fail were reported at `unit.mjs:143`, `:258-259`, `:297`, `:760`, and 17 checks pin a literal version number or carry a stale name. **Checked:** reported.
- `tools/doccheck.py` is an early copy of the doc check that the shared tools replaced; nothing calls it. Delete it or point it at the shared one. **Checked:** read (its header describes the old use).
- `module.json`: no `license`, `readme`, `bugs` or `changelog` fields and no LICENSE file in a public repo; the `pf2e` relationship has a `minimum` and no `verified`; core `verified` is "14.370". **Checked:** read.

### EB-31 (Low): docs and comments that no longer match the code

- **Status:** open. Reported by the reviewers of each slice unless marked; fix each in its one home.
- `docs/DEVELOPING.md`: the layout table lists about 18 of the 45 script files; a line still says `legal.mjs` is `checkPlan`; the `checkPlan` coverage list is stale; line 83.
- `tools/test/README.md`: describes an earlier shape of the tests.
- Feature docs: `spells.md:42`, `reactions.md:80` and `:96`, `turn-loop.md:119` (EB-9), `builder.md:48` and `:110`, `module.md:72`, `history.md:40`, `pronouns.md:33` and `:60`.
- Code comments: `brain.mjs:1-3` and `:111` (a path that is no longer taken), `turn.mjs:2`, `ui/minds.mjs:1-3`, `party.mjs:105-107`, `fight.mjs:614-615` (EB-8), `main.mjs:93`, `:154` (EB-29), and JSDoc blocks that sit above the wrong function in several files.

### EB-32 (Low): lint leftovers

- **Status:** open. From ESLint 9 with its recommended rules, run on a copy of `scripts/`.
- Unused names: `suggestedLevel` (`askangel.mjs:5`), `info` (`builder.mjs:192`), `scene` (`fight.mjs:1974`), `act` (`fight.mjs:6447`), `DEGREES` (`history.mjs:9`), `tactics` (`minds.mjs:225`), `say` (`orders.mjs:89`), `centre` (`place.mjs:14`), `fromMine` (`ui/minds.mjs:94`), and several unused `catch (e)` names.
- The same module imported twice or more: `main.mjs` (8), `ui/turns.mjs` (7), `fight.mjs:5`, `ui/minds.mjs:11`.
- One empty block (`ui/turns.mjs:496`, a deliberate `catch {}`), a few needless escapes.
- No undefined names, duplicate keys or unreachable code. A lint step in the gate (even with only `no-undef`, `no-unused-vars`, `no-dupe-keys`) would keep it that way for free: the module has no build step, so a typo in a rarely run branch is found only when that branch runs live.

## Holding up through Foundry and PF2e updates

The module leans on other code's insides in many places. Each is a place a core, system or module update can break without any error at load. They are listed so that a version bump has a checklist; most cannot be removed, but each can fail in words.

- **Other modules' files, imported by path:** `fight.mjs:188` (the ranged-combat module's `scripts/weapons/system.js`), `:2113` (the visibility module's `scripts/<name>`). A renamed file in their next release is a caught warning and a silent loss of the feature. Worth a start-up line that says which of these loaded.
- **Other modules' APIs and flags:** the visibility module's `api` and settings (`fight.mjs:131`), the target-helper flags of a toolbelt module (`partyrec.mjs:30`), the HUD, workbench and conditions modules by id.
- **PF2e sheet and roll internals:** `getSheetData()` and its `groups`/`active` shape for spells (`fight.mjs:409-420`), the `DamageRoll` class found by name (`:909`, `:2427`), message context fields.
- **Chat card HTML read with regular expressions:** `react.mjs:237-241` (the "Trigger" paragraph), `:475-482` (trait tags), `partyrec.mjs:28-44` (the action title), `fight.mjs:5698` (`data-applications` on a damage card). English-only, and tied to the system's templates.
- **Compendium ids written out:** `fight.mjs:4079-4081` (spell and feat effects), `:5142` (conditions), `builder.mjs:66` (the monster packs searched first). A remaster or a pack rename leaves these pointing at nothing.
- **The table of known reactions** (`react.mjs:18-187`): by slug and by English name.
- **Suggested fix for the group:** one `health()` function, run on `ready` for the GM, that tries each of these (the imports, one id from each table, the packs, the classes by name) and posts one line naming what was not found. Today each fails alone and quietly. The version baseline check after an update would then be a single read.

## Structure and code that is hard to change

The sizes were measured; the counts of repeated code are as the reviewers reported them.

- `scripts/fight.mjs` is 6,794 lines and 787 KB: 41% of the module's bytes in one file, with module-wide state (`pending`, `running`, `packetsBuilding`, `rxWatch`) shared by every function in it. `runTurn` is about 155 lines with about 40 ways out; `checkPlanIt` in `turn.mjs` is about 400 lines. Most findings above are in code of this shape. The way out is the one in EB-17: move the pure part of a function out when it is next touched, so it gains tests as it leaves.
- Very long lines: many statements per line and lines of several hundred characters are the house style, and `ui/turns.mjs:236` is one template line of 3,884 characters. A diff of such a line shows the whole line; reviewers (and the review step of the protocol) pay for it every time.
- The same sequence written several times: applying damage (5 copies), the flat check roll (6), the degree of success (3), and two `esc` functions (`journal.mjs:4`, `speech.mjs:11`) with different rules for quotes.
- Names that shadow an outer name, and JSDoc comments left above a different function after edits, in several files.
- The Combat document's flag grows through the whole fight (requests, logs, events are never pruned), and every write sends the changed part to every client. See Performance.

## Dead and needless exports

Reported as exported but used nowhere outside their own file (some not used at all): `ammoOf`, `standIn`, `beingFlags`, `judge`, `monsterBlock`, `escapeXP`, `notePeople`, `reactionsFor`, `reactionUsed`, `deedLine`, `NOTEBOOK_SCHEMA`, `pronounWord`, `tookFlank`, `INTERACT_MAX`, `LEVEL_DC`. Of the 883 exports under `scripts/`, 623 are in files the tests import, and 111 of those are never named by a test. A pass with a tool that lists unused exports, then removing the word `export` (or the function), makes the real surface of each file visible. Check `docs/features/*.md` frontmatter before deleting: the doc check wants every owned name to exist.

## Performance

Reported by the reviewers from reading the code; none was measured in a live fight. They are costs that grow with the size of the fight or the map.

- `buildPacket` reads the map twice (`readMap`) and runs `sense` for the acting monster each time a packet is built.
- `monsterReactors` runs a full `sense` for each possible reactor on each token move.
- `findRoute` asks the wall test up to eight times per state, and the flank search has no cap on the squares it tries.
- The History window recomputes `signature()` (a `JSON.stringify` of every request) on each redraw (`ui/history.mjs`).
- `bandlib.mjs` runs `cleanBrief` once per token where once per call would do.
- `readMap` tests every region against every square.
- `buildModel` took 0.9 s for a 200 by 200 map with 8 party squares in Node; fine for a build, worth knowing before a very large map.
- The fight's flag is never pruned (above). Dropping the logs of closed requests older than a round or two, or keeping them in a journal page, would keep each update small.

A cheap first step is a timing line around `buildPacket` and `sense` behind a debug setting, so the next live round gives numbers.

## Already recorded, not new

The reviewers also came across these, which the repo's docs or `docs/unverified.md` already hold; they are not counted above: the Raise a Shield limit, ammunition with the ranged-combat module, plurals in the name gate, two GMs writing the library at once (accepted), the library and brief being readable from a console, the Blood Vendetta weakness left on, and the "it" leftovers listed in `pronouns.md`. The 2026-11-23 whole-code review (at 0.39.9, fixed in 0.39.10) is in the private repo; its deferred speed-ups overlap the Performance section here.

## What was checked

- Every file under `scripts/` and `scripts/ui/` (45 files, 15,825 lines), `tools/test/unit.mjs` (2,874 lines), `tools/`, `module.json`, `.modtools.json`, and the feature docs for each slice, read line by line by ten reviewers, each on its own slice.
- `node tools/test/unit.mjs`: 2,170 passed, 0 failed (three runs).
- ESLint 9, recommended rules, on a copy of `scripts/`: 41 warnings (EB-32), and one "error" that is only the lint config not knowing the `libWrapper` global.
- The committed zip against the tree: identical.
- Which exports the tests name, and which files they import (EB-17).
- The lead read the cited code for EB-1 to EB-25 (the parts marked "reported" aside) and re-ran the proof scripts behind EB-10 to EB-15 and EB-26 to EB-28.

## What was not checked

- **Nothing live.** No Foundry server, world or browser was used. Every "to check live" above is open, and no finding was reproduced in a running fight.
- **PF2e's and Foundry's own source** was not on the machine. Statements about what a rule or an API does (off-guard on Curse of Recoil, a wall's end point, how a hook passes `direction`) rest on the module's own comments and docs, not on the system's code.
- **The gate was not run** (`gate.py` builds the zip and stamps the tree, which would change tracked files), nor `guide` or the shared doc check. Only the privacy scan was run, on this file, before it was pushed.
- **Items marked "reported"** were not re-read by the lead. The Low findings are the ones that could be re-checked from the code or a proof script; the reviewers noted more small items of the same kinds (a missing guard, a stale comment, a needless export) than are listed here, so a second pass over any one file is likely to find a few more.
- **The sibling modules and the bridge** were read only where this module calls them; each has its own review.
- **Whether each finding matters at the table.** Severity here is "how wrong is the code", judged cold. A thread that knows how fights really run should re-rank before fixing.
