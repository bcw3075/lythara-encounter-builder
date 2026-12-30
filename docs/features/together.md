---
feature: together
files: [scripts/together.mjs]
functions: [fight.mjs:togetherFor]
dependsOn: [packet, minds, memory, brain, flanking]
since: 0.80.0
---
Going in together: each turn the packet tells a monster which foe its side is on, who else can still come along this round, and when it would stand there alone, so a group stops walking in one at a time.

## Decisions
- **Why (0.80.0, the two goblin side by sides of 2026-12-28):** in all four fights the warriors went in one at a time and fell one at a time. The thinker had a Delay but was never told who still had a turn this round, nor which friend could reach the same foe, so it could not choose to wait or to join. In the second pair the third goblin left a foe a friend had just stabbed for a fresher one.
- **Facts and one suggestion, the nature decides.** `together` never orders anything and no plan is refused over it. The prompt says a creature whose mind swarms, gangs up or hunts as a pack stays on `go` and doesn't run in alone; one that fights alone, guards a post or has an order goes on as that says. A creature's book entry reaches the thinker through its mind (minds.md), never through this file.
- **Nothing for a mindless creature or one with no Discipline:** by the book it takes no counsel with the others. Skeletons and zombies play as before. A party member played by the module gets nothing either.
- **Only what the monster can see:** foes it plainly sees (observed or concealed, not one pointed out to it), on its own floor; allies that aren't hidden. The turn order is given in labels it already has; a foe it doesn't know of isn't listed.
- **In round 1 no foe is in the order (0.87.0):** nobody can know when a foe will act before it has seen a round go by; until then the packet told it, and the choice of the shared foe leaned on it. Among its own side the order is known from the start. With the foes' order unknown (`blind`) only the friend right behind it is counted on to be there in time, and a `wait` names no `foesFirst`. From round 2 on the foes are listed again, one that joined later too.
- **A wait is named once a round, only as the turn begins, and never with a foe already in its reach,** so it can't talk a monster out of a fight it is in or make it wait for ever. `alone` is sent only with a `wait`: told it was alone with nobody to wait for, a pack creature would hang back round after round (the review of 0.80.0).
- **"On" means fighting it, "ready" only has it in reach (0.80.1).** A hero walked up to within a long weapon's reach of a goblin that had not acted; the packet said that goblin was "on" the hero, and the next one ran in to a foe "the warband is already swarming" when nobody was. Both still count when the shared foe is chosen, and neither leaves a creature `alone`.
- **A friend who fell is `gone`, not `struck` (0.82.0).** A thinker read a dead friend's name under `struck` and went for the foe "the others are already on". What the friend did still counts when the shared foe is chosen, half as much as a friend who can go on, and not at all against a foe it could join a living friend in fighting (0.83.0: a dead goblin's miss drew the pack away). One it has swallowed is never `go`, nor a foe to flank (0.83.0), and its place in the turn order is no reason to wait (0.83.1).
- **The flank on its own `go` is named here too (0.82.0),** the least dangerous square for that foe, always one of `flank.squares` (a list full of other foes' squares gives up its last). In two fights a goblin was offered the flank in one block and its side's foe in another, and took neither.
- **An archer is nobody to wait for, and doesn't wait:** it does its work from where it stands.
- **Friends at a foe out of its reach this turn draw it there** rather than to a nearer foe nobody is at, unless that one already has it in reach.
- **The foe a friend has just gone for counts even when that friend has fallen since,** if less than one a living friend is on: finishing it is the friend's work not wasted.
- **As the crow flies:** who "can come" is two Strides and its reach, without walls. Flanking (flanking.md) already works out real routes; doing that for every ally would cost time each turn. A friend behind a wall can be counted as coming.
- **A wall between two who stand side by side counts (0.86.0),** by the test a Strike is checked with: a friend on the far side of a wall from a foe is neither `on` nor `ready` there, and a foe behind a wall is not "already in its reach". Until then two rooms' neighbours stood in one fight.

## How it works
- **`togetherFor`** (fight.mjs) gathers it for `buildPacket`: the monster, its allies in this fight (`able`: up, not held helpless, fleeing or yielded; a grabbed or immobilized one fights where it stands but comes to nobody), each with its best Speed, whether it flies and whether it has a melee attack; the foes; the combatants after it this round, those before it in the next; and its notebook's `alliesDid`.
- **`togetherView`** (pure) scores each foe: reachable this turn first, then friends on it, friends who went for it, friends who act before the next foe (into the next round, too), the rest who can come; ties go to the nearest. `alone` means it can get there now and nobody of its side is or will be there before a foe acts. Up to a foe in the air only a flier comes.
- **`struckBy`** reads attacks, casts and used powers in the allies' lines; "pointed out E2" is no attack.
- **`withFlank`** (pure) adds `flank` once the flanking part has been worked out; a creature that doesn't seek flanks gets no squares, so none here.
- In the packet it stands after `flank`; the words for the thinker are "Going in together" in prompt.mjs.

## Checks
- (tg-w) {unit} together 3e and 3f in `unit.mjs`: a wall between a friend and the foe beside it, and between the monster and the foe beside it.
- (tg-u) {unit} together 1b and "leak" in `unit.mjs`: no foe in round 1's order, nor in the wait.
- (tg-1) {live} In PF2 Test on the runner: the packets of two or more goblins at the start of a fight hold `together` with the right turn order and foe, a skeleton's and a zombie's hold none.
- (tg-2) {live} A plan that Delays after the ally `wait` names is taken, the monster comes back right after that ally, and its new packet names no `wait`.
- (tg-5) {live} A goblin whose friend fell this round has that friend under `gone`; one with an open flank on `go` has a `flank` square that is in `flank.squares`.
- (tg-3) {live} Two free fights of the goblins on Auto to the end: no refused plan, stall or error from it.
- (tg-4) {live} A thinker's fight (paid, only on the coordinator's word): the warriors reach the same foe in the same round, or hold back together.

## Traps
- **A Delay changes the order:** `turns` is read fresh each time, from the monster's place in the tracker onward, so after a Delay it holds only those behind it now.

## Open items
- Real routes for who can come; one shared target a side keeps from turn to turn (today it is worked out anew each turn, and stays put because friends stand on it).
