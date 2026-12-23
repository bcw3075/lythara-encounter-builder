---
feature: save-window
files: [scripts/ui/saves.mjs]
functions: [turn.mjs:savesWaiting, fight.mjs:pressMySave, fight.mjs:saveOnCard, fight.mjs:mySaves]
dependsOn: [spells, areas, module]
since: 0.69.0
---
A small window on a player's page when a monster's spell or ability waits for their save, with one button that rolls it from their row.

## Decisions
- **Built because nothing told a player a save was theirs (0.69.0, F14 of the dress rehearsal of 2026-12-23; the open report of the 2026-12-12 game was that players didn't see their own saves against a monster's area spell).** The rolls themselves worked in the rehearsal, each player's own row on the card. But the card is in the chat log, and PF2e HUD's tracker switches Foundry's chat notices off, so a player with the chat closed saw no sign that the turn waited for them.
- **What it keeps of Rhea's rule (2026-11-07):** the player rolls their own save from their own row, the turn waits, there is no timer, and the GM's card has Roll it for them. The window only presses that row, so the player's own roll window and dice settings hold.
- **Angel's readings, hers to change:** near the centre like the reaction question; the monster isn't named (the player may not have seen it) and neither is the spell; Escape doesn't close it, with the keyboard in the window too (it is pressed to drop a target), and closed with its X it comes back once half a minute has gone by with the save still owed, or the turn would wait in silence again (Fable's review); it stays up after the press until the save is in, because a roll window closed without rolling leaves the turn waiting.

## How it works
`refreshSaves` runs on a player's page at start, on every fight update, on every change to a chat card (Toolbelt writes the save there) and when a fight is deleted. `mySaves` asks `savesWaiting` for the steps under way whose log says they wait for a creature of this player's: one player is asked for each: the one whose character it is, else the first of its owners online (a familiar or a summoned creature counts, since the turn waits for those too). It opens only in the state `saves`; it closes when the save is on the card (`saveOnCard`), the card or the turn is gone, or the step ends, whoever rolled; one the module closed may open again (a turn held between two saves), one the player closed comes back after 30 seconds (`AGAIN`). `pressMySave` finds the row with `saveButton`, the same search the runner uses, and clicks it; while the roll window it opened is still up a second press brings that one forward, and within 4 seconds a press does nothing; if the row can't be found it says to roll from the chat or ask the GM. Two characters of one player get a window each, the second a step down and right. Enter is not a press until the window is clicked (`renderUnready`).

## Checks
- (sw-1) {unit} `savesWaiting`: only this user's creature, only the step the turn stands on, nothing once the turn or the state moved on; `waits` only in the state `saves`.
- (sw-2) {live,player} A monster's area save catches two characters of Test Player and one no player owns: a window for each of the two, none on the GM's page; the button rolls from that row, the window closes when the save is in and the turn goes on after the last one.
- (sw-3) {live,player} Escape leaves the window; closed with its X it is gone, the row on the card still works, and it comes back after 30 seconds if the save is still owed; with the chat closed or on another tab the button still finds the row; Roll it for them on the GM's card closes an open one; a reload while the turn waits opens it again.

## Traps
- A player's chat log lists the card's rows in their own order (Toolbelt sorts a GM's rows differently): `saveButton` checks the name on the row it lands on and falls back to the one row with that name.

## Open items
- Two creatures of one name in one area: the row is picked by name and order, so the wrong one of the two could be pressed on a player's page. Not seen; characters have their own names.
