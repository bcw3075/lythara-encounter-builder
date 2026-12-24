/* The box "Yours to do" on the Monster Turns card (0.72.0, ER-C1): its lines, its Select button and the question End turn asks while something is open.
   The records, their words and when they count as done are owed.mjs's; this file is only what the GM's own page does with them. */
import { OWED_SHOWN, aimPlan, openFor, wrongNow, wrongOn } from "../owed.mjs";
import { listWords } from "../turn.mjs";
import { levelOf } from "../level.mjs";
import { sceneOf } from "../fight.mjs";
import { esc } from "../journal.mjs";
import { showCard } from "./frame.mjs";

/* a brace in a name is no pronoun marker for the window's net */
const escW = s => esc(s).replace(/\{/g, "&#123;").replace(/\}/g, "&#125;");
export const OWED_STYLE = `.leb-turns .leb-owed{border-left:3px solid var(--leb-warn);padding:.125rem 0 .125rem .625rem;margin:.375rem 0 .625rem}.leb-turns .leb-owed>b{color:var(--color-text-emphatic)}
.leb-turns .leb-owl{display:flex;flex-wrap:wrap;gap:.25rem .5rem;align-items:center;padding:.375rem 0;border-top:1px solid var(--leb-line)}.leb-turns .leb-owed>b+.leb-owl{border-top:0;padding-top:.25rem}.leb-turns .leb-owl>span{flex:1 1 13rem;min-width:0}.leb-turns .leb-owl .leb-owb{flex:0 0 auto;display:flex;gap:.375rem;margin-left:auto}.leb-turns .leb-owl button{flex:0 0 auto;width:auto;height:1.75rem;min-height:0;padding:0 .5rem;white-space:nowrap}
.leb-turns .leb-owl .leb-owt{display:block;margin:.125rem 0 0}.leb-turns .leb-owed summary{cursor:var(--cursor-pointer);padding:.25rem 0;border-top:1px solid var(--leb-line)}`;
const cut = s => s.length > 170 ? `${s.slice(0, 168).trimEnd()}…”` : s;
const lineHTML = x => `<div class="leb-owl" data-owed="${esc(x.key)}"><span>${x.from ? `<span class="leb-dim">From ${escW(x.from)}:</span> ` : ""}${x.wrong ? `<b class="leb-warn">Wrong creature:</b> ${escW(x.wrong)}${x.open ? `<br>${escW(x.text)}` : ""}` : escW(x.text)}${x.tip ? `<span class="hint leb-owt" title="${escW(x.tip)}">${escW(cut(x.tip))}</span>` : ""}</span>`
  + `<span class="leb-owb">${x.who ? `<button type="button" data-ow="select" title="Selects and targets ${escW(x.who)}${x.card ? ", and shows the card in chat" : ""}"><i class="fa-solid fa-crosshairs"></i> Select</button>` : x.card ? `<button type="button" data-ow="select" title="Shows the card in chat"><i class="fa-solid fa-comment-dots"></i> Card</button>` : ""}${x.wrong ? `<button type="button" data-ow="right" title="That damage was meant for that creature: only the warning goes">Not a mistake</button>` : ""}<button type="button" data-ow="done" title="You have done this"><i class="fa-solid fa-check"></i> Done</button><button type="button" data-ow="skip" title="Leave it undone: the History says it was skipped"><i class="fa-solid fa-xmark"></i> Skip</button></span></div>`;
/** The box: every open line, most urgent first, the first few shown and the rest behind a fold. lines: `owedLines`'; tail: what happens once they are done. */
export function owedHTML(lines, { tail = "", open = false } = {}) {
  if (!lines.length) return ""; const rest = lines.slice(OWED_SHOWN);
  return `<div class="leb-owed"><b>Yours to do (${lines.length})</b>${lines.slice(0, OWED_SHOWN).map(lineHTML).join("")}${rest.length ? `<details data-owedmore${open ? " open" : ""}><summary>${rest.length} more</summary>${rest.map(lineHTML).join("")}</details>` : ""}${tail ? `<p class="hint">${esc(tail)}</p>` : ""}</div>`;
}

/* what the last Select targeted, on this page only: taken off again once its line is closed, unless she has targeted something else since */
let aimed = null;
const mine = () => [...game.user.targets].map(t => t.id).sort().join(), sameAim = () => aimed && mine() === [...aimed.ids].sort().join();
/** Take off the targets Select set, when they are still exactly those. key: only if that line's. */
export function dropAim(key = null) { if (!aimed || (key && aimed.key !== key)) return; const was = aimed, same = sameAim(); aimed = null; if (canvas.ready && canvas.scene?.id === was.scene && same) canvas.tokens.setTargets([], { mode: "replace" }); }
/** The same once its line has left the card for any reason, seen done above all. keys: the lines on that fight's card now. */
export const keepAim = (fight, keys) => { if (aimed?.fight === fight && !keys.includes(aimed.key)) dropAim(); };
/** Select on a line, on her own page: the creatures that get the thing are selected and targeted, on their own floor, and its card is shown. */
export async function aimOwed(combat, key, rec) {
  const scene = sceneOf(combat); if (!rec) throw new Error("That line is already dealt with.");
  const shown = (wrongNow(rec) ? wrongOn(rec)[0].m : null) ?? rec.m; if (rec.t?.length && !openFor(rec).length) return shown ? showCard(shown) : undefined;   /* only its warning is left: nobody to select */
  const plan = aimPlan(rec, (scene?.tokens.contents ?? []).map(t => ({ id: t.id, level: levelOf(t)?.id ?? null })), canvas.scene?.id === scene?.id ? canvas.level?.id ?? null : null);
  const says = []; if (plan.missing.length) says.push(`${listWords(plan.missing)} ${plan.missing.length === 1 ? "isn't" : "aren't"} on this map any more.`); if (plan.elsewhere.length) says.push(`${listWords(plan.elsewhere)} ${plan.elsewhere.length === 1 ? "is" : "are"} on another floor: select ${plan.elsewhere.length === 1 ? "that token" : "those tokens"} there.`);
  if (plan.ids.length) {
    if (!canvas.ready || canvas.scene?.id !== scene.id || plan.level) await scene.view(plan.level ? { level: plan.level } : {});
    const objs = plan.ids.map(id => canvas.tokens.get(id)).filter(Boolean);
    canvas.tokens.releaseAll(); for (const o of objs) o.control({ releaseOthers: false });
    const got = objs.filter(o => o.controlled); if (got.length < plan.ids.length) says.push("Not every token could be selected: check the selection before you apply anything.");
    canvas.tokens.setTargets(plan.ids, { mode: "replace" }); aimed = { key, fight: combat.id, scene: scene.id, ids: plan.ids };
    const at = objs[0]?.center, view = canvas.dimensions && at ? canvas.stage.worldTransform.apply(at) : null;
    if (view && (view.x < 0 || view.y < 0 || view.x > window.innerWidth || view.y > window.innerHeight)) await canvas.animatePan({ x: at.x, y: at.y, duration: 250 });
  }
  if (says.length) ui.notifications.warn(says.join(" "));
  if (shown) await showCard(shown);
}

/** End turn with something open: "stay", "leave" or "skip". steps: how many of the plan's steps are left too. */
export async function askEndTurn(open, steps = 0) {
  const list = open.slice(0, 5).map(x => `<li>${escW(x.wrong && x.open ? `${x.wrong} ${x.text}` : x.wrong || x.text)}</li>`).join(""), more = open.length > 5 ? `<li>and ${open.length - 5} more</li>` : "";
  const out = await foundry.applications.api.DialogV2.wait({ window: { title: "End turn" }, classes: ["leb-ui"], position: { width: 460 }, rejectClose: false,
    content: `<p>Still yours to do this turn:</p><ul>${list}${more}</ul>${steps ? `<p>${steps} step${steps === 1 ? "" : "s"} of the plan ${steps === 1 ? "is" : "are"} left too.</p>` : ""}`,
    buttons: [{ action: "stay", label: "Keep going", default: true }, { action: "leave", label: "End turn, keep them listed" }, { action: "skip", label: "Skip them and end turn" }] });
  return ["leave", "skip"].includes(out) ? out : "stay";
}
