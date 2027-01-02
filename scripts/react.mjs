/* Player reactions during a monster's turn (0.20.0): which reactions the module knows, which gate each one fits, where along a move the gates fall,
   and what a reaction that raises AC does to an attack already rolled. Pure: no Foundry globals, so the unit tests run it in Node. */
import { distanceBetween } from "./move.mjs";
import { IT, pro } from "./pronoun.mjs";

/* The gates a monster's action passes through (Rhea's design, 2026-11-05; built 0.20.0): move: it leaves a square during a move action (asked before
   it leaves); stay: a move action that leaves no square (Stand, Drop Prone, a Climb), asked at the end of that action; manipulate and ranged: asked
   before the action resolves; attack: a Strike at a creature, before the roll; hit: that Strike hit, before damage. */
/** The reactions the module knows, by PF2e slug, each row checked against Archives of Nethys (2026-11-09):
    Reactive Strike (Player Core; Player Core 2 pg. 80; monsters' Rage of Elements pg. 233): a creature within your reach uses a manipulate or a move
      action, makes a ranged attack, or leaves a square during a move action; a melee Strike, no multiple attack penalty; a critical hit disrupts a
      manipulate action. The old slug attack-of-opportunity is the same reaction.
    Shield Block (Player Core): while your shield is raised you would take physical damage from an attack; the shield takes it first.
    Reactive Shield (Player Core pg. 140): an enemy hits you with a melee Strike, while wielding a shield; you Raise a Shield, and the bonus counts
      against that attack.
    Nimble Dodge (Player Core): a creature targets you with an attack and you can see it; +2 circumstance to AC against that attack. */
const PHYS = ["bludgeoning", "piercing", "slashing"], PHYSICAL = PHYS;
export const KNOWN = {
  "reactive-strike": { name: "Reactive Strike", gates: ["move", "stay", "manipulate", "ranged"], reach: true },
  "attack-of-opportunity": { name: "Reactive Strike", gates: ["move", "stay", "manipulate", "ranged"], reach: true },
  "shield-block": { name: "Shield Block", gates: ["hit", "harm"], target: true, needs: "raised", physical: true },   /* "harm" (0.67.2): the Shield spell's, against a spell or magical effect that hits by a save or by itself */
  "reactive-shield": { name: "Reactive Shield", gates: ["hit"], target: true, needs: "shield", melee: true },
  "nimble-dodge": { name: "Nimble Dodge", gates: ["attack"], target: true, ac: 2, unburdened: true },
  /* The party's own (0.27.0), each checked on Archives of Nethys 2026-11-11.
     Glimpse of Redemption (Player Core 2 pg. 93): an enemy damages your ally, and both are in your champion's aura; the enemy repents (the ally is
       unharmed) or refuses (the ally resists all of that damage by 2 + your level, then the enemy is enfeebled 2 until the end of its next turn).
     Interposing Earth (Rage of Elements pg. 95, a reaction spell): you are the target of a Strike or would attempt a Reflex save against a damaging
       area effect; standard cover against it, and if you are still damaged the barrier is destroyed and the damage is 2 less (8 from 4th rank). */
  "glimpse-of-redemption": { name: "Glimpse of Redemption", gates: ["harm"], ally: true, aura: "champions-aura" },
  /* The other causes' champion's reactions (0.51.2, dl-6; Rhea at a real table: "why was the champions resistance not asked to be applyed since he has a
     reaction avalable?"), read from PF2e's compendium (Player Core 2) on 2026-12-05.
     Retributive Strike: an enemy damages your ally, both in your champion's aura; the ally resists that damage by 2 + your level, then you make a melee
       Strike at the enemy if it's in reach (the player's to roll: a Pause row, so the turn waits for Done).
     Liberating Step: the same trigger (or a grab or restraint, which the module doesn't watch); the same resistance against damage, then the ally may
       try to break free or Step (the player's: a Pause row).
     Selfish Shield: an enemy in your champion's aura damages you; you resist that damage by 2 + half your level, and your Strikes at it deal extra
       spirit damage until the end of your next turn (the GM puts PF2e's own effect on from the card: its TokenMark needs the attacker targeted). Iron Command and Destructive Vengeance are not run yet. */
  "retributive-strike": { name: "Retributive Strike", gates: ["harm"], ally: true, aura: "champions-aura", pause: true, rolls: true },
  "liberating-step": { name: "Liberating Step", gates: ["harm"], ally: true, aura: "champions-aura", pause: true },
  /* Flash of Grandeur (0.79.0, Player Core 2, read in PF2e's data): Liberating Step's trigger and resistance, then the attacker is affected by Revealing Light until the end of the
     champion's next turn: nothing for the player to play, so no Pause; the GM puts it on from the card. */
  "flash-of-grandeur": { name: "Flash of Grandeur", gates: ["harm"], ally: true, aura: "champions-aura" },
  "selfish-shield": { name: "Selfish Shield", gates: ["harm"], target: true, aura: "champions-aura", own: true },
  "interposing-earth": { name: "Interposing Earth", gates: ["attack", "area"], target: true, ac: 2, cover: true, spell: true },
  /* Moment E, a monster casts a spell (0.36.0; the full reactions pass, release 2), each checked on Archives of Nethys 2026-11-16.
     Counterspell (Player Core pg. 186; the compendium also keeps the legacy sorcerer's "spontaneous" version): a creature casts a spell you have
       prepared (or in your repertoire, spontaneous) and you can see it; you lose that slot as if you had cast it, then counteract it.
     Recognize Spell (Player Core pg. 261, secret): a creature in your line of sight casts a spell you don't have prepared or in your repertoire;
       automatic success for a common spell up to rank 2/4/6/10 by your proficiency in its tradition's skill; untrained, no better than failure;
       a critical success gives +1 circumstance to your save or AC against it.
     Nullify (Impossible Magic pg. 155, spell 10): a foe within 120 feet casts a 9th-rank or lower spell; it is counteracted automatically and you
       lose 1d8 HP per rank of that spell.
     Shadow Siphon (Core Rulebook pg. 368, legacy only on Archives of Nethys): a spell deals damage, range 60 feet; counteract it with your rank
       treated as 2 higher; on a success the damage is halved.
     Mimic Spell (Rival Academies pg. 33, spell 8), Spell Riposte (Player Core 2 pg. 252, spell 7: you are the target; not an area) and Redirect
       Teleportation (Impossible Magic pg. 109, wizard 12: a creature teleports into a space within 60 feet) are the player's to make (Pause). */
  "counterspell-prepared": { name: "Counterspell", gates: ["cast"], sees: true, counter: "same", entries: "prepared" },
  "counterspell-spontaneous": { name: "Counterspell", gates: ["cast"], sees: true, counter: "same", entries: "spontaneous" },
  "recognize-spell": { name: "Recognize Spell", gates: ["cast"], sees: true, recognize: true },
  "nullify": { name: "Nullify", gates: ["cast"], spell: true, sees: true, range: 120, maxRank: 9, counter: "auto", deferCast: true },   /* cast only once it is needed (0.67.2: a second counterer's slot was spent for nothing) */
  "shadow-siphon": { name: "Shadow Siphon", gates: ["cast"], spell: true, range: 60, damaging: true, counter: "siphon", deferCast: true },
  "mimic-spell": { name: "Mimic Spell", gates: ["cast"], spell: true, sees: true, range: 120, tradition: true, pause: true },
  "spell-riposte": { name: "Spell Riposte", gates: ["cast"], spell: true, target: true, pause: true },
  "redirect-teleportation": { name: "Redirect Teleportation", gates: ["cast"], sees: true, range: 60, teleport: true, pause: true },
  /* Moments A, B and C (0.37.0; the full reactions pass, release 3). Read from PF2e's compendium on 2026-11-16 (Rhea: "Compendium first"), the legacy
     ones and Whisper of Warning checked on Archives of Nethys the same day.
     A, before a monster's attack roll:
     Apparition Cloud (War of Immortals pg. 26, animist 12): you are targeted by an attack, your familiar adjacent or in your space; you are concealed
       from it (DC 5 flat check).
     Cloud Dragon's Cloak (Rage of Elements pg. 70, spell 3, 60 ft): you or an ally is targeted by a ranged attack; hidden for it (DC 11 flat check) and
       for all ranged attacks against it for 1 round.
     Curse of Recoil (Battlecry! pg. 85, spell 1, 120 ft): an enemy you can see is about to make a ranged attack; its Will save: success off-guard,
       failure also -1 status to the attack, critical failure -2 to its ranged attacks until its next turn; off-guard until the start of its next turn.
     Anchoring Air (Lost Omens High Seas, spell 4): a melee Strike against you; its Reflex save: success -2 circumstance to that attack, failure -2 to
       all its attacks until the end of its turn, critical failure also immobilized until the start of its next turn.
     Unexpected Transposition (Impossible Magic, spell 6: a Strike at you; swap places) and Body of Air (Rage of Elements, kineticist 14: an enemy you
       observe targets you with an attack; Vapor Form) are the player's (Pause).
     B, a hit, before damage:
     Whisper of Warning (War of Immortals pg. 26, animist 12, once per 10 minutes): you would be hit, not critically; the attacker rolls again, lower kept.
     Sacrifice Armor (Advanced Player's Guide pg. 120, champion 8, legacy): hit by a Strike with physical damage; the damage is less by twice the
       armor's level; the armor is broken (destroyed if it was already damaged).
     Hidebound (Howl of the Wild, spell 2, 60 ft): a creature is hit by a Strike with physical damage; resistance 5 physical (+3 per 2 ranks), except
       adamantine, until the start of its next turn.
     Rebounding Barrier (Legends pg. 37, spell 4, legacy): you are hit by a physical Strike; resistance 10 (+2 a rank) to one physical type it deals, and
       the attacker takes 5 (+1 a rank) of that type.
     Wooden Double (crit hit; Step, a block takes it), Drop Dead (120 ft), Champion's Sacrifice (devotion 6, 30 ft, an ally hit by a Strike) and Vanish
       Weapon (a melee weapon Strike at you that hits or misses, not critically) are the player's (Pause).
     C, damage about to be applied:
     Shield of Reckoning (Player Core 2, champion 10, once a round): an enemy's attack against an ally fits both Shield Block and your champion's
       reaction: you Shield Block for the ally and use your champion's reaction.
     Blazing Spirit (War of Immortals pg. 25, animist 6, once per 10 minutes): a creature damages you with a melee attack; resistance = your level,
       and it takes 1d6 fire and 1 persistent fire (2 at 12th, 3 at 18th).
     Calcifying Sand (Rage of Elements, kineticist 4, incapacitation): an unarmed or non-reach melee attack damages you; resistance = level to its
       physical damage; its Fortitude save against your class DC: failure slowed 1, critical failure petrified, until the end of its next turn; it can't
       set this off again for 1 hour.
     Consume Power (kineticist 6): acid, electricity, fire or sonic; resistance = level to one of them.
     Deflecting Wave (kineticist 1): acid, bludgeoning, fire or slashing from an enemy's effect, not off-guard to it; resistance = level (bludgeoning,
       slashing) or twice it (acid, fire), the highest once.
     Preemptive Reconfiguration (Ancestry Guide pg. 77, level 9, once a day, legacy): bludgeoning, piercing or slashing; resistance = level to that type.
     Eat Fire (Rage of Elements, cantrip): you would take fire damage; resistance 5 fire (+5 every 3 ranks) until the end of the turn.
     Scintillating Safeguard (Player Core 2, spell 6, 30 ft): physical or energy damage to you or creatures in range; up to 5 of them resist 10 (+1 a
       rank) one type of it.
     Blood Vendetta (Player Core pg. 318, spell 2, 30 ft): a creature deals piercing, slashing or bleed damage to you, and you can bleed; it takes 2d6
       persistent bleed (+2d6 per 2 ranks) by its Will save (none, half, full and weakness 1 to piercing and slashing, double).
     Warping Pull (spell 2, 30 ft: teleport, resistance 5 a 2 ranks), Volcanic Escape (kineticist 6: in your kinetic aura; Leap, and the enemy's basic
       Reflex), Pyrefowl Rebuke (spell 2: within 10 ft, a Strike; Fly, and its basic Reflex), Blinding Fury (spell 6) and Overselling Flourish (spell 1)
       are the player's (Pause); the damage and saves after Done are the module's. */
  "apparition-cloud": { name: "Apparition Cloud", gates: ["attack"], target: true, familiar: true, flat: 5 },
  "cloud-dragons-cloak": { name: "Cloud Dragon's Cloak", gates: ["attack"], spell: true, guard: 60, ranged: true, flat: 11 },
  "curse-of-recoil": { name: "Curse of Recoil", gates: ["ranged"], spell: true, sees: true, range: 120, save: "will" },
  "anchoring-air": { name: "Anchoring Air", gates: ["attack"], spell: true, target: true, melee: true, save: "reflex" },
  "unexpected-transposition": { name: "Unexpected Transposition", gates: ["attack"], spell: true, target: true, strike: true, pause: true, stops: true },
  "body-of-air": { name: "Body of Air", gates: ["attack"], target: true, sees: true, pause: true, stops: true },
  "whispers-of-warning": { name: "Whisper of Warning", gates: ["hit"], target: true, notCrit: true, freq: 600, reroll: true },
  "sacrifice-armor": { name: "Sacrifice Armor", gates: ["hit"], target: true, strike: true, physical: true, armor: true },
  "hidebound": { name: "Hidebound", gates: ["hit"], spell: true, guard: 60, strike: true, physical: true },
  "rebounding-barrier": { name: "Rebounding Barrier", gates: ["hit"], spell: true, target: true, strike: true, physical: true },
  "wooden-double": { name: "Wooden Double", gates: ["hit"], spell: true, target: true, critOnly: true, pause: true, stops: true },
  "drop-dead": { name: "Drop Dead", gates: ["hit"], spell: true, guard: 120, pause: true, stops: true },
  "champions-sacrifice": { name: "Champion's Sacrifice", gates: ["hit"], spell: true, guard: 30, other: true, strike: true, pause: true, stops: true },
  "vanish-weapon": { name: "Vanish Weapon", gates: ["hit"], spell: true, target: true, strike: true, melee: true, notCrit: true, pause: true, stops: true },
  "shield-of-reckoning": { name: "Shield of Reckoning", gates: ["harm"], ally: true, aura: "champions-aura", needs: "raised", physical: true, attack: true },
  "blazing-spirit": { name: "Blazing Spirit", gates: ["harm"], target: true, melee: true, attack: true, freq: 600 },
  "calcifying-sand": { name: "Calcifying Sand", gates: ["harm"], target: true, close: true, attack: true, perAttacker: 3600 },
  "consume-power": { name: "Consume Power", gates: ["harm"], target: true, dmg: ["acid", "electricity", "fire", "sonic"] },
  "deflecting-wave": { name: "Deflecting Wave", gates: ["harm"], target: true, dmg: ["acid", "bludgeoning", "fire", "slashing"], aware: true },
  "preemptive-reconfiguration": { name: "Preemptive Reconfiguration", gates: ["harm"], target: true, dmg: PHYS, freq: 86400 },
  "eat-fire": { name: "Eat Fire", gates: ["harm"], spell: true, target: true, dmg: ["fire"] },
  "scintillating-safeguard": { name: "Scintillating Safeguard", gates: ["harm"], spell: true, guard: 30 },
  "blood-vendetta": { name: "Blood Vendetta", gates: ["harm"], spell: true, target: true, dmg: ["piercing", "slashing", "bleed"], range: 30, bleeds: true },
  "warping-pull": { name: "Warping Pull", gates: ["harm"], spell: true, guard: 30, other: true, pause: true },
  "volcanic-escape": { name: "Volcanic Escape", gates: ["harm"], target: true, aura: "kinetic-aura", own: true, pause: true },
  "pyrefowl-rebuke": { name: "Pyrefowl Rebuke", gates: ["harm"], spell: true, target: true, strike: true, range: 10, pause: true },
  "blinding-fury": { name: "Blinding Fury", gates: ["harm"], spell: true, target: true, range: 60, pause: true },
  "overselling-flourish": { name: "Overselling Flourish", gates: ["harm"], spell: true, target: true, range: 60, pause: true },
  /* Moments D and F (0.38.0; the full reactions pass, release 4). Read from PF2e's compendium in PF2 Test on 2026-11-17 (Rhea: "Compendium first").
     D, someone would drop to 0 or die (asked in the damage moment's question, when the hit as rolled could take them to 0 HP):
     Martyr's Intervention (Knights of Lastwall, spell 3, divine, occult, primal, 60 ft, a living creature; requirement: you aren't wounded): it is
       reduced to 1 HP instead of 0, all the damage it was spared is dealt to you, and you both become wounded 1 (or 1 more).
     Breath of Life (Player Core, spell 5, divine, 60 ft): a living creature would die (not by a death effect or one that leaves no remains); it
       doesn't die and regains 5d8 HP (+1d8 per 2 ranks).
     Love's Sacrifice (Rival Academies, spell 7: you would drop to 0; a creature near you takes half or all of it) and Word of Revision (Kingmaker,
       spell 6, rare, 60 ft: reduced to 0, it stays at 1; or a failed save, see F) are the player's (Pause), and the turn stops for her ruling.
     F, a save against a monster's effect, before the roll (asked before the spell is cast, in the cast moment's question):
     Divine Grace (Player Core 2, champion 2): a save against a spell; +2 circumstance to it.
     Inspiring Resilience (Knights of Lastwall, champion 4, uncommon): you and at least one other creature are targeted by an emotion, fear or mental
       effect with a save; allies within 30 ft get +1 circumstance to their Will save against it (+2 against an undead's).
     Skeptic's Defense (Dark Archive, skill 7, once a day): targeted by or in the area of a mental spell or effect; counteract it with Intimidation,
       rank half your level rounded up; success: you ignore it, and its source (Intelligence -3 or higher) is stupefied 1 for 1 round.
     Elemental Counter (Rage of Elements, cantrip 1, arcane, primal): you or a creature within 60 ft saves against a spell with the earth, fire, metal,
       plant, water or wood trait, and you have a slot of its countering element; you lose that slot and counteract the spell with its rank.
     Prophet's Luck (Season of Ghosts, spell 4, rare, 60 ft): a save against an obvious threat; predict success or failure: +1 or -1 status to it
       (2 at 6th, 3 at 9th); right, you get +1 status to saves for 10 minutes, wrong, the target -1.
     F, after the result:
     Know Oneself (Character Guide, human 1, once a day, fortune): a critical failure against an emotion effect becomes a failure.
     Schadenfreude (Player Core 2, spell 1, 30 ft): you critically fail a save against a foe's effect; its Will save: success -1 status to
       Perception and Will saves for 1 round, failure stupefied 1 for 1 round, critical failure stupefied 2 for 1 round and stunned 1.
     Keep Up Appearances (Character Guide, human 1: you are affected by an emotion effect; Deception against observers) is the player's (Pause);
       Champion's Sacrifice (an ally fails a save against an effect that doesn't affect you) and Word of Revision (a failed save) stop the turn.
     Counter Element (kineticist 6) is not built: its prerequisite is exactly one kinetic element (Archives of Nethys, Rage of Elements pg. 22). */
  "martyrs-intervention": { name: "Martyr's Intervention", gates: ["harm"], spell: true, guard: 60, other: true, drop: true, living: true, notWounded: true, deferCast: true },
  "breath-of-life": { name: "Breath of Life", gates: ["harm"], spell: true, guard: 60, dies: true, living: true, deferCast: true },
  "loves-sacrifice": { name: "Love's Sacrifice", gates: ["harm"], spell: true, target: true, drop: true, pause: true, stops: true },
  "word-of-revision": { name: "Word of Revision", gates: ["harm", "saved"], spell: true, guard: 60, drop: true, failed: true, pause: true, stops: true },
  "divine-grace": { name: "Divine Grace", gates: ["save"], target: true, spellOnly: true, saveBonus: 2 },
  "inspiring-resilience": { name: "Inspiring Resilience", gates: ["save"], target: true, traitsAny: ["emotion", "fear", "mental"], others: true, will: true },
  "skeptics-defense": { name: "Skeptic's Defense", gates: ["save"], target: true, traitsAny: ["mental"], freq: 86400, skeptic: true },
  "elemental-counter": { name: "Elemental Counter", gates: ["save"], spell: true, guard: 60, spellOnly: true, element: true },
  "prophets-luck": { name: "Prophet's Luck", gates: ["save"], spell: true, guard: 60, prophet: true },
  "keep-up-appearances": { name: "Keep Up Appearances", gates: ["saved"], target: true, traitsAny: ["emotion"], affected: true, pause: true },
  "know-oneself": { name: "Know Oneself", gates: ["saved"], target: true, traitsAny: ["emotion"], critFail: true, freq: 86400 },
  "schadenfreude": { name: "Schadenfreude", gates: ["saved"], spell: true, target: true, critFail: true, foeSave: "will", range: 30 },
  /* Moments G, H and I (0.39.0; the full reactions pass, release 5). Read from PF2e's compendium in PF2 Test on 2026-11-17 (Rhea: "Compendium first"),
     all four found there, none legacy.
     G, a monster moves near someone:
     Everdistant Defense (Pathfinder #168, champion 20; requirement: an aura from a champion feat or feature): a creature within your aura is targeted
       by a ranged attack, or a creature moves through your aura; each square of the aura it would cross counts triple (a ranged attack takes range
       penalties by the adjusted range). The player's (Pause): the turn stops for her ruling.
     Zephyr Slip (Rage of Elements, spell 4, air, move): a creature enters a space within 5 feet of you; you Fly 15 feet straight away from it (25
       feet with an adjacent ally from 6th rank; up to 5 allies within 30 feet from 8th). The player's (Pause): the move goes on after Done.
     H, a condition gained:
     Comforting Presence (Season of Ghosts, skill 10, emotion, mental): an adjacent ally becomes frightened or stupefied; adjacent allies' frightened
       and stupefied go down by 1, and yours go up by the same amount.
     I, a monster begins a reaction:
     Miraculous Intervention (Knights of Lastwall, champion or cleric 12): an adjacent fiend or undead begins to use a reaction; at your level or
       below it is disrupted; higher, your attack roll or spell attack roll against its AC disrupts it on a success (the player rolls: Done). */
  "everdistant-defense": { name: "Everdistant Defense", gates: ["attack", "move"], myAura: "champions-aura", pause: true, stops: true },
  "zephyr-slip": { name: "Zephyr Slip", gates: ["move"], spell: true, sees: true, zone: 5, pause: true },
  "comforting-presence": { name: "Comforting Presence", gates: ["cond"], guard: 5, other: true, conds: ["frightened", "stupefied"] },
  "miraculous-intervention": { name: "Miraculous Intervention", gates: ["react"], sees: true, range: 5, foe: ["fiend", "undead"] }
};
/** The Track list (the pass's q-35, sample 6): reactions her party can have that no moment the module sees answers (falls, social ones, ones on the
    party's own turns). Never asked: her card lists those a character has under "Yours to play", with the three any character has. Brine Dragon
    Bile joined in 0.37.0 (it answers the party wounding a monster). */
export const TRACK = ["aid", "grab-an-edge", "arrest-a-fall", "gentle-landing", "air-cushion", "blastback", "air-bubble", "filter-air", "helpful-reload", "shadow-projectile", "propulsive-breeze", "shield-wall",
  "healers-halo", "call-to-battle", "too-angry-to-die", "comical-recovery", "kreightons-cognitive-crossover", "say-that-again", "go-with-the-flow", "convincing-illusion", "second-thoughts", "shift-blame",
  "catch-your-name", "seashell-of-stolen-sound", "anathematic-reprisal", "shadows-within-shadows", "impose-order", "alter-resistance", "desperate-repair", "brine-dragon-bile"];
const ANYONE = ["aid", "grab-an-edge", "arrest-a-fall"];
/** Her card's "Yours to play" line: each character's Track reactions (not the three anyone has), then those three. list: [{ name, reaction, slug }]. */
export function trackWords(list = []) {
  const own = list.filter(x => !ANYONE.includes(x.slug)).map(x => `${x.name}'s ${x.reaction}`).filter((w, k, l) => l.indexOf(w) === k);
  return `Yours to play, no moment the module sees: ${[...own, "Grab an Edge", "Arrest a Fall", "Aid (on the party's own turns)"].join(", ")}.`;
}
/** Where along a move the zone rows fall (0.39.0): Zephyr Slip as the mover enters a space within its feet (any square after the first, the last
    included: "enters"), Everdistant Defense before it leaves the first square from which it is in or about to step into the aura ("moves
    through"). zones: [{ id, pos, span, elev, ft, enter }]. Returns [{ k, ids }] by route index, as routeGates does. */
export function zoneGates(route = [], mover = {}, zones = []) {
  const out = new Map(), d = (k, z) => distanceBetween({ x: route[k][0], y: route[k][1], size: mover.size ?? 1, elev: mover.elev ?? 0 }, { x: z.pos[0], y: z.pos[1], size: z.span ?? 1, elev: z.elev ?? 0 });   /* 0.78.1: feet of an aura, not of reach: only reach counts a second diagonal square as 10 */
  for (const z of zones) { if (!(z.ft > 0) || route.length < 2) continue; let hit = null;
    if (z.enter) { for (let k = 1; k < route.length && hit == null; k++) if (d(k, z) <= z.ft) hit = k; }
    else for (let k = 0; k < route.length - 1 && hit == null; k++) if (d(k, z) <= z.ft || d(k + 1, z) <= z.ft) hit = k;
    if (hit != null) { if (!out.has(hit)) out.set(hit, []); out.get(hit).push(z.id); } }
  return [...out].sort((a, b) => a[0] - b[0]).map(([k, ids]) => ({ k, ids }));
}
/** The window's sentence for a row of Moments G to I. who: the monster as the reactor sees it named; ally: the creature the reaction is for (not
    the reactor); cond: the condition gained; higher: Miraculous Intervention against a creature above your level. */
export function rx5Words(slug, gate, who = "A creature", { ally = null, cond = null, higher = false, gm = false, ac = null } = {}) {
  const r = KNOWN[slug]?.name ?? slug;
  if (slug === "everdistant-defense") return gate === "move" ? `${who} is moving through your champion's aura. React with ${r}? (Each square of your aura counts triple; the turn stops for the GM's ruling.)`
    : `${who} is about to make a ranged attack at ${ally ?? "you"}, in your champion's aura. React with ${r}? (Each square of your aura counts triple for that attack; the turn stops for the GM's ruling.)`;
  if (slug === "zephyr-slip") return `${who} enters a space within 5 feet of you. React with ${r}? (Fly 15 feet straight away from ${who === "A creature" ? "that creature" : who} yourself, then press Done.)`;
  if (slug === "comforting-presence") return `${ally ?? "Your ally"} becomes ${cond ?? "frightened"}. React with ${r}? (Adjacent allies' frightened and stupefied go down by 1, and yours go up by 1 for each kind lowered.)`;
  if (slug === "miraculous-intervention") return `${who} begins to use a reaction. React with ${r}? (${higher ? `That creature is above your level: make an attack roll or spell attack roll against that creature's AC${gm && ac != null ? ` (${ac})` : ""}, then press Done; a hit disrupts the reaction.` : "That reaction is disrupted."})`;
  return `${who}. React with ${r}?`;
}
/** Comforting Presence (0.39.0): who loses what. allies: [{ id, name, frightened, stupefied }] (each value now); returns { lowered: [{ id, name, conds }],
    up: [the conditions the user takes on, 1 each] }. Angel's reading of "by the same amount": 1 for each kind lowered on anyone. */
export function comfortPlan(allies = []) {
  const lowered = allies.map(a => ({ id: a.id ?? null, name: a.name, conds: ["frightened", "stupefied"].filter(c => Number(a[c]) > 0) })).filter(a => a.conds.length);
  return { lowered, up: ["frightened", "stupefied"].filter(c => lowered.some(a => a.conds.includes(c))) };
}
/* Champion's Sacrifice answers a failed save too (Player Core 2: "an ally fails a saving throw against an effect that doesn't affect you"). */
KNOWN["champions-sacrifice"].gates.push("saved"); KNOWN["champions-sacrifice"].failed = true;
/* 0.55.0 (EB-26, EBS-13): no inherited keys, so a reaction whose slug is "constructor" or "__proto__" is an unknown one, never a throw */
Object.setPrototypeOf(KNOWN, null);
/** Reactions the player makes with the usual tools after React, then presses Done (Reactive Strike's roll, and the "Pause" rows of the pass). */
export const makesItself = (slug, row = null) => !!(KNOWN[slug]?.reach || KNOWN[slug]?.pause || row?.makes);   /* row.makes: Miraculous Intervention above your level (0.39.0) */
/** A player's question taken apart for its window (0.68.0): what happens, and what the reaction would do. The row's words are one line, "The wolf is
    moving out of your reach. React with Reactive Strike? (more)": the window says the first part large and names the reaction on its button. Numbers the
    row carries come last; a reaction with nothing written gets its rule in a few words. */
export function promptParts(x = {}) {
  const words = String(x.words ?? "").trim(), m = words.match(/^([\s\S]*?)\s*(?:React with [^?(]*(?:\(([^?]*)\))?\?|Counterspell\?)\s*([\s\S]*)$/);
  const bare = t => String(t ?? "").trim().replace(/^\(([\s\S]*)\)$/, "$1").trim(), cap = t => t ? `${t[0].toUpperCase()}${t.slice(1)}` : t, end = t => t && !/[.!?]$/.test(t) ? `${t}.` : t;
  const num = KNOWN[x.slug]?.pause ? "" : bare(x.numbers ?? x.detail), said = m ? [bare(m[2]), bare(m[3])].filter(Boolean) : [];
  const all = [...said.map(t => num && t.endsWith(`(${num})`) ? t.slice(0, -num.length - 2).trim() : t).filter(t => t && t !== num), num].filter(Boolean).map(t => end(cap(t)));
  const does = x.slug === "shield-block" && x.spellShield ? SPELL_SHIELD : x.slug === "glimpse-of-redemption" && x.value != null ? glimpseSays(x.value) : EFFECTS[x.slug];
  if (!all.length && does) all.push(does + (KNOWN[x.slug]?.reach && /manipulate/i.test(`${x.gate ?? ""}`) ? " A critical hit disrupts what they were doing." : ""));
  return { what: m ? m[1].trim() : words, effect: all.join(" ") };
}
/* by the rules (Player Core): Reactive Strike; Shield Block; Reactive Shield; Nimble Dodge */
const EFFECTS = { "reactive-strike": "Make a melee Strike at them, with no multiple attack penalty.", "attack-of-opportunity": "Make a melee Strike at them, with no multiple attack penalty.",
  "shield-block": "Your shield's Hardness comes off the damage; you and the shield each take what is left.", "reactive-shield": "Raise your shield: its AC bonus counts against this hit.", "nimble-dodge": "+2 circumstance bonus to AC against this attack." };
/* 0.69.0 (F4): the Shield spell isn't a shield on an arm: it ends when it blocks (Player Core, Shield) */
const SPELL_SHIELD = "Your Shield spell's Hardness comes off the damage and you take what is left. The spell then ends, and you can't cast it again for 10 minutes.";
/** What Glimpse of Redemption does, for its window (0.69.0, F7; Player Core 2 pg. 93). resist: 2 + the champion's level. */
export const glimpseSays = resist => `The enemy must choose: repent, and your ally takes none of this damage, or refuse, and your ally resists ${resist} of it and the enemy is left weakened.`;
/** How much of a countdown is left, 0 to 1. */
export const countShare = (left, total) => !(total > 0) ? 0 : Math.max(0, Math.min(1, left / total));
/** The rows that are asked before an attack and raise AC against it (circumstance bonuses, so only the best counts). */
export const AC_ROWS = Object.keys(KNOWN).filter(k => KNOWN[k].ac);

/** The trigger line of a reaction's description (HTML), in plain words, or null. */
export function triggerOf(html = "") {
  const m = String(html).match(/<strong>\s*Trigger\s*<\/strong>\s*([\s\S]*?)(?:<\/p>|<hr|<strong>|$)/i);
  /* 0.47.1 (F9): inline links ("@UUID[...]{Grabbed}") read as their label, not their raw code; a check with no label as "DC 20 Reflex" (review 13) */
  return m ? m[1].replace(/@\w+\[(?:[^\[\]]|\[[^\]]*\])*\]\{([^}]*)\}/g, "$1").replace(/@Check\[([a-z-]+)[^\]]*?\bdc:(\d+)[^\]]*\]/gi, (m, t, dc) => `DC ${dc} ${t[0].toUpperCase()}${t.slice(1)}`).replace(/@Check\[([a-z-]+)[^\]]*\]/gi, (m, t) => `${t[0].toUpperCase()}${t.slice(1)}`).replace(/@\w+\[(?:[^\[\]]|\[[^\]]*\])*\]/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim() || null : null;
}
/** A creature's reactions from its items ({ slug, name, actionType, description }): the known ones with their row, the others with their trigger. */
export function reactionsOf(items = []) {
  const out = [], seen = new Set();
  for (const it of items) {
    if (it?.actionType !== "reaction") continue;
    /* 0.58.0 (EB-54): a homebrew copy with its own slug is known by its name, as PF2e would slug it */
    const byName = String(it.name ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), slug = KNOWN[it.slug] ? it.slug : KNOWN[byName] ? byName : it.slug;
    /* 0.59.0 (EB-47): rows of one name merge only when they are aliases (Attack of Opportunity is Reactive Strike); the two Counterspells are kept apart by
       the entries they spend from, so a creature with both is offered both */
    const row = KNOWN[slug], key = row ? (row.entries ? slug : row.name) : it.slug ?? it.name; if (seen.has(key)) continue;
    if (row && !!row.spell !== !!it.spell) continue;   /* a spell's row is only for the spell, a feat's only for the feat */
    seen.add(key);
    out.push(row ? { slug, name: row.name, known: true, ...(it.spell ? { spell: it.spell } : {}) } : { slug: it.slug ?? null, name: it.name, known: false, trigger: triggerOf(it.description) });
  }
  return out;
}
/** Does a known reaction fit this gate? who: what the glue read of the reactor ({ inReach, isTarget, shieldRaised, hasShield }); what: the action
    ({ melee, damageTypes }). Unknown reactions never fit: they are shown to the GM, never asked (Rhea, 2026-11-09: prompted only when they have the right one). */
export function fits(slug, gate, who = {}, what = {}) {
  const row = KNOWN[slug]; if (!row || !row.gates.includes(gate)) return false;
  if (row.reach && !who.inReach) return false;
  if (row.target && !who.isTarget) return false;
  if (row.ally && (!who.isAlly || who.isTarget || !who.inAura)) return false;   /* an ally, never itself, and the aura rule holds (Rhea, PR-8) */
  if (row.spell && !who.canCast) return false;
  if (row.needs === "raised" && !who.shieldRaised) return false;
  if (row.needs === "shield" && (!who.hasShield || who.shieldRaised)) return false;   /* already raised: nothing to gain */
  if (row.melee && !what.melee) return false;
  /* the Shield spell blocks any spell or magical effect, physical or not, attack or not (its text; 0.67.2: the party's, as monsterBlock does for a monster's) */
  const spellBlock = slug === "shield-block" && !!who.spellShield && !!what.magic;
  if (slug === "shield-block" && gate === "harm" && !(spellBlock && what.attack === false)) return false;   /* an attack asked at its hit */
  if (row.unburdened && who.encumbered) return false;   /* Nimble Dodge: "You are not encumbered" (0.67.2) */
  if (row.physical && !spellBlock && (what.damageTypes?.length ? !what.damageTypes.some(t => PHYSICAL.includes(t)) : false)) return false;   /* unknown types: offer it */
  /* a monster casting (0.36.0): who: { hasSame (a copy it can spend), knowsIt, dist (ft to the caster), tradition, spellRank }; what: the cast
     { rank, tradition, damaging, teleport } */
  if (row.counter === "same" && !who.hasSame) return false;
  if (row.recognize && who.knowsIt) return false;
  if (row.range && !(Number(who.dist) <= row.range)) return false;
  if (row.maxRank && !(Number(what.rank) <= row.maxRank)) return false;
  if (row.damaging && !what.damaging) return false;
  if (row.teleport && !what.teleport) return false;
  if (row.tradition && (!what.tradition || what.tradition !== who.tradition || !(Number(what.rank) <= Number(who.spellRank)))) return false;
  /* Moments A to C (0.37.0): who adds { distTarget (ft from the reactor to the creature attacked), isAllyOfTarget, familiarNear, offGuard, canBleed,
     freqOk, inAura }; what adds { ranged, strike, degree (the hit's), close (unarmed or a non-reach melee weapon), attack (the harm came from an attack) } */
  if (row.guard && !(who.isTarget ? !row.other : who.isAllyOfTarget && Number(who.distTarget) <= row.guard)) return false;   /* you, or an ally within range */
  if (row.ranged && !what.ranged) return false;
  if (row.strike && what.strike === false) return false;
  if (row.attack && what.attack === false) return false;
  if (row.notCrit && what.degree !== 2) return false;
  if (row.critOnly && what.degree !== 3) return false;
  if (row.close && !what.close) return false;
  if (row.dmg && what.damageTypes?.length && !what.damageTypes.some(t => row.dmg.includes(t))) return false;   /* unknown types: offer it */
  if (row.familiar && !who.familiarNear) return false;
  if (row.aware && who.offGuard) return false;
  if (row.bleeds && who.canBleed === false) return false;
  if ((row.freq || row.perAttacker) && who.freqOk === false) return false;   /* review 4 (0.37.0): Calcifying Sand's hour per attacker */
  if (row.own && !who.inAura) return false;   /* in your own aura (Volcanic Escape: your kinetic aura) */
  /* Moments D and F (0.38.0): what adds { drops (the hit as rolled could take the creature to 0 HP), dies (and that would kill it), death (a death
     effect), isSpell, traits, savers (how many will save), degree (the save's, at "saved") }; who adds { targetLiving, wounded, alsoSaves, elementSlot } */
  if (row.drop && gate === "harm" && !what.drops) return false;
  if (row.dies && (!what.dies || what.death)) return false;
  if (row.living && who.targetLiving === false) return false;
  if (row.notWounded && who.wounded) return false;
  if (row.failed && gate === "saved" && !(Number(what.degree) <= 1)) return false;
  if (gate === "saved" && row.other && who.alsoSaves) return false;   /* Champion's Sacrifice: an effect that doesn't affect you */
  if (row.spellOnly && !what.isSpell) return false;
  if (row.traitsAny && !(what.traits ?? []).some(t => row.traitsAny.includes(t))) return false;
  if (row.others && !(Number(what.savers) > 1)) return false;
  if (row.will && what.saveStat && what.saveStat !== "will") return false;   /* its bonus is to the Will save (review 9) */
  if (row.element && !who.elementSlot) return false;
  if (row.critFail && what.degree !== 0) return false;
  if (row.affected && !(Number(what.degree) <= 2)) return false;
  /* Moments G to I (0.39.0): who adds { auraFt (your champion's aura, 0 when none), targetInMyAura }; what adds { cond (the condition gained),
     foeTraits (the monster's traits) }. A zone row on a move fits here; moveGates decides where along the route it falls. */
  if (row.myAura && !(Number(who.auraFt) > 0)) return false;
  if (row.myAura && gate === "attack" && !(what.ranged && who.targetInMyAura)) return false;
  if (row.conds && !row.conds.includes(what.cond)) return false;
  if (row.foe && !(what.foeTraits ?? []).some(t => row.foe.includes(t))) return false;
  return true;
}
/* ---------- Moments D and F (0.38.0) ---------- */
/** Would this damage take the creature to 0 HP? hp, temp (and stamina): what it has now; hit: the damage (as rolled at the question, PF2e's own
    figure once applied). Only a creature that is up can drop. */
export const dropsFrom = ({ hp = 0, temp = 0, sp = 0, hit = 0 } = {}) => Number(hp) > 0 && Number(hit) >= Number(hp) + Number(temp) + Number(sp);
/** Would this damage kill it (Breath of Life's "would die")? An NPC dies at 0 HP; a character dies of massive damage (twice its maximum HP) or when
    the dying value it is knocked out with (1, 2 on a critical, plus its wounded value) reaches its dying maximum (4 less doomed). Player Core pg. 411. */
export function diesFrom({ character = true, hp = 0, temp = 0, sp = 0, max = 0, spMax = 0, hit = 0, wounded = 0, dyingMax = 4, crit = false } = {}) {
  if (!dropsFrom({ hp, temp, sp, hit })) return false;
  if (!character) return true;
  if (Number(max) > 0 && Number(hit) >= 2 * (Number(max) + Number(spMax))) return true;
  return 1 + (crit ? 1 : 0) + (Number(wounded) || 0) >= (Number(dyingMax) || 4);
}
/** Martyr's Intervention: the creature stays at 1 HP and the caster takes what it was spared. before: its HP and temporary HP before the damage;
    dealt: the full damage (PF2e's figure). */
export const martyrShare = (before = 0, dealt = 0) => Math.max(0, (Number(dealt) || 0) - Math.max(0, (Number(before) || 0) - 1));
/** Breath of Life's healing: 5d8, 1d8 more per 2 ranks above 5th. */
export const breathDice = rank => `${5 + Math.floor((rnk(rank) - 5) / 2)}d8`;
/** Prophet's Luck's bonus or penalty: 1, 2 from 6th rank, 3 from 9th. */
export const prophetBy = rank => rnk(rank) >= 9 ? 3 : rnk(rank) >= 6 ? 2 : 1;
/** Was the prophecy right? predict: "success" (a success or a critical success) or "failure"; degree: the save's. */
export const prophetRight = (predict, degree) => (predict === "success") === (Number(degree) >= 2);
/** Elemental Counter: the elements that counter a spell of each element (Rage of Elements: wood or plant counter earth, earth water, water fire,
    fire metal, metal wood or plant). */
export const ELEMENT_COUNTERS = { earth: ["plant", "wood"], water: ["earth"], fire: ["water"], metal: ["fire"], plant: ["metal"], wood: ["metal"] };
export const counteringElements = (traits = []) => [...new Set((traits ?? []).flatMap(t => ELEMENT_COUNTERS[t] ?? []))];
/** Skeptic's Defense's counteract rank: half the character's level, rounded up. */
export const skepticRank = level => Math.max(1, Math.ceil(lvl(level) / 2));
/** Know Oneself: a critical failure becomes a failure. */
export const knowOneself = degree => degree === 0 ? 1 : degree;
/** Schadenfreude by the foe's Will save: what it gets for 1 round, or null. */
export const schadenBy = degree => degree === 3 ? null : degree === 2 ? { penalty: true } : degree === 1 ? { stupefied: 1 } : { stupefied: 2, stunned: 1 };
/** What a row of Moments D and F would do, for its button (numbers worked out when it is asked). */
export function rx4Detail(x = {}) {
  const row = KNOWN[x.slug] ?? {};
  if (row.pause) return "then make it yourself; the turn waits for the GM";
  switch (x.slug) {
    case "martyrs-intervention": return `${x.ally ? `${x.ally} stays` : "they stay"} at 1 HP; you take the rest of the damage, and you both become wounded (cast only if it is needed)`;
    case "breath-of-life": return `${x.ally ? `${x.ally} doesn't die and regains` : "you don't die and regain"} ${breathDice(x.rank)} HP (cast only if it is needed)`;
    case "divine-grace": return "+2 circumstance to your save against this spell";
    case "inspiring-resilience": return `allies within 30 feet get +${x.undead ? 2 : 1} circumstance to their Will save against it`;
    case "skeptics-defense": return `counteract it: Intimidation +${x.mod ?? 0} against DC ${x.dc ?? "?"}, rank ${x.myRank ?? 1}; on a success you ignore it`;
    case "elemental-counter": return `spend your ${x.slotName ?? "spell"} (rank ${x.myRank ?? 1}) to counteract it: +${x.mod ?? 0} against DC ${x.dc ?? "?"}`;
    case "prophets-luck": return `${x.predict === "failure" ? `-${prophetBy(x.rank)}` : `+${prophetBy(x.rank)}`} status to ${x.ally ?? "the"} save; right: +1 status to your saves for 10 minutes, wrong: -1 to theirs`;
    case "know-oneself": return "your critical failure becomes a failure";
    case "schadenfreude": return `its Will save against your spell DC${x.dc ? ` ${x.dc}` : ""} (stupefied, or worse)`;
    default: return "";
  }
}
/** The sentence for one of these. who: the monster as the reactor may see it; ally: the creature it is about, when it isn't the reactor; gate: harm, save or saved. */
export function rx4Words(x = {}, who = "A creature", ally = null, gate = "harm", kind = "") {
  const what = gate === "harm" ? `${who} is about to ${x.slug === "breath-of-life" ? "kill" : "drop"} ${ally ?? "you"}`
    : gate === "save" ? `${who}'s ${kind || "spell"} calls for ${ally ? `${ally}'s` : "your"} save`
    : `${ally ?? "You"} ${x.degree === 0 ? "critically failed" : "failed"} ${ally ? "the" : "your"} save against ${who}'s ${kind || "effect"}`;
  return `${what}. React with ${x.reaction ?? KNOWN[x.slug]?.name}?`;
}
/** The window a row of the damage moment is asked in (0.37.1, seen live 2026-11-17: a character's Blazing Spirit and Deflecting Wave opened as two
    windows stacked on the same spot, the lower one hidden). A reaction that protects someone else (a champion picking which ally, Warping Pull) and
    Scintillating Safeguard's one row when it is for an ally keep a group of their own, so their window lists the allies; a reactor's own rows get
    none, so they share the character's one window (one window per character and moment, 0.36.0). x: the row ({ id, slug, token }); targetId: the creature the damage is for. */
export const harmGroup = (x, targetId) => x.token !== targetId ? x.id : null;
/** Where along a move the "move" gates fall. route: squares from where it stands to where it ends; mover: { size, elev }; reactors: [{ id, pos, span,
    elev, reach }]. A reactor is asked once per move action, before the mover leaves the first square of the route that is within its reach (the end
    square isn't left). Returns [{ k, ids }] by route index, in order. from: gates only from this index on (a move resumed after an earlier gate). */
export function routeGates(route = [], mover = {}, reactors = [], { from = 0, done = [] } = {}) {
  const out = new Map(), asked = new Set(done);
  for (let k = from; k < route.length - 1; k++) for (const r of reactors) {
    if (asked.has(r.id)) continue;
    const d = distanceBetween({ x: route[k][0], y: route[k][1], size: mover.size ?? 1, elev: mover.elevs?.[k] ?? mover.elev ?? 0 },   /* the height at that square of the move (0.61.0, EB-47) */ { x: r.pos[0], y: r.pos[1], size: r.span ?? 1, elev: r.elev ?? 0 }, { reach: r.reach });
    if (d <= r.reach) { asked.add(r.id); if (!out.has(k)) out.set(k, []); out.get(k).push(r.id); }
  }
  return [...out].sort((a, b) => a[0] - b[0]).map(([k, ids]) => ({ k, ids }));
}
/** The degree of an attack roll against a DC, as the rules count it: 10 over is a critical, under by 10 a critical failure, a natural 20 one better
    and a natural 1 one worse. 0 critical failure .. 3 critical success. */
export function degreeAgainst(total, natural, dc) {
  let d = total >= dc + 10 ? 3 : total >= dc ? 2 : total <= dc - 10 ? 0 : 1;
  if (natural === 20) d++; else if (natural === 1) d--;
  return Math.max(0, Math.min(3, d));
}
/** The circumstance cover bonus PF2e already put in an attack's DC, from the attack card's roll options (`target:cover-bonus:<n>`; 0.29.1, bug B-3).
    Visioner's cover is a modifier predicated on the attacker, so it reads as disabled on the target's AC outside the roll: without this a reaction's
    +2 was added on top of a cover bonus the DC already held, though circumstance bonuses don't stack. options: the card's `context.options`. */
export function coverInDc(options = []) {
  let best = 0;
  for (const o of Array.isArray(options) ? options : []) { const m = /^target:cover-bonus:(\d+)$/.exec(String(o)); if (m) best = Math.max(best, Number(m[1])); }
  return best;
}
/** What a reaction that raises AC adds to a DC: only what it beats of the circumstance bonus already counted (circumstance bonuses don't stack).
    bonus: the reaction's; had: the best circumstance bonus already in the DC. */
export const acAdds = (bonus, had) => Math.max(0, (Number(bonus) || 0) - Math.max(0, Number(had) || 0));
/** What the reactor is told, in a sentence. who: the mover as the reactor may see it ("The Sod Hound" or "A creature"); kind: the monster's action.
    whom (0.39.2): the reactor's name, for the GM's card, which never says "you" (close-out sitting 1: "Goblin Warrior attacks you." on her card). */
export function gateWords(gate, who, { kind = "", reaction = "", whom = "" } = {}) {
  const you = whom || "you", reach = whom ? "in reach" : "in your reach", aura = whom ? `${whom}'s champion's aura` : "your champion's aura";
  const W = { move: `${who} is moving out of a square ${reach}`, stay: `${who} ${kind || "uses a move action"} ${reach}`, manipulate: `${who} uses a manipulate action ${reach}${kind ? ` (${kind})` : ""}`,
    ranged: `${who} makes a ranged attack ${reach}`, attack: `${who} attacks ${you}`, hit: `${who}'s ${kind || "Strike"} hits ${you}`,
    harm: `${who} is about to damage ${kind || (whom ? "an ally" : "your ally")}, and both are in ${aura}`, area: `${who}'s ${kind || "spell"} is about to catch ${you} in its area`,
    cast: `${who} is casting ${kind || "a spell"}`, save: `${who}'s ${kind || "spell"} calls for a save`, saved: `A save against ${who}'s ${kind || "spell"} went badly` };
  return `${W[gate] ?? who}. React with ${reaction}?`;
}
/** A spell or magical effect, by its type or its traits (what the Shield spell can block, 0.67.2): a dragon's breath has a tradition's trait (arcane), not
    "magical", and an impulse is magical by its own rule. */
export const magicalTraits = (traits = []) => traits.some(t => ["magical", "arcane", "divine", "occult", "primal", "impulse"].includes(t));
/** Shield Block with the Shield spell, against a spell that hits by a save or by itself (0.67.2): the player's sentence, then her card's. */
export const blockWords = (who, monster, name, hit) => ({ words: `${who}'s magic is about to do ${hit} damage to you. React with Shield Block (your Shield spell blocks any magic, then ends)?`, gmWords: `${monster}'s magic is about to do ${hit} damage to ${name}. React with Shield Block (the Shield spell blocks any magic, then ends)?` });
/** What a reaction asked on the card or the prompt resolved to, from the answers: "react" (and the reactor finished: "done"), "pass", "timeout",
    "continue" (the GM went on). A list is finished when no one is left to answer. */
export function finished(list = []) { return list.every(x => ["done", "pass", "timeout", "continue"].includes(x.answer)); }
/** The rows another answer settles (0.27.0): a creature has one reaction, so once one of its rows is being used its other rows that spend the reaction
    are skipped. rows: [{ id, token, free }]; answers: { id: answer }. Returns the ids to skip. */
export function spentRows(rows = [], answers = {}) {
  const using = new Set(rows.filter(x => !x.free && ["react", "done"].includes(answers[x.id])).map(x => x.token));
  return rows.filter(x => !x.free && using.has(x.token) && !answers[x.id]).map(x => x.id);
}
/** When a question's countdown ends (server-clock ms), or 0 for none: only rows a player answers in their own window count down; rows the GM answers
    on her card wait (Rhea, 2026-11-09, 0.20.1). secs 0 is no countdown. */
export function untilFor(rows = [], secs = 0, now = 0) { return secs > 0 && rows.some(x => x.to === "player") ? now + secs * 1000 : 0; }
/** Does "Skip the rest" do more than the one open row's own Pass (0.78.0)? Not when all that is left is a single question for the GM with its buttons beside it. */
export function skipShown(rows = [], answers = {}) { const open = rows.filter(x => !["done", "pass", "timeout", "continue"].includes(answers[x.id])); return !(open.length === 1 && open[0].to === "gm" && !answers[open[0].id]); }
/** What the GM reads when the player asked has gone (0.79.0): a React waits for Done with no limit, and nobody was left to press it. answer: the row's so far; skip: the name
    of the button there that skips the rest. The GM decides; nothing is answered by itself. */
export const goneWords = (name, answer, skip = "Skip the rest") => answer === "react" ? `${name} left: press Done or ${skip}.` : `${name} left: answer here, or press ${skip}.`;
/** Whether the card shows the countdown: time is left and a player row is still unanswered. */
export function countingDown(rows = [], answers = {}, until = 0, now = 0) { return until > now && rows.some(x => x.to === "player" && !answers[x.id]); }
/** The answers as plain words for the card and the history ("Valeros: Reactive Strike", "Test Hero passed"). names: token id → name. */
export function answerWords(list = [], names = {}) {
  return list.map(x => { const n = names[x.token] ?? x.name ?? "Someone";
    return x.answer === "done" ? `${n} used ${x.reaction}` : x.answer === "react" ? `${n} is using ${x.reaction}` : x.answer === "timeout" ? `${n} didn't answer in time (${x.reaction} passed)` : x.answer === "continue" ? `${n}'s ${x.reaction} was skipped` : `${n} passed on ${x.reaction}`; });
}

/* ---------- monsters reacting on players' turns (0.21.0) ----------
   Rhea, 2026-11-09: a monster with Angel and Auto ticked takes a Reactive Strike by itself, any other monster's is Do it / Skip on her card; every
   trigger the rule names counts ("basically it should be anything that the rules state"; a spell only through its own traits); and when the module
   isn't sure a trigger happened it always comes to her card, even for an Auto monster. Reactive Strike (Rage of Elements pg. 233; Player Core, checked
   on Archives of Nethys 2026-11-09): a creature within reach uses a manipulate action or a move action, makes a ranged attack, or leaves a square
   during a move action it is using. Each function says what the module saw and how sure it is: { gate, sure, kind, why }. */
/** The reactions the module runs for a monster: Reactive Strike under either slug (and, by its text, "As Reactive Strike, but ...": wording.mjs `strikeKin`, 0.67.0). A monster's other reactions are listed for the GM, never run. */
export const MONSTER_REACTIONS = ["reactive-strike", "attack-of-opportunity"];
/* Foundry's movement actions that are move actions leaving squares (PF2e 8.7.0 names them Stride, Crawl, Climb, Swim, Fly, Burrow, Leap). Teleports
   (blink, displace) aren't move actions that leave squares. There is no "step": a one-square walk can be a Step, which triggers nothing. */
const MOVE_ACTIONS = ["walk", "crawl", "climb", "swim", "fly", "burrow", "jump"], TELEPORTS = ["blink", "displace"];
/** Which walk a movement belongs to (0.68.2). Foundry breaks a move that crosses the edge of stairs into several, each naming the ones before it in
    `chain`. walks: first movement's id → what was read of the whole walk; kept until its last part (or half an hour, for one that never went on). */
export function wholeWalk(walks, movement, now = 0) {
  const id = movement.chain?.[0] ?? movement.id, had = movement.chain?.length ? walks.get(id) : null, walk = had ?? {};
  walk.at = now;
  for (const [k, w] of walks) if (now - w.at > 1800000) walks.delete(k);   /* the player may sit on the question for a while */
  walk.first = !had;
  if (movement.pending?.waypoints?.length) walks.set(id, walk); else walks.delete(id);
  return walk;
}
/** The scene and token a region's question on moving is about ("Change Level", a teleporter's "Teleport?"), from its window id, or null (0.68.2). */
export function regionAskFor(id) { const m = /^dialog-Scene\.(\w+)\.Region\.\w+\.RegionBehavior\.\w+-(\w+)$/.exec(String(id ?? "")); return m ? { scene: m[1], token: m[2] } : null; }
/** A token move as a trigger. action: Foundry's movement action; squares: how many squares it left; ownTurn: it is the mover's turn; stepped: the mover
    posted a Step card just before; strode: a Stride card just before; difficult: a square it entered is difficult terrain; landSpeed: its land Speed
    in feet (null when unknown); keyboard: moved by the movement keys; script: moved by a script or another module. Returns null (no trigger) or { gate: "move", sure, kind, why } (and `steps`: how many Steps it could have been).
    Rhea, 2026-11-15 (q-33): "a step is 5ft anf a stride is anything more then 5ft. Can't you use that as your guide?": one walked square on its own
    turn is a Step, unless a Step can't go there (difficult terrain, a Speed other than land, a land Speed under 10: Player Core pg. 418, checked on
    Archives of Nethys 2026-11-15) or a Stride card says otherwise. And "they couild go 2 or 3 steps in a row": one walk of 10 or 15 ft could be
    Steps or a Stride, so the player is asked (`steps`), never the module guessing. */
export function moveTrigger({ action = "walk", squares = 0, ownTurn = true, stepped = false, strode = false, difficult = false, landSpeed = null, keyboard = false, script = false } = {}) {
  if (!(squares > 0) || TELEPORTS.includes(action)) return null;
  if (squares === 1 && action === "walk" && stepped) return null;
  if (!MOVE_ACTIONS.includes(action)) return { gate: "move", sure: false, kind: "moved", why: `The move was made as "${action}", which may not be a move action.` };
  if (!ownTurn) return { gate: "move", sure: false, kind: "moved", why: "That was outside the mover's own turn: being pushed or pulled doesn't trigger this." };
  const canStep = action === "walk" && !strode && !difficult && !(landSpeed != null && landSpeed < 10);
  /* the movement keys move one square a press, so a Stride by keys is a row of one-square moves: those stay the GM's to judge, as before q-33 */
  if (canStep && squares <= 3 && script) return { gate: "move", sure: false, kind: `moved ${squares * 5} feet`, why: "A script or another module made the move, which may not be a move action." };   /* never the player's to answer for */
  if (canStep && squares === 1 && keyboard) return { gate: "move", sure: false, kind: "moved one square", why: "One square with the movement keys: a Step doesn't trigger this, a Stride does." };
  if (canStep && squares === 1) return null;   /* a Step */
  if (canStep && squares <= 3) return { gate: "move", sure: false, kind: `moved ${squares * 5} feet`, steps: squares, why: `${squares === 2 ? "Two" : "Three"} Steps don't trigger this, a Stride does.` };
  const kind = action !== "walk" || squares > 3 ? "left a square" : strode ? "strode" : difficult ? "strode into difficult terrain (a Step can't go there)" : landSpeed != null && landSpeed < 10 ? "strode (with a Speed under 10 feet it can't Step)" : "left a square";
  return { gate: "move", sure: true, kind };
}
export const STEPS_WORDS = { 2: "two", 3: "three" };
/* Action cards whose movement shows as a token move (the move tells; the card would only ask twice), and the two move actions that leave no square. */
const MOVERS = ["stride", "crawl", "leap", "fly", "swim", "climb", "burrow", "sneak", "tumble-through", "long-jump", "high-jump", "balance", "mount", "travel"];
/* A failed check for one of these moves nobody, but it was a move action, and one that leaves no square triggers as it ends (0.78.1). A failed Tumble
   Through triggers "as if you had moved out of the square you started in" (Player Core); a critically failed High Jump falls where it stands. A failed
   Long Jump and a plain failed High Jump still Leap: their move tells. */
const STUCK = { balance: 1, climb: 1, swim: 1, "tumble-through": 1, "high-jump": 0 };
/** Is a failed check for a move the end of the move just dragged (0.79.0)? A player drags past a monster and then rolls Tumble Through for that drag: the
    drag asked the monster already. last: { at, turn, action (the drag's movement action), through (it entered an enemy's space) }. A drag within 15 s
    is that move; up to a minute later only one that shows it: through an enemy for a Tumble Through, moved as a climb or a swim for those. */
export const sameMove = (last, { slug, turn, now = 0 } = {}) => !!last && Object.hasOwn(STUCK, slug ?? "") && last.turn === turn && now >= last.at
  && (now - last.at <= 15000 || (now - last.at <= 60000 && (slug === "tumble-through" ? !!last.through : last.action === slug)));
const STAYS = { stand: "stood up", "drop-prone": "dropped prone" };
/* Consumables whose activation is an Interact (manipulate) by their own rules: drinking, applying, injecting. Others vary (a talisman is usually free). */
const HAND_CONSUMABLES = ["potion", "elixir", "oil", "mutagen", "drug"];
/** What a chat card says of its action, from its HTML (flavor and content) and roll options. PF2e's own action cards (Interact, Stand, Step) carry no
    flags: the title is in `<h4 class="action"><strong>`, the traits in `class="tag" data-slug`. A check rolled for an action names it in the option
    `action:<slug>`; an item's card names its traits and slug in `item:trait:<x>` and `item:slug:<x>` (with or without `origin:`). itemCard: an item
    shown in chat, not used. Returns { traits, title, slug, itemCard }. */
export function readCard(html = "", options = [], traits = []) {
  const h = String(html), out = new Set(traits.filter(Boolean));
  for (const x of options) { const m = /(?:^|:)item:trait:([a-z0-9-]+)$/.exec(x); if (m) out.add(m[1]); }
  for (const m of h.matchAll(/<[^>]*class="tag[^"]*"[^>]*>/g)) { const s = /data-slug="([a-z0-9-]+)"/.exec(m[0]); if (s) out.add(s[1]); }
  for (const m of h.matchAll(/<[^>]*data-slug="([a-z0-9-]+)"[^>]*class="tag[^"]*"[^>]*>/g)) out.add(m[1]);
  const title = /<h4 class="action">\s*<strong>([^<]+)<\/strong>/.exec(h)?.[1]?.trim() ?? null;
  const slug = options.map(x => /^action:([a-z0-9-]+)$/.exec(x)?.[1] ?? /(?:^|:)item:slug:([a-z0-9-]+)$/.exec(x)?.[1]).find(Boolean) ?? (title ? title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") : null);
  return { traits: [...out], title, slug, itemCard: /class="[^"]*\bitem-card\b/.test(h) };
}
/** A chat card as a trigger. card: { type (PF2e's context type or null), ranged, spell (it is a cast card), consumable (its category, or true when
    unknown), degree (0 to 3, a check's), traits ([] of slugs from the card's tags, its origin and its context), slug (the action's, sluggified), name }. Returns null,
    { step: true } (a Step: the next one-square move is no trigger), or { gate, sure, kind, why }. */
export function cardTrigger(card = {}) {
  const traits = card.traits ?? [], name = card.name || "an action";
  /* 0.67.0: a concentrate action sets off only a monster whose own text says so (a balor, a mummy pharaoh): the runner offers it to those alone */
  const focused = traits.includes("concentrate") ? { gate: "concentrate", sure: true, kind: `${card.spell ? "cast" : "used"} ${name} (a concentrate action)` } : null;
  if (card.type === "attack-roll") return card.ranged ? { gate: "ranged", sure: true, kind: "made a ranged attack" } : null;
  if (card.type && !["spell-cast", "skill-check", "perception-check"].includes(card.type)) return null;   /* damage, saves and the like follow an action already seen */
  if (card.spell) return traits.includes("manipulate") ? { gate: "manipulate", sure: true, kind: `cast ${name} (manipulate)` } : focused;   /* only by its own traits (Rhea) */
  if (card.consumable) return HAND_CONSUMABLES.includes(card.consumable) || traits.includes("manipulate") ? { gate: "manipulate", sure: true, kind: `used ${name} (an Interact)` }
    : { gate: "manipulate", sure: false, kind: `used ${name}`, why: `If activating ${name} was a manipulate action, this triggers.` };
  if (card.slug === "step") return { step: true };
  if (card.slug === "stride") return { stride: true };   /* the move itself is the trigger; the card says it wasn't Steps (q-33) */
  if (card.slug === "release") return null;   /* Release has the manipulate trait and triggers nothing (Player Core pg. 417) */
  if (traits.includes("manipulate")) return { gate: "manipulate", sure: true, kind: `used ${name} (manipulate)` };
  if (traits.includes("move")) { if (Object.hasOwn(STAYS, card.slug ?? "")) return { gate: "stay", sure: true, kind: STAYS[card.slug] };
    if (Object.hasOwn(STUCK, card.slug ?? "") && card.type === "skill-check" && card.degree != null && card.degree <= STUCK[card.slug]) return { gate: "stay", sure: true, kind: `failed to ${card.slug.replace(/-/g, " ")} (a move action)` };
    return MOVERS.includes(card.slug) ? null : { gate: "stay", sure: true, kind: `used ${name} (a move action)` }; }
  return focused;
}
/** An item changing hands with no card (PF2e posts none for drawing, stowing or picking up). before/after: { carry, hands }. Letting go (dropped, or
    fewer hands on something still held) is a Release and triggers nothing. Something coming into a hand on its own turn (drawn, picked up, a second
    hand on the grip) is an Interact, sure (Rhea, 2026-11-15, q-33: "Yes, all by rule"); anything else (put away, or outside its turn) is an
    Interact only if it was done as an action at all: never sure. */
export function equipTrigger(before = {}, after = {}, name = "an item", ownTurn = false) {
  const b = { carry: before.carry ?? "worn", hands: before.hands ?? 0 }, a = { carry: after.carry ?? b.carry, hands: after.hands ?? b.hands };
  if (a.carry === b.carry && a.hands === b.hands) return null;
  if (a.carry === "dropped" || (a.carry === "held" && b.carry === "held" && a.hands < b.hands)) return null;
  const did = a.carry === "held" && b.carry !== "held" ? "drew or picked up" : b.carry === "held" && a.carry !== "held" ? "put away" : a.carry === "held" ? "changed its grip on" : "moved";
  if (ownTurn && a.carry === "held" && (b.carry !== "held" || a.hands > b.hands)) return { gate: "manipulate", sure: true, kind: `${did} ${name} (an Interact)` };
  return { gate: "manipulate", sure: false, kind: `${did} ${name}`, why: `No action card came with it: that is an Interact (manipulate) if done as an action.` };
}
/** Prone coming off with no Stand card: on its own turn that is a Stand, a move action (Rhea, 2026-11-15, q-33). Outside its turn it is no trigger
    (the condition was taken off, nothing was done). */
export function proneOffTrigger({ ownTurn = true, stood = false } = {}) {
  return ownTurn && !stood ? { gate: "stay", sure: true, kind: "stood up (Prone came off on its own turn)" } : null;
}
/** The squares a token passed, from the squares of its waypoints (the first is where it started): straight runs between them, one square a step. */
export function squaresAlong(points = []) {
  const out = []; for (const p of points) { if (!out.length) { out.push([p[0], p[1]]); continue; }
    let [x, y] = out.at(-1); while (x !== p[0] || y !== p[1]) { x += Math.sign(p[0] - x); y += Math.sign(p[1] - y); out.push([x, y]); } }
  return out;
}
/** The mover's height at each square `squaresAlong` gives for the same points (0.61.0, EB-47): points [x, y, elev]; between two points the height
    changes evenly square by square, as a flight drawn with waypoints climbs. A point with no height keeps the one before it (0 at the start). */
export function elevAlong(points = []) {
  const out = []; let prev = null;
  for (const p of points) { const e = Number.isFinite(Number(p?.[2])) && p?.[2] != null ? Number(p[2]) : (prev?.[2] ?? 0);
    if (!prev) { out.push(e); prev = [p[0], p[1], e]; continue; }
    const n = Math.max(Math.abs(p[0] - prev[0]), Math.abs(p[1] - prev[1]));
    for (let s = 1; s <= n; s++) out.push(prev[2] + (e - prev[2]) * s / n);
    prev = [p[0], p[1], e]; }
  return out;
}
/** How much of `hit` resistances surely take off before a shield's Hardness (0.61.0, EB-47, Shield of Reckoning). For each damage type its best matching
    resistance ("all-damage", and "physical" for bludgeoning, piercing and slashing); with one type that is the figure, with several (the split of the total
    unknown) the smallest of them, 0 when any type has none, so the shield is never spared what it should take. Never more than the damage. A resistance
    with exceptions (e.g. "physical except silver") is left out for the same reason. resists: [{ type, value, exceptions? }]. */
export function resistedOf(hit = 0, types = [], resists = []) {
  const PHYS = ["bludgeoning", "piercing", "slashing"], fits = (r, t) => r.type === t || r.type === "all-damage" || (r.type === "physical" && PHYS.includes(t));
  const list = (resists ?? []).filter(r => r && !(Array.isArray(r.exceptions) && r.exceptions.length)), ts = [...new Set(types ?? [])]; if (!ts.length) return 0;
  const per = ts.map(t => list.filter(r => fits(r, t)).reduce((m, r) => Math.max(m, Number(r.value) || 0), 0));
  return Math.max(0, Math.min(Number(hit) || 0, Math.min(...per)));
}
/** Shield of Reckoning's part of the damage line (0.62.0, seen live: the shield's own loss and its breaking were never said, and the line's numbers
    didn't add up without the ally's resistance). by: the champion; resisted: what resistances took off before the block; over: what the shield takes;
    shield: { name, left, threshold } after the blow, or null when it can't be read. */
export function reckonWords({ by = "", block = 0, resisted = 0, over = 0, shield = null } = {}) {
  const left = shield && Number.isFinite(Number(shield.left)) ? Math.max(0, Number(shield.left)) : null, th = Number(shield?.threshold) || 0;
  const state = left === null ? "" : left === 0 ? `, destroying the ${shield.name}` : `, leaving the ${shield.name} at ${left} HP${th && left <= th ? " and broken" : ""}`;
  return `Shield of Reckoning (${by}): ${resisted > 0 ? `after resistances take off ${resisted} in all, ` : ""}the shield blocks ${block}${over > 0 ? ` and takes ${over}${state}` : ""}`;
}
/** The average of a damage formula's dice and numbers ("1d10 + 4" is 9.5); anything else in it counts for nothing. */
export const meanDamage = formula => [...String(formula ?? "").matchAll(/(-?)\s*(\d+)(?:d(\d+))?/g)].reduce((sum, [, minus, n, die]) => sum + (minus ? -1 : 1) * (die ? +n * (+die + 1) / 2 : +n), 0);
/** Which melee Strike a monster reacts with: the best attack among those that reach, and of equal ones the harder hit (0.68.1: an orc holding a greatclub
    was offered its fist, as good to hit and first in the list). strikes: [{ id, name, ranged, reach, mod, dmg }]; dist in feet; dmg: average damage. */
export function reactionStrike(strikes = [], dist = 5) {
  return strikes.filter(s => !s.ranged && (s.reach ?? 5) >= dist).sort((a, b) => (b.mod ?? 0) - (a.mod ?? 0) || (b.dmg ?? 0) - (a.dmg ?? 0))[0] ?? null;
}
/** The line on the GM's card. o: { monster, target, strike, kind, sure, why, falling, rider } (falling: the name of a strike as it falls, 0.52.0) */
export function offerWords(o = {}) {
  const who = o.target ?? "a creature";
  if (o.took) return `${o.monster ?? "A monster"} used ${o.took}${o.target ? ` against ${o.target}'s attack` : ""}.`;   /* 0.75.0: taken by itself */
  /* 0.76.0: a reaction with a Strike, a save or a move, under its own name */
  if (o.own) return `${o.monster ?? "A monster"} can use ${o.own}${o.strike ? `: a Strike (${o.strike}) at ${who}` : ""}: ${who} ${o.kind ?? "acted"}.${o.does === "save" ? ` Do it posts its card, with ${who}'s save on it.` : ""}${o.sure ? "" : ` Not certain. ${o.why ?? ""}`.trimEnd()}`;
  if (o.byHand && o.moves) return `${o.monster ?? "A monster"} can use ${o.byHand}: ${who} came beside {them}. ${o.moves} Do it, then move {them} yourself; Skip keeps the reaction.`;
  if (o.byHand) return `${o.monster ?? "A monster"} can Step (${o.byHand}): ${who} ended a move beside {them}. ${o.stepTo ? "Do it takes the Step, toward an enemy" : "Do it, then move {them} yourself"}; Skip keeps the reaction.`;
  if (o.gone) return `${o.gone} was taken off the map.`;   /* 0.76.1: with someone inside; the note says what is left */
  if (o.falling && o.none) return `${o.monster ?? "A monster"} fell to 0 HP (${o.falling}).`;   /* nothing to offer: the request's note says why (review 1) */
  if (o.falling) return `${o.monster ?? "A monster"} fell to 0 HP and can use ${o.falling}: a Strike${o.strike ? ` (${o.strike})` : ""} at ${who} before being destroyed.${o.rider ? ` A hit also gives ${o.rider}: put that on ${who}.` : ""}${o.sure ? "" : ` Not certain. ${o.why ?? ""}`.trimEnd()}`;
  return `${o.monster ?? "A monster"} can make a Reactive Strike${o.strike ? ` (${o.strike})` : ""} at ${who}: ${who} ${o.kind ?? "acted"} within reach.${o.sure ? "" : ` Not certain. ${o.why ?? ""}`.trimEnd()}`;
}
/* ---------- a Strike as it falls (0.52.0; the 2026-12-05 game review, finding 1) ----------
   A wight's Final Spite fired at a real table (its reaction card was posted) and nobody made its Strike: the module ran only Reactive Strike for
   monsters. Every creature reaction in PF2e 8.7.2 whose trigger is being reduced to 0 HP (or "would die") was read on 2026-12-05; those whose
   effect is a Strike are this family: Final Spite (eleven texts), Dreadful Spite, Death Frenzy, Death Slam, Death Throe, Final Blow, Reciprocal
   Strike, Parting Shot and Indomitable Beast. Rhea's standing rule (2026-12-05: "all spells or effects that work like smite") makes it the family. */
const plainOf = html => String(html ?? "").replace(/@\w+\[(?:[^\[\]]|\[[^\]]*\])*\]\{([^}]*)\}/g, "$1").replace(/@\w+\[(?:[^\[\]]|\[[^\]]*\])*\]/g, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const NOT_A_WEAPON = new Set(["a", "an", "one", "final", "another", "her", "his", "its", "their", "the", "single"]);
/** A creature's reaction that makes a Strike as it falls, read from the reaction's own text. items: [{ name, slug, actionType, description }].
    Returns { name, slug, weapon, kind, sure, why, rider } or null. weapon: the word before "Strike" when it names one ("claw", "tail", "shovel");
    kind: "melee", "ranged" or "any". sure: false when the text adds something the module can't judge, and why says what (the GM then decides on
    her card, even for a monster on Auto): a frequency, a requirement, a further condition on the trigger, a spell first, a random target, a reload
    or a hit made critical, staying at 1 HP. rider: what a hit adds that the module doesn't put on ("Doomed 1 for 1 minute"). */
export function fallingStrike(items = []) {
  for (const it of items) {
    if (it?.actionType !== "reaction") continue;
    const text = plainOf(it.description);
    const trig = (text.match(/\bTrigger\b([\s\S]*?)(?:\bEffect\b|\bRequirements?\b|$)/i)?.[1] ?? text).trim();
    const eff = (text.match(/\bEffect\b([\s\S]*)$/i)?.[1] ?? text).trim();
    if (!/\b(reduced to 0 (Hit Points|HP)|would die)\b/i.test(trig) || !/\bStrike\b/.test(eff)) continue;
    if (/^(an?|another|any|one)\b/i.test(trig)) continue;   /* another creature falling ("An enemy is reduced to 0 HP") is not this family */
    const word = (eff.match(/\b([A-Za-z-]+) Strike\b/)?.[1] ?? "").toLowerCase();
    const kind = /\bmelee or ranged\b/i.test(eff) ? "any" : word === "melee" ? "melee" : word === "ranged" ? "ranged" : "any";
    const weapon = word && !NOT_A_WEAPON.has(word) && !["melee", "ranged"].includes(word) ? word : null;
    const why = [];
    if (/\bFrequency\b/i.test(text)) why.push(`it can be used only ${(text.match(/\bFrequency\b\s*([^.]*?)\s*(?:Trigger|$)/i)?.[1] ?? "so often").trim()}: check it is unused`);
    if (/\bRequirements?\b/i.test(text)) why.push("it has a requirement to check");
    const more = trig.match(/(?:reduced to 0 (?:Hit Points|HP)|would die)[^,;]*?[,;]?\s*(?:and|while|if|by)\s+([^.]+)/i)?.[1]; if (more) why.push(`its trigger also needs: ${more.trim()}`);
    if (/\bcasts?\b/i.test(eff)) why.push("it may cast a spell instead of striking");
    if (/\brandom\b/i.test(eff)) why.push("the Strike is at a random creature within reach: pick one");
    if (/\breload|critical hit/i.test(eff)) why.push("it reloads and treats a hit as a critical hit");
    if (/avoids being knocked out|remains at 1/i.test(eff)) why.push("it stays at 1 HP instead of falling: set its HP");
    const rider = eff.match(/hit by this Strike is also ([^.]+)/i)?.[1]?.trim() ?? null;
    return { name: it.name, slug: it.slug ?? null, weapon, kind, sure: !why.length, why: why.length ? `${why.join("; ")}.` : null, rider };
  }
  return null;
}
/** Which Strike a falling monster makes: the best attack that reaches the target (or a ranged one within its first range increment for "any" and
    "ranged"), matched to the weapon its text names when it names one. strikes: [{ id, name, ranged, reach, range, mod }]; dist in feet. */
export function fallingPick(strikes = [], dist = 5, f = {}) {
  const named = f.weapon ? strikes.filter(s => String(s.name ?? "").toLowerCase().includes(f.weapon)) : strikes, pool = named.length ? named : strikes;
  const ok = pool.filter(s => s.ranged ? f.kind !== "melee" && (s.range ?? 0) >= dist : f.kind !== "ranged" && (s.reach ?? 5) >= dist);
  return ok.sort((a, b) => (b.mod ?? 0) - (a.mod ?? 0))[0] ?? null;
}

/** The player's question when one walk of 10 or 15 ft left a monster's reach (Rhea, 2026-11-15, q-33: "Ask the player"). n: squares (2 or 3);
    monsters: their names as this player sees them. Returns { title, lines, steps, stride } (the two buttons). */
export function stepsQuestion(n = 2, monsters = []) {
  const counts = new Map(); for (const m of monsters) { const k = /^a creature$/i.test(m) ? "a creature" : m; counts.set(k, (counts.get(k) ?? 0) + 1); }
  const NUM = { 2: "two", 3: "three", 4: "four" }, parts = [...counts].map(([k, c]) => c === 1 ? k : k === "a creature" ? `${NUM[c] ?? c} creatures` : `${NUM[c] ?? c} ${k}s`);
  const ft = n * 5, list = parts.length ? (parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`) : "a creature";
  const lead = list.charAt(0).toUpperCase() + list.slice(1);
  return { title: "Your move", lines: [`You moved ${ft} feet, out of the reach of ${list}.`, `${lead} can react to a Stride, but not to a Step.`, `Was that ${STEPS_WORDS[n] ?? n} Steps, or a Stride?`],
    steps: `${(STEPS_WORDS[n] ?? String(n)).replace(/^./, c => c.toUpperCase())} Steps`, stride: "Stride" };
}
/** What the player's answer did, for the card's note and the history. answer: "steps" | "stride" | "timeout"; who: the mover's name; user: the
    player's name; n: squares. */
export function stepsAnswerWords(answer, who = "It", user = "the player", n = 2) {
  const steps = STEPS_WORDS[n] ?? n;
  return answer === "steps" ? `No reaction: ${who} took ${steps} Steps, ${steps} of ${who}'s actions (${user} said so).` : answer === "stride" ? `strode ${n * 5} feet (${user} said so)`
    : `${user} didn't answer whether it was ${steps} Steps or a Stride.`;
}

/* ---------- the party's reactions (0.27.0) ----------
   Rhea, 2026-11-11 (docs/features/reactions.md): each character's reaction is tracked like a focus point that comes back at the start of its turn; a
   character whose reaction is used, who is Delaying, or who is a minion is never asked; every reduction says why. */
/** Who has a reaction box and is asked: a character, or an ordinary NPC fighting on the party's side; never a minion (summons, companions and
    familiars can't use reactions, Player Core pg. 416, checked on Archives of Nethys 2026-11-11). a: { type, traits } */
export const canReact = (a = {}) => ["character", "npc"].includes(a.type) && !(a.traits ?? []).includes("minion");
/** Does a held shield let its bearer Shield Block without the feat? The impulse's own shield says so in its text, and the module reads what the
    character can do, not only a feat with that slug (Rhea, 2026-11-11). shield: { slug, text } (its description as plain text). */
export const shieldGrantsBlock = (shield = {}) => shield.slug === "metal-carapace-shield" || /shield block\W{0,3}with this shield even if you don.t have/i.test(String(shield.text ?? ""));
/** Glimpse of Redemption, refused: resistance to all of the triggering damage, 2 + the champion's level. */
export const glimpseResistance = level => 2 + Math.max(0, Math.round(Number(level) || 0));
/** Interposing Earth: how much comes off the damage when the barrier is destroyed (8 from 4th rank). */
export const earthLess = rank => (Number(rank) || 1) >= 4 ? 8 : 2;
/* ---------- Interposing Earth's barrier on the map (0.35.0; Rhea, 2026-11-16, q-36: "Wall plus picture") ---------- */
/** The barrier's numbers by the rank it was cast at (Rage of Elements pg. 95, checked on Archives of Nethys 2026-11-16: AC 5, Hardness 2, 5 HP;
    heightened 4th: Hardness 8, 20 HP). It lasts 3 rounds: one comes off at the start of each of the caster's turns (a spell's duration in rounds). */
/** How worn a slab looks (0.87.0): what a creature can see of it. b: { hp, max }. */
export const slabLooks = ({ hp = 0, max = 0 } = {}) => hp >= max ? "whole" : hp * 2 > max ? "chipped" : "cracked";
export const barrierStats = rank => (Number(rank) || 1) >= 4 ? { ac: 5, hardness: 8, hp: 20, rounds: 3 } : { ac: 5, hardness: 2, hp: 5, rounds: 3 };
/** Where the barrier stands: on the border between the caster's space and the square next to it toward the source ("between you and the source of
    the triggering effect"), one square long (5 ft). caster: { pos: [x, y], span }; src: the source's centre in squares { x, y }. Returns { side
    (east, west, north or south of the caster), a, b (the edge's two grid points, in squares), near (the caster's square at that edge), far (the
    square across it, the source's side) }. The side is the axis the source is furthest along (east or west on a tie); along the edge, the row or
    column of the caster's space nearest the source. */
export function barrierEdge(caster = {}, src = {}) {
  const n = Math.max(1, Number(caster.span) || 1), [px, py] = caster.pos ?? [0, 0], cx = px + n / 2, cy = py + n / 2;
  const dx = (Number(src.x) || 0) - cx, dy = (Number(src.y) || 0) - cy, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  if (Math.abs(dx) >= Math.abs(dy)) {
    const row = clamp(Math.floor(Number(src.y) || 0), py, py + n - 1), east = dx >= 0, x = east ? px + n : px;
    return { side: east ? "east" : "west", a: [x, row], b: [x, row + 1], near: [east ? x - 1 : x, row], far: [east ? x : x - 1, row] };
  }
  const col = clamp(Math.floor(Number(src.x) || 0), px, px + n - 1), south = dy > 0, y = south ? py + n : py;
  return { side: south ? "south" : "north", a: [col, y], b: [col + 1, y], near: [col, south ? y - 1 : y], far: [col, south ? y : y - 1] };
}
/** The words on the slab's picture, for everyone. */
export const barrierLabel = b => `Earth barrier ${Math.max(0, b.hp)}/${b.max} HP · ${b.left} round${b.left === 1 ? "" : "s"}`;
/** The GM's line for a barrier that stands (pronoun markers: the caster's). */
export const barrierCardWords = (name, b) => `${name}'s earth barrier stands on the edge ${b.side} of {them}: a wall no one can pass, cover behind it, AC ${b.ac}, Hardness ${b.hardness}, ${b.hp} HP, ${b.left} round${b.left === 1 ? "" : "s"} left (one comes off at the start of each of {their} turns).`;
/** What a blow at the barrier takes off its HP: the damage less its Hardness (an object's Hardness, Player Core). */
export const slabHit = (rolled, hardness = 2) => Math.max(0, Math.floor(Number(rolled) || 0) - (Number(hardness) || 0));
/** The line for everyone after a monster's Strike at a barrier. who: the monster as players may name it. */
export function slabWords({ who = "A creature", outcome = "miss", rolled = 0, dealt = 0, hardness = 2, hp = 0, max = 5, gone = false } = {}) {
  const hit = ["hit", "critical hit"].includes(outcome);
  return `${who} struck the earth barrier: ${outcome}${hit ? `, ${rolled} damage, ${dealt} after its Hardness ${hardness}` : ""}. ${gone ? "It was already gone." : hp > 0 ? `It stands at ${hp}/${max} HP.` : "It crumbles."}`;
}

/* ---------- Ready (0.35.0; Rhea, 2026-11-16, q-37: the Now! button) ---------- */
/** While someone has an action readied, each monster step waits this long before it goes on, so the player can press Now! (sample 4). */
export const READY_WAIT_MS = 3000;
/** The trigger as the player typed it on the chip: one line, short. */
export const cleanTrigger = text => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
/** The amber line on the monster's card while someone is readied. */
export const readyWords = (name, trigger) => `${name} has an action readied${trigger ? `: "${trigger}"` : ""}. Each step waits ${READY_WAIT_MS / 1000} s before it goes on, so ${name}'s player can press Now!`;
/** The line once Now! was pressed: the turn waits for the readied action. */
export const readiedWords = (name, moved = false) => `${name}'s readied action: the turn waits${moved ? " (the monster stopped in the square it was entering)" : ""}. ${name}'s player makes it, then Done.`;
/** The lowest rank a reaction spell can be cast at now. slots: [{ rank, left }]; base: the spell's own rank. Null when none is left. */
export function castRank(base = 1, slots = []) {
  return slots.filter(s => s.rank >= base && s.left > 0).sort((a, b) => a.rank - b.rank)[0]?.rank ?? null;
}
/** How long "until the end of its next turn" is as a PF2e effect that expires at a turn's end, counted from the monster's own initiative: 0 rounds
    when its turn this round is still to come (that turn is its next), 1 when its turn is under way or already over this round. */
export const untilNextTurnEnds = ({ ownTurn = false, acted = false } = {}) => ownTurn || acted ? 1 : 0;
/** What the refused enemy gets, in plain words for the champion's player (Rhea, 2026-11-11: so she never has to look it up; Player Core pp. 443 and
    446, checked on Archives of Nethys 2026-11-11). */
export const GUILT = {
  enfeebled: { name: "Enfeebled 2", words: "Enfeebled 2: -2 to its Strength-based attack rolls, its Strength-based damage and Athletics (Grapple, Trip, Shove). Best against a creature that fights with weapons, claws or teeth." },
  stupefied: { name: "Stupefied 2", words: "Stupefied 2: -2 to its spell attacks, spell DCs, Will saves and Intelligence-, Wisdom- and Charisma-based skills, and each spell it casts is lost unless it rolls 7 or higher on a flat check. Best against a spellcaster." }
};
/* the same two lines with pronoun markers (pronoun.mjs), so the window writes about the enemy as the rest of the module does (0.30.1) */
const GUILT_OF = { enfeebled: "Enfeebled 2: -2 to {their} Strength-based attack rolls, {their} Strength-based damage and Athletics (Grapple, Trip, Shove). Best against a creature that fights with weapons, claws or teeth.",
  stupefied: "Stupefied 2: -2 to {their} spell attacks, spell DCs, Will saves and Intelligence-, Wisdom- and Charisma-based skills, and each spell {they} {casts|cast} is lost unless {they} {rolls|roll} 7 or higher on a flat check. Best against a spellcaster." };
export const guiltLines = (who, forms = IT) => [`${who} refused your Glimpse of Redemption. Weight of Guilt: make {them} Enfeebled 2 or Stupefied 2? Both last until the end of {their} next turn.`, GUILT_OF.enfeebled, GUILT_OF.stupefied, "No answer in time is Enfeebled 2."].map(t => pro(t, forms));
export const guiltWords = (who, forms = IT) => guiltLines(who, forms).join(" ");
/** Why a character with a fitting reaction wasn't asked, for the GM's card. list: [{ name, reaction, why }] */
export function notAskedWords(list = []) {
  const W = { used: "reaction already used", delaying: "Delaying" };
  return list.map(x => `${x.name}: ${x.reaction} not asked (${W[x.why] ?? x.why}).`).join(" ");
}
/** The damage a creature took from one application, for the line after a reaction (0.38.0; Rhea, 2026-11-17: "You should be recording the full
    damage"): PF2e's own figure (the update's `damageTaken`, which its damage-taken card shows and which goes past 0 HP) when it came; otherwise
    what came off HP and temporary HP (no update came: nothing was taken, or the creature was already at 0); null when nothing is known. */
export function fullDamage({ dealt = null, was = null, now = null } = {}) {
  if (dealt != null && Number.isFinite(Number(dealt))) return Math.max(0, Number(dealt));
  if (was == null || now == null) return null;
  return Math.max(0, was - now);
}
/** What a hit did after the reactions to it, for everyone (Rhea, 2026-11-11, PR-10: every reduction says why, with the numbers).
    o: { name, enemy ("the creature" as players may name it), hit (the damage as rolled, after doubling or halving), taken (the full damage dealt
    after the reactions, as PF2e's card gives it: `fullDamage`), repent, resist (Glimpse refused: the resistance), less (Interposing Earth: what came off), block (Shield Block was used) } */
export function harmWords(o = {}) {
  const name = o.name ?? "Someone", enemy = o.enemy ?? "the creature";
  if (o.repent) return `${name} is unharmed: ${enemy} repented (Glimpse of Redemption).`;
  const why = [o.resist ? `Glimpse of Redemption, refused: resistance ${o.resist} to all of it` : null, o.less ? `Interposing Earth: ${o.less} less, and the barrier is destroyed` : null, o.block ? "Shield Block" : null].filter(Boolean);
  if (!why.length) return "";
  return o.card ? cardWhy(o.hit, why) : `${name} takes ${o.taken ?? 0} (the hit was ${o.hit ?? 0}; ${why.join("; ")}).`;
}
/** The reason a reaction gives, as the line under PF2e's own damage card (0.77.1), which already says who takes how much. */
export const cardWhy = (hit, parts = []) => parts.length ? `As rolled, the hit was ${hit ?? 0}; ${parts.join("; ")}.` : "";
/** A hit turned into a miss by a reaction, for everyone. */
export const missWords = (name, reaction, strike = "The hit") => `${strike} at ${name} becomes a miss: ${reaction === "Interposing Earth" ? "cover from Interposing Earth" : reaction}.`;
/** What the thinker is told when its monster must answer Glimpse of Redemption: words, never numbers (Rhea, 2026-11-11, reading a). */
export const CHOICES = ["repent", "refuse"];
/** Has a monster on Auto gone unanswered long enough that it refuses, the rule's default (0.77.1)? waited: unpaused ms since the question. A thinker
    that listens gets 45 s, less than the minute after which a turn counts as stalled; with nobody listening, or once Angel gave the choice up, the
    GM's two buttons get 20 s. Never for a monster that isn't on Auto: that one waits for her. */
export const CHOICE_WAIT = { thinker: 45000, nobody: 20000 };
export const choiceLate = ({ auto = false, listening = false, gaveUp = false, waited = 0 } = {}) => !!auto && waited >= (listening && !gaveUp ? CHOICE_WAIT.thinker : CHOICE_WAIT.nobody);
export const choiceWords = ally => `As your blow lands on ${ally || "your enemy"}, a vision floods your mind: the harm you are doing, and another way. You must choose now. "repent": you hold back, and this blow does ${ally || "them"} no harm at all. "refuse": the blow lands, but weaker, and you are left weakened until the end of your next turn.`;

/* ---------- Moment E: a monster casts a spell (0.36.0) ----------
   Counteracting (Player Core pg. 431, checked on Archives of Nethys 2026-11-16): a spell's counteract rank is its rank; the check is the
   spellcasting attribute modifier plus the spellcasting proficiency bonus against the caster's spell DC. Critical success: counteract it if its
   rank is no more than 3 higher than yours; success: no more than 1 higher; failure: only if it is lower; critical failure: never. */
/** Does a counteract check of this degree (0 to 3) with my counteract rank beat theirs? */
export function counteracts(degree, mine, theirs) {
  const d = (Number(theirs) || 0) - (Number(mine) || 0);
  return degree === 3 ? d <= 3 : degree === 2 ? d <= 1 : degree === 1 ? d < 0 : false;
}
/** Which prepared copy (or slot) Counterspell spends, from those it could: [{ rank, ... }]. The lowest rank that still counteracts on a success
    (no more than 1 below the spell's), else the highest it has (Angel's reading, 0.36.0: keep the bigger slots for later). */
export function counterCopy(copies = [], target = 1) {
  const up = copies.filter(c => c.rank >= target - 1).sort((a, b) => a.rank - b.rank);
  return up[0] ?? [...copies].sort((a, b) => b.rank - a.rank)[0] ?? null;
}
/** DCs by spell rank and the rarity adjustments (GM Core pg. 52, checked on Archives of Nethys 2026-11-16). */
export const SPELL_RANK_DC = [14, 15, 18, 20, 23, 26, 28, 31, 34, 36, 39];
export const RARITY_ADJ = { common: 0, uncommon: 2, rare: 5, unique: 10 };
export const recognizeDc = (rank, rarity = "common") => SPELL_RANK_DC[Math.max(0, Math.min(10, Math.round(Number(rank) || 0)))] + (RARITY_ADJ[rarity] ?? 0);
/** The highest rank Recognize Spell identifies at once, by proficiency rank in the tradition's skill (0 untrained to 4 legendary). */
export const recognizeCap = prof => [0, 2, 4, 6, 10][Math.max(0, Math.min(4, Number(prof) || 0))];
export const TRADITION_SKILL = { arcane: "arcana", divine: "religion", occult: "occultism", primal: "nature" };
/** Recognize Spell's degree after its own rules: untrained, no better than failure; automatic, no worse than success. */
export function recognizeDegree(degree, { prof = 0, rank = 1, rarity = "common" } = {}) {
  if (!(Number(prof) > 0)) return Math.min(degree, 1);
  if (rarity === "common" && Number(rank) <= recognizeCap(prof)) return Math.max(degree, 2);
  return degree;
}
const RANK_WORD = r => { const n = Math.round(Number(r) || 0); return `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`; };
/** The window's words for one reaction to a cast (the player's; gm: the GM's card, which always names the spell). x: the row. */
export function castWords(x = {}, who = "A creature", spell = "a spell", gm = false) {
  const name = gm || x.slug?.startsWith("counterspell") ? spell : "a spell";
  if (x.slug?.startsWith("counterspell")) return `${who} is casting ${spell}. You have ${spell} ${x.copy?.kind === "spontaneous" ? "in your repertoire" : "prepared"}. Counterspell? It uses up your ${x.copy?.kind === "spontaneous" ? `${RANK_WORD(x.copy?.rank)}-rank slot` : `prepared ${spell}`}.`;
  if (x.slug === "spell-riposte") return `${who} is casting ${name} at you. React with ${x.reaction}?`;
  if (x.slug === "shadow-siphon") return `${who} is casting ${name} that will deal damage. React with ${x.reaction}?`;
  if (x.slug === "redirect-teleportation") return `${who} is casting ${gm ? spell : "a teleportation spell"}. React with ${x.reaction}?`;
  return `${who} is casting ${name}. React with ${x.reaction}?`;
}
/** What each reaction to a cast would do, in numbers worked out now (the sample's line under the button). */
export function castDetail(x = {}) {
  if (x.slug?.startsWith("counterspell") || x.slug === "shadow-siphon") return `counteract check ${x.mod >= 0 ? "+" : ""}${x.mod} vs DC ${x.dc}${x.slug === "shadow-siphon" ? "; on a success its damage is halved" : ""}`;
  if (x.slug === "nullify") return `counteracted automatically; you lose ${x.rank}d8 HP`;
  if (x.slug === "recognize-spell") return x.auto ? "you know it at once; the roll is only for a critical success" : `${x.skillName ?? "skill"} ${x.mod >= 0 ? "+" : ""}${x.mod}, rolled in secret`;
  if (KNOWN[x.slug]?.pause) return "then make it yourself";
  return "";
}
/** The public line after a counteract check (PR-10: every reduction says why). */
export function counterLine({ who = "Someone", reaction = "Counterspell", monster = "A creature", spell = "spell", total = 0, dc = 0, degree = 1, ok = false, halved = false } = {}) {
  const deg = ["Critical failure", "Failure", "Success", "Critical success"][degree] ?? "Failure";
  monster = String(monster).replace(/^A creature$/, "a creature");   /* mid-sentence (seen live in test build 1: "on A creature's Fear") */
  return `${who} uses ${reaction} on ${monster}'s ${spell}: counteract check ${total} vs DC ${dc}, ${deg.toLowerCase()}. ${ok ? (halved ? "The spell still works, but its damage is halved." : "The spell is lost.") : "The spell goes on."}`;
}
/** What Recognize Spell tells the player, by degree (0 to 3). */
export function recognizeWords(degree, spell = "the spell", rank = 1) {
  if (degree === 3) return `You recognize it: ${spell} (${RANK_WORD(rank)} rank). You get +1 to your save or AC against it.`;
  if (degree === 2) return `You recognize it: ${spell} (${RANK_WORD(rank)} rank).`;
  if (degree === 1) return "You don't recognize the spell.";
  return "You think you recognize it, but you are wrong: the GM tells you which spell you think it is.";
}

/* ---------- Moments A to C (0.37.0): the numbers ---------- */
const lvl = n => Math.max(1, Math.round(Number(n) || 1)), rnk = n => Math.max(1, Math.min(10, Math.round(Number(n) || 1)));
/** A cantrip's rank: half the caster's level, rounded up. */
export const cantripRank = level => Math.max(1, Math.ceil(lvl(level) / 2));
/** What a row's resistance is, worked out for this damage: { type, value } or null. types: the damage types of the triggering damage, biggest first. */
export function resistFor(slug, { level = 1, rank = 1, types = [] } = {}) {
  const L = lvl(level), R = rnk(rank), has = t => types.includes(t), first = list => types.find(t => list.includes(t)) ?? null;
  switch (slug) {
    case "hidebound": return { type: "physical", value: 5 + 3 * Math.floor((R - 2) / 2), except: "adamantine" };
    case "rebounding-barrier": { const t = first(PHYS); return t ? { type: t, value: 10 + 2 * (R - 4) } : null; }
    case "blazing-spirit": return { type: "all-damage", value: L };
    case "calcifying-sand": return { type: "physical", value: L };
    case "consume-power": { const t = first(["acid", "electricity", "fire", "sonic"]); return t ? { type: t, value: L } : null; }
    case "deflecting-wave": { const best = ["acid", "fire", "bludgeoning", "slashing"].find(has); return best ? { type: best, value: ["acid", "fire"].includes(best) ? 2 * L : L } : null; }
    case "preemptive-reconfiguration": { const t = first(PHYS); return t ? { type: t, value: L } : null; }
    case "eat-fire": return { type: "fire", value: 5 * Math.ceil(R / 3) };
    case "scintillating-safeguard": { const t = types.find(x => x !== "bleed" && x !== "untyped") ?? null; return t ? { type: t, value: 4 + R } : null; }
    case "warping-pull": return { type: "all-damage", value: 5 * Math.floor(R / 2) };
    case "retributive-strike": case "liberating-step": case "flash-of-grandeur": return { type: "all-damage", value: glimpseResistance(L) };
    case "selfish-shield": return { type: "all-damage", value: 2 + Math.floor(L / 2) };
    default: return null;
  }
}
/** Whisper of Warning: the attack rolled again, the lower kept. Returns the kept { total, natural }. */
export function rerollLower(old = {}, natural = 10) {
  const mod = (Number(old.total) || 0) - (Number(old.natural) || 0), again = { total: mod + natural, natural };
  return again.total < old.total || (again.total === old.total && natural < old.natural) ? again : { total: old.total, natural: old.natural };
}
/** Sacrifice Armor: the damage taken is less by twice the armor's level. */
export const sacrificeLess = armorLevel => 2 * Math.max(0, Math.round(Number(armorLevel) || 0));
/** What the attacker takes back: Rebounding Barrier 5 (+1 a rank), Blazing Spirit's dice and persistent fire, Blood Vendetta's persistent bleed. */
export const reboundBack = rank => 5 + (rnk(rank) - 4);
export const blazingBack = level => { const n = lvl(level) >= 18 ? 3 : lvl(level) >= 12 ? 2 : 1; return { dice: `${n}d6`, persistent: n }; };
export const bloodDice = rank => `${2 + 2 * Math.floor((rnk(rank) - 2) / 2)}d6`;
export const volcanicDice = level => `${Math.floor((lvl(level) - 6) / 4) + 1}d6`;
export const pyrefowlDice = rank => `${1 + Math.floor((rnk(rank) - 2) / 2)}d6`;
/** Blood Vendetta's persistent bleed by the attacker's Will save (0 critical failure .. 3 critical success): the multiplier on the dice, and the weakness. */
export const bloodBy = degree => ({ mult: [2, 1, 0.5, 0][degree] ?? 1, weak: degree <= 1 });
/** Calcifying Sand by the attacker's Fortitude save: the condition until the end of its next turn, or null. */
export const calcifyBy = degree => degree === 0 ? "petrified" : degree === 1 ? "slowed" : null;
/** Curse of Recoil and Anchoring Air by the monster's save: what it does to the attack. */
export function curseBy(slug, degree) {
  if (slug === "curse-of-recoil") return degree === 3 ? null : { offGuard: true, penalty: degree === 1 ? -1 : degree === 0 ? -2 : 0, lasting: degree === 0 };
  if (slug === "anchoring-air") return degree === 3 ? null : degree === 2 ? { penalty: -2, thisAttack: true } : { penalty: -2, turn: true, immobilized: degree === 0 };
  return null;
}
const SAVE_WORD = ["critically fails", "fails", "succeeds", "critically succeeds"];
/** The line for everyone after a monster's save against one of these (PR-10: every change says why). */
export function curseWords(slug, who = "A creature", degree = 1, reactor = "Someone", forms = IT) {
  /* 0.56.0 (EB-28): in the monster's own pronoun (forms), "it" only when none is given */
  const c = curseBy(slug, degree), name = KNOWN[slug]?.name ?? slug, save = slug === "anchoring-air" ? "Reflex" : "Will";
  if (!c) return pro(`${reactor} casts ${name}: ${who} critically succeeds at {their} ${save} save and is unaffected.`, forms);
  if (slug === "curse-of-recoil") return pro(`${reactor} casts ${name}: ${who} ${SAVE_WORD[degree]} at {their} Will save${c.penalty ? `, so {their} ranged attack takes ${c.penalty} (status)${c.lasting ? ", and so do {their} ranged attacks until the start of {their} next turn" : ""}` : ""}; {they} {is|are} off-guard until the start of {their} next turn.`, forms);
  return pro(`${reactor} casts ${name}: ${who} ${SAVE_WORD[degree]} at {their} Reflex save, so ${c.thisAttack ? "this attack takes -2 (circumstance)" : `{their} attacks take -2 (circumstance) until the end of {their} turn${c.immobilized ? ", and {they} {is|are} immobilized until the start of {their} next turn" : ""}`}.`, forms);
}
/** The flat check a row asks of the attack: Apparition Cloud's DC 5 (concealed), Cloud Dragon's Cloak's DC 11 (hidden). */
export const flatOf = slug => KNOWN[slug]?.flat ?? 0;
/** What each of these would do, in numbers worked out at the moment (the line under its button). x: the row with { level, rank, resist, less, flat }. */
export function rxDetail(x = {}) {
  const row = KNOWN[x.slug] ?? {};
  if (x.slug === "retributive-strike") return `resistance ${x.resist?.value ?? "2 + your level"} to this damage for your ally, then your melee Strike at the attacker if it's in your reach: roll it, then press Done`;
  if (x.slug === "liberating-step") return `resistance ${x.resist?.value ?? "2 + your level"} to this damage for your ally, who may then try to break free or Step: play that, then press Done`;
  if (row.pause) return "then make it yourself";
  if (row.flat) return `the attack needs a DC ${row.flat} flat check to hit you${x.slug === "cloud-dragons-cloak" ? " (and ranged attacks at them for 1 round)" : ""}`;
  if (row.save) return `${row.save === "will" ? "Will" : "Reflex"} save against your spell DC${x.dc ? ` ${x.dc}` : ""}`;
  if (row.reroll) return "the attack is rolled again and the lower result kept";
  if (row.armor) return `${x.less ?? 0} less damage; your armor is broken`;
  if (x.slug === "shield-of-reckoning") return `your shield blocks up to ${x.hardness ?? 0} for the ally, and your champion's reaction too`;
  const r = x.resist;
  const back = x.slug === "flash-of-grandeur" ? " for your ally; Revealing Light on the attacker until the end of your next turn" : x.slug === "rebounding-barrier" ? `; the attacker takes ${reboundBack(x.rank)}` : x.slug === "blazing-spirit" ? `; the attacker takes ${blazingBack(x.level).dice} fire and ${blazingBack(x.level).persistent} persistent fire` : x.slug === "calcifying-sand" ? "; the attacker's Fortitude save (slowed or petrified)" : x.slug === "blood-vendetta" ? `; the attacker takes ${bloodDice(x.rank)} persistent bleed by its Will save` : "";
  if (r) return `resistance ${r.value} to ${r.type === "all-damage" ? "this damage" : `${r.type}${r.type === "physical" ? " damage" : ""}`}${back}`;
  return back.replace(/^; /, "");
}
/** The window's sentence for one of these. who: the monster as the reactor may see it; ally: the creature attacked, when it isn't the reactor. */
export function rxWords(x = {}, who = "A creature", ally = null) {
  const gate = KNOWN[x.slug]?.gates?.[0];
  const what = gate === "attack" ? (ally ? `${who} attacks ${ally}` : `${who} attacks you`) : gate === "ranged" ? `${who} is about to make a ranged attack` : gate === "hit" ? (ally ? `${who}'s Strike hits ${ally}` : `${who} hits you`) : (ally ? `${who} is about to damage ${ally}` : `${who} is about to damage you`);
  return `${what}. React with ${x.reaction ?? KNOWN[x.slug]?.name}?`;
}
