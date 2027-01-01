---
feature: matrix
files: [scripts/matrix.mjs]
functions: [fight.mjs:easyTurn, fight.mjs:byMatrix, fight.mjs:toThinker]
dependsOn: [packet, flanking, turn-loop, brain]
since: 0.87.0
---
The decision matrix: a plain turn of a creature it has been taught is played by the module's own rules, at once and for free; every other turn is thought through as before.

## Decisions
- **One that is hiding, and one whose extra action is only for a move, go to the thinker (0.87.9):** when to spring is a judgement, and the matrix would waste the limited action. A turn nothing has reached (`quietTurn`) still stays free.
- **It doesn't run from its friends' fight for a flank (0.87.0, fourth build):** on 15 fresh turns two blind readers scored it 7.3 for "acts like a goblin" and 7.2 for "a sensible move", the thinker's own plans 7.8 and 7.4 (four plans were the same). Three turns made the whole difference: twice it ran off to flank a fresh foe while its friends were on a hurt one, once it left two foes beside it. Both are hard turns now, unless the foe it goes to is held or a single Step gets it there. On the other 12 both came out at 7.7 for the goblin (7.6 against 7.4 for the move): the rule was made looking at these turns, so new ones must confirm it.
- **It leaves a raised shield to the thinker** when somebody softer stands about as near (0.87.0, fifth build): the simulator's blind readers named it the top fault, twice a turn at times. 13 of the 40 recorded turns still played.
- **A turn nothing has reached is easy for any creature (0.87.0, `quietTurn`):** no foe noticed now or before, no noise, call, order, note or condition: one "none" step, going on with what it was doing. Asking the thinker about each idle guard would cost as much as a real turn.
- **Why (0.87.0; Rhea, 2026-12-28 and 2026-12-29: "I'd also hope that the new monster minds AI may also reduse the cost"; "if it disagrees it needs to think then"; "I want you to keep refining and improving the Decision matrix").** Measured on saved turns: a checked plan costs as much time and money as a fresh one, so the gain is in turns the thinker is never asked about. About a third of a goblin fight's turns are plain ones, and on those the thinker does the same few things.
- **When unsure, hard.** A turn wrongly called hard costs a few cents; one wrongly called easy looks dumb at the table. `hardWhy` lists what makes one hard: a creature it hasn't been taught, a mind line somebody wrote, a band's plan or orders, anything that has just shaken it, a middle of a turn, spells or a power of its own, any condition, half its Hit Points gone, being held, holding, flanked, a foe it can't see plainly, a friend dying or held, half its side down. `matrixTurn` adds: nobody it can reach well, nothing good for the last action, two foes about as good (within 8%).
- **A little shaken is still easy:** one friend down (not the leader), two or more still about, no hard blow on itself, at most Frightened 1. On four such saved turns the plan is the thinker's own but for the third action. Rhea, 2026-12-29: "it depends on how many other goblins are still around". Anything more is the thinker's, the rare one that goes wild too.
- **Taught creatures only** (`TAUGHT`): Goblin Warrior and Goblin Commando first. Each has a lean of its own (one slips out of reach after two blows, one pulls a foe off its feet first), so they don't play alike.
- **What it chooses among:** two blows at someone in reach, then a taunt or a Step; a trip, a blow and a taunt; or a flank square and the blows that are left. Never a third Strike (turn-loop.md), nobody who is down, no Trip on one already flanked, held or down, and a flank it holds is never given up for another. One that hits and slips away (Goblin Warrior) does Step out of a flank once its two blows are struck: on four saved turns judged blind that was the best plan each time (7.5 to 8, a third Strike 5 to 6); any other creature keeps the flank. How hurt a foe looks counts by how many of the health words lie between them: a scratch beside an unhurt foe decides nothing.
- **No long run for one blow by one that likes to trip** (Goblin Commando): two Strides to a flank and one Strike go to the thinker, who trips somebody nearer from its reach. Judged blind on fresh turns, twice the same: 7 and 5 against 8.5 and 8.
- **It knows only what the thinker would be sent,** plus every single Step it could end on (`now` in flanking.md's `flankView`). No armour, saves or hit points of a hero.
- **The same check as any plan.** Its plan is saved with the turn and judged like the thinker's. Anything said against it, a refusal or one of the asks, means the turn wasn't easy: it goes out as a fresh turn event, no try used, the reason kept as `notEasy`. A change in the middle of its turn is asked of the thinker, as ever.
- **Switch: "Play easy turns without asking Angel"** (`easyTurns`, world, off until Rhea says yes). Off, nothing of it runs and every turn is asked for as in 0.86.1. It also stays out when the fight's thinker is Off.
- Its turns say nothing aloud; the thinker's do.

## How it works
- `buildPacket` ends with `easyTurn`: the plan, or null. `onTurnChange` saves the request either with its event (as before) or already `submitted` with the plan and `by: "matrix"`; the `updateCombat` hook judges it.
- The History names who planned: "the matrix (no thinking needed)" (`byWords`).
- The pull of a foe: how hurt they look beside the others, whom the others are on, held; blows count more against one flanked, down or held.

## Checks
- (mx-1) {live} Setting on, a free Auto fight with Goblin Warriors and Commandos: easy turns run at once with no event, the History names the matrix, no refused plan, stall or error.
- (mx-2) {live} Setting off: the same fight sends every turn out, as 0.86.1 does.
- (mx-3) {live} A turn the matrix began and the fight changed (its target fell) is asked of the thinker for the rest.
- (mx-4) {live} An easy plan that is refused goes out as a fresh turn event with both tries left.
- (mx-5) {unit} A creature in hiding and one with a limited extra action are hard turns.

## Traps
- **A 10-foot reach takes in the second diagonal square, 15 feet away,** so "in reach" comes from the squares (`now.strikes`), never from the packet's distance.

## Open items
- More creatures, and the walk up to a foe in round 1, once the simulator's rounds show a clear gain.
