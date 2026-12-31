/* THE NAMES of what a creature with a nature can be about, and of what can change its mind (--natures). Words and numbers only, so that the minds (intent.mjs), the engine's record and the events (events.mjs) can share them. */
export const INTENT = { NONE: 0, DOWN: 1, SEIZE: 2, GUARD: 3, SHOOT: 4, HINDER: 5, LINE: 6, FLEE: 7, YIELD: 8, LURK: 9, STAND: 10, FETCH: 11 };
export const INTENT_WORDS = ["nothing yet", "bring down", "seize", "guard", "shoot", "hinder", "hold the line", "flee", "yield", "lie in wait", "make a last stand", "run for help"];
/* a structured nature (natures/first-ten.struct.mjs) names an intent by its key */
export const INTENT_KEY = { bringDown: 1, seize: 2, guard: 3, shoot: 4, hinder: 5, line: 6, flee: 7, yield: 8, lurk: 9, stand: 10 };
/* every cause is something the creature could perceive */
export const CAUSE = { FIRST: 0, FELL: 1, GONE: 2, HURT: 3, FRIEND: 4, LEADER: 5, NEW: 6, MET: 7, ENDED: 8, LOST: 9, FREED: 10, GRIPPED: 11, ENTERED: 12, CLEARED: 13, NEAR: 14, VAIN: 15, NOWAY: 16, STUNG: 17, TIRED: 18, ROSE: 19, SEEN: 20, HIT: 21, LIES: 22, AFAR: 23 };
export const CAUSE_WORDS = ["its first turn", "its foe fell", "its foe got away", "it was hurt past what it bears", "a friend fell", "its leader fell", "someone new hurt it", "it has its meal", "what it fed on is dead or gone", "it lost sight of everyone", "the one it held slipped free", "it has hold of someone", "someone came into its place", "the intruders are gone", "someone came within its reach", "nothing it tried has worked", "it has no way out", "something hurt it at its meal", "nobody came near", "the one it brought down is up again", "it sees someone again", "it was attacked", "someone fell near it", "the fight is elsewhere"];
/* the same cause as the reason to give up reads better with these words */
export const THINNED = CAUSE_WORDS.push("its side was thinned") - 1;
/* morale's own (N5) */
CAUSE.OPENED = CAUSE_WORDS.push("a way out opened") - 1; CAUSE.PLEA = CAUSE_WORDS.push("another of its side gave up") - 1; CAUSE.ALONE = CAUSE_WORDS.push("it is the last of its side") - 1;
/* the band's (N7) */
CAUSE.ORDER = CAUSE_WORDS.push("its leader called them back") - 1;
/* both sides seen (N7b) */
CAUSE.ODDS = CAUSE_WORDS.push("more of them stand than of its own") - 1;
/* fleeing (N8b). OWN goes with the other reasons to give up (a bit of E.MORALE); the three after it are why one runs for help (E.FETCH) */
CAUSE.OWN = CAUSE_WORDS.push("its own nature says so") - 1; CAUSE.TURNS = CAUSE_WORDS.push("the fight is turning against them") - 1; CAUSE.ALARM = CAUSE_WORDS.push("it is the one who gives the alarm") - 1; CAUSE.SENT = CAUSE_WORDS.push("its leader sends it") - 1;
/* fear (N8g): why one runs for help. No bit of E.MORALE */
CAUSE.SCARED = CAUSE_WORDS.push("it is frightened") - 1;
/* lying in wait (2026-12-31): what the ambush was for has begun. No bit of E.MORALE */
CAUSE.SPRUNG = CAUSE_WORDS.push("its friends are at them") - 1;
