/* The arms: one way of thinking each. And the judge. */
const ASK = 'A monster needs you. Below is the event, with its packet. Answer with the JSON alone: for a "choice" event the choice, for a "look" event the look, otherwise the plan.';
const event = (p, id, extra = {}) => `${ASK}\n\n${JSON.stringify({ kind: "turn", requestId: id, packet: p, ...extra })}`;
const S = "claude-sonnet-5-6", O = "claude-opus-5-6", F = "claude-fable-5-2";
export const ARMS = {
  /* today's: the bridge sends no effort, so the model's own default (medium) */
  sonnet: { model: S, text: event }, opus: { model: O, text: event },
  sonnetLow: { model: S, effort: "low", text: event }, sonnetHigh: { model: S, effort: "high", text: event }, opusHigh: { model: O, effort: "high", text: event }, opusLow: { model: O, effort: "low", text: event }, fable: { model: F, effort: "medium", text: event }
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
