/* What was run, in the words promised for a release: each table check (docs/encounter-runner-checks.md, section 3, in the private repo) is "run", "read only" or
   "not looked at", with counts and what was left out. It never says a release passed. Pure. */
import { keepsOwed } from "./ledger.mjs";
import { UNPLANTED } from "./plants.mjs";

const NOTE = {
  "T-2": "On the bench's own board and party, with its wrong tokens selected and targeted, a window open and 300 old cards. One player away: not looked at (it needs a fourth user).",
  "T-3": "Twelve rounds on the free route: the record's growth and the Runner's own work. The API's thinking time isn't in it.",
  "T-4": "Conditions and their ends: turn changes in fights with a condition or a raised shield to end, and the written cases from three sources. Sickened has no case of its own; persistent damage has none by hand or by a player.",
  "T-5": "What a monster is told was held against the board ('not told' is what the world had and the packet didn't). Not held against it: what is in hand, cover, being found while hiding, being in the air. Whether the real thinker uses it was not tried.",
  "T-6": "Hiding and being found, written cases on the board with a wall. How many presses the GM needs and whether the hidden roll's card shows to players weren't counted; Visioner was on.",
  "T-7": "The bench party's own powers, made on a player's page. The real party's sheets were not used.",
  "T-8": "Things that happen in the middle of a turn, a box at a time. Not tried: the world reloading, the active GM dropping out. A box has no seed: it repeats by its name.",
  "T-10": "Pictures read by someone who hasn't seen the code."
};
const WATCHED = ["G-2", "G-4", "G-12", "G-13", "C-1", "C-2", "C-3b", "C-5", "C-5e", "C-6", "C-7", "C-9e", "L-1", "G-2b", "L-1b", "L-2", "C-6b", "P-5, a hero's attack roll"];
export const TABLE = Object.keys(NOTE);
/** marks: { "T-3": { state: "run" | "read only", n: { bouts, turns, steps, facts }, note? } } from each part. findings: with `t`, the checks they speak for. */
export function reportOf({ marks = {}, findings = [], versions = {}, stalls = 0, ends = [], missed = 0, left = [], unsaved = [], looked = null }) {
  const rows = TABLE.map(t => { const m = marks[t], mine = findings.filter(f => (f.t ?? []).includes(t)), count = s => mine.filter(f => f.sev === s).length;
    const ran = m && Object.entries(m.n ?? {}).some(([k, v]) => v > 0 && !/^not |not (judged|reached)$/.test(k));   /* begun and nothing judged isn't "run" */
    return { t, state: ran ? m.state : "not looked at", n: { ...(m?.n ?? {}), faults: count("fault"), unsure: count("unsure"), handed: count("handed") }, note: ran ? m.note ?? NOTE[t] : "" }; });
  const words = r => r.state === "not looked at" ? "" : Object.entries(r.n).map(([k, v]) => `${v} ${k}`).join(", ");
  /* a check that never had anything to judge says nothing about the module: named, so its silence isn't read as "right" */
  const did = []; if (looked && Object.keys(looked).length) { const l = Object.entries(looked).sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true })), n = v => Object.values(v.skipped).reduce((x, y) => x + y, 0);
    did.push(`How often a check had something to judge in the fights: ${l.map(([k, v]) => `${k} ${v.judged}${n(v) ? ` (passed over ${n(v)})` : ""}`).join(", ")}.`); const never = WATCHED.filter(k => !looked[k]?.judged); if (never.length) did.push(`Never had anything to judge: ${never.join(", ")}.`); }
  const text = [`Tested on: ${Object.entries(versions).map(([k, v]) => `${k} ${v ?? "off"}`).join(", ") || "not noted"}. Turns that hung: ${stalls}.`, ...(ends.length ? [`Fights: ${ends.map(e => `${e.id} (${e.end}, ${e.turns} turns)`).join("; ")}.`] : []), ...(left?.length ? [`Left behind in the world: ${left.join("; ")}.`] : []), ...(unsaved.length ? [`Not written to a file: ${unsaved.join("; ")}.`] : []), ...(missed ? [`${missed} more findings were raised than this report could keep.`] : []), ...(ends.length && keepsOwed(versions["lythara-encounter-builder"]) === false ? ["The list of what is owed to the GM (OW-1): not looked at, this version keeps none."] : []), ...(ends.length ? [`No planted fault has shown that these are seen: ${UNPLANTED.join(", ")}.`] : []), ...did, ...(ends.some(e => /\/auto$/.test(e.id)) ? ["On Auto a monster's turn is judged as a whole: its single steps and what ends with its own turn are not."] : []), "", "| Check | State | Counts | What it leaves out |", "|---|---|---|---|", ...rows.map(r => `| ${r.t} | ${r.state} | ${words(r)} | ${r.note} |`), "", ...["fault", "unsure", "handed"].flatMap(s => { const g = {}; for (const f of findings.filter(f => f.sev === s)) (g[`${f.check}: ${f.sig}`] ??= []).push(f); const l = Object.entries(g).sort((a, b) => b[1].length - a[1].length); return l.length ? [`**${{ fault: "Faults", unsure: "To look at (the tester isn't sure)", handed: "Left to the GM" }[s]}**`, ...l.slice(0, 40).map(([k, x]) => `- ${k} (${x.length}, first at ${x[0].where ?? "?"})`), ...(l.length > 40 ? [`- and ${l.length - 40} more kinds, not shown`] : []), ""] : []; })].join("\n");
  return { rows, text };
}

/** One report for all that was run since the pages were loaded: fights, written cases and boxes. H.versions: what it ran on. */
export function bookOf(H) {
  const B = { marks: {}, findings: [], ends: [], stalls: 0, missed: 0 };
  B.count = (t, more) => { const n = (B.marks[t] ??= { state: "run", n: {} }).n; for (const [k, v] of Object.entries(more)) n[k] = (n[k] ?? 0) + v; };
  B.add = (f, t) => { if (B.findings.length >= 5000) B.missed++; else B.findings.push({ check: f.check, sev: f.sev, sig: f.sig, where: f.where, t }); };
  /* a written case: judged, or stopped by the tester's own trouble, which says nothing about the module */
  B.script = (c, rec) => { const rig = rec.findings.some(f => f.check === "RIG") || rec.stall, t = /^T-/.test(c.check ?? "") ? c.check : "T-4"; B.count(t, rig ? { "cases not judged": 1 } : { cases: 1 }); for (const f of rec.findings) B.add({ ...f, where: `${c.creature}/${c.id}` }, [t]); };
  B.out = () => reportOf({ ...B, versions: H.versions() });
  return B;
}
