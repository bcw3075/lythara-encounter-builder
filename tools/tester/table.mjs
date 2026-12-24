/* One table from the saved whole fights (bench-out/<run>/<fight>-<n>.json): the baseline a later build is held against. Pure: the page reads the files and
   hands in the module's own scoreOf, so an old record is always counted by the newest card. */
const mid = (l, q) => { const s = l.filter(Number.isFinite).sort((a, b) => a - b); if (!s.length) return null; const i = (s.length - 1) * q, a = Math.floor(i); return Math.round((s[a] + ((s[a + 1] ?? s[a]) - s[a]) * (i - a)) * 10) / 10; };
const sum = l => l.reduce((n, x) => n + (Number.isFinite(x) ? x : 0), 0), round = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;
const DOWN = p => p.healthWord === "Down" || (p.conditions ?? []).some(c => /^(dying|unconscious|dead)/.test(c)), RETREAT = new Set(["hide", "sneak", "flee", "delay", "take-cover"]);

/** Acts to count, from what each monster was told and what it planned (a plan that was taken). Each: { act, fight, round, who }. */
export function acts(out) {
  const found = [], add = (act, p, more = "") => found.push({ act, fight: out.id, round: p.round, who: p.packet?.you?.name ?? "?", more });
  for (const p of Object.values(out.packets ?? {})) {
    const steps = p.plan?.steps ?? [], mind = p.packet?.mind?.pick?.mind ?? "", foes = p.packet?.perceived ?? [], reach = Math.max(5, ...(p.packet?.you?.strikes ?? []).filter(s => !s.range).map(s => s.reach ?? 5)); if (!steps.length) continue;
    if (mind === "mindless" && steps.some(s => RETREAT.has(s.do))) add("a Mindless monster hid, waited or drew back", p, steps.filter(s => RETREAT.has(s.do)).map(s => s.do).join());
    const down = steps.filter(s => s.do === "strike" && DOWN(foes.find(f => f.label === s.target) ?? {})), up = foes.filter(f => /^E/.test(f.label) && !DOWN(f) && f.distance <= reach);
    if (down.length && up.length) add(["mindless", "animal"].includes(mind) ? "struck a fallen foe with another in reach (allowed for this mind)" : "struck a fallen foe with another in reach", p, down.map(s => s.target).join());
    if (steps.every(s => s.do === "none") && foes.length) add("did nothing with a foe in sight", p);
  }
  return found;
}

/** outs: the files' contents. scoreOf: the module's. Answers one row per fight and one for all of them. */
export function table(outs, scoreOf) {
  const rows = outs.map(o => { const names = Object.fromEntries(Object.values(o.packets ?? {}).map(p => [p.who, p.packet?.you?.name])), s = scoreOf(o.record, o.fight ?? { round: o.rounds, turn: 0, current: null, order: [] }, { names }), t = s.turns.filter(x => !x.party && x.outcome !== "open"); return { o, s, t }; });
  const row = (id, l) => { const t = l.flatMap(x => x.t), sec = k => t.map(x => x.s?.[k]), uses = l.flatMap(x => Object.values(x.o.record?.apiUse ?? {})).filter(Boolean), whys = {}; for (const x of t) for (const r of x.refused) whys[r.reasonKey] = (whys[r.reasonKey] ?? 0) + 1;
    return { id, fights: l.length, rounds: sum(l.map(x => x.o.rounds)), ends: l.map(x => x.o.end).join("; "), turns: t.length, forced: t.filter(x => x.outcome === "forced").map(x => x.reason ?? "?"), plans: sum(t.map(x => x.plans)), refused: sum(t.map(x => x.refused.length)), why: whys, nudged: sum(t.map(x => x.nudged)), again: sum(t.map(x => x.replans.length)), againSame: t.flatMap(x => x.replans).filter(r => r.sameRest).length,
      toPlan: [mid(sec("toPlan"), .5), mid(sec("toPlan"), .95)], toEnd: [mid(sec("toEnd"), .5), mid(sec("toEnd"), .95)], thinking: mid(sec("thinking"), .5), handOver: mid(sec("handOver"), .5), module: mid(sec("module"), .5), runner: [mid(sec("runner"), .5), mid(sec("runner"), .95)], people: round(sum(sec("people")), 1), pause: mid(sec("pause"), .5), untimed: t.filter(x => x.s?.toEnd == null || x.s?.module == null).length,
      byHand: sum(t.map(x => x.byHand)), cost: round(sum(uses.map(u => u.cost))), costTurn: t.length ? round(sum(uses.map(u => u.cost)) / t.length, 4) : null, models: [...new Set(uses.map(u => u.model))].join(), stalls: l.flatMap(x => x.o.stalls ?? []).length, party: l.flatMap(x => x.o.party ?? []), acts: l.flatMap(x => acts(x.o)) }; };
  const ids = [...new Set(outs.map(o => o.id))]; return [...ids.map(id => row(id, rows.filter(x => x.o.id === id))), row("all", rows)];
}
