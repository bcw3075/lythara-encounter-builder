/* Runs a scripted case (scripts.mjs) on the bench's board: several turns, the monster's planned through the module, everyone else's made the way a table
   makes them (a player's own Strike from their page, a token moved, damage applied by the GM). It only does and records; judge.mjs judges.
   H: what host.mjs shares (the board, snapshots, the tape, one planned turn), so this file has no Foundry call of its own and is tested in node. */
import { faceFor, mapOf } from "./rules.mjs";
import { judgeScript } from "./judge.mjs";
import { SCRIPTS as WRITTEN } from "./scripts.mjs";
import { LIVES } from "./lives.mjs";
import { POWERS } from "./powers.mjs";

export const SCRIPTS = [...WRITTEN, ...LIVES];
const older = (a, b) => { const [x, y] = [a, b].map(v => String(v).split(".").map(Number)); for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0); return false; };
/** A case written for some versions of the module only: from (that one counts), until (that one doesn't). */
const OTHERS = "other sheets sit at the table: B.table(false) first";
export const inVersion = (c, v) => !v || !(c.from && older(v, c.from)) && !(c.until && !older(v, c.until));

const PARTY = ["guard", "healer", "caster", "sneak", "champion"], plain = s => String(s ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** The packet's own id for a Strike, power or spell named in a script. */
export const idIn = (you, said) => { const name = plain(said), all = [...(you?.strikes ?? []), ...(you?.abilities ?? []), ...(you?.spells ?? [])]; return (all.find(x => x.id === said) ?? all.find(x => plain(x.name) === name) ?? all.find(x => plain(x.name).startsWith(`${name}-`)))?.id ?? null; };

/** Saves asked for in one stretch of play, by who, which save and its DC: the order of two at one moment isn't fixed. */
export const wantsOf = (R, ...lists) => lists.flatMap(l => Object.entries(l ?? {}).flatMap(([r, s]) => [s].flat().map(x => ({ id: R[r], ...x }))));

export function attachRounds(B, H) {
  const { PLAYER, BRIDGE } = H, CALM = 1200;
  /** One scripted case, from its first turn to its last. */
  async function play(c) {
    const rec = { id: `${c.creature}/${c.id}`, creature: c.creature, case: c, turns: [], msgs: {}, roles: {} };
    const { m, T, also } = await H.setScene(c), R = rec.roles; R.me = m.id; T.forEach((t, n) => { R[PARTY[n]] = t.id; }); also.forEach((t, n) => { R[`also${n + 1}`] = t.id; });
    const tok = r => { const t = H.token(R[r]); if (!t) throw new Error(`${r} isn't on the map`); return t; };
    for (const [r, add] of Object.entries(c.pre?.traits ?? {})) await H.wear(tok(r).actor, [{ key: "ActorTraits", add }]);
    for (const [r, list] of Object.entries(c.pre ?? {})) if (R[r]) await H.give(tok(r).actor, list);
    /* a switch on the sheet (a grothlut that moans) */
    for (const [r, o] of Object.entries(c.pre?.on ?? {})) { const a = tok(r).actor, i = a.items.find(i => (i.system.rules ?? []).some(x => x.key === "RollOption" && x.option === o)); await a.toggleRollOption(i?.system.rules.find(x => x.option === o)?.domain ?? "all", o, i?.id ?? null, true); }
    for (const [o, t, state] of c.pre?.sees ?? []) await H.seen(R[o], R[t], state);
    for (const [r, hp] of Object.entries(c.pre?.hp ?? {})) await H.setHp(tok(r).actor, hp);
    await H.quiet(300, 3000); await H.clearErrors(); H.tapeOn(); await B.ask(PLAYER, "play", { react: c.react ?? "pass", saves: false, foe: m.id });
    const offers = new Map(), look = () => { for (const o of H.offers()) if (!offers.has(o.id)) offers.set(o.id, { ...o, at: H.mark() }); };
    const span = () => ({ before: H.snap(), from: H.mark(), known: new Set(offers.keys()) });
    const shut = s => { look(); const events = H.since(s.from); H.keepCards(rec, events); return { before: s.before, after: H.snap(), events, offers: [...offers.values()].filter(o => o.at >= s.from && !s.known.has(o.id)), open: H.offers().map(o => o.token), told: H.told?.() ?? [] }; };

    /* ---- saves: each is pressed on its owner's page, with the face for the degree the script gives that save ---- */
    let wants = [], turn = null, tending = null; const pressed = new Set(), modOf = (id, type) => H.token(id)?.actor.saves?.[type]?.mod ?? 0;
    const degreeFor = (id, type, dc) => { let k = wants.findIndex(w => w.id === id && w.type === type && w.dc === dc);
      /* the same creature's save, but another one than the text's: judged, and played on with the degree that was meant */
      if (k < 0) { k = wants.findIndex(w => w.id === id); if (k >= 0) turn.odd.push({ id, want: `${wants[k].type} DC ${wants[k].dc}`, got: `${type} DC ${dc}` }); }
      const degree = k < 0 ? null : wants.splice(k, 1)[0].degree; if (degree) turn.saves.push({ id, type, dc, degree, asked: true }); return degree; };
    /* the DC the script gives, where the card doesn't say its own */
    const dcFor = (id, type) => wants.find(w => w.id === id && w.type === type)?.dc ?? null;
    const expect = (list, flat = null) => { wants = list; B.stage = null;
      /* a creature no player owns rolls at once, on this page: its face has to be there before */
      const mine = list.filter(w => !H.token(w.id)?.actor.hasPlayerOwner); wants = list.filter(w => !mine.includes(w)); for (const w of mine) turn.saves.push({ id: w.id, type: w.type, dc: w.dc, degree: w.degree });
      B.q = { "*": [...mine.map(w => faceFor(w.degree, modOf(w.id, w.type), w.dc) ?? 10), ...(flat ? [flat] : [])] }; };
    const open = () => H.saveCards().filter(s => !pressed.has(s.card));
    /* presses what is open and answers how many. Started from inside a wait too, so never twice at once */
    const tend = () => tending ??= (async () => { let n = 0; for (const s of open()) { pressed.add(s.card); n++; const d = degreeFor(s.token, s.type, s.dc), f = d ? faceFor(d, modOf(s.token, s.type), s.dc) : null;
      if (!await B.ask(PLAYER, "pressCard", { card: s.card, label: "Save", q: f ? { "*": [f] } : {} })) { if (d) turn.saves.at(-1).asked = false; turn.errors.push("a save's card has no Save button on the player's page"); } } return n; })().catch(e => { turn.errors.push(e.message); return 0; }).finally(() => { tending = null; });
    const settle = async ms => { await H.quiet(ms); await H.settled(); while (await tend()) await H.quiet(CALM); };

    const order = [...new Set([...c.turns.map(t => t.who), "me", ...PARTY, ...also.map((_, n) => `also${n + 1}`)])];
    let prev = null, carry = null;
    try {
      for (const [n, def] of c.turns.entries()) {
        const id = R[def.who], last = turn; turn = { who: def.who, items: [], saves: [], odd: [], errors: [] }; rec.turns.push(turn);
        const { at, old } = carry ?? { at: span(), old: H.latest(id)?.id ?? null }, starts = wantsOf(R, def.startSaves);
        if (carry) { turn.saves.push(...last.saves.filter(s => starts.some(w => w.id === s.id && w.type === s.type && w.dc === s.dc))); } else expect(starts);
        if (n === 0) await H.begin(order.map(r => R[r]));
        else for (let k = 0, moved = !!carry || H.now() !== prev; !(moved && H.now() === id); k++) { if (k > 2 * order.length) throw Object.assign(new Error(`${def.who}'s turn never came`), { stall: true });
          if (H.nextUp() === id) expect(starts); else expect([]); await H.next(H.now()); moved = true; }
        const planned = H.planned(id) && (def.steps || def.start); let r = null;
        if (planned) r = await H.asked(id, old, tend);
        await settle(700); turn.start = shut(at);
        const whole = span();
        /* on Auto the module ends the turn itself, so what the next one starts with can come before anybody here looks */
        const before = c.pre?.auto && def.steps ? Object.fromEntries(order.map(r => [R[r], H.latest(R[r])?.id ?? null])) : null;
        const nx = before ? c.turns[n + 1] : null; let ended = null; expect(wantsOf(R, def.saves, before && def.endSaves, nx && H.nextUp() === R[nx.who] ? nx.startSaves : null));
        if (def.steps) await monster(rec, turn, def, r, c, R, { degreeFor, dcFor, tend, calm: CALM, over: () => { ended ??= span(); } });
        for (const d of def.do ?? []) { if (d.saves) expect(wantsOf(R, d.saves)); turn.items.push(await act(d, def, tok, span, shut, settle)); }
        await settle(500); turn.end = shut(whole); carry = null;
        /* what the end of its turn brings: the next turn begins in the same moment, so its saves are waited for too */
        const alone = !!before && H.now() !== id;   /* Auto ended it: its saves were waited for above, and nothing is pressed */
        if (alone || def.over || def.endSaves || def.endFlat) { const next = c.turns[n + 1], nid = next ? R[next.who] : null; carry = { at: alone && ended || span(), old: nid ? (alone ? before[nid] : H.latest(nid)?.id ?? null) : null };
          if (!alone) expect(wantsOf(R, def.endSaves, nid && H.nextUp() === nid ? next.startSaves : null), def.endFlat ?? null); if (H.now() === id) await H.next(id); await settle(CALM); turn.over = shut(carry.at === ended ? ended : whole); }
        prev = id;
        /* a turn played otherwise than written: nothing after it means anything */
        if (turn.missing || (turn.plan && turn.plan.state !== "ready" && !(c.pre?.auto && ["running", "done"].includes(turn.plan.state)) && !def.refuse)) break;
      }
    } catch (e) { if (e.message === "stopped") throw e; rec.stall = e.message; rec.stalled = !!e.stall; }
    await tending; B.q = {}; for (const p of [BRIDGE, PLAYER]) await B.ask(p, "arm", { q: {} }).catch(() => {});
    await H.finish(rec); return rec;
  }

  /** The monster's own turn: the steps as written, handed in as a thinker's plan. */
  async function monster(rec, turn, def, r, c, R, more) {
    const you = r?.packet?.you; if (!you) { turn.missing = `a turn to plan (${r?.note ?? r?.state ?? "nothing asked"})`; return; }
    /* a friend has its label in the fight's own list, not in the request's (that one holds foes) */
    const named = v => { const id = R[v.slice(1)]; if (id === R[def.who]) return you.label; const l = Object.entries(r.labels ?? {}).find(([, x]) => x === id)?.[0] ?? H.labelOf(id); if (l) labels[l] = id; return l ?? null; }, labels = {}; let miss = null;
    const steps = def.steps.map(s => { const o = { ...s, why: "test" };
      for (const k of ["item", "strike"]) if (typeof o[k] === "string") { const id = idIn(you, o[k]); if (!id) miss ??= o[k]; else o[k] = id; }
      if (typeof o.target === "string" && o.target.startsWith("$")) { const l = named(o.target); if (!l) miss ??= `${o.target.slice(1)} as a target`; o.target = l; } if (Array.isArray(o.over)) o.over = o.over.map(x => { const l = String(x).startsWith("$") ? named(x) : x; if (!l) miss ??= `${x.slice(1)} to run over`; return l; }); return o; });
    if (miss) { turn.missing = miss; return; }
    const sub = turn.me = H.subRecord(rec, r, R[def.who], { id: c.id, board: c.board ?? "open", steps: def.steps, want: def.want ?? [], pre: {}, labels, ...more });
    /* Auto begins at once, so the first Strike's face has to lie ready before */
    if (c.pre?.auto && steps[0]?.do === "strike" && def.want?.[0]) { const foe = H.token(labels[steps[0].target] ?? r.labels?.[steps[0].target]), own = you.strikes?.find(x => x.id === steps[0].item), it = H.token(R[def.who])?.actor?.items.get(steps[0].item) ?? H.token(R[def.who])?.actor?.items.find(i => i.type === "melee" && i.name === own?.name), face = foe && it ? faceFor(def.want[0], it.system.bonus.value, H.ac(foe)) : null; if (face) await B.ask(BRIDGE, "arm", { q: { "*": [face] } }); }
    const ans = await H.submit(r, steps); turn.plan = { state: ans.state, reason: ans.reason ?? null }; sub.answer = ans;
    if (c.pre?.auto) { if (["ready", "running", "done"].includes(ans.state)) turn.auto = await H.playedOut(R[def.who], more.tend, more.over, { degreeFor: more.degreeFor, dcFor: more.dcFor }); } else if (ans.state === "ready") await H.runSteps(sub, R[def.who], R.guard);
    for (const k of ["degreeFor", "dcFor", "tend", "calm", "over"]) delete sub.case[k];   /* the record is saved as text */
  }

  /** One thing somebody else does. */
  async function act(d, def, tok, span, shut, settle) {
    const s = span(), out = {}, who = tok(d.on ?? def.who); let still = 1100;
    try {
      if (d.strike) {
        const me = tok(def.who), foe = tok(d.at ?? "me"), S = me.actor.system.actions.find(a => a.type === "strike" && a.slug === d.strike), n = d.n ?? 0; if (!S) throw new Error(`${def.who} has no ${d.strike}`);
        const face = H.ac(foe) + d.margin - (S.totalModifier + mapOf(n, H.agile(S)));
        if (face < 2 || face > 19) out.noFace = `the die would have to show ${face}`;   /* a natural 1 or 20 moves the degree by itself */
        else { await B.ask(PLAYER, "arm", { q: { "*": d.flat ? [d.flat, face] : [face] } }); const hit = await B.ask(PLAYER, "strike", { who: me.id, foe: foe.id, slug: d.strike, n, only: !d.apply }, 25000); out.face = { want: face, got: (l => l.find(x => x.face === face)?.face ?? l.at(-1)?.face ?? null)((await B.ask(PLAYER, "draws")).draws.filter(x => x.set)) };
          if (d.apply && hit?.damage) await H.applyCard(foe, hit); }
      } else if (d.power || d.hand) {
        /* an action of the basic kind at a chosen degree: from the player's page as its player uses it, or (hand) by the GM on this page, with PF2e's own calls */
        const p = POWERS.find(x => x.id === (d.power ?? d.hand)), me = tok(def.who), foe = d.at ? tok(d.at) : null; if (!p) throw new Error(`no power ${d.power ?? d.hand}`); let face = null;
        if (d.degree) { face = faceFor(d.degree, H.skill(me, p.skill), H.dcOf(foe, p.vs)); if (face == null || face < 2 || face > 19) throw new Error(`no plain face gives ${d.degree}`); out.dc = H.dcOf(foe, p.vs); }
        if (d.power) out.did = await B.ask(PLAYER, "act", { who: me.id, kind: p.kind, slug: p.slug, targets: foe ? [foe.id] : [], face }, 25000); else await H.byHand(me, p, foe, face); still = 2500;
      } else if (d.move) { await H.move(who, d.move); still = 2500; }   /* a reaction waits for the move to be seen */
      else if (d.hurt != null) await H.hurt(who, d.hurt === "all" ? who.actor.system.attributes.hp.value : d.hurt, d.type ?? "slashing");
      else if (d.leave) await H.leave(tok(d.leave));
      else if (d.heal) await H.heal(who, d.heal);
      else if (d.give) await H.give(who.actor, d.give);
      else if (d.take) for (const x of d.take) await H.takeOff(who.actor, x);
      else if (d.iwr !== undefined) await H.wear(who.actor, d.iwr && [{ key: d.iwr[0], type: d.iwr[1], ...(d.iwr[2] ? { value: d.iwr[2] } : {}) }]);
      else if (d.better) await H.wear(who.actor, [{ key: "AdjustDegreeOfSuccess", selector: "saving-throw", predicate: [d.better], adjustment: { success: "one-degree-better" } }]);
      else if (d.wait) await H.sleep(d.wait * 1000);
      else if (d.as === "gm") { out.found = await H.pressLast(d.press); if (!out.found && !d.gone) out.error = `no card has the button "${d.press}"`; }
      else if (d.press) { const o = H.offers().find(x => x.token === who.id); if (!o) out.error = "no reaction is offered, so nothing to press"; else { await H.press(o.id, d.press); await H.closed(o.id); } }
    } catch (e) { if (e.message === "stopped") throw e; out.error = e.message; }
    await settle(still); out.span = shut(s); return out;
  }

  /** Every scripted case, or those whose "creature/id" matches `only`. Findings are kept and saved with the bench's own. */
  /* a Strike or a basic action opens PF2e's roll window, and nobody is there to press Roll: off for every script */
  const one = async c => { const rec = await play(c); rec.findings = [...judgeScript(rec), ...H.noise(rec)]; return rec; };
  B.script = async id => { const c = typeof id === "string" ? SCRIPTS.find(x => x.id === id || `${x.creature}/${x.id}` === id) : id; if (!c) throw new Error(`no script ${id}`); if (B.busy?.()) throw new Error("already running"); if (B.real) throw new Error(OTHERS); await B.dialogs(false); try { return await one(c); } finally { await Promise.resolve(B.clear?.()).catch(() => {}); await B.dialogs(true); } };
  B.scripts = async ({ only = null, list = SCRIPTS, ...o } = {}) => { if (B.busy()) return "already running"; if (B.real) return OTHERS; const own = list.filter(c => (!only || new RegExp(only).test(`${c.creature}/${c.id}`)) && inVersion(c, H.versions?.()["lythara-encounter-builder"]));
    await B.dialogs(false); try { return await H.loop(own, one, o); } finally { await B.dialogs(true); } };
}
