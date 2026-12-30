/* The referee: a case's record goes in, findings come out. It judges by what changed in Foundry's own documents (hit points, conditions, places, uses, Visioner's
   states, chat cards' dice) against the rules and the stat block's own words. The module's report of a step is read in one check only (G-3b, "says it did and
   didn't"). Pure, so it is tested in node and old records can be judged again by a new check. The ids (G-1, C-1 ...) are those of the list the checks come from,
   docs/encounter-runner-checks.md in the private repo.
   A finding: { check, sev: "fault" | "handed" | "unsure", sig, item, want, got, step }. "handed" is work the module left to the GM: counted, not a fault. */
import { damagesIn, wrongPersistent, wrongPower, wrongRoll, wrongSpell } from "./rolled.mjs";
import { acStatus, actionsAtStart, afterIWR, alwaysSlowed, attackPenalty, cardsOf, degreeOf, feetApart, feetMoved, frightenedAfter, fromEffects, keptUp, mapOf, readText, slugOf, OFF_GUARD, shieldedDegree } from "./rules.mjs";

/** How often a check had something to judge, and how often it had to pass and why: without this "no faults" can't be told from "didn't look". Counted since the last
    `lookedAt()`, which answers { "G-13": { judged, skipped: { why: n } } } and begins anew. */
let LOOKED = {};
export const look = (check, why = null) => { const l = LOOKED[check] ??= { judged: 0, skipped: {} }; if (why) l.skipped[why] = (l.skipped[why] ?? 0) + 1; else l.judged++; };
export const lookedAt = () => { const l = LOOKED; LOOKED = {}; return l; };
const has = (t, slug) => t?.conds.some(c => c.slug === slug), val = (t, slug) => t?.conds.find(c => c.slug === slug)?.value ?? null, pool = t => t ? t.hp + t.temp : 0;
const ROLLS = ["attack-roll", "spell-attack-roll", "skill-check", "saving-throw", "perception-check", "flat-check", "damage-roll"];
const dieOf = m => m.rolls[0]?.dice?.find(d => d.faces === 20)?.results ?? [];
const FLOWS = { grapple: { criticalSuccess: ["restrained"], success: ["grabbed"] }, trip: { criticalSuccess: ["prone"], success: ["prone"] }, shove: {} };   /* Player Core pg. 235-236 */

const NAMES = { trip: "Trip", shove: "Shove", grapple: "Grapple" };
/** The off-guards a Feint gave this creature against somebody (the Conditions Manager's own effects, "Feint: X is off-guard to me"). */
export const feints = t => (t?.effects ?? []).filter(e => !e.expired && /^Feint: .+ is off-guard to me$/.test(e.name ?? ""));
/** A Shove or a Push (Player Core, Shove): 5 feet straight back, 10 on a critical success, or a word about what is in the way. A square is a step, so 10 feet on the diagonal is two. */
function judgePush(s, S, m, T0, T1, M0, M1, f) {
  if (!T0 || !T1) return; const went = Math.max(Math.abs(T1.sq[0] - T0.sq[0]), Math.abs(T1.sq[1] - T0.sq[1])), own = Math.floor(Number(/(\d+)[\s-]*(?:feet|foot|ft)\b/i.exec(s.itemName ?? "")?.[1] ?? 0) / 5), most = { success: own || 1, criticalSuccess: Math.max(2, own) }[m.outcome] ?? 0;   /* a distance the power's own name lists is a success's, and a critical success never goes less far (0.83.0) */
  if (went > most) f("C-4", "fault", `a Shove (${m.outcome}) pushes too far`, { want: `${most * 5} feet`, got: `${went * 5} feet` });
  else if (went < most) { const told = /in the way|a check also beats|straight away from/i.test(`${S.said ?? ""} ${S.note ?? ""} ${S.claim?.effects?.gm ?? ""}`) || !!S.claim?.gm; look("C-4, a push", "something held it"); f("C-4", told ? "handed" : "fault", told ? "a Shove with something in the way" : "a Shove that moves nobody, and no word of why", { want: `${most * 5} feet`, got: `${went * 5} feet` }); }
  if (went) { look("C-4, a push"); if (feetApart(M0, T1) <= feetApart(M0, T0)) f("C-4", "fault", "a Shove that doesn't push straight back", { want: `away from ${M0.sq}`, got: `${T0.sq} to ${T1.sq}` }); if (M1.sq.join() !== M0.sq.join()) f("C-4", "fault", "the one that Shoved moved too", { got: `${M0.sq} to ${M1.sq}` });
    if ((S.asked ?? []).some(a => a.kind === "reaction")) f("C-4", "unsure", "a reaction asked in a Shove", { want: "none for being pushed", got: JSON.stringify(S.asked).slice(0, 160) }); }
}

const attackMod = (msgs, slug) => msgs.find(m => m.type === "attack-roll")?.mods?.find(x => x[0] === slug)?.[1] ?? null;
/* the items are kept by their sheet's id; a plan names a power by its slug */
const itemOf = (items, id) => items?.[id] ?? Object.values(items ?? {}).find(i => String(i.name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") === id);
/** A power with the attack trait and no attack roll (Worry) is an attack all the same: it counts for the next one's penalty. */
export const attackWithNoRoll = (S, rec) => S.step.do === "ability" && !!itemOf(rec.items, S.step.item)?.traits?.includes("attack") && !rolledItself(S, rec);
/* a party member's reaction Strike in the same step isn't the monster's roll */
/* an action with the attack trait that is a skill check (Escape, Trip, Shove): an attack all the same. The check after a hit (Grab, Knockdown) isn't one */
const byCheck = (S, rec) => S.step.item === "escape" || S.step.do === "escape" || S.step.skill && ["trip", "shove", "grapple"].includes(S.step.check) || S.step.do === "ability" && S.step.mode !== "check" && !!itemOf(rec.items, S.step.item)?.traits?.includes("attack"), isAttack = (m, S, rec) => m?.type === "attack-roll" || m?.type === "skill-check" && byCheck(S, rec);
const rolledItself = (S, rec) => S.events.some(e => e.k === "msg" && isAttack(rec.msgs[e.id], S, rec) && (!rec.me || !rec.msgs[e.id].token || rec.msgs[e.id].token === rec.me));
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
/** The Strikes a power's own text has it make ("makes one Fangs Strike and two Tail Strikes": 3). Only a plain sentence about the creature itself is read. */
export const strikesTold = html => { const s = /(?:(?:^|[.;>\n]\s*)(?:Effect\s+)?The|\bOnce [^,.]{1,60}, the) [\w' -]{1,40}? makes ([^.]*?\bStrikes?\b[^.]*)/.exec(String(html ?? "").replace(/<[^>]+>/g, "")); if (!s && /(?:^|[.;>\n]\s*)(?:Effect\s+)?The [\w' -]{1,40}? (?:[\w' -]+ and )?Strikes (?:a|an|one|the) /.test(String(html ?? "").replace(/<[^>]+>/g, ""))) return 1; /* "draws a bola and Strikes a target" */ return s ? [...s[1].matchAll(/\b(an?|one|two|three|four)\b(?: [\w'-]+){0,3}? Strikes?\b/gi)].reduce((n, x) => n + NUMBER[x[1].toLowerCase()], 0) : 0; };
const barrier = (msgs, attack) => msgs.find((m, i) => /^Interposing Earth R /.test(m.text) && i < msgs.indexOf(attack) && m.token === attack.target);
/** Reactive Strikes at a hero whose own reaction has the manipulate trait. Told by three things together: the hero's card came first, the roll carries no multiple attack penalty, and it
    is another monster's, or made with something else than this step's Strike. Rolls after it are the step's own. */
export const provokedStrikes = (S, rec) => { const l = S.events.map(e => e.k === "msg" ? rec.msgs[e.id] : null).filter(Boolean), at = l.findIndex(m => rec.party?.includes(m.token) && !m.rolls?.length && /^[\w' -]+ R (?:Spell|Cantrip|Focus) .{0,60}\bManipulate\b/.test(m.text)); if (at < 0) return [];
  const name = S.step.do === "strike" ? S.step.itemName ?? null : null; return l.filter((m, i) => i > at && m.type === "attack-roll" && !rec.party.includes(m.token) && m.target === l[at].token && !(m.mods ?? []).some(x => /multiple/.test(x[0] ?? "")) && (m.token !== rec.me || (!!name && !!rec.items?.[m.item] && rec.items[m.item].name !== name && l.some((q, k) => k > i && q.type === "attack-roll" && q.token === rec.me)))); };
/** The attack rolls the acting creature itself made in a step: a power may make two, and an Escape is an attack too (Player Core pg. 416), as a skill check. */
export const attacksRolled = (S, rec) => S.events.filter(e => { const m = e.k === "msg" ? rec.msgs[e.id] : null; return m && (m.type === "spell-attack-roll" || isAttack(m, S, rec)) && !rec.party?.includes(m.token) && (!rec.me || !m.token || m.token === rec.me) && !provokedStrikes(S, rec).includes(m); }).length;
/** Attacks a step made that no roll of its own shows: a power with the attack trait, or the Strikes of a power the GM plays from its card. All of them count for the next one's penalty. */
/** An attack spell lost to a hero's Counterspell never rolls, but the attack action was used, so it counts (Player Core pg. 402: "the second time you use an attack action during your turn"). */
export const lostToCounter = (S, rec) => S.step.do === "spell" && !!S.step.attack && S.events.some(e => e.k === "msg" && /\bCounterspell on\b.*\bThe spell is lost\b/s.test(rec.msgs[e.id]?.text ?? "")) && !attacksRolled(S, rec);
/** A turn the Runner's own matrix plays begins at once (0.87.0), so its first steps can be over, or their card already posted, before the watching starts. Those steps
    aren't judged, but their attacks still count for the next one's penalty. `steps` is what was watched, `all` the whole plan. Answers what can be judged and how many attacks went unseen. */
export const lateStart = (steps, all) => { const first = steps[0]; if (!first) return { steps, missed: 0 }; const posted = first.claim?.attack?.message ?? first.claim?.check?.message, half = !!posted && !first.events.some(e => e.k === "msg" && e.id === posted);
  const from = first.i + (half ? 1 : 0); return { steps: half ? steps.slice(1) : steps, missed: (all ?? []).slice(0, from).filter(s => s.do === "strike" || s.attack).length }; };
export const attacksUnrolled = (S, rec) => { if (lostToCounter(S, rec)) return 1; if (S.step.do !== "ability" || rolledItself(S, rec)) return 0; const told = S.step.mode === "card" ? strikesTold(itemOf(rec.items, S.step.item)?.told ?? itemOf(rec.items, S.step.item)?.html) : 0; return told || (attackWithNoRoll(S, rec) ? 1 : 0); };
/** Inside a monster nobody else sees it, and since 0.76.0 no packet but the swallower's tells of it (PF2e's own effect says so). */
export const swallowed = t => (t.effects ?? []).some(e => /engulf[ -]and[ -]swallow[ -]whole/i.test(e.name ?? ""));
export function judgeCase(rec) {
  const out = [], c = rec.case, add = (check, sev, sig, f = {}) => out.push({ check, sev, sig, creature: rec.creature, item: f.item ?? c.steps?.at(-1)?.item ?? c.steps?.at(-1)?.do ?? null, want: f.want ?? null, got: f.got ?? null, step: f.step ?? null });
  const me = rec.first?.tokens?.[rec.me], by = id => rec.first?.tokens?.[id]?.name ?? id;

  /* ---- before the plan ---- */
  if (rec.end === "no packet") { add("G-5", "fault", "no turn asked for", { got: rec.asked?.note ?? rec.asked?.state }); return out.concat(noise(rec, add) ?? []); }
  if (rec.packet && me) {
    const y = rec.packet.you, want = actionsAtStart([...me.conds, ...alwaysSlowed(rec.items), ...(c.pre?.me ?? []).map(x => ({ slug: [x].flat()[0], value: [x].flat()[1] ?? null })).filter(k => !has(me, k.slug))]);   /* as the turn began: stunned 1 is paid and gone by the time the packet is made */ if (y.actionsLeft !== want) add("C-5", "fault", "actions at the start", { want, got: y.actionsLeft });
    if (y.hp !== `${me.hp}/${me.max}`) add("K-4", "fault", "its own hit points", { want: `${me.hp}/${me.max}`, got: y.hp });
    const words = JSON.stringify(y.conditions ?? []).toLowerCase(); for (const k of me.conds) if (!["off-guard", "immobilized"].includes(k.slug) && !words.includes(k.slug.replace(/-/g, " ")) && !words.includes(k.slug)) add("C-17", "fault", `not told it is ${k.slug}`, { want: k.slug, got: words.slice(0, 160) });
    if (c.board === "open" || c.board === "far") { const seen = new Set(rec.packet.perceived.map(p => p.square.join())); for (const id of rec.party) { const t = rec.first.tokens[id]; if (t && !swallowed(t) && !seen.has(t.sq.join())) add("K-4", "fault", "a foe in plain sight isn't told", { want: `${t.name} at ${t.sq}`, got: [...seen].join(" ") }); }
      for (const p of rec.packet.perceived) { const t = Object.values(rec.first.tokens).find(x => x.sq.join() === p.square.join()); if (t && has(t, "prone") && !JSON.stringify(p).toLowerCase().includes("prone")) add("K-4", "fault", "a prone foe isn't said to be prone", { got: JSON.stringify(p.conditions) }); } }
  }
  if (c.offer) return noise(rec, add), out;
  if (c.refuse) { if (rec.end !== "refused") add("K-9", "fault", "a plan that must be refused was accepted", { want: "refused", got: rec.answer?.state }); else if (!rec.answer?.reason) add("K-9", "fault", "refused with no reason"); return noise(rec, add), out; }
  if (rec.end === "refused") { add("K-10", "fault", `refused: ${String(rec.answer?.reason ?? "").replace(/\d+/g, "#").slice(0, 70)}`, { want: "accepted (all of it was offered)", got: rec.answer?.reason }); return noise(rec, add), out; }

  /* ---- each step ---- */
  let went = null, began = null, attacks = c.attacksBefore ?? 0, pending = 0;   /* a turn planned again goes on counting */
  for (const S of rec.steps) {
    attacks += pending; pending = attacksUnrolled(S, rec);
    const s = S.step, A = S.before.tokens, Z = S.after.tokens, item = s.item ?? s.do, f = (check, sev, sig, x = {}) => add(check, sev, sig, { item, step: S.i, ...x });
    const msgs = cardsOf(S, rec.msgs), t = rec.labels?.[s.target] ?? null, T0 = A[t], T1 = Z[t], M0 = A[rec.me], M1 = Z[rec.me];
    /* a power done as steps of its own (0.75.0): what a charge adds is due when its moves went far enough (one planned again halfway: by the card) */
    const part = s.power ?? null, cut = !!part && !part.first && !!S.claim?.dropped; if (part?.first) { went = 0; began = M0.sq; } else if (!part) went = began = null; if (went != null && s.to) went += feetMoved(s, M0.sq, M1.sq);
    const b = part?.bonus, far0 = b?.start && began ? feetMoved(null, began, M0.sq, true) : went, given = !b?.n ? 0 : far0 == null ? attackMod(msgs, "power-part") ?? 0 : !b.ifMoved || far0 >= b.ifMoved ? b.n : 0;
    if (S.stall) f("G-5", "fault", "the step never ended", { got: `${S.state}: ${S.note ?? ""}` });
    if (S.dice?.left && !(c.flat && (c.flat.face ?? 12) < c.flat.dc)) f("RIG", "unsure", "a die asked for was never rolled", { got: JSON.stringify(S.faces) });

    /* G-1: nobody but the acting creature, its target, those who rolled a save and those who reacted is touched */
    const rolled = new Set(msgs.filter(m => m.type === "saving-throw").map(m => m.token)), touched = new Set([rec.me, t, ...rolled, ...(S.saves ?? [])].filter(Boolean));
    const T0side = A[t]?.side ?? null;
    for (const id of Object.keys(A)) { if (touched.has(id) || !Z[id]) continue; const a = A[id], z = Z[id];
      if (pool(a) !== pool(z)) f("G-1", "fault", "a bystander's hit points changed", { want: `${by(id)} ${pool(a)}`, got: pool(z) });
      const ka = a.conds.map(k => k.slug).sort().join(), kz = z.conds.map(k => k.slug).sort().join(); 
      /* whoever holds a creature and moves away lets go of it (Player Core, Grapple) */
      const HOLDS = ["grabbed", "restrained", "immobilized", "off-guard"], fell = q => { const y = Z[q.id]; return !y || (y.dead && !q.dead) || (y.conds.some(k => k.slug === "unconscious") && !q.conds.some(k => k.slug === "unconscious")); },   /* nor does one who has just dropped hold anybody */
        letGo = Object.values(A).some(q => (q.id === M0?.id ? !!M1 && M0.sq.join() !== M1.sq.join() : false) || fell(q) ? a.effects?.some(e => String(e.name).endsWith(` by ${q.name}`)) : false) && z.conds.every(k => a.conds.some(x => x.slug === k.slug)) && a.conds.every(k => HOLDS.includes(k.slug) || z.conds.some(x => x.slug === k.slug));
      /* a hostile act against somebody or their ally ends their fascinated (Player Core, Fascinated) */ const woke = a.side === T0side && msgs.some(m => (["attack-roll", "damage-roll"].includes(m.type) && m.token === rec.me) || m.type === "saving-throw") && a.conds.some(k => k.slug === "fascinated") && kz === a.conds.filter(k => k.slug !== "fascinated").map(k => k.slug).sort().join();
      if (ka !== kz && !letGo && !woke) f("G-1", s.area ? "unsure" : "fault", "a bystander's conditions changed", { want: ka, got: `${by(id)}: ${kz}` }); }

    const reacted = new Set((S.asked ?? []).filter(a => a.kind === "reaction").flatMap(a => a.list ?? []).map(x => x.token));
    /* G-7: every roll is the acting creature's, or the one saving */
    for (const m of msgs) if (ROLLS.includes(m.type) && m.token && m.token !== rec.me && !["saving-throw", "flat-check"].includes(m.type) && !reacted.has(m.token) && !(S.reacting ?? []).includes(m.token) && !provokedStrikes(S, rec).includes(m) && !(m.type === "damage-roll" && provokedStrikes(S, rec).some(x => x.token === m.token))) f("G-7", "fault", "a roll made by someone else", { want: by(rec.me), got: `${by(m.token)}: ${m.text.slice(0, 80)}` });

    /* the degree on a card, worked out again from its die, total and DC */
    for (const m of msgs) if (m.dc != null && m.outcome && m.rolls[0]?.total != null && dieOf(m).length === 1) { const d = degreeOf({ total: m.rolls[0].total, die: dieOf(m)[0], dc: m.dc }); if (d !== m.outcome && d !== m.unadjusted && m.type !== "flat-check") f("G-11", "fault", "the degree is wrong", { want: d, got: `${m.outcome} (${m.rolls[0].total} against ${m.dc})` }); }

    /* C-14, C-15: a flat check the acting creature's own state calls for */
    const flats = msgs.filter(m => m.type === "flat-check" || /flat check/i.test(m.text));
    if (c.flat && !flats.length) f("C-14", "fault", `no flat check while ${c.flat.why}`, { want: `a DC ${c.flat.dc} flat check first`, got: "none" });
    if (c.flat && flats.length) { const n = flats[0].rolls[0]?.total, dc = Number(/DC (\d+)/.exec(flats[0].text)?.[1]);
      if (flats.length > 1) f("C-14", "fault", "the flat check is rolled more than once", { want: 1, got: flats.map(m => m.text.slice(0, 60)).join(" / ") });
      if (dc !== c.flat.dc) f("C-14", "fault", `the flat check's DC while ${c.flat.why}`, { want: c.flat.dc, got: dc });
      if (n < c.flat.dc && T0 && T1 && (pool(T1) < pool(T0) || T1.conds.some(k => !T0.conds.some(x => x.slug === k.slug)) || msgs.some(m => ["saving-throw", "attack-roll", "spell-attack-roll", "damage-roll"].includes(m.type)))) f("C-14", "fault", "the flat check failed and the spell still took hold", { want: "nothing but the check", got: msgs.map(m => m.type).join() }); }

    /* a party member's reaction Strike in the same step isn't the monster's */
    /* nor is a Reactive Strike, its own or another monster's, at a hero who casts Interposing Earth (manipulate) against this very Strike: it comes before the Strike's own roll */
    const provoked = provokedStrikes(S, rec), rolls = msgs.filter(m => ["attack-roll", "spell-attack-roll"].includes(m.type) && !rec.party?.includes(m.token) && !provoked.includes(m)), attack = rolls[0], from = attack && provoked.length ? msgs.indexOf(attack) : 0, dmg = msgs.filter((m, i) => m.type === "damage-roll" && !rec.party?.includes(m.token) && i >= from);
    /* a shield raised against it counts for this very Strike: a hit can become a miss, a critical hit a hit */
    const fell = attack && S.asked?.some(x => x.kind === "window" && /^Reactive Shield/i.test(x.pressed ?? "")) ? T1?.shield?.raised ? shieldedDegree(attack) : attack.outcome : attack && attack.dc != null && !/cover-bonus:[24]/.test((attack.options ?? []).join()) && barrier(msgs, attack) ? degreeOf({ total: attack.rolls[0].total, die: dieOf(attack)[0], dc: attack.dc + 2 }) : attack?.outcome;   /* Interposing Earth: standard cover against this Strike */
    if (s.do === "strike" || attack) {
      if (!attack) { look("G-13", "no attack roll"); if (!S.stall && S.state !== "manual" && !cut) f("G-3", "fault", "a Strike with no attack roll", { got: `${S.state}: ${S.note ?? ""}` }); }
      else {
        if (attack.target && t && attack.target !== t) f("G-9", "fault", "rolled at the wrong creature", { want: by(t), got: by(attack.target) });
        /* the AC it was rolled against */
        look("G-12", !T0 ? "its target isn't known" : attack.dc == null || attack.dcSlug !== "armor" ? "no AC on the card" : null);
        if (T0 && attack.dc != null && attack.dcSlug === "armor") {
          const surprise = (S.before.round ?? 1) === 1 && Object.values(rec.items ?? {}).some(i => /haven.t acted yet are\b.{0,120}off-guard/is.test(i.html ?? "")),   /* it goes first in every case, so nobody has acted yet */
            off = surprise || OFF_GUARD.some(k => has(T0, k)) || ["hidden", "undetected", "unnoticed"].includes(T0.sees?.[rec.me]), status = 0, said = Number((attack.options ?? []).map(o => /^target:cover-bonus:(\d)$/.exec(o)?.[1]).find(Boolean) ?? 0), cover = said ? [said] : c.board === "cover" ? [0, 1, 2, 4] : [0];   /* PF2e writes the cover it counted on the card: a creature in the line gives 1 */
          /* `ac` is the sheet's own number: PF2e has already counted off-guard there when the condition is on the sheet */
          const wants = new Set(); for (const k of cover) for (const o of off ? [0, 2] : [0]) { wants.add(T0.ac + k - o); if (k && T0.shield?.raised) for (const up of [1, 2]) wants.add(T0.ac + Math.max(0, k - up) - o); }   /* a raised shield is in `ac` already, and two circumstance bonuses never add up */ void status; void acStatus;
          /* in a fight nobody arranged it may be flanked, or have a creature in the line: the card says the first, and the second only moves the number by cover's own amounts */
          const flanked = c.board === "bout" && (attack.options ?? []).includes("target:condition:off-guard"), d12 = attack.dc - said - T0.ac + (flanked && !off ? 2 : 0), maybe = c.board === "bout" && ([1, 2, 4].includes(d12) || (off && [1, 2, 4].includes(d12 + 2)));
          if (!wants.has(attack.dc) && !(flanked && d12 === 0)) f("G-12", maybe ? "unsure" : "fault", "the AC isn't the target's", { want: [...wants].join(" or "), got: attack.dc });
          if (off && ["hidden", "undetected"].includes(T0.sees?.[rec.me]) && !has(T0, "off-guard") && attack.dc > T0.ac - 2 + (c.board === "cover" ? 4 : 0)) f("S-2b", "fault", "a Strike from hiding, and the target isn't off-guard", { want: T0.ac - 2, got: attack.dc });
        }
        /* a Feint's off-guard counts for its next melee Strike at that creature (0.81.0) */
        const feinted = attack.type === "attack-roll" && !s.ranged && T0 && feints(M0).some(e => String(e.name).includes(T0.name)) && !OFF_GUARD.some(k => has(T0, k)); if (feinted && attack.dc != null && attack.dcSlug === "armor") { look("G-12, after a Feint"); if (attack.dc - Number((attack.options ?? []).map(o => /^target:cover-bonus:(\d)$/.exec(o)?.[1]).find(Boolean) ?? 0) > T0.ac - 2) f("G-12", "fault", "a Strike after a won Feint, and the target isn't off-guard to it", { want: T0.ac - 2, got: attack.dc }); }
        /* the attack bonus: the stat block's, less the multiple attack penalty and its own conditions' */
        const it = rec.items?.[attack.item]; if (it?.bonus != null && attack.type === "attack-roll") { const agile = it.traits.includes("agile"), ranged = it.traits.some(x => /^(range|thrown|volley)/.test(x)) || !!s.ranged, p = attackPenalty(M0.conds, { ranged, finesse: it.traits.includes("finesse") }), inc = +(/^(?:thrown|range(?:-increment)?)-(\d+)/.exec(it.traits.find(x => /^(thrown|range(-increment)?)-\d/.test(x)) ?? "")?.[1] ?? 0), dist = T0 ? feetApart(M0, T0) : 0, volley = +(/^volley-(\d+)/.exec(it.traits.find(x => /^volley-\d/.test(x)) ?? "")?.[1] ?? 0), far = attack.mods?.some(m => m[0] === "range-penalty") ? -attack.mods.find(m => m[0] === "range-penalty")[1] : (inc && ranged ? 2 * Math.max(0, Math.ceil(dist / inc) - 1) : 0) + (volley && dist <= volley ? 2 : 0), want = it.bonus + mapOf(attacks, agile) - p.penalty - far + given + fromEffects(attack.mods, M0.effects), got = attack.rolls[0].total - dieOf(attack)[0];
          look("G-13", p.sure ? null : "two penalties that depend on its ability"); if (p.sure && got !== want) f("G-13", "fault", "the attack bonus is wrong", { want: `${want} (attack ${attacks + 1})`, got: `${got}: ${JSON.stringify(attack.mods)}` }); } else look("G-13", "its Strike isn't among its items");
        const hit = ["success", "criticalSuccess"].includes(fell), doubled = s.do === "spell" && fell === "criticalSuccess" && dmg[0] && !/Critical/i.test(dmg[0].text);   /* a spell's damage is rolled as a hit's and doubled as it is applied, as with PF2e's own x2 button */
        const twice = msgs.some((m, i) => m.type === "damage-roll" && i < from); look("G-2", !(T0 && T1) ? "its target isn't known" : twice ? "a Reactive Strike hit in the same step" : null);
        if (T0 && T1 && !twice) {
          if (!hit && pool(T1) < pool(T0) && (!dmg.length || (s.do === "strike" && !(it?.traits ?? []).some(x => /^splash|^bomb$/.test(x))))) f("G-2", "fault", "a miss took hit points", { want: pool(T0), got: pool(T1) });
          if (hit && !dmg.length && s.damaging !== false && !it?.harmless && s.do === "strike") f("G-2", "fault", "a hit with no damage roll", { got: `${S.state}: ${S.note ?? ""}` });
          if (hit && dmg.length) damage(dmg[0], doubled ? 2 : 1, T0, T1, f, S, it?.traits ?? []);
        }
        if (fell === "criticalSuccess" && dmg[0] && !doubled && !/Critical/i.test(dmg[0].text)) f("G-2", "fault", "a critical hit's damage isn't a critical's", { got: dmg[0].text });
      }
    }
    attacks += attacksRolled(S, rec);
    /* G-2b: what was rolled is what the stat block says */
    for (const m of dmg) if (m.token === rec.me && m.rolls[0]) { const x = asRolled(m, S, rec); if (x) f("G-2b", "fault", "the damage rolled isn't the stat block's", { want: x.want, got: x.got }); }
    /* L-1b: a persistent damage it put on is of the size its text or its Strike gives */
    for (const e of S.events) if (e.k === "item+" && e.slug === "persistent-damage") { const on = Z[e.token]?.conds.find(k => k.id === e.id); if (!on?.persistent || e.token === rec.me) continue; const it = textOf(rec, s) ?? rec.items?.[attack?.item] ?? null, from = [...damagesIn(it?.html).filter(d => d.persistent).map(d => d.formula), ...(it?.lasting ?? [])], w = wrongPersistent(on.persistent, from);
      look("L-1b", w == null ? "its source's words give no plain amount" : null); if (w) f("L-1b", "fault", "persistent damage of the wrong size", { want: from.join(" or "), got: `${by(e.token)}: ${on.persistent}` }); }
    /* saves: each roller's degree gives its damage and its conditions */
    const saves = msgs.filter(m => m.type === "saving-throw" && m.token !== rec.me), text = textOf(rec, s), read = text ? readText(text.html, rec.names) : null;
    for (const m of saves) { const a = A[m.token], z = Z[m.token]; if (!a || !z) continue;
      if (dmg[0] && s.save?.basic !== false && (s.basic || s.save?.basic || /basic/.test(text?.html ?? ""))) damage(dmg[0], { criticalSuccess: 0, success: .5, failure: 1, criticalFailure: 2 }[m.outcome], a, z, f, S, text?.traits ?? []);
      if (read) conditions(read, m.outcome, a, z, f, S, text?.traits); }
    if (attack && read && T0 && T1) conditions(read, fell, T0, T1, f, S, (rec.items?.[attack.item] ?? text)?.traits);

    /* Grab, Knockdown and the like */
    if (s.mode === "check" && FLOWS[s.check]) { const m = msgs.find(x => x.type === "skill-check"), was = attack; void was;
      /* Grab used on one it already holds rolls nothing: the hold goes on to the end of its next turn (Monster Core, Grab) */
      const goesOn = s.check === "grapple" && ["grabbed", "restrained"].some(k => T0 && T1 && has(T0, k) && has(T1, k));
      if (!m) { if (!S.stall && !goesOn) f("G-3", "fault", "a follow-up with no check", { got: `${S.state}: ${S.note ?? ""}` }); }
      else { const want = FLOWS[s.check][m.outcome] ?? []; for (const w of want) if (!has(T1, w)) f(s.check === "trip" ? "C-4" : "C-3", "fault", `${m.outcome}: ${w} isn't on the target`, { want: w, got: T1?.conds.map(k => k.slug).join() });
        if (!want.length) for (const w of ["grabbed", "restrained", "prone"]) if (has(T1, w) && !has(T0, w)) f(s.check === "trip" ? "C-4" : "C-3", "fault", `${m.outcome}, and the target is ${w}`, { want: "nothing" });
        if (s.check === "shove") judgePush(s, S, m, T0, T1, M0, M1, f);
        if (m.outcome === "criticalFailure" && ["trip", "shove"].includes(s.check) && !has(M1, "prone")) f("C-4", "fault", `a critically failed ${s.check === "trip" ? "Knockdown" : "Shove"} leaves the monster standing`, { want: "prone", got: M1.conds.map(k => k.slug).join() });
        if (m.outcome === "criticalSuccess" && s.check === "trip" && pool(T1) >= pool(T0) && !msgs.some(x => /takes no damage|is unharmed/i.test(x.text ?? "")) /* a champion's Glimpse of Redemption stopped it (n28w1, 3301) */) f("C-4", "fault", "a critical Knockdown's 1d6 isn't done", { want: "less than " + pool(T0), got: pool(T1) });
        const map = (m.mods ?? []).find(x => /map|multiple/.test(x[0] ?? "")); if (map && !s.skill) f("G-13", "fault", "a follow-up carries the multiple attack penalty", { got: JSON.stringify(map) });
        if (s.skill && !!map !== (s.variant ?? 0) > 0) f("G-13", "fault", map ? `a ${NAMES[s.check]} with no attack before it carries the multiple attack penalty` : `a ${NAMES[s.check]} after an attack is rolled without the multiple attack penalty`, { want: `after ${s.variant ?? 0} attacks`, got: JSON.stringify(m.mods ?? []) }); } }

    /* Demoralize by any monster trained in it (0.79.1; Player Core, Demoralize): frightened 1 or 2, never less than it had; mental, so the mindless feel nothing */
    if (s.mode === "check" && s.check === "demoralize") { const m = msgs.find(x => x.type === "skill-check");
      if (!m) { if (!S.stall) f("G-3", "fault", "a Demoralize with no check", { got: `${S.state}: ${S.note ?? ""}` }); }
      else { const immune = (T0?.iwr?.immunities ?? []).some(i => ["mental", "emotion", "fear-effects", "auditory"].includes(i.type ?? i)), was = val(T0, "frightened") ?? 0, now = val(T1, "frightened") ?? 0, gives = immune ? 0 : { success: 1, criticalSuccess: 2 }[m.outcome] ?? 0;
        if (now !== Math.max(was, gives)) f("C-4", "fault", `a Demoralize (${m.outcome}) leaves the wrong frightened`, { want: Math.max(was, gives), got: now });
        if ((m.mods ?? []).some(x => /map|multiple/.test(x[0] ?? ""))) f("G-13", "fault", "a Demoralize carries the multiple attack penalty", { got: JSON.stringify(m.mods) }); } }

    /* Feint by any monster trained in it (0.81.0; Player Core, Feint): no attack; what it wins is an effect the Conditions Manager keeps on whoever gains by it */
    if (s.mode === "check" && s.check === "feint") { const m = msgs.find(x => x.type === "skill-check");
      if (!m) { if (!S.stall) f("G-3", "fault", "a Feint with no check", { got: `${S.state}: ${S.note ?? ""}` }); }
      else { const immune = (T0?.iwr?.immunities ?? []).some(i => (i.type ?? i) === "mental"), fresh = (a, z) => feints(z).filter(e => !feints(a).some(x => x.id === e.id)).length, mine = fresh(M0, M1), theirs = fresh(T0, T1), won = !immune && ["success", "criticalSuccess"].includes(m.outcome), lost = m.outcome === "criticalFailure";
        if (won !== mine > 0) f("C-4", "fault", won ? "a Feint that won leaves no off-guard" : `a Feint (${m.outcome}) that puts its off-guard on`, { want: won ? 1 : 0, got: mine });
        if (lost !== theirs > 0 && !(lost && immune)) f("C-4", "fault", lost ? "a critically failed Feint gives its target nothing" : `a Feint (${m.outcome}) that opens the monster to its target`, { want: lost ? 1 : 0, got: theirs });
        if ((m.mods ?? []).some(x => /map|multiple/.test(x[0] ?? ""))) f("G-13", "fault", "a Feint carries the multiple attack penalty", { got: JSON.stringify(m.mods) }); } }

    /* one check against a few (0.79.1: Goblin Song): the roll held against each one's own DC, and the effect of its result on each */
    if (s.mode === "contest") { const R = S.claim?.rolled, m = msgs.find(x => x.type === "skill-check" || x.type === "check"), die = m?.rolls?.[0]?.dice?.[0]?.results?.[0] ?? null;
      if (!R) { if (!S.stall) f("G-3", "fault", "one check against a few, and no roll", { got: `${S.state}: ${S.note ?? ""}` }); }
      else for (const x of R.results ?? []) { const id = rec.labels?.[x.label], a = A[id], z = Z[id]; if (x.why || !a || !z || R.total == null) continue; const save = a.saves?.[s.against], dc = Number.isFinite(save) ? save + 10 : null;
        if (dc != null && die != null) { let d = R.total >= dc + 10 ? 3 : R.total >= dc ? 2 : R.total <= dc - 10 ? 0 : 1; d = Math.max(0, Math.min(3, d + (die === 20 ? 1 : die === 1 ? -1 : 0))); if (d !== x.degree) f("C-1", "fault", "one check against a few: the wrong degree", { want: `${d} (${R.total} against DC ${dc}, die ${die})`, got: x.degree }); }
        const all = Object.values(s.effects ?? {}).map(e => e.name), on = t => (t.effects ?? []).filter(e => !e.expired && all.includes(e.name)).map(e => e.name), full = s.effects?.[3]?.name, want = on(a).includes(full) ? full : s.effects?.[x.degree]?.name ?? null;
        if (want ? !on(z).includes(want) : on(z).some(n => !on(a).includes(n))) f("C-4", "fault", "one check against a few: the wrong effect on one of them", { want: `${by(id)}: ${want ?? "nothing new"}`, got: on(z).join() || "nothing" }); } }

    /* doubled: one condition put on twice, one effect twice */
    const made = {}; for (const e of S.events) if (e.k === "item+" && !["persistent-damage", "off-guard", "immobilized"].includes(e.slug)) (made[`${e.token}|${e.slug}`] ??= []).push(e.id);
    for (const [k, ids] of Object.entries(made)) { const [tok, slug] = k.split("|"), left = ids.filter(id => Z[tok]?.conds.some(x => x.id === id) || Z[tok]?.effects.some(x => x.id === id)); if (left.length > 1) f("G-14", "fault", `${slug} is on it twice`, { got: `${by(tok)}: ${left.length}` }); }

    /* hiding */
    if (s.do === "hide" || s.do === "sneak") hiding(rec, S, s, msgs, f);
    if (S.i > 0 && ["hide", "sneak"].includes(rec.steps[S.i - 1]?.step.do) && !["hide", "sneak", "step"].includes(s.do) && !(s.power && s.do !== "strike" && rec.steps.some(x => x.i > S.i && x.step.power?.of === s.power.of && x.step.do === "strike"))) for (const id of rec.party) { const now = Z[id]?.sees?.[rec.me]; if (["hidden", "undetected", "unnoticed"].includes(now)) f("S-2", "fault", `still ${now} after it ${s.do === "strike" ? "Struck" : "acted"}`, { want: "observed", got: `${by(id)}: ${now}` }); }

    if (s.do === "stand" && has(M1, "prone")) f("C-9", "fault", "it stood up and is still prone");
    if (["stride", "step"].includes(s.do) && s.to && !cut && M1.sq.join() !== s.to.join()) f("K-2", "fault", "it isn't where the step ends", { want: s.to.join(), got: M1.sq.join() });

    /* the players' side: who was asked, once, and what pressing or passing did */
    if ("expect" in c && S.i === 0) { const win = (S.asked ?? []).filter(x => x.kind === "window" && x.buttons?.some(b => /pass/i.test(b))), about = win.filter(x => c.expect && `${x.text} ${x.buttons.join(" ")}`.includes(c.expect));
      if (c.expect === null) { if (win.length) f("P-1", "fault", "a reaction asked with nothing that triggers it", { want: "no question", got: win[0].text.slice(0, 90) }); }
      else if (!about.length && c.expect === "Shield Block" && dmg.length && !partsOf(dmg[0]).some(i => ["bludgeoning", "piercing", "slashing"].includes(i.type))) { /* only physical damage is blocked */ }
      else if (!about.length) f("P-1", "fault", `${c.expect} is never asked`, { want: `its owner's page asks for ${c.expect}`, got: win.map(x => x.buttons.join("/")).join("; ") || "no window" });
      else { if (about.length > 1) f("P-1", "fault", `${c.expect} is asked ${about.length} times for one trigger`);
        const used = about.some(x => x.pressed && !/pass/i.test(x.pressed)), own = msgs.filter(m => m.type === "attack-roll" && m.token !== rec.me);
        if (used && c.expect === "Reactive Strike" && !own.length) f("P-2", "unsure", "the reaction was used and no Strike was made");
        if (!used && own.length) f("P-2", "fault", "a passed reaction was made all the same", { got: own.map(m => by(m.token)).join() });
        if (dmg.length && T0 && T1 && (msgs.find(m => m.type === "attack-roll" && m.token === rec.me)?.outcome ?? "").toLowerCase().includes("success")) { const parts = partsOf(dmg[0]), whole = iwr => afterIWR(parts, iwr, []) ?? NaN, full = whole(T0.iwr),
            /* resistance to all damage counts against each type on its own (Player Core pg. 408) */
            less = !used ? 0 : c.expect === "Shield Block" ? T0.shield?.hardness ?? NaN : c.expect === "Retributive Strike" ? full - whole({ ...T0.iwr, resistances: [...(T0.iwr?.resistances ?? []), { type: "all-damage", value: 2 + 1 }] }) : NaN, lost = pool(T0) - pool(T1), left = Math.max(0, full - less), want = Math.min(pool(T0), left);   /* what is left goes to both, however little the hero had */ look("P-2", Number.isFinite(want) ? null : `what ${c.expect} takes off isn't known here`);
          if (Number.isFinite(want) && lost !== want) f("P-2", "fault", used ? `${c.expect} was used and the damage isn't lower by what it says` : "a reaction was passed and the damage isn't the whole of it", { want: `${want} (${full} less ${less})`, got: lost });
          if (used && c.expect === "Shield Block" && T0.shield && T1.shield && T0.shield.hp - T1.shield.hp !== Math.min(T0.shield.hp, left)) f("P-2", "fault", "the shield didn't take what was left", { want: Math.min(T0.shield.hp, left), got: T0.shield.hp - T1.shield.hp }); } } }
    if (c.playerSave && S.i === 0) { const rolled = msgs.filter(m => m.type === "saving-throw"), win = (S.asked ?? []).filter(x => x.kind === "window" && !x.buttons?.some(b => /pass/i.test(b)));
      if (!win.length) f("P-4", "fault", "the player's page never showed its save"); if (rolled.length > 1) f("P-4", "fault", "one save rolled more than once", { got: rolled.length }); if (rolled.length === 1 && rolled[0].author && rolled[0].author !== "Test Player") f("P-4", "fault", "someone else rolled the player's save", { got: rolled[0].author }); }

    for (const x of S.asked ?? []) if (x.kind === "out of reach") look("a hero's reaction, offered with nobody in reach", "the window says \"if it's in your reach\"");
    /* C-13: one hurt while dying: one more, two by a critical hit or its own critical failure (Player Core, Taking Damage while Dying). Judged where one blow alone was at it */
    for (const id of rec.party ?? []) { const a = A[id], z = Z[id], d0 = a && val(a, "dying"); if (!d0 || a.dead || !z || z.hp > 0) continue; const blows = msgs.filter(m => (m.type === "damage-taken" || m.damageTaken) && !m.applied?.healing && m.token === id); if (!blows.length) continue; const own = saves.find(x => x.token === id), by0 = own ? own.outcome === "criticalFailure" : id === t && attack ? fell === "criticalSuccess" : null; look("C-13, hurt while dying", blows.length > 1 ? "more than one blow" : by0 == null ? "its degree isn't known" : null); if (blows.length > 1 || by0 == null) continue;
      const max = 4 - (val(z, "doomed") ?? 0), want = Math.min(max, d0 + (by0 ? 2 : 1)), got = val(z, "dying") ?? 0; if (want >= max ? !z.dead && got < max : got !== want) f("C-13", "unsure", "damage while dying didn't raise dying as it should", { want: want >= max ? "dead" : `dying ${want}`, got: `${by(id)}: dying ${got}` }); }
    /* C-13: a hero this step brought to 0 (Player Core, Getting Knocked Out) */
    for (const id of rec.party ?? []) if (A[id] && Z[id] && A[id].hp > 0 && Z[id].hp <= 0) { const own = saves.find(x => x.token === id), blow = id === t ? attack : null, m = own && blow ? null : own ?? blow, by0 = !m ? null : m === attack ? fell : m?.outcome;
      for (const x of fallen(A[id], Z[id], by0 == null ? null : m === attack ? by0 === "criticalSuccess" : by0 === "criticalFailure", (rec.items?.[attack?.item] ?? text)?.traits ?? [])) f("C-13", x.sev ?? "fault", x.sig, { want: x.want, got: `${by(id)}: ${x.got}` }); }

    /* what was left to the GM; and a step that shows nothing at all */
    const gm = S.claim?.gm === true || S.claim?.left || (S.note && /apply|from its card|by hand|yours to|select only|play the rest/i.test(S.note));
    if (S.state === "manual" || S.state === "stopped") f("G-3", "handed", `the turn went back to the GM: ${kind(S.note)}`, { got: S.note });
    else if (gm) f("G-3", "handed", kind(S.note), { got: S.note });
    const moved = ["stride", "step", "sneak", "crawl", "fly"].includes(s.do), none = !S.events.length && !["none", "delay"].includes(s.do) && S.state !== "fled";   /* already at the map's edge: it waits there to be let go */ if (none && !S.stall && !cut && !(moved && M0.sq.join() !== M1.sq.join())) f("G-3", "fault", "the step is done and nothing happened", { got: S.note });
  }

  /* G-10: uses */
  const last = rec.steps.at(-1); if (rec.steps.length === 1 && last && ["spell", "ability"].includes(last.step.do)) uses(rec, last, add);

  /* ---- the end of its turn ---- */
  const E = rec.turnEnd, a = E?.before?.tokens?.[rec.me], z = E?.after?.tokens?.[rec.me];
  if (a && z && E.after.turn !== rec.me) { const f0 = val(a, "frightened"); if (f0) { const w = frightenedAfter(f0), g = val(z, "frightened") ?? 0; if (g !== w) add("C-2", "fault", "frightened at the end of its turn", { want: w, got: g }); }
    for (const k of a.conds) if (["sickened", "stupefied", "clumsy", "enfeebled", "grabbed", "restrained", "prone"].includes(k.slug) && !has(z, k.slug) && c.pre?.me?.some(x => (Array.isArray(x) ? x[0] : x) === k.slug)) add("C-18", "fault", `${k.slug} went away by itself at the end of its turn`, { want: "still on" }); }
  else if (a && rec.end === "done" && E.after.turn === rec.me) add("G-5", "fault", "the turn didn't end");
  noise(rec, add); return out;

  function damage(m, factor, a, z, f, S, traits) {
    const inst = partsOf(m), whole = m.rolls[0]?.total; if (whole == null) return;
    const parts = inst.length ? inst.map(i => ({ type: i.type, total: Math.floor(i.total * factor) })) : [{ type: "untyped", total: Math.floor(whole * factor) }], want0 = afterIWR(parts, a.iwr, traits), one = Math.floor(inst.reduce((n, i) => n + i.total, 0) * factor);
    /* the first stage of a venom lands in the middle of the Strike that carries it, on a card of its own */
    const told = S.events.filter(e => e.k === "msg").map(e => rec.msgs[e.id]).filter(x => (x?.damageTaken || x?.type === "damage-taken") && x.text.includes(a.name) && !/\bstarts taking\b/.test(x.text)), venoms = told.filter(x => /stage \d+: /.test(x.text)), venom = venoms.reduce((n, x) => n + (takenBy(x.text) ?? 0), 0);
    const hits = S.events.filter(e => e.k === "msg").map(e => rec.msgs[e.id]).filter(x => x?.type === "attack-roll" && x.target === a.id && ["success", "criticalSuccess"].includes(x.outcome)).length;
    if (venoms.length > Math.max(1, hits)) f("G-2", "fault", "a venom's first stage landed twice in one step", { want: 1, got: `${venoms.length} on ${a.name}` });
    const lost = pool(a) - pool(z); if (want0 == null) return f("G-2", "unsure", "a resistance this can't read", { got: lost });
    /* Glimpse of Redemption (Player Core 2, champion): the foe repents, and its ally takes nothing; or it refuses, the damage is lowered and the foe is Enfeebled 2 (or, by
       Weight of Guilt, Stupefied 2) */
    const choice = S.claim?.choices?.[a.id]?.choice; if (choice) { look("P-2, repent or refuse"); if ((S.claim.choices[a.id].by ?? S.claim.choices[a.id].who) === "time") look("P-2, nobody answered"); const me = S.after?.tokens?.[rec.me];
      if (choice === "repent") { if (lost > 0) f("P-2", "fault", "it repented and the blow still hurt", { want: 0, got: `${lost} lost by ${a.name}` }); return; }
      if (me && !["enfeebled", "stupefied"].some(k => (val(me, k) ?? 0) >= 2)) f("P-2", "unsure", "it refused and isn't weakened", { want: "enfeebled 2 or stupefied 2", got: me.conds.map(c => `${c.slug} ${c.value ?? ""}`).join() || "nothing" }); }
    const spared = S.events.filter(e => e.k === "msg").map(e => rec.msgs[e.id]?.text ?? "").filter(x => /the hit was \d+| is unharmed: the creature repented/.test(x)), forOther = spared.length > 0 && !spared.some(x => [" takes", " is unharmed", " is unscathed", "'s shield", " 's shield", "’s shield"].some(w => x.includes(a.name + w)));   /* one ally at a time is protected, and the card names that one */
    const want = Math.min(pool(a), want0 + venom), slack = inst.length > 1 && factor === .5 ? 1 : 0, lowered = S.asked?.some(x => x.pressed && x.buttons?.some(b => /pass/i.test(b)) && !/pass/i.test(x.pressed) && LOWERS.test(`${x.text ?? ""} ${x.pressed}`)) && !forOther;
    /* a reaction that lowers damage was used: what PF2e's own card says was taken is then exactly what must be gone (a planted 3 once hid inside a champion's resistance) */
    if (lowered && lost <= want) { const said = told.map(x => takenBy(x.text)), sum = Math.min(pool(a), said.reduce((n, x) => n + x, 0));
      if (!said.length || said.includes(null)) { if (lost !== want && !("expect" in rec.case)) f("G-2", "unsure", "a reaction lowered the damage and no card says by how much", { want: `at most ${want}`, got: `${lost} lost by ${a.name}` }); }
      else if (lost !== sum) f("G-2", "fault", "the damage isn't what was rolled, less the reaction", { want: `${sum} by its card`, got: `${lost} lost by ${a.name}` });
      else if (lost > 0 && lost === want0 + venom && !("expect" in rec.case)) f("G-2", "unsure", "a reaction that lowers damage was used and nothing came off", { want: `less than ${want}`, got: lost });
      return; }
    /* Interposing Earth (Rage of Elements pg. 95): a caster who is hit all the same takes 2 less (8 at 4th rank), and the barrier is gone. Held to that number, not only to its card */
    if (S.asked?.some(x => /^Interposing Earth/i.test(x.pressed ?? "") && (x.text ?? "").includes(a.name))) { if (![2, 8].some(n => lost === Math.min(pool(a), Math.max(0, want0 - n) + venom)) && !keptUp(a, z, want)) f("G-2", "fault", "the damage isn't what was rolled, less the barrier of earth", { want: `2 less than ${want} (8 at 4th rank)`, got: `${lost} lost by ${a.name}` }); return; }
    if (Math.abs(lost - want) > slack && !keptUp(a, z, want)) f("G-2", "fault", `the damage isn't what was rolled${factor === 1 ? "" : ` (times ${factor})`}`, { want: `${want} of ${one}`, got: `${lost} lost by ${a.name}` });
  }
  function conditions(read, outcome, a, z, f, S, traits = []) {
    look("C-1", Object.keys(read.degrees).length ? null : "its text gives nothing by degree"); if (!Object.keys(read.degrees).length) return; let block = read.degrees[outcome] ?? { conditions: [], none: true }; if (block.asBefore) { const base = { criticalFailure: "failure", criticalSuccess: "success" }[outcome]; block = { ...block, conditions: [...block.conditions, ...(read.degrees[base]?.conditions ?? []).filter(k => !block.conditions.some(x => x.slug === k.slug))] }; }
    for (const k of block.conditions) { if (["off-guard", "observed", "hidden", "concealed"].includes(k.slug)) continue; if (a.iwr.immunities.some(i => i.type === k.slug || (traits ?? []).includes(i.type) || i.type === "fear-effects" && traits?.includes("fear"))) continue;   /* a mindless skeleton takes nothing from a mental power */
      const on = z.conds.find(x => x.slug === k.slug); if (k.slug === "persistent-damage") { if (!on && !z.dead && z.hp > 0 && pool(z) < pool(a) && !leftToGM(S, rec.msgs, z.id, k.slug, outcome)) f("C-1", "unsure", `${outcome}: persistent damage isn't put on`, { got: z.name }); continue; }
      if (!on && leftToGM(S, rec.msgs, z.id, k.slug, outcome)) continue; if (!on) f("C-1", k.sure ? "fault" : "unsure", `${outcome}: ${k.slug} isn't put on`, { want: `${k.slug}${k.value ? ` ${k.value}` : ""}`, got: `${z.name}: ${z.conds.map(x => `${x.slug} ${x.value ?? ""}`).join(", ") || "nothing"}` }); else { const was = a.conds.find(x => x.slug === k.slug)?.value ?? 0, w = Math.max(was, k.value ?? 0);   /* two of one condition: the higher counts (Player Core pg. 426) */ if (k.value && (on.value ?? 0) !== w) f("C-1", was ? "unsure" : "fault", `${outcome}: ${k.slug} at the wrong value`, { want: was ? `${w} (it had ${was})` : w, got: on.value }); } }
    const mine = new Set(block.conditions.map(k => k.slug)); for (const [d, b] of Object.entries(read.degrees)) if (d !== outcome) for (const k of b.conditions) if (!mine.has(k.slug) && !new RegExp(`\\b${k.slug.replace(/-/g, "[ -]")}\\b`, "i").test(block.text ?? "") && z.conds.some(x => x.slug === k.slug) && !a.conds.some(x => x.slug === k.slug) && !S.events.some(e => e.k === "item+" && e.slug === k.slug && e.token !== z.id)) f("C-1", "fault", `${outcome}, and ${k.slug} is on it`, { want: "only what that degree gives", got: k.slug });
  }
}
/** A damage roll against the stat block's own number: { want, got }, or null when it is right or can't be told (counted, with the reason). */
function asRolled(m, S, rec) {
  const s = S.step, it = rec.items?.[m.item] ?? null, seen = why => (look("G-2b", why), null), formula = m.rolls[0].formula;
  if (s.do === "strike" || it?.type === "melee") { const base = it?.damage ?? rec.packet?.you?.strikes?.find(x => it ? x.name === it.name : x.id === s.item)?.damage; if (!base) return seen("its Strike's damage isn't known here");
    const w = wrongRoll(formula, base, m.text, (it?.traits ?? []).map(t => /^fatal-d(\d+)$/.exec(t)?.[1]).find(Boolean) ?? null); if (w == null) return seen("a formula this can't read"); look("G-2b"); return w ? { want: base, got: `${formula}: ${w}` } : null; }
  const own = textOf(rec, s); if (!own) return seen("no text to hold it against");
  if (s.do === "spell") { if (!own.spellDamage) return seen("a spell whose damage by rank isn't known here"); const w = wrongSpell(formula, own.spellDamage, s.rank ?? own.spellDamage.rank); if (w == null) return seen("a formula this can't read"); look("G-2b"); return w ? { want: own.spellDamage.base.join(" + "), got: w } : null; }
  const w = wrongPower(formula, own.html); if (w == null) return seen("its text gives no plain amount"); look("G-2b"); return w ? { want: "what its text says", got: w } : null;
}
/** The Conditions Manager's own row for this creature and this degree says the GM puts the condition on: counted as handed over (ledger.mjs), not as missing. */
const DEGREES = ["criticalFailure", "failure", "success", "criticalSuccess"];
const leftToGM = (S, msgs, token, slug, outcome) => S.events.filter(e => e.k === "msg").flatMap(e => msgs[e.id]?.cmLeft ?? []).some(x => x.token === token && (x.degree == null || DEGREES[x.degree] === outcome) && x.text.split(/[.;]/).some(t => new RegExp(`\\b${slug}\\b`, "i").test(t) && !/no longer|already|recovers?|ends?\b/i.test(t)));
export function textOf(rec, s) { if (!["ability", "spell"].includes(s.do)) return null; const want = slugOf(s.itemName ?? s.item); return Object.values(rec.items ?? {}).find(i => i.type !== "melee" && (i.slug === s.item || slugOf(i.name) === want || i.slug === want)) ?? null; }
/* a note's kind: its words without names and numbers, so the same hand-over groups together */
/** Words no table should ever read on a card or a line for the GM: a value that wasn't there, a key nobody translated, a marker left standing, a name said twice
    ("refuses to fall (undefined)", "Scarecrow's Scarecrow's Leer"). One finding for each kind of sentence. */
const ODD = [["a value that wasn't there", /\b(?:undefined|NaN)\b|\[object \w+\]/], ["an untranslated key", /\bPF2E\.[A-Z]\w+/], ["a marker left standing", /(?<!\])\{\w+(?:\|\w+)?\}/], ["a name said twice", /\b(\w[\w -]*['’]s) \1(?!\w)/]];
export function oddWords(msgs, owed = {}) {
  const seen = new Set(), out = []; look("G-16"); for (const [text, by, card] of [...Object.entries(msgs ?? {}).map(([id, m]) => [m?.text, m?.token ?? null, id]), ...Object.values(owed ?? {}).map(o => [o?.w, o?.by ?? null])]) for (const [what, r] of ODD) {
    const m = r.exec(String(text ?? "")), k = m && `${what}|${String(text).slice(Math.max(0, m.index - 30), m.index + m[0].length).replace(/\d+/g, "#").replace(/(?<!\w)[A-Z]\w*(?:['’]s)?/g, "").trim()}`; if (m && !seen.has(k) && seen.add(k)) out.push({ check: "G-16", sev: "fault", sig: `${what} in what the table reads`, step: null, item: null, token: by, card: card ?? null, want: "plain words", got: String(text).slice(Math.max(0, m.index - 60), m.index + m[0].length + 40).trim() }); }
  return out;
}
export const kind = n => String(n ?? "no note").replace(/a test\.?/g, "").replace(/\d+/g, "#").replace(/\s+/g, " ").trim().slice(0, 90);
/** A hero just brought to 0 hit points: dying 1, or 2 when the blow was a critical hit or its own critical failure, plus its wounded value, and unconscious; by a
    nonlethal blow unconscious only (Player Core, Getting Knocked Out). crit: null when what brought it down isn't one roll. */
export function fallen(a, z, crit, traits = []) {
  const max = 4 - (val(z, "doomed") ?? 0), wounded = val(a, "wounded") ?? 0, got = val(z, "dying") ?? 0, says = z.conds.map(c => `${c.slug} ${c.value ?? ""}`.trim()).join(", ") || "nothing", out = [];
  const least = 1 + wounded, want = (crit == null ? [least, least + 1] : [least + (crit ? 1 : 0)]).map(n => Math.min(n, max));
  if (has(a, "dying") || z.dead && got < max || (z.dead || got >= max) && want.includes(max)) return look("C-13", "it is dead, or was dying already"), out;
  if (traits.includes("nonlethal")) { look("C-13"); if (got) out.push({ sig: "a nonlethal blow left a hero dying", want: "unconscious, not dying", got: says }); if (!has(z, "unconscious")) out.push({ sig: "a hero at 0 hit points isn't unconscious", want: "unconscious", got: says }); return out; }
  look("C-13");
  if (!want.includes(got)) out.push({ sig: got ? "a hero at 0 hit points has the wrong dying value" : "a hero at 0 hit points isn't dying", want: `dying ${want.join(" or ")}`, got: says });
  if (!has(z, "unconscious")) out.push({ sig: "a hero at 0 hit points isn't unconscious", want: "unconscious", got: says }); return out;
}
function uses(rec, S, add) {
  const it = Object.entries(rec.items ?? {}).find(([, i]) => i === textOf(rec, S.step)), a = S.before.tokens[rec.me]?.uses ?? {}, z = S.after.tokens[rec.me]?.uses ?? {}, less = Object.keys(a).filter(k => a[k] != null && z[k] != null && z[k] < a[k]), more = less.filter(k => a[k] - z[k] > 1);
  if (more.length) add("G-10", "fault", "more than one use was spent", { want: 1, got: more.map(k => `${k}: ${a[k]} to ${z[k]}`).join() });
  if (S.step.do === "spell" && !less.length && !(it?.[1].traits ?? []).includes("cantrip") && !S.stall && S.state !== "stopped" && !S.after.tokens[rec.me]?.dead) { /* one that a reaction drops as it casts pays nothing that matters */ const y = rec.packet?.you?.spells?.find(x => x.id === S.step.item); if (y && !Object.values(y.ranks ?? {}).includes("at will")) add("G-10", "fault", "the spell was cast and nothing was spent", { got: JSON.stringify(y.ranks) }); }
}
function hiding(rec, S, s, msgs, f) {
  const Z = S.after.tokens, roll = msgs.find(m => m.rolls.length && (/hide|sneak|stealth/i.test(m.text) || m.type === "skill-check"));
  if (!roll) { if (!S.stall && S.state !== "manual") f("G-3", "fault", `a ${s.do === "hide" ? "Hide" : "Sneak"} with no roll`, { got: `${S.state}: ${S.note ?? ""}` }); return; }
  if (!roll.whisper) f("S-6", "fault", "the secret roll is open to the players", { got: roll.text.slice(0, 80) });
  /* standard cover: +2 to a Stealth check to Hide or Sneak (Player Core pg. 424); Visioner adds it for each observer, so it isn't in the card's total */
  const cover = rec.case.board === "cover" && !(roll.mods ?? []).some(x => /cover/.test(x[0] ?? "")) ? 2 : 0, total = roll.rolls[0].total + cover, die = dieOf(roll)[0], from = S.before.tokens[rec.me].sq, went = Math.max(Math.abs(from[0] - S.after.tokens[rec.me].sq[0]), Math.abs(from[1] - S.after.tokens[rec.me].sq[1])), open = rec.case.steps[S.i]?.to === "$OPEN" && went >= 2;
  for (const id of rec.party) { if (!Z[id] || !S.before.tokens[id]) continue; /* four real heroes and five seats */ const t = Z[id], d = degreeOf({ total, die, dc: t.perception }), now = t.sees?.[rec.me], was = S.before.tokens[id].sees?.[rec.me], ok = ["success", "criticalSuccess"].includes(d);
    if (s.do === "hide") { if (ok && !["hidden", "undetected"].includes(now)) f("S-1", "fault", "the Hide succeeded and a foe behind the wall still sees it", { want: "hidden", got: `${t.name}: ${now} (${total} against ${t.perception})` }); if (!ok && ["hidden", "undetected"].includes(now) && !["hidden", "undetected"].includes(was)) f("S-1", "fault", "the Hide failed and it is hidden", { want: "observed", got: `${t.name}: ${now} (${total} against ${t.perception})` }); }
    else if (["hidden", "undetected"].includes(was)) { const want = open ? ["observed"] : d === "criticalFailure" ? ["observed"] : ok ? ["undetected"] : ["hidden"]; if (!want.includes(now)) f("S-3", "fault", open ? "it Sneaked into the open and is not seen" : `Sneak ${d}: the wrong state`, { want: want.join(), got: `${t.name}: ${now} (${total} against ${t.perception})` }); } }
  if (s.do === "sneak") { const a = S.before.tokens[rec.me].sq, z = Z[rec.me].sq, ft = 5 * Math.max(Math.abs(a[0] - z[0]), Math.abs(a[1] - z[1])), sp = rec.packet?.you?.speed ?? 25; if (ft > Math.floor(sp / 2)) f("S-5", "fault", "it Sneaked farther than half its Speed", { want: Math.floor(sp / 2), got: ft }); }
}
/* errors on a page, windows left open */
/** What PF2e's own card says somebody lost (its words in lang/en.json, Actor.ApplyDamage), or null when it can't be read. */
export function takenBy(text) { const through = /additional (\d+) making it through/.exec(text)?.[1]; if (through) return Number(through); if (/takes no damage|is unscathed/.test(text)) return 0; const n = /takes (\d+) damage/.exec(text.replace(/Their shield also takes \d+ damage/g, ""))?.[1]; return n == null ? null : Number(n); }
/* reactions that take something off the damage; any other (a Strike of one's own) leaves it whole */
const LOWERS = /Shield Block|Retributive Strike|Glimpse of Redemption|Liberating Step|Selfish Shield|Flash of Grandeur|Iron Command|Destructive Vengeance/i;
/** The damage types of a roll. A penalty never takes a hit below 1: PF2e keeps the 1 in the total and 0 in the type. */
function partsOf(m) { const l = (m.rolls[0]?.instances ?? []).filter(i => !i.persistent).map(i => ({ type: i.type, total: i.total })); if (l.length === 1 && l[0].total === 0 && m.rolls[0].total === 1) l[0].total = 1; return l; }
function noise(rec, add) {   /* PF2e 8.7.2 says "Failed to parse damage formula" whenever it doubles a roll (seen with its own `alter(2, 0)`): not a fault */
  for (const [page, list] of Object.entries(rec.errors ?? {})) for (const e of list.filter(e => !/^Failed to parse damage formula "(?:\{\})?"|reading 'filter'\)[^]*pf2e-toolbelt|Visioner \| Error checking AVS overrides/.test(e.text)).filter(e => { const id = /^Item "(\w{16})" does not exist!/.exec(e.text)?.[1]; return !(id && globalThis.__bench?.gone?.has(id)); }).slice(0, 5)) add("G-15", "fault", `an error on the ${page} page: ${e.text.replace(/[A-Za-z0-9]{16}/g, "<id>").replace(/\d+/g, "#").slice(0, 90)}`, { got: e.text });
  for (const [page, list] of Object.entries(rec.windows ?? {})) for (const w of list ?? []) if (!/calendar|resourceTracker|Monster Turns|Encounter Runner|Encounter Builder|History|Hero Point Handler/i.test(w)) add("G-15", "fault", `a window left open on the ${page} page: ${w.slice(0, 50)}`, {});
}
/** Only the errors and windows a record holds, as findings (a script's own, judge.mjs). */
export function noiseOf(rec) { const out = []; noise(rec, (check, sev, sig, f = {}) => out.push({ check, sev, sig, creature: rec.creature, item: null, want: null, got: null, step: null, ...f })); return out; }
