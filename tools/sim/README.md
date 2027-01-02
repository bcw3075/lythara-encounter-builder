# The fight simulator

Plays small Pathfinder 2e fights in plain Node, tens of thousands a minute, with no Foundry. It is for looking at how coded minds play many different monsters, and for running the module's own plan check on every turn they choose. It is test code: it isn't in the module's zip and changes nothing in play. It has its fourth tier of rules: saves, conditions, Athletics actions, reactions and area powers (S2); weapon traits, saves that ride on a Strike, afflictions, powers at one creature, auras and spells (S3); four real heroes at levels 1, 3 and 5, with their feats, spells and minds (S4).

**What it can't tell you:** anything about Foundry itself (cards, windows, conditions landing, speed at the table), or whether play is clever or fun. Its rules have been compared with eight fights recorded in Foundry (`compare.mjs`; what that settled, and what those fights never tested, is below): treat its win rates as a warning light only. **Nor does it say how these creatures, or real players, would play: both sides are run by coded minds, and the heroes are four fixed builds** (below).

## Running it
Node 22, no packages. From the repo's top folder:

- `node tools/sim/fetch.mjs` downloads PF2e's public data (creatures, classes, feats, spells, equipment) into `data/` (git-ignored; do this once, and again when the release it is pinned to changes: now 8.7.2, commit `42040d8b`, named at the top of the file). `--from DIR` copies it from a folder instead. Never commit that data.
- `node tools/sim/test.mjs` runs its tests. The expected numbers were worked out by hand from the rules; a failing test means the engine is wrong, not the number.
- `node tools/sim/run.mjs --fights 100000 --seed 1 --procs 4` plays that many fights and prints one summary: who won, what each kind of mind did, what the module's plan check refused and why (with seeds), and which unplayed powers were met most. `--level` is the party's level: 1, 3 or 5; without it each seed picks its own (below). `--no-check` leaves the plan check out and is about half as fast again. `--sums` leaves the times out, so two runs can be compared. `--sharp` plays the "sharp" heroes, `--no-creature-cover` leaves out the cover that creatures in the way give (both below); `replay.mjs` takes the same two, and `--level`. `--no-score` leaves the play score out (about a sixth faster). `--table FILE` gives the monsters another table of numbers, `--shuffled` gives all monsters of a fight one Mind drawn from the seed, whatever they are by nature (for testing the guesser below); `replay.mjs` takes both.
- `node tools/sim/replay.mjs --seed 7` plays one fight again in plain English. `--check` adds what the plan check says; `--round 2` stops after round 2; `--score` marks each fault of play and each waste where it happens.
- `node tools/sim/duel.mjs --a FILE --b FILE --fights 20000` plays the same seeds with two tables (either left out: the default) and prints every score and the win rate side by side, with the noise floor. `--all` prints those that don't differ too. It takes `--packet`, `--settings` and `--party-plan` like `run.mjs`.
- `node tools/sim/duel.mjs --heroes-a ordinary --heroes-b sharp --party-plan --packet --settings all --fights 40000` holds two parties against each other on the same seeds: by threat level and by party level what became of them and what they spent, then their wastes and named faults, all with the noise floor. `--hero-table-a FILE` and `--hero-table-b FILE` change a side's numbers.
- `node tools/sim/duel.mjs --fall-back --party-plan --packet --settings all --fights 40000 [--sharp]` plays every fight in which the heroes fell back once more on the same dice with that forbidden, and says by threat level how many of those they would have won or lost, and how many heroes came out alive each way.
- `--party-plan` lets the heroes play by a party plan ("The party plan", below), `--hero-table FILE` changes its numbers, `--faults` counts the heroes' named faults (`FAULTS` in `score.mjs`), with the plan or without. Without the three, every sum is what it was before them. `replay.mjs` takes the first two and then writes the plan out whenever it changes.
- `node tools/sim/cover.mjs` counts what is played and not played over all creatures, and by level how many have all their **key** powers played: Strikes, spells, and whatever deals damage, asks for a save, gives a condition or moves a creature. `--name "Wolf"` shows one; `--heroes` lists the four heroes' feats and spells with a verdict each.

- `--settings all`, or some of `gap,exit,guard,starts,ends` with commas between, gives fights a setting ("The settings", below); `all+help` adds the sixth, `help`, which is not in `all` (`all+carved`: its first build); and `--score2` keeps the second score; `replay.mjs` takes `--settings` too and draws the way out (E), the guarded square (G) and the gap (=). Without the two, every sum is what it was before they existed.

- `--packet` (`run.mjs`, `replay.mjs`): each monster knows only its packet, in the module's own shape, and its fight memory ("What a monster knows with --packet", below). Without it every sum is what it was before the switch existed.
- `--natures` (with `--packet`; `run.mjs`, `replay.mjs`, `duel.mjs`; `duel.mjs --natures-b` puts it in B only): each creature that has a written nature plays by it and holds one intent across its turns ("The natures", below). Every other creature plays as before but for one thing: it gives up by the table for its kind ("Morale", below). Every fight without the switch is as before.
- `--mistakes` (with `--natures`; `run.mjs`, `replay.mjs`, `leaks.mjs`; `duel.mjs --mistakes-b` puts it in B only): creatures make named mistakes, each from a cause they could see ("Named mistakes", below). Every fight without the switch is as before.
- `--bands` (with `--natures`; `run.mjs`, `replay.mjs`, `leaks.mjs`; `duel.mjs --bands-b` puts it in B only): a band's leader gives one order a round, and each member who heard it leans to it by its Discipline ("The band's shared focus", below). Every fight without the switch is as before.
- `--flying` (`run.mjs`, `replay.mjs`, `duel.mjs`, `leaks.mjs`; `duel.mjs --flying-b` puts it in B only; meant for `--packet --natures`): those with wings fly ("Flying", below). **It is meant to be on**: it is a switch only so that earlier sums can be had again. Without it everybody walks and every fight is as before.
- `--natures-all` (with `--natures`; `run.mjs`, `replay.mjs`, `duel.mjs`, `leaks.mjs`, and `helpcost.mjs`, where natures are always on): natures are read from `natures/all/`, or from the folder named after the switch (`--natures-all FOLDER`: drafts that don't belong in the repository), one JSON a creature ("Natures in files", below). One of the first ten without a file there keeps its hand-made form; everybody else without one plays by the defaults for its kind. Without the switch every sum is what it was.
- `node tools/sim/natures/check.mjs FILE|FOLDER ...` tests drafts and says why each is refused; `node tools/sim/natures/ask.mjs --out DIR --all` writes the papers for an outside writer. Both need the data ("Natures in files", below).
- `node tools/sim/bandcost.mjs --fights 20000` plays the same seeds (mistakes on, `--no-mistakes` without) with bands off and on: the orders by Discipline, the share of Strikes on one foe, flanks, and what it costs by Mind and by budget, with the luck.
- `node tools/sim/errcost.mjs --fights 20000` plays the same seeds with mistakes off and on: how often each shows beside its band, and what they cost by Mind and by budget, with the luck.
- `node tools/sim/natures/measure.mjs --fights 40000` plays the same seeds with natures off and on and counts, for each of the ten, how they behave, with the luck beside each number. `node tools/sim/leaks.mjs --fights 20000 --settings all --natures` checks that they lean on nothing they can't know (every row must be 0).
- `node tools/sim/seen.mjs --fights 1000` (about nine minutes on four processes) asks whether each of the ten did what its nature says a watcher should see: every "What you should see" and "plays badly" line as a counter over the fight record, with the switches off, with `--natures`, with `--mistakes` too and with `--bands` too, and the luck. A number that stands for a vague word ("badly hurt", "near") is read at three values, and every item is asked in two families of line-ups; only where all agree is it called robust. It is written without a look at the minds, and no mind may read it or be tuned to it. `--only "Dire Wolf"` for one; `--json` for the sums, `--read FILE` to write them out again; `--show "Dire Wolf" --company kin --family B --seed 50000002 --natures` prints one of its fights (`replay.mjs` draws other line-ups). `node tools/sim/seen.test.mjs` tests it.
- `node tools/sim/leaks.mjs --fights 20000 --settings all` counts at how many of a monster's turns the brain without `--packet` would have done something else, had it not read one thing it couldn't know.

The same seed always gives the same fight, however many processes share the work, as long as the creature data and the simulator are the same. The two options change fights as well; the summary names them. Every summary names both of these: the data's version and commit (from `data/pf2e/SOURCE.txt`) and `VERSION` in `sum.mjs`, which is raised by hand with any change that can alter a fight.

**Budgets and levels.** Without `--settings`, each seed draws a Low (60), Moderate (80) or Severe (120 XP) budget for four heroes, with 20, 20 or 30 XP more or less for each hero more or fewer (GM Core, "Encounter Budget"); results are given for each. The party is level 1, 3 or 5: with `--level` as asked, else by a die of each seed's own, thrown for nothing else (`levelOf` in `lineup.mjs`), so seed 7 and seed 7 `--level` with that same level are one fight. Asked for another level, a seed is another fight. Levels 2 and 4 have no heroes written out.

**Who can be met** (again without `--settings`): creatures from two levels under the party to two over it (20, 30, 40, 60 and 80 XP), and three levels over (120 XP) only as a single foe, alone in its fight. That needs a severe budget with four heroes, or more heroes.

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
- **An aura that keeps the frightened so:** while a foe stands in it, its frightened doesn't fall below the number in the text. The save such an aura asks for as well is not played.
- **Construct armor:** its Hardness comes off all damage until the creature is under half its HP or a critical hit has damaged it; then the Hardness is gone and its AC is the lower one in its text. Any other Hardness is still counted as not played.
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

### Tier 4, the heroes, one line a rule
**For everyone, since tier 4:** a Step needs a Speed of 10 feet or more; slower, one square is a Stride.

Each number of each hero has its working beside it in `heroes.data.mjs`; `test.mjs` makes them again from PF2e's class, armour and weapon files.

- **Vicious Swing:** two actions, one Strike with one more weapon die, two attacks for the penalty. **Intimidating Strike:** two actions, frightened 1 when it deals damage, 2 on a critical hit. **Swipe:** two actions, one attack roll against two foes next to each other, damage rolled once (memory), two attacks for the penalty. **Sudden Charge:** two Strides and a melee Strike for two actions. **Flourish:** one a turn.
- **Sneak Attack:** extra dice against the off-guard, with agile, finesse and thrown weapons. **Surprise Attack:** in round 1 whoever hasn't acted is off-guard to it. **Twin Feint:** a Strike with each weapon, off-guard against the second. **Dread Striker:** the frightened are off-guard to it. **Deny Advantage:** flankers of its level or lower don't make it off-guard.
- **Nimble Dodge:** a reaction, +2 circumstance AC against one attack; with a shield up or cover only the difference counts.
- **Drawing:** a thrown dagger is gone, and the next takes an action to draw; with Quick Draw none.
- **Critical specialization** (memory): a sword leaves the target off-guard to the start of its owner's next turn, a knife 1d6 persistent bleed (and the item bonus). The fighter's always from level 5; the rogue's only against the off-guard.
- **Heal:** one action by touch, two at 30 feet with +8 a rank, three for all living in 30 feet, foes too. Against the undead, a basic Fortitude save; one use heals or harms, never both. **Healing Hands:** d10s. **Communal Healing:** one other gets the spell's rank in HP: the hurt friend in range with the least of its HP left.
- **The day's stores:** each prepared spell its own count, the font 4 (5 from level 5) Heals of the highest rank, one focus point. **Drain Bonded Item:** once, free, a prepared spell already cast is cast again.
- **"+1 status to all saves vs. magic"** on a monster counts against the heroes' spells.
- **The referee** keeps its own count of each store, the bonded item, flourishes and the Strikes an activity gives, and works out for itself whether a Sneak Attack had its reason (flanking by its own geometry). `test.mjs` plants a slot used twice, a font's Heal too many, a focus point from nowhere, an item drained twice and a Sneak Attack with no off-guard; each stops the fight.

## What is not played
- Spells that are sustained, cast as a reaction, or that charm, hide, summon, build walls or change the ground (the commonest: Charm, Invisibility, Laughing Fit, Translocate, Darkness); reactions but the two above; confused, controlled, blinded, concealed, hidden and invisible; light, swimming, and flying unless `--flying`. Troops, objects that another creature controls, creatures that can't walk, and creatures with no Strike or bite the simulator can use are not put in fights; `cover.mjs` counts them.
- **"Set aside"** is a verdict of its own, next to played, part and not: what is no fight power (Light, Detect Magic), takes minutes to cast, or has nothing to work on here (water, sunlight, falling). `cover.mjs` counts those apart, and they don't hold a creature back.
- The 5-foot Stride of a critical Escape. Grapple, Shove and Disarm as actions of their own work in the engine, but no mind chooses them.
- A few Strike traits (ranged trip, tethered and the like): the Strike is "part" and names them.
- Taking Cover and greater cover, moving through creatures three sizes apart.
- Each creature's card lists its unplayed powers. **Most creatures have some**: 168 of 763 have every key power played (122 of 311 at levels -1 to 3, 42 of 219 at 4 to 7, 4 above), and 229 at least in part. Read any result beside `cover.mjs`. A Strike that carries rule elements (extra dice for a two-handed grip and the like) is marked "part", with their kinds named: only a rune or a material given that way is read.
- **What PF2e adds to a Strike** since 8.x is worked out as the system does (`strikesOf` in `cards.mjs`): the property runes and material of the weapon it is made from; runes, materials, traits and extra dice that an ability's rule elements always give; the Strikes of the shape a creature stands in. Not read: a rune's critical effect, any rune not in the table there (keen, fearsome), dice only on a critical hit or against some, and whatever hangs on a switch. The Strike names each. A Strike with a "thrown" trait is the throw only; the swing is another item.
- Weapons aren't dropped by the fallen, ammunition doesn't run out, and nobody throws the last of a weapon it also fights with. Where the data gives no quantity, a thrown Strike is marked "part: thrown without limit".
- **Of the heroes:** hero points; potions, scrolls, wands, staves and talismans; First Aid, Battle Medicine, Aid, Hide and Recall Knowledge; Reach Spell, Directed Channel, Stabilize (a verdict "not" on their cards). They change no weapon, drop nothing, and don't Delay or Ready. The fall of the day isn't played: every fight starts fresh, so nobody saves a slot for the next one.
- **The heroes win about 99 fights in 100** (severe: 96 to 98), so the win rate says little about how hard a budget is; heroes dropped a fight says more.

## The settings (`--settings`)
Five switches, off unless asked for. Each is drawn from the seed by dice of its own, so switching one on moves nothing else the seed decides (a seed that gets a gap gets that map and new places on it; one that gets another budget gets other foes). **They only make things possible.** With `--natures` monsters leave, yield and guard; without it no monster's mind knows of them.

- **gap** (one seed in four): a belt across the map with one opening, one or two squares wide: a wall of rock ("pass"), or trees that stop a creature but not a shot ("hedge"). Not with a creature three squares wide: it couldn't get through, and squeezing isn't played.
- **exit** (three in four): squares of the map's edge from which one can leave: behind the monsters, behind the heroes, or on every side; in rooms, a doorway in the outer wall. The action is `LEAVE`, the module's flee step: at the end of a move of its own onto such a square it costs nothing more, from a stand one action. It leaves a square, so Reactive Strike answers it. Not while grabbed, restrained or immobilized. Who has left is "away": alive, with its HP, out of everyone's reach. Heroes leave the same way.
- **guard** (two in five): a den or a hoard on the monsters' ground, or the gap itself; in half of these with a band the leader is marked as guarded as well. Marked and counted, nothing more.
- **starts**: half alert, else hidden, unaware or asleep, the whole side alike.
  - *Hidden:* Stealth for initiative; heroes are off-guard to its first attack; any act but a Step ends it. Left out: the flat check to strike it, not knowing where it is, Sneak, whether there is anything to hide behind.
  - *Unaware:* its weapon is put away. The engine has it draw first, one Interact, because no mind knows how. Left out: starting out of sight. For a creature that fights with teeth it is the same as alert.
  - *Asleep:* prone, off-guard, -4 to AC and Reflex, no turns, no reactions, weapon put away. It wakes by damage that leaves it HP, by healing, or by Perception at the start of its turn: DC 10 once there is a fight to hear, before that the foes' lowest Stealth DC. Left out: a friend waking it, and that a sleeper can't be frightened by words. The undead and constructs don't sleep; they are unaware.
- **help** (not in `all`; asks for `exit` too): is there anybody to fetch, and how near? "Help needs to be near by and highly depending on the situation." (`NEARBY`, `others` in `lineup.mjs`; all first guesses.)
  - *Whose place it is.* Only monsters on ground of their own have others near by: the fight is in rooms, or they guard something, or they were asleep or unaware as it began. A band under way has nobody, nor has one alone. And there must be a way out that isn't only behind the heroes.
  - *How near.* Half of such places have somebody. In rooms: two in six the next room (there the round after the runner is out), one in six a short way off (two rounds). In the open the other way round.
  - *Who.* More of the kinds that are there, worth a third of the encounter's XP, at least one of them (so a pair brings half). They are **beyond the budget**: "that is the risk of letting them get away". Until somebody runs, the fight is the encounter as designed, on the very same dice as with `all`.
  - `all+carved` is the first build, for comparison only: a third of the encounter's own XP held back, three rounds off, in half of all fights with a way out.
- **ends** (two in five): Trivial (40 XP, 10 a hero more or fewer) and Extreme (160, 40), with foes from four levels under the party to four over, 12 at most. The three budgets between keep their foes, so creatures three and four under, and four over, are met only at the ends.

`YIELD`: a monster's, once a fight, with an action left; it ends its turn, its later turns pass, it takes no reaction and gives no flank. An enemy's blow ends it; lasting damage doesn't. The fight is over when all who are left on a side have yielded. **A mind that aims at one who has yielded is stopped by the referee** unless the creature's card says `noQuarter`. One who has yielded lets a foe walk through its space ("a willing creature"), though nobody ends a move there, and no mind takes it for a foe to go up to (since N5: before, one who yielded in a doorway could hold up both sides for good). `LIFT`: picking up an unconscious one beside it, no bigger than itself, if its Bulk by size is no more than 5 + Strength (doubled for each size over Medium): an Interact; the body goes along with its Strides. Left out: what the body wears, whether the carrier has a hand (or jaws) for it, carrying while encumbered, and dragging someone who is awake (by the rules a hold ends when the holder moves).

Followed from the module's own decisions: a flee ends on the outermost edge; only a monster yields, once; an enemy's blow ends it; the four starts with their gear, and the noise DC of 10; the guess of a band's leader. Different here: the engine lets go at the edge without asking (there is no GM); heroes may leave too (in the module a retreat is the GM's call); all monsters of a fight count as one band (the module has a band only where one is named); one start for the whole side.

## The plan check
Every monster's plan goes to the module's `checkPlan`. A plan with Demoralize, Trip, a parry, a charge, Trample, or an Escape from an effect nobody holds is counted as "context not built": the module has no such step, or none this file builds. Four kinds of refusal are known, two of them from routes: the module picks another route to the same square and counts its diagonals differently (a Stride "more than its Speed", a Step that "counts as 10 ft"); and it treats fallen bodies as in the way ("another creature is at", "no way to"). From tier 3: a swarm bigger than Tiny may not enter a foe's square there ("no way to"). From tier 4, once in 60,000 fights: a monster's three-action Heal that would heal heroes too.

## The play score (`score.mjs`)
**It asks how true a creature plays to what it is, not who wins.** The engine tells the scorer what each creature did; the scorer looks at the table itself. The brain never reads the scorer's rules, nor the scorer the brain's (a test looks). Each rule's words are in `score.mjs`.

- **Never-events**, for 1,000 turns, each with a limit that was written before the first count. The summary gives three seeds and rounds of each: `replay.mjs --seed N --round R --score` shows them.
- **Its own moves:** of the turns in which such a move was open and sensible by the scorer's own reading, the share in which it was made.
- **Waste** for 100 turns, for heroes by class too. This part is the nearest to "play to win": don't tune by it alone.
- **Told apart:** `told.mjs` guesses each creature's Mind from 24 plain counts of what it did, and prints a table of guesses. Chance is 20%. Without `--shuffled` it is helped by the creatures themselves: a Mindless one has other attacks than a tactician.

**True by construction**, so no evidence of good play: `avoids`, `flanksOnPurpose`, `flees`, `powerOnFallen`, `beyond` for the Mindless, and the own moves `nearest` and `onAndOn`. The brain has no way to do otherwise. Nearly so: `beyond` for Animals (9 in 43,362 turns, the three read had all walked to a better place for an area power) and `powerOnDoomed` (1 in 216,602). `staysHurt` is never asked: no creature in PF2e's data says when it flees. **Not played yet:** `runsWhenHurt` and `knowsItIsLost`; no mind flees by its own choice.

**One rule is in dispute with this file:** `fallenFirst` calls it a fault when a Mindless creature or an Animal hits someone fallen with a standing foe in reach. The table of minds above says "the nearest, fallen or not".

**The noise floor of a duel** is the biggest spread of that score among several ranges of seeds, all played with table A, and never less than three events. What differs by less is "not shown". It is a rough yardstick and leans to caution: both tables play the same seeds, so small true differences can hide under it.

## The second score (`score2.mjs`, `--score2`)
Counted facts, with no weights and no verdict on whether a creature should have wanted them. It reads only what the engine announces (`events.mjs`) and the fight's setting, and keeps its own picture of the table; no mind may read it (a test looks). What each count means is in `FACT` and `FIELD` in the file, with "(choice)" where the line is the writer's and not the rules'.

- **Morale,** by Mind and by threat: the share of fights in which a monster fled (a turn that attacked nobody and left, or ended 10 feet or more farther from the nearest standing hero; one driven off by fear counts too), got away, or yielded; and of the monsters that were **clearly outmatched**, how many fought to the death. Outmatched, at the start of a turn: the share of its own HP gone, the share of its side gone, .25 if a leader of higher level is out, and .25 if its last three attacking turns did no harm while it was hurt, together 1 or more, with at least as many heroes standing as monsters. This measure is a guess of its own and isn't the mind's sum.
- **What became of each creature,** by Mind: got away (how hurt, after how many of its side had died), yielded, died (last, held, cornered, with an open way out), heroes it dropped and then struck again or left, whom it struck, when it changed its target, with its band or apart. **Of the field:** the guarded square and the gap, and for how many rounds each was held.
- **Outcomes,** by level and threat, each share with its 95% interval (Wilson). A party is beaten when nobody is left standing and nobody walked off; if someone did, it was driven off. Beaten at Trivial, Low or Moderate is a never-event, listed with seeds; under `--party-plan` it is only "watched": sometimes the dice just go badly. **Fell back** ("driven off"): the party didn't win and someone got out alive; it isn't counted as beaten, and the summary says how many got out, how many were left behind, down or dead, and in how many fights everyone got out.
- **A lost Severe fight** is put down to cold dice (a mean of the heroes' d20s so low has a chance under 10%), else to wasteful play (more of `score.mjs`'s wastes for a hero's turn than the mean of all Severe fights of that level in the run), else it was lost on even terms: that count should be nought. Beware: a short fight has some twelve hero turns, so one single waste is over the mean; and the monsters' dice are shown but not weighed.
- **Spent:** slots, font Heals, focus points, bonded item, shield HP, and HP missing at the end.

## Cover: the test used
An approximation; Foundry's own cover comes from its walls and from modules and may differ. If no line of effect is open, there is no attack at all. Otherwise one line is drawn from the middle of the attacker's space to the middle of the target's:

- It touches a wall's square or a trunk's, even at an edge or corner: standard cover, +2 AC. **Within the attacker's reach** (5 feet at least) an edge or corner is not enough: it must cross the inside of the square.
- **A creature in the way gives lesser cover**: +1 AC when the line runs through the inside of the space of a creature that is up; standard if that creature is two or more sizes bigger than both. The fallen, and a creature sharing the attacker's or target's space, give none. `--no-creature-cover` leaves creatures out.
- Only the best counts.

## The minds
The monsters', and the plain stand-in heroes' that `test.mjs` and `compare.mjs` still use; the four real heroes have minds of their own (below). In order:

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

| Monster's mind | Whom it goes for | How it fights | Avoids a known Reactive Strike |
|---|---|---|---|
| Mindless | the nearest, fallen or not | Strikes until its actions are gone; only follow-ups that are free; an area, a power at one foe or a Trample whenever it can, friends or no; charges | never |
| Animal | the foe its pack hurt last while that one is up, else the nearest, fallen or not | flanks; uses all its follow-ups (its venom comes with its bite); pounces; powers by their worth; squeezes a fallen one only while nobody who stands is in its reach | never |
| Simple | the nearest standing | its biggest attack every time; no flanks; powers and spells by their worth, spent on anyone, cast where it stands | no |
| Cunning | the one likeliest to drop (below half HP, then hurt, then fresh), less what it costs to get there | flanks; Demoralizes; Trips with a weapon made for it; powers and spells by their worth, limited ones not on a foe nearly down | Steps out first, before a spell too |
| Trained tactician | as Cunning, but its side shares one target, and a healer or caster it can reach comes first | as Cunning | Steps out first, and its whole way keeps clear when it can |

Above Animal, nobody Strikes or squeezes the fallen while someone it can get nearer to stands.

### The table (`brain.table.mjs`)
Every number a monster's mind weighs with is in this one file, by Mind (79 rows, five Minds) and by Discipline (3 rows, five Disciplines): its range, its default, and what it means in play. Each is **owned** (it is what makes the Mind that Mind: nothing may change it), **tunable**, or unused by that Mind. `readTable` refuses a file that names an unknown number, leaves a range or touches an owned one. A table file holds only what differs from the defaults; `tables/reckless.json` is one made bad on purpose.

The brain makes the kinds of turn its card allows, scores them by the table and takes the best. With the defaults the kinds are ranked in the order given above, so the first that is open wins and nothing else is worked out. Two margins, `tossFoe` and `tossTurn`, let near-ties fall to a die of the seed's own; both are 0 by default, so nothing is tossed.

**What a monster knows:** its card, the map, how hurt a foe it can see looks (unhurt, hurt, under half, under a quarter), and who has shown Reactive Strike. A test changes HP numbers, AC, saves and how hurt the unseen are, at every turn of 300 fights: no choice changes. That is without `--packet`, and it reads more than it should: `leaks.mjs` names each thing and counts it.

### What a monster knows with `--packet` (`packet.mjs`)
At every turn the simulator builds the packet the module's thinker would get, with the module's own functions (`packetOf`, `groundAround`, `perceiveOne`, `healthWord`, `visibleConditions`, `remember`; the notebook with `witnessLines`, `render`, `forPacket` and `evict`). From the packet, the notebook and the creature's own card and state it then fills a second set of the engine's lists: the fight as this one creature knows it. While it thinks there is nothing else for its mind to read. The guard in the tests stops a mind that asks for more.

- **Perceives:** by a line from the middle of its space to the middle of the other's. A wall stops sight and hearing both; a precise or imprecise sense in range (scent, tremorsense) goes round it. One it only hears or smells: the square, and no word of how hurt it is.
- **Perceives nobody:** it goes to where it last knew of one (the packet's `memory`), else to a friend it saw fighting; from there to where it can see ground it couldn't see; one that has met nobody waits. This is new behaviour: the brain never needed it while it saw through walls.
- **How hurt:** the five steps of PF2e HUD (unhurt, 75%, 50%, 25%, under that), of friends too. Conditions: only those the module's list lets show (prone, unconscious, grabbed, immobilized, paralyzed, fleeing); not frightened, sickened or slowed, unless it is its own doing.
- **A foe's level** it takes to be its own. **Deny Advantage:** unknown. **Languages:** unknown. **Reach:** what shows of the weapon.
- **Ground:** ten squares each way; beyond that it takes it for open.
- **A step that can't be made** because of something it didn't know (someone in the way, ground unseen, one it only heard who has fallen): it learns that and thinks again. When it knew all there was, it is still a fault, and the referee stops the fight.

| Mind | What it keeps, each line with its round (`docs/features/memory.md`) | What the brain does with it |
|---|---|---|
| Mindless | nothing | |
| Animal | who hurt it and how badly; what its friends did since its last turn | goes for the one it saw its pack hit last |
| Simple | also whom it missed, who shrugged off its powers | from the second time on takes that one's AC or saves to be 1 higher each time, 3 at most |
| Cunning | also who heals, who casts | (only a Trained tactician prefers those) |
| Trained tactician | also who used Reactive Strike, who blocks with a shield | keeps out of that reach; goes for the healer or caster it has seen at work; shares the foe it saw its friends attack |

Discipline None hears nothing of its friends' deeds. **A Cunning creature no longer avoids a Reactive Strike it has seen:** `memory.md` gives that line to the Trained tactician only, so its `wary` has nothing to work on.

**What it knows besides**, because it did it itself: whom it holds, has Demoralized, frightened or named its prey, and whom its own kind's power spares for now. The module's packet has no field for that.

**Left out of the packet here:** a flank block, best aims, a power's whole text (the brain works from the same facts); height (unless `--flying`), water, climbing, burrowing, Take Cover, stealth, gear but for a raised shield, bands and orders (unless `--bands`), speech, commands, barriers, `note` and `done` (the simulator has none of them).

### The natures (`--natures`: `intent.mjs`, `intents.mjs`, `natures/first-ten.struct.mjs`)
Ten creatures have a nature in words (`natures/first-ten.md`). `first-ten.struct.mjs` is the same as the brain reads it, field by field, each beside the sentence it came from, and `read` where the words had to be interpreted. The numbers are in `brain.table.mjs` (`NATURE_ROWS`); all are first guesses, but for the few whose comment names the fight (`seen.mjs`, seed) that changed them.

- **One intent at a time**, from: bring down, seize, guard (a place or a meal), shoot (or cast), hinder, hold the line, flee, yield, lie in wait. Chosen on the first turn: the first rank of the nature that is open, inside a rank the likeliest. It is kept in the creature's own fight memory. It changes only when something happened that it could perceive and that bears on it (`CAUSE` in `intents.mjs`), and only if the new one is still the best as its next turn begins. A change that hangs on nothing but having been hurt this turn, or not, waits one turn more (`passing`). To flee and to yield don't wait, nor does one struck where it lay in wait.
- **Whom it goes for** is weighed each turn (near, small, alone, hurt, whom its side is on, whom it was on, who stung it, the finest arms). One it holds it stays with; the wolf shakes that one (Worry) before it bites, and its last action keeps the hold. One it has brought down as its meal it doesn't leave for another, in the same turn either. Ogre and xulgath go for one they can reach this turn before they throw at one they can't; the ogre trips after walking up too.
- **Giving up** is a sum: its own hurt, its side thinned, its leader down, nothing working, alone, fed, the prize lost, less for one it holds. At 1 it breaks off for a way out it knows; with none it does what its nature says of the cornered ("Morale", below). How hurt it must be first, and what its own words say earlier (`early`), stands under "Morale". What the nature says must have come about besides (`before`) is asked before the sum, so a wound and a loss that are each too small don't add up to a reason. Its side is all who came, those who fell before its first turn too. With someone in its grip it holds on one turn longer, unless its own wounds alone are past what it bears.
- **Kept honest** by `packet.mjs`: the nature's words, the post and the leader stand in the packet, and what a foe carries in its `gear`. One thing is the simulator's own: a way out is known once it lay on the ground the packet shows. The live module lets a monster flee over any edge of its map; here only some edges are ways out, so the mind is told which.
- **Stand-ins**, where the engine has no such thing: feeding is biting on at the fallen; a meal isn't dragged off but stood over; no trophy is torn off, nobody is looted or carried to a larder; Grab and Constrict do for Wrap in Coils and Tighten Coils; a hold ends when the holder moves. Goblin Scuttle, Formation, the boggard's tongue, climbing and water aren't played.
- **For the next measurer** `events.mjs` has INTENT (what and why), POST (the place it guards) and MORALE (every monster: what it does about it, and all its causes as bits), beside HOLD, LOOSE, AIM, MOVE, AWAY and YIELD.
- Heroes without `--party-plan` leave one who has yielded alone too.

### Natures in files (`--natures-all`: `natures/schema.mjs`, `natures/all.mjs`, `natures/check.mjs`, `natures/ask.mjs`)
So that hundreds of creatures can have a nature, one is a file, `natures/all/<name>.json`, which an outside writer can draft and a machine can check before a person reads it. The way is: `ask.mjs`, the writer, `check.mjs`, a second reader, a person, then the folder. Only the first ten are in it so far; they were written into the schema by hand.

- **What is in a file**: `words` (the thirteen lines of a nature, "What you should see" and "Plays badly", each with a cap on its length), `sure` (for each line: sure, likely, guess, or entry silent) and `plays`, the picks the brain plays. Each pick is a word from a closed list with `from`, the piece of `words` it was read from, word for word. The lists, and which field a creature must have by its Mind, are in `schema.mjs` and only there; the validator, the loader and the writer's instructions all read them. `lacks` names what the words say and no pick can hold.
- **No numbers.** The writer picks rungs ("when badly hurt", "when the fight turns"). What a rung weighs is in one place, `LADDERS` in `brain.table.mjs`; every one is a first guess. A table file for `duel.mjs` doesn't reach these numbers. "Entry silent" gives the default for the creature's kind, Mind and Discipline, never a guess in the writer's name.
- **The validator** refuses: a name that isn't in the data exactly; a missing or too long line; a word outside its list; a pick whose piece isn't in the words; a field its Mind must have and it hasn't; a Strike, ability, spell, sense, Speed or language that isn't on its card, old names too; stat numbers; and what is at odds with itself (mindless but it yields, an animal that speaks, never gives up but a line has it flee, shoots first without a ranged Strike, a guard without a post). It reads words by patterns, so a clever wording gets past it and now and then an innocent one is stopped. It can't tell whether a line is true to the entry: for that it writes a sheet for each draft that passes, the entry's text beside each line, for a second reader who answers BACKED, AGAINST or NOT IN THE TEXT. The sheets hold book text, so they go to `out/`, which git ignores. A writer's answer with several objects in it can be cut into files with `--split DIR`.
- **`ask.mjs`** writes `instructions.md` and batches of at most twenty creatures, those the line-ups field most often first, without the ones that have a file. They hold book text (the stat numbers taken out), so it refuses to write inside the repository but for `out/`.
- **After fleeing.** `afterFleeing` (gone for good, comes back, fetches others, lurks and follows) is played ("After fleeing", below); a file that says nothing gets its kind's default.
- **Kept but not played.** What it `wants` steers the play only where that is a meal, feeding, or its place kept. The order of its powers counts only for one that is about to shoot or cast; the check says for each file what of it isn't played.
- **The first ten, by hand and from files.** The same Minds, Disciplines, tempers, orders and mistakes, but that the wolf now bunches up. The numbers differ where a hand-made one lay between two rungs. The hobgoblin breaks off for its wounds only once none of the others is left, as its words say; by hand it could do so with friends standing. Over 12,000 fights (`measure.mjs --files`) no behaviour of any of the ten moved by more than luck; with 71 to 179 of each, a small shift wouldn't show. What no pick can hold is in each file's `lacks`.

**What is played of them (N8f).** `node tools/sim/natures/measure.mjs --own --natures-all [FOLDER] --fights 20000 [--write FILE] [--party-plan] [--least 30] [--most 40] [--brief]` plays the fights and prints, for each creature, what it did (`natures/own.mjs`, counted from outside: how often it fled, at what health, whom it went for, shots and blows, the fallen, the held, its mistakes), then where that goes against its own picks, the worst first, only over turns in which it had the choice and acted on its own mind (not on an order, not by a mistake). `--write` writes the table of picks: how many natures pick a value, where the brain plays it, how often that decided something (`natures/marks.mjs` counts, `natures/played.mjs` says where and what can't be shown); `natures/PLAYED.md` is that table. Added in N8f: "shoot or cast" shoots at whom `goesFor` picks and keeps to `shoots` and its close weapon, and fights with what it has when it has nothing to send; "uses a power" for every kind of power the simulator plays; "trips them" and "raises its shield" for all that pick them; "to be left alone" and "sport"; a mistake a nature names pulls harder; a blow before its first turn counts. Tests: `played.test.mjs`.

### Morale (`--natures`: `intent.mjs`, `MORALE` and `SURRENDER` in `brain.table.mjs`)
When a monster gives up, and how. It is a sum, never one cut-off: its own hurt, how much of its side is gone, its leader down, nothing it did for three turns having worked, being the last, a friend having given up. Then both sides (`ODDS`): less for foes who lie there, look nearly down or badly hurt; more when more of them stand than of its own, less when fewer; less when its own blows have been landing. At 1 it gives up, if its health lets it (next line). So one about to win stays with a wound that makes it run from an unhurt foe. Each is something it could perceive: a friend counts as lost only when it saw that, saw the body or was told (`packet.mjs`: learn, calls); one merely out of sight weighs nothing. A lever for one creature's own nerve would go where `doubts` compares the sum with 1; there is none yet. All numbers are first guesses, but for the few whose comment names a seed.

- **Plain flight comes late** (`FLIGHT`, step N8b; 15% and 30% are the owner's numbers, not guesses): "If they are down to 15% or less health and the party is obviously going to win then that's a win, and there is no reason to continue. If they are at more than 30% and just don't like the way the fight is going then ehhh.." So at 15% or less it goes once its side is clearly losing, as far as it perceives both sides; from 15 to 30% only with a strong further cause (alone, its leader down, nothing works, most of its side gone); above 30% not because the fight goes badly. Yielding waits the same way. The ends of the ladder keep their meaning (never; at the first hard blow), and what a nature says earlier in its own words wins (`early`, `OWN_WORDS`): Dire Wolf, Goblin and Swampseer when half their side is gone, the Python when its prize slips free, the Ogre when its leader falls. A leader's call to fall back is an order and doesn't wait for this. "Alone" is also true of one that came alone.
- **A creature with a written nature** goes by its "Gives up" (`leader`, `vain`, `cornered` in `first-ten.struct.mjs`, each beside its sentence). Where the nature is silent the weight is nought, and the field says `silent`.
- **Every other creature** goes by a table for its kind, from GM Core's rule that most creatures, animals too, give up when clearly outmatched, usually by fleeing: three rows never do: the mindless; the bound (constructs, and those whose text says they were created to serve or guard); the fanatic (fiends, undead with a mind but for vampires and ghouls, and those whose name or text says zealot, cultist, single-minded). That a creature was summoned no card says. Animals run when badly hurt or when their side is mostly gone; vampires and ghouls hold out longer; then simple, cunning, tactician. No card carries a guess at "Gives up" (the module guesses only the Mind, the Discipline and the pronoun). A table given with `--table` doesn't reach these numbers.
- **How:** it runs for a way out it knows. Cornered (no way out it knows), it makes a last stand: it goes for the nearest with all it has. Only the kinds for whom mercy makes sense ask for it instead (`ASKS`: humanoid, fey, leshy, genie, centaur), and only with a language. A written nature's own word goes before both.
- **As a side:** once more than half of a side is gone, whoever of the rest can ask may yield rather than run far under fire, and one that yields weighs on the others.
- The mood lives in the creature's fight memory (`st.mood`; `st.will` for one with a nature). In the module a table's GM would decide; nothing of this is in the module.

### Running for help, and after fleeing (`--natures`: `fetches` in `intent.mjs`; `FETCH`, `BACK`, `AFTER` in `brain.table.mjs`)
"But if they are running for help that's totally different"; "also help needs to be near by and highly depending on the situation"; and may a monster come back or fetch help: "Yes, that is the risk of letting them get away. It's really a case by case basis though."

- **Running for help** is an intent of its own (`FETCH`), not morale: it may go whole. It needs a place with others near by (the setting `help`); a creature knows its own place, so where there is nobody, nobody runs.
  - *Who*, in this order: whom a cunning or tactician leader sends when the fight is turning (its freest: the fewest foes beside it, then the nearest to the way there; nobody twice); a scout, sentry or guard, at once; one whose nature says `fetches others`, when the fight is turning. The nature says it is the sort to go, the place whether there is anybody.
  - *Not:* a leader while anybody follows it (alone it goes itself); one with a foe beside it, for a turn, while another of its kind has none; one more than two turns of running from the way there; anybody while its side is clearly winning; two at a time.
  - *The last one standing* goes too. The fight isn't over then: the heroes hold an empty field until the others come.
- **The others** arrive a round or two after the runner left, by the same way, the runner with them, unless it left at 15% of its health or less; they know what the runner perceived and no more. Dead on the way: nobody comes.
- **Morale on arrival** (N8e; `came` in the fight memory, `doubts` in `intent.mjs`, `looksRound` in `packet.mjs`). Three come to help and find their friends dead and the heroes healthy: attack, leave, or by the creature? "That's what you call a morale check." So each one that comes (the help, whoever fetched it, one that comes back by itself) weighs its morale on its first turn there, from what it then perceives itself, by the weighing everybody has.
  - Only the 15 and 30% are left out: they are for a creature leaving a fight it is in. What stays is "the party is obviously going to win ... there is no reason to continue" (`FLIGHT.losing`: half as many foes again as its own, by how they look; a first guess), what its nature says must have come about first, and its nature's own earlier word, which counts here only when the foes weigh as much as its own side (`FETCH.even`), so that nobody leaves a field it can win.
  - The mindless, the bound and the fanatic attack whatever they see. Who turns back leaves by the door it came in at, one action, and doesn't come again. Who can't get away yields if its kind asks for mercy, else fights.
  - Dead friends count by themselves only for those whose own words say so (goblins); for all others they count by no longer standing. So three kobolds attack four healthy heroes, and two turn back.
  - Told as `FINDS` and a `MORALE` event with its causes, also when it stays; `replay.mjs`: "arrived to find ...". Counted as "came and turned back", apart from those that arrived, ran or left.
- **A leader's call to fall back** (`--bands`) keeps to the owner's 30%: off the map it is given only for the sake of one at 30% of its health or less, and only such a one goes. Before N8c everybody who heard it went, unhurt or not. A call to fall back *to the others* is running for help, "totally different": all go, and come back with them.
- **The heroes** can stop a runner like any foe. With `--party-plan` a sharp party counts it as doing two blows more a turn (`stopsHelp`), about one more foe; the ordinary party lets it run.
- **Friends still fighting** (N8f; `ARRIVES` in `brain.table.mjs`, `bolts` in `intent.mjs`). "It also depends on the status of the heroes ... It also depends on what type of creature it is. Goblins are probably more inclined to run, orcs might not be." Up to N8e whoever came turned at the door as soon as the foes outweighed its side by `FLIGHT.losing`, whatever else it found. Now that only opens the question: how far they outweigh it, by what its kind bears, all that weighs on it anyway, and less for every hero who shows wounds. On a lost field the old answer stands. `helpcost.mjs` counts who joined and who left, by kind.
- **What it costs the party:** `helpcost.mjs`: every fight with others near by once more with nobody there, by the danger it was built for and by what became of the help. The summary's `help near by` gives the XP the encounter was built for beside the XP faced.
- **After fleeing** (`AFTER`, a default for each kind with a sentence, for the owner to look over): gone for good; comes back 3 rounds later with the health it left with, if somebody of its side still stands, once a fight; fetches others; lurks and follows, which is only counted ("still out there"). But for help on its way a fight ends as before.
- **Counted** by `fleescore.mjs` (the summary's `fleeing`), out of the events alone.

### Fear (`--natures`, step N8g: `fear.mjs`; `FEAR` in `brain.table.mjs`, every number a first guess)
What a creature has just SEEN goes into the same sum as its morale (`doubts` in `intent.mjs`), at 1 it doesn't simply fight on:
- **What frightens:** a friend dropped in its sight (more within ten feet, more by one blow, more if it was the leader or the biggest), one hard blow on itself, a critical hit on it, being Frightened, standing alone among several foes. **What steadies:** friends near, its leader standing, foes who look hurt, its own blow that has just felled one. A fright fades by half a turn, and at once when friends come or the one who gave it falls.
- **How much it counts** is its kind's (`FEAR.kinds`, the first row that fits): off at the first hard blow, timid, a pack (little: it leaves when the pack is losing, not from one death), brave only in numbers, under orders, and so on. Whoever never gives up is never frightened. Each creature has a little more or less nerve, by the seed.
- **What it does** is a matter of its place: runs for help if there is any and it is one who fetches, or of a kind easily frightened whose nature doesn't say otherwise; stands rooted, its turn lost, when a friend is cut down whole beside it and it is untouched; shouts (Demoralize); backs away or hangs back and shoots; runs as far as the door; gives ground; freezes when nothing else is open.
- **It never leaves the map from fright alone.** The owner's 15 and 30% are about leaving for good: a fright only counts there as one more strong reason, at 30% or less.
- Every act is an event with its causes (`E.FEAR`, told by the replay), counted by `fearscore.mjs` (the summary's `fear`). Tests: `fear.test.mjs`.

**Also in N8g.** One whose nature says "when badly hurt" goes by its own wounds, whatever becomes of the others (at 30% or less; a timid one from its own "badly hurt", but over 30% only while its side is clearly losing). A mindless one hurt by somebody it doesn't perceive goes to where the blow came from.

### Kinds and their ways (`--natures`, step N8h; `STANDS`, `KEEPS` and `LADDERS.slight` in `brain.table.mjs`, every number a first guess)

Found by holding seventeen kinds against their own entries. Each is a weighing or a table row, none is a rule for one creature; none moves a fight without a nature.

- **How much a kind stands** (`STANDS`): where a nature says nothing of when it gives up, what weighs on it is held against its kind's measure (orcs 1.5, hobgoblins 1.4, everybody else 1). What the nature does say goes first.
- **A leader orders "hold" only if holding is its way** (`KEEPS`): what it is about, its temper and its discipline are added up; a rusher made leader leads the rush instead.
- **A shot worth next to nothing keeps nobody from closing** (`LADDERS.slight`): one that means to shoot until a foe is beside it closes when its shot is worth less than this share of its blow.
- **Its own frightening cry before a Demoralize**: a frightened creature that shouts uses its own frightening emanation when it has one ready.
- **A Grab or Knockdown after a charge's hit**, when the charge left the action for it.

Tests: `ways.test.mjs`.

### Fear, shouts and hunters (`--natures`, step N8i; `ANSWERS`, `AT_DOOR`, `THREATS` and `HUNTS` in `brain.table.mjs`, every number a first guess)

Found by holding 21 animals and beasts against their own entries, and by three faults left from the kinds before them. Weighings and table rows again; none moves a fight without a nature.

- **What fear makes of one who could throw** (`ANSWERS`): backing off to shoot is for skirmishers and for those with little grit. Whoever has grit gives way for one turn at most, then goes back in, or fights on the harder.
- **At the door** (`AT_DOOR`): one whom fright has already taken to the way out weighs its fright, its wounds, the odds and being alone against its friends, its leader and its place, and slips off or stays. It doesn't stand there frozen.
- **A shout or a blow** (`THREATS`): Demoralize is weighed as a first action, by its odds, by what a frightened foe is worth to its later blows and by what it wants (loot, to be left alone), against the last blow or shot the action would have been. Each threat it has made is worth less to it. After it the creature thinks again.
- **A hunter hunts to eat** (`HUNTS`): an animal at 30% of its health or less leaves though its side isn't losing, if the meal isn't worth its hide. Not while its side is clearly winning, less with its prey in its grip, and not one that fights out of fury or for a place.
- **A swarm** has no morale and no fright, unless its nature says otherwise.
- **A frightened animal scatters** when a friend is cut down beside it; standing rooted is for people.
- **A pounce from two moves off**: a creature whose pounce falls short Strides first, then pounces.

Tests: `ways.test.mjs`.

### Named mistakes (`--mistakes`: `mistakes.mjs`, `MISTAKES` and `TEMPERS` in `brain.table.mjs`)
A mistake fires from a cause the creature could see, never from a bare roll. As it is about to fight it lays its plain turn; for each mistake it is given to whose cause is there it lays the turn that mistake would make of it. If one would see the difference, and it costs no more of the damage it expects than its Mind gives up for it (`pull`), that is its turn. Within `CLOSE` of that line a die decides, and only there. A turn that is better than the plain one by its own reckoning is no mistake, and none is told (but overreach, whose price is its safety).

| Mistake | Its cause | Who |
|---|---|---|
| tunnel vision | that foe has just hurt it (a tenth of its HP or more) | temper wild or proud, not Drilled; one of a pack leaves its pack's quarry for it only after a really hard blow, and any mistake that takes it off that quarry costs it more (`PACK`, N8g) |
| pride | that foe has just shrugged off its power | temper proud, Simple and above, not Drilled |
| cruelty | someone lies at its feet, nobody who stung it is in reach | the ogre |
| overreach | that foe is nearly down, though others stand by | all but the timid and the Drilled |
| chasing | that foe stood beside it and has run | Loose and below, not a tactician or the timid |
| bunching up | two friends are at one foe already and nobody leads them | Pack and Loose; of the ten only the ogre |
| the wrong save | it hasn't yet seen that hero resist | animals and simple minds |

- **Nobody errs** who is mindless, a construct, or both tactician and Drilled; nor while running, yielding, on guard, in a line, at bay, held, or with someone in its grip.
- **Temper** is the nature's word for the ten; for all others a coarse guess by traits (`TEMPERS`).
- **"The wrong save" is ignorance and no choice:** the creature throws at the nearest it hasn't seen resist, two turns running at most. Cunning and tactician read their foes instead (`READS`): mail, leather and robes, which their packet names with `--mistakes`, shift the save they guess. That it was the hero's best save is looked up on the hero's card afterwards, for the record only.
- **Told** as the event MISTAKE (also when the cause was there and it kept its head), in words by `replay.mjs`, counted by `errscore.mjs`. The bands were written before the first count; all numbers are first guesses. Overreach stands just under its band: such a foe is mostly the plain choice too, so nothing shows.
- **The play score** excuses the turn in which one shows: nothing wasted, no own move missed, no fault of choice.
- **What the ten's "plays badly" lines still lack:** the goblin's taunt (its card has no Intimidation), the xulgath's trophy (no such action), the ogre's leaning to the smallest (the heroes are all one size). The others were in the natures' own weights already and are not doubled here. With `--mistakes` the ogre's blow at the fallen comes from a cause in place of a roll.

### The band's shared focus (`--bands`: `bands.mjs`, `BANDS`, `BAND_KINDS`, `LEADS`, `HOLD` and `RETREAT` in `brain.table.mjs`)
The rules are the module's own (`docs/features/bands.md`, `orders.md`, the Disciplines of `minds.md`), called from `scripts/bands.mjs` and `scripts/orders.mjs`, not copied. The leader gives at most one order a round, and only one that changes something: everyone on a foe **it** perceives, hold the guarded square until somebody comes, or fall back off the map. It is carried on the engine's state to those who follow a leader, are up and awake, share a language with it and have a path for sound.

| Discipline | What it gives up for an order | It turns away when |
|---|---|---|
| None, Pack | knows of none (a pack keeps its own instinct for one prey) | |
| Loose | a little of its own better blow | badly hurt, stung (the ogre), tired of it (the goblin, two rounds), its temper, it gives up |
| Trained | anything | it gives up |
| Drilled | anything, and it doesn't give up under orders | only what holds it fast, or its leader's fall |

- **Who wins** when what it is, a call back, morale, intent, temper, an order and its own mind disagree stands once, in `SAY` (`brain.table.mjs`), a row for each Discipline and one for whoever fears its boss; all three files ask `over`. A Loose one whose temper takes it off an order ignores the order; it is a mistake too only when that turn is no better than its own mind's.
- **A member lays its own turn first**, then the ordered one, and weighs the difference in its own usual blows. So "agrees" (it would have done so anyway) is counted apart from "follows".
- **A leader means what it says:** in the turn it gives an order it goes by it, and one that gives up says nothing on its way out.
- **The leader falls:** a member knows when it saw that, sees the body, was told (whoever knows calls it out as its turn begins, to those who share a language and have a path for sound), or hears another give the orders. The module lets the band know at once (bands.md, R3-10); the simulator differs on purpose. The rule names no distance for a voice, so none is set. The next in line leads once it knows itself. It takes over and the order stands, or it falls apart: no order, no leader, everyone Loose. The first leader leads again once it stands.
- **Where the line-ups lack what the module asks for:** nobody names a band, so all of a side who follow a leader, two or more, are one. Nobody marks a leader or a second, so the module's guess picks both. Nobody says what happens "if the leader falls", so the kind's nature does, else the Discipline of most who still stand. There is no written plan and no rally spot.
- **Not played:** a kind's own job, "protect", an order to yield, the GM's calls, telling an order again to one who slept through it.
- **Told** as the events ORDER, HEARD, HEED, LEADER and KEPT. The play score doesn't blame a member for what it does on an order.
- All numbers are first guesses.

### People who are no soldiers (`--packet --natures`, step N9b: `NO_FIGHTER`, `LIVES`, `PLEADS`, `LAGS`, `POST` in `brain.table.mjs`)
Weighings, no rule for any one creature; every number is a first guess.

- **Who is no fighter by trade** (`noFighter`): added up from the card and the nature (low level, a "... Specialist", left alone, timid; against it orders, a fighter's reactions, a charge, a zealot, a kind that stands its ground). Such a one is shaken more by a friend's fall and answers with less grit.
- **What a life is worth** (`LIVES`, `hadEnough`): at 30% health or less (`FLIGHT.never`) a person weighs what they are there for against their life, as a hunting animal weighs its meal (`HUNTS`). A side that is winning keeps them. The rule for when a frightened one may leave above 30% is left as it was.
- **Mercy with the door open** (`PLEADS`, `pleads`): one who gives up runs or lays down its arms, by who stands beside it, how far the way out is, how badly it is hurt, whether it is the last, and its nature. Never one who runs for help.
- **No hero** (`LAGS`, `lags`): one who is no fighter lets others go first, and throws what it has; a crowd of its own, a blow or a beaten foe brings it on.
- **A post under fire** (`POST`, `presses`): a guard shot at from outside its place goes farther from it with every such turn, and back when it is quiet; while it waits it uses the actions it has on foes in sight. The mindless keep their bounds.

### Flying (`--flying`, steps N9a to N9c: `flying.mjs`, `FLYING` in `brain.table.mjs`, `FLIGHT_RULES` in `rules.mjs`)
Meant to be on. 166 of the 763 cards have a fly Speed (143 of them are fielded; the other 23 walk less than 10 feet or not at all and are still left out).

**The rules**, each marked by what it rests on. Each stands in one place:

| Rule as played | Rests on | Where |
| --- | --- | --- |
| Fly: one action with the move trait, up to the fly Speed | confirmed on Archives of Nethys 2026-12-28 | `flown`, `soar` (`engine.mjs`) |
| Up, straight or diagonally, is difficult terrain: 5 feet more for each square | confirmed on Archives of Nethys 2026-12-28 | `FLIGHT_RULES.up`, `climbCost` (`rules.mjs`) |
| Straight down: 10 feet for 5 feet of movement | confirmed on Archives of Nethys 2026-12-28 | `FLIGHT_RULES.down`, `climbCost` |
| Every second diagonal of a turn counts 10 feet, slanting up or down as on the ground (N9b; until then a slant in height counted as a straight square) | confirmed on Archives of Nethys 2026-12-28 | `climbCost`, `flown`, `kept`, `price` (`flying.mjs`) |
| Whoever ends its turn in the air without a Fly in that turn falls; a Fly of 0 feet hovers | confirmed on Archives of Nethys 2026-12-28 | `gravity` (`engine.mjs`) |
| Flying down to the ground does no falling damage | confirmed on Archives of Nethys 2026-12-28 | `soar` |
| A fall of more than 5 feet does half its distance in bludgeoning damage; prone if it took any damage | confirmed on Archives of Nethys 2026-12-28 | `FLIGHT_RULES.fallShare`, `.fallFree`, `fallDamage` (`rules.mjs`), `falls` (`engine.mjs`) |
| Flanking counts all directions, above and below too (N9b; until then only the ground plan counted) | confirmed on Archives of Nethys 2026-12-28 | `oppositeHigh` (`rules.mjs`), `flanks` (`engine.mjs`) |
| A fly Speed allows Arrest a Fall | confirmed on Archives of Nethys 2026-12-28 | `falls` |
| Arrest a Fall: a reaction when it falls, Acrobatics, DC typically 15; a success and the fall does no damage (no other result is listed; anything less falls as usual here) | page summary on Archives of Nethys 2026-12-28 | `FLIGHT_RULES.arrestDc`, `falls` |
| Distance and reach count the height; a creature is as tall as its space is wide (the book says so of a Large one, 10 feet; for the other sizes it gives no height: a reading). Each Strike reaches as far as its card says, upward as along | page summary 2026-12-28 for Large; the rest a reading | `gapHigh` (`rules.mjs`), `gap`, `gapTo` (`engine.mjs`) |
| Leaving a square in a foe's reach sets off reactions as any move action does; a Fly that leaves no square (hovering) is answered once it is done (N9c; until then a hover was never answered) | page summary 2026-12-28 | `soar`, `provoke` (`engine.mjs`) |
| Flying over somebody is allowed when high enough | from memory | `clearAt` (`engine.mjs`) |
| Knocked prone in the air (a Trip does it; Trip, Grapple and Shove work on a flyer as on anybody): it falls at once | page summary 2026-12-28 ("Prone") | `gravity` (`engine.mjs`) |
| Unconscious in the air: it falls at once | an inference (unconscious knocks prone) | `gravity` |
| Grabbed, restrained, immobilized or paralysed in the air: it can't Fly, so it falls when its own turn ends; whoever holds it keeps its hold if the fall takes it no further off (N9c; until then the grabbed were held up and the others fell at once) | an inference (immobilized bars move actions; "Fly": in the air at turn's end without a Fly) | `gravity`, `falls` |
| Falling onto somebody: that one makes a DC 15 Reflex save: critical success nothing, success a quarter of the falling damage the faller took, failure half, critical failure all; the faller comes to lie beside it (N9c) | page summary 2026-12-28 | `FLIGHT_RULES.landDc`, `.landShare`, `falls` |
| Abilities with a blow in the Fly (Eagle Dive, Powerful Dive, Swoop, Fast Swoop, Flying Strafe), read from the card's own text | the card's text | `readDive` (`powers.mjs`), `card.dives`, `DO.DIVE` |

**Still to look up:** the text of "3D Movement" (not read); whether a creature other than a Large one has a height in the rules; whether the two inferences above are how the book means it. The six questions of N9b were answered on 2026-12-28 from page summaries, not the full text.

The list of unplayed powers still names those dives "not played", so that no older sum moves; with `--flying` they are played.

**The place.** `CEILING` in `lineup.mjs`: rooms 10 or 15 feet by the seed, every other kind open sky. The open sky is played 60 feet high (`SKY`, `engine.mjs`). Over the edge of open ground a flyer may leave on any side. First guesses.

**The mind** (`onWing`). A creature's ordinary mind thinks first; then its turn is weighed against what the wings open: land beside a foe and fight on; Fly, Strike, Fly out of reach; its own dive; go up and shoot; come nearer, high or low. Each is worth its damage, more at whom its nature picks and at one who stands apart, less the blows it lays itself open to by how much its temper and its want mind them. So the timid swoop, the wild land, and the mindless know no danger and come down in the thick of it. An animal takes every weapon for a short one until it was hurt up there. One that holds on to its prey sees first whether it has hit. One that guards a place stays on the ground, or right above it when it shoots. A Fly or a Strike ends no flyer's turn: it thinks again with what is left. Hurt, it leaves by air when that is no slower than running. Every number is a first guess.

**The heroes** (`party.mjs`: `overhead`, `joins`; `apart` and `close` in `TABLE`, first guesses): they shoot or cast at what is out of reach. With nobody in reach, a sharp hero goes to his friends and waits with his shield up; an ordinary one runs about under it half the time. They have no Ready, and the fighter's build has no ranged weapon. One in the air under an open sky who runs counts as running even with no door (`plan.mjs`: `running`).

**The referee** keeps its own count of heights: nobody in the air at the end of a turn without a Fly in it, nobody through the ceiling or in another's room, no blow past its reach in three dimensions, a fall's damage and prone.

**The plan check: differences for the module.** (1) `flyWorld` (`scripts/move.mjs`) takes whoever stands in a square to be in the way of a Fly at any height; `plancheck.mjs` counts only those whose room the flyer enters. (2) The module picks its own route, the one with the fewest squares, and then counts the climb: a route of the same length with more squares in it climbs cheaper, so it refuses a few Flys as 5 feet too long. (3) It has no ceiling. (4) It has no step that says which way a dive goes: those plans count as "context not built". (5) Its `heightCost` doesn't count a slant in height as a diagonal, so it gives such a Fly 5 feet too much now and then.

**Not played:** wind, Maneuver in Flight, cover in three dimensions, Tumble Through in the air, carrying off prey (Punishing Momentum, Wing Thrash, Savage).

### Guards, short powers and the frightened charge (`--natures`, steps N9d and N9e)

- A guard without a mind, or with an animal's, that is hurt from outside the ground it keeps goes at whoever hurts it (N9d; before, it stood and died there). A creature whose nature wants a short-ranged power first goes in to use it instead of hanging back like an archer.
- Now and then a frightened creature turns the other way and charges ("fight or flight", the owner, 2026-12-29): rarely, about one fight in 57 in 12,000 (N9e). The check at the door already weighs how many friends still stand, so it stayed.

### Trials: squares, backing off, the third action, Take Cover (fight options of `playFight` and `begin`, no command-line switch; all off by default, and off every sum is what it was)

Three options tried ways of making a turn LOOK right. None of them changes who wins by more than luck; they are judged by what is seen in a turn and how often (the owner: the goal is that "the monsters are real creatures").

| Option | Steps | What it does | Where |
|---|---|---|---|
| `squares` | N10a to N10f | Compares the squares it could strike or shoot from: who else reaches each, shots at it, its back open, a flank on its foe or on itself (the wits for flanking: cunning, tactician, trained and drilled bands). A creature aware of flanking that starts its turn flanked with three actions Steps out. In 12,000 fights the square changes in 1 fight of 5 to 7. | `SQUARES` in `brain.table.mjs`; `compare`, `halt`, `perch`, `stepClear` in `brains.mjs` |
| `backs` | N11a | After two Strikes, with one action left, one with the wits for it Steps out of every foe's reach instead of a third Strike. Shown in 1 fight of 5; wrong for a brute whose blood is up. Superseded by `thirds`, kept for comparison. | `backOff` |
| `thirds` | N11b, N11c | The owner's rule: a third Strike is almost never made unless it is likely to hit (at least half the time by the planner's own guess at AC, `THIRD.good`; agreed with the module's rule for its thinker). Every mind but the mindless. A weak one gives way to: any open filler (Raise a Shield, Demoralize, a push); for a shooter a Step out of reach, Take Cover where it stands in standard cover, or one Stride to shelter it can still shoot from; for one whose nature says **"strikes and slips back"** a Step out of every reach; for a clever one (a hero too) a Step out of a flank or into one, or away when under half its health or with two foes on it, unless its blood is up or it charges in. After one Strike with two actions left, a clever one Steps into a flank and strikes from there. When nothing fits, it swings. | `weakThird`, `better`, `flankStep`, `shelter` in `brains.mjs`; tests in `thirds.test.mjs` |

**Take Cover** (`DO.COVER`, only under `thirds`; Player Core p. 418, read on Archives of Nethys 2026-12-29: https://2e.aonprd.com/Actions.aspx?ID=2307). Built: with standard cover it gives greater cover, +4 to AC against whoever it has that cover from and to Reflex saves against areas, until it moves, acts in any way but Take Cover, Raise a Shield, a reload, retching or Demoralize (stricter than the rule's "an attack action"), or goes down. Not built: the +2 beside a feature without cover, prone (greater cover against ranged attacks), the Stealth bonus.

**The nature line "strikes and slips back"** is in the schema (`natures/schema.mjs`, a way of fighting), and NO nature carries it yet: it has to be set from each creature's entry by a drafter and a second reader, like every other line.

**In 2,000 fights with `thirds` on** (everything else on): monsters' third Strikes 949 to about 640; third shots by cunning and tactician minds 219 to 99, their third blows 361 to about 200; Take Cover 82 times. Still made, about 810: by heroes (their classes' own third actions aren't here), animals, the mindless, and whoever has nothing else open.

**Not tested** (`thirds.test.mjs` says so too): the Steps out of and into a flank, the clever one's Step away, the Stride to shelter, heroes under the rule, `backs`, and all of `squares`.

### The heroes' minds (`party.mjs`)
Every move open to a hero is weighed in one coin, damage: what it deals on the average, or what it is worth in damage dealt or spared. The hero tries the places it could act from (where it stands, a Step, one or two Strides), adds up the best use of the actions left at each, takes off for danger, and plays the best sum; when that is played out, or something falls or fails, it thinks again. The numbers are the `TABLE` at the top of the file:

| What | Its number |
|---|---|
| Focus fire: a foe hurt, under half, nearly down (under a quarter) | +10, +25, +50% on a blow; +15% on the one last struck |
| A foe next to the caster or healer | +25% |
| A fighter's place that gives the rogue a flank | 1.5 damage |
| Danger of a place, for each foe near: fighter, rogue, healer, wizard | 0.1, 0.25, 0.3, 0.8 of a blow (0.4 of it from 5 to 30 feet; half when the fighter is nearer) |
| More foes than friends within 30 feet | 0.7 of a blow each |
| A fighter walking away from a foe no other fighter holds | 1 blow each |
| Healing one who is down; one likely to drop before the healer's next turn | 2.2 blows; 1.2 blows and half of each point |
| Healing one under half who isn't in that danger; above half | half of each point; nothing |
| A spell slot, against a cantrip | must be worth 3 damage more a rank; three times that when one foe is left, under half; 0.6 of it when a friend is down or under half; half more for the bonded item |
| A slot spell on a foe nearly down | not cast (Force Barrage and areas only with someone fresher in it) |
| An area spell | only with no friend in it; with a slot only over two foes or more, or the last one |
| A shield up | the blows it is likely to turn: in practice it takes the place of a third Strike |
| Frightened 1 | half a blow, 0.3 when no friend is at that foe |

- **The fighter** goes in front, and doesn't use up its turn to arrive alone: when a Stride leaves it short, it stops with its shield up unless a friend is in the fight.
- **The rogue** flanks, Twin Feints when it can't, throws a dagger to 30 feet, and while there is nobody to hit goes no more than 15 feet ahead of the fighter.
- **The cleric** stays behind until the fight has come, casts Bless in the first two rounds, Heals once a plan and then looks again, and otherwise casts Divine Lance and raises its shield.
- **The wizard** keeps its distance: acts, then moves away, or the other way round.
- **Casters** Step out of the reach of a Reactive Strike they have seen before they cast.

**What a hero knows:** what a player at the table would. Friends' HP exactly. Of a foe: where it is, its size and conditions, a shield up, and how hurt it looks (unhurt, hurt, under half, nearly down). Never its HP, AC, saves or resistances: those are guessed from the hero's own level (AC 15 + 1.5 a level, saves 5 + level), alike for all. That undead, constructs and the mindless shrug some things off is plain to see; any other immunity is learnt by wasting something on it.

**"Ordinary" (the default) and "sharp" (`--sharp`) differ in three things and no more:**
1. A sharp hero remembers how each foe's saves came out in this fight, and leans its spells to the one that looked weak.
2. A sharp fighter or rogue counts the blow it costs to Stride out of the reach of a Reactive Strike it has seen. (Casters do so in both.)
3. A sharp rogue doesn't spend Nimble Dodge on a third attack.

Over 20,000 fights the two win equally often (99%).

### The party plan (`--party-plan`: `plan.mjs`, `hero.table.mjs`)
Heroes are players: they do play to win and to keep everyone alive, so fewer heroes dropped and less spent at the same threat is a fair measure of their skill. (For a monster it is not.)

- **One picture.** They talk at the table, so what one has seen all know: how much was dealt to each foe, how much each foe has done, which totals hit and missed, who cast, who shot, who ran. Never a foe's HP number, AC, saves or level: those are guesses until something seen says better.
- **The plan,** remade each round, when a hero falls and when the focus is out of it: a **focus** (the most harm still to do for each point of damage it will take, a caster seen casting counts for more), **who needs protecting** (healer, caster, whoever is under a third of his HP) and a **posture**: hold (let them come, while they do), press, or fall back.
- **Falling back** asks two things, and both must say so (`reckon` and `better` in `plan.mjs`). *Does it look lost?* The chance to win, from the share of the party's HP still on its feet and the race (rounds to bring the foes down over rounds until the foes bring the party down; two Heals the healer has left count as HP), must be under `giveUp`, and lower still the more friends would be left lying alive whom nobody can fetch (`loyal`). *Would going save more?* The chances of each to reach the way out, and of each fallen one to be carried or got up, are held against the chance to win for everyone alive. The three numbers of the chance were read off 12,563 moments in seeds 50,001 to 90,000 played on without falling back.
- **Going.** The healer gets a fallen friend up first, a Stride towards him if need be, when he is likely to live to use it (`raises`). Of those strong enough the nearest to each fallen one carries him, the fighter when nobody else is as near. (A Medium body is 6 Bulk: a level 1, 3 or 5 wizard can't lift one, the other three can.) The fighter covers until the others are out, unless he has been down himself; so does whoever has next to no chance to get away (`stands`). Before anyone has left they turn again if the chance to win is over `turnsBack`.
- **A lull.** When no hero has struck at a foe for `patience` rounds the healer patches up the hurt and they go in together, behind nobody and stepping back from nothing. Without it a hurt fighter hung back, the others waited behind him, monsters that saw nobody stood in their room, and the fight ran out after 40 rounds (37 of 80,000 fights). What still can run out: a monster that stands and lets a cantrip wear it down (seed 37410, sharp).
- **Each turn** is still the table of moves above, weighed further by the plan and by the chance to be dropped before the next turn: on every place, on the shield, on stepping back, and on whom a Heal helps.
- **Sparing.** One who has yielded is not attacked, nor caught in a spell. One who ran in its last turn and did nothing else gets one blow or shot from each hero from where he stands; nobody goes after it.

**Ordinary and sharp** then differ by the table. Ordinary holds no line, isn't thrifty in an easy fight, gives up later, doesn't work out a foe's AC, minds being dropped less, and makes **named mistakes**, each from a cause one could see: `splits` (someone hurt it for a quarter of its HP: it goes for that one), `healsLate` (a friend fell under half since the healer's last turn: he is healed next turn), `forgetsShield` (it just landed a critical hit, or a foe beside it is nearly down), `tooClose` (the caster, until something has hurt it), `chases` (a foe within reach of one Stride is nearly down: it forgets the danger). `healsLate` costs by far the most; the others hardly show.

**What the engine lacks to save a friend:** dragging him, two carrying one, carrying one who is awake but hurt, laying him down or handing him on; Administer First Aid, Battle Medicine and Stabilize (all "not" on the heroes' cards); potions. So a lone wizard can save nobody but himself.

**What the engine lacks:** Delay and Ready (a hero who holds simply ends the turn, and a rogue can't wait for the fighter to get there), Hide and Sneak (she can't earn her own off-guard target from afar). Most of the actions still left over are there.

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

From tier 4, all from memory:

30. **Critical specialization** of swords and knives as above; the rogue's bleed adds the weapon's item bonus.
31. **Swipe** rolls its damage once for both foes. **Vicious Swing** adds one die at these levels.
32. **Circumstance bonuses to AC** (cover, a raised shield, Nimble Dodge, the Shield cantrip) don't add up: the best counts.
33. **Doubling rings** give the dagger in the other hand the shortsword's potency and striking at level 5, and a thrown dagger nothing.
34. **Surprise Attack** is given whenever the rogue rolls Stealth for initiative, which it always does here.
35. **Drain Bonded Item** is free and works on any prepared spell cast earlier that day.
36. **Heal's one-action form** reaches 5 feet. **Communal Healing** may go to the cleric itself.
37. **Which items are usual at a level:** +1 weapon at 3, +1 striking and +1 armour at 5, a plain steel shield throughout.

From the second round against recorded fights, from memory (the rules site couldn't be reached):

38. **Hardness** comes off damage after immunities, weaknesses and resistances, once for each blow.
39. **A critical hit breaks construct armor** only when some of its damage gets through the Hardness. The other reading: any critical hit that deals damage.

**Flight** (`--flying`): the lines marked "from memory" in the table under "Flying", and the questions below it.

## Settled against Foundry
Seen in eight recorded fights (PF2e 8.7.2, with PF2e Visioner 8.15.7), compared with `compare.mjs`:

- **A limb that holds someone may Strike someone else**, and the hold goes on.
- **A creature in the way gives lesser cover**, +1 AC. This file first said it gives none, from a single fight: that was wrong. In that world the cover comes from PF2e Visioner; seen from outside, it draws a line from middle to middle and asks whether it passes through the body in between. It leaves out the prone, a big creature whose middle lies too far off the line, and a Tiny one whose quarter of a square the line misses. A few shots past an upright creature squarely in the line got no cover either, and nothing in the records explains those. The simulator keeps to the book in all of them, and `compare.mjs` gives the difference a reason of its own.
- **Grab on someone already held** keeps the hold with no roll.
- **Mindless creatures and constructs** have the immunities their trait brings (mental; bleed, poison, spirit, vitality, void and several conditions), though the public data doesn't list them on the stat block. (A mindless one was met; for constructs this rests on PF2e's own code, as none was.)
- **Demoralize:** PF2e takes the -4 for no shared language only when whoever rolls says so, and lets one roll against a creature immune to it, and even puts frightened on it. The simulator keeps to the book.
- **Construct armor** breaks in PF2e only when someone ticks it on the sheet; the text breaks it at once, and so does the simulator.

**Never seen in those fights, so not settled:** a range penalty, fatal, an unconscious target's AC, a sickened target's AC. Seen once or twice only: deadly, flanking, Shield Block, Sneak Attack, damage at a weakness or resistance.

**The creature data is that of the release the fights were recorded on**, PF2e 8.7.2 (`fetch.mjs`; the public repository's `master` is older, 6.12.4). A world on another release may have other numbers; `compare.mjs` reports such a stat block as a difference.

### Reading what compare.mjs says
- "agree", "differ" and "can't judge" are counted for each check. "onTrust" is what came from the record itself: a hero's own numbers, the choice to block with a shield, a condition an aura put on someone between two looks at the table.
- A creature that isn't in the data is played from what the record has of it; its stat block and skills stay unjudged.
- "rulesMet" and "rulesAgreed" say how often each rule came up and how often the card then agreed. A rule at 0 is untested, not right.
- The look at the end of a monster's turn was taken after the turn had passed on: its frightened has already dropped by 1, and holds that ran out are gone. `compare.mjs` allows for that.
- A hero's own turn is recorded only at its start and end. Where a square in between would explain a card, it isn't judged.

## The files
`cards.mjs` reads stat blocks, `powers.mjs` reads powers, riders, afflictions and auras from their text, `spells.mjs` reads spells, `rules.mjs` holds the rules' numbers, `engine.mjs` plays a fight, `maps.mjs` and `lineup.mjs` set one up from its seed, `packet.mjs` makes what a monster knows (`--packet`), `leaks.mjs` counts what it knew without it, `mistakes.mjs` plays the named mistakes (`--mistakes`), `errscore.mjs` counts them and `errcost.mjs` says what they cost (`mistakes.test.mjs` holds the tests), `bands.mjs` gives, carries and weighs a leader's orders (`--bands`), `bandscore.mjs` counts them and `bandcost.mjs` says what they cost (`bands.test.mjs` holds the tests), `natures/schema.mjs` is the form of a nature in a file, `natures/all.mjs` reads the folder, `natures/entry.mjs` reads an entry's text, `natures/check.mjs` tests drafts and `natures/ask.mjs` asks for them (`natures.test.mjs` holds the tests), `brains.mjs` chooses for the monsters by the numbers in `brain.table.mjs` and `party.mjs` for the heroes, whose builds are in `heroes.data.mjs`, with `plan.mjs` and `hero.table.mjs` for their party plan (`plan.test.mjs` holds its tests), `referee.mjs` stops a fight that breaks a rule, `plancheck.mjs` asks the module's `checkPlan`, `score.mjs` scores the play and `told.mjs` guesses the Minds, `fleescore.mjs` counts who ran, for what and what came of it (`fleeing.test.mjs` holds the tests), `fear.mjs` plays fear and `fearscore.mjs` counts it (`fear.test.mjs` holds the tests), `ways.test.mjs` tests the ways of kinds (N8h), `flying.mjs` is the mind of those with wings (`flying.test.mjs` holds the tests), `sum.mjs` adds results up, `procs.mjs` shares the work among processes, `duel.mjs` holds two tables against each other, `compare.mjs` holds the rules against a fight recorded in Foundry.

## Real places (`--boards FOLDER`, step R1a: `boards/`, 2026-12-29)
The owner: "you need to make sure you're doing real encounter conditions. Giving them environments to act in." Until this step every fight was on one of five boards made by dice (open ground, woods, two bare rooms, a wall or a tree belt with a gap), with no furniture, no thin wall and nothing indoors to duck behind.

- **Where boards come from.** `boards/make.mjs --mapgen ../angel-map-generator --out FOLDER` builds every kind of place the Map Generator knows, outside Foundry, and writes each ground floor as a board: the squares (open, rough, a tall piece nobody stands in), **wall lines on the edges between squares** (`[ax, ay, bx, by, bits]` in square-corner units, the Runner packet's own `ground.walls` form), the pieces that give standard cover, the lights, the rooms with what they are for, and two scenes each with the reason to be there: *home* (the monsters in their biggest room, the party coming in from the yard 30 to 60 feet's walk away) and *raid* (the other way round). The folder of boards is not in this repository.
- **In a fight** (`lineup.mjs`, dice of its own; `boards/load.mjs`): with `--boards` a fight whose creatures are all one square wide happens in one of the boards; the others keep the dice-made maps (a door is one square wide). A board takes no dice-made gap, and any open edge is a way off it.
- **In the engine** (`boards/geometry.mjs`): a step whose line from middle to middle crosses a wall line, a window or the ring of a tall piece is refused (`barred`, a mask of eight ways per square made once a fight); line of effect, and so every Strike, spell and area, is cut by wall lines (`clear`); a line through the inside of a cover piece gives standard cover, but not to one who strikes out of it (`behind`). A window lets a shot through and nobody walks through it: the writer's pick (unglazed).
- **Off, every sum is what it was.**

**Limits, said plainly.** The board is still 24 by 16, so a bigger place is cut to the window that holds most of its rooms, a door to the outside and some yard; a room whose only door lies beyond the window is closed off. Every door stands open. Lights are carried and not played; no height, water or hazards. Creatures wider than a square don't fight in places yet. The monsters' own picture of the ground (`--packet`) forgets squares beyond ten but knows every wall line. **The plan check and the independent counters (`seen.mjs`, `score.mjs`, `score2.mjs`) don't know wall lines:** run boards with `--no-check`, and don't trust those counts there. First run (2,000 fights, natures on): 1,481 in a place, no referee stop, none without a winner; fights with only small creatures go as they did on dice-made maps (heroes win 99 in 100, 0.2 heroes dropped a fight), so who wins was not changed by the place: what changes is what there is to choose between.

## Scenarios and layers (`--scenarios FOLDER [--scenario ID]`, 2026-12-30)
A scenario is a laid-out place with its creatures, their orders and where everybody starts. The boards and scenario files are not in this repository. Everything below is off without a scenario; the minds in layers also need `SIM_LAYERS=1`. With neither, every sum is what it was.

- **Minds in layers** (`layers.mjs`, `modules.mjs`, `abilities.mjs`): a creature's tags pull in shared modules (pack, undead, swarm, from the water and so on), its own abilities add theirs, and what its entry says is a limit on top. Tests: `layers.test.mjs`, `abilities.test.mjs`.
- **What a board may hold besides walls and furniture:** `fuel` and a blaze that spreads with smoke (`fire.test.mjs`); pieces `"water"` and `"pool"` (`water.test.mjs`); `"height"`, the feet from floor to roof, which lets climbers use the rock (`climbing.test.mjs`).
- **What a group of creatures may say:** `"swims"` (starts hidden in the water), `"exitSwims"` (its way out is the water), `"up": feet` (starts on the rock), `post` as a number (how far it leaves its post).
- **Climbing** (`climbing.mjs`; ON THE ROCK in `engine.mjs`): only a climb Speed counts. A climber holds on wherever a wall or trunk touches its square, moves up, down or along at a square's cost each, and drops if it is knocked prone, passes out or leaves the rock. It never crosses a ceiling, and the heroes don't climb. The mind weighs coming down to bite against its throw from above and against staying out of reach. Every number in `ROCK` is a first guess.
- **A shooter who is overwhelmed** (`swamped` in `intent.mjs`, `retreat.test.mjs`) runs, whatever its health: two fit foes beside it and none of its own near. Not bodyguards, beasts or the mindless, nor whoever has a word of its own on giving up. One two levels or more above the party stays until half its health is gone or two turns running did no harm.
- **Switches to turn one thing off or on, for before-and-after runs** (environment variables): `SIM_NO_MODULES`, `SIM_NO_MODULE=id,id`, `SIM_NO_ABILITIES`, `SIM_NO_ABILITY=name,name`, `SIM_NO_CLIMB`, `SIM_NO_RETREAT` (shooters who stand and fight when overwhelmed), `SIM_NO_VETERANS` (stronger ones run as well), `SIM_NO_STEP_OUT` (guards who stay in their niche though they see nobody from it), `SIM_NO_DELAY` (packs of beasts who go in one by one instead of waiting for the last of them), `SIM_NO_GANG` (robbers who each pick a hero of their own instead of one for all), `SIM_NO_LAST_ONE` (the last hurt one of a band of goblins fights on instead of bolting), `SIM_LOOSE_LEADS` (leaders who forget their own order), `SIM_BOLD_PACK` (packs that run into the blade), `SIM_OWN_WALL` (an archer's own low wall shields her target), `SIM_VIDEO_TACTICS` (two tactics that made no difference), `SIM_NO_SPARE`, `SIM_FAR_THROWS`, `SIM_NO_SHOVE`, `SIM_NO_REVIEW`, `SIM_DOWNED`, `SIM_POOR`, `SIM_STAYS`, `SIM_HEALS`; `SIM_SOFTEST` and `SIM_MENDS` take numbers. Check that a switch really changes something before believing a comparison.
- **Older habits in a real place, one by one (`habits.test.mjs`):** going to a noise by the way on foot and looking before running in, a Step instead of a hopeless last blow, how hard a foe looks to hit and whom to shoot, and a scenario nobody can walk through being refused.
- **Critical hits (the owner's rule since 2026-12-31; `HOUSE` in `rules.mjs`, `crits.test.mjs`):** a critical Strike or spell attack rolls twice the damage dice and doubles what is added (1d8+4 becomes 2d8+8), instead of doubling the total; deadly's and fatal's extra dice come once. Persistent damage of such a hit has twice the dice too. A critically failed basic save still doubles the total, as in the owner's Foundry. Same average, fewer extremes. `SIM_CRIT=total` plays the book's rule; `test.mjs` sets it for its hand-worked numbers. `compare.mjs` reads from each damage card by which rule it was rolled. All results from before that day used the book's rule.
- **More switches of the same kind (12-30 and 12-31):** `SIM_NO_LIMP` (a monster still fears a Reactive Strike from a hero it can see is paralyzed, restrained or fleeing; 2027-01-01), `SIM_NO_BYHAND` (whoever would shoot at a foe right beside it shoots, though its hand hits harder), `SIM_NO_QUELL` (heroes who have seen wounds close do nothing about it: no fire picked for it, no burning of the one on the ground), `SIM_NO_RISE` (a regrowing creature brought to 0 is dead), `SIM_NO_SHIELDS` (shooters and casters don't stay behind their front), `SIM_NO_MIGHT` (every friend passes for the looker's own level when a side is weighed), `SIM_HEADS` (losses counted by heads), `SIM_NO_ODDS` (fear doesn't weigh who is left), `SIM_NO_CLEAR` (a shot into cover costs nothing in the choice of a mark), `SIM_NO_SONG` (the singer looks only to friends hand to hand), `SIM_NO_MENDER` (a hero seen healing draws no order), `SIM_NO_NOISE` (guards don't run to a fight they hear), `SIM_NO_SPOILING` (the wild ones have no eagerness of their own), `SIM_NO_SPLASH_CARE` (a thrower doesn't mind its own splash). `SIM_NO_SHIELD_SEEN` (no monster notices a raised shield, as it was until 2026-12-31: its picture told of the shield and its mind never got it).
- **Two goblin habits found by ChatGPT (2027-01-01), on with `SIM_LAYERS=1`:** `SIM_NO_WRIGGLE` (off: a goblin picks the square it shoots from by clear line alone; on: cover and range count together, and a raised shield makes a clear line worth nothing), `SIM_NO_HARE` (off: after two shots a goblin stays near, or tries a poor third; on: it runs more than a Step farther from the nearest foe, still within its bow's first range of its mark; a lookout at its post doesn't).
- **Vermin in their holes (2027-01-02), on with `SIM_LAYERS=1`** (`vermin.test.mjs`): an animal with venom in its bite that a fight finds hidden stays hidden, whatever becomes of the others, until somebody is within its Speed and five feet, or hurts it, or eight of its turns have gone by (`SIM_NO_CROUCH`: off, it runs out on its first turn). A snake with Slink goes in, bites once and is gone (`SIM_NO_BITEOUT`: off). Nothing goes back into hiding once it was seen. A flying swarm bites in the middle of its swoop (`SIM_NO_SWOOPBITE`: off, it comes down, does nothing and flies up again). Goblin dogs scratch their dander over everybody beside them (`dogs.test.mjs`).
- **Powers read by their shape (2027-01-02), on with `SIM_LAYERS=1`** (`shapes.mjs`, `shapes.test.mjs`; all off: `SIM_NO_SHAPES`): several Strikes in one activity (`DO.USE` 9, then the Strikes), a move with a Strike and what the run adds, two more AC as a reaction, a Strike back at whoever hurt it or went for a friend, and hurting whom it holds (`DO.USE` 10 and up: blood, fire, a crushing; whoever has such a power begins with the limb that grabs). They are read from the power's own words, never from its name, so a new creature needs no new entry; what a reader doesn't understand stays "not" or "part" on the card.
- **Who shoots or casts doesn't stand idle (2027-01-02), on with `SIM_LAYERS=1`** (`intent.mjs`: alsoFar, goesTo, nears, settles, ducks; `settle.test.mjs`; off: `SIM_NO_SETTLE`): a friend who hangs back too is no shield to wait behind; one Stride and then the spell; out of range it goes on to where one Stride next turn will do, into cover when there is some; an action over goes to a better place or to Take Cover.
- **Peoples and their own powers** (`abilities.mjs`, keyed by the power's name; each played by whoever's stat block has it): kobolds (`kobolds.test.mjs`: laid traps, Scamper, the hold with a spear), ghouls (`ghouls.test.mjs`: the leap, a meal of the dead, the whisper), kholo (`kholo.test.mjs`: the ambush, orders, aid, parry), ratfolk (`ratfolk.test.mjs`: grenades at the book's strength), soldiers with sword and shield (`line.test.mjs`), trolls (`trolls.test.mjs`: Regeneration, Rend, Chase Prey, Furious Flailing, and heroes who learn to burn what heals), bugbears (`bugbears.test.mjs`: Bushwhack from hiding, Mauler on whom they hold, the Tormentor's Twin Feint; a hidden creature knows whether it has been noticed; off: `SIM_NO_MODULE="seizes from hiding,takes hold of him,a double stab"`), boggards (`boggards.test.mjs`: the tongue that catches someone ten feet off and leaves him his legs, no second cry at ears that have heard one this round (`SIM_NO_HEARD` takes it out), the seer's great croak; off: `SIM_NO_MODULE="tongue,bursts out among them"`), xulgaths (`xulgaths.test.mjs`: they lie in the dark with their stench masked until someone is a Stride away, and whoever hadn't noticed them is off-guard for the whole turn; the leader follows the blade with a weakening bite; off for the bite: `SIM_NO_MODULE="saps his strength"`), ogres (`ogres.test.mjs`: the boss trips with its hook and gets a free blow for it, and bellows while its family still has ground to cover, so each walks a Stride before its own turn; off: `SIM_NO_MODULE="hooks him down"`, `"gets them moving"`), the snapping flytrap (`flytrap.test.mjs`: it snaps shut on whoever hits it within ten feet, and holds one in each of two leaves). Guards of a place have that place where a scenario gives none (`guards.test.mjs`); who shoots or casts stays behind its friends (`shields.test.mjs`); guards step out of a niche to see (`stepout.test.mjs`); beasts wait for the pack (`delay.test.mjs`).
- **A whole turn weighed:** `turnWorth` in `brains.mjs`, with the numbers of `TURN`; `turns.test.mjs` works six turns out by hand, and holds Goblin Scuttle and Ferocity.
- **Played from outside:** `outside.mjs --seed N --moves FILE` plays one fight with the monsters' turns read from a file, so that a person or a thinker can play them.
- **For the tests:** `SIM_NATURES=FOLDER` names the natures to use; `places.test.mjs` runs with it and `SIM_LAYERS=1`, and once with neither. `SIM_BOARDS` is the folder of scenarios for it; `SIM_POSTS`, `SIM_SOFT`, `SIM_LED`, `SIM_AMBUSH`, `SIM_SEARCH` and `SIM_BRINK` each name a scenario for one more check there. `boards.test.mjs`, `intent.test.mjs`, `morale.test.mjs`, `packet.test.mjs`, `people.test.mjs`, `review.test.mjs` and others that only hold tests are run by `test.mjs`: started alone they test nothing.
