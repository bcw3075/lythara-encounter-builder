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
import { HEROES } from "./heroes.data.mjs";
import { readArea, readConstrict } from "./powers.mjs";
import { reactiveLimit, extraReactions, limitStrikes } from "../../scripts/wording.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DATA = path.join(HERE, "data", "pf2e", "packs"), PACKS = ["pathfinder-monster-core", "pathfinder-npc-core"];
export const MIND_IDS = ["mindless", "animal", "simple", "cunning", "tactician"];

const slug = s => String(s ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const plain = html => String(html ?? "").replace(/@UUID\[[^\]]*?\.([\w' -]+)\](?:\{([^}]*)\})?/g, (_, a, b) => b ?? a).replace(/@Damage\[([^\]]*)\]/g, "$1").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const dice = f => { const m = /^(\d+)d(\d+)([+-]\d+)?$/.exec(String(f).replace(/\s/g, "")); if (m) return { n: +m[1], d: +m[2], flat: +(m[3] ?? 0) }; return /^\d+$/.test(String(f).trim()) ? { n: 0, d: 1, flat: +f } : null; };
/* traits that change a Strike in a fight and that tier 1 has no rule for; the rest (finesse, propulsive, brutal, magical ...) are in the bonus already or do nothing here */
const UNPLAYED_TRAIT = /^(sweep|forceful|backswing|volley|backstabber|concussive|versatile|two-hand|jousting|razing|parry|scatter|capacity|kickback|tethered|disarm|trip|shove|grapple|ranged-trip|splash)(-|$)/;

/* rule elements a Strike carries that this file has no reading of, by kind. (All of them: none is read.) */
const ruleKinds = item => [...new Set((item.system.rules ?? []).map(r => String(r?.key ?? "unnamed")))].sort();
/** One Strike item as the simulator's Strikes: a weapon that can be swung and thrown is two, as the module lists it. weapon: the item it is made from, if the stat block carries it. */
function readStrike(item, weapon = null) {
  const t = item.system.traits?.value ?? [], num = re => { const m = t.map(x => re.exec(x)).find(Boolean); return m ? m.slice(1).map(Number) : null; }, why = [];
  const given = item.system.range ?? {}, shoots = item.system.weaponType?.value === "ranged";   /* PF2e writes a range as traits, newer data also as `range`; weaponType says which kind of attack it is */
  const inc = num(/^range-increment-(\d+)$/)?.[0] ?? (Number(given.increment) || null), far = num(/^range-(\d+)$/)?.[0] ?? (Number(given.max) || null), thrown = num(/^thrown-(\d+)$/)?.[0], reach = t.includes("reach-0") ? 0 : num(/^reach-(\d+)$/)?.[0] ?? (t.includes("reach") ? 10 : 5);   /* a stat block prints any reach but 5 feet, whatever the creature's size */
  const deadly = t.map(x => /^deadly-(\d*)d(\d+)$/.exec(x)).find(Boolean), fatal = num(/^fatal-d(\d+)$/)?.[0] ?? 0, reload = num(/^reload-(\d+)$/)?.[0] ?? 0, parts = [], pers = [];
  for (const r of Object.values(item.system.damageRolls ?? {})) { const d = dice(r.damage);
    if (!d) why.push(`damage "${r.damage}" not read`); else if (r.category === "splash") why.push("splash damage"); else if (r.category === "persistent" || r.damageType === "bleed") pers.push({ ...d, mask: damageMask(r.damageType, t), type: r.damageType, pers: true }); else parts.push({ ...d, mask: damageMask(r.damageType, t), type: r.damageType }); }
  const effects = item.system.attackEffects?.value ?? []; for (const e of effects) if (!/^(improved-)?(knockdown|grab|push)$/.test(e)) why.push(`its ${e}`);
  for (const x of t) if (UNPLAYED_TRAIT.test(x)) why.push(`the ${x} trait`);
  for (const k of ruleKinds(item)) why.push(`rule element ${k}`);
  /* "Thrown": each throw is one weapon gone. How many it has is on the weapon the Strike is made from; one with a returning rune comes back */
  const link = thrown && weapon ? item.flags.pf2e.linkedWeapon : item.flags?.pf2e?.linkedWeapon ?? null, returning = (weapon?.system.runes?.property ?? []).includes("returning"), many = thrown && weapon && !returning ? Number(weapon.system.quantity) : NaN;
  if (thrown && !returning && !(many >= 0)) why.push("thrown without limit");
  const base = { name: item.name, slug: slug(item.name), bonus: Number(item.system.bonus?.value) || 0, traits: t, agile: t.includes("agile"), gentle: t.includes("nonlethal"), parts, deadlyN: deadly ? Number(deadly[1] || 1) : 0, deadlyD: deadly ? +deadly[2] : 0, fatal, reload, effects, cost: 1, pers, attr: shoots || inc || far ? "dex" : "str", why, link, returning, stock: many >= 0 ? Math.min(many, 100) : -1, pool: -1, thrown: false, kept: false,
    knock: 0, grab: 0, push: 0, avg: parts.reduce((s, p) => s + p.n * (p.d + 1) / 2 + p.flat, 0) };
  const kin = e => effects.includes(`improved-${e}`) ? 2 : effects.includes(e) ? 1 : 0; Object.assign(base, { knock: kin("knockdown"), grab: kin("grab"), push: kin("push") });   /* 1: costs an action, 2: improved, free */
  const out = [], shot = (range, most, more = {}) => out.push({ ...base, ranged: true, reach: 0, inc: range, max: most, knock: 0, grab: 0, push: 0, attr: "dex", ...more });
  if (!parts.length && pers.length) why.push("only persistent damage");
  if (!parts.length) return { out, why: why.length ? why : ["no damage of its own"] };
  if (inc) shot(inc, inc * 6); else if (far) shot(0, far);
  else if (shoots && !thrown) return { out, why: ["a ranged attack with no range in the data"] };
  else { const only = shoots;
    if (!(thrown && only)) { if (reach === 0) why.push("reach 0 (it has to share its target's square)"); else out.push({ ...base, ranged: false, reach, inc: 0, max: 0 }); }
    if (thrown) shot(thrown, thrown * 6, { thrown: true, kept: !only }); }
  return { out, why };
}

/** Is this a "key" power: does its text deal damage, ask a save, give a condition or move a creature? The glossary's own texts are only named in the data, so the ones that do are listed. */
const KEY_WORDS = /ReactiveStrike|AttackOfOpportunity|Grab|Knockdown|Push|Pull|Constrict|FrightfulPresence|SwallowWhole|Trample|Buck|Stench|ThrowRock|Rend|AquaticAmbush|Engulf|LightBlindness/;
const isKey = item => { const t = String(item.system.description?.value ?? ""); return /@Damage\[|@Check\[(?:type:)?(?:reflex|fortitude|will)|conditionitems\.Item|\d+d\d+[^.]{0,40}damage|\b(?:pushed|pulled|knocked)\b/i.test(t) || [...t.matchAll(/Glossary\.(\w+)\]/g)].some(m => KEY_WORDS.test(m[1])) || /^(improved |greater )?(grab|knockdown|push|constrict)|^reactive strike/i.test(item.name); };

/** The verdict on one action, reaction or passive: read from its name and its text, never guessed: what no rule here reads is "not". */
function readPower(item, card) {
  const name = item.name, kind = item.system.actionType?.value ?? "passive", s = slug(name), text = plain(item.system.description?.value), p = { name, kind, cost: Number(item.system.actions?.value) || (kind === "free" ? 0 : null), verdict: "not", why: "" };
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
  if (s === "raise-a-shield") return yes("+2 AC, or what its shield gives, to its next turn");
  if (kind === "action" || kind === "free") { const r = readArea(item, card.name); if (r) { if (r.power) card.areas.push(r.power); p.verdict = r.verdict; p.why = r.why; return p; } }
  /* "Sneak Attack": precision damage (one stat block leaves the word out) to an off-guard target, by any of its Strikes. Extra dice for a Feint, or a condition with it, are not read */
  if (/^(debilitating-)?sneak-attack$/.test(s) && (m = /(\d+)d(\d+) (?:(?:extra|additional) )?(?:precision )?damage to (?:(?:creatures|targets) (?:who|that) are )?off-?guard/i.exec(text))) { card.sneak = [+m[1], +m[2]]; yes("extra dice against an off-guard target");
    const more = [/increases to|due to/i.test(text) && "its extra dice after a Feint", s !== "sneak-attack" && "the condition it gives"].filter(Boolean); if (more.length) { p.verdict = "part"; p.why = `not played: ${more.join(", ")}`; } return p; }
  if (s === "pack-attack" && (m = /(\d+)d(\d+)(?: extra)? damage to (?:any )?creatures? (?:that's )?within (?:the )?reach of at least two/i.exec(text))) { card.pack = [+m[1], +m[2]]; return yes("extra dice when two allies reach the target"); }
  if (s === "slow" && /permanently slowed 1/i.test(text)) { card.actions = 2; return yes("two actions a turn"); }
  if (s === "all-around-vision") { card.flankable = false; return yes("can't be flanked"); }
  if (kind === "reaction") return no("no rule here reads this reaction");
  if (kind === "passive") return no(/^(telepathy|greater darkvision|low-light|.*sense|.*scent|.*vision|keen eyes)/i.test(name) ? "senses and speech don't matter in tier 1's lit, open fights" : /to all saves/i.test(name) ? "a bonus to saves against magic or some effects only: the areas played don't say which they are" : "no rule here reads it");
  return no("no rule here reads it");
}

/** The immunities a trait brings with it. PF2e's data doesn't list them on the stat block: the system adds them when it prepares the creature ("Mindless", "Construct"). A rule element of its own may take one away for good (a construct with a soul: spirit); one that does so only at times isn't read. */
const FROM_TRAIT = { mindless: ["mental"], construct: ["bleed", "death-effects", "disease", "doomed", "drained", "fatigued", "healing", "nonlethal-attacks", "paralyzed", "poison", "sickened", "spirit", "unconscious", "vitality", "void"] };
function immunitiesOf(npc) {
  const own = npc.system.attributes.immunities ?? [], gone = new Set((npc.items ?? []).flatMap(i => i.system.rules ?? []).filter(r => r?.key === "Immunity" && r.mode === "remove" && !r.predicate?.length).map(r => r.type)), had = new Set(own.map(e => e.type));
  return [...own, ...(npc.system.traits?.value ?? []).flatMap(t => FROM_TRAIT[t] ?? []).filter(t => !had.has(t) && !gone.has(t)).map(type => ({ type }))];
}
/** A PF2e npc as a card. */
export function cardOf(npc, source = null) {
  const s = npc.system, traits = s.traits?.value ?? [], size = s.traits?.size?.value ?? "med", int = s.abilities?.int?.mod ?? null, guess = fromStatBlock({ traits, int }), sk = s.skills ?? {}, immunities = immunitiesOf(npc);
  const card = { name: npc.name, source, level: Number(s.details.level.value), ac: Number(s.attributes.ac.value), saves: { fortitude: s.saves.fortitude.value, reflex: s.saves.reflex.value, will: s.saves.will.value }, hp: Number(s.attributes.hp.max),
    speed: Number(s.attributes.speed?.value) || 0, otherSpeeds: (s.attributes.speed?.otherSpeeds ?? []).map(x => `${x.type} ${x.value}`), size, side: SIDE_OF[size] ?? 1, rank: Math.max(0, SIZES.indexOf(size)), perception: Number(s.perception?.mod) || 0, traits,
    mind: guess.mind.pick, discipline: guess.discipline.pick, iwr: readIwr({ ...s.attributes, immunities }), athletics: Number(sk.athletics?.base ?? s.abilities?.str?.mod) || 0,
    intimidation: sk.intimidation ? Number(sk.intimidation.base) : null, acrobatics: Number(sk.acrobatics?.base ?? s.abilities?.dex?.mod) || 0, langs: s.details.languages?.value ?? [], dexy: (Number(s.abilities?.dex?.mod) || 0) > (Number(s.abilities?.str?.mod) || 0),
    immune: new Set(immunities.map(e => ({ "fear-effects": "fear" })[e.type] ?? e.type)), undead: traits.includes("undead"), construct: traits.includes("construct"),
    actions: 3, flankable: true, sneak: null, pack: null, strikes: [], powers: [], spells: [], areas: [], constrict: null, pushFeet: 5, reactiveOnly: null, reactive: null, shield: null, block: false, role: null, heal: null };
  if (traits.includes("swarm")) for (const k of ["grabbed", "prone", "restrained"]) card.immune.add(k);   /* "Swarm" (from memory) */
  const sh = (npc.items ?? []).find(i => i.type === "shield"); if (sh) card.shield = { ac: Number(sh.system.acBonus) || 0, hardness: Number(sh.system.hardness) || 0, hp: Number(sh.system.hp?.max) || 0, bt: Math.floor((Number(sh.system.hp?.max) || 0) / 2) };
  for (const i of npc.items ?? []) {
    if (i.type === "melee") { const id = i.flags?.pf2e?.linkedWeapon, r = readStrike(i, id ? npc.items.find(w => w._id === id) : null); card.strikes.push(...r.out); if (r.why.some(w => w.startsWith("reach 0"))) card.touch = true; card.powers.push({ name: i.name, kind: "strike", key: true, cost: 1, verdict: r.out.length ? r.why.length ? "part" : "played" : "not", why: r.why.length ? `not played: ${[...new Set(r.why)].join(", ")}` : "" }); }
    else if (i.type === "action") card.powers.push({ ...readPower(i, card), key: isKey(i) });
    else if (i.type === "spell") card.spells.push(i.name);
  }
  for (const s of card.strikes) if (s.attr === "str" && s.traits.includes("finesse") && card.dexy) s.attr = "dex";
  if (card.reactiveOnly) { const melee = card.strikes.map((s, k) => ({ ...s, k })).filter(s => !s.ranged), l = limitStrikes(melee, card.reactiveOnly), p = card.powers.find(x => x.kind === "reaction" && /^reactive strike|^attack of opp/i.test(x.name)); if (!l.matched) { p.verdict = "not"; p.why = `none of its Strikes is called "${card.reactiveOnly.join(" or ")}"`; } else if (!melee.length) { p.verdict = "not"; p.why = "it has no melee Strike here"; } else card.reactive = l.strikes.map(s => s.k); }
  if (!card.shield || !card.shield.hp) { card.shield = null; card.block = false; for (const p of card.powers) if (/^(shield block|raise a shield)$/i.test(p.name)) { p.verdict = "not"; p.why = "no shield in its data"; } }
  /* a follow-up that no Strike of its lists can never happen here */
  for (const p of card.powers) { const s = slug(p.name).replace(/-\d+-feet$/, ""); if (p.kind !== "strike" && FOLLOW_UPS[s] && !card.strikes.some(x => x.effects.includes(s))) { p.verdict = "not"; p.why = "none of its Strikes lists it"; } }
  /* healing written only as a note beside its HP */
  for (const kind of ["regeneration", "fast healing", "void healing"]) { const note = String(s.attributes.hp.details ?? ""); if (new RegExp(kind, "i").test(note) && !card.powers.some(p => new RegExp(kind, "i").test(p.name))) card.powers.push({ name: kind[0].toUpperCase() + kind.slice(1), kind: "passive", cost: null, verdict: "not", why: `beside its HP: ${note}` }); }
  if (card.iwr.left.length) card.powers.push({ name: "Some immunities, weaknesses or resistances", kind: "passive", cost: null, verdict: "not", why: card.iwr.left.join(", ") });
  if (s.attributes.hardness) card.powers.push({ name: "Hardness", kind: "passive", cost: null, verdict: "not", why: "no rule here reads it" });
  return finish(card);
}
/** A hero stand-in as the same kind of card. */
export function heroCard(h) {
  const strikes = h.strikes.flatMap(s => { const r = readStrike({ name: s.name, system: { traits: { value: s.traits }, bonus: { value: s.bonus }, damageRolls: { a: { damage: s.damage, damageType: s.type } } } }); return r.out.map(o => ({ ...o, cost: s.actions ?? 1, attr: s.attr ?? (s.actions ? "cast" : o.attr), dexDamage: s.attr === "dex" })); });
  return finish({ name: h.name, skill: h.skill ?? "ordinary", pack: null, source: "stand-in", level: h.level, ac: h.ac, saves: h.saves, hp: h.hp, speed: h.speed, otherSpeeds: [], size: "med", side: 1, rank: 2, perception: h.perception, traits: h.traits, mind: null, discipline: null, iwr: readIwr(),
    athletics: h.skills?.athletics ?? 0, acrobatics: h.skills?.acrobatics ?? 0, intimidation: h.skills?.intimidation ?? null, unarmed: h.unarmed ?? null, langs: ["common"], immune: new Set(), freeHand: !!h.freeHand,
    areas: [], constrict: null, pushFeet: 5, reactive: h.reactive ? strikes.map((s, k) => s.ranged ? -1 : k).filter(k => k >= 0) : null, shield: h.shield ?? null, block: !!h.shield, actions: 3, flankable: true, sneak: h.sneak ?? null, strikes, powers: [], spells: [], role: h.role, heal: h.heal ?? null });
}
function finish(card) {
  strikeIds(card.strikes.map(s => ({ slug: s.slug, ranged: s.ranged }))).forEach((id, k) => { card.strikes[k].id = id; });
  card.reach = Math.max(0, ...card.strikes.filter(s => !s.ranged).map(s => s.reach));   /* how far its longest melee Strike reaches: flanking, Pack Attack */
  /* Strikes made with one weapon that is thrown share one count, kept by the first of them. `kept`: it is also swung */
  card.strikes.forEach((s, k) => { if (s.ranged && s.thrown) { const same = x => x === s || (s.link ? x.link === s.link : s.kept && !x.ranged && x.name === s.name), first = card.strikes.findIndex(same); if (card.strikes.some(x => !x.ranged && same(x))) s.kept = true; if (s.stock >= 0) for (const x of card.strikes) if (same(x)) { x.pool = first; x.stock = s.stock; } } });
  card.strikes.forEach((s, k) => { s.k = k; }); if (card.unarmed == null) card.unarmed = card.role ? null : Math.max(-9, ...card.strikes.filter(s => !s.ranged && !s.link).map(s => s.bonus));   /* a monster's Strikes made from no weapon item count as its unarmed attacks ("Escape") */
  card.squares = Math.floor(card.speed / 5); card.key = `${card.name}|${card.level}`;
  /* why this creature can't be put in a tier 1 fight, or null */
  card.unfit = card.traits.includes("troop") ? "a troop (it fills several spaces)" : !card.strikes.length && !card.touch ? "no Strike the simulator plays" : card.touch && !card.reach ? `reach 0 only${card.strikes.length ? " (but for its ranged Strikes)" : ""}: it has to share its target's square` : card.speed < 10 ? "land Speed under 10 feet (it swims or flies)" : null;
  return card;
}

const walk = d => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith(".json") && !e.name.startsWith("_") ? [path.join(d, e.name)] : []);
/** Where the creature data came from: { commit, fetched } out of its SOURCE.txt. A seed's line-up depends on it. */
export function dataSource(file = path.join(HERE, "data", "pf2e", "SOURCE.txt")) {
  const text = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "", line = k => new RegExp(`^${k}: *(.+)$`, "m").exec(text)?.[1].trim() ?? "not known"; return { commit: line("Commit"), fetched: line("Fetched") };
}
/** Every creature of the two packs, in a fixed order (so the same seed draws the same line-up on any machine with the same data). */
export function loadCards(dir = DATA) {
  if (!fs.existsSync(dir)) throw new Error("There is no creature data yet. Run: node tools/sim/fetch.mjs");
  return PACKS.flatMap(p => walk(path.join(dir, p)).map(f => JSON.parse(fs.readFileSync(f, "utf8"))).filter(a => a.type === "npc").map(a => cardOf(a, p)));
}
/** skill: "ordinary", or "sharp": they Step out of the reach of a foe they have seen use Reactive Strike. (The third kind of the design, a new table, waits for S3.) */
export const heroCards = (skill = "ordinary") => HEROES.map(h => heroCard({ skill, ...h }));
