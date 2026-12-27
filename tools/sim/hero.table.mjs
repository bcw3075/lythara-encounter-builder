/* THE TABLE of the heroes' minds under --party-plan: every number the party plan (plan.mjs) and a hero's turn inside it (party.mjs) weigh with, for the two skills. What both skills share as before stays in `TABLE` of party.mjs.
   The two are players round a table. "sharp": holds the plan well. "ordinary": a casual table: the same plan, held loosely, and with NAMED MISTAKES, each set off by something one could see at the table, never by a bare roll. No number here makes a hero hit
   harder or know more than was seen.
   A row: [name, lowest, highest, ordinary, sharp, flags (ordinary, sharp), what it means in play]. o OWNED: it is what makes that skill that skill, or a guess that a tuner would turn into the monsters' real numbers. t TUNABLE, between lowest and highest.
   A table file (--hero-table) holds only what differs: { "name": "...", "heroes": { "sharp": { "stake": 2 } } }. "Blows" are in a foe's usual blow, 5 + 1.5 x the hero's level (`usual` in party.mjs). */
import fs from "node:fs";
export const SKILLS = ["ordinary", "sharp"];
export const HERO_ROWS = [
  /* what is guessed until it is seen */
  ["hpBase", 1, 15, 5, 5, "oo", "guesses a fresh foe's HP: this, and hpLevel for each of the party's levels. What has been dealt to it, held against how hurt it looks, takes over from there"],
  ["hpLevel", 8, 20, 14, 14, "oo", "... so much for each level"],
  ["turnBlows", .5, 3, 1.3, 1.3, "oo", "guesses what a foe does in a turn beside someone, in blows. What it has been seen to do takes over from there"],
  ["readsAc", 0, 1, 0, 1, "oo", "1: keeps in mind which totals hit and which missed a foe, and leans its choice of attack to that"],
  /* the plan */
  ["focusPull", 0, 1.5, .2, .2, "tt", "a blow at the party's focus is worth so much more"],
  ["staysOn", 0, 1, .15, .15, "tt", "the old focus is kept unless another is so much better"],
  ["stopsHelp", 0, 5, 0, 2, "oo", "a foe that calls out and runs for help counts as doing so many blows more in a turn than it does (about what one more foe would do), and a blow at it is worth more by so many times focusPull: so stopping it is weighed against bringing down another. A FIRST GUESS. An owned 0 for the ordinary: it lets a runner run"],
  ["peel", 0, 1, .3, .3, "tt", "a blow at a foe next to someone who needs protecting is worth so much more"],
  ["finish", 0, 2, .5, .5, "tt", "bringing a foe down is worth so much of what it would do in its next turn"],
  ["holdRounds", 0, 4, 0, 2, "ot", "lets the foes come for up to so many rounds at the start, if they do come and none of them shoots or casts. An owned 0 for the ordinary: it charges"],
  ["winBase", -10, 10, -3, -3, "oo", "how likely they think they are to win, first number (`reckon` in plan.mjs): with nothing in their favour. This and the next two were read off 12,563 moments of 80,000 fights played on without falling back"],
  ["winHp", 0, 15, 6.9, 6.9, "oo", "... for the share of the party's HP that is still on its feet"],
  ["winRace", 0, 5, .75, .75, "oo", "... against the race (the rounds they still need over the rounds the foes need), as its logarithm"],
  ["raceLeast", 0.001, 1, .02, .02, "oo", "... which counts as no less than this, however near the last foe is to falling"],
  ["halfRound", 0, 1, .5, .5, "oo", "one who goes takes so much of a round's harm where he stands before he is off: some foes act before he does"],
  ["prone", 1, 2, 1.2, 1.2, "oo", "one who lies there draws so many times the harm: prone, he is hit more"],
  ["healBlows", 1, 4, 2, 2, "oo", "what a Heal of the font gives back, in blows, as the plan reckons"],
  ["giveUp", 0, 1, .35, .5, "tt", "the fight looks lost when the chance to win is less than this. They fall back then, if getting out is likely to save more of them than fighting on"],
  ["loyal", 0, 1, 1, 1, "tt", "... and that much lower still by the share of those alive whom nobody could fetch, times this: with half of them to be left lying, half of it"],
  ["turnsBack", 0, 1, .6, .6, "tt", "having begun to fall back, they turn and fight after all when the chance to win is more than this and nobody has left yet"],
  ["stands", 0, 1, .25, .25, "tt", "falling back, one whose chance to get out is less than this stands and covers those who are still leaving"],
  ["patience", 1, 10, 3, 3, "tt", "after so many rounds in which no hero struck at a foe they go in, all together; the healer patches up the hurt from one round before that"],
  ["raises", 0, 1, .35, .2, "tt", "falling back, the healer first gets a fallen friend up when the chance that he is still standing as his turn comes is more than this"],
  ["ownRisk", 0, 2, .5, .5, "tt", "... and what she makes of her own chance to be dropped where she would do it from, against that friend's chance"],
  ["dares", 0, 1, .5, .7, "tt", "falling back, a hero goes to pick a fallen friend up when the chance to be dropped beside him is less than this"],
  ["sparesSpells", 1, 5, 1, 1.6, "ot", "a slot or a font's Heal must be worth so many times as much in a fight that is going well (the foes will be down in half the time the party would be, or less). An owned 1 for the ordinary: it doesn't ask"],
  /* staying up */
  ["stake", 0, 6, 1, 2.5, "tt", "blows it is worth to a hero not to be dropped before its next turn: weighs on every place to stand, on the shield and on stepping back"],
  ["care", 0, 2, .4, 1, "tt", "under a third of its HP: a point of damage it may take in a place, against one it deals"],
  ["mend", 0, 6, 4, 6, "tt", "blows it is worth to a friend not to be down when its turn comes: what a Heal is weighed by"],
  ["last", 0, 8, 5, 5, "tt", "blows it is worth to heal one who is a failed check from death, whether he will stand or not"],
  ["reaction", 0, 2, .7, 1, "tt", "blows it costs to leave a square in reach of a Reactive Strike it has seen; more by as much as that blow might drop it"],
  ["throwTo", 10, 60, 30, 40, "tt", "the rogue throws a dagger so many feet when there is nothing better to do"],
  /* the named mistakes: 1 it makes them, 0 it doesn't */
  ["splits", 0, 1, 1, 0, "oo", "MISTAKE. Someone hurt it for a quarter of its HP or more since its last turn: it goes for that one, whatever the plan says"],
  ["healsLate", 0, 1, 1, 0, "oo", "MISTAKE. A friend has fallen under half his HP since the healer's last turn: it finishes what it was at and heals him next turn (one who is down is healed at once)"],
  ["forgetsShield", 0, 1, 1, 0, "oo", "MISTAKE. It has just landed a critical hit, or a foe in its reach looks nearly down: it swings once more and leaves the shield down"],
  ["tooClose", 0, 1, .3, 1, "oo", "MISTAKE. Until something has hurt it in this fight, the caster minds the danger of a place only so much (1: as it should)"],
  ["chases", 0, 1, 1, 0, "oo", "MISTAKE. A foe looks nearly down: it goes after that one and forgets the danger of the place"]
];
/** Every number as an object: { name, min, max, skill, value, flag, means }. */
export function heroNumbers() { return HERO_ROWS.flatMap(([name, min, max, a, b, flags, means]) => [a, b].map((value, k) => ({ name, min, max, skill: SKILLS[k], value, flag: flags[k] === "o" ? "owned" : "tunable", means }))); }
/** { ordinary: { ... }, sharp: { ... } }, with what a table file changes; an Error in plain words for an unknown name, an owned number or one out of its range. */
export function heroTable(over = null) {
  const out = { ordinary: {}, sharp: {} }, all = heroNumbers(); for (const n of all) out[n.skill][n.name] = n.value;
  for (const [skill, w] of Object.entries(over?.heroes ?? {})) { if (!SKILLS.includes(skill)) throw new Error(`The heroes' table: there is no skill "${skill}" (${SKILLS.join(", ")}).`);
    for (const [name, v] of Object.entries(w)) { const n = all.find(x => x.skill === skill && x.name === name); if (!n) throw new Error(`The heroes' table: no number "${name}".`); if (v === n.value) continue; if (n.flag === "owned") throw new Error(`The heroes' table: ${name} of ${skill} is owned: nothing may change it.`); if (typeof v !== "number" || !(v >= n.min && v <= n.max)) throw new Error(`The heroes' table: ${name} takes ${n.min} to ${n.max}.`); out[skill][name] = v; } }
  return out;
}
/** A table file, read and checked. */
export function readHeroTable(file) { let t; try { t = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { throw new Error(`Can't read the heroes' table ${file}: ${e.message}`); } heroTable(t); return t; }
