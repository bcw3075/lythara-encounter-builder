/* Pure rules of table.mjs (0.87.10): no Foundry in here, so the unit tests read it. */
/** What to do about a creature of the other side, as things stand. tokHidden: hidden by the GM in Foundry; inFight: null (no fight), or its place in the turn order
    { hidden, mark, begun } (begun: false while the fight is only being set up; mark: null, "c" kept out of the players' order until seen, "s" shown once); seen: a hero sees it now; was: did one see it at the last look (undefined: never looked).
    In a fight whoever a hero sees is shown, once: hidden again by a GM after that, it stays hidden. Outside it only one that comes into sight (a door opened, a corner turned):
    a figure put down hidden in plain view is the GM's own wait, and stays it while a fight is only being set up. */
export function seenStep({ tokHidden = false, inFight = null, seen = false, was = undefined }) {
  if (inFight) {
    if (inFight.mark === "s") return null;
    if (seen && !(tokHidden && inFight.begun === false && was !== false)) return { token: tokHidden, order: inFight.hidden, mark: "s" };
    return inFight.mark === "c" ? null : { token: false, order: false, hide: !inFight.hidden, mark: "c" };
  }
  return tokHidden && seen && was === false ? { token: true, order: false, join: true } : null;
}
/** The creatures a hero's card still wants a save from: Toolbelt's rows with no result. toks: [{ id, uuid, npc }]. */
export function savesOwed(helper, toks) {
  const sets = Object.values(helper?.saveVariants ?? {}).filter(v => v?.statistic && Number.isFinite(Number(v.dc))); if (!sets.length) return [];
  const on = new Set(helper.targets ?? []);
  return toks.filter(t => t.npc && on.has(t.uuid) && !sets.some(v => v.saves?.[t.id]));
}
/** The cast card a damage card was rolled from: the newest card before it of the same spell that isn't a roll itself, or null. cards: oldest first, each { id, at, origin, type (the PF2e context's), cast, rows }. */
export const castBefore = (card, cards) => card?.type !== "damage-roll" || !card.origin ? null : cards.filter(m => m.id !== card.id && m.at <= card.at && m.origin === card.origin && (m.cast || m.rows) && (!m.type || m.type === "spell-cast")).at(-1) ?? null;
/** The creatures with a save already made on a card: Toolbelt moves those rows to the damage card about a second after it was made, longer on a slow page. */
export const savesMade = helper => [...new Set(Object.values(helper?.saveVariants ?? {}).flatMap(v => Object.keys(v?.saves ?? {}).filter(k => v.saves[k])))];
/** A hero's Strike or blast that hit one creature: whose HP it is, or null when it isn't for us (a spell, a miss, several targets, no attack rolled). f: flags.pf2e, rows: Toolbelt's targets. */
export function hitOn(f, rows = []) {
  const c = f?.context; if (c?.type !== "damage-roll" || !["success", "criticalSuccess"].includes(c.outcome)) return null;
  if (!["weapon", "melee", "shield", "action", "feat"].includes(f.origin?.type) || c.sourceType !== "attack") return null;
  const at = c.target?.token ?? null; if (rows.length > 1 || (rows.length === 1 && at && rows[0] !== at)) return null;   /* other creatures were marked on the card meanwhile: the table's own business */
  return at ?? rows[0] ?? null;
}
/** The cover a Take Cover gives against one creature: none against one right beside with nothing between them, else the level it took. */
export const besideCover = ({ bare, level }) => bare ? "none" : level;
