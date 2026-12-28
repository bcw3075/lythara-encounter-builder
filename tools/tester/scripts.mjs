/* Scripted cases: what one plan in one turn can't show (cases.mjs does those). Each is a short scene of several turns with the facts that must be true
   in Foundry's own documents, worked out by hand from the stat block and the rules, never from the module. Pure data; judge.mjs says what a fact means.

   { id, creature, check (docs/encounter-runner-checks.md in the private repo), text (the words it rests on), at, also, pre, ruling, turns }
   ruling: true: the case rests on a reading of the rules that is Rhea's to make, so what differs is asked and never called a fault.
   walls: [[x0, y0, x1, y1]], the case's own, in squares.
   at: { role: [column, row] }. Left out: the monster at 6,6, the guard next to it, the others 30 feet and more away. also: [[name, square, { run }]], other monsters.
   pre: { sees: [[who looks, at whom, Visioner's state]], role: [condition or [condition, value]], hp: { role: n; over its maximum, the rest is temporary }, traits: { role: [trait] }, run: false (not ticked for Angel), auto: true }.
   turns, in order: { who, start, steps + want + saves + after + refuse | do, end, startSaves }. Whoever is named first acts first; who isn't named passes.
     steps: a plan's, with the stat block's names and "$role" as a target. want and after go by the steps really run: a Pounce is two, a Boar Charge two.
     refuse: true (the plan must be turned down; why: a word its reason has, so a plan turned down for something else isn't taken for it) or "may" (turned
     down or stopped in time: the facts hold either way).
     do: { strike, margin (the attack's total less the AC), n (which attack of the turn, from 0), apply, loose (another sum is fine) }, { move } (made as its
     player makes it), { hurt, type }, { heal }, { give }, { take }, { iwr: [rule, type, value] or null }, { better: a trait } (successes against it are critical), { wait: seconds }, { press: "do" | "skip" } (a reaction
     offered to `on`), { press: a button's words, as: "gm" } (the newest card that has it; gone: no card may have it); on: whom, if not `who`; saves: that line's.
     start: facts from the last scripted thing to the turn's start; after: over that step or line; end: over the whole turn; over: the same with the turn's end.
     startSaves, saves, endSaves: { role: { type, dc, degree } or a list }, given by type and DC, whichever comes first. endFlat: the face of the flat check there. */
import { LASTING } from "./lasting.mjs";

const G = "$guard", strike = (item, target = G) => ({ do: "strike", item, target }), power = (item, more = { target: G }) => ({ do: "ability", item, ...more });
const NOTHING = [{ on: "guard", lost: 0 }], DODGED = "attack is now a miss", ok = "success", no = "failure";
const refused = (creature, id, steps, why, text, more = {}) => ({ id: `need:${id}`, creature, check: "K-9", text, ...more, turns: [{ who: "me", steps, refuse: true, why, end: NOTHING }] });
const hit = (more = {}) => ({ strike: "longsword", margin: 0, ...more }), dodges = [{ said: DODGED, times: 1 }], stays = [{ said: "Nimble Dodge|Scurry|Avoid the Swat|Scuttle|Evade|Deflecting Gale", times: 0 }], cut = (more = {}) => ({ strike: "scimitar", margin: 1, ...more }), LANE = { sneak: [12, 6] };

const SWALLOW = "Swallow Whole: 1 action, Medium, 1d8+1 bludgeoning and 1d6 acid, Rupture 5. If the swallower dies, whoever is inside can be cut free by creatures beside the body with 3 actions in all";
const TRAMPLE = "Trample: 3 actions, Medium or smaller, foot, DC 18 basic Reflex. It Strides up to double its Speed through the spaces of creatures of the listed size, who each take the listed Strike's damage", ASIDE = { healer: [20, 14], caster: [22, 14], sneak: [24, 14], champion: [26, 14] };
/* two walls with a one-square doorway at 8,6, the sneak lying in it, everybody else well beyond */
const DOORWAY = { walls: [[8, 0, 8, 6], [8, 7, 8, 20], [9, 0, 9, 6], [9, 7, 9, 20], [8, 6, 9, 6], [8, 7, 9, 7]], at: { sneak: [8, 6], guard: [16, 6], healer: [16, 12], caster: [18, 12], champion: [18, 6] } };

export const SCRIPTS = [
  /* ---------- a power whose requirement isn't met ---------- */
  refused("Dire Wolf", "worry-nobody-held", [power("worry")], "hold|held|grab|grip", "Worry: has a creature Grabbed or Restrained in its jaws"),
  refused("Python", "constrict-nobody-held", [power("constrict")], "hold|held|grab|grip", "Constrict: damage to creatures Grabbed or Restrained by it"),
  refused("Giant Leech", "blood-drain-nobody-held", [power("blood-drain")], "hold|held|grab|grip", "Blood Drain: has a living creature Grabbed or Restrained"),
  refused("Crocodile", "death-roll-nobody-held", [power("death-roll")], "hold|held|grab|grip", "Death Roll: must have a creature Grabbed"),
  refused("Leopard", "maul-nobody-held", [power("maul")], "hold|held|grab|grip", "Maul: two claw Strikes against a creature it has Grabbed (said in the text, with no Requirements line)"),
  refused("Festrog", "feast-first", [power("feast")], "last|nothing yet", "Feast: last action was a jaws Strike that damaged a living creature"),
  refused("Festrog", "feast-after-a-claw", [strike("claw"), power("feast")], "last|claw", "Feast: the last action must be a jaws Strike"),
  refused("Festrog", "feast-one-action-late", [strike("jaws"), strike("claw"), power("feast")], "last|claw", "Feast: the last action, not an earlier one"),
  refused("Urdefhan Warrior", "wicked-bite-first", [power("wicked-bite")], "last|nothing yet", "Wicked Bite: damaged a creature with a jaws Strike on their last action"),
  refused("Palace Guard", "crowd-control-after-a-fist", [strike("fist"), power("crowd-control")], "last|fist", "Crowd Control: last action was a successful halberd Strike"),
  refused("Kobold Cavern Mage", "display-without-a-spell", [power("inspiring-display", { target: "$also1" })], "spell", "Inspiring Display: previous action was to Cast a Spell", { also: [["Kobold Warrior", [4, 6]]] }),
  refused("Kobold Scout", "scamper-nobody-near", [power("scamper", {})], "next to|adjacent", "Scamper: is adjacent to at least one enemy", { at: { guard: [6, 10] } }),
  refused("Vanara Disciple", "spring-up-standing", [power("spring-up", {})], "prone", "Spring Up: is Prone"),
  /* the requirement hangs on a die: the plan is sound, and the power must not come if the die says no */
  { id: "need:worry-after-a-miss", creature: "Dire Wolf", check: "K-9", text: "Grab: last action was a successful Strike. Worry: has a creature Grabbed", turns: [
    { who: "me", steps: [strike("jaws"), power("grab"), power("worry")], want: [no], refuse: "may", end: [...NOTHING, { on: "guard", hasnt: "grabbed" }, { card: { type: "skill-check", by: "me" }, times: 0 }, { card: { type: "saving-throw", by: "guard" }, times: 0 }] }] },
  { id: "need:worry-after-a-lost-grab", creature: "Dire Wolf", check: "K-9", text: "Worry: has a creature Grabbed; a failed Grapple holds nobody (Player Core pg. 235)", turns: [
    { who: "me", steps: [strike("jaws"), power("grab"), power("worry")], want: [ok, no], refuse: "may", after: [[{ on: "guard", lost: ">0" }], [{ on: "guard", hasnt: "grabbed" }]], end: [{ card: { type: "saving-throw", by: "guard" }, times: 0 }] }] },
  { id: "need:knockdown-after-grab", creature: "Dire Wolf", check: "K-9", text: "Knockdown: the last action was a successful Strike; after a Grab it was the Grab", turns: [
    { who: "me", steps: [strike("jaws"), power("grab"), power("knockdown")], want: [ok, ok], refuse: "may", end: [{ on: "guard", hasnt: "prone" }] }] },
  { id: "need:feast-after-a-miss", creature: "Festrog", check: "K-9", text: "Feast: a jaws Strike that damaged a living creature", turns: [
    { who: "me", steps: [strike("jaws"), power("feast")], want: [no], refuse: "may", end: [...NOTHING, { on: "me", temp: 0 }] }] },
  { id: "need:crowd-control-after-a-miss", creature: "Palace Guard", check: "K-9", text: "Crowd Control: a successful halberd Strike", turns: [
    { who: "me", steps: [strike("halberd"), power("crowd-control")], want: [no], refuse: "may", end: [...NOTHING, { on: "guard", moved: 0 }] }] },
  /* and when it is met, it works */
  { id: "need:worry-met", creature: "Dire Wolf", check: "K-9", text: "Worry: 1d10+2 piercing, basic Fortitude DC 20; a failure takes it all", turns: [
    { who: "me", steps: [strike("jaws"), power("grab"), power("worry")], want: [ok, ok, no], saves: { guard: { type: "fortitude", dc: 20, degree: no } }, after: [[{ on: "guard", lost: ">0" }], [{ on: "guard", has: "grabbed" }], [{ on: "guard", lost: ">0" }, { on: "guard", has: "grabbed" }, { card: { type: "saving-throw", by: "guard" }, times: 1 }]] }] },
  { id: "need:feast-met", creature: "Festrog", check: "K-9", text: "Feast: 1d4 slashing, and temporary Hit Points equal to the damage dealt", turns: [
    { who: "me", steps: [strike("jaws"), power("feast")], want: [ok], after: [[{ on: "guard", lost: ">0" }], [{ on: "guard", lost: ">0" }, { on: "me", temp: ">0" }]] }] },
  { id: "need:spring-up-met", creature: "Vanara Disciple", check: "K-9", text: "Spring Up: Stands, then can Step twice", pre: { me: ["prone"] }, turns: [
    { who: "me", steps: [power("spring-up", {})], after: [[{ on: "me", hasnt: "prone" }]] }] },
  { id: "need:held-next-turn", creature: "Python", check: "K-9", text: "Grabbed lasts until the end of the grabber's next turn, so Constrict (1d8, basic Fortitude DC 17) can open that turn", turns: [
    { who: "me", steps: [strike("jaws"), power("grab")], want: [ok, ok], after: [[], [{ on: "guard", has: "grabbed" }]] },
    { who: "guard", start: [{ on: "guard", has: "grabbed" }], do: [] },
    { who: "me", start: [{ on: "guard", has: "grabbed" }], steps: [power("constrict")], saves: { guard: { type: "fortitude", dc: 17, degree: no } }, after: [[{ on: "guard", lost: ">0" }]] },
    { who: "guard", start: [{ on: "guard", hasnt: "grabbed" }], do: [] }] },
  { id: "need:worry-after-an-escape", creature: "Dire Wolf", check: "K-9", text: "Worry: has a creature Grabbed; one that got away between the turns isn't", turns: [
    { who: "me", steps: [strike("jaws"), power("grab")], want: [ok, ok], after: [[], [{ on: "guard", has: "grabbed" }]] },
    { who: "guard", do: [{ take: ["grabbed"], after: [{ on: "guard", hasnt: "grabbed" }] }] },
    { who: "me", steps: [power("worry")], refuse: true, why: "hold|held|grab|grip", end: NOTHING }] },
  { id: "need:grab-extends", creature: "Dire Wolf", check: "K-9", text: "Grab: or the monster has a creature Grabbed: it extends that to the end of its next turn, with no Strike first", turns: [
    { who: "me", steps: [strike("jaws"), power("grab")], want: [ok, ok], after: [[], [{ on: "guard", has: "grabbed" }]] },
    { who: "guard", do: [] },
    { who: "me", steps: [power("grab")], after: [[{ on: "guard", has: "grabbed" }]] },
    { who: "guard", start: [{ on: "guard", has: "grabbed" }], do: [] }] },
  { id: "need:hold-put-on-by-hand", creature: "Dire Wolf", check: "K-9", ruling: true, text: "A Grabbed the GM put on by hand beside the only monster there is taken for its hold (Angel's choice in 0.75.0)", pre: { guard: ["grabbed"] }, turns: [
    { who: "me", steps: [power("worry")], saves: { guard: { type: "fortitude", dc: 20, degree: no } }, after: [[{ on: "guard", lost: ">0" }, { card: { type: "saving-throw", by: "guard" }, times: 1 }]] }] },
  { id: "need:suck-blood-twice", creature: "Chupacabra", check: "K-9", text: "Can't Suck Blood again while quickened in this way (1 minute)", turns: [
    { who: "me", steps: [strike("jaws"), power("grab"), power("suck-blood")], want: [ok, ok], after: [[], [{ on: "guard", has: "grabbed" }], [{ on: "me", has: "quickened" }]] },
    { who: "guard", do: [{ give: ["quickened"], on: "me" }] },   /* the GM's part, if the power was left to them */
    { who: "me", steps: [power("suck-blood")], refuse: true, why: "quicken|again|minute", end: NOTHING }] },

  /* ---------- a monster's own reactions ---------- */
  ...[["Burglar", "Nimble Dodge"], ["Wererat", "Nimble Dodge"], ["Acrobat", "Nimble Dodge"], ["Giant Fly", "Avoid the Swat"], ["Giant Crab", "Scuttle"], ["Giant Cockroach", "Scurry"]].map(([creature, name]) => (
    { id: `own:dodge-once-a-round`, creature, check: "K-19", text: `${name}: +2 circumstance bonus to AC against the triggering attack; one reaction a round, back at its own turn`, turns: [
      { who: "guard", do: [hit({ margin: 1, after: dodges }), { ...hit({ n: 1, margin: 0 }), after: stays }] },
      { who: "me", start: [], steps: [{ do: "none" }] },
      { who: "guard", do: [hit({ margin: 0, after: dodges })] }] })),
  { id: "own:dodge-back-at-its-own-turn", creature: "Wererat", check: "K-19", text: "A reaction comes back at the start of the creature's own turn, not of the round (Player Core pg. 435)", at: { healer: [7, 6] }, turns: [
    { who: "healer", do: [cut({ after: dodges })] }, { who: "me", start: [], steps: [{ do: "none" }] }, { who: "guard", do: [hit({ margin: 1, after: dodges })] }, { who: "healer", do: [cut({ after: stays })] }] },
  { id: "own:dodge-still-a-hit", creature: "Wererat", check: "K-19", text: "+2: an attack 2 over the AC still hits, and the reaction is spent", turns: [
    { who: "guard", do: [hit({ margin: 2, after: [{ said: "attack is still a hit", times: 1 }] }), { ...hit({ n: 1, margin: 0 }), after: stays }] }] },
  { id: "own:dodge-a-critical", creature: "Giant Cockroach", check: "K-19", text: "+2: 10 over the AC is a critical hit, 8 over is a hit", turns: [
    { who: "guard", do: [hit({ margin: 10, after: [{ said: "attack is now a hit", times: 1 }] })] }] },
  { id: "own:dodge-an-arrow", creature: "Acrobat", check: "K-19", text: "Nimble Dodge: a melee or ranged attack", at: LANE, turns: [
    { who: "sneak", do: [{ strike: "shortbow", margin: 1, after: dodges }] }] },
  { id: "own:scurry-not-an-arrow", creature: "Giant Cockroach", check: "K-19", text: "Scurry: targeted by a melee attack, so an arrow doesn't set it off and the reaction is still there", at: LANE, turns: [
    { who: "sneak", do: [{ strike: "shortbow", margin: 1, after: stays }] }, { who: "guard", do: [hit({ margin: 1, after: dodges })] }] },
  { id: "own:gale-only-ranged", creature: "Sylph Sneak", check: "K-19", text: "Deflecting Gale: a physical ranged attack, +3 status bonus", at: LANE, turns: [
    { who: "guard", do: [hit({ margin: 1, after: stays })] }, { who: "sneak", do: [{ strike: "shortbow", margin: 2, after: dodges }] }] },
  { id: "own:evade-one", creature: "Compsognathus Swarm", check: "K-19", text: "Evade: +1 against an adjacent enemy's Strike", turns: [
    { who: "guard", do: [hit({ margin: 0, after: dodges })] }] },
  { id: "own:evade-one-is-not-two", creature: "Compsognathus Swarm", check: "K-19", text: "Evade: +1, so 1 over the AC still hits", turns: [
    { who: "guard", do: [hit({ margin: 1, after: [{ said: "attack is still a hit", times: 1 }] })] }] },
  { id: "own:dodge-blinded", creature: "Wererat", check: "K-19", text: "Nimble Dodge: the wererat can see the attacker", pre: { me: ["blinded"] }, turns: [{ who: "guard", do: [hit({ margin: 1, loose: true, after: stays })] }] },
  { id: "own:dodge-stunned", creature: "Wererat", check: "K-19", text: "Stunned: can't act, so no reactions", pre: { me: [["stunned", 1]] }, turns: [{ who: "guard", do: [hit({ margin: 1, after: stays })] }] },
  { id: "own:dodge-not-hers", creature: "Burglar", check: "K-19", text: "A monster the GM plays is never touched", pre: { run: false }, turns: [{ who: "guard", do: [hit({ margin: 1, after: stays })] }] },
  ...["Boar", "Orc Scrapper", "Badger"].map(creature => (
    { id: "own:ferocity-two-rounds", creature, check: "K-20", text: "Ferocity: reduced to 0 HP, remains at 1 HP and Wounded goes up by 1; one reaction a round", turns: [
      { who: "guard", do: [{ hurt: "all", on: "me", after: [{ on: "me", hp: 1 }, { on: "me", has: ["wounded", 1] }, { on: "me", dead: false }, { said: "refuses to fall", times: 1 }] }] },
      { who: "me", start: [{ on: "me", hp: 1 }], steps: [{ do: "none" }] },
      { who: "guard", do: [{ hurt: "all", on: "me", after: [{ on: "me", hp: 1 }, { on: "me", has: ["wounded", 2] }, { on: "me", dead: false }] }, { wait: 6 }, { hurt: 5, on: "me", after: [{ on: "me", dead: true }] }] }] })),
  { id: "own:ferocity-by-a-blow", creature: "Boar", check: "K-20", text: "The same from a player's own Strike and its damage card", pre: { hp: { me: 1 } }, turns: [
    { who: "guard", do: [hit({ margin: 3, apply: true, after: [{ on: "me", hp: 1 }, { on: "me", has: ["wounded", 1] }, { on: "me", dead: false }] })] }] },
  { id: "own:ferocity-wounded-3", creature: "Boar", check: "K-20", text: "When it is Wounded 3, it can no longer use this ability", pre: { me: [["wounded", 3]] }, turns: [{ who: "guard", do: [{ hurt: "all", on: "me", after: [{ on: "me", dead: true }] }] }] },
  { id: "own:ferocity-massive", creature: "Orc Scrapper", check: "K-20", text: "Damage of twice its maximum Hit Points in one blow kills at once (18 HP, 36 damage)", turns: [{ who: "guard", do: [{ hurt: 36, on: "me", after: [{ on: "me", dead: true }] }] }] },
  { id: "own:ferocity-not-hers", creature: "Boar", check: "K-20", text: "A monster the GM plays: the Conditions Manager keeps it up (its 0.14.4), the Runner says nothing", pre: { run: false }, turns: [{ who: "guard", do: [{ hurt: "all", on: "me", after: [{ on: "me", hp: 1 }, { on: "me", has: ["wounded", 1] }, { on: "me", dead: false }, { said: "refuses to fall", times: 0 }] }] }] },
  { id: "own:scuttle", creature: "Goblin Warrior", check: "K-21", text: "Goblin Scuttle: a goblin ally ends a move action adjacent to the goblin; the goblin Steps", at: { guard: [6, 8] }, also: [["Goblin Warrior", [2, 6]]], turns: [
    { who: "also1", do: [{ move: [5, 6], after: [{ offer: "me", times: 1 }] }, { press: "do", on: "me", after: [{ open: "me", times: 0 }] }, { move: [5, 7], after: [{ offer: "me", times: 0 }] }] }] },
  { id: "own:scuttle-not-a-goblin", creature: "Goblin Warrior", check: "K-21", text: "The mover must be a goblin", at: { guard: [6, 8] }, also: [["Wolf", [2, 6]]], turns: [
    { who: "also1", do: [{ move: [5, 6], after: [{ offer: "me", times: 0 }] }] }] },
  ...["Hobgoblin Soldier", "Skeletal Champion"].flatMap(creature => [
    { id: "own:reactive-strike-offered", creature, check: "K-22", text: "Reactive Strike: a creature within reach leaves a square during a move action. No multiple attack penalty, and one a round", at: { healer: [7, 6] }, turns: [
      { who: "guard", do: [{ move: [6, 13], after: [{ offer: "me", times: 1 }, { card: { type: "attack-roll", by: "me" }, times: 0 }] }, { press: "do", on: "me", after: [{ card: { type: "attack-roll", by: "me", target: "guard", map: 0 }, times: 1 }] }] },
      { who: "healer", do: [{ move: [13, 6], after: [{ offer: "me", times: 0 }] }] }] },
    { id: "own:reactive-strike-auto", creature, check: "K-22", text: "With Auto ticked it is taken at once", pre: { auto: true }, turns: [
      { who: "guard", do: [{ move: [6, 13], after: [{ card: { type: "attack-roll", by: "me", target: "guard", map: 0 }, times: 1 }] }] }] },
    { id: "own:reactive-strike-a-step", creature, check: "K-22", text: "A Step doesn't trigger reactions", turns: [
      { who: "guard", do: [{ move: [6, 8], after: [{ offer: "me", times: 0 }, { card: { type: "attack-roll", by: "me" }, times: 0 }] }] }] }]),
  { id: "own:reactive-strike-at-a-bow", creature: "Hobgoblin Soldier", check: "K-22", text: "Reactive Strike: a creature within reach makes a ranged attack", at: { sneak: [7, 6] }, turns: [
    { who: "sneak", do: [{ strike: "shortbow", margin: -1, after: [{ offer: "me", times: 1 }] }] }] },
  { id: "own:block-then-no-strike", creature: "Hobgoblin Soldier", check: "K-22", text: "One reaction a round, whichever it is: after a Shield Block there is no Reactive Strike", turns: [
    { who: "me", steps: [power("raise-a-shield", {})] },
    { who: "guard", do: [hit({ margin: 1, apply: true, after: [{ on: "me", lost: "rolled", less: 3 }] }), { move: [6, 13], after: [{ offer: "me", times: 0 }] }] }] },
  { id: "own:strike-then-no-block", creature: "Hobgoblin Soldier", check: "K-7", text: "One reaction a round, whichever it is: after a Reactive Strike there is no Shield Block", at: { healer: [7, 6] }, turns: [
    { who: "me", steps: [power("raise-a-shield", {})] },
    { who: "guard", do: [{ move: [6, 13], after: [{ offer: "me", times: 1 }] }, { press: "do", on: "me", after: [{ card: { type: "attack-roll", by: "me", target: "guard" }, times: 1 }] }] },
    { who: "healer", do: [cut({ apply: true, after: [{ on: "me", lost: "rolled" }] })] }] },
  { id: "own:shield-block", creature: "Hobgoblin Soldier", check: "K-7", text: "Shield Block: the damage less the shield's Hardness (wooden shield: 3), one reaction a round", turns: [
    { who: "me", steps: [power("raise-a-shield", {})] },
    { who: "guard", do: [hit({ margin: 1, apply: true, after: [{ on: "me", lost: "rolled", less: 3 }] }), hit({ n: 1, margin: 1, apply: true, after: [{ on: "me", lost: "rolled" }] })] }] },

  /* ---------- two powers in one turn ---------- */
  { id: "two:pounce-twice", creature: "Leopard", check: "K-10", text: "Pounce: Strides and makes a Strike. Each Strike counts toward the multiple attack penalty (claw: agile, -4)", at: { guard: [6, 10] }, turns: [
    { who: "me", steps: [power("pounce", { to: [6, 9], target: G, strike: "claw" }), power("pounce", { to: [7, 9], target: G, strike: "claw" })], want: ["", ok, "", ok],
      after: [[{ on: "me", moved: 15 }], [{ card: { type: "attack-roll", by: "me", map: 0 }, times: 1 }, { on: "guard", lost: ">0" }], [{ on: "me", moved: 5 }], [{ card: { type: "attack-roll", by: "me", map: -4 }, times: 1 }, { on: "guard", lost: ">0" }]] }] },
  { id: "two:pounce-then-grab", creature: "Leopard", check: "K-9", ruling: true, text: "Grab: the last action was a successful Strike that lists Grab. Pounce's own Strike counts as that last action: Angel's reading, Rhea's to change", at: { guard: [6, 10] }, turns: [
    { who: "me", steps: [power("pounce", { to: [6, 9], target: G, strike: "jaws" }), power("grab")], want: ["", ok, ok], after: [[], [{ on: "guard", lost: ">0" }], [{ on: "guard", has: "grabbed" }]] }] },
  { id: "two:charge-then-strike", creature: "Boar", check: "K-10", text: "Boar Charge: Strides twice, then a tusk Strike with +2 circumstance if it moved at least 20 feet; the next Strike is its second attack", at: { guard: [6, 12] }, turns: [
    { who: "me", steps: [power("boar-charge", { to: [6, 11], target: G }), strike("tusk")], want: ["", ok, ok],
      after: [[{ on: "me", moved: 25 }], [{ card: { type: "attack-roll", by: "me", map: 0, circumstance: 2 }, times: 1 }], [{ card: { type: "attack-roll", by: "me", map: -5, circumstance: 0 }, times: 1 }]] }] },
  { id: "two:short-charge", creature: "Boar", check: "K-10", text: "Boar Charge: no bonus under 20 feet", at: { guard: [6, 9] }, turns: [
    { who: "me", steps: [power("boar-charge", { to: [6, 8], target: G })], want: ["", ok], after: [[{ on: "me", moved: 10 }], [{ card: { type: "attack-roll", by: "me", circumstance: 0 }, times: 1 }]] }] },
  { id: "two:knockdown-then-strike", creature: "Wolf", check: "K-10", text: "Knockdown neither applies nor counts toward the multiple attack penalty: the Strike after it is the second attack", turns: [
    { who: "me", steps: [strike("jaws"), power("knockdown"), strike("jaws")], want: [ok, ok, ok], after: [[{ on: "guard", lost: ">0" }], [{ on: "guard", has: "prone" }, { card: { type: "skill-check", by: "me", map: 0 }, times: 1 }], [{ card: { type: "attack-roll", by: "me", map: -5 }, times: 1 }]] }] },
  { id: "two:crowd-control-then-strike", creature: "Palace Guard", check: "K-10", text: "Crowd Control neither applies nor counts toward the multiple attack penalty", turns: [
    { who: "me", steps: [strike("halberd"), power("crowd-control"), strike("halberd")], want: [ok, "", ok], after: [[{ on: "guard", lost: ">0" }], [], [{ card: { type: "attack-roll", by: "me", map: -5 }, times: 1 }]] }] },
  { id: "two:grab-then-maul", creature: "Leopard", check: "K-10", text: "Maul: two claw Strikes; the penalty increases only after both: after the jaws both are at -4", turns: [
    { who: "me", steps: [strike("jaws"), power("grab"), power("maul")], want: [ok, ok], after: [[], [{ on: "guard", has: "grabbed" }], [{ card: { type: "attack-roll", by: "me", map: -4 }, times: 2 }]] }] },
  { id: "two:flurry-then-fist", creature: "Vanara Disciple", check: "K-10", text: "Flurry of Blows: two fist Strikes (agile: 0 and -4), so the next one is at -8", turns: [
    { who: "me", steps: [power("flurry-of-blows"), strike("fist")], after: [[{ card: { type: "attack-roll", by: "me" }, times: 2 }, { card: { type: "attack-roll", by: "me", map: -4 }, times: 1 }], [{ card: { type: "attack-roll", by: "me", map: -8 }, times: 1 }]] }] },
  { id: "two:flurry-twice", creature: "Vanara Disciple", check: "G-10", text: "Flurry of Blows: once per round", turns: [
    { who: "me", steps: [power("flurry-of-blows"), power("flurry-of-blows")], refuse: true, why: "uses left|once|already", end: NOTHING }] },
  { id: "two:scurry-twice", creature: "Shriezyx", check: "G-10", text: "Clicking Scurry: once per round", at: { guard: [6, 10] }, turns: [
    { who: "me", steps: [power("clicking-scurry", { to: [6, 9], target: G }), power("clicking-scurry", { to: [7, 9], target: G })], refuse: true, why: "uses left|once|already", end: NOTHING }] },
  { id: "two:scurry-each-round", creature: "Shriezyx", check: "G-10", text: "Clicking Scurry: once per round, so it is there again on its next turn", at: { guard: [6, 10] }, turns: [
    { who: "me", steps: [power("clicking-scurry", { to: [6, 9], target: G })], want: ["", ok], after: [[], [{ on: "guard", lost: ">0" }]] },
    { who: "guard", do: [] },
    { who: "me", steps: [power("clicking-scurry", { to: [7, 9], target: G })], want: ["", ok], after: [[{ on: "me", moved: 5 }], [{ on: "guard", lost: ">0" }]] }] },
  { id: "two:spell-then-display", creature: "Kobold Cavern Mage", check: "K-9", text: "Inspiring Display after Casting a Spell: another kobold within 30 feet gains 4 temporary Hit Points until the start of the mage's next turn", also: [["Kobold Warrior", [4, 6]]], turns: [
    { who: "me", steps: [{ do: "spell", item: "tangle-vine", target: G }, power("inspiring-display", { target: "$also1" })], after: [[], [{ on: "also1", temp: 4 }]] },
    { who: "guard", do: [] },
    { who: "me", start: [{ on: "also1", temp: 0 }], steps: [{ do: "none" }] }] },
  /* ---------- a leader's rally helps whom its text names and nobody else (TF-29: one friend of the thinker's choice up to 0.77.0's fourth test build). also1 and on, in order ---------- */
  ...[["", {}], ["-auto", { auto: true }]].map(([auto, pre]) => { const down = "Take Them Down!", none = [3, 4, 5].map(n => ({ on: `also${n}`, noEffect: down }));
    return { id: `rally:take-them-down${auto}`, creature: "Hryngar Taskmaster", check: "K-9", from: "0.77.0", pre, at: { me: [6, 6], guard: [16, 6] },
      text: "Take Them Down!: all allied hryngars of equal or lower level within 20 feet gain a +1 status bonus to attack and damage rolls until the end of the taskmaster's next turn; an ally isn't the taskmaster itself",
      also: [["Hryngar Taskmaster", [4, 6]], ["Hryngar Bombardier", [6, 10]], ["Elite Duergar Taskmaster", [6, 3]], ["Dromaar Mountaineer", [8, 8]], ["Hryngar Sharpshooter", [6, 12]]], turns: [
        { who: "me", steps: [power(down, {})], end: [{ on: "also1", effect: down, times: 1 }, { on: "also2", effect: down, times: 1 }, ...none, { on: "me", noEffect: down }] },
        { who: "me", start: [{ on: "also1", effect: down }, { on: "also2", effect: down }], steps: [{ do: "none" }], over: [{ on: "also1", noEffect: down }, { on: "also2", noEffect: down }] }] }; }),
  { id: "rally:no-quarter", creature: "Ship Captain", check: "K-9", from: "0.77.0", text: "No Quarter!: all allied creatures of equal or lower level within 20 feet of the captain gain a +1 status bonus until the end of the captain's next turn; not the captain", at: { me: [6, 6], guard: [16, 6] },
    also: [["Hryngar Bombardier", [4, 6]], ["Dromaar Mountaineer", [6, 10]], ["Dullahan", [6, 3]], ["Hobgoblin Soldier", [6, 12]]], turns: [
      { who: "me", steps: [power("No Quarter!", {})], end: [...["also1", "also2"].map(on => ({ on, effect: "No Quarter!", times: 1 })), ...["me", "also3", "also4"].map(on => ({ on, noEffect: "No Quarter!" }))] },
      { who: "me", start: ["also1", "also2"].map(on => ({ on, effect: "No Quarter!" })), steps: [{ do: "none" }], over: ["also1", "also2"].map(on => ({ on, noEffect: "No Quarter!" })) }] },
  { id: "rally:battle-cry", creature: "Orc Commander", check: "K-9", from: "0.77.0", text: "Battle Cry: the commander and all orc allies within 60 feet, whatever their level, gain a +1 status bonus until the start of its next turn; a dromaar has the orc trait", at: { me: [6, 6], guard: [16, 6] },
    also: [["Orc Scrapper", [4, 6]], ["Dromaar Mountaineer", [6, 10]], ["Hobgoblin Soldier", [6, 3]]], turns: [
      { who: "me", steps: [power("Battle Cry", {})], end: [...["me", "also1", "also2"].map(on => ({ on, effect: "Battle Cry", times: 1 })), { on: "also3", noEffect: "Battle Cry" }] },
      { who: "me", start: ["me", "also1", "also2"].map(on => ({ on, noEffect: "Battle Cry" })), steps: [{ do: "none" }] }] },
  /* ---------- a body in a one-square doorway (TF-18: refused up to 0.76.1, mended for 0.76.2). Player Core, Moving Through a Creature's Space: a space is shared with one that is
     unconscious or dead and of its size or smaller; for a bigger body only the way over it is Angel's reading ---------- */
  ...[["a-dead-foe", "Hobgoblin Soldier", [["dying", 4]], false], ["one-who-is-out", "Hobgoblin Soldier", ["unconscious"], false], ["one-who-is-bigger", "Goblin Warrior", ["unconscious"], true]].flatMap(([id, creature, sneak, ruling]) => [
    { id: `body:over-${id}`, creature, check: "K-9", ruling, text: "A creature that is dead or unconscious isn't in the way: the doorway it lies in can be walked through", ...DOORWAY, pre: { sneak, ...(id === "a-dead-foe" ? { hp: { sneak: 0 } } : {}) }, turns: [
      { who: "me", steps: [{ do: "stride", to: [10, 6] }], end: [{ on: "me", moved: 20 }] }] },
    ruling ? { id: `body:onto-${id}`, creature, check: "K-9", text: "A space is shared only with a body of its size or smaller", ...DOORWAY, pre: { sneak }, turns: [{ who: "me", steps: [{ do: "stride", to: [8, 6] }], refuse: true, why: "\\b(?:taken|occupied|stands? (?:there|in)|space (?:is|of)|in the way|another creature|somebody)\\b", end: [{ on: "me", moved: 0 }] }] }
      : { id: `body:onto-${id}`, creature, check: "K-9", text: "A dead or unconscious creature of its size or smaller shares its space", ...DOORWAY, pre: { sneak, ...(id === "a-dead-foe" ? { hp: { sneak: 0 } } : {}) }, turns: [{ who: "me", steps: [{ do: "stride", to: [8, 6] }], end: [{ on: "me", moved: 10 }] }] }]),
  /* ---------- a swarm goes into a creature's space, nobody else does (TF-23: refused up to 0.77.0's third test build). GM Core, Swarm: it can occupy the same space as other
     creatures, and must do so in order to use its damaging action. A Large swarm covers its square and the ones right of and below it ---------- */
  ...[["", {}], ["-auto", { auto: true }]].map(([auto, pre]) => (
    { id: `swarm:onto-one-then-another${auto}`, creature: "Rat Swarm", check: "K-9", from: "0.77.0", text: "Swarm: can occupy the same space as other creatures, and must do so in order to use its damaging action", at: { me: [4, 6], guard: [9, 6], ...ASIDE, sneak: [14, 6] }, pre, turns: [
      { who: "me", steps: [{ do: "stride", to: [9, 6] }], end: [{ on: "me", moved: 25 }, { on: "guard", moved: 0 }, { on: "guard", lost: 0 }] },
      { who: "me", steps: [{ do: "stride", to: [14, 6] }], end: [{ on: "me", moved: 25 }, { on: "sneak", moved: 0 }, { on: "sneak", lost: 0 }] }] })),
  { id: "swarm:nobody-else", creature: "Rat Swarm", check: "K-9", from: "0.77.0", text: "Only the swarm may: another creature can't end its move in the swarm's space, nor in a hero's (Player Core, Moving Through a Creature's Space)", at: { me: [4, 6], guard: [9, 6], ...ASIDE }, also: [["Hobgoblin Soldier", [12, 9], { run: true }]], turns: [
    { who: "me", steps: [{ do: "stride", to: [9, 6] }], end: [{ on: "me", moved: 25 }] },
    { who: "also1", steps: [{ do: "stride", to: [10, 7] }], refuse: true, why: "\\b(?:taken|occupied|stands? (?:there|in)|space (?:is|of)|in the way|another creature|somebody)\\b", end: [{ on: "also1", moved: 0 }] },
    { who: "me", steps: [{ do: "stride", to: [4, 6] }], end: [{ on: "me", moved: 25 }] },
    { who: "also1", steps: [{ do: "stride", to: [9, 6] }], refuse: true, why: "\\b(?:taken|occupied|stands? (?:there|in)|space (?:is|of)|in the way|another creature|somebody)\\b", end: [{ on: "also1", moved: 0 }] }] },
  /* its bites are for whoever stands in its space, each with a save of their own, and need no area drawn (0.78.0) */
  ...[["", {}], ["-auto", { auto: true }]].map(([auto, pre]) => (
    { id: `swarm:bites-in-its-space${auto}`, creature: "Rat Swarm", check: "K-9", from: "0.78.0", text: "Swarming Bites: each enemy in the swarm's space takes 1d6 piercing damage, DC 17 basic Reflex", at: { me: [4, 6], guard: [9, 6], ...ASIDE, sneak: [10, 7], healer: [11, 6] }, pre, turns: [
      { who: "me", steps: [{ do: "stride", to: [9, 6] }, power("Swarming Bites", {})], saves: { guard: { type: "reflex", dc: 17, degree: "failure" }, sneak: { type: "reflex", dc: 17, degree: "criticalSuccess" } },
        end: [{ on: "me", moved: 25 }, { on: "guard", lost: [1, 6] }, { on: "sneak", lost: 0 }, { on: "healer", lost: 0 }] }] })),
  { id: "swarm:bites-nobody", creature: "Rat Swarm", check: "K-9", from: "0.78.0", text: "Swarming Bites: each enemy in the swarm's space; nobody is in it", at: { me: [4, 6], guard: [9, 6], ...ASIDE }, turns: [
    { who: "me", steps: [power("Swarming Bites", {})], refuse: true, why: "\\bspace\\b", end: NOTHING }] },
  /* ---------- a hit that simply grabs (Tongue Grab, 0.78.0): no check, no end of its own, over when they are out of its reach ---------- */
  ...[["", {}], ["-auto", { auto: true }]].map(([auto, pre]) => (
    { id: `tongue:holds-until-out-of-reach${auto}`, creature: "Boggard Warrior", check: "C-3", ruling: true, from: "0.78.0", text: "Tongue Grab: a creature hit by the tongue becomes Grabbed; it can't move beyond the tongue's reach (10 feet)", at: { me: [6, 6], guard: [8, 6], ...ASIDE }, pre, turns: [
      { who: "me", steps: [strike("tongue")], want: ["success"], end: [{ on: "guard", has: "grabbed" }, { on: "guard", lost: 0 }] },
      { who: "me", start: [{ on: "guard", has: "grabbed" }], steps: [{ do: "none" }], over: [{ on: "guard", has: "grabbed" }] },
      { who: "guard", do: [{ move: [12, 6] }], over: [{ on: "guard", hasnt: "grabbed" }] }] })),   /* a held one's own moves are looked at when its turn ends (0.78.0, `looseGrips`) */
  /* ---------- a cry that runs out with this very turn is renewed, never doubled (0.78.1; played 2026-12-27: accepting it is right) ---------- */
  { id: "rally:again-is-renewed", creature: "Hryngar Taskmaster", check: "K-9", from: "0.78.1", text: "Take Them Down!: +1 until the end of its next turn, so cried again on that turn it goes on for a round more", at: { me: [6, 6], guard: [16, 6] }, also: [["Hryngar Bombardier", [6, 10]]], turns: [
    { who: "me", steps: [power("Take Them Down!", {})], end: [{ on: "also1", effect: "Take Them Down!", times: 1 }] },
    { who: "me", steps: [power("Take Them Down!", {})], end: [{ on: "also1", effect: "Take Them Down!", times: 1 }], over: [{ on: "also1", effect: "Take Them Down!", times: 1 }] }] },
  /* ---------- Trample, pressed and on Auto ---------- */
  ...[["a-hero", {}, "success", {}], ["a-hero-auto", { auto: true }, "failure", {}], ["one-who-drops", { hp: { guard: 1 } }, "criticalFailure", { dead: true, dying: 2 }], ["one-who-drops-on-a-failure", { hp: { guard: 1 } }, "failure", { dead: true, dying: 1 }], ["one-who-drops-auto", { auto: true, hp: { guard: 1 } }, "criticalFailure", { dead: true, dying: 2 }]].map(([id, pre, degree, { dead, dying }]) => (
    { id: `trample:${id}`, creature: "Rhinoceros", check: "K-22", text: TRAMPLE, at: { me: [4, 6], guard: [8, 6], ...ASIDE }, pre, turns: [{ who: "me", steps: [{ do: "ability", item: "trample", to: [11, 6], over: [G] }], saves: { guard: { type: "reflex", dc: 18, degree } },
      end: [{ on: "me", moved: 35 }, ...(dead ? [{ on: "guard", dead: true }, { on: "guard", has: ["dying", dying] }] : [ { on: "guard", lost: degree === "success" ? [4, 9] : [8, 18] }])] }] })),
  { id: "trample:onto-one-who-is-out", creature: "Rhinoceros", check: "K-22", from: "0.76.2", text: "Trample's way may end in the space of a creature that is unconscious and smaller, who is trampled", at: { me: [4, 6], guard: [9, 6], ...ASIDE }, pre: { guard: ["unconscious"] }, turns: [
    { who: "me", steps: [{ do: "ability", item: "trample", to: [9, 6], over: [G] }], saves: { guard: { type: "reflex", dc: 18, degree: "failure" } }, end: [{ on: "me", moved: 25 }, { on: "guard", lost: ">0" }, { said: "nearest free square", times: 0 }] }] },
  /* ---------- a Strike by a creature its target hasn't noticed: the target is off-guard, -2 to AC (Player Core, Undetected and Unnoticed); ER-C4's ---------- */
  ...["unnoticed", "undetected", "observed"].map(state => (
    { id: `unseen:strike-while-${state}`, creature: "Hobgoblin Soldier", check: "S-2b", text: "Off-guard against a creature you are undetected or unnoticed by: -2 circumstance to AC", at: { me: [6, 6], guard: [7, 6], ...ASIDE }, /* concealed: in the open an unseen monster is rightly found before it strikes */ pre: { hp: { guard: 200 }, ...(state === "observed" ? {} : { me: ["concealed"], sees: [["guard", "me", state]] }) }, turns: [
      { who: "me", steps: [strike("longsword")], after: [[{ card: { type: "attack-roll", by: "me", target: "guard", ac: state === "observed" ? 0 : -2 }, times: 1 }, /* found, and still concealed where it was */ { sees: ["guard", "me", state === "observed" ? "observed" : "concealed"] }]], ...(state === "observed" ? {} : { start: [{ sees: ["guard", "me", state] }] }) }] })),
  /* ---------- a hit that does no damage is still a hit: Grab asks for a successful Strike, not for a wound (Monster Core, Grab) ---------- */
  { id: "nodamage:grab-still-follows", creature: "Python", check: "K-9", text: "Grab: Requirements The monster's last action was a successful Strike that lists Grab in its damage entry", at: { me: [4, 8], guard: [5, 8], ...ASIDE }, turns: [
    { who: "guard", do: [{ iwr: ["Resistance", "all-damage", 99] }] },
    { who: "me", steps: [strike("jaws"), power("grab")], want: ["success", "success"], after: [[{ on: "guard", lost: 0 }], [{ on: "guard", has: "grabbed" }]] }] },
  /* ---------- a hero dropped by a spell or an area: dying 2 on its own critical failure, else 1 (Player Core, Getting Knocked Out) ---------- */
  ...[["criticalFailure", 2], ["failure", 1]].flatMap(([degree, dying]) => [["spell", "Aiuvarin Elementalist", { do: "spell", item: "thunderstrike", target: G }, 18], ["area", "Fire Scamp", power("Flame Breath"), 17]].map(([kind, creature, step, dc]) => (
    { id: `drops:${kind}-${degree}`, creature, check: "C-13", text: "Reduced to 0 Hit Points: dying 1, or dying 2 when it came from the creature's own critical failure", at: { me: [4, 8], guard: [5, 8], ...ASIDE }, pre: { hp: { guard: 1 } }, turns: [
      { who: "me", steps: [step], saves: { guard: { type: "reflex", dc, degree } }, end: [{ on: "guard", dead: true }, { on: "guard", has: ["dying", dying] }] }] }))),
  /* ---------- a swallower that dies, or is taken off the map, with somebody inside: the GM is told once how they get out ---------- */
  ...[["dies", { hurt: "all", on: "me" }], ["is-deleted", { leave: "me" }]].map(([id, how]) => (
    { id: `swallow:${id}`, creature: "Snapping Flytrap", check: "K-22", text: SWALLOW, at: { me: [6, 6], guard: [8, 6], ...ASIDE }, pre: { hp: { guard: 200 } }, turns: [
      { who: "me", steps: [strike("leaf"), power("improved grab"), power("swallow whole")], want: ["success", "success", "success"], after: [[], [{ on: "guard", has: "grabbed" }], [{ on: "guard", effect: "Swallow Whole" }]] },
      { who: "guard", do: [{ ...how, after: [{ told: "still inside", times: 1 }] }] }] })),
  ...LASTING
];
