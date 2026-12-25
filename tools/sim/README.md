# The fight simulator

Plays small Pathfinder 2e fights in plain Node, thousands a minute, with no Foundry. It is for looking at how coded minds play many different monsters, and for running the module's own plan check on every turn they choose. It is test code: it isn't in the module's zip and changes nothing in play. This is its first slice (S1).

**What it can't tell you:** anything about Foundry itself (cards, windows, conditions landing, speed at the table), or whether play is clever or fun. Its rules have not yet been compared with fights recorded in Foundry, so treat its win rates as a warning light only. **Nor does it say how these creatures, or real players, would play: both sides are run by plain stand-in minds** (below).

## Running it
Node 22, no packages. From the repo's top folder:

- `node tools/sim/fetch.mjs` downloads PF2e's public creature data into `data/` (git-ignored; do this once). `--from DIR` copies it from a folder instead. Never commit that data.
- `node tools/sim/test.mjs` runs its tests. The expected numbers were worked out by hand from the rules; a failing test means the engine is wrong, not the number.
- `node tools/sim/run.mjs --fights 100000 --seed 1 --procs 4` plays that many fights and prints one summary: who won, what each kind of mind did, what the module's plan check refused and why (with seeds), and which unplayed powers were met most. `--level` is the party's level; only 1 works so far (below). `--no-check` leaves the plan check out and is about six times faster. `--sums` leaves the times out, so two runs can be compared.
- `node tools/sim/replay.mjs --seed 7` plays one fight again in plain English. `--check` adds what the plan check says; `--round 2` stops after round 2.
- `node tools/sim/cover.mjs` counts what is played and not played over all creatures. `--name "Wolf"` shows one.

The same seed always gives the same fight, however many processes share the work, as long as the creature data and the simulator are the same. Every summary names both: the data's commit (from `data/pf2e/SOURCE.txt`) and `VERSION` in `sum.mjs`, which is raised by hand with any change that can alter a fight.

**Budgets and levels.** Each seed draws a Low (60), Moderate (80) or Severe (120 XP) budget for four heroes, with 20, 20 or 30 XP more or less for each hero more or fewer (GM Core, "Encounter Budget"); results are given for each. The party is level 1. Party levels 2 to 5 wait for real hero data: level 1 stand-ins with bigger numbers would not be honest.

## What is played
Initiative; three actions; Stride, Step, Stand, reload; Strikes with the attack penalty, reach, range steps, degrees of success, damage by type, critical hits with deadly and fatal; immunities, weaknesses and resistances; HP, dying, wounded, recovery checks, nonlethal knock-outs; prone, off-guard, flanking, cover; difficult ground, walls, the 5-10 diagonal count, big creatures; fallen creatures (one may stop in the square of an unconscious one of its own size or smaller; who wakes under someone must Crawl out before Standing); thrown weapons counted by the quantity on the stat block. Of the monsters' own powers: Knockdown, Sneak Attack, Pack Attack, All-Around Vision and a zombie's slowness.

## What is not played
- Spells, reactions (Reactive Strike, Shield Block), saves, areas, Grab and Push, persistent and splash damage, most conditions, light, hiding, flying and swimming. Troops, creatures that can't walk, and creatures with no Strike the simulator can use (or only reach-0 ones in melee, which need their target's square) are not put in fights; `cover.mjs` counts them.
- Taking Cover and greater cover, moving through creatures three sizes apart, and a Tiny creature sharing a square.
- Each creature's card lists its unplayed powers. **Most creatures have some**, so read any result beside `cover.mjs`. A Strike that carries rule elements (extra dice for a two-handed grip and the like) is marked "part", with their kinds named: none of them is read.
- Weapons aren't dropped by the fallen, ammunition doesn't run out, and nobody throws the last of a weapon it also fights with. Where the data gives no quantity, a thrown Strike is marked "part: thrown without limit".
- The four heroes (`heroes.data.mjs`) are plain level 1 stand-ins, not real characters.

## Cover: the test used
An approximation; Foundry's own cover comes from its walls and from modules and may differ. If no line of effect is open, there is no attack at all. Otherwise one line is drawn from the middle of the attacker's space to the middle of the target's:

- It touches a wall's square or a trunk's, even at an edge or corner: standard cover, +2 AC.
- It runs through the inside of the space of a creature that is up (an edge or corner is not enough): lesser cover, +1 AC; standard if that creature is two or more sizes bigger than both.
- Only the best counts. The fallen give no cover, nor does a creature sharing the attacker's or target's space.

## The minds
Stand-ins, kept plain on purpose, so the rules have something sensible to work on. In order:

- **Everyone** Stands first when prone. "Nearest" is by walking distance. No one thinks of cover, reactions or hanging back.
- **Flanking (all but Mindless and the caster):** takes a way to its foe that flanks when that costs no action more; already in reach, Steps into a flank if that leaves two Strikes, or in place of a third Strike at -10. With nothing better open it does take that third Strike.
- **Mindless:** walks to the nearest foe and Strikes until its actions are gone. A fallen hero is a foe like any other; of two as near, it takes the one standing.
- **Animal:** the foe its pack hurt last while that one is up, else the nearest, a fallen one too. Uses Knockdown.
- **Simple, Cunning, Trained tactician:** the nearest foe standing; shoots when it can't walk there and still Strike. Goes for the fallen only when it can get no nearer to anyone standing. All three play alike, and none uses Knockdown.
- **Monsters of every mind** still spend all three actions on Strides when their foe is that far, and arrive with none left.
- **Front-liner:** goes for the nearest foe if it can still Strike when it gets there (two Strides at most); else takes one Stride and stops.
- **Skirmisher:** the same, going up to two Strides for a flank, and never ends more than one Stride nearer to the foes than the nearest front-liner, unless a foe is in its reach already.
- **Healer:** heals the dying, then anyone under half HP. Fights once a front-liner is next to a foe, or when a foe within one Stride is as near to it as to the front-liner; else follows one Stride at a time, 5 feet or more behind the front-liner.
- **Caster:** keeps 30 feet away when it can, and casts; with no one in sight and range it follows as the healer does.
- With no front-liner up, the first of skirmisher, healer and caster still up leads in that place.

## Rules still to confirm
Played one way for now, each to be settled against Foundry or the book. The first two have a test named "reading to settle against Foundry".

1. **Wounded while already dying.** Played: hurt while dying, or failing a recovery check, raises dying by 1 (2 on a critical); wounded was added only when it was knocked out. The other reading: wounded is added again every time dying rises, so a hero at dying 2, wounded 1 who is hurt goes to dying 4 and dies.
2. **Weakness to what a weapon carries (holy, silver).** Played: once for each hit. The other reading: once for each type of damage in the hit.
3. **Bodies bigger than the mover.** Played: a dead creature holds no square, whatever its size; an unconscious one bigger than the mover does. The book lets a creature share the space of a dead or unconscious one of its size or smaller, and leaves bigger bodies to the GM. The module's plan check counts every body it sees as in the way, so it refuses some moves played here.
4. **Cover from the fallen, and a line that only grazes.** Played as listed under "Cover". The book says "passes through" and doesn't speak of a body on the floor.
5. **Nonlethal blows at someone knocked out and not dying.** Played: they don't start it dying.
6. **A Strike PF2e marks as ranged with no range in its data** is not played.

## The files
`cards.mjs` reads stat blocks, `rules.mjs` holds the rules' numbers, `engine.mjs` plays a fight, `maps.mjs` and `lineup.mjs` set one up from its seed, `brains.mjs` chooses, `referee.mjs` stops a fight that breaks a rule, `plancheck.mjs` asks the module's `checkPlan`, `sum.mjs` adds results up.
