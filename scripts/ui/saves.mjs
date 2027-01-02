/* The save window on a player's page (0.69.0; F14 of the dress rehearsal of 2026-12-23). A monster's spell or ability asks a player for a save and the
   turn waits for it (Rhea, 2026-11-07: they roll their own, no timer), but the only sign of it was a row on a card in the chat log, which a player with
   the chat closed never sees (PF2e HUD's tracker switches Foundry's chat notices off). One small window for each creature of theirs: whose save, which one,
   and a button that presses that row for them. It closes by itself once the save is in, however it was rolled. Escape leaves it alone; closed with its X it
   comes back after half a minute while the turn still waits (the row on the card is there all along). The monster isn't named, since the player may not have seen it. */
import { esc } from "../journal.mjs";
import { mySaves, pressMySave } from "../fight.mjs";
import { ID } from "../builder.mjs";
import { addStyle, renderUnready } from "./frame.mjs";
import { askDing } from "./ding.mjs";

const open = new Map(), seen = new Set(), pressed = new Map(), AGAIN = 30000;   /* seen: asked once on this page, so one the player closed stays closed for AGAIN ms */
const STYLE = `.leb-save .leb-q{margin:0;font-size:var(--font-size-18);font-weight:bold;color:var(--color-text-emphatic)}`;
const SAVES = { reflex: "Reflex", fortitude: "Fortitude", will: "Will" };
/** The window's words. x: { name, stat (the save, when the card says which), by ("spell" or "ability") } */
export function saveWords(x = {}) {
  const save = SAVES[x.stat] ?? null, a = save ? `${save} save` : "save";
  return { title: `Your save: ${x.name}`, question: `${x.name} needs a ${a}`, body: `${x.by === "ability" ? "An ability" : "A spell"} has caught ${x.name}. The turn waits for your roll.`, button: `Roll the ${a}` };
}
/** Called on a player's page when a fight or a card changes: opens what is newly waited for, closes what is in or no longer asked. */
export function refreshSaves() {
  if (game.user.isGM) return;
  const now = new Map(mySaves().filter(x => !x.done && !x.gone).map(x => [x.key, x]));
  for (const [k, dlg] of open) if (!now.has(k)) { open.delete(k); seen.delete(k);   /* closed here, not by the player: a turn held between two saves asks again */ dlg.close().catch(() => {}); }
  for (const k of seen) if (!now.has(k)) seen.delete(k);   /* closed with its X and then no longer asked (a held turn): asked again, it opens at once */
  for (const [k, x] of now) if (x.waits && !seen.has(k)) { seen.add(k); show(k, x).catch(e => console.warn(`${ID} | save window`, e)); }
}
async function show(k, x) {
  addStyle("leb-save-style", STYLE); askDing();
  const w = saveWords(x), taken = new Set([...open.values()].map(d => d.lebSlot)); let under = 0; while (taken.has(under)) under++;   /* the first free place, so one that comes back never lies on another */
  const dlg = new foundry.applications.api.DialogV2({ window: { title: w.title, icon: "fa-solid fa-dice-d20" }, classes: ["leb-ui", "leb-save"], position: { width: 400 }, form: { closeOnSubmit: false },
    content: `<p class="leb-q">${esc(w.question)}</p><p>${esc(w.body)}</p>`,
    buttons: [{ action: "roll", label: w.button, icon: "fa-solid fa-dice-d20", class: "bright", default: true }],
    /* it stays up until the save is in: a roll window closed without rolling leaves the turn waiting, and this is the way back to it */
    submit: async () => { const p = pressed.get(k), up = p?.dialog && Object.values(ui.windows).includes(p.dialog) ? p.dialog : null;   /* one press, one roll: PF2e's roll window still open comes to the front instead */
      if (up) return void up.bringToTop?.(); if (Date.now() - (p?.at ?? 0) < 4000) return;
      const had = new Set(Object.values(ui.windows)), mark = { at: Date.now() }; pressed.set(k, mark);
      const spot = setInterval(() => { mark.dialog = Object.values(ui.windows).find(x => !had.has(x) && x.constructor.name === "CheckModifiersDialog"); if (mark.dialog || Date.now() - mark.at > 4000) clearInterval(spot); }, 200);
      if (!await pressMySave(x.message, x.token)) ui.notifications.warn(`Roll ${x.name}'s save from their row on the card in the chat, or ask the GM to roll it.`); } });
  const shut = dlg.close.bind(dlg); dlg.close = (o = {}) => o.closeKey ? Promise.resolve(dlg) : shut(o);   /* Escape, pressed to drop a target or a ruler, isn't an answer */
  dlg.addEventListener?.("close", () => { if (open.get(k) !== dlg) return; open.delete(k); setTimeout(() => { seen.delete(k); refreshSaves(); }, AGAIN); });   /* closed by the player: once more if it is still owed */
  dlg.lebSlot = under; open.set(k, dlg); await renderUnready(dlg);
  dlg.element?.addEventListener("keydown", e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); } }, { capture: true });   /* the same when the keyboard is in the window */
  if (open.get(k) !== dlg) return void dlg.close().catch(() => {});   /* the save came in while it was drawn */
  if (under) { const p = dlg.position ?? {}; dlg.setPosition({ top: (Number(p.top) || 0) + 40 * under, left: (Number(p.left) || 0) + 40 * under }); }
}
