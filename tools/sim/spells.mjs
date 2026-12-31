/* Reads the spells on a stat block: which of them this simulator can cast, as powers the engine already knows (an area, one creature and a save, an attack roll, healing, a help to its friends).
   By rule from the spell's own fields (damage, save, area, range, target, time, traits, rank) and its results, in the way powers.mjs reads an ability. A few very common spells whose text no reader of
   sentences could follow (Heal, Force Barrage, Shield ...) have an entry of their own in OWN, by the spell's name, never by the creature's.
   UTILITY: what is no fight power at all; ASIDE: what has nothing to work on in these fights, with the reason. */
import { damageMask } from "./rules.mjs";
import { AT, C, readSpellPower } from "./powers.mjs";

const slugOf = s => String(s ?? "").toLowerCase().replace(/\s*\([^)]*\)/g, "").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
export const spellSlug = item => slugOf(item.name);
const words = s => new Set(s.trim().split(/\s+/));
const UTILITY = words(`light detect-magic prestidigitation telekinetic-hand figment read-aura message illusory-disguise sigil truespeech know-the-way ventriloquism animal-messenger mindlink create-water create-food mending status peaceful-rest
  disguise-magic darkvision mind-reading embed-message alarm knock lock ant-haul water-walk cleanse-cuisine detect-poison vanishing-tracks summon-instrument bullhorn gecko-grip shape-stone one-with-plants one-with-stone humanoid-form pest-form honeyed-words
  translate speak-with-plants speak-with-animals speak-with-stones illusory-object illusory-creature illusory-scene levitate read-fate pet-cache hypercognition dream-message sending telepathic-bond ring-of-truth environmental-endurance veil-of-privacy locate item-facade talking-corpse
  control-weather control-water vapor-form humanoid-form dream-council plant-growth natures-pathway water-breathing everlight glyph-of-warding teleport interplanar-teleport`);
const NOTHING = { "gentle-landing": "nobody falls here", "air-bubble": "there is no water in these maps", "see-the-unseen": "nothing hides anyone in these fights", "cleanse-affliction": "the heroes cause no afflictions",
  "unfettered-movement": "the heroes hold nobody", "stabilize": "a monster at 0 HP is dead", "sound-body": "the heroes cause nothing it ends", "vitality-lash": "no hero is undead", };

const formula = f => { const m = /^(?:(\d+)d(\d+))?\s*(?:([+-]?)\s*(\d+))?$/.exec(String(f ?? "").trim()); return m && (m[1] || m[4]) ? { n: Number(m[1] ?? 0), d: Number(m[2] ?? 1), flat: Number(m[4] ?? 0) * (m[3] === "-" ? -1 : 1) } : null; };
const plus = (a, b, times) => !b || times <= 0 ? a : !a.n || !b.n || a.d === b.d ? { n: a.n + b.n * times, d: a.n ? a.d : b.d, flat: a.flat + b.flat * times } : null;
/** The spell's damage at a rank: pieces { n, d, flat, type, mask, pers }, or null when any of it can't be worked out. */
export function spellDamage(sys, rank) {
  const out = [], up = sys.heightening; for (const [k, x] of Object.entries(sys.damage ?? {})) { let p = formula(x.formula); if (!p || x.applyMod || (x.kinds ?? []).includes("healing")) return null; const more = up?.type === "interval" ? up.damage?.[k] : null; if (more) { const q = formula(more); p = q && plus(p, q, Math.floor((rank - sys.level.value) / up.interval)); if (!p) return null; }
    else if (up?.type === "fixed") for (const [at, v] of Object.entries(up.levels ?? {})) if (Number(at) <= rank && v.damage?.[k]?.formula) p = formula(v.damage[k].formula) ?? p;
    const type = x.type || "untyped"; out.push({ ...p, type, mask: damageMask(type, sys.traits?.value ?? []), pers: x.category === "persistent" || type === "bleed" }); }
  return out;
}
/** At what rank a creature casts it, how often a day, and from which store: { rank, uses (Infinity: at will), pool (a name shared by the spells that draw on it) }. */
export function spellUses(item, npc) {
  const sys = item.system, entry = (npc.items ?? []).find(i => i._id === sys.location?.value), kind = entry?.system.prepared?.value ?? "innate", traits = sys.traits?.value ?? [], auto = Math.max(1, Math.ceil(Number(npc.system.details.level.value) / 2)), base = Number(sys.level?.value ?? 1), name = String(item.name);
  if (traits.includes("cantrip")) return { rank: Math.max(auto, base), uses: Infinity, pool: null }; if (traits.includes("focus") || kind === "focus") return { rank: Math.max(auto, base), uses: Math.max(1, Number(npc.system.resources?.focus?.max) || 1), pool: "focus" };
  const own = Number(sys.location?.heightenedLevel) || base; if (/\b(?:at.will|constant)\b/i.test(name)) return { rank: own, uses: Infinity, pool: null }; const slots = entry?.system.slots ?? {};
  if (kind === "prepared") { let n = 0, at = own; for (const [k, s] of Object.entries(slots)) for (const p of Object.values(s.prepared ?? {})) if (p?.id === item._id && !p.expended) { n++; at = Math.max(at, Number(k.slice(4)) || at); } return { rank: at, uses: Math.max(1, n), pool: `${item._id}` }; }
  if (kind === "spontaneous") return { rank: own, uses: Math.max(1, Number(slots[`slot${own}`]?.max) || 1), pool: `${entry._id}|${own}` };
  return { rank: own, uses: Math.max(1, Number(sys.location?.uses?.max ?? sys.location?.uses?.value) || 1), pool: `${item._id}` };
}
const cond = (k, v, rounds = null, at = AT.MAKER) => ({ k, v, rounds: rounds ? { n: 0, d: 1, flat: rounds } : null, at }), none = () => ({ mult: 0, conds: [], prone: false, push: 0, pers: [] }), basic = () => [2, 1, .5, 0].map(mult => ({ ...none(), mult }));
const part = (n, d, flat, type) => ({ n, d, flat, type, mask: damageMask(type, []), pers: false });
/* spells whose text doesn't say it in a way that can be read by rule. Each gives its powers; r: its rank. (From memory where the public text leaves it to a rule elsewhere: README) */
const OWN = {
  heal: r => ({ powers: [{ type: "mend", cost: 1, range: 0, parts: [part(r, 8, 0, "vitality")], who: "living" }, { type: "mend", cost: 2, range: 30, parts: [part(r, 8, 8 * r, "vitality")], who: "living" }, { type: "mend", cost: 3, range: null, size: 30, all: true, parts: [part(r, 8, 0, "vitality")], who: "living" }] }),   /* no hero is undead: that it can harm them never comes up. The big one heals everyone living in it, foes too */
  harm: r => ({ powers: [{ type: "one", cost: 1, range: null, save: "fortitude", parts: [part(r, 8, 0, "void")], res: basic(), living: true }, { type: "one", cost: 2, range: 30, save: "fortitude", parts: [part(r, 8, 0, "void")], res: basic(), living: true }, { type: "emanation", size: 30, cost: 3, save: "fortitude", parts: [part(r, 8, 0, "void")], res: basic(), living: true }, { type: "mend", cost: 1, range: 0, parts: [part(r, 8, 0, "void")], who: "undead" }, { type: "mend", cost: 2, range: 30, parts: [part(r, 8, 8 * r, "void")], who: "undead" }] }),
  soothe: r => ({ left: "its bonus to saves against mental effects", powers: [{ type: "mend", cost: 2, range: 30, parts: [part(r, 10, 4 * r, "untyped")], who: "living" }] }),
  "force-barrage": r => { const n = 1 + Math.floor((r - 1) / 2); return { powers: [1, 2, 3].map(c => ({ type: "one", cost: c, range: 120, save: null, parts: [part(n * c, 4, n * c, "force")], res: [0, 1, 2, 3].map(() => ({ ...none(), mult: 1 })) })) }; },
  "force-bolt": r => ({ powers: [{ type: "one", cost: 1, range: 30, save: null, parts: [part(1 + Math.floor((r - 1) / 2), 4, 1 + Math.floor((r - 1) / 2), "force")], res: [0, 1, 2, 3].map(() => ({ ...none(), mult: 1 })) }] }),
  shield: r => ({ ward: { ac: 1, hardness: 5 * (1 + Math.floor((r - 1) / 2)) } }),
  guidance: () => ({ powers: [{ type: "boon", cost: 1, range: 30, conds: [cond(C.HEARTENED, 1, 1)], next: true, immune: 600 }] }),
  "courageous-anthem": () => ({ left: "its bonus to saves against fear", powers: [{ type: "boon", cost: 1, size: 60, conds: [cond(C.HEARTENED, 1, 1), cond(C.STRONGER, 1, 1)] }] }),
  "rallying-anthem": () => ({ powers: [{ type: "boon", cost: 1, size: 60, conds: [cond(C.GUARDED, 1, 1)] }], left: "its bonus to saves and its resistance to physical damage" }),
  bless: () => ({ powers: [{ type: "boon", cost: 2, size: 15, conds: [cond(C.HEARTENED, 1, 10)] }], left: "that it goes with its caster and can grow: whoever is near as it is cast has it for the minute" }),
  heroism: r => ({ left: "its bonus to skills", powers: [{ type: "boon", cost: 2, range: 5, conds: [cond(C.HEARTENED, r >= 9 ? 3 : r >= 6 ? 2 : 1, 100), cond(C.STEADIER, r >= 9 ? 3 : r >= 6 ? 2 : 1, 100)] }] }),
  protection: r => ({ powers: [{ type: "boon", cost: 2, range: 5, conds: [cond(C.GUARDED, 1, 10), cond(C.STEADIER, 1, 10)] }], left: r >= 3 ? "that it can cover the friends around too" : "" }),
  grease: !process.env.SIM_LAYERS ? null : () => ({ left: "that the ground stays slick for the minute", powers: [{ type: "burst", size: 5, cost: 2, range: 30, save: "reflex", parts: [], res: [{ ...none(), prone: true }, { ...none(), prone: true }, none(), none()] }] }),   /* "Grease": four squares together, which is a 5-foot burst; whoever stands there saves or falls prone */
  "sure-strike": () => ({ sure: true }),
  command: r => ({ powers: [{ type: "one", cost: 2, range: 30, many: r >= 5 ? 10 : 1, save: "will", parts: [], res: [{ ...none(), conds: [cond(C.SLOWED, 3, 1, AT.OWN_END)], stop: true }, { ...none(), conds: [cond(C.SLOWED, 1, 1, AT.OWN_END)], stop: true }, none(), none()] }] })   /* the order it gives is "stand still" */
};
/** One spell: { verdict, why, powers, strike, ward, sure, rank, uses, pool }. */
export function readSpell(item, npc, card) {
  const sys = item.system, slug = slugOf(item.name), traits = sys.traits?.value ?? [], time = String(sys.time?.value ?? "").trim(), say = (verdict, why, more = {}) => ({ verdict, why, powers: [], ...more }), aside = why => say("aside", `can't come up here: ${why}`);
  if (UTILITY.has(slug)) return say("aside", "not a fight power"); if (/\b(?:minute|hour|day)s?\b/.test(time)) return aside(`it takes ${time} to cast`); if (NOTHING[slug]) return aside(NOTHING[slug]);
  const u = spellUses(item, npc), entry = (npc.items ?? []).find(i => i._id === sys.location?.value), dc = Number(entry?.system.spelldc?.dc) || 0, attack = Number(entry?.system.spelldc?.value) || 0, own = OWN[slug]?.(u.rank), name = item.name, stamp = p => ({ size: 0, range: null, dc, parts: [], res: null, wait: null, immune: 0, immuneTo: [], shared: false, foesOnly: false, spares: null, traits, name, html: "", spell: { slug, rank: u.rank, id: item._id ?? slug }, cap: 2 * u.rank, many: 1, ...p });
  if (own) return say(own.left ? "part" : "played", own.left ? `not played: ${own.left}` : "the spell as its text has it", { ...u, ward: own.ward, sure: own.sure, powers: (own.powers ?? []).map(stamp) });
  if (time === "reaction" || time === "free") return say("not", "no rule here casts it as a reaction or a free action"); if (!/^[123]$/.test(time)) return say("not", "its number of actions is the caster's choice"); if (sys.duration?.sustained) return say("not", "it is sustained");
  const parts = spellDamage(sys, u.rank); if (!parts) return say("not", "its damage can't be worked out"); const save = sys.defense?.save, area = sys.area, target = String(sys.target?.value ?? ""), range = /^(\d+) feet/.exec(sys.range?.value ?? "")?.[1], touch = /^touch/.test(sys.range?.value ?? "");
  if (traits.includes("attack") && !attack || save && !dc) return say("not", "no number for it in the data"); if (!save && !traits.includes("attack")) return say("not", "no rule here reads what it does");
  const r = readSpellPower({ name, slug, sys, rank: u.rank, parts, save, dc, area: area ? { type: area.type === "cylinder" ? "burst" : area.type, size: Number(area.value) } : null, range: range ? Number(range) : null, touch, target, attack: traits.includes("attack") }); if (!r.power) return say(r.verdict, r.why);
  if (slug === "tangle-vine") for (const x of r.power.res) for (const c of x.conds) c.esc = true; if (traits.includes("attack")) { if (!parts.some(p => !p.pers) && !r.power.res.slice(0, 2).some(x => x.conds.length || x.push || x.prone)) return say("not", "nothing it does is played"); const alt = slug === "telekinetic-projectile" ? [damageMask("piercing", []), damageMask("slashing", [])] : []; if (alt.length) for (const p of parts) Object.assign(p, { type: "bludgeoning", mask: damageMask("bludgeoning", []) }); return say(r.verdict, r.why, { ...u, close: slug === "ignition", strike: { alt, name, bonus: attack, traits, range: touch ? 0 : Number(range), parts: parts.filter(p => !p.pers), pers: parts.filter(p => p.pers), res: r.power.res, dc, spell: { slug, rank: u.rank, id: item._id ?? slug }, cost: Number(time) } }); }
  return say(r.verdict, r.why, { ...u, powers: [stamp({ ...r.power, cost: Number(time), traits })] });
}
