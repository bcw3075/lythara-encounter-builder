/* Node tests of what befalls a hero at 0 in a mortal fight. Expected results are from the rules (Player Core: Knocked Out and Dying, Recovery Checks, Wounded). */
import { judgePower, judgeRecovery, risen } from "./ledger.mjs";
import { wayOf } from "./bouts.mjs";

export function fallTests(check) {
  const t = (hp, conds = {}, more = {}) => ({ hp, temp: 0, max: 20, dead: false, effects: [], iwr: { immunities: [], resistances: [], weaknesses: [] }, conds: Object.entries(conds).map(([slug, value]) => ({ slug, value })), ...more });
  const down = { dying: 1, unconscious: null }, sigs = l => l.map(f => f.sig).join("; ");
  check("up again: dying and unconscious gone, wounded 1", !risen(t(0, down), t(9, { wounded: 1 })).length);
  check("up again: a second time wounded 2", !risen(t(0, { ...down, wounded: 1 }), t(9, { wounded: 2 })).length && /wounded/.test(sigs(risen(t(0, { ...down, wounded: 1 }), t(9, { wounded: 1 })))));
  check("up again: stable before, so no more wounded", !risen(t(0, { unconscious: null, wounded: 1 }), t(9, { wounded: 1 })).length);
  check("up again: still dying, still unconscious, no wounded are all said", risen(t(0, down), t(9, down)).length === 3);
  check("up again: nothing to say of one who was never down", !risen(t(5), t(9)).length);
  const R = (before, after, total, more = {}) => judgeRecovery({ who: "p", asked: true, pressed: true, before, after, events: [{ k: "msg", id: "a" }], ...more }, { a: { token: "p", dc: null, rolls: [{ total, dice: [{ faces: 20, results: [total] }] }] } });
  check("recovery: 11 at dying 1 ends it, wounded 1, unconscious still", !R(t(0, down), t(0, { unconscious: null, wounded: 1 }), 11).length);
  check("recovery: 10 at dying 1 is dying 2", !R(t(0, down), t(0, { dying: 2, unconscious: null }), 10).length && /by its degree/.test(sigs(R(t(0, down), t(0, down), 10))));
  check("recovery: a 1 is two more", !R(t(0, down), t(0, { dying: 3, unconscious: null }), 1).length);
  check("recovery: a 20 at dying 3 is dying 1", !R(t(0, { dying: 3, unconscious: null }), t(0, { dying: 1, unconscious: null }), 20).length);
  check("recovery: dying 4 is dead, doomed 1 brings it to 3", /isn't dead/.test(sigs(R(t(0, { dying: 3, unconscious: null }), t(0, { dying: 4, unconscious: null }), 5))) && !R(t(0, { dying: 2, doomed: 1, unconscious: null }), t(0, {}, { dead: true }), 5).length);
  check("recovery: one who dies too early is said", /isn't at its limit/.test(sigs(R(t(0, down), t(0, { dying: 2, unconscious: null }, { dead: true }), 5))));
  check("recovery: never asked is a fault, no button only the stand-in's", judgeRecovery({ who: "p", asked: false }, {})[0].sev === "fault" && judgeRecovery({ who: "p", asked: true, pressed: false }, {})[0].check === "RIG");
  check("recovery: Toughness makes the check one easier", !R(t(0, down), t(0, { unconscious: null, wounded: 1 }), 10, { base: 9 }).length);
  const heal = { id: "lay-on-hands", heals: { way: 0 } }, wave = { id: "heal-wave", wave: true, roll: "save", damage: true }, H = (b, a, total, more = {}) => ({ who: "h", targets: ["p"], before: { tokens: { p: b } }, after: { tokens: { p: a } }, events: [{ k: "msg", id: "d" }], ...more }), D = total => ({ d: { type: "damage-roll", token: "h", rolls: [{ total }] } });
  check("a heal gives what was rolled, to the maximum", !judgePower(H(t(5), t(11)), heal, D(6)).length && !judgePower(H(t(17), t(20)), heal, D(6)).length && judgePower(H(t(5), t(17)), heal, D(6))[0]?.sev === "fault");
  check("a heal of one at 0 looks at dying too", judgePower(H(t(0, down), t(6, { dying: 1 })), heal, D(6)).some(f => f.check === "C-13b"));
  check("a wave with no undead near is judged by its healing alone", !judgePower(H(t(5), t(9), 4, { targets: [], mended: ["p"], gave: 4 }), wave, D(4)).length && judgePower(H(t(5), t(13), 4, { targets: [], mended: ["p"], gave: 4 }), wave, D(4))[0]?.sev === "fault");
  check("a mortal fight says so in its name", wayOf({ real: true, auto: true, natural: true, mortal: true }) === "/real/auto/natural/mortal");
}
