/* What to try with a creature: one case is one short plan on an arranged board, with the degrees of success it should get. Made from the packet the module
   itself gave the thinker (what it offers), so a refusal of something offered is a finding. Pure. */

export const D = ["criticalSuccess", "success", "failure", "criticalFailure"];

/** The creatures of the first set, by compendium and name, each with what it is here for. The kinds they cover: docs/encounter-runner-ability-coverage.md
    in the private repo, section 7. */
export const CREATURES = [
  { name: "Dire Wolf", why: "Grab, Knockdown, Buck, reach 10" }, { name: "Goblin Warrior", why: "a bow and arrows, Hide, Goblin Scuttle" }, { name: "Skeleton Guard", why: "resistances, mindless" },
  { name: "Hobgoblin Soldier", why: "a shield, Reactive Strike" }, { name: "Fire Scamp", why: "a breath with a recharge, persistent fire" }, { name: "Tengu Sneak", why: "Sneak Attack, hiding" },
  { name: "Skeletal Champion", why: "shield, Shield Block, Reactive Strike" }, { name: "Giant Centipede", why: "a venom with stages" }, { name: "Python", why: "Grab, Constrict" },
  { name: "Kobold Scout", why: "Sneak Attack, a crossbow" }, { name: "Grioth Cultist", why: "prepared and innate spells, an area, a power with a save" }, { name: "Giant Amoeba", why: "Grab, Constrict, acid" },
  { name: "Badger", why: "Ferocity, burrow" }, { name: "Sibyl", why: "focus and spontaneous spells" }, { name: "Viper", why: "a venom, a reaction to movement" }, { name: "Ghoul Stalker", why: "paralysis" },
  { name: "Snapping Flytrap", why: "Swallow Whole" }, { name: "House Drake", why: "a small dragon's breath and flight" }, { name: "Shade", why: "Rend, void" }, { name: "Centaur Herbalist", why: "Trample, spells" }
];

/** The cases for one creature. `offer`: { strikes, abilities, spells, conditions } from its first packet. */
export function casesFor(offer) {
  const out = [], add = (id, c) => out.push({ id, board: "open", want: [], pre: {}, ...c });
  for (const s of offer.strikes ?? []) {
    if (s.sheathed) { add(`draw:${s.id}`, { steps: [{ do: "draw", item: s.id }, { do: "strike", item: s.id, target: "$T" }], want: ["", "success"], ranged: s.ranged }); continue; }
    const base = { steps: [{ do: "strike", item: s.id, target: "$T" }], ranged: s.ranged };
    for (const d of D) add(`strike:${s.id}:${d}`, { ...base, want: [d] });
    add(`strike:${s.id}:prone`, { ...base, want: ["success"], pre: { target: ["prone"] } });
    add(`strike:${s.id}:frightened`, { ...base, want: ["success"], pre: { me: [["frightened", 2]] } });
    add(`strike:${s.id}:three`, { steps: [base.steps[0], base.steps[0], base.steps[0]], want: ["success", "failure", "success"], ranged: s.ranged });
    for (const f of (offer.abilities ?? []).filter(a => a.followUp && (s.effects ?? []).some(e => sameFollow(e, a.id)))) for (const d of D)
      add(`follow:${s.id}:${f.id}:${d}`, { steps: [base.steps[0], { do: "ability", item: f.id, target: "$T" }], want: ["success", d], ranged: s.ranged });
  }
  for (const a of offer.abilities ?? []) {
    if (a.followUp || a.kind === "passive" || a.cost == null || a.cost > 3) continue;
    const step = { do: "ability", item: a.id, ...(a.shield || a.itself ? {} : { target: "$T" }) };
    for (const d of a.save || a.area ? D : ["success"]) add(`ability:${a.id}:${d}`, { steps: [step], want: [d] });
  }
  for (const s of offer.spells ?? []) {
    const step = { do: "spell", item: s.id, ...(s.at === "friend" || s.at === "self" ? { target: s.at === "self" ? "$ME" : "$ME" } : s.noTarget ? {} : { target: "$T" }) };
    for (const d of s.attack || s.save || s.area ? D : ["success"]) add(`spell:${s.id}:${d}`, { steps: [step], want: [d] });
    add(`spell:${s.id}:stupefied`, { steps: [step], want: ["success"], pre: { me: [["stupefied", 2]] }, flat: "stupefied" });
  }
  if ((offer.spells ?? []).length) add("spell:grabbed", { steps: [{ do: "spell", item: offer.spells[0].id, target: "$T" }], want: ["success"], pre: { me: ["grabbed"] }, flat: "grabbed" });
  const s0 = (offer.strikes ?? []).find(s => !s.sheathed);
  for (const d of ["success", "failure"]) {
    add(`hide:${d}`, { board: "cover", steps: [{ do: "hide" }], want: [d] });
    if (s0) add(`hide-strike:${d}`, { board: "cover", steps: [{ do: "hide" }, { do: "strike", item: s0.id, target: "$T" }], want: [d, "success"], ranged: s0.ranged });
  }
  for (const d of D) add(`sneak:${d}`, { board: "cover", steps: [{ do: "hide" }, { do: "sneak", to: "$COVER2" }], want: ["success", d] });
  add("sneak:open", { board: "cover", steps: [{ do: "hide" }, { do: "sneak", to: "$OPEN" }], want: ["success", "success"] });
  add("cover", { board: "cover", steps: [{ do: "take-cover" }] });
  add("stride", { steps: [{ do: "stride", to: "$FAR" }] }); add("step", { steps: [{ do: "step", to: "$NEAR" }] });
  add("stand", { steps: [{ do: "stand" }, ...(s0 ? [{ do: "strike", item: s0.id, target: "$T" }] : [])], want: ["", "success"], pre: { me: ["prone"] }, ranged: s0?.ranged });
  for (const [c, v] of [["slowed", 1], ["stunned", 1], ["quickened", null], ["frightened", 2], ["sickened", 1]]) add(`budget:${c}`, { steps: [{ do: "none" }], pre: { me: [[c, v]] } });
  /* plans that must be refused */
  add("refuse:hide-in-the-open", { steps: [{ do: "hide" }], refuse: true }); add("refuse:too-many", { steps: Array(4).fill({ do: "step", to: "$NEAR" }), refuse: true });
  if (s0 && !s0.ranged) add("refuse:out-of-reach", { board: "far", steps: [{ do: "strike", item: s0.id, target: "$T" }], refuse: true });
  return out;
}
const sameFollow = (effect, id) => id.replace(/^improved-/, "") === String(effect).replace(/^improved-/, "");
