# The fight simulator

Plays small Pathfinder 2e fights in plain Node, thousands a minute, with no Foundry. It is for looking at how coded minds play many different monsters, and for running the module's own plan check on every turn they choose. It is test code: it isn't in the module's zip and changes nothing in play. It has its second tier of rules (S2): saves, conditions, Athletics actions, reactions and area powers.

**What it can't tell you:** anything about Foundry itself (cards, windows, conditions landing, speed at the table), or whether play is clever or fun. Its rules have not yet been compared with fights recorded in Foundry, so treat its win rates as a warning light only. **Nor does it say how these creatures, or real players, would play: both sides are run by plain stand-in minds** (below).

## Running it
Node 22, no packages. From the repo's top folder:

- `node tools/sim/fetch.mjs` downloads PF2e's public creature data into `data/` (git-ignored; do this once). `--from DIR` copies it from a folder instead. Never commit that data.
- `node tools/sim/test.mjs` runs its tests. The expected numbers were worked out by hand from the rules; a failing test means the engine is wrong, not the number.
- `node tools/sim/run.mjs --fights 100000 --seed 1 --procs 4` plays that many fights and prints one summary: who won, what each kind of mind did, what the module's plan check refused and why (with seeds), and which unplayed powers were met most. `--level` is the party's level; only 1 works so far (below). `--no-check` leaves the plan check out and is about four and a half times faster. `--sums` leaves the times out, so two runs can be compared.
- `node tools/sim/replay.mjs --seed 7` plays one fight again in plain English. `--check` adds what the plan check says; `--round 2` stops after round 2.
- `node tools/sim/cover.mjs` counts what is played and not played over all creatures, and by level how many have all their **key** powers played: Strikes, spells, and whatever deals damage, asks for a save, gives a condition or moves a creature. `--name "Wolf"` shows one.

The same seed always gives the same fight, however many processes share the work, as long as the creature data and the simulator are the same. Every summary names both: the data's commit (from `data/pf2e/SOURCE.txt`) and `VERSION` in `sum.mjs`, which is raised by hand with any change that can alter a fight.

**Budgets and levels.** Each seed draws a Low (60), Moderate (80) or Severe (120 XP) budget for four heroes, with 20, 20 or 30 XP more or less for each hero more or fewer (GM Core, "Encounter Budget"); results are given for each. The party is level 1. Party levels 2 to 5 wait for real hero data: level 1 stand-ins with bigger numbers would not be honest.

## What is played
- **Tier 1.** Initiative; three actions; Stride, Step, Stand, Crawl, reload; Strikes with the attack penalty, reach, range steps, degrees of success, damage by type, critical hits with deadly and fatal; immunities, weaknesses and resistances; HP, dying, wounded, recovery checks, nonlethal knock-outs; prone, off-guard, flanking, cover; difficult ground, walls, the 5-10 diagonal count, big creatures; fallen creatures (one may stop in the square of an unconscious one of its own size or smaller; who wakes under someone must Crawl out before Standing); thrown weapons counted by the quantity on the stat block. Sneak Attack, Pack Attack, All-Around Vision, a zombie's slowness.
- **Saves**, with degrees, and basic saves. Cover adds its bonus to Reflex against an area.
- **Conditions**, each with its published numbers and ending: frightened, sickened (Retch), clumsy, enfeebled, stupefied, drained, off-guard, grabbed, restrained, immobilized, slowed, stunned, fleeing, persistent damage. The referee stops a fight where one outlasts its time.
- **Following a hit:** Grab, Knockdown, Push and their Improved forms; keeping a hold; Constrict.
- **For anyone:** Trip, Grapple, Shove, Escape, Demoralize, with the skill modifiers on the card.
- **Reactions:** Reactive Strike (one tied to a Strike, as "Tail Only", uses that Strike) and Shield Block, with Raise a Shield.
- **Area powers read by rule** from their own text and fields, never by name (`powers.mjs`). Of the 210 found: 72 played, 55 in part, 83 not (34 of those are troops' attacks). A sentence with rules in it that the reader can't account for makes the power "part"; one it can't do honestly at all (a requirement, a cost to itself, Strikes or moves inside it, something that happens later) makes it "not".

## What is not played
- Spells; reactions but the two above; auras; powers with a save and one target; splash damage; other conditions; light, hiding, flying and swimming. Troops, creatures that can't walk, and creatures with no Strike the simulator can use (or only reach-0 ones in melee, which need their target's square) are not put in fights; `cover.mjs` counts them.
- The 5-foot Stride of a critical Escape. Grapple and Shove as actions of their own work in the engine, but no mind chooses them.
- Strike traits such as versatile, sweep, forceful, two-hand, disarm: the Strike is "part".
- Taking Cover and greater cover, moving through creatures three sizes apart, and a Tiny creature sharing a square.
- Each creature's card lists its unplayed powers. **Most creatures have some**: 36 of 762 have every key power played, and none above level 7. Read any result beside `cover.mjs`. A Strike that carries rule elements (extra dice for a two-handed grip and the like) is marked "part", with their kinds named: none of them is read.
- Weapons aren't dropped by the fallen, ammunition doesn't run out, and nobody throws the last of a weapon it also fights with. Where the data gives no quantity, a thrown Strike is marked "part: thrown without limit".
- The four heroes (`heroes.data.mjs`) are plain level 1 stand-ins, not real characters. **They win about 98 fights in 100 here**, so the win rate says little about how hard a budget is.

## The plan check
Every monster's plan goes to the module's `checkPlan`. A plan with Demoralize, Trip, or an Escape from an effect nobody holds is counted as "context not built": the module has no such step for a creature without the action on its stat block. Four kinds of refusal are known, none from the new actions: the module picks another route to the same square and counts its diagonals differently (a Stride "more than its Speed", a Step that "counts as 10 ft"); and it treats fallen bodies as in the way ("another creature is at", "no way to").

## Cover: the test used
An approximation; Foundry's own cover comes from its walls and from modules and may differ. If no line of effect is open, there is no attack at all. Otherwise one line is drawn from the middle of the attacker's space to the middle of the target's:

- It touches a wall's square or a trunk's, even at an edge or corner: standard cover, +2 AC.
- It runs through the inside of the space of a creature that is up (an edge or corner is not enough): lesser cover, +1 AC; standard if that creature is two or more sizes bigger than both.
- Only the best counts. The fallen give no cover, nor does a creature sharing the attacker's or target's space.

## The minds
Stand-ins, kept plain on purpose, so the rules have something sensible to work on. In order:

- **Everyone** Stands first when prone. "Nearest" is by walking distance. No one thinks of cover. Fleeing: runs. Restrained: Escapes. Grabbed or immobilized: fights whom it reaches, else Escapes; the healer and the caster try to Escape first, once.
- **Flanking (all but Mindless, Simple and the caster):** takes a way to its foe that flanks when that costs no action more; already in reach, Steps into a flank if that leaves two Strikes, or in place of a third Strike.
- **Arriving together (every monster above Mindless):** when it can't Strike this turn and a friend is still on the way too, it stops 30 feet short of the foes (less for the slow). With a friend in the fight already, or no friend, it goes, even with three Strides.
- **In place of a third Strike**, the first of these that is open: keeping a hold, Raising a Shield, Demoralize, Retching, a Push it has just earned. A third Strike when none is.
- **An area power:** when it catches two foes or more and no friend, from where it stands or one Stride away.

| Monster's mind | Whom it goes for | How it fights | Avoids a known Reactive Strike |
|---|---|---|---|
| Mindless | the nearest, fallen or not | Strikes until its actions are gone; only follow-ups that are free; an area whenever it catches one foe, friends or no | never |
| Animal | the foe its pack hurt last while that one is up, else the nearest, fallen or not | flanks; uses all its follow-ups; may go on squeezing a fallen one | never |
| Simple | the nearest standing | its biggest attack every time; no flanks | no |
| Cunning | the one likeliest to drop (below half HP, then hurt, then fresh), less what it costs to get there | flanks; Demoralizes; Trips with a weapon made for it | Steps out first |
| Trained tactician | as Cunning, but its side shares one target, and a healer or caster it can reach comes first | as Cunning | Steps out first |

Above Animal, nobody Strikes or squeezes the fallen while someone it can get nearer to stands.

- **Front-liner:** goes for the nearest foe if it can still Strike when it gets there (two Strides at most); else takes one Stride, Raises its shield and stops.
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
7. **Reactions before one's first turn.** Played: none. The book leaves it to the GM.
8. **A limb that holds someone.** Played: it can Strike only that one, and lets go of a fallen one to Strike another. The other reading: a creature with several such limbs (two claws, one entry) still has one free.
9. **Critical failure on a Grapple.** Played: the grappler falls prone. The book lets the target choose to grab it instead.
10. **Push with a listed distance, on a critical success.** Played: the longer of 10 feet and the listed distance. The other reading: twice the listed distance.
11. **Pushing someone a third creature holds.** Played: a check against the holder's Fortitude DC, as forced movement against a hold. The other reading: it simply moves and the hold ends.
12. **Who is in an area.** Played: a square counts when its middle is inside the shape, as Foundry does. The book's templates count squares 5-10.
13. **Creatures as cover against an area.** Played: lesser cover gives nothing to Reflex. The other reading: standard cover from a very big creature does.
14. **Persistent damage on the dying.** Played: raises dying by 1, like any damage.
15. **A monster's Escape with an unarmed attack.** Played: the bonus of its best melee Strike that isn't a weapon, if better than Athletics or Acrobatics.
16. **Demoralize with no shared language.** Played: -4, and heroes and monsters share only what their cards list.

## The files
`cards.mjs` reads stat blocks, `powers.mjs` reads area powers and Constrict from their text, `rules.mjs` holds the rules' numbers, `engine.mjs` plays a fight, `maps.mjs` and `lineup.mjs` set one up from its seed, `brains.mjs` chooses, `referee.mjs` stops a fight that breaks a rule, `plancheck.mjs` asks the module's `checkPlan`, `sum.mjs` adds results up.
