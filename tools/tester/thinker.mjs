/* The free thinker for whole fights: a few plans for one monster's turn, made only from what its packet offers and picked by a seed, so the same seed plays the
   same fight and nothing is paid. It isn't clever on purpose: over a fight it goes round everything the stat block has, the least used first. Pure. */
const plain = s => String(s ?? "").toLowerCase(), D = ["success", "success", "failure", "criticalSuccess", "criticalFailure"];
const SIDE = { tiny: 1, sm: 1, med: 1, lg: 2, huge: 3, grg: 4 }, GONE = /^(dead|down|destroyed)/i;
/** Feet between two creatures' spaces, by the 5-10 count (Player Core: distance on a grid). a, b: { square, size } */
export function feetBetween(a, b) {
  const [x, y] = a.square, [u, v] = b.square, n = (SIDE[a.size] ?? 1) - 1, m = (SIDE[b.size] ?? 1) - 1, dx = Math.max(u - (x + n), x - (u + m), 0), dy = Math.max(v - (y + n), y - (v + m), 0);
  return 5 * (Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2));
}
const costOf = ([x, y], [u, v]) => { const a = Math.abs(x - u), b = Math.abs(y - v); return 5 * (Math.max(a, b) + Math.floor(Math.min(a, b) / 2)); };
/** The board's edge in squares: the bench's own, unless a fight is played on another map (def.map in bouts.mjs). */
export const EDGE = { x: 29, y: 19 };
/** Squares a Stride could end on so that `foe` is within `reach`, nearest first. */
export function squaresBy(you, foe, others, reach, speed) {
  const n = SIDE[you.size] ?? 1, out = [], far = Math.floor(speed / 5), [x, y] = you.square;
  for (let i = Math.max(1, x - far); i <= x + far; i++) for (let j = Math.max(1, y - far); j <= y + far; j++) { const c = costOf(you.square, [i, j]); if (!c || c > speed || i + n > EDGE.x || j + n > EDGE.y) continue; const at = { square: [i, j], size: you.size };
    if (others.some(o => { const m = SIDE[o.size] ?? 1, [u, v] = o.square; return i < u + m && u < i + n && j < v + m && v < j + n; })) continue; out.push({ to: [i, j], c, d: feetBetween(at, foe) }); }
  const near = out.filter(o => o.d <= reach).sort((a, b) => a.c - b.c || a.to[0] - b.to[0] || a.to[1] - b.to[1]);
  return (near.length ? near : out.filter(o => o.d < feetBetween(you, foe)).sort((a, b) => a.d - b.d || a.c - b.c || a.to[0] - b.to[0] || a.to[1] - b.to[1])).map(o => o.to);
}
const actionsIn = (s, most) => { const n = [...String(s ?? "").matchAll(/\d/g)].map(Number).filter(x => x <= 3); if (!n.length) return null; const fit = n.filter(x => x <= most); return / to |-|–/.test(String(s)) && n.length > 1 ? (most >= n[0] ? Math.min(most, n.at(-1), 2) : null) : fit[0] ?? null; };
export const mustStay = you => (you.conditions ?? []).map(c => plain(typeof c === "string" ? c : c.slug ?? c.name)).some(c => /grabbed|restrained|immobilized/.test(c));

/** A power the module does as its moves and a Strike (0.75.0): `runs` says in words which fields it takes and how far its first move goes. */
export function runsStep(a, { you, foes, others, melee, held }) {
  const named = /\ba ([^"(,]*?) ?Strike at "target"/.exec(a.runs)?.[1].toLowerCase() ?? null, hits = /Strike at "target"/.test(a.runs), goes = /"to"/.test(a.runs), feet = Number(/up to (\d+) feet/.exec(a.runs)?.[1] ?? (/\b2 Steps/.test(a.runs) ? 10 : 5)), s = named && named !== "melee" ? melee.find(m => `${m.id} ${m.name ?? ""}`.toLowerCase().includes(named)) : melee[0]; if ((hits && !s) || (goes && held)) return null;
  for (const f of foes.slice(0, 3)) { const reach = s?.reach ?? 5, to = goes ? squaresBy(you, f, others, reach, feet).find(q => !hits || feetBetween({ square: q, size: you.size }, f) <= reach) : null;
    if (goes ? !to : hits && f.d > reach) continue; return { do: "ability", item: a.id, ...(to ? { to } : {}), ...(hits ? { target: f.label, ...(/"strike": which one/.test(a.runs) ? { strike: s.id } : {}) } : {}) }; }
  return null;
}
/** Fleeing and Confused leave it no choice (0.75.0): away from what it fears, or at the one creature the module rolled, friend or foe. */
function forced({ you, perceived = [], allies = [] }, held, prone, others) {
  const at = you.fleeing ? you.fleeing.from : you.confused.target, all = [...perceived, ...allies].filter(o => o.square), it = all.find(o => o.label === at) ?? null, list = []; const put = (key, cost, steps) => { if (cost <= (you.actionsLeft ?? 0)) list.push({ key, cost, steps }); };
  if (prone) put("stand", 1, [{ do: "stand" }]);
  if (you.fleeing) { if (held || prone) return list; const from = it ?? all.filter(o => /^E/.test(o.label)).sort((a, b) => feetBetween(you, a) - feetBetween(you, b))[0]; if (!from) return list;
    const now = feetBetween(you, from), far = squaresBy(you, from, others, Infinity, you.speed ?? 25).map(to => ({ to, d: feetBetween({ square: to, size: you.size }, from) })).filter(o => o.d > now).sort((a, b) => b.d - a.d)[0]; if (far) put("flee-from", 1, [{ do: "stride", to: far.to }]); return list; }
  /* a confused one spends every action on it: a plan that stops early is refused */
  if (!it) return list; const left = you.actionsLeft ?? 0, d = feetBetween(you, it), can = (you.strikes ?? []).filter(s => !s.sheathed && s.reach !== 0 && !s.toLoad), ready = can.filter(s => s.range == null && s.maxRange == null), up = prone ? 1 : 0; list.length = 0;
  const near = s => d <= (s.maxRange != null ? Number(s.maxRange) : s.range == null ? s.reach ?? 5 : Number(String(typeof s.range === "object" ? s.range?.increment ?? s.range?.max ?? 30 : s.range).match(/\d+/)?.[0] ?? 30));
  for (const s of can) if (near(s) && left > up) { const steps = up ? [{ do: "stand" }] : []; while (steps.length < left) steps.push({ do: "strike", item: s.id, target: at }, ...Array(Number(s.reload) || 0).fill({ do: "interact", reload: s.id })); put(`strike:${s.id}`, left, steps.slice(0, left)); }
  if (prone && !list.length) put("stand", 1, [{ do: "stand" }]);
  if (!list.length && !held && !prone && ready[0]) { const to = squaresBy(you, it, others, ready[0].reach ?? 5, you.speed ?? 25)[0]; if (to) { const n = feetBetween({ square: to, size: you.size }, it) <= (ready[0].reach ?? 5) ? (you.actionsLeft ?? 0) - 1 : 0; put("stride", 1 + n, [{ do: "stride", to }, ...Array(n).fill({ do: "strike", item: ready[0].id, target: at })]); } }   /* a confused creature may not stop with the target in reach */
  return list;
}

const WAY = { east: [1, 0], "south-east": [1, 1], south: [0, 1], "south-west": [-1, 1], west: [-1, 0], "north-west": [-1, -1], north: [0, -1], "north-east": [1, -1] };
const INSIDE = /\bin the swarm['’]s space|\bin its space/i;
/** Is this one in its own grip? Since 0.78.0 the packet names who holds whom; before that a Grabbed was anybody's. */
export const gripped = (packet, f) => f.heldBy ? f.heldBy.includes("you") : (packet.schema ?? 0) < 27 && /grabbed|restrained/.test(JSON.stringify(f.conditions ?? []).toLowerCase());
const HANDS = /^(?:attack|manipulate)$/;
const GRIP = /(?:has|it has|creature) (?:a creature )?grabbed or restrained|\bhave a creature grabbed\b/i;
/** The moves worth trying first: [{ key, steps, cost }]. Each is legal as far as the packet tells. */
export function options(packet) {
  const you = packet.you, left = you.actionsLeft ?? 0, out = [], add = (key, cost, steps) => { if (cost <= left) out.push({ key, cost, steps }); }, conds = JSON.stringify(you.conditions ?? []).toLowerCase(), held = mustStay(you);
  const foes = (packet.perceived ?? []).filter(p => /^E/.test(p.label) && p.square && !GONE.test(p.healthWord ?? "")).map(p => ({ ...p, d: feetBetween(you, p) })).sort((a, b) => a.d - b.d || a.label.localeCompare(b.label)), others = [...(packet.perceived ?? []), ...(packet.allies ?? [])].filter(o => o.square);
  if (you.fleeing || you.confused) return forced(packet, held, /prone/.test(conds), others);
  /* it hears a fight it can't see (0.87.0): it goes that way, twice if it can */
  const noise = packet.hears?.fight ?? packet.hears?.alarm?.[0], way = WAY[noise?.way]; if (!foes.length && way && !held && !/prone|unconscious/.test(conds)) { const far = Math.max(2, Math.round((noise.about ?? 30) / 5)), at = q => ({ square: [q[0] + way[0] * far, q[1] + way[1] * far], size: "med" }), to = squaresBy(you, at(you.square), others, 0, you.speed ?? 25)[0];
    if (to) { const on = squaresBy({ ...you, square: to }, at(you.square), others, 0, you.speed ?? 25)[0]; if (on) add("toward-noise", 2, [{ do: "stride", to }, { do: "stride", to: on }]); add("toward-noise", 1, [{ do: "stride", to }]); } }
  const strikes = (you.strikes ?? []).filter(s => !s.sheathed && s.reach !== 0 && !s.toLoad), melee = strikes.filter(s => s.range == null), ranged = strikes.filter(s => s.range != null), num = v => Number(String(typeof v === "object" ? v?.increment ?? v?.max ?? 30 : v).match(/\d+/)?.[0] ?? 30);
  if (/prone/.test(conds) && !held && !/unconscious/.test(conds)) add("stand", 1, [{ do: "stand" }]);
  const follow = s => (you.abilities ?? []).filter(a => a.followUp && (s.effects ?? []).some(e => e.replace(/^improved-/, "") === a.id.replace(/^improved-/, "")));
  for (const s of melee) for (const f of foes.filter(f => f.d <= (s.reach ?? 5)).slice(0, 2)) { add(`strike:${s.id}`, 1, [{ do: "strike", item: s.id, target: f.label }]); for (const a of follow(s)) add(`follow:${a.id}`, 1 + (Number(a.cost) || 0), [{ do: "strike", item: s.id, target: f.label }, { do: "ability", item: a.id, target: f.label }]);
    /* 0.81.0: one that costs an action may say to Strike again when the Strike before it misses */
    for (const a of follow(s)) if (Number(a.cost) > 0) add(`follow-miss:${a.id}`, 1 + Number(a.cost), [{ do: "strike", item: s.id, target: f.label }, { do: "ability", item: a.id, target: f.label, miss: "strike" }]); }
  for (const s of you.strikes ?? []) if (s.toLoad) add(`reload:${s.id}`, 1, [{ do: "interact", reload: s.id }]);
  for (const s of ranged) for (const f of foes.filter(f => f.d <= num(s.range) * 2 && f.d > 5).slice(0, 2)) add(`strike:${s.id}`, 1, [{ do: "strike", item: s.id, target: f.label }]);
  if (!held && foes[0] && !/prone/.test(conds)) for (const s of melee.slice(0, 1)) { const f = foes.find(f => f.d > (s.reach ?? 5)); if (f) for (const to of squaresBy(you, f, others, s.reach ?? 5, you.speed ?? 25).slice(0, 3)) { const at = feetBetween({ square: to, size: you.size }, f) <= (s.reach ?? 5); add("stride", at ? 2 : 1, [{ do: "stride", to }, ...(at ? [{ do: "strike", item: s.id, target: f.label }] : [])]); if (at) add("stride", 1, [{ do: "stride", to }]); } }
  /* a swarm hurts only who shares its space (GM Core, Swarm), so it goes onto them: nobody's square is taken for it */
  const swarm = (you.traits ?? []).includes("swarm"), inside = a => swarm && INSIDE.test(a.text ?? "");
  if (swarm && !held && !/prone/.test(conds)) for (const f of foes.filter(f => f.d > 0).slice(0, 2)) for (const to of squaresBy(you, f, [], 0, you.speed ?? 25).slice(0, 2)) { add("swarm-onto", 1, [{ do: "stride", to }]);
    if (feetBetween({ square: to, size: you.size }, f) === 0) for (const a of (you.abilities ?? []).filter(a => inside(a) && a.kind === "action" && a.usesLeft !== 0 && !a.recharging)) add(`ability:${a.id}`, 1 + Number(a.cost), [{ do: "stride", to }, { do: "ability", item: a.id }]); }
  for (const a of you.abilities ?? []) {
    if (a.followUp || ["passive", "reaction"].includes(a.kind) || a.cost == null || a.usesLeft === 0 || a.recharging || /\bhiding in water\b/i.test(a.text ?? "")) continue; /* the board is dry */ const c = Number(a.cost); if (inside(a) && foes[0]?.d !== 0) continue;
    if (a.shield) { if (!/up already/.test(a.shield)) add(`ability:${a.id}`, c, [{ do: "ability", item: a.id }]); continue; } if (a.medicine) continue;
    if (a.escape) { const by = (you.heldBy ?? []).find(l => others.some(o => o.label === l)) ?? (/grabbed|restrained/.test(conds) ? foes.find(f => f.d <= 10)?.label : null); if (by) add(`ability:${a.id}`, c, [{ do: "ability", item: a.id, target: by }]); continue; }
    if (a.runs) { const step = runsStep(a, { you, foes, others, melee, held: held || /prone/.test(conds) }); if (step) add(`ability:${a.id}`, c, [step]); continue; }
    /* a power for one it has in its grip (Worry, Constrict): at somebody held, or right after a Grab; tried on just anybody it is only refused */
    if (GRIP.test(`${a.saves ?? ""} ${/Requirements[^\n]*/.exec(a.text ?? "")?.[0] ?? ""}`)) { const h = foes.find(f => gripped(packet, f)); if (h) add(`ability:${a.id}`, c, [{ do: "ability", item: a.id, target: h.label }]);
      else for (const s of melee) for (const g of follow(s).filter(g => /grab/.test(g.id))) { const f = foes.find(f => f.d <= (s.reach ?? 5)); if (f) add(`grip:${a.id}`, 1 + (Number(g.cost) || 0) + c, [{ do: "strike", item: s.id, target: f.label }, { do: "ability", item: g.id, target: f.label }, { do: "ability", item: a.id, target: f.label }]); } continue; }
    /* 0.79.1: one check against a few by their labels; Trip at one in reach that stands; Demoralize at one near enough */
    const few = /up to (\d+) enem\w+ within (\d+) feet \("targets"/.exec(a.does ?? ""); if (few) { const at = foes.filter(f => f.d <= Number(few[2])).slice(0, Number(few[1])); if (at.length) add(`ability:${a.id}`, c, [{ do: "ability", item: a.id, targets: at.map(f => f.label) }]); continue; }
    if (["trip", "demoralize"].includes(a.id)) { const f = foes.find(f => a.id === "trip" ? f.d <= (Number(/within (\d+) feet/.exec(a.does ?? "")?.[1]) || 5) && !(f.conditions ?? []).some(x => /prone/.test(x)) : f.d <= 30); if (f) add(`ability:${a.id}`, c, [{ do: "ability", item: a.id, target: f.label }]); continue; }
    /* 0.81.0: Shove and Grapple at one in reach, a Grapple at nobody it holds already; a Feint only with the melee Strike it is for, at one who isn't off-guard yet */
    if (["shove", "grapple"].includes(a.id)) { const reach = Number(/within (\d+) feet/.exec(a.does ?? "")?.[1]) || 5, f = foes.find(f => f.d <= reach && !(a.id === "grapple" && gripped(packet, f))); if (f) add(`ability:${a.id}`, c, [{ do: "ability", item: a.id, target: f.label }]); continue; }
    if (a.id === "feint") { for (const s of melee.slice(0, 1)) { const f = foes.find(f => f.d <= (s.reach ?? 5) && !/off-guard|prone|grabbed|restrained/.test(JSON.stringify(f.conditions ?? []).toLowerCase())); if (f) add(`ability:${a.id}`, c + 1, [{ do: "ability", item: a.id, target: f.label }, { do: "strike", item: s.id, target: f.label }]); } continue; }
    const step = { do: "ability", item: a.id }; if (a.area) { const b = a.bestAims?.[0]; if (!b && !inside(a)) continue; /* a swarm's bites are aimed at nobody: its own space (0.78.0) */ if (b) Object.assign(step, b.at ? { at: b.at } : {}, b.toward ? { toward: b.toward } : {}); }
    else if (a.effect) { if (/already on/.test(a.effect)) continue; if (/friend it targets/.test(a.effect)) { const f = (packet.allies ?? [])[0]; if (!f) continue; step.target = f.label; } } else if (!a.heals && !a.retch && foes[0]) step.target = foes[0].label;
    add(`ability:${a.id}`, c, [step]);
  }
  for (const s of you.spells ?? []) {
    if (/object|dying|spell effect/i.test(s.targets ?? "") || /minute|hour|day|reaction/i.test(s.actions ?? "")) continue; const c = actionsIn(s.actions, left); if (!c) continue;
    const step = { do: "spell", item: s.id, ...(/ to /.test(s.actions ?? "") ? { actions: c } : {}) };
    if (s.area) { const b = s.bestAims?.[0]; if (!b) continue; Object.assign(step, b.at ? { at: b.at } : {}, b.toward ? { toward: b.toward } : {}); }
    else if (s.vital) { const being = you.being ?? ((you.traits ?? []).includes("undead") ? "undead" : "living"), hurt = /one (living|undead) foe/.exec(s.vital)?.[1], foe = hurt && foes.find(f => f.d <= 30 && (f.being ?? "living") === hurt); /* Harm mends the undead and hurts the living, Heal the other way round */ if (new RegExp(`heals one (?:${being} )?friend`).test(s.vital)) step.target = you.label; else if (foe) step.target = foe.label; else continue; }
    else if (/willing/i.test(s.targets ?? "")) step.target = you.label; else if (s.effect) { if (/friend it targets/.test(s.effect)) step.target = you.label; } else if (foes[0]) { if (/creature|enem/i.test(s.targets ?? "") || s.defense) { if (foes[0].d > (Number(/^(\d+) f/.exec(s.range ?? "")?.[1]) || Infinity)) continue; step.target = foes[0].label; } } else continue;
    add(`spell:${s.id}`, c, [step]);
  }
  if ((you.stealth?.standardCoverFrom ?? []).length && foes.length) { add("hide", 1, [{ do: "hide" }]); if (ranged[0]) add("hide-strike", 2, [{ do: "hide" }, { do: "strike", item: ranged[0].id, target: foes[0].label }]); }
  if (you.takeCover?.nextToCover && !you.takeCover.taking) add("take-cover", 1, [{ do: "take-cover" }]);
  /* restrained: no attack and no manipulate action but to get free (Player Core, Restrained) */
  if (!/restrained/.test(conds)) return out; const traits = s => (s.do === "spell" ? you.spells : you.abilities)?.find(x => x.id === s.item)?.traits ?? [];
  return out.filter(o => o.steps.every(s => !["strike", "interact", "stand", "hide"].includes(s.do) && ((you.abilities ?? []).find(a => a.id === s.item)?.escape || !traits(s).some(t => HANDS.test(t)))));
}

/** Up to `most` plans, best first; the last is always to do nothing. used: { option key: times } over the fight, so what was never tried comes first.
    A held monster's Stride is offered first, tagged: it must be refused. */
export function plansFor(packet, rnd, used = {}, most = 4) {
  const list = options(packet).map(o => ({ ...o, rank: (used[o.key] ?? 0) + rnd() * 1.5 })).sort((a, b) => a.rank - b.rank), plans = [], you = packet.you;
  if (mustStay(you) && !used.mustRefuse && !you.confused && !you.fleeing) { const others = [...(packet.perceived ?? []), ...(packet.allies ?? [])].filter(o => o.square), n = SIDE[you.size] ?? 1, [x, y] = you.square, free = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].find(([i, j]) => i > 0 && j > 0 && i + n < EDGE.x && j + n < EDGE.y && !others.some(o => { const m = SIDE[o.size] ?? 1, [u, v] = o.square; return i < u + m && u < i + n && j < v + m && v < j + n; }));
    if (free) plans.push({ tag: "mustRefuse", keys: ["mustRefuse"], steps: [{ do: "stride", to: free }] }); }
  for (const o of list.slice(0, most)) { let left = (you.actionsLeft ?? 0) - o.cost; const steps = [...o.steps], keys = [o.key];
    /* what is left goes to Strikes with the same or another weapon, where nothing moved and nothing that ends hiding matters */
    const moved = o.steps.some(s => s.do === "stride"), again = list.filter(x => x.key.startsWith("strike:") && x.cost === 1 && !(you.strikes ?? []).find(s => `strike:${s.id}` === x.key)?.reload);   /* one that must be loaded again isn't shot twice */ const alone = o.key === "ability:shove" && rnd() < .6; /* after two Strikes it hardly ever lands */ if (!moved && !alone && !["stand", "hide"].includes(o.key)) for (const x of again) { if (left < 1 || steps.length > 5) break; if (o.key === "ability:shove") steps.unshift(...x.steps); /* a pushed foe is out of reach: Strike first */ else steps.push(...x.steps); keys.push(x.key); left--; }
    plans.push({ tag: null, keys, steps }); if (steps.length > o.steps.length) plans.push({ tag: null, keys: [o.key], steps: o.steps }); }
  /* 0.80.0: told that waiting for an ally could help, it Delays about half the time, so the way back into the order is really played */
  const wait = packet.together?.wait?.after; if (wait && rnd() < .5) plans.unshift({ tag: null, keys: ["delay"], steps: [{ do: "delay", after: wait }] });
  plans.push({ tag: "rest", keys: [], steps: [{ do: "none" }] }); return plans.map(p => ({ ...p, steps: p.steps.map(s => ({ ...s, why: "test" })) }));
}
/** The degrees the dice should give, by the seed: each die is loaded, so criticals come often enough to be judged. */
export const degreesFor = (steps, rnd) => steps.map(s => ["strike", "ability", "spell", "hide", "sneak"].includes(s.do) ? D[Math.floor(rnd() * D.length)] : "");
