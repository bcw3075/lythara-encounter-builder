/* The Bestiary's standard powers the module does as their rules say (0.76.0): Rend, Swallow Whole and Trample. A creature's own item gives one line ("Claw";
   "Medium, 1d8+1 bludgeoning, Rupture 5"; "Medium or smaller, hoof, DC 18 basic Reflex") and the rest is the glossary's text, the same for every creature.
   Only an item that is that line and the glossary, nothing more, is read: a power with a sentence of its own stays a card. Pure. raw: its description as
   stored, before the glossary's text is put in. */
const CAT = { tiny: "tiny", small: "sm", medium: "med", large: "lg", huge: "huge", gargantuan: "grg" }, SIZE = "(Tiny|Small|Medium|Large|Huge|Gargantuan)";
const bare = s => String(s ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
/** The item's own line: what stands before the glossary's text when that is all there is, else null. */
function ownLine(raw, key) {
  const t = bare(raw), tail = `@Localize[PF2E.NPC.Abilities.Glossary.${key}]`;
  return t.endsWith(tail) ? t.slice(0, -tail.length).trim() || null : null;
}
/** Rend: { w }, the word of the Strike it repeats. */
export function rendOf(raw) { const m = /^([\w' -]+?)\.?$/.exec(ownLine(raw, "Rend") ?? ""); return m ? { w: m[1].toLowerCase() } : null; }
/** Swallow Whole: { cat (the largest it can swallow, as PF2e writes sizes), size (in words), rupture }. */
export function swallowOf(raw) {
  const m = new RegExp(`^${SIZE}(?: or smaller)?,\\s*@Damage\\[.+\\](?:\\{[^}]*\\})?(?: damage)?,\\s*Rupture (\\d+)$`, "i").exec(ownLine(raw, "SwallowWhole") ?? "");
  return m ? { cat: CAT[m[1].toLowerCase()], size: m[1].toLowerCase(), rupture: Number(m[2]) } : null;
}
/** Trample: { cat, size, w (the Strike whose damage it deals), dc }. */
export function trampleOf(raw) {
  const m = new RegExp(`^${SIZE}(?: or smaller)?,\\s*([\\w' -]+?),\\s*@Check\\[([^\\]]+)\\]$`, "i").exec(ownLine(raw, "Trample") ?? ""); if (!m) return null;
  const c = m[3].toLowerCase().split("|"), dc = Number(c.map(x => /^dc:(\d+)$/.exec(x)?.[1]).find(Boolean));
  return /^(?:type:)?reflex$/.test(c[0]) && c.some(x => /^basic(?::true)?$/.test(x)) && dc ? { cat: CAT[m[1].toLowerCase()], size: m[1].toLowerCase(), w: m[2].toLowerCase(), dc } : null;
}
export const nameHolds = (word, name) => ` ${String(name ?? "").toLowerCase().replace(/[^a-z0-9']+/g, " ").trim()} `.includes(` ${word} `);
/** Why a Rend can't be made now, or null, from what it did just before (`lastAction`, with `prev` the action before that) and the creature named. strikes: its own.
    A Strike in the plan that isn't rolled yet (hit null) is let through: it is looked at again before the Rend. */
export function rendUnmet(rend, { last, target, name = target, strikes = [] }) {
  const mine = l => l?.do === "strike" && nameHolds(rend.w, strikes.find(s => s.id === l.item)?.name), need = `two ${rend.w} Strikes in a row that both hit the same enemy, just before it`;
  if (!mine(last) || !mine(last.prev)) return `it needs ${need}`;
  if (last.target !== target || last.prev.target !== target) return `it needs ${need}, and {their} last two weren't both at ${name}`;
  return last.hit === false || last.prev.hit === false ? `it needs ${need}, and one of {their} two missed` : null;
}
