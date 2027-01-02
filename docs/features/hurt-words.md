---
feature: hurt-words
files: [scripts/ui/hurt.mjs]
functions: []
dependsOn: [module]
since: 0.87.10
---
How hurt an enemy looks, in a word on its token: Barely Hurt, Seen Better Days, Not Feeling Good, At Death's Door, Dead.

## Decisions
- **Always on, for everyone (Rhea, 2027-01-01, live test: "make that permanent... always... displayed on enemies").** World setting `hurtWords`.
- **The tag on the token's edge, with the coloured word under the name ready to switch to (Rhea, same evening, from four pictures: "Do with B, but also build A so we can switch to it if B don't look good in game").**
- **Quarters of its Hit Points (Angel).** No numbers; nothing on one that is whole.
- **Drawn, never written into the name (Angel):** the stand-in of the live test changed names, and they turned up in cards and turn lines.

## How it works
`drawHurt` hangs a small drawing on the token itself (`token.lebHurt`), redrawn when its look changes (`refreshToken`, `updateActor`, a condition, defeated). Being part of the token, it isn't there for a player who doesn't see the token; one only sensed (Foundry's `detectionFilter`) carries no word. Only the other side's creatures, never one a player owns. The rule is `wishlib.mjs`'s `hurtWord`.

## Checks
- (hw-1) {unit} `hurtWord`: each quarter's edge, whole, unknown, dead.
- (hw-2) {live,player} A GM's and a player's page: the word comes, changes and goes with damage and healing; both looks; none on heroes; none on a hidden one.

## Traps
- None found yet.

## Open items
- None.
