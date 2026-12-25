/* What the simulator plays of every creature in the data, and what it doesn't: node tools/sim/cover.mjs [--name "Wolf"] */
import { loadCards } from "./cards.mjs";

const cards = loadCards(), one = process.argv.indexOf("--name");
if (one > 0) { const want = String(process.argv[one + 1]).toLowerCase(), found = cards.filter(c => c.name.toLowerCase() === want); if (!found.length) console.log("No creature of that name.");
  for (const c of found) { console.log(`${c.name}, level ${c.level}: ${c.mind}, discipline ${c.discipline}${c.unfit ? `; not put in fights: ${c.unfit}` : ""}`); for (const p of c.powers) console.log(`  ${p.verdict.padEnd(7)}${p.name} (${p.kind})${p.why ? `: ${p.why}` : ""}`); if (c.spells.length) console.log(`  not    ${c.spells.length} spells`); }
  process.exit(); }
/* an active power is one it does: a Strike, an action, a reaction, a spell. A passive is counted apart. */
const active = c => c.powers.filter(p => p.kind !== "passive"), all = (list, ok) => list.every(p => ok.includes(p.verdict)), BANDS = [["-1 to 3", -1, 3], ["4 to 7", 4, 7], ["8 to 12", 8, 12], ["13 and up", 13, 99]];
const line = (name, list) => { const n = list.length, f = x => `${String(x).padStart(4)} (${n ? (100 * x / n).toFixed(0) : 0}%)`.padEnd(13); return `${name.padEnd(11)}${String(n).padStart(5)}  ${f(list.filter(c => !c.spells.length && all(active(c), ["played"])).length)}${f(list.filter(c => !c.spells.length && all(active(c), ["played", "part"])).length)}${f(list.filter(c => !c.spells.length && all(c.powers, ["played"])).length)}${f(list.filter(c => !c.unfit).length)}`; };
console.log(`${cards.length} creatures.\n\nLevel      Total  every active  all at least  every power,  can be put\n                  power played  part played   passives too  in a fight`);
for (const [name, a, b] of BANDS) console.log(line(name, cards.filter(c => c.level >= a && c.level <= b))); console.log(line("All", cards));
const tally = { strike: {}, other: {} }, names = {}; let spells = 0; for (const c of cards) { spells += c.spells.length; for (const p of c.powers) { const t = tally[p.kind === "strike" ? "strike" : "other"]; t[p.verdict] = (t[p.verdict] ?? 0) + 1; if (p.kind !== "strike") { const r = names[p.name] ??= { played: 0, part: 0, not: 0, kind: p.kind }; r[p.verdict]++; } } }
const words = t => ["played", "part", "not"].map(v => `${t[v] ?? 0} ${v}`).join(", ");
console.log(`\nStrikes: ${words(tally.strike)}.\nActions, reactions and passives: ${words(tally.other)} (${Object.keys(names).length} different names).\nSpells on stat blocks: ${spells}, none played.`);
const why = {}; for (const c of cards) for (const p of c.powers) if (p.verdict === "part") for (const w of p.why.replace("not played: ", "").split(", ")) why[w] = (why[w] ?? 0) + 1;
const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);
console.log(`\nWhat is missing from the Strikes played in part, most often:\n${top(why, 12).map(([k, n]) => `  ${String(n).padStart(4)}  ${k}`).join("\n")}`);
console.log(`\nPlayed, by name:\n${Object.entries(names).filter(([, r]) => r.played).sort((a, b) => b[1].played - a[1].played).map(([k, r]) => `  ${String(r.played).padStart(4)}  ${k}${r.not ? ` (and ${r.not} not: its text isn't read, or none of its Strikes lists it)` : ""}`).join("\n")}`);
console.log(`\nNot played, the 40 on most creatures:\n${Object.entries(names).filter(([, r]) => r.not).sort((a, b) => b[1].not - a[1].not || (a[0] < b[0] ? -1 : 1)).slice(0, 40).map(([k, r]) => `  ${String(r.not).padStart(4)}  ${k} (${r.kind})`).join("\n")}`);
const unfit = {}; for (const c of cards.filter(c => c.unfit)) unfit[c.unfit] = (unfit[c.unfit] ?? 0) + 1; console.log(`\nNot put in fights:\n${top(unfit, 9).map(([k, n]) => `  ${String(n).padStart(4)}  ${k}`).join("\n")}`);
