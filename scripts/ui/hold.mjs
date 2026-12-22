/* A window that redraws itself while it is being used loses what the person was doing: a button replaced between press and release never gets its click,
   an open list closes, and a box being typed in loses its focus (0.67.2). Two things for every window that swaps its whole HTML:
   - `watchPress`: a press inside the window, or an open list, holds redraws until it ends; the redraw then happens at once.
   - `keepField`: the box in use keeps its focus, its caret and what was typed in it across a redraw. */
const LIST_MS = 20000;   /* a list opened and closed again on the same choice says nothing to the page, so it holds redraws this long at most */
const ENDS = ["pointerup", "pointercancel", "blur"];
/** Watches presses and lists in `app`'s window. release() runs when a hold ends. Call it when the window is first drawn. */
export function watchPress(app, release) {
  const root = app.element; app._pressing = false; app._listOpen = null;
  const freeList = () => { if (!app._listOpen) return; clearTimeout(app._listOpen); app._listOpen = null; setTimeout(release, 0); };
  const openList = () => { app._listOpen = setTimeout(() => { app._listOpen = null; release(); }, LIST_MS); };
  root.addEventListener("pointerdown", ev => {
    const list = ev.target.closest?.("select");
    if (list) { if (app._listOpen) freeList(); else if (!list.disabled) openList(); return; }   /* a second press on an open list closes it */
    if (ev.button !== 0) return;   /* a right press may never be answered by a release */
    app._pressing = true; const win = ev.target.ownerDocument.defaultView ?? window;   /* a window moved out to a browser window of its own is released there */
    const up = ev2 => { if (ev2.type === "blur" && ev2.target !== win) return; for (const k of ENDS) win.removeEventListener(k, up, true); setTimeout(() => { app._pressing = false; release(); }, 0); };   /* after the click itself */
    for (const k of ENDS) win.addEventListener(k, up, true);
  }, true);
  for (const k of ["change", "focusout"]) root.addEventListener(k, ev => { if (ev.target.tagName === "SELECT") freeList(); });
  root.addEventListener("keydown", ev => { if (ev.target.tagName !== "SELECT") return; if (["Escape", "Enter"].includes(ev.key)) freeList(); else if (ev.key === " " && !app._listOpen) openList(); }, true);
}
/** Is a press or an open list holding redraws? */
export const isHeld = app => !!(app._pressing || app._listOpen);
/** Waits out a press, for a window that was already drawing itself when it began. */
export const letGo = async app => { while (app.rendered && isHeld(app)) await new Promise(r => setTimeout(r, 30)); };
/** An ApplicationV2 window whose redraws wait while a press or a list is open in it. */
export const Held = Base => class extends Base {
  render(...args) { if (this.rendered && isHeld(this)) { this._waiting = true; return Promise.resolve(this); } return super.render(...args); }
  async _onFirstRender(context, options) { await super._onFirstRender?.(context, options); this._waiting = false; watchPress(this, () => { if (this._waiting && !isHeld(this)) { this._waiting = false; if (this.rendered) this.render(); } }); }
};
/** Runs draw(), which replaces what is in `root`, and gives the box in use its focus, caret and unread text back. A box is found again by its row and name. */
export function keepField(root, draw) {
  const el = root.ownerDocument.activeElement, keyOf = x => x.name || x.dataset?.action || "", used = el && root.contains(el) && keyOf(el) ? el : null, box = used && ["INPUT", "TEXTAREA"].includes(used.tagName) && !["checkbox", "radio"].includes(used.type);
  const rowOf = x => x.closest("[data-row]")?.dataset.row ?? "", now = used && { key: keyOf(used), tag: used.tagName, row: rowOf(used), value: used.value, typed: box && used.value !== used.defaultValue };
  let caret = null; if (box) try { caret = [used.selectionStart, used.selectionEnd]; } catch { caret = null; }
  draw(); if (!now) return;
  const next = [...root.querySelectorAll(now.tag)].find(x => keyOf(x) === now.key && rowOf(x) === now.row); if (!next || next.disabled) return;
  if (now.typed) next.value = now.value;
  next.focus({ preventScroll: true });
  if (caret && Number.isInteger(caret[0])) try { next.setSelectionRange(...caret); } catch { /* a number box has no caret to set */ } else if (box && !now.typed) next.select();   /* a number box has no caret: as Tab left it, all of it selected */
}
