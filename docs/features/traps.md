---
feature: traps
files: [scripts/traps.mjs]
functions: [fight.mjs:trapsKnown, fight.mjs:trapCheck]
dependsOn: [packet, builder, flanking, moves, minds]
since: 0.87.0
---
What a monster knows of the traps its own side has laid: where they are, what they do, and that they are there to be used.

## Decisions
- **Why (0.87.0):** in a whole fight at a camp with a dozen traps, thirty goblin turns by the real thinker never mentioned one, and two goblins called trap-runners ran in and stabbed. Nothing in the packet spoke of traps, so they could also have walked into their own pit.
- **Which traps:** a region on the map named "Trap: ..." with a "Trap: ..." note of the same encounter on one of its squares. So an old pit in a ruin that isn't in the encounter's notes stays a surprise to everybody.
- **A sprung trap:** once the GM deletes its region, the monsters no longer count on it.
- **Who knows:** a creature that encounter placed, Simple or cleverer. Not an Animal or a Mindless one, never the party's side.
- **What it does** is what stands in brackets at the end of the region's name; the numbers in the note (DCs, damage) never go out.
- **Over it, not on it:** its side knows where to step, so a route may cross a trap at no cost, but no Stride, Step, Crawl or Sneak ends there: the plan check refuses it (not for one that stands on it already), and no flank square or Step is offered there.
- **The GM springs it.** The module only gets the foe to walk there. A trap is never spoken of aloud.
- **A turn near its own traps is the thinker's,** never the matrix's.

## How it works
- `trapsKnown` (fight.mjs) reads the scene's regions and the brief's notes; `trapsOf` and `trapsView` (pure) match and word them: `traps`, within 60 feet, eight at most, the nearest first.
- `trapCheck` gives the plan check `onTrap`.

## Checks
- (tp-l1) {live} A monster placed by an encounter with trap notes: its packet lists those within 60 feet with the right squares, and a wolf's lists none.
- (tp-l2) {live} A plan that ends a Stride on one is refused with the reason, one that crosses it runs.
- (tp-l3) {live} The thinker's plan for one that tends the traps draws a foe over one, or says why not.

## Traps
- **The note must lie on one of the region's squares, or, when it has no square, begin with the same words,** or the monsters aren't told of that trap.

## Open items
- Landing from flight, coming up from a Burrow, a Swim and a Trample aren't checked against its own traps.
- A Shove onto a trap stops for nobody: the GM sees it and springs it.
- Traps on another floor, and a trap a hero moved or reset, aren't followed.
