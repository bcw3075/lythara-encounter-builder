---
feature: perch
files: [scripts/perch.mjs]
functions: [fight.mjs:perchesFor, fight.mjs:coverFrom]
dependsOn: [packet, openings, moves, take-cover, traps]
since: 0.88.0
---
A shooter's square: where it would have a better shot, cover and range weighed together, and where it could run back to after its shots.

## Decisions
- **Why (0.88.0):** two goblin habits that won fights in the simulator (4,000 unseen fights a side: a blind charge into the camp wins 63 in 100 instead of 68). The Runner had the words for both (whom to shoot, the last action) but gave the thinker no square and no number, so it had to guess.
- **Facts and words, no coded rule:** as with [openings.md](openings.md). The packet says what a square costs or gives; the creature's nature decides. The simulator's were fixed rules for goblins; here any creature with something to shoot with and the wits to use it is told, and the words say whom it suits.
- **Cover and range in one number:** lesser cover 1, standard 2, greater 4, and 2 for each range increment past the first. 2 more within a weapon's volley range. A raised shield gives its holder the same kind of bonus as cover (circumstance, the higher counts), so cover up to the shield's own 1 or 2 adds nothing to it. The shield itself isn't in the number: it is the same from every square.
- **Running back only from out of everyone's reach,** and only with a foe nearer than the first range increment: from within reach a Stride may draw a blow, and the words on a Step cover that.
- **More than a Step farther,** or the foe follows at no cost; and still a shot within the first increment, or no farther than now, so next turn isn't wasted walking back.
- **Not for** thrown weapons (their range is so short that the throw and the charge are one plan), spells, the party's side, a Mindless creature, or one that is prone, held, restrained, blinded, flying, up a tree or below ground.

## How it works
- `perchesFor` (fight.mjs) gathers the facts; `perches` (pure) looks at the squares within one Speed, outward, and stops looking for better ones after the ring where it has twelve. Ways are worked out last, for the best few: three of each at most. None on a trap of its own side, none beside a foe.
- `coverFrom` asks Visioner's own reckoning (`AutoCoverSystem.detectCoverBetweenTokens`) with a stand-in for the monster on the other square, under the monster's own id, so its body at its real square is no cover. Cover that comes from more than the place (a foe who Took Cover, a GM's setting) goes with the foe to every square.
- A clear line is sight and effect, middle to middle, as in openings.md.

- **Nothing it can't know:** somebody it doesn't perceive who stands in a line would show as cover, so Visioner is asked to leave out one it has undetected, and where only the module's own senses miss them no hero on that line counts as a body in the way. One it only hears counts for how near it is, at the square it believes, with an ordinary reach.
- If Visioner answers the stand-in on the monster's own square otherwise than the monster, nothing is told (a console line says so).

## Checks
- (pc-l1) {live} A friend or a crate in the line: `now` in `perch` agrees with `cover` in `perceived`, and standing on a `better` square the cover is what the packet said.
- (pc-l2) {live} A `better` square and an `away` square both pass the plan check, and the move ends there.
- (pc-l3) {live} How long the packet takes with five foes about.
- (pc-l5) {live} An unseen hero in the line between a shooter and its mark: the numbers don't change.
- (pc-l4) {live} The thinker's plans: a sly one shifts and runs back, a post-holder stays.

## Traps
- `CoverDetector.detectFromPoint` would count the monster's own token as a body in the way: its stand-in has another id.

## Open items
- `cover` on a foe in `perceived` (all versions) still counts an unseen hero in that one line.
- A bow that is put away counts for nothing until it is drawn.
- What a square costs in danger (who could reach it, who has a line on it) isn't weighed, only `near`.
- A spellcaster's attack spells and thrown weapons aren't told of better squares.
