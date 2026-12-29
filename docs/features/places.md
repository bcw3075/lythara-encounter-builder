---
feature: places
files: [scripts/building.mjs, scripts/posts.mjs, scripts/stand.mjs, scripts/postask.mjs, scripts/ui/places.mjs]
functions: []
dependsOn: [builder, rooms, floors]
since: 0.71.0
---
Build Encounter on a place with rooms and floors: each creature gets a room and a square of its own, and the Preview lists who starts where.

## Decisions
- **Monsters are placed room by room (Rhea, 2026-12-23: "yes" to Build Encounter using what the Map Generator knows about each room, on several floors too).** The builder's own choice shows at once, Angel's comes when Angel has looked, and a line the GM set is moved by neither (her "Angel suggests, I can change", F-6 in `rooms.md`).
- **Which maps:** any place Angel's Map Generator built, and any scene with several levels. A map with one floor that it didn't build is read as before, square for square.
- Everything below is Angel's call unless it says otherwise, judged on pictures of twelve scenes by a fresh reviewer over eight rounds.
- **One fight stays one fight.** The budget was worked out for one, so the group has a heart, the room most of them are in, and everyone awake starts within 60 ft of walking of it (120 in a lair for one not expecting a fight). Whoever is over 75 ft off is named. Where rooms already chosen, or the brief's anchors, put more of them than are left, the heart moves there, but never into a room nobody can walk out of.
- **The brief's words choose rooms.** A room by its name, by its name without the brackets, or by what the brackets say ("the main room (kitchen and hearth)"); a rite, goods, ease, study, cooking, a forge, the dead; "indoors" and "upstairs". A place only passed by or stood outside of isn't named. An anchor may be a room or a thing in it (the altar, the well); one that isn't there is said once.
- **The dining room counts as a private room** (a boss at table, not the gang), and **the party counts in what a room holds**: a room full of monsters leaves nowhere to step in.
- **An ambush springs where the party steps in,** not in the passage behind, where all but one would queue at a door. Two wait beside the door, the rest behind something or in the next room; none at a window.
- **The party's way in, when it isn't on the map,** is on the path before the gate, else before the front door.
- **Leaders:** in a lair a room of their own behind; facing the party, at the back by the hearth or the dais with their people in front; at a rite before the altar.
- **The fight's middle stays put.** It follows the rooms the GM, Angel or the brief chose only when more than half of those awake are elsewhere and no more than a third are left. The build keeps it (`build.heart`), so moving everyone round the party doesn't plan it anew. Locked outer doors don't push a gang out of its home.
- **A thing's room is the one whose walls are round it** (the plan's), not the nearest free square's: a deep oven's lies over the wall.
- **A chief's own room** is a good one: the best bed, the keeper's or the lord's before the maid's closet, the children's chamber or a cellar, even when that means walking further (Map Generator 0.18.0's houses put those nearer the hall). A gang at home never makes the roof its hall.
- **An animal is an animal** (first live test, 2026-12-24): the Build window starts every row as a brute, so a guard dog slept in a bed upstairs. A creature with PF2e's animal trait left as a brute is placed as a beast (`partOf` in posts.mjs): on the straw or the floor, at its masters' feet. It is still listed as the GM set it. No animal gets a bed, whatever its part and whoever chose its room (`noBed`): a review of that first fix found dogs on beds by the GM's own pick and as guards.
- **The journal follows a move:** each creature's own line under "On the map" is written again (`movedLines` in journal.mjs), only when it still reads exactly as the build last wrote it (`build.lines`, by creature key, so a renamed creature's line follows it). A line the GM changed stays word for word, and Move says whose line is old. A build from before 0.71.0 kept no lines; its page stays as it is, as it always did.
- **Every room the Map Generator can make has a use** (`USE_OF` in building.mjs). A new release's new rooms fall back on their size until they are added; `tools/test/places.mjs` fails on any it doesn't know.
- **0.84.0, for Map Generator 0.21.0's farms and inns:** the cow house is for beasts, the hay barn a store, the covered walk and the cart way ways through; "the barn" in a brief finds the threshing barn.
- **The cache** lies in a strong room, the chief's own room, beside sleepers, or a store; a beast's where it lies; with no room for it, on the ground by them.
- **Never:** on stairs, in a fire or a well, in the party's own room, within 15 ft of the party. Cells, pits and garderobes only when the GM picks them.
- **Reasons are true to the square,** and settled after everyone stands.
- **The window stays open** through every change (Rhea's windows close only on their own buttons): Place it waits for the last change.
- **Moving a build keeps everyone's room;** "Let the builder choose" lets one go. The cache stays, and a deleted creature is left out.

## How it works
- `readBuilding` (builder.mjs) reads each level with `readMap`, and the Map Generator's plan and `api.fight.read` where it built the scene. `buildingOf` makes one record of floors, rooms (`purpose`, `use`, size, ways, `near`) and walking feet over the stairs (`walkOver`). Without a fight read rooms come from walls and doors; on the ground floor the space along much of the map's edge is outside.
- `postAll` scores a room for each creature: `heartOf`, then pins, then anchors, then by role and start. `standAll` picks the square, strictest rules first. Both are pure and seeded: the same seed gives the same layout.
- `placePreview` (ui/places.mjs) queues changes, so quick ones never undo each other. `pins` holds the GM's rooms by creature key; 0, when moving, lets go of the kept room.
- Angel's ask is `placeAsk`, its answer made safe by `cleanPlaceAnswer`: an unknown creature or room, one too small, one closed off, or the party's own is left to the builder. The bridge needs no change: it passes the module's prompt and answer through.
- The build's flag keeps `posts` (`{ key, level, at }` for each): the room by its key while the Map Generator's read is there, else by the square; and `lines`, each creature's line in the journal.
- Tokens, notes, drawings and the cache get their floor's `level` or `levels` and its height; moving is by teleport.

## Checks
Record every id below in the release's change record when this feature, or a feature a `shared:` tag names, changes.
- (pla-1) {unit} `node tools/test/places.mjs`: places read by eye, then every kind, size, mood and start from the real Map Generator
- (pla-2) {unit} the same run, on Foundry-shaped documents: previewed, placed, moved, placed again, cleared, and cut off half way
- (pla-3) {live} a place with several floors: Preview by real clicks (a creature's room, everyone in one, another layout, the floor buttons, show on the map), Place it, each token on its floor and height
- (pla-4) {live} Move them round the party, on another floor too, and Clear
- (pla-5) {live} Angel's rooms through the worker's door, the picture of every floor whole on the runner's page
- (pla-6) {live,player} a player sees no drawing, no hidden creature and no cache
- (pla-7) {live} a map with one floor the Map Generator didn't build: the Preview as before

## Traps
- **A door lies on a line of the grid.** Which side is in is asked across that line first (`inwardOf`); asking the neighbouring squares turned doors round where a shelf stood beside them, and put a lord in the wrong place for four rounds.
- A plan can hold two rooms with one id (a castle's pantry and buttery): the read calls the second "<id>-2".
- Foundry hides an empty `.hint` in a form (`.standard-form .hint:empty`), so a grid that counts on it as a cell falls apart: the Preview's rows start at a named column.
- A reason worked out while placing is wrong for the first one placed.

## Open items
- A yard's patrol follows the paths; there is no route over several rooms.
