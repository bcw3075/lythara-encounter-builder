---
feature: hearing
files: [scripts/hear.mjs]
functions: [fight.mjs:hearsFor, fight.mjs:noisesOf, fight.mjs:beforeFight, fight.mjs:outOfSight, fight.mjs:fellUnnoticed, fight.mjs:keepNoise, fight.mjs:noiseSpot]
dependsOn: [packet, starts, bands, brain, matrix]
since: 0.87.0
---
What a monster hears of a fight it can't see, what it was posted to do, and what it can't know: a smart plan by the players pays off, a plain charge brings the camp.

## Decisions
- **Why (0.87.0):** with no wall that stops sound, every monster on a map knew the square of every foe from its first turn, however far; behind such a wall it was told nothing at all. Rhea, 2026-12-29, on heroes at a camp: "a smart plan comes into play. Like a distraction to pull some away, or perhaps sneaking up and stealthing a kill. Or waiting until some patrol goes out and ambushing them. If you just charge in you better have a plan."
- **A hero Angel plays (0.87.10)** gets no `hears`; the same noises only tell which friend is fighting, for whom to keep up with (`partyFor`, [table-help.md](table-help.md)).
- **Hearing alone gives a square to 60 feet** (`EAR.square`). Farther off the foe is unnoticed, or undetected when the monster has known it before. The rules give no number; all of `EAR` is Angel's first guess: a fight carries 150 feet, a shout 200, either 60 through a wall that stops sound, a quiet kill 30 and through no such wall.
- **A quiet kill:** the victim fell to at most two weapon attacks, had no turn in between, and never struck or cast in this fight. A spell is always loud (it is spoken). Anyone who survives a blow cries out.
- **A blow with nobody targeted** belongs to whoever fell within a minute of it: tables forget to target.
- **The noise stays where it was made** (`noiseAt`, the runner page's own memory by card): a hero who throws something and slips away isn't followed by it. After a reload the one it was aimed at stands in.
- **How much noise** (`much`): three blows or more are "a real fight", fewer "a noise or two". Without it a loud charge that cut down the sentries before they could call read like a thrown stone.
- **Struck by somebody it can't see** (`struck`): it knows the way the blow came from, and is never told "quiet".
- **Noises end:** `nowSilent` when nothing came since its last turn, and after two rounds more `nowQuiet` instead of "quiet", so it doesn't go back to dozing.
- **A shout is a friend's own turn:** an ally up and about who noticed a foe this round or the last calls out; one lying in wait doesn't. So one killed before its turn warns nobody.
- **A friend out of sight is only where it should be** (`outOfSight`): by its own senses, so the dark hides a fall as well as a wall does, but not within 30 feet, where it would hear it. One with no foe before it isn't told that such a friend is down, not in the list of allies, the count of its side, or the word about its leader; and in `friendsInIt` and `alliesNearer` such a friend counts as if it stood, or its absence would tell.
- **Nor is a silent fall noticed in plain sight** (`fellUnnoticed`, the outpost test, 2026-12-30): more than 30 feet off, while it perceives no foe and no blow rang out within 30 feet of the fallen, the friend counts as out of sight, also for the side's tally, the band and what shakes it. On an open camp map one lookout killed without a cry was known at once to eight goblins up to 125 feet away, though every one of them had heard nothing. The first loud blow beside the body, or a foe seen, ends it.
- **A fight with none of its own in it draws one or two, not all and not none** (prompt 74, same test): told only "a real fight", with no friend in it, all of the camp crouched behind trees round its leader and nobody went to see, so a distraction drew nobody off.
- **Only the nearest go and look at a mere noise;** `alliesNearer` lets each one, thought for by itself, know whether that is it (of two just as far off, one counts as nearer for both). A real fight, or a friend calling, is another thing, and then each reacts by its post and its kind.
- **Its post reaches the thinker** (`you.before`): the brief's "doing" went to nobody. In the fight simulator a watch that isn't told its post walks out in front of its own barricade.
- **A turn nothing has reached is played for free** (`quietTurn`, matrix.md) when easy turns are on, and it is unhurt with no friend lying in its sight: it goes on with what it was doing.
- **Facts for the thinker, no coded rule;** the simulator tried "gather, then go in" and it didn't help, so the words speak of using their ground instead.
- **Not for the party's side,** and `hears` only for one that perceives no foe that is up.
- **The 60 feet hold with Visioner's automatic visibility on, too (0.87.3):** its "hidden" for a creature known by noise alone is taken as heard ([packet.md](packet.md)). Until then it gave the square of everyone on the map.

## How it works
- `sense` passes every reading through **`earshot`** (pure), so the packet, the checks and the memory agree.
- **`noisesOf`** (fight.mjs) reads the fight's attack and spell cards; **`noises`** (pure) says where and how loud. The place is where the one aimed at stands now, or the maker for a noise aimed at nobody.
- **`hearsFor`** gathers sounds and friends; **`hearsView`** (pure) words them: `quiet`, or `fight` (`way`, `about`, `muffled`, `nowSilent`, `alliesNearer`, `friendsInIt`) and `alarm`. No foe, no square, no count.
- **`noiseReaches`** (starts.md) uses the same for a sleeper.

## Checks
- (he-1) {live} A plain charge: monsters within 150 feet of the blows are told the way and the friends in it, farther ones only a shout.
- (he-2) {live} A quiet kill more than 30 feet from the others, in plain sight or not: every other monster's packet says quiet, with nothing about the dead one.
- (he-3) {live} A noise off to one side: the nearest two have `alliesNearer` under 2, the others 2 or more.
- (he-4) {live} A patrol gone from the map and fought elsewhere: the camp's packets say quiet.
- (he-5) {live} A thinker's plans for these packets read right by kind: the watch holds, the near ones go, not all of them come.

## Traps
- **A blow the GM applies with no card makes no noise.** Neither does a distraction only told in words: the GM can write it as a note to the monsters it should draw.

## Open items
- A second ambush in the same fight on one that has already struck is loud; so is a third attack, a miss included.
- Straight distance, not the way sound travels round corners. A body in plain sight is not found by walking past at more than 30 feet. A leader killed out of sight still changes the band's plan.
