/* Scripts (scripts.mjs says how one is written) for two table checks: a condition's whole life from each of its sources (T-4: a monster run by the module, one the GM
   plays by hand, a player), and the round trip of hiding (T-6). The ends are the rules', written before a run: Frightened goes down by 1 at the end of its
   bearer's turn; a grip lasts to the end of the gripper's next turn (Player Core pg. 235); prone lasts until it stands; a raised shield is lowered at
   the start of its bearer's next turn; persistent damage is taken at the end of the bearer's turn, then a DC 15 flat check. Pure data. */
const G = "$guard", strike = (item, target = G) => ({ do: "strike", item, target }), power = (item, more = { target: G }) => ({ do: "ability", item, ...more }), ok = "success", me = { on: "me" }, guard = { on: "guard" };
const life = (id, creature, turns, more = {}) => ({ id: `life:${id}`, creature, check: "T-4", text: "", at: { me: [6, 6], guard: [6, 8] }, pre: { hp: { guard: 200 } }, ...more, turns }), by = (id, creature, turns, more = {}) => life(id, creature, turns, { ...more, pre: { run: false, hp: { guard: 200, me: 200 }, ...more.pre } });
const hide = (id, turns, more = {}) => ({ id: `hide:${id}`, creature: "Goblin Warrior", check: "T-6", text: "", board: "cover", ...more, turns }), hid = { who: "me", steps: [{ do: "hide" }], want: [ok] };

export const LIVES = [
  /* prone */
  life("prone:runner", "Dire Wolf", [{ who: "me", steps: [strike("jaws"), power("knockdown")], want: [ok, ok], after: [[], [{ ...guard, has: "prone" }]] }, { who: "guard", start: [{ ...guard, has: "prone" }], over: [{ ...guard, has: "prone" }] }, { who: "me", start: [{ ...guard, has: "prone" }] }]),
  by("prone:hand", "Dire Wolf", [{ who: "me", do: [{ hand: "trip", at: "guard", degree: ok, after: [{ ...guard, has: "prone" }] }], over: [{ ...guard, has: "prone" }] }, { who: "guard", start: [{ ...guard, has: "prone" }] }]),
  life("prone:player", "Dire Wolf", [{ who: "guard", do: [{ power: "trip", at: "me", degree: ok, after: [{ ...me, has: "prone" }] }] }, { who: "me", start: [{ ...me, has: "prone" }], steps: [{ do: "stand" }], after: [[{ ...me, hasnt: "prone" }]] }]),
  /* grabbed */
  life("grabbed:runner", "Dire Wolf", [{ who: "me", steps: [strike("jaws"), power("grab")], want: [ok, ok], after: [[], [{ ...guard, has: "grabbed" }]] }, { who: "guard", start: [{ ...guard, has: "grabbed" }] }, { who: "me", start: [{ ...guard, has: "grabbed" }], over: [{ ...guard, hasnt: "grabbed" }] }]),
  by("grabbed:hand", "Dire Wolf", [{ who: "me", do: [{ hand: "grapple", at: "guard", degree: ok, after: [{ ...guard, has: "grabbed" }] }] }, { who: "guard", start: [{ ...guard, has: "grabbed" }] }, { who: "me", start: [{ ...guard, has: "grabbed" }], over: [{ ...guard, hasnt: "grabbed" }] }]),
  life("grabbed:player", "Dire Wolf", [{ who: "guard", do: [{ power: "grapple", at: "me", degree: ok, after: [{ ...me, has: "grabbed" }] }] }, { who: "me", start: [{ ...me, has: "grabbed" }], steps: [{ do: "stride", to: [9, 5] }], refuse: true, why: "grab|held|hold|immobil" }, { who: "guard", start: [{ ...me, has: "grabbed" }], over: [{ ...me, hasnt: "grabbed" }] }]),
  /* frightened */
  life("frightened:runner", "Boggard Warrior", [{ who: "me", steps: [power("Terrifying Croak")], saves: { guard: { type: "will", dc: 18, degree: "criticalFailure" } }, after: [[{ ...guard, has: ["frightened", 1] }]] }, { who: "guard", start: [{ ...guard, has: ["frightened", 1] }], over: [{ ...guard, hasnt: "frightened" }] }], { at: { me: [4, 8], guard: [5, 8] } }),
  by("frightened:hand", "Boggard Warrior", [{ who: "me", do: [{ hand: "demoralize", at: "guard", degree: "criticalSuccess", after: [{ ...guard, has: ["frightened", 2] }] }] }, { who: "guard", start: [{ ...guard, has: ["frightened", 2] }], over: [{ ...guard, has: ["frightened", 1] }] }, { who: "me" }, { who: "guard", over: [{ ...guard, hasnt: "frightened" }] }]),
  life("frightened:player", "Dire Wolf", [{ who: "champion", do: [{ power: "demoralize", at: "me", degree: ok, after: [{ ...me, has: ["frightened", 1] }] }] }, { who: "me", start: [{ ...me, has: ["frightened", 1] }], over: [{ ...me, hasnt: "frightened" }] }], { at: { me: [6, 6], guard: [6, 12], champion: [6, 8] } }),
  /* persistent damage */
  life("persistent:runner", "Fire Scamp", [{ who: "me", steps: [power("Flame Breath")], saves: { guard: { type: "reflex", dc: 17, degree: "failure" } }, after: [[{ ...guard, has: "persistent-damage" }]] }, { who: "guard", endFlat: 14, over: [{ ...guard, has: "persistent-damage" }, { ...guard, lost: [1, 4] }, { card: { type: "flat-check" }, times: 1 }] }, { who: "me", do: [] }, { who: "guard", endFlat: 15, over: [{ ...guard, hasnt: "persistent-damage" }, { ...guard, lost: [1, 4] }] }], { at: { me: [4, 8], guard: [5, 8] } }),
  /* a raised shield */
  life("shield:runner", "Hobgoblin Soldier", [{ who: "me", steps: [power("raise-a-shield", {})], after: [[{ ...me, raised: true }]] }, { who: "guard", start: [{ ...me, raised: true }] }, { who: "me", start: [{ ...me, raised: false }] }]),
  by("shield:hand", "Hobgoblin Soldier", [{ who: "me", do: [{ hand: "raise-a-shield", after: [{ ...me, raised: true }] }] }, { who: "guard", start: [{ ...me, raised: true }] }, { who: "me", start: [{ ...me, raised: false }] }]),
  life("shield:player", "Dire Wolf", [{ who: "champion", do: [{ power: "raise-a-shield", after: [{ on: "champion", raised: true }] }] }, { who: "me", start: [{ on: "champion", raised: true }] }, { who: "champion", start: [{ on: "champion", raised: false }] }]),

  /* hiding, a leg each: every leg makes its own start, so a stop in one doesn't stop the next */
  hide("1-out-of-sight", [{ ...hid, after: [[{ sees: ["sneak", "me", "hidden"] }, { shown: "me", is: false }, { said: "out of sight", times: 1 }]] }]),
  hide("2-shot-at", [{ ...hid, after: [[{ sees: ["sneak", "me", "hidden"] }]] }, { who: "sneak", do: [{ strike: "shortbow", margin: 0, loose: true, after: [{ card: { type: "flat-check", by: "sneak" }, times: 1 }] }] }]),
  hide("3-sought", [{ ...hid, after: [[{ sees: ["sneak", "me", "hidden"] }]] }, { who: "sneak", do: [{ power: "seek", at: "me", degree: ok }, { press: "Apply Changes", as: "gm", gone: true, after: [{ sees: ["sneak", "me", "observed"] }] }] }]),
  hide("4-strikes-from-hiding", [{ who: "me", steps: [{ do: "release", item: "dogslicer" }, { do: "draw", item: "shortbow" }, { do: "hide" }, strike("shortbow", "$sneak")], want: [null, null, ok, ok], after: [[], [], [{ sees: ["sneak", "me", "hidden"] }], [{ card: { type: "attack-roll", by: "me", target: "sneak" }, times: 1 }, { sees: ["sneak", "me", "observed"] }]] }]),
  hide("5-into-the-open", [{ ...hid, after: [[{ sees: ["sneak", "me", "hidden"] }]] }, { who: "sneak", do: [] }, { who: "me", steps: [{ do: "stride", to: [20, 3] }], after: [[{ sees: ["sneak", "me", "observed"] }]] }]),
  /* ---------- a failed Tumble Through is a move action that leaves no square: it triggers as it ends (0.78.1) ---------- */
  ...[["failure", 1], ["success", 0]].map(([degree, times]) => (
    { id: `own:reactive-strike-at-a-tumble-${degree}`, creature: "Hobgoblin Soldier", check: "K-22", from: "0.78.1", text: "Reactive Strike: a creature within your reach uses a move action or leaves a square during one", turns: [
      { who: "guard", do: [{ power: "tumble-through", at: "me", degree, after: [{ offer: "me", times }] }] }] }))
];
