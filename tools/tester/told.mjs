/* Was it told (table check T-5)? Each fact a GM would weigh, read twice for every turn a fight kept: from the world's snapshot as the turn began, and from the packet
   the thinker got. Counted: how often the world had it, and how often the packet said it. Pure. Whether a thinker uses what it is told is another question. */
import { feetBetween } from "./thinker.mjs";
const SIZE = { 1: "med", 2: "lg", 3: "huge", 4: "grg" }, words = x => JSON.stringify(x ?? "").toLowerCase();
const foes = (T, p) => (p.perceived ?? []).map(x => ({ p: x, t: Object.values(T.start.tokens).find(t => t.side === "party" && t.sq.join() === x.square?.join()) })).filter(x => x.t);
/* an aim is worked out for an area that harms, and only where a foe can be caught in it */
const num = x => Number(/\d+/.exec(typeof x === "string" ? x : x?.shape ?? "")?.[0] ?? 0), reachOf = a => num(a.range ?? (a.area?.range == null ? null : String(a.area.range))) + num(a.area);
const say = slug => new RegExp(slug.replace(/-/g, "[- ]"));
/** each: (turn, packet) -> [[in the world, in the packet, what]], one entry a thing it could be told */
export const FACTS = [
  { id: "its own conditions", each: (T, p) => T.start.tokens[T.who].conds.filter(c => !["off-guard", "immobilized"].includes(c.slug)).map(c => [true, say(c.slug).test(words(p.you.conditions)), c.slug]) },
  { id: "a foe's conditions", each: (T, p) => foes(T, p).flatMap(({ p: x, t }) => t.conds.filter(c => ["prone", "grabbed", "restrained", "frightened", "sickened", "blinded", "stunned", "unconscious", "persistent-damage"].includes(c.slug)).map(c => [true, say(c.slug).test(words(x)), c.slug])) },
  { id: "who is down", each: (T, p) => foes(T, p).filter(({ t }) => t.hp <= 0).map(({ p: x }) => [true, /down|dead|dying|unconscious/.test(words(x)), x.healthWord]) },
  { id: "a foe's raised shield", each: (T, p) => foes(T, p).filter(({ t }) => t.shield?.raised).map(({ p: x }) => [true, /shield[^,"]*(raised|up)|raised[^,"]*shield/.test(words(x)), words(x.gear)]) },
  { id: "its own raised shield", each: (T, p) => T.start.tokens[T.who].shield?.raised ? [[true, /up already|raised/.test(words((p.you.abilities ?? []).find(a => a.id === "raise-a-shield")) + words(p.you.conditions)), ""]] : [] },
  { id: "how far each foe is", each: (T, p) => foes(T, p).map(({ p: x, t }) => { const m = T.start.tokens[T.who], d = feetBetween({ square: m.sq, size: SIZE[m.w] }, { square: t.sq, size: SIZE[t.w] }); return [true, x.distance === d, `${x.label}: ${x.distance}, really ${d}`]; }) },
  { id: "the best aim of an area", each: (T, p) => [...(p.you.abilities ?? []), ...(p.you.spells ?? [])].filter(a => a.area && (a.save || a.damage || a.baseDamage) && !a.recharging && a.usesLeft !== 0 && (p.perceived ?? []).some(x => x.distance <= reachOf(a))).map(a => [true, !!a.bestAims?.length, a.id]) },
  { id: "that it is held", each: (T, p) => T.start.tokens[T.who].conds.some(c => ["grabbed", "restrained"].includes(c.slug)) ? [[true, /grabbed|restrained/.test(words(p.you.conditions)), ""]] : [] },
  /* "together" (0.82.0): a friend who fell is "gone", one still up is "struck"; and the flank named for the shared foe is one of the squares offered for it */
  { id: "which friends at the shared foe have fallen", each: (T, p) => ["struck", "gone"].flatMap(k => (p.together?.[k] ?? []).map(l => { const t = T.start.tokens[T.subs?.[0]?.labels?.[l]]; return [!!t, (k === "gone") === (!!t?.dead || t?.hp <= 0), `${l} under ${k}`]; })) },
  { id: "the shared foe's flank", each: (T, p) => { const l = (p.flank?.squares ?? []).filter(s => s.foe === p.together?.go); return l.length || p.together?.flank ? [[true, l.some(s => s.to.join() === p.together.flank?.join()), `${p.together.go}: ${p.together.flank}`]] : []; } }
];
export function toldOf(recs) {
  const out = Object.fromEntries(FACTS.map(f => [f.id, { had: 0, told: 0, missed: [] }])); let packets = 0;
  for (const rec of recs) for (const T of rec.turns ?? []) { if (!T.packet || !T.start?.tokens?.[T.who]) continue; packets++; for (const f of FACTS) for (const [had, told, what] of f.each(T, T.packet)) { if (!had) continue; const o = out[f.id]; o.had++; if (told) o.told++; else if (o.missed.length < 20) o.missed.push(`${rec.id}@${T.n}: ${what}`); } }
  return { packets, facts: out };
}
