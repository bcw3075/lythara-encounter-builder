/* The rules the referee judges by, written apart from the module on purpose: it never imports from scripts/. Pure: no Foundry globals.
   Sources: Player Core on https://2e.aonprd.com/ (the page is named beside each rule). */

import { roundsIn } from "./rolled.mjs";
export const DEGREES = ["criticalFailure", "failure", "success", "criticalSuccess"];

/** Degree of success (Player Core pg. 401): 10 over or under the DC is a critical; a natural 20 is one better, a natural 1 one worse. */
export function degreeOf({ total, die, dc }) {
  let d = total >= dc + 10 ? 3 : total >= dc ? 2 : total <= dc - 10 ? 0 : 1;
  if (die === 20) d++; else if (die === 1) d--;
  return DEGREES[Math.max(0, Math.min(3, d))];
}
/** A face of the d20 that gives that degree, or null when none does. 2 to 19 first: a natural 1 or 20 also moves the degree by itself. */
export function faceFor(degree, mod, dc) {
  for (const f of [...Array(18).keys()].map(i => i + 2).sort((a, b) => Math.abs(a - 10.5) - Math.abs(b - 10.5)).concat([20, 1])) if (degreeOf({ total: f + mod, die: f, dc }) === degree) return f;
  return null;
}
/** The number the page's random source must give for a die of n faces to show f (Foundry: a high number rolls low). */
export const uniformFor = (f, n = 20) => 1 - (f - 0.5) / n;

/** Damage after immunity, weakness and resistance (Player Core pg. 408): each type on its own, the highest weakness and the highest resistance that apply. Answers
    null when an entry has an exception or a condition this can't read: then the referee says "can't judge", never "wrong". */
const PHYSICAL = ["bludgeoning", "piercing", "slashing", "bleed"], ENERGY = ["acid", "cold", "electricity", "fire", "sonic", "force", "vitality", "void"];
const applies = (type, dmg, traits) => type === "all-damage" || type === dmg || (type === "physical" && PHYSICAL.includes(dmg)) || (type === "energy" && ENERGY.includes(dmg)) || traits.includes(type);
export function afterIWR(instances, iwr = {}, traits = []) {
  const all = [...(iwr.immunities ?? []), ...(iwr.weaknesses ?? []), ...(iwr.resistances ?? [])];
  const PLAIN = new Set([...PHYSICAL, ...ENERGY, "physical", "energy", "all-damage", "poison", "mental", "spirit", "critical-hits", "precision"]);
  let sum = 0;
  for (const { type, total } of instances) {
    if (!(total > 0)) continue;
    for (const e of all) if ((e.exceptions?.length || e.doubleVs?.length) && applies(e.type, type, traits)) return null;
    /* "cold iron", "holy", "area damage" and the like may or may not apply: only a creature with such an entry is not judged */
    if (all.some(e => !PLAIN.has(e.type) && !isEffectWord(e.type) && !applies(e.type, type, traits))) return null;
    if ((iwr.immunities ?? []).some(e => applies(e.type, type, traits))) continue;
    const top = list => Math.max(0, ...(list ?? []).filter(e => applies(e.type, type, traits)).map(e => e.value ?? 0));
    sum += Math.max(0, total + top(iwr.weaknesses) - top(iwr.resistances));
  }
  return sum;
}
/* immunities to conditions and kinds of effect say nothing about damage */
const EFFECT_WORDS = ["paralyzed", "unconscious", "sleep", "death-effects", "disease", "bleed", "fatigued", "sickened", "drained", "doomed", "petrified", "healing", "nonlethal-attacks", "nonlethal", "visual", "auditory", "olfactory", "emotion", "fear-effects", "controlled", "confused", "blinded", "deafened", "dazzled", "prone", "grabbed", "restrained", "stunned", "slowed", "swarm-mind", "polymorph", "possession", "magic", "enfeebled", "clumsy", "stupefied", "fascinated", "off-guard", "critical-hits", "precision", "death", "curse", "inhaled", "grappled", "illusion", "object-immunities", "trip", "swarm-attached", "auditory", "area-damage", "splash-damage"];
const isEffectWord = t => EFFECT_WORDS.includes(t) && t !== "area-damage" && t !== "splash-damage";

/** Actions a creature has at the start of its turn (Player Core pg. 435, 445): 3, one more when quickened, less the larger of slowed's value and stunned's. */
export function actionsAtStart(conds) {
  const v = s => Math.max(0, ...conds.filter(c => c.slug === s).map(c => c.value ?? 1));
  if (["paralyzed", "unconscious", "petrified"].some(s => conds.some(c => c.slug === s))) return 0;
  return Math.max(0, 3 + (v("quickened") ? 1 : 0) - Math.max(v("slowed"), v("stunned")));
}
/** A creature that is always slowed by its own nature has it in its text and no condition on its sheet ("A zombie is permanently Slowed 1"). items: as itemsOf gives them. */
export const alwaysSlowed = items => { const v = Object.values(items ?? {}).map(i => Number(String(i.html ?? "").replace(/<[^>]+>/g, " ").split(/[.;]\s/).filter(t => !/\btarget|\bcreatures? that\b|\bfail|\bsuccess/i.test(t)).map(t => /\bis permanently\b[^:]{0,120}?\bslowed\s*(\d)/is.exec(t)?.[1]).find(Boolean) ?? 0)); const n = Math.max(0, ...v); return n ? [{ slug: "slowed", value: n }] : []; };
/** The degree of a Strike after a shield raised against it (Reactive Shield): its owner's AC was 2 higher. */
export const shieldedDegree = m => { const die = m.rolls?.[0]?.dice?.find(d => d.faces === 20)?.results?.[0]; return die == null || m.dc == null ? m.outcome : degreeOf({ total: m.rolls[0].total, die, dc: m.dc + Math.max(0, 2 - coverIn(m.options)) }); };
/** The circumstance bonus from cover already in a Strike's DC, by its card. */
const coverIn = (options = []) => Math.max(0, ...options.map(o => Number(/cover-bonus:(\d+)$/.exec(o)?.[1] ?? 0)));
/** The multiple attack penalty on the nth attack of a turn, counting from 0 (Player Core pg. 402). */
/** Does step p begin without a press and without a pause, straight after the one before it: the next part of one power, or what follows an order or a word? */
export const runsOn = (steps, p) => !!steps?.[p] && (["order", "say"].includes(steps[p - 1]?.do) || !!steps[p].power && !steps[p].power.first && steps[p - 1]?.power?.of === steps[p].power.of);
/** One press that ran more than one part of a power (0.75.0), told apart: `cuts` are the moments the fight's record said a part was over ({ pos, t, mark, snap }).
    Returns the parts before the last; S itself becomes the last. S.from: where its events begin on the tape, which `mark` counts on. */
export function splitParts(S, cuts, steps, log = {}, want = []) {
  const out = [], all = S.events, asked = S.asked ?? [], copy = x => JSON.parse(JSON.stringify(x ?? null)); let i = S.i, before = S.before, mark = S.from, t = -Infinity;
  for (const c of cuts) { out.push({ ...S, i, step: copy(steps[i]), before, after: c.snap, from: mark, events: all.slice(mark - S.from, c.mark - S.from), asked: asked.filter(a => a.t >= t && a.t < c.t), claim: copy(log?.[i]), want: want?.[i] || null, state: "ready", pos: c.pos, note: null, said: null, stall: undefined, newRequest: false, dice: null, faces: {}, part: true }); i = c.pos; before = c.snap; mark = c.mark; t = c.t; }
  if (out.length) Object.assign(S, { i, step: copy(steps[i]), before, events: all.slice(mark - S.from), from: mark, asked: asked.filter(a => a.t >= t), claim: copy(log?.[i]), want: want?.[i] || null });
  return out;
}
/** Feet a move really went, along its way by the 5-10 count (Player Core, moving on a grid), or straight from where it began. */
export function feetMoved(step, from, to, straight = false) {
  const way = step?.route ?? [], end = way.findIndex(q => q.join() === to.join()), far = ([a, b], [c, d]) => { const x = Math.abs(a - c), y = Math.abs(b - d); return 5 * (Math.max(x, y) + Math.floor(Math.min(x, y) / 2)); };
  if (straight || end < 0) return far(from, to); let feet = 0, odd = false;
  for (let k = 1; k <= end; k++) { const both = way[k][0] !== way[k - 1][0] && way[k][1] !== way[k - 1][1]; feet += both && odd ? 10 : 5; if (both) odd = !odd; } return feet;
}
/** Ferocity and its kin: a blow that would have ended it left it at 1 hit point, one more wounded (0.75.0 does it by itself). want: what the blow should have taken. */
export const keptUp = (a, z, want) => { const w = t => t.conds.find(c => c.slug === "wounded")?.value ?? 0; return z.hp === 1 && want >= a.hp + a.temp && w(z) === w(a) + 1; };
/* "spell-effect-runic-weapon" on the sheet and on the roll: a rune put on by a spell is an item bonus (Runic Weapon, 0.78.0) */
const bare = s => String(s ?? "").replace(/^(?:spell-)?effect-/, "");
/** What an effect on the attacker gives its attack, by PF2e's own list of the modifiers: a named bonus whose effect is really on it ("Take Them Down!", +1 status). */
export const fromEffects = (mods, effects) => ["status", "circumstance", "item"].reduce((sum, type) => sum + Math.max(0, ...(mods ?? []).filter(([slug, n, t]) => t === type && n > 0 && n <= 3 && (effects ?? []).some(e => bare(e.slug) === bare(slug))).map(m => m[1])), 0);   /* bonuses of one type don't add up, and more than 3 is no effect's */
export const mapOf = (n, agile) => n <= 0 ? 0 : n === 1 ? (agile ? -4 : -5) : (agile ? -8 : -10);

/** Penalties to a melee or ranged attack roll from the attacker's own conditions: frightened and sickened (all checks), prone -2, enfeebled for a Strength attack,
    clumsy for a Dexterity one. The two status penalties don't add: the worst counts. */
/** The most one run may spend on the module's own thinking (the API route), in dollars. Rhea, 2026-12-25: tests may use the module as normal, reviewing and judging never
    go through the API. A larger batch needs its price told first, and then a change of this line. 3 since 2026-12-28 (it was 2): one fight of four thinking monsters to its end; the proof of the natures has $12 in all. */
export const PAID_MOST = 3;
/** Feet between two creatures of a snapshot, from their nearest squares, every second diagonal counting 10 (Player Core, Grid Movement). */
export function feetApart(a, b) { const gap = n => Math.max(0, a.sq[n] < b.sq[n] ? b.sq[n] - a.sq[n] - (a.w ?? 1) + 1 : a.sq[n] - b.sq[n] - (b.w ?? 1) + 1), x = gap(0), y = gap(1), d = Math.min(x, y); return 5 * (Math.max(x, y) + Math.floor(d / 2)); }
export function attackPenalty(conds, { ranged = false, finesse = false } = {}) {
  const v = s => conds.find(c => c.slug === s)?.value ?? 0, status = [v("frightened"), v("sickened"), ranged || finesse ? 0 : v("enfeebled"), ranged ? v("clumsy") : 0];
  return { penalty: Math.max(...status) + (conds.some(c => c.slug === "prone") ? 2 : 0), sure: !(finesse && (v("clumsy") || v("enfeebled"))) };
}
/** Everything that makes a creature off-guard to an attacker (Player Core pg. 443), or lowers its AC. */
export const OFF_GUARD = ["off-guard", "prone", "grabbed", "restrained", "paralyzed", "unconscious", "blinded", "confused"];
export function acStatus(conds) { const v = s => conds.find(c => c.slug === s)?.value ?? 0; return Math.max(v("frightened"), v("sickened"), v("clumsy")) + (conds.some(c => c.slug === "unconscious") ? 4 : 0); }

/** What the end of its own turn does to a creature's conditions: frightened 1 less (Player Core pg. 444). */
export const frightenedAfter = n => Math.max(0, n - 1);

/** What a stat block's text says each degree does: { criticalSuccess: { conditions: [{ slug, value }], none }, ... }, read from its own HTML. `sure` is false where
    a link sits in a sentence with a condition ("if", "unless"), which a reader has to judge. `names`: the conditions' ids and names. */
export function readText(html, names = {}) {
  const t = String(html ?? "").replace(/\s+/g, " "), out = { degrees: {}, sure: true, links: [] };
  const marks = [...t.matchAll(/<strong>\s*(Critical Success|Success|Failure|Critical Failure)\s*<\/strong>/gi)];
  const links = s => [...s.matchAll(/@UUID\[Compendium\.pf2e\.conditionitems\.(?:Item\.)?([^\]]+)\](?:\{([^}]*)\})?/g)].map(m => {
    const words = m[2] ?? names[m[1]] ?? m[1], n = /(\d+)\s*$/.exec(words), name = words.replace(/\s*\d+\s*$/, "");
    const from = Math.max(s.lastIndexOf(". ", m.index), s.lastIndexOf("<p>", m.index), 0), to = s.indexOf(". ", m.index) < 0 ? s.length : s.indexOf(". ", m.index), sentence = s.slice(from, to);
    return { slug: slugOf(name), value: n ? Number(n[1]) : null, rounds: roundsIn(sentence), sure: !/\b(if|unless|already|no longer|immune|instead|until it|can't|while|or)\b/i.test(sentence.replace(/<[^>]+>/g, "")) };
  });
  for (const [i, m] of marks.entries()) { const key = camel(m[1]), part = t.slice(m.index + m[0].length, marks[i + 1]?.index ?? t.length).split(/<hr|<h[1-6]/)[0]; out.degrees[key] = { conditions: links(part), text: part.replace(/<[^>]+>/g, "").trim(), asBefore: /as (?:success|failure|critical)/i.test(part) }; }
  out.links = links(marks.length ? t.slice(0, marks[0].index) : t);
  return out;
}
const camel = s => s.replace(/^C/, "c").replace(/^S/, "s").replace(/^F/, "f").replace(/ /g, "");
export const slugOf = s => String(s ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** A repeatable source of numbers (mulberry32), and one seed out of several keys, so what one turn draws doesn't move what the next one does. */
export function seeded(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** A creature's conditions: its own items, and an Immobilized that an effect only holds in memory (PF2e's critical Tangle Vine: no item, yet it can't move). One that a grab brings along isn't told apart from the grab. */
export function condsOf(a) { const own = [...(a.itemTypes?.condition ?? [])]; if (own.some(c => ["grabbed", "restrained", "immobilized"].includes(c.slug))) return own; const held = [...(a.conditions ?? [])].find(c => c.slug === "immobilized" && c.inMemoryOnly); return held ? [...own, { id: "memory-immobilized", slug: "immobilized", system: { value: { value: null } }, flags: {} }] : own; }
export const mix = (...keys) => { let h = 2166136261; for (const c of keys.join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** The cards of one span. A save written on the card that asked it (a "save" on the tape) counts as one too, unless a message of its own says the same. */
export function cardsOf(span, msgs) {
  const events = span?.events ?? [], cards = events.filter(e => e.k === "msg").map(e => msgs[e.id]).filter(Boolean), used = new Set();
  for (const e of events) if (e.k === "save") { const twin = cards.find(m => !used.has(m) && m.type === "saving-throw" && m.token === e.token && m.outcome === e.degree && (m.dc == null || e.dc == null || m.dc === e.dc) && (m.rolls[0]?.total ?? e.total) === (e.total ?? m.rolls[0]?.total)); if (twin) { used.add(twin); continue; }
    const own = { type: "saving-throw", token: e.token, dc: e.dc, outcome: e.degree, mods: [], text: "", rolls: [{ total: e.total }] }; used.add(own); cards.push(own); }
  return cards;
}
/** What a stranger's sheet holds in a fight: what it has in hand already, else its first weapon and, with a hand free, its shield. */
export function grip(list) { const inHand = list.filter(x => x.held); if (inHand.some(x => !x.shield)) return Object.fromEntries(inHand.map(x => [x.slug, x.held])); const w = list.find(x => !x.shield), sh = list.find(x => x.shield); return { ...(w ? { [w.slug]: w.hands } : {}), ...(sh && w?.hands !== 2 ? { [sh.slug]: 1 } : {}) }; }

/* ---------- whose token is it ---------- */
/** What the tester put on the board itself carries this mark ("monster" or "hero"). */
export const oursToken = t => ["monster", "hero"].includes(t.flags?.world?.bench);
/** The tokens a new board has no use for (creatures, heroes who aren't at this table, a hero whose sheet is gone), told apart: `gone`, the tester's own, may be deleted;
    `strays`, somebody else's, never are. One that stands in the open would be seen and fought, so it stops the run; a hidden one is left where it is. */
export function clearing(tokens, seated) {
  const at = new Set(seated), spare = tokens.filter(t => !at.has(t.actorId) && (!t.actor || t.actor.type === "npc" || t.actor.type === "character" && !!t.actor.flags?.world?.bench)), strays = spare.filter(t => !oursToken(t));
  return { gone: spare.filter(oursToken).map(t => t.id), strays: strays.map(t => t.id), stop: strays.some(t => !t.hidden) ? `on the board and not the tester's: ${strays.filter(t => !t.hidden).map(t => t.name).join(", ")}. Hide them or take them off first` : null };
}
