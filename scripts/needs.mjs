/* What a power requires (0.75.0): its Requirements line read into a few states the module can check, the rest left as words. Before this the thinker was told
   "the module can't read them", and a power used without its requirement went to the GM's screen as a card nobody should have had to turn down. Pure.
   needsOf: null with no Requirements line ("the requirements of the Disarm action" in a sentence is none) and no hold in its first sentence (`gripOf`), else { text, needs, sure }. Every need in it must hold; sure only when the whole sentence was read. */
const SIZES = ["tiny", "small", "medium", "large", "huge", "grg"], SIZE = "tiny|small|medium|large|huge";
const HAS = "(?:has|have|must have)", THEIR = "(?:its|their|his|her)", LAST = "(?:last|previous|most recent) action(?: this turn)?";
const rows = [
  /* a creature it has in its grip */
  [new RegExp(`^${HAS} (?:a|at least one) (?:(living) )?(?:(${SIZE}) or smaller )?creature (?:grabbed|restrained)(?: or restrained)?(?: (?:in|with|by) (?:one of )?${THEIR} [\\w ]+)?$`), m => held(m[2], m[1])],
  [/^has grabbed a creature$/, () => held()],
  [/^begins its turn with a target its size or smaller grabbed$/, () => ({ ...held(), mySize: true, start: true })],
  /* what it did just before */
  [new RegExp(`^(?:(?:${THEIR}|the) )?${LAST} was a successful (?:([\\w' -]+?) )?strike$`), m => struck(m[1])],
  [new RegExp(`^(?:${THEIR} )?${LAST} was a (?:([\\w' -]+?) )?strike that (?:hit|dealt damage(?: to ${THEIR} target)?|damaged (?:${THEIR} opponent|an? (?:(living) )?(?:creature|opponent)))$`), m => struck(m[1], m[2])],
  [new RegExp(`^(?:hit|damaged)(?: an? (?:(living) )?creature)? with an? ([\\w' -]+?) strike (?:on|during) ${THEIR} ${LAST}$`), m => struck(m[2], m[1])],
  [new RegExp(`^(?:${THEIR} )?${LAST} was to cast a spell$`), () => ({ k: "lastCast" })],
  [/^(?:hasn't|has not) acted yet(?: on)? this turn$/, () => ({ k: "fresh" })],
  /* its hands */
  [/^(?:has|have|must have) (?:a free hand|a hand free|one hand free)$/, () => ({ k: "hands", n: 1 })],
  [/^(?:has|have|must have) (?:both hands free|two free hands|nothing in (?:its|their) hands)$/, () => ({ k: "hands", n: 2 })],
  [new RegExp(`^(?:is|are) (?:wielding|holding) (?:an?|${THEIR}) ([\\w' -]+?)(?: in two hands)?$`), m => ({ k: "holds", w: m[1] })],
  [new RegExp(`^has (?:${THEIR}|an?) ([\\w'-]+) in hand$`), m => ({ k: "holds", w: m[1] })],
  /* where and how it is */
  [/^is adjacent to (?:at least one enemy|a foe|an enemy)$/, () => ({ k: "adjFoe" })],
  [/^is prone$/, () => ({ k: "prone" })],
];
const held = (size, living) => ({ k: "held", ...(size ? { size } : {}), ...(living ? { living: true } : {}) });
const struck = (said, living) => { const [, kind, w] = /^(?:(melee|ranged)\b ?)?(.*)$/.exec(said ?? ""); return { k: "lastStrike", ...(kind ? { kind } : {}), ...(w ? { w } : {}), ...(living ? { living: true } : {}) }; };
const VERBS = "has|have|must have|is|are|begins|hit|damaged|hasn't";
/** A hold said in the effect, with no Requirements line (a leopard's Maul: "makes two claw Strikes against a creature it has Grabbed"; found live, 2026-12-24).
    Only the first sentence, and only when nothing else would do ("or that is otherwise Immobilized", "itself or an incorporeal creature"). */
function gripOf(text) {
  const first = String(text ?? "").replace(/\s+/g, " ").replace(/^.*?\bEffect\b:?\s*/, "").split(/\.(?:\s|$)/)[0], m = /\b(?:an?|up to \w+) creatures? (?:it has|they have) (?:grabbed|restrained)(?: or restrained)?\b(?!,? or\b)/i.exec(first);
  return m && !/\b(?:or|can|may|without|including|bonus)\b/i.test(first.slice(0, m.index)) ? { text: m[0], needs: [held()], sure: true } : null;
}
export function needsOf(text) {
  const m = /\bRequirements?\b:?\s*([^\n]*)/.exec(String(text ?? "")); if (!m) return gripOf(text);
  const line = m[1].replace(/\s+/g, " ").trim().replace(/[.;\s]+$/, ""); if (!line) return null;
  const low = line.toLowerCase().replace(/[’‘]/g, "'"), needs = []; let sure = true;
  /* "A creature is Grabbed or Restrained by the drover's lasso": the grip told from the other side */
  const grip = new RegExp(`^an? (?:(${SIZE}) or smaller )?creature is (?:grabbed|restrained)(?: or restrained)? (?:in|by) the [\\w' -]+$`).exec(low);
  if (grip) return { text: line, needs: [held(grip[1])], sure: true };
  /* one creature's states joined with "and"; an "or" between them is never taken apart */
  for (const [n, part] of low.split(new RegExp(`,? and (?=(?:${VERBS}) )`)).entries()) {
    /* the subject: "the great white shark ", "the farmer's " */
    const said = n ? part : part.replace(new RegExp(`^(?:(?:the|an?) )?[\\w' -]+?(?: (?=(?:${VERBS}) )|'s (?=(?:last|previous|most recent) action))`), "");
    let got = null; for (const [re, make] of rows) { const x = re.exec(said); if (x) { got = make(x); break; } }
    if (got && !(got.k === "holds" && /\b(?:and|or|one|single)\b/.test(got.w))) needs.push(got); else sure = false;
  }
  return { text: line, needs: / or (?!restrained|smaller)/.test(low) && !sure ? [] : needs, sure: sure && needs.length > 0 };
}
/** The same for one creature: holding a thing none of its Strikes is made with ("a lit lantern") can't be checked, so it is left as words. names: its Strikes. */
export const needsFor = (read, names = []) => !read ? null : { ...read, sure: read.sure && read.needs.every(n => n.k !== "holds" || names.some(x => named(n.w, x))) };
const named = (word, name) => ` ${String(name ?? "").toLowerCase().replace(/[^a-z0-9']+/g, " ")} `.includes(` ${word} `);
const rank = cat => SIZES.indexOf({ sm: "small", med: "medium", lg: "large", gargantuan: "grg" }[cat] ?? cat);
/** What in a power's requirements doesn't hold, in words for the refusal, or null. Only what is known to be false counts: anything else stays the
    thinker's to meet. facts: last (what it did just before, as `checkPlan` keeps it: hit null for a Strike not rolled yet), strikes ({ id, name, inHand }), holding
    (names of what it holds), freeHands, nearFoe (one it fights within 5 ft), prone, target (the creature named: held, cat, undead, notLiving, flat, name,
    maybeHeld: grabbed by nobody known), grips (every creature it holds), maybe (those it may hold), gripsNow (a Grab earlier in this plan went at that target), me ({ cat }). */
export function needsUnmet(read, facts = {}) {
  for (const n of read?.needs ?? []) { const why = unmet(n, facts); if (why) return why; }
  return null;
}
const LIVING = t => !t?.undead && !t?.notLiving;
function unmet(n, f) {
  const seen = t => !((t.flat ?? 0) >= 11), small = (t, size) => !seen(t) || rank(t.cat) < 0 || rank(t.cat) <= rank(size);   /* a hidden creature's size isn't its to know */
  if (n.k === "held") {
    if (f.target && !f.target.ally ? f.target.maybeHeld : (f.maybe ?? []).length) return null;   /* the GM put Grabbed on it by hand */
    if (f.gripsNow) return n.start ? "{they} must have held {their} target since {their} turn began" : null;
    const size = n.size ?? (n.mySize ? f.me?.cat : null), fits = t => t.held && (!size || small(t, size)) && (!n.living || LIVING(t));
    if (f.target && !f.target.ally ? fits(f.target) : (f.grips ?? []).some(fits)) return null;
    const t = f.target?.held ? f.target : (f.grips ?? []).find(x => x.held);
    return !t ? `{they} {has|have} no hold on ${f.target && !f.target.ally ? f.target.name : "anyone"}` : n.living && !LIVING(t) ? `${t.name} isn't living` : `${t.name} is too big`;
  }
  if (n.k === "lastStrike") {
    const l = f.last, s = l?.do === "strike" ? (f.strikes ?? []).find(x => x.id === l.item) : null;
    if (!l) return "{they} {has|have} done nothing yet this turn";
    if (l.do !== "strike") return `{their} last action wasn't a Strike`;
    if ((n.kind && (n.kind === "ranged") !== !!l.ranged) || (n.w && s && !named(n.w, s.name))) return `{their} last action was a ${s?.name ?? "different"} Strike`;
    if (l.hit === false) return "{their} last Strike didn't hit";
    return n.living && l.living === false ? "the creature {they} hit isn't living" : null;
  }
  if (n.k === "lastCast") return f.last?.do === "spell" ? null : "{their} last action wasn't to Cast a Spell";
  if (n.k === "fresh") return f.last ? "{they} {has|have} acted already this turn" : null;
  if (n.k === "hands") return f.freeHands == null || f.freeHands >= n.n ? null : n.n > 1 ? "{their} hands aren't both free" : "{they} {has|have} no hand free";
  if (n.k === "holds") {
    if ((f.holding ?? []).some(x => named(n.w, x)) || (f.strikes ?? []).some(s => s.inHand && named(n.w, s.name))) return null;
    return (f.strikes ?? []).some(s => named(n.w, s.name)) ? `{their} ${n.w} isn't in {their} hands` : null;   /* a thing the sheet doesn't list as a Strike: nothing is known */
  }
  if (n.k === "adjFoe") return f.nearFoe ? null : "no enemy {they} {perceives|perceive} is next to {them} then";
  return n.k === "prone" && !f.prone ? "{they} {isn't|aren't} prone" : null;
}
