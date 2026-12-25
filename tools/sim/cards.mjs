/* A creature's card: what the simulator knows of one PF2e stat block, read from the system's own data (packs/*.json, the raw compendium source, not a
   prepared Foundry actor). Every power on it gets a verdict:
     "played"  the simulator has a rule for it in tier 1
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
  const deadly = t.map(x => /^deadly-(\d*)d(\d+)$/.exec(x)).find(Boolean), fatal = num(/^fatal-d(\d+)$/)?.[0] ?? 0, reload = num(/^reload-(\d+)$/)?.[0] ?? 0, parts = [];
  for (const r of Object.values(item.system.damageRolls ?? {})) { const d = dice(r.damage);
    if (!d) why.push(`damage "${r.damage}" not read`); else if (r.category === "persistent" || r.category === "splash") why.push(`${r.category} damage`); else parts.push({ ...d, mask: damageMask(r.damageType, t), type: r.damageType }); }
  const effects = item.system.attackEffects?.value ?? []; for (const e of effects) if (!/^(improved-)?knockdown$/.test(e)) why.push(`its ${e}`);
  for (const x of t) if (UNPLAYED_TRAIT.test(x)) why.push(`the ${x} trait`);
  for (const k of ruleKinds(item)) why.push(`rule element ${k}`);
  /* "Thrown": each throw is one weapon gone. How many it has is on the weapon the Strike is made from; one with a returning rune comes back */
  const link = thrown && weapon ? item.flags.pf2e.linkedWeapon : item.flags?.pf2e?.linkedWeapon ?? null, returning = (weapon?.system.runes?.property ?? []).includes("returning"), many = thrown && weapon && !returning ? Number(weapon.system.quantity) : NaN;
  if (thrown && !returning && !(many >= 0)) why.push("thrown without limit");
  const base = { name: item.name, slug: slug(item.name), bonus: Number(item.system.bonus?.value) || 0, traits: t, agile: t.includes("agile"), gentle: t.includes("nonlethal"), parts, deadlyN: deadly ? Number(deadly[1] || 1) : 0, deadlyD: deadly ? +deadly[2] : 0, fatal, reload, effects, cost: 1, why, link, returning, stock: many >= 0 ? Math.min(many, 100) : -1, pool: -1, thrown: false, kept: false,
    knock: effects.includes("improved-knockdown") ? 2 : effects.includes("knockdown") ? 1 : 0, avg: parts.reduce((s, p) => s + p.n * (p.d + 1) / 2 + p.flat, 0) };
  const out = [], shot = (range, most, more = {}) => out.push({ ...base, ranged: true, reach: 0, inc: range, max: most, knock: 0, ...more });
  if (!parts.length) return { out, why: why.length ? why : ["no damage of its own"] };
  if (inc) shot(inc, inc * 6); else if (far) shot(0, far);
  else if (shoots && !thrown) return { out, why: ["a ranged attack with no range in the data"] };
  else { const only = shoots;
    if (!(thrown && only)) { if (reach === 0) why.push("reach 0 (it has to share its target's square)"); else out.push({ ...base, ranged: false, reach, inc: 0, max: 0 }); }
    if (thrown) shot(thrown, thrown * 6, { thrown: true, kept: !only }); }
  return { out, why };
}

/** The verdict on one action, reaction or passive: read from its name and its text, never guessed: what no rule here reads is "not". */
function readPower(item, card) {
  const name = item.name, kind = item.system.actionType?.value ?? "passive", s = slug(name), text = plain(item.system.description?.value), p = { name, kind, cost: Number(item.system.actions?.value) || (kind === "free" ? 0 : null), verdict: "not", why: "" };
  const yes = why => { p.verdict = "played"; p.why = why; return p; }, no = why => { p.why = why; return p; };
  if (/^(improved-)?knockdown$/.test(s)) return yes("a Trip after a Strike that hits and lists it");   /* cardOf takes it back when no Strike lists it */
  if (FOLLOW_UPS[s]) return no("holds and pushes are tier 2");
  let m;
  /* "Sneak Attack": precision damage (one stat block leaves the word out) to an off-guard target, by any of its Strikes. Extra dice for a Feint, or a condition with it, are not read */
  if (/^(debilitating-)?sneak-attack$/.test(s) && (m = /(\d+)d(\d+) (?:(?:extra|additional) )?(?:precision )?damage to (?:(?:creatures|targets) (?:who|that) are )?off-?guard/i.exec(text))) { card.sneak = [+m[1], +m[2]]; yes("extra dice against an off-guard target");
    const more = [/increases to|due to/i.test(text) && "its extra dice after a Feint", s !== "sneak-attack" && "the condition it gives"].filter(Boolean); if (more.length) { p.verdict = "part"; p.why = `not played: ${more.join(", ")}`; } return p; }
  if (s === "pack-attack" && (m = /(\d+)d(\d+)(?: extra)? damage to (?:any )?creatures? (?:that's )?within (?:the )?reach of at least two/i.exec(text))) { card.pack = [+m[1], +m[2]]; return yes("extra dice when two allies reach the target"); }
  if (s === "slow" && /permanently slowed 1/i.test(text)) { card.actions = 2; return yes("two actions a turn"); }
  if (s === "all-around-vision") { card.flankable = false; return yes("can't be flanked"); }
  if (kind === "reaction") return no("reactions are tier 2");
  if (kind === "passive") return no(/^(telepathy|greater darkvision|low-light|.*sense|.*scent|.*vision|keen eyes)/i.test(name) ? "senses and speech don't matter in tier 1's lit, open fights" : /to all saves/i.test(name) ? "nothing in tier 1 asks for a save but a Trip's Reflex DC" : "no rule here reads it");
  return no("no rule here reads it");
}

/** A PF2e npc as a card. */
export function cardOf(npc, source = null) {
  const s = npc.system, traits = s.traits?.value ?? [], size = s.traits?.size?.value ?? "med", int = s.abilities?.int?.mod ?? null, guess = fromStatBlock({ traits, int }), sk = s.skills ?? {};
  const card = { name: npc.name, source, level: Number(s.details.level.value), ac: Number(s.attributes.ac.value), saves: { fortitude: s.saves.fortitude.value, reflex: s.saves.reflex.value, will: s.saves.will.value }, hp: Number(s.attributes.hp.max),
    speed: Number(s.attributes.speed?.value) || 0, otherSpeeds: (s.attributes.speed?.otherSpeeds ?? []).map(x => `${x.type} ${x.value}`), size, side: SIDE_OF[size] ?? 1, rank: Math.max(0, SIZES.indexOf(size)), perception: Number(s.perception?.mod) || 0, traits,
    mind: guess.mind.pick, discipline: guess.discipline.pick, iwr: readIwr(s.attributes), athletics: Number(sk.athletics?.base ?? s.abilities?.str?.mod) || 0,
    actions: 3, flankable: true, sneak: null, pack: null, strikes: [], powers: [], spells: [], role: null, heal: null };
  for (const i of npc.items ?? []) {
    if (i.type === "melee") { const id = i.flags?.pf2e?.linkedWeapon, r = readStrike(i, id ? npc.items.find(w => w._id === id) : null); card.strikes.push(...r.out); if (r.why.some(w => w.startsWith("reach 0"))) card.touch = true; card.powers.push({ name: i.name, kind: "strike", cost: 1, verdict: r.out.length ? r.why.length ? "part" : "played" : "not", why: r.why.length ? `not played: ${[...new Set(r.why)].join(", ")}` : "" }); }
    else if (i.type === "action") card.powers.push(readPower(i, card));
    else if (i.type === "spell") card.spells.push(i.name);
  }
  /* a follow-up that no Strike of its lists can never happen here */
  for (const p of card.powers) { const s = slug(p.name); if (p.kind !== "strike" && FOLLOW_UPS[s] && !card.strikes.some(x => x.effects.includes(s))) { p.verdict = "not"; p.why = "none of its Strikes lists it"; } }
  /* healing written only as a note beside its HP */
  for (const kind of ["regeneration", "fast healing", "void healing"]) { const note = String(s.attributes.hp.details ?? ""); if (new RegExp(kind, "i").test(note) && !card.powers.some(p => new RegExp(kind, "i").test(p.name))) card.powers.push({ name: kind[0].toUpperCase() + kind.slice(1), kind: "passive", cost: null, verdict: "not", why: `beside its HP: ${note}` }); }
  if (card.iwr.left.length) card.powers.push({ name: "Some immunities, weaknesses or resistances", kind: "passive", cost: null, verdict: "not", why: card.iwr.left.join(", ") });
  if (s.attributes.hardness) card.powers.push({ name: "Hardness", kind: "passive", cost: null, verdict: "not", why: "no rule here reads it" });
  return finish(card);
}
/** A hero stand-in as the same kind of card. */
export function heroCard(h) {
  const strikes = h.strikes.flatMap(s => { const r = readStrike({ name: s.name, system: { traits: { value: s.traits }, bonus: { value: s.bonus }, damageRolls: { a: { damage: s.damage, damageType: s.type } } } }); return r.out.map(o => ({ ...o, cost: s.actions ?? 1 })); });
  return finish({ name: h.name, pack: null, source: "stand-in", level: h.level, ac: h.ac, saves: h.saves, hp: h.hp, speed: h.speed, otherSpeeds: [], size: "med", side: 1, rank: 2, perception: h.perception, traits: h.traits, mind: null, discipline: null, iwr: readIwr(),
    athletics: 0, actions: 3, flankable: true, sneak: h.sneak ?? null, strikes, powers: [], spells: [], role: h.role, heal: h.heal ?? null });
}
function finish(card) {
  strikeIds(card.strikes.map(s => ({ slug: s.slug, ranged: s.ranged }))).forEach((id, k) => { card.strikes[k].id = id; });
  card.reach = Math.max(0, ...card.strikes.filter(s => !s.ranged).map(s => s.reach));   /* how far its longest melee Strike reaches: flanking, Pack Attack */
  /* Strikes made with one weapon that is thrown share one count, kept by the first of them. `kept`: it is also swung */
  card.strikes.forEach((s, k) => { if (s.ranged && s.thrown) { const same = x => x === s || (s.link ? x.link === s.link : s.kept && !x.ranged && x.name === s.name), first = card.strikes.findIndex(same); if (card.strikes.some(x => !x.ranged && same(x))) s.kept = true; if (s.stock >= 0) for (const x of card.strikes) if (same(x)) { x.pool = first; x.stock = s.stock; } } });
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
export const heroCards = () => HEROES.map(heroCard);
