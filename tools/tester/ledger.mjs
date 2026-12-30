/* Judges a whole fight's record (bouts.mjs): each monster's plan by the referee, each turn by what it may cost, each change of turn by the few clocks the rules
   give. It keeps no model of every condition on purpose: a second rules engine would be wrong first. Six clocks with a source each, and one general rule:
   nothing changes at a change of turn without a cause that shows. Pure: node-tested, and an old record can be judged again (rejudge.mjs).
   A check named in UNPROVEN is raised as "unsure" until its planted fault was caught by it and two clean fights raised nothing from it. */
import { feints, judgeCase, kind, look, lookedAt, oddWords, takenBy, textOf } from "./referee.mjs";
import { actionsAtStart, afterIWR, alwaysSlowed, attackPenalty, degreeOf, frightenedAfter, fromEffects, keptUp, mapOf, readText } from "./rules.mjs";

/* the referee's checks that hold in a fight nobody arranged; the others lean on one case's board */
export const ALLOWED = ["G-1", "G-2", "G-2b", "L-1b", "G-3", "G-5", "G-7", "G-9", "G-10", "G-11", "G-12", "G-13", "G-14", "G-15", "C-1", "C-3", "C-4", "C-9", "C-13", "C-14", "C-17", "K-2"];
export const UNPROVEN = new Set(["C-13", "L-0", "C-6", "G-4", "G-6b", "P-9", "C-2", "C-9e", "C-5e", "P-5", "G-2b", "L-1b", "L-2", "C-6b", "C-13b", "C-13c"]);   /* L-1, C-3b, OW-1 and C-7 left it on 2026-12-25: a planted fault caught, and 72 old fights with 188, 42 and 47 of them due raised one, which was real */
/** The counts of several fights added up. */
export const addLooked = (all, one) => { for (const [k, v] of Object.entries(one ?? {})) { const t = all[k] ??= { judged: 0, skipped: {} }; t.judged += v.judged; for (const [w, n] of Object.entries(v.skipped)) t.skipped[w] = (t.skipped[w] ?? 0) + n; } return all; };
/* written before the first run (docs/encounter-runner-checks.md, G-6) */
export const LIMITS = { flagBytes: 300000, maxUpdate: 60000, cardsATurn: 12, askMs: 25000, stepMs: 45000, growth: 1.25, askGrowth: 1.5, bytesARound: 2, effects: 2, handed: { least: 4, share: .2 } };
/** Steps the module does by itself: one handed back now and then is a turn that changed under it, many of them is a release that stopped working. */
const PLAIN = new Set(["strike", "stride", "step", "stand", "fly", "swim", "climb", "burrow", "crawl", "hide", "sneak", "draw"]);
/** How a fight may end by itself; any other end is raised. */
const FINE = /^\d+ rounds$|^the (monsters|party) (is|are) down$|^(out of time|the money is spent|the API stopped)$|^stopped$/;
/** Does this version of the Encounter Builder keep the list of what it owes the GM (`turns.owed`, 0.72.0)? null: the version isn't known. */
export const keepsOwed = v => { const m = /^(\d+)\.(\d+)/.exec(v ?? ""); return m ? Number(m[1]) > 0 || Number(m[2]) >= 72 : null; };

const cond = (t, s) => t?.conds?.find(c => c.slug === s) ?? null, pool = t => t ? t.hp + t.temp : 0, middle = l => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
const COST = { strike: 1, stride: 1, fly: 1, swim: 1, climb: 1, burrow: 1, draw: 1, step: 1, crawl: 1, stand: 1, "drop-prone": 1, "take-cover": 1, hide: 1, sneak: 1, seek: 1, interact: 1, sustain: 1, "command-animal": 1, "point-out": 1 };
/** OW-1 (Encounter Builder 0.72.0 on, `turns.owed`): every step handed back to the GM has a record of its own; r and i say of which step. What the module says it
    left (claim.left) counts too. Rightly without one: a step stopped before anything was done, and a move or a Strike with nothing left to do. */
/** A power the GM plays from its card: the step is done, and what it does is still to be done by hand. An aura switched on that way asks its own saves (0.76.0). */
export const onItsCard = S => S.step.mode === "card" && !!S.claim?.posted && !S.claim?.aura;
export function notOwed(steps, owed, version, msgs = {}) {
  if (owed == null && !keepsOwed(version)) return []; const l = Object.values(owed ?? {}).filter(o => o && typeof o === "object");
  const due = steps.filter(S => S.req && (["manual", "stopped"].includes(S.state) || S.claim?.left || onItsCard(S)) && !(S.state === "stopped" && !S.events?.length) && (S.claim?.left || onItsCard(S) || !["stride", "step", "fly", "swim", "climb", "burrow", "crawl", "stand", "strike"].includes(S.step.do) || hitWith(S, msgs))); due.forEach(() => look("OW-1"));
  return due.filter(S => !l.some(o => o.r === S.req && o.i === S.i))
    .map(S => ({ check: "OW-1", sev: "fault", sig: "a step went back to the GM and isn't on the list of what is owed", step: S.i, item: S.step.item ?? S.step.do, want: null, got: `${S.state}: ${S.note ?? S.said ?? ""} (${l.length} records, none for this step)` }));
}
/** A Strike that hit before it was handed back or stopped: its damage is somebody's to do. */
const hitWith = (S, msgs) => S.step.do === "strike" && (S.events ?? []).some(e => e.k === "msg" && msgs[e.id]?.type === "attack-roll" && /success/i.test(msgs[e.id].outcome ?? "")) && !(S.events ?? []).some(e => e.k === "msg" && msgs[e.id]?.damageTaken);
/** The names in a line for the GM: "Clawing Fear", "Grab and Clawing Fear", "Tongue Grab (“its words”)". */
const namesIn = w => String(w).replace(/\s*\([“"].*?[”"]\)/g, "").split(/, and | and |, /).map(x => x.trim()).filter(x => x.length > 2);
/** What these steps left to the GM, by the list itself (0.72.0 on: the turn's note no longer says it): one finding a line, grouped by its words. And what the
    Conditions Manager wrote on the card as hers while the list says nothing for that step: a hand-over that can be missed. */
export function handedOver(steps, owed, msgs = {}, version = null) {
  const l = Object.entries(owed ?? {}).filter(([, o]) => o?.s).map(([key, o]) => ({ ...o, key })), out = [];
  for (const S of steps) { const mine = l.filter(o => S.req && o.r === S.req && o.i === S.i);
    for (const o of mine) out.push({ check: "G-3", sev: "handed", sig: `on the list (${o.k}, ${o.s}): ${kind(o.w ?? [o.on].flat().join(" "))}`, step: S.i, item: o.it, want: null, got: o.w ?? null });
    /* PF2e's damage card names each extra die ("Clawing Fear +1d6 Mental"): a line that asks for it again would have it added twice */
    for (const o of mine.filter(o => o.s === "rider" && o.w)) if ((S.events ?? []).some(e => e.k === "msg" && msgs[e.id]?.type === "damage-roll" && namesIn(o.w).some(w => String(msgs[e.id].text).includes(`${w} +`)))) out.push({ check: "G-3", sev: "fault", sig: "the GM is asked for damage that is already in the roll", step: S.i, item: o.it, want: "no line", got: o.w });
    if (!keepsOwed(version)) continue;
    /* a line of the same step about something else doesn't cover it: it must name this creature, and be the one for what the Conditions Manager left or carry its words */
    const covers = (o, x) => o.t?.includes(x.token) && (o.s === "rule" || [x.text.slice(0, 40), x.text.slice(-40)].some(w => w.trim() && String(o.w ?? "").includes(w)));
    const told = new Set(); for (const x of (S.events ?? []).filter(e => e.k === "msg").flatMap(e => msgs[e.id]?.cmLeft ?? [])) if (!told.has(x.token) && !mine.some(o => covers(o, x)) && told.add(x.token)) out.push({ check: "OW-1", sev: "unsure", sig: "the Conditions Manager left it to the GM and it isn't on the list of what is owed", step: S.i, item: S.step.item ?? S.step.do, want: "a line on Monster Turns", got: `${x.name}: ${x.text}` }); }
  return out;
}
/** Actions a step costs, by the packet's own words; null when they can't be read. */
export function costOf(step, packet) {
  if (step.power) return step.power.first ? step.actions ?? null : 0;   /* a power done as steps of its own (0.75.0): the first pays for all of it */
  if (step.do === "ability") { const a = packet?.you?.abilities?.find(x => x.id === step.item); return a?.cost == null ? null : Number(a.cost); }
  if (step.do === "spell") { if (step.actions) return Number(step.actions); const n = String(packet?.you?.spells?.find(x => x.id === step.item)?.actions ?? "").match(/\d/g); return n?.length === 1 ? Number(n[0]) : null; }
  return COST[step.do] ?? 0;
}

const BY = { criticalSuccess: -2, success: -1, failure: 1, criticalFailure: 2 };
/** a, z: the victim before and after its turn's end; saves: its own saving throws in between. Not judged: a stage with more than its last turn to go, and a venom that
    ran out its longest time, a stage in minutes or days, and one caught, or caught again, in the very turn that ends (its first save comes at the end of the next one): `began` is the victim as that turn began. With two venoms at once only the number of saves is judged: a save doesn't say whose it is. */
export function venomEdge(a, z, saves, began = null) {
  const due = (a.effects ?? []).filter(e => e.aff?.stage > 0 && e.aff.turnsLeft != null && e.aff.turnsLeft <= 1 && !(e.aff.endsIn != null && e.aff.endsIn <= 6) && !(began && !began.effects?.some(q => q.id === e.id && (q.aff?.seq ?? null) === (e.aff.seq ?? null)))), out = [], add = (sig, want, got, item) => out.push({ check: "C-7", sev: "fault", sig, want, got, item }); if (!due.length) return out; look("C-7");
  /* another save of the same creature in that moment (an aura's) isn't the venom's: by the DC, where both are known */
  const dcs = due.map(e => e.aff.dc); if (saves.length > due.length && dcs.every(d => d != null)) saves = saves.filter(m => m.dc == null || dcs.includes(m.dc));
  const names = due.map(e => e.name).join(", "); if (saves.length < due.length) add("a venom's save wasn't rolled at the end of its victim's turn", due.length, saves.length, names); else if (saves.length > due.length) add("a venom's save was rolled too often at the end of one turn", due.length, saves.length, names);
  if (due.length !== 1 || saves.length !== 1) return out; const { aff, id, name } = due[0]; if (aff.virulent || aff.floor) { look("C-7, the stage's own effect", "virulent, or its stage has a floor"); return out; }
  const want = Math.max(0, Math.min(aff.last, aff.stage + BY[saves[0].outcome])), got = z.effects?.find(e => e.id === id)?.aff?.stage ?? 0; if (got !== want) add(`a venom's stage doesn't follow its save (${saves[0].outcome})`, `stage ${want}, from ${aff.stage}`, `stage ${got}`, name);
  /* and what that stage says is on its victim. The words are the Conditions Manager's own reading of them; new on 2026-12-25, so not yet a fault */
  const now = got === want && got > 0 ? z.effects.find(e => e.id === id).aff : null; if (now?.gives) { look("C-7, the stage's own effect"); const best = s => Math.max(...z.conds.filter(c => c.slug === s).map(c => c.value ?? 0)); /* a second fear of its own can stand beside the venom's */ const no = s => (z.iwr?.immunities ?? []).some(i => i.type === s);
    for (const g of now.gives) if (!no(g.slug) && ((cond(z, g.slug) == null) || best(g.slug) < (g.value ?? 0))) out.push({ check: "C-7", sev: "unsure", sig: `a venom's stage doesn't give ${g.slug}`, want: `${g.slug} ${g.value ?? ""}`.trim(), got: cond(z, g.slug) ? `${g.slug} ${best(g.slug)}` : "not on it", item: name });
    if (now.hurts && pool(z) >= pool(a) && !z.iwr?.resistances?.length && !z.iwr?.immunities?.length) out.push({ check: "C-7", sev: "unsure", sig: "a venom's stage does no damage", want: `less than ${pool(a)}`, got: pool(z), item: name }); }
  return out;
}

/** A fight's record as it is written to a file: what every part of a turn shares (the cards, the stat blocks, the names) once, and not again for each part
    (a fight of 12 rounds was heading for tens of megabytes). `whole` puts it back, for judging an old file. */
export function slim(rec) {
  const shared = { itemsBy: {}, names: null }, turns = rec.turns.map(t => ({ ...t, subs: t.subs.map(({ msgs, items, names, ...s }) => { if (items) shared.itemsBy[s.creature] ??= items; shared.names ??= names ?? null; return s; }) })); return { ...rec, turns, shared };
}
export const whole = rec => { const s = rec.shared; if (s) for (const t of rec.turns) for (const x of t.subs) { x.msgs ??= rec.msgs; x.items ??= s.itemsBy[x.creature]; x.names ??= s.names; } return rec; };

/** Auras that keep fear from ending ("A creature can't reduce its Frightened condition below 1 as long as it is in the aura's emanation", Scarecrow's Leer):
    [{ token, feet, least }] from the monsters' own texts. */
export function fearHeld(rec) {
  const out = new Map(); for (const t of rec.turns) for (const x of t.subs ?? []) for (const i of Object.values(x.items ?? {})) { const s = String(i.html ?? "").replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), m = /can['’]t reduce (?:its|their) frightened (?:condition |value )*below (\d)/i.exec(s), f = /(\d+)[ -]f(?:ee|oo)t/.exec(s); if (m && f) out.set(t.who, { token: t.who, feet: Number(f[1]), least: Number(m[1]) }); }
  return [...out.values()];
}
const apartOf = (a, b) => { const [x, y] = a.sq, [u, v] = b.sq, dx = Math.max(u - (x + (a.w ?? 1) - 1), x - (u + (b.w ?? 1) - 1), 0), dy = Math.max(v - (y + (a.w ?? 1) - 1), y - (v + (b.w ?? 1) - 1), 0); return 5 * (Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2)); };
/* what stops a power from putting a condition on: Demoralize has the auditory, emotion, fear and mental traits */
const STOPS = { frightened: ["fear-effects", "emotion", "mental"] };
export const cantBe = (t, slug, traits = []) => !!t?.iwr?.immunities?.some(i => i.type === slug || STOPS[slug]?.includes(i.type) || traits.includes(i.type));
const TRAITS = { demoralize: ["auditory"], daze: ["mental", "nonlethal"], fear: ["mental"], "garden-of-healing": ["mental", "emotion"] };
/** Who a wave of healing doesn't reach: one immune to what the spell is, and one the Conditions Manager named to the GM as wholly behind a wall (0.14.12). */
export const outOfWave = (t, power, walled = []) => !!t && (cantBe(t, "healing", TRAITS[power.id]) || walled.includes(t.name));

/** One change of turn: `from`'s turn ends, `to`'s begins. ages: { "token|effect id": edges seen } kept by the caller over the fight. */
export function judgeEdge(E, msgs = {}, ages = {}, order = 6, expect = [], began = null, fear = []) {
  const out = [], add = (check, sev, sig, f = {}) => out.push({ check, sev, sig, ...f }), A = E.before.tokens, Z = E.after.tokens, a = A[E.from], z = Z[E.from], cards = E.events.filter(e => e.k === "msg").map(e => msgs[e.id]).filter(Boolean), loose = new Set(E.loose ?? []);
  const known = new Set(expect), clock = (id, slug) => known.add(`${id}|${slug}`), drops = id => E.events.filter(e => e.k === "hp" && e.token === id && e.now < e.was);
  if (a && z && !loose.has(E.from)) {
    /* Frightened: one less at the end of its own turn (Player Core, Frightened) */
    const own = t => t.conds.filter(c => c.slug === "frightened" && !c.by)[0], held = own(a), f0 = held?.value;   /* one that another item holds up goes with that item */ if (f0) { look("C-2"); clock(E.from, "frightened"); const g = own(z)?.value ?? 0, least = Math.max(0, ...fear.filter(x => x.token !== E.from && Z[x.token] && !Z[x.token].dead && apartOf(Z[x.token], z) <= x.feet).map(x => x.least)), w = Math.max(frightenedAfter(f0), Math.min(f0, least)); if (g > w) add("C-2", "fault", "frightened didn't go down at the end of its turn", { token: E.from, want: w, got: g }); else if (g < w) add("C-2", "fault", "frightened went down twice", { token: E.from, want: w, got: g }); }
    /* Persistent damage: once at the end of its turn, then a DC 15 flat check (Player Core, Persistent Damage) */
    const p = a.conds.filter(c => c.slug === "persistent-damage"); if (p.length) { look("C-6"); clock(E.from, "persistent-damage"); clock(E.from, "hp"); const n = drops(E.from).length, flats = cards.filter(m => (m.type === "flat-check" || /flat check/i.test(m.text)) && (m.token === E.from || (!m.token && m.actor === a.actor))), left = z.conds.filter(c => c.slug === "persistent-damage").length;
      const formula = p.map(c => c.persistent).join(" + ");
      if (!n && !a.dead && a.hp > 0) add("C-6", "fault", "persistent damage wasn't done at the end of its turn", { token: E.from, want: formula, got: "no hit points lost" }); if (n > p.length) add("C-6", "fault", "persistent damage was done twice", { token: E.from, want: p.length, got: n });
      if (!flats.length && !z.dead && z.hp > 0) add("C-6", "fault", "no flat check to end the persistent damage", { token: E.from }); if (flats.length > p.length) add("C-6", "fault", "the flat check to end it was rolled twice", { token: E.from, want: p.length, got: flats.length });
      /* C-6b: what went is what its card rolled, less what the creature resists */
      const burnt = cards.filter(m => /^Persistent Damage\b/.test(m.text ?? "") && m.rolls?.[0]?.instances?.some(i => i.persistent) && (m.token === E.from || (!m.token && m.actor === a.actor))), w = p.length === 1 && n === 1 && burnt.length === 1 ? afterIWR(burnt[0].rolls[0].instances.map(i => ({ type: i.type, total: i.total })), a.iwr, []) : null, went = pool(a) - pool(z);
      look("C-6b", w != null ? null : p.length > 1 ? "two of them at once" : "no single card and loss to hold together"); if (w != null && went !== Math.min(pool(a), w) && !keptUp(a, z, w) && !(a.effects ?? []).some(e => e.aff)) add("C-6b", "fault", "persistent damage took something else than it rolled", { token: E.from, want: w, got: went });
      const total = flats[0]?.rolls?.[0]?.total; if (p.length === 1 && flats.length === 1 && total != null) { if (total >= 15 && left) add("C-6", "fault", "the flat check succeeded and it still burns", { token: E.from, want: "gone", got: total }); if (total < 15 && !left && z.hp > 0) add("C-6", "fault", "the flat check failed and it is gone", { token: E.from, want: "still on", got: total }); } }
  }
  /* a venom whose stage lasts a round: one save at the end of its victim's turn, and the stage goes by that save (Player Core, Afflictions) */
  if (a && z && !E.rig && !loose.has(E.from) && !a.dead && a.hp > 0) out.push(...venomEdge(a, z, cards.filter(m => m.type === "saving-throw" && m.outcome && (m.token === E.from || (!m.token && m.actor === a.actor))), began).map(f => ({ ...f, token: E.from })));
  const b = A[E.to], y = Z[E.to]; if (b && y && !loose.has(E.to)) {
    /* a raised shield is lowered as its turn begins (Player Core, Raise a Shield) */
    if (b.shield?.raised) { look("C-9e"); clock(E.to, "raise-a-shield"); clock(E.to, "effect:raise-a-shield"); if (y.shield?.raised) add("C-9e", "fault", "the shield is still raised as its turn begins", { token: E.to }); }
    const s0 = cond(b, "stunned")?.value; if (s0) { look("C-5e"); clock(E.to, "stunned"); const s1 = cond(y, "stunned")?.value ?? 0, w = Math.max(0, s0 - 3); if (s1 !== w) add("C-5e", "fault", "stunned isn't paid as its turn begins", { token: E.to, want: w, got: s1 }); }
  }
  /* an effect with a length in rounds: gone, or marked as over, one round after it should be */
  for (const [id, t] of Object.entries(Z)) for (const e of t.effects ?? []) { const k = `${id}|${e.id}|${e.since ?? ""}`;   /* put on anew, its clock begins again */ ages[k] = (ages[k] ?? 0) + 1; if (e.dur?.unit === "rounds" && e.dur.value >= 0 && !e.expired) {
      /* by the fight's own rounds: with creatures down a round has fewer turns. Said once, a whole round after it should be gone */
      const now = E.after.round, r0 = now ? ages[`${k}|from`] ??= now : null, late = now ? now - r0 >= e.dur.value + 1 : ages[k] > (e.dur.value + 1) * order; ages[`${k}|due`] ??= 1; if (late && !ages[`${k}|said`]) { ages[`${k}|said`] = 1; look("L-1"); add("L-1", "fault", `${e.slug} never ended`, { token: id, want: `${e.dur.value} rounds`, got: now ? `still on ${now - r0} rounds later` : `still on after ${ages[k]} turns` }); } }
    /* put on anew again and again: right for an aura, wrong for a clock that something keeps setting back */
    const w = `${id}|${e.id}`; ages[w] = (ages[w] ?? 0) + 1; if (e.since != null && e.dur?.unit === "rounds" && e.dur.value >= 0 && ages[k] < ages[w] && ages[w] === 3 * ((e.dur.value + 1) * order + 1)) add("L-1", "unsure", `${e.slug} is put on anew again and again`, { token: id, want: `${e.dur.value} rounds`, got: `on for ${ages[w]} turns` }); }
  /* one that ended, or is marked as over, in its time: judged too */
  for (const [id, t] of Object.entries(A)) for (const e of t.effects ?? []) { const k = `${id}|${e.id}|${e.since ?? ""}`, q = Z[id]?.effects?.find(x => x.id === e.id && (x.since ?? "") === (e.since ?? "")); if (ages[`${k}|due`] === 1 && (!q || q.expired)) { ages[`${k}|due`] = 2; if (!ages[`${k}|said`]) look("L-1", Z[id] ? null : "its creature is gone"); } }
  /* L-0: anything else that changed has to show its cause: a card by it or at it, or an effect that ran out */
  for (const [id, t] of Object.entries(A)) { const n = Z[id]; if (!n || t.dead || loose.has(id)) continue; /* a card with no roll that comes after the change tells of it (a note on somebody sickened): it isn't its cause */
    const first = E.events.find(e => e.token === id && ["hp", "item+", "item-", "item~"].includes(e.k))?.t, late = new Set(E.events.filter(e => e.k === "msg" && first != null && e.t > first).map(e => msgs[e.id]).filter(m => m && !m.type && !m.damageTaken)), shown = cards.some(m => !late.has(m) && (m.token === id || m.target === id || (!m.token && m.actor === t.actor) || (m.applied?.uuid ?? "").includes(id))), where = id === E.from ? "whose turn ended" : id === E.to ? "whose turn began" : "somebody else";
    if (pool(t) !== pool(n) && !known.has(`${id}|hp`)) look("L-0", !shown ? null : cards.some(m => !late.has(m) && (m.damageTaken || /damage|heal|regain|hit points/i.test(m.text ?? "") || /damage|heal/.test(m.type ?? ""))) ? "a card about damage or healing explains it" : "only a card about something else is there");
    if (pool(t) !== pool(n) && !known.has(`${id}|hp`) && !shown) add("L-0", "fault", `hit points changed between turns, of ${where}`, { token: id, want: pool(t), got: pool(n) });
    const said = l => new Map(l.map(c => [c.slug, c.value ?? null])), x = said(t.conds), w = said(n.conds), over = t.effects.some(e => !n.effects.some(q => q.id === e.id)) || n.effects.some(e => e.expired && !t.effects.find(q => q.id === e.id)?.expired);
    for (const s of new Set([...x.keys(), ...w.keys()])) if ((x.has(s) !== w.has(s) || x.get(s) !== w.get(s)) && !known.has(`${id}|${s}`) && !shown && !over && !["off-guard", "immobilized", "unconscious"].includes(s)) add("L-0", "fault", `${s} changed between turns, of ${where}`, { token: id, want: x.has(s) ? x.get(s) ?? "on" : "off", got: w.has(s) ? w.get(s) ?? "on" : "off" }); }
  return out;
}

/** A hero healed up from 0: no longer dying or unconscious, and wounded one more if it was dying (Player Core, Losing the Dying Condition; Wounded). b, a: before and after. */
export function risen(b, a) {
  if (b.hp > 0 || b.dead || a.hp <= 0) return []; const v = (t, s) => { const c = cond(t, s); return c ? c.value ?? 1 : 0; }, out = [], add = (sig, want, got) => out.push({ sig, want, got }), was = v(b, "dying"); look("C-13b");
  if (v(a, "dying")) add("healed above 0 and still dying", "not dying", `dying ${v(a, "dying")}`); if (v(a, "unconscious")) add("healed above 0 and still unconscious", "awake", "unconscious");
  const want = v(b, "wounded") + (was ? 1 : 0); if (v(a, "wounded") !== want) add("the wounded value after being healed up is wrong", want, v(a, "wounded")); return out; }

/** A fallen hero's turn: the recovery check is asked for, rolled once, and does what its degree says (Player Core, Recovery Checks: a flat check against 10 + dying; two less, one less,
    one more, two more; at 0 no longer dying, wounded one more, unconscious still; at the limit dead). */
export function judgeRecovery(R, msgs) {
  const out = [], add = (sig, f = {}) => out.push({ check: "C-13c", sev: "fault", sig, token: R.who, ...f }), v = (t, s) => { const c = cond(t, s); return c ? c.value ?? 1 : 0; };
  if (!R.asked) { look("C-13c"); add("a dying hero's player isn't asked for a recovery check"); return out; } if (!R.pressed) { look("C-13c", "the stand-in found no button"); return [{ check: "RIG", sev: "unsure", sig: "the stand-in found no Recovery Check button on the player's page", token: R.who }]; }
  const l = R.events.filter(e => e.k === "msg").map(e => msgs[e.id]).filter(m => m?.rolls?.[0]?.dice?.some(d => d.faces === 20)), m = l.find(m => m.token === R.who) ?? l[0]; if (!m) { look("C-13c", "no roll of it was found"); return [{ check: "C-13c", sev: "unsure", sig: "a recovery check was pressed and no roll came", token: R.who }]; }
  look("C-13c"); if (l.length > 1) add("a recovery check was rolled more than once", { want: 1, got: l.length }); const was = v(R.before, "dying"), dc = (R.base ?? 10) + was, die = m.rolls[0].dice.find(d => d.faces === 20).results[0], deg = degreeOf({ total: m.rolls[0].total, die, dc: m.dc ?? dc });
  if (m.dc != null && m.dc !== dc) add("a recovery check has the wrong DC", { sev: "unsure", want: dc, got: m.dc });
  const max = 4 - v(R.before, "doomed"), want = Math.min(max, Math.max(0, was + { criticalSuccess: -2, success: -1, failure: 1, criticalFailure: 2 }[deg])), got = v(R.after, "dying"), said = `${deg}, ${m.rolls[0].total} against ${m.dc ?? dc}`;
  if (want >= max) { if (!R.after.dead) add("a hero whose dying reached its limit isn't dead", { want: "dead", got: `dying ${got} (${said})` }); return out; }
  if (got !== want) add("a recovery check didn't change dying by its degree", { want: `dying ${want} (${said})`, got: `dying ${got}` }); if (R.after.dead) add("a hero is dead whose dying isn't at its limit", { want: `dying ${want}`, got: "dead" });
  const w = v(R.before, "wounded") + (want ? 0 : 1); if (v(R.after, "wounded") !== w) add("the wounded value after a recovery check is wrong", { want: w, got: v(R.after, "wounded") }); if (!v(R.after, "unconscious") && R.after.hp <= 0) add("a hero at 0 woke by a recovery check", { want: "unconscious", got: "awake" }); return out; }

/** What rides on a hero's power beside its damage and its conditions (P-13): persistent damage by its degree, an effect that says what the text says. */
export function ridersOf(P, power, id, degree) {
  const b = P.before.tokens[id], a = P.after.tokens[id], out = [], add = (sev, sig, f) => out.push({ check: "P-13", sev, sig, item: power.id, token: id, ...f }); if (!b || !a || !degree || a.dead || a.hp <= 0) return out;
  const burns = t => t.conds.filter(c => c.slug === "persistent-damage").length, L = power.lasts, X = power.effect;
  if (L) { const immune = (b.iwr?.immunities ?? []).some(i => (i.type ?? i) === L.type) || L.type === "bleed" && (b.traits ?? []).some(t => ["undead", "construct"].includes(t)); look("P-13", burns(b) ? "it already had persistent damage" : null);
    if (!burns(b)) { const due = L.on.includes(degree) && !immune; if (due && !burns(a)) add("handed", `a player's ${power.id}: persistent ${L.type} is left to be put on by hand`, { want: `persistent ${L.type} (${degree})`, got: "none" }); else if (!due && burns(a)) add("fault", `a player's ${power.id} put persistent damage on without reason`, { want: "none", got: `${immune ? "immune to it, " : ""}${degree}` }); else if (burns(a) > 1) add("fault", `a player's ${power.id} put its persistent damage on twice`, { want: 1, got: burns(a) }); } }
  if (X) { const with_ = t => (t.effects ?? []).some(e => String(e.slug ?? e.name ?? "").toLowerCase().replace(/[^a-z]+/g, "-").includes(X.slug)); look("P-13", with_(b) ? "it already had the effect" : null); if (!with_(b)) { if (X.on.includes(degree) && !with_(a)) add("handed", `a player's ${power.id}: its effect is left to be put on by hand`, { want: X.slug, got: "none" }); else if (!X.on.includes(degree) && with_(a)) add("fault", `a player's ${power.id} missed and its effect is on`, { want: "none", got: X.slug }); } }
  return out; }
/** What ends when a hero is knocked out (P-14): the kinetic aura (Rage of Elements pg. 14, "deactivates if you're knocked out") and a stance (Player Core, Stance). Looked at when the next creature's turn is over. */
export function endsAtZero(rec, n) {
  const T = rec.turns[n], next = rec.turns[n + 1], out = []; if (!T.start || !T.end || !next?.end) return out; const kept = t => (t?.effects ?? []).filter(e => /kinetic[- ]aura|stance/i.test(`${e.name ?? ""} ${e.slug ?? ""}`)).map(e => e.name ?? e.slug);
  for (const [id, b] of Object.entries(T.start.tokens)) { const a = T.end.tokens[id], z = next.end.tokens[id]; if (b.side !== "party" || b.hp <= 0 || !a || a.hp > 0 || !kept(b).length) continue; const back = !z || z.hp > 0; look("P-14", back ? "it was up again at once" : null); if (!back && kept(z).length) out.push({ check: "P-14", sev: "fault", sig: "an aura or stance is still on a hero who was knocked out", token: id, want: "none", got: kept(z).join(", ") }); }
  return out; }
/** Tangle Vine's effect lasts 1 round (Player Core pg. 362): off when its caster's next turn is over, unless cast on it again. */
export function vineEnds(rec, n) {
  const out = []; for (const P of rec.turns[n].powers ?? []) { if (P.id !== "tangle-vine" || !["success", "criticalSuccess"].includes(P.outcome)) continue; const k = rec.turns.findIndex((t, i) => i > n && t.who === P.who), t = rec.turns[k], id = P.targets[0]; if (!t?.end || !t.end.tokens[id]) { look("P-15", "the fight was over first"); continue; } if (rec.turns.slice(n + 1, k + 1).some(x => (x.powers ?? []).some(q => q.id === "tangle-vine" && q.targets.includes(id)))) { look("P-15", "cast on it again"); continue; }
    look("P-15"); const a = t.end.tokens[id], on = (a.effects ?? []).filter(e => /tangle[- ]vine/i.test(`${e.name ?? ""} ${e.slug ?? ""}`)).map(e => e.name ?? e.slug); if (on.length || P.outcome === "criticalSuccess" && !P.before.tokens[id].conds.some(c => c.slug === "immobilized") && cond(a, "immobilized")) out.push({ check: "P-15", sev: "fault", sig: "a Tangle Vine is still on after its round", token: id, want: "gone", got: on.join(", ") || "immobilized" }); }
  return out; }
/** What a party member's power did against what its own words say. Whose hand did it is counted apart (T-7), never a fault. */
export function judgePower(P, power, msgs) {
  const out = [], add = (check, sev, sig, f = {}) => out.push({ check, sev, sig, item: power.id, ...f }), cards = P.events.filter(e => e.k === "msg").map(e => msgs[e.id]).filter(Boolean);
  const has = (t, w) => { const [s, v] = [w].flat(), c = cond(t, s); return !!c && (v == null || (c.value ?? 0) >= v); };
  for (const id of P.mended ?? []) { const b = P.before.tokens[id], a = P.after.tokens[id]; if (!b || !a || !P.gave) continue; if (P.passed?.includes(id)) { look("P-5, a hero's healing", "it couldn't reach that one"); if (a.hp > b.hp && cantBe(b, "healing", TRAITS[power.id])) add("P-5", "fault", "a player's wave healed one immune to it", { token: id, want: 0, got: a.hp - b.hp }); continue; } const want = Math.min(b.max - b.hp, P.gave), got = a.hp - b.hp; look("P-5, a hero's healing"); if (P.mendedByHand?.includes(id)) add("P-5", "handed", "a player's wave of healing is left to be applied by hand", { token: id, want, got: 0 }); else if (got !== want) add("P-5", "fault", "a player's heal didn't give what was rolled", { token: id, want, got }); for (const f of risen(b, a)) add("C-13b", "fault", f.sig, { token: id, want: f.want, got: f.got }); }
  if (power.wave && !P.targets.length) return out;
  if (power.kind === "shield") { if (!P.after.tokens[P.who]?.shield?.raised) add("C-9", "fault", "a player raised a shield and it isn't raised"); return out; }
  if (power.roll === "save") { /* each target's own save, from where Toolbelt keeps it, and once the damage it gives */
    const own = cards.filter(m => m.type === "damage-roll" && (!m.token || m.token === P.who)), d = own.find(m => String(m.text ?? "").toLowerCase().startsWith(power.id.replace(/-/g, " "))) ?? own[0]; /* a monster that took a reaction to it rolls its own damage first */ if (!d && !(power.on && !power.damage)) { add("P-5", "unsure", "a player's save spell never rolled its damage"); return out; }
    for (const id of P.targets) { const r = P.saves?.[id], b = P.before.tokens[id], a = P.after.tokens[id]; if (!b || !a) continue; if (!r) { add("P-5", "unsure", "a monster's save on a player's spell can't be read", { token: id }); continue; }
      const k = { criticalSuccess: 0, success: .5, failure: 1, criticalFailure: 2 }[r], parts = (d?.rolls[0].instances ?? []).filter(i => !i.persistent).map(i => ({ type: i.type, total: Math.floor(i.total * k) })), w = parts.length ? afterIWR(parts, b.iwr, []) : d ? null : 0; if (w == null) { if (parts.some(i => i.total > 0) && pool(a) === pool(b) && !P.byHand) add("P-5", "handed", "a player's spell: the damage is left to be applied by hand", { token: id, want: "what its resistances leave of it", got: 0 }); continue; } const want = Math.min(pool(b), Math.max(0, w - (b.hardness ?? 0))), lost = pool(b) - pool(a);
      if (!P.byHand && want > 0 && lost === 0) add("P-5", "handed", "a player's spell: the damage is left to be applied by hand", { token: id, want, got: 0 }); else if (lost !== want && !keptUp(b, a, want)) add("P-5", "fault", "a player's spell didn't do what its save says", { token: id, want: `${want} (${r})`, got: lost });
      for (const x of power.on?.[r] ?? []) if (!has(a, x) && !cantBe(b, [x].flat()[0], TRAITS[power.id])) add("P-8", "handed", `a player's ${power.id}: ${[x].flat()[0]} is left to be put on by hand`, { token: id }); out.push(...ridersOf(P, power, id, r)); }
    return out; }
  if (power.roll === "attack") { /* one attack roll of its own: nothing on a miss; on a hit its damage, doubled by a critical hit; what each degree puts on */
    const m = cards.find(m => ["spell-attack-roll", "attack-roll"].includes(m.type) && m.token === P.who), t = P.targets[0], b = P.before.tokens[t], a = P.after.tokens[t]; if (!m?.outcome || !b || !a) { add("P-5", "unsure", "a player's attack spell or blast shows no attack roll"); return out; } P.outcome = m.outcome; look("P-5, a hero's attack roll");
    const die = m.rolls[0]?.dice?.find(x => x.faces === 20)?.results ?? [], right = m.dc != null && die.length === 1 ? degreeOf({ total: m.rolls[0].total, die: die[0], dc: m.dc }) : null; if (right && right !== m.outcome && right !== m.unadjusted) add("P-5", "fault", "a player's attack roll has the wrong degree", { token: t, want: right, got: `${m.outcome} (${m.rolls[0].total} against ${m.dc})` });
    if (P.n > 0 && !(m.mods ?? []).some(x => /multiple-attack/.test(x[0] ?? "") && x[1] < 0)) add("P-5", "unsure", "a player's second attack carries no multiple attack penalty", { got: JSON.stringify(m.mods) });
    const hit = ["success", "criticalSuccess"].includes(m.outcome), d = cards.find(x => x.type === "damage-roll" && x.token === P.who), lost = pool(b) - pool(a), other = Object.values(power.on ?? {}).flat().map(w => [w].flat()[0]);
    if (!hit) { if (lost > 0) add("P-5", "fault", "a player's attack missed and still hurt", { token: t, want: 0, got: lost }); for (const s of new Set(other)) if (cond(a, s) && !cond(b, s)) add("P-8", "fault", `a player's ${power.id} missed and ${s} is on the target`, { token: t, want: "nothing", got: s }); return out; }
    if (power.damage) { if (!d) add("P-5", "unsure", "a player's attack hit and rolled no damage"); else { const k = m.outcome === "criticalSuccess" && !/Critical/i.test(d.text ?? "") ? 2 : 1; P.twice = k === 2; const parts = (d.rolls[0].instances ?? []).filter(i => !i.persistent).map(i => ({ type: i.type, total: i.total * k })), w = parts.length ? afterIWR(parts, b.iwr, []) : null, want = w == null ? null : Math.min(pool(b), Math.max(0, w - (b.hardness ?? 0)));
      if ((want > 0 || want == null && parts.some(i => i.total > 0)) && lost === 0) add("P-5", "handed", "a player's attack: the damage is left to be applied by hand", { token: t, want: want ?? "what its resistances leave of it", got: 0 }); else if (want != null && lost !== want && !keptUp(b, a, want)) add("P-5", "fault", "a player's attack didn't do what was rolled", { token: t, want: `${want} (${m.outcome})`, got: lost }); } }
    for (const w of power.on?.[m.outcome] ?? []) if (!has(a, w) && !cantBe(b, [w].flat()[0], TRAITS[power.id])) add("P-8", "handed", `a player's ${power.id}: ${[w].flat()[0]} is left to be put on by hand`, { token: t }); out.push(...ridersOf(P, power, t, m.outcome));
    return out; }
  if (power.heals) { const t = P.targets[0], b = P.before.tokens[t], a = P.after.tokens[t]; if (b && a && !P.byHand && b.hp < b.max && a.hp <= b.hp) add("P-5", "handed", "a player's heal is left to be applied by hand");
    else if (b && a && !P.byHand) { const d = cards.find(m => m.type === "damage-roll" && m.token === P.who), total = d?.rolls[0]?.total, want = Math.min(b.max - b.hp, total ?? NaN); look("P-5, a hero's healing", Number.isFinite(want) ? null : "no roll of it was found"); if (Number.isFinite(want) && a.hp - b.hp !== want) add("P-5", "fault", "a player's heal didn't give what was rolled", { token: t, want, got: a.hp - b.hp }); }
    if (b && a) for (const f of risen(b, a)) add("C-13b", "fault", f.sig, { token: t, want: f.want, got: f.got }); return out; }
  if (power.roll === "check") { const m = cards.find(m => ["skill-check", "check"].includes(m.type) && (m.token === P.who || m.token == null)); if (!m?.outcome) { add("P-8", "unsure", "a player's action shows no result"); return out; } P.outcome = m.outcome;
    const b = P.before.tokens[P.targets[0]], a = P.after.tokens[P.targets[0]], want = power.on?.[m.outcome] ?? [], other = Object.values(power.on ?? {}).flat().map(w => [w].flat()[0]);
    for (const w of want) { const slug = [w].flat()[0]; if (cantBe(b, slug, TRAITS[power.id])) { if (!has(b, w) && has(a, w)) add("P-8", "fault", `a player's ${power.id}: ${slug} is on a target immune to it`, { want: "nothing", got: slug }); continue; } if (!has(a, w)) add("P-8", "handed", `a player's ${power.id}: ${slug} is left to be put on by hand`, { want: [w].flat().join(" "), got: a?.conds.map(c => c.slug).join() }); }
    if (!want.length) for (const s of new Set(other)) if (cond(a, s) && !cond(b, s)) add("P-8", "fault", `a player's ${power.id} failed and ${s} is on the target`, { want: "nothing", got: s }); }
  return out;
}

/* PF2e's own words for whose damage it is: "X takes 5 damage", "X 's shield absorbs 5", "X is unscathed"; a venom's name can come first */
const tookIt = (name, text) => ["takes", "'s shield", "is unscathed"].some(w => text.includes(`${name} ${w}`) || text.includes(name + w));
/** A turn the module played by itself (Auto, the way a real game is run): no single step was seen, so its cards are judged in their order. Every roll's degree; the
    penalty of each melee Strike, when the turn held nothing but moves and Strikes and the monster's conditions stayed as they were; and what each creature lost
    against what PF2e's own cards say it took. */
export function judgeAuto(T, msgs) {
  const out = [], add = (check, sig, want, got, x = {}) => out.push({ check, sev: "fault", sig: `${sig} (Auto)`, want, got, ...x }), cards = (T.autoEvents ?? []).filter(e => e.k === "msg").map(e => msgs[e.id]).filter(Boolean); if (!T.autoEvents) return out;
  const die = m => m.rolls?.[0]?.dice?.find(d => d.faces === 20)?.results ?? [], me = T.start?.tokens?.[T.who], after = (T.autoLast ?? T.end)?.tokens?.[T.who], same = t => (t?.conds ?? []).map(c => c.slug + (c.value ?? "")).sort().join(), simple = !!T.autoPlans && T.autoPlans.flat().every(s => (PLAIN.has(s.do) && !s.power) || ["none", "delay", "say"].includes(s.do));
  for (const m of cards) if (m.dc != null && m.outcome && m.type !== "flat-check" && m.rolls?.[0]?.total != null && die(m).length === 1) { look("G-11 on Auto"); const d = degreeOf({ total: m.rolls[0].total, die: die(m)[0], dc: m.dc }); if (d !== m.outcome && d !== m.unadjusted) add("G-11", "the degree is wrong", d, `${m.outcome} (${m.rolls[0].total} against ${m.dc})`); }
  let n = 0; for (const m of cards.filter(m => m.type === "attack-roll" && m.token === T.who)) { const it = T.autoItems?.[m.item], why = !it ? "its Strike isn't among its items" : !simple ? "a power in the same turn" : same(me) !== same(after) ? "its conditions changed in the turn" : it.traits.some(x => /^(range|thrown|volley)/.test(x)) ? "a ranged Strike" : cards.some(x => /^Interposing Earth R /.test(x.text)) ? "a Reactive Strike may be among them" : null, p = attackPenalty(me?.conds ?? [], { finesse: !!it?.traits.includes("finesse") });
    look("G-13 on Auto", why ?? (p.sure ? null : "two penalties that depend on its ability")); if (!why && p.sure && die(m).length === 1) { const want = it.bonus + mapOf(n, it.traits.includes("agile")) - p.penalty + (m.mods ?? []).filter(x => x[0] === "range-penalty").reduce((t, x) => t + x[1], 0) /* read from the card, not worked out: a bow beyond 60 feet (2026-12-30) */ + fromEffects(m.mods, me?.effects), got = m.rolls[0].total - die(m)[0]; if (want !== got) add("G-13", "the attack bonus is wrong", `${want} (attack ${n + 1})`, `${got}: ${JSON.stringify(m.mods)}`); } n++; }
  /* each creature: what went, against what its cards say was taken (Ferocity: at 1, one more wounded) */
  const hurtBefore = t => cond(t, "wounded")?.value ?? 0, up = id => { const a = T.start?.tokens?.[id], z = (T.autoLast ?? T.end)?.tokens?.[id]; return !!a && z?.hp === 1 && hurtBefore(z) > hurtBefore(a); };
  for (const id of new Set([...T.autoEvents.filter(e => e.k === "hp" && e.now < e.was).map(e => e.token), ...Object.values(T.start?.tokens ?? {}).filter(t => cards.some(m => (m.damageTaken || m.type === "damage-taken") && tookIt(t.name, m.text))).map(t => t.id)])) { const t = T.start?.tokens?.[id], l = T.autoEvents.filter(e => e.k === "hp" && e.token === id), told = cards.filter(m => (m.damageTaken || m.type === "damage-taken") && t && tookIt(t.name, m.text)).map(m => takenBy(m.text)), twins = Object.values(T.start?.tokens ?? {}).filter(x => x.name === t?.name).length > 1;
    const lost = l.filter(e => e.now < e.was).reduce((k, e) => k + e.was - e.now, 0), why = !t ? "it came in the middle" : twins ? "two of one name" : told.includes(null) ? "a card that can't be read" : l.length && l.at(-1).now <= 0 ? "it went down" : up(id) && told.reduce((k, x) => k + x, 0) >= pool(t) ? "an ability kept it at 1" : null; look("G-2 on Auto", why); const sum = told.reduce((k, x) => k + x, 0); if (!why && sum !== lost) add("G-2", "hit points lost aren't what the damage cards say", sum, lost, { token: id }); }
  return out;
}

/** A Delay (Player Core, Delay; 0.80.0's "together" asks for it): the monster comes back right after the creature it waited for, once, that same round, with a whole
    turn. When that one fell first, it comes back in that one's place (seen live, warband 3101). A hero who went down moves in the order, so another place in the same round is only asked about. */
export function comesBack(rec, n) {
  const T = rec.turns[n], sub = T.subs?.find(s => s.steps.some(S => S.step?.do === "delay" && !["manual", "stopped"].includes(S.state))) ?? null; if (!sub) return [];
  const step = sub.steps.find(S => S.step.do === "delay").step, after = sub.labels?.[step.after] ?? null, rest = rec.turns.slice(n + 1), k = rest.findIndex(x => x.who === T.who), back = k < 0 ? null : rest[k], one = (sev, sig, want, got) => [{ check: "P-12", sev, sig, token: T.who, want, got }];
  if (T.subs.some(s => s.steps.some(S => S.step.do !== "delay"))) return one("fault", "it did something else in a turn it Delayed", "nothing but the Delay", T.subs.flatMap(s => s.steps.map(S => S.step.do)).join());
  if (!back || back.round !== T.round) { const over = !rest.some(x => x.round > T.round), dead = rest.some(x => { const t = x.end?.tokens?.[T.who]; return x.round === T.round && t && (t.dead || t.hp <= 0); }); look("P-12", over || dead ? "it fell, or the fight ended, before it came back" : null); return over || dead ? [] : one("fault", "a monster that Delayed never came back that round", `after ${step.after}`, "no turn"); }
  look("P-12"); const by = k ? rest[k - 1].who : null, fell = (t => t && (t.dead || t.hp <= 0))(back.start?.tokens?.[after]), out = after && by !== after && !fell ? one("unsure", "a monster that Delayed came back in another place", step.after, rest[k - 1]?.name ?? "at once") : [], left = (back.subs?.[0]?.packet?.you ?? back.packet?.you)?.actionsLeft;
  if (rest.filter(x => x.who === T.who && x.round === T.round && !x.subs?.some(s => s.steps.some(S => S.step?.do === "delay"))).length > 1) out.push(...one("fault", "a monster that Delayed had two turns that round", 1, 2)); if (left === 0) out.push(...one("fault", "back from a Delay with no actions", 3, 0)); return out;
}
/** What a plan said to do after a miss (0.81.0): a Grab that costs an action with "miss": "strike", right after a Strike that missed, is that Strike once more. */
export function strikesAgain(T, msgs) {
  const out = []; (T.autoPlans ?? T.subs.map(s => s.case?.steps ?? [])).forEach((plan, k) => plan.forEach((p, i) => { if (p?.miss !== "strike") return; const steps = T.subs[k]?.steps ?? [], was = steps.find(S => S.i === i - 1), now = steps.find(S => S.i === i), roll = was?.events?.map(e => e.k === "msg" ? msgs[e.id] : null).find(m => m?.type === "attack-roll" && m.token === T.who);
    look("G-3, a second Strike", !roll ? "the Strike before it wasn't seen" : !now ? "the plan stopped before it" : null); if (!roll || !now) return; const missed = ["failure", "criticalFailure"].includes(roll.outcome), same = now.step.do === "strike" && now.step.item === was.step.item && now.step.target === p.target;
    if (missed && !same) out.push({ check: "G-3", sev: "fault", sig: "its Strike missed and it didn't Strike again, as its plan said", step: i, item: p.item, want: `strike at ${p.target}`, got: `${now.step.do} ${now.step.item ?? ""} at ${now.step.target ?? "-"}` });
    if (!missed && now.step.do === "strike") out.push({ check: "G-3", sev: "unsure", sig: "its Strike hit and it Struck again instead of its follow-up", step: i, item: p.item, want: p.item, got: "strike" }); })); return out;
}
/** A Feint's off-guard ends (Player Core, Feint): won, with the turn it was won in at the latest; won or lost critically, at the end of the feinter's next turn. */
export function feintsEnd(rec) {
  const out = [], on = [], edgeOf = E => E.turn ?? rec.edges.indexOf(E);
  for (const E of rec.edges) { const n = edgeOf(E), T = rec.turns[n]; for (const s of T?.subs ?? []) for (const S of s.steps) if (S.step.mode === "check" && S.step.check === "feint") { const m = (S.events ?? []).map(e => e.k === "msg" ? rec.msgs[e.id] : null).find(x => x?.type === "skill-check"), foe = s.labels?.[S.step.target]; for (const [id, last] of m?.outcome === "success" ? [[T.who, n]] : m?.outcome === "criticalSuccess" ? [[T.who, null]] : m?.outcome === "criticalFailure" ? [[foe, null]] : []) for (const e of feints(S.after?.tokens?.[id])) if (!feints(S.before?.tokens?.[id]).some(x => x.id === e.id)) on.push({ id: e.id, token: id, by: T.who, turn: n, last }); }
    for (const g of on) if (!g.over && (g.last === n || (g.last == null && E.from === g.by && n > g.turn))) { g.over = true; look("L-2, a Feint"); if (feints(E.after.tokens[g.token]).some(e => e.id === g.id)) out.push({ turn: n, check: "L-2", sev: "fault", sig: "a Feint's off-guard outlasts its time", token: g.token, want: g.last == null ? "gone at the end of the feinter's next turn" : "gone with this turn", got: "still on" }); } }
  return out;
}
/** The whole fight. Findings carry `turn`, the place in rec.turns, so a fault's file can hold that turn alone. */
export function judgeBout(rec, limits = LIMITS, unproven = UNPROVEN) {
  const out = [], push = (turn, l) => { for (const f of l) out.push({ step: null, item: null, want: null, got: null, ...f, sev: f.sev === "fault" && unproven.has(f.check) ? "unsure" : f.sev, creature: f.creature ?? (f.token && nameOf(turn, f.token)) ?? rec.turns[turn]?.name ?? rec.id, turn, where: `${rec.id}@${turn}` }); };
  const nameOf = (n, id) => (rec.turns[n]?.start ?? rec.turns[n]?.end)?.tokens?.[id]?.name ?? null, edgeInto = {}, edgeOf = E => E.turn ?? rec.edges.indexOf(E); for (const E of rec.edges) edgeInto[edgeOf(E) + 1] = E;
  const ages = {}, order = Math.max(2, rec.order ?? 6), seen = new Set(), plain = { all: 0, back: 0, why: {} }; lookedAt(); for (const p of rec.turns.flatMap(t => t.powers ?? [])) if (p.outcome) look("P-5, a hero's attack roll");   /* judged as it was played */
  const fear = fearHeld(rec);
  rec.turns.forEach((T, n) => push(n, [...comesBack(rec, n), ...endsAtZero(rec, n), ...vineEnds(rec, n), ...(T.side === "monster" ? strikesAgain(T, rec.msgs) : [])])); for (const { turn, ...f } of feintsEnd(rec)) push(turn, [f]);
  rec.turns.forEach((T, n) => {
    const E = edgeInto[n], add = (check, sev, sig, f = {}) => push(n, [{ check, sev, sig, ...f }]);
    if (T.stall && T.side !== "monster") add("RIG", "unsure", `the stand-in's own turn stopped: ${String(T.stall).replace(/\d+/g, "#")}`); else if (T.stall) { if (!T.subs?.some(s => s.steps.some(S => S.stall))) add("G-5", "fault", `the turn hung: ${String(T.stall).replace(/\d+/g, "#")}`, { got: T.note ?? null }); }   /* a step that hung is raised by the referee */
    if (T.side === "monster") {
      const me = E?.before?.tokens?.[T.who] ?? T.start?.tokens?.[T.who], first = T.subs[0]?.packet?.you ?? T.packet?.you;
      const loose = (E?.loose ?? []).includes(T.who);
      look("C-5", !first ? "no turn was asked for" : loose || !me ? "its conditions were left to the GM" : null);
      if (first && me && !loose) { /* slowed as the turn begins counts for that turn: the actions come last (Player Core pg. 435) */ const then = E?.after?.tokens?.[T.who], late = (then?.conds ?? []).filter(c => c.slug === "slowed" && c.value !== cond(me, "slowed")?.value), left = !!then && !!cond(me, "slowed") && !cond(then, "slowed"), want = actionsAtStart([...me.conds.filter(c => !(late.length || left) || c.slug !== "slowed"), ...late, ...(T.slow ?? alwaysSlowed(T.subs[0]?.items))]); if (first.actionsLeft !== want) add("C-5", late.length || left ? "unsure" : "fault", "actions at the start", { want, got: first.actionsLeft }); }
      if (T.askMs > limits.askMs) add("G-5", "fault", "the turn was asked for late", { want: limits.askMs, got: T.askMs });
      const why = new Set(); const back = []; let spent = 0, sure = true, had = first?.actionsLeft ?? 3;
      for (const sub of T.subs) { const l = judgeCase(sub).filter(f => ALLOWED.includes(f.check));
        /* a turn that hung is said once, and what an error says once a fight */
        push(n, l.filter(f => { if (f.check !== "G-15") return true; if (seen.has(f.sig)) return false; seen.add(f.sig); return true; }));
        for (const S of sub.steps) { const c = S.again ? 0 : costOf(S.step, sub.packet); /* asked anew with its action unspent */ if (c == null) sure = false; else spent += c;
          /* the packet's word for what a power costs, against its stat block's */
          const own = ["ability", "spell"].includes(S.step.do) ? textOf(sub, S.step)?.cost : null; if (["ability", "spell"].includes(S.step.do) && !S.step.power) { look("G-4, the sheet's cost", own == null ? "its stat block gives none" : c == null ? "the packet gives none" : null); if (own != null && c != null && c !== own && !S.again) add("G-4", "unsure", "a power's cost isn't its stat block's", { step: S.i, item: S.step.itemName ?? S.step.item, want: own, got: c }); } back.push(S); if (PLAIN.has(S.step.do) && !S.step.power) { plain.all++; if (S.state === "manual") { plain.back++; const w = `${S.step.do}: ${kind(S.note)}`; plain.why[w] = (plain.why[w] ?? 0) + 1; } } if (S.ms > limits.stepMs && !S.stall) add("G-5", "fault", "a step took too long", { step: S.i, item: S.step.do, want: limits.stepMs, got: S.ms }); } }
      /* what changed between one judged step and the next, and after the last, belongs to nobody: it came late or twice */
      { const S = T.subs.flatMap(s => s.steps); for (const [k, s] of S.entries()) { const z = S[k + 1]?.before ?? (T.auto ? T.unclear ? null : T.autoLast : T.end); if (!z || !s.after?.tokens) continue; for (const [id, t] of Object.entries(s.after.tokens)) { const q = z.tokens[id]; if (!q || T.loose?.includes(id)) continue; if (pool(t) !== pool(q)) add("L-0", "fault", "hit points changed after a step was over", { token: id, want: pool(t), got: pool(q) }); } } }
      /* on Auto its steps are judged as told apart (follow.mjs); the turn's cards as a whole are a second look, said only where the first was silent */
      const apart = T.auto && !T.unclear && T.subs.some(s => s.steps.length); if (T.auto) { look("turns on Auto, step by step", apart ? null : T.unclear ? "a step couldn't be told apart" : T.subs.length ? "no step was done" : "it wasn't followed"); look("change of turn after Auto", rec.edges.some(E => edgeOf(E) === n) ? null : n === rec.turns.length - 1 ? "the fight ended with it" : "its moment wasn't seen"); const said = apart ? out.filter(f => f.turn === n) : []; for (const f of judgeAuto(T, rec.msgs)) if (!said.some(x => x.check === f.check && (!f.token || !x.token || x.token === f.token))) add(f.check, f.sev, f.sig, f); }
      if (T.auto && !apart) for (const e of T.hits ?? []) if (e.now < e.was && !e.shown) add("G-2", "unsure", "hit points lost with no damage card (Auto)", { token: e.token, want: e.was, got: e.now });
      look("G-4", T.auto && !apart ? "on Auto, not step by step" : sure ? null : "a cost that can't be read"); if (sure && (!T.auto || apart) && spent > had) add("G-4", "fault", "more actions than it had", { want: had, got: spent });
      for (const f of notOwed(back, T.owed, rec.versions?.["lythara-encounter-builder"], rec.msgs)) add(f.check, f.sev, f.sig, f);
      if (T.autoStays) add("G-5", "fault", T.autoStays === "plain" ? "Auto finished its turn and didn't end it" : "Auto didn't end the turn after the last line was closed", { got: T.doneFor?.join("; ") });
      for (const f of handedOver(back, T.owed, rec.msgs, rec.versions?.["lythara-encounter-builder"])) add(f.check, f.sev, f.sig, f);
      for (const t of T.tried ?? []) if (t.tag === "mustRefuse") { if (t.ok) add("P-8", "fault", "a held monster's Stride was accepted", { got: JSON.stringify(t.steps) }); else if (!/grab|restrain|held|hold|immobil|can.t move/i.test(t.reason ?? "")) add("P-8", "unsure", "a held monster's Stride was refused for something else", { got: t.reason }); } else if (t.answer && !t.ok) { const s = `refused: ${String(t.reason ?? "").replace(/\d+/g, "#").replace(/\b(E|F|M)#/g, "$1").slice(0, 70)}`; if (!why.has(s)) { why.add(s); add("K-10", "unsure", s, { got: t.reason }); } }
      if (T.cards > limits.cardsATurn) add("G-6", "fault", "too many cards in one turn", { want: limits.cardsATurn, got: T.cards });
    }
    for (const P of T.powers ?? []) push(n, P.found ?? []); if (T.recovery) push(n, judgeRecovery(T.recovery, rec.msgs));
  });
  /* a grip lasts to the end of the gripper's next turn (Player Core pg. 235); gripped again in that turn, it goes on */
  const holds = (g, n) => (rec.turns[n]?.subs ?? []).some(s => s.steps.some(S => S.step.mode === "check" && S.step.check === "grapple" && s.labels?.[S.step.target] === g.token && !["manual", "stopped"].includes(S.state) && !(S.events ?? []).some(e => e.k === "msg" && rec.msgs[e.id]?.type === "skill-check") && S.before?.tokens?.[g.token]?.conds.some(c => c.slug === g.slug)));   /* Grab at one it holds goes on without a roll (Monster Core, Grab) */
  const fast = new Map(); for (const T of rec.turns) for (const s of T.subs ?? []) for (const S of s.steps) if (S.step.do === "strike") for (const e of S.events ?? []) if (e.k === "item+" && ["grabbed", "restrained"].includes(e.slug)) fast.set(e.id, s.packet?.you?.strikes?.find(x => x.id === S.step.item)?.reach ?? 5);   /* a hit that simply grabs (0.78.0) has no check and no end: it holds as far as the Strike reaches */
  const grips = []; for (const E of rec.edges) { const n = edgeOf(E), T = rec.turns[n], evs = [...(T?.subs ?? []).flatMap(s => s.steps.flatMap(S => S.events)), ...(T?.powers ?? []).flatMap(P => P.events ?? [])], expect = [], off = l => { for (const e of l) if (e.k === "item-") for (const g of grips) if (g.turn < n && g.token === e.token && g.slug === e.slug) g.over = true; }; off(evs);
    /* let go on somebody's turn that keeps no events of its own */
    for (const g of grips) if (g.turn < n && !cond(E.before.tokens[g.token], g.slug)) g.over = true;
    /* gripped again: its own check, at the one it holds */
    const again = g => evs.some(e => { const m = e.k === "msg" ? rec.msgs[e.id] : null; return m?.type === "skill-check" && ["success", "criticalSuccess"].includes(m.outcome) && (m.token == null || m.token === g.by) && (m.target == null || m.target === g.token); });
    for (const g of grips.filter(g => !g.over && g.reach && !g.far)) { const b = E.before.tokens[g.by], t = E.before.tokens[g.token], d = b && t && b.hp > 0 ? apartOf(b, t) : 0; look("C-3c"); if (d > g.reach && cond(E.after.tokens[g.token], g.slug) && !grips.some(x => x !== g && !x.over && x.token === g.token)) { g.far = true; push(n, [{ check: "C-3c", sev: "unsure", sig: `${g.slug} goes on out of the Strike's reach`, token: g.token, want: `gone past ${g.reach} feet`, got: `still on at ${d} feet` }]); } }
    for (const g of grips.filter(g => !g.over && !g.reach && g.by === E.from && g.turn < n)) { look("C-3b"); if (again(g) || holds(g, n)) { g.turn = n; continue; } if (grips.some(x => !x.over && x.gone == null && x.token === g.token && x.slug === g.slug && x.by !== g.by)) continue;   /* somebody else still holds it */ g.over = true; expect.push(`${g.token}|${g.slug}`); const c = cond(E.after.tokens[g.token], g.slug); if (c) push(n, [{ check: "C-3b", sev: "fault", sig: `${g.slug} outlasts the end of the gripper's next turn`, token: g.token, want: "gone", got: `still on, held by ${nameOf(n, g.by)}` }]); }
    off(E.events ?? []); for (const e of evs) if (e.k === "item+" && ["grabbed", "restrained"].includes(e.slug)) grips.push({ token: e.token, slug: e.slug, by: E.from, turn: n, reach: fast.get(e.id) ?? null });
    /* one that is down or gone holds nobody: said once, when a whole change of turn has passed since */
    for (const g of grips.filter(g => !g.over && !g.said)) { const b = E.before.tokens[g.by]; if (b && !b.dead && b.hp > 0) continue; if (g.gone == null) { g.gone = n; continue; } if (cond(E.after.tokens[g.token], g.slug) && !grips.some(x => !x.over && x.gone == null && x.token === g.token && x.by !== g.by)) { g.said = true; push(n, [{ check: "C-3b", sev: "unsure", sig: `${g.slug} goes on with nobody left to hold it`, token: g.token, want: "gone", got: "still on" }]); } }
    push(n, judgeEdge(E, rec.msgs, ages, order, expect, T?.start?.tokens?.[E.from] ?? null, fear)); for (const r of E.stuck ?? []) push(n, [{ check: "G-5", sev: "fault", sig: `a turn that is over is still ${r}`, got: r }]); }
  /* L-2: a condition whose text gives it so many rounds is gone when they are over ("for 1 round": by the start of the next turn of whoever put it on). Said a whole turn of
     that creature later, so that no reading of "until the end of its next turn" is called wrong */
  const timed = []; rec.turns.forEach((T, n) => { for (const s of T.subs ?? []) for (const S of s.steps) { if (!["strike", "ability", "spell"].includes(S.step.do)) continue; const text = textOf(s, S.step); if (!text) continue; const read = readText(text.html, s.names), all = [...Object.values(read.degrees).flatMap(d => d.conditions), ...read.links];
    for (const e of S.events) if (e.k === "item+") { const l = all.filter(k => k.slug === e.slug); if (!l.length) continue; const said = String(text.html).replace(/@(?:Check|Damage|Template)\[[^\]]*\]/g, "").split(new RegExp(`\\b${e.slug.replace(/-/g, "[ -]")}\\b`, "i")).length - 1, plainly = said <= l.length && l.every(k => k.rounds); /* one degree's "for 1 minute" can stand in words with no link */ look("L-2", plainly ? null : "its text gives no plain length"); if (plainly) timed.push({ id: e.id, token: e.token, slug: e.slug, by: T.who, turn: n, rounds: Math.max(...l.map(k => k.rounds)), begun: 0 }); } } });
  for (const E of rec.edges) { const n = edgeOf(E); for (const g of timed) if (!g.said && g.turn <= n && E.to === g.by && ++g.begun > g.rounds && E.after.tokens[g.token]?.conds.some(c => c.id === g.id)) { g.said = true; push(n, [{ check: "L-2", sev: "fault", sig: `${g.slug} outlasts the rounds its text gives`, token: g.token, want: `${g.rounds} round${g.rounds > 1 ? "s" : ""}`, got: `still on after ${g.begun} turns of ${nameOf(n, g.by)}` }]); } }
  /* the turn each card came in, so that a finding stands where its cause is */
  const cameIn = {}; rec.turns.forEach((T, n) => { for (const e of [...(T.subs ?? []).flatMap(s => s.steps.flatMap(S => S.events ?? [])), ...(T.powers ?? []).flatMap(P => P.events ?? []), ...(T.autoEvents ?? [])]) if (e.k === "msg") cameIn[e.id] ??= n; }); for (const E of rec.edges ?? []) for (const e of E.events ?? []) if (e.k === "msg") cameIn[e.id] ??= edgeOf(E);
  const turnOf = id => cameIn[id] ?? rec.turns.length - 1; for (const f of oddWords(rec.msgs, Object.assign({}, ...rec.turns.map(T => T.owed ?? {})))) push(turnOf(f.card), [f]);
  /* a hero's own "a success on this save is a critical success" was told on the card and not done (TF-24: a save asked without the power's traits) */
  const told = new Set(); for (const [id, m] of Object.entries(rec.msgs ?? {})) if (m.type === "saving-throw") { const note = /(?:roll|get) a success on an?\b[^.]*\bsav[^.]*critical success|succeed (?:at|on) an?\b[^.]*\bsav[^.]*critical success/i.test(m.text ?? ""); look("P-13", note ? null : "no such ability spoke"); const k = `${m.token}|${m.itemName}`; if (note && m.outcome === "success" && !told.has(k) && told.add(k)) push(turnOf(id), [{ check: "P-13", sev: "unsure", sig: "a hero's ability makes this save a critical success, and it stayed a success", token: m.token, item: m.itemName, want: "criticalSuccess", got: "success" }]); }
  const at = rec.turns.length - 1; for (const m of rec.meter ?? []) { if (m.flagBytes > limits.flagBytes) { push(at, [{ check: "G-6", sev: "fault", sig: "the fight's record is too large", want: limits.flagBytes, got: m.flagBytes }]); break; } }
  const big = Math.max(0, ...(rec.meter ?? []).map(m => m.maxUpdate)); if (big > limits.maxUpdate) push(at, [{ check: "G-6", sev: "fault", sig: "one write to the fight's record is too large", want: limits.maxUpdate, got: big }]);
  /* does it slow down? the middle step of the last three rounds against the first three's */
  const r = rec.meter ?? []; if (r.length >= 8) { const a = middle(r.slice(0, 3).flatMap(m => m.stepMs)), z = middle(r.slice(-3).flatMap(m => m.stepMs)); if (a && z && z > a * limits.growth) push(at, [{ check: "G-6b", sev: "fault", sig: "steps take longer late in the fight", want: `at most ${Math.round(a * limits.growth)} ms`, got: `${z} ms` }]); }
  /* does anything pile up? the last three rounds against the first three */
  if (r.length >= 8) { const part = (k, l) => middle(l.map(m => m[k]).filter(Number.isFinite)), a = r.slice(0, 3), z = r.slice(-3), more = (sig, was, now, most) => { if (was != null && now != null && now > most) push(at, [{ check: "G-6b", sev: "fault", sig, want: `at most ${Math.round(most)}`, got: now }]); };
    const ask = l => middle(l.flatMap(m => m.askMs ?? [])), q = ask(a); more("a turn is asked for later and later", q, ask(z), Math.max((q ?? 0) * limits.askGrowth, (q ?? 0) + 1000)); const fx = part("effects", a); more("effects and conditions pile up", fx, part("effects", z), (fx ?? 0) * limits.effects + 5);
    const grow = l => middle(l.slice(1).map((m, n) => m.flagBytes - l[n].flagBytes).filter(Number.isFinite)), g = grow(r.slice(0, 5)); more("the fight's record grows faster late in the fight", g, grow(r.slice(-5)), Math.max((g ?? 0) * limits.bytesARound, (g ?? 0) + 5000)); }
  if (plain.back >= limits.handed.least && plain.back / plain.all > limits.handed.share) push(Math.max(0, at), [{ check: "G-3", sev: "fault", sig: "too many plain Strikes and moves went back to the GM", want: `fewer than ${Math.round(limits.handed.share * 100)} in 100`, got: `${plain.back} of ${plain.all}: ${Object.entries(plain.why).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([w, k]) => `${k} times ${w}`).join("; ")}` }]);
  /* one reaction a round, got back as its own turn begins (Player Core pg. 435); a few have more by their own words */
  { const used = new Map(); for (const [k, T] of rec.turns.entries()) { used.delete(T.who); for (const o of (rec.offered ?? []).filter(o => o.turn === k && o.pick === "do" && !o.error)) { look("K-19b"); const c = (used.get(o.token) ?? 0) + 1; used.set(o.token, c); if (c === 2) push(k, [{ check: "K-19b", sev: "unsure", sig: "a second reaction in one round", token: o.token, want: "one, unless its own words give more", got: c }]); } } }
  for (const [k, v] of Object.entries(ages)) if (v === 1 && k.endsWith("|due")) look("L-1", "the fight ended first");
  rec.looked = { ...lookedAt(), "plain steps": { judged: plain.all - plain.back, skipped: plain.why } };
  for (const w of new Set(rec.rig ?? [])) push(Math.max(0, at), [{ check: "RIG", sev: "unsure", sig: w }]);
  /* a fight that didn't end as a fight ends */
  if (rec.end && !FINE.test(rec.end)) { const stuck = ["wedged", "nobody's turn"].includes(rec.end); push(Math.max(0, at), [{ check: stuck ? "G-5" : "RIG", sev: stuck ? "fault" : "unsure", sig: `the fight ended by itself: ${rec.end}`, got: rec.stall ?? null }]); }
  /* the same error is logged several ways: said once */
  push(at, (rec.noise ?? []).filter(f => { if (/the stand-in/.test(f.sig)) { f.check = "RIG"; f.sev = "unsure"; } const k = f.sig.replace(/\s*\[No packages.*$/s, ""); if (seen.has(k)) return false; seen.add(k); f.sig = k; return true; }));
  return out;
}
