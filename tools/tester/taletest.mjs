/* Node tests of the telling of a fight: a made-up record of two turns, and what a reader must find in it. */
import { changesOf, lookOf, pairs, taleOf, tell } from "./tale.mjs";

export function taleTests(check) {
  const tok = (id, name, side, sq, hp, conds = [], dead = false) => ({ id, name, side, sq, hp, max: 10, dead, conds: conds.map(([slug, value]) => ({ slug, value })) });
  const at = (t, ...l) => ({ t, tokens: Object.fromEntries(l.map(x => [x.id, x])) });
  const g1 = tok("g1", "Goblin", "monster", [0, 0], 6), g2 = tok("g2", "Goblin", "monster", [3, 0], 6), h = tok("h", "Hero", "party", [2, 2], 10), hurt = tok("h", "Hero", "party", [2, 2], 0, [["dying", 1]]), near = tok("g1", "Goblin", "monster", [1, 1], 6);
  const rec = { id: "bout/x/1/api", seed: 1, end: "4 rounds", versions: { core: "14", natures: "on" }, msgs: { a: { t: 25, type: "attack-roll", outcome: "success", token: "g1" }, b: { t: 45, type: "attack-roll", outcome: "failure", token: "h", target: "g2", itemName: "Sword" } }, turns: [
    { n: 1, round: 1, who: "g1", side: "monster", name: "Goblin", powers: [], start: at(10, g1, g2, h), end: at(30, near, g2, hurt), thinks: [{ plan: { reason: "E1 is alone, so M1 waits", steps: [{ do: "stride", why: "get to E1" }, { do: "strike", why: "hit E1" }] } }],
      subs: [{ labels: { E1: "h", M1: "g2" }, steps: [{ i: 0, step: { do: "stride" }, before: at(10, g1, g2, h), after: at(20, near, g2, h) }, { i: 1, step: { do: "strike", itemName: "Dogslicer", target: "E1" }, before: at(20, near, g2, h), after: at(30, near, g2, hurt) }] }] },
    { n: 2, round: 1, who: "h", side: "party", name: "Hero", powers: [{ id: "raise-a-shield", targets: [] }], subs: [], start: at(40, near, g2, h), end: at(50, near, g2, h) }] };
  const T = taleOf(rec), text = tell(T);
  check("tale: two of one name are told apart, labels become names", T.turns[0].who === "Goblin 1" && T.turns[0].reason[0] === "Hero is alone, so Goblin 2 waits" && T.turns[0].did[1].words === "strike Dogslicer at Hero", T.turns[0]);
  check("tale: each step with its why and what came of it", T.turns[0].did[0].words === "stride (5 ft)" && T.turns[0].did[0].why === "get to Hero" && T.turns[0].did[0].came.length === 0 && T.turns[0].did[1].came.join() === "hit,Hero loses 10 (0 of 10),Hero goes down,Hero is dying 1", T.turns[0].did);
  check("tale: who it saw, how hurt and how far (diagonals count 5, 10)", T.turns[0].foes.join() === "Hero 10 of 10, 15 ft away" && T.turns[0].friends.join() === "Goblin 2 6 of 10, 15 ft away", [T.turns[0].foes, T.turns[0].friends]);
  check("tale: a hero's blows and powers", T.turns[1].did.map(d => d.words).join() === "raise a shield,strikes with Sword at Goblin 2" && T.turns[1].did[1].came[0] === "miss", T.turns[1].did);
  check("tale: the text says how it ended and with what", /Ended: 4 rounds/.test(text) && /natures on/.test(text) && /Thinks: "Hero is alone/.test(text));
  check("tale: the dead are said, a condition gone too", lookOf(tok("x", "X", "party", [0, 0], 0, [["dying", 4]], true)) === "X dead" && changesOf(at(1, hurt), at(2, h), {}).join() === "Hero regains 10 (10 of 10),Hero is no longer dying", changesOf(at(1, hurt), at(2, h), {}));
  const skill = claim => taleOf({ ...rec, turns: [{ ...rec.turns[0], subs: [{ labels: { E1: "h" }, steps: [{ i: 0, step: { do: "ability", itemName: "X", mode: "check" }, claim, before: at(40, near), after: at(41, near) }] }] }] }).turns[0].did[0].came.join();
  check("tale: a taunt's result, and each one's of a song", skill({ check: { degree: 1 } }) === "failure" && skill({ rolled: { results: [{ label: "E1", degree: 0 }] } }) === "Hero: critical failure" && skill(null) === "", [skill({ check: { degree: 1 } }), skill(null)]);
  const short = taleOf({ ...rec, turns: rec.turns.slice(1) }), p = pairs(T, short); check("tale: side by side, one that never came to its turn is left empty", p.length === 1 && p[0].who === "Goblin 1" && p[0].nth === 1 && p[0].b === null, p);
}
