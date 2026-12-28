/* WHICH PICKS OF A WRITTEN NATURE ARE PLAYED: the counter behind natures/played.mjs. A mark stands in the brain at each place where a pick decides something: not where its number is read, but where the turn, the target or the way out is another for it.
   Off unless somebody starts it, and it changes nothing either way: it writes down, and no mind may read it. */
import { st } from "../engine.mjs";

let tally = null;
/** Starts counting: { "field|value": { n, who: { a creature's name: n } } }; null stops it. */
export const count = into => { tally = into; };
/** Pick `value` of `field` decides something for creature i (value left out: whatever it picked, for a field that holds one). Nothing is noted of a creature without a nature of its own file, nor of a value it hasn't picked. */
export function mark(i, field, value) {
  if (tally === null) return; const c = st.card[i], p = c.nature?.picks?.[field]; if (p === undefined) return; if (value === undefined) value = p; if (Array.isArray(p) ? !p.some(x => (x.is ?? x) === value) : p !== value) return;
  const r = tally[`${field}|${value}`] ??= { n: 0, who: {} }; r.n++; r.who[c.name] = (r.who[c.name] ?? 0) + 1;
}
