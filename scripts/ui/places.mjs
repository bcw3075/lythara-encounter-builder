/* The Preview on a place with rooms and floors: who starts in which room, one line a creature, each hers to change. The window stays open while a
   choice, a new layout or Angel's look is worked in; only Place it and Cancel close it. */
import { ID, clearPreview, showPreview } from "../builder.mjs";
import { takes } from "../building.mjs";
import { esc } from "../journal.mjs";
import { ROOM_WAIT_S } from "../room.mjs";
import { askRoom, dropRoomAsk } from "../roomask.mjs";
import { addStyle, askSpot } from "./frame.mjs";

const STYLE = `.leb-places .leb-who{display:grid;grid-template-columns:minmax(5.5rem,.8fr) 1.75rem minmax(11rem,1.4fr) minmax(7rem,1fr);gap:.25rem .5rem;align-items:center;max-height:clamp(9rem,calc(100vh - 32rem),26rem);overflow-y:auto;scrollbar-gutter:stable}
.leb-places .leb-who select{width:100%;min-width:0}.leb-places .leb-who .hint{margin:0;line-height:1.2}.leb-places .leb-who button{width:1.75rem;height:1.75rem;min-height:0;padding:0}.leb-places .leb-who b{grid-column:1;font-weight:normal;overflow-wrap:anywhere}
.leb-places .leb-floors{display:flex;flex-wrap:wrap;gap:.375rem;align-items:center;margin:.375rem 0}.leb-places .leb-floors button{width:auto;flex:0 0 auto;height:auto;min-height:1.75rem;line-height:1.2}.leb-places .leb-floors button[aria-pressed=true]{outline:2px solid var(--color-warm-1);outline-offset:-1px}
.leb-places h3{font-size:inherit;font-weight:bold;margin:.5rem 0 .25rem;border-bottom:1px solid var(--color-fieldset-border)}.leb-places .form-group{margin:.375rem 0}.leb-places.leb-working .leb-who,.leb-places.leb-working .leb-floors{opacity:.6}`;

const short = s => String(s ?? "").replace(/^the /, ""), upper = s => s ? s[0].toUpperCase() + s.slice(1) : "";
/* the rooms of a place as choices, under their floors; one too small for the creature can't be picked */
function roomChoices(b, cur, n = 1) {
  const line = r => { const small = !takes(r, n); return `<option value="${r.n}"${r.n === cur ? " selected" : ""}${small && r.n !== cur ? " disabled" : ""}>${esc(upper(short(r.name)))}${r.party ? " (the party is here)" : small ? r.comesIn === "none" ? " (no way in)" : " (too small)" : ""}</option>`; };
  return b.floors.length < 2 ? b.rooms.map(line).join("") : b.floors.map((f, k) => `<optgroup label="${esc(f.name)}">${b.rooms.filter(r => r.floor === k).map(line).join("")}</optgroup>`).join("");
}
/** The lines of the window. state: { pins: the GM's own { key: n }, all: a room for everyone or null, ask, angel, floor: the floor on the screen, moving }. */
export function whoHtml(prep, { pins = {}, all = null, ask = null, angel = null, floor = 0, moving = false } = {}) {
  const b = prep.building, room = n => b.rooms.find(r => r.n === n), many = b.floors.length > 1, H = room(prep.post?.heart?.n), placed = prep.plan.placed;
  const line = c => { const p = placed.find(q => q.key === c.key), r = p ? room(p.room) : null, own = all == null && (moving ? p?.by === "kept" || !!pins[c.key] : pins[c.key] != null);
    return `<b>${esc(c.label)}</b><button type="button" class="icon fa-solid fa-crosshairs" data-show="${esc(c.key)}" data-tooltip="Show on the map" aria-label="Show ${esc(c.label)} on the map"${p ? "" : " disabled"}></button>
<select data-who="${esc(c.key)}" aria-label="Where ${esc(c.label)} starts">${r ? "" : `<option value="" selected>Not placed</option>`}${own ? `<option value="auto">Let the builder choose</option>` : ""}${roomChoices(b, r?.n, c.n)}</select>
<p class="hint">${esc(upper([many && r && r.floor !== H?.floor ? b.floors[r.floor].name : "", p?.why].filter(Boolean).join(": ")))}</p>`; };
  const count = k => placed.filter(p => p.floor === k).length;
  const heart = all != null || !H ? "" : `<p>${moving ? "Everyone keeps their room unless you change it" : `${placed.filter(p => p.room === H.n).length > placed.length / 2 ? "Most of them are" : "The fight is planned"} ${H.outside ? "outside" : `in ${esc(H.name)}`}${many && !H.outside ? ` (${esc(b.floors[H.floor].name)})` : ""}${prep.post.heart.why ? `: ${esc(prep.post.heart.why)}` : ""}`}.</p>`;
  let look = "";
  if (angel?.timeout) look = `Angel didn't answer within ${ROOM_WAIT_S} seconds (it needs the bridge's API worker, with its API key, running and not stopped), so these are the builder's rooms.`;
  else if (angel?.error) look = `Angel's rooms couldn't be used (${esc(angel.error)}), so these are the builder's.`;
  else if (angel?.posts) look = all != null ? `Angel has rooms for them too: choose "Each in their own room" to see them.` : `<b>Angel:</b> ${esc(angel.why)}`;
  else if (ask) look = `<i class="fa-solid fa-spinner fa-spin"></i> Angel is looking at the place. Until then these are the builder's rooms.`;
  return `${heart}${look ? `<p>${look}</p>` : ""}${many ? `<div class="leb-floors"><span>Show</span>${b.floors.map((f, k) => `<button type="button" data-floor="${k}" aria-pressed="${k === floor}">${esc(f.name)} (${count(k)})</button>`).join("")}</div>` : ""}
<h3>Who starts where</h3><div class="form-group"><label>Everyone in</label><div class="form-fields"><select data-all aria-label="Everyone in"><option value="">Each in their own room</option>${roomChoices(b, all)}</select></div></div><div class="leb-who">${prep.list.map(line).join("")}</div>`;
}
/** The Preview's window on a place. first: the plan already made; makePrep(seed, room, pins); head(prep): the threat, treasure and warnings lines. Answers
    apply's answer, or null when it was cancelled. */
export async function placePreview(scene, first, makePrep, apply, title, head, moving = false) {
  addStyle("leb-places-style", STYLE);
  let prep = first, seed = first.seed, all = null, ask = null, angel = null, timer = null, over = false, dialog = null, queue = Promise.resolve(), waiting = 0;
  const pins = {}, was = canvas.level?.id ?? null, floorNow = () => Math.max(0, prep.building.floors.findIndex(f => f.level && f.level === canvas.level?.id));
  const view = async k => { const id = prep.building.floors[k]?.level; if (id && canvas.level?.id !== id) await scene.view({ level: id }); };
  const chosen = () => all != null ? {} : { ...Object.fromEntries(Object.entries(angel?.posts ?? {}).map(([k, n]) => [k, { n, by: "angel", why: "Angel's pick" }])), ...Object.fromEntries(Object.entries(pins).map(([k, n]) => [k, { n, by: "gm", why: "your pick" }])) };
  const root = () => dialog?.element ?? null;
  const fill = () => { const box = root()?.querySelector(".leb-places-body"); if (!box) return;
    /* what had the keyboard and how far the list was scrolled stay */
    const el = document.activeElement, mark = box.contains(el) ? ["data-who", "data-floor", "data-show", "data-all"].map(a => el.hasAttribute(a) ? `[${a}="${el.getAttribute(a)}"]` : null).find(Boolean) : null, top = box.querySelector(".leb-who")?.scrollTop ?? 0;
    box.innerHTML = `${head(prep)}${whoHtml(prep, { pins, all, ask, angel, floor: floorNow(), moving })}`; const list = box.querySelector(".leb-who"); if (list) list.scrollTop = top; if (mark) box.querySelector(mark)?.focus();
    bind(box); dialog.setPosition?.({ height: "auto" }); };
  const working = on => { root()?.classList.toggle("leb-working", on); const b = root()?.querySelector("[data-action=place]"); if (b) b.disabled = on; };
  /* one change at a time; each works from the choices as they stand when its turn comes, so quick changes never undo each other. Place it waits. */
  const redo = () => { waiting++; working(true);
    return queue = queue.then(async () => { if (over) return; const next = await makePrep(seed, all == null ? null : { n: all, by: "gm", why: "" }, chosen()); if (over) return;
      if (!next.building) throw new Error("This map has no rooms now: open the Preview again."); prep = next; await clearPreview(scene); if (!over) await showPreview(prep); })
      .catch(e => { console.error(`${ID} | preview`, e); ui.notifications.error(e.message); }).finally(() => { waiting--; if (over) return; fill(); working(waiting > 0); }); };
  const bind = box => {
    box.querySelectorAll("[data-who]").forEach(s => s.addEventListener("change", () => { const k = s.dataset.who;
      /* one creature moved out of "everyone in one room": the others stay in it as her own choices */
      if (all != null) { for (const c of prep.list) pins[c.key] = all; all = null; }
      /* when moving, 0 lets go of the room they were in as well */
      if (s.value === "auto") { if (moving) pins[k] = 0; else delete pins[k]; if (angel?.posts) delete angel.posts[k]; } else if (s.value) pins[k] = Number(s.value); redo(); }));
    box.querySelector("[data-all]")?.addEventListener("change", ev => { all = ev.target.value ? Number(ev.target.value) : null; redo(); });
    box.querySelectorAll("[data-floor]").forEach(x => x.addEventListener("click", () => view(Number(x.dataset.floor)).then(fill).catch(e => ui.notifications.error(e.message))));
    box.querySelectorAll("[data-show]").forEach(x => x.addEventListener("click", async () => { const p = prep.plan.placed.find(q => q.key === x.dataset.show); if (!p) return; await view(p.floor); fill(); await canvas.animatePan({ x: prep.ox + (p.i + p.n / 2) * prep.px, y: prep.oy + (p.j + p.n / 2) * prep.px, duration: 250 }); }));
  };
  /* another floor looked at by hand: its button lights */
  const seen = Hooks.on("canvasReady", () => { if (!over && dialog) fill(); });
  const hook = Hooks.on("updateScene", s => { if (over || s.id !== scene.id || ask == null || angel) return; const a = s.getFlag(ID, "roomAsk"); if (a?.seq !== ask || !a.answer) return;
    clearTimeout(timer); angel = a.answer.posts ? { posts: { ...a.answer.posts }, why: a.answer.why } : { error: a.answer.error ?? "no rooms in it" }; if (angel.posts && all == null) redo(); else fill(); });
  try {
    await clearPreview(scene); await view(prep.building.rooms.find(r => r.n === prep.post?.heart?.n)?.floor ?? prep.building.at); await showPreview(prep);
    if (!moving && prep.building.rooms.length > 1 && game.settings.get(ID, "roomByAngel")) { ask = await askRoom(scene, prep); timer = setTimeout(() => { if (!angel && !over) { angel = { timeout: true }; fill(); } }, ROOM_WAIT_S * 1000); }
    const choice = await foundry.applications.api.DialogV2.wait({ id: `${ID}-preview-${scene.id}-${Date.now()}`, window: { title }, classes: ["leb-ui", "leb-askplace", "leb-places"], position: askSpot({ width: 540, left: 110, top: 60 }, 640), modal: false, rejectClose: false,
      content: `<div class="leb-places-body"></div>`, buttons: [{ action: "cancel", label: "Cancel", icon: "fa-solid fa-xmark" }, { action: "again", label: "Try another layout", icon: "fa-solid fa-shuffle" }, { action: "place", label: title.startsWith("Move") ? "Move them" : "Place it", icon: "fa-solid fa-check", class: "bright", default: true }],
      render: (ev, d) => { dialog = d; fill(); root().querySelector("[data-action=again]")?.addEventListener("click", e => { e.preventDefault(); e.stopImmediatePropagation(); seed += 1; redo(); }, true); } });
    if (choice === "place") await queue; over = true; await queue;
    return choice === "place" ? await apply(prep) : null;
  } finally {
    over = true; Hooks.off("updateScene", hook); Hooks.off("canvasReady", seen); clearTimeout(timer);
    try { await clearPreview(scene); } finally { if (ask != null) await dropRoomAsk(scene, ask).catch(() => {}); if (was && canvas.scene?.id === scene.id && canvas.level?.id !== was) await scene.view({ level: was }).catch(() => {}); }
  }
}
