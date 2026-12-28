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
/* ---------- an aura behind a switch (TF-15) ----------
   Some auras PF2e draws only while a switch on the sheet is on ("moaning", "starry-presence"). Most start on; an action that starts one, and a grothlut's
   moan, start off, and nothing in PF2e turns them on. */
const wants = (pred, option) => (Array.isArray(pred) ? pred : []).some(p => p === option);
/** An item's switch for its own aura, or null. item: { kind, rules, text }. Returns { domain, option, starts: "use" (an action starts it) or "senses" (by itself,
    once it senses someone), ends: "start" or "end" (of its next turn), a number of rounds, or null (until it is ended), again: using it again ends it,
    asks: "now" when its text also has those inside save at once; whole: its saves are all it does }. */
export function auraSwitch({ kind = "passive", rules = [], text = "" } = {}) {
  const auras = rules.filter(r => r?.key === "Aura"), sw = rules.find(r => r?.key === "RollOption" && r.toggleable && auras.some(a => wants(a.predicate, r.option))); if (!sw) return null;
  const t = String(text).replace(/\s+/g, " "), starts = ["action", "free"].includes(kind) ? "use" : /\bdoes not begin \w+ until (?:it|they) senses?\b/i.test(t) ? "senses" : null; if (!starts) return null;
  const till = /\blasts? until the (start|beginning|end) of [^.]*?\bnext turn\b/i.exec(t)?.[1]?.toLowerCase() ?? (/\bas long as [^.]*\bSustains\b/.test(t) ? "end" : null), mins = /\bfor (\d+) (minute|round)s?\b/i.exec(t.replace(/[^.]*\b(?:can't|cannot)\b[^.]*\./gi, ""));
  return { domain: sw.domain ?? "all", option: sw.option, starts, ends: starts === "senses" ? null : till ? (till === "end" ? "end" : "start") : mins ? Number(mins[1]) * (/^m/i.test(mins[2]) ? 10 : 1) : null, ...(/\bcan end [^.]* by taking this action again\b/i.test(t) ? { again: true } : {}), ...(/\bcreatures? (?:that's|that is|within \d+ feet) (?:in|of)\b/i.test(t) ? { asks: "now" } : /@Check\[/.test(t) && !/\bgains?\b|\bdifficult terrain\b/i.test(t) ? { whole: true } : {}) };
}
/** Is an aura the module switched on over now? a: its record { ends, round, armed }; at: { now, ended: whether its turn begins or has just ended, round }. */
export const auraOver = (a, { now = false, ended = false, round = 0 } = {}) => !!a.late || (a.ends === "start" && now) || (a.ends === "end" && ended && !!a.armed) || (typeof a.ends === "number" && now && round >= a.round + a.ends);
/** What any monster trained in it can do beside its Strikes (0.79.1): Trip with a hand free or a weapon that trips, and Demoralize. Only what its stat block
    lists: a mindless creature does neither without a tripping weapon, a beast has no hand to Trip with (its own Knockdown is its trip). */
export function skillMovesOf({ athletics = null, intimidation = null, mindless = false, hands = false, reach = 5, tripReach = null, tripWith = null } = {}) {
  const out = [], sign = n => `${n < 0 ? "" : "+"}${n}`;
  if (athletics != null && (tripReach || (hands && !mindless))) out.push({ slug: "trip", name: "Trip", traits: ["attack"], hands: hands && !mindless, reach, tripReach, tripWith,
    does: `an Athletics check (${sign(athletics)}) against the Reflex DC of one foe ("target") within ${tripReach ?? reach} feet, at most one size larger than {them}${tripReach ? "" : ", with a hand free"}: on a success they fall prone (off-guard, and standing up costs them an action), on a critical failure it is the one who tried who falls prone, not the foe. It takes the multiple attack penalty and counts toward it. The module rolls it and applies the result` });
  if (intimidation != null && !mindless) out.push({ slug: "demoralize", name: "Demoralize", traits: ["auditory", "concentrate", "emotion", "fear", "mental"], range: 30,
    does: `a taunt or a threat: an Intimidation check (${sign(intimidation)}) against the Will DC of one foe ("target") within 30 feet, at -4 if they share no language: frightened 1 on a success, 2 on a critical success (worse at everything until it fades). Once a fight at each foe. It is no attack, so it takes no attack penalty and is often worth more than a third Strike. The module rolls it and applies the result` });
  return out;
}
