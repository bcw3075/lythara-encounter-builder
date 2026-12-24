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
  { name: "Snapping Flytrap", why: "Swallow Whole" }, { name: "House Drake", why: "a small dragon's breath and flight" }, { name: "Shade (Dead Vault)", why: "Rend, void" }, { name: "Centaur Herbalist", why: "Trample, spells" },
  { name: "Xulgath Warrior", why: "a stench aura" }, { name: "Xulgath Skulker", why: "hiding, an aura" }, { name: "Umbral Gnome Scout", why: "hiding, innate spells" }, { name: "Lizardfolk Scout", why: "hiding, a javelin" }
];

/** The cases for one creature. `offer`: { strikes, abilities, spells, conditions } from its first packet. */
export function casesFor(offer) {
  offer = { ...offer, strikes: (offer.strikes ?? []).map(s => ({ ...s, ranged: s.range != null })) };
  const out = [], add = (id, c) => out.push({ id, board: "open", want: [], pre: {}, ...c });
  for (const s of offer.strikes ?? []) {
    if (s.sheathed) { const held = offer.holding ?? [], full = held.reduce((n, h) => n + (h.hands ?? 1), 0), drop = s.bothHands || s.hands === 2 ? held : full > 1 ? held.slice(0, 1) : [], first = drop.map(h => ({ do: "release", item: h.id }));   /* two hands: what the other one holds goes first */
      add(`draw:${s.id}`, { steps: [...first, { do: "draw", item: s.id }, { do: "strike", item: s.id, target: "$T" }], want: [...drop.map(() => ""), "", "success"], ranged: s.ranged }); continue; }
    if (s.reach === 0 && !s.ranged) { add(`enter:${s.id}`, { steps: [{ do: "stride", to: "$FOE" }, { do: "strike", item: s.id, target: "$T" }], want: ["", "success"] }); continue; }   /* Tiny: it bites from inside its foe's space (Player Core: size, space and reach) */
    const base = { steps: [{ do: "strike", item: s.id, target: "$T" }], ranged: s.ranged };
    for (const d of D) add(`strike:${s.id}:${d}`, { ...base, want: [d] });
    add(`strike:${s.id}:prone`, { ...base, want: ["success"], pre: { target: ["prone"] } });
    add(`strike:${s.id}:frightened`, { ...base, want: ["success"], pre: { me: [["frightened", 2]] } });
    add(`strike:${s.id}:three`, { steps: [base.steps[0], base.steps[0], base.steps[0]], want: ["success", "failure", "success"], ranged: s.ranged });
    for (const f of (offer.abilities ?? []).filter(a => a.followUp && (s.effects ?? []).some(e => sameFollow(e, a.id)))) for (const d of D)
      add(`follow:${s.id}:${f.id}:${d}`, { steps: [base.steps[0], { do: "ability", item: f.id, target: "$T" }], want: ["success", d], ranged: s.ranged });
  }
  const aimed = (x, step) => x.bestAims?.[0] ? { ...step, ...(x.bestAims[0].at ? { at: x.bestAims[0].at } : {}), ...(x.bestAims[0].toward ? { toward: x.bestAims[0].toward } : {}) } : step;
  for (const a of offer.abilities ?? []) {
    if (a.followUp || a.kind === "passive" || a.kind === "reaction" || a.cost == null || a.cost > 3 || a.usesLeft === 0) continue;
    const self = a.shield || a.effect?.includes("whoever uses it") || a.heals || a.retch, step = a.area ? aimed(a, { do: "ability", item: a.id }) : { do: "ability", item: a.id, ...(self ? {} : { target: a.effect ? "$ME" : "$T" }) };
    const saves = a.area?.save || /\bDC \d+/.test(a.text ?? "");
    for (const d of saves ? D : ["success"]) add(`ability:${a.id}:${d}`, { steps: [step], want: [d] });
  }
  for (const s of offer.spells ?? []) {
    if (/object|dying|spell effect/i.test(s.targets ?? "") || /minute|hour|day/.test(s.actions ?? "")) continue;
    const step = { do: "spell", item: s.id, ...(/ to /.test(s.actions ?? "") ? { actions: 2 } : {}) };
    if (s.area) { Object.assign(step, aimed(s, {})); if (/burst/.test(s.area) && !step.at) step.at = "$CORNER"; } else if (s.vital) step.target = /undead foe/.test(s.vital.slice(0, 130)) ? "$ME" : "$T"; else if (s.defense) step.target = "$T"; else if (s.effect) { if (/friend it targets/.test(s.effect)) step.target = "$ME"; } else if (/willing/i.test(s.targets ?? "")) step.target = "$ME"; else if (/creature|enemy/i.test(s.targets ?? "")) step.target = "$T";
    const resolved = s.defense && step.target !== "$ME";
    for (const d of resolved ? D : ["success"]) add(`spell:${s.id}:${d}`, { steps: [step], want: [d] });
    if (resolved) for (const [n, face] of [["passed", 12], ["failed", 3]]) add(`spell:${s.id}:stupefied-${n}`, { steps: [step], want: ["success"], pre: { me: [["stupefied", 2]] }, flat: { why: "stupefied", dc: 7, face } });
  }
  { const sp = (offer.spells ?? []).find(s => s.defense && !s.area && s.traits?.includes("manipulate")); if (sp) add("spell:grabbed", { steps: [{ do: "spell", item: sp.id, target: "$T", ...(/ to /.test(sp.actions ?? "") ? { actions: 2 } : {}) }], want: ["success"], pre: { me: ["grabbed"] }, flat: { why: "grabbed", dc: 5 } }); }
  const s0 = (offer.strikes ?? []).find(s => !s.sheathed);
  for (const d of ["success", "failure"]) {
    add(`hide:${d}`, { board: "cover", steps: [{ do: "hide" }], want: [d] });
    if (s0?.ranged) add(`hide-strike:${d}`, { board: "cover", steps: [{ do: "hide" }, { do: "strike", item: s0.id, target: "$T" }], want: [d, "success"], ranged: s0.ranged });
  }
  for (const d of D) add(`sneak:${d}`, { board: "cover", steps: [{ do: "hide" }, { do: "sneak", to: "$COVER2" }], want: ["success", d] });
  add("sneak:open", { board: "cover", steps: [{ do: "hide" }, { do: "sneak", to: "$OPEN" }], want: ["success", "success"] });
  add("cover", { board: "cover", steps: [{ do: "take-cover" }] });
  add("stride", { steps: [{ do: "stride", to: "$FAR" }] }); add("step", { steps: [{ do: "step", to: "$NEAR" }] });
  add("stand", { steps: [{ do: "stand" }, ...(s0 ? [{ do: "strike", item: s0.id, target: "$T" }] : [])], want: ["", "success"], pre: { me: ["prone"] }, ranged: s0?.ranged });
  for (const [c, v] of [["slowed", 1], ["stunned", 1], ["quickened", null], ["frightened", 2], ["sickened", 1]]) add(`budget:${c}`, { steps: [{ do: "none" }], pre: { me: [[c, v]] } });
  /* the players' side: each reaction asked of its owner's page, once, and pressed or passed there; a save rolled from the player's own window */
  if (s0 && !s0.ranged) {
    const hit = { steps: [{ do: "strike", item: s0.id, target: "$T" }], want: ["success"] };
    for (const [how, react] of [["react", "Reactive Strike"], ["pass", "pass"]]) add(`rx:reactive-strike:${how}`, { steps: [{ do: "stride", to: "$FAR" }], react, expect: "Reactive Strike" });
    add("rx:step", { steps: [{ do: "step", to: "$NEAR" }], react: "pass", expect: null });
    for (const [how, react] of [["react", "Shield Block"], ["pass", "pass"]]) add(`rx:shield-block:${how}`, { ...hit, pre: { shield: true }, react, expect: "Shield Block" });
    for (const [how, react] of [["react", "Retributive Strike"], ["pass", "pass"]]) add(`rx:champion:${how}`, { ...hit, champion: true, react, expect: "Retributive Strike" });
  }
  { const sp = (offer.spells ?? []).find(s => s.defense && !s.area && !/\bAC\b/i.test(s.defense)); if (sp) for (const d of D) add(`save:player:${d}`, { steps: [{ do: "spell", item: sp.id, target: "$T", ...(/ to /.test(sp.actions ?? "") ? { actions: 2 } : {}) }], want: [d], playerSave: true }); }
  /* plans that must be refused */
  add("refuse:hide-in-the-open", { steps: [{ do: "hide" }], refuse: true }); add("refuse:too-many", { steps: Array(4).fill({ do: "step", to: "$NEAR" }), refuse: true });
  if (s0 && !s0.ranged) add("refuse:out-of-reach", { board: "far", steps: [{ do: "strike", item: s0.id, target: "$T" }], refuse: true });
  return out;
}
const sameFollow = (effect, id) => id.replace(/^improved-/, "") === String(effect).replace(/^improved-/, "");
