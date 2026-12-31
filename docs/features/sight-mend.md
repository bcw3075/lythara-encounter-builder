---
feature: sight-mend
files: [scripts/sightmend.mjs]
functions: []
dependsOn: [stealth, module]
since: 0.87.4
---
Mistakes of PF2e Visioner's automatic visibility put right where it reckons, on every page.

## Decisions
- **Why (0.87.4; Rhea, 2026-12-31, card "Yes, build and test the fix"):** she wants automatic visibility on, proven right first. Tested over about 40 cases and two whole fights, it was wrong in two: a creature at another height seen only past an edge (a lookout up a tree) was "hidden" though the screen showed it, so a hero's shot got a needless flat check and the goblin's shot a false off-guard; and a pair more than 100 ft apart kept its old answer.
- **One line between a hero and a monster (found in the live test, the same day):** past an edge each way tests other points, so among trees 208 of 2,400 pairs were one-sided: a hero saw a goblin that "couldn't see" them (a free off-guard), or the other way round. The hero's view counts for both: it is what the player's screen draws and what the Runner already tells a monster (0.87.1). A one-way wall, a window seen through only from near, and a peek keep each way's own answer.
- **Right at once, and in the dark (0.87.5, Angel; Rhea, 2026-12-31: "I want you to prove that it is correct, in at all times"):** the day's proof listed more that a table meets. Four were run again with 0.87.4 and still wrong: a torch that walks (up to 16 of 80 pairs, everybody but its carrier kept the old answer), a hidden creature that walks into the open (hidden until the next turn), a Seek "seeing" in a darkness the eyes can't pierce, an ambush out of full darkness (everyone "observed" it). A Diversion that never ended is mended with them.
- **Where it reckons, not afterwards:** Visioner's two methods are wrapped, so its flags, its effects, the flat checks, the players' rolls and the Runner all read one answer. Setting the pairs afterwards would leave an override on each, which Visioner never lets go of.
- **Narrow on purpose:** only a "no line of sight" for two whose heights don't meet is asked again. Light, darkness, senses, invisibility and every Hide, Sneak, Seek or GM's result are Visioner's as before.
- **Left to Visioner:** scenes where heights really decide (the Wall Height module on, or Visioner's ledge walls), and two on different levels of a scene.
- **A setting, on by default** (`mendSight`, "Put Visioner's sight right"). It does nothing while automatic visibility is off.

## How it works
- `mendSight()` runs once at `init`, on every page, and imports Visioner's own files from the address it loads them from, so the classes are the same. If a part is missing or changed, nothing is wrapped and the console says so.
- **The edge:** `VisionAnalyzer.prototype.hasLineOfSight`. Visioner takes Foundry's picture at an edge only for two whose vertical spans overlap. On a "no", the target's height (Visioner's flag `heightFt`, first in its own reading) is set in this page's memory so the span reaches the watcher's height, the same question is asked again, and the flag is put back before anything else can run (the method never waits). Nothing is written to the world. Foundry's own test still uses the real elevation.
- **The shared line** (`sharedLos`, round the edge's): for a monster looking at one of the party's, the question is asked from the party's side too, and that answer is taken unless even the middles differ by direction.
- **The reach:** `BatchProcessor.prototype.process`. Its `maxVisibilityDistance` (100 ft) is the scene's diagonal for each batch, its own again when the setting or automatic visibility is off.
- **Whoever Took Cover is still worked out** (`mendedHeld`, `mendedApply`, `coverAlone`, 0.87.5; found 2026-12-31 while testing st-ao7): Visioner keeps a Take Cover as a result on the hider with `coverOnly` and the state "avs". Its batch read that as "observed", as if a GM had set it, and worked nothing out for the pair until the cover was taken away: a creature in cover stayed seen when night fell or a wall came between. A full recheck didn't help, and Visioner asks the GM by card before it ends a mover's cover, so it could last a whole fight. Now such a result is no word on sight, and the pairs Visioner's own writing leaves out are written after it. The cover itself is untouched. A Hide made behind the cover is a word on sight and holds as before.
- **Two moves in a row** (`mendedDestination`, 0.87.5): Visioner keeps where each token is headed and works nothing out while a token isn't there yet. A second move begun within about a third of a second of the first left the first one's end in that list for good, so everybody's sight on the scene stood still until that token moved again (10 to 14 tokens waiting, 32 of 80 pairs wrong after nightfall). Now the token's own saved record wins, when the word is stored and when it is read. Its height too: the record is already saved when Visioner stores its word (`updateToken`, not before), so it can't be behind.
- **An ambush** (`mendedAmbush`, 0.87.5): Visioner's Stealth initiative asks for "concealed", cover or Legendary Sneak; whoever can't be seen at all from there (hidden or undetected: darkness, a wall) now counts too. The rest is its own: at or over the Perception DC unnoticed, within 10 under it hidden.
- **A light that walks** (`watchLights`, 0.87.5): each GM page keeps one line of text of every light a token carries (place, reach). When a move, an item, an actor or a token changes it, and the token stands still, everybody is asked again 0.3 s later (`resee`), then hiding is looked at (`hidingAtOnce`, stealth.md). `lightsDone` is what the Runner waits for before it tells a monster what it sees.
- `resee()` has Visioner work everything out again from the page Visioner itself picks to reckon the scene (`gm-election.js`, else the active GM's): when the setting changes, or if the wraps came after `ready`.

## Checks
- sm-1 [unit] past an edge, raised and not, both ways; never when the screen doesn't show it
- sm-2 [unit] the lent height is gone afterwards, after a fault too
- sm-3 [unit] when Visioner's own answer stands
- sm-4 [unit] the reach of a batch, on and off
- sm-5 [live] the outpost by day and night: every pair within and beyond 100 ft held against Foundry's picture
- sm-6 [live] hiding, seeking and a GM's own setting still hold for a raised creature at an edge
- sm-7 [live] a player's own shot at a raised lookout past an edge: no flat check, no off-guard
- sm-8 [live] the switch off gives Visioner's own answers back, without a reload
- sm-9 [live] the time from a move's end to the new answer, with the whole scene in reach
- sm-10 [unit] a hero and a monster share the hero's line; when each keeps its own
- sm-11 [live] among the trees no hero and monster see each other one way only

- sm-12 [unit] an ambush out of darkness or from behind a wall may go unnoticed; in plain sight, or off, it may not
- sm-13 [unit] when the lights count as changed
- sm-14 [live] at night a torch walks, is lit and put out: every pair right after it, nobody but the carrier moving
- sm-16 [unit] where a token is headed, by its own record
- sm-17 [live] two moves in a row, the second begun while the first is walked: Visioner's waiting list is empty after it and a change of light still reaches everybody
- sm-18 [unit] a Take Cover alone holds nobody's sight; what Visioner leaves out is written once, and only then
- sm-19 [live] Take Cover, then night, a wall between, and back to day: every watcher's view follows, the cover stays; Take Cover then Hide: still hidden
- sm-15 [live] an ambush out of full darkness, rolled on Stealth: each hero by their own DC

## Traps
- Read the whole list of what an earlier round found wrong before calling a mend complete (0.87.5: three of ten had been taken for all).
- Visioner's files are its insides, not its API. After an update of it, look for the console line "Visioner's sight isn't put right" and run sm-5.

## Open items
- Several tokens put elsewhere at once by a script, without a walk (a mass teleport): Visioner's batch sometimes takes only one of them, and the others keep their old answers until the next move. Its own fault, the same with this off; dragged and walking groups were right in 8 of 8 (seen 2026-12-31). On a bare map with four tokens it didn't happen in 5 tries (10 jumps), so it isn't reported to its author.
- A light that changes over 100 ft from a third creature it lights still leaves that creature's pairs until its next change (`getAffectedTokens`, a private number in Visioner). Moving, darkness and a scene's light are whole.
- On a scene with several levels, two at different heights on a level the reckoning page isn't viewing: not tried; two at the same height have the same doubt without us.
- If Visioner's author mends either, take that half out.
