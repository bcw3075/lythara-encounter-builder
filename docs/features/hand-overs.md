---
feature: hand-overs
files: [scripts/owed.mjs, scripts/ui/owed.mjs]
functions: [fight.mjs:landed, fight.mjs:owe, fight.mjs:addOwed, fight.mjs:leave, fight.mjs:oweDamage, fight.mjs:blockHow, fight.mjs:sayHow, fight.mjs:strikeSplashes, fight.mjs:originOf, fight.mjs:fightNow, fight.mjs:closeSeen, fight.mjs:wrongSeen, fight.mjs:againOn, fight.mjs:handedLeft, fight.mjs:lostCost, fight.mjs:owedOn, fight.mjs:cardOrigin, fight.mjs:onOwedCard, fight.mjs:onOwedCardUpdate, fight.mjs:onOwedItem, fight.mjs:onOwedMove, fight.mjs:onOwedFallen, fight.mjs:onOwedGone, fight.mjs:closeOwed, fight.mjs:owedSettled, fight.mjs:owedLater, fight.mjs:cardOwed, fight.mjs:effectOwed, fight.mjs:noRowsWhy, fight.mjs:followUpOwed, fight.mjs:riderOwed, fight.mjs:noLonger]
dependsOn: [turn-loop, card-ui, score, history]
since: 0.72.0
---
What a monster's step leaves to the GM: a line that stays under "Yours to do" until the module sees it done, or she presses Done or Skip.

## Decisions
- **Damage only some creatures take more of names them, with the number (0.77.0; from the simulator's look at Destructive Croak).** "Any creature with the frightened condition takes additional sonic damage equal to twice the value" was one line with the whole text for everyone in the area. Now it is a line for each creature that has the condition ("Valeros takes 2 more sonic damage (frightened 1)"), halved or doubled with its save because a basic save counts for all of the damage (Angel's reading), and none for the others. `conditionExtra` (wording.mjs) reads it; of 15,458 abilities and spells in PF2e 8.7.2 it is the only one of its kind. Sunburst's and Eclipse Burst's extra damage to undead or the living is said in their line.
- **Why (Rhea, 2026-12-23):** conditions not applying and powers "not hitting right" were partly the GM's own share of a step getting lost: it was a sentence in the turn's note, and the next press wiped it. This release (ER-C1) changes how that share is written, shown and counted; nothing about what the module runs or what a monster chooses (that is ER-C2 and ER-C3).
- **The next press doesn't close a line (the project's coordinator, 2026-12-23, hers to change).** It undoes B-9 of 0.33.2, which was Angel's own fix, because the press was also how a missed one vanished.
- **A line follows the fight for one round (Angel, told to Rhea 2026-12-23, hers to change):** until the creature that left it begins its next turn (a reaction's, until the turn it was made on comes round again). After that it counts as left open. Worked out from the round, never written.
- **Three ends are never mixed:** seen done by the module, ticked done by her, skipped. A ticked line is never shown as proof. "No longer possible" is a fourth, the module's own.
- **The module closes a line only on evidence that names this creature and this source.** Anything less waits for her press. A wrong "done" is worse than one press more.
- **Auto waits where it waited before, and no longer than needed:** a line marked as holding Auto lets it go on by itself once every line of that step is closed, or ends the turn if it was the last step. Nothing that didn't hold Auto holds it now.
- **Select picks who receives the thing, never the acting monster:** PF2e's Apply buttons act on the selected tokens.
- **How to apply something is part of the damage line** (a Shield Block's option, a splash): as a note it went at the next step while the line stayed.

## How it works
- **0.76.1:** a rider's line, and the line for a blow that dealt no damage, are written in the same write as the blow, so a reload can't lose them. A Conditions Manager that takes over 15 seconds and whose mark is on the card is waited for; its answer comes on the card late.
- **The record** is `turns.owed.<key>` on the Combat's flag: the request and step it came from, the pattern (`PATTERNS`, owed.mjs, which gives its kind), the receivers' token ids and names, the acting creature, the chat card, an amount or slug. The key is the request, the step and the pattern, so a reload can't make it twice and a re-plan can't either. A site in fight.mjs makes one with `leave` or `owe`, in the step's own write.
- **The kinds:** `hp`, `cond` and `move` can be seen done; `card` and `judge` close only by a press. A "Not certain" reaction is its own request and only counted (`unsureOffer`).
- **Seen done** (the runner's page only): damage or healing by PF2e's damage-taken card on that token with the same origin as the line's card, also when nothing got through; a condition or effect by its slug landing on that creature; a push, pull or drop by the token's distance, only while the creature that owes it is still up. Undoing the damage opens the line again. A creature that is deleted, or an NPC already at 0 HP, closes its share as no longer needed; PF2e takes the HP off before it posts the card, so a killing blow's own card turns that into done, and if the creature stands again the line is open again (a mark of its own, `f`). Two Strikes with one weapon share an origin: while both lines are open and differ in amount, the amount decides: a creature's only line closes on its amount or less (a resistance), unless that is just what another line says, one with two closes the one that fits, or waits for her press. An undo after the line stopped following her opens it too; the same source on that creature once more closes it again (`againOn`), so the counts stay true.
- **The wrong creature:** the same origin's damage on a creature that isn't owed it marks the line (`bad`); it closes nothing, and goes first on the card in the warning colour until it is undone there or she presses Not a mistake (that damage was another's, a Strike she rolled by hand with the same weapon for one: only the warning goes), Done or Skip, also when the right creature has had its damage since. One press of PF2e's own button hits every selected token, one card after the other: the first goes in `bad`, every other in `bad.o` under its card's id (`wrongOn`, `wrongChange`), all are named, and the warning goes only when each is undone or she answers once for all; a wrong creature hit within three and a half seconds after the right one still counts, though the line is closed by then (`SAME_PRESS`). Two Strikes with one weapon on two creatures: damage on one that already had its own, or whose amount is just the other's, warns for the line still waiting (the token was still selected; the bug check, 2026-12-24). In 400,000 made-up presses this left 1 mistake in 76 unseen where the rule before left 2 in 5; it warned wrongly in 1 of 400, always a resistance that made the amount equal the other's. Never for a power she plays from its card (`LOOSE`): it may reach more than the creature it was aimed at.
- **A save handed to the Conditions Manager** (`handed` on the cast) is the module's no longer, but what that module leaves to the GM is: `handedLeft` reads its rows on the card (`spellSaves`, states `gm` and `rest`) before the save is recorded, and makes a line of them; a failure it never answers is a line too (4 seconds). Seen live by the self-playing tester with Phantom Pain (TF-14, 2026-12-24). 0.73.0 replaces it with an answer that module gives itself.
- **A disrupted step** (a critical Reactive Strike) goes on with the turn, so what it still costs is a line, not a note: `lostCost` (a spell's slot or use, an ability's limited use; a cantrip or a plain action costs none). The other places that only write a note stop the turn there, but for one: a page reload while the reactions to a hit that then missed were carried out (rare; open).
- **On the card** (`owedLines`, `owedHTML`): wrong creature first, then this turn's lines that hold Auto, this turn's others, then earlier turns' ("From Dire Wolf's turn:"). Four show, the rest fold.
- **Select** (`aimPlan`, `aimOwed`) works on her own page: views the creature's floor, selects and targets the receivers, shows the card. A creature it can't select is named. Its targets come off when the line closes, if they are still exactly the ones it set.
- **Auto goes on** in `owedSettled`, looked at after every change of the fight, when a step ends, when Auto is ticked and when the runner's page loads. Never at a point where she is changing the plan, a turn she stepped back to, or one she finished by hand and ticked Auto on later (`autoHeld` says Auto itself was running it). A line taken back in the 2 seconds before Auto ends the turn stops that (`endAfter`).

## Checks
- (ho-u) {unit} `tools/test/owed.mjs` (ow-1 to ow-61): the records, what closes, reopens or marks one, the words, the order, Select's plan. ow-3 reads fight.mjs and fails on any note that hands something to the GM outside its allow-list. `loop.mjs` lp-50 to lp-90: written in the step's own write, Auto going on once, End turn. `score.mjs` sc-50 to sc-55.
- (ho-1) {live} Fights with a card-mode power, a Strike with a rider and a push: every one is a line, none twice; the tester's rules after every step.
- (ho-2) {live} Faults on purpose: one left undone is on the card, in the End turn question and on the score card; one applied to the wrong token shows the warning and closes nothing, and undoing it clears the warning.
- (ho-3) {live} Select by real clicks on the GM's page while another page is the runner: the right tokens selected and targeted, a hidden one, one on another floor, a deleted one.
- (ho-4) {live} The runner's page reloads with a line open; the turn is moved on by the tracker; the token is deleted; End Encounter.
- (ho-5) {live} Seen done with PF2e's own Apply button, Toolbelt's row button, healing, a condition put on from the token, a pushed token dragged; undo opens it again; Auto goes on by itself after each.

## Traps
- **In Foundry's `moveToken` hook a token's x, y and elevation are still the old ones** (it glides afterwards); `_source` has the new (seen live 2026-12-24: a pushed creature's first drag closed nothing). `landed()` reads where a token's last move ends; call no methods on what it returns.
- A troop pushed by hand: its lead token decides "moved back", the nearest token decides "far enough", so dragging its tokens one by one can open the line again, or leave a pull open. Done closes it.
- A flag update merges deeply: a record's `bad` that replaces an older one writes its emptied fields as null, or the old answer stays.
- PF2e's undo sets `flags.pf2e.appliedDamage.isReverted` with a message update; nothing got through is `appliedDamage` null, and the card is still posted.
- A damage card the module rolls with no item carries no origin (Trip's 1d6, a potion used up): that line can only be pressed done.
- Two Strikes with one weapon, the second's damage put on the first's creature **and** lessened by a resistance: it closes the first line. Nothing on the card tells them apart.
- **A wrong amount closes as seen:** full pressed for half is not this ledger's to catch.
- Words that reach a line are names, never a pronoun marker; a brace in a name is escaped for the window's marker net.

- A 10-foot push is seen after its first 5 feet: she may push less, so the line can't know she isn't finished.
- Damage applied while the runner's page is loading isn't looked for afterwards: the line stays, and Done closes it.
- Next turn on the tracker itself asks nothing; only End turn on the window does. The lines follow all the same.

- A token deleted and brought back with Ctrl+Z: its share stays "no longer needed". A condition taken off again doesn't open its line. Prone or grabbed from any source closes a line that waits for just that, only while that monster's turn is up.
- Previous turn pressed while the game is paused and Auto was about to end that turn: it still ends on unpause.
- A line whose damage card was deleted can only be pressed done.

## Open items
- Which tokens Toolbelt's and PF2e's save buttons act on was read in their code, not tried live.
