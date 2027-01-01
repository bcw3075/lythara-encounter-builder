---
feature: fear
files: [scripts/fear.mjs]
functions: [fight.mjs:criedAt, fight.mjs:shakenFor]
dependsOn: [packet, minds, memory, orders, brain]
since: 0.85.0
---
What has just shaken a monster: the packet tells it which friend was cut down in its sight since its last turn, how hard it was hit, whether it stands alone, and what steadies it, so a creature that is no hero may hang back for a turn.

## Decisions
- **Who has been cried at this round is told on the foe (`heardFear`, 0.87.9).** One goblin after another frightened a hero who was frightened already, which adds nothing. The fact is only that a friend aimed a Demoralize or a power with the fear trait at them this round, and who; never how it went (a frightened foe shows in its conditions). Nothing is refused: a cry over an area is still worth it for those who haven't heard one.
- **Why (0.85.0):** by the book a goblin minds seeing its friend die. The thinker saw who was down but never that it had happened just now and beside it, so monsters fought on as if nothing had. The facts come from the fight simulator's work on fear, where most of a goblin band still fights on after a friend falls, and a part of it hangs back or backs off.
- **Facts of this moment, never an order and no score.** The packet doesn't say "you are afraid" or how much; the creature's mind and words weigh it. A thinker takes a nature's way of fighting as a recipe, so these stand beside it as what is true now.
- **It passes.** Everything is counted from the start of its last turn, so what shook it once is gone a turn later unless something new happened.
- **Leaving for good stays with `givesUp`** (minds.md). Being shaken costs a turn's boldness, not the fight.
- **Who gets nothing:** a mindless creature; one whose words begin "Never" and name no condition ("Never: only being destroyed stops it", "Never surrenders", and what "Fights harder" writes), while "Never while its chief stands" does get it; one with the fleeing condition, since the rules decide its turn; a party member the module plays.
- **One with no Discipline hears nothing about its friends** (memory.md: it keeps what happened to itself), only its own hard blows, its own fear and the foes about it.
- **Only what it saw:** who saw a creature go down is written at that moment, by the same test as the notebook's lines. A friend that fell unseen isn't told of here.
- **A hard blow is the notebook's "badly" (30% of its full hit points at once).** A critical hit isn't named by itself: one that hurts is a hard blow, and one that scratches frightens nobody.
- **`alone` never comes by itself, and only for one that began the fight with others.** It lasts, where the rest passes: a last survivor told every turn that it is alone would hang back for ever (the review of 0.85.0).
- **Most of a band fights on,** and the prompt says so: every goblin who saw the same fall gets the same line and each is thought for by itself, so without it a whole band could falter together, round after round.
- **The sides count as they are now, and only friends who are in the fight stand with it.**
- **What steadies it is sent only beside something that shook it;** a foe's own wounds are already in `perceived`.

## How it works
- **`criedAt`** (fight.mjs) finds this round's cries on the turns of itself and the friends it is aware of and **`criesIn`** (pure) turns them into words by token; `buildPacket` puts them on the foes the creature looks at. A reaction or a party member's own shout isn't counted.
- **`noteDropped`** (orders.md) keeps, on the turns flag under `dropped`, when a creature went to 0 hit points, which of the creatures that keep a notebook saw it and from how many feet (`saw`), whether one blow did it from full health (`one`; temporary hit points don't count), and which band it led (`lead`). A later blow on the body changes none of that; healing that gets it up clears it.
- **`shakenFor`** (fight.mjs) gathers it for `packetBody`: falls since `deedsSince` that are still down, the notebook's badly hurt lines since then that the GM hasn't crossed out, the frightened value, and the friends and foes it knows of who can still fight, with their distance.
- **`shakenView`** (pure) words it: `fell`, `hardBlowsFrom`, `frightened`, `alone` beside one of those, `standing` (friends and foes within 30 feet) and `steadiedBy` (its leader still up, foes it saw drop). **`bearsFear`** (pure) says who can be shaken at all.
- In the packet it stands after `together`; the words for the thinker are "What has just shaken it" in prompt.mjs.

## Checks
- (fr-1) {live} In PF2 Test on the runner: a goblin cut down beside another puts it under `fell` in the other's next packet, near and by one blow when that is so; one behind a wall hears nothing of it; a skeleton's packet never holds `shaken`.
- (fr-2) {live} The turn after, with nothing new, `shaken` is gone. A fallen hero healed up and dropped again counts as a new fall.
- (fr-3) {live} Two free fights with goblins on Auto to the end: no refused plan, stall or error from it.
- (fr-4) {live} A thinker's fight (paid, only on the coordinator's word): a goblin that saw a friend die plays its next turn as one would expect, and is back in the fight the turn after.
- (fr-5) {unit} `criesIn`: who was cried at this round, by whom and with what, a failed one too; a Strike isn't one.
- (fr-6) {unit} Not last round's, nor one dropped, lost to a flat check or not rolled yet.
- (fr-7) {unit} The packet carries it on a foe it sees, and the prompt says what to make of it.
- (fr-8) {live} A goblin Demoralizes a hero; the next goblin's packet has `heardFear` on that hero with the first one's label, and none the round after.

## Traps
- **Hit points typed by hand leave no card,** so a creature the GM sets to 0 that way is down but its fall shakes nobody.

## Open items
- A critical hit or a Demoralize by itself; the friend's death worth more for a mate or kin; running for help. All numbers are first guesses.
