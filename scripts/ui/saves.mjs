/* The save window on a player's page (0.69.0; F14 of the dress rehearsal of 2026-12-23). A monster's spell or ability asks a player for a save and the
   turn waits for it (Rhea, 2026-11-07: they roll their own, no timer), but the only sign of it was a row on a card in the chat log, which a player with
   the chat closed never sees (PF2e HUD's tracker switches Foundry's chat notices off). One small window for each creature of theirs: whose save, which one,
   and a button that presses that row for them. It closes by itself once the save is in, however it was rolled. Closing it does nothing: the row on the card
   is still there and the turn still waits. The monster isn't named, since the player may not have seen it. */
import { esc } from "../journal.mjs";
import { mySaves, pressMySave } from "../fight.mjs";
import { ID } from "../builder.mjs";
import { addStyle, renderUnready } from "./frame.mjs";

const open = new Map(), seen = new Set(), pressed = new Map();   /* seen: asked once on this page, so one the player closed stays closed */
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
  for (const [k, x] of now) if (x.waits && !seen.has(k)) { seen.add(k); show(k, x).catch(e => console.warn(`${ID} | save window`, e)); }
}
async function show(k, x) {
  addStyle("leb-save-style", STYLE);
  const w = saveWords(x), under = open.size;
  const dlg = new foundry.applications.api.DialogV2({ window: { title: w.title, icon: "fa-solid fa-dice-d20" }, classes: ["leb-ui", "leb-save"], position: { width: 400 }, form: { closeOnSubmit: false },
    content: `<p class="leb-q">${esc(w.question)}</p><p>${esc(w.body)}</p>`,
    buttons: [{ action: "roll", label: w.button, icon: "fa-solid fa-dice-d20", class: "bright", default: true }],
    /* it stays up until the save is in: a roll window closed without rolling leaves the turn waiting, and this is the way back to it */
    submit: async () => { if (Date.now() - (pressed.get(k) ?? 0) < 4000) return; pressed.set(k, Date.now());   /* one press, one roll */
      if (!await pressMySave(x.message, x.token)) ui.notifications.warn(`Roll ${x.name}'s save from their row on the card in the chat, or ask the GM to roll it.`); } });
  dlg.addEventListener?.("close", () => { if (open.get(k) === dlg) open.delete(k); });
  open.set(k, dlg); await renderUnready(dlg);
  if (!open.has(k)) return void dlg.close().catch(() => {});   /* the save came in while it was drawn */
  if (under) { const p = dlg.position ?? {}; dlg.setPosition({ top: (Number(p.top) || 0) + 40 * under, left: (Number(p.left) || 0) + 40 * under }); }
}
