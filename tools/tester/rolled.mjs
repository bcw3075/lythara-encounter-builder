/* Whether what was ROLLED is what the stat block says, apart from whether it was then taken off: a wrong roll that is applied faithfully passes every check that only
   holds the card against the hit points (found by an outside reader, 2026-12-26). Pure. A bonus or an extra die named on the card ("Pack Attack +1d6") is taken at
   its word: this sees wrong base dice, a wrong number of them, and a critical that wasn't doubled or was doubled twice, not a wrongly given extra. */

/** A damage formula as sums: { dice: { faces: number of dice }, flat }, with its multipliers worked in; null when it holds something else than dice, numbers, +, - and *. */
export function sums(formula) {
  const t = String(formula ?? "").replace(/\[[^\[\]]*\]/g, "").replace(/[{}]/g, "").match(/\d+d\d+|\d+|[-+*(),]|[a-z][a-z-]*|\S/gi) ?? []; let i = 0;
  const add = (a, b, k = 1) => { for (const [f, n] of Object.entries(b.dice)) a.dice[f] = (a.dice[f] ?? 0) + n * k; a.flat += b.flat * k; return a; }, words = () => { while (/^[a-z][a-z-]*$/i.test(t[i] ?? "")) i++; };
  const one = () => { const x = t[i++]; if (x === "(") { const v = all(); if (t[i++] !== ")") throw 0; return v; } const d = /^(\d+)d(\d+)$/i.exec(x ?? ""); if (d) return { dice: { [d[2]]: Number(d[1]) }, flat: 0 }; if (/^\d+$/.test(x ?? "")) return { dice: {}, flat: Number(x) }; throw 0; };
  const term = () => { let a = one(); while (t[i] === "*") { i++; const b = one(), plain = v => !Object.keys(v.dice).length; if (!plain(a) && !plain(b)) throw 0; const [k, v] = plain(a) ? [a.flat, b] : [b.flat, a]; a = add({ dice: {}, flat: 0 }, v, k); } words(); return a; };
  const all = () => { const out = add({ dice: {}, flat: 0 }, term()); while (["+", "-", ","].includes(t[i])) { const k = t[i++] === "-" ? -1 : 1; add(out, term(), k); } return out; };
  try { const v = all(); return i === t.length ? v : null; } catch { return null; }
}
/** The extras a damage card names after its base: "+1d6", "+1", "-2" (the base itself is written with a space after its sign). */
export const extrasOn = text => [...String(text ?? "").matchAll(/(?<=\s)([-+\u2212])(\d+)(?:d(\d+))?(?=\s|$)/g)].map(m => ({ n: (m[1] === "+" ? 1 : -1) * Number(m[2]), faces: m[3] ? Number(m[3]) : null }));
/** What is wrong with a Strike's damage roll, in words; "" when nothing is, null when it can't be told. base: the stat block's damage; fatal: that die's faces. */
export function wrongRoll(formula, base, text, fatal = null) {
  const got = sums(formula), own = sums(base); if (!got || !own) return null; const crit = /\bCritical Hit\b/.test(text), k = crit ? 2 : 1, more = extrasOn(text), dice = {};
  /* fatal: on a critical hit every die of the weapon becomes the bigger one, and one more is added (Player Core, Fatal), whether or not the card names it */
  for (const [f, n] of Object.entries(own.dice)) { const g = crit && fatal ? fatal : f; dice[g] = (dice[g] ?? 0) + n * k; } if (crit && fatal) more.push({ n: 0, faces: fatal, spare: 1 });
  for (const f of new Set([...Object.keys(got.dice), ...Object.keys(dice), ...more.filter(x => x.faces).map(x => String(x.faces))])) { const left = (got.dice[f] ?? 0) - (dice[f] ?? 0), t = more.filter(x => String(x.faces) === f).reduce((n, x) => n + x.n, 0), spare = more.filter(x => String(x.faces) === f).reduce((n, x) => n + (x.spare ?? 0), 0);
    if (left < Math.max(t, spare) || left > t * k + spare) return `${got.dice[f] ?? 0}d${f} where ${dice[f] ?? 0}d${f}${t ? ` and ${t}d${f} more by name` : ""} is due`; }
  const flats = more.filter(x => !x.faces).map(x => x.n), low = flats.reduce((n, x) => n + Math.min(x, x * k), 0), high = flats.reduce((n, x) => n + Math.max(x, x * k), 0), left = got.flat - own.flat * k;
  return left < low || left > high ? `${got.flat} added where ${own.flat * k}${flats.length ? ` and ${flats.join(", ")} by name` : ""} is due` : "";
}
/** Every @Damage of a text: { formula, persistent }. */
export function damagesIn(html) {
  const out = [], s = String(html ?? ""); for (let at = s.indexOf("@Damage["); at >= 0; at = s.indexOf("@Damage[", at + 1)) { let depth = 1, i = at + 8; const from = i; for (; i < s.length && depth; i++) depth += s[i] === "[" ? 1 : s[i] === "]" ? -1 : 0;
    const body = s.slice(from, i - 1).split("|")[0]; out.push({ formula: body, persistent: /\[[^\]]*\bpersistent\b/.test(body) }); } return out;
}
const same = (a, b) => !!a && !!b && a.flat === b.flat && [...new Set([...Object.keys(a.dice), ...Object.keys(b.dice)])].every(f => (a.dice[f] ?? 0) === (b.dice[f] ?? 0));
/** A power's own roll against the amounts its text gives: "" when one of them is it, null when none can be read (a rank worked out by formula, say). */
export function wrongPower(formula, html) { const l = damagesIn(html).filter(x => !x.persistent).map(x => sums(x.formula)), got = sums(formula); if (!got || !l.length || l.includes(null)) return null; return l.some(x => same(x, got)) ? "" : `${formula} where its text says ${damagesIn(html).filter(x => !x.persistent).map(x => x.formula).join(" or ")}`; }
/** A spell's damage at the rank it was cast: the base and so many steps of its heightening. dmg: { base: [formula], rank, step: null | { every, add: [formula] },
    others: the same for its other ways to be cast (Heal's two actions: 1d8 + 8) }. Which way it was cast isn't held against the actions spent. */
export function wrongSpell(formula, dmg, rank) { const got = sums(formula); if (!got || !dmg?.base?.length || !(rank >= dmg.rank)) return null; const all = { dice: {}, flat: 0 }, put = (f, k) => { const v = sums(f); if (!v) return false; for (const [x, n] of Object.entries(v.dice)) all.dice[x] = (all.dice[x] ?? 0) + n * k; all.flat += v.flat * k; return true; };
  const times = dmg.step ? Math.floor((rank - dmg.rank) / dmg.step.every) : 0; if (!dmg.base.every(f => put(f, 1)) || times && !dmg.step.add.every(f => put(f, times))) return null; return same(all, got) || (dmg.others ?? []).some(o => wrongSpell(formula, o, rank) === "") ? "" : `${formula} at rank ${rank}`; }
/** Is a persistent damage of this size one its source gives? A critical hit doubles it. null: the source names none. */
export function wrongPersistent(formula, sources) { const got = sums(formula), l = sources.map(sums); if (!got || !l.length || l.includes(null)) return null; return l.some(x => same(x, got) || same({ dice: Object.fromEntries(Object.entries(x.dice).map(([f, n]) => [f, 2 * n])), flat: 2 * x.flat }, got)) ? "" : `${formula} where its source says ${sources.join(" or ")}`; }
/** How long a sentence says a condition lasts, in rounds; null when it says nothing. */
export const roundsIn = s => { const t = String(s ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), n = /\bfor (\d+|one|two|three) rounds?\b/i.exec(t)?.[1]; return n ? { one: 1, two: 2, three: 3 }[n.toLowerCase()] ?? Number(n) : /\buntil the (?:start|beginning|end) of (?:its|their|your|the [\w' -]{1,40}?) next turn\b/i.test(t) ? 1 : null; };
