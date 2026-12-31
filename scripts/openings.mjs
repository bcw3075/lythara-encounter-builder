/* Where a shooter with nobody in sight could step out to and have a clear shot (0.87.3). Worked out only from the squares it believes its foes are on
   (heard, pointed out, or where it last saw them) and from the map's walls. Pure: no Foundry here. */
const feet = (a, b) => { const dx = Math.abs(a[0] - b[0]), dy = Math.abs(a[1] - b[1]), d = Math.min(dx, dy); return 5 * (Math.max(dx, dy) + Math.floor(d / 2)); };
/** How many squares it is told of, and how many good ones are looked for before the search stops. */
export const OPEN_MAX = 4, OPEN_FOUND = 8;
/** The longest shot this creature has, in feet: its Strikes with a range (in hand or not), else `spell` when it casts; 0 when it can't shoot. */
export const shotRange = (strikes = [], spell = 0) => Math.max(0, spell, ...strikes.filter(s => "range" in s && s.shotsLeft !== 0).map(s => Number(s.maxRange) || Number(s.range) * 6 || 0));
/** me: { square, size, speed, canMove, canStep, range }, foes: [{ label, square, size, guess }], world: { step(from, to), route(from, to) → { ok, cost },
    sees(square, foe), tucked(square) }. guess: known only from where it was last seen, so no shot can be planned at it
    before it is seen again. Returns [{ to, by, feet, shot, guess, tucked, near }] (a Step first, then those beside something to hide behind, then the
    shortest way), or null when there is none or nothing to look for. */
export function openings({ me, foes = [], world }) {
  if (!me.canMove || !(me.range > 0)) return null;
  foes = foes.filter(f => !world.sees(me.square, f)); if (!foes.length) return null;   /* one it has a line to and still doesn't see hides, or stands in the dark: another square changes nothing */
  const n = Math.floor((me.speed || 0) / 5), [x, y] = me.square, found = [];
  for (let r = 1; r <= n && found.length < OPEN_FOUND; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || feet([0, 0], [dx, dy]) > me.speed) continue;
    const to = [x + dx, y + dy], shot = foes.filter(f => feet(to, f.square) <= me.range && world.sees(to, f)), sure = shot.filter(f => !f.guess), last = shot.filter(f => f.guess); if (!shot.length) continue;
    const s = r === 1 && me.canStep ? world.step(me.square, to) : null, step = !!s?.ok && (s.cost ?? 5) <= 5, m = step ? s : world.route(me.square, to);
    if (!m?.ok || !(m.cost <= me.speed)) continue;
    found.push({ to, by: step ? "step" : "stride", feet: m.cost, ...(sure.length ? { shot: sure.map(f => f.label) } : {}), ...(last.length ? { guess: last.map(f => f.label) } : {}), ...(world.tucked?.(to) ? { tucked: true } : {}), near: Math.min(...foes.map(f => feet(to, f.square))) }); }
  const rank = o => (o.by === "step" ? 0 : 2) + (o.tucked ? 0 : 1);
  return found.length ? found.sort((a, b) => rank(a) - rank(b) || a.feet - b.feet || (b.shot?.length ?? 0) - (a.shot?.length ?? 0) || b.near - a.near).slice(0, OPEN_MAX) : null;
}
