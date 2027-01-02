---
feature: openings
files: [scripts/openings.mjs]
functions: [fight.mjs:openingsFor]
dependsOn: [packet, hearing, moves, take-cover, traps]
since: 0.87.3
---
Out for a shot and back: where a shooter behind cover, with nobody in sight, could step to and have a clear line.

## Decisions
- **Why (0.87.3; Rhea, 2026-12-31):** a lookout who knew of the heroes but had no line to them stayed behind its tree. Rhea: when the foes know of it "they can step out fire, then step back in the cover"; when they don't, "it's up to the goblin on if it thinks it's worth the risk"; "If there's combat going on, then yeah, they probably should step out and fire. Um, and then maybe get back behind cover."
- **A fact and words, no coded rule:** the packet names the squares, the thinker decides by the creature's nature. How risky it is has no number.
- **Stepping out and back is keeping its post:** the prompt used to say it doesn't walk out in front of it, and that it leaves only when ordered or when friends are losing.
- **Only from what it believes:** foes it hears, was pointed to, or remembers by where it last saw them. One it has never noticed gives no square, so nothing leaks.
- **A foe it only remembers is a `guess`, not a `shot`** (review of 0.87.3): the plan check lets nobody shoot at a foe it doesn't perceive, so it steps out, Seeks, and is asked again.
- **Not with one action left, and not for an empty bow or a spell that hurts nobody.** With two it can shoot from beside cover and stay.
- **A foe it already has a line to and doesn't see** (hiding, or in the dark) is no reason to step out.
- **Not for** the party's side, a Mindless creature, one that is prone, blinded, held, flying, up a tree or below ground, or one that sees any foe who is up.

## How it works
- `openingsFor` (fight.mjs) gathers the facts; `openings` (pure) looks at the squares within one Speed, nearest ring first, and keeps four: a Step before a Stride, one beside a wall or thick trunk (`tucked`) before the open, then the shortest way. None on a trap of its own side.
- A clear line is sight and effect, middle to middle: narrower than what the module lets it see once it stands there, so a named square holds.

## Tried on paper (2026-12-31, two Opus helpers, one plan each, nothing run in Foundry)
Four made-up lookout turns, prompt 76 without `openings` against prompt 77 with them. Three came out alike: with a fight on both step out and Seek, an unseen careful one hides, an unseen rash one steps out, shoots and steps back. The new one stepped to a square beside the trunk instead of the open, and with no square known it went on to the next tree. So the old words alone didn't always hold a lookout back; one try each proves no rate.

## Checks
- (op-l1) {live} A lookout behind a trunk with a foe heard or remembered behind it: the packet names squares, and from each of them the foe is seen and a shot passes the plan check.
- (op-l2) {live} Out, shoot, back: the three actions run in one turn and it ends where it began.
- (op-l3) {live} The same with Visioner's automatic visibility on and off.
- (op-l4) {live} The thinker's plans: with a fight on it goes out and back; unseen, it says why it shoots or waits.

## Open items
- Beyond 60 feet, a foe never seen has no square, so only the noise's way is told.
- A shooter that sees a foe only behind good cover isn't told of better squares.
