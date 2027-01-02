---
feature: turn-ding
files: [scripts/ui/ding.mjs, scripts/ui/tones.mjs]
functions: []
dependsOn: [module]
since: 0.52.0
---
A sound on a player's page when their character's turn begins, and a softer one when it is next.

## Decisions
- **Built into this mod, not a module installed for it (Rhea, 2026-12-05, 7:20 PM, decision card "How should players get a 'ding' when their turn comes?": "Build a small one into our mod").** Her idea after a game. Rejected: installing Monk's Combat Details (it does the sound, but its extras, a defeated mark at 0 HP, the tracker popout, clearing targets at turn changes and selecting the current creature, overlap PF2e HUD, PF2e's own 0 HP rules, the Conditions Manager and the Runner, and would each have to stay switched off); not now.
- **Bells (Rhea, 2027-01-01, from three pairs of sounds: "Bells"), and a second tone for a question ("I want a tone to play anytime the player has to take an action of some sort"):** a low pair for your turn, one soft bell for up next, three quick high ones for a reaction or a save to roll (client setting `askTone`). Made on the page (`tones.mjs`), no file. Before, Foundry's notify sound.
- **Angel's readings, hers to change:**  louder for "your turn" than for "up next"; a corner notice with the character's name; nothing in chat; never on a GM's page; each browser can switch it off ("Turn sound" in the module's settings, on by default); a creature marked defeated is skipped when working out who is next.

## How it works
`main.mjs`'s `updateCombat` hook calls `onTurnDing` on every page. On a player's page with the setting on, for a started fight whose turn or round changed, it lists the fight's creatures in turn order (`mine`: the player is named as its owner, not by the world's default ownership, and it isn't another player's own character; `out`: defeated, only while the tracker skips defeated creatures); only the fight on the viewed or active scene counts and `dingFor` says whether the current one is theirs (`now`) or the next one still in the fight is (`next`). It plays the bells on that page only and shows a notice, once per fight, round and creature up (0.53.0, EB-35: keyed on the combatant, not `combat.turn`, which moves in mid-turn when initiative changes, so the module's own write that keeps the turn in place played it again).

## Checks
- (td-1) {unit} `dingFor`: the current creature is mine, the next is mine, a defeated one skipped, wrapping past the end, nothing for others or a bad index.
- (td-2) {live,player} As Test Player in a fight with Test Hero: the turn before Test Hero's plays the soft sound with "Test Hero is up next.", Test Hero's turn the louder one with "It's Test Hero's turn."; with "Turn sound" off nothing plays; the GM's page plays nothing.

- (td-3) {live,player} A reaction question and a save window ring the high bells on that player's page only, once for several at the same moment; off with "Question sound".

## Traps
- None found yet.

## Open items
- None.
