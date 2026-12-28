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
/* 0.79.0: the same `_onUpdate` looks for expired effects every time (`effectTracker.refresh`), and never waits for their deletion. A save of ours just after a turn change
   found the same expired effect still there and deleted it again: a red "Item ... does not exist!" for each. Our own notes make nothing expire, so that look is left out
   too, for the length of this one call; the tracker is given back as it was. */
function quietTracker() {
  const t = globalThis.game?.pf2e?.effectTracker, real = t?.refresh; if (typeof real !== "function") return () => {};
  const mine = Object.getOwnPropertyDescriptor(t, "refresh"); try { t.refresh = (...args) => own ? Promise.resolve() : real.apply(t, args); } catch { return () => {}; }
  return () => { if (mine) Object.defineProperty(t, "refresh", mine); else delete t.refresh; };
}
/** Around PF2e's `_onUpdate`: `resetActors` and the effect tracker's `refresh` are called inside it, before it returns. */
export function onUpdateWrap(wrapped, changed, ...rest) {
  const was = own; own = onlyOurs(changed) ? this : null; const back = own ? quietTracker() : null;
  try { return wrapped(changed, ...rest); } finally { own = was; back?.(); }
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
