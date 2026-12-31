---
feature: sight-mend
files: [scripts/sightmend.mjs]
functions: []
dependsOn: [stealth, module]
since: 0.87.4
---
Two mistakes of PF2e Visioner's automatic visibility put right where it reckons, on every page.

## Decisions
- **Why (0.87.4; Rhea, 2026-12-31, card "Yes, build and test the fix"):** she wants automatic visibility on, proven right first. Tested over about 40 cases and two whole fights, it was wrong in two: a creature at another height seen only past an edge (a lookout up a tree) was "hidden" though the screen showed it, so a hero's shot got a needless flat check and the goblin's shot a false off-guard; and a pair more than 100 ft apart kept its old answer.
- **Where it reckons, not afterwards:** Visioner's two methods are wrapped, so its flags, its effects, the flat checks, the players' rolls and the Runner all read one answer. Setting the pairs afterwards would leave an override on each, which Visioner never lets go of.
- **Narrow on purpose:** only a "no line of sight" for two whose heights don't meet is asked again. Light, darkness, senses, invisibility and every Hide, Sneak, Seek or GM's result are Visioner's as before.
- **Left to Visioner:** scenes where heights really decide (the Wall Height module on, or Visioner's ledge walls), and two on different levels of a scene.
- **A setting, on by default** (`mendSight`, "Put Visioner's sight right"). It does nothing while automatic visibility is off.

## How it works
- `mendSight()` runs once at `init`, on every page, and imports Visioner's own files from the address it loads them from, so the classes are the same. If a part is missing or changed, nothing is wrapped and the console says so.
- **The edge:** `VisionAnalyzer.prototype.hasLineOfSight`. Visioner takes Foundry's picture at an edge only for two whose vertical spans overlap. On a "no", the target's height (Visioner's flag `heightFt`, first in its own reading) is set in this page's memory so the span reaches the watcher's height, the same question is asked again, and the flag is put back before anything else can run (the method never waits). Nothing is written to the world. Foundry's own test still uses the real elevation.
- **The reach:** `BatchProcessor.prototype.process`. Its `maxVisibilityDistance` (100 ft) is the scene's diagonal for each batch, its own again when the setting or automatic visibility is off.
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

## Traps
- Visioner's files are its insides, not its API. After an update of it, look for the console line "Visioner's sight isn't put right" and run sm-5.

## Open items
- A light that changes over 100 ft from a third creature it lights still leaves that creature's pairs until its next change (`getAffectedTokens`, a private number in Visioner). Moving, darkness and a scene's light are whole.
- On a scene with several levels, two at different heights on a level the reckoning page isn't viewing: not tried; two at the same height have the same doubt without us.
- If Visioner's author mends either, take that half out.
