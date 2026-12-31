/* 0.87.4 (Rhea, 2026-12-31, card "Yes, build and test the fix"): three mistakes of PF2e Visioner's automatic visibility put right where it reckons, on
   every page, so the players' rolls and the monsters' agree with what the screens show. docs/features/sight-mend.md.
   1) Past an edge, with one of the two raised (a lookout up a tree, a foe on a roof), it called a creature hidden that Foundry shows: it trusts
      Foundry's picture only for two whose heights overlap. Asked again here with the target's height drawn out to reach the watcher's, which changes
      that one test and nothing else.
   2) A pair more than 100 ft apart was never worked out and kept its old answer. The reach becomes the whole scene.
   3) Past an edge a hero could see a monster that "couldn't see" the hero, or the other way round (9 in 100 pairs among trees): each way tests other
      points. A hero and a monster have one line between them: the hero's, which is what the player's screen draws and what the monsters are told.
   Nothing else is touched there: light, senses, and every Hide, Sneak, Seek or GM's result go on as Visioner has them.
   0.87.5 adds an ambush out of full darkness (`mendedAmbush`), a light that walks (`watchLights`) and sight that stood still for whoever Took Cover (`mendedHeld`). */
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

/** What a creature may slip in from: whoever can't be seen from where the watcher stands (darkness, a wall) meets the need for cover or concealment as well
    as one in dim light does. Visioner's Stealth initiative asked for "concealed" alone, so an ambush out of full darkness was "observed" by everyone.
    `state(observer, stealther)` is Visioner's word for the pair. */
export function mendedAmbush(orig, { on, state }) {
  return function (observer, stealther, ...rest) {
    const said = orig.call(this, observer, stealther, ...rest);
    try { return said && !said.hasConcealment && on() && ["hidden", "undetected", "unnoticed"].includes(state(observer, stealther)) ? { ...said, hasConcealment: true } : said; } catch { return said; }
  };
}

/** Where a token is headed, by the token's own record. A second move begun while the first was still being walked (two taps of an arrow key, 2026-12-31) left
    Visioner believing the first one's end; it then waited for a walk that was over, and nobody's sight on the whole map was worked out again until that
    token moved once more. `own` is the record. */
export function mendedDestination(said, own, on) {
  return said && own && on() && Number.isFinite(own.x) && Number.isFinite(own.y) && (said.x !== own.x || said.y !== own.y || (own.elevation ?? 0) !== (said.elevation ?? 0)) ? { ...said, x: own.x, y: own.y, elevation: own.elevation ?? 0 } : said;
}

/** Visioner keeps a Take Cover as a result on the hider that says something of its cover and nothing of its sight. Is this one? */
export const coverAlone = f => !!f && f.coverOnly === true && (f.state == null || f.state === "avs");
/** Its batch read such a result as "observed", held it for the GM's word and worked nothing out for the pair again: whoever Took Cover stayed seen through a
    wall or the dark until the cover was taken away (seen 2026-12-31). Here it is no word on sight, so the pair is worked out. `flag(a, b)`: b's result from a. */
export function mendedHeld(orig, { on, flag }) {
  return function (aId, bId, a, b, ...rest) {
    try { if (on() && coverAlone(flag(a, b))) return null; } catch { /* as it has it */ }
    return orig.call(this, aId, bId, a, b, ...rest);
  };
}
/** ... and the answer is written: Visioner's own writing leaves those pairs out by the same reading. What it left is written the way it writes the rest;
    nothing when a newer batch or its switch has stopped this one. */
export function mendedApply(orig, { on, auto, flag }) {
  return async function (batch, options = {}, ...rest) {
    const gen = this._batchGeneration, n = await orig.call(this, batch, options, ...rest);
    try {
      if (!on() || !auto() || gen !== this._batchGeneration || !Array.isArray(batch?.updates)) return n;
      const done = new Set(batch.appliedUpdates ?? []), by = new Map();
      for (const u of batch.updates) {
        const id = u?.target?.document?.id;
        if (!id || !u.observer?.document?.id || !u.visibility || u.forceEphemeralOnly || u.forceDetectionSyncOnly || done.has(u) || !coverAlone(flag(u.observer, u.target))) continue;
        if (!by.has(u.observer)) by.set(u.observer, new Map());
        by.get(u.observer).set(id, u);   /* the last word on a pair, as Visioner takes it */
      }
      let more = 0;
      for (const [who, us] of by) {
        const was = this.visibilityMapService.getVisibilityMap(who) ?? {}, news = [...us].filter(([id, u]) => (was[id] ?? "observed") !== u.visibility);
        if (!news.length) continue;
        const meta = Object.fromEntries(news.filter(([, u]) => u.profileMetadata).map(([id, u]) => [id, u.profileMetadata]));
        await this.visibilityMapService.setVisibilityMap(who, { ...was, ...Object.fromEntries(news.map(([id, u]) => [id, u.visibility])) }, { ...(options.suppressVisibilityMapRender === true ? { suppressRender: true, preserveObserved: true } : {}), ...(Object.keys(meta).length ? { profileMetadataByTargetId: meta } : {}) });
        (batch.appliedUpdates ??= []).push(...news.map(([, u]) => u)); more += news.length;
      }
      return (Number(n) || 0) + more;
    } catch (e) { console.warn(`${ID} | who sees a creature in cover`, e); return n; }
  };
}

/** Every light a token carries, where it is and how far it reaches, in one line of text: when it changes, everybody's view may have. */
export const lightsLine = toks => toks.filter(t => t.light?.bright > 0 || t.light?.dim > 0).map(t => { const p = t._source ?? t; return [t.id, p.x, p.y, p.elevation ?? 0, t.light.bright, t.light.dim, t.light.angle ?? 360, (t.light.angle ?? 360) < 360 ? p.rotation ?? 0 : 0, t.hidden ? 1 : 0].join(","); }).sort().join(";");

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
      const P = (await at("visibility/auto-visibility/core/PositionManager.js").catch(() => null))?.PositionManager?.prototype;   /* 0.87.5 */
      if (typeof P?.storeUpdatedTokenDoc === "function" && typeof P.getUpdatedTokenDoc === "function") {
        const keep = P.storeUpdatedTokenDoc, tell = P.getUpdatedTokenDoc, own = id => canvas?.scene?.tokens?.get(id)?._source;
        P.storeUpdatedTokenDoc = function (id, said, ...rest) { return keep.call(this, id, mendedDestination(said, own(id), on), ...rest); };
        P.getUpdatedTokenDoc = function (id, ...rest) { const said = tell.call(this, id, ...rest), mended = mendedDestination(said, own(id), on); if (mended !== said) keep.call(this, id, mended); return mended; };
      } else console.warn(`${ID} | Visioner's list of moves has changed: two moves in a row may leave its sight standing still`);
      const amb = (await at("services/EncounterStealthInitiativeService.js").catch(() => null))?.encounterStealthInitiativeService;   /* 0.87.5 */
      if (typeof amb?._getEncounterPrerequisiteProfile === "function") amb._getEncounterPrerequisiteProfile = mendedAmbush(amb._getEncounterPrerequisiteProfile, { on, state: (a, b) => game.modules.get(VISIONER).api?.getVisibility?.(a.document.id, b.document.id) });
      else console.warn(`${ID} | Visioner's Stealth initiative has moved: an ambush out of darkness goes on as Visioner has it`);
      const [H, O] = await Promise.all([at("visibility/auto-visibility/core/OverrideBatchCache.js").then(m => m.OverrideBatchCache?.prototype, () => null), at("visibility/auto-visibility/core/BatchOrchestrator.js").then(m => m.BatchOrchestrator?.prototype, () => null)]);   /* 0.87.5 */
      if (typeof H?.getOverrideState === "function" && typeof O?._applyBatchResults === "function") {
        const flag = (a, b) => b?.document?.getFlag?.(VISIONER, `avs-override-from-${a?.document?.id}`);
        H.getOverrideState = mendedHeld(H.getOverrideState, { on, flag });
        O._applyBatchResults = mendedApply(O._applyBatchResults, { on, auto: on, flag });
      } else console.warn(`${ID} | Visioner's Take Cover results have moved: whoever Takes Cover may stay seen until the cover ends`);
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

/* ---------- a light that walks (0.87.5) ----------
   A torch in the hand or Light on a creature: when it moves, or is lit or put out, Visioner works out the carrier's own pairs and leaves everybody
   else with the answer from before (16 of 80 pairs wrong after a walk, 2026-12-31). So once the light stands still, all of them are asked again.
   Every GM's page watches; `resee` picks the one that reckons. */
const STILL = 300; let line = null, wanted = null, lookAt = null, looking = Promise.resolve(), asked = 0, free = null;
const still = async () => { for (const t of canvas.tokens?.placeables ?? []) if (t.document.light?.dim > 0 || t.document.light?.bright > 0) await Promise.race([t.movementAnimationPromise ?? null, new Promise(r => setTimeout(r, 6000))]); };
/** Something that can carry, light, move or put out a light changed. `then()` runs once everybody has been asked again. */
export function watchLights(then) {
  if (!game.user?.isGM || !canvas?.ready || !on()) return;
  const now = lightsLine(canvas.scene.tokens.contents); if (now === (free ? wanted : line)) return;   /* nothing new, or already being seen to */
  wanted = now;
  clearTimeout(lookAt); const mine = ++asked; if (!free) looking = new Promise(r => { free = r; });
  lookAt = setTimeout(async () => {
    try { await still(); await new Promise(r => setTimeout(r, STILL));
      if (mine !== asked) return;   /* it moved on meanwhile: that one's own turn does the asking */
      line = lightsLine(canvas.scene.tokens.contents); await resee(); await new Promise(r => setTimeout(r, STILL)); then?.();   /* Visioner answers before its reckoning is done */
    } catch (e) { console.warn(`${ID} | a light that moved`, e); } finally { if (mine === asked) { free?.(); free = null; } }
  }, 50);
}
/** A new map: its lights as they stand are what Visioner starts from. */
export const lightsAsTheyAre = () => { line = wanted = canvas?.scene ? lightsLine(canvas.scene.tokens.contents) : null; };
/** Until a light that has just moved has been taken in by everybody (at once when none has). */
export const lightsDone = () => looking;
