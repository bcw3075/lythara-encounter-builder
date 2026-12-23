/* The floors of a scene (0.68.2). Foundry 14 keeps a building's floors as the scene's levels: each wall, region and drawing names the levels it is on
   (none named: all of them), a token stands on one, and heights count from the scene's own zero, so someone on an upper floor stands at 10 or 20 ft.
   A monster's turn reads its own floor only: that floor's walls and regions, the creatures on it, and heights above its boards. Duck-typed on Foundry's
   documents, so it is unit tested without them. On a scene with one level or none, everything here answers as before levels: no floor (null), every wall,
   base 0. */

/** Does this scene have several floors? */
export const severalFloors = scene => (scene?.levels?.size ?? 0) > 1;
/** The floor a token stands on (a Level document), or null on a scene with only one. */
export function levelOf(tok) {
  const scene = tok?.parent; if (!severalFloors(scene)) return null;
  return scene.levels.get(tok._source?.level ?? tok.level) ?? scene.initialLevel ?? null;
}
/** Where a floor's ground is, in feet: what a creature standing on it has as its elevation. */
export const baseOfLevel = lv => { const e = lv?.elevation; if (!e) return 0; const b = Number(e.base ?? e.bottom); return Number.isFinite(b) ? b : 0; };
export const baseOf = tok => baseOfLevel(levelOf(tok));
/** Is this wall, region or drawing on the floor? Everything is on floor null; one that names no levels is on every floor. */
export const onLevel = (doc, lv) => !lv || !doc?.levels?.size || doc.levels.has(lv.id);
const list = c => c?.contents ?? [...(c ?? [])];
export const wallsOn = (scene, lv = null) => list(scene.walls).filter(w => onLevel(w, lv));
export const regionsOn = (scene, lv = null) => list(scene.regions).filter(r => onLevel(r, lv));
/** For a document the module makes: the levels it goes on ([]: all). */
export const levelIds = lv => lv ? [lv.id] : [];

/** Do two tokens stand on the same floor? */
export function sameFloor(a, b) { const x = levelOf(a), y = levelOf(b); return !x || !y || x.id === y.id; }
/** Can someone standing where `from` stands look onto the floor `to` stands on, right where it stands? Its own floor always; another only when Foundry
    shows that floor from this one (a castle's wall walk shows the yard below) and no floor or roof (a surface that hides what is under it) lies over the
    lower creature. It says nothing of walls, light or senses. The other way (up from the yard) Foundry shows nothing, so neither does this. */
export function seesFloor(from, to) {
  const mine = levelOf(from), theirs = levelOf(to); if (!mine || !theirs || mine.id === theirs.id) return true;
  if (!mine.visibility?.levels?.has?.(theirs.id)) return false;
  return !roofOver(from.parent, to, Number(from.elevation) || 0);
}
/** Do their floors meet, looked at from either side? */
export const floorsMeet = (a, b) => seesFloor(a, b) || seesFloor(b, a);
/** Of two tokens whose floors meet, the floor whose walls stand between them: the one that shows the other. */
export const wallsBetween = (a, b) => seesFloor(a, b) ? levelOf(a) : levelOf(b);
function roofOver(scene, low, height) {
  let tops; try { tops = scene.getSurfaces?.({ culling: true }) ?? []; } catch { return false; }
  const foot = Number(low.elevation) || 0, px = scene.grid.size, at = { x: low.x + (Number(low.width) || 1) * px / 2, y: low.y + (Number(low.height) || 1) * px / 2 };
  return [...tops].some(s => s.elevation > foot && s.elevation <= height && !!s.region?.polygonTree?.testPoint?.(at));
}

/** How far above its floor's ground a token is, in feet (0 on it, and below it). */
export const heightUp = tok => Math.max(0, Math.round((Number(tok?.elevation) || 0) - baseOf(tok)));
/** Its height for distances between creatures, on the scene's own scale: PF2e counts the vertical gap when two stand at different elevations. */
export const elevUp = tok => baseOf(tok) + heightUp(tok);
/** A creature's height as another one sees it, from the ground of that one's floor: below 0 for one on a lower floor. */
export const heightFrom = (tok, me) => elevUp(tok) - baseOf(me);
/** The same for a point of a token's move (its elevation there). */
export const elevAt = (tok, elevation) => severalFloors(tok?.parent) ? Math.round(Number(elevation) || 0) : Math.max(0, Math.round(Number(elevation) || 0));
