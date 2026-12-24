---
feature: power-parts
files: [scripts/parts.mjs]
functions: [fight.mjs:openPower, fight.mjs:powerBonus, fight.mjs:powerHit, fight.mjs:speedsFor]
dependsOn: [abilities, moves, strike-damage, turn-loop]
since: 0.75.0
---
Powers made of plain actions: a Pounce is a Stride and a Strike, a Gallop two Strides, a Daredevil Strike a Stride, a Strike and a Step. The module does them as those, for the power's one cost, instead of posting a card.

## Decisions
- **Every sentence must be understood, or the power stays a card (0.75.0, rule F-3).** `partsOf` reads the first sentence as moves and one Strike, and each later sentence as something it knows: a Speed bonus, a charge's bonus to the roll, "remains hidden until after the attack", what a hit adds. Anything else (a changed damage, "at any point during the movement", two Strikes) makes it not sure. A run that drops a rule is worse than a card. `tools/test/parts.json` holds every such power of the core creatures and its reading: 53 of 121 run.
- **Two Strides are one move of twice the Speed (Angel's pick; hers to overrule).** The thinker gives one square. The difference, two move actions and not one, only matters to a creature with two reactions to moves.
- **The Strike is an ordinary attack:** its penalty, reactions, damage and riders are those of any Strike. A Grab planned right after a Pounce's Strike counts that Strike as its last action (Angel's reading: a lion's Pounce and Grab are meant to go together).
- **A move cut short loses only what no longer works.** Between the parts nothing is planned again: if the Strike still reaches, it is made; if not, it is dropped with a note and the action is spent, as the rules have it. What was planned after the power is asked again.
- **Hidden until the attack (Pounce):** it doesn't come out of hiding before the move, and stale hiding isn't swept until the Strike is made. The rest of hiding is the stealth feature's.
- **What a hit adds is a line for the GM** ("knocked Prone", "pushed 10 feet"), once, a critical one only on a critical hit.

## How it works
- `abilityList` gives an ability `parts` when nothing else runs it, the reading is sure and the creature has the Strike and the Speed (`partsFor`). The packet says `runs`, in words.
- The plan names the power once: `to`, `target`, `strike` (which, when there are several), `then` (a second move's square), `height` (a Fly). `checkPlan` calls `expandParts` first, and the answer's `expanded` is what `judgeNow` keeps as the plan. Each part carries `power: { of, k, first, half, … }`; a plan can't set it (`cleanPlan`), and `checkPlanIt` reads the numbers from the creature's own ability.
- The first part pays the cost, meets the requirements and uses the power up (`abilityGate`); `openPower` posts PF2e's own card before it, which spends a frequency, and starts a recharge. The later parts cost nothing.
- `lookAgain` returns `drop` for a later part that no longer works; the record says `dropped`.
- `powerBonus` passes PF2e a modifier for the roll when `movedFeet` says the move went far enough (squares along the way, not the cost of difficult terrain; "from its starting position" is the straight distance).
- The GM's Change may move a power's square or target, or leave the whole power out, never a part of it (`tornPower`).

## Checks
- (ppw-1) {unit} pp-1 to pp-9 and the loop's lp-120 to lp-123 pass.
- (ppw-2) {live} A Lion's Pounce: its card, one Stride, one Strike, 2 actions counted, and the next Strike at its second attack's penalty.
- (ppw-3) {live} A Boar Charge of 20 feet or more shows +2 circumstance "Boar Charge" on the attack card; a shorter one doesn't.
- (ppw-4) {live} A Sudden Charge stopped by a player's Reactive Strike that knocks it out of reach: the Strike is dropped with its note and the action is spent.
- (ppw-5) {live} The power's Strike with Auto off: one press does the whole power.
- (ppw-6) {live} A hidden Lion Pounces: its target is off-guard to the Strike, and the lion is seen after it.

## Traps
- PF2e gives many of these powers a toggle on the sheet ("Gallop", "Boar Charge") that adds the same bonus by a rule element. A circumstance bonus to a roll doesn't stack with the module's, but a Speed toggle left on would count its feet twice: leave the toggles off on a creature Angel runs.
- An order to a band has a `part` of its own ("objective"), so a step's part of a power is called `power`.

## Open items
- A Strike in the middle of a move, two Strikes in one move, and a changed damage are still cards (the second half of this work).
