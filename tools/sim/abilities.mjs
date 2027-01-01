/* A MONSTER'S OWN ABILITIES (2026-12-30, the owner: "there should be something that helps that monster use the abilities that it has"). The heroes' class features have their table in cards.mjs (TRAINED); this is the monsters'. Each entry: what the ability does to the card (`give`), and what it is FOR (`purpose`), so a turn can be laid that sets it up (the turns themselves: modules.mjs, "ABILITY TURNS").
   Read from the ability's own text in PF2e's data, never from memory. On with SIM_LAYERS=1; SIM_NO_ABILITY=name,name takes some out, SIM_NO_ABILITIES all. */
import { AT, C } from "./powers.mjs";
import { BIT } from "./rules.mjs";

const off = new Set((process.env.SIM_NO_ABILITY ?? "").split(",").filter(Boolean).map(s => s.toLowerCase())), none = !process.env.SIM_LAYERS || !!process.env.SIM_NO_ABILITIES;
const nothing = () => ({ mult: 0, conds: [], prone: false, push: 0, pers: [] }), onHit = (name, when, res, more = {}) => ({ name, when, save: null, parts: [], res: [0, 1, 2, 3].map(d => ({ ...nothing(), ...res(d) })), dc: 0, traits: [], immune: 0, immuneTo: [], ...more });
const forNow = { n: 0, d: 1, flat: 1 };

export const OWN = {
  /* "gives themself and all orc allies within 60 feet a +1 status bonus to attack and damage rolls until the start of the orc commander's next turn" */
  "battle cry": { purpose: "opener for the band", give(c) { c.areas.push({ size: 60, range: null, dc: 0, parts: [], res: null, wait: null, immune: 0, immuneTo: [], shared: false, foesOnly: false, spares: null, traits: ["auditory"], name: "Battle Cry", html: "", cap: 0, many: 1, type: "boon", cost: 1, kin: "orc", conds: [{ k: C.HEARTENED, v: 1, rounds: forNow, at: AT.MAKER }, { k: C.STRONGER, v: 1, rounds: forNow, at: AT.MAKER }], pool: null }); } },
  /* "When the ruffian deals damage on a critical hit, the target is Frightened 1, and the ruffian can push the target up to 10 feet." It pushes with its last action only: earlier it wants him in reach */
  "brutal beating": { purpose: "breaks his nerve", give(c) { for (const s of c.strikes) (s.riders ??= []).push(onHit("Brutal Beating", "crit", () => ({ conds: [{ k: C.FRIGHTENED, v: 1, rounds: null, at: AT.MAKER }], push: 10, may: true }))); } },
  /* "Requirements The ruffian has one hand free. Effect The ruffian makes a melee Strike while keeping one hand free. If this Strike hits, the ruffian Grabs the target using their free hand." */
  "combat grab": { purpose: "control", give(c) { for (const s of c.strikes.filter(s => !s.ranged && !s.spell && s.armed && !s.traits.some(t => /^two-hand/.test(t) || t === "two-handed"))) c.strikes.push({ ...s, name: `Combat Grab (${s.name})`, slug: `${s.slug}-combat-grab`, act: "grab", effects: [...s.effects, "improved-grab"], grab: 2, riders: s.riders ? [...s.riders] : undefined }); } },
  /* "A creature hit by the hunting spider's web Strike is Immobilized and stuck to the nearest surface until it Escapes" (DC 17 on its sheet) */
  "web trap": { purpose: "control from afar", give(c, npc) { const item = npc.items.find(i => i.type === "melee" && (i.system.attackEffects?.value ?? []).includes("web-trap")), dc = Number(/escape dc=(\d+)/i.exec(npc.items.find(i => /^web trap$/i.test(i.name))?.system.description?.value ?? "")?.[1]); if (!item || !dc || c.strikes.some(s => s.web)) return; const base = c.strikes[0], inc = item.system.range?.increment ?? 30;
    c.strikes.push({ ...base, name: item.name, slug: "web", web: true, bonus: item.system.bonus.value, traits: [], agile: false, parts: [{ n: 0, d: 1, flat: 0, type: "untyped", mask: 1 }], deadlyN: 0, deadlyD: 0, fatal: 0, effects: ["web-trap"], attr: "dex", avg: 0, ranged: true, reach: 0, inc, max: item.system.range?.max ?? inc * 6, grab: 0, knock: 0, push: 0, pers: [], splash: [], alt: [], riders: [onHit("Web Trap", "hit", d => d > 1 ? {} : { conds: [{ k: C.IMMOBILIZED, v: 1, rounds: { n: 0, d: 1, flat: 100 }, at: AT.MAKER, esc: true }] }, { dc })] }); } },
  /* "Trigger A creature ends its movement adjacent to the viper. Effect The viper Strides up to 10 feet. It must end its movement in a location that isn't within 5 feet of a foe. This movement doesn't trigger reactions." */
  "slink": { purpose: "slips away", give(c) { c.slinks = 10; } },
  /* "When it's adjacent to at least two other allies, [it] gains a +1 circumstance bonus to AC and saving throws. This bonus increases to +2 to Reflex saves against area effects" (the +2 isn't played) */
  "formation": { purpose: "stands in line", give(c) { c.formation = 1; } },
  /* "When the bandit rolls initiative using Deception or Stealth, they can attempt to Demoralize one creature as a free action." Whoever starts the fight hidden rolled Stealth (engine.mjs: springs) */
  "bandit's ambush": { purpose: "breaks cover with a shout", give(c) { c.springs = true; } },
  /* "The first time the archer hits with a crossbow attack in a round, it deals 1d8 extra precision damage" */
  "crossbow precision": { purpose: "first shot", give(c) { const only = c.strikes.flatMap((s, k) => s.ranged && /crossbow/i.test(s.name) ? [k] : []); if (only.length) c.versus.push({ to: null, n: 1, d: 8, flat: 0, prec: true, type: null, once: true, with: "crossbow", only }); } },
  /* "Their targets don't benefit from lesser cover, and they reduce the AC bonus from standard cover by 2" */
  "perfect aim": { purpose: "shoots past cover", give(c) { c.aimed = true; } },
  /* "The archer sentry aims carefully and fires. They make a ranged weapon Strike with a +1 circumstance bonus. The Strike ignores the concealed condition, lesser cover, and standard cover, and reduces greater cover to standard cover." Two actions */
  "sentry's aim": { purpose: "a careful shot past cover", give(c) { for (const s of c.strikes.filter(s => s.ranged && !s.spell && !s.thrown && s.cost === 1 && !s.reload)) c.strikes.push({ ...s, name: `Sentry's Aim (${s.name})`, slug: `${s.slug}-sentrys-aim`, act: "aim", cost: 2, bonus: s.bonus + 1, aims: true, k: c.strikes.length }); } },
  /* "Requirements The crocodile must have a creature Grabbed. Effect [...] It makes a jaws Strike with a +2 circumstance bonus to the attack roll against the grabbed creature. If it hits, it also knocks the creature Prone. If it fails, it releases the creature." */
  "death roll": { purpose: "rolls with what it holds", give(c) { const s = c.strikes.find(s => !s.ranged && /^jaws$/i.test(s.name)); if (s) c.strikes.push({ ...s, name: "Death Roll (Jaws)", slug: `${s.slug}-death-roll`, act: "roll", bonus: s.bonus + 2, grab: 0, effects: [], riders: [...(s.riders ?? []), onHit("Death Roll", "hit", d => d > 1 ? {} : { prone: true })], k: c.strikes.length }); } },
  /* "The archer Strides, Steps, or Sneaks, then Interacts to reload", one action */
  "running reload": { purpose: "shoots on the move", give(c) { c.runLoads = true; } },
  /* "The bodyguard grants an adjacent ally a +2 circumstance bonus to AC. This lasts until the start of the bodyguard's next turn or until the ally is no longer adjacent" */
  "bodyguard's defense": { purpose: "protects a friend", give(c) { c.guards = 2; } },
  /* "Requirements [It] is adjacent to at least one enemy; Effect [It] Strides up to their Speed plus 5 feet and gains a +2 circumstance bonus to AC against reactions triggered by this movement. They must end this movement in a space that's not adjacent to any enemy." Every Stride that fits is one (engine.mjs: scampers) */
  "scamper": { purpose: "slips away", give(c) { c.scampers = true; } },
  /* "The kholo sergeant commands its allies to reposition. Any allies who hear and understand this order can use a reaction to Step." */
  "bark orders": { purpose: "moves the pack into place", give(c) { c.barks = true; } },
  "pragmatic aid": { purpose: "sets a foe up for a friend", give(c) { c.aids = true; } },   /* its text: engine.mjs, setUp */
  /* "[It] positions their spear defensively, gaining a +1 circumstance bonus to AC until the start of their next turn." */
  "spear parry": { purpose: "guards itself", give(c) { c.parries = true; } },
  /* "The bugbear prowler Strides up to 10 feet and attempts to Grapple a creature they're undetected by. If they succeed, they also deal fist damage to that creature." One action (engine.mjs: creeps) */
  "bushwhack": { purpose: "seizes one who hasn't noticed it", give(c) { const k = c.strikes.findIndex(s => !s.ranged && /^fist$/i.test(s.name)); if (k >= 0) c.bushwhack = k; } },
  /* "They make one Strike with each of their two melee weapons, both against the same target. The target is automatically off-guard against the second attack." Two actions; the penalty for attacks as usual. The heroes' own rule plays it (engine.mjs: DO.FEINT) */
  "twin feint": { purpose: "a stab to open him, a stab to hurt him", give(c) { const k = c.strikes.flatMap((s, k) => !s.ranged && !s.act && !s.spell && s.armed ? [k] : []); if (k.length >= 2 && !c.feint) c.feint = k.slice(0, 2); } },
  /* "The ghoul jumps up to half its Speed. This movement doesn't trigger reactions." (engine.mjs: leaps) */
  "swift leap": { purpose: "leaps past blades", give(c) { c.leaps = true; } },
  /* "Requirements The ghoul is adjacent to the corpse of a creature that died within the last hour. Effect The ghoul devours a chunk of the corpse and regains [1d6] Hit Points. It can regain Hit Points from any given corpse only once." */
  "consume flesh": { purpose: "eats to heal", give(c, npc) { const m = /@Damage\[(\d+)d(\d+)/.exec(npc.items.find(i => /^consume flesh$/i.test(i.name))?.system.description?.value ?? ""); if (m) c.eats = { n: +m[1], d: +m[2], flat: 0 }; } },
  /* "Requirements A Grabbed, Paralyzed, Restrained, or Unconscious creature is within the ghoul's reach. Effect [...] The creature must save against the forbidden cravings curse." Its first stage does nothing for a day: played for what it is, a dread the hero carries home. Only at one it holds itself (never at one who is down) */
  "ghoul whispers": { purpose: "curses whom it holds", give(c, npc) { const dc = Number(/@Check\[will\|dc:(\d+)/.exec(npc.items.find(i => /^ghoul whispers$/i.test(i.name))?.system.description?.value ?? "")?.[1]); if (dc) c.whispers = dc; } },
  /* "[It] makes a longspear Strike. If the Strike hits, the target must attempt a DC 20 Reflex save. On a failure, the creature is immobilized until [it] moves, attacks with the longspear, or is no longer wielding the longspear." Two actions. It can be Escaped, as anything that immobilizes (against the same DC: ours) */
  "immobilizing thrust": { purpose: "pins him where he stands", give(c, npc) { const s = c.strikes.find(s => /longspear/i.test(s.name)), dc = Number(/dc[:=]?\s*(\d+)/i.exec(npc.items.find(i => /^immobilizing thrust$/i.test(i.name))?.system.description?.value ?? "")?.[1]); if (!s || !dc) return; c.pins = true; c.strikes.push({ ...s, name: "Immobilizing Thrust (Longspear)", slug: `${s.slug}-thrust`, act: "thrust", cost: 2, k: c.strikes.length, riders: [...(s.riders ?? []), onHit("Immobilizing Thrust", "hit", d => d > 1 ? {} : { conds: [{ k: C.IMMOBILIZED, v: 1, rounds: { n: 0, d: 1, flat: 100 }, at: AT.MAKER, esc: true }] }, { dc, save: "reflex" })] }); } },
  /* "Trigger A creature attacks the subject of bodyguard's defense. Effect The bodyguard makes a Strike against the triggering creature." */
  "bodyguard's reprisal": { purpose: "protects a friend", give(c) { c.reprises = true; } },
  /* A TROLL'S FOUR (2026-12-31). "Regeneration" (Monster Core 360): it "regains the listed number of Hit Points each round at the beginning of its turn", its dying can't go past 3 while that works, and the listed damage turns it off "until the end of its next turn" (engine.mjs: regrow). The amount and what turns it off are read from its rule element */
  "regeneration": { purpose: "heals each round unless it is burned", give(c, npc) { const r = npc.items.flatMap(i => i.system.rules ?? []).find(r => r.key === "FastHealing" && r.type === "regeneration" && Number(r.value) > 0); if (r) c.regrows = { n: Number(r.value), off: (r.deactivatedBy ?? []).reduce((m, t) => m | BIT[t], 0) }; } },
  /* "Rend" (Monster Core 360, one action): "Requirements The monster hit the same enemy with two consecutive Strikes of the listed type in the same round. Effect The monster automatically deals that Strike's damage again to the enemy." */
  "rend": { purpose: "tears what both claws have hold of", give(c, npc) { const word = /^\s*(?:<p>)?\s*([a-z ]+?)\s*(?:<|$|\n)/i.exec(npc.items.find(i => /^rend$/i.test(i.name))?.system.description?.value ?? "")?.[1]?.toLowerCase(), only = c.strikes.flatMap((s, k) => !s.ranged && !s.act && s.name.toLowerCase() === word ? [k] : []); if (only.length) c.rends = only; } },
  /* "The forest troll rushes forward on all fours, Striding and then making two claw Strikes." Two actions */
  "chase prey": { purpose: "runs its meal down", give(c) { const only = c.strikes.flatMap((s, k) => !s.ranged && !s.act && /^claw$/i.test(s.name) ? [k] : []); if (only.length && !c.charges.some(q => q.name === "Chase Prey")) c.charges.push({ name: "Chase Prey", cost: 2, moves: 1, with: "claw", only, wait: null, then: { only } }); } },
  /* "Trigger The forest troll takes electricity or fire damage. Effect The troll makes a claw Strike against a random creature within its reach. If the troll has persistent fire damage, they attempt a DC 15 flat check to remove it." Friend or foe (engine.mjs: flails) */
  "furious flailing": { purpose: "lashes out when it is burned", give(c) { const k = c.strikes.findIndex(s => !s.ranged && !s.act && /^claw$/i.test(s.name)); if (k >= 0) c.flails = { k, by: BIT.fire | BIT.electricity }; } },
};
/** Gives a monster's card what its own abilities are worth. */
export function grant(card, npc) {
  if (none || card.role) return; for (const p of [...card.powers]) { const n = p.name.toLowerCase().replace(/’/g, "'").replace(/^regeneration .*$/, "regeneration"), o = OWN[n]; if (!o || off.has(n)) continue; o.give(card, npc); p.verdict = "played"; p.why = o.purpose; if (n === "web trap") for (const q of card.powers) if (q.kind === "strike" && q.name === "Web") { q.verdict = "played"; q.why = ""; } }
}
/** Has it an ability its turn must be laid for? (a beast's turn is weighed too, then) */
export const gifted = c => !!(c.guards || c.runLoads || c.formation || c.strikes.some(s => s.web || s.act === "roll") || process.env.SIM_LAYERS && c.bank || process.env.SIM_LAYERS && c.pack && c.mind === "animal");
