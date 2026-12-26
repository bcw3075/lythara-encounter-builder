/* The referee for a scripted case (scripts.mjs): several turns, each with the facts that must be true in Foundry's own documents. Pure.
   rec (made by rounds.mjs): { id, creature, case, roles: { me, guard, ... } -> token id, msgs, turns: [{ who, start, items, end, over, plan, me, saves, odd, errors }], stall, stalled }.
   start, end, over and each item's `span`: { before, after, events, offers, open }, two snapshots and what came between.
   A finding is as in referee.mjs. A fact that needs something done and fails in a step the module left to the GM is "handed", not a fault: the case can't
   tell what the GM would have done. A case marked `ruling` rests on a reading of the rules that is Rhea's to make: it is "unsure", never a fault. */
import { judgeCase, oddWords } from "./referee.mjs";
import { cardsOf } from "./rules.mjs";

const one = s => (Array.isArray(s) ? s : [s, null]), pool = t => t.hp + t.temp, low = s => String(s ?? "").toLowerCase();
const feet = ([a, b], [c, d]) => { const x = Math.abs(a - c), y = Math.abs(b - d); return (Math.max(x, y) + Math.floor(Math.min(x, y) / 2)) * 5; };
const within = (n, [from, to]) => n >= from && n <= to;
/** Does this fact need something to be done? Only then can "left to the GM" explain that it isn't so: a thing that must not happen has no such excuse. */
export function needsDoing(f, span, roles) {
  const t = span?.before?.tokens?.[roles[f.on]];
  if (f.hasnt) return !!t?.conds.some(c => c.slug === f.hasnt); if (f.noEffect) return !!t?.effects.some(e => low(e.name).includes(low(f.noEffect)));
  if (f.sees) return f.sees[2] !== "observed"; if (f.shown) return !f.is; if ("raised" in f) return f.raised;
  if (f.card || f.said || f.offer || f.open || f.effect) return ![f.times ?? 1].flat().includes(0);
  if ("dead" in f) return f.dead; if ("hp" in f) return f.hp !== t?.hp;
  return !(f.lost === 0 || f.temp === 0 || f.moved === 0);
}
export const HANDED = /apply|from its card|by hand|yours to|select only|play the rest/i;


/** One fact over one span. Answers null when it holds, else { want, got }. */
export function factFails(f, span, roles, msgs) {
  const cards = cardsOf(span, msgs), many = (n, what) => (f.times == null ? n > 0 : [f.times].flat().includes(n)) ? null : { want: `${f.times ?? "at least 1"} x ${what}`, got: n };
  if (f.said) { const l = cards.filter(m => new RegExp(f.said, "i").test(m.text)); if (!f.names) return many(l.length, `"${f.said}" in chat`);
    /* "Within 20 feet: A, B.": exactly these, by the names their tokens have */
    const got = (/Within \d+ feet: ([^.]*)\./.exec(l.at(-1)?.text ?? "")?.[1] ?? "nobody named").split(", ").sort(), want = f.names.map(r => span.before.tokens[roles[r]]?.name).sort(); return got.join() === want.join() ? null : { want: want.join(", "), got: got.join(", ") }; }
  if (f.told) return many((span.told ?? []).filter(x => new RegExp(f.told, "i").test(x)).length, `"${f.told}" on the GM's window`);
  if (f.open) return many((span.open ?? []).filter(t => t === roles[f.open]).length, `an offer to ${f.open} still open`);
  if (f.offer) return many((span.offers ?? []).filter(o => o.token === roles[f.offer]).length, `a reaction offered to ${f.offer}`);
  if (f.card) { const w = f.card, sum = (m, is) => (m.mods ?? []).filter(is).reduce((n, x) => n + x[1], 0);
    const fits = cards.filter(m => m.type === w.type && (!w.by || m.token === roles[w.by]) && (!w.target || m.target === roles[w.target]) && (!w.outcome || m.outcome === w.outcome)), base = span.before.tokens[roles[w.target]]?.ac, as = m => ("ac" in w ? m.dc === base + w.ac : true) && ("map" in w ? sum(m, x => /multiple-attack|^map/.test(x[0] ?? "")) === w.map : true) && ("circumstance" in w ? sum(m, x => x[2] === "circumstance") === w.circumstance : true);
    const bad = many(fits.filter(as).length, JSON.stringify(w)); return bad && fits.length ? { ...bad, got: `${bad.got}; ${fits.map(m => `${"ac" in w ? `DC ${m.dc}, AC ${base} ` : ""}${JSON.stringify(m.mods)}`).join(" ")}` } : bad; }
  /* what one creature is to another by Visioner; what a player's own page shows */
  if (f.sees) { const [o, t, want] = f.sees, got = span.after.tokens[roles[o]]?.sees?.[roles[t]] ?? null; return got === want ? null : { want: `${t} is ${want} to ${o}`, got }; }
  /* the player's page draws what any of that player's characters still sees: with one of them seeing it, this says nothing */
  if (f.shown) { const seer = !f.is && Object.values(span.after.tokens).find(t => t.side === "party" && t.sees?.[roles[f.shown]] === "observed"); if (seer) return { rig: true, want: "hidden from the whole party", got: `${seer.name} still sees it` }; const got = span.shown?.[roles[f.shown]] ?? null; return got === f.is ? null : { want: `${f.shown} is ${f.is ? "" : "not "}on the player's map`, got }; }
  const id = roles[f.on], a = span.before.tokens[id], z = span.after.tokens[id];
  if ("dead" in f) { const down = !z || z.dead || z.hp <= 0; return down === f.dead ? null : { want: `${f.on} ${f.dead ? "down" : "up"}`, got: z ? `${z.hp} HP` : "gone from the map" }; }
  if (!z) return { want: `${f.on} on the map`, got: "gone" };
  const conds = () => z.conds.map(c => c.slug + (c.value ? ` ${c.value}` : "")).join(", ") || "no condition", is = (want, got) => want === got ? null : { want: `${f.on}: ${want}`, got };
  if ("raised" in f) return !!z.shield?.raised === f.raised ? null : { want: `${f.on}'s shield ${f.raised ? "raised" : "lowered"}`, got: z.shield?.raised ? "raised" : "lowered" };
  if (f.has) { const [slug, v] = one(f.has); return z.conds.some(c => c.slug === slug && (v == null || c.value === v)) ? null : { want: `${f.on} is ${slug}${v ? ` ${v}` : ""}`, got: conds() }; }
  if (f.hasnt) return z.conds.some(c => c.slug === f.hasnt) ? { want: `${f.on} isn't ${f.hasnt}`, got: conds() } : null;
  if (f.effect || f.noEffect) { const n = low(f.effect ?? f.noEffect); if (f.times != null) return many(z.effects.filter(e => !e.expired && low(e.name).includes(n)).length, `${n} on ${f.on}`); const on = z.effects.some(e => !e.expired && (low(e.name).includes(n) || low(e.slug).includes(n))); return on === !!f.effect ? null : { want: `${f.on} ${f.effect ? "has" : "hasn't"} ${n}`, got: z.effects.map(e => e.name).join(", ") || "no effect" }; }
  if ("lost" in f) { const lost = pool(a) - pool(z);
    if (f.lost === "rolled") { const d = cards.find(m => m.type === "damage-roll"); if (d && f.more) { const more = lost - d.rolls[0].total; return within(more, f.more) ? null : { want: `${f.on}: ${f.more.join(" to ")} on top of the blow's ${d.rolls[0].total}`, got: lost }; } return d ? is(Math.max(0, Math.min(pool(a), d.rolls[0].total - (f.less ?? 0))), lost) : { want: "a damage roll", got: "none" }; }
    if (Array.isArray(f.lost)) return within(lost, f.lost) ? null : { want: `${f.on} loses ${f.lost.join(" to ")}`, got: lost };
    return f.lost === ">0" ? (lost > 0 ? null : { want: `${f.on} loses hit points`, got: lost }) : is(f.lost, lost); }
  if ("hp" in f) return is(f.hp, z.hp);
  if ("temp" in f) return f.temp === ">0" ? (z.temp > 0 ? null : { want: `${f.on} has temporary hit points`, got: z.temp }) : is(f.temp, z.temp);
  if ("moved" in f) return is(f.moved, feet(a.sq, z.sq));
  return { want: `a fact this knows (${Object.keys(f)})`, got: "unknown" };
}

export function judgeScript(rec) {
  const c = rec.case, out = [], add = (check, sev, sig, x = {}) => out.push({ check, sev, sig, creature: rec.creature, item: c.id, want: null, got: null, step: null, ...x });
  /* a wait of the module's that never ended is a fault; anything else that stopped the case is the tester's own trouble */
  if (rec.stall) add("G-5", rec.stalled ? "fault" : "unsure", `stopped: ${String(rec.stall).replace(/\d+/g, "#").slice(0, 90)}`, { got: rec.stall });
  let left = false;   /* a condition that was left to the GM isn't there, so what the script says of its life means nothing */
  for (const [n, t] of rec.turns.entries()) {
    if (left) break;
    const def = c.turns[n], where = `turn ${n + 1}, ${t.who}`, steps = t.me?.steps ?? [], refused = t.plan && !(t.plan.state === "ready" || c.pre?.auto && ["running", "done"].includes(t.plan.state));
    /* a plain card (mode "card") is the GM's to play out: since 0.72.0 that stands in the list of what is owed, and no longer in the note */
    const gm = S => !!(S && (S.step?.mode === "card" || ["manual", "stopped"].includes(S.state) || S.claim?.gm === true || S.claim?.left || HANDED.test((S.said === undefined ? S.note : S.said) ?? "")));
    const spanOf = S => ({ before: S.before, after: S.after, events: S.events, shown: S.playerSees == null ? null : { [t.me?.me]: S.playerSees } });
    const facts = (list, span, label, handed = false) => { if (!span && rec.stall && t === rec.turns.at(-1)) return;   /* the stop is said once, above */
      for (const f of list ?? []) { const bad = span ? factFails(f, span, rec.roles, rec.msgs) : { want: JSON.stringify(f), got: "never got there" }; if (!bad) continue; if (handed && /^(life|hide):/.test(c.id) && needsDoing(f, span, rec.roles)) left = true;
      if (bad.rig) { add("RIG", "unsure", `${c.id}: ${label}: this couldn't be judged`, { ...bad, step: n }); continue; }
      add(c.check, handed && (!span || needsDoing(f, span, rec.roles)) ? "handed" : c.ruling ? "unsure" : "fault", `${c.id}: ${c.ruling ? "a ruling: " : ""}${label}: ${JSON.stringify(f).slice(0, 110)}`, { ...bad, step: n }); } };
    /* what the case itself couldn't do is no fault of the module's, but it is never silent */
    for (const e of [...(t.errors ?? []), ...t.items.map(x => x.error).filter(Boolean)]) add("RIG", "unsure", `${c.id}: ${where}: ${e.replace(/\d+/g, "#").slice(0, 90)}`, { got: e, step: n });
    if (t.auto === "stays") add("G-5", "fault", `${c.id}: ${where}: Auto finished its turn and didn't end it`, { step: n });
    for (const o of t.odd ?? []) add(c.check, "fault", `${c.id}: another save than the text's`, { ...o, step: n });
    /* a card drawn again shows Visioner's button once more though its work is done (applyOnCard says why): what counts is whether the press was still needed */
    const idle = (d, sp) => !!sp?.before && !(sp.events ?? []).length &&   /* it changed nothing at all, not only nothing the case names */ !!d.after?.length && d.after.every(f => !factFails(f, { ...sp, after: sp.before }, rec.roles, rec.msgs));
    for (const [k, d] of (def.do ?? []).entries()) if (d.gone && t.items[k]?.found && !idle(d, t.items[k].span)) add(c.check, "fault", `${c.id}: ${where}: the button "${d.press}" is still there`, { want: "no such button", got: "pressed", step: n });
    /* the hide round trip asks nothing of the GM (S-7): each press it needed is one left to them */
    if (/^hide:/.test(c.id)) for (const [k, d] of (def.do ?? []).entries()) if (d.as === "gm" && t.items[k]?.found && !idle(d, t.items[k].span)) add(c.check, "handed", `${c.id}: the GM had to press "${d.press}"`, { want: "no press", got: "1", step: n });
    /* the whole-turn judge, less what a script says better: a penalty or bonus it names itself, and what a plan stopped, or thought over again, on purpose left undone */
    const last = steps.at(-1), stop = def.refuse === "may" && last && (["manual", "stopped"].includes(last.state) || last.newRequest) ? last.i : Infinity, named = k => (def.after?.[k] ?? []).some(f => f.card && ("map" in f.card || "circumstance" in f.card));
    if (t.plan && !refused) for (const f of judgeCase(t.me)) if (!(c.skip ?? []).includes(f.check) && !(f.check === "G-13" && named(f.step)) && !(["G-3", "RIG"].includes(f.check) && f.step >= stop)) out.push({ ...f, sig: `${f.sig} (scripted)` });
    /* the dice: facts written for one degree say nothing about another, so the case ends here, but for what a roll's own numbers show */
    const off = rigged(rec, def, t);
    if (off) { add("RIG", "unsure", `${c.id}: ${where}: ${off.why}`, { want: off.want, got: off.got, step: n });
      for (const [k, list] of (def.after ?? []).entries()) { const S = steps.find(s => s.i === k); if (S) facts(list.filter(f => f.card && ("map" in f.card || "circumstance" in f.card)), spanOf(S), `${where}, step ${k + 1}`, gm(S)); } break; }
    facts(def.start, t.start, `${where}, as it starts`);
    if (t.missing) { add(def.refuse ? "RIG" : "K-10", def.refuse ? "unsure" : "fault", `${c.id}: not offered: ${t.missing}`, { want: "offered", got: "not in its packet", step: n }); break; }
    if (t.plan) {
      if (def.refuse === true && !refused) add(c.check, c.ruling ? "unsure" : "fault", `${c.id}: a plan that must be refused was accepted`, { want: "refused", got: t.plan.state, step: n });
      if (def.refuse === true && refused && def.why && t.plan.reason && !new RegExp(def.why, "i").test(t.plan.reason)) add(c.check, "unsure", `${c.id}: refused, but for something else`, { want: def.why, got: t.plan.reason, step: n });
      if (!def.refuse && refused) add(c.ruling ? c.check : "K-10", c.ruling ? "unsure" : "fault", `${c.id}: refused: ${String(t.plan.reason ?? "").replace(/\d+/g, "#").slice(0, 80)}`, { want: "accepted", got: t.plan.reason, step: n });
      if (refused && !t.plan.reason) add("K-9", "fault", `${c.id}: refused with no reason`, { step: n });
      if (refused && !def.refuse) break;   /* what follows was written for a turn that was played */
    }
    if (!refused) for (const [k, list] of (def.after ?? []).entries()) { const S = steps.find(s => s.i === k); if (list?.length && (S || def.refuse !== "may")) facts(list, S && spanOf(S), `${where}, step ${k + 1}`, gm(S) || (!S && steps.some(gm))); }
    for (const [k, d] of (def.do ?? []).entries()) facts(d.after, t.items[k]?.span, `${where}, ${k + 1}`);
    facts(def.end, t.end, `${where}, over the turn`, steps.some(gm)); facts(def.over, t.over, `${where}, once it is over`, steps.some(gm));
  }
  for (const f of oddWords(rec.msgs, rec.owed)) out.push({ ...f, creature: rec.creature });
  return out;
}

/** Did every die asked for come, and give the degree it was meant to? null, or the first that didn't. */
function rigged(rec, def, t) {
  const seen = span => cardsOf(span, rec.msgs), id = r => rec.roles[r], NO = "a die asked for never came", OTHER = "the die came and the degree is another";
  for (const S of t.me?.steps ?? []) { const w = def.want?.[S.i]; if (!w) continue; const m = seen(S).find(x => x.token === id(t.who) && ["attack-roll", "spell-attack-roll", "skill-check"].includes(x.type));
    if (m && m.outcome == null && m.type === "skill-check" && (!S.dice || (S.dice.draws ?? []).some(d => d.set))) continue;   /* a Hide's card says no degree, since it is rolled against each foe: the die came, and the facts say the rest */
    if (m && m.outcome !== w) return { why: (S.dice?.draws ?? []).some(d => d.set) || !S.dice ? OTHER : NO, want: `step ${S.i + 1}: ${w}`, got: m.outcome }; }
  for (const [k, d] of (def.do ?? []).entries()) if (d.power || d.hand) { const it = t.items[k], want = `${d.power ?? d.hand}${d.degree ? `: ${d.degree}` : ""}`; if (it?.error) return { why: NO, want, got: it.error }; if (!d.degree) continue;
      const m = seen(it?.span).find(x => ["skill-check", "perception-check"].includes(x.type) && x.token === id(t.who)); if (!m) return { why: NO, want, got: "no check rolled" }; /* Seek has no DC of its own, so its card says no degree: it is worked out from the total */
      const by = m.rolls?.[0]?.total - it.dc, got = m.outcome ?? (Number.isFinite(by) ? by >= 10 ? "criticalSuccess" : by >= 0 ? "success" : by > -10 ? "failure" : "criticalFailure" : null); if (got !== d.degree) return { why: OTHER, want, got }; }
    else if (d.strike) { const it = t.items[k], want = `an attack ${d.margin} over the AC`; if (it?.noFace) return { why: NO, want, got: it.noFace };
    if (it?.face && it.face.want !== it.face.got && !(d.flat < 11 && !seen(it.span).some(x => x.type === "attack-roll"))) return { why: NO, want: it.face.want, got: it.face.got };
    const m = seen(it?.span).find(x => x.type === "attack-roll" && x.token === id(t.who)); if (!m && d.flat < 11 && !it?.error) continue;   /* a failed flat check may rightly stop the attack */ if (!m) return { why: NO, want, got: it?.error ?? "no attack roll" }; const by = m.rolls[0].total - m.dc; if (by !== d.margin && !d.loose) return { why: "the die came and the sum is another", want, got: `${by} over` }; }
  /* on Auto the turn's own part and its end are two spans, by hand the end holds the rest too: every event of the three once */
  const events = [...new Map([t.start, t.end, t.over].flatMap(x => x?.events ?? []).map(e => [JSON.stringify(e), e])).values()], rolls = seen({ events }).filter(m => m.type === "saving-throw"), used = new Set();
  for (const s of t.saves ?? []) { const m = rolls.find(x => x.token === s.id && (x.dc ?? s.dc) === s.dc && !used.has(x)); if (!m) { if (s.asked && !rec.stall) return { why: NO, want: `a DC ${s.dc} save: ${s.degree}`, got: "no roll seen" }; continue; } used.add(m); /* the die gave what was meant and the hero's own ability made it better: the facts say whether that is right */ if (m.unadjusted === s.degree) continue; if (m.outcome !== s.degree && !rolls.some(x => x.token === s.id && x.dc === s.dc && !used.has(x) && x.outcome === s.degree)) return { why: OTHER, want: `a DC ${s.dc} save: ${s.degree}`, got: m.outcome }; }
  return null;
}

export { cardsOf };
