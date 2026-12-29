/* What the engine tells of a fight as it happens (playFight's `log`): one call a thing, three whole numbers with it. The second score (score2.mjs) reads these and nothing else, so it can't lean on the engine's state or on a mind.
   A creature is its number in the line-up; a square is y * W + x; -1 is nobody. */
export const E = {
  ROUND: 0,    /* round */
  TURN: 1,     /* creature: one who is awake begins a turn it may use */
  END: 2,      /* creature: that turn is over */
  PASS: 3,     /* creature, square: it goes through, or stops */
  MOVE: 4,     /* creature, square: where a move of any kind (its own, a push, being carried) leaves it */
  D20: 5,      /* creature, face: a d20 it rolled, whatever for */
  AIM: 6,      /* creature, target, 0 a Strike, 1 a power at one creature, 2 a Trip, Grapple, Shove or Disarm: on its own turn, whether it hits or not */
  HURT: 7,     /* creature, whose blow (-1: nobody's: lasting damage, an affliction), damage */
  HP: 8,       /* creature, its hit points now */
  FALL: 9,     /* a hero who was up is at 0 HP, whose blow */
  DIE: 10,     /* creature, whose blow (-1: a failed recovery check, lasting damage) */
  RISE: 11,    /* creature: awake again after a fall */
  AWAY: 12,    /* creature, who carried it (-1: on its own feet) */
  YIELD: 13,   /* creature */
  RESUME: 14,  /* creature, whose blow ended its yielding */
  HOLD: 15,    /* holder, held */
  LOOSE: 16,   /* holder, held */
  LIFT: 17,    /* carrier, the unconscious one it picks up */
  LAY: 18,     /* carrier, the one it no longer carries */
  SPEND: 19,   /* creature, a place in SPENT */
  SHIELD: 20,  /* creature, HP its shield lost */
  ROUSE: 21,   /* creature: a sleeper wakes */
  INTENT: 22,  /* creature, what it is about from now on (INTENT_WORDS), why (CAUSE_WORDS): only with --natures. "Fled past what it bears" and the like are causes; who held whom is HOLD and LOOSE, whom it aimed at each turn AIM */
  POST: 23,    /* creature, square, feet: the place it guards and how far that reaches; with every MOVE, how far it is from its post */
  MORALE: 24,  /* creature, what it does about it (INTENT_WORDS: flee, yield, make a last stand), all the causes that weighed on it (bit k: CAUSE_WORDS[k]): only with --natures, of every monster; one with a nature says its INTENT beside it */
  MISTAKE: 25  /* creature, which (its place in MISTAKES, brain.table.mjs: name, cause and band stand there), what came of the chance: 0 the cause was seen and it kept its head (or it would have done the same anyway), 1 the mistake shows, 2 it shows and a die tipped it, 3 a die tipped it the other way: only with --mistakes */,
  /* the band's (--bands; bands.mjs) */
  ORDER: 26,   /* its leader, whom (a creature) or where (a square) or -1, what: 0 everyone on that one, 1 hold there, 2 fall back */
  HEARD: 27,   /* a member, the leader, 0 it heard the order just given, else why not (a place in HEAR_WHY) */
  HEED: 28,    /* a member with an order that stands, once each of its turns: what it did about it (HEED: 0 ignores, 1 follows though its own mind went elsewhere, 2 agrees: its own choice too, 3 can't), why (a place in HEED_WHY, or -1) */
  LEADER: 29,  /* the leader who fell (or is back), who leads now or -1, 0 the next in line took over, 1 the band fell apart, 2 the first leader is back */
  KEPT: 30,    /* a member who would have given up and is held to it by its orders */
  /* fleeing (N8b; FETCH, AFTER in brain.table.mjs) */
  ABSENT: 31,  /* creature: it is of this encounter but not on the map yet (the setting `help`): told once, as the fight begins */
  FETCH: 32,   /* creature, why (CAUSE_WORDS), 0 it sets out for help, 1 it would, but there is nobody to fetch, 2 it runs for its life and for help both, 3 it falls back to the others, called by its leader */
  AFTER: 33,   /* creature that has just got away: what it will do (AFTER_WORDS), 1 when the help it ran for is on its way now */
  BACK: 34     /* creature, square, 0 it arrives as the help somebody fetched, 1 it comes back, 2 it comes back with the help it fetched */,
  FINDS: 35    /* creature that has just come, a place in FINDS_WORDS: what it made of what it found, how it came (as BACK's third): its morale weighed on arrival. Its MORALE, with all the causes, comes right after, also when it stays */,
  FLY: 37,     /* creature, square, feet up: a Fly has begun that is to end there (--flying) */
  DROP: 38,    /* creature, feet, damage: it fell */
  FEAR: 36     /* creature, what it does out of fear (FEAR_WORDS), what it saw or felt that frightened it (bit k: FRIGHT_WORDS[k]): only with --natures (fear.mjs) */
};
export const FEAR_WORDS = ["backs away", "hangs back", "runs for help", "runs for the door", "shouts to keep them off", "freezes", "has had enough and means to go for good", "takes heart again", "fights on the harder", "loses its head and charges"];
export const FRIGHT = { FELL: 0, BESIDE: 1, BLOW: 2, CHIEF: 3, STRUCK: 4, CRIT: 5, COWED: 6, ALONE: 7 }, FRIGHT_WORDS = ["a friend fell in its sight", "a friend fell close by", "one blow did it", "that was the one they looked to, or their biggest", "one blow hurt it badly", "a blow landed perfectly on it", "it is frightened of them already", "it stands alone among several of them"];
export const FINDS_WORDS = ["joins", "attacks", "turns back", "yields"];   /* joins: of its side somebody who didn't come with it still fights, as far as it perceives; attacks: nobody does */
export { CAUSE_WORDS, INTENT_WORDS } from "./intents.mjs";
export const SPENT = ["slot", "font", "focus", "bonded"];
export const AFTER_WORDS = ["gone for good", "comes back when it can", "fetches others", "lurks and follows"];
