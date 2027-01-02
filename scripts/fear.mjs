/* What has just shaken a creature (0.85.0): facts of this moment beside its nature, so one that is no hero can hang back for a turn when a friend is cut down
   beside it. Until then the thinker saw who was down, never that it had happened just now, in its sight. Pure: no Foundry here; fight.mjs `shakenFor` gathers
   what it saw. It gives facts only; whether they frighten a creature, and what it does then, is its own nature's business (prompt.mjs). */

/** Feet: a friend's fall right beside it; how far a friend counts as standing with it; how close foes are when it stands alone against them. */
export const FEAR = { beside: 10, with: 30, close: 15, several: 2, blows: 3 };
/** Can this creature be shaken at all? Not a mindless one, not one whose own words say it never gives up (they begin with "Never" and name no
    condition: not "Never while its chief stands"), and not one the rules already make flee: it has no choice left to weigh. */
export const bearsFear = ({ mindless = false, givesUp = "", fleeing = false } = {}) => !mindless && !fleeing && !(/^\s*never\b/i.test(givesUp ?? "") && !/\b(while|until|till|unless|if|when|as long as|so long as|except|before|without|but)\b/i.test(givesUp));
/** The packet's `shaken`, or null when nothing has shaken it since its last turn. Standing alone doesn't bring it by itself: a last survivor would be told so
    every turn, and hang back for ever (review 1).
    falls: who went down in its sight since then and is still down: { label (null: it has no name for it), ft, foe, one (by one blow, from full health), leader };
    blows: who dealt it a hard blow since then, in words; frightened: that condition's value; friends, foes: those it knows of, up and able: { label, ft };
    leader: its leader's label; shares: false for one that takes no account of its friends; came: it began the fight with others. */
export function shakenView({ falls = [], blows = [], frightened = 0, friends = [], foes = [], leader = null, shares = true, came = false } = {}) {
  const mine = shares ? friends : [], within = (list, ft) => list.filter(c => c.ft <= ft).length;
  const fell = shares ? falls.filter(x => !x.foe).map(x => ({ who: x.label ?? "an ally", ...(x.ft <= FEAR.beside ? { near: true } : {}), ...(x.one ? { oneBlow: true } : {}), ...(x.leader ? { leader: true } : {}) })) : [];
  const hard = [...new Set(blows)].slice(0, FEAR.blows), alone = shares && came && !within(mine, FEAR.with) && within(foes, FEAR.close) >= FEAR.several;
  if (!fell.length && !hard.length && !(frightened > 0)) return null;
  const down = falls.filter(x => x.foe && x.label).map(x => x.label), leads = leader && mine.some(c => c.label === leader) ? leader : null;
  return { ...(fell.length ? { fell } : {}), ...(hard.length ? { hardBlowsFrom: hard } : {}), ...(frightened > 0 ? { frightened } : {}), ...(alone ? { alone: true } : {}),
    standing: { ...(shares ? { allies: within(mine, FEAR.with) } : {}), foes: within(foes, FEAR.with) }, ...(leads || down.length ? { steadiedBy: { ...(leads ? { leader: leads } : {}), ...(down.length ? { foesDown: down } : {}) } } : {}) };
}
