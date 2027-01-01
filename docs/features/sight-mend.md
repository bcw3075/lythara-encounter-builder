---
feature: sight-mend
files: [scripts/sightmend.mjs]
functions: []
dependsOn: [stealth, module]
since: 0.87.4
---
What PF2e Visioner's automatic visibility still needs from us, put right where it reckons, on every page. Needs Visioner 8.18.6 or newer.

## Decisions
- **Why (0.87.4; Rhea, 2026-12-31, card "Yes, build and test the fix"):** she wants automatic visibility on, proven right first. Tested over about 40 cases and two whole fights, it was wrong in two: a creature at another height seen only past an edge (a lookout up a tree) was "hidden" though the screen showed it, so a hero's shot got a needless flat check and the goblin's shot a false off-guard; and a pair more than 100 ft apart kept its old answer.
- **One line between a hero and a monster (found in the live test, the same day):** past an edge each way tests other points, so among trees 208 of 2,400 pairs were one-sided: a hero saw a goblin that "couldn't see" them (a free off-guard), or the other way round. The hero's view counts for both: it is what the player's screen draws and what the Runner already tells a monster (0.87.1). A one-way wall, a window seen through only from near, and a peek keep each way's own answer.
- **Right at once, and in the dark (0.87.5, Angel; Rhea, 2026-12-31: "I want you to prove that it is correct, in at all times"):** the day's proof listed more that a table meets. Four were run again with 0.87.4 and still wrong: a torch that walks (up to 16 of 80 pairs, everybody but its carrier kept the old answer), a hidden creature that walks into the open (hidden until the next turn), a Seek "seeing" in a darkness the eyes can't pierce, an ambush out of full darkness (everyone "observed" it). A Diversion that never ended is mended with them.
- **Where it reckons, not afterwards:** Visioner's own methods are wrapped, so its flags, its effects, the flat checks, the players' rolls and the Runner all read one answer. Setting the pairs afterwards would leave an override on each, which Visioner never lets go of.
- **Most of it is Visioner's own now (0.87.7; Rhea, 2026-12-31: "I'd rather them be fixed than have to patch them"):** its author mended what we reported (#310 to #318) in 8.18.6. All nine were run with ours off (2027-01-01) and right but for one gap. So the raised edge, the 100 ft reach, two quick moves, the Take Cover that froze sight and the reckoning after a light that walked are out of here. With an older Visioner those faults are back.
- **Narrow on purpose:** light, darkness, senses, invisibility and every Hide, Sneak, Seek or GM's result are Visioner's as before.
- **Left to Visioner:** scenes where heights really decide (the Wall Height module on, or Visioner's ledge walls), and two on different levels of a scene.
- **A setting, on by default** (`mendSight`, "Put Visioner's sight right"). It does nothing while automatic visibility is off.

## How it works
- `mendSight()` runs once at `init`, on every page, and imports Visioner's own files from the address it loads them from, so the classes are the same. If a part is missing or changed, nothing is wrapped and the console says so.
- **The shared line** (`sharedLos`, round `VisionAnalyzer.prototype.hasLineOfSight`): for a monster looking at one of the party's, the question is asked from the party's side too, and that answer is taken unless even the middles differ by direction.
- **An ambush** (`mendedAmbush`, 0.87.5): Visioner's Stealth initiative asks for "concealed", "hidden" (since 8.18.6), cover or Legendary Sneak. Whoever is "undetected" from there counts too: without that, one in full darkness beyond hearing (65 and 100 ft, hearing 60 ft) was made "observed" when the fight started. The rest is its own: at or over the Perception DC unnoticed, within 10 under it hidden.
- **A light that walks** (`watchLights`, 0.87.5): each GM page keeps one line of text of every light a token carries (place, reach). Visioner asks everybody again by itself once it has stopped (8.18.6). When the line has changed and the token stands still, stored hiding is looked at in the new light 0.6 s later (`hidingAtOnce`, stealth.md). `lightsDone` is what the Runner waits for before it tells a monster what it sees.
- `resee()` has Visioner work everything out again from the page Visioner itself picks to reckon the scene (`gm-election.js`, else the active GM's): when the setting changes, or if the wraps came after `ready`.

## Checks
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
- sm-17 [live] two moves in a row, the second begun while the first is walked: Visioner's waiting list is empty after it and a change of light still reaches everybody
- sm-19 [live] Take Cover, then night, a wall between, and back to day: every watcher's view follows, the cover stays; Take Cover then Hide: still hidden
- sm-15 [live] an ambush out of full darkness, rolled on Stealth: each hero by their own DC

## Traps
- Read the whole list of what an earlier round found wrong before calling a mend complete (0.87.5: three of ten had been taken for all).
- Visioner's files are its insides, not its API. After an update of it, look for the console line "Visioner's sight isn't put right" and run sm-5.

- A mend upstream can be narrower than ours: before taking a patch out, run its case with our patches off and at the edge of our own settings (hearing 60 ft). That is how the "undetected" ambush was found (0.87.7).

## Open items
- Several tokens put elsewhere at once by a script, without a walk (a mass teleport): Visioner's batch sometimes takes only one of them, and the others keep their old answers until the next move. Its own fault, the same with this off; dragged and walking groups were right in 8 of 8 (seen 2026-12-31). On a bare map with four tokens it didn't happen in 5 tries (10 jumps), so it isn't reported to its author.
- On a scene with several levels, two at different heights on a level the reckoning page isn't viewing: not tried; two at the same height have the same doubt without us.
- The "undetected" ambush isn't reported to Visioner's author yet. When it is mended there, take `mendedAmbush` out.
