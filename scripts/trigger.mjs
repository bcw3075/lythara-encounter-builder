/* A creature's own reactions from their text (0.75.0): when one happens and what it does, for the few kinds the module takes by itself or offers. Pure.
   `readReaction` answers only for what it understands whole: an unread trigger, a Requirements or a Frequency line, or an effect that is more than these
   makes it not `sure`, and the reaction stays in the GM's list with its trigger, as before. */
const ONE = "(?:the [\\w' -]+?|it|they|them)", MINE = "(?:its|their|his|her)", KIND = "(?:(physical) )?(?:(melee or ranged|melee|ranged) )?(?:attack|Strike)";
/* "The rider is targeted", "The champion's ally": someone else, not the creature itself */
const OTHER = /\b(?:rider|ally|allies|liege|creature|object|target)\b|'s\b/i;
const TARGETED = [
  [new RegExp(`^(the [\\w' -]+?|it|they) (?:is|are) (?:targeted (?:with|by)|the target of) an? ${KIND}( by an attacker ${ONE} can (?:see|observe)| and can see the attacker)?$`, "i"), m => ({ who: m[1], physical: m[2], kind: m[3], sees: !!m[4] })],
  [new RegExp(`^an? (adjacent )?(?:creature|enemy|foe|attacker)( (?:that )?${ONE} can (?:see|observe)| adjacent to ${ONE})? targets (the [\\w' -]+?|it|them) with an? ${KIND}( and ${ONE} can see the attacker)?$`, "i"), m => ({ who: m[3], physical: m[4], kind: m[5], sees: /can (?:see|observe)/i.test(m[2] ?? "") || !!m[6], adjacent: !!m[1] || /adjacent/i.test(m[2] ?? "") })],
];
const HIT = new RegExp(`^(the [\\w' -]+?|it|they) (?:is|are) hit or critically hit by an attack made by a creature ${ONE} can see$`, "i");
const ENDS = new RegExp(`^an? (?:([\\w-]+) )?(ally|creature|enemy) ends (?:a move action|its movement|a move) (?:in a space )?adjacent to ${ONE}( or within ${ONE}'s space)?$`, "i");
/* 0.76.0: blows, friends attacked, someone coming beside it, and the rider of a mount */
const HITS = new RegExp(`^an? (?:creature|enemy|foe) hits(?: or touches)? (the [\\w' -]+?|it|them)$`, "i");
const HURTS = [
  [new RegExp(`^an? (adjacent )?(?:creature|enemy|foe) damages (the [\\w' -]+?|it|them)( with a (non-reach )?melee (?:Strike|attack))?$`, "i"), m => ({ who: m[2], adjacent: !!m[1] || !!m[4], melee: !!m[3] })],
  [new RegExp(`^(the [\\w' -]+?|it|they) takes? damage from an? (melee Strike|melee attack|adjacent (?:creature|enemy|foe))$`, "i"), m => ({ who: m[1], adjacent: /^adjacent/i.test(m[2]), melee: /^melee/i.test(m[2]) })],
];
const FRIEND = new RegExp(`^an? (?:creature|enemy|foe) (?:within|in) (?:reach of ${ONE}'s ([\\w-]+)|${ONE}'s reach|reach) (attacks|damages|hits) one of ${ONE}'s allies$`, "i");
const BESIDE = new RegExp(`^an? (enemy|creature|foe) moves (?:into an adjacent space|adjacent to ${ONE}|into a space adjacent to ${ONE})$`, "i");
const STRIKES = new RegExp(`^${ONE} (?:(?:makes|attempts|can make) an? (?:(?!ranged)([\\w-]+) )?(?:melee )?Strike against|Strikes) (?:the (?:triggering (?:creature|enemy|foe)|attacker|creature|enemy)|that creature)(?: with ${MINE} ([\\w-]+))?$`, "i");
/* 0.87.9: an ogre boss's Sweeping Hook: its own Trip went well with that weapon, and the same weapon strikes the one it tripped */
const TRIPPED = new RegExp(`^(?:the [\\w' -]+?|it|they) successfully Trips? an? (?:creature|enemy|foe) (?:using|with) (?:an?|${MINE}) ([\\w' -]+)$`, "i"), HOOKS = new RegExp(`^${ONE} (?:makes|attempts) an? ([\\w' -]+?) Strike against the (?:creature|enemy|foe)(?: (?:it|they) tripped)?$`, "i");
const SAVES = /@Check\[(?:type:)?(fortitude|reflex|will)\|[^\]]*\bdc:(?:\d+)[^\]]*\]/gi, ASKED = /\b(?:must (?:succeed (?:at|on)|attempt)|attempts?)\b/i, WHOM = /\b(?:triggering (?:creature|enemy|foe)(?:'s)?|attacker(?:'s)?|they|target)\b/i;
const GOES_AWAY = new RegExp(`^${ONE} (?:(?:can )?(?:Steps?|Strides?|Climbs?|Swims?|Fly|Flies|Burrows?|or|,|and|up|to|\\d+|feet|\\([^)]*\\)|away|from|the|triggering|creature|half|its|Speed)[ ,]*)+$`, "i");
const AC = new RegExp(`\\b(?:gains?|gaining|giving [\\w' ]+?) a \\+(\\d) (circumstance|status) bonus to (?:${MINE} )?AC against the triggering attack(?:,? and (after the attack .+))?$`, "i");
const clean = s => String(s ?? "").replace(/\s+/g, " ").replace(/[\s.;,]+$/, "").trim();
/** One reaction read. text: its words (`readable` of its localized description). Returns null without a trigger, else { when, does, sure, ... }:
    when "targeted" (kind "melee" | "ranged" | null, physical, sees, adjacent, strike: a Strike and no spell, hit: only once hit), "zero" (it falls to 0 HP) or "moveEnds" (trait, side);
    or since 0.76.0 "hurt" (adjacent, melee; landed: the hit is enough), "friend" (someone in its reach attacks, hits or damages an ally) or "mounted";
    or since 0.87.9 "tripped" (its own Trip with the weapon w went well);
    does "strike" ({ w: the Strike's word or null, after }), "save" (the one who set it off saves, from its card), "go" (it moves away: the GM's to do, in words),
    "ac" ({ n, status, after: what else its text gives, in words, each { w, on: "miss" | "hit" | null } }), "stay1" (up to its Wounded value) or "step". */
export function readReaction(text) {
  const t = String(text ?? ""), trig = clean(/\bTrigger\b:?\s*([^\n]*)/i.exec(t)?.[1]), body = /\bEffect\b:?\s*([\s\S]*)$/i.exec(t)?.[1]; if (!trig || body == null) return null;
  const needs = clean(/\bRequirements?\b:?\s*([^\n]*)/i.exec(t)?.[1]), all = body.replace(/\n\s*Effect:[^\n]*/g, "").split(/\n|(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean), out = { when: null, does: null, sure: false };
  /* being aware of the attack is what "can see the attacker" asks of the others */
  const aware = /^the [\w' -]+? (?:is|are) aware of the attack$/i.test(needs), limited = /\bFrequency\b/i.test(t) || (!!needs && !aware);
  let m = null, x = null; for (const [re, make] of TARGETED) if ((m = re.exec(trig))) { x = make(m); break; }
  if (!x && (m = HIT.exec(trig))) x = { who: m[1], sees: true, hit: true };
  if (x && !OTHER.test(x.who)) Object.assign(out, { when: "targeted", kind: /^(melee|ranged)$/i.test(x.kind ?? "") ? x.kind.toLowerCase() : null, sees: x.sees || aware, ...(x.physical ? { physical: true } : {}), ...(x.adjacent ? { adjacent: true } : {}), ...(/\bStrike\b/.test(trig) ? { strike: true } : {}), ...(x.hit ? { hit: true } : {}) });
  else if ((m = /^(the [\w' -]+?|it) (?:is|would be) reduced to 0 (?:HP|Hit Points)$/i.exec(trig)) && !OTHER.test(m[1])) out.when = "zero";
  else if ((m = HITS.exec(trig)) && !OTHER.test(m[1])) Object.assign(out, { when: "hurt", melee: true, landed: true });
  else if ((x = HURTS.map(([re, make]) => { const h = re.exec(trig); return h && make(h); }).find(Boolean)) && !OTHER.test(x.who)) Object.assign(out, { when: "hurt", ...(x.adjacent ? { adjacent: true } : {}), ...(x.melee ? { melee: true } : {}) });
  else if ((m = FRIEND.exec(trig))) Object.assign(out, { when: "friend", how: m[2].toLowerCase() });
  else if ((m = BESIDE.exec(trig))) Object.assign(out, { when: "moveEnds", side: m[1].toLowerCase() === "creature" ? null : "foe", came: true });
  else if (/^a creature Mounts or uses the Command an Animal action while riding the monster$/i.test(trig)) out.when = "mounted";
  else if ((m = ENDS.exec(trig))) Object.assign(out, { when: "moveEnds", side: m[2].toLowerCase() === "enemy" ? "foe" : m[2].toLowerCase() === "ally" ? "ally" : null, ...(m[1] ? { trait: m[1].toLowerCase() } : {}) });
  else if ((m = TRIPPED.exec(trig))) Object.assign(out, { when: "tripped", w: m[1].toLowerCase() });
  const first = clean(all[0]), rest = all.slice(1).filter(s => clean(s));
  if (out.when === "targeted" && (m = AC.exec(first))) Object.assign(out, { does: "ac", n: Number(m[1]), ...(m[2].toLowerCase() === "status" ? { status: true } : {}), after: [...(m[3] ? [`${m[3][0].toUpperCase()}${m[3].slice(1)}.`] : []), ...rest].map(w => ({ w, on: /^If (?:the|this) (?:triggering )?(?:attack|Strike) misses/i.test(w) ? "miss" : /^If (?:it|the attack|the Strike) hits/i.test(w) ? "hit" : null })) });
  else if (out.when === "zero" && /^[\w' ,-]*\bremains at 1 (?:HP|Hit Point), but (?:its|their) Wounded value increases by 1$/i.test(first)) {
    const last = rest.map(s => /^When (?:it|they) (?:is|are) Wounded (\d), (?:it|they) can no longer use this (?:ability|reaction)$/i.exec(clean(s))?.[1]);
    Object.assign(out, { does: "stay1", upTo: Number(last.find(Boolean)) || 3 }); if (last.some(s => !s)) return out; }
  else if (out.when === "moveEnds" && /^[\w' ()-]+ Steps$/i.test(first) && !rest.length) out.does = "step";
  const saves = [...t.matchAll(SAVES)];
  if (!out.does && (m = STRIKES.exec(first)) && ["hurt", "friend"].includes(out.when)) Object.assign(out, { does: "strike", w: (m[1] ?? m[2] ?? "").toLowerCase() || null, after: rest.map(w => ({ w, on: /^(?:If (?:it|the (?:attack|Strike)) hits|On a hit)/i.test(w) ? "hit" : /^On a critical hit/i.test(w) ? "crit" : null })) });
  else if (out.when === "tripped" && !rest.length && (m = HOOKS.exec(first)) && m[1].toLowerCase() === out.w) out.does = "strike";
  /* one save of the creature that set it off: its card asks it, and what it does by degree is the card's and the Conditions Manager's */
  else if (!out.does && ["hurt", "mounted"].includes(out.when) && !limited && saves.length === 1 && !/@Template\[/.test(t) && all.some(s => (ASKED.test(s) && (WHOM.test(s) || out.when === "mounted")))) Object.assign(out, { does: "save", save: saves[0][1].toLowerCase() });
  else if (!out.does && out.when === "moveEnds" && GOES_AWAY.test(first)) Object.assign(out, { does: "go", words: `${first}.${rest.length ? ` ${rest.join(" ")}` : ""}` });
  /* a mount bucks an unwanted rider, not its own: always the GM's to say */
  out.sure = !!out.does && !limited; if (out.when === "mounted" || out.does === "go") out.offer = true; return out;
}
/** Does an attack set off such a reaction? attack: { ranged, spell, seen (it sees the attacker), dist (feet), hit }. */
export function targetedBy(read, { ranged = false, spell = false, seen = true, dist = 5, hit = false } = {}) {
  if (read?.when !== "targeted") return false;
  return !(read.kind && (read.kind === "ranged") !== ranged) && !((read.physical || read.strike) && spell) && !(read.sees && !seen) && !(read.adjacent && dist > 5) && !(read.hit && !hit);
}
/** The degree of an attack against the raised AC. degree: PF2e's own (its card may hold a step up or down of its own, which is kept); dc: the AC it rolled
    against; add: what the reaction adds to it; against: degreeAgainst. */
export function dodged({ total, natural, dc, add, degree = null }, against) {
  const was = against(total, natural, dc), now = against(total, natural, dc + add), had = degree ?? was; return { was: had, now: Math.max(0, Math.min(3, had + now - was)) };
}
/** Does what just happened to it set off such a reaction (0.76.0)? it: { melee, dist, landed (only a hit yet, its damage not dealt) }. */
export const hurtFits = (read, { melee = true, dist = 5, landed = false } = {}) => read?.when === "hurt" && !!read.landed === landed && !(read.melee && !melee) && !(read.adjacent && dist > 5);
/** Does an attack on a friend of its set off such a reaction? it: { degree, dealt (its damage has now been dealt) }. */
export const friendFits = (read, { degree = 0, dealt = false } = {}) => read?.when === "friend" && (read.how === "damages" ? dealt : !dealt && (read.how === "attacks" || degree >= 2));
/** What a Strike that landed gives besides, in the text's own words. */
export const strikeAfter = (read, degree) => (read?.after ?? []).filter(a => !a.on || (a.on === "hit" ? degree >= 2 : degree === 3)).map(a => a.w);
const WORD = ["a critical miss", "a miss", "a hit", "a critical hit"];
/** What everyone reads under the attack. It never says the AC: PF2e keeps that from the players unless the GM shows it. */
export const dodgeWords = (who, name, { was, now }) => `${who} uses ${name}: the attack is ${was === now ? "still " : "now "}${WORD[now]}.`;
/** What the text gives besides, that applies now, for the GM. */
export const dodgeAfter = (read, now) => (read?.after ?? []).filter(a => !a.on || (a.on === "miss") === (now < 2)).map(a => a.w);
