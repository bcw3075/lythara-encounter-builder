/* Faults put into a whole fight on purpose, in the world itself, to prove that the judge sees each kind (bouts.mjs, `plants`). Each fires once, at the first turn
   it fits, and says which check must raise it there. A check stays "unsure" (ledger.mjs, UNPROVEN) until its own was caught. */
export const PLANTS = {
  bystander: { at: "step", check: "G-1", what: "somebody who isn't in it loses 3 hit points in the middle of a step" },
  extra: { at: "step", check: "G-2", what: "the target of a hit loses 3 more than was rolled" },
  speaker: { at: "step", check: "G-7", what: "a second attack card, in another creature's name" },
  frightened: { at: "edge", check: "C-2", what: "frightened is put back up as its bearer's turn ends" },
  shield: { at: "edge", check: "C-9", what: "a raised shield is raised again as its bearer's turn begins" },
  burn: { at: "edge", check: "C-6", what: "persistent damage is done a second time" },
  far: { at: "edge", check: "L-0", what: "somebody far off is suddenly sickened between two turns" }
};
export function planter(kinds, H) {
  const left = new Set(kinds ?? []), done = [], note = (kind, turn, more = {}) => { left.delete(kind); done.push({ kind, turn, check: PLANTS[kind].check, ...more }); }, lose = (id, n) => { const a = H.token(id).actor, h = a.system.attributes.hp; return h.temp >= n ? a.update({ "system.attributes.hp.temp": h.temp - n }) : a.update({ "system.attributes.hp.value": h.value - n }); };
  const wait = async f => { for (let t = 0; t < 12000; t += 50) { const v = f(); if (v) return v; await H.sleep(50); } return null; }, one = k => left.has(k) ? k : null;
  return { done, left: () => [...left],
    /* beside a step that is being pressed: one plant a turn, so each is seen alone */
    step(n, sub, P) { const s = sub.case.steps, strike = s.find(x => x.do === "strike"), t = sub.labels?.[strike?.target], from = H.mark(), kind = !strike || !t ? null : sub.case.want[s.indexOf(strike)] === "success" ? one("extra") ?? one("speaker") : one("speaker") ?? one("bystander"); if (!kind) return Promise.resolve();
      return (async () => { const cardOf = type => H.since(from).filter(e => e.k === "msg").map(e => game.messages.get(e.id)).find(m => m?.flags?.pf2e?.context?.type === type);
        if (kind === "extra") { if (!await wait(() => H.since(from).some(e => e.k === "hp" && e.token === t))) return; await lose(t, 3); }
        else { const m = await wait(() => cardOf("attack-roll")); if (!m) return; const other = P.find(id => id !== t); if (kind === "bystander") await lose(other, 3); else { const o = m.toObject(); delete o._id; await ChatMessage.create({ ...o, speaker: { ...o.speaker, token: other, actor: H.token(other).actorId, alias: "Bench" } }); } }
        note(kind, n); })().catch(e => done.push({ kind, turn: n, error: e.message })); },
    /* something that has to be there before the turn ends */
    async ready(n, who, side) { if (side !== "monster") return null; const a = H.token(who)?.actor; if (one("frightened")) { await a.increaseCondition("frightened", { value: 2 }); return { kind: "frightened", who }; } if (one("burn")) { await a.createEmbeddedDocuments("Item", [{ ...game.pf2e.ConditionManager.getCondition("persistent-damage").toObject(), system: { ...game.pf2e.ConditionManager.getCondition("persistent-damage").toObject().system, persistent: { formula: "1", damageType: "fire", dc: 15 } } }]); return { kind: "burn", who }; } return null; },
    async edge(n, set, next, P, up) { const from = H.mark();
      if (set?.kind === "frightened") { await wait(() => H.since(0).some(e => e.k === "item~" && e.token === set.who && e.slug === "frightened" && e.value === 1)); await H.token(set.who).actor.increaseCondition("frightened", { value: 2 }); return note("frightened", n); }
      if (set?.kind === "burn") { await wait(() => H.since(from).some(e => e.k === "hp" && e.token === set.who)); await H.sleep(300); await lose(set.who, 2); return note("burn", n); }
      if (up && one("shield")) { await H.sleep(700); await game.pf2e.actions.raiseAShield({ actors: [H.token(next).actor] }); return note("shield", n); }
      if (one("far")) { const id = P.find(x => x !== next); await H.token(id).actor.increaseCondition("sickened", { value: 1 }); note("far", n); } },
    /* what was planted against what was raised: caught when its own check raised something on that turn */
    result: findings => done.map(d => ({ ...d, caught: !d.error && findings.some(f => f.check === d.check && f.turn === d.turn), also: [...new Set(findings.filter(f => f.turn === d.turn && f.check !== d.check).map(f => `${f.check}: ${f.sig}`))] })) };
}
