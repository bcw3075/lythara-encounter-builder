---
feature: standard-powers
files: [scripts/standard.mjs]
functions: [fight.mjs:standardPowers, fight.mjs:swallowedBy, fight.mjs:insideOf, fight.mjs:fullOf, fight.mjs:swallowCheck, fight.mjs:swallowed, fight.mjs:insideAt, fight.mjs:gripGone, fight.mjs:bringInside, fight.mjs:carryInside, fight.mjs:swallowerFell, fight.mjs:insideAny, fight.mjs:outOf, fight.mjs:onSpatOut, fight.mjs:endOfRun, fight.mjs:runTrample, fight.mjs:trampleDamage, turn.mjs:checkRend, turn.mjs:checkTrample, turn.mjs:checkSwallow, turn.mjs:doneBefore, fight.mjs:switchOf, fight.mjs:afterUse, fight.mjs:setAura, fight.mjs:endAuras, fight.mjs:startAuras, fight.mjs:stillUnder, fight.mjs:swallowerGone]
dependsOn: [abilities, areas, moves, strike-damage, turn-loop]
since: 0.76.0
---
Rend, Swallow Whole and Trample, done as the rules say instead of handed to the GM as a card; and auras PF2e keeps behind a switch, turned on by the action that starts them.

## Decisions
- **Only an item that is its one line and the glossary's text is read.** A Rend, a Swallow Whole or a Trample with a sentence of its own ("If the lion Rends after a Dual Pounce...") stays a card for the GM, as before.
- **Rend** is planned only after two Strikes in a row with the named weapon that both hit the same enemy; the plan may hold all three, and the look before the Rend asks again if one of them missed. It is the Strike's damage rolled once more, with no attack roll and no change to the multiple attack penalty, so the party's Shield Block is asked as for a hit.
- **Swallow Whole counts toward the multiple attack penalty and takes it:** PF2e gives the action the attack trait. (The design had said otherwise.) It is an Athletics check against the Reflex DC of a creature held in the jaws. On a success PF2e's own effect goes on, the grip ends, and the token goes into the monster's space.
- **What being swallowed goes on doing is a line for the GM (Angel's pick, 2026-12-24, hers to overrule):** the damage at the end of each of its turns, and how it gets out. The Conditions Manager has no job for that yet.
- **The swallowed token is carried along** when the monster moves, for as long as the effect is on it. The effect taken off means it is out; its token stays where it is, and the GM's line about it closes by itself. An undo of the monster's move, or its going to another floor, brings the token too.
- **A swallowed creature is out of the fight round it:** no other monster perceives it, it is in nobody's way (its own swallower can move), no area catches it, and it sets off no reaction. The swallower is told whom it has inside, and that it can't attack them.
- **A swallower that goes down** says once that someone is inside, and that 3 actions in all cut them free.
- **Trample goes round its friends (Angel's pick, 2026-12-24, hers to overrule),** and round creatures too big for it. It moves up to twice its Speed, tramples each enemy whose space it really enters once, and may not end in an occupied space. One damage roll for all, each with its own basic Reflex save.
- **A run stopped short tramples only those it reached** (a Reactive Strike that drops it, an unseen creature in the way): they were run over before it fell.
- **An aura behind a switch (TF-15; the coordinator's order, 2026-12-24).** An action whose item holds the switch turns it on: Starry Presence, Wings of Flame, Mesmerizing Tale, Conjure Storm and others. It goes off when its own text says it ends, or with the fight. Used again, Conjure Storm ends.
- **A grothlut starts moaning by itself,** at no cost, at its first turn with an enemy it senses: its text names no action. It doesn't stop by itself; the switch is on its sheet.
- **An aura that starts on is never touched** (a medusa's gaze), nor one the GM switched off.
- **Those the aura catches are asked by the Conditions Manager,** as they enter it or start their turn, so the action's own card asks nobody. Mesmerizing Tale's text also has everyone already inside save at once: that one keeps its area too.

## How it works
- **Small fixes (0.76.1).** Swallow Whole marks its beginning (`swallowing`), so a reload in the middle doesn't post its card again; a line says where to look. A monster's token deleted with someone inside is said once (`swallowerGone`). A Trample can't end in anybody's space, friends and those too big to run over included (a friend in its space from the start rides it and doesn't count); the line to move it goes when all it stopped on are dead (`stillUnder`; not when a hero is only marked dead with no change in HP: Done, then). The saves of a Trample gone on with after a stop are of those it really reached.
- `standard.mjs` is pure: `rendOf`, `swallowOf`, `trampleOf` read the item's own line; `rendUnmet` says why a Rend can't be made; `auraSwitch` finds the switch (a `RollOption` with `toggleable` whose option an `Aura` rule on the same item asks for) and `auraOver` when it ends.
- `standardPowers` marks the abilities (`rend`, `swallow`, `trample`, `aura`); turn.mjs checks a step (`checkRend`, `checkSwallow`, `checkTrample`), and `doneBefore` reads what was done just before.
- `runTrample` runs its move as a Stride, writes who was trampled, then hands them to `runArea`.
- `turns.swallowed.<monster>.<creature>`: `{ round, rupture, full, fell }`, closed by `onSpatOut` when the effect comes off, and by another monster swallowing the same creature. `swallowedBy` asks for the effect as well as the record. `bringInside` runs from the `moveToken` hook, where a token's x and y are still the old ones, so it reads `landed()`.
- The fight record's `auras.<token>.<item>`: `{ domain, option, ends, round, armed }`. `afterUse` runs after a power's card and sets both its wait and its aura; `endAuras` runs at every change of turn and when the fight, or that creature's part in it, is over.

## Checks
- (std-a) {unit} std-1 and on, tr-1 to tr-10, ab-aura-1; the loop's lp-171 to lp-186.
- (std-b) {live} A creature with Rend hits twice and Rends: one damage roll, no attack roll, HP down once.
- (std-c) {live,player} Swallow Whole on a held character: the check, the effect, the token inside, the line for the GM; the monster (Large and bigger) Strides any way it likes, with no new plan asked for because of it, and the token comes along, an undo too; another monster leaves the swallowed one alone; the effect comes off.
- (std-d) {live,player} Trample through two characters: one damage roll, a Save row for each, HP by degree. Does Toolbelt give several rows for one card?
- (std-e) {live} Case au-F1: a grothlut's first turn with an enemy in sight: "moaning" is on, the saves are asked; gone with the fight.
- (std-f) {live} Starry Presence: on with the action, off as its next turn starts.

## Traps
- PF2e's Veil of Sand (Mummy Pharaoh) has a switch named "veil-of-earth" for an aura that asks for "veil-of-sand" (PF2e's data as of 2026-12-24): the switch does nothing, so it stays a card.
- "Until the start of its next turn" in such a text is often the condition's end, not the aura's: only "lasts until" counts.

## Open items
- An attack spell at a creature that is swallowed isn't refused.
- An aura kept up by Sustaining it (Mesmerizing Tale, Verdant Aria) ends at the end of the next turn: the module doesn't Sustain a power that isn't a spell. Mesmerizing Tale's growth isn't followed.
- Sentences on a power's own line (about a third of the Swallow Wholes and Rends of high level) still go to the GM.
