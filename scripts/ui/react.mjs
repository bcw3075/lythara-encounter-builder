/* The reaction prompt in a player's browser (0.20.0): "The Sod Hound is moving out of a square in your reach. React with Reactive Strike?" React or
   Pass, with the countdown the GM set (Rhea, 2026-11-09: 5 to 60 s, 0 = none). React on Reactive Strike asks the player to roll their Strike as usual
   (PF2e HUD or the sheet) and press Done; the other known reactions are used by pressing React. One window per reaction row, or one for a group of
   rows that are one choice (0.27.0: Glimpse of Redemption when an area hurts several allies, a button for each ally); a row can name its own two
   buttons and its own lines (Weight of Guilt: Stupefied 2 or Enfeebled 2, with what each does). Answers go to the runner by the module's socket.
   Foundry's DialogV2 runs `submit` before it closes (checked in foundry.mjs, 14.370), so a React is never sent as a Pass. */
import { esc } from "../journal.mjs";
import { answerReaction, answerStepsQuestion, openAsksFor } from "../fight.mjs";
import { KNOWN, countShare, makesItself, promptParts, stepsQuestion } from "../react.mjs";
import { ID } from "../builder.mjs";
import { addStyle, renderUnready } from "./frame.mjs";
import { askDing } from "./ding.mjs";

const open = new Map();
/* 0.68.0 (EBW-3): the time is a bar under the title and one number; one reaction is a filled button and Pass beside it, two or more are one outlined
   button each, under the other, with Pass below them */
const STYLE = `.leb-rx .dialog-content{position:relative;padding-top:.375rem}.leb-rx .leb-bar{position:absolute;left:0;right:0;top:-.5rem;height:4px;background:var(--leb-tint)}.leb-rx .leb-bar>i{display:block;height:100%;width:100%;background:var(--color-text-subtle);transition:width .3s linear}
.leb-rx .leb-ask{display:flex;gap:1rem;align-items:baseline;justify-content:space-between}.leb-rx .leb-q{flex:1;margin:0;font-size:var(--font-size-18);font-weight:bold;color:var(--color-text-emphatic)}.leb-rx .leb-count{flex:0 0 auto;white-space:nowrap;color:var(--color-form-hint)}.leb-rx .leb-count b{color:var(--color-text-emphatic);font-variant-numeric:tabular-nums}
.leb-rx.leb-late .leb-bar>i{background:var(--color-level-warning)}.leb-rx.leb-late .leb-count,.leb-rx.leb-late .leb-count b{color:var(--leb-warn);font-weight:bold}
.leb-rx .form-footer button{height:auto;min-height:3rem;padding:.25rem .75rem;line-height:1.3;flex:1 1 0}.leb-rx .form-footer button.bright{flex-grow:1.6}.leb-rx .leb-l{display:flex;flex-direction:column;min-width:0}.leb-rx .leb-l small{font-size:var(--font-size-14);font-weight:normal}
.leb-rx.leb-many .form-footer{flex-direction:column;align-items:stretch}.leb-rx.leb-many .form-footer button{width:100%;flex:0 0 auto}.leb-rx.leb-many .form-footer button.leb-use{justify-content:flex-start;text-align:left;white-space:normal;padding:.5rem .75rem;border-color:var(--color-warm-1)}.leb-rx.leb-many .leb-use>i{flex:0 0 1.25rem;text-align:center;align-self:flex-start;line-height:1.3}.leb-rx.leb-many .leb-use .leb-l b{font-size:var(--font-size-16)}`;
const style = () => addStyle("leb-rx-style", STYLE);
/* what a reaction the player carries out needs of them: a roll, or doing it (Zephyr Slip has no roll) */
const yourself = r => KNOWN[r.slug]?.reach || KNOWN[r.slug]?.rolls || r.makes ? "you roll it yourself" : "you do it yourself, then press Done";
/** After a dialog is drawn: its bar, its close button's words, and a second line on its buttons (DialogV2 takes plain labels only). more: { action: html } */
function dress(dlg, more = {}, closeWords = "") {
  const el = dlg.element; if (!el) return;
  for (const [action, html] of Object.entries(more)) { const b = [...el.querySelectorAll(".form-footer button")].find(x => x.dataset.action === action); if (!b) continue; const icon = b.querySelector("i"); b.replaceChildren(...(icon ? [icon] : [])); b.insertAdjacentHTML("beforeend", html); }
  const x = el.querySelector('.window-header [data-action="close"]'); if (x && closeWords) { x.dataset.tooltip = closeWords; x.setAttribute("aria-label", closeWords); }
}
/** The bar and the number, together, until the time is out. total: seconds the whole question had. onEnd: when it runs out unanswered. */
function runClock(dlg, until, total, onEnd) {
  const draw = () => { const ms = Math.max(0, until - game.time.serverTime), n = Math.ceil(ms / 1000), el = dlg.element; if (!el) return n;
    const b = el.querySelector(".leb-count b"), i = el.querySelector(".leb-bar>i"); if (b) b.textContent = `${n} s`; if (i) i.style.width = `${countShare(ms / 1000, total) * 100}%`; el.classList.toggle("leb-late", n <= 5); return n; };
  draw(); const tick = setInterval(() => { const n = draw(); if (!dlg.rendered || n <= 0) { clearInterval(tick); if (dlg.rendered) onEnd(); } }, 250);
}
const totalOf = left => Math.max(Number(game.settings.get(ID, "reactionTimer")) || 0, left ?? 0);
const BAR = `<div class="leb-bar"><i></i></div>`;
/** "ask" and "close" from the runner. A close can name one row (its creature's reaction went on another row). */
export function onReactionPrompt(data) {
  if (!data || game.user.isGM) return;
  if (data.t === "close") { for (const [k, w] of open) if (k.startsWith(`${data.request}.${data.key}.`) && (!data.row || w.rows.includes(data.row))) { open.delete(k); w.quiet(); w.dlg.close().catch(() => {}); } return; }   /* closed by the runner: no answer sent (review finding 19) */
  if (data.t === "steps") return askSteps(data).catch(e => console.warn("steps question", e));
  if (data.t === "told") { if ((data.users ?? []).includes(game.user.id)) told(data).catch(e => console.warn("reaction result", e)); return; }   /* Recognize Spell's result, to that player only (0.36.0) */
  if (data.t === "stepsClose") { const w = open.get(`steps.${data.key}`); if (w) { open.delete(`steps.${data.key}`); w.quiet(); w.dlg.close().catch(() => {}); } return; }
  if (data.t !== "ask") return;
  const groups = new Map();
  /* one window per character and moment (0.36.0; the pass's sample 1, approved 2026-11-16): every row of one character in this question, a button
     each, since a character has one reaction; a champion's choice of ally (`group`) stays a window of its own */
  for (const x of data.list ?? []) if ((x.users ?? []).includes(game.user.id)) { const g = x.group ?? `c:${x.token ?? x.id}`; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); }
  for (const [g, rows] of groups) show(data, g, rows).catch(e => console.warn("reaction prompt", e));
}
/** At this page's start (0.61.0, EB-47): a question still waiting on this player, missed by a reload or a dropped connection, opens again. */
export function reopenAsks() { if (game.user.isGM) return; for (const data of openAsksFor(game.user.id)) onReactionPrompt(data); }
/** Does the fight still wait on the question of window `k`? */
const stillAsked = k => openAsksFor(game.user.id).some(d => k.startsWith(`${d.request}.${d.key}.`));
/** The second half of a reaction the player makes on their own sheet: what to do, and Done. */
async function waitDone(row, k, send) {
  style();
  const D = foundry.applications.api.DialogV2; let finished = false;
  const back = () => setTimeout(() => { if (!open.has(k) && stillAsked(k)) waitDone(row, k, send).catch(e => console.warn("reaction prompt", e)); }, 100);   /* Done reached nobody (0.67.2) */
  const done = new D({ window: { title: `Your reaction: ${row.reaction}`, icon: "fa-solid fa-bolt" }, classes: ["leb-ui", "leb-rx"], position: { width: 420 }, content: `<p>${row.makes ? "Target it and make an attack roll or spell attack roll now (PF2e HUD or your sheet): the module reads it" : KNOWN_SPELL(row) ? `Cast ${esc(row.reaction)} now from your sheet` : `Make your ${esc(row.reaction)} now (PF2e HUD or your sheet)`}, then press Done.${row.cast?.monster && row.gate === "cast" ? ` ${esc(row.cast.monster)}'s turn waits.` : ""}</p>`,
    buttons: [{ action: "done", label: "Done", icon: "fa-solid fa-check", class: "bright", default: true }], submit: async () => { if (finished) return; finished = true; open.delete(k); if (!await send(row.id, "done")) back(); } });
  /* closing this window counts as Done; the runner closing it sends nothing */
  done.addEventListener?.("close", () => { if (!finished) { finished = true; open.delete(k); send(row.id, "done").then(ok => { if (!ok) back(); }); } });
  open.set(k, { dlg: done, rows: [row.id], quiet: () => { finished = true; } }); await renderUnready(done); dress(done, {}, "Close: counts as Done");
}
async function show(data, group, rows) {
  const k = `${data.request}.${data.key}.${group}`; if (open.has(k)) return;
  askDing();
  style();
  const x = rows[0], many = rows.length > 1, ids = rows.map(r => r.id);
  const left = () => data.until ? Math.max(0, Math.ceil((data.until - game.time.serverTime) / 1000)) : null;
  /* out: did it reach anyone? quiet: nobody pressed anything (the window was closed), so nobody is told */
  const send = async (row, answer, quietly = false) => { try { await answerReaction(data.combat, data.request, data.key, row, answer); return true; } catch (e) { if (!quietly) ui.notifications.error(e.message); return false; } };
  const again = () => setTimeout(() => { open.delete(k); if ((!data.until || left() > 0) && stillAsked(k)) show(data, group, rows).catch(e => console.warn("reaction prompt", e)); }, 100);   /* the press reached nobody (0.67.2): the question is asked again, as that message says */
  let answered = false; const quiet = () => { answered = true; };
  const D = foundry.applications.api.DialogV2;
  /* React was pressed before a reload (0.67.2): the window comes back at its second half, waiting for Done */
  const using = rows.find(r => r.pressed); if (using) return waitDone(using, k, send);
  /* one row: what happens, large, then what the reaction would do. More: one question, and each button says its own trigger and effect; a trigger they
     all share is said once above. A row with its own lines and labels (Weight of Guilt) is shown as it was written. */
  const parts = rows.map(r => promptParts(r)), shared = many && parts.every(p => p.what === parts[0].what) ? parts[0].what : null, total = totalOf(left());
  const count = data.until ? `<span class="leb-count">${x.labels ? "" : "auto-pass in "}<b>${left()} s</b></span>` : "";
  const q = many ? x.group ? `React with ${x.reaction}? Choose one.` : "You can react once. Pick one, or pass." : x.lines?.length ? x.lines[0] : parts[0].what || `${x.reaction}?`;
  const does = many && x.group ? parts[0].effect : "";   /* 0.69.0 (F7): one choice of ally: what it does is said once, above */
  const body = many ? does ? `${shared ? `<p>${esc(shared)}</p>` : ""}<p>${esc(does)}</p>` : shared ? `<p>${esc(shared)}</p>` : "" : x.lines?.length ? `${x.lines.slice(1).map(l => `<p>${esc(l)}</p>`).join("")}${x.labels && data.until && !x.lines.some(l => /^No answer in time/.test(l)) ? `<p class="hint">No answer: ${esc(x.labels.pass)}.</p>` : ""}` : parts[0].effect ? `<p>${esc(parts[0].effect)}</p>` : "";
  const two = (name, lines) => `<span class="leb-l"><b>${esc(name)}</b>${lines.filter(Boolean).map(l => `<small>${esc(l)}</small>`).join("")}</span>`, own = r => makesItself(r.slug, r) ? yourself(r) : "";
  const buttons = many ? [...rows.map((r, n) => ({ action: `react:${n}`, label: r.reaction, icon: "fa-solid fa-bolt", class: "leb-use" })), { action: "pass", label: "Pass" }]   
    : x.labels ? [{ action: "react", label: x.labels.react }, { action: "pass", label: x.labels.pass, default: true }]
    : [{ action: "pass", label: "Pass" }, { action: "react", label: x.reaction, icon: "fa-solid fa-bolt", class: "bright", default: true }];
  /* none of them is the ready answer to an Enter: these windows open by themselves, over whatever the player is typing (`renderUnready`) */
  const more = many ? Object.fromEntries(rows.map((r, n) => [`react:${n}`, two(x.group ? `${r.reaction}: ${r.label ?? r.name}` : r.reaction, [shared ? "" : parts[n].what, [does ? "" : parts[n].effect, own(r) ? `${own(r)[0].toUpperCase()}${own(r).slice(1)}.` : ""].filter(Boolean).join(" ")])]))
    : !x.labels && own(x) ? { react: two(x.reaction, [own(x)]) } : {};
  const ask = new D({ window: { title: `Your reaction: ${x.name ?? x.reaction}`, icon: "fa-solid fa-bolt" }, classes: ["leb-ui", "leb-rx", ...(many ? ["leb-many"] : [])], position: { width: x.lines?.length || many ? 460 : 440 },
    content: `${data.until ? BAR : ""}<div class="leb-ask"><p class="leb-q">${esc(q)}</p>${count}</div>${body}`,
    buttons,
    submit: async result => { if (answered) return; answered = true;   /* one press: this window stays up until the next one is drawn */
      if (result === "pass") { let all = true; for (const id of ids) if (all) all = await send(id, "pass"); if (!all) again(); return; }
      const row = many ? rows[Number(String(result).split(":")[1])] ?? x : x;
      if (!makesItself(row.slug, row)) { if (!await send(row.id, "done")) again(); return; }
      if (!await send(row.id, "react")) return again();
      await waitDone(row, k, send); } });
  /* closing the question without a button is a Pass */
  ask.addEventListener?.("close", () => { if (open.get(k)?.dlg === ask) open.delete(k); if (!answered) { answered = true; for (const id of ids) send(id, "pass", true); } });
  /* a second window open at the same time (a champion's pick of ally beside the player's own question) steps down and right, so none hides another
     (0.37.1, seen live 2026-11-17: two windows opened on the same spot and the lower one couldn't be seen or clicked). Its place is counted before
     its render: the windows of one question start together, so counting rendered ones afterwards would move them all alike (review 1). */
  const under = [...open.values()].filter(w => w.dlg !== ask).length;
  open.set(k, { dlg: ask, rows: ids, quiet }); await renderUnready(ask); dress(ask, more, `Close: ${x.labels ? x.labels.pass : "Pass"}`);
  if (under) { const p = ask.position ?? {}; ask.setPosition({ top: (Number(p.top) || 0) + 40 * under, left: (Number(p.left) || 0) + 40 * under }); }
  if (data.until) runClock(ask, data.until, total, () => { if (!answered) { answered = true; open.delete(k); ask.close(); } });
}

/* "Two Steps, or a Stride?" (0.34.0; Rhea, 2026-11-15, q-33): one walk of 10 or 15 ft on the player's own turn left a monster's reach, and the
   module can't tell Steps from a Stride. Asked only of the player who owns the mover; closing it or no answer in time leaves it to the GM. */
async function askSteps(data) {
  if (!(data.users ?? []).includes(game.user.id)) return;
  const k = `steps.${data.key}`; if (open.has(k)) return;
  askDing();
  style();
  const q = stepsQuestion(data.n, data.monsters ?? []), name = canvas.scene?.tokens.get(data.token)?.name ?? game.scenes.find(s => s.tokens.has(data.token))?.tokens.get(data.token)?.name ?? "";
  const left = () => data.until ? Math.max(0, Math.ceil((data.until - game.time.serverTime) / 1000)) : null;
  let answered = false; const D = foundry.applications.api.DialogV2;
  const total = totalOf(left()), say = q.lines.at(-1);
  const dlg = new D({ window: { title: name ? `${q.title}: ${name}` : q.title, icon: "fa-solid fa-shoe-prints" }, classes: ["leb-ui", "leb-rx", "leb-steps"], position: { width: 440 },
    content: `${data.until ? BAR : ""}<div class="leb-ask"><p class="leb-q">${esc(say)}</p>${data.until ? `<span class="leb-count"><b>${left()} s</b></span>` : ""}</div>${q.lines.slice(0, -1).map(l => `<p>${esc(l)}</p>`).join("")}<p class="hint">No answer: the GM decides.</p>`,
    /* no default button: an Enter or Space meant for something else must not answer it (review 3) */
    buttons: [{ action: "steps", label: q.steps, icon: "fa-solid fa-shoe-prints" }, { action: "stride", label: q.stride, icon: "fa-solid fa-person-running" }],
    submit: async result => { if (answered) return; answered = true; open.delete(k); if (["steps", "stride"].includes(result)) try { await answerStepsQuestion(data.key, result); } catch (e) { ui.notifications.error(e.message); setTimeout(() => { if (!data.until || left() > 0) askSteps(data).catch(() => {}); }, 100); } } });
  dlg.addEventListener?.("close", () => { answered = true; if (open.get(k)?.dlg === dlg) open.delete(k); });   /* closing it sends nothing: the GM decides */
  open.set(k, { dlg, rows: [], quiet: () => { answered = true; } }); await renderUnready(dlg); dress(dlg, {}, "Close: the GM decides");
  if (data.until) runClock(dlg, data.until, total, () => { if (!answered) { answered = true; open.delete(k); dlg.close(); } });
}

const KNOWN_SPELL = row => !!row.spell;
/** A result told to one player only (Recognize Spell, 0.36.0): a small window, never a whispered card. */
async function told(data) {
  style();
  const D = foundry.applications.api.DialogV2;
  await renderUnready(new D({ window: { title: data.title ?? "Reaction", icon: "fa-solid fa-bolt" }, classes: ["leb-ui", "leb-rx"], position: { width: 420 }, content: (data.lines ?? []).map(l => `<p>${esc(l)}</p>`).join(""),
    buttons: [{ action: "ok", label: "OK", icon: "fa-solid fa-check", class: "bright", default: true }] }));
}
