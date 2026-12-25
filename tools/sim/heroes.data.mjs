/* STAND-INS, not real characters: four plain level 1 heroes to give the monsters someone to fight until S3 builds heroes from the class tables.
   Every number is one a published level 1 character of that kind can have (Player Core): level 1 + trained 2 (expert 4) + ability, armour class 10 +
   3 trained + armour and Dexterity, HP = ancestry 8 + class + Constitution. What they lack is the rest of the class: no feats,
   no spell slots but the healer's three heals. unarmed: the bonus of a bare fist, for Escape. */
export const HEROES = [
  /* expert in martial weapons, Strength +4, longsword; armour 10 + 3 + 5; HP 8 + 10 + 2 */
  { role: "front-liner", name: "Fighter", level: 1, ac: 18, hp: 20, saves: { fortitude: 9, reflex: 6, will: 4 }, speed: 25, perception: 6, traits: ["humanoid"],
    strikes: [{ name: "Longsword", bonus: 9, damage: "1d8+4", type: "slashing", traits: ["versatile-p"] }],
    /* Athletics trained, +4 + 3; Intimidation trained, Charisma +1; fists expert like the sword. "Reactive Strike" and "Shield Block" are the fighter's own at level 1; a steel shield: +2 AC, Hardness 5, 20 HP, broken at 10 */
    skills: { athletics: 7, acrobatics: 1, intimidation: 4 }, unarmed: 9, reactive: true, shield: { ac: 2, hardness: 5, hp: 20, bt: 10 } },
  /* trained, Strength +3, mace; armour 10 + 3 + 4; HP 8 + 8 + 1. Heal: the two-action Heal at rank 1 is 1d8 + 8 at 30 feet */
  { role: "healer", name: "Cleric", level: 1, ac: 17, hp: 17, saves: { fortitude: 6, reflex: 4, will: 9 }, speed: 25, perception: 7, traits: ["humanoid"],
    strikes: [{ name: "Mace", bonus: 6, damage: "1d6+3", type: "bludgeoning", traits: ["shove"] }], heal: { n: 1, d: 8, flat: 8, uses: 3, range: 30 }, skills: { athletics: 3, acrobatics: 0 }, unarmed: 6 },
  /* a cantrip with a spell attack roll: trained, Intelligence +4; Needle Darts, 3d4 piercing at 60 feet, two actions; armour 10 + 3 + 2; HP 8 + 6 + 1 */
  { role: "caster", name: "Wizard", level: 1, ac: 15, hp: 15, saves: { fortitude: 4, reflex: 5, will: 7 }, speed: 25, perception: 4, traits: ["humanoid"],
    strikes: [{ name: "Needle Darts", bonus: 7, damage: "3d4", type: "piercing", traits: ["range-60", "magical", "metal"], actions: 2 }], skills: { athletics: 0, acrobatics: 2 }, unarmed: 5 },   /* fists: trained 3, Dexterity +2 by finesse */
  /* trained, Dexterity +4 to attack and damage, shortsword; armour 10 + 3 + 5; HP 8 + 8 + 1; Sneak Attack 1d6 */
  { role: "skirmisher", name: "Rogue", level: 1, ac: 18, hp: 17, saves: { fortitude: 4, reflex: 9, will: 6 }, speed: 25, perception: 6, traits: ["humanoid"], sneak: [1, 6],
    strikes: [{ name: "Shortsword", bonus: 7, damage: "1d6+4", type: "piercing", traits: ["agile", "finesse", "versatile-s"], attr: "dex" }],
    /* trained in Acrobatics (Dexterity +4), Athletics (Strength +1) and Intimidation (Charisma +2); one hand free */
    skills: { athletics: 4, acrobatics: 7, intimidation: 5 }, unarmed: 7, freeHand: true }
];
