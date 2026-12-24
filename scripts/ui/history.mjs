/* The Monster Turns history (Rhea, 2026-11-08): its own window, opened from Monster Turns. Each round, each monster's turn (foldable), Angel's whole plan
   and reason, then each action as it happened with its own reason and full detail, filling in live. Save to journal keeps it: one closed folder,
   "Monster Turns history", one entry per game night (the date), one page per fight. At End Encounter a GM is asked Save or Discard. GM only. */
import { Held } from "./hold.mjs";
import { Placed, addStyle, besideTurns } from "./frame.mjs";
import { ID, tidOf, whole } from "../builder.mjs";
import { esc } from "../journal.mjs";
import { SPEECH_LOG } from "../speech.mjs";
import { COMMAND_LOG } from "../command.mjs";
import { SIDE_LOG } from "../sides.mjs";
import { historyHTML, historyOf, journalHTML, namer, nightOf, notebooksHTML, timeToken } from "../history.mjs";
import { scoreHTML, scoreOf } from "../score.mjs";
import { LOOK_ID } from "../look.mjs";
import { PROMPT_VERSION } from "../prompt.mjs";
import { describeChanges } from "../turn.mjs";
import { fightRoute, markWrong, acceptEscapeLines, bandLogWords, escapeOffers, notebookOf, runnerName, sceneOf } from "../fight.mjs";
import { bookPrint } from "../memory.mjs";
import { MINDS } from "../minds.mjs";
import { pronounOf } from "../library.mjs";
import { pro } from "../pronoun.mjs";
import { hasPartyRecord, partyRecordOf } from "../partyrec.mjs";
import { partyRecordHTML } from "../party.mjs";

const STYLE = `.leb-history .window-content{padding:0}.leb-history .leb-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;padding:.5rem 1rem .75rem}
.leb-history h3{margin:.75rem 0 .25rem;padding-bottom:.125rem;border-bottom:1px solid var(--leb-line);font-family:var(--font-sans);font-size:var(--font-size-16);font-weight:bold}
.leb-history details{padding:.25rem 0 .25rem .625rem;margin:.125rem 0;border-left:3px solid var(--leb-line)}.leb-history details.leb-h-cur{border-left-color:var(--color-warm-1)}.leb-history summary{cursor:var(--cursor-pointer)}.leb-history details.leb-h-nb{border:none;padding:0 0 0 .25rem}.leb-history details.leb-h-nb ul{padding-left:1rem}
.leb-history .leb-h-plan{margin:.25rem 0}.leb-history ol,.leb-history ul{margin:.125rem 0 .25rem 1.125rem;padding:0}.leb-history .leb-h-why,.leb-history .leb-h-grey{color:var(--color-form-hint);font-style:italic}.leb-history .leb-h-by,.leb-history .leb-h-gm,.leb-history .leb-h-press,.leb-history .leb-h-api{color:var(--color-form-hint)}.leb-history .leb-h-press{list-style:"\\23F5  "}.leb-history .leb-h-gm{margin:.25rem 0}
.leb-history .leb-h-warn,.leb-history .leb-h-stall,.leb-history .leb-h-end,.leb-history .leb-h-note{color:var(--leb-warn)}
.leb-history .leb-h-card{margin-left:.25rem;cursor:var(--cursor-pointer)}.leb-history .leb-h-mark{margin:.25rem 0}.leb-history .leb-h-mark div{display:flex;flex-wrap:wrap;gap:.25rem;padding:.25rem 0}.leb-history .leb-h-mark button{flex:0 0 auto;width:auto}.leb-history .leb-h-score{border-bottom:1px solid var(--leb-line);padding-bottom:.375rem}.leb-history .leb-h-score p{margin:.25rem 0}.leb-history .leb-h-look{list-style:none;margin:.25rem 0;padding:0}.leb-history .leb-h-look li{display:flex;align-items:baseline;gap:.5rem;margin:.125rem 0}.leb-history .leb-h-look button{flex:0 0 auto;width:auto}.leb-history hr.leb-h-sep{margin:.375rem 0;border-color:var(--leb-line)}.chat-message.leb-h-flash{outline:2px solid var(--color-level-warning)}`;

const namesOf = combat => Object.fromEntries((sceneOf(combat)?.tokens.contents ?? []).map(t => [t.id, t.name]));
const orderOf = combat => ({ round: combat.round, turn: combat.turn, current: combat.combatant?.id ?? null, order: combat.turns.map(c => ({ id: c.id, tokenId: tidOf(c), name: c.token?.name ?? c.name, npc: !!c.actor?.isOfType?.("npc") && c.actor.alliance !== "party" })) });
/** How the fight ran, counted (0.70.0, score.mjs): worked out from the fight's own record each time it is asked for, never kept on the fight. */
export function scoreNow(combat, { uptoRound } = {}) {
  const t = combat.getFlag(ID, "turns") ?? {}, names = namesOf(combat), n = namer(t.labels ?? {}, names);
  return scoreOf(t, orderOf(combat), { names, uptoRound, say: why => n.named(describeChanges(why, n.nameOf)), route: fightRoute(combat), lookId: LOOK_ID, build: { module: game.modules.get(ID)?.version ?? null, prompt: PROMPT_VERSION } });
}
const scoreCard = (combat, opts) => { try { const n = namer(combat.getFlag(ID, "turns")?.labels ?? {}, namesOf(combat)); return scoreHTML(scoreNow(combat), esc, { ...opts, named: x => (n.plain ?? n.named)(x) }); } catch (e) { console.error(`${ID} | score`, e); return ""; } };   /* a fault in the counting never costs the History */
/** What the history needs from a fight: the Combat flag, the order, names, and card numbers. */
export function rounds(combat) {
  const names = namesOf(combat);
  return historyOf(combat.getFlag(ID, "turns") ?? {}, orderOf(combat), names, look(names), bandLogWords(combat), Object.fromEntries(sceneOf(combat)?.tokens.map(t => { try { return [t.id, pronounOf(t, combat)]; } catch (e) { console.warn(`${ID} | pronoun`, e); return [t.id, undefined]; } }) ?? []));
}
/** Numbers read off chat cards: a roll's total, the DC or AC it was against (GM only), and damage types; a save on Toolbelt's row. Null when the card is gone. */
function look(names) {
  return {
    name: t => names[t] ?? null,
    card: id => { const m = game.messages.get(id); if (!m) return null; const roll = m.rolls?.[0], ctx = m.flags?.pf2e?.context ?? {};
      const types = [...new Set((roll?.instances ?? []).map(i => i.type).filter(Boolean))];
      return { total: roll?.total ?? null, dc: ctx.dc?.value ?? null, label: types.join(", ") }; },
    save: (id, tokenId) => { const m = game.messages.get(id);
      for (const v of Object.values(m?.flags?.["pf2e-toolbelt"]?.targetHelper?.saveVariants ?? {})) { const s = v?.saves?.[tokenId]; if (s) return { total: s.value ?? s.total ?? null, dc: v.dc?.value ?? v.dc ?? null }; }
      return null; }
  };
}

/** Show a roll's card: scroll the chat log to it and flash it; if it isn't drawn there (an old one), open it on its own. */
async function showCard(id) {
  const m = game.messages.get(id); if (!m) return ui.notifications.info("That card is no longer in chat.");
  ui.sidebar?.changeTab?.("chat", "primary");
  const li = ui.chat?.element?.querySelector(`[data-message-id="${id}"]`);
  if (li) { li.scrollIntoView({ block: "center", behavior: "smooth" }); li.classList.add("leb-h-flash"); setTimeout(() => li.classList.remove("leb-h-flash"), 2500); return; }
  const Popout = foundry.applications?.sidebar?.apps?.ChatPopout; if (Popout) new Popout({ message: m }).render(true);
}

/* ---------- saving to the journal ---------- */
/** The table's time zone (0.70.0, F12): a GM's own browser's, kept for the pages that aren't at the table. The runner's page and a hidden page driven by a
    program (`navigator.webdriver`: seen live, the bridge's pages ran three hours off) are never asked, so a wrong zone is put right the next time a GM signs in. */
export async function tableZone() {
  const mine = Intl.DateTimeFormat().resolvedOptions().timeZone; let zone = ""; try { zone = game.settings.get(ID, "historyZone"); } catch { return mine; }
  if (game.user.name === runnerName() || navigator.webdriver) return zone || mine;
  if (zone !== mine) await game.settings.set(ID, "historyZone", mine).catch(e => console.warn(`${ID} | time zone`, e));
  return mine;
}
/** One closed folder, one entry per game night (the table's date, `nightOf`), one page per fight: saving the same fight again replaces its page. GM-only (no ownership). */
const saving = new Map();   /* 0.55.0 (EB-44): one save per fight at a time on this page: a second press, or End Encounter's save, waits for it */
export function saveHistory(combat) {
  if (!game.user.isGM) return Promise.reject(new Error("Only a GM can save the history."));
  const had = saving.get(combat.id); if (had) return had;
  const p = saveHistoryNow(combat).finally(() => saving.delete(combat.id)); saving.set(combat.id, p); return p;
}
async function saveHistoryNow(combat) {
  const reqs = Object.values(combat.getFlag(ID, "turns")?.requests ?? {}), nbs = notebooks(combat), logged = Object.keys(combat.getFlag(ID, "turns")?.orders?.log ?? {}).length;
  /* a fight where she played every monster still has its notebooks (0.25.0 design review 8), and its band log: her orders, her box's lines and
     yields (B-8, found in 0.33.0's close-out: End Encounter asked to save a fight whose only history was her yield, then refused to save it) */
  /* the party's turns count too (0.45.0, F-9): a fight she played every monster of herself is still learned from once saved */
  const party = partyRecordOf(combat);
  if (!reqs.length && !nbs.length && !logged && !Object.keys(party.members).length) throw new Error("There's no monster turn, notebook or party turn to save yet.");
  const folder = game.folders.find(f => f.type === "JournalEntry" && f.getFlag(ID, "history")) ?? await Folder.implementation.create({ name: "Monster Turns history", type: "JournalEntry", sorting: "a", flags: { [ID]: { history: true } } });
  const date = nightOf(Date.now(), await tableZone()), name = `Monster Turns · ${date}`;
  const entry = game.journal.find(e => e.folder?.id === folder.id && e.getFlag(ID, "historyDate") === date) ?? await JournalEntry.implementation.create({ name, folder: folder.id, flags: { [ID]: { historyDate: date } } });
  const first = reqs.length ? Math.min(...reqs.map(r => r.at ?? Date.now())) : Date.now();
  /* saved again after midnight: the page stays in the night it was first saved, under the name it has */
  const page = game.journal.filter(e => e.folder?.id === folder.id).flatMap(e => e.pages.contents).find(p => p.getFlag(ID, "historyCombat") === combat.id);
  const title = page?.name ?? `${sceneOf(combat)?.name ?? "A fight"} · fight ${Math.max(0, ...entry.pages.map(p => Number(/fight (\d+)$/.exec(p.name)?.[1]) || 0)) + 1}`, score = (() => { try { return JSON.stringify(scoreNow(combat)); } catch (e) { console.error(`${ID} | score`, e); return null; } })();   /* as text: its lists are keyed by sentences, and Foundry splits a key at its dots. A fault in the counting never costs the save.
      no clock time in a name: a name can't be told in each reader's own time */
  const content = scoreCard(combat, { fold: false }) + journalHTML(rounds(combat), esc, { title, when: `${date}, began ${timeToken(first)}, ${reqs.length} plan${reqs.length === 1 ? "" : "s"}, round ${combat.round}` }) + notebooksHTML(nbs, esc, { fold: false }) + partyRecordHTML(party, esc);
  /* the party record rides on the page's flag (0.45.0): what the daily check reads (library.mjs `partyRecords`) */
  if (page) await page.update({ name: title, "text.content": content, [`flags.${ID}.partyRecord`]: whole(party), ...(score ? { [`flags.${ID}.score`]: score } : {}) });
  else await entry.createEmbeddedDocuments("JournalEntryPage", [{ name: title, type: "text", text: { content, format: 1 }, flags: { [ID]: { historyCombat: combat.id, partyRecord: party, ...(score ? { score } : {}) } } }]);
  await combat.update({ [`flags.${ID}.turns.historySaved`]: signature(combat.getFlag(ID, "turns")?.requests, combat.getFlag(ID, "notebook"), combat.getFlag(ID, "turns")?.orders?.log, combat.getFlag(ID, "partyLog"), combat.getFlag(ID, "turns")?.wrong) }, { render: false, [ID]: { quiet: true } });
  return entry;
}
/** Has anything happened since it was last saved? */
const unsaved = combat => { const t = combat.getFlag(ID, "turns") ?? {}, nb = combat.getFlag(ID, "notebook"); /* with no monster turn, only her own notebook lines and cross-outs are worth the question at End Encounter: a fight she played herself isn't interrupted for notebooks nobody touched */
  /* nor for a band log with nothing of hers in it (0.28.0): an order she gave from the Give orders box is hers */
  if (!hasPartyRecord(combat) && !Object.keys(t.requests ?? {}).length && !Object.values(nb ?? {}).some(b => Object.values(b ?? {}).some(l => l?.k === "gm" || l?.x)) && !Object.values(t.orders?.log ?? {}).some(e => (e?.k === "order" && e.by === "gm") || SPEECH_LOG.includes(e?.k) || COMMAND_LOG.includes(e?.k) || SIDE_LOG.includes(e?.k))) return false; return t.historySaved !== signature(t.requests, nb, t.orders?.log, combat.getFlag(ID, "partyLog"), t.wrong); };
/** Every creature's notebook as the Remembers fold-out shows it, in names, for the window's last section and the saved page. */
function notebooks(combat) {
  const labels = combat.getFlag(ID, "turns")?.labels ?? {}, n = namer(labels, Object.fromEntries(sceneOf(combat)?.tokens.map(t => [t.id, t.name]) ?? []));
  return Object.keys(combat.getFlag(ID, "notebook") ?? {}).map(id => { const tok = sceneOf(combat)?.tokens.get(id), nb = tok ? notebookOf(combat, id) : null; if (!nb) return null;
    const words = x => `${n.named(x.text)}${x.sure === false ? " (unsure)" : ""}${x.by === "gm" ? " (the GM's line)" : ""}`;
    return { id, name: tok.name, mind: MINDS[nb.mind]?.label ?? nb.mind, sent: [...nb.remembers.map(words), ...nb.allies.map(x => `Ally: ${n.named(x.text)}`)], unused: nb.unused.map(words), crossed: nb.crossed.map(words), side: nb.side }; }).filter(Boolean);
}
/** What the saved page was made from: many writes don't move a request's `since` (saves, notes, presses), and the server clock restarts with the server,
    so a time can't say whether anything changed (found by the review). A short hash of the requests can. */
function signature(requests, books = null, bandLog = null, partyLog = null, wrong = null) { const s = (wrong && Object.keys(wrong).length ? JSON.stringify(wrong) : "") + JSON.stringify(requests ?? {}) + bookPrint(books) + (bandLog && Object.keys(bandLog).length ? JSON.stringify(bandLog) : "") + (partyLog && (Object.keys(partyLog.turns ?? {}).length || partyLog.open) ? JSON.stringify(partyLog) : ""); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return `${s.length}:${h}`; }

/* ---------- End Encounter: Save or Discard (Rhea, 2026-11-08) ---------- */
/** preDeleteCombat: for a GM ending a fight that has unsaved history, stop the delete, ask, then delete again marked as asked. The runner's page and
    anything already asked are left alone (nobody can click on the runner's page). Returns false only to cancel this one delete, as a pre-hook must; otherwise nothing. */
const asking = new Set();   /* fights whose question is open on this page (0.67.2): End Encounter pressed again opened a second one on top */
export function onPreDeleteCombat(combat, options, userId) {
  if (userId !== game.user.id || !game.user.isGM || options?.[ID]?.asked || game.user.name === runnerName()) return;
  if (asking.has(combat.id)) return false;
  /* release 4 (0.33.0, R4-2): a monster that got away offers what it saw, so the question also comes when the history is already saved */
  const offers = (() => { try { return escapeOffers(combat); } catch (e) { console.warn(`${ID} | escape offers`, e); return []; } })(), history = unsaved(combat);
  if (!history && !offers.some(o => !o.hers)) return;   /* nothing to save and nothing to answer */
  asking.add(combat.id);
  askOnEnd(combat, { history, offers }).catch(e => { ui.notifications.error(e.message); console.error(e); }).finally(() => asking.delete(combat.id));
  return false;
}
const ESC_STYLE = `.leb-endq .dialog-content{max-height:60vh;overflow-y:auto}.leb-endq .leb-eo{border-left:3px solid var(--leb-line);padding:.125rem 0 .125rem .625rem;margin:.5rem 0}.leb-endq .leb-eo p{margin:.125rem 0}.leb-endq .leb-eo .leb-el{display:flex;gap:.5rem;align-items:center;margin:.1875rem 0}.leb-endq .leb-eo .leb-el span{flex:1}.leb-endq .leb-eo .leb-el button{flex:0 0 auto;width:auto}.leb-endq .leb-done{font-weight:bold}`;
/* one escaped monster's box (R4-4's third sample): its lines with Accept / Keep, and Accept all / Keep all for it */
function offerHTML(o, i) {
  const rows = o.lines.map((l, j) => `<div class="leb-el" data-line="${j}"><span>${esc(l.text)}</span>${o.hers ? "" : `<button type="button" data-eo="accept">Accept</button><button type="button" data-eo="keep">Leave it out</button>`}</div>`).join("");
  /* written about the monster in its own pronoun (0.30.1's rule): the markers are turned here, the lines and names never read for them */
  return `<div class="leb-eo" data-offer="${i}"><p><b>${esc(o.name)}</b> got away (fled off the map in round ${Number(o.round) || "?"})</p>`
    + pro(o.hers ? `<p class="hint">What {they} saw is below, but your own words are on {their} “Knows about its enemies” line, so Angel adds nothing to it.</p>` : `<p class="hint">Should {they} remember what {they} saw? <i class="fa-solid fa-circle-info" title="An accepted line goes on {their} own “Knows about its enemies” line: only {their} own, never {their} kind's or the library's. It is marked as Angel's, so it never replaces your words."></i></p>`, o.forms)
    + rows + (o.hers || o.lines.length < 2 ? "" : `<div class="leb-el"><span class="leb-dim">All of these</span><button type="button" data-eo="acceptall">Accept all</button><button type="button" data-eo="keepall">Leave all out</button></div>`) + `</div>`;
}
async function askOnEnd(combat, { history = true, offers = [] } = {}) {
  addStyle("leb-endq-style", ESC_STYLE);   /* DialogV2 strips <style> from content */
  const answers = new Map();   /* "offer.line" → "accept" | "keep", in this window only, until the fight ends */
  const top = history ? `<p>This fight has a Monster Turns history${hasPartyRecord(combat) ? " and a record of the party's turns (Angel learns how each character fights from saved fights only)" : ""}. Save it to the journal before ending the encounter?</p><p class="hint">Saved fights go in the folder "Monster Turns history", one entry per game night.</p>` : `<p>The Monster Turns history is saved. Before the encounter ends:</p>`;
  const tail = offers.some(o => !o.hers) ? `<p class="hint">Your answers above stand whether you ${history ? "save or discard the history" : "end the encounter now"}.</p>` : "";
  const mark = (root, i, j, a) => { answers.set(`${i}.${j}`, a); const row = root.querySelector(`[data-offer="${i}"] [data-line="${j}"]`); if (!row) return;
    row.querySelectorAll("button").forEach(b => b.remove()); const d = document.createElement("span"); d.className = "leb-done"; d.textContent = a === "accept" ? "✓ Accepted" : "Left out"; d.style.flex = "0 0 auto"; row.append(d); };
  const choice = await foundry.applications.api.DialogV2.wait({ window: { title: history ? "Save this fight's history?" : "Before the encounter ends", icon: "fa-solid fa-clock-rotate-left" }, classes: ["leb-ui", "leb-endq"], position: { width: offers.length ? 480 : 420 },
    content: `${top}${offers.map(offerHTML).join("")}${tail}`,
    buttons: history ? [{ action: "discard", label: "Discard", icon: "fa-solid fa-trash" }, { action: "save", label: "Save to journal", icon: "fa-solid fa-book", class: "bright", default: true }] : [{ action: "end", label: "End encounter", icon: "fa-solid fa-flag-checkered", class: "bright", default: true }],
    render: (event, dialog) => { const root = dialog.element ?? event?.target?.element; if (!root) return;
      /* 0.68.1, seen live: PF2e's own End Encounter question gives the keyboard back to the page as it closes, after this one opened, and Enter did nothing */
      setTimeout(() => { if (root.isConnected && document.activeElement === document.body) root.querySelector("button[autofocus]")?.focus(); }, 600);
      root.querySelectorAll("[data-eo]").forEach(b => b.addEventListener("click", ev => { ev.preventDefault(); const box = b.closest("[data-offer]"), i = +box.dataset.offer, a = b.dataset.eo;
        if (a.endsWith("all")) { offers[i].lines.forEach((_, j) => { if (!answers.has(`${i}.${j}`)) mark(root, i, j, a.startsWith("accept") ? "accept" : "keep"); }); b.closest(".leb-el")?.remove(); }
        else mark(root, i, +b.closest("[data-line]").dataset.line, a); })); },
    rejectClose: false });
  if (!["save", "discard", "end"].includes(choice)) return;   /* closed: the fight goes on, and nothing she answered is written */
  /* 0.57.0 (EB-53): another GM ended the fight while this window was open: nothing is left to save or end */
  if (!game.combats.get(combat.id)) { ui.notifications.warn("This encounter was already ended on another page, so nothing was saved here."); return; }
  /* her answers first, before the fight and its notebooks are gone (R4-2), saved or discarded alike (R4-4) */
  const accepted = {}; offers.forEach((o, i) => { if (o.hers) return; const t = o.lines.filter((_, j) => answers.get(`${i}.${j}`) === "accept").map(l => l.text); if (t.length) accepted[o.tokenId] = t; });
  if (Object.keys(accepted).length) { const names = await acceptEscapeLines(combat, accepted); if (names.length) ui.notifications.info(`Added what ${names.join(", ")} saw to the “Knows about its enemies” line of ${names.length === 1 ? "that monster's" : "each one's"} own profile.`); }
  if (choice === "save") { await saveHistory(combat); ui.notifications.info("Saved the Monster Turns history to the journal."); }
  if (game.combats.get(combat.id)) await combat.delete({ [ID]: { asked: true } });
}

/* ---------- the window ---------- */
export class HistoryApp extends Placed(Held(foundry.applications.api.ApplicationV2)) {
  static DEFAULT_OPTIONS = { id: "leb-history", classes: ["leb-ui", "leb-history"], window: { title: "Monster Turns history", icon: "fa-solid fa-clock-rotate-left", resizable: true }, position: { width: 480, height: 600, left: 590, top: 60 } };
  get beside() { return besideTurns(); }
  folds = new Map();   /* turn key → open or not, as the GM left it; untouched turns follow the default (the current round open) */
  get combat() { return sceneOf(game.combat)?.id === canvas.scene?.id ? game.combat : game.combats.find(c => sceneOf(c)?.id === canvas.scene?.id) ?? null; }
  async _renderHTML() {
    addStyle("leb-history-style", STYLE);
    const c = this.combat; if (!c) return `<div class="leb-scroll"><p>No fight on this scene.</p></div>`;
    if (this._foldFight !== c.id) { this._foldFight = c.id; this.folds = new Map(); }   /* 0.57.0 (EB-53): folds belong to one fight */
    const rds = rounds(c), last = rds.at(-1)?.round;
    const open = (key, t) => this.folds.has(key) ? this.folds.get(key) : t.current || rds.find(r => r.turns.includes(t))?.round === last;
    const saved = c.getFlag(ID, "turns")?.historySaved;
    return `<div class="leb-scroll">${scoreCard(c, { open: !!this.folds.get("score") })}${historyHTML(rds, esc, { open: (key, t) => key.startsWith("wrong:") ? !!this.folds.get(key) : open(key, t), wrong: c.getFlag(ID, "turns")?.wrong ?? {} })}${notebooksHTML(notebooks(c), esc, { open: key => !!this.folds.get(key) })}</div><div class="leb-foot"><span class="leb-dim leb-gap">${esc(sceneOf(c)?.name ?? "")} · round ${c.round}${saved ? (unsaved(c) ? " · changed since saved" : " · saved") : ""}</span><button type="button" data-do="save"><i class="fa-solid fa-book"></i> Save to journal</button></div>`;
  }
  _replaceHTML(html, content) {
    const was = content.querySelector(".leb-scroll"), atEnd = !was || was.scrollHeight - was.scrollTop - was.clientHeight < 40, top = was?.scrollTop ?? 0;
    content.innerHTML = pro(html); const box = content.querySelector(".leb-scroll"); if (box) box.scrollTop = atEnd ? box.scrollHeight : top;   /* newest at the bottom: follow it while the GM is there */
  }
  _onRender() {
    const root = this.element, c = this.combat;
    /* only a click counts as the GM folding: drawing an open <details> fires "toggle" too, which would pin every default-open turn open */
    root.querySelectorAll("details[data-key] > summary").forEach(sm => sm.addEventListener("click", () => { const d = sm.parentElement; this.folds.set(d.dataset.key, !d.open); }));
    root.querySelectorAll("[data-turn]").forEach(b => b.addEventListener("click", ev => { ev.preventDefault(); const d = [...root.querySelectorAll("details[data-key]")].find(x => x.dataset.key === b.dataset.turn); if (!d) return ui.notifications.warn("That turn isn't in the list below any more."); d.open = true; this.folds.set(b.dataset.turn, true); d.scrollIntoView({ block: "start", behavior: "smooth" }); }));   /* from the card to the turn it names */
    root.querySelectorAll("[data-message]").forEach(a => a.addEventListener("click", ev => { ev.preventDefault(); showCard(a.dataset.message); }));
    root.querySelectorAll("[data-wrong]").forEach(b => b.addEventListener("click", ev => { ev.preventDefault(); if (!c || b.disabled) return; b.disabled = true; this.folds.delete(`wrong:${b.dataset.wrong}`);
      markWrong(c, b.dataset.wrong, b.dataset.kind ?? null).then(() => this.render()).catch(e => { b.disabled = false; ui.notifications.error(e.message); }); }));
    root.querySelector('[data-do="save"]')?.addEventListener("click", ev => { ev.preventDefault(); const b = ev.currentTarget; if (!c || b.disabled) return; b.disabled = true;   /* 0.55.0 (EB-44): one press, one save */
      saveHistory(c).then(e => { ui.notifications.info(`Saved to "${e.name}".`); this.render(); }).catch(e => { b.disabled = false; ui.notifications.error(e.message); }); });
  }
}
