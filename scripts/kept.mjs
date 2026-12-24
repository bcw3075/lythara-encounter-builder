/* Changes to a fight's record that Foundry didn't take (0.75.0). A turn reads its own record to know what is done, so a change that was refused, or dropped
   without a word, made a finished stage look undone: the attack was rolled twice, the damage dealt twice. fight.mjs `write` keeps such a change on the
   runner's page, reads the record as if it were stored, and sends it before the next one. Pure. */
import { keepManualTurns } from "./turn.mjs";
const plain = v => !!v && typeof v === "object" && !Array.isArray(v);
function put(at, key, v) {
  if (plain(v) && "__$OPERATOR$__" in v) { if (v.__$OPERATOR$__ === "ForcedDeletion") delete at[key]; else at[key] = v.value; return; }
  if (!plain(v)) { at[key] = v; return; }
  at[key] = plain(at[key]) ? { ...at[key] } : {}; for (const [k, x] of Object.entries(v)) put(at[key], k, x);
}
/** A change by paths, with one written to a request under its own id (`requests.r`: { state, log }) spread by the request's keys, so `keepManualTurns`
    can leave its state out. A whole new request (it names its combatant) stays whole. */
export const apart = change => Object.fromEntries(Object.entries(change ?? {}).flatMap(([k, v]) =>
  /^requests\.[^.]+$/.test(k) && plain(v) && !("combatantId" in v) && Object.getPrototypeOf(v) === Object.prototype ? Object.entries(v).map(([x, y]) => [`${k}.${x}`, y]) : [[k, v]]));
/** The record with the changes waiting laid over it, in order, as Foundry would merge them; what is given stays untouched. Play it myself, pressed
    meanwhile, wins over a state still waiting. */
export function overlaid(stored, waiting) {
  let out = stored;
  for (const change of waiting ?? []) {
    out = { ...out };
    /* read as they go over the wire: Foundry's own "replace" and "delete" wrappers show what they are only there */
    for (const [path, v] of Object.entries(JSON.parse(JSON.stringify(keepManualTurns(out.requests, change))))) {
      const keys = path.split("."); let at = out;
      for (const k of keys.slice(0, -1)) { at[k] = plain(at[k]) ? { ...at[k] } : {}; at = at[k]; }
      put(at, keys.at(-1), v);
    }
  }
  return out;
}
