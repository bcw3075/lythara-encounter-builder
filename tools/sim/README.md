# The fight simulator

Plays small Pathfinder 2e fights in plain Node, thousands a minute, with no Foundry. It is for looking at how coded minds play many different monsters, and for running the module's own plan check on every turn they choose. It is test code: it isn't in the module's zip and changes nothing in play. It has its third tier of rules (S3): saves, conditions, Athletics actions, reactions and area powers (S2); weapon traits, saves that ride on a Strike, afflictions, powers at one creature, auras and spells (S3).

**What it can't tell you:** anything about Foundry itself (cards, windows, conditions landing, speed at the table), or whether play is clever or fun. Its rules have been compared with eight fights recorded in Foundry (`compare.mjs`; what that settled, and what those fights never tested, is below): treat its win rates as a warning light only. **Nor does it say how these creatures, or real players, would play: both sides are run by plain stand-in minds** (below).

## Running it
Node 22, no packages. From the repo's top folder:

- `node tools/sim/fetch.mjs` downloads PF2e's public creature data into `data/` (git-ignored; do this once, and again when the release it is pinned to changes: now 8.7.2, commit `42040d8b`, named at the top of the file). `--from DIR` copies it from a folder instead. Never commit that data.
- `node tools/sim/test.mjs` runs its tests. The expected numbers were worked out by hand from the rules; a failing test means the engine is wrong, not the number.
- `node tools/sim/run.mjs --fights 100000 --seed 1 --procs 4` plays that many fights and prints one summary: who won, what each kind of mind did, what the module's plan check refused and why (with seeds), and which unplayed powers were met most. `--level` is the party's level; only 1 works so far (below). `--no-check` leaves the plan check out and is about three times faster. `--sums` leaves the times out, so two runs can be compared. `--sharp` plays heroes who think ahead, `--no-creature-cover` leaves out the cover that creatures in the way give (both below); `replay.mjs` takes the same two.
- `node tools/sim/replay.mjs --seed 7` plays one fight again in plain English. `--check` adds what the plan check says; `--round 2` stops after round 2.
- `node tools/sim/cover.mjs` counts what is played and not played over all creatures, and by level how many have all their **key** powers played: Strikes, spells, and whatever deals damage, asks for a save, gives a condition or moves a creature. `--name "Wolf"` shows one.

The same seed always gives the same fight, however many processes share the work, as long as the creature data and the simulator are the same. The two options change fights as well; the summary names them. Every summary names both of these: the data's version and commit (from `data/pf2e/SOURCE.txt`) and `VERSION` in `sum.mjs`, which is raised by hand with any change that can alter a fight.

**Budgets and levels.** Each seed draws a Low (60), Moderate (80) or Severe (120 XP) budget for four heroes, with 20, 20 or 30 XP more or less for each hero more or fewer (GM Core, "Encounter Budget"); results are given for each. The party is level 1. Party levels 2 to 5 wait for real hero data: level 1 stand-ins with bigger numbers would not be honest.

## What is played
- **Tier 1.** Initiative; three actions; Stride, Step, Stand, Crawl, reload; Strikes with the attack penalty, reach, range steps, degrees of success, damage by type, critical hits with deadly and fatal; immunities, weaknesses and resistances; HP, dying, wounded, recovery checks, nonlethal knock-outs; prone, off-guard, flanking, cover; difficult ground, walls, the 5-10 diagonal count, big creatures; fallen creatures (one may stop in the square of an unconscious one of its own size or smaller; who wakes under someone must Crawl out before Standing); thrown weapons counted by the quantity on the stat block. Sneak Attack, Pack Attack, All-Around Vision, a zombie's slowness.
- **Saves**, with degrees, and basic saves. Cover adds its bonus to Reflex against an area.
- **Conditions**, each with its published numbers and ending: frightened, sickened (Retch), clumsy, enfeebled, stupefied, drained, off-guard, grabbed, restrained, immobilized, slowed, stunned, fleeing, persistent damage; and since tier 3 fatigued, dazzled, paralyzed, a penalty to Speed, and four bonuses (attack, damage, AC, saves). Deafened changes nothing here.
- **The referee** keeps its own record of reactions, raised shields, conditions with a time or an end of their own, holds, persistent damage, actions lost to slowed and stunned, and since tier 3 of each affliction's stage and time, how often each spell was cast, who is immune to which aura or power and until when, which power hasn't come back yet, a grip that Disarm loosened, and the free Strike a charge gives. After every action and every end of a turn it compares that record with the engine's state, and stops the fight where they differ. `test.mjs` plants faults to prove it notices. The engine tells it what happened, so an event the engine never tells of is beyond it.
- **Following a hit:** Grab, Knockdown, Push and their Improved forms; keeping a hold; Constrict. One limb, one hold: a limb that grabs someone else lets go of the first.
- **For anyone:** Trip, Grapple, Shove, Escape, Demoralize, with the skill modifiers on the card.
- **Reactions:** Reactive Strike (one tied to a Strike, as "Tail Only", uses that Strike) and Shield Block, with Raise a Shield.
- **Area powers read by rule** from their own text and fields, never by name (`powers.mjs`): 82 played, 72 in part (`cover.mjs` has today's count). A sentence with rules in it that the reader can't account for makes the power "part", and so does a thrown or consumable one with no limit stated; one it can't do honestly at all (a requirement, a cost to itself, Strikes or moves inside it, something that happens later) makes it "not".

### Tier 3, one line a rule
Read from the creature's own item data, never by its name. (memory) marks what rests on memory of the book, as the rules site can't be reached from here; those are under "Rules still to confirm" too.

*Weapons*
- **Versatile:** the type that hurts this target most. **Concussive:** the weaker of its resistances to piercing and bludgeoning.
- **Sweep:** +1 when this weapon was already swung at someone else this turn. **Backswing:** +1 after a miss with it. **Forceful:** +1 damage a die on the second attack, +2 on later ones. **Backstabber:** +1 against the off-guard. **Volley:** -2 within its distance.
- **Two-Hand:** the bigger die, all fight long, for a creature with no shield. **Parry:** +1 AC for an action. **Splash:** to the target also on a miss, not on a critical miss, and to all next to it; not doubled.
- **Disarm:** a success gives -2 to attacks with the weapon until its owner takes a new grip (an action); a critical success drops it.

*Riders, afflictions, one target, auras*
- **A save that comes with a hit:** rolled after the damage, when the Strike lists it or the ability's text names the Strike.
- **An affliction:** a save at exposure; failure stage 1, critical failure stage 2. At the end of each turn in which a stage has run its length, another: critical success two stages down, success one down, failure one up, critical failure two up. Stage damage at each arrival. It ends below stage 1 or at its longest duration. Poisoned again: that many stages on; a disease already there: no new save. "Virulent": two successes for one stage. With an onset, nothing comes in the fight.
- **A stage's conditions** go with the stage; frightened, sickened, drained and stunned end by their own rules.
- **One target:** in range, line of effect, and what it requires (one it holds; a Strike that has just hit). "Temporarily immune" is kept for its time.
- **An aura:** a save on entering, on being brought into it, and at the start of a turn in it, as its text says; only foes are asked. **Stench:** failure sickened 1, critical failure slowed 1 as well while sickened; free of it, immune for a minute to every stench. **Frightful Presence:** frightened 1, 2 or 4, then immune for a minute.
- **More against some:** extra damage or off-guard against those held, prone, frightened, bleeding, in difficult ground or not yet acted; "once a round"; a named prey. **Bravery:** a success against fear is critical, frightened is 1 less.
- **Incapacitation:** by the creature's level for its abilities, by twice the spell's rank for a spell.

*Spells* (`spells.mjs`)
- **Rank and number:** cantrips and focus spells at half the caster's level, rounded up; cantrips and "at will" without limit; prepared spells as often as prepared, spontaneous ones from shared slots, innate ones as often as listed, focus spells by the focus pool.
- **A spell with a save** is read as an ability is; **a spell attack** uses the caster's own number, is stupefied's to lower, adds to the attack penalty and is answered like a ranged attack.
- **Manipulate** in reach of a Reactive Strike is answered, and a critical hit there loses the spell. The slot is gone either way.
- **By their own entry:** Heal, Harm, Soothe, Force Barrage, Shield (+1 AC, stops one blow, then gone), Guidance, Courageous Anthem, Protection, Sure Strike (the next attack rolled twice), Command (one action lost, all on a critical failure); Rallying Anthem, Bless and Heroism in part.

*Moves*
- **Reach 0:** a Tiny creature or a swarm may stand in anybody's square, never two such in one; it must be there to bite. **Swarm bites:** all foes in its space.
- **A Stride (or two) and a Strike in one** ("Pounce", a charge): the Strike counts for the attack penalty.
- **Trample:** up to twice its Speed in a straight line over foes small enough, each once, basic Reflex; it must end where it can stand.

## What is not played
- Spells that are sustained, cast as a reaction, or that charm, hide, summon, build walls or change the ground (the commonest: Charm, Invisibility, Laughing Fit, Translocate, Darkness); reactions but the two above; confused, controlled, blinded, concealed, hidden and invisible; light, flying and swimming. Troops, objects that another creature controls, creatures that can't walk, and creatures with no Strike or bite the simulator can use are not put in fights; `cover.mjs` counts them.
- **"Set aside"** is a verdict of its own, next to played, part and not: what is no fight power (Light, Detect Magic), takes minutes to cast, or has nothing to work on here (water, sunlight, falling, a dispelling when the heroes cast nothing that lasts). `cover.mjs` counts those apart, and they don't hold a creature back.
- The 5-foot Stride of a critical Escape. Grapple, Shove and Disarm as actions of their own work in the engine, but no mind chooses them.
- A few Strike traits (ranged trip, tethered and the like): the Strike is "part" and names them.
- Taking Cover and greater cover, moving through creatures three sizes apart.
- Each creature's card lists its unplayed powers. **Most creatures have some**: 169 of 763 have every key power played (123 of 311 at levels -1 to 3, 42 of 219 at 4 to 7, 4 above), and 230 at least in part. Read any result beside `cover.mjs`. A Strike that carries rule elements (extra dice for a two-handed grip and the like) is marked "part", with their kinds named: only a rune or a material given that way is read.
- **What PF2e adds to a Strike** since 8.x is worked out as the system does (`strikesOf` in `cards.mjs`): the property runes and material of the weapon it is made from; runes, materials, traits and extra dice that an ability's rule elements always give; the Strikes of the shape a creature stands in. Not read: a rune's critical effect, any rune not in the table there (keen, fearsome), dice only on a critical hit or against some, and whatever hangs on a switch. The Strike names each. A Strike with a "thrown" trait is the throw only; the swing is another item.
- Weapons aren't dropped by the fallen, ammunition doesn't run out, and nobody throws the last of a weapon it also fights with. Where the data gives no quantity, a thrown Strike is marked "part: thrown without limit".
- The four heroes (`heroes.data.mjs`) are plain level 1 stand-ins, not real characters. **They win about 98 fights in 100 here**, so the win rate says little about how hard a budget is.

## The plan check
Every monster's plan goes to the module's `checkPlan`. A plan with Demoralize, Trip, a parry, a charge, Trample, or an Escape from an effect nobody holds is counted as "context not built": the module has no such step, or none this file builds. Four kinds of refusal are known, two of them from routes: the module picks another route to the same square and counts its diagonals differently (a Stride "more than its Speed", a Step that "counts as 10 ft"); and it treats fallen bodies as in the way ("another creature is at", "no way to"). From tier 3: a swarm bigger than Tiny may not enter a foe's square there ("no way to").

## Cover: the test used
An approximation; Foundry's own cover comes from its walls and from modules and may differ. If no line of effect is open, there is no attack at all. Otherwise one line is drawn from the middle of the attacker's space to the middle of the target's:

- It touches a wall's square or a trunk's, even at an edge or corner: standard cover, +2 AC. **Within the attacker's reach** (5 feet at least) an edge or corner is not enough: it must cross the inside of the square.
- **A creature in the way gives lesser cover**: +1 AC when the line runs through the inside of the space of a creature that is up; standard if that creature is two or more sizes bigger than both. The fallen, and a creature sharing the attacker's or target's space, give none. `--no-creature-cover` leaves creatures out.
- Only the best counts.

## The minds
Stand-ins, kept plain on purpose, so the rules have something sensible to work on. In order:

- **Everyone** Stands first when prone. "Nearest" is by walking distance. No one thinks of cover. Fleeing: runs. Restrained: Escapes. Grabbed or immobilized: fights whom it reaches, else Escapes; the healer and the caster try to Escape first, once.
- **Flanking (all but Mindless, Simple and the caster):** takes a way to its foe that flanks when that costs no action more and leaves the Strike, counted in moves as they are really laid; already in reach, Steps into a flank if that leaves two Strikes, or in place of a third Strike.
- **Arriving together (every monster above Mindless):** when it can't Strike this turn and a friend is still on the way too, it stops 30 feet short of the foes (less for the slow). With a friend in the fight already it goes, even with three Strides.
- **Alone (every monster above Mindless):** it doesn't spend a whole turn to arrive spent. When it can't Strike this turn it goes only so far as leaves it two moves for the turn in which it Strikes, and keeps the actions over. From more than five moves away that is still three Strides.
- **Shooting:** whoever has both a ranged Strike and a melee one compares what the turn is worth shooting from here with walking in. A shooter beyond its first range increment first makes one move to within it when that leaves two attacks. Nobody shoots at -11 or worse while something better is open.
- **In place of a third Strike**, the first of these that is open: keeping a hold, Raising a Shield, Demoralize, Retching, a Push it has just earned. A third Strike when none is.
- **An area power:** when it catches two foes or more and no friend, from where it stands or one Stride away. On a single foe: when its likely damage beats the best Strikes the same actions would buy (Mindless: always).
- **What is aimed at one creature** (a spell, a gaze, a croak): each use is weighed as damage: what it deals on average, plus a guess at what its conditions are worth. It is used when that beats the best Strikes the same actions buy, walking up included. With nobody in range it takes one Stride nearer, if that leaves the actions.
- **A limited power** (a slot, or one that has to come back): Cunning and Trained tacticians keep it from a foe under a quarter of its HP.
- **Casting beside a known Reactive Strike:** Cunning and above Step out first when that leaves the actions for the spell, else do something else.
- **After a hit**, what may only follow a hit, when it is worth more than the next Strike.
- **Friends:** heals one under half its HP; gives a bonus when a foe is within 30 feet of whoever gets it.
- **Before two Strikes, in place of a third:** names its prey; casts Sure Strike.
- **A swarm** goes onto its foe and bites until its actions are gone.
- **A charge** when nobody is in reach and it brings the Strike there. **Trample** over two or more, or over one when that is worth more than its Strikes.
- **Demoralize:** of the heroes, the one up with the best Intimidation, with an action to spare; of the monsters, Cunning and above. A foe who shares a language comes first; the others are tried at -4.
- **Heroes and Reactive Strike:** the stand-ins are "ordinary" and don't Step out of the reach of a foe seen to use it. "Sharp" ones (`--sharp`) do, as Cunning monsters do.

| Monster's mind | Whom it goes for | How it fights | Avoids a known Reactive Strike |
|---|---|---|---|
| Mindless | the nearest, fallen or not | Strikes until its actions are gone; only follow-ups that are free; an area, a power at one foe or a Trample whenever it can, friends or no; charges | never |
| Animal | the foe its pack hurt last while that one is up, else the nearest, fallen or not | flanks; uses all its follow-ups (its venom comes with its bite); pounces; powers by their worth; squeezes a fallen one only while nobody who stands is in its reach | never |
| Simple | the nearest standing | its biggest attack every time; no flanks; powers and spells by their worth, spent on anyone, cast where it stands | no |
| Cunning | the one likeliest to drop (below half HP, then hurt, then fresh), less what it costs to get there | flanks; Demoralizes; Trips with a weapon made for it; powers and spells by their worth, limited ones not on a foe nearly down | Steps out first, before a spell too |
| Trained tactician | as Cunning, but its side shares one target, and a healer or caster it can reach comes first | as Cunning | Steps out first, and its whole way keeps clear when it can |

Above Animal, nobody Strikes or squeezes the fallen while someone it can get nearer to stands.

- **Front-liner:** goes for the nearest foe if it can still Strike when it gets there (two Strides at most); else takes one Stride, Raises its shield and stops.
- **Skirmisher:** the same, going up to two Strides for a flank, and never ends more than one Stride nearer to the foes than the nearest front-liner, unless a foe is in its reach already.
- **Healer:** heals the dying, then anyone under half HP. Fights once a front-liner is next to a foe, or when a foe within one Stride is as near to it as to the front-liner; else follows one Stride at a time, 5 feet or more behind the front-liner.
- **Caster:** keeps 30 feet away when it can, and casts; with no one in sight and range it follows as the healer does.
- With no front-liner up, the first of skirmisher, healer and caster still up leads in that place.

## Rules still to confirm
Played one way for now, each to be settled against Foundry or the book. Those marked (test) have a test named "reading to settle against Foundry".

1. **Wounded while already dying** (test). Played: hurt while dying, or failing a recovery check, raises dying by 1 (2 on a critical); wounded was added only when it was knocked out. The other reading: wounded is added again every time dying rises, so a hero at dying 2, wounded 1 who is hurt goes to dying 4 and dies.
2. **Weakness to what a weapon carries (holy, silver)** (test). Played: once for each hit. The other reading: once for each type of damage in the hit.
3. **Bodies bigger than the mover.** Played: a dead creature holds no square, whatever its size; an unconscious one bigger than the mover does. The book lets a creature share the space of a dead or unconscious one of its size or smaller, and leaves bigger bodies to the GM. The module's plan check counts every body it sees as in the way, so it refuses some moves played here.
4. **A line that only grazes a wall or trunk, beyond reach.** Played: standard cover. The book says "passes through".
5. **Nonlethal blows at someone knocked out and not dying.** Played: they don't start it dying.
6. **A Strike PF2e marks as ranged with no range in its data** is not played.
7. **Reactions before one's first turn.** Played: none. The book leaves it to the GM.
8. **Critical failure on a Grapple.** Played: the grappler falls prone. The book lets the target choose to grab it instead. (`compare.mjs` accepts either.)
9. **Push with a listed distance, on a critical success** (test). Played: the longer of 10 feet and the listed distance. The other reading: twice the listed distance.
10. **Pushing someone a third creature holds.** Played: a check against the holder's Fortitude DC, as forced movement against a hold. The other reading: it simply moves and the hold ends.
11. **Who is in an area.** Played: a square counts when its middle is inside the shape, as Foundry does. The book's templates count squares 5-10.
12. **Cover against an area** (test). Played: standard cover from a wall or trunk adds its +2 to Reflex. Lesser cover, from a creature, gives nothing to Reflex.
13. **Persistent damage on the dying.** Played: raises dying by 1, like any damage.
14. **A monster's Escape with an unarmed attack.** Played: the bonus of its best melee Strike that isn't a weapon, if better than Athletics or Acrobatics.
15. **Demoralize with no shared language.** Played: -4, as the action's own text says, and heroes and monsters share only what their cards list.
16. **Persistent damage inside a basic save** (test). Played: halved and doubled with the rest. The other reading: it stays whole.

From tier 3, all from memory unless a recording is named:

17. **Two-Hand:** gripped in both hands the whole fight; no action to change grip.
18. **Sweep and Backswing** look at earlier attacks with the same weapon only.
19. **Auras ask only foes.** Some texts say "each creature".
20. **An affliction's save comes at the end of its victim's own turn** (seen in the recorded fights), the first at the hit. Its longest duration counts those same turns. A disease one already has asks no new save.
21. **Virulent:** two successes in a row for one stage; a critical success one stage.
22. **Drained, stunned, sickened and frightened from a stage** outlast the stage.
23. **Dazzled:** a flat 5 for every attack or one-target power. **Paralyzed:** no actions, off-guard. **Speed** never falls under 5 feet.
24. **Command** always orders the target to stand still. **Guidance** once a fight for each; **Shield** gone once it has stopped a blow.
25. **A shield of force** stops 5 damage, 5 more every two ranks.
26. **Sharing a square:** anything Tiny and any swarm may enter a foe's; the heroes can't enter theirs. The module lets only Tiny ones in, so it refuses a bigger swarm's plan.
27. **Trample** here is one straight line, isn't an attack and adds nothing to the attack penalty.
28. **Escaping an effect that immobilizes** is possible only where the text gives a DC to Escape.
29. **A spell answered by a Reactive Strike** is lost only on a critical hit, with its actions and its slot.

## Settled against Foundry
Seen in eight recorded fights (PF2e 8.7.2, with PF2e Visioner 8.15.7), compared with `compare.mjs`:

- **A limb that holds someone may Strike someone else**, and the hold goes on.
- **A creature in the way gives lesser cover**, +1 AC. This file first said it gives none, from a single fight: that was wrong. In that world the cover comes from PF2e Visioner; its numbers agree with the book but for one case: it leaves out a big creature whose middle lies too far off the line. The simulator keeps to the book there, and `compare.mjs` gives that difference a reason of its own.
- **Grab on someone already held** keeps the hold with no roll.
- **Mindless creatures and constructs** have the immunities their trait brings (mental; bleed, poison, spirit, vitality, void and several conditions), though the public data doesn't list them on the stat block. (A mindless one was met; for constructs this rests on PF2e's own code, as none was.)

**Never seen in those fights, so not settled:** a range penalty, fatal, an unconscious target's AC, a sickened target's AC. Seen once or twice only: deadly, flanking, Shield Block, Sneak Attack, damage at a weakness or resistance.

**The creature data is that of the release the fights were recorded on**, PF2e 8.7.2 (`fetch.mjs`; the public repository's `master` is older, 6.12.4). A world on another release may have other numbers; `compare.mjs` reports such a stat block as a difference.

### Reading what compare.mjs says
- "agree", "differ" and "can't judge" are counted for each check. "onTrust" is what came from the record itself: a hero's own numbers, the choice to block with a shield, a condition an aura put on someone between two looks at the table.
- A creature that isn't in the data is played from what the record has of it; its stat block and skills stay unjudged.
- "rulesMet" and "rulesAgreed" say how often each rule came up and how often the card then agreed. A rule at 0 is untested, not right.
- A hero's own turn is recorded only at its start and end. Where a square in between would explain a card, it isn't judged.

## The files
`cards.mjs` reads stat blocks, `powers.mjs` reads powers, riders, afflictions and auras from their text, `spells.mjs` reads spells, `rules.mjs` holds the rules' numbers, `engine.mjs` plays a fight, `maps.mjs` and `lineup.mjs` set one up from its seed, `brains.mjs` chooses, `referee.mjs` stops a fight that breaks a rule, `plancheck.mjs` asks the module's `checkPlan`, `sum.mjs` adds results up, `compare.mjs` holds the rules against a fight recorded in Foundry.
