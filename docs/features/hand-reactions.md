---
feature: hand-reactions
files: [scripts/hand.mjs, scripts/ui/hand.mjs]
functions: [fight.mjs:handStuck, fight.mjs:handItself, fight.mjs:handLetGo, fight.mjs:onHandCard, fight.mjs:onHandSaves, fight.mjs:handStale, fight.mjs:handUsed, fight.mjs:handCut, fight.mjs:handOpen, fight.mjs:handClose, fight.mjs:handFacts, fight.mjs:answersOf, fight.mjs:handAttack, fight.mjs:handTargets, fight.mjs:nothingLeft, fight.mjs:handDamage, fight.mjs:handApply, fight.mjs:handPast, fight.mjs:handCast, fight.mjs:handReload, fight.mjs:handTaken, fight.mjs:markHand, fight.mjs:handRelease, fight.mjs:handCard, fight.mjs:spellHit, fight.mjs:handHeld, fight.mjs:dropHow]
dependsOn: [reactions, strike-damage, turn-loop]
since: 0.77.0
---
The party's reactions when the GM plays a monster by hand: asked from the monster's own chat cards, with the same questions as on a turn the module runs.

## Decisions
- **A save rerolled to no damage is no damage (0.87.8).** When the only creature caught rerolled to a critical success before Apply, the list read again was empty and the old share was used. Applying keeps the zero now, says so, and gives back the reactions used for that creature (`nothingLeft`): they had nothing to answer, and nothing is cast for them before Apply. Only a save counts: a second casting of the same attack spell that misses before the first is applied takes nothing off it. (lp-878b, lp-878d, lp-878e)
- **"Don't wait" leaves out the monsters too (0.79.0, the second review):** when the damage doesn't go on by itself, every creature the card is for is the GM's to apply, so a page that wakes up can't put it on a second time.
- **Why (Rhea, 2026-12-05, in play):** "why was the champions resistance not asked to be applyed". Until 0.77.0 only the steps the module carries out itself asked anybody.
- **Asked once the roll is on the table, and only about a hit (Angel's pick, 2026-12-25, hers to overrule).** PF2e rolls at the GM's click, so there is no moment before it; a miss leaves nothing to answer. A reaction that raises AC is then read against the roll, as Shield Block's kin are on a Runner's turn. The player's question says the attack hits, never whether the bonus is enough.
- **The damage card waits, then one button applies it (Angel's pick).** PF2e can't be told of a refusal's resistance from outside, so the module applies the damage as it does for a monster it runs: "Apply to <name>". "Use the card's buttons" gives the card back, does the rest of the reaction (the monster's condition) and says what to take off.
- **After Apply the card's own buttons stay held when the damage had one target** (they would put it on a second time), with "Use the card's buttons" to free them. On an area's card they are needed for the others, so Toolbelt's row of whoever has the damage is dimmed instead.
- **"Don't wait"** is always there, and a runner that is offline frees the card with a line: a question never holds the GM's table up for good.
- **Repent or refuse is the GM's** for a blow she plays, also when Angel is ticked for that monster. A mindless one refuses, by the rule.
- **On by default,** with a world setting to switch it off.
- **Not asked:** moves by hand, anything before a save is rolled, areas (but for their damage), a rerolled attack, and the reactions where the turn must stop for the GM's ruling.

## How it works
- **A held card the runner's page never looked at (0.79.0).** A spell's damage is held as it is posted, and only the runner let it go. With that page online but frozen no question was opened, so there was no strip and the damage never came until the page was loaded again. A GM's page that sees such a card for 10 seconds with no question and no save still to come (`handStuck`, ui/hand.mjs `heldLong`) shows a strip that says so, with "Don't wait" (`handLetGo`): it writes what the runner writes when nobody could react. When the Conditions Manager is off, or the frozen page is itself the active GM, nothing would put the damage on by itself: every creature is then left to the GM, and the strip says to use the card's own buttons. A runner that wakes up later asks nothing about a card already let go.
- `onHandCard` hears every chat card on the runner's page. Only a GM's card, for a creature of the other side in a started fight, and never while the module runs a step of that creature (it asks for itself). `handMoment` (hand.mjs) says which kind it is.
- Each question is a request with `reaction.hand` ("attack", "damage", "cast") and one step that names the attack, so `askReactions`, `hitGate`, `harmGate`, `harmFor` and `afterHarm` read it as they read a Reactive Strike. `openReactions`, the score card's count and the thinker leave it out.
- One monster's cards go one after another (`handLines`); damage rolled while its hit is still asked about gets its record at once, so its card waits.
- `attackBefore` ties damage to the newest hit with the same item on the same creature this turn: the block pressed at the hit is in the damage, once.
- A new attack roll, hit or miss, ends an older question about the same weapon on the same creature whose damage never came (`handStale`), so a dodged attack never holds the next one's damage; what had been used is named.
- Toolbelt rolls an area's basic saves on the damage card itself, so its damage is asked about when the last of the party's saves is in (`handTargets` gives share null until then, `onHandSaves` comes back), and `handApply` reads the save again.
- A critical that a reaction made an ordinary hit: critical damage rolled already is held and the ordinary damage takes the answers. The attack's card is marked with the new degree (`flags.<module>.degree`, 0.87.2), which the Conditions Manager reads before the card's own outcome: a spell's damage is then rolled as an ordinary hit's. One rolled as a critical all the same counts for half. A countered spell's attack asks nothing and its damage is held, until it is cast again.
- A question cut short (an error, the turn moving on, a reload) frees its card and names what was used (`handCut`).
- Targets of a damage card: PF2e's target, else Toolbelt's rows with each one's basic save, else whom the roller targets. A creature with no reaction to it isn't applied by the strip: "Apply to" names those that are, and the card's own buttons are there for the others afterwards.
- `handApply` marks each creature done before its damage lands, so a second press or a reload never applies it twice.
- The Conditions Manager puts a spell's damage on by itself, for a spell the GM casts from a monster's sheet too. So `markHand` marks such a damage card as it is made (this module's flag `hand` on it: `{ hold: true }`), the Conditions Manager (0.14.10 or newer) waits, and `handRelease` lets it go once the questions are over: `{ hold: false, mine: [token ids] }`, the creatures this module applies or left to the GM. Nobody who could react: let go at once. With an older Conditions Manager a spell's damage isn't asked about at all (`handTaken`): it is on already. `handHeld` picks a held card up again after a reload of the runner's page.
- An area whose creatures aren't on the card yet is waited for: the Conditions Manager reads the placed area and gives them their save rows while it holds.
- A spell attack's damage counts by that attack's own result (`spellHit`): doubled by a critical hit when it was rolled as ordinary.
- The strip (`ui/hand.mjs`) is drawn from the record on every render, on GM pages only, and `redrawHand` follows the fight's updates.

## Checks
- (hr-1) {unit} hd-1 to hd-8 and the loop's hp-1 to hp-41 pass.
- (hr-2) {live,player} The GM rolls a monster's Strike from its sheet at a champion's ally and then its damage: the champion's player is asked, the card says whom it waits for and its buttons are grey; refused: "Apply to" puts on the damage less the resistance and the monster is enfeebled 2; repented: no damage and nothing to press.
- (hr-3) {live,player} Shield Block at the hit, by a player: the damage that follows is applied with the block, and the shield takes its part.
- (hr-4) {live,player} A reaction that raises AC turns a hit into a miss: said to everyone, and damage rolled all the same is held with a way out.
- (hr-5) {live,player} Counterspell against a spell the GM casts from a sheet: asked, rolled, "Countered" on the card; the monster's slot is spent once.
- (hr-6) {live} "Don't wait", "Use the card's buttons", and the setting off: the card's own buttons work, and nothing is applied twice.
- (hr-7) {live} The runner's page reloads in the middle of a question: the card is free and says what was used.
- (hr-9) {live,player} An area's damage with a basic save, saves rolled on its card: asked once, after the last save, and applied by that save; the row is dimmed.
- (hr-10) {live,player} With the Conditions Manager on, a monster's area spell and its spell attack, cast by the GM: no damage lands before the questions are answered; then the creatures nobody reacted for get theirs from the Conditions Manager and the others from Apply, each once; with nobody who could react, the damage lands as ever.
- (hr-8) {live} A monster the module runs still asks once for each of its steps.
- (hr-11) {unit} The strip and its 10 seconds, what the button writes, and a runner that wakes up later (hp-39, hp-40, hd-11).
- (hr-12) {live} With the runner's page stopped (a breakpoint, or a long busy loop by script) and still shown as online, a GM casts a monster's damaging spell from its sheet: about 10 seconds later the card has "Don't wait"; pressed, the damage lands once, and nothing more when the page wakes up. With the runner awake the strip never shows in ordinary play, also while an area's saves are out.

## Traps
- The Conditions Manager answers the same cards (spell damage, champion reactions, counteract): look there before acting on a new kind of card. It hid from every local test, because they stand in for one module only.
- The request is running without being in `running`: `handLive` tells `handReload` which questions this page still has open.
- PF2e's damage buttons are greyed by a class on the message (`leb-hand-lock`); Toolbelt 3's rows are copies of PF2e's `.damage-application`, one per target, so one class greys both. Its small buttons (roll the saves, set the targets) must stay free: the question waits for those saves.

## Open items
- Two GMs, one pressing Apply and the other "Use the card's buttons" in the same moment: the damage goes on (Fable's find 12, left).
- A player's page never shows the strip; the question's own window is all they see.
