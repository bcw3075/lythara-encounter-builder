/* A fight told turn by turn in plain words, and two of them side by side, so a person can judge how the monsters played without reading a record.
   Pure: it reads a fight's record (bout-*.json) and nothing else. It says what was thought, what was done and what the board looked like; it judges
   nothing.   node tale.mjs <record> [<record of the same fight played the other way>] > tale.md */

const HIDE = new Set(["dead", "observed", "attitude"]);
const DEGREE = { criticalSuccess: "critical hit", success: "hit", failure: "miss", criticalFailure: "critical miss" };
const SAVED = { criticalSuccess: "saves critically", success: "saves", failure: "fails the save", criticalFailure: "critically fails the save" };
const feet = (a, b) => { if (!a?.sq || !b?.sq) return null; const x = Math.abs(a.sq[0] - b.sq[0]), y = Math.abs(a.sq[1] - b.sq[1]), d = Math.min(x, y); return 5 * (Math.max(x, y) + Math.floor(d / 2)); };

/** One creature as the table would say it: "Real Fighter 12 of 20, frightened 1". */
export function lookOf(t) {
  const conds = (t.conds ?? []).filter(c => !HIDE.has(c.slug)).map(c => `${c.slug.replace(/-/g, " ")}${c.value ? ` ${c.value}` : ""}`);
  return `${t.name} ${t.dead ? "dead" : t.hp <= 0 ? "down" : `${t.hp} of ${t.max}`}${conds.length && !t.dead ? `, ${[...new Set(conds)].join(", ")}` : ""}`;
}

/** Labels and same-named creatures: E1 becomes its name, and four Goblin Warriors become Goblin Warrior 1 to 4, in the order they were set down. */
export function namesOf(rec) {
  const tokens = Object.values(rec.turns[0]?.start?.tokens ?? {}), many = {}, n = {}, out = {};
  for (const t of tokens) many[t.name] = (many[t.name] ?? 0) + 1;
  for (const t of tokens) out[t.id] = many[t.name] > 1 ? `${t.name} ${n[t.name] = (n[t.name] ?? 0) + 1}` : t.name;
  return out;
}

const unlabel = (text, labels, names) => String(text ?? "").replace(/\b[A-Z]{1,2}\d+\b/g, l => names[labels?.[l]] ?? l);
const stepWords = (s, labels, names) => [s.do.replace(/_/g, " "), s.itemName ?? s.name ?? s.item ?? s.spell ?? s.ability ?? null, s.do === "say" && s.say ? `"${s.say}"` : null, s.target ? `at ${unlabel([s.target].flat().join(", "), labels, names)}` : null].filter(Boolean).join(" ");

/** What the dice said between two moments: rolls to hit and saves, each once. */
function rolled(rec, from, to, names) {
  return Object.values(rec.msgs ?? {}).filter(m => m.t >= from && m.t < to && m.outcome && !m.damageTaken).sort((a, b) => a.t - b.t).map(m => m.type === "attack-roll" || m.type === "spell-attack-roll"
    ? DEGREE[m.outcome] : m.type === "saving-throw" ? `${names[m.token] ?? "someone"} ${SAVED[m.outcome]}` : null).filter(Boolean);
}

const RESULT = ["critical failure", "failure", "success", "critical success"];
/** A skill check's result (Trip, Demoralize), and each one's of a check against a few (Goblin Song): no card's outcome tells it as a hit or a save. */
const checked = (S, labels, names) => S.claim?.rolled?.results ? S.claim.rolled.results.map(x => `${unlabel(x.label, labels, names)}: ${RESULT[x.degree] ?? x.why ?? "no result"}`)
  : S.step?.mode === "check" && RESULT[S.claim?.check?.degree] ? [RESULT[S.claim.check.degree]] : [];

/** What changed for whom from one snapshot to the next: HP, conditions come and gone, falls. */
export function changesOf(a, b, names) {
  const out = [];
  for (const [id, x] of Object.entries(a?.tokens ?? {})) {
    const y = b?.tokens?.[id], who = names[id] ?? x.name; if (!y) { out.push(`${who} leaves the board`); continue; }
    if (y.hp !== x.hp) out.push(`${who} ${y.hp < x.hp ? "loses" : "regains"} ${Math.abs(y.hp - x.hp)} (${y.hp} of ${y.max})`);
    if (y.dead && !x.dead) out.push(`${who} dies`); else if (y.hp <= 0 && x.hp > 0) out.push(`${who} goes down`);
    const has = t => new Map((t.conds ?? []).filter(c => !HIDE.has(c.slug)).map(c => [c.slug, c.value])), p = has(x), q = has(y);
    for (const [slug, v] of q) if (!p.has(slug) || p.get(slug) !== v) out.push(`${who} is ${slug.replace(/-/g, " ")}${v ? ` ${v}` : ""}`);
    for (const slug of p.keys()) if (!q.has(slug) && !y.dead) out.push(`${who} is no longer ${slug.replace(/-/g, " ")}`);
  }
  return out;
}

/** The whole fight as turns: { n, round, who, side, hp, reason, did: [{ words, why, came }], foes, friends, came }. */
export function taleOf(rec) {
  const names = namesOf(rec), turns = [];
  for (const t of rec.turns) {
    const all = t.start?.tokens ?? {}, me = all[t.who], T = { n: t.n, round: t.round, who: names[t.who] ?? t.name, side: t.side, look: me ? lookOf({ ...me, name: "" }).trim() : "" };
    if (t.side === "monster") {
      const others = Object.values(all).filter(x => x.id !== t.who), say = x => `${lookOf({ ...x, name: names[x.id] })}${feet(me, x) == null ? "" : `, ${feet(me, x)} ft away`}`;
      T.foes = others.filter(x => x.side !== me?.side).map(say); T.friends = others.filter(x => x.side === me?.side && !x.dead).map(say);
      /* why: a step carries no words of its own, so they come from the plan it was part of, in order */
      const plans = (t.thinks ?? []).filter(x => x.plan); T.reason = plans.map((x, i) => unlabel(x.plan.reason, t.subs[i]?.labels ?? t.subs[0]?.labels, names)).filter(Boolean);
      T.did = t.subs.flatMap((s, i) => s.steps.map((S, j) => { const p = plans[i]?.plan?.steps?.[S.i ?? j], why = p?.do === S.step.do ? p.why : null, moved = feet(S.before?.tokens?.[t.who], S.after?.tokens?.[t.who]);
        return { words: stepWords(S.step, s.labels, names) + (moved ? ` (${moved} ft)` : ""), why: why ? unlabel(why, s.labels, names) : null, came: [...checked(S, s.labels, names), ...rolled(rec, S.before?.t ?? 0, S.after?.t ?? 0, names), ...changesOf(S.before, S.after, names)] }; }));
      if (!T.did.length) T.nothing = t.idle ?? t.stall ?? "did nothing";
    } else T.did = (t.powers ?? []).map(p => ({ words: `${p.id.replace(/-/g, " ")}${p.targets?.length ? ` at ${[...new Set(p.targets)].map(id => names[id] ?? "?").join(", ")}` : ""}`, why: null, came: p.error ? [`did not work: ${p.error}`] : [] }));
    if (t.side !== "monster") {   /* a hero's walk and weapon blows aren't among their powers: read from the board and the cards */
      const to = t.end?.t ?? Infinity, ft = feet(me, t.end?.tokens?.[t.who]); if (ft) T.did.unshift({ words: `moves ${ft} ft`, why: null, came: [] });
      for (const m of Object.values(rec.msgs ?? {}).filter(m => m.type === "attack-roll" && m.token === t.who && m.t >= (t.start?.t ?? 0) && m.t < to).sort((a, b) => a.t - b.t)) T.did.push({ words: `strikes with ${m.itemName ?? "a weapon"} at ${names[m.target] ?? "someone"}`, why: null, came: [DEGREE[m.outcome] ?? "no result"] });
    }
    T.came = changesOf(t.start, t.end, names); turns.push(T);
  }
  return { id: rec.id, seed: rec.seed, end: rec.end, versions: rec.versions ?? {}, turns };
}

/** What stands at the top of two tellings: the dice are free, so who won says nothing. */
export const TOP = "Who wins proves nothing here: the dice fall differently in each fight, and after a few turns the two are different fights. Look at one thing: does each monster act like what it is?\n\n";
const line = d => `  - ${d.words}${d.why ? ` (*${d.why}*)` : ""}${d.came.length ? `: ${d.came.join("; ")}` : ""}`;
export function tellTurn(T) {
  const out = [`**${T.who}**, ${T.look || "?"}`];
  if (T.foes) out.push(`- Sees: ${T.foes.join(" · ") || "nobody"}`);
  if (T.friends?.length) out.push(`- Beside: ${T.friends.join(" · ")}`);
  for (const r of T.reason ?? []) out.push(`- Thinks: "${r}"`);
  if (T.nothing) out.push(`- Does nothing: ${T.nothing}`); else if (T.did.length) out.push("- Does:", ...T.did.map(line));
  if (T.came.length) out.push(`- After it: ${T.came.join("; ")}`);
  return out.join("\n");
}
export function tell(tale, title = tale.id) {
  const out = [`# ${title}`, "", `Ended: ${tale.end}. ${Object.entries(tale.versions).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(", ")}.`]; let round = 0;
  for (const T of tale.turns) { if (T.round !== round) out.push("", `## Round ${round = T.round}`); out.push("", tellTurn(T)); }
  return out.join("\n") + "\n";
}
/** Two tellings beside each other: the same monster's same-numbered turn, its first with its first. The fights part ways after a few turns (the dice are free), so each side keeps its own board. */
export function pairs(a, b) {
  const by = t => { const n = {}, m = new Map(); for (const T of t.turns) if (T.side === "monster") m.set(`${T.who}|${n[T.who] = (n[T.who] ?? 0) + 1}`, T); return m; }, x = by(a), y = by(b);
  return [...new Set([...x.keys(), ...y.keys()])].map(k => ({ who: k.split("|")[0], nth: Number(k.split("|")[1]), a: x.get(k) ?? null, b: y.get(k) ?? null })).sort((p, q) => p.nth - q.nth);
}

if (typeof process !== "undefined" && process.argv?.[1]?.endsWith("tale.mjs")) {
  const { readFileSync } = await import("node:fs"), [a, b] = process.argv.slice(2).map(f => taleOf(JSON.parse(readFileSync(f, "utf8"))));
  console.log(b ? TOP + pairs(a, b).map(p => `## ${p.who}, turn ${p.nth}\n\n### A\n${p.a ? tellTurn(p.a) : "It was out of the fight."}\n\n### B\n${p.b ? tellTurn(p.b) : "It was out of the fight."}\n`).join("\n") : tell(a));
}
