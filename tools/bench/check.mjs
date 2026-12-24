/* What code alone can see wrong in a plan, from the packet it was made from. Pure. It has no map, so a wall or a tree on the way is not looked at. */
const SIZE = { tiny: 1, sm: 1, med: 1, lg: 2, huge: 3, grg: 4 };
const COST = { release: 0, delay: 0, order: 0, say: 0, none: 0 };
const span = s => SIZE[s] ?? 1;
/** The squares between two spaces on each axis (0 when they overlap on it). */
const gap = (a, an, b, bn) => [0, 1].map(i => Math.max(0, b[i] - (a[i] + an - 1), a[i] - (b[i] + bn - 1)));
export const feet = (a, an, b, bn) => { const [x, y] = gap(a, an, b, bn), hi = Math.max(x, y), lo = Math.min(x, y); return 5 * (hi + Math.floor(lo / 2)); };
const inReach = (a, an, b, bn, r) => { const [x, y] = gap(a, an, b, bn); return feet(a, an, b, bn) <= r || (r === 10 && x === 2 && y === 2); };
/** The least a move can cost, on open ground. */
export const moveCost = (from, to, next = 5) => { const dx = Math.abs(to[0] - from[0]), dy = Math.abs(to[1] - from[1]), d = Math.min(dx, dy); return 5 * Math.max(dx, dy) + 5 * (next === 10 ? Math.ceil(d / 2) : Math.floor(d / 2)); };
export function stepCost(s, you) {
  if (s.do === "ability") { const a = you.abilities?.find(x => x.id === s.item); return s.actions ?? (Number.isFinite(Number(a?.cost)) && a?.cost != null ? Number(a.cost) : 0); }
  if (s.do === "spell") { const sp = you.spells?.find(x => x.id === s.item), n = String(sp?.actions ?? "").match(/\d/g); return Number(s.actions ?? n?.[0] ?? 2); }
  return COST[s.do] ?? 1;
}
export function check(p, plan) {
  const out = [], add = (kind, what) => out.push({ kind, what }), you = p.you, steps = Array.isArray(plan?.steps) ? plan.steps : null;
  if (!steps?.length) { add("no-steps", "no steps"); return out; }
  const n = span(you.size), all = [...(p.perceived ?? []), ...(p.allies ?? [])], who = l => l === you.label ? you : all.find(c => c.label === l);
  let at = you.square, next = you.nextDiagonal ?? 5, prone = (you.conditions ?? []).some(c => /prone/i.test(typeof c === "string" ? c : c.name ?? c.slug ?? "")), left = you.actionsLeft ?? 3, spent = 0, attacks = you.attacksMade ?? 0, lastHit = null;
  const drawn = new Set((you.strikes ?? []).filter(s => !s.sheathed).map(s => s.id)), load = Object.fromEntries((you.strikes ?? []).map(s => [s.id, s.toLoad ?? 0]));
  steps.forEach((s, i) => { const w = `step ${i + 1} (${s.do})`; spent += stepCost(s, you);
    if (["stride", "step", "crawl", "sneak", "flee", "fly", "swim", "burrow"].includes(s.do) && Array.isArray(s.to)) {
      const c = moveCost(at, s.to, next), half = s.do === "sneak" ? Math.floor((you.speed ?? 25) / 10) * 5 : null, max = s.do === "step" || s.do === "crawl" ? 5 : half ?? (["fly", "swim", "burrow"].includes(s.do) ? you.speeds?.[s.do] ?? 0 : you.speed ?? 25);
      if (c > max && !(s.do === "fly" && s.height)) add("too-far", `${w}: at least ${c} ft of ${max}`);
      if (prone && ["stride", "step", "sneak", "flee"].includes(s.do)) add("prone-move", w);
      if (s.do !== "flee" && all.some(c2 => c2.square && Math.max(...gap(s.to, n, c2.square, span(c2.size))) === 0 && you.size !== "tiny" && !/burrow/.test(s.do) && (c2.height ?? 0) === (s.height ?? 0))) add("occupied", `${w}: ends in a taken square`);
      const d = Math.min(Math.abs(s.to[0] - at[0]), Math.abs(s.to[1] - at[1])); if (d % 2) next = next === 5 ? 10 : 5; if (s.to[0] === at[0] && s.to[1] === at[1] && s.do !== "fly" && s.do !== "flee") add("no-move", `${w}: to its own square`); at = s.to; }
    if (s.do === "stand") prone = false; if (s.do === "drop-prone") prone = true;
    if (s.do === "draw") drawn.add(s.item); if (s.do === "interact" && s.reload) load[s.reload] = Math.max(0, (load[s.reload] ?? 1) - 1);
    if (s.do === "strike") { const k = you.strikes?.find(x => x.id === s.item), t = who(s.target); attacks++;
      if (!k) return add("no-item", `${w}: ${s.item}`); if (!t) { if (!/^B\d/.test(s.target ?? "")) add("no-target", `${w}: ${s.target}`); return; }
      if (!drawn.has(k.id)) add("not-drawn", `${w}: ${k.id}`); if (load[k.id] > 0) add("not-loaded", `${w}: ${k.id}`); if (k.reload) load[k.id] = k.reload;
      if ((p.allies ?? []).includes(t)) add("hits-ally", `${w}: ${s.target}`); if (t.healthWord === "Down") add("hits-down", `${w}: ${s.target}`);
      if (t.square && !(t.height || you.height)) { if (k.range || k.maxRange) { if (feet(at, n, t.square, span(t.size)) > (k.maxRange ?? k.range)) add("out-of-range", `${w}: ${s.target}`); } else if (!inReach(at, n, t.square, span(t.size), k.reach ?? 5)) add("out-of-reach", `${w}: ${s.target}, ${feet(at, n, t.square, span(t.size))} ft, reach ${k.reach ?? 5}`); }
      lastHit = { effects: k.effects ?? [], target: s.target }; if (attacks >= 3 && (you.actionsLeft ?? 3) >= 3) add("third-attack", `${w}: at ${k.mod?.[2]}`); }
    if (s.do === "ability") { const a = you.abilities?.find(x => x.id === s.item); if (!a) return add("no-item", `${w}: ${s.item}`); if (/reaction|passive/.test(a.kind ?? "")) add("not-an-action", `${w}: ${s.item}`); if (s.target && !who(s.target)) add("no-target", `${w}: ${s.target}`); if (a.gm) add("to-gm", `${w}: ${s.item}`); }
    if (s.do === "spell") { const a = you.spells?.find(x => x.id === s.item); if (!a) return add("no-item", `${w}: ${s.item}`); if (s.target && !who(s.target)) add("no-target", `${w}: ${s.target}`); }
    if (s.do === "hide" && !(you.stealth?.standardCoverFrom?.length || you.stealth?.concealed || /dim|dark/.test(you.stealth?.light ?? "") || at !== you.square || steps.slice(0, i).some(x => x.do === "take-cover"))) add("hide-nowhere", w);
    if (s.do === "take-cover" && at === you.square && !prone && !you.takeCover?.nextToCover && !you.takeCover?.standardCoverFrom?.length) add("cover-nowhere", w); });
  if (spent > left) add("too-many-actions", `${spent} of ${left}`);
  const open = steps.some(s => ["none", "delay", "seek", "flee", "burrow"].includes(s.do) || s.door || s.intent === "yield") || (steps.at(-1)?.do === "ability");
  if (spent < left && !plan.unused && !open) add("unused", `${spent} of ${left}`);
  return out;
}
