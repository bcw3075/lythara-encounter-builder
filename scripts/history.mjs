/* The fight's history, for the GM (Rhea, 2026-11-08): each monster turn's whole plan and reason, then each action with its own reason and what came of
   it, in full detail (totals against AC or DC, degrees, damage, HP), with the GM's own presses, refusals, re-plans and stalls. Built afresh from the
   Combat flag every time, so nothing extra is kept while the fight runs; numbers on chat cards are read through `look`, and the record keeps what a
   card can't say (HP before and after). GM only: never sent to the thinker. Pure: no Foundry globals. */
import { WRONG, wrongKey } from "./score.mjs";
import { IT, pro } from "./pronoun.mjs";
import { CHECK_OUTCOMES, OUTCOMES, climbResult, contestWords, describeChanges, describeStep, isMove, noteWords, plainSquares } from "./turn.mjs";
import { byWords } from "./route.mjs";
import { bookPrint } from "./memory.mjs";
import { endOf, endWords, owedAll, owedWords, wentWrong, wrongNames } from "./owed.mjs";

const same = (a, b) => a?.[0] === b?.[0] && a?.[1] === b?.[1];
const sq = s => s ? `${s[0]}, ${s[1]}` : "?";

/** Names for the GM: E and M labels in any text become the creatures' names. */
export function namer(labels = {}, names = {}, forms = {}) {   /* forms: { tokenId: that creature's own pronoun } (pronoun.mjs), "it" for any not given */
  const byLabel = Object.fromEntries(Object.entries(labels).map(([t, l]) => [l, t]));
  const nameOf = l => names[byLabel[l]] ?? null;
  const named = s => String(s ?? "").replace(/\b[EM]\d{1,3}\b/g, l => nameOf(l) ?? l);
  /* plain: named, without map squares (0.39.11): for a plan's reason, its steps and their results; a refusal keeps its squares */
  return { nameOf, named, plain: s => plainSquares(named(s)), tokenOf: l => byLabel[l] ?? null, formsOf: id => forms?.[id] ?? IT };
}

/** HP before and after, with "Down" at 0. */
const hpWords = (name, hp) => Array.isArray(hp) ? `${name} ${hp[0]} → ${hp[1]} HP${hp[1] <= 0 && hp[0] > 0 ? " (Down)" : ""}` : "";
/** "17 vs AC 15" from a card's numbers. */
const vs = (c, what = "AC") => c?.total != null ? `${c.total}${c.dc != null ? ` vs ${what} ${c.dc}` : ""}` : "";
const join = parts => parts.filter(Boolean).join("; ");

/** What came of one step, in full detail: { text, cards } (cards: chat message ids to link). look.card(id) gives a card's { total, dc, label }, look.save(id,
    tokenId) a save on a spell's card { total, dc, degree }; either may be null when the card is gone, and the line still says what the record knows. */
export function stepResult(step, rec = {}, look = {}, n = namer(), done = false, forms = IT) {   /* forms: the acting creature's own pronoun */
  const card = id => (id && look.card?.(id)) || null, cards = [], tag = id => { if (id) cards.push(id); };
  const target = step.target ? n.nameOf(step.target) ?? step.targetName ?? step.target : null, tid = step.target ? n.tokenOf(step.target) : null;
  const flat = rec.flat?.blind ? "struck at the square {they} believed {their} target was in (a pointed-out square {they} misread): nothing was there, and to {them} that reads as a hidden creature's flat check failing" : rec.flat ? `flat check ${rec.flat.total} vs DC ${rec.flat.dc}: ${rec.flat.ok ? "passed" : "failed, the action is spent"}` : rec.flatStarted ? "flat check rolled, result not recorded" : "";
  const damage = () => { if (!rec.damage) return ""; tag(rec.damage.message); const c = card(rec.damage.message); return `damage ${c?.total ?? "?"}${c?.label ? ` ${c.label}` : ""}${rec.applied ? (Array.isArray(rec.hp) ? `, applied: ${hpWords(target ?? "target", rec.hp)}` : ", applied") : rec.applying ? ", applying (not confirmed)" : ", not applied (apply it from the card)"}`; };
  let text = "";
  const own = Object.entries(rec.own ?? {}).map(([why, o]) => o.total == null ? `flat check (${why}) rolled, result not recorded` : `flat check (${why}) ${o.total} vs DC ${o.dc}: ${o.ok ? "passed" : `failed, the ${step.do === "ability" ? "action" : "spell"} is lost`}`);
  if (step.do === "strike") {
    if (rec.attack) { tag(rec.attack.message); }
    const atk = rec.attack ? `${vs(card(rec.attack.message))}${card(rec.attack.message)?.total != null ? ": " : ""}${OUTCOMES[rec.attack.degree] ?? "unknown"}${rec.attack.ammoLeft != null ? ` (${rec.attack.ammoLeft} left)` : ""}` : rec.started ? "attack started, no result recorded" : "";
    text = join([flat, atk, damage(), rec.riders?.took?.length ? `the Conditions Manager asks the save against ${rec.riders.took.join(", ")}` : ""]);
  } else if (isMove(step)) {
    const got = rec.moved?.to;
    text = !got ? (rec.started ? "move started, not finished" : "") : `${same(got, step.to) ? "arrived at" : `stopped at`} ${sq(got)}${rec.moved.cost != null ? ` (${rec.moved.cost} ft charged)` : ""}${!same(got, step.to) ? `, short of ${sq(step.to)}` : ""}`;
    if (step.do === "swim") { tag(rec.swim?.message); const c = card(rec.swim?.message); text = rec.swim ? join([`Athletics ${c?.total ?? "?"} vs DC ${rec.swim.dc}: ${CHECK_OUTCOMES[rec.swim.degree] ?? "unknown"}`, rec.swim.degree < 2 ? "no progress" : text || "move not started"]) : same(step.from ?? step.to, step.to) && rec.swum ? "trod water" : text; }
    if (step.do === "burrow" && rec.moved) text = join([text, rec.moved.below == null ? "" : rec.moved.below ? "below ground (hidden from everyone)" : "at the surface"]);
    if (step.do === "sneak") { tag(rec.card?.message); text = join([text, rec.applied === "applied" ? "Visioner applied the secret result" : rec.applied === "none" ? "Visioner changed nothing" : rec.gm ? "left to you on its card" : ""]); }
  } else if (step.do === "stand" || step.do === "drop-prone") text = rec.changed || rec.stood ? (step.do === "stand" ? "stood up" : "dropped prone") : rec.started ? "started, not confirmed" : "";
  else if (step.do === "take-cover") text = rec.covered ? "took cover" : rec.gm ? "left to you" : "";
  else if (step.do === "climb") { tag(rec.climb?.message); const c = card(rec.climb?.message); text = join([rec.climb ? `Athletics ${c?.total ?? "?"} vs DC ${rec.climb.dc}: ${CHECK_OUTCOMES[rec.climb.degree] ?? "unknown"}` : step.climbSpeed ? "{their} climb Speed, no check" : "", rec.moved || rec.fell || rec.climb ? climbResult(step, rec, forms).replace(rec.climb ? " (a critical failure)" : "", "") : rec.started ? "climb started, not finished" : ""]); }
  else if (step.do === "draw") { tag(rec.posted?.message); text = join([flat, rec.drawn ? `drew {their} ${step.itemName ?? "weapon"}` : rec.started ? "started, not confirmed" : ""]); }
  else if (step.do === "release") { tag(rec.posted?.message); text = join([flat, rec.dropped ? `dropped {their} ${step.itemName ?? "item"} on {their} square` : rec.started ? "started, not confirmed" : ""]); }
  else if (step.do === "order") { tag(rec.message); const who = id => look.name?.(id) ?? "a creature", missed = Object.entries(rec.missed ?? {});   /* 0.28.0: who heard the leader's order, who didn't and why */
    text = rec.given ? join([(rec.heard ?? []).length ? `heard by ${rec.heard.map(who).join(", ")}` : "nobody heard it", missed.length ? `not by ${missed.map(([id, why]) => `${who(id)} (${why})`).join(", ")}` : ""]) : rec.skipped ? `not given: ${rec.skipped}` : ""; }
  else if (step.do === "say") { tag(rec.message);   /* 0.29.0: a sentence to the party, or a yield */
    text = rec.said ? join([rec.langName ? `said in ${rec.langName}` : step.intent === "yield" ? "no words: {they} showed it" : "", rec.yielded ? "{they} {stands|stand} down: Accepted or Fight on is the GM's" : ""]) : rec.skipped ? `not said: ${rec.skipped}` : ""; }
  else if (step.do === "command-animal") { tag(rec.check?.message); const c = rec.check;   /* 0.30.0: the handler's Nature check and what it means for the animal */
    text = rec.skipped ? `not given: ${rec.skipped}` : join([flat, c ? `Nature ${c.total} vs Will DC ${c.dc}: ${CHECK_OUTCOMES[c.degree] ?? "unknown"}` : rec.started ? "check started, no result recorded" : "", c ? (c.degree >= 2 ? `${target ?? "the animal"} must do it on its next turn` : c.degree === 1 ? `${target ?? "the animal"} does nothing on its next turn` : `${target ?? "the animal"} does something else on its next turn: the GM's choice`) : ""]); }
  else if (step.do === "point-out") { tag(rec.posted?.message); const who = id => look.name?.(id) ?? "a creature", p = rec.pointed;   /* 0.30.0: what each ally got from it; a wrong square is the GM's to know */
    text = rec.skipped ? `not pointed out: ${rec.skipped}` : join([flat, p ? (p.list ?? []).filter(x => x.how !== "knows").map(x => x.how === "understood" ? `${who(x.id)} understood (hidden at ${sq(x.square)})` : x.how === "roll" ? `${who(x.id)} Perception ${x.total} vs Stealth DC ${x.dc}: ${x.ok ? `success (hidden at ${sq(x.square)})` : `failure (believes ${sq(x.square)}, wrong: it is at ${sq(p.real)})`}` : `${who(x.id)} couldn't see {them} point`).join("; ") || "none of {their} allies had lost it" : rec.started ? "started, not confirmed" : ""]); }
  else if (step.do === "interact") { tag(rec.posted?.message); text = join([flat, rec.opened ? "opened the door" : rec.reloaded ? "done" : rec.posted ? "its card posted for you to apply" : rec.started ? "card started, not confirmed" : ""]); }
  else if (step.do === "delay") text = rec.moved ? `turn ended; back in the order right after ${n.nameOf(step.after) ?? step.after}` : rec.ended ? "turn ended; {their} place in the order may not have moved (check the tracker)" : "";
  else if (step.do === "hide" || step.do === "seek") { tag(rec.card?.message); const c = card(rec.card?.message); text = join([c?.total != null ? `secret roll ${c.total}` : "", rec.applied === "applied" ? "Visioner applied the result" : rec.applied === "none" ? "Visioner changed nothing" : rec.gm ? "left to you on its card" : ""]); }
  else if (step.do === "ability" && !step.power && typeof rec.dropped === "string") text = `left out: ${rec.dropped}`;   /* 0.79.0 */
  else if (step.do === "ability" && step.mode === "contest") { tag(rec.posted?.message); tag(rec.rolled?.message); tag(rec.told); text = join([...own, rec.sung ? `${rec.rolled?.total ?? "?"}: ${contestWords(rec.sung, l => n.nameOf(l) ?? l)}` : rec.started ? "started, not confirmed" : ""]); }   /* 0.79.1 */
  else if (step.do === "ability" && !["save", "trample"].includes(step.mode) && !step.area?.aim) {
    tag(rec.posted?.message); if (rec.check) tag(rec.check.message);
    const c = card(rec.check?.message), eff = rec.effects ? join([rec.effects.target?.length ? `${target ?? "target"}: ${rec.effects.target.join(", ")}` : "", rec.effects.self?.length ? `{themself}: ${rec.effects.self.join(", ")}` : "", rec.effects.gm ? "the rest is yours" : ""]) : "";
    if (rec.attack) tag(rec.attack.message);
    const a = card(rec.attack?.message), blast = step.mode === "blast" && rec.attack ? `${vs(a)}${a?.total != null ? ": " : ""}${OUTCOMES[rec.attack.degree] ?? "unknown"}` : "";   /* Elemental Blast (0.46.0) */
    const put = (step.mode === "self" || step.mode === "effect") && rec.effected ? `${step.effectName ?? "its effect"} put on ${step.mode === "effect" ? target ?? "the target" : "{themself}"}` : "";
    text = join([...own, flat, rec.check ? `${vs(c, "DC")}${c?.total != null ? ": " : ""}${CHECK_OUTCOMES[rec.check.degree] ?? "unknown"}` : "", blast, eff, damage(), put, rec.posted && step.mode !== "self" && step.mode !== "effect" ? (step.mode === "hold" ? "kept hold" : "its card posted for you to apply") : ""]);
  } else if (step.do === "spell" || step.do === "ability") {   /* 0.73.0: an ability with a save runs as a spell does */
    tag(rec.cast?.message);
    const parts = [...own, step.mode === "trample" && rec.moved ? `ran to ${sq(rec.moved.to)}${rec.moved.cost != null ? `, ${rec.moved.cost} ft` : ""}` : "", rec.cast ? (step.do === "ability" ? "used" : "cast") : rec.castStarted ? (step.do === "ability" ? "use started" : "casting started") : "", flat];
    if (rec.attack) { tag(rec.attack.message); const c = card(rec.attack.message); parts.push(`${vs(c)}${c?.total != null ? ": " : ""}${OUTCOMES[rec.attack.degree] ?? "unknown"}`); }
    if (rec.save) { const s = tid && look.save?.(rec.cast?.message, tid); parts.push(`${target ?? "target"}'s save ${s?.total != null ? `${vs(s, "DC")}: ` : ""}${CHECK_OUTCOMES[rec.save.degree] ?? "unknown"}`); }
    if (rec.saves) parts.push(`saves: ${Object.entries(rec.saves).map(([t, d]) => { const s = look.save?.(rec.cast?.message, t); return `${look.name?.(t) ?? "someone"} ${s?.total != null ? `${vs(s, "DC")} ` : ""}${CHECK_OUTCOMES[d] ?? "no result"}`; }).join(", ") || "nobody caught"}`);
    else if (rec.waiting?.length) parts.push(`waiting for ${rec.waiting.map(t => look.name?.(t) ?? "someone").join(", ")}`);
    if (rec.damage) { tag(rec.damage.message); const c = card(rec.damage.message);
      const hp = rec.hp && !Array.isArray(rec.hp) ? Object.entries(rec.hp).map(([t, h]) => hpWords(look.name?.(t) ?? "someone", h)).join(", ") : Array.isArray(rec.hp) ? hpWords(target ?? "target", rec.hp) : "";
      parts.push(`${step.mode === "heal" ? "healing" : step.mode === "missiles" ? `${step.missiles} missile${step.missiles === 1 ? "" : "s"}, damage` : "damage"} ${c?.total ?? "?"}${c?.label ? ` ${c.label}` : ""}${hp ? `, applied: ${hp}` : rec.applied ? ", applied" : ""}`); }
    if (rec.settled && typeof rec.settled === "object") for (const [t, w] of Object.entries(rec.settled)) if (w !== "nothing") parts.push(w === "no answer" ? `${look.name?.(t) ?? "someone"}: the Conditions Manager didn't answer` : w);
    if (step.mode === "card" || rec.noRows) parts.push("the rest is yours from its card");
    text = join(parts);
  }
  return { text: pro(text || (step.do === "none" ? "did nothing" : Object.keys(rec).length || done ? "done" : "not reached"), forms), cards: [...new Set(cards)] };
}

/** One request (a plan, or a re-plan of the same turn) as lines. */
function partOf(id, r, look, n, owed = []) {   /* owed: what its steps left to the GM, [{ rec, live }] (0.72.0) */
  const f = n.formsOf?.(r.tokenId) ?? IT;   /* the turn's creature in its own pronoun (0.30.1) */
  /* a refused plan stays in r.plan until the next one lands: while the turn waits for that, it isn't the plan */
  const asking = r.state === "requested" || r.state === "submitted" && !r.steps, plan = r.plan && typeof r.plan === "object" && !asking ? r.plan : null, steps = r.steps ?? [], pos = r.pos ?? 0, lines = [];
  const presses = Object.entries(r.presses ?? {}).map(([at, p]) => ({ at: Number(at), ...p })).filter(p => !p.owed)   /* her Done or Skip is in the line it closed */.sort((a, b) => a.at - b.at);
  /* the GM's own edits from the Change button (0.19.0) sit with the presses, at the step they changed from */
  for (const [at, e] of Object.entries(r.edits ?? {})) presses.push({ at: Number(at), pos: e?.pos ?? 0, edit: e });
  presses.sort((a, b) => a.at - b.at);
  const pressLine = p => p.edit?.refused != null ? { kind: "press", at: p.at, text: n.named(`${p.edit.user ?? "A GM"}'s ${p.edit.what ?? "change"} wasn't used: ${p.edit.refused}`) }
    : p.edit ? { kind: "press", at: p.at, text: n.named(`${p.edit.user ?? "A GM"} changed the plan from step ${(p.edit.pos ?? 0) + 1}: ${p.edit.after?.length ? p.edit.after.join(" ") : "took out the rest."} (Was: ${(p.edit.before ?? []).join(" ")})`) }
    : { kind: "press", at: p.at, text: `${p.user ?? "A GM"} pressed ${p.do}${p.for ? ` for ${look.name?.(p.for) ?? "someone"}` : ""}.` };
  const said = new Map(), owedLine = x => { const line = { kind: "owed", text: `Yours to do: ${owedWords(x.rec, { all: true }).text}`, result: `${endWords(x.rec, x.live)}${wentWrong(x.rec) ? `. It ${endOf(x.rec) === "s" ? "also " : ""}went onto ${wrongNames(x.rec)}` : ""}`, cards: x.rec.m ? [x.rec.m] : [] }; said.set(x, line); return line; };
  for (const [k, ref] of Object.entries(r.refused ?? {}).sort((a, b) => a[0] - b[0])) lines.push({ kind: "refused", text: `${Number(k) >= 2 ? "Turned down again" : "Turned down"}: ${n.named(ref.reason)}`, plan: ref.plan ? { reason: n.named(ref.plan.reason), steps: (ref.plan.steps ?? []).map(s => n.named(`${s.do}${s.item ? ` ${s.item}` : ""}${s.target ? ` at ${s.target}` : s.targets?.length ? ` at ${s.targets.join(" and ")}` : ""}${s.to ? ` to ${sq(s.to)}` : ""}`)) } : null });
  steps.forEach((s, i) => {
    for (const p of presses.filter(p => (p.pos ?? 0) === i)) lines.push(pressLine(p));
    const rec = r.log?.[i]; if (i >= pos && !(rec && Object.keys(rec).length)) return;
    const res = stepResult(s, rec ?? {}, look, n, i < pos, f);
    const pl = n.plain ?? n.named;   /* no map squares in what the GM reads (0.39.11) */
    lines.push({ kind: "step", n: i + 1, text: pl(describeStep(s, f)), why: plan?.steps?.[i]?.why ? pl(plan.steps[i].why) : null, result: pl(res.text), cards: res.cards });
    for (const x of owed.filter(x => x.rec.i === i)) lines.push(owedLine(x));
  });
  for (const x of owed.filter(x => !lines.includes(said.get(x)))) lines.push(owedLine(x));   /* one from a step no longer listed, or from the turn's end */
  for (const p of presses.filter(p => (p.pos ?? 0) >= steps.length)) lines.push(pressLine(p));
  if (r.stall) lines.push({ kind: "stall", text: `Stalled ${Math.round((r.stall.waited ?? 0) / 1000)} s (${r.stall.state}).` });
  if (r.escaped) lines.push({ kind: "end", text: `Escaped: ${r.escaped.name ?? "the monster"} got away${r.escaped.xp != null ? ` (${r.escaped.xp} XP not earned)` : ""}.` });
  else if (r.extended) lines.push({ kind: "note", text: pro(`You extended the map to the ${r.extended}; the monster kept {their} turn.`, f) });
  else if (r.state === "fled") lines.push({ kind: "note", text: "At the map's edge, waiting for you." });
  if (r.handedOff) lines.push({ kind: "note", text: `The API couldn't plan this turn (${n.named(r.handedOff.reason ?? "")}): handed on to the chat, or to you.` });   /* 0.31.0 */
  if (r.note && !r.escaped) lines.push({ kind: "note", text: noteWords(n.named(r.note), null).replace(/\n/g, " ") });
  if (r.why && !r.parent && !r.replanned) lines.push({ kind: "end", text: `The turn ended: ${n.named(describeChanges(r.why, n.nameOf, undefined, f))}` });
  if (r.gaveUp && r.state === "manual") lines.push({ kind: "end", text: `Angel gave up: ${n.named(r.verdict ?? "")}` });
  const end = r.state === "manual" ? r.endedBy ? "You ended the turn." : "You played the rest yourself." : r.gaveUp ? `Angel gave up: ${n.named(r.verdict ?? "")}` : r.replanned ? "Asked again (below)." : /^Couldn't do/.test(r.verdict ?? "") ? `${n.named(r.verdict)} You played the turn.` : null;
  if (end) lines.push({ kind: "end", text: end });
  return { id, at: r.at ?? 0, by: byWords(r.by),   /* the route, the model's short name, and on the API its seconds and cost (0.31.0) */ reason: plan?.reason ? (n.plain ?? n.named)(plan.reason) : null,
    asked: r.why && r.parent ? n.named(describeChanges(r.why, n.nameOf, undefined, f)) : null, plan: steps.map((s, i) => ({ text: (n.plain ?? n.named)(describeStep(s, f)), why: plan?.steps?.[i]?.why ? (n.plain ?? n.named)(plan.steps[i].why) : null })),
    lines, state: r.state, waiting: asking && !r.gaveUp, their: pro("{Their}", f),
    /* what it remembered when this plan was asked for (0.25.0): the notebook as it was sent, read from the request's own packet, or what a slimmed one kept (0.63.0) */
    remembered: (r.packet ?? r.kept)?.notebook ? (nb => [...(nb.remembers ?? []), ...(nb.alliesDid ?? []).map(x => `Ally: ${x}`), ...(nb.side ? [nb.side] : [])])((r.packet ?? r.kept).notebook).map(x => n.named(x)) : [] };
}

/** The whole fight, by round. `bandLog` (0.28.0): the band log in the GM's words ([{ key, r, k, by, from, text, msg }], fight.mjs `bandLogWords`);
    an order the GM gave and every fall of a leader get a line of their own in their round (an order from a plan is a step of that plan).
    t: the Combat's turns flag. fight: { round, turn (index), order: [{ id, name, npc }] } in initiative order (npc: a monster, not one on the party's side); names: tokenId → name.
    Monsters with no request in a round that has passed them were played by the GM (one line each), so the rounds read in order. */
export function historyOf(t = {}, fight = {}, names = {}, look = {}, bandLog = [], forms = {}) {   /* forms: tokenId → its own pronoun (0.30.1) */
  const n = namer(t.labels ?? {}, names, forms), reqs = Object.entries(t.requests ?? {}).filter(([, r]) => r && Number.isFinite(r.round)), left = owedAll(t, fight), owedOf = id => left.filter(x => x.rec.r === id).sort((a, b) => a.rec.i - b.rec.i || (a.rec.at ?? 0) - (b.rec.at ?? 0));
  const order = fight.order ?? [], at = (id, r) => { const i = order.findIndex(c => c.id === id); return i >= 0 ? i : Number.isFinite(r?.turn) ? r.turn - 0.5 : 999; };   /* 0.69.0 (F19): one that left the fight since keeps its place in the order */
  const rounds = new Map();
  for (const [id, r] of reqs) {
    const turns = rounds.get(r.round) ?? new Map(); rounds.set(r.round, turns);
    /* a turn taken after a Delay in the same round is its own turn (0.12.0), listed after the one it delayed on */
    const c = order.find(x => x.id === r.combatantId);
    /* a monster's reaction on someone else's turn (0.21.0) is its own entry, where that turn sits in the round; a strike as it falls is named as
       one (0.56.0, EB-47), never "a Reactive Strike" */
    if (r.reaction) { const key = `${r.round}.react.${id}`, on = order.find(x => x.id === r.turnOf)?.name ?? "another creature";
      turns.set(key, { key, combatantId: null, name: `${c?.name ?? names[r.tokenId] ?? r.reaction.gone ?? "A monster"}: ${r.reaction.hand ? `the party's reactions to ${r.reaction.name ?? "a blow"} you played by hand` : r.reaction.gone ? `taken off the map on ${on}'s turn` : r.reaction.took || r.reaction.byHand || r.reaction.own ? `${r.reaction.took ?? r.reaction.byHand ?? r.reaction.own} on ${on}'s turn` : r.reaction.falling ? `${r.reaction.falling} on going down, on ${on}'s turn${r.reaction.by && names[r.reaction.by] ? ` (at ${names[r.reaction.by]})` : ""}` : `a Reactive Strike on ${on}'s turn (${names[r.reaction.by] ?? "a creature"} ${r.reaction.kind ?? "acted"})`}${r.skipped ? ", skipped" : r.lapsed ? ", not taken" : r.stepped ? ", none: the player said Steps" : ""}`, angel: true, reaction: true, parts: [partOf(id, r, look, n, owedOf(id))], idx: at(r.turnOf) + 0.4 }); continue; }
    const key = `${r.round}.${r.combatantId}${r.afterDelay ? ".back" : ""}`;
    const turn = turns.get(key) ?? { key, combatantId: r.combatantId, name: `${c?.name ?? names[r.tokenId] ?? "A monster"}${r.afterDelay ? " (back after delaying)" : ""}`, angel: true, parts: [], idx: r.delayed && Number.isFinite(r.turn) ? r.turn : at(r.combatantId, r) + (r.afterDelay ? 0.5 : 0), delayedOn: !!r.delayed };   /* the turn it delayed on sits where it was then, not where it is now */
    turn.parts.push(partOf(id, r, look, n, owedOf(id))); turns.set(key, turn);
  }
  /* a monster brought back (Rhea, 2026-11-08): one line in the round it returned, under its name; the escape line stays with the turn it fled on */
  for (const [reqId, e] of Object.entries(t.escaped ?? {})) { if (!e?.returned || !Number.isFinite(e.returned.round)) continue;
    const turns = rounds.get(e.returned.round) ?? new Map(); rounds.set(e.returned.round, turns);
    turns.set(`${e.returned.round}.back.${reqId}`, { key: `${e.returned.round}.back.${reqId}`, combatantId: null, name: e.name ?? names[e.tokenId] ?? "A monster", angel: false, returned: true, parts: [], idx: 998 }); }
  for (const e of bandLog ?? []) { if (!e || !Number.isFinite(e.r) || (e.k === "order" && e.by !== "gm")) continue;
    const turns = rounds.get(e.r) ?? new Map(); rounds.set(e.r, turns); const c = order.find(x => x.tokenId === e.from);
    turns.set(`${e.r}.band.${e.key}`, { key: `${e.r}.band.${e.key}`, combatantId: null, name: e.text, angel: false, band: true, cards: e.msg ? [e.msg] : [], parts: [], idx: e.k === "order" && c ? at(c.id) + 0.2 : 997, at: e.key }); }
  for (let round = 1; round <= (fight.round ?? 0); round++) {
    const turns = rounds.get(round) ?? new Map();
    order.forEach((c, i) => { if (!c.npc || turns.has(`${round}.${c.id}`)) return; if (round === fight.round && i >= (fight.turn ?? 0)) return;
      turns.set(`${round}.${c.id}`, { key: `${round}.${c.id}`, combatantId: c.id, name: c.name, angel: false, parts: [], idx: i }); });
    if (turns.size) rounds.set(round, turns);
  }
  return [...rounds.entries()].sort((a, b) => a[0] - b[0]).map(([round, turns]) => ({ round, turns: [...turns.values()].sort((a, b) => a.idx - b.idx || (a.band && b.band ? (a.at < b.at ? -1 : 1) : (a.parts[0]?.at ?? 0) - (b.parts[0]?.at ?? 0)))
    .map(x => ({ ...x, parts: x.parts.sort((a, b) => a.at - b.at), current: round === fight.round && x.combatantId === fight.current && !x.delayedOn })) }));
}

/** What the saved page was made from: many writes don't move a request's `since` (saves, notes, presses), and the server clock restarts with the server,
    so a time can't say whether anything changed (found by the review). A short hash of the requests can. */
export function signature(requests, books = null, bandLog = null, partyLog = null, wrong = null, owed = null) { const s = (owed && Object.keys(owed).length ? JSON.stringify(owed) : "") + (wrong && Object.keys(wrong).length ? JSON.stringify(wrong) : "") + JSON.stringify(requests ?? {}) + bookPrint(books) + (bandLog && Object.keys(bandLog).length ? JSON.stringify(bandLog) : "") + (partyLog && (Object.keys(partyLog.turns ?? {}).length || partyLog.open) ? JSON.stringify(partyLog) : ""); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return `${s.length}:${h}`; }

/* ---------- HTML: the window and the journal page ---------- */
/** A time on a saved page (0.70.0, F12): a token main.mjs's enricher turns into the reader's own clock, whoever saved the page and wherever. */
export const timeToken = ms => Number.isFinite(ms) && ms > 0 ? `@LebTime[${Math.round(ms)}]` : "";
export const TIME_TOKEN = /@LebTime\[(\d{10,16})\]/g;
/** The date of the game night: the table's own zone, six hours back, so a night that runs past midnight stays one night. */
export function nightOf(ms, zone) { const f = z => new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", ...(z ? { timeZone: z } : {}) }).format(new Date(ms - 6 * 3600000)); try { return f(zone); } catch { return f(null); } }
const clock = ms => ms ? new Date(ms).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "";   /* the reader's own way of writing a time, as on the saved page */
function partHTML(p, esc, { links, time = clock }) {
  const link = cards => links && cards?.length ? ` ${cards.map(id => `<a class="leb-h-card" data-message="${esc(id)}" title="Show this roll's card in chat"><i class="fa-solid fa-comment-dots"></i></a>`).join("")}` : "";
  const head = !(p.asked || p.reason || p.waiting || p.by) ? "" : `<p class="leb-h-plan">${p.asked ? `<span class="leb-h-warn">Asked again: ${esc(p.asked)}</span><br>` : ""}${p.reason ? `<b>Plan:</b> ${esc(p.reason)}` : p.waiting ? "<em>Waiting for a plan.</em>" : ""}${p.by ? ` <span class="leb-h-by">(${esc(p.by)}${p.at ? `, ${time(p.at)}` : ""})</span>` : ""}</p>`;
  const plan = p.plan.length ? `<ol class="leb-h-steps">${p.plan.map(s => `<li>${esc(s.text)}${s.why ? ` <span class="leb-h-why">— ${esc(s.why)}</span>` : ""}</li>`).join("")}</ol>` : "";
  const lines = p.lines.map(l => l.kind === "step" ? `<li class="leb-h-act"><b>${l.n}.</b> ${esc(l.text)}${l.why ? ` <span class="leb-h-why">— ${esc(l.why)}</span>` : ""}<br><span class="leb-h-res">→ ${esc(l.result)}</span>${link(l.cards)}</li>`
    : l.kind === "owed" ? `<li class="leb-h-act">${esc(l.text)}<br><span class="leb-h-res">→ ${esc(l.result)}</span>${link(l.cards)}</li>`
    : l.kind === "refused" ? `<li class="leb-h-warn">${esc(l.text)}${l.plan ? `<br><span class="leb-h-by">${esc(p.their ?? "Its")} plan: ${esc(l.plan.reason || "")} ${esc(l.plan.steps.join("; "))}</span>` : ""}</li>`
    : `<li class="leb-h-${l.kind}">${esc(l.text)}</li>`).join("");
  const nb = p.remembered?.length ? (links ? `<details class="leb-h-nb"><summary>Remembered (${p.remembered.length})</summary><ul>${p.remembered.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : `<p><b>Remembered:</b> ${p.remembered.map(esc).join(" ")}</p>`) : "";
  return `${head}${nb}${plan}${lines && plan ? `<p class="leb-h-by">What happened</p>` : ""}${lines ? `<ul class="leb-h-lines">${lines}</ul>` : ""}`;
}
/** The notebooks as they stand (0.25.0), for the end of the window and of the journal page: every creature's, the ones the GM played included.
    books: [{ name, mind, sent: [text], unused: [text], crossed: [text], side }], already in names. */
export function notebooksHTML(books = [], esc, { fold = true, open = () => false } = {}) {
  const list = (title, xs, cls = "") => xs?.length ? `<p class="leb-h-by">${title}</p><ul class="${cls}">${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
  const one = b => { const body = `${list("Uses:", b.sent)}${b.side ? `<p class="leb-h-by">${esc(b.side)}</p>` : ""}${list("Saw it, makes nothing of it:", b.unused, "leb-h-grey")}${list("Crossed out by the GM:", b.crossed, "leb-h-grey")}`;
    return fold ? `<details class="leb-h-turn" data-key="nb:${esc(b.id ?? b.name)}"${open(`nb:${b.id ?? b.name}`) ? " open" : ""}><summary><b>${esc(b.name)}</b> <span class="leb-h-by">· ${esc(b.mind)}</span></summary>${body || "<p><em>Nothing.</em></p>"}</details>` : `<h3>${esc(b.name)} (${esc(b.mind)})</h3>${body || "<p><em>Nothing.</em></p>"}`; };
  const kept = books.filter(b => b.sent?.length || b.unused?.length || b.crossed?.length);
  return kept.length ? `${fold ? `<section class="leb-h-round"><h3>What they remember now</h3>` : "<h2>What they remembered at the end</h2>"}${kept.map(one).join("")}${fold ? "</section>" : ""}` : "";
}
/** The window's HTML. open(key) says whether a turn is unfolded. */
export function historyHTML(rounds, esc, { links = true, open = () => true, wrong = null } = {}) {   /* wrong: the turns the GM marked, or null for no marking (0.70.0) */
  if (!rounds.length) return "<p><em>Nothing yet: monster turns show here as they happen.</em></p>";
  return rounds.map(rd => `<section class="leb-h-round"><h3>Round ${rd.round}</h3>${rd.turns.map(t => t.angel
    ? `<details class="leb-h-turn${t.current ? " leb-h-cur" : ""}" data-key="${esc(t.key)}" ${open(t.key, t) ? "open" : ""}><summary><b>${esc(t.name)}</b>${t.current ? " (now)" : ""}${t.parts.length > 1 ? ` <span class="leb-h-by">· asked ${t.parts.length - 1} more time${t.parts.length > 2 ? "s" : ""}</span>` : ""}</summary>${t.parts.map(p => partHTML(p, esc, { links })).join('<hr class="leb-h-sep">')}${wrong && !t.reaction ? wrongHTML(t.key, wrong[wrongKey(t.key)], esc, open) : ""}</details>`
    : t.band ? `<p class="leb-h-gm leb-h-band"><i class="fa-solid fa-bullhorn"></i> ${esc(t.name)}${links && t.cards?.length ? ` ${t.cards.map(id => `<a class="leb-h-card" data-message="${esc(id)}" title="Show this order's line in chat"><i class="fa-solid fa-comment-dots"></i></a>`).join("")}` : ""}</p>`
    : `<p class="leb-h-gm"><b>${esc(t.name)}</b>: ${t.returned ? "brought back into the fight." : "played by the GM."}</p>`).join("")}</section>`).join("");
}
/** "That was wrong" on a turn (0.70.0): one press opens the kinds, one more marks it. The score counts the marks, and the thread that reads the fight afterwards starts from them. */
function wrongHTML(key, mark, esc, open) {
  if (mark?.kind) return `<p class="leb-h-mark"><span class="leb-h-warn">You marked this turn as wrong: ${esc((WRONG[mark.kind] ?? WRONG.other).toLowerCase())}.</span> <button type="button" data-wrong="${esc(key)}">Take it back</button></p>`;
  return `<details class="leb-h-nb leb-h-mark" data-key="wrong:${esc(key)}"${open(`wrong:${key}`, {}) ? " open" : ""}><summary>Something was wrong here</summary><div>${Object.entries(WRONG).map(([k, w]) => `<button type="button" data-wrong="${esc(key)}" data-kind="${k}">${esc(w)}</button>`).join("")}</div></details>`;
}
/** The journal page: the same, plain, everything unfolded, no buttons. */
export function journalHTML(rounds, esc, { title = "", when = "" } = {}) {
  const body = rounds.map(rd => `<h2>Round ${rd.round}</h2>${rd.turns.map(t => t.angel
    ? `<h3>${esc(t.name)}</h3>${t.parts.map(p => partHTML(p, esc, { links: false, time: timeToken })).join("<hr>")}`
    : t.band ? `<p><em>${esc(t.name)}</em></p>`
    : `<p><b>${esc(t.name)}</b>: ${t.returned ? "brought back into the fight." : "played by the GM."}</p>`).join("")}`).join("");
  return `<p><em>${esc(title)}${when ? ` · ${esc(when)}` : ""}</em></p>${body || "<p>No monster turns were recorded.</p>"}`;
}
