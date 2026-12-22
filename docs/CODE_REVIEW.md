# Code review of the Encounter Builder (2026-12-11)

Rhea, 2026-12-11: "look for bugs, poorly written code, ways to improve each project... Make these notes that the projects can see and act on." This file is that review for this module.

**How to use this file.** It is a working list, not a release record. Each finding has an id (EB-1, EB-2...), a severity, where it is, what is wrong, why it matters, a suggested fix, and how it was checked. Nothing here has been fixed: the review changed no code and no other file. When a thread fixes a finding, it changes that finding's **Status** line in place (for example `fixed in 0.53.0`), and files the lesson where `guide` says. Line numbers are those of version 0.52.0; search for the quoted code if they have moved.

**State reviewed:** `main` at `fc7a077`, version 0.52.0, in a cloud sandbox with Node 22. Nothing on a Foundry server or in any world was touched or read, so nothing here was seen live.

**How it was done.** Ten independent reviewers each read one slice of the repo line by line (all 45 files under `scripts/`, `tools/test/unit.mjs`, the tools and the manifest), with the feature docs for their slice. The lead then read the cited code for the High and Medium findings and re-ran the reviewers' small proof scripts. The "Checked" line of each finding says which of three it is:

- **read**: the lead read the cited lines and the fault is plain from the code;
- **proved**: a small Node script against the real module file shows it;
- **reported**: a reviewer who read the whole file reported it, and the lead did not re-read it. Treat it as a lead to confirm.

"To check live" means the code path is real but whether it bites depends on timing or on Foundry or PF2e behaviour that only a live test shows.

**Second pass, the same day.** Rhea then asked for the work to continue with a more thorough job on the code. Eleven fresh reviewers each took one slice and traced it again function by function, following the calls across files. Each was given the first pass's findings for its slice to confirm or refute, and wrote small proof scripts where a pure file allowed. The lead then read the cited code and re-ran the proofs for the new Medium findings and for every first-pass finding whose verdict changed. What it added to this file:

- Each first-pass finding (EB-1 to EB-32) now ends with a **Second pass** line: its verdict, and what changed. 30 of the 32 hold, and many are wider than first written. EB-24 is withdrawn, one item of EB-25 is withdrawn, and EB-26 turned out to be reachable in play. Two suggested fixes were unsafe as written and are corrected (EB-5, EB-29); one more carries a warning (EB-28).
- New findings are EB-33 to EB-55, under [Second-pass findings](#second-pass-findings): 12 Medium, and 11 Low entries that group about 60 smaller items by area.
- Two more words on a "Checked" line. **traced**: someone followed the path through the code by hand, call by call, because it needs Foundry and no script can show it. **reviewer's script**: a second-pass reviewer's Node script shows it and the lead did not run that script again. "Proved (re-run by the lead)" means the lead did.

**Security and privacy notes are kept privately.** Findings about who may call what, what a player's client can do, text that reaches a window unescaped, and the name gate are not in this public file. They are in the private plan repo; its docs index names the file. The second pass added to that file as well. A thread fixing things from this list should read that file too.

## The short list

In order of severity; EB-33 and later are from the second pass. Within Medium, the lead would fix these first: EB-33, EB-35 and EB-34 (a turn that loses damage or acts at the wrong time), then EB-3, EB-7 with EB-36, and EB-9.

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
| EB-33 | Medium | A reaction that runs inside a turn's step empties the shared `pending` box, and the step's damage is rolled but never applied |
| EB-34 | Medium | A plan judged after the turn moved on becomes "ready" for the old turn; on Auto its first step runs on another creature's turn |
| EB-35 | Medium | The module's own write that keeps the turn in place runs the whole turn-change chain in mid-turn |
| EB-36 | Medium | Play it myself is overwritten by most ways a step can end, and by a map that won't open |
| EB-37 | Medium | Hold is lost when a player's save lands |
| EB-38 | Medium | A stale token, or a canvas on another scene, silently skips the look between steps |
| EB-39 | Medium | Tremorsense finds a creature in the air when the perceiver stands on the ground |
| EB-40 | Medium | The visibility module's automatic system plus token vision off: every monster observes everyone |
| EB-41 | Medium | An unanswered Ask Angel or room question comes back to life after the world is launched again |
| EB-42 | Medium | A creature larger than one square is judged only by its top-left square when placing |
| EB-43 | Medium | Angel's `library.put` can rename a library kind the GM named and file it elsewhere |
| EB-44 | Medium | History's "Save to journal" pressed twice makes duplicates, and the party record learns the fight twice |
| EB-56 | Medium | A brief Angel hands in replaces the scene's bands wholesale (found in 0.55.0) |
| EB-18 | Low | Re-place uses the map's current brief, which may no longer be the one that was built |
| EB-19 | Low | Greater difficult terrain is treated as deep water when placing |
| EB-20 | Low | Haste's extra action: a flee isn't counted as a Stride |
| EB-21 | Low | Reaction prompt clean-up sits after the `try`, so an error leaves the prompt state behind |
| EB-22 | Low | The harm line is added to a turn's note twice |
| EB-23 | Low | Two places still match an actor by object identity, not by id |
| EB-25 | Low | Small faults in `fight.mjs`: `return` for `continue`, two deletion syntaxes, a 12-second wait (the wait is withdrawn in the second pass) |
| EB-26 | Low | Look-ups on plain objects reach inherited properties (`constructor`); reachable in play (second pass) |
| EB-27 | Low | Small input guards missing in the pure files |
| EB-28 | Low | Words that still say "it", and two wrong reasons given to the thinker |
| EB-29 | Low | Settings and window handlers: unhandled promises, no `onChange`, an unchecked pick |
| EB-30 | Low | Test and tool leftovers: guards that can't fail, a hook check that sees 7 files, a stale `tools/doccheck.py` |
| EB-31 | Low | Docs and comments that no longer match the code |
| EB-32 | Low | Lint leftovers: unused names, duplicate imports |
| EB-45 | Low | Plans and events between the thinker and the runner: six small faults |
| EB-46 | Low | Sustained spells, recharge and saves at the edges of a turn |
| EB-47 | Low | Reactions: a step that repeats, a reloaded player never asked again, and eight more |
| EB-48 | Low | Cards, checks and buttons: a possible second flat check, unstamped cards, buttons not disabled |
| EB-49 | Low | What a monster reads: temporary HP, a read call that isn't read-only, escape lines by label letter |
| EB-50 | Low | Speech, orders and commands |
| EB-51 | Low | Minds, pronouns and the model row: short pronoun forms come out wrong |
| EB-52 | Low | Building and placing: a locked room, two builds at once, a failed rebuild, native levels |
| EB-53 | Low | Windows: drafts kept across fights and four more |
| EB-54 | Low | Smaller notes from the second pass |
| EB-55 | Low | Tests that test the source text, and ten behaviours with no test |
| EB-24 | Withdrawn | Curse of Recoil: an `else` that belongs to the second `if` only (second pass: the code is right) |

After the findings: [Second-pass findings](#second-pass-findings), [Holding up through updates](#holding-up-through-foundry-and-pf2e-updates), [Structure](#structure-and-code-that-is-hard-to-change), [Dead code](#dead-and-needless-exports), [Performance](#performance), [Already recorded](#already-recorded-not-new), [What was checked](#what-was-checked), [What was not checked](#what-was-not-checked).

## Findings

### EB-1 (High): stepping the tracker back ends the acting caster's sustained spells

- **Status:** fixed in 0.53.0 (2026-12-11): a step back is classed as "back" and ends nothing; checked live (a Sustain record and a spent reaction survived a real Previous turn). Record: `docs/changes/0.53.0.md`.
- **Where:** `scripts/fight.mjs:487-494` (`endUnsustained`), called from the turn-change chain at `:865-867`.
- **What is wrong:** the turn-change chain calls `endUnsustained` with `prev = { ...(combat.previous ?? {}) }` whatever way the turn moved. Its second loop ends every spell whose caster was `prev` and that wasn't sustained in `prev.round`: it deletes the areas, removes the `sustain` record and posts the public "didn't Sustain it this turn" card. When the GM presses Previous turn during a caster's turn, `combat.previous` is that caster, whose turn has not ended, so its sustained spells end. The neighbouring call at `:861` (`closeLeftWaiting`) does skip a backward step (`options?.direction !== -1`), and `turn.mjs:997` has `movedOn(prev, now)` for exactly this.
- **Why it matters:** one mis-click on the tracker deletes a live area and its record and posts a public card; stepping forward again does not bring them back.
- **Suggested fix:** guard the call the way `:861` is guarded (direction, or `movedOn`), and add a unit test for "back one turn changes nothing".
- **Checked:** read. Not reproduced live.
- **Second pass:** confirmed, and wider (read; the pure part proved). On a step back the handler also runs `markTurn` (`fight.mjs:862`), `turnReactions` (`:863`), `leaveWaiting` and `finishBack` (`:865-867`) as if a turn had ended; only `closeLeftWaiting` (`:861`) tests `options?.direction !== -1`. So Previous turn also lapses the ready reaction offers, gives a monster back a reaction it has spent (`reacted` and `rx` are cleared, `:5354-5366`), drops the reaction effects that last until the turn ends, and ends "until the end of its next turn" effects early (`endOwnTurnFx`). Don't fix it by testing `direction` alone: a turn write that keeps the same creature also reaches this handler (EB-35), and `movedOn` reads a shifted index for the same creature as a turn change (proved). Compare the combatant id and the round with the last ones seen (`turnOf`, `:834`), and treat a step back as "no turn ended".

### EB-2 (Medium): one fight's error at runner start-up stops the catch-up for the rest

- **Status:** fixed in 0.54.0 (2026-12-12): each fight's catch-up runs on its own in a try (`catchUp`), so one fight's error can't stop the rest; checked live (a runner reload during a turn stopped it with its note, and Next step carried on). Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/fight.mjs:982-1004` (`onRunnerReady`), `await onTurnChange(combat); act(combat);` at `:1002`.
- **What is wrong:** the loop over the world's fights has no `try`/`catch` per fight. If the catch-up of one fight throws (a scene that is gone, a broken flag), the loop ends and no later fight is picked up.
- **Why it matters:** after a reload in the middle of a session, a stale fight left in the world can stop the live one from resuming, with only a console error to show for it.
- **Suggested fix:** wrap each fight's body in `try`/`catch`, log with the fight's id, and carry on.
- **Checked:** read.
- **Second pass:** confirmed as written (traced).

### EB-3 (Medium): a token deleted in the middle of its turn crashes the turn runner

- **Status:** fixed in 0.54.0 (2026-12-12): the runner checks the token at the start and before each step and stops with a note instead of throwing; checked live (a token deleted between Auto steps stopped the turn cleanly, no console error). Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/fight.mjs:3421` (`runTurn`), used at `:3500` and `:3573`.
- **What is wrong:** `const tok = sceneOf(combat).tokens.get(r.tokenId);` has no check for a missing token, and later lines read `tok.object`. If the token was deleted (the GM removes a dead monster while its plan runs or waits), the run throws.
- **Why it matters:** the request is left in whatever state it had, and the turn needs the GM to notice and take it over.
- **Suggested fix:** when `tok` is missing, close the request in words ("its token is gone") the way other give-ups do, and return.
- **Checked:** read.
- **Second pass:** confirmed, and it is three cases, not one (read). (a) The token is gone when the run starts: `tok` is read once at `:3421`; `lookAgain` throws a TypeError that the `try` at `:3437` catches, so the card says "stopped" with a raw JavaScript message. (b) A later step of the same turn reads `tok.name` (`:3456`, `:3460`, `:3477`, `:3481`), `tok.object` (`:3500`) and `tok.actor` (`:3519`) outside any `try`: the error is uncaught and the request is left "running". (c) The token is deleted in mid-turn: `tok` is then a stale document, `lookAgain` answers "no changes" without a word (`:3573`, see EB-38), a Strike or Stride stops with the "couldn't open the map" words (the wrong reason), and steps that need no canvas (Say, Order, Sustain, Release, Draw, Interact, Command, a posture) may still act for a creature that is gone. `gather` (`:1009`) lacks the same guard. Fix: read the token again at the top of each turn of the loop, and stop in words when it is gone.

### EB-4 (Medium): a turn's note is written back from a stale copy

- **Status:** fixed in 0.54.0 (2026-12-12): a re-plan reads a fresh copy of the request. Unit-checked; seen live in a re-plan after a move between steps. Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/fight.mjs:3426-3439` and `:3593-3594` (`runTurn`).
- **What is wrong:** `runTurn` takes a copy of the request (`now`) at `:3426`, then `addNote` at `:3436` writes the "acted while hidden" words to the stored request. Later writes at `:3593-3594` build the note as `[r.note, ...]` from the copy taken before that, so the words added in between are overwritten.
- **Why it matters:** the note is what the GM reads on the card and what the history keeps; a hiding break that happened is silently dropped from it.
- **Suggested fix:** read the request again before each note write, or route every note change through `addNote`.
- **Checked:** read.
- **Second pass:** confirmed, narrower (traced): the note is lost only where `replan` ends the turn. Fix: hand `replan` a fresh copy at `:3439`, `{ ...request(combat, requestId), id: requestId }`.

### EB-5 (Medium): a party reaction that is skipped or fails stays marked as used

- **Status:** fixed in 0.54.0 (2026-12-12): a skipped or failed reaction gives the reaction back (`unspend`); checked live (Skip on a Reactive Strike, then the same monster was offered it again that turn). Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/fight.mjs:5299-5318` (`runReaction`); `markUsed` writes `rx.<token>` through `writeUsed` (`:4151`); `monsterReactors` skips on it at `:5217`.
- **What is wrong:** `runReaction` writes `reacted.<token>` and, for a party-side reactor, marks the reaction used (`rx.<token>`). The three early exits at `:5304`, `:5312` and `:5318` clear only `reacted.<token>`. The "used" mark stays although no reaction happened.
- **Why it matters:** that creature gets no reaction offer for the rest of the round.
- **Suggested fix:** clear both in one helper, or mark used only once the reaction's first step has gone through.
- **Checked:** read.
- **Second pass:** confirmed; the suggested fix is corrected (read). Clear the mark only when the module set it for that same reaction (`by === "module"`, as `refund` tests at `:5085`). Clearing it always would also clear a reaction the player ticked by hand.

### EB-6 (Medium): a waiting reaction runs anyway after 120 s

- **Status:** fixed in 0.54.0 (2026-12-12): after the 2-minute wait the reaction stays offered with a note instead of running on top of the step. The 2-minute path wasn't provoked live (u-205). Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/fight.mjs:5277-5279` (`doReaction`); the shared `let pending = null;` at `:1702`.
- **What is wrong:** `doReaction` waits for the running steps to finish with `for (let t = 0; t < 600 && running.size; t++) await sleep(200);` and then runs the reaction whether or not anything is still running. The step runner keeps its in-flight state in one module-wide `pending`, so two runs at once share it.
- **Why it matters:** a step that waits on a person (a save dialog, a player's reaction prompt) can easily last two minutes. The reaction then starts on top of it and both write the same `pending`.
- **Suggested fix:** when the wait runs out, give the reaction up in words (or keep waiting while the request shows it is waiting on a person) instead of running; longer term, make `pending` per run.
- **Checked:** read. Whether it has happened in a real fight is unknown.
- **Second pass:** confirmed, and it feeds EB-33 (read): the reaction that runs after 120 s shares `pending` with the step that is still running, so whichever of the two finishes first breaks the other's wait for its card. The mirror case exists too: `reactionsClear` (`:5284`) gives up after 60 s and the monster's next step starts in the middle of a reaction (EB-47).

### EB-7 (Medium): handing in or judging a plan can race with "I'll play this turn myself"

- **Status:** fixed in 0.54.0 (2026-12-12): a turn the GM took over ("Play it myself") stays hers: writes that would move it out of manual are dropped (`keepManual`, `keepManualTurns`, used by every save), so a plan handed in or judged after the press can't take it back. Checked live with EB-36 (the race itself wasn't reproduced). Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/fight.mjs:1351-1356` (`submitPlan`), `:1405` (`judgeNow`), `:1421` (`nudge`), `:1428` (`reject`), `:3761` (`playMyself`), `:3416-3429` (`runTurn`).
- **What is wrong:** `playMyself` saves `{ state: "manual", tookAt }`. `submitPlan` checks the state and then saves `state: "submitted"` in a later step; `judgeNow`, `nudge` and `reject` check only `state === "manual"`. A plan that arrives between the GM's press and the saved flag can put the request back to "submitted". Only `runTurn` looks at `tookAt`.
- **Why it matters:** the GM has taken the turn, and the monster's plan runs anyway.
- **Suggested fix:** have every writer refuse when `tookAt` is set (one shared `taken(r)` test), and re-read the request just before the save.
- **Checked:** read. The window is small; not reproduced.
- **Second pass:** confirmed, and harder to fix than first written (read). `playMyself` is a blind partial write, and `runTurn`'s guard reads `took = r.tookAt` when the new stamp is already there, so that guard passes. Fix it on the readers: `submitPlan` and `judgeNow` read the request again just before they write and stop when it is "manual"; or keep Play it myself in a field those writers never set. EB-36 lists the other writes that overwrite it.

### EB-8 (Medium): the packet counter is let go by a timer

- **Status:** fixed in 0.54.0 (2026-12-12): the packet hold is released by its caller (`holdPacket`, `releasePackets`), with a 60 s backstop only. Unit-checked; live turns ran normally. Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/fight.mjs:614-616` (`buildPacket`), `:5625` (`packetsDone`).
- **What is wrong:** the comment says the counter holds "until this packet's labels are saved by its caller", but the code is `packetsBuilding++; setTimeout(() => { packetsBuilding = Math.max(0, packetsBuilding - 1); }, 4000);`. `packetsDone` itself gives up after 5 s. On a slow machine or a big fight, a save that takes longer than that is no longer guarded.
- **Why it matters:** whatever waits on `packetsDone` (reading the labels a packet just made) can read them before they are saved.
- **Suggested fix:** have the caller release the counter in a `finally` after its save; keep the timer only as a long backstop.
- **Checked:** read.
- **Second pass:** confirmed, worse (read): the 4 seconds start before the packet is built, and `showGroundPicture` alone can take up to 15 s, so the counter is often let go before the labels are saved. Fix: `buildPacket` returns a `release()` that its caller runs in a `finally` after the save.

### EB-9 (Medium): `checkPlan` has no line-of-effect test for a Strike

- **Status:** fixed in 0.55.0 (2026-12-12): a Strike, a one-target spell (Heal and Harm too), Elemental Blast, Escape, keeping hold, a Grab or Trip after a hit and an attack ability at one creature are refused through a solid wall (`effectBetween` on the same solid walls areas use: Rhea's 2026-11-07 rule, so a window that blocks only movement and a trunk don't stop it). Unit-checked; live 2026-12-12 (tl-14) a Strike through a shut door was refused and accepted with it open. Record: `docs/changes/0.55.0.md`.
- **Where:** `scripts/turn.mjs:575-588` (the strike step in `checkPlanIt`); `docs/features/turn-loop.md:119`.
- **What is wrong:** the strike step checks the weapon, hands, ammunition, range and reach, and nothing about a wall between attacker and target. The turn-loop doc's table lists "Line of effect: Core collision check on the fight scene [ASSUMPTION...]". A reviewer reports the same for single-target spells.
- **Why it matters:** a monster that perceives a target through a window or by sound can plan a melee or ranged Strike through the wall, and nothing in the plan check stops it.
- **Suggested fix:** trace whether the packet already leaves such targets out (in which case say so in the doc and add a test); if not, add a `ctx` test for the Strike step with the reason in words.
- **Checked:** read for the strike step; the packet side and the run step were not traced, so this may be covered elsewhere.
- **Second pass:** confirmed as a fault in the code, not only in the doc (proved on the plan side, traced through the run). A monster that perceives a creature through a wall by an imprecise sense other than hearing (scent, tremorsense) has it as "hidden" with `canTarget: true`: `perceive.mjs:37-42` skips only hearing when a wall blocks. `gather` (`fight.mjs:1015`) gives the plan check no wall field, `checkPlan` (`turn.mjs:575-588`) tests the weapon, the hands, the ammunition and the range, and `runStrike` (`fight.mjs:1762-1830`) has no collision test. Proof: a plan of two Strikes at a creature behind a wall, known by scent, is accepted. The same gap is in one-target spells (`turn.mjs:659-662`), Elemental Blast (`:845-847`), Escape (`:893-899`) and a follow-up Grab or Trip (`:941-942`). Fix: a `ctx.effect(from, to)` built on `CONFIG.Canvas.polygonBackends.move.testCollision` (as `fight.mjs:1290` already uses), tested in `checkPlan` for each of these, and correct `docs/features/turn-loop.md:119`. To check live: whether PF2e's own roll refuses such a Strike.

### EB-10 (Medium): the flanking helper offers a "step" the plan check refuses

- **Status:** fixed in 0.54.0 (2026-12-12): the flanking helper offers only a 5 ft Step. Unit-checked. Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/flank.mjs:80` (`moveNow`); `scripts/turn.mjs:555`.
- **What is wrong:** `moveNow` offers `by: "step"` for any neighbouring square where `world.step` says ok, and passes on its cost. When the monster has already used one diagonal this turn, the next diagonal costs 10 ft, and the block tells the thinker "step, 10 ft". `checkPlan` refuses a step that costs more than 5 ft.
- **Why it matters:** the thinker is told a move is available, plans it, and gets a refusal and a second round for the turn.
- **Suggested fix:** in `moveNow`, offer a step only when `s.cost <= 5`; otherwise fall through to the Stride.
- **Checked:** proved (`flankView` returns `"by":"step","feet":10`).
- **Second pass:** confirmed (proved). Fix: offer the step only when `s.cost <= 5`; otherwise offer a Stride.

### EB-11 (Medium): Point Out gives the real square when no wrong square is found

- **Status:** fixed in 0.54.0 (2026-12-12): a failed Point Out with no wrong square gives no square, and the words say they learn nothing of where it is. Unit-checked. Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/pointout.mjs:55` (`allyResult`); the caller is `scripts/fight.mjs:6489`.
- **What is wrong:** `return ok || !wrongAt ? { ..., ok: true, square: [...real] } : { ..., ok: false, square: [...wrongAt], wrong: true };`. An ally that fails its check, when `wrongSquare` finds no square to offer, is recorded as having succeeded, with the true square.
- **Why it matters:** a failed Perception check should leave that ally believing a wrong square; here a crowded or small map turns a failure into a success.
- **Suggested fix:** keep `ok: false` and record "no square believed" (the target stays unnoticed to that ally), and test it.
- **Checked:** proved.
- **Second pass:** confirmed at the real caller (proved): `fight.mjs:6486` passes `taken` as every footprint on the map, so "no wrong square is free" can happen in play, and the failed check then returns the real square with `ok: true`. The GM's box (`pointout.mjs:62`) says "success" as well. The comment at `pointout.mjs:40` ("never on a real map") is not true.

### EB-12 (Medium): a fenced choice is refused

- **Status:** fixed in 0.54.0 (2026-12-12): a choice or look in a code fence is read (`parseLoose`). Unit-checked. Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/brain.mjs:132` (`isChoice`), `:136` (`cleanChoice`); compare `parseLoose` at `:22`, used by `cleanPlan` at `:30`.
- **What is wrong:** plans are read with `parseLoose`, which accepts JSON inside a code fence. A choice (`{ "choice": "repent" }`) is read with strict `JSON.parse`. A fenced choice is not seen as a choice, goes down the plan path and is refused with "The plan has no steps."
- **Why it matters:** the thinker gets a wrong reason and spends another round on a one-word answer, while a champion's reaction waits.
- **Suggested fix:** use `parseLoose` in both, and add the fenced case to the tests.
- **Checked:** proved.
- **Second pass:** confirmed, with corrections (proved). The refusal's words are "This event asks for a choice, not a plan. The choice isn't valid JSON." (`fight.mjs:1346`, the branch at `:1342`). `isChoice` and `cleanChoice` (`brain.mjs:136`) have to change together to `parseLoose`. `look.mjs:32` and `:39` have the same strict parse, and `askprompt.mjs:74` and `room.mjs:90` each have a loose parse of their own: one shared `parseLoose` for all five.

### EB-13 (Medium): one `null` row makes `cleanBrief` throw

- **Status:** fixed in 0.54.0 (2026-12-12): null rows are dropped and the band leader, second and job row numbers follow them (`rowsMoved`); Ask Angel says when a brief can't be read. Unit-checked. Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/brief.mjs:18`, `:31`, `:32` (`cleanBrief`); `scripts/askangel.mjs:101-112` (`answerAsk`).
- **What is wrong:** `cleanBrief` maps over `creatures`, `treasure` and `notes` and reads `c.uuid`, `t.uuid`, `n.title` without testing the entry. `cleanBrief({ creatures: [null] })`, `{ treasure: [null] }`, `{ notes: [null] }` and `cleanBrief(null)` all throw. A reviewer reports that `answerAsk` passes a model's raw notes into it, so a `null` in the answer throws before the answer is written, and the Ask Angel box waits out its 10-minute limit.
- **Why it matters:** the function's own comment says "a brief with every field present and in range"; it is the gate for text that comes from a model and from the public API, and it should never throw.
- **Suggested fix:** filter non-objects first (`.filter(x => x && typeof x === "object")`), take `b ?? {}`, and catch in `answerAsk` so a bad answer is written as an error.
- **Checked:** proved for `cleanBrief`; the `answerAsk` path is reported.
- **Second pass:** changed (proved). A `null` creature or treasure row is filtered out at `askangel.mjs:114-117`. What still throws in `cleanBrief` is `"notes": [null]` and `"bands": [null]`. The ask then stays live and can be offered again (`askPending`, `:45`). Fix as written, plus a `try/catch` round `askangel.mjs:112-119` that writes `{ error }`, so the window says why.

### EB-14 (Medium): party squares off the map place nothing

- **Status:** fixed in 0.54.0 (2026-12-12): entry squares are kept on the map, Preview warns when nothing fits, and Place refuses an empty build. Build regression checked live; the nothing-fits warning wasn't provoked live (u-206). Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/place.mjs:75` (`layout`), with the entry squares from `scripts/mapread.mjs` (`buildModel`).
- **What is wrong:** when every party entry square is outside the map (a party token dragged past the edge), `layout` places nothing and warns "<creature>: no space left on this map." for each creature.
- **Why it matters:** the map has space; the real reason is the party's position, and the GM is sent looking in the wrong place.
- **Suggested fix:** test the entry squares first and warn in words ("the party's tokens are off the map"), or clamp them to the nearest map square.
- **Checked:** proved on the pure functions; not seen through the Build window.
- **Second pass:** confirmed, worse (traced). Preview still offers Place it when `plan.placed` is empty; with a lair mood the build then makes a cache, charges the treasure ledger (`builder.mjs:245`) and files a journal for an encounter with no monsters. The default entry square `[cols/2, rows-3]` (`builder.mjs:58`) is off a map of two rows. Fix: `prepare` refuses, in words, when nothing could be placed.

### EB-15 (Medium): Angel's write can change what the GM chose on a band, and a library write over party lines drops them

- **Status:** fixed in 0.55.0 (2026-12-12): a band keeps who set its name and library link (`nameBy`, `libBy`), guarded in `applyBand` like the leader; `libraryPut` refuses a party member's page. Unit-checked. A whole brief from Angel still replaces the bands wholesale: new finding EB-56. Record: `docs/changes/0.55.0.md`.
- **Where:** `scripts/bands.mjs:109-110` (`applyBand`); `scripts/library.mjs:40-51` (`libraryPut`) with `applyLines` in `scripts/minds.mjs`.
- **What is wrong:** in `applyBand`, `leader`, `second`, the nature lines and the plan are guarded by `hers(...)` (a line by the GM is not replaced by Angel unless forced). `name` and `lib` are not: a change with `by: "angel"` renames the band and repoints its library link. Separately, `applyLines(..., { library: true })` over lines that hold party-only keys returns only the library keys, so a `libraryPut` on such a page writes the entry back without them (`==mind` replaces the whole flag).
- **Why it matters:** the module's rule is that Angel never replaces what is Rhea's unless she asked. These are two quiet ways around it.
- **Suggested fix:** record who set `name` and `lib` and guard them like `leader`; in `libraryPut`, refuse a page that isn't a library entry or carry the other keys over.
- **Checked:** proved for `applyBand` and for `applyLines`; whether a party page can reach `libraryPut` in normal use is reported, not traced.
- **Second pass:** part 1 confirmed (traced): the API's `bands.set` defaults to `by: "angel"` (`main.mjs:207`), and `bands.mjs:109-110` has no `hers()` test. Part 2 is narrower than written: only the API's `library.put` (`main.mjs:208`) reaches it. A put with only a key throws "A library entry needs a name."; a whole-page put over a party page drops `role`, `looksAfter`, `spends` and `risks`. Fix: `libraryPut` refuses an entry of `type === "party"`, since party pages have their own writer. See also EB-43.

### EB-16 (Medium): every push to `main` is a release, and nothing on the server side checks it

- **Status:** in part, 0.57.0 (2026-12-12): a GitHub check (`.github/workflows/check.yml`) runs the unit tests, the lint and a zip-against-tree check on every push to `main` and every pull request; a bad release rolls back from the bridge's `module-backups` copy. Left open: tags per release (a cloud thread can't push a tag: the proxy drops it and the API refuses), and `download` on `main` (a versioned URL would change how the bridge's module_swap is told where a zip may come from). 0.59.0: kept as they are, each read again: a tag per release can't be pushed from a cloud thread (foundry-traps section 5), and `download` stays on `main` because the bridge's module_swap allows a zip only from the module's own repo's main or a release, with its sha256; the GitHub check and the `module-backups` copy are the rollback. Closed.
- **Where:** `module.json:9-10` (manifest and download are raw `main` URLs); `tools/githooks/pre-push`; no `.github/` folder.
- **What is wrong:** the only thing between a commit and every installed copy is the `pre-push` hook, and the hook is switched on per clone (`guide start` does it). A fresh clone has `core.hooksPath` unset (it was unset in the clone this review used), so a push from it goes straight out. There is no CI run, no tag per version, and the download URL has no version in it, so there is no earlier build to go back to except by reverting `main`.
- **Why it matters:** the gate is strong, but it is opt-in. One push from a clone that never ran `guide start` can ship a tree whose zip, tests or privacy scan were never checked, to a world that is in use.
- **Suggested fix:** in order of cost: (1) a small GitHub Action that runs `node tools/test/unit.mjs` (the part that needs no private data, see EB-17) and checks that `dist/` matches the tree; (2) tag each release and keep the tagged zip, so a bad release can be rolled back by pointing at a tag; (3) point `download` at a tagged or versioned URL.
- **Checked:** read (`module.json`, the hook, `git config --get core.hooksPath`). One good sign: the committed zip matches the tree exactly (46 files, every hash equal).
- **Second pass:** unchanged; not looked at again beyond the manifest (EB-30).

### EB-17 (Medium): the unit tests stop at the first exception, need private data, and never load most of the code

- **Status:** in part, 0.57.0 (2026-12-12): the real-map block is skipped with a note when the sibling repo or its data is missing (`LEB_REAL_MAPS=required` makes it fail instead), so a bare clone and the GitHub check run the other checks. Left open: `group()` around the checks, and tests that import `fight.mjs` (its pure parts move out as each is touched). 0.59.0: a throw now says where (the last check that ran and the counts), and `group(name, fn)` reports a throw as one failure and lets the rest run (this release's new checks use it; older blocks move in as they are touched). Left open: tests that import `fight.mjs` (its pure parts move out as each is touched). 0.61.0: no change (the `fight.mjs` split goes on as its parts are touched). Left open: tests that import `fight.mjs`. 0.62.0: Shield of Reckoning's line moved out of `rxAfter` into the pure `reckonWords` (react.mjs) with its unit check, as that part was touched. Left open: tests that import `fight.mjs`.
- **Where:** `tools/test/unit.mjs:39` (`check`), `:120-154` and `:1460` (the real-map part), the import list at the top.
- **What is wrong:**
  1. `check(name, ok)` only counts. The file is one long top-level script, so the first uncaught exception ends the run and nothing after it is tested; a failure prints a name, not a place.
  2. The run needs the sibling map module's repo and git-ignored map data (`:121-122`). Without them it stops near the top, so the other 2,000 checks cannot run anywhere but a prepared clone. The real-map part is one block and its output write, easy to split off.
  3. No test imports `fight.mjs`, `builder.mjs`, `library.mjs`, `bandlib.mjs`, `partyrec.mjs`, `roomask.mjs`, `askangel.mjs`, `main.mjs` or anything in `ui/`: 63.4% of the bytes under `scripts/` (1,201,344 of 1,895,960). `fight.mjs` has 149 exports and none is called by a test. Three checks read `fight.mjs` as text and run a slice of it with `eval` (`:2813`) or `new Function` (`:2827`), which breaks the moment that code is reshaped.
- **Why it matters:** every High and Medium bug in this list that is in `fight.mjs` is in code no test can reach. The live checks carry that weight, at a much higher cost per run.
- **Suggested fix:** (a) wrap groups in a small `group(name, fn)` that catches and reports; (b) move the real-map block into its own file that skips cleanly when the data is missing; (c) each time `fight.mjs` is touched, move the pure part of that function into a file the tests import (the pattern `turn.mjs`, `react.mjs` and `pointout.mjs` already follow), starting with the ones behind EB-1, EB-4 and EB-5.
- **Checked:** read, and measured with a script over the imports. The suite itself passes: 2,170 passed, 0 failed.
- **Second pass:** confirmed. A reviewer ran the suite on a scratch copy with V8 coverage: 2,170 pass. More: the check at `unit.mjs:39` only counts; `:121` imports the sibling repo at the top level and `:122` reads the private data file, so a clone without either stops before the first test; nine checks test the source text, and ten behaviours of the pure files have no test at all (both in EB-55).

### EB-18 (Low): Re-place uses the map's current brief

- **Status:** fixed in 0.57.0 (2026-12-12): the build record keeps the brief it was built from, and Re-place lays tokens out from that (the scene's current brief only for builds made before 0.57.0). Live check in the record.
- **Where:** `scripts/builder.mjs:280-283` (`prepareReplace`).
- **What is wrong:** Re-place lays the built tokens out again from `scene.getFlag(ID, "brief")`. If Ask Angel or `submitBrief` has put a new brief on the map since the build, the layout follows the new brief's roles and states for tokens made from the old one.
- **Suggested fix:** keep the built brief (or its creature rows) on the build record and use that.
- **Checked:** read; the effect is reported.
- **Second pass:** confirmed, worse (traced). Three writers can change the brief flag between a build and Re-place (`askangel.mjs:127`, `builder.mjs:295-297`, `library.mjs:169`); footprint, role and state are then taken from the new row; Re-place moves tokens with `ignoreWalls: true` (`builder.mjs:288`); and a name that no longer resolves throws. Fix as written, and also skip tokens whose source uuid differs from the built one, as `builtRef` does (`library.mjs:110`).

### EB-19 (Low): greater difficult terrain is treated as deep water when placing

- **Status:** fixed in 0.57.0 (2026-12-12): placing reads deep water as its own grid, from regions named "deep water" with a movement-cost behaviour (the fight side's test); other cost-2 ground no longer needs a swimmer. Unit-checked.
- **Where:** `scripts/builder.mjs:53` (a region's walk difficulty becomes cost 0, 1 or 2); `scripts/mapread.mjs:62` (`fits`: `costs[k] === 2 && !swim` refuses the square).
- **What is wrong:** any square of cost 2 is open only to a swimmer. A region of greater difficult ground that isn't water (rubble, deep snow) gets cost 2 the same way.
- **Suggested fix:** carry "water" as its own grid, or name the assumption in `docs/features/builder.md` if every cost-2 region on these maps is water.
- **Checked:** read.
- **Second pass:** confirmed (read). The cost is read at `builder.mjs:53` (`c = min(2, w - 1)`); on Survey Sheet maps it comes out right by accident (reported). The fight side already tells deep water by name (`fight.mjs:1277`, `DEEP = /deep water/i`), and placing could use the same test. None of the ten test maps has a square of cost 2 (proved), so no test can see this.

### EB-20 (Low): Haste's extra action doesn't count a flee

- **Status:** fixed in 0.56.0 (2026-12-12): a flee counts as a Stride for Haste's extra action. Unit-checked (failed before the fix).
- **Where:** `scripts/turn.mjs:601-602`.
- **What is wrong:** the count of steps that the Haste action may pay for takes `strike`, `stride` and steps marked `fromStride`. A `flee` step is a Stride to the map's edge and isn't counted, so a hasted monster can be refused a plan the rules allow.
- **Suggested fix:** count `flee` (or mark it `fromStride`), with a test.
- **Checked:** read for the filter; whether a flee step carries `fromStride` was not traced.
- **Second pass:** confirmed (proved), at `turn.mjs:601`. Fix: count `x.do === "flee"` as a Stride for the extra action.

### EB-21 (Low): reaction prompt clean-up sits after the `try`

- **Status:** fixed in 0.56.0 (2026-12-12): an error inside closes the players' windows and clears the stored question; a fight deleted during the question closes them and returns before any save. Read and traced; not provoked live.
- **Where:** `scripts/fight.mjs:4300-4322` (`askReactions`).
- **What is wrong:** the `finally` clears only `rxWatch`. Setting `react: null` and sending the "close" message come after the `try`, so an error inside leaves the stored prompt and the players' open windows behind.
- **Suggested fix:** move both into the `finally`.
- **Checked:** read.
- **Second pass:** confirmed, wider (traced): the same leftover happens when the fight is deleted during a question. The `finally` at `:4316` only deletes `rxWatch`. Move the save at `:4318` and the "close" emit at `:4322` into the `finally`, the emit first.

### EB-22 (Low): the harm line is added to the note twice

- **Status:** fixed in 0.56.0 (2026-12-12): the second copy of the GM's harm line is gone.
- **Where:** `scripts/fight.mjs:5029-5032`; `joinNote` at `:2304`.
- **What is wrong:** the same `harmWords` are added once by `addNote` and again inside `gmWords`; `joinNote` doesn't drop repeats.
- **Suggested fix:** add it once, or make `joinNote` drop a line it already holds.
- **Checked:** read.
- **Second pass:** confirmed (read). Drop `fight.mjs:5031-5032`.

### EB-23 (Low): two places match an actor by object identity

- **Status:** fixed in 0.56.0 (2026-12-12): `ofActor` matches by id (a token's own actor by the token, a linked actor by its id) in `noteChange`, `wakeOnHarm`, `tokenIn`, `onMemoryHp` and `onFallen`.
- **Where:** `scripts/fight.mjs:5167` (`tokenIn`), `:5736` (`onMemoryHp`).
- **What is wrong:** both compare `x.actor === actor`. `onFallen` (`:5556`) was changed to match by id because an unlinked token's actor is a different object from one hook to the next; these two were not.
- **Suggested fix:** compare ids (and the token's own id for unlinked actors), as `onFallen` does.
- **Checked:** read.
- **Second pass:** confirmed, lower risk than written (traced): `tokenIn` falls back to the id. Two more matches by identity: `wakeOnHarm` (`:2879-2880`) and `noteChange` (`:745`). To check live: whether a hook's actor is the combatant's own object for an unlinked token.

### EB-24 (withdrawn): Curse of Recoil's `else` belongs to the second `if` only

- **Status:** withdrawn in the second pass: not a fault (see the Second pass line). The tidy-up it suggests is still worth doing.
- **Where:** `scripts/fight.mjs:4542-4544`.
- **What is wrong:** `if (c.penalty === -1) ...; if (c.penalty === -2) ...; else await conditionFx(... "Off-Guard" ...)`. As written, off-guard is applied on every result except the -2 one, including the -1 one. That may be what is meant (the -2 effect carries off-guard itself, by its comment), but the layout reads like an `else if` chain that lost a word.
- **Suggested fix:** write the three cases out, and check the spell's text for which results make the target off-guard.
- **Checked:** read; the rule itself was not checked.
- **Second pass:** **withdrawn: not a fault** (proved). A script that walks all four degrees of success shows each one gets the right penalty and off-guard. The critical failure relies on PF2e's own effect carrying off-guard (to check live). Still worth doing: write the four cases out, driven by `c.offGuard`, with a unit case each, so the next reader doesn't stop here too.

### EB-25 (Low): small faults in `fight.mjs`

- **Status:** fixed in 0.57.0 (2026-12-12): every key deletion goes through one helper, `gone()` in `builder.mjs` (Foundry's `ForcedDeletion`), and no `-=` form is left (0.56.0 did the rest). The 12-second save poll stays as the second pass describes it, with Roll it for them as the retry.
- `:5561`: `if (!f) return;` inside a `for` loop over tokens, where `continue` is meant. Harmless today (one token per call), wrong the day it isn't. **Checked:** read.
- Flag deletion is written two ways: 14 uses of the `-=key` syntax and 23 of the `gone()` helper (`:5760`). One way, in one helper, is what survives the next Foundry change. **Checked:** read (counted).
- `:3128` (`rollSavesOnCard`): the wait for area saves gives up after 12 s and the run carries on; a slow client or a dialog left open reads as "not saved". **Checked:** reported.
- `:1746`: `a.close?.().catch?.(() => {})` in the clean-up of `watched` assumes `close()` returns a promise and never throws at once. **Checked:** reported.
- **Second pass:** one item is withdrawn as stated (traced): the 12-second wait at `:3128` does not lose a late save, because a save that lands later resumes the turn through `onMessageUpdate`. What remains of it: `rollSaveOnCard` (`:2918-2924`) polls up to 12 s per row inside a `watched` of 20 s, then `awaitSave` waits, and only "Roll it for them" tries the roll again. The other items are confirmed. The two deletion syntaxes are at `fight.mjs:483, :492, :1186, :1538, :1614, :1621, :6143, :6153, :6172, :6788, :6793` and `builder.mjs:276`.

### EB-26 (Low): look-ups on plain objects reach inherited properties

- **Status:** fixed in 0.55.0 (2026-12-12): `KNOWN` has no prototype; `MODEL_WORDS` and `STAYS` are read by own keys. Unit-checked. Record: `docs/changes/0.55.0.md`.
- **Where:** `scripts/route.mjs:37` (`modelName`: `MODEL_WORDS[s]`); `scripts/react.mjs:498` (`cardTrigger`: `card.slug in STAYS`).
- **What is wrong:** a key such as `constructor` or `__proto__` finds the object's inherited property. `apiTotalWords` prints `function Object() { [native code] }` for a model called `constructor`; `cardTrigger` returns a function as `kind` for a slug of `constructor`.
- **Suggested fix:** `Object.hasOwn(table, key)` before reading, or tables made with `Object.create(null)` / `Map`.
- **Checked:** proved. No way for a player to reach either was found; it is tidiness.
- **Second pass:** confirmed, and corrected: **it can be reached in play**, not only in theory (proved; the callers traced). A reaction item whose slug is the name of an inherited property makes `reactionsOf` list it as a known reaction named "Object" (`react.mjs:247`) and makes `fits` throw (`:257`). `reactorsFor` (`fight.mjs:3938-3972`) has no `try`. The move gate catches the error and asks nobody (`:1895`); the other callers (`:4397-4441`, `:4717`, `:4817`, `:4874`, `:5336`, `:5510`) don't, so a monster's step stops there, and EB-21 leaves the prompt state behind. How such an item can come about is in the private notes. Fix: `Object.hasOwn(KNOWN, slug)` in `reactionsOf`, `fits`, `makesItself`, `rx4Detail`, `rxDetail`, `rxWords`, `flatOf` and `castDetail` (or make `KNOWN` a null-prototype object), with a test. It stays Low because it is unlikely; treat it as Medium if it is ever seen. Same family: `turn.mjs:211` and `:360` (EB-45).

### EB-27 (Low): small input guards missing in the pure files

- **Status:** fixed in 0.57.0 (2026-12-12) for what is reachable: `strayMarkers()` finds an unknown or doubled marker and a unit test fails on any in the scripts' texts; an all-caps marker gives an all-caps word; a two-word health list falls back to "Hurt", never `???`. The budget items stay as the second pass says: not reachable from the module's calls.
- `brain.mjs` `pickEvent([null, ...])` throws on a `null` entry; `cleanPlan` throws on a step whose `do` is an object without a prototype.
- `minds.mjs` `importPlan` throws when the imported file's `entries` holds a `null`.
- `brief.mjs`: `partyLevelSet` stays `true` when the level given is junk (the level comes out `null`); `claimedXP: true` becomes 1; a note's `at` far off the map (`[-50, 1e9]`) is kept.
- `budget.mjs`: `treasureFor(NaN, ...)` throws; `ledgerLine` matches builds by level with `===`, so a build stored with level `"3"` is not counted at level 3.
- `perceive.mjs:65` `healthEntries` with a two-word list returns no entries, and `healthWord` then gives `???`.
- `react.mjs:737` `castDetail` with no modifier or DC prints "counteract check undefined vs DC undefined".
- `pronoun.mjs` `pro()` leaves an unknown marker (`{Him}`, `{is|are|3}`) in the text without a warning; a test that fails on any `{` left in thinker text would catch the next typo.
- `mapread.mjs` `summarise` overflows the stack on a very large map (a 400 by 400 grid): a spread of the whole grid into `Math.min`/`Math.max`. Real maps are far smaller; a loop costs nothing.
- **Suggested fix:** one line each, with the case added to the unit tests.
- **Second pass:** mostly confirmed, some parts narrowed (proved by the reviewers' scripts). `cleanPlan` is wider: five fields throw on a null-prototype object (`brain.mjs:32, :39, :41, :42, :74`), reachable only from object input (`fight.mjs:1657`, `:3841`); one `safe()` string helper fixes all five. `castDetail`'s gap never reaches a screen. The budget items (`treasureFor(NaN)`, `ledgerLine` with level `"3"`) can't be reached from the module's own calls. `partyLevelSet` with a junk level does reach the Build window: the window reads it as level 1 while the build uses `fightLevel`. `healthEntries` given `entries` but no `full` returns `undefined`. The test suggested for `pro()` would fail on correct text: test for brace groups that look like markers instead, `/\{[A-Za-z']+(\|[A-Za-z']+){0,2}\d?\}/`. Two more shapes `pro()` gets wrong: `{{they}}` gives `{she}`, and `{THEY} {IS|ARE}` gives `She IS`.

### EB-28 (Low): words that still say "it", and two wrong reasons

- **Status:** fixed in 0.58.0 (2026-12-12), with 0.57.0: the "it" places the second pass lists in `fight.mjs`, `pointout.mjs`, `history.mjs`, `memory.mjs` and `ui/turns.mjs` are reworded or turned with `pro()`; `findRoute` says "no way" when a cut search can't reach the square at all (a flood fill with the same wall tests). Unit-checked (the route test failed before the fix). 0.58.0: `crossesWall` counts an end touch only where another wall shares that end (a joint), so a free tip no longer blocks and a corner still doesn't leak; unit-checked both ways.
- `scripts/react.mjs:808-810` (`curseWords`): "fails at its Will save, so its ranged attack... it is off-guard"; `:218`, `:220` (`rx5Words`); `scripts/memory.mjs:122` ("strikes at those who move away from it"). The pronoun rule (`docs/features/pronouns.md`) wants markers and `pro()`. Its own leftover list at line 60 names some places; these are not on it. **Checked:** proved for the first and third, reported for `rx5Words`.
- `scripts/move.mjs:295` (`routeWords`): a target square walled in on all sides, on a large map, is refused as "far beyond its Speed" (the search runs out of budget) where the true reason is "no way there". On a small map the same case says "no way". **Checked:** proved.
- `scripts/area.mjs:113` (`crossesWall`): a line that only touches the end point of a wall counts as crossing it, so a creature diagonally past a wall's tip is left out of an area. **Checked:** proved; which reading PF2e intends was not checked.
- **Second pass:** confirmed, with one warning (traced, proved in part). `move.mjs:295`: the cause is in `findRoute` (`:95-99`); on maps wider than about 40 squares "no way there" reads as "far". Fix: a cheap flood fill when the search is cut. `area.mjs:113`: **don't fix this naively.** Counting a touch at a wall's end is what stops an area leaking through the joint of two walls; count an end touch only at a free tip, or use Foundry's own `testCollision`. More places that still say "it": `react.mjs:218, :220, :808-810`, `memory.mjs:39, :122`, `fight.mjs:3477, :3481, :5017, :5068, :6233, :6277-6280`, `pointout.mjs:68, :75`, `history.mjs:107`, and the titles and `:218` in `ui/turns.mjs`.

### EB-29 (Low): settings and window handlers

- **Status:** in part, 0.57.0 (2026-12-12): the route is also fixed at the runner's catch-up; the note chain and the checkbox write are caught; a picked square must be on the map; the comments name both hooks that return false; one `updateCombat` handler calls its parts in a fixed order; one `deleteCombat` handler. Left open: the runner setting's `onChange` (it needs the safe handover the second pass describes). 0.59.0: the runner setting's `onChange` hands over by the second pass's safe design: the old page's run stops before its next step (`runTurn` asks `isRunner()`), the new runner waits until no request is "running" (at most 2 minutes) and then catches up (`onRunnerChanged`). Closed.
- `scripts/main.mjs:144`: the fight's route is fixed on `combatStart` only. A fight that was begun before the module was switched on, or whose start the runner missed, has no route until something else sets it. **Checked:** reported.
- `scripts/main.mjs`: the `runner` setting has no `onChange`. The runner's start-up (`onRunnerReady`, called once on `ready` at `:163`) is therefore not run for a newly named runner until that client reloads, so a fight in progress is not picked up when the runner is changed mid-session. **Checked:** read.
- `scripts/main.mjs:114`: the `enrichHTML(...).then(...)` chain in `activateNote` has no `catch`. `scripts/ui/turns.mjs:491`: `setFlag(...)` in a checkbox handler is not awaited or caught, so a refused write shows nothing and the box stays ticked. **Checked:** read.
- `scripts/ui/turns.mjs:452`: a square picked on the canvas is stored without testing that it is on the map. **Checked:** read.
- `scripts/main.mjs:93` and `:154` say only `preDeleteCombat` returns a value from a hook, but `activateNote` (`:115`) returns `false` on purpose. The comments should name both. **Checked:** read.
- `scripts/main.mjs`: four separate `updateCombat` handlers. They work; one handler that calls four named functions in a fixed order would make the order a decision instead of an accident of the file. **Checked:** read.
- **Second pass:** confirmed, but **don't apply the first pass's fix for the runner setting as written** (traced). Calling `onRunnerReady` when the runner changes marks every running request "stopped" (`fight.mjs:979-1004`) while the old runner's page may still be inside `runTurn`, so two pages would act on one turn. A runner change in mid-fight has to let the old page finish or stop its own run first: for example the old page stops its run in its own `onChange`, and the new runner waits until no request is "running". Also: there are two `deleteCombat` handlers (`main.mjs:97`, `:98`).

### EB-30 (Low): test and tool leftovers

- **Status:** in part, 0.57.0 (2026-12-12): the hook check reads every script file and finds handlers passed by name and in loops; layouts are written only with `--layouts`; `tools/doccheck.py` is deleted. 0.58.0: `module.json` has `readme`, `bugs` and `changelog`. Left open: the checks that can't fail and the pinned version numbers (their line numbers have moved), the `verified` fields, and `license` (Rhea's choice). 0.59.0: `module.json`'s `verified` fields are 14.371 and PF2e 8.7.2; the five checks that pinned the packet schema at 19 (two with stale names) read `PACKET_SCHEMA`. The checks that can't fail weren't found again at their moved lines by a search for the usual shapes. Left open: the licence (Rhea's choice, asked 2026-12-12). 0.61.0: the licence card is still unanswered and was not asked again. Left open: the licence. **Fixed in 0.64.1 (2026-12-13):** Rhea chose the MIT licence; `LICENSE` added, named in `module.json` and carried in the zip. Record: `docs/changes/0.64.1.md`.
- `tools/test/unit.mjs:1459`: the "hook handlers return nothing" guard scans seven files with one regular expression. It misses a handler passed by name and one registered in a loop, and the other 38 files. **Checked:** read; a reviewer's probe shows the misses.
- Checks that cannot fail were reported at `unit.mjs:143`, `:258-259`, `:297`, `:760`, and 17 checks pin a literal version number or carry a stale name. **Checked:** reported.
- `tools/doccheck.py` is an early copy of the doc check that the shared tools replaced; nothing calls it. Delete it or point it at the shared one. **Checked:** read (its header describes the old use).
- `module.json`: no `license`, `readme`, `bugs` or `changelog` fields and no LICENSE file in a public repo; the `pf2e` relationship has a `minimum` and no `verified`; core `verified` is "14.370". **Checked:** read.
- **Second pass:** confirmed. More: the hook check also misses `ui/minds.mjs:252`; `download` and `manifest` always point at `main`; and `unit.mjs:1460` writes `tools/test/out/layouts.json` on every run.

### EB-31 (Low): docs and comments that no longer match the code

- **Status:** in part, 0.57.0 (2026-12-12): `docs/DEVELOPING.md`'s layout table lists every script file by job and its Tests section is current; `tools/test/README.md` rewritten; the `party.mjs` and `main.mjs` comments fixed. Left open: the feature-doc and code-comment line items (their line numbers have moved; fix each when its file is next touched). 0.60.0: every listed feature-doc line checked against the code (from the review's own commit): `turn-loop.md`'s line of effect was already rewritten by EB-9; `spells.md` (Sustain: down, dead and two-round ends, `endMissed`, `claimEnd`), `reactions.md` (a reaction Strike's penalty, `ownTurnAttacks`), `builder.md` (the 15 ft and first-view rules against the second pass and rooms nobody walks into), `module.md` (handlers passed by name), `history.md` (an escaped monster's offer also asks) and `pronouns.md` (the net is GM-only; `actWords` and two gone phrases off the open list) fixed. Code comments: `brain.mjs`'s header and `cleanMeta`, `turn.mjs`'s header, `ui/minds.mjs`'s header, `minds.mjs`'s `assemble`, `fight.mjs`'s Stand and Drop Prone note (reactions are asked by `stayGate`) and the three `ui/turns.mjs` "second GM's click" notes fixed; `party.mjs`, `main.mjs` and `fight.mjs`'s packet hold were already right. JSDoc blocks above the wrong function: a scan for a doc block followed by another found 22, each moved above its own function (11 files). Closed.
- `docs/DEVELOPING.md`: the layout table lists about 18 of the 45 script files; a line still says `legal.mjs` is `checkPlan`; the `checkPlan` coverage list is stale; line 83.
- `tools/test/README.md`: describes an earlier shape of the tests.
- Feature docs: `spells.md:42`, `reactions.md:80` and `:96`, `turn-loop.md:119` (EB-9), `builder.md:48` and `:110`, `module.md:72`, `history.md:40`, `pronouns.md:33` and `:60`.
- Code comments: `brain.mjs:1-3` and `:111` (a path that is no longer taken), `turn.mjs:2`, `ui/minds.mjs:1-3`, `party.mjs:105-107`, `fight.mjs:614-615` (EB-8), `main.mjs:93`, `:154` (EB-29), and JSDoc blocks that sit above the wrong function in several files.
- **Second pass:** confirmed. `party.mjs:105-107` should say "a line naming a party-side creature it doesn't perceive is held back whole". More comments that are no longer true: `fight.mjs:2077-2078`, `:1703-1704` (EB-48), `minds.mjs:128-129`, `brain.mjs:44`, `ui/turns.mjs:520, :560, :564` ("a second GM's click lands on a disabled button" holds only on the same page), and `docs/features/abilities.md:40` against the shared traps list (EB-48).

### EB-32 (Low): lint leftovers

- **Status:** fixed in 0.57.0 (2026-12-12): the duplicate imports are merged, and `tools/test/lint.mjs` runs eslint with `--max-warnings 0` as part of the module's tests (so the gate) and the GitHub check.
- Unused names: `suggestedLevel` (`askangel.mjs:5`), `info` (`builder.mjs:192`), `scene` (`fight.mjs:1974`), `act` (`fight.mjs:6447`), `DEGREES` (`history.mjs:9`), `tactics` (`minds.mjs:225`), `say` (`orders.mjs:89`), `centre` (`place.mjs:14`), `fromMine` (`ui/minds.mjs:94`), and several unused `catch (e)` names.
- The same module imported twice or more: `main.mjs` (8), `ui/turns.mjs` (7), `fight.mjs:5`, `ui/minds.mjs:11`.
- One empty block (`ui/turns.mjs:496`, a deliberate `catch {}`), a few needless escapes.
- No undefined names, duplicate keys or unreachable code. A lint step in the gate (even with only `no-undef`, `no-unused-vars`, `no-dupe-keys`) would keep it that way for free: the module has no build step, so a typo in a rarely run branch is found only when that branch runs live.
- **Second pass:** changed: `say` at `orders.mjs:89` is not dead. It is the idiom that takes one key out of the rest of an object. Rename it `_say` (or set the lint rule's `ignoreRestSiblings`); don't delete it.

## Second-pass findings

Found by the second pass (see "Second pass" near the top). The ids carry on from the first pass. EB-33 to EB-44 are Medium, EB-45 to EB-55 are Low and grouped by area, one bullet per item. Line numbers are again those of 0.52.0.

### EB-33 (Medium): a reaction that runs inside a turn's step leaves `pending` empty, and the step's damage is rolled but never applied

- **Status:** fixed in 0.53.0 (2026-12-11): each run opens its own card box and waits only on it (`cardBoxes`, `waitCard`), so a reaction inside a step no longer empties the step's. Unit-tested with an interleaved reaction; Strike regression passed live; a spell turn's save couldn't be run live (Toolbelt needs Angel as active GM).
- **Where:** `scripts/fight.mjs:1702` (`let pending = null;`, one box for the whole file), `:1730` (`waitFor`), `:1775-1825` (`runStrike`), `:4340-4341` (`castReaction`), `:5278-5279` and `:5314` (`doReaction` into `runReaction` into `runStrike`).
- **What is wrong:** `runStrike` sets `pending`, waits at the hit gate (`:1802`), then calls `waitFor("damage-roll")` (`:1806`), and its `finally` sets `pending = null` (`:1825`). `waitFor` starts with `const box = pending; ... box.waiters.set(type, own)`. If anything else ran a Strike while the first one stood at its gate, that other Strike's `finally` has already emptied the box, and the first one's `waitFor` throws `TypeError: Cannot read properties of null (reading 'waiters')`. Two ways in:
  1. A party member's spell reaction at the hit gate. `castReaction` takes its own id out of `running` while the cast card is open (`:4340-4341`). If the cast sets off a monster's Reactive Strike (a manipulate action within reach of an Auto monster), `doReaction` runs it through `runStrike`, whose `finally` empties `pending` under the turn.
  2. The 120-second path of EB-6: a reaction that stops waiting and runs on top of the step.
  The other direction breaks too: the reaction's own card is never delivered to its waiter, and it times out after 20 s.
- **Why it matters:** the turn's damage card is posted without its stamps and never applied, the step is recorded as having started its damage, and the next Do it says "Step may not have finished". The GM has to apply the damage by hand and work out what happened. The same pattern follows `:2383` (Elemental Blast, the wait at `:2386`), `:3016` (a spell attack, the wait at `:3020`) and the spells that stop at the harm gate. `docs/unverified.md` lists "Do it on a reaction while a monster's turn is mid-action" as never tested (u-72, carried on as u-111 and u-113).
- **Suggested fix:** make the box belong to the run, not to the file. The smallest change: in `castReaction` and `doReaction`, keep the value and put it back (`const keep = pending; ... finally { running.add(id); pending = keep; }`), or have `runStrike`'s `finally` restore the value it found instead of writing `null`. Better: a box per run in a `Map` keyed by request id, with `waitFor` and `waitForAny` moved to a pure file and tested with two runs interleaved.
- **Checked:** proved (the throw, with `pending` emptied between the gate and the wait; re-run by the lead); the interleaving read in the code by the lead. One of the two reviewers who found it rated it High. To check live: that the party's spell reactions carry the manipulate trait in PF2e's data, and whether the offer list leaves out the acting creature.

### EB-34 (Medium): a plan judged after the turn has moved on becomes "ready" for the old turn, and on Auto its first step runs on another creature's turn

- **Status:** fixed in 0.53.0 (2026-12-11): a plan for a turn that has moved on is closed (`closeIfMovedOn`), answered "gone", and Auto's first step checks again; all three paths checked live.
- **Where:** `scripts/fight.mjs:1377-1413` (`judgeNow`), `:1631` (`closeLeftWaiting`), `:3432` (`runTurn`).
- **What is wrong:** `judgeNow` never tests `turnMovedOn`. `closeLeftWaiting` skips a request that is being judged (`judging.has(id)`), so the turn change does not close it. `runTurn` tests the turn only for steps after the first (`i > pos`). A plan that arrives while the tracker moves on is therefore judged, saved as "ready" for a turn that is over, and on Auto its first step is carried out during another creature's turn. Nothing on the current card shows it.
- **Why it matters:** a monster acts out of turn, and the GM sees the result without a card that explains it.
- **Suggested fix:** in `judgeNow`, before the save at `:1408` (and in `submitPlan` before `:1356`), close the request when `turnMovedOn` is true. In `runTurn`, test the turn for the first step too unless the GM pressed Do it (`r.go`).
- **Checked:** read by the lead; traced by the reviewer. Needs a live race to see.

### EB-35 (Medium): the module's own write that keeps the turn in place runs the whole turn-change chain in the middle of a turn

- **Status:** fixed in 0.53.0 (2026-12-11): the module's keep-turn write is marked and classed "same", and an initiative edit that keeps the creature up runs nothing; checked live (initiative typed in the tracker during a turn).
- **Where:** `scripts/fight.mjs:3753-3756` (`saveTurn`), `:857-873` (`onCombatUpdate`, from `scripts/main.mjs:134`), `:5354-5366` (`turnReactions`), `:4087`, `:4093-4098` (`endOwnTurnFx`); `scripts/main.mjs:100` and `scripts/ui/ding.mjs:20-33`; `scripts/main.mjs:138` and `scripts/partyrec.mjs:79-91`.
- **What is wrong:** when initiative changes in mid-turn, `saveTurn` writes `combat.update({ turn: keep }, { diff: false, turnEvents: false })` so the acting creature keeps its turn. `onCombatUpdate` treats every update that has `turn` in it as a turn change. So in the middle of the acting creature's turn it: deletes that creature's reaction effects that last for the turn or the step, ends its "by turn" effects and arms its "until the end of my turn" effects early; lapses the ready reaction offers; clears `reacted` and `rx`, which gives a monster its spent reaction back; and stamps the turn again. Two more handlers of the same update have the same blind spot: the turn ding's key is `combat.id|round|turn` (`ui/ding.mjs:30`), so "It's X's turn" plays again; and `partyTurn` closes a party member's open turn record and opens a second one for the same creature in the same round when the write comes more than 2.5 s into the turn (`partyrec.mjs:82`). The shared traps list says not to key anything on `combat.turn` within a turn.
- **Trigger:** a monster drops a character to 0 HP and PF2e moves that character in the order; a Delay (`runDelay`, `:2223-2260`, uses `setMultipleInitiatives` and then writes the turn itself); or an initiative edited by hand on the runner's page.
- **Why it matters:** a monster can react twice in a round, effects end early, the History shows one turn as two, and players hear the turn ding in mid-turn.
- **Suggested fix:** every `updateCombat` handler returns early when the combatant id and the round equal the ones it last handled (`turnOf`, `:834`, already holds them for the runner); the ding keys on `combat.combatant?.id`, not on `combat.turn`. A flag on the write's options would not be enough, because the ding and the party record don't read the options. This is the same test EB-1 needs.
- **Checked:** read by the lead (`saveTurn`, `onCombatUpdate`, `turnReactions`); the ding and the party record traced by a reviewer. Two reviewers found the chain independently. To check live: whether PF2e's move at 0 HP reaches `keepTurn` without `combatTurn` already set, and what `combat.previous` holds after a write that keeps the same combatant.

### EB-36 (Medium): Play it myself is overwritten by most ways a step can end, and by a map that won't open

- **Status:** fixed in 0.54.0 (2026-12-12): `keepManual` stops a running step from writing the turn out of manual; checked live (Play it myself pressed while a Strike ran: the turn stayed the GM's, the rest wasn't done). Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/fight.mjs:1378` (`judgeNow`), and the step endings in `runTurn`: `:3490-3496`, `:3505`, `:3506`, `:3507`, `:3509`, `:3519`, `:3524`, `:3530`.
- **What is wrong:** each of these writes a state from the copy of the request the run started with. If the GM pressed Play it myself while the step was running, the step's ending writes "stopped", "held" or "yielded" over "manual" (and `:3524` then passes the turn with `passAfter`). At `:1378`, when the fight's map can't be opened, `judgeNow` writes `state: "requested"` after waiting up to three times 30 s, which also overwrites a Play it myself pressed meanwhile.
- **Why it matters:** the GM takes the turn and the card flips back, or the module ends a turn the GM was about to play.
- **Suggested fix:** one `endStep(patch)` helper used by every ending, which reads the request again and does nothing when it is "manual"; the same re-read before the write at `:1378`.
- **Checked:** `:1378` and `runTurn`'s endings read by the lead; the full list of endings is as the reviewer traced it.

### EB-37 (Medium): Hold is lost when a player's save lands

- **Status:** fixed in 0.54.0 (2026-12-12): a Hold pressed while a save is awaited stands when the save lands (the turn goes to held with a note); checked live with Test Hero's real save. Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/fight.mjs:3518` (the step waits for a save), `:3305` (`doIt`, called when the save arrives), `:3420` (`runTurn` writes `hold: false, go: false`), `:3429`.
- **What is wrong:** the GM presses Hold while a monster's spell waits for a player's save. When the save lands, the turn is resumed through `doIt`, and `runTurn` clears `hold` at `:3420` before the loop at `:3429` could read it. The turn carries on.
- **Why it matters:** Hold is the GM's brake, and here it doesn't hold.
- **Suggested fix:** read `hold` before clearing it when the run is a resume after a save, and stop as held; or don't clear `hold` on a resume the GM didn't press.
- **Checked:** `runTurn` and `doIt` read by the lead; the sequence traced by the reviewer.

### EB-38 (Medium): a stale token, or a canvas on another scene, silently skips the look between steps

- **Status:** fixed in 0.54.0 (2026-12-12): when the fight's map isn't open the runner opens it first, or stops with a note, and re-checks manual, hold and a moved-on turn after. Unit-checked. Record: `docs/changes/0.54.0.md`.
- **Where:** `scripts/fight.mjs:3573` (`lookAgain`: `if (!r.seen || !tok.object) return { changes: [] };`).
- **What is wrong:** `tok.object` is empty when the token was deleted and also when the runner's canvas shows another scene. `lookAgain` then reports "nothing changed", and the turn goes on with the plan made from the first look.
- **Why it matters:** the look between steps is what stops a monster acting on what it no longer perceives (the module's first rule). Skipping it without a word lets a plan run against a changed map.
- **Suggested fix:** call `ensureScene` before each look, and stop the turn in words when the token has no object, instead of answering "no changes".
- **Checked:** the line read by the lead; the callers traced by the reviewer.

### EB-39 (Medium): tremorsense finds a creature in the air when the perceiver stands on the ground

- **Status:** fixed in 0.55.0 (2026-12-12): tremorsense never finds a creature in the air and doesn't work for a perceiver in the air (`aloft`, `selfAloft`). Wavesense and the other special senses aren't changed. Unit-checked. Record: `docs/changes/0.55.0.md`.
- **Where:** `scripts/perceive.mjs:32` and the loop at `:37-42`; `scripts/fight.mjs:136` (where `aloft` is already worked out and passed in).
- **What is wrong:** the "both on the same surface" rule is applied only when `o.below` is set (the perceiver is under the target). A monster on the ground with tremorsense therefore senses a flying creature.
- **Why it matters:** flying is the usual answer to tremorsense, and the monster's plan can target a creature it should not know of.
- **Suggested fix:** for tremorsense, require that the target is not `aloft` (and the perceiver neither), whatever `below` says. The reviewer left wavesense, echolocation and the other special senses to be checked the same way.
- **Checked:** proved (re-run by the lead): a creature marked aloft is returned as sensed.

### EB-40 (Medium): with the visibility module's automatic system on, a scene with token vision off makes every monster observe everyone

- **Status:** fixed in 0.55.0 (2026-12-12): Visioner's stored state isn't taken on a scene with token vision off; the module's own senses answer there. Seen live 2026-12-12: Visioner stored "observed" through a shut door on such a scene, and the packet left the creature out. Record: `docs/changes/0.55.0.md`.
- **Where:** `scripts/perceive.mjs:33` (`if (o.avs && o.stored) return { state: o.stored, by: "visioner" };`), and the traps' version at `:118`.
- **What is wrong:** when the visibility module's automatic system is on, its stored state wins. On a scene with token vision switched off, that module stores "observed" for every pair, so the answer is "observed" for everyone, behind walls and in the dark.
- **Why it matters:** theatre-of-the-mind scenes and simple test scenes often have token vision off; there every monster knows where everyone is.
- **Suggested fix:** take no answer from the visibility module when `!scene.tokenVision`; fall through to the module's own senses.
- **Checked:** the line read by the lead. What the visibility module stores on such a scene is from the reviewer's reading of the shared traps list, not seen live.

### EB-41 (Medium): an unanswered Ask Angel or room question comes back to life after the world is launched again

- **Status:** fixed in 0.55.0 (2026-12-12): Ask Angel's and the room pick's asks carry the world launch and lapse at the next one (`askLive`). Unit-checked; live 2026-12-12 the launch time changed with the relaunch. Record: `docs/changes/0.55.0.md`.
- **Where:** `scripts/askangel.mjs:19`, `:21`, `:45`; `scripts/roomask.mjs:12`, `:31`; `scripts/ui/build.mjs:39`.
- **What is wrong:** whether an ask is still live is judged by `game.time.serverTime` against the ask's stamp, with no launch id. Server time restarts with the world, so an old ask can fall inside the "live" window again. `brain.mjs:200` and `route.mjs:79` keep a launch id for the fight's events; these two don't.
- **Why it matters:** after a relaunch the Build window shows "Angel is thinking" for a question nobody is answering, or the old ask is offered to a thinker again.
- **Suggested fix:** store `launch: game.world.lastPlayed` (or the same id the fight uses) on the ask, and treat an ask from another launch as dead.
- **Checked:** proved (re-run by the lead): an ask from launch 1 reads as live again 8 minutes 21 seconds into launch 2.

### EB-42 (Medium): a creature larger than one square is judged only by its top-left square when placing

- **Status:** fixed in 0.55.0 (2026-12-12): `layout` takes the nearest and the most exposed square of the whole footprint; unit cases with footprints of 3 and 4 on every real test map (they failed on 0.54.0's code, pass now). Record: `docs/changes/0.55.0.md`.
- **Where:** `scripts/place.mjs:42-43`, `:47`, `:71`, `:79`.
- **What is wrong:** the distance to the party, the "out of first view" test and the score are all taken from the footprint's top-left square. A Large or bigger creature can start with part of its body in the party's first view, or next to the party, while its top-left square passes every test.
- **Why it matters:** an ambush that is meant to start unseen starts half in view; a Gargantuan creature can be placed adjacent to the party.
- **Suggested fix:** take the smallest approach distance and the largest exposure over all squares of the footprint. Add unit cases with footprints of 3 and 4 squares a side.
- **Checked:** proved (re-run by the lead) on the real test maps: of 200 placements of a large creature, 40 were partly in first view and 26 within 10 ft of the party.

### EB-43 (Medium): Angel's `library.put` can rename a library kind the GM named, and file it under another people or none

- **Status:** fixed in 0.55.0 (2026-12-12): a library entry keeps who named and filed it (`nameBy`, `peopleBy`); Angel's put leaves the GM's unless forced and reports them as skipped (`entryGuard`). Unit-checked. Record: `docs/changes/0.55.0.md`.
- **Where:** `scripts/library.mjs:43`, `:47`; the API at `scripts/main.mjs:208`.
- **What is wrong:** the rule is that Angel's write never replaces a line that is the GM's unless she asked. `libraryPut` applies that rule to a profile's lines, but the entry's own `name` and its `people` link are taken from the incoming write whoever sent it.
- **Why it matters:** a kind the GM named and filed can be renamed or moved by a write she didn't ask for, and the bands that point at it follow.
- **Suggested fix:** keep `name` and `people` when the stored ones are the GM's and the write is Angel's; report them as skipped, as the lines are.
- **Checked:** proved (re-run by the lead): the name is changed and the people link cleared by a put with `by: "angel"`.

### EB-44 (Medium): History's "Save to journal" can be pressed twice and makes duplicates, and the party record then learns the same fight twice

- **Status:** fixed in 0.55.0 (2026-12-12): one save per fight at a time on a page, the button disabled while it runs, and `freshFights` learns a fight once. Unit-checked for the party record; live 2026-12-12 three quick clicks on Save to journal made one page. Record: `docs/changes/0.55.0.md`.
- **Where:** `scripts/ui/history.mjs:153-154`; `scripts/library.mjs:308-313` (`partyRecords`); `scripts/party.mjs:215` (`freshFights`).
- **What is wrong:** the button is not disabled on press, and `saveHistory` finds or creates the folder, the dated entry and the page with awaits between each find and its create. Two presses, two GMs, or Save on the window followed by Save at End Encounter both see nothing and both create. `partyRecords` reads every page in the folder, and `freshFights` does not drop a combat id it has already seen.
- **Why it matters:** duplicate journal pages, and what the party "usually does" is counted twice for that fight.
- **Suggested fix:** disable the button on press (enable it again on failure); keep one in-flight promise per combat in `saveHistory`; drop duplicate combat ids in `freshFights`.
- **Checked:** `ui/history.mjs:153-154` read by the lead; the rest traced by the reviewer.

### EB-45 (Low): plans and events between the thinker and the runner

- **Status:** in part, 0.56.0 (2026-12-12): `reportFailure` checks `offRoute`; one page never writes two events with one `seq` (`lastSeq`); `parseLoose` reads the first top-level balanced object; `checkPlan` uses `Object.hasOwn` and wants a number of actions. Unit-checked. Left open: the second plan on a "ready" request while its run starts, and the API route's 60 s stall. 0.59.0: a plan handed in while its request is being judged or run is refused on the runner; a turn the API holds is marked stalled only after the route's hold time (`HOLD_MS`). Closed.
- **A give-up from the wrong route kills a turn handed to the other thinker.** `fight.mjs:1668-1673` (`reportFailure`) tests only the generation; `submitPlan` (`:1354`) and the look branch (`:1666`) also test the route. A late give-up from the first thinker sets `gaveUp`, and the card says the turn couldn't be planned though the other thinker still has it. Fix: call `offRoute` in `reportFailure` too. Traced on the module side; whether the bridge ever sends such a give-up was not looked at.
- **A second plan is accepted on a "ready" request while its run is starting.** `fight.mjs:1351`, `:1356`; `runTurn:3415-3420`. Between reading `r.steps` and writing "running", a new plan is saved as "submitted"; the run then carries out the old steps and the thinker is told its new plan runs. Fix: on the runner, refuse when `running.has(requestId) || judging.has(requestId)`. Traced; the window is one `ensureScene`.
- **Two events written in the same millisecond share a `seq`, and the thinker loses one.** `brain.mjs:120`, `:184`; `fight.mjs:1454-1457`. Fix: keep a page-level `lastSeq` and use `Math.max(nextSeq(...), lastSeq + 1)`. Proved for the pure part (re-run by the lead); rare.
- **On the API route a slow answer is marked "stalled" after 60 s, though the route allows about three and a half minutes.** `brain.mjs:161`, `fight.mjs:1478`, `route.mjs:42-44`. The card turns amber and a stall event asks the chat to clear a turn that is still being thought about. Fix: use the route's own hold time as the limit while the API has the turn. Traced; how often an answer passes 60 s is to check live.
- **`parseLoose` takes the first `{` to the last `}`.** `brain.mjs:25`. A plan followed by prose with a brace in it, or two objects, is refused, which costs one of the two tries. Fix: scan for the first balanced object. Proved by the reviewer's script.
- **`checkPlan` trusts its context.** `turn.mjs:211` (`step.do in COSTS`), `:360` (`step.do in POSTURES`): a raw step kind `constructor` is accepted, and with `ctx.actions` missing any number of Strikes passes. `cleanPlan` and `gather` stop both today, so no plan from the thinker reaches it; `checkPlan` is exported and is the legality gate, so it should stand alone. Fix: `Object.hasOwn(COSTS, step.do)` and refuse when `ctx.actions` is not a finite number. Proved by the reviewer's script; same family as EB-26.

### EB-46 (Low): sustained spells, recharge and saves at the edges of a turn

- **Status:** in part, 0.57.0 (2026-12-12): a dying caster keeps a sustained spell (only a missing token, a dead one or a defeated combatant ends it at once); a recharge starts only once the card is in; a target token deleted while its save is awaited resumes the turn on the runner. Left open: a turn that ended while the runner was away, and the double "spell ends" card. 0.59.0: one "spell ends" card per spell (`claimEnd`); a caster's turn that ended while the runner was away ends its unsustained spells at catch-up (`endMissed`). Closed.
- **A caster at 0 HP loses its sustained spell at the next turn change of anyone.** `fight.mjs:479-481` (`endUnsustained`, first loop). A dying creature still has its turn, and by the Sustain rule the spell lasts until the end of the caster's own next turn; if an ally heals the caster before then, the spell is already gone and its card posted. Fix: end at once only for a caster with no combatant or a defeated one. Read by the reviewer against the rule's text.
- **A breath weapon's recharge is rolled and posted before its card, and kept when the card fails.** `fight.mjs:3215-3216` (`runArea`), `:237-243` (`startRecharge`). If the item's card throws or times out, the monster is locked out of an ability it never used, and the "can't be used again for N rounds" card is already public. Fix: start the recharge once the card is in. Traced.
- **A save whose target token is deleted while the turn waits is never resumed.** `fight.mjs:2928-2949` (`awaitSave`); `main.mjs:98` (`deleteToken` only redraws). The request stays in "saves" and the runner stays busy. Fix: on the runner, a `deleteToken` handler that ends the wait with a note. Traced; to check live how the GM sees it.
- **A turn that ended while the runner was away never gets `endUnsustained`.** `fight.mjs:979-1005` (`onRunnerReady`). The spell lasts until the two-round rule, and the packet offers a Sustain the rules no longer allow. Reported.
- **Two turn changes within about 200 ms can post the "spell ends" card twice.** `fight.mjs:476-495`: both chains read the same record before the deletion comes back. Reported.

### EB-47 (Low): reactions

- **Status:** fixed in 0.61.0 (2026-12-12), in parts since 0.56.0: a readied record counts only with tokens; a React before a reload counts as used; a Hold during the last step's reactions holds the turn; the History names a falling strike. Left open: a player who reloads isn't asked again, `reactionsClear`'s 60 s, the falling strike's penalty (a rules question for Rhea), the double Counterspell row, Shield of Reckoning's order, and the smaller items. 0.59.0: both Counterspell feats are offered (rows merge by name only as aliases); a reaction Strike takes the multiple attack penalty on the monster's own turn by the rule ("applies only during your turn", Player Core, read on Archives of Nethys: not a question for Rhea after all). Left open: a player who reloads isn't asked again, `reactionsClear`'s 60 s, Shield of Reckoning's order, and the smaller items. 0.60.0: `reactionsClear` returns whether it is clear, and a press that finds a reaction still running after a minute stops with a note instead of running the step on top of it; `runReaction` checks `rx`, stunned and confused again before acting; `closeRequests` leaves a reaction being rolled to finish. Left open: a player who reloads isn't asked again, Shield of Reckoning's order, and the smaller items other than those three (perception at the end square, `routeGates`' start elevation, the Auto offer after a reload, nonlethal drops). 0.61.0: a player who reloads is asked again (their page reopens every question still waiting on them, checked live), an Auto offer of this turn is picked up after a runner reload, a flier's reach is measured at its height along the move, a nonlethal blow (trait on the action or the Strike) offers no Breath of Life, and Shield of Reckoning blocks what is left after the ally's resistances (one type's best, the weakest of several, ones with exceptions skipped). Kept as written down: the reactor's perception at the end square (reactions.md). Closed; the live rows not yet seen are u-214. 0.62.0: u-214's rows all seen live on 0.61.0 (a nonlethal Sap at a character who would die offered no Breath of Life, while the lethal blow before it did; a flier climbing past a monster drew no offer, the same walk on the ground did; Shield of Reckoning after a resistance 5 took 12 off the shield for a 22 hit, PF2e's order; an Auto offer waiting out the pause struck after the runner's page reloaded). The live round found the shield's loss said nowhere: fixed in 0.62.0 (the line now says it).
- **A half-written `readied` record makes a step repeat without end.** `fight.mjs:4236` writes `readied.moved` as a partial update; if another page cleared `readied` just before, the result is `{ moved: true }` with no tokens. `readyWindow` (`:4247`) then reads it as "someone readied" on every call and `runTurn` (`:3449`) repeats the step. Fix: test `readied?.tokens?.length`, and write `moved` only when tokens are still stored. Traced; a narrow window.
- **A player who reloads or drops out is never asked again.** The question reaches players only through one socket message (`fight.mjs:4296`); `ui/react.mjs` never reads the open question from the Combat on load. With the reaction timer at 0 that player's row waits for the GM's Continue. Fix: on `ready`, a player's page reopens its own open rows; or the runner sends the question again on `userConnected`. Traced; not in the docs.
- **The monster's next step can start on top of a running reaction.** `reactionsClear` (`fight.mjs:5284`) waits at most 60 s and then lets `doIt` run. The mirror of EB-6. Fix: stop with a note instead. Traced; to check live.
- **After a reload, a row answered "React" is counted as unused.** `fight.mjs:4281` keeps "react" where the normal path turns it into "done" (`:4299`); `:4284` ticks only "done". The creature gets no box and no cast. Fix: map "react" to "done" at `:4281`. Traced.
- **Hold pressed during the last step's reaction question is ignored.** `condGate` (`fight.mjs:5505`) and `stayGate` (`:4716`) drop `res.held`; the turn is passed. Fix: return "held" from both, as `beforeAction` does. Traced.
- **A strike as the monster falls is always rolled with no multiple attack penalty.** `fight.mjs:5585` (`variant: 0`). When the monster is dropped on its own turn after it has attacked, its falling strike should carry that turn's penalty; `docs/features/reactions.md` doesn't say. Fix: use the turn's attack count when the falling creature is the one whose turn it is. Traced; a rules question for Rhea.
- **A character with both Counterspell feats is offered only the first.** `react.mjs:247-249` removes doubles by the row's name, and both rows are named "Counterspell". Fix: merge by name only for rows marked as aliases of one reaction. Proved by the reviewer's script; rare.
- **Shield of Reckoning: the shield's damage is worked out before the ally's resistances.** `fight.mjs:4986` (`harmFor`), `:5056` (`rxAfter`). The block and the shield's loss are taken from the roll, not from what the ally would take after resistance, so the shield is charged too much (a plain shield can break on a hit it should shrug off). Fix: resistances first, then `block = min(hardness, damage)` and the rest to the shield. Traced from the formulas; to check live against the order PF2e itself uses.
- **The History calls every monster reaction "a Reactive Strike".** `history.mjs:139` ignores `reaction.falling` and `reaction.strike`, so a falling strike reads as a Reactive Strike set off by "a creature". Fix: name it from `r.reaction.falling ?? r.reaction.strike`. Proved by the reviewer's script.
- **Smaller, reported:** `runReaction` doesn't test `rx` or stunned again before it acts (`fight.mjs:5295`, `:5216`); a reactor's perception is read at the mover's end square (about `:5222`); `routeGates` uses the start elevation (about `:5260`); `closeRequests` (`:6132`) marks a reaction that is still running as done; an Auto offer left "ready" by a reload is not picked up again (`act`, `:943`); a nonlethal knock-out is treated as a lethal drop by the reaction gates (`dropFacts`).

### EB-48 (Low): cards, checks and buttons

- **Status:** in part, 0.56.0 (2026-12-12): Do it, Hold, Roll it for them and Play it myself are disabled on press. Left open: the double flat check (to check live), the unstamped cards, Back in the fight's initiative. 0.59.0: the comment now says which cards are stamped and which aren't (stamping those stages would make `boxes.last()` name the monster as the source of any damage card posted meanwhile; no handler needs it today); Back in the fight keeps the turn on the creature it was on. Left open: the double flat check (to check live). 0.61.0: not changed; the double flat check is still to see live (u-214). Left open: that live look. 0.62.0: seen live, not a fault: a monster's Ignition at a creature Visioner had concealed made one flat check card (the module's), with Visioner's auto-visibility on and Angel, not the runner, the active GM; abilities.md says so. Closed.
- **A monster's spell at a concealed or hidden creature may get two flat checks.** `fight.mjs:2989-2992` (`runSpell`), `:2403-2406` (`runAbility`). `docs/features/abilities.md:40` says the visibility module never rolls a flat check, so the module rolls one; the shared traps list (a later entry) says that module does roll one for every targeted cast on the active GM's page. If so, the table sees two public checks that can disagree. To check live: cast at a concealed character and count the cards. Then read that module's result or switch its check off for the runner's casts, and correct the doc.
- **Cards a monster's turn makes outside `pending` are not stamped,** though the comment at `fight.mjs:1703-1704` says every one is. The Swim check (`:1867`), the Climb check (`:1992`), Stand and Drop Prone (`:2094`), Take Cover (`:2143`), Draw and Release (`:2039`, `:2068`), the door line (`:2186`) and the waking Perception roll (`:2866`). The stamp is what tells the Conditions Manager to leave a card alone. No harm today (that module has no handler for these); it is a gap for its next handler. Fix: stamp round every card-making stage, or correct the comment. Traced.
- **Turn card buttons are not disabled on press.** `ui/turns.mjs:514-522`: Do it, Hold, Play it myself and Roll it for them. `doIt` re-checks and is safe; Hold and Play it myself write the same value twice. Whether `rollFor` (`fight.mjs:3289`) rolls twice on a double click was not traced: to check live. Fix: disable on press, as `:520` does for three other buttons.
- **"Back in the fight" rolls initiative in mid-turn from any GM's page,** where the module's turn-keeping guard doesn't run (`fight.mjs:6171-6173`, `ui/turns.mjs:563`; the guard at `:3743-3756` is the runner's only). A returning creature that rolls high may move the turn pointer. Fix: do it through the runner, or save and restore the turn as `saveTurn` does. To check live.

### EB-49 (Low): what a monster reads

- **Status:** in part, 0.56.0 (2026-12-12): escape lines judge the side by `nameOf`, not the label's letter. Unit-checked. Left open: temporary HP in the health word (to check against the HUD's words), the `perceived` dry run. 0.59.0: `perceived` is a dry run (no hold, no ground picture). Temporary HP in the health word: not a fault, PF2e HUD 2.57.1 counts HP plus temporary HP against the maximum too (`calculateActorHealth`, read in its code). Closed.
- **Temporary HP make a badly hurt creature read "Unharmed".** `perceive.mjs:74` adds temporary HP to current HP before comparing with the maximum. Proved (re-run by the lead): 30 of 100 HP with 70 temporary reads "Unharmed". It is right only if the HUD module's own health words count temporary HP the same way, which is to check; if they don't, drop `+ temp`.
- **The `perceived` API call is not read-only.** `fight.mjs:736-742` runs the whole `buildPacket`: on the runner's page it can draw the ground picture and it holds notebook writes for 4 s (EB-8). Fix: a dry-run flag that skips the picture and the counter. Traced.
- **An escaped monster's "what it saw" lines decide who is an enemy by the label's first letter.** `look.mjs:95`, `:99`. A label's letter is given by whoever first needed it, so a party member first seen by a party-side NPC is labelled "M" for the whole fight, and every line about that party member is dropped from the escape offer. Fix: test the token's side (as `dropperOf` does) and delete the letter test; add a unit case with an "M" label for a party member. Proved by the reviewer's script for `escapeLines`; the labelling traced. `orders.mjs:123` has the same default.
- **Smaller, reported:** `perceive.mjs:58-61` takes a label's prefix from its first witness (the cause of the item above).

### EB-50 (Low): speech, orders and commands

- **Status:** fixed in 0.61.0 (2026-12-12), in parts since 0.57.0: a creature whose languages say they can't speak understands but never speaks, yields in words or gives orders (`spokenLangsOf`); a standing order keeps whether its target was an ally when given and drops a target that is gone; `applyPartyLines` takes junk as empty. Left open: Command an Animal's helpful step, and the smaller items. 0.59.0: a label in an order's spoken words is said as "that one". Command an Animal's helpful step: kept as it is and written down in `docs/features/orders.md` (PF2e keeps no attitude between NPCs, so every animal on the handler's side counts as friendly). Left open: the smaller items other than `say`. 0.60.0: `runSay`'s resume path stores the words as said (kept in the step's log), never `step.say`. Left open: the squares of `command.mjs` and `orders.mjs` against the map, `runCommand`'s plan-time deafened check, and the two wordings of the target rule. 0.61.0: `runCommand` decides the deafened flat check as it acts, not at plan time; an order's or command's square off the map is refused in words. Not a fault: the two wordings of the target rule name the same set. Closed.
- **A creature that understands a language but can't speak may still speak, yield in words and give orders.** `bandlib.mjs:29` (`langsOf`) reads only the list of languages; stat blocks put "can't speak any language" in the details text. Fix: treat that text as "no spoken language" for speech and orders, and keep the list for understanding. To check live where PF2e keeps that text.
- **Command an Animal has no step up for a helpful animal.** `fight.mjs:6393`, `command.mjs:47-54`. The rule raises the degree of success by one step when the animal is helpful; a band's own animal is the plain case. Fix: add the step, or record in `docs/features/command-animal.md` that attitude isn't modelled. Traced; the rule is quoted from memory by the reviewer.
- **A standing "protect" order turns into "everyone on" when the protected ally leaves the map or changes sides.** `fight.mjs:5847-5848`, `orders.mjs:47`: the stored order keeps only the label and its meaning is worked out again for every packet. Fix: store the verb when the order is given, and drop a standing order whose target is gone. Proved by the reviewer's script for the words; the rest traced.
- **`applyPartyLines` throws when `incoming` is not an object.** `party.mjs:69`. Reached from the party API with a bad argument. Fix: a one-line guard and a test. Proved by the reviewer's script.
- **Smaller, reported:** `orders.mjs:29` doesn't pass `say` through `spoken()`; `command.mjs:11` and `orders.mjs:19` don't test their squares against the map; `runCommand` (`fight.mjs:6372`, `:6380`) uses the deafened flat check from plan time; `fight.mjs:5952` and `turn.mjs:289` state the target rule differently; `runSay`'s resume path can store words that were never said (`fight.mjs:6081`).

### EB-51 (Low): minds, pronouns and the model row

- **Status:** fixed in 0.61.0 (2026-12-12), in parts since 0.56.0: "she/her" and the like are the pick (`pickOf`), two-word own pronouns take a possessive from a table; a dated model id keeps its version; the fight-start look honours Fable. The raw `{their}` in the model's reason was not reproduced: `modelOf` turns it since 0.32.0. Left open: the smaller items. 0.59.0: 99.5¢ and up shows as dollars in both places. Not faults: `brain.mjs` refuses a schema of `"1"` (`!==`). Left open: `minds.mjs`'s empty own layer, `evict`'s order, and the unread `suggestOpus` and `ifBlocked`. 0.60.0: a layer with no lines is no layer in `assemble` (an emptied own profile no longer cuts a monster off from its kind; unit test failed before the fix); `evict` never drops a crossed-out line (unit-checked). Left open: the unread `suggestOpus` and `ifBlocked` (the prompt asks for them; reading or dropping them is a prompt change). 0.61.0: `suggestOpus` and `ifBlocked` are dropped from the prompt and the plan (prompt version 50; the model rule chooses the model). Closed.
- **The usual short pronoun forms come out wrong.** `pronoun.mjs:31`, reached from `minds.mjs:64`. A pronoun line written as two words ("she/her", "he/him", "they/them") is stored as "other", the possessive is built as the object word plus "s", and the plural is off: cards read "hers notebook", "hims", "They keeps thems". The same creature is then written two ways, because the replan reasons map the words back to the plain pick (`pronoun.mjs:44`). Fix: when the first word is a known pick and the rest are that pick's own forms, store the pick; give "they" its plural; take two-word possessives from a small table. Proved (re-run by the lead). In Monster Minds the GM sees the hint sentence; a write through the API shows nothing.
- **The model rule's reason shows a raw `{their}` marker in Monster Minds and goes to the thinker with it.** `route.mjs:31`, `ui/minds.mjs:115`, `fight.mjs:1493`, `:6642`. Fix: turn it with `pro()` before it is shown or sent. Proved by the reviewer's script for the string; the window traced.
- **A model id that ends in a date is shown with the date as its minor version.** `route.mjs:38`: the pattern takes the eight digits of a dated id as the second number. It bites only when the bridge's settings pin a dated id. Fix: allow one or two digits there, `(?:-(\d{1,2}))?(?!\d)`. Proved by the reviewer's script.
- **Smaller, reported:** `suggestOpus` and `ifBlocked` are asked for in the prompt but never read (`brain.mjs:85`, `prompt.mjs:14`, `:68`); `lookModel` (`fight.mjs:6640-6642`) does not honour every pick the Model row offers for the fight-start look; `minds.mjs:133` treats an empty own layer as a layer; `memory.mjs:157-162` (`evict`) can drop a crossed-out line before a live one; `brain.mjs:32` accepts a schema of `"1"`; `route.mjs:96` and `askprompt.mjs:87` print "100¢" where a dollar is meant.

### EB-52 (Low): building and placing

- **Status:** fixed in 0.61.0 (2026-12-12), in parts since 0.56.0: placement behind a locked door scores finite (the seed changes the layout; the unit test failed before the fix); the start state follows the cleaned mood. Left open: two builds at once, a build that fails halfway, Foundry 14's levels, and the smaller items. 0.59.0: a scene with more than one level is refused at Preview in words; one build per map at a time on a page; a cache with no free square is said in the warnings. Left open: a build that fails halfway, and the other smaller items. 0.60.0: `place` looks up every creature and treasure item before it clears the old build (one deleted since Preview stops it with "Nothing was changed"), and the ledger line goes in right after the tokens; the brief is written whole everywhere (`markApplied`, the build record, Ask Angel's brief), so a merge no longer keeps keys a new brief dropped. Left open: the other smaller items (the column count's rounding, one `<p>` per note, the index and library caches, uncut error texts, the four-character budget table). 0.61.0: the map size is counted in whole squares everywhere (`gridSquares`), a note keeps one paragraph per line, the compendium indexes and the library cache are dropped when their documents change, the no-room error cuts the room's text, and the Build window shows GM Core's treasure per extra PC for other party sizes. Not a fault: `history.mjs`'s label pattern. Closed.
- **In a room nobody can walk into, scores fall to -Infinity and "Try another layout" does nothing.** `place.mjs:53`, `:56`. Behind a locked door the distance is `Infinity`, the score is `-Infinity` for every square, and the first square scanned wins: creatures fill the room's top row in reading order, whatever the seed. Fix: when the distance isn't finite, score by the room's own geometry (`const dd = Number.isFinite(d) ? d : win[1]`). Proved (re-run by the lead): three seeds give the same three squares. The unit test for this room checks only that the creatures are inside.
- **Two builds of one map at once leave documents that Clear can never find.** `builder.mjs:190-251` (`place`), `:264-278` (`clear`): no lock per scene; the build that writes its record last wins, and the other build's tokens, actors, journal and ledger line carry an id nothing points to. Fix: a set of scene ids being built, and a second `place()` refuses in words. Traced; needs two clients or the API beside the window.
- **A build that fails halfway has already removed the old build.** `builder.mjs:193` clears first; anything that throws after it (an item deleted since Preview, a note refused) leaves a partial build, no ledger line and the old encounter gone. Fix: do the steps that can fail on bad input in `prepare`, before anything is cleared; write the ledger line right after the tokens. Traced.
- **The map reader ignores Foundry 14's native levels.** `builder.mjs:51`, `:53`, `:56` read every level's walls, regions and tokens as one plane, and built tokens get no level. The Map Generator makes scenes with levels. Fix: filter by a level, or refuse in words on a scene with more than one. To check live.
- **With no mood given, creatures start alert while the mood becomes ambush.** `brief.mjs:20` reads the raw `b.mood` for the default start; `:36` defaults the cleaned mood to "ambush". A misspelled mood does the same. Fix: work out the mood first and use it. Proved by the reviewer's script.
- **Smaller, reported:** `builder.mjs:45` rounds the column count; `:223` puts a cache at `[0,0]` when no square is found; `:241` writes one `<p>`; `:246` and `:297` merge where the brief is replaced (`==brief`); the index caches at `:67-73` and `:111-116` are never dropped; `room.mjs:24` and `:92` show an error text uncut; `roomask.mjs:63`, `:69`; `library.mjs:20-25` keeps its cache when a journal is created or updated; `budget.mjs`'s table assumes four characters; `history.mjs:17`.

### EB-53 (Low): windows

- **Status:** in part, 0.57.0 (2026-12-12): the order and speech drafts, the notebook draft and History's folds are kept per fight; a square pick ended by a scene change restores the window; `askOnEnd` stops if the fight is gone. Left open: two GMs' End turn in one instant (unlikely), and the chip's selector (a check after each PF2e update). 0.59.0: the chip's selector is on the "Holding up through updates" list (the check after each PF2e update); End turn is disabled on press on each page, and two GMs in one instant is left as unlikely. Closed.
- **Drafts are kept across fights.** The order and speech drafts in `ui/turns.mjs` are keyed by token id and round, not by fight; the notebook draft and History's folds carry over too. A new fight on the same scene shows the old typed order in round 1. Fix: put the fight's id in the key.
- **A square pick ended by a scene change leaves Monster Turns minimized.** `ui/turns.mjs:455` ends the pick without `maximize()`.
- **End turn pressed by two GMs in the same instant can skip a creature.** `ui/turns.mjs:499-502` guards on round and combatant, but both pages can call `nextTurn` before either update lands. Unlikely.
- **`askOnEnd` after a delete.** `history.mjs:70` updates the fight after the Save or Discard dialog; if another GM deleted the fight meanwhile, it throws. At worst an error in the console.
- **The chip's place depends on PF2e's `#effects-panel` id.** `ui/chip.mjs:16`. Not a fault today; one selector to check after each PF2e update (it belongs with "Holding up through updates").

### EB-54 (Low): smaller notes from the second pass

- **Status:** fixed in 0.58.0 (2026-12-12), each read first: `runStride`'s and the climb's waits fit inside their own limit and stop when the stage gives up (`watched(work, ms)`, `over()`); `watched` closes only prompts on an error; `judge`'s catch answers with what was saved; `onTurnChange` and `passAfter` stop when the fight is gone; `runRemember` says on the card when a notebook edit wasn't taken in; `ammoOf` never goes below 0; `movedOn` treats the same creature shifted as not moved on; "1 or 2 creatures" is 2; a Strike with no target is refused as such; Hide and Sneak are off the manipulate row; `ctx.strikes ?? []`; a burst is a sphere (`burstNear`); a homebrew reaction is known by its name. Not faults: `waitForEvent` gives a repeated call the same event by design (a dropped call loses nothing), and the flank helper's two Strides help allies even with no Strike left (kept). Unit-checked. Record: `docs/changes/0.58.0.md`.
- The turn runner: `runStride`'s wait is capped by `STEP_MS` (`fight.mjs:1915`); `watched` doesn't stop its work after a timeout (`:1745`) and closes every window on an error (`:1746`); `passAfter` (`:6117-6127`); `runRemember` (`:6334-6335`); `judge`'s catch tells the caller the wrong state when the error came after the save (`:1372`); `waitForEvent` (`:1554`) with two thinkers on one generation; `onTurnChange` (`:762-811`) doesn't test that the fight still exists after its awaits; `ammoOf` (`:206`) can return a negative count; `movedOn` (`turn.mjs:997`) compares turn indices and can read "moved on" after a same-creature shift (harmless today, see EB-35).
- The plan check: `spellTargets` reads "1 or 2 creatures" as 1 (fixed in 0.67.0; `turn.mjs:824-828`); a Strike with no target is refused as not knowing of `"undefined"` (`:581`); Hide and Sneak are listed under the manipulate and concentrate words (`:1007`); the flank helper plans two Strides (`flank.mjs:82`); `turn.mjs:576` reads `ctx.strikes` without the `?? []` the other reads have.
- Areas: `verticalGap` treats an area as a cylinder, so a burst can catch a creature high above it (`area.mjs:127`, `:139-142`).
- Homebrew: `react.mjs:247` has no alias for a reaction whose name is spelled differently from the table's.

### EB-55 (Low): tests that test the text, and ten behaviours with no test

- **Status:** fixed in 0.58.0 (2026-12-12): the nine source-text checks are named layout guards (`guard(...)`); each of the ten behaviours has assertions. The `run*` functions, `waitFor` and `watched` stay untested with `fight.mjs` (EB-17's open part). Record: `docs/changes/0.58.0.md`.
- **Nine unit checks read the source as a string.** `tools/test/unit.mjs:892` and the checks named pk-u1, sh-5 to sh-9, rs-u2 and dl-u7 check that `fight.mjs` or `main.mjs` contains a call, or calls in an order. A rename fails them; broken behaviour with the same text passes them. Fix: move the logic under test into a pure function, or label these as layout guards. Read by the reviewer.
- **The ten riskiest behaviours of the pure files that no assertion reaches** (from a coverage run of the suite on a scratch copy):
  1. `nextSpell`'s "ask" returns (`turn.mjs:736`, `:752`): a flat check or damage started but not recorded.
  2. `nextArea`'s "ask" returns (`:766`, `:776`): an effect started but not applied, a mend started but not done.
  3. `nextAbility`'s flat, apply and applied returns (`:1389`, `:1395-1398`).
  4. `spellMultiplier`'s halving for missiles (`:808`).
  5. `checkSpell`'s refusals: a dead or destroyed target (`:698`), out of range (`:686`), the action count (`:617`), the heal and harm action limits (`:647-654`).
  6. `checkPlanIt`'s Fly, Swim and Burrow refusals (`:464-517`), with the "up in the air" test at `:483`.
  7. `checkAbility`'s "effect already on" and "for another creature" refusals (`:913-916`).
  8. `resistFor` (`react.mjs:763`): five of its reaction cases are never reached.
  9. `fallingStrike` (`react.mjs:548`): the trigger and effect parse.
  10. `movedOn` (`turn.mjs:997`) for "same combatant, index shifted" (EB-35 and EB-1 both need it).
- Also uncovered: `curseBy`'s Anchoring Air branch (`react.mjs:801`), three blocks each of `cleanPlan` and `choicePacket` in `brain.mjs`, and the whole of `waitFor`, `watched` and every `run*` function (EB-33 lives there). Functions the suite never calls in the pure files: `perceive.mjs` `localize` (`:111`), `turn.mjs` `SET_OFF` (`:1008`), `area.mjs` `aimWords` (`:39`) and `alliesCaught` (`:146`).

### EB-56 (Medium): a brief Angel hands in replaces the scene's bands wholesale

- **Status:** fixed in 0.56.0 (2026-12-12): `mergeBands` lays each band of Angel's brief over the old one with `applyBand`; the GM's parts stay and are reported, a GM part whose row is gone or in another band gives way and is reported as lost, an old band stays while a row is in it. Unit-checked. Record: `docs/changes/0.56.0.md`.
- **Where:** `scripts/minds.mjs` (`mergeBrief`), called by `scripts/builder.mjs` (`submitBrief`) and `scripts/ui/build.mjs` (an Ask Angel answer taken into the window).
- **What is wrong:** `mergeBrief` lays Angel's rows' lines over the GM's, but returns the new brief's `bands` as they came. A band's leader, second, nature lines, objective, jobs and fall-back that are the GM's are replaced by a brief written by Angel.
- **Why it matters:** the module's rule is that Angel never replaces what is Rhea's unless she asked; EB-15 closed the same gap in `applyBand`.
- **Suggested fix:** for each band key in both briefs, lay the new band over the old with `applyBand` (by Angel), after mapping the rows the two briefs match; keep the old band when the new brief leaves it out. Unit tests for a GM leader, a GM job and a band left out.
- **Checked:** read.

## Holding up through Foundry and PF2e updates

The module leans on other code's insides in many places. Each is a place a core, system or module update can break without any error at load. They are listed so that a version bump has a checklist; most cannot be removed, but each can fail in words.

- **Other modules' files, imported by path:** `fight.mjs:188` (the ranged-combat module's `scripts/weapons/system.js`), `:2113` (the visibility module's `scripts/<name>`). A renamed file in their next release is a caught warning and a silent loss of the feature. Worth a start-up line that says which of these loaded.
- **Other modules' APIs and flags:** the visibility module's `api` and settings (`fight.mjs:131`), the target-helper flags of a toolbelt module (`partyrec.mjs:30`), the HUD, workbench and conditions modules by id.
- **PF2e sheet and roll internals:** `getSheetData()` and its `groups`/`active` shape for spells (`fight.mjs:409-420`), the `DamageRoll` class found by name (`:909`, `:2427`), message context fields.
- **Chat card HTML read with regular expressions:** `react.mjs:237-241` (the "Trigger" paragraph), `:475-482` (trait tags), `partyrec.mjs:28-44` (the action title), `fight.mjs:5698` (`data-applications` on a damage card). English-only, and tied to the system's templates.
- **Compendium ids written out:** `fight.mjs:4079-4081` (spell and feat effects), `:5142` (conditions), `builder.mjs:66` (the monster packs searched first). A remaster or a pack rename leaves these pointing at nothing.
- **The table of known reactions** (`react.mjs:18-187`): by slug and by English name.
- **Second pass:** PF2e's `#effects-panel` element id, which places the chip (`ui/chip.mjs:16`, EB-53); and Foundry 14's native levels, which the map reader does not know (EB-52).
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

The reviewers also came across these, which the repo's docs or `docs/unverified.md` already hold; they are not counted above: the Raise a Shield limit, ammunition with the ranged-combat module, plurals in the name gate, two GMs writing the library at once (accepted), the library and brief being readable from a console, the Blood Vendetta weakness left on, and the "it" leftovers listed in `pronouns.md`. The 2026-11-23 whole-code review (at 0.39.9, fixed in 0.39.10) is in the private repo; its deferred speed-ups overlap the Performance section here. Second pass: Breath of Life not being offered for a character already at 0 HP (`docs/features/reactions.md:267`, u-134), and "Do it on a reaction while a monster's turn is mid-action" as never tested (u-72 and its carry-ons; EB-33 is a concrete failure there).

## What was checked

- Every file under `scripts/` and `scripts/ui/` (45 files, 15,825 lines), `tools/test/unit.mjs` (2,874 lines), `tools/`, `module.json`, `.modtools.json`, and the feature docs for each slice, read line by line by ten reviewers, each on its own slice.
- `node tools/test/unit.mjs`: 2,170 passed, 0 failed (three runs).
- ESLint 9, recommended rules, on a copy of `scripts/`: 41 warnings (EB-32), and one "error" that is only the lint config not knowing the `libWrapper` global.
- The committed zip against the tree: identical.
- Which exports the tests name, and which files they import (EB-17).
- The lead read the cited code for EB-1 to EB-25 (the parts marked "reported" aside) and re-ran the proof scripts behind EB-10 to EB-15 and EB-26 to EB-28.

**Second pass:**

- All 45 files under `scripts/` again, in eleven slices, traced function by function with the calls followed across files; `tools/test/unit.mjs` and the tools with the last slice.
- Every first-pass finding, EB-1 to EB-32, confirmed or refuted against the code (the Second pass line of each).
- The unit suite on a scratch copy with V8 coverage, by a reviewer: 2,170 passed, 0 failed. Every named function in the pure files is called by it except the four named in EB-55.
- The lead read the cited code for EB-33 to EB-44 and for the first-pass findings whose verdict changed (EB-1, EB-3, EB-7, EB-9, EB-24 to EB-26, EB-29), and re-ran the reviewers' scripts behind EB-1, EB-9, EB-11, EB-13, EB-20, EB-24, EB-26, EB-33, EB-39, EB-41 to EB-43, and behind the pronoun, temporary HP, equal `seq` and locked-room items in EB-45, EB-49, EB-51 and EB-52. Each gave the result the reviewer reported.
- Every `Hooks.on` and `Hooks.once` in the module: each handler passes the event on; only `main.mjs:115` and `:159` return `false`, both on purpose (reported).
- 36 of the 151 bullets in section 8 of the shared traps list (`foundry-mod-tools/docs/foundry-traps.md`), the ones that name an API or a pattern, by searching `scripts/`. One hit: a key built on `combat.turn` within a turn (`ui/ding.mjs:30`, EB-35). The rest were clean: other modules' flags are read without `getFlag`, `combat.previous` is read before anything awaits, every `DamageRoll` is evaluated before it is applied, `rollInitiative` is called with `skipDialog`, PF2e's action cards go through `use()`.
- Rules the reviewers checked in the code and found right: the flat check DCs, how Nimble Dodge stacks, the degrees of success and the natural 20 and 1 steps, the basic save multipliers, no multiple attack penalty on a Reactive Strike, Climb and Swim, Delay, the distance and side helpers, the level adjustment and the treasure table's values, the Stealth degrees with cover, and dying with wounded and massive damage.

## What was not checked

- **Nothing live.** No Foundry server, world or browser was used. Every "to check live" above is open, and no finding was reproduced in a running fight.
- **PF2e's and Foundry's own source** was not on the machine. Statements about what a rule or an API does (off-guard on Curse of Recoil, a wall's end point, how a hook passes `direction`) rest on the module's own comments and docs, not on the system's code.
- **The gate was not run** (`gate.py` builds the zip and stamps the tree, which would change tracked files), nor `guide` or the shared doc check. Only the privacy scan was run, on this file, before it was pushed.
- **Items marked "reported"** were not re-read by the lead. The Low findings are the ones that could be re-checked from the code or a proof script; the reviewers noted more small items of the same kinds (a missing guard, a stale comment, a needless export) than are listed here, so a second pass over any one file was likely to find a few more. It did: see below.
- **The sibling modules and the bridge** were read only where this module calls them; each has its own review.
- **Whether each finding matters at the table.** Severity here is "how wrong is the code", judged cold. A thread that knows how fights really run should re-rank before fixing.

**Second pass:**

- **Still nothing live.** The second pass was again a read of the repo in a sandbox. EB-33 to EB-38 are races or sequences between pages; they are traced in the code, and none was made to happen in a running fight.
- **To check live, in one list:** the visibility module's flat check on a targeted cast (EB-48) and what it stores when token vision is off (EB-40); whether PF2e's own roll refuses a Strike through a wall (EB-9); what `combat.previous` holds, and whether PF2e's move at 0 HP reaches the module's turn-keeping, after a write that keeps the same combatant (EB-35); the manipulate trait on the party's spell reactions and whether the offer list leaves out the acting creature (EB-33); the HUD module's health words with temporary HP (EB-49); where PF2e keeps "can't speak any language" (EB-50); "Back in the fight" from a second GM's page (EB-48); native levels (EB-52); a note outside the scene (EB-52); a double click on Roll it for them (EB-48); whether a hook's actor is the combatant's own object (EB-23); the cover bonus counted twice when a Take Cover effect already raised the roll (`sneakByRules`, `fight.mjs:2515-2545`); PF2e's order of resistances and shield for Shield of Reckoning (EB-47).
- **Low findings and the "Smaller" bullets** are as the reviewers reported them, apart from the scripts the lead re-ran (listed above). Each names its line; confirm it before fixing.
- **Functions the reviewers said they did not trace to the end:** the History's rendering of band-log text and `saveHistory` line by line; `dropFromBadge`; the bridge worker's side of the API route; the Heal, Harm and buff branches of the plan check against `runSpell`; flanking for creatures of Huge size and up against PF2e's own rule; Fly, Swim and Burrow routes; the timing of the equip, prone-off and move triggers; `fallingStrike` against real ability texts; `ui/build.mjs` and `ui/minds.mjs` beyond the calls named in findings; PF2e's own XP calculation; and 115 of the 151 traps bullets, which are about test driving, the visibility module or the core canvas and name nothing to search for.
- **The reviewers disagree in one place:** EB-33 is Medium here; one of the two reviewers who found it rated it High. A live test of a spell reaction during a monster's Strike would settle it.

## Review of 0.66.0 (2026-12-14, late evening Eastern)

Rhea asked for a review of the night's releases, and added: "Make sure Fable isn't just looking for code bugs but also that it does what it's intended to do correctly." This section reviews the change from 0.65.0 (`f61d6a3`) to 0.66.0 (`9241b3d`): the heal, cast and flank asks, the best aims for areas, the action count in the prompt. Nothing was fixed. A thread that fixes a finding changes its Status line in place.

No proven bug was found in this release. The findings are small, and one is a limit of the approach worth knowing.

| Id | Severity | What |
|---|---|---|
| EB-57 | Note | The three new behaviours are asks, not rules: a plan may still stand with a reason, and none has been seen at a table yet |
| EB-58 | Low | The heal ask reads a creature's Speed from a place PF2e may no longer fill, so its reach may always be 25 feet plus 30 |
| EB-59 | Low | The heal ask counts a friend as reachable for touch healing it can't deliver this turn, and counts a potion for a friend it can't heal |
| EB-60 | Low | Best aims place up to 160 test areas for every area spell on every packet; no measured time is on record |
| EB-61 | Low | "Angel gave no reason" lines appear on a turn the GM directed |
| EB-62 | Low | Small leftovers in the code and the record |

### EB-57 (Note): asks, not rules

- **Status:** a note for Rhea, nothing to fix.
- **What:** the goal from the 2026-12-12 game was "healers heal, casters cast, a flanked tactician steps out". `tacticsAsks` (`scripts/turn.mjs`) and `tacticsFor` (`scripts/fight.mjs`) send the plan back once with the question; the thinker may answer with "noHeal", "noSpell" or "stay" and the plan then runs, with the reason on the card. That matches the decision in the change record, and it is the same shape as the unused-actions ask. It does mean the release makes the right choice more likely, not certain: only the live test fight has shown it, on the Chat route. The first real game should be read for cards that say "Heals nobody this turn" or "Casts nothing this turn" and whether the reasons hold up.
- **Also checked for intent:** the healer on Saturday was a party member Angel plays; `rungOf` gives a creature with no Mind picked rung 3, so it is asked. Healing potions count (the 0.65.0 abilities). The boss's case counts slot spells of rank 2 or more with enough actions. "Go for the healer, not the helpless one" (Saturday's item 11) is 0.65.0's prompt line, not part of this release, and is still there.

### EB-58 (Low): Speed read from the old place

- **Status:** fixed in 0.66.1 (2026-12-15): Speed comes from `system.movement.speeds` (land, or fly when in the air), 0 with neither. Seen live in PF2 Test: the old path read null for a land Speed 20 fighter, and a friend 30 ft away (beyond 20 + 5) got no heal ask. Record: `docs/changes/0.66.1.md`.
- **Where:** `tacticsFor` in `scripts/fight.mjs` (about line 1609): `a.system?.attributes?.speed?.total`, falling back to 25.
- **What is wrong:** everywhere else the module reads a creature's Speed from `system.movement.speeds` (`landSpeed`, the packet's `you.speed`). This is the only read of the older path. If PF2e 8 no longer fills it, the "friend within one Stride plus 30 feet" test uses 25 feet for every creature: a fast healer isn't asked about a friend it could reach, and a slow or flying one is judged wrongly. If PF2e still fills it, it may log a deprecation warning on every plan.
- **Suggested fix:** use `landSpeed(a)` (and its fly Speed when it is in the air).

### EB-59 (Low): reach and kind in the heal ask

- **Status:** fixed in 0.66.1 (2026-12-15): each way of healing is weighed friend by friend with the plan check's tests (living, undead, Battle Medicine immunity, sickened for a potion), its range or touch, and its action cost (a Stride counts only with an action to spare). Live: a sickened potion carrier got no ask. Record: `docs/changes/0.66.1.md`.
- **Where:** `tacticsFor` in `scripts/fight.mjs` (the `friends` and `healers` lists).
- **What is wrong:** (a) every friend within one Stride plus 30 feet counts, whatever the healer has. Battle Medicine and a potion need the healer beside the friend, so a healer with only those is asked about a friend 50 feet away that it can't reach this turn. It can answer "noHeal", but the ask costs a round trip and invites a wasted move. (b) Heal and Harm are counted only for a friend of the kind they mend (test build 3), but a healing potion and Battle Medicine are counted for any hurt friend, an undead or a construct too.
- **Suggested fix:** work the reach out per way of healing (touch: one Stride plus its reach; a spell: its own range) and apply the kind test to potions and Battle Medicine.

### EB-60 (Low): best aims, how long they take

- **Status:** fixed in 0.66.1 (2026-12-15): measured live, 27 to 105 ms for a caster with two area spells; the aims are now worked out once per spell shape and reach and cached for the packet. Record: `docs/changes/0.66.1.md`.
- **Where:** `aimsFor` in `scripts/fight.mjs`, `aimCandidates` in `scripts/area.mjs` (cap 160).
- **What:** for every harmful area spell and area ability, on every packet (re-plans too), up to 160 aims are each placed as an in-memory Region and tested. The walls and creatures are read once (the review's fix 3), and anything over 400 ms is logged to the console, but the change record holds no measured number. A caster with five or six area spells could add a noticeable pause to each of its turns on the runner's page. Saturday's worst problem was lag, so it is worth one measurement with a full caster before the next game.
- **Suggested fix if it is slow:** fewer candidates for a burst (only corners that catch at least one foe; stop once an aim catches every foe), and skip spells that share the same shape, size and range.

### EB-61 (Low): "no reason" on a turn the GM directed

- **Status:** fixed in 0.66.1 (2026-12-15): a turn the GM directed gets no tactics card notes for asks the GM's plan didn't answer. Live: the GM's "step back, no spells" replan showed only its unused-actions line. Record: `docs/changes/0.66.1.md`.
- **Where:** `judgeNow` in `scripts/fight.mjs` (the loop over `TACTIC_NOTES`).
- **What is wrong:** when the GM asks for the rest of a turn in her own words, the plan is rightly not sent back with the asks. But the card lines are still written, so a turn the GM told to "just hit E2" can show "Heals nobody this turn: Angel gave no reason." The reason was the GM's.
- **Suggested fix:** no line (or "the GM asked for this turn") when the request carries a GM's ask.

### EB-62 (Low): leftovers

- **Status:** fixed in 0.66.1 (2026-12-15): the unreachable `return` in `aimCandidates` removed; the 0.66.0 record's u-220 line notes it was closed in that same release. Record: `docs/changes/0.66.1.md`.
- `aimCandidates` (`scripts/area.mjs`) ends with a second `return out;` that can never run.
- The change record's Unverified section still lists u-220 as open, while its Decisions and `docs/unverified.md` say it was fixed in this release.

### What was checked (0.66.0)

- The whole diff of `scripts/` from `f61d6a3` to `9241b3d`, and the functions it calls (`aimArea`, `coverage`, `checkSpell`'s modes, `rungOf`, `abilityList`'s fields).
- Intent, against the 2026-12-12 game review and the change record's reading of Saturday's cards: the healer, the caster boss, the flank, the area aim, the action count.
- That a cast Heal, Battle Medicine, a potion and a self-heal each count as healing (`healsStep`), that a cantrip doesn't answer the cast ask, that the flank ask needs a square out.
- That nothing new reaches the thinker beyond labels, health words and spell names (see the private security notes for the detail).
- Conflicts with the Conditions Manager: see that module's review of 0.13.10; nothing doubles.
- `node tools/test/unit.mjs`: 1,920 passed (the real-map tests skipped: no test data in this sandbox).

### What was not checked (0.66.0)

- Nothing was run in Foundry. PF2e's own code was not read (EB-58 rests on this module's own habit, not on PF2e).
- The prompt's long unchanged lines were not re-read; only the changed lines.
- The API route (the live test used the Chat route).
- `tools/test/unit.mjs` changes were not read line by line.

## Second pass on 0.66.0 (2026-12-15, early morning Eastern)

An earlier review of the same release was stopped before it could check its own leads. Each lead was checked here against the code at `9241b3d`.

| Id | Severity | What |
|---|---|---|
| EB-63 | Medium | Best aims count a Down (dying) foe as a catch |
| EB-64 | Medium | Best aims can give away where a Pointed-Out foe really stands |
| EB-65 | Medium | The heal ask can name a heal the plan check then refuses |
| EB-66 | Low | The thinker's instructions don't match the code in three places |
| EB-67 | Low | Smaller leads, real by reading |

### EB-63 (Medium): best aims count a Down foe as a catch

- **Status:** fixed in 0.66.1 (2026-12-15): a foe the monster sees is Down never ranks an aim; it stays in `catches` as "E3 (down)". Live: Lightning Bolt's best aim with a dying PC read `catches [E1, E2, "E3 (down)"]`. Record: `docs/changes/0.66.1.md`.
- **Where:** `aimsFor` in `scripts/fight.mjs` (the foes filter is `canTarget(o.state) && labels[o.id] && !stoodDown(o.token)`), and `coverCreatures` (drops only a dead creature).
- **What is wrong:** a foe that is Down (0 HP, dying) is still a foe to aim at and still counts in "catches". The instructions tell the thinker to use the first aim. So an aim that catches two standing foes and one dying one ranks above an aim that catches two standing foes, and the area's damage pushes the dying one toward death (damage taken while dying adds dying 1, or 2 on a critical failure of the save).
- **Why it matters:** the feature's goal was a caster that aims well, not one that finishes the fallen by accident. Whether a monster attacks the fallen is its mind's choice everywhere else in the module.
- **Suggested fix:** leave Down foes out of the count that ranks an aim (still list them in "catches", marked as down, so the thinker sees the cost).
- **Checked:** by reading. No unit test covers a Down foe in `aimsFor`.

### EB-64 (Medium): best aims can give away a Pointed-Out foe's real square

- **Status:** fixed in 0.66.1 (2026-12-15): a Pointed-Out foe is tested at its believed square in best aims and in the plan check's `catches`. Live: with the hero undetected and pointed out at a wrong square, neither the aims nor the plan check gave the real square away; after a Seek found it, the aims used the real square. Record: `docs/changes/0.66.1.md`.
- **Where:** `aimsFor` and `senser` in `scripts/fight.mjs`; `coverCreatures` and `coverage`.
- **What is wrong:** for a foe known only from an ally's Point Out, `senser` gives the square the monster believes, and the candidates are built round that square. But `coverage` tests every creature where its token really stands. So when the belief is wrong, "catches" leaves the foe out of an aim centred on the believed square, and names it on an aim that happens to cover the real one. The thinker learns from the packet what the monster could not know.
- **Why it matters:** the module's first rule is that monsters act only on what they perceive; `senser`'s own comment says a wrong belief is never sent to a thinker.
- **Suggested fix:** in `aimsFor`, test a pointed foe at its believed square (pass the believed squares to `coverage` in place of the real ones for those ids), as the plan check does for a hidden target.
- **Checked:** by reading. Not checked: how the plan check (`areaCheck`) words its answer for the same case.

### EB-65 (Medium): the heal ask can name a heal the plan check refuses

- **Status:** fixed in 0.66.1 (2026-12-15): the ask names only ways that can mend the friend it names, by the plan check's own tests; Battle Medicine at an undead friend is refused by the plan check too (Treat Wounds: one injured living creature). Live: the ask named the potion carrier for a Down adjacent friend and the obeying plan passed the plan check. Record: `docs/changes/0.66.1.md`.
- **Where:** `tacticsFor` in `scripts/fight.mjs` (the `ok` line) against `checkAbility` in `scripts/turn.mjs` (the Battle Medicine and potion block).
- **What is wrong:** the ask counts a healing spell only for a friend of the kind it mends (the 0.66.0 live-test fix), but it counts Battle Medicine for any hurt friend not immune to it, and a potion or elixir for any hurt friend at all. The plan check refuses Battle Medicine and potions on a friend that isn't living, a vitality potion on an undead friend, and a potion for a sickened friend. So the creature is sent back with "they can heal (a healing potion)" and the plan that obeys is refused.
- **Why it matters:** a refusal uses one of the plan's tries, and too many hand the turn to the GM. It is the same miss the live test found for Harm, left open for the two other kinds of healing. `tacticsFor` also reaches only by distance (see EB-59), so the two together make a wrong ask more likely.
- **Suggested fix:** build the healers list with the plan check's own tests, friend by friend: living, undead against vitality, sickened, within the item's reach after one Stride.
- **Checked:** by reading both functions.

### EB-66 (Low): the instructions and the code disagree

- **Status:** fixed in 0.66.1 (2026-12-15): the three prompt lines now match the code (prompt version 53, seen live in the hello). Record: `docs/changes/0.66.1.md`.
- **Where:** `scripts/prompt.mjs`, the "Weighing what it spends" lines.
- **What is wrong:** (1) "A plan that casts nothing while it has slot spells ... is sent back": the code also sends back a plan that casts only a cantrip. (2) "takes away the foes' off-guard bonus": off-guard is a penalty on the flanked creature, not a bonus the foes hold. (3) "at half their Hit Points or less": the thinker never sees a friend's Hit Points, only health words, so it can't tell when the ask will come.
- **Suggested fix:** reword the three lines (a prompt change needs `PROMPT_VERSION` raised).

### EB-67 (Low): smaller leads, real by reading

- **Status:** fixed in 0.66.1 (2026-12-15): the spell ask comes once a turn (an earlier plan's answer counts for every fresh plan; seen live). The flank ask for a guard stays a prompt line by decision (it can answer "stay" from its first plan). The spell ask no longer counts a foe it sees is dead or Down. Record: `docs/changes/0.66.1.md`.
- **The flank ask ignores the mind's habits.** `tacticsAsks` in `scripts/turn.mjs` asks any Cunning or tactician creature that stays flanked; a creature whose mind says it guards a spot or a person is asked all the same. It can answer with "stay", so it costs one more round trip, not a wrong move.
- **The spell ask comes back on each new plan in the same turn.** `nudged` belongs to one request, so after the module asks for a fresh plan mid-turn, a plan with no slot spell is asked again unless a slot spell was already cast this turn. The thinker has to repeat "noSpell".
- **The speed lead is EB-58**, with one thing added: the 0.15.0 notes say `speed.total` is gone on PF2e 8.7, so the fallback of 25 feet is probably used for every creature, whatever its real Speed.

### What the second pass did not confirm

- "The spell ask counts dead or Down foes": `foes` is the count of `packet.perceived`; what that list holds for a dead or Down foe was not traced. To check when EB-63 is fixed. (0.66.1: the ask now leaves out a foe it sees is dead or Down.)
- "`aimsFor` and the plan check disagree on allies the GM hid": `aimsFor` uses `alliesOf` and the plan check `knownAllies`; only a count is used, never a name. Not traced further.
- The other leads match EB-61 and EB-62.

### What was checked and not (second pass)

- Checked: each lead against `scripts/fight.mjs`, `turn.mjs`, `area.mjs` and `prompt.mjs` at `9241b3d`, by reading.
- Not checked: nothing was run in Foundry or in the unit tests for these cases.

## Bug check, slice A (2026-12-22): a monster's stat block, read and used

Every creature (6,570), ability (32,493) and spell (1,862) of PF2e 8.7.2 was run through the readers, then two fresh reviewers read the code. All below are fixed in 0.67.0 unless they say otherwise; the record is `docs/changes/0.67.0.md`.

| Id | Severity | What | Status |
|---|---|---|---|
| EB-68 | High | An area ability's conditions and other effects were never said, only its damage applied | fixed: quoted to the GM |
| EB-69 | High | A Strike's own effects (Paralysis, Drain Life) were never said | fixed: quoted to the GM |
| EB-70 | High | An area for foes only, living only or "non-X" caught the monster's own side | fixed |
| EB-71 | High | Waits worded any way but one were missed, and a frequency only in the text was never kept | fixed |
| EB-72 | Medium | A troop's attack always used the first damage line, whatever the actions; its volley never shrank; its melee was a card | fixed |
| EB-73 | Medium | The wrong damage link (a healing or side one) was taken for an area; a burst's range was unread | fixed |
| EB-74 | Medium | Raw markup in the text the thinker reads (4,200 abilities, 155 spells) | fixed |
| EB-75 | Medium | "Reactive Strike (Jaws Only)" struck with anything; conditions in a reaction's text were ignored; "As Reactive Strike" variants were never offered | fixed |
| EB-76 | Medium | Extra reactions (marilith, hydra, champion) were never used, or used for the wrong thing | fixed |
| EB-77 | Medium | A dragon's critical hit never recharged its breath | fixed |
| EB-78 | Low | Spell ranges and target counts misread in some wordings | fixed |
| EB-79 | Medium | A recharge or sustain that failed to save was only in the console | fixed: said to the GM |
| EB-81 | Low | Slice C (building): treasure went onto ghosts, elementals, golems and trees (559 kinds of creature) | fixed |
| EB-82 | Low | Slice C: a creature that can only swim was placed on dry land with no word | fixed: deep water first, or said |
| EB-83 | Low | Slice C: a swim-only creature was left off the map when the only deep water was within 15 ft of the party's way in or cut off from it | fixed: it starts there, and says so (15,037 creatures on 1,500 made-up maps: none stacked, off the map, or lost without a word) |
| EB-84 | Low | Slice E, begun: a game paused while a finished Auto turn waited on a player's question (up to 2 minutes) still had its turn ended | fixed, read only: needs the live world to see |
| EB-85 | High | Seen live: a troop (163 creatures) is several tokens in PF2e, and the runner took the others for its allies: its area reached from one token only, its own cone could hurt it, and a move left the rest behind | fixed; Form Up not done |
| EB-86 | Medium | Seen live: a monster placed by hand got out its first weapon by name, not by its stat block (a javelin, its shield and morningstar put away; 465 creatures) | fixed |
| EB-87 | High | A troop on another side, or an ally one, was listed as up to four creatures, and a monster's area over it asked a save and dealt its damage once per token | fixed in 0.67.1 |
| EB-88 | High | A troop added with PF2e's own Toggle Combat has a combatant with no token id, so the runner didn't recognise its turn, its ticks or its place in the order | fixed in 0.67.1 |
| EB-89 | High | Auto kept going, or a turn hung, when Hold, an untick or the next turn came while the game was paused | fixed in 0.67.2 |
| EB-90 | High | A runner page that reloaded across a turn change missed everything it sets off: reactions stayed spent, fliers hung in the air | fixed in 0.67.2 |
| EB-91 | Medium | An Auto turn waiting out the game's pause was reported as stalled | fixed in 0.67.2 |
| EB-92 | Medium | A plan was asked again for a turn that had already passed | fixed in 0.67.2 |
| EB-93 | Low | A turn whose map couldn't be opened had no Ask Angel again | fixed in 0.67.2 |
| EB-94 | High | The Shield spell's block was offered against weapons only, never against magic | fixed in 0.67.2 |
| EB-95 | Medium | The question about a Strike a monster makes as it falls closed at once | fixed in 0.67.2 |
| EB-96 | High | A player who reloaded after pressing React lost the Done window, and the turn waited for the GM | fixed in 0.67.2 |
| EB-97 | Medium | Timed reaction effects stayed for ever when the fight or their creature went first | fixed in 0.67.2 |
| EB-98 | Low | Deflecting Wave looked at the wrong place for off-guard | fixed in 0.67.2 |
| EB-99 | Low | Schadenfreude was offered at any distance | fixed in 0.67.2 |
| EB-100 | Medium | Two counterers both spent their spell and reaction on one spell | fixed in 0.67.2 |
| EB-101 | Low | Nimble Dodge was offered to an encumbered character | fixed in 0.67.2 |
| EB-102 | Low | Damage sent back left out its critical-failure effect | fixed in 0.67.2 |
| EB-103 | Medium | Another owner's Pass took back a React already being used | fixed in 0.67.2 |
| EB-104 | Low | Hold did nothing while a readied action was waited for | fixed in 0.67.2 |
| EB-105 | High | The notebook misread real damage labels, so what hurt a monster was wrong or missing | fixed in 0.67.2 |
| EB-106 | Medium | A troop noted one blow several times, in several notebooks | fixed in 0.67.2 |
| EB-107 | Medium | A troop counted as several band members, and Angel's leader could displace the GM's second | fixed in 0.67.2 |
| EB-108 | Medium | A turncoat remembered an order to protect as one to attack | fixed in 0.67.2 |
| EB-109 | Medium | After the map grew west or north, a commanded animal's goal and pointed-out squares were 10 squares off | fixed in 0.67.2 |
| EB-110 | Medium | A creature that got away once counted as gone in its next fight | fixed in 0.67.2 |
| EB-111 | Medium | Spoken lines were cut mid-sentence | fixed in 0.67.2 |
| EB-112 | Medium | 90 stat blocks that name a language only in words counted as speaking none | fixed in 0.67.2 |
| EB-113 | Low | A look naming a monster by its label was refused | fixed in 0.67.2 |
| EB-114 | Low | A "0" adjustment on a damage card was noted as a weakness or resistance | fixed in 0.67.2 |
| EB-115 | Low | A commanded creature played by hand had no word on the list | fixed in 0.67.2 |
| EB-116 | High | Build: after typing a number, the next click or key was lost | fixed in 0.67.2 |
| EB-117 | High | Build: pressing the toolbar button again wiped an encounter not placed yet | fixed in 0.67.2 |
| EB-118 | Medium | Build: half-typed words were wiped by any other change to the map; Send again to retry had nothing to send | fixed in 0.67.2 |
| EB-119 | High | Monster Turns: presses were lost and open lists closed when the window redrew | fixed in 0.67.2 |
| EB-120 | Low | History: a notebook fold snapped shut at each redraw | fixed in 0.67.2 |
| EB-121 | Low | Monster Turns: a name wasn't struck through at 0 HP, or cleared on healing, until something else changed | fixed in 0.67.2 |
| EB-122 | Medium | Minds Library: a search with no match jumped to a party page and the box then did nothing | fixed in 0.67.2 |
| EB-123 | Low | A band's rally spot could be picked off the map; a new map left the window minimised | fixed in 0.67.2 |
| EB-124 | Low | "This map has no build" was said when only its journal was gone | fixed in 0.67.2 |
| EB-125 | Low | Monster Minds said Not saved yet after the lines were saved | fixed in 0.67.2 |
| EB-126 | Medium | With the runner offline, reaction and Ready buttons did nothing, with no word | fixed in 0.67.2 |
| EB-127 | Low | A Change half made was dropped by looking at another fight's map | fixed in 0.67.2 |
| EB-128 | Low | A "plans were refused" line on a turn whose plan was never checked | fixed in 0.67.2 |
| EB-129 | Medium | 25 smaller faults in these fixes, found by two reviews of them before release (see the record) | fixed in 0.67.2 |
| EB-130 | Medium | The reaction chip and window said "ready" for a character who is unconscious, stunned or confused | fixed in 0.67.2 |
| EB-131 | Low | End Encounter pressed twice opened the save question twice | fixed in 0.67.2 |
| EB-132 | Low | Notes said "press Do it" when the button was labelled "Next step" | fixed in 0.67.2 |
| EB-133 | Medium | An area already cast stopped for good when the creature it was aimed at left the map while saves waited; the others never took the damage | fixed in 0.67.2 |
| EB-134 | Low | On a troop's turn that Angel isn't playing, its notebook was listed under "Others remember" | fixed in 0.67.2 |
| EB-80 | Low | A line's width is not read (placed 5 ft wide); a wait of a day lasts one fight only | open |

Slices C to G were checked in 0.67.1 and 0.67.2 (`docs/changes/0.67.2.md` says what was run and what was not).
