/* PF2e Visioner's automatic visibility and the Runner. 0.87.4 and 0.87.5 (Rhea, 2026-12-31, card "Yes, build and test the fix") put right what it reckoned
   wrong: an edge with one of the two raised, pairs past 100 ft, two quick moves, a Take Cover that froze sight, a light that walks. Its author mended all of them
   in 8.18.6 from our reports (#310 to #314), so those are gone from here (0.87.7; Rhea, 2026-12-31: "I'd rather them be fixed than have to patch them").
   What is left, where it reckons, on every page, so the players' rolls and the monsters' agree with what the screens show. docs/features/sight-mend.md.
   1) Past an edge a hero could see a monster that "couldn't see" the hero, or the other way round (9 in 100 pairs among trees): each way tests other
      points. A hero and a monster have one line between them: the hero's, which is what the player's screen draws and what the monsters are told.
   2) An ambush out of a darkness too far off to be heard: its Stealth initiative takes "hidden" for enough to hide (#316), but not "undetected".
   Nothing else is touched there: light, senses, and every Hide, Sneak, Seek or GM's result go on as Visioner has them. */
import { ID } from "./builder.mjs";
export const VISIONER = "pf2e-visioner";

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

/** What a creature may slip in from: whoever can't be seen from where the watcher stands (darkness, a wall) meets the need for cover or concealment as well
    as one in dim light does. Visioner asks for "concealed" or, since 8.18.6, "hidden"; one too far off to be heard is "undetected", and the start of the fight
    made it "observed" in the dark (run with 8.18.6, 2027-01-01, 65 and 100 ft, hearing 60 ft).
    `state(observer, stealther)` is Visioner's word for the pair. */
export function mendedAmbush(orig, { on, state }) {
  return function (observer, stealther, ...rest) {
    const said = orig.call(this, observer, stealther, ...rest);
    try { return said && !said.hasConcealment && on() && ["hidden", "undetected", "unnoticed"].includes(state(observer, stealther)) ? { ...said, hasConcealment: true } : said; } catch { return said; }
  };
}

/** Every light a token carries, where it is and how far it reaches, in one line of text: when it changes, everybody's view may have. */
export const lightsLine = toks => toks.filter(t => t.light?.bright > 0 || t.light?.dim > 0).map(t => { const p = t._source ?? t; return [t.id, p.x, p.y, p.elevation ?? 0, t.light.bright, t.light.dim, t.light.angle ?? 360, (t.light.angle ?? 360) < 360 ? p.rotation ?? 0 : 0, t.hidden ? 1 : 0].join(","); }).sort().join(";");

const get = (id, key) => { try { return game.settings.get(id, key); } catch { return undefined; } };
const on = () => get(ID, "mendSight") !== false && get(VISIONER, "autoVisibilityEnabled") === true;
let done = null;
/** Put both in place once. Visioner's files are inside it, not its public API: if they have moved or changed, nothing is touched and the console says so. */
export function mendSight() {
  return done ??= (async () => {
    if (!game.modules.get(VISIONER)?.active) return false;
    const at = p => import(foundry.utils.getRoute(`modules/${VISIONER}/scripts/${p}`));   /* the address Visioner loads them from, so the same classes */
    try {
      const [va, ledge, peek] = await Promise.all([at("visibility/auto-visibility/VisionAnalyzer.js"), at("cover/ledge/ledge-walls.js").catch(() => null), at("services/Peek/PeekRegistry.js").catch(() => null)]);
      const V = va.VisionAnalyzer?.prototype;
      if (typeof V?.hasLineOfSight !== "function") throw new Error("Visioner's parts have changed");
      const plain = () => !game.modules.get("wall-height")?.active && !ledge?.getSceneLedgeWalls?.().length;
      const party = t => t?.actor?.alliance === "party", peeks = t => !!peek?.peekRegistry?.get?.(t.document.id), hit = (a, b) => !!CONFIG.Canvas.polygonBackends.sight.testCollision(a.center, b.center, { type: "sight", mode: "any" });
      V.hasLineOfSight = sharedLos(V.hasLineOfSight, { on, heroSeen: (a, b) => party(b) && !party(a), oneWay: (a, b) => !plain() || peeks(a) || peeks(b) || hit(a, b) !== hit(b, a) });
      const amb = (await at("services/EncounterStealthInitiativeService.js").catch(() => null))?.encounterStealthInitiativeService;   /* 0.87.5 */
      if (typeof amb?._getEncounterPrerequisiteProfile === "function") amb._getEncounterPrerequisiteProfile = mendedAmbush(amb._getEncounterPrerequisiteProfile, { on, state: (a, b) => game.modules.get(VISIONER).api?.getVisibility?.(a.document.id, b.document.id) });
      else console.warn(`${ID} | Visioner's Stealth initiative has moved: an ambush out of a far darkness goes on as Visioner has it`);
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
   Visioner itself asks everybody again once a carried light has come to rest (8.18.6). Here only: when that is, so a monster's turn waits for it, and that
   stored hiding is looked at again in the new light. */
const STILL = 300; let line = null, wanted = null, lookAt = null, looking = Promise.resolve(), asked = 0, free = null;
const still = async () => { for (const t of canvas.tokens?.placeables ?? []) if (t.document.light?.dim > 0 || t.document.light?.bright > 0) await Promise.race([t.movementAnimationPromise ?? null, new Promise(r => setTimeout(r, 6000))]); };
/** Something that can carry, light, move or put out a light changed. `then()` runs once it has come to rest. */
export function watchLights(then) {
  if (!game.user?.isGM || !canvas?.ready || !on()) return;
  const now = lightsLine(canvas.scene.tokens.contents); if (now === (free ? wanted : line)) return;   /* nothing new, or already being seen to */
  wanted = now;
  clearTimeout(lookAt); const mine = ++asked; if (!free) looking = new Promise(r => { free = r; });
  lookAt = setTimeout(async () => {
    try { await still(); await new Promise(r => setTimeout(r, STILL));
      if (mine !== asked) return;   /* it moved on meanwhile: that one's own turn does the asking */
      line = lightsLine(canvas.scene.tokens.contents); await new Promise(r => setTimeout(r, STILL)); then?.();   /* time for Visioner's own reckoning */
    } catch (e) { console.warn(`${ID} | a light that moved`, e); } finally { if (mine === asked) { free?.(); free = null; } }
  }, 50);
}
/** A new map: its lights as they stand are what Visioner starts from. */
export const lightsAsTheyAre = () => { line = wanted = canvas?.scene ? lightsLine(canvas.scene.tokens.contents) : null; };
/** Until a light that has just moved has been taken in by everybody (at once when none has). */
export const lightsDone = () => looking;
