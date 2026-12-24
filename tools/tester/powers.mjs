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
  { id: "electric-arc", role: "caster", kind: "spell", slug: "electric-arc", cost: 2, reach: 30, foes: 2, roll: "save", damage: true, src: "Player Core pg. 328, Electric Arc: 2d4 electricity, basic Reflex" },
  { id: "daze", role: "healer", kind: "spell", slug: "daze", cost: 2, reach: 60, foes: 1, roll: "save", damage: true, on: { criticalFailure: [["stunned", 1]] }, src: "Player Core pg. 322, Daze: 1d6 mental, basic Will, Stunned 1 on a critical failure" },
  { id: "heal", role: "healer", kind: "spell", slug: "heal", cost: 2, reach: 30, ally: true, heals: true, src: "Player Core pg. 335, Heal: 2 actions, 1d8+8 to one creature" }
];
