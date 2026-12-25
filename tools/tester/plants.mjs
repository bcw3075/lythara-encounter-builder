/* Faults put into a whole fight on purpose, in the world itself, to prove that the judge sees each kind (bouts.mjs, `plants`). Each fires once, at the first turn
   it fits, and says which check must raise it there. A check stays "unsure" (ledger.mjs, UNPROVEN) until its own was caught. */
export const PLANTS = {
  bystander: { at: "step", check: "G-1", sig: "bystander's hit points", what: "somebody who isn't in it loses 3 hit points in the middle of a step" },
  extra: { at: "step", check: "G-2", sig: "damage isn't what was rolled", what: "the target of a hit loses 3 more than was rolled" },
  speaker: { at: "step", check: "G-7", sig: "roll made by someone else", what: "a second attack card, in another creature's name" },
  frightened: { at: "edge", check: "C-2", sig: "frightened didn't go down", what: "frightened is put back up as its bearer's turn ends" },
  shield: { at: "edge", check: "C-9e", sig: "shield is still raised", what: "a raised shield is raised again as its bearer's turn begins" },
  burn: { at: "edge", check: "C-6", sig: "done twice", what: "persistent damage is done a second time" },
  stunned: { at: "edge", check: "C-5e", sig: "stunned isn't paid", what: "stunned 1 is put back once its bearer's turn has paid it" },
  far: { at: "edge", check: "L-0", sig: "sickened changed between turns", what: "somebody far off is suddenly sickened between two turns" },
  grip: { at: "edge", check: "C-3b", sig: "outlasts the end of the gripper's next turn", what: "a grab that has just run out is put back on" },
  lasting: { at: "edge", check: "L-1", sig: "bench-lasting never ended", late: true, what: "an effect of 1 round whose clock starts far in the future, so it never ends" },
  venom: { at: "edge", check: "C-7", sig: "stage doesn't follow its save", what: "a venom is moved one stage off once its victim's save has moved it (fights: venom)" },
  hang: { at: "step", check: "G-5", sig: "never ended|still running|the turn hung", what: "a step that is done says it still runs" },
  big: { at: "edge", check: "G-6", sig: "too large", late: true, what: "300,000 letters are written into the fight's record" },
  unowed: { at: "turn", check: "OW-1", sig: "isn't on the list of what is owed", what: "the record of a step handed back is taken off the list" }
};
const GOING = ["submitted", "ready", "running", "saves"];
const gone = () => foundry.data.operators.ForcedDeletion.create();
export function planter(kinds, H) {
  const left = new Set(kinds ?? []), done = []; let heavy = 0; const note = (kind, turn, more = {}) => { left.delete(kind); done.push({ kind, turn, check: PLANTS[kind].check, ...more }); }, lose = (id, n) => { const a = H.token(id).actor, h = a.system.attributes.hp; return h.temp >= n ? a.update({ "system.attributes.hp.temp": h.temp - n }) : a.update({ "system.attributes.hp.value": h.value - n }); };
  const wait = async (f, ms = 12000) => { for (let t = 0; t < ms; t += 50) { const v = f(); if (v) return v; await H.sleep(50); } return null; }, one = k => left.has(k) ? k : null;
  const hits = (f, d) => !!PLANTS[d.kind] && f.check === d.check && (PLANTS[d.kind].late ? f.turn >= d.turn : f.turn === d.turn) && new RegExp(PLANTS[d.kind].sig, "i").test(f.sig) && (!d.token || !f.token || f.token === d.token);
  /* the step's end is hidden: the request says "running" again the moment it is done */
  const hang = async (n, id, ms) => { const was = JSON.stringify(H.request(id)?.pos ?? 0); if (!await wait(() => { const q = H.request(id); return q && (JSON.stringify(q.pos ?? 0) !== was && q.state !== "running" || !["ready", "running", "submitted", "saves"].includes(q.state)); }, ms)) return; await H.fight()?.update({ [`${H.reqPath(id)}.state`]: "running" }); note("hang", n); };
  /* a venom whose save is due as this turn ends: once the save has moved it, its stage is moved one more */
  const venomOff = async (n, id) => { const a = H.token(id)?.actor, own = "angel-conditions-manager", all = a?.itemTypes.effect.filter(x => x.flags?.[own]?.affliction?.turns?.left != null) ?? [], e = all.length === 1 && all[0].flags[own].affliction.turns.left <= 1 ? all[0] : null; if (!e) return;
    const now = () => a.items.get(e.id)?.flags[own].affliction ?? null, was = now()?.stage; /* first its clock runs out, then it asks: only the stage says the save has moved it */ await wait(() => now()?.stage !== was); await H.sleep(400); const f = now(); if (!(f?.stage > 0) || f.stage === was) return;
    await a.items.get(e.id).update({ [`flags.${own}.affliction.stage`]: f.stage > 1 ? f.stage - 1 : f.stage + 1 }); note("venom", n, { token: id }); };
  const safe = (kind, f) => async (n, ...a) => { try { return await f(n, ...a); } catch (e) { done.push({ kind, turn: n, error: e.message }); } };   /* a plant that fails is noted and costs no fight */
  /* the plants at a change of turn; the venom's runs beside them */
  const other = async (n, set, next, P, up) => { const from = H.mark();
      if (heavy) { /* until a round has ended with it, so the record's size is read too */ if (H.round() > heavy) { heavy = 0; await H.fight()?.update({ [`${H.flagPath}.bench`]: gone() }); } } else if (one("big")) { await H.fight().update({ [`${H.flagPath}.bench`]: "x".repeat(300000) }); heavy = H.round(); note("big", n); }
      if (one("lasting")) { const token = P.find(x => x !== next) ?? P[0], [e] = await H.token(token).actor.createEmbeddedDocuments("Item", [{ type: "effect", name: "Bench lasting", img: "icons/svg/clockwork.svg", system: { slug: "bench-lasting", duration: { value: 1, unit: "rounds", expiry: "turn-start", sustained: false }, start: { value: game.time.worldTime, initiative: null } } }]);
        if (e) { await e.update({ "system.start.value": game.time.worldTime + 86400 }); /* PF2e writes its own start as an effect is made */ note("lasting", n, { token }); } }
      if (left.has("grip")) { const held = P.filter(x => H.token(x)?.actor.hasCondition("grabbed")); if (held.length) { let gone = null; for (let t = 0; t < 2500 && !gone; t += 50) { gone = H.since(from).find(e => e.k === "item-" && e.slug === "grabbed" && held.includes(e.token)); if (!gone) await H.sleep(50); } if (gone && !H.token(gone.token).actor.hasCondition("grabbed")) { await H.token(gone.token).actor.increaseCondition("grabbed"); note("grip", n, { token: gone.token }); } } }
      if (set?.kind === "frightened") { if (!await wait(() => H.since(from).some(e => e.k === "item~" && e.token === set.who && e.slug === "frightened" && e.value === 1))) return; await H.token(set.who).actor.increaseCondition("frightened", { value: 2 }); return note("frightened", n, { token: set.who }); }
      if (set?.kind === "stunned") { const a = H.token(set.who).actor; if (!await wait(() => H.now() === set.who && !a.hasCondition("stunned"))) return; await a.increaseCondition("stunned", { value: 1 }); return note("stunned", n, { token: set.who }); }
      if (set?.kind === "burn") { if (!await wait(() => H.since(from).some(e => e.k === "hp" && e.token === set.who && e.now < e.was))) return; await H.sleep(300); await lose(set.who, 2); return note("burn", n, { token: set.who }); }
      /* the effect itself, put on once the turn has changed: the action would lower a shield that is up */
      if (up && one("shield")) { const a = H.token(next).actor, e = a.itemTypes.effect.find(x => x.slug === "effect-raise-a-shield")?.toObject(); if (!e || !await wait(() => H.now() === next && !a.itemTypes.effect.some(x => x.slug === "effect-raise-a-shield"))) return; delete e._id; await a.createEmbeddedDocuments("Item", [e]); return note("shield", n, { token: next }); }
      if (!up && one("far")) { const id = P.find(x => x !== next && x !== H.now() && !H.token(x).actor.hasCondition("sickened")); await H.token(id).actor.increaseCondition("sickened", { value: 1 }); note("far", n, { token: id }); } };
  return { done, left: () => [...left],
    /* the fault of a hit needs a hit: the first Strike planned is made one */
    wish: (steps, want) => { const i = steps.findIndex(x => x.do === "strike"); if (left.has("extra") && i >= 0) want[i] = "success"; return want; },
    /* before a turn's list of what is owed is read: the record of one step handed back goes */
    owed: safe("unowed", async (n, turn) => { if (!one("unowed")) return; const back = turn.subs.flatMap(s => s.steps).filter(S => S.req && (["manual", "stopped"].includes(S.state) || S.claim?.left || (S.step?.mode === "card" && S.claim?.posted && !S.claim?.aura))), S = back.find(x => Object.values(H.owed() ?? {}).some(o => o?.r === x.req && o.i === x.i)); if (!S) return;
      const keys = Object.entries(H.owed()).filter(([, o]) => o?.r === S.req && o.i === S.i).map(([k]) => k); await H.fight().update(Object.fromEntries(keys.map(k => [`${H.flagPath}.turns.owed.${k}`, gone()]))); note("unowed", n); }),
    /* beside a step that is being pressed: one plant a turn, so each is seen alone */
    step(n, sub, P, id) { if (one("hang") && n > 6) return hang(n, id, sub.case.free ? 60000 : 12000).catch(e => done.push({ kind: "hang", turn: n, error: e.message })); const s = sub.case.steps, strike = s.find(x => x.do === "strike"), t = sub.labels?.[strike?.target], from = H.mark(), auto = !!sub.case.free; let kind = !strike || !t ? null : auto ? [...left].find(k => ["extra", "speaker", "bystander"].includes(k)) ?? null : sub.case.want[s.indexOf(strike)] === "success" ? one("extra") ?? one("speaker") : one("speaker") ?? one("bystander"); if (!kind) return Promise.resolve();
      return (async () => { const cardOf = type => H.since(from).filter(e => e.k === "msg").map(e => game.messages.get(e.id)).find(m => m?.flags?.pf2e?.context?.type === type && (!auto || m.speaker?.token === sub.me));
        /* on Auto the dice fall as they fall: what fits the first Strike is planted beside it */
        if (auto) { const m = await wait(() => cardOf("attack-roll") ?? ((H.now() !== sub.me || !GOING.includes(H.request(id)?.state)) && "over"), 60000); if (!m || m === "over") return; const hit = ["success", "criticalSuccess"].includes(m.flags.pf2e.context.outcome); kind = hit ? one("extra") ?? one("speaker") ?? one("bystander") : one("bystander") ?? one("speaker"); if (!kind) return; }
        if (kind === "extra") { if (!await wait(() => H.since(from).some(e => e.k === "hp" && e.token === t))) return; await lose(t, 3); }
        else { const m = await wait(() => cardOf("attack-roll")); if (!m) return; const other = P.find(id => id !== t); if (kind === "bystander") await lose(other, 3); else { const o = m.toObject(); delete o._id; await ChatMessage.create({ ...o, speaker: { ...o.speaker, token: other, actor: H.token(other).actorId, alias: "Bench" } }); } }
        note(kind, n); })().catch(e => done.push({ kind, turn: n, error: e.message })); },
    /* something that has to be there before the turn ends */
    async ready(n, who, side, next) { if (side === "party" && one("stunned") && !H.token(next)?.actor.hasCondition("stunned")) { await H.token(next).actor.increaseCondition("stunned", { value: 1 }); return { kind: "stunned", who: next }; } if (side !== "monster") return null; const a = H.token(who)?.actor; if (one("frightened")) { await a.increaseCondition("frightened", { value: 2 }); return { kind: "frightened", who }; } if (one("burn")) { await a.createEmbeddedDocuments("Item", [{ ...game.pf2e.ConditionManager.getCondition("persistent-damage").toObject(), system: { ...game.pf2e.ConditionManager.getCondition("persistent-damage").toObject().system, persistent: { formula: "1", damageType: "fire", dc: 15 } } }]); return { kind: "burn", who }; } return null; },
    edge: (n, ...a) => { const off = one("venom") ? safe("venom", venomOff)(n, H.now()) : null; return Promise.all([safe("edge", other)(n, ...a), off]); },
    /* what was planted against what was raised: caught when its own check raised something on that turn */
    result: findings => done.map(d => ({ ...d, caught: !d.error && findings.some(f => hits(f, d)), also: [...new Set(findings.filter(f => f.turn === d.turn && !hits(f, d)).map(f => `${f.check}: ${f.sig}`))] })) };
}
/** The judge's checks no planted fault has been written for: a report says so. */
export const UNPLANTED = ["G-4", "G-6b", "P-5", "P-8", "P-9", "C-9", "G-6 (cards in a turn)", "L-0 on hit points"];
