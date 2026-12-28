/* WHICH PICKS ARE PLAYED: every field and value of schema.mjs, how many natures pick it, where the brain plays it, and how often that place decided something (marks.mjs). node tools/sim/natures/measure.mjs --own --fights 20000 --natures-all FOLDER --write tools/sim/natures/PLAYED.md writes the table.
   It names values and never a creature or a sentence, so it may stand in the repository whatever folder it was counted from. */
import { PLAYS, SILENT } from "./schema.mjs";

/* where a value is played: [file: function]; a value that isn't here is read by nobody. NOT: why it can't be shown, for those left alone */
const I = "intent.mjs", B = "brains.mjs", T = "brain.table.mjs", K = "packet.mjs", all = (f, at) => Object.fromEntries(Object.keys(PLAYS[f].words).map(w => [w, at]));
export const WHERE = {
  mind: all("mind", `${B}: weighs`), discipline: all("discipline", `${B}: weighs; bands.mjs: heed`), temper: all("temper", "mistakes.mjs: givenTo; bands.mjs: calledBack"),
  about: { ...all("about", `${I}: likeliest`), "lie in wait": `${I}: likeliest, DOES`, "guard its place": `${I}: atPost`, "guard its meal": `${I}: overMeal`, feed: `${I}: feed`, "feed or hold": `${I}: feed`, "hold the line": `${I}: inLine`, "answer a challenge": `${I}: croaks`, "shoot or cast": `${I}: croaks` },
  goesFor: all("goesFor", `${I}: goesFor`),
  shoots: { never: `${T}: numbersOf`, "only when it can reach nobody": `${B}: fighter; ${I}: croaks, atPost`, "until its friends are close": `${I}: DOES, croaks`, "until a foe is beside it": `${I}: DOES, croaks`, "whenever that hurts more": `${B}: fighter; ${I}: croaks` },
  ways: { "raises its shield": `${I}: shielded`, "charges in": `${I}: chargeIn`, "opens with a grab": `${I}: DOES`, "uses on the held": `${I}: shake, DOES`, "close weapon": `${I}: closeWeapon, atPost`, "trips them": `${B}: strikes; ${I}: hook`, "uses a power": `${I}: croak; ${B}: named` },
  wants: { "a meal": `${I}: overMeal`, feeding: `${I}: feed`, "its place kept": `${I}: atPost`, "to be left alone": `${I}: drawsOff`, sport: `${T}: numbersOf; ${I}: doubts` },
  fallen: { leaves: `${B}: weighs (fallen, spares)`, [SILENT]: `${B}: weighs (fallen, spares)`, feeds: `${I}: feed`, "keeps hitting": `${I}: DOES; mistakes.mjs: gloat` },
  held: { "holds on": `${I}: goesFor, clings`, "lets go": `${I}: goesFor`, [SILENT]: `${I}: goesFor` },
  givesUp: all("givesUp", `${I}: doubts, quits`), alsoGivesUp: all("alsoGivesUp", `${I}: doubts`), cornered: all("cornered", `${I}: yields, quits`), leader: all("leader", "bands.mjs: heed"), leaderFalls: all("leaderFalls", "bands.mjs: pickOf"),
  lost: all("lost", `${I}: act`), post: all("post", `${I}: atPost`), ownSide: all("ownSide", `${B}: areaFrom`), mistakes: all("mistakes", "mistakes.mjs: errs"), afterFleeing: all("afterFleeing", `${K}: leaves`)
};
/* why a value can't be shown, or needs nothing shown */
const TAKES = "no rule in the simulator for taking a thing off somebody";
export const NOT = {
  "goesFor|small": "the simulator's heroes are all of one size", "fallen|robs": TAKES, "wants|loot or trophies": TAKES, "wants|captives": "no rule for a monster that carries somebody off", "wants|its orders": "nobody in the fight gives the errand; a leader's orders are played under leader", "wants|to win": "how everybody fights: nothing to show", "wants|entry silent": "nothing said, nothing to show",
  "held|lets go": "none of those that pick it can hold anybody by the simulator's rules", "ownSide|spares them": "its powers catch one foe at a time: no friend is ever in the way", "leader|knows no leader": "played by its never being in a band", "ways|uses a power": "for most of those that pick it the power is none the simulator plays; the rest use it", "ways|uses on the held": "for most of those that pick it the power is none the simulator plays",
  "cornered|never yields": "neither was ever cornered with somebody to ask", "mistakes|cruelty": "picked only as one it never makes", "fallen|keeps hitting": "a swarm picks it, and a swarm's bite takes everybody in its own squares: there is no blow to aim", "mistakes|pride": "its cause, a power shrugged off and ready again, hardly ever comes up", "mistakes|overreach": "its cause, a foe at death's door out among the others, hardly ever comes up", "held|entry silent": "none of those with a grab says nothing about the held"
};

/** The table: { text, summary, rows }. picks: by creature (schema.mjs: picks); tally: what marks.mjs counted; n: fights. */
export function tableOf(picks, tally, n) {
  const rows = []; for (const [field, f] of Object.entries(PLAYS)) for (const value of Object.keys(f.words)) { let by = 0; for (const p of Object.values(picks)) { const v = p[field]; if (v !== undefined && [v].flat().some(x => (x.is ?? x) === value)) by++; } const at = WHERE[field]?.[value] ?? null, fired = tally[`${field}|${value}`]?.n ?? 0, who = Object.keys(tally[`${field}|${value}`]?.who ?? {}).length; rows.push({ field, value, by, at, fired, who, state: !by ? "nobody picks it" : !at ? "unread" : !fired ? "dead" : "played", not: NOT[`${field}|${value}`] ?? "" }); }
  const of = s => rows.filter(r => r.state === s).length, summary = `${of("played")} played, ${of("unread")} unread, ${of("dead")} read but never fired, ${of("nobody picks it")} that nobody picks, of ${rows.length}`;
  const text = [`# Which picks of a written nature are played`, "", `Written by \`node tools/sim/natures/measure.mjs --own --write\`: ${Object.keys(picks).length} natures, ${n} fights with every switch on. ${summary}.`, "", `- **Picked by**: how many natures pick the value. **Fired**: how often it decided something (\`marks.mjs\`), and for how many of those that pick it. A creature lays a turn more than once when it weighs a mistake or an order, so this counts thoughts, not turns.`, `- **unread**: no part of the brain asks for it. **dead**: the brain asks, but it never came to it.`, "", "| Field | Value | Picked by | Where it is played | Fired | For | State |", "|---|---|---:|---|---:|---:|---|", ...rows.map(r => `| ${r.field} | ${r.value} | ${r.by} | ${r.at ? `\`${r.at}\`` : "nowhere"} | ${r.fired} | ${r.who} | ${r.state}${r.not ? `: ${r.not}` : ""} |`), ""].join("\n");
  return { rows, summary, text };
}
