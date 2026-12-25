---
feature: hand-reactions
files: [scripts/hand.mjs, scripts/ui/hand.mjs]
functions: [fight.mjs:onHandCard, fight.mjs:handOpen, fight.mjs:handClose, fight.mjs:handFacts, fight.mjs:answersOf, fight.mjs:handAttack, fight.mjs:handTargets, fight.mjs:handDamage, fight.mjs:handApply, fight.mjs:handPast, fight.mjs:handCast, fight.mjs:handReload, fight.mjs:dropHow]
dependsOn: [reactions, strike-damage, turn-loop]
since: 0.77.0
---
The party's reactions when the GM plays a monster by hand: asked from the monster's own chat cards, with the same questions as on a turn the module runs.

## Decisions
- **Why (Rhea, 2026-12-05, in play):** "why was the champions resistance not asked to be applyed". Until 0.77.0 only the steps the module carries out itself asked anybody.
- **Asked once the roll is on the table, and only about a hit (Angel's pick, 2026-12-25, hers to overrule).** PF2e rolls at the GM's click, so there is no moment before it; a miss leaves nothing to answer. A reaction that raises AC is then read against the roll, as Shield Block's kin are on a Runner's turn. The player's question says the attack hits, never whether the bonus is enough.
- **The damage card waits, then one button applies it (Angel's pick).** PF2e can't be told of a refusal's resistance from outside, so the module applies the damage as it does for a monster it runs: "Apply to <name>". "Use the card's buttons" gives the card back, does the rest of the reaction (the monster's condition) and says what to take off.
- **"Don't wait"** is always there, and a runner that is offline frees the card with a line: a question never holds the GM's table up for good.
- **Repent or refuse is the GM's** for a blow she plays, also when Angel is ticked for that monster. A mindless one refuses, by the rule.
- **On by default,** with a world setting to switch it off.
- **Not asked:** moves by hand, anything before a save is rolled, areas (but for their damage), a rerolled attack, and the reactions where the turn must stop for the GM's ruling.

## How it works
- `onHandCard` hears every chat card on the runner's page. Only a GM's card, for a creature of the other side in a started fight, and never while the module runs a step of that creature (it asks for itself). `handMoment` (hand.mjs) says which kind it is.
- Each question is a request with `reaction.hand` ("attack", "damage", "cast") and one step that names the attack, so `askReactions`, `hitGate`, `harmGate`, `harmFor` and `afterHarm` read it as they read a Reactive Strike. `openReactions`, the score card's count and the thinker leave it out.
- One monster's cards go one after another (`handLines`); damage rolled while its hit is still asked about gets its record at once, so its card waits.
- `attackBefore` ties damage to the newest hit with the same item on the same creature this turn: the block pressed at the hit is in the damage, once.
- Targets of a damage card: PF2e's target, else Toolbelt's rows with each one's basic save, else whom the roller targets. A creature with no reaction to it isn't applied by the strip: "Apply to" names those that are, and the card's own buttons are there for the others afterwards.
- `handApply` marks each creature done before its damage lands, so a second press or a reload never applies it twice.
- The strip (`ui/hand.mjs`) is drawn from the record on every render, on GM pages only, and `redrawHand` follows the fight's updates.

## Checks
- (hr-1) {unit} hd-1 to hd-8 and the loop's hp-1 to hp-20 pass.
- (hr-2) {live,player} The GM rolls a monster's Strike from its sheet at a champion's ally and then its damage: the champion's player is asked, the card says whom it waits for and its buttons are grey; refused: "Apply to" puts on the damage less the resistance and the monster is enfeebled 2; repented: no damage and nothing to press.
- (hr-3) {live,player} Shield Block at the hit, by a player: the damage that follows is applied with the block, and the shield takes its part.
- (hr-4) {live,player} A reaction that raises AC turns a hit into a miss: said to everyone, and damage rolled all the same is held with a way out.
- (hr-5) {live,player} Counterspell against a spell the GM casts from a sheet: asked, rolled, "Countered" on the card; the monster's slot is spent once.
- (hr-6) {live} "Don't wait", "Use the card's buttons", and the setting off: the card's own buttons work, and nothing is applied twice.
- (hr-7) {live} The runner's page reloads in the middle of a question: the card is free and says what was used.
- (hr-8) {live} A monster the module runs still asks once for each of its steps.

## Traps
- The request is running without being in `running`: `handLive` tells `handReload` which questions this page still has open.
- PF2e's damage buttons are greyed by a class on the message (`leb-hand-lock`); Toolbelt draws its own row on the same card.

## Open items
- A player's page never shows the strip; the question's own window is all they see.
