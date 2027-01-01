---
feature: own-reactions
files: [scripts/trigger.mjs]
functions: [fight.mjs:hookAfterTrip, fight.mjs:oneMoreAttack, fight.mjs:ableReactor, fight.mjs:reactorSees, fight.mjs:ownReactions, fight.mjs:tookRequest, fight.mjs:dodgeAttack, fight.mjs:dodgeOne, fight.mjs:beforeFallen, fight.mjs:reactionReady, fight.mjs:onStayedUp, fight.mjs:onKeptUp, fight.mjs:offerSteps, fight.mjs:lapse, fight.mjs:scuttleTo, fight.mjs:attackSeen, fight.mjs:onHurt, fight.mjs:offerOwn, fight.mjs:strikesNamed, fight.mjs:offerSave, fight.mjs:offerBuck, fight.mjs:runOwnSave, fight.mjs:othersDamage]
dependsOn: [reactions, strike-damage, turn-loop]
since: 0.75.0
---
A monster's own reactions with no choice in them, taken by the module: AC against an attack (Nimble Dodge and its kin) and staying up at 1 HP (Ferocity). Goblin Scuttle is offered. Since 0.76.0 also reactions with a Strike, a save or a move.

## Decisions
- **A Strike after its own Trip (0.87.9; the Ogre Boss's Sweeping Hook, the only core creature with one).** Its trigger is its own success, which no other reaction here has, so the card left it to the GM and the thinker never counted on it. Now a Trip that succeeds sets it off: on Auto the turn's action steps aside, as for a cast reaction, the Strike is made, and the turn goes on; otherwise it waits on the card. Only with the weapon in hand, the reaction unspent and the foe seen and still up. It comes once the Trip is whole: a critical one's 1d6 lands first (until the third test build it landed after the Strike, and a hero the Strike had dropped took it while dying and died; seen in a whole fight, 2027-01-01).
- **On its own turn such a Strike is one more attack (0.87.9):** it takes the penalty of the attacks before it (`ownTurnAttacks`, as since 0.59.0), and `runReaction` counts it on the turn, so what follows takes the penalty too (the look before each step renews a planned Strike's number). On the GM's card it keeps the number of the moment it was set off, when the rules have it happen. Which weapon made the Trip isn't on record: a creature with the hook in hand is taken to have used it.
- **A monster Angel runs takes them by itself, Auto ticked or not (0.75.0; Angel's pick, hers to overrule).** As its Shield Block since 0.65.0: the attack or the damage is happening now, so there is no moment to ask. A monster not ticked for Angel is never touched: its reactions stay in the GM's list with their triggers.
- **It dodges the first attack of its kind each round and never looks at the roll.** The trigger is being targeted. Waiting for a roll that the dodge would turn is a bonus the rules don't give. (Retract Body's own trigger is being hit.)
- **Only what is read whole.** `readReaction` gives `sure` when it knows the trigger and every part of the effect, with no Requirements ("aware of the attack" is read as seeing the attacker) and no Frequency. 32 texts of the core creatures (23 before 0.76.0); `tools/test/triggers.json` holds each with its reading. What comes after the attack ("After the attack resolves, the crab can Stride") is a line for the GM.
- **PF2e's card keeps its own result.** The line under it is what the table goes by, and it never says the AC to the players; the GM's card does.
- **Ferocity changes the damage's own write, so nobody reads 0 HP:** no Dead mark, no "fell" line, no Strike as it falls. Not for a death effect, a disintegrated creature or massive damage (twice its Hit Points), nor when the GM types 0.
- **The Conditions Manager keeps every other monster with Ferocity up (found live, 2026-12-24).** It has done so since its 0.14.4 (its dying feature, with the GM's Undo and "Let it die"), for monsters the GM plays too, and that stands: "never touched" is only what this module does. For a monster Angel runs this module acts first, so there is no second Wounded; once its reaction is spent the Conditions Manager must let it fall, so it asks `reactionReady(actor)` of the `fight` api (true, false, or null: not counted here).
- **When the Conditions Manager did it for a monster Angel runs** (the GM typed 0, or the runner was away as the blow fell), its card spends the reaction here too (`onKeptUp`), and undoing that card gives it back. The power's name sits at `dyingCard.words.monster`, not `dyingCard.monster` (`card()` in its `dying.mjs`); a character's Orc Ferocity card has none, which tells the two apart. So a typed 0 is final only without the Conditions Manager; there, "Let it die" on its card is.
- **An offer waiting on the GM's card keeps neither the dodge nor Ferocity away:** the reaction isn't spent until it is used, so it goes on this, and the offer lapses (`lapse`). Two attacks arriving together get one dodge.
- **Only those who see it read of it.** The dodge, Ferocity and a reload are things it is seen doing: a player who can't see the creature doesn't get the line (`sayToAll` with `shows`), but for the dodge the attacker does, from "An unseen creature": they must know their hit is a miss.
- **Goblin Scuttle is an offer,** because where to Step is a choice: to a goblin with an enemy it perceives within 10 feet, so a pack crossing a room makes none.
- **A Step sets it off no more than any reaction to moves (0.83.2, an outside reader's find; AoN Actions 2304).** A Step is the plan's own word for a monster's move, one square dragged on its own turn, and one square outside its turn (a reaction's Step, so one Scuttle doesn't set off the next). A Stride of any length still does (lp-538).
- **None of them while it is delaying (0.84.1):** `docs/features/interact-delay.md` has the rule and why.
- **It takes the Step itself when one is worth it (0.76.0; Angel's pick):** a square that brings an enemy into its reach, or better, flanks one with a friend. With Auto ticked it goes by itself then. A Step that stops being worth it before Auto gets to it spends nothing and waits for the GM. When no Step gains anything, Do it spends the reaction and the GM moves the token, as before.
- **A Strike or a save on somebody else's attack is offered like a Reactive Strike (0.76.0; Angel's pick, hers to overrule):** by itself with Auto ticked, Do it or Skip without. Avenging Bite answers any attack on a friend, a miss too, with the Strike its text names; Quick Capture a hit; Slip Up and Mass Wriggle the damage of a melee blow.
- **A save's card says what follows.** Do it posts the creature's own card aimed at the attacker; the result is that card's and the Conditions Manager's: the card is handed to it (`handOver: "powerSaves"`), because it leaves every other card of the runner's page alone (found live, 2026-12-25: nobody fell Prone).
- **Buck is always "Not certain":** the text leaves a trusted rider alone, and only the GM knows who is unwelcome. Only for an enemy of the mount.
- **A move away (Slink, Skitter Away, Slip, Flinch Back) is offered in its own words** and the GM moves the token: where to is a choice. Only when an enemy comes beside it.
- **The name of what kept it up is read from the monster (0.77.0, TF-27; the self-playing tester).** The second time, the card for everybody said "refuses to fall (undefined)": the name was stored already, so Foundry sent only the new time.

## How it works
- **Whose damage was that (0.76.1, `othersDamage`)?** When only somebody else has rolled damage since a hit, what lands isn't that hit's: it stays waiting for its own. With no damage rolled in chat at all (typed in by hand) it still counts as the hit's.
- `onActionCard` hands every attack roll to `dodgeAttack`: the target's token must be ticked, in the fight and able to react (`ableReactor`, shared with Reactive Strike). The bonus adds only what it beats of the circumstance bonuses already in the AC and of cover (`acAdds`), a status bonus adds whole; `dodged` compares and keeps a step PF2e gave the attack for other reasons.
- An attack rolled again (a hero point) is the same attack: `dodges` remembers the last dodge by attacker, and the raised AC holds for it. It is the same attack only when the weapon is the same and the dodged attack's card is gone (PF2e takes the first card away on a reroll): a later attack rolled again gets no dodge. The taken reaction keeps that card's id, for a page that reloaded between the two.
- With the runner away nothing keeps a creature up: nobody would spend the reaction or raise Wounded. If Foundry refuses the runner's record, Wounded and the line still follow.
- `attackSeen` reads each attack roll's card and keeps the last hit on each creature (`lastHits`): PF2e's damage names no attacker, so `onHurt` (`updateActor` with `damageTaken`) takes the hit just before it, this turn, and uses it once. Damage with no attack roll before it (a spell with a save, persistent damage) is nobody's.
- `offerOwn` finds the monsters it sets off; a Strike goes through `offerReaction` and `runReaction` under its own name (`reaction.own`) and counts as `others`, so an extra reaction for Reactive Strikes doesn't pay for it.
- `scuttleTo` asks `stepPick` (flank.mjs) for the square, and again when Do it is pressed, since others may have moved. A square on a trap of its own side is never offered (0.87.0, traps.md).
- `reactionReady` is for other modules: it reads the reactions as `beforeFallen` does, but at 0 HP too.
- `beforeFallen` runs on the page that applies the damage (`preUpdateActor`), writes 1 HP and the flag `stay1`; the runner's `onStayedUp` spends the reaction, raises Wounded and says it. A death effect is known from `applyDamage`'s roll options (`slain`).
- Each taken reaction is a finished request (`reaction.took`), so it is on the GM's card until the turn moves on and in the History.

## Checks
- (own-1) {unit} mr-2 to mr-6b and the loop's lp-124 to lp-132, lp-143 to lp-146 and lp-151 to lp-155 pass.
- (own-2) {live,player} A player attacks a ticked Burglar and rolls between its AC and AC+2: the line says a miss, the GM's card says the AC, the second attack isn't dodged; the reaction is back at the Burglar's turn.
- (own-3) {live,player} The same attack rolled again with a hero point: the first card is gone and the dodge holds. Then the second attack of the round rolled again: no dodge.
- (own-8) {live} First of all: a Boar on an unlinked token taken to 0 HP by a damage card. Does Foundry call `preUpdateActor` for such a token's actor, so that Ferocity happens at all?
- (own-4) {live} A Boar taken to 0 HP by a damage card: 1 HP, Wounded 1, no Dead mark, not defeated in the tracker; the next blow kills it. The card's undo button afterwards.
- (own-5) {live} The damage applied from another GM's page.
- (own-6) {live} A goblin ends its Stride beside another with a player's character near: the offer, Do it, Skip.
- (own-7) {live} Burglar and Boar not ticked for Angel: nothing happens, and both reactions are in the list. The Conditions Manager still keeps the Boar up, with its own card.
- (own-9) {live} With the Conditions Manager that asks `reactionReady`: a ticked Boar falls at the second blow of a round, and at the first when its reaction went on something else. {unit} lp-158.

- (own-10) {unit} or-1 to or-9 and the loop's lp-160 to lp-170.
- (own-11) {live,player} A player attacks a wolf's friend beside a ticked warg: the offer names Avenging Bite, Do it bites with its jaws, one reaction a round; the same with Auto.
- (own-12) {live,player} A player hits a gutter ooze with a melee Strike and applies the damage: Slip Up's card with a Save row for the attacker.
- (own-13) {live} A goblin ends its Stride beside another that has an enemy two squares off, Auto ticked: it Steps up to the enemy by itself.
- (own-14) {unit} The second time a monster's Ferocity keeps it up, its card and its record still say "Ferocity" (TF-27; lp-128b).
- (own-15) {live} The same monster is kept up twice in one fight: both cards say "refuses to fall (Ferocity)".
- (own-16) {unit} The text is read with the same weapon in trigger and effect; not with another, nor with anything more in it.
- (own-17) {unit} On Auto the turn steps aside and goes on after; by hand it is offered; nothing without its reaction, the weapon in hand, sight, or a foe still up.
- (own-18) {live} An Ogre Boss on Auto Trips a hero and succeeds: one ogre hook Strike follows by itself at the second attack's number, and a Strike planned after it takes the third's; its reaction is spent. On a failed Trip nothing follows.
- (own-18c) {live} A critical Trip by an Ogre Boss: the fall's 1d6 first, then the hook; a hero the fall puts down gets no hook. {unit} lp-879a.
- (own-18b) {unit} A reaction Strike on its own turn raises that turn's attacks by one, with the request found as the module finds it (the first test build compared a copy with the record and never counted it; seen live, 2027-01-01); nothing on another's turn.

## Traps
- In Foundry's `moveToken` hook a token's x and y are still the old ones: `offerSteps` reads places through `landed()`. Without it Goblin Scuttle was offered by where the ally stood before its move (found by reading, 2026-12-24, after ER-C1 saw the same live).
- `sense` only knows a creature's enemies, so an ally that sets off a reaction is asked of `perceivesNow`.
- PF2e's undo on the damage card gives back what it dealt, so after Ferocity the creature can have 1 HP more than before the blow. The reaction and the Wounded aren't given back either: a corrected blow then takes it down (known, not fixed).
- A dodge, Ferocity and a Step count as `others` in `reacted`: an extra reaction that is only for Reactive Strikes doesn't pay for them.

## Open items
- An attack the module itself rolls at a monster (a party-side NPC on Auto) isn't dodged.
- Left to the GM on purpose (0.76.0): resistances against one attack (Pincushion, Elemental Bulwark), reactions before a roll (Flick Ink), Strikes with a bow or at a random target, "uses a move action", and being critically hit (mostly dragons of level 8 and up).
