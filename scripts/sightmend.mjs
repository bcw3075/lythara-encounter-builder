/* 0.87.4 (Rhea, 2026-12-31, card "Yes, build and test the fix"): three mistakes of PF2e Visioner's automatic visibility put right where it reckons, on
   every page, so the players' rolls and the monsters' agree with what the screens show. docs/features/sight-mend.md.
   1) Past an edge, with one of the two raised (a lookout up a tree, a foe on a roof), it called a creature hidden that Foundry shows: it trusts
      Foundry's picture only for two whose heights overlap. Asked again here with the target's height drawn out to reach the watcher's, which changes
      that one test and nothing else.
   2) A pair more than 100 ft apart was never worked out and kept its old answer. The reach becomes the whole scene.
   3) Past an edge a hero could see a monster that "couldn't see" the hero, or the other way round (9 in 100 pairs among trees): each way tests other
      points. A hero and a monster have one line between them: the hero's, which is what the player's screen draws and what the monsters are told.
   Nothing else is touched: light, senses, and every Hide, Sneak, Seek or GM's result go on as Visioner has them. */
import { ID } from "./builder.mjs";
export const VISIONER = "pf2e-visioner";

/** do two spans of height ({ bottom, top } in feet) meet? Visioner's own test. */
export const spansMeet = (a, b) => a.bottom <= b.top && b.bottom <= a.top;
/** The height that makes a target standing at `at` reach a watcher standing at `eye`, up or down. */
export const reachHeight = (at, eye) => eye - at;

/** Run `fn` with the target's height drawn out to the watcher's. Only in this page's memory and only while `fn` runs (it never waits), then as before. */
export function drawnOut(watcher, target, fn) {
  const doc = target.document, at = Number(doc.elevation) || 0, eye = Number(watcher.document?.elevation) || 0, flags = doc.flags;
  const had = Object.hasOwn(flags, VISIONER), own = flags[VISIONER];
  try { flags[VISIONER] = { ...(own ?? {}), heightFt: reachHeight(at, eye) }; return fn(); }
  finally { if (had) flags[VISIONER] = own; else delete flags[VISIONER]; }
}

/** Visioner's line of sight with the edge put right. `span(token)` is its own height, `plain()` whether no wall here has a height of its own (then
    height really decides, and its answer stands); two on different levels are left to it as well. */
export function mendedLos(orig, { on, span, plain }) {
  return function hasLineOfSight(observer, target, ...rest) {
    const said = orig.call(this, observer, target, ...rest);
    if (said !== false) return said;
    try {
      const a = observer?.document, b = target?.document;
      if (!a || !b?.flags || a.id === b.id || !on() || (a.level ?? null) !== (b.level ?? null) || spansMeet(span(observer), span(target)) || !plain()) return said;
      return drawnOut(observer, target, () => orig.call(this, observer, target, ...rest));
    } catch { return said; }
  };
}

/** One line between a hero and a monster: what the monster sees of the hero is what the hero sees of the monster. `heroSeen(a, b)`: a monster looks at a
    hero. `oneWay(a, b)`: the middles themselves differ by direction (a one-way wall, a window seen through from near), or one of them peeks: then each way has its own answer. */
export function sharedLos(fn, { on, heroSeen, oneWay }) {
  return function hasLineOfSight(observer, target, ...rest) {
    const said = fn.call(this, observer, target, ...rest);
    if (typeof said !== "boolean") return said;
    try {
      const a = observer?.document, b = target?.document;
      if (!a || !b || a.id === b.id || !on() || (a.level ?? null) !== (b.level ?? null) || !heroSeen(observer, target)) return said;
      const back = fn.call(this, target, observer, ...rest);
      return typeof back !== "boolean" || back === said || oneWay(observer, target) ? said : back;
    } catch { return said; }
  };
}

/** Its batch of pairs, reaching over the whole scene. `reach()` is in feet; nothing (no scene) or less than its own leaves it as it was. */
export function mendedBatch(orig, { on, reach }) {
  const was = new WeakMap();
  return function process(...args) {
    try {
      if (!was.has(this)) was.set(this, this.maxVisibilityDistance);
      const own = was.get(this), far = on() ? reach() : null;
      this.maxVisibilityDistance = far > (own ?? 100) ? far : own;
    } catch { /* its own reach */ }
    return orig.apply(this, args);
  };
}

const get = (id, key) => { try { return game.settings.get(id, key); } catch { return undefined; } };
const on = () => get(ID, "mendSight") !== false && get(VISIONER, "autoVisibilityEnabled") === true;
/** From corner to corner of the scene, in its own feet, and a square over. */
const reach = () => { const d = canvas?.dimensions; return d?.width && d.size ? (Math.hypot(d.width, d.height) / d.size + 1) * (d.distance || 5) : null; };

let done = null;
/** Put both in place once. Visioner's files are inside it, not its public API: if they have moved or changed, nothing is touched and the console says so. */
export function mendSight() {
  return done ??= (async () => {
    if (!game.modules.get(VISIONER)?.active) return false;
    const at = p => import(foundry.utils.getRoute(`modules/${VISIONER}/scripts/${p}`));   /* the address Visioner loads them from, so the same classes */
    try {
      const [va, bp, size, ledge, peek] = await Promise.all([at("visibility/auto-visibility/VisionAnalyzer.js"), at("visibility/auto-visibility/core/BatchProcessor.js"), at("helpers/size-elevation-utils.js"), at("cover/ledge/ledge-walls.js").catch(() => null), at("services/Peek/PeekRegistry.js").catch(() => null)]);
      const V = va.VisionAnalyzer?.prototype, B = bp.BatchProcessor?.prototype, span = size.getTokenVerticalSpanFt;
      if (typeof V?.hasLineOfSight !== "function" || typeof B?.process !== "function" || typeof span !== "function") throw new Error("Visioner's parts have changed");
      const plain = () => !game.modules.get("wall-height")?.active && !ledge?.getSceneLedgeWalls?.().length;
      const party = t => t?.actor?.alliance === "party", peeks = t => !!peek?.peekRegistry?.get?.(t.document.id), hit = (a, b) => !!CONFIG.Canvas.polygonBackends.sight.testCollision(a.center, b.center, { type: "sight", mode: "any" });
      V.hasLineOfSight = sharedLos(mendedLos(V.hasLineOfSight, { on, span, plain }), { on, heroSeen: (a, b) => party(b) && !party(a), oneWay: (a, b) => !plain() || peeks(a) || peeks(b) || hit(a, b) !== hit(b, a) });
      B.process = mendedBatch(B.process, { on, reach });
      if (game.ready) resee();   /* it may have reckoned already */
      return true;
    } catch (e) { console.warn(`${ID} | Visioner's sight isn't put right, it goes on as it is`, e); return false; }
  })();
}
/** Have Visioner work everything out again: on the page that reckons the scene (its own choice among the GMs looking at it, else the active GM's). */
export async function resee() {
  if (!game.user.isGM || get(VISIONER, "autoVisibilityEnabled") !== true) return;
  const at = p => import(foundry.utils.getRoute(`modules/${VISIONER}/scripts/${p}`));
  try {
    const mine = (await at("services/gm-election.js").catch(() => null))?.isCurrentSceneAvsWriter;
    if (!(typeof mine === "function" ? mine() : game.users.activeGM?.id === game.user.id)) return;
    await (await at("api.js")).autoVisibility?.recalculateAll?.(true);
  } catch { /* at its next change */ }
}
