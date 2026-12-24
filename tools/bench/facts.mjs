/* What a planner has to work out by counting, worked out by code from the packet alone: where it can get to, whom it can hit from there, what a square
   costs in danger, whom an area catches, what an action is worth. Pure. Nothing here is a fact the monster couldn't have: every number comes from what the packet already shows. */
const SIZE = { tiny: 1, sm: 1, med: 1, lg: 2, huge: 3, grg: 4 }, span = s => SIZE[s] ?? 1;
const gap = (a, an, b, bn) => [0, 1].map(i => Math.max(0, b[i] - (a[i] + an - 1), a[i] - (b[i] + bn - 1)));
export const feet = (a, an, b, bn) => { const [x, y] = gap(a, an, b, bn), hi = Math.max(x, y), lo = Math.min(x, y); return 5 * (hi + Math.floor(lo / 2)); };
export const inReach = (a, an, b, bn, r) => { const [x, y] = gap(a, an, b, bn); return feet(a, an, b, bn) <= r || (r === 10 && x === 2 && y === 2); };
const cross = (p, q, a, b) => { const o = (u, v, w) => Math.sign((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])); return o(p, q, a) * o(p, q, b) < 0 && o(a, b, p) * o(a, b, q) < 0; };
const nm = c => typeof c === "string" ? c : c?.name ?? c?.slug ?? "";
/** Every square it can walk to within `budget` feet: Map "x,y" → { at, cost, next } (next: what its next diagonal costs). Goes round walls, solid squares, deep water and foes; ends in nobody's space. */
export function walk(p, budget, from = p.you.square, next = p.you.nextDiagonal ?? 5) {
  const n = span(p.you.size), g = p.ground, [gx, gy] = g?.from ?? [0, 0], cell = (x, y) => g?.rows?.[y - gy]?.[x - gx], walls = (g?.walls ?? []).map(w => [[w[0], w[1]], [w[2], w[3]]]);
  const foes = (p.perceived ?? []).filter(c => c.square && (c.height ?? 0) === 0 && !(c.healthWord === "Down")), all = [...(p.perceived ?? []), ...(p.allies ?? [])].filter(c => c.square && (c.height ?? 0) === 0);
  const open = (x, y) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = cell(x + i, y + j); if (c === undefined || /[T#WRk r]/.test(c)) return /[r]/.test(c ?? "#"); } return true; };
  const rough = (x, y) => { let r = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = cell(x + i, y + j); r = Math.max(r, c === "D" ? 10 : c === "d" ? 5 : 0); } return r; };
  const hit = (list, x, y) => list.some(c => Math.max(...gap([x, y], n, c.square, span(c.size))) === 0);
  const walled = (x, y, dx, dy) => { if (!walls.length) return false; const e = .003; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = [x + i + .5 + e, y + j + .5 + 2 * e], b = [a[0] + dx, a[1] + dy]; if (walls.some(w => cross(a, b, ...w))) return true; } return false; };
  const best = new Map(), out = new Map(), q = [{ at: from, cost: 0, next }]; best.set(`${from}|${next}`, 0);
  while (q.length) { let k = 0; for (let i = 1; i < q.length; i++) if (q[i].cost < q[k].cost) k = i; const s = q.splice(k, 1)[0], [x, y] = s.at; if (best.get(`${s.at}|${s.next}`) < s.cost) continue;
    if (s.cost && !hit(all, x, y)) { const o = out.get(`${s.at}`); if (!o || o.cost > s.cost) out.set(`${s.at}`, s); }
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (!open(nx, ny) || hit(foes, nx, ny) || walled(x, y, dx, dy)) continue; const diag = dx && dy, c = s.cost + (diag ? s.next : 5) + rough(nx, ny); if (c > budget) continue; const nn = diag ? (s.next === 5 ? 10 : 5) : s.next, key = `${nx},${ny}|${nn}`; if ((best.get(key) ?? Infinity) <= c) continue; best.set(key, c); q.push({ at: [nx, ny], cost: c, next: nn }); } }
  return out;
}
/** "2d8 + 5 fire plus 1d6" → its average. */
export const average = t => { let s = 0; const r = String(t ?? "").replace(/(\d*)d(\d+)/g, (_, n, d) => { s += (Number(n) || 1) * (Number(d) + 1) / 2; return " "; }); for (const m of r.matchAll(/([+-])\s*(\d+)/g)) s += (m[1] === "-" ? -1 : 1) * Number(m[2]); return s; };
const POLE = /glaive|halberd|guisarme|longspear|ranseur|naginata|whip|flail, war|horsechopper|breaching pike|fauchard|gill hook|kusarigama|meteor hammer|asp coil|scorpion whip|bladed scarf|dancer's spear|bo staff/i, RANGED = /bow|sling|crossbow|gun|pistol|musket|blowgun|dart|javelin|staff|wand|explorer|robe|clothing/i, MELEE = /sword|axe|mace|hammer|scimitar|rapier|dagger|spear|kukri|flail|maul|glaive|halberd|pick|sickle|club|knife|falchion|katana|trident|lance|fist|claw|whip/i;
export const foeReach = f => { const g = (f.gear ?? []).join(", "), big = { lg: 10, huge: 15, grg: 20 }[f.size] ?? 5; return POLE.test(g) ? big + 5 : big; };
const acts = c => c.healthWord !== "Down" && !(c.conditions ?? []).some(x => /unconscious|paralyzed|petrified|dying/i.test(nm(x)));
export function facts(p) {
  const you = p.you, n = span(you.size), foes = (p.perceived ?? []).filter(f => f.square), live = foes.filter(f => acts(f) && !f.yielded), left = you.actionsLeft ?? 3, up = (you.height ?? 0) > 0 || you.swimming || you.climb?.up || you.burrow?.below, conds = (you.conditions ?? []).map(nm).join(" ");
  const stuck = /grabbed|restrained|immobilized|paralyzed/i.test(conds), prone = /prone/i.test(conds), speed = you.speed ?? 0, out = {};
  const threat = sq => live.filter(f => (f.height ?? 0) <= 5 && inReach(f.square, span(f.size), sq, n, foeReach(f))).map(f => f.label);
  const moves = !up && !stuck && speed >= 5 ? [1, 2].filter(k => k < left + 0 && k + (prone ? 1 : 0) < left).map(k => [k, walk(p, speed * k)]) : [];
  const one = moves[0]?.[1] ?? (!up && !stuck && speed >= 5 && !prone && left ? walk(p, speed) : new Map());
  out.inReachOfNow = threat(you.square);
  const strikes = you.strikes ?? [], melee = strikes.filter(s => !(s.range || s.maxRange)), ranged = strikes.filter(s => s.range || s.maxRange);
  const longest = Math.max(0, ...melee.filter(s => !s.sheathed).map(s => s.reach ?? 5));
  out.foes = live.map(f => { const fn = span(f.size), o = { who: f.label, feet: f.distance ?? feet(you.square, n, f.square, fn) };
    if (!up && !(f.height > 5)) { const now = melee.filter(s => !s.sheathed && inReach(you.square, n, f.square, fn, s.reach ?? 5)).map(s => s.id); if (now.length) o.meleeNow = now;
      else if (longest) { let hit = null; for (const [k, m] of moves) { const l = [...m.values()].filter(s => inReach(s.at, n, f.square, fn, longest)); if (!l.length) continue; const w = s => threat(s.at).filter(x => x !== f.label).length; l.sort((a, b) => w(a) - w(b) || a.cost - b.cost); hit = { strides: k + (prone ? " after standing" : ""), to: l[0].at, attacksLeft: left - k - (prone ? 1 : 0), ...(w(l[0]) ? { alsoInReachOf: threat(l[0].at).filter(x => x !== f.label) } : {}) }; break; }
        if (hit) o.meleeAfter = hit; else if (!stuck) o.melee = "not this turn"; } }
    const shots = ranged.filter(s => o.feet <= (s.maxRange ?? s.range)).map(s => s.range && s.maxRange && o.feet > s.range ? `${s.id} (${-2 * (Math.ceil(o.feet / s.range) - 1)} for range)` : s.id); if (shots.length) o.shots = shots;
    return o; });
  const mv = [...one.values()]; if (mv.length && live.length) { const near = sq => Math.min(...live.map(f => feet(sq, n, f.square, span(f.size)))), cur = near(you.square); const far = mv.sort((a, b) => near(b.at) - near(a.at) || a.cost - b.cost)[0]; if (near(far.at) > cur) out.farthestInOneStride = { to: far.at, nearestFoeThen: near(far.at), nearestFoeNow: cur };
    if (out.inReachOfNow.length) { const s = mv.filter(m => m.cost <= 5 && !threat(m.at).length).sort((a, b) => near(b.at) - near(a.at))[0]; if (s) { out.stepClear = s.at; if (left >= 2) { const f = [...walk(p, speed, s.at, s.next).values()].sort((a, b) => near(b.at) - near(a.at))[0]; if (f && near(f.at) > near(s.at)) out.stepThenStride = { step: s.at, stride: f.at, nearestFoeThen: near(f.at) }; } } }
    /* the way off the map, where its edge is known: the top and the left */
    const [gx, gy] = p.ground?.from ?? [1, 1]; let e = null; for (const m of [{ at: you.square, cost: 0 }, ...(moves.at(-1)?.[1] ?? one).values()]) if (((gx === 0 && m.at[0] === 0) || (gy === 0 && m.at[1] === 0)) && (!e || m.cost < e.cost)) e = m; if (e) out.edge = { at: e.at, strides: Math.max(1, Math.ceil(e.cost / speed)) }; }
  /* areas: whom each would catch, aimed best */
  const allies = (p.allies ?? []).filter(a => a.square), areas = [];
  for (const a of [...(you.spells ?? []), ...(you.abilities ?? [])]) { const t = typeof a.area === "string" ? a.area : a.area?.shape; if (!t || a.bestAims || a.recharging || a.usesLeft === 0 || /detect|light$/.test(a.id) || !(a.baseDamage || a.defense || a.area?.save || a.dc)) continue; const r = Number(t.match(/(\d+)/)?.[1] ?? 0), safe = /foes only/.test(a.area?.catches ?? "");
    if (/emanation/.test(t)) { const c = l => l.filter(f => feet(you.square, n, f.square, span(f.size)) <= r).map(f => f.label); const val = sq => { const h = live.filter(f => feet(sq, n, f.square, span(f.size)) <= r).map(f => f.label), o = allies.filter(f => feet(sq, n, f.square, span(f.size)) <= r).map(f => f.label); return { h, o, v: h.length - (safe ? 0 : 1.5 * o.length) }; }, here = val(you.square); let b = null;
      const need = Number(a.cost ?? String(a.actions ?? "").match(/\d/)?.[0] ?? 2); if (left > need) for (const m of one.values()) { const x = val(m.at), t = threat(m.at).length; if (x.v > here.v && x.v > 0 && (!b || x.v > b.x.v || (x.v === b.x.v && (t < b.t || (t === b.t && m.cost < b.m.cost))))) b = { m, x, t }; }
      areas.push({ id: a.id, from: "here", catches: c(live), ...(c(allies).length && !safe ? { alsoAllies: c(allies) } : {}), ...(b ? { betterAfterAStride: { to: b.m.at, catches: b.x.h, ...(b.x.o.length && !safe ? { alsoAllies: b.x.o } : {}) } } : {}) }); }
    else if (/burst/.test(t)) { const rg = Number(String(a.range ?? a.area?.range ?? "").match(/(\d+)/)?.[1] ?? 0); let b = null; const cd = (cx, cy, f) => { const m = span(f.size); let lo = Infinity; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const dx = Math.abs(f.square[0] + i + .5 - cx) + .5, dy = Math.abs(f.square[1] + j + .5 - cy) + .5, hi = Math.max(dx, dy), l = Math.min(dx, dy); lo = Math.min(lo, 5 * (hi + Math.floor(l / 2))); } return lo; };
      for (const f of live) for (let cx = f.square[0] - r / 5; cx <= f.square[0] + r / 5; cx++) for (let cy = f.square[1] - r / 5; cy <= f.square[1] + r / 5; cy++) { const dx = Math.max(0, you.square[0] - cx, cx - you.square[0] - n), dy = Math.max(0, you.square[1] - cy, cy - you.square[1] - n); if (5 * (Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2)) > rg) continue; const hit = live.filter(e => cd(cx, cy, e) <= r).map(e => e.label), own = [...allies, you].filter(e => cd(cx, cy, e) <= r).map(e => e.label), v = hit.length - (safe ? 0 : 1.5 * own.length); if (!b || v > b.v) b = { v, at: [cx, cy], hit, own }; }
      areas.push(b ? { id: a.id, at: b.at, catches: b.hit, ...(b.own.length && !safe ? { alsoAllies: b.own } : {}) } : { id: a.id, catches: [], note: "nobody in range from here" }); } }
  if (areas.length) out.areas = areas;
  /* a rough worth for each attack, against a foe as hard to hit as most: the best first attack hits a little over half the time */
  const top = Math.max(-99, ...strikes.map(s => s.mod?.[0] ?? -99), ...(you.spells ?? []).map(s => s.attackMod ?? -99)), ev = (mod, d) => { const need = 10 - (mod - top), h = Math.min(.95, Math.max(.05, (21 - need) / 20)), c = Math.min(h, Math.max(.05, (11 - need) / 20)); return Math.round(10 * d * (h + c)) / 10; };
  const worth = {}; for (const s of strikes) if (s.mod && s.damage) worth[s.id] = s.mod.map(m => ev(m, average(s.damage))); for (const s of you.spells ?? []) { if (!s.baseDamage || s.vital) continue; const d = average(s.baseDamage); if (!d) continue; worth[s.id] = s.attackMod != null ? ev(s.attackMod, d) : `${Math.round(8 * d) / 10} for each it catches`; if (s.missiles) worth[s.id] = `${d} a missile, never misses`; }
  if (Object.keys(worth).length) out.worth = worth;
  return out;
}
