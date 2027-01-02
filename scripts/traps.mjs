/* The traps a monster's own side has laid (0.87.0). A trap is a region the GM's map names "Trap: ..."; it belongs to the encounter whose notes hold one of
   the same kind ("Trap: ..." in the title) on one of its squares. Pure: no Foundry here. */

export const TRAP_NAME = /^\s*trap\s*[:\-–]\s*/i;
/** How far off a trap is still worth telling (feet), and how many at most. */
export const TRAP_FEET = 60, TRAPS_MAX = 8;
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const feet = (a, b) => { const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]), d = Math.min(dx, dy); return 5 * (Math.max(dx, dy) + Math.floor(d / 2)); };

/** Which traps stand, from the scene's trap regions and the encounter's notes. regions: [{ name, squares }], notes: [{ title, at }].
    Only what the map marks stands, so one the GM deletes is gone for the monsters too. A note tied to a place by name, with no square, is matched by its title.
    Returns [{ what, does, squares }]: `does` is what stands in brackets at the end of the region's name. */
export function trapsOf({ regions = [], notes = [] } = {}) {
  const own = notes.filter(n => TRAP_NAME.test(n.title ?? "")), laid = regions.filter(r => TRAP_NAME.test(r.name ?? "") && r.squares?.length);
  const row = (name, squares) => { const s = String(name).replace(TRAP_NAME, "").trim(), m = s.match(/^(.*?)\s*\(([^()]*)\)\s*$/); return { what: (m ? m[1] : s) || "a trap", ...(m?.[2] && !/\bDC\b|\d/i.test(m[2]) ? { does: m[2] } : {}), squares }; };
  const bare = s => String(s).replace(TRAP_NAME, "").trim().toLowerCase(), its = (n, r) => Array.isArray(n.at) ? r.squares.some(q => same(q, n.at)) : bare(n.title) && bare(r.name).startsWith(bare(n.title));
  return laid.filter(r => own.some(n => its(n, r))).map(r => row(r.name, r.squares));
}
/** What one monster is told: the nearest first, each with its squares (a full rectangle as its two corners) and how far off it is; null when there is none near. */
export function trapsView(square, traps = []) {
  const near = traps.map(t => ({ t, ft: Math.min(...t.squares.map(q => feet(square, q))) })).filter(x => x.ft <= TRAP_FEET).sort((a, b) => a.ft - b.ft).slice(0, TRAPS_MAX);
  return near.length ? near.map(({ t, ft }) => { const xs = t.squares.map(q => q[0]), ys = t.squares.map(q => q[1]), lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)], full = (hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) === t.squares.length;
    return { what: t.what, ...(t.does ? { does: t.does } : {}), ...(t.squares.length === 1 ? { square: lo } : full ? { from: lo, to: hi } : { squares: t.squares.slice(0, 40) }), feet: ft }; }) : null;
}
/** Would a creature of this size, its top-left square here, stand on one of them? */
export const onTrap = (traps, [x, y], size = 1) => traps.some(t => t.squares.some(q => q[0] >= x && q[0] < x + size && q[1] >= y && q[1] < y + size));
