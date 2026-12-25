# The fight simulator

Plays small Pathfinder 2e fights in plain Node, thousands a minute, with no Foundry. It is for looking at how coded minds play many different monsters, and for running the module's own plan check on every turn they choose. It is test code: it isn't in the module's zip and changes nothing in play. This is its first slice (S1).

**What it can't tell you:** anything about Foundry itself (cards, windows, conditions landing, speed at the table), or whether play is clever or fun. Its rules have not yet been compared with fights recorded in Foundry, so treat its win rates as a warning light only.

## Running it
Node 22, no packages. From the repo's top folder:

- `node tools/sim/fetch.mjs` downloads PF2e's public creature data into `data/` (git-ignored; do this once). `--from DIR` copies it from a folder instead. Never commit that data.
- `node tools/sim/test.mjs` runs its tests. The expected numbers were worked out by hand from the rules; a failing test means the engine is wrong, not the number.
- `node tools/sim/run.mjs --fights 100000 --seed 1 --procs 4` plays that many fights and prints one summary: who won, what each kind of mind did, what the module's plan check refused and why (with seeds), and which unplayed powers were met most. `--no-check` leaves the plan check out and is about six times faster. `--sums` leaves the times out, so two runs can be compared.
- `node tools/sim/replay.mjs --seed 7` plays one fight again in plain English. `--check` adds what the plan check says; `--round 2` stops after round 2.
- `node tools/sim/cover.mjs` counts what is played and not played over all creatures. `--name "Wolf"` shows one.

The same seed always gives the same fight, however many processes share the work, as long as the creature data is the same (`data/pf2e/SOURCE.txt` names its commit).

## What is played
Initiative; three actions; Stride, Step, Stand, reload; Strikes with the attack penalty, reach, range steps, degrees of success, damage by type, critical hits with deadly and fatal; immunities, weaknesses and resistances; HP, dying, wounded, recovery checks, nonlethal knock-outs; prone, off-guard, flanking; difficult ground, walls, the 5-10 diagonal count, big creatures. Of the monsters' own powers: Knockdown, Sneak Attack, Pack Attack, All-Around Vision and a zombie's slowness.

## What is not played
- Spells, reactions (Reactive Strike, Shield Block), saves, areas, Grab and Push, persistent and splash damage, most conditions, cover, light, hiding, flying and swimming. Troops and creatures that can't walk are not put in fights.
- Each creature's card lists its unplayed powers. **Most creatures have some**, so read any result beside `cover.mjs`.
- Weapons aren't dropped by the fallen, ammunition doesn't run out, and nobody throws the weapon it also fights with.
- The four heroes (`heroes.data.mjs`) are plain level 1 stand-ins, not real characters.
- The minds are simple: Mindless takes the nearest foe, an animal pack turns on whoever it hurt last, everything else takes the nearest foe or shoots.

## The files
`cards.mjs` reads stat blocks, `rules.mjs` holds the rules' numbers, `engine.mjs` plays a fight, `maps.mjs` and `lineup.mjs` set one up from its seed, `brains.mjs` chooses, `referee.mjs` stops a fight that breaks a rule, `plancheck.mjs` asks the module's `checkPlan`, `sum.mjs` adds results up.
