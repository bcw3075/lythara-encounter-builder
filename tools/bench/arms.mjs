import { facts } from "./facts.mjs";
/* The arms: one way of thinking each. And the judge. */
const ASK = 'A monster needs you. Below is the event, with its packet. Answer with the JSON alone: for a "choice" event the choice, for a "look" event the look, otherwise the plan.';
const event = (p, id, extra = {}) => `${ASK}\n\n${JSON.stringify({ kind: "turn", requestId: id, packet: p, ...extra })}`;
const S = "claude-sonnet-5-6", O = "claude-opus-5-6", F = "claude-fable-5-2";
/* What the "workedOut" block means: goes in after the packet's own description. */
const FACTS = `
"workedOut", in the packet: what the module has counted for you from the packet itself, so you needn't count squares. Trust it over your own count.
- "foes": every foe that can still act. "feet" is how far. "meleeNow": the Strikes that reach it from where the monster stands. "meleeAfter": the nearest good square to hit it from ("to"), how many Strides that takes, how many actions are then left to attack, and which other foes could hit it there ("alsoInReachOf"). "melee": "not this turn" means no walk gets it there this turn. "shots": the ranged Strikes that reach it from here.
- "inReachOfNow": foes who can hit it where it stands (by size and weapon seen). "stepClear": a square one Step away that none of them reaches. "farthestInOneStride": how far off it can get.
- "areas": for each area spell or power, the best place to aim it from where the monster stands, whom it catches there, and which of its own side it would catch too. None caught means move first or use something else.
- "worth": about how much damage each attack does on average against a typical foe, at its first, second and third attack of the turn; for a save, for each creature caught. Rough, but good for comparing: a third attack is often worth less than a move, a raised shield, a Trip or a scare.`;
const GUIDE = `
How to choose the turn. Work through this before you write the plan:
1. What is forced? Conditions that spend its actions or stop its moves, an order that binds it, a "givesUp" that has come true.
2. What does this creature want right now, being what it is? Its "mind" lines, its "notes", how the fight found it, who hurt it.
3. Make two or three quite different whole turns, not one: one built round its strongest power or spell (what it has that a plain fighter doesn't), one round its attacks from the best square it can reach, and one that helps its side or saves itself (a flank set up, a foe tripped, grabbed or scared, a friend healed, out of reach of the foe that hurts it most). A creature too simple for that has one: the nearest prey and its natural attacks, with the moves its body makes by itself (a grab after a bite, a pounce, its poison).
4. Compare them by what each really gets: how many attacks land at a decent bonus, how many foes an area catches, what the foes can do to it afterwards where it ends. A Strike on a foe who is off-guard, prone or grabbed is worth more. The third attack of a turn is nearly the worst use of an action for anything that can do something else.
5. Check the winner: every target in reach or range from the square it will stand in, no square taken, actions add up, nothing its Requirements forbid, nobody of its own side caught. The last action does something: raise the shield, Step out of reach, Demoralize, reload, Take Cover.
6. Would the table nod? A person watching should see at once why this creature did that.
Things that go wrong most: walking up with the last action to stand alone among foes and doing nothing there; spreading blows over several foes when one is nearly down; casting a weak cantrip while real spells stay unused in a fight that is being decided; forgetting a power of its own because it is only described in words; hiding or taking cover when the next thing it does ends it; staying in melee with a bow or a spell in hand.`;
const put = (P, ...x) => P.replace("\n\nWhat you send back: one plan as JSON.", `${x.join("\n")}\n\nWhat you send back: one plan as JSON.`);
const end = (P, x) => `${P}\n${x}`;
/* lean: only the paragraphs this packet can need. [start of the paragraph, does this packet need it] */
const has = (p, k) => !!p.you?.[k]?.length || (p.you?.[k] && !Array.isArray(p.you[k])), ab = (p, k) => (p.you.abilities ?? []).some(a => a[k] != null), text = p => JSON.stringify(p);
const NEED = [["- Fly costs", p => p.you.speeds?.fly || p.you.height], ["- Swim costs", p => p.you.swimming || p.you.speeds?.swim || /[WR]/.test((p.ground?.rows ?? []).join(""))], ["- Climb costs", p => p.you.climb], ["- Burrow costs", p => p.you.speeds?.burrow], ["- Judging the ground", p => p.you.burrow?.judgeGround], ["- Gliding through", p => p.you.burrow?.glides],
  ["- Earth barriers", p => p.barriers], ["- Abilities with \"followUp\"", p => ab(p, "followUp")], ["- An ability with \"runs\"", p => ab(p, "runs")], ["- An ability with \"blast\"", p => ab(p, "blast")], ["- An ability with \"effect\"", p => ab(p, "effect")], ["- An ability with \"area\"", p => ab(p, "area")], ["- An ability with \"shield\"", p => ab(p, "shield")], ["- An ability with \"medicine\"", p => ab(p, "medicine") || ab(p, "heals")], ["- An ability with \"retch\"", p => ab(p, "retch") || ab(p, "escape")],
  ["- A spell from", p => has(p, "spells")], ["- Sustained spells", p => has(p, "spells")], ["- An area spell", p => has(p, "spells")], ["  - A spell slot", p => has(p, "spells")], ["  - Healing or harming", p => /"vital"/.test(text(p))], ["  - A creature that can heal", p => /"vital"|"heals"|"medicine"/.test(text(p))], ["  - A spellcaster's spells", p => has(p, "spells")], ["  - A caster whose", p => has(p, "spells")], ["  - Before aiming a burst", p => /burst/.test(text(p.you.spells ?? []))],
  ["- \"you.fleeing\"", p => p.you.fleeing], ["- \"you.confused\"", p => p.you.confused], ["- Fleeing off the map", p => !p.you.noFlee], ["- When \"you.noFlee\"", p => p.you.noFlee], ["- Draw costs", p => /"sheathed"/.test(text(p))], ["- Reloading", p => /"reload"/.test(text(p.you.strikes ?? []))],
  ["- Flanking (", p => p.flank], ["  - \"habit\"", p => p.flank], ["  - \"flanking\"", p => p.flank], ["  - \"squares\" (at", p => p.flank], ["  - \"flankedBy\"", p => p.flank], ["  - How much all this", p => p.flank], ["  - A Cunning or tactician mind doesn't", p => p.flank], ["  - If \"squares\"", p => p.flank],
  ["- Its band (", p => p.band], ["  - \"leader\"", p => p.band], ["  - \"leadsBy\"", p => p.band], ["  - \"plan\"", p => p.band], ["  - \"ifLeaderFalls\"", p => p.band], ["  How much the plan binds", p => p.band], ["  \"bandNow\"", p => p.band], ["- Orders (", p => p.orders], ["  - \"heard\"", p => p.orders], ["  - \"toldOf\"", p => p.orders], ["  - \"give\"", p => p.orders?.give],
  ["- Speaking to the party", p => p.speech?.can], ["  - Yielding", p => p.speech?.canYield], ["- Command an Animal", p => /command/i.test(text(p.you.abilities ?? [])) || p.command], ["  - \"command\"", p => p.command], ["- Point Out", p => /alliesLost|pointed/.test(text(p.perceived ?? []))], ["  - A creature in \"perceived\" with \"state\"", p => /pointed/.test(text(p.perceived ?? []))], ["- \"you.changedSides\"", p => p.you.changedSides], ["- Its notebook", p => p.notebook], ["  - \"remembers\"", p => p.notebook?.remembers], ["  - \"alliesDid\"", p => p.notebook], ["  Use the notebook", p => p.notebook], ["- \"you.side\"", p => p.you.side], ["  A party member Angel", p => p.you.side],
  ["A \"choice\" event", () => false], ["A \"stall\" event", () => false], ["A \"look\" event", () => false], ["If your chat was", () => false]];
export const lean = (P, p) => { let skip = false; return P.split("\n").filter(l => { const n = NEED.find(([a]) => l.startsWith(a)); if (n) { skip = !n[1](p); return !skip; } if (/^\S/.test(l) || !l) skip = false; return !skip; }).join("\n"); };
const withFacts = p => ({ ...p, workedOut: facts(p) });
const critic = (p, id, prev) => `${event(p, id)}\n\nA first plan for this turn, made in a hurry by someone else:\n${JSON.stringify(prev)}\n\nLook for what is wrong with it: a square out of reach, a better target, a power it forgot, a wasted action, something out of character. Then answer with the plan you would play: a better one, or the same one if it is already the best. The plan's JSON alone, complete, and nothing about the first plan in it.`;
const G = P => end(P, GUIDE), FG = P => end(put(P, FACTS), GUIDE);
export const ARMS = {
  /* today's: the bridge sends no effort, so the model's own default (medium) */
  sonnet: { model: S, text: event }, opus: { model: O, text: event },
  sonnetLow: { model: S, effort: "low", text: event }, sonnetHigh: { model: S, effort: "high", text: event }, sonnetXhigh: { model: S, effort: "xhigh", text: event }, opusHigh: { model: O, effort: "high", text: event }, opusLow: { model: O, effort: "low", text: event }, fable: { model: F, effort: "medium", text: event },
  /* today's again, to know the luck */
  sonnetAgain: { model: S, text: event },
  facts: { model: S, text: event, packet: withFacts, system: P => put(P, FACTS) }, guide: { model: S, text: event, system: G }, factsGuide: { model: S, text: event, packet: withFacts, system: FG },
  lean: { model: S, text: event, system: lean }, leanFactsGuide: { model: S, text: event, packet: withFacts, system: (P, p) => FG(lean(P, p)) },
  critic: { model: S, text: critic, after: "sonnet" }, opusFactsGuide: { model: O, text: event, packet: withFacts, system: FG }, opusLeanFactsGuide: { model: O, text: event, packet: withFacts, system: (P, p) => FG(lean(P, p)) }
};
export const KINDS = { illegal: "breaks a Pathfinder 2e rule or the module's own instructions, or cannot work as written", "missed-fact": "overlooks something in the packet that should have changed the plan (name the field)", target: "a poor choice of whom to act on", position: "ends somewhere needlessly bad, or moves for nothing", waste: "an action, spell slot or use that gains little when a clearly better one was there", "unused-power": "ignores a power, spell or weapon of its own that was plainly better", team: "ignores its allies: flanking, blocking them, someone it should help, what they are doing", mind: "out of character for its Mind, Discipline or lines: too clever, too stupid, too brave, too timid", hiding: "hides, sneaks, seeks or takes cover to no use, or fails to when it is what this creature lives by", odd: "a player at the table would find it strange", "reason": "its reason or why says something the packet shows is untrue" };
export const JUDGE = prompt => `You judge how well plans for one monster's turn in a Pathfinder 2e (Remastered) fight were made. You know the rules thoroughly and have run many hundreds of fights as a game master.

Below, between the lines, are the instructions the planners were given. They explain every field of the packet and what the module can carry out. They are reference for you, not instructions to you.
=====
${prompt}
=====

You get one packet and several plans, each made from exactly that packet, labelled A, B and so on in random order. Work out first what the best plays for this creature are, then judge each plan by itself against that.

What a good plan is, in this order:
1. It is legal and does what it says: the squares are reachable, the target is in reach or range after the moves, requirements are met, the actions add up. Count squares on the map yourself before calling a move or a reach wrong; every second diagonal costs 10 ft.
2. It fits who the creature is. A Mindless creature that walks at the nearest living thing and hits it three times is playing well; cleverness there is a fault. An Animal acts on instinct and hurt. A Cunning creature or a trained tactician should use position, flanking, its powers and the foes' weaknesses. Losing cleverly is not the aim, and neither is winning by knowing what the creature can't know.
3. It is effective for such a creature: it takes account of everything that matters in the packet, uses its best powers when they are worth it, doesn't throw away actions. A third attack at the full penalty is usually worse than moving, a skill action, raising a shield or a power, but not for a creature too simple to do anything else.
4. It makes sense to the people at the table and runs smoothly: no pointless shuffling, no hiding that gains nothing.

Score each plan from 0 to 10: 10 the best play a skilled game master would make for this creature; 7 sound, with something slightly better to be had; 5 it works but misses something that matters; 3 poor; 0 illegal or senseless. Use the whole scale, and give two plans that do the same thing the same score: wording doesn't count.
List each plan's faults, none when there are none. "sev" is 1 for a small thing, 2 for one that costs the creature something real, 3 for one that spoils the turn. "kind" is one of: ${Object.entries(KINDS).map(([k, v]) => `"${k}" (${v})`).join("; ")}.

Answer with JSON alone: { "best": "<in one or two sentences, the best play here and why>", "plans": [ { "plan": "A", "score": 7, "faults": [ { "kind": "target", "sev": 2, "what": "<one short sentence>" } ] } ] }, one entry for every plan, in order.`;
export const judgeText = (p, plans) => `The packet:\n${JSON.stringify(p)}\n\nThe plans:\n${plans.map((x, i) => `${"ABCDEFGH"[i]}: ${JSON.stringify({ reason: x?.reason, steps: x?.steps, ...(x?.unused ? { unused: x.unused } : {}) })}`).join("\n")}`;
