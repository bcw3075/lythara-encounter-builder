---
feature: monster-art
files: [scripts/monsterart.mjs]
functions: []
dependsOn: [module]
since: 0.84.0
---
The owner's own monster pictures on PF2e's monster books, linked so that no update takes them away.

## Decisions
- **Linked again, where an update can't reach (Rhea, 2026-12-28):** every creature in PF2e's books showed the blank icon although her pictures were still in the data folder. Asked whether to relink them so updates can't wipe it again, she said "Yes."
- **Through Foundry's own compendium art, not written into the books (Angel):** a picture written into a PF2e compendium is gone with the next PF2e update, because the update replaces the books. Foundry lays compendium art over a creature as it is read, so the books stay as they come.
- **The list and the pictures live in the data folder (`assets/monsters`), not in this module (Angel):** they are the owner's own files and this repo is public. The module only says where the list is.
- **Named in code at `init`, not in `module.json` (Angel):** a manifest flag is read when the world launches; code runs at a page's reload, so no relaunch is needed while people are online.

## How it works
- `linkArt` puts `compendiumArtMappings.<system>.mapping` on this module's own `flags` in the page's memory. Foundry collects those from every active module right after `init`, reads each list once and lays it over the books' index and documents, so book windows, sheets, drags to the map and Build Encounter all get it. An entry already there is kept.
- The list is Foundry's format: `{ "<pack>": { "<actor id>": { "actor": "<portrait>", "token": "<token>" } } }`.
- Foundry's "Configure Compendium Art" window shows this module and can switch portraits or tokens off.
- Without the list (another server), Foundry logs one error in the console at load and carries on: creatures look as PF2e ships them.

## Checks
- (ma-1) {unit} The list is named under the system, an entry already there is kept, and it is named at `init`
- (ma-2) {live} After a reload: every entry in the list shows its picture in its book's index and on the creature itself, and a creature dropped on a map has the portrait and the token
- (ma-3) {live,player} As a player: the page loads without errors, and a dropped creature's token shows its picture

## Traps
- **The links are by book and creature id.** An update can't touch the list or the pictures, but a creature it adds, or gives a new id, or moves to another book, is blank until the list is made again. The owner's own docs hold the script that makes it (it reads the picture folders and the books' indexes and writes the one file).
- **The list goes in before the module does.** Without it every page, a player's too, logs the one error at load.
- **A picture that is moved or renamed leaves a broken link,** not PF2e's blank icon: make the list again after any change in the folders.
- **A browser may keep the old list for a while** after it is made again (Foundry's files are cached): a reload that empties the cache shows the new one.
- **Only creatures (`npc`) in PF2e's own books are linked,** and only in worlds where this module is on.
- **A creature PF2e redirects to another book** (a reprint) is never read for art: Foundry looks its id up through the redirect. Leave it out of the list.
- **Actors already in a world keep the picture they were made with.** Compendium art is only laid over creatures read from a book.

## Open items
