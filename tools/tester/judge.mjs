/* The referee for a scripted case (scripts.mjs): several turns, each with the facts that must be true in Foundry's own documents. Pure.
   rec (made by rounds.mjs): { id, creature, case, roles: { me, guard, ... } -> token id, first, msgs, turns: [{ who, start, items, end, plan, me, offers }], stall }.
   start, end and each item's `span`: { before, after, events, offers }, two snapshots and what came between.
   A finding is as in referee.mjs. A fact that fails in a turn the module handed to the GM is "handed", not a fault: the case can't tell what the GM would have done. */
import { judgeCase } from "./referee.mjs";

const one = s => (Array.isArray(s) ? s : [s, null]), pool = t => t.hp + t.temp, low = s => String(s ?? "").toLowerCase();
const feet = ([a, b], [c, d]) => { const x = Math.abs(a - c), y = Math.abs(b - d); return (Math.max(x, y) + Math.floor(Math.min(x, y) / 2)) * 5; };
export const HANDED = /apply|from its card|by hand|yours to|select only|play the rest/i;

/** One fact over one span. Answers null when it holds, else { want, got }. */
export function factFails(f, span, roles, msgs) {
  const cards = span.events.filter(e => e.k === "msg").map(e => msgs[e.id]).filter(Boolean), many = (n, what) => (f.times == null ? n > 0 : n === f.times) ? null : { want: `${f.times ?? "at least 1"} x ${what}`, got: n };
  if (f.said) return many(cards.filter(m => new RegExp(f.said, "i").test(m.text)).length, `"${f.said}" in chat`);
  if (f.offer) return many((span.offers ?? []).filter(o => o.token === roles[f.offer]).length, `a reaction offered to ${f.offer}`);
  if (f.card) { const w = f.card, sum = (m, is) => (m.mods ?? []).filter(is).reduce((n, x) => n + x[1], 0);
    const fits = cards.filter(m => m.type === w.type && (!w.by || m.token === roles[w.by]) && (!w.target || m.target === roles[w.target]) && (!w.outcome || m.outcome === w.outcome)), as = m => ("map" in w ? sum(m, x => /multiple-attack|^map/.test(x[0] ?? "")) === w.map : true) && ("circumstance" in w ? sum(m, x => x[2] === "circumstance") === w.circumstance : true);
    const bad = many(fits.filter(as).length, JSON.stringify(w)); return bad && fits.length ? { ...bad, got: `${bad.got}; ${fits.map(m => JSON.stringify(m.mods)).join(" ")}` } : bad; }
  const id = roles[f.on], a = span.before.tokens[id], z = span.after.tokens[id];
  if ("dead" in f) { const down = !z || z.dead || z.hp <= 0; return down === f.dead ? null : { want: `${f.on} ${f.dead ? "down" : "up"}`, got: z ? `${z.hp} HP` : "gone from the map" }; }
  if (!z) return { want: `${f.on} on the map`, got: "gone" };
  const conds = () => z.conds.map(c => c.slug + (c.value ? ` ${c.value}` : "")).join(", ") || "no condition", is = (want, got) => want === got ? null : { want: `${f.on}: ${want}`, got };
  if (f.has) { const [slug, v] = one(f.has); return z.conds.some(c => c.slug === slug && (v == null || c.value === v)) ? null : { want: `${f.on} is ${slug}${v ? ` ${v}` : ""}`, got: conds() }; }
  if (f.hasnt) return z.conds.some(c => c.slug === f.hasnt) ? { want: `${f.on} isn't ${f.hasnt}`, got: conds() } : null;
  if (f.effect || f.noEffect) { const n = low(f.effect ?? f.noEffect), on = z.effects.some(e => !e.expired && (low(e.name).includes(n) || low(e.slug).includes(n))); return on === !!f.effect ? null : { want: `${f.on} ${f.effect ? "has" : "hasn't"} ${n}`, got: z.effects.map(e => e.name).join(", ") || "no effect" }; }
  if ("lost" in f) { const lost = pool(a) - pool(z);
    if (f.lost === "rolled") { const d = cards.find(m => m.type === "damage-roll"); return d ? is(Math.max(0, Math.min(pool(a), d.rolls[0].total - (f.less ?? 0))), lost) : { want: "a damage roll", got: "none" }; }
    return f.lost === ">0" ? (lost > 0 ? null : { want: `${f.on} loses hit points`, got: lost }) : is(f.lost, lost); }
  if ("hp" in f) return is(f.hp, z.hp);
  if ("temp" in f) return f.temp === ">0" ? (z.temp > 0 ? null : { want: `${f.on} has temporary hit points`, got: z.temp }) : is(f.temp, z.temp);
  if ("moved" in f) return is(f.moved, feet(a.sq, z.sq));
  return { want: `a fact this knows (${Object.keys(f)})`, got: "unknown" };
}

export function judgeScript(rec) {
  const c = rec.case, out = [], add = (check, sev, sig, x = {}) => out.push({ check, sev, sig, creature: rec.creature, item: c.id, want: null, got: null, step: null, ...x });
  if (rec.stall) add("G-5", "fault", `stopped: ${String(rec.stall).replace(/\d+/g, "#").slice(0, 90)}`, { got: rec.stall });
  for (const [n, t] of rec.turns.entries()) {
    const def = c.turns[n], where = `turn ${n + 1}, ${t.who}`, steps = t.me?.steps ?? [];
    const gm = S => !!(S && (["manual", "stopped"].includes(S.state) || S.claim?.gm === true || S.claim?.left || (S.note && HANDED.test(S.note))));
    const facts = (list, span, label, handed) => { for (const f of list ?? []) { const bad = span ? factFails(f, span, rec.roles, rec.msgs) : { want: JSON.stringify(f), got: "never got there" }; if (bad) add(c.check, handed ? "handed" : "fault", `${c.id}: ${label}: ${JSON.stringify(f).slice(0, 110)}`, { ...bad, step: n }); } };
    /* the dice first: facts written for one degree say nothing about another, so the case ends here */
    const off = rigged(rec, def, t); if (off) { add("RIG", "unsure", `${c.id}: the dice didn't come as asked`, { want: off.want, got: off.got, step: n }); break; }
    facts(def.start, t.start, `${where}, as it starts`, false);
    if (t.missing) { if (!def.refuse) add("K-10", "fault", `${c.id}: not offered: ${t.missing}`, { want: "offered", got: "not in its packet", step: n }); }
    else if (t.plan) {
      const no = t.plan.state !== "ready";
      if (def.refuse === true && !no) add(c.check, "fault", `${c.id}: a plan that must be refused was accepted`, { want: "refused", got: t.plan.state, step: n });
      if (def.refuse === true && no && def.why && t.plan.reason && !new RegExp(def.why, "i").test(t.plan.reason)) add(c.check, "unsure", `${c.id}: refused, but for something else`, { want: def.why, got: t.plan.reason, step: n });
      if (!def.refuse && no) add("K-10", "fault", `${c.id}: refused: ${String(t.plan.reason ?? "").replace(/\d+/g, "#").slice(0, 80)}`, { want: "accepted", got: t.plan.reason, step: n });
      if (no && !t.plan.reason) add("K-9", "fault", `${c.id}: refused with no reason`, { step: n });
      if (!no) for (const f of judgeCase(t.me)) if (!(c.skip ?? []).includes(f.check)) out.push({ ...f, sig: `${f.sig} (scripted)` });
      if (no && !def.refuse) break;   /* what follows was written for a turn that was played */
    }
    for (const [k, list] of (def.after ?? []).entries()) if (list?.length && !(t.plan && t.plan.state !== "ready")) { const S = steps.find(s => s.i === k); facts(list, S ? { before: S.before, after: S.after, events: S.events, offers: S.offers } : null, `${where}, step ${k + 1}`, gm(S) || (!S && steps.some(gm))); }
    for (const [k, d] of (def.do ?? []).entries()) facts(d.after, t.items[k]?.span, `${where}, ${k + 1}`, false);
    facts(def.end, t.end, `${where}, over the turn`, steps.some(gm));
  }
  return out;
}

/** Did every die asked for come? null, or the first that didn't. */
function rigged(rec, def, t) {
  const seen = span => (span?.events ?? []).filter(e => e.k === "msg").map(e => rec.msgs[e.id]).filter(Boolean), id = r => rec.roles[r];
  for (const S of t.me?.steps ?? []) { const w = def.want?.[S.i]; if (!w) continue; const m = seen(S).find(x => x.token === id(t.who) && ["attack-roll", "spell-attack-roll", "skill-check"].includes(x.type)); if (m && m.outcome !== w) return { want: `step ${S.i + 1}: ${w}`, got: m.outcome }; }
  for (const [k, d] of (def.do ?? []).entries()) if (d.strike) { const it = t.items[k]; if (it?.noFace) return { want: `an attack ${d.margin} over the AC`, got: it.noFace }; const m = seen(it?.span).find(x => x.type === "attack-roll" && x.token === id(t.who)); if (!m) return { want: "the attack", got: it?.error ?? "no attack roll" }; const by = m.rolls[0].total - m.dc; if (by !== d.margin) return { want: `an attack ${d.margin} over the AC`, got: `${by} over` }; }
  for (const [list, span] of [[def.startSaves, t.start], [def.saves, t.end]]) for (const [r, s] of Object.entries(list ?? {})) { const m = seen(span).find(x => x.type === "saving-throw" && x.token === id(r)); if (m && m.outcome !== s.degree) return { want: `${r}'s save: ${s.degree}`, got: m.outcome }; }
  return null;
}
