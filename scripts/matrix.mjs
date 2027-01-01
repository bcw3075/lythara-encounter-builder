/* The decision matrix (0.87.0): plays a monster's EASY turn at once and for free, and says of every other turn why it is hard, so the thinker gets it.
   It reads only what the thinker would be sent (the packet), plus the single Steps it could end on; it knows nothing the monster doesn't. When it is
   not sure it says hard: a turn wrongly called hard costs a few cents, one wrongly called easy looks dumb at the table. Pure: no Foundry here. */

/** The kinds it has been taught, by the slug of their name in the book, and what each leans to. trips: likes to pull a foe off its feet first.
    slips: after two blows it would sooner step out of reach than stand there. Any other creature's turn is hard. */
export const TAUGHT = { "goblin-warrior": { slips: true }, "goblin-commando": { trips: true } };
/** Powers whose presence doesn't make a turn hard: the ones every trained creature has. Anything else special is the thinker's to weigh. */
const PLAIN = new Set(["trip", "shove", "grapple", "demoralize", "escape", "disarm", "feint", "reposition"]);
/** Lines of its mind somebody at the table wrote (not its book entry, not its stat block): then its turns are the thinker's. */
const WRITTEN = ["fight", "own", "encounter", "kind", "people"];
const down = o => /^(dead|down)$/i.test(String(o.healthWord ?? "")) || (o.conditions ?? []).some(c => /^(dead|dying|unconscious)/.test(c)), has = (o, ...c) => (o.conditions ?? []).some(x => c.some(y => String(x).startsWith(y)));
/** What one blow is worth against another's: the first, the second and (never used here) the third, by its attack modifiers. */
const chance = mod => Math.min(.95, Math.max(.05, (21 - 17 + (mod ?? 0)) / 20));

/** Shaken, but not so that it changes what it does (the packet's `shaken`): one friend down and no leader, at least two still about, no hard blow on itself, no
    more than a touch of fear. How many of its own are still about is what decides (Rhea, 2026-12-29); anything more is the thinker's. */
const steady = s => !s.hardBlowsFrom?.length && !s.alone && (s.frightened ?? 0) <= 1 && (s.fell ?? []).length <= 1 && !(s.fell ?? []).some(x => x.leader) && (s.standing?.allies ?? 0) >= 2;
/** Why this turn is not one for the matrix, or null. o: { packet, kind (slug), lines (its mind's lines with where each came from), route } */
export function hardWhy({ packet: p, kind = "", lines = {} } = {}) {
  const y = p?.you; if (!y) return "no packet";
  if (!Object.hasOwn(TAUGHT, kind)) return "a creature it hasn't been taught";
  if (Object.values(lines).some(l => l && WRITTEN.includes(l.from))) return "somebody wrote its mind";
  if (Object.keys(p.band ?? {}).some(k => k !== "leader")) return "its band has a plan or a way of its own";
  if (p.orders || p.bandNow || p.command) return "orders";
  if (p.traps?.length) return "its own traps lie near";
  if (p.shaken && !steady(p.shaken)) return "something has just shaken it";
  if (p.note || p.done?.length || p.why?.length || y.actionsLeft !== 3 || y.attacksMade) return "in the middle of a turn";
  if (y.stealth?.lastTried) return "it is hiding";   /* 0.87.9: when to spring is for a mind to say */
  if (y.extraAction) return "an action with a limit";
  if (y.spells) return "it casts";
  if ((y.abilities ?? []).some(a => a.kind !== "reaction" && !PLAIN.has(a.id))) return "a power of its own";
  if ((y.conditions ?? []).some(c => c !== "frightened 1") || y.heldBy || y.risks || y.swallowed) return "something is wrong with it";
  const [hp, max] = String(y.hp ?? "").split("/").map(Number); if (!(hp * 2 > max)) return "it is badly hurt";
  if (p.memory?.length || p.perceived.some(o => o.state !== "observed" || o.alliesLost || o.height || o.below || o.yielded)) return "a foe it can't see plainly";
  if ((p.allies ?? []).some(a => has(a, "dying", "unconscious") || a.healthWord === "Down" || a.yielded || a.heldBy)) return "a friend in trouble";
  if (p.perceived.some(o => (o.heldBy ?? []).includes("you"))) return "it is holding somebody";
  const side = String(p.notebook?.side ?? "").match(/(\d+) at the start, (\d+) standing/); if (side && side[2] * 2 <= side[1]) return "half its side is down";
  if (p.flank?.flankedBy?.length) return "it is flanked";
  return null;
}

/** A turn on which nothing has reached it (0.87.0): no foe noticed now or before, no noise, no call, no order, nobody asking, no friend lying there, no wound. It goes on with what it was doing. */
export const quietTurn = p => !!p?.hears?.quiet && !p.perceived?.length && !(p.allies ?? []).some(a => a.healthWord === "Down" || a.healthWord === "Dead" || has(a, "dying", "unconscious")) && !(([hp, max]) => hp < max)(String(p.you?.hp ?? "").split("/").map(Number)) && !p.memory?.length && !p.orders?.heard?.length && !p.command && !p.bandNow && !p.shaken && !p.note && !p.done?.length && !p.why?.length && !p.you?.conditions?.length && !p.you?.heldBy;
/** The turn: { plan, target, gap } or { hard: why }. more: { risk(healthWord) (1 worst off, up to the unhurt; 99 not known), away: single Steps
    [{ to, reach: [labels that reach it there], flanked, keepsFlank }], reachNow: [labels that reach it where it stands], strikes: [labels its own reach takes in from there] } */
export function matrixTurn(o = {}) {
  const why = hardWhy(o); if (why) return { hard: why };
  const { packet: p, kind, risk = () => 99, away = [], reachNow = [], strikes = null } = o, y = p.you, lean = TAUGHT[kind], abil = new Map((y.abilities ?? []).map(a => [a.id, a]));
  const blade = (y.strikes ?? []).filter(s => !s.sheathed && !s.range).sort((a, b) => b.mod[0] - a.mod[0] || b.reach - a.reach)[0]; if (!blade) return { hard: "nothing in hand to strike with" }; let clear = false;
  const foes = p.perceived.filter(f => !down(f)); if (!foes.length) return { hard: "nobody left to strike" };
  const tg = p.together ?? {}, held = new Set((p.flank?.flanking ?? []).map(f => f.foe)), ranks = foes.map(f => risk(f.healthWord)).filter(r => r < 99), worst = Math.min(...ranks), best = Math.max(...ranks);
  /* by how far apart they look, never less than five words' worth of scale: a scratch beside an unhurt foe is no reason to choose */
  const hurt = r => r < 99 && best > worst ? .35 * (best - r) / Math.max(5, best - worst) : 0;
  const pull = f => 1 + hurt(risk(f.healthWord)) + (tg.go === f.label ? .15 : 0) + (tg.go === f.label && tg.on?.length ? .1 : 0) + (f.heldBy?.length ? .1 : 0);
  const off = f => held.has(f.label) || has(f, "prone", "grabbed", "restrained", "paralyzed", "off-guard");
  const blows = (f, n, soft) => blade.mod.slice(0, n).reduce((s, m) => s + chance(m + (soft ? 2 : 0)) * (soft ? 1.15 : 1), 0) * pull(f);
  const cover = f => /standard|greater/.test(f.cover ?? "") ? .7 : 1, list = [];
  for (const f of foes) if (strikes ? strikes.includes(f.label) : f.distance <= blade.reach || held.has(f.label)) {   /* a 10-ft reach takes in the second diagonal square, 15 ft away, so the distance alone can't say */
    const trip = lean.trips && abil.has("trip") && !off(f) && !(abil.get("trip").notAt ?? []).includes(f.label) && !["lg", "huge", "grg"].includes(f.size);
    const third = last(f); if (!third) { list.push({ f, v: blows(f, 2, off(f)) * cover(f), none: true }); continue; }
    if (trip) list.push({ f, v: (blows(f, 1, false) * 1.1 + chance(blade.mod[1] + 1) * pull(f)) * cover(f), steps: [{ do: "ability", item: "trip", target: f.label }, strike(f), third], how: "trip" });
    else list.push({ f, v: (blows(f, 2, off(f)) + .15) * cover(f), steps: [strike(f), strike(f), third], how: "stay", third }); }
  for (const s of p.flank?.squares ?? []) { const f = foes.find(x => x.label === s.foe); if (!f || held.size || s.provokes?.length || s.flanked) continue;   /* a flank it holds is never given up for another */
    const n = s.by === "two strides" ? 1 : 2; if (n === 1 && !s.via) continue;
    const go = s.by === "two strides" ? [{ do: "stride", to: s.via }, { do: "stride", to: s.to }] : [{ do: s.by, to: s.to }];
    list.push({ f, v: blows(f, n, true) - .06 * (s.reach?.length ?? 0) - .1 * (s.mayProvoke?.length ?? 0) - (s.outOfReach ? 0 : .02), steps: [...go, ...Array(n).fill(0).map(() => strike(f))], how: "flank", s }); }
  if (!list.length) return { hard: "nobody it can reach well" };
  list.sort((a, b) => b.v - a.v); const top = list[0], next = list.find(x => x.f !== top.f), gap = next ? (top.v - next.v) / top.v : 1;
  if (top.none) return { hard: "nothing good for its last action" };
  if (gap < .08) return { hard: "two foes about as good" };
  /* judged blind on fresh turns (docs/features/matrix.md): the plans that read least like a goblin's ran from its friends' fight, or from a foe at its throat, for a better angle on somebody else */
  if (top.how === "flank" && !top.f.heldBy?.length) {
    if (tg.on?.length && tg.go !== top.f.label) return { hard: "its friends are on somebody else" };
    if (lean.trips && top.s.by === "two strides") return { hard: "a long run for one blow, when it would sooner trip somebody nearer" };
    if (top.s.by !== "step" && foes.some(f => f !== top.f && f.distance <= 5)) return { hard: "it would leave a foe beside it" }; }
  /* seen by the simulator's readers, over and over: blows spent on a raised shield while somebody softer stands about as near */
  const shield = f => (f.gear ?? []).some(g => /\(raised\)/.test(g)); if (shield(top.f) && top.how !== "flank" && !held.has(top.f.label) && foes.some(f => f !== top.f && !shield(f) && f.distance <= Math.max(10, top.f.distance))) return { hard: "its target's shield is up, and a softer one is as near" };
  return { target: top.f.label, gap, how: top.how, plan: { steps: top.steps, reason: words(top), ...(top.how !== "flank" && p.flank?.squares?.length && !held.has(top.f.label) ? { noFlank: p.flank.squares.some(s => s.foe === top.f.label) ? "striking from here leaves an action for something else" : "a better foe is already in reach" } : {}) } };

  function strike(f) { return { do: "strike", item: blade.id, target: f.label }; }
  /* the last action: a taunt at somebody else who is up and hasn't heard one (the target may be down by then), then a Step out of reach, then a taunt at the target */
  function last(f) {
    const taunt = abil.get("demoralize"), can = x => taunt && !(taunt.notAt ?? []).includes(x.label) && x.distance <= 30 && !has(x, "frightened");
    const near = foes.filter(x => x !== f && can(x)).sort((a, b) => a.distance - b.distance || risk(a.healthWord) - risk(b.healthWord))[0];
    const step = stepAway();
    if (lean.slips && step) return step;
    if (near) return { do: "ability", item: "demoralize", target: near.label }; if (can(f)) return { do: "ability", item: "demoralize", target: f.label };
    return step; }
  /* a creature that hits and slips away does so out of a flank too, once its blows are struck: judged blind it was the best of the plans on four of
     four saved turns (7.5 to 8 against 5 to 6), and a flank is won again on the way in. Any other keeps the flank it holds. */
  function stepAway() {
    const up = reachNow.filter(l => foes.some(f => f.label === l)); if (!up.length) return null;
    const friends = (p.allies ?? []).filter(a => !down(a)), by = sq => Math.min(99, ...friends.map(a => Math.max(Math.abs(a.square[0] - sq[0]), Math.abs(a.square[1] - sq[1]))));
    const s = away.filter(a => !a.flanked && (!held.size || lean.slips || a.keepsFlank) && (a.reach?.length ?? 0) < up.length).sort((a, b) => (a.reach?.length ?? 0) - (b.reach?.length ?? 0) || (b.keepsFlank ? 1 : 0) - (a.keepsFlank ? 1 : 0) || by(a.to) - by(b.to))[0];
    clear = !s?.reach?.length; return s ? { do: "step", to: s.to } : null; }
  /* what the card and the History say: labels, like the thinker's own reasons */
  function words(t) {
    const f = t.f.label, bits = [held.has(f) ? "already flanked" : has(t.f, "prone") ? "on the ground" : t.f.heldBy?.length ? "held fast" : "", tg.go === f && tg.on?.length ? "the one the others are on" : ""].filter(Boolean).join(" and "), end = t.steps.at(-1);
    const tail = end.do === "step" ? `, then ${clear ? "{slips|slip} out of reach" : "{steps|step} back, where fewer can reach {them}"}` : end.item === "demoralize" ? `, then {taunts|taunt} ${end.target}` : "";
    return t.how === "flank" ? `{They} {gets|get} behind ${f} to flank with ${t.s.with} and {strikes|strike}.` : t.how === "trip" ? `{They} {goes|go} for ${f}${bits ? `, ${bits}` : ""}: off their feet first, then a Strike${tail}.` : `{They} {strikes|strike} ${f}${bits ? `, ${bits}` : ""}${tail}.`; }
}
