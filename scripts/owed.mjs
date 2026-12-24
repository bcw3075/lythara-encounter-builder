/* What a monster's action leaves for the GM (0.72.0, ER-C1): each thing she still has to do in Foundry is a small record beside the fight's requests, kept
   until it is seen to happen or she closes it. Pure: no Foundry globals. This file owns the record's shape, when it counts as done, its words and its
   counts; fight.mjs writes the records and feeds the hooks, ui/owed.mjs selects and targets. Design and reasons: docs/features/hand-overs.md.

   turns.owed.<key> = { r: request, i: step, k: kind, s: pattern, it: the power's name, t: [receivers' token ids], nm: [their names], bn: the acting
     creature's name, by: its token, m: the card's message id, n: an amount, a degree or a distance, sh: { token: share }, on: [what would show it done],
     p: where the receiver stood, w: words, h: 1 when it holds Auto, at,
     c: { token: how it was settled there }, e: the same for a record that names nobody, ea: when, eb: who pressed, bad: { t, nm, m, u, o: { card: { t, nm } } } }
   hw: { token: how to apply it there } on a damage line.
   How a line was settled: "s" seen by the module (a chat card's id says so too), "d" ticked by the GM, "k" skipped, "x" no longer needed, "f" the same because
   it fell (owed again if it stands). bad.u: how she answered the warning ("d", "k", "right"). A null is
   nothing: a record is opened again by writing null over what closed it. */
import { CHECK_OUTCOMES, OUTCOMES, listWords } from "./turn.mjs";

/** Every pattern a site may use, with its kind: "hp", "cond" and "move" can be seen done; "card" and "judge" only by her press. */
export const PATTERNS = { card: "card", place: "card", area: "card", hid: "card", norows: "card", result: "card", hit: "card", beyond: "judge", rider: "judge", dmg: "hp", heal: "hp", push: "move", pull: "move", down: "judge", choice: "cond", effect: "cond", shield: "cond", sheet: "judge", rule: "judge" };
const NAME = 40, WORDS = 500;
const short = (x, n) => { x = String(x ?? "").replace(/\s+/g, " ").trim(); return x.length > n ? `${x.slice(0, n - 1).trimEnd()}…` : x; };
/** A few letters that stand for a sentence, so the same sentence of the same step is the same record. */
const print = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
/** One record's key: the same step of the same request makes the same key after a reload, so nothing is owed twice. No dots: Foundry splits a key there. */
export const owedKey = (r, i, spec) => [r, i, spec.s, spec.d ?? (spec.s === "rule" ? print(spec.w) : null)].filter(x => x != null).join("_").replace(/[^\w-]/g, "-");
/** A record from what a site knows. spec: { s, it, to: [{ id, name }], by: { id, name }, m, n, sh, on, p, w, h, d }. */
export function owedRec(r, i, spec, at) {
  if (!PATTERNS[spec.s]) throw new Error(`No such pattern: ${spec.s}`);
  const to = (Array.isArray(spec.to) ? spec.to : [spec.to]).filter(Boolean), out = { r, i, k: PATTERNS[spec.s], s: spec.s, it: short(spec.it, NAME), t: to.map(x => x.id), nm: to.map(x => short(x.name, NAME)), at };
  if (spec.by) { out.by = spec.by.id; out.bn = short(spec.by.name, NAME); }
  for (const k of ["m", "n", "sh", "on", "p", "dg", "rd", "tu"]) if (spec[k] != null) out[k] = spec[k];
  if (spec.w) out.w = short(spec.w, WORDS); if (spec.h) out.h = 1; if (spec.splash) out.sp = 1; if (spec.how) out.hw = Object.fromEntries(out.t.map(t => [t, short(spec.how, WORDS)]));
  return out;
}
/** The change that makes these records, by path under `turns`; a record already there, open or closed, is left alone. */
export function oweChange(owed, r, i, specs, at) {
  const out = {}; for (const spec of [specs].flat()) if (spec) { const key = owedKey(r, i, spec); if (owed?.[key]) continue; let path = `owed.${key}`; for (let n = 2; out[path]; n++) path = `owed.${key}_${n}`; out[path] = owedRec(r, i, spec, at); }   /* two of a kind in one write are two lines */
  return out;
}

/* ---------- open, closed, left behind ---------- */
/* "d" ticked, "k" skipped, "x" no longer needed, "f" the same because it fell; "s" or a card's id: seen */
const MARKS = new Set(["d", "k", "x", "f"]), sort = v => v === "f" ? "x" : MARKS.has(v) ? v : "s";
/** The receivers a record is still open for. */
export const openFor = rec => (rec?.t ?? []).filter(t => rec.c?.[t] == null);
/** How a record ended, or null while it is open: the weakest of its receivers' ends, so a line is never called seen when part of it was only ticked. */
export function endOf(rec) {
  if (!rec) return null; if (!rec.t?.length) return rec.e ? sort(rec.e) : null;
  if (openFor(rec).length) return null; const all = rec.t.map(t => sort(rec.c[t]));
  return ["k", "d", "s"].find(x => all.includes(x)) ?? "x";
}
/** The wrong creatures it landed on whose damage is not taken back, in order: [{ t, nm, m }]. `bad` holds the first, `bad.o` every other by its card:
    one press of PF2e's own button hits everything that is selected. Taken back, the first only loses its card, so two undos in one instant both count. */
export const wrongOn = rec => !rec?.bad ? [] : [...(rec.bad.m ? [{ t: rec.bad.t, nm: rec.bad.nm, m: rec.bad.m }] : []), ...Object.entries(rec.bad.o ?? {}).filter(([, x]) => x).map(([m, x]) => ({ ...x, m }))];
/** Their names, each once. */
export const wrongNames = rec => listWords([...new Map(wrongOn(rec).map(x => [x.t, x.nm || "another creature"])).values()]) || "another creature";
/** The change for one more card on a wrong creature. first: no other mistake stands on this line. */
export const wrongChange = (key, card, tok, first) => first ? { [`owed.${key}.bad`]: { t: tok.id, nm: tok.name, m: card, u: null, o: null } } : { [`owed.${key}.bad.o.${card}`]: { t: tok.id, nm: tok.name } };
/** A damage that landed on the wrong creature and is neither taken back nor answered by her. */
export const wrongNow = rec => wrongOn(rec).length > 0 && !rec.bad.u;
/** Whether it ever did, for the counts: not when she said it was right. */
export const wentWrong = rec => wrongOn(rec).length > 0 && rec.bad.u !== "right";
/** Whether a record still follows her for one round: until the creature that left it begins its next turn, or for a reaction, the one whose turn it was. fight: { round, turn, current, order: [{ id }] }. */
export function owedLive(rec, req, fight = {}) {
  if (!req || !Number.isFinite(req.round) || !fight.round) return false;
  /* one that came later than its step (a rider's save, 0.73.0) has its round from when it came */
  if (Number.isFinite(rec?.rd)) return fight.round <= rec.rd || (fight.round === rec.rd + 1 && (fight.turn ?? 0) < (rec.tu ?? 0));
  const past = fight.round - req.round; if (past <= 0) return true; if (past > 1) return false;
  const at = (fight.order ?? []).findIndex(c => c.id === (req.reaction ? req.turnOf ?? req.combatantId : req.combatantId)), place = at >= 0 ? at : Number.isFinite(req.turn) ? req.turn : 0;
  return (fight.turn ?? 0) < place;
}
/** Every record with its key, its request and how it stands: { key, rec, req, end, live, open }. */
export const owedAll = (turns = {}, fight = {}) => Object.entries(turns.owed ?? {}).filter(([, rec]) => rec?.s).map(([key, rec]) => { const req = turns.requests?.[rec.r] ?? null, end = endOf(rec), live = owedLive(rec, req, fight); return { key, rec, req, end, live, open: !end && live }; });
/** Whether a record belongs to the turn that is up: its own creature's, or a reaction made on it. */
export const ofThisTurn = (req, fight = {}) => !!req && req.round === fight.round && (req.reaction ? req.turnOf : req.combatantId) === fight.current;
/** The change that closes a record for these receivers (all still open when none are named), by path under `turns`. how: "d", "k", "x", "f", "s" or a card's id;
    "right" only takes a warning off. */
export function closeChange(key, rec, how, { tokens = null, at, user = null } = {}) {
  if (!rec) return {}; const hers = how === "d" || how === "k", warned = hers && wrongNow(rec) ? { [`owed.${key}.bad.u`]: how } : {};   /* her Done or Skip answers the warning too, and the History keeps it */
  if (how === "right") return wrongNow(rec) ? { [`owed.${key}.bad.u`]: "right" } : {};   /* that damage was another's, or meant so: only the warning goes */
  const byCard = !MARKS.has(how) && how !== "s"; if (endOf(rec) && !byCard) return warned;
  /* PF2e takes the HP off before it posts the card, so a killing blow first reads as no longer needed: the card says it was done */
  const out = {}, open = (rec.t ?? []).filter(t => rec.c?.[t] == null || (byCard && rec.c[t] === "f")), list = tokens ? open.filter(t => tokens.includes(t)) : open; if (rec.t?.length ? !list.length : tokens || rec.e) return warned;
  for (const t of list) out[`owed.${key}.c.${t}`] = how; if (!rec.t?.length) out[`owed.${key}.e`] = how;
  out[`owed.${key}.ea`] = at; if (user) out[`owed.${key}.eb`] = user;
  return { ...out, ...warned };
}
/** Whether what a step left has all been dealt with, at least one part of it a thing the turn waited for: Auto may then go on. */
export function stepSettled(turns = {}, r, i) {
  const all = Object.values(turns.owed ?? {}).filter(x => x?.s && x.r === r && x.i === i);
  return all.some(x => x.h) && all.every(x => endOf(x));
}

/* ---------- seen done ----------
   One rule: the module closes a line only on something that names this creature and this source. Anything less waits for her press. */
/** What a PF2e "damage taken" card says. card: the message's plain data; token: whose card it is (a troop's own token). Null for any other card. */
export function readTaken(card, token) {
  const f = card?.flags?.pf2e ?? {}; if (f.context?.type !== "damage-taken" || !token) return null;
  /* with nothing taken (an immunity, a shield) the card has no `appliedDamage`, only its domain says which it was */
  return { id: card._id ?? card.id, token, origin: f.origin?.uuid ?? null, healing: f.appliedDamage ? !!f.appliedDamage.isHealing : (f.context.domains ?? []).includes("healing-received"), reverted: !!f.appliedDamage?.isReverted,
    took: Math.abs((f.appliedDamage?.updates ?? []).reduce((n, u) => n + (Number(u?.value) || 0), 0)) };
}
/** How long after the right creature's card another creature's still belongs to the same press: PF2e takes the selected tokens one after the other, 1.6 seconds apart in the live test. */
const SAME_PRESS = 3500;
/** Whether a share was closed by a damage card, never by her press or because it wasn't needed. */
const byCard = c => !!c && c !== "s" && !MARKS.has(c);
const LOOSE = new Set(["card", "place", "area", "hid", "norows"]);
/** The records one damage-taken card bears on. list: [{ key, rec, origin }], the live ones, open or closed, oldest first, `origin` the source of the
    record's own card. Out: { close: key } for the creature and the source it names; { wrong: key } when the source is right and the creature isn't one it
    was owed to; null. Two Strikes with one weapon share a source: while both are open and differ in amount, the amount tells them apart: a
    creature's only line also closes on less than it says (a resistance, a shield), unless that is just what another line says; the rest waits for her press. taken: keys and tokens being closed at this moment by a card before it. */
export function matchTaken(list, card, taken = new Set(), now = 0) {
  if (!card?.origin) return null; const mine = list.filter(x => x.origin && x.origin === card.origin);
  const hp = mine.filter(x => x.rec.k === "hp" && (x.rec.s === "heal") === card.healing);
  const due = (rec, t) => Math.floor((rec.n ?? 0) * (rec.sh?.[t] ?? 1)), rivals = hp.filter(x => openFor(x.rec).length), differ = rivals.length > 1 && new Set(rivals.flatMap(x => openFor(x.rec).map(t => due(x.rec, t)))).size > 1;
  const free = x => !taken.has(`${x.key}.${card.token}`), hers = rivals.filter(x => openFor(x.rec).includes(card.token) && free(x)), mine1 = hers.length === 1 ? due(hers[0].rec, card.token) : 0;
  const just = x => now >= x.rec.ea && now - x.rec.ea < SAME_PRESS && endOf(x.rec) === "s" && Object.values(x.rec.c ?? {}).some(byCard);
  /* two Strikes with one weapon on two creatures: this one already had its own, or the amount is just the other's (the token was still selected) */
  const loose = mine.some(x => x.rec.sp || LOOSE.has(x.rec.s)), had = hp.some(x => byCard(x.rec.c?.[card.token])), others = loose || card.healing || !(hers.length || had) ? [] : hp.filter(x => !x.rec.t.includes(card.token)), exact = (x, l) => l.some(t => due(x.rec, t) === card.took);
  const same = others.find(x => !hers.some(y => due(y.rec, card.token) === card.took) && just(x) && exact(x, x.rec.t)); if (same) return { wrong: same.key };
  /* its only line, and less than it says: a resistance or a shield, unless it is just what another line says */
  const less = card.took < mine1 && !rivals.some(x => openFor(x.rec).some(t => due(x.rec, t) === card.took)), hit = differ && !less ? hers.find(x => due(x.rec, card.token) === card.took) : hers[0];
  const down = hers.length ? [] : hp.filter(x => x.rec.s === "dmg" && x.rec.c?.[card.token] === "f" && free(x)), fell = down.find(x => due(x.rec, card.token) === card.took) ?? down.find(x => due(x.rec, card.token) > card.took) ?? down[0]; if (hit || fell) return { close: (hit || fell).key };
  const waiting = others.filter(x => openFor(x.rec).length), theirs = waiting.find(x => exact(x, openFor(x.rec))) ?? (!hers.length && waiting.length === 1 ? waiting[0] : null); if (theirs) return { wrong: theirs.key };
  if (hers.length) return null;
  /* no mistake: nobody named, a splash, a creature it also names, or a power she plays from its card, which may reach more than the one it was aimed at */
  const could = mine.filter(x => x.rec.k === "hp" ? (x.rec.s === "heal") === card.healing : x.rec.k === "card" && !card.healing), unpaid = could.filter(x => !endOf(x.rec)), open = could.findLast(just) ?? unpaid.find(x => exact(x, openFor(x.rec))) ?? unpaid[0];   /* the right one and a wrong one in the same press: the line may be closed already */
  if (!open || could.some(x => !x.rec.t?.length || x.rec.sp || LOOSE.has(x.rec.s) || x.rec.t.includes(card.token))) return null;
  return { wrong: open.key };
}
/** The change when a creature that had fallen stands again, however that came: damage it no longer needed because it fell is owed once more. */
export const standsAgain = (rows, token) => Object.assign({}, ...rows.filter(x => x.live && x.rec.s === "dmg" && x.rec.c?.[token] === "f").map(x => ({ [`owed.${x.key}.c.${token}`]: null })));
/** The change when a damage-taken card is taken back: the line it had closed is open again, and a warning it had raised goes. stands: the creature is on
    its feet again, so damage it no longer needed because it fell is needed once more, on a line that still follows her (live). */
export function undoneChange(owed = {}, id, token, { stands = false, live = () => true } = {}) {
  const out = {};
  for (const [key, rec] of Object.entries(owed)) { if (!rec?.s) continue; const wrong = wrongOn(rec), was = wrong.find(x => x.m === id); if (was) out[wrong.length === 1 ? `owed.${key}.bad` : rec.bad.m === id ? `owed.${key}.bad.m` : `owed.${key}.bad.o.${id}`] = null;
    if (rec.c?.[token] === id || (stands && rec.s === "dmg" && rec.c?.[token] === "f" && live(key))) out[`owed.${key}.c.${token}`] = null; }
  return out;
}
const slugOf = s => String(s ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Whether an item put on a creature is the condition or effect a record waits for. item: { slug, name, sourceId }. */
export const seenCond = (rec, item) => rec.k === "cond" && !(rec.s === "choice" && rec.n) /* a grip that ends as well is a second thing to do */ && [item.slug, item.sourceId, slugOf(item.name)].some(x => x && (rec.on ?? []).includes(x));
/** Whether a creature has been moved as a push or a pull asks: 5 feet farther from the monster at least, or off its place. now: { x, y, feet, by },
    `by` the monster's own square: once that has moved too, the distance proves nothing. */
export const seenMove = (rec, now) => rec.k === "move" && !!rec.p && !(rec.s === "push" && rec.p[3] != null && now.by && (now.by[0] !== rec.p[3] || now.by[1] !== rec.p[4])) && (rec.s === "push" ? now.feet >= rec.p[2] + 5 : now.x !== rec.p[0] || now.y !== rec.p[1]);

/* ---------- the words ---------- */
const SHARE = { 2: "double", 0.5: "half", 0.25: "a quarter" };
const ofTheRest = (rec, list) => list ? rec.t.map((t, i) => [t, rec.nm[i]]).filter(([t]) => list.includes(t)) : rec.t.map((t, i) => [t, rec.nm[i]]);
/** A record in words for the GM: { text, tip }, the power first, then the creature, then what to do. Names only, so it needs no pronoun. all: name every
    receiver, not only the ones still open. */
export function owedWords(rec, { all = false } = {}) {
  const left = openFor(rec), who = ofTheRest(rec, all || !left.length ? null : left), on = listWords(who.map(([t, n]) => rec.dg?.[t] ? `${n} (${rec.dg[t]})` : n)), it = rec.it, onIt = on ? `${it} on ${on}` : it, me = rec.bn ?? "the monster";
  const share = t => rec.sh?.[t] ?? 1, amount = t => Math.floor((rec.n ?? 0) * share(t)), one = who.length === 1 ? who[0][0] : null;
  const text = { card: () => `${onIt}: use its chat card.`, place: () => `${it}: place its ${rec.w} from its chat card, then do what the card says.`,
    area: () => `${onIt}: its area is on the map. Do the rest from its chat card.`, hid: () => `${it} also caught ${on}, hidden from the players: ${rec.n ? "roll the save and apply the result" : "apply it"} yourself.`,
    norows: () => `${onIt}: roll the save${who.length > 1 ? "s" : ""} and apply the result yourself.`,
    result: () => rec.n == null ? `${onIt}: apply ${who.length > 1 ? "each one's result" : "that result"} from its chat card.` : `${onIt}: ${/^[aeiou]/.test(CHECK_OUTCOMES[rec.n] ?? "") ? "an" : "a"} ${CHECK_OUTCOMES[rec.n] ?? "result"}${rec.w ? ` on the ${rec.w} save` : ""}. Apply that from its chat card.`, hit: () => `${onIt}: ${/^[aeiou]/.test(OUTCOMES[rec.n] ?? "") ? "an" : "a"} ${OUTCOMES[rec.n] ?? "hit"}. Apply what it does from its chat card.`,
    beyond: () => rec.n && rec.w ? `${onIt} also: ${rec.w}` : `${onIt}: apply anything its text gives beyond its damage.`, rider: () => !rec.w ? `${it} ${rec.n === 3 ? "critically " : ""}hit ${on}, and PF2e has no damage for it: do what its text says, from ${me}'s sheet.` : `${it} ${rec.n === 3 ? "critically " : ""}hit ${on} and also gives ${rec.w}: apply it from ${me}'s sheet.`,
    dmg: () => one && [2, .5].includes(share(one)) ? `${it}: press ${share(one) === 2 ? "Double" : "Half"} on its damage card for ${on} (${amount(one)} damage in all).` : one ? `${it}: apply ${share(one) === 1 ? "" : `${SHARE[share(one)]} damage, `}${amount(one)}${share(one) === 1 ? " damage" : ""} to ${on} from its damage card.` : `${it}: apply its damage from the damage card: ${listWords(who.map(([t, n]) => `${n} ${SHARE[share(t)] ?? "full"} (${amount(t)})`))}.`,
    heal: () => `${it}: give ${on} ${rec.n} HP from its card.`,
    push: () => `${it}: move ${on} ${rec.n > 5 ? "up to " : ""}${rec.n} feet straight away from ${me}.`, pull: () => `${it}: move ${on} up to ${rec.n} feet closer to ${me}, still within reach.`, down: () => rec.w,
    choice: () => `${it} went badly wrong: ${rec.n ? `${me}'s hold on ${rec.w} ends. ` : ""}${rec.w} may grab ${me} or make ${me} fall prone. Put on ${me} the one chosen.`,
    effect: () => `Put ${rec.w} on ${on || "the creature it is for"}${rec.m ? ` from ${it}'s card` : ""}.`, shield: () => `Raise ${on}'s shield from the sheet: it didn't go up.`,
    sheet: () => `Mark ${it} as used on ${on}'s sheet (its slot, or one use).`, rule: () => rec.w }[rec.s]?.() ?? rec.w ?? it;
  const how = rec.hw ? who.map(([t]) => rec.hw[t]).filter(Boolean).join(" ") : "";
  return { text: how ? `${text} ${how}` : text, tip: rec.s === "beyond" && rec.w && !rec.n ? `Its text: “${rec.w}”` : "" };
}
/** The warning on a line whose damage landed on somebody else. */
export const wrongWords = (rec, { past = false } = {}) => { const heal = rec.s === "heal", on = listWords(ofTheRest(rec, openFor(rec).length ? openFor(rec) : null).map(x => x[1])); return `${rec.it}'s ${heal ? "healing" : "damage"} ${endOf(rec) === "s" ? `also went onto ${wrongNames(rec)}` : `went onto ${wrongNames(rec)}, not ${on}`}.${past ? "" : ` If that was a mistake, undo it on ${new Set(wrongOn(rec).map(x => x.t)).size > 1 ? "each one" : wrongNames(rec)}'s damage card.`}`; };
/** The lines of the box "Yours to do", most urgent first: a wrong creature, what holds the turn, the rest of this turn, then earlier turns, each led by
    whose it was. Out: [{ key, text, tip, wrong, from, holds, step, r, who, card }]. */
export function owedLines(turns, fight) {
  const rows = owedAll(turns, fight).filter(x => x.open || (x.live && wrongNow(x.rec))).map(x => { const now = ofThisTurn(x.req, fight), w = owedWords(x.rec);
    return { key: x.key, ...w, wrong: wrongNow(x.rec) ? wrongWords(x.rec) : "", from: now ? "" : x.rec.bn ? `${x.rec.bn}'s turn` : "an earlier turn", open: x.open, holds: now && x.open && !!x.rec.h, step: x.rec.i, at: x.rec.at ?? 0, now, r: x.rec.r, who: listWords(ofTheRest(x.rec, openFor(x.rec)).map(y => y[1])), card: (wrongNow(x.rec) ? wrongOn(x.rec)[0].m : null) ?? x.rec.m ?? null }; });
  const rank = x => x.wrong ? 0 : x.holds ? 1 : x.now ? 2 : 3;
  return rows.sort((a, b) => rank(a) - rank(b) || a.at - b.at || a.step - b.step);
}
/** How many lines the box shows before it folds the rest. */
export const OWED_SHOWN = 4;
/** The lines End turn asks about: this turn's. */
export const owedHere = (turns, fight) => owedLines(turns, fight).filter(x => x.now);

/* ---------- select and target ---------- */
/** What Select does for a record: { ids, missing, level, elsewhere }. tokens: the scene's, [{ id, level }]; view: the floor she is looking at. Only the
    creatures that receive the thing, never the one that did it: PF2e's own buttons act on whatever is selected. */
export function aimPlan(rec, tokens = [], view = null) {
  const by = new Map(tokens.map(t => [t.id, t])), want = openFor(rec).length ? openFor(rec) : rec.t ?? [], here = want.filter(t => by.has(t)), name = t => rec.nm?.[rec.t.indexOf(t)] ?? "a creature";
  const level = here.length ? by.get(here[0]).level ?? null : null, far = here.filter(t => (by.get(t).level ?? null) !== level);
  return { ids: here.filter(t => !far.includes(t)), missing: want.filter(t => !by.has(t)).map(name), level: level != null && level !== view ? level : null, elsewhere: far.map(name) };
}

/* ---------- the counts ---------- */
/** What came of everything left to the GM: { made, seen, ticked, skipped, open, gone, wrong }. A "Not certain" reaction is one too, read from its own
    request: made or skipped by her, or passed unanswered. rows: `owedAll`'s; offers: those requests. */
export function owedCounts(rows = [], offers = []) {
  const n = { made: 0, seen: 0, ticked: 0, skipped: 0, open: 0, gone: 0, wrong: 0 }, at = { s: "seen", d: "ticked", k: "skipped", x: "gone" };
  for (const x of rows) { n.made++; n[at[x.end] ?? "open"]++; if (wentWrong(x.rec)) n.wrong++; }
  for (const r of offers) { n.made++; n[r.skipped ? "skipped" : r.state === "done" && !r.lapsed ? "ticked" : "open"]++; }
  return n;
}
/** A reaction the module offered but couldn't vouch for: hers to decide. */
export const unsureOffer = r => !!r?.reaction && r.reaction.sure === false;
/** How a line ended, for the History. live: it still stands on the card. */
export const endWords = (rec, live) => ({ s: "done (seen by the module)", d: `ticked done${rec.eb ? ` by ${rec.eb}` : ""}`, k: `skipped${rec.eb ? ` by ${rec.eb}` : ""}`, x: "no longer needed" })[endOf(rec)] ?? (live ? "still to do" : "never done");
