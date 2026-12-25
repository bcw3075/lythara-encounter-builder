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

- **A power left on its card still raises the attack penalty by the Strikes in it (0.75.0 live test: a fist after a Flurry of Blows card was rolled at no penalty).** `strikesMade` reads "counts as two attacks", else the Strikes the text names; an open number ("up to", "against each") is at least 2, where the penalty stops growing. The GM who rolls fewer has a monster a little too careful for the rest of that turn; read the other way it hit too often on every use. Walked over the core books' 453 different texts with a Strike in them (2026-12-24).
- **A Stride inside a power is no Stride for Haste (Player Core: its extra action is for a Strike or a Stride alone).**

## How it works
- **A Grapple, Trip, Shove, Disarm or Reposition the power attempts counts toward the penalty too (0.76.1),** unless it hangs on something ("if it hits", "on a hit") or the text says it doesn't count. Read against 12,680 monster abilities of PF2e: 34 changed, each read and right.
- `abilityList` gives an ability `parts` when nothing else runs it, the reading is sure and the creature has the Strike and the Speed (`partsFor`). The packet says `runs`, in words.
- The plan names the power once: `to`, `target`, `strike` (which, when there are several), `then` (a second move's square), `height` (a Fly). `checkPlan` calls `expandParts` first, and the answer's `expanded` is what `judgeNow` keeps as the plan. Each part carries `power: { of, k, first, half, … }`; a plan can't set it (`cleanPlan`), and `checkPlanIt` reads the numbers from the creature's own ability.
- The first part pays the cost, meets the requirements and uses the power up (`abilityGate`); `openPower` posts PF2e's own card before it, which spends a frequency, and starts a recharge. The later parts cost nothing.
- `lookAgain` returns `drop` for a later part that no longer works; the record says `dropped`.
- `powerBonus` passes PF2e a modifier for the roll when `movedFeet` says the move went far enough (squares along the way, not the cost of difficult terrain; "from its starting position" is the straight distance).
- The GM's Change may move a power's square or target, or leave the whole power out, never a part of it (`tornPower`).

## Checks
- (ppw-1) {unit} pp-1 to pp-14 and the loop's lp-120 to lp-123 pass.
- (ppw-2) {live} A Lion's Pounce: its card, one Stride, one Strike, its 1 action counted, and the next Strike at its second attack's penalty.
- (ppw-3) {live} A Boar Charge of 20 feet or more shows +2 circumstance "Boar Charge" on the attack card; a shorter one doesn't.
- (ppw-4) {live} A Sudden Charge stopped by a player's Reactive Strike that knocks it out of reach: the Strike is dropped with its note and the action is spent.
- (ppw-5) {live} The power's Strike with Auto off: one press does the whole power.
- (ppw-6) {live} A hidden Lion Pounces: its target is off-guard to the Strike, and the lion is seen after it.
- (ppw-7) {live} A Strike after a Flurry of Blows (or a dragon's Draconic Frenzy) left on its card is rolled with the penalty those Strikes raised.

## Traps
- PF2e gives many of these powers a toggle on the sheet ("Gallop", "Boar Charge") that adds the same bonus by a rule element. With it on, the creature's Speed and attacks hold the bonus already, so `lessToggled` leaves the module's out (pp-10).
- An order to a band has a `part` of its own ("objective"), so a step's part of a power is called `power`.

## Open items
- The instructions never explain a power's `saves` line (the module rolls or asks the save and applies it), nor whether a move's 20 feet is distance travelled; a cold reader of the packets (0.75.0, pt-L1) trusted the packet and planned right, but had to guess. For the second half's prompt.
- A Strike in the middle of a move, two Strikes in one move, and a changed damage are still cards (the second half of this work).
- Clicking Scurry's "or Climbs" isn't offered: the power runs as its Stride.
- A Pounce begun in the air, or at a creature already adjacent, needs a square to go to and can be refused.
- A power stopped between its card and its first move, whose plan is then changed by the GM: its use is spent and the new plan may ask for it again.
