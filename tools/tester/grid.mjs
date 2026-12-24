/* Things that happen at a bad moment (table check T-8): each state a turn can be in against each event, a box each, in a short fight of its own. Every box is judged by the
   same five lines (judgeBox). A box whose state couldn't be reached is said so: it wasn't looked at. The world's reload and the active GM dropping out take
   this page with them, so they aren't here. */
export const STATES = ["asked", "planned", "mid", "save", "reaction", "refused", "handed"];
export const EVENTS = ["next", "delete-me", "delete-target", "drop-target", "change", "twice", "end", "reload"];
const LIVE = ["requested", "submitted", "running", "saves"];

/** box: { state, event, reached, before, after, events, msgs, reqs: { me: [states], also: ... }, turnOf, me, target, also, gone: [ids], errors, windows, askedNext, fight, from } */
export function judgeBox(b) {
  const out = [], add = (check, sig, f = {}) => out.push({ check, sev: "unsure", sig: `${b.state} x ${b.event}: ${sig}`, creature: b.creature, item: b.event, want: null, got: null, step: null, where: `grid/${b.state}/${b.event}`, ...f });
  if (!b.reached) return out; const cards = b.events.filter(e => e.k === "msg").map(e => ({ at: e.t, ...b.msgs[e.id] }));
  if (b.fight) for (const [id, l] of Object.entries(b.reqs)) if (id !== b.turnOf) for (const s of l) if (LIVE.includes(s)) add("I-1", `the turn of one who isn't on is still ${s}`, { got: s });
  /* its own turn, stuck: nothing runs any more and it says it does */
  if (b.fight) for (const s of b.reqs[b.turnOf] ?? []) if (["submitted", "running"].includes(s)) add("I-6", `its own turn hangs at ${s}`, { got: s });
  if (b.event === "change" && b.state === "planned" && b.steps?.[0] !== "stride") add("I-6", "a change to a waiting plan wasn't taken", { want: "stride", got: `${b.steps ?? "no plan"}: ${b.said ?? ""}` });
  if (b.open) add("I-4", "a reaction's question is still open on the player's page");
  const mine = cards.filter(m => m.type === "attack-roll" && m.token === b.me); if (mine.length > 1) add("I-2", "one Strike rolled more than once", { want: 1, got: mine.length });
  for (const id of new Set(b.events.filter(e => e.k === "hp" && e.now < e.was).map(e => e.token))) { const n = b.events.filter(e => e.k === "hp" && e.token === id && e.now < e.was && !e.bench).length - (b.event === "drop-target" && id === b.target ? 1 : 0); if (n > 1) add("I-2", "one step took hit points twice", { want: 1, got: n }); }
  for (const [id, n] of Object.entries([...cards.filter(m => m.type === "saving-throw").map(m => m.token), ...b.events.filter(e => e.k === "save").map(e => `${e.token} on its card`)].reduce((o, k) => ({ ...o, [k]: (o[k] ?? 0) + 1 }), {}))) if (n > 1) add("I-2", "one save rolled more than once", { want: 1, got: `${n}: ${id}` });
  for (const id of b.gone) if (cards.filter(m => m.at > b.from + 1500 && ["attack-roll", "damage-roll", "saving-throw"].includes(m.type) && (m.target === id || m.token === id)).filter((m, n, l) => !(b.event === "drop-target" && b.state === "mid" && m === l.find(x => x.type === "damage-roll"))).length) add("I-3", "something was still rolled for one that is gone or down");   /* the blow had already hit when it fell: its one damage roll is right */
  if (b.waited > 15000) add("I-6", "its turn ran on for more than 15 s", { want: 15000, got: b.waited });
  /* known and not the Runner's: PF2e's doubled roll, the art modules, Toolbelt 3.62.0 on a power with a recharge, Visioner on a fight that was just deleted */
  for (const [page, l] of Object.entries(b.errors ?? {})) for (const e of [...new Set((l ?? []).map(e => e.text).filter(t => !/Failed to parse damage formula|jb2a|Invalid Asset|reading 'filter'\)[^]*pf2e-toolbelt|Visioner \| Error checking AVS overrides/i.test(t)))].slice(0, 3)) add("I-4", `an error on the ${page} page: ${e.replace(/[A-Za-z0-9]{16}/g, "<id>").replace(/\d+/g, "#").slice(0, 90)}`, { got: e });
  for (const [page, l] of Object.entries(b.windows ?? {})) for (const w of l ?? []) if (w && !/calendar|resourceTracker|Monster Turns|Encounter Runner|Encounter Builder|History|Hero Point Handler/i.test(w)) add("I-4", `a window left open on the ${page} page: ${w.slice(0, 50)}`);
  if (["next", "delete-me"].includes(b.event) && !b.askedNext) add("I-5", "the next monster was never asked");
  return out;
}

export function attachGrid(B, H) {
  const { PLAYER, BRIDGE, api, W } = H, O = B.grid = { on: false, stop: false, boxes: [], findings: [], now: null, error: null }, until = async (f, ms) => { for (const end = Date.now() + ms; Date.now() < end; await H.sleep(100)) { H.guard(); if (O.stop) throw new Error("stopped"); const v = f(); if (v) return v; } return null; };
  /** A fight brought to one state. Answers what the event needs, or null. */
  async function reach(state) {
    const scamp = state === "save", c = { creature: scamp ? "Fire Scamp" : "Dire Wolf", at: { me: [6, 6], guard: scamp ? [7, 6] : [6, 8], caster: [14, 4], healer: [16, 4], sneak: [18, 4], champion: [20, 3] }, also: [["Dire Wolf", [3, 12], { run: true }]], pre: {} };
    const { m, T, also } = await H.setScene(c), me = m.id, target = T[0].id, second = also[0].id; await H.setHp(H.token(target).actor, 120); await H.quiet(300, 3000); await H.clearErrors(); H.tapeOn(); await B.ask(PLAYER, "play", { react: state === "reaction" ? "wait" : "pass", saves: false, foe: me });
    const x = { me, target, second, creature: c.creature, T: T.map(t => t.id) }; await H.begin([me, second, ...x.T]); const r = x.r = await H.asked(me, null); if (!r.packet) return { ...x, why: r.note ?? r.state }; const foe = Object.entries(r.labels ?? {}).find(([, id]) => id === target)?.[0], you = r.packet.you, now = () => H.latest(me);
    const strike = [{ do: "strike", item: you.strikes[0].id, target: foe, why: "test" }]; x.other = [{ do: "stride", to: [9, 9], why: "test" }]; const take = async s => (await H.submit(r, s))?.state === "ready", press = () => { api.fight.doIt(H.fight(), now().id).catch(e => { x.pressError = e.message; }); };
    if (state === "asked") return { ...x, reached: true };
    if (state === "refused") { const a = await H.submit(r, [{ do: "stride", to: [28, 18], why: "test" }]); return { ...x, reached: a?.state !== "ready", why: a?.state }; }
    if (state === "handed") { await H.giveUp(r.id); return { ...x, reached: now()?.state === "manual", why: now()?.state }; }
    if (state === "save") { const a = you.abilities.find(q => q.area && q.bestAims?.length), b = a?.bestAims[0]; if (!a) return { ...x, why: "no area offered" }; if (!await take([{ do: "ability", item: a.id, ...(b.at ? { at: b.at } : {}), ...(b.toward ? { toward: b.toward } : {}), why: "test" }])) return { ...x, why: "refused" }; press(); return { ...x, reached: !!await until(() => now()?.state === "saves", 25000), why: now()?.state }; }
    if (state === "reaction") { if (!await take([{ do: "stride", to: [11, 2], why: "test" }])) return { ...x, why: "refused" }; press(); let seen = false; for (let n = 0; n < 20 && !seen; n++) { await H.sleep(700); seen = await B.ask(PLAYER, "waiting"); } return { ...x, reached: seen, why: now()?.state }; }
    if (!await take(strike)) return { ...x, why: "refused" }; if (state === "planned") return { ...x, reached: true };
    await B.ask(BRIDGE, "arm", { q: { attack: [15] } }); press(); return { ...x, reached: !!await until(() => H.since(0).some(e => e.k === "msg" && game.messages.get(e.id)?.flags?.pf2e?.context?.type === "attack-roll"), 20000), why: now()?.state };
  }
  async function fire(event, state, x) {
    const id = H.latest(x.me)?.id, f = H.fight(), gone = [];
    try {
      if (event === "next") await f.nextTurn(); else if (event === "delete-me") { gone.push(x.me); await H.token(x.me).delete(); } else if (event === "delete-target") { gone.push(x.target); await H.token(x.target).delete(); }
      else if (event === "drop-target") { gone.push(x.target); const a = H.token(x.target).actor.system.attributes.hp; await H.hurt(H.token(x.target), a.value + (a.temp || 0), "slashing"); }
      else if (event === "change") await api.fight.changePlan(f, id, x.other); else if (event === "end") await f.delete({ "lythara-encounter-builder": { asked: true } });
      else if (event === "twice") { const go = state === "save" ? () => api.fight.rollFor(f, id, H.latest(x.me)?.log?.[0]?.waiting?.[0] ?? x.target) : () => api.fight.doIt(f, id); const a = go(); await H.sleep(50); const b = go(); for (const p of [a, b]) await Promise.resolve(p).catch(e => { x.said = e.message; }); }
      else if (event === "reload") { const u = game.users.getName(BRIDGE); await B.ask(BRIDGE, "reload"); B.bare = true; await until(() => !u.active, 15000); if (!await until(() => u.active, 60000)) throw new Error("the Runner's page didn't come back"); await H.sleep(12000); }
    } catch (e) { x.said = e.message; }   /* a refusal in words is an answer: kept, not judged */
    /* only a change and a second press may be refused in words; anything else that threw is an event that never happened */
    x.failed = x.said && (!["change", "twice"].includes(event) || /is not a function|Cannot read|undefined|didn't answer/.test(x.said)) ? `the event itself failed: ${x.said}` : null;
    return gone;
  }
  async function box(state, event) {
    const rec = { state, event, started: Date.now(), msgs: {}, gone: [], reqs: {}, events: [] }; if (H.fight()) await H.endFight();
    let x; try { x = await reach(state); } catch (e) { if (e.message === "stopped" || e.guard) throw e; x = { why: e.message }; }
    Object.assign(rec, { reached: !!x.reached, why: x.reached ? null : x.why ?? "not reached", creature: x.creature, me: x.me, target: x.target });
    if (x.reached) { rec.before = H.snap(); rec.from = Date.now(); rec.gone = await fire(event, state, x); rec.said = x.said ?? x.pressError ?? null;
      if (x.failed) Object.assign(rec, { reached: false, why: x.failed });
      if (["next", "delete-me"].includes(event)) rec.askedNext = !!await until(() => { const q = H.latest(x.second); return q && (q.packet || q.note); }, 25000); await H.quiet(2500, 30000);
      /* a save rolled on a card can take 12 s with nothing to show for it: only a turn still running long after that hangs */
      if (state !== "reaction" && H.fight() && H.now() === x.me && ["running", "submitted"].includes(H.latest(x.me)?.state)) { const t0 = Date.now(); await until(() => !H.fight() || !["running", "submitted"].includes(H.latest(x.me)?.state), 30000); rec.waited = Date.now() - t0; await H.quiet(1500, 15000); }
      /* the question to the player: where the turn is still on it is answered now, and what follows is waited for; where it is over, an open one is a fault */
      if (state === "reaction" && await B.ask(PLAYER, "waiting")) { if (H.fight() && H.now() === x.me) { await B.ask(PLAYER, "play", { react: "pass", saves: false }); await until(() => !["running", "submitted"].includes(H.latest(x.me)?.state), 30000); await H.quiet(2500, 30000); } rec.open = await B.ask(PLAYER, "waiting"); }
      rec.steps = (H.latest(x.me)?.steps ?? []).map(s => s.do);       rec.after = H.snap(); rec.fight = !!H.fight(); rec.turnOf = H.now(); for (const id of [x.me, x.second]) rec.reqs[id] = H.reqsOf(id).filter(r => !r.reaction).map(r => r.state); rec.end = plain(H.latest(x.me)?.state); rec.note = H.latest(x.me)?.note ?? null; rec.events = H.since(0); H.keepCards(rec, rec.events);
      rec.errors = { gm: B.errors.splice(0), bridge: await B.ask(BRIDGE, "errors").catch(() => []), player: await B.ask(PLAYER, "errors").catch(() => []) }; rec.windows = { gm: B.answerNow("windows"), bridge: await B.ask(BRIDGE, "windows").catch(() => []) }; }
    if (x.failed) rec.reached = false;
    await B.ask(PLAYER, "play", { react: "pass", saves: true }).catch(() => {}); await H.sleep(600); const ids = H.since(0).filter(e => e.k === "msg").map(e => e.id); H.tapeOff(); if (H.fight()) await H.endFight(); await B.ask(PLAYER, "shut").catch(() => {}); await B.ask(BRIDGE, "shut").catch(() => {}); await H.sweep(ids);
    rec.findings = judgeBox(rec); rec.ms = Date.now() - rec.started; return rec;
  }
  const plain = v => JSON.parse(JSON.stringify(v ?? null));
  /** Every box, or those named "state/event"; the Runner's page reloading comes last, since the tester is gone from that page after it (boot it again). */
  O.run = async ({ runId = `grid-${Date.now().toString(36)}`, only = null, reload = false } = {}) => {
    if (B.busy()) return "already running"; H.guard(); Object.assign(O, { on: true, stop: false, boxes: [], findings: [], error: null, runId, started: Date.now() }); Object.assign(W, { stop: false, runId, dir: null, groups: {}, handed: {}, stalls: [] });
    const list = EVENTS.filter(e => e !== "reload" || reload).flatMap(e => STATES.map(s => [s, e])).filter(([s, e]) => !(e === "twice" && ["asked", "refused", "handed", "reaction"].includes(s)) && (!only || new RegExp(only).test(`${s}/${e}`)));
    try { await B.show(); await B.dialogs(false); for (const [s, e] of list) { if (O.stop) return "stopped"; O.now = `${s}/${e}`; O.beat = Date.now(); const rec = await box(s, e); O.last = rec; O.boxes.push({ box: O.now, reached: rec.reached, why: rec.why, said: rec.said, end: rec.end, note: rec.note, faults: rec.findings.length, ms: rec.ms }); B.book.count("T-8", rec.reached ? { boxes: 1 } : { "boxes not reached": 1 }); for (const f of rec.findings) { H.handled(f); O.findings.push(f); B.book.add(f, ["T-8"]); if (rec.findings[0] === f) await H.upload(`${s}-${e}.json`, rec).catch(() => {}); } await H.upload("state.json", { runId, boxes: O.boxes, findings: O.findings, report: B.book.out() }).catch(() => {}); }
      return "finished"; } catch (e) { O.error = e.message; return e.message; } finally { await H.endFight().catch(() => {}); await H.rest().catch(() => {}); await B.dialogs(true).catch(() => {}); O.on = false; await H.upload("state.json", { runId, boxes: O.boxes, findings: O.findings }).catch(() => {}); }
  };
  /** One state, held still for a picture (T-10); `rest` ends it. */
  O.pose = async state => { if (B.busy()) return "already running"; await B.show(); await B.dialogs(false); const x = await reach(state); return { reached: !!x.reached, why: x.why ?? null, state: H.latest(x.me)?.state ?? null }; };
  O.rest = async () => { await B.ask(PLAYER, "play", { react: "pass", saves: true }).catch(() => {}); await H.sleep(800); const ids = H.since(0).filter(e => e.k === "msg").map(e => e.id); H.tapeOff(); await H.endFight(); await H.sweep(ids); await H.rest(); await B.dialogs(true); };
  O.status = () => ({ on: O.on, now: O.now, done: O.boxes.length, findings: O.findings.length, error: O.error, beat: O.beat ? Math.round((Date.now() - O.beat) / 1000) : null });
}
