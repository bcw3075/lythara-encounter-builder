/* The tests of the owner's rule for critical hits (2026-12-31; rules.mjs: HOUSE, rollStrike): a critical Strike rolls twice the dice and doubles what is added; deadly's and fatal's extra dice come once;
   a spell's attack still doubles its total, as in Foundry with "critRule: doubledice". Run: node tools/sim/crits.test.mjs. Every number was worked out by hand first; the working stands beside it. */
delete process.env.SIM_CRIT;
const { Dice, HOUSE, rollStrike } = await import("./rules.mjs"), engine = await import("./engine.mjs"), { heroCard } = await import("./cards.mjs"), { CELLS } = await import("./maps.mjs");
const { st, put, DO, playFight } = engine; let good = 0, bad = 0; const is = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) good++; else { bad++; console.log(`FAIL ${name}\n     got  ${a}\n     want ${b}`); } };
const s = (parts, more = {}) => ({ parts: parts.map(([n, d, flat], k) => ({ n, d, flat, mask: 1 << k })), fatal: 0, deadlyN: 0, deadlyD: 0, ...more });
const roll = (strike, faces, { crit = true, sneak = [0, 0], less = 0 } = {}) => { const amt = [], asked = []; let k = 0; const n = rollStrike({ die: d => { asked.push(d); return faces[k++]; } }, strike, crit, ...sneak, 0, 0, amt, [], less); return [amt.slice(0, n), asked]; };
is("it is the rule unless told otherwise", HOUSE.dice, true);
is("1d8+4 becomes 2d8+8: 3 + 7 + 8", roll(s([[1, 8, 4]]), [3, 7]), [[18], [8, 8]]);
is("a hit that isn't critical stays 1d8+4", roll(s([[1, 8, 4]]), [3], { crit: false }), [[7], [8]]);
is("fatal d10 on 1d6+4 becomes 3d10+8: 3 + 7 + 8 + 9", roll(s([[1, 6, 4]], { fatal: 10 }), [3, 7, 9]), [[27], [10, 10, 10]]);
is("deadly d10 on 1d6 becomes 2d6 + 1d10: 3 + 5 + 9", roll(s([[1, 6, 0]], { deadlyN: 1, deadlyD: 10 }), [3, 5, 9]), [[17], [6, 6, 10]]);
is("Sneak Attack's die is rolled twice too: 5 + 3 + 8 + 2 + 6", roll(s([[1, 8, 4]]), [5, 3, 2, 6], { sneak: [1, 6] }), [[24], [8, 8, 6, 6]]);
is("two kinds of damage are doubled apart: 5 + 3 + 8, and 2 + 6", roll(s([[1, 8, 4], [1, 6, 0]]), [5, 3, 2, 6]), [[16, 8], [8, 8, 6, 6]]);
is("enfeebled 2 comes off twice: 3 + 7 + 8 - 4", roll(s([[1, 8, 4]]), [3, 7], { less: 2 }), [[14], [8, 8]]);
is("a poor blow still does the 2 of a critical hit: 1 + 1 - 8", roll(s([[1, 4, -4]]), [1, 1]), [[2], [4, 4]]);
is("a spell's attack rolls once and doubles the total: (3 + 4) x 2", roll(s([[1, 8, 4]], { spell: true }), [3, 7]), [[14], [8]]);
{ const spread = on => { HOUSE.dice = on; const dice = new Dice(7), amt = []; let sum = 0, sq = 0; const N = 100000; for (let k = 0; k < N; k++) { rollStrike(dice, s([[1, 8, 4]]), true, 0, 0, 0, 0, amt, []); sum += amt[0]; sq += amt[0] ** 2; } HOUSE.dice = true; return [Math.round(sum / N), Math.sqrt(sq / N - (sum / N) ** 2)]; }, a = spread(true), b = spread(false);
  is("the average stays 17 (2 x 4.5 + 8), the extremes grow fewer: about 3.2 either way for 4.6", [a[0], b[0], a[1] < 3.4, b[1] > 4.4], [17, 17, true, true]); }
/* in a fight: a hero's sword and the same sword in the other side's hand, 1d8+4 at 90 HP; the d20 shows 20 and then the damage faces 3 and 7: 18 off */
const armed = (more = {}) => heroCard({ role: "front-liner", name: "A", level: 3, ac: 18, hp: 90, saves: { fortitude: 5, reflex: 5, will: 5 }, speed: 25, perception: 0, traits: [], sneak: null, strikes: [{ name: "Sword", bonus: 12, damage: "1d8+4", type: "slashing", traits: [] }], ...more });
const fight = (who, change = c => c) => { let done = false; const cards = [armed(), { ...armed(), role: null }].map(c => ({ ...c })); change(cards); playFight({ seed: 1, cards, at: [[5, 5], [6, 5]], index: [-1, -1], xp: 0, shape: "test", scenario: "test", map: { kind: "test", cells: new Uint8Array(CELLS), solid: true } }, { rounds: 1, rec: null, faces: Array(60).fill(20), damageFaces: [3, 7, 2, 4, 1, 1], think: i => { st.pn = 0; if (i === who && !done) { done = true; put(DO.STRIKE, 0, 1 - who); } } }); return [90 - st.hp[1 - who], st.pers[1 - who].map(p => [p.n, p.d, p.times])]; };
is("a hero's critical hit", fight(0), [18, []]); is("a monster's", fight(1), [18, []]);
is("fire that goes on burning has twice the dice", fight(0, c => { c[0].strikes = c[0].strikes.map(q => ({ ...q, pers: [{ n: 1, d: 4, flat: 0, mask: 1 << 20, type: "fire", pers: true }] })); })[1], [[2, 4, 1]]);
is("whom critical hits don't hurt more takes a plain hit: 3 + 4", fight(0, c => { c[1].iwr = { ...c[1].iwr, immCrit: true }; })[0], 7);
console.log(`${good} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
