---
feature: forced-turns
files: [scripts/forced.mjs]
functions: [fight.mjs:forcedNow, fight.mjs:fleesFrom, fight.mjs:confusedAt]
dependsOn: [turn-loop, packet, stealth]
since: 0.75.0
---
Conditions that take a monster's choices away: Fleeing and Confused. The module holds its plan to them.

## Decisions
- **Haste's own action can't be demanded of a flier or a prone creature (0.79.0, the second review):** fleeing with only that action left and no Stride to make, it may stop: Fly and Crawl aren't allowed with it.
- **Fleeing (Player Core pg. 444):** every action goes on getting away. Moves, Stand, Escape, opening a door, letting go of something and speech are allowed; everything else is refused, a Delay above all. A move that ends nearer to what it flees than it began is refused; one that ends as near isn't, because the way out can bend. Doing nothing, or stopping with actions left, is allowed only when no farther square is in reach (0.79.0): a cornered creature has nowhere to go.
- **Whom it flees is read from the condition's origin,** or that of the effect that put it on, and told only when it perceives them. Not known: any move will do.
- **Confused (pg. 443): the module rolls whom it attacks, in the open** (the coordinator's pick for Rhea, hers to overrule). Once a turn, among the creatures it perceives, friend or foe, that one move (on foot, flying or swimming) and its reach get to; none there, the nearest. The fallen only when nobody stands. Kept for the turn; rolled again only when that creature is dead or out of its sight.
- **What it may do then:** a Strike or a cantrip that deals damage at that creature, and what brings it there (a move that ends nearer, Stand, draw, reload, a door, Escape). Doing nothing, or stopping with actions left, is refused while the target is in reach of a Strike.
- **Fleeing comes first** when it is both.

## How it works
- `forcedNow` gives `ctx.fleeing = { from }` and `ctx.confused = { target }` to the check and the same to the packet (`you.fleeing`, `you.confused`); `fleeBar` and `confusedBar` say why a step can't be done, at the top of `checkPlanIt`'s loop, with the distances measured from where the plan has brought it.
- **Every action goes on it (0.79.0):** a fleeing creature's plan that stops with actions left is refused while one more Stride (Fly when aloft, Crawl when prone) gets it farther from what it flees; the refusal names such a square. `gather` works out moves for it even when the plan has none. Whom it flees not known, held, swimming or up a tree: only the one-time ask, in its own words (`spareAsk`).
- `confusedAt` keeps its pick at the fight's record, by token. Only on its own turn. The roll's names are as players may read them.
- A friend can be the Strike's target only when it is that pick.

## Checks
- (fo-1) {unit} fc-1 to fc-4, cn-5 and the loop's lp-137 to lp-137e pass.
- (fo-2) {live} Fear's critical failure on a ticked monster: its plan only gets away from the caster; "from" names them.
- (fo-4) {live} A ticked monster fleeing from Test Hero uses all its actions moving off in one plan, with no refusal; the same monster in a dead end may stop.
- (fo-3) {live,player} A confused monster with a friend and a foe beside it: the roll in the chat, the Strike at whoever it picked, and the player's page names nobody they can't see.

## Open items
- With no one to attack, the rules have a confused creature hit itself; the module lets it do nothing.
- A party member who strikes a friend while confused: that friend is offered no Shield Block.
- The GM's Change is held to the same rules; Play it myself isn't.
