/* The module's real plan check on the simulator's turns. Every turn a monster's mind chooses goes through `checkPlan` (scripts/turn.mjs) as the module
   would be handed it, and each refusal is counted by its reason with its first seeds. What `checkPlan` is told (its context) is built here, because the
   module builds it inside fight.mjs from a live scene; so a refusal can be the module's, the simulator's, or this file's. What is built and how true it is:
     strike      faithful: strikes with reach, range, reload and what they allow; targets with square, size and size category; line of effect by the module's own
                 `effectBetween` over this map's wall segments
     stride, step  the module's own `findRoute` and `findStep` over this map. Two things are this file's: Foundry's re-measuring of the route (left out: the
                 route's own cost is used) and what a wall's corner does (the map's own definition, the same as the engine's)
     stand, crawl, reload, knockdown  faithful
     heal        not built (monsters have none in tier 1); such a plan is counted as "context not built", never as a fault
   In one fight in SPOIL, at every turn, a plan that must be refused is sent too; one that is accepted is counted by its kind. */
import { checkPlan, FOLLOW_UPS } from "../../scripts/turn.mjs";
import { effectBetween } from "../../scripts/area.mjs";
import { diagonalsIn, findRoute, findStep, routeWordsIt } from "../../scripts/move.mjs";
import { DO, STRIKES, gap, st, up } from "./engine.mjs";
import { H, HARD, SOLID, TRUNK, W } from "./maps.mjs";

export const SPOIL = 50;
let me = 0;
/* as the module sees a square (`mover` in fight.mjs): every creature in it counts, a fallen one too, and one foe makes it a foe's */
const seen = q => { let r = null; for (const o of [st.occ[q], st.low[q]]) if (o >= 0 && o !== me) { if (st.side[o] !== st.side[me]) return "enemy"; r = "ally"; } return r; };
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
/* the parts of a context that never change for a card */
const fixed = new Map();
function fixedOf(card) {
  let f = fixed.get(card); if (f) return f;
  const strikes = card.strikes.map(s => ({ id: s.id, name: s.name, reach: s.ranged ? 5 : s.reach, ranged: s.ranged, maxRange: s.ranged ? s.max : null, effects: s.effects, ...(s.reload ? { reload: s.reload } : {}) }));
  /* Knockdown as the module lists it: from what the Strikes allow (abilityList in fight.mjs) */
  const abilities = [...new Set(card.strikes.flatMap(s => s.effects).filter(e => FOLLOW_UPS[e] === "trip"))].map(e => ({ id: e, name: e === "knockdown" ? "Knockdown" : "Improved Knockdown", kind: e === "knockdown" ? "action" : "free", cost: e === "knockdown" ? 1 : 0, traits: [], usesLeft: null, followUp: FOLLOW_UPS[e], effect: e }));
  f = { strikes, abilities, reloads: strikes.some(s => s.reload), names: [...new Set(card.strikes.map(s => s.name))].sort((a, b) => b.length - a.length) }; fixed.set(card, f); return f;
}
const labelOf = j => { let n = 0; for (let k = 0; k <= j; k++) if (st.side[k] === st.side[j]) n++; return `${st.side[j] ? "M" : "E"}${n}`; };
const followOf = s => s.effects.find(e => FOLLOW_UPS[e] === "trip" && (s.knock === 2) === (e === "improved-knockdown"));

/** A checker with its own tallies: check(i) looks at st's plan for creature i. share: check one plan in so many (1: all of them); spoilEvery: send bad plans too in one fight in so many. */
export function makeChecker({ share = 1, spoilEvery = SPOIL } = {}) {
  const out = { plans: 0, checked: 0, accepted: 0, steps: {}, notBuilt: {}, refused: {}, spoiled: 0, spoiledTaken: {} }; let segs = [], segsFor = -1, spoilAt = 0;
  const note = (bag, key, sample) => { const r = bag[key] ??= { n: 0, seeds: [], sample }; r.n++; if (r.seeds.length < 3 && !r.seeds.includes(st.seed)) r.seeds.push(st.seed); };
  const route = (from, to, before = [], { step = false, kind = "stride" } = {}) => {   /* as `mover` in fight.mjs answers, without Foundry's re-measuring */
    const odd = (st.diag + before.reduce((n, r) => n + diagonalsIn(r), 0)) % 2 === 1, budget = st.card[me].speed, size = st.sz[me], r = step ? findStep({ from, to, size, odd }, world) : findRoute({ from, to, size, budget, odd }, world);
    return !r.ok && (r.why !== "far" || !r.route) ? { ok: false, reason: routeWordsIt(r, to, budget, kind) } : { ok: true, route: r.route, cost: r.cost };
  };
  const contextOf = i => {
    const c = st.card[i], f = fixedOf(c), targets = {}, allies = {};
    for (let j = 0; j < st.n; j++) { const o = { name: st.card[j].name, square: [st.x[j], st.y[j]], size: st.sz[j], cat: st.card[j].size, elev: 0 }; if (st.side[j] !== st.side[i]) targets[labelOf(j)] = st.dead[j] ? { ...o, dead: true } : o; else if (!st.dead[j]) allies[labelOf(j)] = { ...o, ally: true, ...(j === i ? { self: true } : {}) }; }
    const L = st.lastDo === DO.STRIKE && st.lastStrike >= 0 ? c.strikes[st.lastStrike] : null;
    return { actions: st.left, attacksBefore: st.attacks, strikes: f.reloads ? f.strikes.map((s, k) => ({ ...s, unloaded: st.load[i * STRIKES + k] })) : f.strikes, targets, allies, allyLabels: Object.keys(allies), abilities: f.abilities, spells: [],
      me: { square: [st.x[i], st.y[i]], size: st.sz[i], elev: 0, cat: c.size }, speed: c.speed, flySpeed: 0, swimSpeed: 0, prone: !!st.prone[i], cantAct: null, cantMove: null, cantAttack: null, round: st.round, mapSize: [W, H], fresh: st.left === st.budget && st.lastDo < 0,
      last: st.lastDo < 0 ? null : L ? { do: "strike", item: L.id, target: labelOf(st.lastTarget), effects: L.effects, reach: L.reach, ranged: L.ranged, hit: st.lastHit } : { do: ["strike", "stride", "step", "stand", "ability", "interact", "spell", "crawl"][st.lastDo] },
      route, effect: st.solid ? (a, an, b, bn) => effectBetween(a, an, b, bn, segs) : () => true };
  };
  const planOf = i => {
    const c = st.card[i], steps = [];
    for (let k = 0; k < st.pn; k++) { const a = st.pa[k], b = st.pb[k];
      switch (st.pk[k]) {
        case DO.STRIKE: steps.push({ do: "strike", item: c.strikes[a].id, target: labelOf(b) }); break;
        case DO.STRIDE: steps.push({ do: "stride", to: [a, b] }); break;
        case DO.STEP: steps.push({ do: "step", to: [a, b] }); break;
        case DO.CRAWL: steps.push({ do: "crawl", to: [a, b] }); break;
        case DO.STAND: steps.push({ do: "stand" }); break;
        case DO.RELOAD: steps.push({ do: "interact", reload: c.strikes[a].id }); break;
        case DO.KNOCKDOWN: steps.push({ do: "ability", item: followOf(c.strikes[a]), target: labelOf(b) }); break;
        default: return null;
      } }
    return steps;
  };
  /* the reason with what differs from fight to fight taken out: labels, numbers, the names of Strikes and creatures */
  const keyOf = (reason, i) => { let s = reason; for (const n of fixedOf(st.card[i]).names) s = s.replaceAll(n, "<Strike>"); for (const c of st.card) s = s.replaceAll(c.name, "<creature>"); return s.replace(/\b[EM]\d+\b/g, "<label>").replace(/\d+/g, "#"); };
  /* plans that must be refused, made from this very moment */
  const spoil = (i, ctx) => {
    const c = st.card[i], x = st.x[i], y = st.y[i], melee = c.strikes.find(s => !s.ranged); let foe = -1, far = -1; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) { foe = j; if (melee && gap(i, j, melee.reach) > melee.reach) far = j; }
    const solid = st.cells.findIndex(v => v >= TRUNK), up_ = st.prone[i] ? null : i;
    const all = [["more actions than it has", up_ !== null && { steps: Array.from({ length: st.left + 1 }, () => ({ do: "strike", item: c.strikes[0].id, target: labelOf(foe) })) }], ["a creature nobody has named", { steps: [{ do: "strike", item: c.strikes[0].id, target: "E99" }] }], ["a Strike out of reach", far >= 0 && { steps: [{ do: "strike", item: melee.id, target: labelOf(far) }] }],
      ["a move into something solid", up_ !== null && solid >= 0 && { steps: [{ do: "stride", to: [solid % W, Math.floor(solid / W)] }] }], ["a move into a foe's square", up_ !== null && { steps: [{ do: "stride", to: [st.x[foe], st.y[foe]] }] }], ["a move off the map", up_ !== null && { steps: [{ do: "stride", to: [W, y] }] }],
      ["a move farther than its Speed", up_ !== null && { steps: [{ do: "stride", to: [x + (x < W / 2 ? 1 : -1) * (c.squares + 1), y] }] }], ["Standing when it isn't down", up_ !== null && { steps: [{ do: "stand" }] }], ["a Stride while prone", up_ === null && { steps: [{ do: "stride", to: [x, y > 0 ? y - 1 : y + 1] }] }]].filter(p => p[1]);
    const [what, plan] = all[spoilAt++ % all.length]; out.spoiled++; if (checkPlan(plan, ctx).ok) note(out.spoiledTaken, what, JSON.stringify(plan));
  };
  let nth = 0;
  const check = i => {
    out.plans++; if (share > 1 && nth++ % share) return; me = i;
    if (st.solid && segsFor !== st.seed) { segs = wallSegments(st.cells); segsFor = st.seed; }
    const steps = planOf(i); if (!steps) return note(out.notBuilt, "heal", "");
    const ctx = contextOf(i); for (const s of steps) { const k = s.do === "interact" ? "reload" : s.do === "ability" ? "knockdown" : s.do; out.steps[k] = (out.steps[k] ?? 0) + 1; }
    const r = checkPlan({ steps }, ctx); out.checked++; if (r.ok) out.accepted++; else note(out.refused, keyOf(r.reason, i), `${st.label[i]}: ${JSON.stringify(steps)} -> ${r.reason}`);
    if (st.seed % spoilEvery === 0) spoil(i, ctx);   /* by the seed, not by a running count, so the same fight is checked the same way whoever plays it */
  };
  return { check, out, reset: () => { spoilAt = 0; } };
}
