---
feature: announcer
files: [scripts/announce.mjs, scripts/wishlib.mjs]
functions: []
dependsOn: [turn-loop, history]
since: 0.87.10
---
One lively line in the chat after every turn, heroes' turns too, told from what happened.

## Decisions
- **An announcer's voice, every turn (Rhea, 2027-01-01, live test: "more announcer... engaging and interesting"; the sample lines seen the same evening).** World setting `announcer`, on.
- **Fixed wordings, no thinking (Angel):** it costs nothing. Each kind's wordings come in turn, so none repeats before all were used.
- **Never a creature the heroes can't see:** an unseen one's turn has a line only when it struck at somebody in view, and then it is "something unseen", without its weapon; an unseen target isn't named.
- **No pronouns in the lines (Angel):** a name can't say them.

## How it works
The runner's page gathers facts from the cards made during a turn (`onAnnounceCard`: attacks, damage and healing by the one whose turn it is, saves against it, skills with a target, spells), each noting at that moment who was seen (`unseenFrom`, the same test that hides cards). `onAnnounceTurn` posts the line when the turn changes; going back a turn posts none. `wishlib.mjs`'s `announce` picks the biggest thing: a fall, a critical hit, a hit, a spell's harm, healing, a miss, a save, a skill, a spell, a move, nothing. A reload in mid-turn loses that turn's facts and its line.

## Checks
- (an-1) {unit} `announce`: what comes first, names and the hurt word.
- (an-2) {unit} An unseen creature is never named, as the one acting or as the target.
- (an-3) {unit} Wordings in turn, several targets, item names without runes, no marker left.
- (an-5) {unit,live} A blow that landed and did nothing (the monster repented at Glimpse of Redemption, or a shield or a resistance took it whole) is told as doing nothing, not as a wound (found by the tester on the seventh build).
- (an-4) {live,player} A whole fight: one line a turn on a player's page, true to the cards, none for a hidden monster that did nothing in view.

## Traps
- None found yet.

## Open items
- None.
