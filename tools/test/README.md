# Local tests

No Foundry needed. The pure files in `scripts/` run in plain Node; the files that need Foundry (`fight.mjs`, `builder.mjs`, `main.mjs`, `ui/`) are not loaded by the tests, so their behaviour is checked live (each release's change record says how).

- `node tools/test/unit.mjs` runs the unit checks (about 2,300): the plan check and its costs, the packet and what a monster perceives, reactions, moves and areas, minds, bands and orders, pronouns, the brief and the build's tables, the journal's text layers, and placement on real maps for every terrain and mood. It is one top-level script: each `check(name, ok)` counts a pass or prints `FAIL name`, and the last line gives the totals.
- The real-map part needs the Survey Sheet repo beside this one (`SURVEY_REPO`, default `../lythara-survey-sheet`) and the sheet exports in `data/` (git-ignored; they name campaign places, so they never go in this public repo; copy them from the private repo's `test-data/`). Without them the run stops near the top.
- `node tools/test/loop.mjs` runs the turn loop's own checks (since 0.67.2): real functions cut out of `fight.mjs` by name, run against a small stand-in of a fight that writes slowly and hands back fresh copies, as Foundry does. Pauses, Hold, reloads, missed turns, readied actions, late answers.
- `node tools/test/owed.mjs` runs the checks on what a step leaves to the GM (since 0.72.0, `docs/features/hand-overs.md`); `ow-3` reads `fight.mjs` for a hand-over written as a note.
- `node tools/test/lint.mjs` runs eslint 9 over `scripts/` with `tools/lint/eslint.config.mjs`: undefined names, dead names, duplicate keys and duplicate imports. The module has no build step, so this is what finds a typo in a branch the unit checks never reach.
- All of them run as the repo's `tests` (in `.modtools.json`), so the gate runs them before every release.
- A few checks guard the layout of `fight.mjs` and `main.mjs` by reading them as text (every hook handler returns nothing, some calls and their order): they fail on a rename even when behaviour is unchanged.
- `node tools/test/unit.mjs --layouts` also writes `out/layouts.json` (git-ignored); `python3 tools/test/contact.py` then draws those layouts as `out/layouts.png`. Look at it after changing placement scoring.
