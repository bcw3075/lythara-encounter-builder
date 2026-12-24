/* Conditions that take a monster's choices away (0.75.0): Fleeing and Confused (Player Core pg. 444 and 443). The module holds a plan to them, so the
   thinker can't spend a frightened creature's turn on a Strike, nor aim a confused one's at the foe it would rather hit. Pure.
   Fleeing: "you must spend each of your actions trying to escape the source of the fleeing condition as expediently as possible ... You can't Delay or Ready
   while fleeing." Confused: "You use all your actions to Strike or cast offensive cantrips, though the GM can have you use other actions to facilitate
   attack, such as draw a weapon, move so that a target is in reach, and so forth. Your targets are determined randomly by the GM." */
const GOES = ["stride", "step", "crawl", "fly", "swim", "climb", "burrow", "flee"];
/** Why a step can't be done by a fleeing creature, or null. f: { from: label or null }. was, will: feet from what it flees, before and after a move (null: not known). */
export function fleeBar(step, f, { ability = null, was = null, will = null } = {}) {
  if (!f) return null;
  if (GOES.includes(step.do)) return f.from && was != null && will != null && will < was ? `{they} {is|are} fleeing, and that ends nearer to ${f.from} (${will} ft) than where {they} {stands|stand} (${was} ft). Move away from ${f.from}.` : null;
  if (["stand", "release", "say", "none"].includes(step.do) || (step.do === "interact" && step.door)) return null;
  if (step.do === "ability" && (ability?.id === "escape" || (ability?.traits ?? []).includes("move"))) return null;
  return `{they} {is|are} fleeing: every action goes on getting away${f.from ? ` from ${f.from}` : ""} (a move, Stand, Escape or opening a door in the way), so {they} can't do that.`;
}
/** Why a step can't be done by a confused creature, or null. c: { target: label or null }. was, will: feet from that target; ready: a Strike that would reach it now. */
export function confusedBar(step, c, { ability = null, spell = null, was = null, will = null, ready = null } = {}) {
  if (!c) return null;
  const at = c.target;
  if (step.do === "none") return at && ready ? `{they} {is|are} confused and ${at} is in reach of {their} ${ready}: Strike ${at}.` : null;
  if (!at) return "{they} {is|are} confused with no one {they} can attack, so {their} actions are wasted: one step { \"do\": \"none\" }.";
  if (step.do === "strike") return step.target === at ? null : `{they} {is|are} confused: the module rolled ${at} as the creature {they} {attacks|attack} this turn, friend or foe, so a Strike can only go at ${at}.`;
  if (step.do === "spell") return step.target === at && spell?.damaging && (spell.traits ?? []).includes("cantrip") ? null : `{they} {is|are} confused: the only spells {they} can cast are cantrips that deal damage, at ${at}.`;
  if (GOES.includes(step.do) && step.do !== "flee") return was != null && will != null && will >= was ? `{they} {is|are} confused, and a move must bring {them} nearer to ${at} to attack: that square is ${will} ft away, and {they} {stands|stand} ${was} ft away.` : null;
  if (["stand", "draw", "release"].includes(step.do) || (step.do === "interact" && (step.door || step.reload)) || (step.do === "ability" && ability?.id === "escape")) return null;
  return `{they} {is|are} confused: every action goes on attacking ${at} (a Strike, a damaging cantrip, or a move, Stand or draw that brings {them} to it), so {they} can't do that.`;
}
/** Whom a confused creature could be rolled to attack: those within `near` feet, else the nearest one; the standing before the fallen. list: [{ id, feet, down }] */
export function confusedChoices(list = [], near = 0) {
  const up = list.some(x => !x.down) ? list.filter(x => !x.down) : list, close = up.filter(x => x.feet <= near), by = (a, b) => a.feet - b.feet || (a.id < b.id ? -1 : 1);
  return close.length ? close.sort(by) : [...up].sort(by).slice(0, 1);
}
