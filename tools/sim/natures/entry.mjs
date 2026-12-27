/* A creature's own entry in the data, for whoever writes its nature or checks one: what its card offers in words (no numbers), and the text of its description and abilities. It holds book text, so what is made of it goes into git-ignored folders only (tools/sim/out/, or outside the repository). */
import fs from "node:fs";
import path from "node:path";
import { SPELLS, cardOf, loadNpcs } from "../cards.mjs";

const NICE = s => String(s).replace(/-/g, " "), cap = s => s ? s[0].toUpperCase() + s.slice(1) : s, once = l => [...new Set(l)];
const ENT = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: "\"", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–", hellip: "…", times: "×" };
/** Text out of the data: its markup turned into words, its stat numbers taken out. */
export function clean(html) {
  return String(html ?? "").replace(/@UUID\[[^\]]*?\.([^.\]]+)\](?:\{([^}]*)\})?/g, (_, a, b) => b ?? a).replace(/@Damage\[(?:[^[\]]|\[[^\]]*\])*\](?:\{([^}]*)\})?/g, (m, b) => b && !/\d/.test(b) ? b : `${once([...m.matchAll(/\b(acid|bleed|bludgeoning|cold|electricity|fire|force|mental|piercing|poison|slashing|sonic|spirit|vitality|void)\b/g)].map(x => x[1])).join(" and ")} damage`.trim())
    .replace(/@Check\[(?:type:)?([\w-]+)([^\]]*)\](?:\{([^}]*)\})?/g, (_, k, r) => `${/basic/.test(r) ? "basic " : ""}${cap(NICE(k))}`).replace(/@Template\[(?:type:)?(\w+)[^\]]*?(\d+)[^\]]*\](?:\{([^}]*)\})?/g, (_, t, n, w) => w ?? `${n}-foot ${t}`).replace(/@Localize\[[^\]]*\]/g, "").replace(/@Embed\[[^\]]*\]/g, "")
    .replace(/\[\[\/\w+ ([^\]]*)\]\]\{([^}]*)\}/g, "$2").replace(/\[\[\/(\w+) ([^\]]*)\]\]/g, (_, c, x) => c === "act" ? cap(NICE(x.split(" ")[0])) : "some").replace(/<(?:\/p|br|hr|\/li|\/h\d)[^>]*>/gi, " ").replace(/<[^>]+>/g, "").replace(/&(\w+);/g, (m, e) => ENT[e] ?? " ").replace(/&#\d+;/g, " ")
    .replace(/\bDC \d+/g, "DC").replace(/\b\d+d\d+(?:\s*[+-]\s*\d+)?(?: (?:extra|additional))?\s*/g, "").replace(/damage damage/g, "damage").replace(/\s+/g, " ").replace(/ ([.,;:])/g, "$1").trim();
}
/** { name, level, card, traits, langs, speeds, senses, strikes, abilities: [{ name, kind, text }], spells, gear, shield, description }. */
export function entryOf(npc, card) {
  const items = npc.items ?? [], effects = l => l.filter(e => /^(improved-)?(grab|knockdown|push)$/.test(e)).map(e => cap(NICE(e)));
  return { name: npc.name, level: card.level, card, traits: card.traits, langs: card.langs, speeds: ["land", ...card.otherSpeeds.map(s => s.split(" ")[0])], senses: card.senses.map(s => s.type).filter(Boolean),
    strikes: once(card.strikes.filter(s => !s.spell).map(s => JSON.stringify({ name: s.name, how: [s.ranged ? s.thrown ? "thrown" : "ranged" : "melee", ...(!s.ranged && s.reach > 5 ? ["with reach"] : []), ...(s.traits.includes("trip") ? ["can trip"] : []), ...effects(s.effects)] }))).map(s => JSON.parse(s)),
    abilities: items.filter(i => i.type === "action").map(i => ({ name: i.name, kind: i.system.actionType?.value ?? "passive", text: clean(i.system.description?.value) })), spells: once(items.filter(i => i.type === "spell").map(i => i.name)), gear: once(items.filter(i => ["weapon", "armor", "shield", "equipment", "consumable"].includes(i.type)).map(i => i.name)), shield: !!card.shield, description: clean(npc.system.details?.publicNotes) };
}
let all = null, book = null;
/** Every creature of the data by its exact name. */
export function entries() { if (!all) { all = new Map(); for (const [npc, pack] of loadNpcs()) if (!all.has(npc.name)) all.set(npc.name, entryOf(npc, cardOf(npc, pack))); } return all; }
/** The text of an entry in one piece: what a name may be taken from besides the card. */
export const textOf = e => [e.description, ...e.abilities.map(a => `${a.name}. ${a.text}`)].join(" ");
/** Every spell of the system by name: a line may only name those its creature has. */
export function spellNames() { if (!book) { const out = [], walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) if (f.isDirectory()) walk(path.join(d, f.name)); else if (f.name.endsWith(".json") && !f.name.startsWith("_")) out.push(f.name.slice(0, -5).replace(/-/g, " ")); }; walk(SPELLS); book = out; } return book; }
