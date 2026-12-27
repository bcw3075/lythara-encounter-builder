/* The four heroes at levels 1, 3 and 5. Each is a fixed, legal, ordinary build of Player Core, written out by hand: no optimiser made it, and it isn't anybody's character.
   HOW EVERY NUMBER IS MADE ("Level-Based Proficiency"): trained is level + 2, expert level + 4, master level + 6; add the attribute modifier, and the item bonus.
     Armour Class 10 + proficiency + the armour's bonus + Dexterity (up to the armour's cap) + its potency rune. Hit Points 8 (human) + level x (class + Constitution).
     A save or skill: proficiency + attribute. A spell DC: 10 + proficiency + the key attribute; a spell attack the same without the 10.
     Attributes: nine boosts at level 1 (ancestry 2, background 2, class 1, free 4), four more at level 5; one over +4 takes two boosts, so a +4 raised once at level 5 still counts as +4.
   What test.mjs does with this: it works the numbers out again from the class tables in PF2e's own data and holds them against what is written here.
   ASSUMED FOR ALL FOUR
     Human, versatile: Natural Ambition (a level 1 class feat more) and Fleet (+5 feet) at level 1, Incredible Initiative (+2) at level 3. The level 5 ancestry feat and the skill feats do nothing in a fight here.
     Items a character of that level has: plain ones at 1; a +1 weapon (level 2 item) at 3; a +1 striking weapon (level 4) and +1 armour (level 5) at 5. No talismans, potions, scrolls, wands or staves.
     No hero points. Every fight starts fresh: all HP, slots, font and focus points.
   wears: what anyone can see on them: mail, leather or robes.
   feats: by their slugs in PF2e's data; cards.mjs knows what each does and gives it a verdict (`node tools/sim/cover.mjs --heroes`).
   spells: [name's slug, rank, how many prepared] or, for a cantrip or a focus spell, the slug alone; cards.mjs reads them from PF2e's data. The bonus of each Strike is written with its runes in. */
const human = { traits: ["human", "humanoid"] };

/* FIGHTER, sword and shield. Str +4 Dex +1 Con +2 Int 0 Wis +1 Cha +1; from level 5 Str +4 (half a boost) Dex +2 Con +3 Int 0 Wis +2 Cha +1.
   Expert in martial weapons, Perception, Fortitude and Reflex, trained in all armour; Bravery makes Will expert at 3; Weapon Mastery makes swords master at 5, with their critical specialization. */
const FIGHTER = { ...human, role: "front-liner", wears: "mail", name: "Fighter", className: "fighter", shield: { ac: 2, hardness: 5, hp: 20, bt: 10 } };   /* a steel shield at every level: no reinforcing rune */
/* CLERIC, a warpriest with a mace and shield. Str +2 Dex +1 Con +2 Int 0 Wis +4 Cha 0; from level 5 Str +3 Dex +2 Con +3 Int 0 Wis +4 (half a boost) Cha 0.
   Warpriest: trained in medium armour, expert in Fortitude, Shield Block. Expert in Will; Perception expert at 5; trained in simple weapons and in divine spells throughout. Healing font. */
const CLERIC = { ...human, role: "healer", wears: "mail", name: "Cleric", className: "cleric", shield: { ac: 2, hardness: 5, hp: 20, bt: 10 } };
/* WIZARD of the school of battle magic. Str 0 Dex +2 Con +2 Int +4 Wis +1 Cha 0; from level 5 Dex +3 Con +3 Int +4 (half a boost) Wis +2.
   Trained in everything but Will, which is expert; Reflex expert at 5; trained in arcane spells throughout. Explorer's clothing. */
const WIZARD = { ...human, role: "caster", wears: "robes", name: "Wizard", className: "wizard" };
/* ROGUE, thief racket (Dexterity to the damage of finesse melee weapons), shortsword and dagger, three more daggers to throw. Str +1 Dex +4 Con +2 Int 0 Wis +1 Cha +1; from level 5 Dex +4 (half a boost) Con +3 Wis +2 Cha +2.
   Expert in Perception, Reflex and Will; trained in light armour and martial weapons, expert in weapons at 5 with the critical specialization of agile and finesse ones against the off-guard. */
const ROGUE = { ...human, role: "skirmisher", wears: "leather", name: "Rogue", className: "rogue", surprise: true };   /* it moves up unseen (Avoid Notice), so it rolls Stealth for initiative: what Surprise Attack asks for */

export const BUILDS = {
  1: [
    /* AC 10 + 3 + chain mail 4 + Dex 1. HP 8 + 1 x (10 + 2). Fort 5 + 2, Ref 5 + 1, Will 3 + 1. Speed 25 + 5; chain mail takes 5, its Strength gives 5 back. Perception 5 + 1, and so its initiative */
    { ...FIGHTER, level: 1, str: 4, ac: 18, hp: 20, saves: { fortitude: 7, reflex: 6, will: 4 }, speed: 30, perception: 6, initiative: 6,
      /* expert 5 + Str 4; a fist the same. Athletics and Intimidation trained: 3 + 4, 3 + 1; Acrobatics untrained: Dex 1 */
      strikes: [{ name: "Longsword", bonus: 9, damage: "1d8+4", type: "slashing", traits: ["versatile-p"], group: "sword" }], skills: { athletics: 7, acrobatics: 1, intimidation: 4 }, unarmed: 9,
      feats: ["reactive-strike", "shield-block", "sudden-charge", "vicious-swing"] },
    /* AC 10 + 3 + scale mail 3 + Dex 1. HP 8 + 1 x (8 + 2). Fort 5 + 2, Ref 3 + 1, Will 5 + 4. Speed 25 + 5; scale mail's 5 is given back by Strength 2. Perception 3 + 4 */
    { ...CLERIC, level: 1, str: 2, ac: 17, hp: 18, saves: { fortitude: 7, reflex: 4, will: 9 }, speed: 30, perception: 7, initiative: 7,
      /* trained 3 + Str 2. Athletics untrained: Str 2. Spells: DC 10 + 3 + Wis 4 */
      strikes: [{ name: "Mace", bonus: 5, damage: "1d6+2", type: "bludgeoning", traits: ["shove"], group: "club" }], skills: { athletics: 2, acrobatics: 1 }, unarmed: 5,
      feats: ["shield-block", "divine-font", "healing-hands"], dc: 17, attack: 7,
      /* "Cleric Spells per Day": 2 of rank 1. The font: 4 Heals of the highest rank */
      cantrips: ["divine-lance", "haunting-hymn", "guidance", "stabilize", "light"], slots: [["bless", 1, 1], ["fear", 1, 1]], font: ["heal", 1, 4] },
    /* AC 10 + 3 + Dex 2. HP 8 + 1 x (6 + 2). Fort 3 + 2, Ref 3 + 2, Will 5 + 1. Speed 25 + 5. Perception 3 + 1 */
    { ...WIZARD, level: 1, str: 0, ac: 15, hp: 16, saves: { fortitude: 5, reflex: 5, will: 6 }, speed: 30, perception: 4, initiative: 4,
      /* a dagger by finesse: 3 + Dex 2, Str 0 to damage. Spells: DC 10 + 3 + Int 4 */
      strikes: [{ name: "Dagger", bonus: 5, damage: "1d4", type: "piercing", traits: ["agile", "finesse", "versatile-s"], attr: "dex", group: "knife" }], skills: { athletics: 0, acrobatics: 2 }, unarmed: 5,
      feats: ["arcane-bond", "reach-spell"], dc: 17, attack: 7,
      /* "Wizard Spells per Day": 2 of rank 1, and 1 of the school's own: Force Barrage. Cantrips 5, and the school's Shield */
      cantrips: ["electric-arc", "frostbite", "caustic-blast", "telekinetic-projectile", "light", "shield"], slots: [["fear", 1, 1], ["breathe-fire", 1, 1], ["force-barrage", 1, 1]], focus: ["force-bolt", 1] },
    /* AC 10 + 3 + leather 1 + Dex 4. HP 8 + 1 x (8 + 2). Fort 3 + 2, Ref 5 + 4, Will 5 + 1. Speed 25 + 5. Perception 5 + 1; initiative by Stealth, trained: 3 + 4 */
    { ...ROGUE, level: 1, str: 1, ac: 18, hp: 18, saves: { fortitude: 5, reflex: 9, will: 6 }, speed: 30, perception: 6, initiative: 7,
      /* trained 3 + Dex 4; Dex 4 to melee damage, Str 1 to a thrown dagger's. A dagger thrown is gone, and drawing the next takes an action */
      strikes: [{ name: "Shortsword", bonus: 7, damage: "1d6+4", type: "piercing", traits: ["agile", "finesse", "versatile-s"], attr: "dex", dexDamage: true, group: "sword" }, { name: "Dagger", bonus: 7, damage: "1d4+4", type: "piercing", traits: ["agile", "finesse", "versatile-s"], attr: "dex", dexDamage: true, link: "dagger", stock: 4, group: "knife" },
        { name: "Dagger (thrown)", bonus: 7, damage: "1d4+1", type: "piercing", traits: ["agile", "finesse", "versatile-s", "thrown-10"], attr: "dex", link: "dagger", stock: 4, draw: 1, group: "knife" }],
      /* trained: Athletics 3 + 1, Acrobatics 3 + 4, Intimidation 3 + 1 */
      skills: { athletics: 4, acrobatics: 7, intimidation: 4 }, unarmed: 7, sneak: [1, 6], feats: ["sneak-attack", "surprise-attack", "twin-feint", "nimble-dodge"] }
  ],
  3: [
    /* AC 10 + 5 + half plate 5 + Dex 1 (its cap). HP 8 + 3 x 12. Fort 7 + 2, Ref 7 + 1, Will 7 + 1 (Bravery). Speed 25 + 5 - 10 + 5. Perception 7 + 1; initiative + 2 */
    { ...FIGHTER, level: 3, str: 4, ac: 21, hp: 44, saves: { fortitude: 9, reflex: 8, will: 8 }, speed: 25, perception: 8, initiative: 10,
      /* expert 7 + Str 4 + 1; a fist has no rune. Athletics expert at 3: 7 + 4; Intimidation 5 + 1 */
      strikes: [{ name: "Longsword", bonus: 12, damage: "1d8+4", type: "slashing", traits: ["versatile-p", "magical"], group: "sword" }], skills: { athletics: 11, acrobatics: 1, intimidation: 6 }, unarmed: 11,
      feats: ["reactive-strike", "shield-block", "sudden-charge", "vicious-swing", "intimidating-strike", "bravery"] },
    /* AC 10 + 5 + 3 + 1. HP 8 + 3 x 10. Fort 7 + 2, Ref 5 + 1, Will 7 + 4. Perception 5 + 4 */
    { ...CLERIC, level: 3, str: 2, ac: 19, hp: 38, saves: { fortitude: 9, reflex: 6, will: 11 }, speed: 30, perception: 9, initiative: 11,
      /* trained 5 + Str 2 + 1. DC 10 + 5 + 4 */
      strikes: [{ name: "Mace", bonus: 8, damage: "1d6+2", type: "bludgeoning", traits: ["shove", "magical"], group: "club" }], skills: { athletics: 2, acrobatics: 1 }, unarmed: 7,
      feats: ["shield-block", "divine-font", "healing-hands", "communal-healing"], dc: 19, attack: 9,
      /* 3 of rank 1, 2 of rank 2 */
      cantrips: ["divine-lance", "haunting-hymn", "guidance", "stabilize", "light"], slots: [["bless", 1, 1], ["fear", 1, 1], ["command", 1, 1], ["noise-blast", 2, 1], ["heal", 2, 1]], font: ["heal", 2, 4] },
    /* AC 10 + 5 + 2. HP 8 + 3 x 8. Fort 5 + 2, Ref 5 + 2, Will 7 + 1. Perception 5 + 1 */
    { ...WIZARD, level: 3, str: 0, ac: 17, hp: 32, saves: { fortitude: 7, reflex: 7, will: 8 }, speed: 30, perception: 6, initiative: 8,
      strikes: [{ name: "Dagger", bonus: 7, damage: "1d4", type: "piercing", traits: ["agile", "finesse", "versatile-s"], attr: "dex", group: "knife" }], skills: { athletics: 0, acrobatics: 2 }, unarmed: 7,
      feats: ["arcane-bond", "reach-spell"], dc: 19, attack: 9,
      /* 3 of rank 1 and 2 of rank 2, and the school's one of each: Force Barrage, Breathe Fire at rank 2 */
      cantrips: ["electric-arc", "frostbite", "caustic-blast", "telekinetic-projectile", "light", "shield"], slots: [["fear", 1, 1], ["enfeeble", 1, 1], ["thunderstrike", 1, 1], ["force-barrage", 1, 1], ["acid-grip", 2, 1], ["noise-blast", 2, 1], ["breathe-fire", 2, 1]], focus: ["force-bolt", 1] },
    /* AC 10 + 5 + 1 + 4. HP 8 + 3 x 10. Fort 5 + 2, Ref 7 + 4, Will 7 + 1. Perception 7 + 1; Stealth expert at 2: 7 + 4, + 2 */
    { ...ROGUE, level: 3, str: 1, ac: 20, hp: 38, saves: { fortitude: 7, reflex: 11, will: 8 }, speed: 30, perception: 8, initiative: 13,
      /* trained 5 + Dex 4, + 1 for the shortsword's rune; the daggers are plain. Quick Draw (level 2): a dagger is drawn as part of the Strike */
      strikes: [{ name: "Shortsword", bonus: 10, damage: "1d6+4", type: "piercing", traits: ["agile", "finesse", "versatile-s", "magical"], attr: "dex", dexDamage: true, group: "sword" }, { name: "Dagger", bonus: 9, damage: "1d4+4", type: "piercing", traits: ["agile", "finesse", "versatile-s"], attr: "dex", dexDamage: true, link: "dagger", stock: 4, group: "knife" },
        { name: "Dagger (thrown)", bonus: 9, damage: "1d4+1", type: "piercing", traits: ["agile", "finesse", "versatile-s", "thrown-10"], attr: "dex", link: "dagger", stock: 4, group: "knife" }],
      /* Acrobatics expert at 3: 7 + 4; the others trained: 5 + 1 */
      skills: { athletics: 6, acrobatics: 11, intimidation: 6 }, unarmed: 9, sneak: [1, 6], feats: ["sneak-attack", "surprise-attack", "twin-feint", "nimble-dodge", "quick-draw", "deny-advantage"] }
  ],
  5: [
    /* AC 10 + 7 + 5 + 1 + 1. HP 8 + 5 x 13. Fort 9 + 3, Ref 9 + 2, Will 9 + 2. Perception 9 + 2 */
    { ...FIGHTER, level: 5, str: 4, ac: 24, hp: 73, saves: { fortitude: 12, reflex: 11, will: 11 }, speed: 25, perception: 11, initiative: 13,
      /* master 11 + Str 4 + 1; a fist is expert: 9 + 4. Athletics 9 + 4, Intimidation expert at 5: 9 + 1; Acrobatics Dex 2 */
      strikes: [{ name: "Longsword", bonus: 16, damage: "2d8+4", type: "slashing", traits: ["versatile-p", "magical"], group: "sword" }], skills: { athletics: 13, acrobatics: 2, intimidation: 10 }, unarmed: 13,
      feats: ["reactive-strike", "shield-block", "sudden-charge", "vicious-swing", "intimidating-strike", "bravery", "swipe", "fighter-weapon-mastery"] },
    /* AC 10 + 7 + 3 + 2 + 1. HP 8 + 5 x 11. Fort 9 + 3, Ref 7 + 2, Will 9 + 4. Perception expert at 5: 9 + 4 */
    { ...CLERIC, level: 5, str: 3, ac: 23, hp: 63, saves: { fortitude: 12, reflex: 9, will: 13 }, speed: 30, perception: 13, initiative: 15,
      /* trained 7 + Str 3 + 1. DC 10 + 7 + 4 */
      strikes: [{ name: "Mace", bonus: 11, damage: "2d6+3", type: "bludgeoning", traits: ["shove", "magical"], group: "club" }], skills: { athletics: 3, acrobatics: 2 }, unarmed: 10,
      feats: ["shield-block", "divine-font", "healing-hands", "communal-healing", "directed-channel"], dc: 21, attack: 11,
      /* 3 of rank 1, 3 of rank 2, 2 of rank 3; the font has 5 from level 5 */
      cantrips: ["divine-lance", "haunting-hymn", "guidance", "stabilize", "light"], slots: [["bless", 1, 1], ["fear", 1, 1], ["command", 1, 1], ["noise-blast", 2, 2], ["heal", 2, 1], ["fear", 3, 1], ["heal", 3, 1]], font: ["heal", 3, 5] },
    /* AC 10 + 7 + 3 + 1. HP 8 + 5 x 9. Fort 7 + 3, Ref expert at 5: 9 + 3, Will 9 + 2. Perception 7 + 2 */
    { ...WIZARD, level: 5, str: 0, ac: 21, hp: 53, saves: { fortitude: 10, reflex: 12, will: 11 }, speed: 30, perception: 9, initiative: 11,
      strikes: [{ name: "Dagger", bonus: 10, damage: "1d4", type: "piercing", traits: ["agile", "finesse", "versatile-s"], attr: "dex", group: "knife" }], skills: { athletics: 0, acrobatics: 3 }, unarmed: 10,
      feats: ["arcane-bond", "reach-spell"], dc: 21, attack: 11,
      /* 3, 3 and 2, and the school's one of each: Force Barrage, Breathe Fire at rank 2, Fireball */
      cantrips: ["electric-arc", "frostbite", "caustic-blast", "telekinetic-projectile", "light", "shield"], slots: [["fear", 1, 1], ["enfeeble", 1, 1], ["thunderstrike", 1, 1], ["force-barrage", 1, 1], ["acid-grip", 2, 1], ["noise-blast", 2, 1], ["thunderstrike", 2, 1], ["breathe-fire", 2, 1], ["slow", 3, 1], ["fireball", 3, 2]], focus: ["force-bolt", 1] },
    /* AC 10 + 7 + 1 + 4 + 1. HP 8 + 5 x 11. Fort 7 + 3, Ref 9 + 4, Will 9 + 2. Perception 9 + 2; Stealth 9 + 4, + 2 */
    { ...ROGUE, level: 5, str: 1, ac: 23, hp: 63, saves: { fortitude: 10, reflex: 13, will: 11 }, speed: 30, perception: 11, initiative: 15,
      /* expert 9 + Dex 4 + 1. Doubling rings (level 3 item) give the dagger the shortsword's runes while both are in hand: a thrown one has none */
      strikes: [{ name: "Shortsword", bonus: 14, damage: "2d6+4", type: "piercing", traits: ["agile", "finesse", "versatile-s", "magical"], attr: "dex", dexDamage: true, group: "sword" }, { name: "Dagger", bonus: 14, damage: "2d4+4", type: "piercing", traits: ["agile", "finesse", "versatile-s", "magical"], attr: "dex", dexDamage: true, link: "dagger", stock: 4, group: "knife" },
        { name: "Dagger (thrown)", bonus: 13, damage: "1d4+1", type: "piercing", traits: ["agile", "finesse", "versatile-s", "thrown-10"], attr: "dex", link: "dagger", stock: 4, group: "knife" }],
      /* Acrobatics 9 + 4; Intimidation expert at 4: 9 + 2; Athletics 7 + 1 */
      skills: { athletics: 8, acrobatics: 13, intimidation: 11 }, unarmed: 13, sneak: [2, 6], feats: ["sneak-attack", "surprise-attack", "twin-feint", "nimble-dodge", "quick-draw", "deny-advantage", "dread-striker", "weapon-tricks"] }
  ]
};
