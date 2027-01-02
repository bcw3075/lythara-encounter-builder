/* A hero Angel plays and the rest of the party (0.87.10): what the party means to do in this fight, as the GM wrote it, and, with no foe in sight,
   whom to keep up with. Rhea, 2027-01-01: "would it not make sense for the monster runner to move them down the stairs?" Pure: no Foundry here. */
import { wayTo } from "./hear.mjs";

/** How near is with them, in feet. */
export const CLOSE = 15;
/** How long the GM's line may be. */
export const GOAL_MAX = 200;
/** The packet's `party`, or null when there is nothing to say. o: { goal (the GM's words, names already labels), square, foeUp (it perceives a foe that is up),
    friends: [{ label, square, ft, otherFloor, fighting (blows or spells by or at them since its last turn), player (a person plays them), out (down or gone) }] }. */
export function partyView({ goal = "", square, foeUp = false, friends = [] } = {}) {
  const out = goal ? { goal } : {}, up = friends.filter(f => !f.out && f.label);
  if (!foeUp && up.length) {
    const lead = [...up].sort((a, b) => !!b.fighting - !!a.fighting || !!b.player - !!a.player || !!a.otherFloor - !!b.otherFloor || a.ft - b.ft)[0], behind = !!lead.otherFloor || lead.ft > CLOSE;
    out.with = { label: lead.label, ...(lead.otherFloor ? { otherFloor: true } : { square: lead.square, way: wayTo(square, lead.square), feet: lead.ft }), ...(lead.fighting ? { fighting: true } : {}), ...(behind ? { behind: true } : {}) };
  }
  return Object.keys(out).length ? out : null;
}
