/* Holds the simulator against a fight recorded in real Foundry, card by card: node tools/sim/compare.mjs <record.json> [more ...] [--list]
   The record comes from the self-playing tester (tools/tester/bouts.mjs). Every number is worked out by the simulator's own code: the table as the record
   shows it is laid out in the engine, the recorded dice are handed to it, and what it makes of them is compared with the card. Nothing from a record
   belongs in this repo: it is read from the path given.
   Out: one JSON summary. Each check lands in "agree", "differ" or "cantJudge" (with why); "onTrust" counts what was taken from the record itself and so
   was NOT checked; "rulesMet" how often each rule came up at all and "rulesAgreed" how often
   the card then agreed: a rule at 0 has not been tested by these records. --list adds every difference, and every check that couldn't be judged, in plain English.
   Where the record leaves a creature's square open (a hero's own turn shows only its start and end), every square it may have stood in is tried; if they
   don't all give the same answer the check can't be judged. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cardOf, dataSource, dataWords, heroCard, loadCards } from "./cards.mjs";
import { C, C_NAME, DO, MAX, against, atk, attackNumbers, burn, canHit, canStand, fearFloor, gap, pen, playFight, put, saveMod, st, stuck } from "./engine.mjs";
import { CELLS, H, W } from "./maps.mjs";
import { damageMask, degreeOf, gapFt, HOUSE, readIwr } from "./rules.mjs";
import { record } from "./referee.mjs";

const DEGREE = ["criticalFailure", "failure", "success", "criticalSuccess"], PLAIN = ["critical failure", "failure", "success", "critical success"];
const KINDS = ["attack roll", "attack allowed", "damage roll", "HP change", "athletics or other check", "saving throw", "conditions", "stat block", "HP over a turn"];
const sum = l => l.reduce((a, b) => a + b, 0), signed = n => (n < 0 ? "- " : "+ ") + Math.abs(n);
const MOVES = new Set(["stride", "step", "flee", "crawl", "fly", "swim", "climb", "burrow", "leap"]);
const HELD = new Set(["grabbed", "restrained"]), SILENT = new Set(["off-guard", "immobilized"]);   /* the last two come along with a hold */
/* a card's own names for the penalties the engine works out */
const GROUP = { "multiple-attack-penalty": "map", "range-penalty": "range", prone: "prone", frightened: "ill", sickened: "ill", enfeebled: "ill", clumsy: "ill", stupefied: "ill", drained: "ill" };
const BASE_TYPES = new Set(["ability", "proficiency", "item"]);
const HARMLESS = new Set(["deafened", "persistent-damage", "wounded"]);   /* they change none of the numbers on an attack, a check, a save or a hit */
const STOP = Symbol("stop");

let known = null;
const cardNamed = name => { known ??= new Map(loadCards().map(c => [c.name.toLowerCase(), c])); return known.get(String(name).toLowerCase()) ?? known.get(String(name).replace(/\s+\d+$/, "").toLowerCase()) ?? null; };

/** One record compared. find(name): the simulator's card of that creature, or null (the tests hand in made-up ones). Out: { tally, trust, notes, quiet, met, agreed }. */
export function compare(rec, find = cardNamed) {
  const tally = Object.fromEntries(KINDS.map(k => [k, { agree: 0, differ: 0, cantJudge: 0, differBy: {}, cantBy: {} }])), trust = {}, met = {}, agreed = {}, notes = [], quiet = { empty: 0, unchanged: 0 };
  const add = (o, k) => { o[k] = (o[k] ?? 0) + 1; }, relied = why => add(trust, why);
  /* which rules a judged card touched, and whether it agreed */
  const rules = (ok, list) => { for (const [k, on] of Object.entries(list)) { met[k] ??= 0; agreed[k] ??= 0; if (on) { met[k]++; if (ok) agreed[k]++; } } };
  const msgs = Object.values(rec.msgs).sort((a, b) => a.t - b.t), turns = rec.turns, first = turns[0].start.tokens;
  const name = id => first[id]?.name ?? nameLater(id), nameLater = id => { for (const t of turns) if (t.start.tokens[id]) return t.start.tokens[id].name; return "someone"; };
  const turnOf = t => { let k = 0; for (let i = 0; i < turns.length; i++) if (turns[i].start.t <= t) k = i; return turns[k]; };
  const where = turn => `Turn ${turn.n} (round ${turn.round}, ${name(turn.who)}'s)`;
  const verdict = (kind, turn, how, reason, text = "") => { const k = tally[kind]; k[how]++; if (how === "agree") return; add(how === "differ" ? k.differBy : k.cantBy, reason); notes.push({ how, kind, reason, text: `${where(turn)}: ${text || reason}` }); };

  /* ---- the record's shape: steps of a monster and powers of a hero carry the table before and after them ---- */
  const segs = []; for (const turn of turns) { for (const s of turn.subs ?? []) for (const p of s.steps ?? []) if (p.before?.tokens) segs.push({ turn, before: p.before, after: p.after, events: p.events ?? [], step: p.step ?? {}, claim: p.claim ?? {}, said: p.said ?? "", mover: turn.who });
    for (const p of turn.powers ?? []) if (p.before?.tokens) segs.push({ turn, before: p.before, after: p.after, events: p.events ?? [], step: { do: "power", item: p.id }, claim: {}, said: "", mover: p.who }); }
  const segOf = m => segs.find(s => s.events.some(e => e.k === "msg" && e.id === m.id)) ?? null;
  const snaps = turns.flatMap(t => [{ ...t.start, turn: t }, ...segs.filter(s => s.turn === t).flatMap(s => [{ ...s.before, turn: t }, ...(s.after?.tokens ? [{ ...s.after, turn: t }] : [])]), { ...t.end, turn: t }]).filter(s => s.tokens);

  /* ---- the creatures ---- */
  const clean = {};   /* AC and saves with no condition, effect or raised shield on it */
  for (const s of snaps) for (const [id, k] of Object.entries(s.tokens)) if (!clean[id] && !k.conds.length && !k.effects.length && !k.shield?.raised) clean[id] = { ac: k.ac, saves: k.saves, max: k.max };
  const isHero = id => (first[id] ?? {}).side === "party", opt = (m, o) => m.options.includes(o), optN = (m, p) => { const o = m.options.find(x => x.startsWith(p)); return o ? Number(o.slice(p.length)) : null; };
  const baseOf = m => sum(m.mods.filter(([s, , t]) => s === "base" || BASE_TYPES.has(t)).map(x => x[1]));
  const isStrike = m => m.type === "attack-roll" && !!m.itemName && !opt(m, "item:type:spell"), checkOf = m => m.options.map(o => /^action:(trip|grapple|shove|escape|demoralize)$/.exec(o)?.[1]).find(Boolean) ?? null;
  const strikeSpecs = {}, athletic = {}, intimidating = {}, unarmed = {};
  for (const m of msgs) { if (!isHero(m.token)) continue;
    const act = checkOf(m); if (act && act !== "demoralize" && act !== "escape") athletic[m.token] ??= baseOf(m); if (act === "demoralize") intimidating[m.token] ??= baseOf(m); if (act === "escape") unarmed[m.token] ??= baseOf(m);
    if (!isStrike(m)) continue; const key = m.item ?? m.itemName, list = strikeSpecs[m.token] ??= new Map(); if (list.has(key)) continue;
    const traits = m.options.filter(o => o.startsWith("item:trait:")).map(o => o.slice(11)), inc = optN(m, "item:range-increment:"), hurt = msgs.find(x => x.type === "damage-roll" && x.token === m.token && x.item === m.item), dn = optN(m, "item:damage-dice:") ?? optN(m, "item:damage:die:number:"), df = optN(m, "item:damage:die:faces:");
    if (inc) traits.push(`range-increment-${inc}`); const type = hurt?.rolls[0]?.instances?.find(x => !x.persistent)?.type ?? m.options.find(o => o.startsWith("item:damage:type:"))?.slice(17);
    list.set(key, { name: m.itemName, traits: traits.filter(t => t !== "reach" || !traits.some(x => /^reach-\d/.test(x))), bonus: baseOf(m), damage: hurt && dn && df ? `${dn}d${df}${(f => f ? (f > 0 ? "+" : "") + f : "")(sum(hurt.mods.filter(([s]) => !GROUP[s]).map(x => x[1])))}` : null, type, dex: m.mods.some(x => x[0] === "dex") }); }
  /* a creature that isn't in the simulator's data: a card made of what the record has of it. Its Strikes' bonus, traits and follow-ups are on its items; its damage dice only on its own damage cards; its skills nowhere */
  const borrowed = new Set();
  function fromRecord(id, k) {
    const got = clean[id], items = Object.values(rec.shared?.itemsBy?.[k.name] ?? {}).filter(i => i.type === "melee"); if (!got || !items.length) return null; borrowed.add(id); const dry = new Set();
    const strikes = items.map(i => { const hurt = msgs.find(m => m.type === "damage-roll" && m.token === id && m.itemName === i.name), dn = hurt && (optN(hurt, "item:damage-dice:") ?? optN(hurt, "item:damage:die:number:")), df = hurt && optN(hurt, "item:damage:die:faces:"), flat = hurt ? sum(hurt.mods.filter(([s]) => !GROUP[s]).map(x => x[1])) : 0; if (!dn || !df || hurt.rolls[0]?.instances?.length !== 1) dry.add(i.name);
      return { type: "melee", name: i.name, system: { bonus: { value: i.bonus }, traits: { value: i.traits }, attackEffects: { value: i.effects ?? [] }, damageRolls: { a: { damage: dry.has(i.name) ? "1" : `${dn}d${df}${flat ? (flat > 0 ? "+" : "") + flat : ""}`, damageType: hurt?.rolls[0]?.instances?.[0]?.type ?? "bludgeoning" } } } }; });
    const c = cardOf({ name: k.name, type: "npc", items: strikes, system: { details: { level: { value: 1 } }, abilities: {}, skills: {}, perception: { mod: 0 }, saves: Object.fromEntries(Object.entries(got.saves).map(([s, value]) => [s, { value }])), attributes: { ac: { value: got.ac }, hp: { max: got.max }, speed: { value: 25 } }, traits: { value: k.traits ?? [], size: { value: ["med", "med", "lg", "huge", "grg"][k.w] ?? "med" } } } });
    c.iwr = readIwr(k.iwr ?? {}); for (const s of c.strikes) if (dry.has(s.name)) s.noDamage = true; return c;
  }
  const cards = {};
  for (const id of new Set(snaps.flatMap(s => Object.keys(s.tokens)))) { const k = snaps.find(s => s.tokens[id]).tokens[id];
    if (k.side === "party") { if (!clean[id]) { cards[id] = null; continue; } const specs = [...(strikeSpecs[id] ?? new Map())];
      const c = heroCard({ name: k.name, level: 1, ac: clean[id].ac, saves: clean[id].saves, hp: clean[id].max, speed: 25, perception: 0, traits: k.traits ?? [], role: "front-liner", skills: { athletics: athletic[id] ?? -99, acrobatics: -99, intimidation: intimidating[id] }, unarmed: unarmed[id] ?? -99,
        strikes: [...specs.map(([, s]) => ({ name: s.name, bonus: s.bonus, traits: s.traits, damage: s.damage ?? "0", type: s.type ?? "bludgeoning" })), { name: "(a fist, for reach only)", bonus: 0, traits: ["agile"], damage: "1d4", type: "bludgeoning" }] });
      const byKey = {}; for (const [key, s] of specs) for (const x of c.strikes) if (x.name === s.name) { x.dexDamage = false; if (!x.ranged) x.attr = s.dex ? "dex" : "str"; (byKey[key] ??= []).push(x); x.noDamage = !s.damage; }
      const sneak = msgs.filter(m => m.type === "damage-roll" && m.token === id).map(m => /Sneak Attack \+?(\d+)d(\d+)/.exec(m.text)).find(Boolean); if (sneak) c.sneak = [+sneak[1], +sneak[2]];
      c.iwr = readIwr(k.iwr ?? {}); c.shield = k.shield ? { ac: 2, hardness: k.shield.hardness, hp: 99, bt: 0 } : null; cards[id] = { ...c, byKey, block: false };
    } else { const c = find(k.name) ?? fromRecord(id, k); cards[id] = c ? { ...c, reactive: null, block: false, shield: c.shield ? { ...c.shield, hp: 99, bt: 0 } : null } : null; } }

  /* two Strikes may share a name (swung and thrown): the one whose traits fit best. Newer PF2e data keeps a range outside the traits, so a range is not compared */
  const plainTraits = s => s.traits.filter(t => !/^range(-increment)?-\d+$/.test(t)).sort().join(), twin = (c, i) => { const fit = s => (plainTraits(s) === plainTraits(i) ? 2 : 0) + (s.bonus === i.bonus ? 1 : 0); return c.strikes.filter(s => s.name === i.name).sort((a, b) => fit(b) - fit(a))[0] ?? null; };
  /* the stat block itself: what Foundry has against what the simulator reads from the public data */
  for (const [id, c] of Object.entries(cards)) { if (isHero(id)) continue; const k = snaps.find(s => s.tokens[id]).tokens[id], turn = turns[0]; if (!c || borrowed.has(id)) { verdict("stat block", turn, "cantJudge", "a creature that isn't in the simulator's data", `${k.name} isn't in the simulator's data.`); continue; }
    const got = clean[id], odd = []; if (got) { if (got.ac !== c.ac) odd.push(`AC ${c.ac} against ${got.ac}`); if (got.max !== c.hp) odd.push(`HP ${c.hp} against ${got.max}`); for (const s of ["fortitude", "reflex", "will"]) if (got.saves[s] !== c.saves[s]) odd.push(`${s} ${c.saves[s]} against ${got.saves[s]}`); }
    if (JSON.stringify(readIwr(k.iwr ?? {})) !== JSON.stringify(c.iwr)) odd.push("immunities, weaknesses or resistances");
    const items = Object.values(rec.shared?.itemsBy?.[c.name] ?? {}).filter(i => i.type === "melee"); for (const i of items) { const s = twin(c, i); if (!s) { if (c.powers.some(p => p.kind === "strike" && p.name === i.name && p.verdict === "not")) relied("a Strike on the stat block that the simulator says it leaves out"); else odd.push(`no Strike called ${i.name}`); continue; } if (s.bonus !== i.bonus) odd.push(`${i.name} ${signed(s.bonus)} against ${signed(i.bonus)}`); if (plainTraits(s) !== plainTraits(i)) odd.push(`${i.name}'s traits`); if ([...s.effects].sort().join() !== [...i.effects].sort().join()) odd.push(`${i.name}'s follow-ups`); }
    verdict("stat block", turn, odd.length ? "differ" : "agree", "the card isn't the stat block Foundry has", `${k.name}: simulator against Foundry: ${odd.join("; ")}. Guess: the simulator's data (PF2e ${dataSource().version}, commit ${dataSource().commit.slice(0, 8)}) and the world's system (${rec.versions?.pf2e ?? "version not in the record"}) are different versions, or the world's copy was changed.`); }

  /* ---- the table at the moment of a card ---- */
  const ownEndSeen = turn => !!turn.end.turn && turn.end.turn !== turn.who;   /* the last look at a turn was taken once the next one's had begun: what ends with a turn has ended in it */
  const floorOf = (table, id) => { const at = Object.fromEntries(Object.entries(table.tokens).map(([x, k]) => [x, copy(k)])), foe = Object.keys(at).find(x => at[x].side !== at[id].side && !at[x].dead && cards[x]?.dread && !at[id].effects.some(e => (e.slug ?? "").startsWith("Immune: ") && cards[x].powers.some(p => /reduce|the save it asks for/.test(p.why) && e.slug.includes(p.name)))); let v = 0; if (foe && cards[id]) engine(at, id, foe, at[id].sq, at[foe].sq, {}, i => { v = fearFloor(i); }); return v; };   /* "can't reduce its frightened condition below 1" in some auras */
  const copy = k => ({ ...k, conds: k.conds.map(x => ({ ...x })), effects: k.effects.map(x => ({ ...x })), shield: { ...(k.shield ?? {}) } });
  function tableAt(m) {
    clock = m.t; const seg = segOf(m), turn = seg?.turn ?? turnOf(m.t); let base, later = null;
    if (seg) base = seg.before; else { const own = snaps.filter(s => s.turn === turn); base = own.filter(s => s.t <= m.t).at(-1) ?? own[0]; later = own.find(s => s.t > m.t) ?? null; }
    const at = Object.fromEntries(Object.entries(base.tokens).map(([id, k]) => [id, copy(k)]));
    if (seg) for (const e of seg.events) { if (e.k === "msg" && e.id === m.id) break; const k = at[e.token]; if (!k) continue;
      if (e.k === "hp") { k.temp = Math.max(0, Math.min(k.temp, e.now - k.hp)); k.hp = e.now - k.temp; }
      if (e.k === "item+" && e.type === "condition") k.conds.push({ id: e.id, slug: e.slug, value: e.value }); if (e.k === "item+" && e.type === "effect") { k.effects.push({ id: e.id, slug: e.slug, by: Object.keys(at).find(x => e.slug === `Grabbed by ${at[x].name}` || e.slug === `Restrained by ${at[x].name}`) ?? null }); if (/raise-a-shield/.test(e.slug)) k.shield.raised = true; }
      if (e.k === "item~") { const c = k.conds.find(x => x.id === e.id); if (c && e.value != null) c.value = e.value; } if (e.k === "item-") { k.conds = k.conds.filter(x => x.id !== e.id); k.effects = k.effects.filter(x => x.id !== e.id); if (/raise-a-shield/.test(e.slug)) k.shield.raised = false; } }
    /* the cards since the last look: a shield that broke is no help any more, and a monster whose damage came to all it had is dead (the next look says so too) */
    if (!seg) for (const x of msgs) { const k = at[x.token]; if (!k || x.type !== "damage-taken" || x.t <= base.t || x.t >= m.t) continue; if (/(?:breaking|destroying) it/.test(x.text)) k.shield.raised = false; const left = Math.max(0, k.hp + k.temp - (tookOf(x) ?? 0)); k.temp = Math.max(0, k.temp - (tookOf(x) ?? 0)); k.hp = left - k.temp; if (!left && later?.tokens[x.token]?.dead && x.token !== m.target) { if (msgs.some(y => y.token === x.token && y.t > x.t && y.t < m.t && /refuses to fall/.test(y.text))) k.hp = 1; else k.dead = true; } }
    /* its own turn is over: "End Your Turn" has lowered frightened before a save that comes after it */
    if (!seg && m.type === "saving-throw" && m.token === turn.who && m.t > turn.end.t && !ownEndSeen(turn) && at[m.token]) for (const c of at[m.token].conds) if (c.slug === "frightened" && Number(c.value) > floorOf(turn.end, m.token)) c.value = Number(c.value) - 1; for (const id in at) at[id].conds = at[id].conds.filter(c => c.slug !== "frightened" || Number(c.value) > 0);
    /* no step shows what came upon them since the last look at the table (an aura, say): the card itself lists the conditions it was rolled with */
    if (!seg) for (const [id, who] of [[m.target, "target"], [m.token, "self"]]) { const k = at[id]; if (!k) continue; for (const slug of C_NAME) { if (SILENT.has(slug)) continue; const v = optN(m, `${who}:condition:${slug}:`), on = opt(m, `${who}:condition:${slug}`), c = k.conds.find(x => x.slug === slug); if (on && (!c || v !== null && Number(c.value) !== v)) { relied("a condition gained or changed since the last look at the table, from the card's own list"); if (c) c.value = v; else k.conds.push({ id: null, slug, value: v }); } } }
    /* where each of the two may have stood */
    const spots = {}, maybe = (id, sqs) => { spots[id] = [...new Map(sqs.map(q => [q.join(), q])).values()]; };
    for (const id in at) maybe(id, [at[id].sq]);
    if (!seg && later?.tokens[turn.who] && at[turn.who]) { maybe(turn.who, [at[turn.who].sq, later.tokens[turn.who].sq]);
      /* its conditions may have changed since too (it Stood): the card says which it had */
      const me = at[turn.who], then = later.tokens[turn.who]; if (m.token === turn.who) me.conds = me.conds.filter(c => then.conds.some(x => x.slug === c.slug) || opt(m, `self:condition:${c.slug}`)); }
    if (seg && MOVES.has(seg.step.do) && at[seg.mover] && seg.step.route) maybe(seg.mover, seg.step.route);
    return { at, spots, seg, turn };
  }
  /* solid ground a monster was told of; the engine's map is left open, so a line that meets any of it isn't judged */
  function groundBetween(turn, a, an, b, bn) {
    let g = null; for (const t of turns) { if (t.n > turn.n && g) break; for (const s of t.subs ?? []) g = s.packet?.ground ?? g; } if (!g) { relied("no map in the record: taken as open ground"); return false; }
    const p = [a[0] + an / 2, a[1] + an / 2], q = [b[0] + bn / 2, b[1] + bn / 2], side = (u, v, w) => Math.sign((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]));
    for (const [x0, y0, x1, y1] of g.walls ?? []) { const u = [x0, y0], v = [x1, y1]; if (side(p, q, u) * side(p, q, v) <= 0 && side(u, v, p) * side(u, v, q) <= 0) return true; }
    for (let i = 0; i <= 200; i++) { const x = p[0] + (q[0] - p[0]) * i / 200, y = p[1] + (q[1] - p[1]) * i / 200, c = g.rows?.[Math.floor(y) - g.from[1]]?.[Math.floor(x) - g.from[0]]; if (c && /[T#c]/.test(c)) return true; } return false;
  }

  /* ---- the engine, given this table and these dice ---- */
  /** blocks: the target has its reaction, for a Shield Block. end: with nothing planned, its turn is played to its end (persistent damage) instead of stopping there. */
  let clock = Infinity;   /* the moment the table laid out belongs to */
  const forced = k => k.effects.some(e => e.slug === "spell-effect-shield");   /* "Shield", the spell */
  /* construct armor: a critical hit that did damage before this moment has broken it */
  const cracked = (id, t) => msgs.some(m => m.t < t && m.type === "damage-roll" && m.target === id && m.outcome === "criticalSuccess" && msgs.some(x => x.type === "damage-taken" && x.token === id && x.t > m.t && x.t < t && x.itemName === m.itemName && tookOf(x) > 0));
  /** who acts (id), on whom (id), with both at these squares. todo(i, t, idx) is called with the state laid out; it may put one step in the plan. Out: what it returned, the engine's own words, and what changed. */
  function engine(at, who, whom, sqA, sqB, { attacks = 0, faces = [], damage = null, change = null, blocks = false, end = false }, todo) {
    const ids = Object.keys(at).filter(id => !at[id].dead && (id === who || id === whom || cards[id])), place = id => id === who ? sqA : id === whom ? sqB : at[id].sq, side = id => cards[id].side;
    const lowX = Math.min(sqA[0], sqB[0]), lowY = Math.min(sqA[1], sqB[1]), highX = Math.max(sqA[0] + side(who), sqB[0] + side(whom)), highY = Math.max(sqA[1] + side(who), sqB[1] + side(whom)); if (highX - lowX > W || highY - lowY > H) return { cannot: "the two stand further apart than the simulator's map is wide" };
    const ox = lowX - Math.floor((W - highX + lowX) / 2), oy = lowY - Math.floor((H - highY + lowY) / 2), fits = id => { const [x, y] = place(id); return x - ox >= 0 && y - oy >= 0 && x - ox + side(id) <= W && y - oy + side(id) <= H; };
    const used = ids.filter(fits).slice(0, MAX), i = used.indexOf(who), t = used.indexOf(whom), out = { words: [] }, big = 9000; let ran = false;   /* someone outside the engine's map can't be between or beside these two */
    const deck = used.map(id => { const c = { ...cards[id], perception: id === who ? 5000 : 0, hp: big, auras: [], strikes: cards[id].strikes.map(s => s.riders ? { ...s, riders: undefined } : s) };   /* what comes with a Strike or an aura is judged by its own cards */ if (forced(at[id])) c.ward ??= { ac: 1, hardness: 5 * Math.ceil(Math.max(1, Math.ceil(c.level / 2)) / 2) }; return change?.(id, c) ?? c; });
    try { playFight({ seed: 1, map: { cells: new Uint8Array(CELLS), solid: false }, cards: deck, at: used.map(id => { const [x, y] = place(id); return [x - ox, y - oy]; }) }, { rec: out.words, faces: [...used.map(() => 10), ...faces], damageFaces: damage, rounds: 1, think(k) {
      if (ran) throw STOP; if (k !== i) throw new Error("another creature acted first"); ran = true; out.words.length = 0;
      used.forEach((id, n) => { const z = at[id]; st.raised[n] = forced(z) ? 2 : z.shield?.raised ? 1 : 0; st.cracked[n] = deck[n].crust && (2 * z.hp < z.max || z.ac <= deck[n].crust.ac && cracked(id, clock)) ? 1 : 0; for (const c of z.conds) { if (c.slug === "prone") st.prone[n] = 1; const x = C_NAME.indexOf(c.slug); if (x >= 0) st.cv[x * MAX + n] = Number(c.value) || 1;
        if (HELD.has(c.slug)) { const g = used.indexOf(z.effects.find(e => e.id === c.by)?.by ?? z.effects.find(e => /^(Grabbed|Restrained) by /.test(e.slug ?? ""))?.by); if (g >= 0) { const q = n * MAX + g; if (!st.hold[q]) st.holds[g]++; st.hold[q] = c.slug === "restrained" ? 2 : 1; st.holdLeft[q] = 2; st.holdBy[q] = Math.max(0, deck[g].strikes.findIndex(s => s.grab)); } st.held[n] = Math.max(st.held[n], c.slug === "restrained" ? 2 : 1); } } });
      if (blocks) st.react[t] = 1; record.adopt(st); st.attacks = attacks; st.reactors[0] = st.reactors[1] = 0; out.got = todo(i, t, used); if (!st.pn && !end) throw STOP; } });
    } catch (e) { if (e !== STOP) throw e; }
    out.took = big - st.hp[t]; out.downA = !!st.prone[i]; out.downB = !!st.prone[t]; out.hold = st.hold[t * MAX + i]; out.freed = !st.held[i]; out.scared = st.cv[C.FRIGHTENED * MAX + t]; return out;
  }
  /* every way the squares allow, and whether the answers are all the same */
  function each(T, a, b, fn) { const out = []; for (const x of T.spots[a]) for (const y of T.spots[b]) out.push({ x, y, ...fn(x, y) }); return out; }
  const same = (list, key) => new Set(list.map(key)).size === 1;
  const unread = k => k.effects.map(e => e.slug ?? e.name).filter(s => !/raise-a-shield|^(Grabbed|Restrained) by |^Immune: |-immunity$|breath-weapon-reminder/.test(s)), odd = k => k.conds.map(c => c.slug).filter(s => s !== "prone" && !HELD.has(s) && !SILENT.has(s) && !C_NAME.includes(s) && !HARMLESS.has(s));
  const faceOf = m => { const d = m.rolls[0]?.dice?.filter(x => x.faces === 20) ?? []; return d.length === 1 && d[0].results.length === 1 && Number.isInteger(d[0].results[0]) ? d[0].results[0] : null; };
  const facesOf = m => m.rolls.flatMap(r => r.dice.flatMap(d => d.results)).filter(Number.isInteger);

  /* ---- attacks made so far in this turn, as the simulator counts them ---- */
  const isFollow = m => { const s = segOf(m)?.step; return !!s?.needsHit; };
  function attacksBefore(m, turn) {
    if (turn.who !== m.token) return 0;   /* a reaction: no penalty */
    const mine = msgs.filter(x => x.token === m.token && x.t < m.t && x.t >= turn.start.t); let n = mine.filter(x => x.type === "attack-roll" || x.type === "skill-check" && opt(x, "item:trait:attack") && !isFollow(x)).length;
    for (const s of segs) if (s.turn === turn && s.step.mapCounts && s.before.t < m.t && !s.events.some(e => e.k === "msg" && e.id === m.id) && !s.events.some(e => e.k === "msg" && ["attack-roll", "skill-check"].includes(rec.msgs[e.id]?.type))) n++;
    return n;
  }
  const strikesOf = m => { const c = cards[m.token]; if (!c) return null; const list = isHero(m.token) ? c.byKey[m.item ?? m.itemName] ?? [] : c.strikes.filter(s => s.name === m.itemName), far = opt(m, "item:ranged") || opt(m, "ranged"); return list.find(s => s.ranged === far) ?? list[0] ?? null; };
  const has_ = (k, slug) => k.conds.some(c => c.slug === slug);
  const judged = new Map();   /* card id -> what the simulator made of it, for damage and conditions */

  /* "Restrained": no attack or manipulate actions but to Escape. (Whoever is only grabbed may Strike.) */
  const barredBy = k => k.conds.some(c => c.slug === "restrained") ? "restrained" : null, unbarred = (at, id) => ({ ...at, [id]: { ...at[id], conds: at[id].conds.filter(c => c.slug !== "restrained") } });

  /* 1. attack rolls ------------------------------------------------------------------------------------------------ */
  function attackCard(m) {
    const T = tableAt(m), { turn, at } = T, line = `${name(m.token)}'s ${m.itemName ?? "attack"} at ${name(m.target)}`, cant = (why, kind = "attack roll") => verdict(kind, turn, "cantJudge", why, `${line}: ${why}.`);
    if (!isStrike(m)) return cant(opt(m, "item:type:spell") ? "a spell's attack: spells aren't played" : "an attack roll that isn't a Strike");
    const s = strikesOf(m), face = faceOf(m); if (!at[m.token] || !at[m.target]) return cant("the record has no table entry for the attacker or the target"); if (!cards[m.token] || !cards[m.target]) return cant("a creature that isn't in the simulator's data"); if (!s) return cant("the simulator has no Strike of that name"); if (face === null) return cant("no single d20 face on the card"); if (m.dc === null) return cant("no DC on the card");
    const n = attacksBefore(m, turn), from = (x, y) => { const o = engine(at, m.token, m.target, x, y, { attacks: n }, (i, t) => { attackNumbers(i, s, t, st.x[i], st.y[i], n);
      const far = s.ranged ? gap(i, t) : gapFt(st.x[i], st.y[i], st.sz[i], st.x[t], st.y[t], st.sz[t], s.reach), near = far <= (s.ranged ? s.max : s.reach); return { ...atk, prone: st.prone[i] ? -2 : 0, near, far, free: canHit(i, s, t, st.x[i], st.y[i]) }; }); return o.cannot ? { cannot: o.cannot } : { ...o.got, wall: groundBetween(turn, x, cards[m.token].side, y, cards[m.target].side) }; }, runs = each(T, m.token, m.target, from);
    if (runs.some(r => r.cannot)) return cant(runs.find(r => r.cannot).cannot);
    const near = runs.filter(r => r.near), use = near.length ? near : runs, react = turn.who !== m.token;
    /* may it be made at all? */
    const barred = barredBy(at[m.token]);
    if (barred) verdict("attack allowed", turn, "differ", `the attacker is ${barred}`, `${line}: the attacker is ${barred}, which allows no attack but Escape; Foundry rolled it. Guess: ${isHero(m.token) ? "the tester's hero didn't look at its own conditions: a finding about the tester, not the simulator" : "the module's plan check"}.`);
    else if (use.some(r => r.wall)) cant("something solid may be in the way: the engine is given open ground", "attack allowed");
    else if (!near.length) { if (!T.seg && !react) cant("a hero's squares between the start and end of its turn aren't recorded", "attack allowed"); else verdict("attack allowed", turn, "differ", "out of reach", `${line}: the simulator doesn't allow it: ${use[0].far} feet away, and the Strike reaches ${s.ranged ? s.max : s.reach}. Foundry rolled it.${react ? " It was a reaction. Guess: the tester's strikeBack (tools/tester/page.mjs) rolls a hero's reaction Strike without looking at the reach: a finding about the tester, not the simulator." : " Guess: the reach on the simulator's card, or the module's."}`); }
    else if (!near.some(r => r.free)) verdict("attack allowed", turn, "differ", "in reach, but not allowed", `${line}: it is in reach and the simulator still doesn't allow it; Foundry rolled it. Guess: line of effect is judged differently.`);
    else verdict("attack allowed", turn, "agree");
    if (use.some(r => r.wall)) return cant("something solid may give cover: the engine is given open ground");
    if (!same(use, r => `${r.bonus}|${r.ac}`)) return cant("the squares it may have stood in give different answers");
    const e = use[0], total = face + e.bonus, deg = degreeOf(total, e.ac, face), want = { map: e.pen, range: e.range, prone: e.prone, ill: -e.ill }, seen = { map: 0, range: 0, prone: 0, ill: 0 }, strange = [];
    for (const [slug, v, type] of m.mods) if (GROUP[slug]) seen[GROUP[slug]] += v; else if (slug !== "base" && !BASE_TYPES.has(type) && v) strange.push(`${slug} ${v}`);
    if (strange.length) return cant("a modifier the simulator doesn't know"); if (m.unadjusted && m.unadjusted !== m.outcome) return cant("Foundry changed the degree by a rule the simulator can't see");
    if (isHero(m.token)) relied("a hero's own attack bonus (ability, proficiency, item), from the same card"); if (isHero(m.target)) relied("a hero's own AC, from a table with nothing on it"); if (T.spots[m.token].length > 1) relied("a hero's square: its start and end of turn both tried"); if (at[m.target].shield?.raised) relied("a raised shield's +2, not in the record");
    const wrong = []; if (total !== m.rolls[0].total) wrong.push(["total", `${total} against ${m.rolls[0].total}`]); for (const g of Object.keys(want)) if (want[g] !== seen[g]) wrong.push([{ map: "multiple attack penalty", range: "range penalty", prone: "prone penalty", ill: "condition penalty" }[g], `${want[g]} against ${seen[g]}`]);
    if (e.ac !== m.dc) wrong.push(["AC", `${e.ac}${e.why ? ` (${e.why})` : ""}${e.cover ? ` (cover +${e.cover})` : ""}${e.shield ? " (shield raised)" : ""} against ${m.dc}`]); if (DEGREE[deg] !== m.outcome) wrong.push(["degree", `${PLAIN[deg]} against ${PLAIN[DEGREE.indexOf(m.outcome)] ?? m.outcome}`]);
    const blind = [...unread(at[m.token]), ...unread(at[m.target]), ...odd(at[m.token]), ...odd(at[m.target])]; if (wrong.length && blind.length) return cant("an effect or condition the simulator doesn't play is on one of them");
    /* a hero may have Struck from a square on its way: if one within its Speed of where it began gives Foundry's numbers, nothing is shown either way */
    if (wrong.length && !T.seg && !react && T.spots[m.token].length > 1) { const [ox, oy] = at[m.token].sq, y = T.spots[m.target][0], full = Object.keys(at).filter(id => id !== m.token && !at[id].dead).map(id => [...at[id].sq, at[id].w ?? 1]), fits = x => !full.some(([u, v, w]) => x[0] >= u && x[0] < u + w && x[1] >= v && x[1] < v + w);
      for (let dx = -5; dx <= 5; dx++) for (let dy = -5; dy <= 5; dy++) { const x = [ox + dx, oy + dy]; if (!fits(x)) continue; const q = from(x, y); if (!q.cannot && q.near && !q.wall && q.ac === m.dc && face + q.bonus === m.rolls[0].total) return cant("a square on the hero's way, which the record doesn't show, would give Foundry's numbers"); } }
    judged.set(m.id, { deg, n, s, T });
    rules(!wrong.length, { "attack rolls judged": true, "second attack": n === 1, "third attack or later": n > 1, "agile Strike with a penalty": n > 0 && s.agile, "agile, third attack or later": n > 1 && s.agile, "attacker frightened": has_(at[m.token], "frightened"), "target frightened": has_(at[m.target], "frightened"), "attacker sickened": has_(at[m.token], "sickened"), "target sickened": has_(at[m.target], "sickened"), "attacker enfeebled": has_(at[m.token], "enfeebled"), "ranged": s.ranged, "range penalty": e.range < 0, ...Object.fromEntries(["prone", "grabbed", "flanked", "unconscious", "for now"].map(w => [`target off-guard: ${w}`, e.why === w])), "cover": e.cover > 0, "raised shield": e.shield > 0, "attacker prone": e.prone < 0, "condition penalty to the attack": e.ill > 0, "critical hit": deg === 3, "critical hit, deadly": deg === 3 && s.deadlyN > 0, "critical hit, fatal": deg === 3 && s.fatal > 0, "natural 1 or 20": face === 1 || face === 20, "target with an immunity, weakness or resistance": ["imm", "weak", "res"].some(x => cards[m.target].iwr[x].length) }); if (!wrong.length) return verdict("attack roll", turn, "agree");
    const what = wrong.map(w => w[0]), main = what.filter(w => w !== "total" && w !== "degree"), foundry = m.options.find(o => o.startsWith("target:cover-bonus:"))?.slice(19);
    /* a creature on the line, and all right but for its cover: a reason of its own */
    const ownCover = main.length === 1 && main[0] === "AC" && e.cover && e.ac - m.dc === e.cover && !Number(foundry ?? 0);
    const guess = ownCover && rec.versions?.["pf2e-visioner"] ? `the book gives cover for the creature in between; PF2e Visioner ${rec.versions["pf2e-visioner"]}, which works out cover in this world, leaves out the prone and a big creature whose middle is too far off the line, and now and then somebody full in the line for no reason found (README, "Settled against Foundry")` : main.includes("AC") && e.cover && e.ac - m.dc === e.cover ? `the simulator counts someone standing between as cover, and Foundry didn't${foundry !== undefined ? ` (its card says cover ${foundry})` : ""}: Foundry's own doing, or a setting` : main.includes("AC") && Math.abs(e.ac - m.dc) === 2 ? "off-guard is judged differently (flanking, or a condition that began or ended)" : main.includes("multiple attack penalty") ? "the attacks of the turn are counted differently" : main.length ? "a condition is judged differently" : "the Strike's bonus on the simulator's card";
    verdict("attack roll", turn, "differ", ownCover ? "a creature between: Foundry gave no cover" : (main.length ? main : what).join(", "), `${line} (d20: ${face}): simulator against Foundry: ${wrong.map(w => w.join(" ")).join("; ")}. Guess: ${guess}.`);
  }

  /* 2. damage ------------------------------------------------------------------------------------------------------- */
  /* a damage card's words: how much got through. A shield that blocked says what it stopped and what came past it */
  const tookOf = m => { const n = /shield absorbs \d+ damage, with an additional (\d+)/.exec(m.text)?.[1] ?? /takes (\d+)\b[^.]* damage/.exec(m.text)?.[1] ?? (/takes no damage|unscathed/i.test(m.text) ? 0 : null); return n === null ? null : Number(n); };
  const blockedOn = m => /shield absorbs \d+ damage|shield completely absorbing/.test(m?.text ?? "");
  const takenAfter = (m, id) => { const turn = turnOf(m.t), seg = segOf(m), card = msgs.find(x => x.type === "damage-taken" && x.token === id && x.t > m.t && turnOf(x.t) === turn), next = msgs.find(x => (x.type === "damage-roll" || !x.type && x.rolls.length) && x.t > m.t); if (!card || next && card.t > next.t) return null;
    const n = tookOf(card), from = seg ? seg.events.findIndex(e => e.k === "msg" && e.id === m.id) : -1, ev = seg?.events.slice(from + 1).find(e => e.k === "hp" && e.token === id); return { card, n, ev }; };
  const lowered = (m, id) => { const rx = segOf(m)?.claim.harm?.[id]?.rx ?? []; return rx.length ? rx.map(r => `${r.reaction}${r.resist ? `, resistance ${r.resist.value}` : ""}`).join("; ") : null; };
  /* what got through, against the card and the table's own HP */
  function through(m, id, want, turn, line, more = {}) {
    const got = takenAfter(m, id), next = msgs.find(x => x.type === "damage-roll" && x.t > m.t), said = got && msgs.find(x => x.token === id && x.t > got.card.t && (!next || x.t < next.t) && /\(the hit was \d+; .+: resistance \d+/.test(x.text)), by = lowered(m, id) ?? (said ? /\(the hit was \d+; (.+?: resistance \d+)/.exec(said.text)[1] : null); if (!got || got.n === null) return verdict("HP change", turn, "cantJudge", "no card says how much was taken", `${line}: no card says how much was taken.`);
    if (by) return verdict("HP change", turn, "cantJudge", "a reaction the simulator doesn't play took some off", `${line}: the simulator lets ${want} through, Foundry ${got.n}. A reaction it doesn't play came in between (${by}).`);
    const lost = got.ev ? got.ev.was - got.ev.now : null, pool = got.ev?.was ?? null, fair = pool === null ? want : Math.min(want, pool), ok = got.n === want && (lost === null || lost === fair); if (lost === null) relied("HP lost by the damage card's words (no HP event outside a monster's step or a hero's power)");
    rules(ok, { "HP lost to a hit or a save": true, "damage at an immunity, weakness or resistance": more.iwr ?? false, "Shield Block": blockedOn(got.card), "persistent damage": more.persistent ?? false });
    verdict("HP change", turn, ok ? "agree" : "differ", "HP lost", `${line}: the simulator lets ${want} through; Foundry's card says ${got.n}${lost === null ? "" : `, and ${lost} HP went`}. Guess: an immunity, weakness, resistance or temporary HP is judged differently, or a reaction the record doesn't name.`); }
  /* the card's own total where all of it is dealt at once: "at least 1 damage" is in the total and not in its parts */
  const parts = m => { const list = (m.rolls[0]?.instances ?? []).filter(x => !x.persistent); return { total: list.length === (m.rolls[0]?.instances ?? []).length ? m.rolls[0]?.total ?? 0 : sum(list.map(x => x.total)), types: [...new Set(list.map(x => x.type))].sort().join(" + ") }; };
  const used = new Set();
  function damageAfter(a) {   /* the damage card that belongs to this attack, or null */
    const next = msgs.find(x => x.t > a.t && x.type === "attack-roll" && x.token === a.token && x.item === a.item); return msgs.find(x => x.type === "damage-roll" && x.t > a.t && (!next || x.t < next.t) && x.token === a.token && x.item === a.item && x.target === a.target) ?? null; }
  function strikeDamage(a) {
    if (!["success", "criticalSuccess"].includes(a.outcome) || !isStrike(a)) return; const m = damageAfter(a), turn = turnOf(a.t), line = `${name(a.token)}'s ${a.itemName} at ${name(a.target)}`;
    const claim = segOf(a)?.claim.attack; if (!m && claim?.message === a.id && claim.was >= 2 && claim.degree < 2) return verdict("damage roll", turn, "cantJudge", "a reaction the simulator doesn't play made the hit a miss", `${line}: a reaction the simulator doesn't play made the hit a miss.`);
    if (!m && cards[a.token] && !strikesOf(a)) return verdict("damage roll", turn, "cantJudge", "a Strike the simulator leaves out", `${line}: a Strike the simulator leaves out.`);
    if (!m) { const react = turn.who !== a.token, later = segOf(a)?.after?.tokens[a.target], was = tableAt(a).at[a.target], still = later && was && later.hp + later.temp === was.hp + was.temp; return verdict("damage roll", turn, "differ", "a hit with no damage", `${line}: a hit, which the simulator always follows with damage; the record has no damage card${still ? ", and the target lost no HP" : ""}. Guess: ${react ? "it was a reaction, and the tester's strikeBack (tools/tester/page.mjs) rolls only its attack: a finding about the tester, not the simulator" : "the tester stopped, or the target was already down"}.`); }
    used.add(m.id); const J = judged.get(a.id), cant = why => verdict("damage roll", turn, "cantJudge", why, `${line}: ${why}.`); if (!J) return cant("its attack roll couldn't be judged");
    if (m.outcome !== a.outcome) return cant(`the hit was changed after the roll by something the simulator doesn't play`);
    if (J.s.noDamage) return cant("the damage dice aren't on a card"); if (m.rolls[0]?.instances?.some(x => x.persistent)) relied("persistent damage in a hit, left out of the total");
    const T = tableAt(m); if (barredBy(T.at[a.token])) T.at = unbarred(T.at, a.token);   /* that it may not Strike at all is said once, with the attack; its damage is judged as if it might */
    const blocks = blockedOn(takenAfter(m, a.target)?.card); if (blocks) relied("that a shield was used to block (its bearer's choice), from the damage card");
    const deg = DEGREE.indexOf(m.outcome), face = [faceOf(a), ...Array.from({ length: 20 }, (_, k) => k + 1)], tries = T.spots[a.token].flatMap(x => T.spots[a.target].map(y => [x, y])).filter(([x, y]) => gapFt(x[0], x[1], cards[a.token].side, y[0], y[1], cards[a.target].side, J.s.ranged ? 0 : J.s.reach) <= (J.s.ranged ? J.s.max : J.s.reach));
    if (!tries.length) return cant("the simulator doesn't allow the Strike from there");
    const house = HOUSE.dice; HOUSE.dice = !/2 \* (?:\(|\d+d)/.test(m.rolls[0]?.formula ?? "");   /* which critical rule the record was played by: "2 * (1d6 + 4)" is the book's, "2d6 + 2 * 4" the owner's */
    const runs = tries.map(([x, y]) => { let f = null; engine(T.at, a.token, a.target, x, y, { attacks: J.n }, (i, t) => { attackNumbers(i, J.s, t, st.x[i], st.y[i], J.n); f = face.find(q => degreeOf(q + atk.bonus, atk.ac, q) === deg) ?? null; });   /* a face that gives the card's own degree */
      if (f === null) return { none: true }; const r = engine(T.at, a.token, a.target, x, y, { attacks: J.n, faces: [f], damage: facesOf(m), blocks, change: (id, c) => blocks && id === a.target ? { ...c, block: true } : null }, (i, t) => { if (!canHit(i, J.s, t, st.x[i], st.y[i])) st.holds[i] = 0; put(DO.STRIKE, J.s.k, t); }); const words = r.words.join("\n"), w = /(\d+) damage(?: \((\d+) before)?/.exec(words), stopped = Number(/, (\d+) stopped by the shield/.exec(words)?.[1] ?? 0); return { took: r.took, rolled: w ? Number(w[2] ?? Number(w[1]) + stopped) : 0, sneak: words.includes("with Sneak Attack"), iwr: !!w?.[2] }; });
    HOUSE.dice = house;
    if (runs.some(r => r.none)) return cant("no d20 face gives the card's degree in the simulator"); if (!same(runs, r => `${r.took}|${r.rolled}`)) return cant("the squares it may have stood in give different answers");
    let extra = []; engine(T.at, a.token, a.target, ...tries[0], {}, (i, t) => { extra = (cards[a.token].versus ?? []).filter(v => v.mask && v.type && !v.once && (!v.only || v.only.includes(J.s.k)) && (!v.to || against(i, t, v.to))).map(v => v.type); });
    const r = runs[0], card = parts(m), types = [...new Set([...J.s.parts.map(p => p.type), ...extra])].sort().join(" + ");
    if (isHero(a.token)) relied("a hero's own damage dice and bonus, from the same card"); const wrong = []; if (r.rolled !== card.total) wrong.push(`${r.rolled} against ${card.total}`); if (types !== card.types) wrong.push(`${types} against ${card.types}`);
    const partly = cards[a.token].powers?.find(p => p.kind === "strike" && p.name === a.itemName && p.verdict === "part")?.why;
    rules(!wrong.length, { "damage rolls judged": true, "critical hit's damage": deg === 3, "critical hit's damage, deadly": deg === 3 && J.s.deadlyN > 0, "critical hit's damage, fatal": deg === 3 && J.s.fatal > 0, "Sneak Attack": r.sneak, "enfeebled takes off the damage": has_(T.at[a.token], "enfeebled") && !J.s.ranged });
    if (wrong.length) verdict("damage roll", turn, "differ", "damage", `${line} (${PLAIN[deg]}; dice ${facesOf(m).join(", ")}; ${m.rolls[0].formula}): simulator against Foundry: ${wrong.join("; ")}. Guess: ${partly ? `a part of the Strike isn't played (${partly.replace("not played: ", "")})` : "extra dice, or doubling, are judged differently"}.`); else verdict("damage roll", turn, "agree");
    through(m, a.target, r.took, turn, line, { iwr: r.iwr });
  }

  /* 3. saving throws ------------------------------------------------------------------------------------------------- */
  /* whatever on a card asks a save: a power, an aura, what comes with a Strike, an affliction, Constrict: { save, dc } */
  const knownPower = (c, what) => c.areas.find(a => a.name === what) ?? c.auras.find(a => a.name === what) ?? c.strikes.flatMap(s => s.riders ?? []).map(r => r.ill ?? r).find(r => r.name === what) ?? c.areas.map(a => a.ill).find(q => q?.name === what) ?? (c.constrict?.name === what ? { save: "fortitude", dc: c.constrict.dc } : null);
  const savesDone = new Set();
  function saveEvents(seg) {
    for (const e of seg.events) { if (e.k !== "save") continue; const key = [segs.indexOf(seg), e.token, e.type, e.dc, e.total, e.degree].join(); if (savesDone.has(key)) { continue; } savesDone.add(key);   /* the same roll is reported on the power's card and again on its damage card */
      const src = rec.msgs[e.msg], by = src?.token ?? seg.mover, turn = seg.turn, what = src?.itemName ?? "a power", line = `${name(e.token)}'s ${e.type} save against ${what}`, at = Object.fromEntries(Object.entries(seg.before.tokens).map(([id, k]) => [id, copy(k)])), dealt = seg.events.map(x => x.k === "msg" ? rec.msgs[x.id] : null).find(x => x?.type === "damage-roll");
      const cant = (why, both = true) => { verdict("saving throw", turn, "cantJudge", why, `${line}: ${why}.`); if (both && dealt) { verdict("damage roll", turn, "cantJudge", why, `${what}: ${why}.`); verdict("HP change", turn, "cantJudge", why, `${what} at ${name(e.token)}: ${why}.`); } if (dealt) used.add(dealt.id); };
      clock = seg.before.t; if (!cards[e.token] || !cards[by]) { cant("a creature that isn't in the simulator's data"); continue; }
      if (!isHero(by)) { const p = cards[by].powers.find(x => x.name === what); const q = knownPower(cards[by], what); if (!q) { cant(`a power the simulator doesn't play${p ? "" : " or list"}`); continue; } const foeDc = Object.keys(at).find(x => x !== by && cards[x] && !at[x].dead); let less = 0; if (foeDc && at[by]) engine(at, by, foeDc, at[by].sq, at[foeDc].sq, {}, i => { less = pen(i); });   /* "Frightened", "Sickened": a status penalty to its DCs too */
        const wantDc = q.dc - less; if (wantDc !== e.dc || q.save !== e.type) { verdict("saving throw", turn, "differ", "the power's DC or save", `${line}: ${q.save} DC ${wantDc} against ${e.type} DC ${e.dc}. Guess: the DC in the simulator's reading of the power.`); continue; } if (!cards[by].areas.some(x => x.name === what)) relied("a save against an affliction, an aura or what comes with a Strike: its DC is the simulator's own"); }
      if (unread(at[e.token]).length || odd(at[e.token]).length) { cant("an effect or condition the simulator doesn't play is on the one who saves"); continue; }
      let mod = null; engine(at, by, e.token, at[by].sq, at[e.token].sq, {}, (i, t) => { mod = saveMod(t, e.type); });
      /* the record gives the total and not the d20: the face is worked back with the simulator's own modifier, so only its being a possible face, and the degree, are checked */
      const face = e.total - mod, deg = degreeOf(e.total, e.dc, face), basic = opt(src ?? { options: [] }, "item:defense:basic") || !!seg.step.basic; relied("a save's d20, worked back from its total (the record has no save card)"); if (isHero(by)) relied("a hero's spell: its DC and damage dice, from the record (the simulator plays no spells)");
      if (face < 1 || face > 20) { verdict("saving throw", turn, "differ", "modifier", `${line}: total ${e.total} with the simulator's modifier of ${signed(mod)} would need a d20 of ${face}. Guess: a bonus or penalty to the save that the simulator doesn't have.`); continue; }
      if (DEGREE[deg] !== e.degree) { if (face === 1 || face === 20) cant("a natural 1 or 20 can't be told from the total", false); else verdict("saving throw", turn, "differ", "degree", `${line}: total ${e.total} against DC ${e.dc}: ${PLAIN[deg]} against ${e.degree}. Guess: a rule that changes the degree.`); } else verdict("saving throw", turn, "agree");
      if (!dealt) continue; const one = !used.has(dealt.id); used.add(dealt.id); const f = /^(\d+)d(\d+)(?: \+ (\d+))? (\w+)$/.exec(dealt.rolls[0]?.formula ?? ""); if (!basic || !f) { verdict("HP change", turn, "cantJudge", "not a plain basic save", `${what} at ${name(e.token)}: not a plain basic save.`); continue; }
      const p = { n: +f[1], d: +f[2], flat: +(f[3] ?? 0), type: f[4], mask: damageMask(f[4]), pers: false }, alone = Object.fromEntries(Object.entries(at).filter(([id]) => id === by || id === e.token)), face2 = Array.from({ length: 20 }, (_, k) => k + 1).find(q => DEGREE[degreeOf(q + mod, e.dc, q)] === e.degree);
      const power = { name: what, cost: 1, type: "emanation", size: 60, range: 0, traits: [], spares: null, parts: [p], dc: e.dc, save: e.type, wait: null, immune: 0, immuneTo: [], res: [2, 1, .5, 0].map(mult => ({ mult, conds: [], prone: false, push: 0, pers: [] })) };
      const r = engine(alone, by, e.token, at[by].sq, at[e.token].sq, { faces: [face2], damage: facesOf(dealt), change: (id, c) => id === by ? { ...c, areas: [power] } : null }, () => put(DO.AREA, 0, 0));
      if (!r.words.some(w => w.includes("against DC"))) { verdict("HP change", turn, "cantJudge", "the engine couldn't set the power up", `${what} at ${name(e.token)}: the engine couldn't set the power up.`); continue; }
      if (one) verdict("damage roll", turn, sum(facesOf(dealt)) + p.flat === parts(dealt).total ? "agree" : "differ", "damage", `${what}: the dice add up to ${sum(facesOf(dealt)) + p.flat}, the card says ${parts(dealt).total}.`);
      through(dealt, e.token, r.took, turn, `${what} at ${name(e.token)} (${e.degree} on a basic save; ${parts(dealt).total} rolled)`); }
  }

  /* a save on a card of its own: the d20, the modifiers and the DC are there. Which save it is shows in the ability behind it */
  function saveCard(m) {
    const T = tableAt(m), { turn, at } = T, id = m.token, what = m.text.split(/ DC | Result:/)[0].slice(0, 80), line = `${name(id)}'s save (${what})`, cant = why => verdict("saving throw", turn, "cantJudge", why, `${line}: ${why}.`), type = { con: "fortitude", dex: "reflex", wis: "will" }[m.mods.map(x => x[0]).find(s => s === "con" || s === "dex" || s === "wis")], face = faceOf(m);
    if (!at[id] || !cards[id]) return cant("a creature that isn't in the simulator's data"); if (!type) return cant("the card doesn't show which save it was"); if (face === null || m.dc === null) return cant("no d20 face or DC on the card"); if (m.unadjusted && m.unadjusted !== m.outcome) return cant("Foundry changed the degree by a rule the simulator can't see");
    const foe = Object.keys(at).find(x => x !== id && cards[x] && !at[x].dead); if (!foe) return cant("nobody else is on the table"); let mod = null; engine(at, id, foe, at[id].sq, at[foe].sq, {}, i => { mod = saveMod(i, type); }); if (mod === null) return cant("the engine couldn't lay the table out");
    if (isHero(id)) relied("a hero's own saves, from a table with nothing on it"); const total = face + mod, deg = degreeOf(total, m.dc, face), wrong = []; if (total !== m.rolls[0].total) wrong.push(`total ${total} against ${m.rolls[0].total}`); if (DEGREE[deg] !== m.outcome) wrong.push(`${PLAIN[deg]} against ${m.outcome}`);
    if (wrong.length && m.mods.some(([slug, v, t]) => v && !GROUP[slug] && slug !== "base" && !BASE_TYPES.has(t))) return cant("a modifier the simulator doesn't know");
    rules(!wrong.length, { "a save on its own card": true, "a save while frightened or sickened": has_(at[id], "frightened") || has_(at[id], "sickened") });
    verdict("saving throw", turn, wrong.length ? "differ" : "agree", wrong.map(w => w.startsWith("total") ? "modifier" : "degree").join(", "), `${line} (d20: ${face}): simulator against Foundry: ${wrong.join("; ")}. Guess: a bonus or penalty to the save, or a rule that changes the degree.`);
  }
  /* "Persistent Damage" at the end of a turn: Foundry's three cards (the roll, what was taken, the flat check) against the engine's own end of the turn */
  const burnt = new Map();   /* turn -> what the engine says went on or ended after it */
  function burnCard(m) {
    const turn = turnOf(m.t), id = m.token, type = m.options.find(o => o.startsWith("item:origin:condition:persistent-damage:"))?.split(":")[4], near = msgs.filter(x => turnOf(x.t) === turn && x.token === id && x.t < m.t), roll = near.filter(x => !x.type && x.rolls[0]?.instances?.some(y => y.persistent && y.type === type)).at(-1), T = tableAt(m), line = `${name(id)}'s persistent ${type ?? ""} damage`, f = /^(\d+)d(\d+)(?: \+ (\d+))? persistent/.exec(roll?.rolls[0]?.formula ?? ""), face = faceOf(m);
    const cant = why => verdict("damage roll", turn, "cantJudge", why, `${line}: ${why}.`); if (!roll) return cant("no card with its roll"); used.add(roll.id); const foe = Object.keys(T.at).find(x => x !== id && cards[x] && !T.at[x].dead); if (!f || face === null || !cards[id] || !foe) return cant("its dice or its flat check can't be read");
    const out = engine(T.at, id, foe, T.at[id].sq, T.at[foe].sq, { faces: [face], damage: facesOf(roll), end: true }, i => { burn(i, { n: +f[1], d: +f[2], flat: +(f[3] ?? 0), type, mask: damageMask(type), pers: true }); }), all = out.words.join("\n"), w = /takes (\d+) persistent/.exec(all), ends = /it ends/.test(all); if (!w) return cant("the engine couldn't play the end of the turn");
    relied("persistent damage's dice, from the card that rolls them"); const rolled = sum(facesOf(roll)) + +(f[3] ?? 0), ok = rolled === roll.rolls[0].total; verdict("damage roll", turn, ok ? "agree" : "differ", "damage", `${line}: ${rolled} against ${roll.rolls[0].total}.`); through(roll, id, +w[1], turn, line, { persistent: true }); (burnt.get(turn) ?? burnt.set(turn, []).get(turn)).push({ id, type, ends });
  }

  /* the other checks: the follow-ups, Trip, Grapple, Shove, Escape, Demoralize ------------------------------------------ */
  function checkCard(m) {
    const T = tableAt(m), { turn, at, seg } = T, act = checkOf(m), line = `${name(m.token)}'s ${seg?.step.itemName ?? act ?? "check"} at ${name(m.target)}`, kind = "athletics or other check", cant = why => verdict(kind, turn, "cantJudge", why, `${line}: ${why}.`), face = faceOf(m);
    if (!act) return cant("a check the simulator doesn't play"); if (!at[m.token] || !at[m.target]) return cant("the record has no table entry for one of them"); if (!cards[m.token] || !cards[m.target]) return cant("a creature that isn't in the simulator's data"); if (face === null || m.dc === null) return cant("no d20 face or DC on the card");
    if (act === "escape" && isHero(m.target) && athletic[m.target] === undefined) return cant("the hero's Athletics isn't on any card"); if (borrowed.has(m.token) || act === "escape" && borrowed.has(m.target)) return cant("a skill of a creature that isn't in the simulator's data"); if (m.unadjusted && m.unadjusted !== m.outcome) return cant("Foundry changed the degree by a rule the simulator can't see");
    const follow = isFollow(m), n = follow ? 1 : attacksBefore(m, turn), hurt = seg?.events.map(e => e.k === "msg" ? rec.msgs[e.id] : null).find(x => x && !x.type && x.rolls.length && x.t > m.t) ?? null, c = cards[m.token], by = act === "trip" ? "knock" : act === "grapple" ? "grab" : "push";
    const prior = follow ? msgs.filter(x => x.type === "attack-roll" && x.token === m.token && x.target === m.target && x.t < m.t).at(-1) : null, k = follow ? (prior && strikesOf(prior)?.[by] ? strikesOf(prior).k : c.strikes.findIndex(s => s[by])) : 0; if (follow && k < 0) return cant("no Strike on the simulator's card lists that follow-up");
    const runs = each(T, m.token, m.target, (x, y) => engine(at, m.token, m.target, x, y, { attacks: n, faces: [face], damage: hurt ? facesOf(hurt) : [] }, (i, t) => { if (follow) { st.lastDo = DO.STRIKE; st.lastStrike = k; st.lastTarget = t; st.lastHit = true; }
      const what = act === "escape" ? DO.ESCAPE : act === "demoralize" ? DO.DEMORALIZE : follow ? { trip: DO.KNOCKDOWN, grapple: DO.GRAB, shove: DO.PUSH }[act] : { trip: DO.TRIP, grapple: DO.GRAPPLE, shove: DO.SHOVE }[act]; if (act === "escape" || act === "demoralize") put(what, t); else put(what, k, t); })).filter(r => !r.cannot);
    const read = r => { const w = /rolls (\d+) ([+-]) (\d+) = (-?\d+) against (?:\w+ )?DC (\d+)/.exec(r.words.join("\n")); return w ? { mod: Number(`${w[2]}${w[3]}`), total: +w[4], dc: +w[5] } : null; }, fine = runs.map(r => ({ r, v: read(r) })).filter(x => x.v);
    if (!fine.length) { if (T.spots[m.token].length > 1 || T.spots[m.target].length > 1) return cant("the squares it may have stood in don't allow it"); return verdict(kind, turn, "differ", "not allowed", `${line}: the simulator doesn't allow it as things stand; Foundry rolled it. Guess: reach, size or a hold is judged differently.`); }
    if (!same(fine, x => JSON.stringify(x.v))) return cant("the squares it may have stood in give different answers");
    if (isHero(m.token)) relied("a hero's own skill modifier, from the same card"); if (act === "escape" && isHero(m.target)) relied("a hero's Athletics DC, from its own Athletics card");
    const { r, v } = fine[0], deg = degreeOf(v.total, v.dc, face), wrong = []; if (v.total !== m.rolls[0].total) wrong.push(`total ${v.total} against ${m.rolls[0].total}`); if (v.dc !== m.dc) wrong.push(`DC ${v.dc} against ${m.dc}`); if (DEGREE[deg] !== m.outcome) wrong.push(`${PLAIN[deg]} against ${m.outcome}`);
    if (wrong.length && [...unread(at[m.token]), ...unread(at[m.target]), ...odd(at[m.token]), ...odd(at[m.target])].length) return cant("an effect or condition the simulator doesn't play is on one of them");
    if (wrong.length && act === "demoralize" && borrowed.has(m.target) && r.words.some(w => w.includes("no shared language"))) return cant("the languages of a creature that isn't in the simulator's data");
    judged.set(m.id, { act, r, deg }); if (wrong.length) verdict(kind, turn, "differ", wrong.map(w => w.split(" ")[0]).join(", "), `${line} (d20: ${face}): simulator against Foundry: ${wrong.join("; ")}. Guess: ${act === "demoralize" && v.total === m.rolls[0].total - 4 && r.words.some(w => w.includes("no shared language")) ? "the -4 for no shared language: PF2e only takes it when whoever rolls says so" : v.dc !== m.dc ? "the save behind the DC, or a condition on the target" : "the skill on the simulator's card, or how the attack penalty counts"}.`); else verdict(kind, turn, "agree");
    if (hurt) { used.add(hurt.id); const all = parts(hurt).total, w = /(\d+) damage(?: \((\d+) before[^)]*\))?:/.exec(r.words.join("\n")), got = w ? Number(w[2] ?? w[1]) : 0; verdict("damage roll", turn, got === all ? "agree" : "differ", "damage", `${line}: ${got} damage against ${all}. Guess: what the critical success deals.`); through(hurt, m.target, r.took, turn, line); }
    else if (r.took && act === "trip") verdict("damage roll", turn, "differ", "a critical Trip with no damage", `${line}: the simulator deals damage on a critical success; the record has none.`);
  }

  for (const m of msgs) if (m.type === "attack-roll" && checkOf(m) !== "escape") attackCard(m); else if (m.type === "skill-check" || m.type === "attack-roll") checkCard(m); else if (m.type === "saving-throw") saveCard(m); else if (m.type === "flat-check" && opt(m, "item:origin:condition:persistent-damage")) burnCard(m);
  for (const m of msgs) if (m.type === "attack-roll") strikeDamage(m);
  for (const s of segs) saveEvents(s);
  for (const m of msgs) if (!used.has(m.id) && (m.type === "damage-roll" || !m.type && m.rolls.length)) verdict("damage roll", turnOf(m.t), "cantJudge", "a damage card that belongs to no Strike, save or check here", `${name(m.token)}'s ${m.itemName ?? "damage"}: it belongs to no Strike, save or check this tool reads.`);

  /* 4. conditions ------------------------------------------------------------------------------------------------------ */
  /* what the simulator's rules say is on each creature, carried from card to card. Where the two part, the difference is counted once and the record's state is taken over */
  /* odd: it hangs on something the simulator doesn't play (an affliction's stage, a spell), so its coming and going can't be judged */
  const hangs = (k, c) => !!c.by && k.effects.some(e => e.id === c.by && !/^(Grabbed|Restrained) by /.test(e.slug ?? "")), shadow = {}, state = k => { const o = {}; for (const c of k.conds) if (!SILENT.has(c.slug)) o[c.slug === "persistent-damage" ? `persistent ${c.persistent?.type ?? "damage"}` : c.slug] = HELD.has(c.slug) ? { by: k.effects.find(e => e.id === c.by)?.by ?? k.effects.find(e => /^(Grabbed|Restrained) by /.test(e.slug ?? ""))?.by ?? null, left: 2 } : { v: c.value ?? 1, odd: hangs(k, c) }; return o; };
  const words = o => Object.entries(o).map(([k, x]) => k + (C_NAME.indexOf(k) >= 0 && C_NAME.indexOf(k) < C.OFFGUARD ? ` ${x.v}` : "") + (x.by ? ` (by ${name(x.by)})` : "")).sort().join(", ") || "nothing";
  const last = {}, take = (id, k, strange = []) => { const was = shadow[id] ?? {}, now = state(k); for (const s in now) if (was[s]?.odd || strange.includes(s)) now[s].odd = true; for (const h of HELD) if (now[h] && was[h] && was[h].by === now[h].by) now[h].left = was[h].left; shadow[id] = now; };
  for (const [id, k] of Object.entries(first)) { take(id, k); last[id] = words(shadow[id]); }
  const letGo = g => { for (const o of Object.values(shadow)) for (const h of HELD) if (o[h]?.by === g) delete o[h]; };
  function look(table, turn, when, unsure) {   /* unsure: id -> why a change on it can't be judged */
    for (const [id, k] of Object.entries(table.tokens)) if (k.dead) letGo(id);   /* the dead hold nobody */
    for (const [id, k] of Object.entries(table.tokens)) { if (k.dead) { shadow[id] = {}; last[id] = "nothing"; continue; } const mine = words(shadow[id] ??= {}), theirs = words(state(k)), before = last[id] ?? "nothing"; last[id] = theirs;
      if (mine === theirs) { if (theirs === before) quiet[theirs === "nothing" ? "empty" : "unchanged"]++; else verdict("conditions", turn, "agree"); take(id, k); continue; }
      const a = shadow[id], b = state(k), one = (o, s) => o[s] ? words({ [s]: o[s] }) : "", parted = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(s => one(a, s) !== one(b, s)), ownEnd = s => s === "prone" || s === "frightened" || HELD.has(s) || s.startsWith("persistent "), known_ = s => s === "prone" || HELD.has(s) || C_NAME.includes(s) || s.startsWith("persistent ");
      const excuse = s => !known_(s) ? "a condition the simulator doesn't play" : b[s]?.odd || a[s]?.odd && !ownEnd(s) ? "it hangs on an effect the simulator doesn't play (an affliction or a spell)" : null, strange = parted.every(excuse) ? excuse(parted[0]) : null;   /* how these end is played, wherever they came from (ownEnd) */
      /* a stage of an affliction the simulator plays: the record says which stage, the simulator what that stage gives */
      const staged = s => { const c = k.conds.find(q => q.slug === s), e = c?.by && k.effects.find(q => q.id === c.by), m = /^(.+) \(stage (\d+)\)$/.exec(e?.name ?? ""), ill = m && Object.values(cards).map(q => q && knownPower(q, m[1])).find(q => q?.stages); if (!ill) return null; const want = ill.stages[m[2] - 1]?.conds.find(q => C_NAME[q.k] === s); return want?.v === (c.value ?? 1) ? "agree" : "differ"; }, stages = parted.map(staged);
      if (stages.length && stages.every(Boolean)) { const off = stages.includes("differ"); verdict("conditions", turn, off ? "differ" : "agree", off ? "what a stage gives" : undefined, off ? `${when}: ${k.name} has ${theirs}, from an affliction's stage; the simulator reads that stage otherwise. Guess: the reading of the stage's text.` : undefined); take(id, k, parted); continue; }
      let why = unsure[id]; if (why?.or && Object.keys(b).some(s => b[s].by === why.or)) why = { reason: "the target of a Grapple took the other of its two choices" };
      if (why?.differ) verdict("conditions", turn, "differ", why.reason, `${when}: ${k.name} has ${theirs}; the simulator says ${mine}. ${why.differ}`); else if (why || strange) { verdict("conditions", turn, "cantJudge", strange ?? why.reason, `${when}: ${k.name} has ${theirs}; the simulator says ${mine}. ${strange ?? why.reason}.`); take(id, k, parted); continue; }
      else verdict("conditions", turn, "differ", "what it has", `${when}: the simulator says ${k.name} has ${mine}; Foundry has ${theirs}. Guess: a condition was put on or taken off by a rule the two read differently.`); take(id, k); } }
  /* "Grab" on one it holds already: the hold goes on, with no roll. The engine says whether it may */
  const keeps = s => { for (const e of s.events) { const h = /^(Grabbed|Restrained) by /.exec(e.slug ?? "")?.[1].toLowerCase(), was = e.k === "item+" && h ? shadow[e.token]?.[h] : null; if (!was || was.by !== s.mover || !cards[s.mover] || !cards[e.token] || s.events.some(x => x.k === "msg" && checkOf(rec.msgs[x.id] ?? { options: [] }))) continue;
    const at = Object.fromEntries(Object.entries(s.before.tokens).map(([x, k]) => [x, copy(k)])), o = engine(at, s.mover, e.token, at[s.mover].sq, at[e.token].sq, {}, (i, t) => put(DO.HOLD, Math.max(0, cards[s.mover].strikes.findIndex(x => x.grab)), t)); if (o.words.some(w => w.includes("keeps hold of"))) { was.left = 2; rules(true, { "a hold kept up": true }); } } };
  const apply = (m, unsure) => { const J = judged.get(m.id), act = checkOf(m); if (m.type === "saving-throw") unsure[m.token] ??= { reason: "it came with a save against something the simulator doesn't play" }; if (!act) return; if (!J?.act) { for (const id of [m.token, m.target]) if (id) unsure[id] = { reason: "its check couldn't be judged" }; return; } const a = shadow[m.token] ??= {}, b = shadow[m.target] ??= {};
    if (act === "escape") { if (J.deg >= 2) for (const h of HELD) if (a[h]?.by === m.target) delete a[h]; return; }
    if (act === "grapple" && J.deg === 0) unsure[m.token] = { or: m.target, reason: "a critical failure to Grapple, and the target chose nothing", differ: "The book lets the target grab the grappler or make it fall prone (the simulator always says prone); here it did neither. Guess: whoever played the target never made the choice: for the tester or the module, not the simulator." };
    if (J.r.downA) a.prone ??= { v: 1 }; if (J.r.downB) b.prone ??= { v: 1 }; if (act === "grapple") { for (const h of HELD) if (b[h]?.by === m.token) delete b[h]; if (J.r.hold) b[J.r.hold === 2 ? "restrained" : "grabbed"] = { by: m.token, left: 2 }; } if (act === "demoralize" && J.r.scared) b.frightened = { v: Math.max(J.r.scared, b.frightened?.v ?? 0) }; };
  /* may a held or crowded creature Stand, by the engine? */
  const mayStand = (table, id) => { let ok = false; const at = Object.fromEntries(Object.entries(table.tokens).map(([x, k]) => [x, copy(k)])), foe = Object.keys(at).find(x => at[x].side !== at[id].side && !at[x].dead && cards[x]); if (!foe || !cards[id]) return null; const o = engine(at, id, foe, at[id].sq, at[foe].sq, {}, i => { ok = canStand(i) && !stuck(i); }); return o.cannot ? null : ok; };
  turns.forEach((turn, z) => {
    const mine = segs.filter(s => s.turn === turn), loose = msgs.filter(m => turnOf(m.t) === turn && m.t <= turn.end.t && !mine.some(s => s.events.some(e => e.k === "msg" && e.id === m.id))), me = turn.who; let prev = turn.start;
    const between = (table, unsure) => {   /* what a hero did that has no step: it moved, or Stood */
      const was = prev.tokens[me], now = table.tokens[me]; if (!was || !now) return; if (was.sq.join() !== now.sq.join()) letGo(me);
      const had = state(was).prone, has_ = state(now).prone; if (had && !has_ && shadow[me]?.prone) { const ok = mayStand(prev, me); unsure[me] = ok === false ? { reason: "stood up while held", differ: "It got up while something held it, which the simulator doesn't allow (a hold immobilizes, and Stand is a move action). Guess: the tester's hero didn't look at the hold: a finding about the tester, not the simulator." } : { reason: "a hero got up, and its own steps aren't recorded" }; } };
    for (const s of mine) { const unsure = {}; if (isHero(me)) { for (const m of loose.filter(m => m.t > prev.t && m.t < s.before.t)) apply(m, unsure); between(s.before, unsure); look(s.before, turn, "Before a power", unsure); }
      const fresh = {}; if (MOVES.has(s.step.do)) letGo(s.mover); if (s.step.do === "stand") delete shadow[s.mover]?.prone; for (const e of s.events) if (e.k === "msg" && rec.msgs[e.id]) apply(rec.msgs[e.id], fresh);
      keeps(s); const plays = s.step.do !== "say" && !s.events.some(e => e.k === "save") && s.step.do !== "ability" || s.step.needsHit || s.step.item === "escape" || s.events.some(e => e.k === "msg" && checkOf(rec.msgs[e.id] ?? { options: [] })); if (!plays || s.step.do === "power" && !s.events.some(e => e.k === "msg" && checkOf(rec.msgs[e.id] ?? { options: [] }))) for (const e of s.events) if (/^item/.test(e.k) && e.k !== "item~") fresh[e.token] ??= { reason: "it came from a power the simulator doesn't play" };
      if (s.after?.tokens) { look(s.after, turn, `After ${s.step.itemName ?? s.step.item ?? s.step.do ?? "a step"}`, fresh); prev = s.after; } }
    const early = ownEndSeen(turn), unsure = {}; for (const m of loose.filter(m => m.t > prev.t)) apply(m, unsure); if (isHero(me)) between(turn.end, unsure); if (!early) look(turn.end, turn, "At the end of the turn", unsure);
    /* "End Your Turn", as the engine's rest(): frightened falls by 1; a hold not kept up ends with its maker's second turn end; persistent damage goes on or stops by a flat check */
    const o = shadow[me] ?? {}, open = {}; if (o.frightened && o.frightened.v > floorOf(turn.end, me) && --o.frightened.v <= 0) delete o.frightened; const burnt_ = (burnt.get(turn) ?? []).filter(x => x.id === me); for (const x of burnt_) if (x.ends) { delete o[`persistent ${x.type}`]; delete o["persistent damage"]; } for (const m of msgs) if (m.type === "saving-throw" && turnOf(m.t) === turn && m.t > turn.end.t) apply(m, open);
    if (!burnt_.length) for (const k of Object.keys(o)) if (k.startsWith("persistent ")) { open[me] = { reason: "persistent damage: its flat check isn't on a card this tool reads" }; }
    for (const v of Object.values(shadow)) for (const h of HELD) if (v[h]?.by === me && --v[h].left <= 0) delete v[h];
    if (early) look(turn.end, turn, "At the end of the turn", { ...open, ...unsure });
    const next = turns[z + 1]; if (next) look(next.start, turn, "Once the turn was over", open);
  });
  /* "Construct Armor" breaks at once when a critical hit damages it. PF2e has a tick for that and doesn't set it by itself: said once, and the rest is judged by the armor Foundry goes on with */
  for (const id of new Set(msgs.filter(m => cards[m.target]?.crust).map(m => m.target))) { const m = msgs.find(m => m.type === "damage-roll" && m.target === id && m.outcome === "criticalSuccess" && cracked(id, (msgs.find(x => x.type === "damage-roll" && x.t > m.t)?.t ?? Infinity))), k = m && snaps.filter(s => s.t > m.t && s.tokens[id]).sort((a, b) => a.t - b.t)[0]?.tokens[id]; if (k && !k.dead && 2 * k.hp >= k.max && k.ac > cards[id].crust.ac) verdict("conditions", turnOf(m.t), "differ", "construct armor whole after a critical hit", `${name(id)}: a critical hit did damage, which breaks its construct armor; Foundry still has AC ${k.ac} and its Hardness. PF2e's own tick ("construct-armor") was never set: for the tester or the module, not the simulator.`); }
  /* the record against itself: do the damage cards of a turn add up to the HP that went? */
  for (const turn of turns) for (const [id, k] of Object.entries(turn.start.tokens)) { const end = turn.end.tokens[id], hits = msgs.filter(m => m.type === "damage-taken" && m.token === id && turnOf(m.t) === turn && m.t <= turn.end.t); if (!end || !hits.length) continue; const said = sum(hits.map(m => tookOf(m) ?? 0)), went = k.hp + k.temp - end.hp - end.temp;
    if (hits.some(m => m.applied?.healing)) verdict("HP over a turn", turn, "cantJudge", "healing in the same turn"); const stays = msgs.some(m => m.token === id && turnOf(m.t) === turn && m.t <= turn.end.t && /refuses to fall/.test(m.text)) && end.hp > 0 ? 1 : 0;   /* "Ferocity": it keeps 1 HP */
    if (hits.some(m => m.applied?.healing)) continue; verdict("HP over a turn", turn, went === Math.min(said, k.hp + k.temp - stays) ? "agree" : "differ", "HP gone", `${name(id)}: the damage cards add up to ${said}, and ${went} HP went. Guess: healing or a change with no card.`); }
  return { tally, trust, notes, quiet, met, agreed };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
function main() {
const args = process.argv.slice(2), files = args.filter(a => !a.startsWith("--")), list = args.includes("--list");
if (!files.length) { console.error("Give the path of a recorded fight: node tools/sim/compare.mjs <record.json> [more ...] [--list]"); process.exit(2); }
const all = { creatureData: dataWords(), records: 0, checks: {}, conditionsLeftOut: { "nothing on either side": 0, "the same as at the look before": 0 }, rulesMet: {}, rulesAgreed: {}, onTrust: {} }, told = [];
for (const file of files) { let rec; try { rec = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { console.error(`${file}: can't be read (${e.message})`); process.exitCode = 1; continue; } if (!rec.msgs || !rec.turns?.length || !rec.turns[0].start?.tokens) { console.error(`${file}: not a whole-fight record (it needs msgs, and turns with a start table)`); process.exitCode = 1; continue; }
  const r = compare(rec); all.records++; const join = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === "number") a[k] = (a[k] ?? 0) + v; else join(a[k] ??= {}, v); }; join(all.checks, r.tally); join(all.onTrust, r.trust); join(all.rulesMet, r.met); join(all.rulesAgreed, r.agreed); all.conditionsLeftOut["nothing on either side"] += r.quiet.empty; all.conditionsLeftOut["the same as at the look before"] += r.quiet.unchanged; told.push([file, r.notes]); }
console.log(JSON.stringify(all, null, 1));
if (list) for (const [file, notes] of told) for (const [how, title] of [["differ", "Differences"], ["cantJudge", "Couldn't be judged"]]) { const some = notes.filter(n => n.how === how); console.log(`\n${title}, ${file.split("/").pop()}: ${some.length}`); for (const n of some) console.log(`  [${n.kind}] ${n.text}`); }
}
