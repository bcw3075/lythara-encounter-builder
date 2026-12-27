/* What a party member does on its own turn beside Striking, from its own sheet, with what the rules say each degree does. Every line was read on
   https://2e.aonprd.com/ on 2026-12-24 where a page is named; the referee's results come from here, never from the module. Pure data.
   Grapple asks for a free hand, which the bench's guard hasn't: PF2e doesn't check it and nothing here depends on it.
   on: what the target has after that degree; prone needs no value. self: what the doer has. */
export const POWERS = [
  { id: "trip", role: "guard", kind: "action", slug: "trip", skill: "athletics", vs: "reflex", cost: 1, reach: 5, roll: "check", attack: true, on: { criticalSuccess: ["prone"], success: ["prone"] }, self: { criticalFailure: ["prone"] }, src: "Player Core pg. 236, Trip" },
  { id: "grapple", role: "guard", kind: "action", slug: "grapple", skill: "athletics", vs: "fortitude", cost: 1, reach: 5, roll: "check", attack: true, on: { criticalSuccess: ["restrained"], success: ["grabbed"] }, src: "Player Core pg. 235, Grapple" },
  { id: "demoralize", role: "champion", kind: "action", slug: "demoralize", skill: "intimidation", vs: "will", cost: 1, reach: 30, roll: "check", once: true, on: { criticalSuccess: [["frightened", 2]], success: [["frightened", 1]] }, src: "Player Core pg. 240, Demoralize" },
  { id: "raise-a-shield", role: "champion", kind: "shield", cost: 1, src: "PF2e's own Raise a Shield (page not read)" },
  { id: "seek", role: "script", kind: "action", slug: "seek", skill: "perception", vs: "stealth", cost: 1, reach: 30, roll: "check", src: "Seek (page not read): used by the hiding scripts only" },
  { id: "tumble-through", role: "script", kind: "action", slug: "tumble-through", skill: "acrobatics", vs: "reflex", cost: 1, reach: 5, roll: "check", src: "Tumble Through, against the foe's Reflex DC (page not read): used by the reaction scripts only" },
  { id: "electric-arc", role: "caster", kind: "spell", slug: "electric-arc", cost: 2, reach: 30, foes: 2, roll: "save", damage: true, src: "Player Core pg. 328, Electric Arc: 2d4 electricity, basic Reflex" },
  { id: "daze", role: "healer", kind: "spell", slug: "daze", cost: 2, reach: 60, foes: 1, roll: "save", damage: true, on: { criticalFailure: [["stunned", 1]] }, src: "Player Core pg. 322, Daze: 1d6 mental, basic Will, Stunned 1 on a critical failure" },
  { id: "heal", role: "healer", kind: "spell", slug: "heal", cost: 2, reach: 30, ally: true, heals: true, src: "Player Core pg. 335, Heal: 2 actions, 1d8+8 to one creature" },
  /* role "real": only for fights with the players' own sheets, by whoever has it (host.mjs, can). An attack roll of one's own: `roll: "attack"`; nothing on a miss, twice the damage on a
     critical hit. Read on https://2e.aonprd.com/ on 2026-12-24 and 27. Not here: Force Barrage, Hand of the Apprentice, Grease, Runic Weapon, the healing vessel spells, Metal Carapace */
  { id: "ignition", role: "real", kind: "spell", slug: "ignition", cost: 2, reach: 30, roll: "attack", attack: true, damage: true, src: "Player Core pg. 336, Ignition: 2d4 fire, spell attack; 1d4 persistent fire on a critical hit" },
  { id: "needle-darts", role: "real", kind: "spell", slug: "needle-darts", cost: 2, reach: 60, roll: "attack", attack: true, damage: true, src: "Rage of Elements pg. 144, Needle Darts: 3d4 piercing, spell attack; 1 persistent bleed on a critical hit" },
  { id: "telekinetic-projectile", role: "real", kind: "spell", slug: "telekinetic-projectile", cost: 2, reach: 30, roll: "attack", attack: true, damage: true, src: "Player Core pg. 363, Telekinetic Projectile: 2d6, spell attack" },
  { id: "tangle-vine", role: "real", kind: "spell", slug: "tangle-vine", cost: 2, reach: 30, roll: "attack", attack: true, on: { criticalSuccess: ["immobilized"] }, src: "Player Core pg. 362, Tangle Vine: -10 feet to Speeds; immobilized too on a critical hit" },
  { id: "frostbite", role: "real", kind: "spell", slug: "frostbite", cost: 2, reach: 60, roll: "save", damage: true, src: "Player Core pg. 332, Frostbite: 2d4 cold, basic Fortitude; weakness 1 to bludgeoning on a critical failure" },
  { id: "fear", role: "real", kind: "spell", slug: "fear", cost: 2, reach: 30, roll: "save", on: { success: [["frightened", 1]], failure: [["frightened", 2]], criticalFailure: [["frightened", 3], "fleeing"] }, src: "Player Core pg. 331, Fear" },
  { id: "earths-bile", role: "real", kind: "spell", slug: "earths-bile", cost: 1, reach: 30, foes: 3, burst: 10, roll: "save", damage: true, src: "War of Immortals pg. 21, Earth's Bile: 1d4 fire and 1d4 bludgeoning, basic Reflex, each creature in the burst (the stand-in marks foes only)" },
  { id: "elemental-blast", role: "real", kind: "blast", slug: "elemental-blast", cost: 1, reach: 30, roll: "attack", attack: true, damage: true, src: "Rage of Elements pg. 16, Elemental Blast: an impulse attack roll; needs the kinetic aura" },
  { id: "flying-flame", role: "real", kind: "impulse", slug: "flying-flame", cost: 2, reach: 30, roll: "save", damage: true, src: "Rage of Elements pg. 28, Flying Flame: 1d6 fire, basic Reflex, along a 30-foot path (the stand-in marks one foe)" }
];
