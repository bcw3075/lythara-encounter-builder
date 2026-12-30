/* THE TABLE of the monsters' brain: every number a monster's mind weighs with, by Mind and by Discipline. brains.mjs reads its numbers here and nowhere else; what is not a weighing (the rules' own numbers, how many places a search looks
   at) stays in the code. The heroes' minds have a table of their own (party.mjs), and the plain stand-in heroes always play by the defaults here, whatever table the monsters are given.
   A row: [name, lowest, highest, the five defaults, the five flags, what it means in play]. The five are Mindless, Animal, Simple, Cunning, Trained tactician (for a Discipline: None, Pack, Loose, Trained, Drilled).
   A flag: o  OWNED: set by the owner's decisions (docs/features/minds.md) or by what the Mind is; a tuner may never change it
           t  tunable, between lowest and highest
           -  this Mind never comes to weigh it (its value is null)
   A table file (--table) holds only what differs from the defaults: { "name": "...", "minds": { "cunning": { "wary": 0 } }, "disciplines": { "loose": { "plan": 0 } } }. `tableFrom` refuses one that names an unknown number, leaves a range or touches an owned one. */
import fs from "node:fs";
export const MINDS = ["mindless", "animal", "simple", "cunning", "tactician"], DISCIPLINES = ["none", "pack", "loose", "trained", "drilled"];
const same = v => [v, v, v, v, v], above = v => [null, v, v, v, v], high = v => [null, null, null, v, v], T = "ttttt", UP = "-tttt", HI = "---tt", O = "ooooo";

export const MIND_ROWS = [
  /* what it guesses, because it can't know: the same guess for every foe. Owned: a tuner that could move them would be handing the monsters the heroes' real numbers */
  ["acBase", 10, 20, same(15), O, "guesses a foe's AC: this, and acLevel for each of its own levels"],
  ["acLevel", 1, 2, same(1.5), O, "guesses a foe's AC: so much for each of its own levels"],
  ["saveBase", 2, 8, same(5), O, "guesses a foe's save: this, and saveLevel for each of its own levels"],
  ["saveLevel", .5, 1.5, same(1), O, "guesses a foe's save: so much for each of its own levels"],
  /* and what it makes of its notebook, under --packet only (docs/features/memory.md: Simple and above keep "it keeps missing E1" and "E1 keeps shrugging off its ...") */
  ["missMore", 0, 3, [0, 0, 1, 1, 1], O, "takes a foe's AC to be so much higher for each miss it remembers after the first. An owned 0 below Simple"],
  ["savedMore", 0, 3, [0, 0, 1, 1, 1], O, "takes a foe's saves to be so much higher for each time after the first that the foe shrugged off what it did. An owned 0 below Simple"],
  ["moreMost", 0, 6, [0, 0, 3, 3, 3], O, "... and never by more than this"],
  ["blowBase", 2, 10, same(5), T, "guesses what a usual blow does: this, and blowLevel for each level"],
  ["blowLevel", 1, 3, same(1.5), T, "guesses what a usual blow does: so much for each level"],
  /* whom it goes for */
  ["picks", 0, 1, [0, 0, 0, 1, 1], O, "1: picks its foe by the weights below. 0: takes the nearest, or whom its pack is on"],
  ["follows", 0, 1, [0, 1, 0, 0, 0], O, "1: joins its pack on the foe the pack hurt last (when its Discipline is Pack)"],
  ["half", .25, .75, high(.5), HI, "a foe under this share of its HP looks nearly beaten"],
  ["halfPull", 0, 4, high(2), HI, "how much such a foe draws it"],
  ["hurtPull", 0, 2, high(.5), HI, "how much a foe that is hurt but not that badly draws it"],
  ["walkPull", 0, 3, high(.9), HI, "how much each move on the way to a foe puts it off"],
  ["sharePull", 0, 4, [0, 0, 0, 0, 1.5], "oooot", "how much the foe its side has agreed on draws it (times the Discipline's plan)"],
  ["softPull", 0, 4, [0, 0, 0, 0, 2], "oooot", "how much a healer or caster it can get at unanswered draws it. An owned 0 below Trained tactician: a Mindless or Animal creature doesn't single out the healer"],
  ["tossFoe", 0, 1, high(0), HI, "THE MARGIN between foes: two whose pulls lie this close are a toss-up, thrown with the seed's dice (0: the first in the line-up)"],
  ["fallen", 0, 2, [2, 1, 0, 0, 0], O, "2: a fallen foe is a foe like any other. 1: the same, but it squeezes one only while nobody who stands is in reach. 0: leaves the fallen while it can get nearer to someone who stands"],
  /* how it gets there */
  ["flanks", 0, 1, [0, 1, 0, 1, 1], O, "1: looks for a flank on its way, and Steps into one"],
  ["wary", 0, 100, [0, 0, 0, 100, 100], "ooott", "how much it minds a Reactive Strike it has seen: it Steps out of reach, or finds something else to do, when this many blows would bring it down. 100: always; 4: once a blow is a quarter of its HP; 0: never. An owned 0 below Cunning"],
  ["keepsClear", 0, 1, [0, 0, 0, 0, 1], O, "1: its whole way keeps out of a known Reactive Strike's reach when there is such a way"],
  ["waits", 0, 1, [0, 1, 1, 1, 1], O, "1: doesn't arrive alone or spent, but with its friends and with actions left. The Mindless never wait"],
  ["keepOff", 0, 60, above(30), UP, "feet from the nearest foe at which it waits for its friends"],
  ["keepMoves", 1, 2, above(2), UP, "... but never farther off than so many of its own moves"],
  ["arriveWith", 1, 3, above(2), UP, "alone, it goes only so far as leaves it so many moves for the turn in which it Strikes"],
  /* its Strikes */
  ["biggest", 0, 1000, [0, 0, 1000, 0, 0], O, "over 0: takes its biggest melee attack: its odds count for little beside the size (a much likelier one that is nearly as big can still win)"],
  ["shoots", 0, 1, [0, 1, 1, 1, 1], O, "1: weighs shooting from here against walking in. 0: never shoots while it has a melee Strike"],
  ["shotPull", .5, 2, above(1), UP, "what its shots are worth against walking in, damage for damage"],
  ["shotsLeft", 1, 3, same(2), T, "moves nearer for a better shot when that leaves so many attacks"],
  ["worstShot", -20, -6, same(-11), T, "takes no shot at this penalty or worse while something better is open"],
  ["followUps", 0, 2, [1, 2, 2, 2, 2], O, "after a hit: 1 uses Grab, Knockdown and the like only when they are free, 2 pays for them too"],
  ["trips", 0, 1, [0, 0, 0, 1, 1], O, "1: Trips with a weapon made for it when a friend is at the same foe"],
  ["tripEdge", 0, 15, high(6), HI, "... if its Athletics is its level and this, or better"],
  /* in place of a third attack: the highest of these that is open and above `third`; over 0, also for actions left over */
  ["third", 0, 9, same(1), "ooott", "how much it likes a third attack"],
  ["thirdPush", 0, 9, [0, 5, 5, 5, 5], "otttt", "... against a Push it has just earned"],
  ["thirdShield", 0, 9, [0, 0, 4, 4, 4], "oottt", "... against raising its shield"],
  ["thirdScare", 0, 9, [0, 0, 0, 3, 3], "ooott", "... against Demoralize. An owned 0 below Cunning: they don't"],
  ["thirdRetch", 0, 9, [0, 0, 2, 2, 2], "oottt", "... against Retching when sickened"],
  ["shieldFeet", 5, 120, [null, null, 60, 60, 60], "--ttt", "raises a shield only with a foe this near"],
  ["muteFeet", 0, 200, high(100), HI, "to Demoralize, one who doesn't share its language counts as so many feet farther off"],
  /* powers and spells */
  ["areaFoes", 1, 4, [1, 2, 2, 2, 2], "otttt", "an area is used without more ado over so many foes"],
  ["areaFriends", 0, 1, [1, 0, 0, 0, 0], O, "1: friends in an area don't matter"],
  ["trampleFoes", 1, 4, [1, 2, 2, 2, 2], "otttt", "tramples without more ado over so many foes"],
  ["powerEdge", .5, 2, [0, 1, 1, 1, 1], "otttt", "a power on fewer is used when it is worth more than so many times the Strikes for the same actions. The Mindless: an owned 0, always"],
  ["spareUnder", 0, .5, [0, 0, 0, .25, .25], "ooott", "keeps what it has only so many of from a foe under this share of its HP. An owned 0 below Cunning: spent on anyone"],
  ["readies", 0, 1, [0, 1, 1, 1, 1], O, "1: names its prey or casts Sure Strike before two Strikes, in place of a third"],
  ["burns", 1, 3, same(2), T, "persistent damage counts so many times"],
  ["rounds", 1, 5, same(3), T, "a condition or bonus counts for at most so many rounds"],
  /* what a condition is worth, for each point of it, in blows of the one who has it */
  ...[["frightened", .25], ["sickened", .35], ["clumsy", .15], ["enfeebled", .15], ["stupefied", .1], ["drained", .3], ["slowed", .5], ["stunned", .5], ["offguard", .25], ["immobilized", .3], ["fleeing", .8], ["dazzled", .15], ["paralyzed", 1.5], ["fatigued", .15]].map(([k, v]) => [k, 0, 2, same(v), T, `a foe ${k}: worth so many of its blows, for each point`]),
  ["speed", 0, .05, same(.01), T, "a foe slowed in its Speed: worth so many of its blows, for each foot"],
  ["prone", 0, 1, same(.35), T, "a foe prone: worth so many of its blows"],
  ["pushed", 0, 1, same(.1), T, "a foe pushed away: worth so many of its blows"],
  /* its friends */
  ["healUnder", .1, .9, same(.5), T, "heals a friend under this share of its HP"],
  ["healPull", .5, 2, same(1.2), T, "a point healed, against a point of damage dealt"],
  ["helpFeet", 5, 60, same(30), T, "helps a friend only while a foe is this near to it"],
  ["heartened", 0, .5, same(.1), T, "+1 to attacks: worth so many of the friend's blows, for each of two attacks a round"],
  ["stronger", 0, 3, same(1.2), T, "+1 damage: worth so much damage a round"],
  ["guarded", 0, .5, same(.15), T, "+1 AC: worth so many of the friend's blows a round"],
  ["steadier", 0, .5, same(.05), T, "+1 to saves: worth so many of the friend's blows a round"],
  /* which kind of turn: each kind it finds a turn of scores 100 for each point here, and up to 99 for the damage it expects, so a full point apart is never made up */
  ["turnSwarm", 1, 9, same(5), O, "a swarm's bites at all in its space"],
  ["turnPower", 1, 9, same(4), T, "a turn that opens with an area, a power or a spell"],
  ["turnTrample", 1, 9, same(3), T, "a turn that opens with a Trample"],
  ["turnCharge", 1, 9, same(2), T, "a turn that opens with a charge"],
  ["turnFight", 1, 9, same(1), T, "a turn of moves and Strikes"],
  ["tossTurn", 0, 5, same(0), T, "THE MARGIN between turns: two whose scores lie this close (in damage) are a toss-up, thrown with the seed's dice (0: the first kind above)"]
];
export const DISCIPLINE_ROWS = [
  ["focus", 0, 1, [0, 1, 0, 0, 0], O, "1: works off what it sees its own do: the foe they hurt last (for a Mind that follows)"],
  ["plan", 0, 4, [0, 0, 1, 1, 2], "oottt", "how much the foe its side has agreed on counts, times the Mind's sharePull. None and Pack have no plan. (Drilled is never guessed, so its 2 is untried)"],
  ["together", 0, 1, [0, 1, 1, 1, 1], O, "1: waits for its friends so that they arrive together. None works with nobody"]
];
/* THE TEN NATURES (--natures only; natures/first-ten.struct.mjs holds what is not a number). One column a creature: Zombie Shambler, Skeleton Guard, Dire Wolf, Python, Giant Centipede, Goblin Warrior, Xulgath Warrior, Ogre Warrior, Hobgoblin Soldier, Boggard
   Swampseer. null: this one never weighs it, or, for a name that stands among the Minds' numbers above, keeps its Mind's. Owned: what the nature's words fix; tunable: how much, which the words leave open. All are first guesses: nothing was tuned on them */
export const NATURED = ["Zombie Shambler", "Skeleton Guard", "Dire Wolf", "Python", "Giant Centipede", "Goblin Warrior", "Xulgath Warrior", "Ogre Warrior", "Hobgoblin Soldier", "Boggard Swampseer"];
export const NATURE_ROWS = [
  /* whom it goes for: the foe with the highest sum. The unit is a move: with pNear 1, a pull of 1 is worth one move more on the way */
  ["pNear", 0, 5, [3, 3, .6, 1, 1, .6, 1, 1, 1, .5], "each move on the way to a foe puts it off so much"],
  ["pSmall", 0, 4, [null, null, 1, 2, null, null, null, 2, null, null], "a foe a size smaller than the biggest it sees draws it so much, for each size (the four heroes are all one size, so this is untried)"],
  ["pAlone", 0, 4, [null, null, 1, 1.5, null, null, null, null, null, null], "a foe with none of its own within 10 feet draws it so much"],
  ["pHurt", 0, 4, [null, null, 2, null, null, null, null, null, null, null], "a foe that looks badly hurt draws it so much, one a little hurt half as much"],
  ["pShared", 0, 4, [null, null, .7, null, null, 1.2, null, null, 1.5, null], "each friend that is at a foe draws it to that foe so much (three at most)"],
  ["pSame", 0, 4, [.2, .2, .7, .5, 3, .4, .4, .4, .8, .3], "the foe it was at last turn draws it so much: it leans to that one and isn't tied to it"],
  ["pStung", 0, 6, [null, null, null, null, null, null, null, 4, null, 4], "whoever hurt it last (for one that hinders: whoever defied it) draws it so much"],
  ["stings", 1, 3, [null, null, null, null, null, null, null, 2, null, 1], "... when that blow was at least this bad: 1 any, 2 a tenth of its HP or more, 3 three tenths"],
  ["pPrize", 0, 4, [null, null, null, null, null, null, 1.5, null, null, null], "the foe with the most arms and gear to be seen draws it so much, the others by their share of that"],
  /* when it gives up: at a sum of 1. Never one cut-off: each share is counted by its weight */
  ["gHurt", 0, 4, [0, 0, 1.35, 1.35, 1.5, .5, .8, 1.35, .85, .9], "the share of its HP that is gone, times this"],
  ["gThinned", 0, 4, [0, 0, 1.8, null, null, 2, .7, null, .35, 2], "the share of its side that is down, gone or has yielded, times this. Goblin and swampseer 2: \"when half the side is down\" is then enough by itself; at 1.9 an unhurt goblin shot on with just half of them left (seen.mjs, kin, seed 42)"],
  ["gBadly", 0, 1, [null, null, .5, null, null, null, .5, null, null, null], "\"badly hurt\", where its nature gives up only then: so much of its HP is gone. The same line as `half` above, under which anyone looks nearly beaten (seen.mjs, kin: wolf seed 60 fled with 26 of 50 HP, xulgath seed 76 with 15 of 21)"],
  ["gHalf", 0, 1, [null, null, .5, null, null, .5, .5, null, null, .5], "\"half the side\", where its nature gives up only then: so much of its side is gone; for the xulgath's \"most of the others\", more than so much of the others (seen.mjs, kin: goblin seed 65 fled with 3 of 8 gone, boggard seed 44 with 1 of 3)"],
  ["gLeader", 0, 2, [0, 0, null, null, null, null, null, .5, null, null], "its leader (of another kind than itself) has fallen"],
  ["gVain", 0, 2, [0, 0, null, null, null, .6, null, .3, null, null], "nothing it did lately has worked: turns in a row in which it tried something, did no damage and was hurt, as a share of vainAfter, times this. Goblin: \"follows the raid while it is fun\"; ogre: \"taking the sport away may end the fight\""],
  ["vainAfter", 1, 10, [null, null, null, null, null, 3, null, 3, null, null], "... so many turns"],
  ["gAlone", 0, 2, [0, 0, .1, null, null, .2, .3, null, .35, .2], "it began with others and none of them is up"],
  ["gFed", 0, 2, [0, 0, .15, .15, null, null, null, null, null, null], "one victim is down: it has what it came for"],
  ["gLost", 0, 2, [0, 0, null, .5, null, null, null, null, null, null], "the one it held slipped free and others are close"],
  ["gHolding", -2, 0, [0, 0, -.4, -.6, null, null, null, null, null, null], "someone is in its grip: it hates to let go"],
  /* its place */
  ["postFeet", 5, 60, [null, 25, 10, 10, null, null, null, null, null, null], "how far from its post, or from its meal, it goes"],
  ["pounceFeet", 5, 60, [null, null, null, 20, null, null, null, null, null, null], "lying in wait, it goes for one who comes this near"],
  ["patience", 1, 20, [null, null, null, 5, null, null, null, null, null, null], "... and stops waiting after so many of its turns"],
  /* its way of fighting */
  ["shootsUntil", 0, 4, [null, null, null, null, null, 2, null, null, null, null], "shoots while fewer of its side than this are near a foe"],
  ["nearFeet", 5, 30, [null, null, null, null, null, 10, null, null, 10, null], "near a foe, or beside a neighbour in the line, means within so many feet"],
  ["cruel", 0, 1, [null, null, null, null, null, null, null, .3, null, null], "the chance, each turn, that its first blow goes to one who is already down and in its reach"],
  ["backFeet", 0, 60, [null, null, null, null, null, null, null, null, null, 5], "stays this much farther from the foes than the nearest of its warriors"],
  ["croakFeet", 5, 60, [null, null, null, null, null, null, null, null, null, 15], "how near it goes to one who defied it"],
  ["spares", 0, 1, [0, 1, 1, 1, 0, 1, 1, 0, 1, 1], "1: never strikes the fallen, even when nobody else can be reached"],
  ["tripsAlone", 0, 1, [null, null, null, null, null, null, null, 1, null, null], "1: Trips though no friend is there to use it"],
  /* its Mind's own numbers, where its nature says otherwise */
  ["followUps", 0, 2, [2, null, null, null, null, null, null, null, null, null], "as above: the zombie pays an action for its Grab"],
  ["fallen", 0, 2, [null, 0, 0, 0, 0, null, null, null, null, null], "as above; a creature that feeds goes to its victim by its intent, not by this"],
  ["flanks", 0, 1, [null, null, null, 0, 0, null, null, null, 0, null], "as above: neither the python nor the centipede hunts with others, and the soldier keeps its place"],
  ["waits", 0, 1, [null, null, null, null, null, null, 0, 0, 0, 0], "as above: \"charging straight in\" waits for nobody"],
  ["shotPull", 0, 2, [null, null, null, null, null, 0, 0, 0, 1, null], "as above; 0: never shoots at one it can get to this turn"],
  ["trips", 0, 1, [null, null, null, null, null, null, null, 1, 0, null], "as above: the ogre's hook; a soldier who trips lets his shield down"],
  ["tripEdge", 0, 15, [null, null, null, null, null, null, null, 6, null, null], "as above: how good it must be at it"],
  ["areaFriends", 0, 1, [null, null, null, null, null, null, null, null, null, 1], "as above: \"the swampseer doesn't care\""]
];
/* MORALE OF EVERY OTHER CREATURE (--natures, for the hundreds with no written nature; intent.mjs: moraleOf). The first row that fits a card holds. Its weights add up as those of the natures do: at 1 it gives up. weights null: it never does.
   COARSE ON PURPOSE, and every number a first guess: a creature's own nature takes its place later. No card says when its creature gives up (the module guesses only Mind and Discipline from the stat block), so the rows go by Mind and traits. No table file reaches them.
     gHurt      the share of its HP that is gone        gThinned  the share of its side that is down, gone or has yielded        gAlone  it began with others and none is up
     gLeader    its leader, of another kind, has fallen        gVain  nothing it did for `vainAfter` turns has worked while it was hurt        gHeart  taken off: the share of its foes who lie there or are dead, as far as it has seen: what its side does works (the dead count since seed 277, where three hardly hurt laid down their arms before the last wizard)
     (How the two sides stand is weighed for everyone alike: ODDS, below.)
     gPlea      another of its side has yielded, most of them being gone        gBadly, gHalf  what must have come about first: so much of its HP gone, or so much of its side, or its leader down (small wounds and small losses don't add up to a reason) */
const usual = { gBadly: .5, gHalf: .5, vainAfter: 3, gHeart: .6, gPlea: .5, gAlone: .1 };
export const MORALE = [
  /* THE SENTENCE IN THE RULES (as the owner's design gives it): "most creatures, animals too, give up when clearly outmatched, usually by fleeing; only the mindless, the bound and truly fanatical zealots or single-minded creatures never back down." The first three rows are those three */
  { kind: "mindless", is: c => c.mind === "mindless", weights: null },
  /* "the bound": what was made (the trait construct: it does what it was made to do, whatever wits it has), and whoever's own text says it was created to serve or guard, or serves its maker (cards.mjs: creedOf, `bound`). That a creature was SUMMONED no card says: it would stand on the fight, not on the creature */
  { kind: "bound", is: c => c.construct || c.creed?.bound, weights: null },
  /* "truly fanatical zealots or single-minded creatures": fiends (the trait), the undead with a mind of their own (the trait) but for vampires and ghouls, who live for their appetite and mean to go on having it, and whoever's own name or text says so (creedOf, `fanatic`: zealot, cultist; "are single-minded killers") */
  { kind: "fanatic", is: c => c.traits.includes("fiend") || c.undead && !c.traits.some(t => t === "vampire" || t === "ghoul") || !!c.creed?.fanatic, weights: null },
  /* minds.md, Animal: "runs when hurt"; the design: "animals too, give up when clearly outmatched, usually by fleeing": when badly hurt, or most of the pack gone. It knows no leader and doesn't reckon what works */
  /* N8i. "Swarm Mind": a thousand small things, none of which reckons how the fight goes */
  { kind: "a swarm", is: c => c.nature && c.traits.includes("swarm") && c.mind === "animal", weights: null },
  { kind: "animal", is: c => c.mind === "animal", weights: { ...usual, gHurt: 1.5, gThinned: 1.35, gLeader: 0, gVain: 0, gPlea: 0 } },
  /* no rule's sentence: a guess. Vampires and ghouls bear more than the living, but they do give up */
  { kind: "vampire or ghoul", is: c => c.undead, weights: { ...usual, gHurt: 1.1, gThinned: .7, gLeader: .2, gVain: .25 } },
  /* minds.md, Simple: "one idea at a time": it sees late that a fight is lost. Loose: it holds to a leader "while that suits it" */
  { kind: "simple", is: c => c.mind === "simple", weights: { ...usual, gHurt: 1.15, gThinned: .8, gLeader: .35, gVain: .25 } },
  /* minds.md, Cunning: "knows when a fight is lost" */
  { kind: "cunning", is: c => c.mind === "cunning", weights: { ...usual, gHurt: 1.3, gThinned: 1, gLeader: .3, gVain: .35 } },
  /* minds.md, Trained tactician: "keeps to a plan under pressure"; Trained: the plan wins "until its own givesUp line is reached". A leader's fall shakes it less, a plan that doesn't work more */
  { kind: "tactician", is: () => true, weights: { ...usual, gHurt: 1.4, gThinned: 1, gLeader: .15, gVain: .4 } }
];
/** The row of MORALE that fits a card. */
export const moraleRow = c => MORALE.find(r => r.is(c));
/* WHO ASKS FOR MERCY of those without a written nature: only kinds for whom it makes sense, peoples who know what it is to spare and be spared: the traits humanoid, fey, leshy, genie, centaur; with a language, and neither mindless nor an animal. Everybody else who gives up runs, or turns at bay */
export const ASKS = c => ["humanoid", "fey", "leshy", "genie", "centaur"].some(t => c.traits.includes(t));
/* HOW THE TWO SIDES STAND, as far as it perceives them; weighed by everyone who can give up, with a written nature or without (intent.mjs: doubts). "A creature about to win does not run; a creature alone, hurt, against unhurt foes does." Every number is a first guess.
     nearly, badly   how beaten one who still stands counts who looks nearly down (under a quarter), or badly hurt (under half), against 1 for one who lies there: "a foe nearly down, or several badly hurt, gives heart"
     heart           taken off for how beaten its foes are, on the average (gHeart in MORALE, where a row has it)
     more            "how many foes stand against how many of its own": (foes - own) / (foes + own) times this; fewer of them than of its own is taken off
     lands           "whether its own blows have been landing": taken off, by the share of its last `of` turns with an attack that did somebody harm, and by the share of its HP it has left to go on with (seed 54: a gargoyle with 1 of 40 HP, alone, stayed before an unhurt fighter for one bite that had landed)
   For one with a written nature all this weighs against its WOUNDS only, and not at all once half its side is gone: "when half the side is down" stays enough by itself */
export const ODDS = { nearly: .8, badly: .5, heart: .6, more: .25, lands: .15, of: 3 };
/* WHEN A CREATURE RUNS TO SAVE ITSELF, OR LAYS DOWN ITS ARMS (step N8b; intent.mjs: doubts). late and never are THE OWNER'S NUMBERS, not guesses: "If they are down to 15% or less health and the party is obviously going to win then that's a win, and there is no reason to continue. If they are at more than 30%
   and just don't like the way the fight is going then ehhh.. But if they are running for help that's totally different."
     late     at this share of its health or less, once its side is clearly losing: it goes
     never    above this share it doesn't go because the fight goes badly. Between the two only with a strong further cause besides (it is alone, its leader is down, nothing it tries works, most of its side is gone), and only when all that weighs on it adds up to 1 as before (gHurt and the rest)
     What a written nature says earlier in its own words wins (`early`, by OWN_WORDS), and so do the ends of the ladder: "never", and "at the first hard blow". A leader's call to fall back off the map keeps to `never` as well: it is given only for the sake of one at 30% or less, and only such a one goes; at that health the call is reason enough. A call to fall back TO others near by is running for help, "totally different": they all go (bands.mjs: wants, calledBack).
     losing   "obviously going to win", as far as the creature perceives both sides, by the same looks as ODDS: (foes - own) / (foes + own) is this or more, one who looks nearly down or badly hurt counting for less on either side. A FIRST GUESS: half as many foes again as there are of its own */
export const FLIGHT = { late: .15, never: .30, losing: .2 };
/* HELP THAT COMES WHILE FRIENDS STILL FIGHT (N8f; intent.mjs: bolts). THE OWNER: "It also depends on the status of the heroes. If they're hurt, or it looks like they might have the advantage in some way, they might attack; if they don't, they might just bolt. It also depends on what type of creature it is. Goblins are probably more inclined to run, orcs might not be."
   Only once the foes clearly outweigh its side (FLIGHT.losing); then all that weighs on it is added up as ever, and with it
     bears     the balance (FLIGHT.losing says how it is reckoned) over `most`: what would send this kind home by itself; the first row that fits
     hurt      taken off for heroes who show wounds: this much when all of them look badly hurt or lie there, half for one who looks hurt. EVERY NUMBER IS A FIRST GUESS */
const of_ = (...l) => c => l.some(t => c.traits.includes(t));
export const ARRIVES = { hurt: .6, bears: [
  { kind: "stands its ground", most: .6, is: c => of_("orc", "hobgoblin", "giant", "troll", "dragon", "dwarf")(c) || ["trained", "drilled"].includes(c.discipline) },
  { kind: "inclined to run", most: .35, is: c => of_("goblin", "kobold", "gremlin", "mitflit", "halfling")(c) || c.mind === "animal" && ["tiny", "sm"].includes(c.size) },
  { kind: "in between", most: .45, is: () => true }
] };
/* HOW LONG A KIND STANDS whose nature says nothing of giving up (N8h; intent.mjs: doubts). THE OWNER: "Goblins are probably more inclined to run, orcs might not be." Morale is the same sum for all; at this much of it such a kind goes, 1 for everybody else. At 15% of its health or less others go once their side is clearly losing ("there is no reason to continue"); these go then too only when all that weighs on them comes to so much.
     Orcs and hobgoblins: flight costs either of them its standing among its own. A nature with a word of its own on it goes by that. EVERY NUMBER IS A FIRST GUESS */
export const STANDS = [{ kind: "orcs", at: 1.5, is: of_("orc") }, { kind: "hobgoblins", at: 1.4, is: of_("hobgoblin") }, { kind: "everybody else", at: 1, is: () => true }];
/* A HUNTER HUNTS TO EAT, NOT TO DIE (N8i; intent.mjs: hadEnough). An animal at FLIGHT.never of its health or less weighs a meal against its hide, and goes though its side isn't losing: what weighs on it anyway, and the rows here that fit it, added up; at 1 it goes. winning: taken off, times the balance on its own side. holds: taken off while it has its meal in its grip and holds on. Only where its nature is silent on giving up or says that its own wounds decide. EVERY NUMBER IS A FIRST GUESS. */
export const HUNTS = { winning: 3, holds: .6, rows: [
  { why: "it came for a meal", by: .6, is: c => ["a meal", "feeding"].includes(c.nature?.picks?.wants ?? c.nature?.wants?.is) }, { why: "it only wants to be left alone", by: .4, is: c => c.nature?.picks?.wants === "to be left alone" }, { why: "timid", by: .3, is: (c, temper) => temper === "timid" }, { why: "small beside its foes", by: .3, is: c => ["tiny", "sm"].includes(c.size) },
  { why: "its blood is up", by: -.4, is: c => c.nature?.picks?.temper === "wild" }, { why: "it charges in", by: -.3, is: c => !!c.nature?.fights?.is.rush }, { why: "it fights on past its wounds (Ferocity)", by: -.4, is: c => c.powers?.some(p => p.name === "Ferocity") }, { why: "it keeps its place, or its orders", by: -.4, is: c => ["its place kept", "its orders"].includes(c.nature?.picks?.wants) }
] };
/* WHO IS NO FIGHTER BY TRADE (N9b; people only: humanoid, with a language). Added up from what the card and the nature say; from `at` on it counts as one, and the sum is how much. EVERY NUMBER IS A FIRST GUESS. */
export const NO_FIGHTER = { at: .5, rows: [
  { why: "one of the people by trade, and of no rank in arms (level 0 or less)", by: .5, is: c => c.source === "pathfinder-npc-core" && c.level <= 0 }, { why: "... of little rank (level 1)", by: .2, is: c => c.source === "pathfinder-npc-core" && c.level === 1 },
  { why: "it is better at its trade than in a fight (its own \"... Specialist\")", by: .3, is: c => c.powers?.some(p => /\bSpecialist$/.test(p.name)) }, { why: "it wants to be left alone", by: .2, is: c => c.nature?.picks?.wants === "to be left alone" }, { why: "timid", by: .2, is: c => c.nature?.picks?.temper === "timid" },
  { why: "it is there on orders, or for sport", by: -.1, is: c => ["its orders", "sport"].includes(c.nature?.picks?.wants) }, { why: "its blood is up", by: -.3, is: c => c.nature?.picks?.temper === "wild" }, { why: "it charges in", by: -.3, is: c => !!c.nature?.fights?.is.rush },
  { why: "it has a fighter's reactions or tricks", by: -.3, is: c => !!c.reactive?.length || c.powers?.some(p => /^(Reactive Strike|Sneak Attack|Sudden Charge|Shield Block)$/.test(p.name)) }, { why: "a zealot", by: -1, is: c => !!c.creed?.fanatic }, { why: "of a kind that stands its ground", by: -.3, is: c => ARRIVES.bears[0].is({ ...c, discipline: "none" }) }
] };
const trades = new WeakMap();
/** How little of a fighter it is: 0 for whoever is one, else the sum of NO_FIGHTER's rows. */
export function noFighter(c) { let v = trades.get(c); if (v === undefined) { v = c.role || !c.traits.includes("humanoid") || !c.langs?.length || c.mind === "mindless" || c.mind === "animal" ? 0 : NO_FIGHTER.rows.reduce((n, r) => n + (r.is(c) ? r.by : 0), 0); trades.set(c, v = v + 1e-9 >= NO_FIGHTER.at ? v : 0); } return v; }
/* WHAT A LIFE IS WORTH TO A PERSON (N9b; intent.mjs: hadEnough). As HUNTS for a hunter's hide: at FLIGHT.never of its health or less, one who can speak for itself weighs what it is there for against its life, and goes though its side isn't losing yet; what weighs on it anyway and the rows that fit, added up; at 1 it goes. Only where its nature is silent on giving up or names its own wounds. EVERY NUMBER IS A FIRST GUESS. */
export const LIVES = { winning: 3, rows: [
  { why: "no fighter by trade", by: .6, is: c => noFighter(c) > 0 }, { why: "it came for money, or for what it can carry off", by: .4, is: c => c.nature?.picks?.wants === "loot or trophies" }, { why: "it wants to be left alone", by: .4, is: c => c.nature?.picks?.wants === "to be left alone" }, { why: "timid", by: .3, is: (c, temper) => temper === "timid" },
  { why: "its blood is up", by: -.4, is: c => c.nature?.picks?.temper === "wild" }, { why: "proud", by: -.2, is: (c, temper) => temper === "proud" }, { why: "it charges in", by: -.3, is: c => !!c.nature?.fights?.is.rush }, { why: "it keeps its place, or its orders", by: -.3, is: c => ["its place kept", "its orders"].includes(c.nature?.picks?.wants) }, { why: "of a kind that stands its ground", by: -.6, is: c => ARRIVES.bears[0].is({ ...c, discipline: "none" }) }
] };
/* MERCY WITH THE DOOR STILL OPEN (N9b; intent.mjs: pleads). One who gives up and has words for it (ASKS) runs, or lays down its arms where it stands: what speaks for asking is added up; at 1 it asks. Not one who runs to fetch others. EVERY NUMBER IS A FIRST GUESS.
     beside  for each foe next to it, two at most        far  for each move to the way out after the first, four at most        spent  at FLIGHT.late of its health or less        last  none of its own still fights that it knows of */
export const PLEADS = { beside: .3, far: .1, spent: .2, last: .15, rows: [
  { why: "no fighter by trade", by: .3, is: c => noFighter(c) > 0 }, { why: "its own nature says it yields", by: .5, is: c => c.nature?.cornered?.is === "yields" }, { why: "whoever was trained knows what terms are", by: .2, is: c => ["trained", "drilled"].includes(c.discipline) },
  { why: "it fights on when cornered", by: -.7, is: c => !!c.nature?.cornered && c.nature.cornered.is !== "yields" }, { why: "proud", by: -.2, is: (c, temper) => temper === "proud" }, { why: "its blood is up", by: -.3, is: (c, temper) => temper === "wild" }, { why: "timid: it bolts", by: -.1, is: (c, temper) => temper === "timid" },
  { why: "of a kind that stands its ground", by: -.4, is: c => ARRIVES.bears[0].is({ ...c, discipline: "none" }) }, { why: "of a kind inclined to run", by: -.4, is: c => ARRIVES.bears[1].is(c) }
] };
/* NO HERO (N9b; intent.mjs: lags). One who is no fighter lets others go first: how little of a fighter it is, and for each of its side who stands nearer to the foe (two at most) `front`; less for its own kind about it (`crowd`, three at most: a mob has courage), for a blow it took (`stung`), for foes who look beaten (`beaten`, when all do) and for each turn it has hung back already (`waited`), and as each was born, `nerve` either way. From `at` on it stays where it is and throws or shoots what it has. Nobody within `near` feet. EVERY NUMBER IS A FIRST GUESS. */
export const LAGS = { at: 1.1, front: .25, fronts: 2, crowd: .15, crowds: 3, stung: .3, beaten: .4, waited: .1, nerve: .25, near: 15 };
/* A POST UNDER FIRE (N9b; intent.mjs: presses). Hurt in its turn with nobody inside its place, a guard with a mind of its own minds the bounds less: so many feet more for each such turn, `most` in all; a quiet turn takes one back. EVERY NUMBER IS A FIRST GUESS. */
export const POST = { presses: 10, most: 50, mindless: 120 /* N9d, a first guess: one without a mind, or with an animal's, goes at whoever hurts it from as far as this off its place */, minds: 2 /* N9d, a first guess: and keeps after them this many of its turns from the last hurt (one quiet turn more) */, rush: 1 /* N9d, a first guess: so many Strides and its reach get it to them: then it goes the first time */ };
/** What a nature may name as reason enough at any health: [the word in `givesUp.early`, the pick of schema.mjs (alsoGivesUp) that says it in a file]. */
export const OWN_WORDS = { "half its side is gone": "half its side", "its leader falls": "its leader", "nothing it tries works": "nothing works", "its prize slips free": "its prize" };
/* RUNNING FOR HELP (intent.mjs: fetches): "if they are running for help that's totally different". It is no morale: the creature may be whole. Every number is a FIRST GUESS.
     hurt      the fight is turning when one of its side is down, or when so much of its own health is gone,
     even      ... and the foes weigh at least so much against its own (as FLIGHT.losing is reckoned)
     far       it tries only when it can get out: the way there is at most so many of its moves (two turns of running)
     winning   it never goes when its side is clearly winning: foes are down or badly hurt, and the balance is so far on its own side
   WHO, in this order: whom a leader sends (its freest: the fewest foes beside it, then the nearest to the way there); else one who gives the alarm, at once; else one whose nature fetches others, when the fight is turning. A leader stays while anybody follows it, and goes itself when it is the last; one with a foe beside it leaves it, for one turn, to another of its kind who has none.
   How far off they are, and so when they come, is a matter of the place (NEARBY in lineup.mjs) */
export const FETCH = { hurt: .5, even: 0, far: 6, winning: .2, door: 1 /* A FIRST GUESS, a ruling and not a rule of the game: one who runs for help and reaches the way out in a turn is at the door, not through it; it is gone at the start of its next turn. So the heroes get one round to stop it ("that is the risk of letting them get away"): 0 lets it leave in the turn it arrives, as N8c did, when about 90% of runners were gone before any hero could act. Plain flight is not held up: only the one who goes for help. */ };
/** COMING BACK: so many rounds after it left it is in the fight again, with the health it left with, if the fight still goes on: somebody of its side still stands. Once a fight. A FIRST GUESS. */
export const BACK = { rounds: 3 };
/* WHAT BECOMES OF ONE THAT RAN, where its nature doesn't say ("It's really a case by case basis"): the first row that fits. fed: it has brought someone down here; den: it stood within `near` feet of a guarded square. THESE ARE DEFAULTS, for the owner to look over. */
const watcher = /\b(scouts?|sentry|lookout|guard|watcher|watch|vanguard)\b/i;
export const NEAR_DEN = 25, AFTER = [
  { what: "fetches others", is: c => alarm(c), why: "A scout, a sentry or a guard is there to give the alarm: it runs to tell the others." },
  { what: "comes back when it can", is: (c, w) => c.mind === "animal" && (w.fed || w.den), why: "An animal driven off its kill or its lair comes back to it when it can." },
  { what: "comes back when it can", is: (c, w) => w.den, why: "Whoever guards a lair or a hoard comes back to it when it can." },
  { what: "gone for good", is: c => c.mind === "animal", why: "A hurt animal with nothing of its own there looks for an easier meal somewhere else." },
  { what: "lurks and follows", is: c => c.undead || c.mind === "cunning" && ["none", "pack"].includes(c.discipline) || ["dragon", "hag", "fey"].some(t => c.traits.includes(t)) && c.mind !== "simple", why: "A hunter with wits of its own, or one who lives for its hunger, keeps near and waits for a better hour." },
  { what: "gone for good", is: () => true, why: "Whoever ran to save its life has had enough." }
];
/** One whose work is to give the alarm ("at once for a sentry kind"): its own name says so, it has a language to give it in and a mind of its own. */
export const alarm = c => c.langs.length > 0 && c.mind !== "mindless" && c.mind !== "animal" && !c.construct && watcher.test(c.name);
/** What this one does once it has fled: its nature's own pick, else its kind's. */
export const afterOf = (c, w = {}) => c.nature?.afterFleeing?.is ?? AFTER.find(r => r.is(c, w)).what;
/* the design: "A side may surrender once most have fallen". most: more than this share of the side is gone. farMoves: then one who can ask for mercy asks for it, when the way out is more than so many of its moves off, in place of running under fire */
export const SURRENDER = { most: .5, farMoves: 4 };
/* NAMED MISTAKES (--mistakes, step N6; mistakes.mjs plays them). The design: "Named mistakes fire from a cause the player can see, never from a bare roll ... Dice may only tip a close call ... never, and always, are both faults. Mind is the moves it owns and the mistakes it makes."
   WHO GETS WHICH. A creature errs by three things: its Mind (what it can't work out), its Discipline (what nobody holds it back from) and its temper (what runs away with it): a row names all three, and a creature needs to fit each. The mindless have none (theirs is a fixed way), nor have constructs (they do what they were made to do).
   A tactician has three of the seven and gives little for them; one who is Drilled as well has none.
   HOW MUCH. `pull`, by Mind: how many of its own usual blows (blowBase, blowLevel) of the damage it expects from its plain turn it gives up for the mistake. Dearer than that: it keeps its head. Within `close` of that line it is a close call, and only then a die decides, evenly.
   A turn that is BETTER than its plain one, by its own reckoning, is no mistake and is never told as one. price: "safety": what it gives up is no damage but its safety, so more damage doesn't make it the better turn.
     name    what the replay calls it          cause  its key in CAUSES (mistakes.mjs), something in its packet or its own fight memory          why    that cause, in words
     looks   what a watcher sees               lasts  for how long          most   so many of its turns running at the most, then it comes to itself
     bends   which of its weights are others while it lasts          natures  of the ten: only these (none named: all that fit)          crowd  bunching: so many friends at one foe already (one for the ogre)          tenOnly  nobody without a written nature has it
     band    [lowest, highest]: the share of the chances at which it should show, WRITTEN BEFORE THE FIRST COUNT, with `band_` why. A chance: a turn that begins with the cause seen, by one who has the mistake. Shown: the turn it then took is another than its plain one.
   Every number and every band is a first guess. No table file reaches them. */
const CALM = { waits: 0, wary: 0, keepsClear: 0, thirdShield: 0, thirdScare: 0, thirdRetch: 0, spareUnder: 0, shoots: 0, shotPull: 0, shootsUntil: 0 };
/* A PACK HUNTER'S WAY IS ONE QUARRY TOGETHER (N8g). So a mistake that takes it off the one its pack is on isn't its kind of mistake: only a really hard blow (stings: 3, three tenths of its health) can make it turn on somebody else, and leaving costs it, beside the damage, so many of its own usual blows (strays), which its pull has to pay. Its
   mistakes are the others: it runs after the quarry that runs, crowds in with the rest round one and never looks behind it, goes too far to finish that one. Those cost it nothing more. Both numbers are FIRST GUESSES (seed 1555: seven dire wolves, one quarry, eight mistakes in two rounds, seven quarrels) */
export const PACK = { strays: 1.5, stings: 3 };
/* a nature that names a mistake as its own: so many times the pull (N8f, FIRST GUESS) */
export const PRONE = 2;
export const MISTAKES = [
  { key: "tunnel", name: "tunnel vision", cause: "stung", why: "that one has just hurt it", looks: "It leaves an easier or nearer foe and goes for whoever has just hurt it, and nobody else counts. Used by: the one with the shield hits it hard and draws it off.", lasts: "that turn", most: 2,
    minds: ["animal", "simple", "cunning", "tactician"], disciplines: ["none", "pack", "loose", "trained"], tempers: ["wild", "proud"], natures: ["Dire Wolf", "Goblin Warrior", "Xulgath Warrior"], pull: { animal: 1, simple: 1, cunning: .6, tactician: .25 }, bends: { sharePull: 0, waits: 0 },
    band: [.1, .6], band_: "whoever hurt it is often the one it is at anyway, and then nothing shows; a proud mind that never turns on its tormentor isn't proud" },
  { key: "pride", name: "pride", cause: "shrugged", why: "that one has shrugged off its power", looks: "It tries the same power once more on the very one who has just shrugged it off. Used by: the one with the strong save provokes it to waste another.", lasts: "that one power", most: 1,
    minds: ["simple", "cunning", "tactician"], disciplines: ["none", "pack", "loose", "trained"], tempers: ["proud"], pull: { simple: 1, cunning: .8, tactician: .4 }, bends: {},
    band: [.2, .8], band_: "a temper's mistake, so often; but not when someone else is much the better mark" },
  { key: "gloat", name: "cruelty", cause: "lying", why: "that one lies at its feet and nobody who has stung it is in reach", looks: "Its first blow goes to one who is down, with others still standing. Used by: they have that blow free, and hurting it calls it off.", lasts: "one blow", most: 2,
    minds: ["simple"], disciplines: ["none", "loose"], tempers: ["wild"], natures: ["Ogre Warrior"], tenOnly: true, pull: { simple: 1.1 } /* .8 at first: too little for the nature's own sentence, "while another foe stands within its reach": a blow of its hook at that one is worth 1.1, so it never did (mistakes.test.mjs, "cruelty") */, bends: {},
    band: [.3, .9], band_: "\"It enjoys it\": more often than not, but a good target beside it wins sometimes" },
  { key: "overreach", price: "safety", name: "overreach", cause: "nearlyDown", why: "that one is nearly down, though others stand by", looks: "It runs or strikes past safety to finish that one: past a foe who strikes at whoever passes, ahead of its friends, without its shield. Used by: the hurt one draws it in among the others.", lasts: "that turn", most: 2,
    minds: ["animal", "simple", "cunning", "tactician"], disciplines: ["none", "pack", "loose", "trained"], tempers: ["wild", "proud", "steady"], natures: ["Dire Wolf", "Goblin Warrior", "Xulgath Warrior", "Ogre Warrior"], pull: { animal: .8, simple: 1, cunning: .6, tactician: .25 }, bends: CALM,
    band: [.1, .6], band_: "the nearly beaten one is often its plain choice too, with nothing to be careful of on the way" },
  { key: "chase", name: "chasing", cause: "ran", why: "that one stood beside it and has run", looks: "It runs after one who has got away from it, past others and out of its place. Used by: a quick hero leads it off.", lasts: "that turn", most: 2,
    minds: ["animal", "simple", "cunning"], disciplines: ["none", "pack", "loose"], tempers: ["wild", "proud", "steady"], natures: ["Dire Wolf", "Goblin Warrior", "Xulgath Warrior", "Ogre Warrior"], pull: { animal: 1.2, simple: 1, cunning: .5 }, bends: { waits: 0, shoots: 0, shotPull: 0, shootsUntil: 0, flanks: 0 },
    band: [.15, .7], band_: "\"Loose discipline and below\": it should be seen in most fights with a runner, but not when there is a good blow to be had where it stands" },
  { key: "bunch", name: "bunching up", cause: "crowding", why: "its side is crowding round that one and nobody leads them", looks: "It squeezes in at the foe its friends are already round, though another stands free. Used by: they stand close together for anything that hits an area, and the others are left alone.", lasts: "that turn", most: 3,
    minds: ["animal", "simple", "cunning"], disciplines: ["pack", "loose"], tempers: ["wild", "proud", "steady", "timid"], natures: ["Ogre Warrior"], crowd: 2, pull: { animal: .8, simple: .8, cunning: .4 }, bends: { waits: 0, flanks: 0 },
    band: [.1, .6], band_: "the crowd's foe is often the nearest and the most hurt, so the plain choice too" },
  { key: "blind", name: "the wrong save", cause: "unseen", why: "it hasn't yet seen that one resist", looks: "It throws its power at whoever is nearest, and he is the very one who is best at withstanding it. Used by: whoever is strong in body stands in front of the breath and the poison.", lasts: "until it has seen that one resist", most: 2 /* first guess, as for the other mistakes of a whole turn */,
    minds: ["animal", "simple"] /* not Cunning: minds.mjs, "picks its targets"; it reads them (READS) */, disciplines: ["none", "pack", "loose", "trained"], tempers: ["wild", "proud", "steady", "timid"], pull: { animal: .6, simple: .6 }, bends: {},
    band: [.2, .65], band_: "of three saves one is the best: a third by chance alone, more because the sturdy stand in front (shown here: the save it asks for is that hero's best one)" }
];
/* WHO READS ITS FOES (--mistakes): in place of "the wrong save" these Minds guess a foe's saves by what he wears, which shows (the module's packet names worn armour). edge: so much higher (1) or lower (-1) than the usual guess. A first guess, both the number and what each stands for:
   mail: strong of body and slow on his feet; leather: quick, no great body; robes: strong of will, weak of body */
export const READS = { minds: ["cunning", "tactician"], edge: 3, mail: { fortitude: 1, reflex: -1 }, leather: { reflex: 1, fortitude: -1 }, robes: { will: 1, fortitude: -1 } };
/* THE ORDER OF SAY: who wins when what a creature is, a call back, its morale, its intent, its temper, an order and its own mind disagree. The first in its row has the last word; `over` asks, and intent.mjs, mistakes.mjs and bands.mjs ask nothing else.
   One row for each Discipline, and one for a creature under a boss it is afraid of (BAND_KINDS: fears). A leader, in the turn it gives an order, always goes by it. */
export const SAY_WHY = {
  never: "What it is. The mindless, the bound and the fanatic never back down: neither their wounds nor a call moves them.",
  call: "The leader's call to fall back. It releases the Trained and the Drilled whatever else they are at; a Loose one with someone in its grip, or whose blood is up and who is hardly hurt, won't hear of it. One who is running already just runs on.",
  morale: "Giving up: to run, to yield, to turn at bay. It waits for nothing, so it comes before intent, temper and orders; only a Drilled one is held by an order that stands (\"only the plan's own fall-back or its leader falling releases it\").",
  about: "Its intent, where that is another thing than fighting somebody: its place, its meal, the one in its grip, a last stand. No mistake is made then, and an order waits.",
  temper: "A named mistake. For a Loose one it beats an order (\"when the plan and its own mind pull apart, its own mind wins\"); for the Trained and the Drilled the order wins (\"its band's plan wins over its own leanings\"), and for one who fears its boss (\"They obey out of fear\").",
  order: "The order it has heard. Against its own mind the Trained and the Drilled follow it whatever it costs; a Loose one gives up only so much for it (BANDS: gives) and has its reasons not to (hurt, stung, tired of it).",
  mind: "The turn its own mind would lay."
};
export const SAY = {
  none: ["never", "morale", "about", "temper", "mind"],
  pack: ["never", "morale", "about", "temper", "mind"],
  loose: ["never", "morale", "about", "temper", "call", "order", "mind"],
  feared: ["never", "call", "morale", "about", "order", "temper", "mind"],
  trained: ["never", "call", "morale", "about", "order", "temper", "mind"],
  drilled: ["never", "call", "about", "order", "morale", "temper", "mind"]
};
/** Does a have its way over b, for one of this row? */
export const over = (row, a, b) => { const l = SAY[row], p = l.indexOf(a), q = l.indexOf(b); return p >= 0 && (q < 0 || p < q); };
/* BANDS (--bands, step N7; bands.mjs plays them). A row for each Discipline, with the sentence of docs/features/minds.md (its words in scripts/minds.mjs) it was read from. Every number is a first guess.
     orders  takes spoken ones        gives   how many of its own usual blows, of the damage it expects from its own turn, it gives up for the order; null: whatever it costs        hurt   so much of its HP gone: it looks after itself first
     (whether it still gives up under orders: SAY)        falls   "next" (in line takes over) or "apart", when its nature doesn't say: a stand-in for the pick a GM makes on the band */
export const BANDS = {
  none: { orders: false, from: "it works with nobody: no plan reaches it and what its allies do is only part of the scenery" },
  pack: { orders: false, from: "no orders and no plan, but by instinct it fights beside its own: it joins an ally on a target" /* `focus` and `follows` above, and the wolf's pShared: that is in the brain already */ },
  loose: { orders: true, gives: .6, hurt: .5, falls: "apart", from: "it follows its band's plan while that suits it; when the plan and its own mind pull apart, its own mind wins" },
  trained: { orders: true, gives: null, hurt: null, falls: "next", from: "its band's plan wins over its own leanings until its own \"givesUp\" line is reached" },
  drilled: { orders: true, gives: null, hurt: null, falls: "next", from: "its band's plan wins even at its own cost: only the plan's own fall-back or its leader falling releases it" }
};
/** What a nature's "under a leader" line (natures/first-ten.md) makes other. fears: what it gives up under a leader of a higher level than its own. lasts: an order holds it for so many rounds. */
export const BAND_KINDS = {
  "Goblin Warrior": { lasts: 2, falls: "apart" /* the fall itself: not said, so as its Discipline */, from: "A commando's plan holds for about a round, because the leader too runs off after glory." },
  "Xulgath Warrior": { fears: 3, falls: "apart", from: "A cruel leader makes them hold to one target. They obey out of fear, so when the leader falls each goes back to its own hunt." },
  "Ogre Warrior": { fears: 3, falls: "apart", from: "With a strong boss in sight it does as it is told." },
  "Hobgoblin Soldier": { falls: "next", from: "An officer's order wins over everything, even their own lives. If the officer falls, the next in rank should take over at once." },
  "Boggard Swampseer": { fears: 1.2, falls: "apart", from: "Under someone stronger, a demon or a bigger boggard, it obeys while it must and looks for its chance." }
};
/* WHOM A LEADER NAMES, by its own Mind (an animal and the mindless never lead): the foe with the highest sum, of those it perceives itself.
     near   off for each 25 feet he is from its people, on the average        hurt   he looks badly hurt (a quarter of it: hurt)        on   each of its people already at him, three at most        soft   he was seen to heal or cast
     same   it has named him already        stung   he hurt the leader last        holds, retreats   knows how to hold a place, and when to call them back (Simple: "one idea at a time"; Cunning: "knows when a fight is lost") */
export const LEADS = {
  simple: { near: 1, hurt: .5, on: .3, soft: 0, same: 1, stung: 1.5, holds: false, retreats: false },
  cunning: { near: 1, hurt: 1.5, on: .4, soft: 0, same: 1, stung: .3, holds: true, retreats: true },
  tactician: { near: 1, hurt: 1.5, on: .4, soft: 1.2, same: 1, stung: 0, holds: true, retreats: true }
};
/** "Hold this door": how near the square they stay, and how near a foe comes to it, or to one of them, before the order becomes "that one". */
export const HOLD = { feet: 15, near: 30 };
/* IS IT THE SORT TO HAVE A PLACE HELD (N8h; bands.mjs: keepsPlace)? A guarded square is there; whether its leader makes the band wait at it is weighed by the leader's own written nature: over 0 it does. (Seed 9964: four orcs, every one of them about charging in, called back to a hoard by the first of them, threw javelins from there at 80 feet.) One without a written nature holds, as before. EVERY NUMBER IS A FIRST GUESS.
     base    a guarded place is worth something to anybody        place   it wants its place kept        orders   it wants its orders        line    it guards, or holds a line        cool    a steady or timid head        more    times (foes - own) / (foes + own), when more of them stand
     rush    it charges in        sport   it fights for sport, a meal, loot or trophies: that is where the foes are        wild    its blood runs away with it */
export const KEEPS = { base: .5, place: 1, orders: .5, line: .5, cool: .25, more: .6, rush: -.75, sport: -.5, wild: -.25 };
/** "Fall back": called when so much of the side is gone and more foes than friends stand (and by FLIGHT.never, unless there are others near by to fall back to). fresh: a Loose one with a wild or proud temper and less than this of its HP gone won't hear of it. */
export const RETREAT = { gone: .5, fresh: .25 };
/* FEAR (N8g; fear.mjs plays it). What a creature has just SEEN goes into the same sum as its morale: at 1 it doesn't simply fight on. What lasts (wounds, losses, the odds) stands in MORALE, ODDS and the natures' own numbers; here is what is fresh, and is over in a round or two. EVERY NUMBER IS A FIRST GUESS.
     fell      a friend dropped in its sight since its last turn        beside  ... within `near` feet        blow   ... who was hardly hurt before: one blow did it        chief  ... and that was the leader, or the biggest of its side
     struck    one blow took `hard` of its health (twice that: twice as much)        crit   a critical hit on it        cowed  for each point of frightened
     alone     it came with others, none stands within `company` feet and two foes or more within `close`
   and what steadies it, taken off after its kind's share is reckoned:
     mates     each friend within `company` feet more than there are foes within `close`, three at most        leader  its leader stands        beaten  its foes look badly hurt or lie there, on the average        felled  its own blow has just brought one down        odds  its side stands half as many again as the foes still fit to fight (less in proportion down to even numbers)
     nerve     so much more or less for this one creature: some of a kind are braver than others        fades   what is left of a fright a turn later        cap  no fright is worse than this, however many fell        least   a smaller fright than this moves nobody, whatever else weighs        most  so many turns running, then it comes to itself
     gives     backing away must gain so many feet        keep   ... and more than this is far enough        door  the way out is near: so many of its moves        calls  a kind for whom fear counts this much runs to the others near by though nothing says it fetches anybody */
export const FEAR = { fell: .3, near: 10, beside: .25, blow: .25, chief: .3, struck: .35, hard: .3, crit: .15, cowed: .15, alone: .3, company: 30, close: 15, mates: .1, leader: .25, beaten: .4, felled: .4, odds: .5, nerve: .15, fades: .5, cap: 1.5, least: .2, most: 2, gives: 10, keep: 30, door: 2, calls: 1,
  /* HOW MUCH IT COUNTS, by kind: the first row that fits (after those who never give up: firm in intent.mjs, and whatever was made). A written nature's own word first, then the temper, then the kind */
  kinds: [
    { kind: "a swarm", by: 0, is: c => c.nature && c.traits.includes("swarm") /* none of it sees a friend fall (N8i) */ },
    { kind: "off at the first hard blow", by: 1.5, is: c => c.nature?.picks?.givesUp === "at the first hard blow" },
    { kind: "easily frightened off", by: 1.4, is: (c, temper) => temper === "timid" },
    { kind: "no fighter by trade", by: 1.2, is: c => noFighter(c) > 0 },
    { kind: "hunts in a pack", by: .4, is: c => c.discipline === "pack" /* a pack leaves when the pack is losing, not from one death */ },
    { kind: "brave only in numbers", by: 1.2, is: c => c.nature?.givesUp.early?.includes("half its side") || c.nature?.picks?.givesUp === "when half its side is gone" },
    { kind: "under orders", by: .4, is: c => ["trained", "drilled"].includes(c.discipline) },
    { kind: "wades in", by: .6, is: c => !!c.nature?.fights?.is.rush || c.nature?.picks?.shoots === "only when it can reach nobody" },
    { kind: "stands its ground", by: .5, is: ARRIVES.bears[0].is }, { kind: "proud", by: .5, is: (c, temper) => temper === "proud" },
    { kind: "inclined to run", by: 1, is: ARRIVES.bears[1].is }, { kind: "in between", by: .7, is: () => true }
  ] };
/* HOW IT ANSWERS A FRIGHT (N8i; fear.mjs: quails). Which answer suits whom is added up from what it is, what its nature says and what it carries; the rows that fit it count, all of them. EVERY NUMBER IS A FIRST GUESS.
     grit      how far beyond its measure (1, as in `shaken`) a fright must go before this one does anything else than fight on the harder: the sum, times the share of its health it still has. So one that charges in gives way late, sooner when it is hurt, and never "never"
     shots     over 0, backing off and shooting is its way of being afraid; else it throws or shoots, afraid, only when it could get at nobody this turn, and otherwise presses on, gives ground or stands off, for one turn and no more (`balks`)
     scatters  a friend cut down whole at its side: a person stands rooted, whoever fits here gives ground, if there is any to give */
/* N10a, A TRIAL (the switch `squares` of playFight; off: nothing of it runs). Before it walks up to somebody, one with the mind for it (minds) compares every square it could strike that foe from for the same number of moves, and takes the best when that beats the nearest by `margin`:
     flank    it flanks its foe there            exposed   for each OTHER foe on its feet whose reach covers the square
     shots    for each foe with something to shoot that has a clear line to the square; half when the square gives cover        walk   for each square of the way (the nearest wins a tie)
   Every number is a first guess; the trial is there to find which of them are worth counting.
   N10b, WHERE IT STOPS when it can reach nobody this turn (brains.mjs: halt): every square it can get to, weighed:
     next     it could Stride and Strike its foe from there next turn (half: with two Strides)      exposed   for each foe whose reach covers it; `charge` for each who gets there with one Stride (`stride` feet: what it takes a hero's to be) and still Strikes
     shots    as above      far   for each square still between it and its foe */
/* N12a: what parts two foes that a creature's leanings weigh alike (intent.mjs, goesFor): each far smaller than the smallest leaning (.3) */
export const TIES = { hurt: .05, shared: .02, held: .02 };
/* N11b: a third Strike is made when it hits at least this often (on an 11 on the die: agreed with the module's own rule for its thinker) */
export const THIRD = { good: .5 };
export const SQUARES = { minds: { mindless: 0, animal: 0, simple: .5, cunning: 1, tactician: 1 } /* how much it minds who reaches a square; seeking and shunning a flank is for `wise` and `drilled` only */, flank: 1.5, exposed: 1, shots: .4, walk: .02, margin: .25, next: 1, charge: .6, stride: 25, far: .03, flanked: 1.5, back: .8 /* N10e: its back is open there to a second foe within a Stride */, drilled: ["trained", "drilled"], wise: ["cunning", "tactician"] /* N10d, the owner: "intelligent creatures would also be aware of flanking and want to get into flanking and avoid being flanked when possible": a square on which two foes who reach it stand on opposite sides of it counts this much against it, for these minds. A weight, no always */, stepWith: 3 /* N10f: it Steps out of a flank only with this many actions left: the Step costs it a blow */, perch: .5 /* N10c: a shooter moves to a better square to shoot from only for this much: the Stride costs it its third shot */ };
export const ANSWERS = { balks: 1, mad: { over: .3, one: 30 } /* N9e, first guesses: frightened this far beyond what it bears, one in so many loses its head and charges, bow or no bow */, scatters: c => c.mind === "animal" && !!c.nature,
  grit: [
    { why: "it charges in", by: .35, is: c => !!c.nature?.fights?.is.rush }, { why: "it shoots only when it can reach nobody", by: .15, is: c => c.nature?.picks?.shoots === "only when it can reach nobody" }, { why: "of a kind that stands its ground", by: .2, is: ARRIVES.bears[0].is },
    { why: "proud", by: .2, is: (c, temper) => temper === "proud" }, { why: "wild", by: .1, is: (c, temper) => temper === "wild" },
    { why: "no fighter by trade", by: -.3, is: c => noFighter(c) > 0 }, { why: "timid", by: -.5, is: (c, temper) => temper === "timid" }, { why: "brave only in numbers", by: -.3, is: c => c.nature?.picks?.givesUp === "when half its side is gone" || !!c.nature?.givesUp.early?.includes("half its side") }, { why: "off at the first hard blow", by: -1, is: c => c.nature?.picks?.givesUp === "at the first hard blow" }, { why: "of a kind inclined to run", by: -.3, is: ARRIVES.bears[1].is }
  ],
  shots: [
    { why: "a weapon made for shooting", by: .5, is: c => c.strikes.some(s => s.ranged && !s.thrown && !s.spell) }, { why: "only something to throw", by: -.25, is: c => !c.strikes.some(s => s.ranged && !s.thrown) }, { why: "nothing to fight with hand to hand", by: 1, is: c => !c.strikes.some(s => !s.ranged && !s.spell) },
    { why: "shooting is its way", by: .5, is: c => ["until a foe is beside it", "until its friends are close"].includes(c.nature?.picks?.shoots) || !!c.nature?.picks?.about.includes("shoot or cast") }, { why: "it shoots only when it can reach nobody", by: -.25, is: c => c.nature?.picks?.shoots === "only when it can reach nobody" }, { why: "it charges in", by: -.5, is: c => !!c.nature?.fights?.is.rush },
    { why: "timid", by: .25, is: (c, temper) => temper === "timid" }, { why: "proud", by: -.25, is: (c, temper) => temper === "proud" }, { why: "of a kind that stands its ground", by: -.25, is: ARRIVES.bears[0].is }
  ] };
/* AT THE DOOR (N8i; fear.mjs, intent.mjs: slipsOff). A fright has taken it to the way out and it stands there: it goes for good when what lets it go outweighs what holds it, and turns to fight when it doesn't; it never just stands there. Only when its side is losing (FLIGHT.losing): so a creature over 30% of its health leaves by this door alone, when nothing calls it back. EVERY NUMBER IS A FIRST GUESS.
     goes      fright  times what is left of the fright, 1 at most        alone  none of its own still fights that it knows of        hurt  times the share of its health that is gone        odds  times the balance
     holds     friend  for each of its own who still fights, two at most        leader  its leader stands        place  it wants a place kept, or its orders        kind  times what its kind stands beyond the usual (STANDS)        whole  times what it still has of its health above FLIGHT.never: whoever is hardly hurt goes only when little else holds it */
export const AT_DOOR = { fright: .6, alone: .3, hurt: .8, odds: .5, friend: .5, friends: 2, leader: .4, place: .5, kind: 1, whole: .6 };
/* A THREAT BEFORE THE BLOW (N8i; brains.mjs: threatens). To Demoralize is weighed against the blow it costs, in damage: the odds that the shout works, times what a frightened foe is worth (`frightened` for each point, and `off` of its own blows where the frightened are off guard to it), and `likes`, in its own usual blows: whoever would rather be feared than fight. Only for a creature with a nature. EVERY NUMBER IS A FIRST GUESS. */
export const THREATS = { off: .5 /* about two and a half blows at one off guard, each a fifth better */, late: .3 /* it could strike nobody this turn anyway: what the lost step costs */, shots: .5 /* walking up to be heard: so much of the shots it could have had instead, for it is nearer then */, again: 1 /* with each threat it has made in this fight the next is worth less to it: half after one, a third after two */,
  likes: [
    { why: "it would rather be handed what it wants", by: .4, is: c => ["loot or trophies", "captives"].includes(c.nature?.picks?.wants) }, { why: "it wants them gone, not dead", by: .4, is: c => ["to be left alone", "its place kept"].includes(c.nature?.picks?.wants) },
    { why: "it enjoys their fear", by: .2, is: c => c.nature?.picks?.wants === "sport" }, { why: "proud", by: .2, is: (c, temper) => temper === "proud" }, { why: "wild", by: .1, is: (c, temper) => temper === "wild" }, { why: "it waits for nothing", by: -.15, is: c => !!c.nature?.fights?.is.rush }
  ] };
export const CLOSE = .15;   /* a close call: so many of its own usual blows either side of its `pull` */
/** THE TEMPER of a creature. The ten: their nature's word (temper in first-ten.struct.mjs), "rash" split by its sentence into wild and proud. Every other: the first row that fits its card; no card says it, so this is a guess, coarse on purpose. */
export const TEMPER_OF = { "Dire Wolf": "wild" /* "Its jaws are full and its blood is up" */, "Goblin Warrior": "wild" /* "rash: a new idea beats the old one" */, "Xulgath Warrior": "proud" /* "Showing off counts" */, "Ogre Warrior": "wild" /* "whoever hurt this one last, once it really stings" */, "Boggard Swampseer": "proud" /* "Shrewd, proud" */ };
const trait = (...l) => c => l.some(t => c.traits.includes(t));
export const TEMPERS = [
  { temper: "steady", is: c => c.discipline === "drilled" || c.undead },   /* held by orders, or past caring */
  { temper: "proud", is: trait("dragon", "devil", "genie", "hag", "nymph", "rakshasa") },
  { temper: "wild", is: trait("orc", "goblin", "gremlin", "demon", "giant", "troll", "kholo", "xulgath", "werecreature", "boggard") },
  { temper: "timid", is: c => c.mind === "animal" && ["tiny", "sm"].includes(c.size) },
  { temper: "wild", is: c => c.mind === "animal" || c.mind === "simple" },
  { temper: "steady", is: () => true }
];
/** FLYERS (--flying; flying.mjs). Every number a FIRST GUESS, set by what the words of the natures ask for and not by any count.
    caution: how much of a blow it would take back counts against the damage it does, by temper; wants: more or less for what it wants; simple: times that for a Simple mind; hurt: more by the share of its health that is gone.
    beside, near, far: how many blows it expects before its next turn from a foe it stands beside, from one a move off (strides: 25 feet), from one two moves off; shares: how much each friend on the ground takes off that.
    picked, apart: how much more a blow is worth at the one its nature picks, and at one who stands apart from the others; own: at having its own ability for it; takes: a dive that ends in a grip; grabs: times that for flying off, for one that opens with a grab.
    shooter: what being out of reach is worth to one that shoots, in blows; nearer: what coming nearer is worth when there is nobody to strike, in blows; low: from this much caution on it comes in high; waits: from how far off it means to swoop, as a share of its Speed; off: farther off than so many feet is no better; toss: a hundredth part either way; learns: so often an animal goes higher for having been hurt up there. */
export const FLYING = { caution: { timid: .7, steady: .3, proud: .15, wild: .08 }, wants: { "a meal": .05, "to be left alone": .15, "its place kept": -.15, "its orders": -.08, feeding: -.1, sport: -.05 }, simple: .6, hurt: 1, beside: 1.6, near: 1, far: .4, strides: 25, shares: .6, picked: .5, apart: .4, own: 1.25, takes: 1.6, grabs: .5, shooter: .5, nearer: .5, low: .1, waits: .6, off: 30, toss: 20, learns: 3 };
/* THE LADDERS OF A WRITTEN NATURE (--natures-all, step N8). A file under natures/all/ holds words only (natures/schema.mjs); here, and nowhere else, each word becomes the numbers of NATURE_ROWS and BAND_KINDS. EVERY NUMBER IS A FIRST GUESS, set beside what the ten hand-made rows
   above have for the same word; nothing was tuned on them, and no table file (--table) reaches them.
     pulls     by leaning, for the first place in `goesFor`, the second, and so on (the last for all after). `near` counts off for each move on the way; alone in the list it is all there is
     givesUp   each rung: the weights of its reasons, and what must have come about first (`before`: BEFORE in intent.mjs). "entry silent" has none: MORALE's row for its kind is played
     also      what each further reason adds          orders  what an order is worth (BAND_KINDS' fields)          falls  "If the leader falls"
     The rest: how far a post reaches, and the constants of a way of fighting, where a writer could only guess a number and so isn't asked */
export const LADDERS = {
  pulls: { near: [1.5, 1, .8, .6], small: [2, 1.5, 1], alone: [1.5, 1.2, 1], hurt: [2, 1.5, 1], shared: [1.3, .5, .4, .3] /* for each friend there, three at most: so a second leaning never beats the first by their number (N8f) */, same: [3, .8, .7], hurter: [4, 3, 2], prize: [1.5, 1.2, 1] }, nearOnly: 3, nearLeast: .6, nearAfar: .5, sameLeast: .4, stings: 2, stingsProud: 1,
  givesUp: {
    never: null,
    "only when alone and badly hurt": { gHurt: .85, gThinned: .35, gAlone: .35, gBadly: .5, before: "badly hurt, and none of the others left" },
    "when badly hurt and most of its side is gone": { gHurt: .8, gThinned: .7, gAlone: .3, gBadly: .5, gHalf: .5, before: "badly hurt, and most of the others gone" },
    "when badly hurt": { gHurt: 1.4 },
    "when half its side is gone": { gHurt: .7, gThinned: 2, gAlone: .2, gHalf: .5 },
    "when the fight turns": { gHurt: 1.35, gThinned: 2 /* "either will do": half its side is enough by itself (N8f; 1.8 before) */, gAlone: .1, gBadly: .5, gHalf: .5 },
    "at the first hard blow": { gHurt: 3, gThinned: 1.5, gAlone: .3 }
  },
  also: { "its leader falls": { gLeader: .5 }, "nothing it tries works": { gVain: .45, vainAfter: 3 }, "its prize slips free": { gLost: .5 }, "it has its meal": { gFed: .15 }, "half its side is gone": { gThinned: 1.8, gHalf: .5 }, "it is the last one up": { gAlone: .3 } },
  holdsOn: -.5, post: { "the spot itself": 10, "the ground around it": 25, "the whole place": 40 }, mealFeet: 10, pounceFeet: 20, patience: 5,
  friendsNear: 2, always: 12 /* "until a foe is beside it": more friends than there ever are */, nearFeet: 10, cruel: .3, backFeet: 5, croakFeet: 15, shotFeet: 15 /* for one who shoots, whom it can hit from where it stands is near: so many feet count as one move of a walker, so it stays with its target only while another isn't clearly nearer (N8f, FIRST GUESS) */, sticks: 1.5 /* a power at one foe: at another than the one it goes for only when it does that much more there (N8f, FIRST GUESS) */, tripEdge: 0 /* whoever picks "trips them" does so whether it is good at it or not (N8f; at 6, as for a creature that trips when it pays, six of the ten that picked it never did) */, slight: .3 /* "until a foe is beside it", but its shots are worth less than this share of the blows it could strike by going in: then they don't keep it from that (N8h, FIRST GUESS; a dart's one point against a pitchfork's blow) */, sport: { gVain: .3, vainAfter: 3 } /* "it enjoys the hurting": as the ogre's row above, "taking the sport away may end the fight" (N8f) */,
  orders: { "obeys while it suits": {}, "obeys for a while": { lasts: 2 }, "obeys out of fear": { fears: 3 }, "obeys a stronger one grudgingly": { fears: 1.2 }, obeys: {}, "knows no leader": {} }, falls: { "the next takes over": "next", "each for itself": "apart" }
};
/** The numbers of a written nature, out of its picks (natures/schema.mjs: picks): a column of NATURE_ROWS, null where its Mind's own number stands. */
export function numbersOf(p) {
  const L = LADDERS, out = Object.fromEntries(NATURE_ROWS.map(r => [r[0], null])), ways = new Set((p.ways ?? []).map(w => w.is)), about = p.about, last = about.at(-1), at = k => { const n = p.goesFor.indexOf(k); return n < 0 ? null : L.pulls[k][Math.min(n, L.pulls[k].length - 1)]; }, afar = last === "shoot or cast", line = about.includes("hold the line"), rush = ways.has("charges in"), eats = p.fallen === "feeds";
  Object.assign(out, { pNear: p.goesFor.length === 1 && p.goesFor[0] === "near" ? afar ? L.nearAfar : L.nearOnly : afar ? L.nearAfar : at("near") ?? L.nearLeast, pSmall: at("small"), pAlone: at("alone"), pHurt: at("hurt"), pShared: at("shared"), pSame: at("same") ?? L.sameLeast, pStung: at("hurter"), pPrize: at("prize") });
  if (out.pStung !== null) out.stings = L.stings; if (about.includes("answer a challenge")) { out.pStung ??= L.pulls.hurter[0]; out.stings = L.stingsProud; out.croakFeet = L.croakFeet; }
  if (L.givesUp[p.givesUp]) { const { before, ...w } = L.givesUp[p.givesUp]; Object.assign(out, w); for (const k of p.alsoGivesUp ?? []) for (const [n, v] of Object.entries(L.also[k])) out[n] = n === "vainAfter" ? v : Math.max(out[n] ?? 0, v); } if (p.held === "holds on" && p.givesUp !== "never") out.gHolding = L.holdsOn;
  if (p.wants === "sport" && L.givesUp[p.givesUp]) { out.gVain = Math.max(out.gVain ?? 0, L.sport.gVain); out.vainAfter ??= L.sport.vainAfter; }
  if (p.post) out.postFeet = L.post[p.post]; else if (p.wants === "a meal") out.postFeet = L.mealFeet; if (about.includes("lie in wait")) Object.assign(out, { pounceFeet: L.pounceFeet, patience: L.patience });
  if (p.shoots === "never") Object.assign(out, { shoots: 0, shotPull: 0 }); else if (p.shoots === "only when it can reach nobody") out.shotPull = 0; else if (p.shoots === "until its friends are close") Object.assign(out, { shotPull: 0, shootsUntil: L.friendsNear }); else if (p.shoots === "until a foe is beside it") out.shootsUntil = L.always; if (out.shootsUntil !== null) out.nearFeet = L.nearFeet;
  if (p.fallen === "keeps hitting") out.cruel = L.cruel; out.spares = eats || p.fallen === "keeps hitting" ? 0 : 1; if (!(eats && p.mind === "mindless")) out.fallen = 0;
  if (afar) out.backFeet = L.backFeet; if (ways.has("opens with a grab")) out.followUps = 2; if (p.discipline === "none" || line) out.flanks = 0; if (rush || line || afar) out.waits = 0;
  if (ways.has("trips them")) Object.assign(out, { trips: 1, tripsAlone: 1, tripEdge: L.tripEdge }); else if (ways.has("raises its shield")) out.trips = 0; if (p.ownSide) out.areaFriends = p.ownSide === "doesn't care" ? 1 : 0;
  return out;
}
/** What an order is worth to it, in BAND_KINDS' fields. */
export const bandOf = p => ({ ...LADDERS.orders[p.leader] ?? {}, ...(LADDERS.falls[p.leaderFalls] ? { falls: LADDERS.falls[p.leaderFalls] } : {}) });
/** The same for a card: out of its nature's own file, else its row above. */
export const bandKind = c => c.nature?.band ?? BAND_KINDS[c.name];
/* what the words fix, and no tuner may move */
const FIXED = new Set(["spares", "tripsAlone", "followUps", "fallen", "flanks", "waits", "trips", "areaFriends", "stings", "gHalf"]);
const FLAG = { o: "owned", t: "tunable", "-": "unused" };
/** Every number once for each Mind or Discipline it stands in: { name, of, kind, min, max, value, flag, means }. */
export const numbers = () => [[MIND_ROWS, MINDS, "minds"], [DISCIPLINE_ROWS, DISCIPLINES, "disciplines"], [NATURE_ROWS.map(([name, min, max, values, means]) => [name, min, max, values, values.map((v, k) => v === null ? "-" : FIXED.has(name) || k < 2 && name[0] === "g" ? "o" : "t"), means]), NATURED, "natures"]].flatMap(([rows, who, kind]) => rows.flatMap(([name, min, max, values, flags, means]) => who.map((of, k) => ({ name, of, kind, min, max, value: values[k], flag: FLAG[flags[k]], means }))));
const BLANK = () => ({ name: "default", minds: Object.fromEntries(MINDS.map(m => [m, {}])), disciplines: Object.fromEntries(DISCIPLINES.map(d => [d, {}])), natures: Object.fromEntries(NATURED.map(c => [c, {}])) });
/** The changes in a table file, as an object; no path: none. */
export const readTable = file => { if (!file) return null; let t; try { t = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { throw new Error(`The table ${file} can't be read: ${e.message}`); } tableFrom(t); return t; };
/** A whole table out of what a table file changes (nothing: the defaults). Throws in plain words at what it can't take. */
export function tableFrom(changes = {}) {
  const out = BLANK(), by = new Map(); for (const n of numbers()) { out[n.kind][n.of][n.name] = n.value; by.set(`${n.kind}.${n.of}.${n.name}`, n); } if (changes.name) out.name = String(changes.name);
  for (const k of Object.keys(changes)) if (!["name", "note", "minds", "disciplines", "natures"].includes(k)) throw new Error(`A table holds name, note, minds, disciplines and natures, not "${k}".`);
  for (const kind of ["minds", "disciplines", "natures"]) for (const [of, row] of Object.entries(changes[kind] ?? {})) for (const [name, v] of Object.entries(row)) { const n = by.get(`${kind}.${of}.${name}`); if (!n) throw new Error(`There is no number ${kind}.${of}.${name}.`);
    if (n.flag !== "tunable") throw new Error(`${of}'s ${name} is ${n.flag}: a table may not change it.`); if (typeof v !== "number" || !(v >= n.min && v <= n.max)) throw new Error(`${of}'s ${name} goes from ${n.min} to ${n.max}, not ${v}.`); out[kind][of][name] = v; }
  return out;
}
