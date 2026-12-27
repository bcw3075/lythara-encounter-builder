---
feature: saves-by-degree
files: []
functions: [turn.mjs:saveParts, turn.mjs:saveShare, turn.mjs:rollsDamage, turn.mjs:conditionRisks, turn.mjs:saveName, turn.mjs:eachSaves, fight.mjs:localized, fight.mjs:readsOf, fight.mjs:condsOf, fight.mjs:strikeSettled, fight.mjs:venomAsked, fight.mjs:looseHits, fight.mjs:settles, fight.mjs:settleSaves, fight.mjs:itemOfStep, fight.mjs:rerolled, fight.mjs:answered, fight.mjs:holdsNow, fight.mjs:maybeHeld, fight.mjs:heldBy, fight.mjs:hitsLeft, fight.mjs:aurasAsked, fight.mjs:onRiderSave, fight.mjs:ridersMissed]
dependsOn: [turn-loop, abilities, areas, spells, hand-overs]
since: 0.73.0
---
A monster's power, area or hit that asks a save runs to its end: the save rolled or asked, the damage by its result, the conditions put on by Angel's Conditions Manager, and only what neither module could do left to the GM.

## Decisions
- **A swarm's "each enemy in the swarm's space" runs since 0.78.0** as an area of its own ([areas](areas.md)); only what the rolled result says is left as a line ([hand-overs](hand-overs.md)).
- **Why (Rhea, 2026-12-23):** the worst faults at the table were "conditions not applying correctly" and "powers not hitting right". Before this, a power aimed at one creature (Worry, a gaze) was only a card in chat, and so was any area whose save wasn't basic (a boggard's Terrifying Croak).
- **Who does what:** the Runner chooses, asks the save and deals the damage; the Conditions Manager does the conditions, their time and their Undo, for every creature. Its `api.saveReads` says beforehand what it would do, `api.saveSettled` afterwards what it did.
- **Nothing is handed over that can't be read back.** An answer that doesn't come is a line for the GM with each one's result, never silence.
- **A power the module can't read stays a card:** two checks, several creatures by choice, a requirement other than holding the target, a disease's stages, a power that makes its user Strike or move, a target its text picks by what already holds of it ("a creature dazzled by its aura"), no range said. A wrong run is worse than a card.
- **Worry and Constrict are refused at a creature the monster doesn't hold**, going by the grips the module knows (not one the creature broke, when somebody else holds it now: `holdsNow`); right after a Grab in the same plan they are taken, and looked at again before they are used (`needsHold`): the Grab failed, so nothing is posted and the monster is asked again with the action unspent. One put on by hand from a sheet isn't known, so the power is refused: the safe side.
- **A result's share of the damage comes from its own words** ("takes half damage"), and only when they make sense: never more for a better save, one roll, none of it persistent. Otherwise the damage is the GM's, as a line that holds the turn (a dragon's breath whose save isn't marked basic in PF2e's data).
- **An area whose save comes later asks none as it is cast** (Acid Storm: "a creature that begins its turn in the area"). It is placed, and one line says the area stays; nothing asks the GM to roll at the cast. Before 0.73.0 seven such spells dealt their damage at the cast, against their text.
- **Poison is asked when the blow is settled, not when the attack is rolled:** a hit that a reaction turned into a miss, or that dealt no damage, poisons nobody. Other riders go by their own words: "damaged by" needs damage, "hits" or "hit by" doesn't.
- **A power owes its user's own flat checks** (Player Core pg. 443 and 445: grabbed for manipulate, deafened for auditory). Failed: the action is spent and nothing is posted, so its use isn't counted; the card says so.

- **A monster's aura** (0.74.0): its saves are the Conditions Manager's to ask (its aura-saves.md). After a move of its own the turn waits for the players it came over, as long as for a reaction plus 2 seconds (with no countdown: two minutes at most, or Hold), then goes on and names who hasn't rolled (`aurasAsked`).

## How it works
- **Reading:** `savePower` (area.mjs) for a power at one creature, `abilityArea` for one with an area, `savesLater` and `unconditional` (wording.mjs) for when the save is asked and what the text gives whatever the result. `saveParts` turns the Conditions Manager's read into the step's `shares` and `cm`.
- **Running:** `runSpell` and `runArea` run abilities too. The cast card is stamped `handOver: "powerSaves"` (or `"spellSaves"`). After the saves and the damage comes the stage "settle": `settleSaves` waits up to 6 seconds (1.5 more for each further creature, 20 at most) for each creature's answer, all at once, and writes the lines left over in one save. A line marked `h` (no answer, damage left to the GM) makes Auto wait, as any step left to the GM does. When the damage itself is left to the GM, what the Conditions Manager leaves is said in that one line too, and a creature the result calls unaffected is not on it (Phantom Pain, TF-14). The card is also stamped `handBase` when the Runner deals the results' shares of the damage, so the Conditions Manager doesn't say them again.
- **What the text gives whatever the result** (`unconditional`): never a list to roll on or choose from (`noLists`; the line says to see the card), not to a creature its result calls unaffected (`unaffected`).
- **Without the Conditions Manager, or with one older than 0.14.7:** the saves are still rolled and the damage dealt; each result is one line ("apply each one's result"). A spell's save at one creature is still handed to an older one, as in 0.72.0: `handedLeft` reads from the card what it leaves.
- **A Strike:** the attack's card is stamped `"strikeHit"`; `strikeSettled` calls `api.strikeHit` with the final degree and whether anything was dealt (null when the damage is left to the GM). The turn taken over, or moved on, between the hit and its damage: `looseHits` still asks; the fight ended there: `hitsLeft`. Neither module's answer is waited for without an end (`answered`). An older manager gets "poison" at the roll, as before.
- **What a rider's save leaves the GM** ("becomes Wounded 1", a hyaenodon's bite): that save is rolled on its own card, often minutes after the Strike, so `strikeSettled` can't know it. `onRiderSave` hears the card once the Conditions Manager has written on it (`ridersMissed` looks after a reload), asks `api.riderLeft` and adds one line to the Strike's step. Rolled again, the line says the new result, or closes when nothing is left; it lives a round from when it came (`rd`, `tu`), not from the Strike (found live, 2026-12-24: it was said on the save's card only).
- **A Strike that deals no damage** (a camel's Spit): PF2e posts no damage card, and waiting for one stopped the turn after 20 seconds. `dealsDamage` false: the step is recorded `harmless`, its riders and venom are settled all the same (a guardian naga's Spit is all venom), and the turn goes on. The reactions that could turn the hit into a miss are still asked.
- **A save rolled again** (a hero point) after the damage: the Conditions Manager changes its own part; `rerolled` leaves one line for the damage, put right at each further roll and closed when it is back at the result the damage was dealt for; the History and the card's note say the new result. A roll again while the reactions to the first one are asked counts for the damage itself.
- **The packet:** `you.risks` (`conditionRisks`), in words, only for conditions whose cost isn't already in a number.
- **Auto's end of turn waits for a venom's first save (0.76.0, TF-17):** `venomAsked` in `endAfter`, when the creature whose turn comes next was poisoned this turn and hasn't rolled (its open `afflictCard` of kind "exposed"). The Conditions Manager counts a turn only for a venom that was there as the turn began, so ending first made the next save a round late. As long as for a reaction plus 2 seconds; with no countdown, two minutes at most. Nobody else's venom is waited for.

## Checks
- (sbd-u) {unit} `unit.mjs` sd-1 to sd-40, `loop.mjs` lp-280 to lp-320, lp-330 to lp-332, `owed.mjs` ow-60 and ow-61.
- (sbd-1) {live} A boggard's Terrifying Croak at a party of two: a row each, a player rolls their own, Frightened 1 on a failure, immune for a minute on a critical success, no line for the GM.
- (sbd-2) {live} Invoke Haunter of the Dark: damage by result from the Runner, Stupefied from the Conditions Manager; note how long the answer took.
- (sbd-3) {live} Flame Breath: basic damage; the persistent fire on a failure and a critical failure, not doubled, none on a success; locked for 1d4 rounds.
- (sbd-4) {live} Dire Wolf: Jaws, Grab, Worry at the creature held; Worry with no hold is refused.
- (sbd-5) {live} Venom: a hit, a hit turned into a miss by a reaction, a hit a shield block took whole; a weapon with a save rider.
- (sbd-6) {live} The Conditions Manager off; at 0.14.6; Toolbelt's rows off; automatic damage off.
- (sbd-7) {live} A hero point before and after the damage; a player offline; a GM-hidden creature in the area; the runner's page reloaded at the save and at "settle".
- (sbd-9) {live} A rider whose failure the Conditions Manager leaves to the GM (a hyaenodon's bite): one line when the save is rolled, closed by a hero point that makes it a success. A camel's Spit: the turn doesn't wait for damage.
- (sbd-8) {live} A grabbed monster's manipulate power and a deafened one's auditory power, passed and failed.

## Traps
- PF2e's `applyDamage` writes nothing when the damage is 0, so no `damageTaken` comes: `strikeSettled` reads that as nothing dealt.
- A power's text can hold `@Localize`: read it through `localized`, or its save isn't seen.
- Every new field on a step must be copied where steps are rebuilt from a plan; `reads` is a function and never goes into a flag.

## Open items
- A rider's line the GM has already ticked, then a hero point makes that save a success: nothing says to take the condition off again.
- A hold the creature broke, then a grabbed or restrained of another source: believed only when the monster's own grip wasn't the Conditions Manager's (the manager off, or it couldn't make one); a grip it made is over once it is gone (`holdsNow`, lp-313).
- A reaction that changes a save's result while the player also rolls it again: two lines for the GM, one naming the first roll.
- "... forces each creature to attempt a save or become frightened 2" (Frightful Chorus) and "unless they succeed a save" (Unveil Secret) aren't read by the Conditions Manager: each result is a line for the GM.
- Auras with a save (Stench) and powers at death: the next release (0.74.0 with Conditions Manager 0.14.8).
