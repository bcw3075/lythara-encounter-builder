---
feature: table-help
files: [scripts/table.mjs, scripts/tablelib.mjs, scripts/follow.mjs]
functions: [fight.mjs:acceptLeft, fight.mjs:deadToHeroes, fight.mjs:acceptPlan, fight.mjs:acceptOver, fight.mjs:acceptTicked, fight.mjs:bringIn, fight.mjs:shieldYes, fight.mjs:autoGoesOn, fight.mjs:partyFor, fight.mjs:partyFellows, fight.mjs:goalRead, fight.mjs:partyGoalUnclear, fight.mjs:partyGoal, fight.mjs:setPartyGoal]
dependsOn: [turn-loop, stealth, sight-mend, spells, strike-damage]
since: 0.87.10
---
What the table no longer does by hand: hidden creatures a hero sees show themselves, the other side's saves and a hero's weapon damage go by themselves, and Auto goes on.

## Decisions
- **A hidden monster shows itself (Rhea, 2027-01-01, live test: "As soon as somebody sees it"; "The monsters should not show up on the... Combat tracker until they have actually been discovered or seen").** World setting `showSeen`, on. In a fight that has begun every enemy a hero sees is shown, once, and its place in the turn order with it; one no hero has seen has a hidden place. Outside a fight only one that *comes into* sight: a figure put down hidden in plain view is the GM's own wait, also while a fight is only being set up. Putting a hero on the map (or showing a hidden hero) starts the looking anew, so what comes into view with the heroes themselves stays hidden until the fight begins or it comes into sight again (tester, 2027-01-02: ten goblins hidden in a camp showed themselves when four heroes were put at its edge).
- **Once (Angel):** what a GM hides again after that stays hidden.
- **Two judges, both must say yes (Angel, no spoilers):** Visioner's own reckoning without overrides, and a clear line on the sight walls. A Hide, Sneak or stealth start still standing on the pair means not seen. Without Visioner's automatic visibility, or on a map without token vision, nothing is done.
- **A creature found while a fight runs joins it:** initiative rolled; Angel plays it when Angel plays every other living monster there.
- **Saves (Rhea: "feel free to roll... the enemy's saves. Like, don't don't wait for me to do that."):** `rollFoeSaves`, on. Only the roll: the Conditions Manager puts on the damage and the conditions, so a damage button is never pressed here.
- **Weapon damage:** `applyHeroDamage`, on. Strikes and elemental blasts that hit one creature; never a spell's (the Conditions Manager's), never on a hero, not with a Mirror Image up (it asks).
- **Auto goes on (Rhea: "If you're on auto, I expect you to be auto"):** `autoGoesOn`, on. What is left to the GM stays a line on the card.
- **Take Cover beside a foe (Rhea, 2027-01-01: "only if there is somthing between them that they can use for cover. If oyu arn't able to figure that out from the map then just asume no"):** `coverBeside`, on. Replaces the choice of 2026-11-07. Heroes and monsters alike; Visioner says what stands between; the thinker is told (`you.takeCover.noCoverFrom`, prompt 81).
- **Accept (Rhea, same day: "review what it's planning to do, then hit accept"; the card's picture: "Plan looks good"):** `acceptPlan`, on. One button plays the whole turn and ends it; New plan asks for another (one more call of the thinker). The step by step button stays.
- **One press for everyone's initiative; the dead under the living (Rhea's card, same day: "Try all six"):** `rollEveryone`, `deadUnder`, both on. Looked for first: Foundry's own "Roll All" exists on the sidebar's tracker but opens a window per roll where a GM has roll windows on; nothing installed moves the dead.
- **Heroes Angel plays keep up (Rhea, 2027-01-01: "would it not make sense for the monster runner to move them down the stairs?"):** with no foe in sight the packet names whom to keep up with (whoever fights, else one a person plays, else the nearest), and the GM can write the party's plan for the fight on Monster Turns (Who plays) or with `setPartyGoal` (in the API: `partyGoal`, set). The others are looked for on every floor (`partyFellows`; the allies of a packet are only those whose floor meets this one). In the plan a hero who isn't here, or a player's name, reads "a friend"; a name two heroes share holds the plan back, and Who plays says so under the box; a foe's name stays, since the GM writes what the party knows. Who plays isn't redrawn while the box is typed in. Another floor is only said, not walked to: a floor change is a hand move (floors.md).
- **Metal Carapace, Hardwood Armor:** Kineticist's Companion asked about a shield on the runner's hidden page. Its own per-browser setting says "always" while a turn runs there.

## How it works
- **`look`:** one at a time (`seenNow`), asked for by moves, doors, lights and turn changes (`seenSoon`) and waited for before a monster is asked and before each of its steps. A combatant's flag `seen` is "c" (kept out of the players' order) or "s" (shown).
- **`onHeroCard`:** a hero's card with Toolbelt rows and no save, 1.2 s after its last target, presses Toolbelt's own button. The runner's own cards are left alone: their steps roll for themselves.
- **`onHeroHit`:** 1.5 s after the damage card, unless a PF2e damage-taken card from the same weapon came first. PF2e's own way (`applyFromCard`), so dying, resistances and the undo are as from its button. The card is marked before the HP changes, and a GM reads "Already applied to ..." on it.

- **`besideNow`:** every pair with a Take Cover on it gets its level or none, by where the two stand; Visioner's own record of the Take Cover stays, so it ends as always.
- **Accept** is Auto for one turn: the token's Auto tick plus `autoOnce`, which takes the tick off when the turn is over (`acceptOver`). Ticked by hand meanwhile, it stays as ticked.
- **`deadUnder`:** the token's own `sort`, one below the lowest living; the old place is kept (`sortWas`) and given back.
- **Sustain:** what Garden of Healing and its like do again is asked of the Conditions Manager (`sustainPulse`, its 0.14.27).

## Checks
- (th-1) {unit} `seenStep`, `savesOwed`, `hitOn`: every branch.
- (th-11) {unit,live} A hero's save spell with a damage button, damage rolled after the save, the player's page slow (busy 1.6 s): one save, its effects once.
- (th-10) {unit,live,player} Ten hidden foes in open view; the heroes put on the map: none shows. A hero walks round a corner: the one behind it shows. The same with a fight set up; begun, every one in sight shows.
- (th-2) {live,player} A hidden monster behind a wall: not seen, its turn hidden from a player; the hero steps round the wall: it shows, its turn too. A closed door opened outside a fight does the same.
- (th-3) {live,player} A hero casts a save spell at two monsters by hand: both saves roll, the damage goes on once.
- (th-4) {live,player} A hero's Strike and blast hit: HP drops once, undo works, no second application when Apply is pressed first.
- (th-5) {live} Auto past a power with something left to the GM; Metal Carapace on a Runner turn makes the shield with no window.

- (th-9) {unit,live} A hero Angel plays, left behind with no foe in sight: its packet says whom to follow, and it walks after them; the party's plan written on Monster Turns is in its packet, names as labels.
- (th-6) {live} Take Cover: AC against a foe beside, away, and with a wall between.
- (th-7) {live} Accept plays the turn, ends it, and the Auto tick is gone; New plan brings another; a Sustain heals once.
- (th-8) {live} Roll everyone's initiative: no window, all rolled. A dead monster lies under a living one and comes back to its place when healed.

## Traps
- Rolling damage from a cast card makes a damage card with no saves; Toolbelt moves them over 0.96 to 1.3 s later, later still on a slow page. A save rolled in between is a second one, and the Conditions Manager then does everything twice (tester, 2027-01-02: Earth's Bile burned a goblin twice). So the saves standing on the cast card are waited for, 15 s at most.
- Toolbelt's saves for a damaging spell sit on the damage card, not the cast card (seen in the records of 2027-01-01).

- **A Take Cover answers for the wall (2027-01-01, live):** Visioner's `getAutoCoverState` counts its own Take Cover (a source of type "manual-cover") as something that gives cover, so beside a foe the cover stayed. `nothingBetween` asks its detector with that source left out.
- **Cover that doesn't go away (2027-01-01, live, Visioner 8.18.6):** `setCoverBetween(..., "none")` leaves the entry standing while the observer has cover against anyone else (an update merges). `bare` deletes the entry itself, beside a foe and after a Take Cover has ended.

## Open items
- PF2e's own Take Cover action puts on "Effect: Cover", a flat bonus against everyone; only Visioner's Take Cover (PF2e HUD's too) is weighed here.
- A monster glimpsed in passing isn't shown: the look is taken where a hero stops, not along the way.
- Magic that lets a hero see through a wall doesn't show a creature (the clear line says no).
