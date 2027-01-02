/* A creature's card: what the simulator knows of one PF2e stat block, read from the system's own data (packs/*.json, the raw compendium source, not a
   prepared Foundry actor). Every power on it gets a verdict:
     "played"  the simulator has a rule for it
     "part"    some of it is played, and `why` says what isn't
     "not"     nothing of it is played
   so a number out of the simulator always stands beside what was left out. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fromStatBlock } from "../../scripts/minds.mjs";   /* the module's own guess of Mind and Discipline: pure, takes { traits, int } */
import { FOLLOW_UPS, strikeIds } from "../../scripts/turn.mjs";
import { SIDE_OF, SIZES, damageMask, readIwr } from "./rules.mjs";
import { BUILDS } from "./heroes.data.mjs";
import { readSpell, spellSlug } from "./spells.mjs";
import { AT, C } from "./powers.mjs";
import { grant } from "./abilities.mjs";
import { shape } from "./shapes.mjs";
import { asideOf, readArea, readAura, readCharge, readConstrict, readDive, readTrample, readIll, readOne, readRider, readVersus } from "./powers.mjs";
import { reactiveLimit, extraReactions, limitStrikes } from "../../scripts/wording.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DATA = path.join(HERE, "data", "pf2e", "packs"), PACKS = ["pathfinder-monster-core", "pathfinder-npc-core"], SPELLS = path.join(DATA, "spells");
export const MIND_IDS = ["mindless", "animal", "simple", "cunning", "tactician"];

const slug = s => String(s ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const plain = html => String(html ?? "").replace(/@UUID\[[^\]]*?\.([\w' -]+)\](?:\{([^}]*)\})?/g, (_, a, b) => b ?? a).replace(/@Damage\[([^\]]*)\]/g, "$1").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const dice = f => { const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(f).replace(/\s/g, "")); if (m) return { n: +m[1], d: +m[2], flat: +(m[3] ?? 0) }; return /^\d+$/.test(String(f).trim()) ? { n: 0, d: 1, flat: +f } : null; };
/* traits that change a Strike in a fight and that tier 1 has no rule for; the rest (finesse, propulsive, brutal, magical ...) are in the bonus already or do nothing here */
const UNPLAYED_TRAIT = /^(razing|scatter|capacity|kickback|tethered|ranged-trip)(-|$)/;   /* played: README, "What a weapon's traits do". Jousting needs a mount, and nobody has one */

/* rule elements a Strike carries that this file has no reading of, by kind. (All of them: none is read.) */
const ruleKinds = item => [...new Set((item.system.rules ?? []).filter(r => !switchOf(r, item)).map(r => String(r?.key ?? "unnamed")))].sort();
/* the switches PF2e writes on a Strike for a trait it has: "two-handed" (bigger dice) and "versatile" (another type). They say no more than the trait, which is played */
function switchOf(r, item) {
  const t = item.system.traits?.value ?? [], asks = JSON.stringify(r?.predicate ?? []), two = t.some(x => x.startsWith("two-hand-d")), many = t.some(x => x.startsWith("versatile-")), only = (o, ...keys) => Object.keys(o ?? {}).every(k => keys.includes(k));
  if (r?.key === "RollOption" && !r.suboptions) return two && /two-hand/.test(r.option) || many && /^versatile-/.test(r.option);
  if (r?.key === "DamageDice") return two && /two-hand/.test(asks) && r.override?.dieSize && only(r.override, "dieSize") && !r.diceNumber;
  if (r?.key === "DamageAlteration") return two && /two-hand/.test(asks) && r.property === "dice-faces" || many && /^\["versatile-[\w-]+"\]$/.test(asks) && r.property === "damage-type";
  return false;
}

/* ---- What PF2e adds to a Strike when it prepares the creature ----
   Since 8.x a stat block's Strike holds only its own dice. What a rune, a material or an ability adds is worked out from the weapon it is linked to and from the rule elements of the creature's
   abilities ("MeleePF2e.syncWeaponFeatures", "WeaponDamagePF2e.calculate", "AdjustStrike"). Only what holds for certain, always, is added here; what doesn't is named in the Strike's `why`. */
const energy = (type, n = 6) => ({ dice: [{ damage: `1d${n}`, damageType: type }], left: "critical effect" });
/** What a property rune does on a hit, from the system's own table (item/physical/runes.ts), by its slug without capitals or hyphens. left: what isn't played of it. A rune not listed isn't played at all. */
const RUNES = { flaming: energy("fire"), frost: energy("cold"), shock: energy("electricity"), corrosive: energy("acid"), thundering: energy("sonic"), decaying: energy("void", 4),
  holy: { ...energy("spirit", 4), trait: "holy", left: "extra against the unholy" }, unholy: { ...energy("spirit", 4), trait: "unholy", left: "extra against the holy" }, wounding: { dice: [{ damage: "1d6", damageType: "bleed", category: "persistent" }] },
  returning: {}, ghosttouch: {} };   /* returning: read with the count of throws. Ghost touch: matters only against the incorporeal, and no hero is */
for (const k of ["flaming", "frost", "shock", "corrosive", "thundering"]) RUNES[`greater${k}`] = { ...RUNES[k], left: "critical effect, and that it ignores resistance" };
const runeKey = x => slug(x).replace(/-/g, "");
/* a list of runes; one stat block has an object in its place, with an empty name in it */
const propertyRunes = weapon => Object.values(weapon?.system?.runes?.property ?? {}).filter(x => typeof x === "string" && x);

/** Does a rule element's predicate hold? true, false, or null when this file can't tell. here: { on: options that hold, known: the starts of options it can tell are not there } */
function holds(p, here) {
  if (p == null) return true;
  if (Array.isArray(p)) { const all = p.map(x => holds(x, here)); return all.includes(false) ? false : all.includes(null) ? null : true; }
  if (typeof p === "string") return here.on.has(p) ? true : here.known.some(k => p.startsWith(k)) ? false : null;
  if (p.and) return holds(p.and, here); if (p.not !== undefined) { const v = holds(p.not, here); return v === null ? null : !v; }
  if (p.or || p.nor) { const any = (p.or ?? p.nor).map(x => holds(x, here)), v = any.includes(true) ? true : any.includes(null) ? null : false; return p.or || v === null ? v : !v; }
  return null;
}
/** The shape or type a creature is in as its stat block stands: PF2e's choices that are always on ("change-shape:hybrid"). A switch that can be off isn't known. */
function standing(rules) {
  const here = { on: new Set(), known: [] };
  for (const { r } of rules) if (r.key === "RollOption" && r.alwaysActive && typeof r.option === "string" && !r.predicate?.length && r.suboptions?.length) { const pick = r.suboptions.some(x => x.value === r.selection) ? r.selection : r.suboptions[0].value; here.on.add(r.option).add(`${r.option}:${pick}`); here.known.push(`${r.option}:`); }
  return here;
}
const REACH_OF = { tiny: "reach-0", huge: "reach-10", grg: "reach-15" };
/** A Strike written as a rule element of an ability (the jaws of a creature that changes shape), as the Strike item PF2e makes of it, or null when its numbers aren't plain. */
function strikeOfRule(r, size) {
  const b = r.damage?.base, traits = [r.traits ?? []].flat().map(t => t === "reach" ? "reach-10" : t); if (typeof r.attackModifier !== "number" || !b || !/^d\d+$/.test(b.die) || !Number.isInteger(b.dice) || typeof (b.modifier ?? 0) !== "number") return null;
  const range = r.range?.increment || r.range?.max ? r.range : null, called = String(r.slug ?? "").split("-").filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(" ") || String(r.label ?? "").replace(/\.Label$/, "").split(".").pop();
  if (!range && REACH_OF[size] && !traits.some(t => /^reach/.test(t))) traits.push(REACH_OF[size]);
  return { type: "melee", name: called, system: { slug: r.slug ?? null, bonus: { value: r.attackModifier }, damageRolls: { base: { damage: `${b.dice}${b.die}${b.modifier ? (b.modifier > 0 ? "+" : "") + b.modifier : ""}`, damageType: b.damageType, category: null } }, traits: { value: traits }, range, attackEffects: { value: [] }, rules: [] } };
}
/** Every Strike of a stat block as PF2e prepares it: { item (a changed copy), weapon, made (what it is made of or carries, for weaknesses and resistances), why (what isn't played of what was added), runes }.
    helped: the abilities whose dice, runes or shapes went into them. */
function strikesOf(npc) {
  const items = npc.items ?? [], rules = items.flatMap(i => (i.system.rules ?? []).filter(Boolean).map(r => ({ r, i }))), here = standing(rules), helped = new Set(), out = [];
  const own = items.filter(i => i.type === "melee"), given = rules.filter(({ r, i }) => r.key === "Strike" && i.type === "action" && holds(r.predicate ?? [], here) === true).map(({ r, i }) => { const item = strikeOfRule(r, npc.system.traits?.size?.value); if (item) helped.add(i); return item; }).filter(Boolean);
  for (const src of [...own, ...given]) {
    const linked = src.flags?.pf2e?.linkedWeapon, weapon = linked ? items.find(w => w._id === linked) ?? null : null, sync = weapon?.type === "weapon" && src.flags.pf2e.syncWeaponFeatures !== false, name = src.system.slug || slug(src.name), rolls = Object.values(src.system.damageRolls ?? {}), why = [], made = [], read = new Set();
    let traits = [...(src.system.traits?.value ?? [])]; const ranged = !!(src.system.range || traits.some(t => /^(thrown|range|range-increment)-\d+$/.test(t))), base = weapon?.system.baseItem, unarmed = traits.includes("unarmed"), kind = unarmed ? "unarmed" : weapon?.system.category;
    const at = () => ({ on: new Set([...here.on, `item:slug:${name}`, `item:id:${src._id}`, ranged ? "item:ranged" : "item:melee", base && `item:base:${base}`, kind && `item:category:${kind}`, rolls[0] && `item:damage:type:${rolls[0].damageType}`, ...traits.map(t => `item:trait:${t}`)].filter(Boolean)), known: [...here.known, "item:slug:", "item:id:", "item:base:", "item:category:", "item:damage:type:", "item:trait:", "item:ranged", "item:melee"] });
    const own_ = (x, i) => JSON.parse(JSON.stringify(x ?? []).replaceAll("{item|_id}", i._id ?? "").replaceAll("{item|id}", i._id ?? "")), said = i => i === src || i.type !== "action" ? "" : ` (${i.name})`;
    for (const { r, i } of rules) if (r.key === "ItemAlteration" && r.itemType === "melee" && r.property === "traits" && typeof r.value === "string" && !r.value.includes("{") && holds(own_(r.predicate, i), at()) === true) { if (r.mode === "add" && !traits.includes(r.value)) { if (/^reach/.test(r.value)) traits = traits.filter(t => !/^reach/.test(t)); traits.push(r.value === "reach" ? "reach-10" : r.value); } else if (["remove", "subtract"].includes(r.mode)) traits = traits.filter(t => t !== r.value); }
    const runes = new Set(sync ? propertyRunes(weapon).map(runeKey) : []), stuff = sync ? weapon.system.material?.type : null; if (stuff) made.push(stuff);
    for (const { r, i } of rules) if (r.key === "AdjustStrike" && ["property-runes", "materials"].includes(r.property) && typeof r.value === "string" && holds(r.predicate ?? [], here) === true && (i.type !== "melee" || holds(own_(r.definition, i), at()) !== null)) { if (holds(own_(r.definition, i), at()) === true) { helped.add(i); if (r.property === "materials") made.push(r.value); else if (r.mode === "add") runes.add(runeKey(r.value)); else runes.delete(runeKey(r.value)); } if (i === src) read.add(r); }
    const more = []; for (const k of runes) { const u = RUNES[k]; if (!u) { why.push(`the ${k} rune`); continue; } more.push(...(u.dice ?? [])); if (u.trait) made.push(u.trait); if (u.left) why.push(`the ${k} rune's ${u.left}`); }
    /* extra dice that an ability always gives this Strike ("DamageDice" with nothing asked). On the Strike's own rules nothing changes: they are named, not read */
    const mine = [`${name}-damage`, "strike-damage", src._id && `${src._id}-damage`, ranged ? "ranged-strike-damage" : "melee-strike-damage", base && `${base}-damage`];
    for (const { r, i } of rules) if (r.key === "DamageDice" && i.type === "action" && [r.selector].flat().some(x => mine.includes(x)) && holds(r.predicate ?? [], here) === true) {
      if (r.critical || r.override || r.category === "precision" || r.category === "splash" || !/^d\d+$/.test(r.dieSize) || !Number.isInteger(r.diceNumber) || !/^[a-z]+$/.test(r.damageType ?? "")) why.push(`extra dice${r.critical ? " on a critical hit" : ""}${said(i)}`); else { more.push({ damage: `${r.diceNumber}${r.dieSize}`, damageType: r.damageType, category: r.category ?? null }); helped.add(i); } }
    /* a follow-up that stands only in a note on the damage roll: how a Strike made by a rule element lists its Grab */
    const effects = [...(src.system.attackEffects?.value ?? [])]; if (given.includes(src)) for (const { r, i } of rules) if (r.key === "Note" && [r.selector].flat().includes(`${name}-damage`) && holds(r.predicate ?? [], here) === true) { const e = /Abilities\.Glossary\.((?:Improved)?(?:Grab|Knockdown|Push))\]/.exec(String(r.text))?.[1]; effects.push(slug(e ? e.replace(/^Improved/, "improved ") : i.name)); }
    out.push({ item: { ...src, system: { ...src.system, traits: { ...src.system.traits, value: traits }, attackEffects: { value: [...new Set(effects)] }, damageRolls: Object.fromEntries([...rolls, ...more].map((d, k) => [k, d])), rules: (src.system.rules ?? []).filter(r => !read.has(r)) } }, weapon, made, why, runes, given: given.includes(src) });
  }
  return { strikes: out, helped };
}
/** THE GRENADE (SIM_LAYERS=1, 2026-12-31). A Strike whose dice, splash and lasting damage stand in the item's own rule elements, not in its damage roll (Ratfolk Grenadier: the roll says 1d6, the rules make it 2d6, 2 splash and 2 persistent; the Hryngar Bombardier the same way): they are read into the roll. Of a choice of types the one selected is taken for the whole fight. NOT PLAYED: that he carries two of each kind and could choose */
const OWN_DAMAGE = /^\{item\|_?id\}-damage$/;
function ownDice(item) {
  if (!process.env.SIM_LAYERS) return item; const rules = item.system.rules ?? [], mine = rules.filter(r => !r.predicate && [r.selector].flat().every(x => OWN_DAMAGE.test(x ?? ""))), dice = mine.filter(r => r.key === "DamageDice" && r.override?.diceNumber && r.override?.dieSize), flat = mine.filter(r => r.key === "FlatModifier" && ["splash", "persistent"].includes(r.damageCategory) && Number(r.value) > 0), rolls = Object.values(item.system.damageRolls ?? {});
  if (dice.length !== 1 || !flat.length || rolls.length !== 1) return item; const pick = rules.find(r => r.key === "RollOption" && r.suboptions), type = pick?.selection ?? rolls[0].damageType, o = dice[0].override, read = new Set([...dice, ...flat, ...(pick ? [pick] : [])]);
  return { ...item, system: { ...item.system, damageRolls: Object.fromEntries([{ ...rolls[0], damage: `${o.diceNumber}${o.dieSize}`, damageType: type }, ...flat.map(r => ({ damage: String(r.value), damageType: type, category: r.damageCategory }))].map((d, n) => [n, d])), rules: rules.filter(r => !read.has(r)) } };
}
/** "Carries 6 alchemical grenades": how many of what a Strike throws a stat block says there are, where that is told in words only. -1: it doesn't say */
const carried = (name, items) => { if (!process.env.SIM_LAYERS) return -1; const word = slug(name).split("-").at(-1); for (const i of items) { const m = new RegExp(`carries (\\d+) (?:[a-z]+ )*${word}s\\b`, "i").exec(String(i.system.description?.value ?? "").replace(/<[^>]*>/g, "")); if (m) return +m[1]; } return -1; };
/** One Strike item as the simulator's Strikes. weapon: the item it is made from, if the stat block carries it. A weapon that can be swung and thrown is two items on a stat block; the one with "thrown-20" is the throw and only that, as in PF2e's own reading. */
function readStrike(item, { weapon = null, made = [], why: owed = [], runes = new Set(), twoHands = false } = {}) {
  item = ownDice(item);
  const t = item.system.traits?.value ?? [], num = re => { const m = t.map(x => re.exec(x)).find(Boolean); return m ? m.slice(1).map(Number) : null; }, why = [...owed], stuff = [...t, ...made];
  const given = item.system.range ?? {}, shoots = item.system.weaponType?.value === "ranged";   /* PF2e writes a range in `range`; before 8.0 as traits, with weaponType to say which kind of attack it is (hero stand-ins and older records still do) */
  const inc = num(/^range-increment-(\d+)$/)?.[0] ?? (Number(given.increment) || null), far = num(/^range-(\d+)$/)?.[0] ?? (Number(given.max) || null), thrown = num(/^thrown-(\d+)$/)?.[0], reach = t.includes("reach-0") ? 0 : num(/^reach-(\d+)$/)?.[0] ?? (t.includes("reach") ? 10 : 5);   /* a stat block prints any reach but 5 feet, whatever the creature's size */
  const deadly = t.map(x => /^deadly-(\d*)d(\d+)$/.exec(x)).find(Boolean), fatal = num(/^fatal-d(\d+)$/)?.[0] ?? 0, reload = num(/^reload-(\d+)$/)?.[0] ?? 0, parts = [], pers = [], splash = [];
  for (const r of Object.values(item.system.damageRolls ?? {})) { const d = dice(r.damage);
    if (!d) why.push(`damage "${r.damage}" not read`); else if (r.category === "splash") splash.push({ ...d, mask: damageMask(r.damageType, stuff), type: r.damageType }); else if (r.category === "persistent" || r.damageType === "bleed") pers.push({ ...d, mask: damageMask(r.damageType, stuff), type: r.damageType, pers: true }); else parts.push({ ...d, mask: damageMask(r.damageType, stuff), type: r.damageType }); }
  const effects = item.system.attackEffects?.value ?? []; for (const e of effects) if (!/^(improved-)?(knockdown|grab|push)$/.test(e)) why.push(`its ${e}`);
  for (const x of t) if (UNPLAYED_TRAIT.test(x)) why.push(`the ${x} trait`);
  for (const k of ruleKinds(item)) why.push(`rule element ${k}`);
  /* "Two-Hand": it holds the weapon in both hands the whole fight, when it carries no shield (README, to confirm) */
  const both = num(/^two-hand-d(\d+)$/)?.[0]; if (both && twoHands && !thrown && parts[0]?.n) parts[0].d = Math.max(parts[0].d, both);
  const LETTER = { b: "bludgeoning", p: "piercing", s: "slashing" }, alt = t.map(x => /^versatile-(\w+)$/.exec(x)?.[1]).filter(Boolean).map(x => damageMask(LETTER[x] ?? x, stuff)); if (t.includes("splash") && !splash.length) why.push("the splash trait");
  /* "Thrown": each throw is one weapon gone. How many it has is on the weapon the Strike is made from; one with a returning rune comes back */
  const link = thrown && weapon ? item.flags.pf2e.linkedWeapon : item.flags?.pf2e?.linkedWeapon ?? null, returning = runes.has("returning"), many = thrown && weapon && !returning ? Number(weapon.system.quantity) : NaN;
  if (thrown && !returning && !(many >= 0)) why.push("thrown without limit");
  const base = { name: item.name, slug: slug(item.name), bonus: Number(item.system.bonus?.value) || 0, traits: t, agile: t.includes("agile"), gentle: t.includes("nonlethal"), parts, deadlyN: deadly ? Number(deadly[1] || 1) : 0, deadlyD: deadly ? +deadly[2] : 0, fatal, reload, effects, cost: 1, pers, attr: shoots || inc || far ? "dex" : "str", why, link, returning, stock: many >= 0 ? Math.min(many, 100) : -1, pool: -1, thrown: false, kept: false,
    armed: !!link, splash, alt, sweep: t.includes("sweep"), forceful: t.includes("forceful"), backswing: t.includes("backswing"), stab: t.includes("backstabber") ? 1 : 0, concussive: t.includes("concussive"), volley: num(/^volley-(\d+)$/)?.[0] ?? 0,
    knock: 0, grab: 0, push: 0, avg: parts.reduce((s, p) => s + p.n * (p.d + 1) / 2 + p.flat, 0) };
  const kin = e => effects.includes(`improved-${e}`) ? 2 : effects.includes(e) ? 1 : 0; Object.assign(base, { knock: kin("knockdown"), grab: kin("grab"), push: kin("push") });   /* 1: costs an action, 2: improved, free */
  const out = [], shot = (range, most, more = {}) => out.push({ ...base, ranged: true, reach: 0, inc: range, max: most, knock: 0, grab: 0, push: 0, attr: "dex", ...more });
  if (!parts.length && pers.length) why.push("only persistent damage");
  if (!parts.length) return { out, why: why.length ? why : ["no damage of its own"] };
  if (inc) shot(inc, inc * 6); else if (far) shot(0, far);
  else if (shoots && !thrown) return { out, why: ["a ranged attack with no range in the data"] };
  else if (thrown) shot(thrown, thrown * 6, { thrown: true });
  else out.push({ ...base, ranged: false, reach, inc: 0, max: 0 });
  return { out, why };
}

/** Is this a "key" power: does its text deal damage, ask a save, give a condition or move a creature? The glossary's own texts are only named in the data, so the ones that do are listed. */
const KEY_WORDS = /ReactiveStrike|AttackOfOpportunity|Grab|Knockdown|Push|Pull|Constrict|FrightfulPresence|SwallowWhole|Trample|Buck|Stench|ThrowRock|Rend|AquaticAmbush|Engulf|LightBlindness/;
const isKey = item => { const t = String(item.system.description?.value ?? ""); return /@Damage\[|@Check\[(?:type:)?(?:reflex|fortitude|will)|conditionitems\.Item|\d+d\d+[^.]{0,40}damage|\b(?:pushed|pulled|knocked)\b/i.test(t) || [...t.matchAll(/Glossary\.(\w+)\]/g)].some(m => KEY_WORDS.test(m[1])) || /^(improved |greater )?(grab|knockdown|push|constrict)|^reactive strike/i.test(item.name); };

/** The verdict on one action, reaction or passive: read from its name and its text, never guessed: what no rule here reads is "not". */
function readPower(item, card) {
  const name = item.name, kind = item.system.actionType?.value ?? "passive", s = slug(name), text = plain(item.system.description?.value), p = { name, kind, cost: Number(item.system.actions?.value) || (kind === "free" ? 0 : null), verdict: "not", why: "" };
  const aside = asideOf(item); if (aside) { p.verdict = "aside"; p.why = `can't come up here: ${aside}`; return p; }
  const yes = why => { p.verdict = "played"; p.why = why; return p; }, no = why => { p.why = why; return p; };
  if (/^(improved-)?knockdown$/.test(s)) return yes("a Trip after a Strike that hits and lists it");   /* cardOf takes it back when no Strike lists it */
  if (/^(improved-)?grab$/.test(s)) return yes("a Grapple after a Strike that hits and lists it, and keeping the hold");
  let m; if ((m = /^(improved-)?push(?:-(\d+)-feet)?$/.exec(s))) { card.pushFeet = Number(m[2] ?? 5); return yes("a Shove after a Strike that hits and lists it"); }
  if (FOLLOW_UPS[s]) return no("this follow-up isn't played");
  if (s === "constrict") { const r = readConstrict(item); if (r) { card.constrict = r; const extra = text.replace(/@Localize\[[^\]]*\]/g, " ").split(/(?<=\])/).pop().replace(/[.\s]+/g, " ").trim(); if (/[a-z]{3}/i.test(extra)) { p.verdict = "part"; p.why = `not played: "${extra.slice(0, 140)}"`; return p; } return yes("damage to all it holds, basic Fortitude"); } }
  if (s.startsWith("greater-constrict")) { const r = readConstrict(item); if (r) { card.constrict = r; p.verdict = "part"; p.why = "not played: falling unconscious"; return p; } }
  /* "Reactive Strike": the module's reading of what limits it. Which Strikes it may use is settled in cardOf, once all are read */
  if (kind === "reaction" && /^(?:reactive-strike|attack-of-opportunity)/.test(s)) { const html = item.system.description?.value ?? "", l = reactiveLimit(name, html), more = extraReactions(html), bits = [l.concentrate && "a concentrate action as its trigger", l.unsure && `"${l.unsure}"`, l.says && `"${l.says}"`, more && "its extra reactions", !l.only && /\(/.test(name) && !l.concentrate && !more && "what its name adds"].filter(Boolean);
    card.reactiveOnly = l.only ?? []; if (l.unsure) return no(`it depends on more: ${l.unsure}`); if (bits.length) { p.verdict = "part"; p.why = `not played: ${bits.join(", ")}`; return p; } return yes("a melee Strike at a foe that moves, manipulates or shoots in its reach"); }
  if (s === "shield-block" && kind === "reaction") { card.block = true; if (/adjacent ally/i.test(text)) { p.verdict = "part"; p.why = "not played: blocking for an ally"; return p; } return yes("the raised shield takes its Hardness off a physical blow"); }
  if (s === "trample") { const q = readTrample(item); if (q) { card.trample = q; if (q.odd) { p.verdict = "part"; p.why = "not played: what its text adds"; return p; } return yes("a run in a straight line over foes, its Strike's damage, basic Reflex"); } }
  if (kind === "action") { const q = readDive(name, text, p.cost); if (q) (card.dives ??= []).push(q); }
  if (kind === "action") { const q = readCharge(item); if (q) { card.charges.push(q.charge); p.verdict = q.verdict; p.why = q.why; q.charge.p = p; return p; } }
  if (s === "raise-a-shield") return yes("+2 AC, or what its shield gives, to its next turn");
  if (/^bravery$/.test(s) && /success on a Will save against a fear effect/i.test(text) && /reduce (?:its|the) value by 1/i.test(text)) { card.brave = true; return yes("frightened is 1 less, and a success against fear counts as critical"); }
  const took = r => { p.verdict = r.verdict; p.why = r.why; return p; };
  if (kind === "action" || kind === "free") { const v = kind === "action" ? readVersus(item) : null; if (v) { card.prey = true; card.versus.push(...v.more); card.offTo.push(...v.off); return took(v); } const r = readArea(item, card.name) ?? readOne(item, card.name); if (r) { if (r.power) card.areas.push(r.power); return took(r); } }
  /* what comes with a Strike, an affliction, an aura: tied to its Strikes in cardOf, once all are read */
  if (kind === "passive" || kind === "action") { const ill = readIll(item); if (ill) { if (ill.ill) card.tied.push({ p, item, ill: ill.ill }); return took(ill); } }
  if (kind === "passive" && !/sneak-attack|^pack-attack/.test(s)) { const v = readVersus(item); if (v) { card.versus.push(...v.more); card.offTo.push(...v.off); return took(v); } }
  if (kind === "passive") { const a = readAura(item, card.name); if (a) { if (a.power) card.auras.push(a.power); return took(a); } }
  if (kind === "passive" || kind === "action" && !item.system.actions?.value) { const r = readRider(item, card.name); if (r) { if (r.power) card.tied.push({ p, item, power: r.power }); return took(r); } }
  /* "Sneak Attack": precision damage (one stat block leaves the word out) to an off-guard target, by any of its Strikes. Extra dice for a Feint, or a condition with it, are not read */
  if (/^(debilitating-)?sneak-attack$/.test(s) && (m = /(\d+)d(\d+) (?:(?:extra|additional) )?(?:precision )?damage to (?:(?:creatures|targets) (?:who|that) are )?off-?guard/i.exec(text))) { card.sneak = [+m[1], +m[2]]; yes("extra dice against an off-guard target");
    const more = [/increases to|due to/i.test(text) && "its extra dice after a Feint", s !== "sneak-attack" && "the condition it gives"].filter(Boolean); if (more.length) { p.verdict = "part"; p.why = `not played: ${more.join(", ")}`; } return p; }
  if (s === "pack-attack" && (m = /(\d+)d(\d+)(?: extra)? damage to (?:any )?creatures? (?:that's )?within (?:the )?reach of at least two/i.exec(text))) { card.pack = [+m[1], +m[2]]; return yes("extra dice when two allies reach the target"); }
  if (s === "slow" && /permanently slowed 1/i.test(text)) { card.actions = 2; return yes("two actions a turn"); }
  if (s === "all-around-vision") { card.flankable = false; return yes("can't be flanked"); }
  if (kind === "passive" && (m = /^\+(\d) status to all saves vs\.? magic$/i.exec(name.trim()))) { card.vsMagic = Math.max(card.vsMagic, +m[1]); return yes("a bonus to saves against the heroes' spells"); }
  if (kind === "reaction") return no("no rule here reads this reaction");
  /* "Construct Armor": Hardness until it breaks, and the AC it has then */
  if (kind === "passive" && /^construct-armor/.test(s) && /Hardness reduces any damage it takes by an amount equal to the Hardness/i.test(text) && /less than half its Hit Points, or immediately upon being damaged by a critical hit/i.test(text)) { const h = /Hardness (\d+)/i.exec(name), ac = /its Armor Class (?:is reduced )?to (\d+)/i.exec(text); if (h && ac) { card.crust = { hardness: +h[1], ac: +ac[1] }; return yes("its Hardness comes off all damage until the armor breaks, and its AC is lower then"); } }
  if (kind === "passive" && (m = /^(\d+) feet\b.*can't reduce (?:its|their) (?:\S+ )?frightened (?:\S+ )?condition below (\d) as long as (?:it is|they are) in the aura/i.exec(text))) { card.dread = { size: +m[1], v: +m[2] }; p.verdict = "part"; p.why = "not played: the save it asks for"; return p; }
  if (kind === "passive") return no(/^(telepathy|greater darkvision|low-light|.*sense|.*scent|.*vision|keen eyes)/i.test(name) ? "senses and speech don't matter in tier 1's lit, open fights" : /to all saves/i.test(name) ? "a bonus to saves against magic or some effects only: the areas played don't say which they are" : "no rule here reads it");
  return no("no rule here reads it");
}

/** The immunities a trait brings with it. PF2e's data doesn't list them on the stat block: the system adds them when it prepares the creature ("Mindless", "Construct"). A rule element of its own may take one away for good (a construct with a soul: spirit); one that does so only at times isn't read. */
const FROM_TRAIT = { mindless: ["mental"], construct: ["bleed", "death-effects", "disease", "doomed", "drained", "fatigued", "healing", "nonlethal-attacks", "paralyzed", "poison", "sickened", "spirit", "unconscious", "vitality", "void"] };
function immunitiesOf(npc) {
  const own = withRules(npc, npc.system.attributes.immunities ?? [], "Immunity"), gone = new Set((npc.items ?? []).flatMap(i => i.system.rules ?? []).filter(r => r?.key === "Immunity" && r.mode === "remove" && !r.predicate?.length).map(r => r.type)), had = new Set(own.map(e => e.type));
  return [...own, ...(npc.system.traits?.value ?? []).flatMap(t => FROM_TRAIT[t] ?? []).filter(t => !had.has(t) && !gone.has(t)).map(type => ({ type }))];
}
/** What a creature resists by a rule element with nothing asked, as PF2e adds it: kind is "Immunity", "Weakness" or "Resistance". One with a wording of its own ("custom") or a number still to be worked out isn't read. */
const iwrRules = (npc, kind) => (npc.items ?? []).filter(i => i.type === "action").flatMap(i => i.system.rules ?? []).filter(r => r?.key === kind && (r.mode ?? "add") === "add" && !r.predicate?.length && !r.definition && typeof r.type === "string" && r.type !== "custom" && !r.type.includes("{") && (kind === "Immunity" || typeof r.value === "number")).map(r => ({ type: r.type, value: r.value, exceptions: r.exceptions ?? [], doubleVs: r.doubleVs ?? [] }));
const withRules = (npc, own, kind) => [...own, ...iwrRules(npc, kind).filter(e => !own.some(o => o.type === e.type))];
/** Ties what comes with a Strike to its Strikes: those that list it, else those its text names. What is read of it is no longer missing from the Strike. */
function tie(card) {
  for (const q of card.charges) { const k = card.strikes.map((s, k) => !s.ranged && (!q.with || q.with === "melee" || q.with.includes(s.name.toLowerCase().replace(/s$/, ""))) ? k : -1).filter(k => k >= 0); q.only = k; if (!k.length) { q.p.verdict = "not"; q.p.why = "none of its Strikes is named in it"; } delete q.p; } card.charges = card.charges.filter(q => q.only.length);
  if (card.trample && !card.trample.parts) { const s = card.strikes.find(s => !s.ranged && card.trample.with.includes(s.name.toLowerCase().replace(/s$/, ""))); card.trample.parts = s?.parts ?? null; if (!s) { card.trample = null; const p = card.powers.find(x => x.name === "Trample"); p.verdict = "not"; p.why = "none of its Strikes is named in it"; } }
  for (const a of card.areas) if (a.exposes) { const x = card.tied.find(q => q.ill && a.exposes.toLowerCase().includes(q.item.name.toLowerCase())); if (x) { a.ill = x.ill; x.done = true; } else { const p = card.powers.find(p => p.name === a.name); p.verdict = "part"; p.why = `not played: its ${a.exposes}`; } }
  for (const { p, item, ill, power, done } of card.tied) { if (done) continue;
    const key = slug(item.name), text = plain(item.system.description?.value).toLowerCase(), named = s => { const n = s.name.toLowerCase().replace(/ \(.*$/, "").replace(/s$/, ""); return new RegExp(`\\b${n.replace(/[^a-z ]/g, ".")}(?:s|es)?\\b`).test(text); };
    let mine = card.strikes.filter(s => s.effects.includes(key)); if (!mine.length && power) { mine = card.strikes.filter(named); if (!mine.length) mine = /\bunarmed (?:attack|strike)/.test(text) ? card.strikes.filter(s => !s.link) : /\bmelee (?:attack|strike)/.test(text) ? card.strikes.filter(s => !s.ranged) : /\b(?:strikes?|attacks?)\b/.test(text) && !/\b(?:first|next|last|previous) \w* ?(?:strike|attack)/.test(text) ? [...card.strikes] : []; }
    if (!mine.length) { if (p.verdict !== "not") { p.verdict = "not"; p.why = ill ? "nothing here says how anyone is exposed to it" : "none of its Strikes is named in it"; } continue; }
    for (const s of mine) { (s.riders ??= []).push(ill ? { name: item.name, when: "hit", ill } : power); const at = s.why.indexOf(`its ${key}`); if (at >= 0) { s.why.splice(at, 1); if (p.verdict !== "played") s.why.push(`all of its ${key}`); } }
  }
  delete card.tied; for (const v of card.versus) { const t = v.with.toLowerCase(), k = card.strikes.map((s, k) => t && t.includes(s.name.toLowerCase().replace(/s$/, "")) ? k : -1).filter(k => k >= 0); v.only = k.length ? k : null; }
  /* "hit with a jaws Strike on its last action": which Strikes that means; any, when none of its own is named */
  for (const a of card.areas) if (a.needs === "hit") { const t = a.with.toLowerCase(), k = card.strikes.map((s, k) => t.includes(s.name.toLowerCase().replace(/s$/, "")) ? k : -1).filter(k => k >= 0); a.only = k.length ? k : null; }
}
/** Its spells as what it can do: areas and one-target powers, spell attacks as Strikes, a shield, a sure strike. Those that draw on one store of slots share a count (card.pools). */
function learn(card) {
  const pools = new Map(), pool = r => { if (r.uses === Infinity) return null; if (!pools.has(r.pool)) { pools.set(r.pool, card.pools.length); card.pools.push(r.uses); card.stores?.push(r.store); } return pools.get(r.pool); };
  for (const r of card.magic) { const own = pool(r); for (const p of r.powers) card.areas.push({ ...p, pool: own }); if (r.ward) { card.ward = r.ward; } if (r.sure) card.sure = { pool: own };
    for (const s of [r.strike, r.close && { ...r.strike, range: 0, parts: r.strike.parts.map(p => ({ ...p, d: 6 })), res: r.strike.res.map(x => ({ ...x, pers: x.pers.map(p => ({ ...p, d: 6 })) })) }]) if (s) { const t = s.traits, touch = !s.range, more = s.res.slice(0, 2).map(x => ({ ...x, mult: 0 })), does = x => x.conds.length || x.prone || x.push || x.pers.length;
      card.strikes.push({ name: s.name, slug: slug(s.name), bonus: s.bonus, traits: t, agile: false, gentle: t.includes("nonlethal"), parts: s.parts, deadlyN: 0, deadlyD: 0, fatal: 0, reload: 0, effects: [], cost: s.cost, pers: s.pers, attr: "cast", why: [], link: null, returning: false, stock: -1, pool: -1, thrown: false, kept: false, armed: false, splash: [], sweep: false, forceful: false, backswing: false, stab: 0, concussive: false, volley: 0, knock: 0, grab: 0, push: 0,
        alt: s.alt, avg: s.parts.reduce((v, p) => v + p.n * (p.d + 1) / 2 + p.flat, 0), ranged: !touch, reach: touch ? 5 : 0, inc: 0, max: s.range, spell: s.spell, cast: own, ...(more.some(does) ? { riders: [{ name: s.name, when: does(more[1]) ? "hit" : "crit", save: null, parts: [], res: [more[0], more[1], more[1], more[1]], dc: s.dc, traits: t, immune: 0, immuneTo: [] }] } : {}) }); } }
  delete card.magic;
}
/** What a creature's own name and text say of how far it goes (brain.table.mjs: MORALE): { bound, fanatic }, each the words it was read from, or null. bound: "created ... to serve | guard | protect", "serve as ... for their creators | masters", a "servitor pawn". fanatic: a zealot, fanatic, cultist or cult leader by name; "is | are single-minded", "driven by only one thing", "stop at nothing", "to the death".
    That a village's guard guards, or a dryad her tree, is no bond: only words of a maker or master count. */
export function creedOf(npc) {
  const text = plain(npc.system.details?.publicNotes), m = re => re.exec(text)?.[0].slice(0, 120) ?? null;
  return { bound: m(/\bcreated\b[^.;]*\bto (?:serve|guard|protect)\b|\bserves? as [^.;]* for (?:its|their) (?:creators?|masters?)\b|\bservitor pawns?\b/i), fanatic: (npc.system.traits?.value ?? []).includes("animal") /* an animal's obstinacy is no creed: the triceratops too gives up when "hopelessly outmatched" */ ? null : /\b(?:zealot|fanatic|cultist|cult leader)\b/i.exec(npc.name)?.[0] ?? m(/\b(?:is|are) single-minded\b|\bdriven by only one thing\b|\bstops? at nothing\b|\bfights? to the death\b/i) };
}
/** A PF2e npc as a card. */
export function cardOf(npc, source = null) {
  const s = npc.system, traits = s.traits?.value ?? [], size = s.traits?.size?.value ?? "med", int = s.abilities?.int?.mod ?? null, guess = fromStatBlock({ traits, int }), sk = s.skills ?? {}, immunities = immunitiesOf(npc);
  const card = { name: npc.name, source, level: Number(s.details.level.value), ac: Number(s.attributes.ac.value), saves: { fortitude: s.saves.fortitude.value, reflex: s.saves.reflex.value, will: s.saves.will.value }, hp: Number(s.attributes.hp.max),
    speed: Number(s.attributes.speed?.value) || 0, otherSpeeds: (s.attributes.speed?.otherSpeeds ?? []).map(x => `${x.type} ${x.value}`), size, side: SIDE_OF[size] ?? 1, rank: Math.max(0, SIZES.indexOf(size)), perception: Number(s.perception?.mod) || 0, traits,
    mind: guess.mind.pick, discipline: guess.discipline.pick, iwr: readIwr({ immunities, weaknesses: withRules(npc, s.attributes.weaknesses ?? [], "Weakness"), resistances: withRules(npc, s.attributes.resistances ?? [], "Resistance") }), athletics: Number(sk.athletics?.base ?? s.abilities?.str?.mod) || 0,
    intimidation: sk.intimidation ? Number(sk.intimidation.base) : null, acrobatics: Number(sk.acrobatics?.base ?? s.abilities?.dex?.mod) || 0, stealth: Number(sk.stealth?.base ?? s.abilities?.dex?.mod) || 0, str: Number(s.abilities?.str?.mod) || 0, langs: s.details.languages?.value ?? [], dexy: (Number(s.abilities?.dex?.mod) || 0) > (Number(s.abilities?.str?.mod) || 0),
    immune: new Set(immunities.map(e => ({ "fear-effects": "fear" })[e.type] ?? e.type)), undead: traits.includes("undead"), construct: traits.includes("construct"), creed: creedOf(npc),
    actions: 3, senses: s.perception?.senses ?? [], body: { immunities, weaknesses: s.attributes.weaknesses ?? [], resistances: s.attributes.resistances ?? [] } /* its own sheet's words, for its packet */, flankable: true, sneak: null, pack: null, strikes: [], powers: [], spells: [], areas: [], auras: [], versus: [], offTo: [], brave: false, prey: false, tied: [], magic: [], pools: [], ward: null, sure: null, charges: [], trample: null, slips: false, constrict: null, crust: null, dread: null, pushFeet: 5, reactiveOnly: null, reactive: null, shield: null, block: false, role: null, heal: null, vsMagic: Number(/^\+(\d) status to all saves vs\.? magic/i.exec(s.attributes.allSaves?.value ?? "")?.[1]) || 0 };
  if (traits.includes("swarm")) for (const k of ["grabbed", "prone", "restrained"]) card.immune.add(k);   /* "Swarm" (from memory) */
  const sh = (npc.items ?? []).find(i => i.type === "shield"); if (sh) card.shield = { ac: Number(sh.system.acBonus) || 0, hardness: Number(sh.system.hardness) || 0, hp: Number(sh.system.hp?.max) || 0, bt: Math.floor((Number(sh.system.hp?.max) || 0) / 2) };
  const { strikes, helped } = strikesOf(npc), byItem = new Map(strikes.filter(x => !x.given).map((x, k) => [npc.items.filter(i => i.type === "melee")[k], x]));
  for (const i of [...(npc.items ?? []), ...strikes.filter(x => x.given).map(x => x.item)]) {
    if (i.type === "melee") { const got = byItem.get(i) ?? strikes.find(x => x.item === i), r = readStrike(got.item, { ...got, twoHands: !sh }), has = (i.system.traits?.value ?? []).includes("splash") ? carried(i.name, npc.items) : -1; if (has > 0) for (const o of r.out) if (o.ranged && !o.thrown) Object.assign(o, { thrown: true, stock: has });  card.strikes.push(...r.out); if ((i.system.traits?.value ?? []).includes("parry")) card.parry = true; card.powers.push({ name: i.name, kind: "strike", key: true, cost: 1, read: r }); }
    else if (i.type === "action") { const p = readPower(i, card); p.key = isKey(i); if ((p.verdict === "not" || p.verdict === "aside") && helped.has(i)) { p.verdict = "part"; p.why = "not played: anything but what it adds to the Strikes as the stat block stands"; } card.powers.push(p); }
    else if (i.type === "spell") { const r = readSpell(i, npc); card.spells.push({ name: i.name, verdict: r.verdict, why: r.why, key: !!Object.keys(i.system.damage ?? {}).length || !!i.system.defense?.save || (i.system.traits?.value ?? []).includes("attack") || /conditionitems\.Item/.test(String(i.system.description?.value ?? "")) }); if (r.powers.length || r.strike || r.ward || r.sure) card.magic.push({ name: i.name, ...r }); }
  }
  tie(card); learn(card); for (const p of card.powers) if (p.read) { const r = p.read; delete p.read; p.verdict = r.out.length ? r.why.length ? "part" : "played" : "not"; p.why = r.why.length ? `not played: ${[...new Set(r.why)].join(", ")}` : ""; }
  for (const s of card.strikes) if (s.attr === "str" && s.traits.includes("finesse") && card.dexy) s.attr = "dex";
  /* a follow-up that a Strike lists only in a note has no item of its own */
  for (const x of strikes) if (x.given) for (const e of x.item.system.attackEffects.value) if (/^(improved-)?(grab|knockdown|push)$/.test(e) && !card.powers.some(p => slug(p.name) === e)) card.powers.push({ ...readPower({ name: e.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" "), system: { actionType: { value: "action" }, actions: { value: 1 } } }, card), key: true });
  if (card.reactiveOnly) { const melee = card.strikes.map((s, k) => ({ ...s, k })).filter(s => !s.ranged && !s.spell), l = limitStrikes(melee, card.reactiveOnly), p = card.powers.find(x => x.kind === "reaction" && /^reactive strike|^attack of opp/i.test(x.name)); if (!l.matched) { p.verdict = "not"; p.why = `none of its Strikes is called "${card.reactiveOnly.join(" or ")}"`; } else if (!melee.length) { p.verdict = "not"; p.why = "it has no melee Strike here"; } else card.reactive = l.strikes.map(s => s.k); }
  if (!card.shield || !card.shield.hp) { card.shield = null; card.block = false; for (const p of card.powers) if (/^(shield block|raise a shield)$/i.test(p.name)) { p.verdict = "not"; p.why = "no shield in its data"; } }
  /* a follow-up that no Strike of its lists can never happen here */
  for (const p of card.powers) { const s = slug(p.name).replace(/-\d+-feet$/, ""); if (p.kind !== "strike" && FOLLOW_UPS[s] && !card.strikes.some(x => x.effects.includes(s))) { p.verdict = "not"; p.why = "none of its Strikes lists it"; } }
  /* healing written only as a note beside its HP */
  for (const kind of ["regeneration", "fast healing", "void healing"]) { const note = String(s.attributes.hp.details ?? ""); if (new RegExp(kind, "i").test(note) && !card.powers.some(p => new RegExp(kind, "i").test(p.name))) card.powers.push({ name: kind[0].toUpperCase() + kind.slice(1), kind: "passive", cost: null, verdict: "not", why: `beside its HP: ${note}` }); }
  if (card.iwr.left.length) card.powers.push({ name: "Some immunities, weaknesses or resistances", kind: "passive", cost: null, verdict: "not", why: card.iwr.left.join(", ") });
  if (s.attributes.hardness && !card.crust) card.powers.push({ name: "Hardness", kind: "passive", cost: null, verdict: "not", why: "no rule here reads it" });
  /* two reactions engine.mjs plays by their name (`ownOf`) */ if (process.env.SIM_LAYERS) for (const p of card.powers) if (/^(ferocity|goblin scuttle)$/i.test(p.name) && p.kind === "reaction") { p.verdict = "played"; p.why = ""; }
  grant(card, npc); shape(card, npc); return finish(card);
}
/* ---- the heroes ---- */
/* what a weapon group's critical hit adds ("Critical Specialization Effects"): a sword leaves the target off-guard to the start of the wielder's next turn, a knife deals 1d6 persistent bleed and the weapon's item bonus */
const nothing = () => ({ mult: 0, conds: [], prone: false, push: 0, pers: [] }), onHit = (name, when, res, traits = []) => ({ name, when, save: null, parts: [], res: [0, 1, 2, 3].map(d => ({ ...nothing(), ...res(d) })), dc: 0, traits, immune: 0, immuneTo: [] });
const SPECIAL = { sword: () => onHit("Critical specialization", "crit", () => ({ conds: [{ k: C.OFFGUARD, v: 1, rounds: { n: 0, d: 1, flat: 1 }, at: AT.MAKER }] })), knife: item => onHit("Critical specialization", "crit", () => ({ pers: [{ n: 1, d: 6, flat: item, type: "bleed", mask: damageMask("bleed", []), pers: true }] })) };
/* a Strike as part of an activity of two actions: the same weapon, changed */
const variant = (s, act, name, more) => ({ ...s, act, name: `${name} (${s.name})`, cost: 2, ...more });
/** What each of a hero's class features and feats does here, with its verdict: [verdict, why, what it does to the card]. By its slug in PF2e's data. */
const TRAINED = {
  "reactive-strike": ["played", "a melee Strike at a foe that moves, manipulates or shoots in its reach", c => { c.reactive = c.strikes.map((s, k) => s.ranged || s.act ? -1 : k).filter(k => k >= 0); }],
  "shield-block": ["played", "the raised shield takes its Hardness off a physical blow", c => { c.block = true; }],
  "sudden-charge": ["played", "two Strides and a melee Strike for two actions, a flourish", c => { c.charges.push({ name: "Sudden Charge", cost: 2, moves: 2, only: c.strikes.map((s, k) => s.ranged || s.act ? -1 : k).filter(k => k >= 0), wait: null, flourish: true }); }],
  "vicious-swing": ["played", "one Strike for two actions with another weapon die, two attacks for the attack penalty, a flourish", c => { const s = c.strikes[0], parts = s.parts.map((p, k) => k ? p : { ...p, n: p.n + 1 }); c.strikes.push(variant(s, "vicious", "Vicious Swing", { parts, avg: s.avg + (s.parts[0].d + 1) / 2, counts: 2, flourish: true })); }],
  "intimidating-strike": ["played", "one Strike for two actions; when it deals damage, frightened 1, or 2 on a critical hit", c => { const s = c.strikes[0]; c.strikes.push(variant(s, "scare", "Intimidating Strike", { riders: [...(s.riders ?? []), onHit("Intimidating Strike", "harm", d => ({ conds: [{ k: C.FRIGHTENED, v: d === 0 ? 2 : 1, rounds: null, at: AT.MAKER }] }), ["emotion", "fear", "mental"])] })); }],
  swipe: ["played", "one attack roll against two foes next to each other, two attacks for the attack penalty, a flourish", c => { c.strikes.push(variant(c.strikes[0], "swipe", "Swipe", { swipe: true, counts: 2, flourish: true })); }],
  bravery: ["played", "frightened is 1 less, and a success against fear counts as critical", c => { c.brave = true; }],
  "fighter-weapon-mastery": ["played", "swords: a critical hit leaves the target off-guard to the start of its next turn", c => { for (const s of c.strikes) if (SPECIAL[s.group]) (s.riders ??= []).push(SPECIAL[s.group](1)); }],
  "sneak-attack": ["played", "extra dice against the off-guard", () => {}],
  "surprise-attack": ["played", "whoever hasn't acted yet in round 1 is off-guard to it (it rolls Stealth for initiative)", c => { c.offTo.push("unacted"); }],
  "twin-feint": ["played", "a Strike with each weapon at one foe, off-guard against the second", c => { c.feint = [0, 1]; }],
  "nimble-dodge": ["played", "a reaction: +2 AC against one attack", c => { c.dodge = true; }],
  "quick-draw": ["played", "the next dagger is drawn as part of the throw", () => {}],
  "deny-advantage": ["played", "not off-guard to flankers of its level or lower", c => { c.denies = c.level; }],
  "dread-striker": ["played", "the frightened are off-guard to it", c => { c.offTo.push(C.FRIGHTENED); }],
  "weapon-tricks": ["played", "a critical hit on one who is off-guard: a sword leaves it off-guard, a knife makes it bleed", c => { for (const s of c.strikes) if (SPECIAL[s.group]) (s.riders ??= []).push({ ...SPECIAL[s.group](s.thrown ? 0 : 1), off: true }); }],
  "divine-font": ["played", "Heals of the highest rank, besides the slots", () => {}],
  "healing-hands": ["played", "its Heals roll d10s", c => { for (const a of c.areas) if (a.spell?.slug === "heal") for (const p of a.parts) p.d = 10; }],
  "communal-healing": ["played", "a Heal on one creature gives another its rank in HP", c => { for (const a of c.areas) if (a.type === "mend" && a.spell?.slug === "heal") a.bond = a.spell.rank; }],
  "directed-channel": ["not", "the three-action Heal is always the emanation here"],
  "arcane-bond": ["played", "Drain Bonded Item: once a day a prepared spell already cast is cast again", c => { c.bonded = true; }],
  "reach-spell": ["not", "no mind here plans a longer range"]
};
let spellFiles = null;
/** A spell out of PF2e's own data, by its slug. */
function spellData(want) {
  if (!spellFiles) { if (!fs.existsSync(SPELLS)) throw new Error("The heroes' spells aren't there yet. Run: node tools/sim/fetch.mjs"); spellFiles = new Map(); for (const f of walk(SPELLS)) { const k = path.basename(f, ".json"); if (!spellFiles.has(k)) spellFiles.set(k, f); } }
  const f = spellFiles.get(want); if (!f) throw new Error(`No spell "${want}" in the data`); return JSON.parse(fs.readFileSync(f, "utf8"));
}
/* the spells of a hero, read as a creature's are: each prepared spell is a store of its own ("slot", "font", "focus") */
function teach(card, h) {
  const list = [...(h.cantrips ?? []).map(k => [k, 0, 0, null]), ...(h.slots ?? []).map(([k, r, n]) => [k, r, n, "slot"]), ...(h.font ? [[...h.font, "font"]] : []), ...(h.focus ? [[h.focus[0], 0, h.focus[1], "focus"]] : [])];
  list.forEach(([slug_, rank, n, kind], at) => { const src = spellData(slug_), id = `${kind ?? "cantrip"}-${at}`, item = { ...src, _id: id, system: { ...src.system, location: { value: "book" } } };
    const npc = { system: { details: { level: { value: h.level } }, resources: { focus: { max: n } } }, items: [{ _id: "book", system: { prepared: { value: "prepared" }, spelldc: { dc: h.dc, value: h.attack }, slots: { [`slot${rank}`]: { prepared: Array.from({ length: n }, () => ({ id })) } } } }] };
    const r = readSpell(item, npc); if (kind) { r.pool = id; r.uses = n; r.store = { kind, name: src.name, rank: r.rank }; } const label = `${src.name}${kind ? ` (rank ${r.rank}${kind === "slot" ? "" : `, ${kind}`}, ${n} a day)` : ""}`; card.spells.push(slug_ === "stabilize" ? { name: label, verdict: "not", why: "a dying friend gets a Heal instead" } : { name: label, verdict: r.verdict, why: r.why });
    /* Heal against the undead: a basic Fortitude save (its great form heals or harms here, never both at once) */
    if (spellSlug(src) === "heal") { const [one, two, three] = r.powers, harm = (p, more) => ({ ...p, type: "one", save: "fortitude", undead: true, res: [2, 1, .5, 0].map(mult => ({ ...nothing(), mult })), parts: p.parts.map(q => ({ ...q, flat: 0 })), ...more }); r.powers.push(harm(one, { range: null }), harm(two), harm(three, { type: "emanation" })); card.spells.at(-1).verdict = "part"; card.spells.at(-1).why = "not played: that its three-action form heals and harms at once"; }
    if (r.powers.length || r.strike || r.ward) card.magic.push({ name: src.name, ...r }); });
}
/** A hero as the same kind of card: a full build (heroes.data.mjs), or a plain stand-in with no class powers (the tests and compare.mjs make those). */
export function heroCard(h) {
  const build = !!h.feats, strikes = h.strikes.flatMap(s => { const r = readStrike({ name: s.name, system: { traits: { value: s.traits }, bonus: { value: s.bonus }, damageRolls: { a: { damage: s.damage, damageType: s.type } } } }); return r.out.map(o => ({ ...o, armed: !s.actions, alt: build ? o.alt : [], cost: s.actions ?? 1, attr: s.attr ?? (s.actions ? "cast" : o.attr), dexDamage: build ? !!s.dexDamage : s.attr === "dex", ...(build ? { group: s.group, link: s.link ?? s.name, stock: s.stock ?? -1, reload: s.draw ?? 0 } : {}) })); });
  const card = { name: h.name, skill: h.skill ?? "ordinary", pack: null, source: build ? "build" : "stand-in", build, level: h.level, ac: h.ac, saves: h.saves, hp: h.hp, speed: h.speed, otherSpeeds: [], size: "med", side: 1, rank: 2, perception: h.perception, initiative: h.initiative, traits: h.traits, mind: null, discipline: null, iwr: readIwr(),
    athletics: h.skills?.athletics ?? 0, acrobatics: h.skills?.acrobatics ?? 0, intimidation: h.skills?.intimidation ?? null, unarmed: h.unarmed ?? null, langs: ["common"], immune: new Set(), freeHand: !!h.freeHand, str: h.str ?? 0,
    areas: [], auras: [], versus: [], offTo: [], pools: [], stores: [], ward: null, sure: null, charges: [], trample: null, slips: false, constrict: null, pushFeet: 5, reactive: h.reactive ? strikes.map((s, k) => s.ranged ? -1 : k).filter(k => k >= 0) : null, shield: h.shield ?? null, block: !build && !!h.shield, actions: 3, flankable: true, sneak: h.sneak ?? null, strikes, powers: [], spells: [], role: h.role, heal: h.heal ?? null, wears: h.wears ?? null };
  if (!build) return finish(card);
  card.className = h.className; card.magic = []; teach(card, h); learn(card); for (const k of h.feats) { const t = TRAINED[k]; if (!t) throw new Error(`No rule for "${k}"`); t[2]?.(card); card.powers.push({ name: k.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" "), kind: "feat", verdict: t[0], why: t[1] }); }
  finish(card); const drawn = card.strikes.findIndex(s => s.reload > 0); if (drawn >= 0) for (const s of card.strikes) if (!s.ranged && s.link === card.strikes[drawn].link) s.hand = drawn;   /* the dagger thrown was the one in its hand: until the next is drawn it can't swing one */
  return card;
}
function finish(card) {
  strikeIds(card.strikes.map(s => ({ slug: s.slug, ranged: s.ranged }))).forEach((id, k) => { card.strikes[k].id = id; });
  { const w = Number(/^swim (\d+)/.exec((card.otherSpeeds ?? []).find(o => /^swim /.test(o)) ?? "")?.[1]) || 0; card.swims = Math.floor(w / 5); card.gills = card.traits.includes("aquatic"); card.wetborn = card.gills || card.traits.includes("amphibious");
    /* how far from the water it goes in a fight, in feet (brains.mjs: banked); 0: as far as it likes. Whoever breathes only water stays in it (stepCost); who lies in wait there ("Aquatic Ambush") comes a little way up the bank; who swims half as fast again as it walks, and is at home in both, hardly leaves it */
    card.bank = card.powers.some(p => /^aquatic ambush$/i.test(p.name)) ? 10 : card.wetborn && 10 * card.swims >= 3 * (card.speed || 0) ? 5 : 0; }   /* engine.mjs, IN THE WATER */
  card.climbs = Math.floor((Number(/^climb (\d+)/.exec((card.otherSpeeds ?? []).find(o => /^climb \d/.test(o)) ?? "")?.[1]) || 0) / 5);   /* squares of its climb Speed (engine.mjs, ON THE ROCK) */
  card.slips = !card.role && (card.traits.includes("swarm") || card.strikes.some(s => !s.ranged && !s.spell && s.reach === 0));   /* it goes into its foe's square */
  card.reach = Math.max(0, ...card.strikes.filter(s => !s.ranged && !s.spell).map(s => s.reach));   /* how far its longest melee Strike reaches: flanking, Pack Attack */
  /* Strikes made with one weapon that is thrown share one count, kept by the first of them. `kept`: it is also swung */
  card.strikes.forEach((s, k) => { if (s.ranged && s.thrown) { const same = x => x === s || (s.link ? x.link === s.link : !x.link && !x.ranged && x.name === s.name), first = card.strikes.findIndex(same); if (card.strikes.some(x => !x.ranged && same(x))) s.kept = true; if (s.stock >= 0) for (const x of card.strikes) if (same(x)) { x.pool = first; x.stock = s.stock; } } });
  card.strikes.forEach((s, k) => { s.k = k; }); if (card.unarmed == null) card.unarmed = card.role ? null : Math.max(-9, ...card.strikes.filter(s => !s.ranged && !s.link && !s.spell).map(s => s.bonus));   /* a monster's Strikes made from no weapon item count as its unarmed attacks ("Escape") */
  card.fly = Number(/^fly (\d+)/.exec((card.otherSpeeds ?? []).find(s => /^fly \d/.test(s)) ?? "")?.[1] ?? 0);   /* feet of its fly Speed, 0: none. Only --flying reads it, and the dives */
  card.dives = (card.dives ?? []).flatMap(({ claw, ...q }) => { const only = card.strikes.flatMap((s, k) => !s.ranged && !s.spell && claw.some(w => s.name.toLowerCase().includes(w)) ? [k] : []); return only.length && card.fly ? [{ ...q, only }] : []; });
  card.squares = Math.floor(card.speed / 5); card.key = `${card.name}|${card.level}`;
  /* why this creature can't be put in a tier 1 fight, or null */
  card.unfit = card.immune?.has("object-immunities") ? "an object that another creature controls: its level doesn't say how strong it is" : card.traits.includes("troop") ? "a troop (it fills several spaces)" : !card.strikes.some(s => !s.spell) && !card.areas.some(a => !a.size && a.type === "emanation") ? "no Strike the simulator plays" : card.speed < 10 ? "land Speed under 10 feet (it swims or flies)" : null;
  return card;
}

const walk = d => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".json") && !e.name.startsWith("_") ? [path.join(d, e.name)] : []);
/** Where the creature data came from: { version, commit, fetched } out of its SOURCE.txt. A seed's line-up depends on it. */
export function dataSource(file = path.join(HERE, "data", "pf2e", "SOURCE.txt")) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "", line = k => new RegExp(`^${k}: *(.+)$`, "m").exec(text)?.[1].trim() ?? "not known"; return { version: line("Version"), commit: line("Commit"), fetched: line("Fetched") };
}
/** The same in words, for the head of a summary. */
export const dataWords = () => { const d = dataSource(); return `PF2e ${d.version}, commit ${d.commit}`; };
/** Every creature of the two packs, in a fixed order (so the same seed draws the same line-up on any machine with the same data). */
export const loadCards = (dir = DATA) => loadNpcs(dir).map(([a, p]) => cardOf(a, p));
/** The same, as the data has them: [stat block, pack]. natures/entry.mjs reads their text. */
export function loadNpcs(dir = DATA) {
  if (!fs.existsSync(dir)) throw new Error("There is no creature data yet. Run: node tools/sim/fetch.mjs");
  return PACKS.flatMap(p => walk(path.join(dir, p)).map(f => JSON.parse(fs.readFileSync(f, "utf8"))).filter(a => a.type === "npc").map(a => [a, p]));
}
/** The four heroes of a level (1, 3 or 5). skill: "ordinary" or "sharp" (README, "The heroes' minds"). */
export const heroCards = (skill = "ordinary", level = 1) => BUILDS[level].map(h => heroCard({ skill, ...h }));
