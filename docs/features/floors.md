---
feature: floors
files: [scripts/level.mjs]
functions: [fight.mjs:onRegionAsk, fight.mjs:inView, fight.mjs:wallHit, fight.mjs:judgedFlag, fight.mjs:barriersNear, fight.mjs:openScene, fight.mjs:floorHeld, fight.mjs:takeFloor, fight.mjs:holdFloor, fight.mjs:followTurn, fight.mjs:changedFloor]
dependsOn: [distances]
since: 0.68.2
---
A building's floors (Foundry's scene levels): a monster's turn reads the walls, creatures, ground and heights of the floor it stands on.

## Decisions
- **A monster's turn is about its own floor (0.68.2).** Until then every wall of every floor counted as one map: in an inn a wolf was refused its bite because a wall of the floor above stood between them, and a cellar's or upstairs' creature could be named as standing 10 or 20 ft up in the same room. Now walls, doors, regions, water, ground, cover and who stands where are read on the monster's own floor, and heights are counted from that floor's boards.
- **Another floor's creatures are there only where Foundry shows that floor** (Angel's call, 0.68.2): from a wall walk or a tower's top a monster sees the yard below, as Foundry draws it, unless a floor or roof lies over the one below. Such a creature is in the packet with a height below 0, can be shot at and shoots back, but can't be walked to. Upwards Foundry shows nothing, so a monster in the yard isn't told of someone up on the wall until they come down.
- **Friends on a floor that doesn't meet its own are left out of its packet** (Angel's call, 0.68.2): it can't see, heal, flank with or be warned by them. Sound doesn't go through a floor either.
- **Building an encounter over several floors** is `places.md` (0.71.0).

## How it works
- `level.mjs` is pure and duck-typed: `levelOf(tok)` is null on a scene with one level or none, and then everything answers as before this release. `onLevel` follows Foundry: a wall or region that names no levels is on all of them.
- `seesFloor(from, to)` goes one way (higher sees lower); `floorsMeet` is either way; `wallsBetween` is the floor whose walls stand between two whose floors meet.
- Heights: `heightUp` is above the token's own floor (flying, falling, "on the ground"); `elevUp` is on the scene's own scale, for distances; `heightFrom(tok, me)` is what the plan is checked with, from the ground of the acting monster's floor.
- `wallHit(type, a, b, level)` is the only caller of Foundry's wall test and always gets the floor. Without one Foundry uses the floor the page is looking at.
- The runner's page is turned to the acting monster's floor before its turn is read (`ensureScene`), because lights, Visioner's cover and a token's drawn object exist only for the floor in view (`inView`).
- One floor in view at a time: whoever turned the page to its floor (a check, a run, a packet: `holdFloor`) keeps it until done, and another floor's work waits (`floorHeld`; after two minutes a turn takes the view, since every stage of a step opens its own floor again). Reads from outside (`perceived`, `checkOnly`) and the fight-start look give up instead of taking it. Otherwise the page follows whoever's turn it is (`followTurn`), so the monsters on that floor go on noticing.
- A move that ends on another floor (stairs, a hand move) offers no reactions: the walk to the stairs was its own move (`changedFloor`).
- **Stairs under a walk.** Foundry stops a move at the edge of a Change Level region, asks its question on the page that made the move, and goes on in a second movement (a third at the far edge). A move this module made is answered "Don't move" at once (`onRegionAsk`, by the movement's id) and walks on; anybody else's keeps its question, and no such question stops a step (`regionAskFor` in `watched`). A player's walk in parts is judged as the whole walk (`wholeWalk`): the first square of a 25 ft Stride isn't a Step, and a monster is offered its reaction once in it. A player who sets out on a Stride over the stairs and then takes them has still left the monster's reach by a Stride. Foundry prices each part rounded up, so a step that arrived costs what the plan said.
- What Angel judged about a map without readable ground or walls is kept for each floor (`judgedFlag`).

## Checks
Record every id below in the release's change record when this feature, or a feature a `shared:` tag names, changes.
- (flo-1) {unit} `level.mjs`: one level reads as before; walls by floor; who sees whom from a wall walk, a roof between; heights; and fight.mjs reads no wall, region or wall test without a floor
- (flo-2) {live,shared:moves} an inn with an upper floor: a monster on the ground floor walks and bites where only a wall of the floor above is in the way, its packet names no upstairs door, and a wall of its own floor still stops it
- (flo-3) {live} a creature on the floor above or below, in the same squares: not in the packet, not caught in an area, asks for no reaction
- (flo-4) {live} a monster on an upper floor takes its turn: the runner's page turns to that floor, height 0, it moves and Strikes there and keeps its elevation
- (flo-5) {live} a castle: from the wall walk the yard's creature is in the packet with a height below 0 and can be shot; one under a roof isn't
- (flo-6) {live,player} a player on a building's upper floor: their reaction is asked for on their own floor only
- (flo-7) {live} a map with one level plays as before
- (flo-8) {live,shared:moves} a monster's Stride over a staircase that isn't its goal: no question is left open on the runner's page, it arrives on its own floor, and the card's cost is the plan's
- (flo-9) {live,player,shared:reactions} a player's Stride out of a monster's reach that crosses a staircase, answered "Don't move": one offer of the reaction, as a sure Stride

## Traps
- **Stairs break one move into several `moveToken` calls**, each with the earlier ones' ids in `chain`: never read one call as the whole move.
- **Elevation is counted from the scene's zero, not the floor's.** Someone standing on an upper floor reads 10 or 20: never compare `elevation` with 0; use `heightUp`.
- **`testCollision` with no `level` asks the floor in view,** which on the runner's page may be another one.
- **A token has a drawn object only while the floor in view shows it,** so `t.object` is no test of being on the map.

## Open items
- A monster doesn't take stairs by itself: move it by hand and it plays on from its new floor.
- A monster on the ground isn't told of someone up on a wall walk (Foundry shows nothing upwards).
- A monster on a wall walk notices the yard's comings and goings only while the page looks at its floor (on its own turns, and on those of others up there); on its own turn it perceives everything afresh.
- Taking Cover in the yard sets no cover against someone up on the wall walk: Visioner needs both drawn.
- One movement that both walks away from a monster and ends on another floor asks for no reaction (stairs walk first and change floor in a second movement).
- A burst's corner is at the height of the caster's floor.
- Build Encounter still refuses a scene with several floors.
