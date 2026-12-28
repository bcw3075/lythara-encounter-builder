/* The strip on a monster's chat card while the party's reactions to a blow the GM plays by hand are asked (0.77.0): whom it waits for, and then one button that applies
   the damage with what they change. GM pages only. What it says is hand.mjs's `handStrip`, read from the question's own record, so it is right after a reload. */
import { ID } from "../builder.mjs";
import { handStrip, heldStrip } from "../hand.mjs";
import { makesItself } from "../react.mjs";
import { ownerLeft, answerReaction, chooseFor, continueReactions, doReaction, handItself, handLetGo, handPast, handStuck, runnerName, runnerProblem, sceneOf } from "../fight.mjs";
import { addStyle } from "./frame.mjs";

/* `.damage-application` is PF2e's row and Toolbelt's copies of it, one per target; Toolbelt's own small buttons (roll the saves, set the targets) stay free */
const STYLE = `.leb-hand{margin:.375rem 0 0;padding:.375rem 0 0;border-top:1px solid var(--leb-line)}.leb-hand p{margin:0 0 .25rem}.leb-hand .leb-btns{display:flex;flex-wrap:wrap;gap:.25rem}.leb-hand button{flex:1 1 auto;width:auto;min-height:2rem;line-height:1.2;white-space:normal}
.leb-hand-lock .damage-application{opacity:.4;pointer-events:none}`;
/** The question about this card: [combat, id, record] or null. The newest, should there be two. */
function questionOf(messageId) {
  let out = null;
  for (const combat of game.combats) for (const [id, r] of Object.entries(combat.getFlag(ID, "turns")?.requests ?? {})) if (r?.reaction?.hand && r.reaction.card === messageId && (r.at ?? 0) >= (out?.[2].at ?? 0)) out = [combat, id, r];
  return out;
}
/* 0.79.0: how long a held card has been without a question on this page, counted from when its last save was in; after HELD_MS it gets a way out */
const HELD_MS = 10000, heldSince = new Map();
function heldLong(message) {
  const id = message.id; if (!handStuck(message)) { heldSince.delete(id); return false; }
  if (heldSince.has(id)) return Date.now() - heldSince.get(id) >= HELD_MS;
  heldSince.set(id, Date.now()); setTimeout(() => { const m = game.messages.get(id); if (m && handStuck(m)) document.querySelectorAll(`[data-message-id="${id}"]`).forEach(li => drawHand(m, li)); }, HELD_MS + 50); return false;
}
/** Draw the strip on one card's element, or take it off. */
export function drawHand(message, html) {
  if (!game.user.isGM || !html) return;
  const old = html.querySelector(".leb-hand"), q = questionOf(message.id), scene = q && sceneOf(q[0]), name = id => scene?.tokens.get(id)?.name;
  const rx = q?.[2].react, asking = (rx?.list ?? []).filter(x => !rx.answers?.[x.id] || rx.answers[x.id] === "react").map(x => ({ name: x.name, reaction: x.reaction, row: x.id, gm: x.to === "gm" || ownerLeft(q[0], x), left: ownerLeft(q[0], x), rolling: rx.answers?.[x.id] === "react", makes: makesItself(x.slug, x), use: x.labels?.react, pass: x.labels?.pass }));
  const s = q && handStrip(q[2], { asking, allies: (q[2].reaction.apply ?? []).map(x => name(x.t)).filter(Boolean), monster: name(q[2].tokenId), away: !!runnerProblem() }) || !q && heldLong(message) && heldStrip({ runner: runnerName(), itself: handItself() });
  html.classList.toggle("leb-hand-lock", !!s?.lock); if (!s) return old?.remove();
  addStyle("leb-hand-style", STYLE); const esc = foundry.utils.escapeHTML, box = document.createElement("div"); box.className = "leb-ui leb-hand";
  box.innerHTML = `${s.lines.map(l => `<p>${esc(l)}</p>`).join("")}${s.buttons.length ? `<div class="leb-btns">${s.buttons.map(b => `<button type="button" class="${b.main ? "bright" : ""}" data-hand="${b.do}" data-row="${esc(b.row ?? "")}" data-answer="${b.answer ?? ""}" title="${esc(b.title)}">${esc(b.label)}</button>`).join("")}</div>` : ""}`;
  box.querySelectorAll("[data-hand]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); box.querySelectorAll("button").forEach(b => { b.disabled = true; });
    (q ? press(q[0], q[1], el.dataset, rx?.key) : handLetGo(message)).catch(e => { ui.notifications.error(e.message); box.querySelectorAll("button").forEach(b => { b.disabled = false; }); }); }));
  if (old) return old.replaceWith(box);
  const before = html.querySelector(".message-content .damage-application, .message-content .message-buttons"); if (before) before.before(box); else (html.querySelector(".message-content") ?? html).append(box);
}
/** Every strip now drawn, again: a fight was deleted, or the runner came or went. */
export const refreshHand = () => { if (game.user.isGM) for (const el of document.querySelectorAll("[data-message-id] .leb-hand")) { const li = el.closest("[data-message-id]"), m = game.messages.get(li.dataset.messageId); if (m) drawHand(m, li); } };
async function press(combat, id, { hand: what, row, answer }, key) {
  if (what === "rx") return answerReaction(combat.id, id, key, row, answer);
  if (what === "repent" || what === "refuse") return chooseFor(combat, id, what);
  if (what === "skip") return continueReactions(combat, id);
  if (what === "apply") return doReaction(combat, id);
  if (what === "past") return handPast(combat, id);
}
/** The fight's record changed: the strips on the cards now drawn (the log and any popped-out card) follow. */
const shown = new Map();
export function redrawHand(combat) {
  if (!game.user.isGM) return;
  for (const [id, r] of Object.entries(combat?.getFlag(ID, "turns")?.requests ?? {})) { if (!r?.reaction?.hand) continue;
    const now = JSON.stringify([r.state, r.go, r.react?.key, r.react?.answers, r.choice?.answer, !!r.choice, r.reaction, !!r.log?.[0]?.applying]); if (shown.get(id) === now) continue; shown.set(id, now);
    const m = game.messages.get(r.reaction.card); if (m) document.querySelectorAll(`[data-message-id="${m.id}"]`).forEach(li => drawHand(m, li)); }
}
