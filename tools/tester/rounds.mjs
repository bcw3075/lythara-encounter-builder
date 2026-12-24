/* Runs a scripted case (scripts.mjs) on the bench's board: several turns, the monster's planned through the module, everyone else's made the way a table
   makes them (a player's own Strike from their page, a token moved, damage applied by the GM). It only does and records; judge.mjs judges.
   H: what host.mjs shares (the board, snapshots, the tape, one planned turn), so this file has no Foundry call of its own and is tested in node. */
import { faceFor, mapOf } from "./rules.mjs";
import { judgeScript } from "./judge.mjs";
import { SCRIPTS } from "./scripts.mjs";

const PARTY = ["guard", "healer", "caster", "sneak", "champion"], plain = s => String(s ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** The packet's own id for a Strike, power or spell named in a script. */
export const idIn = (you, name) => { const all = [...(you?.strikes ?? []), ...(you?.abilities ?? []), ...(you?.spells ?? [])]; return (all.find(x => x.id === name) ?? all.find(x => plain(x.name) === name) ?? all.find(x => plain(x.name).startsWith(`${name}-`)))?.id ?? null; };

export function attachRounds(B, H) {
  const { PLAYER, BRIDGE } = H;
  /** One scripted case, from its first turn to its last. */
  async function play(c) {
    const rec = { id: `${c.creature}/${c.id}`, creature: c.creature, case: c, turns: [], msgs: {}, roles: {} };
    const { m, T, also } = await H.setScene(c), R = rec.roles; R.me = m.id; T.forEach((t, n) => { R[PARTY[n]] = t.id; }); also.forEach((t, n) => { R[`also${n + 1}`] = t.id; });
    const tok = r => { const t = H.token(R[r]); if (!t) throw new Error(`${r} isn't on the map`); return t; };
    for (const [r, list] of Object.entries(c.pre ?? {})) if (R[r]) await H.give(tok(r).actor, list);
    for (const [r, hp] of Object.entries(c.pre?.hp ?? {})) await H.setHp(tok(r).actor, hp);
    await H.quiet(300, 3000); await H.clearErrors(); H.tapeOn(); await B.ask(PLAYER, "play", { react: c.react ?? "pass", saves: false, foe: m.id });
    const offers = new Map(), look = () => { for (const o of H.offers()) if (!offers.has(o.id)) offers.set(o.id, { ...o, at: H.mark() }); };
    const open = () => ({ before: H.snap(), from: H.mark() });
    const shut = s => { look(); const events = H.since(s.from); H.keepCards(rec, events); return { before: s.before, after: H.snap(), events, offers: [...offers.values()].filter(o => o.at >= s.from && !s.known?.has(o.id)) }; };
    const span = () => ({ ...open(), known: new Set(offers.keys()) });
    /* a save's face for the degree asked, on whichever page rolls it */
    const armSaves = async saves => { const f = Object.entries(saves ?? {}).map(([r, s]) => faceFor(s.degree, tok(r).actor.saves?.[s.type]?.mod ?? 0, s.dc)).filter(x => x != null); if (!f.length) return; B.q = { "*": [...f] }; B.stage = null; for (const p of [BRIDGE, PLAYER]) await B.ask(p, "arm", { q: { "*": [...f] } }); };
    const disarm = async () => { B.q = {}; for (const p of [BRIDGE, PLAYER]) await B.ask(p, "arm", { q: {} }); };
    const order = [...new Set([...c.turns.map(t => t.who), "me", ...PARTY, ...also.map((_, n) => `also${n + 1}`)])];
    try {
      for (const [n, def] of c.turns.entries()) {
        const turn = { who: def.who, items: [] }, id = R[def.who], at = span(); rec.turns.push(turn); const old = H.latest(id)?.id ?? null;
        if (n === 0) { await armSaves(def.startSaves); await H.begin(order.map(r => R[r])); }
        else for (let k = 0; ; k++) { if (k > 2 * order.length) throw new Error(`${def.who}'s turn never came`); const next = H.nextUp(); if (next === id) await armSaves(def.startSaves); await H.next(); if (H.now() === id) break; }
        const planned = H.planned(id) && (def.steps || def.start); let r = null;
        if (planned) { r = await H.asked(id, old); if (n === 0) rec.first = H.snap(); }
        await H.quiet(700); turn.start = shut(at); if (def.startSaves) await disarm();
        const whole = span();
        if (def.steps) await monster(rec, turn, def, r, c, R); else for (const d of def.do ?? []) turn.items.push(await act(d, def, tok, span, shut));
        await H.quiet(500); turn.end = shut(whole);
        /* a turn played otherwise than written: nothing after it means anything */
        if (turn.missing ? !def.refuse : turn.plan && turn.plan.state !== "ready" && !def.refuse) break;
      }
    } catch (e) { if (e.message === "stopped") throw e; rec.stall = e.message; await disarm().catch(() => {}); }
    await H.finish(rec); return rec;
  }

  /** The monster's own turn: the steps as written, handed in as a thinker's plan. */
  async function monster(rec, turn, def, r, c, R) {
    const you = r?.packet?.you; if (!you) { turn.missing = `a turn to plan (${r?.note ?? r?.state ?? "nothing asked"})`; return; }
    const lab = r.labels ?? {}, named = v => { const id = R[v.slice(1)]; return id === R[def.who] ? you.label : Object.entries(lab).find(([, x]) => x === id)?.[0] ?? null; }; let miss = null;
    const steps = def.steps.map(s => { const o = { ...s, why: "test" };
      for (const k of ["item", "strike"]) if (typeof o[k] === "string") { const id = idIn(you, o[k]); if (!id) miss ??= o[k]; else o[k] = id; }
      if (typeof o.target === "string" && o.target.startsWith("$")) { const l = named(o.target); if (!l) miss ??= `${o.target.slice(1)} as a target`; o.target = l; } return o; });
    if (miss) { turn.missing = miss; return; }
    const sub = turn.me = H.subRecord(rec, r, R[def.who], { id: c.id, board: "open", steps: def.steps, want: def.want ?? [], pre: {}, saves: Object.fromEntries(Object.entries(def.saves ?? {}).map(([k, s]) => [R[k], s])) });
    const ans = await H.submit(r, steps); turn.plan = { state: ans.state, reason: ans.reason ?? null }; sub.answer = ans; if (ans.state !== "ready") return;
    await H.runSteps(sub, R[def.who], R.guard);
  }

  /** One thing somebody else does. */
  async function act(d, def, tok, span, shut) {
    const s = span(), out = {}, who = tok(d.on ?? def.who);
    if (d.strike) {
      const me = tok(def.who), foe = tok(d.at ?? "me"), S = me.actor.system.actions.find(a => a.type === "strike" && a.slug === d.strike), n = d.n ?? 0; if (!S) throw new Error(`${def.who} has no ${d.strike}`);
      const face = H.ac(foe) + d.margin - (S.totalModifier + mapOf(n, H.agile(S)));
      if (face < 2 || face > 19) out.noFace = `the die would have to show ${face}`;   /* a natural 1 or 20 moves the degree by itself */
      else { await B.ask(PLAYER, "arm", { q: { "*": [face] } }); const hit = await B.ask(PLAYER, "strike", { who: me.id, foe: foe.id, slug: d.strike, n, only: !d.apply }, 25000).catch(e => { out.error = e.message; }); await B.ask(PLAYER, "arm", { q: {} });
        if (d.apply && hit?.damage) await H.applyCard(foe, hit); }
    } else if (d.move) await H.move(who, d.move);
    else if (d.hurt != null) await H.hurt(who, d.hurt === "all" ? who.actor.system.attributes.hp.value : d.hurt, d.type ?? "slashing");
    else if (d.give) await H.give(who.actor, d.give);
    else if (d.take) for (const x of d.take) await who.actor.decreaseCondition(x, { forceRemove: true });
    else if (d.press) { const o = H.offers().find(x => x.token === who.id); if (o) await H.press(o.id, d.press); else out.error = "nothing to press"; }
    await H.quiet(1100); out.span = shut(s); return out;
  }

  /** Every scripted case, or those whose "creature/id" matches `only`. Findings are kept and saved with the bench's own. */
  B.script = async id => { const c = typeof id === "string" ? SCRIPTS.find(x => x.id === id || `${x.creature}/${x.id}` === id) : id; if (!c) throw new Error(`no script ${id}`); const rec = await play(c); rec.findings = [...judgeScript(rec), ...H.noise(rec)]; return rec; };
  B.scripts = ({ only = null, list = SCRIPTS, ...o } = {}) => H.loop(list.filter(c => !only || new RegExp(only).test(`${c.creature}/${c.id}`)), c => B.script(c), o);
}
