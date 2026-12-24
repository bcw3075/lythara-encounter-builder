/* What was run, in the words promised for a release: each table check (docs/encounter-runner-checks.md, section 3, in the private repo) is "run", "read only" or
   "not looked at", with counts and what was left out. It never says a release passed. Pure. */
const NOTE = {
  "T-2": "On the bench's own board and party, with its wrong tokens selected and targeted, a window open and 300 old cards. One player away: not looked at (it needs a fourth user).",
  "T-3": "Twelve rounds on the free route: the record's growth and the Runner's own work. The API's thinking time isn't in it.",
  "T-4": "Conditions and their ends, as they came up in the fights and in the written cases.",
  "T-5": "What a monster is told was held against the board. Whether the real thinker uses it was not tried.",
  "T-6": "Hiding and being found, written cases on the board with a wall.",
  "T-7": "The bench party's own powers, made on a player's page. The real party's sheets were not used.",
  "T-8": "Things that happen in the middle of a turn, a box at a time.",
  "T-10": "Pictures read by someone who hasn't seen the code."
};
export const TABLE = Object.keys(NOTE);
/** marks: { "T-3": { state: "run" | "read only", n: { bouts, turns, steps, facts }, note? } } from each part. findings: with `t`, the checks they speak for. */
export function reportOf({ marks = {}, findings = [], versions = {}, stalls = 0, ends = [] }) {
  const rows = TABLE.map(t => { const m = marks[t], mine = findings.filter(f => (f.t ?? []).includes(t)), count = s => mine.filter(f => f.sev === s).length;
    const ran = m && Object.values(m.n ?? {}).some(v => v > 0);   /* begun and nothing judged isn't "run" */
    return { t, state: ran ? m.state : "not looked at", n: { ...(m?.n ?? {}), faults: count("fault"), unsure: count("unsure"), handed: count("handed") }, note: ran ? m.note ?? NOTE[t] : "" }; });
  const words = r => r.state === "not looked at" ? "" : Object.entries(r.n).map(([k, v]) => `${v} ${k}`).join(", ");
  const text = [`Tested on: ${Object.entries(versions).map(([k, v]) => `${k} ${v ?? "off"}`).join(", ") || "not noted"}. Turns that hung: ${stalls}.`, ...(ends.length ? [`Fights: ${ends.map(e => `${e.id} (${e.end}, ${e.turns} turns)`).join("; ")}.`] : []), "", "| Check | State | Counts | What it leaves out |", "|---|---|---|---|", ...rows.map(r => `| ${r.t} | ${r.state} | ${words(r)} | ${r.note} |`), "", ...["fault", "unsure", "handed"].flatMap(s => { const g = {}; for (const f of findings.filter(f => f.sev === s)) (g[`${f.check}: ${f.sig}`] ??= []).push(f); const l = Object.entries(g).sort((a, b) => b[1].length - a[1].length); return l.length ? [`**${{ fault: "Faults", unsure: "To look at (the tester isn't sure)", handed: "Left to the GM" }[s]}**`, ...l.slice(0, 40).map(([k, x]) => `- ${k} (${x.length}, first at ${x[0].where ?? "?"})`), ""] : []; })].join("\n");
  return { rows, text };
}
