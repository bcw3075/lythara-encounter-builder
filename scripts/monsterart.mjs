/* Monster pictures for PF2e's own books (0.84.0). The pictures and the list that links them live in the owner's Foundry data folder, outside every
   package, so neither a PF2e update nor one of ours can take them away. Foundry's own compendium art reads the list and lays the pictures over a
   creature as it comes out of its book: nothing in a book is changed. Everything else about it: docs/features/monster-art.md. */
const ID = "lythara-encounter-builder";
export const ART_LIST = "assets/monsters/monster-art.json";
/** Tell Foundry where the list is. At `init` only: Foundry reads the lists once, right after, before it opens the books. */
export function linkArt(mod = game.modules.get(ID), system = game.system.id, mapping = ART_LIST) {
  if (!mod) return false;
  mod.flags ??= {};
  (mod.flags.compendiumArtMappings ??= {})[system] ??= { mapping };
  return true;
}
