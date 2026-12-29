/* The module's real plan check on the simulator's turns. Every turn a monster's mind chooses goes through `checkPlan` (scripts/turn.mjs) as the module
   would be handed it, and each refusal is counted by its reason with its first seeds. What `checkPlan` is told (its context) is built here, because the
   module builds it inside fight.mjs from a live scene; so a refusal can be the module's, the simulator's, or this file's. What is built and how true it is:
     strike      faithful: strikes with reach, range, reload and what they allow; targets with square, size and size category; line of effect by the module's own
                 `effectBetween` over this map's wall segments
     stride, step  the module's own `findRoute` and `findStep` over this map. Two things are this file's: Foundry's re-measuring of the route (left out: the
                 route's own cost is used) and what a wall's corner does (the map's own definition, the same as the engine's)
     stand, crawl, reload, knockdown  faithful
     Grab, keeping a hold, Push   the follow-ups its Strikes list, with who holds whom
     Constrict, an area power     read by the module's own `savePower` and `abilityArea` from the same text; for an area the covered squares are worked out here (Foundry does that in play) and handed to the module's `caughtBy`
     Escape, Retch, Raise a Shield, and what fleeing and being held forbid   faithful
     NOT BUILT: heal (monsters have none); Demoralize, Trip, Grapple and Shove as actions of their own (the module's plans have no such step unless the stat block has the action); Escape from an effect nobody holds (its step wants a holder).
                 Such a plan is counted as "context not built" with that reason, never as a fault
   In one fight in SPOIL, at every turn, a plan that must be refused is sent too; one that is accepted is counted by its kind. */
import { checkPlan, FOLLOW_UPS } from "../../scripts/turn.mjs";
import { abilityArea, aimArea, caughtBy, effectBetween, savePower, squaresNear } from "../../scripts/area.mjs";
import { isSpared } from "../../scripts/wording.mjs";
import { diagonalsIn, findRoute, findStep, flyWorld, routeWordsIt } from "../../scripts/move.mjs";
import { AIM, AREAS, C, DO, DO_NAME, MAX, POOLS, STRIKES, canRaise, inHeight, pace, caught, fleesFrom, gap, has, st, up, wing } from "./engine.mjs";
import { H, HARD, SOLID, TRUNK, W } from "./maps.mjs";

export const SPOIL = 50;
let me = 0;
/* --flying. The module's own `flyWorld` counts whoever stands in a square as in the way of a Fly at any height (move.mjs). Here only those are counted whose room the flyer would enter: on its way it is as high as the higher end of the Fly, in the squares it ends in as high as it ends. A DIFFERENCE for the module (README, "Flying"). z: how high the mover is, in squares */
const up_ = { z: 0 }, over = (to, z0, z1) => ({ ...flyWorld(world), creature: (x, y) => { const n = st.sz[me], z = x >= to[0] && x < to[0] + n && y >= to[1] && y < to[1] + n ? z1 : Math.max(z0, z1); let r = null; for (let j = 0; j < st.n; j++) { if (j === me || st.dead[j] || st.x[j] > x || x >= st.x[j] + st.sz[j] || st.y[j] > y || y >= st.y[j] + st.sz[j] || st.z[j] >= z + n || z >= st.z[j] + (st.out[j] && z ? 0 : st.sz[j])) continue; if (st.side[j] !== st.side[me]) return "enemy"; r = "ally"; } return r; } });
/* as the module sees a square (`mover` in fight.mjs): every creature in it counts, a fallen one too, and one foe makes it a foe's */
const seen = q => { let r = null; if (st.aloft) { const x = q % W, y = (q - x) / W, n = st.sz[me], on = j => st.x[j] <= x && x < st.x[j] + st.sz[j] && st.y[j] <= y && y < st.y[j] + st.sz[j]; for (let j = 0; j < st.n; j++) if (j !== me && st.z[j] && !st.dead[j] && on(j) && st.z[j] < up_.z + n && up_.z < st.z[j] + st.sz[j]) { if (st.side[j] !== st.side[me]) return "enemy"; r = "ally"; } } for (const o of [st.occ[q], st.low[q], st.slip[q]]) if (o >= 0 && o !== me) { if (st.side[o] !== st.side[me]) return "enemy"; r = "ally"; } return r; };
const world = { cols: W, rows: H, shares: false, terrain: (x, y) => st.cells[y * W + x] === HARD ? 1 : 0, blocked: (x, y) => st.cells[y * W + x] >= TRUNK,
  creature: (x, y) => seen(y * W + x),
  wall: (a, b) => { if (!st.solid || a[0] === b[0] || a[1] === b[1]) return false; const n = st.sz[me]; for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) if (st.cells[(a[1] + v) * W + b[0] + u] === SOLID || st.cells[(b[1] + v) * W + a[0] + u] === SOLID) return true; return false; } };
/** The edges of the solid squares as wall segments, joined where they run on. */
export function wallSegments(cells) {
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && cells[y * W + x] === SOLID, off = (x, y) => x < 0 || y < 0 || x >= W || y >= H, out = [];
  for (let y = 1; y < H; y++) for (let x = 0, s = -1; x <= W; x++) { const e = x < W && solid(x, y - 1) !== solid(x, y); if (e && s < 0) s = x; else if (!e && s >= 0) { out.push([[s, y], [x, y]]); s = -1; } }
  for (let x = 1; x < W; x++) for (let y = 0, s = -1; y <= H; y++) { const e = y < H && !off(x - 1, y) && solid(x - 1, y) !== solid(x, y); if (e && s < 0) s = y; else if (!e && s >= 0) { out.push([[x, s], [x, y]]); s = -1; } }
  return out;
}
const VITAL = { heal: ["living", "undead"], harm: ["undead", "living"] };   /* whom it mends, whom it hurts */
const PLAYED = /^(improved-)?(knockdown|grab|push)$/;
/* the parts of a context that never change for a card */
const fixed = new Map();
function fixedOf(card) {
  let f = fixed.get(card); if (f) return f;
  const strikes = card.strikes.filter(s => !s.spell).map(s => ({ id: s.id, name: s.name, reach: s.ranged ? 5 : s.reach, ranged: s.ranged, maxRange: s.ranged ? s.max : null, effects: s.effects, ...(s.reload ? { reload: s.reload } : {}) }));
  /* Knockdown, Grab and Push as the module lists them: from what the Strikes allow (abilityList in fight.mjs) */
  const abilities = [...new Set(card.strikes.flatMap(s => s.effects).filter(e => PLAYED.test(e)))].map(e => ({ id: e, name: e.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" "), kind: e.startsWith("improved-") ? "free" : "action", cost: e.startsWith("improved-") ? 0 : 1, traits: [], usesLeft: null, followUp: FOLLOW_UPS[e], effect: e }));
  const own = (id, name, cost, more) => abilities.push({ id, name, kind: "action", cost, traits: [], usesLeft: null, followUp: null, effect: null, ...more });
  if (card.constrict) own("constrict", card.constrict.name, card.constrict.cost, { savePower: savePower(card.constrict.html) }); if (card.shield) own("raise-a-shield", "Raise a Shield", 1, { raiseShield: { raised: false, ac: card.shield.ac, hardness: card.shield.hardness, block: card.block } });
  own("retch", "Retch", 1, { retch: { dc: 0, value: 0 } }); own("escape", "Escape", 1, { traits: ["attack"], escape: true }); card.areas.forEach((a, k) => { if (!a.spell) own(`area-${k}`, a.name, a.cost, a.type === "one" ? { traits: a.traits, savePower: savePower(a.html) } : { traits: a.traits, areaAb: abilityArea(a.html), waits: !!a.wait }); }); if (card.prey) own("prey", "its prey", 1, {});
  /* its spells as the module lists them (spells in turn.mjs's own words), one entry a spell whatever the number of its forms */
  const spells = new Map(), entry = (sp, name, traits, more) => { let e = spells.get(sp.id); if (!e) spells.set(sp.id, e = { id: sp.id, slug: sp.slug, name, ranks: [{ rank: sp.rank, pool: null, left: 0 }], minActions: 9, maxActions: 0, range: null, touch: false, targets: 0, area: null, attack: false, save: null, damaging: false, traits, uses: null, ...more }); return e; }, takes = (e, n) => { e.minActions = Math.min(e.minActions, n); e.maxActions = Math.max(e.maxActions, n); };
  for (const a of card.areas) if (a.spell) { const e = entry(a.spell, a.name, a.traits, {}); takes(e, a.cost); e.uses = a.pool; e.damaging ||= a.type !== "mend" && a.parts.length > 0; if (a.save) e.save = { stat: a.save, basic: a.res[0].mult === 2 };
    const kin = VITAL[a.spell.slug]; if (kin) { const v = e.vital ??= { mends: kin[0], hurts: kin[1], heal: {}, hurt: {}, area: {} }; e.targets = 1; e.touch = true; e.variants = true; if (a.size) v.area[a.cost] = { area: { type: "emanation", size: a.size }, save: { stat: "fortitude", basic: true } }; else v[a.type === "mend" ? "heal" : "hurt"][a.cost] = { touch: a.cost === 1, range: a.cost === 1 ? null : 30, save: { stat: "fortitude", basic: true } }; continue; }
    if (a.type === "one" || (a.type === "mend" || a.type === "boon") && !a.size) { e.targets = a.many ?? 1; e.range = a.range > 5 ? a.range : null; e.touch = !(a.range > 5); } else { e.area = { type: a.type === "boon" ? "emanation" : a.type, size: a.size }; e.range = a.range; e.spares = a.spares; if (a.type === "boon") { e.effect = "x"; e.targetText = "you and allies in the area"; } } }
  for (const s of card.strikes) if (s.spell) { const e = entry(s.spell, s.name, s.traits, { attack: true, damaging: s.parts.length > 0, targets: 1, range: s.max || null, touch: !s.ranged }); takes(e, s.cost); e.uses = s.cast; if (s.ranged) { e.range = s.max; e.touch = false; } }
  if (card.ward) spells.set("ward", { id: "ward", name: "Shield", ranks: [{ rank: 1, pool: null, left: 0 }], minActions: 1, maxActions: 1, targets: 0, traits: ["concentrate"], effect: "x", uses: null }); if (card.sure) spells.set("sure", { id: "sure", name: "Sure Strike", ranks: [{ rank: 1, pool: null, left: 0 }], minActions: 1, maxActions: 1, targets: 0, traits: ["concentrate"], effect: "x", uses: card.sure.pool });
  f = { strikes, spells: [...spells.values()], abilities, reloads: strikes.some(s => s.reload), names: [...new Set([...card.strikes, ...card.areas].map(s => s.name))].sort((a, b) => b.length - a.length) }; fixed.set(card, f); return f;
}
/* an immune friend counts too: the module doesn't know of it */
const friendIn = g => g.friends + g.immuneFriends > 0;
const labelOf = j => { let n = 0; for (let k = 0; k <= j; k++) if (st.side[k] === st.side[j]) n++; return `${st.side[j] ? "M" : "E"}${n}`; };
const followOf = (s, word, level) => s.effects.find(e => e === (level === 2 ? `improved-${word}` : word));
/* the squares an aim covers: those whose middle is in the shape, worked out from the aim alone */
export function covers(aim, m) {
  const r = aim.size / 5, rad = aim.rotation / 180 * Math.PI, c = Math.cos(rad), d = Math.sin(rad), [ox, oy] = aim.origin, n = m.size;
  return new Set(squaresNear(aim, m).filter(([x, y]) => { const px = x + .5, py = y + .5, dx = px - ox, dy = py - oy, l = Math.hypot(dx, dy), along = dx * c + dy * d, off = Math.abs(dy * c - dx * d);
    return aim.type === "burst" ? l <= r + 1e-9 : aim.type === "cone" ? l <= r + 1e-9 && along >= 0 && off <= along + 1e-9 : aim.type === "line" ? along >= -1e-9 && along <= r + 1e-9 && off <= .5 + 1e-9 : Math.hypot(Math.max(0, Math.abs(px - m.square[0] - n / 2) - n / 2), Math.max(0, Math.abs(py - m.square[1] - n / 2) - n / 2)) <= r + 1e-9; }).map(q => q.join(",")));
}

/** A checker with its own tallies: check(i) looks at st's plan for creature i. share: check one plan in so many (1: all of them); spoilEvery: send bad plans too in one fight in so many. */
export function makeChecker({ share = 1, spoilEvery = SPOIL } = {}) {
  const out = { plans: 0, checked: 0, accepted: 0, steps: {}, notBuilt: {}, refused: {}, spoiled: 0, spoiledTaken: {} }; let flights = [] /* from what height to what height each Fly of the plan goes that is no hover */, segs = [], segsFor = -1, spoilAt = 0;
  const note = (bag, key, sample) => { const r = bag[key] ??= { n: 0, seeds: [], sample }; r.n++; if (r.seeds.length < 3 && !r.seeds.includes(st.seed)) r.seeds.push(st.seed); };
  const route = (from, to, before = [], { step = false, kind = "stride" } = {}) => { const fly = kind === "fly", goal = fly ? flights.shift() ?? [0, 0] : null; up_.z = 0;   /* as `mover` in fight.mjs answers, without Foundry's re-measuring */
    const odd = (st.diag + before.reduce((n, r) => n + diagonalsIn(r), 0)) % 2 === 1, budget = 5 * (fly ? wing(me) : pace(me)), size = st.sz[me], r = step ? findStep({ from, to, size, odd }, world) : findRoute({ from, to, size, budget, odd }, fly ? over(to, ...goal) : world);
    return !r.ok && (r.why !== "far" || !r.route) ? { ok: false, reason: routeWordsIt(r, to, budget, kind) } : { ok: true, route: r.route, cost: r.cost };
  };
  const contextOf = i => {
    const c = st.card[i], f = fixedOf(c), targets = {}, allies = {};
    for (let j = 0; j < st.n; j++) { const o = { name: st.card[j].name, square: [st.x[j], st.y[j]], size: st.sz[j], cat: st.card[j].size, elev: 5 * st.z[j], depth: st.sz[j], ...(st.card[j].undead ? { undead: true } : {}), ...(st.card[j].construct ? { notLiving: true } : {}), ...(st.hold[j * MAX + i] ? { held: true } : {}), ...(st.hold[i * MAX + j] ? { holding: true } : {}) }; if (st.side[j] !== st.side[i]) targets[labelOf(j)] = st.dead[j] ? { ...o, dead: true } : o; else if (!st.dead[j]) allies[labelOf(j)] = { ...o, ally: true, ...(j === i ? { self: true } : {}) }; }
    const L = st.lastDo === DO.STRIKE && st.lastStrike >= 0 ? c.strikes[st.lastStrike] : null;
    return { actions: st.left, attacksBefore: st.attacks, strikes: f.reloads ? f.strikes.map(s => ({ ...s, unloaded: st.load[i * STRIKES + c.strikes.findIndex(q => q.id === s.id)] })) : f.strikes, targets, allies, allyLabels: Object.keys(allies), abilities: f.abilities.map(a => a.raiseShield ? { ...a, raiseShield: { ...a.raiseShield, raised: !canRaise(i) } } : a.areaAb ? { ...a, ...(st.areaAt[i * AREAS + Number(a.id.slice(5))] > st.round ? { rechargeRound: st.areaAt[i * AREAS + Number(a.id.slice(5))] } : {}) } : a), spells: f.spells.map(s => s.uses == null ? s : { ...s, ranks: [{ ...s.ranks[0], pool: `p${s.uses}`, left: st.uses[i * POOLS + s.uses] }] }), reach: Math.max(5, c.reach), saveRows: true,
      areaOf: (ab, step, m, t) => { const r = aimArea(ab.area, step, m, t); if (!r.ok) return r; const who = []; for (let j = 0; j < st.n; j++) if (!st.dead[j]) who.push({ id: j, square: j === i ? m.square : [st.x[j], st.y[j]], size: st.sz[j] });
        const ids = caughtBy(r.aim, covers(r.aim, m), who, segs, i).filter(j => (!st.aloft || inHeight(i, r.aim, j, m.elev ?? 0)) && !isSpared(ab.spares, { ally: st.side[j] === st.side[i], self: j === i, undead: st.card[j].undead, notLiving: st.card[j].construct, traits: st.card[j].traits, name: st.card[j].name })); return { ok: true, aim: r.aim, ids, allies: ids.filter(j => st.side[j] === st.side[i]).map(labelOf), self: labelOf(i), known: ids.map(labelOf) }; },
      me: { square: [st.x[i], st.y[i]], size: st.sz[i], elev: 5 * st.z[i], depth: st.sz[i], cat: c.size }, speed: 5 * pace(i), flySpeed: 5 * wing(i), flownBefore: st.flew[i] === 1, swimSpeed: 0, prone: !!st.prone[i], cantAct: null, cantMove: st.held[i] || has(i, C.IMMOBILIZED) ? "{they} can't move: {they} {is|are} held." : null, cantAttack: st.held[i] === 2 ? "{they} {is|are} restrained: {they} can't attack." : null, ...(st.held[i] ? { grabbed: true } : {}), ...(has(i, C.FLEEING) ? { fleeing: { from: fleesFrom(i) >= 0 && !st.dead[fleesFrom(i)] ? labelOf(fleesFrom(i)) : null } } : {}), round: st.round, mapSize: [W, H], fresh: st.left === st.budget && st.lastDo < 0,
      last: st.lastDo < 0 ? null : L ? { do: "strike", item: L.id, target: labelOf(st.lastTarget), effects: L.effects, reach: L.reach, ranged: L.ranged, hit: st.lastHit } : { do: ["strike", "stride", "step", "stand", "ability", "interact", "spell", "crawl"][st.lastDo] ?? "ability" },
      route, effect: st.solid ? (a, an, b, bn) => effectBetween(a, an, b, bn, segs) : () => true };
  };
  let missing = "";
  const planOf = i => {
    const c = st.card[i], steps = []; if (st.flying) for (let k = 0; k < st.pn; k++) if (st.pk[k] === DO.DIVE) { missing = "dive (Eagle Dive, Swoop and their like): the module lists them, and has no step that says which way they go"; return null; }
    for (let k = 0; k < st.pn; k++) { const a = st.pa[k], b = st.pb[k];
      switch (st.pk[k]) {
        case DO.STRIKE: if (c.strikes[a].spell) { steps.push({ do: "spell", item: c.strikes[a].spell.id, target: labelOf(b) }); break; } steps.push({ do: "strike", item: c.strikes[a].id, target: labelOf(b) }); break;
        case DO.STRIDE: steps.push({ do: "stride", to: [a, b] }); break;
        case DO.FLY: { const s0 = st.ps[k], z0 = st.pathZ[s0], z1 = st.pathZ[s0 + st.pl[k] - 1], p = st.path[s0]; if (p !== b * W + a) flights.push([z0, z1]); steps.push({ do: "fly", to: [a, b], height: 5 * z1 }); break; }
        case DO.STEP: steps.push({ do: "step", to: [a, b] }); break;
        case DO.CRAWL: steps.push({ do: "crawl", to: [a, b] }); break;
        case DO.STAND: steps.push({ do: "stand" }); break;
        case DO.RELOAD: steps.push({ do: "interact", reload: c.strikes[a].id }); break;
        case DO.KNOCKDOWN: steps.push({ do: "ability", item: followOf(c.strikes[a], "knockdown", c.strikes[a].knock), target: labelOf(b) }); break;
        case DO.GRAB: steps.push({ do: "ability", item: followOf(c.strikes[a], "grab", c.strikes[a].grab), target: labelOf(b) }); break;
        case DO.PUSH: steps.push({ do: "ability", item: followOf(c.strikes[a], "push", c.strikes[a].push), target: labelOf(b) }); break;
        case DO.HOLD: { steps.push({ do: "ability", item: followOf(c.strikes[a], "grab", c.strikes[a].grab), target: labelOf(b) }); break; }
        case DO.CONSTRICT: { let v = -1; for (let j = 0; j < st.n && v < 0; j++) if (st.hold[j * MAX + i]) v = j; if (v < 0 && k > 0 && st.pk[k - 1] === DO.GRAB) v = st.pb[k - 1]; steps.push({ do: "ability", item: "constrict", target: labelOf(v) }); break; }
        case DO.PREY: steps.push({ do: "ability", item: "prey", target: labelOf(a) }); break;
        case DO.SURE: steps.push({ do: "spell", item: "sure" }); break;
        case DO.RAISE: if (c.ward && !(c.shield && st.shHp[i] > c.shield.bt)) { steps.push({ do: "spell", item: "ward" }); break; } if (!c.shield) { missing = "parry with a weapon: the module has no such step"; return null; } steps.push({ do: "ability", item: "raise-a-shield" }); break;
        case DO.RETCH: steps.push({ do: "ability", item: "retch" }); break;
        case DO.ESCAPE: if (a < 0) { missing = "escape: held by an effect, not by a creature"; return null; } steps.push({ do: "ability", item: "escape", target: labelOf(a) }); break;
        case DO.AREA: { const q = c.areas[a], p = [b % AIM, Math.floor(b / AIM)]; let x = st.x[i], y = st.y[i]; for (let z = 0; z < k; z++) if (st.pk[z] === DO.STRIDE || st.pk[z] === DO.STEP || st.pk[z] === DO.CRAWL || st.pk[z] === DO.FLY) { x = st.pa[z]; y = st.pb[z]; }
          if (q.spell || q.type === "one") { const n = q.spell && fixedOf(c).spells.find(s => s.id === q.spell.id), aim = q.type === "one" || (q.type === "mend" || q.type === "boon") && !q.size ? { target: labelOf(b) } : q.type === "burst" ? { at: p } : q.type === "cone" || q.type === "line" ? { toward: p } : {}; steps.push({ do: q.spell ? "spell" : "ability", item: q.spell ? q.spell.id : `area-${a}`, ...aim, ...(n && n.minActions !== n.maxActions ? { actions: q.cost } : {}), ...(!aim.target && q.type !== "boon" && (q.type === "mend" ? caught(i, a, b, x, y).foes > 0 : friendIn(caught(i, a, b, x, y))) ? { deliberate: true } : {}) }); break; }
          steps.push({ do: "ability", item: `area-${a}`, ...(q.type === "burst" ? { at: p } : q.type === "emanation" ? {} : { toward: p }), ...(friendIn(caught(i, a, b, x, y)) ? { deliberate: true } : {}) }); break; }
        default: missing = `${DO_NAME[st.pk[k]]}: ${st.pk[k] === DO.HEAL ? "monsters have none" : st.pk[k] === DO.LEAVE || st.pk[k] === DO.YIELD ? "the module has it (flee, yield); this file doesn't build it yet" : "the module has no such step"}`; return null;
      } }
    return steps;
  };
  /* the reason with what differs from fight to fight taken out: labels, numbers, the names of Strikes and creatures */
  const keyOf = (reason, i) => { let s = reason; for (const n of fixedOf(st.card[i]).names) s = s.replaceAll(n, "<Strike>"); for (const c of st.card) s = s.replaceAll(c.name, "<creature>"); return s.replace(/\b[EM]\d+\b/g, "<label>").replace(/\d+/g, "#"); };
  /* plans that must be refused, made from this very moment */
  const spoil = (i, ctx) => {
    const c = st.card[i], x = st.x[i], y = st.y[i], melee = c.strikes.find(s => !s.ranged && !s.spell), first = c.strikes.find(s => !s.spell); let foe = -1, far = -1; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) { foe = j; if (melee && gap(i, j, melee.reach) > melee.reach) far = j; }
    const solid = st.cells.findIndex(v => v >= TRUNK), up_ = st.prone[i] ? null : i;
    const all = [["more actions than it has", first && up_ !== null && { steps: Array.from({ length: st.left + 1 }, () => ({ do: "strike", item: first.id, target: labelOf(foe) })) }], ["a creature nobody has named", first && { steps: [{ do: "strike", item: first.id, target: "E99" }] }], ["a Strike out of reach", far >= 0 && { steps: [{ do: "strike", item: melee.id, target: labelOf(far) }] }],
      ["a move into something solid", up_ !== null && solid >= 0 && { steps: [{ do: "stride", to: [solid % W, Math.floor(solid / W)] }] }], ["a move into a foe's square", up_ !== null && !st.sl[i] && { steps: [{ do: "stride", to: [st.x[foe], st.y[foe]] }] }], ["a move off the map", up_ !== null && { steps: [{ do: "stride", to: [W, y] }] }],
      ["a move farther than its Speed", up_ !== null && { steps: [{ do: "stride", to: [x + (x < W / 2 ? 1 : -1) * (pace(i) + 1), y] }] }], ["Standing when it isn't down", up_ !== null && { steps: [{ do: "stand" }] }], ["a Stride while prone", up_ === null && { steps: [{ do: "stride", to: [x, y > 0 ? y - 1 : y + 1] }] }]].filter(p => p[1]);
    const [what, plan] = all[spoilAt++ % all.length]; out.spoiled++; if (checkPlan(plan, ctx).ok) note(out.spoiledTaken, what, JSON.stringify(plan));
  };
  let nth = 0;
  const check = i => {
    out.plans++; if (share > 1 && nth++ % share) return; me = i; flights.length = 0;
    if (st.solid && segsFor !== st.seed) { segs = wallSegments(st.cells); segsFor = st.seed; } world.shares = st.card[i].size === "tiny";   /* as the module has it: a swarm bigger than Tiny may not go in */
    const steps = planOf(i); if (!steps) return note(out.notBuilt, missing, "");
    const ctx = contextOf(i); for (const s of steps) { const k = s.do === "interact" ? "reload" : s.do === "ability" ? /^area-/.test(s.item) ? "area power" : s.item : s.do; out.steps[k] = (out.steps[k] ?? 0) + 1; }
    const r = checkPlan({ steps }, ctx); out.checked++; if (r.ok) out.accepted++; else note(out.refused, keyOf(r.reason, i), `${st.label[i]}: ${JSON.stringify(steps)} -> ${r.reason}`);
    if (st.seed % spoilEvery === 0) spoil(i, ctx);   /* by the seed, not by a running count, so the same fight is checked the same way whoever plays it */
  };
  return { check, out, reset: () => { spoilAt = 0; } };
}
