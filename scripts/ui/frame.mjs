/* What every window of the module shares (0.68.0, Rhea's window redesign of 2026-12-22): one look made only of Foundry's own variables, so it follows
   the dark and the light theme, and a place on the screen that each browser remembers (S-1, S-2 and S-9 of the redesign's rules). */
import { ID } from "../builder.mjs";

/* The colours that carry meaning are Foundry's level colours mixed with its own text colour: the plain ones are made for dark panels and can't be read on
   the light theme's parchment. Nothing here is a colour of the module's own. The main button is named here too: Foundry's own light theme draws its
   `bright` button like any other. */
const LOOK = `.leb-ui{--leb-warn:color-mix(in srgb,var(--color-level-warning) 46%,var(--color-text-emphatic));--leb-ok:color-mix(in srgb,var(--color-level-success) 54%,var(--color-text-emphatic));--leb-line:color-mix(in srgb,var(--color-text-primary) 22%,transparent);--leb-tint:color-mix(in srgb,var(--color-text-primary) 8%,transparent);--leb-next:color-mix(in srgb,var(--color-warm-1) 24%,transparent)}
.leb-ui .leb-warn{color:var(--leb-warn)}.leb-ui .leb-ok{color:var(--leb-ok)}.leb-ui .leb-dim{color:var(--color-form-hint)}
.leb-ui p{margin:.25rem 0}.leb-ui .hint{margin:0;font-size:var(--font-size-14);font-style:italic;color:var(--color-form-hint)}.leb-ui p.hint{margin:.25rem 0}.leb-ui .form-group .hint{margin:0}.leb-ui .leb-fields{gap:.5rem}.leb-ui button.bright{text-transform:none;font-weight:bold}
.leb-ui button.bright:not(:disabled){--button-background-color:var(--color-warm-1);--button-border-color:var(--color-cool-5);--button-text-color:var(--color-cool-5);--button-hover-background-color:var(--color-warm-2);--button-hover-border-color:var(--color-warm-3);--button-hover-text-color:var(--color-light-1)}
.leb-ui button:disabled{--button-background-color:transparent;border-color:var(--leb-line)}
.theme-light .leb-ui button:disabled,.leb-ui.theme-light button:disabled{--button-text-color:color-mix(in srgb,var(--color-text-primary) 62%,transparent);color:var(--button-text-color)}
.leb-ui textarea{font-family:inherit}.leb-ui textarea::placeholder,.leb-ui input::placeholder{color:color-mix(in srgb,var(--color-form-hint) 85%,transparent);font-style:italic;opacity:1}
.leb-ui .leb-foot{flex:0 0 auto;display:flex;gap:.5rem;align-items:center;padding:.5rem 1rem;border-top:1px solid var(--leb-line)}.leb-ui .leb-foot button{flex:0 0 auto;width:auto}.leb-ui .leb-foot .leb-gap{flex:1}
.leb-ui .leb-sec{margin:.75rem 0 .375rem;padding:0 0 .125rem;border-bottom:1px solid var(--leb-line);font-family:var(--font-sans);font-size:var(--font-size-16);font-weight:bold;color:var(--color-text-emphatic)}
.leb-ui a[data-action],.leb-ui a[data-do],.leb-ui a[data-party],.leb-ui a[data-nbs]{text-decoration:underline;cursor:var(--cursor-pointer)}.chat-message.leb-h-flash{outline:2px solid var(--color-level-warning)}`;
/** Show a card in chat: scroll the log to it and flash it; if it isn't drawn there (an old one), open it on its own. */
export async function showCard(id) {
  const m = game.messages.get(id); if (!m) return ui.notifications.info("That card is no longer in chat.");
  ui.sidebar?.changeTab?.("chat", "primary");
  const li = ui.chat?.element?.querySelector(`[data-message-id="${id}"]`);
  if (li) { li.scrollIntoView({ block: "center", behavior: "smooth" }); li.classList.add("leb-h-flash"); setTimeout(() => li.classList.remove("leb-h-flash"), 2500); return; }
  const Popout = foundry.applications?.sidebar?.apps?.ChatPopout; if (Popout) new Popout({ message: m }).render(true);
}
/** Put a window's style on the page once, with the shared look before it. */
export function addStyle(id, css) {
  if (!listening) { listening = true; oneButton(document); }   /* every window of ours comes by here first */
  for (const [key, text] of [["leb-look", LOOK], [id, css]]) if (!document.getElementById(key)) { const s = document.createElement("style"); s.id = key; s.textContent = text; document.head.append(s); }
}

export const PLACES = "windowPlaces", STEP = 36, NEAR = 12;   /* Foundry's title bar is 36 px high; corners nearer than NEAR read as one window on top of another */
export const registerPlaces = () => game.settings.register(ID, PLACES, { scope: "client", config: false, type: Object, default: {} });
const num = v => typeof v === "number" && Number.isFinite(v);
/** Where a window opens: the remembered place (or its own), brought back onto the screen, then moved down and right a title bar at a time while another
    window's corner is within NEAR of it. want: { left, top, width, height }; others: [{ left, top }]; view: { width, height }. Out: { left, top }. */
export function openSpot(want = {}, others = [], view = { width: 1600, height: 1000 }) {
  const w = num(want.width) ? want.width : 400, h = num(want.height) ? want.height : 200;
  const maxL = Math.max(0, view.width - w), maxT = Math.max(0, view.height - h);
  let left = Math.min(Math.max(0, num(want.left) ? want.left : maxL / 2), maxL), top = Math.min(Math.max(0, num(want.top) ? want.top : maxT / 2), maxT);
  const taken = (l, t) => others.some(o => num(o?.left) && num(o?.top) && Math.abs(o.left - l) <= NEAR && Math.abs(o.top - t) <= NEAR);
  const seen = new Set();
  while (taken(left, top) && !seen.has(`${left},${top}`)) { seen.add(`${left},${top}`);
    /* at the bottom or the right edge the steps start again from the top or the left, so there is always somewhere to go */
    left = left + STEP > maxL ? (maxL ? (left + STEP) % maxL : 0) : left + STEP; top = top + STEP > maxT ? (maxT ? (top + STEP) % maxT : 0) : top + STEP; }
  return { left: Math.round(left), top: Math.round(top) };
}
/** What of a window's place was changed: a move writes both corners, a resize the sides that differ (and the corners, if it moved too). Null: nothing. */
export function changedPlace(was = {}, at = {}) {
  const out = {}; if (was.left !== at.left || was.top !== at.top) { out.left = at.left; out.top = at.top; }
  for (const k of ["width", "height"]) if (was[k] !== at[k]) out[k] = at[k];
  return Object.keys(out).length ? out : null;
}
/** Every other open window's corner. */
const corners = app => [...foundry.applications.instances.values()].filter(a => a !== app && a.rendered && a.hasFrame && !a.minimized && a.element?.classList.contains("application")).map(a => ({ left: a.position.left, top: a.position.top }));
/** A double-click in our windows is one press (0.68.1). Its second click could land where the list redrawn in between has another row's button, or a cell
    that opens on a click; and before the redraw it pressed the same row's cross again, which took out the next row (seen live 2026-12-23). Only a click
    within 350 ms of one that counted is dropped, so quick presses go on working; boxes she types in or ticks are left alone. One for the whole page. */
export const DOUBLE_MS = 350;
export function oneButton(root) {
  let last = -Infinity;
  root.addEventListener("click", ev => { const t = ev.target;
    if (ev.detail > 1 && ev.timeStamp - last < DOUBLE_MS && t.closest?.(".leb-ui") && !t.closest("input,textarea,select,summary,label")) { ev.preventDefault(); ev.stopImmediatePropagation(); return; }
    last = ev.timeStamp; }, true);
}
let listening = false;
/** A first place for a question window (a DialogV2's `position`), stepped aside like the windows'. about: how tall it will be, roughly; it fits its words. */
export const askSpot = (want, about = 300) => ({ ...want, ...openSpot({ ...want, height: about }, corners(null), { width: window.innerWidth, height: window.innerHeight }) });
/** Where a window that belongs to another opens: at its right side, else at its left, else null (its own first place). by: { left, top, width }. */
export const besideSpot = (by, width, view) => !by || !num(by.left) || !num(by.width) ? null : by.left + by.width + width <= view.width ? { left: by.left + by.width, top: by.top } : by.left >= width ? { left: by.left - width, top: by.top } : null;
/** Monster Turns' place, for the windows opened from it (Who plays, Party reactions, History); null while it is shut, minimised or popped out. */
export const besideTurns = () => { const t = foundry.applications.instances.get("leb-turns"); return t?.rendered && !t.minimized && t.element?.ownerDocument === document ? t.position : null; };
/** An ApplicationV2 window that opens where this browser last had it (its key is its class's `PLACE`, or its id), and never exactly over another window. */
export const Placed = Base => class extends Base {
  get placeKey() { return this.constructor.PLACE ?? this.id; }
  /** Nothing to show but a line or two: the window is then as tall as its words, and takes its own height back afterwards (`fitHeight` after a redraw). */
  get short() { return false; }
  /** The window this one belongs beside while it has no place of its own (0.68.1: Monster Turns made wider had Party reactions over its close button). */
  get beside() { return null; }
  get ownHeight() { const own = this.constructor.DEFAULT_OPTIONS.position?.height, saved = game.settings.get(ID, PLACES)?.[this.placeKey]?.height, h = num(saved) && own !== "auto" ? saved : own;
    return num(h) ? Math.min(h, window.innerHeight - 78) : "auto"; }
  fitHeight() { if (this.minimized || !this._placed || this._short === this.short) return; this._short = this.short; this.setPosition({ height: this._short ? "auto" : this.ownHeight }); }
  async _onFirstRender(context, options) {
    await super._onFirstRender?.(context, options);
    const own = this.constructor.DEFAULT_OPTIONS.position ?? {}, saved = game.settings.get(ID, PLACES)?.[this.placeKey] ?? {}, pick = k => num(saved[k]) ? saved[k] : own[k];
    /* a window with no place of its own yet keeps clear of the sidebar when there is room: creatures are dragged from it, and the chat is read there */
    const view = { width: window.innerWidth, height: window.innerHeight }, most = view.height - 78, side = num(saved.left) ? 0 : document.getElementById("sidebar")?.offsetWidth ?? 0;   /* 78: Foundry lets a window be as tall as the page less one and a half hotbars */
    const width = Math.min(pick("width") ?? 400, view.width), height = own.height === "auto" || this.short ? "auto" : pick("height");   /* a window that fits its content keeps doing so: Foundry sizes it again at every redraw */
    this.element.style.width = `${width}px`;
    const near = num(saved.left) || num(saved.top) ? null : besideSpot(this.beside, width, { width: view.width - (width + side <= view.width ? side : 0) });
    const tall = num(height) ? Math.min(height, most) : this.element.getBoundingClientRect().height;
    /* Foundry sets the position it was given once this is over, so it is given this one */
    options.position = { ...(options.position ?? {}), width, height: num(height) ? tall : "auto", ...openSpot({ width, height: tall, left: near?.left ?? pick("left"), top: near?.top ?? pick("top") }, corners(this), width + side <= view.width ? { ...view, width: view.width - side } : view) };
    this._at = null; this._due = null; this._placed = true; this._short = this.short;
    /* only her own hand moves or sizes a window for good: Foundry also sets a position when a list grows or the browser shrinks */
    const el = this.element; el.addEventListener("pointerdown", ev => { if (!ev.target.closest?.(".window-header,.window-resize-handle")) return; this._hand = true; const win = el.ownerDocument.defaultView ?? window;   /* a window moved out to a browser window of its own is let go there */
      const up = () => { for (const t of ["pointerup", "pointercancel"]) win.removeEventListener(t, up, true); setTimeout(() => { this._hand = false; }, 100); };
      for (const t of ["pointerup", "pointercancel"]) win.addEventListener(t, up, true); }, true);
  }
  /* written a moment after she stops moving or sizing it, and only what she changed: a window shrunk to fit a small page keeps its own size, and one that
     stepped aside for another keeps its own place */
  _onPosition(position) {
    super._onPosition?.(position); if (!this._placed || this.minimized || this.element?.ownerDocument !== document) return;
    const at = { left: position.left, top: position.top, width: position.width, height: position.height };
    if (!this._at || !this._hand) { this._at = this._due ? this._at : at; return; }
    this._due = at; clearTimeout(this._placeTimer); this._placeTimer = setTimeout(() => this._keepPlace(), 400);
  }
  /* write what she changed since the last time, if anything waits */
  _keepPlace() {
    clearTimeout(this._placeTimer); const at = this._due, was = this._at; if (!at) return; this._due = null; this._at = at;
    const mine = changedPlace(was ?? {}, at), all = game.settings.get(ID, PLACES) ?? {};
    if (mine && this._short) delete mine.height;   /* its height for now, not the one she gave it */
    if (mine && Object.keys(mine).length) game.settings.set(ID, PLACES, { ...all, [this.placeKey]: { ...all[this.placeKey], ...mine } }).catch(e => console.warn(`${ID} | window place`, e));
  }
  /* Foundry puts a window minimized a moment ago back at its title bar's height when it is opened again in the same frame (14.371, seen live 2026-12-23: a
     Preview the map refused at once left the Build window as a bare title bar), so a frame goes by first */
  async maximize() { if (this.minimized) await new Promise(res => { requestAnimationFrame(res); setTimeout(res, 100); }); await super.maximize(); this.fitHeight(); }
  async _onClose(options) { this._keepPlace(); this._placed = false; return super._onClose?.(options); }
};
/** The two buttons of a yes-or-no question, named for what they do (DialogV2.confirm's `yes` and `no`). */
export const verbs = (yes, no = "Cancel") => ({ yes: { label: yes }, no: { label: no } });
/** The keyboard as it is now, to hand back once a window that opened by itself is drawn: Foundry's DialogV2 puts the focus on its default button (the
    first one when none is named), so an Enter meant for the chat pressed it (seen live 2026-12-22). Call the answer with the window's element. */
export function keepKeyboard() {
  const now = document.activeElement, was = now?.tagName === "BUTTON" && now.closest(".application.dialog") ? document.body : now;   /* a question just answered is about to close: its button can't have it back; a box being typed in can */
  return el => { el?.querySelectorAll("[autofocus]").forEach(b => b.removeAttribute("autofocus")); if (!el?.contains(document.activeElement)) return;
    if (was?.isConnected && was !== document.body) was.focus({ preventScroll: true }); else document.activeElement.blur(); };
}
/** Draw a window nobody on this page asked for, and leave the keyboard where it was. */
export async function renderUnready(dlg) { const back = keepKeyboard(); await dlg.render({ force: true }); back(dlg.element); }
