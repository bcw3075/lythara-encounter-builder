/* THE TEN NATURES AS THE BRAIN READS THEM (--natures). Made by hand from natures/first-ten.md and first-ten.json, one field for each thing the brain uses: { is: what the code reads, from: the sentence of the nature it was read out of, word for word (intent.test.mjs looks for it in first-ten.json) }.
   Where a sentence can be read in two ways, or none says it, `read` says how it was read. No number stands here: every weight is in brain.table.mjs (NATURE_ROWS), by the creature's name.
     mind, discipline   the picks the nature makes, in place of the stat block's guess
     intents            which it may hold, the first rank first: [[intent, when it can be held], ...]; those in one inner list share a rank, and the likeliest of them (WHEN in intent.mjs) wins
     goesFor            the leanings of its aim, the strongest first, each a row of the table: near, small, alone, hurt, shared (whom its side is on), same (whom it was already on), hurter, prize. `held`: while it holds someone it aims at nobody else
     fights             its way of fighting: opens (the Strike it opens with: "grabbing"), holding (what it uses on the one it holds), powers (in which order, and on whom), rush (no shot while it can get there this turn), beside (the only weapon it uses on one next to it, while it has it in hand), shootsUntil (shoots while so few of its side are at a foe), shield (keeps an action for it), trips
     wants              what it wants here, and what ends that want: "a meal" (someone down), "feeding" (goes on until they are dead or it is hurt), "nobody in its place", "none"
     fallen             leaves | feeds | keeps hitting | robs
     held               holds on: with someone in its grip it stays with that one
     temper             steady | rash | timid: played by the size of its weights in the table (and pStung, cruel), not by code of its own
     givesUp            the things it weighs, each a row of the table (g...); [] never. early: what its own words name as reason enough at any health (OWN_WORDS); without that it waits for the owner's 15 and 30% (FLIGHT). before: what must have come about besides (BEFORE in intent.mjs)
     afterFleeing       what it does once it has fled, where a sentence says so; else its kind's default (AFTER in brain.table.mjs)
     leader, vain       whether its leader's fall, and that nothing it does works, weigh on it. silent: the nature says nothing of it, so it weighs nothing, and the sentence beside it is only the nearest there is
     cornered           what it does when it would give up and has no way out: fights on | yields | a last stand (the nearest, with all it has). unless: whose eyes keep it from yielding: "its leader" | "its own". asks: false: it doesn't ask for mercy with the rest of its side either (SURRENDER) 
     post               null, or what it guards
     lost               what it does when it has lost sight of every foe: follows (to where it last knew one) | waits | goes back (to its post) */
import fs from "node:fs";
/** The words themselves, a line of the module's profile each: what the packet's `mind` says to this creature. */
export const LINES = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("first-ten.json", import.meta.url), "utf8")).creatures.map(c => [c.name, Object.fromEntries(Object.entries(c.lines).filter(([, l]) => l && (l.pick || l.text)).map(([k, l]) => [k, { ...(l.pick ? { pick: l.pick } : {}), text: l.text ?? "", by: "gm" }]))]));
export const STRUCT = {
  "Zombie Shambler": {
    mind: { is: "mindless", from: "One hunger and nothing else." }, discipline: { is: "none", from: "Others of its kind are not friends, only more bodies going the same way." },
    intents: { is: [[["seize", "it holds someone or someone is down"]], [["bringDown", "always"]]], from: "grab hold, then bite what is held", read: "It goes for the nearest; once it has hold of someone, or someone lies there, it is feeding" },
    goesFor: { is: ["near"], from: "the nearest living creature, up or down; the dead and things that were never alive are no food" },
    fights: { is: { opens: "grabbing", holding: "Jaws" }, from: "After its fist hits, its next action is a Grab if it has one left." },
    wants: { is: "feeding", from: "It goes on feeding on a victim who falls, until the victim is dead." },
    fallen: { is: "feeds", from: "It goes on feeding on a victim who falls, until the victim is dead." }, held: { is: true, from: "Once it holds someone it stays on that one, whoever else is hitting it." },
    temper: { is: "steady", from: "It never flees, yields, hides, or waits for the others." }, givesUp: { is: [], from: "never" },
    leader: { is: false, from: "No order reaches it." }, vain: { is: false, from: "It never flees, yields, hides, or waits for the others." },
    cornered: { is: "fights on", asks: false, from: "It never flees, yields, hides, or waits for the others." },
    post: { is: null, from: "One hunger and nothing else." }, lost: { is: "follows", from: "charging straight in at a shamble", read: "Its pair (first-ten.json, pairs): the zombie follows as long as it exists" }
  },
  "Skeleton Guard": {
    mind: { is: "mindless", from: "It does the last thing it was made to do, to the letter." }, discipline: { is: "none", from: "Each one guards its own spot. It helps nobody and calls nobody." },
    intents: { is: [[["guard", "its place is entered or it is attacked"]], [["lurk", "always"]]], from: "It is a trap with legs: harmless until you cross the line, and it can be led to the edge and left there." },
    goesFor: { is: ["near"], from: "the nearest one inside the place it guards; nobody else matters" },
    fights: { is: { beside: "Scimitar" }, from: "the bow at anyone it sees coming, the scimitar once they are close", read: "The owner's reading: it does nothing hostile until its place is entered or it is attacked; once set off, it shoots anyone not next to it and uses the scimitar on anyone next to it" },
    wants: { is: "nobody in its place", from: "It follows an intruder only to the edge of that place, then goes back." },
    fallen: { is: "leaves", from: "it leaves the fallen where they lie" }, held: { is: false, from: "It does not feed, gloat or search" },
    temper: { is: "steady", from: "It was set to stand there." }, givesUp: { is: [], from: "never" },
    leader: { is: false, from: "Its maker's command should hold it completely, to the letter." }, vain: { is: false, from: "It was set to stand there." },
    cornered: { is: "fights on", asks: false, from: "It never flees, yields or goes to help another skeleton." },
    post: { is: "the guarded square of the setting when that is near, else the spot it starts on", from: "Each one guards its own spot.", read: "How far the place reaches is not said: `postFeet` in the table" }, lost: { is: "goes back", from: "then goes back" }
  },
  "Dire Wolf": {
    mind: { is: "animal", from: "A hunter that takes people for small, easy game." }, discipline: { is: "pack", from: "They close in together and leave together." },
    intents: { is: [[["flee", "it gives up and has a way out"]], [["guard", "its meal is down"]], [["seize", "always"]]], from: "It is here for a meal: one downed victim is enough.", read: "The owner's open question: drag that one off, or fight on? The engine can't drag, so it stands over its meal, bites whoever comes near, and is quicker to leave" },
    goesFor: { is: ["hurt", "small", "alone", "shared", "same", "near"], from: "the wounded, the smallest, or whoever stands apart; then whoever the pack is already on" },
    fights: { is: { holding: "Worry" }, from: "With someone held in its jaws, it uses Worry on its next turn." },
    wants: { is: "a meal", from: "It is here for a meal: one downed victim is enough." },
    fallen: { is: "leaves", from: "It is here for a meal: one downed victim is enough.", read: "first-ten.md, last section: the simulator \"lets every animal attack the fallen, which is wrong for the Dire Wolf and the Python while others still stand\"" }, held: { is: true, from: "once its jaws are shut on someone it hates to let go" },
    temper: { is: "rash", from: "Its temper is its weakness" }, givesUp: { is: ["hurt", "thinned", "alone", "fed", "holding"], early: ["half its side"], from: "when badly hurt, or when half the side is down; a dire wolf holds on longer than a common one" },
    leader: { is: false, from: "There are no orders in a pack." }, vain: { is: false, silent: true, from: "a dire wolf holds on longer than a common one" },
    cornered: { is: "fights on", silent: true, from: "a dire wolf holds on longer than a common one" },
    post: { is: null, from: "It is here for a meal" }, lost: { is: "follows", from: "it can smell and see who is hurt or alone" }
  },
  "Python": {
    mind: { is: "animal", from: "Slow to start, then one thing only: hold on." }, discipline: { is: "none", from: "Another snake is nothing to it." },
    intents: { is: [[["flee", "it gives up and has a way out"]], [["lurk", "it began hidden and nobody is near"]], [["guard", "its meal is down"]], [["seize", "always"]]], from: "ambush from hiding: one bite to get a hold, coils round the victim, then squeezing until it stops moving" },
    goesFor: { is: ["small", "alone", "near"], from: "the smallest one within easy reach, best of all alone; never one too big to coil round" },
    fights: { is: { opens: "grabbing", holding: "Constrict" }, from: "After a bite hits, it Grabs, then uses Wrap in Coils.", read: "Wrap in Coils and Tighten Coils aren't played: Grab and Constrict stand in for them" },
    wants: { is: "a meal", from: "It already has its meal in its coils." },
    fallen: { is: "leaves", from: "then squeezing until it stops moving" }, held: { is: true, from: "With someone in its coils it does not look for a second victim." },
    temper: { is: "steady", from: "Slow to start, then one thing only: hold on." }, givesUp: { is: ["hurt", "lost", "fed", "holding"], early: ["its prize"], from: "when badly hurt, or when the prize is lost: the victim slips free and others are close" },
    leader: { is: false, from: "It takes no orders." }, vain: { is: false, silent: true, from: "when badly hurt, or when the prize is lost: the victim slips free and others are close", read: "Only the lost prize is named" },
    cornered: { is: "a last stand", from: "It fights a group of grown people only when hungry, stepped on or cornered." },
    post: { is: null, from: "It fights a group of grown people only when hungry, stepped on or cornered." }, lost: { is: "waits", from: "ambush from hiding" }
  },
  "Giant Centipede": {
    mind: { is: "animal", from: "Little more than feelers and hunger." }, discipline: { is: "none", from: "They share a nest, not a hunt." },
    intents: { is: [[["flee", "it gives up and has a way out"]], [["seize", "someone is down and nothing hurts it"]], [["bringDown", "always"]]], from: "When a victim goes down it settles to feed on that one and stops minding the rest until something hurts it." },
    goesFor: { is: ["same", "near"], from: "the nearest; once it has bitten someone, that same one again" },
    fights: { is: {}, from: "then bite after bite until the venom has done its work" },
    wants: { is: "feeding", from: "When a victim goes down it settles to feed on that one and stops minding the rest until something hurts it." },
    fallen: { is: "feeds", from: "It starts on a fallen victim while other foes still stand beside it." }, held: { is: false, from: "then bite after bite until the venom has done its work" },
    temper: { is: "timid", from: "it bolts for the nearest crack or wall", read: "No sentence names its temper; a scavenger that bolts was read as timid" }, givesUp: { is: ["hurt"], from: "when badly hurt: it bolts for the nearest crack or wall" },
    leader: { is: false, from: "A keeper places them and does not command them." }, vain: { is: false, silent: true, from: "then bite after bite until the venom has done its work" },
    cornered: { is: "fights on", silent: true, from: "it bolts for the nearest crack or wall" },
    post: { is: null, from: "Several in one room are several hungry mouths, not a pack." }, lost: { is: "follows", from: "Little more than feelers and hunger." }
  },
  "Goblin Warrior": {
    mind: { is: "cunning", from: "Quick and full of mean tricks, but rash: a new idea beats the old one." }, discipline: { is: "loose", from: "Follows the raid while it is fun; glory, fire or a good trick comes first." },
    intents: { is: [[["flee", "it gives up and has a way out"], ["yield", "it gives up and is cornered"]], [["bringDown", "always"]]], from: "Three or more to one foe and they are fearless. The same goblin a minute later, with the others down, is gone.", read: "Whether goblins ever yield is an open question to the owner: here only one that wants to run and can't" },
    goesFor: { is: ["shared", "same", "near"], from: "whoever the others are already on, the taller the better; a dog or a wolf first, out of spite", read: "All four heroes are as tall, and there is no dog, wolf or horse among them: those leanings are never tried" },
    fights: { is: { shootsUntil: true }, from: "It shoots when fewer than two goblins are near a foe, and closes in when more are." },
    wants: { is: "none", from: "glory, fire or a good trick comes first" },
    fallen: { is: "leaves", from: "Loud, gleeful and cruel.", read: "Nothing says what a goblin does with the fallen; the usual rule holds" }, held: { is: false, from: "darting in with the others to stab from behind" },
    temper: { is: "rash", from: "Quick and full of mean tricks, but rash: a new idea beats the old one." }, givesUp: { is: ["thinned", "hurt", "vain", "alone"], early: ["half its side"], from: "when half the side is down: brave while they are many, gone when they are few" },
    leader: { is: false, silent: true, from: "A commando's plan holds for about a round, because the leader too runs off after glory.", read: "What a leader's fall does is not said" }, vain: { is: true, from: "Follows the raid while it is fun" },
    afterFleeing: { is: "fetches others", from: "comes back with friends" },
    cornered: { is: "yields", from: "Three or more to one foe and they are fearless. The same goblin a minute later, with the others down, is gone.", read: "Whether goblins ever yield is an open question to the owner: only one that wants to run and can't" },
    post: { is: null, from: "Follows the raid while it is fun" }, lost: { is: "follows", from: "Follows the raid while it is fun" }
  },
  "Xulgath Warrior": {
    mind: { is: "simple", from: "Fierce and direct: get close and hit." }, discipline: { is: "loose", from: "Stands by its own family. A cruel leader is followed because it is worse not to." },
    intents: { is: [[["flee", "it gives up and has a way out"]], [["bringDown", "always"]]], from: "charging straight in, a javelin on the way, and staying close so the stink does its work" },
    goesFor: { is: ["prize", "near"], from: "the nearest on the way in, then whoever wears or carries the finest prize" },
    fights: { is: { rush: true }, from: "It throws a javelin only on the way in, or when it can't reach anyone." },
    wants: { is: "none", from: "a kill others saw is worth more than a safe one" },
    fallen: { is: "robs", from: "Stops to tear a trophy from someone who falls.", read: "The engine has no action for it: it leaves the fallen and goes on" }, held: { is: false, from: "Fierce and direct: get close and hit." },
    temper: { is: "rash", from: "Showing off counts: a kill others saw is worth more than a safe one." }, givesUp: { is: ["hurt", "thinned", "alone"], before: "badly hurt, and most of the others gone", from: "when badly hurt and most of the others are down; not before" },
    leader: { is: false, from: "They obey out of fear, so when the leader falls each goes back to its own hunt.", read: "Its own hunt, not its hole: the leader's fall sends nobody home" }, vain: { is: false, silent: true, from: "when badly hurt and most of the others are down; not before" },
    cornered: { is: "fights on", silent: true, from: "when badly hurt and most of the others are down; not before" },
    post: { is: null, from: "Attacks intruders on sight, without talk." }, lost: { is: "follows", from: "Attacks intruders on sight, without talk." }
  },
  "Ogre Warrior": {
    mind: { is: "simple", from: "Slow, mean, and easy to fool." }, discipline: { is: "loose", from: "Obeys the boss from fear. Without a boss there is no order at all, only a quarrel over who gets whom." },
    intents: { is: [[["flee", "it gives up and has a way out"]], [["bringDown", "always"]]], from: "charging straight in, hooking them off their feet and hitting them again; javelins only when nobody can be reached" },
    goesFor: { is: ["hurter", "small", "near"], from: "the smallest one in reach, for the fun of it; whoever hurt this one last, once it really stings" },
    fights: { is: { rush: true, trips: true }, from: "It uses the hook to Trip, then Strikes the one it tripped." },
    wants: { is: "none", from: "Fights for cruelty, not to win." },
    fallen: { is: "keeps hitting", from: "Will stop to hurt someone who is already down", read: "How often is not said: `cruel` in the table, one blow in a turn at most, and only at one within its reach" }, held: { is: false, from: "wants captives for the larder", read: "The engine has no way to carry off someone awake, and picking up a body needs a hand it has on its hook" },
    temper: { is: "rash", from: "Bolder than is wise, and easier to talk round, since no boss is watching." }, givesUp: { is: ["hurt", "leader", "vain"], early: ["its leader"], from: "when badly hurt, or when the leader falls and nobody is left to be afraid of" },
    leader: { is: true, from: "or when the leader falls and nobody is left to be afraid of" }, vain: { is: true, from: "It fights for sport and for captives, so taking the sport away may end the fight." },
    cornered: { is: "yields", unless: "its leader", from: "Bolder than is wise, and easier to talk round, since no boss is watching." },
    post: { is: null, from: "Fights for cruelty, not to win." }, lost: { is: "follows", from: "Fights for cruelty, not to win." }
  },
  "Hobgoblin Soldier": {
    mind: { is: "cunning", from: "Knows the trade of soldiering thoroughly. The larger plan is for officers." }, discipline: { is: "drilled", from: "The order is the order." },
    intents: { is: [[["flee", "it gives up and has a way out"]], [["line", "two others stand"]], [["bringDown", "always"]]], from: "holding a spot shoulder to shoulder with two others, shield up; bows first, while the enemy is far" },
    goesFor: { is: ["shared", "near"], from: "whoever stands in front of the line, all of them on the same one; no chasing" },
    fights: { is: { shield: true }, from: "It raises its shield in most rounds spent in melee." },
    wants: { is: "none", from: "The order is the order." },
    fallen: { is: "leaves", from: "Leaves the fallen for later." }, held: { is: false, from: "no chasing" },
    temper: { is: "steady", from: "Quiet and professional." }, givesUp: { is: ["hurt", "thinned", "alone"], before: "badly hurt, and none of the others left", from: "on an order, and then in good order; alone, when badly hurt, back to the nearest other soldiers", read: "Nobody gives orders in the simulator, so only the second half is played" },
    leader: { is: false, from: "If the officer falls, the next in rank should take over at once." }, vain: { is: false, silent: true, from: "The order is the order." },
    afterFleeing: { is: "fetches others", from: "back to the nearest other soldiers", read: "It goes to them only when its own words send it: alone and badly hurt" },
    cornered: { is: "fights on", asks: false, from: "An officer's order wins over everything, even their own lives.", read: "Nobody has ordered it to lay down its arms" },
    post: { is: null, from: "Closes the gap when a neighbour falls." }, lost: { is: "waits", from: "It shoots before the enemy arrives and doesn't run forward alone." }
  },
  "Boggard Swampseer": {
    mind: { is: "cunning", from: "Shrewd, proud, and used to being obeyed." }, discipline: { is: "loose", from: "Gives the orders and takes none, except from the demon lord." },
    intents: { is: [[["flee", "it gives up and has a way out"]], [["hinder", "someone defied it before its warriors"]], [["shoot", "always"]]], from: "the ones standing close together, for the croak; then whoever dares to stand up to them" },
    goesFor: { is: ["near"], from: "the ones standing close together, for the croak; then whoever dares to stand up to them" },
    fights: { is: { powers: [["Terrifying Croak", "not frightened"], ["Destructive Croak", "frightened"], ["Fear", "not frightened"]] }, from: "frightening them first, then the great croak into the frightened; spells from behind the warriors, tongue and staff if reached" },
    wants: { is: "none", from: "Must not look weak in front of the warriors." },
    fallen: { is: "leaves", from: "Must not look weak in front of the warriors.", read: "Nothing says what it does with the fallen; the usual rule holds" }, held: { is: false, from: "tongue and staff if reached", read: "Tongue Grab isn't played" },
    temper: { is: "rash", from: "It walks forward, into sword reach, to croak at or answer whoever hurt or defied it." }, givesUp: { is: ["thinned", "hurt", "alone"], early: ["half its side"], from: "when half the side is down: into the water and away, leaving the rest to cover it" },
    leader: { is: false, from: "It is the leader." }, vain: { is: false, from: "It tries to frighten the one who has already shrugged it off.", read: "Failing doesn't put it off: pride" },
    cornered: { is: "yields", unless: "its own", from: "it obeys while it must and looks for its chance", read: "Must not look weak in front of the warriors: not while one of them stands. Whether losing face is worse than dying is an open question to the owner" },
    post: { is: null, from: "Keeps to water or mud when there is any." }, lost: { is: "waits", from: "spells from behind the warriors" }
  }
};
