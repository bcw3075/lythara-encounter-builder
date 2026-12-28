/* The party's reactions to a blow the GM plays by hand (0.77.0): what a chat card is, whom it concerns, and what the strip on it says. Pure: no Foundry
   globals, so the unit tests run it in Node. The part that asks and applies is fight.mjs's `onHandCard` and what it calls. */

import { goneWords } from "./react.mjs";
/** Which moment a monster's card is, or null. type: PF2e's context type; casting: an actual cast, not a spell only shown; degree: 0 to 3 of an attack;
    total: of a damage roll; heals: the roll only heals; reroll: a second roll of the same attack, whose question was asked at the first. */
export function handMoment({ type = null, casting = false, degree = null, total = 0, heals = false, reroll = false } = {}) {
  if (type === "attack-roll") return degree >= 2 && !reroll ? "attack" : null;   /* a miss has nothing to answer */
  if (type === "damage-roll") return total > 0 && !heals ? "damage" : null;
  return casting ? "cast" : null;
}
/** The player's sentence for a reaction that raises AC, and the GM's: the roll is on the table already, so it says "hits", and never whether the bonus is enough. */
export const handHitWords = ({ who = "A creature", spell = false, reaction = "", whom = null } = {}) => `${who}'s ${spell ? "spell attack" : "Strike"} hits ${whom ?? "you"} as rolled. React with ${reaction}?`;
/** What part of a rolled amount a creature takes after a basic save (PF2e's own names for the results), 1 when there was no such save. */
export const basicShare = success => ({ criticalSuccess: 0, success: 0.5, failure: 1, criticalFailure: 2 })[success] ?? 1;
/** The same of a spell attack: by the attack's own result, and whether the damage was rolled as a critical's. */
export const attackShare = (degree, crit = false) => degree < 2 ? 0 : (degree === 3 ? 2 : 1) / (crit ? 2 : 1);
/** The newest finished question about this very attack, whose answers its damage still has to follow: [id, request] or null.
    at: { tokenId, by (whom it hit), item, round, turn } */
export function attackBefore(requests = {}, at = {}) {
  return Object.entries(requests).filter(([, r]) => r?.reaction?.hand === "attack" && !r.reaction.used && r.tokenId === at.tokenId && r.reaction.by === at.by && (r.reaction.item ?? null) === (at.item ?? null) && r.round === at.round && r.turn === at.turn)
    .sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0))[0] ?? null;
}
/** Older questions about the same attack (this monster, creature and weapon, this turn) whose damage never came: a new attack roll ends them, so the next damage card can't take
    their answers for its own. The ids. */
export const staleAttacks = (requests = {}, at = {}) => { const out = [], left = { ...requests }; for (let x; (x = attackBefore(left, at));) { out.push(x[0]); delete left[x[0]]; } return out; };
/** This spell was countered when it was cast this turn: [id, request] or null. at: { tokenId, item, round, turn } */
export const counteredBefore = (requests = {}, at = {}) => { const last = Object.entries(requests).filter(([, r]) => r?.reaction?.hand === "cast" && !r.reaction.used && at.item && r.tokenId === at.tokenId && r.reaction.item === at.item && r.round === at.round && r.turn === at.turn)
  .sort((a, b) => (b[1].at ?? 0) - (a[1].at ?? 0))[0]; return last?.[1].reaction.countered ? last : null; };
/** What a hand question's record says of itself on Monster Turns and in the History. */
export const handLine = ({ monster = "A monster", hand = "attack", name = null, target = null } = {}) => hand === "cast" ? `${monster} casts ${name ?? "a spell"}, played by you.` : `${monster}'s ${name ?? "attack"}${target ? ` ${hand === "damage" ? "hurts" : "hits"} ${target}` : ""}, played by you.`;
/** The strip on a held card the runner's page hasn't looked at (0.79.0): the way out that used to be a reload of that page. itself: once let go, the Conditions Manager puts the
    damage on; else the card's own buttons do. */
export const heldStrip = ({ runner = "The account that runs monster turns", itself = true } = {}) => ({ lock: false, lines: [`${runner} hasn't looked at this card yet, so its damage waits. That page may be frozen: load it again if this goes on. ${itself ? "Don't wait puts the damage on now, with nobody asked for a reaction." : "After Don't wait, use the card's own damage buttons."}`],
  buttons: [{ do: "letgo", label: "Don't wait", title: "Go on without the party's reactions to this damage" }] });
/** The strip on the card: { lock (PF2e's own damage buttons wait), lines, buttons: [{ do, label, title, main }] } or null for none.
    r: the question's record; allies: the names of whom the damage goes to; asking: [{ name, reaction, row, gm, rolling, makes, use, pass, left (its player is gone) }] still unanswered; away: the runner is offline. */
export function handStrip(r, { asking = [], allies = [], monster = "The monster", away = false } = {}) {
  const x = r?.reaction; if (!x?.hand || r.lapsed) return null;
  if (away && ["running", "ready"].includes(r.state)) return { lock: false, lines: ["The account that runs monster turns is offline, so nobody is asked: use the card's buttons."], buttons: [] };
  const damage = x.hand === "damage", past = { do: "past", label: "Use the card's buttons", title: "The module applies nothing: the card's own damage buttons work again" };
  if (r.state === "running") {
    if (r.choice && !r.choice.answer) return { lock: damage, lines: [`Glimpse of Redemption (${r.choice.by}): does ${monster} repent or refuse for ${r.choice.allyName ?? "the ally"}?`],
      buttons: [{ do: "repent", label: "Repent", title: "The ally is unharmed by this damage" }, { do: "refuse", label: "Refuse", title: "The ally resists the damage, and the monster is enfeebled 2 (or stupefied 2) until the end of its next turn" }] };
    const names = [...new Set(asking.map(a => `${a.name} (${a.reaction})`))], mine = asking.filter(a => a.gm), several = new Set(mine.map(a => a.name)).size > 1;
    /* a creature with no player at a screen is the GM's to answer for, here as on Monster Turns */
    const own = mine.flatMap(a => a.rolling ? [{ do: "rx", row: a.row, answer: "done", label: "Done", title: `${a.name}'s ${a.reaction} is rolled` }]
      : [{ do: "rx", row: a.row, answer: a.makes ? "react" : "done", label: `${several ? `${a.name}: ` : ""}${a.use ?? a.reaction}`, title: `${a.name} uses it` }, { do: "rx", row: a.row, answer: "pass", label: `${several ? `${a.name}: ` : ""}${a.pass ?? "Pass"}`, title: `${a.name} doesn't` }]);
    return { lock: damage, lines: [names.length ? `Waiting for ${names.join(", ")}.` : damage && x.after ? "Waiting for the reactions to this hit." : r.steps?.length && r.log?.[0]?.applying ? "Applying the damage." : "Checking the party's reactions.", ...asking.filter(a => a.left).map(a => goneWords(a.name, a.rolling ? "react" : null, "Don't wait"))],
      buttons: names.length ? [...own, { do: "skip", label: "Don't wait", title: "Skip every reaction not answered yet" }] : [] };
  }
  if (x.miss && damage) return x.past ? null : { lock: true, lines: [x.why ?? `${x.miss} made this attack a miss: there is nothing to apply.`], buttons: [past] };
  if (r.state === "ready" && damage) return r.go ? { lock: true, lines: ["Applying the damage."], buttons: [] }
    : { lock: true, lines: [`${x.words ?? "A reaction changes this damage."}`], buttons: [{ do: "apply", label: `Apply to ${allies.join(" and ") || "the target"}`, title: "The damage goes on with what the reactions change, and the rest of the reaction is done", main: true }, past] };
  /* its one target has the damage already: the card's own buttons would put it on a second time */
  if (r.state === "done" && x.said && x.applied && !x.past) return { lock: true, lines: [x.said], buttons: [{ ...past, title: "The damage is on already: the card's own damage buttons put it on again" }] };
  if (r.state === "done" && x.said) return { lock: false, lines: [x.said], buttons: [] };
  return null;
}
