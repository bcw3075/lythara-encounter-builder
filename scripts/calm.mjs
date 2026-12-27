/* Quiet saves (0.78.1, ER-3). The fight's record is saved about 25 times in a monster's turn, and at every change to a fight PF2e works out every
   combatant's sheet again (`EncounterPF2e#_onUpdate` calls `resetActors`), on every page at the table: 50 of the 70 to 85 milliseconds a save took with
   five creatures, more with a whole party. A save that touches only this module's own notes changes nothing a sheet reads, so that part is left out. */
const ID = "lythara-encounter-builder";

/** Is a change to a fight nothing but this module's own notes? changed: the update as Foundry hands it to `_onUpdate`. */
export function onlyOurs(changed) {
  const keys = Object.keys(changed ?? {}).filter(k => k !== "_id" && k !== "_stats"), scopes = Object.keys(changed?.flags ?? {});
  return keys.length === 1 && keys[0] === "flags" && scopes.length > 0 && scopes.every(s => s === ID || s === `-=${ID}`);
}
let own = null;   /* the fight whose own notes are being taken in */
/** Around PF2e's `_onUpdate`: `resetActors` is called inside it, before it returns. */
export function onUpdateWrap(wrapped, changed, ...rest) {
  const was = own; own = onlyOurs(changed) ? this : null;
  try { return wrapped(changed, ...rest); } finally { own = was; }
}
export function resetWrap(wrapped, ...args) { return own && own === this ? Promise.resolve() : wrapped(...args); }
/** Set both up (main.mjs, at ready). Without libWrapper, or when either is refused, everything stays PF2e's. */
export function calmSaves(lib = globalThis.libWrapper) {
  if (!lib) return false;
  try {
    lib.register(ID, "CONFIG.Combat.documentClass.prototype.resetActors", resetWrap, "MIXED");
    lib.register(ID, "CONFIG.Combat.documentClass.prototype._onUpdate", onUpdateWrap, "WRAPPER"); return true;
  } catch (e) { console.warn(`${ID} | quiet saves`, e); return false; }
}
