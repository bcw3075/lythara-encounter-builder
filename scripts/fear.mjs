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
/** Who was shouted at this round to frighten them (0.87.9: one goblin after another frightened a hero who was frightened already): { token id: ["M2: Demoralize"] }.
    It says that a cry was aimed at them, never how it went. requests: the turns flag's; frightens(request, step): does that step set out to frighten; label(id): who shouted, or null for one this creature knows nothing of. */
export function criesIn(requests, round, { frightens = () => false, label = () => null } = {}) {
  const out = {};
  for (const r of Object.values(requests ?? {})) { if (r?.round !== round || !Array.isArray(r.steps)) continue;
    const by = label(r.tokenId); if (!by) continue;
    r.steps.forEach((s, k) => { const rec = r.log?.[k]; if (!rec || rec.dropped || (rec.flat && !rec.flat.ok) || (s.mode === "check" && !rec.check) || !Object.keys(rec).some(x => !["flat", "flatStarted"].includes(x)) || !frightens(r, s)) return;
      const who = `${by}: ${s.itemName ?? "a cry"}`, at = rec.rows ?? [s.targets ?? s.target ?? []].flat().map(l => r.labels?.[l]);
      for (const id of at) if (id && !(out[id] ??= []).includes(who)) out[id].push(who); }); }
  return out;
}
